/* Home Heating preview: cold-to-warm scroll with a climbing temperature, problem picker, drifting bathroom columns, quote form. */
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
  var manifest = { sets: { desktop: { count: 96, path: 'assets/frames/desktop/f_', pad: 3, ext: '.webp' }, mobile: { count: 96, path: 'assets/frames/mobile/f_', pad: 3, ext: '.webp' } }, chapters: [0, .4, .78] };
  function setName() { return mqMobile.matches ? 'mobile' : 'desktop'; }
  function frameUrl(set, i) { var s = manifest.sets[set], n = String(i + 1); while (n.length < s.pad) n = '0' + n; return s.path + n + s.ext; }
  function loadManifest() {
    return fetch('assets/frames/manifest.json').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) { if (m && m.sets) { manifest.sets = m.sets; if (m.chapters) manifest.chapters = m.chapters; } }).catch(function () {});
  }
  function paintStatic() {
    var set = setName();
    $$('.st').forEach(function (c) { var f = Math.min(manifest.sets[set].count - 1, +c.getAttribute('data-frame') || 0); c.style.backgroundImage = 'url("' + frameUrl(set, f) + '")'; });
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
  var COLD = [156, 195, 234], WARM = [255, 106, 0];
  function mix(t) { return 'rgb(' + COLD.map(function (c, i) { return Math.round(c + (WARM[i] - c) * t); }).join(',') + ')'; }
  function initMotion() {
    var gsap = window.gsap, ST = window.ScrollTrigger;
    gsap.registerPlugin(ST);
    if (typeof window.Lenis === 'function' && fine) {
      lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false });
      root.classList.add('lenis'); lenis.on('scroll', ST.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); }); gsap.ticker.lagSmoothing(0);
    }
    seq.ctx = seq.canvas.getContext('2d', { alpha: false });
    sizeCanvas(); startSeq();
    gsap.ticker.add(function (t, dt) {
      var k = 1 - Math.pow(1 - .2, (dt || 16.7) / 16.7), tg = seq.target * (seq.count - 1);
      if (Math.abs(tg - seq.cur) > .01) { seq.cur += (tg - seq.cur) * k; draw(false); } else if (seq.cur !== tg) { seq.cur = tg; draw(false); }
    });
    var deg = $('#deg'), temp = $('.temp'), ddeg = $('#dock-deg'), dt = $('.dock__t'), last = '';
    var sts = $$('.st'), ins = sts.map(function (x) { return $('.st__in', x); });
    var W = [[0, 0, .28, .34], [.38, .44, .66, .72], [.76, .82, 2, 2]];
    var tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.thaw', start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: function (s) {
      var p = s.progress; seq.target = p;
      var warm = Math.min(1, Math.max(0, (p - .15) / .7)), v = String(Math.round(12 + 9 * warm));
      if (v !== last) { deg.textContent = v; ddeg.textContent = v; last = v; }
      temp.style.color = mix(warm); dt.style.color = mix(warm);
      sts.forEach(function (x, i) { x.classList.toggle('is-active', p >= W[i][0] && p <= W[i][3]); });
    } } });
    tl.to({}, { duration: 1 }, 0);
    gsap.set(ins, { autoAlpha: 0 }); gsap.set(ins[0], { autoAlpha: 1 });
    sts.forEach(function (x, i) {
      var w = W[i], inn = ins[i], lines = $$('.ln > span', x), rest = $$('.st__k, .st__p, .st__act', x);
      if (i > 0) {
        var d = w[1] - w[0];
        tl.fromTo(inn, { autoAlpha: 0 }, { autoAlpha: 1, duration: d * .4 }, w[0]);
        tl.fromTo(lines, { yPercent: 110 }, { yPercent: 0, duration: d * .8, stagger: d * .12, ease: 'power3.out' }, w[0]);
        tl.fromTo(rest, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: d * .6, stagger: d * .1 }, w[0] + d * .3);
      }
      if (w[2] < 1) tl.to(inn, { autoAlpha: 0, y: -30, duration: w[3] - w[2], ease: 'power1.in' }, w[2]);
    });
    /* their boiler rises in front of the number at the end */
    if (mqMobile.matches) tl.fromTo('.boiler', { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: .15, ease: 'power2.out' }, .76);
    else tl.fromTo('.boiler', { y: 0, yPercent: 105 }, { y: 0, yPercent: -12, duration: .22, ease: 'power2.out' }, .74);
    tl.fromTo('.temp', { scale: 1 }, { scale: 1.06, duration: .3 }, .7);
    gsap.from($$('.st[data-c="0"] .ln > span, .st[data-c="0"] .st__k, .st[data-c="0"] .st__p'), { yPercent: 60, autoAlpha: 0, duration: 1.3, stagger: .08, ease: 'expo.out', delay: .15 });
    gsap.from('.temp', { autoAlpha: 0, x: 60, duration: 1.6, ease: 'expo.out', delay: .1 });

    /* bathroom columns drift at different speeds */
    $$('.col').forEach(function (c) {
      var sp = +c.getAttribute('data-speed') || 0;
      gsap.fromTo(c, { yPercent: sp }, { yPercent: -sp, ease: 'none', scrollTrigger: { trigger: '.cols', start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    gsap.from('.warr__n', { xPercent: -12, autoAlpha: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.warr', start: 'top 70%', once: true } });

    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) { var id = a.getAttribute('href'); if (id.length < 2) return; var t = document.querySelector(id); if (!t || !lenis) return; e.preventDefault(); lenis.scrollTo(id === '#top' ? 0 : t); });
    });
    var lastW = window.innerWidth;
    window.addEventListener('resize', function () { sizeCanvas(); draw(true); if (window.innerWidth !== lastW) { lastW = window.innerWidth; ST.refresh(); } });
    if (mqMobile.addEventListener) mqMobile.addEventListener('change', startSeq);
    window.addEventListener('load', function () { ST.refresh(); });
  }

  /* ---------- what's the problem? ---------- */
  var ANS = {
    heat: { h: 'Boiler fault diagnosis & repairs', p: 'Home Heating are a Gas Safe registered company. Call the office and we\'ll find the fault and fix it.', l: ['Boiler fault diagnosis & repairs', 'Full central heating systems', 'Radiator & valve installation'], img: 'assets/img/boiler.webp', job: 'Boiler repair' },
    new: { h: 'A new, A* rated boiler', p: 'A new high-efficiency boiler can save you £££s in fuel bills and costs less than you might think. Ideal Accredited Installers.', l: ['A* energy efficiency rated boilers', '10 & 12 year warranties available', 'We\'ll beat any genuine British Gas quote'], img: 'assets/img/boiler.webp', job: 'New boiler' },
    service: { h: 'Book your yearly service', p: 'For your warranty to stay valid, your boiler needs a service by us each year, and it keeps the boiler running efficiently.', l: ['OAP discount on boiler servicing', 'Keeps 10 & 12 year warranties valid', 'Central heating power flushing'], img: 'assets/img/manifold.webp', job: 'Boiler service' },
    bath: { h: 'Bespoke bathrooms: design, supply, fit', p: 'We can help source, design and install your new bathroom to meet your requirements and your budget.', l: ['Building work and electrics', 'Tiling and flooring', 'Basins, WCs and taps'], img: 'assets/img/loft-bath.webp', job: 'Bathroom' },
    leak: { h: 'General plumbing, no job too small', p: 'From tap repairs to full bathroom installations, a prompt, first-class service.', l: ['Leaks, burst pipes & blockages', 'Dripping taps & tap upgrades', 'Water tanks, overflows & pipework'], img: 'assets/img/manifold.webp', job: 'Plumbing' },
    landlord: { h: 'Landlord safety checks', p: 'Landlord safety checks, servicing and replacement gas pipework from a Gas Safe registered company.', l: ['Landlord safety checks', 'Boiler servicing', 'Replacement of gas pipework'], img: 'assets/img/boiler.webp', job: 'Landlord check' }
  };
  function initProblem() {
    var bs = $$('.prob__list button'), img = $('#ans-img'), h = $('#ans-h'), p = $('#ans-p'), l = $('#ans-l'), go = $('#ans-go');
    function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
    function show(k, b) {
      var a = ANS[k]; bs.forEach(function (x) { x.setAttribute('aria-selected', x === b); });
      h.textContent = a.h; p.textContent = a.p; l.innerHTML = a.l.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
      go.setAttribute('data-job', a.job);
      if (img.getAttribute('src') !== a.img) { img.style.opacity = 0; setTimeout(function () { img.src = a.img; img.style.opacity = 1; }, 180); }
    }
    bs.forEach(function (b, i) {
      b.addEventListener('click', function () { show(b.getAttribute('data-p'), b); });
      b.addEventListener('keydown', function (e) { var d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (d) { e.preventDefault(); var n = bs[(i + d + bs.length) % bs.length]; n.focus(); n.click(); } });
    });
    show('heat', bs[0]);
  }

  /* ---------- quote form (preview: nothing is sent) ---------- */
  function initForm() {
    var f = $('#qform'), done = $('#done'), je = $('#j-err');
    document.addEventListener('click', function (e) { var a = e.target.closest('[data-job]'); if (!a) return; var r = f.querySelector('input[value="' + a.getAttribute('data-job') + '"]'); if (r) { r.checked = true; je.classList.remove('show'); } });
    var rules = { name: function (v) { return v.trim().length >= 2; }, phone: function (v) { return /^(\+44|0044|0)\d{9,10}$/.test(v.replace(/[\s().-]/g, '')); }, postcode: function (v) { return /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(v.trim()); } };
    function check(el) { var ok = rules[el.name](el.value); el.closest('.qf__f').classList.toggle('bad', !ok); el.setAttribute('aria-invalid', String(!ok)); return ok; }
    Object.keys(rules).forEach(function (n) { var el = f.elements[n]; el.addEventListener('blur', function () { if (el.value) check(el); }); el.addEventListener('input', function () { if (el.closest('.qf__f').classList.contains('bad')) check(el); }); });
    f.addEventListener('change', function (e) { if (e.target.name === 'job') je.classList.remove('show'); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var first = null, j = !!f.querySelector('input[name=job]:checked');
      je.classList.toggle('show', !j); if (!j) first = f.querySelector('input[name=job]');
      Object.keys(rules).forEach(function (n) { if (!check(f.elements[n]) && !first) first = f.elements[n]; });
      if (first) { first.focus(); done.classList.remove('show'); return; }
      f.elements.postcode.value = f.elements.postcode.value.trim().toUpperCase(); done.classList.add('show');
    });
  }

  initForm(); initProblem();
  loadManifest().then(function () {
    if (reduced) { paintStatic(); if (mqMobile.addEventListener) mqMobile.addEventListener('change', paintStatic); }
    else initMotion();
  });
})();
