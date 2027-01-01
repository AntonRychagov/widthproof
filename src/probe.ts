import type { Finding } from './types.js';

// These functions are serialized into the page by Playwright. Keep helpers local.
export function applyCopy(changes: Record<string, string>): void {
  const replacements = new Map<HTMLElement, string>();
  for (const [selector, value] of Object.entries(changes)) {
    if (typeof value !== 'string') throw new Error(`Expected text for "${selector}"`);
    let matches: NodeListOf<Element>;
    try {
      matches = document.querySelectorAll(selector);
    } catch {
      throw new Error(`Invalid copy selector "${selector}"`);
    }
    if (matches.length !== 1) {
      throw new Error(`Copy selector "${selector}" matched ${matches.length} elements, expected exactly one`);
    }
    const el = matches[0];
    if (!(el instanceof HTMLElement) || !document.body.contains(el) || el.childElementCount ||
        el.matches('body,script,style,noscript,template,iframe,canvas,object,embed,img,svg,input,textarea,select,option,video,audio,br,hr,source,link,meta,base,wbr,area,track,param')) {
      throw new Error(`Copy selector "${selector}" must target a plain text leaf, e.g. a span inside a button`);
    }
    if (replacements.has(el)) throw new Error(`Duplicate copy target "${selector}"`);
    replacements.set(el, value);
  }
  // Validate every selector before changing anything, including selector aliases.
  for (const [el, value] of replacements) el.textContent = value;
}

