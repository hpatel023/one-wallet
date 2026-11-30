// Measures how long the live sign-up page takes to get past "Loading…", in normal Chrome and in
// Chrome with third-party cookies blocked (a common privacy setting, and the default in Incognito).
// Usage: node scripts/live-timing.mjs [site-url]
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
const SITE = process.argv[2] || 'https://hpatel023.github.io/one-wallet/';
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => existsSync(p));
const modes = [
  { name: 'normal Chrome', args: [] },
  { name: '3rd-party cookies BLOCKED', args: ['--test-third-party-cookie-phaseout'] }
];
for (const m of modes) {
  const browser = await chromium.launch({ executablePath: CHROME, args: m.args });
  const page = await (await browser.newContext()).newPage();
  const t0 = Date.now();
  await page.goto(SITE + (SITE.includes('?') ? '&' : '?') + 'nocache=' + Date.now());
  const shown = await Promise.race([
    page.locator('text=Get started').filter({ visible: true }).waitFor({ timeout: 75000 }).then(() => 'welcome page'),
    page.locator("text=We couldn't connect").filter({ visible: true }).waitFor({ timeout: 75000 }).then(() => 'ERROR page')
  ]).catch(() => 'still Loading after 75s');
  console.log(`${m.name}: ${shown} after ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  await browser.close();
}
