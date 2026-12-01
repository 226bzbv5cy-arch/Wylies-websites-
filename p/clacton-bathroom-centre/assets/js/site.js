/* Clacton Bathroom Centre preview: a bathroom comes together on scroll, finish swatches, rooms, then/now, showroom booking. */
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
  var manifest = { sets: { desktop: { count: 114, path: 'assets/frames/desktop/f_', pad: 3, ext: '.webp' }, mobile: { count: 114, path: 'assets/frames/mobile/f_', pad: 3, ext: '.webp' } }, chapters: [0, .1593, .2301, .5664, .6195, .7788] };
  function setName() { return mqMobile.matches ? 'mobile' : 'desktop'; }
  function frameUrl(set, i) { var s = manifest.sets[set], n = String(i + 1); while (n.length < s.pad) n = '0' + n; return s.path + n + s.ext; }
  function loadManifest() {
    return fetch('assets/frames/manifest.json').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) { if (m && m.sets) { manifest.sets = m.sets; if (m.chapters) manifest.chapters = m.chapters; } }).catch(function () {});
  }
  function paintStatic() {
    var set = setName();
    $$('.fw').forEach(function (c) { var f = Math.min(manifest.sets[set].count - 1, +c.getAttribute('data-frame') || 0); c.style.setProperty('--still', 'url("' + new URL(frameUrl(set, f), document.baseURI).href + '")'); });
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
      root.classList.add('lenis'); lenis.on('scroll', ST.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); }); gsap.ticker.lagSmoothing(0);
    }
    seq.ctx = seq.canvas.getContext('2d', { alpha: false });
    sizeCanvas(); startSeq();
    gsap.ticker.add(function (t, dt) {
      var k = 1 - Math.pow(1 - .2, (dt || 16.7) / 16.7), tg = seq.target * (seq.count - 1);
      if (Math.abs(tg - seq.cur) > .01) { seq.cur += (tg - seq.cur) * k; draw(false); } else if (seq.cur !== tg) { seq.cur = tg; draw(false); }
    });
    var c = manifest.chapters, fws = $$('.fw'), rails = $$('.fit__rail li');
    var railAt = [c[1], c[2], c[3], c[5]];
    var W = [[0, 0, c[1] - .04, c[1] - .005], [c[1] + .005, c[1] + .03, c[2] - .015, c[2] + .005], [c[2] + .015, c[2] + .05, c[3] - .04, c[3] - .01], [c[3] + .005, c[3] + .04, c[5] - .04, c[5] - .01], [c[5] + .02, c[5] + .07, 2, 2]];
    var tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.fit', start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: function (s) {
      var p = s.progress; seq.target = p;
      var idx = -1; for (var r = 0; r < railAt.length; r++) if (p >= railAt[r] - .001) idx = r;
      rails.forEach(function (li, r) { li.classList.toggle('is-on', r === idx); li.classList.toggle('is-done', r < idx); });
      fws.forEach(function (f, i) { f.style.pointerEvents = (p >= W[i][0] && p <= W[i][3]) ? 'auto' : 'none'; });
    } } });
    tl.to({}, { duration: 1 }, 0);
    gsap.set(fws, { autoAlpha: 0 }); gsap.set(fws[0], { autoAlpha: 1 });
    fws.forEach(function (f, i) {
      var w = W[i], lines = $$('.ln > span', f), rest = $$('p, .fw__act', f);
      if (i > 0) {
        var d = w[1] - w[0];
        tl.fromTo(f, { autoAlpha: 0 }, { autoAlpha: 1, duration: d * .4 }, w[0]);
        tl.fromTo(lines, { yPercent: 110 }, { yPercent: 0, duration: d * .8, stagger: d * .12, ease: 'power3.out' }, w[0]);
        tl.fromTo(rest, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: d * .6, stagger: d * .1 }, w[0] + d * .3);
      }
      if (w[2] < 1) tl.to(f, { autoAlpha: 0, y: -30, duration: w[3] - w[2], ease: 'power1.in' }, w[2]);
    });
    gsap.from($$('.fw[data-c="0"] .ln > span'), { yPercent: 110, duration: 1.4, stagger: .09, ease: 'expo.out', delay: .15 });
    if (!mqMobile.matches) gsap.from('.fit__frame', { clipPath: 'polygon(50% 100%,100% 100%,100% 100%,0 100%,0 100%)', duration: 1.6, ease: 'expo.out' });
    gsap.from('.show__n', { yPercent: 30, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.show', start: 'top 75%', once: true } });
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) { var id = a.getAttribute('href'); if (id.length < 2) return; var t = document.querySelector(id); if (!t || !lenis) return; e.preventDefault(); lenis.scrollTo(id === '#top' ? 0 : t); });
    });
    var lastW = window.innerWidth;
    window.addEventListener('resize', function () { sizeCanvas(); draw(true); if (window.innerWidth !== lastW) { lastW = window.innerWidth; ST.refresh(); } });
    if (mqMobile.addEventListener) mqMobile.addEventListener('change', startSeq);
    window.addEventListener('load', function () { ST.refresh(); });
  }

  /* ---------- swatches ---------- */
  function initSwatches() {
    var bs = $$('.sw__swatches button'), ims = $$('.sw__room img');
    bs.forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-k'); bs.forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); ims.forEach(function (im) { im.classList.toggle('on', im.getAttribute('data-k') === k); }); }); });
  }
  /* ---------- room panels ---------- */
  function initPanels() {
    var ps = $$('.panel');
    function open(p) { ps.forEach(function (x) { x.classList.toggle('is-open', x === p); }); }
    ps.forEach(function (p) { p.addEventListener('click', function () { open(p); }); p.addEventListener('focus', function () { open(p); }); if (fine) p.addEventListener('pointerenter', function () { open(p); }); });
  }
  /* ---------- then / now ---------- */
  function initFlips() {
    $$('.flip').forEach(function (b) { b.addEventListener('click', function () { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Show this bathroom before' : 'Show this bathroom after'); }); });
  }
  /* ---------- open now (UK time) ---------- */
  function ukNow() {
    var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23', day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(new Date()), o = {};
    p.forEach(function (x) { o[x.type] = x.value; });
    return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday), m: (+o.hour) * 60 + (+o.minute) };
  }
  function initOpen() {
    try {
      var n = ukNow(), hrs = { 0: null, 6: [600, 840] }; for (var d = 1; d <= 5; d++) hrs[d] = [540, 1005];
      var h = hrs[n.day], open = h && n.m >= h[0] && n.m < h[1];
      $$('.hours tr').forEach(function (tr) { if (tr.getAttribute('data-d').split(',').indexOf(String(n.day)) > -1) tr.classList.add('today'); });
      var el = $('#open'), dk = $('#dock-open');
      el.classList.toggle('on', !!open); dk.classList.toggle('on', !!open);
      $('span', el).textContent = open ? 'Showroom open now, until ' + (n.day === 6 ? '2pm' : '4.45pm') : 'Showroom closed now';
      dk.textContent = open ? 'Showroom open' : 'Showroom closed';
    } catch (e) {}
  }
  /* ---------- booking (preview: nothing is sent) ---------- */
  function initForm() {
    var f = $('#qform'), done = $('#done'), re = $('#r-err'), de = $('#d-err'), days = $('#days');
    var names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], d = new Date(), out = [];
    for (var k = 1; out.length < 6 && k < 14; k++) { var x = new Date(d.getTime() + k * 864e5); if (x.getDay() === 0) continue; out.push(x); }
    days.innerHTML = out.map(function (x) { var v = names[x.getDay()] + ' ' + x.getDate() + '/' + (x.getMonth() + 1); return '<label><input type="radio" name="day" value="' + v + '"><span>' + names[x.getDay()] + '<b>' + x.getDate() + '</b></span></label>'; }).join('');
    $$('[data-room]').forEach(function (a) { a.addEventListener('click', function () { var r = f.querySelector('input[value="' + a.getAttribute('data-room') + '"]'); if (r) { r.checked = true; re.classList.remove('show'); } }); });
    var rules = { name: function (v) { return v.trim().length >= 2; }, phone: function (v) { return /^(\+44|0044|0)\d{9,10}$/.test(v.replace(/[\s().-]/g, '')); } };
    function check(el) { var ok = rules[el.name](el.value); el.closest('.bk__f').classList.toggle('bad', !ok); el.setAttribute('aria-invalid', String(!ok)); return ok; }
    Object.keys(rules).forEach(function (n) { var el = f.elements[n]; el.addEventListener('blur', function () { if (el.value) check(el); }); el.addEventListener('input', function () { if (el.closest('.bk__f').classList.contains('bad')) check(el); }); });
    f.addEventListener('change', function (e) { if (e.target.name === 'room') re.classList.remove('show'); if (e.target.name === 'day') de.classList.remove('show'); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var first = null;
      var r = !!f.querySelector('input[name=room]:checked'), dd = !!f.querySelector('input[name=day]:checked');
      re.classList.toggle('show', !r); de.classList.toggle('show', !dd);
      if (!r) first = f.querySelector('input[name=room]'); else if (!dd) first = f.querySelector('input[name=day]');
      Object.keys(rules).forEach(function (n) { if (!check(f.elements[n]) && !first) first = f.elements[n]; });
      if (first) { first.focus(); done.classList.remove('show'); return; }
      done.classList.add('show');
    });
  }
  function initMap() {
    $('#loadmap').addEventListener('click', function () { var m = $('#map'), fr = document.createElement('iframe'); fr.title = 'Map: Clacton Bathroom Centre, 70-72 Oxford Road'; fr.loading = 'lazy'; fr.referrerPolicy = 'no-referrer-when-downgrade'; fr.src = 'https://www.google.com/maps?output=embed&q=70-72+Oxford+Road,+Clacton-on-Sea+CO15+3TE'; m.innerHTML = ''; m.appendChild(fr); });
  }

  initForm(); initSwatches(); initPanels(); initFlips(); initOpen(); initMap();
  loadManifest().then(function () {
    if (reduced) { paintStatic(); if (mqMobile.addEventListener) mqMobile.addEventListener('change', paintStatic); }
    else initMotion();
  });
})();
