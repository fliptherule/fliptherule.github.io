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

    root.innerHTML =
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

    function reset() {
      clearInterval(timer);
      deck = SYMS.concat(SYMS);
      for (var i = deck.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = deck[i]; deck[i] = deck[j]; deck[j] = t;
      }
      open = []; matched = 0; moves = 0; started = false; locked = false;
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

    this.unmount = function () { clearInterval(timer); };
    reset();
  },

  unmount: function () {}
});
