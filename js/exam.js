'use strict';
/* =====================================================================
   Library of Limu · new offy v6 — VOL. 17 真题模考
   Official Computer-Based Test (HSK 3.0 网考) Exam Terminal
   · Edge-to-edge 3-zone CBT layout (Top Bar | Vertical Stage + 1-70 Sheet | Footer)
   · 100% Custom Inline SVG Icons (strictly zero emojis anywhere)
   · Cross-OS Offline Pack Support (.limupack -> IndexedDB via js/pack.js)
     + seamless auto-load from local data/exam/ when running on localhost
   ===================================================================== */
(function examBook() {
  const ID = 'exam';

  /* Local auto-load flag: on localhost/file://, local data/exam/*.js loads automatically.
     On public hosts (GitHub Pages), zero copyrighted exam files live in Git —
     unlocked users import their own .limupack files into local IndexedDB (js/pack.js). */
  const isLocalHost = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|::1|192\.168\.|10\.|100\.)/.test(location.hostname);

  /* ---------- Hand-Crafted Custom SVG Icon Set (Zero Emojis!) ---------- */
  const SVG_PATHS = {
    back: '<path d="M15 6l-6 6 6 6"/>',
    next: '<path d="M9 6l6 6-6 6"/>',
    exit: '<path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
    headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13.5" width="4" height="7" rx="1.6"/><rect x="17" y="13.5" width="4" height="7" rx="1.6"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5A2.5 2.5 0 0 0 6.5 22H20"/>',
    edit: '<path d="M16.5 3.5a2.4 2.4 0 0 1 3.4 3.4L8.5 18.3 4 19.5l1.2-4.5z"/><path d="M14 6l3.4 3.4"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21M8.5 21h7"/>',
    flag: '<path d="M5 4v17"/><path d="M5 5h12.5l-2.3 4.5 2.3 4.5H5"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8.2 12.4l2.6 2.6 5-5.2"/>',
    cross: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
    alert: '<path d="M12 3.5L21 19.5H3z"/><path d="M12 9.5v4.5"/><circle cx="12" cy="16.8" r=".8" fill="currentColor" stroke="none"/>',
    bulb: '<path d="M9.5 18h5M10.5 21h3"/><path d="M12 3a6 6 0 0 0-3.8 10.6c.6.6.9 1.4 1 2.4h5.6c.1-1 .4-1.8 1-2.4A6 6 0 0 0 12 3z"/>',
    clock: '<circle cx="12" cy="12" r="8.8"/><path d="M12 7.2V12l3.2 2"/>',
    play: '<path d="M7.5 5.2v13.6a.6.6 0 0 0 .9.5l11-6.8a.6.6 0 0 0 0-1l-11-6.8a.6.6 0 0 0-.9.5z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6.5" y="5" width="3.8" height="14" rx="1.1" fill="currentColor" stroke="none"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.1" fill="currentColor" stroke="none"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
    volume: '<path d="M11 5.5L6.5 9H3.5v6h3L11 18.5z"/><path d="M15 9a4.2 4.2 0 0 1 0 6M17.8 6.2a8.2 8.2 0 0 1 0 11.6"/>',
    retry: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5V9h4.5"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.7"/>',
    eyeOff: '<path d="M4 4l16 16"/><path d="M9.9 5.8A8.7 8.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.9 3.7M6.4 7.3C3.9 9.1 2.5 12 2.5 12S6 18.5 12 18.5a8.8 8.8 0 0 0 3.9-.9"/>',
    translate: '<path d="M4 6h10M9 4v2M5.5 6c.7 3.8 2.8 6.8 6 8.5M12.5 6c-.8 3.6-3.2 6.8-7 8.5"/><path d="M13 20l3.5-9L20 20M14.2 17.2h4.6"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    shrink: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    cards: '<rect x="3.5" y="7" width="12" height="14" rx="2"/><path d="M8.5 3.5h9.3A2.2 2.2 0 0 1 20 5.7V17"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="12" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2.5"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l.9 12a1.5 1.5 0 0 0 1.5 1.5h7.2a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5h6V7"/>',
    grammar: '<path d="M4 19.5h16M6 16.5V5.5a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 18 5.5v11"/><path d="M9 8.5h6M9 12h4"/>',
    lock: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
    award: '<circle cx="12" cy="8.8" r="5.2"/><path d="M8.5 13.5L7 21l5-2.6L17 21l-1.5-7.5"/>',
    doc: '<path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8z"/><path d="M14 3v5h5M9 13h6M9 16.5h4"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
    pkg: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    shield: '<path d="M12 3l7.5 3v5.5c0 4.8-3.1 8.4-7.5 9.5-4.4-1.1-7.5-4.7-7.5-9.5V6z"/><path d="M9 12l2 2 4-4"/>',
    user: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    monitor: '<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M8.5 20h7M12 16.5V20"/>',
    paper: '<path d="M6 3.5h9l4 4v13a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20.5V5A1.5 1.5 0 0 1 6 3.5z"/><path d="M14.5 3.5v4.5H19M8.5 11.5h7M8.5 15h7M8.5 18.2h4.5"/>',
    star: '<polygon points="12,2.5 14.9,8.7 21.7,9.5 16.6,14.2 18,21 12,17.6 6,21 7.4,14.2 2.3,9.5 9.1,8.7" fill="currentColor" stroke="none"/>',
    tick: '<path d="M4.5 12.5l5 5 10-10.5" stroke-width="2.4"/>',
    xmark: '<path d="M6 6l12 12M18 6L6 18" stroke-width="2.4"/>'
  };

  function svg(name, cls = '') {
    const p = SVG_PATHS[name] || '';
    return `<svg class="ex-svg${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  }

  /* ---------- Custom In-App Confirmation Modal (Zero Native confirm() Popups!) ---------- */
  function showConfirmModal(opts) {
    return new Promise(resolve => {
      const old = $('#exConfirmModal');
      if (old) old.remove();
      const wrap = document.createElement('div');
      wrap.className = 'ex-modal-bg';
      wrap.id = 'exConfirmModal';
      if (opts.cti) wrap.setAttribute('lang', 'zh-Hans');
      const warnHtml = opts.warnText
        ? `<div class="ex-modal-warn${opts.warnOk ? ' ok' : ''}">${svg(opts.warnOk ? 'check' : 'alert', 'sm')} <span>${esc(opts.warnText)}</span></div>`
        : '';
      wrap.innerHTML = `<div class="ex-modal${opts.cti ? ' cti' : ''}" role="dialog" aria-modal="true">
        <div class="ex-modal-h">
          <span class="ex-modal-h-l">${svg(opts.icon || 'alert', 'sm')} <span>${esc(opts.title || '')}</span></span>
          <button type="button" class="ex-modal-x" data-exm="no" aria-label="${opts.cti ? '关闭' : 'ปิด'}">${svg('close', 'sm')}</button>
        </div>
        <div class="ex-modal-b">
          <p>${esc(opts.message || '')}</p>
          ${warnHtml}
        </div>
        <div class="ex-modal-f">
          <button type="button" class="ex-modal-btn" data-exm="no">${esc(opts.cancelText || (opts.cti ? '取消' : 'ยกเลิก'))}</button>
          <button type="button" class="ex-modal-btn ${opts.danger ? 'danger' : 'primary'}" data-exm="yes">${esc(opts.okText || (opts.cti ? '确定' : 'ตกลง'))}</button>
        </div>
      </div>`;
      const done = val => {
        document.removeEventListener('keydown', onKey, true);
        wrap.remove();
        resolve(val);
      };
      const onKey = ev => {
        if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); done(false); }
        else if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); done(true); }
      };
      wrap.addEventListener('click', ev => {
        if (ev.target === wrap) { done(false); return; }
        const btn = ev.target.closest('[data-exm]');
        if (btn) done(btn.dataset.exm === 'yes');
      });
      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(wrap);
      sfx('open');
    });
  }

  function fmtDateTh(ts) {
    if (!ts) return '-';
    try {
      const d = new Date(ts);
      const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${d.getDate()} ${months[d.getMonth()]} ${hh}:${mm}`;
    } catch (e) { return '-'; }
  }

  function showHistoryModal(paperId) {
    const pid = paperId || curPaper || 'hsk4_official';
    const cat = getCatalog().find(c => c.id === pid);
    const ps = pStore(pid);
    const hist = Array.isArray(ps.history) ? ps.history : [];
    const old = $('#exHistModal');
    if (old) old.remove();

    const strictCnt = hist.filter(h => h.mode === 'strict').length;
    const pracCnt = hist.length - strictCnt;
    const latest = hist.length ? hist[hist.length - 1] : null;
    const prev = hist.length >= 2 ? hist[hist.length - 2] : null;
    const lastDiff = (latest && prev) ? latest.correct - prev.correct : null;
    const bestRec = hist.length
      ? hist.reduce((a, b) => (b.correct >= a.correct ? b : a), hist[0])
      : ps.best;

    let bodyHtml = '';
    if (!hist.length) {
      const legacyNote = ps.best
        ? `<div class="ex-modal-warn ok" style="text-align:left;width:100%">${svg('award', 'sm')} <span>คะแนนสูงสุดเดิมที่บันทึกไว้ก่อนอัปเดต: <b>${ps.best.correct}/${ps.best.total} (${ps.best.pct}%)</b> — เมื่อส่งข้อสอบรอบใหม่ ระบบจะเริ่มเก็บประวัติแยกฟัง/อ่านและพัฒนาการทีละรอบให้อัตโนมัติ</span></div>`
        : '';
      bodyHtml = `<div class="ex-hm-empty">
        ${svg('clock', 'lg')}
        <b>ยังไม่มีประวัติการส่งข้อสอบในชุดนี้</b>
        <p>เข้าห้องสอบแล้วกดปุ่ม “ส่งข้อสอบ” (หรือสอบจริงจนครบเวลา) เพื่อบันทึกรอบแรก ดูคะแนนเทียบเกณฑ์ HSK 300 และติดตามพัฒนาการทีละรอบ</p>
        ${legacyNote}
        ${cat && cat.ready ? `<div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:6px">
          <button type="button" class="ex-modal-btn primary" data-exh-open="${esc(pid)}:written:exam">${svg('play', 'sm')} ซ้อมสอบทั่วไป</button>
          <button type="button" class="ex-modal-btn danger" data-exh-open="${esc(pid)}:written:strict">${svg('shield', 'sm')} สอบจริงเข้มข้น</button>
        </div>` : ''}
      </div>`;
    } else {
      const kpis = `<div class="ex-hm-kpis">
        <div class="ex-hm-kpi">
          <small>จำนวนรอบที่สอบจบ</small>
          <b>${hist.length} รอบ</b>
          <span>สอบจริง ${strictCnt} · ซ้อมทั่วไป ${pracCnt}</span>
        </div>
        <div class="ex-hm-kpi">
          <small>คะแนนสูงสุด</small>
          <b>${bestRec ? `${bestRec.correct}/${bestRec.total} (${bestRec.pct}%)` : '-'}</b>
          <span>${bestRec && bestRec.est200 != null ? `เทียบปรนัย ${bestRec.est200}/200` : 'จากทุกโหมด'}</span>
        </div>
        <div class="ex-hm-kpi">
          <small>แนวโน้มรอบล่าสุด</small>
          <b>${lastDiff === null ? 'รอบแรก' : (lastDiff > 0 ? `+${lastDiff} ข้อ` : (lastDiff < 0 ? `${lastDiff} ข้อ` : 'เท่าเดิม'))}</b>
          <span>${latest ? `ล่าสุด ${latest.correct}/${latest.total} (${latest.pct}%)` : '-'}</span>
        </div>
      </div>`;

      const rows = hist.slice().reverse().map((h, revIdx) => {
        const idx = hist.length - 1 - revIdx;
        const roundNo = idx + 1;
        const prevItem = idx > 0 ? hist[idx - 1] : null;
        const diff = prevItem ? h.correct - prevItem.correct : 0;
        const deltaHtml = prevItem && diff !== 0
          ? `<span class="ex-hist-delta${diff < 0 ? ' down' : ''}">${diff > 0 ? '+' : ''}${diff}</span>`
          : '';
        const est200 = h.est200 != null ? h.est200 : Math.round((h.pct / 100) * 200);
        const needW = Math.max(0, 180 - est200);
        const passTxt = needW === 0 ? 'ผ่านเกณฑ์ 180/300 แล้ว' : `ขาดพาร์ตเขียน ~${needW}/100`;
        const isStrict = h.mode === 'strict';
        return `<div class="ex-hm-row${revIdx === 0 ? ' latest' : ''}">
          <div class="ex-hm-top">
            <div class="ex-hm-round">
              <span>รอบที่ ${roundNo}</span>
              <span class="ex-hm-mode${isStrict ? ' strict' : ''}">${isStrict ? 'สอบจริงเข้มข้น' : 'ซ้อมสอบทั่วไป'}</span>
              <span class="ex-hm-mode">${h.fmt === 'paper' ? 'กระดาษ (纸考)' : 'คอมฯ (机考)'}</span>
              <span class="ex-hm-date">${esc(fmtDateTh(h.at))}</span>
            </div>
            <div class="ex-hm-score">${h.correct}/${h.total} <small style="font-size:12.5px;font-weight:700;color:var(--muted,#5c6f84)">(${h.pct}%)</small>${deltaHtml}</div>
          </div>
          <div class="ex-hm-meta">
            ${h.lScore != null ? `<span class="ex-hm-pill">ฟัง ${h.lScore}/100</span>` : ''}
            ${h.rScore != null ? `<span class="ex-hm-pill">อ่าน ${h.rScore}/100</span>` : ''}
            <span class="ex-hm-pill">ปรนัย ${est200}/200</span>
            <span class="ex-hm-pill${needW <= 60 ? ' ok' : ''}">${passTxt}</span>
            ${h.wDone != null ? `<span class="ex-hm-pill">เขียน ${h.wDone}/${h.wTotal || 6} ข้อ</span>` : ''}
          </div>
        </div>`;
      }).join('');
      bodyHtml = `${kpis}<div class="ex-hm-list">${rows}</div>`;
    }

    const wrap = document.createElement('div');
    wrap.className = 'ex-modal-bg';
    wrap.id = 'exHistModal';
    wrap.innerHTML = `<div class="ex-modal wide" role="dialog" aria-modal="true">
      <div class="ex-modal-h">
        <span class="ex-modal-h-l">${svg('clock', 'sm')} <div><div>ประวัติการสอบ (${hist.length} รอบ)</div><div class="ex-hm-sub">${esc(cat ? `${cat.zh} · ${cat.th}` : pid)}</div></div></span>
        <button type="button" class="ex-modal-x" data-exh="close" aria-label="ปิด">${svg('close', 'sm')}</button>
      </div>
      <div class="ex-modal-b">${bodyHtml}</div>
      <div class="ex-modal-f">
        ${hist.length ? `<button type="button" class="ex-modal-btn" style="margin-right:auto;color:#c62828" data-exh="clear">${svg('trash', 'sm')} ล้างประวัติทั้งหมด</button>` : ''}
        <button type="button" class="ex-modal-btn primary" data-exh="close">ปิดหน้าต่าง</button>
      </div>
    </div>`;

    const close = () => {
      document.removeEventListener('keydown', onKey, true);
      wrap.remove();
    };
    const onKey = ev => {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); }
    };
    wrap.addEventListener('click', async ev => {
      if (ev.target === wrap || ev.target.closest('[data-exh="close"]')) { close(); return; }
      const openAct = ev.target.closest('[data-exh-open]');
      if (openAct) {
        const [id, tab, mode] = openAct.dataset.exhOpen.split(':');
        close();
        await openPaper(id, tab, mode);
        return;
      }
      if (ev.target.closest('[data-exh="clear"]')) {
        const ok = await showConfirmModal({
          title: 'ล้างประวัติการสอบทั้งหมด?',
          message: `ต้องการลบประวัติคะแนนทั้งหมด (${hist.length} รอบ) ของชุดข้อสอบนี้หรือไม่?`,
          warnText: 'คำตอบปัจจุบันและ 错题本 จะยังคงอยู่ ลบเฉพาะรายการประวัติรอบสอบ',
          okText: 'ล้างประวัติ',
          cancelText: 'ยกเลิก',
          danger: true,
          icon: 'trash'
        });
        if (!ok) return;
        ps.history = [];
        saveState();
        close();
        draw({ keepAudio: true, keepScroll: true });
        toast('ล้างประวัติการสอบเรียบร้อยแล้ว', { icon: 'info', ms: 2000 });
      }
    });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(wrap);
    sfx('open');
  }

  const LOCAL_CATALOG = [
    {
      id: 'hsk4_official',
      no: '01',
      system: '3.0',
      tier: '4-6',
      lv: '4',
      level: 'HSK 4 (3.0)',
      badge: 'ทางการ CTI',
      zh: 'HSK（四级）3.0 官方样卷',
      th: 'ข้อสอบตัวอย่างทางการ HSK 4 (3.0) · ชุดที่ 1',
      meta: 'รองรับทั้งแบบคอมพิวเตอร์ (机考) และกระดาษพิมพ์ A4 ตรงต้นฉบับ (纸考) · 70 ข้อเขียน + 5 ข้อพูด · เสียง MP3 ทางการ + เฉลย 4 มิติ',
      tags: ['官方样卷 H41001', '70 ข้อเขียน + 5 ข้อพูด', 'เสียงแท้ 2 ไฟล์', 'เฉลย 4 มิติ + Grammar'],
      src: 'data/exam/hsk4_official.js?v=2.1.0',
      localReady: true,
      totalObj: 64,
      hasSpeaking: true
    },
    {
      id: 'hsk4_v2_h41001',
      no: '02',
      system: '2.0',
      tier: '4-6',
      lv: '4',
      level: 'HSK 4 (2.0)',
      badge: '真题 ทางการ CTI',
      zh: 'HSK（四级）2.0 真题 H41001',
      th: 'ข้อสอบจริงทางการ HSK 4 (2.0) · ชุด H41001 (100 ข้อ)',
      meta: 'ข้อสอบจริงระบบ 2.0 ครบ 100 ข้อเขียน (ฟัง 45 · อ่าน 40 · เขียน 15 · เวลา 100 นาที · ไม่มีสอบพูดรวม) พร้อมเสียง MP3 ทางการ 30:55 นาที ข้อตัวอย่าง 例如 ครบทุกตอน รูปจริง 6 ภาพ และเฉลย 4 มิติ',
      tags: ['真题 H41001 (2.0)', '100 ข้อเขียน', 'มี 例如 ครบทุกตอน', 'เสียงแท้ 30:55'],
      src: 'data/exam/hsk4_v2_h41001.js?v=1.1.0',
      localReady: true,
      totalObj: 85,
      hasSpeaking: false
    },
    {
      id: 'hsk4_sim_01',
      no: '03',
      system: '3.0',
      tier: '4-6',
      lv: '4',
      level: 'HSK 4 (3.0)',
      badge: 'จำลองชุดที่ 1',
      zh: 'HSK 4 (3.0) 模拟题 · 第 1 套',
      th: 'ข้อสอบจำลอง HSK 4 (3.0) · ชุดที่ 1 (แหล่งภายนอก)',
      meta: 'เตรียมไว้ในคลังแล้ว — ขยายต่อหลังยืนยันหน้าตาและระบบชุดต้นแบบ #01',
      tags: ['ไฟล์เสียงพร้อม', 'รอขยายต่อ'],
      src: null,
      localReady: false
    },
    {
      id: 'hskk_mid_01',
      no: '04',
      system: 'hskk',
      tier: '4-6',
      lv: 'mid',
      level: 'HSKK 中级',
      badge: 'สอบพูดคอร์สโรงเรียน',
      zh: 'HSKK（中级）真题 · 第 1 套',
      th: 'ชุดฝึกสอบ HSKK ระดับกลาง (14 ข้อ · ฟังพูดซ้ำ + ภาพ + ตอบคำถาม)',
      meta: 'สำหรับฝึกคู่กับคอร์สโรงเรียน — ขยายต่อหลังยืนยันรูปแบบต้นแบบ #01',
      tags: ['HSKK 中级', 'รอขยายต่อ'],
      src: null,
      localReady: false
    }
  ];

  /* Infer standard HSK system (3.0 / 2.0 / 1.0 / hskk), tier (1-3 / 4-6 / 7-9), and level from pack metadata */
  function inferCatalogMeta(item) {
    const raw = `${item.id || ''} ${item.level || ''} ${item.zh || item.titleZh || ''} ${item.th || item.titleTh || ''}`.toLowerCase();
    let system = item.system || '';
    if (!['3.0', '2.0', '1.0', 'hskk'].includes(system)) {
      if (raw.includes('hskk') || raw.includes('口语')) system = 'hskk';
      else if (raw.includes('1.0') || raw.includes('老hsk') || raw.includes('老 hsk')) system = '1.0';
      else if (raw.includes('2.0')) system = '2.0';
      else system = '3.0';
    }
    let lv = item.lv || '';
    let tier = item.tier || '';
    if (system === 'hskk') {
      if (!lv) lv = (raw.includes('高') || raw.includes('adv')) ? 'adv' : ((raw.includes('初') || raw.includes('basic')) ? 'basic' : 'mid');
      if (!tier) tier = lv === 'adv' ? '7-9' : (lv === 'basic' ? '1-3' : '4-6');
    } else if (system === '1.0') {
      if (!lv) lv = (raw.includes('高') || raw.includes('7')) ? '7-9' : ((raw.includes('基') || raw.includes('1-3')) ? '1-3' : '4-6');
      if (!tier) tier = lv === '7-9' ? '7-9' : (lv === '1-3' ? '1-3' : '4-6');
    } else {
      if (!lv) {
        if (/7\s*[-–—]\s*9|[789]级|hsk\s*[789]/.test(raw)) lv = '7-9';
        else if (/6级|六级|hsk\s*6/.test(raw)) lv = '6';
        else if (/5级|五级|hsk\s*5/.test(raw)) lv = '5';
        else if (/4级|四级|hsk\s*4|h4/.test(raw)) lv = '4';
        else if (/3级|三级|hsk\s*3|h3/.test(raw)) lv = '3';
        else if (/2级|二级|hsk\s*2|h2/.test(raw)) lv = '2';
        else if (/1级|一级|hsk\s*1|h1/.test(raw)) lv = '1';
        else lv = '4';
      }
      if (!tier) {
        tier = lv === '7-9' ? '7-9' : (['1', '2', '3'].includes(lv) ? '1-3' : '4-6');
      }
    }
    return { system, tier, lv };
  }

  /* Cross-OS Imported Packs State (IndexedDB via window.LimuPack) */
  let importedPacks = [];
  let packsLoadedOnce = false;

  function getCatalog() {
    const impMap = new Map(importedPacks.map(p => [p.id, p]));
    const list = LOCAL_CATALOG.map(base => {
      const imp = impMap.get(base.id);
      if (imp) {
        const merged = {
          ...base,
          zh: imp.titleZh || base.zh,
          th: imp.titleTh || base.th,
          level: imp.level || base.level,
          system: imp.system || base.system,
          tier: imp.tier || base.tier,
          lv: imp.lv || base.lv,
          badge: imp.badge || base.badge,
          meta: imp.summary || base.meta,
          tags: (imp.tags && imp.tags.length) ? imp.tags : base.tags,
          ready: true,
          source: 'idb',
          bytes: imp.totalBytes || 0,
          importedAt: imp.importedAt || 0
        };
        return { ...merged, ...inferCatalogMeta(merged) };
      }
      if (isLocalHost && base.localReady) {
        return { ...base, ...inferCatalogMeta(base), ready: true, source: 'local', bytes: 0 };
      }
      if (base.localReady) {
        return { ...base, ...inferCatalogMeta(base), ready: false, source: 'need-pack', bytes: 0 };
      }
      return { ...base, ...inferCatalogMeta(base), ready: false, source: 'soon', bytes: 0 };
    });

    // Append any additional imported packs that aren't in LOCAL_CATALOG
    let extraNo = list.length + 1;
    importedPacks.forEach(imp => {
      if (LOCAL_CATALOG.some(b => b.id === imp.id)) return;
      const item = {
        id: imp.id,
        no: String(extraNo++).padStart(2, '0'),
        level: imp.level || 'HSK 3.0',
        system: imp.system || '',
        tier: imp.tier || '',
        lv: imp.lv || '',
        badge: imp.badge || 'นำเข้าแล้ว',
        zh: imp.titleZh || imp.id,
        th: imp.titleTh || 'ชุดข้อสอบนำเข้าออฟไลน์',
        meta: imp.summary || 'ชุดข้อสอบออฟไลน์จากไฟล์ .limupack',
        tags: (imp.tags && imp.tags.length) ? imp.tags : ['.limupack'],
        src: null,
        ready: true,
        source: 'idb',
        bytes: imp.totalBytes || 0,
        importedAt: imp.importedAt || 0
      };
      list.push({ ...item, ...inferCatalogMeta(item) });
    });
    return list;
  }

  function byId(id) {
    if (!id) return null;
    const hit = getCatalog().find(c => c.id === id);
    if (hit) return hit;
    return { id, no: '--', level: 'HSK 3.0', badge: 'นำเข้าแล้ว', zh: id, th: id, meta: '', tags: [], src: null, ready: true, source: 'idb', bytes: 0 };
  }

  const packData = id => window.OFFY_EXAM && window.OFFY_EXAM[id];
  const packLoading = {};

  async function refreshImportedPacks(redrawOverview) {
    if (typeof LimuPack === 'undefined') { packsLoadedOnce = true; return []; }
    try {
      importedPacks = await LimuPack.list('exam');
    } catch (e) {
      importedPacks = [];
    }
    packsLoadedOnce = true;
    if (redrawOverview && Book.id === ID && !curPaper) draw({ keepAudio: true });
    updateHomeCard();
    return importedPacks;
  }

  /* Register VOL. 17 on Library Shelf & BOOK_META */
  if (typeof SHELF !== 'undefined' && !SHELF.some(b => b.id === ID)) {
    SHELF.push({ id: ID, tag: 'Exam 3.0', hz: '真题模考', th: 'ห้องซ้อมสอบ HSK 3.0', vol: '17', c: 'purple' });
  }
  if (typeof BOOK_META !== 'undefined') {
    BOOK_META[ID] = {
      vol: 'VOL. 17 · Exam 3.0',
      title: '真题模考 ห้องซ้อมสอบ HSK 3.0',
      toc: 0,
      pages: () => ['<div class="ex" id="exRoot"></div>'],
      labels: ['1']
    };
  }

  /* ---------- Persistent Store (Store.d.exam) ---------- */
  function eStore() {
    if (typeof Store === 'undefined' || !Store.d) return { py: false, th: true, sc: true, sz: 'md', fmt: 'cbt', papers: {} };
    let e = Store.d.exam;
    if (!e || typeof e !== 'object') e = Store.d.exam = {};
    if (e.py == null) e.py = false;
    if (e.th == null) e.th = true;
    if (e.sc == null) e.sc = true;
    if (!['sm', 'md', 'lg'].includes(e.sz)) e.sz = 'md';
    if (!['cbt', 'paper'].includes(e.fmt)) e.fmt = 'cbt';
    if (!e.papers || typeof e.papers !== 'object') e.papers = {};
    return e;
  }
  const isPaperFmt = () => eStore().fmt === 'paper';
  function renderFsPill(zhMode) {
    const sz = eStore().sz || 'md';
    const labels = zhMode ? { sm: '小', md: '中', lg: '大' } : { sm: 'เล็ก', md: 'กลาง', lg: 'ใหญ่' };
    return `<div class="ex-fs-pill" role="group" title="${zhMode ? '调节字体大小' : 'ปรับขนาดตัวอักษร'}">
      ${['sm', 'md', 'lg'].map(k => `<button type="button" class="${sz === k ? 'on' : ''}" data-ex-fs-sz="${k}">${labels[k]}</button>`).join('')}
    </div>`;
  }
  function renderFmtPill(zhMode) {
    const isPaper = isPaperFmt();
    return `<div class="ex-fmt-seg compact" role="group" title="${zhMode ? '切换机考或纸考模式' : 'สลับมุมมอง คอมพิวเตอร์ / กระดาษ'}">
      <button type="button" class="${!isPaper ? 'on' : ''}" data-ex-fmt="cbt">${svg('monitor', 'sm')} ${zhMode ? '机考' : 'คอมฯ'}</button>
      <button type="button" class="${isPaper ? 'on' : ''}" data-ex-fmt="paper">${svg('paper', 'sm')} ${zhMode ? '纸考' : 'กระดาษ'}</button>
    </div>`;
  }
  function pStore(paperId) {
    const e = eStore();
    let p = e.papers[paperId];
    if (!p || typeof p !== 'object') p = e.papers[paperId] = {};
    if (!p.mode) p.mode = 'exam';
    if (!p.ans || typeof p.ans !== 'object') p.ans = {};
    if (!p.wrong || typeof p.wrong !== 'object') p.wrong = {};
    if (!p.rev || typeof p.rev !== 'object') p.rev = {};
    if (!p.wChk || typeof p.wChk !== 'object') p.wChk = {};
    if (!p.sChk || typeof p.sChk !== 'object') p.sChk = {};
    if (!p.sNotes || typeof p.sNotes !== 'object') p.sNotes = {};
    if (!p.sRev || typeof p.sRev !== 'object') p.sRev = {};
    if (!p.paperDone || typeof p.paperDone !== 'object') p.paperDone = {};
    if (!Array.isArray(p.history)) p.history = [];
    return p;
  }
  const saveState = () => { if (typeof Store !== 'undefined' && Store.d) Store.save(); };

  /* ---------- Overview 2-Tier Hub Filter State & Paper View State ---------- */
  let ovSys = 'all';            // 'all' | '3.0' | '2.0' | '1.0' | 'hskk'
  let ovTier = 'all';           // 'all' | '1-3' | '4-6' | '7-9'
  let ovLv = 'all';             // 'all' | '1'..'6' | '7-9' | 'basic' | 'mid' | 'adv'
  let ovReadyOnly = false;      // Toggle: show only ready/imported exams
  let omrOpen = typeof window !== 'undefined' ? window.innerWidth >= 1120 : true;
  let paperExpAll = false;      // Paper Review: expand all 4-part explanations
  const paperExpSet = new Set();// Paper Review: individually expanded question numbers
  let strictPaperTransfer = false; // Strict Paper Mode: 5-min OMR transfer phase after audio ends

  /* ---------- CBT Session View State ---------- */
  let curPaper = null;
  let curTab = 'written';     // 'written' | 'speaking' | 'wrong'
  let curSec = 'ALL';         // 'ALL' | 'L' | 'R' | 'W' (vertical scroll filter)
  let curQ = 1;               // Highlighted written question 1..70
  let curSpk = 1;             // Highlighted speaking task 1..5
  let curWrongIdx = 0;        // Active index inside wrong-answer notebook
  let showSummary = false;    // Show score summary banner inside stage
  let sheetOpen = false;      // Mobile drawer state for 1-70 answer grid

  /* ---------- Schema-Driven Exam Spec (Supports BOTH HSK 3.0 [70+5] & HSK 2.0 [100] & Future Sets!) ---------- */
  const ORDER_PERMS = ['ABC', 'ACB', 'BAC', 'BCA', 'CAB', 'CBA'];
  const DEFAULT_SECS_30 = [
    { id: 'L', idx: 0, title: '一、听力', short: '听力', range: '1–32', min: 20, minPaper: 25, start: 1, end: 32, nextLbl: '进入阅读' },
    { id: 'R', idx: 1, title: '二、阅读', short: '阅读', range: '33–64', min: 30, minPaper: 30, start: 33, end: 64, nextLbl: '进入写作' },
    { id: 'W', idx: 2, title: '三、写作', short: '写作', range: '65–70', min: 25, minPaper: 25, start: 65, end: 70, nextLbl: '交卷' }
  ];
  const STRICT_PART_NOTE = {
    L1: '听对话，选择正确答案（录音仅播放一遍，自动切题）',
    L2: '听短文，选择正确答案（录音仅播放一遍，自动切题）',
    L3: '听长对话或短文，选择正确答案（录音仅播放一遍，自动切题）',
    R1: '选词填空（每组有一个多余选项）',
    R2: '阅读材料，选择正确答案',
    R3: '选句填空，将合适句子填入对应空白处',
    W1: '看图，用所给词语写一句话',
    W2: '根据提示写一篇不少于80字的短文'
  };
  const isWritingQ = q => !!(q && (q.type === 'pic_write' || q.type === 'essay' || q.type === 'arrange'));
  const normZhAns = s => String(s || '').replace(/[。．.，,、？！?!；;：“”"'\s]/g, '');
  function isArrangeRight(q, val) {
    if (!q || q.type !== 'arrange') return false;
    const nv = normZhAns(val);
    if (!nv) return false;
    const acc = Array.isArray(q.accepted) ? q.accepted : (q.ans ? [q.ans] : []);
    return acc.some(a => normZhAns(a) === nv);
  }
  function examSpec(pack) {
    const meta = (pack && pack.meta) || {};
    const qs = (pack && pack.written && pack.written.questions) || [];
    const secs = (Array.isArray(meta.sections) && meta.sections.length === 3)
      ? meta.sections.map((s, idx) => ({
          idx,
          nextLbl: idx === 0 ? '进入阅读' : (idx === 1 ? (meta.system === '2.0' ? '进入书写' : '进入写作') : '交卷'),
          minPaper: s.minPaper || s.min,
          ...s
        }))
      : DEFAULT_SECS_30;
    const secL = secs[0], secR = secs[1], secW = secs[2];
    const totalW = qs.length || secW.end;
    const objEnd = secR.end;
    const writeStart = secW.start;
    const writeTotal = Math.max(0, secW.end - secW.start + 1);
    const hasSpeaking = !!(pack && pack.speaking && Array.isArray(pack.speaking.tasks) && pack.speaking.tasks.length > 0);
    const totalMin = meta.practiceMin || (meta.system === '2.0' ? 95 : 75);
    const levelZh = meta.levelZh || (meta.system === '2.0' ? 'HSK（四级）2.0' : 'HSK（四级）3.0');
    return {
      isV2: meta.system === '2.0',
      secs, secL, secR, secW,
      totalW, objEnd, writeStart, writeTotal,
      hasSpeaking, totalMin, levelZh,
      partNotes: meta.partNotes || null,
      partMeta: meta.partMeta || null
    };
  }
  function partNoteFor(pack, partId) {
    const meta = (pack && pack.meta) || {};
    if (meta.partNotes && meta.partNotes[partId]) return meta.partNotes[partId];
    return STRICT_PART_NOTE[partId] || '';
  }

  let strictPhase = 'briefing'; // 'briefing' | 'running'
  let strictSec = 'L';          // 'L' -> 'R' -> 'W' (forward-only locked!)
  let strictAudEnded = false;
  let strictAudBlocked = false;
  let strictToneTested = false;
  let strictIntroMode = true;   // Official CTI spoken intro screen before Q1 starts
  let strictLastAutoUnit = -1;  // Tracks last auto-synced Listening unit to avoid fighting manual clicks
  let strictVol = 1;

  const strictSecObj = pack => {
    const sp = examSpec(pack || (curPaper && packData(curPaper)));
    return sp.secs.find(s => s.id === strictSec) || sp.secs[0];
  };
  const isStrictMode = ps => !!(ps && ps.mode === 'strict');
  const isStrictRunning = ps => isStrictMode(ps) && strictPhase === 'running';

  /* Build Official CTI Screen Units for a Section (1 Question or 1 Shared Passage/Bank per Screen) */
  function getStrictUnits(pack, secId) {
    const sp = examSpec(pack);
    const so = sp.secs.find(s => s.id === secId) || sp.secs[0];
    const qs = pack.written.questions.filter(q => q.n >= so.start && q.n <= so.end);
    const units = [];
    let i = 0;
    while (i < qs.length) {
      const q = qs[i];
      if (q.group) {
        const gid = q.group;
        const g = pack.written.groups[gid];
        const list = [];
        while (i < qs.length && qs[i].group === gid) { list.push(qs[i]); i++; }
        const aStart = (g && g.audio && isFinite(g.audio[0]))
          ? g.audio[0]
          : (list[0].audio && isFinite(list[0].audio[0]) ? list[0].audio[0] : null);
        units.push({ id: gid, part: q.part, group: g, qs: list, startN: list[0].n, endN: list[list.length - 1].n, audioStart: aStart });
      } else {
        units.push({ id: 'q' + q.n, part: q.part, group: null, qs: [q], startN: q.n, endN: q.n, audioStart: q.audio && isFinite(q.audio[0]) ? q.audio[0] : null });
        i++;
      }
    }
    return units;
  }

  function strictUnitIdxForQ(units, qNum) {
    const idx = units.findIndex(u => qNum >= u.startN && qNum <= u.endN);
    return idx >= 0 ? idx : 0;
  }

  function syncStrictListeningUnit() {
    if (!curPaper || !isStrictRunning(pStore(curPaper)) || strictSec !== 'L') return;
    const pack = packData(curPaper);
    if (!pack || !isFinite(aud.currentTime)) return;
    const units = getStrictUnits(pack, 'L');
    if (!units.length) return;
    const t = aud.currentTime;
    const firstStart = units[0].audioStart || 74;

    if (strictIntroMode) {
      const cd = $('#exIntroCd');
      if (cd) {
        const rem = Math.max(0, Math.ceil((firstStart - 2.5) - t));
        cd.textContent = rem > 0 ? `距离第 1 题开始约 ${rem} 秒` : '即将进入第 1 题……';
      }
    }

    // Find which unit is currently active (switches ~2.5s early so candidate sees options right before speech)
    let matched = -1;
    for (let i = 0; i < units.length; i++) {
      if (units[i].audioStart !== null && t >= units[i].audioStart - 2.5) matched = i;
    }
    if (matched >= 0 && matched !== strictLastAutoUnit) {
      strictLastAutoUnit = matched;
      strictIntroMode = false;
      curQ = units[matched].startN;
      if (isPaperFmt()) {
        $$('.ex-omr-row.cur', $('#exOmr')).forEach(r => r.classList.remove('cur'));
        const btn = $(`.ex-omr-num[data-ex-omr-jump="${curQ}"]`);
        if (btn && btn.parentElement) btn.parentElement.classList.add('cur');
        return;
      }
      draw({ keepAudio: true });
    }
  }

  function parseExamRoute() {
    const { name, args } = Router.parse(location.hash);
    if (name !== 'book' || args[0] !== ID) return;
    const rawId = args[1] && /^[a-zA-Z0-9_-]+$/.test(args[1]) ? args[1] : null;
    curPaper = rawId;
    curTab = (args[2] && ['written', 'speaking', 'wrong'].includes(args[2])) ? args[2] : 'written';
    if (curPaper && pStore(curPaper).mode === 'strict' && strictPhase !== 'running') {
      strictPhase = 'briefing';
      strictSec = 'L';
      strictAudEnded = false;
      strictAudBlocked = false;
    }
  }

  function ensurePack(id) {
    if (!id) return Promise.resolve(null);
    if (packData(id)) return Promise.resolve(packData(id));
    if (packLoading[id]) return packLoading[id];

    packLoading[id] = (async () => {
      try {
        // 1. Try IndexedDB imported pack (.limupack) first — works on every OS & GitHub Pages
        if (typeof LimuPack !== 'undefined') {
          const hydrated = await LimuPack.load('exam', id);
          if (hydrated) {
            window.OFFY_EXAM = window.OFFY_EXAM || {};
            window.OFFY_EXAM[id] = hydrated;
            return hydrated;
          }
        }
        // 2. Fallback to local data/exam/*.js script when running on localhost / file://
        const localEntry = LOCAL_CATALOG.find(c => c.id === id && c.src && c.localReady);
        if (isLocalHost && localEntry) {
          await Fx.script(localEntry.src);
          return packData(id) || null;
        }
        return null;
      } catch (e) {
        return null;
      } finally {
        packLoading[id] = null;
      }
    })();
    return packLoading[id];
  }

  function setFullscreenClass(on) {
    document.body.classList.toggle('ex-cbt-fs', !!on);
    document.body.classList.toggle('immersive', !!on);
    if (!on && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }

  /* ---------- HTML5 Audio Engine (Full Track + Segment Clips) ---------- */
  const aud = new Audio();
  let audSrc = '', audSpeed = 1, segEnd = null, segId = null;

  const fmtSec = s => {
    if (!isFinite(s) || s < 0) return '0:00';
    const m = Math.floor(s / 60), r = Math.floor(s % 60);
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  };

  function syncAudioUI() {
    const root = $('#bkBody');
    if (!root) return;
    const bar = root.querySelector('.ex-master-aud');
    if (bar && bar.dataset.exAudSrc === audSrc) {
      const playBtn = bar.querySelector('[data-exa-play]');
      if (playBtn) playBtn.innerHTML = svg(aud.paused ? 'play' : 'pause', 'sm');
      const seek = bar.querySelector('[data-exa-seek]');
      const tm = bar.querySelector('[data-exa-time]');
      const hasDur = isFinite(aud.duration) && aud.duration > 0;
      const pct = hasDur ? Math.max(0, Math.min(100, (aud.currentTime / aud.duration) * 100)) : 0;
      if (seek) {
        seek.value = String(Math.round(pct * 10));
        seek.style.setProperty('--fill', `${pct.toFixed(2)}%`);
      }
      if (tm) tm.textContent = `${fmtSec(aud.currentTime)} / ${hasDur ? fmtSec(aud.duration) : '--:--'}`;
    }
    const live = root.querySelector('.ex-live-aud');
    if (live && live.dataset.exAudSrc === audSrc) {
      const hasDur = isFinite(aud.duration) && aud.duration > 0;
      const pct = hasDur ? Math.max(0, Math.min(100, (aud.currentTime / aud.duration) * 100)) : 0;
      const fill = live.querySelector('[data-ex-live-fill]');
      const tm = live.querySelector('[data-ex-live-time]');
      if (fill) fill.style.width = `${pct.toFixed(2)}%`;
      if (tm) tm.textContent = `${fmtSec(aud.currentTime)} / ${hasDur ? fmtSec(aud.duration) : '--:--'}`;
    }
    $$('[data-ex-clip]', root).forEach(btn => {
      const active = !aud.paused && segId && btn.dataset.exClipId === segId;
      btn.classList.toggle('playing', !!active);
      const icEl = btn.querySelector('.ex-clip-ic');
      if (icEl) icEl.innerHTML = svg(active ? 'pause' : 'play', 'sm');
    });
  }

  function stopAudio() {
    aud.pause();
    segEnd = null;
    segId = null;
    syncAudioUI();
  }

  function playAudio(src, startSec, endSec, clipId) {
    if (!src) return;
    if (clipId && segId === clipId && !aud.paused) {
      stopAudio();
      return;
    }
    segEnd = isFinite(endSec) ? endSec : null;
    segId = clipId || null;
    const seekAndPlay = () => {
      if (isFinite(startSec)) {
        try { aud.currentTime = Math.max(0, startSec); } catch (e) {}
      }
      aud.playbackRate = audSpeed;
      aud.play().catch(() => {});
      syncAudioUI();
    };
    if (audSrc !== src) {
      audSrc = src;
      aud.src = src;
      aud.load();
      if (aud.readyState >= 1) {
        seekAndPlay();
      } else {
        const onMeta = () => { aud.removeEventListener('loadedmetadata', onMeta); seekAndPlay(); };
        aud.addEventListener('loadedmetadata', onMeta);
      }
    } else {
      seekAndPlay();
    }
  }

  aud.addEventListener('timeupdate', () => {
    if (segEnd !== null && aud.currentTime >= segEnd) {
      aud.pause();
      segEnd = null;
      segId = null;
    }
    syncStrictListeningUnit();
    syncAudioUI();
  });
  aud.addEventListener('loadedmetadata', syncAudioUI);
  aud.addEventListener('ended', () => {
    segEnd = null; segId = null;
    if (curPaper && isStrictRunning(pStore(curPaper)) && strictSec === 'L') {
      strictAudEnded = true;
      playBeep(660, 0.25);
      if (isPaperFmt()) {
        strictPaperTransfer = true;
        startStrictTimer(5);
        toast('听力录音已结束，现在进入 5 分钟答题卡涂卡时间', { icon: 'clock', ms: 5000 });
      } else {
        toast('听力录音已播放完毕，可点击“进入阅读”继续考试', { icon: 'clock', ms: 4500 });
      }
      draw({ keepAudio: true, keepScroll: true });
      return;
    }
    syncAudioUI();
  });
  aud.addEventListener('error', () => {
    if (Book.id === ID) {
      const zh = curPaper && isStrictMode(pStore(curPaper));
      toast(zh ? '未找到本套试卷的听力音频文件' : 'ไม่พบไฟล์เสียงสำหรับข้อสอบชุดนี้', { icon: 'info' });
    }
    segEnd = null; segId = null; syncAudioUI();
  });

  /* ---------- Countdown Timer Engine ---------- */
  let timerSec = 75 * 60;
  let timerMax = 75 * 60;
  let timerRunning = false;
  let timerInt = null;

  function stopTimer() {
    timerRunning = false;
    if (timerInt) { clearInterval(timerInt); timerInt = null; }
    syncTimerUI();
  }
  function setTimerMin(min) {
    stopTimer();
    timerMax = min * 60;
    timerSec = timerMax;
    syncTimerUI();
  }
  function startStrictTimer(min) {
    setTimerMin(min);
    timerRunning = true;
    timerInt = setInterval(() => {
      if (timerSec > 0) {
        timerSec--;
        syncTimerUI();
        if (timerSec === 0) {
          stopTimer();
          playBeep(660, 0.35);
          advanceStrictSection(true);
        }
      }
    }, 1000);
    syncTimerUI();
  }
  function toggleTimer() {
    if (curPaper && isStrictRunning(pStore(curPaper))) return; // non-pausable in Strict CBT mode!
    if (timerRunning) {
      stopTimer();
    } else {
      if (timerSec <= 0) timerSec = timerMax;
      timerRunning = true;
      timerInt = setInterval(() => {
        if (timerSec > 0) {
          timerSec--;
          syncTimerUI();
          if (timerSec === 0) {
            stopTimer();
            playBeep(660, 0.35);
            toast('หมดเวลาซ้อมสอบแล้ว กดส่งข้อสอบเพื่อดูคะแนนและเฉลยได้เลย', { icon: 'clock', ms: 5000 });
          }
        }
      }, 1000);
      syncTimerUI();
    }
  }

  function submitExam(pack, ps, fromStrictAuto) {
    if (!pack || !ps) return;
    const wasStrict = ps.mode === 'strict';
    stopTimer(); stopAudio();
    strictPhase = 'briefing';
    strictSec = 'L';
    strictAudEnded = false;
    strictAudBlocked = false;
    strictPaperTransfer = false;
    pack.written.questions.forEach(q => {
      const a = ps.ans[q.n];
      if (!isWritingQ(q)) {
        if (a && a !== q.ans) ps.wrong[q.n] = true;
      } else if (q.type === 'arrange' && String(a || '').trim() && !isArrangeRight(q, a)) {
        ps.wrong[q.n] = true;
      }
    });
    const stats = calcStats(pack, ps);
    ps.submitted = true;
    ps.mode = 'review';
    curSec = 'ALL';
    curTab = 'written';
    eStore().py = true;
    eStore().th = true;
    showSummary = true;
    const attempt = {
      at: Date.now(),
      mode: wasStrict ? 'strict' : 'exam',
      fmt: eStore().fmt || 'cbt',
      correct: stats.correct,
      total: stats.totalObj,
      pct: stats.pct,
      lScore: stats.lScore,
      rScore: stats.rScore,
      est200: stats.est200,
      wDone: stats.wDone,
      wTotal: stats.writeTotal
    };
    ps.history.push(attempt);
    if (ps.history.length > 20) ps.history = ps.history.slice(-20);
    if (!ps.best || stats.correct >= ps.best.correct) {
      ps.best = { correct: stats.correct, total: stats.totalObj, pct: stats.pct, est200: stats.est200, at: attempt.at };
    }
    saveState();
    sfx(stats.pct >= 60 ? 'complete' : 'pop');
    draw();
    toast(fromStrictAuto
      ? `หมดเวลาพาร์ทเขียน ระบบส่งข้อสอบอัตโนมัติแล้ว ได้ ${stats.correct}/${stats.totalObj} (${stats.pct}% · ปรนัย ${stats.est200}/200)`
      : `ตรวจเรียบร้อย ได้ ${stats.correct}/${stats.totalObj} (${stats.pct}% · ปรนัย ${stats.est200}/200) เปิดเฉลยละเอียด 4 มิติแล้ว`, { icon: 'check', ms: 4500 });
  }

  function advanceStrictSection(autoFromTimer) {
    if (!curPaper) return;
    const pack = packData(curPaper);
    const ps = pStore(curPaper);
    if (!pack || !ps || !isStrictRunning(ps)) return;

    const sp = examSpec(pack);
    if (strictSec === 'L') {
      stopAudio();
      strictSec = 'R';
      strictIntroMode = false;
      strictPaperTransfer = false;
      curSec = 'R';
      curQ = sp.secR.start;
      playBeep(780, 0.2);
      startStrictTimer(sp.secR.min);
      draw();
      toast(autoFromTimer
        ? `听力时间已到，系统已自动进入${sp.secR.title}部分（${sp.secR.min}分钟）`
        : `已进入${sp.secR.title}部分（${sp.secR.min}分钟），听力部分已锁定`, { icon: 'clock', ms: 3600 });
    } else if (strictSec === 'R') {
      strictSec = 'W';
      curSec = 'W';
      curQ = sp.secW.start;
      playBeep(780, 0.2);
      startStrictTimer(sp.secW.min);
      draw();
      toast(autoFromTimer
        ? `阅读时间已到，系统已自动进入${sp.secW.title}部分（${sp.secW.min}分钟）`
        : `已进入${sp.secW.title}部分（${sp.secW.min}分钟），阅读部分已锁定`, { icon: 'clock', ms: 3600 });
    } else {
      submitExam(pack, ps, autoFromTimer);
    }
  }

  function startStrictListeningAudio(pack) {
    const src = pack && pack.meta && pack.meta.audioWritten;
    if (!src) return;
    strictAudEnded = false;
    strictAudBlocked = false;
    strictPaperTransfer = false;
    segEnd = null; segId = null;
    aud.volume = strictVol;
    aud.playbackRate = 1;
    const kick = () => {
      aud.playbackRate = 1;
      try { aud.currentTime = 0; } catch (e) {}
      const pr = aud.play();
      if (pr && typeof pr.catch === 'function') {
        pr.catch(() => {
          strictAudBlocked = true;
          draw({ keepAudio: true, keepScroll: true });
        });
      }
      syncAudioUI();
    };
    if (audSrc !== src) {
      audSrc = src;
      aud.src = src;
      aud.load();
    }
    kick();
  }
  function syncTimerUI() {
    const el = $('#exTimerPill');
    if (!el) return;
    el.classList.toggle('running', timerRunning);
    el.classList.toggle('low', timerSec > 0 && timerSec <= 180);
    const tx = $('#exTimerTxt');
    if (tx) tx.textContent = fmtSec(timerSec);
    const btn = el.querySelector('[data-ex-timer-tog]');
    if (btn) btn.innerHTML = svg(timerRunning ? 'pause' : 'play', 'sm');
  }

  /* ---------- Web Audio Beep + Speaking Voice Recorder ---------- */
  function playBeep(freq = 880, dur = 0.22) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + dur);
      setTimeout(() => ctx.close().catch(() => {}), Math.round(dur * 1000) + 120);
    } catch (e) {}
  }

  const spkBlobs = {};
  let spkActive = null;

  function stopSpeakingSession(keepUI) {
    if (!spkActive) return;
    const s = spkActive;
    spkActive = null;
    if (s.intId) clearInterval(s.intId);
    if (s.mr && s.mr.state !== 'inactive') {
      try { s.mr.stop(); } catch (e) {}
    }
    if (s.stream) {
      try { s.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
    }
    if (!keepUI) syncSpeakingUI(s.n);
  }

  function startSpeakingPrep(task) {
    stopAudio();
    stopSpeakingSession(false);
    let sec = task.prepSec || 180;
    spkActive = { n: task.n, phase: 'prep', sec, intId: null, mr: null, stream: null, chunks: [] };
    syncSpeakingUI(task.n);
    spkActive.intId = setInterval(() => {
      if (!spkActive || spkActive.n !== task.n) return;
      spkActive.sec--;
      syncSpeakingUI(task.n);
      if (spkActive.sec <= 0) {
        stopSpeakingSession(false);
        playBeep(880, 0.25);
        toast(`หมดเวลาเตรียมตัวข้อ ${task.n} เริ่มอัดเสียงตอบได้เลย`, { icon: 'clock', ms: 3500 });
      }
    }, 1000);
  }

  async function startSpeakingRec(task) {
    stopAudio();
    stopSpeakingSession(false);
    playBeep(880, 0.22);
    let sec = task.ansSec || 40;
    const sess = { n: task.n, phase: 'rec', sec, intId: null, mr: null, stream: null, chunks: [], micOk: false };
    spkActive = sess;

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (spkActive !== sess) { stream.getTracks().forEach(t => t.stop()); return; }
        sess.stream = stream;
        const mr = new MediaRecorder(stream);
        sess.mr = mr;
        sess.micOk = true;
        mr.ondataavailable = ev => { if (ev.data && ev.data.size > 0) sess.chunks.push(ev.data); };
        mr.onstop = () => {
          if (sess.chunks.length) {
            if (spkBlobs[task.n]) URL.revokeObjectURL(spkBlobs[task.n]);
            const blob = new Blob(sess.chunks, { type: mr.mimeType || 'audio/webm' });
            spkBlobs[task.n] = URL.createObjectURL(blob);
          }
          syncSpeakingUI(task.n);
        };
        mr.start();
      } catch (err) {
        toast('เปิดไมโครโฟนไม่ได้ ระบบจะจับเวลาถอยหลังให้คุณฝึกพูดเปล่าแทน', { icon: 'info', ms: 3500 });
      }
    } else {
      toast('เบราว์เซอร์นี้ไม่รองรับการอัดเสียง กำลังจับเวลาฝึกพูดให้แทน', { icon: 'info', ms: 3500 });
    }

    syncSpeakingUI(task.n);
    sess.intId = setInterval(() => {
      if (spkActive !== sess) return;
      sess.sec--;
      syncSpeakingUI(task.n);
      if (spkActive.sec <= 0) {
        playBeep(520, 0.3);
        stopSpeakingSession(false);
        toast(`หมดเวลาตอบข้อ ${task.n} แล้ว เปิดฟังเสียงตัวเองเทียบกับสคริปต์ได้เลย`, { icon: 'check', ms: 4000 });
      }
    }, 1000);
  }

  function syncSpeakingUI(taskN) {
    const box = $(`#exSpkRec_${taskN}`);
    if (!box) return;
    const active = spkActive && spkActive.n === taskN ? spkActive : null;
    box.classList.toggle('recording', !!(active && active.phase === 'rec'));
    const stEl = box.querySelector('[data-spk-status]');
    const tmEl = box.querySelector('[data-spk-time]');
    const stopBtn = box.querySelector('[data-spk-stop]');
    const playWrap = $(`#exSpkPlay_${taskN}`);
    if (active) {
      if (stEl) stEl.innerHTML = active.phase === 'rec'
        ? `<span class="ex-rec-dot"></span> ${active.micOk ? 'กำลังบันทึกเสียงตอบ...' : 'กำลังจับเวลาพูด...'}`
        : `${svg('clock', 'sm')} กำลังจับเวลาเตรียมตัว...`;
      if (tmEl) tmEl.textContent = fmtSec(active.sec);
      if (stopBtn) stopBtn.hidden = false;
    } else {
      if (stEl) stEl.textContent = spkBlobs[taskN]
        ? 'บันทึกเสียงเรียบร้อย กดฟังด้านล่างเพื่อเทียบกับสคริปต์'
        : 'พร้อมฝึกพูด กดปุ่มเริ่มเพื่อฟังเสียงสัญญาณและจับเวลา';
      if (tmEl) tmEl.textContent = box.dataset.defTime || '0:40';
      if (stopBtn) stopBtn.hidden = true;
    }
    if (playWrap) {
      playWrap.innerHTML = spkBlobs[taskN]
        ? `<audio class="ex-rec-audio" controls src="${spkBlobs[taskN]}"></audio>`
        : '';
    }
  }

  /* ---------- Word Tokenizer → 5-Language Dict.detail Sheet ---------- */
  let _baseDict = null, _baseHasFive = false;
  function getBaseDict() {
    const hasFive = typeof FIVE !== 'undefined' && FIVE.D && Array.isArray(FIVE.D.words) && FIVE.D.words.length > 0;
    if (_baseDict && _baseHasFive === hasFive) return _baseDict;
    const map = new Map();
    if (typeof WORDS !== 'undefined') {
      WORDS.forEach(w => { if (w && w.zh && !map.has(w.zh)) map.set(w.zh, { app: w.id, lvl: w.lvl }); });
    }
    if (hasFive) {
      FIVE.D.words.forEach(f => {
        if (f && f.zh && f.app) map.set(f.zh, { app: f.app, lvl: f.lvl, f5: true });
      });
    }
    _baseDict = map;
    _baseHasFive = hasFive;
    return map;
  }
  const getWord = id => (id && typeof BY_ID !== 'undefined' && BY_ID ? (typeof BY_ID.get === 'function' ? BY_ID.get(id) : BY_ID[id]) : null);

  function tokenize(text) {
    const dict = getBaseDict();
    const chars = Array.from(String(text || ''));
    let out = '', i = 0;
    while (i < chars.length) {
      const ch = chars[i];
      if (!/[\u4e00-\u9fff]/.test(ch)) { out += esc(ch); i++; continue; }
      let hit = null, hitLen = 1;
      for (let len = Math.min(4, chars.length - i); len >= 1; len--) {
        const sub = chars.slice(i, i + len).join('');
        const m = dict.get(sub);
        if (m) { hit = { zh: sub, app: m.app }; hitLen = len; break; }
      }
      if (hit) {
        out += `<span class="ex-tok" data-exw="${esc(hit.zh)}" data-exapp="${esc(hit.app)}" role="button" tabindex="0">${esc(hit.zh)}</span>`;
        i += hitLen;
      } else {
        out += esc(ch);
        i++;
      }
    }
    return out;
  }

  function tokenizeWithCue(text, cue) {
    if (!cue || !text || !text.includes(cue)) return tokenize(text);
    const idx = text.indexOf(cue);
    return tokenize(text.slice(0, idx)) + `<mark class="ex-cue-mark">${tokenize(cue)}</mark>` + tokenize(text.slice(idx + cue.length));
  }

  function openWordSheet(zh, appId) {
    let targetId = appId;
    if (!targetId) {
      const hit = getBaseDict().get(zh);
      if (hit && hit.app) targetId = hit.app;
    }
    if (targetId && getWord(targetId) && typeof Dict !== 'undefined' && Dict.detail) {
      sfx('tap');
      Dict.detail(targetId);
      return;
    }
    if (typeof TTS !== 'undefined' && TTS.speak) {
      sfx('tap');
      TTS.speak(zh);
      toast(`${zh} · กำลังอ่านออกเสียง (ยังไม่มีในคลัง 5 ภาษา)`, { icon: 'vol', ms: 1800 });
    }
  }

  function countZhChars(str) {
    const m = String(str || '').match(/[\u4e00-\u9fff]/g);
    return m ? m.length : 0;
  }

  /* ---------- Scoring & Flashcard Helpers ---------- */
  function calcStats(pack, ps) {
    const sp = examSpec(pack);
    const qs = pack.written.questions;
    const objQs = qs.filter(q => !isWritingQ(q));
    const wQs = qs.filter(q => isWritingQ(q));
    let answered = 0, correct = 0;
    const bySec = { L: { ok: 0, tot: 0 }, R1: { ok: 0, tot: 0 }, R2: { ok: 0, tot: 0 }, R3: { ok: 0, tot: 0 } };
    objQs.forEach(q => {
      const key = q.part.startsWith('L') ? 'L' : (bySec[q.part] ? q.part : 'R2');
      bySec[key].tot++;
      const a = ps.ans[q.n];
      if (a) {
        answered++;
        if (a === q.ans) { correct++; bySec[key].ok++; }
      }
    });
    const wDone = wQs.filter(q => String(ps.ans[q.n] || '').trim().length > 0 || (ps.paperDone && ps.paperDone[q.n])).length;
    const arrQs = wQs.filter(q => q.type === 'arrange');
    const arrOk = arrQs.filter(q => isArrangeRight(q, ps.ans[q.n])).length;
    const wrongList = qs.filter(q => ps.wrong[q.n]).map(q => q.n);
    const lScore = bySec.L.tot ? Math.round((bySec.L.ok / bySec.L.tot) * 100) : 0;
    const rOk = bySec.R1.ok + bySec.R2.ok + bySec.R3.ok;
    const rTot = bySec.R1.tot + bySec.R2.tot + bySec.R3.tot;
    const rScore = rTot ? Math.round((rOk / rTot) * 100) : 0;
    const est200 = lScore + rScore;
    return {
      answered, totalObj: objQs.length, correct,
      pct: objQs.length ? Math.round((correct / objQs.length) * 100) : 0,
      lScore, rScore, est200,
      bySec, wDone, writeTotal: wQs.length || sp.writeTotal,
      arrOk, arrTot: arrQs.length,
      wrongCount: wrongList.length, wrongList
    };
  }

  function collectWordsFromQuestions(qs) {
    const dict = getBaseDict();
    const seen = new Set();
    const out = [];
    qs.forEach(q => {
      const kws = (q.exp && q.exp.keyWords) || q.keyWords || [];
      kws.forEach(zh => {
        const hit = dict.get(zh);
        const w = hit && getWord(hit.app);
        if (w && !seen.has(w.id)) { seen.add(w.id); out.push(w); }
      });
    });
    return out;
  }

  /* ---------- Render: Overview Shelf — 2-Tier Exam Hub (#/book/exam) ---------- */
  function renderOverview() {
    const catalog = getCatalog();
    const readyList = catalog.filter(c => c.ready);
    const firstReady = readyList[0] || null;
    const totalImpBytes = importedPacks.reduce((s, p) => s + (p.totalBytes || 0), 0);
    const fmtB = b => (typeof LimuPack !== 'undefined' ? LimuPack.fmtBytes(b) : '');
    const fmt = eStore().fmt || 'cbt';
    const isPaper = fmt === 'paper';

    const p1 = pStore(firstReady ? firstReady.id : 'hsk4_official');
    const best = p1.best;
    const histN = (p1.history || []).length;
    const wrongN = Object.values(p1.wrong || {}).filter(Boolean).length;

    // Count helper per system (respecting ready-only toggle)
    const pool = ovReadyOnly ? catalog.filter(c => c.ready) : catalog;
    const sysDefs = [
      { id: 'all', lbl: 'ทุกระบบ' },
      { id: '3.0', lbl: 'HSK 3.0 · ปัจจุบัน' },
      { id: '2.0', lbl: 'HSK 2.0' },
      { id: '1.0', lbl: 'HSK 1.0 · รุ่นเก่า' },
      { id: 'hskk', lbl: 'HSKK สอบพูด' }
    ];
    const sysCnt = id => id === 'all' ? pool.length : pool.filter(c => c.system === id).length;

    const sysPool = ovSys === 'all' ? pool : pool.filter(c => c.system === ovSys);
    const tierDefs = ovSys === '1.0'
      ? [
          { id: 'all', lbl: 'ทุกระดับ' },
          { id: '1-3', lbl: '基础 (1–3)' },
          { id: '4-6', lbl: '初中等 (4–6)' },
          { id: '7-9', lbl: '高等 (7–9)' }
        ]
      : ovSys === 'hskk'
        ? [
            { id: 'all', lbl: 'ทุกระดับ' },
            { id: '1-3', lbl: '初级 (ต้น)' },
            { id: '4-6', lbl: '中级 (กลาง)' },
            { id: '7-9', lbl: '高级 (สูง)' }
          ]
        : [
            { id: 'all', lbl: 'ทุกระดับ' },
            { id: '1-3', lbl: 'ขั้นต้น (1–3)' },
            { id: '4-6', lbl: 'ขั้นกลาง (4–6)' },
            { id: '7-9', lbl: 'ขั้นสูง (7–9)' }
          ];
    const tierCnt = id => id === 'all' ? sysPool.length : sysPool.filter(c => c.tier === id).length;

    // Context-aware sub-level chips (1 2 3 | 4 5 6 | 7-9)
    let subLvs = [];
    if (ovSys !== '1.0' && ovSys !== 'hskk') {
      if (ovTier === '1-3') subLvs = ['1', '2', '3'];
      else if (ovTier === '4-6') subLvs = ['4', '5', '6'];
      else if (ovTier === '7-9') subLvs = ['7-9'];
      else subLvs = ['1', '2', '3', '4', '5', '6', '7-9'];
    }

    const filtered = sysPool.filter(c => {
      if (ovTier !== 'all' && c.tier !== ovTier) return false;
      if (ovLv !== 'all' && c.lv !== ovLv) return false;
      return true;
    });

    const sysLabelMap = { '3.0': 'HSK 3.0', '2.0': 'HSK 2.0', '1.0': 'HSK 1.0', hskk: 'HSKK' };
    const cards = filtered.map(c => {
      const ps = c.ready ? pStore(c.id) : null;
      const totObj = c.totalObj || (c.system === '2.0' ? 85 : 64);
      const ansN = ps ? Object.keys(ps.ans).filter(k => +k >= 1 && +k <= totObj && ps.ans[k]).length : 0;
      const showSpkBtn = c.hasSpeaking != null ? c.hasSpeaking : (c.system === '3.0');
      const cHistN = ps && Array.isArray(ps.history) ? ps.history.length : 0;
      const cBest = ps && ps.best ? ps.best : null;
      const bestTag = cBest
        ? `<span class="ex-tag ok">${svg('award', 'sm')} สูงสุด ${cBest.correct}/${cBest.total} (${cBest.pct}%)${cBest.est200 != null ? ` · ปรนัย ${cBest.est200}/200` : ''}${cHistN ? ` · ${cHistN} รอบ` : ''}</span>`
        : '';
      let srcTag = '';
      if (c.source === 'idb') {
        srcTag = `<span class="ex-tag ok">${svg('shield', 'sm')} ออฟไลน์ในเครื่อง · ${esc(fmtB(c.bytes))}</span>`;
      } else if (c.source === 'local') {
        srcTag = `<span class="ex-tag accent">${svg('check', 'sm')} โหลดอัตโนมัติในเครื่อง (Local)</span>`;
      } else if (c.source === 'need-pack') {
        srcTag = `<span class="ex-tag">${svg('pkg', 'sm')} นำเข้าไฟล์ ${esc(c.id)}.limupack เพื่อเปิดใช้</span>`;
      }

      const fmtTag = isPaper ? 'กระดาษ' : 'คอมฯ';
      return `<article class="ex-ov-card ${c.ready ? 'ready' : 'soon'}">
        <div class="ex-ov-head">
          <span class="ex-ov-no">${esc(c.no)}</span>
          <div style="min-width:0;flex:1">
            <span class="ex-tag" style="margin-bottom:5px">${esc(sysLabelMap[c.system] || c.system)} · ${esc(c.level)} · ${esc(c.badge)}</span>
            <span class="ex-ov-zh hz" lang="zh-Hans">${esc(c.zh)}</span>
            <span class="ex-ov-th">${esc(c.th)}</span>
          </div>
        </div>
        <p class="muted" style="font-size:13px;margin:0;line-height:1.55">${esc(c.meta)}</p>
        <div class="ex-ov-tags">${srcTag}${bestTag}${c.tags.map(t => `<span class="ex-tag">${esc(t)}</span>`).join('')}</div>
        <div class="ex-ov-acts">
          ${c.ready ? `
            <button type="button" class="ex-btn primary" data-ex-open="${esc(c.id)}:written:exam">${svg(isPaper ? 'paper' : 'monitor', 'sm')} ซ้อมสอบ (${fmtTag})${ansN ? ` · ${ansN}/${totObj}` : ''}</button>
            <button type="button" class="ex-btn danger" data-ex-open="${esc(c.id)}:written:strict">${svg('shield', 'sm')} สอบจริงเข้มข้น (${fmtTag})</button>
            <button type="button" class="ex-btn on" data-ex-open="${esc(c.id)}:written:review">${svg('bulb', 'sm')} ตรวจเฉลย & เรียน</button>
            ${showSpkBtn ? `<button type="button" class="ex-btn" data-ex-open="${esc(c.id)}:speaking:exam">${svg('mic', 'sm')} สอบพูด (5 ข้อ)</button>` : ''}
            <button type="button" class="ex-btn" data-ex-hist="${esc(c.id)}">${svg('clock', 'sm')} ประวัติสอบ${cHistN ? ` (${cHistN} รอบ)` : ''}</button>
            ${c.source === 'idb' ? `<button type="button" class="ex-btn sm ghost-bad" style="margin-left:auto" data-ex-del-pack="${esc(c.id)}" title="ลบแพ็กออกจากเครื่องนี้">${svg('trash', 'sm')} ลบแพ็ก</button>` : ''}
          ` : (c.source === 'need-pack'
            ? `<button type="button" class="ex-btn primary" data-ex-go-settings="1">${svg('upload', 'sm')} นำเข้าแพ็กในตั้งค่า</button>`
            : `<span class="ex-tag">${svg('lock', 'sm')} รอขยายแพ็กชุดนี้เข้าคลัง</span>`)}
        </div>
      </article>`;
    }).join('');

    const hubBar = `<section class="ex-hub-bar" aria-label="ตัวกรองระบบและระดับข้อสอบ">
      <div class="ex-hub-row">
        <div class="ex-hub-grp">
          <span class="ex-hub-lbl">ระบบข้อสอบ:</span>
          ${sysDefs.map(s => `<button type="button" class="ex-hub-tab${ovSys === s.id ? ' on' : ''}" data-ex-ov-sys="${s.id}">${esc(s.lbl)} <span class="ex-hub-cnt">${sysCnt(s.id)}</span></button>`).join('')}
        </div>
        <button type="button" class="ex-hub-tog${ovReadyOnly ? ' on' : ''}" data-ex-ov-ready="1" title="ซ่อนชุดที่ยังไม่ได้นำเข้าแพ็ก">
          <span class="ex-hub-dot"></span> เฉพาะชุดพร้อมสอบ (${readyList.length})
        </button>
      </div>
      <div class="ex-hub-row sub">
        <div class="ex-hub-grp">
          <span class="ex-hub-lbl">ช่วงระดับ:</span>
          ${tierDefs.map(t => `<button type="button" class="ex-hub-tab sm${ovTier === t.id ? ' on' : ''}" data-ex-ov-tier="${t.id}">${esc(t.lbl)} <span class="ex-hub-cnt">${tierCnt(t.id)}</span></button>`).join('')}
          ${subLvs.length ? `<span class="ex-hub-sep"></span><span class="ex-hub-lbl">ระดับย่อย:</span>
            <button type="button" class="ex-hub-tab sm${ovLv === 'all' ? ' on' : ''}" data-ex-ov-lv="all">ทั้งหมด</button>
            ${subLvs.map(lv => `<button type="button" class="ex-hub-tab sm lv${ovLv === lv ? ' on' : ''}" data-ex-ov-lv="${lv}">HSK ${lv}</button>`).join('')}
          ` : ''}
        </div>
      </div>
    </section>`;

    const gridHtml = filtered.length
      ? `<div class="ex-ov-grid">${cards}</div>`
      : `<section class="ex-hub-empty">
          ${svg('pkg', 'lg')}
          <b>ยังไม่มีชุดข้อสอบในหมวดที่เลือก</b>
          <p>โครงสร้างรองรับข้อสอบ HSK 1.0 · 2.0 · 3.0 (ระดับ 1–9) และ HSKK เรียบร้อยแล้ว — สามารถนำเข้าหรือส่งออกแพ็ก .limupack ได้ที่หน้าตั้งค่า หรือสลับดูชุดที่พร้อมสอบ</p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:4px">
            <button type="button" class="ex-btn primary" data-ex-go-settings="1">${svg('upload', 'sm')} ไปหน้าตั้งค่า (นำเข้า / ส่งออก)</button>
            <button type="button" class="ex-btn" data-ex-ov-reset="1">${svg('retry', 'sm')} แสดงชุดข้อสอบทั้งหมด</button>
          </div>
        </section>`;

    return `<div class="ex" id="exOverview">
      <section class="ex-ov-hero">
        <div class="ex-ov-top">
          <div>
            <span class="ex-ov-kicker">${svg('target', 'sm')} VOL. 17 · HSK 1.0 / 2.0 / 3.0 & HSKK Exam Simulator</span>
            <h2><span class="hz" lang="zh-Hans">真题模考</span> · ศูนย์ซ้อมสอบ HSK (คอมฯ & กระดาษ)</h2>
            <p>รองรับครบทั้ง <b>แบบคอมพิวเตอร์ (机考)</b> หน้าจอ CTI แบ่งซ้าย-ขวา และ <b>แบบกระดาษ (纸考)</b> เอกสารพิมพ์ 2 คอลัมน์เต็มหน้าพร้อมกระดาษคำตอบฝนวงกลม (答题卡) และเฉลย 4 มิติ</p>
          </div>
          <div class="ex-ov-hero-acts">
            ${firstReady
              ? `<button type="button" class="ex-tbtn submit" style="height:40px;padding:0 16px;font-size:13.5px" data-ex-open="${esc(firstReady.id)}:written:exam">${svg('play', 'sm')} เริ่มซ้อมชุดที่ 1 (${isPaper ? 'กระดาษ' : 'คอมฯ'})</button>`
              : `<button type="button" class="ex-tbtn submit" style="height:40px;padding:0 16px;font-size:13.5px" data-ex-go-settings="1">${svg('upload', 'sm')} นำเข้าแพ็กในตั้งค่า</button>`}
            ${firstReady ? `<button type="button" class="ex-tbtn" style="height:40px;padding:0 14px;font-size:13px" data-ex-hist="${esc(firstReady.id)}">${svg('clock', 'sm')} ประวัติการสอบ (${histN} รอบ)</button>` : ''}
            <button type="button" class="ex-tbtn" style="height:40px;padding:0 14px;font-size:13px" data-ex-go-settings="1" title="ไปหน้าตั้งค่าเพื่อนำเข้าหรือส่งออกแพ็ก .limupack">${svg('pkg', 'sm')} นำเข้า/ส่งออก (ตั้งค่า)</button>
          </div>
        </div>
        <div class="ex-fmt-bar">
          <div class="ex-fmt-info">
            <b>${svg(isPaper ? 'paper' : 'monitor', 'sm')} รูปแบบห้องสอบที่เลือกไว้: ${isPaper ? 'แบบกระดาษ (纸考 · 2 คอลัมน์ PDF)' : 'แบบคอมพิวเตอร์ (机考 · หน้าจอ CTI)'}</b>
            <small>${isPaper
              ? 'เอกสารข้อสอบพิมพ์ 2 คอลัมน์เต็มหน้า + กระดาษคำตอบฝนวงกลม (答题卡) ด้านข้าง · โหมดสอบจริงแถมเวลาฝน 5 นาทีหลังพาร์ตฟัง'
              : 'หน้าจอโปรแกรมสอบจริง CTI ทีละข้อ/แบ่งซ้าย-ขวา + แถบเลขข้อด้านล่าง · โหมดสอบจริงล็อกเวลา 22→30→25 นาที'}</small>
          </div>
          <div class="ex-fmt-seg" role="group" aria-label="เลือกรูปแบบห้องสอบ">
            <button type="button" class="${!isPaper ? 'on' : ''}" data-ex-fmt="cbt">${svg('monitor', 'sm')} คอมพิวเตอร์ (机考)</button>
            <button type="button" class="${isPaper ? 'on' : ''}" data-ex-fmt="paper">${svg('paper', 'sm')} กระดาษ (纸考)</button>
          </div>
        </div>
        <div class="ex-ov-stats">
          <span class="ex-ov-pill">${svg('check', 'sm')} พร้อมซ้อม ${readyList.length} ชุด</span>
          <span class="ex-ov-pill">${svg('pkg', 'sm')} แพ็กออฟไลน์ในเครื่อง: ${importedPacks.length} แพ็ก${totalImpBytes ? ` (${esc(fmtB(totalImpBytes))})` : ''}</span>
          <button type="button" class="ex-ov-pill clickable" data-ex-hist="${esc(firstReady ? firstReady.id : 'hsk4_official')}" title="คลิกเพื่อดูประวัติการสอบทั้งหมด">${svg('award', 'sm')} คะแนนสูงสุด: ${best ? `${best.correct}/${best.total} (${best.pct}%)${best.est200 != null ? ` · ปรนัย ${best.est200}/200` : ''}` : 'ยังไม่เคยส่ง'}${histN ? ` · ซ้อมแล้ว ${histN} รอบ` : ''}</button>
          <span class="ex-ov-pill">${svg('flag', 'sm')} 错题本 ค้างทบทวน: ${wrongN} ข้อ</span>
        </div>
      </section>
      ${hubBar}
      ${gridHtml}
    </div>`;
  }

  /* ---------- Render: 4-Part Deep Teacher Explanation (Zero Emojis!) ---------- */
  function renderExplanation(q, ps, group, opts = {}) {
    const exp = q.exp;
    if (!exp) return '';
    const isWriting = isWritingQ(q);

    let scriptHtml = '';
    if (!opts.skipScript && q.part.startsWith('L')) {
      const lines = [];
      if (!opts.skipGroupScript && group && group.script) group.script.forEach(l => lines.push(l));
      (q.script || []).forEach(l => lines.push(l));
      if (lines.length) {
        scriptHtml = `<div class="ex-exp-box ex-sc-tog">
          <div class="ex-exp-h">${svg('headphones', 'sm')} 1. สคริปต์เสียงทางการ (<span class="hz" lang="zh-Hans">听力原文</span>) และจุดหลักฐาน</div>
          <div class="ex-script-box">
            ${lines.map(l => `<div class="ex-line">
              <span class="ex-sp${l.sp === '问' ? ' q' : ''}">${esc(l.sp)}</span>
              <div style="min-width:0;flex:1">
                <div class="ex-line-zh hz" lang="zh-Hans">${tokenizeWithCue(l.zh, exp.cue)}</div>
                <div class="ex-py" style="font-size:12px;color:var(--ex-muted)">${esc(l.py)}</div>
                <div class="ex-th-tog" style="font-size:12.8px;color:var(--ex-text-2);margin-top:2px">${esc(l.th)}</div>
              </div>
            </div>`).join('')}
          </div>
        </div>`;
      }
    }

    const noteHtml = `<div class="ex-exp-box">
      <div class="ex-exp-h">${svg('book', 'sm')} ${q.part.startsWith('L') ? 'สรุปโจทย์และจุดสำคัญ' : '1. อธิบายโจทย์และบริบทบทความ'}</div>
      ${exp.cue ? `<div style="margin-bottom:5px;font-size:13px"><b>จุดหลักฐาน:</b> <mark class="ex-cue-mark hz" lang="zh-Hans">${tokenize(exp.cue)}</mark></div>` : ''}
      <div>${esc(exp.passageNote)}</div>
    </div>`;

    let rightHtml = '';
    if (!isWriting) {
      const ansLabel = q.type === 'tf' ? (q.ans === 'T' ? '对 (ถูก)' : '错 (ผิด)') : q.ans;
      const ansText = q.type === 'tf' ? '' : (q.options ? (q.options[q.ans] && q.options[q.ans].zh) : (group && group.bank && group.bank[q.ans] && group.bank[q.ans].zh) || '');
      rightHtml = `<div class="ex-exp-box right">
        <div class="ex-exp-h">${svg('check', 'sm')} 2. ทำไมต้องตอบ ${esc(ansLabel)}${ansText ? ` (${esc(ansText)})` : ''}</div>
        <div>${esc(exp.whyRight)}</div>
      </div>`;
    } else if (q.type === 'arrange') {
      const accList = Array.isArray(q.accepted) ? q.accepted : (q.ans ? [q.ans] : []);
      rightHtml = `<div class="ex-exp-box right">
        <div class="ex-exp-h">${svg('check', 'sm')} 2. ประโยคเฉลยทางการและโครงสร้างที่ถูกต้อง</div>
        <div style="margin-bottom:6px">${esc(exp.whyRight)}</div>
        ${accList.map((sent, idx) => `<div class="ex-model-card">
          <span class="ex-model-tag">${accList.length > 1 ? `รูปแบบที่ถูก #${idx + 1}` : 'เฉลยทางการ'}</span>
          <div class="ex-model-zh hz" lang="zh-Hans">${tokenize(sent)}</div>
          ${idx === 0 && q.ansPy ? `<div class="ex-py" style="font-size:12px;color:var(--ex-muted);margin-top:4px">${esc(q.ansPy)}</div>` : ''}
          ${idx === 0 && q.ansTh ? `<div class="ex-th-tog" style="font-size:12.8px;color:var(--ex-text-2);margin-top:5px;padding-top:5px;border-top:1px dashed var(--ex-bd)">${esc(q.ansTh)}</div>` : ''}
        </div>`).join('')}
      </div>`;
    } else {
      rightHtml = `<div class="ex-exp-box right">
        <div class="ex-exp-h">${svg('check', 'sm')} 2. แนวทางและตัวอย่างคำตอบที่ได้คะแนนดี (ระดับ HSK 1–4)</div>
        <div style="margin-bottom:6px">${esc(exp.whyRight)}</div>
        ${(exp.models || []).map(m => `<div class="ex-model-card">
          <span class="ex-model-tag">${esc(m.tag)}</span>
          <div class="ex-model-zh hz" lang="zh-Hans">${tokenize(m.zh)}</div>
          <div class="ex-py" style="font-size:12px;color:var(--ex-muted);margin-top:4px">${esc(m.py)}</div>
          <div class="ex-th-tog" style="font-size:12.8px;color:var(--ex-text-2);margin-top:5px;padding-top:5px;border-top:1px dashed var(--ex-bd)">${esc(m.th)}</div>
        </div>`).join('')}
      </div>`;
    }

    let wrongHtml = '';
    if (!isWriting && exp.whyWrong) {
      const items = Object.entries(exp.whyWrong).map(([k, txt]) => `<li><span class="ex-wrong-k">${esc(k)}</span><span>${esc(txt)}</span></li>`).join('');
      wrongHtml = `<div class="ex-exp-box wrong">
        <div class="ex-exp-h">${svg('cross', 'sm')} 3. ทำไมตัวเลือกอื่นถึงไม่ใช่</div>
        <ul class="ex-wrong-list">${items}</ul>
      </div>`;
    } else if (isWriting) {
      const chks = (exp.checklist || []).map((txt, ci) => {
        const k = `${q.n}:${ci}`;
        return `<label class="ex-chk-item"><input type="checkbox" data-ex-wchk="${esc(k)}" ${ps.wChk[k] ? 'checked' : ''}><span>${esc(txt)}</span></label>`;
      }).join('');
      wrongHtml = `<div class="ex-exp-box wrong">
        <div class="ex-exp-h">${svg('alert', 'sm')} 3. ข้อควรระวังและเช็กลิสต์ตรวจงานเขียนด้วยตัวเอง</div>
        ${exp.avoid ? `<div style="margin-bottom:7px">${esc(exp.avoid)}</div>` : ''}
        <div class="ex-chk-list">${chks}</div>
      </div>`;
    }

    const gLinks = (exp.grammar || []).map(g => `<a class="ex-gchip" href="#/book/grammar/${esc(g.id)}">${svg('grammar', 'sm')} ${esc(g.id)} · ${esc(g.label)} ${svg('next', 'sm')}</a>`).join('');
    const wChips = (exp.keyWords || []).map(zh => {
      const hit = getBaseDict().get(zh);
      return `<button type="button" class="ex-wchip hz" lang="zh-Hans" data-exw="${esc(zh)}" ${hit ? `data-exapp="${esc(hit.app)}"` : ''}>${esc(zh)}</button>`;
    }).join('');
    const tipHtml = `<div class="ex-exp-box tip">
      <div class="ex-exp-h">${svg('bulb', 'sm')} 4. เคล็ดลับห้องสอบ · ไวยากรณ์ และคำศัพท์สำคัญ (แตะคำจีนเพื่อเปิดดิก 5 ภาษา)</div>
      <div>${esc(exp.tip)}</div>
      ${gLinks ? `<div class="ex-link-row">${gLinks}</div>` : ''}
      ${wChips ? `<div class="ex-link-row"><span style="font-size:12px;font-weight:700;color:var(--ex-muted)">คำสำคัญ:</span>${wChips}</div>` : ''}
    </div>`;

    return `<div class="ex-exp">${scriptHtml}${noteHtml}${rightHtml}${wrongHtml}${tipHtml}</div>`;
  }

  /* ---------- Render: Score Summary Banner (HSK 300 Estimate + Attempt History) ---------- */
  function renderSummaryBanner(stats, ps) {
    const pass = stats.pct >= 60;
    const needW = Math.max(0, 180 - stats.est200);
    const estNote = needW === 0
      ? 'ผ่านเกณฑ์ 180/300 แล้วจากพาร์ตฟัง+อ่าน!'
      : `เกณฑ์ผ่าน 180/300 · ต้องการพาร์ตเขียนอีก ~${needW}/100`;

    const hist = (ps && Array.isArray(ps.history)) ? ps.history : [];
    let histHtml = '';
    if (hist.length) {
      const recent = hist.slice(-6);
      const baseIdx = hist.length - recent.length;
      const chips = recent.map((h, i) => {
        const roundNo = baseIdx + i + 1;
        const prev = i > 0 ? recent[i - 1] : (baseIdx > 0 ? hist[baseIdx - 1] : null);
        const diff = prev ? h.correct - prev.correct : 0;
        const deltaHtml = prev && diff !== 0
          ? `<span class="ex-hist-delta${diff < 0 ? ' down' : ''}">${diff > 0 ? '+' : ''}${diff}</span>`
          : '';
        const modeTag = h.mode === 'strict' ? `<span class="ex-hist-mode">สอบจริง</span>` : '';
        return `<span class="ex-hist-chip${i === recent.length - 1 ? ' latest' : ''}">รอบ ${roundNo}: <b>${h.correct}/${h.total}</b> (${h.pct}%)${deltaHtml}${modeTag}</span>`;
      }).join('');
      histHtml = `<div class="ex-hist-wrap">
        <span class="ex-hist-lbl">${svg('clock', 'sm')} ประวัติคะแนน (${hist.length} รอบ):</span>
        ${chips}
        <button type="button" class="ex-btn sm" style="margin-left:auto" data-ex-hist="${esc(curPaper || 'hsk4_official')}">${svg('clock', 'sm')} ดูประวัติทั้งหมด</button>
      </div>`;
    } else {
      histHtml = `<div class="ex-hist-wrap">
        <span class="ex-hist-lbl">${svg('clock', 'sm')} ประวัติคะแนน (0 รอบ): ยังไม่มีรายการในระบบใหม่ — กด “ส่งข้อสอบ” หลังทำเสร็จเพื่อบันทึกรอบแรก</span>
        <button type="button" class="ex-btn sm" style="margin-left:auto" data-ex-hist="${esc(curPaper || 'hsk4_official')}">${svg('clock', 'sm')} เปิดหน้าประวัติ</button>
      </div>`;
    }

      const sp = examSpec(curPaper ? packData(curPaper) : null);
      const r1Lbl = sp.isV2 ? 'เติมคำ R1 (46–55)' : 'เติมคำ R1 (33–42)';
      const r2Lbl = sp.isV2 ? 'เรียงประโยค R2 (56–65)' : 'อ่านจับใจความ R2 (43–57)';
      const r3Lbl = sp.isV2 ? 'อ่านจับใจความ R3 (66–85)' : '选句填空 R3 (58–64)';
      const wTxt = stats.arrTot
        ? `เรียงคำถูก ${stats.arrOk}/${stats.arrTot} · ทำแล้ว ${stats.wDone}/${stats.writeTotal}`
        : `เขียนแล้ว ${stats.wDone} / ${stats.writeTotal}`;
      return `<section class="ex-summary${pass ? '' : ' warn'}">
      <div class="ex-sum-top">
        <div>
          <span class="ex-pane-tag" style="margin-bottom:6px">${svg('award', 'sm')} ${pass ? 'ผ่านเกณฑ์ปรนัย 60% ขึ้นไป' : 'สรุปผลการซ้อมสอบ — เปิดเฉลยละเอียด 4 มิติครบทุกข้อแล้ว'}</span>
          <div class="ex-sum-score">${stats.correct} / ${stats.totalObj}<small>(${stats.pct}% · ตอบแล้ว ${stats.answered}/${stats.totalObj} ข้อ)</small></div>
          <div class="ex-est-row">
            <span class="ex-est-pill">เทียบเกณฑ์ HSK: ฟัง ${stats.lScore}/100 · อ่าน ${stats.rScore}/100 (ปรนัย ${stats.est200}/200)</span>
            <span class="ex-est-pill${needW <= 60 ? ' ok' : ''}">${estNote}</span>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${stats.wrongCount > 0 ? `<button type="button" class="ex-btn primary sm" data-ex-tab="wrong">${svg('flag', 'sm')} เปิด 错题本 (${stats.wrongCount} ข้อ)</button>` : ''}
          ${stats.wrongCount > 0 ? `<button type="button" class="ex-btn ok sm" data-ex-flash="wrong">${svg('cards', 'sm')} ฝึกแฟลชการ์ดข้อผิด</button>` : ''}
          <button type="button" class="ex-btn sm" data-ex-reset="1">${svg('retry', 'sm')} เริ่มทำใหม่</button>
          <button type="button" class="ex-btn sm" data-ex-hide-sum="1" aria-label="ปิดสรุปผล">${svg('close', 'sm')}</button>
        </div>
      </div>
      <div class="ex-sum-grid">
        <div class="ex-sum-box"><small>ฟัง (${sp.secL.range})</small><b>${stats.bySec.L.ok} / ${stats.bySec.L.tot} (${stats.lScore}/100)</b></div>
        <div class="ex-sum-box"><small>${r1Lbl}</small><b>${stats.bySec.R1.ok} / ${stats.bySec.R1.tot}</b></div>
        <div class="ex-sum-box"><small>${r2Lbl}</small><b>${stats.bySec.R2.ok} / ${stats.bySec.R2.tot}</b></div>
        <div class="ex-sum-box"><small>${r3Lbl}</small><b>${stats.bySec.R3.ok} / ${stats.bySec.R3.tot}</b></div>
        <div class="ex-sum-box"><small>เขียน (${sp.secW.range})</small><b>${wTxt}</b></div>
      </div>
      ${histHtml}
    </section>`;
  }

  /* ---------- Render: Authentic CTI HSK 3.0 Official Client (Strict Mode · 100% Chinese, CBT & Paper) ---------- */
  function renderStrictBriefing(cat, pack) {
    const isFs = !!document.fullscreenElement;
    const volPct = Math.round(strictVol * 100);
    const szCls = `fs-${eStore().sz || 'md'}`;
    const isPaper = isPaperFmt();
    const sp = examSpec(pack);
    const lMin = isPaper ? sp.secL.minPaper : sp.secL.min;
    return `<div class="ex ex-cbt ex-cti${isPaper ? ' ex-pdf' : ''} ${szCls} no-py no-th is-strict" id="exPaper" lang="zh-Hans">
      <header class="ex-cti-top">
        <div class="ex-cti-cand">
          <span class="ex-cti-avatar">${svg('user', 'lg')}</span>
          <div class="ex-cti-cand-info">
            <b>${esc(sp.levelZh)} · ${isPaper ? '汉语水平考试纸笔模拟' : '汉语水平考试机考系统'}</b>
            <small>考生：模拟考生 · 准考证号：${esc(pack.meta.code)}-20260001</small>
          </div>
        </div>
        <div class="ex-cti-right">
          ${renderFmtPill(true)}
          ${renderFsPill(true)}
          <span class="ex-top-code" style="background:rgba(198,40,40,.85)">${isPaper ? '真实纸考模式 · 全中文' : '真实机考模式 · 全中文'}</span>
          <button type="button" class="ex-tbtn ic-only" data-ex-fs="1" title="${isFs ? '退出全屏' : '全屏显示'}">${svg(isFs ? 'shrink' : 'expand', 'sm')}</button>
          <button type="button" class="ex-tbtn" data-ex-strict-exit="1" title="退出考试">${svg('exit', 'sm')} 退出</button>
        </div>
      </header>
      <div class="ex-strict-brief-wrap">
        <section class="ex-strict-brief">
          <div class="ex-sb-head">
            <span class="ex-sb-badge">${svg('shield', 'sm')} ${isPaper ? 'HSK 纸笔考试双栏试卷模拟 · 考前信息确认' : 'HSK 计算机考试客户端模拟 · 考前信息确认'}</span>
            <h2 class="hz" lang="zh-Hans">${esc(pack.meta.titleZh)}</h2>
            <div class="ex-sb-meta">考生姓名：模拟考生 · 试卷编号：${esc(pack.meta.code)} · 考试级别：${esc(sp.levelZh)} · 共 ${sp.totalW} 题</div>
          </div>
          <div class="ex-sb-flow">
            <div class="ex-sb-step"><span>第一部分</span><b>${esc(sp.secL.title)}</b><small>${isPaper ? `第 ${sp.secL.range} 题 · 约 ${lMin} 分钟（含 5 分钟涂卡）` : `第 ${sp.secL.range} 题 · 约 ${lMin} 分钟（自动播音切题）`}</small></div>
            <div class="ex-sb-step"><span>第二部分</span><b>${esc(sp.secR.title)}</b><small>${isPaper ? `第 ${sp.secR.range} 题 · ${sp.secR.min} 分钟（双栏纸卷 + 答题卡）` : `第 ${sp.secR.range} 题 · ${sp.secR.min} 分钟（左右分屏）`}</small></div>
            <div class="ex-sb-step"><span>第三部分</span><b>${esc(sp.secW.title)}</b><small>${isPaper ? `第 ${sp.secW.range} 题 · ${sp.secW.min} 分钟（纸笔/方格纸作答）` : `第 ${sp.secW.range} 题 · ${sp.secW.min} 分钟（逐题作答）`}</small></div>
          </div>
          <div class="ex-sb-rules">
            <b>${svg('alert', 'sm')} 考场须知</b>
            <ol>
              <li>${isPaper ? '本模式完全模拟汉考国际（CTI）纸笔考试双栏印刷试卷与右侧答题卡（OMR），全程纯中文，不提供拼音、翻译及词典查询。' : '本模式完全模拟汉考国际（CTI）机考界面，全程纯中文，不提供拼音、翻译及词典查询。'}</li>
              <li>${isPaper ? `听力录音连续播放且仅播一遍，不可暂停或回放；录音结束后自动进入 5 分钟答题卡涂卡时间，请及时填涂第 ${sp.secL.range} 题答案。` : '听力部分采用逐题自动播放模式：录音连续播放且仅播一遍，不可暂停、不可回放，题目随录音进度自动切换。'}</li>
              <li>${isPaper ? '阅读与写作部分可自由浏览当前大题双栏纸卷并在答题卡上填涂；三部分独立计时，进入下一部分后不可返回前一部分。' : '阅读与写作部分为单题/分屏作答，可通过底部答题卡或“上一题 / 下一题”切换；三部分独立计时，进入下一部分后不可返回前一部分。'}</li>
              <li>全部完成并点击“交卷”（或写作时间到）后，系统自动评分并开放完整四维解析与错题本。</li>
            </ol>
          </div>
          <div class="ex-sb-audio">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <button type="button" class="ex-btn primary sm" data-ex-test-tone="1">${svg('volume', 'sm')} 试听测试</button>
              <span style="font-size:12.5px;color:var(--ex-text-2);font-weight:600">
                ${strictToneTested ? `${svg('check', 'sm')} 耳机声音正常，可以开始考试` : '请佩戴耳机并点击试听，确认耳机声音清晰'}
              </span>
            </div>
            <label class="ex-sb-vol">
              ${svg('volume', 'sm')} 音量
              <input type="range" class="ex-master-seek" data-ex-vol="1" min="0" max="100" value="${volPct}" style="--fill:${volPct}%" aria-label="音量">
            </label>
          </div>
          <div class="ex-sb-acts">
            <button type="button" class="ex-btn" data-ex-strict-exit="1">返回目录</button>
            <button type="button" class="ex-btn danger" style="height:42px;padding:0 22px;font-size:14.5px" data-ex-strict-start="1">${svg('play', 'sm')} 确认信息并开始考试（进入听力）</button>
          </div>
        </section>
      </div>
      <footer class="ex-foot">
        <span style="font-size:12.5px;color:var(--ex-muted)">点击“开始考试”后，系统将立即开始听力计时并播放考前语音说明</span>
        <span style="font-size:12.5px;font-weight:700;color:var(--ex-text)">${esc(pack.meta.code)}</span>
      </footer>
    </div>`;
  }

  /* Render One Single CTI Screen Unit (Intro / Listening / Split Reading / Single Writing) */
  function renderCtiUnitStage(pack, ps, units, uIdx) {
    // 1. Official CTI Listening Intro Screen (0:00 ~ 1:11 while narrator reads instructions & example)
    if (strictSec === 'L' && strictIntroMode) {
      const sp = examSpec(pack);
      const firstStart = (units[0] && units[0].audioStart) || 74;
      const rem = isFinite(aud.currentTime) ? Math.max(0, Math.ceil((firstStart - 2.5) - aud.currentTime)) : Math.round(firstStart - 2.5);
      return `<div class="ex-cti-partbar">
        <b>${svg('headphones', 'sm')} 一、听力 · 考试说明与例题</b>
        <span id="exIntroCd">距离第 1 题开始约 ${rem} 秒</span>
      </div>
      <div class="ex-cti-center-wrap">
        <div class="ex-cti-paper">
          <div class="ex-cti-intro-box">
            <div style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:15px;color:var(--cti-blue)">
              <span class="ex-live-dot"></span>
              <span>正在播放听力考前语音说明，请保持专注</span>
            </div>
            <div style="font-size:13.5px;color:var(--cti-ink-2);line-height:1.65">
              一、听力共 ${sp.secL.end} 题，每题录音仅播放一遍。考前说明结束后，界面将自动跳转至第 1 题。
            </div>
          </div>
          ${(() => {
            const exL1 = pack.written && pack.written.examples && pack.written.examples.L1;
            if (exL1 && exL1.kind === 'tf' && Array.isArray(exL1.items)) {
              return `<div class="ex-cti-intro-ex hz" lang="zh-Hans">
                <div style="font-weight:700;color:var(--cti-blue);margin-bottom:6px;font-size:14px">第一部分（第 1–10 题：判断对错）· 例如：</div>
                ${exL1.items.map(it => `<div style="margin-bottom:10px">
                  <div>${esc((it.script && it.script[0] && it.script[0].zh) || '')}</div>
                  <div style="margin-top:4px;display:flex;align-items:center;justify-content:space-between;gap:12px;font-weight:700">
                    <span><span class="ex-pdf-star">${svg('star', 'sm')}</span>${esc(it.stem.zh)}</span>
                    <span style="color:var(--cti-blue-2)">（ ${it.ans === 'T' ? svg('tick', 'sm') : svg('xmark', 'sm')} ）</span>
                  </div>
                </div>`).join('')}
              </div>`;
            }
            return `<div class="ex-cti-intro-ex hz" lang="zh-Hans">
              <div style="font-weight:700;color:var(--cti-blue);margin-bottom:6px;font-size:14px">例如：</div>
              <div>男：请问，张经理在办公室吗？</div>
              <div>女：他刚出去开会了，您一会儿再来吧。</div>
              <div style="margin-top:6px;font-weight:600">问：张经理现在在哪儿？</div>
              <div style="margin-top:8px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;font-size:15px">
                <div>A. 在医院</div>
                <div>B. 在吃饭</div>
                <div style="color:var(--cti-blue-2);font-weight:700">C. 正在开会（正确答案）</div>
                <div>D. 在家里</div>
              </div>
            </div>`;
          })()}
          <div style="display:flex;justify-content:flex-end">
            <button type="button" class="ex-cti-btn blue" data-ex-cti-skip-intro="1">提前预览第 1 题选项 ${svg('next', 'sm')}</button>
          </div>
        </div>
      </div>`;
    }

    const u = units[uIdx] || units[0];
    if (!u) return '';
    const part = pack.written.parts.find(p => p.id === u.part) || { id: u.part, zh: '', range: '' };
    const partBar = `<div class="ex-cti-partbar">
      <b><span class="hz" lang="zh-Hans">${esc(part.zh)}</span>（第 ${esc(part.range)} 题）</b>
      <span>${esc(partNoteFor(pack, part.id))} · 第 ${uIdx + 1} / ${units.length} 页</span>
    </div>`;

    // Helper: CTI Radio Options (handles mcq, bank, cloze_sent, tf 对/错)
    const renderCtiOpts = (q, optMap, gridCls) => {
      if (q.type === 'tf') {
        const tfMap = optMap || { T: { zh: '对' }, F: { zh: '错' } };
        return `<div class="ex-cti-opts grid2">${Object.entries(tfMap).map(([k, o]) => {
          const sel = ps.ans[q.n] === k;
          return `<button type="button" class="ex-cti-opt${sel ? ' sel' : ''}" data-ex-pick="${q.n}:${k}">
            <span class="ex-cti-radio">${k === 'T' ? svg('check', 'sm') : svg('cross', 'sm')}</span>
            <span class="hz" lang="zh-Hans">${esc(o.zh)}</span>
          </button>`;
        }).join('')}</div>`;
      }
      return `<div class="ex-cti-opts${gridCls ? ' ' + gridCls : ''}">
        ${Object.entries(optMap).map(([k, o]) => {
          const sel = ps.ans[q.n] === k;
          return `<button type="button" class="ex-cti-opt${sel ? ' sel' : ''}${gridCls === 'bank6' ? ' compact' : ''}" data-ex-pick="${q.n}:${k}">
            <span class="ex-cti-radio">${k}</span>
            ${gridCls === 'bank6' ? '' : `<span class="hz" lang="zh-Hans">${esc(o.zh)}</span>`}
          </button>`;
        }).join('')}
      </div>`;
    };

    // 2. Listening (L1 single question or L2 1-3 question group)
    if (strictSec === 'L') {
      const isGrp = u.qs.length > 1;
      const bodyHtml = isGrp
        ? `<div class="ex-strict-banner">${svg('headphones', 'sm')} <span>第 ${u.startN}–${u.endN} 题共用同一段短文，请边听录音边作答</span></div>
          ${u.qs.map(q => {
            const fl = !!ps.wrong[q.n];
            return `<div class="ex-cti-subq${q.n === curQ ? ' active' : ''}" id="exQ_${q.n}">
              <div class="ex-cti-qhead" style="padding-bottom:7px">
                <span class="ex-cti-qnum">第 ${q.n} 题 <small data-ex-qstat="${q.n}" style="font-weight:600;color:var(--cti-muted)">${ps.ans[q.n] ? `（已选 ${ps.ans[q.n]}）` : '（未答）'}</small></span>
                <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? '已标记' : '标记'}</button>
              </div>
              ${renderCtiOpts(q, q.options, 'grid2')}
            </div>`;
          }).join('')}`
        : (() => {
            const q = u.qs[0];
            const fl = !!ps.wrong[q.n];
            const pickedLbl = ps.ans[q.n] ? (q.type === 'tf' ? (ps.ans[q.n] === 'T' ? '（已选 对）' : '（已选 错）') : `（已选 ${ps.ans[q.n]}）`) : '（未答）';
            return `<div class="ex-cti-qhead" id="exQ_${q.n}">
              <span class="ex-cti-qnum">第 ${q.n} 题 <small data-ex-qstat="${q.n}" style="font-weight:600;color:var(--cti-muted);font-size:13.5px">${pickedLbl}</small></span>
              <span class="ex-cti-aud-cue">${svg('headphones', 'sm')} ${strictAudEnded ? '录音已播完' : '请听录音并作答'}</span>
              <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? '已标记' : '标记'}</button>
            </div>
            ${q.stem && q.stem.zh ? `<div class="ex-cti-stem hz" lang="zh-Hans">${esc(q.stem.zh)}</div>` : ''}
            ${renderCtiOpts(q, q.options, '')}`;
          })();
      return `${partBar}<div class="ex-cti-center-wrap"><div class="ex-cti-paper">${bodyHtml}</div></div>`;
    }

    // 3. Reading Split-Screen Group (R1 Word Bank / R2 Multi-Q Passage / R3 Cloze Sentence)
    if (strictSec === 'R' && u.group) {
      const g = u.group;
      let leftPane = '';
      if (g.kind === 'bank') {
        const exHtml = g.example ? `<div class="ex-pdf-ex" style="margin-top:10px;margin-bottom:0"><span class="ex-pdf-ex-lbl">例如：</span><span class="hz" lang="zh-Hans">${esc(g.example.zh).replace(/\n/g, '<br>')}</span></div>` : '';
        leftPane = `<div class="ex-cti-pane" style="padding:13px 16px">
          <div class="ex-cti-pane-h"><span>选词区（A–F）</span><span>第 ${esc(g.range)} 题</span></div>
          <div class="ex-cti-bank-list">
            ${Object.entries(g.bank).map(([k, o]) => `<div class="ex-cti-bank-tile">
              <span class="ex-bank-k">${k}</span>
              <span class="ex-bank-zh hz" lang="zh-Hans">${esc(o.zh)}</span>
            </div>`).join('')}
          </div>
          ${exHtml}
        </div>`;
      } else if (g.kind === 'passage') {
        leftPane = `<div class="ex-cti-pane">
          <div class="ex-cti-pane-h"><span>阅读短文 · 第 ${esc(g.range)} 题</span><span>请根据短文回答右侧问题</span></div>
          <div class="ex-cti-passage hz" lang="zh-Hans">${esc(g.passage.zh)}</div>
        </div>`;
      } else if (g.kind === 'cloze_sent') {
        let pTxt = esc(g.passage.zh);
        u.qs.forEach(q => {
          const picked = ps.ans[q.n];
          const label = picked && g.bank[picked] ? `${picked}. ${g.bank[picked].zh}` : `（${q.n}）`;
          const actCls = q.n === curQ ? ' active' : '';
          pTxt = pTxt.replace(`（${q.n}）`, `<span class="ex-slot${actCls}" data-ex-goto="${q.n}">${esc(label)}</span>`);
        });
        leftPane = `<div class="ex-cti-pane">
          <div class="ex-cti-pane-h"><span>选句填空 · 第 ${esc(g.range)} 题</span><span>右侧作答后自动填入空白处</span></div>
          <div class="ex-cti-passage hz" lang="zh-Hans">${pTxt}</div>
        </div>`;
      }

      const rightPane = `<div class="ex-cti-pane">
        <div class="ex-cti-pane-h"><span>试题区 · 第 ${esc(g.range)} 题</span><span>共 ${u.qs.length} 题</span></div>
        ${u.qs.map(q => {
          const fl = !!ps.wrong[q.n];
          const picked = ps.ans[q.n] || '';
            const stemTxt = (q.type === 'bank' && picked && g.bank[picked])
            ? q.stem.zh.replace(/（[\s　]*）/g, `（${picked}：${g.bank[picked].zh}）`)
            : (q.stem ? q.stem.zh : '');
          const optsHtml = q.type === 'bank'
            ? renderCtiOpts(q, g.bank, 'bank6')
            : q.type === 'cloze_sent'
              ? renderCtiOpts(q, g.bank, '')
              : renderCtiOpts(q, q.options, '');
          return `<div class="ex-cti-subq${q.n === curQ ? ' active' : ''}" id="exQ_${q.n}">
            <div class="ex-cti-qhead" style="padding-bottom:6px">
              <span class="ex-cti-qnum">第 ${q.n} 题 <small data-ex-qstat="${q.n}" style="font-weight:600;color:var(--cti-muted);font-size:12.5px">${picked ? `（已选 ${picked}）` : '（未答）'}</small></span>
              <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? '已标记' : '标记'}</button>
            </div>
            ${stemTxt ? `<div class="ex-cti-stem hz" lang="zh-Hans" style="font-size:17px">${esc(stemTxt)}</div>` : ''}
            ${optsHtml}
          </div>`;
        }).join('')}
      </div>`;

      return `${partBar}<div class="ex-cti-split${g.kind === 'bank' ? ' bank-split' : ''}">${leftPane}${rightPane}</div>`;
    }

    // 4. Reading Single Question (R2/R3 MCQ or HSK 2.0 R2 排列顺序 order)
    if (strictSec === 'R') {
      const q = u.qs[0];
      const fl = !!ps.wrong[q.n];
      if (q.type === 'order') {
        const picked = ps.ans[q.n] || '';
        const sents = Object.entries(q.sentences || {}).map(([k, s]) => `<div class="ex-order-sent">
          <span class="ex-order-k">${k}</span>
          <div class="ex-order-zh hz" lang="zh-Hans">${esc(s.zh)}</div>
        </div>`).join('');
        const perms = ORDER_PERMS.map(p => `<button type="button" class="ex-cti-opt compact${picked === p ? ' sel' : ''}" data-ex-pick="${q.n}:${p}">${p}</button>`).join('');
        return `${partBar}<div class="ex-cti-center-wrap">
          <div class="ex-cti-paper" id="exQ_${q.n}">
            <div class="ex-cti-qhead">
              <span class="ex-cti-qnum">第 ${q.n} 题 <small data-ex-qstat="${q.n}" style="font-weight:600;color:var(--cti-muted);font-size:13.5px">${picked ? `（已选 ${picked}）` : '（未答）'}</small></span>
              <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? '已标记' : '标记'}</button>
            </div>
            <div class="ex-order-list">${sents}</div>
            <div class="ex-order-perms">${perms}</div>
          </div>
        </div>`;
      }
      return `${partBar}<div class="ex-cti-center-wrap">
        <div class="ex-cti-paper" id="exQ_${q.n}">
          <div class="ex-cti-qhead">
            <span class="ex-cti-qnum">第 ${q.n} 题 <small data-ex-qstat="${q.n}" style="font-weight:600;color:var(--cti-muted);font-size:13.5px">${ps.ans[q.n] ? `（已选 ${ps.ans[q.n]}）` : '（未答）'}</small></span>
            <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? '已标记' : '标记'}</button>
          </div>
          ${q.passage ? `<div class="ex-cti-passage hz" lang="zh-Hans">${esc(q.passage.zh)}</div>` : ''}
          ${q.stem ? `<div class="ex-cti-stem hz" lang="zh-Hans">${esc(q.stem.zh)}</div>` : ''}
          ${renderCtiOpts(q, q.options, '')}
        </div>
      </div>`;
    }

    // 5. Writing (arrange 完成句子 / pic_write 看图造句 / essay 短文写作)
    const q = u.qs[0];
    const fl = !!ps.wrong[q.n];
    const userAns = ps.ans[q.n] || '';
    const zhLen = countZhChars(userAns);
    if (q.type === 'arrange') {
      const chips = (q.words || []).map((w, i) => `<button type="button" class="ex-arr-chip hz" lang="zh-Hans" data-ex-wchip="${q.n}:${i}">${esc(w)}</button>`).join('');
      return `${partBar}<div class="ex-cti-center-wrap">
        <div class="ex-cti-paper" id="exQ_${q.n}">
          <div class="ex-cti-qhead">
            <span class="ex-cti-qnum">第 ${q.n} 题 · 完成句子</span>
            <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? '已标记' : '标记'}</button>
          </div>
          <div style="font-size:14px;color:var(--cti-ink-2)">点击词语依次填入或直接在下方输入完整句子：</div>
          <div class="ex-arr-chips">${chips}</div>
          <input type="text" class="ex-arr-input hz" id="exWrite_${q.n}" data-ex-write="${q.n}" value="${esc(userAns)}" placeholder="请将上方词语连成一个完整句子……">
          <div class="ex-char-row">
            <span id="exChar_${q.n}" style="font-size:13px">当前字数：<b>${zhLen}</b> 字</span>
            <button type="button" class="ex-btn sm" data-ex-wclear="${q.n}">${svg('retry', 'sm')} 清空重排</button>
          </div>
        </div>
      </div>`;
    }
    if (q.type === 'pic_write') {
      return `${partBar}<div class="ex-cti-split pic-split" id="exQ_${q.n}">
        <div class="ex-cti-pane" style="align-items:center">
          <div class="ex-cti-pane-h" style="width:100%"><span>第 ${q.n} 题 · 图片与指定词语</span><span>看图造句</span></div>
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;width:100%">
            <img class="ex-pic" style="max-height:46vh" src="${esc(q.img)}" alt="第 ${q.n} 题图片">
            <div class="ex-word-badge" style="margin-top:0">
              <span style="font-size:13.5px;font-weight:700;color:var(--cti-muted)">指定词语：</span>
              <span class="hz" lang="zh-Hans" style="font-size:26px">${esc(q.word.zh)}</span>
            </div>
          </div>
        </div>
        <div class="ex-cti-pane">
          <div class="ex-cti-pane-h">
            <span>作答区 · 第 ${q.n} 题</span>
            <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? '已标记' : '标记'}</button>
          </div>
          <div style="font-size:14.5px;color:var(--cti-ink-2);line-height:1.6">请根据左侧图片内容，用词语「<b class="hz" lang="zh-Hans" style="font-size:17px">${esc(q.word.zh)}</b>」写一个完整、通顺的句子：</div>
          <textarea class="ex-textarea" style="flex:1;min-height:220px;font-size:19px" data-ex-write="${q.n}" placeholder="请在此输入中文句子……">${esc(userAns)}</textarea>
          <div class="ex-char-row">
            <span id="exChar_${q.n}" style="font-size:13.5px">当前字数：<b>${zhLen}</b> 字</span>
          </div>
        </div>
      </div>`;
    }

    // 6. Writing W2 Essay (Q70 — Dedicated Full-Height Essay Terminal)
    const minC = q.minChars || 80;
    const okLen = zhLen >= minC;
    return `${partBar}<div class="ex-cti-center-wrap" style="padding:0">
      <div class="ex-cti-paper full-h" id="exQ_${q.n}">
        <div class="ex-cti-qhead">
          <span class="ex-cti-qnum">第 ${q.n} 题 · 写短文（不少于 ${minC} 字）</span>
          <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? '已标记' : '标记'}</button>
        </div>
        <div class="ex-cti-passage hz" lang="zh-Hans" style="font-size:18.5px;line-height:1.9">${esc(q.stem.zh)}</div>
        <textarea class="ex-textarea essay" style="flex:1;min-height:260px;font-size:18.5px" data-ex-write="${q.n}" placeholder="请在此输入不少于 ${minC} 字的短文……">${esc(userAns)}</textarea>
        <div class="ex-char-row">
          <span class="ex-char-pill${okLen ? ' ok' : ''}" id="exChar_${q.n}">当前字数：${zhLen} / ${minC} 字${okLen ? '（已达要求）' : ''}</span>
        </div>
      </div>
    </div>`;
  }

  function renderStrictCBT(cat, pack) {
    const ps = pStore(cat.id);
    const sp = examSpec(pack);
    const so = strictSecObj(pack);
    const isFs = !!document.fullscreenElement;
    const units = getStrictUnits(pack, strictSec);
    const uIdx = strictUnitIdxForQ(units, curQ);
    const curQs = pack.written.questions.filter(q => q.n >= so.start && q.n <= so.end);
    const secAns = curQs.filter(q => !isWritingQ(q) ? !!ps.ans[q.n] : String(ps.ans[q.n] || '').trim().length > 0).length;
    const volPct = Math.round(strictVol * 100);

    const stepsHtml = sp.secs.map(s => {
      const cls = s.id === strictSec ? 'on' : (s.idx < so.idx ? 'done' : 'locked');
      const ic = cls === 'done' ? svg('check', 'sm') : (cls === 'locked' ? svg('lock', 'sm') : svg(s.id === 'L' ? 'headphones' : (s.id === 'R' ? 'book' : 'edit'), 'sm'));
      return `<span class="ex-sstep ${cls}">${ic} ${s.title}（${s.range}）</span>`;
    }).join('');

    const topBar = `<header class="ex-cti-top">
      <div class="ex-cti-cand">
        <span class="ex-cti-avatar">${svg('user', 'lg')}</span>
        <div class="ex-cti-cand-info">
          <b>${esc(sp.levelZh)} · ${esc(pack.meta.code)}</b>
          <small>考生：模拟考生 · 准考证号：${esc(pack.meta.code)}-20260001</small>
        </div>
      </div>
      <div class="ex-strict-steps" aria-label="考试进度">${stepsHtml}</div>
      <div class="ex-cti-right">
        ${renderFsPill(true)}
        ${strictSec === 'L' ? `<label class="ex-cti-vol" title="调节耳机音量">
          ${svg('volume', 'sm')} 音量
          <input type="range" data-ex-vol="1" min="0" max="100" value="${volPct}" style="--fill:${volPct}%" aria-label="音量">
        </label>` : ''}
        <div class="ex-cti-clock${timerSec <= 180 ? ' low' : ''}" id="exTimerPill" title="本部分剩余时间（不可暂停）">
          ${svg('clock', 'sm')}
          <small>剩余</small>
          <span id="exTimerTxt">${fmtSec(timerSec)}</span>
        </div>
        <button type="button" class="ex-tbtn ic-only" data-ex-fs="1" title="${isFs ? '退出全屏' : '全屏显示'}">${svg(isFs ? 'shrink' : 'expand', 'sm')}</button>
        <button type="button" class="ex-tbtn" data-ex-strict-exit="1" title="退出考试">${svg('exit', 'sm')} 退出</button>
      </div>
    </header>`;

    // Bottom Official CTI Number Strip (Current Locked Section ONLY)
    const activeUnit = units[uIdx];
    const numCells = curQs.map(q => {
      const a = ps.ans[q.n];
      const hasAns = !isWritingQ(q) ? !!a : String(a || '').trim().length > 0;
      const isCur = !strictIntroMode && activeUnit && q.n >= activeUnit.startN && q.n <= activeUnit.endN;
      let cls = 'ex-cti-num';
      if (hasAns) cls += ' ans';
      if (isCur) cls += ' cur';
      if (ps.wrong[q.n]) cls += ' flag';
      return `<button type="button" class="${cls}" data-ex-goto="${q.n}">${q.n}</button>`;
    }).join('');

    // Left status inside bottom nav bar (Live non-pausable audio status in L, or page progress in R/W)
    let navLeft = `<span style="font-weight:700">${so.title}（第 ${so.range} 题）· 第 ${uIdx + 1}/${units.length} 页</span>`;
    if (strictSec === 'L' && pack.meta && pack.meta.audioWritten) {
      const hasDur = audSrc === pack.meta.audioWritten && isFinite(aud.duration) && aud.duration > 0;
      const pct = hasDur ? Math.max(0, Math.min(100, (aud.currentTime / aud.duration) * 100)) : 0;
      navLeft = `<div class="ex-live-aud" style="padding:0;border:0;background:transparent;flex:1" data-ex-aud-src="${esc(pack.meta.audioWritten)}">
        <span class="ex-live-tag">
          <span class="ex-live-dot${strictAudEnded ? ' done' : ''}"></span>
          <span data-ex-live-lbl>${strictAudEnded ? '录音已播完' : '录音播放中（不可回放）'}</span>
        </span>
        ${strictAudBlocked ? `<button type="button" class="ex-cti-btn red" style="height:28px;padding:0 10px;font-size:12px" data-ex-strict-aud-go="1">${svg('play', 'sm')} 点击播音</button>` : ''}
        <div class="ex-live-prog"><span data-ex-live-fill style="width:${pct.toFixed(2)}%"></span></div>
        <span class="ex-master-time" style="min-width:74px" data-ex-live-time>${hasDur ? `${fmtSec(aud.currentTime)} / ${fmtSec(aud.duration)}` : '0:00 / --:--'}</span>
      </div>`;
    }

    const curFlag = !strictIntroMode && !!ps.wrong[curQ];
    const bottomDock = `<footer class="ex-cti-bot">
      <div class="ex-cti-numbar">
        <span data-ex-cnt="strict-strip" style="font-size:12px;font-weight:700;color:var(--cti-ink);white-space:nowrap">答题卡（${secAns}/${curQs.length}）</span>
        <div class="ex-cti-nums">${numCells}</div>
        <div class="ex-legend" style="flex:none">
          <span><i></i> 未答</span>
          <span><i class="ans" style="background:var(--cti-blue-2);border-color:var(--cti-blue-2)"></i> 已答</span>
          <span><i class="flag"></i> 标记</span>
        </div>
      </div>
      <div class="ex-cti-nav">
        <div class="ex-cti-nav-l">${navLeft}</div>
        <div class="ex-cti-nav-c">
          <button type="button" class="ex-cti-btn" data-ex-cti-prev="1"${strictIntroMode || uIdx <= 0 ? ' disabled' : ''}>${svg('back', 'sm')} 上一题</button>
          <button type="button" class="ex-cti-btn${curFlag ? ' flag-on' : ''}" data-ex-bm="${curQ}"${strictIntroMode ? ' disabled' : ''}>${svg('flag', 'sm')} ${curFlag ? '已标记' : '标记本题'}</button>
          <button type="button" class="ex-cti-btn blue" data-ex-cti-next="1"${!strictIntroMode && uIdx >= units.length - 1 ? ' disabled' : ''}>下一题 ${svg('next', 'sm')}</button>
        </div>
        <div class="ex-cti-nav-r">
          <button type="button" class="ex-cti-btn ${so.id === 'W' ? 'red' : 'blue'}" data-ex-strict-next="1">
            ${svg(so.id === 'W' ? 'check' : 'next', 'sm')} ${so.nextLbl}
          </button>
        </div>
      </div>
    </footer>`;

    const szCls = `fs-${eStore().sz || 'md'}`;
    return `<div class="ex ex-cbt ex-cti ${szCls} no-py no-th is-strict" id="exPaper" lang="zh-Hans">
      ${topBar}
      <main class="ex-cti-main" id="exStage">${renderCtiUnitStage(pack, ps, units, uIdx)}</main>
      ${bottomDock}
    </div>`;
  }

  /* =====================================================================
     CTI REVIEW & STUDY MODE (Exact CTI Split UX/UI + 4-Part Explanations + Full Thai Translation on EVERY Page!)
     ===================================================================== */
  function getAllWrittenUnits(pack) {
    return [
      ...getStrictUnits(pack, 'L'),
      ...getStrictUnits(pack, 'R'),
      ...getStrictUnits(pack, 'W')
    ];
  }

  function renderRevOpts(q, optMap, ps, gridCls) {
    const userAns = ps.ans[q.n] || '';
    if (q.type === 'tf') {
      const tfMap = optMap || { T: { zh: '对', py: 'duì', th: 'ถูก (ตรงกับเสียง)' }, F: { zh: '错', py: 'cuò', th: 'ผิด (ไม่ตรงกับเสียง)' } };
      return `<div class="ex-cti-opts grid2">${Object.entries(tfMap).map(([k, o]) => {
        let cls = 'ex-cti-opt';
        if (k === q.ans) cls += ' right';
        else if (userAns === k && k !== q.ans) cls += ' wrong';
        return `<button type="button" class="${cls}" data-ex-pick="${q.n}:${k}">
          <span class="ex-cti-radio">${k === 'T' ? svg('check', 'sm') : svg('cross', 'sm')}</span>
          <span class="ex-cti-opt-b">
            <span class="hz" lang="zh-Hans">${esc(o.zh)}</span>
            ${o.py ? `<span class="ex-cti-opt-py ex-py">${esc(o.py)}</span>` : ''}
            ${o.th ? `<span class="ex-cti-opt-th ex-th-tog">${esc(o.th)}</span>` : ''}
          </span>
        </button>`;
      }).join('')}</div>`;
    }
    const isCompact = gridCls === 'bank6';
    return `<div class="ex-cti-opts${gridCls ? ' ' + gridCls : ''}">
      ${Object.entries(optMap).map(([k, o]) => {
        let cls = 'ex-cti-opt' + (isCompact ? ' compact' : '');
        if (k === q.ans) cls += ' right';
        else if (userAns === k && k !== q.ans) cls += ' wrong';
        else if (userAns === k) cls += ' sel';
        return `<button type="button" class="${cls}" data-ex-pick="${q.n}:${k}">
          <span class="ex-cti-radio">${k}</span>
          ${isCompact ? '' : `<span class="ex-cti-opt-b">
            <span class="hz" lang="zh-Hans">${tokenize(o.zh)}</span>
            ${o.py ? `<span class="ex-cti-opt-py ex-py">${esc(o.py)}</span>` : ''}
            ${o.th ? `<span class="ex-cti-opt-th ex-th-tog">${esc(o.th)}</span>` : ''}
          </span>`}
        </button>`;
      }).join('')}
    </div>`;
  }

  function renderRevQStatus(q, ps) {
    const a = ps.ans[q.n] || '';
    if (q.type === 'arrange') {
      if (!String(a).trim()) return `<span class="ex-q-stat muted">ยังไม่ได้เรียงคำ</span>`;
      return isArrangeRight(q, a)
        ? `<span class="ex-q-stat ok">${svg('check', 'sm')} เรียงถูกตรงเฉลยทางการ</span>`
        : `<span class="ex-q-stat bad">${svg('cross', 'sm')} ตรวจเทียบกับเฉลยทางการ</span>`;
    }
    if (isWritingQ(q)) {
      return (String(a).trim() || (ps.paperDone && ps.paperDone[q.n]))
        ? `<span class="ex-q-stat ok">${svg('check', 'sm')} เขียนคำตอบแล้ว</span>`
        : `<span class="ex-q-stat muted">ยังไม่ได้เขียน</span>`;
    }
    const fmtAns = v => q.type === 'tf' ? (v === 'T' ? '对 (ถูก)' : '错 (ผิด)') : v;
    if (a && a === q.ans) return `<span class="ex-q-stat ok">${svg('check', 'sm')} ตอบถูก (${esc(fmtAns(q.ans))})</span>`;
    if (a && a !== q.ans) return `<span class="ex-q-stat bad">${svg('cross', 'sm')} ตอบผิด (เลือก ${esc(fmtAns(a))} · เฉลย ${esc(fmtAns(q.ans))})</span>`;
    return `<span class="ex-q-stat muted">ยังไม่ได้ตอบ · เฉลย ${esc(fmtAns(q.ans))}</span>`;
  }

  function renderRevScriptLines(lines, cue) {
    if (!lines || !lines.length) return '';
    return `<div class="ex-script-box">
      ${lines.map(l => `<div class="ex-line">
        <span class="ex-sp${l.sp === '问' ? ' q' : ''}">${esc(l.sp)}</span>
        <div style="min-width:0;flex:1">
          <div class="ex-line-zh hz" lang="zh-Hans">${tokenizeWithCue(l.zh, cue)}</div>
          <div class="ex-py" style="font-size:12.5px;color:var(--cti-muted);margin-top:2px">${esc(l.py)}</div>
          <div class="ex-th-tog" style="font-size:13.5px;color:var(--cti-ink-2);margin-top:3px">${esc(l.th)}</div>
        </div>
      </div>`).join('')}
    </div>`;
  }

  function renderCtiReviewUnit(pack, ps, u, uIdx, totalUnits) {
    if (!u) return '';
    const part = pack.written.parts.find(p => p.id === u.part) || { id: u.part, zh: '', th: '', range: '' };
    const partBar = `<div class="ex-cti-partbar">
      <b><span class="hz" lang="zh-Hans">${esc(part.zh)}</span> · ${esc(part.th)} (ข้อ ${esc(part.range)})</b>
      <span>โหมดตรวจเฉลย & แปลทุกหน้า · หน้า ${uIdx + 1} / ${totalUnits}</span>
    </div>`;

    // 1. Listening Single Question (L1 1-14, L2 15-19): Left = Audio + Options (TH) + Script (TH) | Right = 4-Part Explanation
    if (u.part.startsWith('L') && !u.group) {
      const q = u.qs[0];
      const fl = !!ps.wrong[q.n];
      const audBtn = q.audio
        ? `<button type="button" class="ex-btn sm" data-ex-clip="${pack.meta.audioWritten}" data-ex-start="${q.audio[0]}" data-ex-end="${q.audio[1]}" data-ex-clip-id="q${q.n}"><span class="ex-clip-ic">${svg('play', 'sm')}</span> ฟังข้อนี้ (${Math.round(q.audio[1] - q.audio[0])} วิ)</button><button type="button" class="ex-btn sm" data-exa-spd title="ปรับความเร็วเสียง (0.75x / 1x / 1.25x)">${audSpeed}x</button>`
        : '';
      const leftPane = `<div class="ex-cti-pane" id="exQ_${q.n}">
        <div class="ex-cti-qhead">
          <span class="ex-cti-qnum">ข้อ ${q.n}</span>
          ${renderRevQStatus(q, ps)}
          <div style="display:flex;gap:6px;margin-left:auto">
            ${audBtn}
            <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? 'ปักธงแล้ว' : 'ปักธง'}</button>
          </div>
        </div>
        ${q.stem && q.stem.zh ? `<div class="ex-stem" style="margin-bottom:4px">
          <div class="ex-cti-stem hz" lang="zh-Hans">${tokenize(q.stem.zh)}</div>
          ${q.stem.py ? `<div class="ex-stem-py ex-py">${esc(q.stem.py)}</div>` : ''}
          ${q.stem.th ? `<div class="ex-stem-th ex-th-tog">${esc(q.stem.th)}</div>` : ''}
        </div>` : ''}
        ${renderRevOpts(q, q.options, ps, '')}
        ${q.script && q.script.length ? `<div style="margin-top:6px">
          <div class="ex-cti-pane-h" style="margin-bottom:8px"><span>${svg('headphones', 'sm')} สคริปต์เสียงทางการ (听力原文) พร้อมแปลไทย</span><span>แตะคำจีนเปิดดิก 5 ภาษา</span></div>
          <div class="ex-sc-tog">${renderRevScriptLines(q.script, q.exp && q.exp.cue)}</div>
          <div class="ex-sc-hidden-bar">
            <span>ซ่อนสคริปต์อยู่ — กดฟังข้อนี้ด้วยหูเปล่าก่อน แล้วค่อยกดเปิดอ่านเทียบ</span>
            <button type="button" class="ex-btn sm primary" data-ex-tog="sc">${svg('eye', 'sm')} เปิดสคริปต์</button>
          </div>
        </div>` : ''}
      </div>`;
      const rightPane = `<div class="ex-cti-pane">
        <div class="ex-cti-pane-h"><span>${svg('bulb', 'sm')} เฉลยละเอียด 4 มิติ · ข้อ ${q.n}</span><span>แตะคำจีนเปิดดิก 5 ภาษา</span></div>
        ${renderExplanation(q, ps, null, { skipScript: true })}
      </div>`;
      return `${partBar}<div class="ex-cti-split rev-split">${leftPane}${rightPane}</div>`;
    }

    // 2. Listening Shared Passage (L2 / L3 shared groups): Left = Group Audio + Dynamic Active-Q Cue Script | Right = Questions + Explanations
    if (u.part.startsWith('L') && u.group) {
      const g = u.group;
      const activeQ = u.qs.find(x => x.n === curQ) || u.qs[0];
      const activeCue = (activeQ && activeQ.exp && activeQ.exp.cue) || '';
      const cuePills = `<div class="ex-cue-pills">
        <span style="font-size:11.5px;color:var(--cti-muted);font-weight:600">หลักฐาน:</span>
        ${u.qs.map(x => `<button type="button" class="ex-cue-pill${x.n === activeQ.n ? ' on' : ''}" data-ex-focusq="${x.n}">ข้อ ${x.n}</button>`).join('')}
      </div>`;
      const leftPane = `<div class="ex-cti-pane">
        <div class="ex-cti-pane-h"><span>${svg('headphones', 'sm')} บทความฟังร่วม · ข้อ ${esc(g.range)}</span>${cuePills}</div>
        <div class="ex-clip-bar" style="margin-bottom:0">
          <button type="button" class="ex-clip-play" data-ex-clip="${pack.meta.audioWritten}" data-ex-start="${g.audio[0]}" data-ex-end="${g.audio[1]}" data-ex-clip-id="grp_${g.id}">
            <span class="ex-clip-ic">${svg('play')}</span>
          </button>
          <div class="ex-clip-info">
            <b>ฟังเสียงบทความร่วม ข้อ ${esc(g.range)} (${Math.round(g.audio[1] - g.audio[0])} วินาที)</b>
            <small>คลิกการ์ดข้อด้านขวาหรือปุ่มเลขข้อด้านบนเพื่อสลับไฮไลต์จุดหลักฐาน</small>
          </div>
          <button type="button" class="ex-btn sm" data-exa-spd title="ปรับความเร็วเสียง (0.75x / 1x / 1.25x)">${audSpeed}x</button>
        </div>
        <div class="ex-sc-tog">${renderRevScriptLines(g.script, activeCue)}</div>
        <div class="ex-sc-hidden-bar">
          <span>ซ่อนสคริปต์อยู่ — ลองฟังบทความด้วยหูเปล่าก่อน แล้วค่อยกดเปิดสคริปต์</span>
          <button type="button" class="ex-btn sm primary" data-ex-tog="sc">${svg('eye', 'sm')} เปิดสคริปต์</button>
        </div>
      </div>`;
      const rightPane = `<div class="ex-cti-pane">
        <div class="ex-cti-pane-h"><span>คำถามและเฉลยละเอียด · ข้อ ${esc(g.range)}</span><span>คลิกข้อเพื่อไฮไลต์หลักฐานฝั่งซ้าย</span></div>
        ${u.qs.map(q => {
          const fl = !!ps.wrong[q.n];
          const qAud = q.audio
            ? `<button type="button" class="ex-btn sm" data-ex-clip="${pack.meta.audioWritten}" data-ex-start="${q.audio[0]}" data-ex-end="${q.audio[1]}" data-ex-clip-id="q${q.n}"><span class="ex-clip-ic">${svg('play', 'sm')}</span> ฟังคำถาม</button>`
            : '';
          return `<div class="ex-cti-subq${q.n === activeQ.n ? ' active' : ''}" id="exQ_${q.n}" data-ex-focusq="${q.n}">
            <div class="ex-cti-qhead" style="padding-bottom:7px">
              <span class="ex-cti-qnum">ข้อ ${q.n}</span>
              ${renderRevQStatus(q, ps)}
              <div style="display:flex;gap:6px;margin-left:auto">
                ${qAud}
                <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? 'ปักธงแล้ว' : 'ปักธง'}</button>
              </div>
            </div>
            ${renderRevOpts(q, q.options, ps, 'grid2')}
            ${renderExplanation(q, ps, g, { skipGroupScript: true })}
          </div>`;
        }).join('')}
      </div>`;
      return `${partBar}<div class="ex-cti-split rev-split">${leftPane}${rightPane}</div>`;
    }

    // 3. Reading Split Groups (R1 Bank / R2 Multi-Q Passage / R3 Cloze Sentence) with Full Thai Translation!
    if (u.group) {
      const g = u.group;
      let leftPane = '';
      if (g.kind === 'bank') {
        const exHtml = g.example ? `<div class="ex-pdf-ex" style="margin-top:10px;margin-bottom:0">
          <div><span class="ex-pdf-ex-lbl">例如：</span><span class="hz" lang="zh-Hans">${tokenize(g.example.zh).replace(/\n/g, '<br>')}</span></div>
          ${g.example.py ? `<div class="ex-py" style="font-size:12px;color:var(--cti-muted);margin-top:3px">${esc(g.example.py)}</div>` : ''}
          ${g.example.th ? `<div class="ex-th-tog" style="font-size:12.8px;color:var(--cti-ink-2);margin-top:2px">${esc(g.example.th)}</div>` : ''}
        </div>` : '';
        const rightTag = g.exampleKey
          ? `ใช้ใน 例如: ${esc(g.exampleKey)}`
          : `ตัวหลอก: ${esc(g.distractor || '-')}`;
        leftPane = `<div class="ex-cti-pane">
          <div class="ex-cti-pane-h"><span>คลังคำ A–F · ข้อ ${esc(g.range)} (พร้อมแปลไทย)</span><span>${rightTag}</span></div>
          <div class="ex-cti-bank-list">
            ${Object.entries(g.bank).map(([k, o]) => {
              const isDist = g.distractor === k || g.exampleKey === k;
              return `<div class="ex-cti-bank-tile${isDist ? ' distractor' : ''}">
                <span class="ex-bank-k">${k}</span>
                <div style="min-width:0;flex:1">
                  <div class="ex-bank-zh hz" lang="zh-Hans">${tokenize(o.zh)}</div>
                  <div class="ex-bank-sub ex-py">${esc(o.py)} · ${esc(o.pos)}</div>
                  <div class="ex-bank-sub ex-th-tog" style="color:var(--cti-ink-2);font-weight:500">${esc(o.th)}</div>
                </div>
              </div>`;
            }).join('')}
          </div>
          ${exHtml}
        </div>`;
      } else if (g.kind === 'passage') {
        const activeQ = u.qs.find(x => x.n === curQ) || u.qs[0];
        const activeCue = (activeQ && activeQ.exp && activeQ.exp.cue) || '';
        const cuePills = `<div class="ex-cue-pills">
          <span style="font-size:11.5px;color:var(--cti-muted);font-weight:600">หลักฐาน:</span>
          ${u.qs.map(x => `<button type="button" class="ex-cue-pill${x.n === activeQ.n ? ' on' : ''}" data-ex-focusq="${x.n}">ข้อ ${x.n}</button>`).join('')}
        </div>`;
        leftPane = `<div class="ex-cti-pane">
          <div class="ex-cti-pane-h"><span>บทความร่วม · ข้อ ${esc(g.range)}</span>${cuePills}</div>
          <div class="ex-cti-passage hz" lang="zh-Hans">${tokenizeWithCue(g.passage.zh, activeCue)}</div>
          <div class="ex-cti-tr">
            <span class="ex-cti-tr-tag">${svg('translate', 'sm')} พินอินและคำแปลบทความทั้งเรื่อง</span>
            <div class="ex-cti-tr-py ex-py">${esc(g.passage.py)}</div>
            <div class="ex-cti-tr-th ex-th-tog">${esc(g.passage.th)}</div>
          </div>
        </div>`;
      } else if (g.kind === 'cloze_sent') {
        let pHtml = tokenize(g.passage.zh);
        u.qs.forEach(q => {
          const picked = ps.ans[q.n];
          const showKey = picked || q.ans;
          const label = g.bank[showKey] ? `${showKey}. ${g.bank[showKey].zh}` : `(${q.n})`;
          const sCls = 'ex-slot' + (picked === q.ans ? ' ok' : (picked ? ' bad' : ''));
          pHtml = pHtml.replace(`（${q.n}）`, `<span class="${sCls}" data-ex-goto="${q.n}">${esc(label)}</span>`);
        });
        leftPane = `<div class="ex-cti-pane">
          <div class="ex-cti-pane-h"><span>选句填空 · ข้อ ${esc(g.range)}</span><span>เติมประโยคพร้อมแปลทั้งบทความ</span></div>
          <div class="ex-cti-passage hz" lang="zh-Hans">${pHtml}</div>
          <div class="ex-cti-tr">
            <span class="ex-cti-tr-tag">${svg('translate', 'sm')} พินอินและคำแปลบทความทั้งเรื่อง</span>
            <div class="ex-cti-tr-py ex-py">${esc(g.passage.py)}</div>
            <div class="ex-cti-tr-th ex-th-tog">${esc(g.passage.th)}</div>
          </div>
        </div>`;
      }

      const rightPane = `<div class="ex-cti-pane">
        <div class="ex-cti-pane-h"><span>โจทย์และเฉลยละเอียด · ข้อ ${esc(g.range)}</span><span>รวม ${u.qs.length} ข้อ</span></div>
        ${u.qs.map(q => {
          const fl = !!ps.wrong[q.n];
          const ansWord = q.type === 'bank' && g.bank[q.ans] ? g.bank[q.ans].zh : '';
          const stemZh = q.type === 'bank' && ansWord ? q.stem.zh.replace(/（[\s　]*）/g, `（${q.ans}: ${ansWord}）`) : (q.stem ? q.stem.zh : '');
          const optsHtml = q.type === 'bank'
            ? renderRevOpts(q, g.bank, ps, 'bank6')
            : q.type === 'cloze_sent'
              ? renderRevOpts(q, g.bank, ps, '')
              : renderRevOpts(q, q.options, ps, '');
          return `<div class="ex-cti-subq${q.n === curQ ? ' active' : ''}" id="exQ_${q.n}"${g.kind === 'passage' ? ` data-ex-focusq="${q.n}"` : ''}>
            <div class="ex-cti-qhead" style="padding-bottom:7px">
              <span class="ex-cti-qnum">ข้อ ${q.n}</span>
              ${renderRevQStatus(q, ps)}
              <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" style="margin-left:auto" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? 'ปักธงแล้ว' : 'ปักธง'}</button>
            </div>
            ${stemZh ? `<div class="ex-stem" style="margin-bottom:4px">
              <div class="ex-cti-stem hz" lang="zh-Hans">${tokenize(stemZh)}</div>
              ${q.stem.py ? `<div class="ex-stem-py ex-py">${esc(q.stem.py)}</div>` : ''}
              ${q.stem.th ? `<div class="ex-stem-th ex-th-tog">${esc(q.stem.th)}</div>` : ''}
            </div>` : ''}
            ${optsHtml}
            ${renderExplanation(q, ps, g)}
          </div>`;
        }).join('')}
      </div>`;
      return `${partBar}<div class="ex-cti-split ${g.kind === 'bank' ? 'bank-split rev' : 'rev-split'}">${leftPane}${rightPane}</div>`;
    }

    // 4. Reading Single Question (Order 排列顺序 OR Single Reading R2/R3)
    if (u.part.startsWith('R')) {
      const q = u.qs[0];
      const fl = !!ps.wrong[q.n];
      if (q.type === 'order') {
        const userAns = ps.ans[q.n] || '';
        const sents = Object.entries(q.sentences || {}).map(([k, s]) => `<div class="ex-order-sent">
          <span class="ex-order-k">${k}</span>
          <div style="min-width:0;flex:1">
            <div class="ex-order-zh hz" lang="zh-Hans">${tokenize(s.zh)}</div>
            ${s.py ? `<div class="ex-py" style="font-size:12px;color:var(--cti-muted)">${esc(s.py)}</div>` : ''}
            ${s.th ? `<div class="ex-th-tog" style="font-size:13px;color:var(--cti-ink-2)">${esc(s.th)}</div>` : ''}
          </div>
        </div>`).join('');
        const perms = ORDER_PERMS.map(p => {
          let cls = 'ex-cti-opt compact';
          if (p === q.ans) cls += ' right';
          else if (userAns === p) cls += ' wrong';
          return `<button type="button" class="${cls}" data-ex-pick="${q.n}:${p}">${p}</button>`;
        }).join('');
        const leftPane = `<div class="ex-cti-pane" id="exQ_${q.n}">
          <div class="ex-cti-qhead">
            <span class="ex-cti-qnum">ข้อ ${q.n} · เรียงลำดับประโยค A-B-C</span>
            ${renderRevQStatus(q, ps)}
            <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" style="margin-left:auto" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? 'ปักธงแล้ว' : 'ปักธง'}</button>
          </div>
          <div class="ex-order-list">${sents}</div>
          <div class="ex-order-perms">${perms}</div>
        </div>`;
        const rightPane = `<div class="ex-cti-pane">
          <div class="ex-cti-pane-h"><span>${svg('bulb', 'sm')} เฉลยละเอียด 4 มิติ · ข้อ ${q.n}</span><span>แตะคำจีนเปิดดิก 5 ภาษา</span></div>
          ${renderExplanation(q, ps, null)}
        </div>`;
        return `${partBar}<div class="ex-cti-split rev-split">${leftPane}${rightPane}</div>`;
      }
      const passZh = q.passage ? (q.exp && q.exp.cue ? tokenizeWithCue(q.passage.zh, q.exp.cue) : tokenize(q.passage.zh)) : '';
      const leftPane = `<div class="ex-cti-pane" id="exQ_${q.n}">
        <div class="ex-cti-qhead">
          <span class="ex-cti-qnum">ข้อ ${q.n}</span>
          ${renderRevQStatus(q, ps)}
          <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" style="margin-left:auto" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? 'ปักธงแล้ว' : 'ปักธง'}</button>
        </div>
        ${q.passage ? `<div class="ex-cti-passage hz" lang="zh-Hans">${passZh}</div>
          <div class="ex-cti-tr">
            <span class="ex-cti-tr-tag">${svg('translate', 'sm')} พินอินและคำแปลข้อความ</span>
            <div class="ex-cti-tr-py ex-py">${esc(q.passage.py)}</div>
            <div class="ex-cti-tr-th ex-th-tog">${esc(q.passage.th)}</div>
          </div>` : ''}
        ${q.stem ? `<div class="ex-stem" style="margin-bottom:2px">
          <div class="ex-cti-stem hz" lang="zh-Hans">${tokenize(q.stem.zh)}</div>
          <div class="ex-stem-py ex-py">${esc(q.stem.py)}</div>
          <div class="ex-stem-th ex-th-tog">${esc(q.stem.th)}</div>
        </div>` : ''}
        ${q.stem && q.stem.zh ? `<div class="ex-stem" style="margin-bottom:4px">
          <div class="ex-cti-stem hz" lang="zh-Hans">${tokenize(q.stem.zh)}</div>
          ${q.stem.py ? `<div class="ex-stem-py ex-py">${esc(q.stem.py)}</div>` : ''}
          ${q.stem.th ? `<div class="ex-stem-th ex-th-tog">${esc(q.stem.th)}</div>` : ''}
        </div>` : ''}
        ${renderRevOpts(q, q.options, ps, '')}
      </div>`;
      const rightPane = `<div class="ex-cti-pane">
        <div class="ex-cti-pane-h"><span>${svg('bulb', 'sm')} เฉลยละเอียด 4 มิติ · ข้อ ${q.n}</span><span>แตะคำจีนเปิดดิก 5 ภาษา</span></div>
        ${renderExplanation(q, ps, null)}
      </div>`;
      return `${partBar}<div class="ex-cti-split rev-split">${leftPane}${rightPane}</div>`;
    }

    // 5. Writing (arrange 完成句子 / pic_write 看图造句 / essay 短文写作)
    const q = u.qs[0];
    const fl = !!ps.wrong[q.n];
    const userAns = ps.ans[q.n] || '';
    const zhLen = countZhChars(userAns);
    const minC = q.minChars || 80;
    const okLen = zhLen >= minC;
    if (q.type === 'arrange') {
      const chips = (q.words || []).map((w, i) => `<button type="button" class="ex-arr-chip hz" lang="zh-Hans" data-ex-wchip="${q.n}:${i}">${esc(w)}</button>`).join('');
      const leftPane = `<div class="ex-cti-pane" id="exQ_${q.n}">
        <div class="ex-cti-qhead">
          <span class="ex-cti-qnum">ข้อ ${q.n} · เรียงคำให้เป็นประโยค (完成句子)</span>
          ${renderRevQStatus(q, ps)}
          <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" style="margin-left:auto" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? 'ปักธงแล้ว' : 'ปักธง'}</button>
        </div>
        <div class="ex-arr-chips">${chips}</div>
        <input type="text" class="ex-arr-input hz" id="exWrite_${q.n}" data-ex-write="${q.n}" value="${esc(userAns)}" placeholder="คำตอบที่คุณเรียงไว้ (แก้ไขทดสอบใหม่ได้)...">
        <div class="ex-char-row">
          <span id="exChar_${q.n}">อักษรจีน: <b>${zhLen}</b> ตัว</span>
          <div style="display:flex;gap:6px">
            <button type="button" class="ex-btn sm" data-ex-wclear="${q.n}">${svg('retry', 'sm')} ล้าง</button>
            <button type="button" class="ex-btn sm" data-ex-copy-w="${q.n}">${svg('copy', 'sm')} คัดลอกส่ง AI</button>
          </div>
        </div>
      </div>`;
      const rightPane = `<div class="ex-cti-pane">
        <div class="ex-cti-pane-h"><span>${svg('bulb', 'sm')} เฉลยทางการ & โครงสร้างประโยค · ข้อ ${q.n}</span></div>
        ${renderExplanation(q, ps, null)}
      </div>`;
      return `${partBar}<div class="ex-cti-split rev-split">${leftPane}${rightPane}</div>`;
    }
    const leftPane = `<div class="ex-cti-pane" id="exQ_${q.n}">
      <div class="ex-cti-qhead">
        <span class="ex-cti-qnum">ข้อ ${q.n} · ${q.type === 'pic_write' ? 'ดูภาพแต่งประโยค' : 'เขียนเรียงความ ≥80 字'}</span>
        <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? 'ปักธงแล้ว' : 'ปักธง'}</button>
      </div>
      ${q.type === 'pic_write' ? `
        <img class="ex-pic" style="max-height:240px" src="${esc(q.img)}" alt="ภาพประกอบข้อ ${q.n}">
        <div class="ex-word-badge" style="margin-top:0">
          <span class="hz" lang="zh-Hans">${tokenize(q.word.zh)}</span>
          <span class="ex-py" style="font-size:13.5px;color:var(--cti-muted)">${esc(q.word.py)}</span>
          <span class="ex-tag">${esc(q.word.pos)}</span>
        </div>
        <div class="ex-cti-tr">
          <span class="ex-cti-tr-tag">${svg('translate', 'sm')} ความหมายคำกำหนด</span>
          <div class="ex-cti-tr-th ex-th-tog"><b>${esc(q.word.zh)}</b> = ${esc(q.word.th)}</div>
        </div>
      ` : `
        <div class="ex-cti-passage hz" lang="zh-Hans">${tokenize(q.stem.zh)}</div>
        <div class="ex-cti-tr">
          <span class="ex-cti-tr-tag">${svg('translate', 'sm')} คำแปลโจทย์เรียงความ</span>
          <div class="ex-cti-tr-py ex-py">${esc(q.stem.py)}</div>
          <div class="ex-cti-tr-th ex-th-tog">${esc(q.stem.th)}</div>
        </div>
      `}
      <textarea class="ex-textarea${q.type === 'essay' ? ' essay' : ''}" style="min-height:${q.type === 'essay' ? '180px' : '100px'}" data-ex-write="${q.n}" placeholder="คำตอบที่คุณพิมพ์ไว้ (แก้ไขเพิ่มเติมได้)...">${esc(userAns)}</textarea>
      <div class="ex-char-row">
        ${q.type === 'essay'
          ? `<span class="ex-char-pill${okLen ? ' ok' : ''}" id="exChar_${q.n}">อักษรจีน: ${zhLen} / อย่างน้อย ${minC} ตัว ${okLen ? '(ครบเกณฑ์แล้ว)' : ''}</span>`
          : `<span id="exChar_${q.n}">อักษรจีน: <b>${zhLen}</b> ตัว</span>`}
        <button type="button" class="ex-btn sm" data-ex-copy-w="${q.n}">${svg('copy', 'sm')} คัดลอกส่งครู AI ตรวจ</button>
      </div>
    </div>`;
    const rightPane = `<div class="ex-cti-pane">
      <div class="ex-cti-pane-h"><span>${svg('bulb', 'sm')} แนวทาง · ตัวอย่างคำตอบแปลไทย & เช็กลิสต์ · ข้อ ${q.n}</span></div>
      ${renderExplanation(q, ps, null)}
    </div>`;
    return `${partBar}<div class="ex-cti-split rev-split">${leftPane}${rightPane}</div>`;
  }

  function renderCtiReviewSpeaking(pack, ps) {
    const t = pack.speaking.tasks[curSpk - 1] || pack.speaking.tasks[0];
    const defTime = fmtSec(t.ansSec);
    const imgsHtml = (t.images && t.images.length) ? `<div class="ex-spk-imgs">
      ${t.images.map((src, idx) => `<figure class="ex-spk-panel"><img src="${esc(src)}" alt="ภาพที่ ${idx + 1}"><figcaption>ภาพที่ ${idx + 1}</figcaption></figure>`).join('')}
    </div>` : '';
    const gLinks = (t.grammar || []).map(g => `<a class="ex-gchip" href="#/book/grammar/${esc(g.id)}">${svg('grammar', 'sm')} ${esc(g.id)} · ${esc(g.label)} ${svg('next', 'sm')}</a>`).join('');
    const wChips = (t.keyWords || []).map(zh => {
      const hit = getBaseDict().get(zh);
      return `<button type="button" class="ex-wchip hz" lang="zh-Hans" data-exw="${esc(zh)}" ${hit ? `data-exapp="${esc(hit.app)}"` : ''}>${esc(zh)}</button>`;
    }).join('');

    const partBar = `<div class="ex-cti-partbar">
      <b>${svg('mic', 'sm')} 口语 · สอบพูดข้อ ${t.n} — <span class="hz" lang="zh-Hans">${esc(t.titleZh)}</span> (${esc(t.titleTh)})</b>
      <span>หน้า ${curSpk} / ${pack.speaking.tasks.length}</span>
    </div>`;

    const leftPane = `<div class="ex-cti-pane" id="exSpk_${t.n}">
      <div class="ex-cti-qhead">
        <span class="ex-cti-qnum">พูดข้อ ${t.n}</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="ex-btn sm" data-ex-clip="${pack.meta.audioSpeaking}" data-ex-start="${t.audio[0]}" data-ex-end="${t.audio[1]}" data-ex-clip-id="spk_${t.n}">
            <span class="ex-clip-ic">${svg('play', 'sm')}</span> ฟังเสียงโจทย์ทางการ
          </button>
          <button type="button" class="ex-btn sm" data-exa-spd title="ปรับความเร็วเสียง (0.75x / 1x / 1.25x)">${audSpeed}x</button>
        </div>
      </div>
      <div class="ex-cti-passage hz" lang="zh-Hans">${tokenize(t.prompt.zh)}</div>
      <div class="ex-cti-tr">
        <span class="ex-cti-tr-tag">${svg('translate', 'sm')} พินอินและคำแปลโจทย์</span>
        <div class="ex-cti-tr-py ex-py">${esc(t.prompt.py)}</div>
        <div class="ex-cti-tr-th ex-th-tog">${esc(t.prompt.th)}</div>
      </div>
      ${imgsHtml}
      <div class="ex-rec-card" id="exSpkRec_${t.n}" data-def-time="${defTime}">
        <div class="ex-rec-top">
          ${t.prepSec ? `<button type="button" class="ex-btn sm" data-spk-prep="${t.n}">${svg('clock', 'sm')} เตรียมตัว (${fmtSec(t.prepSec)})</button>` : ''}
          <button type="button" class="ex-btn primary sm" data-spk-rec="${t.n}">${svg('mic', 'sm')} อัดเสียง (${fmtSec(t.ansSec)})</button>
          <button type="button" class="ex-btn danger sm" data-spk-stop="${t.n}" hidden>${svg('stop', 'sm')} หยุด</button>
          <span class="ex-rec-time" style="margin-left:auto" data-spk-time>${defTime}</span>
        </div>
        <div style="font-size:12.5px;color:var(--cti-muted)" data-spk-status>พร้อมฝึกพูด</div>
        <div id="exSpkPlay_${t.n}"></div>
      </div>
      <textarea class="ex-textarea" style="min-height:80px" data-ex-snote="${t.n}" placeholder="จดร่างบทพูดภาษาจีนของคุณ...">${esc(ps.sNotes[t.n] || '')}</textarea>
      <div class="ex-char-row">
        <span>เทียบเสียงอัดกับสคริปต์และตัวอย่างด้านขวา</span>
        <button type="button" class="ex-btn sm" data-ex-copy-s="${t.n}">${svg('copy', 'sm')} คัดลอกส่งครู AI ตรวจ</button>
      </div>
    </div>`;

    const rightPane = `<div class="ex-cti-pane">
      <div class="ex-cti-pane-h"><span>${svg('bulb', 'sm')} สคริปต์ · ตัวอย่างบทพูดแปลไทย & ประเด็นสำคัญ</span></div>
      <div class="ex-exp" style="margin-top:0;padding-top:0;border-top:0">
        ${t.script ? `<div class="ex-exp-box ex-sc-tog">
          <div class="ex-exp-h">${svg('headphones', 'sm')} สคริปต์เสียงต้นฉบับทางการ (录音原文)</div>
          <div class="ex-line-zh hz" lang="zh-Hans">${tokenize(t.script.zh)}</div>
          <div class="ex-py" style="font-size:12.5px;color:var(--cti-muted);margin-top:4px">${esc(t.script.py)}</div>
          <div class="ex-th-tog" style="font-size:13.5px;color:var(--cti-ink-2);margin-top:5px">${esc(t.script.th)}</div>
        </div>
        <div class="ex-sc-hidden-bar">
          <span>ซ่อนสคริปต์ต้นฉบับอยู่ — ลองฟังโจทย์แล้วเล่าด้วยตัวเองก่อน</span>
          <button type="button" class="ex-btn sm primary" data-ex-tog="sc">${svg('eye', 'sm')} เปิดสคริปต์</button>
        </div>` : ''}
        <div class="ex-exp-box">
          <div class="ex-exp-h">${svg('check', 'sm')} เช็กลิสต์ประเด็นสำคัญ</div>
          <div class="ex-chk-list">
            ${(t.keywords || []).map((kw, ki) => {
              const k = `${t.n}:${ki}`;
              return `<label class="ex-chk-item"><input type="checkbox" data-ex-schk="${esc(k)}" ${ps.sChk[k] ? 'checked' : ''}><div><div class="hz" lang="zh-Hans" style="font-weight:600">${tokenize(kw.zh)}</div><div style="font-size:12.5px;color:var(--cti-muted)">${esc(kw.th)}</div></div></label>`;
            }).join('')}
          </div>
        </div>
        <div class="ex-exp-box right">
          <div class="ex-exp-h">${svg('award', 'sm')} ตัวอย่างบทพูดระดับ HSK 1–4 (พร้อมแปลไทย)</div>
          <div style="font-size:13px;margin-bottom:6px"><b>โครงสร้างการพูด:</b> ${esc(t.structure)}</div>
          <div class="ex-model-card">
            <div class="ex-model-zh hz" lang="zh-Hans">${tokenize(t.modelAnswer.zh)}</div>
            <div class="ex-py" style="font-size:12.5px;color:var(--cti-muted);margin-top:6px;white-space:pre-line">${esc(t.modelAnswer.py)}</div>
            <div class="ex-th-tog" style="font-size:13.5px;color:var(--cti-ink-2);margin-top:6px;padding-top:6px;border-top:1px dashed var(--ex-bd);white-space:pre-line">${esc(t.modelAnswer.th)}</div>
          </div>
        </div>
        <div class="ex-exp-box tip">
          <div class="ex-exp-h">${svg('bulb', 'sm')} เคล็ดลับทำคะแนนสูงและไวยากรณ์</div>
          <div>${esc(t.tip)}</div>
          ${gLinks ? `<div class="ex-link-row">${gLinks}</div>` : ''}
          ${wChips ? `<div class="ex-link-row"><span style="font-size:12px;font-weight:700;color:var(--cti-muted)">คำสำคัญ:</span>${wChips}</div>` : ''}
        </div>
      </div>
    </div>`;

    return `${partBar}<div class="ex-cti-split rev-split">${leftPane}${rightPane}</div>`;
  }

  function renderCtiReview(cat, pack) {
    const st = eStore();
    const ps = pStore(cat.id);
    const stats = calcStats(pack, ps);
    const szCls = `fs-${st.sz || 'md'}`;
    const rootCls = `ex ex-cbt ex-cti ${szCls}${st.py ? '' : ' no-py'}${st.th ? '' : ' no-th'}${st.sc ? '' : ' no-sc'} is-review`;
    const isFs = !!document.fullscreenElement;

    const sp = examSpec(pack);
    const allUnits = getAllWrittenUnits(pack);
    const wrongQs = pack.written.questions.filter(q => ps.wrong[q.n]);
    const activeSecId = curQ <= sp.secL.end ? 'L' : curQ <= sp.secR.end ? 'R' : 'W';
    const hasScriptHere = curTab === 'speaking' || curTab === 'wrong' || activeSecId === 'L';

    // Top CTI Royal Blue Header (Clean 1-Row Study Bar)
    const topBar = `<header class="ex-cti-top">
      <div class="ex-top-brand">
        <button type="button" class="ex-tbtn" data-ex-shelf="1" title="ออกจากหน้าตรวจเฉลย">${svg('exit', 'sm')} ออก</button>
        <span class="ex-top-code" title="${esc(pack.meta.titleZh)}">${esc(pack.meta.code)}</span>
        ${renderFmtPill(false)}
      </div>
      <nav class="ex-sec-nav" aria-label="หมวดตรวจเฉลย">
        <button type="button" class="ex-sec-btn${curTab === 'written' && activeSecId === 'L' ? ' on' : ''}" data-ex-sec="L">${svg('headphones', 'sm')} ${sp.secL.short} ${sp.secL.range}</button>
        <button type="button" class="ex-sec-btn${curTab === 'written' && activeSecId === 'R' ? ' on' : ''}" data-ex-sec="R">${svg('book', 'sm')} ${sp.secR.short} ${sp.secR.range}</button>
        <button type="button" class="ex-sec-btn${curTab === 'written' && activeSecId === 'W' ? ' on' : ''}" data-ex-sec="W">${svg('edit', 'sm')} ${sp.secW.short} ${sp.secW.range}</button>
        ${sp.hasSpeaking ? `<button type="button" class="ex-sec-btn${curTab === 'speaking' ? ' on' : ''}" data-ex-tab="speaking">${svg('mic', 'sm')} 口语 1–${pack.speaking.tasks.length}</button>` : ''}
        <button type="button" class="ex-sec-btn${curTab === 'wrong' ? ' on' : ''}" data-ex-tab="wrong">${svg('flag', 'sm')} 错题本 <span class="ex-sec-cnt">${stats.wrongCount}</span></button>
      </nav>
      <div class="ex-cti-right">
        <div class="ex-mode-pill" role="group">
          <button type="button" data-ex-mode="exam">ซ้อมสอบ</button>
          <button type="button" class="on" data-ex-mode="review">ตรวจเฉลย</button>
        </div>
        ${renderFsPill(false)}
        ${hasScriptHere ? `<button type="button" class="ex-tbtn${st.sc ? ' on' : ''}" data-ex-tog="sc" title="เปิด/ซ่อนสคริปต์บทพูด (ไว้ลองฟังด้วยหูเปล่า)">${svg('doc', 'sm')} สคริปต์</button>` : ''}
        <button type="button" class="ex-tbtn${st.py ? ' on' : ''}" data-ex-tog="py" title="แสดง/ซ่อนพินอิน">${svg(st.py ? 'eye' : 'eyeOff', 'sm')} พินอิน</button>
        <button type="button" class="ex-tbtn${st.th ? ' on' : ''}" data-ex-tog="th" title="แสดง/ซ่อนคำแปลไทย">${svg('translate', 'sm')} ไทย</button>
        <button type="button" class="ex-tbtn ic-only" data-ex-fs="1" title="${isFs ? 'ออกจากเต็มจอ' : 'ขยายเต็มจอ'}">${svg(isFs ? 'shrink' : 'expand', 'sm')}</button>
        <button type="button" class="ex-tbtn" data-ex-hist="${esc(curPaper)}" title="ดูประวัติการสอบทุกครั้ง">${svg('clock', 'sm')} ประวัติ (${(ps.history || []).length})</button>
        <button type="button" class="ex-tbtn ok" data-ex-toggle-sum="1" title="เปิด/ซ่อนแถบสรุปคะแนนเทียบเกณฑ์ HSK 300">${svg('award', 'sm')} สรุป ${stats.correct}/${stats.totalObj} (${stats.pct}%)</button>
      </div>
    </header>`;

    // Stage content + Bottom Dock logic
    let stageHtml = '';
    let numLabel = '';
    let numCells = '';
    let prevDisabled = false, nextDisabled = false, flagQ = curQ, canFlag = true;
    let navLeft = '';

    if (curTab === 'speaking') {
      stageHtml = renderCtiReviewSpeaking(pack, ps);
      numLabel = `สอบพูด (5 ข้อ)`;
      numCells = pack.speaking.tasks.map(t => `<button type="button" class="ex-cti-num${curSpk === t.n ? ' cur' : ''}${spkBlobs[t.n] ? ' ok' : ''}" data-ex-spk="${t.n}">${t.n}</button>`).join('');
      prevDisabled = curSpk <= 1;
      nextDisabled = curSpk >= pack.speaking.tasks.length;
      canFlag = false;
      navLeft = `<span style="font-weight:700">口语 · ข้อพูดที่ ${curSpk}/${pack.speaking.tasks.length}</span>`;
    } else if (curTab === 'wrong') {
      if (!wrongQs.length) {
        stageHtml = `<div class="ex-cti-center-wrap"><div class="ex-empty">
          ${svg('check', 'lg')}
          <b>สมุดข้อผิด (错题本) ยังว่างอยู่</b>
          <p style="margin:0 0 16px;font-size:13.5px">ข้อที่ตอบผิดหรือปักธงไว้จะถูกเก็บเข้ามาที่นี่เพื่อทบทวนแยกเฉพาะข้อ</p>
          <button type="button" class="ex-cti-btn blue" data-ex-tab="written">${svg('back', 'sm')} กลับไปตรวจข้อสอบทั้งหมด</button>
        </div></div>`;
        numLabel = '错题本 (0 ข้อ)';
        prevDisabled = true; nextDisabled = true; canFlag = false;
        navLeft = '<span>ไม่มีรายการค้างทบทวน</span>';
      } else {
        if (curWrongIdx >= wrongQs.length) curWrongIdx = 0;
        const wq = wrongQs[curWrongIdx];
        const wUnit = allUnits.find(u => wq.n >= u.startN && wq.n <= u.endN) || { id: 'q' + wq.n, part: wq.part, group: null, qs: [wq], startN: wq.n, endN: wq.n };
        curQ = wq.n;
        flagQ = wq.n;
        stageHtml = renderCtiReviewUnit(pack, ps, wUnit, curWrongIdx, wrongQs.length);
        numLabel = `错题本 (${wrongQs.length} ข้อ)`;
        numCells = wrongQs.map((q, idx) => `<button type="button" class="ex-cti-num bad${idx === curWrongIdx ? ' cur' : ''}" data-ex-widx="${idx}">${q.n}</button>`).join('');
        prevDisabled = curWrongIdx <= 0;
        nextDisabled = curWrongIdx >= wrongQs.length - 1;
        const words = collectWordsFromQuestions(wrongQs);
        navLeft = `<div style="display:flex;gap:6px;flex-wrap:wrap">
          ${words.length ? `<button type="button" class="ex-btn ok sm" data-ex-flash="wrong">${svg('cards', 'sm')} แฟลชการ์ดข้อผิด (${words.length})</button>` : ''}
          <button type="button" class="ex-btn sm" data-ex-clear-wrong="1">${svg('trash', 'sm')} ล้างทั้งหมด</button>
        </div>`;
      }
    } else {
      const uIdx = strictUnitIdxForQ(allUnits, curQ);
      const u = allUnits[uIdx] || allUnits[0];
      stageHtml = (showSummary ? renderSummaryBanner(stats, ps) : '') + renderCtiReviewUnit(pack, ps, u, uIdx, allUnits.length);
      const secObj = sp.secs.find(s => s.id === activeSecId) || sp.secs[0];
      const secQs = pack.written.questions.filter(q => q.n >= secObj.start && q.n <= secObj.end);
      numLabel = `${secObj.short} (${secObj.range})`;
      numCells = secQs.map(q => {
        const a = ps.ans[q.n];
        const isCur = u && q.n >= u.startN && q.n <= u.endN;
        let cls = 'ex-cti-num';
        if (!isWritingQ(q)) {
          if (a && a === q.ans) cls += ' ok';
          else if (a && a !== q.ans) cls += ' bad';
        } else if (q.type === 'arrange' && String(a || '').trim()) {
          cls += isArrangeRight(q, a) ? ' ok' : ' bad';
        } else if (String(a || '').trim() || (ps.paperDone && ps.paperDone[q.n])) {
          cls += ' ans';
        }
        if (isCur) cls += ' cur';
        if (ps.wrong[q.n]) cls += ' flag';
        return `<button type="button" class="${cls}" data-ex-goto="${q.n}">${q.n}</button>`;
      }).join('');
      prevDisabled = uIdx <= 0;
      nextDisabled = uIdx >= allUnits.length - 1;
      navLeft = `<div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="ex-btn ok sm" data-ex-flash="all">${svg('cards', 'sm')} ฝึกศัพท์ชุดนี้</button>
        <button type="button" class="ex-btn sm" data-ex-reset="1">${svg('retry', 'sm')} เริ่มทำใหม่</button>
      </div>`;
    }

    const curFlag = canFlag && !!ps.wrong[flagQ];
    const bottomDock = `<footer class="ex-cti-bot">
      <div class="ex-cti-numbar">
        <span style="font-size:12px;font-weight:700;color:var(--cti-ink);white-space:nowrap">${esc(numLabel)}</span>
        <div class="ex-cti-nums">${numCells}</div>
        <div class="ex-legend" style="flex:none">
          <span><i></i> ไม่ได้ตอบ</span>
          <span><i class="ok"></i> ถูก</span>
          <span><i class="bad"></i> ผิด</span>
          <span><i class="flag"></i> 错题本</span>
        </div>
      </div>
      <div class="ex-cti-nav">
        <div class="ex-cti-nav-l">${navLeft}</div>
        <div class="ex-cti-nav-c">
          <button type="button" class="ex-cti-btn" data-ex-cti-prev="1"${prevDisabled ? ' disabled' : ''}>${svg('back', 'sm')} ข้อก่อนหน้า</button>
          ${canFlag ? `<button type="button" class="ex-cti-btn${curFlag ? ' flag-on' : ''}" data-ex-bm="${flagQ}">${svg('flag', 'sm')} ${curFlag ? 'ปักธงแล้ว' : 'ปักธงข้อนี้'}</button>` : ''}
          <button type="button" class="ex-cti-btn blue" data-ex-cti-next="1"${nextDisabled ? ' disabled' : ''}>ข้อถัดไป ${svg('next', 'sm')}</button>
        </div>
        <div class="ex-cti-nav-r">
          <button type="button" class="ex-cti-btn blue" data-ex-next-wrong="1"${stats.wrongCount ? '' : ' disabled'}>${svg('flag', 'sm')} ไปข้อผิดถัดไป</button>
        </div>
      </div>
    </footer>`;

    return `<div class="${rootCls}" id="exPaper">
      ${topBar}
      <main class="ex-cti-main" id="exStage">${stageHtml}</main>
      ${bottomDock}
    </div>`;
  }

  /* =====================================================================
     CTI PRACTICE & TEACHING MODE (Same CTI 1-Unit / Split UX/UI, Relaxed Helpers!)
     Free section switch · Audio replay + speed · Pausable timer · Optional Pinyin/Thai & Per-Q Peek
     ===================================================================== */
  function renderPracOpts(q, optMap, ps, gridCls) {
    const userAns = ps.ans[q.n] || '';
    const peeked = !!ps.rev[q.n];
    if (q.type === 'tf') {
      const tfMap = optMap || { T: { zh: '对', py: 'duì', th: 'ถูก (ตรงกับเสียง)' }, F: { zh: '错', py: 'cuò', th: 'ผิด (ไม่ตรงกับเสียง)' } };
      return `<div class="ex-cti-opts grid2">${Object.entries(tfMap).map(([k, o]) => {
        let cls = 'ex-cti-opt';
        if (peeked) {
          if (k === q.ans) cls += ' right';
          else if (userAns === k && k !== q.ans) cls += ' wrong';
        } else if (userAns === k) {
          cls += ' sel';
        }
        return `<button type="button" class="${cls}" data-ex-pick="${q.n}:${k}">
          <span class="ex-cti-radio">${k === 'T' ? svg('check', 'sm') : svg('cross', 'sm')}</span>
          <span class="ex-cti-opt-b">
            <span class="hz" lang="zh-Hans">${esc(o.zh)}</span>
            ${o.py ? `<span class="ex-cti-opt-py ex-py">${esc(o.py)}</span>` : ''}
            ${o.th ? `<span class="ex-cti-opt-th ex-th-tog">${esc(o.th)}</span>` : ''}
          </span>
        </button>`;
      }).join('')}</div>`;
    }
    const isCompact = gridCls === 'bank6';
    return `<div class="ex-cti-opts${gridCls ? ' ' + gridCls : ''}">
      ${Object.entries(optMap).map(([k, o]) => {
        let cls = 'ex-cti-opt' + (isCompact ? ' compact' : '');
        if (peeked) {
          if (k === q.ans) cls += ' right';
          else if (userAns === k && k !== q.ans) cls += ' wrong';
        } else if (userAns === k) {
          cls += ' sel';
        }
        return `<button type="button" class="${cls}" data-ex-pick="${q.n}:${k}">
          <span class="ex-cti-radio">${k}</span>
          ${isCompact ? '' : `<span class="ex-cti-opt-b">
            <span class="hz" lang="zh-Hans">${peeked ? tokenize(o.zh) : esc(o.zh)}</span>
            ${o.py ? `<span class="ex-cti-opt-py ex-py">${esc(o.py)}</span>` : ''}
            ${o.th ? `<span class="ex-cti-opt-th ex-th-tog">${esc(o.th)}</span>` : ''}
          </span>`}
        </button>`;
      }).join('')}
    </div>`;
  }

  function renderCtiPracticeUnit(pack, ps, u, uIdx, totalUnits) {
    if (!u) return '';
    const part = pack.written.parts.find(p => p.id === u.part) || { id: u.part, zh: '', th: '', range: '' };
    const partBar = `<div class="ex-cti-partbar">
      <b><span class="hz" lang="zh-Hans">${esc(part.zh)}</span> · ${esc(part.th)} (ข้อ ${esc(part.range)})</b>
      <span>โหมดซ้อมฝึก & สอน · หน้า ${uIdx + 1} / ${totalUnits}</span>
    </div>`;

    const qStatBadge = q => {
      if (ps.rev[q.n]) return renderRevQStatus(q, ps);
      const a = ps.ans[q.n] || '';
      if (isWritingQ(q)) return `<span class="ex-q-stat muted">${(a.trim() || (ps.paperDone && ps.paperDone[q.n])) ? 'พิมพ์คำตอบแล้ว' : 'ยังไม่ได้เขียน'}</span>`;
      const disp = q.type === 'tf' ? (a === 'T' ? '对 (ถูก)' : '错 (ผิด)') : a;
      return `<span class="ex-q-stat muted" data-ex-qstat="${q.n}">${a ? `เลือก ${disp}` : 'ยังไม่ได้เลือก'}</span>`;
    };
    const peekBtn = q => `<button type="button" class="ex-btn sm${ps.rev[q.n] ? ' on' : ''}" data-ex-rev="${q.n}">${svg('bulb', 'sm')} ${ps.rev[q.n] ? 'ซ่อนเฉลย' : 'ตรวจข้อนี้'}</button>`;
    const flagBtn = q => `<button type="button" class="ex-btn sm${ps.wrong[q.n] ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${ps.wrong[q.n] ? 'ปักธงแล้ว' : 'ปักธง'}</button>`;

    // 1. Listening Single Question (L1 1-14, L2 15-19)
    if (u.part.startsWith('L') && !u.group) {
      const q = u.qs[0];
      const audBtn = q.audio
        ? `<button type="button" class="ex-btn sm" data-ex-clip="${pack.meta.audioWritten}" data-ex-start="${q.audio[0]}" data-ex-end="${q.audio[1]}" data-ex-clip-id="q${q.n}"><span class="ex-clip-ic">${svg('play', 'sm')}</span> ฟังข้อนี้ (${Math.round(q.audio[1] - q.audio[0])} วิ)</button><button type="button" class="ex-btn sm" data-exa-spd title="ปรับความเร็วเสียง (0.75x / 1x / 1.25x)">${audSpeed}x</button>`
        : '';
      if (ps.rev[q.n]) {
        const leftPane = `<div class="ex-cti-pane" id="exQ_${q.n}">
          <div class="ex-cti-qhead">
            <span class="ex-cti-qnum">ข้อ ${q.n}</span>
            ${qStatBadge(q)}
            <div style="display:flex;gap:6px;margin-left:auto;flex-wrap:wrap">${audBtn}${peekBtn(q)}${flagBtn(q)}</div>
          </div>
          ${q.stem && q.stem.zh ? `<div class="ex-stem" style="margin-bottom:4px">
            <div class="ex-cti-stem hz" lang="zh-Hans">${tokenize(q.stem.zh)}</div>
            ${q.stem.py ? `<div class="ex-stem-py ex-py">${esc(q.stem.py)}</div>` : ''}
            ${q.stem.th ? `<div class="ex-stem-th ex-th-tog">${esc(q.stem.th)}</div>` : ''}
          </div>` : ''}
          ${renderPracOpts(q, q.options, ps, '')}
          ${q.script && q.script.length ? `<div style="margin-top:6px">
            <div class="ex-cti-pane-h" style="margin-bottom:8px"><span>${svg('headphones', 'sm')} สคริปต์เสียงทางการ (听力原文)</span><span>แตะคำจีนเปิดดิก 5 ภาษา</span></div>
            ${renderRevScriptLines(q.script, q.exp && q.exp.cue)}
          </div>` : ''}
        </div>`;
        const rightPane = `<div class="ex-cti-pane">
          <div class="ex-cti-pane-h"><span>${svg('bulb', 'sm')} เฉลยละเอียด 4 มิติ · ข้อ ${q.n}</span></div>
          ${renderExplanation(q, ps, null, { skipScript: true })}
        </div>`;
        return `${partBar}<div class="ex-cti-split rev-split">${leftPane}${rightPane}</div>`;
      }
      return `${partBar}<div class="ex-cti-center-wrap">
        <div class="ex-cti-paper" id="exQ_${q.n}">
          <div class="ex-cti-qhead">
            <span class="ex-cti-qnum">ข้อ ${q.n}</span>
            ${qStatBadge(q)}
            <div style="display:flex;gap:6px;margin-left:auto;flex-wrap:wrap">${audBtn}${peekBtn(q)}${flagBtn(q)}</div>
          </div>
          ${q.stem && q.stem.zh ? `<div class="ex-stem" style="margin-bottom:4px">
            <div class="ex-cti-stem hz" lang="zh-Hans">${tokenize(q.stem.zh)}</div>
            ${q.stem.py ? `<div class="ex-stem-py ex-py">${esc(q.stem.py)}</div>` : ''}
            ${q.stem.th ? `<div class="ex-stem-th ex-th-tog">${esc(q.stem.th)}</div>` : ''}
          </div>` : ''}
          ${renderPracOpts(q, q.options, ps, '')}
        </div>
      </div>`;
    }

    // 2. Listening Shared Passage (L2 / L3 shared groups)
    if (u.part.startsWith('L') && u.group) {
      const g = u.group;
      const anyPeek = u.qs.some(q => ps.rev[q.n]);
      const grpClip = `<div class="ex-clip-bar" style="margin-bottom:0">
        <button type="button" class="ex-clip-play" data-ex-clip="${pack.meta.audioWritten}" data-ex-start="${g.audio[0]}" data-ex-end="${g.audio[1]}" data-ex-clip-id="grp_${g.id}">
          <span class="ex-clip-ic">${svg('play')}</span>
        </button>
        <div class="ex-clip-info">
          <b>ฟังเสียงบทความร่วม ข้อ ${esc(g.range)} (${Math.round(g.audio[1] - g.audio[0])} วินาที)</b>
          <small>กดฟังซ้ำได้ตามต้องการ หรือกด “ตรวจข้อนี้” เพื่อดูสคริปต์และเฉลยเฉพาะข้อ</small>
        </div>
        <button type="button" class="ex-btn sm" data-exa-spd title="ปรับความเร็วเสียง (0.75x / 1x / 1.25x)">${audSpeed}x</button>
      </div>`;
      const qCards = u.qs.map(q => {
        const qAud = q.audio
          ? `<button type="button" class="ex-btn sm" data-ex-clip="${pack.meta.audioWritten}" data-ex-start="${q.audio[0]}" data-ex-end="${q.audio[1]}" data-ex-clip-id="q${q.n}"><span class="ex-clip-ic">${svg('play', 'sm')}</span> ฟังคำถาม</button>`
          : '';
        return `<div class="ex-cti-subq${q.n === curQ ? ' active' : ''}" id="exQ_${q.n}">
          <div class="ex-cti-qhead" style="padding-bottom:7px">
            <span class="ex-cti-qnum">ข้อ ${q.n}</span>
            ${qStatBadge(q)}
            <div style="display:flex;gap:6px;margin-left:auto;flex-wrap:wrap">${qAud}${peekBtn(q)}${flagBtn(q)}</div>
          </div>
          ${renderPracOpts(q, q.options, ps, 'grid2')}
          ${ps.rev[q.n] ? renderExplanation(q, ps, g, { skipGroupScript: anyPeek }) : ''}
        </div>`;
      }).join('');
      if (anyPeek) {
        return `${partBar}<div class="ex-cti-split rev-split">
          <div class="ex-cti-pane">
            <div class="ex-cti-pane-h"><span>${svg('headphones', 'sm')} บทความฟังร่วม · ข้อ ${esc(g.range)}</span><span>สคริปต์และคำแปล</span></div>
            ${grpClip}
            ${renderRevScriptLines(g.script, '')}
          </div>
          <div class="ex-cti-pane">
            <div class="ex-cti-pane-h"><span>คำถามข้อ ${esc(g.range)}</span><span>รวม ${u.qs.length} ข้อ</span></div>
            ${qCards}
          </div>
        </div>`;
      }
      return `${partBar}<div class="ex-cti-center-wrap"><div class="ex-cti-paper">${grpClip}${qCards}</div></div>`;
    }

    // 3. Reading Split Groups (R1 Bank / R2 Multi-Q Passage / R3 Cloze Sentence)
    if (u.group) {
      const g = u.group;
      let leftPane = '';
      if (g.kind === 'bank') {
        const usedSet = new Set();
        if (g.exampleKey) usedSet.add(g.exampleKey);
        u.qs.forEach(q => { if (ps.ans[q.n]) usedSet.add(ps.ans[q.n]); });
        const exHtml = g.example ? `<div class="ex-pdf-ex" style="margin-top:10px;margin-bottom:0">
          <div><span class="ex-pdf-ex-lbl">例如：</span><span class="hz" lang="zh-Hans">${tokenize(g.example.zh).replace(/\n/g, '<br>')}</span></div>
          ${g.example.py ? `<div class="ex-py" style="font-size:12px;color:var(--cti-muted);margin-top:3px">${esc(g.example.py)}</div>` : ''}
          ${g.example.th ? `<div class="ex-th-tog" style="font-size:12.8px;color:var(--cti-ink-2);margin-top:2px">${esc(g.example.th)}</div>` : ''}
        </div>` : '';
        leftPane = `<div class="ex-cti-pane" style="padding:13px 16px">
          <div class="ex-cti-pane-h"><span>คลังคำ A–F · ข้อ ${esc(g.range)}</span><span style="font-size:12px;color:var(--cti-muted)">${g.exampleKey ? `${esc(g.exampleKey)} ใช้ใน 例如 ด้านล่าง` : 'มีตัวหลอก 1 คำ'}</span></div>
          <div class="ex-cti-bank-list">
            ${Object.entries(g.bank).map(([k, o]) => `<div class="ex-cti-bank-tile${usedSet.has(k) ? ' used' : ''}">
              <span class="ex-bank-k">${k}</span>
              <div style="min-width:0;flex:1">
                <div class="ex-bank-zh hz" lang="zh-Hans">${tokenize(o.zh)}</div>
                <div class="ex-bank-sub ex-py">${esc(o.py)} · ${esc(o.pos)}</div>
                <div class="ex-bank-sub ex-th-tog">${esc(o.th)}</div>
              </div>
            </div>`).join('')}
          </div>
          ${exHtml}
        </div>`;
      } else if (g.kind === 'passage') {
        leftPane = `<div class="ex-cti-pane">
          <div class="ex-cti-pane-h"><span>บทความร่วม · ข้อ ${esc(g.range)}</span><span>แตะคำจีนเปิดดิก 5 ภาษาได้</span></div>
          <div class="ex-cti-passage hz" lang="zh-Hans">${tokenize(g.passage.zh)}</div>
          <div class="ex-cti-tr ex-py"><div class="ex-cti-tr-py">${esc(g.passage.py)}</div></div>
          <div class="ex-cti-tr ex-th-tog">
            <span class="ex-cti-tr-tag">${svg('translate', 'sm')} คำแปลบทความ</span>
            <div class="ex-cti-tr-th">${esc(g.passage.th)}</div>
          </div>
        </div>`;
      } else if (g.kind === 'cloze_sent') {
        let pHtml = tokenize(g.passage.zh);
        u.qs.forEach(q => {
          const picked = ps.ans[q.n];
          const label = picked && g.bank[picked] ? `${picked}. ${g.bank[picked].zh}` : `（${q.n}）`;
          let sCls = 'ex-slot' + (q.n === curQ ? ' active' : '');
          if (ps.rev[q.n]) sCls += picked === q.ans ? ' ok' : (picked ? ' bad' : '');
          pHtml = pHtml.replace(`（${q.n}）`, `<span class="${sCls}" data-ex-goto="${q.n}">${esc(label)}</span>`);
        });
        leftPane = `<div class="ex-cti-pane">
          <div class="ex-cti-pane-h"><span>选句填空 · ข้อ ${esc(g.range)}</span><span>เลือกประโยคด้านขวาเพื่อเติมช่องว่าง</span></div>
          <div class="ex-cti-passage hz" lang="zh-Hans">${pHtml}</div>
          <div class="ex-cti-tr ex-py"><div class="ex-cti-tr-py">${esc(g.passage.py)}</div></div>
          <div class="ex-cti-tr ex-th-tog">
            <span class="ex-cti-tr-tag">${svg('translate', 'sm')} คำแปลบทความ</span>
            <div class="ex-cti-tr-th">${esc(g.passage.th)}</div>
          </div>
        </div>`;
      }

      const rightPane = `<div class="ex-cti-pane">
        <div class="ex-cti-pane-h"><span>โจทย์ข้อ ${esc(g.range)}</span><span>รวม ${u.qs.length} ข้อ</span></div>
        ${u.qs.map(q => {
          const picked = ps.ans[q.n] || '';
          const stemZh = (q.type === 'bank' && picked && g.bank[picked])
            ? q.stem.zh.replace(/（[\s　]*）/g, `（${picked}：${g.bank[picked].zh}）`)
            : (q.stem ? q.stem.zh : '');
          const optsHtml = q.type === 'bank'
            ? renderPracOpts(q, g.bank, ps, 'bank6')
            : q.type === 'cloze_sent'
              ? renderPracOpts(q, g.bank, ps, '')
              : renderPracOpts(q, q.options, ps, '');
          return `<div class="ex-cti-subq${q.n === curQ ? ' active' : ''}" id="exQ_${q.n}">
            <div class="ex-cti-qhead" style="padding-bottom:6px">
              <span class="ex-cti-qnum">ข้อ ${q.n}</span>
              ${qStatBadge(q)}
              <div style="display:flex;gap:6px;margin-left:auto">${peekBtn(q)}${flagBtn(q)}</div>
            </div>
            ${stemZh ? `<div class="ex-stem" style="margin-bottom:4px">
              <div class="ex-cti-stem hz" lang="zh-Hans">${tokenize(stemZh)}</div>
              ${q.stem.py ? `<div class="ex-stem-py ex-py">${esc(q.stem.py)}</div>` : ''}
              ${q.stem.th ? `<div class="ex-stem-th ex-th-tog">${esc(q.stem.th)}</div>` : ''}
            </div>` : ''}
            ${optsHtml}
            ${ps.rev[q.n] ? renderExplanation(q, ps, g) : ''}
          </div>`;
        }).join('')}
      </div>`;
      return `${partBar}<div class="ex-cti-split ${g.kind === 'bank' ? 'bank-split' : 'rev-split'}">${leftPane}${rightPane}</div>`;
    }

    // 4. Reading Single Question (Order 排列顺序 OR Single Reading R2/R3)
    if (u.part.startsWith('R')) {
      const q = u.qs[0];
      if (q.type === 'order') {
        const userAns = ps.ans[q.n] || '';
        const peeked = !!ps.rev[q.n];
        const sents = Object.entries(q.sentences || {}).map(([k, s]) => `<div class="ex-order-sent">
          <span class="ex-order-k">${k}</span>
          <div style="min-width:0;flex:1">
            <div class="ex-order-zh hz" lang="zh-Hans">${tokenize(s.zh)}</div>
            ${s.py ? `<div class="ex-py" style="font-size:12px;color:var(--cti-muted)">${esc(s.py)}</div>` : ''}
            ${s.th ? `<div class="ex-th-tog" style="font-size:13px;color:var(--cti-ink-2)">${esc(s.th)}</div>` : ''}
          </div>
        </div>`).join('');
        const perms = ORDER_PERMS.map(p => {
          let cls = 'ex-cti-opt compact';
          if (peeked) {
            if (p === q.ans) cls += ' right';
            else if (userAns === p) cls += ' wrong';
          } else if (userAns === p) cls += ' sel';
          return `<button type="button" class="${cls}" data-ex-pick="${q.n}:${p}">${p}</button>`;
        }).join('');
        const qCore = `<div class="ex-cti-qhead">
          <span class="ex-cti-qnum">ข้อ ${q.n} · เรียงลำดับประโยค A-B-C</span>
          ${qStatBadge(q)}
          <div style="display:flex;gap:6px;margin-left:auto">${peekBtn(q)}${flagBtn(q)}</div>
        </div>
        <div class="ex-order-list">${sents}</div>
        <div class="ex-order-perms">${perms}</div>`;
        if (peeked) {
          return `${partBar}<div class="ex-cti-split rev-split">
            <div class="ex-cti-pane" id="exQ_${q.n}">${qCore}</div>
            <div class="ex-cti-pane">
              <div class="ex-cti-pane-h"><span>${svg('bulb', 'sm')} เฉลยละเอียด 4 มิติ · ข้อ ${q.n}</span></div>
              ${renderExplanation(q, ps, null)}
            </div>
          </div>`;
        }
        return `${partBar}<div class="ex-cti-center-wrap"><div class="ex-cti-paper" id="exQ_${q.n}">${qCore}</div></div>`;
      }
      const passZh = q.passage ? (ps.rev[q.n] && q.exp && q.exp.cue ? tokenizeWithCue(q.passage.zh, q.exp.cue) : tokenize(q.passage.zh)) : '';
      const qCore = `<div class="ex-cti-qhead">
          <span class="ex-cti-qnum">ข้อ ${q.n}</span>
          ${qStatBadge(q)}
          <div style="display:flex;gap:6px;margin-left:auto">${peekBtn(q)}${flagBtn(q)}</div>
        </div>
        ${q.passage ? `<div class="ex-cti-passage hz" lang="zh-Hans">${passZh}</div>
          <div class="ex-cti-tr ex-py"><div class="ex-cti-tr-py">${esc(q.passage.py)}</div></div>
          <div class="ex-cti-tr ex-th-tog">
            <span class="ex-cti-tr-tag">${svg('translate', 'sm')} คำแปลข้อความ</span>
            <div class="ex-cti-tr-th">${esc(q.passage.th)}</div>
          </div>` : ''}
        ${q.stem ? `<div class="ex-stem" style="margin-bottom:2px">
          <div class="ex-cti-stem hz" lang="zh-Hans">${tokenize(q.stem.zh)}</div>
          <div class="ex-stem-py ex-py">${esc(q.stem.py)}</div>
          <div class="ex-stem-th ex-th-tog">${esc(q.stem.th)}</div>
        </div>` : ''}
        ${renderPracOpts(q, q.options, ps, '')}`;
      if (ps.rev[q.n]) {
        return `${partBar}<div class="ex-cti-split rev-split">
          <div class="ex-cti-pane" id="exQ_${q.n}">${qCore}</div>
          <div class="ex-cti-pane">
            <div class="ex-cti-pane-h"><span>${svg('bulb', 'sm')} เฉลยละเอียด 4 มิติ · ข้อ ${q.n}</span></div>
            ${renderExplanation(q, ps, null)}
          </div>
        </div>`;
      }
      return `${partBar}<div class="ex-cti-center-wrap"><div class="ex-cti-paper" id="exQ_${q.n}">${qCore}</div></div>`;
    }

    // 5. Writing (arrange 完成句子 / pic_write 看图造句 / essay 短文写作)
    const q = u.qs[0];
    const userAns = ps.ans[q.n] || '';
    const zhLen = countZhChars(userAns);
    const minC = q.minChars || 80;
    const okLen = zhLen >= minC;
    if (q.type === 'arrange') {
      const chips = (q.words || []).map((w, i) => `<button type="button" class="ex-arr-chip hz" lang="zh-Hans" data-ex-wchip="${q.n}:${i}">${esc(w)}</button>`).join('');
      const arrCore = `<div class="ex-cti-qhead">
          <span class="ex-cti-qnum">ข้อ ${q.n} · เรียงคำให้เป็นประโยค (完成句子)</span>
          ${qStatBadge(q)}
          <div style="display:flex;gap:6px;margin-left:auto">${peekBtn(q)}${flagBtn(q)}</div>
        </div>
        <div style="font-size:13.5px;color:var(--cti-ink-2)">กดที่กลุ่มคำด้านล่างเพื่อเรียง หรือพิมพ์ประโยคในช่องได้เลย:</div>
        <div class="ex-arr-chips">${chips}</div>
        <input type="text" class="ex-arr-input hz" id="exWrite_${q.n}" data-ex-write="${q.n}" value="${esc(userAns)}" placeholder="พิมพ์หรือคลิกเรียงคำให้เป็นประโยคที่สมบูรณ์...">
        <div class="ex-char-row">
          <span id="exChar_${q.n}">อักษรจีน: <b>${zhLen}</b> ตัว</span>
          <div style="display:flex;gap:6px">
            <button type="button" class="ex-btn sm" data-ex-wclear="${q.n}">${svg('retry', 'sm')} ล้างเรียงใหม่</button>
            <button type="button" class="ex-btn sm" data-ex-copy-w="${q.n}">${svg('copy', 'sm')} คัดลอกส่ง AI</button>
          </div>
        </div>`;
      if (ps.rev[q.n]) {
        return `${partBar}<div class="ex-cti-split rev-split">
          <div class="ex-cti-pane" id="exQ_${q.n}">${arrCore}</div>
          <div class="ex-cti-pane">
            <div class="ex-cti-pane-h"><span>${svg('bulb', 'sm')} เฉลยทางการ & โครงสร้างประโยค · ข้อ ${q.n}</span></div>
            ${renderExplanation(q, ps, null)}
          </div>
        </div>`;
      }
      return `${partBar}<div class="ex-cti-center-wrap"><div class="ex-cti-paper" id="exQ_${q.n}">${arrCore}</div></div>`;
    }
    if (ps.rev[q.n]) {
      const leftPane = `<div class="ex-cti-pane" id="exQ_${q.n}">
        <div class="ex-cti-qhead">
          <span class="ex-cti-qnum">ข้อ ${q.n}</span>
          <div style="display:flex;gap:6px;margin-left:auto">${peekBtn(q)}${flagBtn(q)}</div>
        </div>
        ${q.type === 'pic_write' ? `
          <img class="ex-pic" style="max-height:240px" src="${esc(q.img)}" alt="ภาพประกอบข้อ ${q.n}">
          <div class="ex-word-badge" style="margin-top:0">
            <span class="hz" lang="zh-Hans">${tokenize(q.word.zh)}</span>
            <span class="ex-py" style="font-size:13.5px;color:var(--cti-muted)">${esc(q.word.py)}</span>
            <span class="ex-tag">${esc(q.word.pos)}</span>
          </div>
          <div class="ex-cti-tr ex-th-tog"><div class="ex-cti-tr-th"><b>${esc(q.word.zh)}</b> = ${esc(q.word.th)}</div></div>
        ` : `
          <div class="ex-cti-passage hz" lang="zh-Hans">${tokenize(q.stem.zh)}</div>
          <div class="ex-cti-tr ex-th-tog"><div class="ex-cti-tr-th">${esc(q.stem.th)}</div></div>
        `}
        <textarea class="ex-textarea${q.type === 'essay' ? ' essay' : ''}" style="min-height:${q.type === 'essay' ? '180px' : '110px'}" data-ex-write="${q.n}" placeholder="พิมพ์คำตอบภาษาจีนที่นี่...">${esc(userAns)}</textarea>
        <div class="ex-char-row">
          ${q.type === 'essay'
            ? `<span class="ex-char-pill${okLen ? ' ok' : ''}" id="exChar_${q.n}">อักษรจีน: ${zhLen} / อย่างน้อย ${minC} ตัว ${okLen ? '(ครบเกณฑ์แล้ว)' : ''}</span>`
            : `<span id="exChar_${q.n}">อักษรจีน: <b>${zhLen}</b> ตัว</span>`}
          <button type="button" class="ex-btn sm" data-ex-copy-w="${q.n}">${svg('copy', 'sm')} คัดลอกส่งครู AI ตรวจ</button>
        </div>
      </div>`;
      return `${partBar}<div class="ex-cti-split rev-split">
        ${leftPane}
        <div class="ex-cti-pane">
          <div class="ex-cti-pane-h"><span>${svg('bulb', 'sm')} แนวทางและตัวอย่างคำตอบ · ข้อ ${q.n}</span></div>
          ${renderExplanation(q, ps, null)}
        </div>
      </div>`;
    }

    if (q.type === 'pic_write') {
      return `${partBar}<div class="ex-cti-split pic-split" id="exQ_${q.n}">
        <div class="ex-cti-pane" style="align-items:center">
          <div class="ex-cti-pane-h" style="width:100%"><span>ข้อ ${q.n} · ภาพประกอบและคำกำหนด</span><span>ดูภาพแต่งประโยค</span></div>
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;width:100%">
            <img class="ex-pic" style="max-height:44vh" src="${esc(q.img)}" alt="ภาพประกอบข้อ ${q.n}">
            <div class="ex-word-badge" style="margin-top:0">
              <span class="hz" lang="zh-Hans" style="font-size:26px">${tokenize(q.word.zh)}</span>
              <span class="ex-py" style="font-size:14px;color:var(--cti-muted)">${esc(q.word.py)}</span>
              <span class="ex-tag">${esc(q.word.pos)}</span>
            </div>
            <div class="ex-th-tog" style="font-size:14px;color:var(--cti-ink-2)">ความหมาย: <b>${esc(q.word.th)}</b></div>
          </div>
        </div>
        <div class="ex-cti-pane">
          <div class="ex-cti-pane-h">
            <span>ช่องพิมพ์คำตอบ · ข้อ ${q.n}</span>
            <div style="display:flex;gap:6px">${peekBtn(q)}${flagBtn(q)}</div>
          </div>
          <div style="font-size:14px;color:var(--cti-ink-2)">แต่งประโยคภาษาจีนให้สอดคล้องกับภาพโดยใช้คำว่า「<b class="hz" lang="zh-Hans">${esc(q.word.zh)}</b>」:</div>
          <textarea class="ex-textarea" style="flex:1;min-height:200px" data-ex-write="${q.n}" placeholder="พิมพ์ประโยคภาษาจีนที่นี่...">${esc(userAns)}</textarea>
          <div class="ex-char-row">
            <span id="exChar_${q.n}">อักษรจีน: <b>${zhLen}</b> ตัว</span>
            <button type="button" class="ex-btn sm" data-ex-copy-w="${q.n}">${svg('copy', 'sm')} คัดลอกส่งครู AI ตรวจ</button>
          </div>
        </div>
      </div>`;
    }

    return `${partBar}<div class="ex-cti-center-wrap" style="padding:0">
      <div class="ex-cti-paper full-h" id="exQ_${q.n}">
        <div class="ex-cti-qhead">
          <span class="ex-cti-qnum">ข้อ ${q.n} · เขียนเรียงความสั้น (≥${minC} อักษร)</span>
          <div style="display:flex;gap:6px">${peekBtn(q)}${flagBtn(q)}</div>
        </div>
        <div class="ex-cti-passage hz" lang="zh-Hans">${tokenize(q.stem.zh)}</div>
        <div class="ex-cti-tr ex-py"><div class="ex-cti-tr-py">${esc(q.stem.py)}</div></div>
        <div class="ex-cti-tr ex-th-tog"><span class="ex-cti-tr-tag">${svg('translate', 'sm')} คำแปลโจทย์</span><div class="ex-cti-tr-th">${esc(q.stem.th)}</div></div>
        <textarea class="ex-textarea essay" style="flex:1;min-height:220px" data-ex-write="${q.n}" placeholder="เขียนเรียงความภาษาจีนอย่างน้อย ${minC} ตัวอักษรที่นี่...">${esc(userAns)}</textarea>
        <div class="ex-char-row">
          <span class="ex-char-pill${okLen ? ' ok' : ''}" id="exChar_${q.n}">อักษรจีน: ${zhLen} / อย่างน้อย ${minC} ตัว ${okLen ? '(ครบเกณฑ์แล้ว)' : ''}</span>
          <button type="button" class="ex-btn sm" data-ex-copy-w="${q.n}">${svg('copy', 'sm')} คัดลอกส่งครู AI ตรวจ</button>
        </div>
      </div>
    </div>`;
  }

  function renderCtiPracticeSpeaking(pack, ps) {
    const t = pack.speaking.tasks[curSpk - 1] || pack.speaking.tasks[0];
    if (ps.sRev[t.n]) {
      return renderCtiReviewSpeaking(pack, ps).replace(
        `<span class="ex-cti-qnum">พูดข้อ ${t.n}</span>`,
        `<span class="ex-cti-qnum">พูดข้อ ${t.n}</span><button type="button" class="ex-btn sm on" data-ex-srev="${t.n}">${svg('bulb', 'sm')} ซ่อนสคริปต์/ตัวอย่าง</button>`
      );
    }
    const defTime = fmtSec(t.ansSec);
    const imgsHtml = (t.images && t.images.length) ? `<div class="ex-spk-imgs">
      ${t.images.map((src, idx) => `<figure class="ex-spk-panel"><img src="${esc(src)}" alt="ภาพที่ ${idx + 1}"><figcaption>ภาพที่ ${idx + 1}</figcaption></figure>`).join('')}
    </div>` : '';
    const partBar = `<div class="ex-cti-partbar">
      <b>${svg('mic', 'sm')} 口语 · ฝึกสอบพูดข้อ ${t.n} — <span class="hz" lang="zh-Hans">${esc(t.titleZh)}</span> (${esc(t.titleTh)})</b>
      <span>หน้า ${curSpk} / ${pack.speaking.tasks.length}</span>
    </div>`;
    return `${partBar}<div class="ex-cti-center-wrap">
      <div class="ex-cti-paper" id="exSpk_${t.n}">
        <div class="ex-cti-qhead">
          <span class="ex-cti-qnum">พูดข้อ ${t.n}</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="ex-btn sm" data-ex-clip="${pack.meta.audioSpeaking}" data-ex-start="${t.audio[0]}" data-ex-end="${t.audio[1]}" data-ex-clip-id="spk_${t.n}">
              <span class="ex-clip-ic">${svg('play', 'sm')}</span> ฟังเสียงโจทย์ทางการ
            </button>
            <button type="button" class="ex-btn sm" data-exa-spd title="ปรับความเร็วเสียง (0.75x / 1x / 1.25x)">${audSpeed}x</button>
            <button type="button" class="ex-btn sm" data-ex-srev="${t.n}">${svg('bulb', 'sm')} เปิดสคริปต์และตัวอย่าง</button>
          </div>
        </div>
        <div class="ex-cti-passage hz" lang="zh-Hans">${tokenize(t.prompt.zh)}</div>
        <div class="ex-cti-tr ex-py"><div class="ex-cti-tr-py">${esc(t.prompt.py)}</div></div>
        <div class="ex-cti-tr ex-th-tog"><span class="ex-cti-tr-tag">${svg('translate', 'sm')} คำแปลโจทย์</span><div class="ex-cti-tr-th">${esc(t.prompt.th)}</div></div>
        ${imgsHtml}
        <div class="ex-rec-card" id="exSpkRec_${t.n}" data-def-time="${defTime}">
          <div class="ex-rec-top">
            ${t.prepSec ? `<button type="button" class="ex-btn sm" data-spk-prep="${t.n}">${svg('clock', 'sm')} เตรียมตัว (${fmtSec(t.prepSec)})</button>` : ''}
            <button type="button" class="ex-btn primary sm" data-spk-rec="${t.n}">${svg('mic', 'sm')} เริ่มอัดเสียง (${fmtSec(t.ansSec)})</button>
            <button type="button" class="ex-btn danger sm" data-spk-stop="${t.n}" hidden>${svg('stop', 'sm')} หยุด</button>
            <span class="ex-rec-time" style="margin-left:auto" data-spk-time>${defTime}</span>
          </div>
          <div style="font-size:12.5px;color:var(--cti-muted)" data-spk-status>พร้อมฝึกพูด กดปุ่มเริ่มเพื่อฟังเสียงสัญญาณและจับเวลา</div>
          <div id="exSpkPlay_${t.n}"></div>
        </div>
        <textarea class="ex-textarea" style="min-height:82px" data-ex-snote="${t.n}" placeholder="จดคีย์เวิร์ดหรือร่างบทพูดภาษาจีนของคุณที่นี่...">${esc(ps.sNotes[t.n] || '')}</textarea>
        <div class="ex-char-row">
          <span>จดคีย์เวิร์ดสั้น ๆ แล้วฝึกพูดออกเสียงจริง</span>
          <button type="button" class="ex-btn sm" data-ex-copy-s="${t.n}">${svg('copy', 'sm')} คัดลอกบทพูดส่งครู AI ตรวจ</button>
        </div>
      </div>
    </div>`;
  }

  function renderCtiPractice(cat, pack) {
    const st = eStore();
    const ps = pStore(cat.id);
    const stats = calcStats(pack, ps);
    const szCls = `fs-${st.sz || 'md'}`;
    const showPy = !!st.py;
    const showTh = !!st.th;
    const rootCls = `ex ex-cbt ex-cti ${szCls}${showPy ? '' : ' no-py'}${showTh ? '' : ' no-th'} is-practice`;
    const isFs = !!document.fullscreenElement;

    const sp = examSpec(pack);
    const allUnits = getAllWrittenUnits(pack);
    const wrongQs = pack.written.questions.filter(q => ps.wrong[q.n]);
    const activeSecId = curQ <= sp.secL.end ? 'L' : curQ <= sp.secR.end ? 'R' : 'W';

    const topBar = `<header class="ex-cti-top">
      <div class="ex-top-brand">
        <button type="button" class="ex-tbtn" data-ex-shelf="1" title="ออกจากห้องซ้อม">${svg('exit', 'sm')} ออก</button>
        <span class="ex-top-code" title="${esc(pack.meta.titleZh)}">${esc(pack.meta.code)}</span>
        ${renderFmtPill(false)}
      </div>
      <nav class="ex-sec-nav" aria-label="หมวดข้อสอบ">
        <button type="button" class="ex-sec-btn${curTab === 'written' && activeSecId === 'L' ? ' on' : ''}" data-ex-sec="L">${svg('headphones', 'sm')} ${sp.secL.short} ${sp.secL.range}</button>
        <button type="button" class="ex-sec-btn${curTab === 'written' && activeSecId === 'R' ? ' on' : ''}" data-ex-sec="R">${svg('book', 'sm')} ${sp.secR.short} ${sp.secR.range}</button>
        <button type="button" class="ex-sec-btn${curTab === 'written' && activeSecId === 'W' ? ' on' : ''}" data-ex-sec="W">${svg('edit', 'sm')} ${sp.secW.short} ${sp.secW.range}</button>
        ${sp.hasSpeaking ? `<button type="button" class="ex-sec-btn${curTab === 'speaking' ? ' on' : ''}" data-ex-tab="speaking">${svg('mic', 'sm')} 口语 1–${pack.speaking.tasks.length}</button>` : ''}
        <button type="button" class="ex-sec-btn${curTab === 'wrong' ? ' on' : ''}" data-ex-tab="wrong">${svg('flag', 'sm')} 错题本 <span class="ex-sec-cnt">${stats.wrongCount}</span></button>
      </nav>
      <div class="ex-cti-right">
        <div class="ex-mode-pill" role="group">
          <button type="button" class="on" data-ex-mode="exam">ซ้อมสอบ</button>
          <button type="button" data-ex-mode="review">ตรวจเฉลย</button>
        </div>
        ${renderFsPill(false)}
        <button type="button" class="ex-tbtn${showPy ? ' on' : ''}" data-ex-tog="py" title="เปิด/ปิดพินอิน (ช่วยฝึก/สอน)">${svg(showPy ? 'eye' : 'eyeOff', 'sm')} พินอิน</button>
        <button type="button" class="ex-tbtn${showTh ? ' on' : ''}" data-ex-tog="th" title="เปิด/ปิดคำแปลไทย (ช่วยฝึก/สอน)">${svg('translate', 'sm')} ไทย</button>
        ${curTab === 'written' ? `<div class="ex-timer${timerRunning ? ' running' : ''}${timerSec <= 180 ? ' low' : ''}" id="exTimerPill">
          ${svg('clock', 'sm')}
          <span id="exTimerTxt">${fmtSec(timerSec)}</span>
          <button type="button" data-ex-timer-tog aria-label="เริ่ม/หยุดจับเวลา">${svg(timerRunning ? 'pause' : 'play', 'sm')}</button>
          <button type="button" data-ex-timer-cycle title="สลับเวลา (${sp.totalMin}/${sp.secL.min}/${sp.secR.min}/${sp.secW.min} นาที)">${svg('retry', 'sm')}</button>
        </div>` : ''}
        <button type="button" class="ex-tbtn ic-only" data-ex-fs="1" title="${isFs ? 'ออกจากเต็มจอ' : 'ขยายเต็มจอ'}">${svg(isFs ? 'shrink' : 'expand', 'sm')}</button>
        <button type="button" class="ex-tbtn submit" data-ex-submit="1" data-ex-cnt="submit">${svg('check', 'sm')} ส่ง (${stats.answered}/${stats.totalObj})</button>
      </div>
    </header>`;

    let stageHtml = '', numLabel = '', numCells = '', prevDisabled = false, nextDisabled = false, flagQ = curQ, canFlag = true;
    let navLeft = `<span data-ex-cnt="nav" style="font-weight:700">ตอบแล้ว ${stats.answered}/${stats.totalObj} ข้อ · เขียน ${stats.wDone}/${stats.writeTotal}</span>`;

    if (curTab === 'speaking') {
      stageHtml = renderCtiPracticeSpeaking(pack, ps);
      numLabel = 'สอบพูด (5 ข้อ)';
      numCells = pack.speaking.tasks.map(t => `<button type="button" class="ex-cti-num${curSpk === t.n ? ' cur' : ''}${spkBlobs[t.n] ? ' ok' : ''}" data-ex-spk="${t.n}">${t.n}</button>`).join('');
      prevDisabled = curSpk <= 1;
      nextDisabled = curSpk >= pack.speaking.tasks.length;
      canFlag = false;
      navLeft = `<span style="font-weight:700">口语 · ข้อพูดที่ ${curSpk}/${pack.speaking.tasks.length}</span>`;
    } else if (curTab === 'wrong') {
      if (!wrongQs.length) {
        stageHtml = `<div class="ex-cti-center-wrap"><div class="ex-empty">
          ${svg('check', 'lg')}
          <b>สมุดข้อผิด (错题本) ยังว่างอยู่</b>
          <p style="margin:0 0 16px;font-size:13.5px">ข้อที่ตอบผิดหรือปักธงไว้จะถูกเก็บเข้ามาที่นี่เพื่อทบทวนแยกเฉพาะข้อ</p>
          <button type="button" class="ex-cti-btn blue" data-ex-tab="written">${svg('back', 'sm')} กลับไปหน้าซ้อมสอบ</button>
        </div></div>`;
        numLabel = '错题本 (0 ข้อ)';
        prevDisabled = true; nextDisabled = true; canFlag = false;
        navLeft = '<span>ไม่มีรายการค้างทบทวน</span>';
      } else {
        if (curWrongIdx >= wrongQs.length) curWrongIdx = 0;
        const wq = wrongQs[curWrongIdx];
        const wUnit = allUnits.find(u => wq.n >= u.startN && wq.n <= u.endN) || { id: 'q' + wq.n, part: wq.part, group: null, qs: [wq], startN: wq.n, endN: wq.n };
        curQ = wq.n; flagQ = wq.n;
        stageHtml = renderCtiReviewUnit(pack, ps, wUnit, curWrongIdx, wrongQs.length);
        numLabel = `错题本 (${wrongQs.length} ข้อ)`;
        numCells = wrongQs.map((q, idx) => `<button type="button" class="ex-cti-num bad${idx === curWrongIdx ? ' cur' : ''}" data-ex-widx="${idx}">${q.n}</button>`).join('');
        prevDisabled = curWrongIdx <= 0;
        nextDisabled = curWrongIdx >= wrongQs.length - 1;
        const words = collectWordsFromQuestions(wrongQs);
        navLeft = `<div style="display:flex;gap:6px;flex-wrap:wrap">
          ${words.length ? `<button type="button" class="ex-btn ok sm" data-ex-flash="wrong">${svg('cards', 'sm')} แฟลชการ์ดข้อผิด (${words.length})</button>` : ''}
          <button type="button" class="ex-btn sm" data-ex-clear-wrong="1">${svg('trash', 'sm')} ล้างทั้งหมด</button>
        </div>`;
      }
    } else {
      const uIdx = strictUnitIdxForQ(allUnits, curQ);
      const u = allUnits[uIdx] || allUnits[0];
      stageHtml = renderCtiPracticeUnit(pack, ps, u, uIdx, allUnits.length);
      const secObj = sp.secs.find(s => s.id === activeSecId) || sp.secs[0];
      const secQs = pack.written.questions.filter(q => q.n >= secObj.start && q.n <= secObj.end);
      numLabel = `${secObj.short} (${secObj.range})`;
      numCells = secQs.map(q => {
        const a = ps.ans[q.n];
        const isCur = u && q.n >= u.startN && q.n <= u.endN;
        let cls = 'ex-cti-num';
        if (!isWritingQ(q)) {
          if (ps.rev[q.n]) {
            if (a && a === q.ans) cls += ' ok';
            else if (a && a !== q.ans) cls += ' bad';
          } else if (a) {
            cls += ' ans';
          }
        } else if (String(a || '').trim() || (ps.paperDone && ps.paperDone[q.n])) {
          cls += ' ans';
        }
        if (isCur) cls += ' cur';
        if (ps.wrong[q.n]) cls += ' flag';
        return `<button type="button" class="${cls}" data-ex-goto="${q.n}">${q.n}</button>`;
      }).join('');
      prevDisabled = uIdx <= 0;
      nextDisabled = uIdx >= allUnits.length - 1;
    }

    const masterSrc = curTab === 'speaking' ? (pack.meta && pack.meta.audioSpeaking) : (pack.meta && pack.meta.audioWritten);
    const showMasterAud = !!masterSrc && ((curTab === 'written' && activeSecId === 'L') || curTab === 'speaking');
    const masterLbl = curTab === 'speaking' ? 'เสียงสอบพูดเต็มชุด' : 'เสียงฟังเต็มชุด';
    const isCurAud = audSrc === masterSrc && isFinite(aud.duration) && aud.duration > 0;
    const curPct = isCurAud ? Math.max(0, Math.min(100, (aud.currentTime / aud.duration) * 100)) : 0;
    const masterAudHtml = showMasterAud ? `<div class="ex-master-aud" data-ex-aud-src="${esc(masterSrc)}">
      <button type="button" class="ex-master-play" data-exa-play aria-label="เล่น/หยุดเสียงเต็มชุด">${svg(isCurAud && !aud.paused ? 'pause' : 'play', 'sm')}</button>
      <span style="font-weight:700;white-space:nowrap;color:var(--cti-ink)">${svg('headphones', 'sm')} ${masterLbl}</span>
      <input type="range" class="ex-master-seek" data-exa-seek min="0" max="1000" value="${Math.round(curPct * 10)}" style="--fill:${curPct.toFixed(2)}%" aria-label="เลื่อนเสียง">
      <span class="ex-master-time" data-exa-time>${isCurAud ? `${fmtSec(aud.currentTime)} / ${fmtSec(aud.duration)}` : '0:00 / --:--'}</span>
      <button type="button" class="ex-btn sm" data-exa-spd title="ความเร็วเสียง">${audSpeed}x</button>
    </div>` : '';

    const curFlag = canFlag && !!ps.wrong[flagQ];
    const bottomDock = `<footer class="ex-cti-bot">
      ${masterAudHtml}
      <div class="ex-cti-numbar">
        <span style="font-size:12px;font-weight:700;color:var(--cti-ink);white-space:nowrap">${esc(numLabel)}</span>
        <div class="ex-cti-nums">${numCells}</div>
        <div class="ex-legend" style="flex:none">
          <span><i></i> ยังไม่ทำ</span>
          <span><i class="ans" style="background:var(--cti-blue-2);border-color:var(--cti-blue-2)"></i> ตอบแล้ว</span>
          <span><i class="flag"></i> 错题本</span>
        </div>
      </div>
      <div class="ex-cti-nav">
        <div class="ex-cti-nav-l">${navLeft}</div>
        <div class="ex-cti-nav-c">
          <button type="button" class="ex-cti-btn" data-ex-cti-prev="1"${prevDisabled ? ' disabled' : ''}>${svg('back', 'sm')} ข้อก่อนหน้า</button>
          ${canFlag ? `<button type="button" class="ex-cti-btn${curFlag ? ' flag-on' : ''}" data-ex-bm="${flagQ}">${svg('flag', 'sm')} ${curFlag ? 'ปักธงแล้ว' : 'ปักธงข้อนี้'}</button>` : ''}
          <button type="button" class="ex-cti-btn blue" data-ex-cti-next="1"${nextDisabled ? ' disabled' : ''}>ข้อถัดไป ${svg('next', 'sm')}</button>
        </div>
        <div class="ex-cti-nav-r">
          <button type="button" class="ex-cti-btn red" data-ex-submit="1">${svg('check', 'sm')} ส่งข้อสอบ</button>
        </div>
      </div>
    </footer>`;

    return `<div class="${rootCls}" id="exPaper">
      ${topBar}
      <main class="ex-cti-main" id="exStage">${stageHtml}</main>
      ${bottomDock}
    </div>`;
  }

  /* =====================================================================
     AUTHENTIC 2-COLUMN PRINTED PDF PAPER EXAM (纸考) + OMR BUBBLE CARD (答题卡)
     Supports all 3 modes cleanly:
       - 'strict': 100% Pure Chinese, 2-col PDF booklet, locked sections, 5-min OMR transfer
       - 'exam':   Practice/Teaching Paper mode, free jump, audio clips/speed, peek, dict
       - 'review': Full Thai translations, script toggle, green/red OMR, expandable 4-part exp
     ===================================================================== */
  function renderPaperOmr(pack, ps, mode) {
    const isStrict = mode === 'strict';
    const isRev = mode === 'review';
    const sp = examSpec(pack);
    const qs = pack.written.questions;
    const showSec = id => isStrict ? (strictSec === id) : (curSec === 'ALL' || curSec === id);

    const rowHtml = q => {
      const g = q.group ? pack.written.groups[q.group] : null;
      const letters = q.type === 'tf'
        ? ['T', 'F']
        : q.type === 'order'
          ? ORDER_PERMS
          : (q.options ? Object.keys(q.options) : (g && g.bank ? Object.keys(g.bank) : ['A', 'B', 'C', 'D']));
      const extraCls = q.type === 'order' ? ' perm' : (q.type === 'tf' ? ' tf' : '');
      const a = ps.ans[q.n] || '';
      const peek = !isStrict && (isRev || ps.rev[q.n]);
      const fl = !!ps.wrong[q.n];
      const bubs = letters.map(k => {
        let cls = 'ex-omr-bub' + extraCls;
        if (peek) {
          if (a === k && k === q.ans) cls += ' ok';
          else if (a === k && k !== q.ans) cls += ' bad';
          else if (k === q.ans) cls += ' key';
        } else if (a === k) {
          cls += ' sel';
        }
        const lbl = q.type === 'tf' ? (k === 'T' ? '对' : '错') : k;
        return `<button type="button" class="${cls}" data-ex-pick="${q.n}:${k}" title="${isStrict ? `第 ${q.n} 题 ${lbl}` : `ข้อ ${q.n} เลือก ${lbl}`}">${lbl}</button>`;
      }).join('');
      return `<div class="ex-omr-row${curQ === q.n ? ' cur' : ''}">
        <button type="button" class="ex-omr-num${fl ? ' flag' : ''}" data-ex-omr-jump="${q.n}" title="${isStrict ? `跳转至第 ${q.n} 题` : `เลื่อนไปข้อ ${q.n}`}">${q.n}</button>
        <div class="ex-omr-bubs">${bubs}</div>
      </div>`;
    };

    const secsHtml = [];
    if (showSec('L')) {
      const lQs = qs.filter(q => q.n >= sp.secL.start && q.n <= sp.secL.end);
      secsHtml.push(`<div class="ex-omr-sec">
        <div class="ex-omr-sec-t">${isStrict ? `${sp.secL.title}（${sp.secL.range}）` : `${sp.secL.title} · ฟัง (${sp.secL.range})`}</div>
        ${lQs.map(rowHtml).join('')}
      </div>`);
    }
    if (showSec('R')) {
      const rQs = qs.filter(q => q.n >= sp.secR.start && q.n <= sp.secR.end);
      secsHtml.push(`<div class="ex-omr-sec">
        <div class="ex-omr-sec-t">${isStrict ? `${sp.secR.title}（${sp.secR.range}）` : `${sp.secR.title} · อ่าน (${sp.secR.range})`}</div>
        ${rQs.map(rowHtml).join('')}
      </div>`);
    }
    if (showSec('W')) {
      const wQs = qs.filter(q => q.n >= sp.secW.start && q.n <= sp.secW.end);
      const wBtns = wQs.map(q => {
        const done = String(ps.ans[q.n] || '').trim().length > 0 || (ps.paperDone && ps.paperDone[q.n]);
        return `<button type="button" class="ex-omr-wbtn${done ? ' done' : ''}" data-ex-omr-jump="${q.n}">${isStrict ? `第${q.n}题` : `ข้อ ${q.n}`}</button>`;
      }).join('');
      secsHtml.push(`<div class="ex-omr-sec">
        <div class="ex-omr-sec-t">${isStrict ? `${sp.secW.title}（${sp.secW.range}）` : `${sp.secW.title} · เขียน (${sp.secW.range})`}</div>
        <div class="ex-omr-wgrid">${wBtns}</div>
      </div>`);
    }

    const stats = calcStats(pack, ps);
    let headStat = '';
    if (isStrict) {
      const so = strictSecObj(pack);
      const sQs = qs.filter(q => q.n >= so.start && q.n <= so.end);
      const cnt = sQs.filter(q => !isWritingQ(q) ? !!ps.ans[q.n] : (String(ps.ans[q.n] || '').trim().length > 0 || (ps.paperDone && ps.paperDone[q.n]))).length;
      headStat = strictSec === 'W' ? `已作答 ${cnt}/${sQs.length}` : `已涂 ${cnt}/${sQs.length}`;
    } else if (isRev) {
      headStat = `ถูก ${stats.correct}/${stats.totalObj} (${stats.pct}%)`;
    } else {
      headStat = `ฝนแล้ว ${stats.answered}/${stats.totalObj}`;
    }

    return `<aside class="ex-omr" id="exOmr" aria-label="${isStrict ? '答题卡' : 'กระดาษคำตอบ OMR'}">
      <div class="ex-omr-h">
        <div>
          <b>${svg('grid', 'sm')} ${isStrict ? '答题卡（OMR）' : 'กระดาษคำตอบ (答题卡)'}</b>
          <div><small data-ex-cnt="omr">${esc(headStat)}</small></div>
        </div>
        <button type="button" class="ex-btn sm" data-ex-omr-tog="1" title="${isStrict ? '隐藏答题卡' : 'พับเก็บกระดาษคำตอบ'}">${svg('close', 'sm')}</button>
      </div>
      <div class="ex-omr-body">${secsHtml.join('')}</div>
      <div class="ex-omr-foot">
        <div class="ex-legend">
          <span><i></i> ${isStrict ? '未涂' : 'ยังไม่ฝน'}</span>
          ${isRev
            ? `<span><i class="ok"></i> ถูก</span><span><i class="bad"></i> ผิด</span>`
            : `<span><i style="background:var(--pdf-omr-fill);border-color:var(--pdf-omr-fill)"></i> ${isStrict ? '已涂' : 'ฝนแล้ว'}</span>`}
          <span><i class="flag"></i> ${isStrict ? '标记' : '错题本'}</span>
        </div>
        ${!isStrict ? `<div style="font-size:11px;color:var(--pdf-muted)">คลิกวงกลมเพื่อฝนคำตอบ หรือคลิกเลขข้อเพื่อเลื่อนไปดูโจทย์</div>` : `<div style="font-size:11px;color:var(--pdf-muted)">点击选项圆圈填涂答案，点击题号跳转对应试题</div>`}
      </div>
    </aside>`;
  }

  function renderPaperCover(pack, isStrict) {
    const cov = (pack && pack.meta && pack.meta.cover) || null;
    if (!cov) return '';
    const notesHtml = (cov.notices || []).map(ln => {
      const isSub = /^[1-9][．.]/.test(ln.trim());
      return `<div class="${isSub ? 'sub-line' : ''}">${esc(ln)}</div>`;
    }).join('');
    return `<article class="ex-pdf-sheet cover-page" lang="zh-Hans">
      <div class="ex-pdf-cover-frame">
        <div class="ex-pdf-agency">
          <span class="ex-pdf-agency-mark">${pack.meta.system === '2.0' ? '汉' : '语'}</span>
          <div class="ex-pdf-agency-txt">
            <b>${esc(cov.agencyZh)}</b>
            <small>${esc(cov.agencyEn)}</small>
          </div>
        </div>
        <h2 class="ex-pdf-cov-title">${esc(cov.examTitleZh)}</h2>
        <div class="ex-pdf-cov-lv">${esc(cov.levelTitleZh)}</div>
        <div class="ex-pdf-cov-sub">${esc(cov.subTitleZh)}</div>
        <div class="ex-pdf-cov-note-h">注　　意</div>
        <div class="ex-pdf-cov-notes">${notesHtml}</div>
        <div class="ex-pdf-cov-foot">
          <span>${esc(cov.originZh)}</span>
          <span>${esc(cov.publisherZh)}</span>
        </div>
      </div>
    </article>`;
  }

  function renderPaperExample(ex, isStrict) {
    if (!ex) return '';
    const zhR = s => isStrict ? esc(s) : tokenize(s);
    const star = `<span class="ex-pdf-star">${svg('star', 'sm')}</span>`;
    if (ex.kind === 'tf' && Array.isArray(ex.items)) {
      return `<div class="ex-pdf-ex">
        ${ex.items.map((it, idx) => `<div style="${idx > 0 ? 'margin-top:10px' : ''}">
          <div>${idx === 0 ? '<span class="ex-pdf-ex-lbl">例如：</span>' : '<span style="display:inline-block;width:3em"></span>'}<span class="hz" lang="zh-Hans">${zhR((it.script && it.script[0] && it.script[0].zh) || '')}</span></div>
          ${!isStrict && it.script && it.script[0] && it.script[0].th ? `<div class="ex-th-tog" style="font-family:var(--ui);font-size:12.5px;color:var(--pdf-muted);padding-left:3em">${esc(it.script[0].th)}</div>` : ''}
          <div class="ex-pdf-ex-row" style="padding-left:3em">
            <span class="hz" lang="zh-Hans">${star}${zhR(it.stem.zh)}</span>
            <span class="ex-pdf-ex-ans">（ ${it.ans === 'T' ? svg('tick', 'sm') : svg('xmark', 'sm')} ）</span>
          </div>
        </div>`).join('')}
      </div>`;
    }
    if (ex.kind === 'mcq') {
      const lines = (ex.script || []).map((l, idx) => `<div style="${idx > 0 ? 'padding-left:3em' : ''}">
        ${idx === 0 ? '<span class="ex-pdf-ex-lbl">例如：</span>' : ''}<span class="hz" lang="zh-Hans">${esc(l.sp)}：${zhR(l.zh)}</span>
        ${!isStrict && l.th ? `<div class="ex-th-tog" style="font-family:var(--ui);font-size:12px;color:var(--pdf-muted);margin-left:1.5em">${esc(l.th)}</div>` : ''}
      </div>`).join('');
      const pass = ex.passage ? `<div><span class="ex-pdf-ex-lbl">例如：</span><span class="hz" lang="zh-Hans">${zhR(ex.passage.zh)}</span>
        ${!isStrict && ex.passage.th ? `<div class="ex-th-tog" style="font-family:var(--ui);font-size:12.5px;color:var(--pdf-muted);padding-left:3em">${esc(ex.passage.th)}</div>` : ''}
      </div>` : '';
      const stem = ex.stem ? `<div style="padding-left:2.4em;margin-top:4px" class="hz" lang="zh-Hans">${star}${zhR(ex.stem.zh)}</div>` : '';
      const opts = Object.entries(ex.options || {}).map(([k, o]) => `<span><b>${k}</b> <span class="hz" lang="zh-Hans">${zhR(o.zh)}</span>${k === ex.ans ? ` <span class="ex-pdf-ex-ans" style="color:var(--ex-ok)">${svg('tick', 'sm')}</span>` : ''}</span>`).join('');
      return `<div class="ex-pdf-ex">${lines}${pass}${stem}<div class="ex-pdf-ex-opts">${opts}</div></div>`;
    }
    if (ex.kind === 'order') {
      const entries = Object.entries(ex.sentences || {});
      return `<div class="ex-pdf-ex">
        ${entries.map(([k, s], idx) => `<div class="ex-pdf-ex-row" style="${idx > 0 ? 'padding-left:3em' : ''}">
          <span>${idx === 0 ? '<span class="ex-pdf-ex-lbl">例如：</span>' : ''}<b>${k}</b> <span class="hz" lang="zh-Hans">${zhR(s.zh)}</span></span>
          ${idx === entries.length - 1 ? `<span class="ex-pdf-ex-ul">${esc(ex.ans.split('').join(' '))}</span>` : ''}
        </div>`).join('')}
      </div>`;
    }
    if (ex.kind === 'arrange') {
      return `<div class="ex-pdf-ex">
        <div><span class="ex-pdf-ex-lbl">例如：</span><span class="hz" lang="zh-Hans">${(ex.words || []).map(w => esc(w)).join('　　')}</span></div>
        <div style="padding-left:3em;margin-top:6px"><span class="ex-pdf-ex-ul hz" lang="zh-Hans" style="min-width:240px;letter-spacing:.04em">${zhR(ex.ans)}</span></div>
        ${!isStrict && ex.ansTh ? `<div class="ex-th-tog" style="font-family:var(--ui);font-size:12.5px;color:var(--pdf-muted);padding-left:3em;margin-top:3px">${esc(ex.ansTh)}</div>` : ''}
      </div>`;
    }
    if (ex.kind === 'pic_write') {
      return `<div class="ex-pdf-ex">
        <div class="ex-pdf-ex-w2">
          <span class="ex-pdf-ex-lbl">例如：</span>
          ${ex.img ? `<img src="${esc(ex.img)}" alt="${esc(ex.word && ex.word.zh || '')}">` : ''}
          <span class="hz" lang="zh-Hans" style="font-size:calc(17px * var(--cti-fs));font-weight:700">${zhR(ex.word && ex.word.zh || '')}</span>
          <span class="ex-pdf-ex-ul hz" lang="zh-Hans" style="min-width:210px;letter-spacing:.04em">${zhR(ex.ans)}</span>
        </div>
        ${!isStrict && ex.ansTh ? `<div class="ex-th-tog" style="font-family:var(--ui);font-size:12.5px;color:var(--pdf-muted);margin-top:4px">${esc(ex.ansTh)}</div>` : ''}
      </div>`;
    }
    return '';
  }

  function renderPaperQuestion(pack, q, ps, group, mode) {
    const sp = examSpec(pack);
    const isV2 = sp.isV2;
    const isStrict = mode === 'strict';
    const isRev = mode === 'review';
    const isPeek = !isStrict && (isRev || !!ps.rev[q.n]);
    const isExpOpen = isRev ? (paperExpAll || paperExpSet.has(q.n)) : (!isStrict && !!ps.rev[q.n]);
    const userAns = ps.ans[q.n] || '';
    const fl = !!ps.wrong[q.n];
    const isRight = !isWritingQ(q) && userAns && userAns === q.ans;
    const isWrong = !isWritingQ(q) && userAns && userAns !== q.ans;
    const zhRender = s => isStrict ? esc(s) : tokenize(s);
    const star = `<span class="ex-pdf-star">${svg('star', 'sm')}</span>`;

    // Writing (arrange / pic_write / essay)
    if (isWritingQ(q)) {
      const zhLen = countZhChars(userAns);
      const minC = q.minChars || 80;
      const okLen = zhLen >= minC;
      const pDone = !!(ps.paperDone && ps.paperDone[q.n]);
      const spanCls = (q.type === 'essay' || isExpOpen) ? ' span2' : '';

      const headActs = isStrict
        ? `<button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')} ${fl ? '已标记' : '标记'}</button>`
        : `${isRev
            ? `<button type="button" class="ex-btn sm${isExpOpen ? ' on' : ''}" data-ex-pexp="${q.n}">${svg('bulb', 'sm')} ${isExpOpen ? 'พับเฉลย' : 'แนวทาง & ตัวอย่าง'}</button>`
            : `<button type="button" class="ex-btn sm${ps.rev[q.n] ? ' on' : ''}" data-ex-rev="${q.n}">${svg('bulb', 'sm')} ${ps.rev[q.n] ? 'ซ่อนแนวทาง' : 'ดูแนวทาง'}</button>`}
           <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')}</button>`;

      if (q.type === 'arrange') {
        const arrBadge = isPeek ? renderRevQStatus(q, ps) : '';
        const chips = (q.words || []).map((w, i) => `<button type="button" class="ex-arr-chip hz" lang="zh-Hans" data-ex-wchip="${q.n}:${i}">${esc(w)}</button>`).join('');
        return `<div class="ex-pdf-q${spanCls}" id="exPQ_${q.n}">
          <div class="ex-pdf-qh">
            <span class="ex-pdf-qno">${q.n}. ${arrBadge}</span>
            <div class="ex-pdf-qacts">${headActs}</div>
          </div>
          <div class="ex-arr-chips">${chips}</div>
          <input type="text" class="ex-arr-input hz" id="exWrite_${q.n}" data-ex-write="${q.n}" value="${esc(userAns)}" placeholder="${isStrict ? '请将上方词语连成完整句子...' : 'คลิกคำด้านบนหรือพิมพ์เรียงประโยค...'}">
          <div class="ex-char-row">
            <label class="ex-pdf-paperchk">
              <input type="checkbox" data-ex-pdone="${q.n}"${pDone ? ' checked' : ''}>
              <span>${isStrict ? '已在外部答题纸手写' : 'เขียนลงกระดาษจริงแล้ว'}</span>
            </label>
            <button type="button" class="ex-btn sm" data-ex-wclear="${q.n}">${svg('retry', 'sm')} ${isStrict ? '清空' : 'ล้าง'}</button>
            ${!isStrict ? `<button type="button" class="ex-btn sm" data-ex-copy-w="${q.n}">${svg('copy', 'sm')} คัดลอกส่ง AI</button>` : ''}
          </div>
          ${isExpOpen ? renderExplanation(q, ps, null) : ''}
        </div>`;
      }

      const promptHtml = q.type === 'pic_write'
        ? `<div class="ex-pdf-w2-item">
             <img src="${esc(q.img)}" alt="${isStrict ? `第 ${q.n} 题` : `ภาพข้อ ${q.n}`}">
             <div style="min-width:0;display:flex;flex-direction:column;gap:3px">
               <span class="ex-pdf-w2-word hz" lang="zh-Hans">${zhRender(q.word.zh)}</span>
               ${!isStrict ? `<span class="ex-py" style="font-size:12px;color:var(--pdf-muted);font-family:var(--ui)">${esc(q.word.py)} · ${esc(q.word.pos)}</span><span class="ex-th-tog" style="font-size:12.5px;color:var(--pdf-ink-2);font-family:var(--ui)">${esc(q.word.th)}</span>` : ''}
             </div>
           </div>`
        : `<div class="ex-pdf-stem hz" lang="zh-Hans">${zhRender(q.stem.zh)}</div>
           ${!isStrict ? `<div class="ex-py" style="font-size:12px;color:var(--pdf-muted);font-family:var(--ui)">${esc(q.stem.py)}</div><div class="ex-th-tog" style="font-size:13px;color:var(--pdf-ink-2);font-family:var(--ui)">${esc(q.stem.th)}</div>` : ''}`;

      return `<div class="ex-pdf-q${spanCls}" id="exPQ_${q.n}">
        <div class="ex-pdf-qh">
          <span class="ex-pdf-qno">${q.n}.</span>
          <div class="ex-pdf-qacts">${headActs}</div>
        </div>
        ${promptHtml}
        <textarea class="ex-pdf-grid-ta${q.type === 'essay' ? ' essay' : ''}" data-ex-write="${q.n}" placeholder="${isStrict ? (q.type === 'essay' ? '请在此输入不少于80字的短文（或使用纸笔作答后勾选下方已手写）...' : '请用所给词语造句...') : (q.type === 'essay' ? 'พิมพ์เรียงความภาษาจีนที่นี่ (หรือเขียนลงกระดาษจริงแล้วติ๊กด้านล่าง)...' : 'พิมพ์ประโยคภาษาจีนที่นี่...')}">${esc(userAns)}</textarea>
        <div class="ex-char-row">
          ${q.type === 'essay'
            ? `<span class="ex-char-pill${okLen ? ' ok' : ''}" id="exChar_${q.n}">${isStrict ? `当前字数：${zhLen} / 80 字${okLen ? '（已达要求）' : ''}` : `อักษรจีน: ${zhLen} / ${minC} ตัว`}</span>`
            : `<span id="exChar_${q.n}">${isStrict ? `当前字数：<b>${zhLen}</b> 字` : `อักษรจีน: <b>${zhLen}</b> ตัว`}</span>`}
          <label class="ex-pdf-paperchk">
            <input type="checkbox" data-ex-pdone="${q.n}"${pDone ? ' checked' : ''}>
            <span>${isStrict ? '已在外部答题纸手写完成' : 'เขียนลงกระดาษจริงข้างนอกแล้ว'}</span>
          </label>
          ${!isStrict ? `<button type="button" class="ex-btn sm" data-ex-copy-w="${q.n}">${svg('copy', 'sm')} คัดลอกส่ง AI</button>` : ''}
        </div>
        ${isExpOpen ? renderExplanation(q, ps, null) : ''}
      </div>`;
    }

    // Objective Questions (tf / mcq / bank / order / cloze_sent)
    const fmtAnsKey = v => q.type === 'tf' ? (v === 'T' ? '对 (ถูก)' : '错 (ผิด)') : v;
    const statusBadge = isPeek
      ? (isRight
          ? `<span class="ex-tag ok">${svg('check', 'sm')} ถูก (${esc(fmtAnsKey(q.ans))})</span>`
          : isWrong
            ? `<span class="ex-tag bad">${svg('cross', 'sm')} ตอบ ${esc(fmtAnsKey(userAns))} · เฉลย ${esc(fmtAnsKey(q.ans))}</span>`
            : `<span class="ex-tag warn">${svg('alert', 'sm')} เฉลย ${esc(fmtAnsKey(q.ans))}</span>`)
      : '';

    const audBtn = (!isStrict && q.audio)
      ? `<button type="button" class="ex-btn sm" data-ex-clip="${pack.meta.audioWritten}" data-ex-start="${q.audio[0]}" data-ex-end="${q.audio[1]}" data-ex-clip-id="q${q.n}"><span class="ex-clip-ic">${svg('play', 'sm')}</span> ${Math.round(q.audio[1] - q.audio[0])} วิ</button><button type="button" class="ex-btn sm" data-exa-spd title="ปรับความเร็วเสียง">${audSpeed}x</button>`
      : '';

    const headActs = isStrict
      ? `<button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')}</button>`
      : `${audBtn}
         ${isRev
           ? `<button type="button" class="ex-btn sm${isExpOpen ? ' on' : ''}" data-ex-pexp="${q.n}">${svg('bulb', 'sm')} ${isExpOpen ? 'พับเฉลย' : 'เฉลย 4 มิติ'}</button>`
           : `<button type="button" class="ex-btn sm${ps.rev[q.n] ? ' on' : ''}" data-ex-rev="${q.n}">${svg('bulb', 'sm')} ${ps.rev[q.n] ? 'ซ่อน' : 'ตรวจ'}</button>`}
         <button type="button" class="ex-btn sm${fl ? ' flag-on' : ''}" data-ex-bm="${q.n}">${svg('flag', 'sm')}</button>`;

    // Listening script snippet inline in Review Mode (compact when not expanded)
    let inlineScript = '';
    if (isRev && !isExpOpen && q.part.startsWith('L') && q.script && q.script.length) {
      const cue = q.exp ? q.exp.cue : '';
      inlineScript = `<div class="ex-sc-tog" style="padding:7px 10px;border-radius:4px;background:var(--pdf-paper-2);border:1px dashed var(--pdf-rule);font-size:13px;font-family:var(--ui)">
        ${q.script.map(l => `<div style="margin-bottom:3px"><b style="color:var(--cti-blue)">${esc(l.sp)}：</b><span class="hz" lang="zh-Hans">${tokenizeWithCue(l.zh, cue)}</span><div class="ex-th-tog" style="font-size:12px;color:var(--pdf-muted);margin-left:18px">${esc(l.th)}</div></div>`).join('')}
      </div>`;
    }

    // Special authentic single-line layout for HSK 2.0 L1 (判断对错: 1. [star] stem ( [tick] / [xmark] ))
    if (q.type === 'tf') {
      const tfBtns = ['T', 'F'].map(k => {
        let cls = 'ex-pdf-tf-btn';
        if (isPeek) {
          if (k === q.ans) cls += ' right';
          else if (userAns === k) cls += ' wrong';
        } else if (userAns === k) cls += ' sel';
        return `<button type="button" class="${cls}" data-ex-pick="${q.n}:${k}">${k === 'T' ? svg('tick', 'sm') : svg('xmark', 'sm')} ${k === 'T' ? '对' : '错'}</button>`;
      }).join('');
      return `<div class="ex-pdf-q${isExpOpen ? ' span2' : ''}" id="exPQ_${q.n}">
        <div class="ex-pdf-q tf-row" style="padding:0;border:0">
          <div class="ex-pdf-tf-main">
            <div class="ex-pdf-stem hz" lang="zh-Hans"><span class="ex-pdf-qno" style="margin-right:4px">${q.n}.</span>${star}${zhRender(q.stem && q.stem.zh || '')} ${statusBadge}</div>
            ${!isStrict && q.stem ? `<div class="ex-py" style="font-size:12px;color:var(--pdf-muted);font-family:var(--ui);padding-left:24px">${esc(q.stem.py)}</div><div class="ex-th-tog" style="font-size:12.8px;color:var(--pdf-ink-2);font-family:var(--ui);padding-left:24px">${esc(q.stem.th)}</div>` : ''}
          </div>
          <div class="ex-pdf-tf-parens">（ ${tfBtns} ）</div>
          <div class="ex-pdf-qacts">${headActs}</div>
        </div>
        ${inlineScript}
        ${isExpOpen ? renderExplanation(q, ps, group, { skipGroupScript: !!(group && group.script) }) : ''}
      </div>`;
    }

    // Optional single passage (R2 43-50 in 3.0, R3 66-79 in 2.0)
    let passHtml = '';
    if (q.passage && !group) {
      const cue = isPeek && q.exp ? q.exp.cue : '';
      passHtml = `<div class="ex-pdf-pass hz" lang="zh-Hans">${isStrict ? esc(q.passage.zh) : (cue ? tokenizeWithCue(q.passage.zh, cue) : tokenize(q.passage.zh))}</div>
        ${!isStrict ? `<div class="ex-py" style="font-size:12px;color:var(--pdf-muted);font-family:var(--ui)">${esc(q.passage.py)}</div><div class="ex-th-tog" style="font-size:13px;color:var(--pdf-ink-2);font-family:var(--ui)">${esc(q.passage.th)}</div>` : ''}`;
    }

    // Stem (R1 sentence, R2/R3 question with star marker, or R3 slot label)
    let stemHtml = '';
    if (q.type === 'bank' && q.stem) {
      const fillTxt = userAns && group && group.bank && group.bank[userAns] ? ` ${userAns} ` : '　　';
      const stemZh = q.stem.zh.replace(/（[\s　]*）/g, `（${fillTxt}）`);
      stemHtml = `<div class="ex-pdf-stem hz" lang="zh-Hans">${zhRender(stemZh)}</div>
        ${!isStrict ? `<div class="ex-py" style="font-size:12px;color:var(--pdf-muted);font-family:var(--ui)">${esc(q.stem.py)}</div><div class="ex-th-tog" style="font-size:13px;color:var(--pdf-ink-2);font-family:var(--ui)">${esc(q.stem.th)}</div>` : ''}`;
    } else if (q.type === 'cloze_sent') {
      stemHtml = `<div class="ex-pdf-stem" style="font-family:var(--ui);font-size:13.5px;color:var(--pdf-ink-2)">${isStrict ? `（${q.n}）请选择对应句子：` : `ช่องว่าง (${q.n}) — เลือกประโยค A–${group && group.bank ? Object.keys(group.bank).slice(-1)[0] : 'D'} ด้านบน:`}</div>`;
    } else if (q.stem && q.stem.zh) {
      const useStar = q.part.startsWith('R');
      stemHtml = `<div class="ex-pdf-stem hz" lang="zh-Hans" style="${useStar ? 'padding-left:1.2em' : ''}">${useStar ? star : ''}${zhRender(q.stem.zh)}</div>
        ${!isStrict ? `<div class="ex-py" style="font-size:12px;color:var(--pdf-muted);font-family:var(--ui);padding-left:${useStar ? '2.2em' : '0'}">${esc(q.stem.py)}</div><div class="ex-th-tog" style="font-size:13px;color:var(--pdf-ink-2);font-family:var(--ui);padding-left:${useStar ? '2.2em' : '0'}">${esc(q.stem.th)}</div>` : ''}`;
    }

    // Options (order / bank / cloze_sent / mcq)
    let optsHtml = '';
    if (q.type === 'order') {
      const sents = Object.entries(q.sentences || {}).map(([k, s]) => `<div class="ex-order-sent" style="padding:4px 8px;border:0;background:transparent">
        <span class="ex-order-k" style="width:20px;height:20px;font-size:12px">${k}</span>
        <div style="min-width:0;flex:1">
          <div class="ex-order-zh hz" lang="zh-Hans">${zhRender(s.zh)}</div>
          ${!isStrict && s.py ? `<div class="ex-py" style="font-size:11.5px;color:var(--pdf-muted);font-family:var(--ui)">${esc(s.py)}</div>` : ''}
          ${!isStrict && s.th ? `<div class="ex-th-tog" style="font-size:12.5px;color:var(--pdf-ink-2);font-family:var(--ui)">${esc(s.th)}</div>` : ''}
        </div>
      </div>`).join('');
      const dispAns = userAns ? userAns.split('').join(' ') : '　　　';
      const perms = ORDER_PERMS.map(p => {
        let cls = 'ex-pdf-opt compact';
        if (isPeek) {
          if (p === q.ans) cls += ' right';
          else if (userAns === p) cls += ' wrong';
        } else if (userAns === p) cls += ' sel';
        return `<button type="button" class="${cls}" data-ex-pick="${q.n}:${p}">${p}</button>`;
      }).join('');
      optsHtml = `<div class="ex-pdf-order-wrap">
        <div class="ex-order-list" style="gap:3px">${sents}</div>
        <span class="ex-pdf-order-blank">${dispAns}</span>
      </div>
      <div class="ex-pdf-opts bank6" style="margin-top:4px">${perms}</div>`;
    } else if (q.type === 'bank' || q.type === 'cloze_sent') {
      const letters = group && group.bank ? Object.keys(group.bank) : ['A', 'B', 'C', 'D', 'E', 'F'];
      optsHtml = `<div class="ex-pdf-opts bank6" style="max-width:420px">${letters.map(k => {
        let cls = 'ex-pdf-opt compact';
        if (isPeek) {
          if (k === q.ans) cls += ' right';
          else if (userAns === k) cls += ' wrong';
        } else if (userAns === k) cls += ' sel';
        return `<button type="button" class="${cls}" data-ex-pick="${q.n}:${k}">${k}</button>`;
      }).join('')}</div>`;
    } else if (q.options) {
      const entries = Object.entries(q.options);
      const maxLen = Math.max(...entries.map(([, o]) => (o.zh || '').length));
      // Match original PDFs:
      // - HSK 3.0 Listening (2-col vertical) -> stack vertically (A / B / C / D)
      // - HSK 2.0 Listening & short R3 -> 1 horizontal 4-col row (row4)
      // - HSK 3.0 R2 & longer options -> 2x2 grid (default) or stack if very long
      let optCls = '';
      if (!isV2 && q.part.startsWith('L')) optCls = ' stack';
      else if (isV2 && maxLen <= 8) optCls = ' row4';
      else if (maxLen > 14) optCls = ' stack';
      optsHtml = `<div class="ex-pdf-opts${optCls}">${entries.map(([k, o]) => {
        let cls = 'ex-pdf-opt';
        if (isPeek) {
          if (k === q.ans) cls += ' right';
          else if (userAns === k) cls += ' wrong';
        } else if (userAns === k) cls += ' sel';
        return `<button type="button" class="${cls}" data-ex-pick="${q.n}:${k}">
          <span class="ex-pdf-let">${k}</span>
          <span style="min-width:0;flex:1;display:flex;flex-direction:column;gap:1px">
            <span class="hz" lang="zh-Hans">${zhRender(o.zh)}</span>
            ${!isStrict ? `<span class="ex-py" style="font-size:11.5px;color:var(--pdf-muted);font-family:var(--ui)">${esc(o.py)}</span><span class="ex-th-tog" style="font-size:12.5px;color:var(--pdf-ink-2);font-family:var(--ui)">${esc(o.th)}</span>` : ''}
          </span>
        </button>`;
      }).join('')}</div>`;
    }

    return `<div class="ex-pdf-q${isExpOpen ? ' span2' : ''}" id="exPQ_${q.n}">
      <div class="ex-pdf-qh">
        <span class="ex-pdf-qno">${q.n}. ${statusBadge}</span>
        <div class="ex-pdf-qacts">${headActs}</div>
      </div>
      ${passHtml}
      ${stemHtml}
      ${inlineScript}
      ${optsHtml}
      ${isExpOpen ? renderExplanation(q, ps, group, { skipGroupScript: !!(group && group.script) }) : ''}
    </div>`;
  }

  function renderPaperBooklet(cat, pack, ps, mode) {
    const isStrict = mode === 'strict';
    const isRev = mode === 'review';
    const stats = calcStats(pack, ps);
    const qs = pack.written.questions;
    const showSec = id => isStrict ? (strictSec === id) : (curSec === 'ALL' || curSec === id);
    const zhRender = s => isStrict ? esc(s) : tokenize(s);

    const sp = examSpec(pack);
    const isV2 = sp.isV2;
    const cov = (pack.meta && pack.meta.cover) || {};
    const pagePrefix = cov.pagePrefix || `${pack.meta.code || 'HSK'} - `;
    const examples = (pack.written && pack.written.examples) || {};
    const dividers = (pack.meta && pack.meta.dividers) || {};
    const defaultPartMeta = {
      L1: { zh: '第一部分', th: 'ฟัง ตอนที่ 1 · สนทนาสั้น (ข้อ 1–14)', noteZh: '第 1～14 题：请选出正确答案。' },
      L2: { zh: '第二部分', th: 'ฟัง ตอนที่ 2 · สนทนายาวและบทความ (ข้อ 15–32)', noteZh: '第 15～32 题：请选出正确答案。' },
      R1: { zh: '第一部分', th: 'อ่าน ตอนที่ 1 · เติมคำลงช่องว่าง (ข้อ 33–42)', noteZh: '第 33～42 题：选词填空。请注意：其中一个选项为干扰项，需排除。' },
      R2: { zh: '第二部分', th: 'อ่าน ตอนที่ 2 · อ่านจับใจความ (ข้อ 43–57)', noteZh: '第 43～57 题：请选出正确答案。' },
      R3: { zh: '第三部分', th: 'อ่าน ตอนที่ 3 · เติมประโยค 选句填空 (ข้อ 58–64)', noteZh: '第 58～64 题：选句填空。' },
      W1: { zh: '第一部分', th: 'เขียน ตอนที่ 1 · ดูภาพแต่งประโยค (ข้อ 65–69)', noteZh: '第 65～69 题：看图，用词造句。' },
      W2: { zh: '第二部分', th: 'เขียน ตอนที่ 2 · เขียนเรียงความ ≥80 字 (ข้อ 70)', noteZh: '第 70 题：写短文。' }
    };
    const partMeta = sp.partMeta || defaultPartMeta;

    const secTitles = {
      L: { zh: '一、听　力', th: 'พาร์ตฟัง' },
      R: { zh: '二、阅　读', th: 'พาร์ตอ่าน' },
      W: { zh: isV2 ? '三、书　写' : '三、写　作', th: 'พาร์ตเขียน' }
    };

    const renderGroupFrame = (g, gQs) => {
      const usedSet = new Set();
      if (mode === 'exam') {
        if (g.exampleKey) usedSet.add(g.exampleKey);
        gQs.forEach(q => { if (ps.ans[q.n]) usedSet.add(ps.ans[q.n]); });
      }

      if (g.kind === 'listening_passage' || (g.audio && g.script)) {
        const grpAud = !isStrict ? `<div class="ex-clip-bar" style="margin:0">
          <button type="button" class="ex-clip-play" data-ex-clip="${pack.meta.audioWritten}" data-ex-start="${g.audio[0]}" data-ex-end="${g.audio[1]}" data-ex-clip-id="grp_${g.id}">
            <span class="ex-clip-ic">${svg('play')}</span>
          </button>
          <div class="ex-clip-info">
            <b>ฟังเสียงบทความร่วม ข้อ ${esc(g.range)} (${Math.round(g.audio[1] - g.audio[0])} วินาที)</b>
            <small>กดฟังเสียงทั้งบทความหรือปรับความเร็วด้านขวา</small>
          </div>
          <button type="button" class="ex-btn sm" data-exa-spd title="ปรับความเร็วเสียง">${audSpeed}x</button>
        </div>` : '';
        const showSc = !isStrict && (isRev || gQs.some(q => ps.rev[q.n]));
        const grpScript = showSc && g.script ? `<div class="ex-sc-tog" style="padding:10px 13px;border-radius:4px;background:var(--pdf-paper-2);border:1px dashed var(--pdf-rule);font-family:var(--ui)">
          ${g.script.map(l => `<div style="margin-bottom:5px"><b style="color:var(--cti-blue)">${esc(l.sp)}：</b><span class="hz" lang="zh-Hans">${tokenize(l.zh)}</span><div class="ex-py" style="font-size:11.5px;color:var(--pdf-muted);margin-left:18px">${esc(l.py)}</div><div class="ex-th-tog" style="font-size:12.8px;color:var(--pdf-ink-2);margin-left:18px">${esc(l.th)}</div></div>`).join('')}
        </div>` : '';
        return `<div class="ex-pdf-grp">
          ${grpAud}${grpScript}
          <div class="ex-pdf-single">${gQs.map(q => renderPaperQuestion(pack, q, ps, g, mode)).join('')}</div>
        </div>`;
      }

      if (g.kind === 'bank' || g.kind === 'word_bank') {
        const rangeLbl = isV2
          ? `第 ${esc(g.range)} 题：选词填空。`
          : `第 ${esc(g.range)} 题：选词填空。请注意：其中一个选项为干扰项，需排除。`;
        const tiles = Object.entries(g.bank).map(([k, v]) => {
          const used = usedSet.has(k);
          return `<div class="ex-pdf-bank-item${used ? ' used' : ''}">
            <b>${k}</b>
            <div style="min-width:0">
              <div class="hz" lang="zh-Hans">${zhRender(v.zh)}</div>
              ${!isStrict ? `<div class="ex-py" style="font-size:11.5px;color:var(--pdf-muted);font-family:var(--ui)">${esc(v.py)}</div><div class="ex-th-tog" style="font-size:12px;color:var(--pdf-ink-2);font-family:var(--ui)">${esc(v.th)}</div>` : ''}
            </div>
          </div>`;
        }).join('');
        const exHtml = g.example ? `<div class="ex-pdf-ex" style="margin:2px 0 8px">
          <div><span class="ex-pdf-ex-lbl">例如：</span><span class="hz" lang="zh-Hans">${zhRender(g.example.zh).replace(/\n/g, '<br>')}</span></div>
          ${!isStrict && g.example.py ? `<div class="ex-py" style="font-family:var(--ui);font-size:12px;color:var(--pdf-muted);margin-top:3px">${esc(g.example.py)}</div>` : ''}
          ${!isStrict && g.example.th ? `<div class="ex-th-tog" style="font-family:var(--ui);font-size:12.8px;color:var(--pdf-ink-2);margin-top:2px">${esc(g.example.th)}</div>` : ''}
        </div>` : '';
        return `<div class="ex-pdf-grp">
          <div class="ex-pdf-part-sub"><span>${rangeLbl}</span></div>
          <div class="ex-pdf-bank row6">${tiles}</div>
          ${exHtml}
          <div class="ex-pdf-single">${gQs.map(q => renderPaperQuestion(pack, q, ps, g, mode)).join('')}</div>
        </div>`;
      }

      if (g.kind === 'passage' || g.kind === 'reading_passage') {
        return `<div class="ex-pdf-grp">
          <div class="ex-pdf-grp-h"><span>${esc(g.range)}.</span></div>
          <div class="ex-pdf-pass hz" lang="zh-Hans">${zhRender(g.passage.zh)}</div>
          ${!isStrict ? `<div class="ex-py" style="font-size:12px;color:var(--pdf-muted);font-family:var(--ui)">${esc(g.passage.py)}</div><div class="ex-th-tog" style="font-size:13.2px;color:var(--pdf-ink-2);font-family:var(--ui)">${esc(g.passage.th)}</div>` : ''}
          <div class="ex-pdf-single">${gQs.map(q => renderPaperQuestion(pack, q, ps, g, mode)).join('')}</div>
        </div>`;
      }

      if (g.kind === 'cloze_sent' || g.kind === 'sentence_bank') {
        // Authentic HSK 3.0 Page 9: Passage with (58) _____ FIRST, then A/B/C(D) options BELOW passage!
        const slotText = g.passage.zh.replace(/（(\d+)）/g, (_, numStr) => {
          const qn = +numStr;
          const a = ps.ans[qn] || '';
          return `（${qn}）${a ? ` __${a}__ ` : ' ________ '}`;
        });
        const tiles = Object.entries(g.bank).map(([k, v]) => {
          const used = usedSet.has(k);
          return `<div class="ex-pdf-bank-item${used ? ' used' : ''}">
            <b>${k}</b>
            <div style="min-width:0">
              <div class="hz" lang="zh-Hans">${zhRender(v.zh)}</div>
              ${!isStrict ? `<div class="ex-py" style="font-size:11.5px;color:var(--pdf-muted);font-family:var(--ui)">${esc(v.py)}</div><div class="ex-th-tog" style="font-size:12.5px;color:var(--pdf-ink-2);font-family:var(--ui)">${esc(v.th)}</div>` : ''}
            </div>
          </div>`;
        }).join('');
        return `<div class="ex-pdf-grp">
          <div class="ex-pdf-grp-h"><span>${esc(g.range)}.</span></div>
          <div class="ex-pdf-pass hz" lang="zh-Hans">${zhRender(slotText)}</div>
          ${!isStrict ? `<div class="ex-py" style="font-size:12px;color:var(--pdf-muted);font-family:var(--ui)">${esc(g.passage.py)}</div><div class="ex-th-tog" style="font-size:13.2px;color:var(--pdf-ink-2);font-family:var(--ui)">${esc(g.passage.th)}</div>` : ''}
          <div class="ex-pdf-bank sent-below">${tiles}</div>
          <div class="ex-pdf-single">${gQs.map(q => renderPaperQuestion(pack, q, ps, g, mode)).join('')}</div>
        </div>`;
      }
      return '';
    };

    // Build page plan from official meta.paperPages (or fallback 1 page per section)
    const pagesSpec = Array.isArray(pack.meta && pack.meta.paperPages) && pack.meta.paperPages.length
      ? pack.meta.paperPages
      : sp.secs.map((s, i) => ({ no: i + 1, sec: s.id, from: s.start, to: s.end }));

    const shownSecs = new Set();
    const shownParts = new Set();
    const seenGroups = new Set();
    let sheetsHtml = '';

    // Official Cover Page at top (when viewing ALL or Listening section)
    if (showSec('L')) {
      sheetsHtml += renderPaperCover(pack, isStrict);
    }

    pagesSpec.forEach(pg => {
      if (!showSec(pg.sec)) return;
      const pgQs = qs.filter(q => q.n >= pg.from && q.n <= pg.to);
      if (!pgQs.length) return;

      // Official HSK 3.0 Section Divider Page before R and W (matches p06.png & p14.png!)
      if (!shownSecs.has(pg.sec) && dividers[pg.sec] && (curSec === 'ALL' || isStrict)) {
        const dLines = dividers[pg.sec];
        sheetsHtml += `<article class="ex-pdf-sheet ex-pdf-divider" lang="zh-Hans">
          <div class="ex-pdf-divider-box">${dLines.map(l => `<div>${esc(l)}</div>`).join('')}</div>
        </article>`;
      }

      let pgBody = '';
      const isNewSec = !shownSecs.has(pg.sec);
      if (isNewSec) {
        shownSecs.add(pg.sec);
        const stObj = secTitles[pg.sec] || { zh: pg.sec, th: '' };
        pgBody += `<h3 class="ex-pdf-sec-title">${stObj.zh}</h3>`;
        if (!isStrict && pg.sec === 'L' && pack.written.listeningIntro) {
          const li = pack.written.listeningIntro;
          pgBody += `<div class="ex-pdf-intro-box ex-sc-tog">
            <div style="font-weight:700;color:var(--cti-blue);margin-bottom:4px">${svg('headphones', 'sm')} บทนำเสียงทางการ (听力材料) · ${esc(li.note || '')}</div>
            ${(li.lines || []).map(l => `<div><span class="hz" lang="zh-Hans">${esc(l.zh)}</span><div class="ex-th-tog" style="font-size:12px;color:var(--pdf-muted)">${esc(l.th)}</div></div>`).join('')}
          </div>`;
        }
      }

      // Render questions within this printed page in exact original layout!
      let looseBuf = [];
      let loosePart = '';
      const flushLoose = () => {
        if (!looseBuf.length) return;
        const isV3Listen = !isV2 && pg.sec === 'L';
        const isPicGrid = looseBuf.every(q => q.type === 'pic_write');
        if (isV3Listen && looseBuf.length >= 2) {
          // Authentic HSK 3.0 Listening: 2 vertical columns (left half 1..7, right half 8..14)
          const mid = Math.ceil(looseBuf.length / 2);
          const leftQs = looseBuf.slice(0, mid);
          const rightQs = looseBuf.slice(mid);
          pgBody += `<div class="ex-pdf-vcols">
            <div class="ex-pdf-vcol">${leftQs.map(q => renderPaperQuestion(pack, q, ps, null, mode)).join('')}</div>
            <div class="ex-pdf-vcol">${rightQs.map(q => renderPaperQuestion(pack, q, ps, null, mode)).join('')}</div>
          </div>`;
        } else if (isPicGrid) {
          // Authentic W1 (3.0) / W2 (2.0): 2-column photo grid!
          pgBody += `<div class="ex-pdf-pgrid">${looseBuf.map(q => renderPaperQuestion(pack, q, ps, null, mode)).join('')}</div>`;
        } else {
          // Authentic Single-Column Paper!
          pgBody += `<div class="ex-pdf-single">${looseBuf.map(q => renderPaperQuestion(pack, q, ps, null, mode)).join('')}</div>`;
        }
        looseBuf = [];
        loosePart = '';
      };

      pgQs.forEach(q => {
        if (q.part !== loosePart && looseBuf.length) flushLoose();
        if (!shownParts.has(q.part)) {
          flushLoose();
          shownParts.add(q.part);
          const pm = partMeta[q.part] || { zh: q.part, th: q.part, noteZh: '' };
          pgBody += `<div class="ex-pdf-part-title">${esc(pm.zh)}</div>`;
          // R1 prints its own per-group range header inside renderGroupFrame
          if (q.part !== 'R1') {
            pgBody += `<div class="ex-pdf-part-sub"><span>${esc(pm.noteZh)}</span>${!isStrict && pm.th ? `<small>${esc(pm.th)}</small>` : ''}</div>`;
          }
          if (examples[q.part]) {
            pgBody += renderPaperExample(examples[q.part], isStrict);
          }
        }
        if (q.group && pack.written.groups[q.group]) {
          if (seenGroups.has(q.group)) return;
          seenGroups.add(q.group);
          // For HSK 3.0 Listening (2-col vertical), keep questions inside looseBuf so 2-col layout stays 100% authentic to p04.png!
          const g = pack.written.groups[q.group];
          if (!isV2 && pg.sec === 'L' && isStrict) {
            const gQs = pgQs.filter(x => x.group === q.group);
            gQs.forEach(x => { loosePart = x.part; looseBuf.push(x); });
          } else {
            flushLoose();
            const gQs = qs.filter(x => x.group === q.group);
            pgBody += renderGroupFrame(g, gQs);
          }
        } else {
          loosePart = q.part;
          looseBuf.push(q);
        }
      });
      flushLoose();

      sheetsHtml += `<article class="ex-pdf-sheet" data-pdf-page="${pg.no}">
        ${pgBody}
        <footer class="ex-pdf-pgfoot">${esc(pagePrefix)}${pg.no}</footer>
      </article>`;
    });

    const transferBanner = (isStrict && strictSec === 'L' && strictPaperTransfer)
      ? `<div class="ex-pdf-transfer">
          <span>${svg('clock', 'sm')} 听力录音已结束 · 现在进入 5 分钟答题卡涂卡时间，请核对并在右侧答题卡填涂第 ${sp.secL.range} 题答案</span>
          <button type="button" class="ex-cti-btn blue" data-ex-strict-next="1">涂卡完成，进入阅读 ${svg('next', 'sm')}</button>
        </div>`
      : '';

    const sumBanner = (isRev && showSummary) ? renderSummaryBanner(stats, ps) : '';

    return `${sumBanner}${transferBanner}${sheetsHtml}`;
  }

  function renderPaperWorkspace(cat, pack) {
    const st = eStore();
    const ps = pStore(cat.id);
    const mode = ps.mode === 'strict' ? 'strict' : (ps.mode === 'review' ? 'review' : 'exam');
    const isStrict = mode === 'strict';
    const isRev = mode === 'review';
    const stats = calcStats(pack, ps);
    const szCls = `fs-${st.sz || 'md'}`;
    const isFs = !!document.fullscreenElement;
    const showPy = !isStrict && !!st.py;
    const showTh = !isStrict && !!st.th;
    const showSc = !isStrict && !!st.sc;

    const rootCls = `ex ex-cbt ex-cti ex-pdf ${szCls}${showPy ? '' : ' no-py'}${showTh ? '' : ' no-th'}${showSc ? '' : ' no-sc'}${isStrict ? ' is-strict' : (isRev ? ' is-review' : ' is-practice')}`;

    let topBar = '';
    let botBar = '';
    let mainStage = '';
    let showOmr = curTab === 'written';

    const sp = examSpec(pack);
    if (isStrict) {
      const so = strictSecObj(pack);
      const volPct = Math.round(strictVol * 100);
      const secNav = sp.secs.map(s => {
        const done = s.idx < so.idx;
        const cur = s.id === strictSec;
        const locked = s.idx > so.idx;
        return `<span class="ex-cti-step${cur ? ' cur' : ''}${done ? ' done' : ''}${locked ? ' locked' : ''}">
          ${done ? svg('check', 'sm') : (locked ? svg('lock', 'sm') : svg(s.id === 'L' ? 'headphones' : s.id === 'R' ? 'book' : 'edit', 'sm'))}
          ${s.title} (${s.range})
        </span>`;
      }).join('');
      const volCtl = strictSec === 'L' ? `<div class="ex-cti-vol">
        ${svg('volume', 'sm')} 音量
        <input type="range" class="ex-master-seek" data-ex-vol="1" min="0" max="100" value="${volPct}" style="--fill:${volPct}%" aria-label="音量">
      </div>` : '';
      const timerLbl = (strictSec === 'L' && strictPaperTransfer) ? '涂卡' : '剩余';
      topBar = `<header class="ex-cti-top">
        <div class="ex-cti-cand">
          <span class="ex-cti-avatar">${svg('paper', 'lg')}</span>
          <div class="ex-cti-cand-info">
            <b>${esc(sp.levelZh)} · 纸笔考试 · ${esc(pack.meta.code)}</b>
            <small>考生：模拟考生 · 准考证号：${esc(pack.meta.code)}-20260001</small>
          </div>
        </div>
        <div class="ex-cti-steps">${secNav}</div>
        <div class="ex-cti-right">
          ${renderFsPill(true)}
          ${volCtl}
          <div class="ex-timer running${timerSec <= 180 ? ' low' : ''}" id="exTimerPill">
            ${svg('clock', 'sm')} ${timerLbl} <span id="exTimerTxt">${fmtSec(timerSec)}</span>
          </div>
          <button type="button" class="ex-tbtn${omrOpen ? ' on' : ''}" data-ex-omr-tog="1">${svg('grid', 'sm')} 答题卡</button>
          <button type="button" class="ex-tbtn ic-only" data-ex-fs="1" title="${isFs ? '退出全屏' : '全屏显示'}">${svg(isFs ? 'shrink' : 'expand', 'sm')}</button>
          <button type="button" class="ex-tbtn" data-ex-strict-exit="1">${svg('exit', 'sm')} 退出</button>
        </div>
      </header>`;

      mainStage = renderPaperBooklet(cat, pack, ps, 'strict');

      const src = pack.meta && pack.meta.audioWritten;
      const isCurAud = audSrc === src && isFinite(aud.duration) && aud.duration > 0;
      const curPct = isCurAud ? Math.max(0, Math.min(100, (aud.currentTime / aud.duration) * 100)) : 0;
      const liveAud = strictSec === 'L' ? `<div class="ex-live-aud" data-ex-aud-src="${esc(src || '')}">
        <span class="ex-live-dot${strictAudEnded ? ' done' : ''}"></span>
        <span style="font-weight:700;white-space:nowrap">${strictAudEnded ? '录音已结束（5分钟涂卡时间）' : '听力录音播放中（不可回放）'}</span>
        ${strictAudBlocked ? `<button type="button" class="ex-cti-btn red" style="height:28px;padding:0 10px;font-size:12px" data-ex-strict-aud-go="1">${svg('play', 'sm')} 点击开启听力录音</button>` : ''}
        <div class="ex-live-bar"><span data-ex-live-fill style="width:${strictAudEnded ? 100 : curPct.toFixed(2)}%"></span></div>
        <span class="ex-master-time" data-ex-live-time>${isCurAud ? `${fmtSec(aud.currentTime)} / ${fmtSec(aud.duration)}` : '0:00 / --:--'}</span>
      </div>` : `<span style="font-weight:700">${so.title}（第 ${so.range} 题）· 纸笔考试试卷</span>`;

      botBar = `<footer class="ex-cti-bot">
        <div class="ex-cti-nav">
          <div class="ex-cti-nav-l" style="flex:1">${liveAud}</div>
          <div class="ex-cti-nav-r">
            <button type="button" class="ex-cti-btn" data-ex-omr-tog="1">${svg('grid', 'sm')} ${omrOpen ? '隐藏答题卡' : '显示答题卡'}</button>
            <button type="button" class="ex-cti-btn ${strictSec === 'W' ? 'red' : 'blue'}" data-ex-strict-next="1">
              ${strictSec === 'W' ? svg('check', 'sm') : svg('next', 'sm')} ${so.nextLbl}
            </button>
          </div>
        </div>
      </footer>`;
    } else {
      const secBtns = `<nav class="ex-sec-nav" aria-label="หมวดข้อสอบ">
        <button type="button" class="ex-sec-btn${curTab === 'written' && curSec === 'ALL' ? ' on' : ''}" data-ex-sec="ALL">ทั้งหมด 1–${sp.totalW}</button>
        <button type="button" class="ex-sec-btn${curTab === 'written' && curSec === 'L' ? ' on' : ''}" data-ex-sec="L">${svg('headphones', 'sm')} ${sp.secL.short} ${sp.secL.range}</button>
        <button type="button" class="ex-sec-btn${curTab === 'written' && curSec === 'R' ? ' on' : ''}" data-ex-sec="R">${svg('book', 'sm')} ${sp.secR.short} ${sp.secR.range}</button>
        <button type="button" class="ex-sec-btn${curTab === 'written' && curSec === 'W' ? ' on' : ''}" data-ex-sec="W">${svg('edit', 'sm')} ${sp.secW.short} ${sp.secW.range}</button>
        ${sp.hasSpeaking ? `<button type="button" class="ex-sec-btn${curTab === 'speaking' ? ' on' : ''}" data-ex-tab="speaking">${svg('mic', 'sm')} 口语 1–${pack.speaking.tasks.length}</button>` : ''}
        <button type="button" class="ex-sec-btn${curTab === 'wrong' ? ' on' : ''}" data-ex-tab="wrong">${svg('flag', 'sm')} 错题本 <span class="ex-sec-cnt">${stats.wrongCount}</span></button>
      </nav>`;

      const rightControls = isRev
        ? `<div class="ex-mode-pill" role="group">
             <button type="button" data-ex-mode="exam">ซ้อมสอบ</button>
             <button type="button" class="on" data-ex-mode="review">ตรวจเฉลย</button>
           </div>
           ${renderFsPill(false)}
           ${curTab === 'written' ? `<button type="button" class="ex-tbtn${paperExpAll ? ' on' : ''}" data-ex-pexp-all="1" title="กางหรือพับเฉลย 4 มิติทุกข้อพร้อมกัน">${svg('bulb', 'sm')} ${paperExpAll ? 'พับเฉลยทั้งหมด' : 'กางเฉลยทุกข้อ'}</button>` : ''}
           <button type="button" class="ex-tbtn${showSc ? ' on' : ''}" data-ex-tog="sc" title="เปิด/ซ่อนสคริปต์บทพูด">${svg('doc', 'sm')} สคริปต์</button>
           <button type="button" class="ex-tbtn${showPy ? ' on' : ''}" data-ex-tog="py">${svg(showPy ? 'eye' : 'eyeOff', 'sm')} พินอิน</button>
           <button type="button" class="ex-tbtn${showTh ? ' on' : ''}" data-ex-tog="th">${svg('translate', 'sm')} ไทย</button>
           ${showOmr ? `<button type="button" class="ex-tbtn${omrOpen ? ' on' : ''}" data-ex-omr-tog="1">${svg('grid', 'sm')} 答题卡</button>` : ''}
           <button type="button" class="ex-tbtn ic-only" data-ex-fs="1" title="${isFs ? 'ออกจากเต็มจอ' : 'ขยายเต็มจอ'}">${svg(isFs ? 'shrink' : 'expand', 'sm')}</button>
           <button type="button" class="ex-tbtn" data-ex-hist="${esc(curPaper)}">${svg('clock', 'sm')} ประวัติ (${(ps.history || []).length})</button>
           <button type="button" class="ex-tbtn ok" data-ex-toggle-sum="1">${svg('award', 'sm')} สรุป ${stats.correct}/${stats.totalObj}</button>`
        : `<div class="ex-mode-pill" role="group">
             <button type="button" class="on" data-ex-mode="exam">ซ้อมสอบ</button>
             <button type="button" data-ex-mode="review">ตรวจเฉลย</button>
           </div>
           ${renderFsPill(false)}
           <button type="button" class="ex-tbtn${showPy ? ' on' : ''}" data-ex-tog="py">${svg(showPy ? 'eye' : 'eyeOff', 'sm')} พินอิน</button>
           <button type="button" class="ex-tbtn${showTh ? ' on' : ''}" data-ex-tog="th">${svg('translate', 'sm')} ไทย</button>
           ${curTab === 'written' ? `<div class="ex-timer${timerRunning ? ' running' : ''}${timerSec <= 180 ? ' low' : ''}" id="exTimerPill">
             ${svg('clock', 'sm')}
             <span id="exTimerTxt">${fmtSec(timerSec)}</span>
             <button type="button" data-ex-timer-tog aria-label="เริ่ม/หยุดจับเวลา">${svg(timerRunning ? 'pause' : 'play', 'sm')}</button>
             <button type="button" data-ex-timer-cycle title="สลับเวลา (${sp.totalMin}/${sp.secL.min}/${sp.secR.min}/${sp.secW.min} นาที)">${svg('retry', 'sm')}</button>
           </div>` : ''}
           ${showOmr ? `<button type="button" class="ex-tbtn${omrOpen ? ' on' : ''}" data-ex-omr-tog="1">${svg('grid', 'sm')} 答题卡</button>` : ''}
           <button type="button" class="ex-tbtn ic-only" data-ex-fs="1" title="${isFs ? 'ออกจากเต็มจอ' : 'ขยายเต็มจอ'}">${svg(isFs ? 'shrink' : 'expand', 'sm')}</button>
           <button type="button" class="ex-tbtn submit" data-ex-submit="1" data-ex-cnt="submit">${svg('check', 'sm')} ส่ง (${stats.answered}/${stats.totalObj})</button>`;

      topBar = `<header class="ex-cti-top">
        <div class="ex-top-brand">
          <button type="button" class="ex-tbtn" data-ex-shelf="1" title="ออกกลับหน้าสารบัญ">${svg('exit', 'sm')} ออก</button>
          <span class="ex-top-code" title="${esc(pack.meta.titleZh)}">${esc(pack.meta.code)}</span>
          ${renderFmtPill(false)}
        </div>
        ${secBtns}
        <div class="ex-cti-right">${rightControls}</div>
      </header>`;

      if (curTab === 'speaking') {
        mainStage = `<div style="max-width:1100px;margin:0 auto">${isRev ? renderCtiReviewSpeaking(pack, ps) : renderCtiPracticeSpeaking(pack, ps)}</div>`;
      } else if (curTab === 'wrong') {
        const wrongQs = pack.written.questions.filter(q => ps.wrong[q.n]);
        if (!wrongQs.length) {
          mainStage = `<div class="ex-cti-center-wrap"><div class="ex-empty">
            ${svg('check', 'lg')}
            <b>สมุดข้อผิด (错题本) ยังว่างอยู่</b>
            <p style="margin:0 0 16px;font-size:13.5px">ข้อที่ตอบผิดหรือปักธงไว้จะถูกเก็บเข้ามาที่นี่เพื่อทบทวนแยกเฉพาะข้อ</p>
            <button type="button" class="ex-cti-btn blue" data-ex-tab="written">${svg('back', 'sm')} กลับไปที่กระดาษข้อสอบ</button>
          </div></div>`;
        } else {
          mainStage = `<article class="ex-pdf-sheet">
            <div class="ex-pdf-sec-h" style="margin-top:0">
              <h3>错题本 · รวมข้อผิดและข้อปักธง (${wrongQs.length} ข้อ)</h3>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button type="button" class="ex-btn ok sm" data-ex-flash="wrong">${svg('cards', 'sm')} ฝึกแฟลชการ์ดข้อผิด</button>
                <button type="button" class="ex-btn sm" data-ex-clear-wrong="1">${svg('trash', 'sm')} ล้างทั้งหมด</button>
              </div>
            </div>
            <div class="ex-pdf-cols">${wrongQs.map(q => renderPaperQuestion(pack, q, ps, q.group ? pack.written.groups[q.group] : null, 'review')).join('')}</div>
          </article>`;
        }
      } else {
        mainStage = renderPaperBooklet(cat, pack, ps, mode);
      }

      const masterSrc = curTab === 'speaking' ? (pack.meta && pack.meta.audioSpeaking) : (pack.meta && pack.meta.audioWritten);
      const showMaster = !!masterSrc && ((curTab === 'written' && (curSec === 'ALL' || curSec === 'L')) || curTab === 'speaking');
      const isCurAud = audSrc === masterSrc && isFinite(aud.duration) && aud.duration > 0;
      const curPct = isCurAud ? Math.max(0, Math.min(100, (aud.currentTime / aud.duration) * 100)) : 0;
      const masterBar = showMaster ? `<div class="ex-master-aud" data-ex-aud-src="${esc(masterSrc)}">
        <button type="button" class="ex-master-play" data-exa-play aria-label="เล่น/หยุดเสียงเต็มชุด">${svg(isCurAud && !aud.paused ? 'pause' : 'play', 'sm')}</button>
        <span style="font-weight:700;white-space:nowrap;color:var(--cti-ink)">${svg('headphones', 'sm')} ${curTab === 'speaking' ? 'เสียงสอบพูดเต็มชุด' : 'เสียงฟังเต็มชุด'}</span>
        <input type="range" class="ex-master-seek" data-exa-seek min="0" max="1000" value="${Math.round(curPct * 10)}" style="--fill:${curPct.toFixed(2)}%" aria-label="เลื่อนเสียง">
        <span class="ex-master-time" data-exa-time>${isCurAud ? `${fmtSec(aud.currentTime)} / ${fmtSec(aud.duration)}` : '0:00 / --:--'}</span>
        <button type="button" class="ex-btn sm" data-exa-spd title="ความเร็วเสียง">${audSpeed}x</button>
      </div>` : '';

      botBar = `<footer class="ex-cti-bot">
        ${masterBar}
        <div class="ex-cti-nav" style="padding:7px 14px">
          <div class="ex-cti-nav-l">
            <button type="button" class="ex-btn sm" data-ex-scroll-top="1">${svg('up', 'sm')} ขึ้นบนสุด</button>
            <span data-ex-cnt="nav" style="font-weight:700">${isRev ? `คะแนน ${stats.correct}/${stats.totalObj} (${stats.pct}%) · ปรนัย ${stats.est200}/200` : `ตอบแล้ว ${stats.answered}/${stats.totalObj} ข้อ · เขียน ${stats.wDone}/${stats.writeTotal}`}</span>
          </div>
          <div class="ex-cti-nav-c">
            ${curTab === 'speaking' && sp.hasSpeaking ? pack.speaking.tasks.map(t => `<button type="button" class="ex-cti-num${curSpk === t.n ? ' cur' : ''}" data-ex-spk="${t.n}">${t.n}</button>`).join('') : ''}
          </div>
          <div class="ex-cti-nav-r">
            ${showOmr ? `<button type="button" class="ex-cti-btn" data-ex-omr-tog="1">${svg('grid', 'sm')} ${omrOpen ? 'พับกระดาษคำตอบ' : 'เปิดกระดาษคำตอบ'}</button>` : ''}
            ${isRev
              ? `<button type="button" class="ex-cti-btn blue" data-ex-reset="1">${svg('retry', 'sm')} ซ้อมรอบใหม่</button>`
              : `<button type="button" class="ex-cti-btn red" data-ex-submit="1">${svg('check', 'sm')} ส่งข้อสอบ</button>`}
          </div>
        </div>
      </footer>`;
    }

    return `<div class="${rootCls}" id="exPaper"${isStrict ? ' lang="zh-Hans"' : ''}>
      ${topBar}
      <div class="ex-pdf-ws${omrOpen && showOmr ? '' : ' omr-closed'}">
        <main class="ex-pdf-scroll" id="exStage">${mainStage}</main>
        ${showOmr ? renderPaperOmr(pack, ps, mode) : ''}
      </div>
      ${botBar}
    </div>`;
  }

  /* ---------- Render: Fullscreen Exam Workspace (Routes between CBT 机考 & Paper 纸考!) ---------- */
  function renderCBT(cat, pack) {
    const ps = pStore(cat.id);
    if (ps.mode === 'strict') {
      if (strictPhase !== 'running') return renderStrictBriefing(cat, pack);
      return isPaperFmt() ? renderPaperWorkspace(cat, pack) : renderStrictCBT(cat, pack);
    }
    if (isPaperFmt()) {
      return renderPaperWorkspace(cat, pack);
    }
    if (ps.mode === 'review') {
      return renderCtiReview(cat, pack);
    }
    return renderCtiPractice(cat, pack);
  }

  /* ---------- Main Draw Controller ---------- */
  function draw(opts = {}) {
    const body = $('#bkBody');
    if (!body || Book.id !== ID) return;
    if (!opts.keepAudio) stopAudio();
    if (!opts.keepSpk) stopSpeakingSession(true);

    // Extra safety belt: keep hidden Ink canvas at 1x1 so GPU texture never overflows!
    const inkCv = $('#v-book .ink-cv');
    if (inkCv) { inkCv.width = 1; inkCv.height = 1; }

    if (!curPaper) {
      setFullscreenClass(false);
      stopTimer();
      $('#bkVol').textContent = 'VOL. 17 · Exam 3.0';
      $('#bkTitle').innerHTML = '<span class="hz" lang="zh-Hans">真题模考</span> ห้องซ้อมสอบ HSK 3.0';
      $('#bkToc').hidden = true;
      body.innerHTML = renderOverview();
      if (!packsLoadedOnce) refreshImportedPacks(true);
      return;
    }

    const cat = byId(curPaper);
    const pack = packData(cat.id);
    if (!pack) {
      setFullscreenClass(false);
      body.innerHTML = `<div class="ex"><p class="muted" style="padding:24px 0">กำลังโหลดชุดข้อสอบ ${esc(cat.th || cat.id)}...</p></div>`;
      ensurePack(cat.id).then(loaded => {
        if (Book.id !== ID) return;
        if (loaded) {
          draw();
        } else {
          curPaper = null;
          Router.replace('/book/exam');
          toast('ยังไม่ได้นำเข้าแพ็กข้อสอบชุดนี้ กรุณาเลือกไฟล์ .limupack เพื่อนำเข้าก่อนเริ่มสอบ', { icon: 'info', ms: 4200 });
          refreshImportedPacks(true);
          draw();
        }
      });
      return;
    }

    setFullscreenClass(true);
    // Capture ALL scroll containers (both Paper & CBT) before redrawing
    let scrollSnap = null;
    if (opts.keepScroll) {
      const readXY = el => el ? [el.scrollTop, el.scrollLeft] : null;
      scrollSnap = {
        stage: readXY($('#exStage')),
        center: readXY($('.ex-cti-center-wrap', body)),
        split: readXY($('.ex-cti-split', body)),
        panes: $$('.ex-cti-pane', body).map(p => [p.scrollTop, p.scrollLeft]),
        omr: readXY($('.ex-omr-body', body)),
        nums: readXY($('.ex-cti-nums', body)),
        secNav: readXY($('.ex-sec-nav', body)),
        steps: readXY($('.ex-strict-steps', body)),
        sheet: readXY($('.ex-sheet-scroll', body))
      };
    }
    body.innerHTML = renderCBT(cat, pack);
    if (scrollSnap) {
      const applyXY = (el, xy) => {
        if (!el || !xy) return;
        const prevB = el.style.scrollBehavior;
        el.style.scrollBehavior = 'auto';
        el.scrollTop = xy[0];
        el.scrollLeft = xy[1];
        el.style.scrollBehavior = prevB;
      };
      applyXY($('#exStage'), scrollSnap.stage);
      applyXY($('.ex-cti-center-wrap', body), scrollSnap.center);
      applyXY($('.ex-cti-split', body), scrollSnap.split);
      $$('.ex-cti-pane', body).forEach((p, i) => { if (scrollSnap.panes[i]) applyXY(p, scrollSnap.panes[i]); });
      applyXY($('.ex-omr-body', body), scrollSnap.omr);
      applyXY($('.ex-cti-nums', body), scrollSnap.nums);
      applyXY($('.ex-sec-nav', body), scrollSnap.secNav);
      applyXY($('.ex-strict-steps', body), scrollSnap.steps);
      applyXY($('.ex-sheet-scroll', body), scrollSnap.sheet);
    }
    if (opts.keepAudio) syncAudioUI();
    if (curTab === 'speaking' && examSpec(pack).hasSpeaking) {
      pack.speaking.tasks.forEach(t => syncSpeakingUI(t.n));
    }
  }

  /* Zero-rebuild in-place DOM update for answer selection (eliminates all flicker & scroll jump) */
  function patchPickInPlace(pack, ps, touched) {
    const root = $('#exPaper');
    if (!root || !pack || !ps) return false;
    const isStrict = isStrictRunning(ps);
    touched.forEach(qn => {
      const q = pack.written.questions.find(x => x.n === qn);
      if (!q) return;
      const ans = ps.ans[qn] || '';
      $$(`[data-ex-pick^="${qn}:"]`, root).forEach(btn => {
        const k = btn.dataset.exPick.split(':')[1];
        btn.classList.toggle('sel', !!ans && k === ans);
      });
      if (q.type === 'order') {
        const blank = $(`#exPQ_${qn} .ex-pdf-order-blank`, root);
        if (blank) blank.textContent = ans ? ans.split('').join(' ') : '　　　';
      }
      const statEl = $(`[data-ex-qstat="${qn}"]`, root);
      if (statEl) {
        if (isStrict) {
          statEl.textContent = ans
            ? (q.type === 'tf' ? (ans === 'T' ? '（已选 对）' : '（已选 错）') : `（已选 ${ans}）`)
            : '（未答）';
        } else {
          const disp = q.type === 'tf' ? (ans === 'T' ? '对 (ถูก)' : '错 (ผิด)') : ans;
          statEl.textContent = ans ? `เลือก ${disp}` : 'ยังไม่ได้เลือก';
        }
      }
      const numBtn = $(`.ex-cti-num[data-ex-goto="${qn}"]`, root);
      if (numBtn) numBtn.classList.toggle('ans', !!ans);
    });
    // Sync active question focus rings without scrolling
    const omr = $('#exOmr');
    if (omr) {
      $$('.ex-omr-row.cur', omr).forEach(r => r.classList.remove('cur'));
      const curNum = $(`.ex-omr-num[data-ex-omr-jump="${curQ}"]`, omr);
      if (curNum && curNum.parentElement) curNum.parentElement.classList.add('cur');
    }
    $$('.ex-cti-subq.active', root).forEach(el => el.classList.remove('active'));
    const curSub = $(`#exQ_${curQ}`, root);
    if (curSub && curSub.classList.contains('ex-cti-subq')) curSub.classList.add('active');

    // Sync live answered counters
    const stats = calcStats(pack, ps);
    const subBtn = $('[data-ex-cnt="submit"]', root);
    if (subBtn) subBtn.innerHTML = `${svg('check', 'sm')} ส่ง (${stats.answered}/${stats.totalObj})`;
    const navCnt = $('[data-ex-cnt="nav"]', root);
    if (navCnt && ps.mode !== 'review') {
      navCnt.textContent = `ตอบแล้ว ${stats.answered}/${stats.totalObj} ข้อ · เขียน ${stats.wDone}/${stats.writeTotal}`;
    }
    const omrCnt = $('[data-ex-cnt="omr"]', root);
    if (omrCnt) {
      if (isStrict) {
        const so = strictSecObj(pack);
        const sQs = pack.written.questions.filter(q => q.n >= so.start && q.n <= so.end);
        const cnt = sQs.filter(q => !isWritingQ(q) ? !!ps.ans[q.n] : (String(ps.ans[q.n] || '').trim().length > 0 || (ps.paperDone && ps.paperDone[q.n]))).length;
        omrCnt.textContent = strictSec === 'W' ? `已作答 ${cnt}/${sQs.length}` : `已涂 ${cnt}/${sQs.length}`;
      } else if (ps.mode !== 'review') {
        omrCnt.textContent = `ฝนแล้ว ${stats.answered}/${stats.totalObj}`;
      }
    }
    const strictStrip = $('[data-ex-cnt="strict-strip"]', root);
    if (strictStrip && isStrict) {
      const so = strictSecObj(pack);
      const curQs = pack.written.questions.filter(q => q.n >= so.start && q.n <= so.end);
      const secAns = curQs.filter(q => !isWritingQ(q) ? !!ps.ans[q.n] : String(ps.ans[q.n] || '').trim().length > 0).length;
      strictStrip.textContent = `答题卡（${secAns}/${curQs.length}）`;
    }
    return true;
  }

  function applyAnswerPick(pack, ps, n, k) {
    if (!pack || !ps) return;
    curQ = n;
    const q = pack.written.questions.find(x => x.n === n);
    const touched = [n];
    if (ps.mode === 'exam' && q && q.group && (q.type === 'bank' || q.type === 'cloze_sent')) {
      if (ps.ans[n] === k) {
        delete ps.ans[n];
      } else {
        pack.written.questions.forEach(other => {
          if (other.n !== n && other.group === q.group && ps.ans[other.n] === k) {
            delete ps.ans[other.n];
            touched.push(other.n);
          }
        });
        ps.ans[n] = k;
      }
    } else {
      ps.ans[n] = k;
    }
    saveState(); sfx('tap');
    const needsRedraw = ps.mode === 'review' || curTab === 'wrong'
      || touched.some(qn => ps.rev[qn])
      || (q && (q.type === 'bank' || q.type === 'cloze_sent'));
    if (!needsRedraw && patchPickInPlace(pack, ps, touched)) return;
    draw({ keepAudio: true, keepScroll: true });
  }

  /* ---------- Hook into Book Lifecycle ---------- */
  const show0 = Book.show, render0 = Book.render;
  Book.show = function (id) {
    if (id === ID) {
      parseExamRoute();
    } else {
      setFullscreenClass(false);
      stopAudio(); stopTimer(); stopSpeakingSession(true);
      strictPhase = 'briefing';
    }
    return show0.apply(this, arguments);
  };
  Book.render = function () {
    const r = render0.apply(this, arguments);
    const on = this.id === ID;
    $('#v-book').classList.toggle('ex-on', on);
    if (!on) setFullscreenClass(false);
    if (on) draw();
    return r;
  };
  addEventListener('hashchange', () => {
    if (!location.hash.startsWith('#/book/exam')) {
      setFullscreenClass(false);
      stopAudio(); stopTimer(); stopSpeakingSession(true);
      strictPhase = 'briefing';
    }
  });
  document.addEventListener('fullscreenchange', () => {
    if (Book.id === ID && curPaper) draw({ keepAudio: true, keepSpk: true, keepScroll: true });
  });

  /* Keyboard Shortcuts for Real CBT Exam Feel */
  document.addEventListener('keydown', e => {
    if (Book.id !== ID || !curPaper) return;
    if ($('#exConfirmModal') || $('#exHistModal')) return;
    if (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    if (typeof Sheet !== 'undefined' && Sheet.isOpen && Sheet.isOpen()) return;
    const pack = packData(curPaper);
    if (!pack) return;
    const ps = pStore(curPaper);
    if (isStrictMode(ps) && strictPhase !== 'running') return;

    if (isPaperFmt()) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); navigateStep(pack, ps, 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); navigateStep(pack, ps, -1); }
    else if (curTab === 'written' && (ps.mode === 'exam' || isStrictRunning(ps)) && curQ <= examSpec(pack).objEnd) {
      const rawKey = String(e.key || '').toLowerCase();
      const kMap = { a: 'A', b: 'B', c: 'C', d: 'D', e: 'E', f: 'F', '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
      const tfMap = { t: 'T', '1': 'T', y: 'T', f: 'F', '2': 'F', n: 'F' };
      const q = pack.written.questions[curQ - 1];
      if (q && q.type === 'tf' && tfMap[rawKey]) {
        applyAnswerPick(pack, ps, q.n, tfMap[rawKey]);
      } else if (kMap[rawKey] && q && q.type === 'mcq' && q.options && q.options[kMap[rawKey]]) {
        applyAnswerPick(pack, ps, q.n, kMap[rawKey]);
      } else if (rawKey === 'f') {
        if (ps.wrong[curQ]) delete ps.wrong[curQ]; else ps.wrong[curQ] = true;
        saveState(); sfx(ps.wrong[curQ] ? 'on' : 'off');
        draw({ keepAudio: true, keepScroll: true });
      }
    }
  });

  function navigateStep(pack, ps, dir) {
    if (isStrictRunning(ps)) {
      const units = getStrictUnits(pack, strictSec);
      if (strictIntroMode && dir > 0) {
        strictIntroMode = false;
        curQ = units[0] ? units[0].startN : 1;
        sfx('tap'); draw({ keepAudio: true });
        return;
      }
      const uIdx = strictUnitIdxForQ(units, curQ) + dir;
      if (uIdx >= 0 && uIdx < units.length) {
        strictIntroMode = false;
        curQ = units[uIdx].startN;
        sfx('tap'); draw({ keepAudio: true });
      }
      return;
    }
    if (ps && (ps.mode === 'review' || ps.mode === 'exam')) {
      if (curTab === 'speaking') {
        const next = curSpk + dir;
        if (next >= 1 && next <= pack.speaking.tasks.length) {
          curSpk = next; sfx('tap'); draw();
        }
      } else if (curTab === 'wrong') {
        const wrongQs = pack.written.questions.filter(q => ps.wrong[q.n]);
        const next = curWrongIdx + dir;
        if (next >= 0 && next < wrongQs.length) {
          curWrongIdx = next; sfx('tap'); draw();
        }
      } else {
        const units = getAllWrittenUnits(pack);
        const uIdx = strictUnitIdxForQ(units, curQ) + dir;
        if (uIdx >= 0 && uIdx < units.length) {
          curQ = units[uIdx].startN; sfx('tap'); draw({ keepAudio: curQ <= examSpec(pack).secL.end });
        }
      }
      return;
    }
    if (curTab === 'written') {
      const next = Math.max(1, Math.min(pack.written.questions.length, curQ + dir));
      if (next !== curQ) {
        curQ = next; sfx('tap');
        let el = $(`#exPQ_${curQ}`) || $(`#exQ_${curQ}`);
        if (!el) { curSec = 'ALL'; draw({ keepAudio: true }); el = $(`#exPQ_${curQ}`) || $(`#exQ_${curQ}`); }
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.remove('jump-hl'); void el.offsetWidth; el.classList.add('jump-hl');
        }
        $$('.ex-cell.cur', $('#exPaper')).forEach(c => c.classList.remove('cur'));
        const cell = $(`.ex-cell[data-ex-goto="${curQ}"]`);
        if (cell) cell.classList.add('cur');
      }
    } else if (curTab === 'speaking') {
      const next = curSpk + dir;
      if (next >= 1 && next <= pack.speaking.tasks.length) {
        curSpk = next; sfx('tap');
        const el = $(`#exSpk_${curSpk}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          el.classList.remove('jump-hl'); void el.offsetWidth; el.classList.add('jump-hl');
        }
        $$('.ex-cell.cur', $('#exPaper')).forEach(c => c.classList.remove('cur'));
        const cell = $(`.ex-cell[data-ex-spk="${curSpk}"]`);
        if (cell) cell.classList.add('cur');
      }
    } else if (curTab === 'wrong') {
      const wrongQs = pack.written.questions.filter(q => ps.wrong[q.n]);
      const next = curWrongIdx + dir;
      if (next >= 0 && next < wrongQs.length) {
        curWrongIdx = next; sfx('tap');
        const el = $(`#exPQ_${wrongQs[curWrongIdx].n}`) || $(`#exQ_${wrongQs[curWrongIdx].n}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.remove('jump-hl'); void el.offsetWidth; el.classList.add('jump-hl');
        }
      }
    }
  }

  /* ---------- Pre-Exam Start Confirmation (Fresh Attempt vs Resume Latest) ---------- */
  function hasSavedAttempt(pid, tab) {
    const p = pStore(pid);
    const cat = byId(pid);
    const pk = packData(pid);
    const objEnd = pk ? examSpec(pk).objEnd : ((cat && cat.totalObj) || (cat && cat.system === '2.0' ? 85 : 64));
    const totalW = pk ? examSpec(pk).totalW : (objEnd === 85 ? 100 : 70);
    if (tab === 'speaking') {
      const noteN = Object.values(p.sNotes || {}).filter(v => String(v || '').trim()).length;
      const recN = Object.keys(spkBlobs).length;
      const chkN = Object.values(p.sChk || {}).filter(Boolean).length;
      return { has: noteN > 0 || recN > 0 || chkN > 0, noteN, recN, chkN, objEnd, writeTotal: totalW - objEnd };
    }
    const objN = Object.keys(p.ans || {}).filter(k => +k >= 1 && +k <= objEnd && p.ans[k]).length;
    const wN = Object.keys(p.ans || {}).filter(k => +k > objEnd && String(p.ans[k] || '').trim()).length;
    return { has: objN > 0 || wN > 0 || !!p.submitted, objN, wN, objEnd, writeTotal: totalW - objEnd, submitted: !!p.submitted };
  }

  function findNextUnansweredQ(p, pid) {
    const cat = pid ? byId(pid) : null;
    const pk = pid ? packData(pid) : null;
    const objEnd = pk ? examSpec(pk).objEnd : ((cat && cat.totalObj) || (cat && cat.system === '2.0' ? 85 : 64));
    const totalW = pk ? examSpec(pk).totalW : (objEnd === 85 ? 100 : 70);
    for (let n = 1; n <= objEnd; n++) {
      if (!p.ans[n]) return n;
    }
    for (let n = objEnd + 1; n <= totalW; n++) {
      if (!String(p.ans[n] || '').trim()) return n;
    }
    return 1;
  }

  function launchPaper(pid, tab, mode, fresh) {
    const p = pStore(pid);
    const cat = byId(pid);
    const pk = packData(pid);
    const defMin = pk ? examSpec(pk).totalMin : (cat && cat.system === '2.0' ? 95 : 75);
    const targetTab = tab || 'written';
    if (mode === 'strict') {
      stopTimer(); stopAudio();
      strictPhase = 'briefing';
      strictSec = 'L';
      strictAudEnded = false;
      strictAudBlocked = false;
      strictPaperTransfer = false;
      strictToneTested = false;
      p.mode = 'strict';
      curSec = 'L';
      curQ = 1;
      showSummary = false;
      sheetOpen = false;
      saveState();
      if (Book.id === ID && curPaper === pid && curTab === 'written') draw();
      else Router.go(`/book/exam/${pid}/written`);
      return;
    }

    if (fresh) {
      if (targetTab === 'speaking') {
        p.sNotes = {}; p.sChk = {}; p.sRev = {};
        Object.keys(spkBlobs).forEach(k => { try { URL.revokeObjectURL(spkBlobs[k]); } catch (e) {} delete spkBlobs[k]; });
        curSpk = 1;
      } else {
        p.ans = {}; p.rev = {}; p.wChk = {}; p.paperDone = {}; p.submitted = false;
        paperExpSet.clear();
        curSec = 'ALL'; curQ = 1;
        setTimerMin(defMin);
      }
    } else if (targetTab === 'written') {
      curSec = 'ALL';
      curQ = mode === 'exam' ? findNextUnansweredQ(p, pid) : 1;
      if (mode === 'exam' && !timerRunning) setTimerMin(defMin);
    }

    if (mode) {
      p.mode = mode;
      if (mode === 'review') { stopTimer(); eStore().py = true; eStore().th = true; }
      else { showSummary = false; if (fresh) { eStore().py = false; eStore().th = false; } }
    }
    showSummary = mode === 'review' && p.submitted;
    curWrongIdx = 0; sheetOpen = false;
    saveState();

    const scrollToCur = () => {
      if (targetTab === 'written' && !fresh && mode === 'exam' && curQ > 1) {
        setTimeout(() => {
          const el = $(`#exPQ_${curQ}`) || $(`#exQ_${curQ}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.remove('jump-hl'); void el.offsetWidth; el.classList.add('jump-hl');
          }
        }, 80);
      }
    };

    if (Book.id === ID && curPaper === pid && curTab === targetTab) {
      draw();
      scrollToCur();
    } else {
      Router.go(`/book/exam/${pid}/${targetTab}`);
      scrollToCur();
    }
    if (fresh && mode === 'exam') {
      toast(targetTab === 'speaking'
        ? 'เริ่มซ้อมสอบพูดรอบใหม่เรียบร้อย พร้อมข้อ 1 แล้ว'
        : `เริ่มซ้อมสอบรอบใหม่เรียบร้อย จับเวลาเต็ม ${defMin} นาทีได้เลย`, { icon: 'clock', ms: 2400 });
    }
  }

  function openExamWithPrompt(pid, tab, mode) {
    const targetTab = tab || 'written';
    if (mode === 'strict') {
      const prog = hasSavedAttempt(pid, 'written');
      if (prog.has) {
        showConfirmModal({
          title: 'เข้าสู่โหมดจำลองสอบจริงเข้มข้น (จีนล้วน)',
          message: 'โหมดนี้จำลองห้องสอบ CTI จริงแบบภาษาจีนล้วน เมื่อกดเริ่มสอบในหน้าถัดไป คำตอบที่ทำค้างไว้จะถูกล้างเพื่อเริ่มจับเวลาใหม่ตั้งแต่พาร์ทฟัง',
          warnText: `พบคำตอบทำค้างอยู่ ${prog.objN}/${prog.objEnd} ข้อ (คะแนนสูงสุดและ 错题本 จะไม่ถูกลบ)`,
          okText: 'เข้าสู่หน้าเตรียมสอบ',
          cancelText: 'ยกเลิก',
          icon: 'shield'
        }).then(ok => {
          if (ok) { sfx('tap'); launchPaper(pid, 'written', 'strict', false); }
        });
        return;
      }
      launchPaper(pid, 'written', 'strict', false);
      return;
    }
    if (mode !== 'exam') {
      launchPaper(pid, targetTab, mode, false);
      return;
    }
    const prog = hasSavedAttempt(pid, targetTab);
    if (!prog.has || typeof Sheet === 'undefined') {
      launchPaper(pid, targetTab, 'exam', true);
      return;
    }
    const cat = byId(pid);
    const isSpk = targetTab === 'speaking';
    let statText = '';
    if (isSpk) {
      const parts = [];
      if (prog.noteN) parts.push(`จดร่างแล้ว ${prog.noteN}/5 ข้อ`);
      if (prog.recN) parts.push(`อัดเสียงไว้ ${prog.recN}/5 ข้อ`);
      if (!parts.length && prog.chkN) parts.push(`เช็กประเด็นไว้แล้ว ${prog.chkN} จุด`);
      statText = `พบประวัติสอบพูดรอบล่าสุด: ${parts.join(' · ')}`;
    } else {
      const parts = [];
      if (prog.objN) parts.push(`ทำข้อเลือกแล้ว ${prog.objN}/${prog.objEnd} ข้อ`);
      if (prog.wN) parts.push(`เขียนแล้ว ${prog.wN}/${prog.writeTotal} ข้อ`);
      if (prog.submitted) parts.push('ส่งตรวจแล้ว');
      statText = `พบประวัติรอบล่าสุด: ${parts.join(' · ')}`;
    }

    const fmtNow = eStore().fmt || 'cbt';
    const strictDesc = f => f === 'paper'
      ? 'กระดาษ 2 คอลัมน์จีนล้วน + 答题卡 · ฟังรวดเดียว + ฝนกระดาษ 5 นาที → อ่าน 30 → เขียน 25 นาที'
      : 'หน้าจอ CTI จีนล้วน 100% · ฟังรวดเดียวห้ามกรอกลับ · ล็อกเวลา 22→30→25 นาที ห้ามย้อนหมวด';

    const body = `<div class="ex-start-sheet">
      <div class="ex-start-head">
        <span class="ex-start-ic">${svg(isSpk ? 'mic' : (fmtNow === 'paper' ? 'paper' : 'monitor'), 'lg')}</span>
        <div>
          <h3>เริ่มซ้อมสอบ${isSpk ? 'พูด' : ''} · <span class="hz" lang="zh-Hans">${esc(cat ? cat.zh : pid)}</span></h3>
          <p>ในการสอบจริงไม่สามารถหยุดพักแล้วกลับมาทำต่อได้ เลือกรูปแบบห้องสอบและเลือกว่าจะเริ่มใหม่หรือทำต่อจากรอบล่าสุด</p>
        </div>
      </div>
      ${!isSpk ? `<div class="ex-fmt-seg light" role="group" aria-label="เลือกรูปแบบห้องสอบ">
        <button type="button" class="${fmtNow !== 'paper' ? 'on' : ''}" data-ex-sheet-fmt="cbt">${svg('monitor', 'sm')} คอมพิวเตอร์ (机考)</button>
        <button type="button" class="${fmtNow === 'paper' ? 'on' : ''}" data-ex-sheet-fmt="paper">${svg('paper', 'sm')} กระดาษ 2 คอลัมน์ (纸考)</button>
      </div>` : ''}
      <div class="ex-start-stat">${svg('doc', 'sm')} <span>${esc(statText)}</span></div>
      <div class="ex-start-choices">
        <button type="button" class="ex-start-opt primary" data-ex-go="fresh">
          <span class="ex-start-opt-ic">${svg('retry', 'sm')}</span>
          <div>
            <b>เริ่มสอบใหม่ทั้งหมด (ซ้อมทั่วไป)</b>
            <small>${isSpk ? 'ล้างร่างบทพูดและเสียงอัดเดิมทั้งหมด แล้วเริ่มตั้งแต่ข้อ 1' : `ล้างคำตอบเดิมทั้งหมด · เริ่มที่ข้อ 1 · รีเซ็ตเวลาเต็มชุด`}</small>
          </div>
        </button>
        ${!isSpk ? `<button type="button" class="ex-start-opt strict" data-ex-go="strict">
          <span class="ex-start-opt-ic">${svg('shield', 'sm')}</span>
          <div>
            <b>จำลองสอบจริงเข้มข้น (จีนล้วน · ล็อกพาร์ต)</b>
            <small id="exStartStrictSub">${strictDesc(fmtNow)}</small>
          </div>
        </button>` : ''}
        <button type="button" class="ex-start-opt" data-ex-go="resume">
          <span class="ex-start-opt-ic">${svg('play', 'sm')}</span>
          <div>
            <b>ทำต่อจากรอบล่าสุด</b>
            <small>${isSpk ? 'เก็บโน้ตและเสียงอัดเดิมไว้ แล้วฝึกต่อจากจุดเดิม' : `เก็บคำตอบเดิมไว้ (${prog.objN}/${prog.objEnd} ข้อ) แล้วข้ามไปทำต่อจากข้อที่ยังไม่ตอบ`}</small>
          </div>
        </button>
      </div>
      <p class="ex-start-note">หมายเหตุ: การเริ่มสอบใหม่จะไม่ลบประวัติคะแนนสูงสุด และจะไม่ลบรายการในสมุด 错题本</p>
    </div>`;
    const foot = `<button type="button" class="btn" data-ex-go="cancel">ยกเลิก</button>`;
    Sheet.open(body, foot);
    const onPick = e => {
      const fmtBtn = e.target.closest('[data-ex-sheet-fmt]');
      if (fmtBtn) {
        const nf = fmtBtn.dataset.exSheetFmt === 'paper' ? 'paper' : 'cbt';
        eStore().fmt = nf;
        saveState();
        sfx('tap');
        $$('[data-ex-sheet-fmt]', $('#sheetBody')).forEach(b => b.classList.toggle('on', b.dataset.exSheetFmt === nf));
        const sub = $('#exStartStrictSub');
        if (sub) sub.textContent = strictDesc(nf);
        const ic = $('.ex-start-ic', $('#sheetBody'));
        if (ic && !isSpk) ic.innerHTML = svg(nf === 'paper' ? 'paper' : 'monitor', 'lg');
        return;
      }
      const btn = e.target.closest('[data-ex-go]');
      if (!btn) return;
      const act = btn.dataset.exGo;
      Sheet.close();
      if (act === 'fresh') { sfx('tap'); launchPaper(pid, targetTab, 'exam', true); }
      else if (act === 'strict') { sfx('tap'); launchPaper(pid, 'written', 'strict', false); }
      else if (act === 'resume') { sfx('tap'); launchPaper(pid, targetTab, 'exam', false); }
    };
    $('#sheetBody').onclick = onPick;
    $('#sheetFoot').onclick = onPick;
  }

  /* ---------- Interactive Event Delegation ---------- */
  $('#bkBody').addEventListener('click', e => {
    if (Book.id !== ID) return;
    const cat = curPaper ? byId(curPaper) : null;
    const pack = cat ? packData(cat.id) : null;
    const ps = cat ? pStore(cat.id) : null;

    // 0. Open Settings Import/Export Hub & delete imported pack
    if (e.target.closest('[data-ex-go-settings]')) {
      sfx('tap');
      if (typeof LimuPack !== 'undefined' && LimuPack.goToSettingsHub) LimuPack.goToSettingsHub();
      else Router.go('/settings');
      return;
    }
    const delPackBtn = e.target.closest('[data-ex-del-pack]');
    if (delPackBtn && typeof LimuPack !== 'undefined') {
      const pid = delPackBtn.dataset.exDelPack;
      showConfirmModal({
        title: 'ลบแพ็กข้อสอบออกจากเครื่องนี้',
        message: 'ไฟล์เสียงและข้อมูลข้อสอบของชุดนี้จะถูกลบออกจากหน่วยความจำในเครื่อง และคุณสามารถนำเข้าไฟล์ .limupack ใหม่ได้ทุกเมื่อ',
        warnText: 'ประวัติคะแนนสูงสุดและรายการในสมุด 错题本 จะยังคงอยู่ครบ',
        warnOk: true,
        okText: 'ลบแพ็กข้อสอบ',
        cancelText: 'ยกเลิก',
        danger: true,
        icon: 'trash'
      }).then(ok => {
        if (!ok) return;
        sfx('tap');
        LimuPack.remove('exam', pid).then(() => {
          if (window.OFFY_EXAM && window.OFFY_EXAM[pid]) delete window.OFFY_EXAM[pid];
          return refreshImportedPacks(true);
        }).then(() => {
          toast('ลบแพ็กข้อสอบออกจากเครื่องเรียบร้อยแล้ว', { icon: 'check', ms: 2600 });
        }).catch(() => {
          toast('ลบแพ็กไม่สำเร็จ กรุณาลองอีกครั้ง', { icon: 'info' });
        });
      });
      return;
    }

    // 0b. 2-Tier Exam Hub Filters & CBT ↔ Paper Format Switcher
    const fmtSw = e.target.closest('[data-ex-fmt]');
    if (fmtSw) {
      if (ps && isStrictRunning(ps)) return;
      const nf = fmtSw.dataset.exFmt === 'paper' ? 'paper' : 'cbt';
      if (eStore().fmt !== nf) {
        eStore().fmt = nf;
        saveState();
        sfx('tap');
        draw({ keepAudio: true });
        if (!ps || ps.mode !== 'strict') {
          toast(nf === 'paper'
            ? 'สลับเป็นมุมมอง แบบกระดาษ 2 คอลัมน์ (纸考) + 答题卡 แล้ว'
            : 'สลับเป็นมุมมอง แบบคอมพิวเตอร์ (机考 CTI) แล้ว', { icon: 'info', ms: 2000 });
        }
      }
      return;
    }
    const sysBtn = e.target.closest('[data-ex-ov-sys]');
    if (sysBtn) {
      ovSys = sysBtn.dataset.exOvSys || 'all';
      ovLv = 'all';
      sfx('tap'); draw({ keepAudio: true }); return;
    }
    const tierBtn = e.target.closest('[data-ex-ov-tier]');
    if (tierBtn) {
      ovTier = tierBtn.dataset.exOvTier || 'all';
      ovLv = 'all';
      sfx('tap'); draw({ keepAudio: true }); return;
    }
    const lvBtn = e.target.closest('[data-ex-ov-lv]');
    if (lvBtn) {
      ovLv = lvBtn.dataset.exOvLv || 'all';
      sfx('tap'); draw({ keepAudio: true }); return;
    }
    if (e.target.closest('[data-ex-ov-ready]')) {
      ovReadyOnly = !ovReadyOnly;
      sfx('tap'); draw({ keepAudio: true }); return;
    }
    if (e.target.closest('[data-ex-ov-reset]')) {
      ovSys = 'all'; ovTier = 'all'; ovLv = 'all'; ovReadyOnly = false;
      sfx('tap'); draw({ keepAudio: true }); return;
    }

    // 0c. Paper Mode OMR Bubble Drawer Toggle, Jump, & Expandable 4-Part Explanations
    if (e.target.closest('[data-ex-omr-tog]')) {
      omrOpen = !omrOpen;
      sfx('tap');
      draw({ keepAudio: true, keepScroll: true });
      return;
    }
    const omrJump = e.target.closest('[data-ex-omr-jump]');
    if (omrJump) {
      const n = +omrJump.dataset.exOmrJump;
      curQ = n;
      sfx('tap');
      $$('.ex-omr-row.cur', $('#exOmr')).forEach(r => r.classList.remove('cur'));
      if (omrJump.parentElement && omrJump.parentElement.classList.contains('ex-omr-row')) {
        omrJump.parentElement.classList.add('cur');
      }
      const el = $(`#exPQ_${n}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.remove('jump-hl'); void el.offsetWidth; el.classList.add('jump-hl');
      }
      if (window.innerWidth <= 1080) {
        omrOpen = false;
        const ws = $('.ex-pdf-ws');
        if (ws) ws.classList.add('omr-closed');
      }
      return;
    }
    const pexpBtn = e.target.closest('[data-ex-pexp]');
    if (pexpBtn) {
      const n = +pexpBtn.dataset.exPexp;
      if (paperExpAll) {
        paperExpAll = false;
        if (pack) pack.written.questions.forEach(q => { if (q.n !== n) paperExpSet.add(q.n); });
      } else if (paperExpSet.has(n)) {
        paperExpSet.delete(n);
      } else {
        paperExpSet.add(n);
      }
      sfx('tap');
      draw({ keepAudio: true, keepScroll: true });
      return;
    }
    if (e.target.closest('[data-ex-pexp-all]')) {
      paperExpAll = !paperExpAll;
      if (!paperExpAll) paperExpSet.clear();
      sfx('tap');
      draw({ keepAudio: true, keepScroll: true });
      return;
    }

    // 1. Open paper from shelf (asks Fresh vs Resume if prior exam attempt exists!)
    const openBtn = e.target.closest('[data-ex-open]');
    if (openBtn) {
      const [pid, tab, mode] = openBtn.dataset.exOpen.split(':');
      sfx('tap');
      openExamWithPrompt(pid, tab || 'written', mode || 'exam');
      return;
    }

    // 2. Exit to Exam Shelf (Normal or Strict CBT)
    if (e.target.closest('[data-ex-strict-exit]')) {
      const doExit = () => {
        stopAudio(); stopTimer();
        strictPhase = 'briefing';
        if (ps && ps.mode === 'strict') { ps.mode = 'exam'; saveState(); }
        sfx('tap');
        Router.up('/book/exam');
      };
      if (ps && isStrictRunning(ps)) {
        showConfirmModal({
          cti: true,
          title: '系统提示 · 退出考试',
          message: '确定要提前退出本次 HSK 真实考试模拟吗？退出后将停止当前计时与录音播放。',
          warnText: '当前已作答内容将被保留，您可以随时在目录中继续或查看解析。',
          okText: '确认退出',
          cancelText: '继续考试',
          danger: true,
          icon: 'alert'
        }).then(ok => { if (ok) doExit(); });
        return;
      }
      doExit();
      return;
    }
    if (e.target.closest('[data-ex-test-tone]')) {
      playBeep(523, 0.14);
      setTimeout(() => playBeep(659, 0.14), 160);
      setTimeout(() => playBeep(784, 0.22), 320);
      strictToneTested = true;
      draw({ keepAudio: true });
      return;
    }
    if (e.target.closest('[data-ex-strict-start]') && pack && ps) {
      ps.ans = {}; ps.rev = {}; ps.wChk = {}; ps.paperDone = {}; ps.submitted = false;
      ps.mode = 'strict';
      strictPhase = 'running';
      strictSec = 'L';
      strictIntroMode = true;
      strictPaperTransfer = false;
      strictLastAutoUnit = -1;
      curTab = 'written';
      curSec = 'L';
      curQ = 1;
      showSummary = false;
      sheetOpen = false;
      saveState();
      sfx('pop');
      const spStart = examSpec(pack);
      startStrictTimer(isPaperFmt() ? spStart.secL.minPaper : spStart.secL.min);
      draw({ keepAudio: true });
      startStrictListeningAudio(pack);
      return;
    }
    if (e.target.closest('[data-ex-cti-skip-intro]') && pack && ps && isStrictRunning(ps)) {
      strictIntroMode = false;
      curQ = 1;
      sfx('tap'); draw({ keepAudio: true });
      return;
    }
    if (e.target.closest('[data-ex-cti-prev]') && pack && ps && (isStrictRunning(ps) || ps.mode === 'review' || ps.mode === 'exam')) {
      navigateStep(pack, ps, -1); return;
    }
    if (e.target.closest('[data-ex-cti-next]') && pack && ps && (isStrictRunning(ps) || ps.mode === 'review' || ps.mode === 'exam')) {
      navigateStep(pack, ps, 1); return;
    }
    // Live Font-Size Switcher (小 / 中 / 大 — zero full redraw, audio keeps playing!)
    const fsBtn = e.target.closest('[data-ex-fs-sz]');
    if (fsBtn) {
      const sz = fsBtn.dataset.exFsSz;
      if (['sm', 'md', 'lg'].includes(sz)) {
        const st = eStore();
        st.sz = sz;
        saveState(); sfx('tap');
        const root = $('#exPaper');
        if (root) {
          root.classList.remove('fs-sm', 'fs-md', 'fs-lg');
          root.classList.add(`fs-${sz}`);
          $$('[data-ex-fs-sz]', root).forEach(b => b.classList.toggle('on', b.dataset.exFsSz === sz));
        }
      }
      return;
    }
    if (e.target.closest('[data-ex-strict-aud-go]') && pack && ps) {
      startStrictListeningAudio(pack);
      return;
    }
    if (e.target.closest('[data-ex-strict-next]') && pack && ps && isStrictRunning(ps)) {
      const so = strictSecObj(pack);
      const curQs = pack.written.questions.filter(q => q.n >= so.start && q.n <= so.end);
      const ansCount = curQs.filter(q => !isWritingQ(q) ? !!ps.ans[q.n] : (String(ps.ans[q.n] || '').trim().length > 0 || (ps.paperDone && ps.paperDone[q.n]))).length;
      const unans = curQs.length - ansCount;
      const isLast = strictSec === 'W';
      const title = isLast ? '系统提示 · 交卷确认' : `系统提示 · ${so.nextLbl}`;
      const message = strictSec === 'L'
        ? '确定结束“一、听力”部分并进入“二、阅读”部分吗？进入后将无法返回修改听力答案，听力录音也将停止。'
        : strictSec === 'R'
          ? '确定结束“二、阅读”部分并进入“三、写作”部分吗？进入后将无法返回修改阅读答案。'
          : '确定立即提交试卷并结束本次考试吗？交卷后系统将自动评分并开放完整四维解析。';
      const warnText = unans > 0
        ? `当前部分尚有 ${unans} / ${curQs.length} 题未作答，切换后无法返回补答。`
        : `当前部分全部 ${curQs.length} 题均已作答。`;
      showConfirmModal({
        cti: true,
        title,
        message,
        warnText,
        warnOk: unans === 0,
        okText: isLast ? '确认交卷' : `确认${so.nextLbl}`,
        cancelText: '返回检查',
        danger: isLast,
        icon: isLast ? 'check' : 'alert'
      }).then(ok => {
        if (!ok) return;
        sfx('tap');
        advanceStrictSection(false);
      });
      return;
    }
    if (e.target.closest('[data-ex-shelf]')) {
      sfx('tap');
      Router.up('/book/exam');
      return;
    }

    // 3. Browser Fullscreen API toggle
    if (e.target.closest('[data-ex-fs]')) {
      sfx('tap');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
      return;
    }

    // 4. Mobile answer sheet drawer toggle
    if (e.target.closest('[data-ex-sheet-tog]')) {
      sheetOpen = !sheetOpen;
      const sh = $('#exSheet'); if (sh) sh.classList.toggle('open', sheetOpen);
      sfx('tap'); return;
    }
    if (e.target.closest('[data-ex-sheet-close]')) {
      sheetOpen = false;
      const sh = $('#exSheet'); if (sh) sh.classList.remove('open');
      sfx('tap'); return;
    }

    // 5. Mode switch (Exam vs Review — prompts Fresh vs Resume when entering Exam mode with saved answers)
    const modeBtn = e.target.closest('[data-ex-mode]');
    if (modeBtn && ps && cat) {
      const next = modeBtn.dataset.exMode;
      if (ps.mode !== next) {
        if (next === 'exam') {
          sfx('tap');
          openExamWithPrompt(cat.id, curTab === 'speaking' ? 'speaking' : 'written', 'exam');
        } else {
          ps.mode = next;
          stopTimer(); eStore().py = true; eStore().th = true;
          saveState(); sfx('tap');
          draw({ keepAudio: true });
        }
      }
      return;
    }

    // 6. Top Section Filter (ALL / L / R / W)
    const secBtn = e.target.closest('[data-ex-sec]');
    if (secBtn && pack) {
      const sp = examSpec(pack);
      const sec = secBtn.dataset.exSec;
      curTab = 'written';
      curSec = sec;
      curQ = sec === 'R' ? sp.secR.start : sec === 'W' ? sp.secW.start : 1;
      sheetOpen = false;
      if (!timerRunning && ps && ps.mode === 'exam') {
        const mins = { ALL: sp.totalMin, L: sp.secL.min, R: sp.secR.min, W: sp.secW.min };
        if (mins[sec]) setTimerMin(mins[sec]);
      }
      sfx('tap');
      Router.replace(`/book/exam/${cat.id}/written`);
      draw({ keepAudio: sec === 'ALL' || sec === 'L' });
      return;
    }

    // 7. Tab switch (written / speaking / wrong)
    const tabBtn = e.target.closest('[data-ex-tab]');
    if (tabBtn && cat) {
      const nextTab = tabBtn.dataset.exTab;
      curTab = nextTab;
      sheetOpen = false;
      sfx('tap');
      Router.replace(`/book/exam/${cat.id}/${nextTab}`);
      draw();
      return;
    }

    // 8. Jump smoothly to question 1..70 from Answer Sheet or Cloze Slot
    const gotoBtn = e.target.closest('[data-ex-goto], [data-ex-jump]');
    if (gotoBtn && pack) {
      if (gotoBtn.disabled) return;
      const n = +(gotoBtn.dataset.exGoto || gotoBtn.dataset.exJump);
      if (ps && isStrictRunning(ps)) {
        const so = strictSecObj(pack);
        if (n < so.start || n > so.end) return;
        strictIntroMode = false;
        curQ = n;
        sfx('tap');
        draw({ keepAudio: true });
        const el = $(`#exPQ_${n}`) || $(`#exQ_${n}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (ps && (ps.mode === 'review' || ps.mode === 'exam')) {
        const sp = examSpec(pack);
        curTab = 'written';
        curQ = n;
        sfx('tap');
        draw({ keepAudio: n <= sp.secL.end });
        const el = $(`#exPQ_${n}`) || $(`#exQ_${n}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      curQ = n;
      sheetOpen = false;
      const sh = $('#exSheet'); if (sh) sh.classList.remove('open');
      sfx('tap');
      let target = $(`#exQ_${n}`);
      if (!target || curTab !== 'written') {
        curTab = 'written';
        curSec = 'ALL';
        draw({ keepAudio: true });
        target = $(`#exQ_${n}`);
      } else {
        $$('.ex-cell.cur', $('#exPaper')).forEach(c => c.classList.remove('cur'));
        const cell = $(`.ex-cell[data-ex-goto="${n}"]`);
        if (cell) cell.classList.add('cur');
      }
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.remove('jump-hl');
        void target.offsetWidth;
        target.classList.add('jump-hl');
      }
      return;
    }

    // 9. Speaking task jump (1..5)
    const spkBtn = e.target.closest('[data-ex-spk]');
    if (spkBtn) {
      curSpk = +spkBtn.dataset.exSpk;
      sheetOpen = false;
      const sh = $('#exSheet'); if (sh) sh.classList.remove('open');
      sfx('tap');
      if (ps && (ps.mode === 'review' || ps.mode === 'exam')) { draw(); return; }
      const el = $(`#exSpk_${curSpk}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.classList.remove('jump-hl'); void el.offsetWidth; el.classList.add('jump-hl');
      }
      $$('.ex-cell.cur', $('#exPaper')).forEach(c => c.classList.remove('cur'));
      spkBtn.classList.add('cur');
      return;
    }

    // 10. Wrong notebook item jump
    const widxBtn = e.target.closest('[data-ex-widx]');
    if (widxBtn && pack && ps) {
      const idx = +widxBtn.dataset.exWidx;
      curWrongIdx = idx;
      const wrongQs = pack.written.questions.filter(q => ps.wrong[q.n]);
      const q = wrongQs[idx];
      sheetOpen = false;
      const sh = $('#exSheet'); if (sh) sh.classList.remove('open');
      sfx('tap');
      if (ps.mode === 'review' || ps.mode === 'exam') { draw(); return; }
      if (q) {
        const el = $(`#exQ_${q.n}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.remove('jump-hl'); void el.offsetWidth; el.classList.add('jump-hl');
        }
      }
      return;
    }

    // 11. Next wrong question shortcut
    if (e.target.closest('[data-ex-next-wrong]') && pack && ps) {
      const list = calcStats(pack, ps).wrongList;
      if (list.length) {
        const next = list.find(n => n > curQ) || list[0];
        curQ = next; sheetOpen = false; sfx('tap');
        if (ps.mode === 'review') {
          curTab = 'written';
          draw();
          const el = $(`#exPQ_${next}`) || $(`#exQ_${next}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        let el = $(`#exPQ_${next}`) || $(`#exQ_${next}`);
        if (!el) { curTab = 'written'; curSec = 'ALL'; draw({ keepAudio: true }); el = $(`#exPQ_${next}`) || $(`#exQ_${next}`); }
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.remove('jump-hl'); void el.offsetWidth; el.classList.add('jump-hl');
        }
      }
      return;
    }

    // 12. Scroll back to top of stage
    if (e.target.closest('[data-ex-scroll-top]')) {
      sfx('tap');
      const stg = $('#exStage');
      if (stg) stg.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 13. Toggle Pinyin / Thai / Audio Script (zero full redraw!)
    const togBtn = e.target.closest('[data-ex-tog]');
    if (togBtn) {
      const k = togBtn.dataset.exTog;
      const st = eStore();
      st[k] = !st[k];
      saveState(); sfx(st[k] ? 'on' : 'off');
      const root = $('#exPaper');
      if (root) {
        if (k === 'py') root.classList.toggle('no-py', !st.py);
        if (k === 'th') root.classList.toggle('no-th', !st.th);
        if (k === 'sc') root.classList.toggle('no-sc', !st.sc);
        $$(`.ex-tbtn[data-ex-tog="${k}"]`, root).forEach(b => {
          b.classList.toggle('on', !!st[k]);
          if (k === 'py') b.innerHTML = `${svg(st.py ? 'eye' : 'eyeOff', 'sm')} พินอิน`;
        });
      }
      return;
    }

    // 13b. Focus active question inside shared L2/R2 passage to highlight its exact evidence cue on Left Pane!
    const focusBtn = e.target.closest('[data-ex-focusq]');
    if (focusBtn && ps && ps.mode === 'review' && !e.target.closest('a, [data-ex-pick], [data-ex-bm], [data-ex-clip], [data-exw], [data-ex-tog]')) {
      const n = +focusBtn.dataset.exFocusq;
      if (n && n !== curQ) {
        curQ = n;
        sfx('tap');
        draw({ keepAudio: true, keepScroll: true });
        const cueEl = $('.ex-cti-pane:first-child .ex-cue-mark');
        if (cueEl) cueEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    // 14. Timer controls
    if (e.target.closest('[data-ex-timer-tog]')) { sfx('tap'); toggleTimer(); return; }
    if (e.target.closest('[data-ex-timer-cycle]')) {
      const sp = pack ? examSpec(pack) : examSpec(null);
      const presets = [sp.totalMin, sp.secL.min, sp.secR.min, sp.secW.min];
      const curMin = Math.round(timerMax / 60);
      const nextMin = presets[(presets.indexOf(curMin) + 1) % presets.length];
      setTimerMin(nextMin); sfx('tap');
      toast(`ตั้งเวลาถอยหลัง ${nextMin} นาที`, { icon: 'clock', ms: 1600 });
      return;
    }

    // 15. Summary banner toggle & Exam History modal
    const histBtn = e.target.closest('[data-ex-hist]');
    if (histBtn) {
      showHistoryModal(histBtn.dataset.exHist || curPaper || 'hsk4_official');
      return;
    }
    if (e.target.closest('[data-ex-toggle-sum]')) {
      showSummary = !showSummary; sfx('tap');
      draw({ keepAudio: true, keepScroll: true }); return;
    }
    if (e.target.closest('[data-ex-hide-sum]')) {
      showSummary = false; sfx('tap');
      draw({ keepAudio: true, keepScroll: true }); return;
    }

    // 16. Global Audio Speed Toggle (works in Review clips, Speaking clips, AND Master audio bar!)
    if (e.target.closest('[data-exa-spd]')) {
      const speeds = [1, 0.75, 1.25];
      audSpeed = speeds[(speeds.indexOf(audSpeed) + 1) % speeds.length];
      aud.playbackRate = audSpeed;
      $$('[data-exa-spd]', $('#bkBody')).forEach(b => { b.textContent = audSpeed + 'x'; });
      sfx('tap');
      const spdHint = audSpeed === 0.75 ? '0.75x (ช้าลงเพื่อฝึกฟังตาม)' : audSpeed === 1.25 ? '1.25x (เร็วขึ้น)' : '1x (ความเร็วปกติ)';
      toast(`ความเร็วเสียง: ${spdHint}`, { icon: 'vol', ms: 1600 });
      return;
    }

    // 16b. Master audio controls
    const audBar = e.target.closest('.ex-master-aud');
    if (audBar) {
      const src = audBar.dataset.exAudSrc;
      if (e.target.closest('[data-exa-play]')) {
        if (audSrc === src && !aud.paused && !segId) { aud.pause(); syncAudioUI(); }
        else playAudio(src, audSrc === src ? aud.currentTime : 0, null, null);
        return;
      }
      return;
    }

    // 17. Per-question / Group audio segment clip
    const clipBtn = e.target.closest('[data-ex-clip]');
    if (clipBtn) {
      playAudio(clipBtn.dataset.exClip, +clipBtn.dataset.exStart, +clipBtn.dataset.exEnd, clipBtn.dataset.exClipId);
      return;
    }

    // 18. Speaking recorder controls
    const prepBtn = e.target.closest('[data-spk-prep]');
    if (prepBtn && pack) {
      const t = pack.speaking.tasks.find(x => x.n === +prepBtn.dataset.spkPrep);
      if (t) { sfx('tap'); startSpeakingPrep(t); }
      return;
    }
    const recBtn = e.target.closest('[data-spk-rec]');
    if (recBtn && pack) {
      const t = pack.speaking.tasks.find(x => x.n === +recBtn.dataset.spkRec);
      if (t) startSpeakingRec(t);
      return;
    }
    if (e.target.closest('[data-spk-stop]')) { sfx('tap'); stopSpeakingSession(false); return; }

    const srevBtn = e.target.closest('[data-ex-srev]');
    if (srevBtn && ps) {
      const n = +srevBtn.dataset.exSrev;
      ps.sRev[n] = !ps.sRev[n];
      saveState(); sfx('tap');
      draw({ keepAudio: true, keepSpk: true, keepScroll: true });
      return;
    }

    // 19. Tappable Chinese words → 5-Language Dict.detail Sheet (active in Practice & Review; strictly disabled in Strict CTI)
    const tok = e.target.closest('[data-exw]');
    const inUnpeekedOpt = tok && tok.closest('[data-ex-pick]') && ps && ps.mode === 'exam' && curTab !== 'wrong' && !ps.rev[+tok.closest('[data-ex-pick]').dataset.exPick.split(':')[0]];
    if (tok && ps && ps.mode !== 'strict' && !inUnpeekedOpt) {
      e.stopPropagation();
      openWordSheet(tok.dataset.exw, tok.dataset.exapp);
      return;
    }

    // 20. Select option — zero-rebuild in-place update for MCQ/TF/Order, zero-bounce redraw for Bank/Cloze/Review
    const optBtn = e.target.closest('[data-ex-pick]');
    if (optBtn && ps && pack) {
      const [nStr, k] = optBtn.dataset.exPick.split(':');
      applyAnswerPick(pack, ps, +nStr, k);
      return;
    }

    // 20b. Clickable Word Chips for HSK 2.0 Arrange (完成句子)
    const wchipBtn = e.target.closest('[data-ex-wchip]');
    if (wchipBtn && ps && pack) {
      const [nStr, idxStr] = wchipBtn.dataset.exWchip.split(':');
      const n = +nStr;
      const q = pack.written.questions.find(x => x.n === n);
      const word = q && q.words && q.words[+idxStr];
      if (word) {
        ps.ans[n] = (ps.ans[n] || '') + word;
        saveState(); sfx('tap');
        const inp = $(`#exWrite_${n}`);
        if (inp) { inp.value = ps.ans[n]; inp.dispatchEvent(new Event('input', { bubbles: true })); }
        else draw({ keepAudio: true, keepScroll: true });
      }
      return;
    }
    const wclrBtn = e.target.closest('[data-ex-wclear]');
    if (wclrBtn && ps) {
      const n = +wclrBtn.dataset.exWclear;
      ps.ans[n] = '';
      saveState(); sfx('tap');
      const inp = $(`#exWrite_${n}`);
      if (inp) { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); }
      else draw({ keepAudio: true, keepScroll: true });
      return;
    }

    // 21. Single-question check toggle
    const revBtn = e.target.closest('[data-ex-rev]');
    if (revBtn && ps) {
      const n = +revBtn.dataset.exRev;
      ps.rev[n] = !ps.rev[n];
      saveState(); sfx('tap');
      draw({ keepAudio: true, keepScroll: true });
      return;
    }

    // 22. Flag to 错题本
    const bmBtn = e.target.closest('[data-ex-bm]');
    if (bmBtn && ps) {
      const n = +bmBtn.dataset.exBm;
      if (ps.wrong[n]) delete ps.wrong[n]; else ps.wrong[n] = true;
      saveState(); sfx(ps.wrong[n] ? 'on' : 'off');
      draw({ keepAudio: true, keepScroll: true });
      return;
    }

    // 23. Submit Exam → Grade + Auto-add wrong to 错题本 + Switch to Review + Show Summary!
    if (e.target.closest('[data-ex-submit]') && pack && ps) {
      submitExam(pack, ps, false);
      return;
    }

    // 24. Reset answers
    if (e.target.closest('[data-ex-reset]') && ps) {
      ps.ans = {}; ps.rev = {}; ps.wChk = {}; ps.paperDone = {}; ps.submitted = false; ps.mode = 'exam';
      paperExpSet.clear(); paperExpAll = false;
      showSummary = false; curQ = 1;
      eStore().py = false;
      const defMin = pack ? examSpec(pack).totalMin : 75;
      saveState(); setTimerMin(defMin); sfx('tap');
      draw();
      toast('ล้างคำตอบเรียบร้อย พร้อมซ้อมสอบรอบใหม่', { icon: 'retry', ms: 2200 });
      return;
    }

    // 25. Clear 错题本
    if (e.target.closest('[data-ex-clear-wrong]') && ps) {
      ps.wrong = {}; curWrongIdx = 0; saveState(); sfx('tap'); draw();
      toast('ล้างสมุด 错题本 เรียบร้อยแล้ว', { icon: 'check', ms: 2000 });
      return;
    }

    // 26. Launch Flashcards from missed words or full paper
    const flBtn = e.target.closest('[data-ex-flash]');
    if (flBtn && pack && ps && typeof playGame === 'function') {
      const scope = flBtn.dataset.exFlash;
      const srcQs = scope === 'wrong'
        ? pack.written.questions.filter(q => ps.wrong[q.n])
        : pack.written.questions;
      const words = collectWordsFromQuestions(srcQs);
      if (!words.length) { toast('ยังไม่พบคำศัพท์ในคลังสำหรับรายการนี้', { icon: 'info' }); return; }
      setFullscreenClass(false);
      stopAudio(); stopTimer(); stopSpeakingSession(true);
      sfx('pop');
      playGame('flash', {
        words: words.slice(0, 60),
        title: scope === 'wrong' ? `ศัพท์จาก 错题本 · ${pack.meta.code}` : `ศัพท์สำคัญ · ${pack.meta.code}`,
        kind: 'custom',
        back: `/book/exam/${cat.id}/${curTab}`
      });
      return;
    }

    // 27. Copy Writing / Speaking answer for AI Teacher grading
    const cpW = e.target.closest('[data-ex-copy-w]');
    if (cpW && pack && ps) {
      const n = +cpW.dataset.exCopyW;
      const q = pack.written.questions.find(x => x.n === n);
      if (!q) return;
      const userTxt = String(ps.ans[n] || '').trim() || '(ยังไม่ได้พิมพ์คำตอบ)';
      const lvLbl = (pack.meta && pack.meta.level) || 'HSK 4';
      const detailLine = q.type === 'arrange'
        ? `- คำที่กำหนดให้เรียง: ${(q.words || []).join(' / ')}`
        : (q.word
          ? `- คำกำหนด: ${q.word.zh} (${q.word.th}) · ภาพ: ${(q.exp && q.exp.cue) || ''}`
          : `- เกณฑ์: ไม่น้อยกว่า ${q.minChars || 80} ตัวอักษร`);
      const prompt = [
        `ช่วยตรวจข้อสอบเขียน ${lvLbl} ข้อ ${q.n} ให้หน่อยครับ (ตรวจไวยากรณ์ ความเป็นธรรมชาติ และให้คะแนนตามเกณฑ์ ${lvLbl}):`,
        `- โจทย์: ${(q.stem && q.stem.zh) || '完成句子'}`,
        detailLine,
        `- คำตอบของฉัน (${countZhChars(userTxt)} ตัวอักษรจีน): ${userTxt}`
      ].join('\n');
      copyText(prompt); return;
    }
    const cpS = e.target.closest('[data-ex-copy-s]');
    if (cpS && pack && ps) {
      const n = +cpS.dataset.exCopyS;
      const t = pack.speaking.tasks.find(x => x.n === n);
      if (!t) return;
      const note = String(ps.sNotes[n] || '').trim() || '(ยังไม่ได้พิมพ์ร่างคำตอบ)';
      const prompt = [
        `ช่วยตรวจบทพูดสอบ HSK（四级）口语 3.0 ข้อ ${t.n} (${t.titleZh}) ให้หน่อยครับ:`,
        `- โจทย์: ${t.prompt.zh}`,
        t.script ? `- ต้นฉบับที่ต้องเล่าซ้ำ: ${t.script.zh}` : '',
        `- บทพูดของฉัน: ${note}`
      ].filter(Boolean).join('\n');
      copyText(prompt); return;
    }
  });

  /* Input & Change events (Seek bar, Writing/Speaking Editors, Self-Check Checkboxes) */
  $('#bkBody').addEventListener('input', e => {
    if (Book.id !== ID) return;
    if (e.target.matches('[data-exa-seek]')) {
      const bar = e.target.closest('.ex-master-aud');
      const v = +e.target.value;
      e.target.style.setProperty('--fill', `${(v / 10).toFixed(2)}%`);
      if (bar && audSrc === bar.dataset.exAudSrc && isFinite(aud.duration) && aud.duration > 0) {
        segEnd = null; segId = null;
        aud.currentTime = (v / 1000) * aud.duration;
      }
      return;
    }
    if (e.target.matches('[data-ex-vol]')) {
      const v = Math.max(0, Math.min(100, +e.target.value));
      strictVol = v / 100;
      aud.volume = strictVol;
      e.target.style.setProperty('--fill', `${v}%`);
      return;
    }
    if (e.target.matches('[data-ex-write]') && curPaper) {
      const n = +e.target.dataset.exWrite;
      const val = e.target.value;
      const ps = pStore(curPaper);
      ps.ans[n] = val;
      saveState();
      const cntEl = $(`#exChar_${n}`);
      if (cntEl) {
        const c = countZhChars(val);
        const zhOnly = isStrictRunning(ps);
        const pk = packData(curPaper);
        const qObj = pk && pk.written && pk.written.questions.find(x => x.n === n);
        if (qObj && qObj.type === 'essay') {
          const minC = qObj.minChars || 80;
          cntEl.classList.toggle('ok', c >= minC);
          cntEl.textContent = zhOnly
            ? `当前字数：${c} / ${minC} 字${c >= minC ? '（已达要求）' : ''}`
            : `อักษรจีน: ${c} / อย่างน้อย ${minC} ตัว ${c >= minC ? '(ครบเกณฑ์แล้ว)' : ''}`;
        } else {
          cntEl.innerHTML = zhOnly ? `当前字数：<b>${c}</b> 字` : `อักษรจีน: <b>${c}</b> ตัว`;
        }
      }
      // Also update answer grid cell color smoothly without redraw
      const hasVal = val.trim().length > 0 || !!(ps.paperDone && ps.paperDone[n]);
      const cell = $(`.ex-cell[data-ex-goto="${n}"], .ex-cti-num[data-ex-goto="${n}"]`);
      if (cell) cell.classList.toggle('ans', hasVal);
      const omrW = $(`.ex-omr-wbtn[data-ex-omr-jump="${n}"]`);
      if (omrW) omrW.classList.toggle('done', hasVal);
      return;
    }
    if (e.target.matches('[data-ex-snote]') && curPaper) {
      pStore(curPaper).sNotes[+e.target.dataset.exSnote] = e.target.value;
      saveState();
    }
  });

  $('#bkBody').addEventListener('change', e => {
    if (Book.id !== ID) return;
    if (!curPaper) return;
    if (e.target.matches('[data-ex-wchk]')) {
      pStore(curPaper).wChk[e.target.dataset.exWchk] = e.target.checked;
      saveState(); sfx('tap');
    } else if (e.target.matches('[data-ex-schk]')) {
      pStore(curPaper).sChk[e.target.dataset.exSchk] = e.target.checked;
      saveState(); sfx('tap');
    } else if (e.target.matches('[data-ex-pdone]')) {
      const n = +e.target.dataset.exPdone;
      const ps = pStore(curPaper);
      ps.paperDone[n] = e.target.checked;
      saveState(); sfx('tap');
      const hasVal = String(ps.ans[n] || '').trim().length > 0 || !!ps.paperDone[n];
      const omrW = $(`.ex-omr-wbtn[data-ex-omr-jump="${n}"]`);
      if (omrW) omrW.classList.toggle('done', hasVal);
    }
  });

  /* Expose Exam Catalog & Pack API for Settings Unified Import/Export Hub */
  window.OFFY_EXAM_API = {
    listCatalog: getCatalog,
    ensurePack,
    refresh: () => refreshImportedPacks(true)
  };
  if (!packsLoadedOnce) refreshImportedPacks(false);

  function copyText(str) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(() => {
        sfx('correct'); toast('คัดลอกคำตอบพร้อมโจทย์แล้ว วางส่งให้ครู AI ตรวจได้เลย', { icon: 'copy', ms: 2600 });
      }).catch(() => fallbackCopy(str));
    } else fallbackCopy(str);
  }
  function fallbackCopy(str) {
    const ta = document.createElement('textarea');
    ta.value = str; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('คัดลอกคำตอบแล้ว', { icon: 'copy', ms: 2200 }); } catch (e) {}
    ta.remove();
  }

  /* ---------- Home Quick-Launch Banner (Visible Only When Gate Is Unlocked) ---------- */
  function homeCardInfo() {
    const ready = getCatalog().filter(c => c.ready);
    const first = ready[0] || null;
    const p1 = pStore(first ? first.id : 'hsk4_official');
    const wrongN = Object.values(p1.wrong || {}).filter(Boolean).length;
    let sub = '';
    if (first) {
      sub = p1.best
        ? `คะแนนสูงสุด ${p1.best.correct}/${p1.best.total} (${p1.best.pct}%)`
        : `พร้อมซ้อม ${ready.length} ชุดเต็ม (HSK 3.0 & 2.0 · คอมฯ 机考 & กระดาษ 纸考)`;
      if (wrongN) sub += ` · 错题本 ${wrongN} ข้อ`;
    } else {
      sub = 'รองรับการนำเข้าแพ็กข้อสอบออฟไลน์ (.limupack) ข้ามทุกอุปกรณ์';
    }
    return {
      href: first ? `#/book/exam/${first.id}` : '#/book/exam',
      sub,
      cta: first ? 'เข้าห้องสอบ' : 'เปิดชั้นข้อสอบ'
    };
  }

  function updateHomeCard() {
    const card = $('#exHomeCard');
    if (!card) return;
    const info = homeCardInfo();
    card.setAttribute('href', info.href);
    const sm = card.querySelector('small');
    if (sm) sm.textContent = info.sub;
    const cta = card.querySelector('.ex-home-cta');
    if (cta) cta.innerHTML = `${svg('play', 'sm')} ${info.cta}`;
  }

  function injectHomeCard() {
    if (document.documentElement.classList.contains('gated')) return;
    const hero = $('#homeHero');
    if (!hero) return;
    if ($('#exHomeCard')) { updateHomeCard(); return; }
    const info = homeCardInfo();
    hero.insertAdjacentHTML('beforeend', `
      <a class="ex-home-card" id="exHomeCard" href="${info.href}">
        <div class="ex-home-card-l">
          <span class="ex-home-seal">考</span>
          <div>
            <b>VOL. 17 · ห้องซ้อมสอบ HSK 4 (3.0)</b>
            <small>${esc(info.sub)}</small>
          </div>
        </div>
        <span class="ex-home-cta">${svg('play', 'sm')} ${info.cta}</span>
      </a>`);
    const card = $('#exHomeCard');
    if (card) {
      card.onclick = ev => {
        const ready = getCatalog().filter(c => c.ready);
        if (!ready.length) return;
        const first = ready[0];
        if (hasSavedAttempt(first.id, 'written').has) {
          ev.preventDefault();
          sfx('tap');
          openExamWithPrompt(first.id, 'written', 'exam');
        }
      };
    }
    if (!packsLoadedOnce) refreshImportedPacks(false);
  }

  function hookHome() {
    if (typeof Home !== 'undefined' && Home.show && !Home._exHooked) {
      Home._exHooked = true;
      const homeShow0 = Home.show;
      Home.show = function () {
        const r = homeShow0.apply(this, arguments);
        injectHomeCard();
        return r;
      };
      if (location.hash === '' || location.hash === '#/home') injectHomeCard();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hookHome);
  else setTimeout(hookHome, 0);
})();
