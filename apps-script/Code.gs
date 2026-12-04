// ==================================================================
// Four Colleges, One Wallet: Code.gs (GENERATED, do not edit by hand)
// Made by `node scripts/build.mjs` from js/rules.js + apps-script/server.js.
// Paste this whole file into Extensions > Apps Script > Code.gs.
// ==================================================================

/*
 * Four Colleges, One Wallet — SHARED RULES
 * ------------------------------------------------------------------
 * This ONE file is used by BOTH the website (loaded as js/rules.js)
 * and the Google Apps Script backend (copied into Code.gs by
 * `node scripts/build.mjs`). Change a rule here and both sides change.
 *
 * To run the $50 version: set BUDGET = 50 and PAIRS_TO_PAY = 5, then run
 * `npm test` (which rebuilds Code.gs) and re-paste Code.gs.
 */
var OW = (function () {
  'use strict';

  // ---- Budget and game constants (the only numbers you should ever edit) ----
  var BUDGET = 100;        // hard cap on total real payments, in dollars
  var PAIRS_TO_PAY = 10;   // pairs picked at random and paid
  var ENDOWMENT = 5;       // sender starts with this many dollars
  var MULTIPLIER = 2;      // amount sent is multiplied by this

  var MAX_PAIR_EARNINGS = ENDOWMENT * MULTIPLIER;     // 5 + sent, at most 10
  var PEOPLE_TO_PAY = PAIRS_TO_PAY * 2;

  if (PAIRS_TO_PAY * MAX_PAIR_EARNINGS > BUDGET) {
    throw new Error('Rules error: PAIRS_TO_PAY x $' + MAX_PAIR_EARNINGS + ' is more than BUDGET.');
  }

  var STUDY_TITLE = 'Four Colleges, One Wallet';
  var CONTACT_EMAIL = 'hpatel63@cmc.edu';
  var FACULTY = { name: 'Prof. Sean Flynn', email: 'sflynn@scrippscollege.edu' };
  var IRB_EMAIL = 'irb@scrippscollege.edu';
  var TEAM = [
    { name: 'Harry Patel', email: 'hpatel63@cmc.edu' },
    { name: 'Raúl Segura Khagram', email: 'rsegura@students.pitzer.edu' },
    { name: 'Ava Li', email: 'avalischools@gmail.com' },
    { name: 'Joella Linder', email: 'jdlk2023@mymail.pomona.edu' }
  ];

  // The exact payment sentence required everywhere payment is mentioned.
  var PAYMENT_SENTENCE =
    'After the study closes, ' + PAIRS_TO_PAY + ' pairs (' + PEOPLE_TO_PAY +
    ' people) will be picked at random and paid real money by Venmo or Zelle, ' +
    "based on both people's actual choices ($0 to $" + MAX_PAIR_EARNINGS + ' each). ' +
    'Any of your choices could be the one that counts, so treat each one as real money.';

  var ODD_NUMBER_NOTE =
    'Because an odd number of people signed up, your partner is also matched with one other participant.';
  // Shown to the person who is shared, so nothing they are told is untrue.
  var SHARED_NOTE =
    'Because an odd number of people signed up, one other participant was also matched with you and sees your card. ' +
    'Your choices count the same way for either match.';

  // ---- Question options ----
  var ANIMALS = [
    { id: 'bear', label: 'Bear', emoji: '🐻' },
    { id: 'fox', label: 'Fox', emoji: '🦊' },
    { id: 'frog', label: 'Frog', emoji: '🐸' },
    { id: 'octopus', label: 'Octopus', emoji: '🐙' },
    { id: 'owl', label: 'Owl', emoji: '🦉' },
    { id: 'turtle', label: 'Turtle', emoji: '🐢' },
    { id: 'bee', label: 'Bee', emoji: '🐝' },
    { id: 'butterfly', label: 'Butterfly', emoji: '🦋' }
  ];
  var COLLEGES = [
    { id: 'CMC', label: 'Claremont McKenna (CMC)' },
    { id: 'Pitzer', label: 'Pitzer' },
    { id: 'Pomona', label: 'Pomona' },
    { id: 'Scripps', label: 'Scripps' }
  ];
  var CLASS_YEARS = [
    { id: '2027', label: '2027' }, { id: '2028', label: '2028' },
    { id: '2029', label: '2029' }, { id: '2030', label: '2030' }
  ];
  var DINING = [
    { id: 'frank', label: 'Frank' },
    { id: 'frary', label: 'Frary' },
    { id: 'oldenborg', label: 'Oldenborg' },
    { id: 'collins', label: 'Collins' },
    { id: 'malott', label: 'Malott' },
    { id: 'mcconnell', label: 'McConnell' },
    { id: 'hoch', label: 'Hoch-Shanahan' },
    { id: 'none', label: "I don't have a favorite" }
  ];
  var MAJORS = [
    { id: 'econ', label: 'Econ / business' },
    { id: 'gov', label: 'Government / politics / IR' },
    { id: 'psych', label: 'Psych / neuro' },
    { id: 'social', label: 'Other social sciences' },
    { id: 'stem', label: 'STEM' },
    { id: 'humanities', label: 'Humanities' },
    { id: 'arts', label: 'Arts / media' },
    { id: 'undecided', label: 'Undecided' }
  ];
  var INVOLVEMENT = [
    { id: 'varsity', label: 'Varsity sport' },
    { id: 'club_sport', label: 'Club or intramural sport' },
    { id: 'clubs', label: 'Clubs / student orgs' },
    { id: 'student_gov', label: 'Student government' },
    { id: 'arts', label: 'Arts / music / theater' },
    { id: 'job', label: 'Campus job' },
    { id: 'research', label: 'Research' },
    { id: 'none', label: 'None of these' }
  ];
  var PAY_METHODS = [{ id: 'Venmo', label: 'Venmo' }, { id: 'Zelle', label: 'Zelle' }];

  // Questionnaire (Round 2, all optional)
  var GENDER = [
    { id: 'woman', label: 'Woman' }, { id: 'man', label: 'Man' },
    { id: 'nonbinary', label: 'Non-binary' }, { id: 'self', label: 'Prefer to self-describe' },
    { id: 'prefer_not', label: 'Prefer not to say' }
  ];
  var RACE = [
    { id: 'aian', label: 'American Indian or Alaska Native' },
    { id: 'asian', label: 'Asian' },
    { id: 'black', label: 'Black or African American' },
    { id: 'hispanic', label: 'Hispanic or Latino/a/e' },
    { id: 'mena', label: 'Middle Eastern or North African' },
    { id: 'nhpi', label: 'Native Hawaiian or Pacific Islander' },
    { id: 'white', label: 'White' },
    { id: 'self', label: 'Prefer to self-describe' },
    { id: 'prefer_not', label: 'Prefer not to say' }
  ];
  var INTERACT = [
    { id: 'never', label: 'Never', code: 0 }, { id: 'rarely', label: 'Rarely', code: 1 },
    { id: 'monthly', label: 'A few times a month', code: 2 },
    { id: 'weekly', label: 'Weekly', code: 3 }, { id: 'daily', label: 'Daily', code: 4 }
  ];
  var FRIENDS = [
    { id: 'none', label: 'None', code: 0 }, { id: 'few', label: 'A few', code: 1 },
    { id: 'half', label: 'About half', code: 2 }, { id: 'most', label: 'Most', code: 3 },
    { id: 'almost_all', label: 'Almost all', code: 4 }
  ];
  var PLAYED = [
    { id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }, { id: 'not_sure', label: 'Not sure' }
  ];

  // What a partner sees: the whole profile, but never name, email or payment info.
  // (Decided Nov 2026: the fuller card replaces the original "college + fun facts only" card.)
  var PUBLIC_CARD_FIELDS = ['animal', 'college', 'class_year', 'major', 'involvement', 'dining'];
  var PRIVATE_FIELDS = [];

  // Allowed school email domains (subdomains allowed, e.g. mymail.pomona.edu)
  var EMAIL_DOMAINS = {
    'cmc.edu': 'CMC',
    'claremontmckenna.edu': 'CMC',
    'pomona.edu': 'Pomona',
    'pitzer.edu': 'Pitzer',
    'scrippscollege.edu': 'Scripps'
  };

  // Comprehension checks (Round 2 rules page)
  var COMPREHENSION = [
    {
      id: 'a',
      question: 'The sender sends $2. How much does the receiver get?',
      options: [{ id: '2', label: '$2' }, { id: '4', label: '$4' }, { id: '5', label: '$5' }, { id: '7', label: '$7' }],
      correct: '4',
      hint: 'Whatever the sender sends is doubled: $2 × 2 = $4.'
    },
    {
      id: 'b',
      question: 'The sender sends $3 (keeps $2) and gets $1 back. How much do they end with?',
      options: [{ id: '1', label: '$1' }, { id: '2', label: '$2' }, { id: '3', label: '$3' }, { id: '6', label: '$6' }],
      correct: '3',
      hint: 'They kept $2 and got $1 back: $2 + $1 = $3.'
    },
    {
      id: 'c',
      question: 'Could the choices you make here be paid out in real money?',
      options: [
        { id: 'yes_if_picked', label: 'Yes, if my pair is picked' },
        { id: 'hypothetical', label: "No, it's hypothetical" },
        { id: 'only_5', label: 'Only if I send $5' }
      ],
      correct: 'yes_if_picked',
      hint: 'Every choice could count: if your pair is picked, you are paid real money.'
    }
  ];

  var STAGES = ['round1', 'closed', 'round2', 'finished'];

  // ---- Helpers ----
  function ids(list) { return list.map(function (o) { return o.id; }); }
  function has(list, v) { return typeof v === 'string' && ids(list).indexOf(v) !== -1; }
  function label(list, v) {
    for (var i = 0; i < list.length; i++) if (list[i].id === v) return list[i].label;
    return '';
  }
  function find(list, v) {
    for (var i = 0; i < list.length; i++) if (list[i].id === v) return list[i];
    return null;
  }
  function isInt(v, lo, hi) { return typeof v === 'number' && Math.floor(v) === v && v >= lo && v <= hi; }
  function cleanText(v, max) {
    if (v === null || v === undefined) return '';
    if (typeof v !== 'string') return null;
    var s = v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
    if (s.length > max) return null;
    return s;
  }

  function normalizeEmail(email) {
    return (typeof email === 'string' ? email : '').trim().toLowerCase();
  }
  /** Returns the college ("CMC", "Pomona", ...) for an allowed school email, else null. */
  function emailCollege(email) {
    var e = normalizeEmail(email);
    if (!/^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e) || e.length > 120) return null;
    var domain = e.split('@')[1];
    for (var d in EMAIL_DOMAINS) {
      if (domain === d || domain.slice(-(d.length + 1)) === '.' + d) return EMAIL_DOMAINS[d];
    }
    return null;
  }

  function validateHandle(method, handle) {
    var h = (typeof handle === 'string' ? handle : '').trim();
    if (method === 'Venmo') {
      if (!/^@?[A-Za-z0-9_-]{5,30}$/.test(h)) return { ok: false, error: 'Enter your Venmo username, like @your-name (5–30 letters, numbers, - or _).' };
      return { ok: true, value: h.charAt(0) === '@' ? h : '@' + h };
    }
    if (method === 'Zelle') {
      var digits = h.replace(/[\s().+-]/g, '');
      if (/^1?\d{10}$/.test(digits)) return { ok: true, value: digits.slice(-10) };
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(h) && h.length <= 120) return { ok: true, value: h.toLowerCase() };
      return { ok: false, error: 'Enter the phone number or email you use for Zelle.' };
    }
    return { ok: false, error: 'Choose Venmo or Zelle.' };
  }

  /** Validates a Round 1 sign-up. Returns {ok, errors:{field:msg}, clean}. */
  function validateSignup(data) {
    var errors = {};
    var p = (data && data.profile) || {};
    var c = (data && data.contact) || {};
    var clean = { profile: {}, contact: {}, submission_id: '' };

    if (!has(ANIMALS, p.animal)) errors.animal = 'Pick a profile animal.';
    if (!has(COLLEGES, p.college)) errors.college = 'Pick your college.';
    if (!has(CLASS_YEARS, p.class_year)) errors.class_year = 'Pick your class year.';
    if (!has(DINING, p.dining)) errors.dining = 'Pick a dining hall.';
    var maj = p.major;
    if (!Array.isArray(maj) || maj.length === 0) errors.major = 'Pick at least one major area (or "Undecided").';
    else {
      var seenM = {};
      for (var m = 0; m < maj.length; m++) {
        if (!has(MAJORS, maj[m]) || seenM[maj[m]]) { errors.major = 'Invalid major choice.'; break; }
        seenM[maj[m]] = true;
      }
      if (!errors.major && seenM.undecided && maj.length > 1) errors.major = '"Undecided" can\'t be combined with other choices.';
      if (!errors.major && maj.length > 3) errors.major = 'Pick up to 3 major areas.';
    }
    var inv = p.involvement;
    if (!Array.isArray(inv) || inv.length === 0) errors.involvement = 'Pick at least one (or "None of these").';
    else {
      var seen = {};
      for (var i = 0; i < inv.length; i++) {
        if (!has(INVOLVEMENT, inv[i]) || seen[inv[i]]) { errors.involvement = 'Invalid involvement choice.'; break; }
        seen[inv[i]] = true;
      }
      if (!errors.involvement && seen.none && inv.length > 1) errors.involvement = '"None of these" can\'t be combined with other choices.';
    }
    ['animal', 'college', 'class_year', 'dining'].forEach(function (k) {
      clean.profile[k] = p[k];
    });
    clean.profile.involvement = Array.isArray(inv) ? ids(INVOLVEMENT).filter(function (id) { return inv.indexOf(id) !== -1; }) : [];
    clean.profile.major = Array.isArray(maj) ? ids(MAJORS).filter(function (id) { return maj.indexOf(id) !== -1; }) : [];

    var name = cleanText(c.name, 80);
    if (name === null || name.length < 2 || !/^[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ .'\-]*$/.test(name)) errors.name = 'Enter your first and last name (letters only).';
    var email = normalizeEmail(c.email);
    var emailCol = emailCollege(email);
    if (!emailCol) errors.email = 'Use your school email (ending in cmc.edu, claremontmckenna.edu, pomona.edu, pitzer.edu or scrippscollege.edu).';
    if (!has(PAY_METHODS, c.pay_method)) errors.pay_method = 'Choose Venmo or Zelle.';
    var hv = validateHandle(c.pay_method, c.pay_handle);
    if (!errors.pay_method && !hv.ok) errors.pay_handle = hv.error;
    clean.contact = { name: name || '', email: email, pay_method: c.pay_method, pay_handle: hv.ok ? hv.value : '' };
    clean.email_college = emailCol;
    clean.email_college_mismatch = !!(emailCol && has(COLLEGES, p.college) && emailCol !== p.college);

    var sid = data && data.submission_id;
    if (typeof sid !== 'string' || !/^[A-Za-z0-9]{16,64}$/.test(sid)) errors.submission_id = 'Missing submission ID.';
    clean.submission_id = sid;

    return { ok: Object.keys(errors).length === 0, errors: errors, clean: clean };
  }

  /** The partner-visible card. Only PUBLIC_CARD_FIELDS, ever. */
  function publicCard(profile) {
    var card = {};
    PUBLIC_CARD_FIELDS.forEach(function (k) {
      var v = profile[k];
      if (k === 'involvement' || k === 'major') v = Array.isArray(v) ? v.slice() : (typeof v === 'string' && v ? v.split(';') : []);
      card[k] = v;
    });
    return card;
  }
  function cardLines(card) {
    var a = find(ANIMALS, card.animal) || { emoji: '❓', label: '' };
    var inv = Array.isArray(card.involvement) ? card.involvement : [];
    var maj = Array.isArray(card.major) ? card.major : [];
    return {
      emoji: a.emoji,
      animal: a.label,
      college: label(COLLEGES, card.college),
      facts: [
        { label: 'Class year', value: label(CLASS_YEARS, String(card.class_year || '')) },
        { label: maj.length > 1 ? 'Major areas' : 'Major area', value: maj.map(function (x) { return label(MAJORS, x); }).filter(Boolean).join(', ') },
        { label: 'Involved in', value: inv.map(function (x) { return label(INVOLVEMENT, x); }).filter(Boolean).join(', ') },
        { label: 'Favorite 5C dining hall', value: label(DINING, card.dining) }
      ]
    };
  }
  function cardText(card) {
    var l = cardLines(card);
    return l.emoji + ' ' + l.animal + ' · ' + l.college + ' · ' +
      l.facts.map(function (f) { return f.label + ': ' + f.value; }).join(' · ');
  }

  /** Earnings for one pair. sent in [0,ENDOWMENT], returned in [0, MULTIPLIER*sent]. */
  function payoffs(sent, returned) {
    if (!isInt(sent, 0, ENDOWMENT)) throw new Error('Impossible amount sent: ' + sent);
    if (!isInt(returned, 0, MULTIPLIER * sent)) throw new Error('Impossible amount returned: ' + returned);
    return { sender: ENDOWMENT - sent + returned, receiver: MULTIPLIER * sent - returned };
  }

  function sendAmounts() { var a = []; for (var s = 0; s <= ENDOWMENT; s++) a.push(s); return a; }

  /** Validates a Round 2 submission. Returns {ok, errors, clean}. */
  function validateRound2(data) {
    var errors = {};
    var d = data || {};
    var clean = {};
    if (!isInt(d.sent, 0, ENDOWMENT)) errors.sent = 'Choose how much to send ($0–$' + ENDOWMENT + ').';
    clean.sent = d.sent;
    if (isInt(d.sent, 1, ENDOWMENT)) {
      if (!isInt(d.expected_back, 0, MULTIPLIER * d.sent)) errors.expected_back = 'Choose how much you expect back ($0–$' + (MULTIPLIER * d.sent) + ').';
      clean.expected_back = d.expected_back;
    } else {
      if (d.expected_back !== null && d.expected_back !== undefined && d.expected_back !== 0) errors.expected_back = 'Nothing is expected back when you send $0.';
      clean.expected_back = null;
    }
    clean.returns = {};
    var r = d.returns || {};
    for (var s = 1; s <= ENDOWMENT; s++) {
      if (!isInt(r[s], 0, MULTIPLIER * s)) errors['return_' + s] = 'Choose how much to send back if they send $' + s + '.';
      clean.returns[s] = r[s];
    }
    if (!isInt(d.obligation, 1, 7)) errors.obligation = 'Choose a number from 1 to 7.';
    clean.obligation = d.obligation;

    clean.comprehension = {};
    var comp = d.comprehension || {};
    COMPREHENSION.forEach(function (q) {
      var c = comp[q.id] || {};
      if (!has(q.options, c.first)) errors['comp_' + q.id] = 'Missing comprehension answer.';
      if (!isInt(c.tries, 1, 50)) errors['comp_' + q.id + '_tries'] = 'Missing number of tries.';
      if (c.first === q.correct && c.tries !== 1) errors['comp_' + q.id + '_tries'] = 'Tries do not match the first answer.';
      if (c.first !== q.correct && isInt(c.tries, 1, 50) && c.tries < 2) errors['comp_' + q.id + '_tries'] = 'Tries do not match the first answer.';
      clean.comprehension[q.id] = { first: c.first, tries: c.tries };
    });

    var sv = d.survey || {};
    var out = {};
    function opt(key, list) {
      var v = sv[key];
      if (v === null || v === undefined || v === '') { out[key] = ''; return; }
      if (!has(list, v)) errors[key] = 'Invalid answer.'; else out[key] = v;
    }
    function scale(key) {
      var v = sv[key];
      if (v === null || v === undefined || v === '') { out[key] = ''; return; }
      if (!isInt(v, 1, 7)) errors[key] = 'Choose 1–7.'; else out[key] = v;
    }
    function text(key, max) {
      var t = cleanText(sv[key], max);
      if (t === null) errors[key] = 'Please keep this under ' + max + ' characters.'; else out[key] = t;
    }
    opt('gender', GENDER);
    text('gender_self', 100);
    if (out.gender !== 'self') out.gender_self = '';
    var race = sv.race;
    if (race === null || race === undefined) race = [];
    if (!Array.isArray(race)) errors.race = 'Invalid answer.';
    else {
      var bad = race.some(function (x, i) { return !has(RACE, x) || race.indexOf(x) !== i; });
      if (bad) errors.race = 'Invalid answer.';
      else if (race.indexOf('prefer_not') !== -1 && race.length > 1) errors.race = '"Prefer not to say" can\'t be combined with other answers.';
      out.race = ids(RACE).filter(function (id) { return race.indexOf(id) !== -1; });
    }
    text('race_self', 100);
    if (!out.race || out.race.indexOf('self') === -1) out.race_self = '';
    scale('identify');
    opt('interact', INTERACT);
    opt('friends', FRIENDS);
    scale('partner_effect');
    opt('played_before', PLAYED);
    text('study_guess', 500);
    clean.survey = out;

    // Payment check: only the owner of the inbox can open Round 2, so they confirm or fix the handle.
    var pc = d.pay_confirm || {};
    if (pc.same === true) clean.pay_confirm = { same: true };
    else if (pc.same === false) {
      if (!has(PAY_METHODS, pc.pay_method)) errors.pay_method = 'Choose Venmo or Zelle.';
      var phv = validateHandle(pc.pay_method, pc.pay_handle);
      if (!errors.pay_method && !phv.ok) errors.pay_handle = phv.error;
      clean.pay_confirm = { same: false, pay_method: pc.pay_method, pay_handle: phv.ok ? phv.value : '' };
    } else errors.pay_confirm = 'Please confirm how we should pay you.';

    var sid = d.submission_id;
    if (typeof sid !== 'string' || !/^[A-Za-z0-9]{16,64}$/.test(sid)) errors.submission_id = 'Missing submission ID.';
    clean.submission_id = sid;
    return { ok: Object.keys(errors).length === 0, errors: errors, clean: clean };
  }

  /** Neutralize spreadsheet formula injection. */
  function safeCell(v) {
    if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v;
    return v;
  }

  return {
    BUDGET: BUDGET, PAIRS_TO_PAY: PAIRS_TO_PAY, ENDOWMENT: ENDOWMENT, MULTIPLIER: MULTIPLIER,
    MAX_PAIR_EARNINGS: MAX_PAIR_EARNINGS, PEOPLE_TO_PAY: PEOPLE_TO_PAY,
    STUDY_TITLE: STUDY_TITLE, CONTACT_EMAIL: CONTACT_EMAIL, FACULTY: FACULTY, IRB_EMAIL: IRB_EMAIL, TEAM: TEAM,
    PAYMENT_SENTENCE: PAYMENT_SENTENCE, ODD_NUMBER_NOTE: ODD_NUMBER_NOTE, SHARED_NOTE: SHARED_NOTE,
    ANIMALS: ANIMALS, COLLEGES: COLLEGES,
    CLASS_YEARS: CLASS_YEARS, DINING: DINING, MAJORS: MAJORS, INVOLVEMENT: INVOLVEMENT, PAY_METHODS: PAY_METHODS,
    GENDER: GENDER, RACE: RACE, INTERACT: INTERACT, FRIENDS: FRIENDS, PLAYED: PLAYED,
    PUBLIC_CARD_FIELDS: PUBLIC_CARD_FIELDS, PRIVATE_FIELDS: PRIVATE_FIELDS, EMAIL_DOMAINS: EMAIL_DOMAINS,
    COMPREHENSION: COMPREHENSION, STAGES: STAGES,
    ids: ids, has: has, label: label, find: find, isInt: isInt,
    normalizeEmail: normalizeEmail, emailCollege: emailCollege, validateHandle: validateHandle,
    validateSignup: validateSignup, validateRound2: validateRound2,
    publicCard: publicCard, cardLines: cardLines, cardText: cardText,
    payoffs: payoffs, sendAmounts: sendAmounts, safeCell: safeCell
  };
})();
if (typeof module !== 'undefined' && module.exports) { module.exports = OW; }


