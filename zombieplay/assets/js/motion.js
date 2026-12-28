/* =====================================================================
   שכבת התנועה של האתר (העיצוב ב-assets/css/motion.css). מה שיש כאן:
   - כניסה מתוזמנת לכותרת הראשית, אחרי שמסך הטעינה (או המעבר) נעלם
   - רקע קולנועי בכותרת: הסרטונים האחרונים מתחלפים עם זום איטי
   - הטיה בעכבר של התמונה בכותרת ושל כרטיסים, עם ברק שעוקב אחרי העכבר
   - אלמנטים שנכנסים כשגוללים אליהם, אחד אחרי השני
   - תצוגה מקדימה של סרטון כשהעכבר עליו (3 תמונות מהסרטון, כמו ביוטיוב)
   - פס התקדמות הגלילה, תפריט שמתכהה וגלולה שזזה לאזור הפעיל
   - פס טקסט ירוק שזז, ומאיץ ומחליף כיוון לפי הגלילה
   אצל מי שביקש במכשיר פחות אנימציה: רק פס ההתקדמות והגלולה, בלי תנועה.
   ===================================================================== */
(function () {
  'use strict';

  var html = document.documentElement;
  var CFG = window.SITE_CONFIG || {};
  var YT = window.YT_DATA || { items: [] };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ─── פס התקדמות, תפריט אחרי גלילה וגלולה לאזור הפעיל ───────────────
  function setupNav() {
    var nav = $('#nav');
    if (!nav) return;
    var bar = document.createElement('div');
    bar.className = 'scroll-progress';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<i></i>';
    nav.appendChild(bar);
    var queued = false;
    function update() {
      queued = false;
      var max = document.documentElement.scrollHeight - innerHeight;
      bar.style.setProperty('--p', max > 0 ? Math.min(1, scrollY / max).toFixed(4) : 0);
      nav.classList.toggle('is-scrolled', scrollY > 12);
    }
    addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('resize', update);
    update();

    var links = $('#navLinks');
    if (!links) return;
    var pill = document.createElement('span');
    pill.className = 'nav__pill';
    pill.setAttribute('aria-hidden', 'true');
    links.classList.add('has-pill');
    links.appendChild(pill);
    function movePill() {
      var a = $('a.is-active', links);
      var on = !!(a && a.offsetWidth);
      // משנים את הגלולה רק כשצריך: גם שינוי בלי הבדל נחשב שינוי, והשומר למטה היה מופעל שוב ושוב
      if (pill.classList.contains('is-on') !== on) pill.classList.toggle('is-on', on);
      if (!on) return;
      pill.style.setProperty('--x', (a.offsetLeft - 12) + 'px');
      pill.style.setProperty('--w', (a.offsetWidth + 24) + 'px');
    }
    // רק שינויים בקישורים עצמם (לא בגלולה), אחרת כל עדכון שלה מפעיל אותו מחדש
    new MutationObserver(function (records) {
      if (records.some(function (r) { return r.target.tagName === 'A'; })) movePill();
    }).observe(links, { subtree: true, attributes: true, attributeFilter: ['class'] });
    addEventListener('resize', movePill);
    document.fonts && document.fonts.ready.then(movePill);
    movePill();
  }

  // ─── כניסת הכותרת הראשית ─────────────────────────────────────────────
  // ה-<head> מוסיף motion-intro (רק בטעינה רגילה, לא כשקופצים לאזור), וכאן מסמנים מה נכנס ומתי
  function setupIntro() {
    if (reduce || !html.classList.contains('motion-intro')) return;
    var mark = function (el, kind, ms) {
      if (!el) return;
      el.setAttribute('data-in', kind);
      el.style.setProperty('--in', String(ms));
    };
    mark($('.hero__copy .eyebrow'), 'up', 0);
    var d = 90;
    $$('.hero__word [data-bind]').forEach(function (span) {
      var text = span.textContent;
      span.textContent = '';
      Array.from(text).forEach(function (ch) {
        var s = document.createElement('span');
        s.textContent = ch;
        mark(s, 'letter', d);
        d += 42;
        span.appendChild(s);
      });
    });
    mark($('.hero__word2 > b'), 'letter', d);
    mark($('.hero__name'), 'line', 380);
    mark($('.hero__line1'), 'line', 470);
    mark($('.hero__line2'), 'line', 570);
    mark($('.hero__sub'), 'up', 700);
    mark($('.hero__ctas'), 'up', 790);
    mark($('.hero__stats'), 'up', 880);
    mark($('#heroScreen'), 'screen', 260);
    mark($('.hero__media .tape'), 'tape', 920);
    mark($('#heroSticker'), 'drop', 1000);
    mark($('#offlineSign'), 'swing', 1160);

    // מתחילים כשמסך הטעינה נעלם ואין מעבר שמכסה את המסך (ולא יותר מ-4.5 שניות)
    var t0 = Date.now();
    (function wait() {
      var loader = document.getElementById('loader');
      var loaderGone = !loader || loader.classList.contains('is-done') || getComputedStyle(loader).display === 'none';
      var covered = !!$('.pt.is-covering');
      if ((loaderGone && !covered) || Date.now() - t0 > 4500) html.classList.add('hero-go');
      else setTimeout(wait, 60);
    })();
  }

  // ─── רקע קולנועי: הסרטונים האחרונים מהערוץ ──────────────────────────
  function setupBackdrop() {
    var bg = $('.hero__bg');
    if (!bg) return;
    var vids = (YT.items || [])
      .filter(function (r) { return r[1] !== 'short' && !(r[1] === 'live' && r[4] < 180); })
      .sort(function (a, b) { return String(b[5]).localeCompare(String(a[5])); })
      .slice(0, 4);
    if (!vids.length) return;
    var box = document.createElement('div');
    box.className = 'hero__backdrop';
    box.setAttribute('aria-hidden', 'true');
    var imgs = vids.map(function (r) {
      var img = new Image();
      img.alt = '';
      img.decoding = 'async';
      img.onload = function () { if (img.naturalWidth <= 160) img.src = 'https://i.ytimg.com/vi/' + r[0] + '/hqdefault.jpg'; };
      img.src = 'https://i.ytimg.com/vi/' + r[0] + '/maxresdefault.jpg';
      box.appendChild(img);
      return img;
    });
    bg.insertBefore(box, bg.firstChild);
    var i = 0;
    var show = function () {
      imgs.forEach(function (img, k) {
        if (k !== i) { img.classList.remove('is-on'); return; }
        img.classList.remove('is-on');
        void img.offsetWidth;            // הזום מתחיל מחדש בכל החלפה
        img.classList.add('is-on');
      });
    };
    show();
    if (reduce || imgs.length < 2) return;
    var visible = true;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(bg);
    setInterval(function () {
      if (!visible || document.hidden) return;
      i = (i + 1) % imgs.length;
      show();
    }, 7000);
  }

  // ─── הטיה בעכבר: התמונה בכותרת ───────────────────────────────────────
  function setupHeroTilt() {
    if (reduce || !fine) return;
    var hero = $('.hero');
    var media = $('.hero__media');
    if (!hero || !media) return;
    var tx = 0, ty = 0, cx = 0, cy = 0, running = false;
    function step() {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      media.style.setProperty('--rx', cy.toFixed(2) + 'deg');
      media.style.setProperty('--ry', cx.toFixed(2) + 'deg');
      if (Math.abs(tx - cx) > 0.01 || Math.abs(ty - cy) > 0.01) requestAnimationFrame(step);
      else running = false;
    }
    function kick() { if (!running) { running = true; requestAnimationFrame(step); } }
    media.classList.add('is-tilt');
    hero.addEventListener('pointermove', function (e) {
      var r = media.getBoundingClientRect();
      var px = (e.clientX - (r.left + r.width / 2)) / innerWidth;
      var py = (e.clientY - (r.top + r.height / 2)) / innerHeight;
      tx = Math.max(-1, Math.min(1, px * 2)) * 6;
      ty = Math.max(-1, Math.min(1, -py * 2)) * 5;
      kick();
    });
    hero.addEventListener('pointerleave', function () { tx = 0; ty = 0; kick(); });
  }

  // ─── הטיה וברק על כרטיסים ────────────────────────────────────────────
  var TILT = '.play-card, .numbers__item, .sticker-card, .timeline__item > a, .link-row';
  function setupCardTilt() {
    if (reduce || !fine) return;
    var cur = null, queued = false, last = null;
    function release(el) {
      el.style.transition = 'transform .6s var(--ease-out)';
      el.style.transform = '';
      el.classList.remove('is-tilting');
    }
    function apply() {
      queued = false;
      var e = last;
      var el = e.target && e.target.closest ? e.target.closest(TILT) : null;
      if (cur && cur !== el) { release(cur); cur = null; }
      if (!el) return;
      cur = el;
      var r = el.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width;
      var py = (e.clientY - r.top) / r.height;
      var big = r.width > 420;            // כרטיסים רחבים זזים פחות
      el.classList.add('tilt', 'is-tilting');
      el.style.transition = 'transform .15s ease-out';
      el.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
      el.style.transform = 'perspective(900px) rotateX(' + ((0.5 - py) * (big ? 3 : 7)).toFixed(2) + 'deg) rotateY(' + ((px - 0.5) * (big ? 3 : 9)).toFixed(2) + 'deg) translateY(-4px)';
    }
    document.addEventListener('pointermove', function (e) { last = e; if (!queued) { queued = true; requestAnimationFrame(apply); } }, { passive: true });
    document.addEventListener('pointerleave', function () { if (cur) { release(cur); cur = null; } });
  }

  // ─── כניסה בגלילה ────────────────────────────────────────────────────
  var REVEAL = '.section-head, .about__copy > *, .about__art, .facts > *, .vtools, .videos__foot, .link-row, ' +
    '.community__head > *, .bento > .card, .numbers__item, .timeline__item, .play-card, .skin__copy > *, ' +
    '.skin__stage, .support__intro > *, .steps > li, .sticker-card';
  function setupReveal() {
    if (reduce || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      var shown = entries.filter(function (en) { return en.isIntersecting; }).map(function (en) { return en.target; });
      shown.sort(function (a, b) { return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1; });
      shown.forEach(function (el, k) {
        io.unobserve(el);
        el.style.setProperty('--rv', Math.min(k, 7) * 75 + 'ms');
        el.classList.add('is-in');
        // אחרי הכניסה מחזירים את האלמנט למצב רגיל (שההטיה ומעברי ה-hover יעבדו כמו קודם)
        setTimeout(function () { el.classList.remove('rv', 'is-in'); el.style.removeProperty('--rv'); }, 1400 + Math.min(k, 7) * 75);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    function scan() {
      $$(REVEAL).forEach(function (el) {
        if (el.dataset.rvSeen || el.closest('.hero, .marquee, .dgrave, .modal, .nav, [hidden]')) return;
        el.dataset.rvSeen = '1';
        // מה שכבר על המסך נשאר כמו שהוא (בלי הבהוב כשתוכן נבנה מחדש)
        if (el.getBoundingClientRect().top < innerHeight) return;
        el.classList.add('rv');
        io.observe(el);
      });
    }
    scan();
    var t = null;
    var main = $('#main') || document.body;
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(scan, 150); }).observe(main, { childList: true, subtree: true });
  }

  // ─── תצוגה מקדימה של סרטון (3 תמונות מתוך הסרטון, כמו ביוטיוב) ──────
  function setupPreview() {
    if (!fine) return;
    var pv = null;
    function stop() {
      if (!pv) return;
      clearTimeout(pv.timer);
      clearInterval(pv.tick);
      if (pv.box) pv.box.remove();
      pv = null;
    }
    document.addEventListener('pointerover', function (e) {
      var card = e.target && e.target.closest ? e.target.closest('.clip[data-yt]') : null;
      if (pv && pv.card === card) return;
      stop();
      if (!card || card.classList.contains('clip--short')) return;
      var thumb = $('.clip__thumb', card);
      if (!thumb) return;
      var id = card.dataset.yt;
      pv = { card: card };
      card.addEventListener('pointerleave', stop, { once: true });
      pv.timer = setTimeout(function () {
        if (!pv || pv.card !== card) return;
        var frames = ['hq1', 'hq2', 'hq3'].map(function (f) {
          var img = new Image();
          img.alt = '';
          img.src = 'https://i.ytimg.com/vi/' + id + '/' + f + '.jpg';
          return img;
        });
        var box = document.createElement('div');
        box.className = 'clip__preview';
        box.setAttribute('aria-hidden', 'true');
        frames.forEach(function (img) { box.appendChild(img); });
        if (!reduce) box.appendChild(document.createElement('i'));
        thumb.appendChild(box);
        pv.box = box;
        var k = 0;
        frames[0].classList.add('is-on');
        if (reduce) return;
        pv.tick = setInterval(function () {
          frames[k].classList.remove('is-on');
          k = (k + 1) % frames.length;
          frames[k].classList.add('is-on');
        }, 900);
      }, 260);
    });
  }

  // ─── פס טקסט שזז ─────────────────────────────────────────────────────
  var STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1.5l2.6 7.2 7.6.3-6 4.7 2.1 7.3L12 16.8 5.7 21l2.1-7.3-6-4.7 7.6-.3z"/></svg>';
  function setupBand() {
    var hero = $('.hero');
    var words = (Array.isArray(CFG.band) && CFG.band.length) ? CFG.band : [CFG.name || 'ZombiePlay'];
    if (!hero) return;
    var band = document.createElement('div');
    band.className = 'band';
    band.setAttribute('aria-hidden', 'true');
    var track = document.createElement('div');
    track.className = 'band__track';
    track.style.direction = 'ltr';
    band.appendChild(track);
    // עטיפה שחותכת את הקצוות של הפס המוטה, כדי שבאייפון הדף לא יזוז הצידה
    var wrap = document.createElement('div');
    wrap.className = 'band-wrap';
    wrap.appendChild(band);
    hero.parentNode.insertBefore(wrap, hero.nextSibling);

    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var set = words.map(function (w) { return '<span class="band__item" dir="rtl">' + esc(w) + STAR + '</span>'; }).join('');
    track.innerHTML = set;
    // ממלאים מספיק כדי שהלולאה תהיה רציפה גם במסך רחב
    var setW = Math.max(track.scrollWidth, 300);
    var reps = Math.min(10, Math.max(2, Math.ceil((innerWidth * 2) / setW) + 1));
    track.innerHTML = new Array(reps + 1).join(set);
    if (reduce) return;

    var off = 0, dir = 1, boost = 0, lastY = scrollY, visible = false, running = false;
    addEventListener('scroll', function () {
      var dy = scrollY - lastY;
      lastY = scrollY;
      if (dy) dir = dy > 0 ? 1 : -1;
      boost = Math.min(18, boost + Math.abs(dy) * 0.12);
    }, { passive: true });
    function frame() {
      if (!visible) { running = false; return; }
      boost *= 0.92;
      off += dir * (0.55 + boost);
      off = ((off % setW) + setW) % setW;
      track.style.transform = 'translate3d(' + (-off).toFixed(1) + 'px,0,0)';
      requestAnimationFrame(frame);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible && !running) { running = true; requestAnimationFrame(frame); }
      }).observe(band);
    }
    addEventListener('resize', function () { setW = (track.scrollWidth / reps) || setW; });
  }

  setupNav();
  setupIntro();
  setupBackdrop();
  setupBand();
  setupHeroTilt();
  setupCardTilt();
  setupReveal();
  setupPreview();
})();
