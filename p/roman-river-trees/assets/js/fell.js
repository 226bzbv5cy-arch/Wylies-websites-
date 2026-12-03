(function () {
  var d = document, sec = d.querySelector('.fell'); if (!sec) return;
  var tree = d.getElementById('felltree'), line = d.getElementById('fellline'), cap = d.getElementById('fellcap');
  var caps = ['Cut from the top down.', 'Every limb lowered on rope.', 'Down to the stump.', 'Gone. The lawn is clean.'];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { cap.textContent = caps[0]; return; }
  var ticking = false, last = -1;
  function upd() {
    ticking = false;
    var r = sec.getBoundingClientRect(), span = sec.offsetHeight - innerHeight;
    var p = Math.min(1, Math.max(0, -r.top / (span * .85)));
    var cut = p * 100;
    tree.style.setProperty('--cut', cut.toFixed(2)); line.style.setProperty('--cut', cut.toFixed(2));
    line.style.setProperty('--lo', p > 0.01 && p < 0.99 ? 1 : 0);
    var i = p >= .98 ? 3 : Math.min(2, Math.floor(p * 3));
    if (i !== last) { cap.textContent = caps[i]; last = i; }
  }
  addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
  addEventListener('resize', upd); upd();
})();
