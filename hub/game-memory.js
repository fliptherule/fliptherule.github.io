/* Memory match */
PlayBox.register({
  id: 'memory',
  title: 'الذاكرة',
  line: 'اقلع الكروت وطابق كل زوج',
  unit: 'نقطة',
  icon: '🧠',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<rect x="30" y="24" width="30" height="42" rx="8" fill="#3A2A5E"/>' +
    '<rect x="65" y="24" width="30" height="42" rx="8" fill="#7357E8"/>' +
    '<rect x="100" y="24" width="30" height="42" rx="8" fill="#3A2A5E"/>' +
    '<text x="115" y="52" font-size="16" text-anchor="middle" fill="#FFB547" font-family="sans-serif">?</text>' +
    '<text x="80" y="52" font-size="16" text-anchor="middle" fill="#fff" font-family="sans-serif">★</text>' +
    '<text x="45" y="52" font-size="16" text-anchor="middle" fill="#A79FC7" font-family="sans-serif">?</text>' +
    '</svg>',

  mount: function (root, api) {
    var SYMS = ['🚀', '🎯', '🍉', '⚡', '🎧', '🌙', '🔥', '🧩'];
    var deck, open, matched, moves, started, t0, timer, locked;
    var online = false, room = null, pollT = null, appliedN = 0, mySeat = 'X', busy = false;
    var oppPairs = 0, myPairs = 0, turn = 'X';
    function roomApi() { return window.PB_ROOM || null; }
    /* خلط ثابت بالبذرة: نفس الترتيب عند اللاعبين الاتنين */
    function shuffled(seed) {
      var d = SYMS.concat(SYMS);
      var x = (seed >>> 0) || 1;
      function rnd() { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }
      for (var i = d.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = d[i]; d[i] = d[j]; d[j] = t; }
      return d;
    }

    root.innerHTML =
      '<div class="levels" id="mmMode">' +
        '<button class="lvl on" data-mode="solo">لوحدك</button>' +
        '<button class="lvl" data-mode="online">تحدي صاحبك</button>' +
      '</div>' +
      '<div id="mmOn" style="display:none;margin-bottom:8px"></div>' +
      '<div class="ghud">' +
        '<div class="stat hi"><small>الحركات</small><b id="mmMoves">0</b></div>' +
        '<div class="stat"><small>الوقت</small><b id="mmTime">0:00</b></div>' +
        '<div class="stat"><small>الأزواج</small><b id="mmPairs">0/8</b></div>' +
      '</div>' +
      '<div class="garea"><div class="mem" id="mem"></div>' +
      '<p class="gnote">كل ما تخلص أسرع وبحركات أقل، نتيجتك تزيد</p></div>';

    var board = root.querySelector('#mem');
    var movesEl = root.querySelector('#mmMoves');
    var timeEl = root.querySelector('#mmTime');
    var pairsEl = root.querySelector('#mmPairs');

    function reset(seed) {
      clearInterval(timer);
      deck = (seed !== undefined && seed !== null) ? shuffled(seed) : shuffled(Math.floor(Math.random() * 2000000000));
      for (var i = 0; deck.length && i < 0; i++) {}
      open = []; matched = 0; moves = 0; started = false; locked = false;
      if (!online) { myPairs = 0; oppPairs = 0; turn = 'X'; }
      movesEl.textContent = '0';
      pairsEl.textContent = '0/8';
      timeEl.textContent = '0:00';
      board.innerHTML = '';
      deck.forEach(function (sym, i) {
        var c = document.createElement('button');
        c.className = 'mcard hidden';
        c.setAttribute('data-i', i);
        c.innerHTML = '<span>' + sym + '</span>';
        board.appendChild(c);
      });
    }

    function tick() {
      var s = Math.floor((Date.now() - t0) / 1000);
      timeEl.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
    }

    function flip(c) {
      c.classList.remove('hidden');
      c.classList.add('open');
    }
    function unflip(c) {
      c.classList.add('hidden');
      c.classList.remove('open');
    }

    board.addEventListener('click', function (e) {
      var c = e.target.closest('.mcard');
      if (!c || locked || c.classList.contains('done') || !c.classList.contains('hidden')) return;
      if (online) { onlineFlip(c); return; }
      if (!started) {
        started = true;
        t0 = Date.now();
        timer = setInterval(tick, 250);
      }
      flip(c);
      open.push(c);
      if (open.length === 2) {
        moves++;
        movesEl.textContent = moves;
        var a = open[0], b = open[1];
        if (deck[Number(a.getAttribute('data-i'))] === deck[Number(b.getAttribute('data-i'))]) {
          a.classList.add('done'); b.classList.add('done');
          open = [];
          matched++;
          pairsEl.textContent = matched + '/8';
          api.vibrate(10);
          if (matched === 8) {
            clearInterval(timer);
            var secs = Math.max(1, Math.round((Date.now() - t0) / 1000));
            var score = Math.max(50, 1000 - moves * 25 - secs * 8);
            setTimeout(function () {
              api.end(score, {
                win: true,
                label: 'خلصت',
                note: 'الوقت ' + secs + ' ثانية · الحركات ' + moves + '.'
              });
            }, 420);
          }
        } else {
          locked = true;
          setTimeout(function () {
            unflip(a); unflip(b);
            open = [];
            locked = false;
          }, 620);
        }
      }
    });

    /* ---------------- تحدي صاحبك: لوحة واحدة ودور لكل واحد ---------------- */
    var onEl = root.querySelector('#mmOn');
    var gnoteEl = root.querySelector('.gnote');
    var pendingFlips = [];

    function say(t) { if (gnoteEl) gnoteEl.textContent = t; }

    function showOnline() {
      var R = roomApi(); if (!R || !room) return;
      var link = R.link(room.code);
      onEl.innerHTML =
        '<div class="chcard" style="padding:10px 12px;margin:0">' +
          '<div class="chlbl" style="margin:0 0 6px">غرفة ' + room.code + ' · إنت ' + (mySeat === 'X' ? 'الأول' : 'التاني') + '</div>' +
          (mySeat === 'X' ? '<input class="churl" readonly value="' + link + '" /><button class="btn accent" id="mmShare" style="width:100%">ابعت اللينك لصاحبك</button>' : '') +
          '<div class="chnote" id="mmStat">' + (mySeat === 'X' ? 'مستني صاحبك يدخل باللينك…' : 'إنت دخلت غرفة ' + room.code) + '</div>' +
        '</div>';
      onEl.style.display = 'block';
      var sh = root.querySelector('#mmShare');
      if (sh) sh.addEventListener('click', function () { R.share(link); });
    }
    function setStat(t) { var el = root.querySelector('#mmStat'); if (el) el.textContent = t; }

    function buildOnline(seed) {
      reset(seed);
      pendingFlips = [];
      paintPairs();
      say(turn === mySeat ? 'دورك' : 'دور صاحبك…');
    }
    function paintPairs() {
      pairsEl.textContent = (myPairs + oppPairs) + '/8';
    }

    function makeRoom() {
      var R = roomApi();
      if (!R) { api.toast('اللعب مع صاحبك محتاج نت'); return; }
      R.sweep();
      var prev = R.last ? R.last('hub') : null;
      if (prev && prev.code) {
        R.get(prev.code, 'hub').then(function (doc) {
          var mine = doc && doc.g === 'memory' && doc.kind === 'live' && doc.host && doc.host.id === R.me.id &&
            !doc.guest && (!doc.exp || doc.exp > Date.now());
          if (!mine) { createRoom(); return; }
          online = true; mySeat = 'X'; appliedN = (doc.moves || []).length;
          room = { code: prev.code, ns: 'hub', doc: doc };
          turn = doc.turn || 'X';
          myPairs = (doc.pairs && doc.pairs.X) || 0; oppPairs = (doc.pairs && doc.pairs.O) || 0;
          enterOnline(doc.seed);
        });
        return;
      }
      createRoom();
    }

    function createRoom() {
      var R = roomApi();
      if (!R) { api.toast('اللعب مع صاحبك محتاج نت'); return; }
      var code = R.code();
      var seed = Math.floor(Math.random() * 2000000000);
      var doc = { g: 'memory', kind: 'live', seed: seed, host: { id: R.me.id, name: R.me.name }, guest: null,
        moves: [], turn: 'X', pairs: { X: 0, O: 0 }, res: null, created: Date.now(), exp: Date.now() + 24 * 3600 * 1000, v: 1 };
      R.put(code, doc, 'hub').then(function (ok) {
        if (!ok) { api.toast(R.authFail() ? R.authMsg : R.busy() ? R.busyMsg : 'مش قادر أعمل غرفة — اتأكد من النت وجرب تاني'); return; }
        R.remember(code, 'hub');
        online = true; mySeat = 'X'; appliedN = 0; turn = 'X'; myPairs = 0; oppPairs = 0;
        room = { code: code, ns: 'hub', doc: doc };
        enterOnline(seed);
      });
    }

    function enterOnline(seed) {
      showOnline();
      buildOnline(seed);
      poll();
    }

    function startFromLink(L) {
      var R = roomApi();
      if (!R) return;
      online = true; appliedN = 0;
      var srvSeat = (L.doc.you && typeof L.doc.you.seat === 'number') ? L.doc.you.seat : -1;
      mySeat = srvSeat >= 0 ? (srvSeat === 0 ? 'X' : 'O') : ((L.doc.host && L.doc.host.id === R.me.id) ? 'X' : 'O');
      room = { code: L.code, ns: 'hub', doc: L.doc };
      if (mySeat === 'O' && !L.doc.guest) {
        L.doc.guest = { id: R.me.id, name: R.me.name };
        R.put(L.code, L.doc, 'hub');
        R.remember(L.code, 'hub');
      }
      turn = L.doc.turn || 'X';
      myPairs = (L.doc.pairs && L.doc.pairs[mySeat]) || 0;
      oppPairs = (L.doc.pairs && L.doc.pairs[mySeat === 'X' ? 'O' : 'X']) || 0;
      buildOnline(L.doc.seed);
      (L.doc.moves || []).forEach(function (m) { applyMove(m, true); });
      showOnline();
      poll();
    }

    function cardAt(i) { return board.querySelector('[data-i="' + i + '"]'); }

    function applyMove(m, silent) {
      var a = cardAt(m.a), b = cardAt(m.b);
      if (!a || !b) return;
      flip(a); flip(b);
      var hit = deck[m.a] === deck[m.b];
      if (hit) {
        a.classList.add('done'); b.classList.add('done');
        if (m.p === mySeat) myPairs++; else oppPairs++;
        paintPairs();
      } else {
        setTimeout(function () { unflip(a); unflip(b); }, silent ? 300 : 700);
      }
    }

    function onlineFlip(c) {
      if (!online || !room || busy) return;
      if (turn !== mySeat) { say('دور صاحبك دلوقتي'); return; }
      var i = Number(c.getAttribute('data-i'));
      flip(c);
      pendingFlips.push(i);
      if (pendingFlips.length < 2) return;
      busy = true;
      var a = pendingFlips[0], b = pendingFlips[1];
      pendingFlips = [];
      var R = roomApi();
      var hit = deck[a] === deck[b];
      R.get(room.code, room.ns).then(function (doc) {
        if (!doc) { busy = false; return; }
        doc.moves = doc.moves || [];
        doc.moves.push({ a: a, b: b, p: mySeat });
        doc.pairs = doc.pairs || { X: 0, O: 0 };
        if (hit) doc.pairs[mySeat] = (doc.pairs[mySeat] || 0) + 1;
        else doc.turn = mySeat === 'X' ? 'O' : 'X';
        appliedN = doc.moves.length;
        room.doc = doc;
        return R.put(room.code, doc, room.ns).then(function () {
          busy = false;
          if (hit) {
            var ca = cardAt(a), cb = cardAt(b);
            ca.classList.add('done'); cb.classList.add('done');
            myPairs++; paintPairs();
            if (myPairs + oppPairs >= 8) { finishOnline(); return; }
            say('طابقت! كمل دورك');
          } else {
            var ca2 = cardAt(a), cb2 = cardAt(b);
            setTimeout(function () { unflip(ca2); unflip(cb2); }, 700);
            turn = doc.turn;
            say('دور صاحبك…');
          }
        });
      }).catch(function () { busy = false; });
    }

    function finishOnline() {
      clearTimeout(pollT);
      var iWon = myPairs > oppPairs, draw = myPairs === oppPairs;
      say(iWon ? 'كسبت صاحبك! ✓' : (draw ? 'تعادل' : 'صاحبك كسب'));
      api.vibrate(iWon ? 40 : 12);
      setTimeout(function () {
        api.end(myPairs * 10, {
          win: iWon, heading: iWon ? 'كسبت صاحبك!' : (draw ? 'تعادل' : 'خسرت من صاحبك'),
          label: 'أزواجك', note: 'إنت ' + myPairs + ' · صاحبك ' + oppPairs + ' · غرفة ' + (room ? room.code : '')
        });
      }, 600);
    }

    function poll() {
      clearTimeout(pollT);
      if (!online || !room) return;
      var R = roomApi(); if (!R) return;
      R.get(room.code, room.ns).then(function (doc) {
        if (doc) {
          room.doc = doc;
          if (mySeat === 'X' && doc.guest) setStat('صاحبك دخل الغرفة');
          var ms = doc.moves || [];
          for (var k = appliedN; k < ms.length; k++) {
            var m = ms[k];
            if (m && m.p !== mySeat) applyMove(m, false);
            if (m && m.p === mySeat && k >= appliedN) { /* our own move already applied locally */ }
          }
          if (ms.length > appliedN) appliedN = ms.length;
          if (doc.pairs) { myPairs = doc.pairs[mySeat] || 0; oppPairs = doc.pairs[mySeat === 'X' ? 'O' : 'X'] || 0; paintPairs(); }
          turn = doc.turn || turn;
          if (myPairs + oppPairs >= 8) { finishOnline(); return; }
          if (turn === mySeat) say('دورك'); else say('دور صاحبك…');
        }
        pollT = setTimeout(poll, 4500);
      }).catch(function () { pollT = setTimeout(poll, 4500); });
    }

    root.addEventListener('click', function (e) {
      var md = e.target.closest('[data-mode]');
      if (!md) return;
      var m = md.getAttribute('data-mode');
      Array.prototype.forEach.call(root.querySelectorAll('#mmMode .lvl'), function (x) { x.classList.toggle('on', x === md); });
      if (m === 'solo') {
        online = false; clearTimeout(pollT); room = null;
        onEl.style.display = 'none'; onEl.innerHTML = '';
        reset();
      } else { makeRoom(); }
    });

    if (window.PB_LIVE && window.PB_LIVE.doc && window.PB_LIVE.doc.g === 'memory') {
      var L0 = window.PB_LIVE; window.PB_LIVE = null;
      var mBtn = root.querySelector('#mmMode [data-mode="online"]');
      if (mBtn) Array.prototype.forEach.call(root.querySelectorAll('#mmMode .lvl'), function (x) { x.classList.toggle('on', x === mBtn); });
      startFromLink(L0);
    }

    /* test hook */
    window.__pbMem = {
      state: function () { return { online: online, seat: mySeat, turn: turn, my: myPairs, opp: oppPairs, code: room ? room.code : '', matched: myPairs + oppPairs }; },
      flip: function (i) { var c = cardAt(i); if (!c) return 'no'; if (online) onlineFlip(c); else c.click(); return 'ok'; },
      deck: function () { return deck.slice(); }
    };

    this.unmount = function () { clearInterval(timer); clearTimeout(pollT); try { delete window.__pbMem; } catch (e) {} };
    if (!online) reset();
  },

  unmount: function () {}
});
