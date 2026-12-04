// Runs the real Code.gs in Node against fake Google services, with 100 simulated participants.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { OW, CODE, codeOnDisk, makeSignup, makePlay, world, signUpMany, toRound2, tokens, sid } from './helpers.mjs';
import { createGas } from '../scripts/gas-fakes.mjs';

const eq = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);
const isDate = (v) => Object.prototype.toString.call(v) === '[object Date]';
const COLLEGE_WORDS = /claremont|mckenna|cmc|pomona|pitzer|scripps|mudd|sagehen|stag|athena|frary|frank|collins|malott|mcconnell|oldenborg|hoch/i;

// ---------------------------------------------------------------- build & rules
test('Code.gs is built from the shared rules file and is up to date', () => {
  assert.equal(codeOnDisk(), CODE, 'run: node scripts/build.mjs');
  assert.ok(CODE.includes(readFileSync(new URL('../js/rules.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')));
  new vm.Script(CODE); // parses
});

test('budget constants and the exact payment sentence', () => {
  assert.equal(OW.BUDGET, 100); assert.equal(OW.PAIRS_TO_PAY, 10); assert.equal(OW.ENDOWMENT, 5); assert.equal(OW.MULTIPLIER, 2);
  assert.equal(OW.PAYMENT_SENTENCE,
    "After the study closes, 10 pairs (20 people) will be picked at random and paid real money by Venmo or Zelle, based on both people's actual choices ($0 to $10 each). Any of your choices could be the one that counts, so treat each one as real money.");
  assert.equal(OW.PAIRS_TO_PAY * OW.MAX_PAIR_EARNINGS, OW.BUDGET, 'worst case equals the budget exactly');
});

test('the $50 version (BUDGET 50, PAIRS_TO_PAY 5) updates the wording and stays within budget', () => {
  const src = readFileSync(new URL('../js/rules.js', import.meta.url), 'utf8')
    .replace('var BUDGET = 100;', 'var BUDGET = 50;').replace('var PAIRS_TO_PAY = 10;', 'var PAIRS_TO_PAY = 5;');
  const ctx = vm.createContext({}); vm.runInContext(src, ctx);
  assert.match(ctx.OW.PAYMENT_SENTENCE, /^After the study closes, 5 pairs \(10 people\) will be picked/);
  assert.equal(ctx.OW.PAIRS_TO_PAY * ctx.OW.MAX_PAIR_EARNINGS, 50);
});

test('payoff math: sender = 5 − sent + returned, receiver = 2 × sent − returned', () => {
  for (let s = 0; s <= 5; s++) for (let r = 0; r <= 2 * s; r++) {
    const p = OW.payoffs(s, r);
    assert.equal(p.sender, 5 - s + r); assert.equal(p.receiver, 2 * s - r);
    assert.equal(p.sender + p.receiver, 5 + s); assert.ok(p.sender + p.receiver <= 10);
  }
  eq(OW.payoffs(3, 2), { sender: 4, receiver: 4 }); // the rules-page example
  assert.throws(() => OW.payoffs(6, 0)); assert.throws(() => OW.payoffs(2, 5)); assert.throws(() => OW.payoffs(2.5, 0)); assert.throws(() => OW.payoffs(-1, 0));
});

test('comprehension answers match the protocol: $4, $3, "Yes, if my pair is picked"', () => {
  const [a, b, c] = OW.COMPREHENSION;
  assert.equal(OW.label(a.options, a.correct), '$4');
  assert.equal(OW.label(b.options, b.correct), '$3');
  assert.equal(OW.label(c.options, c.correct), 'Yes, if my pair is picked');
  eq(c.options.map((o) => o.label), ['Yes, if my pair is picked', "No, it's hypothetical", 'Only if I send $5']);
  assert.equal(OW.payoffs(2, 0).receiver + 0, 4);
  assert.equal(OW.payoffs(3, 1).sender, 3);
});

// ---------------------------------------------------------------- public card has no college hints
test('public card: the whole profile, but never name, email or payment info', () => {
  eq(OW.PUBLIC_CARD_FIELDS, ['animal', 'college', 'class_year', 'major', 'involvement', 'dining']);
  for (const list of [OW.ANIMALS]) {
    for (const o of list) assert.doesNotMatch(o.label + ' ' + o.id, COLLEGE_WORDS, o.label);
  }
  const card = OW.publicCard(makeSignup('Scripps').profile);
  eq(Object.keys(card).sort(), [...OW.PUBLIC_CARD_FIELDS].sort());
  for (const k of ['email', 'pay_method', 'pay_handle', 'pid', 'submission_id', 'name']) assert.ok(!(k in card), k);
  const lines = OW.cardLines(OW.publicCard({ animal: 'fox', college: 'Scripps', class_year: '2027', major: 'stem;econ', involvement: 'clubs;job', dining: 'malott', name: 'Jane Doe' }));
  const text = lines.facts.map((f) => f.label + ': ' + f.value).join(' | ');
  for (const want of ['Class year: 2027', 'Major areas: STEM, Econ / business', 'Involved in: Clubs / student orgs, Campus job', 'Favorite 5C dining hall: Malott']) assert.ok(text.includes(want), want);
  assert.ok(!JSON.stringify(lines).includes('Jane'), 'name never on the card');
});

test('stand-alone script: setup creates the private Sheet once and everything uses it', () => {
  const g = createGas(CODE, { standalone: true });
  assert.match(g.ctx.setup(), /Created your private Sheet "One Wallet DATA \(private\)"/);
  assert.ok(g.env.props.SHEET_ID);
  assert.doesNotMatch(g.ctx.setup(), /Created/);
  assert.equal(g.env.created, 1);
  signUpMany(g, 4);
  assert.equal(g.tab('Participants').length, 4);
  eq(g.env.book.getSheets().map((s) => s.getName()).sort(), ['Contacts', 'Participants', 'Round2']);
});

// ---------------------------------------------------------------- web app transport
test('replies go to the allowed origin with the nonce, can be framed, and bad nonces are rejected', () => {
  const g = world();
  const r = g.post('status', {}, 'abcdefghijklmnop1234');
  assert.equal(r.nonce, 'abcdefghijklmnop1234');
  assert.equal(r._origin, 'https://hpatel023.github.io');
  assert.equal(r._xframe, 'ALLOWALL');
  assert.equal(r.stage, 'round1');
  const bad = g.decodeReply(g.ctx.doPost({ parameter: { payload: '{"action":"status"}', nonce: 'x<script>' } }));
  assert.equal(bad.error, 'bad_request'); assert.equal(bad.nonce, '');
  const junk = g.decodeReply(g.ctx.doPost({ parameter: { payload: 'not json', nonce: 'abcdefghijklmnop1234' } }));
  assert.equal(junk.ok, false);
  // a "</script>" in data can't break out of the reply page
  const s = makeSignup('CMC'); s.profile.animal = '</script><script>alert(1)</script>';
  const res = g.post('signup', { data: s });
  assert.ok(!res._html.slice(30).includes('</script><script>'));
});

// ---------------------------------------------------------------- Round 1
test('100 participants sign up; duplicates, retries and bad emails are handled', () => {
  const g = world();
  const people = signUpMany(g, 100);
  assert.equal(g.tab('Participants').length, 100);
  assert.equal(g.tab('Contacts').length, 100);
  // Emails never in research tab
  for (const row of g.raw('Participants')) assert.ok(!row.some((v) => /@/.test(String(v))), 'no email in Participants');
  // Retry with the same submission_id (dropped connection) → same pid, no duplicate
  const again = g.post('signup', { data: people[0] });
  assert.equal(again.ok, true); assert.equal(again.pid, people[0].pid);
  assert.equal(g.tab('Participants').length, 100);
  // Same email, new submission, different case → rejected
  const dup = makeSignup('CMC'); dup.contact.email = people[0].contact.email.toUpperCase();
  const d = g.post('signup', { data: dup });
  assert.equal(d.ok, false); assert.equal(d.error, 'duplicate_email');
  assert.equal(g.tab('Contacts').length, 100);
  // Non-school email rejected; subdomains accepted
  for (const bad of ['me@gmail.com', 'me@pomona.edu.evil.com', 'me@notpomona.edu', 'me@hmc.edu', 'me@claremontmckenna.edu.evil.com', 'nope']) {
    const s = makeSignup('Pomona'); s.contact.email = bad;
    assert.equal(g.post('signup', { data: s }).error, 'invalid', bad);
  }
  for (const good of ['a@mymail.pomona.edu', 'b@students.pitzer.edu', 'c@students.claremontmckenna.edu', 'f@claremontmckenna.edu', 'd@cmc.edu', 'e@scrippscollege.edu']) {
    const s = makeSignup(); s.contact.email = good;
    assert.equal(g.post('signup', { data: s }).ok, true, good);
  }
});

test('email/college mismatch is flagged, not blocked', () => {
  const g = world();
  const s = makeSignup('Scripps'); s.contact.email = 'x1@pomona.edu';
  const r = g.post('signup', { data: s });
  assert.equal(r.ok, true);
  assert.equal(g.tab('Participants')[0].email_college_mismatch, true);
  const s2 = makeSignup('Pomona'); s2.contact.email = 'x2@mymail.pomona.edu';
  g.post('signup', { data: s2 });
  assert.equal(g.tab('Participants')[1].email_college_mismatch, false);
});

test('server-side validation rejects impossible sign-ups', () => {
  const g = world();
  const cases = [
    (s) => { s.profile.animal = 'cat'; }, (s) => { s.profile.college = 'Harvey Mudd'; }, (s) => { s.profile.major = ''; }, (s) => { s.profile.major = []; }, (s) => { s.profile.major = ['undecided', 'stem']; }, (s) => { s.profile.major = ['stem', 'stem']; }, (s) => { s.profile.major = ['stem', 'econ', 'gov', 'arts']; },
    (s) => { s.contact.name = ''; }, (s) => { s.contact.name = 'x'; }, (s) => { s.contact.name = '=HYPERLINK(1)'; }, (s) => { s.contact.name = 'a'.repeat(81); },
    (s) => { s.profile.class_year = '2031'; }, (s) => { s.profile.involvement = ['none', 'clubs']; }, (s) => { s.profile.involvement = []; },
    (s) => { s.profile.involvement = ['clubs', 'clubs']; }, (s) => { s.contact.pay_method = 'PayPal'; }, (s) => { s.contact.pay_handle = 'x'; },
    (s) => { s.contact.pay_method = 'Zelle'; s.contact.pay_handle = '12'; }, (s) => { s.submission_id = 'short'; },
    (s) => { s.profile.dining = { a: 1 }; }
  ];
  for (const mut of cases) { const s = makeSignup('CMC'); mut(s); assert.equal(g.post('signup', { data: s }).error, 'invalid', mut.toString()); }
  assert.equal(g.tab('Participants').length, 0);
  const z = makeSignup('CMC', { contact: { pay_method: 'Zelle', pay_handle: '(909) 555-0123' } });
  assert.equal(g.post('signup', { data: z }).ok, true);
  assert.equal(String(g.tab('Contacts')[0].pay_handle), '9095550123');
});

test('formula injection is neutralized', () => {
  assert.equal(OW.safeCell('=HYPERLINK("x")'), "'=HYPERLINK(\"x\")");
  assert.equal(OW.safeCell('+1'), "'+1"); assert.equal(OW.safeCell('-2'), "'-2"); assert.equal(OW.safeCell('@x'), "'@x");
  assert.equal(OW.safeCell('ok'), 'ok'); assert.equal(OW.safeCell(5), 5);
  const g = world();
  signUpMany(g, 2, ['CMC', 'CMC']);
  toRound2(g);
  const [t] = tokens(g);
  const evil = ['=IMPORTXML("http://evil","//a")', '+SUM(A1)', '-1+1', '@cmd', '3/4'];
  const p = makePlay(); p.survey.study_guess = evil.join(' ');
  p.survey.gender = 'self'; p.survey.gender_self = '=1+1'; p.survey.race = ['self']; p.survey.race_self = '@everyone';
  assert.equal(g.post('play', { token: t.token, data: p }).ok, true);
  const row = g.tab('Round2')[0];
  assert.equal(row.gender_self, '=1+1'); assert.equal(row.race_self, '@everyone'); assert.equal(row.study_guess, evil.join(' '));
  // Venmo handles start with @ — stored safely
  assert.match(String(g.tab('Contacts')[0].pay_handle), /^@student-/);
  eq(g.env.injections, [], 'nothing was ever stored as a formula');
});

// ---------------------------------------------------------------- STAGE gating
test('STAGE gating for sign-ups, links and admin functions', () => {
  const g = world();
  signUpMany(g, 10);
  assert.match(g.ctx.makePairs(), /Not run: STAGE must be "closed"/);
  assert.match(g.ctx.openRound2(), /Not opened/);
  g.ctx.closeSignups();
  assert.equal(g.post('status').stage, 'closed');
  assert.equal(g.post('signup', { data: makeSignup() }).error, 'closed');
  assert.match(g.ctx.openRound2(), /run makePairs first/);
  g.ctx.makePairs();
  const [t] = tokens(g);
  assert.equal(g.post('lookup', { token: t.token }).state, 'notopen');
  assert.equal(g.post('play', { token: t.token, data: makePlay() }).error, 'notopen');
  g.ctx.openRound2();
  assert.equal(g.post('lookup', { token: t.token }).state, 'ok');
  assert.equal(g.post('signup', { data: makeSignup() }).error, 'closed');
  assert.match(g.ctx.makePayouts(), /STAGE must be "finished"/);
  g.ctx.closeRound2();
  assert.equal(g.post('lookup', { token: t.token }).state, 'closed');
  assert.equal(g.post('play', { token: t.token, data: makePlay() }).error, 'closed');
  assert.match(g.ctx.closeSignups(), /already over/);
});

test('LAST_DAY: website works all that day (Pacific) and shuts off at 12:00 am the next day; admin still works', () => {
  const g = world();
  signUpMany(g, 4); toRound2(g);
  const [t] = tokens(g);
  g.env.props.LAST_DAY = '2026-12-20';
  g.env.now = new Date('2026-12-21T07:59:00Z');          // 11:59 pm Dec 20 in Los Angeles: still open
  assert.equal(g.post('lookup', { token: t.token }).state, 'ok');
  g.env.now = new Date('2026-12-21T08:00:00Z');          // 12:00 am Dec 21 in Los Angeles: closed
  assert.equal(g.post('status').stage, 'ended');
  assert.equal(g.post('lookup', { token: t.token }).state, 'closed');
  assert.equal(g.post('play', { token: t.token, data: makePlay() }).error, 'closed');
  assert.equal(g.post('signup', { data: makeSignup() }).error, 'closed');
  assert.equal(g.tab('Round2').length, 0);
  assert.match(g.ctx.closeRound2(), /CLOSED/);            // things you run yourself keep working
  g.env.props.LAST_DAY = 'not a date';                    // a bad value never locks anything
  g.env.props.STAGE = 'round2';
  assert.equal(g.post('lookup', { token: t.token }).state, 'ok');
  delete g.env.props.LAST_DAY;
  assert.equal(g.post('lookup', { token: t.token }).state, 'ok');
});

test('payment check: Round 2 shows the handle on file; confirm or fix it; Payouts flags unconfirmed', () => {
  const g = world();
  const people = signUpMany(g, 4, ['CMC', 'CMC', 'Pomona', 'Pomona']);
  toRound2(g);
  const ml = tokens(g);
  const tok = (pid) => ml.find((m) => m.pid === pid).token;
  const [a, b] = people;
  const look = g.post('lookup', { token: tok(a.pid) });
  assert.equal(look.pay.method, 'Venmo'); assert.equal(look.pay.handle, a.contact.pay_handle);
  // must answer the payment check
  const none = makePlay(); delete none.pay_confirm;
  assert.equal(g.post('play', { token: tok(a.pid), data: none }).errors.pay_confirm, 'Please confirm how we should pay you.');
  const badFix = makePlay({ data: { pay_confirm: { same: false, pay_method: 'Zelle', pay_handle: '12' } } });
  assert.equal(g.post('play', { token: tok(a.pid), data: badFix }).error, 'invalid');
  // a confirms, b fixes theirs
  assert.equal(g.post('play', { token: tok(a.pid), data: makePlay() }).ok, true);
  assert.equal(g.post('play', { token: tok(b.pid), data: makePlay({ data: { pay_confirm: { same: false, pay_method: 'Zelle', pay_handle: '(909) 555-0177' } } }) }).ok, true);
  const contacts = Object.fromEntries(g.tab('Contacts').map((c) => [String(c.pid), c]));
  assert.equal(contacts[a.pid].handle_confirmed, 'yes');
  assert.equal(contacts[b.pid].handle_confirmed, 'changed in Round 2');
  assert.equal(contacts[b.pid].pay_method, 'Zelle'); assert.equal(String(contacts[b.pid].pay_handle), '9095550177');
  // Payouts shows the confirmation (people[2], people[3] never confirm)
  g.ctx.closeRound2(); g.ctx.makePayouts();
  const pays = g.tab('Payouts').filter((r) => r.role === 'sender' || r.role === 'receiver');
  for (const r of pays) {
    const want = { [a.pid]: 'yes', [b.pid]: 'changed in Round 2' }[String(r.pid)];
    assert.equal(r.handle_confirmed, want || 'NOT CONFIRMED: check with them before paying');
  }
  assert.deepEqual(g.env.injections, []);
});

test('an older Contacts tab gets the new handle_confirmed column added by setup', () => {
  const g = world();
  const sh = g.env.book.getSheetByName('Contacts');
  g.env.lockHeld = true; sh.rows[0] = sh.rows[0].slice(0, 7); g.env.lockHeld = false;   // older header without handle_confirmed
  g.ctx.setup();
  assert.equal(sh.rows[0][7], 'handle_confirmed');
});

test('direct (fetch) requests get plain JSON and work end to end', () => {
  const g = world();
  const st = g.postDirect('status');
  assert.equal(st.mime, 'application/json'); assert.equal(st.data.stage, 'round1');
  const s = makeSignup('Pitzer');
  const r = g.postDirect('signup', { data: s });
  assert.equal(r.data.ok, true);
  assert.equal(g.postDirect('signup', { data: s }).data.retry, true, 'retry is safe');
  assert.equal(g.tab('Participants').length, 1);
  const bad = g.ctx.doPost({ parameter: {}, postData: { type: 'text/plain', contents: 'not json' } });
  assert.equal(JSON.parse(bad.getContent()).ok, false);
});

test('name: saved only in Contacts, never on the card, used to greet in emails and listed in Payouts', () => {
  const g = world({ quota: 1000 });
  const people = signUpMany(g, 4, ['CMC', 'CMC', 'Scripps', 'Scripps']);
  for (const row of g.raw('Participants')) assert.ok(!row.some((v) => /^Student /.test(String(v))), 'no names in research tab');
  assert.equal(g.tab('Contacts')[0].name, people[0].contact.name);
  toRound2(g);
  const ml = tokens(g);
  const look = g.post('lookup', { token: ml[0].token });
  assert.ok(!/Student [A-Z]/.test(look._html), 'partner name never sent to the page');
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes'; g.ctx.sendRound2Emails();
  for (const m of g.env.outbox) assert.match(m.body, /^Hi Student!/);
  for (const t of ml) g.post('play', { token: t.token, data: makePlay() });
  g.ctx.closeRound2(); g.ctx.makePayouts(); g.ctx.exportForAnalysis();
  const paid = g.tab('Payouts').filter((r) => r.role === 'sender' || r.role === 'receiver');
  assert.ok(paid.every((r) => /^Student [A-Z][a-z]+$/.test(r.name)));
  for (const row of g.raw('Analysis')) assert.ok(!row.some((v) => /Student [A-Z]|@/.test(String(v))), 'no names or emails in Analysis');
});

test('removeSignup removes exactly one person before pairing, needs REMOVE_EMAIL, and is cleared after', () => {
  const g = world();
  const people = signUpMany(g, 6);
  assert.match(g.ctx.removeSignup(), /Nothing removed. Set script property REMOVE_EMAIL/);
  g.env.props.REMOVE_EMAIL = people[2].contact.email.toUpperCase();
  assert.match(g.ctx.removeSignup(), /Removed the sign-up for .*5 sign-ups remain/);
  assert.equal(g.env.props.REMOVE_EMAIL, undefined);
  assert.equal(g.tab('Participants').length, 5); assert.equal(g.tab('Contacts').length, 5);
  assert.ok(!g.tab('Participants').some((r) => String(r.pid) === people[2].pid));
  assert.ok(!g.tab('Contacts').some((r) => String(r.pid) === people[2].pid));
  g.env.props.REMOVE_EMAIL = 'nobody@cmc.edu';
  assert.match(g.ctx.removeSignup(), /no sign-up with the email/);
  g.ctx.closeSignups(); g.ctx.makePairs();
  g.env.props.REMOVE_EMAIL = people[0].contact.email;
  assert.match(g.ctx.removeSignup(), /pairs already exist/);
  assert.equal(g.tab('Participants').length, 5);
});

test('every study email has Reply-To set to the researcher inbox', () => {
  const g = world({ quota: 1000 });
  signUpMany(g, 4); toRound2(g);
  g.ctx.sendTestEmail('me@cmc.edu');
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes'; g.ctx.sendRound2Emails();
  assert.equal(g.env.outbox.length, 5);
  assert.ok(g.env.outbox.every((m) => m.replyTo === 'hpatel63@cmc.edu'));
});

// ---------------------------------------------------------------- pairing
function pairsOf(g) { return g.tab('Pairs').map((p) => ({ ...p, pid_a: String(p.pid_a), pid_b: String(p.pid_b) })); }

test('100 people: balanced 25 same / 25 different, everyone once, even combinations, honest no-note', () => {
  const g = world();
  const people = signUpMany(g, 100);
  g.ctx.closeSignups();
  assert.match(g.ctx.makePairs(), /Made 50 pairs: 25 same-college and 25 different-college/);
  const pairs = pairsOf(g);
  assert.equal(pairs.length, 50);
  const seen = new Map();
  for (const p of pairs) for (const x of [p.pid_a, p.pid_b]) seen.set(x, (seen.get(x) || 0) + 1);
  assert.equal(seen.size, 100); assert.ok([...seen.values()].every((v) => v === 1));
  const col = Object.fromEntries(people.map((p) => [p.pid, p.profile.college]));
  const combos = {};
  for (const p of pairs) {
    assert.equal(p.condition, col[p.pid_a] === col[p.pid_b] ? 'same' : 'different', 'condition matches colleges');
    assert.equal(p.college_a, col[p.pid_a]); assert.equal(p.extra_match, false);
    if (p.condition === 'different') { const k = [p.college_a, p.college_b].sort().join('-'); combos[k] = (combos[k] || 0) + 1; }
  }
  const counts = Object.values(combos);
  assert.equal(counts.length, 6, 'all 6 different-college combinations used');
  // With 25 per college, one college must end up with 11 people for 3 combinations (3+4+4) while the
  // other 14 pairs sit in 3 combinations (at least one 5), so a spread of 2 is the best possible here.
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 2, 'combinations as even as possible: ' + JSON.stringify(combos));
  // Tokens: unique and unguessable
  const ml = tokens(g);
  assert.equal(ml.length, 100);
  assert.equal(new Set(ml.map((m) => m.token)).size, 100);
  for (const m of ml) assert.match(m.token, /^T[0-9a-f]{64}$/);
  for (const r of g.tab('MailingList')) assert.equal(r.personal_link, 'https://hpatel023.github.io/one-wallet/play.html?t=' + r.token);
  // No emails in Pairs
  for (const row of g.raw('Pairs')) assert.ok(!row.some((v) => /@/.test(String(v))));
  // Lookups: partner card is right and contains nothing private
  g.ctx.openRound2();
  const byPid = Object.fromEntries(people.map((p) => [p.pid, p]));
  for (const m of ml.slice(0, 20)) {
    const r = g.post('lookup', { token: m.token });
    const pr = pairs.find((p) => p.pid_a === m.pid || p.pid_b === m.pid);
    const partner = byPid[pr.pid_a === m.pid ? pr.pid_b : pr.pid_a];
    eq(r.card, OW.publicCard(partner.profile));
    assert.equal(r.note, '');
    // The only private thing in the reply is the viewer's OWN payment handle (for the payment check).
    assert.equal(r.pay.handle, byPid[m.pid].contact.pay_handle, 'shows the viewer their own handle');
    assert.notEqual(r.pay.handle, partner.contact.pay_handle, 'never the partner\'s handle');
    const own = JSON.stringify(r.pay).replace(/</g, '\\u003c');
    assert.ok(!/@|pid|submission_id|P[0-9a-f]{12}/.test(r._html.replace(/"nonce":"[^"]*"/, '').replace(own, '')), 'no emails, ids or partner payment info in reply');
  }
  // Refuses to run twice
  g.ctx.closeRound2(); // stage no longer closed either way
  const g2 = world(); signUpMany(g2, 4); g2.ctx.closeSignups(); g2.ctx.makePairs();
  assert.match(g2.ctx.makePairs(), /pairs already exist/);
});

test('when perfectly even combinations are possible (24 per college), every combination gets exactly 4', () => {
  for (let run = 0; run < 20; run++) {
    const g = world();
    signUpMany(g, 96);
    g.ctx.closeSignups(); g.ctx.makePairs();
    const combos = {};
    for (const p of pairsOf(g)) if (p.condition === 'different') { const k = [p.college_a, p.college_b].sort().join('-'); combos[k] = (combos[k] || 0) + 1; }
    const counts = Object.values(combos);
    assert.equal(counts.length, 6);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, JSON.stringify(combos));
  }
});

test('random college mixes: about 50/50 same vs different over many runs', () => {
  let sameTotal = 0, pairTotal = 0;
  for (let run = 0; run < 40; run++) {
    const g = world();
    const n = 20 + Math.floor(Math.random() * 81);
    const weights = OW.ids(OW.COLLEGES).map(() => 0.5 + Math.random());
    const cols = [];
    for (let i = 0; i < n; i++) {
      let x = Math.random() * weights.reduce((a, b) => a + b), k = 0;
      while (x > weights[k]) { x -= weights[k]; k++; }
      cols.push(OW.COLLEGES[k].id);
    }
    signUpMany(g, n, cols);
    g.ctx.closeSignups(); g.ctx.makePairs();
    const pairs = pairsOf(g).filter((p) => !p.extra_match);
    assert.equal(pairs.length, Math.floor(n / 2));
    const same = pairs.filter((p) => p.condition === 'same').length;
    const diff = pairs.length - same;
    const forced = g.env.logs.some((l) => /extra same-college/.test(l));
    if (!forced) assert.ok(Math.abs(same - diff) <= 1, `run ${run}: ${same} vs ${diff}`);
    sameTotal += same; pairTotal += pairs.length;
  }
  const share = sameTotal / pairTotal;
  assert.ok(share > 0.45 && share < 0.6, 'overall share same = ' + share);
});

test('lopsided sign-ups (most from one college) still pair everyone', () => {
  const g = world();
  signUpMany(g, 30, [...Array(24).fill('Scripps'), 'CMC', 'CMC', 'Pomona', 'Pomona', 'Pitzer', 'Pitzer']);
  g.ctx.closeSignups();
  assert.match(g.ctx.makePairs(), /Made 15 pairs/);
  const pairs = pairsOf(g);
  assert.equal(new Set(pairs.flatMap((p) => [p.pid_a, p.pid_b])).size, 30);
});

test('odd number: last person shares a partner, flagged extra_match, honest wording for both', () => {
  for (let run = 0; run < 10; run++) {
    const g = world();
    const people = signUpMany(g, 101);
    g.ctx.closeSignups();
    assert.match(g.ctx.makePairs(), /1 extra person/);
    const pairs = pairsOf(g);
    const extra = pairs.filter((p) => p.extra_match === true);
    assert.equal(extra.length, 1);
    const x = extra[0];
    const col = Object.fromEntries(people.map((p) => [p.pid, p.profile.college]));
    assert.equal(x.condition, col[x.pid_a] === col[x.pid_b] ? 'same' : 'different');
    assert.ok(!pairs.some((p) => !p.extra_match && (p.pid_a === x.pid_a || p.pid_b === x.pid_a)), 'extra person has no other pair');
    assert.ok(pairs.some((p) => !p.extra_match && (p.pid_a === x.pid_b || p.pid_b === x.pid_b)), 'shared person already paired');
    g.ctx.openRound2();
    const ml = tokens(g);
    const tok = (pid) => ml.find((m) => m.pid === pid).token;
    const rx = g.post('lookup', { token: tok(x.pid_a) });
    assert.equal(rx.note, 'Because an odd number of people signed up, your partner is also matched with one other participant.');
    eq(rx.card, OW.publicCard(people.find((p) => p.pid === x.pid_b).profile));
    assert.equal(g.post('lookup', { token: tok(x.pid_b) }).note, OW.SHARED_NOTE);
    const other = ml.find((m) => m.pid !== x.pid_a && m.pid !== x.pid_b);
    assert.equal(g.post('lookup', { token: other.token }).note, '');
  }
});

// ---------------------------------------------------------------- Round 2
test('tokens: invalid, unknown, reused, and retry-safe', () => {
  const g = world();
  signUpMany(g, 6); toRound2(g);
  const [a, b] = tokens(g);
  for (const bad of ['', 'abc', 'T' + '0'.repeat(63), 'T' + 'g'.repeat(64), a.token.toUpperCase()]) assert.equal(g.post('lookup', { token: bad }).state, 'invalid', bad);
  assert.equal(g.post('lookup', { token: 'T' + 'a'.repeat(64) }).state, 'invalid');
  const p = makePlay();
  assert.equal(g.post('play', { token: a.token, data: p }).ok, true);
  const retry = g.post('play', { token: a.token, data: p });
  assert.equal(retry.ok, true); assert.equal(retry.retry, true);
  assert.equal(g.tab('Round2').length, 1, 'retry did not duplicate');
  assert.equal(g.post('play', { token: a.token, data: makePlay() }).error, 'finished', 'second, different submission refused');
  assert.equal(g.post('lookup', { token: a.token }).state, 'finished');
  assert.equal(g.tab('MailingList').find((r) => r.token === a.token).finished, true);
  assert.equal(g.post('play', { token: 'T' + 'b'.repeat(64), data: makePlay() }).error, 'invalid_token');
  // b's link still works and is separate
  assert.equal(g.post('lookup', { token: b.token }).state, 'ok');
});

test('Round 2 validation rejects impossible values; comprehension answers and tries are saved', () => {
  const g = world();
  signUpMany(g, 2); toRound2(g);
  const [t] = tokens(g);
  const cases = [
    (d) => { d.sent = 6; }, (d) => { d.sent = -1; }, (d) => { d.sent = 2.5; }, (d) => { d.sent = '3'; },
    (d) => { d.sent = 2; d.expected_back = 5; }, (d) => { d.sent = 0; d.expected_back = 3; },
    (d) => { d.returns[3] = 7; }, (d) => { d.returns[1] = -1; }, (d) => { delete d.returns[5]; },
    (d) => { d.obligation = 8; }, (d) => { d.obligation = 0; },
    (d) => { d.comprehension.a = { first: '4', tries: 2 }; }, (d) => { d.comprehension.b = { first: '2', tries: 1 }; },
    (d) => { d.comprehension.c = { first: 'maybe', tries: 1 }; }, (d) => { delete d.comprehension.a; },
    (d) => { d.survey.gender = 'robot'; }, (d) => { d.survey.identify = 9; }, (d) => { d.survey.race = ['prefer_not', 'asian']; },
    (d) => { d.survey.study_guess = 'x'.repeat(501); }, (d) => { d.survey.interact = 'hourly'; }
  ];
  for (const mut of cases) {
    const d = makePlay({ sent: 3 }); mut(d);
    assert.equal(g.post('play', { token: t.token, data: d }).error, 'invalid', mut.toString());
  }
  assert.equal(g.tab('Round2').length, 0);
  const ok = makePlay({ sent: 0 }); ok.survey = {}; // everything in the questionnaire is optional
  assert.equal(g.post('play', { token: t.token, data: ok }).ok, true);
  const row = g.tab('Round2')[0];
  assert.equal(String(row.comp_a_first), '4'); assert.equal(row.comp_a_tries, 1);
  assert.equal(String(row.comp_b_first), '2'); assert.equal(row.comp_b_tries, 2);
  assert.equal(row.comp_c_first, 'yes_if_picked'); assert.equal(row.expected_back, '');
});

test('test link from sendTestEmail works before Round 2 opens and saves to TestRuns only', () => {
  const g = world();
  signUpMany(g, 4); g.ctx.closeSignups(); g.ctx.makePairs();
  assert.match(g.ctx.sendTestEmail('me@cmc.edu'), /Sent ONE test email to me@cmc.edu only/);
  assert.equal(g.env.outbox.length, 1);
  assert.equal(g.env.outbox[0].to, 'me@cmc.edu');
  const link = g.env.outbox[0].body.match(/play\.html\?t=(T[0-9a-f]{64})/)[1];
  const r = g.post('lookup', { token: link });
  assert.equal(r.state, 'ok'); assert.equal(r.test, true);
  assert.equal(g.post('play', { token: link, data: makePlay() }).ok, true);
  assert.equal(g.tab('TestRuns').length, 1); assert.equal(g.tab('Round2').length, 0);
  assert.equal(g.post('lookup', { token: link }).state, 'finished');
  // Default recipient is the script owner's own account
  g.ctx.sendTestEmail();
  assert.equal(g.env.outbox[1].to, 'owner@gmail.com');
  g.ctx.sendTestEmail({ authMode: 'FULL' }); // what the editor's Run button may pass
  assert.equal(g.env.outbox[2].to, 'owner@gmail.com');
  assert.equal(g.env.outbox.length, 3);
});

// ---------------------------------------------------------------- email rules
test('NO email is ever sent automatically (setup, sign-ups, pairing, preview, play, summary)', () => {
  assert.ok(!/ScriptApp|newTrigger|onFormSubmit|onEdit|onOpen/.test(CODE), 'no triggers in Code.gs');
  const g = world();
  signUpMany(g, 100);
  g.ctx.closeSignups(); g.ctx.makePairs(); g.ctx.previewRound2Emails(); g.ctx.openRound2();
  for (const t of tokens(g).slice(0, 50)) g.post('play', { token: t.token, data: makePlay() });
  g.ctx.closeRound2(); g.ctx.makeSummary(); g.ctx.exportForAnalysis(); g.ctx.makePayouts();
  assert.equal(g.env.outbox.length, 0);
  const prev = g.tab('EmailPreview');
  assert.ok(g.raw('EmailPreview').some((r) => r[1] === 'Your Round 2 link: Four Colleges, One Wallet'));
  assert.ok(g.raw('EmailPreview').some((r) => String(r[1]).includes(OW.PAYMENT_SENTENCE)));
  assert.ok(prev.length > 100);
});

test('sending needs SEND_EMAILS_CONFIRMED = yes, the right STAGE, and clears the confirmation every run', () => {
  const g = world();
  signUpMany(g, 10);
  g.ctx.closeSignups(); g.ctx.makePairs();
  for (const fn of ['sendRound2Emails', 'sendReminder', 'sendResults', 'sendThankYou']) {
    assert.match(g.ctx[fn](), /NOTHING SENT/, fn);
  }
  assert.equal(g.env.outbox.length, 0);
  // confirmed but wrong stage → nothing sent, and confirmation cleared
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g.ctx.sendRound2Emails(), /STAGE must be "round2"/);
  assert.equal(g.env.outbox.length, 0); assert.equal(g.env.props.SEND_EMAILS_CONFIRMED, undefined);
  g.ctx.openRound2();
  g.env.props.SEND_EMAILS_CONFIRMED = 'YES please';
  assert.match(g.ctx.sendRound2Emails(), /NOTHING SENT/);
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g.ctx.sendRound2Emails(), /Sent 10, 0 left/);
  assert.equal(g.env.props.SEND_EMAILS_CONFIRMED, undefined, 'cleared after sending');
  assert.equal(g.env.outbox.length, 10);
  // running again without confirming sends nothing; confirming again sends nothing new (no doubles)
  g.ctx.sendRound2Emails();
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g.ctx.sendRound2Emails(), /Sent 0, 0 left/);
  assert.equal(g.env.outbox.length, 10);
  // content
  const m = g.env.outbox[0];
  assert.equal(m.subject, 'Your Round 2 link: Four Colleges, One Wallet');
  assert.ok(m.body.includes(OW.PAYMENT_SENTENCE)); assert.ok(m.body.includes('about 3 minutes')); assert.ok(m.body.includes('hpatel63@cmc.edu'));
  const row = g.tab('MailingList').find((r) => r.email === m.to);
  assert.ok(m.body.includes(row.personal_link));
  const others = g.tab('MailingList').filter((r) => r.email !== m.to);
  for (const o of others) { assert.ok(!m.body.includes(o.email)); assert.ok(!m.body.includes(o.token)); }
});

