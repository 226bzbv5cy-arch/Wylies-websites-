(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  /* top bar goes solid once the chapters are behind us */
  var tb = $('[data-tb]'), chs = $('.chs'), solid = false, tick = false;
  function check() { tick = false; var s = chs.getBoundingClientRect().bottom < 70; if (s !== solid) { solid = s; tb.classList.toggle('is-solid', s); } }
  window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(check); } }, { passive: true });
  check();

  /* stepped site-visit form */
  var f = $('[data-qf]'); if (!f) return;
  var steps = $$('[data-step]', f), ticks = $$('.qf__ticks i', f), back = $('[data-back]', f), count = $('[data-count]', f);
  var done = $('[data-done]', f), err = $('[data-err]', f), tel = $('#qf-tel', f), cur = 0;
  function go(i, focus) {
    cur = i;
    steps.forEach(function (s, k) { s.classList.toggle('is-on', k === i); });
    ticks.forEach(function (t, k) { t.classList.toggle('on', k <= i); });
    back.hidden = i === 0; count.textContent = (i + 1) + ' / 4';
    if (focus) { var t = i === 3 ? tel : (steps[i].querySelector('input:checked') || steps[i].querySelector('input')); if (t) t.focus({ preventScroll: true }); }
  }
  steps.forEach(function (s, k) { s.addEventListener('change', function (e) { if (e.target.type === 'radio' && k < 3) setTimeout(function () { go(k + 1, true); }, 180); }); });
  /* after Back, tapping the answer that is already chosen still moves on */
  steps.forEach(function (s, k) { s.addEventListener('click', function (e) { var l = e.target.closest ? e.target.closest('label') : null, r = l && l.querySelector('input[type=radio]'); if (r && r.checked && k === cur && k < 3) setTimeout(function () { if (k === cur) go(k + 1, true); }, 180); }); });
  back.addEventListener('click', function () { if (cur > 0) go(cur - 1, true); });
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = tel.value.replace(/[^\d+]/g, ''), bad = v.length < 10;
    tel.parentNode.classList.toggle('bad', bad); err.hidden = !bad;
    if (bad) { tel.setAttribute('aria-invalid', 'true'); tel.focus(); return; }
    tel.removeAttribute('aria-invalid');
    var d = new FormData(f);
    steps.forEach(function (s) { s.classList.remove('is-on'); s.hidden = true; });
    $('.qf__top', f).hidden = true;
    $('[data-sum]', f).textContent = [d.get('job'), d.get('who'), d.get('county')].filter(Boolean).join(', ') + '.';
    done.hidden = false; done.focus();
  });
  go(0, false);
})();
