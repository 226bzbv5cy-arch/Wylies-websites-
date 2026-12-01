/* Wylie's Websites: scroll-scrubbed gallery walkthrough + page behaviour. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduced = root.classList.contains('rm');
  var mqMobile = window.matchMedia('(max-width: 860px)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var touch = !finePointer;
  var hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  if (!hasGsap) { reduced = true; root.classList.add('rm'); }

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var ARROW = '<svg class="arrow" aria-hidden="true" viewBox="0 0 16 16"><path d="M5 11L11 5M6 5h5v5"/></svg>';
  var MARK = '<svg aria-hidden="true" viewBox="0 0 120 120"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="miter"><path d="M22 114 V56 A38 38 0 0 1 98 56 V114"/><path d="M31.5 50 L46 101 L60 68 L74 101 L88.5 50" stroke-width="6"/></g></svg>';

  /* ================================================================== */
  /* Frames                                                              */
  /* ================================================================== */
  var manifest = { sets: {
    desktop: { count: 150, width: 1440, height: 810, path: 'assets/frames/desktop/f_', pad: 3, ext: '.webp' },
    mobile: { count: 90, width: 720, height: 1280, path: 'assets/frames/mobile/f_', pad: 3, ext: '.webp' }
  } };
  function setName() { return mqMobile.matches ? 'mobile' : 'desktop'; }
  function frameUrl(set, i) {
    var s = manifest.sets[set], n = String(i + 1);
    while (n.length < s.pad) n = '0' + n;
    return s.path + n + s.ext;
  }
  function loadManifest() {
    return fetch('assets/frames/manifest.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) { if (m && m.sets) manifest = m; })
      .catch(function () {});
  }
  function paintStaticStages() {
    var set = setName(), count = manifest.sets[set].count;
    $$('.stage').forEach(function (st) {
      var p = parseFloat(st.getAttribute('data-p')) || 0;
      st.style.backgroundImage = 'url("' + frameUrl(set, Math.round(p * (count - 1))) + '")';
    });
  }

  /*
   * Every frame is downloaded up front and kept compressed (Blobs). A small sliding window of
   * decoded frames lives around the playhead (12), decoded ahead in the scroll direction; frames
   * that leave the window are released. Decoding uses createImageBitmap(blob) with NO options
   * when the browser can do it, otherwise an <img> + decode() (Safari-safe). Cover-cropping is
   * done in drawImage. A poster <img> sits under the canvas, and the canvas only shows once it
   * has drawn a frame, so the stage is never empty. Nothing ever waits for "all loaded".
   */
  var decodeMode = typeof window.createImageBitmap === 'function' ? 'bitmap' : 'img';
  var seq = {
    canvas: $('#seq'), ctx: null, set: null, count: 0, fw: 0, fh: 0,
    blobs: [], cache: new Map(), decoding: 0, token: 0, nLoaded: 0, nReady: 0, ready: false,
    cur: 0, want: 0, drawn: -1, dir: 1, src: null, cap: 12, cw: 0, ch: 0, live: false
  };
  window.__seq = seq; // read-only handle for the verification scripts

  function sizeCanvas() {
    var c = seq.canvas;
    var dpr = mqMobile.matches ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.max(1, Math.round(c.clientWidth * dpr)), h = Math.max(1, Math.round(c.clientHeight * dpr));
    if (w === c.width && h === c.height && seq.src) return false;
    c.width = w; c.height = h; seq.cw = w; seq.ch = h;
    // source rectangle of the frame that covers the canvas (object-fit: cover, done by hand)
    var s = Math.max(w / seq.fw, h / seq.fh), sw = w / s, sh = h / s;
    var ax = seq.set === 'desktop' ? 0.62 : 0.5; // desktop frames are composed right of centre
    seq.src = [(seq.fw - sw) * ax, (seq.fh - sh) / 2, sw, sh];
    seq.drawn = -1;
    return true;
  }
  function paint(i) {
    var im = seq.cache.get(i);
    if (!im || !seq.ctx || !seq.src) return;
    try {
      var r = seq.src, nw = im.naturalWidth || im.width, nh = im.naturalHeight || im.height;
      var kx = nw / seq.fw, ky = nh / seq.fh; // in case a frame decodes at another size
      seq.ctx.drawImage(im, r[0] * kx, r[1] * ky, r[2] * kx, r[3] * ky, 0, 0, seq.cw, seq.ch);
      seq.drawn = i;
      if (!seq.live) { seq.live = true; seq.canvas.classList.add('is-live'); }
    } catch (e) { seq.cache.delete(i); }
  }
  function nearestDecoded(i) {
    if (seq.cache.has(i)) return i;
    for (var d = 1; d < seq.count; d++) {
      if (seq.cache.has(i - d)) return i - d;
      if (seq.cache.has(i + d)) return i + d;
    }
    return -1;
  }
  function release(im) {
    try {
      if (im && im.close) im.close();
      else if (im && im.tagName === 'IMG') { var u = im.src; im.src = ''; if (u && u.indexOf('blob:') === 0) URL.revokeObjectURL(u); }
    } catch (e) {}
  }
  function evict() {
    if (seq.cache.size <= seq.cap) return;
    var keys = Array.from(seq.cache.keys()).sort(function (a, b) { return Math.abs(b - seq.want) - Math.abs(a - seq.want); });
    while (seq.cache.size > seq.cap && keys.length) {
      var k = keys.shift();
      if (k === seq.drawn) continue; // never drop the frame on screen
      release(seq.cache.get(k));
      seq.cache.delete(k);
    }
  }
  function decodeImg(blob) {
    return new Promise(function (res, rej) {
      try {
        var url = URL.createObjectURL(blob), img = new Image();
        img.onload = function () {
          if (img.decode) img.decode().then(function () { res(img); }, function () { res(img); });
          else res(img);
        };
        img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
        img.src = url;
      } catch (e) { rej(e); }
    });
  }
  function decodeBlob(blob) {
    if (decodeMode === 'bitmap') {
      var p;
      try { p = window.createImageBitmap(blob); } catch (e) { p = Promise.reject(e); }
      return Promise.resolve(p).then(function (bm) {
        if (!bm || !bm.width) throw new Error('empty');
        return bm;
      }).catch(function () {
        decodeMode = 'img'; // this browser can't make bitmaps from these frames: use <img> from now on
        return decodeImg(blob);
      });
    }
    return decodeImg(blob);
  }
  var inflight = new Set();
  function decode(i) {
    var token = seq.token, blob = seq.blobs[i];
    if (!blob) return;
    inflight.add(i); seq.decoding++;
    var finished = false;
    function done(im) {
      if (finished) return; finished = true;
      inflight.delete(i); seq.decoding--;
      if (token !== seq.token) { release(im); return; }
      if (im) { seq.cache.set(i, im); seq.nReady++; evict(); }
      pumpDecode();
    }
    try { decodeBlob(blob).then(done, function () { done(null); }); } catch (e) { done(null); }
  }
  function pumpDecode() {
    if (!seq.count) return;
    var limit = 2;
    // window: the current frame, ~8 ahead in the scroll direction, ~3 behind
    var c = seq.want, ahead = seq.cap - 4;
    for (var d = 0; d <= ahead && seq.decoding < limit; d++) {
      var a = c + seq.dir * d, b = d >= 1 && d <= 3 ? c - seq.dir * d : -1;
      if (a >= 0 && a < seq.count && seq.blobs[a] && !seq.cache.has(a) && !inflight.has(a)) decode(a);
      if (seq.decoding >= limit) break;
      if (b >= 0 && b < seq.count && seq.blobs[b] && !seq.cache.has(b) && !inflight.has(b)) decode(b);
    }
  }
  function loadOrder(n, from) {
    // nearest-first around where the visitor is, then fill in coarse-to-fine
    var order = [], seen = new Uint8Array(n);
    for (var d = 0; d < 6; d++) [from + d, from - d].forEach(function (i) { if (i >= 0 && i < n && !seen[i]) { seen[i] = 1; order.push(i); } });
    [16, 8, 4, 2, 1].forEach(function (step) { for (var i = 0; i < n; i += step) if (!seen[i]) { seen[i] = 1; order.push(i); } });
    if (!seen[n - 1]) order.push(n - 1);
    return order;
  }
  var loaderEl = $('.loader'), loaderPct = $('.loader b'), lastPct = -1;
  function progress() {
    var pct = Math.min(100, Math.round(seq.nLoaded / seq.count * 100));
    if (seq.nLoaded >= seq.count) seq.ready = true;
    if (pct === lastPct || !loaderEl) return;
    lastPct = pct;
    loaderEl.style.setProperty('--p', String(pct / 100));
    if (loaderPct) loaderPct.textContent = pct + '%';
    if (pct >= 100) loaderEl.classList.add('is-done');
  }
  // older Safari (before macOS 11) can't decode WebP at all: use the JPEG frames there
  var frameExt = null;
  function detectWebp() {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () { res(im.width > 0); };
      im.onerror = function () { res(false); };
      im.src = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
    }).then(function (ok) {
      frameExt = ok ? 'webp' : 'jpg';
      if (!ok) Object.keys(manifest.sets).forEach(function (k) {
        var s = manifest.sets[k];
        s.path = s.path.replace('/' + k + '/', '/' + k + '-jpg/'); s.ext = '.jpg';
      });
      return ok;
    });
  }
  function startSequence() {
    var set = setName();
    if (seq.set === set) return;
    seq.set = set; seq.token++;
    var token = seq.token, s = manifest.sets[set];
    seq.cache.forEach(release);
    seq.cache.clear(); inflight.clear();
    seq.count = s.count; seq.fw = s.width || (set === 'mobile' ? 720 : 1440); seq.fh = s.height || (set === 'mobile' ? 1280 : 810);
    seq.blobs = new Array(seq.count); seq.nLoaded = 0; seq.nReady = 0; seq.ready = false; seq.drawn = -1; seq.decoding = 0;
    seq.src = null; sizeCanvas();
    lastPct = -1;
    if (loaderEl) loaderEl.classList.remove('is-done');
    var startAt = Math.max(0, Math.min(seq.count - 1, Math.round(seq.want)));
    var order = loadOrder(seq.count, startAt), next = 0, active = 0, MAX = 6;
    function got(i, blob) {
      if (token !== seq.token) return;
      active--;
      if (blob) { seq.blobs[i] = blob; seq.nLoaded++; }
      progress();
      if (blob && (seq.drawn < 0 || Math.abs(i - seq.want) <= seq.cap)) pumpDecode();
      pump();
    }
    function pump() {
      while (active < MAX && next < order.length) {
        (function (i) {
          active++;
          try {
            fetch(frameUrl(set, i)).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { got(i, b); }, function () { got(i, null); });
          } catch (e) { got(i, null); }
        })(order[next++]);
      }
    }
    pump();
  }

  /* ================================================================== */
  /* Walkthrough: one rAF loop reads the scroll position and drives      */
  /* both the frames and the text. No pinning, no ScrollTrigger here.     */
  /* ================================================================== */
  var lenis = null;
  var jTop = 0, jSpan = 1, journeyEl = $('.journey'), stickEl = $('.journey__stick');
  function measureJourney() {
    jTop = journeyEl.getBoundingClientRect().top + window.scrollY;
    // stick is 100svh: a constant on iOS whether the URL bar shows or not
    jSpan = Math.max(1, journeyEl.offsetHeight - stickEl.offsetHeight);
  }

  var walk = { tl: null, p: -1, stages: [], rails: [], railIdx: -1, mask: '', cue: null, inWalk: null };
  var W = [[0, 0, 0.07, 0.115], [0.315, 0.35, 0.405, 0.435], [0.475, 0.51, 0.56, 0.59], [0.615, 0.65, 0.70, 0.73], [0.77, 0.805, 0.86, 0.89], [0.935, 0.97, 2, 2]];
  var railAt = [0, 0.25, 0.45, 0.6, 0.745, 0.91, 1.0001];

  function updateWalkUI(p) {
    if (walk.tl) walk.tl.progress(p);
    var idx = 0;
    for (var r = 0; r < 6; r++) if (p >= railAt[r]) idx = r;
    if (idx !== walk.railIdx) { walk.railIdx = idx; walk.rails.forEach(function (li) { li.classList.toggle('is-on', +li.getAttribute('data-rail') === idx); }); }
    var mask = '';
    for (var i = 0; i < walk.stages.length; i++) mask += (p >= W[i][0] && p <= W[i][3]) ? '1' : '0';
    if (mask !== walk.mask) { walk.mask = mask; walk.stages.forEach(function (st, i) { st.classList.toggle('is-active', mask[i] === '1'); }); }
    if (walk.cue) walk.cue.style.opacity = String(Math.max(0, 1 - p * 30));
  }

  function tick(time, dt) {
    var y = window.scrollY;
    var raw = (y - jTop) / jSpan;
    var p = raw < 0 ? 0 : raw > 1 ? 1 : raw;
    var inWalk = raw < 1.02;
    if (inWalk !== walk.inWalk) { walk.inWalk = inWalk; root.classList.toggle('in-walk', inWalk); }
    if (Math.abs(p - walk.p) > 0.00005) { walk.p = p; updateWalkUI(p); }
    if (!seq.count || !inWalk) return;
    var target = p * (seq.count - 1);
    if (touch) seq.cur = target; // phones: the frame follows the finger exactly
    else {
      var diff = target - seq.cur;
      seq.cur = Math.abs(diff) < 0.01 ? target : seq.cur + diff * (1 - Math.pow(1 - 0.18, (dt || 16.7) / 16.7));
    }
    var idx = Math.round(seq.cur);
    if (idx !== seq.want) { seq.dir = idx > seq.want ? 1 : -1; seq.want = idx; pumpDecode(); }
    if (seq.drawn !== idx) {
      var j = nearestDecoded(idx);
      if (j >= 0 && j !== seq.drawn) paint(j); // otherwise keep the last good frame on screen
    }
  }

  function initMotion() {
    var gsap = window.gsap, ScrollTrigger = window.ScrollTrigger;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    // smooth wheel scrolling on mouse/trackpad only; touch devices keep native scrolling
    if (finePointer && typeof window.Lenis === 'function') {
      lenis = new window.Lenis({ lerp: 0.12, smoothWheel: true, syncTouch: false });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    }
    gsap.ticker.lagSmoothing(0);

    try { seq.ctx = seq.canvas.getContext('2d', { alpha: false }); } catch (e) { seq.ctx = seq.canvas.getContext('2d'); }
    measureJourney();
    detectWebp().then(startSequence, startSequence);

    walk.stages = $$('.stage');
    walk.rails = [];
    walk.cue = $('.hero__scroll');
    var inners = walk.stages.map(function (s, i) { return i === 0 ? null : s.firstElementChild; });
    walk.stages.forEach(function (st, i) { if (i > 0) gsap.set(inners[i], { autoAlpha: 0 }); });

    // text timeline: positions are walk progress; driven by tick(), transform + opacity only
    var tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
    tl.to({}, { duration: 1 }, 0);
    walk.stages.forEach(function (st, i) {
      var w = W[i], inner = inners[i];
      if (i === 0) {
        tl.to($('.hero__mark'), { y: -90, autoAlpha: 0, duration: w[3] - w[2], ease: 'power1.in' }, w[2]);
        tl.to($$('.hero__copy, .hero__where, .hero__scroll'), { y: -30, autoAlpha: 0, duration: (w[3] - w[2]) * 0.8, ease: 'power1.in' }, w[2]);
        return;
      }
      var d = w[1] - w[0];
      tl.fromTo(inner, { autoAlpha: 0 }, { autoAlpha: 1, duration: d * 0.4 }, w[0]);
      tl.fromTo($('.stop__h', st), { y: 44 }, { y: 0, duration: d * 0.8, ease: 'power3.out' }, w[0]);
      tl.fromTo($$('.stop__p, .hero__actions', st), { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: d * 0.6, stagger: d * 0.1, ease: 'power2.out' }, w[0] + d * 0.3);
      if (w[2] < 1) tl.to(inner, { autoAlpha: 0, y: -36, duration: w[3] - w[2], ease: 'power1.in' }, w[2]);
    });
    walk.tl = tl;
    gsap.ticker.add(function (time, deltaTime) { tick(time, deltaTime); });

    // the hero arrives once, on load
    gsap.from('.word', { yPercent: 24, autoAlpha: 0, duration: 1.4, ease: 'expo.out' });
    gsap.from('.hero__phone .phone', { y: 70, autoAlpha: 0, duration: 1.6, ease: 'expo.out', delay: 0.15 });
    gsap.from($$('.hero__copy > *, .hero__where'), { y: 16, autoAlpha: 0, duration: 1, ease: 'expo.out', stagger: 0.08, delay: 0.5 });

    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || !lenis) return;
      var id = a.getAttribute('href');
      if (id === '#top' || id === '#') { e.preventDefault(); lenis.scrollTo(0); return; }
      var t = document.querySelector(id);
      if (!t) return;
      e.preventDefault();
      lenis.scrollTo(t, { offset: id === '#contact' ? -60 : 0 });
    });

    // only a WIDTH change (rotation, desktop resize) re-lays out; the iOS URL bar only changes height
    var lastW = window.innerWidth, rT = 0;
    function onWidth() {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      clearTimeout(rT);
      rT = setTimeout(function () {
        ScrollTrigger.refresh();
        measureJourney();
        if (sizeCanvas()) { var j = nearestDecoded(seq.want); if (j >= 0) paint(j); }
      }, 160);
    }
    window.addEventListener('resize', onWidth);
    window.addEventListener('orientationchange', onWidth);
    window.addEventListener('load', measureJourney);
    if (mqMobile.addEventListener) mqMobile.addEventListener('change', function () { measureJourney(); if (frameExt) startSequence(); });
  }

  /* ================================================================== */
  /* The work: every demo takes over the screen in its own look           */
  /* ================================================================== */
  var ITEMS = [];
  // each demo's real type and colours (from its live CSS); unknown demos fall back to work.json
  var LOOKS = {
    'alder-and-strop': { font: "'Big Shoulders Display'", weight: 800, cs: 'uppercase', track: '-0.01em', bg: '#0f0d0b', fg: '#f1e9dc', mute: '#9c907f', accent: '#ff4b2b', ink: '#1a0a06', radius: '999px', img: 'linear-gradient(160deg,#7a3b28,#1c1410)' },
    'fenwright': { font: "'Archivo'", weight: 800, cs: 'uppercase', stretch: '72%', track: '-0.02em', bg: '#0c0d0e', fg: '#efebe4', mute: '#8f8b85', accent: '#ff6b1a', ink: '#1d0b02', radius: '4px', img: 'linear-gradient(160deg,#5b5f63,#1b1e21)' },
    'marl-and-oak': { font: "'Instrument Serif'", weight: 400, cs: 'none', track: '-0.02em', bg: '#f3eee6', fg: '#221d18', mute: '#6f6458', accent: '#97462a', ink: '#fbf5ee', radius: '999px', img: 'linear-gradient(160deg,#d9cbb6,#a88f74)' },
    'saltbright': { font: "'Bricolage Grotesque'", weight: 800, cs: 'none', track: '-0.045em', bg: '#f6f8fb', fg: '#0d1726', mute: '#4a5566', accent: '#1f4fe0', ink: '#ffffff', radius: '14px', img: 'linear-gradient(160deg,#cfdcfa,#8fa9ee)' },
    'hollowmark': { font: "'Archivo'", weight: 850, cs: 'uppercase', stretch: '80%', track: '-0.02em', bg: '#0c0b0a', fg: '#ece5d8', mute: '#b3aa9b', accent: '#e0362a', ink: '#ffffff', radius: '2px', img: 'linear-gradient(160deg,#4b443a,#16130f)' },
    'umbra': { font: "'Archivo'", weight: 800, cs: 'uppercase', stretch: '125%', track: '-0.01em', bg: '#08090b', fg: '#eef1f4', mute: '#7f8893', accent: '#ffa51f', ink: '#1c1000', radius: '0px', img: 'linear-gradient(160deg,#2a2f36,#08090b)' },
    'marram-and-fold': { font: "'Bodoni Moda'", weight: 400, cs: 'none', track: '-0.02em', bg: '#f0ebe1', fg: '#16201b', mute: '#4b554e', accent: '#e8774c', ink: '#16201b', radius: '999px', img: 'linear-gradient(160deg,#9fae9a,#3d5247)' }
  };
  function lookOf(it) {
    var l = LOOKS[it.slug];
    if (l) return l;
    var p = it.palette || ['#111', '#222', '#eee', '#999', '#f0a43a'];
    return { font: 'var(--display)', weight: 800, cs: 'uppercase', track: '-0.03em', bg: p[0], fg: p[2], mute: p[3], accent: p[4], ink: '#111', radius: '999px', img: 'linear-gradient(160deg,' + p[1] + ',' + p[0] + ')' };
  }
  var DEMO_FONTS = 'https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@800&family=Archivo:wdth,wght@62..125,700..900&family=Instrument+Serif&family=Bricolage+Grotesque:wght@800&family=Bodoni+Moda:wght@400&display=swap';
  var fontsAsked = false;
  function loadDemoFonts() {
    if (fontsAsked) return; fontsAsked = true;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = DEMO_FONTS;
    l.onload = function () {
      // ask for every demo face now so they're decoded before anyone scrolls down, then fit once
      var faces = ['800 40px "Big Shoulders Display"', '800 40px Archivo', '40px "Instrument Serif"', '800 40px "Bricolage Grotesque"', '40px "Bodoni Moda"'];
      if (document.fonts && document.fonts.load) Promise.all(faces.map(function (f) { return document.fonts.load(f, 'Aa&'); })).then(fitAll, fitAll);
      else fitAll();
    };
    document.head.appendChild(l);
  }
  function host(u) { try { return new URL(u).host; } catch (e) { return u; } }
  var ARROW_UR = '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M5 11L11 5M6 5h5v5"/></svg>';

  function renderShowcase() {
    var box = $('#showcase'); if (!box || !ITEMS.length) return;
    box.innerHTML = ITEMS.map(function (it) {
      var L = lookOf(it);
      var vars = '--p-bg:' + L.bg + ';--p-fg:' + L.fg + ';--p-accent:' + L.accent + ';--p-accent-ink:' + L.ink + ';--p-font:' + L.font + ';--p-weight:' + L.weight + ';--p-case:' + L.cs + ';--p-track:' + L.track + ';font-stretch:' + (L.stretch || 'normal');
      return '<article class="panel" style="' + esc(vars) + '" data-slug="' + esc(it.slug) + '">' +
        '<h3 class="panel__name" data-fit style="font-stretch:' + esc(L.stretch || 'normal') + '">' + esc(it.title) + '</h3>' +
        '<div class="panel__stage">' +
          '<a class="browser" href="' + esc(it.url) + '" target="_blank" rel="noopener" aria-label="Open the ' + esc(it.title) + ' live demo (new tab)">' +
            '<span class="browser__bar" aria-hidden="true"><i></i><i></i><i></i><span>' + esc(host(it.url)) + '</span></span>' +
            '<span class="browser__view"><img src="' + esc(it.strip || it.image) + '" alt="' + esc(it.title) + ', ' + esc((it.type || '').toLowerCase()) + ': scrolling through the site" width="640" height="2400" loading="lazy" decoding="async"></span></a>' +
          '<a class="phone panel__phone" href="' + esc(it.url) + '" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"><span class="phone__screen"><img src="' + esc(it.mobile) + '" alt="" width="450" height="974" loading="lazy" decoding="async"></span></a>' +
        '</div>' +
        '<div class="panel__foot">' +
          '<p class="panel__meta"><b>' + esc(it.trade) + '</b><span>' + esc(it.style) + '</span><span class="panel__sw" aria-hidden="true">' + (it.palette || []).map(function (c) { return '<i style="background:' + esc(c) + '"></i>'; }).join('') + '</span></p>' +
          '<p class="panel__line">' + esc(it.special) + '</p>' +
          '<a class="panel__open" href="' + esc(it.url) + '" target="_blank" rel="noopener">Open live demo' + ARROW_UR + '</a>' +
        '</div></article>';
    }).join('');
    // one living moment per screen: the site scrolls inside its browser while its panel is in view
    if (!reduced && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('is-playing', e.isIntersecting); }); }, { threshold: 0.6 });
      $$('.panel', box).forEach(function (p) { io.observe(p); });
    }
  }

  // set big single-line type to exactly fill its box
  function fit(el) {
    var span = el.firstElementChild;
    if (!span || span.tagName !== 'SPAN') { el.innerHTML = '<span style="display:inline-block">' + el.innerHTML + '</span>'; span = el.firstElementChild; }
    el.style.fontSize = '100px';
    var avail = el.clientWidth, w = span.getBoundingClientRect().width;
    if (w > 0 && avail > 0) el.style.fontSize = Math.floor(100 * avail / w * 0.985) + 'px';
  }
  function fitHero() {
    var mark = $('.hero__mark'), back = $('.word--back'), front = $('.word--front');
    if (!mark || !back) return;
    var avail = mark.clientWidth - parseFloat(getComputedStyle(mark).paddingLeft) * 2;
    back.style.fontSize = '100px';
    var r = document.createRange(); r.selectNodeContents(back);
    var w = r.getBoundingClientRect().width;
    back.style.fontSize = '';
    if (w > 0 && avail > 0) mark.style.setProperty('--wsize', Math.floor(100 * avail / w * 0.99) + 'px');
  }
  function fitAll() { fitHero(); $$('[data-fit]').forEach(fit); }

  /* ================================================================== */
  /* Try it on: re-skin a sample site live                               */
  /* ================================================================== */
  function renderPicker() {
    var picker = $('#picker'), sample = $('#sample');
    if (!picker || !sample || !ITEMS.length) return;
    picker.innerHTML = ITEMS.map(function (it, i) {
      return '<button type="button" class="pick" role="radio" aria-checked="' + (i === 0 ? 'true' : 'false') + '" data-i="' + i + '" tabindex="' + (i === 0 ? 0 : -1) + '">' +
        '<span class="pick__sw" aria-hidden="true">' + [0, 2, 4].map(function (k) { return '<i style="background:' + esc((it.palette || [])[k] || '#333') + '"></i>'; }).join('') + '</span>' +
        '<span class="pick__t"><b>' + esc(it.style) + '</b><small>like ' + esc(it.title) + '</small></span></button>';
    }).join('');
    var btns = $$('.pick', picker), cur = 0;
    function apply(i, focus) {
      cur = i;
      var it = ITEMS[i], L = lookOf(it), s = sample.style;
      s.setProperty('--s-bg', L.bg); s.setProperty('--s-fg', L.fg); s.setProperty('--s-mute', L.mute);
      s.setProperty('--s-accent', L.accent); s.setProperty('--s-accent-ink', L.ink); s.setProperty('--s-font', L.font);
      s.setProperty('--s-weight', L.weight); s.setProperty('--s-case', L.cs); s.setProperty('--s-track', L.track);
      s.setProperty('--s-radius', L.radius); s.setProperty('--s-img', L.img);
      $$('.sample__h, .sample__brand', sample).forEach(function (el) { el.style.fontStretch = L.stretch || 'normal'; });
      btns.forEach(function (b, k) { var on = k === i; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
      if (focus) btns[i].focus();
    }
    picker.addEventListener('click', function (e) { var b = e.target.closest('.pick'); if (b) { loadDemoFonts(); apply(+b.getAttribute('data-i')); } });
    picker.addEventListener('keydown', function (e) {
      if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].indexOf(e.key) < 0) return;
      e.preventDefault();
      var dir = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
      apply((cur + dir + btns.length) % btns.length, true);
    });
    apply(0);
  }

  /* ================================================================== */
  /* Small pieces                                                        */
  /* ================================================================== */
  function initWins() {
    var ui = $('#ui'), feats = $$('.feat');
    if (!ui || !feats.length) return;
    feats[0].classList.add('is-on');
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var n = e.target.getAttribute('data-screen');
        ui.setAttribute('data-screen', n);
        feats.forEach(function (f) { f.classList.toggle('is-on', f === e.target); });
      });
    }, { rootMargin: '-48% 0px -48% 0px' });
    feats.forEach(function (f) { io.observe(f); });
  }
  function initCompare() {
    var c = $('#compare'), r = $('#compare-range'); if (!c || !r) return;
    if (mqMobile.matches) { r.value = 28; c.style.setProperty('--pos', '28%'); }
    var raf = 0;
    r.addEventListener('input', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; c.style.setProperty('--pos', r.value + '%'); });
    });
  }
  function initForm() {
    var f = $('#contact-form'); if (!f) return;
    var req = [['f-name', 'e-name'], ['f-business', 'e-business'], ['f-phone', 'e-phone']];
    function check(id) {
      var el = document.getElementById(id), ok = el.value.trim().length > (id === 'f-phone' ? 7 : 0);
      el.closest('.field').classList.toggle('is-invalid', !ok);
      el.setAttribute('aria-invalid', ok ? 'false' : 'true');
      return ok;
    }
    req.forEach(function (r) {
      var el = document.getElementById(r[0]);
      el.setAttribute('aria-describedby', r[1]);
      el.addEventListener('blur', function () { if (el.value) check(r[0]); });
      el.addEventListener('input', function () { if (el.closest('.field').classList.contains('is-invalid')) check(r[0]); });
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = req.filter(function (r) { return !check(r[0]); });
      if (bad.length) { document.getElementById(bad[0][0]).focus(); return; }
      $('.form__done', f).hidden = false; f.classList.add('is-done');
      if (lenis) lenis.scrollTo(f, { offset: -140 }); else f.scrollIntoView({ block: 'center' });
      f.reset();
    });
  }
  function onWidthFit() {
    var lw = window.innerWidth, t = 0;
    window.addEventListener('resize', function () {
      if (window.innerWidth === lw) return;
      lw = window.innerWidth; clearTimeout(t); t = setTimeout(fitAll, 150);
    });
  }

  /* ================================================================== */
  function boot() {
    var workP = fetch('work.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    Promise.all([loadManifest(), workP]).then(function (res) {
      ITEMS = (res[1] && res[1].items) || [];
      renderShowcase(); renderPicker();
      fitAll(); onWidthFit();
      // demo fonts load in idle time just after the opening has painted, never mid-scroll;
      // re-fitting the big type runs once when they arrive, while the visitor is still at the top
      var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 1); };
      window.addEventListener('load', function () { setTimeout(function () { idle(loadDemoFonts, { timeout: 2500 }); }, 900); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
      if (reduced) { detectWebp().then(paintStaticStages, paintStaticStages); }
      else initMotion();
      initWins(); initCompare(); initForm();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
