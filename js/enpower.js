'use strict';
/* =====================================================================
   Library of Limu · new offy v6 — VOL. 20 能源电力专业汉语（基础篇）
   Routes:
     #/book/enpower       → the whole book on one page: cover, 目录, lessons, appendix, back cover
     #/book/enpower/<n>   → the same page, opened at lesson n (/a: at the appendix)
   Answers are saved per lesson (enpower1:L<n>); each lesson is an <article data-lesson>.
   Content: data/course/enpower1.js (gitignored) or an imported .limupack
   (kind "course", id "enpower1"). The tappable-word tokenizer, the word
   sheet for app words and the pack loading come from js/cbook.js.
   ===================================================================== */
(function enpower() {
  const ID = 'enpower', KEY = 'enpower1';
  const kit = window.OFFY_COURSE_KIT;
  if (!kit) return;

  SHELF.push({ id: ID, tag: 'Energy & Power', hz: '能源电力', th: 'ภาษาจีนพลังงานและไฟฟ้า', vol: '20', c: 'blue' });
  BOOK_META[ID] = {
    vol: 'VOL. 20 · Energy & Power', title: '能源电力 ภาษาจีนพลังงานและไฟฟ้า', toc: 0,
    pages: () => ['<div class="ep" id="epRoot"></div>'], labels: ['1']
  };

  let curLesson = null, timer = null, back = null, fromLesson = null;
  let pos = null, settling = false;   // where the reader is; true while a jump is being applied

  const data = () => window.OFFY_COURSE && window.OFFY_COURSE[KEY];
  const cat = () => window.OFFY_COURSE_API.listCatalog().find(c => c.key === KEY);
  const save = () => { if (Store.d) Store.save(); };
  const prefs = () => {
    const c = kit.prefs();
    return c.ep || (c.ep = { py: false, tr: false, lang: 'th', orig: false, sz: 'md' });
  };
  /* toolbar state, remembered on this device: pin = never tuck away while reading, hide = folded up to its tab */
  const BARK = 'offy.epBar';
  const barPrefs = () => { try { return Object.assign({ pin: false, hide: false }, JSON.parse(localStorage.getItem(BARK) || '{}')); } catch (e) { return { pin: false, hide: false }; } };
  const saveBar = p => { try { localStorage.setItem(BARK, JSON.stringify(p)); } catch (e) { } };
  const lessonNo = el => +el.closest('[data-lesson]').dataset.lesson;
  const prog = n => {
    const pr = kit.progOf(`${KEY}:L${n}`);
    const s = pr.st || (pr.st = {});
    s.v = s.v || {}; s.k = s.k || {}; s.r = s.r || {};
    pr.w = pr.w || {};
    return pr;
  };
  const touch = pr => { pr.t = Date.now(); save(); };

  const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四'];
  const LANG_LABEL = { th: 'ไทย', en: 'EN', both: 'ไทย+EN' };
  const SZ_LABEL = { sm: 'ก−', md: 'ก', lg: 'ก+' };

  /* ---------- small builders ---------- */
  const zh = (s, cls) => `<span class="ep-zh${cls ? ' ' + cls : ''}" lang="zh-Hans">${s}</span>`;
  const th = s => `<span class="ep-th" lang="th">${thText(s)}</span>`;
  const en = s => `<span class="ep-en" lang="en">${esc(s)}</span>`;
  /* Thai line breaking: a quoted term or a Chinese run never splits from its quotes */
  function thText(s) {
    return esc(s).replace(/(“[^”]{1,14}”|[㐀-鿿][㐀-鿿\/]{0,7}…?)/g, '<span class="ep-nb">$1</span>');
  }
  const gloss = (a, b) => `${th(a)}${b ? en(b) : ''}`;
  const art = (book, id, label) => `<span class="ep-art" role="img" aria-label="${esc(label)}">${(book.art || {})[id] || ''}</span>`;
  const reveal = (id, label, html) => `<button type="button" class="ep-reveal" data-ep-reveal="${id}" aria-expanded="false">${label}</button>
    <div class="ep-answer" id="${id}" hidden>${html}</div>`;
  const tag = label => `<h3 class="ep-tag">${zh(label)}</h3>`;
  const badge = (icon, label, sub) => `<div class="ep-badge-row"><h4 class="ep-badge"><i class="ep-badge-ic ep-ic-${icon}" aria-hidden="true"></i>${zh(label)}</h4><small>${sub}</small></div>`;

  /* skyline of the chapter banner: cooling towers, pylon, city blocks, pump jack */
  const SKYLINE = `<svg class="ep-skyline" viewBox="0 0 240 60" aria-hidden="true" fill="currentColor">
    <path d="M4 60V44h10V30h4v14h6V36h4v8h8V60zM40 60c4-10 4-22 2-30h14c-2 8-2 20 2 30zM60 60c3-8 3-18 1-25h11c-2 7-2 17 1 25z"/>
    <path d="M100 4h2l12 56h-3l-3-12h-14l-3 12h-3zm1 8-4 16h8zm-5 20-2 12h14l-2-12z"/>
    <path d="M86 14h30v2H86zm4 12h22v2H90z"/>
    <path d="M134 60V26h14v34zm17 0V16h12v44zm15 0V34h10v26z"/>
    <path d="M190 60l10-30 4 0 10 30h-4l-8-22-8 22zM184 30l38-10 2 6-38 8z"/>
  </svg>`;

  /* ---------- Chinese text with the marks printed in the book ---------- */
  const retok = html => html.replace(/class="cb-tok( is-nw)?"/g, 'class="ep-tok"');
  function markText(text, matcher) {
    const open = { '*': false, '_': false, '~': false };
    const TAG = { '*': ['<b>', '</b>'], '_': ['<u class="ep-u">', '</u>'], '~': ['<u class="ep-wavy">', '</u>'] };
    const runs = String(text).split(/([*_~])/);
    const stack = [];
    let out = '';
    runs.forEach(r => {
      if (r in open) {
        if (!open[r]) { out += TAG[r][0]; stack.push(r); }
        else { out += TAG[r][1]; stack.pop(); }
        open[r] = !open[r];
      } else if (r) out += retok(matcher.tokenize(r));
    });
    return out;
  }
  const plain = s => String(s).replace(/[*_~]/g, '');

  function para(p, matcher) {
    return `<div class="ep-line${p.sp ? ' ep-said' : ''}">
      <div class="ep-py">${esc(p.py)}</div>
      <p class="ep-zh ep-text" lang="zh-Hans">${p.sp ? `<span class="ep-sp">${esc(p.sp)}：</span>` : ''}${markText(p.zh, matcher)}<button type="button" class="ep-peek" data-ep-peek aria-label="ดูพินอินและคำแปลบรรทัดนี้" aria-expanded="false">译</button></p>
      <div class="ep-tr">${gloss(p.th, p.en)}</div>
    </div>`;
  }

  /* ---------- vocabulary tables: corrected Thai, with the printed one behind a switch ---------- */
  const levelChip = w => {
    const hit = w.app && kit.getWord(w.app);
    return hit && +hit.lvl ? `<span class="ep-lv">HSK ${+hit.lvl >= 7 ? '7–9' : +hit.lvl}</span>` : '';
  };
  /* the book's footer, placed after the last thing printed on that page */
  let FOOT = '', FIRST = 1;
  const folio = n => !n ? '' : `<p class="ep-folio" data-page="${n}" aria-label="หน้า ${n} ในเล่ม">${n === FIRST ? '' : FOOT}<b>${n}</b></p>`;

  /* columns in the printed order: word, pinyin, part of speech, English, Thai last */
  const vocabTable = list => `<div class="ep-table" role="table">${list.map(w => `<div class="ep-row" role="row">
      <button type="button" class="ep-word ep-zh" lang="zh-Hans" data-cbw="${esc(w.zh)}" ${w.app ? `data-cbapp="${esc(w.app)}"` : ''}>${esc(w.zh)}</button>
      <span class="ep-wpy">${esc(w.py)}</span>
      <span class="ep-pos">${w.pos ? zh(esc(w.pos)) : ''}${levelChip(w)}</span>
      <span class="ep-mean ep-mean-en">${en(w.en)}${w.enBook ? `<span class="ep-orig">อังกฤษในเล่ม: ${esc(w.enBook)}</span>` : ''}</span>
      <span class="ep-mean ep-mean-th">${th(w.th)}${w.thBook ? `<span class="ep-orig">ในเล่มพิมพ์ว่า: ${esc(w.thBook)}<br>${esc(w.why)}</span>` : ''}</span>
    </div>${folio(w.folio)}`).join('')}</div>`;

  function grammarCard(g, matcher) {
    return `<div class="ep-gram">
      <h5 class="ep-gram-h">${g.num}. ${zh(esc(g.title))}</h5>
      <p class="ep-exp">${zh(esc(g.zh))}</p>
      <p class="ep-exp ep-exp-en">${esc(g.en)}${g.enBook ? `<span class="ep-orig">ในเล่มพิมพ์ว่า: ${esc(g.enBook)}</span>` : ''}</p>
      <p class="ep-exp ep-exp-th" lang="th">${thText(g.th)}<span class="ep-orig">ในเล่มพิมพ์ว่า: ${esc(g.thBook)}</span></p>
      <ol class="ep-egs">${g.ex.map(e => `<li>${para(e, matcher)}${folio(e.folio)}</li>`).join('')}</ol>
      ${g.gid ? `<a class="ep-bridge" href="#/book/grammar/${esc(g.gid)}">ใน Grammar Book: ${zh(esc(g.gname))} ${ic('arrow-r')}</a>` : ''}
    </div>${folio(g.folio)}`;
  }

  function textSection(book, t, matcher, pr) {
    const passage = t.paras.map(p => para(p, matcher) + folio(p.folio)).join('');
    const chars = (t.paras.map(p => plain(p.zh)).join('').match(/[一-鿿]/g) || []).length;
    const best = (pr.best || {})[t.n], done = pr.st.r[t.n];
    const body = !t.timed ? passage : `<div class="ep-story${done ? '' : ' ep-hidden'}" data-ep-story="${t.n}" data-chars="${chars}">
        <div class="ep-timer">
          <button type="button" class="ep-btn main" data-ep-timer>เริ่มจับเวลาอ่าน</button>
          <b data-ep-clock>0:00</b><span class="ep-muted">${chars} ตัวอักษร</span>
          <span class="ep-result" data-ep-result>${best ? `เร็วสุด ${clock(best)}` : ''}</span>
        </div>
        <div class="ep-wait"><p>บทอ่านถูกซ่อนไว้ กด “เริ่มจับเวลาอ่าน” แล้วจึงเริ่มอ่าน</p>
          <button type="button" class="ep-btn" data-ep-show>อ่านโดยไม่จับเวลา</button></div>
        <div class="ep-passage">${passage}</div></div>`;
    return `<section class="ep-sec" id="ep-t${t.n}">${tag(t.zh)}<small class="ep-sub">${esc(t.th)}</small>
      ${body}${t.fig ? `<figure class="ep-fig">${art(book, t.fig[0], t.fig[1])}<figcaption lang="zh-Hans">${esc(t.fig[1])}</figcaption></figure>` : ''}
      ${badge('pen', '汉语生词', 'คำศัพท์ (แตะคำเพื่อเปิดความหมาย)')}${vocabTable(t.vocab)}
      ${t.spec.length ? badge('book', '专业词汇', 'ศัพท์เฉพาะทาง') + vocabTable(t.spec) : ''}
      ${t.grammar.length ? badge('pin', '语法点', 'ไวยากรณ์') + t.grammar.map(g => grammarCard(g, matcher)).join('') : ''}
    </section>`;
  }

  /* ---------- exercises: one field type, one checker ---------- */
  const field = (key, ans, label, cls = '') => `<input type="text" class="ep-in ${cls}" data-k="${key}" data-ans="${esc(ans)}" aria-label="${esc(label)}" autocomplete="off" autocapitalize="off" spellcheck="false">`;
  const chip = (value, label, extra = '') => `<button type="button" class="ep-chip" data-chip="${esc(value)}" ${extra}>${label}</button>`;
  const choice = (key, ans, opts, label) => `<span class="ep-choice" role="group" aria-label="${esc(label)}" data-k="${key}" data-ans="${esc(ans)}">${opts.map(([v, l]) => `<button type="button" data-val="${esc(v)}" aria-pressed="false">${l}</button>`).join('')}</span>`;
  const actions = (name, extraHtml = '') => `<div class="ep-actions"><button type="button" class="ep-btn main" data-ep-check="${name}">ตรวจคำตอบ</button><button type="button" class="ep-btn" data-ep-reset="${name}">ล้างข้อนี้</button><span class="ep-result" data-ep-score></span></div>${extraHtml}`;
  const h1 = (zhT, thT) => `<h4 class="ep-h1">${zh(zhT)}<small>${thT}</small></h4>`;
  const h2 = (zhT, thT) => `<h5 class="ep-h2">${zh(zhT)}<small>${thT}</small></h5>`;
  const L4 = ['A', 'B', 'C', 'D'];

  /* why the key is right and the other options are not: written for the app, shown only once that item has been checked */
  function whyBox(x, key, label = 'ทำไม?') {
    const w = (x.why || {})[key]; if (!w) return '';
    const right = x.match && key.startsWith('mt') ? Object.fromEntries(x.match.right) : {};
    const body = `<p class="ep-why-src">คำอธิบายที่ทำเพิ่มสำหรับแอป (ไม่ได้อยู่ในเล่ม)</p>
      <div class="ep-why-yes">${th(w.th)}${en(w.en)}</div>
      <p class="ep-why-h">ทำไมตัวอื่นไม่ใช่</p>
      <ul>${w.no.map(([o, a, b]) => `<li><b lang="zh-Hans">${esc(right[o] ? `${o}. ${right[o]}` : o)}</b>${th(a)}${en(b)}</li>`).join('')}</ul>`;
    return `<div class="ep-why" data-why="${key}" hidden>${reveal(`ep-why-${key.replace('.', '-')}`, label, body)}</div>`;
  }
  const whyList = (x, g, n) => Array.from({ length: n }, (_, i) => whyBox(x, `${g}.${i}`, `ทำไม ข้อ ${i + 1}?`)).join('');
  function exercises(book, x, pr) {
    const tf = `<div class="ep-group" data-group="tf">${h2('（一）听录音，判断对错。', 'ฟังแล้วตัดสินว่าภาพตรงกับคำที่ได้ยินหรือไม่')}
      <div class="ep-pics">${x.listenTF.pics.map(([id, label], i) => `<div class="ep-pic ep-item">${art(book, id, label)}
        <div class="ep-pic-foot"><b>${i + 1}.</b>${choice(`tf.${i}`, x.listenTF.ans[i], [['√', '√'], ['×', '×']], `ข้อ ${i + 1} ${label}`)}</div></div>`).join('')}</div>
      ${reveal('ep-script1', 'สคริปต์สำหรับคนอ่านให้ฟัง', `<p class="ep-warn">ถ้าจะฝึกฟังเอง อย่าอ่านส่วนนี้</p><ol class="ep-zh" lang="zh-Hans">${x.listenTF.script.map(s => `<li>${esc(s)}</li>`).join('')}</ol>`)}
      ${actions('tf')}${whyList(x, 'tf', x.listenTF.ans.length)}</div>${folio((x.folios || {}).tf)}`;

    const lp = x.listenPick;
    const pick = `<div class="ep-group" data-group="lp">${h2('（二）听录音，选择听到的词语。', 'ฟังประโยคแล้วเลือกคำที่ได้ยิน')}
      <div class="ep-picks">${lp.items.map((opts, i) => `<div class="ep-pick ep-item"><b>${i + 1}.</b>${choice(`lp.${i}`, lp.ans[i], opts.map((o, j) => [L4[j], `${L4[j]}. ${zh(esc(o))}`]), `ข้อ ${i + 1}`)}${whyBox(x, `lp.${i}`)}</div>`).join('')}</div>
      ${reveal('ep-script2', 'สคริปต์สำหรับคนอ่านให้ฟัง', `<p class="ep-warn">ถ้าจะฝึกฟังเอง อย่าอ่านส่วนนี้</p><ol class="ep-zh" lang="zh-Hans">${lp.script.map(s => `<li>${esc(s)}</li>`).join('')}</ol>`)}
      ${actions('lp')}</div>${folio((x.folios || {}).lp)}`;

    const F = x.folios || {};
    const p = x.pinyin, sets = !x.cloze ? [] : Array.isArray(x.cloze) ? x.cloze : [x.cloze];
    const py = !p ? '' : `<div class="ep-group" data-group="py">${h2(p.zh || '（一）连连看，选择对应拼音。', p.th || 'ลากพินอินไปวางให้ตรงคำ (หรือแตะพินอินแล้วแตะช่อง พิมพ์เองก็ได้)')}
      ${!p.pics ? '' : `<div class="ep-pics">${p.pics.map(([id, label], i) => `<div class="ep-pic">${art(book, id, label)}<div class="ep-pic-foot"><b>图${i + 1}</b></div></div>`).join('')}</div>`}
      <div class="ep-bank">${p.bank.map(v => chip(v, esc(v))).join('')}</div>
      <div class="ep-pairs">${p.words.map((w, i) => `<label class="ep-pair ep-item">${zh(esc(w), 'ep-pair-w')}${field(`py.${i}`, p.ans[i], `${p.pics ? 'รูป' : 'พินอิน'}ของ ${w}`)}</label>`).join('')}</div>
      ${actions('py')}${whyList(x, 'py', p.words.length)}</div>${folio((x.folios || {}).py)}`;

    // with several word banks the numbering runs on, as in the book; keys cz, cz2… keep lesson 1's saved answers
    let from = 0;
    const cloze = sets.map((c, k) => {
      const g = k ? `cz${k + 1}` : 'cz', start = from + 1;
      from += c.items.length;
      return `<div class="ep-group" data-group="${g}">${k ? '' : h2(c.zh || (p ? '（二）选词填空。' : '选词填空。'), 'เลือกคำเติมช่องว่าง')}
      <div class="ep-bank">${c.bank.map((w, i) => chip(w, `${String.fromCharCode(65 + i)}. ${zh(esc(w))}`)).join('')}</div>
      <ol class="ep-list" start="${start}">${c.items.map(([a, b, ans], i) => `<li class="ep-item">${zh(esc(a))}<span class="ep-br">（${field(`${g}.${i}`, ans, `ข้อ ${start + i}`, 'ep-blank')}）</span>${zh(esc(b))}${whyBox(x, `${g}.${i}`)}</li>`).join('')}</ol>
      ${actions(g)}</div>${folio(c.folio)}`;
    }).join('');

    // pick the right line for a short exchange: letters into the blank side of each dialogue
    const rp = x.reply;
    const reply = !rp ? '' : `<div class="ep-group" data-group="rp">${h2(rp.zh, rp.th)}
      <div class="ep-bank ep-bank-col">${rp.bank.map(([v, s]) => chip(v, `<b>${v}.</b> ${zh(esc(s))}`)).join('')}</div>
      <ol class="ep-list">${rp.items.map(([a, b, ans], i) => `<li class="ep-item">${zh(esc(a)).replace(/\n/g, '<br>')}${field(`rp.${i}`, ans, `คำตอบข้อ ${i + 1}`, 'ep-letter')}${zh(esc(b)).replace(/\n/g, '<br>')}<span class="ep-echo" data-echo="rp.${i}" lang="zh-Hans"></span>${whyBox(x, `rp.${i}`)}</li>`).join('')}</ol>
      ${actions('rp')}</div>`;

    const complete = !x.complete ? '' : `<div class="ep-group">${h2('（一）用所给的词语完成下列句子和对话。', 'ใช้คำในวงเล็บเติมประโยคและบทสนทนาให้สมบูรณ์')}
      <ol class="ep-list">${x.complete.map((c, i) => `<li class="ep-item ep-cm">${c.lead ? `<p>${zh(esc(c.lead))}</p>` : ''}<p>${zh(esc(c.pre || ''))}<span class="ep-gap" aria-hidden="true">________</span>${zh(esc(c.post || ''))}（${zh(esc(c.word))}）</p>
        <textarea class="ep-ta" rows="1" lang="zh-Hans" data-w="cm${i}" aria-label="คำตอบข้อ ${i + 1}" placeholder="เติมส่วนที่ขาด…">${esc(pr.w['cm' + i] || '')}</textarea>
        ${reveal(`ep-cm-${i}`, 'ดูตัวอย่างจากเฉลยในเล่ม', `${zh(esc(c.sample))} ${th(c.th)}`)}</li>${c.folio ? `</ol>${folio(c.folio)}<ol class="ep-list" start="${i + 2}">` : ''}`).join('')}</ol></div>`;

    const order = `<div class="ep-group" data-group="or">${h2(x.complete ? '（二）完成句子。' : '（一）完成句子。', 'แตะคำตามลำดับเพื่อเรียงเป็นประโยค (ลากไปที่บรรทัด หรือพิมพ์เองก็ได้)')}
      <ol class="ep-list">${x.order.map((o, i) => `<li class="ep-item" data-ep-order>
        <div class="ep-bank ep-bank-local">${o.parts.map(w => chip(w, zh(esc(w)), 'data-append="1"')).join('')}</div>
        <div class="ep-write-row">${field(`or.${i}`, o.ans.concat(o.alt || []).join('|'), `ประโยคข้อ ${i + 1}`, 'ep-long')}<button type="button" class="ep-undo" data-ep-undo aria-label="ลบคำล่าสุด">⌫</button></div>
        <div class="ep-key" hidden>เฉลยในเล่ม: ${zh(esc(o.ans.join(' / ')))} ${th(o.th)}</div>${whyBox(x, `or.${i}`)}</li>`).join('')}</ol>
      ${actions('or')}</div>${folio(F.or)}`;

    // an open writing task from the book: nothing to mark, only the book's sample to compare
    const fr = x.free;
    const free = !fr ? '' : `<div class="ep-group">${h2(fr.zh, fr.th)}
      <textarea class="ep-ta" rows="4" lang="zh-Hans" data-w="free" aria-label="คำตอบของคุณ" placeholder="เขียนคำตอบ…">${esc(pr.w.free || '')}</textarea>
      ${fr.sample ? reveal('ep-free', fr.label || 'ดูตัวอย่างจากเฉลยในเล่ม', `${zh(esc(fr.sample))} ${th(fr.sampleTh)}`) : '<p class="ep-muted">ข้อนี้ในเล่มไม่มีเฉลย (เขียนว่า 略)</p>'}</div>`;

    const m = x.match;
    const match = !m ? '' : `<div class="ep-group" data-group="mt">${h2('（二）连一连。', 'จับคู่ครึ่งประโยค: ใส่ตัวอักษร F–J')}
      <div class="ep-bank ep-bank-col">${m.right.map(([v, s]) => chip(v, `<b>${v}.</b> ${zh(esc(s))}`)).join('')}</div>
      <ol class="ep-list">${m.left.map(([v, s], i) => `<li class="ep-item">${v}. ${zh(esc(s))}<span class="ep-br">—${field(`mt.${i}`, m.ans[i], `คู่ของ ${v}`, 'ep-letter')}</span><span class="ep-echo" data-echo="mt.${i}" lang="zh-Hans"></span>${whyBox(x, `mt.${i}`)}</li>`).join('')}</ol>
      ${actions('mt')}</div>`;

    const t2 = x.talk;
    const pics = x.pictureSay.length;
    const say = `${!pics ? '' : h2(t2 ? '（一）看图说句子。' : '看图说句子。', 'ดูภาพแล้วใช้คำที่ให้แต่งประโยค (พูดออกเสียง แล้วจดไว้)')}
      ${x.pictureSay.map((s, i) => `<div class="ep-say">
        <div class="ep-say-pic"><b>${i + 1}.</b>${art(book, s.pic, s.alt)}</div>
        <div class="ep-say-body"><div class="ep-bank ep-bank-local">${s.words.map(w => chip(w, zh(esc(w)), 'data-append="1"')).join('<span class="ep-slashsep">/</span>')}</div>
          <textarea class="ep-ta" rows="2" lang="zh-Hans" data-w="say${i}" aria-label="ประโยคของภาพที่ ${i + 1}" placeholder="แต่งประโยคของคุณ…">${esc(pr.w['say' + i] || '')}</textarea>
          ${reveal(`ep-say-${i}`, 'ดูตัวอย่างจากเฉลยในเล่ม', `${zh(esc(s.sample))} ${th(s.th)}`)}</div></div>`).join('')}
      ${!t2 ? '' : `${h2((pics ? '（二）' : '') + t2.zh, t2.th)}
      ${!t2.words ? '' : `<div class="ep-bank">${t2.words.map(w => chip(w, zh(esc(w)), 'data-append="1"')).join('')}</div>`}
      <textarea class="ep-ta" rows="4" lang="zh-Hans" data-w="talk" aria-label="คำตอบของคุณ" placeholder="พูดออกเสียง แล้วจดประเด็นไว้…">${esc(pr.w.talk || '')}</textarea>
      ${t2.sample ? reveal('ep-talk', 'ดูแนวคำตอบจากเฉลยในเล่ม', `${zh(esc(t2.sample))} ${th(t2.sampleTh)}`) : '<p class="ep-muted">ข้อนี้ในเล่มไม่มีเฉลย (เขียนว่า 略)</p>'}`}${folio(F.end)}`;

    return `<section class="ep-sec" id="ep-ex">${tag('练习')}
      ${h1('一、听一听', 'ฟัง')}<p class="ep-note">เล่มนี้ยังไม่มีไฟล์เสียงในแอป ให้คนอื่นอ่านสคริปต์ให้ฟัง</p>${tf}${pick}
      ${h1('二、读一读', 'อ่าน')}${py}${cloze}${reply}
      ${h1('三、写一写', 'เขียน')}${complete}${order}${match}${free}
      ${h1('四、说一说', 'พูด')}${say}
      <div class="ep-actions ep-end"><button type="button" class="ep-btn" data-ep-redo>ล้างคำตอบทั้งบท</button></div>
    </section>`;
  }

  /* ---------- review lesson (第十四课): numbered tasks instead of texts ---------- */
  function review(book, lesson, matcher, pr) {
    const script = (id, list) => reveal(id, 'สคริปต์สำหรับคนอ่านให้ฟัง', `<p class="ep-warn">ถ้าจะฝึกฟังเอง อย่าอ่านส่วนนี้</p><ol class="ep-zh" lang="zh-Hans">${list.map(x => `<li>${esc(x).replace(/\n/g, '<br>')}</li>`).join('')}</ol>`);
    const gap = str => zh(esc(str).replace(/__([A-D])__/g, '<span class="ep-slot">$1</span>').replace(/（）/g, '（　　）'));
    const marks = [['√', '√'], ['×', '×']];
    // one numbered question with options to tap
    const mc = (key, i, it) => `<li class="ep-item ep-mc"><p>${gap(it.q)}</p>${choice(key, it.ans, it.opts ? it.opts.map((o, j) => [L4[j], `${L4[j]}. ${zh(esc(o))}`]) : (it.letters ? it.letters.map(v => [v, v]) : marks), `ข้อ ${i + 1}`)}</li>`;
    // lists are split where a page of the book ends, keeping the numbering
    const list = (items, draw) => `<ol class="ep-list">${items.map((it, i) => draw(it, i) + (it.folio ? `</ol>${folio(it.folio)}<ol class="ep-list" start="${i + 2}">` : '')).join('')}</ol>`;
    const BODY = {
      picpick: (b, g) => `<div class="ep-pics ep-abc">${b.pics.map(([id, label], i) => `<div class="ep-pic"><b>${'ABCDE'[i]}.</b>${art(book, id, label)}</div>`).join('')}</div>
        <div class="ep-picks">${b.ans.map((a, i) => `<div class="ep-pick ep-item"><b>${i + 1}.</b>${choice(`${g}.${i}`, a, [...'ABCDE'].map(v => [v, v]), `ข้อ ${i + 1}`)}</div>`).join('')}</div>
        ${script(`${g}-s`, b.script)}${actions(g)}`,
      tf: (b, g) => `<div class="ep-example">${b.example.map(x => `<p>${zh(esc(x))}</p>`).join('')}</div>
        ${list(b.items, (it, i) => mc(`${g}.${i}`, i, it))}${script(`${g}-s`, b.script)}${actions(g)}`,
      mc: (b, g) => `${list(b.items, (it, i) => mc(`${g}.${i}`, i, it))}${actions(g)}`,
      cloze: (b, g) => `<div class="ep-bank">${b.bank.map((w, i) => chip(w, `${'ABCDE'[i]}. ${zh(esc(w))}`)).join('')}</div>
        ${list(b.items, ([a, c, ans], i) => `<li class="ep-item">${zh(esc(a))}<span class="ep-br">（${field(`${g}.${i}`, ans, `ข้อ ${i + 1}`, 'ep-blank')}）</span>${zh(esc(c))}</li>`)}${actions(g)}`,
      reply: (b, g) => `<div class="ep-bank ep-bank-col">${b.bank.map(([v, x]) => chip(v, `<b>${v}.</b> ${zh(esc(x))}`)).join('')}</div>
        ${list(b.items, (it, i) => `<li class="ep-item">${zh(esc(it.q))}<span class="ep-br"><br>${b.lead || 'B：'}${field(`${g}.${i}`, it.ans, `คำตอบข้อ ${i + 1}`, 'ep-letter')}</span><span class="ep-echo" data-echo="${g}.${i}" lang="zh-Hans"></span></li>`)}${actions(g)}`,
      write: (b, g) => list(b.items, (it, i) => `<li class="ep-item ep-cm"><p>${zh(esc(it.q))}</p><textarea class="ep-ta" rows="${b.rows || 2}" lang="zh-Hans" data-w="${g}w${i}" aria-label="คำตอบข้อ ${i + 1}" placeholder="เขียนคำตอบ…">${esc(pr.w[g + 'w' + i] || '')}</textarea></li>`) + '<p class="ep-muted">ข้อนี้ในเล่มไม่มีเฉลย (เขียนว่า 略)</p>',
      order: (b, g) => `${list(b.items, (o, i) => `<li class="ep-item" data-ep-order>
        <div class="ep-bank ep-bank-local">${o.parts.map(w => chip(w, zh(esc(w)), 'data-append="1"')).join('')}</div>
        <div class="ep-write-row">${field(`${g}.${i}`, o.ans.join('|'), `ประโยคข้อ ${i + 1}`, 'ep-long')}<button type="button" class="ep-undo" data-ep-undo aria-label="ลบคำล่าสุด">⌫</button></div>
        <div class="ep-key" hidden>เฉลยในเล่ม: ${zh(esc(o.ans.join(' / ')))} ${th(o.th)}</div></li>`)}${actions(g)}`,
      read: (b, g) => `${b.passages.map(p => `${p.title ? `<h5 class="ep-h2">${zh(esc(p.title))}</h5>` : ''}<div class="ep-passage">${p.paras.map(x => para(x, matcher) + folio(x.folio)).join('')}</div>
        ${list(p.items, (it, i) => mc(`${g}.${p.from + i}`, i, it))}`).join('')}${actions(g)}`
    };
    return lesson.review.map((b, i) => `<section class="ep-sec" id="ep-r${i}">${h1(b.zh, b.th)}
      <div class="ep-group" data-group="${b.group || 'r' + i}">${BODY[b.k](b, b.group || 'r' + i)}</div>${folio(b.folio)}</section>`).join('')
      + '<div class="ep-actions ep-end"><button type="button" class="ep-btn" data-ep-redo>ล้างคำตอบทั้งบท</button></div>';
  }

  /* ---------- pages that are not lessons: front matter, contents, appendices ----------
     One card for each printed page, holding what that page holds. An upright screen gets an upright page
     with the book's proportions; a wide screen lays the same page out sideways. */
  const PAGE_TH = { board: 'คณะผู้เรียบเรียง', cip: 'หน้าข้อมูลการพิมพ์', preface: 'คำนำ',
    a2: 'บทฟังและเฉลย', a3: 'แนวคำตอบกิจกรรมอุ่นเครื่อง', a4: 'เฉลยแบบฝึกหัด' };
  const RUNHEAD = '能源电力专业汉语（基础篇）';
  /** o: no = printed number, name = footer text, head = running head on a left-hand page, plain = a page that opens a part (number only) */
  const sheet = (body, o = {}) => `<div class="ep-sheet${o.cls ? ' ' + o.cls : ''}"${o.id ? ` id="${o.id}"` : ''}>
    ${o.head ? `<p class="ep-runhead">${zh(RUNHEAD)}</p>` : ''}<div class="ep-body">${body}</div>
    ${o.no ? `<p class="ep-folio" data-page="${o.no}" aria-label="หน้า ${o.no} ในเล่ม">${o.plain ? '' : `<span>${zh(o.name)}</span>`}<b>${o.no}</b></p>` : ''}</div>`;

  /** pages.txt block → html of each printed page */
  function printedPages(book, key) {
    const out = [];
    let html = '', rows = [], cells = [];
    const flush = () => {
      if (rows.length) html += `<dl class="ep-credits">${rows.map(([k, v]) => `<dt>${zh(esc(k))}</dt><dd class="ep-zh" lang="zh-Hans">${esc(v)}</dd>`).join('')}</dl>`;
      if (cells.length) html += `<table class="ep-cells ep-zh" lang="zh-Hans">${cells.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
      rows = []; cells = [];
    };
    ((book.pages || {})[key] || []).forEach(([k, ...v]) => {
      if (k === 'row') { rows.push(v); return; }
      if (k === 'cells') { cells.push(v); return; }
      flush();
      if (k === 'h1') html += h1(esc(v[0]), PAGE_TH[key]);
      else if (k === 'h2' || k === 'h3') html += `<h5 class="ep-${k === 'h2' ? 'h2' : 'h3'} ep-zh" lang="zh-Hans">${esc(v[0])}</h5>`;
      else if (k === 'col') html += v[0] === '[[' ? '<div class="ep-cols"><div>' : v[0] === '||' ? '</div><div>' : '</div></div>';
      else if (k === 'folio') { out.push({ no: v[0], html }); html = ''; }
      else if (k === 'th') html += `<div class="ep-tr">${th(v[0])}</div>`;
      else html += `<p class="ep-print ep-zh${k === 'right' ? ' ep-right' : ''}" lang="zh-Hans">${esc(v[0])}</p>`;
    });
    flush();
    if (html) out.push({ no: 0, html });
    return out;
  }
  /** a block whose pages are numbered: preface and appendices 2–4 */
  const paged = (book, key, id, cls, name) => `<section class="ep-sec ep-leaf ep-leaf-${key} ${cls}" id="${id}" data-paged>${printedPages(book, key).map((p, i) =>
    sheet(p.html, { no: p.no, name, plain: i === 0, head: p.no % 2 === 0 && i > 0 })).join('')}</section>`;
  const single = (book, key) => `<section class="ep-sec ep-leaf ep-leaf-${key}" id="ep-${key}">${sheet(printedPages(book, key).map(p => p.html).join(''))}</section>`;

  const titlePage = () => `<section class="ep-sec ep-leaf ep-leaf-title" id="ep-title">${sheet(`<div class="ep-title">
      <h4 class="ep-zh" lang="zh-Hans">能源电力<br>专业汉语</h4>
      <div class="ep-title-sub"><span lang="zh-Latn">NENGYUAN DIANLI<br>ZHUANYE HANYU</span><b class="ep-zh" lang="zh-Hans">基础篇</b></div>
      <p class="ep-zh" lang="zh-Hans">主　编　宋倩倩　卢丛媚　秦　静　吴玥儇</p>
      <p class="ep-press ep-zh" lang="zh-Hans"><b>暨南大学出版社</b><small>JINAN UNIVERSITY PRESS</small>中国・广州</p></div>`)}</section>`;
  const colophon = () => `<section class="ep-sec ep-leaf ep-leaf-colophon" id="ep-colophon">${sheet(`<div class="ep-colophon ep-zh" lang="zh-Hans">
      <p>出版人：阳　翼</p><p>策划编辑：姚晓莉</p><p>责任编辑：姚晓莉　梁玮浈</p><p>责任校对：王燕丽</p><p>责任印制：周一丹　郑玉婷</p><p>封面设计：艺榜文化</p></div>`)}</section>`;
  const renderFront = book => `<article class="ep-page ep-book" id="ep-pre">${single(book, 'board')}${titlePage()}${single(book, 'cip')}${paged(book, 'preface', 'ep-preface', '', '前言')}</article>`;

  /* appendix 1 as printed: two tables that run on over 21 pages */
  const A1_HEAD = [['词语', 'Word/Phrase'], ['拼音', 'Pinyin'], ['词性', 'Part of Speech'], ['英文翻译', 'Meaning in English'], ['泰文翻译', 'Meaning in Thai'], ['课号', 'Lesson']];
  const A1_AGAIN = [133, 147, 149, 152];   // pages whose table head is not marked （续上表）
  function a1Pages(book) {
    const last = { vocab: 0, spec: 0 };
    const table = (rows, kind, page) => {
      const pos = kind === 'vocab', cols = pos ? 6 : 5;
      const head = A1_HEAD.filter((c, i) => pos || i !== 2);
      return `${A1_AGAIN.includes(page) && !(kind === 'vocab' && page !== 133) ? '' : `<p class="ep-again ep-zh" lang="zh-Hans">（续上表）</p>`}
        <table class="ep-glos ${pos ? 'ep-glos-v' : 'ep-glos-s'}"><thead><tr>${head.map(([a, b]) => `<th>${zh(a)}<small>${b}</small></th>`).join('')}</tr></thead><tbody>${rows.map(w => {
        const mark = w.n !== last[kind] ? `<tr class="ep-lessonrow"><th colspan="${cols}">${zh(`第${CN[w.n]}课`)}</th></tr>` : '';
        last[kind] = w.n;
        return `${mark}<tr><td><button type="button" class="ep-word ep-zh" lang="zh-Hans" data-cbw="${esc(w.zh)}" ${w.app ? `data-cbapp="${esc(w.app)}"` : ''}>${esc(w.zh)}</button></td>
          <td class="ep-wpy">${esc(w.py)}</td>${pos ? `<td class="ep-zh" lang="zh-Hans">${esc(w.pos)}</td>` : ''}
          <td lang="en">${esc(w.en)}${w.enBook ? `<span class="ep-orig">ในเล่ม: ${esc(w.enBook)}</span>` : ''}</td>
          <td lang="th">${thText(w.th)}${w.thBook ? `<span class="ep-orig">ในเล่ม: ${esc(w.thBook)}<br>${esc(w.why)}</span>` : ''}</td>
          <td class="ep-atc">${w.at}</td></tr>`;
      }).join('')}</tbody></table>`;
    };
    return (book.app1 || []).map((p, i) => {
      let body = i === 0 ? h1(zh('附录1　汉语生词及专业词汇总表'), 'ตารางคำศัพท์ทั้งเล่ม') + tag('汉语生词') : '';
      if (p.vocab.length) body += table(p.vocab, 'vocab', p.page);
      if (p.page === 147) body += tag('专业词汇');
      if (p.spec.length) body += table(p.spec, 'spec', p.page);
      return sheet(body, { no: p.page, name: '附录1　汉语生词及专业词汇总表', plain: i === 0, head: p.page % 2 === 0 });
    }).join('');
  }

  function renderBack(book) {
    return `
      <article class="ep-page ep-book" id="ep-app">
        <section class="ep-sec ep-leaf ep-c1" id="ep-a1" data-paged>${a1Pages(book)}</section>
        ${paged(book, 'a2', 'ep-a2', 'ep-c2', '附录2　听力原文及答案')}
        ${paged(book, 'a3', 'ep-a3', 'ep-c3', '附录3　课前热身参考答案')}
        ${paged(book, 'a4', 'ep-a4', 'ep-c4', '附录4　练习参考答案')}
        ${colophon()}
        <section class="ep-sec" id="ep-cov">${h1('封底', 'ปกหลัง')}
          <div class="ep-plate">${art(book, 'back_cover', 'ปกหลังของหนังสือ 能源电力专业汉语 基础篇')}</div></section>
      </article>`;
  }

  /* ---------- lesson + contents ---------- */
  function renderLesson(book, lesson) {
    const pr = prog(lesson.n);
    const nw = lesson.texts.flatMap(t => t.vocab.concat(t.spec));
    const matcher = kit.matcher(book, { sections: [{ type: 'text', newWords: nw }] });
    const w = lesson.warmup;
    FIRST = lesson.first || 1;
    FOOT = `<span>${zh(`第${CN[lesson.n]}课　${esc(lesson.titleZh)}`)}</span>`;
    const q = (n, o, id) => `<div class="ep-q"><p>${n}. ${zh(esc(o.zh))}</p><div class="ep-tr">${gloss(o.th, o.en)}</div>
      ${reveal(id, 'ดูแนวคำตอบ', `${zh(esc(o.ans))} ${th(o.ansTh)}`)}</div>`;
    // element ids repeat from lesson to lesson, so each lesson's get its own prefix
    return `
      <p class="ep-flag">${zh(esc(book.titleZh))}</p>
      <article class="ep-page ep-lesson" data-lesson="${lesson.n}" id="ep-l${lesson.n}">
        <header class="ep-banner">${SKYLINE}<h2>${zh(`第${CN[lesson.n]}课`)}<b class="ep-zh" lang="zh-Hans">${esc(lesson.titleZh)}</b></h2>
          <small>${esc(lesson.titlePy)} · ${esc(lesson.titleTh)}</small></header>
        ${lesson.review ? review(book, lesson, matcher, pr) : `        <p class="ep-note">พินอินและคำแปลของบทอ่าน บทสนทนา และประโยคตัวอย่าง ทำเพิ่มสำหรับแอป (ไม่ได้อยู่ในเล่ม) กด “译” เพื่อดูทีละบรรทัด</p>
        <section class="ep-sec" id="ep-warm">${tag('热身')}
          ${q(1, w.q1, 'ep-wq1')}
          <div class="ep-pics">${w.pics.map(([id, label]) => `<div class="ep-pic">${art(book, id, label)}</div>`).join('')}</div>
          ${w.q2 ? q(2, w.q2, 'ep-wq2') : ''}
          ${w.table ? `<table class="ep-cells ep-fill ep-zh" lang="zh-Hans"><tr>${w.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${[0, 1, 2].map(r => `<tr>${w.table.head.map((h, c) => `<td><textarea class="ep-ta" rows="1" data-w="wt${r}${c}" aria-label="${esc(h)} แถว ${r + 1}">${esc(pr.w[`wt${r}${c}`] || '')}</textarea></td>`).join('')}</tr>`).join('')}</table>
          ${reveal('ep-wtable', 'ดูแนวคำตอบ', w.table.rows.map(x => `<p>${zh(esc(x.join('｜')))}</p>`).join(''))}` : ''}
          ${folio(w.folio)}
        </section>
        ${lesson.texts.map(t => textSection(book, t, matcher, pr)).join('')}
        ${exercises(book, lesson.ex, pr)}`}
      </article>`.replace(/(\sid="|data-ep-reveal=")(?!ep-l\d)/g, `$1L${lesson.n}-`);
  }

  const lessonNos = book => Object.keys(book.lessons).map(Number).sort((a, b) => a - b);
  /** lessons not made yet, as short ranges: 2–10 */
  const ranges = ns => ns.reduce((out, n) => { const last = out[out.length - 1]; if (last && last[1] === n - 1) last[1] = n; else out.push([n, n]); return out; }, [])
    .map(([a, b]) => a === b ? `${a}` : `${a}–${b}`).join(', ');

  /* what the printed contents lists under each lesson: [课文一, 课文二, 课文三, 练习] pages; warm-up is on the lesson's first page */
  const TOC_PAGES = { 1: [1, 3, 6, 8], 2: [11, 14, 16, 18], 3: [21, 24, 27, 29], 4: [32, 34, 37, 39], 5: [43, 46, 48, 50], 6: [54, 56, 59, 61],
    8: [71, 73, 75, 77], 9: [80, 82, 85, 87], 10: [91, 93, 96, 98], 11: [101, 103, 105, 106], 12: [109, 112, 114, 115], 13: [118, 120, 122, 124] };
  function renderToc(book) {
    const row = (to, label, page, ready, sub) => `<li class="${sub ? 'ep-toc-sub' : 'ep-toc-main'}"><button type="button" class="ep-toc" ${ready ? `data-ep-to="${to}"` : 'data-ep-soon'}>${zh(label)}<i></i><span class="ep-toc-pg">${page}</span></button></li>`;
    // every entry in printed order, then cut where the printed columns end
    const all = [row('ep-preface', '前言', 1, true)];
    book.toc.forEach(t => {
      const ready = !!(t.ready && book.lessons[t.n]), l = `ep-l${t.n}`, p = TOC_PAGES[t.n];
      all.push(row(l, `第${CN[t.n]}课　${esc(t.zh)}`, t.page, ready));
      if (!p) return;
      all.push(row(`L${t.n}-ep-warm`, '热身', t.page, ready, true));
      ['课文一', '课文二', '课文三'].forEach((x, i) => all.push(row(`L${t.n}-ep-t${i + 1}`, x, p[i], ready, true)));
      all.push(row(`L${t.n}-ep-ex`, '练习', p[3], ready, true));
    });
    all.push(row('ep-a1', '附录1　汉语生词及专业词汇总表', 133, true), row('ep-a2', '附录2　听力原文及答案', 154, true),
      row('ep-a3', '附录3　课前热身参考答案', 164, true), row('ep-a4', '附录4　练习参考答案', 167, true));
    // first entry of each of the four printed columns
    const at = label => all.findIndex(x => x.includes(label));
    const second = at('data-ep-to="L4-ep-ex"'), third = at('data-ep-to="L9-ep-t2"'), fourth = at('data-ep-to="L12-ep-t1"');
    const col = list => `<ol>${list.join('')}</ol>`;
    const page = (a, b, o) => sheet(`${o.banner ? `<header class="ep-banner ep-banner-toc">${SKYLINE}<h2><b class="ep-zh" lang="zh-Hans">目　录</b></h2></header>` : ''}<div class="ep-toc2">${col(a)}${col(b)}</div>`, o);
    return `<article class="ep-page ep-book" id="ep-toc"><section class="ep-sec ep-leaf">
        ${page(all.slice(0, second), all.slice(second, third), { banner: true, no: 1, name: '目录', plain: true })}
        ${page(all.slice(third, fourth), all.slice(fourth), { no: 2, name: '目录', head: true })}
      </section></article>`;
  }

  function renderBook(book) {
    const st = prefs();
    const parts = [];
    let gap = [];
    const flush = () => { if (gap.length) parts.push(`<p class="ep-gapnote">บทที่ ${ranges(gap)} ยังไม่ได้ทำ</p>`); gap = []; };
    book.toc.forEach(t => {
      if (!book.lessons[t.n]) { gap.push(t.n); return; }
      flush();
      parts.push(renderLesson(book, book.lessons[t.n]));
    });
    flush();
    return `<div class="ep fs-${st.sz}${st.py ? ' show-py' : ''}${st.tr ? ' show-tr' : ''}${st.orig ? ' show-orig' : ''}" id="epBook" data-lang="${st.lang}">
      <div class="ep-cover" id="ep-front">
        <div class="ep-plate">${art(book, 'front_cover', 'ปกหน้าของหนังสือ 能源电力专业汉语 基础篇')}</div>
      </div>
      <div class="ep-bar${barPrefs().hide ? ' away' : ''}" role="toolbar" aria-label="เครื่องมือการอ่าน">
        <button type="button" class="ep-ctrl" data-ep-to="ep-toc">${ic('chev-l')} ${zh('目录')}</button>
        <form class="ep-jumpgrp" data-ep-pageform autocomplete="off">
          <input class="ep-ctrl ep-pgno" data-ep-pageno type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" enterkeyhint="go" placeholder="หน้า" aria-label="พิมพ์เลขหน้าแล้วกดไป">
          <select class="ep-ctrl" data-ep-jump aria-label="ไปที่หัวข้อ"></select>
        </form>
        <span class="ep-grow"></span>
        <button type="button" class="ep-ctrl ep-ico js-theme" data-ep-theme aria-label="สลับธีมสว่าง/มืด" title="ธีม">${ic(currentTheme() === 'dark' ? 'sun' : 'moon')}</button>
        <button type="button" class="ep-ctrl ep-ico${barPrefs().pin ? ' on' : ''}" data-ep-pin aria-pressed="${!!barPrefs().pin}" aria-label="ล็อกแถบไว้ ไม่ให้ซ่อนเอง" title="ล็อกแถบ">${ic('pin')}</button>
        <button type="button" class="ep-ctrl ep-tog${st.py ? ' on' : ''}" data-ep-toggle="py" aria-pressed="${!!st.py}">${ic(st.py ? 'eye' : 'eye-off')}<span>พินอิน</span></button>
        <button type="button" class="ep-ctrl ep-aa" data-ep-pop aria-haspopup="dialog" aria-expanded="false" aria-label="ตั้งค่าการอ่าน"><b>Aa</b><span>การอ่าน</span>${ic('chev-d')}</button>
        <div class="ep-pop" role="dialog" aria-label="ตั้งค่าการอ่าน" hidden>
          <div class="ep-pop-row"><div class="ep-pop-lbl">คำแปล</div>
            <div class="ep-seg" role="group" aria-label="คำแปล">${[['off', 'ปิด'], ['th', 'ไทย'], ['en', 'EN'], ['both', 'ไทย+EN']].map(([v, t]) => `<button type="button" data-ep-set="tr:${v}" class="${(st.tr ? st.lang : 'off') === v ? 'on' : ''}" aria-pressed="${(st.tr ? st.lang : 'off') === v}">${t}</button>`).join('')}</div></div>
          <div class="ep-pop-row"><div class="ep-pop-lbl">ขนาดตัวอักษร</div>
            <div class="ep-seg" role="group" aria-label="ขนาดตัวอักษร">${[['sm', 'เล็ก', 12], ['md', 'กลาง', 15], ['lg', 'ใหญ่', 18]].map(([v, t, px]) => `<button type="button" data-ep-set="sz:${v}" class="${st.sz === v ? 'on' : ''}" aria-pressed="${st.sz === v}"><span style="font-size:${px}px">ก</span> ${t}</button>`).join('')}</div></div>
          <button type="button" class="ep-pop-sw${st.orig ? ' on' : ''}" data-ep-toggle="orig" aria-pressed="${!!st.orig}">
            <span><b>ข้อความที่พิมพ์ในเล่ม</b><small>แสดงจุดที่เล่มพิมพ์ต่างจากฉบับที่แก้แล้ว</small></span><i class="ep-sw-track"></i></button>
        </div>
      </div>
      ${renderFront(book)}${renderToc(book)}
      ${parts.join('')}
      ${renderBack(book)}
    </div>`;
  }

  const renderMissing = () => `<div class="ep"><article class="ep-page"><p>ยังไม่ได้นำเข้าแพ็กหนังสือ ${zh('能源电力专业汉语')} ลงในเครื่องนี้<br>นำเข้าไฟล์ <code>.limupack</code> ได้ในหน้าตั้งค่า</p>
    <button type="button" class="ep-btn main" data-ep-settings>ไปตั้งค่า</button></article></div>`;

  /* ---------- answers ---------- */
  const root = () => $('#epBook');
  const clean = s => String(s || '').normalize('NFC').toLowerCase().replace(/[\s，。！？、；：,.!?;:'’"“”（）()]/g, '');
  const toneless = s => clean(s).normalize('NFD').replace(/[̀-ͯ]/g, '');

  function setValue(el, v) {
    if (el.matches('.ep-choice')) {
      el.dataset.value = v;
      $$('button', el).forEach(b => { const on = b.dataset.val === v; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); });
    } else el.value = v;
    echo(el);
  }
  const getValue = el => el.matches('.ep-choice') ? (el.dataset.value || '') : el.value;
  const unmark = el => { el.classList.remove('ok', 'bad'); const it = el.closest('.ep-item'); if (it) { it.classList.remove('ok', 'bad'); const k = it.querySelector('.ep-key'); if (k) k.hidden = true; } const w = el.dataset.k && el.closest('.ep-group')?.querySelector(`[data-why="${el.dataset.k}"]`); if (w) w.hidden = true; };
  function echo(el) {
    const sec = el.closest('[data-lesson]');
    const out = el.dataset.k && sec && sec.querySelector(`[data-echo="${el.dataset.k}"]`);
    if (!out) return;
    const v = String(el.value || '').trim().toUpperCase();
    const c = $$('.ep-chip', el.closest('.ep-group')).find(b => b.dataset.chip.toUpperCase() === v);
    out.textContent = c ? c.querySelector('.ep-zh').textContent : '';
  }
  function store(el) {
    const pr = prog(lessonNo(el));
    const v = getValue(el);
    if (v) pr.st.v[el.dataset.k] = v; else delete pr.st.v[el.dataset.k];
    touch(pr);
    unmark(el);
    const g = el.closest('.ep-group');
    if (g) { g.querySelector('[data-ep-score]').textContent = ''; delete pr.st.k[g.dataset.group]; }
  }
  /* a chip that already sits in an answer is dimmed (it can still be used again) */
  function dimUsed() {
    const r = root(); if (!r) return;
    $$('.ep-group', r).forEach(g => {
      const vals = $$('.ep-in', g).map(i => i.value);
      $$('.ep-chip', g).forEach(c => {
        let used;
        if (c.dataset.append) {
          // 「不」appears twice in one sentence: the n-th copy dims only once the word is there n times
          const own = c.closest('[data-ep-order]').querySelector('.ep-in').value;
          const nth = $$('.ep-chip', c.parentElement).filter(o => o.dataset.chip === c.dataset.chip).indexOf(c) + 1;
          used = own.split(c.dataset.chip).length - 1 >= nth;
        } else used = vals.some(v => v.trim().toUpperCase() === c.dataset.chip.toUpperCase());
        c.classList.toggle('used', used);
      });
    });
  }

  function check(sec, name) {
    const g = sec.querySelector(`[data-group="${name}"]`);
    let ok = 0, n = 0, tones = 0, empty = 0;
    $$('[data-ans]', g).forEach(el => {
      const val = getValue(el), answers = el.dataset.ans.split('|');
      const right = answers.some(a => clean(a) === clean(val));
      n++; if (right) ok++; if (!val.trim()) empty++;
      if (!right && name === 'py' && val.trim() && answers.some(a => toneless(a) === toneless(val))) tones++;
      el.classList.toggle('ok', right); el.classList.toggle('bad', !right && !!val.trim());
      const it = el.closest('.ep-item');
      if (it) { it.classList.toggle('ok', right); it.classList.toggle('bad', !right && !!val.trim()); const k = it.querySelector('.ep-key'); if (k) k.hidden = right || !val.trim(); }
    });
    $$('[data-why]', g).forEach(w => { const f = g.querySelector(`[data-k="${w.dataset.why}"]`); w.hidden = !f || !String(getValue(f)).trim(); });
    g.querySelector('[data-ep-score]').textContent = `ได้ ${ok} / ${n}${empty ? ` · ยังไม่ตอบ ${empty}` : ''}${tones ? ` · ${tones} ข้อสะกดถูกแต่วรรณยุกต์ยังไม่ถูก` : ''}${name === 'or' && ok < n - empty ? ' · เรียงแบบอื่นอาจถูกได้ ให้เทียบกับเฉลย' : ''}`;
    return ok === n;
  }

  function restore(sec) {
    const pr = prog(+sec.dataset.lesson);
    Object.entries(pr.st.v).forEach(([k, v]) => { const el = sec.querySelector(`[data-k="${k}"]`); if (el) setValue(el, v); });
    Object.keys(pr.st.k).forEach(name => { if (sec.querySelector(`[data-group="${name}"]`)) check(sec, name); });
  }

  /* ---------- carry, tap and drag ---------- */
  const TARGET = '.ep-in, .ep-ta';
  let picked = null, drag = null, justDragged = false;

  function setPicked(chipEl) {
    picked = chipEl ? chipEl.dataset.chip : null;
    const r = root(); if (!r) return;
    r.classList.toggle('picking', !!picked);
    $$('.ep-chip', r).forEach(c => c.classList.toggle('on', c === chipEl));
    $$('.ep-in, .ep-ta', r).forEach(f => { f.readOnly = !!picked; });   // no keyboard while carrying
  }
  function put(target, word, append) {
    if (append || target.matches('.ep-ta')) target.value += word;
    else target.value = word;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    sfx('pop');
  }
  /* a chip only goes into its own exercise */
  const scopeOf = el => el.closest('[data-ep-order]') || el.closest('.ep-say') || el.closest('.ep-group');
  const targetAt = e => {
    const n = document.elementFromPoint(e.clientX, e.clientY), t = n && n.closest(TARGET);
    return t && drag && scopeOf(t) === scopeOf(drag.el) ? t : null;
  };
  function endDrag() {
    if (!drag) return;
    if (drag.ghost) drag.ghost.remove();
    if (drag.over) drag.over.classList.remove('over');
    cancelAnimationFrame(drag.raf);
    drag = null;
  }
  /* long exercises on a phone: the page follows when a chip is dragged near the top or bottom edge */
  function edgeScroll() {
    if (!drag || !drag.ghost) return;
    const bar = root().querySelector('.ep-bar').getBoundingClientRect().bottom;
    const d = drag.cy < bar + 40 ? -9 : drag.cy > innerHeight - 70 ? 9 : 0;
    if (d) scrollBy({ top: d, behavior: 'instant' });
    drag.raf = requestAnimationFrame(edgeScroll);
  }

  const onBook = () => Book.id === ID;
  const bk = $('#bkBody');
  bk.addEventListener('pointerdown', e => {
    const c = onBook() && e.target.closest('.ep-chip');
    if (!c || e.button) return;
    endDrag(); justDragged = false;
    drag = { el: c, x: e.clientX, y: e.clientY };
    try { c.setPointerCapture(e.pointerId); } catch (err) { }
  });
  bk.addEventListener('pointermove', e => {
    if (!drag) return;
    drag.cy = e.clientY;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      setPicked(null);
      drag.ghost = document.createElement('div');
      drag.ghost.className = 'ep-ghost';
      drag.ghost.textContent = drag.el.dataset.chip;
      document.body.appendChild(drag.ghost);
      drag.raf = requestAnimationFrame(edgeScroll);
    }
    drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -130%)`;
    const t = targetAt(e);
    if (drag.over !== t) { if (drag.over) drag.over.classList.remove('over'); if (t) t.classList.add('over'); drag.over = t; }
  });
  bk.addEventListener('pointerup', e => {
    if (!drag) return;
    if (drag.ghost) {
      const t = targetAt(e);
      if (t) put(t, drag.el.dataset.chip, !!drag.el.dataset.append);
      justDragged = true;
    }
    endDrag();
  });
  bk.addEventListener('pointercancel', endDrag);
  bk.addEventListener('keydown', e => {
    if (picked && e.key === 'Enter' && e.target.matches(TARGET)) { e.preventDefault(); put(e.target, picked); setPicked(null); }
    else if (picked && e.key === 'Escape') { e.stopPropagation(); setPicked(null); }
  });

  /* ---------- reading timer ---------- */
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function stopTimer() {
    if (!timer) return;
    clearInterval(timer.tick);
    timer.card.classList.remove('ep-reading');
    const r = root(); if (r) r.classList.remove('timing');
    const b = timer.card.querySelector('[data-ep-timer]'); if (b) b.textContent = 'เริ่มจับเวลาอ่าน';
    timer = null;
  }
  function toggleTimer(btn) {
    const card = btn.closest('[data-ep-story]'), out = card.querySelector('[data-ep-clock]');
    if (timer && timer.card === card) {
      const sec = Math.max(1, Math.round((Date.now() - timer.t0) / 1000));
      stopTimer();
      btn.textContent = 'จับเวลาใหม่';
      out.textContent = clock(sec);
      const chars = +card.dataset.chars, real = sec >= chars / 12;   // faster than 720 字/นาที is not a real read
      card.querySelector('[data-ep-result]').textContent = real ? `${Math.round(chars / sec * 60)} ตัว/นาที` : 'สั้นเกินไป ไม่บันทึก';
      if (real) {
        const pr = prog(lessonNo(card)), n = card.dataset.epStory;
        pr.st.r[n] = 1; pr.best = pr.best || {};
        if (!pr.best[n] || sec < pr.best[n]) pr.best[n] = sec;
        touch(pr);
      }
      return;
    }
    stopTimer();
    card.classList.remove('ep-hidden');
    card.classList.add('ep-reading');
    root().classList.add('timing');
    $$('.ep-line.open', card).forEach(l => l.classList.remove('open'));
    btn.textContent = 'อ่านจบแล้ว';
    out.textContent = '0:00';
    const t0 = Date.now();
    timer = { card, t0, tick: setInterval(() => { if (!out.isConnected) return stopTimer(); out.textContent = clock((Date.now() - t0) / 1000); }, 500) };
    card.scrollIntoView({ block: 'start' });
  }

  /* jumps must clear the toolbar, whatever its height is */
  let barWatch = null;
  function fitBar() {
    const r = root(), bar = r && r.querySelector('.ep-bar');
    if (barWatch) barWatch.disconnect();
    if (!bar) return;
    barWatch = new ResizeObserver(() => r.style.setProperty('--ep-top', `${(parseFloat(getComputedStyle(bar).top) || 8) + bar.offsetHeight + 8}px`));
    barWatch.observe(bar);
  }

  /* extra (not in the app dictionary) words: a small sheet with the book's gloss — no invented level */
  function openWord(book, zhWord, appId) {
    const ex = !appId && book.extraWords && book.extraWords[zhWord];
    if (!ex) { kit.openWordSheet(zhWord, appId, book); return; }
    sfx('tap');
    Sheet.open(`<div class="ep-sheet"><div class="ep-sheet-zh" lang="zh-Hans">${esc(ex.zh)}</div><div class="ep-sheet-py">${esc(ex.py)}</div>
      <p lang="th">${thText(ex.th)}</p><p lang="en">${esc(ex.en)}</p><small>คำจากตารางในหนังสือ (ยังไม่มีในคลังคำของแอป)</small></div>`,
      '<button type="button" class="btn primary" data-ep-close>ปิด</button>');
    $('#sheetFoot').onclick = e => { if (e.target.closest('[data-ep-close]')) Sheet.close(); };
  }

  /* ---------- where the reader is, and the page rail ----------
     One column down the right edge with every printed page of the book, like the word library's A–Z.
     When there are more numbers than the screen holds, the column scrolls and keeps the current one in view. */
  let rail = null, railRaf = 0, railFor = null, railOn = null, railHeld = false;
  const bookOpen = () => /^#\/book\/enpower(\/|$)/.test(location.hash) && !!root();
  function dropRail() { if (barTab) { barTab.remove(); barTab = null; } if (widthRO) { widthRO.disconnect(); widthRO = null; } anchor = null; if (rail) rail.remove(); rail = null; topsC = null; cvMap = null; clearTimeout(cvTimer); cvTodo.clear(); railFor = null; railOn = null; railHeld = false; document.documentElement.classList.remove('ep-railed'); }
  const under = () => parseFloat(getComputedStyle(root()).getPropertyValue('--ep-top')) || 70;
  const topOf = el => Math.max(0, el.getBoundingClientRect().top + scrollY - under());
  function goTo(id) {
    let el = document.getElementById(id); if (!el) return;
    if (cvTodo.size) cvNow(el.closest('.ep-lesson, #ep-app'));
    const t = el.querySelector('.ep-sheet') || el;   // a part made of pages: land on its first page
    let y = t.getBoundingClientRect().top + scrollY;
    const m = cvMap && cvMap.anchors[id];
    if (m && !t.getClientRects().length) { const a = document.getElementById(m[0]); if (a) y = a.getBoundingClientRect().top + scrollY + m[1]; }
    scrollTo({ top: Math.max(0, y - under()), behavior: 'instant' });
    paint();
  }
  /** the lesson being read, 'a' for the appendix, null above the first lesson */
  function current() {
    const line = scrollY + under() + 40;
    let cur = null;
    for (const [y, v] of tops().secs) { if (y > line) break; cur = v; }
    return cur;
  }
  /* section and page positions are measured once per page height, not on every scroll frame (that made touch scrolling stall) */
  let topsC = null;
  function tops() {
    if (cvMap) {
      const at = {};
      const secs = cvMap.arts.map(a => { const y = a.getBoundingClientRect().top + scrollY; at[a.id] = y; return [y, a.dataset.lesson ? +a.dataset.lesson : 'a']; });
      return { secs, pages: cvMap.pages.map(q => q && at[q[0]] + q[1]) };
    }
    const H = document.documentElement.scrollHeight, n = rail ? rail.children.length : 0;
    if (topsC && topsC.h === H && topsC.n === n && topsC.w === innerWidth) return topsC;
    const secs = $$('[data-lesson], #ep-app', root()).map(el => [el.getBoundingClientRect().top + scrollY, el.dataset.lesson ? +el.dataset.lesson : 'a']);
    const pages = rail ? [...rail.children].map(b => {
      const sec = document.getElementById(b.dataset.in); if (!sec) return null;
      return (sec.dataset.lesson || 'paged' in sec.dataset) ? pageTop(+b.dataset.epPage, sec) : topOf(sec);
    }) : [];
    return (topsC = { h: H, n, w: innerWidth, secs, pages });
  }
  /** where page n of a lesson begins: right after the footer of page n − 1 (a footer inside a still-hidden story counts from the story's end) */
  function pageTop(n, sec) {
    const own = sec.querySelector(`.ep-sheet > .ep-folio[data-page="${n}"]`);
    if (own) return topOf(own.parentElement);
    let el = sec.querySelector(`.ep-folio[data-page="${n - 1}"]`);
    if (el && !el.getClientRects().length) el = el.closest('.ep-story');
    return el ? Math.max(0, el.getBoundingClientRect().bottom + scrollY - under()) : topOf(sec);
  }
  /* ---------- keeping the page light ----------
     All 14 lessons live on one page (≈43,000 elements, ≈6.6 MB of pictures). A lesson far from the screen is skipped by the browser
     (content-visibility), sized to what it measured when everything was shown, so page positions and the rail stay exact. */
  let cvMap = null, cvTimer = 0;
  const CVSUP = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('content-visibility', 'auto') && !/[?&]nocv\b/.test(location.search);   // else: the same job done by hand (.ep-far)
  let cvBusy = false;
  /** measure every lesson — or only `only` (one lesson whose content just changed: an answer checked), the rest keeping their sizes */
  function fitCV(only, now) {
    if (!only) cvTimer = 0;
    if (!bookOpen() || !rail) return;
    if (!now && cvBusy) { setTimeout(() => fitCV(only), 300); return; }
    if (!now && railHeld) { setTimeout(() => fitCV(only), 400); return; }
    const all = $$('.ep-lesson, #ep-app', root());
    const part = !!(only && cvMap && only.isConnected && all.includes(only));
    const arts = part ? [only] : all;
    // what the reader is looking at must stay put even if the measuring finds the skipped lessons a little taller (a font arriving late)
    let keep = null;   // the lesson the reader is in: if the lessons above it turn out taller, move along with it
    for (const a of all) { if (a.getBoundingClientRect().top <= under() + 24) keep = a; else break; }
    const keepTop = keep ? keep.getBoundingClientRect().top : 0;
    arts.forEach(a => a.classList.remove('ep-cv', 'ep-far'));
    const top = new Map(), anchors = part ? cvMap.anchors : {};
    if (part) Object.keys(anchors).forEach(k => { if (anchors[k][0] === only.id) delete anchors[k]; });
    arts.forEach(a => {
      const r = a.getBoundingClientRect(), cs = getComputedStyle(a), y0 = r.top + scrollY, f = k => parseFloat(cs[k]) || 0;
      top.set(a, y0);
      a.style.setProperty('--cv-full', Math.round(r.height) + 'px');
      a.style.setProperty('--cv-h', Math.max(0, Math.round(r.height - f('paddingTop') - f('paddingBottom') - f('borderTopWidth') - f('borderBottomWidth'))) + 'px');
      [a, ...$$('[id]', a)].forEach(el => { const t = el.querySelector('.ep-sheet') || el; anchors[el.id] = [a.id, t.getBoundingClientRect().top + scrollY - y0]; });
    });
    const pages = [...rail.children].map((b, i) => {
      const sec = document.getElementById(b.dataset.in), a = sec && sec.closest('.ep-lesson, #ep-app'); if (!a) return null;
      if (part && a !== only) return cvMap.pages[i];
      const y = (sec.dataset.lesson || 'paged' in sec.dataset) ? pageTop(+b.dataset.epPage, sec) : topOf(sec);
      return [a.id, y - top.get(a)];
    });
    arts.forEach(a => cvTodo.delete(a));
    cvMap = { arts: all, anchors, pages, sig: cvSig() };
    if (!cvTodo.size) cvSave(all, anchors, pages); else cvGuessRest();
    if (keep && keep.isConnected) { const d = keep.getBoundingClientRect().top - keepTop; if (Math.abs(d) > 1) scrollTo({ top: scrollY + d, behavior: 'instant' }); }
    topsC = null;
    if (!CVSUP) { updateFar(); return; }
    /* Chrome gives a skipped lesson the size it had the last time it was PAINTED (content-visibility: auto remembers it, whatever the CSS says).
       Switching the lessons off and on again inside one task never paints them, so the old, stale sizes came back and every re-measure
       moved the page by thousands of pixels. Let one frame paint everything, then skip again. */
    cvBusy = true;
    const keepTop2 = keep && keep.isConnected ? keep.getBoundingClientRect().top : 0, sy2 = scrollY;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      cvBusy = false;
      if (!bookOpen() || !rail) return;
      arts.forEach(a => a.classList.add('ep-cv'));
      // (not after a jump or a scroll in between: that place is the reader's now)
      if (keep && keep.isConnected && Math.abs(scrollY - sy2) < 2) { const d = keep.getBoundingClientRect().top - keepTop2; if (Math.abs(d) > 1) scrollTo({ top: scrollY + d, behavior: 'instant' }); }
      topsC = null;
    }));
  }
  /* what to measure again: 'all'; 'changed' = all, but only if the width, a reading setting or the content changed
     (a tap on the theme or pin button changes nothing); or one lesson element */
  let cvAll = false, cvChanged = false;
  const cvOne = new Set();
  const refitCV = (what = 'all') => {
    if (what === 'changed') cvChanged = true; else if (what && what.nodeType === 1) cvOne.add(what); else cvAll = true;
    clearTimeout(cvTimer);
    cvTimer = setTimeout(() => {
      const all = cvAll || !cvMap || (cvChanged && cvMap.sig !== cvSig()), one = [...cvOne];
      cvAll = cvChanged = false; cvOne.clear();
      if (all && CVSUP && cvMap) {   // lesson by lesson, never the whole book at once
        // sizes saved for the new width or setting may go straight on: the line being read stays where it is
        const el = anchor && anchor.el.isConnected && anchor.el.getClientRects().length ? anchor.el : null, t = el && el.getBoundingClientRect().top;
        if (cvRestore()) { if (el) { const d = el.getBoundingClientRect().top - t; if (Math.abs(d) > 1) scrollTo({ top: scrollY + d, behavior: 'instant' }); } }
        else { cvMap.arts.forEach(a => cvTodo.add(a)); cvQueue(); }
      }
      else if (all) fitCV(); else one.forEach((a, i) => setTimeout(() => fitCV(a), i * 120));
    }, 450);
  };
  /* Nothing saved for this width and these settings (a first open, a turned iPad, a new font size): the lessons start
     skipped at a guessed height and are measured one at a time in idle moments, the one nearest the reader first.
     A jump into a lesson not measured yet measures that one first. Laying the whole book out at once froze the first
     open for 1.3 s on a fast computer (several seconds on a phone); one lesson is ~20 ms. */
  const cvTodo = new Set();
  let cvIdle = 0, cvScrollAt = 0;
  const cvBase = a => (a.id === 'ep-app' ? 0.8 * a.textContent.length : 6000 + 2 * a.getElementsByTagName('*').length) * 786 / Math.max(240, innerWidth - 34);
  function cvGuess() {
    if (!CVSUP || !rail) return false;
    const arts = $$('.ep-lesson, #ep-app', root());
    arts.forEach(a => { const h = Math.round(cvBase(a)); a.style.setProperty('--cv-h', h + 'px'); a.style.setProperty('--cv-full', h + 'px'); a.classList.add('ep-cv'); cvTodo.add(a); });
    cvMap = { arts, anchors: {}, pages: [...rail.children].map(() => null), sig: cvSig() };
    topsC = null;
    cvQueue();
    return true;
  }
  /** the guesses for the lessons not measured yet, scaled by how the measured ones compare (only below the screen: nothing read moves) */
  function cvGuessRest() {
    let m = 0, g = 0;
    cvMap.arts.forEach(a => { if (!cvTodo.has(a) && a.id !== 'ep-app') { m += a.getBoundingClientRect().height; g += cvBase(a); } });
    if (!m || !g) return;
    const k = m / g, vh = innerHeight;
    cvTodo.forEach(a => { if (a.id !== 'ep-app' && a.getBoundingClientRect().top > vh) { const h = Math.round(cvBase(a) * k) + 'px'; a.style.setProperty('--cv-h', h); a.style.setProperty('--cv-full', h); } });
  }
  function cvQueue() {
    if (cvIdle || !cvTodo.size) return;
    cvIdle = typeof requestIdleCallback === 'function' ? requestIdleCallback(cvNext, { timeout: 1200 }) : setTimeout(cvNext, 120);
  }
  function cvNext() {
    cvIdle = 0;
    if (!bookOpen() || !rail || !cvMap) { cvTodo.clear(); return; }
    if (cvBusy || railHeld || settling || document.hidden || performance.now() - cvScrollAt < 300) { cvIdle = setTimeout(() => { cvIdle = 0; cvQueue(); }, 300); return; }
    let best = null, bd = Infinity;
    const vh = innerHeight;
    for (const a of cvTodo) {
      if (!a.isConnected) { cvTodo.delete(a); continue; }
      const r = a.getBoundingClientRect(), d = r.top > vh ? r.top - vh : r.bottom < 0 ? -r.bottom : 0;
      if (d < bd) { bd = d; best = a; }
    }
    if (best) fitCV(best);
    cvQueue();
  }
  /* Chrome keeps the layout of a lesson that was on screen and is skipped again, and every later layout of the page walks
     through it: after reading a while, each scroll step, tap or answer cost ~15 ms more (60 ms on a phone). Taking the
     lesson's box away and back (display) drops that; its size stays (remembered), so nothing moves. Lessons well away only. */
  const cvLeft = new Set(), cvFresh = new WeakSet();
  let cvLeftJob = 0;
  document.addEventListener('contentvisibilityautostatechange', e => {
    const a = e.target;
    if (!CVSUP || !a.classList || !a.classList.contains('ep-cv')) return;
    if (!e.skipped) { cvFresh.delete(a); return; }
    if (cvFresh.has(a)) return;
    cvLeft.add(a);
    if (!cvLeftJob) cvLeftJob = typeof requestIdleCallback === 'function' ? requestIdleCallback(cvForget, { timeout: 2000 }) : setTimeout(cvForget, 500);
  }, true);
  function cvForget() {
    cvLeftJob = 0;
    const vh = innerHeight, fa = document.activeElement, list = [];
    cvLeft.forEach(a => {
      if (!a.isConnected || !a.classList.contains('ep-cv') || (fa && fa !== document.body && a.contains(fa))) return;
      const r = a.getBoundingClientRect(); if (r.bottom < -vh || r.top > 2 * vh) list.push(a);
    });
    cvLeft.clear();
    if (!list.length) return;
    list.forEach(a => { a.style.display = 'none'; cvFresh.add(a); });
    getComputedStyle(list[0]).display;
    list.forEach(a => { a.style.display = ''; });
  }
  /** a lesson that is not measured yet, measured right now (before a jump into it) */
  function cvNow(a) { if (a && cvTodo.has(a) && CVSUP && cvMap) fitCV(a, true); }
  /* The measuring above lays the whole book out at once: ≈1.3 s on a fast computer, several seconds on a phone, every time
     the book opened. What it finds is kept per screen width, reading settings and content (its text length: an answer
     shown changes it), so opening the book again puts the saved sizes on straight away and lays nothing out.
     Only on opening: after that, a lesson that has been on screen keeps its painted size (see above), so changes measure. */
  const CV_KEY = 'offy.ep.cv';
  let cvCached = false;
  function cvSig() {
    const r = root(); if (!r) return '';
    const cls = r.className.split(/\s+/).filter(c => /^(fs-|show-)/.test(c)).sort().join(' ');
    // the answers kept for each lesson (what restore() puts back, and what checking shows): a different set is a different page
    const ans = $$('[data-lesson]', r).map(s => { const st = prog(+s.dataset.lesson).st; return JSON.stringify(st).length; }).join('.');
    return `${innerWidth}|${cls}|${ans}|${rail ? rail.children.length : 0}`;
  }
  function cvSave(arts, anchors, pages) {
    let all; try { all = JSON.parse(localStorage.getItem(CV_KEY)) || {}; } catch (e) { all = {}; }
    all[cvSig()] = { t: Date.now(), arts: arts.map(a => [a.id, a.style.getPropertyValue('--cv-full'), a.style.getPropertyValue('--cv-h')]), anchors, pages: pages.map(q => q && [q[0], Math.round(q[1])]) };
    Object.keys(all).sort((a, b) => all[b].t - all[a].t).slice(8).forEach(k => delete all[k]);
    try { localStorage.setItem(CV_KEY, JSON.stringify(all)); } catch (e) { }
  }
  /** the sizes saved for this exact book state, put on before anything is laid out; false if there are none */
  function cvRestore() {
    if (!CVSUP || !rail) return false;
    let rec; try { rec = (JSON.parse(localStorage.getItem(CV_KEY)) || {})[cvSig()]; } catch (e) { rec = null; }
    const arts = $$('.ep-lesson, #ep-app', root());
    if (!rec || rec.arts.length !== arts.length || rec.pages.length !== rail.children.length || rec.arts.some((x, i) => x[0] !== arts[i].id)) return false;
    arts.forEach((a, i) => { a.style.setProperty('--cv-full', rec.arts[i][1]); a.style.setProperty('--cv-h', rec.arts[i][2]); a.classList.add('ep-cv'); });
    cvMap = { arts, anchors: rec.anchors, pages: rec.pages, sig: cvSig() };
    cvTodo.clear();
    topsC = null;
    return true;
  }
  /** wait for the pictures to have a size, then measure */
  function fitCVSoon() {
    const wait = $$('img', root()).filter(i => !i.complete).map(i => new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }));
    if (document.fonts && document.fonts.ready) wait.push(document.fonts.ready);
    Promise.race([Promise.all(wait), new Promise(r => setTimeout(r, 2500))]).then(() => { if (bookOpen()) { refitCV(); setTimeout(() => { if (cvMap) refitCV(); }, 1800); setTimeout(() => { if (cvMap) refitCV(); }, 4500); } });   // things settle a moment after the first measuring: measure again twice
  }
  /** browsers without content-visibility: lessons well away from the screen are emptied by hand, keeping their measured height */
  function updateFar() {
    if (!cvMap || CVSUP) return;
    const vh = innerHeight, y0 = scrollY;
    cvMap.arts.forEach(a => {
      const r = a.getBoundingClientRect(), top = r.top + scrollY, bot = top + r.height;
      const dist = top > y0 + vh ? top - (y0 + vh) : bot < y0 ? y0 - bot : 0;
      const far = a.classList.contains('ep-far');
      if (far && dist < vh) a.classList.remove('ep-far');
      else if (!far && dist > 2.5 * vh && !railHeld) a.classList.add('ep-far');
    });
  }
  let cvW = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== cvW) { cvW = innerWidth; refitCV(); } });
  addEventListener('scroll', () => { if (cvTodo.size) cvScrollAt = performance.now(); }, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (bookOpen() && !cvCached) refitCV(); });
  // the web font arrives in pieces, and each piece changes line widths: measure again once they have landed (measuring with everything shown is what asks for them)
  // (sizes restored from an earlier visit were measured with the font in place: pieces the screen asks for now change nothing there)
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { if (cvMap && bookOpen() && !cvCached) refitCV(); });
  document.addEventListener('click', e => {
    if (!cvMap || !e.target.closest) return;
    const ex = e.target.closest('[data-ep-check], [data-ep-reset], [data-ep-redo], [data-ep-reveal]');
    if (ex) { refitCV(ex.closest('.ep-lesson, #ep-app') || 'all'); return; }   // only that lesson changed
    if (e.target.closest('.ep-bar button')) refitCV('changed');
  });
  /* the reading-settings sheet closes on a tap anywhere else, and on Esc */
  function closePop() { const p = document.querySelector('.ep-pop:not([hidden])'); if (p) { p.hidden = true; const b = p.parentNode.querySelector('[data-ep-pop]'); if (b) b.setAttribute('aria-expanded', 'false'); } }
  document.addEventListener('click', e => { if (!e.target.closest('.ep-pop, .ep-aa')) closePop(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });
  /* the toolbar tucks away while reading downward and comes back on the first move up; a jump (rail, page box) never hides it */
  let barY = scrollY;
  addEventListener('scroll', () => {
    if (!bookOpen()) return;
    const bar = document.querySelector('.ep-bar'); if (!bar) return;
    const y = scrollY, dy = y - barY; if (Math.abs(dy) < 8) return; barY = y;
    const a = document.activeElement, busy = bar.querySelector('.ep-pop:not([hidden])') || (bar.contains(a) && /^(INPUT|SELECT)$/.test(a.tagName));
    const bp = barPrefs();
    if (bp.hide) return;                                       // folded up on purpose: only its tab brings it back
    if (bp.pin || busy || railHeld) { bar.classList.remove('away'); return; }
    if (Math.abs(dy) > innerHeight * .8) { bar.classList.remove('away'); return; }
    bar.classList.toggle('away', dy > 0 && y > 240);
  }, { passive: true });
  /* the line being read stays put when the page gets narrower or wider (the side menu coming in or out, a window resize):
     the text re-wraps, and without this the same scroll position would land on a different spot, even a different page */
  let anchor = null, anchorT = 0, widthRO = null, lastW = 0;
  function pickAnchor() {
    anchorT = 0;
    if (!bookOpen()) return;
    let el = document.elementFromPoint(Math.round(innerWidth * .4), Math.round(under() + 60));
    el = el && el.closest('p, .ep-line, .ep-row, tr, li, h2, h3, h4, figure, .ep-sec');
    anchor = el ? { el, top: el.getBoundingClientRect().top } : null;
  }
  addEventListener('scroll', () => { if (!rail) return; clearTimeout(anchorT); anchorT = setTimeout(pickAnchor, 120); }, { passive: true });
  function watchWidth() {
    if (widthRO) widthRO.disconnect();
    const r = root(); if (!r || typeof ResizeObserver === 'undefined') return;
    lastW = r.getBoundingClientRect().width;
    widthRO = new ResizeObserver(() => {
      const w = r.getBoundingClientRect().width; if (Math.abs(w - lastW) < 1) return; lastW = w;
      if (anchor && anchor.el.isConnected && anchor.el.getClientRects().length) {
        const d = anchor.el.getBoundingClientRect().top - anchor.top;
        if (Math.abs(d) > 1) scrollTo({ top: scrollY + d, behavior: 'instant' });
      }
      refitCV();
    });
    widthRO.observe(r);
    setTimeout(pickAnchor, 300);
  }
  /* the tab that hangs from the toolbar (or from the top edge when the toolbar is away): tap to fold up or bring back */
  let barTab = null;
  function placeTab() {
    const bar = document.querySelector('.ep-bar'); if (!barTab || !bar) return;
    const hid = bar.classList.contains('away'), r = bar.getBoundingClientRect();
    barTab.style.left = Math.round(r.left + r.width / 2) + 'px';
    barTab.style.top = hid ? '0px' : Math.max(0, Math.round(r.bottom - 1)) + 'px';
    barTab.classList.toggle('is-hidden', hid);
    barTab.setAttribute('aria-expanded', String(!hid));
    barTab.setAttribute('aria-label', hid ? 'แสดงแถบเครื่องมือ' : 'ซ่อนแถบเครื่องมือ');
  }
  function mountTab() {
    if (barTab) barTab.remove();
    barTab = document.createElement('button');
    barTab.type = 'button'; barTab.className = 'ep-bartab';
    barTab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
    barTab.addEventListener('click', () => {
      const bar = document.querySelector('.ep-bar'); if (!bar) return;
      const p = barPrefs(), hid = bar.classList.contains('away');
      closePop();
      if (hid) { p.hide = false; bar.classList.remove('away'); barY = scrollY; } else { p.hide = true; bar.classList.add('away'); }
      saveBar(p); sfx('tap'); placeTab(); setTimeout(placeTab, 380);
    });
    document.body.appendChild(barTab);
    placeTab();
  }
  function fillRail(book) {
    const list = [];
    lessonNos(book).forEach(n => { const sec = document.getElementById(`ep-l${n}`); if (sec) $$('.ep-folio[data-page]', sec).forEach(f => list.push([f.dataset.page, sec.id])); });
    ['ep-a1', 'ep-a2', 'ep-a3', 'ep-a4'].forEach(id => { const sec = document.getElementById(id); if (sec) $$('.ep-folio[data-page]', sec).forEach(f => list.push([f.dataset.page, id])); });
    let prev = null;   // the first page of each lesson carries a small lesson numeral above it, so the column reads in chapters
    rail.innerHTML = list.map(([p, id]) => {
      const first = id !== prev; prev = id;
      const m = /^ep-l(\d+)$/.exec(id), ls = !first ? '' : m ? (CN[+m[1]] || m[1]) : '附';
      return `<button type="button" data-ep-page="${p}" data-in="${id}" aria-label="หน้า ${p}"${first ? ` class="ls" data-ls="${ls}"` : ''}>${p}</button>`;
    }).join('');
  }
  function fillJump(book, cur) {
    const sel = root().querySelector('[data-ep-jump]'), l = typeof cur === 'number' && book.lessons[cur];
    const opt = (v, t) => `<option value="${v}">${esc(t)}</option>`;
    const here = !l ? '' : `<optgroup label="ในบทนี้">${l.review
      ? l.review.map((b, i) => opt(`L${cur}-ep-r${i}`, `${b.zh.split('、')[0]}、${b.zh.split('、').slice(1).join('、').slice(0, 8)}`)).join('')
      : opt(`L${cur}-ep-warm`, '热身') + l.texts.map(t => opt(`L${cur}-ep-t${t.n}`, t.zh)).join('') + opt(`L${cur}-ep-ex`, '练习')}</optgroup>`;
    sel.innerHTML = `<option value="">${l ? `第${CN[cur]}课` : cur === 'a' ? '附录' : 'หัวข้อ…'}</option>${here}<optgroup label="ทั้งเล่ม">${opt('ep-front', '封面')}${opt('ep-preface', '前言')}${opt('ep-toc', '目录')}${lessonNos(book).map(n => opt(`ep-l${n}`, `第${CN[n]}课 ${book.lessons[n].titleZh}`)).join('')}${opt('ep-a1', '附录1 生词总表')}${opt('ep-a2', '附录2 听力')}${opt('ep-a3', '附录3 热身答案')}${opt('ep-a4', '附录4 练习答案')}${opt('ep-cov', '封底')}</optgroup>`;
  }
  function header(book, cur) {
    const l = typeof cur === 'number' && book.lessons[cur];
    $('#bkVol').textContent = l ? `VOL. 20 · 能源电力 · 第${CN[cur]}课` : cur === 'a' ? 'VOL. 20 · 能源电力 · 附录' : 'VOL. 20 · Energy & Power';
    $('#bkTitle').innerHTML = l ? zh(esc(l.titleZh)) : cur === 'a' ? zh('附录・封底') : `${zh('能源电力')} ภาษาจีนพลังงานและไฟฟ้า`;
  }
  function paint() {
    railRaf = 0;
    if (!bookOpen()) return dropRail();
    const book = data(), cur = current();
    if (!book || !rail) return;
    if (!rail.children.length) fillRail(book);
    updateFar();
    if (railFor !== String(cur)) {
      railFor = String(cur);
      fillJump(book, cur); header(book, cur);
    }
    // the column starts under the toolbar; over the cover the toolbar is still far down
    const bar = root().querySelector('.ep-bar').getBoundingClientRect();
    // frozen while a finger is on the rail: the toolbar moves as the page jumps, and a moving rail slid out from under the finger
    placeTab();
    if (!railHeld) rail.style.top = Math.max(8, Math.min(Math.round(bar.bottom), Math.round(under()) + 70) + 4) + 'px';
    const bs = [...rail.children];
    let on = null;
    const T = tops().pages;
    for (let k = 0; k < bs.length; k++) {
      if (T[k] == null) continue;
      if (T[k] > scrollY + 24) break;
      on = bs[k];
    }
    if (!on && !railHeld) { rail.scrollTop = 0; railOn = null; }   // over the cover and front matter: back to page 1
    if (on && on !== railOn && !railHeld) {
      const y = on.offsetTop, h = rail.clientHeight;
      if (y < rail.scrollTop + 40 || y + on.offsetHeight > rail.scrollTop + h - 40) rail.scrollTop = y - h / 2;
      railOn = on;
    }
    bs.forEach(b => { b.classList.toggle('on', b === on); if (b === on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (!settling) {
      pos = { cur, y: scrollY };
      // the address follows the reader, so a reload opens the same lesson
      const hash = '#/book/enpower' + (cur ? `/${cur}` : '');
      curLesson = cur;
      if (location.hash !== hash) history.replaceState(history.state, '', hash);
    }
  }
  function goPage(b) {
    if (cvTodo.size) { const sec = document.getElementById(b.dataset.in); cvNow(sec && sec.closest('.ep-lesson, #ep-app')); }
    const y = tops().pages[[...rail.children].indexOf(b)];
    if (y == null) return;
    scrollTo({ top: y, behavior: 'instant' });
    paint();
  }
  function mountRail() {
    dropRail();
    rail = document.createElement('nav');
    rail.className = 'ep-pages'; rail.setAttribute('aria-label', 'ไปที่หน้าในเล่ม');
    document.body.appendChild(rail);
    document.documentElement.classList.add('ep-railed');   // the rail replaces the browser's scrollbar
    // the lesson sizes go on before anything reads a position (the first such read laid the whole book out: 1.3 s)
    const book = data(); if (book) fillRail(book);
    cvCached = cvRestore();
    if (!cvCached && !cvGuess()) fitCVSoon();
    mountTab(); watchWidth();
    // tap a number, or slide a finger along the rail
    let last = null;
    const at = e => { const b = document.elementFromPoint(rail.getBoundingClientRect().left + rail.offsetWidth / 2, e.clientY); if (b && b.dataset.epPage && b.dataset.epPage !== last) { last = b.dataset.epPage; goPage(b); } };
    rail.addEventListener('pointerdown', e => { railHeld = true; last = null; try { rail.setPointerCapture(e.pointerId); } catch (x) { } at(e); e.preventDefault(); });
    rail.addEventListener('pointermove', e => {
      if (!railHeld) return;
      const r = rail.getBoundingClientRect();   // sliding to either end brings more numbers in
      if (e.clientY > r.bottom - 36) rail.scrollTop += 14; else if (e.clientY < r.top + 36) rail.scrollTop -= 14;
      at(e);
    });
    ['pointerup', 'pointercancel'].forEach(t => rail.addEventListener(t, () => { railHeld = false; paint(); }));
    rail.addEventListener('click', e => { if (e.detail) return; const b = e.target.closest('[data-ep-page]'); if (b) goPage(b); });   // keyboard
    paint();
  }
  addEventListener('resize', () => { if (rail && !railRaf) railRaf = requestAnimationFrame(paint); });
  addEventListener('scroll', () => { if (rail && !railRaf) railRaf = requestAnimationFrame(paint); }, { passive: true });
  addEventListener('hashchange', () => { if (!/^#\/book\/enpower(\/|$)/.test(location.hash)) dropRail(); });

  /* ---------- draw ---------- */
  function draw() {
    const body = $('#bkBody');
    endDrag(); picked = null; stopTimer();
    const book = data();
    if (!book) {
      const c = cat();
      if (c && c.ready) {
        body.innerHTML = '<div class="ep"><p class="muted">กำลังโหลดหนังสือ…</p></div>';
        window.OFFY_COURSE_API.ensurePack(c).then(d => { if (onBook()) { if (d) draw(); else body.innerHTML = renderMissing(); } });
      } else body.innerHTML = renderMissing();
      return;
    }
    const want = curLesson;
    settling = true;
    body.innerHTML = renderBook(book);
    $('#bkToc').hidden = false;
    fitBar();
    $$('[data-lesson]', root()).forEach(restore);
    dimUsed();
    cvMap = null;
    mountRail();
    $$('[data-ep-jump]', root()).forEach(s => s.addEventListener('touchstart', e => e.preventDefault(), { passive: false }));
    // back from the Grammar Book or a re-render: the same spot; a link to a lesson: its start
    const y = back && back.lesson === want ? back.y : pos && pos.cur === want ? pos.y : null;
    back = null;
    // opening at a saved spot or a lesson: keep the page hidden until it has scrolled there, so the cover never flashes
    const jump = y !== null || !!want;
    if (jump) body.style.visibility = 'hidden';
    setTimeout(() => {
      settling = false;
      body.style.visibility = '';
      if (!bookOpen()) return;
      if (y !== null) scrollTo({ top: y, behavior: 'instant' });
      else if (want) goTo(want === 'a' ? 'ep-app' : `ep-l${want}`);
      else scrollTo({ top: 0, behavior: 'instant' });
      paint();
    }, 250);
  }

  /* ---------- Book lifecycle ---------- */
  const show0 = Book.show, render0 = Book.render;
  Book.show = function (id) {
    if (id === ID) {
      const { args } = Router.parse(location.hash);
      curLesson = args[1] === 'a' ? 'a' : args[1] ? +args[1] : null;
    } else stopTimer();
    return show0.apply(this, arguments);
  };
  Book.render = function () {
    const r = render0.apply(this, arguments);
    $('#v-book').classList.toggle('ep-on', this.id === ID);
    if (this.id === ID) draw();
    return r;
  };

  // the list button jumps to the contents inside the book; the back button leaves the book as usual
  document.addEventListener('click', e => {
    if (!onBook() || !root() || !e.target.closest('#bkToc')) return;
    e.preventDefault(); e.stopImmediatePropagation(); sfx('tap'); goTo('ep-toc');
  }, true);

  addEventListener('hashchange', () => {
    endDrag(); picked = null;
    if (!location.hash.startsWith('#/book/enpower')) stopTimer();
    if (!/^#\/book\/(enpower|grammar)/.test(location.hash)) fromLesson = null;
  });
  // the Grammar Book's back button goes to its index: opened from a lesson, it returns there instead
  addEventListener('click', e => {
    if (!fromLesson || Book.id !== 'grammar' || !e.target.closest('#v-book .back-btn')) return;
    e.preventDefault(); e.stopImmediatePropagation(); sfx('tap');
    const to = fromLesson; fromLesson = null;
    Router.up(to);
  }, true);

  bk.addEventListener('click', e => {
    if (!onBook()) return;
    const q = s => e.target.closest(s);
    const book = data();
    let el;
    if ((el = q('[data-ep-to]'))) { sfx('tap'); goTo(el.dataset.epTo); return; }
    if ((el = q('[data-ep-go]'))) { sfx('tap'); goTo(`ep-l${el.dataset.epGo}`); return; }
    if (q('[data-ep-soon]')) { toast('บทนี้ยังไม่ได้ทำ', { icon: 'info' }); return; }
    if (q('[data-ep-settings]')) { if (typeof LimuPack !== 'undefined' && LimuPack.goToSettingsHub) LimuPack.goToSettingsHub(); else Router.go('/settings'); return; }
    if (q('.ep-bridge')) { const n = lessonNo(e.target); back = { lesson: n, y: scrollY }; fromLesson = `/book/enpower/${n}`; return; }
    if ((el = q('[data-ep-peek]'))) { const open = el.closest('.ep-line').classList.toggle('open'); el.setAttribute('aria-expanded', open); sfx('tap'); return; }
    if ((el = q('[data-ep-show]'))) { const card = el.closest('[data-ep-story]'), pr = prog(lessonNo(card)); card.classList.remove('ep-hidden'); pr.st.r[card.dataset.epStory] = 1; touch(pr); sfx('tap'); return; }
    if ((el = q('[data-ep-timer]'))) { sfx('tap'); toggleTimer(el); return; }
    if ((el = q('[data-ep-toggle]'))) {
      const st = prefs(), k = el.dataset.epToggle, r = root();
      if (k === 'lang') {
        const order = ['th', 'en', 'both'];
        st.lang = order[(order.indexOf(st.lang) + 1) % 3]; r.dataset.lang = st.lang; el.textContent = LANG_LABEL[st.lang];
      } else if (k === 'sz') {
        const order = ['sm', 'md', 'lg'];
        r.classList.remove(`fs-${st.sz}`); st.sz = order[(order.indexOf(st.sz) + 1) % 3]; r.classList.add(`fs-${st.sz}`); el.textContent = SZ_LABEL[st.sz];
      } else {
        st[k] = !st[k]; r.classList.toggle(k === 'orig' ? 'show-orig' : `show-${k}`, st[k]);
        el.classList.toggle('on', st[k]); el.setAttribute('aria-pressed', st[k]);
        const u = k === 'py' && el.querySelector('use'); if (u) u.setAttribute('href', st[k] ? '#i-eye' : '#i-eye-off');
      }
      save(); sfx('tap'); return;
    }
    if ((el = q('[data-ep-theme]'))) { toggleTheme({ currentTarget: el }); return; }
    if ((el = q('[data-ep-pin]'))) {
      const p = barPrefs(); p.pin = !p.pin; saveBar(p);
      el.classList.toggle('on', p.pin); el.setAttribute('aria-pressed', p.pin);
      toast(p.pin ? 'ล็อกแถบไว้แล้ว' : 'ปลดล็อก · แถบจะหลบเองตอนอ่านลง', { icon: p.pin ? 'lock' : 'info', ms: 1800 }); sfx('tap'); return;
    }
    if ((el = q('[data-ep-pop]'))) {
      const pop = el.parentNode.querySelector('.ep-pop'), open = pop.hidden;
      pop.hidden = !open; el.setAttribute('aria-expanded', open); sfx('tap'); return;
    }
    if ((el = q('[data-ep-set]'))) {
      const [k, v] = el.dataset.epSet.split(':'), st = prefs(), r = root();
      if (k === 'tr') {
        if (v === 'off') st.tr = false; else { st.tr = true; st.lang = v; r.dataset.lang = v; }
        r.classList.toggle('show-tr', st.tr);
      } else if (k === 'sz') {
        r.classList.remove(`fs-${st.sz}`); st.sz = v; r.classList.add(`fs-${v}`);
      }
      [...el.parentNode.children].forEach(b => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); });
      save(); sfx('tap'); return;
    }
    if ((el = q('[data-ep-reveal]'))) { const t = document.getElementById(el.dataset.epReveal); if (t) { t.hidden = !t.hidden; el.setAttribute('aria-expanded', !t.hidden); sfx('tap'); } return; }
    if ((el = q('.ep-choice button'))) {
      const g = el.closest('.ep-choice');
      setValue(g, el.dataset.val); store(g); sfx('tap'); return;
    }
    if ((el = q('.ep-chip'))) {
      if (justDragged && e.detail !== 0) return;
      if (el.dataset.append) {
        put(scopeOf(el).querySelector(TARGET), el.dataset.chip, true);
      } else { sfx('tap'); setPicked(el.classList.contains('on') ? null : el); }
      return;
    }
    if ((el = q('[data-ep-undo]'))) {
      const li = el.closest('[data-ep-order]'), input = li.querySelector('.ep-in');
      const last = $$('.ep-chip', li).map(c => c.dataset.chip).filter(w => input.value.endsWith(w)).sort((a, b) => b.length - a.length)[0];
      input.value = input.value.slice(0, input.value.length - (last ? last.length : 1));
      input.dispatchEvent(new Event('input', { bubbles: true })); sfx('tap'); return;
    }
    if (picked && (el = q(TARGET))) {
      const c = root().querySelector('.ep-chip.on');
      if (c && scopeOf(c) === scopeOf(el)) put(el, picked); else toast('คำนี้เป็นของอีกข้อหนึ่ง', { icon: 'info', ms: 1500 });
      setPicked(null); return;
    }
    if ((el = q('[data-ep-check]'))) {
      const name = el.dataset.epCheck, pr = prog(lessonNo(el));
      pr.st.k[name] = 1; touch(pr); sfx(check(el.closest('[data-lesson]'), name) ? 'complete' : 'tap'); return;
    }
    if ((el = q('[data-ep-reset]'))) {
      const g = el.closest('.ep-group'), pr = prog(lessonNo(el));
      $$('[data-k]', g).forEach(f => { setValue(f, ''); delete pr.st.v[f.dataset.k]; unmark(f); });
      g.querySelector('[data-ep-score]').textContent = ''; delete pr.st.k[g.dataset.group]; touch(pr); dimUsed(); sfx('tap'); return;
    }
    if (q('[data-ep-redo]')) {
      if (!confirm('ล้างคำตอบและสิ่งที่เขียนไว้ทั้งบท?')) return;
      const n = lessonNo(e.target), pr = prog(n); pr.st = { v: {}, k: {}, r: {} }; pr.w = {}; touch(pr); pos = { cur: curLesson, y: scrollY }; draw(); toast('ล้างคำตอบของบทนี้แล้ว', { icon: 'info' }); return;
    }
    if ((el = q('[data-cbw]')) && !timer) openWord(book, el.dataset.cbw, el.dataset.cbapp || null);
  });

  bk.addEventListener('input', e => {
    if (!onBook() || !e.target.closest('[data-lesson]')) return;
    if (e.target.matches('.ep-in')) { echo(e.target); store(e.target); dimUsed(); }
    else if (e.target.matches('.ep-ta')) {
      const pr = prog(lessonNo(e.target)); pr.w[e.target.dataset.w] = e.target.value; touch(pr);
    }
  });
  // the page box: type a printed page number, Enter (or Go on the keyboard) opens that page
  bk.addEventListener('input', e => { if (e.target.matches && e.target.matches('[data-ep-pageno]')) e.target.value = e.target.value.replace(/\D/g, '').slice(0, 3); });
  bk.addEventListener('submit', e => {
    if (!onBook() || !e.target.matches('[data-ep-pageform]')) return;
    e.preventDefault();
    const inp = e.target.querySelector('[data-ep-pageno]'), n = String(+inp.value);
    const all = rail ? [...rail.children] : [], b = inp.value && all.find(x => x.dataset.epPage === n);
    if (!b) {
      const nums = all.map(x => +x.dataset.epPage);
      inp.title = nums.length ? `มีหน้า ${Math.min(...nums)}–${Math.max(...nums)}` : '';
      inp.classList.add('bad'); setTimeout(() => inp.classList.remove('bad'), 900);
      return;
    }
    sfx('tap'); goPage(b); inp.value = ''; inp.blur();
  });
  bk.addEventListener('change', e => {
    if (!onBook() || !e.target.matches('[data-ep-jump]')) return;
    const to = e.target.value; e.target.value = '';
    if (to) goTo(to);
  });

  /* topic list: our own menu instead of the system picker (the iOS wheel/popup covers the page and looks foreign) */
  let menu = null;
  const closeMenu = () => { if (menu) { menu.remove(); menu = null; } };
  function openMenu(sel) {
    closeMenu();
    const r = sel.getBoundingClientRect();
    const items = [...sel.children].map(n => n.tagName === 'OPTGROUP'
      ? `<div class="ep-mh">${esc(n.label)}</div>` + [...n.children].map(o => `<button type="button" data-to="${esc(o.value)}">${esc(o.textContent)}</button>`).join('')
      : '').join('');
    menu = document.createElement('div');
    menu.className = 'ep-menu'; menu.setAttribute('role', 'menu');
    menu.innerHTML = items;
    document.body.appendChild(menu);
    const w = Math.min(320, innerWidth - 16);
    menu.style.width = w + 'px';
    menu.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    menu.style.top = Math.round(r.bottom + 6) + 'px';
    menu.style.maxHeight = Math.max(160, innerHeight - r.bottom - 20) + 'px';
    const first = menu.querySelector('button'); if (first) first.focus({ preventScroll: true });
  }
  const isJump = t => t && t.matches && t.matches('[data-ep-jump]');
  /* (the touch that would open the system picker is stopped on the topic box itself, in draw(): a non-passive touch
     listener on the whole book made every scroll wait for the page's script first) */
  ['pointerdown', 'mousedown'].forEach(ev => bk.addEventListener(ev, e => {
    if (!onBook() || !isJump(e.target)) return;
    e.preventDefault();
    menu ? closeMenu() : openMenu(e.target);
  }, { capture: true, passive: false }));
  bk.addEventListener('keydown', e => {
    if (onBook() && isJump(e.target) && /^(Enter| |ArrowDown|ArrowUp)$/.test(e.key)) { e.preventDefault(); openMenu(e.target); }
  });
  document.addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target) && !isJump(e.target)) closeMenu(); }, true);
  document.addEventListener('keydown', e => { if (menu && e.key === 'Escape') { e.stopPropagation(); closeMenu(); } }, true);
  document.addEventListener('click', e => {
    const b = menu && e.target.closest && e.target.closest('.ep-menu [data-to]');
    if (!b) return;
    const to = b.dataset.to; closeMenu(); sfx('tap'); if (to) goTo(to);
  });
  window.addEventListener('hashchange', closeMenu);
})();