/*
 * Four Colleges, One Wallet — Apps Script backend ("collector")
 * ------------------------------------------------------------------
 * Do NOT paste this file alone. Run `node scripts/build.mjs`, which joins
 * js/rules.js + this file into apps-script/Code.gs. Paste Code.gs.
 *
 * EMAIL SAFETY: nothing in this file sends email on its own. There are no
 * triggers. Email is sent only when YOU run sendRound2Emails, sendReminder,
 * sendTestEmail, sendResults or sendThankYou from the Apps Script editor.
 */

var DEFAULT_ORIGIN = 'https://hpatel023.github.io';
var DEFAULT_SITE_URL = 'https://hpatel023.github.io/one-wallet/';
var SENDER_NAME = 'Four Colleges, One Wallet';
// Replies to every study email go here (script property REPLY_TO overrides it).
function replyTo_() { return props_().getProperty('REPLY_TO') || OW.CONTACT_EMAIL; }
var ROUND2_SUBJECT = 'Your Round 2 link: Four Colleges, One Wallet';
var REMINDER_SUBJECT = 'Reminder: your Round 2 link: Four Colleges, One Wallet';
var RESULTS_SUBJECT = 'Your results: Four Colleges, One Wallet';
var THANKYOU_SUBJECT = 'Thank you: Four Colleges, One Wallet';

