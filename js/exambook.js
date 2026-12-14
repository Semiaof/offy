'use strict';
/* =====================================================================
   Library of Limu · new offy v6 — VOL. 18 考题解码
   Red-Ink Forensic Exam Casebook (HSK 2.0 & 3.0 · Levels 1-9 + HSKK)
   Routes:
     #/book/decode              -> Chapter 1 (2.0 vs 3.0 Diff Ledger)
     #/book/decode/<tab>        -> map | patterns | traps | arsenal | lab
   37 Verified Real Exam Specimens · Zero Spoilers · Zero Emojis (SVGs only)
   ===================================================================== */
(function exambook() {
  const ID = 'decode';
  const TABS = [
    { id: 'map',      cn: '壹', zh: '演变总图', th: 'แผนที่ 2.0 vs 3.0' },
    { id: 'patterns', cn: '贰', zh: '题型全解', th: '28 แบบโจทย์' },
    { id: 'traps',    cn: '叁', zh: '陷阱解剖', th: '18 กับดัก CTI' },
    { id: 'arsenal',  cn: '肆', zh: '高分武器', th: 'อาวุธลับ & เกณฑ์' },
    { id: 'lab',      cn: '伍', zh: '真题演练', th: 'ด่านโจทย์จริง (19 ข้อ)' }
  ];

  const SKILL_META = {
    listening:   { zh: '听力', th: 'ฟัง',  c: '#1d4ed8' },
    reading:     { zh: '阅读', th: 'อ่าน', c: '#0f766e' },
    writing:     { zh: '写作', th: 'เขียน', c: '#b45309' },
    speaking:    { zh: '口语', th: 'พูด',  c: '#6d28d9' },
    translation: { zh: '翻译', th: 'แปล',  c: '#b91c1c' }
  };

  /* ---------- Hand-Crafted Inline SVG Icons (Zero Emojis!) ---------- */
  const ICONS = {
    map:     '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6z"/><path d="M9 3v15M15 6v15"/>',
    layers:  '<path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5L12 21l9-4.5"/>',
    shield:  '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z"/><path d="M12 8v4"/><circle cx="12" cy="15.5" r=".7" fill="currentColor" stroke="none"/>',
    award:   '<circle cx="12" cy="9" r="5"/><path d="M9 13.5L7.5 21l4.5-2.3L16.5 21 15 13.5"/>',
    target:  '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
    check:   '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    cross:   '<path d="M6 6l12 12M18 6L6 18"/>',
    alert:   '<path d="M12 3L2.5 19.5h19L12 3z"/><path d="M12 9.5v4.5"/><circle cx="12" cy="16.8" r=".7" fill="currentColor" stroke="none"/>',
    bulb:    '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.7.6 1 1.3 1 2.1h5c0-.8.3-1.5 1-2.1A6 6 0 0012 3z"/>',
    book:    '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v16H6.5A2.5 2.5 0 004 21V5.5z"/><path d="M4 18.5A2.5 2.5 0 016.5 16H20"/>',
    arrowR:  '<path d="M5 12h14M13 6l6 6-6 6"/>',
    eye:     '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff:  '<path d="M3 3l18 18"/><path d="M10.6 10.6a3 3 0 004.2 4.2"/><path d="M9.5 5.2A10.7 10.7 0 0112 5.5c6.2 0 10 6.5 10 6.5a17 17 0 01-4 4.5M6.3 6.3A16.5 16.5 0 002 12s3.8 6.5 10 6.5c1.5 0 2.9-.3 4.1-.9"/>',
    filter:  '<path d="M3 5h18l-7 8v6l-4-2v-4L3 5z"/>',
    retry:   '<path d="M4 12a8 8 0 102.3-5.6L4 8.7"/><path d="M4 4v4.7h4.7"/>',
    chart:   '<path d="M4 20h16"/><rect x="6" y="11" width="3" height="6" rx="1"/><rect x="11" y="7" width="3" height="10" rx="1"/><rect x="16" y="4" width="3" height="13" rx="1"/>',
    link:    '<path d="M10 14a4 4 0 010-5.7l2.5-2.5a4 4 0 015.7 5.7l-1.3 1.3"/><path d="M14 10a4 4 0 010 5.7l-2.5 2.5a4 4 0 01-5.7-5.7l1.3-1.3"/>',
    exam:    '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    clip:    '<path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/>'
  };
  const svg = (name, cls) => `<svg class="dc-ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

  /* Register VOL. 18 on Library Shelf & BOOK_META */
  if (typeof SHELF !== 'undefined' && !SHELF.some(b => b.id === ID)) {
    SHELF.push({ id: ID, tag: 'Casebook', hz: '考题解码', th: 'แฟ้มผ่าตัดข้อสอบ & เปิดไต๋กับดัก', vol: '18', c: 'dark' });
  }
  if (typeof BOOK_META !== 'undefined') {
    BOOK_META[ID] = {
      vol: 'VOL. 18 · Casebook',
      title: '考题解码 แฟ้มผ่าตัดข้อสอบ HSK',
      toc: 0,
      pages: () => ['<div class="dc" id="dcRoot"></div>'],
      labels: ['1']
    };
  }

  /* ---------- Persistent State (Store.d.decode) ---------- */
  function dStore() {
    if (typeof Store === 'undefined' || !Store.d) {
      return { tab: 'map', std: 'all', lv: 'all', sk: 'all', py: true, sz: 'md', mastered: {}, labAns: {} };
    }
    let s = Store.d.decode;
    if (!s || typeof s !== 'object') s = Store.d.decode = {};
    if (!s.tab || !TABS.some(t => t.id === s.tab)) s.tab = 'map';
    if (!s.std) s.std = 'all';
    if (!s.lv) s.lv = 'all';
    if (!s.sk) s.sk = 'all';
    if (s.py == null) s.py = true;
    if (!s.sz) s.sz = 'md';
    if (!s.mastered || typeof s.mastered !== 'object') s.mastered = {};
    if (!s.labAns || typeof s.labAns !== 'object') s.labAns = {};
    return s;
  }
  const saveState = () => { if (typeof Store !== 'undefined' && Store.d) Store.save(); };
  const labHintOpen = new Set(); // per-question Thai hint toggle before answering

  /* ---------- Longest-Match Chinese Word Tokenizer (Opens 5-Language Dict Sheet) ---------- */
  let _dictMap = null, _dictFive = false;
  function getDictMap() {
    const hasFive = typeof FIVE !== 'undefined' && FIVE.D && Array.isArray(FIVE.D.words) && FIVE.D.words.length > 0;
    if (_dictMap && _dictFive === hasFive) return _dictMap;
    const map = new Map();
    if (typeof WORDS !== 'undefined') {
      WORDS.forEach(w => { if (w && w.zh && !map.has(w.zh)) map.set(w.zh, { app: w.id }); });
    }
    if (hasFive) {
      FIVE.D.words.forEach(f => { if (f && f.zh && f.app) map.set(f.zh, { app: f.app }); });
    }
    _dictMap = map;
    _dictFive = hasFive;
    return map;
  }

  function isHanziCode(ch) { return ch >= 0x4e00 && ch <= 0x9fff; }
  function isThaiCode(ch)  { return ch >= 0x0e00 && ch <= 0x0e7f; }

  /** Render Chinese text with interlinear <ruby> Pinyin DIRECTLY ABOVE every Hanzi character,
      uniform var(--hz) font for ALL Hanzi (even single chars not in dict!), clean var(--ui) for Thai runs,
      and longest-match clickable tokens for the 5-language Dictionary Sheet! */
  function tokenizeZh(text, withRuby = true, clickable = true) {
    if (!text) return '';
    const s = String(text);
    const dict = clickable ? getDictMap() : null;
    const D = window.OFFY_DECODE;
    const syls = (withRuby && D && D.ruby && D.ruby[s]) ? D.ruby[s].split(' ') : null;
    let hi = 0;

    const renderHanziRun = str => {
      let buf = '';
      for (let k = 0; k < str.length; k++) {
        const c = str[k];
        const py = syls && hi < syls.length ? syls[hi++] : '';
        if (py) {
          buf += `<ruby class="dc-rb"><rb class="hz" lang="zh-Hans">${esc(c)}</rb><rt class="dc-py">${esc(py)}</rt></ruby>`;
        } else {
          buf += `<span class="hz" lang="zh-Hans">${esc(c)}</span>`;
        }
      }
      return buf;
    };

    let out = '', i = 0;
    while (i < s.length) {
      if (s[i] === '\n') { out += '<br>'; i++; continue; }
      const ch = s.charCodeAt(i);
      if (isHanziCode(ch)) {
        let hit = null, hitLen = 0;
        if (dict && dict.size) {
          for (let len = Math.min(4, s.length - i); len >= 1; len--) {
            const sub = s.slice(i, i + len);
            if (dict.has(sub)) { hit = dict.get(sub); hitLen = len; break; }
          }
        }
        if (hit) {
          const w = s.slice(i, i + hitLen);
          out += `<span class="dc-tok" data-dcw="${esc(w)}" data-dcapp="${esc(hit.app)}">${renderHanziRun(w)}</span>`;
          i += hitLen;
          continue;
        }
        out += renderHanziRun(s[i]);
        i++;
        continue;
      }
      if (isThaiCode(ch)) {
        let j = i;
        while (j < s.length && (isThaiCode(s.charCodeAt(j)) || s[j] === ' ')) j++;
        out += `<span class="dc-th-run">${esc(s.slice(i, j))}</span>`;
        i = j;
        continue;
      }
      out += esc(s[i]);
      i++;
    }
    return out;
  }

  const isMostlyZh = s => {
    const t = String(s || '');
    const zh = (t.match(/[\u4e00-\u9fff]/g) || []).length;
    const th = (t.match(/[\u0e00-\u0e7f]/g) || []).length;
    return zh > 0 && zh >= th;
  };

  function openWordSheet(zh, appId) {
    if (typeof Dict !== 'undefined' && Dict.detail) {
      const id = appId || (typeof WORDS !== 'undefined' && (WORDS.find(w => w.zh === zh) || {}).id);
      if (id) { Dict.detail(id); return; }
    }
    toast(`คำว่า "${zh}" — สามารถค้นหาเพิ่มเติมได้ในคลังคำศัพท์`, { icon: 'info', ms: 2000 });
  }

  /* ---------- Filtering Helpers ---------- */
  function matchStd(itemStd, filterStd) {
    if (filterStd === 'all') return true;
    return itemStd === 'both' || itemStd === filterStd;
  }
  function matchLevel(levelsArr, filterLv) {
    if (filterLv === 'all') return true;
    const joined = Array.isArray(levelsArr) ? levelsArr.join(' ') : String(levelsArr || '');
    if (filterLv === '1-3') return /(\b[123]\b|HSK\s*[123]|口语3|HSKK初)/i.test(joined);
    if (filterLv === '4')   return /(\b4\b|HSK\s*4|口语[34][–-]6|口语4|HSKK中|中级)/i.test(joined);
    if (filterLv === '5-6') return /(\b[56]\b|HSK\s*[56]|口语[34]?[–-]6|口语[56]|HSKK高|高级)/i.test(joined);
    if (filterLv === '7-9') return /7[-–—]9/i.test(joined);
    if (filterLv === 'spk') return /HSKK|口语/i.test(joined);
    return true;
  }
  function matchSkill(itemSkill, filterSk) {
    if (filterSk === 'all') return true;
    return itemSkill === filterSk;
  }

  function stdStamp(std) {
    if (std === '2.0') return '<span class="dc-stamp v20">HSK 2.0</span>';
    if (std === '3.0') return '<span class="dc-stamp v30">HSK 3.0</span>';
    return '<span class="dc-stamp both">2.0 & 3.0</span>';
  }
  function skillTag(sk) {
    const m = SKILL_META[sk] || { zh: sk, th: sk, c: '#334155' };
    return `<span class="dc-sk-tag" style="--skc:${m.c}"><span class="hz" lang="zh-Hans">${esc(m.zh)}</span> · ${esc(m.th)}</span>`;
  }

  function parseRoute() {
    if (typeof Router === 'undefined' || !Router.parse) return;
    const { name, args } = Router.parse(location.hash);
    if (name !== 'book' || args[0] !== ID) return;
    const t = args[1];
    if (t && TABS.some(x => x.id === t)) dStore().tab = t;
  }

  function syncHash(tab) {
    const h = `#/book/decode/${tab}`;
    if (location.hash === h) return;
    try { history.replaceState(null, '', h); } catch (e) {}
    if (typeof Router !== 'undefined' && Array.isArray(Router.stack) && Router.stack.length) {
      Router.stack[Router.stack.length - 1] = h;
    }
  }

  /* ---------- Tab 1: 壹 · 2.0 vs 3.0 Diff Ledger ---------- */
  function renderMapTab(D, st) {
    const rows = D.evolution.filter(r => {
      if (st.std === '2.0' && !r.v20) return false;
      if (st.lv === '1-3' && !/HSK [123]$/.test(r.level)) return false;
      if (st.lv === '4' && r.level !== 'HSK 4') return false;
      if (st.lv === '5-6' && !/HSK [56]$/.test(r.level)) return false;
      if (st.lv === '7-9' && !/7/.test(r.level)) return false;
      if (st.lv === 'spk' && !/HSKK/.test(r.level)) return false;
      return true;
    });

    const single = st.std === '2.0' || st.std === '3.0';
    const cards = rows.map(r => {
      const show20 = st.std !== '3.0';
      const show30 = st.std !== '2.0';
      const addList = (r.added || []).map(x => `<span class="dc-diff-add">+ เพิ่มใน 3.0: ${esc(x)}</span>`).join('');
      const remList = (r.removed || []).map(x => `<span class="dc-diff-rem">− ตัดออก: ${esc(x)}</span>`).join('');

      return `<article class="dc-evo-row">
        <div class="dc-evo-head">
          <span class="dc-evo-lv">${esc(r.level)}</span>
          <span class="dc-evo-summary">${esc(r.keyChanges)}</span>
        </div>
        <div class="dc-evo-cols${single ? ' single' : ''}">
          ${show20 ? `<div class="dc-evo-col v20">
            <div class="dc-evo-col-h">
              <span class="dc-stamp v20">HSK 2.0 (มาตรฐานเดิม)</span>
              ${r.v20 ? `<b>${esc(r.v20.totalQ)} · ${esc(r.v20.min)}</b>` : '<b>ยังไม่มีในระบบ 2.0</b>'}
            </div>
            ${r.v20 ? `<p>${esc(r.v20.parts)}</p>
              <div class="dc-chip-row">${r.v20.types.map(t => `<span class="dc-type-chip hz" lang="zh-Hans">${esc(t)}</span>`).join('')}</div>`
              : '<p>ระดับขั้นสูงที่สร้างขึ้นใหม่ในมาตรฐาน HSK 3.0 (วัดครบ 5 ทักษะรวมแปลไทย→จีน)</p>'}
          </div>` : ''}
          ${show30 ? `<div class="dc-evo-col v30">
            <div class="dc-evo-col-h">
              <span class="dc-stamp v30">HSK 3.0 (ใหม่ 2025/2026)</span>
              <b>${esc(r.v30.totalQ)} · ${esc(r.v30.min)}</b>
            </div>
            <p>${esc(r.v30.parts)}</p>
            <div class="dc-chip-row">${r.v30.types.map(t => `<span class="dc-type-chip v30 hz" lang="zh-Hans">${esc(t)}</span>`).join('')}</div>
          </div>` : ''}
        </div>
        ${(addList || remList) ? `<div class="dc-diff-strip">${addList}${remList}</div>` : ''}
      </article>`;
    }).join('');

    return `<section class="dc-sec">
      <div class="dc-sec-head">
        <div>
          <h3>${svg('map')} บทที่ 1 · ตารางเทียบวิวัฒนาการข้อสอบ HSK 1–9 & HSKK (2.0 vs 3.0)</h3>
          <p>สรุปโครงสร้างจริงจาก 样卷 ทางการครบทุกระดับ + หลักสูตรปี 2025 กดกรอง 2.0 หรือ 3.0 เพื่อเจาะดูเฉพาะระบบได้ทันที</p>
        </div>
      </div>

      <div class="dc-brief-grid">
        <div class="dc-brief">
          <b>${svg('bulb')} กฎ 80/20 ของคนเตรียมสอบยุคเปลี่ยนผ่าน</b>
          <p><strong>80% ของกับดัก CTI ใน 2.0 และ 3.0 เหมือนกันเป๊ะ</strong> (คำหักมุมพาร์ตฟัง, ชนิดคำ/คู่คำ 搭配, ตัวลวงอ่านจับใจความ, ดูภาพแต่งประโยค) แปลว่าคลังข้อสอบเก่า HSK 2.0 (82 ชุด) ยังใช้ฝึกจับไต๋เพื่อไปสอบ HSK 3.0 ได้คุ้มสุด ๆ</p>
        </div>
        <div class="dc-brief red">
          <b>${svg('alert')} 4 จุดเปลี่ยนใหญ่ของ HSK 3.0 ที่ต้องซ้อมเพิ่ม</b>
          <p><strong>(1)</strong> HSK 2 เริ่มมีพาร์ตเขียน · <strong>(2)</strong> HSK 4 เพิ่ม <code>选句填空</code> + เรียงความ ≥80 字 · <strong>(3)</strong> HSK 5–6 ตัด <code>完成句子 / 病句 / 缩写</code> แทนด้วยเรียงย่อหน้า + ประกาศ/เรียงความ · <strong>(4)</strong> บังคับสอบพูด <code>口语</code> ตั้งแต่ HSK 3</p>
        </div>
      </div>

      <div class="dc-evo-list">${cards || '<div class="dc-empty">ไม่พบระดับที่ตรงกับตัวกรอง ลองกด "ล้างกรอง" ด้านบนครับ</div>'}</div>

      <div class="dc-bridge">
        <div>
          <b>พร้อมดูตัวอย่างโจทย์จริงและผ่าตัด 18 กับดักหรือยัง?</b>
          <span>ทุกกับดักในบทที่ 3 ยกข้อสอบจริงพร้อมรหัสชุดมาขีดฆ่าตัวลวงด้วยหมึกแดงให้เห็นจะ ๆ</span>
        </div>
        <div class="dc-bridge-acts">
          <button type="button" class="dc-btn red" data-dc-tab="traps">${svg('shield')} เปิดแฟ้ม 18 กับดัก CTI ${svg('arrowR')}</button>
          <a class="dc-btn" href="#/book/exam">${svg('exam')} ห้องสอบจริง VOL. 17</a>
        </div>
      </div>
    </section>`;
  }

  /* ---------- Tab 2: 贰 · 28 Patterns Monograph ---------- */
  function renderPatternsTab(D, st) {
    const items = D.patterns.filter(p => matchStd(p.std, st.std) && matchLevel(p.levels, st.lv) && matchSkill(p.skill, st.sk));
    const groups = ['listening', 'reading', 'writing', 'speaking', 'translation'];

    const html = groups.map(sk => {
      const list = items.filter(x => x.skill === sk);
      if (!list.length) return '';
      const sm = SKILL_META[sk];
      return `<div class="dc-pat-group">
        <h4 class="dc-group-h" style="--skc:${sm.c}">
          <span class="dc-group-pill"><span class="hz" lang="zh-Hans">${esc(sm.zh)}</span> · ${esc(sm.th)}</span>
          <small>${list.length} แพทเทิร์นโจทย์</small>
        </h4>
        <div class="dc-pat-grid">
          ${list.map(p => `<article class="dc-pat-card" style="--skc:${sm.c}">
            <div class="dc-pat-top">
              <div class="dc-pat-badges">
                ${stdStamp(p.std)}
                <span class="dc-lv-tag">ระดับ ${esc(p.levels.join(', '))}</span>
              </div>
              <span class="dc-code">${esc(p.id)}</span>
            </div>
            <h5 class="dc-pat-title">
              <span class="hz" lang="zh-Hans">${esc(p.zh)}</span>
              <small>${esc(p.th)}</small>
            </h5>
            ${p.sample ? `<div class="dc-pat-sample"><b>ตัวอย่างจริง · ${esc(p.sample.src)}</b><span>${tokenizeZh(p.sample.zh)}</span></div>` : ''}
            <div class="dc-pat-tests"><strong>สิ่งที่ข้อสอบวัด:</strong> ${esc(p.tests)}</div>
            <ol class="dc-steps">
              ${p.steps.map(s => `<li>${esc(s)}</li>`).join('')}
            </ol>
            <div class="dc-pat-foot">
              <span class="dc-foot-lbl">กับดักที่ซ่อนอยู่ในโจทย์นี้ (คลิกเพื่อวาร์ปไปแฟ้มผ่าตัด)</span>
              <div class="dc-trap-links">
                ${(p.traps || []).map(tid => {
                  const tObj = D.traps.find(x => x.id === tid);
                  return `<button type="button" class="dc-trap-chip" data-dc-jump-trap="${esc(tid)}" title="${tObj ? esc(tObj.th) : ''}">${svg('shield')} ${esc(tid)}${tObj ? ` · <span class="hz" lang="zh-Hans">${esc(tObj.zh.split('（')[0])}</span>` : ''}</button>`;
                }).join('')}
              </div>
            </div>
          </article>`).join('')}
        </div>
      </div>`;
    }).join('');

    return `<section class="dc-sec">
      <div class="dc-sec-head">
        <div>
          <h3>${svg('layers')} บทที่ 2 · สารานุกรม 28 แพทเทิร์นโจทย์ (${items.length} / ${D.patterns.length} 题型)</h3>
          <p>ทุกแบบโจทย์มีตัวอย่างหน้าตาข้อสอบจริง + สูตรทำ 3 ขั้น + ปุ่มวาร์ปไปดูกระบวนการหลอกของ CTI ทันที</p>
        </div>
      </div>
      ${html || '<div class="dc-empty">ไม่พบแพทเทิร์นที่ตรงกับตัวกรอง ลองกด "ล้างกรอง" ด้านบนครับ</div>'}
    </section>`;
  }

  /* ---------- Tab 3: 叁 · 18 CTI Trap Case Dossiers (With Real Exam Specimen Clippings!) ---------- */
  function renderTrapsTab(D, st) {
    const items = D.traps.filter(t => matchStd(t.std, st.std) && matchLevel(t.levels, st.lv) && matchSkill(t.skill, st.sk));
    const mCount = Object.values(st.mastered).filter(Boolean).length;

    const cards = items.map((tr, idx) => {
      const done = !!st.mastered[tr.id];
      const ex = tr.example || null;
      const caseNum = String(idx + 1).padStart(2, '0');

      const optsHtml = (ex && Array.isArray(ex.opts) && ex.opts.length)
        ? `<div class="dc-spec-opts">${ex.opts.map((o, oi) => {
            const isAns = oi === ex.ansIdx;
            const isBait = oi === ex.baitIdx;
            const cls = `dc-spec-opt${isAns ? ' is-ans' : isBait ? ' is-bait' : ''}`;
            const tag = isAns
              ? '<span class="dc-mark-tag ans">เฉลยจริง</span>'
              : isBait
                ? '<span class="dc-mark-tag bait">เหยื่อล่อ</span>'
                : '';
            return `<div class="${cls}"><span class="dc-opt-txt">${tokenizeZh(o, true)}</span>${tag}</div>`;
          }).join('')}</div>`
        : '';

      return `<article class="dc-case${done ? ' is-done' : ''}" id="dcTrap_${esc(tr.id)}">
        <div class="dc-case-head">
          <div class="dc-case-meta">
            <span class="dc-case-no">CASE ${caseNum} · ${esc(tr.id)}</span>
            ${skillTag(tr.skill)}
            ${stdStamp(tr.std)}
            <span class="dc-lv-tag">ระดับ ${esc(tr.levels.join(', '))}</span>
          </div>
          <button type="button" class="dc-mast-btn${done ? ' on' : ''}" data-dc-mast="${esc(tr.id)}">
            ${svg('check')} <span>${done ? 'ปิดคดีนี้แล้ว' : 'บันทึกว่าเข้าใจ'}</span>
          </button>
        </div>

        <h4 class="dc-case-title">
          <span class="hz" lang="zh-Hans">${esc(tr.zh)}</span>
          <small>${esc(tr.th)}</small>
        </h4>

        ${tr.corpusEvidence ? `<div class="dc-ev-strip">${svg('chart')} <span><strong>หลักฐานจากคลังข้อสอบจริง:</strong> ${esc(tr.corpusEvidence)}</span></div>` : ''}

        <div class="dc-case-cols">
          <div class="dc-case-box bait">
            <div class="dc-box-h">${svg('alert')} กลไกวางล่อของคนออกข้อสอบ</div>
            <p>${esc(tr.mechanism)}</p>
          </div>
          <div class="dc-case-box counter">
            <div class="dc-box-h">${svg('bulb')} สูตรจับพิรุธใน 5 วินาที</div>
            <p>${esc(tr.counter)}</p>
          </div>
        </div>

        ${(tr.signals && tr.signals.length) ? `<div class="dc-sig-row">
          <span class="dc-sig-lbl">คำสัญญาณอันตราย:</span>
          ${tr.signals.map(sg => typeof sg === 'object'
            ? `<span class="dc-sig-pill"><span class="hz" lang="zh-Hans">${tokenizeZh(sg.zh)}</span><small>${esc(sg.note)}</small></span>`
            : `<span class="dc-sig-pill"><span>${esc(sg)}</span></span>`).join('')}
        </div>` : ''}

        ${ex ? `<div class="dc-slip">
          <div class="dc-slip-bar">
            <span class="dc-slip-src">${svg('clip')} 真题切片 · ${esc(ex.source)}</span>
            <span class="dc-slip-hint">แตะคำจีนเปิดดิก 5 ภาษาได้ทุกคำ</span>
          </div>
          <div class="dc-slip-zh">${tokenizeZh(ex.zh, true)}</div>
          <div class="dc-slip-th">${esc(ex.th)}</div>
          ${optsHtml}
          <div class="dc-aut-split">
            <div class="dc-note-red"><b>${svg('cross')} จุดที่ผู้สอบโดนหลอก:</b> ${esc(ex.bait)}</div>
            <div class="dc-note-jade"><b>${svg('check')} จุดเฉลยแท้ (红笔批注):</b> ${esc(ex.answer)}</div>
          </div>
        </div>` : ''}

        ${(tr.gids && tr.gids.length) ? `<div class="dc-glinks">
          <span class="dc-sig-lbl">ไวยากรณ์ต้นตอ (Grammar Book):</span>
          ${tr.gids.map(g => `<a class="dc-glink" href="#/book/grammar/${esc(g.id)}">${svg('book')} ${esc(g.id)} · <span>${esc(g.lbl)}</span> ${svg('arrowR')}</a>`).join('')}
        </div>` : ''}
      </article>`;
    }).join('');

    return `<section class="dc-sec">
      <div class="dc-sec-head">
        <div>
          <h3>${svg('shield')} บทที่ 3 · แฟ้มผ่าตัด 18 กับดัก CTI (${items.length} / ${D.traps.length} คดี · ปิดคดีแล้ว <span data-dc-mcount>${mCount}</span>/${D.traps.length})</h3>
          <p>ทุกคดีแปะกระดาษข้อสอบจริง (真题切片) พร้อมรอยขีดฆ่าเหยื่อล่อด้วยหมึกแดงและชี้จุดเฉลยทางการทีละข้อ</p>
        </div>
      </div>
      <div class="dc-trap-list">${cards || '<div class="dc-empty">ไม่พบกับดักที่ตรงกับตัวกรอง ลองกด "ล้างกรอง" ด้านบนครับ</div>'}</div>
    </section>`;
  }

  /* ---------- Tab 4: 肆 · Arsenal, All 4 Corpus Charts & Official Rubrics ---------- */
  function renderArsenalTab(D) {
    const S = D.stats;
    const A = D.arsenal;
    const barList = (pairs, color, wide, zhLabels) => {
      const mx = Math.max(1, ...pairs.map(p => p[1]));
      return `<div class="dc-bars">${pairs.map(([w, c]) => `<div class="dc-bar-row${wide ? ' wide' : ''}">
        <span class="dc-bar-lbl${zhLabels ? ' hz' : ''}"${zhLabels ? ' lang="zh-Hans"' : ''}>${zhLabels ? tokenizeZh(w) : esc(w)}</span>
        <div class="dc-bar-track"><span style="width:${Math.round(c / mx * 100)}%;background:${color}"></span></div>
        <b class="dc-bar-val">${c}</b>
      </div>`).join('')}</div>`;
    };

    const skelMax = Math.max(1, ...A.arrangeSkeletons.map(x => x.count));

    return `<section class="dc-sec">
      <div class="dc-sec-head">
        <div>
          <h3>${svg('award')} บทที่ 4 · อาวุธลับความถี่สูง & เกณฑ์ให้คะแนนทางการ</h3>
          <p>สถิติจริงครบ 4 ชุดจาก 151 PDF + 10 ฉากทองคำ + 7 โครงสร้างเรียงคำ + 18 คู่คำ 搭配 + 6 โรค病句จาก H61001 จริง + รูบริก HSK/HSKK-pingfen</p>
        </div>
      </div>

      <!-- 4 Empirical Corpus Frequency Charts (2x2 Monograph Grid) -->
      <div class="dc-ars-grid2">
        <div class="dc-slab">
          <h4 class="dc-slab-h">${svg('chart')} คำหักมุมพาร์ตฟังที่ออกบ่อยสุด (คลัง HSK 4)</h4>
          <p class="dc-slab-sub">ได้ยินคำเหล่านี้เมื่อไร หูผึ่งรอฟังประโยคถัดไปทันที — คำตอบจริงอยู่ข้างหลัง!</p>
          ${barList(S.hsk4Twist, 'var(--dc-red)', false, true)}
        </div>
        <div class="dc-slab">
          <h4 class="dc-slab-h">${svg('chart')} คำยึดโยงท็อป 10 ในเรียงประโยค / เติมประโยค</h4>
          <p class="dc-slab-sub">สรรพนาม 这 / 他 / 它 / 那 / 她 ครอง 5 อันดับแรก — ห้ามเอาขึ้นประโยคเปิดเรื่อง!</p>
          ${barList(S.hsk4OrderAnchors, 'var(--dc-cobalt)', false, true)}
        </div>
      </div>

      <div class="dc-ars-grid2">
        <div class="dc-slab">
          <h4 class="dc-slab-h">${svg('chart')} 7 แนวคำถามพาร์ตฟังที่ออกบ่อยที่สุด (ครั้ง)</h4>
          <p class="dc-slab-sub">คำถามเวลา·ตัวเลข·ราคา ครองอันดับ 1 (102 ครั้ง) รองลงมาคือสรุปรายละเอียดและสาเหตุ</p>
          ${barList(S.hsk4ListenStems, 'var(--dc-ink)', true, false)}
        </div>
        <div class="dc-slab">
          <h4 class="dc-slab-h">${svg('chart')} 5 แนวคำถามพาร์ตอ่านที่ออกบ่อยที่สุด (ครั้ง)</h4>
          <p class="dc-slab-sub">ระวัง! คำถามกลับด้าน (不正确 / 没提到) พุ่งขึ้นอันดับ 1 แซงใจความหลัก!</p>
          ${barList(S.hsk4ReadStems, 'var(--dc-jade)', true, false)}
        </div>
      </div>

      <!-- 10 Golden Listening Scenes -->
      <div class="dc-slab">
        <h4 class="dc-slab-h">${svg('target')} แผนที่ 10 ฉากทองคำพาร์ตฟัง (เดาสถานที่ได้ใน 2 วินาที)</h4>
        <p class="dc-slab-sub">แตะคำศัพท์จีนทุกคำเพื่อเปิดพจนานุกรม 5 ภาษาพร้อมเสียงอ่าน</p>
        <div class="dc-scene-grid">
          ${A.goldenScenes.map(sc => `<div class="dc-scene-card">
            <div class="dc-scene-name">${esc(sc.scene)}</div>
            <div class="dc-chip-row">${sc.clues.map(w => `<span class="dc-clue-chip hz" lang="zh-Hans">${tokenizeZh(w)}</span>`).join('')}</div>
          </div>`).join('')}
        </div>
      </div>

      <!-- 7 Arrange Skeletons -->
      <div class="dc-slab">
        <h4 class="dc-slab-h">${svg('layers')} 7 โครงสร้างทองคำของ 完成句子 (สแกนจริง HSK 4 จำนวน ${S.arrangeTotal4} ข้อ + HSK 3 จำนวน ${S.arrangeTotal3} ข้อ)</h4>
        <p class="dc-slab-sub">กว่า 70% ของข้อสอบเรียงคำทั้งหมดวนอยู่ใน 7 โครงสร้างนี้ — ล็อกแกนก่อนเสียบคำอื่นเสมอ!</p>
        <div class="dc-skel-list">
          ${A.arrangeSkeletons.map(sk => `<div class="dc-skel-row">
            <div class="dc-skel-top">
              <b>${esc(sk.name)}</b>
              <span class="dc-skel-cnt">พบ ${sk.count} ข้อ</span>
            </div>
            <div class="dc-bar-track sm"><span style="width:${Math.round(sk.count / skelMax * 100)}%;background:var(--dc-amber)"></span></div>
            <div class="dc-skel-f"><strong>สูตรวางคำ:</strong> ${esc(sk.formula)}</div>
            <div class="dc-skel-ex">
              <span><span class="hz" lang="zh-Hans">${tokenizeZh(sk.ex)}</span>${sk.src ? `<span class="dc-skel-src">[${esc(sk.src)}]</span>` : ''}</span>
              <a class="dc-glink sm" href="#/book/grammar/${esc(sk.gid)}">${svg('book')} ${esc(sk.gid)} ${svg('arrowR')}</a>
            </div>
          </div>`).join('')}
        </div>
      </div>

      <!-- 18 Collocations -->
      <div class="dc-slab">
        <h4 class="dc-slab-h">${svg('link')} 18 คู่คำ 固定搭配 ที่ออกหลอกซ้ำบ่อยที่สุด (HSK 4–6)</h4>
        <p class="dc-slab-sub">ท่องเป็นคู่กริยา+กรรม จะตัดช้อยส์ R1 ได้เร็วขึ้น 2 เท่า</p>
        <div class="dc-coll-grid">
          ${A.topCollocations.map(c => `<div class="dc-coll-item">
            <div class="dc-coll-top">
              <span class="dc-coll-zh">${tokenizeZh(c.zh, true)}</span>
              <span class="dc-lv-tag">HSK ${esc(c.lv)}</span>
            </div>
            <div class="dc-coll-th">${esc(c.th)}</div>
            <div class="dc-coll-note">${esc(c.note)}</div>
          </div>`).join('')}
        </div>
      </div>

      <!-- 6 Real H61001 Bingju Illnesses -->
      <div class="dc-slab">
        <h4 class="dc-slab-h">${svg('alert')} 6 โรคประจำตัวของประโยคผิดไวยากรณ์ (ยกตัวอย่างจริงจาก HSK 6 H61001)</h4>
        <p class="dc-slab-sub">ทุกโรคมีทั้งประโยคป่วยจริงจากข้อสอบและประโยคที่แก้หายแล้ว 100%</p>
        <div class="dc-bj-grid">
          ${A.bingjuSix.map(b => `<div class="dc-bj-card">
            <div class="dc-bj-h">
              <span class="dc-case-no">โรคที่ ${esc(b.code)}</span>
              <b class="hz" lang="zh-Hans">${esc(b.zh)}</b>
              <small>${esc(b.th)}</small>
            </div>
            ${b.src ? `<div class="dc-bj-src">${svg('clip')} ${esc(b.src)}</div>` : ''}
            <div class="dc-note-red"><b>${svg('cross')} ประโยคป่วย:</b> <span class="hz" lang="zh-Hans">${tokenizeZh(b.bad)}</span></div>
            <div class="dc-note-jade"><b>${svg('check')} แก้หายแล้ว:</b> <span class="hz" lang="zh-Hans">${tokenizeZh(b.fix)}</span></div>
          </div>`).join('')}
        </div>
      </div>

      <!-- Official Scoring Rubrics -->
      <div class="dc-ars-grid2">
        <div class="dc-slab">
          <h4 class="dc-slab-h">${svg('award')} เกณฑ์ให้คะแนนข้อเขียนทางการ (HSK-pingfen.pdf)</h4>
          <ul class="dc-rub-list">${A.officialRubrics.writing.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
        </div>
        <div class="dc-slab">
          <h4 class="dc-slab-h">${svg('award')} เกณฑ์ให้คะแนนสอบพูดทางการ (HSKK-pingfen.pdf)</h4>
          <ul class="dc-rub-list">${A.officialRubrics.speaking.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
        </div>
      </div>
    </section>`;
  }

  /* ---------- Tab 5: 伍 · Real Exam Trap Lab (19 Drills · ZERO Spoilers!) ---------- */
  function renderLabTab(D, st) {
    const items = D.lab.filter(q => matchStd(q.std, st.std) && matchLevel(q.lv, st.lv) && matchSkill(q.skill, st.sk));
    const total = D.lab.length;
    const answered = Object.keys(st.labAns).length;
    const correct = D.lab.filter(q => st.labAns[q.id] === q.ans).length;

    const cards = items.map((q, idx) => {
      const picked = st.labAns[q.id];
      const hasPick = picked != null;
      const isRight = hasPick && picked === q.ans;
      const trObj = D.traps.find(x => x.id === q.trap);
      const showTh = hasPick || labHintOpen.has(q.id);
      const stemZhClass = isMostlyZh(q.stemZh) ? 'dc-lab-stem hz' : 'dc-lab-stem ui-txt';

      return `<article class="dc-lab-card${hasPick ? (isRight ? ' ok' : ' bad') : ''}" data-dc-labcard="${esc(q.id)}">
        <div class="dc-lab-top">
          <span class="dc-lab-no">ด่าน ${String(idx + 1).padStart(2, '0')}</span>
          ${skillTag(q.skill)}
          ${stdStamp(q.std)}
          <span class="dc-lv-tag">${esc(q.lv)}</span>
          <span class="dc-lab-stat" data-dc-lstat="${esc(q.id)}">${hasPick ? (isRight ? `${svg('check')} จับไต๋สำเร็จ!` : `${svg('cross')} ติดกับดักแล้ว!`) : 'ยังไม่ตอบ'}</span>
        </div>

        <div class="dc-lab-stembox">
          <div class="${stemZhClass}">${tokenizeZh(q.stemZh, true)}</div>
          <div class="dc-lab-hint-row" data-dc-hrow="${esc(q.id)}"${hasPick ? ' hidden' : ''}>
            <button type="button" class="dc-hint-btn" data-dc-hint="${esc(q.id)}">${svg(showTh ? 'eyeOff' : 'eye')} ${showTh ? 'ซ่อนคำแปลไทย' : 'ขอดูคำแปลไทย (ตัวช่วย)'}</button>
          </div>
          <div class="dc-slip-th" data-dc-lth="${esc(q.id)}"${showTh ? '' : ' hidden'}>${esc(q.stemTh)}</div>
        </div>

        <div class="dc-lab-opts">
          ${q.opts.map((o, oi) => {
            let cls = 'dc-lab-opt';
            if (hasPick) {
              if (oi === q.ans) cls += ' right';
              else if (oi === picked) cls += ' wrong';
            }
            return `<button type="button" class="${cls}" data-dc-pick="${esc(q.id)}:${oi}"><span class="dc-opt-txt">${tokenizeZh(o, true, false)}</span></button>`;
          }).join('')}
        </div>

        <div class="dc-lab-exp" data-dc-lexp="${esc(q.id)}"${hasPick ? '' : ' hidden'}>
          <div class="dc-lab-exp-h">
            <span>${svg('shield')} ผ่าตัดกับดัก: ${esc(q.trap)}${trObj ? ` · <span class="hz" lang="zh-Hans">${esc(trObj.zh)}</span>` : ''}</span>
            ${q.source ? `<span class="dc-lab-src-tag">${svg('clip')} แหล่งจริง: ${esc(q.source)}</span>` : ''}
          </div>
          <p>${esc(q.why)}</p>
          <div class="dc-lab-exp-acts">
            <button type="button" class="dc-trap-chip" data-dc-jump-trap="${esc(q.trap)}">${svg('shield')} เปิดแฟ้มคดี ${esc(q.trap)}</button>
            ${q.gid ? `<a class="dc-glink sm" href="#/book/grammar/${esc(q.gid)}">${svg('book')} Grammar ${esc(q.gid)} ${svg('arrowR')}</a>` : ''}
          </div>
        </div>
      </article>`;
    }).join('');

    return `<section class="dc-sec">
      <div class="dc-sec-head">
        <div>
          <h3>${svg('target')} บทที่ 5 · ด่านจับไต๋โจทย์จริง (${items.length} ด่าน · ไม่ซ้ำกับบทที่ 3!)</h3>
          <p>ทุกด่านยกข้อสอบจริงจากคลัง 2.0 & 3.0 ซ่อนคำแปลก่อนตอบเพื่อวัดสายตาจับกับดักจริง (กดขอคำแปลได้ทุกข้อ)</p>
        </div>
        <div class="dc-lab-scorebox">
          <span data-dc-lscore>คะแนนจับไต๋: <b>${correct} / ${total}</b> (ตอบแล้ว ${answered})</span>
          <button type="button" class="dc-btn sm" data-dc-lab-reset="1">${svg('retry')} เริ่มทำใหม่</button>
        </div>
      </div>
      <div class="dc-lab-list">${cards || '<div class="dc-empty">ไม่พบด่านที่ตรงกับตัวกรอง ลองกด "ล้างกรอง" ด้านบนครับ</div>'}</div>
      <div class="dc-bridge">
        <div>
          <b>จับไต๋โจทย์จริงได้คล่องแล้ว ลุยข้อสอบเต็มชุดต่อเลย!</b>
          <span>ในห้องสอบ VOL. 17 มีทั้งข้อสอบ HSK 4 (3.0) และ HSK 4 (2.0 H41001) จับเวลาจริงทั้งคอมฯ และกระดาษ</span>
        </div>
        <div class="dc-bridge-acts">
          <a class="dc-btn red" href="#/book/exam">${svg('exam')} เข้าห้องสอบ VOL. 17 ${svg('arrowR')}</a>
        </div>
      </div>
    </section>`;
  }

  /* ---------- Main Shell Renderer ---------- */
  function renderBook() {
    const D = window.OFFY_DECODE;
    if (!D) return '<div class="dc"><p class="muted">กำลังโหลดข้อมูล VOL. 18...</p></div>';
    const st = dStore();
    const mCount = Object.values(st.mastered).filter(Boolean).length;
    const labOk = D.lab.filter(q => st.labAns[q.id] === q.ans).length;
    const showFilters = st.tab !== 'arsenal';

    let tabBody = '';
    if (st.tab === 'map') tabBody = renderMapTab(D, st);
    else if (st.tab === 'patterns') tabBody = renderPatternsTab(D, st);
    else if (st.tab === 'traps') tabBody = renderTrapsTab(D, st);
    else if (st.tab === 'arsenal') tabBody = renderArsenalTab(D);
    else tabBody = renderLabTab(D, st);

    const rootCls = `dc fs-${st.sz || 'md'}${st.py ? '' : ' no-py'}`;

    return `<div class="${rootCls}" id="dcApp">
      <!-- Broadsheet Forensic Masthead -->
      <header class="dc-masthead">
        <div class="dc-mast-top">
          <div>
            <div class="dc-mast-kicker">${esc(D.meta.code || 'CASEBOOK NO. 18')}</div>
            <div class="dc-mast-title">
              <h2 class="dc-mast-zh" lang="zh-Hans">${esc(D.meta.titleZh)}</h2>
              <span class="dc-mast-th">${esc(D.meta.titleTh)}</span>
            </div>
            <p class="dc-mast-sub">${esc(D.meta.subtitle)}</p>
          </div>
          <div class="dc-mast-r">
            <div class="dc-chop" aria-hidden="true">
              <b lang="zh-Hans">真题解剖</b>
              <small>CTI FORENSICS</small>
            </div>
            <div class="dc-mast-acts">
              <button type="button" class="dc-btn red" data-dc-tab="traps">${svg('shield')} แฟ้ม 18 กับดัก</button>
              <button type="button" class="dc-btn" data-dc-tab="lab">${svg('target')} ด่านโจทย์จริง (${labOk}/${D.lab.length})</button>
            </div>
          </div>
        </div>
        <div class="dc-ledger">
          <div class="dc-led-cell">
            <span class="dc-led-k">คลังที่วิเคราะห์จริง</span>
            <span class="dc-led-v"><em>${D.meta.corpus.text_pdfs}</em> PDF · ${D.meta.corpus.zh_chars.toLocaleString()} 字</span>
          </div>
          <div class="dc-led-cell">
            <span class="dc-led-k">ข้อสอบจริงที่ยกมาผ่า</span>
            <span class="dc-led-v"><em>${D.meta.corpus.real_specimens || 37}</em> ข้อ (HSK 3–9 & HSKK)</span>
          </div>
          <div class="dc-led-cell">
            <span class="dc-led-k">ปิดคดีกับดักแล้ว</span>
            <span class="dc-led-v"><em data-dc-hero-m>${mCount}/${D.traps.length}</em> คดี</span>
          </div>
          <div class="dc-led-cell">
            <span class="dc-led-k">ผ่านด่านโจทย์จริง</span>
            <span class="dc-led-v"><em data-dc-hero-l>${labOk}/${D.lab.length}</em> ด่าน</span>
          </div>
        </div>
      </header>

      <!-- Archival Index Rail (壹 贰 叁 肆 伍) -->
      <nav class="dc-tabs" role="tablist" aria-label="บทในแฟ้มผ่าตัดข้อสอบ">
        ${TABS.map(t => `<button type="button" role="tab" aria-selected="${st.tab === t.id}" class="dc-tab${st.tab === t.id ? ' on' : ''}" data-dc-tab="${t.id}">
          <span class="dc-tab-num" lang="zh-Hans">${t.cn}</span>
          <span class="dc-tab-txt">
            <b>${esc(t.th)}</b>
            <small class="hz" lang="zh-Hans">${esc(t.zh)}</small>
          </span>
        </button>`).join('')}
      </nav>

      <!-- Sticky Unified Filter & Reader Bar -->
      <div class="dc-toolbar">
        ${showFilters ? `<div class="dc-fgroup" aria-label="กรองมาตรฐาน">
          <span class="dc-flbl">${svg('filter')} ระบบ</span>
          ${[['all', 'ทั้งหมด'], ['2.0', '2.0'], ['3.0', '3.0']].map(([v, l]) => `<button type="button" class="dc-fbtn${st.std === v ? ' on' : ''}" data-dc-std="${v}">${l}</button>`).join('')}
        </div>
        <div class="dc-fgroup" aria-label="กรองระดับ">
          <span class="dc-flbl">ระดับ</span>
          ${[['all', 'ทั้งหมด'], ['1-3', '1–3'], ['4', 'HSK 4'], ['5-6', '5–6'], ['7-9', '7–9'], ['spk', 'พูด']].map(([v, l]) => `<button type="button" class="dc-fbtn${st.lv === v ? ' on' : ''}" data-dc-lv="${v}">${l}</button>`).join('')}
        </div>
        ${st.tab !== 'map' ? `<div class="dc-fgroup" aria-label="กรองทักษะ">
          <span class="dc-flbl">ทักษะ</span>
          ${[['all', 'ทุกทักษะ'], ['listening', 'ฟัง'], ['reading', 'อ่าน'], ['writing', 'เขียน'], ['speaking', 'พูด'], ['translation', 'แปล']].map(([v, l]) => `<button type="button" class="dc-fbtn${st.sk === v ? ' on' : ''}" data-dc-sk="${v}">${l}</button>`).join('')}
        </div>` : ''}` : '<span class="dc-flbl">โหมดสรุปสถิติจริงและเกณฑ์คะแนนรวมทุกระดับ</span>'}

        <div class="dc-tools-r">
          <button type="button" class="dc-ctrl${st.py ? ' on' : ''}" data-dc-tog="py">${svg(st.py ? 'eye' : 'eyeOff')} พินอิน</button>
          <button type="button" class="dc-ctrl" data-dc-tog="sz">${{ sm: 'อักษร: เล็ก', md: 'อักษร: กลาง', lg: 'อักษร: ใหญ่' }[st.sz] || 'อักษร: กลาง'}</button>
          ${(st.std !== 'all' || st.lv !== 'all' || st.sk !== 'all') ? `<button type="button" class="dc-ctrl" data-dc-reset-f="1">${svg('retry')} ล้างกรอง</button>` : ''}
        </div>
      </div>

      <!-- Active Chapter Stage -->
      <div class="dc-stage">${tabBody}</div>
    </div>`;
  }

  function draw() {
    const body = $('#bkBody');
    if (!body || Book.id !== ID) return;
    $('#bkVol').textContent = 'VOL. 18 · Casebook';
    $('#bkTitle').innerHTML = '<span class="hz" lang="zh-Hans">考题解码</span>';
    $('#bkToc').hidden = true;
    body.innerHTML = renderBook();
  }

  /* ---------- Hook into Book Lifecycle ---------- */
  const show0 = Book.show, render0 = Book.render;
  Book.show = function (id) {
    if (id === ID) parseRoute();
    return show0.apply(this, arguments);
  };
  Book.render = function () {
    const r = render0.apply(this, arguments);
    const on = this.id === ID;
    $('#v-book').classList.toggle('dc-on', on);
    if (on) draw();
    return r;
  };

  /* ---------- Event Delegation (Zero-Bounce In-Place Updates) ---------- */
  $('#bkBody').addEventListener('click', e => {
    if (Book.id !== ID) return;
    const D = window.OFFY_DECODE;
    if (!D) return;
    const st = dStore();

    // 1. Tappable Chinese words -> 5-Language Dict
    const tok = e.target.closest('[data-dcw]');
    if (tok) {
      e.stopPropagation();
      sfx('tap');
      openWordSheet(tok.dataset.dcw, tok.dataset.dcapp);
      return;
    }

    // 2. Chapter Tab Switch
    const tabBtn = e.target.closest('[data-dc-tab]');
    if (tabBtn) {
      const next = tabBtn.dataset.dcTab;
      if (TABS.some(t => t.id === next)) {
        st.tab = next;
        saveState(); sfx('tap');
        syncHash(next);
        draw();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    // 3. Jump directly to a specific CTI Trap Case File
    const jTrap = e.target.closest('[data-dc-jump-trap]');
    if (jTrap) {
      const tid = jTrap.dataset.dcJumpTrap;
      st.tab = 'traps';
      st.std = 'all'; st.lv = 'all'; st.sk = 'all';
      saveState(); sfx('tap');
      syncHash('traps');
      draw();
      const target = document.getElementById(`dcTrap_${tid}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.remove('dc-flash'); void target.offsetWidth; target.classList.add('dc-flash');
      }
      return;
    }

    // 4. Unified Filters
    const stdBtn = e.target.closest('[data-dc-std]');
    if (stdBtn) { st.std = stdBtn.dataset.dcStd; saveState(); sfx('tap'); draw(); return; }
    const lvBtn = e.target.closest('[data-dc-lv]');
    if (lvBtn) { st.lv = lvBtn.dataset.dcLv; saveState(); sfx('tap'); draw(); return; }
    const skBtn = e.target.closest('[data-dc-sk]');
    if (skBtn) { st.sk = skBtn.dataset.dcSk; saveState(); sfx('tap'); draw(); return; }
    if (e.target.closest('[data-dc-reset-f]')) {
      st.std = 'all'; st.lv = 'all'; st.sk = 'all';
      saveState(); sfx('tap'); draw(); return;
    }

    // 5. Reader Toggles (Pinyin / Font Size — instant in-place!)
    const tog = e.target.closest('[data-dc-tog]');
    if (tog) {
      const k = tog.dataset.dcTog;
      const app = $('#dcApp');
      if (k === 'py') {
        st.py = !st.py; saveState(); sfx(st.py ? 'on' : 'off');
        if (app) app.classList.toggle('no-py', !st.py);
        tog.classList.toggle('on', st.py);
        tog.innerHTML = `${svg(st.py ? 'eye' : 'eyeOff')} พินอิน`;
      } else if (k === 'sz') {
        const order = ['sm', 'md', 'lg'];
        st.sz = order[(order.indexOf(st.sz || 'md') + 1) % order.length];
        saveState(); sfx('tap');
        if (app) { app.classList.remove('fs-sm', 'fs-md', 'fs-lg'); app.classList.add(`fs-${st.sz}`); }
        tog.textContent = { sm: 'อักษร: เล็ก', md: 'อักษร: กลาง', lg: 'อักษร: ใหญ่' }[st.sz];
      }
      return;
    }

    // 6. Per-Card Thai Translation Hint Toggle in Trap Lab (instant in-place!)
    const hintBtn = e.target.closest('[data-dc-hint]');
    if (hintBtn) {
      const qid = hintBtn.dataset.dcHint;
      if (labHintOpen.has(qid)) labHintOpen.delete(qid); else labHintOpen.add(qid);
      const show = labHintOpen.has(qid);
      sfx('tap');
      hintBtn.innerHTML = `${svg(show ? 'eyeOff' : 'eye')} ${show ? 'ซ่อนคำแปลไทย' : 'ขอดูคำแปลไทย (ตัวช่วย)'}`;
      const thEl = $(`[data-dc-lth="${qid}"]`);
      if (thEl) thEl.hidden = !show;
      return;
    }

    // 7. Mastery Case-Close Button (instant in-place!)
    const mastBtn = e.target.closest('[data-dc-mast]');
    if (mastBtn) {
      const tid = mastBtn.dataset.dcMast;
      if (st.mastered[tid]) delete st.mastered[tid]; else st.mastered[tid] = true;
      saveState(); sfx(st.mastered[tid] ? 'on' : 'off');
      const on = !!st.mastered[tid];
      mastBtn.classList.toggle('on', on);
      const sp = mastBtn.querySelector('span'); if (sp) sp.textContent = on ? 'ปิดคดีนี้แล้ว' : 'บันทึกว่าเข้าใจ';
      const card = mastBtn.closest('.dc-case'); if (card) card.classList.toggle('is-done', on);
      const mCount = Object.values(st.mastered).filter(Boolean).length;
      const mc = $('[data-dc-mcount]'); if (mc) mc.textContent = String(mCount);
      const hm = $('[data-dc-hero-m]'); if (hm) hm.textContent = `${mCount}/${D.traps.length}`;
      return;
    }

    // 8. Trap Lab Answer Pick (instant in-place, zero scroll jump, reveals Thai + real source!)
    const pickBtn = e.target.closest('[data-dc-pick]');
    if (pickBtn) {
      const [qid, idxStr] = pickBtn.dataset.dcPick.split(':');
      const oi = +idxStr;
      const q = D.lab.find(x => x.id === qid);
      if (!q) return;
      st.labAns[qid] = oi;
      saveState();
      const isRight = oi === q.ans;
      sfx(isRight ? 'correct' : 'wrong');

      const card = pickBtn.closest('.dc-lab-card');
      if (card) {
        card.classList.toggle('ok', isRight);
        card.classList.toggle('bad', !isRight);
        $$('[data-dc-pick]', card).forEach(b => {
          const bi = +b.dataset.dcPick.split(':')[1];
          b.classList.toggle('right', bi === q.ans);
          b.classList.toggle('wrong', bi === oi && bi !== q.ans);
        });
        const stat = $(`[data-dc-lstat="${qid}"]`, card);
        if (stat) stat.innerHTML = isRight ? `${svg('check')} จับไต๋สำเร็จ!` : `${svg('cross')} ติดกับดักแล้ว!`;
        const hrow = $(`[data-dc-hrow="${qid}"]`, card);
        if (hrow) hrow.hidden = true;
        const lth = $(`[data-dc-lth="${qid}"]`, card);
        if (lth) lth.hidden = false;
        const exp = $(`[data-dc-lexp="${qid}"]`, card);
        if (exp) exp.hidden = false;
      }
      const answered = Object.keys(st.labAns).length;
      const correct = D.lab.filter(x => st.labAns[x.id] === x.ans).length;
      const sc = $('[data-dc-lscore]'); if (sc) sc.innerHTML = `คะแนนจับไต๋: <b>${correct} / ${D.lab.length}</b> (ตอบแล้ว ${answered})`;
      const hl = $('[data-dc-hero-l]'); if (hl) hl.textContent = `${correct}/${D.lab.length}`;
      return;
    }

    // 9. Reset Trap Lab
    if (e.target.closest('[data-dc-lab-reset]')) {
      st.labAns = {};
      labHintOpen.clear();
      saveState(); sfx('tap');
      draw();
      toast('รีเซ็ตด่านโจทย์จริงทั้งหมดแล้ว ลุยรอบใหม่ได้เลย', { icon: 'retry', ms: 1800 });
    }
  });
})();