test('daily quota: batches stop safely, say "run again tomorrow", and nobody is emailed twice', () => {
  const g = world({ quota: 40 });
  signUpMany(g, 100); toRound2(g);
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g.ctx.sendRound2Emails(), /Sent 40, 60 left, run again tomorrow/);
  assert.equal(g.env.outbox.length, 40);
  assert.equal(g.tab('MailingList').filter((r) => isDate(r.sent_at)).length, 40);
  g.env.newDay(100);
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g.ctx.sendRound2Emails(), /Sent 60, 0 left/);
  const to = g.env.outbox.map((m) => m.to);
  assert.equal(to.length, 100); assert.equal(new Set(to).size, 100, 'nobody twice');
  // a failing address is skipped, not marked sent, and retried next run
  const g2 = world();
  signUpMany(g2, 3); toRound2(g2);
  const bad = tokens(g2)[1].email;
  g2.env.failAddresses.add(bad);
  g2.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g2.ctx.sendRound2Emails(), /Sent 2, 1 left \(1 failed/);
  g2.env.failAddresses.clear(); g2.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g2.ctx.sendRound2Emails(), /Sent 1, 0 left/);
});

test('reminders go only to people who got the first email and have not finished, once', () => {
  const g = world({ quota: 1000 });
  signUpMany(g, 20); toRound2(g);
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes'; g.ctx.sendRound2Emails();
  const ml = tokens(g);
  for (const t of ml.slice(0, 8)) g.post('play', { token: t.token, data: makePlay() });
  g.env.outbox.length = 0;
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g.ctx.sendReminder(), /Sent 12, 0 left/);
  const finishedEmails = new Set(ml.slice(0, 8).map((t) => t.email));
  assert.ok(g.env.outbox.every((m) => !finishedEmails.has(m.to) && m.subject.startsWith('Reminder')));
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g.ctx.sendReminder(), /Sent 0/);
  assert.equal(g.env.props.SEND_EMAILS_CONFIRMED, undefined);
});

