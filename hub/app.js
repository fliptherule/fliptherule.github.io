/* ================= PlayBox core ================= */
(function () {
  'use strict';

  var GAMES = [];
  var BY_ID = {};
  var SKEY = 'playbox.v1';
  var LB_KEY = 'playbox.lb.v1';
  var LB_URL = 'https://mantledb.sh/v2/ftr-board-d0lavz35/board';
  var XP_PER_LEVEL = 100;
  var BUILD = 'v2027.01.01.247000';
  var BUILT_AT = '2027-01-01 14:40';

  var CUBE_ART =
    '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="url(#fgbg)"/>' +
    '<defs><linearGradient id="fgbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8B5CF6"/><stop offset="1" stop-color="#4620A8"/></linearGradient></defs>' +
    '<circle cx="126" cy="18" r="30" fill="#fff" opacity=".10"/>' +
    '<ellipse cx="80" cy="88" rx="18" ry="3.6" fill="rgba(0,0,0,.28)"/>' +
    '<polygon points="62,38 74,26 100,26 88,38" fill="#C9B6FF"/>' +
    '<polygon points="88,38 100,26 100,60 88,72" fill="#5B2BD6"/>' +
    '<rect x="62" y="38" width="26" height="34" rx="6" fill="#B9A6FF"/>' +
    '<circle cx="71" cy="55" r="2.6" fill="#2A1B6B"/><circle cx="79" cy="55" r="2.6" fill="#2A1B6B"/>' +
    '<path d="M70 62 q5 4 10 0" stroke="#2A1B6B" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    '</svg>';

  var FLIP = {
    id: 'flip', title: 'FLIP THE RULE', line: 'عكس اللي شوفته',
    unit: 'نقطة', external: '../game6.html', art: CUBE_ART, live: true, icon: '🎮'
  };

  var META = {
    flip: { tone: 't-violet', cat: 'سرعة' },
    g2048: { tone: 't-amber', cat: 'ألغاز' },
    ttt: { tone: 't-blue', cat: 'ذكاء' },
    memory: { tone: 't-pink', cat: 'ذكاء' },
    quiz: { tone: 't-red', cat: 'ألغاز' },
    chess: { tone: 't-cyan', cat: 'ذكاء' },
    emoji: { tone: 't-blue', cat: 'ألغاز' },
    tarneeb: { tone: 't-violet', cat: 'ذكاء' },
    concan: { tone: 't-pink', cat: 'ذكاء' },
    baloot: { tone: 't-amber', cat: 'ذكاء' }
  };

  /* ---------------- storage ---------------- */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) {}
    if (!s || typeof s !== 'object') s = {};
    s.bests = s.bests || {};
    s.plays = s.plays || {};
    s.total = s.total || 0;
    s.coins = s.coins || 0;
    s.xp = s.xp || 0;
    s.recent = s.recent || [];
    s.tx = s.tx || [];
    s.social = s.social || { friends: [], out: [], in: [], blocked: [], reports: [] };
    s.rooms = s.rooms || [];
    s.wins = s.wins || {};
    s.matches = s.matches || [];
    s.srv = s.srv || null;   /* إحصائيات الحساب من السيرفر: ماتشات/فوز/ألعاب */
    if (!s.player || typeof s.player !== 'object') {
      s.player = { id: 'guest-' + Math.random().toString(36).slice(2, 10), kind: 'guest', name: 'ضيف', avatar: '', since: Date.now(), linkedTo: null, fresh: true };
    }
    if (!s.player.name) s.player.name = 'ضيف';
    s.day = s.day || { d: todayKey(), n: 0, claimed: false };
    if (s.day.d !== todayKey()) s.day = { d: todayKey(), n: 0, claimed: false };
    return s;
  }
  function save() {
    if (window.__pbFailSave) { window.__pbFailSave = false; return false; }   // test hook: simulates a dropped write
    try { localStorage.setItem(SKEY, JSON.stringify(state)); return true; }
    catch (e) { return false; }
  }
  var state = load();

  function level() {
    if (!state.lvl) state.lvl = Math.floor((state.xp || 0) / XP_PER_LEVEL) + 1;
    return state.lvl;
  }
  function xpInLevel() { return state.xp % XP_PER_LEVEL; }
  function totalWins() { var n = 0, k; for (k in state.wins) if (state.wins.hasOwnProperty(k)) n += state.wins[k]; return n; }
  /* الأرقام اللي بتتعرض للاعب = أرقام السيرفر. أرقام الجهاز بس لما السيرفر ما يردش */
  function srvOk() { return !!(state.srv && typeof state.srv.m === 'number'); }
  function cntMatches() { return srvOk() ? state.srv.m : state.total; }
  function cntWins() { return srvOk() && typeof state.srv.wins === 'number' ? state.srv.wins : totalWins(); }
  function cntGames() {
    /* السيرفر بيعدّ الألعاب من الماتشات الجديدة بس — لو عنده ماتشات قديمة من غير نوع لعبة،
       بنعرض عدد الجهاز بدل ما نطلع صفر غلط */
    if (srvOk() && typeof state.srv.gm === 'number' && state.srv.gm > 0) return state.srv.gm;
    return Object.keys(state.bests).length;
  }
  function relTime(ts) {
    var d = Math.floor((Date.now() - ts) / 1000);
    function ar(n, one, two, few, many) {
      if (n === 1) return one;
      if (n === 2) return two;
      if (n >= 3 && n <= 10) return n + ' ' + few;
      return n + ' ' + many;
    }
    if (d < 60) return 'دلوقتي';
    if (d < 3600) return 'من ' + ar(Math.floor(d / 60), 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة');
    if (d < 86400) return 'من ' + ar(Math.floor(d / 3600), 'ساعة', 'ساعتين', 'ساعات', 'ساعة');
    if (d < 604800) return 'من ' + ar(Math.floor(d / 86400), 'يوم', 'يومين', 'أيام', 'يوم');
    var dt = new Date(ts);
    return dt.getDate() + '/' + (dt.getMonth() + 1);
  }
  function avaHTML(cls) {
    var a = state.player.avatar;
    if (a) return '<span class="' + cls + ' hasimg"><img src="' + a + '" alt=""></span>';
    return '<span class="' + cls + '">' + (state.player.name || 'ض').trim().charAt(0) + '</span>';
  }

  function bestOf(id) {
    var b = state.bests[id];
    return b && typeof b.v === 'number' ? b.v : null;
  }
  function recordBest(id, score, lowerIsBetter) {
    var b = bestOf(id);
    var better = b === null || (lowerIsBetter ? score < b : score > b);
    if (better) { state.bests[id] = { v: score, at: Date.now() }; save(); }
    return better;
  }
  function addPlay(id) {
    state.plays[id] = (state.plays[id] || 0) + 1;
    state.total += 1;
    state.recent = [id].concat(state.recent.filter(function (x) { return x !== id; })).slice(0, 6);
    state.day.n += 1;
    if (state.day.n >= 3 && !state.day.claimed) {
      state.day.claimed = true;
      state.coins += 50;
      toast('خلصت تحدي اليوم · +50 عملة ★');
    }
    save();
    paintHeader();
  }

  /* نص آمن للعرض: أي اسم جاي من السيرفر بيتعرض كنص مش HTML */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* توحيد الأرقام: ٢٠٤٨ و 2048 يبقوا نفس الحاجة في البحث */
  function normDigits(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }
  function normText(s) { return normDigits(s).toLowerCase().trim(); }

  /* ---------------- format ---------------- */
  function fmt(score, g) {
    if (score === null || score === undefined) return '—';
    var unit = (g && g.unit) || 'نقطة';
    if (unit === 'ms') return Math.round(score) + ' مللي';
    if (unit === 'ثانية') return (Math.round(score * 10) / 10) + ' ث';
    if (unit === 'حركة') return score + ' حركة';
    return String(Math.round(score)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* ---------------- guest vs account (atomic, retryable) ---------------- */
  var LINK_RE = /^[A-Za-z0-9_-]{6,64}$/;
  function txFind(id) {
    for (var i = 0; i < state.tx.length; i++) if (state.tx[i].id === id) return state.tx[i];
    return null;
  }
  function mergeInto(target) {
    // pure merge: keeps every result, never re-adds a reward
    var out = JSON.parse(JSON.stringify(target));
    out.bests = out.bests || {};
    var k;
    for (k in state.bests) {
      if (!state.bests.hasOwnProperty(k)) continue;
      var a = state.bests[k], b = out.bests[k];
      if (!b || (a && a.v > b.v)) out.bests[k] = a;
    }
    out.wins = out.wins || {};
    for (k in state.wins) if (state.wins.hasOwnProperty(k)) out.wins[k] = (out.wins[k] || 0) + state.wins[k];
    out.plays = out.plays || {};
    for (k in state.plays) if (state.plays.hasOwnProperty(k)) out.plays[k] = (out.plays[k] || 0) + state.plays[k];
    out.matches = out.matches || [];
    var seen = {};
    out.matches.forEach(function (m) { if (m && m.id) seen[m.id] = 1; });
    state.matches.forEach(function (m) { if (m && m.id && !seen[m.id]) { out.matches.push(m); seen[m.id] = 1; } });
    out.matches.sort(function (x, y) { return (y.t || 0) - (x.t || 0); });
    out.matches = out.matches.slice(0, 20);
    out.total = (out.total || 0) + state.total;
    // wallet is carried over, never doubled: take the larger balance
    out.coins = Math.max(out.coins || 0, state.coins || 0);
    out.xp = Math.max(out.xp || 0, state.xp || 0);
    out.recent = (out.recent && out.recent.length) ? out.recent : state.recent;
    out.day = out.day || state.day;
    return out;
  }
  function linkGuestToAccount(opts) {
    opts = opts || {};
    var guestId = opts.guestId, accountId = opts.accountId;
    if (!guestId || !accountId) return { ok: false, reason: 'missing-ids', retryable: false };
    if (!LINK_RE.test(accountId)) return { ok: false, reason: 'bad-account-id', retryable: false };
    // 1) the guest session must really be this guest
    var currentGuest = state.player.guestId || (state.player.kind === 'guest' ? state.player.id : null);
    if (!currentGuest || currentGuest !== guestId) {
      return { ok: false, reason: 'guest-mismatch', retryable: false };
    }
    // 2) the target account must be the one we were asked to link
    if (state.player.accountId && state.player.accountId !== accountId) {
      return { ok: false, reason: 'already-linked-to-other-account', retryable: false };
    }
    // 3) exactly one transaction per (guest, account) pair
    var txId = 'link:' + guestId + ':' + accountId;
    var prev = txFind(txId);
    if (prev && prev.status === 'done') return { ok: true, already: true, txId: txId };

    var snapshot = JSON.parse(JSON.stringify(state));
    try {
      var entry = prev || { id: txId, kind: 'link', at: Date.now() };
      entry.status = 'pending';
      entry.at = entry.at || Date.now();
      entry.tries = (entry.tries || 0) + 1;
      if (!prev) state.tx.push(entry);

      // base = the account's own state when we have one, else the guest state itself
      var merged = opts.accountState ? mergeInto(opts.accountState) : JSON.parse(JSON.stringify(state));

      merged.tx = JSON.parse(JSON.stringify(state.tx));
      merged.tx.forEach(function (t) { if (t.id === txId) { t.status = 'done'; t.doneAt = Date.now(); } });

      merged.player = merged.player || {};
      merged.player.guestId = guestId;
      merged.player.accountId = accountId;
      merged.player.id = accountId;          // account becomes the primary identity
      merged.player.kind = 'account';
      merged.player.linkedAt = Date.now();
      merged.player.name = merged.player.name || state.player.name;
      merged.player.avatar = merged.player.avatar || state.player.avatar;

      state = merged;
      if (!save()) throw new Error('storage-write-failed');   // atomic: either it lands or we roll back
      paintHeader();
      return { ok: true, already: false, txId: txId };
    } catch (e) {
      state = snapshot;                       // roll back; the pending marker stays for a retry
      var t2 = txFind(txId);
      if (t2) { t2.status = 'failed'; t2.err = String((e && e.message) || e); }
      save();
      return { ok: false, reason: 'write-failed', retryable: true, txId: txId };
    }
  }
  window.PlayBox = window.PlayBox || {};
  window.PlayBox.linkGuestToAccount = linkGuestToAccount;
  window.PlayBox.guestId = function () { return state.player.guestId || (state.player.kind === 'guest' ? state.player.id : null); };

  /* ---------------- network state ---------------- */
  function paintNet() {
    var el = document.getElementById('netbar');
    if (!el) {
      el = document.createElement('div');
      el.id = 'netbar';
      el.className = 'netbar';
      document.body.appendChild(el);
    }
    if (navigator.onLine) { el.hidden = true; }
    else {
      el.hidden = false;
      el.textContent = 'مفيش نت — الألعاب شغالة عادي، والترتيب واللعب مع الأصدقاء بيستنوا لحد ما النت يرجع.';
    }
  }
  window.addEventListener('online', function () { paintNet(); toast('النت رجع ✓'); });
  window.addEventListener('offline', function () { paintNet(); });

  /* ---------------- toast ---------------- */
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.firstElementChild.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2400);
  }

  /* ---------------- header ---------------- */
  function paintHeader() {
    var nm = document.getElementById('meName');
    if (nm) nm.textContent = state.player.name;
    var av = document.getElementById('avaLetter');
    if (av) {
      if (state.player.avatar) { av.innerHTML = '<img src="' + state.player.avatar + '" alt="">'; av.className = 'ava hasimg'; }
      else { av.textContent = (state.player.name || 'ض').trim().charAt(0); av.className = 'ava'; }
    }
    var c = document.getElementById('coinCount');
    var lv = document.getElementById('lvText');
    var fill = document.getElementById('xpFill');
    if (c) c.textContent = String(state.coins);
    if (lv) lv.textContent = 'Lv.' + level();
    if (fill) fill.style.width = (xpInLevel() === 0 ? 0 : Math.max(2, Math.floor((xpInLevel() / XP_PER_LEVEL) * 100))) + '%';
  }


  var ICONS = {
    flip: '<svg viewBox="0 0 32 32" fill="none"><path d="M9 10h14a5 5 0 0 1 5 5v2a4.5 4.5 0 0 1-8.2 2.8L18.5 18h-5l-1.3 1.8A4.5 4.5 0 0 1 4 17v-2a5 5 0 0 1 5-5z" fill="#fff" opacity=".95"/><rect x="8" y="13.4" width="2.4" height="6" rx="1.2" fill="#5B2BD6"/><rect x="6.2" y="15.2" width="6" height="2.4" rx="1.2" fill="#5B2BD6"/><circle cx="23" cy="15" r="1.7" fill="#F5A623"/><circle cx="26" cy="17.6" r="1.7" fill="#F5A623"/></svg>',
    g2048: '<svg viewBox="0 0 32 32" fill="none"><rect x="4" y="4" width="11" height="11" rx="3" fill="#fff" opacity=".95"/><rect x="17" y="4" width="11" height="11" rx="3" fill="#fff" opacity=".55"/><rect x="4" y="17" width="11" height="11" rx="3" fill="#fff" opacity=".55"/><rect x="17" y="17" width="11" height="11" rx="3" fill="#3B2500" opacity=".35"/></svg>',
    ttt: '<svg viewBox="0 0 32 32" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M11 7l8 8M19 7l-8 8"/><circle cx="21" cy="22" r="5"/><path d="M6 21h6M6 26h6" opacity=".45"/></svg>',
    memory: '<svg viewBox="0 0 32 32" fill="none"><rect x="6" y="8" width="9" height="16" rx="3" fill="#fff" opacity=".55"/><rect x="17" y="8" width="9" height="16" rx="3" fill="#fff" opacity=".95"/><path d="M21.5 14v4M19.5 16h4" stroke="#B0246C" stroke-width="2" stroke-linecap="round"/></svg>',
    tarneeb: '<svg viewBox="0 0 32 32" fill="none"><rect x="7" y="6" width="13" height="18" rx="3" fill="#fff" opacity=".55" transform="rotate(-10 13 15)"/><rect x="12" y="8" width="13" height="18" rx="3" fill="#fff"/><path d="M18.5 13c1.6 2.1 3 2.9 3 4.3a1.7 1.7 0 0 1-2.5 1.4l.3 2h-1.6l.3-2a1.7 1.7 0 0 1-2.5-1.4c0-1.4 1.4-2.2 3-4.3z" fill="#7357E8"/></svg>',
    concan: '<svg viewBox="0 0 32 32" fill="none"><rect x="5" y="8" width="12" height="17" rx="3" fill="#fff" opacity=".5" transform="rotate(-8 11 16)"/><rect x="10" y="6" width="13" height="18" rx="3" fill="#fff"/><path d="M16.5 11l1.6 3.2 3.5.5-2.5 2.4.6 3.5-3.2-1.7-3.2 1.7.6-3.5-2.5-2.4 3.5-.5z" fill="#B0246C"/></svg>',
    baloot: '<svg viewBox="0 0 32 32" fill="none"><rect x="9" y="6" width="14" height="19" rx="3" fill="#fff"/><path d="M16 10.5c1.9 2.6 3.6 3.6 3.6 5.3a2.1 2.1 0 0 1-3 1.7l.4 2.5h-2l.4-2.5a2.1 2.1 0 0 1-3-1.7c0-1.7 1.7-2.7 3.6-5.3z" fill="#C21C5B"/></svg>',
    chess: '<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="8.2" r="4.2" fill="#fff"/><path d="M12 13.2h8l-1.2 3.6h-5.6z" fill="#fff"/><path d="M13.2 16.8h5.6L22.5 25h-13z" fill="#fff"/><rect x="7.5" y="25.2" width="17" height="3.2" rx="1.6" fill="#fff"/></svg>',
    quiz: '<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="11" stroke="#fff" stroke-width="2.4" opacity=".5"/><path d="M13 12.5a3.2 3.2 0 1 1 4.6 3c-.9.6-1.6 1.2-1.6 2.3v.7" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="16" cy="22" r="1.6" fill="#fff"/></svg>',
    emoji: '<svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="11" fill="#fff" opacity=".95"/><circle cx="12.5" cy="13.5" r="1.8" fill="#1B1147"/><circle cx="19.5" cy="13.5" r="1.8" fill="#1B1147"/><path d="M11.5 19.5q4.5 4 9 0" stroke="#1B1147" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
    trophy: '<svg viewBox="0 0 48 48" fill="none"><path d="M16 8h16v9a8 8 0 0 1-16 0z" fill="#F5A623"/><path d="M16 10h-4a5 5 0 0 0 5 5M32 10h4a5 5 0 0 1-5 5" stroke="#F5A623" stroke-width="2.6" stroke-linecap="round"/><path d="M24 25v6M18 36h12M20 31h8l1 5H19z" stroke="#F5A623" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  /* ---------------- games list ---------------- */
  function allGames() { return [FLIP].concat(GAMES); }
  function meta(g) { return META[g.id] || { tone: 't-violet', cat: 'ألغاز' }; }

  function tile(g) {
    var m = meta(g);
    var b = bestOf(g.id);
    return '<button class="tile ' + m.tone + '" data-play="' + g.id + '">' +
      (b !== null ? '<span class="best">' + fmt(b, g) + '</span>' : '') +
      '<div class="ic">' + (ICONS[g.id] || ICONS.flip) + '</div>' +
      '<span class="nm">' + g.title + '</span></button>';
  }

  function playCount(id) { return (state.plays && state.plays[id]) || 0; }
  function popularGames(n) {
    var list = allGames().slice();
    var any = list.some(function (g) { return playCount(g.id) > 0; });
    if (any) {
      list.sort(function (a, b) { return playCount(b.id) - playCount(a.id) || a.title.localeCompare(b.title); });
    } else {
      var order = ['g2048', 'ttt', 'chess', 'flip', 'quiz', 'memory', 'emoji', 'tarneeb', 'concan', 'baloot'];
      list.sort(function (a, b) { return order.indexOf(a.id) - order.indexOf(b.id); });
    }
    return list.slice(0, n);
  }
  function suggestedGames(n, skip) {
    var recent = (state.recent || []).concat(skip || []);
    var fresh = allGames().filter(function (g) { return recent.indexOf(g.id) < 0 && bestOf(g.id) === null; });
    var rest = allGames().filter(function (g) { return recent.indexOf(g.id) < 0 && bestOf(g.id) !== null; });
    return fresh.concat(rest).slice(0, n);
  }
  function quickPick() {
    var pool = (state.recent && state.recent.length) ? state.recent.slice(0, 4) : popularGames(4).map(function (g) { return g.id; });
    return pool[Math.floor(Math.random() * pool.length)] || 'g2048';
  }
  function gcard(g) {
    var m = meta(g);
    var b = bestOf(g.id);
    return '<div class="gcard"><span class="gic ' + m.tone + '">' + (ICONS[g.id] || ICONS.flip) + '</span>' +
      '<span class="ginfo"><b>' + g.title + '</b><span>' + (g.line || 'لعبة سريعة') + '</span>' +
      (b !== null ? '<span class="gbest">أفضل: ' + fmt(b, g) + '</span>' : '') + '</span>' +
      '<button class="gplay" data-play="' + g.id + '">العب الآن</button></div>';
  }

  /* ---------------- screens ---------------- */
  var view = document.getElementById('view');

  function screenHome() {
    var n = Math.min(3, state.day.n);
    var html = '';

    html += pinNudgeBanner();
    html += '<div class="quickrow"><button class="qp" data-quick>▶ العب سريع</button></div>';

    html += '<div class="daily">' +
        '<div class="k">تحدي اليومي</div>' +
        '<h3>أكمل ٣ ألعاب النهاردة وخد ٥٠ عملة</h3>' +
        '<p>' + (state.day.claimed ? 'خلصت التحدي ✓ استنى بكرة' : 'خلصت ' + n + ' من ٣') + '</p>' +
        '<button class="go" data-play="' + (state.recent[0] || 'g2048') + '">' + (state.day.claimed ? 'العب كمان' : 'ابدأ الآن') + ' ›</button>' +
      '</div>';

    if (state.recent.length) {
      var last = state.recent[0] === 'flip' ? FLIP : BY_ID[state.recent[0]];
      if (last) {
        var lm = meta(last);
        html += '<div class="sec"><h2>كمّل اللي كنت بتلعبه</h2></div>' +
          '<div class="cont"><span class="gic ' + lm.tone + '">' + (ICONS[last.id] || ICONS.flip) + '</span>' +
          '<span class="ginfo"><b>' + last.title + '</b><span>' +
          (bestOf(last.id) !== null ? 'أفضل نتيجة: ' + fmt(bestOf(last.id), last) : 'أول مرة تلعبها') +
          '</span></span>' +
          '<button data-play="' + last.id + '">كمّل ›</button></div>';
      }
    }

    var pop = popularGames(3);
    html += '<div class="sec"><h2>الأكثر لعبًا</h2><button data-tab-btn="games">الكل</button></div>' +
      '<div class="tiles">' + pop.map(tile).join('') + '</div>';

    var sug = suggestedGames(3, pop.map(function (g) { return g.id; }));
    if (sug.length) {
      html += '<div class="sec"><h2>مقترحة ليك</h2></div>' +
        '<div class="tiles">' + sug.map(tile).join('') + '</div>';
    }

    html += '<div class="sec"><h2>إحصائياتك</h2></div>' +
      '<div class="kpis">' +
        '<div class="kpi"><b>' + cntMatches() + '</b><small>مرة لعبت</small></div>' +
        '<div class="kpi"><b>' + state.coins + '</b><small>عملة</small></div>' +
        '<div class="kpi"><b>' + cntGames() + '</b><small>ألعاب مختلفة لعبتها</small></div>' +
      '</div>' +
      '<p class="devnote">' + (srvOk()
        ? 'الأرقام دي محفوظة على حسابك على السيرفر — بتفضل معاك لما تدخل من أي جهاز بالرقم السري.'
        : 'الأرقام دي من الجهاز ده — أول ما تتصل بالسيرفر بتتحدّث من حسابك.') + '</p>';
    return html;
  }

  var searchTerm = '';
  var catFilter = 'الكل';

  function screenGames() {
    var cats = ['الكل', 'ألغاز', 'ذكاء', 'سرعة'];
    var html = '<h1 class="screen-title">مكتبة الألعاب</h1>' +
      '<div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
      '<input id="gameSearch" type="search" placeholder="ابحث عن لعبة…" value="' + searchTerm + '" /></div>' +
      '<div class="chips">';
    cats.forEach(function (c) {
      html += '<button class="chip' + (c === catFilter ? ' on' : '') + '" data-cat="' + c + '">' + c + '</button>';
    });
    html += '</div><div class="glist" id="tilesGrid">';
    allGames().forEach(function (g) {
      if (catFilter !== 'الكل' && meta(g).cat !== catFilter) return;
      if (searchTerm && normText(g.title).indexOf(normText(searchTerm)) < 0) return;
      html += gcard(g);
    });
    html += '</div>';
    return html;
  }

  var SERVER_URL = '';   // هيتحدد لما نختار الباك إند المجاني
  var serverState = { ok: false, checked: false, err: '' };

  var flashMsg = null;
  function socialSave() { save(); }
  function codeOf(x) { return String(x || '').trim().toUpperCase(); }
  function friendByCode(c) {
    for (var i = 0; i < state.social.friends.length; i++) if (state.social.friends[i].code === c) return state.social.friends[i];
    return null;
  }
  function isBlocked(c) { return state.social.blocked.some(function (b) { return b.code === c; }); }
  function validCode(c) { return /^[A-Z0-9_-]{6,24}$/.test(c); }

  function addFriendByCode(raw) {
    var c = codeOf(raw);
    if (!c) return { ok: false, msg: 'اكتب كود اللاعب الأول' };
    var mine = [codeOf(state.player.id)];
    if (state.player.guestId) mine.push(codeOf(state.player.guestId));
    if (mine.indexOf(c) >= 0) return { ok: false, msg: 'ده كودك إنت — ابعت كود صاحبك' };
    if (!validCode(c)) return { ok: false, msg: 'الكود شكله غلط. بيبقى حروف وأرقام من غير مسافات' };
    if (friendByCode(c)) return { ok: false, msg: 'الكود ده عندك في الأصدقاء بالفعل' };
    if (isBlocked(c)) return { ok: false, msg: 'الكود ده محظور عندك — افتحه من قايمة المحظورين الأول' };
    if (state.social.out.some(function (r) { return r.code === c; })) return { ok: false, msg: 'إنت باعت طلب للكود ده قبل كده' };
    state.social.out.push({ code: c, at: Date.now(), st: 'pending' });
    socialSave();
    return { ok: true, msg: 'الطلب اتسجل. محتاج سيرفر عشان يوصل للطرف التاني فعلاً.' };
  }
  function acceptRequest(c) {
    var i = state.social.in.findIndex(function (r) { return r.code === c; });
    if (i < 0) return;
    var r = state.social.in.splice(i, 1)[0];
    state.social.friends.push({ code: r.code, name: r.name || r.code, at: Date.now(), local: true });
    socialSave(); render('friends'); toast('بقى صاحبك');
  }
  function rejectRequest(c) {
    state.social.in = state.social.in.filter(function (r) { return r.code !== c; });
    socialSave(); render('friends'); toast('الطلب اترفض');
  }
  function deleteFriend(c) {
    state.social.friends = state.social.friends.filter(function (f) { return f.code !== c; });
    socialSave(); render('friends'); toast('اتشال من الأصدقاء');
  }
  function blockPlayer(c) {
    if (!isBlocked(c)) state.social.blocked.push({ code: c, at: Date.now() });
    state.social.friends = state.social.friends.filter(function (f) { return f.code !== c; });
    state.social.out = state.social.out.filter(function (r) { return r.code !== c; });
    state.social.in = state.social.in.filter(function (r) { return r.code !== c; });
    socialSave(); render('friends'); toast('اتحظر — مش هيقدر يبعتلك حاجة');
  }
  function unblock(c) {
    state.social.blocked = state.social.blocked.filter(function (b) { return b.code !== c; });
    socialSave(); render('friends'); toast('الحظر اتشال');
  }
  function reportPlayer(c, reason) {
    state.social.reports.push({ code: c, reason: reason || 'بدون سبب', at: Date.now() });
    socialSave(); render('friends');
    toast('البلاغ اتسجل — هيتراجع لما السيرفر يشتغل');
  }
  function inviteFriend(c) {
    var link = location.origin + location.pathname + '?invite=' + encodeURIComponent(c) + '&from=' + encodeURIComponent(roomMeId());
    var txt = 'تعالى نلعب على PlayBox: ' + link;
    if (navigator.share) { navigator.share({ text: txt }).catch(function () {}); }
    else if (navigator.clipboard) { navigator.clipboard.writeText(txt).then(function () { toast('لينك الدعوة اتنسخ'); }).catch(function () { toast('مش عارف أنسخ — اللينك: ' + link); }); }
    else toast('اللينك: ' + link);
    return link;
  }
  function checkServer() {
    serverState.checked = true;
    if (!SERVER_URL) { serverState.ok = false; serverState.err = 'مفيش سيرفر متظبط لحد دلوقتي'; render('friends'); return; }
    if (!navigator.onLine) { serverState.ok = false; serverState.err = 'مفيش نت'; render('friends'); return; }
    fetch(SERVER_URL + '/health', { cache: 'no-store' })
      .then(function (r) { serverState.ok = r.ok; serverState.err = r.ok ? '' : ('السيرفر رد ' + r.status); render('friends'); })
      .catch(function () { serverState.ok = false; serverState.err = 'السيرفر مش راد'; render('friends'); });
  }

  /* ---------------- تحدي صاحبك (غرفة على السيرفر) ---------------- */
  var roomBusy = false;
  function roomNs(gid) {
    if (gid === 'chess') return 'chess';
    if (gid === 'domino') return 'domino';
    if (gid === 'ttt') return 'hub';
    if (gid === 'memory') return 'hub';
    if (gid === 'quiz' || gid === 'emoji') return 'quiz';
    return 'hub';
  }
  var ROOM_TTL = 24 * 60 * 60 * 1000;
  var activeCh = null;
  var roomErr = '';
  var roomAuthFail = false;
  var roomLoading = false;

  function roomCode() {
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', out = '';
    for (var i = 0; i < 6; i++) out += A[Math.floor(Math.random() * A.length)];
    return out;
  }
  /* كل نداءات الغرف بتمر على السيرفر الوسيط — مفيش مفتاح ولا اتصال مباشر من المتصفح */
  /* نداء غرفة: لو الجلسة رفضت (401) بنجدد التوكن لوحده ونحاول تاني — ولو فشل برضه بنقول للمستخدم إن جلسته انتهت */
  function roomCall(path, body) {
    return apiCall(path, body).then(function (res) {
      if (res.status !== 401) return res;
      state.token = ''; state.tokenFor = ''; save();
      return ensureSession().then(function (ok) {
        if (!ok) return res;
        return apiCall(path, body);
      });
    });
  }
  function roomGet(code, ns) {
    roomAuthFail = false;
    return ensureSession().then(function (ok) {
      if (!ok) { if (sessionNetFail) { netFail(); } else { roomAuthFail = true; sessionFail(); } return null; }
      return roomCall('/room/get', { ns: ns || 'hub', code: code, iv: roomInvite(), hh: 1 }).then(function (res) {
        if (res.status === 429 || res.status === 403) { roomBusy = true; return null; }
        roomBusy = false;
        if (res.status === 401) { roomAuthFail = true; sessionFail(); return null; }
        if (res.status === 504 || res.status === 502 || res.status === 503) { netFail(); return null; }
        return res.status === 200 ? res.json : null;
      });
    });
  }
  function roomPut(code, doc, ns) {
    roomAuthFail = false;
    return ensureSession().then(function (ok) {
      if (!ok) { if (sessionNetFail) { netFail(); } else { roomAuthFail = true; sessionFail(); } return false; }
      return roomCall('/room/put', { ns: ns || 'hub', code: code, doc: doc, iv: roomInvite() }).then(function (res) {
        if (res.status === 429 || res.status === 403) { roomBusy = true; return false; }
        roomBusy = false;
        if (res.status === 401) { roomAuthFail = true; sessionFail(); return false; }
        if (res.status === 504 || res.status === 502 || res.status === 503) { netFail(); return false; }
        return res.status === 200 && res.json && res.json.ok;
      });
    });
  }
  function roomDel(code, ns) {
    try { withSession('/room/del', { ns: ns || 'hub', code: code }).catch(function () {}); } catch (e) {}
  }

  /* فهرس الغرف اللي عملناها: نمسح الأقدم من ساعتين عشان ما نعديش حد الـ100 مدخل */
  var RK = 'playbox.rooms.v1';
  function roomsLoad() { try { return JSON.parse(localStorage.getItem(RK) || '[]') || []; } catch (e) { return []; } }
  function roomsSave(a) { try { localStorage.setItem(RK, JSON.stringify(a.slice(0, 80))); } catch (e) {} }
  function sweepRooms() {
    var now = Date.now(), keep = [];
    roomsLoad().forEach(function (r) {
      if (now - (r.at || 0) > 2 * 3600 * 1000) roomDel(r.code, r.ns);
      else keep.push(r);
    });
    roomsSave(keep);
  }
  function lastRoom(ns) {
    var a = roomsLoad();
    for (var i = 0; i < a.length; i++) if ((a[i].ns || 'hub') === ns) return a[i];
    return null;
  }
  function rememberRoom(code, ns) {
    var a = roomsLoad();
    a.unshift({ code: code, ns: ns || 'hub', at: Date.now() });
    roomsSave(a);
  }
  function roomInvite() {
    try { return new URLSearchParams(location.search).get('iv') || ''; } catch (e) { return ''; }
  }
  function challengeLink(code, iv) {
    var q = '?ch=' + code + (iv ? '&iv=' + encodeURIComponent(iv) : (roomInvite() ? '&iv=' + encodeURIComponent(roomInvite()) : ''));
    return location.origin + location.pathname + q;
  }
  function gameName(id) { var g = id === 'flip' ? FLIP : BY_ID[id]; return g ? g.title : id; }

  function applyRoom(code, doc) {
    if (doc && doc.kind === 'live' && doc.g) {
      if (doc.exp && Date.now() > doc.exp) { roomDel(code); return null; }
      return {
        code: code, g: doc.g, live: true, ns: roomNs(doc.g), seed: 1, n: 0,
        by: (doc.guest && doc.guest.name) || 'صاحبك',
        isHost: !!(doc.host && doc.host.id === state.player.id),
        theirs: null, myScore: null, exp: doc.exp
      };
    }
    if (!doc || !doc.g || !doc.seed) return null;
    if (doc.exp && Date.now() > doc.exp) { roomDel(code); return null; }
    var isHost = !!(doc.host && doc.host.id === state.player.id);
    var other = isHost ? doc.guest : doc.host;
    var mine = isHost ? doc.host : doc.guest;
    return {
      code: code, g: doc.g, ns: roomNs(doc.g), seed: doc.seed, n: doc.n || 10,
      by: (isHost ? (doc.guest && doc.guest.name) : (doc.host && doc.host.name)) || 'صاحبك',
      hostName: (doc.host && doc.host.name) || '',
      isHost: isHost,
      theirs: other && typeof other.score === 'number' ? other.score : null,
      myScore: mine && typeof mine.score === 'number' ? mine.score : null,
      exp: doc.exp
    };
  }

  function makeChallenge(gid) {
    sweepRooms();
    var code = roomCode();
    var doc = {
      g: gid, seed: Math.floor(Math.random() * 2147483647), n: 10,
      host: { id: roomMeId(), name: state.player.name, score: null },
      guest: null, created: Date.now(), exp: Date.now() + ROOM_TTL, v: 1
    };
    return roomPut(code, doc, roomNs(gid)).then(function (ok) {
      if (!ok) return { ok: false, msg: roomAuthFail ? 'جلستك انتهت — حدّث الصفحة' : 'مش قادر أعمل غرفة — اتأكد من النت وجرب تاني' };
      state.rooms.unshift({ code: code, g: gid, at: Date.now() });
      state.rooms = state.rooms.slice(0, 10);
      save();
      rememberRoom(code, roomNs(gid));
      return { ok: true, code: code, link: challengeLink(code) };
    });
  }

  /* اللينك مش بيقول اللعبة، فبندور على الغرفة في مساحات اللعب كلها */
  function roomFind(code) {
    var order = ['hub', 'chess', 'domino', 'quiz'];
    var i = 0;
    function step() {
      if (i >= order.length) return Promise.resolve({ doc: null, ns: null });
      var ns = order[i++];
      return roomGet(code, ns).then(function (d) { return d ? { doc: d, ns: ns } : step(); });
    }
    return step();
  }

  function loadRoomByCode(code) {
    roomLoading = true; roomErr = '';
    if (currentTab === 'friends') render('friends');
    roomFind(code).then(function (found) {
      var doc = found.doc;
      roomLoading = false;
      if (!doc) { roomErr = 'الغرفة مش موجودة أو انتهت (الغرف بتقعد ٢٤ ساعة)'; if (currentTab === 'friends') render('friends'); return; }
      activeCh = applyRoom(code, doc);
      if (!activeCh) { roomErr = 'الغرفة انتهت (الغرف بتقعد ٢٤ ساعة)'; if (currentTab === 'friends') render('friends'); return; }
      if (found.ns) activeCh.ns = found.ns;
      if (activeCh.live) { window.PB_LIVE = { code: code, doc: doc }; openGame(activeCh.g); return; }
      activeCh.mode = activeCh.theirs === null ? 'waiting' : 'compare';
      if (currentTab === 'friends') render('friends');
    });
  }
  function loadRoomFromUrl() {
    var code = null;
    try { code = new URLSearchParams(location.search).get('ch'); } catch (e) {}
    if (!code) return;
    code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (code.length < 4) return;
    loadRoomByCode(code);
  }

  function postResult(score) {
    if (!activeCh) return Promise.resolve(false);
    return roomGet(activeCh.code, activeCh.ns).then(function (doc) {
      if (!doc) return false;
      var me = { id: roomMeId(), name: state.player.name, score: score, at: Date.now() };
      if (doc.host && doc.host.id === state.player.id) doc.host = me;
      else if (!doc.guest || doc.guest.id === state.player.id) doc.guest = me;
      else return false;
      return roomPut(activeCh.code, doc, activeCh.ns);
    });
  }

  function shareLink(link) {
    var txt = 'تحدي على PlayBox — ادخل الغرفة من اللينك ده: ' + link;
    if (navigator.share) { navigator.share({ text: txt }).catch(function () {}); return; }
    if (navigator.clipboard) { navigator.clipboard.writeText(txt).then(function () { toast('لينك التحدي اتنسخ'); }).catch(function () { toast(txt); }); return; }
    toast(txt);
  }

  /* ---------------- أصدقاء عبر السيرفر الوسيط (المفتاح عند السيرفر بس) ---------------- */
  var API = 'https://playbox-api.moshaspiret.workers.dev';
  var friendOpen = null;
  var socialLoaded = false;
  var socialErr = '';
  var apiBusyMsg = '';

  /* هوية اللاعب في الغرف = المعرّف العام مش كود الدخول */
  function roomMeId() {
    var h = state.social && state.social.handle;
    return h || state.player.id;
  }
  function myCode() { return String(state.player.id || '').toUpperCase(); }
  function totalPts() {
    var sum = 0;
    for (var k in state.bests) if (state.bests.hasOwnProperty(k)) sum += (state.bests[k].v || 0);
    return Math.round(sum);
  }

  /* نداء واحد للسيرفر: مهلة + إعادة محاولة + رسالة تشغيل الخدمة */
  /* نداء واحد للسيرفر:
     - النت مقطوع فعلاً (fetch بيرفض فوراً أو offline): رسالة فشل في أقل من ثانية.
     - السيرفر نايم/بيصحى (502/503/504 أو رد اتأخر): «جاري تشغيل الخدمة…» وإعادة محاولة لحد ٧٥ ثانية. */
  var API_BUDGET = 75000;
  function apiCall(path, body, tries, deadline) {
    tries = tries || 0;
    deadline = deadline || (Date.now() + API_BUDGET);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      netFail();
      return Promise.resolve({ status: 0, json: {}, offline: true });
    }
    var t0 = Date.now();
    var remain = Math.max(1500, deadline - Date.now());
    var cap = Math.min(remain, 30000);
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var to = setTimeout(function () { if (ctrl) ctrl.abort(); }, cap);
    var opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) };
    if (ctrl) opts.signal = ctrl.signal;
    if (state.token && path !== '/session') opts.headers.Authorization = 'Bearer ' + state.token;
    return fetch(API + path, opts).then(function (r) {
      clearTimeout(to);
      return r.json().then(function (j) { return { status: r.status, json: j }; }).catch(function () { return { status: r.status, json: {} }; });
    }).catch(function () {
      clearTimeout(to);
      return { status: 0, json: {} };
    }).then(function (res) {
      var retryable = res.status === 0 || res.status === 502 || res.status === 503 || res.status === 504;
      if (!retryable) {
        apiBusyMsg = '';
        paintApiNote();
        return res;
      }
      /* رفض فوري: بنستحمل محاولتين (السيرفر النايم بيفصل الاتصال)، وبعد التالتة نتأكد إن النت هو اللي مقطوع */
      if (res.status === 0) {
        var quick = (Date.now() - t0) < 1200;
        if (quick && tries < 2) {
          apiBusyMsg = 'جاري تشغيل الخدمة…';
          paintApiNote();
          return new Promise(function (r) { setTimeout(r, 800); }).then(function () { return apiCall(path, body, tries + 1, deadline); });
        }
        if (quick) { apiBusyMsg = ''; paintApiNote(); netFail(); return res; }
      }
      if (Date.now() < deadline - 2000) {
        apiBusyMsg = 'جاري تشغيل الخدمة…';
        paintApiNote();
        return new Promise(function (r) { setTimeout(r, 1500); }).then(function () { return apiCall(path, body, tries + 1, deadline); });
      }
      apiBusyMsg = '';
      paintApiNote();
      netFail();
      return res;
    });
  }
  /* رسالة الجلسة المنتهية */
  function sessionFail() {
    var el = document.getElementById('apiNote');
    if (el) { el.hidden = false; el.textContent = 'جلستك انتهت — حدّث الصفحة وجرّب تاني'; }
    toast('جلستك انتهت — حدّث الصفحة');
    clearTimeout(sessionFail._t);
    sessionFail._t = setTimeout(function () { var e2 = document.getElementById('apiNote'); if (e2 && !apiBusyMsg) e2.hidden = true; }, 7000);
  }
  /* رسالة فشل الشبكة: تظهر فوراً وتختفي لوحدها بعد ٧ ثواني */
  function netFail() {
    var el = document.getElementById('apiNote');
    if (el) { el.hidden = false; el.textContent = 'مش قادر أوصل للسيرفر — اتأكد من النت وجرّب تاني'; }
    toast('مش قادر أوصل للسيرفر — جرّب تاني');
    clearTimeout(netFail._t);
    netFail._t = setTimeout(function () { var e2 = document.getElementById('apiNote'); if (e2 && !apiBusyMsg) e2.hidden = true; }, 7000);
  }
  function paintApiNote() {
    var el = document.getElementById('apiNote');
    if (el) { el.hidden = !apiBusyMsg; el.textContent = apiBusyMsg; }
    if (apiBusyMsg && !el && paintApiNote._last !== apiBusyMsg) { paintApiNote._last = apiBusyMsg; toast(apiBusyMsg); }
    if (!apiBusyMsg) paintApiNote._last = '';
  }
  var sessionNetFail = false;
  var devId = (function () {
    try {
      var v = localStorage.getItem('playbox.dev.v1');
      if (!v) {
        v = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('d' + Math.random().toString(36).slice(2) + Date.now().toString(36));
        localStorage.setItem('playbox.dev.v1', v);
      }
      return v;
    } catch (e) { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('d' + Math.random().toString(36).slice(2)); }
  })();

  /* دخول لحساب موجود على السيرفر: كود الحساب + الرقم السري */
  function signInWithCode(code, done) {
    done = done || function () {};
    var c = String(code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{6,32}$/.test(c)) { done(false, 'الكود لازم يكون ٦ حروف أو أرقام على الأقل'); return; }
    var prev = state.player || {};
    state.player = {
      id: c, kind: 'account', accountId: c,
      name: prev.name || 'ضيف', avatar: prev.avatar || '',
      since: prev.since || Date.now(),
      guestId: prev.guestId || (prev.kind === 'guest' ? prev.id : null)
    };
    state.token = ''; state.tokenFor = '';
    save();
    ensureSession().then(function (ok) {
      if (!ok) {
        var why = '';
        if (lastSessionError === 'invite-required') why = 'الحساب ده جديد — محتاج كود دعوة عشان يتعمل';
        else if (lastSessionError === 'bad-invite') why = 'كود الدعوة مش صح أو اتستخدم قبل كده';
        else if (lastSessionError === 'registration-closed') why = 'التسجيل مقفول دلوقتي — تقدر تلعب كضيف بس';
        else if (sessionNetFail) why = 'مش قادر أوصل للسيرفر — جرّب تاني';
        else why = 'مش قادر أدخل بالكود ده — جرّب تاني';
        done(false, why, lastSessionError);
        return;
      }
      toast('دخلت على الحساب ✓');
      try { paintHeader(); render('profile'); } catch (e) {}
      done(true);
    });
  }

  function signInOverlay() {
    var ov = document.createElement('div');
    ov.setAttribute('style', 'position:fixed;inset:0;z-index:9999;background:rgba(12,6,28,.92);display:flex;align-items:center;justify-content:center;padding:20px');
    ov.innerHTML = '<div style="background:#241a44;border-radius:18px;padding:22px;max-width:340px;width:100%;text-align:center;color:#fff;font-family:inherit">' +
      '<div style="font-size:18px;font-weight:700;margin-bottom:6px">تسجيل الدخول</div>' +
      '<div style="font-size:13px;opacity:.75;margin-bottom:14px">اكتب كود حسابك — لو عليه رقم سري هنطلبه منك بعدها</div>' +
      '<input id="signCode" maxlength="32" autocomplete="off" placeholder="كود الحساب" style="width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #4b3a7a;background:#1a1330;color:#fff;font-size:17px;text-align:center;letter-spacing:2px;direction:ltr" />' +
      '<div id="signErr" style="color:#ff8a8a;font-size:12.5px;margin-top:8px;display:none"></div>' +
      '<div id="invWrap" hidden style="margin-top:10px">' +
        '<div style="font-size:12.5px;opacity:.8;margin-bottom:6px">الحساب جديد — اكتب كود الدعوة</div>' +
        '<input id="signInvite" maxlength="24" autocomplete="off" placeholder="كود الدعوة" style="width:100%;box-sizing:border-box;padding:11px;border-radius:12px;border:1px solid #4b3a7a;background:#1a1330;color:#fff;font-size:16px;text-align:center;letter-spacing:2px;direction:ltr" />' +
      '</div>' +
      '<button id="signGo" style="margin-top:14px;width:100%;padding:13px;border-radius:12px;border:0;background:#7B3FF2;color:#fff;font-size:15px;font-weight:700">دخول</button>' +
      '<button id="signCancel" style="margin-top:8px;width:100%;padding:10px;border-radius:12px;border:0;background:transparent;color:#b9a9e6;font-size:13px">إلغاء</button>' +
      '</div>';
    document.body.appendChild(ov);
    var inp = ov.querySelector('#signCode');
    var err = ov.querySelector('#signErr');
    function fail(m) { err.textContent = m; err.style.display = 'block'; }
    function go() {
      var v = (inp.value || '').trim().toUpperCase();
      if (!/^[A-Z0-9]{6,32}$/.test(v)) { fail('الكود لازم يكون ٦ حروف أو أرقام على الأقل'); return; }
      var btn = ov.querySelector('#signGo'); btn.disabled = true;
      var invEl = ov.querySelector('#signInvite');
      pendingInvite = ((invEl && invEl.value) || '').trim().toUpperCase();
      signInWithCode(v, function (ok, msg, code) {
        if (ok) { pendingInvite = ''; ov.remove(); return; }
        btn.disabled = false; fail(msg || 'مش قادر أدخل — جرّب تاني');
        if (code === 'invite-required' || code === 'bad-invite') {
          var w = ov.querySelector('#invWrap'); if (w) w.hidden = false;
          if (invEl) { invEl.value = ''; try { invEl.focus(); } catch (e) {} }
        }
      });
    }
    ov.querySelector('#signGo').addEventListener('click', go);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    ov.querySelector('#signCancel').addEventListener('click', function () { ov.remove(); });
    try { inp.focus(); } catch (e) {}
  }

  /* ---------------- تنبيه الحماية: حساب عليه تقدم ومن غير رقم سري ---------------- */
  function pinNudgeNeeded() {
    if (state.pinOn) return false;
    var has = (Number(state.spts) || 0) > 0 || (Number(state.swins) || 0) > 0 || (Number(state.xp) || 0) > 0 || (Number(state.coins) || 0) > 0;
    return has;
  }
  function pinNudgeBanner() {
    if (!pinNudgeNeeded() || state.pinNudgeHidden) return '';
    return '<div class="pinbanner" style="background:#3a1f1f;border:1px solid #7a3b3b;border-radius:14px;padding:12px;margin:0 0 12px">' +
      '<div style="font-weight:700;font-size:14.5px;margin-bottom:4px">حسابك مش محمي</div>' +
      '<div style="font-size:13px;opacity:.85;line-height:1.6;margin-bottom:9px">لو مسحت بيانات المتصفح أو غيرت الموبايل، تقدمك هيتقفل ومش هتقدر تدخل. فعّل رقم سري دلوقتي عشان ترجع لحسابك من أي جهاز.</div>' +
      '<div style="display:flex;gap:8px"><button class="btn accent" data-pinnow style="flex:1;padding:10px">فعّل الحماية دلوقتي</button>' +
      '<button class="btn ghost" data-pinsnooze style="flex:0 0 40%;padding:10px">بعدين</button></div></div>';
  }
  function showPinNudgeSheet() {
    if (!pinNudgeNeeded() || state.pinNudgeHidden) return;
    if (document.getElementById('pinNudge')) return;
    var d = document.createElement('div');
    d.id = 'pinNudge';
    d.setAttribute('style', 'position:fixed;left:12px;right:12px;bottom:14px;z-index:9998;background:#2b1b1b;border:1px solid #7a3b3b;border-radius:16px;padding:14px;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.45)');
    d.innerHTML = '<div style="font-weight:800;font-size:15px;margin-bottom:6px">حسابك مش محمي — فعّل رقم سري</div>' +
      '<div style="font-size:13px;opacity:.85;line-height:1.65;margin-bottom:10px">تقدمك على السيرفر ومحتاج رقم سري عشان تقدر ترجع لحسابك من أي جهاز. من غير رقم سري، مسح بيانات المتصفح معناه إن الحساب يضيع.</div>' +
      '<div style="display:flex;gap:8px"><button id="pnNow" class="btn accent" style="flex:1;padding:11px">فعّل دلوقتي</button>' +
      '<button id="pnLater" class="btn ghost" style="flex:0 0 38%;padding:11px">مش دلوقتي</button></div>';
    document.body.appendChild(d);
    d.querySelector('#pnLater').addEventListener('click', function () { state.pinNudgeHidden = true; d.remove(); });
    d.querySelector('#pnNow').addEventListener('click', function () { d.remove(); startPinSet(); });
  }
  function startPinSet() {
    pinOverlay('set', function (pin, done) {
      withSession('/pin/set', { pin: pin, dev: devId }).then(function (res) {
        if (res && res.json && res.json.ok) {
          done(true); state.pinOn = true; state.pinNudgeHidden = false; save();
          var rec = res.json.recovery || '';
          showRecovery(rec);
        } else {
          done(false, 'مش قادر أحفظ الرقم — جرب تاني');
        }
      }).catch(function () { done(false, 'مش قادر أوصل للسيرفر'); });
    });
  }
  function showRecovery(rec) {
    var ov2 = document.createElement('div');
    ov2.setAttribute('style', 'position:fixed;inset:0;z-index:9999;background:rgba(12,6,28,.95);display:flex;align-items:center;justify-content:center;padding:20px');
    ov2.innerHTML = '<div style="background:#241a44;border-radius:18px;padding:22px;max-width:360px;width:100%;text-align:center;color:#fff">' +
      '<div style="font-size:17px;font-weight:700;margin-bottom:8px">احفظ كود الاسترجاع ده</div>' +
      '<div style="font-size:13px;opacity:.8;line-height:1.7;margin-bottom:12px">هيتعرض مرة واحدة بس. لو نسيت الرقم السري، بيه تحدد رقم جديد.</div>' +
      '<div style="font-size:22px;letter-spacing:3px;background:#1a1330;padding:12px;border-radius:12px;margin-bottom:10px">' + esc(rec) + '</div>' +
      '<label style="display:flex;align-items:center;gap:8px;justify-content:center;font-size:13.5px;margin-bottom:12px"><input type="checkbox" id="recChk2" style="width:18px;height:18px" /> أنا حفظت الكود في مكان آمن</label>' +
      '<button id="recOk2" disabled style="width:100%;padding:13px;border-radius:12px;border:0;background:#7B3FF2;color:#fff;font-size:15px;font-weight:700;opacity:.5">تمام</button>' +
      '<div style="font-size:11.5px;opacity:.6;margin-top:10px">الكود مش هيظهر تاني بعد كده</div></div>';
    document.body.appendChild(ov2);
    var chk = ov2.querySelector('#recChk2'), okB = ov2.querySelector('#recOk2');
    chk.addEventListener('change', function () { okB.disabled = !chk.checked; okB.style.opacity = chk.checked ? '1' : '.5'; });
    okB.addEventListener('click', function () { ov2.remove(); toast('الحماية اتفعّلت'); render(currentTab); });
  }
  function pinOverlay(mode, onSubmit) {
    var ov = document.createElement('div');
    ov.setAttribute('style', 'position:fixed;inset:0;z-index:9999;background:rgba(12,6,28,.92);display:flex;align-items:center;justify-content:center;padding:20px');
    var title = mode === 'set' ? 'اختار رقم سري' : 'الحساب ده عليه تقدم';
    var lbl = mode === 'set' ? '٦ أرقام على الأقل — هتحتاجه على أي جهاز جديد' : 'اكتب الرقم السري بتاعه عشان تدخل';
    ov.innerHTML = '<div style="background:#241a44;border-radius:18px;padding:22px;max-width:340px;width:100%;text-align:center;color:#fff;font-family:inherit">' +
      '<div style="font-size:18px;font-weight:700;margin-bottom:6px">' + title + '</div>' +
      '<div style="font-size:13px;opacity:.75;margin-bottom:14px">' + lbl + '</div>' +
      '<input id="pinIn" inputmode="numeric" maxlength="8" autocomplete="off" style="width:100%;padding:12px;border-radius:12px;border:1px solid #4b3a7a;background:#1a1330;color:#fff;font-size:20px;text-align:center;letter-spacing:6px" />' +
      '<div id="pinErr" style="color:#ff8a8a;font-size:12.5px;margin-top:8px;display:none"></div>' +
      '<button id="pinGo" style="margin-top:14px;width:100%;padding:13px;border-radius:12px;border:0;background:#7B3FF2;color:#fff;font-size:15px;font-weight:700">' + (mode === 'set' ? 'احفظ' : 'دخول') + '</button>' +
      (mode === 'pin' ? '<button id="pinCancel" style="margin-top:8px;width:100%;padding:10px;border-radius:12px;border:0;background:transparent;color:#b9a9e6;font-size:13px">رجوع</button>' : '') +
      '</div>';
    document.body.appendChild(ov);
    var inp = ov.querySelector('#pinIn');
    var err = ov.querySelector('#pinErr');
    function fail(msg) { err.textContent = msg; err.style.display = 'block'; }
    function go() {
      var v = (inp.value || '').trim();
      if (mode === 'set' ? !/^\d{6,8}$/.test(v) : !/^\d{4,8}$/.test(v)) {
        fail(mode === 'set' ? 'الرقم لازم يكون من ٦ لـ٨ أرقام' : 'الرقم من ٤ لـ٨ أرقام');
        return;
      }
      var btn = ov.querySelector('#pinGo'); btn.disabled = true;
      onSubmit(v, function (ok, msg) {
        btn.disabled = false;
        if (ok) { ov.remove(); } else { fail(msg || 'الرقم غلط — جرب تاني'); }
      });
    }
    ov.querySelector('#pinGo').addEventListener('click', go);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    var cancel = ov.querySelector('#pinCancel');
    if (cancel) cancel.addEventListener('click', function () { ov.remove(); toast('مش هتقدر تدخل من غير الرقم السري'); });
    try { inp.focus(); } catch (e) {}
  }

  var pendingInvite = '';
  var lastSessionError = '';
  var meRefreshing = false;
  /* تحديث أرقام الحساب من السيرفر كل مرة يفتح فيها التطبيق */
  function refreshMe() {
    if (meRefreshing || !state.token) return;
    meRefreshing = true;
    apiCall('/me', { name: state.player.name }).then(function (res) {
      meRefreshing = false;
      if (res && res.status === 200 && res.json && res.json.me) {
        applyServerCard(res.json.me);
        try { if (!currentGame) render(currentTab); } catch (e) {}
      }
    }).catch(function () { meRefreshing = false; });
  }
  function ensureSession() {
    sessionNetFail = false;
    lastSessionError = '';
    /* أول مرة يفتح التطبيق: الحساب بيتعمل على السيرفر بكود من عنده.
       /session بقى للدخول بس — عشان ردّه ما يفرّقش بين كود موجود وكود مش موجود */
    if (state.player && state.player.fresh && !state.token) {
      return apiCall('/guest/new', { name: state.player.name, dev: devId }).then(function (r0) {
        if (r0 && r0.status === 200 && r0.json && r0.json.token && r0.json.me && r0.json.me.code) {
          state.player.id = String(r0.json.me.code).toLowerCase();
          state.player.fresh = false;
          state.token = r0.json.token; state.tokenFor = myCode(); save();
          applyServerCard(r0.json.me);
          return true;
        }
        return false;
      }).catch(function () { return false; });
    }
    if (state.token && state.tokenFor === myCode()) { refreshMe(); return Promise.resolve(true); }
    return apiCall('/session', { code: myCode(), name: state.player.name, dev: devId, invite: pendingInvite }).then(function (res) {
      if (res.status === 200 && res.json && res.json.needPin) {
        return new Promise(function (resolve) {
          pinOverlay('pin', function (pin, done) {
            apiCall('/session/pin', { code: myCode(), pin: pin, dev: devId }).then(function (r2) {
              if (r2.status === 200 && r2.json && r2.json.token) {
                state.token = r2.json.token; state.tokenFor = myCode(); save();
                if (r2.json.me) applyServerCard(r2.json.me);
                done(true); resolve(true);
              } else {
                var e2 = r2 && r2.json && r2.json.error;
                done(false, e2 === 'locked' ? 'قفلنا المحاولات على الحساب ده مؤقتًا — استنى ساعة أو ادخل بكود الاسترجاع'
                  : (e2 === 'slow-down' ? 'محاولات كتير — استنى دقيقة' : 'الرقم غلط — جرب تاني'));
              }
            }).catch(function () { done(false, 'مش قادر أوصل للسيرفر'); });
          });
        });
      }
      if (res.status === 200 && res.json.token) {
        state.token = res.json.token; state.tokenFor = myCode(); save();
        if (res.json.me) applyServerCard(res.json.me);
        flushMatches();
        /* حساب من غير رقم سري على جهاز جديد: بنسمح باللعب وبنطلب الحماية مرة واحدة */
        if (res.json.needsPinSetup && !state.pinOn) {
          try { toast('فعّل الحماية برقم سري عشان حسابك يبقى محمي'); } catch (e) {}
        }
        return true;
      }
      if (res && res.json && res.json.error) lastSessionError = String(res.json.error);
      /* مشكلة نت أو سيرفر بطيء ≠ جلسة منتهية */
      if (res.status === 0 || res.status === 504 || res.status === 502 || res.status === 503 || res.status === 429) sessionNetFail = true;
      return false;
    });
  }
  function withSession(path, body) {
    return ensureSession().then(function (ok) {
      if (!ok) return { status: 0, json: {} };
      return apiCall(path, body).then(function (res) {
        /* 401 no-player معناها السجل مش موجود على السيرفر — مش جلسة منتهية */
        if (res.status === 401 && res.json && res.json.error === 'no-player') {
          return { status: 503, json: { error: 'store-down' } };
        }
        if (res.status === 401) {
          if (res.json && res.json.error === 'revoked') toast('جلستك اتقفلت — بنعيد الدخول تلقائي');
          state.token = ''; save();
          return ensureSession().then(function (ok2) {
            if (!ok2) { sessionFail(); return res; }
            return apiCall(path, body).then(function (res2) {
              if (res2.status === 401 && res2.json && res2.json.error === 'no-player') {
                return { status: 503, json: { error: 'store-down' } };
              }
              if (res2.status === 401) sessionFail();
              return res2;
            });
          });
        }
        if (res.status === 429) {
          apiBusyMsg = '';
          paintApiNote();
          toast('الخدمة مشغولة دلوقتي — استنى شوية وجرّب تاني');
        }
        return res;
      });
    });
  }

  function publishCard(force) {
    if (!navigator.onLine) return;
    var now = Date.now();
    if (!force && state.lastPub && now - state.lastPub < 10 * 60 * 1000) return;
    state.lastPub = now; save();
    /* الاسم بس — النقط والمستوى والفوز بتيجي من السيرفر ومش بتتبعت منه */
    withSession('/me', { name: state.player.name });
  }

  /* ---------------- نتيجة الماتش: السيرفر هو اللي بيدّي المكافأة ---------------- */
  var MK = 'playbox.matches.v1';
  function matchQueue() { try { return JSON.parse(localStorage.getItem(MK) || '[]') || []; } catch (e) { return []; } }
  function matchQueueSave(a) { try { localStorage.setItem(MK, JSON.stringify(a.slice(-60))); } catch (e) {} }
  function applyServerCard(c) {
    if (!c || typeof c !== 'object') return;
    if (typeof c.xp === 'number') state.xp = c.xp;
    if (typeof c.lvl === 'number' && c.lvl > 0) state.lvl = c.lvl;
    if (typeof c.coins === 'number') state.coins = c.coins;
    if (typeof c.pts === 'number') state.spts = c.pts;
    if (typeof c.wins === 'number') state.swins = c.wins;
    if (c.handle) { state.social = state.social || {}; state.social.handle = c.handle; }
    if (typeof c.pin === 'boolean') state.pinOn = c.pin;
    if (c.stats && typeof c.stats === 'object' && typeof c.stats.m === 'number') {
      state.srv = { m: c.stats.m, gm: Number(c.stats.gm) || 0, wins: Number(c.stats.wins) || 0 };
      state.srvAt = Date.now();
    }
    if (c.name && state.player) { state.player.name = String(c.name).slice(0, 14); }
    save();
    try { paintHeader(); } catch (e) {}
  }
  function sendMatch(item, cb) {
    return withSession('/match', item).then(function (res) {
      var j = res && res.json;
      if (j && j.ok && j.counted && j.me) {
        applyServerCard(j.me);
        try { showPinNudgeSheet(); } catch (e) {}
        if (cb) { try { cb(j); } catch (e) {} }
        return true;
      }
      /* الرد اللي مش محسوب (سريع زيادة / سقف يومي / مكرر) ما يمسحش تقدم الجهاز */
      if (j && (j.capped || j.reason || j.dup)) { if (cb) { try { cb(j); } catch (e) {} } return true; }
      return false;
    });
  }
  /* الأرقام اللي بتتعرض بعد اللعبة = أرقام السيرفر، مش تقدير الجهاز */
  function rewardHTML(a) {
    if (!a) return '';
    return '<span class="rw c">★ +' + (Number(a.coins) || 0) + ' عملة</span>' +
      '<span class="rw x">⚡ +' + (Number(a.xp) || 0) + ' XP</span>';
  }
  function notCountedText(j) {
    if (!j) return 'المكافأة ما اتحسبتش المرة دي.';
    if (j.dup) return 'النتيجة دي كانت محسوبة قبل كده — مفيش مكافأة زيادة.';
    if (j.reason === 'too-fast') return 'اللعبة خلصت بسرعة زيادة، فالمكافأة ما اتحسبتش.';
    if (j.reason === 'daily-cap') return 'وصلت حد المكافآت بتاع النهارده — تعالى بكره.';
    if (j.capped) return 'وصلت حد المكافآت بتاع النهارده — تعالى بكره.';
    return 'المكافأة ما اتحسبتش المرة دي.';
  }
  var curTicket = null;
  function ensureTicket(gid) {
    if (curTicket && curTicket.g === gid && Date.now() - curTicket.at < 10 * 60000) return Promise.resolve(curTicket.tid);
    return withSession('/match/ticket', { g: gid }).then(function (res) {
      if (res && res.json && res.json.tid) { curTicket = { g: gid, tid: res.json.tid, at: Date.now() }; return res.json.tid; }
      return null;
    });
  }
  function postMatch(mid, gid, win, tid, cb) {
    var item = { mid: mid, g: gid, win: !!win, tid: tid || '' };
    sendMatch(item, cb).then(function (ok) {
      if (!ok) { var q = matchQueue(); q.push(item); matchQueueSave(q); }
    });
  }
  var flushing = false;
  function flushMatches() {
    if (flushing || !navigator.onLine) return;
    var q = matchQueue();
    if (!q.length) return;
    flushing = true;
    matchQueueSave([]);
    var i = 0, left = [];
    function step() {
      if (i >= q.length) { flushing = false; var cur = matchQueue(); matchQueueSave(left.concat(cur)); return; }
      sendMatch(q[i++]).then(function (ok) { if (!ok) left.push(q[i - 1]); step(); });
    }
    step();
  }
  window.addEventListener('online', function () { flushMatches(); });

  function avaFor(name) {
    var n = String(name || '?').trim();
    var ch = n ? n[0] : '?';
    var pal = ['#7B3FF2', '#2BB3A3', '#E0574B', '#F5A623', '#4A7BF7', '#B44BD6'];
    var h = 0;
    for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 997;
    return '<span class="fava" style="background:' + pal[h % pal.length] + '">' + esc(ch) + '</span>';
  }
  function seenText(ts) {
    if (!ts) return 'لسه مفيش تحديث';
    return 'آخر ظهور: ' + relTime(ts);
  }

  function friendFind(code) {
    var f = state.social.friends || [];
    for (var i = 0; i < f.length; i++) if (f[i].code === code) return i;
    return -1;
  }
  function isBlocked(code) { return (state.social.blocked || []).indexOf(code) >= 0; }

  function loadSocial() {
    if (!navigator.onLine) { socialLoaded = true; return Promise.resolve(false); }
    var ok = true;
    return withSession('/friends', {}).then(function (res) {
      if (res.status === 200 && res.json.friends) {
        state.social.friends = res.json.friends.map(function (c) {
          return { code: c.code, name: c.name, lvl: c.lvl, pts: c.pts, wins: c.wins, seen: c.updated };
        });
        save();
      } else { ok = false; }
      return withSession('/inbox', {});
    }).then(function (res) {
      if (res && res.status === 200 && res.json.items) {
        var items = res.json.items.filter(function (it) { return it && it.from; });
        state.social.inReq = items.filter(function (it) { return it.k === 'req'; });
        state.social.invites = items.filter(function (it) { return it.k === 'inv'; });
        save();
      } else { ok = false; }
      socialErr = ok ? '' : 'خدمة الأصدقاء مش شغالة دلوقتي — جرّب «حدّث الأصدقاء والطلبات» بعد شوية';
      socialLoaded = true;
      return ok;
    }).catch(function () {
      socialErr = 'مش قادر أوصل للسيرفر — اتأكد من النت وجرّب تاني';
      socialLoaded = true;
      return false;
    });
  }

  function sendRequest(code) {
    code = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 6) return Promise.resolve({ ok: false, msg: 'المعرّف قصير — لازم ٦ حروف أو أرقام على الأقل' });
    if (code === String(roomMeId()).toUpperCase()) return Promise.resolve({ ok: false, msg: 'ده معرّفك إنت — ابعت المعرّف لصاحبك وهو يبعتهولك' });
    if (friendFind(code) >= 0) return Promise.resolve({ ok: false, msg: 'ده صاحبك بالفعل' });
    var idem = myCode() + '-' + code + '-' + Date.now();
    return withSession('/friend/request', { to: code, idem: idem }).then(function (res) {
      var j = res.json || {};
      if (res.status === 200 && j.ok) return { ok: true, name: j.name, dup: j.duplicate };
      var map = {
        'no-player': 'مفيش حد بالكود ده. اتأكد إن صاحبك فتح التطبيق وهو متصل بالنت مرة واحدة على الأقل',
        'already-friends': 'ده صاحبك بالفعل',
        'blocked': 'الكود ده محظور عندك — شيل الحظر الأول',
        'refused': 'مش قادر أبعت الطلب لصاحبك',
        'self': 'ده كودك إنت',
        'too-many-requests': 'بعتّ طلبات كتير دلوقتي — استنى شوية وجرب تاني',
        'slow-down': 'الخدمة مشغولة شوية — استنى ثانية وجرب تاني',
        'bad-code': 'الكود مش صحيح'
      };
      if (res.status === 503 || res.status === 502 || res.status === 504 || res.status === 0 || res.status >= 500) {
        return { ok: false, msg: 'خدمة الأصدقاء مش شغالة دلوقتي — جرّب تاني بعد شوية' };
      }
      if (j.error === 'no-player') {
        return { ok: false, msg: 'مفيش حد بالكود ده. اتأكد إن صاحبك فتح التطبيق وهو متصل بالنت مرة واحدة على الأقل' };
      }
      return { ok: false, msg: map[j.error] || 'الطلب مش راح — اتأكد من النت وجرب تاني' };
    });
  }

  function acceptRequest(item) {
    return withSession('/friend/accept', { from: item.from.code }).then(function (res) {
      if (res.status === 200 && res.json.ok) {
        state.social.inReq = (state.social.inReq || []).filter(function (x) { return x.from.code !== item.from.code; });
        save();
        return true;
      }
      return false;
    });
  }
  function rejectRequest(item) {
    return withSession('/friend/reject', { from: item.from.code }).then(function (res) {
      if (res.status === 200) {
        state.social.inReq = (state.social.inReq || []).filter(function (x) { return x.from.code !== item.from.code; });
        save();
      }
      return res.status === 200;
    });
  }

  function inviteFriend(code) {
    return makeChallenge('quiz').then(function (r) {
      if (!r.ok) return r;
      return withSession('/friend/invite', { to: code, room: r.code, g: 'quiz' }).then(function (res) {
        return { ok: true, code: r.code, link: r.link, sent: res.status === 200 && res.json.ok };
      });
    });
  }

  function blockFriend(code) {
    state.social.blocked = state.social.blocked || [];
    if (state.social.blocked.indexOf(code) < 0) state.social.blocked.push(code);
    state.social.friends = (state.social.friends || []).filter(function (f) { return f.code !== code; });
    if (friendOpen === code) friendOpen = null;
    save();
    return withSession('/friend/block', { code: code });
  }
  function unblock(code) {
    state.social.blocked = (state.social.blocked || []).filter(function (c) { return c !== code; });
    save();
    return withSession('/friend/unblock', { code: code });
  }
  function removeFriend(code) {
    state.social.friends = (state.social.friends || []).filter(function (f) { return f.code !== code; });
    if (friendOpen === code) friendOpen = null;
    save();
    return withSession('/friend/remove', { code: code });
  }

  function refreshFriends() {
    return loadSocial().then(function (ok) {
      return { ok: ok !== false, n: (state.social.friends || []).length };
    });
  }

  function friendRow(f) {
    return '<div class="frow">' + avaFor(f.name) +
      '<span class="fi"><b>' + esc(f.name) + '</b><span>' + seenText(f.seen) + '</span></span>' +
      '<button class="ok" data-finv="' + f.code + '">دعوة</button>' +
      '<button class="ok" data-fprof="' + f.code + '">ملف</button></div>';
  }

  function friendProfileHTML() {
    if (!friendOpen) return '';
    var i = friendFind(friendOpen);
    if (i < 0) return '';
    var f = state.social.friends[i];
    return '<div class="chcard" style="padding:12px 14px;margin-top:8px">' +
      '<div style="display:flex;align-items:center;gap:10px">' + avaFor(f.name) +
        '<div><b style="font-size:15px">' + esc(f.name) + '</b><div style="font-size:11.5px;color:var(--muted);direction:ltr">' + esc(f.code) + '</div></div>' +
      '</div>' +
      '<div class="kpis" style="margin-top:10px">' +
        '<div class="kpi"><b>Lv.' + f.lvl + '</b><small>المستوى</small></div>' +
        '<div class="kpi"><b>' + f.pts + '</b><small>نقطة</small></div>' +
        '<div class="kpi"><b>' + (f.wins || 0) + '</b><small>فوز</small></div>' +
      '</div>' +
      '<div style="font-size:11.5px;color:var(--muted);margin-top:8px">' + seenText(f.seen) + ' — الأرقام دي اللي صاحبك نشره من جهازه، مش قراءة لحظية.</div>' +
      '<div style="display:flex;gap:8px;margin-top:10px">' +
        '<button class="btn ghost" data-fblock="' + f.code + '" style="flex:1">حظر</button>' +
        '<button class="btn ghost" data-fdel="' + f.code + '" style="flex:1">إزالة</button>' +
        '<button class="btn ghost" id="fclose" style="flex:0 0 auto">إغلاق</button>' +
      '</div></div>';
  }

  function softRefreshFriends() {
    var rank = document.getElementById('friendsRank');
    if (rank) rank.innerHTML = friendsRankHTML();
    var cnt = document.querySelector('.sec .cnt');
    var heads = [].slice.call(document.querySelectorAll('.sec h2'));
    for (var i = 0; i < heads.length; i++) {
      if (heads[i].textContent.indexOf('أصدقائي') >= 0) {
        var c = heads[i].parentElement.querySelector('.cnt');
        if (c) c.textContent = (state.social.friends || []).length;
      }
    }
    var prof = document.getElementById('friendProfileSlot');
    if (prof) prof.innerHTML = friendProfileHTML();
  }

  function friendsRankHTML() {
    var list = (state.social.friends || []).slice().sort(function (a, b) { return (b.pts || 0) - (a.pts || 0); });
    if (!list.length) return '<div class="empty">لسه مفيش أصدقاء. ابعت طلب بكود صاحبك من فوق.</div>';
    return list.map(friendRow).join('');
  }

  function requestsHTML() {
    var r = state.social.inReq || [];
    if (!r.length) return '';
    return '<div class="sec"><h2>طلبات صداقة</h2><span class="cnt">' + r.length + '</span></div>' +
      r.map(function (it) {
        return '<div class="frow">' + avaFor(it.from.name) +
          '<span class="fi"><b>' + esc(it.from.name) + '</b><span>Lv.' + (it.from.lvl || 1) + ' · ' + relTime(it.at) + '</span></span>' +
          '<button class="ok" data-facc="' + it.from.code + '">قبول</button>' +
          '<button class="no" data-frej="' + it.from.code + '">رفض</button></div>';
      }).join('');
  }

  function invitesHTML() {
    var v = state.social.invites || [];
    if (!v.length) return '';
    return '<div class="sec"><h2>دعوات لعب</h2><span class="cnt">' + v.length + '</span></div>' +
      v.map(function (it) {
        return '<div class="frow">' + avaFor(it.from.name) +
          '<span class="fi"><b>' + esc(it.from.name) + '</b><span>' + gameName(it.g || 'quiz') + ' · ' + relTime(it.at) + '</span></span>' +
          '<button class="ok" data-fjoin="' + (it.room || '') + '">العب</button></div>';
      }).join('');
  }

  function privacyHTML() {
    var b = state.social.blocked || [];
    return '<div class="sec"><h2>الخصوصية والأمان</h2></div>' +
      '<div class="srvnote">الحظر بيتم على حسابك عند السيرفر — بيوقف أي طلبات جديدة من الشخص ده، وصاحبك مش بيوصله إشعار إنه محظور.</div>' +
      (b.length
        ? b.map(function (c) { return '<div class="frow"><span class="fic">⛔</span><span class="fi"><b>' + c + '</b><span>محظور عندك</span></span><button class="ok" data-funblock="' + c + '">شيل الحظر</button></div>'; }).join('')
        : '<div class="empty">مفيش حد محظور.</div>');
  }

  function screenFriends() {
    var html = '<style>.fava{width:34px;height:34px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:14px;flex:0 0 34px}</style>' +
      '<h1 class="screen-title">لعب جماعي</h1>' +
      '<div id="apiNote" hidden class="srvnote" style="color:#FFC24D"></div>';

    if (roomLoading) {
      html += '<div class="chcard"><div class="chk">تحدي صاحبك</div><h3>بجيب الغرفة…</h3></div>';
    } else if (roomErr) {
      html += '<div class="chcard"><div class="chk">تحدي صاحبك</div><h3>مش لاقي الغرفة</h3><p>' + roomErr + '</p></div>';
    } else if (activeCh) {
      var isQuiz = (activeCh.g === 'quiz' || activeCh.g === 'emoji');
      var head, sub;
      if (activeCh.myScore !== null && activeCh.theirs !== null) {
        head = 'النتيجة بينكم'; sub = '';
      } else if (!isQuiz) {
        /* غرف الألعاب الحية (دومينو، شطرنج، إكس-أو، ذاكرة، طرنيب، بلوت) مالهاش أسئلة */
        if (activeCh.isHost) {
          head = 'غرفتك جاهزة';
          sub = 'ابعت اللينك لصاحبك — أول ما يدخل هتلعبوا سوا.';
        } else {
          head = 'تحدي من ' + activeCh.by;
          sub = 'داخل غرفة ' + gameName(activeCh.g) + ' — جاهز؟';
        }
      } else if (activeCh.theirs !== null) {
        head = activeCh.by + ' جاب ' + activeCh.theirs + ' نقطة';
        sub = 'العب نفس الـ' + activeCh.n + ' أسئلة بالظبط وشوف مين كسب.';
      } else if (activeCh.myScore !== null) {
        head = 'مستني صاحبك'; sub = 'نتيجتك اتسجلت (' + activeCh.myScore + '). أول ما صاحبك يلعب هتشوف نتيجته هنا.';
      } else if (activeCh.isHost) {
        head = 'غرفتك جاهزة'; sub = 'ابعت اللينك لصاحبك — أول ما يلعب هتشوف نتيجته هنا.';
      } else {
        head = 'تحدي من ' + activeCh.by; sub = 'نفس الـ' + activeCh.n + ' أسئلة بالظبط للطرفين.';
      }
      html += '<div class="chcard"><div class="chk">' + gameName(activeCh.g) + ' · غرفة ' + activeCh.code + '</div>' +
        '<h3>' + head + '</h3>' + (sub ? '<p>' + sub + '</p>' : '');
      if (activeCh.myScore !== null && activeCh.theirs !== null) {
        var d = activeCh.myScore - activeCh.theirs;
        html += '<div class="chcmp">' +
          '<div><b>إنت</b><span>' + activeCh.myScore + '</span></div>' +
          '<div><b>' + activeCh.by + '</b><span>' + activeCh.theirs + '</span></div>' +
          '<div class="chwin">' + (d > 0 ? ('كسبت بفرق ' + d) : d < 0 ? ('خسرت بفرق ' + Math.abs(d)) : 'تعادل') + '</div></div>';
      }
      html += (activeCh.myScore === null
          ? '<button class="btn accent" id="chPlay">ابدأ التحدي</button>'
          : '<button class="btn ghost" id="chPlay">العب تاني</button>') +
        '<input class="churl" readonly value="' + challengeLink(activeCh.code).replace(/"/g, '&quot;') + '" />' +
        '<button class="btn accent" id="chShare">ابعت اللينك على واتساب</button></div>';
    }

    if (socialErr) {
      html += '<div class="fmsg bad" style="margin:0 0 8px">' + socialErr + '</div>';
    }
    html += '<div class="sec"><h2>أصدقائي</h2><span class="cnt">' + (state.social.friends || []).length + '</span></div>' +
      '<div class="chcard" style="padding:12px 14px">' +
        '<div class="chlbl" style="margin:0 0 6px">معرّفك العام — ابعت الرقم ده لصاحبك</div>' +
        '<div style="display:flex;gap:8px;align-items:center">' +
          '<b style="flex:1;direction:ltr;text-align:left;font-size:15px;letter-spacing:1px">' + roomMeId() + '</b>' +
          '<button class="btn ghost sm" id="myCodeShare">ابعت المعرّف</button>' +
        '</div>' +
        '<div style="display:flex;gap:8px;margin-top:10px">' +
          '<input id="friendCode" maxlength="24" placeholder="اكتب معرّف صاحبك" style="flex:1;border-radius:10px;border:1px solid var(--line-2);background:rgba(0,0,0,.25);color:#fff;padding:10px;font-size:13px;direction:ltr;text-align:left" />' +
          '<button class="btn accent sm" id="friendAdd">ابعت طلب</button>' +
        '</div>' +
        '<div class="fmsg bad" id="friendMsg" hidden></div>' +
        '<div class="srvnote" style="margin:8px 0 0">الطلب بيوصل لجهاز صاحبك، وهو مش هيعرف بيه غير لما يفتح التطبيق — مفيش إشعارات فورية.</div>' +
        '<div class="srvnote" style="margin:6px 0 0">بياناتك محفوظة على حسابك إنت — محدش يقدر يعدلها غيرك.</div>' +
      '</div>' +
      requestsHTML() +
      invitesHTML() +
      '<div id="friendsRank">' + friendsRankHTML() + '</div>' +
      '<div id="friendProfileSlot">' + friendProfileHTML() + '</div>' +
      '<button class="btn ghost" id="friendsRefresh" style="margin-top:8px">حدّث الأصدقاء والطلبات</button>' +
      '<div class="srvnote">آخر ظهور والأرقام دي آخر حاجة صاحبك نشرها لما فتح التطبيق. دوس «حدّث» عشان تشوف الجديد.</div>' +
      privacyHTML() +

      '<div class="sec"><h2>اعمل تحدي جديد</h2></div>' +
      '<div class="srvnote">اختار لعبة، وابعت اللينك لصاحبك — هو هياخد نفس الأسئلة، ونتيجته هتظهرلك. الغرفة بتقعد ٢٤ ساعة.</div>' +
      '<div class="chrow"><button class="chbtn" data-mk="quiz"><b>أسئلة</b><span>١٠ أسئلة</span></button>' +
      '<button class="chbtn" data-mk="emoji"><b>خمّن الإيموجي</b><span>١٠ إيموجي</span></button></div>' +
      '<div class="fmsg bad" id="mkMsg" hidden></div>';

    if (state.rooms.length) {
      html += '<div class="sec"><h2>غرفك</h2><span class="cnt">' + state.rooms.length + '</span></div>';
      state.rooms.slice(0, 5).forEach(function (r, i) {
        html += '<div class="frow"><span class="fic">' + r.code.slice(0, 2) + '</span>' +
          '<span class="fi"><b>' + gameName(r.g) + '</b><span>' + r.code + ' · ' + relTime(r.at) + '</span></span>' +
          '<button class="ok" data-copy="' + i + '">انسخ اللينك</button>' +
          '<button class="no" data-open="' + r.code + '">افتح</button></div>';
      });
    }

    return html;
  }

  function wireFriends() {
    if (!socialLoaded) {
      loadSocial().then(function () {
        if (currentTab === 'friends') softRefreshFriends();
      });
    }
    var mc = document.getElementById('myCodeShare');
    if (mc) mc.addEventListener('click', function () {
      var txt = 'معرّفي على PlayBox: ' + roomMeId() + ' — ابعتلي طلب صداقة';
      if (navigator.share) { navigator.share({ text: txt }).catch(function () {}); return; }
      if (navigator.clipboard) { navigator.clipboard.writeText(txt).then(function () { toast('الكود اتنسخ'); }).catch(function () { toast(txt); }); return; }
      toast(txt);
    });
    var fa = document.getElementById('friendAdd');
    if (fa) fa.addEventListener('click', function () {
      var inp = document.getElementById('friendCode');
      var msg = document.getElementById('friendMsg');
      var code = ((inp && inp.value) || '').trim();
      if (!code) { if (msg) { msg.hidden = false; msg.textContent = 'اكتب كود صاحبك الأول'; } return; }
      fa.disabled = true;
      if (msg) { msg.hidden = false; msg.textContent = 'ببعت الطلب…'; }
      sendRequest(code).then(function (r) {
        fa.disabled = false;
        if (!r.ok) {
          if (msg) { msg.hidden = false; msg.textContent = r.msg || 'الطلب مش راح — جرّب تاني'; }
          return;
        }
        if (msg) { msg.hidden = false; msg.textContent = 'الطلب راح لـ' + r.name + ' ✓ (هيظهر عنده أول ما يفتح التطبيق ويحدّث)'; }
        if (inp) inp.value = '';
        toast('الطلب راح لـ' + r.name);
        softRefreshFriends();
      }).catch(function () {
        fa.disabled = false;
        if (msg) { msg.hidden = false; msg.textContent = 'حصلت مشكلة — جرّب تاني'; }
      });
    });
    var fr = document.getElementById('friendsRefresh');
    if (fr) fr.addEventListener('click', function () {
      fr.disabled = true;
      fr.textContent = 'بحدث…';
      refreshFriends().then(function (r) {
        fr.disabled = false;
        fr.textContent = 'حدّث الأصدقاء والطلبات';
        if (!r.ok) {
          var m = document.getElementById('friendMsg');
          if (m) { m.hidden = false; m.textContent = 'مش قادر أوصل للسيرفر — اتأكد من النت وجرّب تاني'; }
          toast('مش قادر أوصل للسيرفر — جرّب تاني');
          return;
        }
        toast('اتحدث');
        render('friends');
      });
    });
    view.querySelectorAll('[data-facc]').forEach(function (b) {
      b.addEventListener('click', function () {
        var code = b.getAttribute('data-facc');
        var item = (state.social.inReq || []).filter(function (x) { return x.from && x.from.code === code; })[0];
        if (!item) return;
        b.disabled = true;
        acceptRequest(item).then(function (ok) {
          if (!ok) {
            b.disabled = false;
            toast('مش قادر أقبل الطلب — اتأكد من النت وجرّب تاني');
            return;
          }
          toast('اتقبل — بقيتوا أصدقاء');
          refreshFriends().then(function () { render('friends'); });
        });
      });
    });
    view.querySelectorAll('[data-frej]').forEach(function (b) {
      b.addEventListener('click', function () {
        var code = b.getAttribute('data-frej');
        var item = (state.social.inReq || []).filter(function (x) { return x.from && x.from.code === code; })[0];
        if (!item) return;
        rejectRequest(item).then(function (ok) {
          if (!ok) { toast('مش قادر أرفض الطلب — اتأكد من النت وجرّب تاني'); return; }
          toast('اترفض');
          render('friends');
        });
      });
    });
    view.querySelectorAll('[data-finv]').forEach(function (b) {
      b.addEventListener('click', function () {
        b.disabled = true;
        inviteFriend(b.getAttribute('data-finv')).then(function (r) {
          b.disabled = false;
          if (!r.ok) { toast(r.msg || 'مش عارف أبعت الدعوة'); return; }
          toast(r.sent ? 'الدعوة راحت لصاحبك' : 'اتعملت غرفة بس الدعوة مش راحت — ابعت اللينك');
          shareLink(r.link);
          render('friends');
        });
      });
    });
    view.querySelectorAll('[data-fjoin]').forEach(function (b) {
      b.addEventListener('click', function () {
        var code = b.getAttribute('data-fjoin');
        if (code) loadRoomByCode(code);
      });
    });
    view.querySelectorAll('[data-fprof]').forEach(function (b) {
      b.addEventListener('click', function () {
        friendOpen = b.getAttribute('data-fprof');
        render('friends');
      });
    });
    var fc = document.getElementById('fclose');
    if (fc) fc.addEventListener('click', function () { friendOpen = null; render('friends'); });
    view.querySelectorAll('[data-fblock]').forEach(function (b) {
      b.addEventListener('click', function () {
        blockFriend(b.getAttribute('data-fblock'));
        toast('اتحظر على جهازك');
        render('friends');
      });
    });
    view.querySelectorAll('[data-fdel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var code = b.getAttribute('data-fdel');
        removeFriend(code).then(function () { toast('اتشال من أصدقائك'); render('friends'); });
      });
    });
    view.querySelectorAll('[data-funblock]').forEach(function (b) {
      b.addEventListener('click', function () { unblock(b.getAttribute('data-funblock')); render('friends'); });
    });
    var play = document.getElementById('chPlay');
    if (play) play.addEventListener('click', function () {
      window.PB_CHALLENGE = { seed: activeCh.seed, n: activeCh.n };
      openGame(activeCh.g);
    });
    var sh = document.getElementById('chShare');
    if (sh) sh.addEventListener('click', function () { shareLink(challengeLink(activeCh.code)); });
    view.querySelectorAll('[data-mk]').forEach(function (b) {
      b.addEventListener('click', function () {
        b.disabled = true;
        makeChallenge(b.getAttribute('data-mk')).then(function (r) {
          b.disabled = false;
          if (!r.ok) {
            var m = document.getElementById('mkMsg');
            if (m) { m.hidden = false; m.textContent = r.msg; }
            return;
          }
          render('friends');
          loadRoomByCode(r.code);
          shareLink(r.link);
        });
      });
    });
    view.querySelectorAll('[data-copy]').forEach(function (b) {
      b.addEventListener('click', function () {
        var r = state.rooms[Number(b.getAttribute('data-copy'))];
        if (r) shareLink(challengeLink(r.code));
      });
    });
    view.querySelectorAll('[data-open]').forEach(function (b) {
      b.addEventListener('click', function () { loadRoomByCode(b.getAttribute('data-open')); });
    });
  }

  var lbTab = 'global';
  function screenBoard() {
    return '<h1 class="screen-title">قائمة المتصدرين</h1>' +
      '<div class="lbtabs">' +
        '<button class="' + (lbTab === 'global' ? 'on' : '') + '" data-lb="global">عالمي</button>' +
        '<button class="' + (lbTab === 'friends' ? 'on' : '') + '" data-lb="friends">أصدقاء</button>' +
      '</div>' +
      '<div id="lbWrap"><div class="empty">بيتم تحميل الترتيب…</div></div>' +
      '<div class="sec"><h2>نتايجك</h2><span style="font-size:11.5px;color:var(--muted-2)">على الجهاز ده بس</span></div>' +
      '<div class="pcard" style="padding:6px 14px">' + bestsList() + '</div>';
  }

  function bestsList() {
    var html = '', any = false;
    allGames().forEach(function (g) {
      var b = bestOf(g.id);
      if (b === null) return;
      any = true;
      html += '<div class="bestrow"><div class="ic">' + (ICONS[g.id] || ICONS.flip) + '</div>' +
        '<div class="nm">' + g.title + '</div><div class="v">' + fmt(b, g) + '</div></div>';
    });
    return any ? html : '<div class="empty">لسه مفيش نتايج. العب أول لعبة وهتظهر هنا.</div>';
  }

  function matchesList() {
    var moreNote = '';
    if (srvOk() && state.srv.m > state.matches.length) {
      moreNote = '<p class="devnote">حسابك عليه ' + state.srv.m + ' ماتش على السيرفر — القايمة دي بتعرض ماتشات الجهاز ده (' + state.matches.length + ').</p>';
    }
    if (!state.matches.length) {
      return '<div class="empty">' + (srvOk() && state.srv.m > 0
        ? 'حسابك عليه ' + state.srv.m + ' ماتش على السيرفر، بس مفيش ماتشات متسجلة على الجهاز ده.'
        : 'لسه مفيش ماتشات. العب أول لعبة وهتلاقي نتيجتها هنا.') + '</div>' + moreNote;
    }
    var html = '<div class="mlist">';
    state.matches.slice(0, 8).forEach(function (m) {
      var g = m.g === 'flip' ? FLIP : BY_ID[m.g];
      if (!g) return;
      var mm = meta(g);
      html += '<div class="mrow"><span class="ic ' + mm.tone + '">' + (ICONS[g.id] || ICONS.flip) + '</span>' +
        '<span class="mi"><b>' + g.title + '</b><span>' + relTime(m.t) + '</span></span>' +
        '<span class="mscore">' + fmt(m.s, g) + '</span>' +
        '<span class="mpill ' + (m.w ? 'win' : 'lose') + '">' + (m.w ? 'فوز' : 'لعب') + '</span></div>';
    });
    return html + '</div>' + moreNote;
  }

  function screenProfile() {
    var badges = [
      { on: cntMatches() >= 1, icon: '▶', t: 'أول لعبة' },
      { on: cntMatches() >= 10, icon: '١٠', t: '١٠ ألعاب' },
      { on: Object.keys(state.bests).length >= 3, icon: '★', t: '٣ أرقام' },
      { on: state.day.claimed, icon: '✓', t: 'تحدي اليوم' },
      { on: state.coins >= 100, icon: '◉', t: '١٠٠ عملة' }
    ];
    var html = '<h1 class="screen-title">البروفايل</h1>' +
      '<div class="pcard">' +
        '<div class="row">' +
          '<button class="avaBtn" id="avaPick" aria-label="غيّر الصورة">' + avaHTML('avatar') + '<i class="cam">✎</i></button>' +
          '<div class="meta"><b id="pName">' + state.player.name + '</b>' +
            '<span>الجهاز ده بس — تروح لو مسحت بيانات المتصفح أو غيّرت الموبايل</span>' +
            '<button class="edname" id="nameEdit">✎ غيّر الاسم</button></div>' +
        '</div>' +
        '<div class="nameform" id="nameForm" hidden>' +
          '<input id="nameInput" maxlength="14" value="' + state.player.name.replace(/"/g, '&quot;') + '" />' +
          '<button id="nameSave">حفظ</button><button id="nameCancel" class="ghostb">إلغاء</button>' +
        '</div>' +
        '<div class="xpbar"><i style="width:' + (xpInLevel() === 0 ? 0 : Math.max(2, Math.floor((xpInLevel() / XP_PER_LEVEL) * 100))) + '%"></i></div>' +
        '<div class="xprow"><span>Lv.' + level() + '</span><span>' + xpInLevel() + ' نقطة من ' + XP_PER_LEVEL + '</span></div>' +
        pinNudgeBanner() +
        '<div class="kpis">' +
          '<div class="kpi"><b>' + cntMatches() + '</b><small>ماتش</small></div>' +
          '<div class="kpi"><b>' + cntWins() + '</b><small>فوز</small></div>' +
          '<div class="kpi"><b>' + cntGames() + '</b><small>ألعاب مختلفة لعبتها</small></div>' +
        '</div>' +
        '<div class="idrow"><span>الحساب</span><b>' + (state.player.kind === 'account' ? 'حساب على الجهاز ده' : 'ضيف — على الجهاز ده') + '</b></div>' +
        '<p class="linknote">لو ربطت حساب: نتايجك وماتشاتك بتتنقل كلها، والعملات وXP بياخدوا الرقم الأعلى بين الحساب والضيف — مش المجموع، عشان مفيش مكافآت تتضاعف.</p>' +
        '<div class="idrow"><span>معرّفك العام</span><b>' + ((state.social && state.social.handle) || '—') + '</b></div>' +
        '<button class="btn ghost" style="margin-top:10px" id="pinSetBtn">' + (state.pinOn ? 'تغيير الرقم السري' : 'فعّل الحماية برقم سري') + '</button>' +
        '<button class="btn ghost" style="margin-top:10px" id="revokeBtn">إنهاء كل الجلسات على الأجهزة التانية</button>' +
      '</div>' +
      '<div class="sec"><h2>آخر الماتشات</h2><span style="font-size:11.5px;color:var(--muted-2)">آخر ٨</span></div>' +
      matchesList() +
      '<div class="sec"><h2>إنجازاتي</h2></div>' +
      '<div class="badges">';
    badges.forEach(function (b) {
      html += '<div class="badge' + (b.on ? ' on' : '') + '"><div class="b">' + b.icon + '</div><span>' + b.t + '</span></div>';
    });
    html += '</div><div class="sec"><h2>أفضل نتايجك</h2></div>' +
      '<div class="pcard" style="padding:6px 14px">' + bestsList() + '</div>' +
      '<button class="btn ghost" style="margin-top:6px" id="linkBtn">' +
        (state.player.kind === 'account' ? 'اربط حساب تاني' : 'اربط الحساب') + '</button>' +
      '<button class="btn ghost" style="margin-top:6px" id="signInBtn2">تسجيل الدخول لحساب على النت</button>' +
      '<div id="linkBox" hidden style="margin-top:10px;padding:12px;border:1px solid var(--line-2);border-radius:14px;background:rgba(255,255,255,.04)">' +
        '<b style="display:block;font-size:13.5px;margin-bottom:6px">الربط ده على الجهاز ده بس</b>' +
        '<p style="font-size:12px;line-height:1.7;color:var(--muted);margin:0 0 6px">مفيش حساب على النت، ومفيش مزامنة بين الأجهزة. الربط بيحوّل تقدّمك لاسم حساب إنت بتختاره، وبيفضل محفوظ في المتصفح ده لوحده.</p>' +
        '<p style="font-size:12px;line-height:1.7;color:var(--muted);margin:0 0 10px">لو مسحت بيانات المتصفح أو غيّرت الموبايل، النتايج والربط بيروحوا معاهم.</p>' +
        '<input id="linkAcc" maxlength="64" placeholder="اكتب كود الحساب" style="width:100%;box-sizing:border-box;border-radius:10px;border:1px solid var(--line-2);background:rgba(0,0,0,.25);color:#fff;padding:10px;font-size:13px;direction:ltr;text-align:left" />' +
        '<div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">' +
          '<button class="btn accent" id="linkGo" style="width:100%;white-space:nowrap">اربط على الجهاز ده</button>' +
          '<button class="btn ghost" id="linkCancel" style="width:100%">إلغاء</button>' +
        '</div>' +
        '<div id="linkErr" hidden style="margin-top:8px;font-size:12px;color:#FFB4A8"></div>' +
      '</div>' +
      '<div style="text-align:center;font-size:11px;color:var(--muted-2);margin:16px 0 4px;direction:ltr">PlayBox ' + BUILD + ' · ' + BUILT_AT + '</div>';
    return html;
  }

  function saveName() {
    var inp = document.getElementById('nameInput');
    if (!inp) return;
    var v = (inp.value || '').trim().slice(0, 14);
    if (!v) { toast('اكتب اسم الأول'); return; }
    state.player.name = v; save(); paintHeader(); render('profile'); toast('الاسم اتغيّر');
  }
  function onAvaFile(e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    if (f.type.indexOf('image/') !== 0) { toast('اختار صورة'); return; }
    var r = new FileReader();
    r.onerror = function () { toast('مش عارف أقرا الملف'); };
    r.onload = function () {
      var img = new Image();
      img.onerror = function () { toast('الصورة مش مقروءة'); };
      img.onload = function () {
        var c = document.createElement('canvas'); c.width = 160; c.height = 160;
        var ctx = c.getContext('2d');
        var sm = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - sm) / 2, (img.height - sm) / 2, sm, sm, 0, 0, 160, 160);
        try { state.player.avatar = c.toDataURL('image/jpeg', 0.82); }
        catch (err) { toast('مش عارف أقرا الصورة دي'); return; }
        save(); paintHeader(); render('profile'); toast('الصورة اتغيّرت');
      };
      img.src = r.result;
    };
    r.readAsDataURL(f);
  }
  function openAvaPicker() {
    var inp = document.getElementById('avaFile');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'avaFile'; inp.hidden = true;
      inp.addEventListener('change', onAvaFile);
      document.body.appendChild(inp);
    }
    inp.value = '';
    inp.click();
  }
  function wireProfile() {
    publishCard();
    var pick = document.getElementById('avaPick');
    if (pick) pick.addEventListener('click', openAvaPicker);
    var ed = document.getElementById('nameEdit');
    var form = document.getElementById('nameForm');
    var inp = document.getElementById('nameInput');
    if (ed && form && inp) ed.addEventListener('click', function () { form.hidden = false; inp.focus(); inp.select(); });
    var cancel = document.getElementById('nameCancel');
    if (cancel && form) cancel.addEventListener('click', function () { form.hidden = true; });
    var sv = document.getElementById('nameSave');
    if (sv) sv.addEventListener('click', saveName);
    if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') saveName(); });

    var lbtn = document.getElementById('linkBtn');
    var lbox = document.getElementById('linkBox');
    if (lbtn && lbox) lbtn.addEventListener('click', function () {
      lbox.hidden = !lbox.hidden;
      var ai = document.getElementById('linkAcc');
      if (ai && !lbox.hidden) ai.focus();
    });
    var psb = document.getElementById('pinSetBtn');
    if (psb) psb.addEventListener('click', function () {
      pinOverlay('set', function (pin, done) {
        withSession('/pin/set', { pin: pin, dev: devId }).then(function (res) {
          if (res && res.json && res.json.ok) {
            done(true);
            state.pinOn = true; save();
            var rec = res.json.recovery || '';
            var ov2 = document.createElement('div');
            ov2.setAttribute('style', 'position:fixed;inset:0;z-index:9999;background:rgba(12,6,28,.95);display:flex;align-items:center;justify-content:center;padding:20px');
            ov2.innerHTML = '<div style="background:#241a44;border-radius:18px;padding:22px;max-width:360px;width:100%;text-align:center;color:#fff">' +
              '<div style="font-size:17px;font-weight:700;margin-bottom:8px">احفظ كود الاسترجاع ده</div>' +
              '<div style="font-size:13px;opacity:.8;line-height:1.7;margin-bottom:12px">هيتعرض مرة واحدة بس. لو نسيت الرقم السري، بيه تحدد رقم جديد.</div>' +
              '<div style="font-size:22px;letter-spacing:3px;background:#1a1330;padding:12px;border-radius:12px;margin-bottom:10px">' + esc(rec) + '</div>' +
              '<button id="recCopy" style="width:100%;padding:11px;border-radius:12px;border:1px solid #4b3a7a;background:transparent;color:#d9ccff;font-size:14px;margin-bottom:12px">انسخ الكود</button>' +
              '<label style="display:flex;align-items:center;gap:8px;justify-content:center;font-size:13.5px;margin-bottom:12px"><input type="checkbox" id="recChk" style="width:18px;height:18px" /> أنا حفظت الكود في مكان آمن</label>' +
              '<button id="recOk" disabled style="width:100%;padding:13px;border-radius:12px;border:0;background:#7B3FF2;color:#fff;font-size:15px;font-weight:700;opacity:.5">تمام</button>' +
              '<div style="font-size:11.5px;opacity:.6;margin-top:10px">الكود مش هيظهر تاني بعد كده</div>' +
              '</div>';
            document.body.appendChild(ov2);
            var chk = ov2.querySelector('#recChk');
            var okB = ov2.querySelector('#recOk');
            chk.addEventListener('change', function () {
              okB.disabled = !chk.checked;
              okB.style.opacity = chk.checked ? '1' : '.5';
            });
            ov2.querySelector('#recCopy').addEventListener('click', function () {
              try {
                if (navigator.clipboard) navigator.clipboard.writeText(rec).then(function () { toast('الكود اتنسخ'); }, function () { toast('مش عارف أنسخ — اكتبه بإيدك'); });
                else toast('الكود: ' + rec);
              } catch (e) { toast('مش عارف أنسخ — اكتبه بإيدك'); }
            });
            ov2.querySelector('#recOk').addEventListener('click', function () { ov2.remove(); render('profile'); });
          } else {
            done(false, (res && res.json && res.json.error === 'bad-pin-format') ? 'الرقم لازم يكون من ٦ لـ٨ أرقام' : 'مش قادر دلوقتي — جرب تاني');
          }
        }).catch(function () { done(false, 'مش قادر أوصل للسيرفر'); });
      });
    });

    var rvk = document.getElementById('revokeBtn');
    if (rvk) rvk.addEventListener('click', function () {
      rvk.disabled = true;
      withSession('/session/revoke', {}).then(function (res) {
        rvk.disabled = false;
        if (res && res.json && res.json.token) {
          state.token = res.json.token; state.tokenFor = myCode(); save();
          toast('اتعمل — أي جهاز تاني كان داخل بحسابك خرج بره');
        } else {
          toast('مش قادر دلوقتي — اتأكد من النت وجرب تاني');
        }
      });
    });
    var lc = document.getElementById('linkCancel');
    if (lc && lbox) lc.addEventListener('click', function () { lbox.hidden = true; });
    var lg = document.getElementById('linkGo');
    if (lg) lg.addEventListener('click', doLinkAccount);
    var si2 = document.getElementById('signInBtn2');
    if (si2) si2.addEventListener('click', signInOverlay);
  }

  /* ربط الحساب: محلي بالكامل — مفيش أي طلب على النت */
  function doLinkAccount() {
    var inp = document.getElementById('linkAcc');
    var err = document.getElementById('linkErr');
    function fail(msg) {
      if (err) { err.textContent = msg; err.hidden = false; }
      toast(msg);
    }
    var accId = ((inp && inp.value) || '').trim().toUpperCase();
    if (!accId) { fail('اكتب كود الحساب الأول'); return; }
    var guestId = state.player.guestId || (state.player.kind === 'guest' ? state.player.id : null);
    if (!guestId) { fail('مفيش تقدّم على الجهاز ده يتربط'); return; }
    if (state.player.kind === 'account' && state.player.accountId === accId) { fail('إنت مربوط بالكود ده بالفعل'); return; }
    var r = linkGuestToAccount({ guestId: guestId, accountId: accId });
    if (r && r.ok) {
      toast(r.already ? 'إنت مربوط بالكود ده بالفعل' : 'اتربط على الجهاز ده ✓');
      render('profile');
      return;
    }
    var why = {
      'missing-ids': 'ناقص كود الحساب',
      'bad-account-id': 'الكود لازم يكون ٦ حروف أو أرقام على الأقل',
      'guest-mismatch': 'مفيش تقدّم ضيف على الجهاز ده',
      'already-linked-to-other-account': 'الجهاز مربوط بحساب تاني بالفعل',
      'write-failed': 'المتصفح رفض يحفظ — جرّب تاني'
    }[r && r.reason] || 'مش عارف أربط دلوقتي — جرّب تاني';
    fail(why);
  }

  var SCREENS = { home: screenHome, games: screenGames, friends: screenFriends, board: screenBoard, profile: screenProfile };

  function render(tab) {
    view.innerHTML = SCREENS[tab]();
    if (tab === 'board') paintBoard();
    if (tab === 'profile') wireProfile();
    if (tab === 'friends') wireFriends();
    if (tab === 'games') {
      var inp = document.getElementById('gameSearch');
      if (inp) {
        inp.addEventListener('input', function () {
          searchTerm = inp.value;
          var grid = document.getElementById('tilesGrid');
          if (!grid) return;
          grid.innerHTML = allGames().filter(function (g) {
            if (catFilter !== 'الكل' && meta(g).cat !== catFilter) return false;
            return normText(g.title).indexOf(normText(searchTerm)) >= 0;
          }).map(gcard).join('') || '<div class="empty">مفيش لعبة بالاسم ده</div>';
        });
      }
    }
  }

  function setTab(tab) {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === tab);
    });
  }

  /* ---------------- leaderboard ---------------- */
  function lbCache() {
    try { return JSON.parse(localStorage.getItem(LB_KEY) || 'null'); } catch (e) { return null; }
  }
  function paintBoard() {
    var wrap = document.getElementById('lbWrap');
    if (!wrap) return;
    if (lbTab === 'weekly') lbTab = 'global';
    if (lbTab === 'friends') {
      wrap.innerHTML = '<div class="empty">ترتيب الأصدقاء محتاج حساب — جاي في التحديث الجاي.<br>الترتيب العالمي شغال دلوقتي.</div>';
      return;
    }
    var cached = lbCache();
    if (cached && cached.rows) { drawRows(wrap, cached.rows, true); }
    withSession('/board', {})
      .then(function (res) { return (res && res.json) || {}; })
      .then(function (data) {
        var raw = (data && (data.rows || data.board || data)) || [];
        if (!Array.isArray(raw)) raw = [];
        var rows = raw.map(function (r) {
          if (Array.isArray(r)) return { n: r[1] || '', s: Number(r[2] || 0) };
          return { n: r.n || r.name || '', s: Number(r.s || r.score || 0) };
        }).filter(function (r) { return r.s > 0; }).sort(function (a, b) { return b.s - a.s; });
        if (!rows.length) { if (!cached) drawRows(wrap, null, false); return; }
        try { localStorage.setItem(LB_KEY, JSON.stringify({ rows: rows.slice(0, 30), at: Date.now() })); } catch (e) {}
        drawRows(wrap, rows, false);
        var leg = Array.isArray(data.legacy) ? data.legacy : [];
        if (leg.length) {
          var lh = '<div class="sec"><h2>السجل السابق</h2></div>' +
            '<div class="empty" style="text-align:start;line-height:1.7">نتائج مسجلة في النظام القديم، ولم يتم التحقق من ارتباطها بحسابات اللاعبين.</div>' +
            '<div class="pcard" style="padding:6px 14px">' +
            leg.slice(0, 20).map(function (r, i) {
              return '<div class="idrow"><span>' + (i + 1) + '. ' + esc(r.n) + '</span><b>' + fmt(r.s, { unit: 'نقطة' }) + '</b></div>';
            }).join('') + '</div>';
          wrap.insertAdjacentHTML('beforeend', lh);
        }
      })
      .catch(function () { if (!cached) drawRows(wrap, null, true); });
  }
  function initials(name) {
    var n = String(name || 'لاعب').trim();
    return n.slice(0, 1);
  }
  function dedupe(rows) {
    var seen = {}, out = [];
    rows.forEach(function (r) {
      var k = String(r.n || '').trim();
      if (k && seen[k]) return;
      if (k) seen[k] = 1;
      out.push(r);
    });
    return out;
  }
  function drawRows(wrap, rows, offline) {
    rows = rows ? dedupe(rows) : rows;
    if (!rows || !rows.length) {
      wrap.innerHTML = '<div class="empty">الترتيب مش متاح دلوقتي. جرّب تاني وانت متصل.</div>';
      return;
    }
    var top = rows.slice(0, 3);
    var rest = rows.slice(3, 10);
    var html = '<div class="podium">';
    var order = [{ i: 1, cls: 'second' }, { i: 0, cls: 'first' }, { i: 2, cls: 'third' }];
    order.forEach(function (o) {
      var r = top[o.i];
      if (!r) return;
      html += '<div class="pod ' + o.cls + '"><div class="av">' + initials(r.n) + '</div>' +
        '<div class="nm">' + esc(r.n || 'لاعب') + '</div><div class="sc">' + fmt(r.s, { unit: 'نقطة' }) + '</div>' +
        '<div class="base">' + (o.i + 1) + '</div></div>';
    });
    html += '</div>';
    rest.forEach(function (r, i) {
      html += '<div class="lbrow"><div class="pos">' + (i + 4) + '</div>' +
        '<div class="av2">' + initials(r.n) + '</div>' +
        '<div class="nm">' + esc(r.n || 'لاعب') + '</div>' +
        '<div class="sc">' + fmt(r.s, { unit: 'نقطة' }) + '</div></div>';
    });
    if (offline) html += '<div class="empty" style="padding:8px">من غير نت · آخر ترتيب محفوظ</div>';
    wrap.innerHTML = html;
  }

  /* ---------------- player ---------------- */
  var playerEl = document.getElementById('player');
  var pBody = document.getElementById('pBody');
  var pEnd = document.getElementById('pEnd');
  var pTitle = document.getElementById('pTitle');
  var pBest = document.getElementById('pBest');
  var currentGame = null, currentObj = null, frameEl = null;

  function gameById(id) { return id === 'flip' ? FLIP : (BY_ID[id] || null); }

  function clearStage() {
    Array.prototype.slice.call(pBody.children).forEach(function (n) { if (n !== pEnd) n.remove(); });
    pEnd.hidden = true;
    pEnd.innerHTML = '';
  }

  function openGame(id) {
    var g = gameById(id);
    if (!g) {
      /* لينك غلط أو لعبة مش موجودة: رسالة واضحة بدل شاشة فاضية */
      toast('اللعبة دي مش موجودة');
      if (history.replaceState) history.replaceState(null, '', '#/home');
      route();
      return;
    }
    if (!(activeCh && activeCh.g === id && window.PB_CHALLENGE)) window.PB_CHALLENGE = null;
    currentGame = g;
    curTicket = null;
    ensureTicket(id);
    currentObj = BY_ID[id] || null;
    if (g.__counted) g.__counted = false;
    pTitle.textContent = g.title;
    pBest.textContent = 'أفضل: ' + fmt(bestOf(id), g);
    playerEl.hidden = false;
    document.body.style.overflow = 'hidden';
    if (location.hash !== '#/play/' + id) history.pushState({ play: id }, '', '#/play/' + id);
    if (navigator.vibrate) { try { navigator.vibrate(10); } catch (e) {} }
    clearStage();

    if (g.external) {
      var lw = document.createElement('div');
      lw.className = 'pload';
      lw.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;background:#1B1147;z-index:2';
      lw.innerHTML = '<span class="spin"></span>';
      pBody.insertBefore(lw, pEnd);
      frameEl = document.createElement('iframe');
      frameEl.setAttribute('title', g.title);
      frameEl.setAttribute('allow', 'fullscreen; autoplay; vibration; clipboard-write');
      frameEl.src = g.external;
      pBody.insertBefore(frameEl, pEnd);
      var t = setTimeout(function () {
        if (!navigator.onLine) {
          lw.innerHTML = '<div class="offline"><b>محتاج نت أول مرة</b><p>اللعبة بتتحمل مرة واحدة بس، وبعد كده تشتغل من غير نت.</p><button class="btn sm" id="retryGame">جرّب تاني</button></div>';
          var rb = document.getElementById('retryGame');
          if (rb) rb.addEventListener('click', function () { lw.innerHTML = '<span class="spin"></span>'; frameEl.src = frameEl.src; });
        }
      }, 9000);
      frameEl.addEventListener('load', function () { clearTimeout(t); lw.remove(); });
    } else {
      var wrap = document.createElement('div');
      wrap.className = 'gwrap';
      pBody.insertBefore(wrap, pEnd);
      var api = {
        end: function (score, opts) { finish(score, opts || {}); },
        best: function () { return bestOf(id); },
        vibrate: function (ms) { if (navigator.vibrate) { try { navigator.vibrate(ms || 10); } catch (e) {} } },
        toast: toast,
        exit: closeGame,
        replay: reopen
      };
      try { currentObj.mount(wrap, api); }
      catch (err) { wrap.innerHTML = '<div class="empty">حصلت مشكلة في تحميل اللعبة.</div>'; }
    }
  }

  function reopen() { var id = currentGame && currentGame.id; cleanup(); openGame(id); }

  function finish(score, opts) {
    if (!currentGame) return;
    var g = currentGame;
    if (!currentGame.__counted) { currentGame.__counted = true; addPlay(g.id); }
    var hadBest = bestOf(g.id) !== null;
    var isRecord = (score === 0 && !g.lowerIsBetter && hadBest) ? false : recordBest(g.id, score, !!g.lowerIsBetter);
    var didWin = (opts.win === true) || (opts.win === undefined && isRecord);
    if (didWin) {
      state.wins[g.id] = (state.wins[g.id] || 0) + 1;
      state.lvl = 1 + Math.floor((state.xp || 0) / XP_PER_LEVEL);   // نفس معادلة السيرفر
    }
    state.matches.unshift({ id: state.player.id + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), g: g.id, s: score, w: didWin ? 1 : 0, t: Date.now() });
    state.matches = state.matches.slice(0, 20);
    /* نفس أرقام السيرفر بالظبط (فردي: فوز ٥ عملات و١٥ XP / خسارة ٢ و٥) —
       فاللي على الشاشة يطابق اللي في الحساب، وشغال أوفلاين كمان */
    var coins = didWin ? 5 : 2;
    var xp = didWin ? 15 : 5;
    state.coins += coins;
    state.xp += xp;
    save();
    var mid = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + g.id.slice(0, 4);
    ensureTicket(g.id).then(function (tid) {
      if (tid) {
        postMatch(mid, g.id, didWin, tid, function (j) {
          var box = document.getElementById('endRw');
          if (!box) return;
          if (j && j.counted && j.award) { box.innerHTML = rewardHTML(j.award); }
          else { box.innerHTML = '<span class="rw c" style="opacity:.85">' + notCountedText(j) + '</span>'; }
          try { paintHeader(); } catch (e) {}
        });
      }
    });
    publishCard();
    paintHeader();
    pBest.textContent = 'أفضل: ' + fmt(bestOf(g.id), g);
    pEnd.innerHTML =
      '<div class="cup">' + ICONS.trophy + '</div>' +
      '<div class="h">' + (opts.heading || (opts.win === false ? 'خسرت المرة دي' : (opts.win === true || isRecord ? 'مبروك!' : 'خلصت!'))) + '</div>' +
      '<div class="lbl">' + (opts.label || 'نتيجتك') + '</div>' +
      '<div class="big">' + (opts.bigText || (fmt(score, g) + ((g.unit || 'نقطة') === 'نقطة' ? '<small>نقطة</small>' : ''))) + '</div>' +
      (isRecord ? '<div class="newrec">★ رقم قياسي جديد</div>' : '<div class="lbl" style="margin-top:8px">أفضل نتيجة: ' + fmt(bestOf(g.id), g) + '</div>') +
      '<div class="rewards" id="endRw"><span class="rw c">★ +' + coins + ' عملة</span><span class="rw x">⚡ +' + xp + ' XP</span></div>' +
      (opts.note ? '<div class="note">' + opts.note + '</div>' : '') +
      (activeCh && activeCh.g === g.id ? chResultHTML(score) : '') +
      '<div class="acts">' +
        '<button class="btn accent" id="endReplay">' + (didWin ? ('المستوى التالي · Lv.' + level() + ' ›') : ('جرّب المستوى ده تاني · Lv.' + level() + ' ›')) + '</button>' +
        '<button class="btn ghost" id="endGames">العودة للرئيسية</button>' +
      '</div>';
    pEnd.hidden = false;
    var chs = document.getElementById('chSend');
    if (chs) chs.addEventListener('click', function () { shareLink(challengeLink(activeCh.code)); });
    var rb = document.getElementById('endReplay');
    if (rb) rb.addEventListener('click', function () { pEnd.hidden = true; reopen(); });
    var gb = document.getElementById('endGames');
    if (gb) gb.addEventListener('click', function () { closeGame(); goTab('home'); });
  }

  function chResultHTML(score) {
    var link = challengeLink(activeCh.code);
    if (activeCh.myScore === null) { activeCh.myScore = score; postResult(score); }
    var cmp = '';
    if (activeCh.theirs !== null && typeof activeCh.theirs === 'number') {
      var d = score - activeCh.theirs;
      cmp = '<div class="chcmp">' +
        '<div><b>إنت</b><span>' + score + '</span></div>' +
        '<div><b>' + activeCh.by + '</b><span>' + activeCh.theirs + '</span></div>' +
        '<div class="chwin">' + (d > 0 ? ('كسبت بفرق ' + d) : d < 0 ? ('خسرت بفرق ' + Math.abs(d)) : 'تعادل') + '</div></div>';
    } else {
      cmp = '<div class="chnote" style="margin-bottom:8px">نتيجتك اتسجلت في الغرفة — مستني صاحبك يلعب.</div>';
    }
    return '<div class="chshare">' + cmp +
      '<div class="chlbl">ابعت اللينك لصاحبك</div>' +
      '<input class="churl" readonly value="' + link.replace(/"/g, '&quot;') + '" />' +
      '<button class="btn accent" id="chSend">ابعت اللينك</button>' +
      '<div class="chnote">النتيجة محفوظة في الغرفة على السيرفر.</div></div>';
  }

  function cleanup() {
    if (currentObj && currentObj.unmount) { try { currentObj.unmount(); } catch (e) {} }
    if (frameEl) { try { frameEl.src = 'about:blank'; } catch (e) {} frameEl = null; }
    clearStage();
  }

  function closeGame() {
    closeGameSilent();
    if (history.replaceState) history.replaceState(null, '', '#/' + currentTab);
    route();
  }
  function closeGameSilent() {
    cleanup();
    currentGame = null; currentObj = null;
    playerEl.hidden = true;
    document.body.style.overflow = '';
  }

  /* ---------------- router ---------------- */
  var currentTab = 'home';
  function route() {
    if (document.getElementById('app').hidden) return;
    var h = (location.hash || '').replace(/^#\/?/, '');
    if (h.indexOf('play/') === 0) {
      var id = h.slice(5);
      if (!currentGame || currentGame.id !== id) { closeGameSilent(); openGame(id); }
      return;
    }
    if (currentGame) closeGameSilent();
    if (!h || ['home', 'games', 'friends', 'board', 'profile'].indexOf(h) < 0) h = (activeCh || roomLoading || roomErr) ? 'friends' : 'home';
    currentTab = h;
    setTab(h);
    render(h);
    if (state.token && (!state.srv || (Date.now() - (state.srvAt || 0)) > 60000)) refreshMe();
  }
  function goTab(tab) {
    if (history.replaceState) history.replaceState(null, '', '#/' + tab);
    route();
  }

  /* ---------------- events ---------------- */
  document.addEventListener('click', function (e) {
    var soon = e.target.closest('[data-soon]');
    if (soon) { toast(soon.getAttribute('data-soon')); return; }
    var pn = e.target.closest('[data-pinnow]');
    if (pn) { startPinSet(); return; }
    var ps = e.target.closest('[data-pinsnooze]');
    if (ps) { state.pinNudgeHidden = true; render(currentTab); return; }
    var qp = e.target.closest('[data-quick]');
    if (qp) { openGame(quickPick()); return; }
    var play = e.target.closest('[data-play]');
    if (play) { openGame(play.getAttribute('data-play')); return; }
    var tb = e.target.closest('[data-tab-btn]');
    if (tb) { goTab(tb.getAttribute('data-tab-btn')); return; }
    var cat = e.target.closest('[data-cat]');
    if (cat) { catFilter = cat.getAttribute('data-cat'); render('games'); return; }
    var lbt = e.target.closest('[data-lb]');
    if (lbt) { lbTab = lbt.getAttribute('data-lb'); render('board'); return; }
    var tab = e.target.closest('.tab');
    if (tab) { goTab(tab.getAttribute('data-tab')); return; }
  });
  document.getElementById('pBack').addEventListener('click', closeGame);
  window.addEventListener('popstate', function () { if (currentGame) closeGameSilent(); route(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && currentGame) closeGame();
  });

  /* ---------------- boot flow ---------------- */
  var splash = document.getElementById('splash');
  var onboard = document.getElementById('onboard');
  var welcome = document.getElementById('welcome');
  var app = document.getElementById('app');

  function startApp() {
    if (!activeCh) loadRoomFromUrl();
    welcome.hidden = true;
    onboard.hidden = true;
    splash.hidden = true;
    app.hidden = false;
    paintHeader();
    route();
  }
  function afterOnboard() {
    onboard.hidden = true;
    welcome.hidden = false;
  }
  document.getElementById('onbNext').addEventListener('click', afterOnboard);
  document.getElementById('onbSkip').addEventListener('click', afterOnboard);
  document.getElementById('guestBtn').addEventListener('click', function () {
    lsSet('pb.seen', '1');
    startApp();
  });
  var signInB = document.getElementById('signInBtn');
  if (signInB) signInB.addEventListener('click', function () {
    lsSet('pb.seen', '1');
    startApp();
    setTimeout(signInOverlay, 300);
  });
  var onbStart = document.getElementById('onbStart');
  if (onbStart) onbStart.addEventListener('click', function () {
    lsSet('pb.seen', '1');
    startApp();
  });

  setTimeout(function () {
    try { if (new URLSearchParams(location.search).get('ch')) lsSet('pb.seen', '1'); } catch (e) {}
    if (lsGet('pb.seen')) { startApp(); }
    else { splash.hidden = true; onboard.hidden = false; }
  }, 1200);

  /* ---------------- sw + prefetch ---------------- */
  function prefetchGame() {
    var c = navigator.connection;
    if (c && (c.saveData || /(^|-)2g/.test(c.effectiveType || ''))) return;
    fetch('../game6.html', { cache: 'force-cache' }).catch(function () {});
  }
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js')
        .then(function () { return navigator.serviceWorker.ready; })
        .then(function () { setTimeout(prefetchGame, 1200); })
        .catch(function () { prefetchGame(); });
    });
  } else {
    setTimeout(prefetchGame, 3000);
  }

  /* ---------------- register API ---------------- */
  window.PlayBox = {
    register: function (g) {
      if (!g || !g.id || BY_ID[g.id]) return;
      BY_ID[g.id] = g;
      GAMES.push(g);
    },
    fmt: fmt,
    toast: toast,
    linkGuestToAccount: linkGuestToAccount,
    guestId: function () { return state.player.guestId || (state.player.kind === 'guest' ? state.player.id : null); },
    accountKind: function () { return state.player.kind; }
  };

  /* transport for live two-player games (chess, domino) */
  window.PB_ROOM = {
    get: roomGet, put: roomPut, del: roomDel,
    append: function (code, seat, act, ns) {
      return withSession('/room/append', { ns: ns || 'hub', code: code, seat: seat, act: act });
    },
    move: function (code, g, i, ns) {
      return withSession('/room/move', { ns: ns || 'hub', code: code, g: g, i: i }).then(function (res) {
        return (res && res.json) || {};
      });
    },
    act: function (code, g, body, ns) {
      var b = { ns: ns || 'hub', code: code, g: g };
      for (var k in body) if (body.hasOwnProperty(k)) b[k] = body[k];
      return withSession('/room/move', b).then(function (res) { return (res && res.json) || {}; });
    },
    /* رصد: أي فرق بين اللي اتشاف على الشاشة واللي السيرفر أكده */
    mon: function (kind, detail) {
      try { withSession('/mon/report', { kind: String(kind || '').slice(0, 24), detail: String(detail || '').slice(0, 300) }).catch(function () {}); } catch (e) {}
    },
    matchRoom: function (code, g, ns) {
      return withSession('/match/room', { ns: ns || 'hub', room: code, g: g }).then(function (res) {
        if (res && res.json && res.json.me) applyServerCard(res.json.me);
        return (res && res.json) || {};
      });
    },
    ticket: function (g) { return ensureTicket(g); },
    code: roomCode, link: challengeLink, share: shareLink,
    invite: function () { return roomCode() + roomCode(); },
    ns: roomNs, sweep: sweepRooms, remember: rememberRoom, last: lastRoom,
    busy: function () { return roomBusy; },
    authFail: function () { return roomAuthFail; },
    authMsg: 'جلستك انتهت — حدّث الصفحة',
    busyMsg: 'الخدمة مشغولة دلوقتي — العب مع الكمبيوتر وجرّب تاني بعد شوية',
    me: { get id() { return roomMeId(); }, name: state.player.name }
  };

  /* الدومينو: ملف لوحده بيتحمّل من هنا عشان ما نحتاجش نعدّل index.html */
  (function () {
    if (window.__pbDominoLoaded) return;
    window.__pbDominoLoaded = true;
    var sc = document.createElement('script');
    sc.src = './game-domino.js?v=' + String(BUILD).replace(/^v/, '');
    sc.async = true;
    sc.onerror = function () {
      if (window.PlayBox && PlayBox.toast) PlayBox.toast('مش قادر أحمّل لعبة الدومينو — حدّث الصفحة وجرّب تاني');
    };
    document.head.appendChild(sc);
  })();
})();

