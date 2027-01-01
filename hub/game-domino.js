/* Domino (double-6) — solo vs computer + two players through a server room */
PlayBox.register({
  id: 'domino',
  title: 'الدومينو',
  line: 'دبل-٦ · مع الكمبيوتر أو صاحبك',
  unit: 'نقطة',
  icon: '🁫',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<g fill="#FFF8E7"><rect x="22" y="30" width="40" height="40" rx="7"/><rect x="70" y="30" width="40" height="40" rx="7"/><rect x="118" y="30" width="22" height="40" rx="7"/></g>' +
    '<g fill="#5B2BD6"><circle cx="34" cy="42" r="3"/><circle cx="50" cy="58" r="3"/><circle cx="34" cy="58" r="3"/><circle cx="50" cy="42" r="3"/>' +
    '<circle cx="82" cy="42" r="3"/><circle cx="98" cy="58" r="3"/><circle cx="90" cy="50" r="3"/>' +
    '<circle cx="129" cy="42" r="3"/><circle cx="129" cy="58" r="3"/></g>' +
    '</svg>',

  mount: function (root, api) {
    /* ---------- helpers ---------- */
    function mulberry32(a) {
      return function () {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        var t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }
    function deck(seed) {
      var arr = [];
      for (var a = 0; a <= 6; a++) for (var b = 0; b <= a; b++) arr.push([a, b]);
      var rnd = mulberry32((seed >>> 0) || 1);
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(rnd() * (i + 1));
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }
    function pips(t) { return t[0] + t[1]; }
    function same(a, b) { return a[0] === b[0] && a[1] === b[1]; }
    function handPips(h) { return h.reduce(function (s, t) { return s + pips(t); }, 0); }

    /* ---------- state ---------- */
    var S = null;
    var mode = 'ai';            // ai | online
    var seat = 0;               // my seat (0 = host, 1 = guest)
    var online = false, room = null, pollT = null, appliedN = 0, mySeat = 0;
    var busy = false;
    var pendingSide = null;     // tile waiting for a side choice

    function roomApi() { return window.PB_ROOM || null; }

    function newGame(seed) {
      var d = deck(seed || Math.floor(Math.random() * 2000000000));
      S = {
        seed: seed || 0,
        hands: [d.slice(0, 7), d.slice(7, 14)],
        bone: d.slice(14),
        chain: [], left: null, right: null,
        turn: 0, passes: 0, over: false, result: null
      };
      // who starts: highest double, else highest tile
      var best = -1, bestSeat = 0;
      for (var s = 0; s < 2; s++) {
        for (var i = 0; i < S.hands[s].length; i++) {
          var t = S.hands[s][i];
          var v = (t[0] === t[1] ? 100 : 0) + pips(t);
          if (v > best) { best = v; bestSeat = s; }
        }
      }
      S.turn = online ? 0 : bestSeat;   // في الغرفة صاحب الغرفة بيبدأ
      S.mustStart = true;
      pendingSide = null;
    }

    function playable(h, left, right) {
      if (left === null) return h.slice();
      return h.filter(function (t) { return t[0] === left || t[1] === left || t[0] === right || t[1] === right; });
    }
    function sidesFor(t) {
      var out = [];
      if (S.left === null) return ['F'];
      if (t[0] === S.left || t[1] === S.left) out.push('L');
      if (t[0] === S.right || t[1] === S.right) out.push('R');
      return out;
    }

    function doPlay(s, tile, side) {
      var h = S.hands[s];
      for (var i = 0; i < h.length; i++) if (same(h[i], tile)) { h.splice(i, 1); break; }
      if (!h.length) { finish(s); return; }
      if (S.chain.length === 0) {
        S.chain.push([tile[0], tile[1]]);
        S.left = tile[0]; S.right = tile[1];
        S.mustStart = false;
      } else if (side === 'R') {
        var laid = (tile[0] === S.right) ? [tile[0], tile[1]] : [tile[1], tile[0]];
        S.chain.push(laid); S.right = laid[1];
      } else {
        var laid2 = (tile[1] === S.left) ? [tile[0], tile[1]] : [tile[1], tile[0]];
        S.chain.unshift(laid2); S.left = laid2[0];
      }
      S.passes = 0;
      S.turn = 1 - s;
    }

    function doDraw(s) {
      if (!S.bone.length) return false;
      S.hands[s].push(S.bone.shift());
      return true;
    }

    function doPass(s) {
      S.passes++;
      S.turn = 1 - s;
      if (S.passes >= 2) finish(null);
    }

    function finish(winnerSeat) {
      if (S.over) return;
      S.over = true;
      if (winnerSeat === null) {
        var p0 = handPips(S.hands[0]), p1 = handPips(S.hands[1]);
        if (p0 === p1) { S.result = { draw: true }; }
        else S.result = { winner: p0 < p1 ? 0 : 1, points: Math.abs(p0 - p1), blocked: true };
      } else {
        S.result = { winner: winnerSeat, points: handPips(S.hands[1 - winnerSeat]), blocked: false };
      }
    }

    /* ---------- markup ---------- */
    root.innerHTML =
      '<style>' +
      '.dm-tile{display:flex;flex-direction:row;align-items:stretch;background:#FFF8E7;border-radius:8px;padding:3px;gap:0;box-shadow:0 2px 6px rgba(0,0,0,.35);direction:ltr}.dm-sep{width:1.5px;flex:0 0 1.5px;align-self:stretch;background:#E03B36;border-radius:2px;margin:1px 2px;opacity:.9}' +
      '.dm-half{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);width:20px;height:30px;gap:1px;padding:2px}' +
      '.dm-half i{width:5px;height:5px;border-radius:50%;background:transparent;align-self:center;justify-self:center}' +
      '.dm-half i.on{background:#2B1B4D}' +
      '.dm-half.zero i:nth-child(5){background:transparent;border:1.2px solid #2B1B4D;width:5px;height:5px;opacity:.32;box-sizing:border-box}' +
      '.dm-hand{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:8px}' +
      '.dm-hand .dm-tile{cursor:pointer;border:2px solid transparent}' +
      '.dm-hand .dm-tile.ok{border-color:#41D6C3}' +
      '.dm-hand .dm-tile.dim{opacity:.38}' +
      '.dm-chain{display:flex;gap:4px;overflow-x:auto;padding:10px 6px;background:rgba(0,0,0,.22);border-radius:12px;min-height:60px;align-items:center;direction:ltr;width:100%;max-width:100%;box-sizing:border-box;align-self:stretch;min-width:0}' +
      '.dm-chain .dm-tile{flex:0 0 auto}' +
      '.dm-bar{display:flex;gap:8px;justify-content:center;margin-top:10px;flex-wrap:wrap}' +
      '</style>' +
      '<div class="levels" id="dmMode">' +
        '<button class="lvl on" data-mode="ai">مع الكمبيوتر</button>' +
        '<button class="lvl" data-mode="online">تحدي صاحبك</button>' +
      '</div>' +
      '<div id="dmOn" style="display:none;margin-bottom:8px"></div>' +
      '<div class="ghud">' +
        '<div class="stat hi"><small>بلاطك</small><b id="dmMine">7</b></div>' +
        '<div class="stat"><small>بلاط الخصم</small><b id="dmOpp">7</b></div>' +
        '<div class="stat"><small>في المخزن</small><b id="dmBone">14</b></div>' +
      '</div>' +
      '<div class="garea">' +
        '<div class="dm-chain" id="dmChain"></div>' +
        '<p class="gnote" id="dmMsg">دورك</p>' +
        '<div class="dm-hand" id="dmHand"></div>' +
        '<div class="dm-bar" id="dmBar"></div>' +
      '</div>';

    var chainEl = root.querySelector('#dmChain');
    var handEl = root.querySelector('#dmHand');
    var barEl = root.querySelector('#dmBar');
    var msgEl = root.querySelector('#dmMsg');
    var onEl = root.querySelector('#dmOn');

    function say(t) { msgEl.textContent = t; }
    function stat(t) { var el = root.querySelector('#dmStat'); if (el) el.textContent = t; }

    function tileHTML(t) {
      function half(n) {
        var pos = { 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n];
        var out = '<span class="dm-half' + (n === 0 ? ' zero' : '') + '">';
        for (var i = 0; i < 9; i++) out += '<i' + (pos.indexOf(i) >= 0 ? ' class="on"' : '') + '></i>';
        return out + '</span>';
      }
      return '<div class="dm-tile">' + half(t[0]) + '<span class="dm-sep"></span>' + half(t[1]) + '</div>';
    }

    function paint() {
      if (!S) return;
      root.querySelector('#dmMine').textContent = S.hands[mySeat].length;
      root.querySelector('#dmOpp').textContent = S.hands[1 - mySeat].length;
      root.querySelector('#dmBone').textContent = S.bone.length;
      chainEl.innerHTML = S.chain.map(function (t) { return tileHTML(t); }).join('') ||
        '<span class="chnote" style="margin:auto">البلاط لسه فاضي — أول واحد يلعب</span>';
      // السلسلة بتتقري من الشمال لليمين، وآخر بلاطة لازم تبان كاملة
      setTimeout(function () {
        if (chainEl.scrollWidth > chainEl.clientWidth) chainEl.scrollLeft = chainEl.scrollWidth;
      }, 30);

      var mine = S.hands[mySeat];
      var ok = playable(mine, S.left, S.right);
      var myTurn = !S.over && S.turn === mySeat && !busy;
      handEl.innerHTML = mine.map(function (t, i) {
        var can = myTurn && ok.some(function (x) { return same(x, t); });
        return '<button class="dm-tile-btn" data-i="' + i + '" style="background:none;border:0;padding:0">' +
          tileHTML(t).replace('class="dm-tile"', 'class="dm-tile ' + (can ? 'ok' : 'dim') + '"') + '</button>';
      }).join('') || '<span class="chnote">إيدك خلصت</span>';

      barEl.innerHTML = '';
      if (!S.over && myTurn && ok.length === 0) {
        if (S.bone.length) barEl.innerHTML = '<button class="btn accent sm" id="dmDraw">اسحب من المخزن</button>';
        else barEl.innerHTML = '<button class="btn accent sm" id="dmPass">باص (مفيش حركة)</button>';
      }
      var dr = root.querySelector('#dmDraw');
      if (dr) dr.addEventListener('click', function () { localDraw(); });
      var ps = root.querySelector('#dmPass');
      if (ps) ps.addEventListener('click', function () { localPass(); });
    }

    /* ---------- solo computer ---------- */
    function aiTurn() {
      if (mode !== 'ai' || !S || S.over || S.turn !== 1 - mySeat) return;
      busy = true;
      setTimeout(function () {
        if (mode !== 'ai' || !S || S.over || S.turn === mySeat) { busy = false; return; }
        var guard = 0;
        while (guard++ < 20) {
          var ok = playable(S.hands[1], S.left, S.right);
          if (ok.length) {
            var pick = ok.slice().sort(function (a, b) {
              var da = a[0] === a[1] ? 10 : 0, db = b[0] === b[1] ? 10 : 0;
              return (db + pips(b)) - (da + pips(a));
            })[0];
            var sides = sidesFor(pick);
            var side = sides.length > 1 ? (Math.random() < 0.5 ? 'L' : 'R') : (sides[0] || 'F');
            doPlay(1, pick, side);
            busy = false;
            afterMove();
            return;
          }
          if (S.bone.length) { doDraw(1); continue; }
          doPass(1);
          busy = false;
          afterMove();
          return;
        }
        busy = false;
        afterMove();
      }, 600);
    }

    function afterMove() {
      paint();
      if (S.over) { endRound(); return; }
      if (S.turn === mySeat) say(S.chain.length ? 'دورك' : 'إنت اللي بتبدأ — العب أي بلاطة');
      else if (mode === 'ai') { say('الكمبيوتر بيلعب…'); aiTurn(); }
      else say('دور الخصم… (التزامن ممكن يتأخر ٤–٥ ثواني)');
    }

    function endRound() {
      var r = S.result || {};
      var win = r.winner === mySeat;
      var heading = r.draw ? 'تعادل' : (win ? 'كسبت الجولة!' : 'خسرت الجولة');
      var note = r.draw ? 'الطرفين قافلين وبنفس النقط'
        : (win ? 'الخصم فاضل عنده ' + r.points + ' نقطة' : 'فاضل عندك ' + r.points + ' نقطة')
          + (r.blocked ? ' · الجولة قفلت' : '');
      paint();
      if (online) postRes(r.draw ? 'draw' : (win ? 'me' : 'them'));
      setTimeout(function () {
        api.end(r.draw ? 0 : r.points, { win: win, heading: heading, label: 'نقط الجولة', note: note });
      }, 500);
    }

    /* ---------- my actions ---------- */
    function localPlay(i, side) {
      if (!S || S.over || S.turn !== mySeat || busy) return;
      var t = S.hands[mySeat][i];
      if (!t) return;
      var sides = sidesFor(t);
      if (!sides.length) { api.toast('البلاطة دي مش على الطرفين'); return; }
      var bothSame = S.left === S.right;   // الطرفين نفس الرقم: مفيش فرق، العب على طول
      var chosen = side || (sides.length > 1 && !bothSame ? null : (sides[sides.length - 1] || 'F'));
      if (!chosen) {
        barEl.innerHTML = '<span class="chnote">تحطها على أنهي ناحية؟</span>' +
          '<button class="btn accent sm" data-side="L">الشمال</button>' +
          '<button class="btn accent sm" data-side="R">اليمين</button>';
        Array.prototype.forEach.call(barEl.querySelectorAll('[data-side]'), function (b) {
          b.addEventListener('click', function () { localPlay(i, b.getAttribute('data-side')); });
        });
        return;
      }
      doPlay(mySeat, t, chosen);
      if (online) postMove({ k: 'p', t: t, s: chosen });
      afterMove();
    }

    function localDraw() {
      if (!S || S.over || S.turn !== mySeat) return;
      if (!doDraw(mySeat)) { api.toast('المخزن فضي'); return; }
      if (online) postMove({ k: 'd' });
      paint();
      var ok = playable(S.hands[mySeat], S.left, S.right);
      say(ok.length ? 'سحبت بلاطة — العبها' : (S.bone.length ? 'مش مناسبة — اسحب تاني' : 'مفيش حركة — اضغط باص'));
    }

    function localPass() {
      if (!S || S.over || S.turn !== mySeat) return;
      if (playable(S.hands[mySeat], S.left, S.right).length) { api.toast('عندك بلاطة تنفع'); return; }
      if (online) postMove({ k: 'pass' });
      doPass(mySeat);
      afterMove();
    }

    handEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-i]');
      if (!b) return;
      localPlay(Number(b.getAttribute('data-i')));
    });

    /* ---------- online room ---------- */
    function showOnline() {
      var R = roomApi(); if (!R || !room) return;
      var link = R.link(room.code);
      onEl.innerHTML =
        '<div class="chcard" style="padding:10px 12px;margin:0">' +
          '<div class="chlbl" style="margin:0 0 6px">غرفة ' + room.code + ' · إنت ' + (mySeat === 0 ? 'الأول' : 'التاني') + '</div>' +
          (mySeat === 0 ? '<input class="churl" readonly value="' + link + '" /><button class="btn accent" id="dmShare" style="width:100%">ابعت اللينك لصاحبك</button>' : '') +
          '<div class="chnote" id="dmStat">' + (mySeat === 0 ? 'مستني صاحبك يدخل باللينك…' : 'إنت دخلت غرفة ' + room.code) + '</div>' +
        '</div>';
      onEl.style.display = 'block';
      var sh = root.querySelector('#dmShare');
      if (sh) sh.addEventListener('click', function () { R.share(link); });
    }

    function makeRoom() {
      var R = roomApi();
      if (!R) { api.toast('اللعب مع صاحبك محتاج نت'); return; }
      R.sweep();
      /* لو فيه غرفة شغالة ليّ استخدمها بدل ما أعمل واحدة جديدة */
      var prev = R.last ? R.last('domino') : null;
      if (prev && prev.code) {
        R.get(prev.code, 'domino').then(function (doc) {
          var mine = doc && doc.g === 'domino' && doc.kind === 'live' && doc.host && doc.host.id === R.me.id &&
            !doc.guest && (!doc.exp || doc.exp > Date.now());
          if (!mine) { createRoom(); return; }
          online = true; mode = 'online'; mySeat = 0; seat = 0; appliedN = (doc.moves || []).length;
          room = { code: prev.code, ns: 'domino', doc: doc };
          showOnline();
          newGame(doc.seed || 1); paint(); afterMove(); poll();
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
      var doc = { g: 'domino', kind: 'live', seed: seed, host: { id: R.me.id, name: R.me.name }, guest: null,
        moves: [], res: null, created: Date.now(), exp: Date.now() + 24 * 3600 * 1000, v: 1 };
      R.put(code, doc, 'domino').then(function (ok) {
        if (!ok) { api.toast(R.authFail() ? R.authMsg : R.busy() ? R.busyMsg : 'مش قادر أعمل غرفة — اتأكد من النت'); return; }
        R.remember(code, 'domino');
        online = true; mode = 'online'; mySeat = 0; seat = 0; appliedN = 0;
        room = { code: code, ns: 'domino', doc: doc };
        showOnline();
        newGame(seed); paint(); afterMove(); poll();
      });
    }

    function postMove(entry) {
      var R = roomApi(); if (!R || !online) return;
      /* الحركة بتروح للسيرفر هو اللي يطبقها ويحفظها — العميل ما يكتبش حالة اللعبة بنفسه */
      if (R.act) {
        R.act(room.code, 'domino', entry, room.ns).then(function (res) {
          if (res && res.error) { api.toast('الحركة ما وصلتش للسيرفر — جرب تاني'); }
          if (res && typeof res.n === 'number') appliedN = res.n;
          poll();
        }).catch(function () { api.toast('الحركة ما وصلتش — اتأكد من النت'); });
        return;
      }
      R.get(room.code, room.ns).then(function (doc) {
        if (!doc) return;
        doc.moves = doc.moves || [];
        entry.w = mySeat;
        doc.moves.push(entry);
        appliedN = doc.moves.length;
        return R.put(room.code, doc, room.ns);
      });
    }

    function postRes(res) {
      var R = roomApi(); if (!R || !online) return;
      R.get(room.code, room.ns).then(function (doc) {
        if (!doc || doc.res) return;
        doc.res = res;
        return R.put(room.code, doc, room.ns);
      });
      setTimeout(function () { R.del(room.code, room.ns); }, 90000);
    }

    function applyEntry(e) {
      if (e.k === 'p') {
        doPlay(e.w, e.t, e.s);
      } else if (e.k === 'd') {
        doDraw(e.w);
      } else if (e.k === 'pass') {
        doPass(e.w);
      }
    }

    function poll() {
      clearTimeout(pollT);
      if (!online || !room) return;
      var R = roomApi(); if (!R) return;
      R.get(room.code, room.ns).then(function (doc) {
        if (!doc) {
          if (R.busy()) { stat(R.busyMsg); pollT = setTimeout(poll, 30000); return; }
          stat('الغرفة اتقفلت أو انتهت'); online = false; return;
        }
        room.doc = doc;
        /* المقعد بيتأكد من السيرفر مع كل تحديث */
        if (doc.you && typeof doc.you.seat === 'number' && doc.you.seat !== mySeat) {
          mySeat = doc.you.seat; seat = mySeat;
          showOnline();
          paint(); afterMove();
        }
        if (doc.guest && doc.guest.name && mySeat === 0) stat('صاحبك ' + doc.guest.name + ' دخل الغرفة');
        var mv = doc.moves || [];
        if (mv.length > appliedN) {
          for (var i = appliedN; i < mv.length; i++) applyEntry(mv[i]);
          appliedN = mv.length;
          afterMove();
        }
        if (doc.res && !S.over) {
          S.over = true;
          var win = doc.res === 'me' ? (mySeat === 0) : (doc.res === 'them' ? mySeat === 1 : false);
          if (doc.res === 'draw') win = false;
          setTimeout(function () {
            api.end(win ? handPips(S.hands[1 - mySeat]) : 0, {
              win: win, heading: doc.res === 'draw' ? 'تعادل' : (win ? 'كسبت صاحبك!' : 'خسرت من صاحبك'),
              label: 'نقط الجولة', note: 'غرفة ' + room.code
            });
          }, 300);
          return;
        }
        pollT = setTimeout(poll, S.turn === mySeat ? 15000 : 4500);
      }).catch(function () { pollT = setTimeout(poll, 8000); });
    }

    function startFromLink(L) {
      var R = roomApi(); if (!R) return;
      online = true; mode = 'online'; appliedN = 0;
      var isHost = L.doc.host && L.doc.host.id === R.me.id;
      /* المقعد من السيرفر — العميل ما يخمّنش */
      var srvSeat = (L.doc.you && typeof L.doc.you.seat === 'number') ? L.doc.you.seat : -1;
      mySeat = srvSeat >= 0 ? srvSeat : (isHost ? 0 : 1);
      if (srvSeat === 0) isHost = true;
      seat = mySeat;
      room = { code: L.code, ns: 'domino', doc: L.doc };
      if (!isHost && !L.doc.guest) {
        L.doc.guest = { id: R.me.id, name: R.me.name };
        R.put(L.code, L.doc, 'domino');
        R.remember(L.code, 'domino');
      }
      showOnline();
      newGame(L.doc.seed);
      paint(); afterMove(); poll();
    }

    /* ---------- mode switch ---------- */
    root.addEventListener('click', function (e) {
      var md = e.target.closest('[data-mode]');
      if (!md) return;
      var m = md.getAttribute('data-mode');
      Array.prototype.forEach.call(root.querySelectorAll('#dmMode .lvl'), function (x) { x.classList.toggle('on', x === md); });
      if (m === 'ai') {
        online = false; clearTimeout(pollT); room = null; mySeat = 0; appliedN = 0;
        onEl.style.display = 'none'; onEl.innerHTML = '';
        newGame(); paint(); afterMove();
      } else { makeRoom(); }
    });

    /* ---------- boot ---------- */
    newGame(); paint(); afterMove();

    if (window.PB_LIVE && window.PB_LIVE.doc && window.PB_LIVE.doc.g === 'domino') {
      var L0 = window.PB_LIVE; window.PB_LIVE = null;
      var mBtn = root.querySelector('#dmMode [data-mode="online"]');
      if (mBtn) Array.prototype.forEach.call(root.querySelectorAll('#dmMode .lvl'), function (x) { x.classList.toggle('on', x === mBtn); });
      startFromLink(L0);
    }

    this.unmount = function () { online = false; clearTimeout(pollT); };

    /* test hook */
    window.__pbDomino = {
      state: function () { return S; },
      play: function (i, side) { localPlay(i, side); return 'ok'; },
      hand: function () { return S.hands[mySeat].map(function (t) { return t.join('-'); }); },
      status: function () { return { turn: S.turn, over: S.over, left: S.left, right: S.right, mine: S.hands[mySeat].length, opp: S.hands[1 - mySeat].length }; }
    };
  },

  unmount: function () { try { delete window.__pbDomino; } catch (e) {} }
});
