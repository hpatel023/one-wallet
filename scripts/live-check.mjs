// Live check against the REAL site and Google web app.
//   node scripts/live-check.mjs            -> only checks the site can talk to Google (saves nothing)
//   node scripts/live-check.mjs signup     -> also signs up one test person (livetest.<time>@pomona.edu)
//   node scripts/live-check.mjs play URL   -> plays Round 2 on a personal link
// Afterwards, wipe test data with resetForLaunch (needs RESET_CONFIRMED = yes).
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';

const SITE = 'https://hpatel023.github.io/one-wallet/';
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => existsSync(p));
const mode = process.argv[2] || 'status';
mkdirSync('screenshots/live', { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const tile = (f, l) => page.locator('#f-' + f + ' label.tile', { hasText: l }).first().click();
try {
  if (mode === 'play') {
    await page.goto(process.argv[3]);
    await page.locator('text=Meet your partner').filter({ visible: true }).waitFor({ timeout: 40000 });
    await page.screenshot({ path: 'screenshots/live/r2-partner.png', fullPage: true });
    await page.click('text=Next: how it works');
    for (const [id, l] of [['a', '$4'], ['b', '$3'], ['c', 'Yes, if my pair is picked']]) await page.locator('#q-' + id + ' label.tile', { hasText: l }).first().click();
    await page.click('#comp-check');
    await tile('sent', '$2'); await tile('expected', '$2'); await page.click('#sender-next');
    for (let a = 1; a <= 5; a++) await page.selectOption('#ret-' + a, String(a));
    await tile('obligation', '4'); await page.click('#receiver-next');
    await page.fill('#study_guess', 'live test');
    await page.locator('#f-pay_same label.tile', { hasText: "Yes, that's right" }).click();
      await page.click('#submit-play');
    await page.locator('text=All done, thank you!').filter({ visible: true }).waitFor({ timeout: 40000 });
    await page.screenshot({ path: 'screenshots/live/r2-done.png', fullPage: true });
    console.log('LIVE ROUND 2 SAVED');
  } else {
    await page.goto(SITE);
    await page.locator('text=Get started').filter({ visible: true }).waitFor({ timeout: 40000 });
    console.log('LIVE STATUS OK: site reached Google and sign-ups are open');
    await page.screenshot({ path: 'screenshots/live/r1-welcome.png', fullPage: true });
    if (mode === 'signup') {
      await page.click('text=Get started'); await page.check('#consent-box'); await page.click('#consent-next');
      for (const [f, l] of [['animal', 'Owl'], ['college', 'Pomona'], ['saturday', 'Going out'], ['chronotype', 'Depends'], ['season', 'Spring'],
        ['class_year', '2028'], ['dining', 'Frary'], ['major', 'STEM'], ['involvement', 'Research']]) await tile(f, l);
      await page.click('#profile-next');
      const email = 'livetest.' + Date.now() + '@pomona.edu';
      await page.fill('#email', email);
      await tile('pay_method', 'Venmo'); await page.fill('#pay_handle', 'live-test-only');
      await page.click('#submit-signup');
      await page.locator("text=You're signed up!").filter({ visible: true }).waitFor({ timeout: 40000 });
      await page.screenshot({ path: 'screenshots/live/r1-done.png', fullPage: true });
      console.log('LIVE SIGN-UP SAVED: ' + email);
    }
  }
} catch (e) {
  await page.screenshot({ path: 'screenshots/live/FAILED.png', fullPage: true });
  console.log('FAILED: ' + e.message.split('\n')[0]);
  console.log('Page says: ' + (await page.innerText('main')).slice(0, 300));
  process.exitCode = 1;
} finally {
  if (errors.length) console.log('Browser errors:', errors);
  await browser.close();
}
