/* Chess — full rules, 3 levels, SVG pieces */
PlayBox.register({
  id: 'chess',
  title: 'الشطرنج',
  line: 'ضد الكمبيوتر · ٣ مستويات',
  unit: 'نقطة',
  icon: '♟',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<rect x="40" y="20" width="80" height="60" rx="6" fill="#3A2A66"/>' +
    '<rect x="40" y="20" width="20" height="20" fill="#5B4A96"/><rect x="80" y="20" width="20" height="20" fill="#5B4A96"/>' +
    '<rect x="60" y="40" width="20" height="20" fill="#5B4A96"/><rect x="100" y="40" width="20" height="20" fill="#5B4A96"/>' +
    '<rect x="40" y="60" width="20" height="20" fill="#5B4A96"/><rect x="80" y="60" width="20" height="20" fill="#5B4A96"/>' +
    '<circle cx="70" cy="46" r="8" fill="#FFF8E7"/><path d="M60 66c0-6 4-9 10-12 6 3 10 6 10 12z" fill="#FFF8E7"/>' +
    '<circle cx="110" cy="66" r="8" fill="#221838" stroke="#8C81B8" stroke-width="2"/>' +
    '</svg>',

  mount: function (root, api) {
    var LEVELS = { easy: 'مبتدئ', mid: 'متوسط', hard: 'قوي' };
    var level = 'mid';
    var S, selected = -1, legalForSel = [], over = false, thinking = false;
    var lastMove = null, pendingPromo = null;

    var STK = 'playbox.chess.v1';
    function loadStats() {
      try { return JSON.parse(localStorage.getItem(STK) || 'null') || { wins: 0, losses: 0, draws: 0 }; }
      catch (e) { return { wins: 0, losses: 0, draws: 0 }; }
    }
    function saveStats(s) { try { localStorage.setItem(STK, JSON.stringify(s)); } catch (e) {} }
    var stats = loadStats();

    /* ---------- pieces ---------- */
    function pieceSVG(t, color) {
      var fill = color === 'w' ? '#FFFFFF' : '#120C24';
      var stroke = color === 'w' ? '#1A1230' : '#F2EEFF';
      var d = {
        p: '<circle cx="22.5" cy="13.5" r="6"/><path d="M14.5 34c0-6.5 3.4-9.5 8-12.5 4.6 3 8 6 8 12.5z"/><rect x="11" y="33.5" width="23" height="5" rx="2.5"/>',
        r: '<path d="M11 11h5v4h4v-4h5v4h4v-4h5v11l-4 4v9l4 4v4H11v-4l4-4v-9l-4-4z"/>',
        n: '<path d="M14 39c0-9 3-14 9-18l-2.5-5 6 2 3.5-4c6 4.5 9 10.5 9 17v8z"/><circle cx="26" cy="15.5" r="1.4" fill="' + (color === 'w' ? '#2A1D42' : '#FFF8E7') + '"/>',
        b: '<path d="M22.5 6.5a3.2 3.2 0 0 1 3.2 3.2c0 1.8-1.4 2.8-2.2 3.4 5 3.1 8 8.3 8 13.4 0 3.2-1.6 5-4.2 5H17.7c-2.6 0-4.2-1.8-4.2-5 0-5.1 3-10.3 8-13.4-.8-.6-2.2-1.6-2.2-3.4A3.2 3.2 0 0 1 22.5 6.5z"/><rect x="12.5" y="33" width="20" height="4.5" rx="2.2"/>',
        q: '<path d="M9 15l4.5 13h18L36 15l-6 5.5L26 11l-3.5 9.5L19 11l-4 9.5z"/><rect x="11.5" y="29.5" width="22" height="4.5" rx="2.2"/><rect x="9.5" y="35" width="26" height="4.5" rx="2.2"/>',
        k: '<path d="M20 6h5v4h4v5h-4v3.5h-5V15h-4V10h4z"/><path d="M22.5 20c5.2 0 9.5 5.4 9.5 11.6 0 2.3-1.2 3.6-3.2 3.6H16.2c-2 0-3.2-1.3-3.2-3.6C13 25.4 17.3 20 22.5 20z"/><rect x="11.5" y="35.5" width="22" height="4.5" rx="2.2"/>'
      }[t];
      return '<svg viewBox="0 0 45 45" aria-hidden="true"><g fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.5" stroke-linejoin="round">' + d + '</g></svg>';
    }

    /* ---------- engine ---------- */
    function inb(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
    function sq(r, c) { return r * 8 + c; }

    function startState() {
      var b = new Array(64).fill(null);
      var back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
      for (var c = 0; c < 8; c++) {
        b[sq(0, c)] = { t: back[c], c: 'b' };
        b[sq(1, c)] = { t: 'p', c: 'b' };
        b[sq(6, c)] = { t: 'p', c: 'w' };
        b[sq(7, c)] = { t: back[c], c: 'w' };
      }
      return { b: b, turn: 'w', castling: { wk: true, wq: true, bk: true, bq: true }, ep: null };
    }

    function attacked(st, idx, by) {
      var r = idx >> 3, c = idx & 7, i, j, rr, cc, p;
      var pd = by === 'w' ? 1 : -1;
      for (var dc = -1; dc <= 1; dc += 2) {
        rr = r + pd; cc = c + dc;
        if (inb(rr, cc)) { p = st.b[sq(rr, cc)]; if (p && p.c === by && p.t === 'p') return true; }
      }
      var kn = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
      for (i = 0; i < kn.length; i++) {
        rr = r + kn[i][0]; cc = c + kn[i][1];
        if (inb(rr, cc)) { p = st.b[sq(rr, cc)]; if (p && p.c === by && p.t === 'n') return true; }
      }
      for (i = -1; i <= 1; i++) for (j = -1; j <= 1; j++) {
        if (!i && !j) continue;
        rr = r + i; cc = c + j;
        if (inb(rr, cc)) { p = st.b[sq(rr, cc)]; if (p && p.c === by && p.t === 'k') return true; }
      }
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      for (i = 0; i < dirs.length; i++) {
        var dr = dirs[i][0], dc2 = dirs[i][1];
        var diag = dr !== 0 && dc2 !== 0;
        rr = r + dr; cc = c + dc2;
        while (inb(rr, cc)) {
          p = st.b[sq(rr, cc)];
          if (p) {
            if (p.c === by) {
              if (p.t === 'q') return true;
              if (!diag && p.t === 'r') return true;
              if (diag && p.t === 'b') return true;
            }
            break;
          }
          rr += dr; cc += dc2;
        }
      }
      return false;
    }

    function kingIdx(st, color) {
      for (var i = 0; i < 64; i++) { var p = st.b[i]; if (p && p.t === 'k' && p.c === color) return i; }
      return -1;
    }
    function inCheck(st, color) {
      var k = kingIdx(st, color);
      return k >= 0 && attacked(st, k, color === 'w' ? 'b' : 'w');
    }

    function pseudo(st, color) {
      var out = [];
      for (var i = 0; i < 64; i++) {
        var p = st.b[i];
        if (!p || p.c !== color) continue;
        var r = i >> 3, c = i & 7;
        if (p.t === 'p') {
          var dir = color === 'w' ? -1 : 1;
          var startRow = color === 'w' ? 6 : 1;
          var promoRow = color === 'w' ? 0 : 7;
          var r1 = r + dir;
          if (inb(r1, c) && !st.b[sq(r1, c)]) {
            addPawn(out, i, sq(r1, c), r1 === promoRow);
            if (r === startRow && !st.b[sq(r + 2 * dir, c)]) out.push({ from: i, to: sq(r + 2 * dir, c) });
          }
          for (var dc = -1; dc <= 1; dc += 2) {
            var cc = c + dc;
            if (!inb(r1, cc)) continue;
            var t = st.b[sq(r1, cc)];
            if (t && t.c !== color) addPawn(out, i, sq(r1, cc), r1 === promoRow);
            else if (!t && st.ep === sq(r1, cc)) out.push({ from: i, to: sq(r1, cc), ep: true });
          }
        } else if (p.t === 'n') {
          var kn = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
          for (var k = 0; k < kn.length; k++) {
            var rr = r + kn[k][0], c2 = c + kn[k][1];
            if (!inb(rr, c2)) continue;
            var q = st.b[sq(rr, c2)];
            if (!q || q.c !== color) out.push({ from: i, to: sq(rr, c2) });
          }
        } else if (p.t === 'k') {
          for (var dr = -1; dr <= 1; dr++) for (var dcc = -1; dcc <= 1; dcc++) {
            if (!dr && !dcc) continue;
            var r2 = r + dr, c3 = c + dcc;
            if (!inb(r2, c3)) continue;
            var q2 = st.b[sq(r2, c3)];
            if (!q2 || q2.c !== color) out.push({ from: i, to: sq(r2, c3) });
          }
          var row = color === 'w' ? 7 : 0;
          if (i === sq(row, 4)) {
            var canK = color === 'w' ? st.castling.wk : st.castling.bk;
            var canQ = color === 'w' ? st.castling.wq : st.castling.bq;
            var opp = color === 'w' ? 'b' : 'w';
            if (canK && !st.b[sq(row, 5)] && !st.b[sq(row, 6)] && !attacked(st, sq(row, 4), opp) && !attacked(st, sq(row, 5), opp) && !attacked(st, sq(row, 6), opp)) {
              out.push({ from: i, to: sq(row, 6), castle: 'k' });
            }
            if (canQ && !st.b[sq(row, 3)] && !st.b[sq(row, 2)] && !st.b[sq(row, 1)] && !attacked(st, sq(row, 4), opp) && !attacked(st, sq(row, 3), opp) && !attacked(st, sq(row, 2), opp)) {
              out.push({ from: i, to: sq(row, 2), castle: 'q' });
            }
          }
        } else {
          var dirs = [];
          if (p.t === 'r' || p.t === 'q') dirs = dirs.concat([[1, 0], [-1, 0], [0, 1], [0, -1]]);
          if (p.t === 'b' || p.t === 'q') dirs = dirs.concat([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
          for (var d = 0; d < dirs.length; d++) {
            var rr2 = r + dirs[d][0], cc2 = c + dirs[d][1];
            while (inb(rr2, cc2)) {
              var q3 = st.b[sq(rr2, cc2)];
              if (!q3) out.push({ from: i, to: sq(rr2, cc2) });
              else { if (q3.c !== color) out.push({ from: i, to: sq(rr2, cc2) }); break; }
              rr2 += dirs[d][0]; cc2 += dirs[d][1];
            }
          }
        }
      }
      return out;
    }

    function addPawn(out, from, to, promo) {
      if (promo) {
        ['q', 'r', 'b', 'n'].forEach(function (pr) { out.push({ from: from, to: to, promo: pr }); });
      } else out.push({ from: from, to: to });
    }

    function apply(st, m) {
      var b = st.b.slice();
      var p = b[m.from];
      b[m.from] = null;
      b[m.to] = m.promo ? { t: m.promo, c: p.c } : p;
      if (m.ep) b[m.to + (p.c === 'w' ? 8 : -8)] = null;
      if (p.t === 'k' && Math.abs((m.to & 7) - (m.from & 7)) === 2) {
        var row = p.c === 'w' ? 56 : 0;
        if ((m.to & 7) === 6) { b[row + 5] = b[row + 7]; b[row + 7] = null; }
        else { b[row + 3] = b[row + 0]; b[row + 0] = null; }
      }
      var cast = { wk: st.castling.wk, wq: st.castling.wq, bk: st.castling.bk, bq: st.castling.bq };
      if (p.t === 'k') { if (p.c === 'w') { cast.wk = cast.wq = false; } else { cast.bk = cast.bq = false; } }
      [56, 63, 0, 7].forEach(function (idx) {
        if (m.from === idx || m.to === idx) {
          if (idx === 63) cast.wk = false;
          if (idx === 56) cast.wq = false;
          if (idx === 7) cast.bk = false;
          if (idx === 0) cast.bq = false;
        }
      });
      var ep = null;
      if (p.t === 'p' && Math.abs((m.to >> 3) - (m.from >> 3)) === 2) ep = (m.from + m.to) / 2;
      return { b: b, turn: p.c === 'w' ? 'b' : 'w', castling: cast, ep: ep };
    }

    function legal(st, color) {
      return pseudo(st, color).filter(function (m) {
        var nx = apply(st, m);
        return !inCheck(nx, color);
      });
    }

    function status(st) {
      var moves = legal(st, st.turn);
      if (!moves.length) return inCheck(st, st.turn) ? 'checkmate' : 'stalemate';
      if (inCheck(st, st.turn)) return 'check';
      return 'play';
    }

    /* ---------- AI ---------- */
    var VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
    function evalPos(st) {
      var s = 0;
      for (var i = 0; i < 64; i++) {
        var p = st.b[i];
        if (!p) continue;
        var r = i >> 3, c = i & 7;
        var v = VAL[p.t] + (3.5 - Math.abs(3.5 - r)) * 3 + (3.5 - Math.abs(3.5 - c)) * 3;
        s += p.c === 'w' ? v : -v;
      }
      return s;
    }

    function search(st, depth, alpha, beta, maxing) {
      var moves = legal(st, st.turn);
      if (!moves.length) return inCheck(st, st.turn) ? (maxing ? -99999 : 99999) : 0;
      if (depth === 0) return evalPos(st);
      moves.sort(function (a, b) {
        var ca = st.b[a.to] ? VAL[st.b[a.to].t] : 0;
        var cb = st.b[b.to] ? VAL[st.b[b.to].t] : 0;
        return cb - ca;
      });
      if (maxing) {
        var best = -Infinity;
        for (var i = 0; i < moves.length; i++) {
          var v = search(apply(st, moves[i]), depth - 1, alpha, beta, false);
          if (v > best) best = v;
          if (best > alpha) alpha = best;
          if (beta <= alpha) break;
        }
        return best;
      }
      var worst = Infinity;
      for (var j = 0; j < moves.length; j++) {
        var v2 = search(apply(st, moves[j]), depth - 1, alpha, beta, true);
        if (v2 < worst) worst = v2;
        if (worst < beta) beta = worst;
        if (beta <= alpha) break;
      }
      return worst;
    }

    function aiMove(st) {
      var moves = legal(st, 'b');
      if (!moves.length) return null;
      if (level === 'easy') return moves[Math.floor(Math.random() * moves.length)];
      var depth = level === 'hard' ? 3 : 1;
      var best = null, bestV = Infinity;
      for (var i = 0; i < moves.length; i++) {
        var nx = apply(st, moves[i]);
        var v = search(nx, depth - 1, -Infinity, Infinity, true);
        v += (Math.random() - 0.5) * 6;
        if (v < bestV) { bestV = v; best = moves[i]; }
      }
      return best;
    }

    /* ---------- UI ---------- */
    root.innerHTML =
      '<div class="levels" id="chLevels">' +
        '<button class="lvl" data-lvl="easy">مبتدئ</button>' +
        '<button class="lvl on" data-lvl="mid">متوسط</button>' +
        '<button class="lvl" data-lvl="hard">قوي</button>' +
      '</div>' +
      '<div class="ghud">' +
        '<div class="stat hi"><small>فوزك</small><b id="chWins">0</b></div>' +
        '<div class="stat"><small>خسارتك</small><b id="chLoss">0</b></div>' +
        '<div class="stat"><small>الحركات</small><b id="chMoves">0</b></div>' +
      '</div>' +
      '<div class="garea">' +
        '<div class="chwrap"><div class="chboard" id="chBoard"></div>' +
          '<div class="chpromo" id="chPromo" style="display:none"></div>' +
        '</div>' +
        '<p class="gnote" id="chMsg">إنت الأبيض · دورك</p>' +
      '</div>';

    var boardEl = root.querySelector('#chBoard');
    var promoEl = root.querySelector('#chPromo');
    var msgEl = root.querySelector('#chMsg');
    var winsEl = root.querySelector('#chWins');
    var lossEl = root.querySelector('#chLoss');
    var movesEl = root.querySelector('#chMoves');

    var cells = [];
    for (var i = 0; i < 64; i++) {
      var cell = document.createElement('button');
      cell.className = 'chsq ' + (((i >> 3) + (i & 7)) % 2 === 0 ? 'light' : 'dark');
      cell.setAttribute('data-i', i);
      cell.setAttribute('aria-label', 'مربع ' + i);
      boardEl.appendChild(cell);
      cells.push(cell);
    }

    function paint() {
      for (var i = 0; i < 64; i++) {
        var el = cells[i];
        var p = S.b[i];
        el.innerHTML = p ? pieceSVG(p.t, p.c) : '';
        el.className = 'chsq ' + (((i >> 3) + (i & 7)) % 2 === 0 ? 'light' : 'dark')
          + (lastMove && (i === lastMove.from || i === lastMove.to) ? ' last' : '')
          + (i === selected ? ' sel' : '');
      }
      legalForSel.forEach(function (m) {
        cells[m.to].classList.add(S.b[m.to] || m.ep ? 'cap' : 'dot');
      });
      var k = inCheck(S, S.turn) ? kingIdx(S, S.turn) : -1;
      if (k >= 0) cells[k].classList.add('check');
      winsEl.textContent = stats.wins;
      lossEl.textContent = stats.losses;
    }

    function say(t) { msgEl.textContent = t; }

    function endGame(kind) {
      over = true;
      var score = stats.wins;
      var heading, note;
      if (kind === 'win') {
        stats.wins++; saveStats(stats); score = stats.wins;
        heading = 'مبروك، كسبت!'; note = 'كش مات على الكمبيوتر · المستوى: ' + LEVELS[level];
        api.vibrate(40);
      } else if (kind === 'loss') {
        stats.losses++; saveStats(stats);
        heading = 'خسرت الماتش'; note = 'الكمبيوتر عمل كش مات · المستوى: ' + LEVELS[level];
      } else {
        stats.draws = (stats.draws || 0) + 1; saveStats(stats);
        heading = 'تعادل'; note = 'مفيش حركات قانونية · المستوى: ' + LEVELS[level];
      }
      winsEl.textContent = stats.wins;
      lossEl.textContent = stats.losses;
      setTimeout(function () {
        api.end(score, { win: kind === 'win', heading: heading, label: 'مرات فوزك', note: note });
      }, 500);
    }

    function afterMove() {
      paint();
      var st = status(S);
      movesEl.textContent = String(Math.floor((64 - S.b.filter(Boolean).length) / 1));
      if (st === 'checkmate') {
        if (S.turn === 'w') endGame('loss'); else endGame('win');
        return;
      }
      if (st === 'stalemate') { endGame('draw'); return; }
      if (S.turn === 'b') {
        thinking = true;
        say(st === 'check' ? 'كش عليك! الكمبيوتر بيلعب…' : 'الكمبيوتر بيلعب…');
        setTimeout(function () {
          var m = aiMove(S);
          if (!m) { thinking = false; afterMove(); return; }
          S = apply(S, m);
          lastMove = { from: m.from, to: m.to };
          selected = -1; legalForSel = [];
          thinking = false;
          paint();
          var st2 = status(S);
          if (st2 === 'checkmate') { endGame('win'); return; }
          if (st2 === 'stalemate') { endGame('draw'); return; }
          say(st2 === 'check' ? 'كش عليك! دورك' : 'دورك');
          movesEl.textContent = String(S.b.filter(Boolean).length ? moveCount : moveCount);
        }, 260);
      } else {
        say(st === 'check' ? 'كش على الكمبيوتر! كمّل' : 'دورك');
      }
    }

    var moveCount = 0;

    function tryMove(from, to, promo) {
      var opts = legalForSel.filter(function (m) { return m.to === to; });
      if (!opts.length) return false;
      var m = opts[0];
      if (opts.length > 1 && opts[0].promo) {
        // promotion choice needed
        pendingPromo = { from: from, to: to, opts: opts };
        showPromo(opts);
        return true;
      }
      if (promo) m = opts.filter(function (x) { return x.promo === promo; })[0] || m;
      S = apply(S, m);
      lastMove = { from: m.from, to: m.to };
      selected = -1; legalForSel = [];
      moveCount++;
      afterMove();
      return true;
    }

    function showPromo(opts) {
      promoEl.innerHTML = '<div class="chpromobox"><span>ترقية البيدق</span><div class="chpromorow">' +
        ['q', 'r', 'b', 'n'].map(function (t) {
          return '<button data-promo="' + t + '">' + pieceSVG(t, 'w') + '</button>';
        }).join('') + '</div></div>';
      promoEl.style.display = 'grid';
    }
    promoEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-promo]');
      if (!b || !pendingPromo) return;
      var t = b.getAttribute('data-promo');
      var m = pendingPromo.opts.filter(function (x) { return x.promo === t; })[0];
      promoEl.style.display = 'none';
      pendingPromo = null;
      S = apply(S, m);
      lastMove = { from: m.from, to: m.to };
      selected = -1; legalForSel = [];
      moveCount++;
      afterMove();
    });

    function onSquare(i) {
      if (over || thinking || S.turn !== 'w' || promoEl.style.display !== 'none') return;
      var p = S.b[i];
      if (selected >= 0) {
        if (i === selected) { selected = -1; legalForSel = []; paint(); return; }
        if (legalForSel.some(function (m) { return m.to === i; })) { tryMove(selected, i); return; }
      }
      if (p && p.c === 'w') {
        selected = i;
        legalForSel = legal(S, 'w').filter(function (m) { return m.from === i; });
        paint();
      } else {
        selected = -1; legalForSel = []; paint();
      }
    }

    boardEl.addEventListener('click', function (e) {
      var c = e.target.closest('.chsq');
      if (c) onSquare(Number(c.getAttribute('data-i')));
    });

    /* drag support */
    var dragFrom = -1;
    boardEl.addEventListener('pointerdown', function (e) {
      var c = e.target.closest('.chsq');
      if (!c || over || thinking) return;
      dragFrom = Number(c.getAttribute('data-i'));
    });
    boardEl.addEventListener('pointerup', function (e) {
      var c = e.target.closest('.chsq');
      if (!c || dragFrom < 0) return;
      var to = Number(c.getAttribute('data-i'));
      if (to !== dragFrom) {
        if (S.b[dragFrom] && S.b[dragFrom].c === 'w') {
          selected = dragFrom;
          legalForSel = legal(S, 'w').filter(function (m) { return m.from === dragFrom; });
        }
        if (legalForSel.some(function (m) { return m.to === to; })) tryMove(dragFrom, to);
        else { selected = -1; legalForSel = []; paint(); }
      }
      dragFrom = -1;
    });

    root.addEventListener('click', function (e) {
      var lv = e.target.closest('[data-lvl]');
      if (!lv) return;
      level = lv.getAttribute('data-lvl');
      Array.prototype.forEach.call(root.querySelectorAll('.lvl'), function (x) {
        x.classList.toggle('on', x === lv);
      });
      reset();
    });

    function reset() {
      S = startState();
      selected = -1; legalForSel = []; over = false; thinking = false; lastMove = null; moveCount = 0;
      promoEl.style.display = 'none';
      movesEl.textContent = '0';
      say('إنت الأبيض · دورك');
      paint();
    }

    this.unmount = function () {};
    reset();

    /* test hook (used only by automated checks) */
    window.__pbChess = {
      state: function () { return S; },
      moves: function () { return legal(S, S.turn); },
      play: function (from, to, promo) {
        var ms = legal(S, S.turn).filter(function (m) { return m.from === from && m.to === to && (!promo || m.promo === promo); });
        if (!ms.length) return 'illegal';
        S = apply(S, ms[0]);
        lastMove = { from: from, to: to };
        paint();
        return status(S);
      },
      status: function () { return status(S); },
      setup: function (map, turn, cast) {
        var b = new Array(64).fill(null);
        Object.keys(map).forEach(function (k) {
          var v = map[k];
          b[Number(k)] = { t: v[1], c: v[0] };
        });
        S = { b: b, turn: turn || 'w', castling: cast || { wk: false, wq: false, bk: false, bq: false }, ep: null };
        selected = -1; legalForSel = []; lastMove = null; over = false;
        paint();
        return 'ok';
      },
      reset: function () { reset(); }
    };
  },

  unmount: function () { try { delete window.__pbChess; } catch (e) {} }
});
