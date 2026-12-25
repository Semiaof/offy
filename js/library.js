/* Library of Limu · new offy v6 — คลังคำศัพท์ (word bank page), redesign 2026-12-11 (from proto/libE, approved).
   The app's own Dict module still does everything (search, filters, five.js, poly.js, word sheet, speech…);
   this file changes how the page looks and adds:
   ① one word-set menu: All · HSK 3.0 (1–6, 7–9 in one row) · Beyond HSK · My words, counts follow every filter
   ② stuck to the top → only the search bar, with a level pill and a filter button inside it
   ③ A–Z on the right edge of the list (sliding pill) + sticky letter headers, status edge on each row
   ④ every filter dropdown is the same custom menu; language settings in a small card beside "Any status" */
(function () {
  if (typeof Dict === 'undefined' || !$('#qLevels')) return;
  const LET = 'ABCDEFGHJKLMNOPQRSTWXYZ'.split('');
  const qBar = $('#v-dict .q-bar'), filters = $('#v-dict .q-filters'), chips = $('#qLevels');
  qBar.id = qBar.id || 'qBar';

  /* ---------- markup ---------- */
  chips.classList.add('lib-hide');
  filters.insertAdjacentHTML('afterbegin', `<div class="lv-dd" id="qLvWrap"><button class="chip lv-btn" id="qLv" aria-haspopup="listbox" aria-expanded="false"></button></div>
    <button class="chip f-chip" id="qFive">${ic('globe')}<span>${T('5 ภาษา')}</span> <small id="qFiveN"></small></button>`);
  qBar.insertAdjacentHTML('beforeend', `<div class="lv-menu" id="qLvMenu" role="listbox" hidden></div>`);
  [['qPos', 'cards'], ['qXf', 'ear'], ['qTopic', 'compass'], ['qBook', 'books'], ['qStatus', 'target']].forEach(([id, icon]) => {
    const s = $('#' + id); if (!s) return;
    const l = document.createElement('label'); l.className = 'fsel'; l.innerHTML = ic(icon);
    s.before(l); l.appendChild(s);
  });
  const srch = $('.search', qBar);
  // the search bar's buttons sit in one row: clear · pen · (stuck: level pill · filters)
  srch.insertAdjacentHTML('beforeend', `<span class="q-acts" id="qActs"></span>`);
  $('#qActs').append(...[$('#qClear'), $('.q-pen', srch)].filter(Boolean));
  $('#qActs').insertAdjacentHTML('beforeend', `<button class="clr q-mini-lv" id="qLvMini" aria-label="${T('ระดับ')}"></button><button class="clr q-mini-f" id="qFBtn" aria-label="${T('ตัวกรอง')}">${ic('sliders')}<i class="n" id="qFN"></i></button>`);
  const list = $('#qList'), lw = document.createElement('div');
  lw.className = 'lw'; lw.id = 'lw'; list.before(lw); lw.appendChild(list);
  lw.insertAdjacentHTML('beforeend', `<aside class="az-col" id="azCol"><div class="az" id="az" aria-label="A–Z"><div class="az-in" id="azIn"></div></div></aside>`);
  document.body.insertAdjacentHTML('beforeend', `<div class="az-bub" id="azBub"><b></b><small></small></div>`);

  /* ---------- levels ---------- */
  // word sets beside HSK: X = beyond HSK (level key 10, so the app's own +st.lvl filter works), C = my words
  const XK = '10', XL = 10;
  Object.assign(window.OFFY_EN || {}, { 'นอก HSK': 'Beyond HSK', 'ทุกชุดคำ': 'All word sets' });
  const isSet = k => k === 'all' || k === 'C' || k === XK;
  const SET_IC = { all: 'books', C: 'user', [XK]: 'sparkle' };
  const LN = k => { k = String(k); return k === 'all' ? T('ทุกชุดคำ') : k === 'C' ? T('คำของฉัน') : k === XK ? T('นอก HSK') : /^7/.test(k) ? 'HSK 7–9' : 'HSK ' + k; };
  const NUM = k => SET_IC[k] ? ic(SET_IC[k]) : /^7/.test(k) ? '7–9' : String(k);
  const lvC = k => k === 'all' ? 'var(--ink)' : lvlColor(k === 'C' ? 'C' : /^7/.test(k) ? 7 : +k);
  const pill = k => `<b class="lv-pill">${NUM(k)}</b>`;
  const keep = w => (!Dict.st._five || FIVE.has(w.id)) && (!Dict.st.topic || (w._t1 && w._t1.includes(Dict.st.topic)));
  // every filter counts: 5 languages, topic, part of speech, status, 多音/离合 and the search words, like the list itself
  const poolOf = k => F5REF.with(() => {
    const st = Dict.st;
    let p = (k === 'all' ? WORDS : levelWords(k === 'C' ? 'C' : +k)).filter(keep);
    if (st.pos) p = p.filter(w => w._pk === st.pos);
    if (st.status) p = p.filter(w => Stats.status(w.id) === st.status);
    return Dict.search(st.q || '', p);
  });
  const keys = () => $$('.chip:not(.f-chip)', chips).map(b => [b.dataset.l, b.textContent.trim()]);
  function paintLevel() {
    const k = Dict.st.lvl, n = poolOf(k).length;
    for (const b of [$('#qLv'), $('#qLvMini')]) b.style.setProperty('--c', lvC(k));
    $('#qLv').innerHTML = (isSet(k) ? `${pill(k)}<span class="lv-nm">${esc(LN(k))}</span>` : `${ic('grad')}<span class="lv-hsk">HSK</span>${pill(k)}`)
      + `<small>${fmtNum(n)}</small><svg class="ic chev" aria-hidden="true"><use href="#i-chev-d"/></svg>`;
    $('#qLv').classList.toggle('is-set', isSet(k)); $('#qLvMini').title = LN(k);
    $('#qLvMini').innerHTML = pill(k);
    $('#qFive').classList.toggle('on', !!Dict.st._five); $('#qFiveN').textContent = fmtNum(FIVE.count);
    const nf = [Dict.st._five, Dict.st.pos, Dict.st.xf, Dict.st.topic, Dict.st.book, Dict.st.status].filter(Boolean).length;
    $('#qFN').textContent = nf || '';
  }
  function menuHTML() {
    const ks = keys().map(x => x[0]), st = Dict.st.lvl, n = {};
    ks.forEach(k => { n[k] = poolOf(k).length; });
    const lv = ks.filter(k => !isSet(k)), hsk = lv.reduce((a, k) => a + n[k], 0);
    const row = k => `<button class="ls-it${k === st ? ' on' : ''}${n[k] ? '' : ' zero'}" role="option" aria-selected="${k === st}" data-l="${k}" style="--c:${lvC(k)}">
        <b class="lv-pill">${NUM(k)}</b><span>${esc(LN(k))}</span><small>${fmtNum(n[k])}</small>${ic('check', 'ok')}</button>`;
    const short = x => x >= 1000 ? (Math.round(x / 100) / 10 + 'k').replace('.0k', 'k') : String(x);
    return row('all')
      + `<div class="ls-grp"><div class="ls-h"><span>HSK 3.0</span><small>${fmtNum(hsk)}</small></div>
        <div class="lv-row" style="--n:${lv.length}">${lv.map(k => `<button class="lv-cell${k === st ? ' on' : ''}${n[k] ? '' : ' zero'}" role="option" aria-selected="${k === st}" aria-label="${esc(LN(k))} · ${fmtNum(n[k])}" title="${esc(LN(k))} · ${fmtNum(n[k])}" data-l="${k}" style="--c:${lvC(k)}"><b class="lv-pill">${NUM(k)}</b><small>${short(n[k])}</small></button>`).join('')}</div></div>`
      + ks.filter(k => isSet(k) && k !== 'all').map(row).join('');
  }
  let opener = null;
  function lvOpen(btn) {
    const m = $('#qLvMenu');
    if (!btn || (opener === btn && !m.hidden)) { m.hidden = true; opener = null; $('#qLv').setAttribute('aria-expanded', 'false'); return; }
    if (window.LIB_LANG && document.getElementById('f5lang').classList.contains('open')) LIB_LANG(false);
    opener = btn; m.innerHTML = menuHTML(); m.hidden = false; $('#qLv').setAttribute('aria-expanded', String(btn.id === 'qLv'));
    const r = btn.getBoundingClientRect(), qb = qBar.getBoundingClientRect();
    const narrow = innerWidth <= 620;
    m.style.top = (r.bottom - qb.top + 6) + 'px';
    // same width as the button it opens from, left edges lined up; never past the bar's right edge
    const wd = narrow ? qb.width - 2 * parseFloat(getComputedStyle(qBar).paddingLeft) : Math.min(qb.width - 8, Math.max(272, Math.round(r.width)));
    m.style.width = wd + 'px';
    m.style.left = narrow ? getComputedStyle(qBar).paddingLeft : Math.max(0, Math.min(r.left - qb.left, qb.width - wd)) + 'px';
  }
  $('#qLv').onclick = e => { e.stopPropagation(); lvOpen($('#qLv')); };
  $('#qLvMini').onclick = e => { e.preventDefault(); e.stopPropagation(); lvOpen($('#qLvMini')); };
  document.addEventListener('click', e => { if (!e.target.closest('#qLvMenu, #qLv, #qLvMini')) lvOpen(null); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') lvOpen(null); });
  $('#qLvMenu').addEventListener('click', e => {
    const b = e.target.closest('[data-l]'); if (!b) return;
    lvOpen(null);
    const chip = chips.querySelector(`[data-l="${b.dataset.l}"]`); if (chip) chip.click();   // the app's own handlers (five.js's "never 0 words" too)
    if (qBar.classList.contains('mini')) scrollTo({ top: Math.max(0, lw.getBoundingClientRect().top + scrollY - qBar.offsetHeight - 4), behavior: 'auto' });
  });
  /* ---------- the other filters open the same kind of menu as the level, not the browser's own list ---------- */
  qBar.insertAdjacentHTML('beforeend', `<div class="lv-menu op-menu" id="qOpMenu" role="listbox" hidden></div>`);
  const opM = $('#qOpMenu'); let opSel = null;
  function opOpen(sel) {
    if (!sel || opSel === sel) { opM.hidden = true; if (opSel) opSel.parentNode.classList.remove('open'); opSel = null; return; }
    if (opSel) opSel.parentNode.classList.remove('open');
    lvOpen(null); if (window.LIB_LANG) LIB_LANG(false); opSel = sel; sel.parentNode.classList.add('open');
    opM.innerHTML = [...sel.options].map((o, i) => {
      const m = o.text.match(/^(.*?)\s*\((\d[\d,]*)\)\s*$/), name = m ? m[1] : o.text, n = m ? fmtNum(+m[2].replace(/,/g, '')) : '';
      return `<button class="op-it${o.selected ? ' on' : ''}${i === 0 ? ' op-all' : ''}" role="option" aria-selected="${o.selected}" data-i="${i}">
        <span>${esc(name)}</span><small>${n}</small>${ic('check', 'ok')}</button>`;
    }).join('');
    opM.hidden = false;
    const r = sel.getBoundingClientRect(), qb = qBar.getBoundingClientRect();
    // at least as wide as the field, wide enough for its longest line, never wider than the bar
    opM.style.width = 'max-content'; opM.style.minWidth = Math.round(r.width) + 'px'; opM.style.maxWidth = Math.round(qb.width - 8) + 'px';
    const wd = opM.offsetWidth;
    opM.style.top = (r.bottom - qb.top + 6) + 'px';
    opM.style.left = Math.max(0, Math.min(r.left - qb.left, qb.width - wd)) + 'px';
    const on = opM.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  qBar.querySelectorAll('.fsel select').forEach(sel => {
    // taps land on the wrapper (the select itself takes no pointer events), so touch devices never open their own picker
    sel.parentNode.addEventListener('click', e => { e.preventDefault(); sel.focus({ preventScroll: true }); opOpen(sel); });
    sel.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); opOpen(opSel === sel ? null : sel); } });
  });
  opM.addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b || !opSel) return;
    const sel = opSel; opOpen(null);
    if (sel.selectedIndex !== +b.dataset.i) { sel.selectedIndex = +b.dataset.i; sel.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  document.addEventListener('click', e => { if (opSel && !e.target.closest('#qOpMenu, .fsel')) opOpen(null); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && opSel) opOpen(null); });
  addEventListener('scroll', () => { if (opSel) opOpen(null); }, { passive: true });
  $('#qLv').addEventListener('click', () => { if (opSel) opOpen(null); }, true);

  $('#qFive').onclick = () => { const c = chips.querySelector('[data-l="five"]'); if (c) c.click(); };
  $('#qFBtn').onclick = e => { e.preventDefault(); qBar.classList.toggle('fopen'); fixGap(); AZ.place(); };

  /* ---------- A–Z ---------- */
  const AZ = {
    on: false, secs: [], sec: null, curSec: -1, cur: '',
    L: w => w.lvl === '7-9' ? 7 : w.lvl,
    ini: w => ((w._py || '')[0] || '').toUpperCase(),
    build() {
      const res = Dict.res || []; this.secs = [];
      this.on = !(Dict.st.q || '').trim() && res.length > 20;
      if (this.on) res.forEach((w, i) => {
        const L = this.L(w); let s = this.secs[this.secs.length - 1];
        if (!s || s.L !== L) this.secs.push(s = { L, start: i, first: {} });
        const a = this.ini(w); if (LET.includes(a) && !(a in s.first)) s.first[a] = i;
      });
      this.secs.forEach((s, n) => {
        s.end = n + 1 < this.secs.length ? this.secs[n + 1].start : res.length;
        const pr = LET.filter(a => a in s.first).sort((a, b) => s.first[a] - s.first[b]);
        s.seg = {}; pr.forEach((a, j) => { const st = j ? s.first[a] : s.start, en = j + 1 < pr.length ? s.first[pr[j + 1]] : s.end; s.seg[a] = { st, n: Math.max(1, en - st) }; });
      });
      lw.classList.toggle('has-az', this.on); this.pageClass();
      this.curSec = -1; this.sec = this.secs[0] || null; this.cur = '';
      this.draw(); this.place(); this.track();
      clearTimeout(this._t); this._t = setTimeout(() => { this.cur = null; this.place(); this.track(); }, 450);   // after a route change the view and its scroll arrive late
    },
    pageClass() { document.documentElement.classList.toggle('az-only', this.on && currentView === 'v-dict' && /^#\/dict/.test(location.hash)); },
    draw() {
      const s = this.sec;
      $('#azIn').innerHTML = `<span class="az-th" id="azTh"></span>` + LET.map(a => `<b data-a="${a}" class="${s && s.seg[a] ? 'has' : ''}">${a}</b>`).join('');
      const c = s ? lvlColor(s.L) : 'var(--accent)'; lw.style.setProperty('--c', c); $('#azBub').style.setProperty('--c', c);
    },
    place() { lw.style.setProperty('--az-top', qBar.getBoundingClientRect().height + 'px'); const a = $('#az'); if (a) a.classList.toggle('short', a.clientHeight < 23 * 12); },   // too short for 23 letters (the filters or the language panel open): hidden until there is room
    yOf(i) {   // row i → height in the column (0…1)
      const s = this.sec; if (!s) return 0;
      let best = null; for (const a of LET) { const g = s.seg[a]; if (g && g.st <= i && (!best || g.st > s.seg[best].st)) best = a; }
      if (!best) return 0; const g = s.seg[best];
      return (LET.indexOf(best) + Math.min(1, (i - g.st) / g.n)) / LET.length;
    },
    iOf(f) {   // height (0…1) → row
      const s = this.sec; if (!s) return 0;
      const x = Math.max(0, Math.min(.9999, f)) * LET.length, j = Math.floor(x), a = LET[j], g = s.seg[a];
      if (g) return g.st + Math.min(g.n - 1, Math.floor((x - j) * g.n));
      const nx = LET.slice(j + 1).find(b => s.seg[b]); if (nx) return s.seg[nx].st;
      const pv = LET.slice(0, j).reverse().find(b => s.seg[b]); return pv ? s.seg[pv].st + s.seg[pv].n - 1 : s.start;
    },
    rows: () => $$('#qList .wr'),
    goRow(i) {
      const res = Dict.res || []; i = Math.max(0, Math.min(res.length - 1, i));
      let guard = 0; while (Dict.st.limit <= i && Dict.st.limit < res.length && guard++ < 80) Dict.more();
      const row = this.rows()[i]; if (!row) return null;
      const hh = document.documentElement.classList.contains('lib-rows') ? 34 : 0;
      const to = () => scrollTo({ top: row.getBoundingClientRect().top + scrollY - qBar.getBoundingClientRect().height - 6 - (row.previousElementSibling && row.previousElementSibling.classList.contains('wr-h') ? 0 : hh), behavior: 'auto' });
      to(); requestAnimationFrame(() => { to(); requestAnimationFrame(to); });   // rows far away render on arrival (content-visibility), so settle twice
      return row;
    },
    flash(row) { if (!row) return; row.classList.remove('az-flash'); void row.offsetWidth; row.classList.add('az-flash'); },
    topIndex() {   // the first row under the search bar (binary search on positions, so a view sliding over it does not matter)
      if (!$('#v-dict').classList.contains('active')) return -1;
      const rows = this.rows(); if (!rows.length) return -1;
      const y = qBar.getBoundingClientRect().bottom + (document.documentElement.classList.contains('lib-rows') ? 36 : 4); let lo = 0, hi = rows.length - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (rows[m].getBoundingClientRect().top <= y) lo = m; else hi = m - 1; }
      return lo;
    },
    track() {
      if (!this.on) return;
      const i = this.topIndex(); if (i < 0) return;
      let k = 0; this.secs.forEach((s, n) => { if (s.start <= i) k = n; });
      if (k !== this.curSec && !$('#az').classList.contains('drag')) { this.curSec = k; this.sec = this.secs[k]; this.cur = ''; this.draw(); }
      const s = this.sec, th = $('#azTh'); if (!s || !th) return;
      const w = (Dict.res || [])[i], a = w ? this.ini(w) : '';
      this.cur = a;   // placed every time: the column changes height when the bar above collapses
      // one pill that slides to the current letter (no box whose size jumps between letters)
      const b = $(`#azIn b[data-a="${a}"]`); if (!b) return;
      th.style.transform = `translateY(${b.offsetTop}px)`; th.style.height = b.offsetHeight + 'px';
      $$('#azIn b').forEach(x => x.classList.toggle('cur', x === b));
    },
    bubble(y, big, small) {
      const b = $('#azBub'); b.classList.add('show'); b.style.top = y + 'px';
      b.style.right = (innerWidth - $('#azCol').getBoundingClientRect().left + 10) + 'px';
      $('b', b).textContent = big; $('small', b).textContent = small;
      // last safety net: the bubble never outlives the finger by more than a moment
      clearTimeout(this.bubT); this.bubT = setTimeout(() => { if (!$('#az').classList.contains('drag')) b.classList.remove('show'); }, 1200);
    }
  };
  window.LIB_AZ = AZ;
  (function touch() {
    const az = $('#az'); let last = -1;
    const buzz = () => { try { navigator.vibrate && navigator.vibrate(6); } catch (e) { } };
    const pick = e => {
      const box = $('#azIn').getBoundingClientRect(), y = Math.max(box.top, Math.min(box.bottom, e.clientY));
      const i = AZ.iOf((y - box.top) / box.height), w = (Dict.res || [])[i]; if (!w) return;
      const a = AZ.ini(w);
      AZ.bubble(y, a, `${w.zh} ${w.py}${AZ.secs.length > 1 ? ' · ' + LN(AZ.L(w)) : ''}`);
      $$('#azIn b').forEach(x => x.classList.toggle('hot', x.dataset.a === a));
      if (i !== last) { const newLetter = last < 0 || AZ.ini((Dict.res || [])[last] || {}) !== a; last = i; const row = AZ.goRow(i); if (newLetter) { AZ.flash(row); buzz(); } }
    };
    az.addEventListener('pointerdown', e => { e.preventDefault(); az.setPointerCapture(e.pointerId); az.classList.add('drag'); last = -1; pick(e); });
    az.addEventListener('pointermove', e => { if (az.classList.contains('drag')) pick(e); });
    const end = () => {
      clearTimeout(AZ.bubT); $('#azBub').classList.remove('show');
      if (!az.classList.contains('drag')) return;
      az.classList.remove('drag'); $$('#azIn b').forEach(x => x.classList.remove('hot')); AZ.track();
    };
    // iPhone Safari does not always send pointerup to the strip (the rows under the finger scroll and re-render),
    // so any finger lift, lost capture, page change or app switch ends the drag and hides the bubble
    az.addEventListener('pointerup', end); az.addEventListener('pointercancel', end); az.addEventListener('lostpointercapture', end);
    ['pointerup', 'pointercancel', 'touchend', 'touchcancel'].forEach(t => addEventListener(t, end, { passive: true }));
    addEventListener('hashchange', end); addEventListener('blur', end);
    document.addEventListener('visibilitychange', () => { if (document.hidden) end(); });
  })();

  /* ---------- stuck header + scroll ---------- */
  // The bar shrinks only visually: a bottom margin keeps the space it had, so the rows below do not jump
  // (that jump used to move the page, which flipped the bar back and forth = the jitter).
  let Hf = 0, Hm = 76;
  function fixGap() {
    qBar.style.marginBottom = '';
    if (!qBar.classList.contains('mini')) return;
    const h = qBar.offsetHeight; if (!qBar.classList.contains('fopen')) Hm = h;
    const base = parseFloat(getComputedStyle(qBar).marginBottom) || 0;
    qBar.style.marginBottom = (base + Math.max(0, Hf - h)) + 'px';
  }
  function setMini(on) {
    if (on) Hf = qBar.offsetHeight;
    qBar.classList.toggle('mini', on);
    if (!on) qBar.classList.remove('fopen');
    fixGap(); lvOpen(null); if (on && window.LIB_LANG) LIB_LANG(false);
  }
  let raf = 0;
  addEventListener('scroll', () => {
    if (raf) return; raf = requestAnimationFrame(() => {
      raf = 0; if (currentView !== 'v-dict') return;
      // decided by where the list is, not by scrollY: the collapse keeps the page's layout (see fixGap), so it cannot feed back into itself
      const lt = lw.getBoundingClientRect().top, was = qBar.classList.contains('mini');
      const mini = was ? lt < Hm + 8 : lt < Hm - 8;
      if (mini !== was) setMini(mini);
      AZ.place(); AZ.track();
    });
  }, { passive: true });
  addEventListener('resize', () => { AZ.place(); AZ.track(); });
  const refresh = () => { AZ.pageClass(); AZ.place(); AZ.cur = null; AZ.track(); };
  addEventListener('hashchange', () => { AZ.pageClass(); [60, 300].forEach(t => setTimeout(refresh, t)); });
  // the view swaps (and gets its scroll back) only after its transition: refresh when the library becomes the active view
  new MutationObserver(() => { if ($('#v-dict').classList.contains('active')) [30, 250, 700].forEach(t => setTimeout(refresh, t)); else AZ.pageClass(); })
    .observe($('#v-dict'), { attributes: true, attributeFilter: ['class'] });

  // the library lists words in the official order (HSK 1 → 7–9, pinyin inside each level), the translated and the
  // not-yet-translated 7–9 words together, so HSK 7–9 = 5,600 and the A–Z runs once per level
  let ORD = null, ordN = -1, cache = null;
  const ordOf = () => {
    const n = (window.OFFY_REF || []).length; if (ORD && ordN === n) return ORD;
    ORD = new Map(); const num = id => +String(id).replace(/\D/g, '');
    (FIVE.D.words || []).forEach(w => { if (w && w.app && w.id && !ORD.has(w.app)) ORD.set(w.app, num(w.id)); });
    (window.OFFY_REF || []).forEach(r => { if (r && r.app && r.id && !ORD.has(r.app)) ORD.set(r.app, num(r.id)); });
    ordN = n; cache = null; return ORD;
  };
  let XW = null;
  const xWords = () => {
    if (XW) return XW;
    const have = new Set(WORDS.concat(F5REF.list).map(w => w.zh));
    XW = (window.LIB_NONHSK || []).concat(window.LIB_BOOKWORDS || []).filter(([zh]) => !have.has(zh) && have.add(zh)).map(([zh, py, pos, th, en]) =>
      indexWord({ id: `X:${zh}:${py}`, lvl: XL, zh, py, pos, th, en, ex_zh: '', ex_py: '', ex_th: '', ex_en: '', _x: (th + ' ' + en).toLowerCase(), _xf: (th + ' ' + en).toLowerCase(), _nonhsk: true })).sort((a, b) => a._py.localeCompare(b._py));
    return XW;
  };
  F5REF.bookReset = () => { XW = null; cache = null; };
  F5REF.with = function (fn) {
    if (this.busy) return fn();
    const W0 = WORDS, B0 = BY_LVL, I0 = BY_ID, o = ordOf(), xw = F5REF.list.length ? xWords() : [];
    const addL = [7, XL, 'C'].filter(l => !LEVELS.includes(l) && (l === 7 || (l === XL ? xw.length : (B0.C || []).length)));
    if (!cache || cache.w0 !== W0 || cache.i0 !== I0 || cache.n !== this.list.length + xw.length) {
      const all = W0.concat(this.list, xw).map((w, i) => [o.has(w.id) ? o.get(w.id) : 1e9 + i, w]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
      const by = {}; all.forEach(w => { (by[w.lvl] = by[w.lvl] || []).push(w); });
      const id = new Map(I0); this.list.concat(xw).forEach(w => id.set(w.id, w));
      cache = { w0: W0, i0: I0, n: this.list.length + xw.length, all, by, id };
    }
    this.busy = true; WORDS = cache.all; BY_LVL = cache.by; BY_ID = cache.id; LEVELS.push(...addL);
    try { return fn(); } finally { WORDS = W0; BY_LVL = B0; BY_ID = I0; LEVELS.splice(LEVELS.length - addL.length, addL.length); this.busy = false; }
  };

  /* ---------- new rows: letter headers + status edge (html.lib-rows) ---------- */
  document.documentElement.classList.add('lib-rows');
  function decorate(from) {
    const res = Dict.res || [], rows = AZ.rows(), single = Dict.st.lvl !== 'all';
    list.classList.toggle('one-lvl', single);
    const counts = {};   // words per letter in each level section, for the header
    if (AZ.on) AZ.secs.forEach(sc => { for (const a of LET) if (sc.seg[a]) counts[sc.L + a] = sc.seg[a].n; });
    for (let i = from; i < rows.length; i++) {
      const r = rows[i], w = res[i]; if (!w) continue;
      const st = Stats.status(w.id); if (st !== 'new') r.classList.add('st-' + st);
      if (w._nonhsk) r.querySelectorAll('.lvl-b').forEach(b => { b.textContent = LN(XK); b.classList.add('x-b'); });
      if (!AZ.on) continue;
      const a = AZ.ini(w), p = res[i - 1], L = AZ.L(w);
      if (i === 0 || !p || AZ.ini(p) !== a || AZ.L(p) !== L) {
        if (r.previousElementSibling && r.previousElementSibling.classList.contains('wr-h')) continue;
        const n = counts[L + a];
        r.insertAdjacentHTML('beforebegin', `<div class="wr-h" style="--c:${lvlColor(L)}"><b>${a}</b>${n ? `<small>${fmtNum(n)} ${T('คำ')}${AZ.secs.length > 1 ? ' · ' + LN(L) : ''}</small>` : ''}</div>`);
      }
    }
  }

  const det = Dict.detail;
  Dict.detail = function (id) {
    const r = det.apply(this, arguments);
    if (String(id).startsWith('X:')) document.querySelectorAll('#sheetBody .lvl-b').forEach(b => { b.textContent = LN(XK); b.classList.add('x-b'); });
    return r;
  };

  /* ---------- languages: a chip beside the status filter that opens a small card (no dropdowns inside) ---------- */
  // five.js draws #f5lang with the global f5panel(); the buttons keep its data-main5 / data-x5l, so its handlers still work
  window.f5panel = function () {
    const s = fiveS(), main = s.lMain, w0 = FIVE.D.words[0] || {}, sm = w0.m || {};
    const ex = l => l === 'ja' && typeof sm.ja === 'object' ? sm.ja.w : (sm[l] || '');
    const xs = s.lExtra.filter(l => ex(l)), exp = s.explain || 'main';
    const sec = (k, hint, body) => `<div class="lp-s"><div class="lp-h"><b>${T(k)}</b><small>${T(hint)}</small></div><div class="lp-c">${body}</div></div>`;
    return `<div class="lp-card" role="dialog" aria-label="${T('ภาษา')}">
      <div class="lp-prev"><span class="lp-zh" lang="zh-Hans">${esc(w0.zh || '爱')}</span><span class="lp-py">${esc(w0.py || 'ài')}</span>
        <span class="lp-m"><b ${f5L(main)}>${esc(ex(main))}</b>${xs.map(l => `<span ${f5L(l)}> · ${esc(ex(l))}</span>`).join('')}</span></div>
      ${sec('ภาษาหลัก', 'ความหมายตัวใหญ่', `<div class="lp-seg" role="radiogroup" aria-label="${T('ภาษาหลัก')}">${FIVE.SHOW.map(l => `<button class="lp-sg${l === main ? ' on' : ''}" role="radio" aria-checked="${l === main}" data-main5="${l}" ${f5L(l)}>${FIVE.NAME[l]}</button>`).join('')}</div>`)}
      ${sec('ภาษาเสริม', 'บรรทัดเล็กใต้ความหมาย', FIVE.SHOW.filter(l => l !== main).map(l => { const on = s.lExtra.includes(l); return `<button class="lp-chip${on ? ' on' : ''}" aria-pressed="${on}" data-x5l="${l}" ${f5L(l)}><i>${ic('check')}</i>${FIVE.NAME[l]}</button>`; }).join(''))}
      ${sec('คำอธิบายเป็น', 'ชนิดคำ หมายเหตุ เกร็ดข้ามภาษา', [['main', T('ตามภาษาหลัก')]].concat(FIVE.L5.map(l => [l, FIVE.SHORT[l]])).map(([v, n]) => `<button class="lp-chip lp-one${v === exp ? ' on' : ''}" role="radio" aria-checked="${v === exp}" data-x5e="${v}"${v === 'main' ? '' : ` title="${esc(FIVE.NAME[v])}"`}>${esc(n)}</button>`).join(''))}
    </div>`;
  };
  Object.assign(window.OFFY_EN || {}, { 'ความหมายตัวใหญ่': 'large meaning', 'บรรทัดเล็กใต้ความหมาย': 'small lines below', 'ชนิดคำ หมายเหตุ เกร็ดข้ามภาษา': 'word class, notes, tips' });
  const lpHost = $('#f5lang');
  if (lpHost) {
    // the chip, after the status filter
    const stW = $('#qStatus') && $('#qStatus').closest('.fsel');
    (stW || $('.q-filters', qBar).lastElementChild).insertAdjacentHTML('afterend', `<button class="chip lp-btn" id="qLang" aria-haspopup="dialog" aria-expanded="false"></button>`);
    const btn = $('#qLang');
    const paintChip = () => {
      const s = fiveS();
      btn.innerHTML = `${ic('sliders')}<b lang="zh-Hans">中</b><span class="lp-plus">+</span><b>${FIVE.SHORT[s.lMain]}</b>${s.lExtra.length ? `<small>${s.lExtra.map(l => FIVE.SHORT[l]).join('·')}</small>` : ''}<svg class="ic chev" aria-hidden="true"><use href="#i-chev-d"/></svg>`;
      btn.title = `${T('ภาษา')}: 中文 + ${FIVE.NAME[s.lMain]}${s.lExtra.length ? ' · ' + s.lExtra.map(l => FIVE.NAME[l]).join(', ') : ''}`;
    };
    const place = () => {
      const r = btn.getBoundingClientRect(), qb = qBar.getBoundingClientRect();
      const wd = Math.min(qb.width - 8, 380);
      lpHost.style.width = wd + 'px';
      lpHost.style.top = (r.bottom - qb.top + 6) + 'px';
      lpHost.style.left = Math.max(0, Math.min(r.right - qb.left - wd, qb.width - wd)) + 'px';
    };
    window.LIB_LANG = on => {
      on = on === undefined ? !lpHost.classList.contains('open') : on;
      if (on) { lvOpen(null); if (typeof opOpen === 'function') opOpen(null); place(); }
      lpHost.classList.toggle('open', on); btn.setAttribute('aria-expanded', String(on));
    };
    btn.onclick = e => { e.stopPropagation(); LIB_LANG(); };
    document.addEventListener('click', e => { if (lpHost.classList.contains('open') && e.target.isConnected && !e.target.closest('#f5lang, #qLang')) LIB_LANG(false); });   // a choice redraws the card: its button is gone by now
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && lpHost.classList.contains('open')) LIB_LANG(false); });
    addEventListener('resize', () => { if (lpHost.classList.contains('open')) place(); });
    // explanation chips (five.js only knows the old select)
    lpHost.addEventListener('click', e => {
      const b = e.target.closest('[data-x5e]'); if (!b) return;
      fiveS().explain = b.dataset.x5e; Store.save(); sfx('tap'); lpHost.innerHTML = f5panel();
    });
    // every repaint (ours or five.js's): refresh the chip, flash the sample
    let first = true;
    new MutationObserver(() => {
      paintChip();
      const p = $('.lp-prev', lpHost); if (p && !first) p.classList.add('flash'); first = false;
    }).observe(lpHost, { childList: true });
    lpHost.innerHTML = f5panel(); paintChip();
  }

  /* ---------- hook the app's Dict ---------- */
  // no hint text in the search field (the icon says it); screen readers still get the full hint
  const quietSearch = () => { const q = $('#qInput'); if (!q) return; if (q.placeholder) q.setAttribute('aria-label', q.placeholder); q.placeholder = ''; };
  quietSearch();
  const sync = () => { try { quietSearch(); list.style.setProperty('--nd', String((Dict.res || []).length || 1).length); paintLevel(); AZ.build(); decorate(0); } catch (e) { console.error('library', e); } };
  const render = Dict.render; Dict.render = function () { const r = render.apply(this, arguments); sync(); return r; };
  const more = Dict.more; Dict.more = function () { const from = AZ.rows().length; const r = more.apply(this, arguments); try { decorate(from); } catch (e) { } return r; };
  if (typeof currentView !== 'undefined' && currentView === 'v-dict') Dict.show();
})();


