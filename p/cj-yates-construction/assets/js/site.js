(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var ramp = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };

  /* ---------- top bar goes solid after the story ---------- */
  var bar = document.querySelector('[data-bar]');
  var story = document.querySelector('[data-story]');

  /* ---------- signature: conception -> completion, lights on ---------- */
  var L = {};
  document.querySelectorAll('[data-layer]').forEach(function (el) { L[el.dataset.layer] = el; });
  var lights = [].slice.call(document.querySelectorAll('[data-light]'));
  var caps = [].slice.call(document.querySelectorAll('[data-cap]'));
  var w1 = document.querySelector('[data-w1]'), w2 = document.querySelector('[data-w2]');
  var intro = document.querySelector('[data-intro]'), meter = document.querySelector('[data-meter]');
  var prog = document.querySelector('[data-prog]'), nowLine = document.querySelector('[data-now]');
  var last = {};
  function set(el, key, val) { if (last[key] !== val) { el.style[key.split('|')[1]] = val; last[key] = val; } }

  var geo = {};
  function measure() { geo.sh = story.offsetHeight; geo.vh = window.innerHeight; geo.nw = nowLine ? nowLine.parentNode.offsetWidth : 0; }
  function frameStory(r) {
    if (r.bottom < -50 && last.done) return;
    last.done = r.bottom < -50;
    var total = geo.sh - geo.vh;
    var p = clamp(-r.top / total, 0, 1);
    if (RM) p = p < .5 ? 0 : 1;
    // layers: crane -> roof -> finished extension (their real photos)
    var a = ramp(p, .14, .28), b = ramp(p, .36, .48), c = 0; /* real photos only: crane -> trusses -> finished extension */
    set(L.crane, 'crane|transform', 'scale(' + (1.08 - .08 * ramp(p, 0, .28)).toFixed(4) + ')');
    set(L.roof, 'roof|opacity', a.toFixed(3));
    set(L.roof, 'roof|transform', 'scale(' + (1.06 - .06 * ramp(p, .14, .48)).toFixed(4) + ')');
    set(L.day, 'day|opacity', b.toFixed(3));
    var z = (1.07 - .07 * ramp(p, .36, .95)).toFixed(4);
    set(L.day, 'day|transform', 'translate(-50%,-50%) scale(' + z + ')');
    // hide layers that are fully covered or fully transparent (less overdraw)
    set(L.crane, 'crane|visibility', a >= 1 ? 'hidden' : 'visible');
    set(L.roof, 'roof|visibility', (a <= 0 || b >= 1) ? 'hidden' : 'visible');
    set(L.day, 'day|visibility', b <= 0 ? 'hidden' : 'visible');
    // words
    var o1 = 1 - ramp(p, .08, .2);
    set(w1, 'w1|opacity', o1.toFixed(3));
    set(w1, 'w1|transform', 'translateY(' + (-6 * ramp(p, 0, .2)).toFixed(2) + 'vh)');
    var o2 = ramp(p, .62, .74);
    set(w2, 'w2|opacity', o2.toFixed(3));
    set(w2, 'w2|transform', 'translateY(' + (4 * (1 - o2)).toFixed(2) + 'vh)');
    var oi = 1 - ramp(p, .06, .14);
    set(intro, 'in|opacity', oi.toFixed(3));
    set(intro, 'in|visibility', oi < .02 ? 'hidden' : 'visible');
    var ci = p < .3 ? 0 : p < .5 ? 1 : p < .7 ? 2 : 3;
    caps.forEach(function (el, i) {
      var vis = (i === ci && p > .1) ? 1 : 0;
      if (i === 3) vis = ramp(p, .72, .8);
      if (i === 2 && p > .7) vis = 0;
      set(el, 'c' + i + '|opacity', String(vis));
    });
    set(meter, 'm|transform', 'scaleX(' + p.toFixed(4) + ')');
    var solid = r.bottom < 70;
    if (solid !== last.solid) { bar.classList.toggle('is-solid', solid); last.solid = solid; }
  }

  function frameProg(r) {
    if (!prog || !nowLine) return;
    var vh = geo.vh;
    if (r.bottom < 0 || r.top > vh) return;
    var p = clamp((vh * .75 - r.top) / (r.height * .8), 0, 1);
    var w = geo.nw;
    set(nowLine, 'now|transform', 'translateX(' + (p * (w - 2)).toFixed(1) + 'px)');
  }

  var ticking = false;
  function tick() { ticking = false; var a = story.getBoundingClientRect(), b = prog ? prog.getBoundingClientRect() : null; frameStory(a); if (b) frameProg(b); }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { last = {}; measure(); onScroll(); });
  measure(); tick();

  /* ---------- programme rows ---------- */
  var rows = [].slice.call(document.querySelectorAll('[data-row]'));
  var panes = [].slice.call(document.querySelectorAll('[data-pp]'));
  var manual = 0;
  function pick(i) {
    rows.forEach(function (r, k) { r.classList.toggle('is-on', k === i); r.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
    panes.forEach(function (p, k) { p.classList.toggle('is-on', k === i); });
  }
  rows.forEach(function (r, i) {
    r.addEventListener('click', function () { manual = Date.now(); pick(i); });
    r.addEventListener('mouseenter', function () { if (matchMedia('(hover:hover)').matches) { manual = Date.now(); pick(i); } });
  });
  if ('IntersectionObserver' in window && prog) {
    new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) prog.classList.add('is-in'); }); }, { threshold: .2 }).observe(prog);
    var rowIO = new IntersectionObserver(function (es) {
      if (Date.now() - manual < 1500) return;
      es.forEach(function (e) { if (e.isIntersecting) pick(rows.indexOf(e.target)); });
    }, { rootMargin: '-55% 0px -40% 0px' });
    rows.forEach(function (r) { rowIO.observe(r); });
  } else if (prog) prog.classList.add('is-in');

  /* ---------- services search ---------- */
  var q = document.querySelector('[data-svc-q]'), list = document.querySelector('[data-svc-list]'), ans = document.querySelector('[data-svc-ans]');
  if (q) {
    var items = [].slice.call(list.children);
    var base = ans.innerHTML;
    var esc = function (s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    q.addEventListener('input', function () {
      var v = q.value.toLowerCase().replace(/[^a-z ]/g, ' ').trim();
      var words = v.split(/\s+/).filter(function (w) { return w.length > 2 && ['the', 'and', 'can', 'you', 'new', 'for', 'build', 'building', 'conversion', 'refit', 'some'].indexOf(w) < 0; });
      if (!v) { list.classList.remove('is-filter'); items.forEach(function (li) { li.classList.remove('hit'); }); ans.innerHTML = base; return; }
      var hits = items.filter(function (li) {
        var hay = (li.dataset.k + ' ' + li.textContent).toLowerCase();
        var ok = words.length ? words.some(function (w) { return hay.indexOf(w) > -1 || hay.indexOf(w.replace(/s$/, '')) > -1; }) : false;
        li.classList.toggle('hit', ok); return ok;
      });
      list.classList.add('is-filter');
      if (hits.length) ans.innerHTML = 'Yes. <b>' + esc(hits[0].textContent) + '</b>' + (hits.length > 1 ? ' and ' + (hits.length - 1) + ' more on their list.' : ' is on their list.') + ' <a href="#quote">Ask for a quote</a>';
      else ans.innerHTML = 'Not on the list, but ring <a href="tel:+441376577772">01376 577 772</a>. One customer put it this way: “if they are unable to do it they will know someone who can!”';
    });
  }

  /* ---------- work strip buttons ---------- */
  var strip = document.querySelector('[data-strip-list]');
  document.querySelectorAll('[data-strip]').forEach(function (b) {
    b.addEventListener('click', function () { strip.scrollBy({ left: (+b.dataset.strip) * strip.clientWidth * .8, behavior: RM ? 'auto' : 'smooth' }); });
  });

  /* ---------- reviews tabs ---------- */
  var tabs = [].slice.call(document.querySelectorAll('[role=tab]'));
  function tab(i, focus) {
    tabs.forEach(function (t, k) {
      var on = k === i; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tabs[i].focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { tab(i); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); tab((i + 1) % tabs.length, true); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); tab((i - 1 + tabs.length) % tabs.length, true); }
    });
  });

  /* ---------- stepped quote form ---------- */
  var f = document.querySelector('[data-qf]');
  if (f) {
    var steps = [].slice.call(f.querySelectorAll('[data-step]'));
    var dots = [].slice.call(f.querySelectorAll('.qf__dots li'));
    var back = f.querySelector('[data-back]'), count = f.querySelector('[data-count]');
    var done = f.querySelector('[data-done]'), err = f.querySelector('[data-err]'), tel = f.querySelector('#qf-tel');
    var cur = 0;
    function go(i, focus) {
      cur = i;
      steps.forEach(function (s, k) { s.classList.toggle('is-on', k === i); });
      dots.forEach(function (d, k) { d.classList.toggle('on', k <= i); });
      back.hidden = i === 0; count.textContent = 'Step ' + (i + 1) + ' of 4';
      if (focus) { var t = steps[i].querySelector('input:checked') || steps[i].querySelector('input'); if (t && i < 3) t.focus({ preventScroll: true }); else if (i === 3) tel.focus({ preventScroll: true }); }
    }
    steps.forEach(function (s, k) {
      s.addEventListener('change', function (e) { if (e.target.type === 'radio' && k < 3) setTimeout(function () { go(k + 1, true); }, 180); });
      /* after Back, tapping the answer that is already chosen still moves on */
      s.addEventListener('click', function (e) { var r = e.target.closest ? e.target.closest('label') : null; var inp = r && r.querySelector('input[type=radio]'); if (inp && inp.checked && k === cur && k < 3) setTimeout(function () { if (k === cur) go(k + 1, true); }, 180); });
    });
    back.addEventListener('click', function () { if (cur > 0) go(cur - 1, true); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = tel.value.replace(/[^\d+]/g, '');
      var bad = v.length < 10;
      tel.parentNode.classList.toggle('bad', bad); err.hidden = !bad;
      if (bad) { tel.setAttribute('aria-invalid', 'true'); tel.focus(); return; }
      tel.removeAttribute('aria-invalid');
      var d = new FormData(f);
      steps.forEach(function (s) { s.classList.remove('is-on'); s.hidden = true; });
      f.querySelector('.qf__top').hidden = true;
      done.querySelector('[data-sum]').textContent = [d.get('job'), d.get('town'), d.get('stage')].filter(Boolean).join(', ') + '.';
      done.hidden = false; done.focus();
    });
    go(0, false);
  }
})();
