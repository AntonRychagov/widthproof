import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { ErrorCode, McpError } from '@modelcontextprotocol/sdk/types.js';

const bin = fileURLToPath(new URL('../dist/mcp.js', import.meta.url));
const tools = ['widthproof_evidence', 'widthproof_repro', 'widthproof_scan'];

async function start(t, config) {
  const cwd = await mkdtemp(join(tmpdir(), 'widthproof mcp '));
  if (config) await writeFile(join(cwd, 'scan.json'), JSON.stringify(config));
  const args = config ? ['--config', 'scan.json'] : ['--demo'];
  const env = {};
  for (const key of ['WIDTHPROOF_CHROMIUM', 'PLAYWRIGHT_BROWSERS_PATH']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  const transport = new StdioClientTransport({
    command: process.execPath, args: [bin, ...args], cwd, env,
  });
  const client = new Client({ name: 'widthproof-tests', version: '1.0.0' });
  const errors = [];
  client.onerror = error => errors.push(error.message);
  t.after(async () => {
    try { await client.close(); } finally { await rm(cwd, { recursive: true, force: true }); }
    assert.deepEqual(errors, [], 'stdout should contain only valid MCP messages');
  });
  await client.connect(transport);
  const call = (name, args = {}, options) => client.callTool({ name, arguments: args }, undefined, options);
  return { client, call, cwd };
}

async function failure(promise) {
  // Protocol validation may reject the request before the handler runs.
  const result = await promise.catch(error => {
    if (error instanceof McpError && error.code === ErrorCode.InvalidParams) return null;
    throw error;
  });
  if (result === null) return;
  assert.equal(result.isError, true, 'Expected a failed MCP tool call');
  assert.ok(result.content.some(block => block.type === 'text' && block.text.trim()));
  assert.ok(result.content.every(block => block.type !== 'image'));
}

function summary(result) {
  assert.ok(!result.isError, result.content[0]?.text);
  assert.deepEqual(result.content.map(block => block.type), ['text']);
  assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent);
  assert.ok(!result.content[0].text.includes('data:image/'));
  return result.structuredContent;
}

test('stdio demo exposes discoverable tools, structured regressions, PNG evidence and a Playwright spec', async t => {
  const { client, call, cwd } = await start(t);
  const listing = await client.listTools();
  assert.deepEqual(listing.tools.map(tool => tool.name).sort(), tools);
  for (const tool of listing.tools) assert.equal(tool.inputSchema.type, 'object');
  await failure(call('widthproof_evidence', { index: 0 }));
  await failure(call('widthproof_repro'));

  const progress = [];
  const scan = summary(await call('widthproof_scan', { widths: [320, 360] }, {
    onprogress: p => progress.push([p.progress, p.total]),
  }));
  assert.deepEqual(scan.widths, [320, 360]);
  assert.equal(scan.samples, 10);
  assert.deepEqual(progress, Array.from({ length: 10 }, (_, i) => [i + 1, 10]));
  assert.equal(scan.baselineFindings, 0);
  assert.deepEqual([...new Set(scan.regressions.map(r => r.rule))].sort(), ['blocked', 'clipped', 'overflow']);
  for (const [i, r] of scan.regressions.entries()) {
    assert.equal(r.index, i);
    assert.ok(r.selector && r.variant && r.amount > 0);
    assert.ok(r.widths.includes(r.worstWidth));
    assert.ok(r.widths.every(width => scan.widths.includes(width)));
    assert.equal(r.hasEvidence, true);
  }
  const pair = await call('widthproof_evidence', { index: 0 });
  assert.ok(!pair.isError);
  const images = pair.content.filter(block => block.type === 'image');
  assert.equal(images.length, 2);
  assert.ok(images[0].data !== images[1].data);
  for (const block of images) {
    assert.equal(block.mimeType, 'image/png');
    const png = Buffer.from(block.data, 'base64');
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), scan.regressions[0].worstWidth);
    assert.equal(png.readUInt32BE(20), 450);
  }
  const repro = await call('widthproof_repro');
  assert.ok(!repro.isError);
  assert.deepEqual(repro.content.map(block => block.type), ['text']);
  const source = repro.content[0].text;
  assert.match(source, /@playwright\/test/);
  const check = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: source, encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
  await failure(call('widthproof_evidence', { index: scan.regressions.length }));
  assert.deepEqual(await readdir(cwd), []);
});

