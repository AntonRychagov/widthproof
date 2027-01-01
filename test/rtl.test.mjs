import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { scan } from '../dist/scan.js';

const example = name => readFile(new URL('../examples/rtl/' + name, import.meta.url), 'utf8');

async function scanExample(t, css = '') {
  const dir = await mkdtemp(join(tmpdir(), 'widthproof rtl '));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const html = await example('checkout.html');
  await writeFile(join(dir, 'checkout.html'), html.replace('</head>', () => `<style>${css}</style></head>`));
  await writeFile(join(dir, 'checkout.json'), await example('checkout.json'));
  return scan(join(dir, 'checkout.json'), { screenshots: false });
}

test('RTL example clips the long Arabic label at the narrow width only', async t => {
  const report = await scanExample(t);
  assert.deepEqual(report.widths, [320, 640]);
  assert.deepEqual(report.samples.filter(s => s.variant === 'base' && s.findings.length), []);
  assert.deepEqual(
    report.regressions.map(r => [r.rule, r.selector, r.widths]),
    [['clipped', '#pay', [320]]],
  );
});

test('RTL example passes at every width once the label can wrap', async t => {
  const report = await scanExample(t, await example('fix.css'));
  assert.equal(report.samples.length, 4);
  assert.deepEqual(report.samples.filter(s => s.findings.length), []);
});
