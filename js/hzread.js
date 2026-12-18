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
  let routeN = null;      // the lesson named in the address (#/book/hzread/<n>): the book scrolls there
  let ns = '';            // element ids are prefixed with the lesson while a lesson is drawn, so the lessons can share one page
  let rail = null, railRaf = 0, railHeld = false, railMarks = [];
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
  const matcherOf = (book, lesson) => kit.matcher(book, { sections: [{ type: 'text', newWords: lesson.intensive.keyWords }] });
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
    const points = it.languagePoints.map(g => `<div class="hzr-gram-card" ${g.page ? `data-hz-pg="${esc(g.page)}"` : ''}>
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
    const jumps = [['hzr-front', '封面'], ['hzr-toc', '目录']].concat(book.toc.map(t => [`hzr-L${t.n}`, `第${CN[t.n]}课 ${t.readZh || ''}`]), [['hzr-backcover', '封底']]);
    return `<div class="hzr-bar" role="toolbar" aria-label="เครื่องมือการอ่าน">
        <button type="button" class="hzr-ctrl" data-hz-toc>${ic('chev-l')} ${zh('目录')}</button>
        <select class="hzr-ctrl hzr-jumpsel" data-hz-jump aria-label="ไปที่หัวข้อ"><option value="">ไปที่…</option>${jumps.map(([id, l]) => `<option value="${id}">${esc(l)}</option>`).join('')}</select>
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
  const renderSoon = t => `<section class="hzr-lessonsec" id="hzr-L${t.n}"><article class="hzr-page hzr-soonpage" data-hz-pg="${esc(String(t.page).split('–')[0])}">
    <header class="hzr-lesson"><h2 class="hz" lang="zh-Hans">第${CN[t.n]}课</h2><small class="hzr-tr-th">${esc(t.readTh)}</small></header>
    <p class="hzr-note">บทนี้ยังไม่ได้ทำ (หน้า ${esc(t.page)} ในเล่มพิมพ์) · จะต่อเข้าตรงนี้เมื่อทำเสร็จ</p>${foot(t.page)}</article></section>`;

  /* the front of the book, one card per printed page: cover, publisher's page, copyright, 编写说明, 目录 — and the back cover */
  function renderFront(book) {
    const fr = book.front || {};
    const img = (src, alt, cls) => src ? `<img class="hzr-photo${cls ? ' ' + cls : ''}" src="${esc(src)}" alt="${esc(alt)}">` : '';
    const card = (cls, inner, folio) => `<article class="hzr-page hzr-fm ${cls}" ${folio ? `data-hz-pg="${esc(folio)}"` : ''}>${inner}${folio ? `<p class="hzr-pgfoot">-${esc(folio)}-</p>` : ''}</article>`;
    const cp = fr.copy || {};
    const cards = [];
    cards.push(`<article class="hzr-page hzr-fm hzr-fm-cover" id="hzr-front" data-hz-pg="封">${img(book.coverImg, 'ปกหน้า ' + book.titleZh)}</article>`);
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
  const renderBack = book => book.backImg ? `<article class="hzr-page hzr-fm hzr-fm-cover" id="hzr-backcover" data-hz-pg="底"><img class="hzr-photo" src="${esc(book.backImg)}" alt="ปกหลัง ${esc(book.titleZh)}"></article>` : '';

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
      let line = null;
      cv._strokes = saved[`L${lno}:${id}`] || [];
      const at = e => { const r = cv.getBoundingClientRect(); return [+((e.clientX - r.left) / r.width).toFixed(4), +((e.clientY - r.top) / r.height).toFixed(4)]; };
      cv.onpointerdown = e => { line = at(e); cv._strokes.push(line); cv.setPointerCapture(e.pointerId); paint(cv); };
      cv.onpointermove = e => { if (!line) return; line.push(...at(e)); paint(cv); };
      cv.onpointerup = cv.onpointercancel = () => { if (line) { curLesson = lno; keepDrawing(id, cv._strokes); } line = null; };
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
    if (!c || e.button) return;
    endDrag();
    justDragged = false;
    drag = { el: c, x: e.clientX, y: e.clientY, word: c.dataset.hzChip };
    try { c.setPointerCapture(e.pointerId); } catch (err) { }
  });
  $('#bkBody').addEventListener('pointermove', e => {
    if (!drag) return;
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
    if (!drag) return;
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
  const goTo = el => { scrollTo({ top: Math.max(0, topOf(el) - (el.id === 'hzr-front' ? 0 : barH() - 6)), behavior: 'auto' }); paintRail(); };
  /* a jump in or back into the book: put the page where it was, and once more when the pictures have settled */
  function settle(y, n) {
    const go = () => { if (y != null) scrollTo(0, y); else if (n) { const t = document.getElementById(`hzr-L${n}`); if (t) goTo(t); } };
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
    rail.addEventListener('pointerdown', e => { railHeld = true; last = null; try { rail.setPointerCapture(e.pointerId); } catch (x) { } at(e); e.preventDefault(); });
    rail.addEventListener('pointermove', e => { if (railHeld) at(e); });
    ['pointerup', 'pointercancel'].forEach(t => rail.addEventListener(t, () => { railHeld = false; }));
    rail.addEventListener('click', e => { if (e.detail) return; const b = e.target.closest('[data-hz-rail-i]'); if (b) goRail(b); });
  }
  function goRail(b) { const m = railMarks[+b.dataset.hzRailI]; if (m) goTo(m.el); }
  function paintRail() {
    railRaf = 0;
    if (!rail) return;
    if (!onBook()) return dropRail();
    const y = scrollY + barH() + 30;
    let on = -1;
    railMarks.forEach((m, i) => { if (topOf(m.el) <= y) on = i; });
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
      if (!app) { const hit = kit.matcher(book, {}).lookup(el.dataset.cbw); if (hit && hit.app) app = hit.app; }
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

  $('#bkBody').addEventListener('change', e => {
    if (!onBook()) return;
    if (e.target.matches('[data-hz-jump]')) {
      const t = document.getElementById(e.target.value); e.target.value = '';
      if (t) goTo(t);
      return;
    }
    if (!e.target.matches('[data-hz-obj]') || !setCur(e.target)) return;
    const pr = prog();
    pr.obj = pr.obj || {}; pr.obj[e.target.dataset.hzObj] = e.target.checked;
    touch(pr); sfx(e.target.checked ? 'on' : 'off');
  });
})();