/* ---------- عرض كود الغرفة صح: الأرقام والحروف اللاتينية جنب العربي بتتبدّل مكانها ---------- */
(function () {
  function fixCodes() {
    try {
      var els = document.querySelectorAll('.chlbl,.chk');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (!el.getAttribute || el.getAttribute('data-ltr') === '1') continue;
        var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nodes = [];
        while (w.nextNode()) nodes.push(w.currentNode);
        for (var k = 0; k < nodes.length; k++) {
          var n = nodes[k];
          if (!/[A-Z0-9]{5,8}/.test(n.nodeValue || '')) continue;
          var par = n.parentNode;
          if (par && par.nodeName === 'SPAN' && par.getAttribute('dir') === 'ltr') continue;
          var sp = document.createElement('span');
          sp.setAttribute('dir', 'ltr');
          sp.style.unicodeBidi = 'isolate';
          sp.style.display = 'inline-block';
          sp.textContent = n.nodeValue;
          if (par) par.replaceChild(sp, n);
        }
        el.setAttribute('data-ltr', '1');
      }
    } catch (e) {}
  }
  var tmr = null;
  function later() { if (tmr) return; tmr = setTimeout(function () { tmr = null; fixCodes(); }, 120); }
  try { new MutationObserver(later).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  document.addEventListener('DOMContentLoaded', later);
  setTimeout(later, 400);
})();
