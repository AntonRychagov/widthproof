import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from '../dist/browser.js';
import { applyCopy, inspectLayout } from '../dist/probe.js';

let browser, page;
before(async () => {
  browser = await openBrowser();
  page = await browser.newPage({ viewport: { width: 400, height: 600 } });
});
after(async () => { await browser?.close(); });

async function render(html) {
  await page.setContent(`<!doctype html><meta charset="utf-8">
    <style>
      body { margin: 0 }
      .crop { width: 80px; white-space: nowrap; overflow: hidden; font: 16px monospace }
      .cover { position: absolute; inset: 0 }
    </style>${html}`);
}
const inspect = (targets = [], ignore = []) => page.evaluate(inspectLayout, { targets, ignore });
const copy = changes => page.evaluate(applyCopy, changes);
const long = 'Long enough to extend outside the container';

test('applies plain text, never markup, without touching sibling elements', async () => {
  await render('<button><span data-wp="name">Name</span><b>!</b></button>');
  await copy({ '[data-wp="name"]': '<i>Привет</i>' });
  assert.equal(await page.textContent('button'), '<i>Привет</i>!');
  assert.equal(await page.locator('i').count(), 0);
});

test('rejects ambiguous, invalid, nested, non-text and duplicate targets before editing', async () => {
  await render('<div><span id="ok">Original</span><span>Two</span></div><input><style></style>');
  for (const [selector, expected] of [
    ['span', /matched 2/], ['.missing', /matched 0/], ['[', /Invalid copy selector/],
    ['div', /plain text/], ['input', /plain text/], ['body style:last-child', /plain text/],
    ['div span:first-child', /Duplicate copy target/],
  ]) {
    await assert.rejects(copy({ '#ok': 'Must not apply', [selector]: 'Some text' }), expected);
  }
  assert.equal(await page.textContent('#ok'), 'Original');
  await assert.rejects(inspect([':invalid-selector(']), /Invalid layout selector/);
});

test('detects page-level overflow once and measures the CSS pixel excess', async () => {
  await render('<div style="width:424px"><div style="width:447px">item</div></div>');
  const results = await inspect();
  assert.equal(results.length, 1);
  assert.equal(results[0].selector, 'html');
  assert.equal(results[0].rule, 'overflow');
  assert.equal(results[0].amount, 47);
  assert.deepEqual(await inspect([], ['html']), []);
});

test('attributes clipped text to the nearest target, including an ancestor clip', async () => {
  await render('<button class="crop"><span data-wp="label">Buy</span></button>');
  assert.deepEqual(await inspect(), []);
  await copy({ '[data-wp]': long });
  const result = await inspect();
  assert.equal(result.length, 1);
  assert.equal(result[0].selector, '[data-wp="label"]');
  assert.equal(result[0].rule, 'clipped');
  assert.ok(result[0].amount > 30);
});

test('detects vertically clipped copy and resolves escaped IDs and duplicate attributes', async () => {
  await render(`<section id="a:b"><div style="overflow:clip;height:20px;line-height:20px;width:50px" data-wp="price">one two three four five</div><div data-wp="price">ok</div></section>`);
  const result = await inspect();
  assert.equal(result.length, 1);
  assert.equal(result[0].rule, 'clipped');
  assert.match(result[0].selector, /:nth-of-type\(1\)$/);
  assert.equal(await page.locator(result[0].selector).textContent(), 'one two three four five');
});

test('honors ignore subtrees, hidden items, scrollers, line clamps and intentional ellipses', async () => {
  await render(`<div data-wp-ignore><button class="crop">${long}</button></div>
    <div class="skip"><button class="crop">${long}</button></div>
    <div data-wp class="crop" style="text-overflow:ellipsis">${long}</div>
    <div data-wp class="crop" style="overflow:auto">${long}</div>
    <div data-wp class="crop" style="opacity:0">${long}</div>
    <div data-wp class="crop" hidden>${long}</div>
    <div data-wp style="width:100px;display:-webkit-box;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:1">${long}</div>
    <div class="crop" id="custom">${long}</div>`);
  assert.deepEqual(await inspect([], ['.skip']), []);
  assert.deepEqual((await inspect(['#custom'], ['.skip'])).map(f => f.selector), ['#custom']);
});

test('reports full obstruction only, ignoring disabled, inert and off-screen controls', async () => {
  await render(`<button id="submit" onclick="throw new Error('do not click')"><span>Pay now</span></button>
    <button disabled>Disabled</button><button inert>Inert</button>
    <button style="position:absolute;top:800px">Below</button>
    <div id="overlay" class="cover"></div>`);
  const results = await inspect();
  assert.equal(results.length, 1);
  assert.equal(results[0].selector, '#submit');
  assert.equal(results[0].rule, 'blocked');
  assert.equal(results[0].blocker, '#overlay');
  assert.equal(results[0].amount, 100);
  await page.locator('#overlay').evaluate(el => { el.style.width = '13px'; });
  assert.deepEqual(await inspect(), []);
  await page.locator('#overlay').evaluate(el => { el.style.cssText = 'pointer-events:none'; });
  assert.deepEqual(await inspect(), []);
});

test('compares clipped glyphs and container edges in the same scaled coordinates', async () => {
  await render(`<div style="transform:scale(2);transform-origin:top left;width:100px">
    <div data-wp="large" class="crop">1234567</div></div>
    <div style="transform:scale(.5);transform-origin:top left" data-wp="small" class="crop">123456789012</div>`);
  const result = await inspect();
  assert.deepEqual(result.map(f => f.selector), ['[data-wp="small"]']);
  assert.ok(result[0].amount > 1);
});

test('keeps unique selectors configured by the developer instead of position-based paths', async () => {
  await render('<main><button class="crop" data-mode="index">OK</button></main>');
  await copy({'[data-mode=index]': long});
  const [event] = await inspect(['[data-mode=index]']);
  assert.equal(event.selector,'[data-mode=index]');
});
