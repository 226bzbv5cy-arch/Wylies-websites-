(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var fmt = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });

  /* ---------- the project builder ---------- */
  var house = $('[data-house]');
  var NAMES = { garden: 'Garden room', extension: 'Rear extension', conservatory: 'Conservatory conversion', loft: 'Loft conversion', cladding: 'Cladding' };
  var SIZE_TXT = { s: '3 × 3 m', m: '4 × 3 m', l: '5 × 4 m', xl: '6 × 4 m' };
  var EXT_TXT = { s: '3 m', m: '4 m', l: '5 m' };
  var FIN_TXT = { cement: 'cementitious', composite: 'composite', timber: 'timber' };
  var state = { opts: [] };
  var convTimer;
  function val(name) { var i = $('input[name=' + name + ']:checked'); return i ? i.value : null; }
  function render() {
    var opts = $$('[data-opt-in]').filter(function (i) { return i.checked; }).map(function (i) { return i.value; });
    state.opts = opts;
    var gs = val('gsize'), es = val('esize'), fin = val('fin');
    $$('.iso-opt', house).forEach(function (g) {
      var o = g.getAttribute('data-opt'), sz = g.getAttribute('data-size');
      var on = opts.indexOf(o) > -1 && (!sz || sz === (o === 'garden' ? gs : es));
      g.classList.toggle('on', on);
    });
    var cons = $('.iso-opt[data-opt=conservatory]', house);
    clearTimeout(convTimer);
    if (opts.indexOf('conservatory') > -1) { if (!cons.classList.contains('converted')) convTimer = setTimeout(function () { cons.classList.add('converted'); }, 650); }
    else cons.classList.remove('converted');
    $$('.iso-clad', house).forEach(function (g) { g.classList.toggle('on', opts.indexOf('cladding') > -1 && g.getAttribute('data-fin') === fin); });
    $$('[data-sub]').forEach(function (f) { f.hidden = opts.indexOf(f.getAttribute('data-sub')) < 0; });

    // summary: only published prices; everything else is priced on survey
    var notes = [], priceK = 'Price', priceV = 'Free survey';
    if (opts.indexOf('garden') > -1) {
      var m2 = +$('input[name=gsize]:checked').getAttribute('data-m2');
      priceK = 'Garden room ' + SIZE_TXT[gs] + ' (' + m2 + ' m²), from';
      priceV = fmt.format(m2 * 900);
      notes.push('Garden room ' + SIZE_TXT[gs] + ': from £900 per m², our published price. Ready to use in a matter of weeks.');
    }
    if (opts.indexOf('extension') > -1) notes.push('Rear extension, ' + EXT_TXT[es] + ' out: designed with you, then we handle planning, building regulations and structural calculations. Priced on survey.');
    if (opts.indexOf('conservatory') > -1) notes.push('Conservatory conversion: no planning permission needed, done in a matter of weeks. Priced on survey.');
    if (opts.indexOf('loft') > -1) notes.push('Loft conversion: priced on survey.');
    if (opts.indexOf('cladding') > -1) notes.push('Cladding in ' + FIN_TXT[fin] + ': low maintenance. Priced on survey.');
    if (!notes.length) notes.push('Pick a project to see what’s involved.');
    if (opts.length > 1 && opts.indexOf('garden') > -1) priceK = priceK.replace('Garden room', 'Garden room alone');
    $('[data-price-k]').textContent = priceK;
    $('[data-price]').textContent = priceV;
    var ul = $('[data-notes]'); ul.textContent = '';
    notes.forEach(function (n) { var li = document.createElement('li'); li.textContent = n; ul.appendChild(li); });
    var cap = opts.length ? 'Your house, plus: ' + opts.map(function (o) {
      return NAMES[o] + (o === 'garden' ? ' ' + SIZE_TXT[gs] : o === 'extension' ? ' ' + EXT_TXT[es] : o === 'cladding' ? ' (' + FIN_TXT[fin] + ')' : '');
    }).join(', ') + '.' : 'Your house, as it is today.';
    $('[data-cap]').textContent = cap;
  }
  if (house) {
    $$('.build input').forEach(function (i) { i.addEventListener('change', render); });
    render();
  }

  /* ---------- gallery tabs ---------- */
  var tabs = $$('.tabs [role=tab]');
  function tab(i, focus) {
    tabs.forEach(function (t, k) { var on = k === i; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute('aria-controls')).hidden = !on; });
    if (focus) tabs[i].focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { tab(i); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); tab((i + 1) % tabs.length, true); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); tab((i - 1 + tabs.length) % tabs.length, true); }
    });
  });

  /* ---------- top bar: hide on scroll down, show on scroll up (transform only) ---------- */
  var top = $('[data-top]'), lastY = 0, hidden = false, tick = false;
  window.addEventListener('scroll', function () {
    if (tick) return; tick = true;
    requestAnimationFrame(function () {
      tick = false; var y = window.scrollY;
      var h = y > lastY + 6 && y > 300, s = y < lastY - 6 || y < 300;
      if (h && !hidden) { top.style.transform = 'translateY(-90px)'; hidden = true; }
      else if (s && hidden) { top.style.transform = ''; hidden = false; }
      lastY = y;
    });
  }, { passive: true });
  top.style.transition = 'transform .35s ease';

  /* ---------- stepped survey form ---------- */
  var f = $('[data-qf]');
  if (!f) return;
  var steps = $$('[data-step]', f), dots = $$('.qf__dots i', f);
  var back = $('[data-back]', f), count = $('[data-count]', f), done = $('[data-done]', f), err = $('[data-err]', f), tel = $('#qf-tel', f);
  var pre = $('[data-pre-note]', f), extra = '';
  var cur = 0;
  function go(i, focus) {
    cur = i;
    steps.forEach(function (s, k) { s.classList.toggle('is-on', k === i); });
    dots.forEach(function (d, k) { d.classList.toggle('on', k <= i); });
    back.hidden = i === 0; count.textContent = (i + 1) + ' of 4';
    if (focus) { var t = i === 3 ? tel : (steps[i].querySelector('input:checked') || steps[i].querySelector('input')); if (t) t.focus({ preventScroll: true }); }
  }
  steps.forEach(function (s, k) { s.addEventListener('change', function (e) { if (e.target.type === 'radio' && k < 3) setTimeout(function () { go(k + 1, true); }, 180); }); });
  back.addEventListener('click', function () { if (cur > 0) go(cur - 1, true); });
  function prefill(job, note) {
    var r = $('input[name=job][value="' + job + '"]', f);
    if (r) { r.checked = true; extra = note || ''; pre.textContent = note ? 'From your plan: ' + note : ''; pre.hidden = !note; go(1, false); }
  }
  // builder -> form, choices carried over
  var goBtn = $('[data-go]');
  if (goBtn) goBtn.addEventListener('click', function () {
    var o = state.opts;
    if (!o.length) return;
    var job = o.length > 1 ? 'More than one' : { garden: 'Garden room', extension: 'Extension', conservatory: 'Conservatory conversion', loft: 'Loft conversion', cladding: 'Cladding' }[o[0]];
    prefill(job, $('[data-cap]').textContent.replace('Your house, plus: ', ''));
  });
  $$('[data-pre]').forEach(function (a) { a.addEventListener('click', function () { prefill(a.getAttribute('data-pre')); }); });
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = tel.value.replace(/[^\d+]/g, ''), bad = v.length < 10;
    tel.parentNode.classList.toggle('bad', bad); err.hidden = !bad;
    if (bad) { tel.setAttribute('aria-invalid', 'true'); tel.focus(); return; }
    tel.removeAttribute('aria-invalid');
    var d = new FormData(f);
    steps.forEach(function (s) { s.classList.remove('is-on'); s.hidden = true; });
    $('.qf__top', f).hidden = true;
    $('[data-sum]', f).textContent = [d.get('job'), d.get('town'), d.get('when')].filter(Boolean).join(', ') + '.' + (extra ? ' Plan: ' + extra : '');
    done.hidden = false; done.focus();
  });
  go(0, false);
})();
