(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var ramp = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };
  var smooth = function (t) { return t * t * (3 - 2 * t); };

  /* ---------- signature: walk through the house, door by door ---------- */
  var walk = $('[data-walk]'), hd = $('[data-hd]');
  var rooms = $$('[data-room]'), caps = $$('[data-cap]'), labs = $$('[data-lab]'), intro = $('[data-intro]');
  var N = rooms.length, last = {}, geo = {};
  /* review: decode every room photo up front, so no decode lands mid-scroll when a room is first shown */
  rooms.forEach(function (r) { var im = r.querySelector('img'); if (im && im.decode) { im.loading = 'eager'; im.decode().catch(function () {}); } });
  function set(el, k, prop, v) { if (last[k] !== v) { el.style[prop] = v; last[k] = v; } }
  function measure() {
    geo.h = walk.offsetHeight; geo.vh = window.innerHeight;
    var mob = window.innerWidth < 761;
    geo.K = mob ? 2.8 : 3.7;
    var o = mob ? '50% 27%' : '70% 44%';
    rooms.forEach(function (r) { r.style.transformOrigin = o; });
  }
  function frame(r) {
    if (r.bottom < -40 && last.past) return;
    last.past = r.bottom < -40;
    var p = clamp(-r.top / (geo.h - geo.vh), 0, 1);
    var seg = clamp((p - 0.1) / 0.2, 0, N - 1);          // 0..4 continuous room position
    var i = Math.min(Math.floor(seg), N - 2), t = seg - i;
    if (RM) { i = Math.round(seg); t = 0; if (i > N - 2) { i = N - 2; t = 1; } }
    var e = smooth(t), K = geo.K;
    rooms.forEach(function (el, k) {
      var vis = 'hidden', tf = 'none', door = false;
      if (k === i && t < 1) { vis = 'visible'; tf = 'scale(' + Math.pow(K, e).toFixed(4) + ')'; }
      else if (k === i + 1) { vis = 'visible'; tf = t >= 1 ? 'none' : 'scale(' + Math.pow(K, e - 1).toFixed(4) + ')'; door = t < 1; }
      set(el, 'v' + k, 'visibility', vis);
      set(el, 't' + k, 'transform', tf);
      if (last['d' + k] !== door) { el.classList.toggle('is-door', door); last['d' + k] = door; }
    });
    var io = 1 - ramp(p, 0.03, 0.09);
    set(intro, 'io', 'opacity', io.toFixed(3));
    set(intro, 'iv', 'visibility', io < 0.02 ? 'hidden' : 'visible');
    caps.forEach(function (c, k) {
      var o = clamp(1 - Math.abs(seg - k) * 2.6, 0, 1);
      if (k === 0) o *= ramp(p, 0.07, 0.11);
      set(c, 'c' + k, 'opacity', o.toFixed(3));
    });
    var act = Math.round(seg);
    labs.forEach(function (l, k) { if (last['l' + k] !== (k === act)) { l.classList.toggle('on', k === act); last['l' + k] = k === act; } });
    var solid = r.bottom < 72;
    if (solid !== last.solid) { hd.classList.toggle('is-solid', solid); last.solid = solid; }
  }
  var ticking = false;
  function tick() { ticking = false; frame(walk.getBoundingClientRect()); }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }, { passive: true });
  window.addEventListener('resize', function () { last = {}; measure(); tick(); });
  measure(); tick();

  /* ---------- trades tabs ---------- */
  var tabs = $$('.trades [role=tab]');
  function tab(i, f) {
    tabs.forEach(function (t, k) { var on = k === i; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute('aria-controls')).hidden = !on; });
    if (f) tabs[i].focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { tab(i); });
    t.addEventListener('mouseenter', function () { if (matchMedia('(hover:hover)').matches) tab(i); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); tab((i + 1) % tabs.length, true); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); tab((i - 1 + tabs.length) % tabs.length, true); }
    });
  });

  /* ---------- stepped quote form ---------- */
  var f = $('[data-qf]'); if (!f) return;
  var steps = $$('[data-step]', f), back = $('[data-back]', f), count = $('[data-count]', f), bar = $('[data-barfill]', f);
  var done = $('[data-done]', f), err = $('[data-err]', f), tel = $('#qf-tel', f), cur = 0;
  function go(i, focus) {
    cur = i;
    steps.forEach(function (s, k) { s.classList.toggle('is-on', k === i); });
    back.hidden = i === 0; count.textContent = (i + 1) + ' / 4'; bar.style.transform = 'scaleX(' + ((i + 1) / 4) + ')';
    if (focus) { var t = i === 3 ? tel : (steps[i].querySelector('input:checked') || steps[i].querySelector('input')); if (t) t.focus({ preventScroll: true }); }
  }
  steps.forEach(function (s, k) { s.addEventListener('change', function (e) { if (e.target.type === 'radio' && k < 3) setTimeout(function () { go(k + 1, true); }, 180); }); });
  /* after Back, tapping the answer that is already chosen still moves on */
  steps.forEach(function (s, k) { s.addEventListener('click', function (e) { var l = e.target.closest ? e.target.closest('label') : null, r = l && l.querySelector('input[type=radio]'); if (r && r.checked && k === cur && k < 3) setTimeout(function () { if (k === cur) go(k + 1, true); }, 180); }); });
  back.addEventListener('click', function () { if (cur > 0) go(cur - 1, true); });
  $$('[data-pre]').forEach(function (a) {
    a.addEventListener('click', function () { var r = $('input[name=job][value="' + a.getAttribute('data-pre') + '"]', f); if (r) { r.checked = true; go(1, false); } });
  });
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = tel.value.replace(/[^\d+]/g, ''), bad = v.length < 10;
    tel.parentNode.classList.toggle('bad', bad); err.hidden = !bad;
    if (bad) { tel.setAttribute('aria-invalid', 'true'); tel.focus(); return; }
    tel.removeAttribute('aria-invalid');
    var d = new FormData(f);
    steps.forEach(function (s) { s.classList.remove('is-on'); s.hidden = true; });
    $('.qf__top', f).hidden = true;
    $('[data-sum]', f).textContent = [d.get('job'), d.get('town'), d.get('when')].filter(Boolean).join(', ') + '.';
    done.hidden = false; done.focus();
  });
  go(0, false);
})();
