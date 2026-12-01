/* Ye Olde Swan preview: walk-in hero, tour, booking flow. No network calls. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduced = document.documentElement.classList.contains('rm');

  /* ---------- London time, open status, today's row ---------- */
  function londonNow() {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
      const get = t => (parts.find(p => p.type === t) || {}).value;
      const days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      return { day: days[get('weekday')], mins: (+get('hour')) * 60 + (+get('minute')) };
    } catch (e) { const d = new Date(); return { day: d.getDay(), mins: d.getHours() * 60 + d.getMinutes() }; }
  }
  const now = londonNow();
  const status = $('#status');
  if (status) {
    const m = now.mins;
    let txt;
    if (m >= 720 && m < 1200) txt = '<b>Open now.</b> Bar till 11pm, kitchen till 8pm.';
    else if (m >= 1200 && m < 1380) txt = '<b>Open now</b> till 11pm. Kitchen closed at 8pm.';
    else if (m < 720) txt = '<b>Opens at 12 noon today</b>, till 11pm.';
    else txt = '<b>Closed for the night.</b> Back at 12 noon.';
    status.innerHTML = txt;
  }
  const todayRow = $(`#hours-body tr[data-day="${now.day}"]`);
  if (todayRow) todayRow.classList.add('is-today');

  /* ---------- Walk: up the High Street, through the porch ---------- */
  const walk = $('.walk');
  const facade = $('.walk__facade');
  const word = $('.walk__word');
  const intro = $('.walk__intro');
  const hint = $('.walk__hint');
  const inside = $('.walk__inside');
  const sign = $('#sign');
  const dock = $('.dock');
  let ticking = false;

  function frame() {
    ticking = false;
    const vh = window.innerHeight;
    if (walk && !reduced) {
      const r = walk.getBoundingClientRect();
      const span = r.height - vh;
      const p = span > 0 ? clamp(-r.top / span) : 0;
      const a = clamp((p - 0.03) / 0.62);
      const ease = a * a * (3 - 2 * a);
      const scale = 1 + ease * ease * 7.5;
      facade.style.transform = `scale(${scale.toFixed(4)})`;
      word.style.transform = `translate3d(0, ${(-ease * 22).toFixed(2)}svh, 0) scale(${(1 + ease * 0.18).toFixed(4)})`;
      word.style.opacity = clamp(1 - ease * 1.7).toFixed(3);
      const io = clamp(1 - p * 7);
      intro.style.opacity = io.toFixed(3);
      intro.style.transform = `translate3d(0, ${((1 - io) * -16).toFixed(1)}px, 0)`;
      hint.style.opacity = clamp(1 - p * 10).toFixed(3);
      const b = clamp((p - 0.4) / 0.28);
      inside.style.opacity = b.toFixed(3);
      inside.style.transform = `scale(${(1.22 - 0.22 * b).toFixed(4)})`;
      walk.classList.toggle('is-in', p > 0.7);
    }
    const past = window.scrollY > vh * 0.6;
    sign.classList.toggle('is-solid', past && !(walk && walk.getBoundingClientRect().bottom > vh * 0.5));
    dock.classList.toggle('is-on', window.scrollY > vh * 0.9);
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  frame();

  /* ---------- Videos: play only while on screen ---------- */
  const vids = $$('video[autoplay], video[data-lazy-video]').filter(v => !v.closest('.tour'));
  if ('IntersectionObserver' in window) {
    const vio = new IntersectionObserver(entries => {
      entries.forEach(e => {
        const v = e.target;
        if (e.isIntersecting && !reduced) { if (v.preload === 'none') v.preload = 'auto'; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
        else v.pause();
      });
    }, { rootMargin: '200px 0px' });
    vids.forEach(v => { v.removeAttribute('autoplay'); v.pause(); vio.observe(v); });
  }

  /* ---------- Map: load on tap ---------- */
  const mapBtn = $('#map-btn');
  if (mapBtn) mapBtn.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = 'https://www.google.com/maps?q=Ye+Olde+Swan,+15+High+St,+Brightlingsea+CO7+0AE&z=17&output=embed';
    f.title = 'Map showing Ye Olde Swan, 15 High Street, Brightlingsea';
    f.loading = 'lazy';
    f.referrerPolicy = 'no-referrer-when-downgrade';
    $('#map').appendChild(f);
    mapBtn.remove();
  });

  /* ---------- Booking flow (preview only, nothing is sent) ---------- */
  const form = $('#book');
  if (form) {
    const arrive = $('#arrive');
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const t = new Date(); arrive.min = iso(t);
    const counts = { nights: 1, guests: 2 };
    const limits = { nights: [1, 14], guests: [1, 4] };
    const fmt = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    function summary() {
      const s = $('#sum1');
      if (!arrive.value) { s.textContent = ''; return; }
      const a = new Date(arrive.value + 'T12:00:00');
      const l = new Date(a); l.setDate(l.getDate() + counts.nights);
      s.textContent = `Arriving ${fmt(a)}, leaving ${fmt(l)}. ${counts.nights} night${counts.nights > 1 ? 's' : ''}.`;
    }
    $$('[data-inc],[data-dec]', form).forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.inc || b.dataset.dec;
      counts[k] = clamp(counts[k] + (b.dataset.inc ? 1 : -1), limits[k][0], limits[k][1]);
      $('#' + k).textContent = counts[k];
      summary();
    }));
    arrive.addEventListener('change', () => { arrive.removeAttribute('aria-invalid'); summary(); });
    function show(n) {
      $$('.book__step', form).forEach(f => { const on = f.dataset.step === String(n); f.hidden = !on; f.classList.toggle('is-on', on); });
      $$('[data-step-tab]', form).forEach(tb => tb.classList.toggle('is-on', +tb.dataset.stepTab <= n));
      const first = $(`.book__step[data-step="${n}"] input, .book__step[data-step="${n}"] textarea, .book__step[data-step="${n}"] button`, form);
      if (first) first.focus({ preventScroll: true });
    }
    function valid(fields) {
      let ok = true;
      fields.forEach(f => { const bad = !f.value.trim() || (f.min && f.value < f.min); f.setAttribute('aria-invalid', bad ? 'true' : 'false'); if (bad && ok) { f.focus(); ok = false; } });
      return ok;
    }
    $$('[data-go]', form).forEach(b => b.addEventListener('click', () => {
      const to = +b.dataset.go;
      if (to === 2 && !valid([arrive])) return;
      show(to);
    }));
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!valid([form.elements.name, form.elements.phone])) return;
      $$('.book__step', form).forEach(f => { f.hidden = true; });
      $('.book__steps', form).hidden = true;
      const done = $('#book-done'); done.hidden = false;
      $('#book-again').focus();
    });
    $('#book-again').addEventListener('click', () => {
      form.reset(); counts.nights = 1; counts.guests = 2; $('#nights').textContent = 1; $('#guests').textContent = 2; summary();
      $('#book-done').hidden = true; $('.book__steps', form).hidden = false; show(1);
    });
  }

  /* ---------- Tour: step inside ---------- */
  const STOPS = [
    { room: 'The High Street', title: 'Number 15, High Street.', text: 'Black-and-white gables, bay windows and the swan over the porch. The oldest part of the building goes back to the 1500s.', src: 'assets/img/front-full.webp', w: 1254, h: 1254, spot: [0.447, 0.69], go: 'Through the porch', label: 'Photo: Ye Olde Swan' },
    { room: 'The bar', title: 'Up to the bar.', text: 'Handpumps along the front, spirits lit up behind. Ghost Ship, London Pride and Doom Bar have all been on lately.', src: 'assets/img/bar-wide.webp', w: 2000, h: 1125, spot: [0.78, 0.6], go: 'Find a table', label: 'Photo: Ye Olde Swan' },
    { room: 'The dining room', title: 'Lunch at table 3.', text: 'Lunch Monday to Saturday from 12 till 3, and food every day until 8.', src: 'assets/img/ciabatta.webp', w: 1100, h: 1466, spot: [0.5, 0.3], go: 'Head upstairs', label: 'Photo: Ye Olde Swan' },
    { room: 'Upstairs', title: 'Your room for the night.', text: 'Bed & breakfast rooms above the bar, on the High Street.', video: 'assets/video/room.mp4', poster: 'assets/video/room.webp', w: 1280, h: 720, spot: [0.62, 0.5], go: 'Down to breakfast', label: 'Illustrative footage, not filmed at the Swan' },
    { room: 'Breakfast', title: 'Breakfast, cooked downstairs.', text: 'A full cooked breakfast from the pub kitchen before you head out.', src: 'assets/img/breakfast.webp', w: 1400, h: 1050, spot: [0.5, 0.55], go: 'Finish the tour', label: 'Photo: Ye Olde Swan' }
  ];
  const tour = $('#tour');
  if (!tour) return;
  const layers = $$('.tour__layer', tour);
  const spot = $('#tour-spot');
  let idx = 0, front = 0, lastFocus = null, isOpen = false;
  const stopsList = $('#tour-stops');
  STOPS.forEach((s, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button'); b.type = 'button'; b.textContent = s.room;
    b.addEventListener('click', () => { go(i); toggleMap(false); });
    li.appendChild(b); stopsList.appendChild(li);
  });
  $('#tour-total').textContent = STOPS.length;

  function placeSpot() {
    const s = STOPS[idx]; const vw = window.innerWidth, vh = window.innerHeight;
    const sc = Math.max(vw / s.w, vh / s.h);
    const x = (vw - s.w * sc) / 2 + s.spot[0] * s.w * sc;
    const y = (vh - s.h * sc) / 2 + s.spot[1] * s.h * sc;
    spot.style.left = clamp(x, 90, vw - 90) + 'px';
    const capTop = $('.tour__caption', tour).getBoundingClientRect().top || vh - 220;
    spot.style.top = clamp(y, 120, capTop - 50) + 'px';
  }
  function paint(layer, s) {
    const img = $('img', layer), vid = $('video', layer);
    if (s.video) {
      layer.classList.add('is-video');
      vid.poster = s.poster; if (vid.getAttribute('src') !== s.video) vid.src = s.video;
      const pr = vid.play(); if (pr && pr.catch) pr.catch(() => {});
    } else {
      layer.classList.remove('is-video'); vid.pause();
      img.src = s.src;
    }
  }
  function go(i) {
    tour.classList.remove('is-end'); $('#tour-end').hidden = true;
    idx = clamp(i, 0, STOPS.length - 1);
    const s = STOPS[idx];
    const next = 1 - front;
    paint(layers[next], s);
    layers[next].classList.add('is-on'); layers[front].classList.remove('is-on');
    const old = layers[front]; setTimeout(() => { if (!old.classList.contains('is-on')) $('video', old).pause(); }, 900);
    front = next;
    $('#tour-n').textContent = idx + 1;
    $('#tour-room').textContent = s.room;
    $('#tour-title').textContent = s.title;
    $('#tour-text').textContent = s.text;
    $('#tour-label').textContent = s.label;
    $('#tour-spot-label').textContent = s.go;
    spot.setAttribute('aria-label', s.go);
    $$('button', stopsList).forEach((b, k) => { if (k === idx) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    placeSpot();
  }
  function end() { tour.classList.add('is-end'); $('#tour-end').hidden = false; $('#tour-book').focus(); }
  function toggleMap(force) {
    const m = $('#tour-map'); const on = typeof force === 'boolean' ? force : m.hidden;
    m.hidden = !on; $('#tour-map-btn').setAttribute('aria-expanded', String(on));
  }
  function open(i = 0) {
    lastFocus = document.activeElement; isOpen = true;
    tour.hidden = false; tour.setAttribute('aria-hidden', 'false');
    document.body.classList.add('tour-open');
    requestAnimationFrame(() => tour.classList.add('is-open'));
    go(i);
    $('#tour-close').focus();
  }
  function close() {
    isOpen = false; tour.classList.remove('is-open'); tour.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('tour-open');
    $$('video', tour).forEach(v => v.pause());
    setTimeout(() => { if (!isOpen) tour.hidden = true; }, 450);
    toggleMap(false);
    if (lastFocus) lastFocus.focus();
  }
  $$('[data-tour]').forEach(b => b.addEventListener('click', () => open(0)));
  $('#tour-close').addEventListener('click', close);
  $('#tour-next').addEventListener('click', () => idx < STOPS.length - 1 ? go(idx + 1) : end());
  $('#tour-prev').addEventListener('click', () => go(idx - 1));
  spot.addEventListener('click', () => idx < STOPS.length - 1 ? go(idx + 1) : end());
  $('#tour-map-btn').addEventListener('click', () => toggleMap());
  $('#tour-again').addEventListener('click', () => go(0));
  $('#tour-book').addEventListener('click', () => { close(); location.hash = '#book'; $('#arrive').focus({ preventScroll: false }); });
  window.addEventListener('resize', () => { if (isOpen) placeSpot(); });
  document.addEventListener('keydown', e => {
    if (!isOpen) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') idx < STOPS.length - 1 ? go(idx + 1) : end();
    else if (e.key === 'ArrowLeft') go(idx - 1);
    else if (e.key === 'Tab') {
      const f = $$('button, a[href], input', tour).filter(el => !el.closest('[hidden]') && el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  let tx = null;
  tour.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  tour.addEventListener('touchend', e => {
    if (tx === null) return; const dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 60) dx < 0 ? (idx < STOPS.length - 1 ? go(idx + 1) : end()) : go(idx - 1);
  }, { passive: true });
})();