var ROUND2_COLS = ['finished_at', 'sent', 'expected_back', 'return_if_1', 'return_if_2', 'return_if_3', 'return_if_4', 'return_if_5',
  'obligation', 'comp_a_first', 'comp_a_tries', 'comp_b_first', 'comp_b_tries', 'comp_c_first', 'comp_c_tries',
  'gender', 'gender_self', 'race', 'race_self', 'identify', 'interact', 'friends', 'partner_effect', 'played_before',
  'study_guess', 'submission_id'];

var TABS = {
  Participants: ['pid', 'signed_up_at', 'animal', 'college',
    'class_year', 'dining', 'major', 'involvement', 'email_college_mismatch', 'submission_id'],
  Contacts: ['pid', 'name', 'email', 'email_domain_college', 'pay_method', 'pay_handle', 'signed_up_at', 'handle_confirmed'],
  Round2: ['pid'].concat(ROUND2_COLS),
  TestRuns: ['test_token'].concat(ROUND2_COLS),
  Pairs: ['pair_id', 'pid_a', 'pid_b', 'condition', 'college_a', 'college_b', 'extra_match'],
  MailingList: ['name', 'email', 'token', 'personal_link', 'sent_at', 'reminder_sent_at', 'finished', 'pid', 'thankyou_sent_at'],
  Payouts: ['pair_no', 'pid', 'role', 'name', 'email', 'pay_method', 'pay_handle', 'amount', 'partner_card',
    'amount_sent', 'amount_returned', 'how_matched', 'handle_confirmed', 'result_sent_at']
};

// The card shown with a TEST link (sendTestEmail). Not a real person.
var DEMO_CARD = { animal: 'octopus', college: 'Pomona', class_year: '2028', major: ['stem', 'econ'], involvement: ['clubs', 'research'], dining: 'frary' };

// ======================= small helpers =======================
// Works both when the script is attached to a Sheet (Extensions > Apps Script) and when it is a
// stand-alone project: then setup() creates the private Sheet and remembers it in SHEET_ID.
var ssCache_ = null;
function ss_() {
  if (ssCache_) return ssCache_;
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  ssCache_ = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ssCache_) throw new Error('No spreadsheet yet. Run setup first.');
  return ssCache_;
}
function props_() { return PropertiesService.getScriptProperties(); }
function getStage_() { return props_().getProperty('STAGE') || 'round1'; }
function setStage_(s) { props_().setProperty('STAGE', s); }
function siteUrl_() {
  var u = props_().getProperty('SITE_URL') || DEFAULT_SITE_URL;
  return u.charAt(u.length - 1) === '/' ? u : u + '/';
}
function log_(fn, msg) { Logger.log(fn + ': ' + msg); return msg; }
function isTrue_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
function str_(v) { return v === null || v === undefined ? '' : String(v); }
function num_(v) { return v === '' || v === null || v === undefined ? null : Number(v); }

function shuffle_(arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}
function hex_() { return Utilities.getUuid().replace(/-/g, '').toLowerCase(); }
function newToken_() { return 'T' + hex_() + hex_(); }
function newPid_() { return 'P' + hex_().slice(0, 12); }

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    var e = new Error('Busy'); e.busy = true; throw e;
  }
  try { return fn(); } finally { lock.releaseLock(); }
}

function toCell_(v) {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) return OW.safeCell(v.join(';'));
  if (typeof v === 'string') return OW.safeCell(v);
  return v;
}
function sheet_(name) { return ss_().getSheetByName(name); }
function ensureSheet_(name, headers) {
  var sh = sheet_(name);
  if (!sh) {
    sh = ss_().insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < headers.length) {
    // A newer version added columns: add the missing header names.
    var have = sh.getLastColumn();
    sh.getRange(1, have + 1, 1, headers.length - have).setValues([headers.slice(have)]);
  }
  return sh;
}
/** Reads a tab into objects. Each object has a hidden _row (sheet row number). */
function readRows_(name) {
  var sh = sheet_(name);
  if (!sh || sh.getLastRow() < 2) return [];
  var values = sh.getDataRange().getValues();
  var headers = values[0];
  var out = [];
  for (var r = 1; r < values.length; r++) {
    var o = { _row: r + 1 };
    for (var c = 0; c < headers.length; c++) o[headers[c]] = values[r][c];
    out.push(o);
  }
  return out;
}
// Free-text columns are always stored as plain text (so "3/4" never turns into a date).
var TEXT_FIELDS = ['study_guess', 'gender_self', 'race_self', 'pay_handle', 'email', 'submission_id', 'name'];
function appendObj_(name, obj) {
  var headers = TABS[name];
  var sh = ensureSheet_(name, headers);
  sh.appendRow(headers.map(function (h) {
    var raw = obj[h];
    if (TEXT_FIELDS.indexOf(h) !== -1 && typeof raw === 'string' && raw !== '') return "'" + raw;
    return toCell_(raw);
  }));
}
function setCell_(name, row, header, value) {
  var sh = sheet_(name);
  var col = TABS[name].indexOf(header) + 1;
  sh.getRange(row, col).setValue(toCell_(value));
}
/** Replaces a whole tab with a 2D array (first row = headers). */
function writeTab_(name, rows) {
  var old = sheet_(name);
  if (old) ss_().deleteSheet(old);
  var sh = ss_().insertSheet(name);
  var width = 0;
  rows.forEach(function (r) { if (r.length > width) width = r.length; });
  var grid = rows.map(function (r) {
    var row = r.map(toCell_);
    while (row.length < width) row.push('');
    return row;
  });
  if (grid.length) sh.getRange(1, 1, grid.length, width).setValues(grid);
  sh.setFrozenRows(1);
  return sh;
}

