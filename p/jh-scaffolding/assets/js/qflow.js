/* One-question-at-a-time quote flow. Preview only: nothing is sent anywhere. */
(function () {
  'use strict';
  var f = document.querySelector('[data-qflow]');
  if (!f) return;
  var steps = [].slice.call(f.querySelectorAll('[data-step]'));
  var dots = [].slice.call(f.querySelectorAll('.qx__dots i'));
  var back = f.querySelector('.qx__back');
  var count = f.querySelector('.qx__count');
  var tel = f.querySelector('input[type=tel]');
  var cur = 0, last = steps.length - 1;
  f.classList.add('is-live');
  function go(n, focus) {
    cur = n;
    steps.forEach(function (s, i) { s.classList.toggle('is-on', i === n); s.hidden = i !== n; });
    dots.forEach(function (d, i) { d.classList.toggle('is-on', i <= n); });
    back.hidden = n === 0 || n === last;
    if (count) count.textContent = n === last ? 'Done' : 'Step ' + (n + 1) + ' of ' + last;
    if (focus) { var h = steps[n].querySelector('.qx__q'); if (h) h.focus({ preventScroll: true }); }
  }
  var changes = 0;
  f.addEventListener('change', function (e) {
    var t = e.target;
    if (t.type !== 'radio') return;
    changes++;
    if (+t.closest('[data-step]').getAttribute('data-step') !== cur) return;
    setTimeout(function () { go(cur + 1, true); }, 220);
  });
  /* tapping the chip that is already chosen (after Back) still moves forward */
  f.addEventListener('click', function (e) {
    var t = e.target;
    if (t.type !== 'radio') return;
    var before = changes, st = +t.closest('[data-step]').getAttribute('data-step');
    setTimeout(function () { if (changes === before && st === cur) go(cur + 1, true); }, 0);
  });
  back.addEventListener('click', function () { if (cur > 0) go(cur - 1, true); });
  if (tel) tel.addEventListener('input', function () { if (tel.parentNode.classList.contains('bad')) check(); });
  function check() {
    var d = tel.value.replace(/[^\d+]/g, '').replace(/^\+44/, '0');
    var ok = /^0\d{9,10}$/.test(d);
    tel.parentNode.classList.toggle('bad', !ok); tel.setAttribute('aria-invalid', !ok);
    return ok;
  }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    if (cur !== last - 1) return;
    if (!check()) { tel.focus(); return; }
    go(last, true);
  });
  go(0, false);
})();
