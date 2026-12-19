'use strict';
/* =====================================================================
   Library of Limu · ไวยากรณ์จากตำรา (textbook grammar)
   Grammar points printed in a textbook that are not topics of the app's HSK grammar
   are the book's own data set: listed here under the book's name, with the book's own
   level badge (not an HSK badge), each opening the point inside the book.
   A point links to an HSK lesson only when the match is exact (its gids).
   One section on the Grammar Book's front page, under the HSK levels.
   While the friends' gate is closed this file does nothing at all.
   Load after gbook.js and the books' readers.
   To add a book: push an entry to SOURCES (key = course pack key; points(data) → rows).
   ===================================================================== */
(() => {
  if (typeof Gate !== 'undefined' && !Gate.open) return;
  if (!window.OFFY_COURSE_API) return;

  const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  const SOURCES = [
    { key: 'hzread1', vol: 'VOL.19', zh: '汉字与阅读（上）', short: '汉字与阅读', color: '#9b6428',
      // the five language points of each lesson's 精读课文, in printed order
      points: d => (d.toc || []).filter(t => t.ready && d.lessons[t.n]).flatMap(t => ((d.lessons[t.n].intensive || {}).languagePoints || []).map(g => ({
        lesson: t.n, num: g.num, zh: g.titleZh, th: g.titleTh, en: g.titleEn, page: g.page,
        href: `#/book/hzread/${t.n}/g${g.num}`, gids: g.gids || [], gnames: g.gnames || [] }))) }
  ];

  const books = [];          // [{src, rows}]
  let built = false;
  async function build() {
    for (const s of SOURCES) {
      const cat = OFFY_COURSE_API.listCatalog().find(c => c.key === s.key);
      if (!cat) continue;
      const d = await OFFY_COURSE_API.ensurePack(cat).catch(() => null);
      if (!d || !d.lessons) continue;
      const rows = s.points(d);
      if (rows.length) books.push({ src: s, rows });
    }
    built = true;
    paint();
  }

  const open = new Set();    // which books are unfolded (kept while the page is redrawn)
  function section() {
    if (!books.length) return '';
    return `<section class="tg-sec" aria-label="ไวยากรณ์จากตำรา">
      <div class="gb-sh"><h3 class="gb-k">ไวยากรณ์จากตำรา <small>แยกจากไวยากรณ์ HSK · ระดับตามเล่ม</small></h3></div>
      ${books.map(({ src: s, rows }) => {
        const hsk = rows.filter(r => r.gids.length).length;
        return `<details class="tg-book" style="--tc:${s.color}" data-tg-book="${esc(s.key)}" ${open.has(s.key) ? 'open' : ''}>
          <summary><span class="tg-badge"><b>${esc(s.vol)}</b><span lang="zh-Hans">${esc(s.zh)}</span></span>
            <small>${rows.length} จุด · ${hsk ? `ตรงกับ HSK ${hsk} จุด` : 'ไม่มีจุดที่ตรงกับหัวข้อ HSK'}</small></summary>
          <ol class="tg-list">${rows.map(r => `<li class="tg-pt">
            <a href="${esc(r.href)}" class="tg-go">
              <span class="tg-lv" title="ระดับตามหนังสือเล่มนี้ ไม่ใช่ระดับ HSK"><span lang="zh-Hans">${esc(s.short)} · 第${CN[r.lesson] || r.lesson}课</span></span>
              <b lang="zh-Hans">${esc(r.zh)}</b><small>${esc(r.th)}</small></a>
            ${r.gids.length ? `<div class="tg-hsk">${r.gids.map((g, i) => `<a href="#/book/grammar/${esc(g)}">HSK · <span lang="zh-Hans">${esc(r.gnames[i] || g)}</span></a>`).join('')}</div>` : ''}
          </li>`).join('')}</ol></details>`;
      }).join('')}
    </section>`;
  }

  /* the Grammar Book draws its front page into #bkBody: add the section under the level cards */
  function paint() {
    if (!built) return;
    const ov = document.querySelector('#bkBody .gb-ov');
    if (!ov || ov.querySelector('.tg-sec')) return;
    const at = ov.querySelector('.gb-lvs');
    if (at) at.insertAdjacentHTML('afterend', section());
  }
  const body = document.getElementById('bkBody');
  if (body) {
    new MutationObserver(paint).observe(body, { childList: true, subtree: true });
    body.addEventListener('toggle', e => { const b = e.target.closest && e.target.closest('[data-tg-book]'); if (b) b.open ? open.add(b.dataset.tgBook) : open.delete(b.dataset.tgBook); }, true);
  }
  addEventListener('load', () => { build().catch(e => console.error('tgram', e)); });
  window.OFFY_TGRAM = { books, SOURCES };
})();
