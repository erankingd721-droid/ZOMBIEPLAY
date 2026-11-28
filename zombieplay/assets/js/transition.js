/* =====================================================================
   מעבר בין עמודים. נטען ב-<head> של כל עמוד (אחרי transition.css, בלי defer).
   לחיצה על קישור לעמוד אחר באתר: פס ירוק ופס כהה עם הלוגו ושם העמוד
   מכסים את המסך מימין לשמאל, ורק אז עוברים. בעמוד החדש המסך מתחיל מכוסה
   והפסים ממשיכים שמאלה ונפתחים. חזרה לדף הבית: הכיוון הפוך.
   לא נוגע בקישורים לאתרים אחרים, בקישורים שנפתחים בלשונית חדשה, בהורדות,
   בקפיצות בתוך אותו עמוד, ולא פועל אצל מי שביקש במכשיר פחות אנימציה.
   ===================================================================== */
(function () {
  'use strict';

  var html = document.documentElement;
  var KEY = 'zp_page_transition';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !Element.prototype.animate) return;

  // שמות העמודים, למה שכתוב על המסך בזמן המעבר
  var NAMES = {
    'index.html': 'דף הבית',
    'wheel.html': 'גלגל הזומבי',
    'games.html': 'משחקי צ׳אט',
    'game.html': 'פארק הזומבים',
    'draw.html': 'לצייר',
    'mod.html': 'אזור מודים',
  };
  var base = location.pathname.replace(/[^/]*$/, '');   // התיקייה של האתר
  var pageOf = function (pathname) { return pathname.slice(base.length) || 'index.html'; };

  var EDGE = 48;                 // רוחב הקרע בצדי הפס, כמו ב-transition.css
  var IN = 'cubic-bezier(.76,0,.24,1)';
  var OUT = 'cubic-bezier(.65,0,.35,1)';

  // קצוות קרועים, כמו הקרעים בין האזורים באתר (אותו ציור בכל טעינה)
  function torn(seed) {
    var a = seed;
    var rnd = function () { a = (a * 16807) % 2147483647; return (a - 1) / 2147483646; };
    var n = 16, left = [], right = [];
    for (var i = 0; i <= n; i++) {
      var y = (i / n * 100).toFixed(2) + '%';
      left.push(Math.round(6 + rnd() * (EDGE - 10)) + 'px ' + y);
      right.unshift('calc(100% - ' + Math.round(6 + rnd() * (EDGE - 10)) + 'px) ' + y);
    }
    return 'polygon(' + left.concat(right).join(', ') + ')';
  }

  function build(label) {
    var ov = document.createElement('div');
    ov.className = 'pt is-covering';
    ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML =
      '<div class="pt__slab pt__slab--green"></div>' +
      '<div class="pt__slab pt__slab--ink"><div class="pt__mark">' +
        '<div class="pt__ring"><img src="assets/img/favicon-192.png" alt="" width="104" height="104"></div>' +
        '<div class="pt__word">ZOMBIE<b>PLAY</b></div>' +
        '<div class="pt__to"></div>' +
      '</div></div>';
    ov.querySelector('.pt__to').textContent = label || '';
    ov.children[0].style.clipPath = torn(7);
    ov.children[1].style.clipPath = torn(19);
    return ov;
  }

  // fwd: נכנס מימין ויוצא שמאלה (כיוון הקריאה בעברית). back: הפוך.
  var OFF = { fwd: ['translateX(100%)', 'translateX(-100%)'], back: ['translateX(-100%)', 'translateX(100%)'] };
  var COVER = 'translateX(0)';

  // quick: מעבר בין אזורים באותו עמוד, קצת יותר מהיר ממעבר בין עמודים
  function cover(ov, dir, quick) {
    var from = OFF[dir][0];
    var ms = quick ? 340 : 420;
    ov.children[0].animate([{ transform: from }, { transform: COVER }], { duration: ms, easing: IN, fill: 'both' });
    return ov.children[1].animate([{ transform: from }, { transform: COVER }], { duration: ms, delay: quick ? 70 : 90, easing: IN, fill: 'both' }).finished;
  }

  function reveal(ov, dir, quick) {
    var to = OFF[dir][1];
    var ms = quick ? 380 : 460;
    ov.classList.remove('is-covering');
    ov.children[1].animate([{ transform: COVER }, { transform: to }], { duration: ms, easing: OUT, fill: 'both' });
    return ov.children[0].animate([{ transform: COVER }, { transform: to }], { duration: ms, delay: quick ? 60 : 80, easing: OUT, fill: 'both' }).finished
      .then(function () { ov.remove(); html.classList.remove('pt-arrive'); });
  }

  function save(v) { try { if (v) sessionStorage.setItem(KEY, JSON.stringify(v)); else sessionStorage.removeItem(KEY); } catch (e) { /* בלי אחסון: רק בלי חלק הפתיחה */ } }
  function load() { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }

  // ─── הגעה לעמוד במעבר: המסך מתחיל מכוסה ונפתח כשהעמוד מוכן ───────────
  var came = load();
  save(null);
  if (came && Date.now() - came.t < 5000 && OFF[came.dir]) {
    html.classList.add('pt-arrive');
    var arriving = build(NAMES[pageOf(location.pathname)]);
    html.appendChild(arriving);     // עוד לפני שיש <body>, כדי שהעמוד לא יבהב
    var t0 = Date.now();
    var opened = false;
    var open = function () {
      if (opened) return;
      opened = true;
      setTimeout(function () { reveal(arriving, came.dir); }, Math.max(0, 180 - (Date.now() - t0)));
    };
    if (document.readyState === 'complete') open();
    else addEventListener('load', open, { once: true });
    setTimeout(open, 1200);         // לא מחכים יותר מדי לתמונות איטיות
  }

  // ─── יציאה מהעמוד ─────────────────────────────────────────────────────
  var leaving = null;

  function target(a) {
    if (!a || !a.href || a.hasAttribute('download') || a.closest('[data-no-transition]')) return null;
    if (a.target && a.target !== '_self') return null;
    var url;
    try { url = new URL(a.href, location.href); } catch (e) { return null; }
    if (url.origin !== location.origin || url.pathname.indexOf(base) !== 0) return null;
    if (!/(\.html?|\/)$/.test(url.pathname)) return null;                       // רק עמודים, לא קבצים
    if (pageOf(url.pathname) === pageOf(location.pathname) && url.search === location.search) return null; // אותו עמוד
    return url;
  }

  // ─── קפיצה לאזור באותו עמוד (עליי, סרטונים, לינקים...) ───────────────
  var SECTIONS = { top: 'למעלה', about: 'עליי', videos: 'סרטונים', links: 'לינקים', community: 'הקהילה',
    stickers: 'סטיקרים', play: 'משחקים', story: 'הדרך של הזומבי', skin: 'הסקין', trailer: 'טריילר' };

  // קישור כמו #about לאזור שקיים בעמוד. לא "דלג לתוכן" (נגישות) ולא קישורי # ריקים
  function section(a) {
    if (!a || a.classList.contains('skip') || a.hasAttribute('download') || a.closest('[data-no-transition]')) return null;
    if (a.target && a.target !== '_self') return null;
    var raw = a.getAttribute('href') || '';
    if (raw.charAt(0) !== '#' || raw.length < 2) return null;
    var id;
    try { id = decodeURIComponent(raw.slice(1)); } catch (e) { return null; }
    return /^[\w-]+$/.test(id) ? document.getElementById(id) : null;
  }

  function sectionName(el) {
    var nav = document.querySelector('#navLinks a[href="#' + el.id + '"]');
    return (nav && nav.textContent.trim()) || SECTIONS[el.id] || '';
  }

  function jump(el) {
    var dir = el.getBoundingClientRect().top >= 0 ? 'fwd' : 'back';   // למטה: ימינה-שמאלה. למעלה: הפוך
    var ov = build(sectionName(el));
    leaving = ov;
    document.body.appendChild(ov);
    cover(ov, dir, true).then(function () {
      var was = html.style.scrollBehavior;
      html.style.scrollBehavior = 'auto';                               // קופצים מיד, מאחורי המסך
      el.scrollIntoView({ block: 'start' });
      html.style.scrollBehavior = was;
      if (location.hash !== '#' + el.id) history.pushState(null, '', '#' + el.id);
      setTimeout(function () {
        reveal(ov, dir, true).then(function () { if (leaving === ov) leaving = null; });
      }, 90);
    });
  }

  // על window: רץ אחרי מי שכבר טיפל בלחיצה (למשל נגן הסרטונים) ומכבד אותו
  addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || leaving) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    var sec = section(a);
    if (sec) { e.preventDefault(); jump(sec); return; }
    var url = target(a);
    if (!url) return;
    e.preventDefault();
    var name = pageOf(url.pathname);
    var dir = name === 'index.html' ? 'back' : 'fwd';
    leaving = build(NAMES[name]);
    document.body.appendChild(leaving);
    cover(leaving, dir).then(function () {
      save({ t: Date.now(), dir: dir });
      location.assign(url.href);
      // אם המעבר לא קרה (נחסם, בוטל), פותחים את המסך שוב
      setTimeout(function () {
        if (!leaving || document.hidden) return;
        save(null);
        var ov = leaving;
        leaving = null;
        reveal(ov, dir === 'fwd' ? 'back' : 'fwd');
      }, 4000);
    });
  });

  // חזרה עם כפתור "אחורה" לעמוד ששמור בזיכרון של הדפדפן: המסך עוד מכוסה, פותחים אותו
  addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    save(null);
    var ov = leaving || document.querySelector('.pt');
    leaving = null;
    if (ov) reveal(ov, 'back');
  });

  // טוענים מראש את העמוד שהעכבר עליו, כדי שהמעבר יהיה מהיר
  var fetched = {};
  function prefetch(e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    var url = target(a);
    if (!url || fetched[url.pathname]) return;
    fetched[url.pathname] = true;
    var l = document.createElement('link');
    l.rel = 'prefetch';
    l.href = url.pathname;
    document.head.appendChild(l);
  }
  addEventListener('pointerover', prefetch, { passive: true });
  addEventListener('touchstart', prefetch, { passive: true });
  addEventListener('focusin', prefetch);
})();
