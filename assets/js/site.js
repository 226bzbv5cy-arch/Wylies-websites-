/* Wylie's Websites v3. Native scroll, no libraries.
   - hero: the phone in the I cycles through the seven demo reels (only this reel preloads)
   - work: each demo's videos load near the viewport, play only while visible
   - one reveal per demo, desktop pointer tilt on the device pair
   - before/after slider, contact form (same behaviour as v2: validate, confirm, reset) */
(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SMALL = window.matchMedia('(max-width: 860px)').matches;
  var v = document.createElement('video');
  var EXT = v.canPlayType('video/webm; codecs="vp9"') === 'probably' && !/^((?!chrome|android).)*safari/i.test(navigator.userAgent) ? 'webm' : 'mp4';
  var VDIR = 'assets/video/';
  var paused = RM; // the visitor's pause choice for all reels
  var scrolling = false; // reels hold their frame while the page moves, so scrolling never competes with video decode

  var DEMOS = [
    { slug: 'umbra', name: 'Umbra, car detailers', url: 'https://umbra-detailing-concept.netlify.app' },
    { slug: 'alder-and-strop', name: 'Alder & Strop, barbers', url: 'https://alder-and-strop-concept.netlify.app' },
    { slug: 'fenwright', name: 'Fenwright, builders', url: 'https://fenwright-builders-concept.netlify.app' },
    { slug: 'marram-and-fold', name: 'Marram & Fold, estate agents', url: 'https://marram-and-fold-concept.netlify.app' },
    { slug: 'hollowmark', name: 'Hollowmark, tattoo studio', url: 'https://hollowmark-tattoo-concept.netlify.app' },
    { slug: 'saltbright', name: 'Saltbright, cleaners', url: 'https://saltbright-cleaning-concept.netlify.app' },
    { slug: 'marl-and-oak', name: 'Marl & Oak, bathrooms', url: 'https://marl-and-oak-concept.netlify.app' }
  ];

  /* ---------------- hero reel ---------------- */
  function initHero() {
    var phone = $('#hero-phone'); if (!phone) return;
    var vids = $$('video.reel', phone), poster = $('.reel__poster', phone);
    var nameEl = $('#now-name'), linkEl = $('#now-link');
    var i = 0, cur = 0, visible = true, started = false;
    function src(n) { return VDIR + DEMOS[n].slug + '-p-sm.' + EXT; }
    function label(n) { nameEl.textContent = DEMOS[n].name; linkEl.href = DEMOS[n].url; }
    vids[0].src = src(0);
    function next() {
      var a = vids[cur], b = vids[1 - cur], n = (i + 1) % DEMOS.length;
      if (b.getAttribute('src') !== src(n)) { b.src = src(n); }
      var go = function () {
        b.currentTime = 0;
        var p = b.play(); if (p && p.catch) p.catch(function () {});
        b.classList.add('is-on'); a.classList.remove('is-on');
        setTimeout(function () { a.pause(); }, 600);
        i = n; cur = 1 - cur; label(i);
      };
      if (b.readyState >= 3) go(); else b.addEventListener('canplay', go, { once: true });
    }
    vids.forEach(function (el) {
      el.addEventListener('ended', function () { if (el === vids[cur]) next(); });
      el.addEventListener('timeupdate', function () {
        // warm up the next reel half way through this one
        if (el === vids[cur] && el.currentTime > el.duration / 2) {
          var b = vids[1 - cur], n = (i + 1) % DEMOS.length;
          if (b.getAttribute('src') !== src(n)) { b.preload = 'auto'; b.src = src(n); }
        }
      });
    });
    function play() {
      if (paused || !visible || scrolling) return;
      var el = vids[cur];
      var p = el.play(); if (p && p.catch) p.catch(function () {});
      el.classList.add('is-on');
      if (!started) { started = true; poster.style.opacity = 0; }
    }
    function stop() { vids.forEach(function (el) { el.pause(); }); }
    // the screen "comes on" at 1.55s in the load sequence; start the reel just before it
    setTimeout(play, RM ? 0 : 1450);
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) { if (started || RM) play(); } else stop();
    }, { threshold: 0.05 }).observe(phone);
    window.__heroReel = { play: play, stop: stop };
  }

  /* ---------------- pause toggle (WCAG 2.2.2: moving content > 5s) ---------------- */
  function initToggle() {
    var t = $('#reel-toggle'); if (!t) return;
    function sync() { t.textContent = paused ? 'Play' : 'Pause'; t.setAttribute('aria-pressed', paused ? 'true' : 'false'); }
    sync();
    t.addEventListener('click', function () {
      paused = !paused; sync();
      if (paused) { window.__heroReel.stop(); $$('.lazyv').forEach(function (el) { el.pause(); }); }
      else { window.__heroReel.play(); $$('.lazyv').forEach(function (el) { if (el.__vis) { var p = el.play(); if (p && p.catch) p.catch(function () {}); } }); }
    });
  }

  /* ---------------- demo videos: load near, play when seen ---------------- */
  function initDemos() {
    var vids = $$('.lazyv');
    function srcFor(el) {
      var key = el.getAttribute('data-v');
      if (/-d$/.test(key) && SMALL) key += '-sm';
      if (/-p$/.test(key) && SMALL) key += '-sm';
      return VDIR + key + '.' + EXT;
    }
    var near = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target; near.unobserve(el);
        el.preload = 'auto'; el.src = srcFor(el);
      });
    }, { rootMargin: '700px 0px' });
    // only the demo most in view plays (two decoders at most), everything else is paused
    var boxes = $$('.demo__devices'), ratio = new Map(), active = null;
    function pick() {
      var best = null, br = 0.3;
      boxes.forEach(function (b) { var r = ratio.get(b) || 0; if (r > br) { br = r; best = b; } });
      if (best === active) return;
      if (active) $$('video', active).forEach(function (el) { el.__vis = false; el.pause(); });
      active = best;
      if (active) $$('video', active).forEach(function (el) {
        el.__vis = true;
        if (!paused && !scrolling) { var p = el.play(); if (p && p.catch) p.catch(function () {}); }
      });
    }
    window.__rowReel = {
      play: function () { if (active && !paused) $$('video', active).forEach(function (el) { var p = el.play(); if (p && p.catch) p.catch(function () {}); }); },
      stop: function () { if (active) $$('video', active).forEach(function (el) { el.pause(); }); }
    };
    var seen = new IntersectionObserver(function (es) {
      es.forEach(function (e) { ratio.set(e.target, e.intersectionRatio); });
      pick();
    }, { threshold: [0, 0.3, 0.5, 0.7, 0.9, 1] });
    vids.forEach(function (el) { near.observe(el); });
    boxes.forEach(function (b) { seen.observe(b); });

    // one reveal per demo, once
    var demos = $$('.demo');
    if (RM) { demos.forEach(function (d) { d.classList.add('is-in'); }); }
    else {
      var rev = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); rev.unobserve(e.target); } });
      }, { threshold: 0.18 });
      demos.forEach(function (d) { rev.observe(d); });
    }

    // desktop pointer tilt: transform only, one rAF per move
    if (!RM && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      $$('.demo__devices').forEach(function (box) {
        var raf = 0, x = 0, y = 0, r = null;
        box.classList.add('demo__tilt');
        box.addEventListener('pointerenter', function () { r = box.getBoundingClientRect(); });
        box.addEventListener('pointermove', function (e) {
          if (!r) r = box.getBoundingClientRect();
          x = (e.clientX - r.left) / r.width - 0.5; y = (e.clientY - r.top) / r.height - 0.5;
          if (raf) return;
          raf = requestAnimationFrame(function () {
            raf = 0;
            box.style.setProperty('--ry', (x * 7).toFixed(2) + 'deg');
            box.style.setProperty('--rx', (-y * 5).toFixed(2) + 'deg');
          });
        });
        box.addEventListener('pointerleave', function () { r = null; box.style.setProperty('--ry', '0deg'); box.style.setProperty('--rx', '0deg'); });
      });
    }
  }

  /* ---------------- before / after ---------------- */
  function initCompare() {
    var c = $('#compare'), r = $('#compare-range'); if (!c || !r) return;
    if (SMALL) { r.value = 28; c.style.setProperty('--pos', '28%'); }
    var raf = 0;
    r.addEventListener('input', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; c.style.setProperty('--pos', r.value + '%'); });
    });
  }

  /* ---------------- contact: one question at a time ----------------
     Submission is the same as the live site's form today: checked here, confirmed, cleared.
     Nothing is sent to a server yet (the live form has no endpoint either). */
  function initForm() {
    var f = $('#contact-form'); if (!f) return;
    var steps = $$('.ask__step', f), dots = $$('.ask__dots li', f);
    var back = $('#ask-back'), count = $('#ask-count'), url = $('#ask-url'), done = $('#ask-done');
    var phone = $('#f-phone'), site = $('#f-website'), at = 0;
    function show(n, focus) {
      at = n;
      steps.forEach(function (s, i) { s.classList.toggle('is-current', i === n); });
      dots.forEach(function (d, i) { d.classList.toggle('is-on', i <= n); });
      count.textContent = 'Question ' + (n + 1) + ' of ' + steps.length;
      back.hidden = n === 0;
      if (focus) {
        var t = n === 2 ? phone : ($('input:checked', steps[n]) || $('input', steps[n]));
        if (t) t.focus({ preventScroll: true });
      }
    }
    // 'click' rather than 'change': tapping the chip that is already chosen (after Back) still moves on
    f.addEventListener('click', function (e) {
      var t = e.target;
      if (!t.matches || !t.matches('input[type=radio]')) return;
      if (t.name === 'business') show(1, true);
      if (t.name === 'has_site') {
        if (t.value === 'Yes') { url.classList.add('is-shown'); site.focus(); }
        else { url.classList.remove('is-shown'); show(2, true); }
      }
    });
    $('[data-next]', f).addEventListener('click', function () { show(2, true); });
    site.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); show(2, true); } });
    back.addEventListener('click', function () { if (at > 0) show(at - 1, true); });
    function check() {
      var ok = phone.value.replace(/[^0-9]/g, '').length > 7;
      phone.closest('.ask__field').classList.toggle('is-invalid', !ok);
      phone.setAttribute('aria-invalid', ok ? 'false' : 'true');
      return ok;
    }
    phone.setAttribute('aria-describedby', 'e-phone');
    phone.addEventListener('input', function () { if (phone.closest('.ask__field').classList.contains('is-invalid')) check(); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!check()) { show(2); phone.focus(); return; }
      if (f._honey && f._honey.value) return;
      var data = {}; new FormData(f).forEach(function (v, k) { data[k] = v; });
      var btn = f.querySelector('.ask__send'); btn.disabled = true; btn.textContent = 'Sending\u2026';
      fetch('https://formsubmit.co/ajax/dylan@wylieswebsites.co.uk', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function () { finish(); })
        .catch(function () { btn.disabled = false; btn.textContent = 'Text me my preview'; count.textContent = 'That didn\u2019t send. Please call or text 07546 978449.'; });
    });
    function finish() {
      f.classList.add('is-done'); done.hidden = false;
      dots.forEach(function (d) { d.classList.add('is-on'); });
      count.textContent = 'Sent';
      f.reset(); url.classList.remove('is-shown');
    }
    show(0, false);
  }

  /* ---------------- dock: on phones it waits until the hero buttons have scrolled away ---------------- */
  function initDock() {
    var d = $('.dock'), a = $('.hero__actions'); if (!d || !a || !SMALL) return;
    new IntersectionObserver(function (es) { d.classList.toggle('is-tucked', es[0].isIntersecting || es[0].boundingClientRect.top > 0); }).observe(a);
  }

  /* ---------------- hold reels during scroll, resume 200ms after it settles ---------------- */
  function initScrollHold() {
    var t = 0;
    window.addEventListener('scroll', function () {
      if (!scrolling) {
        scrolling = true;
        if (window.__heroReel) window.__heroReel.stop();
        if (window.__rowReel) window.__rowReel.stop();
      }
      clearTimeout(t);
      t = setTimeout(function () {
        scrolling = false;
        if (window.__heroReel) window.__heroReel.play();
        if (window.__rowReel) window.__rowReel.play();
      }, 200);
    }, { passive: true });
  }

  function boot() { initScrollHold(); initDock(); initHero(); initToggle(); initDemos(); initCompare(); initForm(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
