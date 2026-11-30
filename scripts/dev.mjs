// Local demo: node scripts/dev.mjs   then open http://localhost:8080
// Runs the real Code.gs against a FAKE Google Sheet and a FAKE outbox.
// Nothing is saved to Google and no email is ever really sent.
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCode } from './build.mjs';
import { createGas } from './gas-fakes.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 8080);
const ORIGIN = 'http://localhost:' + PORT;
let g;
function freshWorld() {
  g = createGas(buildCode(), { quota: 100, ownerEmail: 'you@your-google-account.com' });
  g.env.props.ALLOWED_ORIGIN = ORIGIN;
  g.env.props.SITE_URL = ORIGIN + '/';
  g.ctx.setup();
}
freshWorld();

const ADMIN_FUNCS = ['closeSignups', 'makePairs', 'previewRound2Emails', 'sendTestEmail', 'openRound2', 'sendRound2Emails',
  'sendReminder', 'closeRound2', 'makeSummary', 'exportForAnalysis', 'makePayouts', 'sendResults', 'sendThankYou',
  'addFakeSignupsForTesting', 'resetForLaunch'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };

function body(req) {
  return new Promise((res) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => res(b)); });
}
function send(res, code, type, text) { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(text); }

// ---- demo helpers: random people and random Round 2 answers ----
const pick = (a) => a[Math.floor(Math.random() * a.length)];
let n = 0;
function rid() { return 'D' + Math.random().toString(36).slice(2).padEnd(12, 'x') + 'demo' + (++n); }
function addDemoPeople(count) {
  const OW = g.ctx.OW;
  const doms = { CMC: 'cmc.edu', Pomona: 'pomona.edu', Pitzer: 'pitzer.edu', Scripps: 'scrippscollege.edu' };
  let ok = 0;
  for (let i = 0; i < count; i++) {
    const c = pick(OW.ids(OW.COLLEGES));
    const r = g.post('signup', { data: {
      profile: { animal: pick(OW.ids(OW.ANIMALS)), college: c, class_year: pick(OW.ids(OW.CLASS_YEARS)), dining: pick(OW.ids(OW.DINING)), major: [pick(OW.ids(OW.MAJORS))], involvement: ['clubs'] },
      contact: { name: 'Demo ' + pick(['Alex', 'Sam', 'Jordan', 'Riley', 'Casey', 'Morgan']) + ' ' + pick(['Lee', 'Park', 'Garcia', 'Smith', 'Nguyen', 'Khan']), email: 'demo' + (++n) + '@' + doms[c], pay_method: 'Venmo', pay_handle: '@demo-person-' + n }, submission_id: rid() } });
    if (r.ok) ok++;
  }
  return 'Added ' + ok + ' demo sign-ups.';
}
function demoPlayAll() {
  let ok = 0;
  for (const r of g.tab('MailingList')) {
    if (r.finished === true || Math.random() < 0.15) continue;
    const sent = Math.floor(Math.random() * 6);
    const returns = {}; for (let s = 1; s <= 5; s++) returns[s] = Math.floor(Math.random() * (2 * s + 1));
    const res = g.post('play', { token: String(r.token), data: { sent, expected_back: sent ? Math.floor(Math.random() * (2 * sent + 1)) : null, returns,
      obligation: 1 + Math.floor(Math.random() * 7), comprehension: { a: { first: '4', tries: 1 }, b: { first: '3', tries: 1 }, c: { first: 'yes_if_picked', tries: 1 } },
      survey: { identify: 1 + Math.floor(Math.random() * 7), interact: pick(['never', 'rarely', 'monthly', 'weekly', 'daily']) }, pay_confirm: { same: true }, submission_id: rid() } });
    if (res.ok) ok++;
  }
  return ok + ' demo people finished Round 2 (about 15% were left unfinished on purpose).';
}

