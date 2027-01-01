/* Tarneeb — 4 players, fixed partners, Egyptian rules */
PlayBox.register({
  id: 'tarneeb',
  title: 'طرنيب',
  line: '٤ لاعبين · إنت وشريكك ضد الكمبيوتر',
  unit: 'نقطة',
  icon: '🃏',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<rect x="34" y="22" width="42" height="58" rx="8" fill="#F4F1FF" transform="rotate(-9 55 51)"/>' +
    '<rect x="84" y="22" width="42" height="58" rx="8" fill="#7357E8"/>' +
    '<path d="M105 34c6 8 11 11 11 16a6 6 0 0 1-9 5l1.5 7h-7l1.5-7a6 6 0 0 1-9-5c0-5 5-8 11-16z" fill="#FFB547"/>' +
    '<path d="M44 36l7 10-7 10-7-10z" fill="#B0246C"/>' +
    '<rect x="40" y="60" width="30" height="6" rx="3" fill="#2A1D42"/>' +
    '</svg>',

  mount: function (root, api) {
    var net = { on: false, isHost: false, mySeat: 0, code: '', ns: 'hub', doc: null, pollT: null, applied: 0, seed: null, seats: [null, null, null, null], started: false, seen: [0, 0, 0, 0], mine: [0, 0, 0, 0], sent: [[], [], [], []], aiWait: false, rebuilding: false, stale: false, logLen: 0, endShown: false };
    /* ---------- styles ---------- */
    if (!document.getElementById('tnStyle')) {
      var st = document.createElement('style');
      st.id = 'tnStyle';
      st.textContent = [
        '.tnhud{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}',
        '.tnseat{display:flex;gap:6px;align-items:center;justify-content:center;margin:2px 0}',
        '.tnpill{background:rgba(255,255,255,.07);border:1px solid var(--line-2);border-radius:999px;padding:4px 10px;font-size:12px;color:#CFC7EA;display:flex;gap:6px;align-items:center}',
        '.tnpill b{color:#fff;font-weight:600}',
        '.tnpill.on{border-color:#FFB547;box-shadow:0 0 0 2px rgba(255,181,71,.25)}',
        '.tntable{position:relative;width:100%;max-width:360px;margin:6px auto 0;background:radial-gradient(120% 90% at 50% 10%,#2B2154,#1A1338 70%);border:1px solid rgba(255,255,255,.08);border-radius:20px;padding:10px 8px;min-height:250px;display:flex;flex-direction:column;justify-content:space-between}',
        '.tntrick{display:flex;justify-content:center;align-items:center;gap:6px;min-height:78px;position:relative}',
        '.tnslot{width:46px;height:64px;border-radius:8px;border:1px dashed rgba(255,255,255,.12);display:grid;place-items:center}',
        '.tncard{width:46px;height:64px;border-radius:8px;background:#F7F4FF;color:#1B1230;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-weight:700;font-size:15px;box-shadow:0 3px 8px rgba(0,0,0,.35);user-select:none}',
        '.tncard.red{color:#C21C5B}',
        '.tncard svg{width:15px;height:15px;fill:currentColor}',
        '.tncard.sm{width:38px;height:54px;font-size:13px}',
        '.tncard.sm svg{width:12px;height:12px}',
        '.tnhand{display:flex;gap:3px;justify-content:center;flex-wrap:wrap;margin-top:6px}',
        '.tnhand .tncard{cursor:pointer;transition:transform .12s;width:44px;height:62px;font-size:15px}',
        '.tnhand .tncard:active{transform:translateY(-4px)}',
        '.tnhand .tncard.dim{opacity:.22;filter:grayscale(.65)}',
        '.tnhand .tncard.can{box-shadow:0 0 0 2px #FFB547,0 5px 12px rgba(0,0,0,.45);transform:translateY(-2px)}',
        '.tnhand .tncard.pick{transform:translateY(-8px);box-shadow:0 0 0 2px #FFB547,0 6px 12px rgba(0,0,0,.4)}',
        '.tnmsg{text-align:center;font-size:13px;color:#CFC7EA;min-height:20px;margin-top:8px}',
        '.tnpanel{position:static;background:rgba(255,255,255,.05);border:1px solid var(--line-2);border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:10px;text-align:center;z-index:4;margin:6px 0}',
        '.tnpanel h4{margin:0;font-size:15px;color:#fff}',
        '.tnpanel p{margin:0;font-size:12.5px;color:#C9C1E6;line-height:1.7}',
        '.tnbids{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}',
        '.tnbids button,.tnsuits button{background:rgba(255,255,255,.09);border:1px solid var(--line-2);color:#fff;border-radius:10px;padding:8px 11px;font-size:14px;font-weight:600}',
        '.tnbids button:disabled{opacity:.3}',
        '.tnsuits{display:flex;gap:8px}',
        '.tnsuits button{width:52px;height:58px;display:grid;place-items:center;font-size:22px}',
        '.tnsuits svg{width:22px;height:22px;fill:#fff}',
        '.tnsuits button.red svg{fill:#FF7BA9}',
        '.tnlog{font-size:11.5px;color:#9F97C0;text-align:center;margin-top:6px;line-height:1.6}'
      ].join('\n');
      document.head.appendChild(st);
    }

    /* ---------- helpers ---------- */
    var SUITS = [
      { n: 'سباتي', red: false },
      { n: 'كوبا', red: true },
      { n: 'ديناري', red: true },
      { n: 'سيف', red: false }
    ];
    var SUIT_PATH = [
      'M12 3c4.5 5.6 7.5 8 7.5 11.2a4.3 4.3 0 0 1-6.6 3.6l1 4.7h-3.8l1-4.7A4.3 4.3 0 0 1 4.5 14.2C4.5 11 7.5 8.6 12 3z',
      'M12 21s-8.2-5-8.2-10.2A4.6 4.6 0 0 1 12 7.4a4.6 4.6 0 0 1 8.2 3.4C20.2 16 12 21 12 21z',
      'M12 2.5l7 9.7-7 9.7-7-9.7z',
      'M12 3a4.1 4.1 0 0 1 3.5 6.2A4.1 4.1 0 1 1 12 15.2a4.1 4.1 0 1 1-3.5-6A4.1 4.1 0 0 1 12 3z'
    ];
    var RANKS = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
    var SEATS = ['إنت', 'خصم ١', 'شريكك', 'خصم ٢'];
    var TEAM_OF = [0, 1, 0, 1];
    var LEVELS = { easy: 'مبتدئ', mid: 'متوسط', hard: 'قوي' };
    var TARGET = 41;

    var level = 'mid';
    var S = null, busy = false, over = false;
    var roundNote = '', ended = false;
    var stats = loadStats();

    function loadStats() {
      try { return JSON.parse(localStorage.getItem('playbox.tarneeb.v1') || 'null') || { wins: 0, best: 0, matches: 0 }; }
      catch (e) { return { wins: 0, best: 0, matches: 0 }; }
    }
    function saveStats(s) { try { localStorage.setItem('playbox.tarneeb.v1', JSON.stringify(s)); } catch (e) {} }

    function rankTxt(r) { return RANKS[r] || String(r); }
    function suitSVG(s) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + SUIT_PATH[s] + '"/></svg>'; }
    function cardHTML(c, extra) {
      return '<div class="tncard ' + (SUITS[c.s].red ? 'red ' : '') + (extra || '') + '" data-r="' + c.r + '" data-s="' + c.s + '">' +
        '<span>' + rankTxt(c.r) + '</span>' + suitSVG(c.s) + '</div>';
    }

    /* ---------- deck ---------- */
    function newDeck(seed) {
      var d = [];
      for (var s = 0; s < 4; s++) for (var r = 2; r <= 14; r++) d.push({ r: r, s: s });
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

    /* عشوائية الكمبيوتر من بذرة الغرفة — نفس الحالة لازم تطلع نفس الحركة على كل جلسة */
    var aiTick = 0;
    function aiRnd() {
      aiTick++;
      var x = (((net.seed || 1) >>> 0) ^ Math.imul(aiTick, 2654435761)) >>> 0;
      x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0;
      return x / 4294967296;
    }

    /* ---------- match / round ---------- */
    function newMatch() {
      roundNote = ''; ended = false;
      S = {
        pts: [0, 0], round: 0, dealer: 0,
        hands: [[], [], [], []], trick: [], trump: -1, declarer: -1, bid: 0,
        turn: 0, leader: 0, tricks: [0, 0], phase: 'bid', log: [],
        bidder: 0, highBid: 0, highBidder: -1, passed: [false, false, false, false]
      };
      newRound();
    }

    /* بذرة الجولة: نفس الغرفة لازم توزّع نفس الورق في كل جلسة، وكل جولة ورق مختلف */
    function roundSeed() {
      if (net.seed == null) return null;
      var x = ((net.seed >>> 0) ^ Math.imul(S.round + 7, 2654435761)) >>> 0;
      return x || 1;
    }

    function newRound() {
      S.round++;
      var d = newDeck(roundSeed());
      var canon = [d.slice(0, 13), d.slice(13, 26), d.slice(26, 39), d.slice(39, 52)];
      if (net.on) {
        S.hands = [0, 1, 2, 3].map(function (l) { return canon[(l + net.mySeat) % 4]; });
      } else {
        S.hands = canon;
      }
      S.trick = []; S.trump = -1; S.declarer = -1; S.bid = 0;
      S.tricks = [0, 0]; S.phase = 'bid'; S.log = roundNote ? [roundNote] : [];
      var localDealer = net.on ? ((S.dealer - net.mySeat + 4) % 4) : (S.dealer % 4);
      S.bidder = localDealer; S.highBid = 0; S.highBidder = -1;
      S.passed = [false, false, false, false];
      S.turn = S.bidder;
      over = false; busy = false;
      render();
      step();
    }

    /* ---------- bidding ---------- */
    function handStrength(hand, seat) {
      var best = 0;
      for (var s = 0; s < 4; s++) {
        var cards = hand.filter(function (c) { return c.s === s; });
        var hi = cards.filter(function (c) { return c.r >= 12; }).length;
        var score = cards.length + hi * 0.55 + (cards.length >= 5 ? 0.6 : 0);
        if (score > best) best = score;
      }
      var aces = hand.filter(function (c) { return c.r === 14; }).length;
      return best + aces * 0.35;
    }

    function aiBid(seat) {
      var st = handStrength(S.hands[seat], seat);
      var base = Math.round(4.4 + st * 0.72);
      if (level === 'easy') base -= 1;
      if (level === 'hard') base += 1;
      base = Math.max(7, Math.min(13, base));
      if (base <= S.highBid) base = S.highBid + 1;
      if (base > 13) return 0;
      return base;
    }

    function doBid(seat, val) {
      if (S.phase !== 'bid') return;
      if (seat !== 0) pushAi({ k: 'bid', s: srvSeat(seat), v: val });
      if (val > 0) {
        S.highBid = val; S.highBidder = seat;
        S.log.push(SEATS[seat] + ' طلب ' + val);
      } else {
        S.passed[seat] = true;
        S.log.push(SEATS[seat] + ' بس');
      }
      render();
      nextBidder();
    }

    function nextBidder() {
      var live = [0, 1, 2, 3].filter(function (i) { return !S.passed[i]; });
      if (S.highBidder >= 0) live = live.filter(function (i) { return i !== S.highBidder; });
      if (live.length === 0 || (S.highBid >= 13 && S.highBidder >= 0)) {
        if (S.highBidder < 0) { newRound(); return; }
        S.phase = 'trump';
        S.declarer = S.highBidder;
        S.bid = S.highBid;
        S.log.push(SEATS[S.declarer] + ' حكم بـ ' + S.bid);
        render();
        var dk = seatKind(S.declarer);
        if (dk === 'ai' && !net.on && !net.rebuilding) setTimeout(function () { var su = bestSuit(S.hands[S.declarer]);  chooseTrump(S.declarer, su); }, 700);
        return;
      }
      var n = (S.bidder + 1) % 4;
      var guard = 0;
      while (S.passed[n] && guard++ < 8) n = (n + 1) % 4;
      S.bidder = n;
      S.turn = n;
      render();
      step();
    }

    function bestSuit(hand) {
      var best = 0, bestScore = -1;
      for (var s = 0; s < 4; s++) {
        var cards = hand.filter(function (c) { return c.s === s; });
        var score = cards.length * 2 + cards.filter(function (c) { return c.r >= 12; }).length;
        if (score > bestScore) { bestScore = score; best = s; }
      }
      return best;
    }

    function chooseTrumpLocal(suit) {
      if (net.on) { pushAction({ k: 'trump', s: net.mySeat, su: suit }); return; }
      chooseTrump(0, suit);
    }
    function chooseTrump(seat, suit) {
      if (S.phase !== 'trump' || S.declarer !== seat) return;
      if (seat !== 0) pushAi({ k: 'trump', s: srvSeat(seat), su: suit });
      S.trump = suit;
      S.phase = 'play';
      S.leader = seat;
      S.turn = seat;
      S.log.push('الطرنيب: ' + SUITS[suit].n);
      render();
      step();
    }

    /* ---------- play ---------- */
    function cardPower(c) { return c.s === S.trump ? c.r + 20 : c.r; }

    function legalCards(seat) {
      var hand = S.hands[seat];
      if (!S.trick.length) return hand.slice();
      var led = S.trick[0].c.s;
      var follow = hand.filter(function (c) { return c.s === led; });
      return follow.length ? follow : hand.slice();
    }

    function trickWinner() {
      if (!S.trick.length) return -1;
      var best = S.trick[0];
      for (var i = 1; i < S.trick.length; i++) {
        if (cardPower(S.trick[i].c) > cardPower(best.c)) best = S.trick[i];
      }
      return best.seat;
    }

    function playCard(seat, card) {
      if (S.phase !== 'play' || S.turn !== seat || busy || S.trick.length >= 4) return false;
      if (seat !== 0) pushAi({ k: 'play', s: srvSeat(seat), c: { r: card.r, s: card.s } });
      var legal = legalCards(seat);
      var ok = legal.some(function (c) { return c.r === card.r && c.s === card.s; });
      if (!ok) return false;
      var hand = S.hands[seat];
      hand.splice(hand.findIndex(function (c) { return c.r === card.r && c.s === card.s; }), 1);
      S.trick.push({ seat: seat, c: card });
      S.turn = (S.turn + 1) % 4;
      render();
      if (S.trick.length === 4) {
        if (net.on || net.rebuilding) { finishTrick(); }
        else { busy = true; setTimeout(finishTrick, 750); }
      } else {
        step();
      }
      return true;
    }

    function finishTrick() {
      if (S.trick.length !== 4) { busy = false; return; }
      var w = trickWinner();
      var t = TEAM_OF[w];
      S.tricks[t]++;
      S.log.push(SEATS[w] + ' خد الجولة (' + S.tricks[0] + '-' + S.tricks[1] + ')');
      S.trick = [];
      S.leader = w;
      S.turn = w;
      busy = false;
      render();
      if (S.hands[0].length === 0) { scoreRound(); return; }
      step();
    }

    function scoreRound() {
      var decl = TEAM_OF[S.declarer];
      var def = 1 - decl;
      var made = S.tricks[decl];
      var gained, note = '', line;
      if (made >= S.bid) {
        gained = S.bid;
        if (made === 13) { gained += 13; note = 'كبو!'; }
        S.pts[decl] += gained;
        line = 'الفريق ' + (decl === 0 ? 'بتاعك' : 'الخصم') + ' خد ' + gained + (note ? ' (' + note + ')' : '');
      } else {
        S.pts[def] += S.bid;
        line = 'فشل الطلب — الخصم خد ' + S.bid;
      }
      roundNote = 'الجولة ' + S.round + ' خلصت · ' + line + ' · النتيجة ' + S.pts[0] + '–' + S.pts[1];
      S.log.push(line);
      render();
      nextRoundOrEnd();
    }

    function nextRoundOrEnd() {
      if (S.pts[0] >= TARGET || S.pts[1] >= TARGET) {
        endMatch();
        return;
      }
      S.dealer = (S.dealer + 1) % 4;
      newRound();
    }

    function endMatch() {
      over = true;
      render();
      try {
        var R8 = R();
        if (R8 && R8.matchRoom && net.on && net.code) {
          R8.matchRoom(net.code, 'tarneeb', 'hub').then(function (res) {
            if (!res || !res.verified || typeof res.win !== 'boolean') return;
            var shownWin = S.pts[0] > S.pts[1];
            if (shownWin !== res.win && R8.mon) R8.mon('result-mismatch', 'tarneeb ' + net.code + ' shown:' + (shownWin ? 'win' : 'lose') + ' srv:' + (res.win ? 'win' : 'lose'));
          }).catch(function () {});
        }
      } catch (e) {}
      if (!net.on && !net.rebuilding) setTimeout(showEnd, 600);
    }

    function showEnd() {
      var win = S.pts[0] >= TARGET;
      stats.matches = (stats.matches || 0) + 1;
      if (win) {
        stats.wins++;
        if (S.pts[0] > (stats.best || 0)) stats.best = S.pts[0];
      }
      saveStats(stats);
      api.end(S.pts[0], {
        win: win,
        heading: win ? 'مبروك، كسبت الماتش!' : 'خسرت الماتش',
        label: 'نقاط فريقك',
        note: 'النتيجة ' + S.pts[0] + ' – ' + S.pts[1] + ' · المستوى: ' + LEVELS[level]
      });
    }

    /* ---------- AI ---------- */
    function aiPlay(seat) {
      var hand = S.hands[seat];
      var legal = legalCards(seat);
      if (legal.length === 1) return legal[0];
      var led = S.trick.length ? S.trick[0].c.s : -1;
      var partner = (seat + 2) % 4;
      var w = trickWinner();
      var partnerWinning = w === partner;

      function lowest(cards) { return cards.slice().sort(function (a, b) { return cardPower(a) - cardPower(b); })[0]; }
      function highest(cards) { return cards.slice().sort(function (a, b) { return cardPower(b) - cardPower(a); })[0]; }

      if (led === -1) {
        // leading
        var bySuit = {};
        legal.forEach(function (c) { (bySuit[c.s] = bySuit[c.s] || []).push(c); });
        var trumps = legal.filter(function (c) { return c.s === S.trump; });
        var iAmDeclTeam = TEAM_OF[seat] === TEAM_OF[S.declarer];
        if (iAmDeclTeam && trumps.length >= 2 && level !== 'easy' && S.hands[0].length > 4) {
          return highest(trumps);
        }
        if (level === 'easy') return legal[Math.floor(aiRnd() * legal.length)];
        // lead an ace of a side suit if available
        var ace = legal.filter(function (c) { return c.r === 14 && c.s !== S.trump; });
        if (ace.length && level === 'hard') return ace[0];
        // otherwise low from longest side suit
        var bestSuit = -1, bestLen = -1;
        Object.keys(bySuit).forEach(function (k) {
          if (Number(k) === S.trump) return;
          if (bySuit[k].length > bestLen) { bestLen = bySuit[k].length; bestSuit = Number(k); }
        });
        if (bestSuit >= 0) return lowest(bySuit[bestSuit]);
        return lowest(legal);
      }

      var cur = S.trick.reduce(function (a, b) { return cardPower(a.c) >= cardPower(b.c) ? a : b; }).c;
      var canBeat = legal.filter(function (c) { return cardPower(c) > cardPower(cur); });

      if (partnerWinning) {
        if (level === 'easy') return legal[Math.floor(aiRnd() * legal.length)];
        return lowest(legal);
      }
      if (canBeat.length) {
        if (level === 'easy' && aiRnd() < 0.35) return lowest(legal);
        return lowest(canBeat);
      }
      return lowest(legal);
    }

    /* مين صاحب المقعد المحلي: أنا / إنسان تاني / كمبيوتر */
    function seatKind(localSeat) {
      if (!net.on) return localSeat === 0 ? 'me' : 'ai';
      if (localSeat === 0) return 'me';
      var canonical = (localSeat + net.mySeat) % 4;
      var who = net.seats[canonical];
      if (!who) return 'ai';   // المقعد الفاضي كمبيوتر عند كل الجلسات، وحركته بتتحسب محليًا
      if (who.id === (window.PB_ROOM && PB_ROOM.me ? PB_ROOM.me.id : '')) return 'me';
      return 'wait';
    }

    function step() {
      if (over || busy || net.rebuilding) return;
      if (net.on) return;   // في الغرفة الكمبيوتر بيتحسب مع كل إعادة بناء، مش بمؤقت
      if (S.phase === 'bid') {
        var bk = seatKind(S.bidder);
        if (bk !== 'ai') return;               // أنا أو لاعب تاني: استنى
        busy = true;
        setTimeout(function () {
          busy = false;
          var v = aiBid(S.bidder);
          
          doBid(S.bidder, v);
        }, 650);
        return;
      }
      if (S.phase !== 'play') return;
      var pk = seatKind(S.turn);
      if (pk !== 'ai') return;
      busy = true;
      setTimeout(function () {
        busy = false;
        if (S.phase !== 'play' || seatKind(S.turn) !== 'ai') return;
        var c = aiPlay(S.turn);
        if (!c) return;
        
        playCard(S.turn, c);
      }, level === 'hard' ? 620 : 700);
    }

    /* ---------- render ---------- */
    root.innerHTML =
      '<div class="ghud">' +
        '<div class="stat hi"><small>فريقك</small><b id="tnUs">0</b></div>' +
        '<div class="stat"><small>الخصم</small><b id="tnThem">0</b></div>' +
        '<div class="stat"><small>الهدف</small><b>41</b></div>' +
      '</div>' +
      '<div class="garea">' +
        '<div class="tntable" id="tnTable">' +
          '<div class="tnseat" id="tnTop"></div>' +
          '<div class="tntrick" id="tnTrick"></div>' +
          '<div class="tnpanel" id="tnPanel" style="display:none"></div>' +
          '<div class="tnhand" id="tnHand"></div>' +
        '</div>' +
        '<p class="tnmsg" id="tnMsg"></p>' +
        '<p class="tnlog" id="tnLog"></p>' +
      '</div>';

    var garea = root.querySelector('.garea');
    if (garea) { garea.style.justifyContent = 'flex-start'; garea.style.paddingTop = '4px'; }
    var usEl = root.querySelector('#tnUs');
    var themEl = root.querySelector('#tnThem');
    var topEl = root.querySelector('#tnTop');
    var trickEl = root.querySelector('#tnTrick');
    var handEl = root.querySelector('#tnHand');
    var panelEl = root.querySelector('#tnPanel');
    var msgEl = root.querySelector('#tnMsg');
    var logEl = root.querySelector('#tnLog');

    function render() {
      if (net.rebuilding) return;
      if (!S) return;
      usEl.textContent = S.pts[0];
      themEl.textContent = S.pts[1];
      topEl.innerHTML = [1, 2, 3].map(function (i) {
        return '<span class="tnpill' + (S.turn === i && S.phase !== 'over' ? ' on' : '') + '">' +
          SEATS[i] + ' <b>' + S.hands[i].length + '</b></span>';
      }).join('');

      var slots = '';
      for (var k = 0; k < 4; k++) {
        var t = S.trick[k];
        slots += '<div class="tnslot">' + (t ? cardHTML(t.c, 'sm') : '') + '</div>';
      }
      trickEl.innerHTML = slots;

      handEl.innerHTML = S.hands[0].slice().sort(function (a, b) {
        if (a.s !== b.s) return a.s - b.s;
        return b.r - a.r;
      }).map(function (c) {
        var legalNow = S.phase === 'play' && S.turn === 0 && legalCards(0).some(function (x) { return x.r === c.r && x.s === c.s; });
        var dim = (S.phase === 'play' && S.turn === 0 && !legalNow) ? ' dim' : '';
        if (S.phase === 'play' && S.turn === 0 && legalNow) dim = ' can';
        return cardHTML(c, dim);
      }).join('');

      msgEl.textContent = statusText();
      logEl.textContent = S.log.slice(-2).join(' · ');

      // panels
      if (S.phase === 'bid' && S.turn === 0) {
        var btns = '';
        for (var v = 7; v <= 13; v++) {
          btns += '<button data-bid="' + v + '"' + (v <= S.highBid ? ' disabled' : '') + '>' + v + '</button>';
        }
        panelEl.style.display = 'flex';
        panelEl.innerHTML = '<h4>اطلب كام؟</h4>' +
          '<p>أعلى طلب دلوقتي: ' + (S.highBid ? S.highBid + ' من ' + SEATS[S.highBidder] : 'مفيش') + '</p>' +
          '<div class="tnbids">' + btns + '<button data-bid="0">بس</button></div>';
      } else if (S.phase === 'trump' && S.declarer === 0) {
        panelEl.style.display = 'flex';
        panelEl.innerHTML = '<h4>اختار الطرنيب</h4><p>إنت الحاكم بـ ' + S.bid + '</p><div class="tnsuits">' +
          [0, 1, 2, 3].map(function (s) {
            return '<button class="' + (SUITS[s].red ? 'red' : '') + '" data-trump="' + s + '">' + suitSVG(s) + '</button>';
          }).join('') + '</div>';
      } else {
        panelEl.style.display = 'none';
        panelEl.innerHTML = '';
      }
    }

    function statusText() {
      if (over) return 'خلصت الماتش';
      if (S.phase === 'bid') {
        if (S.turn === 0) return 'دورك تطلب';
        return 'دور ' + SEATS[S.turn] + ' في الطلب…';
      }
      if (S.phase === 'trump') return 'الحاكم ' + SEATS[S.declarer] + ' بيختار الطرنيب…';
      if (S.turn === 0) {
        if (S.trick.length) return 'دورك · المطلوب: ' + SUITS[S.trick[0].c.s].n;
        return 'دورك · إنت اللي بتبدأ';
      }
      return 'دور ' + SEATS[S.turn] + '…';
    }

    /* ---------- interaction ---------- */
    root.addEventListener('click', function (e) {
      var lv = e.target.closest('[data-lvl]');
      if (lv) {
        level = lv.getAttribute('data-lvl');
        Array.prototype.forEach.call(root.querySelectorAll('.lvl'), function (x) { x.classList.toggle('on', x === lv); });
        newMatch();
        return;
      }
      var b = e.target.closest('[data-bid]');
      if (b && S.phase === 'bid' && S.turn === 0) {
        var bv = Number(b.getAttribute('data-bid'));
        if (net.on) { pushAction({ k: 'bid', s: net.mySeat, v: bv }); return; }
        doBid(0, bv);
        return;
      }
      var tr = e.target.closest('[data-trump]');
      if (tr && S.phase === 'trump' && S.declarer === 0) { chooseTrumpLocal(Number(tr.getAttribute('data-trump'))); return; }
      var card = e.target.closest('.tnhand .tncard');
      if (card && S.phase === 'play' && S.turn === 0) {
        var cc = { r: Number(card.getAttribute('data-r')), s: Number(card.getAttribute('data-s')) };
        if (net.on) { pushAction({ k: 'play', s: net.mySeat, c: cc }); return; }
        playCard(0, cc);
      }
    });

    /* ---------- rules explainer (first time) ---------- */
    function showRules() {
      var p = document.createElement('div');
      p.className = 'tnpanel';
      p.style.cssText = 'position:fixed;inset:0;border-radius:0;z-index:50';
      p.innerHTML = '<h4>قواعد الطرنيب</h4>' +
        '<p>إنت وشريكك (قبالتك) ضد خصمين. كل واحد بياخد ١٣ كوتشة.<br>' +
        'الطلب من ٧ لـ ١٣: بتقول هتاخد كام جولة مع شريكك.<br>' +
        'أعلى طلب يبقى الحاكم، وهو اللي بيختار الطرنيب.<br>' +
        'لازم تنزل من نفس نوع الورقة اللي اتلعبت؛ لو مش معاك تنزل أي حاجة.<br>' +
        'الطرنيب بيكسب أي ورقة تانية.<br>' +
        'لو الحاكم خد الطلبات اللي طلبها → فريقه ياخد النقاط، لو فشل → الخصم ياخدها.<br>' +
        'كبو: لو الحاكم خد الـ ١٣ كلهم → ١٣ نقطة زيادة.<br>' +
        'أول فريق يوصل ٤١ نقطة يكسب الماتش.</p>' +
        '<button class="btn primary" id="tnRulesOk">تمام، يلا نلعب</button>';
      root.appendChild(p);
      p.querySelector('#tnRulesOk').addEventListener('click', function () {
        try { localStorage.setItem('playbox.tarneeb.rules', '1'); } catch (e) {}
        p.remove();
      });
    }

    /* ---------- level chips ---------- */
    var chips = document.createElement('div');
    chips.className = 'levels';
    chips.innerHTML = ['easy', 'mid', 'hard'].map(function (k) {
      return '<button class="lvl' + (k === level ? ' on' : '') + '" data-lvl="' + k + '">' + LEVELS[k] + '</button>';
    }).join('');
    root.insertBefore(chips, root.firstChild);


    /* ---------------- تحدي صاحبك: غرفة ٤ مقاعد ---------------- */
    var netEl = document.createElement('div');
    netEl.id = 'tnNet';
    netEl.style.cssText = 'margin-bottom:8px';
    root.insertBefore(netEl, root.firstChild);

    var modeBar = document.createElement('div');
    modeBar.className = 'levels';
    modeBar.id = 'tnMode';
    modeBar.innerHTML = '<button class="lvl on" data-tnmode="ai">مع الكمبيوتر</button>' +
      '<button class="lvl" data-tnmode="online">تحدي صاحبك</button>';
    root.insertBefore(modeBar, netEl);

    function R() { return window.PB_ROOM || null; }
    function myId() { var r = R(); return r && r.me ? r.me.id : ''; }
    function myName() { var r = R(); return r && r.me ? r.me.name : 'لاعب'; }
    /* السيرفر بيرجّع المعرّفات بأحرف كبيرة في وضع المعرّف العام — المقارنة لازم تتجاهل حالة الأحرف */
    function sameId(a, b) { return String(a || '').toUpperCase() === String(b || '').toUpperCase(); }
    /* المقعد اللي بيتسجل على السيرفر = المقعد المحلي + مقعدي أنا (السيرفر بيرقّم من صاحب الغرفة) */
    function srvSeat(localSeat) { return ((localSeat || 0) + (net.mySeat || 0)) % 4; }
    /* حركات الكمبيوتر لازم تتبعت للسيرفر كمان، وإلا المحرك على السيرفر بيقف عند أول مقعد فاضي */
    /* صاحب الغرفة بس هو اللي بيبعت حركات الكمبيوتر — لو الاتنين بعتوا نفس الحركة
       واحد بينجح والتاني بيترفض، وبعدها الحالة المحلية بتسبق السيرفر */
    function pushAi(a) { if (net.on && net.isHost && !net.rebuilding && !net.stale) pushAction(a); }

    function seatName(i) {
      var w = net.seats[i];
      return w ? (w.name || 'لاعب') : 'فاضي';
    }

    function showWaiting(msg) {
      var r = R();
      var link = r ? r.link(net.code, net.doc && net.doc.invite) : '';
      var rows = [0, 1, 2, 3].map(function (i) {
        var w = net.seats[i];
        var me = w && w.id && sameId(w.id, myId());
        return '<div class="chrow" style="justify-content:space-between">' +
          '<span>' + (i === 0 ? 'صاحب الغرفة' : 'مقعد ' + (i + 1)) + '</span>' +
          '<b style="color:' + (w ? '#8AF0DC' : '#9B93B8') + '">' + (me ? 'إنت' : seatName(i)) + '</b></div>';
      }).join('');
      var full = net.seats.filter(Boolean).length;
      var btns = '';
      if (net.isHost) {
        btns = (full >= 4 ? '<button class="btn accent" id="tnStart" style="width:100%">ابدأ اللعب</button>' : '') +
          '<button class="btn ghost" id="tnStartAI" style="width:100%;margin-top:6px">ابدأ بكمبيوتر بدل الناقص</button>';
      }
      netEl.innerHTML =
        '<div class="chcard" style="padding:10px 12px;margin:0">' +
          '<div class="chlbl" style="margin:0 0 6px">غرفة ' + net.code + ' · ' + full + ' من 4</div>' +
          '<input class="churl" readonly value="' + link + '" />' +
          '<button class="btn accent" id="tnShare" style="width:100%">ابعت اللينك لصاحبك</button>' +
          '<div style="margin-top:8px">' + rows + '</div>' +
          btns +
          '<div class="chnote" style="margin-top:6px">' + (msg || 'مستني اللاعبين…') + '</div>' +
        '</div>';
      var sh = root.querySelector('#tnShare');
      if (sh) sh.addEventListener('click', function () { r.share(link); });
      var st1 = root.querySelector('#tnStart');
      if (st1) st1.addEventListener('click', function () { startAsHost(); });
      var st2 = root.querySelector('#tnStartAI');
      if (st2) st2.addEventListener('click', function () { startAsHost(); });
    }

    function createRoom() {
      var r = R();
      if (!r) { api.toast('اللعب مع صاحبك محتاج نت'); return; }
      r.sweep();
      var prev = r.last ? r.last('hub') : null;
      var go = function (code, doc) {
        net.on = true; net.isHost = true; net.mySeat = 0; net.code = code; net.doc = doc;
        net.seats = doc.seats; net.applied = 0; net.applied = 0;
        netEl.style.display = 'block';
        showWaiting();
        poll();
      };
      if (prev && prev.code) {
        r.get(prev.code, 'hub').then(function (doc) {
          var mine = doc && doc.g === 'tarneeb' && doc.kind === 'live' && doc.host && doc.host.id && sameId(doc.host.id, myId()) &&
            !doc.started && (!doc.exp || doc.exp > Date.now());
          if (mine) { net.seed = doc.seed; go(prev.code, doc); return; }
          fresh();
        });
        return;
      }
      fresh();
      function fresh() {
        var code = r.code();
        var doc = { g: 'tarneeb', kind: 'live', host: { id: myId(), name: myName() },
          seats: [{ id: myId(), name: myName() }, null, null, null],
          seed: Math.floor(Math.random() * 2000000000), invite: r.invite ? r.invite() : '', started: false, actions: [], res: null,
          created: Date.now(), exp: Date.now() + 24 * 3600 * 1000, v: 1 };
        r.put(code, doc, 'hub').then(function (ok) {
          if (!ok) { api.toast(r.authFail() ? r.authMsg : r.busy() ? r.busyMsg : 'مش قادر أعمل غرفة — اتأكد من النت وجرب تاني'); return; }
          r.remember(code, 'hub');
          net.seed = doc.seed;
          go(code, doc);
        });
      }
    }

    function joinRoom(L) {
      var r = R();
      if (!r) return;
      var doc = L.doc;
      net.on = true; net.isHost = (doc.host && doc.host.id && sameId(doc.host.id, myId())); net.code = L.code; net.doc = doc;
      net.seats = doc.seats || [{ id: doc.host.id, name: doc.host.name }, null, null, null];
      net.seed = doc.seed;
      function freeSeat() {
        for (var i = 0; i < 4; i++) if (net.seats[i] && net.seats[i].id && sameId(net.seats[i].id, myId())) return i;
        for (var j = 1; j < 4; j++) if (!net.seats[j]) return j;
        return -1;
      }
      /* أكتر من واحد بيدخل في نفس اللحظة ممكن ياخدوا نفس المقعد — بنتأكد من الغرفة بعد الكتابة */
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
          var mineSeat = -1;
          for (var i = 0; i < 4; i++) if (d.seats[i] && d.seats[i].id && sameId(d.seats[i].id, myId())) mineSeat = i;
          if (mineSeat >= 0) {
            net.seats = d.seats; net.mySeat = mineSeat;
            if (net.started) render(); 
            return;
          }
          net.seats = d.seats;
          var free = freeSeat();
          if (free < 0) { api.toast('الغرفة كاملة (٤ لاعبين)'); return; }
          net.mySeat = free;
          net.seats[free] = { id: myId(), name: myName() };
          d.seats = net.seats;
          r.put(L.code, d, 'hub').then(function () { setTimeout(function () { verifySeat(n + 1); }, 900); });
        }).catch(function () { setTimeout(function () { verifySeat(n + 1); }, 900); });
      })(0);
      net.applied = 0; net.applied = 0;
      netEl.style.display = 'block';
      if (doc.started) { startGame(); return; }
      showWaiting();
      poll();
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
        net.seed = doc.seed;
        net.doc = doc;
        return r.put(net.code, doc, 'hub').then(function () { startGame(); });
      });
    }

    function startGame() {
      if (net.started) return;
      net.started = true;
      net.endShown = false;
      /* مستوى الكمبيوتر لازم يكون واحد في كل الجلسات، وإلا كل واحد بيلعب غير التاني */
      if (net.doc && net.doc.lvl) level = net.doc.lvl;
      if (chips) chips.style.display = 'none';
      modeBar.style.display = 'none';
      netEl.innerHTML = '<div class="chcard" style="padding:8px 12px;margin:0"><div class="chlbl" style="margin:0">غرفة ' + net.code +
        ' · إنت ' + (net.mySeat === 0 ? 'صاحب الغرفة' : 'لاعب ' + (net.mySeat + 1)) + '</div></div>';
      net.applied = 0;
      poll();
    }

    /* الحركة بتروح للسيرفر وهو اللي بيديها رقم متسلسل — وكل الجلسات بتطبق بنفس الرقم ده */
    function pushAction(a) {
      var r = R();
      if (!r || !net.on || !r.act || net.rebuilding) return;
      var seat = (a.s === undefined || a.s === null) ? net.mySeat : a.s;
      r.act(net.code, 'tarneeb', a, 'hub').then(function (res) {
        if (!res || !res.ok) {
          /* الحركة اترفضت: الحالة المحلية بقت متقدمة عن السيرفر — لازم نعيد البناء من السجل
             وإلا كل حركة بعد كده تترفض وتفضل الواجهة واقفة */
          api.toast('الحركة مابعتتش — بعيد المزامنة');
          net.rebuilding = false;
          setTimeout(poll, 200);
          return;
        }
        setTimeout(poll, 250);
      }).catch(function () {
        api.toast('مش قادر أبعت الحركة — اتأكد من النت');
        setTimeout(poll, 600);
      });
    }

    /* الكمبيوتر مابيلعبش على صورة حالة قديمة: نتأكد إن السجل مازال زي ما هو قبل ما نبعت */
    function aiPush(a) {
      var r = R();
      if (!r || !net.on) return;
      r.get(net.code, 'hub').then(function (d) {
        if (!d) return;
        var len = (d.log || []).length;
        if (typeof net.logLen === 'number' && len !== net.logLen) { poll(); return; }
        net.aiWait = true;
        pushAction(a);
      }).catch(function () {});
    }

    function applyAction(a) {
      var local = ((a.s || 0) - net.mySeat + 4) % 4;
      if (a.k === 'bid') doBid(local, a.v);
      else if (a.k === 'trump') chooseTrump(local, a.su);
      else if (a.k === 'play') playCard(local, a.c);
    }

    /* بصمة الحالة: لو حركة اتطبقت ومالغيرتش حاجة يبقى الجلسة مش متزامنة */
    function sig() {
      return [S.phase, S.turn, S.bidder, S.declarer, S.bid, S.trick.length, S.tricks[0], S.tricks[1],
        S.hands[0].length, S.hands[1].length, S.hands[2].length, S.hands[3].length].join('|');
    }

    /* إعادة بناء الحالة من السجل من الأول — بنستخدمها مع كل تحديث، مفيش حالة محلية متزايدة */
    function validState() {
      if (S.phase === 'bid' || S.phase === 'trump' || S.phase === 'play') {
        if (!(S.turn >= 0 && S.turn <= 3)) return false;
        if (!(S.bidder >= 0 && S.bidder <= 3)) return false;
      }
      var total = S.hands[0].length + S.hands[1].length + S.hands[2].length + S.hands[3].length + S.trick.length + 4 * (S.tricks[0] + S.tricks[1]);
      if (S.phase === 'play' && total !== 52) return false;
      if (S.trick.length > 4) return false;
      return true;
    }

    /* الكمبيوتر بيلعب فورًا على نفس الحالة — حتمي، ومش بيتسجل في السجل */
    function aiAdvance() {
      for (var g = 0; g < 300; g++) {
        if (over) return;
        /* في اللعب الأونلاين السيرفر هو المصدر الوحيد للحالة: حركة الكمبيوتر بتتبعتله
           ومابتتطبقش محليًا، والرد بييجي مع الـpoll — كده كل الأجهزة بتشوف نفس الترتيب */
        var online = net.on && !net.rebuilding;
        if (S.phase === 'bid') {
          if (seatKind(S.bidder) !== 'ai') return;
          var bv = aiBid(S.bidder);
          if (online) { pushAi({ k: 'bid', s: srvSeat(S.bidder), v: bv }); return; }
          doBid(S.bidder, bv);
          continue;
        }
        if (S.phase === 'trump') {
          if (seatKind(S.declarer) !== 'ai') return;
          var su = bestSuit(S.hands[S.declarer]);
          if (online) { pushAi({ k: 'trump', s: srvSeat(S.declarer), su: su }); return; }
          chooseTrump(S.declarer, su);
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

    function replayFrom(log) {
      var prev = JSON.parse(JSON.stringify(S));
      var prevOver = over;
      net.rebuilding = true;
      var ok = false;
      try {
        over = false; busy = false;
        aiTick = 0;
        newMatch();
        /* أونلاين: بنطبق الحركات اللي في السجل بس — الكمبيوتر بيتحرك عن طريق السيرفر
           بعد إعادة البناء، وإلا الحالة المحلية بتسبق السجل وتقف الجولة */
        if (!net.on) aiAdvance();
        for (var i = 0; i < log.length; i++) {
          var a = log[i];
          busy = false;
          try { applyAction(a); } catch (e) { console.warn('PB tarneeb replay skip', a.k, a.n, e && e.message); }
          if (!net.on) aiAdvance();
        }
        ok = validState();
      } catch (e) { console.warn('PB tarneeb replay failed', e && e.message); ok = false; }
      net.rebuilding = false;
      net.aiWait = false;
      if (net.on && ok) setTimeout(function () { try { aiAdvance(); } catch (e) {} }, 60);
      if (!ok) {
        S = prev; over = prevOver;
        net.stale = true;
        render();
        return false;
      }
      net.stale = false;
      net.logLen = log.length;
      net.applied = log.length ? (log[log.length - 1].n || 0) : 0;
      render();
      step();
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
          if (!net.isHost && net.seats && net.seats.length) {
            var mineNow = -1;
            for (var q = 0; q < 4; q++) if (net.seats[q] && net.seats[q].id && sameId(net.seats[q].id, myId())) mineNow = q;
            if (mineNow < 0) {
              var freeNow = -1;
              for (var w = 1; w < 4; w++) if (!net.seats[w]) { freeNow = w; break; }
              if (freeNow >= 0) {
                net.mySeat = freeNow;
                net.seats[freeNow] = { id: myId(), name: myName() };
                doc.seats = net.seats;
                r.put(net.code, doc, 'hub');
              }
            } else if (mineNow !== net.mySeat) { net.mySeat = mineNow; }
          }
          if (!net.started && doc.started) { startGame(); return; }
          if (!net.started) {
            showWaiting();
          } else {
            var log = (doc.log || []).slice().sort(function (x, y) { return (x.n || 0) - (y.n || 0); });
            replayFrom(log);
            if (net.stale) netEl.innerHTML = '<div class="chcard" style="padding:8px 12px;margin:0"><div class="chlbl" style="margin:0">بحدث… استنى لحظة</div></div>';
          }
        }
        net.pollT = setTimeout(poll, 2000);
      }).catch(function () { net.pollT = setTimeout(poll, 2000); });
    }

    /* رجوع الجلسة من الخلفية: نعيد البناء من السجل بدل ما نفضل بحالة قديمة */
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && net.on && net.started) { net.forceRebuild = true; poll(); }
    });

    root.addEventListener('click', function (e) {
      var mb = e.target.closest('[data-tnmode]');
      if (!mb) return;
      var m = mb.getAttribute('data-tnmode');
      Array.prototype.forEach.call(root.querySelectorAll('#tnMode .lvl'), function (x) { x.classList.toggle('on', x === mb); });
      if (m === 'ai') {
        net.on = false; net.started = false; clearTimeout(net.pollT);
        netEl.style.display = 'none'; netEl.innerHTML = '';
        newMatch();
      } else { createRoom(); }
    });

    if (window.PB_LIVE && window.PB_LIVE.doc && window.PB_LIVE.doc.g === 'tarneeb') {
      var L0 = window.PB_LIVE; window.PB_LIVE = null;
      var onBtn = root.querySelector('#tnMode [data-tnmode="online"]');
      if (onBtn) Array.prototype.forEach.call(root.querySelectorAll('#tnMode .lvl'), function (x) { x.classList.toggle('on', x === onBtn); });
      joinRoom(L0);
    }

    this.unmount = function () {};
    if (!net.started) newMatch();
    try { if (!localStorage.getItem('playbox.tarneeb.rules')) showRules(); } catch (e) { showRules(); }

    /* test hook */
    window.__pbTarneeb = {
      state: function () { return S; },
      legal: function (seat) { return legalCards(seat === undefined ? 0 : seat); },
      bid: function (v) { if (net.on) { pushAction({ k: 'bid', s: net.mySeat, v: v }); return 'sent'; } doBid(0, v); return 'local'; },
      trump: function (s) { chooseTrumpLocal(s); },
      play: function (r, s) { if (net.on) { pushAction({ k: 'play', s: net.mySeat, c: { r: r, s: s } }); return 'sent'; } return playCard(0, { r: r, s: s }); },
      net: function () { return { on: net.on, seat: net.mySeat, code: net.code, started: net.started, applied: net.applied, seen: net.seen.slice(0) }; },
      turn: function () { return { phase: S.phase, turn: S.turn, bidder: S.bidder, highBid: S.highBid, over: over }; },
      aiPlay: function (seat) { return aiPlay(seat); },
      speed: function () { return { phase: S.phase, turn: S.turn, trick: S.trick.length }; }
    };
  },

  unmount: function () { try { delete window.__pbTarneeb; } catch (e) {} }
});