test('pretend test sign-ups (.invalid) are never emailed, and reset needs RESET_CONFIRMED', () => {
  const g = world();
  signUpMany(g, 1);
  g.ctx.addFakeSignupsForTesting();
  assert.equal(g.tab('Participants').length, 6);
  toRound2(g);
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g.ctx.sendRound2Emails(), /Sent 1, 0 left/);
  assert.ok(g.env.outbox.every((m) => !m.to.endsWith('.invalid')));
  assert.match(g.ctx.resetForLaunch(), /Nothing deleted/);
  assert.equal(g.tab('Participants').length, 6);
  g.env.props.RESET_CONFIRMED = 'yes';
  assert.match(g.ctx.resetForLaunch(), /Everything erased/);
  eq(g.env.book.getSheets().map((s) => s.getName()).sort(), ['Contacts', 'Participants', 'Round2']);
  assert.equal(g.tab('Participants').length, 0);
  assert.equal(g.env.props.STAGE, 'round1'); assert.equal(g.env.props.RESET_CONFIRMED, undefined);
  assert.equal(g.post('signup', { data: makeSignup() }).ok, true);
});

// ---------------------------------------------------------------- payouts
function finishAll(g, frac = 1, playOpts = {}) {
  const ml = tokens(g);
  const done = [];
  for (const t of ml) if (Math.random() < frac) { assert.equal(g.post('play', { token: t.token, data: makePlay(playOpts) }).ok, true); done.push(t.pid); }
  return done;
}
function checkPayouts(g) {
  const rows = g.tab('Payouts');
  const paid = rows.filter((r) => r.role === 'sender' || r.role === 'receiver');
  const r2 = Object.fromEntries(g.tab('Round2').map((r) => [String(r.pid), r]));
  const pids = paid.map((r) => String(r.pid));
  assert.equal(new Set(pids).size, pids.length, 'nobody paid twice');
  const byPair = {};
  for (const r of paid) (byPair[r.pair_no] ||= []).push(r);
  let total = 0;
  for (const [, [x, y]] of Object.entries(byPair)) {
    const s = x.role === 'sender' ? x : y, rc = x.role === 'sender' ? y : x;
    assert.ok(s.role === 'sender' && rc.role === 'receiver');
    const sent = Number(r2[String(s.pid)].sent);
    const ret = sent > 0 ? Number(r2[String(rc.pid)]['return_if_' + sent]) : 0;
    assert.equal(s.amount_sent, sent); assert.equal(s.amount_returned, ret);
    assert.equal(s.amount, 5 - sent + ret); assert.equal(rc.amount, 2 * sent - ret);
    assert.match(String(s.email), /@/); assert.ok(String(s.pay_handle).length > 0);
    assert.match(String(s.partner_card), /Major area/);
    assert.ok(!/Major areas?: ,|Major areas?: ·/.test(String(s.partner_card)));
    total += s.amount + rc.amount;
  }
  const totalRow = rows.find((r) => r.pid === 'TOTAL');
  assert.equal(totalRow.amount, total);
  assert.ok(total <= OW.BUDGET);
  return { paid, pairs: Object.keys(byPair).length, total, rows };
}

