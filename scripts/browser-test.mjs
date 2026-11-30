// Headless browser test: clicks through Round 1 and Round 2 on phone and desktop sizes
// against the local demo server, checks the pretend Sheet, and saves screenshots.
// Usage: node scripts/browser-test.mjs
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8091;
const BASE = 'http://localhost:' + PORT;
const SHOTS = join(root, 'screenshots');
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p));

const VIEWPORTS = [
  { name: 'iphone', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' },
  { name: 'android', viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36' },
  { name: 'desktop', viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 }
];

async function admin(fn) {
  const r = await fetch(BASE + '/admin/run', { method: 'POST', body: JSON.stringify({ fn }) });
  return (await r.json()).message;
}
async function prop(k, v) { await fetch(BASE + '/admin/prop', { method: 'POST', body: JSON.stringify({ k, v }) }); }
async function state() { return (await fetch(BASE + '/admin/state')).json(); }
function rowsOf(s, tab) { const [h, ...rows] = s.sheets[tab] || [[]]; return rows.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]]))); }

const results = [];
function check(name, cond) { results.push({ name, ok: !!cond }); if (!cond) console.log('   ✖ ' + name); }

async function run() {
  const server = spawn(process.execPath, [join(root, 'scripts/dev.mjs')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'pipe' });
  await new Promise((res, rej) => { server.stdout.on('data', (d) => { if (String(d).includes('Control panel')) res(); }); server.on('exit', rej); setTimeout(() => rej(new Error('server did not start')), 10000); });
  rmSync(SHOTS, { recursive: true, force: true });
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const gallery = [];
  try {
    for (const vp of VIEWPORTS) {
      console.log('\n== ' + vp.name + ' ' + vp.viewport.width + 'x' + vp.viewport.height);
      mkdirSync(join(SHOTS, vp.name), { recursive: true });
      await admin('demo:wipe');
      const { name, ...ctxOpts } = vp;
      const ctx = await browser.newContext(ctxOpts);
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      let k = 0;
      const shot = async (label, p = page) => {
        await p.waitForTimeout(150);
        const file = join(SHOTS, vp.name, String(++k).padStart(2, '0') + '-' + label + '.png');
        await p.screenshot({ path: file, fullPage: true });
        gallery.push({ vp: vp.name, label, file: vp.name + '/' + file.split(/[\\/]/).pop() });
      };
      const visible = (sel) => page.locator(sel).filter({ visible: true });
      const layoutCheck = async (where) => {
        const m = await page.evaluate((w) => {
          const smallTargets = [...document.querySelectorAll('.tile > span, .btn, select, input[type=email], input[type=text]')]
            .filter((e) => e.offsetParent !== null).filter((e) => e.getBoundingClientRect().height < 44).length;
          return { overflow: document.documentElement.scrollWidth > w + 1 || window.innerWidth > w + 1, smallTargets };
        }, vp.viewport.width);
        check(vp.name + ' ' + where + ': no sideways scrolling', !m.overflow);
        check(vp.name + ' ' + where + ': tap targets ≥ 44px tall', m.smallTargets === 0);
      };

      // ---------------- ROUND 1 ----------------
      await page.goto(BASE + '/');
      await visible('text=Get started').waitFor();
      check(vp.name + ' welcome mentions 20 paid', (await page.textContent('[data-step=welcome]')).includes('20 participants will be paid up to $10 each'));
      check(vp.name + ' welcome does not reveal same/different', !/same college|different college|same-college/i.test(await page.textContent('[data-step=welcome]')));
      check(vp.name + ' accepts replies only from Google script domains', await page.evaluate(() =>
        !OWApp.allowedOrigin('https://evil.example') && !OWApp.allowedOrigin('https://script.googleusercontent.com.evil.example') &&
        !OWApp.allowedOrigin('https://evil-googleusercontent.com') && !OWApp.allowedOrigin('http://n-abc-0lu-script.googleusercontent.com') &&
        OWApp.allowedOrigin('https://n-abc123-0lu-script.googleusercontent.com') && OWApp.allowedOrigin('https://script.google.com')));
      await layoutCheck('welcome');
      await shot('r1-welcome');
      await page.click('text=Get started');
      await shot('r1-consent');
      check(vp.name + ' consent has payment sentence', (await page.textContent('[data-step=consent]')).includes("After the study closes, 10 pairs (20 people) will be picked at random"));
      await page.click('#consent-next');
      check(vp.name + ' consent box is required', await page.isVisible('text=Please tick the box to take part.'));
      await page.check('#consent-box');
      await page.click('#consent-next');
      await visible('text=Build your profile card').waitFor();
      await shot('r1-profile-empty');
      await page.click('#profile-next');
      check(vp.name + ' profile requires answers', await page.isVisible('text=Please answer the questions marked in red.'));
      await shot('r1-profile-errors');
      const tile = async (field, label) => page.locator('#f-' + field + ' label.tile', { hasText: label }).first().click();
      await tile('animal', 'Fox'); await tile('college', 'Scripps');
      check(vp.name + ' live preview updates', (await page.textContent('#card-preview')).includes('Scripps'));
      check(vp.name + ' no fun-fact questions', (await page.locator('#f-saturday, #f-chronotype, #f-season').count()) === 0);
      await tile('class_year', '2027'); await tile('dining', 'Malott'); await tile('major', 'Undecided'); await tile('major', 'Econ / business'); await tile('major', 'Psych / neuro');
      check(vp.name + ' double major: two picked, Undecided cleared', (await page.locator('#f-major input:checked').count()) === 2 && (await page.locator('#f-major input[value=undecided]:checked').count()) === 0);
      await tile('involvement', 'Clubs / student orgs'); await tile('involvement', 'Campus job');
      await tile('involvement', 'None of these');
      check(vp.name + ' "None of these" is exclusive', (await page.locator('#f-involvement input:checked').count()) === 1);
      await tile('involvement', 'Research');
      check(vp.name + ' picking another clears "None of these"', (await page.locator('#f-involvement input[value=none]:checked').count()) === 0);
      const previewText = await page.textContent('#card-preview');
      check(vp.name + ' card shows the full profile incl. both majors', ['Malott', '2027', 'Econ / business', 'Psych / neuro', 'Research'].every((w) => previewText.includes(w)));
      check(vp.name + ' card never shows email or payment info', !/@|Venmo|Zelle/.test(previewText));
      await layoutCheck('profile');
      await shot('r1-profile-filled');
      // refresh keeps answers
      await page.reload();
      await visible('text=Build your profile card').waitFor();
      check(vp.name + ' refresh keeps profile answers', (await page.locator('#f-animal input[value=fox]').isChecked()) && (await page.locator('#f-involvement input[value=research]').isChecked()));
      await page.click('#profile-next');
      await visible('text=How do we reach and pay you?').waitFor();
      await page.click('#submit-signup');
      check(vp.name + ' name is required', await page.isVisible('text=Enter your first and last name'));
      await page.fill('#name', 'Testy McTest');
      await page.fill('#email', 'harry@gmail.com');
      await tile('pay_method', 'Venmo');
      await page.fill('#pay_handle', 'harry-test');
      await page.click('#submit-signup');
      check(vp.name + ' non-school email rejected', await page.isVisible('text=Use your school email'));
      await shot('r1-contact-error');
      const myEmail = 'me.' + vp.name + '@pomona.edu';
      await page.fill('#email', myEmail);
      check(vp.name + ' email/college mismatch flagged', await page.isVisible('#mismatch'));
      await layoutCheck('contact');
      await shot('r1-contact-mismatch-warning');
      await page.click('#submit-signup');
      await visible("text=You're signed up!").waitFor();
      await shot('r1-done');
      await page.reload();
      await visible("text=You're signed up!").waitFor();
      check(vp.name + ' refresh after sign-up stays on done page', true);
      // duplicate email in a fresh browser
      const ctx2 = await browser.newContext(ctxOpts); const p2 = await ctx2.newPage();
      await p2.goto(BASE + '/'); await p2.click('text=Get started'); await p2.check('#consent-box'); await p2.click('#consent-next');
      for (const [f, l] of [['animal', 'Bee'], ['college', 'Pomona'], ['class_year', '2028'], ['dining', 'Frary'], ['major', 'STEM'], ['involvement', 'Research']]) await p2.locator('#f-' + f + ' label.tile', { hasText: l }).first().click();
      await p2.click('#profile-next'); await p2.fill('#name', 'Other Person'); await p2.fill('#email', myEmail.toUpperCase());
      await p2.locator('#f-pay_method label.tile', { hasText: 'Zelle' }).click(); await p2.fill('#pay_handle', '909-555-0100');
      await p2.click('#submit-signup');
      await p2.locator('text=This email has already signed up').first().waitFor();
      check(vp.name + ' duplicate email blocked', true);
      await shot('r1-duplicate-email', p2);
      await ctx2.close();

      let s = await state();
      check(vp.name + ' sign-up saved: profile in Participants, name and email only in Contacts',
        rowsOf(s, 'Participants').length === 1 && !/@|Testy/.test(JSON.stringify(s.sheets.Participants)) && rowsOf(s, 'Contacts')[0].email === myEmail && rowsOf(s, 'Contacts')[0].name === 'Testy McTest');
      check(vp.name + ' mismatch flag stored', rowsOf(s, 'Participants')[0].email_college_mismatch === 'true');

      // ---------------- between rounds ----------------
      await admin('demo:add20');             // 21 people → odd number → one extra match
      console.log('   ' + await admin('closeSignups'));
      const p3 = await ctx.newPage();
      await ctx.clearCookies();
      const fresh = await browser.newContext(ctxOpts); const pf = await fresh.newPage();
      await pf.goto(BASE + '/'); await pf.locator('text=Sign-ups are closed.').waitFor();
      check(vp.name + ' closed sign-ups message', true);
      await shot('r1-signups-closed', pf);
      await fresh.close(); await p3.close();
      console.log('   ' + await admin('makePairs'));
      await admin('previewRound2Emails');
      s = await state();
      const ml = rowsOf(s, 'MailingList');
      const mine = ml.find((r) => r.email === myEmail);
      const link = mine.personal_link;
      check(vp.name + ' personal link format', /^http:\/\/localhost:\d+\/play\.html\?t=T[0-9a-f]{64}$/.test(link));
      check(vp.name + ' EmailPreview written, nothing sent', s.sheets.EmailPreview && s.outbox.length === 0);
      await page.goto(link); await visible("text=This round isn't open yet.").waitFor();
      await shot('r2-not-open-yet');
      // test email
      await admin('sendTestEmail');
      s = await state();
      const testLink = s.outbox[0].body.match(/http:\/\/localhost:\d+\/play\.html\?t=T[0-9a-f]{64}/)[0];
      await page.goto(testLink); await visible('text=Meet your partner').waitFor();
      check(vp.name + ' test link shows TEST banner', await page.isVisible('#test-banner'));
      await shot('r2-test-link');
      console.log('   ' + await admin('openRound2'));

      // ---------------- ROUND 2 ----------------
      await page.goto(BASE + '/play.html?t=T' + 'a'.repeat(64)); await visible("text=This link isn't valid").waitFor();
      await shot('r2-invalid-link');
      await page.goto(link);
      await visible('text=Meet your partner').waitFor();
      check(vp.name + ' partner wording', (await page.textContent('[data-step=partner]')).includes('This is your partner. They see your card too. Neither of you is told who the other is.'));
      check(vp.name + ' no TEST banner on real link', !(await page.isVisible('#test-banner')));
      const pairs = rowsOf(s, 'Pairs');
      const myPair = pairs.find((p) => p.extra_match === 'false' && (p.pid_a === mine.pid || p.pid_b === mine.pid)) ||
        pairs.find((p) => p.extra_match === 'true' && p.pid_a === mine.pid);
      const partnerPid = myPair.pid_a === mine.pid ? myPair.pid_b : myPair.pid_a;
      const partner = rowsOf(s, 'Participants').find((p) => p.pid === partnerPid);
      const cardText = await page.textContent('#partner-card');
      const colLabel = { CMC: 'Claremont McKenna (CMC)', Pitzer: 'Pitzer', Pomona: 'Pomona', Scripps: 'Scripps' }[partner.college];
      check(vp.name + ' shows the real partner card', cardText.includes(colLabel));
      check(vp.name + ' partner card has no names or emails', !/@|Demo [A-Z]|Testy/.test(cardText));
      const myNote = (await page.isVisible('#partner-note')) ? await page.textContent('#partner-note') : '';
      await layoutCheck('partner');
      await shot('r2-partner');
      await page.click('text=Next: how it works');
      await visible('text=How the game works').waitFor();
      await shot('r2-rules');
      const q = (id, label) => page.locator('#q-' + id + ' label.tile', { hasText: label }).first().click();
      await page.click('#comp-check');
      check(vp.name + ' must answer comprehension', await page.isVisible('text=Please answer every question.'));
      await q('a', '$4'); await q('b', '$6'); await q('c', 'Yes, if my pair is picked');
      await page.click('#comp-check');
      check(vp.name + ' wrong answer blocks and explains', await page.isVisible('text=They kept $2 and got $1 back'));
      await shot('r2-comprehension-wrong');
      await q('b', '$3');
      await page.click('#comp-check');
      await visible('text=How much do you send?').waitFor();
      await shot('r2-sender-empty');
      await page.locator('#f-sent label.tile', { hasText: '$3' }).click();
      check(vp.name + ' live keep/get', (await page.textContent('#keep-amt')) === '$2' && (await page.textContent('#get-amt')) === '$6');
      check(vp.name + ' expectation offers $0–$6', (await page.locator('#f-expected input').count()) === 7);
      await page.locator('#f-expected label.tile', { hasText: '$4' }).click();
      await layoutCheck('sender');
      await shot('r2-sender-filled');
      await page.reload();
      await visible('text=How much do you send?').waitFor();
      check(vp.name + ' refresh keeps sender choices', await page.locator('#f-sent input[value="3"]').isChecked() && await page.locator('#f-expected input[value="4"]').isChecked());
      await page.click('#sender-next');
      await visible("text=If you're the receiver").waitFor();
      await shot('r2-receiver-empty');
      await page.click('#receiver-next');
      check(vp.name + ' receiver rows required', await page.isVisible('text=Please choose an amount for every row.'));
      for (let a = 1; a <= 5; a++) await page.selectOption('#ret-' + a, String(a));
      check(vp.name + ' receiver $0 row says nothing to send back', (await page.textContent('#rtable-body')).includes('nothing to send back'));
      check(vp.name + ' you-keep column is live', (await page.textContent('#row-5')).includes('$5'));
      await page.locator('#f-obligation label.tile', { hasText: '4' }).click();
      await layoutCheck('receiver');
      await shot('r2-receiver-filled');
      await page.click('#receiver-next');
      await visible('text=A few last questions').waitFor();
      await page.locator('#f-gender label.tile', { hasText: 'Prefer to self-describe' }).click();
      check(vp.name + ' self-describe box appears', await page.isVisible('#gender_self'));
      await page.locator('#f-gender label.tile', { hasText: 'Woman' }).click();
      await page.locator('#f-race label.tile', { hasText: 'Asian' }).click();
      await page.locator('#f-identify label.tile', { hasText: '6' }).click();
      await page.locator('#f-interact label.tile', { hasText: 'Weekly' }).click();
      await page.locator('#f-friends label.tile', { hasText: 'About half' }).click();
      await page.locator('#f-partner_effect label.tile', { hasText: '2' }).click();
      await page.locator('#f-played_before label.tile', { hasText: /^No$/ }).click();
      await page.fill('#study_guess', '=SUM(1,2) trust between colleges');
      await layoutCheck('questionnaire');
      await shot('r2-questionnaire');
      await page.locator('#f-pay_same label.tile', { hasText: "Yes, that's right" }).click();
      await page.click('#submit-play');
      await visible('text=All done, thank you!').waitFor();
      const done = await page.textContent('[data-step=done]');
      check(vp.name + ' debrief text', done.includes('The purpose of this study was to see whether trust between students depends on whether they go to the same Claremont College.'));
      check(vp.name + ' debrief: please don\'t discuss', done.includes("Please don't discuss the details with other students, since some may not have participated yet."));
      check(vp.name + ' debrief contacts', ['sflynn@scrippscollege.edu', 'hpatel63@cmc.edu', 'rsegura@students.pitzer.edu', 'avalischools@gmail.com', 'jdlk2023@mymail.pomona.edu'].every((e) => done.includes(e)));
      await shot('r2-done-debrief');
      s = await state();
      const r2 = rowsOf(s, 'Round2').find((r) => r.pid === mine.pid);
      check(vp.name + ' Round 2 saved correctly', r2 && r2.sent === '3' && r2.expected_back === '4' && r2.return_if_5 === '5' && r2.obligation === '4' &&
        r2.comp_b_first === '6' && r2.comp_b_tries === '2' && r2.comp_a_tries === '1' && r2.identify === '6' && r2.study_guess === '=SUM(1,2) trust between colleges');
      check(vp.name + ' no formula stored', !JSON.stringify(s.sheets).includes('⚠ FORMULA'));
      check(vp.name + ' MailingList marked finished', rowsOf(s, 'MailingList').find((r) => r.pid === mine.pid).finished === 'true');
      // same link in another browser → already finished
      const ctx4 = await browser.newContext(ctxOpts); const p4 = await ctx4.newPage();
      await p4.goto(link); await p4.locator("text=You've already finished, thank you!").waitFor();
      check(vp.name + ' reused link → already finished', true);
      await shot('r2-already-finished', p4);
      // odd-number person sees the honest note
      const extra = pairs.find((p) => p.extra_match === 'true');
      const ODD = 'Because an odd number of people signed up, your partner is also matched with one other participant.';
      if (extra.pid_a === mine.pid) {
        check(vp.name + ' odd-number wording shown (test person was the extra one)', myNote.includes(ODD));
      } else {
        await p4.goto(ml.find((r) => r.pid === extra.pid_a).personal_link);
        await p4.locator('text=Meet your partner').waitFor();
        check(vp.name + ' odd-number wording shown', (await p4.textContent('#partner-note')).includes(ODD));
        await shot('r2-odd-number-note', p4);
      }
      // round closed
      console.log('   ' + await admin('closeRound2'));
      const other = ml.find((r) => r.pid !== mine.pid && r.pid !== extra.pid_a);
      await p4.goto(other.personal_link); await p4.locator('text=This round is closed.').waitFor();
      check(vp.name + ' closed round message', true);
      await shot('r2-round-closed', p4);
      await ctx4.close();
      check(vp.name + ' no browser errors', errors.length === 0);
      if (errors.length) console.log(errors);
      if (vp.name === 'desktop') {
        await admin('demo:playall'); await admin('makeSummary'); await admin('makePayouts');
        await page.goto(BASE + '/admin'); await page.waitForTimeout(600);
        await shot('demo-control-panel');
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.kill();
  }
  // gallery page
  const html = '<!DOCTYPE html><meta charset="utf-8"><title>Screenshots</title><style>body{font-family:system-ui;background:#eee;margin:20px}h2{margin-top:30px}' +
    '.g{display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start}figure{margin:0;background:#fff;padding:8px;border-radius:10px;width:300px}figure.desktop{width:460px}img{width:100%;border:1px solid #ddd}figcaption{font-size:13px;margin-top:4px}</style>' +
    '<h1>Four Colleges, One Wallet: every page</h1>' + VIEWPORTS.map((v) => '<h2>' + v.name + ' (' + v.viewport.width + '×' + v.viewport.height + ')</h2><div class="g">' +
      gallery.filter((x) => x.vp === v.name).map((x) => '<figure class="' + v.name + '"><a href="' + x.file + '"><img src="' + x.file + '" loading="lazy"></a><figcaption>' + x.label + '</figcaption></figure>').join('') + '</div>').join('');
  writeFileSync(join(SHOTS, 'index.html'), html);
  const failed = results.filter((r) => !r.ok);
  console.log('\nBrowser checks: ' + (results.length - failed.length) + ' passed, ' + failed.length + ' failed. Screenshots: ' + gallery.length + ' in screenshots/');
  if (failed.length) { failed.forEach((f) => console.log('  ✖ ' + f.name)); process.exit(1); }
}
run().catch((e) => { console.error(e); process.exit(1); });