// ======================= web app =======================
function doGet() {
  return HtmlService.createHtmlOutput('<p>' + OW.STUDY_TITLE + ' collector is running. Stage: ' + getStage_() + '</p>');
}

function doPost(e) {
  var p = (e && e.parameter) || {};
  // Direct request from the website (fetch, body = JSON text): answer with plain JSON.
  if (!p.nonce && e && e.postData && /^text\/plain/.test(str_(e.postData.type))) {
    var json = JSON.stringify(run_(function () { return JSON.parse(str_(e.postData.contents) || '{}'); }));
    return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
  }
  // Backup method (hidden form + frame): answer with postMessage to the website.
  var nonce = str_(p.nonce);
  if (!/^[A-Za-z0-9]{16,64}$/.test(nonce)) {
    return reply_({ ok: false, error: 'bad_request' }, '');
  }
  return reply_(run_(function () { return JSON.parse(str_(p.payload) || '{}'); }), nonce);
}

function run_(getRequest) {
  try {
    return handle_(getRequest());
  } catch (err) {
    if (err && err.busy) return { ok: false, error: 'busy', message: 'Lots of people are submitting right now. Trying again…' };
    log_('doPost', 'Error: ' + (err && err.stack || err));
    return { ok: false, error: 'server', message: 'Something went wrong on our side. Please try again in a minute.' };
  }
}

/**
 * Automatic shut-off. Script property LAST_DAY = "YYYY-MM-DD" (Pacific time) is the last day the website works.
 * From 12:00 am the next day the website accepts nothing: sign-ups say "closed" and personal links say "This round is closed."
 * Functions you run yourself (payouts, emails, summary) keep working. No trigger or timer is used:
 * the date is simply checked on every request. Delete LAST_DAY to turn this off.
 */
function pastEndDate_() {
  var end = str_(props_().getProperty('LAST_DAY')).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return false;
  var today = Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd');
  return today > end;
}

function handle_(req) {
  if (pastEndDate_()) {
    switch (req && req.action) {
      case 'status': return { ok: true, stage: 'ended' };
      case 'signup': return { ok: false, error: 'closed' };
      case 'lookup': return { ok: true, state: 'closed' };
      case 'play': return { ok: false, error: 'closed' };
      default: return { ok: false, error: 'unknown_action' };
    }
  }
  switch (req && req.action) {
    case 'status': return { ok: true, stage: getStage_() };
    case 'signup': return apiSignup_(req.data);
    case 'lookup': return apiLookup_(req.token);
    case 'play': return apiPlay_(req.token, req.data);
    default: return { ok: false, error: 'unknown_action' };
  }
}