test('payouts: exactly PAIRS_TO_PAY pairs, real choices, nobody twice, runs only once', () => {
  for (let run = 0; run < 5; run++) {
    const g = world();
    signUpMany(g, 100); toRound2(g);
    finishAll(g);
    g.ctx.closeRound2();
    assert.match(g.ctx.makePayouts(), /Picked 10 pairs \(20 people\)/);
    const res = checkPayouts(g);
    assert.equal(res.pairs, OW.PAIRS_TO_PAY);
    assert.equal(res.paid.length, 20);
    assert.match(g.ctx.makePayouts(), /already made/);
  }
});

test('BUDGET cap: everyone sends $5 → total is exactly the budget; a lower budget stops with an error', () => {
  const g = world();
  signUpMany(g, 100); toRound2(g);
  finishAll(g, 1, { sent: 5 });
  g.ctx.closeRound2();
  g.ctx.makePayouts();
  const res = checkPayouts(g);
  assert.equal(res.total, 100);
  const g2 = world();
  signUpMany(g2, 40); toRound2(g2);
  finishAll(g2, 1, { sent: 5 });
  g2.ctx.closeRound2();
  g2.ctx.OW.BUDGET = 99;
  assert.throws(() => g2.ctx.makePayouts(), /STOPPED: total payments would be \$100, over the BUDGET of \$99/);
  assert.equal(g2.env.book.getSheetByName('Payouts'), null, 'nothing written');
});

