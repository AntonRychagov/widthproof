import type { DemoData, Report } from './types.js';
import { css } from './theme.js';
import { makeSpec } from './repro.js';
import { mount } from './viewer.js';

const inlineJSON = (v: unknown) => JSON.stringify(v).replaceAll('<', '\\u003c');

export function htmlReport(report: Report, demo?: DemoData) {
  const bundle = { report, spec: makeSpec(report), demo };
  return `<!doctype html><!-- WidthProof -->
<html lang="ru"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>WidthProof · Layout report</title><style>${css}</style></head>
<body><header><div class="wrap"><div class="brand">
<svg viewBox="0 0 36 36" fill="none" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#533ce2"/>
<path d="M12 9H8V27H12 M24 9H28V27H24 M13 16l4 5 7-9" stroke="#fff" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/></svg>WidthProof</div>
<nav></nav><div class="actions"></div></div></header>
<main class="wrap"></main>
<script id="data" type="application/json">${inlineJSON(bundle)}</script>
<script>(${mount.toString()})(JSON.parse(document.getElementById('data').textContent))</script>
</body></html>`;
}

function literal(s: string) {
  return '\u0060' + s.replace(/[\u0000-\u001f|<>\u0060]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4,'0')) + '\u0060';
}
export function markdown(report: Report) {
  const { samples, regressions, widths } = report;
  const lines = [
    '# WidthProof',
    '',
    regressions.length + ' new failure runs · ' + widths.length + ' widths · ' + samples.length + ' measurements',
    ''
  ];
  if (regressions.length) {
    lines.push('| Variant | Rule | Target | Worst width | Failing samples |',
               '| --- | --- | --- | ---: | ---: |');
    for (const r of regressions) lines.push('| ' + [literal(r.variant), r.rule, literal(r.selector),
      r.worstWidth + 'px', r.widths.length].join(' | ') + ' |');
    lines.push('', 'Run repro.spec.mjs against the same page before and after the fix.');
  }
  lines.push('', 'Existing findings on the original at the same width are excluded. Untested widths are unknown.', '');
  return lines.join('\n');
}