/* ============================================================
   The word sheet (Dict.detail → app.js → five.js → poly.js → the library above), re-dressed
   (design 1 of the proto/library_E demo, chosen 2026-12-12):
   A  compact header: 汉字 on the left; level / part of speech, pinyin + speaker, traditional form and ‹ n/N › on the right
      (long words: the 汉字 on top). Scrolling down shrinks it into a solid bar (small 汉字 + tabs); the close button stays on top.
   B  the score (seen · correct · wrong · status · last played) as one small line under the header, once.
   C  flat sections with a heading and a divider instead of cards in cards; across languages grouped by language.
   D  characters tab: the stroke box and its two buttons stay in view while the facts scroll beside them.
   E  a tab shows its count only when it is more than 1.
   Every other sheet (a character, settings, cloud, …) is left as it was.
   ============================================================ */
(function () {
  if (typeof Dict === 'undefined' || typeof Sheet === 'undefined' || !$('#sheet')) return;
  const sheet = $('#sheet'), body = $('#sheetBody');
  const LANG = { vi: 'Tiếng Việt', ja: '日本語', th: 'ไทย', en: 'English' };
  let cur = null, busy = false, io = null;

  const sopen = Sheet.open;
  Sheet.open = function () { sheet.classList.remove('sx', 'sx-mini'); if (io) { io.disconnect(); io = null; } return sopen.apply(this, arguments); };

  const base = Dict.detail;
  Dict.detail = function (id) {
    const r = base.apply(this, arguments);
    cur = id;
    try { dress(); } catch (e) { console.error('word sheet', e); }
    return r;
  };

  /* the parts five.js repaints (tabs, nav, tab content) are fixed again after every repaint */
  new MutationObserver(() => { if (sheet.classList.contains('sx') && !busy) fix(); }).observe(body, { childList: true, subtree: true });

  function dress() {
    const head = $('.d-head', body); if (!head) { sheet.classList.remove('sx'); return; }
    sheet.classList.add('sx'); sheet.classList.remove('sx-mini');
    busy = true;
    try {
      if (!head.classList.contains('sx-head')) {
        head.classList.add('sx-head');
        const hz = $('.d-hz', head), n = Array.from((BY_ID.get(cur) || F5REF.byId.get(cur) || {}).zh || hz.textContent.trim()).length;
        head.style.setProperty('--n', Math.max(1, n));
        head.dataset.n = Math.min(n, 4);
        const meta = document.createElement('div'); meta.className = 'sx-meta';
        const badges = $('.row', head), py = $('.d-py', head), tw = $('.d-tw', head);
        const pyl = document.createElement('div'); pyl.className = 'sx-pyl';
        if (py) pyl.appendChild(py);
        const say = $('.d-acts [data-say="w"]', body);
        if (say) { say.className = 'sx-say'; say.setAttribute('aria-label', say.textContent.trim()); say.title = say.textContent.trim(); [...say.childNodes].forEach(c => { if (c.nodeType === 3) c.remove(); }); pyl.appendChild(say); }
        meta.append(...[badges, pyl, tw].filter(Boolean));
        meta.insertAdjacentHTML('beforeend', '<div class="sx-nav"></div>');
        head.append(meta);
        const acts = $('.d-acts', body); if (acts && !acts.children.length) acts.hidden = true;
        // the score: one line right under the header
        const kv = $('.kv', body);
        if (kv) {
          const line = document.createElement('div'); line.className = 'sx-stats';
          const last = kv.nextElementSibling && kv.nextElementSibling.matches('p.fine') ? kv.nextElementSibling : null;
          line.append(kv); if (last) line.append(last);
          if (kv.hidden) line.hidden = true;
          head.after(line);
        }
        // ‹ › moved out of the five.js box: its clicks come here
        head.addEventListener('click', e => { const b = e.target.closest('[data-go5],[data-open5]'); if (!b || b.disabled) return; e.stopPropagation(); Dict.detail(b.dataset.go5 || b.dataset.open5); });
      }
      fix();
    } finally { busy = false; }
    body.scrollTop = 0; watch();
  }

  function fix() {
    busy = true;
    try {
      const head = $('.sx-head', body); if (!head) return;
      // five.js adds the traditional form after the pinyin once its data has loaded: give it its own line
      const pyl = $('.sx-pyl', head), tw = pyl && $('.d-tw', pyl);
      if (tw) pyl.after(tw);
      // the plain Thai / English lines stay in the header's text column (five.js removes them once its data is in;
      // for a word without five-language data they are its meaning); anything else other modules put in the header
      // (poly.js: the 多音 / 离合 box) goes under it, full width
      const meta = $('.sx-meta', head);
      $$(':scope > .d-th, :scope > .d-en', head).forEach(el => meta.insertBefore(el, $('.sx-nav', meta)));
      const extra = $$(':scope > :not(.d-hz):not(.sx-meta)', head);
      if (extra.length) { let at = head.nextElementSibling && head.nextElementSibling.matches('.sx-stats') ? head.nextElementSibling : head; extra.forEach(el => { at.after(el); at = el; el.classList.add('sx-under'); }); }
      // ‹ n / N › into the header
      const nav = $('.f5 > .f-nav', body), slot = $('.sx-nav', head);
      if (nav && slot) { slot.innerHTML = ''; slot.appendChild(nav); }
      // tabs: small 汉字 for the shrunken bar, counts only when > 1
      const tabs = $('.f-tabs', body);
      if (tabs && !$('.sx-mt', tabs)) {
        const w = BY_ID.get(cur) || F5REF.byId.get(cur);
        tabs.insertAdjacentHTML('afterbegin', `<span class="sx-mt" aria-hidden="true"><b>${esc(w ? w.zh : '')}</b><small class="pyx">${esc(w ? w.py : '')}</small></span>`);
        $$('button small', tabs).forEach(s => { if (+s.textContent.trim() <= 1) s.hidden = true; });
      }
      // across languages: one group per language, a heading instead of a coloured edge per card
      const xs = $('.f-xs', body);
      if (xs && !xs.classList.contains('sx-grouped')) {
        xs.classList.add('sx-grouped');
        const cards = $$(':scope > .f-x', xs), order = [];
        cards.forEach(c => { const l = (c.className.match(/f-x-(\w+)/) || [])[1] || 'x'; if (!order.includes(l)) order.push(l); });
        order.forEach(l => {
          const g = document.createElement('section'); g.className = 'sx-xg sx-xg-' + l;
          g.innerHTML = `<h4 class="f-sec-h sx-xgh"><span><i class="sx-dot"></i>${esc(LANG[l] || l)}</span></h4>`;
          cards.filter(c => c.classList.contains('f-x-' + l)).forEach(c => {
            const k = $('.f-xk', c);
            if (k) { const t = k.textContent.split(' · '); if (t[0].trim() === (LANG[l] || '')) { if (t.length > 1) k.textContent = t.slice(1).join(' · '); else k.remove(); } }
            const h = $('.f-xh', c); if (h && !h.children.length) h.remove();
            g.appendChild(c);
          });
          xs.appendChild(g);
        });
      }
    } finally { busy = false; }
  }

  /* shrink the header into the tab bar once it has scrolled away (watched from layout, so a repaint, a tab switch or a
     theme change can never leave it out of step) */
  function watch() {
    const head = $('.sx-head', body); if (!head || !sheet.classList.contains('sx')) return;
    if (io) io.disconnect();
    io = new IntersectionObserver(([e]) => {
      if (!e.target.isConnected) return;
      sheet.classList.toggle('sx-mini', !e.isIntersecting && e.boundingClientRect.bottom <= e.rootBounds.top + 8);
    }, { root: body, rootMargin: '-8px 0px 0px 0px' });
    io.observe(head);
  }
})();