test('dropouts: finishers whose partner quit are re-paired; fewer finishers pays everyone matchable', () => {
  for (let run = 0; run < 5; run++) {
    const g = world();
    signUpMany(g, 100); toRound2(g);
    const done = finishAll(g, 0.6);
    g.ctx.closeRound2();
    g.ctx.makePayouts();
    const res = checkPayouts(g);
    assert.equal(res.pairs, Math.min(10, Math.floor(done.length / 2)));
    const doneSet = new Set(done);
    assert.ok(res.paid.every((r) => doneSet.has(String(r.pid))), 'only finishers paid');
  }
  // only 7 finish → 3 pairs paid, 1 listed as not matched
  const g = world();
  signUpMany(g, 30); toRound2(g);
  const ml = tokens(g);
  // make sure partners are split, so re-pairing must happen
  const pairs = pairsOf(g);
  const firstOfEach = pairs.slice(0, 7).map((p) => p.pid_a);
  for (const pid of firstOfEach) g.post('play', { token: ml.find((m) => m.pid === pid).token, data: makePlay() });
  g.ctx.closeRound2();
  assert.match(g.ctx.makePayouts(), /Picked 3 pairs \(6 people\).*1 finisher\(s\) could not be matched/);
  const res = checkPayouts(g);
  assert.equal(res.pairs, 3);
  assert.ok(res.paid.every((r) => /re-paired/.test(r.how_matched)));
  assert.equal(res.rows.filter((r) => r.role === 'not matched').length, 1);
});

