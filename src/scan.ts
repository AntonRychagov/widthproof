import type { Page } from 'playwright';
import { openBrowser } from './browser.js';
import { readConfig } from './config.js';
import { planWidths, compareSamples } from './diff.js';
import { inspectLayout, applyCopy, verifyCopy } from './probe.js';
import type { Config, Evidence, Report, Sample } from './types.js';

async function measure(page: Page, url: string, config: Config, width: number, variant: string): Promise<Sample> {
  await page.setViewportSize({ width, height: config.height });
  const response = await page.goto(url, { waitUntil: 'load', timeout: 20000 });
  if (response && !response.ok()) throw new Error('Page returned HTTP ' + response.status());
  if (config.waitFor) await page.locator(config.waitFor).waitFor({ state: 'visible', timeout: 10000 });
  if (variant !== 'base') await page.evaluate(applyCopy, config.variants[variant]);
  if (config.settleMs > 0) await page.waitForTimeout(config.settleMs);
  // Two frames allow the resized layout to settle and any new fonts to start loading.
  await page.evaluate(async () => {
    await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    await document.fonts.ready;
  });
  if (variant !== 'base') await page.evaluate(verifyCopy, config.variants[variant]);
  const targets = [...new Set([...config.targets, ...Object.values(config.variants).flatMap(Object.keys)])];
  const findings = await page.evaluate(inspectLayout, { targets, ignore: config.ignore });
  return { variant, width, findings };
}
export type ScanOptions = {
  screenshots?: boolean;
  signal?: AbortSignal;
  onProgress?: (position: number, total: number) => void;
};

export async function scan(path: string, options: ScanOptions = {}): Promise<Report> {
  const { config, url } = await readConfig(path);
  return scanConfigured(config, url, options);
}

/** Entry point for trusted callers that already resolved the configuration on startup. */
export async function scanConfigured(config: Config, url: string, options: ScanOptions = {}): Promise<Report> {
  const { signal } = options;
  signal?.throwIfAborted();
  const { from, to, step, extra } = config.range;
  const widths = planWidths(from, to, step, extra);
  const samples: Sample[] = [];
  const variants = ['base', ...Object.keys(config.variants)];
  const browser = await openBrowser();
  // Closing the browser interrupts pending navigations and renderer waits as well.
  const cancel = () => { void browser.close().catch(() => undefined); };
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    async function run(width: number, variant: string, capture: boolean) {
      signal?.throwIfAborted();
      // A fresh incognito context stops one variant's storage from changing another.
      const page = await browser.newPage({
        viewport: { width, height: config.height }, locale: 'en-US', reducedMotion: 'reduce', deviceScaleFactor: 1
      });
      try {
        const deadline = setTimeout(() => { void page.close().catch(() => undefined); }, 50_000);
        const sample = await measure(page, url, config, width, variant)
          .finally(() => clearTimeout(deadline));
        const image = capture ? 'data:image/png;base64,' + (await page.screenshot({ timeout: 10000 })).toString('base64') : '';
        return { sample, image };
      } catch (e) {
        throw new Error(variant + ' at ' + width + 'px: ' + (e instanceof Error ? e.message : String(e)));
      } finally {
        await page.close();
      }
    }
    for (const variant of variants) {
      for (const width of widths) {
        samples.push((await run(width, variant, false)).sample);
        options.onProgress?.(samples.length, widths.length * variants.length);
      }
    }
    const regressions = compareSamples(samples);
    const evidence: (Evidence | null)[] = [];
    // Re-check the exact reported witness without retaining screenshots of every page.
    for (const event of regressions) {
      if (options.screenshots === false || evidence.length >= 12) {
        evidence.push(null);
        continue;
      }
      const before = await run(event.worstWidth, 'base', true);
      const after = await run(event.worstWidth, event.variant, true);
      const reproduced = compareSamples([before.sample, after.sample]).some(item =>
        item.rule === event.rule && item.selector === event.selector && item.worst.amount === event.worst.amount
      );
      evidence.push(reproduced ? { before: before.image, after: after.image } : null);
    }
    signal?.throwIfAborted();
    return { version: 1, config, widths, samples, regressions, evidence };
  } catch (error) {
    signal?.throwIfAborted();
    throw error;
  } finally {
    signal?.removeEventListener('abort', cancel);
    await browser.close();
  }
}
