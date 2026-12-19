/* LongPage — keeps a very long one-page book light (VOL. 21 新HSK教程 4下).
   The whole book stays one page, but each chunk (a section of a lesson) is skipped by the browser while it is away from
   the screen (content-visibility), holding the height it really has. Heights come from:
     1. the chunk itself whenever it is on screen (ResizeObserver),
     2. what was measured on an earlier visit (saved per book + column width + reading settings),
     3. the chunks not measured yet: laid out one at a time while the reader is not scrolling (idle), and until then
        guessed from how much is in them (text, pictures, elements), scaled by the chunks already measured.
   So the page is never laid out all at once (that froze the book for seconds), and page positions, the page rail and
   pen strokes still land where they were. Browsers without content-visibility get nothing from this and lose nothing. */
const LongPage = (() => {
  const sup = (p, v) => typeof CSS !== 'undefined' && CSS.supports && CSS.supports(p, v);
  const SUP = sup('content-visibility', 'auto') && !/[?&]nocv\b/.test(location.search);
  const ANCHORS = sup('overflow-anchor', 'auto');   // Safari has no scroll anchoring: a chunk above the screen that changes height is made up for by hand
  const KEY = 'offy.lp.h', MAX_KEYS = 12;
  if (SUP) {
    const css = document.createElement('style');
    // .lpg-on: measured as it is when shown (the same containment, so margins add up the same); .lpg-warm: laid out ahead of the reader
    css.textContent = '.lpg-c{content-visibility:auto;contain-intrinsic-block-size:var(--lpg-h,1600px)}.lpg-c.lpg-on,.lpg-c.lpg-warm{content-visibility:visible;contain:layout style paint}';
    document.head.appendChild(css);
  }
  const hasIdle = typeof requestIdleCallback === 'function';
  const readAll = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };

  /**
   * @param root   the book's root element
   * @param sel    selector (relative to root) for the chunks, in page order
   * @param id     a name for the book, for the saved heights
   * @return {detach(), exact()} — or null when the browser cannot skip content
   */
  function attach(root, sel, id) {
    if (!SUP || !root || typeof ResizeObserver === 'undefined') return null;
    let found;
    try { found = [...root.querySelectorAll(sel)]; } catch (e) { return null; }
    // a chunk that holds other chunks is left out (its pieces are skipped instead), so no height is counted twice
    const outer = new Set();
    found.forEach(c => { for (let p = c.parentElement; p && p !== root; p = p.parentElement) outer.add(p); });
    const chunks = found.filter(c => !outer.has(c));
    if (!chunks.length) return null;
    // skipped from the start: nothing below may read a size before this, or the whole book is laid out once (a second or more)
    chunks.forEach(c => { c.classList.add('lpg-c'); c.classList.remove('lpg-warm'); });
    const idx = new Map(chunks.map((c, i) => [c, i]));
    // how much is in each chunk: the guess for its height until it is measured
    const feat = chunks.map(c => [c.textContent.length, c.getElementsByTagName('img').length, c.getElementsByTagName('*').length]);
    let key = '', H = [], known = [], saveT = 0, job = 0, lastScroll = 0, dead = false, calAt = 0, fingerDown = false;
    const flinging = () => fingerDown || performance.now() - lastScroll < 160;
    /* classes that only colour things (a word being carried: 'picking') are not reading settings: switching the key for them
       threw every height back to a guess, so the page jumped under the finger on each tap or drag of a word */
    const cls = () => [...root.classList].filter(c => !/^(picking|lpg-)/.test(c)).sort().join(' ');
    const sig = () => `${id}|${chunks.length}|${Math.round(root.clientWidth)}|${cls()}|${root.dataset.tr || ''}`;

    function save() {
      saveT = 0;
      if (!key) return;
      const all = readAll();
      all[key] = { t: Date.now(), h: H.map(Math.round), k: known.map(b => b ? 1 : 0) };
      Object.keys(all).sort((a, b) => all[b].t - all[a].t).slice(MAX_KEYS).forEach(k => delete all[k]);
      try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) { }
    }
    const saveSoon = () => { if (!saveT) saveT = setTimeout(save, 1500); };
    const setH = (i, h) => { H[i] = h; chunks[i].style.setProperty('--lpg-h', Math.round(h) + 'px'); };
    /** change heights of chunks; what is on screen stays where it is */
    function setMany(list) {
      const hold = steady();
      let shift = 0;
      if (!hold && !ANCHORS && !flinging()) for (const [i, h] of list) { const r = chunks[i].getBoundingClientRect(); if (r.bottom <= 0) shift += h - (H[i] || 0); }
      for (const [i, h] of list) setH(i, h);
      if (hold) keepMark(); else if (shift) scrollTo({ top: scrollY + shift, behavior: 'instant' });
    }

    /* the guess: text, pictures and elements, weighted (fitted on VOL. 21 at a 234 px column), then scaled by what is measured */
    function guess() {
      const w = Math.max(200, root.clientWidth), tw = 234 / w;
      const base = feat.map(([t, im, n]) => 0.86 * t * tw + 94 * im + 0.39 * n);
      let a = 0, b = 0;
      known.forEach((k, i) => { if (k) { a += H[i]; b += base[i]; } });
      const s = b > 0 && a > 0 ? a / b : 1;
      const list = [];
      known.forEach((k, i) => { if (!k) { const h = Math.max(40, base[i] * s); if (Math.abs(h - (H[i] || 0)) > 2) list.push([i, h]); } });
      if (list.length) setMany(list);
    }

    /* a new width or reading setting: heights saved for it if any, else guesses until measured */
    function useKey() {
      const k = sig(); if (k === key) return;
      if (key && saveT) { clearTimeout(saveT); save(); }
      key = k;
      const s = readAll()[k];
      if (s && s.h && s.h.length === chunks.length) {
        known = s.k ? s.k.map(Boolean) : chunks.map(() => true);
        setMany(s.h.map((h, i) => [i, h]));
      } else {
        known = chunks.map(() => false);
        calAt = 0; guess();
      }
      schedule();
    }

    /* The line being read stays put whenever heights change while the reader is not scrolling: a chunk measured, a reading
       setting switched (every section re-wraps), the column getting wider or narrower (turning the iPad, a window resize).
       The browser's own scroll anchoring cannot be relied on: it stands down when widths change, Safari has none, and it
       lost the place by thousands of pixels when the translation was switched off. The mark is the element at the reading
       line, picked again a moment after each scroll; while a scroll is going on it is not used. */
    let mark = null, markT = 0, lastW = root.clientWidth;
    function pickMark() {
      markT = 0;
      if (dead || !root.isConnected) return;
      const el = document.elementFromPoint(Math.round(innerWidth * .45), Math.round(innerHeight * .3));
      if (!el || !root.contains(el)) { mark = null; return; }
      // the element and the boxes around it up to the book: if a setting hides the element (a translation line), the next one up holds the place
      mark = [];
      for (let e = el; e && e !== root; e = e.parentElement) mark.push([e, e.getBoundingClientRect().top]);
    }
    // after a width or setting change the page is still settling: the scrolls that follow are ours, not the reader's
    let holdUntil = 0;
    const holding = () => performance.now() < holdUntil;
    const hold = () => { holdUntil = performance.now() + 900; clearTimeout(markT); markT = 0; };
    const steady = () => !!mark && !dead && (!markT || holding());
    function keepMark() {
      const m = mark && mark.find(([e]) => e.isConnected && e.getClientRects().length);
      if (!m) return;
      const d = m[0].getBoundingClientRect().top - m[1];
      if (Math.abs(d) > 1) scrollTo({ top: scrollY + d, behavior: 'instant' });
    }

    /* a chunk on screen reports its real size here */
    const ro = new ResizeObserver(list => {
      if (dead) return;
      const hold = steady();
      let shift = 0;
      for (const en of list) {
        const i = idx.get(en.target); if (i == null) continue;
        const h = en.contentBoxSize && en.contentBoxSize[0] ? en.contentBoxSize[0].blockSize : en.contentRect.height;
        const d = h - (H[i] || 0);
        if (Math.abs(d) < 0.5) continue;
        known[i] = true; setH(i, h); saveSoon();
        if (!hold && !ANCHORS && !flinging()) { const r = en.target.getBoundingClientRect(); if (r.bottom - d <= 0) shift += d; }
      }
      if (hold) keepMark(); else if (shift) scrollTo({ top: scrollY + shift, behavior: 'instant' });
      schedule();
    });
    chunks.forEach(c => ro.observe(c));
    const rootRO = new ResizeObserver(() => {
      if (dead) return;
      const w = root.clientWidth;
      useKey();
      if (Math.abs(w - lastW) >= 1) {
        lastW = w; if (mark) hold(); keepMark();
        requestAnimationFrame(() => requestAnimationFrame(() => { if (!dead) keepMark(); }));
      }
    });
    rootRO.observe(root);
    let lastCls = cls() + '|' + (root.dataset.tr || '');
    const mo = new MutationObserver(() => {
      if (dead) return;
      const now = cls() + '|' + (root.dataset.tr || ''); if (now === lastCls) return; lastCls = now;
      if (mark) hold(); useKey(); if (steady()) keepMark();
    });
    mo.observe(root, { attributes: true, attributeFilter: ['class', 'data-tr'] });
    /* is the reader scrolling? Only a scroll that follows a hand on the page counts (a fling goes on after the finger lifts):
       the browser's own scroll corrections when a chunk above changes height are not the reader */
    let lastInput = -1e9;
    let lastMove = -1e9;   // a hand that scrolls (not a tap on a button)
    const onInput = e => {
      if (e.type === 'touchstart') fingerDown = true; else if (e.type === 'touchend' || e.type === 'touchcancel') fingerDown = e.touches && e.touches.length > 0;
      lastInput = lastScroll = performance.now();
      if (/^(wheel|touchmove|keydown)$/.test(e.type)) lastMove = lastInput;
      // a press (on a setting, an answer button…) may change the page next: hold on to what is on screen right now
      else if (e.type === 'pointerdown' && !holding() && performance.now() - lastMove > 300) pickMark();
    };
    const onScroll = () => {
      const t = performance.now(); if (t - lastInput < 2500) lastScroll = t;
      const dy = scrollY - lastY; if (Math.abs(dy) > 2) { dir = dy > 0 ? 1 : -1; lastY = scrollY; }
      warmSoon();
      if (root.clientWidth === lastW && (!holding() || t - lastMove < 300)) { clearTimeout(markT); markT = setTimeout(pickMark, 150); }   // (the scrolls that follow a width or setting change do not move the mark)
    };
    const INPUTS = ['wheel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'keydown', 'pointerdown'];
    INPUTS.forEach(t => addEventListener(t, onInput, { passive: true, capture: true }));
    addEventListener('scroll', onScroll, { passive: true });

    /** lay a few chunks out together (never painted) and keep their heights */
    function measure(batch) {
      batch.forEach(i => chunks[i].classList.add('lpg-on'));
      const vh = innerHeight, away = [];
      const out = batch.map(i => {
        const c = chunks[i], r = c.getBoundingClientRect(), cs = getComputedStyle(c), f = k => parseFloat(cs[k]) || 0;
        if (r.bottom < -vh || r.top > 2 * vh) away.push(c);
        return [i, r.height - f('paddingTop') - f('paddingBottom') - f('borderTopWidth') - f('borderBottomWidth')];
      });
      batch.forEach(i => { chunks[i].classList.remove('lpg-on'); known[i] = true; });
      setMany(out);
      forget(away);
    }
    /* Chrome keeps the layout of a section that was shown and is skipped again, and every later layout of the page then
       walks through it: with a few hundred such sections each scroll, tap or answer cost ~25 ms more (100 ms on a phone),
       growing the longer the book is read. Taking the section's box away and back (display) drops that; its height stays,
       held by its intrinsic size, so nothing moves. Only for sections well away from the screen (they are skipped). */
    function forget(list) {
      const a = document.activeElement;
      list = list.filter(c => c.isConnected && !c.classList.contains('lpg-warm') && !(a && a !== document.body && c.contains(a)));
      if (!list.length) return;
      list.forEach(c => { c.style.display = 'none'; fresh.add(c); });
      getComputedStyle(list[0]).display;
      list.forEach(c => { c.style.display = ''; });
    }
    // sections the browser showed while the reader went past, and the warm ones let go: forgotten once they are skipped
    const left = new Set(), fresh = new WeakSet();   // fresh: forgotten and not shown since (its own new box reports "skipped" too)
    let leftJob = 0;
    const onSkip = e => {
      if (dead || !idx.has(e.target)) return;
      if (!e.skipped) { fresh.delete(e.target); return; }
      if (fresh.has(e.target)) return;
      left.add(e.target);
      if (!leftJob) leftJob = hasIdle ? requestIdleCallback(forgetLeft, { timeout: 2000 }) : setTimeout(forgetLeft, 500);
    };
    function forgetLeft() {
      leftJob = 0;
      if (dead) return;
      const vh = innerHeight, now = [];
      for (const c of left) { const r = c.getBoundingClientRect(); if (r.bottom < -vh || r.top > 2 * vh) now.push(c); }
      left.clear();
      forget(now);
    }
    root.addEventListener('contentvisibilityautostatechange', onSkip, true);
    let perNode = 0.02;   // ms of layout per element, learnt as it goes: a batch is sized to about 12 ms
    /* measure the chunks not yet measured at this width, nearest to the reader first, while nothing else is going on */
    function schedule() {
      if (job || dead) return;
      job = hasIdle ? requestIdleCallback(step, { timeout: 1500 }) : setTimeout(() => step(null), 80);
    }
    function step(dl) {
      job = 0;
      if (dead || !root.isConnected) return;
      if (document.hidden || performance.now() - lastScroll < 250) { job = setTimeout(() => { job = 0; schedule(); }, 300); return; }
      const t0 = performance.now(), budget = dl && dl.timeRemaining ? Math.max(6, dl.timeRemaining()) : 10;
      const n = known.filter(Boolean).length;
      if (n && n >= calAt * 2) { calAt = n; guess(); }      // re-scale the guesses as measured chunks come in (1, 2, 4, 8 … measured)
      // nearest to the reader first (skipped chunks are plain boxes: reading where they are costs next to nothing)
      const y = scrollY + innerHeight / 2;
      const order = [];
      for (let i = 0; i < chunks.length; i++) if (!known[i]) order.push([Math.abs(chunks[i].getBoundingClientRect().top + scrollY - y), i]);
      order.sort((a, b) => a[0] - b[0]);
      let k = 0;
      while (k < order.length && performance.now() - t0 < budget) {
        const want = Math.max(50, 12 / perNode), batch = [];
        let nodes = 0;
        while (k < order.length && (!batch.length || nodes + feat[order[k][1]][2] <= want)) { const i = order[k++][1]; batch.push(i); nodes += feat[i][2] + 1; }
        const t1 = performance.now();
        measure(batch);
        const dt = performance.now() - t1;
        if (nodes > 20 && dt > 0.5) perNode = perNode * 0.5 + (dt / nodes) * 0.5;
      }
      saveSoon();
      if (k < order.length) schedule();
    }

    /* A section skipped by the browser is laid out the moment it scrolls into view, and a big one (a text with pinyin over
       every character) takes long enough to stutter a quick scroll. So the sections just ahead of the reader (in the way
       they are scrolling) are laid out beforehand in idle moments and kept that way; the ones far behind are let go. */
    const warm = new Set();
    let warmJob = 0, lastY = scrollY, dir = 1;
    function firstBelow(y) {   // the first chunk whose bottom is under y (chunks are in page order)
      let lo = 0, hi = chunks.length - 1, ans = chunks.length;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (chunks[m].getBoundingClientRect().bottom > y) { ans = m; hi = m - 1; } else lo = m + 1; }
      return ans;
    }
    function warmSoon() {
      if (warmJob || dead) return;
      warmJob = hasIdle ? requestIdleCallback(warmStep, { timeout: 400 }) : setTimeout(() => warmStep(null), 60);
    }
    function warmStep(dl) {
      warmJob = 0;
      if (dead || !root.isConnected || document.hidden || !root.getClientRects().length) return;
      const vh = innerHeight, t0 = performance.now(), budget = dl && dl.timeRemaining ? Math.max(4, dl.timeRemaining()) : 8;
      for (const i of warm) {
        const r = chunks[i].getBoundingClientRect();
        if (r.bottom < -6 * vh || r.top > 7 * vh) { chunks[i].classList.remove('lpg-warm'); warm.delete(i); }
      }
      const lo = dir > 0 ? -vh : -3 * vh, hi = dir > 0 ? 4 * vh : 2 * vh, want = [];
      for (let i = firstBelow(lo); i < chunks.length; i++) {
        const r = chunks[i].getBoundingClientRect(); if (r.top > hi) break;
        if (!warm.has(i)) want.push([r.top > vh ? r.top - vh : r.bottom < 0 ? -r.bottom : 0, i]);
      }
      want.sort((a, b) => a[0] - b[0]);
      let k = 0;
      for (; k < want.length; k++) {
        if (k && performance.now() - t0 > budget) break;
        const c = chunks[want[k][1]];
        c.classList.add('lpg-warm'); warm.add(want[k][1]);
        c.getBoundingClientRect();   // laid out now, while nothing else is going on
      }
      if (k < want.length) warmSoon();
    }

    useKey();
    markT = setTimeout(pickMark, 600);
    warmSoon();
    return {
      detach() {
        dead = true; clearTimeout(markT); ro.disconnect(); rootRO.disconnect(); mo.disconnect();
        if (warmJob) { if (hasIdle) cancelIdleCallback(warmJob); clearTimeout(warmJob); }
        if (leftJob) { if (hasIdle) cancelIdleCallback(leftJob); clearTimeout(leftJob); }
        root.removeEventListener('contentvisibilityautostatechange', onSkip, true);
        removeEventListener('scroll', onScroll);
        INPUTS.forEach(t => removeEventListener(t, onInput, { capture: true }));
        if (job) { if (hasIdle) cancelIdleCallback(job); clearTimeout(job); }
        if (saveT) { clearTimeout(saveT); save(); }
      },
      /** true once every chunk's height is a real one */
      exact: () => known.every(Boolean)
    };
  }
  return { attach, on: SUP };
})();
