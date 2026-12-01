/* Centurion Roofing preview: name/chimney depth intro, scroll-scrubbed roof journey, pinned project strip, quote form. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduced = root.classList.contains('rm');
  var mqMobile = window.matchMedia('(max-width: 860px)');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  if (!hasGsap) { reduced = true; root.classList.add('rm'); }
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------- frames ---------- */
  var manifest = { sets: { desktop: { count: 122, path: 'assets/frames/desktop/f_', pad: 3, ext: '.webp' }, mobile: { count: 122, path: 'assets/frames/mobile/f_', pad: 3, ext: '.webp' } }, chapters: [0, .3636, .5041, .6446, .8017] };
  function setName() { return mqMobile.matches ? 'mobile' : 'desktop'; }
  function frameUrl(set, i) { var s = manifest.sets[set], n = String(i + 1); while (n.length < s.pad) n = '0' + n; return s.path + n + s.ext; }
  function loadManifest() {
    return fetch('assets/frames/manifest.json').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) { if (m && m.sets) { manifest.sets = m.sets; if (m.chapters) manifest.chapters = m.chapters; } }).catch(function () {});
  }
  function paintStatic() {
    var set = setName();
    $$('.chap').forEach(function (c) { var f = Math.min(manifest.sets[set].count - 1, +c.getAttribute('data-frame') || 0); c.style.backgroundImage = 'url("' + frameUrl(set, f) + '")'; });
  }

  var seq = { canvas: $('#seq'), ctx: null, set: null, count: 0, imgs: [], loaded: [], n: 0, target: 0, cur: 0, drawn: -1, w: 0, h: 0, token: 0 };
  function sizeCanvas() {
    var c = seq.canvas, dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (w !== seq.w || h !== seq.h) { seq.w = c.width = w; seq.h = c.height = h; seq.drawn = -1; }
  }
  function nearest(i) { if (seq.loaded[i]) return i; for (var d = 1; d < seq.count; d++) { if (i - d >= 0 && seq.loaded[i - d]) return i - d; if (i + d < seq.count && seq.loaded[i + d]) return i + d; } return -1; }
  function draw(force) {
    var j = nearest(clamp(Math.round(seq.cur), 0, seq.count - 1));
    if (j < 0 || (!force && j === seq.drawn)) return;
    var img = seq.imgs[j], s = Math.max(seq.w / img.naturalWidth, seq.h / img.naturalHeight);
    var dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    seq.ctx.drawImage(img, (seq.w - dw) / 2, (seq.h - dh) / 2, dw, dh);
    seq.drawn = j;
  }
  function order(n) { var o = [], seen = new Uint8Array(n); [16, 8, 4, 2, 1].forEach(function (st) { for (var i = 0; i < n; i += st) if (!seen[i]) { seen[i] = 1; o.push(i); } }); return o; }
  function startSeq() {
    var set = setName(); if (seq.set === set) return;
    seq.set = set; var token = ++seq.token;
    seq.count = manifest.sets[set].count; seq.imgs = new Array(seq.count); seq.loaded = new Array(seq.count); seq.n = 0; seq.drawn = -1;
    var bar = $('.loader i'), loader = $('.loader'); loader.classList.remove('is-done');
    var o = order(seq.count), next = 0, active = 0;
    function done(i, ok) {
      if (token !== seq.token) return; active--;
      if (ok) { seq.loaded[i] = true; seq.n++; if (seq.drawn < 0 || Math.abs(i - seq.cur) < Math.abs(seq.drawn - seq.cur)) draw(true); }
      bar.style.transform = 'scaleX(' + seq.n / seq.count + ')'; if (seq.n >= seq.count) loader.classList.add('is-done'); pump();
    }
    function pump() {
      while (active < 6 && next < o.length) (function (i) {
        var img = new Image(); img.decoding = 'async'; seq.imgs[i] = img; active++;
        img.onload = function () { (img.decode ? img.decode() : Promise.resolve()).then(function () { done(i, true); }, function () { done(i, true); }); };
        img.onerror = function () { done(i, false); };
        img.src = frameUrl(set, i);
      })(o[next++]);
    }
    pump();
  }

  /* ---------- motion ---------- */
  var lenis = null;
  function initMotion() {
    var gsap = window.gsap, ST = window.ScrollTrigger;
    gsap.registerPlugin(ST);
    if (typeof window.Lenis === 'function' && fine) {
      lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false });
      root.classList.add('lenis');
      lenis.on('scroll', ST.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    }

    /* intro: the name sits behind their chimney; on scroll the layers separate */
    gsap.from('.intro__word', { yPercent: 40, opacity: 0, duration: 1.6, ease: 'expo.out', delay: .1 });
    gsap.from('.intro__bg img, .intro__fg img', { scale: 1.06, duration: 2.2, ease: 'expo.out' });
    gsap.from('.intro__copy > *', { y: 30, opacity: 0, duration: 1.2, stagger: .1, ease: 'expo.out', delay: .5 });
    var it = gsap.timeline({ scrollTrigger: { trigger: '.intro', start: 'top top', end: 'bottom bottom', scrub: true } });
    it.to('.intro__word', { yPercent: -40, ease: 'none' }, 0)
      .to('.intro__fg, .intro__bg', { yPercent: 8, ease: 'none' }, 0)
      .to('.intro__copy', { opacity: 0, y: 30, ease: 'none', duration: .3 }, 0)
      .to('.intro__stick', { opacity: 0, ease: 'none', duration: .15 }, .85);

    /* climb: frames */
    seq.ctx = seq.canvas.getContext('2d', { alpha: false });
    sizeCanvas(); startSeq();
    gsap.ticker.add(function (t, dt) {
      var k = 1 - Math.pow(1 - .2, (dt || 16.7) / 16.7), tg = seq.target * (seq.count - 1);
      if (Math.abs(tg - seq.cur) > .01) { seq.cur += (tg - seq.cur) * k; draw(false); } else if (seq.cur !== tg) { seq.cur = tg; draw(false); }
    });
    var c = manifest.chapters, chaps = $$('.chap'), ins = chaps.map(function (x) { return $('.chap__in', x); }), rails = $$('.rail li');
    var W = [[0, 0, .2, .26], [c[1] + .01, c[1] + .05, c[2] - .04, c[2] - .01], [c[2] + .01, c[2] + .05, c[3] - .04, c[3] - .01], [c[3] + .01, c[3] + .05, c[4] - .04, c[4] - .01], [c[4] + .03, c[4] + .09, 2, 2]];
    var tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.climb', start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: function (s) {
      var p = s.progress; seq.target = p;
      var idx = 0; for (var r = 0; r < c.length; r++) if (p >= c[r] - .001) idx = r;
      rails.forEach(function (li, r) { li.classList.toggle('is-on', r === idx); li.classList.toggle('is-done', r < idx); });
      chaps.forEach(function (ch, i) { ch.classList.toggle('is-active', p >= W[i][0] && p <= W[i][3]); });
    } } });
    tl.to({}, { duration: 1 }, 0);
    gsap.set(ins, { autoAlpha: 0 });
    gsap.set(ins[0], { autoAlpha: 1 });
    chaps.forEach(function (ch, i) {
      var w = W[i], inn = ins[i], lines = $$('.ln > span', ch), rest = $$('.chap__k, .chap__p, .chap__act', ch);
      if (i > 0) {
        var d = w[1] - w[0];
        tl.fromTo(inn, { autoAlpha: 0 }, { autoAlpha: 1, duration: d * .4 }, w[0]);
        tl.fromTo(lines, { yPercent: 110 }, { yPercent: 0, duration: d * .8, stagger: d * .12, ease: 'power3.out' }, w[0]);
        tl.fromTo(rest, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: d * .6, stagger: d * .1 }, w[0] + d * .3);
      }
      if (w[2] < 1) tl.to(inn, { autoAlpha: 0, y: -40, duration: w[3] - w[2], ease: 'power1.in' }, w[2]);
    });
    ST.create({ trigger: '.climb', start: 'top 80%', once: true, onEnter: function () { gsap.from($$('.chap[data-c="0"] .ln > span'), { yPercent: 110, duration: 1.2, stagger: .08, ease: 'expo.out' }); } });

    /* giant numbers drift against the text */
    $$('.giant__row').forEach(function (row) {
      gsap.fromTo($('.giant__n', row), { yPercent: 8 }, { yPercent: -8, ease: 'none', scrollTrigger: { trigger: row, start: 'top bottom', end: 'bottom top', scrub: true } });
      var pic = $('.giant__pic img', row);
      if (pic) gsap.fromTo(pic, { yPercent: -12 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: row, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* project strip: pinned horizontal travel on desktop pointers; native swipe on touch */
    var strip = $('.strip'), track = $('.strip__track');
    if (fine && !mqMobile.matches) {
      strip.classList.add('is-pinned');
      var dist = function () { return Math.max(0, track.scrollWidth - window.innerWidth); };
      var setH = function () { strip.style.setProperty('--strip-h', (window.innerHeight + dist()) + 'px'); };
      setH();
      gsap.to(track, { x: function () { return -dist(); }, ease: 'none', scrollTrigger: { trigger: strip, start: 'top top', end: function () { return '+=' + dist(); }, scrub: true, invalidateOnRefresh: true, onRefresh: setH } });
    }

    /* anchors through Lenis */
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href'); if (id.length < 2) return; var t = document.querySelector(id); if (!t || !lenis) return;
        e.preventDefault(); lenis.scrollTo(id === '#top' ? 0 : t, { offset: 0 });
      });
    });
    var lastW = window.innerWidth;
    window.addEventListener('resize', function () { sizeCanvas(); draw(true); if (window.innerWidth !== lastW) { lastW = window.innerWidth; ST.refresh(); } });
    if (mqMobile.addEventListener) mqMobile.addEventListener('change', startSeq);
    window.addEventListener('load', function () { ST.refresh(); });
  }

  /* ---------- services: photo follows the pointer ---------- */
  function initServiceFloat() {
    if (!fine || reduced) return;
    var fl = $('.svc__float'), img = $('img', fl), list = $('.svc__list');
    var x = 0, y = 0, cx = 0, cy = 0, raf = 0, on = false;
    function loop() { cx += (x - cx) * .14; cy += (y - cy) * .14; fl.style.transform = 'translate3d(' + (cx + 30) + 'px,' + (cy - 120) + 'px,0) rotate(' + clamp((x - cx) * .05, -7, 7) + 'deg)'; raf = (on || Math.abs(x - cx) + Math.abs(y - cy) > .3) ? requestAnimationFrame(loop) : 0; }
    $$('.svc__row').forEach(function (r) { r.addEventListener('pointerenter', function () { img.src = r.getAttribute('data-img'); }); });
    list.addEventListener('pointerenter', function (e) { on = true; x = cx = e.clientX; y = cy = e.clientY; fl.classList.add('is-on'); if (!raf) raf = requestAnimationFrame(loop); });
    list.addEventListener('pointermove', function (e) { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(loop); }, { passive: true });
    list.addEventListener('pointerleave', function () { on = false; fl.classList.remove('is-on'); });
  }

  /* ---------- reviews ---------- */
  function initReviews() {
    var qs = $$('.q'), dots = $('.revs__dots'), cur = 0, timer;
    qs.forEach(function (q, i) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Review ' + (i + 1)); b.setAttribute('aria-pressed', i === 0); b.innerHTML = '<i></i>'; b.addEventListener('click', function () { show(i); clearInterval(timer); }); dots.appendChild(b); });
    var bs = $$('button', dots);
    function show(i) { cur = i; qs.forEach(function (q, j) { q.classList.toggle('is-on', j === i); }); bs.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i); }); }
    if (!reduced) timer = setInterval(function () { if (!document.hidden) show((cur + 1) % qs.length); }, 6500);
  }

  /* ---------- quote form (preview: nothing is sent) ---------- */
  function initForm() {
    var f = $('#qform'), done = $('#done'), te = $('#t-err');
    var rules = { postcode: function (v) { return /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(v.trim()); }, name: function (v) { return v.trim().length >= 2; }, phone: function (v) { return /^(\+44|0044|0)\d{9,10}$/.test(v.replace(/[\s().-]/g, '')); } };
    function check(el) { var ok = rules[el.name](el.value); el.closest('.qf__f').classList.toggle('bad', !ok); el.setAttribute('aria-invalid', String(!ok)); return ok; }
    Object.keys(rules).forEach(function (n) { var el = f.elements[n]; el.addEventListener('blur', function () { if (el.value) check(el); }); el.addEventListener('input', function () { if (el.closest('.qf__f').classList.contains('bad')) check(el); }); });
    f.addEventListener('change', function (e) { if (e.target.name === 'type') te.classList.remove('show'); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var first = null, t = !!f.querySelector('input[name=type]:checked');
      te.classList.toggle('show', !t); if (!t) first = f.querySelector('input[name=type]');
      Object.keys(rules).forEach(function (n) { if (!check(f.elements[n]) && !first) first = f.elements[n]; });
      if (first) { first.focus(); done.classList.remove('show'); return; }
      f.elements.postcode.value = f.elements.postcode.value.trim().toUpperCase(); done.classList.add('show');
    });
  }


  /* intro: fit the name to the width and stand it on the roof ridge (ridge = 49.25% down the photo) */
  function placeName() {
    var st = $('.intro__stick'), w = $('.intro__word'), inner = $('.intro__word > span[aria-hidden]');
    if (!st || !w) return;
    var W = st.clientWidth, H = st.clientHeight, mob = mqMobile.matches;
    w.style.fontSize = '100px';
    var fs = Math.min(100 * (W * (mob ? .92 : .9)) / inner.offsetWidth, H * .42);
    w.style.fontSize = fs + 'px';
    var sc = Math.max(W / 1400, H / 1857), dh = 1857 * sc, oy = (H - dh) * (mob ? .2 : .3);
    var ridge = oy + .4925 * dh, wh = w.offsetHeight;
    w.style.top = Math.max(76, ridge - wh * 1.08) + 'px';
  }
  placeName();
  window.addEventListener('resize', placeName);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeName);
  initForm(); initReviews();
  loadManifest().then(function () {
    if (reduced) { paintStatic(); if (mqMobile.addEventListener) mqMobile.addEventListener('change', paintStatic); }
    else initMotion();
    initServiceFloat();
  });
})();
