# WidthProof

[Try your own text](https://widthproof.yanton.chatgpt.site/?lang=en#try) · [Interactive report](https://widthproof.yanton.chatgpt.site/?lang=en) · [MCP setup](#connect-an-ai-coding-agent-over-mcp) · [Русский](README.ru.md) · [Example page](examples/order.html) · [Example config](examples/order.json) · [MIT](LICENSE)

Find the screen widths where a translation hides the checkout button, a booking code widens the page, or a longer fare name covers the help control. WidthProof loads the original page and each text variant in separate Chromium sessions at the same widths. It saves a local report and a Playwright test for each new failure.

[![The checkout label fits at 359 px, then clips from 360 to 387 px in a 101-width Chromium scan](https://widthproof.yanton.chatgpt.site/widthproof-preview.png)](https://widthproof.yanton.chatgpt.site/?lang=en#try)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-antonrychagov-widthproof-0740b533/badge.svg)](https://www.tensorblock.co/mcp/servers/github-antonrychagov-widthproof-0740b533)


[Read the 360 px case study](docs/between-breakpoints.md) · [Watch the MCP results](https://widthproof.yanton.chatgpt.site/?lang=en#mcp) · [Share a result](https://github.com/AntonRychagov/widthproof/issues/1) · [Contribute](CONTRIBUTING.md)

## Try it with Node.js 22+

**Run the ticket example in a new, empty folder.** These commands work in PowerShell and POSIX shells. npm installs the [0.2.0 tarball](https://widthproof.yanton.chatgpt.site/widthproof-0.2.0.tgz) directly from the demo site. The copy step puts editable files in `examples/`.

```sh
npm init -y
npm install --save-dev https://widthproof.yanton.chatgpt.site/widthproof-0.2.0.tgz
npx playwright install chromium
node -e "require('node:fs').cpSync('node_modules/widthproof/examples','examples',{recursive:true,force:false})"
npx widthproof examples/order.json --out demo --no-fail
```

**Or build from source.** Unpack the [source ZIP](https://widthproof.yanton.chatgpt.site/widthproof-src.zip) and run these commands in the folder containing `package.json`.

```sh
npm ci
npx playwright install chromium
npm run demo
```

Open **`demo/index.html`** locally. Both routes check 27 widths with the original text and four variants, for 135 measurements. Look for three intentional failures. The payment label gets clipped, the booking code makes the page scroll sideways, and the fare name covers the help button. The demo uses `--no-fail` so you can inspect the report even when it finds issues.

[Run the generated Playwright tests and verify the CSS fix](#reproduce-and-fix). From a fresh source checkout, `npm run verify:demo` also checks both versions automatically.

## Connect an AI coding agent over MCP

WidthProof 0.2.0 includes a local **stdio** server named `widthproof-mcp`. Your client starts one process and exchanges requests over standard input and output. A manual launch waits for a client. The interactive website is a separate demo.

Choose one startup mode. Use `--demo` for the bundled ticket or `--config /absolute/path/to/checkout.json` for a trusted page. Start your app first. Restart the server after changing the config. Each scan loads the page again, so a CSS change only needs a rescan.

### Codex CLI

After installing the tarball, run these commands in the same folder. For a build from source, replace `node_modules/widthproof/dist/mcp.js` with `dist/mcp.js`.

```sh
codex mcp add widthproof -- node "$PWD/node_modules/widthproof/dist/mcp.js" --demo
codex mcp get widthproof
```

[Codex MCP configuration](https://developers.openai.com/codex/mcp/) describes tool timeouts. For slower pages, start with two widths and a single variant.

### Cursor

After installing the archive, merge this entry into your project's [`.cursor/mcp.json`](https://cursor.com/docs/context/mcp). From a source checkout, use `${workspaceFolder}/dist/mcp.js` instead.

```json
{
  "mcpServers": {
    "widthproof": {
      "command": "node",
      "args": ["${workspaceFolder}/node_modules/widthproof/dist/mcp.js", "--demo"]
    }
  }
}
```

For your own app replace `"--demo"` with `"--config", "${workspaceFolder}/checkout.json"`. The [example config](#check-your-page) below expects a local app on port 5173.

### Ask the agent to reproduce a bug

> Call widthproof_scan with widths [320, 360]. For each regression, report the selector and affected widths. Fetch the first available screenshot pair with widthproof_evidence. Get the Playwright test with widthproof_repro and propose a minimal CSS fix. Leave the source unchanged for now.

| Tool | Example arguments | Result |
| --- | --- | --- |
| `widthproof_scan` | `{"widths":[320,360],"variants":["Длинная кнопка"]}` | Summary with sample and baseline finding counts, affected widths, selectors, maximum impact and an index for each run. |
| `widthproof_evidence` | `{"index":0}` | Original and changed PNGs for the selected run when `hasEvidence` is true. |
| `widthproof_repro` | `{}` | Standalone Playwright test source for the latest scan. Save it before rescanning. |

The scan returns `structuredContent` and the same JSON as text. Fields include `widths`, `samples`, `baselineFindings` and `regressions`. Each regression includes `index`, `rule`, `selector`, `variant`, `widths`, `worstWidth`, `amount` and `hasEvidence`. An amount of 100 for `blocked` means that all nine sampled points were blocked. Other amounts are CSS pixels.

Use `{}` to scan all configured widths and variants. You may instead select up to 64 distinct custom integer widths inside the configured range and a subset of variant names. An MCP scan allows **500 measurements** including the original. Two widths × (one original + four demo variants) give ten measurements. For longer runs use the CLI. Read evidence and tests in the same session using zero-based indices from the latest scan.

For a custom project the generated MCP test omits the page address. Set `WIDTHPROOF_URL` to the page URL or local file path before running the saved spec. For the demo, use `./examples/order.html` from the folder where you ran the [quick start](#try-it-with-nodejs-22).

WidthProof never edits application files. A coding agent with separate editor access can apply the change and repeat the same scan. Use synthetic data. The MCP client receives tool results and may forward screenshots, selectors and test content to a model. Review the generated code before running it.

### Smoke test with the TypeScript SDK

Save this [SDK v1 example](https://github.com/modelcontextprotocol/typescript-sdk/blob/v1.x/docs/client.md) as `check.mjs` in the WidthProof source root. Run `node check.mjs` after `npm ci`, `npx playwright install chromium` and `npm run build`.

```js
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { resolve } from 'node:path';

const client = new Client({ name: 'widthproof-check', version: '1.0.0' });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [resolve('dist/mcp.js'), '--demo'],
  env: {
    ...(process.env.WIDTHPROOF_CHROMIUM ? { WIDTHPROOF_CHROMIUM: process.env.WIDTHPROOF_CHROMIUM } : {})
  }
});
try {
  await client.connect(transport);
  const result = await client.callTool({
    name: 'widthproof_scan',
    arguments: { widths: [320, 360] }
  });
  if (result.isError) throw new Error(JSON.stringify(result.content));
  console.log(result.structuredContent);
} finally {
  await client.close();
}
```

## Check your page

Save this as `checkout.json` and replace the URL and selectors with your own.

```json
{
  "url": "http://localhost:5173/checkout",
  "waitFor": "#pay",
  "range": { "from": 320, "to": 480, "step": 8, "extra": [359, 360, 375] },
  "variants": {
    "German": { "#pay": "Zahlung abschließen" },
    "Long reference": { "#code": "RZD-2027-WINTER-A40108-4482740193-01-EXPRESS" }
  }
}
```

Run `npx widthproof checkout.json` after installing the archive, or `node dist/cli.js checkout.json` from the built source tree. Use an HTTP(S) URL or an HTML path **relative to the JSON file**. Each variant maps unique CSS selectors to plain text. Target a leaf such as a span inside a button. Replacing a parent with nested markup, matching zero or multiple nodes, or losing the injected text during a rerender fails the scan.

| Option | Default | Behavior |
| --- | --- | --- |
| `range` | 320–768, step 32 | Integer widths from 240 to 3840 CSS px. Includes both endpoints and in-range `extra` widths. Set `step` to 1 to test every width. |
| `height` | 800 | Viewport height in CSS px, 200–3000. |
| `variants` | Required | 1–40 named cases. The original page uses the reserved name `base`. |
| `waitFor` | Omitted | Wait for a visible element before replacing text. Use a selector that signals the app has finished rendering. |
| `settleMs` | 0 | Wait 0–10,000 ms before two animation frames and font readiness. |
| `targets` | `[]` | Extra CSS selectors. Controls, `[data-wp]` and all replacement selectors are checked automatically. |
| `ignore` | `[]` | Skip matching subtrees for element checks. You can also mark them with `data-wp-ignore`. Document overflow is measured separately. |

Each CLI scan allows up to 1,500 widths and 10,000 width × case combinations including the original. Every combination reloads the page. Start with a coarse step and narrow the range around an issue.

## Read the evidence

The default output directory is `widthproof-report`. Use `--out DIR` to choose a dedicated folder. Repeated runs replace the generated files.

- `index.html` opens offline. Up to 12 runs get a second pass for paired viewport screenshots. A pair is kept only when the finding reproduces at the same severity.
- `report.json` includes the config, individual measurements, grouped regressions and available evidence.
- `summary.md` provides a short review for a pull request.
- `repro.spec.mjs` tests the worst observed width in each run. Keep this file before rescanning. A clean scan generates a skipped test.

A finding counts as new if the same rule and selector were absent from the original **at that width**. Existing issues remain in the measurements even if they get worse. Consecutive failing samples form a run. Widths between samples remain untested.

| Rule | What triggers it |
| --- | --- |
| `overflow` | Document width exceeds the viewport by more than 1 CSS px. |
| `clipped` | Text extends more than 1 CSS px beyond a clipping edge. The check accounts for intentional ellipsis, line clamping and scrollable regions. |
| `blocked` | All nine sampled points of a control's visible area hit other elements. The probe never clicks. |

The probe examines the main document at initial scroll position with reduced motion, an en-US locale and 1× pixel density. Substituting text does not exercise your translation loader or change text direction. Dynamic content, font differences and intentional overlays can affect results.

## Reproduce and fix

After either quick start, stay in the directory containing `demo/` and `examples/`. Install the test runner once with `npm install --save-dev @playwright/test@1.66.1`.

**macOS or Linux (POSIX shell)**

```sh
WIDTHPROOF_URL=./examples/order.html npx playwright test demo/repro.spec.mjs
```

**Windows (PowerShell)**

```powershell
$env:WIDTHPROOF_URL = "./examples/order.html"
npx playwright test demo/repro.spec.mjs
Remove-Item Env:WIDTHPROOF_URL
```

The original ticket should fail with `Regression with replacement copy`. In `examples/order.html`, insert the following line just before `</head>`.

```html
<link rel="stylesheet" href="./fix.css">
```

Repeat the block for your shell using the **same test file**. All three tests should pass. Scanning again first would overwrite that file.

If you see `ERR_FILE_NOT_FOUND`, check the working directory. The CLI resolves relative page paths from the JSON file's directory. The generated test resolves them from the shell's working directory. If you skipped the copy step, use `./node_modules/widthproof/examples/order.html` as `WIDTHPROOF_URL` to reproduce the original failures. For a running app, use its URL, for example `http://localhost:5173/checkout`.

## CI and privacy

Run `npm test` to check the source. On Linux CI, `npx playwright install --with-deps chromium` installs the browser and OS dependencies. After starting your app, run the CLI without `--no-fail`. Exit codes are **0** for a clean run, **1** for new findings and **2** for a configuration or runtime error. Save the report as a restricted CI artifact even when the check fails.

The CLI saves results on the machine running WidthProof. Only scan trusted pages. Their scripts run normally, can make network requests and can read the inserted text. Prefer synthetic data. `--no-screenshots` skips image capture and replay, but reports, specs and logs may still contain URLs, selectors and test data.

## Interactive fixture

Run `npm run demo:interactive` to check the train ticket from 320 to 420 CSS pixels in one-pixel steps, repeat the sweep with the patch, then generate `demo/index.html`. The **Try copy** tab changes the ticket locally and lets you toggle the CSS fix. This tab is specific to the bundled fixture. For your page, use the JSON configuration and CLI.

For reproducible scans, use Playwright's Chromium. To run the WidthProof CLI with another compatible Chromium build, set `WIDTHPROOF_CHROMIUM` to the actual executable path. For example, use `export WIDTHPROOF_CHROMIUM=/usr/bin/chromium` in a POSIX shell or `$env:WIDTHPROOF_CHROMIUM = "C:/Chromium/chrome.exe"` in PowerShell. This setting does not configure the separate Playwright test runner.
