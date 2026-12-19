'use strict';
/* =====================================================================
   Library of Limu · new offy v6 — VOL. 19 汉字与阅读 (textbook reader)
   Routes:
     #/book/hzread        → สารบัญ 目录 (10 lessons)
     #/book/hzread/<n>    → interactive lesson
   Content: data/course/hzread1.js (gitignored) or an imported .limupack
   (kind "course", id "hzread1"). The tappable-word tokenizer, the 5-language
   word sheet and the pack loading come from js/cbook.js (OFFY_COURSE_KIT).
   ===================================================================== */
(function hzread() {
  const ID = 'hzread', KEY = 'hzread1';
  const kit = window.OFFY_COURSE_KIT;
  if (!kit) return;

  SHELF.push({ id: ID, tag: 'Hanzi & Reading', hz: '汉字与阅读', th: 'อักษรจีนและการอ่าน', vol: '19', c: 'orange' });
  BOOK_META[ID] = {
    vol: 'VOL. 19 · Hanzi & Reading', title: '汉字与阅读 อักษรจีนและการอ่าน', toc: 0,
    pages: () => ['<div class="hzr" id="hzrRoot"></div>'], labels: ['1']
  };

  let curLesson = null, timer = null;
  let routeN = null, routeG = null;      // the lesson named in the address (#/book/hzread/<n>): the book scrolls there
  let ns = '';            // element ids are prefixed with the lesson while a lesson is drawn, so the lessons can share one page
  let rail = null, railRaf = 0, railHeld = false, railMarks = [], jumpGroups = [], gramGroups = [];
  let back = null;        // where to scroll back to after a detour to the Grammar Book or a game
  let fromLesson = null;  // set while the Grammar Book was opened from a lesson

  const data = () => window.OFFY_COURSE && window.OFFY_COURSE[KEY];
  const cat = () => window.OFFY_COURSE_API.listCatalog().find(c => c.key === KEY);
  const prefs = () => kit.prefs();
  const save = () => { if (Store.d) Store.save(); };
  const prog0 = n => kit.progOf(`${KEY}:L${n}`);
  const prog = () => prog0(curLesson);
  const touch = pr => { pr.t = Date.now(); save(); };
  const lessonOf = book => book && curLesson && book.lessons[curLesson];
  const lroot = () => curLesson && $(`#hzrLesson [data-hz-lesson="${curLesson}"]`);
  /* the lesson a tap / key / drop happened in becomes the current one: its answers are the ones that change */
  const setCur = el => { const w = el && el.closest && el.closest('[data-hz-lesson]'); if (w) curLesson = +w.dataset.hzLesson; return !!w; };
  /* book.appFix {zh: app id}: where the shared dictionary picks the wrong reading for this book (横 is the stroke héng, not hèng) */
  const fixApp = (book, m) => {
    const fix = book.appFix || {};
    if (!Object.keys(fix).length) return m;
    const tok = m.tokenize.bind(m), look = m.lookup && m.lookup.bind(m);
    m.tokenize = t => tok(t).replace(/data-cbw="([^"]+)" data-cbapp="[^"]*"/g, (x, w) => fix[w] ? `data-cbw="${w}" data-cbapp="${fix[w]}"` : x);
    if (look) m.lookup = zh => { const h = look(zh); return h && fix[zh] ? Object.assign({}, h, { app: fix[zh] }) : h; };
    return m;
  };
  const matcherOf = (book, lesson) => fixApp(book, kit.matcher(book, { sections: [{ type: 'text', newWords: lesson.intensive.keyWords }] }));
  /* exercise answers, kept so they survive leaving the lesson: v typed/selected, m multiple choice, c word picks, k checked groups, r passages read */
  const stateOf = pr => { const s = pr.st || (pr.st = {}); ['v', 'm', 'c', 'k', 'r'].forEach(k => { s[k] = s[k] || {}; }); return s; };
  const fields = () => $$('.hzr-blank-in', lroot());

  /* sketch strokes stay on this device only (not in the synced profile) */
  const DRAW_KEY = 'offy.hzread.draw';
  const drawings = () => { try { return JSON.parse(localStorage.getItem(DRAW_KEY)) || {}; } catch (e) { return {}; } };
  const keepDrawing = (id, strokes) => {
    const all = drawings();
    if (strokes.length) all[`L${curLesson}:${id}`] = strokes; else delete all[`L${curLesson}:${id}`];
    try { localStorage.setItem(DRAW_KEY, JSON.stringify(all)); } catch (e) { }
  };

  const TR_LABEL = { both: 'แปล: ไทย+EN', th: 'แปล: ไทย', en: 'แปล: EN', off: 'แปล: ซ่อน' };
  const SZ_LABEL = { sm: 'อักษร: เล็ก', md: 'อักษร: กลาง', lg: 'อักษร: ใหญ่' };
  const LETTERS = ['A', 'B', 'C', 'D'];

  /* ---------- small builders: every shape here follows the printed pages of 汉字与阅读（上） ---------- */
  const zh = (html, cls) => `<span class="hz${cls ? ' ' + cls : ''}" lang="zh-Hans">${html}</span>`;
  const tr = (th, en) => `<div class="hzr-bub-tr"><span class="hzr-tr-th">${esc(th)}</span>${en ? `<span class="hzr-tr-en">${esc(en)}</span>` : ''}</div>`;
  const bold = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<span lang="zh-Hans">$1</span>');
  const reveal = (id, label, html) => `<button type="button" class="hzr-reveal-btn" data-hz-reveal="${ns}${id}">${label}</button>
    <div class="hzr-sample-box" id="${ns}${id}" hidden>${html}</div>`;
  /* the printed page number sits at the lower right of the part, as in the book; data-hz-pg feeds the page rail */
  const foot = page => page ? `<p class="hzr-pgfoot">-${esc(page)}-</p>` : '';
  const tag = (id, zhT, th, page, body) => `<section class="hzr-sec" id="${ns}${id}" ${page ? `data-hz-pg="${esc(page)}"` : ''}>
    <div class="hzr-tagrow"><h3 class="hzr-tag">${zh(zhT)}</h3><small class="hzr-tr-th">${th}</small></div>${body}${foot(page)}</section>`;
  /* answers to carry: tap one then tap a blank, or drag it there. A chip is copied, never used up. */
  const bank = words => `<div class="hzr-bank">${words.map(w => `<button type="button" class="hzr-chip hz" lang="zh-Hans" data-hz-chip="${esc(w)}">${esc(w)}</button>`).join('')}</div>`;
  const slash = (zhT, th) => `<h4 class="hzr-slash"><span>${zh(esc(zhT))}</span><small class="hzr-tr-th">${esc(th)}</small></h4>`;
  const moon = (zhT, th) => `<h5 class="hzr-moon">${zh(esc(zhT))}<small class="hzr-tr-th">${esc(th)}</small></h5>`;
  const titled = (zhT, py, th) => `<h3 class="hzr-title"><span class="pyx">${esc(py || '')}</span>${zh(esc(zhT))}<small class="hzr-tr-th">${esc(th)}</small></h3>`;
  /* the question's own brackets take the answer; add a pair only when it has none */
  const withBox = q => {
    const box = '（<i class="hzr-ansbox" data-hz-ansbox></i>）', t = esc(q), had = /[（(][\s　]*[）)]/;
    return had.test(t) ? t.replace(had, box) : t + box;
  };
  const mcq = (n, qZh, qTh, opts, ans, why, stem) => `<div class="hzr-mcq-q" data-mcq-ans="${ans}">
    ${stem ? `<p class="hzr-stem hz" lang="zh-Hans">${esc(stem)}</p>` : ''}
    <div class="hzr-mcq-qt">${zh(`${n ? `${n}. ` : ''}${withBox(qZh)}`)}<small class="hzr-tr-th">${esc(qTh)}</small></div>
    <div class="hzr-mcq-opts${opts.some(o => o.length > 12) ? ' hzr-long' : ''}">${opts.map((o, i) => `<button type="button" class="hzr-mcq-opt" data-hz-mcq="${i}"><b>${LETTERS[i]}.</b> ${zh(esc(o))}</button>`).join('')}</div>
    <div class="hzr-mcq-why" hidden>${esc(why)}</div></div>`;
  const pictos = (items, matcher) => `<div class="hzr-pictos">${items.map(p => `<button type="button" class="hzr-picto" data-cbw="${esc(p.zh)}" ${p.app ? `data-cbapp="${esc(p.app)}"` : ''}>
    <span class="hzr-picto-zh hz" lang="zh-Hans">${esc(p.zh)}</span>
    <img src="${esc(p.img)}" alt="${esc(p.th)}">
    <span class="pyx">${esc(p.py)}</span><small class="hzr-tr-th">${esc(p.th)}</small></button>`).join('')}</div>`;
  const inkImg = (src, alt, cls) => `<img class="hzr-ink${cls ? ' ' + cls : ''}" src="${esc(src)}" alt="${esc(alt || '')}">`;
  /* free writing that is kept on the page: pr.tx[id] */
  const textBox = (id, ph, rows, pr) => `<textarea class="hzr-lines" rows="${rows || 2}" lang="zh-Hans" data-hz-tx="${esc(id)}" placeholder="${esc(ph || '')}">${esc(((pr || {}).tx || {})[id] || '')}</textarea>`;
  const numSort = (a, b) => /^\d+$/.test(a) && /^\d+$/.test(b) ? a - b : a.localeCompare(b, 'zh');
  /* a group of blanks that is checked together; every blank takes a carried or dragged answer */
  const fillGroup = (id, head, chips, items) => `<div data-hz-fillgroup="${esc(id)}">${head}${chips && chips.length ? bank(chips) : ''}${items}
    <div class="hzr-actions"><button type="button" class="hzr-btn main" data-hz-fillcheck="${esc(id)}">ตรวจคำตอบ</button><button type="button" class="hzr-btn" data-hz-fillreset="${esc(id)}">ล้างคำตอบ</button><span class="hzr-score-badge" data-hz-score></span></div></div>`;
  const fillItem = (f, matcher) => `<div class="hzr-cloze-item hzr-kai" data-hz-fill><div>${f.num ? f.num + ' ' : ''}${f.segments.map(s => s.blank
      ? `<input type="text" class="hzr-blank-in hzr-blank" lang="zh-Hans" data-ans="${esc(s.blank.join('|'))}" placeholder="${esc(s.ph || '')}" autocomplete="off">`
      : s.img ? inkImg(s.img, s.alt, 'hzr-ink-row') : zh(matcher.tokenize(s.t))).join('')}</div>
      <div class="hzr-cl-exp" hidden>เฉลย: ${zh(matcher.tokenize(f.ansText))}<span class="hzr-tr-th"> — ${esc(f.th)}</span></div></div>`;
  const fillChips = fills => [...new Set(fills.flatMap(f => f.segments.filter(s => s.blank).map(s => s.blank[0])))].sort(numSort);
  const pad = (id, label) => `<div class="hzr-pad">
    <canvas data-hz-pad="${id}" aria-label="กระดานวาด ${esc(label)}"></canvas>
    <button type="button" class="hzr-pad-clear" data-hz-clear="${id}">ล้าง</button></div>`;

  /* Chinese text with the book's own marks: underline, dots under a word, bold key word, pinyin above a hard word.
     `used` makes a bold / dotted / pinyin mark land only on its first appearance, as printed. */
  const NO_MARKS = { bold: [], dots: [], ruby: {} };
  function markText(text, matcher, marks, used, underline) {
    const wrap = (segs, word, fn) => {
      for (let i = 0; i < segs.length; i++) {
        const g = segs[i];
        if (typeof g !== 'string') continue;
        const k = g.indexOf(word);
        if (k < 0) continue;
        segs.splice(i, 1, g.slice(0, k), { html: fn(word) }, g.slice(k + word.length));
        return true;
      }
      return false;
    };
    const flat = segs => segs.map(g => typeof g === 'string' ? matcher.tokenize(g) : g.html).join('');
    const rubyHtml = (x, py) => `<ruby>${matcher.tokenize(x)}<rt>${esc(py)}</rt></ruby>`;
    /* pinyin above a hard word that sits inside a dotted / bold word */
    const deco = x => {
      let out = '', rest = x;
      for (;;) {
        let best = null;
        Object.keys(marks.ruby).forEach(w => { const k = rest.indexOf(w); if (k >= 0 && !used.has('r' + w) && (!best || k < best.k)) best = { k, w }; });
        if (!best) return out + matcher.tokenize(rest);
        used.add('r' + best.w);
        out += matcher.tokenize(rest.slice(0, best.k)) + rubyHtml(best.w, marks.ruby[best.w]);
        rest = rest.slice(best.k + best.w.length);
      }
    };
    const inner = piece => {
      const segs = [piece];
      const once = (key, word, fn) => { if (!used.has(key) && wrap(segs, word, fn)) used.add(key); };
      marks.dots.forEach(w => {
        const [ctx, tgt] = w.split('|');
        if (!tgt) return once('d' + w, w, x => `<em class="hzr-dots">${deco(x)}</em>`);
        once('d' + w, ctx, x => { const k = x.indexOf(tgt); return deco(x.slice(0, k)) + `<em class="hzr-dots">${deco(tgt)}</em>` + deco(x.slice(k + tgt.length)); });
      });
      marks.bold.forEach(w => once('b' + w, w, x => `<b class="hzr-kw">${deco(x)}</b>`));
      Object.entries(marks.ruby).forEach(([w, py]) => once('r' + w, w, x => rubyHtml(x, py)));
      return flat(segs);
    };
    const segs = [text];
    (underline || []).forEach(u => wrap(segs, u, x => `<u class="hzr-u">${inner(x)}</u>`));
    return segs.map(g => typeof g === 'string' ? inner(g) : g.html).join('');
  }
  const para = (p, matcher, veil, marks, used) => {
    const m = marks || NO_MARKS;
    const own = { bold: m.bold || [], dots: (m.dots || []).concat(p.dotWords || []), ruby: m.ruby || {} };
    return `<div class="hzr-para${veil ? ' hzr-veil' : ''}">
    <div class="hzr-bub-py">${esc(p.py)}</div>
    <p class="hzr-bub-zh hz" lang="zh-Hans">${markText(p.zh, matcher, own, used || new Set(), p.underline)}${veil ? `<button type="button" class="hzr-peek" data-hz-peek aria-label="ดูพินอินและคำแปล">译</button>` : ''}</p>
    ${tr(p.th, p.en)}
  </div>`;
  };

  /* ---------- Part 1 · 汉字知识 ---------- */
  function renderKnowledge(k, matcher, pr) {
    const blocks = k.blocks.map(b => b.type === 'pictos' ? pictos(b.items, matcher)
      : b.type === 'note' ? `<p class="hzr-note hzr-missing-note">${esc(b.th)}</p>`
      /* a row of strokes as printed: the stroke, its pinyin, its name */
      : b.type === 'strokes' ? `<div class="hzr-strokerow">${b.items.map(s => `<figure class="hzr-stroke">${inkImg(s.img, s.zh)}
          <figcaption><span class="pyx">${esc(s.py)}</span><b class="hz" lang="zh-Hans">${esc(s.zh)}</b><small class="hzr-tr-th">${esc(s.th)}</small></figcaption></figure>`).join('')}</div>`
      : b.type === 'figure' ? `<div class="hzr-figure">${b.sub ? `<h5 class="hzr-sub">${zh(esc(b.sub))}</h5>` : ''}
          <div class="hzr-ink-grid">${(() => { let k = 0; const cs = b.chips || []; return b.imgs.map((i, n) => { const rows = (b.rows || [])[n] || 0, mine = cs.slice(k, k + rows); k += rows;
            /* each row of the picture is the character beside it: tap the picture, get the word card */
            return `<div class="hzr-inkwrap">${inkImg(i, b.capTh)}${mine.length ? `<div class="hzr-inktap">${mine.map(c => `<button type="button" class="hzr-tapzone" data-cbw="${esc(c.zh)}" ${c.app ? `data-cbapp="${esc(c.app)}"` : ''} aria-label="${esc(c.zh)}"></button>`).join('')}</div>` : ''}</div>`; }).join(''); })()}</div>
          <div class="hzr-chipw-row">${(b.chips || []).map(c => `<button type="button" class="hzr-chipw hz" lang="zh-Hans" data-cbw="${esc(c.zh)}" ${c.app ? `data-cbapp="${esc(c.app)}"` : ''}>${esc(c.zh)}</button>`).join('')}</div>
          <small class="hzr-tr-th">${esc(b.capTh)}</small></div>`
      : para(b, matcher)).join('');
    const ex = k.exercises;
    if (ex.items) {
      const items = ex.items.map((x, i) => {
        const head = `<h4 class="hzr-num">${i + 1}. ${zh(esc(x.titleZh))}<small class="hzr-tr-th">${esc(x.titleTh)}</small></h4>`;
        if (x.kind === 'fill') return fillGroup(x.id, head, x.bank || fillChips(x.fills), x.fills.map(f => fillItem(f, matcher)).join(''));
        return head + renderDrill(x.drill, 'k' + i, matcher, pr);
      }).join('');
      return tag('hzr-know', '汉字知识', 'ความรู้เรื่องอักษรจีน', k.page, `${titled(k.titleZh, k.titlePy || '', k.titleTh)}${blocks}
        <div class="hzr-exbox"><span class="hzr-badge hz" lang="zh-Hans">练习</span>${items}</div>`);
    }
    const blanks = ex.fillBlanks.map(f => fillItem(f, matcher)).join('');
    const answers = fillChips(ex.fillBlanks);
    const words = ex.writeWords.map(w => `<div class="hzr-write">
      <label>${zh(esc(w.labelZh))} <small class="hzr-tr-th">${esc(w.labelTh)}</small></label>
      <textarea class="hzr-lines" rows="2" lang="zh-Hans" data-hz-words="${w.id}" data-len="${w.len}" data-target="${w.targetCount}" placeholder="${esc(w.placeholder)}">${esc((pr.w || {})[w.id] || '')}</textarea>
      <div class="hzr-write-foot"><span class="hzr-score-badge" data-hz-count="${w.id}"></span>
      ${reveal('hzw-' + w.id, 'ดูตัวอย่าง', zh(w.samples.map(s => matcher.tokenize(s)).join('、')))}</div></div>`).join('');
    return tag('hzr-know', '汉字知识', 'ความรู้เรื่องอักษรจีน', k.page, `
      ${titled(k.titleZh, '', k.titleTh)}${blocks}
      <div class="hzr-exbox"><span class="hzr-badge hz" lang="zh-Hans">练习</span>
        ${fillGroup('fill', `<h4 class="hzr-num">1. ${zh('填空。')}<small class="hzr-tr-th">เติมคำในช่องว่าง (ลากคำไปวาง หรือแตะคำแล้วแตะช่อง)</small></h4>`, answers, blanks)}
        <h4 class="hzr-num">2. ${zh('写词语。')}<small class="hzr-tr-th">เขียนคำ (คั่นด้วยเว้นวรรค หรือ 、)</small></h4>${words}</div>`);
  }

  /* ---------- Part 2 · 精读课文 ---------- */
  function renderDrill(d, num, matcher, pr) {
    if (!d) return '';
    const head = d.promptZh ? moon(d.promptZh, d.promptTh) : '';
    if (d.kind === 'strokes') return `<div class="hzr-strokes">${inkImg(d.img, d.alt)}${textBox(d.id, d.ph, 2, pr)}</div>`;
    if (d.kind === 'order') {
      const letters = [...new Set(d.sets.flatMap(s => s.answer.split('')))].sort();
      return fillGroup('ord' + num, '', letters, d.sets.map(st => `<div class="hzr-cloze-item hzr-kai" data-hz-fill>
        <div class="hzr-ord-no">${st.label}</div>
        <ol class="hzr-ord-opts hz" lang="zh-Hans">${st.options.map((o, i) => `<li><b>${String.fromCharCode(65 + i)}.</b> ${esc(o)}</li>`).join('')}</ol>
        <div class="hzr-ord-row">${st.answer.split('').map(l => `<input type="text" class="hzr-blank-in hzr-blank hzr-ord-in" lang="en" maxlength="1" data-ans="${l}" aria-label="ลำดับที่ ${st.answer.indexOf(l) + 1}" autocomplete="off">`).join('<span class="hzr-ord-arrow">→</span>')}</div>
        <div class="hzr-cl-exp" hidden>เฉลย: <b>${st.answer.split('').join(' → ')}</b> — ${esc(st.why)}</div></div>`).join(''));
    }
    if (d.kind === 'rewrite') {
      return head + d.items.map((it, i) => `<div class="hzr-drill-item hzr-kai">
        <div>${it.num} ${zh(matcher.tokenize(it.src))}</div>
        <input type="text" class="hzr-blank-in hzr-long-in hzr-wide" lang="zh-Hans" placeholder="เขียนประโยคใหม่…" autocomplete="off" aria-label="คำตอบข้อ ${esc(it.num)}">
        ${reveal(`hzd-${num}-${i}`, 'ดูแนวคำตอบ', `${zh(esc(it.sample))}<div class="hzr-tr-th">${esc(it.fullTh)}</div>`)}</div>`).join('');
    }
    if (d.kind === 'choose') {
      return head + `<div class="hzr-exgroup">${bank(d.bank)}` + d.items.map(it => `<div class="hzr-cloze-item hzr-kai" data-hz-choose="${esc(it.ans.join('|'))}">
        <div>${it.num} ${zh(esc(it.pre))}<span class="hzr-slot" data-hz-slot role="button" tabindex="0" aria-label="ช่องวางคำตอบ"></span>${zh(esc(it.post))}</div>
        <div class="hzr-cl-exp" hidden>${zh(esc(it.ansLabel))} — ${esc(it.whyTh)}</div></div>`).join('') + '</div>';
    }
    if (d.kind === 'compare') {
      return head + d.pairs.map(p => `<div class="hzr-pair"><b>${p.num}</b><div class="hzr-brace">
        ${[p.a, p.b].map(s => `<div class="hzr-ex-py">${esc(s.py)}</div><div class="hz hzr-kai" lang="zh-Hans">${matcher.tokenize(s.zh)}</div><div class="hzr-bub-tr"><span class="hzr-tr-th">${bold(s.th)}</span></div>`).join('')}
        </div><p class="hzr-note">${esc(p.noteTh)}</p></div>`).join('');
    }
    return head + d.items.map((it, i) => `<div class="hzr-drill-item hzr-kai">
      <div>${it.num} ${zh(esc(it.pre))}${d.kind === 'explain' ? `<u class="hzr-u">${zh(esc(it.ul))}</u>${zh(esc(it.post))}` : `<input type="text" class="hzr-blank-in hzr-long-in" lang="zh-Hans" placeholder="ลองแต่งต่อ…">${zh(esc(it.post))}`}</div>
      ${reveal(`hzd-${num}-${i}`, d.kind === 'explain' ? 'ดูความหมาย' : 'ดูแนวคำตอบ', d.kind === 'explain'
        ? `${zh(esc(it.ansZh))}<div class="hzr-tr-th">${esc(it.ansTh)}</div>`
        : `${zh(esc(it.sample))}<div class="hzr-tr-th">${esc(it.fullTh)}</div>`)}
    </div>`).join('');
  }

  const pgSpan = list => { const p = list.filter(Boolean).map(x => String(x).split('–')); return p.length ? (p[0][0] === p[p.length - 1][p[p.length - 1].length - 1] ? p[0][0] : `${p[0][0]}–${p[p.length - 1][p[p.length - 1].length - 1]}`) : ''; };
  const lvlOf = w => {
    const aw = w.app && kit.getWord(w.app), v = aw && aw.lvl != null ? +aw.lvl : (w.app ? parseInt(String(w.app), 10) : 0);
    return v ? (v >= 7 ? 'HSK 7–9' : `HSK ${v}`) : '';
  };
  function renderIntensive(it, matcher, marks, lessonNo, pr) {
    const used = new Set();
    const pre = `<div class="hzr-frame"><div class="hzr-frame-in"><h4>◎${zh('带着问题阅读')}<small class="hzr-tr-th">อ่านพร้อมคำถามในใจ</small></h4>
      <ol class="hzr-q hzr-kai">${it.preQuestions.map((q, i) => `<li>${zh(matcher.tokenize(q.qZh))}<small class="hzr-tr-th">${esc(q.qTh)}</small>
        ${reveal('hzpq-' + i, 'ดูคำตอบ', `${zh(esc(q.aZh))}<div class="hzr-tr-th">${esc(q.aTh)}</div>`)}</li>`).join('')}</ol></div></div>`;

    const text = it.paragraphs.map(p => {
      const fig = p.img ? `<figure class="hzr-fig">${p.imgWord ? `<button type="button" class="hzr-figtap" data-cbw="${esc(p.imgWord)}" aria-label="${esc(p.imgWord)}">` : ''}<img src="${esc(p.img)}" alt="${esc(p.imgCaptionTh)}">${p.imgWord ? '</button>' : ''}<figcaption class="hzr-tr-th">${esc(p.imgCaptionTh)}</figcaption></figure>` : '';
      return `<div class="${fig ? 'hzr-wrapfig' : ''}">${fig}${para(p, matcher, true, marks, used)}</div>${p.pictos ? pictos(p.pictos, matcher) : ''}`;
    }).join('') + `<p class="hzr-src hz hzr-kai" lang="zh-Hans">${esc(it.sourceNote)}</p>`;

    const words = `${slash('重点词语', 'คำศัพท์สำคัญ (แตะเพื่อเปิดพจนานุกรม)')}
      <ul class="hzr-words">${it.keyWords.map(w => `<li data-cbw="${esc(w.zh)}" ${w.app ? `data-cbapp="${esc(w.app)}"` : ''} role="button" tabindex="0">
        <span class="hzr-no">${w.num}</span>
        <span class="hzr-w"><span class="pyx">${esc(w.py)}</span>${zh(esc(w.zh))}</span>
        <span class="hzr-gl"><span class="hzr-coll hz hzr-kai" lang="zh-Hans">${w.colls.map(x => `<em>${esc(x)}</em>`).join('')}</span>
          <span class="hzr-mean">${lvlOf(w) ? `<b class="hzr-lv" title="ระดับตามข้อมูลของแอป">${lvlOf(w)}</b>` : `<b class="hzr-lv own" title="ไม่อยู่ในคลังคำของแอป จึงอิงตามเล่มนี้">เล่มนี้ · บทที่ ${lessonNo}</b>`}<i>${esc(w.pos)}</i> <span class="hzr-tr-th">${esc(w.th)}</span> <small class="hzr-tr-en">${esc(w.en)}</small></span></span></li>`).join('')}</ul>`;

    const dotted = new Set();
    const points = it.languagePoints.map(g => `<div class="hzr-gram-card" id="${ns}g${esc(g.num)}" ${g.page ? `data-hz-pg="${esc(g.page)}"` : ''}>
      <div class="hzr-quote"><b>${parseInt(g.num, 10) || esc(g.num)}.</b>${para({ py: g.quotePy, zh: g.quoteZh, th: g.quoteTh, en: g.quoteEn }, matcher, false, { dots: (marks || NO_MARKS).dots }, dotted)}</div>
      <p class="hzr-exp hz" lang="zh-Hans">${esc(g.expZh)}</p>
      <p class="hzr-exp-tr hzr-tr-th">${bold(g.expTh)}</p><p class="hzr-exp-tr hzr-tr-en">${esc(g.expEn)}</p>
      ${renderDrill(g.drill, g.num, matcher, pr)}
      ${!(g.gids || []).length ? `<div class="hzr-own-badge"><b>ไวยากรณ์ของเล่มนี้ · บทที่ ${lessonNo}</b><span>Grammar Book ของแอปยังไม่มีหัวข้อที่ตรงกัน คำอธิบายนี้มาจากหนังสือเล่มนี้เท่านั้น</span></div>` : ''}
      ${(g.gids || []).length ? `<div class="hzr-gram-bridges"><small>ตรงกับหัวข้อใน Grammar Book:</small>${g.gids.map((id, i) => `<a class="hzr-bridge-btn" href="#/book/grammar/${esc(id)}"><span lang="zh-Hans">${esc((g.gnames || [])[i] || id)}</span> ${ic('arrow-r')}</a>`).join('')}</div>` : ''}</div>`).join('');

    const ex = it.exercises;
    const cloze = `<div data-hz-clozegroup><h4 class="hzr-num">${zh('一、选词填空。')}<small class="hzr-tr-th">เลือกคำเติมช่องว่าง</small></h4>
      ${bank(ex.cloze.bank)}
      ${ex.cloze.items.map(x => `<div class="hzr-cloze-item hzr-kai" data-cl-ans="${esc(x.ans)}"><div>${x.n}. ${zh(esc(x.pre))}<input type="text" class="hzr-blank-in hzr-cloze-in" lang="zh-Hans" aria-label="ข้อ ${x.n}" autocomplete="off">${zh(esc(x.post))}</div>
        <div class="hzr-cl-exp" hidden>เฉลย: ${zh(esc(x.ans))}<span class="hzr-tr-th"> — ${esc(x.th)}</span></div></div>`).join('')}
      <div class="hzr-actions"><button type="button" class="hzr-btn main" data-hz-clcheck>ตรวจคำตอบ</button><button type="button" class="hzr-btn" data-hz-clreset>ล้างคำตอบ</button><span class="hzr-score-badge" data-hz-score></span></div></div>`;
    const choose = (ex.mcq && ex.mcq.length ? `<h4 class="hzr-num">${zh('二、选择正确答案。')}<small class="hzr-tr-th">เลือกคำตอบที่ถูกต้อง</small></h4>${ex.mcq.map(q => mcq(q.n, q.qZh, q.qTh, q.opts, q.ans, q.whyTh, q.stemZh)).join('')}` : '')
      + (ex.drills || []).map((x, i) => `<h4 class="hzr-num">${zh(esc(x.numZh))}<small class="hzr-tr-th">${esc(x.numTh)}</small></h4>${renderDrill(x.drill, 'x' + i, matcher, pr)}`).join('');

    const t = it.task;
    const task = t.parts ? `${slash('读后任务', 'กิจกรรมหลังอ่าน')}` + t.parts.map((p, i) => `<div class="hzr-taskpart"><p class="hzr-task">${p.numZh ? `<b>${esc(p.numZh)}</b> ` : ''}${zh(esc(p.titleZh))}<small class="hzr-tr-th">${esc(p.titleTh)}</small></p>
        ${p.kind === 'write' ? textBox(p.id, p.ph, p.rows || 5, pr) : renderDrill(p.drill, 't' + i, matcher, pr)}</div>`).join('') : `${slash('读后任务', 'กิจกรรมหลังอ่าน')}
      <p class="hzr-task">${zh(esc(t.promptZh))}<small class="hzr-tr-th">${esc(t.promptTh)}</small></p>
      <div class="hzr-nine"><b>（1）</b>${t.numbers.map(n => zh(esc(n))).join('')}</div>
      ${pad('nums', 'ตัวเลข 1–9')}
      ${reveal('hzt-num', 'ดูอักษรจีนที่ใช้จริง', `<div class="hzr-nums">${t.numberReveal.map(n => `<div><b>${n.n}</b>${zh(esc(n.zh))}<span class="pyx">${esc(n.py)}</span><small>${esc(n.note)}</small></div>`).join('')}</div>`)}
      <div class="hzr-nine"><b>（2）</b></div>
      <div class="hzr-draws">${t.drawItems.map(d => `<div class="hzr-draw"><button type="button" class="hzr-figtap" data-cbw="${esc(d.realZh)}" ${d.app ? `data-cbapp="${esc(d.app)}"` : ''} aria-label="${esc(d.realZh)}"><img src="${esc(d.img)}" alt="${esc(d.labelTh)}"></button><small class="hzr-tr-th">${esc(d.labelTh)}</small>
        ${pad(d.id, d.labelTh)}
        ${reveal('hzt-' + d.id, 'ดูอักษรจริง', `<button type="button" class="hzr-real" data-cbw="${esc(d.realZh)}" data-cbapp="${esc(d.app)}">${zh(esc(d.realZh))} <span class="pyx">${esc(d.realPy)}</span></button><div class="hzr-tr-th">${esc(d.originTh)}</div>`)}</div>`).join('')}</div>`;

    return tag('hzr-read', '精读课文', 'บทอ่านละเอียด', it.page, titled(it.titleZh, it.titlePy, it.titleTh) + pre + text + words)
      + `<section class="hzr-sec" id="${ns}hzr-points">${slash('重点句子', 'จุดภาษา 5 ข้อ')}${points}${foot(pgSpan(it.languagePoints.map(g => g.page)))}</section>`
      + `<section class="hzr-sec" id="${ns}hzr-ex" ${ex.page ? `data-hz-pg="${esc(ex.page)}"` : ''}>${slash('练习', 'แบบฝึก')}${cloze}${choose}${task}${foot(ex.page || (t.page || ''))}</section>`;
  }

  /* ---------- Part 3 · 快速阅读 ---------- */
  function renderFast(list, matcher, pr, marks) {
    const used = new Set();
    const fpg = list.length && list[0].page ? `${list[0].page.split('–')[0]}–${list[list.length - 1].page.split('–').pop()}` : '009';
    return tag('hzr-fast', '快速阅读', 'อ่านเร็ว (จับเวลา)', fpg, list.map(f => {
      const best = (pr.best || {})[f.id];
      const read = pr.st && pr.st.r && pr.st.r[f.id];
      let no = 0;
      const head = (zhT, th) => `<h4 class="hzr-num">${zh(`${['一', '二', '三'][no++]}、${esc(zhT.replace(/^[一二三]、/, ''))}`)}<small class="hzr-tr-th">${esc(th)}</small></h4>`;
      const main = f.mainIdeaTask ? `${head(f.mainIdeaTask.promptZh, f.mainIdeaTask.promptTh)}${mcq(0, '主要内容', 'ใจความสำคัญ', f.mainIdeaTask.options, f.mainIdeaTask.ans, f.mainIdeaTask.whyTh)}` : '';
      const quiz = f.mcq ? `${head('根据文章内容，选择正确答案。', 'เลือกคำตอบตามเนื้อเรื่อง')}${f.mcq.map(q => mcq(q.n, q.qZh, q.qTh, q.opts, q.ans, q.whyTh)).join('')}` : '';
      const guess = f.guessWords ? `${head('猜猜画线句子中加点词的意思。', 'เดาความหมายคำที่มีจุดใต้')}${f.guessWords.map((g, i) => `<div class="hzr-drill-item hzr-kai"><div>${zh(matcher.tokenize(g.word))} <span class="pyx">${esc(g.py)}</span></div>
        <div class="hzr-ctx hz" lang="zh-Hans">${esc(g.ctx)}</div><div class="hzr-tr-th hzr-clue">${esc(g.clueTh)}</div>
        ${reveal(`hzg-${f.id}-${i}`, 'เฉลย', `<b class="hzr-tr-th">${esc(g.ansTh)}</b> <span class="hzr-tr-en">${esc(g.ansEn)}</span>`)}</div>`).join('')}` : '';
      const tasks = (f.tasks || []).map(tk => {
        if (tk.kind === 'find') return `${head(tk.promptZh, tk.promptTh)}${reveal(`hzfind-${f.id}`, 'ดูแนวคำตอบ', `${zh(esc(tk.ansZh))}<div class="hzr-tr-th">${esc(tk.ansTh)}</div>`)}`;
        if (tk.kind === 'tf') return `${head(tk.promptZh, tk.promptTh)}${tk.items.map((q, i) => mcq(i + 1, q.zh, q.th, ['对', '错'], q.ans ? 0 : 1, q.whyTh)).join('')}`;
        if (tk.kind === 'mcq') return `${head(tk.promptZh, tk.promptTh)}${tk.items.map(q => mcq(q.n, q.qZh, q.qTh, q.opts, q.ans, q.whyTh)).join('')}`;
        if (tk.kind === 'fill') return fillGroup(f.id + '-' + (tk.id || 'fill'), head(tk.promptZh, tk.promptTh), tk.bank || fillChips(tk.fills), tk.fills.map(x => fillItem(x, matcher)).join(''));
        if (tk.kind === 'guess') return `${head(tk.promptZh, tk.promptTh)}${tk.items.map((g, i) => guessItem(f, g, i, matcher)).join('')}`;
        if (tk.kind === 'qa') return `${head(tk.promptZh, tk.promptTh)}${qaList(f, tk.items, matcher)}`;
        return '';
      }).join('');
      const qa = f.qa ? `${head('回答问题。', 'ตอบคำถาม')}<ol class="hzr-q hzr-kai">${f.qa.map((q, i) => `<li>${zh(matcher.tokenize(q.qZh))}<small class="hzr-tr-th">${esc(q.qTh)}</small>
        ${reveal(`hzqa-${f.id}-${i}`, 'ดูแนวคำตอบ', `${zh(esc(q.aZh))}<div class="hzr-tr-th">${esc(q.aTh)}</div>`)}</li>`).join('')}</ol>` : '';
      return `<div class="hzr-story${read ? '' : ' hzr-fr-wait'}" data-hz-fr="${f.id}" ${f.page ? `data-hz-pg="${esc(f.page)}"` : ''} data-chars="${f.charCount}" data-target="${f.targetSec}">
        ${titled(f.titleZh, f.titlePy, `${f.titleTh} · ${f.kindLabel}`)}
        <div class="hzr-timer">
          <button type="button" class="hzr-btn main" data-hz-timer>${ic('play')} เริ่มจับเวลา</button>
          <b data-hz-clock>0:00</b><span class="hzr-muted">เป้าหมาย ${Math.round(f.targetSec / 60)} นาที · ราว ${f.charCount} ตัวอักษร</span>
          <span class="hzr-score-badge" data-hz-result>${best ? `เร็วสุด ${clock(best)}` : ''}</span>
        </div>
        <div class="hzr-wait"><p>บทความถูกซ่อนไว้ กด “เริ่มจับเวลา” แล้วจึงอ่าน (ระหว่างจับเวลาจะไม่มีพินอินและคำแปล)</p>
          <button type="button" class="hzr-btn" data-hz-show>อ่านโดยไม่จับเวลา</button></div>
        <div class="hzr-passage">${f.paragraphs.map(p => para(p, matcher, false, { ruby: (marks || NO_MARKS).ruby }, used)).join('')}</div>
        ${main}${quiz}${guess}${qa}${tasks}${foot(f.page)}</div>`;
    }).join(''));
  }

  const guessItem = (f, g, i, matcher) => `<div class="hzr-drill-item hzr-kai"><div>${zh(matcher.tokenize(g.word))} <span class="pyx">${esc(g.py)}</span></div>
        <div class="hzr-ctx hz" lang="zh-Hans">${esc(g.ctx)}</div><div class="hzr-tr-th hzr-clue">${esc(g.clueTh)}</div>
        ${reveal(`hzg-${f.id}-${i}`, 'เฉลย', `<b class="hzr-tr-th">${esc(g.ansTh)}</b> <span class="hzr-tr-en">${esc(g.ansEn)}</span>`)}</div>`;
  const qaList = (f, items, matcher) => `<ol class="hzr-q hzr-kai">${items.map((q, i) => `<li>${zh(matcher.tokenize(q.qZh))}<small class="hzr-tr-th">${esc(q.qTh)}</small>
        ${reveal(`hzqa-${f.id}-${i}`, 'ดูแนวคำตอบ', `${zh(esc(q.aZh))}<div class="hzr-tr-th">${esc(q.aTh)}</div>`)}</li>`).join('')}</ol>`;
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function stopTimer() { if (timer) { clearInterval(timer.tick); timer = null; } }

  function toggleTimer(btn) {
    const card = btn.closest('[data-hz-fr]'), out = card.querySelector('[data-hz-clock]');
    setCur(card);
    if (timer && timer.card === card) {
      const sec = Math.max(1, Math.round((Date.now() - timer.t0) / 1000));
      stopTimer();
      card.classList.remove('hzr-fr-reading');
      btn.innerHTML = `${ic('play')} จับเวลาใหม่`;
      out.textContent = clock(sec);
      // too short to be a real read: show it, but don't keep it as the best time
      const real = sec >= 20;
      card.querySelector('[data-hz-result]').textContent = !real ? 'สั้นเกินไป ไม่บันทึก'
        : `${Math.round(card.dataset.chars / sec * 60)} ตัว/นาที · ${sec <= +card.dataset.target ? 'ทันเวลา' : 'เกินเป้าหมาย'}`;
      if (real) {
        const pr = prog(), id = card.dataset.hzFr;
        stateOf(pr).r[id] = 1;
        touch(pr);
        pr.best = pr.best || {};
        if (!pr.best[id] || sec < pr.best[id]) { pr.best[id] = sec; touch(pr); }
      }
      return;
    }
    if (timer) {
      timer.card.classList.remove('hzr-fr-reading');
      const b = timer.card.querySelector('[data-hz-timer]'); if (b) b.innerHTML = `${ic('play')} เริ่มจับเวลา`;
      stopTimer();
    }
    const t0 = Date.now();
    card.classList.remove('hzr-fr-wait');
    card.classList.add('hzr-fr-reading');
    btn.innerHTML = `${ic('check')} อ่านจบแล้ว`;
    out.textContent = '0:00';
    timer = { card, t0, tick: setInterval(() => { if (!out.isConnected) return stopTimer(); out.textContent = clock((Date.now() - t0) / 1000); }, 500) };
  }

  /* ---------- Riddle + self-check ---------- */
  function renderEnd(lesson, pr, n) {
    const r = lesson.riddle;
    return tag('hzr-riddle', '猜字谜', 'ปริศนาอักษร', r.page, `<div class="hzr-scroll"><div class="hzr-scroll-in">
      <p class="hzr-clue-zh hz hzr-kai" lang="zh-Hans">${esc(r.clueZh)}</p><div class="pyx">${esc(r.cluePy)}</div><p class="hzr-tr-th">${esc(r.clueTh)}</p>
      ${r.answer ? reveal('hz-riddle', 'เฉลยปริศนา', `<button type="button" class="hzr-real" data-cbw="${esc(r.answer)}" ${r.app ? `data-cbapp="${esc(r.app)}"` : ''}>${zh(esc(r.answer))} <span class="pyx">${esc(r.ansPy)}</span></button><div class="hzr-tr-th">${bold(r.explainTh)}</div>${r.explainEn ? `<div class="hzr-tr-en">${esc(r.explainEn)}</div>` : ''}`)
        : `<p class="hzr-note">${esc(r.noteTh)}</p>`}</div></div>`)
      + `<section class="hzr-sec" id="${ns}hzr-sum">${slash('学习小结', 'ประเมินตัวเอง')}
      <table class="hzr-sc-table"><thead><tr><th>หัวข้อในบทนี้</th><th class="c">${zh('理解')}<small class="hzr-tr-th">เข้าใจ</small></th><th class="c">${zh('会用')}<small class="hzr-tr-th">ใช้เป็น</small></th></tr></thead>
      <tbody>${lesson.selfCheck.map(s => `<tr><td>${zh(esc(s.zh))}<small class="hzr-tr-th">${esc(s.th)}</small></td>
        ${['u', 'a'].map(x => `<td class="c"><button type="button" class="hzr-sc-chk${pr[x] && pr[x][s.id] ? ' on' : ''}" data-hz-sc="${x}:${s.id}" aria-label="${x === 'u' ? 'เข้าใจ' : 'ใช้เป็น'}">${ic('check')}</button></td>`).join('')}</tr>`).join('')}</tbody></table>
      <textarea class="hzr-lines" rows="3" data-hz-note placeholder="จดสิ่งที่อยากทบทวนเพิ่ม…">${esc(pr.note || '')}</textarea>
      <div class="hzr-actions"><button type="button" class="hzr-btn" data-hz-redo>ล้างคำตอบแบบฝึกทั้งบท</button></div>
      <div class="hzr-dock"><h4>ฝึกคำศัพท์บทที่ ${n} ต่อ</h4><div class="hzr-actions">
        <button type="button" class="hzr-btn main" data-hz-practice="flash">แฟลชการ์ด</button>
        <button type="button" class="hzr-btn" data-hz-practice="tingxie">${zh('听写')}</button>
        <button type="button" class="hzr-btn" data-hz-practice="match">หน้าต่างความจำ</button>
        <button type="button" class="hzr-btn" data-hz-practice="tone">ล่าวรรณยุกต์</button></div></div></section>`;
  }

  /* ---------- Lesson + TOC ---------- */
  const lessonWords = lesson => lesson.intensive.keyWords.map(w => kit.getWord(w.app)).filter(Boolean);
  const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const runner = right => `<div class="hzr-run"><span class="hz" lang="zh-Hans">汉字与阅读（上）</span><span class="hz" lang="zh-Hans">${right}</span></div>`;

  function renderBar(book) {
    const st = prefs(), veil = st.veil !== false;
    /* the topic list for our own menu (not the system picker): [heading, [[id, label], …]] */
    jumpGroups = [['ส่วนหน้า', [['hzr-front', '封面 · ปกหน้า'], ['hzr-toc', '目录 · สารบัญ']]],
      ['บทเรียน', book.toc.map(t => [`hzr-L${t.n}`, `第${CN[t.n]}课 ${t.readZh || ''}`])],
      ['ส่วนท้าย', [['hzr-backcover', '封底 · ปกหลัง']]]];
    /* 语言点 of the lessons that are built: the book's own grammar, under the book's name (not HSK) */
    gramGroups = book.toc.filter(t => t.ready && book.lessons[t.n]).map(t => [`汉字与阅读 · 第${CN[t.n]}课 语言点`,
      ((book.lessons[t.n].intensive || {}).languagePoints || []).map(g => [`l${t.n}-g${g.num}`, `${g.num}. ${g.titleZh}`, (g.gids || []).length ? 'HSK' : ''])]);
    return `<div class="hzr-bar" role="toolbar" aria-label="เครื่องมือการอ่าน">
        <button type="button" class="hzr-ctrl" data-hz-toc>${ic('chev-l')} ${zh('目录')}</button>
        <form class="hzr-jumpgrp" data-hz-pageform autocomplete="off">
          <input class="hzr-ctrl hzr-pgno" data-hz-pageno type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" enterkeyhint="go" placeholder="หน้า" aria-label="พิมพ์เลขหน้าแล้วกดไป">
          <button type="button" class="hzr-ctrl hzr-jumpbtn" data-hz-jump="topics" aria-haspopup="menu" aria-expanded="false" aria-label="ไปที่หัวข้อ">ไปที่…${ic('chev-d')}</button>
        </form>
        ${gramGroups.length ? `<button type="button" class="hzr-ctrl hzr-grambtn" data-hz-jump="grammar" aria-haspopup="menu" aria-expanded="false" aria-label="ไวยากรณ์ของเล่มนี้"><span class="hz" lang="zh-Hans">语法</span>${ic('chev-d')}</button>` : ''}
        <button type="button" class="hzr-ctrl${veil ? ' on' : ''}" data-hz-toggle="veil" title="บทอ่านหลักซ่อนพินอินและคำแปลไว้ก่อน">อ่านเอง</button>
        <button type="button" class="hzr-ctrl${st.py ? ' on' : ''}" data-hz-toggle="py">${ic(st.py ? 'eye' : 'eye-off')} พินอิน</button>
        <button type="button" class="hzr-ctrl${st.tr !== 'off' ? ' on' : ''}" data-hz-toggle="tr">${TR_LABEL[st.tr] || TR_LABEL.both}</button>
        <button type="button" class="hzr-ctrl${st.hlNw ? ' on' : ''}" data-hz-toggle="hlNw">ไฮไลต์คำสำคัญ</button>
        <button type="button" class="hzr-ctrl" data-hz-toggle="sz">${SZ_LABEL[st.sz] || SZ_LABEL.md}</button>
      </div>`;
  }

  function renderLesson(book, lesson) {
    ns = `l${lesson.n}-`;
    const pr = prog0(lesson.n), matcher = matcherOf(book, lesson);
    const html = `<section class="hzr-lessonsec" data-hz-lesson="${lesson.n}" id="hzr-L${lesson.n}">
      <article class="hzr-page" data-hz-pg="${esc(lesson.pageRange.split('–')[0])}">
        ${runner(`第${CN[lesson.n]}课`)}
        <header class="hzr-lesson"><h2 class="hz" lang="zh-Hans">第${CN[lesson.n]}课</h2><small class="hzr-tr-th">${esc(lesson.titleTh)}</small></header>
        <ul class="hzr-goals">${lesson.objectives.map(o => `<li><label><input type="checkbox" data-hz-obj="${esc(o.id)}" ${pr.obj && pr.obj[o.id] ? 'checked' : ''}>
          <span>${zh(esc(o.zh))}<small class="hzr-tr-th">${esc(o.th)}</small><small class="hzr-tr-en">${esc(o.en)}</small></span></label></li>`).join('')}</ul>
        ${renderKnowledge(lesson.hanziKnowledge, matcher, pr)}
        ${renderIntensive(lesson.intensive, matcher, lesson.marks, lesson.n, pr)}
        ${renderFast(lesson.fastReading, matcher, pr, lesson.marks)}
        ${renderEnd(lesson, pr, lesson.n)}
        <p class="hzr-pgfoot">-${esc(lesson.pageRange)}-</p>
      </article></section>`;
    ns = '';
    return html;
  }
  /* a lesson that is not built yet keeps its place in the book */
  const renderSoon = t => `<section class="hzr-lessonsec" id="hzr-L${t.n}"><article class="hzr-page hzr-soonpage" data-hz-pg="${esc(String(t.page))}">
    <header class="hzr-lesson"><h2 class="hz" lang="zh-Hans">第${CN[t.n]}课</h2><small class="hzr-tr-th">${esc(t.readTh)}</small></header>
    <p class="hzr-note">บทนี้ยังไม่ได้ทำ (หน้า ${esc(t.page)} ในเล่มพิมพ์) · จะต่อเข้าตรงนี้เมื่อทำเสร็จ</p>${foot(t.page)}</article></section>`;

  /* the front of the book, one card per printed page: cover, publisher's page, copyright, 编写说明, 目录 — and the back cover */
  function renderFront(book) {
    const fr = book.front || {};
    const img = (src, alt, cls) => src ? `<img class="hzr-photo${cls ? ' ' + cls : ''}" src="${esc(src)}" alt="${esc(alt)}">` : '';
    const card = (cls, inner, folio) => `<article class="hzr-page hzr-fm ${cls}" ${folio ? `data-hz-pg="${esc(folio)}"` : ''}>${inner}${folio ? `<p class="hzr-pgfoot">-${esc(folio)}-</p>` : ''}</article>`;
    const cp = fr.copy || {};
    const cards = [];
    const dec = (book.coverDeco || {});
    /* [width in % of the side, x %, y %, tilt] per picture: a loose arc around the cover, big and clear near it, small and faint far from it */
    const SPOT = { l: [[46, 50, 3, -3], [14, 25, 8, 4], [38, 4, 22, 2], [19, 56, 36, -6], [11, 36, 42, 0], [36, 8, 52, -2], [32, 54, 56, 3]],
                   r: [[44, 6, 3, 3], [22, 62, 6, -3], [38, 34, 22, -2], [15, 8, 38, 5], [22, 66, 42, 4], [11, 44, 52, -2], [34, 12, 60, 2]] };
    const decos = side => `<div class="hzc-deco hzc-deco-${side}" aria-hidden="true">
      <svg class="hzc-hills" viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M0 40V20C12 10 26 18 42 14S72 8 100 22V40Z" opacity=".55"/><path d="M0 40V28C18 22 34 30 56 24S86 22 100 30V40Z" opacity=".75"/><path d="M0 40V34C22 30 44 36 70 32S92 33 100 36V40Z"/></svg>
      <div class="hzc-pics">${(dec[side] || []).map((p, i) => { const sp = (SPOT[side] || [])[i]; return sp ? `<img src="${esc(p)}" alt="" loading="lazy" draggable="false" style="--w:${sp[0]}%;--x:${sp[1]}%;--y:${sp[2]}%;--r:${sp[3]}deg">` : ''; }).join('')}</div></div>`;
    cards.push(`<section class="hzc-plate hzc-plate-front">${decos('l')}${decos('r')}${coverFront(book)}</section>`);
    if (fr.seal) cards.push(card('hzr-fm-seal', `<p class="hz hzr-kai" lang="zh-Hans">${fr.seal.map(esc).join('<br>')}</p>`));
    cards.push(card('hzr-fm-title', `<h1 class="hz" lang="zh-Hans">汉字与阅读<small>（上）</small></h1><p class="hz hzr-kai" lang="zh-Hans">喻　江　编著</p>
      <p class="hzr-tr-th">${esc(book.titleTh)}</p><p class="hz" lang="zh-Hans">暨南大学出版社</p>`));
    if (cp.cip) cards.push(card('hzr-fm-copy', `<p class="hz hzr-kai hzr-cip" lang="zh-Hans">${cp.cip.map(esc).join('<br>')}</p>
      <p class="hz hzr-cp-t" lang="zh-Hans"><b>${esc(cp.title)}</b><br><span>${esc(cp.py)}</span><br>编著者：${esc(cp.author)}</p>
      <dl class="hz hzr-cp-rows" lang="zh-Hans">${cp.rows.map(r => `<dt>${esc(r[0])}：</dt><dd>${esc(r[1])}</dd>`).join('')}</dl>
      <p class="hz hzr-cp-note" lang="zh-Hans"><b>${esc(cp.note)}</b></p>`));
    (fr.preface || []).forEach((pg, i) => cards.push(card('hzr-fm-pref', `${i ? '' : `<h2 class="hzr-fm-h hz" lang="zh-Hans">编写说明</h2>`}
      <div class="hzr-pref hz hzr-kai" lang="zh-Hans">${pg.paras.map(t => `<p>${esc(t)}</p>`).join('')}${pg.sign ? `<p class="hzr-sign">${pg.sign.map(esc).join('<br>')}</p>` : ''}</div>`, pg.page)));
    const rows = fr.tocRows || {};
    const lessonBlock = n => {
      const t = rows[n]; if (!t) return '';
      const ready = book.lessons[n] && (book.toc.find(x => x.n === n) || {}).ready;
      const pr = Store.d.course && Store.d.course.prog && Store.d.course.prog[`${KEY}:L${n}`];
      const done = pr ? Object.values(pr.u || {}).filter(Boolean).length : 0;
      const labels = ['汉字知识', '精读课文', '快速阅读', ''];
      return `<div class="hzr-tocl${ready ? ' ready' : ''}"><h3 class="hz" lang="zh-Hans">${ready ? `<button type="button" class="hzr-tocgo" data-hz-go="${n}">第${CN[n]}课 <small>เปิดอ่าน${done ? ` ✓${done}` : ''}</small></button>` : `<button type="button" class="hzr-tocgo soon" data-hz-go="${n}">第${CN[n]}课 <small>ยังไม่ได้ทำ</small></button>`}</h3>
        ${t.map((r, i) => `<p class="hz hzr-kai" lang="zh-Hans"><span>${labels[i]}${labels[i] ? '：' : '　　　'}${esc(r[0])}</span><i>/${esc(r[1])}</i></p>`).join('')}</div>`;
    };
    (fr.toc || []).forEach((pg, i) => cards.push((c => i ? c : c.replace('<article ', '<article id="hzr-toc" data-hz-pg="目" '))(card('hzr-fm-toc', `${i ? '' : `<h2 class="hzr-fm-h hz" lang="zh-Hans">目　录</h2><p class="hz hzr-kai hzr-toc-pre" lang="zh-Hans"><span>编写说明</span><i>/001</i></p>`}
      ${pg.lessons.map(lessonBlock).join('')}${(pg.tail || []).map(r => `<p class="hz hzr-kai hzr-toc-tail" lang="zh-Hans"><span>${esc(r[0])}</span><i>/${esc(r[1])}</i></p>`).join('')}`))));
    return cards.join('');
  }
  const renderBack = book => `<section class="hzc-plate">${coverBack(book)}</section>`;

  /* the covers are drawn, not pasted: CSS shapes + text, so they stay sharp at any size and follow light/dark */
  /*HZC-ART*/
  const HZC_ART = {"hill0": "M709 1012.5 692.5 1007.5 661 1015.5 609 1013 594.5 1018.5 589 1031.5 597 1041 615 1043 661.5 1023 695.5 1021ZM46 971 45.5 1117.5 49 1127 60 1134 155.5 1133 186 1111 258.5 1090.5 321 1065 334 1053 332 1043.5 321.5 1036.5 152.5 995.5 67.5 959 52.5 960.5ZM833.5 863.5 823.5 866.5 819.5 872 822.5 906 817.5 919.5 778.5 956 732.5 1006 730.5 1012.5 788 1049.5 824 1079.5 841 1084 849.5 1078 854 1065.5 854.5 943 849.5 908.5 850 875 844.5 866.5ZM381.5 972 390.5 985.5 405 991.5 465.5 977 474 963.5 477 923.5 483.5 914.5 491.5 911 526.5 910.5 561 927 578 926 588.5 918 594 907.5 594 873.5 586.5 865.5 572 862.5 393.5 864.5 384 872.5 380 885Z", "hill1": "M46.5 981 45 1111 48 1125.5 56.5 1133 121.5 1133 129.5 1127.5 144 1103 158 1093.5 233.5 1083 272 1066 286.5 1053 281 1041 265 1033 141 1000.5 72 971 55.5 970.5ZM829.5 938 811 946 787.5 965.5 771.5 989 769 1003 773.5 1017.5 789 1035 819.5 1057.5 838 1062.5 849 1056 853.5 1045.5 854.5 963.5 849 944.5 841.5 939ZM390 963 397.5 974.5 411 978.5 458.5 962.5 466.5 950.5 472.5 915 485.5 905 531 904.5 558.5 919.5 575.5 919.5 589.5 903 589 874 582 866 567 862.5 419 862.5 400.5 866.5 390.5 876 385.5 891Z", "hill2": "M47 1123.5 53 1131 62.5 1134.5 95 1133 104.5 1125 116.5 1095 139.5 1075.5 163 1068 202.5 1073 222 1070 237.5 1060 239.5 1046.5 226.5 1037 139.5 1010.5 74 980.5 55.5 979.5 49 985 45 1000.5ZM832.5 950.5 816 956.5 798.5 970.5 788 986 785.5 1000.5 789.5 1014 801.5 1029 823 1043.5 836.5 1045.5 844.5 1042 852.5 1029.5 854.5 976 849 957ZM584 875.5 577 866.5 561 862.5 492.5 862.5 463.5 869 417.5 865.5 404 872 394.5 884.5 392 907 395.5 930.5 409.5 949 422.5 954 440.5 953 457 941.5 466 908.5 474.5 898.5 510 900 534.5 896.5 559.5 912 571 913 583.5 901.5Z", "ghost": "M760 938 772.5 938.5 774.5 935.5 781 935 782 933.5 779.5 932 768.5 932 760.5 936.5ZM721.5 934 720.5 931 718.5 931 715.5 933.5 708.5 935.5 719 937.5ZM732 931.5 733 934.5 740 933 735.5 930.5ZM705 935 703 933 699 933 692.5 930.5 681.5 931.5 679 934 673.5 933.5 670.5 938 676 938.5 685 933.5 693 938.5 696.5 938 698.5 935.5 704.5 937ZM617.5 930 618.5 934 617.5 937 619.5 938.5 623.5 936 626.5 936 630.5 938.5 636.5 938 637.5 936.5 636.5 930 635 930 633 933 628.5 933 626 934.5 621 934 619.5 928ZM651.5 930.5 653.5 938.5 657 938 659.5 934.5 668 933 666.5 931 660.5 931.5 656 927ZM236.5 883 235.5 882 230 882.5 228 884.5 228 888.5 230.5 889.5 236 887.5ZM196.5 872.5 189.5 874 187 878 187 881.5 189.5 884 187 886.5 187.5 890.5 185.5 893 185.5 900 187.5 904 189.5 904 195 897 195 894.5 192 892.5 193 885 197 879.5 196 876 197.5 873.5ZM772 866 770 868 770.5 871 773 870ZM230 850.5 230.5 862 232.5 863 233.5 861 231.5 857 231.5 851.5ZM511.5 846.5 502.5 846.5 490.5 851.5 483 858.5 479.5 868.5 478.5 877 480 880.5 498 898.5 501.5 900 514.5 897.5 520.5 894.5 525.5 888 529 876 526.5 863.5 516 852.5 516 848.5ZM494.5 875.5 497.5 877 497 880 494.5 879.5ZM498 853 508 853.5 509.5 857 514.5 862 514.5 871.5 510 874 509.5 878.5 508 880 505.5 879 505.5 874 501 871 497 872.5 495.5 871.5 495.5 863.5 493.5 862.5 493 860 495.5 859 496 855ZM748 846 745.5 845.5 740 848.5 738.5 851 740.5 852.5 745.5 851.5ZM737 841 729.5 845.5 730.5 846.5 734.5 845.5ZM190.5 817 191.5 840.5 188.5 849.5 190.5 852.5 193 852.5 197 847 198 843 202.5 839 203 836.5 198 839.5 195.5 838.5 196 820.5 193 817.5ZM226 783.5 228.5 786.5 236.5 784 236 782.5 231 780ZM200 777.5 199.5 780 202 786.5 202 781ZM172.5 777.5 167.5 782 167 789.5 171.5 793.5 177.5 793.5 181.5 790.5 183 785 181.5 783 180 788 175.5 791.5 171.5 790.5 169.5 788.5 171 781 177 780 180.5 781.5 179 778.5ZM666.5 777.5 667.5 779 677 778 676.5 776.5ZM646 776 646.5 777.5 652 779.5 655.5 779 658.5 776.5 658.5 775.5 653 779 651 776.5ZM682.5 775 680 776 679.5 779 683 777.5ZM188 774 187 775 188 783 187 800.5 182.5 806 177.5 808 177.5 810 182 809 188.5 804.5 187 800 190 794 190 781ZM656.5 767.5 652.5 773 652.5 775 657.5 771ZM179.5 765.5 181.5 768 186 768.5 183.5 766ZM650.5 743 647.5 743 646 747 650 747.5ZM234.5 736.5 235 742.5 237 744 236 737.5ZM238 728.5 243.5 730 241.5 726.5ZM660 724.5 657.5 722.5 653.5 725.5 656 726.5ZM214.5 699 209.5 701.5 210.5 704 214 701.5ZM599 695.5 595.5 696.5 594.5 698.5 598.5 699ZM157.5 694 156.5 695 157.5 710.5 156.5 742 158.5 743.5 160 734.5 167 729 170 724 171 709 167.5 704 161 702.5 159.5 696ZM165 718 167.5 720 167 724 162 728 160.5 726.5 161 720ZM161 707 164.5 706.5 167.5 708.5 168.5 712.5 166.5 715 162 715.5 160.5 714ZM187.5 693 186.5 700.5 185 702 178.5 702.5 176.5 704 176.5 722.5 180 729 186.5 731 189.5 741 190 720.5 188.5 705 190 695.5 189.5 693.5ZM181 717.5 186.5 719.5 187 725.5 186 726.5 180.5 724.5 179 720ZM181 704.5 184.5 704.5 187 707 186.5 714 182.5 715 178.5 714 179 706.5ZM270.5 692 268.5 691 266.5 694 269.5 694.5ZM222.5 688.5 216.5 696.5 224.5 693ZM229.5 687 227.5 692 232 695.5 236 695 240 697 244 697 242.5 694 235.5 692 231 688.5 230.5 686.5ZM674 682 672 688.5 675.5 692 676 690.5 674 688.5 675.5 682.5ZM681 680.5 681 683 686 686 684.5 682ZM651.5 673.5 647.5 677.5 647 682.5 653 689.5 653.5 680.5 661 676ZM612.5 672 602.5 675 606.5 681.5 607.5 681 606.5 676.5 612.5 674.5 613.5 673ZM214 655.5 211.5 654.5 207 656.5 205.5 658.5 206 661.5 208.5 662.5 214.5 658.5ZM211.5 642 204 640 200 642 194 641 193.5 647 195 648 199 644.5 209 643.5ZM660 633.5 671.5 643 671.5 649.5 665 656 669.5 654.5 672 657.5 677.5 655.5 687 659.5 689 658.5 688 656.5 679.5 654 674 649.5 675.5 642.5 674 638.5ZM614 606 611 607 612 610.5 611 619.5 607.5 629 608.5 633.5 611.5 631.5 614 622.5 614 614.5 616 609.5ZM608.5 606.5 607 605.5 596.5 608 606.5 608ZM690 605.5 674 604.5 661 607 658 610 657.5 617 659 622.5 664.5 628.5 668 628.5 673 634 675.5 631.5 680.5 629.5 684 625.5 668 628 662.5 623 661.5 619 664.5 616.5 670 617.5 673 621 677 618.5 680 618.5 674 613.5 674.5 609.5 677.5 606.5 683 606 686.5 607.5 689.5 612 688.5 615.5 685 619 687 623 689 622 694 612.5 692.5 607.5ZM672 608 673 613 671.5 615 663.5 616 661 614.5 660.5 612 663 608 669 606ZM198 590.5 195 591.5 196.5 595.5 198.5 593ZM204.5 589.5 202 591 203.5 595.5 206 592.5 209 592.5 212 595 213.5 599.5 211 601.5 204.5 600.5 203 605.5 213.5 608.5 216.5 614 214 616 205.5 617 192.5 615.5 191.5 620 193 622 196.5 619 199.5 618.5 201.5 620.5 202 627.5 203.5 629.5 204 622.5 206 618.5 213.5 617 220.5 618 221.5 636 219 639.5 213 641.5 217 644 216.5 647.5 214 651 215 652.5 225 638 222.5 633.5 222.5 631.5 226 628.5 223.5 624.5 223.5 621 226 619.5 230 622 232 621.5 227 619 223.5 614 214 607.5 215 604.5 225 599.5 224.5 596.5 217.5 592.5ZM214 600.5 216.5 596 219 596 221.5 598.5 218 601.5ZM266.5 560.5 265 562 265 573.5 267.5 575 268.5 568.5 268 561.5ZM238 559.5 236.5 562 237 573.5 240 575.5 242 573 242 564.5 240.5 560ZM291 554 289 557 289 562 293 573 296 564 294.5 556ZM673 545 670 572.5 671.5 576 681 584.5 680 580.5 673 572 677.5 550.5 677 547ZM383 543 381 546 382 551.5 387.5 554.5 389.5 558.5 392.5 560.5 393 558.5 386.5 543.5ZM584.5 542 567 546 569.5 548 578.5 547 580.5 548.5 577.5 564 578.5 569 580.5 568 586.5 550.5 589.5 547 589.5 545ZM295 522.5 290.5 519 275 518 270.5 520 264.5 520.5 253.5 519.5 242 521.5 239.5 524 241.5 531 241.5 540.5 243 542.5 245 542.5 247 539.5 247 526.5 248.5 525 260.5 526 262.5 528.5 263 536 264.5 538 266.5 538 268 526 274 523 286 524.5 288.5 529 288.5 536 292.5 537 294.5 534.5 295.5 529ZM615.5 514.5 614 517.5 616 519.5 634 519 641 522.5 643.5 526 644.5 533 642.5 535.5 627.5 529.5 620 529 612 530.5 611 533 612.5 534.5 625 533.5 636 536 638.5 538 639 541.5 634 545 626.5 546.5 608 546.5 606.5 549.5 609 551 621.5 551 637 547.5 640 549 642.5 586.5 644.5 598 646.5 599.5 648 596 643 543 647 536 647 523.5 642.5 518.5 634 515ZM423.5 509.5 414.5 514.5 414 518 417 518.5 422.5 513ZM341 507.5 339 507 336 510 330 511 325 508 324 509 324.5 514.5 336.5 513.5 338 515 335.5 518.5 331 519.5 325.5 518.5 325 521 331.5 522.5 339.5 521 341 516ZM450.5 503 443 500.5 432 502 431.5 503.5 434 507.5 432.5 516 449.5 514.5 451 512ZM448 505 448 510 446 512 438.5 512 436.5 510.5 436.5 507.5 439 505 443.5 504ZM425.5 494.5 425 497.5 427 503 428 499ZM426 490.5 437 489 449.5 490 450 488 443.5 486 435 486 428.5 487.5ZM537.5 482 538 483.5 546 483.5 548 486.5 541 497.5 534 503.5 534 505 536.5 506 542.5 502.5 544 504 543.5 512.5 544.5 513.5 547 513 549.5 510 560.5 510 563.5 513.5 566 513.5 567 512.5 567 494.5 552 493.5 550 492 552 485.5 554.5 483.5 566 484 569 483 569 481.5ZM548 497.5 561 496.5 563 499.5 562.5 506 550.5 507.5 548 504ZM509 486.5 496 481 492.5 485 478.5 486 476.5 489 478 491 492.5 491 496.5 495 508 489ZM396.5 486 382.5 480 379.5 484 364.5 485.5 363 488.5 365.5 491 378 489.5 382.5 494 384.5 494 394 489.5ZM336 479.5 313 479.5 311 481 309.5 489 310.5 520 311.5 509 325.5 493 331 483ZM325 482.5 326.5 484 325.5 487.5 314.5 501 313.5 496 315 484.5 317 482.5Z", "bronze": "M436.5 885.5 431.5 884.5 420.5 885.5 412.5 889 410 891.5 408.5 895.5 409 902.5 412 910 417.5 915.5 425 919.5 427 931 426 933.5 422.5 933.5 416.5 929.5 407 918.5 403.5 920 405 925.5 409 932 416 938 425.5 941.5 427 943.5 425 958.5 422 969 409.5 987.5 408.5 993 409.5 995 415.5 990.5 426 973 429.5 963 433.5 943 444.5 935 449.5 925 449 919 447 918.5 439.5 930.5 436.5 932.5 434.5 932.5 433.5 931 433 920 442 913 446 903.5 446 897.5 443.5 891ZM417.5 896 423.5 892 434.5 893 439 896.5 439.5 905 435.5 910 430.5 911 422 910.5 416.5 905 415.5 902ZM548.5 870.5 549 872 553.5 873 560 871.5 557.5 869.5 549.5 869.5ZM574.5 866 571.5 871 569 871 566 867.5 565 868 565 871.5 566.5 874 561 877.5 546.5 878 546.5 880 549.5 882 550.5 888 552.5 891 552.5 894 550.5 894.5 548.5 890.5 547 890.5 548 894.5 552.5 900 552.5 904 551 905 548.5 902 547.5 905 547.5 910.5 549 915 552 917.5 556 917.5 559 914.5 560.5 907.5 560 902.5 559 902 556 905 554.5 903.5 554.5 900.5 557.5 897.5 560 890 559 889.5 557 894.5 555 894 555 891.5 557.5 888 558.5 881.5 561 880 565 884 564.5 892 569 897.5 566 901 565.5 909 570.5 916 569.5 924.5 571 923 572.5 916.5 574.5 914.5 576.5 916 578 923 579.5 923.5 578.5 915 581 912.5 582.5 908 582 901 579.5 897 583 891 582 883.5 584 881 579 879 583 876.5 579 874 581.5 871 581.5 868 579.5 870.5 577 871 575.5 870ZM550 909 551 908 557 908 558 911.5 556 914 553.5 914.5 550.5 912.5ZM570 881 572 877.5 575.5 877.5 577.5 881 575.5 883 571 882.5ZM423.5 857.5 421.5 859.5 421 866.5 419.5 869.5 394 875.5 388.5 880.5 389 886 392.5 897 393.5 920 391 953.5 387 978.5 387 988 389 990 392 986 396.5 966.5 399 930.5 398 885 400.5 882 411.5 878 423.5 876 432 876 448 879.5 453.5 882 456 885.5 455 897 456 952 460 977.5 462.5 986.5 464.5 989 467 986.5 467.5 980.5 464 962.5 461 936 461.5 903.5 464.5 881.5 463 878 457 874 430 869 428.5 867.5 427.5 858.5ZM306.5 753 304 756 304 763 308 770.5 308 798.5 312.5 806.5 313 818.5 320 831.5 324 834.5 327.5 834.5 330 832 334 824 334 820 330.5 814 330 807 325.5 798 325.5 780 321.5 773 321.5 768 323.5 762.5 320.5 755.5 317 752.5ZM387.5 737.5 384.5 739 383 743 383.5 780.5 387.5 787 388 799 392 804.5 393.5 809.5 399 815 406 815.5 413.5 810 415.5 805.5 410 798.5 409 791 405 784 404.5 777 401 772 398 764 398 761 400.5 755 400.5 742 397.5 738ZM296.5 607 292 612 292 615 295 622.5 303 633 303.5 648.5 307.5 656 308 686 314.5 695 319 690.5 323.5 688.5 325.5 685 326.5 677.5 330 671 330 629.5 329 626.5 325 622 317 618.5 308 609.5 304 607ZM347 568 342 569.5 337.5 574 334.5 581.5 334.5 586.5 337 593 339 594.5 347.5 596 350 599 351 605.5 350 621 346 629.5 346 634.5 350.5 643.5 350.5 656 349.5 660 346 665 345 674 341.5 679 341 699.5 336.5 708 336.5 719 341 728.5 341 784.5 345.5 792.5 346.5 800 355 816.5 355 835 356 837.5 358.5 839.5 366 840.5 369 844 369.5 846.5 374.5 849 381 847 385.5 842 386.5 838.5 386.5 823.5 385.5 818.5 382 813.5 381.5 807 377 798 376.5 791.5 373 787 366 784 363.5 781 363 755.5 358.5 748 358.5 694.5 367 678 368 670.5 372 662.5 372 651 368.5 645.5 367.5 639 373 626 377 620 377 591 374.5 586.5 362 579.5 356.5 571.5 350.5 568ZM392 592 388.5 595 388.5 602 392.5 609 392.5 638 388 648 388 661.5 390.5 665 398 665 408.5 659.5 414.5 646.5 415 613 419.5 609 422.5 609.5 429 613.5 448 613.5 450.5 614.5 453.5 619 453.5 628 455 631.5 461.5 638.5 463.5 644.5 470.5 652 472 656.5 472 661.5 469 665.5 455 667 449 671 440 673 436 677 432.5 685 434.5 693.5 434.5 721 440 734 446.5 740 468 740.5 470.5 742.5 471.5 746 468.5 750.5 460 755 444.5 755.5 434.5 760.5 429 760.5 425.5 764.5 426 771 432.5 777.5 462.5 777.5 467 775 470 775 474.5 779.5 472 788.5 469 792.5 465.5 801 454 813 444.5 819 443.5 834 445 838 451.5 843 454.5 843.5 460 842 473.5 828.5 481.5 811.5 487 806.5 491.5 806 502.5 815.5 504.5 820 504.5 825.5 506.5 829 514 836.5 520 839 525 846.5 533 847.5 540.5 851.5 544 850.5 548.5 847 549.5 848 549 862 551 858.5 553 835 556.5 833.5 558 835 558 838.5 559.5 841 564.5 843 559 853 556.5 862.5 558.5 861 560 854.5 562.5 850 567 846.5 571.5 846.5 572.5 847.5 571.5 849 567.5 849.5 566 851 566.5 854 570.5 859.5 577.5 863.5 568.5 853 569.5 851.5 573.5 851 575 849 574.5 845.5 571 842.5 573 839.5 573.5 834 577 833 578.5 834.5 579 844.5 582 860 584 862.5 584.5 858.5 581.5 844 580.5 827.5 582.5 810.5 581.5 806.5 578 809 572.5 809 571 808 570.5 805 568.5 805 568 819.5 569 823.5 567.5 828.5 570 832.5 564.5 834 561.5 832.5 564 829 563 823 565 816.5 565 805.5 563.5 804.5 560.5 809.5 553.5 809.5 549.5 806 548.5 806.5 548 811 551 817.5 550.5 839 548.5 840 545.5 836 544 827 537.5 824 528.5 815.5 524.5 803 520 801 516 794.5 509 791 503.5 784.5 503 778.5 504 775.5 515.5 768.5 519.5 768 524.5 771.5 528.5 772.5 555 772 559.5 769.5 562.5 766 561.5 759 558 756 546.5 750.5 504 750.5 499 746.5 499 743.5 501.5 740.5 508.5 737 515 731 529 725 535 721 543 720 548.5 710.5 550 702 549.5 692.5 543 679.5 530.5 667.5 519.5 662 509.5 664 501.5 660.5 499 657 498.5 652.5 499.5 649.5 503.5 646 513.5 646 518.5 643 525 643 531.5 632.5 532.5 624 536.5 616 541.5 610 544 608.5 548.5 608.5 554.5 611.5 557.5 611 559 608.5 559.5 601.5 559 593 554.5 587.5 550.5 586 545 586 541 588.5 538.5 588 536 583.5 536.5 578.5 535 569 524 563 515 562.5 511.5 563.5 510 566 509.5 585 508 588.5 497 595 489 595.5 477 589 471.5 578.5 469 567.5 464 563.5 458 563 454.5 564.5 449 575 448.5 587 445.5 590.5 436 592.5 430.5 596 424 596.5 417.5 599 411.5 596.5 403.5 595.5 398.5 592.5ZM561 838.5 563 836 569 836 571 838 569 840 562.5 840ZM570 826.5 572.5 824 577 824 578.5 825.5 578.5 830 577.5 831 573 830 570.5 828.5ZM552.5 830 553 825.5 554.5 824 558.5 824 561.5 827 560 829.5 554.5 832ZM552.5 814 554.5 812 561 812 562.5 813.5 561 815.5 553.5 815.5ZM464.5 684.5 468.5 684.5 471 686.5 476 696.5 476 700.5 472 708.5 469 712 466.5 713 463.5 712.5 457.5 707 456.5 702 457 692ZM510 679 513.5 681 516.5 685 516.5 697.5 505.5 709 502 710.5 498.5 706 498.5 684 503.5 679ZM475.5 612.5 478.5 609 496.5 608.5 501 612 502.5 617.5 497 627.5 480.5 628.5 478 627.5 475.5 624Z", "seal": "M515.5 847.5 504.5 846.5 493.5 850 483.5 858.5 480.5 866.5 479.5 872 480 879.5 498 897.5 500 897.5 503 899.5 515.5 896.5 520 894 524.5 889 526 881 528.5 876.5 527.5 866 524.5 861.5 520.5 858 520.5 856 516.5 854 515 852 516.5 850.5 518.5 850.5 525 853.5 529 857 530 857 530 856 525.5 851.5ZM492 857 497 860.5 498.5 859.5 498 857 499 856 504 857.5 505 858.5 501.5 860 503.5 861 506 861 509 857 510 858 510 868.5 507.5 872 510 874.5 509.5 883 511.5 888.5 510.5 890 509 888.5 507 881 503 879 503 878 505 877 503.5 875 506.5 874.5 504 872.5 505 870 507.5 868 505.5 866.5 505.5 865 507 864 506.5 863 503 868 503.5 870.5 502 872.5 500 869 498 869 495 866.5 495 868.5 498 869.5 499.5 871.5 498.5 873.5 495.5 875 498.5 874 499.5 876 498 877 500.5 879 496 881 494.5 889.5 493 891.5 492.5 891 494 883 493 874 495 871.5 492 868Z", "title": "M436 174.5 432 191.5 432.5 197.5 431 203 435.5 205.5 438.5 203.5 443.5 202.5 449.5 203 453.5 201.5 456 203 463 202.5 466.5 206.5 466 212 464 214.5 462 214.5 459 211.5 456 210.5 453 213.5 447 215.5 421 214 419.5 215 419.5 217 422 218.5 437 217.5 439 218.5 449 218 452.5 219.5 462.5 219.5 464 221 463.5 223 460 226.5 453 225.5 450.5 226.5 461 233.5 468 231.5 471.5 226 474 206.5 475.5 204.5 474 200.5 468.5 198.5 464 201 448 201 440.5 198 440 192.5 443 190 451 191 456 189.5 474 191 476.5 189.5 472 184.5 469 186.5 462.5 187.5 451.5 187 449 188 447 186.5 443.5 187 442 185 442 181 444 178.5 443.5 176ZM753 143.5 752.5 145 754.5 148.5 759 152.5 760 156 764.5 162.5 774 163.5 776 162 776 154 772.5 149 758 141.5ZM848 193 839.5 183.5 834.5 180.5 828.5 181 824 186.5 816.5 190 811.5 188.5 804 189 800.5 188 800 186 803.5 175.5 803 164 805 160 804 152 809.5 144.5 807 142 802 142 799 140 792 140.5 789 144 790 151 787 154 787 159.5 782 177.5 775 185.5 772.5 185.5 771 184 766.5 172.5 760 164.5 754.5 165.5 746.5 161.5 743 161.5 738 163.5 741 168.5 747.5 173.5 749.5 178.5 754 184 754 186.5 749.5 190 723 190 722.5 191.5 724.5 194.5 727.5 196.5 739 195.5 741 196.5 762.5 196 765 197 768.5 195.5 771.5 198 771.5 206 765.5 217.5 763 220 746.5 227 743 231 721 241 720.5 243 727.5 244 739 239 744.5 240 754.5 237 760 232.5 768.5 229 775 222.5 783 217 790.5 216 800 226 806.5 228 820.5 240.5 831 246 837.5 243 840 239 837.5 225.5 830 218.5 825.5 218.5 815.5 213.5 811.5 213 809 210.5 809 208 807 207.5 800.5 201.5 800 198.5 801 197 808 194.5 814.5 194.5 817 196 824.5 194.5 832 197 838.5 194 846.5 195ZM703 131 695.5 138.5 681.5 138 672.5 140 673 142 676.5 145 695.5 144 699 148.5 700 159 697 163 697 166 700 175 700 183.5 701.5 185.5 701.5 189.5 699 194 701 213.5 699.5 218 695.5 222 691 230 693 237 699.5 242.5 702 242 706 238.5 713 228.5 718.5 227 725.5 220.5 739.5 204.5 739.5 203 737.5 201.5 731.5 202.5 724.5 207 716.5 206 714.5 204.5 716 193 714.5 190.5 715 175 713.5 171.5 714.5 167 713.5 158.5 715 153.5 714.5 148.5 717.5 146 717.5 141 709.5 134 706.5 133.5ZM359.5 130.5 353.5 131 348.5 137 341.5 138 335.5 137 330 139 323 138.5 319 139.5 317 138 307.5 139 302.5 137.5 298 140 289 140 280.5 138 276 139 270 137.5 266.5 138 265.5 139 266 141.5 271 144.5 300 145 307 147 318 146 323.5 151.5 321 156 316.5 155 314.5 156 315.5 168.5 311 177 300.5 177.5 296.5 176.5 295 178 284.5 178 280.5 176 276.5 178 267 179 246 176.5 244 180.5 250.5 184 265 184 268 182.5 273.5 184 279 182.5 289.5 183 299 185.5 306.5 183 311 184 317 190.5 315.5 195.5 317 204.5 314.5 209 315.5 218 314 220 314 223.5 312 225.5 307 226.5 302 225 298.5 226 292 225 290.5 226 290.5 228 299 232 303 232 306.5 237.5 307.5 241.5 311 244.5 321.5 243 331 235.5 331 230.5 333.5 227 334 222.5 332 207 335.5 202 336 190.5 339.5 182.5 348 182 353 184 361.5 182.5 374 184 379 182 385 183.5 388.5 182.5 396 183.5 399 181.5 405.5 181.5 408 178.5 405 173.5 401.5 171.5 399.5 168.5 395.5 166 393 166.5 391.5 165.5 387.5 166 384 173 377 176 374.5 175 368.5 177 359.5 176 356.5 178 348 176 344.5 176 342 177.5 338 177 335.5 172.5 335.5 168 339 163 344 161.5 357.5 150 361 150.5 371.5 147.5 371 141.5 366 134ZM53 122.5 53 127 61 135.5 60.5 139 64.5 145 65.5 149.5 70 154.5 74 156 80.5 147.5 80.5 142 79 138.5 72.5 131 65 128.5 60.5 124ZM603 111.5 597.5 108 589.5 106 586.5 113 586.5 119 583.5 122.5 578 133.5 575 136 565.5 137.5 564.5 135.5 568 132.5 569 130 567.5 118.5 558.5 111.5 554 109.5 548.5 109 547.5 110 552 117 552 121.5 555.5 130.5 558 133.5 561 134 562 135.5 557.5 137.5 554 137.5 544 133 538 132.5 537.5 136.5 539 141.5 537.5 146.5 538.5 152 536.5 157 538 161.5 537.5 169 539 171.5 538.5 176.5 541 181.5 544 181.5 551.5 176.5 555 180 555.5 183 550.5 190 551 194.5 547 200.5 541.5 204 539.5 208 535 212.5 528.5 215 521 220.5 517.5 216 517.5 197 518.5 195 517.5 188 520.5 177 518.5 170.5 519 165 517.5 160.5 519 157 518.5 149 520.5 144.5 521 133 519.5 126.5 523 118 515.5 113 512.5 113 508 109.5 503.5 110.5 503.5 121.5 505 127.5 503.5 144.5 504 152 502.5 158 505 162 503.5 184 505 193 503.5 198 504.5 207.5 502 211.5 503.5 216 502 227.5 505 239 507 240.5 510.5 240.5 519 234.5 517.5 226 520 223.5 526 224 541 217.5 547 211.5 552.5 209 558 201 565.5 186 565.5 181.5 570.5 178.5 573 180 574.5 191 577 195.5 575.5 198.5 575.5 202 577 204 577 210.5 582.5 214.5 588 214 590 216 596 216.5 601.5 214.5 613.5 215.5 623 207.5 622.5 193 618 185 615 186 614 194.5 609 204.5 602.5 207 595 207 588.5 203 587.5 194 589.5 186 593 183 597.5 176 606 174.5 610.5 170 611 164 608 151.5 609.5 149.5 609 145.5 612.5 140.5 612 137.5 602 131 595 138 587.5 138.5 585 137 588 130 592.5 124 596.5 121 597 119 604.5 115.5 605 114ZM598 142.5 597.5 145 593 149.5 587 152 586.5 156.5 584.5 159 575 161 568 166 562 166 552 157 552 152 553.5 149 553 143.5 554 142.5 560 143 565.5 141.5 577.5 143.5 582.5 142.5 588.5 143.5 596.5 141ZM201.5 104.5 198 103 196 99.5 188 96.5 176 103 172.5 102 166 104 159 102.5 153 104 143.5 103 139.5 105 136.5 105 133.5 103 128.5 103 127.5 102 128.5 97.5 127.5 97.5 125 102.5 118 104.5 114 103.5 110 104.5 110 106 113 108 125.5 108.5 127.5 110.5 129 115.5 129 128 133.5 145.5 134 156.5 137 162 138.5 169 141.5 172 142.5 180.5 145 185 145 188 143 193.5 128 209.5 116 217.5 108.5 225 99.5 224.5 96 221 92.5 220 91.5 211 88.5 205.5 88.5 199 87.5 197.5 89.5 183.5 97.5 170.5 99.5 157 103 150 109 144.5 113 135.5 113 131 119.5 120 119.5 118 116.5 116.5 113 119 112.5 123 108.5 131 104.5 135.5 98.5 148 94 153.5 89.5 162.5 88.5 168 81.5 181 77 184 72.5 185 65.5 184.5 62.5 182.5 60 184 61.5 187 71.5 192.5 74.5 208.5 70.5 217.5 70 228 75 234.5 81.5 235 85 234 88.5 239 101.5 235 106.5 230.5 111 230.5 117 225.5 125 223 140.5 210 146 207.5 155 198.5 159 200.5 161 209 162.5 210 167 209 168.5 210.5 169 214 173.5 218 176 222.5 184 224.5 193 230 198.5 231 205 230 211 225 220.5 221 226 216 226.5 214 223.5 211 213 209 206 206 201 206.5 197.5 204 192.5 204 185 201 175 193 170 186.5 170 181.5 174.5 175.5 181 161.5 180.5 154.5 181.5 150 183.5 147.5 186 148.5 189.5 143.5 194 132.5 195.5 124 198 121.5 202.5 112.5 203.5 106.5ZM138 110 146 111 150 109 160.5 109.5 166 108.5 174 110 178 113.5 178 119 175 125.5 175.5 133 173.5 136.5 174 142 169.5 154 165 159.5 163.5 167 161 169 158.5 168.5 150.5 162 142.5 141.5 142 136 137.5 132 137 125 134 118 135 113.5ZM75 91 74.5 93.5 82 103 82.5 107 89.5 120.5 92.5 123 98.5 120.5 101 114 99 103.5 91.5 97.5 85.5 96.5 79 91.5ZM695 87 695.5 92.5 700 99 700.5 103 704 108.5 704.5 111.5 709.5 116 717 114.5 719 112.5 719 107 716 99 703.5 89ZM566 93 562.5 96 567 98.5 583.5 98.5 586.5 100 590 99.5 594.5 102 605.5 99 613 99 615.5 101.5 620 103 631.5 112.5 632 127.5 630 134 630.5 142 632.5 148 629.5 155 628 164 629 172 632.5 178.5 632.5 184 630.5 188.5 629.5 198 630.5 204.5 622 220.5 616.5 221 604 219.5 601.5 221.5 617 230.5 618 235.5 623 239 626.5 243.5 630 243.5 635.5 239 642.5 235.5 643.5 231 645 229.5 645 222.5 647 216.5 645.5 193.5 647 191.5 646.5 185 648 181 648 164.5 644.5 159 647 155 647.5 138.5 645.5 135 645.5 129.5 644.5 128.5 644.5 124 646.5 121 644.5 111.5 648.5 103.5 651 93 649 88.5 645.5 89 640.5 84.5 637 84.5 631 87.5 625 93.5 617 92.5 601.5 94.5 591 93.5 582 94.5 579.5 92.5 575 94ZM241.5 133 246.5 138.5 259 136.5 263.5 131 265 125.5 267.5 123 278.5 118.5 281.5 112.5 290 114 295 113 305 114 308 112.5 311.5 115 325.5 113.5 332 115.5 346.5 116 351 113 356.5 113 361 118 366 119.5 369 122 370 125.5 368.5 130.5 370 131.5 379 125 384 124.5 388 121 394.5 118.5 401 119 404.5 116 402.5 111 395.5 104.5 386.5 99 380 102 377 106.5 356.5 107.5 350.5 105.5 337.5 106 335.5 104 336.5 100.5 336 92.5 332 87.5 309 82.5 306.5 84.5 311 90.5 312 101.5 310.5 106.5 304 106 299.5 108 289.5 108 287 106.5 267 106 265.5 105 265 99.5 261.5 97.5 257 105.5 256 110 252 113 251 117.5 243 125ZM517 81 516.5 82.5 518.5 84.5 519 89.5 523.5 93.5 527.5 101 528.5 108 532.5 111.5 536.5 112 544 102.5 541.5 91.5 530 85 525.5 84.5 519.5 80.5ZM727.5 132.5 731.5 137.5 766 140 770.5 137.5 777 138.5 781.5 136.5 793.5 136.5 801 138 818.5 136.5 820 138.5 820 144 818 148 818.5 152.5 821.5 152 825 148 829.5 146 832.5 141.5 841 138.5 848 134 844 128 839.5 127.5 833.5 123.5 829 124 823.5 130 821 129.5 816.5 131.5 801 129.5 792.5 131 789.5 129.5 787 122 788 112.5 789.5 110.5 796 110.5 800.5 108 807 110 812 108.5 817 110 829 109.5 831 108.5 831 106 826 100 819 94.5 814.5 96.5 811 101.5 806 103.5 800.5 103.5 796 101.5 790 103.5 788 94.5 792.5 86.5 792 82.5 789.5 79.5 785.5 78 782 78.5 776 75.5 771.5 79 772 90.5 771 94.5 773 99.5 771.5 102 752.5 102.5 750 103.5 739 102 736.5 104.5 736.5 106 742.5 110.5 748.5 109.5 765.5 110.5 767 112 758.5 126.5 758.5 130 757 131.5 750 132.5 740 132.5 737.5 131Z"};
  /*/HZC-ART*/
  /* the front cover: shapes traced from the printed cover into vector paths, coloured by CSS (light/dark) */
  const coverFront = book => `<article class="hzr-page hzr-fm hzr-fm-cover hzc hzc-front" id="hzr-front" data-hz-pg="封" role="img" aria-label="ปกหน้า ${esc(book.titleZh)}">
    <svg class="hzc-defs" width="0" height="0" aria-hidden="true"><filter id="hzc-rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9"/></filter></svg>
    <div class="hzc-panel" aria-hidden="true"></div>
    <svg class="hzc-art" viewBox="0 0 900 1270" preserveAspectRatio="none" aria-hidden="true">
      <path class="hzc-h" d="${HZC_ART.hill0}" opacity=".5"/><path class="hzc-h" d="${HZC_ART.hill1}" opacity=".6"/><path class="hzc-h" d="${HZC_ART.hill2}" opacity=".7"/>
      <path class="hzc-g" fill-rule="evenodd" d="${HZC_ART.ghost}"/>
      <path class="hzc-b" fill-rule="evenodd" d="${HZC_ART.bronze}"/>
      <path class="hzc-r" fill-rule="evenodd" d="${HZC_ART.seal}"/>
      <path class="hzc-t" fill-rule="evenodd" d="${HZC_ART.title}"/>
    </svg>
    <div class="hzc-author hz" lang="zh-Hans">喻<b></b>江<em>◎</em>编著</div>
    <div class="hzc-vol hz" lang="zh-Hans"><span>上</span><svg viewBox="0 0 40 20" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width=".9" opacity=".85"><path d="M40 0 Q24 2 20 10 Q24 18 40 20"/><path d="M40 3 Q28 4 25 10 Q28 16 40 17"/><path d="M40 6.5 Q32 7 30 10 Q32 13 40 13.5"/></g></svg></div>
    <div class="hzc-press hz" lang="zh-Hans"><span class="hzc-crest"></span><b>暨南大学出版社</b><small>JINAN UNIVERSITY PRESS</small></div>
  </article>`;
  const coverBack = book => `<article class="hzr-page hzr-fm hzr-fm-cover hzc hzc-back" id="hzr-backcover" data-hz-pg="底" role="img" aria-label="ปกหลัง ${esc(book.titleZh)}">
    <div class="hzc-ring" aria-hidden="true">${['石', '山', '日', '月', '水', '果', '門', '雨', '魚', '田', '云', '木', '心', '人'].map((c, i) => `<span style="--a:${i * 360 / 14}deg">${c}</span>`).join('')}</div>
    <div class="hzc-btitle hz" lang="zh-Hans">汉字与阅读<small>（上）</small></div>
    <div class="hzc-qr" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="hzc-isli" aria-hidden="true"><b>ISLI</b></div>
    <div class="hzc-bar" aria-hidden="true"><small>ISBN 978-7-5668-4218-3</small><i></i></div>
  </article>`;

  const renderMissing = () => `<div class="hzr"><article class="hzr-page hzr-missing">
    <p>ยังไม่ได้นำเข้าแพ็กหนังสือ ${zh('汉字与阅读')} ลงในเครื่องนี้<br>นำเข้าไฟล์ <code>.limupack</code> ได้ในหน้าตั้งค่า</p>
    <button type="button" class="hzr-btn main" data-hz-settings>ไปตั้งค่า</button></article></div>`;

  /* ---------- drawing pads: strokes are stored as fractions of the pad, so they survive resize, rotation and theme ---------- */
  let resizer = null;
  function paint(cv) {
    const r = cv.getBoundingClientRect(), k = window.devicePixelRatio || 1;
    if (!r.width) return;
    cv.width = r.width * k; cv.height = r.height * k;
    const ctx = cv.getContext('2d');
    ctx.lineWidth = 4 * k; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = getComputedStyle(cv).color;
    cv._strokes.forEach(s => {
      ctx.beginPath();
      ctx.moveTo(s[0] * cv.width, s[1] * cv.height);
      for (let i = 0; i < s.length; i += 2) ctx.lineTo(s[i] * cv.width + .1, s[i + 1] * cv.height);
      ctx.stroke();
    });
  }
  function wirePads(root) {
    if (resizer) resizer.disconnect();
    resizer = new ResizeObserver(entries => entries.forEach(e => paint(e.target)));
    const saved = drawings();
    $$('[data-hz-pad]', root).forEach(cv => {
      const id = cv.dataset.hzPad, lno = +cv.closest('[data-hz-lesson]').dataset.hzLesson;
      let line = null, who = null;
      cv._strokes = saved[`L${lno}:${id}`] || [];
      const at = e => { const r = cv.getBoundingClientRect(); return [+((e.clientX - r.left) / r.width).toFixed(4), +((e.clientY - r.top) / r.height).toFixed(4)]; };
      cv.onpointerdown = e => {
        if (line || e.button > 0) return;   // already drawing with another finger / pen
        e.preventDefault(); who = e.pointerId; line = at(e); cv._strokes.push(line);
        try { cv.setPointerCapture(e.pointerId); } catch (x) { } paint(cv);
      };
      cv.onpointermove = e => {
        if (!line || e.pointerId !== who) return;
        const ps = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        (ps.length ? ps : [e]).forEach(p => line.push(...at(p)));
        paint(cv);
      };
      cv.onpointerup = cv.onpointercancel = e => { if (!line || e.pointerId !== who) return; curLesson = lno; keepDrawing(id, cv._strokes); line = null; who = null; };
      cv._reset = () => { curLesson = lno; cv._strokes = []; keepDrawing(id, []); paint(cv); };
      resizer.observe(cv);
    });
  }
  new MutationObserver(() => $$('[data-hz-pad]', $('#bkBody')).forEach(paint)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* a word counts only when the word library knows it, so random strings of the right length don't */
  function countWords(box) {
    const len = +box.dataset.len, book = data(), m = kit.matcher(book, {});
    const typed = new Set((box.value.match(/[\u4e00-\u9fff]+/g) || []));
    const good = [...typed].filter(w => w.length === len && m.lookup(w));
    const bad = [...typed].filter(w => w.length !== len || !m.lookup(w));
    const out = box.parentElement.querySelector(`[data-hz-count="${box.dataset.hzWords}"]`);
    if (out) out.textContent = `${good.length} / ${box.dataset.target} คำ${bad.length ? ` · ไม่นับ: ${bad.join('、')}` : ''}`;
  }

  /* ---------- answers: apply to the page (also used to restore them) ---------- */
  function applyMcq(box, chosen) {
    const ans = +box.dataset.mcqAns;
    $$('.hzr-mcq-opt', box).forEach((b, i) => { b.classList.remove('ok', 'bad'); if (i === ans) b.classList.add('ok'); else if (i === chosen) b.classList.add('bad'); });
    $('.hzr-mcq-why', box).hidden = false;
    $('[data-hz-ansbox]', box).textContent = LETTERS[chosen];
    return chosen === ans;
  }
  function applyPick(item, pick) {
    const right = item.dataset.hzChoose.split('|').includes(pick);
    item.querySelector('[data-hz-slot]').textContent = pick;
    item.classList.toggle('ok', right); item.classList.toggle('bad', !right);
    item.querySelector('.hzr-cl-exp').hidden = false;
    return right;
  }
  function mark(items, isRight) {
    let ok = 0;
    items.forEach(item => {
      const right = isRight(item);
      item.classList.toggle('ok', right); item.classList.toggle('bad', !right);
      const exp = item.querySelector('.hzr-cl-exp'); if (exp) exp.hidden = false;
      if (right) ok++;
    });
    return { ok, all: ok === items.length, text: `ได้ ${ok} / ${items.length}` };
  }
  const CHECKS = {
    fill: g => mark($$('[data-hz-fill]', g), item => $$('.hzr-blank', item).map(i => {
      const right = i.dataset.ans.split('|').includes(i.value.trim());
      i.classList.toggle('hzr-ok', right); i.classList.toggle('hzr-bad', !right);
      return right;
    }).every(Boolean)),
    cloze: g => mark($$('.hzr-cloze-item', g), item => item.querySelector('.hzr-cloze-in').value.trim() === item.dataset.clAns)
  };
  const groupOf = name => name === 'cloze' ? $('[data-hz-clozegroup]', lroot()) : $$('[data-hz-fillgroup]', lroot()).find(g => g.dataset.hzFillgroup === name);
  function runCheck(name) {
    const g = groupOf(name);
    if (!g) return { all: false, text: '' };
    const res = CHECKS[name === 'cloze' ? 'cloze' : 'fill'](g);
    g.querySelector('[data-hz-score]').textContent = res.text;
    return res;
  }
  function resetGroup(name) {
    const g = groupOf(name), pr = prog(), s = stateOf(pr), all = fields();
    if (!g) return;
    $$('.hzr-blank-in', g).forEach(el => { el.value = ''; el.classList.remove('hzr-ok', 'hzr-bad'); delete s.v[all.indexOf(el)]; });
    $$('.hzr-cloze-item', g).forEach(item => { item.classList.remove('ok', 'bad'); const exp = item.querySelector('.hzr-cl-exp'); if (exp) exp.hidden = true; });
    g.querySelector('[data-hz-score]').textContent = '';
    delete s.k[name]; touch(pr); sfx('tap');
  }
  function restore(body, pr) {
    if (!pr.st) return;
    const s = stateOf(pr), all = fields(), quiz = $$('.hzr-mcq-q', body), picks = $$('[data-hz-choose]', body);
    Object.entries(s.v).forEach(([i, v]) => { if (all[i]) all[i].value = v; });
    Object.entries(s.m).forEach(([i, v]) => { if (quiz[i]) applyMcq(quiz[i], v); });
    Object.entries(s.c).forEach(([i, v]) => { if (picks[i]) applyPick(picks[i], v); });
    Object.keys(s.k).forEach(name => runCheck(name));
    $$('[data-hz-tx]', body).forEach(t => { t.value = (pr.tx || {})[t.dataset.hzTx] || t.value; });
  }

  /* jumps and the sticky timer must clear the toolbar, whatever its height is */
  let barWatch = null;
  function fitBar() {
    const root = $('#hzrLesson'), bar = root && $('.hzr-bar', root);
    if (barWatch) barWatch.disconnect();
    if (!bar) return;
    barWatch = new ResizeObserver(() => root.style.setProperty('--hzr-top', `${(parseFloat(getComputedStyle(bar).top) || 8) + bar.offsetHeight + 8}px`));
    barWatch.observe(bar);
  }

  /* ---------- carry and drop ---------- */
  const TARGET = '.hzr-blank-in, [data-hz-slot], .hzr-lines';
  let picked = null, drag = null, justDragged = false;

  function setPicked(word) {
    picked = word;
    const root = $('#hzrLesson');
    if (!root) return;
    root.classList.toggle('picking', !!word);
    $$('[data-hz-chip]', root).forEach(c => c.classList.toggle('on', c.dataset.hzChip === word));
    // while carrying a word, a tap on a field drops it: no keyboard should come up
    $$('input.hzr-blank-in, textarea.hzr-lines', root).forEach(f => { f.readOnly = !!word; });
  }

  function place(target, word) {
    if (target.matches('[data-hz-slot]')) {
      setCur(target);
      const item = target.closest('[data-hz-choose]'), pr = prog();
      stateOf(pr).c[$$('[data-hz-choose]', lroot()).indexOf(item)] = word; touch(pr);
      sfx(applyPick(item, word) ? 'correct' : 'wrong');
      return;
    }
    setCur(target);
    if (target.matches('.hzr-lines')) target.value += (target.value && !/[\s、]$/.test(target.value) ? '、' : '') + word;
    else if (target.matches('.hzr-long-in')) target.value += word;
    else target.value = word;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    sfx('pop');
  }

  const under = e => { const n = document.elementFromPoint(e.clientX, e.clientY); return n && n.closest(TARGET); };
  function endDrag() {
    if (!drag) return;
    if (drag.ghost) drag.ghost.remove();
    if (drag.over) drag.over.classList.remove('hzr-over');
    drag = null;
  }
  $('#bkBody').addEventListener('pointerdown', e => {
    const c = onBook() && e.target.closest('[data-hz-chip]');
    if (!c || e.button || (drag && drag.id !== e.pointerId)) return;
    endDrag();
    justDragged = false;
    drag = { el: c, x: e.clientX, y: e.clientY, word: c.dataset.hzChip, id: e.pointerId };
    try { c.setPointerCapture(e.pointerId); } catch (err) { }
  });
  $('#bkBody').addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      setPicked(null);
      drag.ghost = document.createElement('div');
      drag.ghost.className = 'hzr-ghost';
      drag.ghost.lang = 'zh-Hans';
      drag.ghost.textContent = drag.word;
      document.body.appendChild(drag.ghost);
    }
    drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -120%)`;
    const t = under(e);
    if (drag.over !== t) { if (drag.over) drag.over.classList.remove('hzr-over'); if (t) t.classList.add('hzr-over'); drag.over = t; }
  });
  $('#bkBody').addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.ghost) {
      const t = under(e);
      if (t) place(t, drag.word);
      justDragged = true;   // the click that ends a drag is not a tap; the next press clears this
    }
    endDrag();
  });
  $('#bkBody').addEventListener('pointercancel', endDrag);
  $('#bkBody').addEventListener('keydown', e => {
    if (picked && e.key === 'Enter' && e.target.matches(TARGET)) { e.preventDefault(); place(e.target, picked); setPicked(null); }
    else if (picked && e.key === 'Escape') { e.stopPropagation(); setPicked(null); }
  });
  addEventListener('hashchange', () => { endDrag(); picked = null; });

  /* ---------- moving about the one-page book ---------- */
  const barH = () => { const b = $('.hzr-bar'); return b ? b.getBoundingClientRect().bottom + 6 : 70; };
  const topOf = el => el.getBoundingClientRect().top + scrollY;
  const goTo = el => {
    const at = () => Math.max(0, topOf(el) - (el.id === 'hzr-front' ? 0 : barH() - 6));
    scrollTo({ top: at(), behavior: 'auto' }); paintRail();
    /* the parts just above the screen are skipped until now (js/longpage.js): once they are laid out they may be a little taller or
       shorter than their guess, and the browser keeps THEM still, so the place jumped to moves. Put it back, unless the reader has scrolled. */
    if (!lp) return;
    let n = 0, y = scrollY;
    const fix = () => {
      if (!el.isConnected || Math.abs(scrollY - y) > 2) return;
      const t = at(); if (Math.abs(t - scrollY) > 1) { scrollTo({ top: t, behavior: 'auto' }); y = scrollY; }
      if (++n < 4) requestAnimationFrame(fix); else paintRail();
    };
    requestAnimationFrame(fix);
  };
  /* a jump in or back into the book: put the page where it was, and once more when the pictures have settled */
  function settle(y, n) {
    const go = () => { if (y != null) scrollTo(0, y); else if (n) { const t = (routeG && document.getElementById(routeG)) || document.getElementById(`hzr-L${n}`); if (t) goTo(t); } };
    go();
    setTimeout(go, 250);
    const imgs = $$('#hzrLesson img').filter(i => !i.complete);
    if (imgs.length) Promise.race([Promise.all(imgs.map(i => new Promise(r => { i.onload = i.onerror = r; }))), new Promise(r => setTimeout(r, 2500))]).then(go);
    paintRail();
  }
  function dropRail() { if (rail) rail.remove(); rail = null; railMarks = []; document.documentElement.classList.remove('hzr-railed'); }
  function mountRail(book) {
    dropRail();
    rail = document.createElement('nav');
    rail.className = 'hzr-pages'; rail.setAttribute('aria-label', 'ไปที่หน้าในเล่ม');
    const seen = new Set(), marks = [];
    $$('#hzrLesson [data-hz-pg]').forEach(el => {
      const label = el.dataset.hzPg.split('–')[0];
      const lesson = el.closest('[data-hz-lesson], .hzr-lessonsec');
      const key = (lesson ? lesson.id : '') + label;
      if (seen.has(key)) return;
      seen.add(key); marks.push({ el, label });
    });
    railMarks = marks;
    rail.innerHTML = marks.map((m, i) => `<button type="button" data-hz-rail-i="${i}">${esc(m.label)}</button>`).join('');
    document.body.appendChild(rail);
    document.documentElement.classList.add('hzr-railed');
    let last = null;
    const at = e => { const b = document.elementFromPoint(rail.getBoundingClientRect().left + rail.offsetWidth / 2, e.clientY); if (b && b.dataset.hzRailI && b.dataset.hzRailI !== last) { last = b.dataset.hzRailI; goRail(b); } };
    /* mouse / pen: press and slide. A finger: a tap jumps when it lifts, sliding needs a short hold first, so a thumb that
       brushes the edge while scrolling the page (or lifts mid-swipe) no longer throws the reader to another page */
    let hold = 0, x0 = 0, y0 = 0, finger = false;
    const startScrub = e => { railHeld = true; last = null; at(e); };
    rail.addEventListener('pointerdown', e => {
      e.preventDefault(); try { rail.setPointerCapture(e.pointerId); } catch (x) { }
      finger = e.pointerType === 'touch'; x0 = e.clientX; y0 = e.clientY; clearTimeout(hold); hold = 0;
      if (!finger) { startScrub(e); return; }
      hold = setTimeout(() => { hold = 0; startScrub({ clientY: y0 }); }, 260);
    });
    rail.addEventListener('pointermove', e => {
      if (railHeld) { at(e); return; }
      if (hold && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) { clearTimeout(hold); hold = -1; }   // moved before the hold: a brush, not a press
    });
    rail.addEventListener('pointerup', e => {
      const tap = finger && hold > 0;
      clearTimeout(hold); hold = 0;
      if (tap) { last = null; at(e); }
      railHeld = false;
    });
    rail.addEventListener('pointercancel', () => { clearTimeout(hold); hold = 0; railHeld = false; });
    rail.addEventListener('click', e => { if (e.detail) return; const b = e.target.closest('[data-hz-rail-i]'); if (b) goRail(b); });
  }
  function goRail(b) { const m = railMarks[+b.dataset.hzRailI]; if (m) goTo(m.el); }
  /* where a page mark is, for the rail's "you are here" on every scroll: a mark inside a section the browser is skipping
     (js/longpage.js) counts from that section's top. Reading the mark itself would lay the whole section out each time,
     and for "which mark is the reader past" the section's top is enough: it is never below the mark. */
  function markTop(el) {
    const c = el.closest('.lpg-c');
    if (!c || c === el || c.classList.contains('lpg-warm') || el.checkVisibility({ contentVisibilityAuto: true })) return topOf(el);
    return topOf(c);
  }
  /* the one-page book skips what is away from the screen (js/longpage.js): the front pages one by one, each lesson part by part */
  let lp = null;
  function attachLP() {
    if (lp) { lp.detach(); lp = null; }
    const r = document.getElementById('hzrLesson');
    if (typeof LongPage !== 'undefined' && r) lp = LongPage.attach(r, ':scope .hzr-book > *, :scope .hzr-lessonsec > .hzr-page > *', 'hzr');
  }
  addEventListener('hashchange', () => { if (lp && !/^#\/book\/hzread(\/|$)/.test(location.hash)) { lp.detach(); lp = null; } });
  function paintRail() {
    railRaf = 0;
    if (!rail) return;
    if (!onBook()) return dropRail();
    const y = scrollY + barH() + 30;
    let on = -1;
    railMarks.forEach((m, i) => { if (markTop(m.el) <= y) on = i; });
    [...rail.children].forEach((b, i) => { b.classList.toggle('on', i === on); if (i === on) { b.setAttribute('aria-current', 'page'); if (!railHeld) { const h = rail.clientHeight; if (b.offsetTop < rail.scrollTop + 30 || b.offsetTop + 30 > rail.scrollTop + h) rail.scrollTop = b.offsetTop - h / 2; } } else b.removeAttribute('aria-current'); });
  }
  addEventListener('scroll', () => { if (rail && !railRaf) railRaf = requestAnimationFrame(paintRail); }, { passive: true });
  addEventListener('hashchange', () => { if (!/^#\/book\/hzread(\/|$)/.test(location.hash)) dropRail(); });

  /* ---------- draw ---------- */
  const onBook = () => Book.id === ID;

  function draw() {
    const body = $('#bkBody');
    endDrag();
    picked = null;
    stopTimer();
    const book = data();
    if (!book) {
      const c = cat();
      if (c && c.ready) {
        body.innerHTML = '<div class="hzr"><p class="muted b5-loading">กำลังโหลดหนังสือ…</p></div>';
        window.OFFY_COURSE_API.ensurePack(c).then(d => { if (onBook()) { if (d) draw(); else body.innerHTML = renderMissing(); } });
      } else body.innerHTML = renderMissing();
      return;
    }
    $('#bkVol').textContent = 'VOL. 19 · 汉字与阅读（上）';
    $('#bkTitle').innerHTML = `${zh('汉字与阅读')} อักษรจีนและการอ่าน`;
    $('#bkToc').hidden = false;
    const st = prefs();
    body.innerHTML = `<div class="hzr fs-${st.sz || 'md'}${st.py ? '' : ' no-py'}${st.hlNw ? ' hl-nw' : ''}${st.veil !== false ? ' veil' : ''}" id="hzrLesson" data-tr="${esc(st.tr)}">
      ${renderBar(book)}
      <div class="hzr-book">${renderFront(book)}${book.toc.map(t => book.lessons[t.n] && t.ready ? renderLesson(book, book.lessons[t.n]) : renderSoon(t)).join('')}${renderBack(book)}</div></div>`;
    attachLP();   // before anything below reads a size
    fitBar();
    $$('[data-hz-lesson]', body).forEach(sec => { curLesson = +sec.dataset.hzLesson; restore(sec, prog()); });
    curLesson = null;
    wirePads(body);
    $$('[data-hz-words]', body).forEach(box => { setCur(box); countWords(box); });
    mountRail(book);
    const to = back ? back.y : null, want = routeN;
    back = null;
    settle(to, want);
  }

  /* ---------- Book lifecycle ---------- */
  const show0 = Book.show, render0 = Book.render;
  Book.show = function (id) {
    if (id === ID) {
      const { args } = Router.parse(location.hash);
      routeN = args[1] ? +args[1] : null;
      routeG = routeN && /^g\d+$/.test(args[2] || '') ? `l${routeN}-${args[2]}` : null;
    } else stopTimer();
    return show0.apply(this, arguments);
  };
  Book.render = function () {
    const r = render0.apply(this, arguments);
    $('#v-book').classList.toggle('hz-on', this.id === ID);
    if (this.id === ID) draw();
    return r;
  };

  document.addEventListener('click', e => {
    if (!onBook()) return;
    if (e.target.closest('#bkToc')) {
      e.preventDefault(); e.stopImmediatePropagation(); sfx('tap');
      const t = document.getElementById('hzr-toc'); if (t) goTo(t);
    }
  }, true);

  /* ---------- events ---------- */
  addEventListener('hashchange', () => {
    if (!location.hash.startsWith('#/book/hzread')) stopTimer();
    if (!/^#\/book\/(hzread|grammar)/.test(location.hash)) fromLesson = null;
  });
  // the Grammar Book's own back button goes to its index: when it was opened from a lesson, return there instead
  // (window capture runs before the Grammar Book's document-level handler)
  addEventListener('click', e => {
    if (!fromLesson || Book.id !== 'grammar' || !e.target.closest('#v-book .back-btn')) return;
    e.preventDefault(); e.stopImmediatePropagation(); sfx('tap');
    const to = fromLesson; fromLesson = null;
    Router.up(to);
  }, true);

  const leave = () => { back = { lesson: curLesson, y: scrollY }; };

  $('#bkBody').addEventListener('click', e => {
    if (!onBook()) return;
    const q = s => e.target.closest(s);
    setCur(e.target);
    const book = data(), lesson = lessonOf(book);
    let el;
    if ((el = q('[data-hz-go]'))) { sfx('tap'); const t = document.getElementById(`hzr-L${el.dataset.hzGo}`); if (t) goTo(t); return; }
    if (q('[data-hz-toc]')) { sfx('tap'); const t = document.getElementById('hzr-toc'); if (t) goTo(t); return; }
    if ((el = q('[data-hz-rail]'))) { goRail(el); return; }
    if (q('[data-hz-settings]')) { if (typeof LimuPack !== 'undefined' && LimuPack.goToSettingsHub) LimuPack.goToSettingsHub(); else Router.go('/settings'); return; }
    if (q('.hzr-bridge-btn')) { leave(); fromLesson = `/book/hzread/${curLesson}`; return; }
    if ((el = q('[data-hz-peek]'))) { el.closest('.hzr-veil').classList.toggle('open'); sfx('tap'); return; }
    if ((el = q('[data-hz-show]'))) {
      const card = el.closest('[data-hz-fr]');
      setCur(card);
      const pr = prog();
      card.classList.remove('hzr-fr-wait'); stateOf(pr).r[card.dataset.hzFr] = 1; touch(pr); sfx('tap'); return;
    }
    if ((el = q('[data-hz-toggle]'))) {
      const st = prefs(), k = el.dataset.hzToggle, root = $('#hzrLesson');
      if (k === 'py') {
        st.py = !st.py; root.classList.toggle('no-py', !st.py); el.classList.toggle('on', st.py);
        const u = el.querySelector('use'); if (u) u.setAttribute('href', st.py ? '#i-eye' : '#i-eye-off');
      } else if (k === 'tr') {
        const order = ['both', 'th', 'en', 'off'];
        st.tr = order[(order.indexOf(st.tr) + 1) % order.length];
        root.dataset.tr = st.tr; el.textContent = TR_LABEL[st.tr]; el.classList.toggle('on', st.tr !== 'off');
      } else if (k === 'hlNw') {
        st.hlNw = !st.hlNw; root.classList.toggle('hl-nw', st.hlNw); el.classList.toggle('on', st.hlNw);
      } else if (k === 'veil') {
        st.veil = st.veil === false; root.classList.toggle('veil', st.veil); el.classList.toggle('on', st.veil);
      } else {
        const order = ['sm', 'md', 'lg'];
        st.sz = order[(order.indexOf(st.sz || 'md') + 1) % 3];
        root.classList.remove('fs-sm', 'fs-md', 'fs-lg'); root.classList.add(`fs-${st.sz}`); el.textContent = SZ_LABEL[st.sz];
      }
      save(); sfx('tap'); return;
    }
    if ((el = q('[data-hz-reveal]'))) { const t = document.getElementById(el.dataset.hzReveal); if (t) { t.hidden = !t.hidden; sfx('tap'); } return; }
    if ((el = q('[data-hz-mcq]'))) {
      const box = el.closest('.hzr-mcq-q'), pr = prog();
      stateOf(pr).m[$$('.hzr-mcq-q', lroot()).indexOf(box)] = +el.dataset.hzMcq; touch(pr);
      sfx(applyMcq(box, +el.dataset.hzMcq) ? 'correct' : 'wrong'); return;
    }
    if ((el = q('[data-hz-chip]'))) {
      if (!justDragged || e.detail === 0) { sfx('tap'); setPicked(picked === el.dataset.hzChip ? null : el.dataset.hzChip); }
      return;
    }
    if (picked && (el = q(TARGET))) { place(el, picked); setPicked(null); return; }
    if (q('[data-hz-fillcheck]') || q('[data-hz-clcheck]')) {
      const name = q('[data-hz-fillcheck]') ? q('[data-hz-fillcheck]').dataset.hzFillcheck : 'cloze', pr = prog();
      stateOf(pr).k[name] = 1; touch(pr);
      sfx(runCheck(name).all ? 'complete' : 'tap'); return;
    }
    if ((el = q('[data-hz-fillreset]'))) { resetGroup(el.dataset.hzFillreset); return; }
    if (q('[data-hz-clreset]')) { resetGroup('cloze'); return; }
    if (q('[data-hz-redo]')) { const pr = prog(); delete pr.st; delete pr.tx; delete pr.w; touch(pr); sfx('tap'); back = { y: scrollY }; draw(); toast('ล้างคำตอบแบบฝึกของบทนี้แล้ว', { icon: 'info' }); return; }
    if ((el = q('[data-hz-timer]'))) { sfx('tap'); toggleTimer(el); return; }
    if ((el = q('[data-hz-clear]'))) { const cv = $(`[data-hz-pad="${el.dataset.hzClear}"]`, lroot()); if (cv && cv._reset) cv._reset(); sfx('tap'); return; }
    if ((el = q('[data-hz-sc]')) && lesson) {
      const [col, key] = el.dataset.hzSc.split(':'), pr = prog();
      pr[col] = pr[col] || {}; pr[col][key] = !pr[col][key];
      el.classList.toggle('on', pr[col][key]); touch(pr); sfx(pr[col][key] ? 'on' : 'off'); return;
    }
    if ((el = q('[data-hz-practice]')) && lesson) {
      const words = lessonWords(lesson);
      if (!words.length) { toast('ยังไม่พบคำศัพท์ในคลังสำหรับบทนี้', { icon: 'info' }); return; }
      stopTimer(); sfx('pop'); leave();
      playGame(el.dataset.hzPractice, { words, title: `${book.titleZh} · บทที่ ${lesson.n}`, kind: 'custom', back: `/book/hzread/${lesson.n}` });
      return;
    }
    if ((el = q('[data-cbw]'))) {
      // a picture or chip without its own word id: the word library is asked, so every character the app knows opens its card
      let app = el.dataset.cbapp || null;
      if (app && !kit.getWord(app)) app = null;   // an id that is not in the word library (wrong level) is dropped
      if (!app) { const hit = fixApp(book, kit.matcher(book, {})).lookup(el.dataset.cbw); if (hit && hit.app) app = hit.app; }
      kit.openWordSheet(el.dataset.cbw, app, book);
    }
  });

  const keepField = el => {
    setCur(el);
    const pr = prog(); stateOf(pr).v[fields().indexOf(el)] = el.value; touch(pr);
    el.classList.remove('hzr-ok', 'hzr-bad');
  };

  $('#bkBody').addEventListener('input', e => {
    if (!onBook() || !setCur(e.target)) return;
    if (e.target.matches('.hzr-blank-in')) keepField(e.target);
    else if (e.target.matches('[data-hz-words]')) {
      countWords(e.target);
      const pr = prog(); pr.w = pr.w || {}; pr.w[e.target.dataset.hzWords] = e.target.value; touch(pr);
    } else if (e.target.matches('[data-hz-tx]')) {
      const pr = prog(); pr.tx = pr.tx || {}; pr.tx[e.target.dataset.hzTx] = e.target.value; touch(pr);
    } else if (e.target.matches('[data-hz-note]')) {
      const pr = prog(); pr.note = e.target.value; touch(pr);
    }
  });

  /* ---------- the page box and the topic menu ---------- */
  /* a printed page number → the part that holds it: lesson pages first (the front matter repeats 001–003),
     the part whose range covers the page, the most specific one */
  function findPage(n) {
    const parts = $$('#hzrLesson [data-hz-pg]').map(el => { const [a, b] = el.dataset.hzPg.split('–').map(x => parseInt(x, 10)); return { el, a, b: b || a, fm: !el.closest('.hzr-lessonsec') }; })
      .filter(p => !isNaN(p.a));
    const pick = list => list.filter(p => p.a <= n && n <= p.b).sort((x, y) => (y.a - x.a) || (x.b - y.b))[0];
    return pick(parts.filter(p => !p.fm)) || pick(parts.filter(p => p.fm));
  }
  const bk = $('#bkBody');
  bk.addEventListener('input', e => { if (onBook() && e.target.matches('[data-hz-pageno]')) e.target.value = e.target.value.replace(/\D/g, '').slice(0, 3); });
  bk.addEventListener('submit', e => {
    if (!onBook() || !e.target.matches('[data-hz-pageform]')) return;
    e.preventDefault();
    const inp = e.target.querySelector('[data-hz-pageno]'), p = inp.value && findPage(+inp.value);
    if (!p) {
      inp.title = 'หน้านี้ยังไม่มีในเล่ม';
      inp.classList.add('bad'); setTimeout(() => inp.classList.remove('bad'), 900);
      return;
    }
    sfx('tap'); goTo(p.el); inp.value = ''; inp.blur();
  });
  let menu = null;
  const closeMenu = () => { if (!menu) return; menu.parentNode && menu.parentNode.removeChild(menu); menu = null; $$('[data-hz-jump]').forEach(b => b.setAttribute('aria-expanded', 'false')); };
  function openMenu(btn) {
    closeMenu();
    const r = btn.getBoundingClientRect(), gram = btn.dataset.hzJump === 'grammar';
    menu = document.createElement('div');
    menu.className = 'hzr-menu' + (gram ? ' hzr-menu-gram' : ''); menu.setAttribute('role', 'menu');
    menu.innerHTML = (gram ? `<p class="hzr-mnote">ไวยากรณ์ของเล่มนี้ แยกจากไวยากรณ์ HSK · <b>HSK</b> = มีหัวข้อที่ตรงกันในแอป</p>` : '')
      + (gram ? gramGroups : jumpGroups).map(([h, items]) => `<div class="hzr-mh" lang="zh-Hans">${esc(h)}</div>` + items.map(([id, l, tagx]) => `<button type="button" role="menuitem" data-to="${esc(id)}" lang="zh-Hans">${esc(l)}${tagx ? `<i class="hzr-mtag">${esc(tagx)}</i>` : ''}</button>`).join('')).join('');
    menu.dataset.from = gram ? 'grammar' : 'topics';
    document.body.appendChild(menu);
    const w = Math.min(320, innerWidth - 16);
    menu.style.width = w + 'px';
    menu.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    menu.style.top = Math.round(r.bottom + 6) + 'px';
    menu.style.maxHeight = Math.max(160, innerHeight - r.bottom - 20) + 'px';
    btn.setAttribute('aria-expanded', 'true');
    const first = menu.querySelector('button'); if (first) first.focus({ preventScroll: true });
  }
  bk.addEventListener('click', e => {
    const b = onBook() && e.target.closest('[data-hz-jump]');
    if (!b) return;
    e.stopPropagation(); sfx('tap');
    const same = menu && menu.dataset.from === b.dataset.hzJump;
    if (same) closeMenu(); else openMenu(b);
  }, true);
  document.addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target) && !e.target.closest('[data-hz-jump]')) closeMenu(); }, true);
  document.addEventListener('keydown', e => {
    if (!menu) return;
    if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const bs = [...menu.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
      e.preventDefault(); bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus();
    }
  }, true);
  document.addEventListener('click', e => {
    const b = menu && e.target.closest && e.target.closest('.hzr-menu [data-to]');
    if (!b) return;
    const t = document.getElementById(b.dataset.to); closeMenu(); sfx('tap'); if (t) goTo(t);
  });
  addEventListener('hashchange', closeMenu);
  addEventListener('resize', closeMenu);

  $('#bkBody').addEventListener('change', e => {
    if (!onBook()) return;
    if (!e.target.matches('[data-hz-obj]') || !setCur(e.target)) return;
    const pr = prog();
    pr.obj = pr.obj || {}; pr.obj[e.target.dataset.hzObj] = e.target.checked;
    touch(pr); sfx(e.target.checked ? 'on' : 'off');
  });
})();
