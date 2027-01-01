/* Tic-tac-toe vs computer, 3 levels, 3 rounds */
PlayBox.register({
  id: 'ttt',
  title: 'إكس-أو',
  line: '٣ جولات ضد الكمبيوتر · أو تحدي صاحبك',
  unit: 'نقطة',
  icon: '⭕',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<g stroke="#3A2A5E" stroke-width="2"><path d="M72 16v68M96 16v68M46 44h76M46 60h76"/></g>' +
    '<path d="M52 26l14 14M66 26L52 40" stroke="#7357E8" stroke-width="4" stroke-linecap="round"/>' +
    '<circle cx="110" cy="33" r="8" stroke="#FFB547" stroke-width="4" fill="none"/>' +
    '<path d="M52 52l14 14M66 52L52 66" stroke="#7357E8" stroke-width="4" stroke-linecap="round"/>' +
    '<circle cx="84" cy="70" r="8" stroke="#29D6B0" stroke-width="4" fill="none"/>' +
    '</svg>',

  mount: function (root, api) {
    var level = 'mid';
    var round = 1, wins = 0, draws = 0, losses = 0;
    var b, locked, over, roundOver;
    var online = false, room = null, pollT = null, appliedN = 0, mySeat = 'X', busy = false;
    function roomApi() { return window.PB_ROOM || null; }

    root.innerHTML =
      '<div class="levels" id="tttMode">' +
        '<button class="lvl on" data-mode="ai">مع الكمبيوتر</button>' +
        '<button class="lvl" data-mode="online">تحدي صاحبك</button>' +
      '</div>' +
      '<div id="tttOn" style="display:none;margin-bottom:8px"></div>' +
      '<div class="levels" id="tttLvls">' +
        '<button class="lvl" data-lvl="easy">سهل</button>' +
        '<button class="lvl on" data-lvl="mid">متوسط</button>' +
        '<button class="lvl" data-lvl="hard">صعب</button>' +
      '</div>' +
      '<div class="ghud">' +
        '<div class="stat hi"><small>الجولة</small><b id="tttRound">1 / 3</b></div>' +
        '<div class="stat"><small>كسبت</small><b id="tttWins">0</b></div>' +
        '<div class="stat"><small>تعادل</small><b id="tttDraws">0</b></div>' +
        '<div class="stat"><small>خسرت</small><b id="tttLoss">0</b></div>' +
      '</div>' +
      '<div class="garea">' +
        '<div class="ttt" id="ttt"></div>' +
        '<p class="gnote" id="tttMsg">إنت X · ابدأ بالضغط على أي مربع</p>' +
      '</div>';

    var grid = root.querySelector('#ttt');
    var msg = root.querySelector('#tttMsg');
    var cells = [];
    for (var i = 0; i < 9; i++) {
      var c = document.createElement('button');
      c.className = 'cellttt';
      c.setAttribute('data-i', i);
      grid.appendChild(c);
      cells.push(c);
    }

    function setMsg(t) { msg.textContent = t; }
    function newRound() {
      b = ['', '', '', '', '', '', '', '', ''];
      locked = false; over = false; roundOver = false;
      cells.forEach(function (c) { c.textContent = ''; c.className = 'cellttt'; });
      paint();
      setMsg('إنت X · دورك');
    }

    function paint() {
      root.querySelector('#tttRound').textContent = round + ' / 3';
      root.querySelector('#tttWins').textContent = wins;
      root.querySelector('#tttDraws').textContent = draws;
      root.querySelector('#tttLoss').textContent = losses;
    }

    var LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

    function winner(bd) {
      for (var i = 0; i < LINES.length; i++) {
        var l = LINES[i];
        if (bd[l[0]] && bd[l[0]] === bd[l[1]] && bd[l[1]] === bd[l[2]]) return { p: bd[l[0]], line: l };
      }
      return bd.indexOf('') === -1 ? { p: 'draw' } : null;
    }

    function mark(i, p) {
      b[i] = p;
      cells[i].textContent = p;
      cells[i].classList.add(p === 'X' ? 'x' : 'o');
    }

    function unmark(i) {
      b[i] = '';
      cells[i].textContent = '';
      cells[i].classList.remove('x');
      cells[i].classList.remove('o');
    }

    function endRound(w) {
      roundOver = true;
      if (w === 'draw') { draws++; setMsg('تعادل في الجولة'); }
      else if (w === 'X') { wins++; setMsg('كسبت الجولة ✓'); }
      else { losses++; setMsg('الكمبيوتر كسب الجولة'); }
      paint();
      api.vibrate(w === 'X' ? 25 : 12);
      if (round >= 3) {
        var score = wins * 2 + draws;
        setTimeout(function () {
          api.end(score, {
            win: wins > 0,
            label: 'نتيجة الماتش',
            note: 'كسبت ' + wins + ' · تعادل ' + draws + ' · خسرت ' + losses + '. النقاط: كسب ٢، تعادل ١.'
          });
        }, 700);
      } else {
        round++;
        setTimeout(function () { if (!over) newRound(); }, 750);
      }
    }

    function aiMove() {
      var empty = [];
      for (var i = 0; i < 9; i++) if (!b[i]) empty.push(i);
      if (!empty.length) return -1;
      if (level === 'easy') return empty[Math.floor(Math.random() * empty.length)];

      function findWin(p) {
        for (var i = 0; i < 9; i++) {
          if (b[i]) continue;
          b[i] = p;
          var w = winner(b);
          b[i] = '';
          if (w && w.p === p) return i;
        }
        return -1;
      }
      var win = findWin('O');
      if (win >= 0) return win;
      var block = findWin('X');
      if (block >= 0) return block;
      if (level === 'mid') {
        if (!b[4]) return 4;
        var corners = [0, 2, 6, 8].filter(function (i) { return !b[i]; });
        if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
        return empty[Math.floor(Math.random() * empty.length)];
      }
      return best(b);
    }

    function best(bd) {
      function mm(b2, turn, depth) {
        var w = winner(b2);
        if (w) {
          if (w.p === 'O') return 10 - depth;
          if (w.p === 'X') return depth - 10;
          return 0;
        }
        var scores = [], moves = [];
        for (var i = 0; i < 9; i++) {
          if (b2[i]) continue;
          b2[i] = turn;
          scores.push(mm(b2, turn === 'O' ? 'X' : 'O', depth + 1));
          moves.push(i);
          b2[i] = '';
        }
        if (!moves.length) return 0;
        var pick = turn === 'O' ? Math.max.apply(null, scores) : Math.min.apply(null, scores);
        if (depth === 0) return moves[scores.indexOf(pick)];
        return pick;
      }
      return mm(bd.slice(), 'O', 0);
    }

    function playerMove(i) {
      if (locked || over || roundOver || b[i]) return;
      mark(i, 'X');
      var w = winner(b);
      if (w) { endRound(w.p); return; }
      locked = true;
      setMsg('دور الكمبيوتر…');
      setTimeout(function () {
        var m = aiMove();
        if (m >= 0) mark(m, 'O');
        var w2 = winner(b);
        locked = false;
        if (w2) { endRound(w2.p); return; }
        setMsg('دورك');
      }, 320);
    }

    grid.addEventListener('click', function (e) {
      var c = e.target.closest('.cellttt');
      if (!c) return;
      var i = Number(c.getAttribute('data-i'));
      if (online) onlineMove(i); else playerMove(i);
    });

    root.addEventListener('click', function (e) {
      var lv = e.target.closest('[data-lvl]');
      if (!lv) return;
      level = lv.getAttribute('data-lvl');
      Array.prototype.forEach.call(root.querySelectorAll('.lvl'), function (x) {
        x.classList.toggle('on', x === lv);
      });
      wins = draws = losses = 0; round = 1;
      newRound();
    });

    /* ---------------- وضع التحدي مع صاحبك ---------------- */
    var onEl = root.querySelector('#tttOn');
    var lvlsEl = root.querySelector('#tttLvls');

    function showOnline() {
      var R = roomApi(); if (!R || !room) return;
      var link = R.link(room.code);
      onEl.innerHTML =
        '<div class="chcard" style="padding:10px 12px;margin:0">' +
          '<div class="chlbl" style="margin:0 0 6px">غرفة ' + room.code + ' · إنت ' + (mySeat === 'X' ? 'X' : 'O') + '</div>' +
          (mySeat === 'X' ? '<input class="churl" readonly value="' + link + '" /><button class="btn accent" id="tttShare" style="width:100%">ابعت اللينك لصاحبك</button>' : '') +
          '<div class="chnote" id="tttStat">' + (mySeat === 'X' ? 'مستني صاحبك يدخل باللينك…' : 'إنت دخلت غرفة ' + room.code) + '</div>' +
        '</div>';
      onEl.style.display = 'block';
      var sh = root.querySelector('#tttShare');
      if (sh) sh.addEventListener('click', function () { R.share(link); });
    }
    function setOnlineStat(t) { var el = root.querySelector('#tttStat'); if (el) el.textContent = t; }

    function newOnlineBoard() {
      b = ['', '', '', '', '', '', '', '', ''];
      locked = false; over = false; roundOver = false;
      cells.forEach(function (c) { c.textContent = ''; c.className = 'cellttt'; });
      setMsg(mySeat === 'X' ? 'إنت X · ابدأ' : 'إنت O · مستني صاحبك');
    }

    function makeRoom() {
      var R = roomApi();
      if (!R) { api.toast('اللعب مع صاحبك محتاج نت'); return; }
      R.sweep();
      var prev = R.last ? R.last('hub') : null;
      if (prev && prev.code) {
        R.get(prev.code, 'hub').then(function (doc) {
          var mine = doc && doc.g === 'ttt' && doc.kind === 'live' && doc.host && doc.host.id === R.me.id &&
            !doc.guest && (!doc.exp || doc.exp > Date.now());
          if (!mine) { createRoom(); return; }
          online = true; mySeat = 'X'; appliedN = (doc.moves || []).length;
          room = { code: prev.code, ns: 'hub', doc: doc };
          enterOnline();
        });
        return;
      }
      createRoom();
    }

    function createRoom() {
      var R = roomApi();
      if (!R) { api.toast('اللعب مع صاحبك محتاج نت'); return; }
      var code = R.code();
      var doc = { g: 'ttt', kind: 'live', host: { id: R.me.id, name: R.me.name }, guest: null,
        moves: [], turn: 'X', res: null, created: Date.now(), exp: Date.now() + 24 * 3600 * 1000, v: 1 };
      R.put(code, doc, 'hub').then(function (ok) {
        if (!ok) { api.toast(R.authFail() ? R.authMsg : R.busy() ? R.busyMsg : 'مش قادر أعمل غرفة — اتأكد من النت وجرب تاني'); return; }
        R.remember(code, 'hub');
        online = true; mySeat = 'X'; appliedN = 0;
        room = { code: code, ns: 'hub', doc: doc };
        enterOnline();
      });
    }

    function enterOnline() {
      lvlsEl.style.display = 'none';
      showOnline();
      newOnlineBoard();
      paint();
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
      (L.doc.moves || []).forEach(function (m) { if (!b[m.i]) mark(m.i, m.p); });
      appliedN = (L.doc.moves || []).length;
      enterOnline();
    }

    function onlineMove(i) {
      if (!online || !room || over || busy || b[i]) return;
      var R = roomApi(); if (!R) return;
      if ((room.doc && room.doc.turn && room.doc.turn !== mySeat)) { setMsg('دور صاحبك دلوقتي'); return; }
      busy = true;
      mark(i, mySeat);
      /* النقلة بتروح للسيرفر وهو اللي بيتحقق منها ويحسب النتيجة بنفسه */
      R.move(room.code, 'ttt', i, room.ns).then(function (res) {
        busy = false;
        if (!res || !res.ok) {
          if (res && res.error === 'taken') { unmark(i); setMsg('المربع ده اتلعب — بنحدّث اللوحة'); }
          else if (res && res.error === 'not-your-turn') setMsg('دور صاحبك دلوقتي');
          else if (res && res.error === 'over') setMsg('الماتش خلص');
          else setMsg('مش عارف أسجل النقلة — جرّب تاني');
          return;
        }
        appliedN = res.n || appliedN;
        if (res.turn) room.doc.turn = res.turn;
        if (res.res) endOnline(res.res === 'D' ? 'draw' : res.res);
        else setMsg('دور صاحبك…');
      }).catch(function () { busy = false; setMsg('النت قطع — النقلة ما وصلتش'); });
    }

    function endOnline(res) {
      over = true;
      clearTimeout(pollT);
      try { var R3 = roomApi(); if (R3 && R3.matchRoom) R3.matchRoom(room.code, 'ttt', room.ns); } catch (e) {}
      var iWon = (res === mySeat);
      var iLost = (res !== mySeat && res !== 'draw');
      if (iWon) { wins++; setMsg('كسبت صاحبك! ✓'); } else if (iLost) { losses++; setMsg('صاحبك كسب'); } else { draws++; setMsg('تعادل'); }
      paint();
      api.vibrate(iWon ? 40 : 12);
      setTimeout(function () {
        api.end(wins * 2 + draws, {
          win: iWon, heading: iWon ? 'كسبت صاحبك!' : (iLost ? 'خسرت من صاحبك' : 'تعادل'),
          label: 'مرات فوزك', note: 'غرفة ' + (room ? room.code : '')
        });
      }, 600);
    }

    function poll() {
      clearTimeout(pollT);
      if (!online || !room || over) return;
      var R = roomApi(); if (!R) return;
      R.get(room.code, room.ns).then(function (doc) {
        if (doc) {
          room.doc = doc;
          if (mySeat === 'X' && doc.guest) setOnlineStat('صاحبك دخل الغرفة');
          var ms = doc.moves || [];
          for (var k = appliedN; k < ms.length; k++) {
            var m = ms[k];
            if (m && m.i >= 0 && !b[m.i]) mark(m.i, m.p);
          }
          appliedN = ms.length;
          if (doc.res && !over) { endOnline(doc.res); return; }
          if (!over) {
            var w = winner(b);
            if (w) { endOnline(w.p); return; }
            setMsg(doc.turn === mySeat ? 'دورك' : 'دور صاحبك…');
          }
        }
        if (!over) pollT = setTimeout(poll, 4500);
      }).catch(function () { if (!over) pollT = setTimeout(poll, 4500); });
    }

    root.addEventListener('click', function (e) {
      var md = e.target.closest('[data-mode]');
      if (!md) return;
      var m = md.getAttribute('data-mode');
      Array.prototype.forEach.call(root.querySelectorAll('#tttMode .lvl'), function (x) { x.classList.toggle('on', x === md); });
      if (m === 'ai') {
        online = false; clearTimeout(pollT); room = null; over = false;
        onEl.style.display = 'none'; onEl.innerHTML = '';
        lvlsEl.style.display = 'flex';
        wins = draws = losses = 0; round = 1;
        newRound();
      } else { makeRoom(); }
    });

    if (window.PB_LIVE && window.PB_LIVE.doc && window.PB_LIVE.doc.g === 'ttt') {
      var L0 = window.PB_LIVE; window.PB_LIVE = null;
      var mBtn = root.querySelector('#tttMode [data-mode="online"]');
      if (mBtn) Array.prototype.forEach.call(root.querySelectorAll('#tttMode .lvl'), function (x) { x.classList.toggle('on', x === mBtn); });
      startFromLink(L0);
    }

    /* test hook */
    window.__pbTtt = {
      state: function () { return { b: b, online: online, seat: mySeat, code: room ? room.code : '', over: over }; },
      play: function (i) { if (online) onlineMove(i); else playerMove(i); return 'ok'; },
      online: function () { return online; }
    };

    this.unmount = function () { clearTimeout(pollT); try { delete window.__pbTtt; } catch (e) {} };
    if (!online) newRound();
  },

  unmount: function () {}
});
