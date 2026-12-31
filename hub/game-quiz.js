/* Quiz — Arabic general knowledge */
PlayBox.register({
  id: 'quiz',
  title: 'أسئلة',
  line: '١٠ أسئلة من بنك عربي عام',
  unit: 'نقطة',
  icon: '❓',
  art: '<svg viewBox="0 0 160 100" aria-hidden="true">' +
    '<rect width="160" height="100" fill="#1E1636"/>' +
    '<circle cx="80" cy="46" r="26" fill="#2A1D42" stroke="#7357E8" stroke-width="2.5"/>' +
    '<text x="80" y="58" font-size="30" font-weight="700" text-anchor="middle" fill="#FFB547" font-family="sans-serif">?</text>' +
    '<rect x="40" y="78" width="34" height="7" rx="3.5" fill="#29D6B0" opacity=".8"/>' +
    '<rect x="80" y="78" width="22" height="7" rx="3.5" fill="#7357E8" opacity=".8"/>' +
    '<rect x="108" y="78" width="14" height="7" rx="3.5" fill="#A79FC7" opacity=".5"/>' +
    '</svg>',

  mount: function (root, api) {
    var RAW = (window.PB_QUIZ1 || []).concat(window.PB_QUIZ2 || [], window.PB_QUIZ3 || [], window.PB_QUIZ || []);
    var BANK = RAW.length ? RAW.map(function (r) { return { q: r[0], a: r.slice(1), c: 0 }; }) : [
      { q: 'عاصمة مصر؟', a: ['القاهرة', 'الإسكندرية', 'أسوان', 'طنطا'], c: 0 },
      { q: 'أطول نهر في العالم؟', a: ['النيل', 'الأمازون', 'المسيسيبي', 'اليانغتسي'], c: 0 },
      { q: 'عدد أيام السنة الميلادية؟', a: ['365', '360', '354', '370'], c: 0 },
      { q: 'الكوكب المعروف بالكوكب الأحمر؟', a: ['المريخ', 'الزهرة', 'عطارد', 'المشتري'], c: 0 },
      { q: 'أكبر محيط في العالم؟', a: ['الهادي', 'الأطلسي', 'الهندي', 'المتجمد الشمالي'], c: 0 },
      { q: 'عدد قارات العالم؟', a: ['7', '5', '6', '8'], c: 0 },
      { q: 'عملة مصر؟', a: ['الجنيه', 'الريال', 'الدرهم', 'الدينار'], c: 0 },
      { q: 'عدد لاعبي فريق كرة القدم في الملعب؟', a: ['11', '10', '12', '9'], c: 0 },
      { q: 'أعلى جبل في العالم؟', a: ['إيفرست', 'كليمنجارو', 'كيه تو', 'مونت بلان'], c: 0 },
      { q: 'عدد أشهر السنة؟', a: ['12', '10', '11', '13'], c: 0 },
      { q: 'الغاز اللي بنتنفسه؟', a: ['الأكسجين', 'النيتروجين', 'الهيدروجين', 'ثاني أكسيد الكربون'], c: 0 },
      { q: 'أكبر صحراء حارة في العالم؟', a: ['الصحراء الكبرى', 'الربع الخالي', 'غوبي', 'كالاهاري'], c: 0 },
      { q: 'عاصمة السعودية؟', a: ['الرياض', 'جدة', 'مكة', 'الدمام'], c: 0 },
      { q: 'عدد حروف الأبجدية العربية؟', a: ['28', '26', '30', '29'], c: 0 },
      { q: 'في أي قارة تقع مصر؟', a: ['أفريقيا', 'آسيا', 'أوروبا', 'أستراليا'], c: 0 },
      { q: 'الهرم الأكبر موجود في؟', a: ['الجيزة', 'الأقصر', 'أسوان', 'الإسكندرية'], c: 0 },
      { q: 'كم دقيقة في الساعة؟', a: ['60', '30', '100', '90'], c: 0 },
      { q: 'البحر اللي على شمال مصر؟', a: ['المتوسط', 'الأحمر', 'العرب', 'الميت'], c: 0 },
      { q: '«ألف ليلة وليلة» أصلها؟', a: ['تراث شعبي', 'نجيب محفوظ', 'طه حسين', 'توفيق الحكيم'], c: 0 },
      { q: 'الكوكب الأقرب للشمس؟', a: ['عطارد', 'الزهرة', 'الأرض', 'المريخ'], c: 0 },
      { q: 'كم ساعة في اليوم؟', a: ['24', '12', '48', '36'], c: 0 },
      { q: 'أكبر دولة عربية من حيث المساحة؟', a: ['الجزائر', 'السعودية', 'السودان', 'ليبيا'], c: 0 },
      { q: 'فيلم كرتون عن أسد صغير بيبقى ملك؟', a: ['الأسد الملك', 'علاء الدين', 'مولان', 'فروزن'], c: 0 },
      { q: 'عدد أضلاع المثلث؟', a: ['3', '4', '5', '6'], c: 0 },
      { q: 'أكبر مدينة في مصر من حيث السكان؟', a: ['القاهرة', 'الإسكندرية', 'الجيزة', 'المنصورة'], c: 0 },
      { q: 'رياضة بتستخدم مضرب وكرة صفرا؟', a: ['التنس', 'الجولف', 'الكريكيت', 'الهوكي'], c: 0 },
      { q: 'كم يوم في الأسبوع؟', a: ['7', '5', '6', '8'], c: 0 },
      { q: 'النباتات بتاخد أنهي غاز من الهوا؟', a: ['ثاني أكسيد الكربون', 'الأكسجين', 'النيتروجين', 'الهيليوم'], c: 0 },
      { q: 'عاصمة فرنسا؟', a: ['باريس', 'لندن', 'روما', 'برلين'], c: 0 },
      { q: 'الماء لما يتجمد بيبقى؟', a: ['تلج', 'بخار', 'ملح', 'رمل'], c: 0 },
      { q: 'أكبر حيوان في العالم؟', a: ['الحوت الأزرق', 'الفيل', 'الزرافة', 'القرش'], c: 0 },
      { q: 'عدد لاعبي فريق الكرة الطائرة في الملعب؟', a: ['6', '5', '7', '11'], c: 0 },
      { q: 'الشهر اللي فيه 28 أو 29 يوم؟', a: ['فبراير', 'يناير', 'مارس', 'أبريل'], c: 0 },
      { q: 'أنهي دولة مشهورة بالأهرامات؟', a: ['مصر', 'المكسيك', 'اليونان', 'العراق'], c: 0 },
      { q: 'عدد أرجل النحلة؟', a: ['6', '4', '8', '10'], c: 0 },
      { q: 'أنهي كوكب مشهور بحلقاته؟', a: ['زحل', 'المريخ', 'الزهرة', 'عطارد'], c: 0 },
      { q: 'عملة السعودية؟', a: ['الريال', 'الجنيه', 'الدرهم', 'الدينار'], c: 0 },
      { q: 'البحر اللي بيفصل مصر عن السعودية؟', a: ['الأحمر', 'المتوسط', 'الأسود', 'قزوين'], c: 0 },
      { q: 'عدد ألوان قوس قزح؟', a: ['7', '5', '6', '8'], c: 0 },
      { q: 'أنهي لاعب مصري مشهور عالميًا في كرة القدم؟', a: ['محمد صلاح', 'رونالدو', 'ميسي', 'نيمار'], c: 0 },
      { q: 'أنهي فصل بيجي بعد الصيف؟', a: ['الخريف', 'الشتاء', 'الربيع', 'الصيف'], c: 0 },
      { q: 'أكبر قارة في العالم؟', a: ['آسيا', 'أفريقيا', 'أوروبا', 'أمريكا الشمالية'], c: 0 },
      { q: 'عدد عظام جسم الإنسان البالغ؟', a: ['206', '180', '300', '150'], c: 0 },
      { q: 'أسرع حيوان على الأرض؟', a: ['الفهد', 'الأسد', 'الحصان', 'الغزال'], c: 0 },
      { q: 'برج إيفل موجود في؟', a: ['باريس', 'لندن', 'نيويورك', 'مدريد'], c: 0 },
      { q: 'كم مللي في اللتر؟', a: ['1000', '100', '500', '10'], c: 0 },
      { q: 'لما تخلط أزرق وأصفر بيطلع؟', a: ['أخضر', 'برتقالي', 'بنفسجي', 'بني'], c: 0 },
      { q: 'كم يوم في شهر يناير؟', a: ['31', '30', '28', '29'], c: 0 },
      { q: 'أطول مبنى في العالم؟', a: ['برج خليفة', 'أبراج الكويت', 'إيفرست', 'بترونا'], c: 0 },
      { q: 'مين مخترع المصباح الكهربائي؟', a: ['توماس إديسون', 'نيوتن', 'أينشتاين', 'جراهام بيل'], c: 0 },
      { q: 'أنهي نادي مصري لقبه «القلعة الحمراء»؟', a: ['الأهلي', 'الزمالك', 'الإسماعيلي', 'المصري'], c: 0 },
      { q: 'أنهي فيتامين بناخده من الشمس؟', a: ['فيتامين د', 'فيتامين سي', 'فيتامين أ', 'فيتامين ب'], c: 0 }
    ];

    var ROUNDS = 10;
    var qs = [], idx = 0, correct = 0, locked = false;

    root.innerHTML =
      '<div class="ghud">' +
        '<div class="stat hi"><small>صح</small><b id="qzScore">0</b></div>' +
        '<div class="stat"><small>السؤال</small><b id="qzIdx">1 / 10</b></div>' +
        '<div class="stat"><small>أفضل</small><b id="qzBest">—</b></div>' +
      '</div>' +
      '<div class="garea">' +
        '<div class="qcard"><div class="qn" id="qzNum">سؤال ١</div><div class="q" id="qzQ">…</div></div>' +
        '<div class="opts" id="qzOpts"></div>' +
      '</div>';

    var qEl = root.querySelector('#qzQ');
    var numEl = root.querySelector('#qzNum');
    var optsEl = root.querySelector('#qzOpts');
    var scoreEl = root.querySelector('#qzScore');
    var idxEl = root.querySelector('#qzIdx');
    var bestEl = root.querySelector('#qzBest');
    bestEl.textContent = api.best() === null ? '—' : api.best();

    function shuffle(arr) {
      var a = arr.slice();
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    }

    var SEEN_KEY = 'playbox.seen.quiz.v1';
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
      var pool = BANK.filter(function (it) { return !have[it.q]; });
      if (pool.length < ROUNDS) { seen = []; pool = BANK.slice(); }   // دورة جديدة بعد ما البنك كله يتلعب
      var chosen = shuffle(pool).slice(0, ROUNDS);
      var next = seen.concat(chosen.map(function (it) { return it.q; }));
      seenSave(next.length >= BANK.length ? [] : next);
      return chosen;
    }

    function pick() {
      qs = pickRound().map(function (item) {
        var opts = item.a.map(function (text, i) { return { text: text, ok: i === item.c }; });
        return { q: item.q, opts: shuffle(opts) };
      });
      idx = 0; correct = 0;
      scoreEl.textContent = '0';
      show();
    }

    function show() {
      locked = false;
      var item = qs[idx];
      numEl.textContent = 'سؤال ' + (idx + 1);
      idxEl.textContent = (idx + 1) + ' / ' + ROUNDS;
      qEl.textContent = item.q;
      optsEl.innerHTML = '';
      item.opts.forEach(function (o) {
        var b = document.createElement('button');
        b.className = 'opt';
        b.textContent = o.text;
        b.addEventListener('click', function () { answer(b, o); });
        optsEl.appendChild(b);
      });
    }

    function answer(btn, o) {
      if (locked) return;
      locked = true;
      Array.prototype.forEach.call(optsEl.children, function (c) { c.disabled = true; });
      if (o.ok) {
        btn.classList.add('ok');
        correct++;
        scoreEl.textContent = correct;
        api.vibrate(10);
      } else {
        btn.classList.add('bad');
        Array.prototype.forEach.call(optsEl.children, function (c, i) {
          if (qs[idx].opts[i].ok) c.classList.add('ok');
        });
        api.vibrate(30);
      }
      setTimeout(function () {
        idx++;
        if (idx >= ROUNDS) {
          api.end(correct, { win: correct >= Math.ceil(ROUNDS * 0.6), label: 'إجابات صح', note: 'من ' + ROUNDS + ' أسئلة.' });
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