test('re-pairing prefers the original condition', () => {
  const g = world();
  // 4 CMC + 4 Scripps; force pairs so we can drop partners
  signUpMany(g, 8, ['CMC', 'CMC', 'CMC', 'CMC', 'Scripps', 'Scripps', 'Scripps', 'Scripps']);
  toRound2(g);
  const pairs = pairsOf(g);
  const ml = tokens(g);
  const finishers = pairs.map((p) => p.pid_a);
  for (const pid of finishers) g.post('play', { token: ml.find((m) => m.pid === pid).token, data: makePlay() });
  g.ctx.closeRound2(); g.ctx.makePayouts();
  const cond = Object.fromEntries(pairs.flatMap((p) => [[p.pid_a, p.condition], [p.pid_b, p.condition]]));
  const paid = g.tab('Payouts').filter((r) => r.role === 'sender' || r.role === 'receiver');
  const byPair = {};
  for (const r of paid) (byPair[r.pair_no] ||= []).push(r);
  const col = Object.fromEntries(g.tab('Participants').map((p) => [String(p.pid), p.college]));
  let kept = 0;
  for (const [x, y] of Object.values(byPair)) {
    const nc = col[x.pid] === col[y.pid] ? 'same' : 'different';
    if (nc === cond[x.pid] || nc === cond[y.pid]) kept++;
  }
  assert.ok(kept >= 1);
  assert.equal(Object.keys(byPair).length, 2);
});

