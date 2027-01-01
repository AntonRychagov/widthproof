export type Finding = {
  rule: 'overflow' | 'clipped' | 'blocked';
  selector: string;
  detail: string;
  rect: { x: number; y: number; width: number; height: number };
  amount: number;
  blocker?: string;
};
export type Sample = { width: number; variant: string; findings: Finding[] };
export type Regression = {
  variant: string;
  rule: Finding['rule'];
  selector: string;
  widths: number[];
  worst: Finding;
  worstWidth: number;
};
export type Config = {
  url: string;
  height: number;
  range: { from: number; to: number; step: number; extra: number[] };
  variants: Record<string, Record<string, string>>;
  targets: string[];
  ignore: string[];
  waitFor?: string;
  settleMs: number;
};
export type Evidence = { before: string; after: string };
export type Report = {
  version: 1;
  config: Config;
  widths: number[];
  samples: Sample[];
  regressions: Regression[];
  evidence: (Evidence | null)[];
};

export type DemoSession = {
  request: { name: string; arguments: { widths: number[]; variants: string[] } };
  before: { samples: number; regressions: { widths: number[]; selector: string; amount: number }[] };
  after: { samples: number; regressions: { widths: number[]; selector: string; amount: number }[] };
};

export type DemoData = { frame: string; fix: string; verified: number; mcp?: DemoSession };
