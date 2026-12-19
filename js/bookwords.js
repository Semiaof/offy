'use strict';
/* =====================================================================
   Library of Limu · คลังคำจากหนังสือเรียน
   One index built at run time from the textbook packs (no second copy of the data):
   which book and lesson each word is in, its part of speech, and the words the
   dictionary does not have yet. It adds: a book filter and tags in the word library,
   "found in" lines on the word sheet, and a per-lesson summary with flashcards
   under each book's contents.
   While the friends' gate is closed this file does nothing at all.
   Load after five.js and before library.js (library.js dresses the #qBook filter).
   ===================================================================== */
(() => {
  if (typeof Gate !== 'undefined' && !Gate.open) return;
  if (typeof Dict === 'undefined' || !window.OFFY_COURSE_API) return;

  /* word classes as the books print them → the names the app uses */
  const POS = { '名': 'noun', '动': 'verb', '形': 'adjective', '副': 'adverb', '代': 'pronoun', '数': 'number', '量': 'classifier', '介': 'preposition', '连': 'conjunction', '助': 'auxiliary', '叹': 'interjection', '短语': 'phrase',
    n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb', pron: 'pronoun', num: 'number', m: 'classifier', mw: 'classifier', prep: 'preposition', conj: 'conjunction', aux: 'auxiliary', part: 'particle', int: 'interjection', phr: 'phrase', mod: 'verb' };
  const ZH = { noun: '名', verb: '动', adjective: '形', adverb: '副', pronoun: '代', number: '数', classifier: '量', preposition: '介', conjunction: '连', auxiliary: '助', particle: '助', interjection: '叹', phrase: '短语' };
  const posList = s => String(s || '').split(/[\/,，、;；&]+/).map(x => x.trim().replace(/\.+$/, '')).filter(Boolean).map(x => POS[x] || POS[x.toLowerCase()] || x.toLowerCase());
  const pyKey = s => pyPlain(s).replace(/\s+/g, '');

  const books = [];                    // [{key, vol, zh, href, lessons:[{n, words:[ref]}]}]
  const byApp = new Map(), byZh = new Map();
  const extras = [];                   // rows for words the dictionary may not have: [zh, py, pos, th, en]
  window.LIB_BOOKWORDS = extras;
  const push = (map, k, v) => { if (!map.has(k)) map.set(k, []); map.get(k).push(v); };

  /* the lesson's word list in printed order, whatever shape the reader of that book uses */
  function lessonWords(L) {
    const out = [];
    (L.sections || []).forEach(s => out.push(...(s.newWords || [])));
    out.push(...((L.intensive || {}).keyWords || []));
    let waiting = [];                  // page numbers: `folio` sits on the last thing of a printed page
    const page = x => { if (x && x.folio) { waiting.forEach(w => { w.page = x.folio; }); waiting = []; } };
    (L.texts || []).forEach(t => {
      (t.paras || []).forEach(page);
      [...(t.vocab || []), ...(t.spec || [])].forEach(w => { const c = { ...w }; out.push(c); waiting.push(c); page(w); });
      (Array.isArray(t.grammar) ? t.grammar : []).forEach(page);   // (one lesson keeps grammar as an object)
    });
    return out;
  }

  const dictWord = ref => F5REF.with(() => (ref.app && BY_ID.get(ref.app)) || WORDS.find(w => w.zh === ref.zh && pyKey(w.py) === pyKey(ref.py)) || WORDS.find(w => w.zh === ref.zh));

  /** where a dictionary word appears in the books */
  function refsFor(w) {
    const hit = byApp.get(w.id) || [];
    const loose = (byZh.get(w.zh) || []).filter(r => !r.app && pyKey(r.py) === pyKey(w.py));
    return loose.length ? hit.concat(loose) : hit;
  }

  async function build() {
    for (const cat of OFFY_COURSE_API.listCatalog()) {
      const data = await OFFY_COURSE_API.ensurePack(cat);
      if (!data || !data.lessons) continue;
      const book = { key: cat.key, vol: String(cat.title || cat.key).replace('VOL. ', 'VOL.'), zh: data.titleZh || cat.zh || '', href: cat.href || `#/book/course/${cat.lv}`, lessons: [] };
      Object.keys(data.lessons).sort((a, b) => a - b).forEach(n => {
        const seen = new Set(), words = [];
        lessonWords(data.lessons[n]).forEach(w => {
          if (!w || !w.zh || seen.has(w.zh)) return;
          seen.add(w.zh);
          const own = posList(w.pos), added = own.length ? [] : posList(w.posAdd);
          const ref = { zh: w.zh, py: w.py || '', th: w.th || '', en: w.en || '', app: w.app || '', page: w.page || 0, pos: own.length ? own : added, added: !own.length, book: book.key, vol: book.vol, lesson: +n, href: `${book.href}/${n}` };
          words.push(ref);
          if (ref.app) push(byApp, ref.app, ref); else extras.push([ref.zh, ref.py, ref.pos[0] || '', ref.th, ref.en]);
          push(byZh, ref.zh, ref);
        });
        if (words.length) book.lessons.push({ n: +n, words });
      });
      if (book.lessons.length) books.push(book);
    }
    // a device without the textbook packs has nothing to filter by
    if (!books.length) { const box = sel && (sel.closest('.fsel') || sel); if (box) box.hidden = true; return; }
    fillSelect();
    if (typeof F5REF.bookReset === 'function') F5REF.bookReset();
    if (currentView === 'v-dict') Dict.show();
    panel();
  }

  /* ---------- word library: filter ---------- */
  const status = $('#qStatus');
  if (status) status.insertAdjacentHTML('beforebegin', `<select class="input sel" id="qBook" aria-label="หนังสือ"><option value="">ทุกหนังสือ</option></select>`);
  const sel = $('#qBook');
  function fillSelect() {
    if (!sel) return;
    sel.innerHTML = '<option value="">ทุกหนังสือ</option>' + books.map(b => `<option value="${b.key}">${esc(b.vol)} · ทั้งเล่ม (${b.lessons.reduce((s, l) => s + l.words.length, 0)})</option>`
      + b.lessons.map(l => `<option value="${b.key}:${l.n}">${esc(b.vol)} · บท ${l.n} (${l.words.length})</option>`).join('')).join('');
    sel.value = Dict.st.book || '';
  }
  if (sel) sel.addEventListener('change', () => { Dict.st.book = sel.value; if (sel.value) Dict.st.lvl = 'all'; Dict.st.limit = 120; Dict.render(); });
  const inBook = (w, v) => { const [k, n] = v.split(':'); return refsFor(w).some(r => r.book === k && (!n || r.lesson === +n)); };
  const search = Dict.search;
  Dict.search = function (q, pool) { return search.call(this, q, Dict.st.book ? pool.filter(w => inBook(w, Dict.st.book)) : pool); };

  /* ---------- tags on the rows ---------- */
  const tagText = refs => { const t = [...new Set(refs.map(r => `${r.vol} บท${r.lesson}`))]; return t[0] + (t.length > 1 ? ` +${t.length - 1}` : ''); };
  function tagRows() {
    const rows = document.querySelectorAll('#qList .wr:not([data-bw])');
    if (!rows.length || !books.length) return;
    F5REF.with(() => rows.forEach(row => {
      row.dataset.bw = '1';
      const w = BY_ID.get(row.dataset.id); if (!w) return;
      const refs = refsFor(w); if (!refs.length) return;
      const host = row.querySelector('.wr-b') || row.querySelector('.wr-i'); if (!host) return;
      host.insertAdjacentHTML('beforeend', `<span class="bw-tag">${esc(tagText(refs))}</span>`);
      if (w._nonhsk) row.querySelectorAll('.lvl-b').forEach(b => { b.textContent = 'จากหนังสือ'; });
    }));
  }
  const list = $('#qList');
  if (list) new MutationObserver(tagRows).observe(list, { childList: true });

  /* ---------- word sheet: "found in" ---------- */
  const detail = Dict.detail;
  Dict.detail = function (id) {
    const r = detail.apply(this, arguments);
    const w = F5REF.with(() => BY_ID.get(id)), refs = w ? refsFor(w) : [], body = $('#sheetBody');
    if (refs.length && body && !body.querySelector('.bw-found')) {
      body.insertAdjacentHTML('beforeend', `<div class="bw-found"><h4>พบในหนังสือ</h4>${refs.map(x => `<a href="${x.href}">${esc(x.vol)} บท ${x.lesson}${x.page ? ` · หน้า ${x.page}` : ''}<small>${esc(x.th || x.en)}</small></a>`).join('')}</div>`);
      body.querySelectorAll('.bw-found a').forEach(a => a.addEventListener('click', () => Sheet.close()));
    }
    return r;
  };

  /* ---------- per-lesson summary under a book's contents ---------- */
  const cardOf = ref => dictWord(ref) || indexWord({ id: `X:${ref.zh}:${ref.py}`, lvl: 10, zh: ref.zh, py: ref.py, pos: ref.pos[0] || '', th: ref.th, en: ref.en, ex_zh: '', ex_py: '', ex_th: '', ex_en: '' });
  function panel() {
    const host = $('#bkBody'); if (!host) return;
    const hash = location.hash.replace(/\/$/, '');
    const book = books.find(b => b.href === (hash === '#/book/course' ? '#/book/course/3' : hash));
    const old = host.querySelector('.bw-panel');
    if (!book) { if (old) old.remove(); return; }
    if (old) return;
    const rows = book.lessons.map(l => {
      const count = {};
      l.words.forEach(w => { const k = ZH[w.pos[0]] || 'อื่น ๆ'; count[k] = (count[k] || 0) + 1; });
      const added = l.words.filter(w => w.added && w.pos.length).length;
      return `<div class="bw-lesson"><div class="bw-head"><b>บทที่ ${l.n}</b><span>${l.words.length} คำ</span></div>
        <div class="bw-pos">${Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span><i>${k}</i> ${n}</span>`).join('')}</div>
        ${added ? `<p class="bw-note">ชนิดคำ ${added} คำ เล่มไม่ได้พิมพ์ไว้ เติมเองให้</p>` : ''}
        <div class="bw-acts"><button type="button" data-bw-play="${l.n}">ฝึกแฟลชการ์ด</button><button type="button" data-bw-dict="${l.n}">ดูในคลังคำ</button></div></div>`;
    }).join('');
    host.insertAdjacentHTML('beforeend', `<section class="bw-panel" aria-label="คำศัพท์รายบท"><h3>คำศัพท์รายบท · ${esc(book.vol)}</h3><div class="bw-grid">${rows}</div></section>`);
    host.querySelector('.bw-panel').addEventListener('click', e => {
      const play = e.target.closest('[data-bw-play]'), dict = e.target.closest('[data-bw-dict]');
      if (play) {
        const l = book.lessons.find(x => x.n === +play.dataset.bwPlay);
        Game.start({ words: l.words.map(cardOf), title: `${book.vol} บท ${l.n} · ${l.words.length} คำ`, kind: 'custom', back: location.hash.slice(1) });
      } else if (dict) {
        Dict.st.book = `${book.key}:${dict.dataset.bwDict}`; if (sel) sel.value = Dict.st.book;
        Dict.preset = { pos: '' }; Router.go('/dict');
      }
    });
  }
  const body = $('#bkBody');
  if (body) new MutationObserver(panel).observe(body, { childList: true });
  addEventListener('hashchange', () => setTimeout(panel, 400));

  window.OFFY_BOOKWORDS = { books, refsFor };
  addEventListener('load', () => { build().catch(e => console.error('bookwords', e)); });
})();
