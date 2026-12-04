// Clicks through the two-partner TEST page on phone and desktop sizes (local demo server), saves screenshots.
// Usage: node scripts/test-two-partners-check.mjs   (needs `node scripts/dev.mjs` running on PORT, default 8095)
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
const BASE = process.argv[2] || 'http://localhost:8095';
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => existsSync(p));
mkdirSync('screenshots/two-partners', { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME });
let failures = 0;
const check = (name, ok) => { if (!ok) { failures++; console.log('  ✖ ' + name); } else console.log('  ✔ ' + name); };
for (const vp of [{ name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, { name: 'desktop', viewport: { width: 1280, height: 860 } }]) {
  const { name, ...opts } = vp;
  console.log(name);
  const page = await (await browser.newContext(opts)).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const requests = [];
  page.on('request', (r) => { if (r.method() === 'POST') requests.push(r.url()); });
  await page.goto(BASE + '/test-two-partners.html');
  const shot = (n) => page.screenshot({ path: `screenshots/two-partners/${name}-${n}.png`, fullPage: true });
  check('two cards shown', (await page.textContent('#card-A')).includes('Pomona') && (await page.textContent('#card-B')).includes('Scripps'));
  check('TEST banner visible', await page.isVisible('.test-banner'));
  await shot('1-partners');
  await page.click('text=Next: how it works'); await shot('2-rules');
  await page.click('text=Start with Partner A');
  await page.click('#next-A');
  check('Partner A requires answers', await page.isVisible('#sum-A >> text=Please choose an amount for every row.'));
  await page.locator('#sent-A label.tile', { hasText: '$4' }).click();
  await page.locator('#expect-A label.tile', { hasText: '$5' }).click();
  for (let s = 1; s <= 5; s++) await page.selectOption('#ret-A-' + s, String(s));
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  check('no sideways scrolling', w <= vp.viewport.width + 1);
  await shot('3-partnerA');
  await page.click('#next-A');
  await page.locator('#sent-B label.tile', { hasText: '$1' }).click();
  await page.locator('#expect-B label.tile', { hasText: '$0' }).click();
  for (let s = 1; s <= 5; s++) await page.selectOption('#ret-B-' + s, '0');
  await shot('4-partnerB');
  await page.click('#next-B');
  const summary = await page.textContent('#summary');
  check('summary compares both partners', summary.includes('You sent$4$1') || (summary.includes('$4') && summary.includes('$1')));
  await shot('5-done');
  check('nothing sent to any server', requests.length === 0);
  check('no page errors', errors.length === 0);
}
await browser.close();
console.log(failures ? failures + ' FAILED' : 'ALL CHECKS PASSED');
process.exitCode = failures ? 1 : 0;
