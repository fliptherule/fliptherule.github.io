/* PlayBox API on Cloudflare Workers.
   Env vars (set in the dashboard, never in the repo):
   MANTLE_KEY, SERVER_SECRET, MKEY_HUB, MKEY_CHESS, MKEY_DOMINO, MKEY_QUIZ (optional)
   IMPORTANT: SERVER_SECRET must be the SAME value as on Render, otherwise every
   existing player token stops verifying. Players would be re-minted silently,
   but keeping it identical avoids that churn. */

let booted = null;

function boot(env) {
  const g = globalThis;
  g.process = g.process || {};
  g.process.env = env || {};
  g.crypto = g.crypto || {};
  if (!g.crypto.subtle) throw new Error('WebCrypto missing');
  const mod = { handle: null };
  (function () {
/* PlayBox friends proxy — the only thing that holds the MantleDB key.
   Plain Node, no dependencies. Env: MANTLE_KEY, SERVER_SECRET, PORT. */
'use strict';


const PORT = process.env.PORT || 10000;
const MANTLE_KEY = process.env.MANTLE_KEY || '';
const SERVER_SECRET = process.env.SERVER_SECRET || '';
const NS = 'https://mantledb.sh/v2/playbox-friends/';
const ROOM_NS = { hub: 'playbox-hub', quiz: 'playbox-quiz', chess: 'playbox-chess', domino: 'playbox-domino' };
function roomUrl(ns) { return 'https://mantledb.sh/v2/' + (ROOM_NS[ns] || 'playbox-hub') + '/'; }
function roomKey(ns) { return process.env['MKEY_' + String(ns).toUpperCase()] || ''; }
async function roomReq(ns, path, method, body) {
  const code = String(path).replace(/^room-/, '');
  try {
    if (!method || method === 'GET') {
      const d = await roomGet(ns, code);
      return d ? { status: 200, json: d } : { status: 404, json: null };
    }
    if (method === 'POST') {
      await roomPut(ns, code, body);
      return { status: 200, json: { ok: true } };
    }
    if (method === 'DELETE') {
      await roomDel(ns, code);
      return { status: 200, json: { ok: true } };
    }
  } catch (e) {
    console.error('roomReq failed', ns, code, String(e && e.message || e));
    return { status: 502, json: { error: 'store-failed' } };
  }
  return { status: 404, json: null };
}
const ROOM_CODE = /^[A-Z0-9]{4,12}$/;
const TOKEN_TTL = 7 * 24 * 3600 * 1000;
const BUILD = '2027.01.01.267000';
const DUMMY_SALT = 'AAAAAAAAAAAAAAAAAAAAAA==';

if (!MANTLE_KEY || !SERVER_SECRET) {
  console.error('missing MANTLE_KEY or SERVER_SECRET');
  if (typeof process !== 'undefined' && typeof process.exit === 'function') process.exit(1);
}

/* ---------- D1 storage: لاعبين + صناديق + غرف ----------
   (اتنقل من MantleDB لأن باقته المجانية سقفها ١٠٠ مدخل و١٠ آلاف طلب في الشهر) */
function db() { return env.PB_DB; }
async function q(text, params) {
  const st = db().prepare(text);
  const bound = (params && params.length) ? st.bind.apply(st, params) : st;
  const r = await bound.all();
  return (r && r.results) || [];
}

/* قراءة من التخزين القديم مرة واحدة بس لكل سجل — عشان ما نضيّعش لاعب موجود */
async function legacyGet(path) {
  if (!MANTLE_KEY) return null;
  try {
    const ctrl = new AbortController();
    const to = setTimeout(function () { ctrl.abort(); }, 2500);
    const r = await fetch(NS + path + '?t=' + Date.now(), { headers: { 'X-Mantle-Key': MANTLE_KEY }, signal: ctrl.signal });
    clearTimeout(to);
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}

async function mGet(path) {
  const code = path.indexOf('-') > 0 ? path.slice(path.indexOf('-') + 1) : path;
  const kind = path.slice(0, path.indexOf('-'));
  if (kind === 'player') {
    const rows = await q('SELECT data FROM players WHERE code=?', [code]);
    if (rows.length) { try { return JSON.parse(rows[0].data); } catch (e) { return null; } }
    const old = await legacyGet(path);
    if (old) { try { await putPlayer(old); } catch (e) {} return old; }
    return null;
  }
  if (kind === 'inbox') {
    const rows = await q('SELECT data FROM inboxes WHERE code=?', [code]);
    if (rows.length) { try { return JSON.parse(rows[0].data); } catch (e) { return null; } }
    const old = await legacyGet(path);
    if (old) { try { await putInbox(code, old.items || []); } catch (e) {} return old; }
    return null;
  }
  return null;
}

async function mPut(path, obj) {
  const kind = path.slice(0, path.indexOf('-'));
  const code = path.slice(path.indexOf('-') + 1);
  if (kind === 'player') {
    await q('INSERT INTO players(code,data,updated) VALUES(?,?,?) ON CONFLICT(code) DO UPDATE SET data=excluded.data, updated=excluded.updated',
      [code, JSON.stringify(obj), obj.updated || Date.now()]);
    return true;
  }
  if (kind === 'inbox') {
    await q('INSERT INTO inboxes(code,data,updated) VALUES(?,?,?) ON CONFLICT(code) DO UPDATE SET data=excluded.data, updated=excluded.updated',
      [code, JSON.stringify(obj), Date.now()]);
    return true;
  }
  return true;
}

async function roomGet(ns, code) {
  const rows = await q('SELECT data FROM rooms WHERE ns=? AND code=?', [ns, code]);
  if (!rows.length) return null;
  try { return JSON.parse(rows[0].data); } catch (e) { return null; }
}
async function roomPut(ns, code, doc) {
  await q('INSERT INTO rooms(ns,code,data,updated) VALUES(?,?,?,?) ON CONFLICT(ns,code) DO UPDATE SET data=excluded.data, updated=excluded.updated',
    [ns, code, JSON.stringify(doc), Date.now()]);
  return true;
}
async function roomDel(ns, code) {
  await q('DELETE FROM rooms WHERE ns=? AND code=?', [ns, code]);
  return true;
}

/* ---------- tokens: a signed session per player code ---------- */
async function hmac(code, exp) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(SERVER_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(code + '|' + exp));
  let bin = '';
  const bytes = new Uint8Array(sig);
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64url(str) {
  return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64url(str) {
  const pad = str + '='.repeat((4 - str.length % 4) % 4);
  return decodeURIComponent(escape(atob(pad.replace(/-/g, '+').replace(/_/g, '/'))));
}
async function sign(code, exp) { return await hmac(code, exp); }
/* التوكن فيه رقم إصدار (ep) — لما الإصدار يتغيّر كل توكنات اللاعب القديمة بتبطل فورًا */
async function makeToken(code, ep) {
  const exp = Date.now() + TOKEN_TTL;
  const e = Number(ep) || 0;
  return b64url(code) + '.' + e + '.' + exp + '.' + (await hmac(code + ':' + e, exp));
}
async function readToken(tok) {
  if (!tok || typeof tok !== 'string') return null;
  const parts = tok.split('.');
  if (parts.length !== 4) return null;
  let code = '';
  try { code = unb64url(parts[0]); } catch (e) { return null; }
  const ep = Number(parts[1]) || 0;
  const exp = Number(parts[2]);
  if (!code || !exp || Date.now() > exp) return null;
  const want = await hmac(code + ':' + ep, exp);
  if (want !== parts[3]) return null;
  return { code: code, ep: ep };
}

/* ---------- rate limit حقيقي في D1 (العداد في الذاكرة مش مشترك بين الـisolates) ---------- */
let matchSchema = null;
function ensureMatchSchema() {
  if (!matchSchema) {
    matchSchema = (async function () {
      await q('CREATE TABLE IF NOT EXISTS matches (code TEXT NOT NULL, mid TEXT NOT NULL, ts INTEGER NOT NULL, pts INTEGER NOT NULL DEFAULT 0, coins INTEGER NOT NULL DEFAULT 0, xp INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (code, mid))', []);
      /* عمودين جداد: اللعبة (عشان نعدّ الألعاب المختلفة على السيرفر) والفوز */
      try { await q('ALTER TABLE matches ADD COLUMN g TEXT', []); } catch (e) {}
      try { await q('ALTER TABLE matches ADD COLUMN w INTEGER NOT NULL DEFAULT 0', []); } catch (e) {}
      return true;
    })().catch(function (e) { matchSchema = null; throw e; });
  }
  return matchSchema;
}

let devSchema = null;
function ensureDevSchema() {
  if (!devSchema) {
    devSchema = q('CREATE TABLE IF NOT EXISTS devices (code TEXT NOT NULL, dev TEXT NOT NULL, created INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY (code, dev))', [])
      .catch(function (e) { devSchema = null; throw e; });
  }
  return devSchema;
}

let ticketSchema = null;
function ensureTicketSchema() {
  if (!ticketSchema) {
    ticketSchema = q('CREATE TABLE IF NOT EXISTS tickets (tid TEXT PRIMARY KEY, code TEXT NOT NULL, g TEXT NOT NULL, ts INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)', [])
      .catch(function (e) { ticketSchema = null; throw e; });
  }
  return ticketSchema;
}

let rateSchema = null;
function ensureRateSchema() {
  if (!rateSchema) {
    rateSchema = q('CREATE TABLE IF NOT EXISTS rl (k TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, ts INTEGER NOT NULL DEFAULT 0)', [])
      .catch(function (e) { rateSchema = null; throw e; });
  }
  return rateSchema;
}

/* حد الطلبات في D1: زيادة ذرّية واحدة لكل طلب (INSERT ... ON CONFLICT ... RETURNING) */
/* تثبيت زمن الرد: كل ردود «مش هتدخل من هنا» بتترد بعد نفس المدة بالظبط،
   عشان محدش يعرف من السرعة إن الكود موجود ولا لأ */
function padUntil(t0, ms) {
  const d = ms - (Date.now() - t0);
  return d > 0 ? new Promise(function (r) { setTimeout(r, d); }) : Promise.resolve();
}
/* نفس الشغل بالظبط في كل فروع «مش هتدخل من هنا»: نفس الاستعلامات —
   عشان الزمن ما يفرّقش بين كود موجود وكود مش موجود */
async function sessionProbe(code) {
  try { await ensureDevSchema(); await q('SELECT dev FROM devices WHERE code=?', [code]); } catch (e) {}
  try { await q('SELECT COUNT(*) AS n FROM matches WHERE code=?', [code]); } catch (e) {}
}
/* كود الدعوة صح ولا لأ — من غير ما نستهلكه */
async function inviteValid(inv) {
  const ic = clean(inv, 24).toUpperCase();
  if (!ic) return false;
  try {
    await ensureBetaSchema();
    const r = await q('SELECT code FROM invites WHERE code=? AND used_at IS NULL', [ic]);
    return !!(r && r.length);
  } catch (e) { return false; }
}

/* قراءة العدّاد من غير ما نزوّده — عشان القفل يتحسب على المحاولات الغلط بس */
async function rlPeek(key, windowMs) {
  try {
    await ensureRateSchema();
    const rows = await q('SELECT n, ts FROM rl WHERE k=?', [key]);
    if (!rows.length) return 0;
    const r = rows[0];
    if (Number(r.ts) <= Date.now() - windowMs) return 0;
    return Number(r.n) || 0;
  } catch (e) { return 0; }
}
async function rlReset(key) {
  try { await ensureRateSchema(); await q('DELETE FROM rl WHERE k=?', [key]); } catch (e) {}
}
async function rateDb(key, limit, windowMs) {
  const now = Date.now();
  try {
    await ensureRateSchema();
    const rows = await q(
      'INSERT INTO rl(k,n,ts) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET ' +
      'n = CASE WHEN rl.ts <= ? THEN 1 ELSE rl.n + 1 END, ' +
      'ts = CASE WHEN rl.ts <= ? THEN ? ELSE rl.ts END RETURNING n',
      [key, now, now - windowMs, now - windowMs, now]
    );
    const n = Number(rows && rows[0] && rows[0].n) || 1;
    return n <= limit;
  } catch (e) {
    console.error('rateDb failed', String((e && e.message) || e));
    /* لو التخزين واقع: الحد يفضل شغال في الذاكرة، مش مفتوح على البحري */
    return rate(key, limit, windowMs);
  }
}

/* ---------- tiny rate limiter ---------- */
const hits = new Map();
function rate(key, limit, windowMs) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter(function (t) { return now - t < windowMs; });
  if (arr.length >= limit) { hits.set(key, arr); return false; }
  arr.push(now);
  hits.set(key, arr);
  return true;
}

const clean = function (s, max) { return String(s == null ? '' : s).slice(0, max).trim(); };
/* اسم اللاعب: بدون HTML ولا محارف تحكم، وبطول محدود */
const cleanName = function (s, max) {
  return String(s == null ? '' : s)
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max || 14);
};
const num = function (v, lo, hi, dflt) {
  const n = Math.floor(Number(v));
  if (!isFinite(n)) return dflt;
  return Math.max(lo, Math.min(hi, n));
};
const CODE_RE = /^[A-Z0-9_-]{4,32}$/;

/* ---------- handlers ---------- */
async function getPlayer(code) { return mGet('player-' + code); }
async function putPlayer(p) {
  p.updated = Date.now();
  return mPut('player-' + p.code, p);
}
async function getInbox(code) {
  const d = await mGet('inbox-' + code);
  return (d && Array.isArray(d.items)) ? d : { to: code, items: [] };
}
async function putInbox(code, items) {
  return mPut('inbox-' + code, { to: code, items: items.slice(-40), updated: Date.now() });
}


/* ---------- الهوية العامة + PIN ---------- */
function randB64(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  let s2 = '';
  for (let i = 0; i < n; i++) s2 += String.fromCharCode(a[i]);
  return btoa(s2);
}
function randCode(n) {
  const AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  let s2 = '';
  for (let i = 0; i < n; i++) s2 += AB[a[i] % AB.length];
  return s2;
}
async function sha256hex(txt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(txt)));
  const u = new Uint8Array(b);
  let out = '';
  for (let i = 0; i < u.length; i++) out += ('0' + u[i].toString(16)).slice(-2);
  return out;
}
async function hashPin(pin, saltB64, iter, code, legacy) {
  const salt = Uint8Array.from(atob(saltB64), function (c) { return c.charCodeAt(0); });
  const secret = (typeof SERVER_SECRET === 'string' && SERVER_SECRET) ? SERVER_SECRET : 'playbox';
  /* legacy = الطريقة القديمة (من غير pepper) عشان الحسابات القديمة تقدر تدخل وتترقّى */
  const input = legacy ? String(pin) : (String(pin) + ':' + String(code || '') + ':' + secret);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(input), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' }, key, 256);
  const u = new Uint8Array(bits);
  let out = '';
  for (let i = 0; i < u.length; i++) out += String.fromCharCode(u[i]);
  return btoa(out);
}
function constEq(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function verifyPinRec(rec, pin, code) {
  if (!rec || !rec.salt || !rec.hash) return false;
  const iter = Number(rec.iter) || 50000;
  if (Number(rec.v) === 2) return constEq(await hashPin(pin, rec.salt, iter, code), rec.hash);
  /* سجلات قديمة: ممكن تكون بالطريقة اللي فيها pepper أو اللي من غيرها */
  const withPepper = await hashPin(pin, rec.salt, iter, code);
  if (constEq(withPepper, rec.hash)) return true;
  const old = await hashPin(pin, rec.salt, iter, code, true);
  return constEq(old, rec.hash);
}
async function upgradePin(rec, pin, code) {
  if (!rec || Number(rec.v) === 2) return null;
  const salt = randB64(16);
  return { salt: salt, hash: await hashPin(pin, salt, 50000, code), iter: 50000, v: 2 };
}

async function resolveCode(v) {
  const up = clean(v, 32).toUpperCase();
  if (!up) return '';
  try {
    const rows = await q("SELECT code FROM players WHERE json_extract(data,'$.handle')=?", [up]);
    if (rows.length) return rows[0].code;
  } catch (e) {}
  /* كود الدخول الخام مبقاش مقبول بين اللاعبين — بس كود اللاعب نفسه مسموح */
  return '';
}


/* الغرف بتتعامل بالمعرّف العام بره، وبالكود جوه */
async function handleOf(code) {
  const c = String(code || '').toUpperCase();
  if (!c) return '';
  try { const p = await getPlayer(c); if (p && p.handle) return p.handle; } catch (e) {}
  return c;
}
function nextSeatOf(d) {
  if (Array.isArray(d.seats) && d.seats.length) {
    for (let i = 0; i < d.seats.length; i++) if (!d.seats[i]) return i;
    return -1;
  }
  if (d.host && !d.guest) return 1;
  if (!d.host) return 0;
  return -1;
}

function seatOfCode(d, code) {
  const eq = function (x) { return String((x && (x.id || x)) || '').toUpperCase() === String(code).toUpperCase(); };
  if (Array.isArray(d.seats) && d.seats.length) {
    for (let i = 0; i < d.seats.length; i++) if (d.seats[i] && eq(d.seats[i])) return i;
  }
  if (d.host && eq(d.host)) return 0;
  if (d.guest && eq(d.guest)) return 1;
  return -1;
}

async function roomPublic(doc) {
  if (!doc) return doc;
  const out = JSON.parse(JSON.stringify(doc));
  if (out.host && out.host.id) out.host.id = await handleOf(out.host.id);
  if (out.guest && out.guest.id) out.guest.id = await handleOf(out.guest.id);
  if (Array.isArray(out.seats)) {
    for (let i = 0; i < out.seats.length; i++) if (out.seats[i] && out.seats[i].id) out.seats[i].id = await handleOf(out.seats[i].id);
  }
  if (Array.isArray(out.members)) {
    const m = [];
    for (let i = 0; i < out.members.length; i++) m.push(await handleOf(out.members[i]));
    out.members = m;
  }
  if (out.owner) out.owner = await handleOf(out.owner);
  if (Array.isArray(out.resSeats)) {
    const r = [];
    for (let i = 0; i < out.resSeats.length; i++) r.push(await handleOf(out.resSeats[i]));
    out.resSeats = r;
  }
  return out;
}
async function roomCodes(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  if (doc.host && doc.host.id) doc.host.id = (await resolveCode(doc.host.id)) || doc.host.id;
  if (doc.guest && doc.guest.id) doc.guest.id = (await resolveCode(doc.guest.id)) || doc.guest.id;
  if (Array.isArray(doc.seats)) {
    for (let i = 0; i < doc.seats.length; i++) {
      if (doc.seats[i] && doc.seats[i].id) doc.seats[i].id = (await resolveCode(doc.seats[i].id)) || doc.seats[i].id;
    }
  }
  return doc;
}

/* ---------- إطلاق محدود: أكواد دعوة + رصد + قفل تلقائي ---------- */
let betaReady = false;
async function ensureBetaSchema() {
  if (betaReady) return;
  try { await q("CREATE TABLE IF NOT EXISTS invites(code TEXT PRIMARY KEY, created INTEGER, used_at INTEGER, used_by TEXT, revealed_at INTEGER)"); } catch (e) {}
  try { await q("ALTER TABLE invites ADD COLUMN revealed_at INTEGER"); } catch (e) {}
  try { await q("CREATE TABLE IF NOT EXISTS flags(k TEXT PRIMARY KEY, v TEXT)"); } catch (e) {}
  try { await q("CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, kind TEXT, code TEXT, detail TEXT)"); } catch (e) {}
  betaReady = true;
}
async function regOpen() {
  try {
    await ensureBetaSchema();
    const r = await q("SELECT v FROM flags WHERE k='reg_open'");
    if (r && r.length && String(r[0].v) === '0') return false;
    /* قاطع مؤقت: بيتقفل بقرار السيرفر بس، وبيتفتح لوحده بعد المدة */
    const u = await getFlag('breaker_until');
    const until = Number(u || 0);
    if (until && until > Date.now()) return false;
    return true;
  } catch (e) { return true; }
}
async function breakerOn(ms, why, code) {
  await setFlag('breaker_until', String(Date.now() + (ms || 30 * 60000)));
  await setFlag('breaker_reason', String(why || '').slice(0, 120));
  await logEvent('breaker-on', code || '', String(why || ''));
}
async function getFlag(k) {
  try { await ensureBetaSchema(); const r = await q('SELECT v FROM flags WHERE k=?', [k]); return r && r.length ? String(r[0].v) : ''; } catch (e) { return ''; }
}
async function setFlag(k, v) {
  try { await ensureBetaSchema(); await q('INSERT INTO flags(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', [k, String(v)]); } catch (e) {}
}
async function logEvent(kind, code, detail) {
  try { await ensureBetaSchema(); await q('INSERT INTO events(ts,kind,code,detail) VALUES(?,?,?,?)', [Date.now(), String(kind).slice(0, 24), String(code || '').slice(0, 40), String(detail || '').slice(0, 400)]); } catch (e) {}
}
async function closeRegistration(why, code) {
  await setFlag('reg_open', '0');
  await setFlag('reg_closed_reason', why);
  await logEvent('auto-close', code || '', why);
}
async function invitesLeft() {
  try { await ensureBetaSchema(); const r = await q('SELECT COUNT(*) AS n FROM invites WHERE used_at IS NULL'); return r && r.length ? Number(r[0].n) || 0 : 0; } catch (e) { return -1; }
}
async function inviteTake(inv, account) {
  const ic = clean(inv, 24).toUpperCase();
  if (!ic) return false;
  try {
    await ensureBetaSchema();
    /* استهلاك ذري: جملة واحدة — لو اتنين جرّبوا نفس الكود في نفس اللحظة واحد بس هيلاقي صف يتحدّث */
    const r = await q('UPDATE invites SET used_at=?, used_by=? WHERE code=? AND used_at IS NULL RETURNING code',
      [Date.now(), String(account || '').slice(0, 40), ic]);
    return !!(r && r.length);
  } catch (e) { return false; }
}
async function dupMine(code) {
  try {
    const r = await q("SELECT COUNT(*) AS n FROM events WHERE kind='dup-reward' AND code=? AND ts>?", [code, Date.now() - 600000]);
    return r && r.length ? Number(r[0].n) || 0 : 0;
  } catch (e) { return 0; }
}
async function dupGlobal() {
  try {
    const r = await q("SELECT COUNT(*) AS n, COUNT(DISTINCT code) AS p FROM events WHERE kind='dup-reward' AND ts>?", [Date.now() - 3600000]);
    return r && r.length ? { n: Number(r[0].n) || 0, p: Number(r[0].p) || 0 } : { n: 0, p: 0 };
  } catch (e) { return { n: 0, p: 0 }; }
}
async function dupCount(code, roomKey) {
  try {
    const r = await q("SELECT COUNT(*) AS n FROM events WHERE kind='dup-reward' AND code=? AND detail=? AND ts>?", [code, roomKey, Date.now() - 3600000]);
    return r && r.length ? Number(r[0].n) || 0 : 0;
  } catch (e) { return 0; }
}

async function ensurePlayer(code, name) {
  try {
    let p = await getPlayer(code);
    if (!p) {
      p = { code: code, name: name || 'ضيف', lvl: 1, pts: 0, wins: 0, friends: [], blocked: [], updated: Date.now(), v: 1 };
      p.handle = 'P' + randCode(7);
      await putPlayer(p);
    } else if (!p.handle) {
      p.handle = 'P' + randCode(7);
      try { await putPlayer(p); } catch (e) {}
    }
    return p;
  } catch (e) {
    console.error('ensurePlayer failed', code, String(e && e.message || e));
    return null;
  }
}

function publicCard(p) {
  /* اللي بيتعرض للاعبين التانيين: المعرّف العام بس — مفيش كود دخول */
  return { code: p.handle || '', name: p.name, lvl: p.lvl, pts: p.pts, wins: p.wins, updated: p.updated };
}
/* كارت صاحب الحساب بس: فيه المحفظة والـXP — ما بيتعرضش لحد تاني */
function selfCard(p) {
  const c = publicCard(p);
  c.code = p.code;
  c.handle = p.handle || '';
  c.xp = Number(p.xp) || 0;
  c.coins = Number(p.coins) || 0;
  c.pin = !!p.pin;
  return c;
}

/* إحصائيات الحساب من السيرفر: عدد الماتشات، الفوز، الألعاب المختلفة.
   دي الأرقام الوحيدة اللي الشاشة بتعرضها كإحصائي — مش من الجهاز. */
async function matchStats(code, p) {
  try {
    await ensureMatchSchema();
    const agg = await q('SELECT COUNT(*) AS n, COUNT(DISTINCT g) AS d FROM matches WHERE code=?', [code]);
    const a = (agg && agg[0]) || {};
    return { m: Number(a.n) || 0, gm: Number(a.d) || 0, wins: Number(p && p.wins) || 0 };
  } catch (e) { return null; }
}
async function selfCardStats(p) {
  const c = selfCard(p);
  try { const st = await matchStats(p.code, p); if (st) c.stats = st; } catch (e) {}
  return c;
}

/* ---------- غرف: قفل داخلي لكل غرفة + رقم متسلسل من السيرفر ---------- */
const roomLocks = new Map();
function withRoomLock(key, fn) {
  const prev = roomLocks.get(key) || Promise.resolve();
  const next = prev.then(fn, fn);
  roomLocks.set(key, next.then(function () {}, function () {}));
  next.then(function () { if (roomLocks.get(key) === next) roomLocks.delete(key); }, function () {});
  return next;
}


/* ---------- محرك الدومينو على السيرفر: نفس قواعد اللعبة، والنتيجة بتتطلع هنا ---------- */
function domRng(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function domDeck(seed) {
  const arr = [];
  for (let a = 0; a <= 6; a++) for (let b = 0; b <= a; b++) arr.push([a, b]);
  const rnd = domRng((seed >>> 0) || 1);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}
function domPips(t) { return t[0] + t[1]; }
function domHandPips(h) { let n = 0; for (let i = 0; i < h.length; i++) n += domPips(h[i]); return n; }
function domSame(a, b) { return a && b && a[0] === b[0] && a[1] === b[1]; }
function domNew(seed) {
  const d = domDeck(seed);
  return { hands: [d.slice(0, 7), d.slice(7, 14)], bone: d.slice(14), chain: [], left: null, right: null, turn: 0, passes: 0, over: false, result: null };
}
function domPlayable(st, seat) {
  const h = st.hands[seat];
  if (st.left === null) return h.length > 0;
  for (let i = 0; i < h.length; i++) {
    const t = h[i];
    if (t[0] === st.left || t[1] === st.left || t[0] === st.right || t[1] === st.right) return true;
  }
  return false;
}
function domFinish(st, winnerSeat) {
  if (st.over) return;
  st.over = true;
  if (winnerSeat === null) {
    const p0 = domHandPips(st.hands[0]), p1 = domHandPips(st.hands[1]);
    if (p0 === p1) st.result = 'D';
    else st.result = (p0 < p1 ? 'W0' : 'W1');
  } else {
    st.result = winnerSeat === 0 ? 'W0' : 'W1';
  }
}
/* تطبيق حركة واحدة مع التحقق منها — بترجع رسالة خطأ أو null */
function domApply(st, m) {
  if (st.over) return 'over';
  const seat = Number(m && m.w);
  if (seat !== 0 && seat !== 1) return 'bad-seat';
  if (seat !== st.turn) return 'not-your-turn';
  if (m.k === 'p') {
    const t = m.t;
    if (!Array.isArray(t) || t.length !== 2) return 'bad-tile';
    const a = Number(t[0]), b = Number(t[1]);
    if (!(a >= 0 && a <= 6 && b >= 0 && b <= 6)) return 'bad-tile';
    const tile = a >= b ? [a, b] : [b, a];
    let idx = -1;
    for (let i = 0; i < st.hands[seat].length; i++) if (domSame(st.hands[seat][i], tile)) { idx = i; break; }
    if (idx < 0) return 'tile-not-in-hand';
    if (st.left !== null) {
      const fits = (tile[0] === st.left || tile[1] === st.left || tile[0] === st.right || tile[1] === st.right);
      if (!fits) return 'tile-does-not-fit';
    }
    st.hands[seat].splice(idx, 1);
    if (st.chain.length === 0) {
      st.chain.push([tile[0], tile[1]]);
      st.left = tile[0]; st.right = tile[1];
    } else {
      const side = (m.s === 'R') ? 'R' : 'L';
      if (side === 'R') {
        const laid = (tile[0] === st.right) ? [tile[0], tile[1]] : [tile[1], tile[0]];
        st.chain.push(laid); st.right = laid[1];
      } else {
        const laid2 = (tile[1] === st.left) ? [tile[0], tile[1]] : [tile[1], tile[0]];
        st.chain.unshift(laid2); st.left = laid2[0];
      }
    }
    st.passes = 0;
    st.turn = 1 - seat;
    if (!st.hands[seat].length) domFinish(st, seat);
    return null;
  }
  if (m.k === 'd') {
    if (!st.bone.length) return 'bone-empty';
    if (domPlayable(st, seat)) return 'still-have-a-move';
    st.hands[seat].push(st.bone.shift());
    return null;
  }
  if (m.k === 'pass') {
    if (domPlayable(st, seat)) return 'still-have-a-move';
    if (st.bone.length) return 'must-draw';
    st.passes++;
    st.turn = 1 - seat;
    if (st.passes >= 2) domFinish(st, null);
    return null;
  }
  return 'bad-move';
}
function domReplay(seed, moves) {
  const st = domNew(seed);
  for (let i = 0; i < moves.length; i++) {
    const err = domApply(st, moves[i]);
    if (err) return null;
  }
  return st;
}


/* ---------- محرك الطرنيب على السيرفر: نفس قواعد اللعبة، والنتيجة بتتطلع هنا ---------- */
function tarRng(seed) {
  let x = (seed >>> 0) || 1;
  return function () {
    x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0;
    return x / 4294967296;
  };
}
function tarRoundSeed(seed, round) {
  const x = (((seed >>> 0) ^ Math.imul(round + 7, 2654435761)) >>> 0);
  return x || 1;
}
function tarDeck(seed) {
  const d = [];
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) d.push({ r: r, s: s });
  const rnd = tarRng(seed);
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = d[i]; d[i] = d[j]; d[j] = t;
  }
  return d;
}
const TAR_TARGET = 41;
function tarNew(seed) {
  return { seed: seed >>> 0, pts: [0, 0], round: 0, dealer: 0, hands: [[], [], [], []], trick: [],
    trump: -1, declarer: -1, bid: 0, turn: 0, leader: 0, tricks: [0, 0], phase: 'bid',
    bidder: 0, highBid: 0, highBidder: -1, passed: [false, false, false, false], over: false, res: null };
}
function tarDeal(st) {
  st.round++;
  const d = tarDeck(tarRoundSeed(st.seed, st.round));
  st.hands = [d.slice(0, 13), d.slice(13, 26), d.slice(26, 39), d.slice(39, 52)];
  st.trick = []; st.trump = -1; st.declarer = -1; st.bid = 0; st.tricks = [0, 0];
  st.phase = 'bid'; st.bidder = st.dealer; st.highBid = 0; st.highBidder = -1;
  st.passed = [false, false, false, false]; st.turn = st.bidder;
}
function tarNextBidder(st) {
  let live = [0, 1, 2, 3].filter(function (i) { return !st.passed[i]; });
  if (st.highBidder >= 0) live = live.filter(function (i) { return i !== st.highBidder; });
  if (live.length === 0 || (st.highBid >= 13 && st.highBidder >= 0)) {
    if (st.highBidder < 0) { tarDeal(st); return; }
    st.phase = 'trump'; st.declarer = st.highBidder; st.bid = st.highBid;
    st.turn = st.declarer; st.bidder = st.declarer;
    return;
  }
  let n = (st.bidder + 1) % 4, guard = 0;
  while (st.passed[n] && guard++ < 8) n = (n + 1) % 4;
  st.bidder = n; st.turn = n;
}
function tarBid(st, seat, val) {
  if (st.phase !== 'bid') return 'not-bidding';
  if (seat !== st.bidder) return 'not-your-turn';
  if (!(val >= 0 && val <= 13)) return 'bad-bid';
  if (val > 0 && val <= st.highBid) return 'bid-too-low';
  if (val > 0) { st.highBid = val; st.highBidder = seat; } else { st.passed[seat] = true; }
  tarNextBidder(st);
  return null;
}
function tarTrump(st, seat, su) {
  if (st.phase !== 'trump') return 'not-trump-phase';
  if (seat !== st.declarer) return 'not-declarer';
  if (!(su >= 0 && su <= 3)) return 'bad-suit';
  st.trump = su; st.phase = 'play'; st.leader = st.declarer; st.turn = st.declarer;
  return null;
}
function tarPower(st, c) { return c.s === st.trump ? c.r + 20 : c.r; }
function tarLegal(st, seat) {
  const hand = st.hands[seat];
  if (!st.trick.length) return hand.slice();
  const led = st.trick[0].c.s;
  const follow = hand.filter(function (c) { return c.s === led; });
  return follow.length ? follow : hand.slice();
}
function tarPlay(st, seat, c) {
  if (st.phase !== 'play') return 'not-playing';
  if (seat !== st.turn) return 'not-your-turn';
  if (st.trick.length >= 4) return 'trick-full';
  if (!c || !(c.s >= 0 && c.s <= 3) || !(c.r >= 2 && c.r <= 14)) return 'bad-card';
  const legal = tarLegal(st, seat);
  if (!legal.some(function (x) { return x.r === c.r && x.s === c.s; })) return 'illegal-card';
  let idx = -1;
  for (let i = 0; i < st.hands[seat].length; i++) if (st.hands[seat][i].r === c.r && st.hands[seat][i].s === c.s) { idx = i; break; }
  st.hands[seat].splice(idx, 1);
  st.trick.push({ seat: seat, c: { r: c.r, s: c.s } });
  st.turn = (st.turn + 1) % 4;
  if (st.trick.length === 4) tarFinishTrick(st);
  return null;
}
function tarFinishTrick(st) {
  let best = st.trick[0];
  for (let i = 1; i < st.trick.length; i++) if (tarPower(st, st.trick[i].c) > tarPower(st, best.c)) best = st.trick[i];
  const w = best.seat;
  st.tricks[w % 2]++;
  st.trick = []; st.leader = w; st.turn = w;
  if (st.hands[0].length === 0) tarScore(st);
}
function tarScore(st) {
  const decl = st.declarer % 2, def = 1 - decl, made = st.tricks[decl];
  if (made >= st.bid) {
    let gained = st.bid;
    if (made === 13) gained += 13;
    st.pts[decl] += gained;
  } else {
    st.pts[def] += st.bid;
  }
  if (st.pts[0] >= TAR_TARGET || st.pts[1] >= TAR_TARGET) {
    st.over = true;
    st.res = st.pts[0] >= TAR_TARGET ? (st.pts[0] >= st.pts[1] ? 'W0' : 'W1') : 'W1';
    return;
  }
  st.dealer = (st.dealer + 1) % 4;
  tarDeal(st);
}
/* مقعد فاضي فعلًا = مش صاحب الغرفة (0) ولا الضيف (1) ولا عضو في seats.
   من غير الخريطة دي، المقعدين 0 و1 مش موجودين في seats فبيتحسبوا فاضيين،
   وأي عضو يقدر يبعت حركة باسم لاعب تاني. */
function seatIsFree(doc, i, hostId, guestId) {
  if (i === 0) return false;
  if (i === 1 && guestId) return false;
  const seats = Array.isArray(doc.seats) ? doc.seats : [];
  const s = seats[i];
  return !s || !s.id;
}

function tarReplay(seed, actions) {
  const st = tarNew(seed);
  tarDeal(st);
  for (let i = 0; i < actions.length; i++) {
    const a = actions[i] || {};
    const seat = Number(a.s);
    let err = null;
    if (a.k === 'bid') err = tarBid(st, seat, Number(a.v));
    else if (a.k === 'trump') err = tarTrump(st, seat, Number(a.su));
    else if (a.k === 'play') err = tarPlay(st, seat, a.c);
    else err = 'bad-action';
    if (err) return null;
    if (st.over) break;
  }
  return st;
}


/* ---------- محرك البلوت على السيرفر ---------- */
const BAL_PTS = { 14: 11, 10: 10, 13: 4, 12: 3, 11: 2 };
const BAL_TARGET = 152;
function balRoundSeed(seed, round) {
  const x = (((seed >>> 0) ^ Math.imul(round + 5, 2654435761)) >>> 0);
  return x || 1;
}
function balDeck(seed) {
  const d = [];
  for (let s = 0; s < 4; s++) for (let r = 7; r <= 14; r++) d.push({ r: r, s: s });
  const rnd = tarRng(seed);
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = d[i]; d[i] = d[j]; d[j] = t;
  }
  return d;
}
function balNew(seed) {
  return { seed: seed >>> 0, pts: [0, 0], round: 0, dealer: 0, hands: [[], [], [], []], trump: -1, hakim: -1,
    phase: 'bid', trick: [], tricks: [0, 0], trickPts: [0, 0], baloot: [0, 0], bidder: 0, highest: null,
    turn: 0, lead: 0, lastWinner: -1, passCount: 0, over: false, res: null };
}
function balDeal(st) {
  st.round++;
  const d = balDeck(balRoundSeed(st.seed, st.round));
  st.hands = [d.slice(0, 8), d.slice(8, 16), d.slice(16, 24), d.slice(24, 32)];
  st.trump = -1; st.hakim = -1; st.phase = 'bid'; st.trick = [];
  st.tricks = [0, 0]; st.trickPts = [0, 0]; st.baloot = [0, 0];
  st.bidder = st.dealer; st.turn = st.bidder; st.highest = null; st.passCount = 0;
  st.lead = st.bidder; st.lastWinner = -1;
}
function balStartPlay(st) {
  if (st.phase === 'play') return;
  if (!st.highest) { balDeal(st); return; }
  st.hakim = st.highest.seat;
  st.trump = st.highest.sun ? -1 : st.highest.suit;
  st.phase = 'play'; st.turn = st.hakim; st.lead = st.hakim;
}
function balBid(st, seat, choice) {
  if (st.phase !== 'bid') return 'not-bidding';
  if (seat !== st.bidder) return 'not-your-turn';
  if (!choice || !choice.type) return 'bad-bid';
  if (choice.type === 'pass') {
    st.passCount = (Number(st.passCount) || 0) + 1;
  } else if (choice.type === 'sun') {
    st.highest = { seat: seat, sun: true, suit: -1 };
    st.passCount = 0;
  } else if (choice.type === 'suit') {
    const su = Number(choice.suit);
    if (!(su >= 0 && su <= 3)) return 'bad-suit';
    st.highest = { seat: seat, sun: false, suit: su };
    st.passCount = 0;
  } else return 'bad-bid';
  if (st.highest && st.highest.sun) { balStartPlay(st); return null; }
  if (!st.highest && st.passCount >= 4) { balDeal(st); return null; }
  const next = (st.bidder + 1) % 4;
  if (st.highest && next === st.highest.seat) { balStartPlay(st); return null; }
  st.bidder = next; st.turn = next;
  return null;
}
function balPower(st, c) { return c.s === st.trump ? c.r + 30 : c.r; }
function balLegal(st, seat) {
  const hand = st.hands[seat];
  if (!st.trick.length) return hand.slice();
  const led = st.trick[0].c.s;
  const follow = hand.filter(function (c) { return c.s === led; });
  return follow.length ? follow : hand.slice();
}
function balPlay(st, seat, c) {
  if (st.phase !== 'play') return 'not-playing';
  if (seat !== st.turn) return 'not-your-turn';
  if (st.trick.length >= 4) return 'trick-full';
  if (!c || !(c.s >= 0 && c.s <= 3) || !(c.r >= 7 && c.r <= 14)) return 'bad-card';
  const legal = balLegal(st, seat);
  if (!legal.some(function (x) { return x.r === c.r && x.s === c.s; })) return 'illegal-card';
  let idx = -1;
  for (let i = 0; i < st.hands[seat].length; i++) if (st.hands[seat][i].r === c.r && st.hands[seat][i].s === c.s) { idx = i; break; }
  st.hands[seat].splice(idx, 1);
  st.trick.push({ seat: seat, c: { r: c.r, s: c.s } });
  st.turn = (st.turn + 1) % 4;
  if (st.trick.length === 4) balFinishTrick(st);
  return null;
}
function balFinishTrick(st) {
  let best = st.trick[0];
  for (let i = 1; i < st.trick.length; i++) if (balPower(st, st.trick[i].c) > balPower(st, best.c)) best = st.trick[i];
  const w = best.seat, t = w % 2;
  let p = 0;
  for (let i = 0; i < st.trick.length; i++) p += (BAL_PTS[st.trick[i].c.r] || 0);
  st.trickPts[t] += p;
  st.tricks[t]++;
  if (st.trump >= 0) {
    for (let i = 0; i < st.trick.length; i++) {
      const x = st.trick[i];
      if (x.c.s === st.trump && (x.c.r === 13 || x.c.r === 12)) st.baloot[t] = (st.baloot[t] || 0) + 1;
    }
  }
  st.lastWinner = w;
  st.trick = []; st.turn = w; st.lead = w;
  if (st.hands[0].length === 0) balScore(st);
}
function balScore(st) {
  const hakimTeam = st.hakim % 2, other = 1 - hakimTeam;
  if (st.lastWinner >= 0) st.trickPts[st.lastWinner % 2] += 10;
  const balootTeam = st.baloot[hakimTeam] >= 2 ? hakimTeam : (st.baloot[other] >= 2 ? other : -1);
  if (balootTeam >= 0) st.trickPts[balootTeam] += 20;
  const a = st.trickPts[hakimTeam], b = st.trickPts[other];
  if (a > b) st.pts[hakimTeam] += a;
  else st.pts[other] += a + b;
  if (st.pts[0] >= BAL_TARGET || st.pts[1] >= BAL_TARGET) {
    st.over = true;
    st.res = st.pts[0] >= BAL_TARGET ? (st.pts[0] >= st.pts[1] ? 'W0' : 'W1') : 'W1';
    return;
  }
  st.dealer = (st.dealer + 1) % 4;
  balDeal(st);
}
function balReplay(seed, actions) {
  const st = balNew(seed);
  balDeal(st);
  for (let i = 0; i < actions.length; i++) {
    const a = actions[i] || {};
    const seat = Number(a.s);
    let err = null;
    if (a.k === 'bid') err = balBid(st, seat, a.b || { type: 'pass' });
    else if (a.k === 'play') err = balPlay(st, seat, a.c);
    else err = 'bad-action';
    if (err) return null;
    if (st.over) break;
  }
  return st;
}

