import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { buildCode, CODE_PATH } from '../scripts/build.mjs';
import { createGas } from '../scripts/gas-fakes.mjs';

const rulesCtx = vm.createContext({});
vm.runInContext(readFileSync(new URL('../js/rules.js', import.meta.url), 'utf8'), rulesCtx);
export const OW = rulesCtx.OW;
export const CODE = buildCode();
export function codeOnDisk() { return readFileSync(CODE_PATH, 'utf8'); }

export const DOMAINS = { CMC: ['cmc.edu', 'claremontmckenna.edu'], Pomona: ['pomona.edu', 'mymail.pomona.edu'], Pitzer: ['pitzer.edu', 'students.pitzer.edu'], Scripps: ['scrippscollege.edu'] };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
let counter = 0;
export function sid() { return 'S' + Math.random().toString(36).slice(2) + 'x' + (++counter) + 'abcdefghijklmnop'.slice(0, 10); }

/** 5 -> 'Fe', 27 -> 'Bbe'... letters only, so it is a valid name. */
export function letters(n) { let s = ''; do { s = String.fromCharCode(97 + (n % 26)) + s; n = Math.floor(n / 26); } while (n > 0); return s.charAt(0).toUpperCase() + s.slice(1) + 'son'; }

/** A valid random sign-up. college can be forced. */
export function makeSignup(college, overrides = {}) {
  const c = college || pick(OW.ids(OW.COLLEGES));
  const n = ++counter;
  const inv = Math.random() < 0.2 ? ['none'] : OW.ids(OW.INVOLVEMENT).filter((x) => x !== 'none' && Math.random() < 0.3);
  return {
    profile: {
      animal: pick(OW.ids(OW.ANIMALS)), college: c, class_year: pick(OW.ids(OW.CLASS_YEARS)), dining: pick(OW.ids(OW.DINING)),
      major: Math.random() < 0.3 ? ['econ', 'gov'] : [pick(OW.ids(OW.MAJORS).filter((x) => x !== 'undecided'))], involvement: inv.length ? inv : ['clubs'], ...(overrides.profile || {})
    },
    contact: { name: 'Student ' + letters(n), email: 'student' + n + '@' + pick(DOMAINS[c]), pay_method: 'Venmo', pay_handle: '@student-' + n, ...(overrides.contact || {}) },
    submission_id: overrides.submission_id || sid()
  };
}

/** A valid random Round 2 submission. */
export function makePlay(overrides = {}) {
  const sent = overrides.sent ?? Math.floor(Math.random() * (OW.ENDOWMENT + 1));
  const returns = {};
  for (let s = 1; s <= OW.ENDOWMENT; s++) returns[s] = overrides.returnAll === 'max' ? 2 * s : Math.floor(Math.random() * (2 * s + 1));
  return {
    sent, expected_back: sent > 0 ? Math.floor(Math.random() * (2 * sent + 1)) : null, returns,
    obligation: 1 + Math.floor(Math.random() * 7),
    comprehension: { a: { first: '4', tries: 1 }, b: { first: '2', tries: 2 }, c: { first: 'yes_if_picked', tries: 1 } },
    survey: { gender: 'woman', race: ['asian'], identify: 5, interact: 'weekly', friends: 'few', partner_effect: 2, played_before: 'no', study_guess: 'Trust.' },
    pay_confirm: { same: true },
    submission_id: sid(),
    ...overrides.data
  };
}

/** A fresh fake world with setup() done. */
export function world(opts) {
  const g = createGas(CODE, opts);
  g.ctx.setup();
  return g;
}

/** Signs up n people (colleges spread evenly unless given) and returns them. */
export function signUpMany(g, n, colleges) {
  const cols = colleges || OW.ids(OW.COLLEGES);
  const people = [];
  for (let i = 0; i < n; i++) {
    const s = makeSignup(cols[i % cols.length]);
    const res = g.post('signup', { data: s });
    if (!res.ok) throw new Error('signup failed: ' + JSON.stringify(res));
    people.push({ ...s, pid: res.pid });
  }
  return people;
}

/** Goes from sign-ups to an open Round 2. */
export function toRound2(g) {
  g.ctx.closeSignups();
  g.ctx.makePairs();
  g.ctx.openRound2();
}

export function tokens(g) { return g.tab('MailingList').map((r) => ({ pid: String(r.pid), token: String(r.token), email: String(r.email) })); }
