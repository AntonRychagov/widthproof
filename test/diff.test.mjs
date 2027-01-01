import assert from 'node:assert/strict';
import test from 'node:test';
import { compareSamples, planWidths } from '../dist/diff.js';

const finding = (amount = 1, selector = '#buy', rule = 'clipped', detail = 'label') => ({
  rule, selector, amount, detail, rect: { x: 8, y: 8, width: 100, height: 24 },
});
const cell = (variant, width, ...findings) => ({ variant, width, findings });
const base = (width, ...findings) => cell('base', width, ...findings);
const translated = (width, ...findings) => cell('ru', width, ...findings);

test('widths include a missed endpoint and sorted, deduplicated in-range extras', () => {
  const extras = Object.freeze([1, 347, 320, 330, 347, 348, 4000]);
  assert.deepEqual(planWidths(320, 347, 20, extras), [320, 330, 340, 347]);
  assert.deepEqual(planWidths(320, 320, 8), [320]);
  assert.deepEqual(planWidths(240, 3840, 4000), [240, 3840]);
});

test('widths validate integer bounds, progress and total distinct count', () => {
  for (const args of [
    [239, 300, 1], [320, 3841, 1], [320, 300, 1], [321.5, 400, 2],
    [320, NaN, 1], [320, 350, 0], [320, 350, Infinity], [320, 350, -1],
    [320, 350, 0.1], [320, 350, 10, [322.5]], [320, 350, 10, [NaN]],
  ]) assert.throws(() => planWidths(...args), RangeError);
  assert.equal(planWidths(240, 1739, 1, [240, 241, 4000]).length, 1500);
  assert.throws(() => planWidths(240, 1740, 1), /1500/);
  assert.throws(() => planWidths(240, 3238, 2, [241]), /1500/);
});

test('rejects duplicate or missing cells instead of counting missing measurements as passes', () => {
  assert.throws(() => compareSamples([]), /base/);
  assert.throws(() => compareSamples([translated(400)]), /base/);
  assert.throws(() => compareSamples([base(320), base(320)]), /Duplicate/);
  assert.throws(() => compareSamples([base(320), translated(320), translated(320)]), /Duplicate/);
  assert.throws(() => compareSamples([base(320), base(400), translated(320)]), /ru.*400/);
  assert.throws(() => compareSamples([base(320), translated(320), translated(400)]), /base.*400/);
  assert.throws(() => compareSamples([base(NaN)]), /integer/);
  assert.throws(() => compareSamples([cell(' ', 320)]), /variant/);
  assert.deepEqual(compareSamples([base(320, finding())]), []);
});

test('suppresses only the same rule and selector at the same width, even if severity changed', () => {
  const blocked = finding(7, '#buy', 'blocked');
  const text = finding(10, '#price');
  const runs = compareSamples([
    base(320, finding()), translated(320, finding(90), blocked, text),
    base(375), translated(375, finding(4), blocked),
  ]);
  assert.deepEqual(runs.map(r => [r.rule, r.selector, r.widths]), [
    ['blocked', '#buy', [320, 375]],
    ['clipped', '#price', [320]],
    ['clipped', '#buy', [375]],
  ]);
});

test('keeps the largest witness, breaks ties at the first width, leaves inputs intact', () => {
  const samples = [
    base(375), base(380), base(415),
    translated(415, finding(9)),
    translated(375, finding(3)),
    translated(380, finding(9, '#buy', 'clipped', 'z'), finding(9), finding(1)),
  ];
  const before = structuredClone(samples);
  const [run] = compareSamples(samples);
  assert.deepEqual(run, {
    variant: 'ru', rule: 'clipped', selector: '#buy',
    widths: [375, 380, 415], worst: finding(9), worstWidth: 380,
  });
  assert.deepEqual(samples, before);
  for (const sample of samples) sample.findings.reverse();
  assert.deepEqual(compareSamples(samples.reverse()), [run]);
});

test('variant and selector boundaries survive punctuation and prototype-like names', () => {
  const samples = [
    base(400), cell('__proto__', 400, finding()),
    cell('fr|clipped', 400, finding(2, '#buy')),
    cell('fr', 400, finding(8, 'clipped|#buy')),
    cell('fr:clipped', 400, finding(3, '#buy')),
    cell('constructor', 400, finding(1, '#buy:focus')),
  ];
  const runs = compareSamples(samples);
  assert.equal(runs.length, 5);
  assert.deepEqual(compareSamples(samples.reverse()), runs);
});

test('all 256 baseline/variant patterns on an uneven grid split at every non-new sample', () => {
  const grid = [320, 321, 374, 400];
  for (let mask = 0; mask < 256; mask++) {
    const samples = [];
    const expected = [];
    let active = false;
    for (const [i, width] of grid.entries()) {
      const old = Boolean(mask & (1 << i));
      const now = Boolean(mask & (16 << i));
      samples.push(base(width, ...(old ? [finding()] : [])));
      samples.push(translated(width, ...(now ? [finding()] : [])));
      const regression = now && !old;
      if (regression && !active) expected.push([]);
      if (regression) expected.at(-1).push(width);
      active = regression;
    }
    assert.deepEqual(compareSamples(samples.reverse()).map(r => r.widths), expected, `mask ${mask}`);
  }
});