function reply_(obj, nonce) {
  obj.nonce = nonce;
  var origin = props_().getProperty('ALLOWED_ORIGIN') || DEFAULT_ORIGIN;
  var json = JSON.stringify(obj).replace(/</g, '\\u003c').split(String.fromCharCode(0x2028)).join('\\u2028').split(String.fromCharCode(0x2029)).join('\\u2029');
  var html = '<!DOCTYPE html><html><body><script>window.top.postMessage(' + json + ',' +
    JSON.stringify(origin).replace(/</g, '\\u003c') + ');</script></body></html>';
  return HtmlService.createHtmlOutput(html).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// ---- Round 1: sign-up ----
function apiSignup_(data) {
  if (getStage_() !== 'round1') return { ok: false, error: 'closed' };
  var v = OW.validateSignup(data);
  if (!v.ok) return { ok: false, error: 'invalid', errors: v.errors };
  var c = v.clean;
  return withLock_(function () {
    if (getStage_() !== 'round1') return { ok: false, error: 'closed' };
    var parts = readRows_('Participants');
    for (var i = 0; i < parts.length; i++) {
      if (str_(parts[i].submission_id) === c.submission_id) return { ok: true, pid: str_(parts[i].pid), retry: true };
    }
    var contacts = readRows_('Contacts');
    for (var j = 0; j < contacts.length; j++) {
      if (OW.normalizeEmail(str_(contacts[j].email)) === c.contact.email) {
        return { ok: false, error: 'duplicate_email', errors: { email: 'This email has already signed up. Each person can sign up only once.' } };
      }
    }
    var pid = newPid_();
    var now = new Date();
    var row = { pid: pid, signed_up_at: now, email_college_mismatch: c.email_college_mismatch, submission_id: c.submission_id };
    for (var k in c.profile) row[k] = c.profile[k];
    appendObj_('Participants', row);
    appendObj_('Contacts', { pid: pid, name: c.contact.name, email: c.contact.email, email_domain_college: c.email_college,
      pay_method: c.contact.pay_method, pay_handle: c.contact.pay_handle, signed_up_at: now });
    return { ok: true, pid: pid };
  });
}


// ---- Round 2: lookup and play ----
function participantsById_() {
  var m = {};
  readRows_('Participants').forEach(function (r) { m[str_(r.pid)] = r; });
  return m;
}
function cardFor_(row) {
  var p = {};
  OW.PUBLIC_CARD_FIELDS.forEach(function (k) { p[k] = str_(row[k]); });
  return OW.publicCard(p);
}
/** Works out a person's partner and any honest note. */
function partnerInfo_(pid, pairs) {
  var info = { partner: null, note: '', condition: '', pair_id: '', extra_match: false, shared_with_extra: false };
  pairs.forEach(function (pr) {
    var a = str_(pr.pid_a), b = str_(pr.pid_b), extra = isTrue_(pr.extra_match);
    if (!extra && (a === pid || b === pid)) {
      info.partner = a === pid ? b : a; info.condition = str_(pr.condition); info.pair_id = str_(pr.pair_id);
    }
  });
  pairs.forEach(function (pr) {
    if (!isTrue_(pr.extra_match)) return;
    if (str_(pr.pid_a) === pid) {
      info.partner = str_(pr.pid_b); info.condition = str_(pr.condition); info.pair_id = str_(pr.pair_id);
      info.extra_match = true; info.note = OW.ODD_NUMBER_NOTE;
    } else if (str_(pr.pid_b) === pid) {
      info.shared_with_extra = true; info.note = OW.SHARED_NOTE;
    }
  });
  return info;
}
function validTokenShape_(t) { return typeof t === 'string' && /^T[0-9a-f]{64}$/.test(t); }
function isTestToken_(t) { var tt = props_().getProperty('TEST_TOKEN'); return !!tt && t === tt; }

function apiLookup_(token) {
  var t = str_(token);
  if (!validTokenShape_(t)) return { ok: true, state: 'invalid' };
  if (isTestToken_(t)) {
    var doneTest = readRows_('TestRuns').some(function (r) { return str_(r.test_token) === t; });
    if (doneTest) return { ok: true, state: 'finished' };
    return { ok: true, state: 'ok', test: true, card: DEMO_CARD, note: '', pay: { method: 'Venmo', handle: '@test-only' } };
  }
  var row = null;
  readRows_('MailingList').forEach(function (r) { if (str_(r.token) === t) row = r; });
  if (!row) return { ok: true, state: 'invalid' };
  var pid = str_(row.pid);
  if (readRows_('Round2').some(function (r) { return str_(r.pid) === pid; })) return { ok: true, state: 'finished' };
  var stage = getStage_();
  if (stage === 'finished') return { ok: true, state: 'closed' };
  if (stage !== 'round2') return { ok: true, state: 'notopen' };
  var info = partnerInfo_(pid, readRows_('Pairs'));
  var people = participantsById_();
  if (!info.partner || !people[info.partner]) return { ok: true, state: 'invalid' };
  var pay = { method: '', handle: '' };
  readRows_('Contacts').forEach(function (c) { if (str_(c.pid) === pid) pay = { method: str_(c.pay_method), handle: str_(c.pay_handle) }; });
  return { ok: true, state: 'ok', card: cardFor_(people[info.partner]), note: info.note, pay: pay };
}

function round2Row_(clean) {
  var r = {
    finished_at: new Date(), sent: clean.sent, expected_back: clean.expected_back, obligation: clean.obligation,
    submission_id: clean.submission_id
  };
  for (var s = 1; s <= OW.ENDOWMENT; s++) r['return_if_' + s] = clean.returns[s];
  OW.COMPREHENSION.forEach(function (q) {
    r['comp_' + q.id + '_first'] = clean.comprehension[q.id].first;
    r['comp_' + q.id + '_tries'] = clean.comprehension[q.id].tries;
  });
  for (var k in clean.survey) r[k] = clean.survey[k];
  return r;
}

function apiPlay_(token, data) {
  var t = str_(token);
  if (!validTokenShape_(t)) return { ok: false, error: 'invalid_token' };
  var test = isTestToken_(t);
  if (!test) {
    var stage = getStage_();
    if (stage === 'finished') return { ok: false, error: 'closed' };
    if (stage !== 'round2') return { ok: false, error: 'notopen' };
  }
  var v = OW.validateRound2(data);
  if (!v.ok) return { ok: false, error: 'invalid', errors: v.errors };
  return withLock_(function () {
    var row = round2Row_(v.clean);
    if (test) {
      var prev = readRows_('TestRuns').filter(function (r) { return str_(r.test_token) === t; })[0];
      if (prev) return str_(prev.submission_id) === v.clean.submission_id ? { ok: true, retry: true } : { ok: false, error: 'finished' };
      row.test_token = t;
      appendObj_('TestRuns', row);
      return { ok: true, test: true };
    }
    if (getStage_() !== 'round2') return { ok: false, error: 'closed' };
    var ml = null;
    readRows_('MailingList').forEach(function (r) { if (str_(r.token) === t) ml = r; });
    if (!ml) return { ok: false, error: 'invalid_token' };
    var pid = str_(ml.pid);
    var done = readRows_('Round2').filter(function (r) { return str_(r.pid) === pid; })[0];
    if (done) return str_(done.submission_id) === v.clean.submission_id ? { ok: true, retry: true } : { ok: false, error: 'finished' };
    row.pid = pid;
    appendObj_('Round2', row);
    setCell_('MailingList', ml._row, 'finished', true);
    ensureSheet_('Contacts', TABS.Contacts);
    var pc = v.clean.pay_confirm;
    readRows_('Contacts').forEach(function (c) {
      if (str_(c.pid) !== pid) return;
      if (pc.same) setCell_('Contacts', c._row, 'handle_confirmed', 'yes');
      else {
        setCell_('Contacts', c._row, 'pay_method', pc.pay_method);
        setCell_('Contacts', c._row, 'pay_handle', pc.pay_handle);
        setCell_('Contacts', c._row, 'handle_confirmed', 'changed in Round 2');
      }
    });
    return { ok: true };
  });
}

// ======================= setup =======================
/** Run once after pasting. Creates the tabs. Sends no email. */
function setup() {
  return withLock_(function () {
    var created = '';
    if (!props_().getProperty('SHEET_ID') && !SpreadsheetApp.getActiveSpreadsheet()) {
      var book = SpreadsheetApp.create('One Wallet DATA (private)');
      props_().setProperty('SHEET_ID', book.getId());
      ssCache_ = book;
      created = ' Created your private Sheet "One Wallet DATA (private)": ' + book.getUrl() + ' .';
    }
    ['Participants', 'Contacts', 'Round2'].forEach(function (n) { ensureSheet_(n, TABS[n]); });
    var first = sheet_('Sheet1');
    if (first && ss_().getSheets().length > 1 && first.getLastRow() === 0) ss_().deleteSheet(first);
    var p = props_();
    if (!p.getProperty('STAGE')) setStage_('round1');
    if (!p.getProperty('ALLOWED_ORIGIN')) p.setProperty('ALLOWED_ORIGIN', DEFAULT_ORIGIN);
    if (!p.getProperty('SITE_URL')) p.setProperty('SITE_URL', DEFAULT_SITE_URL);
    return log_('setup', 'Done.' + created + ' Tabs are ready and STAGE is "' + getStage_() + '". No emails were sent. Next: Deploy → New deployment → Web app.');
  });
}

/** Adds 5 pretend sign-ups (emails end in .invalid and can never be emailed). For the live test only. */
function addFakeSignupsForTesting() {
  if (getStage_() !== 'round1') return log_('addFakeSignupsForTesting', 'Not done: STAGE must be "round1".');
  return withLock_(function () {
    var cols = OW.ids(OW.COLLEGES);
    for (var i = 1; i <= 5; i++) {
      var pid = newPid_();
      var now = new Date();
      appendObj_('Participants', { pid: pid, signed_up_at: now, animal: OW.ANIMALS[i].id, college: cols[i % 4],
        class_year: '2028', dining: 'none', major: ['undecided'], involvement: ['none'], email_college_mismatch: false,
        submission_id: 'fake' + hex_() });
      appendObj_('Contacts', { pid: pid, name: 'Test Person ' + i, email: 'fake' + i + '@test.invalid', email_domain_college: cols[i % 4],
        pay_method: 'Venmo', pay_handle: '@fake-person-' + i, signed_up_at: now });
    }
    return log_('addFakeSignupsForTesting', 'Added 5 pretend sign-ups (fake1@test.invalid … fake5@test.invalid). Remember to run resetForLaunch afterwards.');
  });
}

/** Wipes ALL data and goes back to a clean "round1". Needs RESET_CONFIRMED = yes. */
function resetForLaunch() {
  var p = props_();
  if (p.getProperty('RESET_CONFIRMED') !== 'yes') {
    return log_('resetForLaunch', 'Nothing deleted. This erases ALL tabs and data. To do it, set script property RESET_CONFIRMED = yes, then run again.');
  }
  p.deleteProperty('RESET_CONFIRMED');
  return withLock_(function () {
    var book = ss_();
    var keep = book.insertSheet('Participants_new');
    book.getSheets().forEach(function (sh) { if (sh.getName() !== 'Participants_new') book.deleteSheet(sh); });
    keep.setName('Participants');
    keep.appendRow(TABS.Participants);
    keep.setFrozenRows(1);
    ensureSheet_('Contacts', TABS.Contacts);
    ensureSheet_('Round2', TABS.Round2);
    ['TEST_TOKEN', 'SEND_EMAILS_CONFIRMED', 'PAYOUTS_DONE'].forEach(function (k) { p.deleteProperty(k); });
    setStage_('round1');
    return log_('resetForLaunch', 'Everything erased. STAGE is "round1" and the Sheet has only empty Participants, Contacts and Round2 tabs.');
  });
}

// ======================= stage changes =======================
/**
 * Removes ONE sign-up before pairing (e.g. a researcher who signed up as a test).
 * Set script property REMOVE_EMAIL to the email they signed up with, then run this.
 * Only allowed before makePairs. The property is cleared after every run.
 */
function removeSignup() {
  var p = props_();
  var target = OW.normalizeEmail(p.getProperty('REMOVE_EMAIL') || '');
  p.deleteProperty('REMOVE_EMAIL');
  if (!target) return log_('removeSignup', 'Nothing removed. Set script property REMOVE_EMAIL to the email to remove, then run again.');
  return withLock_(function () {
    if (sheet_('Pairs') || sheet_('MailingList')) return log_('removeSignup', 'Nothing removed: pairs already exist. Remove people only before makePairs.');
    var contact = null;
    readRows_('Contacts').forEach(function (c) { if (OW.normalizeEmail(str_(c.email)) === target) contact = c; });
    if (!contact) return log_('removeSignup', 'Nothing removed: no sign-up with the email ' + target + '.');
    var pid = str_(contact.pid);
    var part = null;
    readRows_('Participants').forEach(function (r) { if (str_(r.pid) === pid) part = r; });
    sheet_('Contacts').deleteRow(contact._row);
    if (part) sheet_('Participants').deleteRow(part._row);
    var left = readRows_('Participants').length;
    return log_('removeSignup', 'Removed the sign-up for ' + target + ' (' + pid + '). ' + left + ' sign-ups remain.');
  });
}

function closeSignups() {
  return withLock_(function () {
    var s = getStage_();
    if (s === 'closed') return log_('closeSignups', 'Sign-ups were already closed.');
    if (s !== 'round1') return log_('closeSignups', 'Not changed: STAGE is "' + s + '", so sign-ups are already over.');
    setStage_('closed');
    var n = readRows_('Participants').length;
    return log_('closeSignups', 'Sign-ups are now CLOSED. ' + n + ' people signed up. Next: run makePairs.');
  });
}
function openRound2() {
  return withLock_(function () {
    var s = getStage_();
    if (s === 'round2') return log_('openRound2', 'Round 2 was already open.');
    if (s !== 'closed') return log_('openRound2', 'Not opened: STAGE must be "closed" (it is "' + s + '").');
    if (!sheet_('Pairs') || !sheet_('MailingList')) return log_('openRound2', 'Not opened: run makePairs first.');
    setStage_('round2');
    return log_('openRound2', 'Round 2 is OPEN. Personal links now work. No emails were sent; run sendRound2Emails when ready.');
  });
}
function closeRound2() {
  return withLock_(function () {
    var s = getStage_();
    if (s === 'finished') return log_('closeRound2', 'Round 2 was already closed.');
    if (s !== 'round2') return log_('closeRound2', 'Not closed: STAGE must be "round2" (it is "' + s + '").');
    setStage_('finished');
    var done = readRows_('Round2').length;
    return log_('closeRound2', 'Round 2 is CLOSED. Finished Round 2: ' + done + '. Links now say "This round is closed." Next: makeSummary, exportForAnalysis, makePayouts.');
  });
}

// ======================= pairing =======================
/**
 * Pure pairing plan. people = [{pid, college}]. Returns {pairs:[{a,b,condition,extra}], forcedSame, notes}.
 * About half same-college, half different; different-college combinations as even as possible.
 */
function planPairs_(peopleIn) {
  var people = shuffle_(peopleIn.slice());
  var notes = [];
  var extraPerson = people.length % 2 === 1 ? people.pop() : null;
  var cols = OW.ids(OW.COLLEGES);
  var byCol = {}, r = {};
  cols.forEach(function (c) { byCol[c] = []; });
  people.forEach(function (p) { byCol[p.college].push(p); });
  cols.forEach(function (c) { r[c] = byCol[c].length; });
  var P = people.length / 2;
  var S = Math.floor(P / 2) + (P % 2 === 1 && Math.random() < 0.5 ? 1 : 0);

  function pickMax(cands) {
    var best = -1, list = [];
    cands.forEach(function (c) { if (r[c] > best) { best = r[c]; list = [c]; } else if (r[c] === best) list.push(c); });
    return list[Math.floor(Math.random() * list.length)];
  }
  function total() { var t = 0; cols.forEach(function (c) { t += r[c]; }); return t; }
  function maxR() { var m = 0; cols.forEach(function (c) { if (r[c] > m) m = r[c]; }); return m; }

  var sameCols = [];
  for (var i = 0; i < S; i++) {
    var c2 = cols.filter(function (c) { return r[c] >= 2; });
    if (!c2.length) break;
    var c = pickMax(c2); r[c] -= 2; sameCols.push(c);
  }
  var forcedSame = 0;
  if (sameCols.length < S) notes.push('Only ' + sameCols.length + ' same-college pairs were possible.');
  while (maxR() > total() / 2) {               // one college too big to pair with the others
    var big = pickMax(cols); r[big] -= 2; sameCols.push(big); forcedSame++;
  }
  if (forcedSame) notes.push(forcedSame + ' extra same-college pair(s) were needed because one college had most of the sign-ups.');

  var combos = [];
  for (var x = 0; x < cols.length; x++) for (var y = x + 1; y < cols.length; y++) combos.push([cols[x], cols[y], 0]);
  var diffCols = [];
  while (total() > 0) {
    var t = total();
    var ok = combos.filter(function (cb) {
      if (r[cb[0]] < 1 || r[cb[1]] < 1) return false;
      r[cb[0]]--; r[cb[1]]--;
      var feasible = maxR() <= (t - 2) / 2;
      r[cb[0]]++; r[cb[1]]++;
      return feasible;
    });
    var least = Math.min.apply(null, ok.map(function (cb) { return cb[2]; }));
    var pool = ok.filter(function (cb) { return cb[2] === least; });
    var pick = pool[Math.floor(Math.random() * pool.length)];
    pick[2]++; r[pick[0]]--; r[pick[1]]--;
    diffCols.push([pick[0], pick[1]]);
  }

  var pairs = [];
  function two(a, b, cond) { return Math.random() < 0.5 ? { a: a, b: b, condition: cond, extra: false } : { a: b, b: a, condition: cond, extra: false }; }
  sameCols.forEach(function (c) { pairs.push(two(byCol[c].pop(), byCol[c].pop(), 'same')); });
  diffCols.forEach(function (d) { pairs.push(two(byCol[d[0]].pop(), byCol[d[1]].pop(), 'different')); });
  shuffle_(pairs);

  if (extraPerson) {
    var cond = Math.random() < 0.5 ? 'same' : 'different';
    var paired = [];
    pairs.forEach(function (p) { paired.push(p.a, p.b); });
    function fits(cnd) { return paired.filter(function (q) { return cnd === 'same' ? q.college === extraPerson.college : q.college !== extraPerson.college; }); }
    var cands = fits(cond);
    if (!cands.length) { cond = cond === 'same' ? 'different' : 'same'; cands = fits(cond); notes.push('The odd person\'s condition was switched to "' + cond + '" because nobody fit the first one.'); }
    if (cands.length) {
      var shared = cands[Math.floor(Math.random() * cands.length)];
      pairs.push({ a: extraPerson, b: shared, condition: cond, extra: true });
    } else notes.push('The odd person could not be matched.');
  }
  return { pairs: pairs, notes: notes, forcedSame: forcedSame };
}

function makePairs() {
  return withLock_(function () {
    var s = getStage_();
    if (s !== 'closed') return log_('makePairs', 'Not run: STAGE must be "closed" (it is "' + s + '"). Run closeSignups first.');
    if (sheet_('Pairs') || sheet_('MailingList')) return log_('makePairs', 'Not run: pairs already exist. To redo them, delete the Pairs and MailingList tabs first.');
    var parts = readRows_('Participants');
    var emails = {};
    var names = {};
    readRows_('Contacts').forEach(function (c) { emails[str_(c.pid)] = str_(c.email); names[str_(c.pid)] = str_(c.name); });
    if (parts.length < 2) return log_('makePairs', 'Not run: at least 2 people must sign up (there are ' + parts.length + ').');
    var plan = planPairs_(parts.map(function (p) { return { pid: str_(p.pid), college: str_(p.college) }; }));
    var pairRows = [TABS.Pairs];
    var n = 0, same = 0, diff = 0, extra = 0;
    plan.pairs.forEach(function (p) {
      var id = p.extra ? 'X' + (++extra) : 'PR' + ('00' + (++n)).slice(-3);
      if (!p.extra) { if (p.condition === 'same') same++; else diff++; }
      pairRows.push([id, p.a.pid, p.b.pid, p.condition, p.a.college, p.b.college, p.extra]);
    });
    writeTab_('Pairs', pairRows);
    var mail = [TABS.MailingList];
    var used = {};
    shuffle_(parts.slice()).forEach(function (p) {
      var tok; do { tok = newToken_(); } while (used[tok]); used[tok] = true;
      mail.push([names[str_(p.pid)] || '', emails[str_(p.pid)], tok, siteUrl_() + 'play.html?t=' + tok, '', '', false, str_(p.pid), '']);
    });
    writeTab_('MailingList', mail);
    var msg = 'Made ' + n + ' pairs: ' + same + ' same-college and ' + diff + ' different-college.';
    if (extra) msg += ' Odd number of sign-ups: 1 extra person was matched with an already-paired person (extra_match = TRUE).';
    if (plan.notes.length) msg += ' Note: ' + plan.notes.join(' ');
    msg += ' No emails were sent. Next: previewRound2Emails.';
    return log_('makePairs', msg);
  });
}

// ======================= email =======================
function hi_(name) { var first = str_(name).trim().split(/\s+/)[0]; return first ? 'Hi ' + first + '!' : 'Hi!'; }
function round2Body_(link, name) {
  return hi_(name) + '\n\n' +
    'Thanks for signing up for "Four Colleges, One Wallet." Round 2 is ready. Here is your personal link ' +
    '(it only works for you, so please don\'t share it):\n\n' + link + '\n\n' +
    'It takes about 3 minutes. You\'ll see your partner\'s profile card (no names) and make your choices.\n\n' +
    OW.PAYMENT_SENTENCE + '\n\n' +
    'Questions? Email ' + OW.CONTACT_EMAIL + '.\n\n' +
    'Thank you!\nHarry, Raúl, Ava and Joella (ECON 111, Scripps College)';
}
function reminderBody_(link, name) {
  return hi_(name) + '\n\nJust a friendly reminder: your Round 2 for "Four Colleges, One Wallet" is still waiting for you. ' +
    'It takes about 3 minutes. Your personal link:\n\n' + link + '\n\n' + OW.PAYMENT_SENTENCE + '\n\n' +
    'Questions? Email ' + OW.CONTACT_EMAIL + '.\n\nThank you!\nHarry, Raúl, Ava and Joella (ECON 111, Scripps College)';
}
function canEmail_(addr) { return !!addr && !/\.invalid$/i.test(addr); }

/** All sending except sendTestEmail goes through here. */
function guardedSend_(fn, body) {
  var p = props_();
  if (p.getProperty('SEND_EMAILS_CONFIRMED') !== 'yes') {
    return log_(fn, 'NOTHING SENT. To send, open Project Settings → Script properties, set SEND_EMAILS_CONFIRMED = yes, then run ' + fn + ' again.');
  }
  try {
    return withLock_(body);
  } finally {
    p.deleteProperty('SEND_EMAILS_CONFIRMED');
  }
}

/** Sends to each eligible row, records the time per row, stops when the daily quota runs out. */
function sendRows_(fn, tab, rows, column, makeMail) {
  var sent = 0, failed = 0, stoppedForQuota = false;
  for (var i = 0; i < rows.length; i++) {
    if (MailApp.getRemainingDailyQuota() < 1) { stoppedForQuota = true; break; }
    var m = makeMail(rows[i]);
    try {
      MailApp.sendEmail({ to: m.to, subject: m.subject, body: m.body, name: SENDER_NAME, replyTo: replyTo_() });
      setCell_(tab, rows[i]._row, column, new Date());
      sent++;
    } catch (err) {
      failed++;
      log_(fn, 'Could not email ' + m.to + ': ' + err);
    }
  }
  var left = rows.length - sent;
  var msg = 'Sent ' + sent + ', ' + left + ' left';
  if (stoppedForQuota) msg += ', run again tomorrow (Gmail\'s daily limit was reached).';
  else if (failed) msg += ' (' + failed + ' failed; see messages above).';
  else msg += '. Done.';
  msg += ' SEND_EMAILS_CONFIRMED has been cleared.';
  return log_(fn, msg);
}

function previewRound2Emails() {
  return withLock_(function () {
    var rows = readRows_('MailingList');
    if (!rows.length) return log_('previewRound2Emails', 'Nothing to preview: run makePairs first.');
    var sample = '<their personal link>';
    var out = [['What', 'Text'],
      ['Subject', ROUND2_SUBJECT], ['Body', round2Body_(sample)],
      ['Reminder subject', REMINDER_SUBJECT], ['Reminder body', reminderBody_(sample)],
      ['', ''], ['Recipients (' + rows.length + ')', 'Their personal link', 'Already sent?']];
    rows.forEach(function (r) {
      out.push([str_(r.email), str_(r.personal_link), r.sent_at ? 'yes' : (canEmail_(str_(r.email)) ? 'not yet' : 'never (test address)')]);
    });
    writeTab_('EmailPreview', out);
    return log_('previewRound2Emails', 'Wrote the EmailPreview tab (' + rows.length + ' recipients). NOTHING was sent.');
  });
}

/** Sends ONE Round 2 email with a working test link to you only. */
function sendTestEmail(myEmail) {
  // Run from the editor's Run button, this gets no email (or an event object), so it falls back to
  // the TEST_EMAIL script property, then to your own Google account.
  var to = (typeof myEmail === 'string' && myEmail.trim()) || props_().getProperty('TEST_EMAIL') || Session.getEffectiveUser().getEmail();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return log_('sendTestEmail', 'Not sent: "' + to + '" is not an email address.');
  if (MailApp.getRemainingDailyQuota() < 1) return log_('sendTestEmail', 'Not sent: Gmail\'s daily limit is used up. Try tomorrow.');
  var tok = withLock_(function () { var t = newToken_(); props_().setProperty('TEST_TOKEN', t); return t; });
  var link = siteUrl_() + 'play.html?t=' + tok;
  MailApp.sendEmail({ to: to, subject: '[TEST] ' + ROUND2_SUBJECT, body: round2Body_(link, 'Harry'), name: SENDER_NAME, replyTo: replyTo_() });
  return log_('sendTestEmail', 'Sent ONE test email to ' + to + ' only. Its link shows a made-up partner and saves to the TestRuns tab, not the real data.');
}

function sendRound2Emails() {
  return guardedSend_('sendRound2Emails', function () {
    if (getStage_() !== 'round2') return log_('sendRound2Emails', 'NOTHING SENT: STAGE must be "round2". Run openRound2 first.');
    if (!sheet_('MailingList')) return log_('sendRound2Emails', 'NOTHING SENT: run makePairs first.');
    var rows = readRows_('MailingList').filter(function (r) { return !r.sent_at && canEmail_(str_(r.email)); });
    return sendRows_('sendRound2Emails', 'MailingList', rows, 'sent_at', function (r) {
      return { to: str_(r.email), subject: ROUND2_SUBJECT, body: round2Body_(str_(r.personal_link), r.name) };
    });
  });
}

function sendReminder() {
  return guardedSend_('sendReminder', function () {
    if (getStage_() !== 'round2') return log_('sendReminder', 'NOTHING SENT: STAGE must be "round2".');
    if (!sheet_('MailingList')) return log_('sendReminder', 'NOTHING SENT: run makePairs first.');
    var rows = readRows_('MailingList').filter(function (r) {
      return r.sent_at && !r.reminder_sent_at && !isTrue_(r.finished) && canEmail_(str_(r.email));
    });
    return sendRows_('sendReminder', 'MailingList', rows, 'reminder_sent_at', function (r) {
      return { to: str_(r.email), subject: REMINDER_SUBJECT, body: reminderBody_(str_(r.personal_link), r.name) };
    });
  });
}

function sendResults() {
  return guardedSend_('sendResults', function () {
    if (getStage_() !== 'finished') return log_('sendResults', 'NOTHING SENT: STAGE must be "finished".');
    if (!sheet_('Payouts')) return log_('sendResults', 'NOTHING SENT: run makePayouts first.');
    var rows = readRows_('Payouts').filter(function (r) {
      return (r.role === 'sender' || r.role === 'receiver') && !r.result_sent_at && canEmail_(str_(r.email));
    });
    return sendRows_('sendResults', 'Payouts', rows, 'result_sent_at', function (r) {
      var sent = Number(r.amount_sent), ret = Number(r.amount_returned);
      var what = r.role === 'sender'
        ? 'The coin flip made you the SENDER. You sent $' + sent + ', so your partner received $' + (OW.MULTIPLIER * sent) +
          ', and your partner chose to send back $' + ret + '.'
        : 'The coin flip made you the RECEIVER. Your partner sent you $' + sent + ', which became $' + (OW.MULTIPLIER * sent) +
          ', and you had chosen to send back $' + ret + '.';
      var body = hi_(r.name) + '\n\nThank you for taking part in "Four Colleges, One Wallet." Your pair was one of the ' + OW.PAIRS_TO_PAY +
        ' pairs picked at random to be paid.\n\n' + what + '\n\nYour partner\'s card: ' + str_(r.partner_card) +
        '\n\nYou earned $' + Number(r.amount) + '. We will send it to your ' + str_(r.pay_method) + ' (' + str_(r.pay_handle) +
        ') soon.\n\nQuestions? Email ' + OW.CONTACT_EMAIL + '.\n\nThank you!\nHarry, Raúl, Ava and Joella (ECON 111, Scripps College)';
      return { to: str_(r.email), subject: RESULTS_SUBJECT, body: body };
    });
  });
}

function sendThankYou() {
  return guardedSend_('sendThankYou', function () {
    if (getStage_() !== 'finished') return log_('sendThankYou', 'NOTHING SENT: STAGE must be "finished".');
    if (!sheet_('Payouts')) return log_('sendThankYou', 'NOTHING SENT: run makePayouts first, so we know who was picked.');
    var paid = {};
    readRows_('Payouts').forEach(function (r) { if (r.role === 'sender' || r.role === 'receiver') paid[str_(r.pid)] = true; });
    var rows = readRows_('MailingList').filter(function (r) {
      return isTrue_(r.finished) && !paid[str_(r.pid)] && !r.thankyou_sent_at && canEmail_(str_(r.email));
    });
    return sendRows_('sendThankYou', 'MailingList', rows, 'thankyou_sent_at', function (r) {
      return { to: str_(r.email), subject: THANKYOU_SUBJECT, body: hi_(r.name) + '\n\nThank you for taking part in "Four Colleges, One Wallet." ' +
        'The ' + OW.PAIRS_TO_PAY + ' pairs have now been picked at random, and your pair was not one of them this time. ' +
        'Your answers are a real help to our ECON 111 project.\n\nQuestions? Email ' + OW.CONTACT_EMAIL +
        '.\n\nThank you!\nHarry, Raúl, Ava and Joella (ECON 111, Scripps College)' };
    });
  });
}

// ======================= analysis =======================
function finishedData_() {
  var people = participantsById_();
  var pairs = readRows_('Pairs');
  var out = [];
  readRows_('Round2').forEach(function (r) {
    var pid = str_(r.pid);
    var p = people[pid];
    if (!p) return;
    var info = partnerInfo_(pid, pairs);
    var partner = info.partner ? people[info.partner] : null;
    var shares = [];
    for (var s = 1; s <= OW.ENDOWMENT; s++) shares.push(Number(r['return_if_' + s]) / (OW.MULTIPLIER * s));
    var share = shares.reduce(function (a, b) { return a + b; }, 0) / shares.length;
    var interact = OW.find(OW.INTERACT, str_(r.interact));
    var friends = OW.find(OW.FRIENDS, str_(r.friends));
    var missed = OW.COMPREHENSION.filter(function (q) { return str_(r['comp_' + q.id + '_first']) !== q.correct; }).map(function (q) { return q.id; });
    out.push({ pid: pid, p: p, r: r, info: info, partnerCollege: partner ? str_(partner.college) : '',
      sent: Number(r.sent), expected: num_(r.expected_back), share: share,
      identify: num_(r.identify), interactCode: interact ? interact.code : null, friendsCode: friends ? friends.code : null,
      obligation: num_(r.obligation), missed: missed });
  });
  return out;
}

function mean_(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
function variance_(a) { var m = mean_(a); return a.length > 1 ? a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1) : null; }
function lgamma_(x) {
  var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  var y = x, tmp = x + 5.5; tmp -= (x + 0.5) * Math.log(tmp);
  var ser = 1.000000000190015;
  for (var j = 0; j < 6; j++) ser += c[j] / ++y;
  return -tmp + Math.log(2.5066282746310005 * ser / x);
}
function betacf_(a, b, x) {
  var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
  if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; var h = d;
  for (var m = 1; m <= 200; m++) {
    var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d;
    var del = d * c; h *= del; if (Math.abs(del - 1) < 3e-12) break;
  }
  return h;
}
function ibeta_(x, a, b) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  var bt = Math.exp(lgamma_(a + b) - lgamma_(a) - lgamma_(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf_(a, b, x) / a : 1 - bt * betacf_(b, a, 1 - x) / b;
}
/** Two-sided p-value for a t statistic with df degrees of freedom. */
function tPValue_(t, df) { return ibeta_(df / (df + t * t), df / 2, 0.5); }
/** Welch two-sample t-test. */
function tTest_(a, b) {
  if (a.length < 2 || b.length < 2) return { t: null, p: null };
  var se = Math.sqrt(variance_(a) / a.length + variance_(b) / b.length);
  if (!(se > 0)) return { t: null, p: null };
  var t = (mean_(a) - mean_(b)) / se;
  var va = variance_(a) / a.length, vb = variance_(b) / b.length;
  var df = (va + vb) * (va + vb) / (va * va / (a.length - 1) + vb * vb / (b.length - 1));
  return { t: t, p: tPValue_(t, df), df: df };
}
function corr_(xs, ys) {
  var x = [], y = [];
  for (var i = 0; i < xs.length; i++) if (xs[i] !== null && ys[i] !== null && !isNaN(xs[i]) && !isNaN(ys[i])) { x.push(xs[i]); y.push(ys[i]); }
  var n = x.length;
  if (n < 3) return { r: null, n: n, p: null };
  var mx = mean_(x), my = mean_(y), sxy = 0, sxx = 0, syy = 0;
  for (var j = 0; j < n; j++) { sxy += (x[j] - mx) * (y[j] - my); sxx += (x[j] - mx) * (x[j] - mx); syy += (y[j] - my) * (y[j] - my); }
  if (!(sxx > 0 && syy > 0)) return { r: null, n: n, p: null };
  var r = sxy / Math.sqrt(sxx * syy);
  if (Math.abs(r) >= 1) return { r: r, n: n, p: 0 };
  var t = r * Math.sqrt((n - 2) / (1 - r * r));
  return { r: r, n: n, p: tPValue_(t, n - 2) };
}
function rnd_(v) { return v === null || v === undefined || isNaN(v) ? '' : Math.round(v * 1000) / 1000; }

function compareRow_(label, group, rows, getter) {
  var same = [], diff = [];
  rows.forEach(function (d) {
    var v = getter(d);
    if (v === null || v === undefined || isNaN(v)) return;
    if (d.info.condition === 'same') same.push(v); else if (d.info.condition === 'different') diff.push(v);
  });
  var t = tTest_(same, diff);
  var ms = mean_(same), md = mean_(diff);
  return [label, group, same.length, rnd_(ms), diff.length, rnd_(md), ms !== null && md !== null ? rnd_(ms - md) : '', rnd_(t.t), rnd_(t.p)];
}

function makeSummary() {
  return withLock_(function () {
    var data = finishedData_();
    var out = [['Summary of results', 'updated ' + new Date()],
      ['Finished Round 2', data.length], [],
      ['RESEARCH QUESTIONS 1–3: same-college vs different-college', '', '', '', '', '', '', '', ''],
      ['Measure', 'Group', 'N same', 'Mean same', 'N different', 'Mean different', 'Difference (same − different)', 't', 'p-value (two-sided Welch t-test)']];
    var measures = [
      ['Amount sent ($0–$' + OW.ENDOWMENT + ')', function (d) { return d.sent; }],
      ['Expected back ($, senders who sent > $0)', function (d) { return d.sent > 0 ? d.expected : null; }],
      ['Share returned (average of the 5 strategy rows)', function (d) { return d.share; }]
    ];
    measures.forEach(function (m) { out.push(compareRow_(m[0], 'All colleges', data, m[1])); });
    OW.COLLEGES.forEach(function (c) {
      var sub = data.filter(function (d) { return str_(d.p.college) === c.id; });
      measures.forEach(function (m) { out.push(compareRow_(m[0], c.label, sub, m[1])); });
    });
    out.push([], ['SECONDARY QUESTIONS: correlations', '', '', ''], ['Relationship', 'Who', 'N', 'Correlation r', 'p-value']);
    var sameG = data.filter(function (d) { return d.info.condition === 'same'; });
    var diffG = data.filter(function (d) { return d.info.condition === 'different'; });
    var c1 = corr_(sameG.map(function (d) { return d.sent; }), sameG.map(function (d) { return d.identify; }));
    var c2 = corr_(diffG.map(function (d) { return d.sent; }), diffG.map(function (d) { return d.interactCode; }));
    var c3 = corr_(data.map(function (d) { return d.share; }), data.map(function (d) { return d.obligation; }));
    out.push(['Amount sent vs. college identification (1–7)', 'Same-college group', c1.n, rnd_(c1.r), rnd_(c1.p)]);
    out.push(['Amount sent vs. interaction with other colleges (0 never – 4 daily)', 'Different-college group', c2.n, rnd_(c2.r), rnd_(c2.p)]);
    out.push(['Share returned vs. felt obligation (1–7)', 'Everyone', c3.n, rnd_(c3.r), rnd_(c3.p)]);
    out.push([], ['DATA QUALITY', 'Count']);
    out.push(['Missed at least one comprehension question on the first try', data.filter(function (d) { return d.missed.length > 0; }).length]);
    OW.COMPREHENSION.forEach(function (q) {
      out.push(['  missed question (' + q.id + ') first try', data.filter(function (d) { return d.missed.indexOf(q.id) !== -1; }).length]);
    });
    out.push(['extra_match people (odd-number case) who finished', data.filter(function (d) { return d.info.extra_match; }).length]);
    out.push(['Email domain did not match chosen college (finished)', data.filter(function (d) { return isTrue_(d.p.email_college_mismatch); }).length]);
    out.push(['Email domain did not match chosen college (all sign-ups)', readRows_('Participants').filter(function (p) { return isTrue_(p.email_college_mismatch); }).length]);
    writeTab_('Summary', out);
    return log_('makeSummary', 'Wrote the Summary tab using ' + data.length + ' finished participants.');
  });
}

function exportForAnalysis() {
  return withLock_(function () {
    var data = finishedData_();
    var head = ['pid', 'pair_id', 'condition', 'same_college', 'own_college', 'partner_college', 'extra_match', 'shared_with_extra',
      'email_college_mismatch', 'animal', 'class_year', 'dining', 'major', 'involvement'];
    OW.MAJORS.forEach(function (o) { head.push('major_' + o.id); });
    OW.INVOLVEMENT.forEach(function (o) { head.push('inv_' + o.id); });
    head = head.concat(['sent', 'expected_back']);
    for (var s = 1; s <= OW.ENDOWMENT; s++) head.push('return_if_sent_' + s);
    head = head.concat(['share_returned', 'obligation', 'comp_a_first', 'comp_a_tries', 'comp_b_first', 'comp_b_tries',
      'comp_c_first', 'comp_c_tries', 'missed_any_first_try', 'gender', 'gender_self', 'race']);
    OW.RACE.forEach(function (o) { head.push('race_' + o.id); });
    head = head.concat(['race_self', 'identify', 'interact', 'interact_code', 'friends', 'friends_code', 'partner_effect',
      'played_before', 'study_guess', 'finished_at']);
    var rows = [head];
    data.forEach(function (d) {
      var p = d.p, r = d.r;
      var inv = str_(p.involvement).split(';');
      var majs = str_(p.major).split(';');
      var race = str_(r.race).split(';');
      var row = [d.pid, d.info.pair_id, d.info.condition, d.info.condition === 'same' ? 1 : 0, str_(p.college), d.partnerCollege,
        d.info.extra_match, d.info.shared_with_extra, isTrue_(p.email_college_mismatch), str_(p.animal),
        str_(p.class_year), str_(p.dining), str_(p.major), str_(p.involvement)];
      OW.MAJORS.forEach(function (o) { row.push(majs.indexOf(o.id) !== -1 ? 1 : 0); });
      OW.INVOLVEMENT.forEach(function (o) { row.push(inv.indexOf(o.id) !== -1 ? 1 : 0); });
      row.push(d.sent, d.expected === null ? '' : d.expected);
      for (var s2 = 1; s2 <= OW.ENDOWMENT; s2++) row.push(Number(r['return_if_' + s2]));
      row.push(rnd_(d.share), d.obligation, str_(r.comp_a_first), Number(r.comp_a_tries), str_(r.comp_b_first), Number(r.comp_b_tries),
        str_(r.comp_c_first), Number(r.comp_c_tries), d.missed.length > 0 ? 1 : 0, str_(r.gender), str_(r.gender_self), str_(r.race));
      OW.RACE.forEach(function (o) { row.push(race.indexOf(o.id) !== -1 ? 1 : 0); });
      row.push(str_(r.race_self), r.identify === '' ? '' : Number(r.identify), str_(r.interact),
        d.interactCode === null ? '' : d.interactCode, str_(r.friends), d.friendsCode === null ? '' : d.friendsCode,
        r.partner_effect === '' ? '' : Number(r.partner_effect), str_(r.played_before), str_(r.study_guess), r.finished_at);
      rows.push(row);
    });
    writeTab_('Analysis', rows);
    return log_('exportForAnalysis', 'Wrote the Analysis tab: ' + data.length + ' rows, no emails or names. Download it with File → Download → Microsoft Excel.');
  });
}

// ======================= payouts =======================
function makePayouts() {
  return withLock_(function () {
    var stage = getStage_();
    if (stage !== 'finished') return log_('makePayouts', 'Not run: STAGE must be "finished". Run closeRound2 first.');
    if (sheet_('Payouts') || props_().getProperty('PAYOUTS_DONE') === 'yes') return log_('makePayouts', 'Not run: payouts were already made. It can only run once.');
    var people = participantsById_();
    var contacts = {};
    readRows_('Contacts').forEach(function (c) { contacts[str_(c.pid)] = c; });
    var done = {};
    readRows_('Round2').forEach(function (r) { done[str_(r.pid)] = r; });
    var pairs = readRows_('Pairs');
    var condOf = {};
    pairs.forEach(function (pr) {
      if (!isTrue_(pr.extra_match)) { condOf[str_(pr.pid_a)] = str_(pr.condition); condOf[str_(pr.pid_b)] = str_(pr.condition); }
    });
    pairs.forEach(function (pr) { if (isTrue_(pr.extra_match)) condOf[str_(pr.pid_a)] = str_(pr.condition); });

    var pool = [], covered = {};
    pairs.forEach(function (pr) {
      var a = str_(pr.pid_a), b = str_(pr.pid_b);
      if (done[a] && done[b]) {
        pool.push({ a: a, b: b, how: isTrue_(pr.extra_match) ? 'extra match (odd number)' : 'original pair ' + str_(pr.pair_id) });
        covered[a] = true; covered[b] = true;
      }
    });
    // Re-pair finishers whose partner never finished, preferring the same condition.
    function condOfPair(x, y) { return str_(people[x].college) === str_(people[y].college) ? 'same' : 'different'; }
    var orphans = shuffle_(Object.keys(done).filter(function (pid) { return !covered[pid] && people[pid]; }));
    var unmatched = [];
    while (orphans.length) {
      var o = orphans.shift();
      if (!orphans.length) { unmatched.push(o); break; }
      var best = -1, bestScore = -1;
      for (var i = 0; i < orphans.length; i++) {
        var q = orphans[i], nc = condOfPair(o, q);
        var score = (nc === condOf[o] ? 1 : 0) + (nc === condOf[q] ? 1 : 0);
        if (score > bestScore) { bestScore = score; best = i; }
      }
      var mate = orphans.splice(best, 1)[0];
      pool.push({ a: o, b: mate, how: 're-paired (partner did not finish), now ' + condOfPair(o, mate) + '-college' });
    }

    shuffle_(pool);
    var picked = [], paid = {};
    for (var k = 0; k < pool.length && picked.length < OW.PAIRS_TO_PAY; k++) {
      var pr = pool[k];
      if (paid[pr.a] || paid[pr.b]) continue;
      paid[pr.a] = true; paid[pr.b] = true;
      picked.push(pr);
    }
    var rows = [TABS.Payouts], total = 0, seen = {};
    picked.forEach(function (pr, idx) {
      var senderId = Math.random() < 0.5 ? pr.a : pr.b;
      var receiverId = senderId === pr.a ? pr.b : pr.a;
      var sent = Number(done[senderId].sent);
      var returned = sent > 0 ? Number(done[receiverId]['return_if_' + sent]) : 0;
      var pay = OW.payoffs(sent, returned);
      [[senderId, 'sender', pay.sender, receiverId], [receiverId, 'receiver', pay.receiver, senderId]].forEach(function (x) {
        if (seen[x[0]]) throw new Error('STOPPED: ' + x[0] + ' would be paid twice. Nothing was written.');
        seen[x[0]] = true;
        var c = contacts[x[0]] || {};
        total += x[2];
        rows.push([idx + 1, x[0], x[1], str_(c.name), str_(c.email), str_(c.pay_method), str_(c.pay_handle), x[2],
          OW.cardText(cardFor_(people[x[3]])), sent, returned, pr.how, str_(c.handle_confirmed) || 'NOT CONFIRMED: check with them before paying', '']);
      });
    });
    if (total > OW.BUDGET) throw new Error('STOPPED: total payments would be $' + total + ', over the BUDGET of $' + OW.BUDGET + '. Nothing was written.');
    rows.push(['', 'TOTAL', '', '', '', '', '', total, picked.length + ' pairs (' + picked.length * 2 + ' people). Budget $' + OW.BUDGET]);
    if (unmatched.length) {
      rows.push([]);
      unmatched.forEach(function (x) { rows.push(['', x, 'not matched', '', '', '', '', 0, 'Finished, but nobody was left to pair with.']); });
    }
    writeTab_('Payouts', rows);
    props_().setProperty('PAYOUTS_DONE', 'yes');
    var msg = 'Picked ' + picked.length + ' pairs (' + picked.length * 2 + ' people) out of ' + pool.length + ' possible. Total to pay: $' + total +
      ' (budget $' + OW.BUDGET + ').';
    if (unmatched.length) msg += ' ' + unmatched.length + ' finisher(s) could not be matched (listed at the bottom).';
    msg += ' Before paying, check the handle_confirmed column: only pay handles the person confirmed in Round 2. Pay each person in the Payouts tab, then run sendResults and sendThankYou. After everyone is paid, DELETE the Contacts and MailingList tabs (the consent form promises this).';
    return log_('makePayouts', msg);
  });
}
