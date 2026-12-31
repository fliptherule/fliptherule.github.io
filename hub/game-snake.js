/* Snake */
PlayBox.register({
  id: 'snake',
  title: 'الثعبان',
  line: 'اجمع الأكل وابعد عن نفسك',
  unit: 'نقطة',
  icon: '🐍',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<rect x="86" y="30" width="12" height="12" rx="4" fill="#FFB547"/>' +
    '<rect x="40" y="60" width="13" height="13" rx="5" fill="#7357E8"/>' +
    '<rect x="55" y="60" width="13" height="13" rx="5" fill="#8A6FF0"/>' +
    '<rect x="70" y="60" width="13" height="13" rx="5" fill="#7357E8"/>' +
    '<rect x="70" y="45" width="13" height="13" rx="5" fill="#29D6B0"/>' +
    '<rect x="70" y="30" width="13" height="13" rx="5" fill="#8A6FF0"/>' +
    '<circle cx="74" cy="35" r="2" fill="#17152D"/><circle cx="80" cy="35" r="2" fill="#17152D"/>' +
    '</svg>',

  mount: function (root, api) {
    var COLS = 17, ROWS = 17, CELL = 20;
    var snake, dir, nextDir, food, score, alive, timer, speed;

    root.innerHTML =
      '<div class="ghud">' +
        '<div class="stat hi"><small>النقاط</small><b id="snScore">0</b></div>' +
        '<div class="stat"><small>أفضل</small><b id="snBest">—</b></div>' +
        '<div class="stat"><small>السرعة</small><b id="snSpeed">1</b></div>' +
      '</div>' +
      '<div class="garea">' +
        '<div class="snakewrap"><canvas id="snake"></canvas></div>' +
        '<div class="pad">' +
          '<button data-d="up" style="grid-column:2" aria-label="فوق"><svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>' +
          '<button data-d="left" style="grid-row:2;grid-column:1" aria-label="شمال"><svg viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button>' +
          '<button data-d="down" style="grid-row:2;grid-column:2" aria-label="تحت"><svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg></button>' +
          '<button data-d="right" style="grid-row:2;grid-column:3" aria-label="يمين"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>' +
        '</div>' +
      '</div>';

    var canvas = root.querySelector('#snake');
    var ctx = canvas.getContext('2d');
    var scoreEl = root.querySelector('#snScore');
    var bestEl = root.querySelector('#snBest');
    var speedEl = root.querySelector('#snSpeed');

    function size() {
      var box = canvas.parentElement.getBoundingClientRect();
      var s = Math.max(200, Math.min(box.width, 340));
      var dpr = window.devicePixelRatio || 1;
      canvas.width = s * dpr;
      canvas.height = s * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      CELL = s / COLS;
    }

    function reset() {
      snake = [{ x: 8, y: 8 }, { x: 8, y: 9 }, { x: 8, y: 10 }];
      dir = { x: 0, y: -1 };
      nextDir = dir;
      score = 0; alive = true; speed = 170;
      placeFood();
      scoreEl.textContent = '0';
      bestEl.textContent = api.best() === null ? '—' : api.best();
      speedEl.textContent = '1';
      size();
      draw();
      clearInterval(timer);
      timer = setInterval(step, speed);
    }

    function placeFood() {
      var free = [];
      for (var y = 0; y < ROWS; y++) {
        for (var x = 0; x < COLS; x++) {
          if (!snake.some(function (s) { return s.x === x && s.y === y; })) free.push({ x: x, y: y });
        }
      }
      food = free[Math.floor(Math.random() * free.length)] || { x: 2, y: 2 };
    }

    function step() {
      if (!alive) return;
      dir = nextDir;
      var head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (head.x < 0 || head.y < 0 || head.x >= COLS || head.y >= ROWS) return die();
      if (snake.some(function (s, i) { return i < snake.length - 1 && s.x === head.x && s.y === head.y; })) return die();
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score += 10;
        scoreEl.textContent = score;
        api.vibrate(12);
        placeFood();
        if (speed > 80 && score % 50 === 0) {
          speed -= 18;
          speedEl.textContent = String(Math.round((170 - speed) / 18) + 1);
          clearInterval(timer);
          timer = setInterval(step, speed);
        }
      } else {
        snake.pop();
      }
      draw();
    }

    function die() {
      alive = false;
      clearInterval(timer);
      api.vibrate(60);
      setTimeout(function () {
        api.end(score, { label: 'خلصت اللعبة', note: 'طول الثعبان كان ' + snake.length + ' مربع.' });
      }, 220);
    }

    function draw() {
      var W = COLS * CELL;
      ctx.clearRect(0, 0, W, W);
      ctx.fillStyle = '#1B1733';
      ctx.fillRect(0, 0, W, W);
      ctx.strokeStyle = 'rgba(255,255,255,.035)';
      ctx.lineWidth = 1;
      for (var i = 1; i < COLS; i++) {
        ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, W); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(W, i * CELL); ctx.stroke();
      }
      ctx.fillStyle = '#FFB547';
      ctx.beginPath();
      ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.32, 0, Math.PI * 2);
      ctx.fill();
      snake.forEach(function (s, i) {
        ctx.fillStyle = i === 0 ? '#29D6B0' : '#7357E8';
        var pad = i === 0 ? 1.5 : 2.2;
        roundRect(s.x * CELL + pad, s.y * CELL + pad, CELL - pad * 2, CELL - pad * 2, CELL * 0.3);
      });
      if (snake[0]) {
        ctx.fillStyle = '#17152D';
        var hx = snake[0].x * CELL + CELL / 2, hy = snake[0].y * CELL + CELL / 2;
        ctx.beginPath(); ctx.arc(hx - CELL * 0.16, hy - CELL * 0.08, CELL * 0.09, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(hx + CELL * 0.16, hy - CELL * 0.08, CELL * 0.09, 0, 7); ctx.fill();
      }
    }

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      ctx.fill();
    }

    function setDir(d) {
      var map = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
      var nd = map[d];
      if (!nd) return;
      if (nd.x === -dir.x && nd.y === -dir.y) return;
      nextDir = nd;
    }

    function onKey(e) {
      var map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
      if (map[e.key]) { e.preventDefault(); setDir(map[e.key]); }
    }
    document.addEventListener('keydown', onKey);

    var sx = 0, sy = 0, tracking = false;
    canvas.addEventListener('touchstart', function (e) {
      var t = e.touches[0]; sx = t.clientX; sy = t.clientY; tracking = true;
    }, { passive: true });
    canvas.addEventListener('touchend', function (e) {
      if (!tracking) return;
      tracking = false;
      var t = e.changedTouches[0];
      var dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
      if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 'right' : 'left');
      else setDir(dy > 0 ? 'down' : 'up');
    }, { passive: true });

    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-d]');
      if (b) setDir(b.getAttribute('data-d'));
    });

    this.unmount = function () {
      clearInterval(timer);
      document.removeEventListener('keydown', onKey);
    };

    reset();
  },

  unmount: function () {}
});
