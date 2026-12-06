/* ============================================================
   多音字 + 离合词 — data/poly.js (window.OFFY_POLY), made by Data/04_ฐานข้อมูล_5ภาษา/tools/export_poly.py
   · character card "อ่านได้ N เสียง"   word panel › ตัวอักษร tab, and the stroke sheet of the อักษร tools
   · word panel: a strip when a character is read in a reading that is not its main one (行 in 银行 = háng),
     and the 离合 card (游 + 了一个小时 + 泳, opens once, replay button)
   · library list: 多音 / 离合 tags, a filter, and a one-character search grouped by reading
   · flashcard quiz: at most 2 "pair" cards a round (乐 in 快乐 / 音乐: lè · yuè), only with words at or below the card's level
   ============================================================ */
Object.assign(window.OFFY_EN || {}, {
  'อ่านได้': 'Readings:', 'เสียง': '', 'ดูทั้งหมด': 'Show all', 'เสียงใช้น้อย': 'Less common', 'เสียงโบราณ': 'Classical',
  'ไต้หวันอ่านเพิ่ม': 'Taiwan also reads', 'ในคำนี้อ่าน': 'is read', 'ปกติอ่าน': 'usually', 'แยกได้': 'separable',
  'บางความหมาย': 'some senses', 'แทรก 得 / 不 ตรงกลางได้': 'takes 得 / 不 in the middle', 'แทรกคำตรงกลางได้': 'words can go in the middle',
  'เล่นซ้ำ': 'Replay', 'อ่านว่าอะไร': 'How is it read?', 'ทุกคำ': 'All words', 'อ่านต่างจากปกติ (多音字)': 'Unusual reading (多音字)',
  'แยกได้ (离合词)': 'Separable (离合词)', 'ดูการ์ดอักษร': 'Character card', 'คำ': 'words', 'รับรองโดย 审音表': 'Approved by 审音表',
  'คำอื่น': 'Other words'
});

