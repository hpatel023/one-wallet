/* Round 2: partner → rules + checks → sender → receiver → questionnaire → debrief */
(function () {
  'use strict';
  var OW = window.OW, A = window.OWApp;
  var STEPS = ['partner', 'rules', 'sender', 'receiver', 'survey', 'done'];
  var token = (new URLSearchParams(window.location.search).get('t') || '').trim();
  var KEY = 'ow_round2_v1_' + token.slice(0, 24);
  var state = A.load(KEY) || {};
  state.comp = state.comp || {};
  state.returns = state.returns || {};
  state.survey = state.survey || {};
  if (!state.submission_id) state.submission_id = A.randomId(32);
  function persist() { if (token) A.save(KEY, state); }

  function go(step) {
    state.step = step; persist();
    A.show(step);
    A.setProgress(Math.max(0, STEPS.indexOf(step)) / (STEPS.length - 1));
  }
  function message(emoji, title, text) {
    document.getElementById('msg-emoji').textContent = emoji;
    document.getElementById('msg-title').textContent = title;
    document.getElementById('msg-text').textContent = text;
    A.setProgress(0);
    A.show('message');
  }

  // ---------- comprehension ----------
  function drawComprehension() {
    var root = document.getElementById('comp-questions');
    root.innerHTML = '';
    OW.COMPREHENSION.forEach(function (q, i) {
      var c = state.comp[q.id] || (state.comp[q.id] = { tries: 0 });
      var fs = A.el('fieldset', { id: 'q-' + q.id });
      fs.appendChild(A.el('legend', { text: (i + 1) + '. ' + q.question }));
      var tiles = A.el('div', { class: 'tiles list' });
      fs.appendChild(tiles);
      var fb = A.el('div', { class: 'q-feedback', 'aria-live': 'polite' });
      fs.appendChild(fb);
      root.appendChild(fs);
      var inputs = A.choices(tiles, {
        name: 'comp_' + q.id, options: q.options, value: c.current,
        onChange: function (v) { c.current = v; persist(); fb.textContent = ''; fb.className = 'q-feedback'; markTiles(); }
      });
      function markTiles() {
        inputs.forEach(function (inp) {
          var lab = inp.parentNode;
          lab.classList.remove('right', 'wrong');
          if (c.correct && inp.value === q.correct) lab.classList.add('right');
          if (c.correct) inp.disabled = true;
        });
      }
      markTiles();
      if (c.correct) { fb.textContent = '✓ Correct!'; fb.className = 'q-feedback ok'; }
      q._fb = fb; q._tiles = inputs; q._mark = markTiles;
    });
  }
  function checkComprehension() {
    var missing = false, allRight = true;
    OW.COMPREHENSION.forEach(function (q) {
      var c = state.comp[q.id];
      if (c.correct) return;
      if (!c.current) { missing = true; allRight = false; q._fb.textContent = 'Please pick an answer.'; q._fb.className = 'q-feedback no'; return; }
      c.tries = (c.tries || 0) + 1;
      if (c.first === undefined) c.first = c.current;
      if (c.current === q.correct) { c.correct = true; q._fb.textContent = '✓ Correct!'; q._fb.className = 'q-feedback ok'; }
      else {
        allRight = false;
        q._fb.textContent = 'Not quite. ' + q.hint + ' Try again.'; q._fb.className = 'q-feedback no';
        q._tiles.forEach(function (inp) { inp.parentNode.classList.toggle('wrong', inp.checked); });
      }
      q._mark();
    });
    persist();
    var summary = document.getElementById('comp-summary');
    if (allRight) { summary.textContent = ''; go('sender'); }
    else summary.textContent = missing ? 'Please answer every question.' : 'Some answers aren\'t right yet. Read the hints and try again.';
  }

  // ---------- sender ----------
  function amountOptions(max) {
    var o = []; for (var i = 0; i <= max; i++) o.push({ id: String(i), label: '$' + i }); return o;
  }
  function drawSender() {
    A.choices(document.getElementById('f-sent'), {
      name: 'sent', options: amountOptions(OW.ENDOWMENT), value: state.sent === undefined ? '' : String(state.sent),
      onChange: function (v) {
        state.sent = Number(v);
        if (state.expected_back !== undefined && state.expected_back !== null && state.expected_back > OW.MULTIPLIER * state.sent) state.expected_back = undefined;
        if (state.sent === 0) state.expected_back = null;
        persist(); updateSender(); drawExpected();
        A.showErrors(document.querySelector('[data-step=sender]'), {});
      }
    });
    drawExpected();
    updateSender();
  }
  function drawExpected() {
    var wrap = document.getElementById('expect-wrap');
    var s = state.sent;
    wrap.hidden = !(s > 0);
    if (!(s > 0)) return;
    A.choices(document.getElementById('f-expected'), {
      name: 'expected', options: amountOptions(OW.MULTIPLIER * s),
      value: state.expected_back === undefined || state.expected_back === null ? '' : String(state.expected_back),
      onChange: function (v) { state.expected_back = Number(v); persist(); A.showErrors(document.querySelector('[data-step=sender]'), {}); }
    });
  }
  function updateSender() {
    var s = state.sent;
    document.getElementById('keep-amt').textContent = s === undefined ? '–' : '$' + (OW.ENDOWMENT - s);
    document.getElementById('get-amt').textContent = s === undefined ? '–' : '$' + (OW.MULTIPLIER * s);
  }
  function senderNext() {
    var errs = {};
    if (!OW.isInt(state.sent, 0, OW.ENDOWMENT)) errs.sent = 'Pick how much to send.';
    else if (state.sent > 0 && !OW.isInt(state.expected_back, 0, OW.MULTIPLIER * state.sent)) errs.expected_back = 'Pick how much you think they\'ll send back.';
    A.showErrors(document.querySelector('[data-step=sender]'), errs);
    if (!Object.keys(errs).length) go('receiver');
  }

  // ---------- receiver ----------
  function drawReceiver() {
    var body = document.getElementById('rtable-body');
    body.innerHTML = '';
    var zero = A.el('tr', { class: 'zero' }, [
      A.el('td', { class: 'amt', text: '$0' }), A.el('td', { class: 'amt', text: '$0' }),
      A.el('td', { text: 'nothing to send back', colspan: '2' })
    ]);
    body.appendChild(zero);
    for (var s = 1; s <= OW.ENDOWMENT; s++) (function (s) {
      var got = OW.MULTIPLIER * s;
      var sel = A.el('select', { id: 'ret-' + s, 'aria-label': 'If they send $' + s + ' and you get $' + got + ', how much do you send back?' });
      sel.appendChild(A.el('option', { value: '', text: 'Choose' }));
      for (var r = 0; r <= got; r++) sel.appendChild(A.el('option', { value: String(r), text: '$' + r }));
      if (OW.isInt(state.returns[s], 0, got)) sel.value = String(state.returns[s]);
      var keep = A.el('td', { class: 'keep' });
      function upd() { keep.textContent = sel.value === '' ? '–' : '$' + (got - Number(sel.value)); }
      sel.addEventListener('change', function () {
        state.returns[s] = sel.value === '' ? undefined : Number(sel.value); persist(); upd();
        tr.classList.remove('has-error');
        if (!document.querySelector('.rtable tr.has-error')) document.getElementById('receiver-summary').textContent = '';
      });
      upd();
      var tr = A.el('tr', { id: 'row-' + s }, [A.el('td', { class: 'amt', text: '$' + s }), A.el('td', { class: 'amt', text: '$' + got }), A.el('td', {}, [sel]), keep]);
      body.appendChild(tr);
    })(s);
    A.choices(document.getElementById('f-obligation'), {
      name: 'obligation', options: [1, 2, 3, 4, 5, 6, 7].map(function (n) { return { id: String(n), label: String(n) }; }),
      value: state.obligation ? String(state.obligation) : '',
      onChange: function (v) { state.obligation = Number(v); persist(); A.showErrors(document.querySelector('[data-step=receiver]'), {}); }
    });
  }
  function receiverNext() {
    var missing = 0;
    for (var s = 1; s <= OW.ENDOWMENT; s++) {
      var bad = !OW.isInt(state.returns[s], 0, OW.MULTIPLIER * s);
      document.getElementById('row-' + s).classList.toggle('has-error', bad);
      if (bad) missing++;
    }
    var errs = {};
    if (!OW.isInt(state.obligation, 1, 7)) errs.obligation = 'Pick a number from 1 to 7.';
    A.showErrors(document.querySelector('[data-step=receiver]'), errs);
    document.getElementById('receiver-summary').textContent = missing ? 'Please choose an amount for every row.' : '';
    if (missing) document.querySelector('.rtable tr.has-error').scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (!missing && !errs.obligation) go('survey');
  }

  // ---------- questionnaire ----------
  function drawSurvey() {
    var sv = state.survey;
    function single(name, list) {
      A.choices(document.getElementById('f-' + name), { name: name, options: list, value: sv[name] === undefined ? '' : String(sv[name]),
        onChange: function (v) { sv[name] = /^(identify|partner_effect)$/.test(name) ? Number(v) : v; persist(); toggles(); } });
    }
    var scale = [1, 2, 3, 4, 5, 6, 7].map(function (n) { return { id: String(n), label: String(n) }; });
    single('gender', OW.GENDER);
    A.choices(document.getElementById('f-race'), { name: 'race', options: OW.RACE, multi: true, exclusive: 'prefer_not', value: sv.race || [],
      onChange: function (v) { sv.race = v; persist(); toggles(); } });
    single('identify', scale);
    single('interact', OW.INTERACT);
    single('friends', OW.FRIENDS);
    single('partner_effect', scale);
    single('played_before', OW.PLAYED);
    ['gender_self', 'race_self', 'study_guess'].forEach(function (k) {
      var input = document.getElementById(k);
      input.value = sv[k] || '';
      input.addEventListener('input', function () { sv[k] = input.value; persist(); });
    });
    function toggles() {
      document.getElementById('gender-self-wrap').hidden = sv.gender !== 'self';
      document.getElementById('race-self-wrap').hidden = !(sv.race && sv.race.indexOf('self') !== -1);
    }
    toggles();
  }

  // ---------- payment check ----------
  function drawPayCheck(pay) {
    state.payOnFile = pay || state.payOnFile || { method: '', handle: '' };
    var p = state.payOnFile;
    document.getElementById('pay-on-file').textContent = p.handle ? p.method + ': ' + p.handle : '(nothing on file)';
    state.payFix = state.payFix || {};
    A.choices(document.getElementById('f-pay_same'), {
      name: 'pay_same', options: [{ id: 'yes', label: "Yes, that's right" }, { id: 'no', label: 'No, let me fix it' }],
      value: state.paySame === undefined ? '' : (state.paySame ? 'yes' : 'no'),
      onChange: function (v) { state.paySame = v === 'yes'; persist(); toggle(); A.showErrors(document.querySelector('[data-step=survey]'), {}); }
    });
    A.choices(document.getElementById('f-new_pay_method'), {
      name: 'new_pay_method', options: OW.PAY_METHODS, value: state.payFix.pay_method || '',
      onChange: function (v) { state.payFix.pay_method = v; persist(); }
    });
    var input = document.getElementById('new_pay_handle');
    input.value = state.payFix.pay_handle || '';
    input.addEventListener('input', function () { state.payFix.pay_handle = input.value; persist(); });
    function toggle() { document.getElementById('pay-fix').hidden = state.paySame !== false; }
    toggle();
  }
  function payConfirm() {
    if (state.paySame === true) return { same: true };
    if (state.paySame === false) return { same: false, pay_method: state.payFix.pay_method, pay_handle: (state.payFix.pay_handle || '').trim() };
    return {};
  }

  function submission() {
    var comp = {};
    OW.COMPREHENSION.forEach(function (q) { comp[q.id] = { first: state.comp[q.id].first, tries: state.comp[q.id].tries }; });
    var returns = {};
    for (var s = 1; s <= OW.ENDOWMENT; s++) returns[s] = state.returns[s];
    var sv = state.survey;
    return {
      sent: state.sent, expected_back: state.sent > 0 ? state.expected_back : null, returns: returns, obligation: state.obligation,
      comprehension: comp,
      survey: { gender: sv.gender || '', gender_self: sv.gender === 'self' ? (sv.gender_self || '') : '', race: sv.race || [],
        race_self: sv.race && sv.race.indexOf('self') !== -1 ? (sv.race_self || '') : '', identify: sv.identify || '',
        interact: sv.interact || '', friends: sv.friends || '', partner_effect: sv.partner_effect || '',
        played_before: sv.played_before || '', study_guess: (sv.study_guess || '').trim() },
      pay_confirm: payConfirm(),
      submission_id: state.submission_id
    };
  }

  function submit() {
    var btn = document.getElementById('submit-play');
    var summary = document.getElementById('survey-summary');
    var data = submission();
    var v = OW.validateRound2(data);
    if (!v.ok) {
      var keys = Object.keys(v.errors);
      if (keys.some(function (k) { return /^comp_/.test(k); })) { go('rules'); return; }
      if (keys.some(function (k) { return k === 'sent' || k === 'expected_back'; })) { go('sender'); senderNext(); return; }
      if (keys.some(function (k) { return /^return_|obligation/.test(k); })) { go('receiver'); receiverNext(); return; }
      A.showErrors(document.querySelector('[data-step=survey]'), v.errors);
      summary.textContent = 'Please check the answers marked in red.';
      return;
    }
    summary.textContent = '';
    A.busy(btn, true, 'Saving your choices…');
    A.call('play', { token: token, data: data }).then(function (res) {
      A.busy(btn, false);
      if (res.ok) { state.done = true; persist(); go('done'); return; }
      if (res.error === 'finished') { message('✅', 'You\'ve already finished, thank you!', 'Your choices were already saved.'); return; }
      if (res.error === 'closed') { message('🔒', 'This round is closed.', 'Round 2 has ended. Thank you for your interest.'); return; }
      if (res.error === 'notopen') { message('⏳', 'This round isn\'t open yet.', 'Please come back when we email you that Round 2 is open.'); return; }
      if (res.error === 'invalid_token') { message('🔗', 'This link isn\'t valid', 'Please use the exact link from your email.'); return; }
      if (res.errors) { A.showErrors(document.querySelector('[data-step=survey]'), res.errors); summary.textContent = 'Please check the answers marked in red.'; return; }
      summary.textContent = A.errorText(res);
    }, function (err) {
      A.busy(btn, false);
      summary.textContent = A.errorText(err);
    });
  }

  function setup() {
    A.fillConstants();
    Array.prototype.forEach.call(document.querySelectorAll('[data-go]'), function (b) {
      b.addEventListener('click', function () { go(b.getAttribute('data-go')); });
    });
    document.getElementById('comp-check').addEventListener('click', checkComprehension);
    document.getElementById('sender-next').addEventListener('click', senderNext);
    document.getElementById('receiver-next').addEventListener('click', receiverNext);
    document.getElementById('submit-play').addEventListener('click', submit);
    document.getElementById('retry-load').addEventListener('click', start);
  }

  function start() {
    if (!/^T[0-9a-f]{64}$/.test(token)) { message('🔗', 'This link isn\'t valid', 'Please use the exact link from your email. If it still doesn\'t work, email us.'); return; }
    if (state.done) { go('done'); return; }
    A.show('loading');
    A.call('lookup', { token: token }).then(function (res) {
      if (!res.ok) throw res;
      if (res.state === 'invalid') return message('🔗', 'This link isn\'t valid', 'Please use the exact link from your email. If it still doesn\'t work, email us.');
      if (res.state === 'finished') return message('✅', 'You\'ve already finished, thank you!', 'Your choices were saved. If your pair is picked to be paid, we will email you.');
      if (res.state === 'notopen') return message('⏳', 'This round isn\'t open yet.', 'Please come back when we email you that Round 2 is open.');
      if (res.state === 'closed') return message('🔒', 'This round is closed.', 'Round 2 has ended. Thank you for your interest.');
      document.getElementById('test-banner').hidden = !res.test;
      A.drawCard(document.getElementById('partner-card'), res.card);
      var note = document.getElementById('partner-note');
      note.hidden = !res.note; note.textContent = res.note || '';
      drawComprehension(); drawSender(); drawReceiver(); drawSurvey(); drawPayCheck(res.pay);
      var s = STEPS.indexOf(state.step) !== -1 && state.step !== 'done' ? state.step : 'partner';
      var compDone = OW.COMPREHENSION.every(function (q) { return state.comp[q.id] && state.comp[q.id].correct; });
      if (!compDone && STEPS.indexOf(s) > 1) s = 'rules';
      go(s);
    }).catch(function (err) {
      document.getElementById('error-text').textContent = A.errorText(err);
      A.show('error');
    });
  }

  setup();
  start();
})();
