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
   * Every frame is downloaded up front and kept compressed (Blobs, ~1.3 MB on phones).
   * Only a small sliding window of decoded ImageBitmaps lives around the playhead
   * (phones 12, desktop 12), decoded ahead in the scroll direction; frames that leave the
   * window are closed. Phones decode straight to canvas size (crop + scale once, 1:1 blits)
   * and only start scrubbing once every frame has downloaded. The canvas only ever draws a
   * ready frame and is never cleared: if the exact frame isn't decoded yet, the nearest is.
   */
  var canBitmap = typeof window.createImageBitmap === 'function';
  var seq = {
    canvas: $('#seq'), ctx: null, set: null, mode: 'window', crop: false, count: 0, fw: 0, fh: 0,
    blobs: [], cache: new Map(), decoding: 0, token: 0, nLoaded: 0, nReady: 0, ready: false,
    cur: 0, want: 0, drawn: -1, dir: 1, rect: null, cap: 14, cw: 0, ch: 0
  };
  window.__seq = seq; // read-only handle for the verification scripts

  function sizeCanvas() {
    var c = seq.canvas;
    var dpr = mqMobile.matches ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (w === c.width && h === c.height && seq.rect) return false;
    c.width = w; c.height = h; seq.cw = w; seq.ch = h;
    var s = Math.max(w / seq.fw, h / seq.fh), dw = Math.round(seq.fw * s), dh = Math.round(seq.fh * s);
    var ax = seq.set === 'desktop' ? 0.62 : 0.5; // desktop frames are composed right of centre
    seq.rect = [Math.round((w - dw) * ax), Math.round((h - dh) / 2), dw, dh];
    seq.drawn = -1;
    return true;
  }
  function paint(i) {
    var bm = seq.cache.get(i);
    if (!bm) return;
    if (bm.width === seq.cw && bm.height === seq.ch) seq.ctx.drawImage(bm, 0, 0);
    else { var r = seq.rect; seq.ctx.drawImage(bm, r[0], r[1], r[2], r[3]); }
    seq.drawn = i;
  }
  function nearestDecoded(i) {
    if (seq.cache.has(i)) return i;
    for (var d = 1; d < seq.count; d++) {
      if (seq.cache.has(i - d)) return i - d;
      if (seq.cache.has(i + d)) return i + d;
    }
    return -1;
  }
  function evict() {
    if (seq.cache.size <= seq.cap) return;
    var keys = Array.from(seq.cache.keys()).sort(function (a, b) { return Math.abs(b - seq.want) - Math.abs(a - seq.want); });
    while (seq.cache.size > seq.cap && keys.length) {
      var k = keys.shift();
      if (k === seq.drawn) continue; // never drop the frame on screen
      var bm = seq.cache.get(k);
      if (bm && bm.close) bm.close();
      seq.cache.delete(k);
    }
  }
  // decode one frame; on phones straight to canvas size (crop + scale once, then 1:1 blits)
  function decodeBlob(blob) {
    if (!canBitmap) {
      var url = URL.createObjectURL(blob), img = new Image();
      img.src = url;
      return (img.decode ? img.decode() : new Promise(function (r) { img.onload = r; })).then(function () { return img; });
    }
    if (seq.crop && seq.rect) {
      var r = seq.rect, sx = -r[0] * seq.fw / r[2], sy = -r[1] * seq.fh / r[3], sw = seq.cw * seq.fw / r[2], sh = seq.ch * seq.fh / r[3];
      try {
        return createImageBitmap(blob, Math.round(sx), Math.round(sy), Math.round(sw), Math.round(sh), { resizeWidth: seq.cw, resizeHeight: seq.ch, resizeQuality: 'high' })
          .catch(function () { return createImageBitmap(blob); });
      } catch (e) { return createImageBitmap(blob); }
    }
    return createImageBitmap(blob);
  }
  var inflight = new Set();
  function decode(i) {
    var token = seq.token, blob = seq.blobs[i];
    inflight.add(i); seq.decoding++;
    decodeBlob(blob).then(function (bm) { done(bm); }, function () { done(null); });
    function done(bm) {
      inflight.delete(i); seq.decoding--;
      if (token !== seq.token) { if (bm && bm.close) bm.close(); return; }
      if (bm) { seq.cache.set(i, bm); seq.nReady++; evict(); }
      progress();
      pumpDecode();
    }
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
  function loadOrder(n) {
    var order = [], seen = new Uint8Array(n);
    [16, 8, 4, 2, 1].forEach(function (step) { for (var i = 0; i < n; i += step) if (!seen[i]) { seen[i] = 1; order.push(i); } });
    if (!seen[n - 1]) order.push(n - 1);
    return order;
  }
  var loaderEl = $('.loader'), loaderPct = $('.loader b'), lastPct = -1;
  function progress() {
    var pct = Math.min(100, Math.round(seq.nLoaded / seq.count * 100));
    if (seq.nLoaded >= seq.count && !seq.ready) { seq.ready = true; pumpDecode(); }
    if (pct === lastPct || !loaderEl) return;
    lastPct = pct;
    loaderEl.style.setProperty('--p', String(pct / 100));
    if (loaderPct) loaderPct.textContent = pct + '%';
    if (pct >= 100) loaderEl.classList.add('is-done');
  }
  function startSequence() {
    var set = setName();
    if (seq.set === set) return;
    seq.set = set; seq.token++;
    var token = seq.token, s = manifest.sets[set];
    seq.cache.forEach(function (bm) { if (bm && bm.close) bm.close(); });
    seq.cache.clear(); inflight.clear();
    seq.mode = 'window'; seq.crop = set === 'mobile';
    seq.count = s.count; seq.fw = s.width || (set === 'mobile' ? 720 : 1440); seq.fh = s.height || (set === 'mobile' ? 1280 : 810);
    seq.blobs = new Array(seq.count); seq.nLoaded = 0; seq.nReady = 0; seq.ready = false; seq.drawn = -1; seq.decoding = 0;
    seq.cap = 12;
    seq.rect = null; sizeCanvas();
    lastPct = -1;
    if (loaderEl) loaderEl.classList.remove('is-done');
    var order = loadOrder(seq.count), next = 0, active = 0, MAX = 6;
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
          fetch(frameUrl(set, i)).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { got(i, b); }, function () { got(i, null); });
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
    if (seq.crop && !seq.ready) {
      if (seq.drawn < 0 && seq.cache.has(0)) paint(0); // first frame under the loading overlay
      return;
    }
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

    seq.ctx = seq.canvas.getContext('2d', { alpha: false });
    measureJourney();
    startSequence();

    walk.stages = $$('.stage');
    walk.rails = $$('[data-rail]');
    walk.cue = $('.scroll-cue');
    var inners = walk.stages.map(function (s) { return $('.stage__inner', s); });
    walk.stages.forEach(function (st, i) { if (i > 0) gsap.set(inners[i], { autoAlpha: 0 }); });

    // text timeline: positions are walk progress; driven by tick(), transform + opacity only
    var tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
    tl.to({}, { duration: 1 }, 0);
    walk.stages.forEach(function (st, i) {
      var w = W[i], inner = inners[i];
      var lines = $$('.ln > span', st);
      var rest = $$('.lede, .chips, .stage__actions', st);
      if (i > 0) {
        var d = w[1] - w[0];
        tl.fromTo(inner, { autoAlpha: 0 }, { autoAlpha: 1, duration: d * 0.4 }, w[0]);
        tl.fromTo(lines, { yPercent: 110 }, { yPercent: 0, duration: d * 0.8, stagger: d * 0.12, ease: 'power3.out' }, w[0]);
        tl.fromTo(rest, { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: d * 0.6, stagger: d * 0.1, ease: 'power2.out' }, w[0] + d * 0.3);
      }
      if (w[2] < 1) tl.to(inner, { autoAlpha: 0, y: -36, duration: w[3] - w[2], ease: 'power1.in' }, w[2]);
    });
    walk.tl = tl;
    gsap.ticker.add(function (time, deltaTime) { tick(time, deltaTime); });

    gsap.from($$('.stage[data-stage="0"] .ln > span'), { yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: 0.09, delay: 0.2 });
    gsap.from($$('.stage[data-stage="0"] .lede, .stage[data-stage="0"] .stage__actions, .scroll-cue, .rail'), { autoAlpha: 0, y: 16, duration: 1, ease: 'expo.out', stagger: 0.08, delay: 0.6 });

    ScrollTrigger.create({ trigger: '.journey', start: 'bottom 72px', end: 'max', onToggle: function (self) { $('.site-header').classList.toggle('is-solid', self.isActive); } });
    ScrollTrigger.create({ trigger: '#contact', start: 'top 80%', end: 'bottom 20%', onToggle: function (self) { var b = $('.mbar'); if (b) b.classList.toggle('is-hidden', self.isActive); } });

    $$('[data-lines]').forEach(function (h) {
      var spans = $$('.ln > span', h);
      gsap.set(spans, { yPercent: 110 });
      ScrollTrigger.create({ trigger: h, start: 'top 88%', once: true, onEnter: function () { gsap.to(spans, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08 }); } });
    });

    var tlEl = $('#timeline');
    if (tlEl) ScrollTrigger.create({ trigger: tlEl, start: 'top 70%', end: 'bottom 60%', scrub: true, onUpdate: function (self) { tlEl.style.setProperty('--tl', self.progress.toFixed(3)); } });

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
        if (seq.crop) { seq.set = null; startSequence(); } // re-decode at the new canvas size
        else if (sizeCanvas()) { var j = nearestDecoded(seq.want); if (j >= 0) paint(j); }
      }, 160);
    }
    window.addEventListener('resize', onWidth);
    window.addEventListener('orientationchange', onWidth);
    window.addEventListener('load', measureJourney);
    if (mqMobile.addEventListener) mqMobile.addEventListener('change', function () { measureJourney(); startSequence(); });
  }

  /* ================================================================== */
  /* Work, styles and phones from work.json                              */
  /* ================================================================== */
  var ITEMS = [];
  function host(u) { try { return new URL(u).host; } catch (e) { return u; } }
  function swatches(p, n) { return '<span class="swatches" aria-hidden="true">' + (p || []).slice(0, n || 4).map(function (c) { return '<i style="background:' + esc(c) + '"></i>'; }).join('') + '</span>'; }

  function renderWork() {
    var grid = $('#work-grid'), filters = $('#work-filters');
    if (!grid || !ITEMS.length) return;
    var html = ITEMS.map(function (it) {
      return '<article class="wcard" data-trade="' + esc(it.trade) + '" data-slug="' + esc(it.slug) + '">' +
        '<a class="device" href="' + esc(it.url) + '" target="_blank" rel="noopener" data-cursor="Open" aria-label="Open the ' + esc(it.title) + ' live demo (new tab)">' +
          '<span class="device__bar" aria-hidden="true"><span class="device__dots"><i></i><i></i><i></i></span><span class="device__url">' + esc(host(it.url)) + '</span></span>' +
          '<span class="device__view"><img src="' + esc(it.strip || it.image) + '" alt="' + esc(it.title) + ', ' + esc((it.type || '').toLowerCase()) + ': a scrolling preview of the site" width="640" height="2400" loading="lazy" decoding="async"></span>' +
          '<span class="device__hint" aria-hidden="true">Scrolling preview &middot; click to open</span>' +
        '</a>' +
        '<div class="wcard__meta">' +
          '<div><h3 class="wcard__title">' + esc(it.title) + '</h3>' +
          '<p class="wcard__tags"><span>' + esc(it.trade) + '</span><span class="style-tag">' + swatches(it.palette, 4) + esc(it.style) + '</span></p></div>' +
          '<a class="btn btn--ghost btn--sm wcard__open" href="' + esc(it.url) + '" target="_blank" rel="noopener">Open the live demo' + ARROW + '</a>' +
          '<p class="wcard__special">' + esc(it.special) + '</p>' +
        '</div></article>';
    });
    html.push('<article class="wcard wcard--next" data-trade="*">' +
      '<a class="device" href="#contact" data-cursor="Free"><span class="device__bar" aria-hidden="true"><span class="device__dots"><i></i><i></i><i></i></span><span class="device__url">yourbusiness.co.uk</span></span>' +
      '<span class="device__view"><span class="next-art">' + MARK + '<p>Your business,<br><em>next.</em></p></span></span></a>' +
      '<div class="wcard__meta"><div><h3 class="wcard__title">Yours</h3><p class="wcard__tags"><span>Any trade</span><span class="style-tag">Made for you</span></p></div>' +
      '<a class="btn btn--primary btn--sm wcard__open" href="#contact">Get a free preview</a>' +
      '<p class="wcard__special">Tell me about your business and I&rsquo;ll build a preview of yours, free.</p></div></article>');
    grid.innerHTML = html.join('');

    var trades = [];
    ITEMS.forEach(function (it) { if (trades.indexOf(it.trade) < 0) trades.push(it.trade); });
    filters.insertAdjacentHTML('beforeend', trades.map(function (t) { return '<button type="button" class="filter" aria-pressed="false" data-filter="' + esc(t) + '">' + esc(t) + '</button>'; }).join(''));
    filters.addEventListener('click', function (e) {
      var b = e.target.closest('.filter'); if (!b) return;
      setFilter(b.getAttribute('data-filter'));
    });

    // scrolling previews: hover on desktop, in-view autoplay on touch (transform only)
    var devices = $$('.wcard:not(.wcard--next) .device', grid);
    if (reduced) return;
    if (finePointer) {
      devices.forEach(function (d) {
        d.addEventListener('mouseenter', function () { d.classList.add('is-playing'); });
        d.addEventListener('mouseleave', function () { d.classList.remove('is-playing'); });
        d.addEventListener('focus', function () { d.classList.add('is-playing'); });
        d.addEventListener('blur', function () { d.classList.remove('is-playing'); });
      });
    } else if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { e.target.classList.toggle('is-playing', e.isIntersecting); });
      }, { rootMargin: '-35% 0px -35% 0px' });
      devices.forEach(function (d) { io.observe(d); });
    }
  }
  function setFilter(f) {
    $$('#work-filters .filter').forEach(function (b) {
      var on = b.getAttribute('data-filter') === f;
      b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('#work-grid .wcard').forEach(function (c) {
      var t = c.getAttribute('data-trade');
      c.hidden = !(f === 'all' || t === f || t === '*');
    });
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
  }

  function renderStyles() {
    var ribbon = $('#ribbon'), panel = $('#style-panel');
    if (!ribbon || !ITEMS.length) return;
    ribbon.innerHTML = ITEMS.map(function (it, i) {
      return '<button type="button" class="ribbon__item" role="tab" id="style-tab-' + i + '" aria-selected="false" aria-controls="style-panel" data-i="' + i + '" tabindex="-1">' +
        '<span class="ribbon__bands" aria-hidden="true">' + (it.palette || []).map(function (c) { return '<i style="background:' + esc(c) + '"></i>'; }).join('') + '</span>' +
        '<span class="ribbon__label">' + esc(it.style) + '</span></button>';
    }).join('');
    var tabs = $$('.ribbon__item', ribbon), cur = -1;
    function show(i, focus, quiet) {
      if (i === cur) return;
      cur = i;
      tabs.forEach(function (t, k) { var on = k === i; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; });
      if (focus) tabs[i].focus();
      var it = ITEMS[i];
      var words = String(it.style).split(' '), last = words.pop();
      var html =
        '<div class="sp__info">' +
          '<h3 class="sp__name">' + esc(words.join(' ')) + (words.length ? ' ' : '') + '<em>' + esc(last) + '</em></h3>' +
          '<p class="sp__for">Worn by <b>' + esc(it.title) + '</b>, a ' + esc((it.type || '').toLowerCase()) + '.</p>' +
          '<div class="sp__block"><p class="sp__label">Palette</p><div class="sp__pal">' + (it.palette || []).map(function (c) { return '<div><i style="background:' + esc(c) + '"></i><code>' + esc(c.toUpperCase()) + '</code></div>'; }).join('') + '</div></div>' +
          '<div class="sp__block"><p class="sp__label">Type pairing</p><div class="sp__fonts"><span><b>Headlines</b> &nbsp;' + esc(it.fonts && it.fonts.display) + '</span><span><b>Text</b> &nbsp;' + esc(it.fonts && it.fonts.body) + '</span></div></div>' +
          '<div class="sp__actions"><a class="btn btn--primary btn--sm" href="' + esc(it.url) + '" target="_blank" rel="noopener">Open the live demo' + ARROW + '</a>' +
          '<button type="button" class="btn btn--ghost btn--sm" data-find="' + esc(it.trade) + '">Find it in the work</button></div>' +
        '</div>' +
        '<div class="sp__visual">' +
          '<div class="sp__type"><img src="' + esc(it.specimen) + '" alt="' + esc(it.title) + ' type specimen in ' + esc(it.fonts && it.fonts.display) + '" width="800" height="440" loading="lazy"></div>' +
          '<a class="phone sp__phone" href="' + esc(it.url) + '" target="_blank" rel="noopener" data-cursor="Open" aria-label="Open the ' + esc(it.title) + ' live demo (new tab)"><span class="phone__screen"><img src="' + esc(it.mobile) + '" alt="' + esc(it.title) + ' on a phone" width="450" height="974" loading="lazy"></span></a>' +
        '</div>';
      panel.setAttribute('aria-labelledby', 'style-tab-' + i);
      if (reduced || !panel.innerHTML) { panel.innerHTML = html; }
      else {
        panel.classList.add('is-swapping');
        setTimeout(function () { panel.innerHTML = html; requestAnimationFrame(function () { panel.classList.remove('is-swapping'); }); }, 200);
      }
      if (!quiet) $$('#work-grid .wcard').forEach(function (c) { c.classList.toggle('is-match', c.getAttribute('data-slug') === it.slug); });
    }
    ribbon.addEventListener('click', function (e) { var b = e.target.closest('.ribbon__item'); if (b) show(+b.getAttribute('data-i')); });
    ribbon.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      show((cur + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length, true);
    });
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('[data-find]'); if (!b) return;
      setFilter(b.getAttribute('data-find'));
      var w = $('#work');
      if (lenis) lenis.scrollTo(w); else w.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    });
    show(0, false, true);
  }

  function renderPhones() {
    var row = $('#phone-row'); if (!row || !ITEMS.length) return;
    var slugs = (row.getAttribute('data-slugs') || '').split(',');
    var pick = slugs.map(function (s) { return ITEMS.filter(function (i) { return i.slug === s; })[0]; }).filter(Boolean);
    if (pick.length < 3) pick = ITEMS.slice(0, 3);
    row.innerHTML = pick.map(function (it) {
      return '<a class="phone-card" href="' + esc(it.url) + '" target="_blank" rel="noopener" data-cursor="Open">' +
        '<span class="phone"><span class="phone__screen"><img src="' + esc(it.mobile) + '" alt="' + esc(it.title) + ' on a phone" width="450" height="974" loading="lazy" decoding="async"></span></span>' +
        '<span class="phone-card__label"><b>' + esc(it.title) + '</b>' + esc(it.trade) + ' &middot; ' + esc(it.style) + '</span></a>';
    }).join('');
  }

  /* ================================================================== */
  /* Small pieces                                                        */
  /* ================================================================== */
  function initWins() {
    var wins = $$('.win');
    if (reduced || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('is-live', e.isIntersecting); }); }, { threshold: 0.25 });
    wins.forEach(function (w) { io.observe(w); });
  }
  function initCompare() {
    var c = $('#compare'), r = $('#compare-range'); if (!c || !r) return;
    if (mqMobile.matches) { r.value = 24; c.style.setProperty('--pos', '24%'); }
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
      var done = $('.form__done', f);
      done.hidden = false; f.classList.add('is-done');
      if (lenis) lenis.scrollTo(f, { offset: -100 }); else f.scrollIntoView({ block: 'center' });
      f.reset();
    });
  }
  function initCursor() {
    if (reduced || !finePointer) return;
    var el = $('.cursor'), dot = $('span', el);
    root.classList.add('has-cursor');
    var x = -100, y = -100, cx = -100, cy = -100;
    window.gsap.ticker.add(function () {
      if (Math.abs(x - cx) < 0.1 && Math.abs(y - cy) < 0.1) return;
      cx += (x - cx) * 0.22; cy += (y - cy) * 0.22;
      el.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
    });
    window.addEventListener('pointermove', function (e) { x = e.clientX; y = e.clientY; }, { passive: true });
    document.addEventListener('pointerover', function (e) {
      var t = e.target.closest && e.target.closest('[data-cursor], a, button, summary, input, textarea');
      el.classList.remove('is-big', 'is-text');
      dot.textContent = '';
      if (!t) return;
      if (t.matches('input:not([type=range]), textarea')) { el.classList.add('is-text'); return; }
      if (t.matches('.compare__range')) { el.classList.add('is-big'); dot.textContent = 'Drag'; return; }
      el.classList.add('is-big');
      dot.textContent = t.getAttribute('data-cursor') || '';
    });
  }
  function reducedHeader() {
    var hdr = $('.site-header'), j = $('.journey');
    var onS = function () { hdr.classList.toggle('is-solid', j.getBoundingClientRect().bottom < 72); };
    window.addEventListener('scroll', onS, { passive: true }); onS();
  }

  /* ================================================================== */
  function boot() {
    var workP = fetch('work.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    Promise.all([loadManifest(), workP]).then(function (res) {
      ITEMS = (res[1] && res[1].items) || [];
      renderWork(); renderStyles(); renderPhones();
      if (reduced) { paintStaticStages(); reducedHeader(); }
      else initMotion();
      initWins(); initCompare(); initForm(); initCursor();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
