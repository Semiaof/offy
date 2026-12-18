/* Collapsible navigation: tab / pill to hide and show, swipe, remembered per orientation,
   rail can live on the left or the right (long-press the tab), floating bar tucks away while reading downward. */
(function () {
  const nav = document.getElementById('nav'); if (!nav) return;
  const b = document.body;
  const mq = matchMedia('(min-width: 900px), (min-width: 640px) and (max-height: 520px)');
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  const key = () => mq.matches ? 'offy.navOffL' : 'offy.navOffP';
  const say = m => { try { if (typeof toast === 'function') toast(m, { ms: 1800 }); } catch (e) { } };
  const lang = () => (document.documentElement.lang || '').startsWith('en');

  const tab = document.createElement('button');
  tab.id = 'navTab'; tab.className = 'nav-tab'; tab.type = 'button';
  tab.innerHTML = '<svg class="nt-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><i class="nt-bar"></i>';
  b.appendChild(tab);

  const hidden = () => b.classList.contains('nav-off') || (mq.matches ? b.classList.contains('nav-auto') : b.classList.contains('nav-scroll'));
  function paint() {
    const h = hidden();
    tab.setAttribute('aria-expanded', String(!h));
    tab.setAttribute('aria-label', h ? (lang() ? 'Show menu' : 'แสดงเมนู') : (lang() ? 'Hide menu' : 'ซ่อนเมนู'));
  }
  function load() {
    b.classList.toggle('nav-off', get(key()) === '1');
    b.classList.toggle('rail-right', get('offy.navSide') === 'right');
    b.classList.remove('nav-scroll'); autoApply(); syncSettings();
  }
  // landscape: reading pages hide the rail by themselves (setting, on by default)
  const READ = /^#\/book(\/|$)/;
  const autoOn = () => get('offy.navAuto') !== '0';
  function autoApply() {
    b.classList.toggle('nav-auto', mq.matches && autoOn() && READ.test(location.hash));
    paint();
  }
  function syncSettings() {
    const sd = document.getElementById('sNavSide'), au = document.getElementById('sNavAuto');
    if (sd) { const v = b.classList.contains('rail-right') ? 'right' : 'left'; sd.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v === v)); }
    if (au) au.checked = autoOn();
  }
  function setSide(r) {
    b.classList.toggle('rail-right', r); set('offy.navSide', r ? 'right' : 'left'); syncSettings();
  }
  function setHidden(h) {
    b.classList.toggle('nav-off', h); set(key(), h ? '1' : '0');
    if (!h) { b.classList.remove('nav-scroll', 'nav-auto'); }
    paint();
  }
  function flipSide() {
    if (!mq.matches) return;
    const r = !b.classList.contains('rail-right'); setSide(r);
    say(r ? (lang() ? 'Menu moved to the right' : 'ย้ายเมนูไปขวา') : (lang() ? 'Menu moved to the left' : 'ย้ายเมนูไปซ้าย'));
  }

  // gestures: swipe toward the edge the bar lives on = hide, away from it = show; long-press the tab = switch side
  let g = null, swallow = false, lp = 0;
  function dirOf(dx, dy) {
    if (mq.matches) { const right = b.classList.contains('rail-right'); if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.2) return 0; return (dx > 0) === right ? 1 : -1; }
    if (Math.abs(dy) < 28 || Math.abs(dy) < Math.abs(dx) * 1.2) return 0; return dy > 0 ? 1 : -1;
  }
  function down(e, fromTab) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    g = { x: e.clientX, y: e.clientY, tab: fromTab, moved: false };
    clearTimeout(lp);
    if (fromTab) lp = setTimeout(() => { if (g && !g.moved) { swallow = true; g = null; flipSide(); } }, 600);
  }
  function move(e) { if (g && (Math.abs(e.clientX - g.x) > 8 || Math.abs(e.clientY - g.y) > 8)) { g.moved = true; clearTimeout(lp); } }
  function up(e) {
    clearTimeout(lp); if (!g) return;
    const d = dirOf(e.clientX - g.x, e.clientY - g.y); g = null;
    if (!d) return;
    swallow = true; setTimeout(() => { swallow = false; }, 350);
    if (d > 0 && !hidden()) setHidden(true);
    else if (d < 0 && hidden()) setHidden(false);
  }
  tab.addEventListener('pointerdown', e => down(e, true));
  nav.addEventListener('pointerdown', e => down(e, false));
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerup', up);
  addEventListener('pointercancel', () => { clearTimeout(lp); g = null; });
  document.addEventListener('click', e => { if (swallow && (e.target.closest('#navTab') || e.target.closest('#nav'))) { e.preventDefault(); e.stopPropagation(); swallow = false; } }, true);
  tab.addEventListener('click', () => setHidden(!hidden()));
  tab.addEventListener('contextmenu', e => e.preventDefault());

  // portrait: tuck the floating bar away while reading downward, bring it back on the way up
  let last = scrollY, tick = false;
  addEventListener('scroll', () => {
    if (mq.matches || tick) return; tick = true;
    requestAnimationFrame(() => {
      tick = false; const y = scrollY, dy = y - last;
      if (Math.abs(dy) < 10) return; last = y;
      if (b.classList.contains('immersive')) return;
      const was = b.classList.contains('nav-scroll');
      if (dy > 0 && y > 120) b.classList.add('nav-scroll');
      else if (dy < 0 || y < 60) b.classList.remove('nav-scroll');
      if (was !== b.classList.contains('nav-scroll')) paint();
    });
  }, { passive: true });
  addEventListener('hashchange', () => { b.classList.remove('nav-scroll'); last = scrollY; autoApply(); syncSettings(); });
  // settings page controls
  document.addEventListener('click', e => { const x = e.target.closest('#sNavSide button[data-v]'); if (x) setSide(x.dataset.v === 'right'); });
  document.addEventListener('change', e => { if (e.target.id === 'sNavAuto') { set('offy.navAuto', e.target.checked ? '1' : '0'); autoApply(); } });
  mq.addEventListener ? mq.addEventListener('change', load) : mq.addListener(load);
  load();
})();
