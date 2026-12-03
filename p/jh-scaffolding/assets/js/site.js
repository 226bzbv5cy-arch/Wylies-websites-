(function () {
  'use strict';
  var d = document;
  var v = d.getElementById('film'), replay = d.getElementById('replay');
  var stages = [].slice.call(d.querySelectorAll('.stages li'));
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = window.matchMedia('(max-width: 860px)').matches;
  var base = 'assets/video/scaffold' + (small ? '-m' : '');
  if (small) v.poster = 'assets/img/film-poster-m.webp';

  function mark(f) { stages.forEach(function (li) { li.classList.toggle('is-on', f >= +li.getAttribute('data-at')); }); }

  if (still) {
    /* reduced motion: show the finished scaffold as a still, no autoplay */
    v.poster = small ? 'assets/img/film-end-m.webp' : 'assets/img/film-end.webp';
    mark(1); replay.hidden = false; replay.lastChild.textContent = 'Play the Animation';
  }
  var s1 = d.createElement('source'); s1.src = base + '.webm'; s1.type = 'video/webm';
  var s2 = d.createElement('source'); s2.src = base + '.mp4'; s2.type = 'video/mp4';
  /* MP4 (H.264) first: hardware-decoded on iPhone, Mac and most PCs; WebM (VP9) as a fallback */
  v.appendChild(s2); v.appendChild(s1);

  var inView = false, done = false;
  function tryPlay() { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
  v.addEventListener('timeupdate', function () { if (v.duration) mark(v.currentTime / v.duration); });
  v.addEventListener('ended', function () { done = true; mark(1); replay.hidden = false; });
  replay.addEventListener('click', function () { done = false; replay.hidden = true; v.currentTime = 0; mark(0); tryPlay(); });
  if (!still && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      inView = es[0].isIntersecting;
      if (inView && !done) tryPlay(); else if (!inView) v.pause();
    }, { threshold: 0.35 }).observe(v);
    d.addEventListener('visibilitychange', function () { if (d.hidden) v.pause(); else if (inView && !done) tryPlay(); });
  }
})();
