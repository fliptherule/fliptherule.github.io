/* Reaction test — 5 rounds, lower is better */
PlayBox.register({
  id: 'reaction',
  title: 'رد الفعل',
  line: 'دوس أول ما اللون يبقى أخضر',
  unit: 'ms',
  lowerIsBetter: true,
  icon: '⚡',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<circle cx="80" cy="50" r="30" fill="none" stroke="#3A2A5E" stroke-width="3"/>' +
    '<circle cx="80" cy="50" r="30" fill="none" stroke="#29D6B0" stroke-width="3" stroke-dasharray="70 200" transform="rotate(-90 80 50)"/>' +
    '<path d="M84 34l-12 18h9l-5 16 14-20h-9z" fill="#FFB547"/>' +
    '</svg>',

  mount: function (root, api) {
    var ROUNDS = 5;
    var round = 1, times = [], state = 'idle', tGreen = 0, timer = null;

    root.innerHTML =
      '<div class="ghud">' +
        '<div class="stat hi"><small>الجولة</small><b id="rxRound">1 / 5</b></div>' +
        '<div class="stat"><small>آخر وقت</small><b id="rxLast">—</b></div>' +
        '<div class="stat"><small>المتوسط</small><b id="rxAvg">—</b></div>' +
      '</div>' +
      '<div class="garea">' +
        '<div class="reactzone" id="rxZone">' +
          '<div><b id="rxTitle">استنى…</b><p id="rxSub">دوس أول ما الشاشة تبقى خضرا</p></div>' +
        '</div>' +
      '</div>';

    var zone = root.querySelector('#rxZone');
    var title = root.querySelector('#rxTitle');
    var sub = root.querySelector('#rxSub');
    var roundEl = root.querySelector('#rxRound');
    var lastEl = root.querySelector('#rxLast');
    var avgEl = root.querySelector('#rxAvg');

    function avg() {
      if (!times.length) return null;
      var s = times.reduce(function (a, b) { return a + b; }, 0);
      return Math.round(s / times.length);
    }

    function arm() {
      state = 'waiting';
      zone.className = 'reactzone';
      title.textContent = 'استنى…';
      sub.textContent = 'متضغطش بدري';
      var wait = 1200 + Math.random() * 2400;
      timer = setTimeout(function () {
        state = 'ready';
        zone.className = 'reactzone ready';
        title.textContent = 'دوس!';
        sub.textContent = '';
        tGreen = performance.now();
      }, wait);
    }

    function next() {
      if (round > ROUNDS) {
        var a = avg();
        api.end(a, {
          label: 'متوسط رد فعلك',
          note: 'أوقاتك: ' + times.map(function (t) { return t + ' مللي'; }).join(' · ')
        });
        return;
      }
      roundEl.textContent = round + ' / ' + ROUNDS;
      arm();
    }

    function hit() {
      if (state === 'waiting') {
        clearTimeout(timer);
        times.push(1200);
        state = 'idle';
        zone.className = 'reactzone early';
        title.textContent = 'بدري!';
        sub.textContent = 'الضغطة دي بتحسب ١٢٠٠ مللي';
        lastEl.textContent = '1200';
        avgEl.textContent = avg() + ' مللي';
        api.vibrate(30);
        round++;
        setTimeout(function () { if (state === 'idle') next(); }, 900);
        return;
      }
      if (state === 'ready') {
        var ms = Math.round(performance.now() - tGreen);
        times.push(ms);
        state = 'idle';
        zone.className = 'reactzone';
        title.textContent = ms + ' مللي';
        sub.textContent = ms < 220 ? 'سريع جدًا' : (ms < 350 ? 'كويس' : 'جرّب تبقى أسرع');
        lastEl.textContent = ms;
        avgEl.textContent = avg() + ' مللي';
        api.vibrate(10);
        round++;
        setTimeout(function () { if (state === 'idle') next(); }, 850);
      }
    }

    zone.addEventListener('pointerdown', function (e) { e.preventDefault(); hit(); });

    this.unmount = function () { clearTimeout(timer); };
    next();
  },

  unmount: function () {}
});
