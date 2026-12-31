/* Concan — 4 players, 2 teams, 2 decks + jokers */
PlayBox.register({
  id: 'concan',
  title: 'كونكان',
  line: '٤ لاعبين · نزّل مجموعاتك واقفل قبلهم',
  unit: 'نقطة',
  icon: '🃏',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<rect x="26" y="26" width="36" height="50" rx="7" fill="#3A2A5E"/>' +
    '<rect x="46" y="20" width="36" height="50" rx="7" fill="#F4F1FF"/>' +
    '<rect x="66" y="26" width="36" height="50" rx="7" fill="#7357E8"/>' +
    '<text x="84" y="56" font-size="18" font-weight="700" text-anchor="middle" fill="#FFB547" font-family="sans-serif">A</text>' +
    '<text x="112" y="66" font-size="14" text-anchor="middle" fill="#fff" font-family="sans-serif">♣</text>' +
    '</svg>',

  mount: function (root, api) {
    if (!document.getElementById('ccStyle')) {
      var st = document.createElement('style');
      st.id = 'ccStyle';
      st.textContent = [
        '.ccbar{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;font-size:12px;color:#CFC7EA}',
        '.ccpill{background:rgba(255,255,255,.07);border:1px solid var(--line-2);border-radius:999px;padding:4px 9px}',
        '.ccpill.on{border-color:#FFB547;box-shadow:0 0 0 2px rgba(255,181,71,.25)}',
        '.cctable{width:100%;max-width:360px;margin:6px auto 0;background:radial-gradient(120% 90% at 50% 10%,#2B2154,#1A1338 70%);border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:8px}',
        '.ccpiles{display:flex;gap:10px;justify-content:center;align-items:center;margin:4px 0 8px}',
        '.ccpile{width:46px;height:64px;border-radius:8px;display:grid;place-items:center;font-size:11px;color:#CFC7EA;background:rgba(255,255,255,.06);border:1px dashed rgba(255,255,255,.2)}',
        '.ccpile.stock{border-style:solid;background:#2A2150}',
        '.ccmeld{display:flex;gap:3px;align-items:center;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:3px 5px;margin:3px 0}',
        '.ccmelds{max-height:132px;overflow:auto}',
        '.ccown{font-size:10.5px;color:#CFC7EA;background:rgba(255,255,255,.1);border-radius:6px;padding:2px 5px;margin-left:4px;white-space:nowrap}',
        '.cccard{width:44px;height:62px;border-radius:8px;background:#F7F4FF;color:#1B1230;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-weight:700;font-size:15px;box-shadow:0 3px 8px rgba(0,0,0,.35);user-select:none}',
        '.cccard.red{color:#C21C5B}',
        '.cccard svg{width:15px;height:15px;fill:currentColor}',
        '.cccard.sm{width:30px;height:42px;font-size:12px;box-shadow:none}',
        '.cccard.sm svg{width:10px;height:10px}',
        '.cccard.sel{box-shadow:0 0 0 3px #FFB547,0 6px 12px rgba(0,0,0,.45);transform:translateY(-6px)}',
        '.cchand{display:flex;gap:3px;justify-content:center;flex-wrap:wrap;margin-top:8px}',
        '.cchand .cccard{cursor:pointer;transition:transform .12s}',
        '.ccactions{display:flex;gap:6px;justify-content:center;margin-top:8px;flex-wrap:wrap}',
        '.ccactions button{background:rgba(255,255,255,.09);border:1px solid var(--line-2);color:#fff;border-radius:10px;padding:8px 12px;font-size:13px;font-weight:600}',
        '.ccactions button:disabled{opacity:.35}',
        '.ccmsg{text-align:center;font-size:13px;color:#CFC7EA;min-height:20px;margin-top:8px}',
        '.cclog{text-align:center;font-size:11px;color:#9F97C0;margin-top:4px;min-height:16px}'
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
    var TARGET = 500;

    var level = 'mid';
    var S = null, busy = false, over = false, sel = [];
    var stats = loadStats();

    function loadStats() {
      try { return JSON.parse(localStorage.getItem('playbox.concan.v1') || 'null') || { wins: 0, best: 0, matches: 0 }; }
      catch (e) { return { wins: 0, best: 0, matches: 0 }; }
    }
    function saveStats(s) { try { localStorage.setItem('playbox.concan.v1', JSON.stringify(s)); } catch (e) {} }

    function rankTxt(r) { return r === 0 ? '★' : (RANKS[r] || String(r)); }
    function suitSVG(s) { return s < 0 ? '' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + SPATH[s] + '"/></svg>'; }
    function cardHTML(c, extra) {
      var red = c.j ? true : SUITS[c.s].red;
      return '<div class="cccard ' + (red ? 'red ' : '') + (extra || '') + '" data-id="' + c.id + '">' +
        (c.j ? '<span style="font-size:22px;line-height:1">★</span>' : '<span>' + rankTxt(c.r) + '</span>' + suitSVG(c.s)) + '</div>';
    }
    function cardValue(c) {
      if (c.j) return 15;
      if (c.r === 14) return 11;
      if (c.r >= 11) return 10;
      return c.r;
    }

    /* ---------- deck ---------- */
    function newDeck() {
      var d = [], id = 0;
      for (var k = 0; k < 2; k++) {
        for (var s = 0; s < 4; s++) for (var r = 2; r <= 14; r++) d.push({ id: 'c' + (id++), r: r, s: s, j: false });
      }
      d.push({ id: 'j0', r: 0, s: -1, j: true });
      d.push({ id: 'j1', r: 0, s: -1, j: true });
      for (var i = d.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = d[i]; d[i] = d[j]; d[j] = t;
      }
      return d;
    }

    /* ---------- meld validation ---------- */
    function isSet(cards) {
      if (cards.length < 3) return false;
      var real = cards.filter(function (c) { return !c.j; });
      if (!real.length) return false;
      var rank = real[0].r;
      if (!real.every(function (c) { return c.r === rank; })) return false;
      var suits = {};
      for (var i = 0; i < real.length; i++) {
        if (suits[real[i].s]) return false;
        suits[real[i].s] = 1;
      }
      return real.length <= 4;
    }

    function isRun(cards) {
      if (cards.length < 3) return false;
      var real = cards.filter(function (c) { return !c.j; });
      if (!real.length) return false;
      var suit = real[0].s;
      if (!real.every(function (c) { return c.s === suit; })) return false;
      var ranks = real.map(function (c) { return c.r; }).sort(function (a, b) { return a - b; });
      for (var i = 1; i < ranks.length; i++) if (ranks[i] === ranks[i - 1]) return false;
      var span = ranks[ranks.length - 1] - ranks[0] + 1;
      var jokers = cards.length - real.length;
      if (span > cards.length) return false;
      if (span - real.length > jokers) return false;
      return true;
    }

    function isMeld(cards) { return isSet(cards) || isRun(cards); }

    /* ---------- match ---------- */
    function newMatch() {
      S = { pts: [0, 0], roundWins: [0, 0], round: 0, dealer: 0, hands: [[], [], [], []], stock: [], discard: [], melds: [], turn: 0, phase: 'draw', opened: [false, false, false, false], log: [] };
      newRound();
    }

    function newRound() {
      S.round++;
      var d = newDeck();
      S.hands = [d.slice(0, 11), d.slice(11, 22), d.slice(22, 33), d.slice(33, 44)];
      S.stock = d.slice(44);
      S.discard = [S.stock.pop()];
      S.melds = [];
      S.opened = [false, false, false, false];
      S.meldCount = [0, 0, 0, 0];
      S.turn = S.dealer % 4;
      S.phase = 'draw';
      S.log = [];
      sel = []; busy = false; over = false;
      render();
      step();
    }

    function drawFromStock(seat) {
      if (!S.stock.length) { endRound(-1); return; }
      S.hands[seat].push(S.stock.pop());
      S.phase = 'act';
      render(); step();
    }

    function takeDiscard(seat) {
      if (!S.discard.length) return;
      S.hands[seat].push(S.discard.pop());
      S.phase = 'act';
      render(); step();
    }

    function discardCard(seat, card) {
      var hand = S.hands[seat];
      var i = hand.findIndex(function (c) { return c.id === card.id; });
      if (i < 0) return false;
      hand.splice(i, 1);
      S.discard.push(card);
      S.phase = 'draw';
      S.turn = (S.turn + 1) % 4;
      sel = [];
      render();
      if (hand.length === 0) { endRound(seat); return true; }
      step();
      return true;
    }

    function meldCards(seat, cards) {
      if (!cards.length || !isMeld(cards)) return false;
      if (!S.opened[seat] && cards.length < 3) return false;
      S.melds.push({ seat: seat, cards: cards.slice() });
      var ids = cards.map(function (c) { return c.id; });
      S.hands[seat] = S.hands[seat].filter(function (c) { return ids.indexOf(c.id) < 0; });
      S.meldCount[seat] = (S.meldCount[seat] || 0) + 1;
      if (S.meldCount[seat] >= 3) S.opened[seat] = true;
      render();
      return true;
    }

    function layOff(seat, meldIdx, card) {
      if (!S.opened[seat]) return false;
      var m = S.melds[meldIdx];
      if (!m) return false;
      var test = m.cards.concat([card]);
      if (!isMeld(test)) return false;
      m.cards = test;
      S.hands[seat] = S.hands[seat].filter(function (c) { return c.id !== card.id; });
      render();
      return true;
    }

    function handPoints(hand) {
      return hand.reduce(function (a, c) { return a + cardValue(c); }, 0);
    }

    function endRound(winner) {
      var note = '';
      if (winner >= 0) {
        var wt = TEAM_OF[winner];
        var lose = 1 - wt;
        var pen = handPoints(S.hands[lose === 0 ? 0 : 1]) + handPoints(S.hands[lose === 0 ? 2 : 3]);
        S.pts[lose] += pen;
        S.roundWins[wt]++;
        note = SEATS[winner] + ' قفل · الخصم خد ' + pen;
      } else {
        note = 'الكومة خلصت';
      }
      S.log.push(note);
      render();
      setTimeout(nextRoundOrEnd, 1300);
    }

    function nextRoundOrEnd() {
      if (S.pts[0] >= TARGET || S.pts[1] >= TARGET) { endMatch(); return; }
      S.dealer = (S.dealer + 1) % 4;
      newRound();
    }

    function endMatch() {
      over = true;
      var win = S.pts[0] < TARGET;
      stats.matches = (stats.matches || 0) + 1;
      if (win) {
        stats.wins++;
        if (S.roundWins[0] > (stats.best || 0)) stats.best = S.roundWins[0];
      }
      saveStats(stats);
      render();
      setTimeout(function () {
        api.end(S.roundWins[0], {
          win: win,
          heading: win ? 'مبروك، كسبت!' : 'خسرت الماتش',
          label: 'جولات كسبتها',
          note: 'فريقك: ' + S.pts[0] + ' — الخصم: ' + S.pts[1] + ' · المستوى: ' + LEVELS[level]
        });
      }, 600);
    }

    /* ---------- AI ---------- */
    function findMelds(hand) {
      var best = [];
      function key(c) { return c.j ? 'j' : c.r + ''; }
      // sets
      var byRank = {};
      hand.forEach(function (c) { if (!c.j) (byRank[c.r] = byRank[c.r] || []).push(c); });
      Object.keys(byRank).forEach(function (r) {
        var cards = byRank[r];
        var uniq = [], seen = {};
        cards.forEach(function (c) { if (!seen[c.s]) { seen[c.s] = 1; uniq.push(c); } });
        if (uniq.length >= 3) best.push(uniq.slice(0, 4));
      });
      // runs
      var bySuit = {};
      hand.forEach(function (c) { if (!c.j) (bySuit[c.s] = bySuit[c.s] || []).push(c); });
      Object.keys(bySuit).forEach(function (s) {
        var cards = bySuit[s].slice().sort(function (a, b) { return a.r - b.r; });
        var run = [cards[0]];
        for (var i = 1; i < cards.length; i++) {
          if (cards[i].r === run[run.length - 1].r + 1) run.push(cards[i]);
          else if (cards[i].r === run[run.length - 1].r) continue;
          else { if (run.length >= 3) best.push(run.slice()); run = [cards[i]]; }
        }
        if (run.length >= 3) best.push(run.slice());
      });
      return best;
    }

    function aiTurn(seat) {
      var hand = S.hands[seat];
      // draw
      var takeTop = false;
      if (S.discard.length && level !== 'easy') {
        var top = S.discard[S.discard.length - 1];
        var withTop = hand.concat([top]);
        var ms = findMelds(withTop);
        if (ms.some(function (m) { return m.some(function (c) { return c.id === top.id; }); })) takeTop = true;
      }
      if (takeTop) takeDiscard(seat); else drawFromStock(seat);
      if (over) return;
      // meld
      var melds = findMelds(S.hands[seat]);
      var need = S.opened[seat] ? 1 : 3;
      var placed = 0;
      melds.sort(function (a, b) { return b.length - a.length; });
      melds.forEach(function (m) {
        if (!S.opened[seat] && placed >= 3) return;
        if (meldCards(seat, m)) placed++;
      });
      // discard worst
      var hand2 = S.hands[seat];
      if (!hand2.length) { endRound(seat); return; }
      var worst = hand2.slice().sort(function (a, b) { return cardValue(a) - cardValue(b); })[0];
      discardCard(seat, worst);
    }

    function step() {
      if (over || busy) return;
      if (S.turn === 0) return;
      busy = true;
      setTimeout(function () {
        busy = false;
        if (over || S.turn === 0) return;
        if (S.phase === 'draw') { if (level === 'easy') drawFromStock(S.turn); else aiTurn(S.turn); }
        else { var h = S.hands[S.turn]; var w = h.slice().sort(function (a, b) { return cardValue(a) - cardValue(b); })[0]; if (w) discardCard(S.turn, w); }
      }, level === 'hard' ? 500 : 620);
    }

    /* ---------- render ---------- */
    root.innerHTML =
      '<div class="ghud">' +
        '<div class="stat hi"><small>فريقك</small><b id="ccUs">0</b></div>' +
        '<div class="stat"><small>الخصم</small><b id="ccThem">0</b></div>' +
        '<div class="stat"><small>الهدف</small><b>500</b></div>' +
      '</div>' +
      '<div class="garea" id="ccArea">' +
        '<div class="ccbar" id="ccBar"></div>' +
        '<div class="cctable">' +
          '<div class="ccpiles">' +
            '<div class="ccpile stock" id="ccStock">الكومة</div>' +
            '<div id="ccDiscard"></div>' +
          '</div>' +
          '<div class="ccmelds" id="ccMelds"></div>' +
          '<div class="cchand" id="ccHand"></div>' +
        '</div>' +
        '<div class="ccactions">' +
          '<button id="ccMeld">نزّل المجموعة</button>' +
          '<button id="ccLay">نزّل على ميلد</button>' +
          '<button id="ccDrop">ارمِ كارت</button>' +
        '</div>' +
        '<p class="ccmsg" id="ccMsg"></p>' +
        '<p class="cclog" id="ccLog"></p>' +
      '</div>';

    var usEl = root.querySelector('#ccUs'), themEl = root.querySelector('#ccThem');
    var barEl = root.querySelector('#ccBar'), stockEl = root.querySelector('#ccStock');
    var discEl = root.querySelector('#ccDiscard'), meldsEl = root.querySelector('#ccMelds');
    var handEl = root.querySelector('#ccHand'), msgEl = root.querySelector('#ccMsg');
    var logEl = root.querySelector('#ccLog');
    var btnMeld = root.querySelector('#ccMeld'), btnLay = root.querySelector('#ccLay'), btnDrop = root.querySelector('#ccDrop');
    var garea = root.querySelector('#ccArea');
    if (garea) { garea.style.justifyContent = 'flex-start'; garea.style.paddingTop = '4px'; }

    function render() {
      if (!S) return;
      usEl.textContent = S.pts[0];
      themEl.textContent = S.pts[1];
      barEl.innerHTML = [1, 2, 3].map(function (i) {
        return '<span class="ccpill' + (S.turn === i ? ' on' : '') + '">' + SEATS[i] + ' <b>' + S.hands[i].length + '</b></span>';
      }).join('');
      stockEl.textContent = S.stock.length;
      discEl.innerHTML = S.discard.length ? cardHTML(S.discard[S.discard.length - 1]) : '';
      meldsEl.innerHTML = S.melds.map(function (m, i) {
        return '<div class="ccmeld" data-meld="' + i + '"><span class="ccown">' + SEATS[m.seat] + '</span>' +
          m.cards.map(function (c) { return cardHTML(c, 'sm'); }).join('') + '</div>';
      }).join('');
      handEl.innerHTML = S.hands[0].map(function (c) {
        return cardHTML(c, sel.indexOf(c.id) >= 0 ? 'sel' : '');
      }).join('');
      msgEl.textContent = statusText();
      logEl.textContent = S.log.slice(-2).join(' · ');
      var myTurn = S.turn === 0 && !over;
      btnMeld.disabled = !myTurn || sel.length < 3;
      btnLay.disabled = !myTurn || sel.length !== 1;
      btnDrop.disabled = !myTurn || sel.length !== 1;
    }

    function statusText() {
      if (over) return 'خلصت الماتش';
      if (S.turn === 0) {
        if (S.phase === 'draw') return 'اسحب من الكومة أو خد آخر كارت مرمي';
        return 'نزّل مجموعاتك أو ارمِ كارت';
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
      if (e.target.closest('#ccStock')) { if (S.turn === 0 && S.phase === 'draw') drawFromStock(0); return; }
      if (e.target.closest('#ccDiscard')) { if (S.turn === 0 && S.phase === 'draw') takeDiscard(0); return; }
      var card = e.target.closest('.cchand .cccard');
      if (card) {
        var id = card.getAttribute('data-id');
        var i = sel.indexOf(id);
        if (i >= 0) sel.splice(i, 1); else sel.push(id);
        render();
        return;
      }
      if (e.target.closest('#ccMeld')) {
        var cards = S.hands[0].filter(function (c) { return sel.indexOf(c.id) >= 0; });
        if (meldCards(0, cards)) { sel = []; render(); }
        else { api.toast('مش مجموعة صحيحة'); }
        return;
      }
      if (e.target.closest('#ccDrop')) {
        var c1 = S.hands[0].filter(function (c) { return sel.indexOf(c.id) >= 0; })[0];
        if (c1) discardCard(0, c1);
        return;
      }
      if (e.target.closest('#ccLay')) {
        var c2 = S.hands[0].filter(function (c) { return sel.indexOf(c.id) >= 0; })[0];
        if (!c2) return;
        for (var k = 0; k < S.melds.length; k++) {
          if (layOff(0, k, c2)) { sel = []; render(); return; }
        }
        api.toast('مينفعش تنزل على المجموعات دي');
      }
    });


    function showRules() {
      var p = document.createElement('div');
      p.className = 'ccpanel';
      p.style.cssText = 'position:fixed;inset:0;z-index:60;background:rgba(18,12,36,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:18px;text-align:center';
      p.innerHTML = '<h4 style="margin:0;color:#fff;font-size:16px">قواعد الكونكان</h4>' +
        '<p style="margin:0;font-size:12.5px;line-height:1.9;color:#C9C1E6">٤ لاعبين: إنت وشريكك (قبالك) ضد خصمين.<br>' +
        'كوتشينتين + ٢ جوكر، كل واحد ١١ كارت.<br>' +
        'في دورك: اسحب من الكومة أو خد آخر كارت مرمي، وبعدين ارمي كارت.<br>' +
        'المجموعات: طقم (٣+ من نفس الرقم بأنواع مختلفة) أو سلسلة (٣+ ورا بعض من نفس النوع). الجوكر بيلعب بدل أي كارت.<br>' +
        'الفتح: أول مرة لازم تنزّل ٣ مجموعات على الأقل.<br>' +
        'بعد ما تفتح، تقدر تنزّل كروت على مجموعات أي حد.<br>' +
        'أول واحد يخلص كروته بيقفل الجولة، والباقي بياخدوا نقط على اللي في إيدهم (A=11، الصور=10، الجوكر=15).<br>' +
        'اللي يوصل 500 نقطة يخسر، والفريق التاني يكسب.</p>' +
        '<button class="btn primary" id="ccRulesOk">تمام، يلا نلعب</button>';
      root.appendChild(p);
      p.querySelector('#ccRulesOk').addEventListener('click', function () {
        try { localStorage.setItem('playbox.concan.rules', '1'); } catch (e) {}
        p.remove();
      });
    }

    var chips = document.createElement('div');
    chips.className = 'levels';
    chips.innerHTML = ['easy', 'mid', 'hard'].map(function (k) {
      return '<button class="lvl' + (k === level ? ' on' : '') + '" data-lvl="' + k + '">' + LEVELS[k] + '</button>';
    }).join('');
    root.insertBefore(chips, root.firstChild);

    this.unmount = function () {};
    newMatch();
    try { if (!localStorage.getItem('playbox.concan.rules')) showRules(); } catch (e) { showRules(); }

    window.__pbConcan = {
      state: function () { return S; },
      draw: function () { drawFromStock(0); },
      take: function () { takeDiscard(0); },
      meld: function (ids) { var cs = S.hands[0].filter(function (c) { return ids.indexOf(c.id) >= 0; }); return meldCards(0, cs); },
      drop: function (id) { var c = S.hands[0].filter(function (x) { return x.id === id; })[0]; return c ? discardCard(0, c) : false; },
      isMeld: isMeld, isSet: isSet, isRun: isRun,
      hand: function () { return S.hands[0].map(function (c) { return c.r + '-' + c.s + (c.j ? 'J' : ''); }); }
    };
  },

  unmount: function () { try { delete window.__pbConcan; } catch (e) {} }
});
