(function () {
  var d = document, sec = d.querySelector('.build'); if (!sec) return;
  var sc = d.getElementById('scaff'), steps = sec.querySelectorAll('.build__steps li'), cue = sec.querySelector('.build__cue');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { sc.style.setProperty('--hide', 0); steps.forEach(function (l) { l.classList.add('on'); }); return; }
  // four lifts: each step reveals a band from the ground up, with an eased slide
  var bands = [100, 78, 52, 30, 0], ticking = false;
  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function upd() {
    ticking = false;
    var r = sec.getBoundingClientRect(), span = sec.offsetHeight - window.innerHeight;
    var p = Math.min(1, Math.max(0, -r.top / (span * .85)));
    var f = p * 4, i = Math.min(3, Math.floor(f)), t = ease(Math.min(1, (f - i) * 1.4));
    var hide = p >= 1 ? 0 : bands[i] + (bands[i + 1] - bands[i]) * t;
    sc.style.setProperty('--hide', hide.toFixed(2));
    steps.forEach(function (l, k) { l.classList.toggle('on', p > 0.02 && k <= i); });
    if (cue) cue.style.opacity = p > .05 ? 0 : 1;
  }
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
  addEventListener('resize', upd); upd();
})();
