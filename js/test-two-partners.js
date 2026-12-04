/* Two-partner TEST page for the research team. Made-up partners; nothing is sent anywhere or saved. */
(function () {
  'use strict';
  var OW = window.OW, A = window.OWApp;
  var PARTNERS = {
    A: { animal: 'fox', college: 'Pomona', class_year: '2028', major: ['econ'], involvement: ['clubs', 'job'], dining: 'frary' },
    B: { animal: 'turtle', college: 'Scripps', class_year: '2027', major: ['psych', 'arts'], involvement: ['arts'], dining: 'malott' }
  };
  var STEPS = ['partners', 'rules', 'A', 'B', 'done'];
  var choices = { A: { returns: {} }, B: { returns: {} } };

  function go(step) {
    A.show(step);
    A.setProgress(STEPS.indexOf(step) / (STEPS.length - 1));
    if (step === 'done') drawSummary();
  }
  function amountOptions(max) { var o = []; for (var i = 0; i <= max; i++) o.push({ id: String(i), label: '$' + i }); return o; }

  function drawPartnerStep(key) {
    var c = choices[key];
    var other = key === 'A' ? 'B' : 'A';
    var panel = document.getElementById('panel-' + key);
    panel.innerHTML =
      '<span class="section-tag public">Partner ' + key + '</span>' +
      '<h1>Your choices for Partner ' + key + '</h1>' +
      '<div id="small-card-' + key + '" style="margin-bottom:16px"></div>' +
      '<h2>As the sender: how much do you send?</h2>' +
      '<fieldset><legend class="sr-only">Amount to send</legend><div class="tiles cols-6" id="sent-' + key + '"></div><div class="error" data-error-for="sent"></div></fieldset>' +
      '<div class="money-split"><div><small>You keep</small><b id="keep-' + key + '">–</b></div><div><small>Partner ' + key + ' gets</small><b id="get-' + key + '">–</b></div></div>' +
      '<fieldset id="expect-wrap-' + key + '" hidden><legend>How much do you think Partner ' + key + ' will send back?</legend><div class="tiles cols-6" id="expect-' + key + '"></div><div class="error" data-error-for="expected_back"></div></fieldset>' +
      '<h2 style="margin-top:20px">As the receiver: how much would you send back?</h2>' +
      '<table class="rtable"><thead><tr><th scope="col">If they send</th><th scope="col">You get</th><th scope="col">You send back</th><th scope="col">You keep</th></tr></thead><tbody id="rt-' + key + '"></tbody></table>' +
      '<div class="notice bad" id="sum-' + key + '" role="alert"></div>' +
      '<div class="btn-row"><button class="btn secondary back" type="button" id="back-' + key + '" aria-label="Back">←</button>' +
      '<button class="btn" type="button" id="next-' + key + '">' + (key === 'A' ? 'Next: Partner B' : 'Finish test') + '</button></div>';
    A.drawCard(document.getElementById('small-card-' + key), PARTNERS[key]);
    A.choices(document.getElementById('sent-' + key), {
      name: 'sent-' + key, options: amountOptions(OW.ENDOWMENT), value: c.sent === undefined ? '' : String(c.sent),
      onChange: function (v) {
        c.sent = Number(v);
        if (c.expected !== undefined && c.expected > OW.MULTIPLIER * c.sent) c.expected = undefined;
        document.getElementById('keep-' + key).textContent = '$' + (OW.ENDOWMENT - c.sent);
        document.getElementById('get-' + key).textContent = '$' + (OW.MULTIPLIER * c.sent);
        drawExpect();
      }
    });
    function drawExpect() {
      var wrap = document.getElementById('expect-wrap-' + key);
      wrap.hidden = !(c.sent > 0);
      if (!(c.sent > 0)) return;
      A.choices(document.getElementById('expect-' + key), {
        name: 'expect-' + key, options: amountOptions(OW.MULTIPLIER * c.sent),
        value: c.expected === undefined ? '' : String(c.expected),
        onChange: function (v) { c.expected = Number(v); }
      });
    }
    var body = document.getElementById('rt-' + key);
    for (var s = 1; s <= OW.ENDOWMENT; s++) (function (s) {
      var got = OW.MULTIPLIER * s;
      var sel = A.el('select', { id: 'ret-' + key + '-' + s, 'aria-label': 'If Partner ' + key + ' sends $' + s + ', how much do you send back?' });
      sel.appendChild(A.el('option', { value: '', text: 'Choose' }));
      for (var r = 0; r <= got; r++) sel.appendChild(A.el('option', { value: String(r), text: '$' + r }));
      var keep = A.el('td', { class: 'keep', text: '–' });
      sel.addEventListener('change', function () { c.returns[s] = sel.value === '' ? undefined : Number(sel.value); keep.textContent = sel.value === '' ? '–' : '$' + (got - Number(sel.value)); });
      body.appendChild(A.el('tr', { id: 'row-' + key + '-' + s }, [A.el('td', { class: 'amt', text: '$' + s }), A.el('td', { class: 'amt', text: '$' + got }), A.el('td', {}, [sel]), keep]));
    })(s);
    document.getElementById('back-' + key).addEventListener('click', function () { go(key === 'A' ? 'rules' : 'A'); });
    document.getElementById('next-' + key).addEventListener('click', function () {
      var errs = {};
      if (!OW.isInt(c.sent, 0, OW.ENDOWMENT)) errs.sent = 'Pick how much to send.';
      else if (c.sent > 0 && !OW.isInt(c.expected, 0, OW.MULTIPLIER * c.sent)) errs.expected_back = 'Pick how much you think they\'ll send back.';
      var missing = 0;
      for (var s2 = 1; s2 <= OW.ENDOWMENT; s2++) {
        var bad = !OW.isInt(c.returns[s2], 0, OW.MULTIPLIER * s2);
        document.getElementById('row-' + key + '-' + s2).classList.toggle('has-error', bad);
        if (bad) missing++;
      }
      A.showErrors(panel, errs);
      document.getElementById('sum-' + key).textContent = missing ? 'Please choose an amount for every row.' : '';
      if (!Object.keys(errs).length && !missing) go(key === 'A' ? 'B' : 'done');
    });
  }

  function drawSummary() {
    var t = document.getElementById('summary');
    var row = function (label, a, b) { return '<tr><th scope="row">' + label + '</th><td>' + a + '</td><td>' + b + '</td></tr>'; };
    var col = function (k) { return OW.label(OW.COLLEGES, PARTNERS[k].college); };
    var html = '<tr><th></th><th>Partner A (' + col('A') + ')</th><th>Partner B (' + col('B') + ')</th></tr>';
    html += row('You sent', '$' + choices.A.sent, '$' + choices.B.sent);
    html += row('You expected back', choices.A.sent > 0 ? '$' + choices.A.expected : '–', choices.B.sent > 0 ? '$' + choices.B.expected : '–');
    for (var s = 1; s <= OW.ENDOWMENT; s++) html += row('If they send $' + s + ', you return', '$' + choices.A.returns[s], '$' + choices.B.returns[s]);
    t.innerHTML = html;
  }

  A.fillConstants();
  A.drawCard(document.getElementById('card-A'), PARTNERS.A);
  A.drawCard(document.getElementById('card-B'), PARTNERS.B);
  drawPartnerStep('A');
  drawPartnerStep('B');
  Array.prototype.forEach.call(document.querySelectorAll('[data-go]'), function (b) {
    b.addEventListener('click', function () { go(b.getAttribute('data-go')); });
  });
  document.getElementById('restart').addEventListener('click', function () { window.location.reload(); });
  go('partners');
})();