const Poly = (() => {
  const D = window.OFFY_POLY || { c: {}, w: {}, l: {} };
  const han = c => /[㐀-鿿]/.test(c);
  const app = id => { const p = String(id).split(':'); return { lvl: +p[0] || 0, zh: p[1] || '', py: (p[2] || '').split('#')[0] }; };
  const first = s => String(s || '').split(/[;；]/)[0].trim();
  const has = c => !!D.c[c];

  /** the reading of zh[i] in the word with this app id (main reading unless the word is listed in w) */
  function readingOf(id, i) {
    const zh = app(id).zh, x = D.c[zh[i]]; if (!x) return null;
    const v = (D.w[id] || []).find(r => r[0] === i);
    return v ? v[1] : x.m;
  }
  const row = (c, py) => (D.c[c] && D.c[c].r.find(r => r[0] === py)) || null;
  const sy = (x, py) => Array.isArray(x.sy) ? x.sy.includes(py) : typeof x.sy === 'string' && x.sy.endsWith(' ' + py);

  /* ---------- character card ---------- */
  function readingRow(c, x, r, dim) {
    const ws = r[4].slice(0, 6).map(id => `<button type="button" class="pl-w" data-plopen="${esc(id)}" lang="zh-Hans">${esc(app(id).zh)}</button>`).join('');
    const sayWord = r[4][0] ? app(r[4][0]).zh : c;
    return `<div class="pl-r${dim ? ' dim' : ''}">
      <div class="pl-pyc"><button type="button" class="pl-py pyx" data-plsay="${esc(sayWord)}" aria-label="${esc(T('ฟังเสียง'))} ${esc(r[0])}">${esc(r[0])}</button>${sy(x, r[0]) ? `<span class="pl-sy" title="${esc(T('รับรองโดย 审音表'))}">审音</span>` : ''}</div>
      <div class="pl-g"><p class="pl-th lang-th">${esc(r[2])}</p><p class="pl-en lang-en">${esc(r[3])}</p>${ws ? `<div class="pl-ws">${ws}</div>` : ''}</div>
    </div>`;
  }
  function charCard(c) {
    const x = D.c[c]; if (!x) return '';
    const main = x.r.filter(r => r[1] === 1), rare = x.r.filter(r => r[1] !== 1);
    const shown = main.length ? main : x.r.slice(0, 1), hidden = main.length ? rare : x.r.slice(1);
    const extra = hidden.length || x.a.length || x.tw.length;
    return `<section class="pl-card" data-plc="${esc(c)}">
      <div class="pl-h"><b lang="zh-Hans">${esc(c)}</b><span>${T('อ่านได้')} ${x.r.length} ${T('เสียง')}</span><span class="pl-tag">多音字</span></div>
      ${shown.map(r => readingRow(c, x, r)).join('')}
      ${extra ? `<details class="pl-more"><summary>${T('ดูทั้งหมด')}</summary>
        ${hidden.length ? `<p class="pl-sub">${T('เสียงใช้น้อย')}</p>${hidden.map(r => readingRow(c, x, r, true)).join('')}` : ''}
        ${x.a.length ? `<p class="pl-line"><b>${T('เสียงโบราณ')}</b> <span class="pyx">${esc(x.a.join(' · '))}</span></p>` : ''}
        ${x.tw.length ? `<p class="pl-line"><b>${T('ไต้หวันอ่านเพิ่ม')}</b> <span class="pyx">${esc(x.tw.join(' · '))}</span></p>` : ''}
      </details>` : ''}
    </section>`;
  }

  /* ---------- word panel ---------- */
  function warnHTML(id) {
    const v = D.w[id]; if (!v || !v.length) return '';
    const zh = app(id).zh;
    return v.map(([i, py]) => {
      const c = zh[i], x = D.c[c], r = row(c, py), m = row(c, x.m);
      const segs = r ? r[2].split(/[;；]/).map(s => s.trim()).filter(Boolean) : [], own = segs.find(s => s.includes(zh)) || segs[0];   // 银行 → "ห้างร้าน … (เช่น ธนาคาร 银行)"
      return `<div class="pl-warn">${ic('info')}<span><b lang="zh-Hans">${esc(c)}</b> ${T('ในคำนี้อ่าน')} <b class="pyx">${esc(py)}</b>${own ? ` (${esc(own)})` : ''}
        · ${T('ปกติอ่าน')} <span class="pyx">${esc(x.m)}</span>${m && m[2] ? ` (${esc(first(m[2]))})` : ''}</span>
        <button type="button" class="pl-mini" data-plchar="${esc(c)}">${T('ดูการ์ดอักษร')}</button></div>`;
    }).join('');
  }
  /** 游泳 + 我游了一个小时泳 → [我, 游, 了一个小时, 泳, 。] (null when the example does not show the split) */
  function cut(zh, s) {
    const a = zh[0], b = zh.slice(1);
    for (let i = s.indexOf(a); i >= 0; i = s.indexOf(a, i + 1)) {
      const j = s.indexOf(b, i + 1);
      if (j > i + 1 && j - i <= 9) return [s.slice(0, i), a, s.slice(i + 1, j), b, s.slice(j + b.length)];
    }
    return null;
  }
  function liheHTML(id) {
    const x = D.l[id]; if (!x) return '';
    const [kind, exs, err, part] = x, zh = app(id).zh, ex = exs[0], parts = ex ? cut(zh, ex[0]) : null;
    return `<section class="pl-lh" data-pllh>
      <div class="pl-lh-h"><span class="pl-badge">离合 · ${T('แยกได้')}${part ? ` ${T('บางความหมาย')}` : ''}</span>
        <small>${kind === '动补' ? T('แทรก 得 / 不 ตรงกลางได้') : T('แทรกคำตรงกลางได้')}</small>
        ${parts ? `<button type="button" class="ibtn sm" data-plreplay aria-label="${esc(T('เล่นซ้ำ'))}">${ic('retry')}</button>` : ''}</div>
      ${parts ? `<div class="pl-split" lang="zh-Hans"><span class="pl-o">${esc(parts[0])}</span><b>${esc(parts[1])}</b><span class="pl-ins"><span>${esc(parts[2])}</span></span><b>${esc(parts[3])}</b><span class="pl-o">${esc(parts[4])}</span></div>` : ''}
      ${exs.map(e => `<div class="pl-ex"><div><div class="pyx">${esc(e[1])}</div>${parts && e === ex ? '' : `<div lang="zh-Hans" class="pl-exzh">${esc(e[0])}</div>`}<div class="lang-th">${esc(e[2])}</div><div class="lang-en muted">${esc(e[3])}</div></div>
        <button type="button" class="ibtn sm" data-plsay="${esc(e[0])}" aria-label="${esc(T('ฟังประโยค'))}">${ic('vol')}</button></div>`).join('')}
      ${err ? `<p class="pl-err">${ic('alert')}<span>${esc(err)}</span></p>` : ''}
    </section>`;
  }
  function playSplit(box, delay) {
    const el = box && box.querySelector('.pl-lh'); if (!el) return;
    el.classList.remove('open'); void el.offsetWidth;
    if (reducedMotion()) { el.classList.add('open'); return; }
    setTimeout(() => { if (el.isConnected) el.classList.add('open'); }, delay);
  }
  function openChar(c) {
    if (!D.c[c]) return;
    try { sfx('tap'); } catch (e) { }
    Sheet.open(charCard(c), '');
  }

  /* ---------- library list ---------- */
  function rowTags(id) {
    return (D.w[id] ? `<span class="pl-t" title="${esc(T('อ่านต่างจากปกติ (多音字)'))}">多音</span>` : '') +
      (D.l[id] ? `<span class="pl-t lh" title="${esc(T('แยกได้ (离合词)'))}">离合</span>` : '');
  }
  /** search of one character with several readings: a summary card and the rows grouped by reading */
  function groupList(list, c) {
    const x = D.c[c]; if (!x || !list) return;
    const rows = [...list.querySelectorAll('.wr')]; if (!rows.length) return;
    const groups = new Map(x.r.map(r => [r[0], []])), other = [];
    rows.forEach(el => { const i = app(el.dataset.id).zh.indexOf(c), py = i >= 0 ? readingOf(el.dataset.id, i) : null; (groups.get(py) || other).push(el); });
    const used = x.r.filter(r => groups.get(r[0]).length);
    if (used.length < 2) return;
    const frag = document.createDocumentFragment();
    const sum = document.createElement('div'); sum.className = 'pl-sum';
    sum.innerHTML = `<span><b lang="zh-Hans">${esc(c)}</b> ${T('อ่านได้')} ${x.r.length} ${T('เสียง')}:</span>${used.map(r => `<span class="pl-sum-r"><b class="pyx">${esc(r[0])}</b> ${esc(first(r[2]))}</span>`).join('<i>·</i>')}<button type="button" class="pl-mini" data-plchar="${esc(c)}">${T('ดูการ์ดอักษร')}</button>`;
    frag.appendChild(sum);
    let n = 0;
    const add = (label, gloss, els) => {
      if (!els.length) return;
      const h = document.createElement('div'); h.className = 'pl-gh';
      h.innerHTML = `${label}${gloss ? `<span>${esc(gloss)}</span>` : ''}<small>${els.length} ${T('คำ')}</small>`;
      frag.appendChild(h);
      els.forEach(el => { const k = el.querySelector('.wr-n'); if (k) k.textContent = ++n; frag.appendChild(el); });
    };
    x.r.forEach(r => add(`<b class="pyx">${esc(r[0])}</b>`, first(r[2]), groups.get(r[0])));
    add(`<b>${T('คำอื่น')}</b>`, '', other);
    const keep = [...list.children].filter(el => !el.classList.contains('wr'));
    list.innerHTML = ''; list.appendChild(frag); keep.forEach(el => list.appendChild(el));
  }

  /* ---------- flashcard pair question ---------- */
  /** a word of this card + a word with another reading of the same character, both at or below the card's level */
  function pairFor(w) {
    if (!w || !w.zh) return null;
    const opts = [];
    Array.from(w.zh).forEach((c, i) => {
      const x = D.c[c]; if (!x || (D.w[w.id] || []).length > 1) return;
      const A = readingOf(w.id, i); if (!A) return;
      x.r.filter(r => r[1] === 1 && r[0] !== A).forEach(r => {
        const o = r[4].map(app).find(o => o.zh !== w.zh && o.lvl && o.lvl <= Math.max(w.lvl || 1, 1) && o.zh.includes(c));
        if (o) opts.push({ c, i, A, B: r[0], b: o.zh, j: o.zh.indexOf(c) });
      });
    });
    return opts.length ? opts[Math.floor(Math.random() * opts.length)] : null;
  }
  const mark = (zh, i) => Array.from(zh).map((ch, k) => k === i ? `<b>${esc(ch)}</b>` : esc(ch)).join('');

  return { D, has, readingOf, charCard, warnHTML, liheHTML, playSplit, openChar, rowTags, groupList, pairFor, mark };
})();