const ADMIN_PAGE = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Demo control panel</title><link rel="stylesheet" href="/css/style.css"><style>
.wrap{max-width:1100px}.fns{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}.fns .btn{min-height:44px;font-size:15px}
table.sheet{border-collapse:collapse;font-size:12px;background:#fff;display:block;overflow:auto;max-height:340px}table.sheet td,table.sheet th{border:1px solid #ddd;padding:3px 6px;white-space:nowrap;max-width:320px;overflow:hidden;text-overflow:ellipsis}
table.sheet th{background:#f1ede6;position:sticky;top:0}.tabs button{margin:0 6px 6px 0;padding:6px 12px;border-radius:99px;border:1px solid #ccc;background:#fff;cursor:pointer}
.tabs button.on{background:var(--brand);color:#fff}.mail{background:#fff;border:1px solid #ddd;border-radius:12px;padding:10px 12px;margin-bottom:8px;white-space:pre-wrap;font-size:13px}
#log{white-space:pre-wrap;font-size:14px;background:#1f2430;color:#e8f3f4;padding:12px;border-radius:12px;min-height:60px}</style></head>
<body><div class="wrap wide"><h1>Demo control panel</h1>
<p class="notice warn"><b>This is a local demo.</b> It uses a pretend Google Sheet and a pretend outbox. Nothing here touches your real Sheet and no email is ever really sent.</p>
<div class="panel"><h2>Stage: <span id="stage"></span></h2>
<p><a href="/" target="_blank">Open the Round 1 sign-up page ↗</a></p>
<h3>Run a function (same as clicking Run in the Apps Script editor)</h3><div class="fns" id="fns"></div>
<h3>Script properties</h3><div class="fns">
<button class="btn secondary" onclick="prop('SEND_EMAILS_CONFIRMED','yes')">Set SEND_EMAILS_CONFIRMED = yes</button>
<button class="btn secondary" onclick="prop('RESET_CONFIRMED','yes')">Set RESET_CONFIRMED = yes</button></div>
<h3>Demo helpers (only in this demo)</h3><div class="fns">
<button class="btn secondary" onclick="run('demo:add20')">Add 20 random sign-ups</button>
<button class="btn secondary" onclick="run('demo:playall')">Make most people finish Round 2</button>
<button class="btn secondary" onclick="run('demo:wipe')">Start the demo over</button></div>
<h3>Log</h3><div id="log">Ready.</div></div>
<div class="panel"><h2>Pretend Google Sheet</h2><div class="tabs" id="tabs"></div><div id="sheet"></div></div>
<div class="panel"><h2>Pretend outbox <span class="muted small">(emails that WOULD have been sent)</span></h2><div id="outbox"></div></div>
</div><script>
var FNS=${JSON.stringify(ADMIN_FUNCS)};var cur='Participants';
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function linkify(s){return esc(s).replace(/(http:\\/\\/localhost:\\d+\\/play\\.html\\?t=T[0-9a-f]{64})/g,'<a href="$1" target="_blank">$1</a>')}
FNS.forEach(function(f){var b=document.createElement('button');b.className='btn';b.textContent=f+'()';b.onclick=function(){run(f)};document.getElementById('fns').appendChild(b)});
function run(f){fetch('/admin/run',{method:'POST',body:JSON.stringify({fn:f})}).then(r=>r.json()).then(function(r){document.getElementById('log').textContent=f+':\\n'+r.message;refresh()})}
function prop(k,v){fetch('/admin/prop',{method:'POST',body:JSON.stringify({k:k,v:v})}).then(r=>r.json()).then(function(r){document.getElementById('log').textContent=r.message;refresh()})}
function refresh(){fetch('/admin/state').then(r=>r.json()).then(function(s){
document.getElementById('stage').textContent=s.stage+'   ·   properties: '+JSON.stringify(s.props);
var t=document.getElementById('tabs');t.innerHTML='';if(s.tabs.indexOf(cur)<0)cur=s.tabs[0];
s.tabs.forEach(function(n){var b=document.createElement('button');b.textContent=n+' ('+Math.max(0,s.sheets[n].length-1)+')';if(n===cur)b.className='on';b.onclick=function(){cur=n;refresh()};t.appendChild(b)});
var rows=s.sheets[cur]||[];document.getElementById('sheet').innerHTML='<table class="sheet">'+rows.map(function(r,i){return'<tr>'+r.map(function(c){return(i?'<td>':'<th>')+linkify(c)+(i?'</td>':'</th>')}).join('')+'</tr>'}).join('')+'</table>';
document.getElementById('outbox').innerHTML=s.outbox.length?s.outbox.slice().reverse().map(function(m){return'<div class="mail"><b>To:</b> '+esc(m.to)+'\\n<b>Subject:</b> '+esc(m.subject)+'\\n\\n'+linkify(m.body)+'</div>'}).join(''):'<p class="muted">No emails yet.</p>'})}
refresh();</script></body></html>`;

function cellText(v) {
  if (v && typeof v === 'object' && v.FORMULA) return '⚠ FORMULA ' + v.FORMULA;
  if (Object.prototype.toString.call(v) === '[object Date]') return v.toISOString().replace('T', ' ').slice(0, 19);
  return String(v);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, ORIGIN);
  try {
    if (url.pathname === '/config.js') {
      return send(res, 200, TYPES['.js'], "window.OW_CONFIG = { EXEC_URL: '" + ORIGIN + "/exec', DEV: true };");
    }
    if (url.pathname === '/exec' && req.method === 'POST') {
      const raw = await body(req);
      if (/^text\/plain/.test(req.headers['content-type'] || '')) {
        if (process.env.OW_DEV_LEGACY) return send(res, 200, TYPES['.html'], '<p>old server</p>');
        const out = g.ctx.doPost({ parameter: {}, postData: { type: req.headers['content-type'], contents: raw } });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
        return res.end(out.getContent());
      }
      const params = Object.fromEntries(new URLSearchParams(raw));
      const out = g.ctx.doPost({ parameter: params });
      return send(res, 200, TYPES['.html'], out.getContent());
    }
    if (url.pathname === '/admin') return send(res, 200, TYPES['.html'], ADMIN_PAGE);
    if (url.pathname === '/admin/state') {
      const sheets = {};
      for (const s of g.env.book.getSheets()) sheets[s.getName()] = s.rows.map((r) => r.map(cellText));
      return send(res, 200, 'application/json', JSON.stringify({ stage: g.env.props.STAGE, props: g.env.props, tabs: Object.keys(sheets), sheets,
        outbox: g.env.outbox }));
    }
    if (url.pathname === '/admin/prop' && req.method === 'POST') {
      const { k, v } = JSON.parse(await body(req));
      g.env.props[k] = v;
      return send(res, 200, 'application/json', JSON.stringify({ message: 'Set ' + k + ' = ' + v }));
    }
    if (url.pathname === '/admin/run' && req.method === 'POST') {
      const { fn } = JSON.parse(await body(req));
      let message;
      try {
        if (fn === 'demo:add20') message = addDemoPeople(20);
        else if (fn === 'demo:playall') message = demoPlayAll();
        else if (fn === 'demo:wipe') { freshWorld(); message = 'Demo started over (fresh pretend Sheet, empty outbox).'; }
        else if (fn === 'sendTestEmail') message = g.ctx.sendTestEmail('you@your-school.edu');
        else if (ADMIN_FUNCS.includes(fn)) message = String(g.ctx[fn]());
        else message = 'Unknown function.';
      } catch (e) { message = 'ERROR: ' + e.message; g.env.lockHeld = false; }
      return send(res, 200, 'application/json', JSON.stringify({ message }));
    }
    // static files
    let p = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    if (p === '' || p.endsWith('/') || p.endsWith('\\')) p = join(p, 'index.html');
    const file = join(root, p);
    if (!file.startsWith(root) || /(^|[\\/])(\.|node_modules|tests|scripts)/.test(p) || !existsSync(file) || !statSync(file).isFile()) return send(res, 404, 'text/plain', 'Not found');
    return send(res, 200, TYPES[extname(file)] || 'application/octet-stream', readFileSync(file));
  } catch (e) {
    console.error(e);
    return send(res, 500, 'text/plain', 'Server error: ' + e.message);
  }
});
server.listen(PORT, () => {
  console.log('\n  Demo running (pretend Sheet, pretend email; nothing real is touched).');
  console.log('  Round 1 sign-up page:  ' + ORIGIN + '/');
  console.log('  Control panel:         ' + ORIGIN + '/admin\n');
});