test('odd-number shared person is never paid twice', () => {
  for (let run = 0; run < 15; run++) {
    const g = world();
    signUpMany(g, 21); toRound2(g);
    finishAll(g);
    g.ctx.closeRound2(); g.ctx.makePayouts();
    const res = checkPayouts(g);
    assert.equal(res.pairs, 10);
  }
});

// ---------------------------------------------------------------- concurrency
test('every write happens under the lock; a busy lock returns "busy" and saves nothing', () => {
  const g = world();
  const before = g.env.lockCount;
  signUpMany(g, 25);
  assert.ok(g.env.lockCount >= before + 25);
  g.env.lockBusy = true;
  const s = makeSignup();
  const r = g.post('signup', { data: s });
  assert.equal(r.error, 'busy');
  assert.equal(g.tab('Participants').length, 25);
  g.env.lockBusy = false;
  assert.equal(g.post('signup', { data: s }).ok, true, 'the automatic retry then succeeds');
  // "same moment": many identical retries of one submission produce one row
  const s2 = makeSignup();
  for (let i = 0; i < 10; i++) g.post('signup', { data: s2 });
  assert.equal(g.tab('Participants').length, 27);
});

// ---------------------------------------------------------------- analysis
test('summary and analysis export', () => {
  const g = world();
  signUpMany(g, 100); toRound2(g);
  finishAll(g, 0.9);
  assert.match(g.ctx.makeSummary(), /Summary tab using \d+ finished/);
  g.ctx.closeRound2();
  g.ctx.makeSummary();
  const sum = g.raw('Summary');
  const find = (label, group) => sum.find((r) => r[0] === label && r[1] === group);
  const sentRow = find('Amount sent ($0–$5)', 'All colleges');
  assert.ok(sentRow && sentRow[2] > 0 && sentRow[4] > 0 && typeof sentRow[8] === 'number' && sentRow[8] >= 0 && sentRow[8] <= 1);
  for (const c of OW.COLLEGES) assert.ok(find('Share returned (average of the 5 strategy rows)', c.label));
  assert.ok(sum.some((r) => r[0] === 'Missed at least one comprehension question on the first try' && r[1] > 0));
  assert.ok(sum.some((r) => String(r[0]).startsWith('Amount sent vs. college identification')));
  assert.ok(sum.some((r) => String(r[0]).startsWith('Share returned vs. felt obligation')));
  g.ctx.exportForAnalysis();
  const an = g.tab('Analysis');
  assert.equal(an.length, g.tab('Round2').length);
  for (const row of g.raw('Analysis')) assert.ok(!row.some((v) => /@/.test(String(v))), 'no emails in Analysis');
  assert.ok(an.every((r) => r.condition === 'same' || r.condition === 'different'));
});

