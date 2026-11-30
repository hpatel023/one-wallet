/* Round 1: welcome → consent → profile → contact → done */
(function () {
  'use strict';
  var OW = window.OW, A = window.OWApp;
  var KEY = 'ow_round1_v1';
  var STEPS = ['welcome', 'consent', 'profile', 'contact', 'done'];
  var state = A.load(KEY) || {};
  state.profile = state.profile || {};
  state.contact = state.contact || {};
  if (!state.submission_id) state.submission_id = A.randomId(32);
  function persist() { A.save(KEY, state); }
  persist();

  function go(step) {
    state.step = step; persist();
    A.show(step);
    var i = STEPS.indexOf(step);
    A.setProgress(i < 0 ? 0 : i / (STEPS.length - 1));
    if (step === 'profile') A.drawCard(document.getElementById('card-preview'), state.profile);
    if (step === 'done') A.drawCard(document.getElementById('done-card'), OW.publicCard(state.profile));
  }

  function profileField(name, list, extra) {
    var box = document.getElementById('f-' + name);
    A.choices(box, Object.assign({
      name: name, options: list, value: state.profile[name],
      onChange: function (v) {
        state.profile[name] = v; persist();
        if (OW.PUBLIC_CARD_FIELDS.indexOf(name) !== -1) A.drawCard(document.getElementById('card-preview'), state.profile);
        var errs = profileErrors();
        var err = document.querySelector('[data-error-for="' + name + '"]');
        if (err && err.textContent && !errs[name]) { err.textContent = ''; box.closest('fieldset').classList.remove('has-error'); }
        if (!Object.keys(errs).length) document.getElementById('profile-summary').textContent = '';
      }
    }, extra || {}));
  }

  function profileErrors() {
    var v = OW.validateSignup({ profile: state.profile, contact: {}, submission_id: state.submission_id });
    var out = {};
    OW.PUBLIC_CARD_FIELDS.concat(OW.PRIVATE_FIELDS).forEach(function (k) { if (v.errors[k]) out[k] = v.errors[k]; });
    return out;
  }

  function updateMismatch() {
    var box = document.getElementById('mismatch');
    var col = OW.emailCollege(state.contact.email || '');
    if (col && state.profile.college && col !== state.profile.college) {
      box.hidden = false;
      box.textContent = 'Heads up: this looks like a ' + OW.label(OW.COLLEGES, col) + ' email, but you picked ' +
        OW.label(OW.COLLEGES, state.profile.college) + ' as your college. If that\'s right (for example, you use another school\'s email), you can continue. Otherwise, go back and fix your college.';
    } else box.hidden = true;
  }

  function updateHandle() {
    var wrap = document.getElementById('handle-wrap');
    var m = state.contact.pay_method;
    wrap.hidden = !m;
    var label = document.getElementById('handle-label');
    var input = document.getElementById('pay_handle');
    if (m === 'Venmo') { label.textContent = 'Venmo username'; input.placeholder = '@your-username'; input.inputMode = 'text'; }
    if (m === 'Zelle') { label.textContent = 'Zelle phone number or email'; input.placeholder = '(909) 555-0123 or you@email.com'; input.inputMode = 'text'; }
  }

  function setup() {
    A.fillConstants();
    // navigation buttons
    Array.prototype.forEach.call(document.querySelectorAll('[data-go]'), function (b) {
      b.addEventListener('click', function () { go(b.getAttribute('data-go')); });
    });

    var box = document.getElementById('consent-box');
    box.checked = !!state.consent;
    box.addEventListener('change', function () { state.consent = box.checked; persist(); if (box.checked) A.showErrors(document.body, {}); });
    document.getElementById('consent-next').addEventListener('click', function () {
      if (!box.checked) { A.showErrors(document.querySelector('[data-step=consent]'), { consent: 'Please tick the box to take part.' }); return; }
      go('profile');
    });

    profileField('animal', OW.ANIMALS);
    profileField('college', OW.COLLEGES);
    profileField('class_year', OW.CLASS_YEARS);
    profileField('dining', OW.DINING);
    profileField('major', OW.MAJORS, { multi: true, exclusive: 'undecided' });
    profileField('involvement', OW.INVOLVEMENT, { multi: true, exclusive: 'none' });
    document.getElementById('profile-next').addEventListener('click', function () {
      var errs = profileErrors();
      var sec = document.querySelector('[data-step=profile]');
      A.showErrors(sec, errs);
      document.getElementById('profile-summary').textContent = Object.keys(errs).length ? 'Please answer the questions marked in red.' : '';
      if (!Object.keys(errs).length) go('contact');
    });

    var nameBox = document.getElementById('name');
    nameBox.value = state.contact.name || '';
    nameBox.addEventListener('input', function () { state.contact.name = nameBox.value; persist(); });
    var email = document.getElementById('email');
    email.value = state.contact.email || '';
    email.addEventListener('input', function () { state.contact.email = email.value.trim(); persist(); updateMismatch(); });
    A.choices(document.getElementById('f-pay_method'), {
      name: 'pay_method', options: OW.PAY_METHODS, value: state.contact.pay_method,
      onChange: function (v) { state.contact.pay_method = v; persist(); updateHandle(); }
    });
    var handle = document.getElementById('pay_handle');
    handle.value = state.contact.pay_handle || '';
    handle.addEventListener('input', function () { state.contact.pay_handle = handle.value; persist(); });
    updateHandle();
    updateMismatch();

    document.getElementById('submit-signup').addEventListener('click', submit);
    document.getElementById('retry-load').addEventListener('click', start);
  }

  function submit() {
    var btn = document.getElementById('submit-signup');
    var sec = document.querySelector('[data-step=contact]');
    var summary = document.getElementById('contact-summary');
    var v = OW.validateSignup({ profile: state.profile, contact: state.contact, submission_id: state.submission_id });
    var contactErrs = {};
    ['name', 'email', 'pay_method', 'pay_handle'].forEach(function (k) { if (v.errors[k]) contactErrs[k] = v.errors[k]; });
    if (Object.keys(profileErrors()).length) { go('profile'); A.showErrors(document.querySelector('[data-step=profile]'), profileErrors()); return; }
    A.showErrors(sec, contactErrs);
    summary.textContent = '';
    if (Object.keys(contactErrs).length) { summary.textContent = 'Please fix the items marked in red.'; return; }
    A.busy(btn, true, 'Signing you up…');
    A.call('signup', { data: { profile: state.profile, contact: state.contact, submission_id: state.submission_id } }).then(function (res) {
      A.busy(btn, false);
      if (res.ok) { state.done = true; state.pid = res.pid; persist(); go('done'); return; }
      if (res.error === 'closed') { go('closed'); return; }
      if (res.errors) {
        A.showErrors(sec, res.errors);
        var prof = Object.keys(res.errors).filter(function (k) { return OW.PUBLIC_CARD_FIELDS.concat(OW.PRIVATE_FIELDS).indexOf(k) !== -1; });
        if (prof.length) { go('profile'); A.showErrors(document.querySelector('[data-step=profile]'), res.errors); return; }
        summary.textContent = res.error === 'duplicate_email' ? res.errors.email : 'Please fix the items marked in red.';
        return;
      }
      summary.textContent = A.errorText(res);
    }, function (err) {
      A.busy(btn, false);
      summary.textContent = A.errorText(err);
    });
  }

  function start() {
    if (state.done) { go('done'); return; }
    A.show('loading');
    A.call('status', {}).then(function (res) {
      if (!res.ok) throw res;
      if (res.stage !== 'round1') { A.show('closed'); A.setProgress(0); return; }
      var s = state.step && STEPS.indexOf(state.step) !== -1 && state.step !== 'done' ? state.step : 'welcome';
      if ((s === 'profile' || s === 'contact') && !state.consent) s = 'consent';
      go(s);
    }).catch(function (err) {
      document.getElementById('error-text').textContent = A.errorText(err);
      A.show('error');
    });
  }

  setup();
  start();
})();
