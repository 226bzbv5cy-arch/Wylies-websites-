(function () {
  'use strict';
  var d = document;

  /* phone menu */
  var rail = d.querySelector('.rail'), mb = d.querySelector('.rail__menu');
  mb.addEventListener('click', function () {
    var o = rail.classList.toggle('is-open');
    mb.setAttribute('aria-expanded', o); mb.textContent = o ? 'Close' : 'Menu';
  });
  d.querySelectorAll('.rail__nav a').forEach(function (a) {
    a.addEventListener('click', function () { rail.classList.remove('is-open'); mb.setAttribute('aria-expanded', 'false'); mb.textContent = 'Menu'; });
  });

  /* the build: one stage per step marker, set by IntersectionObserver */
  var figs = d.querySelectorAll('.st'), caps = d.querySelectorAll('.build__caps li'), ticks = d.querySelectorAll('.ruler li'), cur = 0;
  function setStage(n) {
    if (n === cur) return; cur = n;
    for (var i = 0; i < figs.length; i++) {
      figs[i].classList.toggle('is-on', i === n); figs[i].classList.toggle('is-past', i < n);
      caps[i].classList.toggle('is-on', i === n);
      ticks[i].classList.toggle('is-on', i === n); ticks[i].classList.toggle('is-past', i < n);
    }
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) setStage(+e.target.getAttribute('data-step')); });
    }, { rootMargin: '-50% 0px -50% 0px' });
    d.querySelectorAll('.build__steps i').forEach(function (s) { io.observe(s); });

    /* rail highlight */
    var links = {};
    d.querySelectorAll('.rail__nav a').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var a = links[e.target.id]; if (!a) return;
        if (e.isIntersecting) { for (var k in links) links[k].classList.remove('is-on'); a.classList.add('is-on'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(links).forEach(function (id) { var s = d.getElementById(id); if (s) io2.observe(s); });
  }

  /* floor-plan room picker */
  var R = {
    kitchen: { h: 'Kitchens', img: 'room-kitchen', alt: 'A cream shaker kitchen fitted by Woodfirm, with a built-in double oven',
      p: "From design to installation. Woodfirm visit you at home, measure up and talk through how you use the room, and you can see the range at the showroom of their supplier, Compton's Kitchens. Supply-only is available too.",
      l: ['Units & worktops', 'Tiling & flooring', 'Plumbing, gas & heating', 'Electrics & lighting'] },
    extension: { h: 'Extensions', img: 'room-extension', alt: 'A single-storey rear extension with a tiled roof, roof windows and sliding patio doors',
      p: 'Rear, side-return, wraparound and double-storey extensions, project-managed from groundworks to the finished room and built to building regulations. A larger kitchen, an extra bedroom, a home office or a playroom.',
      l: ['Groundworks', 'Roofing, incl. flat roofs', 'Windows & doors', 'Insulation', 'Carpentry & joinery'] },
    bathroom: { h: 'Bathrooms', img: 'build-bathroom', alt: 'A bathroom with marble-effect tiles, a freestanding fluted bath and brass taps',
      p: 'Family bathrooms, en-suites and shower rooms. A home visit, then a fully detailed, no-obligation quote. They supply every part, any brand, and fit the lot, or supply only if you prefer.',
      l: ['Baths & showers', 'Vanity units', 'Tiling & grouting', 'Flooring'] },
    loft: { h: 'Lofts & garages', img: null, alt: '',
      p: 'Loft conversions and garage conversions, as part of the full building service, alongside structural openings and new builds.',
      l: ['Loft conversions', 'Garage conversions', 'Structural openings', 'New builds'] },
    renovation: { h: 'Whole-house renovations', img: 'room-renovation', alt: 'A duck-egg blue wood-burning stove fitted into a new chimney recess',
      p: 'From one room to a full property. Structural work, knocking through and new internal walls, and modern plumbing, heating and electrics, with workmanship guarantees to suit the job.',
      l: ['Structural work', 'Interior alterations', 'Plastering & ceilings', 'Media walls'] },
    building: { h: 'Outside & structure', img: 'room-building', alt: 'A brick single-storey extension with white French doors onto a patio',
      p: 'Groundworks, patios, driveways, roofing and general building work, plus property repairs. Every job built to current regulations.',
      l: ['Patios & driveways', 'Roofing', 'Groundworks', 'Repairs'] }
  };
  var tabs = d.querySelectorAll('.plan__r'), panel = d.getElementById('rp'), ph = panel.querySelector('.rpanel__ph');
  var hEl = d.getElementById('rp-h'), pEl = d.getElementById('rp-p'), lEl = d.getElementById('rp-l');
  var LOFT_SVG = '<svg viewBox="0 0 400 300" role="img" aria-label="Line drawing of a loft conversion with a dormer window"><g fill="none" stroke="currentColor" stroke-width="2"><path d="M40 260h320M60 260V150L200 40l140 110v110"/><path d="M200 40v40M150 120h100v-40M150 120v30h100v-30"/><path d="M168 128h28v18h-28zM204 128h28v18h-28z"/><path d="M60 180h280" stroke-dasharray="6 6"/><path d="M110 260v-50h50v50M240 210h60v34h-60z"/></g></svg>';
  function show(k) {
    var r = R[k];
    tabs.forEach(function (t) { t.setAttribute('aria-selected', t.getAttribute('data-room') === k); });
    panel.classList.add('is-swap');
    setTimeout(function () {
      if (r.img) {
        ph.innerHTML = '<img src="assets/img/' + r.img + '-m.webp" alt="' + r.alt + '" width="820" height="615">';
      } else { ph.innerHTML = LOFT_SVG; }
      hEl.textContent = r.h; pEl.textContent = r.p;
      lEl.innerHTML = r.l.map(function (x) { return '<li>' + x.replace('&', '&amp;') + '</li>'; }).join('');
      panel.classList.remove('is-swap');
    }, 180);
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { show(t.getAttribute('data-room')); });
    t.addEventListener('keydown', function (e) {
      var n = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!n) return; e.preventDefault(); var j = (i + n + tabs.length) % tabs.length; tabs[j].focus(); show(tabs[j].getAttribute('data-room'));
    });
  });

  /* before / after toggles */
  d.querySelectorAll('[data-pair]').forEach(function (f) {
    var bs = f.querySelectorAll('.pair__t button');
    bs.forEach(function (b) {
      b.addEventListener('click', function () {
        var before = b.getAttribute('data-v') === 'b';
        f.classList.toggle('is-b', before);
        bs.forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      });
    });
  });

  /* click-to-load map */
  var mbtn = d.getElementById('map-btn');
  mbtn.addEventListener('click', function () {
    var f = d.createElement('iframe');
    f.src = 'https://www.google.com/maps?q=38+Kirby+Road,+Walton+on+the+Naze,+CO14+8RA&output=embed';
    f.title = 'Map: 38 Kirby Road, Walton on the Naze'; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
    mbtn.replaceWith(f);
  });

  /* quote form: client-side only */
  var form = d.getElementById('qf'), done = d.getElementById('qf-done');
  var rules = {
    'f-name': function (v) { return v.trim().length > 1; },
    'f-tel': function (v) { return v.replace(/[^\d]/g, '').length >= 10; },
    'f-pc': function (v) { return /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(v.trim()); }
  };
  function check(id) { var el = d.getElementById(id), ok = rules[id](el.value); el.parentNode.classList.toggle('bad', !ok); el.setAttribute('aria-invalid', !ok); return ok; }
  Object.keys(rules).forEach(function (id) {
    var el = d.getElementById(id);
    el.addEventListener('input', function () { if (el.parentNode.classList.contains('bad')) check(id); });
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = Object.keys(rules).filter(function (id) { return !check(id); });
    if (bad.length) { d.getElementById(bad[0]).focus(); return; }
    done.hidden = false; done.focus();
    form.querySelector('button[type=submit]').disabled = true;
  });
})();
