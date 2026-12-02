(function () {
  'use strict';
  var d = document;

  /* Hero jet-wash (Curbside reference): pinned, full-bleed, ONE clean line crosses the patio as you scroll.
     - CSS scroll-driven animation moves the grime wrapper where supported (compositor, transform-only).
     - Elsewhere: one passive scroll listener + rAF writes a single custom property (--p) used by transforms.
     - The meter reads where the wash really is, so the % always equals the area revealed.
     - Captions step with the wash. Both photos are decoded before the stage goes live. */
  var wash = d.querySelector('.wash'), stage = d.getElementById('stage');
  if (wash && stage) {
    var num = wash.querySelector('.meter__n'), ticks = [].slice.call(wash.querySelectorAll('.meter__ticks i'));
    var grime = stage.querySelector('.grime');
    var still = window.matchMedia('(prefers-reduced-motion: reduce)');
    var cssTL = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()'));
    var last = -1, lastP = -1, ticking = false, top = 0, span = 1, stageNo = '0';
    var show = function (pct) {
      if (pct === last) return; last = pct;
      num.textContent = pct + '%';
      for (var j = 0; j < ticks.length; j++) ticks[j].classList.toggle('off', pct < (j + 1) * 5);
      var s = pct < 30 ? '0' : pct < 64 ? '1' : pct < 97 ? '2' : '3';
      if (s !== stageNo) { stageNo = s; wash.setAttribute('data-stage', s); }
    };
    var measure = function () {
      top = wash.getBoundingClientRect().top + window.pageYOffset;
      span = Math.max(1, wash.offsetHeight - window.innerHeight);
    };
    /* fallback mapping, same range as the CSS: contain 4% .. contain 80% */
    var progress = function () {
      var raw = (window.pageYOffset - top) / span;
      return Math.max(0, Math.min(1, (raw - 0.04) / 0.76));
    };
    var settle;
    var update = function () {
      ticking = false;
      var p;
      if (cssTL) {
        var m = getComputedStyle(grime).transform, w = grime.offsetWidth || 1;
        p = (m && m !== 'none') ? new DOMMatrixReadOnly(m).m41 / w : 0;
        p = Math.max(0, Math.min(1, p));
        /* keep reading only while the timeline is still catching up with the scroll */
        if (p !== lastP) { lastP = p; requestAnimationFrame(settle); }
      } else {
        p = progress();
        stage.style.setProperty('--p', p.toFixed(4));
      }
      show(Math.round(p * 100));
    };
    /* one extra read on the next frame catches the timeline after the scroll settles */
    settle = function () { if (!ticking) { ticking = true; update(); } };
    var onScroll = function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    var imgs = [].slice.call(stage.querySelectorAll('img'));
    if (still.matches) {
      /* reduced motion: half-and-half with a before / halfway / after toggle; the headline is shown */
      num.textContent = '50%'; for (var j = 0; j < ticks.length; j++) ticks[j].classList.toggle('off', j >= 10);
      wash.setAttribute('data-stage', '3');
      var bs = [].slice.call(stage.querySelectorAll('.wash__ba button'));
      bs.forEach(function (b) {
        b.addEventListener('click', function () {
          var v = +b.getAttribute('data-p'), pct = Math.round(v * 100);
          stage.style.setProperty('--p', v); num.textContent = pct + '%';
          for (var k = 0; k < ticks.length; k++) ticks[k].classList.toggle('off', pct < (k + 1) * 5);
          bs.forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        });
      });
    } else {
      show(0);
      Promise.all(imgs.map(function (i) { return i.decode ? i.decode().catch(function () {}) : null; })).then(function () {
        wash.classList.add('is-live');
        if (cssTL) wash.classList.add('css-tl');
        measure(); update();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', function () { measure(); onScroll(); }, { passive: true });
      });
    }
  }

  /* Clean this patio: drag to jet-wash a grime layer off their own photo.
     Small canvas mask (DPR capped at 1.5). We draw only on pointermove, never in a loop, and count
     the % on a coarse 24 x 32 grid instead of reading pixels back. */
  var cv = d.getElementById('scrub-cv');
  if (cv && cv.getContext) {
    var ctx = cv.getContext('2d'), pad = cv.parentNode, hint = d.getElementById('scrub-hint'),
        sn = d.getElementById('scrub-n'), done = d.getElementById('scrub-done'),
        GX = 24, GY = 32, grid = new Uint8Array(GX * GY), cleaned = 0, W = 0, H = 0, R = 0, dpr = 1,
        dirt = new Image(), lastPt = null, ready = false, finished = false, pendingPct = false;
    dirt.src = 'assets/img/patio-2-grime-m.webp';
    var paint = function () {
      var r = pad.getBoundingClientRect();
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      W = Math.round(r.width * dpr); H = Math.round(r.height * dpr);
      cv.width = W; cv.height = H; R = Math.max(26, W * 0.085);
      /* cover-fit the grime photo, exactly like object-fit: cover on the clean photo below */
      var s = Math.max(W / dirt.naturalWidth, H / dirt.naturalHeight), dw = dirt.naturalWidth * s, dh = dirt.naturalHeight * s;
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(dirt, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.globalCompositeOperation = 'destination-out';
      grid.fill(0); cleaned = 0; finished = false; cv.classList.remove('is-gone');
      hint.classList.remove('is-off'); sn.textContent = '0%'; done.textContent = '';
    };
    var brush = function (x, y) {
      var g = ctx.createRadialGradient(x, y, R * 0.25, x, y, R);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.2832); ctx.fill();
      /* mark grid cells inside ~70% of the brush as clean */
      var cw = W / GX, ch = H / GY, rr = R * 0.7,
          x0 = Math.max(0, Math.floor((x - rr) / cw)), x1 = Math.min(GX - 1, Math.floor((x + rr) / cw)),
          y0 = Math.max(0, Math.floor((y - rr) / ch)), y1 = Math.min(GY - 1, Math.floor((y + rr) / ch));
      for (var gy = y0; gy <= y1; gy++) for (var gx = x0; gx <= x1; gx++) {
        var cx = (gx + 0.5) * cw - x, cy = (gy + 0.5) * ch - y, i = gy * GX + gx;
        if (!grid[i] && cx * cx + cy * cy <= rr * rr) { grid[i] = 1; cleaned++; }
      }
    };
    var pctNow = function () { return Math.round(cleaned / (GX * GY) * 100); };
    var flushPct = function () {
      pendingPct = false;
      var pc = pctNow(); sn.textContent = pc + '%';
      if (pc >= 96 && !finished) { finished = true; sn.textContent = '100%'; cv.classList.add('is-gone'); done.textContent = 'Clean. That’s the stone under the green.'; }
    };
    var pt = function (e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr }; };
    cv.addEventListener('pointerdown', function (e) {
      if (!ready) return; cv.setPointerCapture(e.pointerId); lastPt = pt(e); brush(lastPt.x, lastPt.y);
      hint.classList.add('is-off');
    });
    cv.addEventListener('pointermove', function (e) {
      if (!ready || !lastPt) return;
      var p = pt(e), dx = p.x - lastPt.x, dy = p.y - lastPt.y, dist = Math.sqrt(dx * dx + dy * dy), steps = Math.max(1, Math.ceil(dist / (R * 0.35)));
      for (var k = 1; k <= steps; k++) brush(lastPt.x + dx * k / steps, lastPt.y + dy * k / steps);
      lastPt = p;
      if (!pendingPct) { pendingPct = true; requestAnimationFrame(flushPct); }
    });
    var end = function () { lastPt = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('pointerleave', end);
    d.getElementById('scrub-reset').addEventListener('click', function () { if (ready) paint(); });
    d.getElementById('scrub-all').addEventListener('click', function () {
      if (!ready) return; grid.fill(1); cleaned = GX * GY; ctx.clearRect(0, 0, W, H); hint.classList.add('is-off'); flushPct();
    });
    /* build the canvas only when the section comes near the screen */
    var start = function () {
      dirt.decode().catch(function () {}).then(function () { ready = true; paint(); });
      var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (ready && Math.abs(pad.getBoundingClientRect().width * dpr - W) > 2) paint(); }, 200); });
    };
    if ('IntersectionObserver' in window) {
      var sio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { sio.disconnect(); start(); } }, { rootMargin: '400px 0px' });
      sio.observe(pad);
    } else start();
  }

  /* Braintree District bin plans, from ecocleanonline.co.uk/braintree-bin-cleaning-plans */
  var PLANS = [
    { n: 'Garden Waste Only Plan', p: 7, b: ['garden'], f: 'Garden bin cleaned every 4 weeks' },
    { n: 'Black Bin Plan', p: 8, b: ['black'], f: 'Bin cleaned every 3 weeks' },
    { n: 'Kitchen Plan', p: 12, b: ['black', 'caddy'], f: 'Bin and caddy cleaned every 3 weeks' },
    { n: 'Garden Plan', p: 14, b: ['black', 'garden'], f: 'Rubbish bin every 3 weeks, garden bin every 4 weeks' },
    { n: 'Home Plan', p: 18, b: ['black', 'caddy', 'garden'], f: 'Rubbish bin and caddy every 3 weeks, garden bin every 4 weeks' },
    { n: 'Recycling Plan', p: 23, b: ['black', 'caddy', 'blue', 'red'], f: 'Rubbish bin and caddy every 3 weeks, recycling bins every 4 weeks' },
    { n: 'Complete Home Plan', p: 29, b: ['black', 'caddy', 'garden', 'blue', 'red'], f: 'Rubbish bin and caddy every 3 weeks, recycling and garden bins every 4 weeks' }
  ];
  var btns = d.querySelectorAll('.bin'), box = d.querySelector('.bins__r');
  var elPlan = d.getElementById('b-plan'), elPrice = d.getElementById('b-price'), elFreq = d.getElementById('b-freq'), elNote = d.getElementById('b-note');
  var chosen = null;
  function calc() {
    var sel = [].filter.call(btns, function (b) { return b.getAttribute('aria-pressed') === 'true'; }).map(function (b) { return b.getAttribute('data-b'); });
    box.classList.toggle('is-none', !sel.length);
    if (!sel.length) { chosen = null; elPlan.textContent = 'Pick at least one bin'; elPrice.textContent = '£0'; elFreq.textContent = ''; elNote.textContent = ''; return; }
    var fit = PLANS.filter(function (p) { return sel.every(function (s) { return p.b.indexOf(s) > -1; }); })[0];
    chosen = fit;
    elPlan.textContent = fit.n; elPrice.textContent = '£' + fit.p; elFreq.textContent = fit.f;
    var extra = fit.b.filter(function (b) { return sel.indexOf(b) < 0; });
    var names = { black: 'black bin', caddy: 'food caddy', garden: 'garden waste bin', blue: 'blue lid bin', red: 'red lid bin' };
    elNote.textContent = extra.length ? 'This is the plan that covers your bins. It also includes the ' + extra.map(function (e) { return names[e]; }).join(' and ') + '.' : '';
  }
  btns.forEach(function (b) {
    b.addEventListener('click', function () { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); calc(); });
  });
  calc();
  d.getElementById('b-go').addEventListener('click', function () {
    var r = d.getElementById('svc-bins'); if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
    if (chosen) d.getElementById('q-plan').value = chosen.n + ' (£' + chosen.p + '/month)';
  });
})();