/* ---------- clicks anywhere (sheets, lists, cards) ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-plsay],[data-plopen],[data-plchar],[data-plreplay]'); if (!t) return;
  const d = t.dataset;
  if (d.plsay) { e.stopPropagation(); TTS.speak(d.plsay); return; }
  if (d.plopen) { e.stopPropagation(); if (typeof Dict !== 'undefined') Dict.detail(d.plopen); return; }
  if (d.plchar) { e.stopPropagation(); Poly.openChar(d.plchar); return; }
  if (d.plreplay !== undefined) { e.stopPropagation(); Poly.playSplit(t.closest('.pl-lh').parentNode, 60); }
}, true);

/* ---------- word panel: reading strip + 离合 card ---------- */
(function patchDetail() {
  if (typeof Dict === 'undefined') return;
  const base = Dict.detail;
  Dict.detail = function (id) {
    base.call(this, id);
    const head = $('#sheetBody .d-head'); if (!head) return;
    const html = Poly.warnHTML(id) + Poly.liheHTML(id);
    if (!html) return;
    const box = document.createElement('div'); box.className = 'pl-box'; box.innerHTML = html;
    head.appendChild(box);
    Poly.playSplit(box, 520);
  };
})();

/* ---------- character card in the word panel's ตัวอักษร tab and the stroke sheet ---------- */
if (typeof f5chars === 'function') {
  const base = f5chars;
  f5chars = function (f) {
    const chars = f.chars.filter(c => FIVE.CH[c]);       // one <section class="f-char"> per character that has data
    let k = 0;
    return base(f).replace(/<\/section>/g, m => { const c = chars[k++]; return m + (c && Poly.has(c) ? Poly.charCard(c) : ''); });
  };
}
/* the stroke sheet of the อักษร tools (HzKit calls its own inner function, so watch the sheet instead) */
(function patchSheet() {
  const open = Sheet.open;
  Sheet.open = function () {
    const r = open.apply(this, arguments);
    const sw = $('#sheetBody .hz-sw'), b = sw && sw.querySelector('.hz-sw-h b'), c = b ? b.textContent.trim() : '';
    if (c && Poly.has(c)) sw.insertAdjacentHTML('beforeend', Poly.charCard(c));
    return r;
  };
})();

