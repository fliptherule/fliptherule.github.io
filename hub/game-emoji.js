/* Guess the emoji */
PlayBox.register({
  id: 'emoji',
  title: 'خمّن الإيموجي',
  line: 'شوف الإيموجي واختار الكلمة',
  unit: 'نقطة',
  icon: '😀',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<circle cx="62" cy="48" r="22" fill="#FFB547"/>' +
    '<circle cx="55" cy="43" r="3.4" fill="#2A1D10"/><circle cx="69" cy="43" r="3.4" fill="#2A1D10"/>' +
    '<path d="M53 55q9 8 18 0" stroke="#2A1D10" stroke-width="3" fill="none" stroke-linecap="round"/>' +
    '<circle cx="104" cy="48" r="18" fill="#7357E8"/>' +
    '<text x="104" y="56" font-size="18" text-anchor="middle" fill="#fff" font-family="sans-serif">?</text>' +
    '</svg>',

  mount: function (root, api) {
    var BANK = [
      { e: '🦁👑', a: 'الأسد الملك' },
      { e: '🐝🍯', a: 'عسل' },
      { e: '🌻', a: 'عباد الشمس' },
      { e: '🌵', a: 'صبار' },
      { e: '🐧', a: 'بطريق' },
      { e: '🦋', a: 'فراشة' },
      { e: '⛄', a: 'رجل تلج' },
      { e: '🎸', a: 'جيتار' },
      { e: '🥁', a: 'طبلة' },
      { e: '🎻', a: 'كمان' },
      { e: '🚑', a: 'عربية إسعاف' },
      { e: '🚒', a: 'عربية مطافي' },
      { e: '✈️', a: 'طيارة' },
      { e: '🚀', a: 'صاروخ' },
      { e: '⌚', a: 'ساعة' },
      { e: '🔑', a: 'مفتاح' },
      { e: '🕯️', a: 'شمعة' },
      { e: '☂️', a: 'شمسية' },
      { e: '🧊', a: 'تلج' },
      { e: '🐢', a: 'سلحفاة' },
      { e: '🦂', a: 'عقرب' },
      { e: '🐙', a: 'أخطبوط' },
      { e: '🍇', a: 'عنب' },
      { e: '🌽', a: 'ذرة' },
      { e: '🥑', a: 'أفوكادو' },
      { e: '🍍', a: 'أناناس' },
      { e: '🧲', a: 'مغناطيس' },
      { e: '🎈', a: 'بالون' },
      { e: '🏰', a: 'قلعة' },
      { e: '🗼', a: 'برج' },
      { e: '🦒', a: 'زرافة' },
      { e: '🐘', a: 'فيل' },
      { e: '🍉', a: 'بطيخ' },
      { e: '🥕', a: 'جزر' },
      { e: '🕷️👨', a: 'سبايدرمان' },
      { e: '🦇👨', a: 'باتمان' },
      { e: '🚢🧊', a: 'تايتانيك' },
      { e: '❄️👸', a: 'فروزن' }
    ];

    var ROUNDS = 10;
    var items = [], idx = 0, correct = 0, locked = false;

    root.innerHTML =
      '<div class="ghud">' +
        '<div class="stat hi"><small>صح</small><b id="emScore">0</b></div>' +
        '<div class="stat"><small>الجولة</small><b id="emIdx">1 / 10</b></div>' +
        '<div class="stat"><small>أفضل</small><b id="emBest">—</b></div>' +
      '</div>' +
      '<div class="garea">' +
        '<div class="qcard"><div class="qn" id="emNum">إيموجي ١</div><div class="emoji" id="emE">😀</div></div>' +
        '<div class="opts" id="emOpts"></div>' +
      '</div>';

    var eEl = root.querySelector('#emE');
    var numEl = root.querySelector('#emNum');
    var optsEl = root.querySelector('#emOpts');
    var scoreEl = root.querySelector('#emScore');
    var idxEl = root.querySelector('#emIdx');
    var bestEl = root.querySelector('#emBest');
    bestEl.textContent = api.best() === null ? '—' : api.best();

    function shuffle(a) {
      var b = a.slice();
      for (var i = b.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = b[i]; b[i] = b[j]; b[j] = t;
      }
      return b;
    }

    var SEEN_KEY = 'playbox.seen.emoji.v1';
    function seenLoad() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]') || []; } catch (e) { return []; } }
    function seenSave(a) { try { localStorage.setItem(SEEN_KEY, JSON.stringify(a)); } catch (e) {} }
    function mulberry32(a) {
      return function () {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        var t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }
    function pickRound() {
      var ch = window.PB_CHALLENGE;
      if (ch && ch.seed) {                       // تحدي بلينك: نفس الأسئلة للطرفين بالبذرة
        var rnd = mulberry32(ch.seed >>> 0);
        var idx = BANK.map(function (_, i) { return i; });
        for (var i = idx.length - 1; i > 0; i--) {
          var j = Math.floor(rnd() * (i + 1));
          var t2 = idx[i]; idx[i] = idx[j]; idx[j] = t2;
        }
        return idx.slice(0, Math.min(ch.n || ROUNDS, BANK.length)).map(function (i) { return BANK[i]; });
      }
      var seen = seenLoad();
      var have = {};
      seen.forEach(function (k) { have[k] = 1; });
      var pool = BANK.filter(function (it) { return !have[it.e]; });
      if (pool.length < ROUNDS) { seen = []; pool = BANK.slice(); }
      var chosen = shuffle(pool).slice(0, ROUNDS);
      var next = seen.concat(chosen.map(function (it) { return it.e; }));
      seenSave(next.length >= BANK.length ? [] : next);
      return chosen;
    }

    function pick() {
      items = pickRound().map(function (item) {
        var others = shuffle(BANK.filter(function (x) { return x.a !== item.a; })).slice(0, 3)
          .map(function (x) { return x.a; });
        var opts = shuffle([item.a].concat(others));
        return { e: item.e, a: item.a, opts: opts };
      });
      idx = 0; correct = 0;
      scoreEl.textContent = '0';
      show();
    }

    function show() {
      locked = false;
      var it = items[idx];
      numEl.textContent = 'إيموجي ' + (idx + 1);
      idxEl.textContent = (idx + 1) + ' / ' + ROUNDS;
      eEl.textContent = it.e;
      optsEl.innerHTML = '';
      it.opts.forEach(function (text) {
        var b = document.createElement('button');
        b.className = 'opt';
        b.textContent = text;
        b.addEventListener('click', function () { answer(b, text, it); });
        optsEl.appendChild(b);
      });
    }

    function answer(btn, text, it) {
      if (locked) return;
      locked = true;
      Array.prototype.forEach.call(optsEl.children, function (c) { c.disabled = true; });
      if (text === it.a) {
        btn.classList.add('ok');
        correct++;
        scoreEl.textContent = correct;
        api.vibrate(10);
      } else {
        btn.classList.add('bad');
        Array.prototype.forEach.call(optsEl.children, function (c) {
          if (c.textContent === it.a) c.classList.add('ok');
        });
        api.vibrate(30);
      }
      setTimeout(function () {
        idx++;
        if (idx >= ROUNDS) {
          api.end(correct, { win: correct >= Math.ceil(ROUNDS * 0.6), label: 'إجابات صح', note: 'من ' + ROUNDS + ' إيموجي.' });
        } else {
          show();
        }
      }, 900);
    }

    this.unmount = function () {};
    pick();
  },

  unmount: function () {}
});
