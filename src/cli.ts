#!/usr/bin/env node
import { mkdir, readFile, writeFile, lstat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { scan } from './scan.js';
import { htmlReport, markdown } from './report.js';
import { makeSpec } from './repro.js';

const help = `WidthProof 0.2.0 · content-aware layout checks
Usage: widthproof <config.json> [--out DIR] [--no-fail] [--no-screenshots]
  --out DIR          Save results in DIR (default: widthproof-report)
  --no-fail          Report regressions without failing the build
  --no-screenshots   Skip screenshot capture and evidence replay
  --help             Show usage
Exit codes: 0 passed, 1 new findings, 2 configuration or runtime error`;

async function main() {
  const { values, positionals } = parseArgs({
    options: {
      help: { type: 'boolean', short: 'h' },
      out: { type: 'string', default: 'widthproof-report' },
      'no-fail': { type: 'boolean' },
      'no-screenshots': { type: 'boolean' }
    }, allowPositionals: true
  });
  if (values.help) return console.log(help);
  if (positionals.length !== 1 || !values.out?.trim()) throw new Error(help);
  const out = resolve(values.out);
  const report = await scan(positionals[0], {
    screenshots: !values['no-screenshots'],
    onProgress: (i, n) => {
      if (process.stderr.isTTY) process.stderr.write('\rWidthProof ' + i + '/' + n + (i === n ? '\n' : ''));
    }
  });
  const files: Record<string,string> = {
    'index.html': htmlReport(report),
    'summary.md': markdown(report),
    'repro.spec.mjs': makeSpec(report),
    'report.json': JSON.stringify(report, null, 2) + '\n'
  };
  if (Object.keys(files).some(name => join(out, name) === resolve(positionals[0]))) throw new Error('Output would replace the input config.');
  // Check all destinations before replacing anything. A symlink can point outside the report.
  let previous = false;
  for (const name of Object.keys(files)) {
    const path = join(out,name);
    try {
      const file = await lstat(path);
      if (!file.isFile()) throw new Error('Expected a regular file: ' + path);
      if (name === 'index.html') {
        previous = (await readFile(path, 'utf8')).startsWith('<!doctype html><!-- WidthProof -->');
      }
      if (!previous) throw new Error('Use an empty output folder. Found a pre-existing ' + name);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  await mkdir(out, { recursive: true });
  for (const [file, contents] of Object.entries(files)) await writeFile(join(out, file), contents, 'utf8');
  console.log(markdown(report));
  console.log('Report: ' + join(out, 'index.html'));
  if (!values['no-fail'] && report.regressions.length) process.exitCode = 1;
}
main().catch(error => {
  console.error('WidthProof: ' + (error instanceof Error ? error.message : String(error)));
  process.exitCode = 2;
});
