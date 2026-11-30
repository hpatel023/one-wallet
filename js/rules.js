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
  var SATURDAY = [
    { id: 'going_out', label: 'Going out' },
    { id: 'chill', label: 'Chill night with friends' },
    { id: 'work', label: 'Getting work done' },
    { id: 'off_campus', label: 'Off campus' },
    { id: 'bed_by_11', label: 'In bed by 11' }
  ];
  var CHRONOTYPE = [
    { id: 'early_bird', label: 'Early bird' },
    { id: 'night_owl', label: 'Night owl' },
    { id: 'depends', label: 'Depends' }
  ];
  var SEASONS = [
    { id: 'fall', label: 'Fall' },
    { id: 'winter', label: 'Winter' },
    { id: 'spring', label: 'Spring' },
    { id: 'summer', label: 'Summer' }
  ];
  // Private (research only) — never shown to a partner.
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
  var PUBLIC_CARD_FIELDS = ['animal', 'college', 'class_year', 'major', 'involvement', 'dining', 'saturday', 'chronotype', 'season'];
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
    if (!has(SATURDAY, p.saturday)) errors.saturday = 'Pick your ideal Saturday night.';
    if (!has(CHRONOTYPE, p.chronotype)) errors.chronotype = 'Pick early bird, night owl or depends.';
    if (!has(SEASONS, p.season)) errors.season = 'Pick your favorite season.';
    if (!has(CLASS_YEARS, p.class_year)) errors.class_year = 'Pick your class year.';
    if (!has(DINING, p.dining)) errors.dining = 'Pick a dining hall.';
    if (!has(MAJORS, p.major)) errors.major = 'Pick your major area.';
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
    ['animal', 'college', 'saturday', 'chronotype', 'season', 'class_year', 'dining', 'major'].forEach(function (k) {
      clean.profile[k] = p[k];
    });
    clean.profile.involvement = Array.isArray(inv) ? ids(INVOLVEMENT).filter(function (id) { return inv.indexOf(id) !== -1; }) : [];

    var email = normalizeEmail(c.email);
    var emailCol = emailCollege(email);
    if (!emailCol) errors.email = 'Use your school email (ending in cmc.edu, claremontmckenna.edu, pomona.edu, pitzer.edu or scrippscollege.edu).';
    if (!has(PAY_METHODS, c.pay_method)) errors.pay_method = 'Choose Venmo or Zelle.';
    var hv = validateHandle(c.pay_method, c.pay_handle);
    if (!errors.pay_method && !hv.ok) errors.pay_handle = hv.error;
    clean.contact = { email: email, pay_method: c.pay_method, pay_handle: hv.ok ? hv.value : '' };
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
      if (k === 'involvement') v = Array.isArray(v) ? v.slice() : (typeof v === 'string' && v ? v.split(';') : []);
      card[k] = v;
    });
    return card;
  }
  function cardLines(card) {
    var a = find(ANIMALS, card.animal) || { emoji: '❓', label: '' };
    var inv = Array.isArray(card.involvement) ? card.involvement : [];
    return {
      emoji: a.emoji,
      animal: a.label,
      college: label(COLLEGES, card.college),
      facts: [
        { label: 'Class year', value: label(CLASS_YEARS, String(card.class_year || '')) },
        { label: 'Major area', value: label(MAJORS, card.major) },
        { label: 'Involved in', value: inv.map(function (x) { return label(INVOLVEMENT, x); }).filter(Boolean).join(', ') },
        { label: 'Favorite 5C dining hall', value: label(DINING, card.dining) },
        { label: 'Ideal Saturday night', value: label(SATURDAY, card.saturday) },
        { label: 'Early bird or night owl', value: label(CHRONOTYPE, card.chronotype) },
        { label: 'Favorite season', value: label(SEASONS, card.season) }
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
    ANIMALS: ANIMALS, COLLEGES: COLLEGES, SATURDAY: SATURDAY, CHRONOTYPE: CHRONOTYPE, SEASONS: SEASONS,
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
