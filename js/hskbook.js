'use strict';
/* =====================================================================
   Library of Limu · new offy v6 — VOL. 16 考试大纲 (HSK 3.0 Exam Syllabus)
   Routes:
     #/book/hskspec                 → Overview (HSK 1–9 matrix + readiness)
     #/book/hskspec/<lv>            → Specific level (1, 2, 3, 4, 5, 6, 7-9)
     #/book/hskspec/<lv>/<tab>      → Specific level & tab (overview|tasks|topics|writing|vocab)
   Lazy data: data/hskspec.js (window.OFFY_HSKSPEC)
   User checklists persist in Store.d.hskspec ({ tk: {}, wr: {} }) with Cloud Sync.
   ===================================================================== */
(function hskbook() {
  const ID = 'hskspec';
  const SRC = 'data/hskspec.js?v=1.0.0';
  const TABS = ['overview', 'tasks', 'topics', 'writing', 'vocab'];
  const LV_KEYS = ['all', '1', '2', '3', '4', '5', '6', '7-9'];
  const LV_COLORS = {
    all: 'var(--accent)',
    '1': '#2c8259', '2': '#2e7d8f', '3': '#2e6aa8',
    '4': '#74489d', '5': '#c2631f', '6': '#b0433a', '7-9': '#8a3a5c'
  };
  const SK_META = {
    L: ['ฟัง', 'Listen', '听'],
    S: ['พูด', 'Speak', '说'],
    R: ['อ่าน', 'Read', '读'],
    W: ['เขียน', 'Write', '写'],
    T: ['แปล', 'Translate', '译']
  };
  const SEC_COLORS = {
    listen: '#2e6aa8', read: '#2c8259', write: '#74489d', trans: '#c2631f', speak: '#b0433a'
  };
  const DICT_TOPICS = new Set(['基本信息', '日常生活', '教育情况', '职场生活', '文化与传统', '当代社会', '自然与环境']);

  Object.assign(window.OFFY_EN || {}, {
    'ข้อกำหนดการสอบ HSK 3.0': 'HSK 3.0 Exam Syllabus',
    'ภาพรวม & ข้อสอบ': 'Overview & Exam',
    'ภารกิจ Can-Do': 'Can-Do Tasks',
    'หัวข้อสื่อสาร': 'Topics',
    'อักษรเขียนมือ': 'Handwriting',
    'ศัพท์ & ไวยากรณ์': 'Vocab & Grammar'
  });

  /* Register VOL. 16 as the last unlocked book on the Library Shelf */
  if (typeof SHELF !== 'undefined' && !SHELF.some(b => b.id === ID)) {
    SHELF.push({ id: ID, tag: 'HSK 3.0', hz: '考试大纲', th: `${T('ข้อกำหนดการสอบ HSK 3.0')}`, vol: '16', c: 'red' });
  }
  if (typeof BOOK_META !== 'undefined') {
    BOOK_META[ID] = {
      vol: 'VOL. 16 · HSK 3.0',
      title: `考试大纲 ${T('ข้อกำหนดการสอบ HSK 3.0')}`,
      toc: 0,
      pages: () => ['<div class="hb" id="hbRoot"></div>'],
      labels: ['1']
    };
  }

  /* ---------- State & Storage ---------- */
  let loading = null;
  let curLv = 'all';
  let curTab = 'overview';
  let qTask = '', skFilter = 'all', tkStatus = 'all';
  let qTopic = '';
  let qWrite = '', wrStatus = 'all', wrTier = 'all', wrLimit = 180;
  let openTasks = {};
  let lastRouteKey = null;

  const D = () => window.OFFY_HSKSPEC || null;
  const S = () => (typeof Store !== 'undefined' && Store.d && Store.d.settings) ? Store.d.settings : {};
  const isEn = () => { const l = S().hbLang; return l ? l === 'en' : (typeof LANG !== 'undefined' && LANG === 'en'); };
  const showZh = () => S().hbZh !== false;
  const L = (th, en) => (isEn() ? en : th);
  const icn = (n, cls = '') => `<svg class="ic${cls ? ' ' + cls : ''}"><use href="#i-${n}"/></svg>`;
  const fmtN = n => (typeof fmtNum === 'function' ? fmtNum(n) : Number(n || 0).toLocaleString());
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  function hStore() {
    if (typeof Store === 'undefined' || !Store.d) return { tk: {}, wr: {} };
    let h = Store.d.hskspec;
    if (!h || typeof h !== 'object') h = Store.d.hskspec = {};
    if (!h.tk || typeof h.tk !== 'object') h.tk = {};
    if (!h.wr || typeof h.wr !== 'object') h.wr = {};
    return h;
  }
  function saveStore() {
    try { if (typeof Store !== 'undefined') Store.save(); } catch (e) {}
  }

  function ensureData() {
    if (D()) return Promise.resolve(D());
    if (!loading) {
      loading = Fx.script(SRC)
        .then(() => { if (Book.id === ID && location.hash.startsWith('#/book/')) draw(); return D(); })
        .catch(() => {
          loading = null;
          if (Book.id === ID) {
            const r = $('#hbRoot');
            if (r) r.innerHTML = `<p class="hb-empty">${esc(L('โหลดข้อมูลข้อกำหนดการสอบ HSK 3.0 ไม่ได้ กรุณาลองใหม่อีกครั้ง', 'Could not load HSK 3.0 syllabus data — please try again.'))}</p>`;
          }
          return null;
        });
    }
    return loading;
  }

  /* ---------- Live Progress Calculators (connected to Store) ---------- */
  function vocabProgress(lvKey) {
    const data = D();
    if (!data) return { done: 0, learning: 0, total: 0 };
    if (lvKey === 'all') {
      let done = 0, learning = 0;
      if (typeof WORDS !== 'undefined' && typeof Stats !== 'undefined') {
        WORDS.forEach(w => {
          const st = Stats.status(w.id);
          if (st === 'mastered') done++;
          else if (st === 'learning' || st === 'review') learning++;
        });
      }
      return { done, learning, total: data.meta.words };
    }
    const lvObj = data.levels.find(x => x.lv === lvKey);
    const total = lvObj ? lvObj.wordsNew : 0;
    const lvNum = lvKey === '7-9' ? 7 : +lvKey;
    if (typeof Stats !== 'undefined' && typeof levelWords === 'function') {
      const lw = levelWords(lvNum);
      if (lw && lw.length) {
        const s = Stats.levelSummary(lvNum);
        return { done: s.mastered || 0, learning: (s.learning || 0) + (s.review || 0), total };
      }
    }
    return { done: 0, learning: 0, total };
  }

  function grammarProgress(lvKey) {
    const data = D();
    if (!data) return { done: 0, total: 0 };
    const gMap = (typeof Store !== 'undefined' && Store.d && Store.d.gram) || {};
    if (lvKey === 'all') {
      let done = 0;
      Object.entries(gMap).forEach(([id, v]) => {
        if (/^g3-\d+-/.test(id) && v && (v.r || v.c > 0)) done++;
      });
      return { done, total: data.meta.grammar };
    }
    const lvObj = data.levels.find(x => x.lv === lvKey);
    const total = lvObj ? lvObj.grammar : 0;
    const prefix = lvKey === '7-9' ? 'g3-7-' : `g3-${lvKey}-`;
    let done = 0;
    Object.entries(gMap).forEach(([id, v]) => {
      if (id.startsWith(prefix) && v && (v.r || v.c > 0)) done++;
    });
    return { done, total };
  }

  function taskProgress(lvKey) {
    const data = D();
    if (!data) return { done: 0, total: 0 };
    const tk = hStore().tk;
    const lvs = lvKey === 'all' ? Object.keys(data.tasks) : [lvKey];
    let done = 0, total = 0;
    lvs.forEach(l => {
      (data.tasks[l] || []).forEach(t => {
        t.items.forEach((_, idx) => {
          total++;
          if (tk[`${t.id}:${idx}`]) done++;
        });
      });
    });
    return { done, total };
  }

  function writeTierFor(lvKey) {
    if (lvKey === '1' || lvKey === '2') return '1-2';
    if (lvKey === 'all') return 'all';
    return lvKey;
  }

  function writeProgress(lvKey) {
    const data = D();
    if (!data) return { done: 0, total: 0, tier: 'all' };
    const wr = hStore().wr;
    const tier = writeTierFor(lvKey);
    const tiers = tier === 'all' ? Object.keys(data.writing) : [tier];
    let done = 0, total = 0;
    tiers.forEach(k => {
      (data.writing[k] || []).forEach(c => {
        total++;
        if (wr[c[0]]) done++;
      });
    });
    return { done, total, tier };
  }

  function lvLabel(lvKey) {
    if (lvKey === 'all') return L('ภาพรวม 1–9', 'All 1–9');
    return `HSK ${lvKey}`;
  }

  /* ---------- Render Helpers ---------- */
  function renderHero(data) {
    const en = isEn(), zhOn = showZh(), pyOn = S().showPinyin !== false;
    const lvObj = curLv === 'all' ? null : data.levels.find(x => x.lv === curLv);
    const title = lvObj
      ? `<span>HSK ${esc(lvObj.lv)}</span> · ${esc(en ? lvObj.bandEn : lvObj.bandTh)}`
      : `<span>考试大纲</span> ${esc(L('ข้อกำหนดการสอบ HSK 3.0', 'HSK 3.0 Exam Syllabus'))}`;
    const sub = lvObj
      ? L(lvObj.descTh, lvObj.descEn)
      : L(
          `ฉบับทางการ ${data.meta.published} (เริ่มใช้ ${data.meta.effective}) · ${data.meta.publisher} — รวมโครงสร้างข้อสอบ, ภารกิจ 166 หัวข้อ, หัวข้อสื่อสาร 427 รายการ และอักษรเขียนมือ 1,200 ตัว`,
          `Official ${data.meta.published} edition (effective ${data.meta.effective}) · ${data.meta.publisher} — Exam blueprints, 166 Can-Do tasks, 427 topics, and 1,200 handwriting characters`
        );
    return `<section class="hb-hero">
      <div class="hb-hero-top">
        <div>
          <span class="hb-eyebrow">${icn('grad')} ${esc(data.meta.published)} → ${esc(data.meta.effective)} · CLEC</span>
          <h2>${title}</h2>
          <p>${esc(sub)}</p>
        </div>
        <div class="hb-tools">
          <div class="gb-langs" role="group" aria-label="Language">
            <button type="button" class="gb-lg${!en ? ' on' : ''}" data-hblang="th">TH</button>
            <button type="button" class="gb-lg${en ? ' on' : ''}" data-hblang="en">EN</button>
          </div>
          <button type="button" class="hb-tog${zhOn ? ' on' : ''}" data-hbzh aria-pressed="${zhOn}" title="${esc(L('แสดง/ซ่อนต้นฉบับภาษาจีน', 'Show/hide Chinese original'))}">中文</button>
          <button type="button" class="gb-tbtn${pyOn ? '' : ' off'}" data-hbpy aria-label="${esc(T('แสดง/ซ่อนพินอิน'))}">${icn(pyOn ? 'eye' : 'eye-off')}</button>
        </div>
      </div>
    </section>`;
  }

  function renderNav(data) {
    const tkP = taskProgress(curLv);
    const tpCnt = curLv === 'all' ? data.meta.topics : ((data.topics.byLv[curLv] || []).length);
    const wrP = writeProgress(curLv);
    const tabDefs = [
      ['overview', L('ภาพรวม & ข้อสอบ', 'Overview & Exam'), curLv === 'all' ? '1–9' : `${data.exams[curLv].totalQ} ${L('ข้อ', 'Q')}`],
      ['tasks',    L('ภารกิจ Can-Do', 'Can-Do Tasks'), `${tkP.done}/${tkP.total}`],
      ['topics',   L('หัวข้อสื่อสาร', 'Topics'), String(tpCnt)],
      ['writing',  L('อักษรเขียนมือ', 'Handwriting'), `${wrP.done}/${wrP.total}`],
      ['vocab',    L('ศัพท์ & ไวยากรณ์', 'Vocab & Grammar'), curLv === 'all' ? '11k' : fmtN((data.levels.find(x => x.lv === curLv) || {}).wordsNew || 0)]
    ];
    return `<div class="hb-navwrap">
      <div class="hb-lvbar" role="tablist" aria-label="HSK Level">
        ${LV_KEYS.map(k => `<button type="button" class="hb-lv${curLv === k ? ' on' : ''}" style="--lc:${LV_COLORS[k]}" data-hblv="${k}"><i></i>${esc(lvLabel(k))}</button>`).join('')}
      </div>
      <div class="hb-tabs" role="tablist" aria-label="Section">
        ${tabDefs.map(([id, lbl, badge]) => `<button type="button" class="hb-tab${curTab === id ? ' on' : ''}" data-hbtab="${id}">${esc(lbl)}<small>${esc(badge)}</small></button>`).join('')}
      </div>
    </div>`;
  }

  /* ---------- TAB 1: OVERVIEW & EXAM BLUEPRINT ---------- */
  function renderExamCard(ex, title, isSpeaking) {
    const en = isEn();
    const totalW = ex.sections.reduce((a, s) => a + (s.mins || s.qs || 1), 0) || 1;
    return `<article class="hb-ecard">
      <div class="hb-ecard-h">
        <h3>${esc(title)}</h3>
        <div class="hb-ecard-meta">
          <span class="hb-chip hi">${esc(ex.totalQ)} ${esc(L('ข้อ', 'Qs'))}</span>
          <span class="hb-chip">${icn('clock')} ~${esc(ex.totalMin)} ${esc(L('นาที', 'min'))}</span>
          ${ex.pinyin ? `<span class="hb-chip good">${esc(L('มีพินอินกำกับ', 'With Pinyin'))}</span>` : (!isSpeaking ? `<span class="hb-chip">${esc(L('ไม่มีพินอิน', 'No Pinyin'))}</span>` : '')}
        </div>
      </div>
      <div class="hb-segbar" aria-hidden="true">
        ${ex.sections.map(s => `<i style="width:${((s.mins || s.qs || 1) / totalW) * 100}%;background:${SEC_COLORS[s.key] || 'var(--accent)'}"></i>`).join('')}
      </div>
      <div class="hb-seglg">
        ${ex.sections.map(s => `<span><i style="background:${SEC_COLORS[s.key] || 'var(--accent)'}"></i>${esc(en ? s.en : s.th)} (${s.qs}${L(' ข้อ', 'Q')}${s.mins ? ` · ~${s.mins}${L('น.', 'm')}` : ''})</span>`).join('')}
      </div>
      <div class="hb-parts">
        ${ex.sections.map(s => `<div class="hb-part">
          <div class="hb-part-h">
            <b><i class="hb-part-dot" style="background:${SEC_COLORS[s.key] || 'var(--accent)'}"></i>${esc(en ? s.en : s.th)} <span class="hz muted">${esc(s.zh)}</span></b>
            <span class="hb-part-sub">${s.qs} ${esc(L('ข้อ', 'Qs'))}${s.mins ? ` · ~${s.mins} ${esc(L('นาที', 'min'))}` : ''}</span>
          </div>
          <ul class="hb-sublist">
            ${s.parts.map(p => `<li><span class="rng">${esc(p.rng)}</span><span>${esc(en ? p.en : p.th)}</span></li>`).join('')}
          </ul>
        </div>`).join('')}
      </div>
      ${ex.noteTh ? `<div class="hb-note">${icn('info')}<span>${esc(en ? ex.noteEn : ex.noteTh)}</span></div>` : ''}
    </article>`;
  }

  function renderOverviewTab(data) {
    const en = isEn();
    const vp = vocabProgress(curLv);
    const gp = grammarProgress(curLv);
    const tp = taskProgress(curLv);
    const wp = writeProgress(curLv);

    if (curLv === 'all') {
      const kpis = `<div class="hb-kpis">
        <div class="hb-kpi" style="--kc:#2c8259">
          <div class="hb-kpi-top"><span>${esc(L('คำศัพท์ (词汇大纲)', 'Vocabulary'))}</span><span>${pct(vp.done, vp.total)}%</span></div>
          <div class="hb-kpi-val">${fmtN(data.meta.words)} <small>+${data.meta.proper}</small></div>
          <div class="hb-bar"><i style="width:${pct(vp.done, vp.total)}%"></i></div>
          <div class="hb-kpi-sub">${esc(L(`จำได้แล้ว ${fmtN(vp.done)} คำ (+คำเฉพาะ ${data.meta.proper})`, `Mastered ${fmtN(vp.done)} (+${data.meta.proper} proper nouns)`))}</div>
        </div>
        <div class="hb-kpi" style="--kc:#2e6aa8">
          <div class="hb-kpi-top"><span>${esc(L('อักษรอ่าน / เขียนมือ', 'Read / Handwrite'))}</span><span>${pct(wp.done, wp.total)}%</span></div>
          <div class="hb-kpi-val">${fmtN(data.meta.readChars)} <small>/ ${fmtN(data.meta.writeChars)}</small></div>
          <div class="hb-bar"><i style="width:${pct(wp.done, wp.total)}%"></i></div>
          <div class="hb-kpi-sub">${esc(L(`เขียนมือคล่องแล้ว ${fmtN(wp.done)} / ${fmtN(wp.total)} ตัว`, `Handwriting checked ${fmtN(wp.done)} / ${fmtN(wp.total)}`))}</div>
        </div>
        <div class="hb-kpi" style="--kc:#74489d">
          <div class="hb-kpi-top"><span>${esc(L('ไวยากรณ์ (语法大纲)', 'Grammar Points'))}</span><span>${pct(gp.done, gp.total)}%</span></div>
          <div class="hb-kpi-val">${fmtN(data.meta.grammar)}</div>
          <div class="hb-bar"><i style="width:${pct(gp.done, gp.total)}%"></i></div>
          <div class="hb-kpi-sub">${esc(L(`เรียนแล้วใน VOL. 06: ${fmtN(gp.done)} หัวข้อ`, `Studied in VOL. 06: ${fmtN(gp.done)} points`))}</div>
        </div>
        <div class="hb-kpi" style="--kc:#b0433a">
          <div class="hb-kpi-top"><span>${esc(L('ภารกิจ Can-Do (任务)', 'Can-Do Tasks'))}</span><span>${pct(tp.done, tp.total)}%</span></div>
          <div class="hb-kpi-val">${data.meta.tasks} <small>(${data.meta.canDo})</small></div>
          <div class="hb-bar"><i style="width:${pct(tp.done, tp.total)}%"></i></div>
          <div class="hb-kpi-sub">${esc(L(`ติ๊กทำได้แล้ว ${fmtN(tp.done)} / ${fmtN(tp.total)} ข้อ`, `Checked ${fmtN(tp.done)} / ${fmtN(tp.total)} descriptors`))}</div>
        </div>
      </div>`;

      const bands = `<section class="hb-sec">
        <h3 class="hb-k">${icn('trend')}${esc(L('โครงสร้าง 3 ช่วงระดับ 9 ขั้น (三等九级)', '3 Stages, 9 Levels (三等九级)'))}</h3>
        <div class="hb-bands">
          <div class="hb-band" style="--bc:#2c8259">
            <div class="hb-band-h"><b>${esc(L('ระดับต้น · 初等', 'Elementary · 初等'))}</b><span>HSK 1–3</span></div>
            <p>${esc(L('สื่อสารชีวิตประจำวันขั้นพื้นฐาน ถาม-ตอบเรื่องส่วนตัว ครอบครัว การเรียน การเดินทาง ซื้อของ และเริ่มเขียนอักษรด้วยมือตั้งแต่ HSK 2', 'Basic everyday communication: personal info, family, study, travel, shopping; handwriting begins at HSK 2.'))}</p>
            <div class="hb-band-meta">${esc(L('สะสม 1,000 คำ · อ่าน 655 ตัว · เขียนมือ 250 ตัว · ไวยากรณ์ 244 ข้อ', 'Cum. 1,000 words · 655 read · 250 write · 244 grammar'))}</div>
          </div>
          <div class="hb-band" style="--bc:#c2631f">
            <div class="hb-band-h"><b>${esc(L('ระดับกลาง · 中等', 'Intermediate · 中等'))}</b><span>HSK 4–6</span></div>
            <p>${esc(L('อภิปรายประเด็นสังคม การงาน วัฒนธรรม และประเด็นซับซ้อนได้คล่องแคล่ว เขียนเรียงความ/เอกสารใช้งานจริง และมีสอบพูดแยก HSK 口语', 'Fluent discussion of work, society & culture; essay/practical writing and dedicated HSK Speaking tests (Levels 3–6).'))}</p>
            <div class="hb-band-meta">${esc(L('สะสม 5,400 คำ · อ่าน 1,940 ตัว · เขียนมือ 700 ตัว · ไวยากรณ์ 459 ข้อ', 'Cum. 5,400 words · 1,940 read · 700 write · 459 grammar'))}</div>
          </div>
          <div class="hb-band" style="--bc:#8a3a5c">
            <div class="hb-band-h"><b>${esc(L('ระดับสูง · 高等', 'Advanced · 高等'))}</b><span>HSK 7–9</span></div>
            <p>${esc(L('สอบฉบับเดียวแยกผล 7/8/9 ครบทั้ง 5 ทักษะ (ฟัง อ่าน เขียน แปล พูด) ครอบคลุมงานวิชาการ เศรษฐกิจ กฎหมาย วิทยาศาสตร์ และวรรณกรรม', 'Single 5-skill exam (Listen/Read/Write/Translate/Speak) grading Levels 7–9 across academic, legal, tech & literary domains.'))}</p>
            <div class="hb-band-meta">${esc(L('สะสม 11,000 คำ · อ่าน 3,088 ตัว · เขียนมือ 1,200 ตัว · ไวยากรณ์ 593 ข้อ', 'Cum. 11,000 words · 3,088 read · 1,200 write · 593 grammar'))}</div>
          </div>
        </div>
      </section>`;

      const matrix = `<section class="hb-sec">
        <div class="hb-sec-h">
          <h3 class="hb-k">${icn('list')}${esc(L('ตารางเปรียบเทียบข้อกำหนดทุกช่วงระดับ (แตะแถวเพื่อเจาะลึก)', 'Master Comparison Table (tap any row to inspect)'))}</h3>
        </div>
        <div class="hb-tblwrap"><table class="hb-tbl">
          <thead><tr>
            <th>${esc(L('ระดับ', 'Level'))}</th>
            <th>${esc(L('คำศัพท์ (ใหม่/สะสม)', 'Words (New/Cum)'))}</th>
            <th>${esc(L('อักษรอ่าน', 'Read Hanzi'))}</th>
            <th>${esc(L('เขียนมือ', 'Handwrite'))}</th>
            <th>${esc(L('ไวยากรณ์', 'Grammar'))}</th>
            <th>${esc(L('หัวข้อ', 'Topics'))}</th>
            <th>${esc(L('ภารกิจ', 'Tasks'))}</th>
            <th>${esc(L('ข้อสอบเขียน', 'Written Exam'))}</th>
            <th>${esc(L('สอบพูด', 'Speaking'))}</th>
          </tr></thead>
          <tbody>
            ${data.levels.map(lv => {
              const ex = data.exams[lv.lv], sp = data.speaking[lv.lv];
              const wLabel = lv.lv === '1' || lv.lv === '2' ? `${lv.writeNote}` : `+${lv.writeNew}`;
              const spTxt = lv.lv === '7-9'
                ? L('รวมในชุดหลัก (5 ข้อ)', 'Included (5 Qs)')
                : sp ? `${sp.totalQ} ${L('ข้อ', 'Q')} · ~${sp.totalMin}${L('น.', 'm')}` : '—';
              return `<tr data-hblv="${lv.lv}">
                <th><span class="hb-lvpill" style="--lc:${LV_COLORS[lv.lv]}"><i></i>HSK ${esc(lv.lv)}</span></th>
                <td class="num">+${fmtN(lv.wordsNew)}<span class="cum">${fmtN(lv.wordsCum)}</span></td>
                <td class="num">+${fmtN(lv.readNew)}<span class="cum">${fmtN(lv.readCum)}</span></td>
                <td class="num">${esc(wLabel)}<span class="cum">${fmtN(lv.writeCum)}</span></td>
                <td class="num">${lv.grammar}<span class="cum">${lv.grammarCum}</span></td>
                <td class="num">${lv.topics3}</td>
                <td class="num">${lv.tasks}<span class="cum">${lv.canDo} ${L('ข้อ', 'items')}</span></td>
                <td class="num">${ex.totalQ} ${L('ข้อ', 'Q')}<span class="cum">~${ex.totalMin} ${L('นาที', 'min')}</span></td>
                <td>${esc(spTxt)}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table></div>
      </section>`;

      const spOverview = `<section class="hb-sec">
        <h3 class="hb-k">${icn('vol')}${esc(L('ภาพรวมข้อสอบพูด HSK 3.0 (口语)', 'HSK 3.0 Speaking Exam Overview (口语)'))}</h3>
        <div class="hb-exam-grid">
          ${['3', '4', '5', '6'].map(k => renderExamCard(data.speaking[k], `HSK ${k} ${L('สอบพูด (口语)', 'Speaking (口语)')}`, true)).join('')}
        </div>
      </section>`;

      const disclaimer = `<div class="hb-note warn">${icn('info')}<span>${esc(L(
        'อ้างอิงตัวเลขและรายการจากเอกสารทางการ 新版HSK考试大纲 (2025-11 发布 / 2026-07 实施 · 中外语言交流合作中心) และสรุปเฉพาะโครงสร้างจำนวนพาร์ต/ข้อ/เวลาจากข้อสอบตัวอย่างทางการ (ไม่ได้นำเนื้อหาโจทย์ที่มีลิขสิทธิ์มาแสดง) · เกณฑ์คะแนนผ่านและระเบียบวันสอบให้ตรวจซ้ำจาก chinesetest.cn ก่อนสมัครสอบจริง',
        'Quotas and lists are derived from the official 新版HSK考试大纲 (released 2025-11, effective 2026-07 · CLEC). Exam blueprints summarize only structural part counts & durations (no copyrighted sample items included). Always check chinesetest.cn for latest passing scores and test-day regulations.'
      ))}</span></div>`;

      return kpis + bands + matrix + spOverview + disclaimer;
    }

    // Specific Level Overview
    const lvObj = data.levels.find(x => x.lv === curLv);
    const ex = data.exams[curLv];
    const sp = data.speaking[curLv];
    const lvNum = curLv === '7-9' ? 7 : +curLv;

    const kpis = `<div class="hb-kpis">
      <div class="hb-kpi" style="--kc:#2c8259">
        <div class="hb-kpi-top"><span>${esc(L('คำศัพท์ระดับนี้', 'Level Vocab'))}</span><span>${pct(vp.done, vp.total)}%</span></div>
        <div class="hb-kpi-val">${fmtN(vp.done)} <small>/ ${fmtN(vp.total)}</small></div>
        <div class="hb-bar"><i style="width:${pct(vp.done, vp.total)}%"></i></div>
        <div class="hb-kpi-sub">${esc(L(`สะสมถึงระดับนี้ ${fmtN(lvObj.wordsCum)} คำ`, `Cumulative: ${fmtN(lvObj.wordsCum)} words`))}</div>
      </div>
      <div class="hb-kpi" style="--kc:#74489d">
        <div class="hb-kpi-top"><span>${esc(L('ไวยากรณ์ VOL. 06', 'Grammar (VOL. 06)'))}</span><span>${pct(gp.done, gp.total)}%</span></div>
        <div class="hb-kpi-val">${fmtN(gp.done)} <small>/ ${fmtN(gp.total)}</small></div>
        <div class="hb-bar"><i style="width:${pct(gp.done, gp.total)}%"></i></div>
        <div class="hb-kpi-sub">${esc(L(`สะสมถึงระดับนี้ ${fmtN(lvObj.grammarCum)} หัวข้อ`, `Cumulative: ${fmtN(lvObj.grammarCum)} topics`))}</div>
      </div>
      <div class="hb-kpi" style="--kc:#b0433a">
        <div class="hb-kpi-top"><span>${esc(L('ภารกิจ Can-Do', 'Can-Do Checklist'))}</span><span>${pct(tp.done, tp.total)}%</span></div>
        <div class="hb-kpi-val">${fmtN(tp.done)} <small>/ ${fmtN(tp.total)}</small></div>
        <div class="hb-bar"><i style="width:${pct(tp.done, tp.total)}%"></i></div>
        <div class="hb-kpi-sub">${esc(L(`${lvObj.tasks} ภารกิจ · ติ๊กในแท็บ Can-Do`, `${lvObj.tasks} tasks · check in Can-Do tab`))}</div>
      </div>
      <div class="hb-kpi" style="--kc:#2e6aa8">
        <div class="hb-kpi-top"><span>${esc(L(`เขียนมือ (${wp.tier})`, `Handwrite (${wp.tier})`))}</span><span>${pct(wp.done, wp.total)}%</span></div>
        <div class="hb-kpi-val">${fmtN(wp.done)} <small>/ ${fmtN(wp.total)}</small></div>
        <div class="hb-bar"><i style="width:${pct(wp.done, wp.total)}%"></i></div>
        <div class="hb-kpi-sub">${esc(L(`อ่านออก +${fmtN(lvObj.readNew)} (สะสม ${fmtN(lvObj.readCum)})`, `Read +${fmtN(lvObj.readNew)} (cum. ${fmtN(lvObj.readCum)})`))}</div>
      </div>
    </div>`;

    const acts = `<div class="hb-acts">
      <button type="button" class="hb-act" data-hbdict-lv="${lvNum}">${icn('vocab')}${esc(L(`เปิดคำศัพท์ HSK ${curLv} ในคลังคำ`, `Open HSK ${curLv} in Dictionary`))}</button>
      ${lvNum <= 6 || levelWords(7).length ? `<button type="button" class="hb-act soft" data-hbgo="/level/${lvNum}">${icn('pad')}${esc(L(`เล่นด่านฝึก HSK ${curLv}`, `Play HSK ${curLv} Stages`))}</button>` : ''}
      <button type="button" class="hb-act soft" data-hbgram="${lvNum}">${icn('book')}${esc(L(`เรียนไวยากรณ์ HSK ${curLv} (VOL. 06)`, `Study HSK ${curLv} Grammar (VOL. 06)`))}</button>
      <button type="button" class="hb-act soft" data-hbtab="tasks">${icn('check')}${esc(L('เช็กลิสต์ Can-Do', 'Can-Do Checklist'))}</button>
      <button type="button" class="hb-act soft" data-hbtab="writing">${icn('pen')}${esc(L(`ฝึกอักษรเขียนมือ (${wp.total})`, `Handwriting Chars (${wp.total})`))}</button>
    </div>`;

    const spCard = sp
      ? renderExamCard(sp, `HSK ${curLv} ${L('สอบพูด (口语 · สอบแยก)', 'Speaking (口语 · Separate)')}`, true)
      : (curLv === '7-9'
        ? `<div class="hb-note">${icn('vol')}<span>${esc(L('HSK 7–9 รวมการสอบพูด (口语 5 ข้อ ~20 นาที) และการแปล (翻译 4 ข้อ ~42 นาที) ไว้ในชุดข้อสอบหลักเรียบร้อยแล้ว ไม่ต้องสอบแยก', 'HSK 7–9 integrates Speaking (5 Qs, ~20 min) and Translation (4 Qs, ~42 min) directly into the main exam.'))}</span></div>`
        : `<div class="hb-note">${icn('info')}<span>${esc(L(`HSK ${curLv} ไม่มีข้อสอบพูด (HSK 口语) แยกต่างหาก · ข้อสอบพูดทางการเริ่มตั้งแต่ระดับ HSK 3 เป็นต้นไป`, `HSK ${curLv} has no separate HSK Speaking test — official HSK 口语 tests begin at Level 3.`))}</span></div>`);

    return kpis + acts + `<section class="hb-sec">
      <h3 class="hb-k">${icn('file')}${esc(L(`โครงสร้างข้อสอบ HSK ${curLv}`, `HSK ${curLv} Exam Blueprint`))}</h3>
      <div class="hb-exam-grid">
        ${renderExamCard(ex, `HSK ${curLv} ${L('ข้อสอบหลัก', 'Main Exam')}`, false)}
        ${sp ? spCard : ''}
      </div>
      ${!sp ? spCard : ''}
    </section>`;
  }

  /* ---------- TAB 2: CAN-DO TASKS (任务大纲) ---------- */
  function renderTasksListHtml(data) {
    const en = isEn(), zhOn = showZh(), tk = hStore().tk;
    const q = qTask.trim().toLowerCase();
    const lvs = curLv === 'all' ? ['1', '2', '3', '4', '5', '6', '7-9'] : [curLv];
    const blocks = [];
    let matchItems = 0, matchTasks = 0;

    lvs.forEach(lv => {
      const arr = data.tasks[lv] || [];
      const cards = [];
      arr.forEach(t => {
        const titleHit = !q || t.zh.toLowerCase().includes(q) || t.th.toLowerCase().includes(q) || t.en.toLowerCase().includes(q);
        const filteredItems = [];
        t.items.forEach((it, idx) => {
          const key = `${t.id}:${idx}`;
          const done = !!tk[key];
          if (skFilter !== 'all' && !(it.sk || []).includes(skFilter)) return;
          if (tkStatus === 'done' && !done) return;
          if (tkStatus === 'todo' && done) return;
          if (q && !titleHit) {
            const hit = it.zh.toLowerCase().includes(q) || it.th.toLowerCase().includes(q) || it.en.toLowerCase().includes(q);
            if (!hit) return;
          }
          filteredItems.push({ it, idx, key, done });
        });
        if (!filteredItems.length) return;
        matchTasks++;
        matchItems += filteredItems.length;
        const doneInTask = t.items.reduce((a, _, idx) => a + (tk[`${t.id}:${idx}`] ? 1 : 0), 0);
        const allDone = doneInTask === t.items.length;
        const isOpen = q ? true : (openTasks[t.id] !== undefined ? openTasks[t.id] : (curLv !== 'all' && t.no <= 3));
        cards.push(`<article class="hb-tcard${isOpen ? ' open' : ''}${allDone ? ' done-all' : ''}">
          <button type="button" class="hb-thead" data-hbtoggle="${esc(t.id)}" aria-expanded="${isOpen}">
            <span class="hb-tno">${String(t.no).padStart(2, '0')}</span>
            <span class="hb-ttitle">
              <b>${esc(en ? t.en : t.th)}</b>
              ${zhOn ? `<span class="zh hz" lang="zh-Hans">${esc(t.zh)}</span>` : ''}
            </span>
            <span class="hb-tcnt">${doneInTask}/${t.items.length}</span>
            <span class="hb-tchev">${icn('chev-d')}</span>
          </button>
          <div class="hb-titems">
            ${filteredItems.map(({ it, key, done }) => `<button type="button" class="hb-chk${done ? ' on' : ''}" data-hbchk="${esc(key)}" aria-pressed="${done}">
              <span class="hb-box">${done ? icn('check') : ''}</span>
              <span class="hb-chk-b">
                <span class="hb-chk-txt">${esc(en ? it.en : it.th)}</span>
                ${zhOn ? `<span class="hb-chk-zh hz" lang="zh-Hans">${esc(it.zh)}</span>` : ''}
                <span class="hb-sks">${(it.sk || []).map(k => `<span class="hb-sk ${k}">${esc(en ? SK_META[k][1] : SK_META[k][0])}</span>`).join('')}</span>
              </span>
            </button>`).join('')}
          </div>
        </article>`);
      });
      if (cards.length) {
        if (curLv === 'all') {
          blocks.push(`<section class="hb-sec">
            <div class="hb-sec-h">
              <h3 class="hb-k"><span class="hb-lvpill" style="--lc:${LV_COLORS[lv]}"><i></i>HSK ${esc(lv)}</span> <small>${cards.length} ${esc(L('ภารกิจ', 'tasks'))}</small></h3>
              <button type="button" class="hb-act soft" data-hblv="${lv}">${esc(L('ดูเฉพาะระดับนี้ →', 'Focus level →'))}</button>
            </div>
            <div class="hb-tlist">${cards.join('')}</div>
          </section>`);
        } else {
          blocks.push(`<div class="hb-tlist">${cards.join('')}</div>`);
        }
      }
    });

    if (!blocks.length) {
      return `<div class="hb-empty">${esc(L('ไม่พบภารกิจที่ตรงกับเงื่อนไขการค้นหา', 'No matching Can-Do tasks found.'))}</div>`;
    }
    return `<div class="sb-statline"><span>${esc(L(`แสดง ${matchTasks} ภารกิจ · ${matchItems} ข้อบ่งชี้`, `Showing ${matchTasks} tasks · ${matchItems} descriptors`))}</span>
      <div class="hb-acts">
        <button type="button" class="hb-fchip" data-hbexp="1">${esc(L('ขยายทั้งหมด', 'Expand all'))}</button>
        <button type="button" class="hb-fchip" data-hbexp="0">${esc(L('ยุบทั้งหมด', 'Collapse all'))}</button>
      </div>
    </div>` + blocks.join('');
  }

  function renderTasksTab(data) {
    const en = isEn();
    const tp = taskProgress(curLv);
    return `<div class="hb-kpi" style="--kc:${LV_COLORS[curLv]}">
        <div class="hb-kpi-top">
          <span>${esc(L(`เช็กลิสต์ความสามารถ Can-Do (${lvLabel(curLv)})`, `Can-Do Progress (${lvLabel(curLv)})`))}</span>
          <span>${tp.done} / ${tp.total} (${pct(tp.done, tp.total)}%)</span>
        </div>
        <div class="hb-bar"><i style="width:${pct(tp.done, tp.total)}%"></i></div>
        <div class="hb-kpi-sub">${esc(L('แตะแต่ละข้อเพื่อติ๊กความพร้อมของตัวเอง — บันทึกและซิงค์ข้ามอุปกรณ์อัตโนมัติ', 'Tap each descriptor to check off your readiness — automatically saved & synced.'))}</div>
      </div>
      <div class="hb-fbar">
        <div class="search">
          ${icn('search')}
          <input class="input" id="hbTaskQ" value="${esc(qTask)}" placeholder="${esc(L('ค้นหาภารกิจ เช่น ถามทาง, สั่งอาหาร, สัมภาษณ์, 翻译…', 'Search tasks e.g. travel, dining, interview, 翻译…'))}" autocomplete="off">
          ${qTask ? `<button type="button" class="clr on" data-hbclr="task" aria-label="Clear">${icn('x')}</button>` : ''}
        </div>
        <div class="hb-fchips">
          ${[['all', L('ทุกสถานะ', 'All')], ['todo', L('ยังไม่ติ๊ก', 'To do')], ['done', L('ทำได้แล้ว', 'Done')]].map(([v, lbl]) =>
            `<button type="button" class="hb-fchip${tkStatus === v ? ' on' : ''}" data-hbtkst="${v}">${esc(lbl)}</button>`).join('')}
        </div>
      </div>
      <div class="hb-fchips">
        <button type="button" class="hb-fchip${skFilter === 'all' ? ' on' : ''}" data-hbsk="all">${esc(L('ทุกทักษะ', 'All skills'))}</button>
        ${Object.entries(SK_META).map(([k, [th, eng, zh]]) =>
          `<button type="button" class="hb-fchip${skFilter === k ? ' on' : ''}" data-hbsk="${k}">${esc(en ? eng : th)} <small>${zh}</small></button>`).join('')}
      </div>
      <div id="hbTaskList" class="hb-sec">${renderTasksListHtml(data)}</div>`;
  }

  /* ---------- TAB 3: TOPICS (话题大纲) ---------- */
  function renderTopicsListHtml(data) {
    const en = isEn(), zhOn = showZh();
    const q = qTopic.trim().toLowerCase();
    const dict = data.topics.dict;
    const tr = (tier, zh) => {
      const p = dict[tier] && dict[tier][zh];
      return p ? (en ? p[1] : p[0]) : zh;
    };
    const lvs = curLv === 'all' ? ['1', '2', '3', '4', '5', '6', '7-9'] : [curLv];
    const sections = [];
    let totalMatched = 0;

    lvs.forEach(lv => {
      const rows = data.topics.byLv[lv] || [];
      const tree = new Map();
      rows.forEach(r => {
        const l1t = tr('l1', r.l1), l2t = tr('l2', r.l2), l3t = tr('l3', r.l3);
        if (q) {
          const hay = `${r.l1} ${l1t} ${r.l2} ${l2t} ${r.l3} ${l3t}`.toLowerCase();
          if (!hay.includes(q)) return;
        }
        totalMatched++;
        if (!tree.has(r.l1)) tree.set(r.l1, new Map());
        const m2 = tree.get(r.l1);
        if (!m2.has(r.l2)) m2.set(r.l2, []);
        m2.get(r.l2).push(r);
      });
      if (!tree.size) return;

      const lvNum = lv === '7-9' ? 7 : +lv;
      const cards = [...tree.entries()].map(([l1, m2]) => {
        const canDict = DICT_TOPICS.has(l1);
        const cnt3 = [...m2.values()].reduce((a, arr) => a + arr.length, 0);
        return `<article class="hb-l1card">
          <div class="hb-l1head">
            <div class="hb-l1head-t">
              <b>${esc(tr('l1', l1))}</b>
              <small>${zhOn ? `<span class="hz" lang="zh-Hans">${esc(l1)}</span> · ` : ''}${m2.size} ${esc(L('หมวดรอง', 'sub'))} · ${cnt3} ${esc(L('หัวข้อย่อย', 'topics'))}</small>
            </div>
            ${canDict ? `<button type="button" class="hb-act soft" data-hbdict-topic="${esc(l1)}" data-hbdict-lv="${lvNum}">${icn('vocab')}${esc(L('ดูคำ', 'Words'))}</button>` : ''}
          </div>
          <div class="hb-l1body">
            ${[...m2.entries()].map(([l2, l3s]) => `<div class="hb-l2grp">
              <div class="hb-l2h">${esc(tr('l2', l2))}${zhOn ? ` <span class="hz" lang="zh-Hans">${esc(l2)}</span>` : ''}</div>
              <div class="hb-l3list">
                ${l3s.map(r => `<span class="hb-l3"><span>${esc(tr('l3', r.l3))}</span>${zhOn ? `<small class="hz" lang="zh-Hans">${esc(r.l3)}</small>` : ''}</span>`).join('')}
              </div>
            </div>`).join('')}
          </div>
        </article>`;
      }).join('');

      sections.push(`<section class="hb-sec">
        ${curLv === 'all' ? `<div class="hb-sec-h"><h3 class="hb-k"><span class="hb-lvpill" style="--lc:${LV_COLORS[lv]}"><i></i>HSK ${esc(lv)}</span></h3><button type="button" class="hb-act soft" data-hblv="${lv}">${esc(L('ดูเฉพาะระดับนี้ →', 'Focus level →'))}</button></div>` : ''}
        <div class="hb-topgrid">${cards}</div>
      </section>`);
    });

    if (!sections.length) {
      return `<div class="hb-empty">${esc(L('ไม่พบหัวข้อสื่อสารที่ตรงกับคำค้น', 'No matching topics found.'))}</div>`;
    }
    return `<div class="sb-statline"><span>${esc(L(`พบ ${totalMatched} หัวข้อย่อย (三级话题)`, `Showing ${totalMatched} subtopics`))}</span></div>` + sections.join('');
  }

  function renderTopicsTab(data) {
    return `<div class="hb-note">${icn('bulb')}<span>${esc(L(
        '话题大纲 แบ่งเป็น 3 ชั้น (หมวดใหญ่ → หมวดรอง → หัวข้อย่อย) ตามประกาศทางการ HSK 3.0 — หมวดที่มีปุ่ม "ดูคำ" สามารถกดกระโดดไปกรองคำศัพท์ในคลังคำได้ทันที',
        'The official HSK 3.0 Topic Syllabus is organized in 3 tiers (Category → Subcategory → Subtopic). Tap "Words" on any main category to filter matching words in the Dictionary.'
      ))}</span></div>
      <div class="hb-fbar">
        <div class="search">
          ${icn('search')}
          <input class="input" id="hbTopicQ" value="${esc(qTopic)}" placeholder="${esc(L('ค้นหาหัวข้อ เช่น สุขภาพ, ท่องเที่ยว, AI, 科技, 饮食…', 'Search topics e.g. health, travel, AI, 科技, 饮食…'))}" autocomplete="off">
          ${qTopic ? `<button type="button" class="clr on" data-hbclr="topic" aria-label="Clear">${icn('x')}</button>` : ''}
        </div>
      </div>
      <div id="hbTopicList" class="hb-sec">${renderTopicsListHtml(data)}</div>`;
  }

  /* ---------- TAB 4: HANDWRITING CHARS (书写字 1,200) ---------- */
  function getWritingPool(data) {
    const activeTier = curLv === 'all' ? wrTier : writeTierFor(curLv);
    const tiers = activeTier === 'all' ? ['1-2', '3', '4', '5', '6', '7-9'] : [activeTier];
    const out = [];
    tiers.forEach(t => {
      (data.writing[t] || []).forEach(c => out.push({ tier: t, ch: c[0], py: c[1], th: c[2], en: c[3], st: c[4] }));
    });
    return out;
  }

  function renderWritingListHtml(data) {
    const en = isEn(), wr = hStore().wr;
    const q = qWrite.trim().toLowerCase();
    const pool = getWritingPool(data).filter(item => {
      const done = !!wr[item.ch];
      if (wrStatus === 'done' && !done) return false;
      if (wrStatus === 'todo' && done) return false;
      if (!q) return true;
      const pyPlain = item.py.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      return item.ch.includes(q) || item.py.toLowerCase().includes(q) || pyPlain.includes(q) ||
        (item.th || '').toLowerCase().includes(q) || (item.en || '').toLowerCase().includes(q);
    });
    if (!pool.length) {
      return `<div class="hb-empty">${esc(L('ไม่พบอักษรเขียนมือที่ตรงกับเงื่อนไข', 'No matching handwriting characters found.'))}</div>`;
    }
    const shown = pool.slice(0, wrLimit);
    const showTierTag = curLv === 'all' && wrTier === 'all';
    return `<div class="sb-statline">
        <span>${esc(L(`แสดง ${fmtN(shown.length)} จาก ${fmtN(pool.length)} ตัว · แตะตัวอักษรเพื่อฝึกเขียนตามลำดับขีด`, `Showing ${fmtN(shown.length)} of ${fmtN(pool.length)} · tap a character for stroke-order practice`))}</span>
      </div>
      <div class="hb-wgrid">
        ${shown.map(item => {
          const done = !!wr[item.ch];
          const gloss = en ? (item.en || item.th) : (item.th || item.en);
          return `<div class="hb-wchar${done ? ' done' : ''}" role="button" tabindex="0" data-hbwopen="${esc(item.ch)}" aria-label="${esc(item.ch)} ${esc(item.py)}">
            ${showTierTag ? `<span class="hb-wchar-lv">${esc(item.tier)}</span>` : ''}
            <button type="button" class="hb-wchar-mk" data-hbwchk="${esc(item.ch)}" aria-label="${esc(L('ติ๊กว่าเขียนคล่องแล้ว', 'Mark handwriting mastered'))}" aria-pressed="${done}">${icn('check')}</button>
            <span class="hb-wchar-hz hz" lang="zh-Hans">${esc(item.ch)}</span>
            <span class="pyx">${esc(item.py)}</span>
            <span class="hb-wchar-m">${esc(gloss)}</span>
          </div>`;
        }).join('')}
      </div>
      ${pool.length > shown.length ? `<div class="center-row"><button type="button" class="btn sm" data-hbwmore>${esc(L(`แสดงเพิ่ม (เหลืออีก ${fmtN(pool.length - shown.length)} ตัว)`, `Show more (${fmtN(pool.length - shown.length)} left)`))}</button></div>` : ''}`;
  }

  function renderWritingTab(data) {
    const wp = writeProgress(curLv);
    const tierNote = (curLv === '1' || curLv === '2')
      ? `<div class="hb-note">${icn('info')}<span>${esc(L('ในหลักสูตร HSK 3.0 ฉบับทางการ อักษรต้องเขียนมือระดับต้นจะรวม HSK 1 และ HSK 2 ไว้เป็นชุดเดียวกัน 100 ตัว (HSK 1 ยังไม่มีพาร์ตเขียนในข้อสอบจริง เริ่มสอบเขียนตั้งแต่ HSK 2)', 'In the official HSK 3.0 syllabus, Elementary handwriting combines HSK 1 & 2 into a single 100-character list (written test starts at HSK 2).'))}</span></div>`
      : '';
    const tierChips = curLv === 'all' ? `<div class="hb-fchips">
      ${[['all', L('ทั้งหมด', 'All'), 1200], ['1-2', 'HSK 1–2', 100], ['3', 'HSK 3', 150], ['4', 'HSK 4', 150], ['5', 'HSK 5', 150], ['6', 'HSK 6', 150], ['7-9', 'HSK 7–9', 500]].map(([k, lbl, n]) =>
        `<button type="button" class="hb-fchip${wrTier === k ? ' on' : ''}" data-hbwtier="${k}">${esc(lbl)} <small>${n}</small></button>`).join('')}
    </div>` : '';

    return `<div class="hb-kpi" style="--kc:#2e6aa8">
        <div class="hb-kpi-top">
          <span>${esc(L(`อักษรต้องเขียนมือ 书写字 (${curLv === 'all' ? 'HSK 1–9' : 'HSK ' + wp.tier})`, `Required Handwriting Characters (${curLv === 'all' ? 'HSK 1–9' : 'HSK ' + wp.tier})`))}</span>
          <span>${fmtN(wp.done)} / ${fmtN(wp.total)} (${pct(wp.done, wp.total)}%)</span>
        </div>
        <div class="hb-bar"><i style="width:${pct(wp.done, wp.total)}%"></i></div>
        <div class="hb-kpi-sub">${esc(L('แตะตัวอักษรเพื่อเปิดแอนิเมชันลำดับขีดและโหมดเขียนตาม · แตะมุมขวาบนเพื่อติ๊กว่าเขียนคล่องแล้ว', 'Tap any character for stroke-order animation & quiz · tap the top-right badge to mark mastered.'))}</div>
      </div>
      ${tierNote}
      ${tierChips}
      <div class="hb-fbar">
        <div class="search">
          ${icn('search')}
          <input class="input" id="hbWriteQ" value="${esc(qWrite)}" placeholder="${esc(L('ค้นหาตัวจีน พินอิน หรือความหมาย เช่น 爱, ai, รัก…', 'Search hanzi, pinyin, or meaning e.g. 爱, ai, love…'))}" autocomplete="off">
          ${qWrite ? `<button type="button" class="clr on" data-hbclr="write" aria-label="Clear">${icn('x')}</button>` : ''}
        </div>
        <div class="hb-fchips">
          ${[['all', L('ทั้งหมด', 'All')], ['todo', L('ยังไม่ติ๊ก', 'To practice')], ['done', L('เขียนคล่องแล้ว', 'Mastered')]].map(([v, lbl]) =>
            `<button type="button" class="hb-fchip${wrStatus === v ? ' on' : ''}" data-hbwrst="${v}">${esc(lbl)}</button>`).join('')}
        </div>
      </div>
      <div id="hbWriteList" class="hb-sec">${renderWritingListHtml(data)}</div>`;
  }

  /* ---------- TAB 5: VOCAB, READ CHARS & GRAMMAR HUB ---------- */
  function renderVocabTab(data) {
    const lvObj = curLv === 'all' ? null : data.levels.find(x => x.lv === curLv);
    const vp = vocabProgress(curLv);
    const gp = grammarProgress(curLv);
    const lvNum = curLv === 'all' ? 1 : (curLv === '7-9' ? 7 : +curLv);

    return `<div class="hb-vggrid">
      <article class="hb-vgcard">
        <h3><span>${esc(L('词汇大纲 · คำศัพท์', 'Vocabulary Syllabus'))}</span><span class="hb-chip hi">${fmtN(lvObj ? lvObj.wordsNew : data.meta.words)} ${esc(L('คำ', 'words'))}</span></h3>
        <p>${lvObj
          ? esc(L(`HSK ${lvObj.lv} เพิ่มคำศัพท์ใหม่ ${fmtN(lvObj.wordsNew)} คำ (สะสมรวม ${fmtN(lvObj.wordsCum)} คำ) — ตอนนี้คุณจำได้แล้ว ${fmtN(vp.done)} คำ และกำลังเรียนอีก ${fmtN(vp.learning)} คำ`,
                  `HSK ${lvObj.lv} adds ${fmtN(lvObj.wordsNew)} new words (cumulative ${fmtN(lvObj.wordsCum)}). You have mastered ${fmtN(vp.done)} and are learning ${fmtN(vp.learning)}.`))
          : esc(L(`ครบทั้ง 9 ระดับมีคำศัพท์ทางการ ${fmtN(data.meta.words)} คำ + คำเฉพาะ (专有名词) อีก ${data.meta.proper} คำ (แบ่งเป็น 初等 1–3, 中等 4–6, 高等 7–9)`,
                  `All 9 levels span ${fmtN(data.meta.words)} official words plus ${data.meta.proper} proper nouns (专有名词) grouped into Elementary, Intermediate, and Advanced.`))}</p>
        <div class="hb-bar"><i style="width:${pct(vp.done, vp.total)}%;background:#2c8259"></i></div>
        <div class="hb-acts">
          <button type="button" class="hb-act" data-hbdict-lv="${curLv === 'all' ? 'all' : lvNum}">${icn('vocab')}${esc(L('เปิดคลังคำศัพท์', 'Open Dictionary'))}</button>
          ${curLv !== 'all' && (lvNum <= 6 || levelWords(7).length) ? `<button type="button" class="hb-act soft" data-hbgo="/level/${lvNum}">${icn('pad')}${esc(L('เล่นด่านคำศัพท์', 'Play Vocab Stages'))}</button>` : ''}
        </div>
      </article>

      <article class="hb-vgcard">
        <h3><span>${esc(L('语法大纲 · ไวยากรณ์', 'Grammar Syllabus'))}</span><span class="hb-chip hi">${fmtN(lvObj ? lvObj.grammar : data.meta.grammar)} ${esc(L('หัวข้อ', 'points'))}</span></h3>
        <p>${lvObj
          ? esc(L(`HSK ${lvObj.lv} มีหัวข้อไวยากรณ์ทางการ ${lvObj.grammar} หัวข้อ (สะสม ${lvObj.grammarCum} หัวข้อ) — คุณอ่าน/ฝึกใน VOL. 06 ไปแล้ว ${gp.done} หัวข้อ`,
                  `HSK ${lvObj.lv} specifies ${lvObj.grammar} grammar items (cumulative ${lvObj.grammarCum}). You have studied ${gp.done} in VOL. 06.`))
          : esc(L(`ไวยากรณ์ HSK 3.0 ทั้งหมด 593 หัวข้อ ถูกจัดทำสารบัญและบทเรียนพร้อมแบบฝึกหัดครบใน VOL. 06 语法手册 แล้ว`,
                  `All 593 official HSK 3.0 grammar items are indexed with lessons and practice drills in VOL. 06 语法手册.`))}</p>
        <div class="hb-bar"><i style="width:${pct(gp.done, gp.total)}%;background:#74489d"></i></div>
        <div class="hb-acts">
          <button type="button" class="hb-act" data-hbgram="${curLv === 'all' ? 0 : lvNum}">${icn('book')}${esc(L('เปิด VOL. 06 คู่มือไวยากรณ์', 'Open VOL. 06 Grammar'))}</button>
          <button type="button" class="hb-act soft" data-hbgo="/book/syntax">${icn('list')}${esc(L('แผนผังโครงสร้าง VOL. 11', 'VOL. 11 Blueprints'))}</button>
        </div>
      </article>

      <article class="hb-vgcard">
        <h3><span>${esc(L('汉字大纲 · อักษรอ่าน (认读字)', 'Reading Characters (认读字)'))}</span><span class="hb-chip hi">${fmtN(lvObj ? lvObj.readNew : data.meta.readChars)} ${esc(L('ตัว', 'chars'))}</span></h3>
        <p>${lvObj
          ? esc(L(`HSK ${lvObj.lv} ต้องอ่านออกเพิ่ม ${fmtN(lvObj.readNew)} ตัว (สะสม ${fmtN(lvObj.readCum)} ตัว) · โดยในจำนวนนี้เป็นอักษรที่ต้องเขียนด้วยมือได้ ${lvObj.writeNote} (สะสมเขียนมือ ${fmtN(lvObj.writeCum)} ตัว)`,
                  `HSK ${lvObj.lv} adds ${fmtN(lvObj.readNew)} reading chars (cum. ${fmtN(lvObj.readCum)}), with ${lvObj.writeNote} handwriting chars (cum. ${fmtN(lvObj.writeCum)}).`))
          : esc(L(`HSK 3.0 แยกชัดเจนระหว่าง "อักษรที่ต้องอ่านออก" (认读字 3,088 ตัว) กับ "อักษรที่ต้องเขียนด้วยมือได้" (书写字 1,200 ตัว) ช่วยให้จัดลำดับการฝึกเขียนได้ตรงจุด`,
                  `HSK 3.0 separates reading characters (认读字, 3,088) from handwriting characters (书写字, 1,200) so learners can prioritize handwriting efficiently.`))}</p>
        <div class="hb-acts">
          <button type="button" class="hb-act" data-hbtab="writing">${icn('pen')}${esc(L('ดูรายการ 书写字', 'View Handwriting List'))}</button>
          <button type="button" class="hb-act soft" data-hbgo="/hanzi">${icn('hanzi')}${esc(L('เปิดหน้าอักษร (สายวิวัฒนาการ)', 'Open Hanzi Studio'))}</button>
        </div>
      </article>
    </div>`;
  }

  /* ---------- Stroke Sheet + Handwriting Mastered Toggle ---------- */
  function openWritingChar(ch) {
    if (typeof HzKit !== 'undefined' && HzKit.strokeSheet) {
      HzKit.strokeSheet(ch);
      // Add extra toggle button + 5-lang dict button inside the opened sheet once rendered
      setTimeout(() => {
        const acts = $('.hz-sw-acts');
        if (!acts || $('#hbSheetWrBtn')) return;
        const done = !!hStore().wr[ch];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'hbSheetWrBtn';
        btn.className = 'btn sm' + (done ? ' primary' : '');
        btn.innerHTML = `${icn('check')}${esc(done ? L('เขียนคล่องแล้ว', 'Mastered') : L('ติ๊กว่าเขียนคล่องแล้ว', 'Mark mastered'))}`;
        btn.onclick = () => {
          toggleWriteMastered(ch);
          const now = !!hStore().wr[ch];
          btn.className = 'btn sm' + (now ? ' primary' : '');
          btn.innerHTML = `${icn('check')}${esc(now ? L('เขียนคล่องแล้ว', 'Mastered') : L('ติ๊กว่าเขียนคล่องแล้ว', 'Mark mastered'))}`;
        };
        acts.appendChild(btn);
        if (HzKit.findWord && HzKit.findWord(ch)) {
          const dBtn = document.createElement('button');
          dBtn.type = 'button';
          dBtn.className = 'btn sm';
          dBtn.innerHTML = `${icn('vocab')}5 ${esc(L('ภาษา', 'langs'))}`;
          dBtn.onclick = () => HzKit.openWord(ch);
          acts.appendChild(dBtn);
        }
      }, 30);
    } else if (typeof TTS !== 'undefined') {
      TTS.speak(ch);
    }
  }

  function toggleWriteMastered(ch) {
    const wr = hStore().wr;
    if (wr[ch]) delete wr[ch];
    else wr[ch] = 1;
    saveStore();
    try { sfx(wr[ch] ? 'ok' : 'tap'); } catch (e) {}
    if (Book.id === ID && curTab === 'writing') draw();
  }

  /* ---------- Main Draw ---------- */
  function draw() {
    const root = $('#hbRoot');
    if (!root) return;
    const data = D();
    if (!data) {
      root.innerHTML = `<p class="hb-empty">${esc(T('กำลังโหลดเนื้อหา…'))}</p>`;
      ensureData();
      return;
    }
    const volEl = $('#bkVol');
    if (volEl) {
      volEl.textContent = curLv === 'all'
        ? `VOL. 16 · HSK 3.0 · ${L('ภาพรวม 1–9', 'All Levels 1–9')}`
        : `VOL. 16 · HSK 3.0 · HSK ${curLv}`;
    }
    let body = '';
    if (curTab === 'overview') body = renderOverviewTab(data);
    else if (curTab === 'tasks') body = renderTasksTab(data);
    else if (curTab === 'topics') body = renderTopicsTab(data);
    else if (curTab === 'writing') body = renderWritingTab(data);
    else body = renderVocabTab(data);

    root.innerHTML = renderHero(data) + renderNav(data) + `<div class="hb-body">${body}</div>`;
  }

  function setRoute(lv, tab, replace) {
    curLv = LV_KEYS.includes(lv) ? lv : 'all';
    curTab = TABS.includes(tab) ? tab : 'overview';
    wrLimit = 180;
    const path = curLv === 'all' && curTab === 'overview'
      ? `/book/${ID}`
      : `/book/${ID}/${curLv}${curTab !== 'overview' ? '/' + curTab : ''}`;
    if (replace) Router.replace(path);
    else Router.go(path);
  }

  /* ---------- Hook into Library & Book Reader ---------- */
  const libShow0 = Library.show;
  const show0 = Book.show, render0 = Book.render, go0 = Book.go, key0 = Book.key;

  Library.show = function () {
    libShow0.call(this);
  };

  Book.show = function (id) {
    if (id === ID) {
      const args = (typeof Router !== 'undefined' && Router.parse) ? (Router.parse(location.hash).args || []) : [];
      const lvArg = args[1] ? decodeURIComponent(args[1]) : 'all';
      const tabArg = args[2] ? decodeURIComponent(args[2]) : 'overview';
      curLv = LV_KEYS.includes(lvArg) ? lvArg : 'all';
      curTab = TABS.includes(tabArg) ? tabArg : 'overview';
      lastRouteKey = `${curLv}|${curTab}`;
      ensureData();
    } else {
      lastRouteKey = null;
    }
    return show0.apply(this, arguments);
  };

  Book.render = function () {
    const r = render0.apply(this, arguments);
    const on = this.id === ID;
    $('#v-book').classList.toggle('hb-on', on);
    if (on) draw();
    return r;
  };

  Book.go = function () {
    if (this.id === ID) return;
    return go0.apply(this, arguments);
  };

  Book.key = function (e) {
    if (this.id === ID) return;
    return key0.apply(this, arguments);
  };

  /* Smart TOC & back button */
  document.addEventListener('click', e => {
    if (Book.id !== ID) return;
    if (e.target.closest('#bkToc')) {
      e.stopImmediatePropagation();
      sfx('tap');
      setRoute('all', 'overview', true);
    }
  }, true);

  /* Live Search (updates only inner list container so IME/cursor never resets) */
  $('#bkBody').addEventListener('input', e => {
    if (Book.id !== ID) return;
    const data = D(); if (!data) return;
    if (e.target.id === 'hbTaskQ') {
      qTask = e.target.value;
      const host = $('#hbTaskList'); if (host) host.innerHTML = renderTasksListHtml(data);
    } else if (e.target.id === 'hbTopicQ') {
      qTopic = e.target.value;
      const host = $('#hbTopicList'); if (host) host.innerHTML = renderTopicsListHtml(data);
    } else if (e.target.id === 'hbWriteQ') {
      qWrite = e.target.value; wrLimit = 180;
      const host = $('#hbWriteList'); if (host) host.innerHTML = renderWritingListHtml(data);
    }
  });

  /* Delegated Clicks */
  $('#bkBody').addEventListener('click', e => {
    if (Book.id !== ID) return;
    const data = D(); if (!data) return;

    // 1. Checkmark corner on handwriting card (must handle before card click)
    const wchk = e.target.closest('[data-hbwchk]');
    if (wchk) { e.stopPropagation(); toggleWriteMastered(wchk.dataset.hbwchk); return; }

    const t = e.target.closest('[data-hblang],[data-hbzh],[data-hbpy],[data-hblv],[data-hbtab],[data-hbtoggle],[data-hbchk],[data-hbsk],[data-hbtkst],[data-hbexp],[data-hbclr],[data-hbwtier],[data-hbwrst],[data-hbwopen],[data-hbwmore],[data-hbdict-lv],[data-hbdict-topic],[data-hbgram],[data-hbgo]');
    if (!t) return;
    const ds = t.dataset;

    if (ds.hblang) {
      sfx('tap'); S().hbLang = ds.hblang; saveStore(); draw(); return;
    }
    if (ds.hbzh != null) {
      sfx('tap'); S().hbZh = !showZh(); saveStore(); draw(); return;
    }
    if (ds.hbpy != null) {
      if (typeof togglePinyin === 'function') togglePinyin();
      const on = S().showPinyin !== false;
      t.classList.toggle('off', !on);
      const u = t.querySelector('use'); if (u) u.setAttribute('href', on ? '#i-eye' : '#i-eye-off');
      return;
    }
    if (ds.hblv) {
      sfx('tap');
      setRoute(ds.hblv, curTab, true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (ds.hbtab) {
      sfx('tap');
      setRoute(curLv, ds.hbtab, true);
      return;
    }
    if (ds.hbtoggle) {
      sfx('tap');
      const card = t.closest('.hb-tcard');
      const nowOpen = card ? !card.classList.contains('open') : true;
      openTasks[ds.hbtoggle] = nowOpen;
      if (card) { card.classList.toggle('open', nowOpen); t.setAttribute('aria-expanded', String(nowOpen)); }
      return;
    }
    if (ds.hbchk) {
      const tk = hStore().tk;
      if (tk[ds.hbchk]) delete tk[ds.hbchk];
      else tk[ds.hbchk] = 1;
      saveStore();
      try { sfx(tk[ds.hbchk] ? 'ok' : 'tap'); } catch (err) {}
      draw();
      return;
    }
    if (ds.hbsk) {
      sfx('tap'); skFilter = ds.hbsk; draw(); return;
    }
    if (ds.hbtkst) {
      sfx('tap'); tkStatus = ds.hbtkst; draw(); return;
    }
    if (ds.hbexp != null) {
      sfx('tap');
      const want = ds.hbexp === '1';
      const lvs = curLv === 'all' ? Object.keys(data.tasks) : [curLv];
      lvs.forEach(lv => (data.tasks[lv] || []).forEach(x => { openTasks[x.id] = want; }));
      const host = $('#hbTaskList'); if (host) host.innerHTML = renderTasksListHtml(data);
      return;
    }
    if (ds.hbclr) {
      sfx('tap');
      if (ds.hbclr === 'task') qTask = '';
      if (ds.hbclr === 'topic') qTopic = '';
      if (ds.hbclr === 'write') qWrite = '';
      draw();
      return;
    }
    if (ds.hbwtier) {
      sfx('tap'); wrTier = ds.hbwtier; wrLimit = 180; draw(); return;
    }
    if (ds.hbwrst) {
      sfx('tap'); wrStatus = ds.hbwrst; wrLimit = 180; draw(); return;
    }
    if (ds.hbwopen) {
      openWritingChar(ds.hbwopen); return;
    }
    if (ds.hbwmore != null) {
      sfx('tap'); wrLimit += 180;
      const host = $('#hbWriteList'); if (host) host.innerHTML = renderWritingListHtml(data);
      return;
    }
    if (ds.hbdictTopic) {
      sfx('tap');
      const lvN = ds.hbdictLv ? +ds.hbdictLv : null;
      Dict.preset = Object.assign({ topic: ds.hbdictTopic, _five: true }, lvN && lvN <= 7 ? { lvl: String(lvN) } : { lvl: 'all' });
      Router.go('/dict');
      return;
    }
    if (ds.hbdictLv) {
      sfx('tap');
      const v = ds.hbdictLv;
      if (v === '7' && typeof FIVE !== 'undefined' && FIVE.loadRef && !FIVE.refLoaded) {
        FIVE.loadRef().then(() => {
          if (typeof F5REF !== 'undefined' && !F5REF.list.length) F5REF.build();
          Dict.preset = { lvl: '7' };
          Router.go('/dict');
        }).catch(() => { Dict.preset = {}; Router.go('/dict'); });
        return;
      }
      Dict.preset = v === 'all' ? {} : { lvl: String(+v) };
      Router.go('/dict');
      return;
    }
    if (ds.hbgram != null) {
      sfx('tap');
      const lvN = +ds.hbgram;
      if (lvN >= 1 && lvN <= 7) Book.pos.grammar = lvN;
      else Book.pos.grammar = 0;
      Router.go('/book/grammar');
      return;
    }
    if (ds.hbgo) {
      sfx('tap');
      Router.go(ds.hbgo);
      return;
    }
  });

  /* Keyboard support for handwriting tiles */
  $('#bkBody').addEventListener('keydown', e => {
    if (Book.id !== ID) return;
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest('.hb-wchar[data-hbwopen]');
      if (card) { e.preventDefault(); openWritingChar(card.dataset.hbwopen); }
    }
  });
})();
