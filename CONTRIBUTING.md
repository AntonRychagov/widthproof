# Contributing to WidthProof

English and Russian are welcome. Можно писать по-русски.

## Have a minute?

Try the [ticket](https://widthproof.yanton.chatgpt.site/?lang=en#try). Change one label, drag the width slider, and toggle the CSS patch. [Tell us what happened](https://github.com/AntonRychagov/widthproof/issues/1). A missed issue, a false alarm or one confusing instruction can make a good first report. Include the browser, viewport width, expected behavior and actual result.

Use fictional names and order numbers. GitHub comments and attached files are public. Keep private page addresses, credentials, personal information, real screenshots and raw report files out of the thread.

## Want to add a test?

[The RTL checkout example](https://github.com/AntonRychagov/widthproof/issues/2) is a small, independent first task. Check the thread for work in progress. For other bugs, start with a synthetic HTML snippet and the original and replacement text. Avoid external services, paid fonts or real customer data.

Use Node.js 22+ and a checkout of this repository.

```sh
npm ci
npx playwright install chromium
npm test
```

- For page measurements, start with [probe tests](test/probe.test.mjs). For baseline filtering and range grouping, see [diff tests](test/diff.test.mjs).
- To exercise a real local MCP client and server, run `npm run example:mcp` after building.
- To compare the ticket before and after the patch, run `npm run verify:demo`. For the dense sweep and interactive version, use `npm run demo:interactive`. These commands replace outputs under `demo/`, so save any personal reports elsewhere.
- Tests should demonstrate a failure before a fix and pass after it. Use a range robust to system fonts. Explain a browser-specific dependency if you need one.

## Open a pull request

Use a branch in your fork. Describe the affected width and control, the smallest change that fixes the behavior and which tests you ran. Update both README files for changes to user-facing commands. Leave generated reports, archives and screen captures out of the commit. The project is [MIT licensed](LICENSE).
