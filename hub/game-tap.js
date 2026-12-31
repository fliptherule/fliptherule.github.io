/* Tap master — 15 seconds, hit the moving target */
PlayBox.register({
  id: 'tap',
  title: 'تاب ماستر',
  line: 'دوس على الهدف ١٥ ثانية',
  unit: 'نقطة',
  icon: '👆',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<circle cx="58" cy="50" r="17" fill="#7357E8"/>' +
    '<circle cx="58" cy="50" r="7" fill="#17152D" opacity=".45"/>' +
    '<circle cx="106" cy="34" r="11" fill="#FFB547"/>' +
    '<circle cx="112" cy="70" r="8" fill="#29D6B0"/>' +
    '<circle cx="88" cy="62" r="5" fill="#8A6FF0"/>' +
    '</svg>',

  mount: function (root, api) {
    var DURATION = 15;
    var hits = 0, left = DURATION, timer = null, clock = null, running = false;

    root.innerHTML =
      '<div class="ghud">' +
        '<div class="stat hi"><small>الضغطات</small><b id="tapHits">0</b></div>' +
        '<div class="stat"><small>الوقت</small><b id="tapLeft">15</b></div>' +
        '<div class="stat"><small>أفضل</small><b id="tapBest">—</b></div>' +
      '</div>' +
      '<div class="garea">' +
        '<div class="taparea" id="tapArea">' +
          '<button class="tapdot" id="tapDot" aria-label="الهدف">👆</button>' +
        '</div>' +
        '<p class="gnote" id="tapNote">دوس على الدايرة أكتر عدد مرات في ١٥ ثانية</p>' +
      '</div>';

    var area = root.querySelector('#tapArea');
    var dot = root.querySelector('#tapDot');
    var hitsEl = root.querySelector('#tapHits');
    var leftEl = root.querySelector('#tapLeft');
    var bestEl = root.querySelector('#tapBest');
    bestEl.textContent = api.best() === null ? '—' : api.best();

    function place() {
      var r = area.getBoundingClientRect();
      var d = 64;
      var x = Math.random() * Math.max(1, r.width - d);
      var y = Math.random() * Math.max(1, r.height - d);
      dot.style.left = x + 'px';
      dot.style.top = y + 'px';
    }

    function start() {
      running = true;
      hits = 0; left = DURATION;
      hitsEl.textContent = '0';
      leftEl.textContent = String(left);
      place();
      timer = setInterval(function () {
        left--;
        leftEl.textContent = String(Math.max(0, left));
        if (left <= 0) end();
      }, 1000);
    }

    function end() {
      running = false;
      clearInterval(timer);
      api.vibrate(40);
      api.end(hits, { label: 'عدد الضغطات', note: 'في ١٥ ثانية.' });
    }

    dot.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!running) return;
      hits++;
      hitsEl.textContent = hits;
      api.vibrate(6);
      place();
    });

    area.addEventListener('click', function (e) {
      if (!running) return;
      if (e.target === dot) return;
      api.vibrate(4);
    });

    this.unmount = function () { clearInterval(timer); };
    start();
  },

  unmount: function () {}
});
