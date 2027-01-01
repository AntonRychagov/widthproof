import { chromium } from 'playwright';

export async function openBrowser() {
  const executablePath = process.env.WIDTHPROOF_CHROMIUM || undefined;
  return chromium.launch({ executablePath, headless: true });
}
