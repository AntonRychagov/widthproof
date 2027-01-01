# A checkout button that clips at 360 px and fits at 359 px

In [Try copy](https://widthproof.yanton.chatgpt.site/?lang=en#try), select the payment button and widen the ticket from 359 to 360 CSS px. With `Подтвердить и оплатить заказ` (“Confirm and pay for the order”) replacing `Оплатить` (“Pay”), the end of the label disappears.

In this [deliberately broken example](../examples/order.html), the price sits above the button until the `max-width: 359px` media query stops applying. Then the price moves alongside the button. The button shrinks and `white-space: nowrap` plus `overflow: hidden` cuts off the text.

[![The 101 tested widths and a screenshot of the clipped label at 360 px](https://widthproof.yanton.chatgpt.site/widthproof-preview.png)](https://widthproof.yanton.chatgpt.site/?lang=en#try)

## What a Playwright test can miss

A clipping check at 320, 390 and 420 px would miss this defect even with the long label. Adding 375 px would catch it. Test **both sides of a layout breakpoint** with the longest plausible text.

WidthProof used Playwright in Chromium at every integer width from 320 through 420, with a height of 450 px. The [full run](../scripts/check-demo.mjs) measured 101 widths × (original + four text variants). These five samples show the long label.

| Viewport width (CSS px) | Reported clipping on `#pay` |
| --- | --- |
| 359 | None |
| 360 | 29 px |
| 375 | 14 px |
| 387 | 2 px |
| 388 | None |

All 28 widths from 360 through 387 triggered the check. The [probe](../src/probe.ts) reports text extending more than 1 px past a clipping edge, rounded up. A [regression](../src/diff.ts) requires the same rule and selector to be absent from the original at that width. Existing clipping that gets worse won't appear as a new regression.

## Recheck the fix

The [MCP example](../scripts/mcp-example.mjs) makes a smaller request against the [ticket configuration](../examples/order.json).

```json
{
  "name": "widthproof_scan",
  "arguments": {
    "widths": [359, 360, 375, 388],
    "variants": ["Длинная кнопка"]
  }
}
```

The original is always included, giving eight measurements. Only 360 and 375 failed. This sample alone cannot tell you where clipping ends.

The [handwritten CSS patch](../examples/fix.css) lets the button grow taller instead of hiding the last word.

```css
#pay {
  white-space: normal;
  overflow-wrap: anywhere;
  overflow: visible;
}
```

The example script applies the full patch, including fixes for the booking code and fare row, to a temporary copy. The MCP server only measures the result. The repeat request found no regressions. The separate full run returned zero findings across all 505 measurements.

## Reproduce from the repository root with Node.js 22+

```sh
npm ci
npx playwright install chromium
npm run demo:interactive
```

Inspect `demo/report.json` for the original sweep, `demo/mcp.json` for both focused scans and `demo/verified.json` for the patched sweep totals. Fonts can shift the boundaries. Text substitution bypasses your translation loader, so check the actual locale and review the taller button in context.

Found a different failure? Share only minimal, anonymized HTML and CSS with synthetic labels and the failing width in [the feedback thread](https://github.com/AntonRychagov/widthproof/issues/1). Leave out private URLs, customer data and full reports.

*This walkthrough was written with AI assistance using the recorded demo results.*
