/* iSparkle preview: their before/after photos wiped clean on scroll, a clean meter, a price calculator from their price list, quote form. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduced = root.classList.contains('rm');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  if (!hasGsap) { reduced = true; root.classList.add('rm'); }
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------- the wipe ---------- */
  function initWipe() {
    var gsap = window.gsap, ST = window.ScrollTrigger;
    gsap.registerPlugin(ST);
    var lenis = null;
    if (typeof window.Lenis === 'function' && fine) {
      lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false });
      root.classList.add('lenis'); lenis.on('scroll', ST.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); }); gsap.ticker.lagSmoothing(0);
      $$('a[href^="#"]').forEach(function (a) { a.addEventListener('click', function (e) { var id = a.getAttribute('href'); if (id.length < 2) return; var t = document.querySelector(id); if (!t) return; e.preventDefault(); lenis.scrollTo(id === '#top' ? 0 : t); }); });
    }
    var scenes = $$('.scene'), caps = $$('.cap'), blade = $('.blade'), pct = $('#pct'), bar = $('#pbar');
    // each scene: [start, end] of its wipe in overall progress
    var R = [[.04, .27], [.38, .6], [.7, .9]];
    var CAP = [[0, .3], [.33, .63], [.66, 1.01]];
    var shown = -1, last = '';
    function setScene(i) {
      if (i === shown) return; shown = i;
      scenes.forEach(function (s, j) { s.classList.toggle('is-on', j === i); });
    }
    ST.create({ trigger: '.wipe', start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: function (s) {
      var p = s.progress, i = p < .33 ? 0 : p < .66 ? 1 : 2;
      setScene(i);
      var w = clamp((p - R[i][0]) / (R[i][1] - R[i][0]), 0, 1);
      $('.a', scenes[i]).style.clipPath = 'inset(0 0 0 ' + ((1 - w) * 100).toFixed(2) + '%)';
      blade.style.transform = 'translateX(' + ((1 - w) * window.innerWidth).toFixed(1) + 'px)';
      blade.style.opacity = (w > 0.005 && w < 0.995) ? 1 : 0;
      var v = String(Math.round(w * 100)); if (v !== last) { pct.textContent = v; last = v; }
      bar.style.transform = 'scaleX(' + w + ')';
      caps.forEach(function (c, j) {
        var a = CAP[j], fadeIn = clamp((p - a[0]) / .04, 0, 1), fadeOut = clamp((a[1] - p) / .04, 0, 1), o = j === 0 ? fadeOut : Math.min(fadeIn, fadeOut);
        c.style.visibility = o > 0.01 ? 'visible' : 'hidden'; c.style.opacity = o; c.style.transform = 'translateY(' + ((1 - o) * 20).toFixed(1) + 'px)';
      });
    } });
    gsap.from('.cap[data-c="0"] > *', { y: 30, autoAlpha: 0, duration: 1.2, stagger: .1, ease: 'expo.out', delay: .2 });
    gsap.from('.five__n b', { yPercent: 40, autoAlpha: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.five', start: 'top 75%', once: true } });
    gsap.from('.five .stars svg', { scale: 0, rotate: -90, duration: .8, stagger: .08, ease: 'back.out(2)', scrollTrigger: { trigger: '.five', start: 'top 70%', once: true } });
    window.addEventListener('load', function () { ST.refresh(); });
  }

  /* ---------- price calculator (their published prices) ---------- */
  function initCalc() {
    var st = { t: 'home', hours: 3, often: 'Weekly', dbl: 1, sgl: 0, stairs: 0, living: 1 };
    var tabs = $$('.calc__tabs button'), panes = $$('.calc__p');
    var k = $('#r-k'), v = $('#r-v'), s = $('#r-s'), n = $('#r-n'), go = $('#r-go');
    var MAX = { hours: 12, dbl: 6, sgl: 6, stairs: 4, living: 4 }, MIN = { hours: 2 };
    function money(x) { return '£' + (x % 1 ? x.toFixed(2) : String(x)); }
    function render() {
      $$('[data-o]').forEach(function (o) { o.textContent = st[o.getAttribute('data-o')]; });
      if (st.t === 'home') {
        k.textContent = 'Domestic cleaning, ' + st.often.toLowerCase();
        v.textContent = money(21 * st.hours); s.textContent = '+ VAT ' + (st.often === 'One-off' ? 'for the visit' : 'per visit');
        n.textContent = '£21 per hour plus VAT, at a time that suits you: daily, weekly, fortnightly or monthly.'; go.setAttribute('data-job', 'Domestic');
      } else if (st.t === 'carpet') {
        var raw = st.dbl * 32.5 + st.sgl * 22 + st.stairs * 27.5 + st.living * 35, tot = Math.max(50, raw);
        k.textContent = 'Carpet cleaning, guideline';
        v.textContent = (st.living ? 'from ' : '') + money(tot); s.textContent = raw < 50 ? 'minimum charge applies' : 'guideline price';
        n.textContent = 'Guideline prices only, subject to a minimum charge of £50. Call for a free, accurate quote.'; go.setAttribute('data-job', 'Carpets');
      } else if (st.t === 'oven') {
        k.textContent = 'Oven cleaning'; v.textContent = 'from £55'; s.textContent = 'discounted with an end of tenancy clean';
        n.textContent = 'Specially discounted rates when booked and carried out at the same time as an end of tenancy clean.'; go.setAttribute('data-job', 'Oven');
      } else {
        k.textContent = 'End of tenancy'; v.textContent = 'Free quote'; s.textContent = 'priced by property';
        n.textContent = 'Based on bedrooms, bathrooms, reception rooms and condition. We\'ll get you a quote as soon as we can.'; go.setAttribute('data-job', 'End of tenancy');
      }
      v.parentNode.classList.toggle('is-text', st.t === 'eot');
    }
    tabs.forEach(function (b) { b.addEventListener('click', function () { st.t = b.getAttribute('data-t'); tabs.forEach(function (x) { x.setAttribute('aria-selected', x === b); }); panes.forEach(function (p) { p.hidden = p.getAttribute('data-p') !== st.t; }); render(); }); });
    $$('.step button').forEach(function (b) { b.addEventListener('click', function () { var key = b.getAttribute('data-k'), d = +b.getAttribute('data-d'); st[key] = clamp(st[key] + d, MIN[key] || 0, MAX[key]); render(); }); });
    $$('#often button').forEach(function (b) { b.addEventListener('click', function () { st.often = b.textContent; $$('#often button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); render(); }); });
    render();
  }

  /* ---------- quote form (preview: nothing is sent) ---------- */
  function initForm() {
    var f = $('#qform'), done = $('#done'), je = $('#j-err');
    document.addEventListener('click', function (e) { var a = e.target.closest('[data-job]'); if (!a) return; var r = f.querySelector('input[value="' + a.getAttribute('data-job') + '"]'); if (r) { r.checked = true; je.classList.remove('show'); } });
    var rules = { name: function (x) { return x.trim().length >= 2; }, phone: function (x) { return /^(\+44|0044|0)\d{9,10}$/.test(x.replace(/[\s().-]/g, '')); }, postcode: function (x) { return /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(x.trim()); } };
    function check(el) { var ok = rules[el.name](el.value); el.closest('.qf__f').classList.toggle('bad', !ok); el.setAttribute('aria-invalid', String(!ok)); return ok; }
    Object.keys(rules).forEach(function (nm) { var el = f.elements[nm]; el.addEventListener('blur', function () { if (el.value) check(el); }); el.addEventListener('input', function () { if (el.closest('.qf__f').classList.contains('bad')) check(el); }); });
    f.addEventListener('change', function (e) { if (e.target.name === 'job') je.classList.remove('show'); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var first = null, j = !!f.querySelector('input[name=job]:checked');
      je.classList.toggle('show', !j); if (!j) first = f.querySelector('input[name=job]');
      Object.keys(rules).forEach(function (nm) { if (!check(f.elements[nm]) && !first) first = f.elements[nm]; });
      if (first) { first.focus(); done.classList.remove('show'); return; }
      f.elements.postcode.value = f.elements.postcode.value.trim().toUpperCase(); done.classList.add('show');
    });
  }

  initForm(); initCalc();
  if (!reduced) initWipe(); else $$('.scene .a').forEach(function (a) { a.style.clipPath = 'none'; });
})();
