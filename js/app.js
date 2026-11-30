/* Shared browser helpers: talking to the collector, saving progress, drawing choices and cards. */
(function () {
  'use strict';
  var CONFIG = window.OW_CONFIG || {};

  // ---------- Talking to Google Apps Script ----------
  // We POST a hidden form into a hidden iframe. Apps Script answers with
  // window.top.postMessage(result, "https://hpatel023.github.io"). We accept the
  // answer only from Google's script domains and only with our random nonce.
  function allowedOrigin(origin) {
    if (origin === 'https://script.google.com') return true;
    // Apps Script pages are served from e.g. https://n-abc123xyz-0lu-script.googleusercontent.com
    if (/^https:\/\/[a-z0-9-]+[-.]script\.googleusercontent\.com$/.test(origin)) return true;
    if (CONFIG.DEV && origin === window.location.origin) return true; // local demo server only
    return false;
  }

  function randomId(len) {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    var out = '';
    var buf = new Uint32Array(len || 32);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    for (var i = 0; i < buf.length; i++) out += chars[buf[i] % chars.length];
    return out;
  }

  function callOnce(action, body, timeoutMs) {
    return new Promise(function (resolve, reject) {
      if (!CONFIG.EXEC_URL) { reject({ error: 'not_configured' }); return; }
      var nonce = randomId(32);
      var name = 'ow_frame_' + nonce;
      var iframe = document.createElement('iframe');
      iframe.name = name; iframe.title = 'hidden'; iframe.tabIndex = -1;
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.cssText = 'position:absolute;width:1px;height:1px;border:0;left:-9999px;top:0;';
      var form = document.createElement('form');
      form.method = 'POST'; form.action = CONFIG.EXEC_URL; form.target = name;
      form.style.display = 'none';
      var payload = Object.assign({ action: action }, body || {});
      [['payload', JSON.stringify(payload)], ['nonce', nonce]].forEach(function (kv) {
        var input = document.createElement('input');
        input.type = 'hidden'; input.name = kv[0]; input.value = kv[1];
        form.appendChild(input);
      });
      var finished = false;
      function cleanup() {
        finished = true;
        window.removeEventListener('message', onMessage);
        clearTimeout(timer);
        setTimeout(function () { iframe.remove(); form.remove(); }, 0);
      }
      function onMessage(ev) {
        if (finished || !allowedOrigin(ev.origin)) return;
        var d = ev.data;
        if (!d || typeof d !== 'object' || d.nonce !== nonce) return;
        cleanup();
        resolve(d);
      }
      window.addEventListener('message', onMessage);
      var timer = setTimeout(function () { if (!finished) { cleanup(); reject({ error: 'timeout' }); } }, timeoutMs || 30000);
      document.body.appendChild(iframe);
      document.body.appendChild(form);
      form.submit();
    });
  }

  /** Main method: a direct request (no hidden frame, no cookies). Google answers with plain JSON
   *  and allows any website to read it. If this fails (old browser, blocked), we use the frame method. */
  var directWorks = true;
  function callDirect(action, body, timeoutMs) {
    if (!CONFIG.EXEC_URL) return Promise.reject({ error: 'not_configured' });
    var payload = Object.assign({ action: action }, body || {});
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs || 25000);
    return fetch(CONFIG.EXEC_URL, {
      method: 'POST', body: JSON.stringify(payload), credentials: 'omit', redirect: 'follow', cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { return r.json(); }).then(function (d) {
      clearTimeout(timer);
      if (!d || typeof d !== 'object' || typeof d.ok !== 'boolean') throw new Error('bad reply');
      return d;
    }, function (err) {
      clearTimeout(timer);
      throw (err && err.name === 'AbortError') ? { error: 'timeout' } : err;
    });
  }
  function callAny(action, body) {
    if (!window.fetch || !directWorks) return callOnce(action, body);
    return callDirect(action, body).catch(function (err) {
      if (err && err.error === 'timeout') throw err;      // reached Google but slow: let the retry handle it
      if (err && err.error === 'not_configured') throw err;
      directWorks = false;                                  // blocked or unsupported: use the frame method from now on
      return callOnce(action, body);
    });
  }

  /** Calls the collector. Retries automatically when it is busy or the connection drops.
   *  Retrying is always safe: every submission carries a submission_id, so it is never saved twice. */
  function call(action, body) {
    var attempt = 0;
    var slow = setTimeout(function () { document.documentElement.classList.add('ow-slow'); }, 8000);
    function done(x) { clearTimeout(slow); document.documentElement.classList.remove('ow-slow'); return x; }
    function go() {
      attempt++;
      return callAny(action, body).then(function (res) {
        if (res && res.error === 'busy' && attempt < 6) return wait(800 * attempt + Math.random() * 600).then(go);
        return res;
      }, function (err) {
        if (err && err.error === 'timeout' && attempt < 2) return go();
        throw err;
      });
    }
    return go().then(done, function (err) { done(); throw err; });
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // ---------- Saving progress ----------
  function load(key) {
    try { return JSON.parse(window.localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }
  function save(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode: keep going */ }
  }

  // ---------- Drawing ----------
  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else if (k === 'class') e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }

  /**
   * Fills a .tiles container with radio or checkbox tiles.
   * opts: {name, options:[{id,label,emoji}], multi, value, exclusive (id that clears others), onChange, emoji}
   */
  function choices(container, opts) {
    container.innerHTML = '';
    var type = opts.multi ? 'checkbox' : 'radio';
    var inputs = [];
    opts.options.forEach(function (o) {
      var input = el('input', { type: type, name: opts.name, value: o.id });
      var selected = opts.multi ? (opts.value || []).indexOf(o.id) !== -1 : String(opts.value) === String(o.id);
      input.checked = selected;
      var span = el('span');
      if (o.emoji) span.appendChild(el('span', { class: 'emoji', 'aria-hidden': 'true', text: o.emoji }));
      span.appendChild(el('span', { text: o.label }));
      var lab = el('label', { class: 'tile' + (o.emoji ? ' emoji-tile' : '') }, [input, span]);
      container.appendChild(lab);
      inputs.push(input);
      input.addEventListener('change', function () {
        if (opts.multi && opts.exclusive) {
          if (o.id === opts.exclusive && input.checked) inputs.forEach(function (i) { if (i !== input) i.checked = false; });
          else if (input.checked) inputs.forEach(function (i) { if (i.value === opts.exclusive) i.checked = false; });
        }
        var val = opts.multi
          ? inputs.filter(function (i) { return i.checked; }).map(function (i) { return i.value; })
          : input.value;
        if (opts.onChange) opts.onChange(val);
      });
    });
    return inputs;
  }

  /** Draws a profile card. card = {animal, college, saturday, chronotype, season} (some may be missing). */
  function drawCard(container, card) {
    var OW = window.OW;
    var lines = OW.cardLines(card || {});
    var blank = function (v, fallback) { return v ? el('dd', { text: v }) : el('dd', { class: 'empty', text: fallback }); };
    container.innerHTML = '';
    var top = el('div', { class: 'pc-top' }, [
      el('div', { class: 'pc-emoji', 'aria-hidden': 'true', text: card && card.animal ? lines.emoji : '❔' }),
      el('div', {}, [
        el('div', { class: 'pc-name', text: card && card.animal ? 'The ' + lines.animal : 'Pick an animal' }),
        el('div', { class: 'pc-college', text: lines.college || 'College?' })
      ])
    ]);
    var dl = el('dl');
    lines.facts.forEach(function (f) { dl.appendChild(el('dt', { text: f.label })); dl.appendChild(blank(f.value, 'Not picked yet')); });
    var root = el('div', { class: 'pcard', role: 'img',
      'aria-label': 'Profile card: ' + (lines.animal || 'no animal') + ', ' + (lines.college || 'no college') + ', ' +
        lines.facts.map(function (f) { return f.label + ' ' + (f.value || 'not picked'); }).join(', ') }, [top, dl]);
    container.appendChild(root);
  }

  /** Shows one step (a <section data-step>) and hides the rest. */
  function show(step) {
    var sections = document.querySelectorAll('section[data-step]');
    for (var i = 0; i < sections.length; i++) sections[i].hidden = sections[i].getAttribute('data-step') !== step;
    var cur = document.querySelector('section[data-step="' + step + '"]');
    window.scrollTo(0, 0);
    if (cur) {
      var h = cur.querySelector('h1, h2');
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    }
  }
  function setProgress(fraction) {
    var bar = document.querySelector('.progress > i');
    if (bar) bar.style.width = Math.round(fraction * 100) + '%';
  }
  function busy(button, on, text) {
    if (on) {
      button.dataset.label = button.textContent;
      button.disabled = true;
      button.innerHTML = '<span class="spinner" aria-hidden="true"></span> ' + (text || 'Saving…');
    } else {
      button.disabled = false;
      button.textContent = button.dataset.label || button.textContent;
    }
  }
  /** Puts error messages under fields. errors = {field: message}. */
  function showErrors(root, errors) {
    var els = root.querySelectorAll('[data-error-for]');
    for (var i = 0; i < els.length; i++) {
      var key = els[i].getAttribute('data-error-for');
      els[i].textContent = errors[key] || '';
      var wrap = els[i].closest('.field-wrap, fieldset');
      if (wrap) wrap.classList.toggle('has-error', !!errors[key]);
    }
    var first = root.querySelector('.has-error');
    if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function errorText(err) {
    if (err && err.error === 'not_configured') return 'The study website is not connected yet. Please try again later.';
    if (err && err.error === 'timeout') return 'We couldn\'t reach the server. Check your internet connection and tap the button again. Your answers are saved. If it keeps happening, turn off ad blockers for this page or try another browser.';
    if (err && err.message) return err.message;
    return 'Something went wrong. Please tap the button again. Your answers are saved.';
  }
  function money(n) { return '$' + n; }

  /** Fills wording that comes from the shared rules, so the numbers can never disagree. */
  function fillConstants() {
    var OW = window.OW;
    var set = function (sel, text) { var n = document.querySelectorAll(sel); for (var i = 0; i < n.length; i++) n[i].textContent = text; };
    set('.js-pay', OW.PAYMENT_SENTENCE);
    set('.js-people', String(OW.PEOPLE_TO_PAY));
    set('.js-pairs', String(OW.PAIRS_TO_PAY));
    set('.js-max', String(OW.MAX_PAIR_EARNINGS));
    set('.js-endow', String(OW.ENDOWMENT));
    var links = document.querySelectorAll('a.js-contact');
    for (var j = 0; j < links.length; j++) { links[j].textContent = OW.CONTACT_EMAIL; links[j].href = 'mailto:' + OW.CONTACT_EMAIL; }
  }

  window.OWApp = {
    CONFIG: CONFIG, call: call, randomId: randomId, load: load, save: save, el: el, choices: choices,
    drawCard: drawCard, show: show, setProgress: setProgress, busy: busy, showErrors: showErrors,
    errorText: errorText, money: money, allowedOrigin: allowedOrigin, fillConstants: fillConstants
  };
})();