async function appendRoom(ns, code, seat, act) {
  return withRoomLock(ns + ':' + code, async function () {
    const r = await roomReq(ns, 'room-' + code, 'GET');
    if (r.status !== 200 || !r.json) return { status: 404, json: { error: 'no-room' } };
    const doc = r.json;
    if (doc.res) return { status: 409, json: { error: 'over' } };
    if (!Array.isArray(doc.log)) doc.log = [];
    const n = (Number(doc.seq) || 0) + 1;
    doc.seq = n;
    const entry = { n: n, s: seat, k: act.k };
    if (act.v !== undefined) entry.v = act.v;
    if (act.c) entry.c = act.c;
    if (act.su !== undefined) entry.su = act.su;
    doc.log.push(entry);
    if (doc.log.length > 400) doc.log = doc.log.slice(-400);
    const raw = JSON.stringify(doc);
    if (raw.length > 60000) return { status: 413, json: { error: 'doc-too-big' } };
    const w = await roomReq(ns, 'room-' + code, 'POST', doc);
    if (w.status !== 200) return { status: 502, json: { error: 'write-failed' } };
    return { status: 200, json: { ok: true, n: n } };
  });
}

async function handle(path, body, req) {
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'x';

  if (path === '/reveal') {
    /* رابط كشف لمرة واحدة: صالح ٢٤ ساعة، وأول فتح بيلغيه */
    await ensureBetaSchema();
    const tk = clean(new URLSearchParams(String(req.qs || '')).get('t') || String(body.t || ''), 64);
    const th = await getFlag('reveal_hash');
    const te = Number(await getFlag('reveal_exp') || 0);
    if (!tk || !th || !(te > Date.now()) || (await sha256hex(tk)) !== th) {
      return { status: 403, raw: '<!doctype html><meta charset="utf-8"><body style="background:#140b2a;color:#fff;font-family:system-ui;padding:30px;text-align:center">الرابط مش صالح أو اتستخدم قبل كده.</body>', type: 'text/html; charset=utf-8' };
    }
    /* التوكن ما بيتحرقش بمجرد الفتح: الصفحة الأولى فيها زر، والحرق عند الضغط بس */
    if (String(req.method || 'GET').toUpperCase() !== 'POST') {
      const btn = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<body style="background:#140b2a;color:#fff;font-family:system-ui,-apple-system,Tahoma,sans-serif;margin:0;padding:24px">' +
        '<div style="max-width:420px;margin:30px auto;background:#241a44;border-radius:18px;padding:22px;text-align:center">' +
        '<div style="font-size:19px;font-weight:800;margin-bottom:6px">أكواد الدعوة</div>' +
        '<div style="font-size:13px;opacity:.8;margin-bottom:16px">دوس الزرار ده عشان تظهر الأكواد. الرابط بيتلغي بعد أول عرض.</div>' +
        '<form method="POST" action="/reveal">' +
        '<input type="hidden" name="t" value="' + tk.replace(/"/g, '&quot;') + '">' +
        '<button type="submit" style="width:100%;padding:14px;border-radius:12px;border:0;background:#7B3FF2;color:#fff;font-size:16px;font-weight:700">اعرض الأكواد</button>' +
        '</form></div></body>';
      return { status: 200, raw: btn, type: 'text/html; charset=utf-8' };
    }
    await setFlag('reveal_hash', '');
    await setFlag('reveal_exp', '0');
    await logEvent('reveal-used', '', 'one-time');
    const rows = await q("SELECT code FROM invites WHERE used_at IS NULL AND code NOT LIKE 'TST%' ORDER BY created ASC");
    const items = (rows || []).map(function (r) { return '<div style="direction:ltr;font:700 20px/1.9 ui-monospace,monospace;letter-spacing:1px">' + r.code + '</div>'; }).join('');
    await q("UPDATE invites SET revealed_at=? WHERE used_at IS NULL AND code NOT LIKE 'TST%'", [Date.now()]);
    const page = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<body style="background:#140b2a;color:#fff;font-family:system-ui,-apple-system,Tahoma,sans-serif;margin:0;padding:22px">' +
      '<div style="max-width:420px;margin:20px auto;background:#241a44;border-radius:18px;padding:20px">' +
      '<div style="font-size:19px;font-weight:800;margin-bottom:4px">أكواد الدعوة</div>' +
      '<div style="font-size:13px;opacity:.75;margin-bottom:14px">الصفحة دي بتظهر مرة واحدة بس — الرابط اتلغى دلوقتي. انسخ الأكواد من هنا.</div>' +
      (items || '<div style="opacity:.8">مفيش أكواد متاحة.</div>') +
      '</div></body>';
    return { status: 200, raw: page, type: 'text/html; charset=utf-8' };
  }

  if (path === '/health') return { status: 200, json: { ok: true, t: Date.now(), do: !!(env && env.ROOM_SEQ), build: BUILD } };

  /* حساب ضيف جديد: الكود بيتولّد هنا، مش من العميل — عشان /session ما يبقاش فيه
     أي مسار بيعمل حساب على كود من اختيار الطالب */
  if (path === '/guest/new') {
    if (!(await rateDb('gn:' + ip, 10, 3600000))) return { status: 429, json: { error: 'slow-down' } };
    const nm2 = cleanName(body.name, 14) || 'ضيف';
    let code2 = '';
    for (let i = 0; i < 4; i++) {
      code2 = 'GUEST-' + randCode(8);
      const dup = await getPlayer(code2);
      if (!dup) break;
      code2 = '';
    }
    if (!code2) return { status: 503, json: { error: 'try-again' } };
    const np = await ensurePlayer(code2, nm2);
    if (!np) return { status: 503, json: { error: 'store-down' } };
    np.guest = 1;
    try { await putPlayer(np); } catch (e) {}
    const dvN = clean(body.dev, 80);
    if (dvN) {
      try { await ensureDevSchema(); await q('INSERT INTO devices(code,dev,created,last) VALUES(?,?,?,?) ON CONFLICT(code,dev) DO UPDATE SET last=excluded.last', [code2, await sha256hex(dvN), Date.now(), Date.now()]); } catch (e) {}
    }
    await logEvent('guest-new', code2, 'ok');
    return { status: 200, json: { token: await makeToken(code2, Number(np.tv) || 0), me: selfCard(np), needsPinSetup: false } };
  }

  if (path === '/session') {
    const code = clean(body.code, 32).toUpperCase();
    if (!CODE_RE.test(code)) return { status: 400, json: { error: 'bad-code' } };
    if (!(await rateDb('sc:' + code, 6, 60000))) return { status: 429, json: { error: 'slow-down' } };
    if (!(await rateDb('s:' + ip, 60, 60000))) return { status: 429, json: { error: 'slow-down' } };
    /* لازم سجل اللاعب يتكتب قبل ما نرجّع توكن — من غيره كل النداءات بعدها هتفشل */
    const nm = cleanName(body.name, 14) || 'ضيف';
    const tSess = Date.now();
    /* رد واحد لكل الحالات اللي مش هتدخل من الجهاز ده — نفس الشكل ونفس الحالة ونفس الزمن،
       سواء الكود موجود وعليه بيانات أو الكود مش موجود خالص */
    const NEED_PIN = { status: 200, json: { needPin: true } };
    const existingP = await getPlayer(code);
    const isGuest = /^GUEST-/i.test(code);   /* للعلامة على الحساب بس — مش باب دخول */
    let testSignup = false;
    const inv0 = clean(body.invite, 24);
    /* الدعوة بتتفحص الأول وقبل أي بصمة عن الكود: ردها بيعتمد على الدعوة بس،
       فمحدش يقدر يعرف من رد الدعوة إن الكود موجود ولا لأ */
    if (inv0) {
      if (!(await inviteValid(inv0))) {
        await logEvent('bad-invite', code, 'attempt');
        await padUntil(tSess, 1000);
        return { status: 403, json: { error: 'bad-invite' } };
      }
      if (existingP) {
        /* الكود موجود: الدعوة ما بتتستهلكش، وبنتعامل معاه كدخول عادي */
      } else {
        if (!(await regOpen())) { await padUntil(tSess, 1000); return NEED_PIN; }
        if (!(await inviteTake(inv0, code))) { await padUntil(tSess, 1000); return NEED_PIN; }
        if (String(inv0).toUpperCase().indexOf('TST') === 0) testSignup = true;
        await logEvent('signup', code, testSignup ? 'invite-ok-test' : 'invite-ok');
      }
    } else if (!existingP) {
      /* كود مش موجود ومن غير دعوة: نفس رد الحساب المحمي بالظبط */
      await logEvent('session-unknown-code', code, 'needPin');
      await sessionProbe(code);
      await padUntil(tSess, 1000);
      return NEED_PIN;
    }
    const p = await ensurePlayer(code, nm);
    if (testSignup && p && p.test !== 1) { p.test = 1; try { await putPlayer(p); } catch (e) {} }
    if (isGuest && p && p.guest !== 1) { p.guest = 1; try { await putPlayer(p); } catch (e) {} }
    let needsPinSetup = false;
    const devRaw = clean(body.dev, 80);
    const devHash = devRaw ? await sha256hex(devRaw) : '';
    if (p && p.pin) {
      let known = [];
      if (devHash) {
        try { await ensureDevSchema(); known = await q('SELECT dev FROM devices WHERE code=? AND dev=?', [code, devHash]); } catch (e) { known = []; }
      }
      if (!known.length) {
        /* مفيش أي تفاصيل عن الحساب قبل التحقق من الـPIN — ونفس الزمن بالظبط */
        try { await q('SELECT COUNT(*) AS n FROM matches WHERE code=?', [code]); } catch (e) {}
        await logEvent('session-blocked', code, 'new-device-pin');
        await padUntil(tSess, 1000);
        return NEED_PIN;
      }
    }
    /* حساب من غير PIN:
       - جهاز معروف (أي جهاز اتسجل قبل كده) → جلسة عادي.
       - مفيش أجهزة خالص (أول جهاز) → جلسة عادي وبيتسجل.
       - جهاز جديد والحساب عليه أجهزة → مسموح بس لو الحساب لسه فاضي تمامًا على السيرفر
         (مفيش ماتشات ولا تذاكر ولا XP ولا عملات). أول ما يبقى عليه أي حاجة → لازم استرجاع.
       - الطلب من غير dev بيتعامل كجهاز جديد، مش كاستثناء. */
    if (p && !p.pin) {
      let knownDev = false, devCount = 0;
      try {
        await ensureDevSchema();
        const all = await q('SELECT dev FROM devices WHERE code=?', [code]);
        devCount = (all || []).length;
        if (devHash) knownDev = (all || []).some(function (r) { return String(r.dev || '') === devHash; });
      } catch (e) { devCount = 0; }
      if (devCount > 0 && !knownDev) {
        let hasData = false;
        try {
          /* التذاكر مش «تقدّم» — بتتصدر مع بداية أي لعبة. المعيار هو المكافآت الفعلية بس. */
          const mc = await q('SELECT COUNT(*) AS n FROM matches WHERE code=?', [code]);
          hasData = (Number(mc && mc[0] && mc[0].n) || 0) > 0;
        } catch (e) { hasData = true; }
        if (!hasData) {
          hasData = (Number(p.pts) || 0) > 0 || (Number(p.wins) || 0) > 0 || (Number(p.xp) || 0) > 0 || (Number(p.coins) || 0) > 0;
        }
        if (hasData) {
          await logEvent('session-blocked', code, 'new-device-no-pin');
          /* الشغل هنا أصلاً نفس شغل sessionProbe — مفيش داعي يتكرر */
          await padUntil(tSess, 1000);
          return NEED_PIN;
        }
        needsPinSetup = true;
      }
    }
    if (devHash) {
      try {
        await ensureDevSchema();
        await q('INSERT INTO devices(code,dev,created,last) VALUES(?,?,?,?) ON CONFLICT(code,dev) DO UPDATE SET last=excluded.last', [code, devHash, Date.now(), Date.now()]);
      } catch (e) { console.error('device save failed', String((e && e.message) || e)); }
    }
    const token = await makeToken(code, p ? (Number(p.tv) || 0) : 0);
    /* التوكن بيتصدر دايمًا — لو التخزين واقع، اللعب الفردي يفضل شغال
       وخدمة الأصدقاء هي اللي تعلن إنها مش شغالة بدل ما التطبيق كله يقف */
    return {
      status: 200,
      json: {
        token: token,
        me: p ? await selfCardStats(p) : { code: code, name: nm, lvl: 1, pts: 0, wins: 0, xp: 0, coins: 0, updated: Date.now(), stats: { m: 0, gm: 0, wins: 0 } },
        friends: p ? (p.friends || []) : [],
        blocked: p ? (p.blocked || []) : [],
        needsPinSetup: needsPinSetup,
        store: !!p,
        lazy: false
      }
    };
  }

  if (path === '/session/pin') {
    const pc = clean(body.code, 32).toUpperCase();
    const pin = String(body.pin || '');
    if (!CODE_RE.test(pc) || !pin) return { status: 400, json: { error: 'bad-input' } };
    /* القفل بيتحسب على المحاولات الغلط بس: ١٥ غلط في الساعة على الحساب،
       و٣٠ غلط في ١٠ دقايق على نفس الـIP (عشان حد يلف على حسابات كتير من مكان واحد) */
    const ipKey = 'pinip:' + ip;
    if ((await rlPeek('pinlock:' + pc, 3600000)) >= 15) return { status: 429, json: { error: 'locked' } };
    if ((await rlPeek(ipKey, 600000)) >= 30) return { status: 429, json: { error: 'locked' } };
    if (!(await rateDb('pin:' + pc, 5, 60000))) return { status: 429, json: { error: 'slow-down' } };
    const pp = await getPlayer(pc);
    if (!pp || !pp.pin) {
      /* نفس شغل الهاش على salt وهمي عشان التوقيت ما يفرّقش بين كود موجود ومش موجود */
      await hashPin(pin, DUMMY_SALT, 50000, pc);
      await rateDb('pinlock:' + pc, 15, 3600000);
      await rateDb(ipKey, 30, 600000);
      await new Promise(function (r) { setTimeout(r, 400); });
      return { status: 403, json: { error: 'bad-pin' } };
    }
    const good = await verifyPinRec(pp.pin, pin, pc);
    if (!good) {
      await rateDb('pinlock:' + pc, 15, 3600000);
      await rateDb(ipKey, 30, 600000);
      await new Promise(function (r) { setTimeout(r, 400); });
      return { status: 403, json: { error: 'bad-pin' } };
    }
    /* الرقم الصح بيفتح القفل القديم — عشان اللاعب اللي دخل صح ما يتقفلش عليه */
    await rlReset('pinlock:' + pc);
    const up = await upgradePin(pp.pin, pin, pc);
    if (up) { pp.pin = up; try { await putPlayer(pp); } catch (e) {} }
    const dv = clean(body.dev, 80);
    const dHash = dv ? await sha256hex(dv) : '';
    if (dHash) {
      try {
        await ensureDevSchema();
        await q('INSERT INTO devices(code,dev,created,last) VALUES(?,?,?,?) ON CONFLICT(code,dev) DO UPDATE SET last=excluded.last', [pc, dHash, Date.now(), Date.now()]);
      } catch (e) {}
    }
    return { status: 200, json: { token: await makeToken(pc, Number(pp.tv) || 0), me: selfCard(pp), friends: pp.friends || [], blocked: pp.blocked || [] } };
  }

  if (path === '/session/recover') {
    const rc0 = clean(body.code, 32).toUpperCase();
    const rec = clean(body.rec, 20).toUpperCase();
    const pin = String(body.pin || '');
    if (!CODE_RE.test(rc0) || !rec || !/^\d{6,8}$/.test(pin)) return { status: 400, json: { error: 'bad-input' } };
    const rcIpKey = 'rcip:' + ip;
    if ((await rlPeek(rcIpKey, 3600000)) >= 20) return { status: 429, json: { error: 'locked' } };
    if (!(await rateDb('rec:' + rc0, 5, 3600000))) return { status: 429, json: { error: 'slow-down' } };
    const rp = await getPlayer(rc0);
    if (!rp || !rp.rec) { await rateDb(rcIpKey, 20, 3600000); return { status: 403, json: { error: 'bad-recovery' } }; }
    const goodRec = await verifyPinRec(rp.rec, rec, rc0);
    if (!goodRec) {
      await rateDb(rcIpKey, 20, 3600000);
      await new Promise(function (r) { setTimeout(r, 400); });
      return { status: 403, json: { error: 'bad-recovery' } };
    }
    const salt = randB64(16);
    rp.pin = { salt: salt, hash: await hashPin(pin, salt, 50000, rc0), iter: 50000, v: 2 };
    rp.rec = null;
    rp.tv = (Number(rp.tv) || 0) + 1;
    await putPlayer(rp);
    try { await ensureDevSchema(); await q('DELETE FROM devices WHERE code=?', [rc0]); } catch (e) {}
    const dv2 = clean(body.dev, 80);
    if (dv2) {
      try { await q('INSERT INTO devices(code,dev,created,last) VALUES(?,?,?,?)', [rc0, await sha256hex(dv2), Date.now(), Date.now()]); } catch (e) {}
    }
    return { status: 200, json: { ok: true, token: await makeToken(rc0, rp.tv), me: selfCard(rp) } };
  }

  /* ---------- صفحة توزيع الأكواد: كلمة سر إدارية مستقلة، مش مرتبطة بأي حساب لاعب ---------- */
  if (path === '/admin' || path === '/admin/info' || path === '/admin/login' || path === '/admin/setup' || path === '/admin/list' || path === '/admin/lock' || path === '/admin/unlock' || path === '/admin/mint' || path === '/admin/audit') {
    const hasAdmin = !!(await getFlag('admin_hash'));
    const startedAt = Number(await getFlag('admin_setup_start') || 0);
    const SETUP_WINDOW = 30 * 60000;
    if (!hasAdmin && !startedAt) await setFlag('admin_setup_start', String(Date.now()));
    const setupTokenSet = !!(await getFlag('setup_token_hash'));
    const setupExp = Number(await getFlag('setup_exp') || 0);
    const setupOpen = !hasAdmin && setupTokenSet && setupExp > Date.now();
    const minutesLeft = setupOpen ? Math.max(0, Math.ceil((setupExp - Date.now()) / 60000)) : 0;

    if (path === '/admin') {
      const page = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>PlayBox · توزيع الأكواد</title>
<body style="background:#140b2a;color:#fff;font-family:system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;margin:0;padding:24px">
<div style="max-width:420px;margin:40px auto;background:#241a44;border-radius:18px;padding:22px">
<div style="font-size:20px;font-weight:800;margin-bottom:6px">توزيع أكواد الدعوة</div>
<div id="hint" style="font-size:13px;opacity:.75;margin-bottom:16px"></div>
<input id="tk" type="hidden">
<input id="p1" type="password" placeholder="كلمة السر الإدارية" style="width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #4b3a7a;background:#1a1330;color:#fff;font-size:16px;text-align:center;margin-bottom:10px">
<input id="p2" type="password" placeholder="أعد كتابة كلمة السر" style="width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #4b3a7a;background:#1a1330;color:#fff;font-size:16px;text-align:center;margin-bottom:12px;display:none">
<button id="go" style="width:100%;padding:13px;border-radius:12px;border:0;background:#7B3FF2;color:#fff;font-size:15px;font-weight:700"></button>
<div id="msg" style="color:#ff9a9a;font-size:13px;margin-top:10px;min-height:18px"></div>
<div id="out" style="margin-top:14px;font-size:14px;line-height:2"></div>
<script>
var MODE='', T='';
fetch('/admin/info').then(function(r){return r.json();}).then(function(j){
  var mTok=new URLSearchParams(location.search).get('setup')||'';
  if(j.setupOpen){MODE='setup';document.getElementById('tk').value=mTok;document.getElementById('hint').textContent=(mTok?'التهيئة الأولية — اختار كلمة السر الإدارية. تنتهي صلاحية الرابط بعد '+j.minutesLeft+' دقيقة.':'الرابط ناقص التوكن. اطلب رابط التهيئة من صاحب اللعبة.');document.getElementById('p2').style.display='block';document.getElementById('go').textContent='احفظ كلمة السر';if(!mTok)document.getElementById('go').disabled=true;}
  else if(j.hasAdmin){MODE='login';document.getElementById('hint').textContent='ادخل بكلمة السر الإدارية.';document.getElementById('go').textContent='دخول';}
  else {MODE='closed';document.getElementById('hint').textContent='مدة التهيئة خلصت. لازم إعادة تفعيل من صاحب اللعبة.';document.getElementById('go').textContent='مقفول';document.getElementById('go').disabled=true;}
}).catch(function(){document.getElementById('hint').textContent='مش قادر أوصل للسيرفر';});
document.getElementById('go').onclick=function(){
  var b=this; if(MODE==='closed') return;
  var p1=document.getElementById('p1').value, p2=document.getElementById('p2').value;
  var url = MODE==='setup' ? '/admin/setup' : '/admin/login';
  var body = MODE==='setup' ? {token:document.getElementById('tk').value, pass:p1, pass2:p2} : {pass:p1};
  document.getElementById('msg').textContent='';
  b.disabled=true;
  fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
  .then(function(r){return r.json().then(function(j){return {s:r.status,j:j};});})
  .then(function(x){
    b.disabled=false;
    if(x.s!==200||!x.j.token){
      var e=(x.j&&x.j.error)||'';
      var why=e==='locked'?'محاولات كتير — استنى ١٠ دقايق وجرب تاني'
        :e==='mismatch'?'الخانتين مش زي بعض — اكتب نفس الكلمة في الاتنين'
        :e==='short'?'كلمة السر قصيرة — ٨ حروف على الأقل'
        :e==='already-set'?'كلمة السر الإدارية اتحددت قبل كده — ادخل بيها من صفحة الدخول'
        :e==='bad-token'?'رابط التهيئة مش صح أو اتستخدم قبل كده'
        :e==='setup-expired'?'رابط التهيئة انتهت صلاحيته — اطلب رابط جديد'
        :e==='setup-disabled'?'التهيئة مقفولة — اطلب رابط جديد'
        :e==='bad-pass'?'كلمة السر غلط'
        :e==='no-token'?'لازم تدخل الأول'
        :'مش قادر أحفظ — جرب تاني';
      document.getElementById('msg').textContent=why;return;}
    T=x.j.token; document.getElementById('p1').value=''; document.getElementById('p2').value='';
    document.getElementById('hint').textContent='الأكواد — كل كود يظهر مرة واحدة بس.';
    return fetch('/admin/list',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({t:T})}).then(function(r){return r.json();}).then(function(j){
      var el=document.getElementById('out');
      if(!j.codes||!j.codes.length){el.textContent='مفيش أكواد';return;}
      el.innerHTML=j.codes.map(function(c){
        return '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #3a2b62;padding:6px 0">'
          +'<b style="direction:ltr" id="v-'+c.code+'">•••••</b>'
          +'<span style="opacity:.7;font-size:12px">'+(c.state==='used'?'اتستخدم':(c.state==='revealed'?'اتكشف قبل كده':'جديد'))+'</span>'
          +(c.state==='used'?'':'<button data-rv="'+c.code+'" style="padding:6px 10px;border-radius:9px;border:0;background:#7B3FF2;color:#fff;font-size:12px">اكشف</button>')
          +'</div>';
      }).join('');
      el.querySelectorAll('[data-rv]').forEach(function(b){
        b.onclick=function(){
          var c=b.getAttribute('data-rv');
          fetch('/admin/list',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({t:T,code:c})})
          .then(function(r){return r.json();})
          .then(function(o){
            if(o&&o.value){document.getElementById('v-'+c).textContent=o.value;b.remove();}
            else{b.textContent='مش متاح';}
          });
        };
      });
    });
  }).catch(function(){b.disabled=false;document.getElementById('msg').textContent='مش قادر أوصل للسيرفر';});
};
</script></div></body></html>`;
      return { status: 200, raw: page, type: 'text/html; charset=utf-8' };
    }

    if (path === '/admin/info') {
      return { status: 200, json: { hasAdmin: hasAdmin, setupOpen: !!setupOpen, minutesLeft: minutesLeft } };
    }

    if (path === '/admin/setup') {
      if (hasAdmin) return { status: 403, json: { error: 'already-set' } };
      /* توكن إعداد سري لمرة واحدة: متخزن على السيرفر كـhash بس، وبيتمسح أول ما كلمة السر تتحدد */
      const stHash = await getFlag('setup_token_hash');
      if (!stHash) return { status: 403, json: { error: 'setup-disabled' } };
      const stExp = Number(await getFlag('setup_exp') || 0);
      if (!(stExp > Date.now())) return { status: 403, json: { error: 'setup-expired' } };
      const tokIn = String(body.token || '');
      if (!tokIn || (await sha256hex(tokIn)) !== stHash) {
        await logEvent('admin-setup-badtoken', '', 'ip:' + ip);
        return { status: 403, json: { error: 'bad-token' } };
      }
      const p1 = String(body.pass || ''), p2 = String(body.pass2 || '');
      if (p1.length < 8) return { status: 400, json: { error: 'short' } };
      if (p1 !== p2) return { status: 400, json: { error: 'mismatch' } };
      const salt = randB64(16);
      const hash = await hashPin(p1, salt, 50000, 'admin');
      await setFlag('admin_salt', salt);
      await setFlag('admin_hash', hash);
      await setFlag('admin_set', String(Date.now()));
      await setFlag('setup_token_hash', '');
      await logEvent('admin-setup', '', 'ip:' + ip);
      const exp = Date.now() + 30 * 60000;
      const sig = await sha256hex('admin|' + exp + '|' + SERVER_SECRET);
      return { status: 200, json: { token: 'admin.' + exp + '.' + sig } };
    }

    if (path === '/admin/login') {
      if (!hasAdmin) return { status: 403, json: { error: 'not-set' } };
      if (!(await rateDb('adm:' + ip, 5, 600000))) {
        await logEvent('admin-locked', '', 'ip:' + ip);
        return { status: 429, json: { error: 'locked' } };
      }
      const p = String(body.pass || '');
      const salt = await getFlag('admin_salt');
      const hash = await getFlag('admin_hash');
      let ok = false;
      try { ok = (await hashPin(p, salt, 50000, 'admin')) === hash; } catch (e) { ok = false; }
      if (!ok) {
        await new Promise(function (r) { setTimeout(r, 400); });
        await logEvent('admin-login-fail', '', 'ip:' + ip);
        return { status: 403, json: { error: 'bad-pass' } };
      }
      await logEvent('admin-login-ok', '', 'ip:' + ip);
      const exp2 = Date.now() + 30 * 60000;
      const sig2 = await sha256hex('admin|' + exp2 + '|' + SERVER_SECRET);
      return { status: 200, json: { token: 'admin.' + exp2 + '.' + sig2 } };
    }

    if (path === '/admin/lock' || path === '/admin/unlock') {
      const t2 = String(body.t || '');
      const pp = t2.split('.');
      let okTok = false;
      if (pp.length === 3 && pp[0] === 'admin') {
        const ex = Number(pp[1]);
        okTok = (await sha256hex('admin|' + ex + '|' + SERVER_SECRET)) === pp[2] && ex > Date.now();
      }
      if (!okTok && t2) {
        /* توكن التهيئة لمرة واحدة بيقدر يفتح/يقفل لحد ما كلمة السر تتحدد */
        await ensureBetaSchema();
        const th = await getFlag('setup_token_hash');
        const tex = Number(await getFlag('setup_exp') || 0);
        okTok = !!th && tex > Date.now() && (await sha256hex(t2)) === th;
      }
      if (!okTok) return { status: 403, json: { error: 'no-token' } };
      if (path === '/admin/lock') {
        await breakerOn(Number(body.minutes || 30) * 60000, 'manual-admin', '');
        await logEvent('admin-lock', '', 'ip:' + ip);
      } else {
        await setFlag('breaker_until', '0');
        await setFlag('breaker_reason', '');
        await setFlag('reg_open', '1');
        await logEvent('admin-unlock', '', 'ip:' + ip);
      }
      return { status: 200, json: { ok: true, open: await regOpen() } };
    }

    if (path === '/admin/mint' || path === '/admin/audit') {
      const t3 = String(body.t || '');
      const p3 = t3.split('.');
      let ok3 = false;
      if (p3.length === 3 && p3[0] === 'admin') {
        const ex3 = Number(p3[1]);
        ok3 = (await sha256hex('admin|' + ex3 + '|' + SERVER_SECRET)) === p3[2] && ex3 > Date.now();
      }
      if (!ok3 && t3) {
        await ensureBetaSchema();
        const th3 = await getFlag('setup_token_hash');
        const tex3 = Number(await getFlag('setup_exp') || 0);
        ok3 = !!th3 && tex3 > Date.now() && (await sha256hex(t3)) === th3;
      }
      if (!ok3) return { status: 403, json: { error: 'no-token' } };
      if (path === '/admin/audit') {
        const ev = await q('SELECT kind, code, detail, ts FROM events ORDER BY ts DESC LIMIT 25');
        return { status: 200, json: { events: ev || [] } };
      }
      const nn = Math.max(1, Math.min(50, Number(body.n) || 10));
      const pref = body.test ? 'TST' : 'PB';
      await ensureBetaSchema();
      const made = [];
      for (let i = 0; i < nn; i++) {
        const c = pref + randCode(pref === 'TST' ? 8 : 10);
        try {
          await q('INSERT INTO invites(code, created) VALUES(?,?) ON CONFLICT DO NOTHING', [c, Date.now()]);
          made.push(c);
        } catch (e) {}
      }
      await logEvent('invite-mint', '', String(made.length) + ' ' + pref);
      return { status: 200, json: { codes: made } };
    }

    if (path === '/admin/list') {
      const t = String(body.t || '');
      const parts = t.split('.');
      if (parts.length !== 3 || parts[0] !== 'admin') return { status: 403, json: { error: 'no-token' } };
      const exp3 = Number(parts[1]);
      const sig3 = await sha256hex('admin|' + exp3 + '|' + SERVER_SECRET);
      if (sig3 !== parts[2] || !(exp3 > Date.now())) return { status: 403, json: { error: 'bad-token' } };
      await ensureBetaSchema();
      const wantCode = clean(body.code, 24).toUpperCase();
      if (wantCode) {
        /* الكشف بضغطة صريحة على كود واحد بس */
        const one = await q("SELECT code, used_at, revealed_at FROM invites WHERE code=? AND code NOT LIKE 'TST%'", [wantCode]);
        if (!one || !one.length) return { status: 404, json: { error: 'no-code' } };
        if (one[0].used_at) return { status: 409, json: { error: 'used' } };
        await q('UPDATE invites SET revealed_at=? WHERE code=?', [Date.now(), wantCode]);
        await logEvent('invite-revealed', '', 'one-time');
        return { status: 200, json: { code: wantCode, value: wantCode } };
      }
      const rows = await q("SELECT code, created, revealed_at, used_at FROM invites WHERE code NOT LIKE 'TST%' ORDER BY created ASC");
      const out = [];
      for (let i = 0; i < (rows || []).length; i++) {
        const r = rows[i];
        const st = r.used_at ? 'used' : (r.revealed_at ? 'revealed' : 'new');
        out.push({ code: r.code, state: st });
      }
      return { status: 200, json: { codes: out } };
    }
  }

  const tok0 = (req.headers.authorization || '').replace(/^Bearer /, '');
  /* القفل بيوقف التسجيل والمكافآت بس — اللعب الجاري ما بيتقطعش أبدًا */
  if (path === '/match/room' || path === '/match/finish') {
    let isOpen = true;
    try { isOpen = await regOpen(); } catch (e) { isOpen = false; }
    if (!isOpen) return { status: 503, json: { error: 'maintenance', msg: 'المكافآت متوقفة مؤقتًا للصيانة — اللعب شغال عادي' } };
  }
  const tok = await readToken(tok0);
  if (!tok) return { status: 401, json: { error: 'no-session' } };
  const code = tok.code;
  if (!(await rateDb('t:' + code, 90, 60000))) return { status: 429, json: { error: 'slow-down' } };

  /* ---------------- غرف اللعب: كلها بتمر من هنا ---------------- */
  if (path.indexOf('/room/') === 0) {
    /* تحويل المعرّفات لـhandles في القراءة بيتفعّل بس لما العميل يبعت hh:1 (نسخة جديدة) */
    const readHandles = Number(body.hh) === 1;
    const ns = clean(body.ns, 10) || 'hub';
    const rc = clean(body.code, 12).toUpperCase();
    if (!ROOM_NS[ns]) return { status: 400, json: { error: 'bad-ns' } };
    if (!ROOM_CODE.test(rc)) return { status: 400, json: { error: 'bad-code' } };
    const which = path.slice(6);
    if (which === 'get') {
      const r = await roomReq(ns, 'room-' + rc, 'GET');
      if (r.status !== 200 || !r.json) return { status: 404, json: null };
      const d = r.json;
      const members = Array.isArray(d.members) ? d.members : [];
      const mySeat = seatOfCode(d, code);
      if (members.indexOf(code) >= 0) {
        const outp = readHandles ? await roomPublic(d) : d;
        outp.you = { seat: mySeat, host: mySeat === 0 };
        return { status: 200, json: outp };
      }
      const seats = Array.isArray(d.seats) ? d.seats : [];
      const free = seats.length < 4 || seats.some(function (x) { return !x; });
      const iv = clean(body.iv, 32);
      /* الأربع ألعاب المفتوحة (دومينو/شطرنج/إكس-أو/ذاكرة) بتتعمل من غير invite، فالدخول بكود الغرفة بس
         وبيتسمح بيه قبل بدء الغرفة وفي وجود مقعد فاضي — والبذرة مش بتتبعت لغير الأعضاء */
      const openG = ['domino', 'chess', 'ttt', 'memory'].indexOf(String(d.g)) >= 0;
      const openJoin = openG && !d.invite && !d.started && free;
      if (!openJoin && (!d.invite || !iv || iv !== d.invite)) return { status: 403, json: { error: 'not-a-member' } };
      if (d.started || !free) return { status: 403, json: { error: 'not-a-member' } };
      const proj = { g: d.g, kind: d.kind, host: d.host, seats: seats, started: false, joinOnly: true, code: rc,
        seed: openJoin ? undefined : d.seed, invite: d.invite, lvl: d.lvl, created: d.created, exp: d.exp,
        you: { seat: mySeat >= 0 ? mySeat : nextSeatOf(d), host: false } };
      return { status: 200, json: (readHandles ? await roomPublic(proj) : proj) };
    }
    if (which === 'put' || which === 'create') {
      const doc = await roomCodes(body.doc);
      if (!doc || typeof doc !== 'object') return { status: 400, json: { error: 'bad-doc' } };
      const raw = JSON.stringify(doc);
      if (raw.length > 32000) return { status: 413, json: { error: 'doc-too-big' } };
      const cur = await roomReq(ns, 'room-' + rc, 'GET');
      const exists = cur.status === 200 && cur.json;
      if (exists) {
        const members = Array.isArray(cur.json.members) ? cur.json.members.slice() : [];
        const isMember = members.indexOf(code) >= 0;
        const seats = Array.isArray(doc.seats) ? doc.seats : [];
        const seatJoin = seats.some(function (x) { return x && x.id && String(x.id).toUpperCase().indexOf(code) >= 0; });
        /* غرف إكس-أو والدومينو بتستخدم host/guest مش مقاعد */
        const guestJoin = !!(doc.guest && String(doc.guest.id).toUpperCase() === code);
        const joining = seatJoin || guestJoin;
        const freeSeat = Array.isArray(cur.json.seats) ? cur.json.seats.some(function (x) { return !x; }) : !cur.json.guest;
        const iv = clean(body.iv, 32);
        const openG2 = ['domino', 'chess', 'ttt', 'memory'].indexOf(String(cur.json.g)) >= 0;
        const inviteOk = (!!cur.json.invite && iv === cur.json.invite) || (openG2 && !cur.json.invite);
        if (!isMember && !(joining && freeSeat && !cur.json.started && inviteOk)) return { status: 403, json: { error: 'not-a-member' } };
        if (!isMember) {
          members.push(code);
          /* الداخل بالدعوة بيبعت مقعده بس — نكمّل باقي الغرفة من اللي على السيرفر
             عشان ما يمسحش السييد ولا الحركات ولا مفتاح الدعوة */
          const keep = ['g', 'kind', 'host', 'seed', 'invite', 'exp', 'created', 'v', 'lvl', 'started', 'actions', 'res'];
          for (let ki = 0; ki < keep.length; ki++) {
            const kk = keep[ki];
            if (doc[kk] === undefined && cur.json[kk] !== undefined) doc[kk] = cur.json[kk];
          }
        }
        if (exists && (cur.json.g === 'ttt' || cur.json.g === 'domino' || cur.json.g === 'tarneeb' || cur.json.g === 'baloot')) {
          /* في إكس-أو الحقول دي بتتكتب من السيرفر بس — أي محاولة من العميل تتجاهل */
          const keepSrv = ['moves', 'log', 'turn', 'res', 'resBy', 'resN', 'resSeats', 'host', 'guest', 'seq', 'seed', 'g', 'kind', 'members', 'owner', 'invite'];
          const joiningGuest = !cur.json.guest && doc.guest && String(doc.guest.id).toUpperCase() === code;
          for (let si = 0; si < keepSrv.length; si++) {
            const kk = keepSrv[si];
            if (kk === 'guest' && joiningGuest) continue;
            if (cur.json[kk] !== undefined) doc[kk] = cur.json[kk]; else delete doc[kk];
          }
          /* المقاعد: بتتغير بس لما لاعب جديد يقعد في مقعد فاضي، وقبل ما الغرفة تبدأ */
          const curSeats = Array.isArray(cur.json.seats) ? cur.json.seats : null;
          const newSeats = Array.isArray(doc.seats) ? doc.seats : null;
          let seatOk = false;
          if (curSeats && newSeats && !cur.json.started && !cur.json.res) {
            const already = curSeats.some(function (x) { return x && String(x.id).toUpperCase() === code; });
            if (!already) {
              let diffs = 0, filledIdx = -1;
              for (let si2 = 0; si2 < 4; si2++) {
                const av = curSeats[si2] ? String(curSeats[si2].id).toUpperCase() : '';
                const bv = newSeats[si2] ? String(newSeats[si2].id).toUpperCase() : '';
                if (av !== bv) { diffs++; filledIdx = si2; }
              }
              if (diffs === 1 && filledIdx >= 0 && newSeats[filledIdx] && String(newSeats[filledIdx].id).toUpperCase() === code && !curSeats[filledIdx]) seatOk = true;
            }
          }
          if (!seatOk) { if (curSeats) doc.seats = curSeats; else delete doc.seats; }
        }
        doc.members = members;
        doc.owner = cur.json.owner || (cur.json.host && cur.json.host.id) || code;
        doc.invite = cur.json.invite || doc.invite;
      } else {
        doc.owner = code;
        doc.members = [code];
      }
      const r = await roomReq(ns, 'room-' + rc, 'POST', doc);
      return { status: r.status, json: { ok: r.status === 200 } };
    }
    if (which === 'append') {
      const seat = Number(body.seat);
      const act = body.act;
      if (!(seat >= 0 && seat <= 3) || !act || typeof act !== 'object') return { status: 400, json: { error: 'bad-act' } };
      const rg = await roomReq(ns, 'room-' + rc, 'GET');
      if (rg.status !== 200 || !rg.json) return { status: 404, json: { error: 'no-room' } };
      const mem = Array.isArray(rg.json.members) ? rg.json.members : [];
      if (mem.indexOf(code) < 0) return { status: 403, json: { error: 'not-a-member' } };
      /* الألعاب الموثقة بتمر على /room/move بس — ده المسار اللي بيتحقق من القواعد والنتيجة.
         /room/append بيكتب في نفس الـlog اللي الـreplay بيقرأ منه، فلو اتساب مفتوح
         أي عضو يقدر يزوّر حركة باسم أي مقعد. */
      const ad = rg.json;
      if (ad.g === 'ttt' || ad.g === 'tarneeb' || ad.g === 'baloot' || ad.g === 'domino') {
        return { status: 409, json: { error: 'use-room-move' } };
      }
      const aHost = ad.host && ad.host.id ? String(ad.host.id).toUpperCase() : '';
      const aGuest = ad.guest && ad.guest.id ? String(ad.guest.id).toUpperCase() : '';
      let mineSeat = -1;
      if (aHost && code === aHost) mineSeat = 0;
      else if (aGuest && code === aGuest) mineSeat = 1;
      else {
        const ssA = Array.isArray(ad.seats) ? ad.seats : [];
        for (let si = 0; si < ssA.length; si++) if (ssA[si] && String(ssA[si].id).toUpperCase() === code) { mineSeat = si; break; }
      }
      if (seat !== mineSeat && !seatIsFree(ad, seat, aHost, aGuest)) return { status: 403, json: { error: 'not-your-seat' } };
      /* الترتيب المضمون: كل غرفة عندها Durable Object واحد بيوزّع الأرقام لوحده */
      if (env && env.ROOM_SEQ) {
        try {
          const id = env.ROOM_SEQ.idFromName(ns + ':' + rc);
          const stub = env.ROOM_SEQ.get(id);
          const r = await stub.fetch('https://room-seq/append', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ns: ns, code: rc, seat: seat, act: act })
          });
          const j = await r.json().catch(function () { return null; });
          if (j) return { status: r.status, json: j };
          return { status: 502, json: { error: 'seq-empty' } };
        } catch (e) {
          console.error('seq failed, falling back to local lock', String(e && e.message || e));
        }
      }
      return await appendRoom(ns, rc, seat, act);
    }
  /* ---------------- نقلة موثقة: السيرفر بيتحقق وبيحسب النتيجة بنفسه ---------------- */
  if (path === '/room/move') {
    const ns = clean(body.ns, 10) || 'hub';
    const rc = clean(body.code, 12).toUpperCase();
    if (!ROOM_NS[ns] || !ROOM_CODE.test(rc)) return { status: 400, json: { error: 'bad-code' } };
    const g = clean(body.g, 16);
    const i = Number(body.i);
    return await withRoomLock(ns + ':' + rc, async function () {
      const r = await roomReq(ns, 'room-' + rc, 'GET');
      if (r.status !== 200 || !r.json) return { status: 404, json: { error: 'no-room' } };
      const doc = r.json;
      if (doc.g !== g) return { status: 400, json: { error: 'bad-game' } };
      const members = Array.isArray(doc.members) ? doc.members : [];
      if (members.indexOf(code) < 0) return { status: 403, json: { error: 'not-a-member' } };
      if (doc.res) return { status: 409, json: { error: 'over' } };
      const hostId = doc.host && doc.host.id ? String(doc.host.id).toUpperCase() : '';
      const guestId = doc.guest && doc.guest.id ? String(doc.guest.id).toUpperCase() : '';
      if (g === 'baloot') {
        let seatIdx = -1;
        if (code === hostId) seatIdx = 0;
        else if (code === guestId) seatIdx = 1;
        else {
          const ssB = Array.isArray(doc.seats) ? doc.seats : [];
          for (let si = 0; si < ssB.length; si++) if (ssB[si] && String(ssB[si].id).toUpperCase() === code) { seatIdx = si; break; }
        }
        if (seatIdx < 0) return { status: 403, json: { error: 'not-a-player' } };
        /* المقاعد الفاضية بيلعبها الكمبيوتر من العميل — لازم السيرفر يسمح للعضو يبعت الحركة
           باسم مقعد فاضي، وإلا الجولة بتقف عند أول مقعد من غير لاعب */
        {
          const claimB = Number(body.s);
          if (Number.isInteger(claimB) && claimB >= 0 && claimB < 4 && claimB !== seatIdx) {
            if (!seatIsFree(doc, claimB, hostId, guestId)) return { status: 403, json: { error: 'not-your-seat' } };
            seatIdx = claimB;
          }
        }
        doc.log = Array.isArray(doc.log) ? doc.log : [];
        const stb = balReplay(Number(doc.seed) || 0, doc.log);
        if (!stb) return { status: 409, json: { error: 'bad-history' } };
        if (stb.over) return { status: 409, json: { error: 'over' } };
        const actB = { k: clean(body.k, 8), s: seatIdx };
        let errB = null;
        if (actB.k === 'bid') {
          /* العميل بيبعت الاختيار في v (زي الطرنيب) — b للتوافق مع نسخة قديمة */
          const ch = body.b || body.v || { type: 'pass' };
          actB.b = { type: clean(ch.type, 8) };
          if (actB.b.type === 'suit') actB.b.suit = Number(ch.suit);
          errB = balBid(stb, seatIdx, actB.b);
        } else if (actB.k === 'play') {
          actB.c = { s: Number(body.c && body.c.s), r: Number(body.c && body.c.r) };
          errB = balPlay(stb, seatIdx, actB.c);
        } else errB = 'bad-action';
        if (errB) return { status: 409, json: { error: errB } };
        doc.log.push(actB);
        doc.turn = stb.turn;
        if (stb.over && stb.res) { doc.res = stb.res; doc.resBy = 'srv'; doc.resN = doc.log.length; doc.resSeats = (doc.seats || []).map(function (x) { return x ? String(x.id).toUpperCase() : ''; }); }
        doc.seq = (Number(doc.seq) || 0) + 1;
        const rawB = JSON.stringify(doc);
        if (rawB.length > 60000) return { status: 413, json: { error: 'doc-too-big' } };
        const wB = await roomReq(ns, 'room-' + rc, 'POST', doc);
        if (wB.status !== 200) return { status: 502, json: { error: 'write-failed' } };
        return { status: 200, json: { ok: true, n: doc.log.length, res: doc.res || null, turn: stb.turn, phase: stb.phase } };
      }
      if (g === 'tarneeb') {
        const mySeat = code === hostId ? 0 : (code === guestId ? 1 : -1);
        if (mySeat < 0) {
          const seatsNow = Array.isArray(doc.seats) ? doc.seats : [];
          let found = -1;
          for (let si = 0; si < seatsNow.length; si++) {
            if (seatsNow[si] && String(seatsNow[si].id).toUpperCase() === code) { found = si; break; }
          }
          if (found < 0) return { status: 403, json: { error: 'not-a-player' } };
        }
        let seatIdx = 0;
        if (code === hostId) seatIdx = 0;
        else if (code === guestId) seatIdx = 1;
        else {
          const seatsNow2 = Array.isArray(doc.seats) ? doc.seats : [];
          for (let si = 0; si < seatsNow2.length; si++) if (seatsNow2[si] && String(seatsNow2[si].id).toUpperCase() === code) { seatIdx = si; break; }
        }
        /* نفس السبب: مقعد فاضي = كمبيوتر، والمحرك على السيرفر لازم يقبل الحركة باسمه */
        {
          const claimT = Number(body.s);
          if (Number.isInteger(claimT) && claimT >= 0 && claimT < 4 && claimT !== seatIdx) {
            if (!seatIsFree(doc, claimT, hostId, guestId)) return { status: 403, json: { error: 'not-your-seat' } };
            seatIdx = claimT;
          }
        }
        doc.log = Array.isArray(doc.log) ? doc.log : [];
        const stt = tarReplay(Number(doc.seed) || 0, doc.log);
        if (!stt) return { status: 409, json: { error: 'bad-history' } };
        if (stt.over) return { status: 409, json: { error: 'over' } };
        const act = { k: clean(body.k, 8), s: seatIdx };
        let err = null;
        if (act.k === 'bid') { act.v = Number(body.v); err = tarBid(stt, seatIdx, act.v); }
        else if (act.k === 'trump') { act.su = Number(body.su); err = tarTrump(stt, seatIdx, act.su); }
        else if (act.k === 'play') {
          act.c = { s: Number(body.c && body.c.s), r: Number(body.c && body.c.r) };
          err = tarPlay(stt, seatIdx, act.c);
        } else err = 'bad-action';
        if (err) return { status: 409, json: { error: err } };
        doc.log.push(act);
        doc.turn = stt.turn;
        if (stt.over && stt.res) { doc.res = stt.res; doc.resBy = 'srv'; doc.resN = doc.log.length; doc.resSeats = (doc.seats || []).map(function (x) { return x ? String(x.id).toUpperCase() : ''; }); }
        doc.seq = (Number(doc.seq) || 0) + 1;
        const rawT = JSON.stringify(doc);
        if (rawT.length > 60000) return { status: 413, json: { error: 'doc-too-big' } };
        const wT = await roomReq(ns, 'room-' + rc, 'POST', doc);
        if (wT.status !== 200) return { status: 502, json: { error: 'write-failed' } };
        return { status: 200, json: { ok: true, n: doc.log.length, res: doc.res || null, turn: stt.turn, phase: stt.phase } };
      }
      if (g === 'domino') {
        const mySeat = code === hostId ? 0 : (code === guestId ? 1 : -1);
        if (mySeat < 0) return { status: 403, json: { error: 'not-a-player' } };
        doc.moves = Array.isArray(doc.moves) ? doc.moves : [];
        const st = domReplay(Number(doc.seed) || 0, doc.moves);
        if (!st) return { status: 409, json: { error: 'bad-history' } };
        if (st.over) return { status: 409, json: { error: 'over' } };
        const mv = { k: clean(body.k, 8), w: mySeat };
        if (mv.k === 'p') {
          const t = body.t;
          if (!Array.isArray(t) || t.length !== 2) return { status: 400, json: { error: 'bad-tile' } };
          mv.t = [Number(t[0]), Number(t[1])];
          mv.s = (body.s === 'R') ? 'R' : 'L';
        }
        const err = domApply(st, mv);
        if (err) return { status: 409, json: { error: err } };
        doc.moves.push(mv);
        doc.turn = st.turn;
        if (st.over && st.result) { doc.res = st.result; doc.resBy = 'srv'; doc.resN = doc.moves.length; doc.resSeats = (doc.seats || []).map(function (x) { return x ? String(x.id).toUpperCase() : ''; }); }
        doc.seq = (Number(doc.seq) || 0) + 1;
        const raw2 = JSON.stringify(doc);
        if (raw2.length > 60000) return { status: 413, json: { error: 'doc-too-big' } };
        const w2 = await roomReq(ns, 'room-' + rc, 'POST', doc);
        if (w2.status !== 200) return { status: 502, json: { error: 'write-failed' } };
        return { status: 200, json: { ok: true, n: doc.moves.length, res: doc.res || null, turn: st.turn } };
      }
      const mine = code === hostId ? 'X' : (code === guestId ? 'O' : '');
      if (!mine) return { status: 403, json: { error: 'not-a-player' } };
      if (doc.turn && doc.turn !== mine) return { status: 409, json: { error: 'not-your-turn' } };
      doc.moves = Array.isArray(doc.moves) ? doc.moves : [];
      if (!(i >= 0 && i <= 8) || i !== Math.floor(i)) return { status: 400, json: { error: 'bad-cell' } };
      for (let k = 0; k < doc.moves.length; k++) if (Number(doc.moves[k].i) === i) return { status: 409, json: { error: 'taken' } };
      doc.moves.push({ i: i, p: mine });
      const bd = ['', '', '', '', '', '', '', '', ''];
      doc.moves.forEach(function (m) { bd[Number(m.i)] = m.p; });
      const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      let res = null;
      for (let k = 0; k < lines.length; k++) {
        const a1 = lines[k][0], a2 = lines[k][1], a3 = lines[k][2];
        if (bd[a1] && bd[a1] === bd[a2] && bd[a1] === bd[a3]) res = bd[a1];
      }
      if (!res && bd.every(function (v) { return !!v; })) res = 'D';
      if (res) { doc.res = res; doc.resBy = 'srv'; doc.resN = doc.moves.length; } else doc.turn = mine === 'X' ? 'O' : 'X';
      doc.seq = (Number(doc.seq) || 0) + 1;
      const raw = JSON.stringify(doc);
      if (raw.length > 60000) return { status: 413, json: { error: 'doc-too-big' } };
      const w = await roomReq(ns, 'room-' + rc, 'POST', doc);
      if (w.status !== 200) return { status: 502, json: { error: 'write-failed' } };
      return { status: 200, json: { ok: true, n: doc.moves.length, res: doc.res || null, turn: doc.turn || null } };
    });
  }

    if (which === 'del') {
      const rg = await roomReq(ns, 'room-' + rc, 'GET');
      if (rg.status !== 200 || !rg.json) return { status: 404, json: { error: 'no-room' } };
      if (rg.json.owner && rg.json.owner !== code) return { status: 403, json: { error: 'not-owner' } };
      await roomReq(ns, 'room-' + rc, 'DELETE');
      return { status: 200, json: { ok: true } };
    }
    return { status: 404, json: { error: 'not-found' } };
  }

  /* اللاعب بيتعمل لوحده لو السجل مش موجود — مش 401 كدب */
  let me = null;
  try { me = await getPlayer(code); } catch (e) { me = null; }
  if (!me) me = await ensurePlayer(code, 'ضيف');
  if (!me) return { status: 503, json: { error: 'store-down' } };
  me.friends = me.friends || [];
  me.blocked = me.blocked || [];

  /* توكن قديم بعد إلغاء الجلسات = مرفوض فورًا */
  if ((Number(me.tv) || 0) !== tok.ep) return { status: 401, json: { error: 'revoked' } };

  /* إنهاء كل الجلسات + تدوير التوكن: الإصدار بيزيد فكل التوكنات القديمة تبطل،
     وصاحب الطلب بياخد توكن جديد على طول عشان اللعبة ما تقفش */
  if (path === '/pin/set') {
    const pin = String(body.pin || '');
    if (!/^\d{6,8}$/.test(pin)) return { status: 400, json: { error: 'bad-pin-format' } };
    if (!me.pin) {
      /* أول تفعيل للحماية لازم يكون من الجهاز الموثوق بتاع الحساب */
      const dvT = clean(body.dev, 80);
      if (!dvT) return { status: 403, json: { error: 'need-device' } };
      let firstDevT = '';
      try {
        await ensureDevSchema();
        const fdt = await q('SELECT dev FROM devices WHERE code=? ORDER BY created ASC LIMIT 1', [code]);
        firstDevT = fdt && fdt.length ? String(fdt[0].dev || '') : '';
      } catch (e) { firstDevT = ''; }
      if (firstDevT && firstDevT !== await sha256hex(dvT)) return { status: 403, json: { error: 'not-trusted-device' } };
    }
    if (me.pin) {
      const cur = String(body.cur || '');
      if (!cur) return { status: 403, json: { error: 'need-current-pin' } };
      const curOk = await verifyPinRec(me.pin, cur, code);
      if (!curOk) {
        await new Promise(function (r) { setTimeout(r, 300); });
        return { status: 403, json: { error: 'bad-current-pin' } };
      }
    }
    const salt = randB64(16);
    me.pin = { salt: salt, hash: await hashPin(pin, salt, 50000, code), iter: 50000, v: 2 };
    const rec = randCode(12);
    const rsalt = randB64(16);
    me.rec = { salt: rsalt, hash: await hashPin(rec, rsalt, 50000, code), iter: 50000, v: 2 };
    await putPlayer(me);
    const dvS = clean(body.dev, 80);
    if (dvS) {
      try {
        await ensureDevSchema();
        await q('INSERT INTO devices(code,dev,created,last) VALUES(?,?,?,?) ON CONFLICT(code,dev) DO UPDATE SET last=excluded.last', [code, await sha256hex(dvS), Date.now(), Date.now()]);
      } catch (e) {}
    }
    return { status: 200, json: { ok: true, recovery: rec, me: selfCard(me) } };
  }

  if (path === '/session/revoke') {
    me.tv = (Number(me.tv) || 0) + 1;
    await putPlayer(me);
    try { await ensureDevSchema(); await q('DELETE FROM devices WHERE code=?', [code]); } catch (e) {}
    return { status: 200, json: { ok: true, token: await makeToken(code, me.tv), tv: me.tv } };
  }

  if (path === '/me' && (!body.name && body.lvl == null)) {
    return { status: 200, json: { me: selfCard(me), friends: me.friends, blocked: me.blocked } };
  }

  if (path === '/me') {
    /* only the caller's own card, and never wallet fields */
    /* العميل يعدّل الاسم بس — النقط والمستوى والفوز بيتحسبوا على السيرفر */
    if (body.name != null) me.name = cleanName(body.name, 14) || me.name;
    await putPlayer(me);
    return { status: 200, json: { me: await selfCardStats(me) } };
  }

  /* ---------------- التذاكر: للعب الفردي وغير الموثق ---------------- */
  if (path === '/match/ticket') {
    const g = clean(body.g, 16);
    if (!g) return { status: 400, json: { error: 'bad-game' } };
    if (!(await rateDb('tk:' + code, 40, 3600000))) return { status: 429, json: { error: 'slow-down' } };
    try {
      await ensureTicketSchema();
      const tid = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      await q('INSERT INTO tickets(tid,code,g,ts,used) VALUES(?,?,?,?,0)', [tid, code, g, Date.now()]);
      return { status: 200, json: { tid: tid, ttl: 900000 } };
    } catch (e) {
      console.error('ticket failed', String((e && e.message) || e));
      return { status: 503, json: { error: 'store-down' } };
    }
  }

  /* ---------------- نتيجة ماتش فردي: بتذكرة صالحة، مرة واحدة، ومكافأة أقل ---------------- */
  if (path === '/match' || path === '/match/finish') {
    const tid = clean(body.tid, 48);
    const gid = clean(body.g, 16);
    if (!tid || !gid) return { status: 403, json: { error: 'need-ticket' } };
    if (!(await rateDb('m:' + code, 120, 3600000))) return { status: 429, json: { error: 'slow-down' } };
    try {
      await ensureTicketSchema();
      /* الاستهلاك ذرّي: نفس التذكرة ما تتصرفش مرتين */
      const claimed = await q('UPDATE tickets SET used=1 WHERE tid=? AND code=? AND g=? AND used=0 AND ts>=? RETURNING ts',
        [tid, code, gid, Date.now() - 900000]);
      if (!claimed.length) return { status: 403, json: { error: 'bad-ticket' } };
      const startedAt = Number(claimed[0].ts) || 0;
      const tooFast = (Date.now() - startedAt) < 5000;
      const cnt = await q('SELECT COUNT(*) AS n FROM matches WHERE code=? AND ts>=?', [code, Date.now() - 86400000]);
      const last24 = Number(cnt[0] && cnt[0].n) || 0;
      if (last24 >= 300 || tooFast) {
        return { status: 200, json: { ok: true, counted: false, reason: tooFast ? 'too-fast' : 'daily-cap', me: await selfCardStats(me), award: { pts: 0, coins: 0, xp: 0 } } };
      }
      const win = body.win === true;
      const rw = win ? { pts: 10, coins: 5, xp: 15 } : { pts: 2, coins: 2, xp: 5 };
      const ins = await q('INSERT INTO matches(code,mid,ts,pts,coins,xp,g,w) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING mid',
        [code, 't:' + tid, Date.now(), rw.pts, rw.coins, rw.xp, gid, win ? 1 : 0]);
      if (!ins.length) return { status: 200, json: { dup: true, me: await selfCardStats(me), award: { pts: 0, coins: 0, xp: 0 } } };
      const fresh = (await getPlayer(code)) || me;
      fresh.pts = (Number(fresh.pts) || 0) + rw.pts;
      fresh.wins = (Number(fresh.wins) || 0) + (win ? 1 : 0);
      fresh.xp = (Number(fresh.xp) || 0) + rw.xp;
      fresh.coins = (Number(fresh.coins) || 0) + rw.coins;
      fresh.lvl = 1 + Math.floor(fresh.xp / 100);
      await putPlayer(fresh);
      return { status: 200, json: { ok: true, counted: true, verified: false, me: await selfCardStats(fresh), award: rw } };
    } catch (e) {
      console.error('match failed', String((e && e.message) || e));
      return { status: 503, json: { error: 'store-down' } };
    }
  }

  /* ---------------- نتيجة موثقة: السيرفر يستنتجها من حالة الغرفة ---------------- */
  if (path === '/mon/report') {
    /* بلاغات فرق النتيجة: القفل بس لو النمط من ٣ لاعبين مختلفين أو أكتر في ساعة */
    const kind = clean(body.kind, 24);
    if (!kind) return { status: 400, json: { error: 'bad-kind' } };
    if (!(await rateDb('mon:' + code, 30, 60000))) return { status: 429, json: { error: 'slow-down' } };
    const detail = clean(body.detail, 300);
    await logEvent(kind, code, detail);
    /* بلاغات العميل بتتسجل بس — القفل قرار السيرفر، مش قرار اللاعب */
    return { status: 200, json: { ok: true } };
  }

  if (path === '/beta/status') {
    return { status: 200, json: { regOpen: await regOpen(), invitesLeft: await invitesLeft() } };
  }

  if (path === '/match/room') {
    const ns = clean(body.ns, 10) || 'hub';
    const rc = clean(body.room, 12).toUpperCase();
    if (!ROOM_NS[ns] || !ROOM_CODE.test(rc)) return { status: 400, json: { error: 'bad-code' } };
    {
      const pn = await getPlayer(code);
      if (pn && Number(pn.pen) > Date.now()) {
        const mins = Math.max(1, Math.ceil((Number(pn.pen) - Date.now()) / 60000));
        return { status: 403, json: { error: 'reward-paused', minutes: mins, msg: 'مكافآتك متوقفة ' + mins + ' دقيقة بسبب تكرار غير طبيعي — اللعب شغال عادي' } };
      }
    }
    if (!(await rateDb('mr:' + code, 60, 3600000))) return { status: 429, json: { error: 'slow-down' } };
    try {
      const r = await roomReq(ns, 'room-' + rc, 'GET');
      if (r.status !== 200 || !r.json) return { status: 404, json: { error: 'no-room' } };
      const doc = r.json;
      const members = Array.isArray(doc.members) ? doc.members : [];
      if (members.indexOf(code) < 0) return { status: 403, json: { error: 'not-a-member' } };
      const hostId = doc.host && doc.host.id ? String(doc.host.id).toUpperCase() : '';
      const guestId = doc.guest && doc.guest.id ? String(doc.guest.id).toUpperCase() : '';
      if (!doc.res) return { status: 409, json: { error: 'not-finished' } };
      if (doc.g === 'ttt' && doc.resBy !== 'srv') return { status: 409, json: { error: 'not-server-verified' } };
      /* النتيجة لازم تكون من السيرفر ومطابقة لعدد الحركات الحالي */
      if (doc.resBy === 'srv') {
        const acts = Array.isArray(doc.log) ? doc.log.length : (Array.isArray(doc.moves) ? doc.moves.length : 0);
        if (Number(doc.resN) !== acts) return { status: 409, json: { error: 'stale-result' } };
      }
      let winner = '';
      if (doc.g === 'ttt') {
        if (doc.res === 'X') winner = hostId;
        else if (doc.res === 'O') winner = guestId;
      } else if (doc.g === 'tarneeb') {
        if (doc.resBy !== 'srv') return { status: 409, json: { error: 'not-server-verified' } };
        /* الطرنيب ٤ لاعبين بشركاء: فريق 0 = المقاعد 0 و2، فريق 1 = المقاعد 1 و3 */
        let mySeat = -1;
        if (code === hostId) mySeat = 0;
        else if (code === guestId) mySeat = 1;
        else {
          const ss = Array.isArray(doc.resSeats) ? doc.resSeats : (Array.isArray(doc.seats) ? doc.seats.map(function (x) { return x ? String(x.id).toUpperCase() : ''; }) : []);
          for (let i = 0; i < ss.length; i++) {
            const idv = ss[i] && ss[i].id !== undefined ? String(ss[i].id).toUpperCase() : String(ss[i] || '');
            if (idv === code) { mySeat = i; break; }
          }
        }
        if (mySeat < 0) return { status: 403, json: { error: 'not-a-player' } };
        winner = (doc.res === 'W' + (mySeat % 2)) ? code : '__other__';
      } else if (doc.g === 'baloot') {
        if (doc.resBy !== 'srv') return { status: 409, json: { error: 'not-server-verified' } };
        let mySeatB = -1;
        if (code === hostId) mySeatB = 0;
        else if (code === guestId) mySeatB = 1;
        else {
          const ss2 = Array.isArray(doc.resSeats) ? doc.resSeats : (Array.isArray(doc.seats) ? doc.seats.map(function (x) { return x ? String(x.id).toUpperCase() : ''; }) : []);
          for (let i = 0; i < ss2.length; i++) {
            const idv2 = ss2[i] && ss2[i].id !== undefined ? String(ss2[i].id).toUpperCase() : String(ss2[i] || '');
            if (idv2 === code) { mySeatB = i; break; }
          }
        }
        if (mySeatB < 0) return { status: 403, json: { error: 'not-a-player' } };
        winner = (doc.res === 'W' + (mySeatB % 2)) ? code : '__other__';
      } else if (doc.g === 'domino') {
        if (doc.resBy !== 'srv') return { status: 409, json: { error: 'not-server-verified' } };
        if (doc.res === 'W0') winner = hostId;
        else if (doc.res === 'W1') winner = guestId;
      } else {
        return { status: 501, json: { error: 'not-verified-game' } };
      }
      const iWin = winner === code;
      const draw = !winner;
      await ensureMatchSchema();
      const ins = await q('INSERT INTO matches(code,mid,ts,pts,coins,xp,g,w) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING mid',
        [code, 'r:' + ns + ':' + rc, Date.now(), iWin ? 30 : (draw ? 10 : 5), iWin ? 15 : (draw ? 5 : 5), iWin ? 40 : (draw ? 15 : 10), String(doc.g || ''), iWin ? 1 : 0]);
      if (!ins.length) {
        const rk = ns + ':' + rc;
        await logEvent('dup-reward', code, rk);
        /* العقوبة على اللاعب نفسه بس: ٢٠ تكرار في ١٠ دقايق = مكافآته تتوقف ١٥ دقيقة.
           اللعبة والتسجيل وباقي اللاعبين ما بيتأثروش خالص. */
        const dm = await dupMine(code);
        if (dm >= 20) {
          const pp0 = (await getPlayer(code)) || me;
          pp0.pen = Date.now() + 15 * 60000;
          try { await putPlayer(pp0); } catch (e) {}
          await logEvent('player-penalty', code, 'dup-flood ' + dm);
        }
        return { status: 200, json: { dup: true, verified: true, me: await selfCardStats(me) } };
      }
      const fresh = (await getPlayer(code)) || me;
      const add = iWin ? { pts: 30, coins: 15, xp: 40 } : (draw ? { pts: 10, coins: 5, xp: 15 } : { pts: 5, coins: 5, xp: 10 });
      fresh.pts = (Number(fresh.pts) || 0) + add.pts;
      fresh.wins = (Number(fresh.wins) || 0) + (iWin ? 1 : 0);
      fresh.xp = (Number(fresh.xp) || 0) + add.xp;
      fresh.coins = (Number(fresh.coins) || 0) + add.coins;
      fresh.lvl = 1 + Math.floor(fresh.xp / 100);
      await putPlayer(fresh);
      return { status: 200, json: { ok: true, verified: true, win: iWin, draw: draw, me: await selfCardStats(fresh), award: add } };
    } catch (e) {
      console.error('match/room failed', String((e && e.message) || e));
      return { status: 503, json: { error: 'store-down' } };
    }
  }

  /* ---------------- الترتيب: اسم ونتيجة وبس، من عندنا ---------------- */
  if (path === '/board') {
    if (!(await rateDb('b:' + code, 60, 3600000))) return { status: 429, json: { error: 'slow-down' } };
    try {
      const best = new Map();
      function add(n, sc) {
        const nm = String(n || '').trim().slice(0, 20);
        const v = Number(sc) || 0;
        if (!nm || v <= 0) return;
        const k = nm.toLowerCase();
        if (!best.has(k) || best.get(k) < v) best.set(k, v);
      }
      /* القديم: قسم مستقل للعرض بس، من غير ربط بحساب */
      const legacy = [];
      try {
        const leg = await q('SELECT n, s FROM legacy_board ORDER BY s DESC LIMIT 100', []);
        for (let i = 0; i < leg.length; i++) {
          const nm = String(leg[i].n || '').trim().slice(0, 20);
          if (!nm) continue;
          legacy.push({ n: nm, s: Number(leg[i].s) || 0 });
        }
      } catch (e) { console.error('legacy board read failed', String((e && e.message) || e)); }
      /* الجديد: من سجلات اللاعبين، من غير حسابات الاختبار */
      const rows = await q('SELECT code, data FROM players ORDER BY updated DESC LIMIT 3000', []);
      const TESTNAME = { 'x': 1, 'rl': 1, 'zz': 1, 'فحص': 1, 'ترتيب': 1, 'توكن': 1, 'اقتصاد': 1, 'اختبار': 1 };
      const TESTPFX = ['TEST', 'CHK', 'TTTCHK', 'MIGCHK', 'SCORECHK', 'BRDCHK', 'REVCHK', 'BOARDCHK', 'RLC0DE', 'RLTEST', 'VERIFY', 'SEC'];
      for (let i = 0; i < rows.length; i++) {
        let p = null;
        try { p = JSON.parse(rows[i].data); } catch (e) { p = null; }
        if (!p || !p.name) continue;
        if (Number(p.test) === 1) continue;
        const cid = String(rows[i].code || '').toUpperCase();
        let isTest = false;
        for (let k = 0; k < TESTPFX.length; k++) { if (cid.indexOf(TESTPFX[k]) === 0) { isTest = true; break; } }
        if (isTest) continue;
        add(String(p.name).trim(), p.pts);
      }
      const out = [];
      best.forEach(function (v, k) { out.push({ n: k, s: v }); });
      out.sort(function (a, b) { return b.s - a.s; });
      return { status: 200, json: { rows: out.slice(0, 50), legacy: legacy } };
    } catch (e) {
      console.error('board failed', String((e && e.message) || e));
      return { status: 503, json: { error: 'store-down' } };
    }
  }

  if (path === '/friends') {
    const out = [];
    const mineBlocked = me.blocked || [];
    for (const f of me.friends.slice(0, 50)) {
      if (mineBlocked.indexOf(f) >= 0) continue;
      const p = await getPlayer(f);
      if (!p) continue;
      if ((p.blocked || []).indexOf(code) >= 0) continue;
      out.push(publicCard(p));
    }
    return { status: 200, json: { friends: out } };
  }

  if (path === '/inbox') {
    const box = await getInbox(code);
    return { status: 200, json: { items: box.items } };
  }

  if (path === '/friend/request') {
    if (!(await rateDb('rq:' + code, 20, 3600000))) return { status: 429, json: { error: 'too-many-requests' } };
    const to = await resolveCode(body.to);
    const idem = clean(body.idem, 64);
    if (!CODE_RE.test(to)) return { status: 400, json: { error: 'bad-code' } };
    if (to === code) return { status: 400, json: { error: 'self' } };
    if (me.blocked.indexOf(to) >= 0) return { status: 403, json: { error: 'blocked' } };
    const target = await getPlayer(to);
    if (!target) return { status: 404, json: { error: 'no-player' } };
    if ((target.blocked || []).indexOf(code) >= 0) return { status: 403, json: { error: 'blocked' } };
    if (me.friends.indexOf(to) >= 0) return { status: 409, json: { error: 'already-friends' } };
    const box = await getInbox(to);
    const dup = box.items.some(function (it) { return it.id === idem && it.from && it.from.code === code; });
    if (!dup) {
      box.items.push({ id: idem || (code + '-' + Date.now()), k: 'req', from: publicCard(me), fromCode: code, at: Date.now() });
      await putInbox(to, box.items);
    }
    return { status: 200, json: { ok: true, duplicate: dup } };
  }

  if (path === '/friend/accept' || path === '/friend/reject') {
    body.from = await resolveCode(body.from);
    const from = clean(body.from, 32).toUpperCase();
    if (!CODE_RE.test(from)) return { status: 400, json: { error: 'bad-code' } };
    const box = await getInbox(code);
    const item = box.items.filter(function (it) { return it.k === 'req' && ((it.fromCode && it.fromCode === from) || (it.from && it.from.code === from)); })[0];
    if (!item) return { status: 404, json: { error: 'no-request' } };

    if (path === '/friend/reject') {
      box.items = box.items.filter(function (it) { return it !== item; });
      await putInbox(code, box.items);
      return { status: 200, json: { ok: true, rejected: true } };
    }

    /* القبول لازم يكون ذرّي: نكتب عند الطرف التاني الأول، ولو كتابتنا فشلت نرجّع اللي كتبناه */
    const other = await getPlayer(from);
    if (!other) return { status: 404, json: { error: 'no-player' } };
    other.friends = other.friends || [];
    const otherHad = other.friends.indexOf(code) >= 0;
    let wroteOther = false;
    try {
      if (!otherHad) { other.friends.push(code); await putPlayer(other); wroteOther = true; }
    } catch (e) {
      return { status: 502, json: { error: 'partial-write', side: 'other', retry: true } };
    }
    try {
      if (process.env.FAIL_SECOND_WRITE === '1') throw new Error('injected-second-write-failure');
      if (me.friends.indexOf(from) < 0) { me.friends.push(from); await putPlayer(me); }
    } catch (e) {
      if (wroteOther) {
        try { other.friends = other.friends.filter(function (c) { return c !== code; }); await putPlayer(other); }
        catch (e2) { /* rollback failed: the retry below will finish the job */ }
      }
      return { status: 502, json: { error: 'partial-write', side: 'me', retry: true } };
    }
    /* الاتنين اتكتبوا — نشيل الطلب من الصندوق ونبعت إشعار القبول */
    box.items = box.items.filter(function (it) { return it !== item; });
    await putInbox(code, box.items);
    try {
      const ob = await getInbox(from);
      const already = ob.items.some(function (it) { return it.k === 'acc' && it.from && it.from.code === code; });
      if (!already) {
        ob.items.push({ id: 'acc-' + code + '-' + Date.now(), k: 'acc', from: publicCard(me), at: Date.now() });
        await putInbox(from, ob.items);
      }
    } catch (e) { /* الإشعار مش حرج: الصداقة اتكتبت عند الطرفين */ }
    return { status: 200, json: { ok: true, accepted: true } };
  }

  if (path === '/friend/invite') {
    const to = await resolveCode(body.to);
    const room = clean(body.room, 16).toUpperCase();
    const g = clean(body.g, 16) || 'quiz';
    if (!CODE_RE.test(to) || !room) return { status: 400, json: { error: 'bad-input' } };
    if (!(await rateDb('inv:' + code, 20, 3600000))) return { status: 429, json: { error: 'slow-down' } };
    if ((me.blocked || []).indexOf(to) >= 0) return { status: 403, json: { error: 'blocked' } };
    let target = null;
    try { target = await getPlayer(to); } catch (e) { target = null; }
    if (target && Array.isArray(target.blocked) && target.blocked.indexOf(code) >= 0) return { status: 403, json: { error: 'blocked' } };
    if (me.friends.indexOf(to) < 0) return { status: 403, json: { error: 'not-a-friend' } };
    const box = await getInbox(to);
    box.items.push({ id: 'inv-' + code + '-' + room, k: 'inv', from: publicCard(me), at: Date.now(), room: room, g: g });
    await putInbox(to, box.items);
    return { status: 200, json: { ok: true } };
  }

  if (path === '/friend/remove') {
    const who = await resolveCode(body.code);
    me.friends = me.friends.filter(function (c) { return c !== who; });
    await putPlayer(me);
    return { status: 200, json: { ok: true } };
  }

  if (path === '/friend/block') {
    const who = await resolveCode(body.code);
    if (!CODE_RE.test(who)) return { status: 400, json: { error: 'bad-code' } };
    if (me.blocked.indexOf(who) < 0) me.blocked.push(who);
    me.friends = me.friends.filter(function (c) { return c !== who; });
    await putPlayer(me);
    return { status: 200, json: { ok: true } };
  }

  if (path === '/friend/unblock') {
    const who = await resolveCode(body.code);
    me.blocked = me.blocked.filter(function (c) { return c !== who; });
    await putPlayer(me);
    return { status: 200, json: { ok: true } };
  }

  return { status: 404, json: { error: 'not-found' } };
}

    mod.handle = handle;
    mod.appendRoom = appendRoom;
  })();
  return mod;
}

/* ---------- Durable Object: ترتيب /room/append لكل غرفة ----------
   نسخة واحدة لكل غرفة، والطلبات بتتصفّ في طابور جوه الكائن، فالقراءة
   والتوزيع والكتابة بيتمّوا واحد ورا التاني — مفيش رقم بيتكرر. */
export class RoomSeq {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.mod = null;
    this.q = Promise.resolve();
  }
  async fetch(request) {
    let body = {};
    try {
      const cl = Number(request.headers.get('content-length') || 0);
      if (cl > 8192) return new Response(JSON.stringify({ error: 'too-big' }), { status: 413, headers: Object.assign({ 'Content-Type': 'application/json' }, cors) });
      const rawTxt = await request.text();
      if (rawTxt.length > 8192) return new Response(JSON.stringify({ error: 'too-big' }), { status: 413, headers: Object.assign({ 'Content-Type': 'application/json' }, cors) });
      body = rawTxt ? JSON.parse(rawTxt) : {};
    } catch (e) { body = {}; }
    const ns = String(body.ns || 'hub');
    const code = String(body.code || '').toUpperCase();
    const seat = Number(body.seat);
    const act = body.act;
    if (!code || !(seat >= 0 && seat <= 3) || !act || typeof act !== 'object') {
      return new Response(JSON.stringify({ error: 'bad-act' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }
    const self = this;
    const run = async function () {
      if (!self.mod) self.mod = boot(self.env);
      return await self.mod.appendRoom(ns, code, seat, act);
    };
    const p = this.q.then(run, run);
    this.q = p.then(function () {}, function () {});
    let out;
    try {
      out = await p;
    } catch (e) {
      return new Response(JSON.stringify({ error: 'seq-failed', detail: String(e && e.message || e).slice(0, 200) }), { status: 502, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify(out.json), { status: out.status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
}

export default {
  async fetch(request, env) {
    if (!booted) {
      try {
        const g = globalThis;
        g.process = g.process || {};
        g.process.env = env || {};
        booted = boot(env);
      } catch (e) {
        return new Response(JSON.stringify({ error: 'boot', detail: String(e && (e.stack || e.message) || e).slice(0, 500) }), { status: 500, headers: { 'Content-Type': 'application/json' } });
      }
    }
    const url = new URL(request.url);
    const origin = request.headers.get('origin') || '';
    const ALLOWED = ['https://fliptherule.github.io', 'http://127.0.0.1:8787', 'http://localhost:8787'];
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED.indexOf(origin) >= 0 ? origin : 'https://fliptherule.github.io',
      'Vary': 'Origin',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let body = {};
    try {
      if (request.method === 'GET') { body = {}; }
      else {
        const cl = Number(request.headers.get('content-length') || 0);
        if (cl > 8192) return new Response(JSON.stringify({ error: 'too-big' }), { status: 413, headers: Object.assign({ 'Content-Type': 'application/json' }, cors) });
        const rawTxt = await request.text();
        if (rawTxt.length > 8192) return new Response(JSON.stringify({ error: 'too-big' }), { status: 413, headers: Object.assign({ 'Content-Type': 'application/json' }, cors) });
        const ct = String(request.headers.get('content-type') || '');
        if (ct.indexOf('application/x-www-form-urlencoded') >= 0) {
          body = {};
          const ps = new URLSearchParams(rawTxt);
          ps.forEach(function (v, k) { body[k] = v; });
        } else {
          body = rawTxt ? JSON.parse(rawTxt) : {};
        }
      }
    } catch (e) { body = {}; }
    const path = (url.pathname || '/').replace(/\/+$/, '') || '/';
    const ip = (request.headers.get('cf-connecting-ip') || 'x');
    const reqLike = { headers: { 'x-forwarded-for': ip, authorization: request.headers.get('authorization') || '' }, socket: { remoteAddress: ip }, qs: url.search || '', method: request.method };
    const t0 = Date.now();
    /* معرّف عملية لكل نداء: بيتسجل مع أي خطأ ويرجع للعميل — بيه يوصف المشكلة من غير تفاصيل */
    const op = 'op-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    try {
      const out = await booted.handle(path, body, reqLike);
      console.log(path + ' ' + out.status + ' ' + (Date.now() - t0) + 'ms');
      if (out.raw !== undefined) {
        return new Response(String(out.raw), { status: out.status, headers: Object.assign({ 'Content-Type': out.type || 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }, cors) });
      }
      let payload = out.json;
      if (out.status >= 500) {
        await logEvent('server-error', '', op + ' ' + path + ' ' + out.status);
        try { payload = Object.assign({}, out.json || {}, { op: op }); } catch (e) { payload = out.json; }
      }
      return new Response(JSON.stringify(payload), { status: out.status, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, cors) });
    } catch (e) {
      const det = String(e && (e.stack || e.message) || e).slice(0, 300);
      console.log(path + ' 502 ' + det);
      await logEvent('server-error', '', op + ' ' + path + ' ' + det);
      return new Response(JSON.stringify({ error: 'حصل خطأ، جرب تاني', op: op }), { status: 502, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors) });
    }
  }
};
