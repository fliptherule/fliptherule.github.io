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
    function newDeck() {
      var d = [];
      for (var s = 0; s < 4; s++) for (var r = 7; r <= 14; r++) d.push({ r: r, s: s });
      for (var i = d.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = d[i]; d[i] = d[j]; d[j] = t;
      }
      return d;
    }

    /* ---------- match ---------- */
    function newMatch() {
      S = { pts: [0, 0], round: 0, dealer: 0, hands: [[], [], [], []], trump: -1, hakim: -1, phase: 'bid', trick: [], tricks: [0, 0], trickPts: [0, 0], bidder: 0, highest: null, log: [], turn: 0, lead: 0, lastWinner: -1 };
      newRound();
    }

    function newRound() {
      S.round++;
      var d = newDeck();
      S.hands = [d.slice(0, 8), d.slice(8, 16), d.slice(16, 24), d.slice(24, 32)];
      S.trump = -1; S.hakim = -1; S.phase = 'bid'; S.trick = [];
      S.tricks = [0, 0]; S.trickPts = [0, 0]; S.baloot = [0, 0]; S.log = [];
      S.bidder = S.dealer % 4; S.turn = S.bidder; S.highest = null; S.passCount = 0; S.lead = S.bidder; S.lastWinner = -1;
      busy = false; over = false;
      render(); step();
    }

    /* ---------- bidding ---------- */
    function bidText(b) { return b.sun ? 'صن' : 'حكم ' + SUITS[b.suit].n; }

    function doBid(seat, choice) {
      if (S.phase !== 'bid') return;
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
      if (S.phase !== 'play' || S.turn !== seat) return false;
      var legal = legalCards(seat);
      if (!legal.some(function (c) { return c.r === card.r && c.s === card.s; })) return false;
      var hand = S.hands[seat];
      var idx = hand.findIndex(function (c) { return c.r === card.r && c.s === card.s; });
      hand.splice(idx, 1);
      S.trick.push({ seat: seat, c: card });
      S.turn = (S.turn + 1) % 4;
      render();
      if (S.trick.length === 4) { busy = true; setTimeout(finishTrick, 700); }
      else step();
      return true;
    }

    function finishTrick() {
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
      if (made) {
        S.pts[hakimTeam] += a;
        note = SEATS[S.hakim] + ' كسب الطلب (' + a + ' نقطة)';
      } else {
        S.pts[other] += a + b;
        note = SEATS[S.hakim] + ' كسر — الخصم خد ' + (a + b);
      }
      S.log.push(note);
      render();
      setTimeout(nextRoundOrEnd, 1400);
    }

    function nextRoundOrEnd() {
      if (S.pts[0] >= TARGET || S.pts[1] >= TARGET) { endMatch(); return; }
      S.dealer = (S.dealer + 1) % 4;
      newRound();
    }

    function endMatch() {
      over = true;
      var win = S.pts[0] >= TARGET && S.pts[0] > S.pts[1];
      stats.matches = (stats.matches || 0) + 1;
      if (win) { stats.wins++; if (S.pts[0] > (stats.best || 0)) stats.best = S.pts[0]; }
      saveStats(stats);
      render();
      setTimeout(function () {
        api.end(S.pts[0], {
          win: win,
          heading: win ? 'مبروك، كسبت!' : 'خسرت الماتش',
          label: 'نقاط فريقك',
          note: 'النتيجة ' + S.pts[0] + ' – ' + S.pts[1] + ' · المستوى: ' + LEVELS[level]
        });
      }, 600);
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
      if (over || busy) return;
      if (S.turn === 0) return;
      busy = true;
      setTimeout(function () {
        busy = false;
        if (over || S.turn === 0) return;
        if (S.phase === 'bid') doBid(S.bidder, aiBid(S.bidder));
        else if (S.phase === 'play') playCard(S.turn, aiPlay(S.turn));
      }, level === 'hard' ? 520 : 640);
    }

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
      logEl.textContent = S.log.slice(-2).join(' · ');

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
      if (lv) {
        level = lv.getAttribute('data-lvl');
        Array.prototype.forEach.call(root.querySelectorAll('.lvl'), function (x) { x.classList.toggle('on', x === lv); });
        return;
      }
      if (!S || over) return;
      if (S.phase === 'bid' && S.turn === 0) {
        var su = e.target.closest('[data-suit]');
        if (su) { doBid(0, { type: 'suit', suit: Number(su.getAttribute('data-suit')) }); return; }
        if (e.target.closest('[data-sun]')) { doBid(0, { type: 'sun' }); return; }
        if (e.target.closest('[data-pass]')) { doBid(0, { type: 'pass' }); return; }
      }
      var card = e.target.closest('.blhand .blcard');
      if (card && S.phase === 'play' && S.turn === 0) {
        playCard(0, { r: Number(card.getAttribute('data-r')), s: Number(card.getAttribute('data-s')) });
      }
    });

    var chips = document.createElement('div');
    chips.className = 'levels';
    chips.innerHTML = ['easy', 'mid', 'hard'].map(function (k) {
      return '<button class="lvl' + (k === level ? ' on' : '') + '" data-lvl="' + k + '">' + LEVELS[k] + '</button>';
    }).join('');
    root.insertBefore(chips, root.firstChild);

    this.unmount = function () {};
    newMatch();

    window.__pbBaloot = {
      state: function () { return S; },
      bid: function (o) { doBid(0, o); },
      play: function (r, s) { return playCard(0, { r: r, s: s }); },
      legal: function () { return legalCards(0); }
    };
  },

  unmount: function () { try { delete window.__pbBaloot; } catch (e) {} }
});