/* ---------- library list ---------- */
if (typeof wordRowHTML === 'function') {
  const base = wordRowHTML;
  wordRowHTML = function (w, opts = {}) {
    const html = base(w, opts), tags = opts.badges && w ? Poly.rowTags(w.id) : '';
    return tags ? html.replace('<span class="wr-m">', tags + '<span class="wr-m">') : html;
  };
}
(function patchDict() {
  if (typeof Dict === 'undefined' || !$('#qPos')) return;
  const sel = document.createElement('select');
  sel.className = 'input sel'; sel.id = 'qXf'; sel.setAttribute('aria-label', '多音字 / 离合词');
  const fill = () => { sel.innerHTML = `<option value="">${T('ทุกคำ')} · 多音 / 离合</option><option value="poly">${T('อ่านต่างจากปกติ (多音字)')}</option><option value="lihe">${T('แยกได้ (离合词)')}</option>`; sel.value = Dict.st.xf || ''; };
  fill();
  $('#qPos').after(sel);
  sel.onchange = () => { Dict.st.xf = sel.value; Dict.st.limit = 120; Dict.render(); };
  const search = Dict.search;
  Dict.search = function (q, pool) {
    const xf = this.st.xf;
    if (xf) pool = pool.filter(w => xf === 'poly' ? Poly.D.w[w.id] : Poly.D.l[w.id]);
    return search.call(this, q, pool);
  };
  const render = Dict.render, show = Dict.show;
  const one = () => { const q = (Dict.st.q || '').trim(); return q.length === 1 && Poly.has(q) ? q : null; };
  Dict.render = function () {
    const c = one(); if (c) this.st.limit = Math.max(this.st.limit, 2000);
    const r = render.apply(this, arguments);
    if (c) Poly.groupList($('#qList'), c);
    return r;
  };
  Dict.show = function () { const r = show.apply(this, arguments); fill(); return r; };
})();

