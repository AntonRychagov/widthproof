import test from 'node:test';
import assert from 'node:assert/strict';
import { parseConfig, resolvePage } from '../dist/config.js';
import { verifyCopy, applyCopy } from '../dist/probe.js';
import { openBrowser } from '../dist/browser.js';

const minimal = {url:'./example.html',variants:{long:{'#name':'Очень длинная строка'}}};

test('defaults, origin handling and explicit boundaries', () => {
  const config = parseConfig(minimal);
  assert.equal(config.height,800);
  assert.equal(config.range.step,32);
  assert.match(resolvePage('./two words.html','.'),/^file:.*two%20words.html$/);
  assert.equal(resolvePage('http://localhost:5173/app','. '),'http://localhost:5173/app');
  for(const url of ['javascript:1', 'file:///home/user', '//host/page', 'https://user:pw@example.org', 'C:\\work\\page.html']) {
    assert.throws(()=>parseConfig({...minimal,url}));
  }
});
test('refuses typos, excessive runs and invalid variants', () => {
  for(const override of [
    {height:0},{setleMs:1},{range:{step:0}},{range:{start:10}},{ignore:[12]},
    {variants:{base:{'#name':'short'}}},{variants:{}},{variants:{test:{'#name':42}}},
    {range:{from:320,to:1500,step:1},variants:Object.fromEntries(Array.from({length:10},(_,i)=>[i,{'#name':'ok'}]))}
  ]) assert.throws(()=>parseConfig({...minimal,...override}));
});
test('detects an app overwriting copy after injection',async t=>{
  const browser=await openBrowser();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.setContent('<button id="name">Купить</button>');
  await page.evaluate(applyCopy,minimal.variants.long);
  await page.evaluate(verifyCopy,minimal.variants.long);
  await page.evaluate(()=>document.querySelector('#name').textContent='Купить');
  await assert.rejects(page.evaluate(verifyCopy,minimal.variants.long),/did not persist/);
});