export function inspectLayout({ targets, ignore }: { targets: string[]; ignore: string[] }): Finding[] {
  const controls = 'button,a[href],input:not([type=hidden]),textarea,select,summary,[role=button],[role=link],[role=checkbox],[role=switch],[role=tab],[role=menuitem]';
  const findings: Finding[] = [];
  const page = document.scrollingElement ?? document.documentElement;
  const viewport = { x: 0, y: 0, width: innerWidth, height: innerHeight };
  const styles = new Map<Element, CSSStyleDeclaration>();

  function style(el: Element) {
    if (!styles.has(el)) styles.set(el, getComputedStyle(el));
    return styles.get(el)!;
  }

  function collect(selectors: string[]) {
    const result = new Set<Element>();
    for (const selector of selectors) {
      try {
        for (const el of document.querySelectorAll(selector)) result.add(el);
      } catch {
        throw new Error(`Invalid layout selector "${selector}"`);
      }
    }
    return result;
  }

  const excluded = collect(['[data-wp-ignore]', ...ignore]);
  const checked = collect([controls, '[data-wp]', ...targets]);

  function skipped(el: Element): boolean {
    for (let at: Element | null = el; at; at = at.parentElement) {
      if (excluded.has(at) || style(at).opacity === '0' || style(at).contentVisibility === 'hidden') return true;
    }
    return style(el).visibility !== 'visible';
  }

  // Keep the author's unique selectors when available. They are easier to
  // relocate across releases than a path of positional pseudo-classes.
  const explicit = new Map<Element, string>();
  for (const selector of targets) {
    const matches = document.querySelectorAll(selector);
    if (matches.length === 1 && !explicit.has(matches[0])) explicit.set(matches[0], selector);
  }

  // Prefer persistent application identifiers. Never rely on generated class names.
  function identify(el: Element): string {
    const direct = explicit.get(el);
    if (direct && !el.id && !el.getAttribute('data-wp')) return direct;
    const path: string[] = [];
    for (let at: Element | null = el; at; at = at.parentElement) {
      const key = at.getAttribute('data-wp');
      const candidates = [
        at.id && '#' + CSS.escape(at.id),
        key && `[data-wp="${CSS.escape(key)}"]`,
      ];
      const anchor = candidates.find(s => s && document.querySelectorAll(s).length === 1);
      if (anchor) {
        path.unshift(anchor);
        break;
      }
      let index = 1;
      for (let sibling = at.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
        if (sibling.localName === at.localName) index++;
      }
      path.unshift(at === document.documentElement ? 'html' : `${CSS.escape(at.localName)}:nth-of-type(${index})`);
    }
    return path.join(' > ');
  }

  function box({ x, y, width, height }: DOMRect): Finding['rect'] {
    return { x, y, width, height };
  }

  // Client dimensions precede transforms. Convert them to viewport coordinates
  // before comparing with painted text or using them for pointer hit tests.
  function clipBounds(el: Element) {
    const rect = el.getBoundingClientRect();
    const sx = el instanceof HTMLElement && el.offsetWidth ? rect.width / el.offsetWidth : 1;
    const sy = el instanceof HTMLElement && el.offsetHeight ? rect.height / el.offsetHeight : 1;
    const left = rect.left + el.clientLeft * sx;
    const top = rect.top + el.clientTop * sy;
    return { left, top, right: left + el.clientWidth * sx, bottom: top + el.clientHeight * sy };
  }

  // Use glyph rectangles, not scrollWidth on a container containing unrelated icons
  // or other children. Keep only the nearest marked target for a text fragment.
  function clippedText(target: Element): number {
    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let worst = 0;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent?.trim()) continue;
      const owner = node.parentElement!;
      if (skipped(owner)) continue;
      range.selectNodeContents(node);
      const lines = range.getClientRects();
      let loss = 0;
      let measureX = true;
      let measureY = true;
      let nested = owner !== target;
      for (let at: Element | null = owner; at && at !== document.documentElement; at = at.parentElement) {
        if (at === target) nested = false;
        if (nested && checked.has(at)) { loss = 0; break; }
        const css = style(at);
        if (css.display === 'inline' || css.display === 'contents') continue;
        // A scroller can reveal text outside its current bounds. Ellipsis and
        // line clamping signal intentional shortening, not accidental cropping.
        if (css.textOverflow.includes('ellipsis') || /^(auto|scroll)$/.test(css.overflowX)) measureX = false;
        if (Number(css.webkitLineClamp) > 0 || /^(auto|scroll)$/.test(css.overflowY)) measureY = false;
        const x = measureX && /^(clip|hidden)$/.test(css.overflowX);
        const y = measureY && /^(clip|hidden)$/.test(css.overflowY);
        if (!x && !y) continue;
        const bounds = clipBounds(at);
        for (const line of lines) {
          if (x) loss = Math.max(loss, bounds.left - line.left, line.right - bounds.right);
          if (y) loss = Math.max(loss, bounds.top - line.top, line.bottom - bounds.bottom);
        }
      }
      worst = Math.max(worst, loss);
    }
    return worst > 1 ? Math.ceil(worst) : 0;
  }

  // Hit-test only the on-screen portion. A single reachable point is enough
  // to rule out complete obstruction. Nothing is clicked or scrolled.
  function obstruction(el: Element, bounds: DOMRect): Element | undefined {
    if (!el.matches(controls) || el.matches(':disabled') || el.closest('[inert],[aria-disabled=true]') ||
        style(el).pointerEvents === 'none') return;
    let left = Math.max(0, bounds.left), right = Math.min(innerWidth, bounds.right);
    let top = Math.max(0, bounds.top), bottom = Math.min(innerHeight, bounds.bottom);
    for (let at = el.parentElement; at; at = at.parentElement) {
      const css = style(at);
      if (css.overflowX === 'visible' && css.overflowY === 'visible') continue;
      const parent = clipBounds(at);
      if (css.overflowX !== 'visible') {
        left = Math.max(left, parent.left);
        right = Math.min(right, parent.right);
      }
      if (css.overflowY !== 'visible') {
        top = Math.max(top, parent.top);
        bottom = Math.min(bottom, parent.bottom);
      }
    }
    if (right - left < 2 || bottom - top < 2) return;
    let blocker: Element | undefined;
    for (const fx of [0.5, 0.15, 0.85]) {
      for (const fy of [0.5, 0.15, 0.85]) {
        const hit = document.elementFromPoint(left + (right - left) * fx, top + (bottom - top) * fy);
        if (!hit || el.contains(hit) || hit.contains(el) || hit.closest('label')?.control === el) return;
        blocker ??= hit;
      }
    }
    return blocker;
  }

  // Overflow is a property of the document. An ignored widget can still make
  // the entire page scroll, so only ignoring the root suppresses this check.
  const excess = page.scrollWidth - innerWidth;
  if (excess > 1 && !excluded.has(document.documentElement)) {
    findings.push({ rule: 'overflow', selector: 'html', amount: excess, rect: viewport,
      detail: `Document is ${excess}px wider than the viewport.` });
  }
  for (const el of checked) {
    if (!(el instanceof HTMLElement) || skipped(el)) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    const amount = clippedText(el);
    if (amount) {
      findings.push({ rule: 'clipped', selector: identify(el), amount, rect: box(rect),
        detail: `Text extends ${amount}px beyond a clipping edge.` });
    }
    const overlay = obstruction(el, rect);
    if (overlay) {
      const blocker = identify(overlay);
      findings.push({ rule: 'blocked', selector: identify(el), amount: 100, rect: box(rect), blocker,
        detail: `All 9 sampled points are obstructed. Center hit ${blocker}.` });
    }
  }
  return findings;
}

// A render after hydration may have replaced our test case with the app's original text.
export function verifyCopy(changes: Record<string, string>): void {
  for (const [selector, value] of Object.entries(changes)) {
    const matches = document.querySelectorAll(selector);
    if (matches.length !== 1 || matches[0].textContent !== value) {
      throw new Error('Copy did not persist at ' + selector + '. Wait for hydration via waitFor.');
    }
  }
}
