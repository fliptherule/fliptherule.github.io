/* 2048 */
PlayBox.register({
  id: 'g2048',
  title: '٢٠٤٨',
  line: 'اجمع الأرقام المتشابهة لحد ٢٠٤٨',
  unit: 'نقطة',
  icon: '🔢',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<rect x="34" y="18" width="44" height="30" rx="7" fill="#46336E"/>' +
    '<rect x="82" y="18" width="44" height="30" rx="7" fill="#5B3F97"/>' +
    '<rect x="34" y="52" width="44" height="30" rx="7" fill="#7357E8"/>' +
    '<rect x="82" y="52" width="44" height="30" rx="7" fill="#FFB547"/>' +
    '<text x="56" y="39" font-size="15" font-weight="700" fill="#F4F1FF" text-anchor="middle" font-family="sans-serif">2</text>' +
    '<text x="104" y="39" font-size="15" font-weight="700" fill="#F4F1FF" text-anchor="middle" font-family="sans-serif">4</text>' +
    '<text x="56" y="73" font-size="15" font-weight="700" fill="#F4F1FF" text-anchor="middle" font-family="sans-serif">8</text>' +
    '<text x="104" y="73" font-size="15" font-weight="700" fill="#2A1D10" text-anchor="middle" font-family="sans-serif">16</text>' +
    '</svg>',

  mount: function (root, api) {
    var N = 4;
    var board, score, over, cells = [];
    var grid, scoreEl, bestEl, wrap;

    root.innerHTML =
      '<div class="ghud">' +
        '<div class="stat hi"><small>النقاط</small><b id="s2048">0</b></div>' +
        '<div class="stat"><small>أفضل</small><b id="b2048">—</b></div>' +
      '</div>' +
      '<div class="garea"><div class="g2048" id="g2048"></div>' +
        '<div class="pad">' +
          '<button data-d="up" style="grid-column:2" aria-label="فوق"><svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>' +
          '<button data-d="left" style="grid-row:2;grid-column:1" aria-label="شمال"><svg viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button>' +
          '<button data-d="down" style="grid-row:2;grid-column:2" aria-label="تحت"><svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg></button>' +
          '<button data-d="right" style="grid-row:2;grid-column:3" aria-label="يمين"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>' +
        '</div>' +
        '<p class="gnote">اسحب على الشبكة أو استخدم الأسهم</p>' +
      '</div>';

    grid = root.querySelector('#g2048');
    scoreEl = root.querySelector('#s2048');
    bestEl = root.querySelector('#b2048');
    wrap = root;

    for (var i = 0; i < 16; i++) {
      var d = document.createElement('div');
      d.className = 't2048';
      grid.appendChild(d);
      cells.push(d);
    }

    function reset() {
      board = [];
      for (var i = 0; i < 16; i++) board.push(0);
      score = 0; over = false;
      addTile(); addTile();
      paint();
    }

    function empty() {
      var out = [];
      for (var i = 0; i < 16; i++) if (!board[i]) out.push(i);
      return out;
    }

    function addTile() {
      var e = empty();
      if (!e.length) return;
      var idx = e[Math.floor(Math.random() * e.length)];
      board[idx] = Math.random() < 0.9 ? 2 : 4;
    }

    function paint(popIdx) {
      scoreEl.textContent = String(score).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      bestEl.textContent = api.best() === null ? '—' : String(api.best()).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      for (var i = 0; i < 16; i++) {
        var v = board[i];
        var c = cells[i];
        c.textContent = v ? v : '';
        c.className = 't2048' + (v ? ' ' + valClass(v) : '');
        if (popIdx === i) {
          c.classList.add('pop');
          (function (node) { setTimeout(function () { node.classList.remove('pop'); }, 90); })(c);
        }
      }
    }

    function valClass(v) {
      if (v <= 2048) return 'v' + v;
      return 'vbig';
    }

    function line(idxs) {
      var vals = idxs.map(function (i) { return board[i]; }).filter(function (v) { return v; });
      var out = [];
      for (var i = 0; i < vals.length; i++) {
        if (vals[i] === vals[i + 1]) { out.push(vals[i] * 2); score += vals[i] * 2; i++; }
        else out.push(vals[i]);
      }
      while (out.length < 4) out.push(0);
      return out;
    }

    function move(dir) {
      if (over) return;
      var moved = false;
      var idxs = [];
      for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 4; c++) {
          if (dir === 'left') idxs.push(r * 4 + c);
          if (dir === 'right') idxs.push(r * 4 + (3 - c));
          if (dir === 'up') idxs.push(c * 4 + r);
          if (dir === 'down') idxs.push((3 - c) * 4 + r);
        }
        var res = line(idxs);
        for (var k = 0; k < 4; k++) {
          if (board[idxs[k]] !== res[k]) moved = true;
          board[idxs[k]] = res[k];
        }
        idxs = [];
      }
      if (!moved) return;
      addTile();
      paint();
      api.vibrate(8);
      if (isOver()) {
        over = true;
        setTimeout(function () { api.end(score, { label: 'خلصت المساحة', note: 'مفيش حركة تانية. النقاط اللي جمعتها هي نتيجتك.' }); }, 260);
      }
    }

    function isOver() {
      if (empty().length) return false;
      for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 4; c++) {
          var v = board[r * 4 + c];
          if (c < 3 && board[r * 4 + c + 1] === v) return false;
          if (r < 3 && board[(r + 1) * 4 + c] === v) return false;
        }
      }
      return true;
    }

    function onKey(e) {
      var map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
      var d = map[e.key];
      if (d) { e.preventDefault(); move(d); }
    }
    document.addEventListener('keydown', onKey);

    var sx = 0, sy = 0, tracking = false;
    function ts(e) { var t = e.touches ? e.touches[0] : e; sx = t.clientX; sy = t.clientY; tracking = true; }
    function te(e) {
      if (!tracking) return;
      tracking = false;
      var t = (e.changedTouches && e.changedTouches[0]) || e;
      var dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
      else move(dy > 0 ? 'down' : 'up');
    }
    grid.addEventListener('touchstart', ts, { passive: true });
    grid.addEventListener('touchend', te, { passive: true });
    grid.addEventListener('mousedown', ts);
    grid.addEventListener('mouseup', te);

    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-d]');
      if (b) move(b.getAttribute('data-d'));
    });

    this.unmount = function () {
      document.removeEventListener('keydown', onKey);
    };

    reset();
  },

  unmount: function () {}
});
