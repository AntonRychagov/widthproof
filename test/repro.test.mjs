import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { makeSpec } from '../dist/repro.js';

function fixture() {
  return {
    config: {
      url: './order.html', height: 800, targets: ['.price'], ignore: [],
      variants: { ru: { '#submit': 'Оплатить сейчас' }, de: { '#other': 'UNUSED' } },
      waitFor: '#ready', settleMs: 16,
    },
    regressions: [
      { variant: 'ru', selector: '#submit', rule: 'clipped', widths: [320, 340], worstWidth: 340 },
      { variant: 'ru', selector: '#submit', rule: 'clipped', widths: [375], worstWidth: 375 },
    ],
    evidence: [{ before: 'PRIVATE_SCREENSHOT', after: '' }],
  };
}

function checkSyntax(code) {
  const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
    input: code, encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
}

// Register generated cases without requiring the optional Playwright Test runner.
async function register(code) {
  const stub = `import assert from 'node:assert/strict';
    export const tests = [];
    function test(title, run) { tests.push({ title, run }); }
    test.setTimeout = () => {};
    function expect(actual, msg) { return { toEqual: want => assert.deepEqual(actual, want, msg) }; }`;
  const source = code.replace("import { test, expect } from '@playwright/test';", stub);
  const module = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  return module.tests;
}

test('repro emits standalone JS, one test per run at worst width, no unrelated user data', async () => {
  const code = makeSpec(fixture());
  checkSyntax(code);
  assert.doesNotMatch(code, /UNUSED|PRIVATE_SCREENSHOT|from ['"]\.\//);
  const cases = await register(code);
  assert.equal(cases.length, 2);
  assert.match(cases[0].title, /340px/);
  assert.match(cases[1].title, /375px/);
});

test('selectors and copies survive quotes, backslashes, lines and prototype-like names as plain JSON', async () => {
  const report = fixture();
  const tricky = "\n\u2028\u2029</script>`\u0000${throwNo()}\\\"'); throw new Error('injected');//";
  report.regressions[0].variant = '__proto__';
  report.regressions[0].selector = tricky;
  report.config.variants = { ...report.config.variants, ['__proto__']: { [tricky]: tricky } };
  const code = makeSpec(report);
  checkSyntax(code);
  assert.doesNotMatch(code, /<\/script>/i);
  const line = code.split('\n').find(s => s.startsWith('const cases = '));
  const decoded = JSON.parse(JSON.parse(line.slice('const cases = JSON.parse('.length, -2)));
  assert.equal(decoded[0].selector, tricky);
  assert.equal(decoded[0].changes[tricky], tricky);
  assert.equal((await register(code)).length, 2);
});

test('repro refuses to treat a failed baseline as fixed and isolates the second page', async () => {
  const [{ run }] = await register(makeSpec(fixture()));
  let loads = 0, closed = 0, broken = 'base';
  const browser = {
    async newContext({ viewport }) {
      assert.deepEqual(viewport, { width: 340, height: 800 });
      let modified = false;
      return {
        async close() { closed++; },
        async newPage() {
          return {
            async goto() { loads++; },
            locator(selector) {
              assert.equal(selector, '#ready');
              return { async waitFor({ state }) { assert.equal(state, 'visible'); } };
            },
            async waitForTimeout(ms) { assert.equal(ms, 16); },
            async evaluate(fn, value) {
              if (fn.name === 'applyCopy') {
                assert.equal(value['#submit'], 'Оплатить сейчас');
                modified = true;
              }
              if (fn.name === 'inspectLayout') {
                assert.deepEqual(value.targets, ['.price', '#submit', '#other']);
                return broken === (modified ? 'changed' : 'base')
                  ? [{ rule: 'clipped', selector: '#submit' }]
                  : [{ rule: 'clipped', selector: '#another' }];
              }
            },
          };
        },
      };
    },
  };
  await assert.rejects(run({ browser }), /Baseline already fails/);
  assert.equal(loads, 1);
  broken = 'changed';
  await assert.rejects(run({ browser }), /Regression with replacement/);
  assert.equal(loads, 3);
  broken = null;
  await run({ browser });
  assert.equal(loads, 5);
  assert.equal(closed, loads);
});

test('absolute file names are not embedded and the empty case is explicitly skipped', () => {
  const report = fixture();
  for (const url of ['/secret/item.html', 'file:///secret/item.html', 'C:\\secret\\item.html']) {
    report.config.url = url;
    const code = makeSpec(report);
    assert.doesNotMatch(code, /secret/);
    assert.match(code, /WIDTHPROOF_URL/);
  }
  report.regressions = [];
  const empty = makeSpec(report);
  checkSyntax(empty);
  assert.match(empty, /test\.skip/);
});
