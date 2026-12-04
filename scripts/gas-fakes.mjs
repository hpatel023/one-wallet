// Fake Google Apps Script services, so Code.gs can run in Node for tests and the local demo.
// Nothing here talks to Google or sends real email.
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';

/** Mimics how Google Sheets stores a value typed into a cell. */
function sheetValue(v, env) {
  if (v === null || v === undefined) return '';
  if (typeof v !== 'string') return v;
  if (v.startsWith("'")) return v.slice(1);                 // apostrophe = plain text
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);            // looks like a number → number
  if (/^(true|false)$/i.test(v)) return v.toUpperCase() === 'TRUE';
  if (/^[=+\-@]/.test(v)) { env.injections.push(v); return { FORMULA: v }; } // would run as a formula!
  return v;
}

class FakeRange {
  constructor(sheet, r, c, nr, nc) { Object.assign(this, { sheet, r, c, nr, nc }); }
  getValues() {
    const out = [];
    for (let i = 0; i < this.nr; i++) {
      const row = this.sheet.rows[this.r - 1 + i] || [];
      const vals = [];
      for (let j = 0; j < this.nc; j++) { const v = row[this.c - 1 + j]; vals.push(v === undefined ? '' : v); }
      out.push(vals);
    }
    return out;
  }
  getValue() { return this.getValues()[0][0]; }
  setValues(grid) {
    this.sheet.env.assertLock('setValues on ' + this.sheet.name);
    if (grid.length !== this.nr || grid.some((r) => r.length !== this.nc)) throw new Error('setValues size mismatch');
    for (let i = 0; i < this.nr; i++) {
      const idx = this.r - 1 + i;
      while (this.sheet.rows.length <= idx) this.sheet.rows.push([]);
      for (let j = 0; j < this.nc; j++) this.sheet.rows[idx][this.c - 1 + j] = sheetValue(grid[i][j], this.sheet.env);
    }
    return this;
  }
  setValue(v) { return this.setValues([[v]]); }
}

