(function () {
  'use strict';
  var d = document, b = d.body;

  /* menu */
  var btn = d.querySelector('.hd__menu'), menu = d.getElementById('menu');
  function setMenu(o) { menu.hidden = !o; btn.setAttribute('aria-expanded', o); btn.textContent = o ? 'Close' : 'Menu'; if (o) menu.querySelector('a').focus(); }
  btn.addEventListener('click', function () { setMenu(menu.hidden); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); btn.focus(); } });

  /* the job: videos load just before their scene and only the front scene plays */
  var scenes = [].slice.call(d.querySelectorAll('.sc')), links = d.querySelectorAll('.index a');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = window.matchMedia('(max-width: 760px)').matches;
  var shown = {}, cur = -1;
  if (small) scenes.forEach(function (s) { var v = s.querySelector('video'); if (v) v.poster = v.poster.replace('-poster.webp', '-poster-m.webp'); });
  function load(v) {
    if (!v || v.tagName !== 'VIDEO' || v.getAttribute('src')) return;
    v.preload = 'auto'; v.src = 'assets/video/' + v.getAttribute('data-v') + (small ? '-m' : '') + '.mp4';
  }
  function front() {
    var top = -1;
    for (var k in shown) if (shown[k] && +k > top) top = +k;
    if (top === cur) return; cur = top;
    scenes.forEach(function (s, i) {
      var v = s.querySelector('video');
      if (v) { if (i === top && !still) { load(v); var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); }
    });
    links.forEach(function (a, i) { a.classList.toggle('is-on', i === top); });
  }
  if ('IntersectionObserver' in window) {
    /* a scene is "showing" while its top edge has passed the middle of the screen */
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { shown[scenes.indexOf(e.target)] = e.isIntersecting; });
      front();
    }, { rootMargin: '0px 0px -50% 0px' });
    scenes.forEach(function (s) { io.observe(s); });
    /* fetch the next clip a screen ahead */
    var pre = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { load(e.target.querySelector('video')); pre.unobserve(e.target); } });
    }, { rootMargin: '0px 0px 100% 0px' });
    scenes.forEach(function (s) { pre.observe(s); });
    var jobIo = new IntersectionObserver(function (es) { b.classList.toggle('in-job', es[0].isIntersecting); }, { rootMargin: '-50% 0px -50% 0px' });
    jobIo.observe(d.getElementById('job'));
    d.addEventListener('visibilitychange', function () { if (d.hidden) scenes.forEach(function (s) { var v = s.querySelector('video'); if (v) v.pause(); }); else { cur = -2; front(); } });
  } else { scenes.forEach(function (s) { load(s.querySelector('video')); }); }
})();
