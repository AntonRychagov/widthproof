import { readFile, writeFile } from 'node:fs/promises';
import { applyCopy, inspectLayout, htmlReport } from '../dist/index.js';
const get = name => readFile(new URL('../' + name, import.meta.url), 'utf8');
const report = JSON.parse(await get('demo/report.json'));
const verify = JSON.parse(await get('demo/verified.json'));
if (verify.samples !== report.samples.length || verify.findings !== 0) throw Error('Run npm run verify:demo first.');
const html = await get('demo/order.html');
const fix = await get('examples/fix.css');

// Only the bundled, authored demo fixture runs in this isolated frame.
// User copy always arrives as data via postMessage, never as HTML or JS source.
function onLoad() {
  const page = document.querySelector('main');
  const start = page.cloneNode(true);
  const css = document.getElementById('patch');
  let revision = 0;
  addEventListener('message', async event => {
    if (event.source !== parent || !event.data) return;
    const { copy, key, revision: id, patched } = event.data;
    const targets = ['#pay','#fare','#code'];
    if (typeof copy !== 'string' || !targets.includes(key)) return;
    revision = id;
    document.querySelector('main').replaceWith(start.cloneNode(true));
    css.disabled = !patched;
    applyCopy({[key]: copy});
    await document.fonts.ready;
    requestAnimationFrame(() => {
      if (revision !== id) return;
      const findings = inspectLayout({targets,ignore:[]});
      parent.postMessage({ revision, findings, height: document.querySelector('main').offsetHeight }, '*');
    });
  });
}
const frame = html.replace('</body>', '<style id="patch">' + fix + '</style><script>\n' +
  applyCopy.toString() + '\n' + inspectLayout.toString() + '\n(' + onLoad.toString() + ')();\n</script></body>');
const mcp = JSON.parse(await get('demo/mcp.json'));
const output = htmlReport(report, { frame, fix, verified: verify.samples, mcp });
await writeFile(new URL('../demo/index.html',import.meta.url),output);