class FakeSheet {
  constructor(name, env) { this.name = name; this.env = env; this.rows = []; this.frozen = 0; }
  getName() { return this.name; }
  setName(n) { this.env.assertLock('setName'); this.name = n; return this; }
  appendRow(arr) { this.env.assertLock('appendRow on ' + this.name); this.rows.push(arr.map((v) => sheetValue(v, this.env))); return this; }
  getLastRow() { return this.rows.length; }
  getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }
  getDataRange() { return new FakeRange(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
  getRange(r, c, nr = 1, nc = 1) { return new FakeRange(this, r, c, nr, nc); }
  setFrozenRows(n) { this.frozen = n; return this; }
  deleteRow(r) { this.env.assertLock('deleteRow on ' + this.name); this.rows.splice(r - 1, 1); return this; }
}

class FakeSpreadsheet {
  constructor(env) { this.env = env; this.sheets = [new FakeSheet('Sheet1', env)]; }
  getUrl() { return 'https://docs.google.com/spreadsheets/d/' + (this.id || 'bound') + '/edit'; }
  getSheetByName(n) { return this.sheets.find((s) => s.name === n) || null; }
  getSheets() { return this.sheets.slice(); }
  insertSheet(n) {
    this.env.assertLock('insertSheet ' + n);
    if (this.getSheetByName(n)) throw new Error('A sheet with the name "' + n + '" already exists.');
    const s = new FakeSheet(n, this.env); this.sheets.push(s); return s;
  }
  deleteSheet(s) {
    this.env.assertLock('deleteSheet');
    if (this.sheets.length === 1) throw new Error("You can't remove all the sheets in a document.");
    this.sheets = this.sheets.filter((x) => x !== s);
  }
}

/**
 * Creates a fresh fake Google world and loads Code.gs into it.
 * opts: { quota: daily email quota (default 100), ownerEmail }
 */
export function createGas(code, opts = {}) {
  const env = {
    lockHeld: false, lockBusy: false, lockCount: 0, injections: [], logs: [], outbox: [],
    quota: opts.quota ?? 100, props: {}, ownerEmail: opts.ownerEmail || 'owner@gmail.com', failAddresses: new Set(),
    assertLock(what) { if (!this.lockHeld) throw new Error('WRITE WITHOUT LOCK: ' + what); },
    newDay(q) { this.quota = q ?? (opts.quota ?? 100); }
  };
  env.book = new FakeSpreadsheet(env);

  // opts.standalone: script is not attached to a Sheet, so setup() must create one.
  env.books = {};
  const SpreadsheetApp = {
    getActiveSpreadsheet: () => (opts.standalone ? null : env.book),
    create(name) {
      const b = new FakeSpreadsheet(env); b.name = name; b.id = 'sheet' + randomUUID().slice(0, 8);
      b.getId = () => b.id; b.getUrl = () => 'https://docs.google.com/spreadsheets/d/' + b.id + '/edit';
      env.books[b.id] = b; env.book = b; env.created = (env.created || 0) + 1; return b;
    },
    openById(id) { if (!env.books[id]) throw new Error('No sheet ' + id); return env.books[id]; },
    flush() {}
  };
  const LockService = {
    getScriptLock: () => ({
      tryLock() {
        if (env.lockHeld) throw new Error('NESTED LOCK');
        if (env.lockBusy) return false;
        env.lockHeld = true; env.lockCount++; return true;
      },
      waitLock(ms) { if (!this.tryLock(ms)) throw new Error('Lock timeout'); },
      releaseLock() { env.lockHeld = false; },
      hasLock() { return env.lockHeld; }
    })
  };
  const MailApp = {
    getRemainingDailyQuota: () => env.quota,
    sendEmail(a, b, c) {
      const msg = typeof a === 'object' ? a : { to: a, subject: b, body: c };
      if (env.quota < 1) throw new Error('Service invoked too many times for one day: email.');
      if (env.failAddresses.has(msg.to)) throw new Error('Invalid email: ' + msg.to);
      env.quota--;
      env.outbox.push({ ...msg, at: new Date().toISOString() });
    }
  };
  const store = {
    getProperty: (k) => (k in env.props ? env.props[k] : null),
    setProperty: (k, v) => { env.props[k] = String(v); return store; },
    deleteProperty: (k) => { delete env.props[k]; return store; },
    getProperties: () => ({ ...env.props })
  };
  const PropertiesService = { getScriptProperties: () => store };
  // env.now (a Date) lets tests pretend it is a different day.
  const Utilities = {
    getUuid: () => randomUUID(), sleep() {},
    formatDate(date, tz, fmt) {
      if (fmt !== 'yyyy-MM-dd') throw new Error('fake formatDate only supports yyyy-MM-dd');
      const d = env.now || date;
      return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    }
  };
  const ContentService = {
    MimeType: { JSON: 'application/json', TEXT: 'text/plain' },
    createTextOutput(text) { return { content: text, mime: 'text/plain', getContent() { return this.content; }, setMimeType(m) { this.mime = m; return this; } }; }
  };
  const HtmlService = {
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL', DEFAULT: 'DEFAULT' },
    createHtmlOutput(html) {
      return { content: html, xframe: 'DEFAULT', getContent() { return this.content; }, setXFrameOptionsMode(m) { this.xframe = m; return this; } };
    }
  };
  const Session = { getEffectiveUser: () => ({ getEmail: () => env.ownerEmail }), getActiveUser: () => ({ getEmail: () => env.ownerEmail }) };
  const Logger = { log: (m) => { env.logs.push(String(m)); } };

  const ctx = vm.createContext({
    SpreadsheetApp, LockService, MailApp, PropertiesService, Utilities, HtmlService, ContentService, Session, Logger,
    console: { log: (...a) => env.logs.push(a.join(' ')), error: (...a) => env.logs.push(a.join(' ')) }
  });
  vm.runInContext(code, ctx, { filename: 'Code.gs' });

  /** Calls the web app the way the website's direct (fetch) request does. */
  function postDirect(action, body = {}) {
    const out = ctx.doPost({ parameter: {}, postData: { type: 'text/plain;charset=utf-8', contents: JSON.stringify({ action, ...body }) } });
    return { mime: out.mime, data: JSON.parse(out.getContent()) };
  }
  /** Calls the web app the same way the website does, and returns the decoded reply. */
  function post(action, body = {}, nonce = 'n' + randomUUID().replace(/-/g, '')) {
    const out = ctx.doPost({ parameter: { payload: JSON.stringify({ action, ...body }), nonce } });
    return decodeReply(out);
  }
  function decodeReply(out) {
    const html = out.getContent();
    const m = html.match(/postMessage\(([\s\S]*),("[^"]*")\);<\/script>/);
    if (!m) throw new Error('Unexpected reply: ' + html);
    const data = JSON.parse(m[1]);
    Object.defineProperty(data, '_origin', { value: JSON.parse(m[2]) });
    Object.defineProperty(data, '_xframe', { value: out.xframe });
    Object.defineProperty(data, '_html', { value: html });
    return data;
  }
  /** Reads a tab as objects (what the sheet actually holds). */
  function tab(name) {
    const s = env.book.getSheetByName(name);
    if (!s || !s.rows.length) return [];
    const [h, ...rows] = s.rows;
    return rows.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]])));
  }
  function raw(name) { const s = env.book.getSheetByName(name); return s ? s.rows : null; }
  return { ctx, env, post, postDirect, tab, raw, decodeReply };
}
