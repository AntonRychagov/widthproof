import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { openBrowser } from '../dist/browser.js';

const pageSource = `<!doctype html><meta charset="utf-8">
  <style>
    #shipping { font: 16px/24px monospace; overflow-wrap: anywhere }
    @media (width: 321px) {
      #shipping { width: 60px; overflow: hidden; white-space: nowrap }
    }
  </style>
  <div id="shipping">OK</div>`;
const defaults = {
  url: './checkout.html', height: 600, targets: ['#shipping'], ignore: [], settleMs: 0,
  range: { from: 320, to: 322, step: 2, extra: [321] },
  variants: { ru: { '#shipping': 'Доставка до двери' } },
};

async function run(t, expected, config = defaults, ...flags) {
  const dir = await mkdtemp(join(tmpdir(), 'widthproof cli '));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const input = join(dir, 'config.json');
  const out = join(dir, 'output');
  await writeFile(join(dir, 'checkout.html'), pageSource);
  await writeFile(input, JSON.stringify(config));
  const child = spawn(process.execPath, ['dist/cli.js', input, '--out', out, ...flags], {
    stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000,
  });
  let log = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8').on('data', chunk => { log += chunk; });
  }
  const code = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  assert.equal(code, expected, log);
  if (code === 2) return;
  const report = JSON.parse(await readFile(join(out, 'report.json'), 'utf8'));
  return { report, out };
}

test('CLI catches a one-pixel regression at an extra width and writes reproducible artifacts', async t => {
  const { report, out } = await run(t, 1);
  assert.deepEqual(report.widths, [320, 321, 322]);
  assert.equal(report.samples.length, 6);
  assert.equal(report.regressions.length, 1);
  const [regression] = report.regressions;
  assert.equal(regression.variant, 'ru');
  assert.equal(regression.rule, 'clipped');
  assert.equal(regression.selector, '#shipping');
  assert.deepEqual(regression.widths, [321]);
  assert.equal(regression.worstWidth, 321);
  assert.ok(regression.worst.amount > 0);
  assert.equal(report.evidence.length, 1);
  const [{ before, after }] = report.evidence;
  assert.ok(before && after && before !== after);
  for (const file of ['index.html', 'summary.md', 'repro.spec.mjs']) {
    assert.ok((await readFile(join(out, file), 'utf8')).trim(), file);
  }
  const syntax = spawnSync(process.execPath, ['--check', join(out, 'repro.spec.mjs')], { encoding: 'utf8' });
  assert.equal(syntax.status, 0, syntax.stderr);
});

test('CLI passes a clean translation with no evidence to store', async t => {
  const { report } = await run(t, 0, { ...defaults, variants: { ru: { '#shipping': 'Да' } } });
  assert.deepEqual(report.regressions, []);
  assert.deepEqual(report.evidence, []);
});

test('CLI retains findings in no-fail mode and renders untrusted copy as inert text offline', async t => {
  const copy = '</script><script>window.__copyExecuted = true</script>';
  const config = { ...defaults, variants: { ru: { '#shipping': copy } } };
  const { report, out } = await run(t, 0, config, '--no-fail', '--no-screenshots');
  assert.equal(report.config.variants.ru['#shipping'], copy);
  assert.equal(report.regressions.length, 1);
  assert.deepEqual(report.evidence, [null]);
  const browser = await openBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(join(out, 'index.html')).href);
  assert.equal(await page.evaluate(() => window.__copyExecuted), undefined);
  assert.deepEqual(errors, []);
  assert.ok((await page.locator('body').innerText()).trim());
});

test('CLI uses exit 2 for invalid widths and selectors that match nothing, even with no-fail', async t => {
  await run(t, 2, { ...defaults, range: { ...defaults.range, step: 0 } }, '--no-fail');
  await run(t, 2, { ...defaults, variants: { ru: { '#missing': 'Доставка' } } }, '--no-fail');
});

test('does not overwrite unrelated files in the chosen output folder', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'widthproof guard '));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir,'checkout.html'), pageSource);
  const input = join(dir,'config.json');
  await writeFile(input, JSON.stringify({...defaults,range:{from:320,to:320}}));
  await writeFile(join(dir,'report.json'), 'my data');
  const result = spawnSync(process.execPath,['dist/cli.js',input,'--out',dir],{timeout:30000,encoding:'utf8'});
  assert.equal(result.status,2,result.stderr);
  assert.match(result.stderr,/pre-existing/);
  assert.equal(await readFile(join(dir,'report.json'),'utf8'),'my data');
  await assert.rejects(readFile(join(dir,'index.html')), {code:'ENOENT'});
});
