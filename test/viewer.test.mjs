import test from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser } from '../dist/browser.js';
import { htmlReport, parseConfig, markdown } from '../dist/index.js';

function example() {
  const config = parseConfig({url:'./ticket.html',variants:{Long:{'#button':'Заказать поездку'}}});
  const finding = {rule:'clipped',selector:'#button',amount:3,detail:'clip',rect:{x:50,y:10,width:100,height:44}};
  const event = {rule:finding.rule,selector:finding.selector,variant:'Long',widths:[320],worst:finding,worstWidth:320};
  return {version:1,config,widths:[320],regressions:[event],evidence:[null],
    samples:[{variant:'base',width:320,findings:[]},{variant:'Long',width:320,findings:[finding]}]};
}
test('offline viewer supports narrow and wide layouts, localization and clean runs',async t=>{
  const browser = await openBrowser();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.context().setOffline(true);
  const report=example();
  for(const width of [320,375,430,768,1024,1440]){
    await page.setViewportSize({width,height:900});
    await page.setContent(htmlReport(report));
    const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth);
    assert.ok(await fits(),'report '+width);
    await page.getByRole('button',{name:'Switch to English'}).click({timeout:2200});
    assert.ok(await page.getByText('Responsive layout report').isVisible());
    await page.getByRole('button',{name:'How to run'}).click({timeout:2200});
    assert.ok(await fits(),'instructions '+width);
  }
  await page.setContent(htmlReport({...report,regressions:[],evidence:[]}));
  assert.ok(await page.getByText('Новых проблем нет').isVisible());
  assert.equal(await page.getByRole('button',{name:'Скачать тест'}).isDisabled(),true);
  assert.deepEqual(errors,[]);
});
test('report escapes markdown table syntax and closing script tags',()=>{
  const report=example();
  const unsafe = 'x|x</script><img src=x>\n';
  report.regressions[0].selector=unsafe;
  assert.ok(!markdown(report).includes(unsafe));
  assert.ok(!htmlReport(report).includes(unsafe));
});

test('demo links preserve language and section and keep typed copy out of the URL',async t=>{
  const browser=await openBrowser();
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:820}});
  const report=example();
  const demo={frame:'<main>Fixture</main>',fix:'button{white-space:normal}',verified:2};
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  // Intercept the fixture fully in memory, no external site or request.
  await page.route('https://fixture.invalid/**',route=>route.fulfill({
    contentType:'text/html',body:htmlReport(report,demo)
  }));
  await page.goto('https://fixture.invalid/?lang=en#try');
  assert.ok(await page.getByText('Test your own copy').isVisible());
  assert.equal(await page.locator('.feedback').getAttribute('href'),'https://github.com/AntonRychagov/widthproof/issues/1');
  assert.ok(await page.locator('.mobile-github').isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  await page.locator('#copy').fill('local test copy');
  await page.getByRole('button',{name:'Переключить на русский'}).click({timeout:2500});
  assert.equal(page.url(),'https://fixture.invalid/?lang=ru#try');
  assert.equal(await page.locator('#copy').inputValue(),'local test copy');
  await page.getByRole('button',{name:'Как запустить',exact:true}).click({timeout:2500});
  assert.equal(page.url(),'https://fixture.invalid/?lang=ru#setup');
  await page.reload();
  assert.ok(await page.getByText('Проверить свою страницу').isVisible());
  await page.goto('https://fixture.invalid/?lang=en#mcp');
  assert.ok(await page.getByText('Responsive layout report').isVisible());
  assert.deepEqual(errors,[]);
});
