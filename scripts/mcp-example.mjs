// Capture an actual stdio conversation for the interactive example. Only a
// temporary copy of our own ticket fixture is edited. No app files are written.
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { readFile, writeFile, mkdtemp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { strict as assert } from 'node:assert';

const root = new URL('../', import.meta.url);
const fixture = new URL('examples/order.html', root);
const layout = await readFile(fixture, 'utf8');
const css = await readFile(new URL('examples/fix.css', root), 'utf8');
const config = await readFile(new URL('examples/order.json', root), 'utf8');
const work = await mkdtemp(join(tmpdir(), 'widthproof-interactive-'));
const client = new Client({ name:'widthproof-example', version:'0.2.0' });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [fileURLToPath(new URL('dist/mcp.js',root)), '--config', join(work,'order.json')],
  env: Object.fromEntries(['WIDTHPROOF_CHROMIUM','PLAYWRIGHT_BROWSERS_PATH']
    .filter(key=>process.env[key]).map(key=>[key, process.env[key]]))
});
const request = { name:'widthproof_scan', arguments:{widths:[359,360,375,388], variants:['Длинная кнопка']} };
async function call(params) {
  const result = await client.callTool(params);
  assert.ok(!result.isError, result.content[0]?.text);
  return result;
}
try {
  await writeFile(join(work,'order.html'),layout);
  await writeFile(join(work,'order.json'),config);
  await client.connect(transport);
  const before = (await call(request)).structuredContent;
  assert.equal(before.regressions[0]?.rule, 'clipped');
  const pair = await call({name:'widthproof_evidence',arguments:{index:0}});
  assert.equal(pair.content.filter(block=>block.type==='image' && block.mimeType==='image/png').length,2);
  const spec = (await call({name:'widthproof_repro',arguments:{}})).content[0].text;
  assert.ok(spec.includes('@playwright/test'));
  await writeFile(join(work,'order.html'),layout.replace('</head>', '<style>' + css + '</style></head>'));
  const after = (await call(request)).structuredContent;
  assert.deepEqual(after.regressions,[]);
  assert.equal(after.baselineFindings,0);
  assert.equal(after.samples,before.samples);
  await mkdir(new URL('demo/',root),{recursive:true});
  await writeFile(new URL('demo/mcp.json',root),JSON.stringify({request,before,after},null,2));
  await writeFile(new URL('demo/mcp.spec.mjs',root),spec);
  console.log('Verified MCP scan, evidence, replay test and CSS fix in one session.');
} finally {
  await client.close();
  await rm(work,{recursive:true,force:true});
}
