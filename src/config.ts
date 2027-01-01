import { readFile } from 'node:fs/promises';
import { dirname, resolve, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { planWidths } from './diff.js';
import type { Config } from './types.js';

function record(value: unknown, key: string): Record<string, unknown> {
  if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error(key + ' must be an object.');
  return value as Record<string, unknown>;
}
function limitedKeys(value: Record<string,unknown>, allowed: string[]) {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) throw new Error('Unknown configuration option: ' + key);
}
function text(value: unknown, key: string) {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(key + ' must be a non-empty string.');
  return value;
}
function list(value: unknown, key: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error(key + ' must be an array of CSS selectors.');
  return value.map(v => text(v, key));
}
function integer(value: unknown, low: number, high: number, key: string) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < low || value > high) {
    throw new Error(key + ' must be an integer between ' + low + ' and ' + high + '.');
  }
  return value;
}
export function resolvePage(url: string, dir: string) {
  if (/^https?:\/\//i.test(url)) {
    const target = new URL(url);
    if (target.username || target.password) throw new Error('Do not put credentials in the URL.');
    return target.href;
  }
  if (isAbsolute(url) || /^(?:[a-z][a-z\d.+-]*:|[\\/])/i.test(url)) {
    throw new Error('Use an HTTP(S) URL or a file path relative to the config.');
  }
  return pathToFileURL(resolve(dir, url)).href;
}
export function parseConfig(input: unknown): Config {
  const value = record(input, 'config');
  limitedKeys(value, ['url','range','height','variants','targets','ignore','waitFor','settleMs']);
  const url = text(value.url, 'url').trim();
  resolvePage(url, '.');
  const range = record(value.range === undefined ? {} : value.range, 'range');
  limitedKeys(range, ['from','to','step','extra']);
  const { from = 320, to = 768, step = 32, extra = [] } = range;
  if (typeof from !== 'number' || typeof to !== 'number' || typeof step !== 'number' || !Array.isArray(extra)) {
    throw new Error('range requires numeric from/to/step and an array of extra widths.');
  }
  const widths = planWidths(from, to, step, extra);
  const variants = record(value.variants, 'variants');
  const count = Object.keys(variants).length;
  if (!count || count > 40 || (count + 1) * widths.length > 10000) {
    throw new Error('Expected 1–40 variants and no more than 10000 total samples.');
  }
  for (const [name, changes] of Object.entries(variants)) {
    if (!name.trim() || name === 'base') throw new Error('Each variant needs a name other than base.');
    const entries = Object.entries(record(changes, name));
    if (!entries.length) throw new Error('Empty copy variant: ' + name);
    for (const [selector, copy] of entries) {
      text(selector, 'selector');
      if (typeof copy !== 'string') throw new Error('Expected text for ' + selector + ' in ' + name);
    }
  }
  const { height = 800, settleMs = 0 } = value;
  return {
    url, range: { from, to, step, extra: [...extra] },
    variants: variants as Config['variants'],
    targets: list(value.targets, 'targets'), ignore: list(value.ignore, 'ignore'),
    waitFor: value.waitFor === undefined ? undefined : text(value.waitFor, 'waitFor'),
    height: integer(height, 200, 3000, 'height'),
    settleMs: integer(settleMs, 0, 10000, 'settleMs'),
  };
}
export async function readConfig(path: string) {
  const config = parseConfig(JSON.parse(await readFile(path, 'utf8')));
  return { config, url: resolvePage(config.url, dirname(resolve(path))) };
}