test('stdio enforces the configured range and rejects input overrides', async t => {
  const { call } = await start(t);
  for (const input of [
    { widths: [319] }, { widths: [561] }, { widths: [320.5] }, { widths: [] },
    { widths: Array.from({ length: 65 }, (_, i) => 320 + i) },
    { widths: [320, 320] }, { variants: ['Тариф', 'Тариф'] },
    { variants: [] }, { variants: ['missing'] }, { variants: ['base'] },
    { widths: [320], url: './other.html' }, { widths: [320], config: 'other.json' },
  ]) await failure(call('widthproof_scan', input));
  const single = summary(await call('widthproof_scan', { widths: [321], variants: ['Тариф'] }));
  assert.equal(single.samples, 2);
  assert.deepEqual(single.widths, [321]);
  assert.ok(single.regressions.length > 0);
  assert.ok(single.regressions.every(r => r.variant === 'Тариф'));
  await failure(call('widthproof_evidence', { index: -1 }));
  await failure(call('widthproof_evidence', { index: 0, path: 'image.png' }));
  await failure(call('widthproof_repro', { path: 'output.spec.mjs' }));
});

test('stdio reloads a local fixture, invalidates a failed scan and confirms a CSS fix in one session', async t => {
  const copy = 'Extra long payment confirmation label';
  const { call, cwd } = await start(t, {
    url: './fixture.html',
    range: { from: 360, to: 362, step: 2, extra: [361] },
    variants: { long: { '#pay': copy }, short: { '#pay': 'Pay' } },
  });
  const page = join(cwd, 'fixture.html');
  const label = '<div id="pay">OK</div>';
  const styles = '<style>@media(width:361px){#pay{width:60px;white-space:nowrap;overflow:hidden}}</style>';
  await writeFile(page, '<!doctype html>' + styles + label);
  const first = summary(await call('widthproof_scan'));
  assert.deepEqual(first.widths, [360, 361, 362]);
  assert.equal(first.samples, 9);
  assert.equal(first.regressions.length, 1);
  assert.deepEqual(first.regressions[0].widths, [361]);
  assert.equal(first.regressions[0].selector, '#pay');
  assert.ok(!JSON.stringify(first).includes(copy));
  assert.ok(!(await call('widthproof_evidence', { index: 0 })).isError);

  const spec = (await call('widthproof_repro')).content[0].text;
  assert.ok(spec.includes(copy));
  assert.ok(!spec.includes('fixture.html'));
  assert.ok(!spec.includes(cwd));
  assert.match(spec, /WIDTHPROOF_URL/);

  await writeFile(page, '<!doctype html><div>Missing target</div>');
  await failure(call('widthproof_scan', { widths: [361], variants: ['long'] }));
  await failure(call('widthproof_evidence', { index: 0 }));
  await failure(call('widthproof_repro'));

  await writeFile(page, '<!doctype html><style>#pay{overflow-wrap:anywhere}</style>' + label);
  const after = summary(await call('widthproof_scan'));
  assert.equal(after.samples, 9);
  assert.deepEqual(after.regressions, []);
  await failure(call('widthproof_evidence', { index: 0 }));
  assert.deepEqual((await readdir(cwd)).sort(), ['fixture.html', 'scan.json']);
});

test('stdio rejects a grid over 500 samples but accepts a bounded subset', async t => {
  const { call, cwd } = await start(t, {
    url: './tiny.html',
    range: { from: 320, to: 570, step: 1 },
    variants: { lite: { '#button': 'Confirm' } },
  });
  const denied = await call('widthproof_scan');
  assert.equal(denied.isError, true);
  assert.match(denied.content[0].text, /500/);
  await writeFile(join(cwd, 'tiny.html'), '<!doctype html><button id="button">OK</button>');
  const selected = summary(await call('widthproof_scan', { widths: [320, 375, 570] }));
  assert.deepEqual(selected.widths, [320, 375, 570]);
  assert.equal(selected.samples, 6);
  assert.deepEqual(selected.regressions, []);
});

test('MCP executable requires exactly one trusted source and keeps startup errors off stdout', () => {
  for (const args of [[], ['--demo', '--config', 'unused.json'], ['--config', 'missing-config.json']]) {
    const child = spawnSync(process.execPath, [bin, ...args], { timeout: 15000, encoding: 'utf8' });
    assert.equal(child.status, 2, child.stderr);
    assert.equal(child.stdout, '');
    assert.match(child.stderr, /--config/);
  }
});

test('cancelling an active scan releases the server for a fresh scan', async t => {
  const { call, cwd } = await start(t, {
    url: './tiny.html', settleMs: 120,
    range: { from: 320, to: 330, step: 1 },
    variants: { lite: { '#button': 'Confirm' } },
  });
  await writeFile(join(cwd, 'tiny.html'), '<!doctype html><button id="button">OK</button>');
  const controller = new AbortController();
  const reason = 'stop active measurement';
  await assert.rejects(call('widthproof_scan', {}, {
    signal: controller.signal,
    onprogress: () => controller.abort(reason),
  }), /stop active measurement/);

  // The client rejects immediately, but the child needs time to close Chromium.
  const deadline = Date.now() + 5000;
  let next;
  do {
    next = await call('widthproof_scan', { widths: [325] });
    if (!next.isError) break;
    assert.match(next.content[0].text, /already running/);
    await delay(50);
  } while (Date.now() < deadline);
  assert.deepEqual(summary(next).widths, [325]);
});
