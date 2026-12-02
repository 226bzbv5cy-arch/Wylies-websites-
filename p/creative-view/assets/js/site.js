(function () {
  'use strict';
  var d = document;

  /* menu sheet */
  var top = d.querySelector('.top'), btn = d.querySelector('.top__menu'), sheet = d.getElementById('sheet');
  function setMenu(o) {
    sheet.hidden = !o; top.classList.toggle('is-open', o);
    btn.setAttribute('aria-expanded', o); btn.textContent = o ? 'Close' : 'Menu';
    if (o) sheet.querySelector('a').focus();
  }
  btn.addEventListener('click', function () { setMenu(sheet.hidden); });
  sheet.addEventListener('click', function (e) { if (e.target.tagName === 'A') setMenu(false); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) { setMenu(false); btn.focus(); } });


  /* From frame to daylight: a pinned strip that moves on one pane per scroll step.
     Discrete steps with eased transform transitions (no scroll-scrubbing). Without JS,
     or with reduced motion, it stays a native swipe strip. */
  var light = d.getElementById('light');
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (light && 'IntersectionObserver' in window && !rm.matches) {
    var track = light.querySelector('.light__track'), panes = light.querySelectorAll('.pane'),
        day = light.querySelector('.light__day'), bars = light.querySelectorAll('.light__bars i'),
        last = panes.length - 1, step = 0, xs = [];
    light.classList.add('is-live');
    function measure() {
      var max = Math.max(0, track.scrollWidth - d.documentElement.clientWidth), g = panes[0].offsetLeft;
      xs = [].map.call(panes, function (p) { return Math.min(max, Math.max(0, p.offsetLeft - g)); });
      apply();
    }
    function apply() {
      track.style.transform = 'translate3d(' + (-xs[step] || 0) + 'px,0,0)';
      day.style.transform = 'translate3d(0,' + (-100 + 100 * step / last) + '%,0)';
      for (var i = 0; i < panes.length; i++) panes[i].classList.toggle('is-dim', i > 0 && i < step);
      for (var j = 0; j < bars.length; j++) bars[j].classList.toggle('is-on', j <= step);
    }
    var lio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { step = +e.target.getAttribute('data-step'); apply(); } });
    }, { rootMargin: '-50% 0px -50% 0px' });
    light.querySelectorAll('.light__steps i').forEach(function (s) { lio.observe(s); });
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(measure, 150); });
    measure();
  }

  /* conservatory styles in plan view (house wall at the top) */
  var S = {
    victorian: { t: 'Victorian', p: 'One of the most popular styles: a bay front, a pitched roof and an ornate ridge. The faceted corners give it soft lines, and it suits most homes.',
      g: '<path class="o" d="M70 34H330V140L290 206H110L70 140Z"/><path class="r" d="M200 34V120M200 120L70 140M200 120L110 206M200 120L290 206M200 120L330 140M200 120V206"/>' },
    edwardian: { t: 'Edwardian', p: 'Like the Victorian but with a flat front and a rectangular floor. It gives you the most floor space for your money, and the hipped roof keeps it elegant.',
      g: '<path class="o" d="M70 34H330V206H70Z"/><path class="r" d="M150 120H250M150 120L70 206M150 120L70 34M250 120L330 206M250 120L330 34"/>' },
    leanto: { t: 'Lean-to', p: 'A mono-pitched roof that slopes away from the house. A good answer when the back wall is low, or when you want a simple, smart addition.',
      g: '<path class="o" d="M60 34H340V150H60Z"/><path class="r" d="M100 50V134M150 50V134M200 50V134M250 50V134M300 50V134"/><path class="r" d="M200 60l-8 -10M200 60l8 -10" transform="rotate(180 200 92)"/>' },
    pshape: { t: 'P-shape', p: 'A lean-to along the house with a Victorian or Edwardian section running out from it. A large room with space for two uses, like dining and lounging.',
      g: '<path class="o" d="M40 34H360V120H230V180L200 226H110L80 180V120H40Z"/><path class="r" d="M80 120H360M155 120V226M155 170L80 180M155 170L110 226M155 170L200 226M155 170L230 180"/>' },
    gable: { t: 'Gable', p: 'The front stays upright instead of sloping back, so the roof keeps its height. It brings in light and makes the room feel taller.',
      g: '<path class="o" d="M90 34H310V214H90Z"/><path class="r" d="M200 34V214M90 214L200 200L310 214"/>' },
    orangery: { t: 'Orangery', p: 'Completely bespoke, in PVC-u, timber or aluminium. Solid walls and a roof lantern make a highly insulated kitchen, dining room or lounge that is easy to heat in every season.',
      g: '<path class="s" d="M60 34H340V210H60Z"/><path class="o" d="M120 80H280V170H120Z"/><path class="r" d="M160 125H240M160 125L120 80M160 125L120 170M240 125L280 80M240 125L280 170"/>' }
  };
  var tabs = d.querySelectorAll('.styles button'), g = d.getElementById('plan-g'), h = d.getElementById('style-h'), p = d.getElementById('style-p'), tt = d.getElementById('plan-t');
  function show(k) {
    var s = S[k];
    tabs.forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-s') === k); });
    g.classList.add('is-out');
    setTimeout(function () { g.innerHTML = s.g; h.textContent = s.t; p.textContent = s.p; tt.textContent = 'Plan view of ' + (k === 'orangery' ? 'an orangery' : 'a ' + s.t + ' conservatory'); g.classList.remove('is-out'); }, 160);
  }
  g.innerHTML = S.victorian.g;
  tabs.forEach(function (b, i) {
    b.addEventListener('click', function () { show(b.getAttribute('data-s')); });
    b.addEventListener('keydown', function (e) {
      var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!n) return;
      e.preventDefault(); var j = (i + n + tabs.length) % tabs.length; tabs[j].focus(); show(tabs[j].getAttribute('data-s'));
    });
  });

  /* click-to-load map */
  var mb = d.getElementById('map-btn');
  mb.addEventListener('click', function () {
    var f = d.createElement('iframe');
    f.src = 'https://www.google.com/maps?q=Unit+1a+Brunel+Road,+Gorse+Lane+Industrial+Estate,+Clacton-on-Sea+CO15+4LU&output=embed';
    f.title = 'Map: Creative View showroom, Gorse Lane, Clacton'; f.loading = 'lazy';
    mb.replaceWith(f);
  });
})();
