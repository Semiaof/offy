'use strict';
/* =====================================================================
   Library of Limu · new offy v6 — VOL. 21 新HSK教程 4下 (New HSK Course 4B)
   Routes:  #/book/hsk4b  ·  #/book/hsk4b/<lesson>
   One continuous page. The printed pages are the "leaves" (folio 1–12 = lesson 11); the page rail
   on the right, the page box and the topic menu in the bar all jump between them.
   Content: data/course/hsk4b1.js (gitignored) or an imported .limupack (kind "course", id "hsk4b1").
   Prototype scope: lesson 11 only; no answer key yet (the book has none), so nothing is auto-marked.
   ===================================================================== */
(function hsk4b() {
  const ID = 'hsk4b', KEY = 'hsk4b1';
  const kit = window.OFFY_COURSE_KIT;
  if (!kit) return;

  SHELF.push({ id: ID, tag: 'HSK 3.0 · 4B', hz: '新HSK教程 4下', th: 'หนังสือเรียน HSK 3.0 ระดับ 4 เล่มหลัง', vol: '21', c: 'green' });
  BOOK_META[ID] = { vol: 'VOL. 21 · HSK 3.0 Course 4B', title: '新HSK教程 4下 หนังสือเรียน HSK 4 เล่มหลัง', toc: 0, pages: () => ['<div class="h4" id="h4Book"></div>'], labels: ['1'] };

  const data = () => window.OFFY_COURSE && window.OFFY_COURSE[KEY];
  const cat = () => window.OFFY_COURSE_API.listCatalog().find(c => c.key === KEY);
  const save = () => { if (Store.d) Store.save(); };
  const prefs = () => { const c = kit.prefs(); return c.h4 || (c.h4 = { py: false, tr: 'off', sz: 'md' }); };
  const prog = n => { const pr = kit.progOf(`${KEY}:L${n}`); pr.st = pr.st || {}; pr.best = pr.best || {}; return pr; };
  const root = () => $('#h4Book');
  const onBook = () => /^#\/book\/hsk4b(\/|$)/.test(location.hash) && !!root();
  let curLesson = 11, timer = null, rail = null, menu = null, aud = null, picked = null;

  /* ---------- builders ---------- */
  const zhS = (s, c) => `<span class="h4-zh${c ? ' ' + c : ''}" lang="zh-Hans">${s}</span>`;
  const pad3 = n => String(n).padStart(3, '0');
  const tagBar = (zh, en) => `<h3 class="h4-tag"><span class="h4-zh" lang="zh-Hans">${esc(zh)}</span><em>${esc(en)}</em></h3>`;
  const pbar = (zh, en, extra = '') => `<p class="h4-bul"><i></i><span><b class="h4-zh" lang="zh-Hans">${esc(zh)}</b> <span class="h4-en">${esc(en)}</span></span>${extra}</p>`;
  const play = (track, label) => `<button type="button" class="h4-play" data-h4-aud="${esc(track)}" aria-label="${esc(label)}"><svg class="ic"><use href="#i-vol"/></svg><span>${esc(track)}</span></button>`;
  const th = s => `<span class="h4-th" lang="th">${esc(s)}</span>`;
  const en = s => `<span class="h4-en" lang="en">${esc(s)}</span>`;
  const gloss = (t, e) => `${th(t)}${e ? en(e) : ''}`;
  const val = (n, k) => esc((prog(n).st[k]) || '');
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  /* a text with {_} gaps: each gap is a field that also takes a tapped or dragged word */
  function gaps(text, n, key) {
    let i = 0;
    return esc(text).replace(/\{_\}/g, () => { const k = `${key}.${i++}`; return `<input type="text" class="h4-in" data-h4-k="${k}" value="${val(n, k)}" autocomplete="off" autocapitalize="off" spellcheck="false" lang="zh-Hans" aria-label="ช่องเติมคำ">`; });
  }
  const bank = (words, scope) => `<div class="h4-bank" data-h4-bank="${scope}" role="group" aria-label="ตัวเลือกคำ">${words.map((w, i) => `<button type="button" class="h4-chip" data-h4-chip="${esc(w)}"><b>${'ABCDEF'[i]}</b> ${esc(w)}</button>`).join('')}</div>`;

  /* a printed line: Chinese, pinyin and the translation each behind a switch */
  const AV = { '白家月': 'av_bai', '李文': 'av_li', '安妮': 'av_annie' };
  const line = (l, o = {}) => `<div class="h4-line${l.sp ? ' has-sp' : ''}${o.bubble ? ' h4-bubble' : ''}" data-h4-line>
      ${l.sp ? `<span class="h4-av">${AV[l.sp] ? `<img src="data/course/img/hsk4b/${AV[l.sp]}.jpg" alt="" loading="lazy" onerror="this.outerHTML='<i>${esc(l.sp[0])}</i>'">` : `<i>${esc(l.sp[0])}</i>`}<em class="h4-zh" lang="zh-Hans">${esc(l.sp)}</em></span>` : ''}
      <div class="h4-lbody">
        <div class="h4-py">${esc(l.py || '')}</div>
        <p class="h4-zh h4-text" lang="zh-Hans">${esc(l.zh)}<button type="button" class="h4-peek" data-h4-peek aria-expanded="false" aria-label="ดูพินอินและคำแปลบรรทัดนี้">译</button></p>
        <div class="h4-tr">${gloss(l.th, l.en)}</div>
      </div></div>`;

  const circ = n => String.fromCharCode(n <= 20 ? 0x2460 + n - 1 : n <= 35 ? 0x3251 + n - 21 : 0x32B1 + n - 36);
  const cell = w => `<div class="h4-cellw" role="row"><span class="h4-cn" aria-label="${w.n}">${circ(w.n)}</span><button type="button" class="h4-word h4-zh" lang="zh-Hans" data-h4-word="${esc(w.zh)}">${esc(w.zh)}</button><span class="h4-wpy">${esc(w.py)}</span><span class="h4-pos">${esc(w.pos)}</span><span class="h4-wen">${esc(w.en)}</span><span class="h4-wth" lang="th">${esc(w.th)}</span></div>`;
  const vtab = (t) => { const h = Math.ceil(t.vocab.length / 2), a = t.vocab.slice(0, h), b = t.vocab.slice(h);
    return `<div class="h4-vwrap"><p class="h4-vtab-h"><b>生词</b> <span>New Words</span>${play(t.wtrack, 'ฟังคำศัพท์')}</p><div class="h4-vtab" role="table"><div>${a.map(cell).join('')}</div><div>${b.map(cell).join('')}${t.pn.length ? `<p class="h4-pnh"><b>专有名词</b> <span>Proper Noun</span></p>${t.pn.map(cell).join('')}` : ''}</div></div></div>`; };
  const wordRow = w => `<div class="h4-row" role="row"><span class="h4-cn" aria-label="${w.n}">${circ(w.n)}</span>
      <button type="button" class="h4-word h4-zh" lang="zh-Hans" data-h4-word="${esc(w.zh)}">${esc(w.zh)}</button>
      <span class="h4-wpy">${esc(w.py)}</span><span class="h4-pos">${esc(w.pos)}</span>
      <span class="h4-wen">${esc(w.en)}</span><span class="h4-wth" lang="th">${esc(w.th)}</span></div>`;
  const vocab = (list, cap) => `<div class="h4-vocab" role="table"><p class="h4-vh"><b>生词</b> <span>New Words</span>${cap || ''}</p>${list.map(wordRow).join('')}</div>`;
  const folio = n => `<p class="h4-folio" data-page="${n}" aria-label="หน้า ${n} ในเล่ม"><b>${pad3(n)}</b></p>`;

  function listenQs(t, n) {
    const L = t.listen;
    return `${pbar(L.zh, L.en, play(t.track, 'ฟังเสียง'))}${L.qs.map((q, qi) => {
      const k = `l${t.n}.${qi}`, cur = prog(n).st[k] || '';
      return `<div class="h4-q"><p class="h4-zh h4-qt" lang="zh-Hans">（${qi + 1}）${esc(q.zh)}</p>
        <div class="h4-opts" role="radiogroup" data-h4-k="${k}">${q.opts.map((o, oi) => `<button type="button" role="radio" aria-checked="${cur === 'ABCD'[oi]}" class="h4-opt${cur === 'ABCD'[oi] ? ' on' : ''}" data-h4-opt="${'ABCD'[oi]}"><b>${'ABCD'[oi]}</b><span class="h4-zh" lang="zh-Hans">${esc(o)}</span></button>`).join('')}</div></div>`;
    }).join('')}`;
  }

  function grammar(g, n, key) {
    const sentences = g.complete[0].prompt !== undefined;
    return `<div class="h4-class"><h3 class="h4-xy"><span class="h4-zh" lang="zh-Hans">小语讲堂</span><em>Xiaoyu’s Classroom</em></h3>
      <h4 class="h4-gt"><b class="h4-gn">${g.num}</b><span class="h4-zh" lang="zh-Hans">${esc(g.title)}</span> <span class="h4-en">${esc(g.en_title)}</span></h4>
      <p class="h4-zh h4-gz" lang="zh-Hans">${esc(g.zh)}</p>
      <p class="h4-gx"><span class="h4-en">${esc(g.en)}</span>${th(g.th)}</p>
      <ol class="h4-eg">${g.ex.map(e => `<li>${line({ zh: e.zh, py: e.py, th: e.th, en: '' })}</li>`).join('')}</ol>
      ${pbar(sentences ? '完成句子。' : '完成对话。', sentences ? 'Complete the sentences.' : 'Complete the dialogues.')}
      <ol class="h4-cmp">${g.complete.map((c, i) => `<li>${c.prompt ? `<span class="h4-hint h4-zh" lang="zh-Hans">${esc(c.prompt)}</span>` : ''}${(c.lines || c).map((p, pi) => `<p class="h4-zh h4-cl" lang="zh-Hans">${p.sp ? `<b>${p.sp}：</b>` : ''}${gaps(p.zh, n, `${key}.${i}.${pi}`)}</p>`).join('')}</li>`).join('')}</ol></div>`;
  }

  const tasks = t => `${pbar(t.kind === 'passage' ? '大声朗读课文。' : '分角色朗读对话。', t.kind === 'passage' ? 'Read the text aloud.' : 'Role-play the dialogue.')}
    ${pbar('根据课文内容回答问题。', 'Answer the questions according to the text.')}
    <ol class="h4-qa">${t.qa.map(q => `<li>${line({ zh: q.zh, py: q.py, th: q.th, en: '' })}</li>`).join('')}</ol>
    ${t.retell ? `${pbar('根据给出的提示复述课文。', 'Retell the text using the provided prompts.')}<div class="h4-retell h4-zh" lang="zh-Hans">${esc(t.retell).replace(/\n/g, '<br>')}</div>` : ''}`;

  const pic = (book, id) => `<figure class="h4-fig"><img src="${esc(book.img)}${id}.jpg" alt="" loading="lazy" onerror="this.closest('figure').remove()"></figure>`;

  /* a passage waits behind the timer until the reader starts */
  function passage(t, n, book) {
    const chars = (t.lines.map(l => l.zh).join('').match(/[一-鿿]/g) || []).length;
    const done = prog(n).st[`r${t.n}`], best = prog(n).best[t.n];
    return `<div class="h4-story${done ? '' : ' h4-hidden'}" data-h4-story="${t.n}" data-chars="${chars}">
      <div class="h4-timer"><button type="button" class="h4-btn main" data-h4-timer>เริ่มจับเวลาอ่าน</button><b data-h4-clock>0:00</b><span class="h4-muted">${chars} ตัวอักษร</span><span data-h4-result>${best ? `เร็วสุด ${clock(best)}` : ''}</span></div>
      <div class="h4-wait"><p>บทอ่านถูกซ่อนไว้ กด “เริ่มจับเวลาอ่าน” แล้วจึงเริ่มอ่าน</p><button type="button" class="h4-btn" data-h4-show>อ่านโดยไม่จับเวลา</button></div>
      <div class="h4-torn"><div class="h4-passage">${pic(book, t.pic)}${t.lines.map(l => line(l)).join('')}</div></div></div>`;
  }

  /* ---------- the printed leaves of lesson 11 ---------- */
  function leaves(book, L) {
    const n = L.n, T = L.texts, C = L.comp, tk = L.tasks, S = L.summary, W = L.warmup;
    const tHead = t => `<div class="h4-th-wrap" id="h4-t${t.n}">${tagBar('课文 ' + t.n, 'Text ' + t.n)}${t.head ? `<p class="h4-ttl"><b class="h4-zh" lang="zh-Hans">${esc(t.head.zh)}</b> <span class="h4-en">${esc(t.head.en)}</span>${th(t.head.th)}</p>` : `<p class="h4-intro"><span class="h4-zh" lang="zh-Hans">${esc(t.intro.zh)}</span> <span class="h4-en">${esc(t.intro.en)}</span>${th(t.intro.th)}</p>`}</div>`;
    const dlgBody = (t, full, aside) => `${listenQs(t, n)}<div class="h4-dlg">${t.lines.slice(0, full).map(l => line(l, { bubble: true })).join('')}<div class="h4-split"><div class="h4-sl">${t.lines.slice(full).map(l => line(l, { bubble: true })).join('')}</div><aside class="h4-aside">${pic(book, t.pic)}${aside || ''}</aside></div></div>`;
    const gram = t => grammar(t.grammar, n, `g${t.n}`);
    const nw = t => `${vocab(t.vocab, play(t.wtrack, 'ฟังคำศัพท์'))}${t.pn.length ? `<div class="h4-pn"><p class="h4-vh"><b>专有名词</b> <span>Proper Noun</span></p>${t.pn.map(wordRow).join('')}</div>` : ''}`;
    const pg = [];
    pg.push(`<header class="h4-ban"><span class="h4-lessn">Lesson</span><b class="h4-num">${n}</b><div class="h4-bt"><h2 class="h4-zh" lang="zh-Hans">${esc(L.titleZh)}</h2><p class="h4-py-t">${esc(L.titlePy)}</p><p class="h4-en">${esc(L.titleEn)}</p><p class="h4-th" lang="th">${esc(L.titleTh)}</p></div></header>
      <section class="h4-obj"><h3><span class="h4-zh" lang="zh-Hans">目标</span> Objectives</h3>${L.objectives.map(o => `<p class="h4-ob"><i></i><span><span class="h4-zh" lang="zh-Hans">${esc(o.zh)}</span> <span class="h4-en">${esc(o.en)}</span>${th(o.th)}</span></p>`).join('')}</section>
      ${tagBar('热身', 'Warm-Up')}
      <p class="h4-nq"><b>1</b><span class="h4-zh" lang="zh-Hans">${esc(W.q1.zh)}</span> <span class="h4-en">${esc(W.q1.en)}</span></p>
      <div class="h4-wgrid">${W.q1.pics.map(p => `<img src="${esc(book.img)}${p}.jpg" alt="" loading="lazy">`).join('')}</div>
      <p class="h4-wlist">${W.q1.words.map(w => `<span><i>${w[2]}</i><b>${w[0]}</b> <span class="h4-zh" lang="zh-Hans">${w[1]}</span></span>`).join('')}</p>
      <p class="h4-nq"><b>2</b><span class="h4-zh" lang="zh-Hans">${esc(W.q2.zh)}</span> <span class="h4-en">${esc(W.q2.en)}</span></p>
      <ol class="h4-qa">${W.q2.items.map(q => `<li>${line({ zh: q.zh, py: q.py, th: q.th, en: q.en })}</li>`).join('')}</ol>`);
    pg.push(`${tHead(T[0])}${dlgBody(T[0], 2, nw(T[0]))}`);
    pg.push(`${tasks(T[0])}${gram(T[0])}`);
    pg.push(`${tHead(T[1])}${dlgBody(T[1], 5, '')}`);
    pg.push(`${vtab(T[1])}${tasks(T[1])}${gram(T[1])}`);
    pg.push(`${tHead(T[2])}${listenQs(T[2], n)}${passage(T[2], n, book)}`);
    pg.push(`${vtab(T[2])}${tasks(T[2])}`);
    pg.push(`${gram(T[2])}${tHead(T[3])}${listenQs(T[3], n)}${passage(T[3], n, book)}`);
    pg.push(`${vtab(T[3])}${tasks(T[3])}${gram(T[3])}`);
    pg.push(`${tagBar('综合练习', 'Comprehensive Exercises')}
      ${pbar(C.fill1.zh, C.fill1.en)}${bank(C.fill1.bank, 'f1')}
      <ol class="h4-cmp h4-num-list">${C.fill1.items.map((s, i) => `<li><p class="h4-zh h4-cl" lang="zh-Hans">${gaps(s, n, `f1.${i}`)}</p></li>`).join('')}</ol>
      ${bank(C.fill2.bank, 'f2')}
      <ol class="h4-cmp h4-num-list" start="7">${C.fill2.items.map((d2, i) => `<li>${d2.map((p, pi) => `<p class="h4-zh h4-cl" lang="zh-Hans"><b>${p.sp}：</b>${gaps(p.zh, n, `f2.${i}.${pi}`)}</p>`).join('')}</li>`).join('')}</ol>`);
    pg.push(`${pbar(C.passage.zh, C.passage.en)}${bank(C.passage.bank, 'p')}
      <p class="h4-zh h4-cl h4-gap" lang="zh-Hans">${gaps(C.passage.text, n, 'p')}</p>
      ${pbar(C.sentences.zh, C.sentences.en)}
      <div class="h4-sgrid">${C.sentences.items.map(([im, w], i) => `<figure><img src="${esc(book.img)}${im}.jpg" alt="" loading="lazy"><figcaption class="h4-zh" lang="zh-Hans">（${i + 1}）${w}</figcaption></figure>`).join('')}</div>
      ${C.sentences.items.map((it, i) => `<label class="h4-wr"><span>（${i + 1}）</span><input type="text" class="h4-in wide" data-h4-k="s.${i}" value="${val(n, 's.' + i)}" lang="zh-Hans" autocomplete="off" aria-label="ประโยคที่ ${i + 1}"></label>`).join('')}
      ${tagBar('任务活动', 'Task-Based Activities')}
      <p class="h4-bul"><i></i><span><b class="h4-zh" lang="zh-Hans">小组讨论</b> <span class="h4-en">Group Discussion</span></span></p>
      <p class="h4-zh h4-gz" lang="zh-Hans">${esc(tk.discuss.zh)}</p><p class="h4-gx"><span class="h4-en">${esc(tk.discuss.en)}</span>${th(tk.discuss.th)}</p>
      <table class="h4-tbl"><thead><tr><th colspan="2" class="h4-zh" lang="zh-Hans">${esc(tk.discuss.title)}</th></tr></thead><tbody>${tk.discuss.rows.map((r, i) => `<tr><th class="h4-zh" lang="zh-Hans">${esc(r)}</th><td><textarea data-h4-k="d.${i}" rows="3" aria-label="${esc(r)}">${val(n, 'd.' + i)}</textarea></td></tr>`).join('')}</tbody></table>
      <p class="h4-bul"><i></i><span><b class="h4-zh" lang="zh-Hans">写作</b> <span class="h4-en">Writing</span></span></p>
      <p class="h4-zh h4-gz" lang="zh-Hans">${esc(tk.writing.zh)}</p><p class="h4-gx"><span class="h4-en">${esc(tk.writing.en)}</span>${th(tk.writing.th)}</p>
      <textarea class="h4-essay h4-zh" data-h4-k="w" rows="8" lang="zh-Hans" aria-label="เรียงความ">${val(n, 'w')}</textarea><p class="h4-muted h4-cnt" data-h4-count>0 / 140</p>`);
    pg.push(`<h3 class="h4-sum"><span class="h4-zh" lang="zh-Hans">学习小结</span><em>Learning Summary</em></h3>
      <p class="h4-zh h4-gz" lang="zh-Hans">${esc(S.zh)}</p><p class="h4-gx"><span class="h4-en">${esc(S.en)}</span>${th(S.th)}</p>
      <table class="h4-tbl h4-self"><thead><tr><th><span class="h4-zh" lang="zh-Hans">内容</span> Content</th><th>没问题<br><small>No Problem</small></th><th>还可以<br><small>It’s OK</small></th><th>需要努力<br><small>Need to Improve</small></th></tr></thead>
      <tbody>${S.rows.map((r, i) => `<tr><td><span class="h4-zh" lang="zh-Hans">${esc(r.zh)}</span><span class="h4-en">${esc(r.en)}</span></td>${[0, 1, 2].map(c => { const on = prog(n).st[`sm.${i}`] === String(c); return `<td><button type="button" class="h4-self-b${on ? ' on' : ''}" data-h4-self="sm.${i}" data-v="${c}" aria-pressed="${on}" aria-label="${['ไม่มีปัญหา', 'พอใช้', 'ต้องพยายามอีก'][c]}"></button></td>`; }).join('')}</tr>`).join('')}</tbody></table>`);
    const rh = i => i === 0 ? '' : (i + 1) % 2 === 0 ? `<div class="h4-rh h4-rh-l"><b>新HSK教程 4下</b><span>New HSK Course 4B</span></div>` : `<div class="h4-rh h4-rh-r"><span class="h4-zh" lang="zh-Hans">${esc(L.titleZh)}</span> <i>|</i> <small>Lesson</small> <b>${n}</b></div>`;
    return pg.map((h, i) => `<section class="h4-leaf ${(i + 1) % 2 ? 'h4-odd' : 'h4-even'}" id="h4-p${i + 1}" data-n="${i + 1}">${rh(i)}${h}${folio(i + 1)}</section>`).join('');
  }

  const MENU = [['p1', '目标 · 热身', 'Objectives · Warm-Up'], ['p2', '课文 1', 'Text 1'], ['p3', '小语讲堂 1 · 即使……，也……', 'Xiaoyu’s Classroom 1'], ['p4', '课文 2', 'Text 2'], ['p5', '小语讲堂 2 · 就是……，也……', 'Xiaoyu’s Classroom 2'], ['t3', '课文 3', 'Text 3'], ['p8', '小语讲堂 3 · 不是……，而是……', 'Xiaoyu’s Classroom 3'], ['t4', '课文 4', 'Text 4'], ['p9', '小语讲堂 4 · 就是说', 'Xiaoyu’s Classroom 4'], ['p10', '综合练习', 'Comprehensive Exercises'], ['p11', '任务活动', 'Task-Based Activities'], ['p12', '学习小结', 'Learning Summary']];

  const bar = () => `<div class="h4-bar" id="h4Bar" role="toolbar" aria-label="เครื่องมืออ่าน">
      <label class="h4-pgbox"><span class="h4-muted">หน้า</span><input id="h4Pg" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" value="1" aria-label="พิมพ์เลขหน้าแล้วกด Enter"></label>
      <button type="button" class="h4-btn h4-menu-b" id="h4MenuB" aria-haspopup="true" aria-expanded="false"><span>หัวข้อ</span><svg class="ic"><use href="#i-chev-d"/></svg></button>
      <span class="h4-grow"></span>
      <button type="button" class="h4-btn h4-tg" data-h4-tg="py" aria-pressed="false">พินอิน</button>
      <button type="button" class="h4-btn h4-tg" data-h4-tg="tr" aria-pressed="false">แปล: <b data-h4-trl>ปิด</b></button>
      <button type="button" class="h4-btn h4-tg" data-h4-tg="sz" aria-label="ขนาดตัวอักษร"><b data-h4-szl>ก</b></button></div>`;

  /* ---------- toggles ---------- */
  const TRS = ['off', 'th', 'en', 'both'], TRL = { off: 'ปิด', th: 'ไทย', en: 'EN', both: 'ไทย+EN' }, SZ = ['md', 'lg', 'sm'], SZL = { md: 'ก', lg: 'ก+', sm: 'ก−' };
  function applyPrefs() {
    const r = root(); if (!r) return; const p = prefs();
    r.classList.toggle('py-on', !!p.py);
    TRS.forEach(k => r.classList.remove('tr-' + k)); r.classList.add('tr-' + (p.tr || 'off'));
    ['sm', 'md', 'lg'].forEach(k => r.classList.toggle('fs-' + k, (p.sz || 'md') === k));
    const set = (sel, fn) => { const e = r.querySelector(sel); if (e) fn(e); };
    set('[data-h4-tg="py"]', e => { e.setAttribute('aria-pressed', !!p.py); e.classList.toggle('on', !!p.py); });
    set('[data-h4-tg="tr"]', e => { e.setAttribute('aria-pressed', p.tr !== 'off'); e.classList.toggle('on', p.tr !== 'off'); });
    set('[data-h4-trl]', e => { e.textContent = TRL[p.tr || 'off']; });
    set('[data-h4-szl]', e => { e.textContent = SZL[p.sz || 'md']; });
  }

  /* ---------- scrolling, the rail, the page box ---------- */
  const barH = () => { const b = $('#h4Bar'); const ph = $('#v-book .ph'); return (b ? b.offsetHeight : 0) + (ph && getComputedStyle(ph).position === 'sticky' ? ph.offsetHeight : 0) + 6; };
  const scrollToEl = (el, smooth = true) => scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY - barH()), behavior: smooth ? 'smooth' : 'instant' });
  function goPage(n, smooth = true) { const el = $(`#h4-p${n}`); if (!el) return false; scrollToEl(el, smooth); return true; }
  function curPage() {
    const probe = barH() + 24; let cur = 1;
    $$('.h4-leaf', root()).forEach(l => { if (l.getBoundingClientRect().top <= probe) cur = +l.dataset.n; });
    return cur;
  }
  let paintRaf = 0;
  function paint() {
    paintRaf = 0; if (!root()) return;
    const c = curPage(), pg = $('#h4Pg');
    if (pg && document.activeElement !== pg) pg.value = c;
    if (rail) $$('button', rail).forEach(b => { const on = +b.dataset.h4Rail === c; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  }
  function mountRail(count) {
    dropRail();
    rail = document.createElement('nav'); rail.className = 'h4-rail'; rail.setAttribute('aria-label', 'หน้าของหนังสือ');
    rail.innerHTML = Array.from({ length: count }, (_, i) => `<button type="button" data-h4-rail="${i + 1}" aria-label="หน้า ${i + 1}">${i + 1}</button>`).join('');
    rail.addEventListener('click', e => { const b = e.target.closest('[data-h4-rail]'); if (b) { sfx('tap'); goPage(+b.dataset.h4Rail); } });
    document.body.appendChild(rail);
    document.documentElement.classList.add('h4-railed');
  }
  function dropRail() { if (rail) rail.remove(); rail = null; document.documentElement.classList.remove('h4-railed'); closeMenu(); stopTimer(); if (aud) aud.pause(); }
  addEventListener('scroll', () => { if (rail && !paintRaf) paintRaf = requestAnimationFrame(paint); }, { passive: true });
  addEventListener('resize', () => { if (rail && !paintRaf) paintRaf = requestAnimationFrame(paint); });
  addEventListener('hashchange', () => { if (!/^#\/book\/hsk4b(\/|$)/.test(location.hash)) dropRail(); });

  /* ---------- the topic menu: the app's own popover, never the system picker ---------- */
  function closeMenu() { if (menu) { menu.remove(); menu = null; } const b = $('#h4MenuB'); if (b) b.setAttribute('aria-expanded', 'false'); }
  function openMenu() {
    if (menu) { closeMenu(); return; }
    const b = $('#h4MenuB'), r = b.getBoundingClientRect();
    menu = document.createElement('div'); menu.className = 'h4-pop'; menu.setAttribute('role', 'menu');
    menu.innerHTML = MENU.map(([id, zh, en]) => `<button type="button" role="menuitem" data-h4-go="${id}"><span class="h4-zh" lang="zh-Hans">${zh}</span><small>${en}</small></button>`).join('');
    document.body.appendChild(menu);
    const w = Math.min(340, innerWidth - 16);
    menu.style.width = w + 'px'; menu.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px'; menu.style.top = (r.bottom + 6) + 'px';
    menu.style.maxHeight = Math.max(160, innerHeight - r.bottom - 20) + 'px';
    b.setAttribute('aria-expanded', 'true');
    menu.addEventListener('click', e => {
      const it = e.target.closest('[data-h4-go]'); if (!it) return;
      const id = it.dataset.h4Go; sfx('tap'); closeMenu();
      const el = id[0] === 'p' ? $('#h4-' + id) : $('#h4-t' + id.slice(1));
      if (el) scrollToEl(el);
    });
  }
  document.addEventListener('pointerdown', e => { if (menu && !e.target.closest('.h4-pop, #h4MenuB')) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

  /* ---------- timer ---------- */
  function stopTimer() { clearInterval(timer); timer = null; }
  function toggleTimer(btn) {
    const st = btn.closest('[data-h4-story]'), n = curLesson, no = st.dataset.h4Story, clk = st.querySelector('[data-h4-clock]');
    if (timer) {
      stopTimer(); const el = +btn.dataset.t0 ? (Date.now() - +btn.dataset.t0) / 1000 : 0;
      btn.textContent = 'อ่านอีกรอบ'; btn.classList.remove('rec');
      const pr = prog(n); pr.st[`r${no}`] = '1'; if (!pr.best[no] || el < pr.best[no]) pr.best[no] = el; save();
      st.querySelector('[data-h4-result]').textContent = `ครั้งนี้ ${clock(el)} · เร็วสุด ${clock(pr.best[no])}`;
      return;
    }
    st.classList.remove('h4-hidden'); const t0 = Date.now(); btn.dataset.t0 = t0; btn.textContent = 'อ่านจบแล้ว — หยุดเวลา'; btn.classList.add('rec');
    timer = setInterval(() => { clk.textContent = clock((Date.now() - t0) / 1000); }, 250);
  }

  /* ---------- audio: the publisher's recordings only ---------- */
  function playTrack(btn) {
    const book = data(); if (!book) return;
    if (!aud) { aud = new Audio(); aud.addEventListener('ended', () => $$('.h4-play.on').forEach(b => b.classList.remove('on'))); }
    const tr = btn.dataset.h4Aud, was = btn.classList.contains('on');
    $$('.h4-play.on').forEach(b => b.classList.remove('on')); aud.pause();
    if (was) return;
    aud.src = `${book.audio}L${tr.split('-')[0]}/${tr}.mp3`; aud.play().then(() => btn.classList.add('on')).catch(() => toast('ยังไม่มีไฟล์เสียงในเครื่องนี้', { icon: 'info' }));
  }

  /* ---------- answers: tap a word then a gap, type, or drag; everything is saved ---------- */
  function setField(el, v) { el.value = v; const k = el.dataset.h4K; if (!k) return; const pr = prog(curLesson); if (v) pr.st[k] = v; else delete pr.st[k]; pr.t = Date.now(); save(); }
  function recount() { const t = $('[data-h4-k="w"]', root()), c = $('[data-h4-count]', root()); if (t && c) c.textContent = `${(t.value.match(/[一-鿿]/g) || []).length} / 140`; }
  function pick(chip) {
    const on = chip.classList.contains('picked'); $$('.h4-chip.picked').forEach(c => c.classList.remove('picked')); picked = null;
    if (!on) { chip.classList.add('picked'); picked = chip; }
  }
  let drag = null;
  const gapAt = e => { const el = document.elementFromPoint(e.clientX, e.clientY); const i = el && el.closest && el.closest('.h4-in'); return i && !i.classList.contains('wide') ? i : null; };
  document.addEventListener('pointerdown', e => { if (!onBook()) return; const c = e.target.closest('[data-h4-chip]'); if (c && !e.button) drag = { chip: c, x: e.clientX, y: e.clientY, ghost: null, id: e.pointerId }; });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return; const g = drag.chip.cloneNode(true); g.className = 'h4-chip h4-ghost'; document.body.appendChild(g); drag.ghost = g; }
    drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
    $$('.h4-in.over').forEach(i => i.classList.remove('over')); const t = gapAt(e); if (t) t.classList.add('over');
    e.preventDefault();
  }, { passive: false });
  function endDrag(e, cancel) {
    if (!drag) return; const d = drag; drag = null; $$('.h4-in.over').forEach(i => i.classList.remove('over'));
    if (!d.ghost) return; d.ghost.remove(); d.chip.dataset.dragged = '1'; setTimeout(() => delete d.chip.dataset.dragged, 80);
    if (cancel) return; const t = gapAt(e); if (t) { setField(t, d.chip.dataset.h4Chip); sfx('tap'); }
  }
  document.addEventListener('pointerup', e => endDrag(e, false));
  document.addEventListener('pointercancel', e => endDrag(e, true));

  /* ---------- events ---------- */
  document.addEventListener('click', e => {
    if (!onBook()) return;
    const q = s => e.target.closest(s);
    if (q('#bkToc')) { e.preventDefault(); e.stopImmediatePropagation(); sfx('tap'); const b = $('#h4MenuB'); if (b) { scrollTo({ top: 0, behavior: 'instant' }); openMenu(); } return; }
    let b;
    if ((b = q('[data-h4-tg]'))) {
      const p = prefs(), k = b.dataset.h4Tg; sfx('tap');
      if (k === 'py') p.py = !p.py; else if (k === 'tr') p.tr = TRS[(TRS.indexOf(p.tr || 'off') + 1) % TRS.length]; else p.sz = SZ[(SZ.indexOf(p.sz || 'md') + 1) % SZ.length];
      save(); applyPrefs(); return;
    }
    if (q('#h4MenuB')) { openMenu(); return; }
    if ((b = q('[data-h4-peek]'))) { const l = b.closest('[data-h4-line]'), on = !l.classList.contains('open'); l.classList.toggle('open', on); b.setAttribute('aria-expanded', on); return; }
    if ((b = q('[data-h4-word]'))) { sfx('tap'); kit.openWordSheet(b.dataset.h4Word, null, data()); return; }
    if ((b = q('[data-h4-aud]'))) { playTrack(b); return; }
    if ((b = q('[data-h4-opt]'))) {
      const g = b.closest('[data-h4-k]'), v = b.dataset.h4Opt, pr = prog(curLesson), k = g.dataset.h4K, same = pr.st[k] === v;
      if (same) delete pr.st[k]; else pr.st[k] = v; pr.t = Date.now(); save();
      $$('.h4-opt', g).forEach(o => { const on = !same && o.dataset.h4Opt === v; o.classList.toggle('on', on); o.setAttribute('aria-checked', on); }); sfx('tap'); return;
    }
    if ((b = q('[data-h4-self]'))) {
      const k = b.dataset.h4Self, v = b.dataset.v, pr = prog(curLesson), same = pr.st[k] === v;
      if (same) delete pr.st[k]; else pr.st[k] = v; pr.t = Date.now(); save();
      $$(`[data-h4-self="${k}"]`).forEach(o => { const on = !same && o.dataset.v === v; o.classList.toggle('on', on); o.setAttribute('aria-pressed', on); }); return;
    }
    if ((b = q('[data-h4-chip]'))) { if (b.dataset.dragged) return; pick(b); return; }
    if ((b = q('.h4-in:not(.wide)'))) { if (picked) { setField(b, picked.dataset.h4Chip); picked.classList.remove('picked'); picked = null; sfx('tap'); } return; }
    if ((b = q('[data-h4-timer]'))) { toggleTimer(b); return; }
    if ((b = q('[data-h4-show]'))) { const st = b.closest('[data-h4-story]'); st.classList.remove('h4-hidden'); const pr = prog(curLesson); pr.st[`r${st.dataset.h4Story}`] = '1'; save(); return; }
  });
  document.addEventListener('input', e => {
    if (!onBook()) return; const el = e.target;
    if (el.matches('input[data-h4-k], textarea[data-h4-k]')) { setField(el, el.value); if (el.dataset.h4K === 'w') recount(); }
  });
  document.addEventListener('keydown', e => {
    if (!onBook() || e.target.id !== 'h4Pg' || e.key !== 'Enter') return;
    e.preventDefault(); const n = parseInt(e.target.value, 10), max = $$('.h4-leaf', root()).length;
    if (n >= 1 && n <= max) { goPage(n); e.target.blur(); } else { e.target.classList.add('bad'); setTimeout(() => e.target.classList.remove('bad'), 500); e.target.value = curPage(); }
  });
  document.addEventListener('focusin', e => { if (e.target.id === 'h4Pg') e.target.select(); });

  /* ---------- draw ---------- */
  const renderMissing = () => `<div class="h4" id="h4Book"><article class="h4-leaf"><p>ยังไม่ได้นำเข้าแพ็กหนังสือ ${zhS('新HSK教程 4下')} · ไปที่ ตั้งค่า → นำเข้า เพื่อใส่ไฟล์ .limupack</p><a class="h4-btn main" href="#/settings">ไปหน้าตั้งค่า</a></article></div>`;
  function renderBook(book) {
    const L = book.lessons[String(curLesson)] || Object.values(book.lessons)[0];
    book.extraWords = book.extraWords || {};
    Object.values(book.lessons).forEach(l => l.texts.forEach(t => t.vocab.concat(t.pn || []).forEach(w => { book.extraWords[w.zh] = book.extraWords[w.zh] || { zh: w.zh, py: w.py, pos: w.pos, en: w.en, th: w.th, tag: 'ศัพท์ในหนังสือ' }; })));
    return `<div class="h4 fs-md" id="h4Book">${bar()}<article class="h4-book" data-lesson="${L.n}">${leaves(book, L)}</article></div>`;
  }
  function draw() {
    const body = $('#bkBody'); stopTimer(); picked = null;
    const book = data();
    if (!book) {
      const c = cat();
      if (c && c.ready) { body.innerHTML = '<div class="h4" id="h4Book"><p class="muted">กำลังโหลดหนังสือ…</p></div>'; window.OFFY_COURSE_API.ensurePack(c).then(d => { if (onBook()) { if (d) draw(); else body.innerHTML = renderMissing(); } }); }
      else body.innerHTML = renderMissing();
      return;
    }
    curLesson = +Object.keys(book.lessons)[0];
    body.innerHTML = renderBook(book);
    $('#bkToc').hidden = false;
    applyPrefs(); recount();
    mountRail($$('.h4-leaf', root()).length);
    scrollTo({ top: 0, behavior: 'instant' });
    paint();
  }

  const show0 = Book.show, render0 = Book.render;
  /* 2026-12-18: VOL. 21 now opens in the course-book reader (js/cbook.js, same look as HSK 3 lesson 1, data/course/hsk4b.js).
     This print-style reader stays in the code but is no longer reached; delete REDIRECT to bring it back. */
  const REDIRECT = true;
  Book.show = function (id) {
    if (id === ID && REDIRECT) { const n = (Router.parse(location.hash).args || [])[1]; Router.replace(`/book/course/4b/${n || 11}`); return; }
    if (id !== ID) dropRail(); return show0.apply(this, arguments);
  };
  Book.render = function () {
    const r = render0.apply(this, arguments);
    $('#v-book').classList.toggle('h4-on', this.id === ID);
    if (this.id === ID) draw();
    return r;
  };
})();
