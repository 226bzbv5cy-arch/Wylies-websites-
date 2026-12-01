/* Wylie's Websites: hero film, live showcase, try-it-on, and the small pieces. No scroll-linked JS:
   everything that reacts to scrolling uses IntersectionObserver. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduced = root.classList.contains('rm');
  var mqMobile = window.matchMedia('(max-width: 860px)');
  var lenis = null; // native scrolling everywhere
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ================================================================== */
  /* Hero film                                                           */
  /* ================================================================== */
  function initHero() {
    var v = $('#hero-video'); if (!v) return;
    var poster = mqMobile.matches ? 'assets/video/poster-mobile.jpg' : 'assets/video/poster-desktop.jpg';
    v.setAttribute('poster', poster);
    if (reduced) { try { v.pause(); v.removeAttribute('autoplay'); v.preload = 'none'; } catch (e) {} return; }
    // browsers that ignore <source media>: make sure phones get the phone cut
    try {
      if (mqMobile.matches && v.currentSrc && v.currentSrc.indexOf('desktop') > -1) {
        v.src = (v.canPlayType('video/mp4') ? 'assets/video/walk-mobile.mp4' : 'assets/video/walk-mobile.webm'); v.load();
      }
    } catch (e) {}
    var play = function () { var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    // the film only plays while the hero is on screen
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) play(); else v.pause(); }); }, { threshold: 0.05 }).observe(v);
    } else play();
    document.addEventListener('visibilitychange', function () { if (document.hidden) v.pause(); });
  }

  function initStops() {
    var secs = $$('.stopsec');
    if (reduced || !('IntersectionObserver' in window)) { secs.forEach(function (s) { s.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { threshold: 0.35 });
    secs.forEach(function (s) { io.observe(s); });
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
    initHero(); initStops();
    workP.then(function (data) {
      ITEMS = (data && data.items) || [];
      renderShowcase(); renderPicker();
      fitAll(); onWidthFit();
      // demo fonts load in idle time just after the opening has painted, never mid-scroll;
      // re-fitting the big type runs once when they arrive, while the visitor is still at the top
      var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 1); };
      window.addEventListener('load', function () { setTimeout(function () { idle(loadDemoFonts, { timeout: 2500 }); }, 900); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
      initWins(); initCompare(); initForm();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