test('t-test and correlation p-values are correct', () => {
  const g = createGas(CODE);
  // t = 2.0, df = 10 → two-sided p ≈ 0.0734; t = 2.228, df = 10 → p ≈ 0.05
  assert.ok(Math.abs(g.ctx.tPValue_(2, 10) - 0.07339) < 0.0005);
  assert.ok(Math.abs(g.ctx.tPValue_(2.228, 10) - 0.05) < 0.0005);
  assert.ok(Math.abs(g.ctx.tPValue_(1.96, 1e6) - 0.05) < 0.0005);
  const t = g.ctx.tTest_([1, 2, 3, 4, 5], [3, 4, 5, 6, 7]);
  assert.ok(Math.abs(t.t + 2) < 1e-9); assert.ok(Math.abs(t.p - 0.0805) < 0.001);
  const c = g.ctx.corr_([1, 2, 3, 4, 5], [2, 4, 5, 4, 5]);
  assert.ok(Math.abs(c.r - 0.7746) < 0.001);
});

test('sendResults emails only paid people, once; sendThankYou emails finishers not picked, once', () => {
  const g = world({ quota: 1000 });
  signUpMany(g, 40); toRound2(g);
  const done = new Set(finishAll(g, 0.8));
  g.ctx.closeRound2();
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g.ctx.sendResults(), /run makePayouts first/);
  g.ctx.makePayouts();
  const paid = g.tab('Payouts').filter((r) => r.role === 'sender' || r.role === 'receiver');
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g.ctx.sendResults(), new RegExp('Sent ' + paid.length + ', 0 left'));
  assert.equal(g.env.outbox.length, paid.length);
  const paidEmails = new Set(paid.map((r) => r.email));
  for (const m of g.env.outbox) {
    assert.ok(paidEmails.has(m.to)); assert.equal(m.subject, 'Your results: Four Colleges, One Wallet');
    const r = paid.find((p) => p.email === m.to);
    assert.ok(m.body.includes('You earned $' + r.amount));
    assert.ok(m.body.includes(r.role === 'sender' ? 'SENDER' : 'RECEIVER'));
  }
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g.ctx.sendResults(), /Sent 0/);
  g.env.outbox.length = 0;
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  g.ctx.sendThankYou();
  const ml = tokens(g);
  const expected = ml.filter((m) => done.has(m.pid) && !paidEmails.has(m.email)).map((m) => m.email).sort();
  eq(g.env.outbox.map((m) => m.to).sort(), expected);
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes';
  assert.match(g.ctx.sendThankYou(), /Sent 0/);
  assert.equal(g.env.props.SEND_EMAILS_CONFIRMED, undefined);
});

test('full study with 100 people end to end', () => {
  const g = world({ quota: 100 });
  signUpMany(g, 100);
  g.ctx.closeSignups(); g.ctx.makePairs(); g.ctx.previewRound2Emails(); g.ctx.openRound2();
  g.env.props.SEND_EMAILS_CONFIRMED = 'yes'; g.ctx.sendRound2Emails();
  assert.equal(g.env.outbox.length, 100);
  finishAll(g, 0.85);
  g.env.newDay(100); g.env.props.SEND_EMAILS_CONFIRMED = 'yes'; g.ctx.sendReminder();
  g.ctx.closeRound2(); g.ctx.makeSummary(); g.ctx.exportForAnalysis(); g.ctx.makePayouts();
  const res = checkPayouts(g);
  assert.equal(res.pairs, 10);
  eq(g.env.injections, []);
});