/* ---------- flashcard quiz: pair cards ---------- */
(function patchGame() {
  if (typeof Game === 'undefined') return;
  const start = Game.start, cardEl = Game.cardEl, options = Game.options, choiceHTML = Game.choiceHTML;
  Game.start = function (cfg) {
    const r = start.apply(this, arguments), s = this.s;
    if (!s || s.answer !== 'quiz' || s.ask !== 'zh') return r;
    const cand = shuffle(s.deck.map(w => [w, Poly.pairFor(w)]).filter(x => x[1]));
    const n = Math.min(cand.length, s.deck.length >= 8 ? 1 + (Math.random() < 0.5 ? 1 : 0) : 1);
    s.pl = new Map(cand.slice(0, n));
    return r;
  };
  const pair = (s, w) => s && s.pl && w && s.pl.get(w);
  Game.cardEl = function (w) {
    const el = cardEl.call(this, w), p = pair(this.s, w); if (!p) return el;
    const front = el.querySelector('.face.front'), back = el.querySelector('.face.back');
    if (front) front.innerHTML = `<div class="pl-q"><span class="pl-q-h">${T('อ่านว่าอะไร')}?</span><span class="pl-q-w" lang="zh-Hans">${Poly.mark(w.zh, p.i)}</span><span class="pl-q-w" lang="zh-Hans">${Poly.mark(p.b, p.j)}</span><span class="pl-tag">多音字</span></div>`;
    if (back) back.insertAdjacentHTML('beforeend', `<div class="pl-q-ans"><span><b lang="zh-Hans">${esc(w.zh)}</b> <span class="pyx">${esc(p.A)}</span></span><span><b lang="zh-Hans">${esc(p.b)}</b> <span class="pyx">${esc(p.B)}</span></span></div>`);
    return el;
  };
  Game.options = function (w) {
    const p = pair(this.s, w); if (!p) return options.call(this, w);
    return shuffle([{ id: w.id, pl: [p.A, p.B] }, { id: 'pl:1', pl: [p.B, p.A] }, { id: 'pl:2', pl: [p.A, p.A] }, { id: 'pl:3', pl: [p.B, p.B] }]);
  };
  Game.choiceHTML = function (o, revealed) {
    if (!o.pl) return choiceHTML.call(this, o, revealed);
    const w = this.cur(), p = pair(this.s, w);
    return `<span class="pyx">${esc(o.pl[0])} · ${esc(o.pl[1])}</span><small lang="zh-Hans">${esc(w.zh)} · ${esc(p ? p.b : '')}</small>`;
  };
})();
