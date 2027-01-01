# Right-to-left checkout

A small Arabic checkout page with `lang="ar" dir="rtl"`. The short label on the payment button, `ادفع الآن` ("Pay now"), fits at both tested widths. The longer one, `تأكيد الطلب والدفع ببطاقة الائتمان المحفوظة` ("Confirm the order and pay with the saved credit card"), is cut off on the left at 320 px and fits at 640 px.

Run these from the repository root after `npm ci`, `npx playwright install chromium` and `npm run build`.

1. Scan the original page. Expect one `clipped` finding for `#pay` at 320 px.

   ```sh
   node dist/cli.js examples/rtl/checkout.json --out rtl-before --no-fail
   ```

2. Add this line just before `</head>` in `checkout.html`. The fix lets the label wrap.

   ```html
   <link rel="stylesheet" href="./fix.css">
   ```

3. Scan again. Expect no findings.

   ```sh
   node dist/cli.js examples/rtl/checkout.json --out rtl-after
   ```

Remove the line from step 2 afterwards: `test/rtl.test.mjs` expects the original page to fail. The names and prices are made up.
