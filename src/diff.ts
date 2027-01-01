import type { Finding, Regression, Sample } from './types.js';

const MAX_WIDTHS = 1500;

/** Include both endpoints even when the regular step misses the upper bound. */
export function planWidths(from: number, to: number, step: number, extras: number[] = []): number[] {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 240 || to > 3840 || from > to) {
    throw new RangeError('Expected integer bounds 240 <= from <= to <= 3840.');
  }
  if (!Number.isSafeInteger(step) || step < 1) {
    throw new RangeError('Width step must be a positive integer.');
  }
  const widths = new Set([to]);
  for (let width = from; width < to; width += step) widths.add(width);
  for (const width of extras) {
    if (!Number.isInteger(width)) throw new RangeError('Extra widths must be integers.');
    if (width >= from && width <= to) widths.add(width);
  }
  if (widths.size > MAX_WIDTHS) throw new RangeError(`Too many widths (maximum ${MAX_WIDTHS}).`);
  return [...widths].sort((a, b) => a - b);
}

function keyOf({ rule, selector }: Finding): string {
  return JSON.stringify([rule, selector]);
}

// Equal amounts at a single width must give the same witness in any input order.
function tieKey({ detail, blocker, rect }: Finding): string {
  return JSON.stringify([detail, blocker, rect.x, rect.y, rect.width, rect.height]);
}

function uniqueFindings(findings: Finding[]): Map<string, Finding> {
  const unique = new Map<string, Finding>();
  for (const finding of findings) {
    const key = keyOf(finding);
    const prev = unique.get(key);
    if (!prev || finding.amount > prev.amount ||
        (finding.amount === prev.amount && tieKey(finding) < tieKey(prev))) {
      unique.set(key, finding);
    }
  }
  return unique;
}

/** Compare each variant to its own width's baseline. No interpolation between samples. */
export function compareSamples(samples: Sample[]): Regression[] {
  const matrix = new Map<string, Map<number, Map<string, Finding>>>();
  for (const { variant, width, findings } of samples) {
    if (typeof variant !== 'string' || !variant.trim() || !Number.isSafeInteger(width) || width < 1) {
      throw new TypeError('Samples require a variant name and a positive integer width.');
    }
    const row = matrix.get(variant) ?? new Map<number, Map<string, Finding>>();
    if (row.has(width)) throw new Error(`Duplicate sample for ${variant} at ${width}px.`);
    row.set(width, uniqueFindings(findings));
    matrix.set(variant, row);
  }

  const base = matrix.get('base');
  if (!base) throw new Error('Missing base samples.');
  const widths = [...base.keys()].sort((a, b) => a - b);
  const results: Regression[] = [];
  matrix.delete('base');
  for (const variant of [...matrix.keys()].sort()) {
    const row = matrix.get(variant)!;
    for (const width of row.keys()) {
      if (!base.has(width)) throw new Error(`Missing base sample at ${width}px for ${variant}.`);
    }
    // Carry a run forward only if that finding was new at the previous sampled width.
    let active = new Map<string, Regression>();
    for (const width of widths) {
      const current = row.get(width);
      if (!current) throw new Error(`Missing sample for ${variant} at ${width}px.`);
      const baseline = base.get(width)!;
      const next = new Map<string, Regression>();
      for (const key of [...current.keys()].sort()) {
        if (baseline.has(key)) continue;
        const finding = current.get(key)!;
        let run = active.get(key);
        if (!run) {
          run = {
            variant, rule: finding.rule, selector: finding.selector,
            widths: [], worst: finding, worstWidth: width,
          };
          results.push(run);
        }
        run.widths.push(width);
        if (finding.amount > run.worst.amount) {
          run.worst = finding;
          run.worstWidth = width;
        }
        next.set(key, run);
      }
      active = next;
    }
  }
  return results;
}
