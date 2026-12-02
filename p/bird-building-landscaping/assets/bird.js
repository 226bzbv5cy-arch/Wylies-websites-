(function () {
  var doc = document.documentElement;
  doc.classList.add('js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- the fly-in: place the kite over the dot of the i ---- */
  var fly = document.querySelector('.fly');
  var pin = document.querySelector('.fly__pin');
  var dot = document.querySelector('.word__dot');
  function place() {
    if (!fly || !dot) return;
    var vw = pin.clientWidth, vh = pin.clientHeight;
    var K = Math.ceil((vw + vh) / Math.SQRT2) + 8;           // square that covers the screen when turned 45deg
    var word = document.querySelector('.word');
    var prev = word.style.animation; word.style.animation = 'none'; // measure the resting layout
    var r = dot.getBoundingClientRect(), p = pin.getBoundingClientRect();
    word.style.animation = prev;
    var cx = r.left + r.width / 2 - p.left, cy = r.top + r.height / 2 - p.top;
    var side = r.width / Math.SQRT2; // bounding box of the turned square -> its side
    pin.style.setProperty('--K', K + 'px');
    pin.style.setProperty('--dx', (cx - vw / 2).toFixed(1) + 'px');
    pin.style.setProperty('--dy', (cy - vh / 2).toFixed(1) + 'px');
    pin.style.setProperty('--s0', (side / K).toFixed(5));
    pin.classList.add('is-placed');
  }
  var supportsTimeline = window.CSS && CSS.supports && CSS.supports('animation-timeline: view()');
  function progress() {
    var r = fly.getBoundingClientRect();
    var range = fly.offsetHeight - window.innerHeight;
    var v = Math.min(1, Math.max(0, -r.top / range));
    fly.style.setProperty('--p', v.toFixed(4));
  }
  if (fly) {
    var ready = function () { place(); if (!supportsTimeline) progress(); var im = pin.querySelector('.kite__in img'); var open = function () { requestAnimationFrame(function () { pin.classList.add('is-open'); }); }; if (im.complete) open(); else im.addEventListener('load', open); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(ready); else ready();
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(place, 120); }, { passive: true });
    if (!supportsTimeline) {
      var ticking = false;
      window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(function () { progress(); ticking = false; }); } }, { passive: true });
    }
  }

  /* ---- trade switch ---- */
  var sw = document.querySelector('.switch');
  if (sw) {
    var tabs = [].slice.call(sw.querySelectorAll('[role=tab]'));
    var pics = { b: document.querySelector('[data-pic=b]'), l: document.querySelector('[data-pic=l]') };
    var select = function (t, focus) {
      var key = t.id === 'tab-l' ? 'l' : 'b';
      tabs.forEach(function (x) {
        var on = x === t;
        x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      });
      sw.dataset.on = key;
      pics.b.classList.toggle('is-on', key === 'b'); pics.l.classList.toggle('is-on', key === 'l');
      if (focus) t.focus();
    };
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); select(tabs[(i + 1) % 2], true); }
      });
    });
  }

  /* ---- quote: one question at a time ---- */
  var form = document.querySelector('[data-quote]');
  if (!form) return;
  var steps = [].slice.call(form.querySelectorAll('[data-step]'));
  var dots = [].slice.call(form.querySelectorAll('.qf__dots li'));
  var count = form.querySelector('.qf__count');
  var back = form.querySelector('[data-back]');
  var done = form.querySelector('[data-done]');
  var tel = form.querySelector('input[type=tel]');
  var err = form.querySelector('.qf__err');
  var cur = 0;
  function show(i, focus) {
    cur = i;
    steps.forEach(function (s, k) { s.classList.toggle('is-on', k === i); });
    dots.forEach(function (d, k) { d.classList.toggle('on', k <= i); });
    count.textContent = 'Question ' + (i + 1) + ' of ' + steps.length;
    back.hidden = i === 0;
    if (focus) { var f = steps[i].querySelector('input:checked') || steps[i].querySelector('input'); if (f) f.focus({ preventScroll: true }); }
  }
  steps.forEach(function (s, k) {
    s.querySelectorAll('input[type=radio]').forEach(function (r) {
      r.addEventListener('change', function () { if (k < steps.length - 1) setTimeout(function () { show(k + 1, true); }, 180); });
      r.addEventListener('click', function () { if (r.checked && k === cur && k < steps.length - 1) setTimeout(function () { show(k + 1, true); }, 180); });
    });
  });
  back.addEventListener('click', function () { if (cur > 0) show(cur - 1, true); });
  document.querySelectorAll('[data-pick]').forEach(function (a) {
    a.addEventListener('click', function () {
      var v = a.getAttribute('data-pick');
      var r = form.querySelector('input[name=job][value="' + v + '"]');
      if (r) { r.checked = true; show(1); }
    });
  });
  tel.addEventListener('input', function () { if (tel.getAttribute('aria-invalid') === 'true' && tel.value.replace(/\D/g, '').length >= 10) { tel.removeAttribute('aria-invalid'); err.hidden = true; } });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (tel.value.replace(/\D/g, '').length < 10) { tel.setAttribute('aria-invalid', 'true'); err.hidden = false; tel.focus(); return; }
    // Preview: nothing is sent. On the live site this posts to the form handler.
    steps.forEach(function (s) { s.classList.remove('is-on'); });
    form.querySelector('.qf__bar').hidden = true;
    done.hidden = false; done.focus({ preventScroll: true });
  });
  show(0);
})();
