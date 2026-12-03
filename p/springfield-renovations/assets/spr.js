(function () {
  document.documentElement.classList.add('js');

  /* ---- finishes: swap the triptych to another set of their bathrooms ---- */
  var load = function (set) {
    set.querySelectorAll('img[data-src]').forEach(function (im) {
      if (im.getAttribute('data-srcset')) im.srcset = im.getAttribute('data-srcset');
      im.src = im.getAttribute('data-src');
      im.removeAttribute('data-src'); im.removeAttribute('data-srcset');
    });
  };
  var sets = [].slice.call(document.querySelectorAll('.tri__set'));
  var fbtns = [].slice.call(document.querySelectorAll('.finish button'));
  fbtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.getAttribute('data-f');
      fbtns.forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      sets.forEach(function (s) { var on = s.getAttribute('data-set') === f; if (on) load(s); s.classList.toggle('is-on', on); });
    });
  });
  var later = window.requestIdleCallback || function (fn) { return setTimeout(fn, 1500); };
  window.addEventListener('load', function () { later(function () { sets.forEach(load); }); });

  /* ---- the Book a visit tab shows once the hero has gone ---- */
  var tab = document.querySelector('.tab'), hero = document.querySelector('.ch');
  if (tab && hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { tab.classList.toggle('is-on', !es[0].isIntersecting); }, { rootMargin: '0px 0px -98% 0px' }).observe(hero);
  } else if (tab) { tab.classList.add('is-on'); }

  /* ---- quote: one question at a time ---- */
  var form = document.querySelector('[data-quote]');
  if (!form) return;
  var steps = [].slice.call(form.querySelectorAll('[data-step]'));
  var dots = [].slice.call(form.querySelectorAll('.qf__tiles li'));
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
    count.textContent = 'Step ' + (i + 1) + ' of ' + steps.length;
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
