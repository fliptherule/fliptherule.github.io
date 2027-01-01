/* Baloot — 32 cards, 4 players, 2 teams */
PlayBox.register({
  id: 'baloot',
  title: 'بلوت',
  line: '٤ لاعبين · حكم أو صن · ٨ جولات',
  unit: 'نقطة',
  icon: '🃏',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<rect x="46" y="20" width="40" height="56" rx="8" fill="#F4F1FF"/>' +
    '<text x="66" y="50" font-size="22" font-weight="700" text-anchor="middle" fill="#1B1230" font-family="sans-serif">A</text>' +
    '<text x="66" y="68" font-size="16" text-anchor="middle" fill="#C21C5B" font-family="sans-serif">♥</text>' +
    '<rect x="92" y="28" width="34" height="48" rx="7" fill="#7357E8"/>' +
    '<text x="109" y="58" font-size="18" font-weight="700" text-anchor="middle" fill="#FFB547" font-family="sans-serif">K</text>' +
    '</svg>',

  mount: function (root, api) {
    if (!document.getElementById('blStyle')) {
      var st = document.createElement('style');
      st.id = 'blStyle';
      st.textContent = [
        '.blbar{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;font-size:12px;color:#CFC7EA}',
        '.blpill{background:rgba(255,255,255,.07);border:1px solid var(--line-2);border-radius:999px;padding:4px 9px}',
        '.blpill.on{border-color:#FFB547;box-shadow:0 0 0 2px rgba(255,181,71,.25)}',
        '.bltable{width:100%;max-width:360px;margin:6px auto 0;background:radial-gradient(120% 90% at 50% 10%,#2B2154,#1A1338 70%);border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:10px 8px;min-height:210px}',
        '.bltrick{display:flex;justify-content:center;align-items:center;gap:6px;min-height:70px}',
        '.blslot{width:44px;height:60px;border-radius:8px;border:1px dashed rgba(255,255,255,.12);display:grid;place-items:center}',
        '.blcard{width:44px;height:60px;border-radius:8px;background:#F7F4FF;color:#1B1230;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-weight:700;font-size:15px;box-shadow:0 3px 8px rgba(0,0,0,.35);user-select:none}',
        '.blcard.red{color:#C21C5B}',
        '.blcard svg{width:15px;height:15px;fill:currentColor}',
        '.blcard.sm{width:38px;height:52px;font-size:13px}',
        '.blcard.sm svg{width:12px;height:12px}',
        '.blhand{display:flex;gap:3px;justify-content:center;flex-wrap:wrap;margin-top:8px}',
        '.blhand .blcard{cursor:pointer;transition:transform .12s;width:44px;height:60px}',
        '.blhand .blcard.dim{opacity:.22;filter:grayscale(.65)}',
        '.blhand .blcard.can{box-shadow:0 0 0 2px #FFB547,0 5px 12px rgba(0,0,0,.45);transform:translateY(-2px)}',
        '.blpanel{background:rgba(255,255,255,.05);border:1px solid var(--line-2);border-radius:14px;display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px;margin:6px 0;text-align:center}',
        '.blpanel h4{margin:0;font-size:14px;color:#fff}',
        '.blbtns{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}',
        '.blbtns button{background:rgba(255,255,255,.09);border:1px solid var(--line-2);color:#fff;border-radius:10px;padding:8px 12px;font-size:14px;font-weight:600}',
        '.blbtns button.red{color:#FF7BA9}',
        '.blmsg{text-align:center;font-size:13px;color:#CFC7EA;min-height:20px;margin-top:8px}',
        '.bllog{text-align:center;font-size:11px;color:#9F97C0;margin-top:4px}'
      ].join('\n');
      document.head.appendChild(st);
    }

    var SUITS = [{ n: 'سباتي', red: false }, { n: 'كوبا', red: true }, { n: 'ديناري', red: true }, { n: 'سيف', red: false }];
    var SPATH = [
      'M12 3c4.5 5.6 7.5 8 7.5 11.2a4.3 4.3 0 0 1-6.6 3.6l1 4.7h-3.8l1-4.7A4.3 4.3 0 0 1 4.5 14.2C4.5 11 7.5 8.6 12 3z',
      'M12 21s-8.2-5-8.2-10.2A4.6 4.6 0 0 1 12 7.4a4.6 4.6 0 0 1 8.2 3.4C20.2 16 12 21 12 21z',
      'M12 2.5l7 9.7-7 9.7-7-9.7z',
      'M12 3a4.1 4.1 0 0 1 3.5 6.2A4.1 4.1 0 1 1 12 15.2a4.1 4.1 0 1 1-3.5-6A4.1 4.1 0 0 1 12 3z'
    ];
    var RANKS = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
    var SEATS = ['إنت', 'خصم ١', 'شريكك', 'خصم ٢'];
    var TEAM_OF = [0, 1, 0, 1];
    var LEVELS = { easy: 'مبتدئ', mid: 'متوسط', hard: 'قوي' };
    var TARGET = 152;
    var CARD_PTS = { 14: 11, 10: 10, 13: 4, 12: 3, 11: 2 };

    var level = 'mid';
    var S = null, busy = false, over = false;
    var roundNote = '', ended = false;
    var net = { on: false, isHost: false, mySeat: 0, code: '', doc: null, pollT: null, applied: 0, seed: null, seats: [null, null, null, null], started: false, rebuilding: false, stale: false, logLen: 0, endShown: false };
    var stats = loadStats();

    function loadStats() {
      try { return JSON.parse(localStorage.getItem('playbox.baloot.v1') || 'null') || { wins: 0, best: 0, matches: 0 }; }
      catch (e) { return { wins: 0, best: 0, matches: 0 }; }
    }
    function saveStats(s) { try { localStorage.setItem('playbox.baloot.v1', JSON.stringify(s)); } catch (e) {} }

    function rankTxt(r) { return RANKS[r] || String(r); }
    function suitSVG(s) { return s < 0 ? '<span style="font-size:11px">صن</span>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + SPATH[s] + '"/></svg>'; }
    function cardHTML(c, extra) {
      var red = c.s === 1 || c.s === 2;
      return '<div class="blcard ' + (red ? 'red ' : '') + (extra || '') + '" data-r="' + c.r + '" data-s="' + c.s + '">' +
        '<span>' + rankTxt(c.r) + '</span>' + suitSVG(c.s) + '</div>';
    }
    function pts(c) { return CARD_PTS[c.r] || 0; }

    /* ---------- deck ---------- */
    function newDeck(seed) {
      var d = [];
      for (var s = 0; s < 4; s++) for (var r = 7; r <= 14; r++) d.push({ r: r, s: s });
      var rnd;
      if (seed !== undefined && seed !== null) {
        var x = (seed >>> 0) || 1;
        rnd = function () { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
      } else { rnd = Math.random; }
      for (var i = d.length - 1; i > 0; i--) {
        var j = Math.floor(rnd() * (i + 1));
        var t = d[i]; d[i] = d[j]; d[j] = t;
      }
      return d;
    }

    /* عشوائية الكمبيوتر من بذرة الغرفة — نفس الحالة لازم تطلع نفس الحركة في كل جلسة */
    var aiTick = 0;
    function aiRnd() {
      aiTick++;
      var x = (((net.seed || 1) >>> 0) ^ Math.imul(aiTick, 2654435761)) >>> 0;
      x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0;
      return x / 4294967296;
    }
    function roundSeed() {
      if (net.seed == null) return null;
      var x = ((net.seed >>> 0) ^ Math.imul(S.round + 5, 2654435761)) >>> 0;
      return x || 1;
    }

    /* ---------- match ---------- */
    function newMatch() {
      roundNote = ''; ended = false;
      S = { pts: [0, 0], round: 0, dealer: 0, hands: [[], [], [], []], trump: -1, hakim: -1, phase: 'bid', trick: [], tricks: [0, 0], trickPts: [0, 0], bidder: 0, highest: null, log: [], turn: 0, lead: 0, lastWinner: -1 };
      newRound();
    }

    function newRound() {
      S.round++;
      var d = newDeck(roundSeed());
      var canon = [d.slice(0, 8), d.slice(8, 16), d.slice(16, 24), d.slice(24, 32)];
      if (net.on) S.hands = [0, 1, 2, 3].map(function (l) { return canon[(l + net.mySeat) % 4]; });
      else S.hands = canon;
      S.trump = -1; S.hakim = -1; S.phase = 'bid'; S.trick = [];
      S.tricks = [0, 0]; S.trickPts = [0, 0]; S.baloot = [0, 0]; S.log = roundNote ? [roundNote] : [];
      var localDealer = net.on ? ((S.dealer - net.mySeat + 4) % 4) : (S.dealer % 4);
      S.bidder = localDealer; S.turn = S.bidder; S.highest = null; S.passCount = 0; S.lead = S.bidder; S.lastWinner = -1;
      busy = false; over = false;
      render(); step();
    }

    /* ---------- bidding ---------- */
    function bidText(b) { return b.sun ? 'صن' : 'حكم ' + SUITS[b.suit].n; }

    function doBid(seat, choice) {
      if (S.phase !== 'bid' || S.bidder !== seat || !choice) return;
      var passed = false;
      if (choice && choice.type === 'pass') {
        passed = true;
        S.passCount = (S.passCount || 0) + 1;
        S.log.push(SEATS[seat] + ' بس');
      } else {
        S.highest = { seat: seat, sun: choice.type === 'sun', suit: choice.type === 'sun' ? -1 : choice.suit };
        S.passCount = 0;
        S.log.push(SEATS[seat] + ' طلب ' + bidText(S.highest));
      }
      render();
      if (S.highest && S.highest.sun) { startPlay(); return; }
      if (!S.highest && S.passCount >= 4) { newRound(); return; }
      var next = (S.bidder + 1) % 4;
      if (S.highest && next === S.highest.seat) { startPlay(); return; }
      S.bidder = next; S.turn = next;
      render();
      step();
    }

    function startPlay() {
      if (S.phase === 'play') return;
      if (!S.highest) { newRound(); return; }
      S.hakim = S.highest.seat;
      S.trump = S.highest.sun ? -1 : S.highest.suit;
      S.phase = 'play';
      S.turn = S.hakim;
      S.lead = S.hakim;
      S.log.push(SEATS[S.hakim] + ' حكم بـ ' + (S.highest.sun ? 'صن' : SUITS[S.trump].n));
      render();
      step();
    }

    /* ---------- play ---------- */
    function cardPower(c) { return c.s === S.trump ? c.r + 30 : c.r; }

    function legalCards(seat) {
      var hand = S.hands[seat];
      if (!S.trick.length) return hand.slice();
      var led = S.trick[0].c.s;
      var follow = hand.filter(function (c) { return c.s === led; });
      return follow.length ? follow : hand.slice();
    }

    function trickWinner() {
      var best = S.trick[0];
      for (var i = 1; i < S.trick.length; i++) if (cardPower(S.trick[i].c) > cardPower(best.c)) best = S.trick[i];
      return best.seat;
    }

    function playCard(seat, card) {
      if (S.phase !== 'play' || S.turn !== seat || busy || S.trick.length >= 4) return false;
      var legal = legalCards(seat);
      if (!legal.some(function (c) { return c.r === card.r && c.s === card.s; })) return false;
      var hand = S.hands[seat];
      var idx = hand.findIndex(function (c) { return c.r === card.r && c.s === card.s; });
      hand.splice(idx, 1);
      S.trick.push({ seat: seat, c: card });
      S.turn = (S.turn + 1) % 4;
      render();
      if (S.trick.length === 4) {
        if (net.on || net.rebuilding) finishTrick();
        else { busy = true; setTimeout(finishTrick, 700); }
      }
      else step();
      return true;
    }

    function finishTrick() {
      if (S.trick.length !== 4) { busy = false; return; }
      var w = trickWinner();
      var t = TEAM_OF[w];
      var p = S.trick.reduce(function (a, x) { return a + pts(x.c); }, 0);
      S.trickPts[t] += p;
      S.tricks[t]++;
      if (S.trump >= 0) {
        S.trick.forEach(function (x) {
          if (x.c.s === S.trump && (x.c.r === 13 || x.c.r === 12)) S.baloot[t] = (S.baloot[t] || 0) + 1;
        });
      }
      S.lastWinner = w;
      S.trick = [];
      S.turn = w; S.lead = w;
      busy = false;
      render();
      if (S.hands[0].length === 0) { scoreRound(); return; }
      step();
    }

    function scoreRound() {
      var hakimTeam = TEAM_OF[S.hakim];
      var other = 1 - hakimTeam;
      // last trick bonus
      if (S.lastWinner >= 0) S.trickPts[TEAM_OF[S.lastWinner]] += 10;
      var balootTeam = S.baloot[hakimTeam] >= 2 ? hakimTeam : (S.baloot[other] >= 2 ? other : -1);
      if (balootTeam >= 0) S.trickPts[balootTeam] += 20;
      var a = S.trickPts[hakimTeam], b = S.trickPts[other];
      var made = a > b;
      var note;
      /* الاسم بيتقال من ناحية اللاعب: «فريقك» ولا «الخصم» — قبل كده كان مكتوب
         «الخصم خد» حتى لما النقط تروح لفريقي، فالرقم كان بيبان غلط على الشاشة */
      if (made) {
        S.pts[hakimTeam] += a;
        note = SEATS[S.hakim] + ' كسب الطلب (' + a + ' نقطة) لـ' + (hakimTeam === 0 ? 'فريقك' : 'الخصم');
      } else {
        S.pts[other] += a + b;
        note = SEATS[S.hakim] + ' كسر الطلب — ' + (other === 0 ? 'فريقك' : 'الخصم') + ' خد ' + (a + b) + ' نقطة';
      }
      roundNote = 'الجولة ' + S.round + ' خلصت · ' + note + ' · النتيجة ' + S.pts[0] + '–' + S.pts[1];
      S.log.push(note);
      render();
      nextRoundOrEnd();
    }

    function nextRoundOrEnd() {
      if (S.pts[0] >= TARGET || S.pts[1] >= TARGET) { endMatch(); return; }
      S.dealer = (S.dealer + 1) % 4;
      newRound();
    }

    function endMatch() {
      over = true;
      try {
        var R9 = R();
        if (R9 && R9.matchRoom && net.on && net.code) {
          R9.matchRoom(net.code, 'baloot', 'hub').then(function (res) {
            if (!res || !res.verified || typeof res.win !== 'boolean') return;
            var shownWin = (S.pts[0] >= TARGET && S.pts[0] > S.pts[1]);
            if (shownWin !== res.win && R9.mon) R9.mon('result-mismatch', 'baloot ' + net.code + ' shown:' + (shownWin ? 'win' : 'lose') + ' srv:' + (res.win ? 'win' : 'lose'));
          }).catch(function () {});
        }
      } catch (e) {}
      render();
      if (!net.on && !net.rebuilding) setTimeout(showEnd, 600);
    }

    function showEnd() {
      var win = S.pts[0] >= TARGET && S.pts[0] > S.pts[1];
      stats.matches = (stats.matches || 0) + 1;
      if (win) { stats.wins++; if (S.pts[0] > (stats.best || 0)) stats.best = S.pts[0]; }
      saveStats(stats);
      api.end(S.pts[0], {
        win: win,
        heading: win ? 'مبروك، كسبت!' : 'خسرت الماتش',
        label: 'نقاط فريقك',
        note: 'النتيجة ' + S.pts[0] + ' – ' + S.pts[1] + ' · المستوى: ' + LEVELS[level]
      });
    }

    /* ---------- AI ---------- */
    function handStrength(hand) {
      var bySuit = [0, 0, 0, 0];
      hand.forEach(function (c) { bySuit[c.s] += (c.r >= 12 ? 3 : 1) + pts(c) / 4; });
      var best = 0;
      for (var i = 1; i < 4; i++) if (bySuit[i] > bySuit[best]) best = i;
      return { suit: best, score: bySuit[best] };
    }

    function aiBid(seat) {
      var h = handStrength(S.hands[seat]);
      var strong = h.score >= (level === 'hard' ? 9 : 11);
      if (S.highest) {
        // someone already bid: raise with sun only if very strong
        if (level !== 'easy' && h.score >= 15 && !S.highest.sun) return { type: 'sun' };
        return { type: 'pass' };
      }
      if (strong) return { type: 'suit', suit: h.suit };
      if (level === 'hard' && h.score >= 8) return { type: 'suit', suit: h.suit };
      return { type: 'pass' };
    }

    function aiPlay(seat) {
      var legal = legalCards(seat);
      if (legal.length === 1) return legal[0];
      var led = S.trick.length ? S.trick[0].c.s : -1;
      var partner = (seat + 2) % 4;
      var w = S.trick.length ? trickWinner() : -1;
      function low(cs) { return cs.slice().sort(function (a, b) { return cardPower(a) - cardPower(b); })[0]; }
      function high(cs) { return cs.slice().sort(function (a, b) { return cardPower(b) - cardPower(a); })[0]; }
      if (led === -1) {
        var trumps = legal.filter(function (c) { return c.s === S.trump; });
        if (S.trump >= 0 && trumps.length >= 3 && level !== 'easy') return high(trumps);
        if (level === 'easy') return legal[Math.floor(Math.random() * legal.length)];
        var ace = legal.filter(function (c) { return c.r === 14; });
        if (ace.length) return ace[0];
        return low(legal);
      }
      if (w === partner) return low(legal);
      var cur = S.trick.reduce(function (a, b) { return cardPower(a.c) >= cardPower(b.c) ? a : b; }).c;
      var beat = legal.filter(function (c) { return cardPower(c) > cardPower(cur); });
      if (beat.length) return low(beat);
      return low(legal);
    }

    function step() {
      if (over || busy || net.rebuilding) return;
      if (net.on) return;
      if (S.turn === 0) return;
      busy = true;
      setTimeout(function () {
        busy = false;
        if (over || S.turn === 0) return;
        if (S.phase === 'bid') doBid(S.bidder, aiBid(S.bidder));
        else if (S.phase === 'play') playCard(S.turn, aiPlay(S.turn));
      }, level === 'hard' ? 520 : 640);
    }


    /* ---------------- تحدي صاحبك: غرفة ٤ مقاعد ---------------- */
    function R() { return window.PB_ROOM || null; }
    function myId() { var r = R(); return r && r.me ? r.me.id : ''; }
    /* المقعد على السيرفر = المقعد المحلي + مقعدي أنا */
    function sameId(a, b) { return String(a || '').toUpperCase() === String(b || '').toUpperCase(); }
    function srvSeat(localSeat) { return ((localSeat || 0) + (net.mySeat || 0)) % 4; }
    /* صاحب الغرفة بس بيبعت حركات الكمبيوتر — منع سباق مزدوج */
    function pushAi(a) { if (net.on && net.isHost && !net.rebuilding && !net.stale) pushAction(a); }
    function myName() { var r = R(); return r && r.me ? r.me.name : 'لاعب'; }
    function seatName(i) { var w = net.seats[i]; return w ? (w.name || 'لاعب') : 'فاضي'; }

    function seatKind(localSeat) {
      if (!net.on) return localSeat === 0 ? 'me' : 'ai';
      if (localSeat === 0) return 'me';
      var canonical = (localSeat + net.mySeat) % 4;
      var who = net.seats[canonical];
      if (!who) return 'ai';
      if (sameId(who.id, myId())) return 'me';
      return 'wait';
    }

    /* الكمبيوتر بيلعب فورًا على نفس الحالة — حتمي، ومش بيتسجل في السجل */
    function aiAdvance() {
      for (var g = 0; g < 500; g++) {
        if (over) return;
        var online = net.on && !net.rebuilding;
        if (S.phase === 'bid') {
          if (seatKind(S.bidder) !== 'ai') return;
          var ch = aiBid(S.bidder);
          if (online) { pushAi({ k: 'bid', s: srvSeat(S.bidder), v: ch }); return; }
          doBid(S.bidder, ch);
          continue;
        }
        if (S.phase === 'play') {
          if (seatKind(S.turn) !== 'ai') return;
          var c = aiPlay(S.turn);
          if (!c) return;
          if (online) { pushAi({ k: 'play', s: srvSeat(S.turn), c: { r: c.r, s: c.s } }); return; }
          playCard(S.turn, c);
          continue;
        }
        return;
      }
    }

    function validState() {
      if (!S) return false;
      if (!(S.turn >= 0 && S.turn <= 3)) return false;
      if (S.phase === 'bid' && !(S.bidder >= 0 && S.bidder <= 3)) return false;
      if (S.phase === 'play') {
        var total = S.hands[0].length + S.hands[1].length + S.hands[2].length + S.hands[3].length + S.trick.length + 4 * (S.tricks[0] + S.tricks[1]);
        if (total !== 32) return false;
      }
      if (S.trick.length > 4) return false;
      return true;
    }

    function applyAction(a) {
      var local = ((a.s || 0) - net.mySeat + 4) % 4;
      /* السيرفر بيخزّن اختيار المزاد في b — والعميل القديم كان بيقرا v بس،
         فكل مزاد مسجل كان بيتجاهل والجولة تقف */
      if (a.k === 'bid') doBid(local, a.v || a.b);
      else if (a.k === 'play') playCard(local, a.c);
    }

    function pushAction(a) {
      var r = R();
      if (!r || !net.on || !r.act || net.rebuilding) return;
      var seat = (a.s === undefined || a.s === null) ? net.mySeat : a.s;
      r.act(net.code, 'baloot', a, 'hub').then(function (res) {
        if (!res || !res.ok) { api.toast('الحركة مابعتتش — بعيد المزامنة'); setTimeout(poll, 200); return; }
        setTimeout(poll, 250);
      }).catch(function () { api.toast('الحركة مابعتتش — جرّب تاني'); });
    }

    function replayFrom(log) {
      var prev = JSON.parse(JSON.stringify(S));
      var prevOver = over;
      net.rebuilding = true;
      var ok = false;
      try {
        over = false; busy = false; aiTick = 0;
        newMatch();
        /* أونلاين: بنطبق اللي في السجل بس — الكمبيوتر بيتحرك عن طريق السيرفر */
        if (!net.on) aiAdvance();
        for (var i = 0; i < log.length; i++) {
          busy = false;
          try { applyAction(log[i]); } catch (e) { console.warn('PB baloot replay skip', log[i] && log[i].k, e && e.message); }
          if (!net.on) aiAdvance();
        }
        ok = validState();
      } catch (e) { console.warn('PB baloot replay failed', e && e.message); ok = false; }
      net.rebuilding = false;
      if (ok && net.on) setTimeout(function () { try { aiAdvance(); } catch (e) {} }, 60);
      if (!ok) { S = prev; over = prevOver; net.stale = true; render(); return false; }
      net.stale = false;
      net.logLen = log.length;
      net.applied = log.length ? (log[log.length - 1].n || 0) : 0;
      render(); step();
      if (over && !net.endShown) { net.endShown = true; setTimeout(showEnd, 400); }
      return true;
    }

    function poll() {
      clearTimeout(net.pollT);
      if (!net.on || !net.code) return;
      var r = R();
      if (!r) return;
      r.get(net.code, 'hub').then(function (doc) {
        if (doc) {
          net.doc = doc;
          net.seats = doc.seats || net.seats;
          if (!net.started && doc.started) { startGame(); return; }
          if (!net.started) showWaiting();
          else {
            var log = (doc.log || []).slice().sort(function (x, y) { return (x.n || 0) - (y.n || 0); });
            replayFrom(log);
            if (net.stale) netEl.innerHTML = '<div class="chcard" style="padding:8px 12px;margin:0"><div class="chlbl" style="margin:0">بحدث… استنى لحظة</div></div>';
          }
        }
        net.pollT = setTimeout(poll, 2000);
      }).catch(function () { net.pollT = setTimeout(poll, 2000); });
    }

    function showWaiting(msg) {
      var r = R();
      var link = r ? r.link(net.code, net.doc && net.doc.invite) : '';
      var rows = [0, 1, 2, 3].map(function (i) {
        var w = net.seats[i];
        var me = w && w.id === myId();
        return '<div class="chrow" style="justify-content:space-between">' +
          '<span>' + (i === 0 ? 'صاحب الغرفة' : 'مقعد ' + (i + 1)) + '</span>' +
          '<b style="color:' + (w ? '#8AF0DC' : '#9B93B8') + '">' + (me ? 'إنت' : seatName(i)) + '</b></div>';
      }).join('');
      var full = net.seats.filter(Boolean).length;
      var btns = '';
      if (net.isHost) {
        btns = (full >= 4 ? '<button class="btn accent" id="blStart" style="width:100%">ابدأ اللعب</button>' : '') +
          '<button class="btn ghost" id="blStartAI" style="width:100%;margin-top:6px">ابدأ بكمبيوتر بدل الناقص</button>';
      }
      netEl.innerHTML = '<div class="chcard" style="padding:10px 12px;margin:0">' +
          '<div class="chlbl" style="margin:0 0 6px">غرفة ' + net.code + ' · ' + full + ' من 4</div>' +
          '<input class="churl" readonly value="' + link + '" />' +
          '<button class="btn accent" id="blShare" style="width:100%">ابعت اللينك لصاحبك</button>' +
          '<div style="margin-top:8px">' + rows + '</div>' + btns +
          '<div class="chnote" style="margin-top:6px">' + (msg || 'مستني اللاعبين…') + '</div></div>';
      var sh = root.querySelector('#blShare');
      if (sh) sh.addEventListener('click', function () { r.share(link); });
      var st1 = root.querySelector('#blStart'); if (st1) st1.addEventListener('click', startAsHost);
      var st2 = root.querySelector('#blStartAI'); if (st2) st2.addEventListener('click', startAsHost);
    }

    function createRoom() {
      var r = R();
      if (!r) { api.toast('اللعب مع صاحبك محتاج نت'); return; }
      r.sweep();
      var code = r.code();
      var doc = { g: 'baloot', kind: 'live', host: { id: myId(), name: myName() },
        seats: [{ id: myId(), name: myName() }, null, null, null],
        seed: Math.floor(Math.random() * 2000000000), invite: r.invite ? r.invite() : '', started: false, actions: [], res: null,
        created: Date.now(), exp: Date.now() + 24 * 3600 * 1000, v: 1 };
      r.put(code, doc, 'hub').then(function (ok) {
        if (!ok) { api.toast(r.authFail() ? r.authMsg : 'مش قادر أعمل غرفة — اتأكد من النت وجرب تاني'); return; }
        r.remember(code, 'hub');
        net.on = true; net.isHost = true; net.mySeat = 0; net.code = code; net.doc = doc;
        net.seats = doc.seats; net.seed = doc.seed; net.applied = 0;
        netEl.style.display = 'block';
        showWaiting(); poll();
      });
    }

    function joinRoom(L) {
      var r = R();
      if (!r) return;
      var doc = L.doc;
      net.on = true; net.isHost = !!(doc.host && sameId(doc.host.id, myId())); net.code = L.code; net.doc = doc;
      net.seats = doc.seats || [{ id: doc.host.id, name: doc.host.name }, null, null, null];
      net.seed = doc.seed;
      function freeSeat() {
        for (var i = 0; i < 4; i++) if (net.seats[i] && sameId(net.seats[i].id, myId())) return i;
        for (var j = 1; j < 4; j++) if (!net.seats[j]) return j;
        return -1;
      }
      var seat = freeSeat();
      if (seat < 0) { api.toast('الغرفة كاملة (٤ لاعبين)'); return; }
      net.mySeat = seat;
      net.seats[seat] = { id: myId(), name: myName() };
      doc.seats = net.seats;
      r.put(L.code, doc, 'hub');
      r.remember(L.code, 'hub');
      (function verifySeat(n) {
        if (n > 4) return;
        r.get(L.code, 'hub').then(function (d) {
          if (!d || !d.seats) return;
          var mine = -1;
          for (var i = 0; i < 4; i++) if (d.seats[i] && sameId(d.seats[i].id, myId())) mine = i;
          if (mine >= 0) { net.seats = d.seats; net.mySeat = mine; if (net.started) render(); return; }
          net.seats = d.seats;
          var free = freeSeat();
          if (free < 0) { api.toast('الغرفة كاملة (٤ لاعبين)'); return; }
          net.mySeat = free;
          net.seats[free] = { id: myId(), name: myName() };
          d.seats = net.seats;
          r.put(L.code, d, 'hub').then(function () { setTimeout(function () { verifySeat(n + 1); }, 900); });
        }).catch(function () { setTimeout(function () { verifySeat(n + 1); }, 900); });
      })(0);
      net.applied = 0;
      netEl.style.display = 'block';
      if (doc.started) { startGame(); return; }
      showWaiting(); poll();
    }

    function startAsHost() {
      var r = R();
      if (!r || !net.isHost) return;
      r.get(net.code, 'hub').then(function (doc) {
        if (!doc) return;
        doc.started = true;
        doc.seats = net.seats;
        doc.seed = doc.seed || net.seed;
        doc.lvl = level;
        net.seed = doc.seed; net.doc = doc;
        return r.put(net.code, doc, 'hub').then(function () { startGame(); });
      });
    }

    function startGame() {
      if (net.started) return;
      net.started = true;
      net.endShown = false;
      if (net.doc && net.doc.lvl) level = net.doc.lvl;
      if (chips) chips.style.display = 'none';
      modeBar.style.display = 'none';
      netEl.innerHTML = '<div class="chcard" style="padding:8px 12px;margin:0"><div class="chlbl" style="margin:0">غرفة ' + net.code +
        ' · إنت ' + (net.mySeat === 0 ? 'صاحب الغرفة' : 'لاعب ' + (net.mySeat + 1)) + '</div></div>';
      net.applied = 0;
      poll();
    }

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && net.on && net.started) poll();
    });

    root.addEventListener('click', function (e) {
      var mb = e.target.closest('[data-blmode]');
      if (!mb) return;
      var m = mb.getAttribute('data-blmode');
      Array.prototype.forEach.call(root.querySelectorAll('#blMode .lvl'), function (x) { x.classList.toggle('on', x === mb); });
      if (m === 'ai') {
        net.on = false; net.started = false; clearTimeout(net.pollT);
        netEl.style.display = 'none'; netEl.innerHTML = '';
        newMatch();
      } else createRoom();
    });

    /* ---------- render ---------- */
    root.innerHTML =
      '<div class="ghud">' +
        '<div class="stat hi"><small>فريقك</small><b id="blUs">0</b></div>' +
        '<div class="stat"><small>الخصم</small><b id="blThem">0</b></div>' +
        '<div class="stat"><small>الهدف</small><b>152</b></div>' +
      '</div>' +
      '<div class="garea" id="blArea">' +
        '<div class="blbar" id="blBar"></div>' +
        '<div class="bltable">' +
          '<div class="bltrick" id="blTrick"></div>' +
          '<div class="blpanel" id="blPanel" style="display:none"></div>' +
          '<div class="blhand" id="blHand"></div>' +
        '</div>' +
        '<p class="blmsg" id="blMsg"></p>' +
        '<p class="bllog" id="blLog"></p>' +
      '</div>';

    var usEl = root.querySelector('#blUs'), themEl = root.querySelector('#blThem');
    var barEl = root.querySelector('#blBar'), trickEl = root.querySelector('#blTrick');
    var panelEl = root.querySelector('#blPanel'), handEl = root.querySelector('#blHand');
    var msgEl = root.querySelector('#blMsg'), logEl = root.querySelector('#blLog');
    var garea = root.querySelector('#blArea');
    if (garea) { garea.style.justifyContent = 'flex-start'; garea.style.paddingTop = '4px'; }

    /* شريط الوضع + منطقة الغرفة (بعد ما الـrender بنى الشاشة) */
    var netEl = document.createElement('div');
    netEl.id = 'blNet';
    netEl.style.cssText = 'margin-bottom:8px';
    netEl.style.display = 'none';
    root.insertBefore(netEl, root.firstChild);

    var modeBar = document.createElement('div');
    modeBar.className = 'levels';
    modeBar.id = 'blMode';
    modeBar.innerHTML = '<button class="lvl on" data-blmode="ai">مع الكمبيوتر</button>' +
      '<button class="lvl" data-blmode="online">تحدي صاحبك</button>';
    root.insertBefore(modeBar, netEl);


    function render() {
      if (!S) return;
      usEl.textContent = S.pts[0];
      themEl.textContent = S.pts[1];
      barEl.innerHTML = [1, 2, 3].map(function (i) {
        return '<span class="blpill' + (S.turn === i ? ' on' : '') + '">' + SEATS[i] + ' <b>' + S.hands[i].length + '</b></span>';
      }).join('') + (S.trump >= 0 ? '<span class="blpill">الحكم: ' + SUITS[S.trump].n + '</span>' : (S.highest && S.highest.sun ? '<span class="blpill">الحكم: صن</span>' : ''));
      var slots = '';
      for (var k = 0; k < 4; k++) {
        var t = S.trick[k];
        slots += '<div class="blslot">' + (t ? cardHTML(t.c, 'sm') : '') + '</div>';
      }
      trickEl.innerHTML = slots;
      handEl.innerHTML = S.hands[0].slice().sort(function (a, b) {
        if (a.s !== b.s) return a.s - b.s;
        return b.r - a.r;
      }).map(function (c) {
        var legalNow = S.phase === 'play' && S.turn === 0 && legalCards(0).some(function (x) { return x.r === c.r && x.s === c.s; });
        var cls = (S.phase === 'play' && S.turn === 0) ? (legalNow ? ' can' : ' dim') : '';
        return cardHTML(c, cls);
      }).join('');
      msgEl.textContent = statusText();
      /* سطر نتيجة الجولة بيفضل ظاهر طول الجولة اللي بعدها — عشان الأرقام تتشاف
         وتتقارن باللوحة في أي لحظة، مش تلمح وتختفي */
      logEl.textContent = roundNote ? (roundNote + (S.log.length ? ' · ' + S.log.slice(-1)[0] : '')) : S.log.slice(-2).join(' · ');

      if (S.phase === 'bid' && S.turn === 0) {
        panelEl.style.display = 'flex';
        panelEl.innerHTML = '<h4>حكم ولا صن ولا بس؟</h4>' +
          '<div class="blbtns">' +
          [0, 1, 2, 3].map(function (s) {
            return '<button data-suit="' + s + '" class="' + (SUITS[s].red ? 'red' : '') + '">' + SUITS[s].n + '</button>';
          }).join('') +
          '<button data-sun="1">صن</button><button data-pass="1">بس</button></div>';
      } else {
        panelEl.style.display = 'none';
        panelEl.innerHTML = '';
      }
    }

    function statusText() {
      if (over) return 'خلصت الماتش';
      if (S.phase === 'bid') return S.turn === 0 ? 'دورك في الطلب' : 'دور ' + SEATS[S.turn] + ' في الطلب…';
      if (S.turn === 0) {
        if (S.trick.length) return 'دورك · المطلوب: ' + SUITS[S.trick[0].c.s].n;
        return 'دورك · إنت اللي بتبدأ';
      }
      return 'دور ' + SEATS[S.turn] + '…';
    }

    root.addEventListener('click', function (e) {
      var lv = e.target.closest('[data-lvl]');
      if (lv && !lv.hasAttribute('data-blmode')) {
        level = lv.getAttribute('data-lvl');
        Array.prototype.forEach.call(root.querySelectorAll('.lvl'), function (x) { x.classList.toggle('on', x === lv); });
        return;
      }
      if (!S || over) return;
      if (S.phase === 'bid' && S.turn === 0) {
        var su = e.target.closest('[data-suit]');
        if (su) { var ch1 = { type: 'suit', suit: Number(su.getAttribute('data-suit')) }; if (net.on) pushAction({ k: 'bid', s: net.mySeat, v: ch1 }); else doBid(0, ch1); return; }
        if (e.target.closest('[data-sun]')) { if (net.on) pushAction({ k: 'bid', s: net.mySeat, v: { type: 'sun' } }); else doBid(0, { type: 'sun' }); return; }
        if (e.target.closest('[data-pass]')) { if (net.on) pushAction({ k: 'bid', s: net.mySeat, v: { type: 'pass' } }); else doBid(0, { type: 'pass' }); return; }
      }
      var card = e.target.closest('.blhand .blcard');
      if (card && S.phase === 'play' && S.turn === 0) {
        var cc = { r: Number(card.getAttribute('data-r')), s: Number(card.getAttribute('data-s')) };
        if (net.on) pushAction({ k: 'play', s: net.mySeat, c: cc });
        else playCard(0, cc);
      }
    });

    var chips = document.createElement('div');
    chips.className = 'levels';
    chips.innerHTML = ['easy', 'mid', 'hard'].map(function (k) {
      return '<button class="lvl' + (k === level ? ' on' : '') + '" data-lvl="' + k + '">' + LEVELS[k] + '</button>';
    }).join('');
    root.insertBefore(chips, root.firstChild);

    if (window.PB_LIVE && window.PB_LIVE.doc && window.PB_LIVE.doc.g === 'baloot') {
      var L0 = window.PB_LIVE; window.PB_LIVE = null;
      var onBtn = root.querySelector('#blMode [data-blmode="online"]');
      if (onBtn) Array.prototype.forEach.call(root.querySelectorAll('#blMode .lvl'), function (x) { x.classList.toggle('on', x === onBtn); });
      joinRoom(L0);
    } else {
      newMatch();
    }

    window.__pbBaloot = {
      state: function () { return S; },
      turn: function () { return { phase: S.phase, turn: S.turn, bidder: S.bidder, highest: S.highest, over: over }; },
      net: function () { return { on: net.on, seat: net.mySeat, code: net.code, started: net.started, applied: net.applied }; },
      bid: function (choice) { if (net.on) { pushAction({ k: 'bid', s: net.mySeat, v: choice }); return 'sent'; } doBid(0, choice); return 'local'; },
      play: function (r, s) { if (net.on) { pushAction({ k: 'play', s: net.mySeat, c: { r: r, s: s } }); return 'sent'; } return playCard(0, { r: r, s: s }); },
      legal: function (seat) { return legalCards(seat === undefined ? 0 : seat); }
    };

    this.unmount = function () { try { delete window.__pbBaloot; } catch (e) {} };
  },

  unmount: function () { try { delete window.__pbBaloot; } catch (e) {} }
});
