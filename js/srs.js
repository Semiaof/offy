'use strict';
/* =====================================================================
   Library of Limu · 30-Day High-Yield SRS (js/srs.js)
   - Strict Gate separation (locked: HSK 1–4 + daily + major; unlocked: + HSK 5–6 + HSK 7–9 translated 2,650)
   - Never deletes hidden HSK 5–9 records if Gate expires
   - Switchable Pace Modes (steady ↔ sprint) without altering FSRS card schedules
   - Fast Triage (Zero-animation Card + Undo + 25/page List + Skip-flash + 5% Spot-Check)
   - Batch Import (CSV/tab/pipe) for 专业 (major) & daily vocab
   - Unified Daily Review Queue (Relearning + Learn-Ahead 15–20m, cross-set shuffled, 10/round, 2-button self-grade, Auto-Speak, 3s cue, Leech helper with FIVE + offline fallback)
   - Smart Migration from legacy Store.d.ws & Store.d.review (trickled so Day 1 never locks Auto-Pause)
   - Isolated from mini-games / 听写 / 4-choice quiz (writes FSRS only via Triage, 10-word Set graduation, Daily Review)
   ===================================================================== */
const SRS = (() => {
  const PRESETS = {
    steady: {
      id: 'steady',
      nameTh: 'โหมดยั่งยืน', nameEn: 'Steady mode',
      timeTh: '~45–60 นาที/วัน', timeEn: '~45–60 min/day',
      autoPause: 190,
      fuzzyLabel: '6–8 เซ็ต (60–80 คำ)',
      unknownLabel: '3–5 เซ็ต (30–50 คำ)',
      targetNew: 60
    },
    sprint: {
      id: 'sprint',
      nameTh: 'โหมดอัดหนัก', nameEn: 'Sprint mode',
      timeTh: '~1.5–2 ชม./วัน', timeEn: '~1.5–2 hr/day',
      autoPause: 275,
      fuzzyLabel: '8–12 เซ็ต (80–120 คำ)',
      unknownLabel: '6–10 เซ็ต (60–100 คำ)',
      targetNew: 100
    }
  };

  const TRACK_META = {
    h14: { th: 'HSK 1–4', en: 'HSK 1–4', color: 'var(--hsk4)' },
    h56: { th: 'HSK 5–6', en: 'HSK 5–6', color: 'var(--hsk6)' },
    h79: { th: 'HSK 7–9', en: 'HSK 7–9', color: 'var(--accent)' },
    mj:  { th: 'ศัพท์เฉพาะทาง (专业)', en: 'Major (专业)', color: 'var(--seal)' },
    dy:  { th: 'ศัพท์ประจำวัน', en: 'Daily vocab', color: 'var(--good)' }
  };

  let _nonhskMap = null;

  /* ---------- Gate & Pool Helpers ---------- */
  function isUnlocked() {
    return typeof Gate === 'undefined' || !!Gate.open;
  }

  function visibleTracks() {
    return isUnlocked() ? ['h14', 'h56', 'h79', 'mj', 'dy'] : ['h14', 'mj', 'dy'];
  }

  function nonHskMap() {
    if (_nonhskMap) return _nonhskMap;
    _nonhskMap = new Map();
    const haveZh = new Set((typeof WORDS !== 'undefined' ? WORDS : []).map(w => w.zh));
    (window.LIB_NONHSK || []).forEach(row => {
      if (!Array.isArray(row) || !row[0] || haveZh.has(row[0])) return;
      haveZh.add(row[0]);
      const [zh, py, pos, th, en] = row;
      const w = indexWord({
        id: `X:${zh}:${py}`, lvl: 10, zh, py, pos: pos || 'noun',
        th: th || '', en: en || '', ex_zh: '', ex_py: '', ex_en: '', ex_th: '',
        track: 'dy', _nonhsk: true
      });
      _nonhskMap.set(w.id, w);
    });
    return _nonhskMap;
  }

  function word(id) {
    if (!id) return null;
    const w = BY_ID.get(id) || nonHskMap().get(id) || null;
    if (!w) return null;
    // Enforce Gate boundary cleanly: never expose HSK 5–9 while locked
    if (!isUnlocked() && (+w.lvl >= 5 && +w.lvl <= 9)) return null;
    return w;
  }

  function trackOf(w) {
    if (!w) return 'h14';
    if (w.lvl === 'C') return w.track === 'dy' ? 'dy' : 'mj';
    if (w.lvl === 10 || w._nonhsk) return 'dy';
    const lv = +w.lvl;
    if (lv >= 1 && lv <= 4) return 'h14';
    if (lv === 5 || lv === 6) return 'h56';
    if (lv === 7) return 'h79';
    return 'h14';
  }

  function visibleWords(filter = 'all') {
    const allowed = new Set(visibleTracks());
    const out = [];
    const seen = new Set();
    const push = w => {
      if (!w || !w.id || seen.has(w.id)) return;
      const tr = trackOf(w);
      if (!allowed.has(tr)) return;
      if (filter === 'all' || filter === tr || (typeof filter === 'number' && +w.lvl === filter) || (`hsk${w.lvl}` === filter)) {
        seen.add(w.id);
        out.push(w);
      }
    };
    (WORDS || []).forEach(push);
    nonHskMap().forEach(push);
    return out;
  }

  /* ---------- Config & Storage ---------- */
  function cfg() {
    const d = Store.d;
    if (!d.srs || typeof d.srs !== 'object') d.srs = {};
    if (!d.srsCfg || typeof d.srsCfg !== 'object') {
      d.srsCfg = {
        mode: 'steady',
        retention: 0.82,
        leechAt: 4,
        relearnMin: 10,
        learnAheadMin: 20,
        enableFuzz: true,
        startAt: FSRS.dayStart(),
        days: 30,
        migrated: false,
        migQueue: [],
        migDay: '',
        newDay: '',
        newToday: 0,
        revDay: '',
        revToday: 0,
        taperOverride: false,
        updatedAt: Date.now()
      };
    }
    const c = d.srsCfg;
    if (!PRESETS[c.mode]) c.mode = 'steady';
    if (!c.startAt) c.startAt = FSRS.dayStart();
    if (!Array.isArray(c.migQueue)) c.migQueue = [];
    const dk = FSRS.dayKey();
    if (c.newDay !== dk) { c.newDay = dk; c.newToday = 0; }
    if (c.revDay !== dk) { c.revDay = dk; c.revToday = 0; }
    return c;
  }

  function preset() {
    return PRESETS[cfg().mode] || PRESETS.steady;
  }

  function map() {
    if (!Store.d.srs || typeof Store.d.srs !== 'object') Store.d.srs = {};
    return Store.d.srs;
  }

  /* ---------- Smart Migration (Legacy ws & review) ---------- */
  function syncMigration() {
    const c = cfg(), m = map(), now = Date.now();
    let changed = false;
    if (!c.migrated) {
      const legacyRev = (Store.d.review || []).filter(id => word(id) && !m[id]);
      if (legacyRev.length) {
        c.migQueue = Array.from(new Set([...(c.migQueue || []), ...legacyRev]));
      }
      c.migrated = true;
      c.updatedAt = now;
      changed = true;
    }
    // Trickle legacy mistakes gradually (max 20/SRS day, never pushing above 65% of Auto-Pause)
    const dk = FSRS.dayKey(now);
    if (c.migQueue.length && c.migDay !== dk) {
      const curDue = dueCounts(now).total;
      const room = Math.max(0, Math.floor(preset().autoPause * 0.65) - curDue);
      const take = Math.min(20, room, c.migQueue.length);
      if (take > 0) {
        let released = 0;
        const nextQueue = [];
        for (const id of c.migQueue) {
          const w = word(id);
          if (released < take && w && !m[id]) {
            m[id] = {
              tr: trackOf(w), tg: 'fz', st: FSRS.State.Relearning,
              d: now, s: 0.4, df: 7.2, r: 1, l: 1, lc: 0, lr: now, tu: now
            };
            released++;
          } else if (!m[id]) {
            nextQueue.push(id);
          }
        }
        c.migQueue = nextQueue;
        c.migDay = dk;
        c.updatedAt = now;
        changed = true;
      }
    }
    if (changed) Store.save();
  }

  function legacyMasteredUnmigrated() {
    const m = map(), ws = Store.d.ws || {};
    const out = [];
    Object.entries(ws).forEach(([id, x]) => {
      if (x && x.b >= 2 && !m[id] && word(id)) out.push(id);
    });
    return out;
  }

  function importLegacyMastered(asSkip = false) {
    const ids = legacyMasteredUnmigrated();
    if (!ids.length) return 0;
    const m = map(), c = cfg(), now = Date.now(), ws = Store.d.ws || {};
    const maxI = FSRS.dynamicMaxInterval(c, now);
    ids.forEach(id => {
      const w = word(id); if (!w) return;
      if (asSkip) {
        m[id] = { tr: trackOf(w), tg: 'sk', st: FSRS.State.New, d: 0, s: 0, df: 0, r: 0, l: 0, lc: 0, lr: 0, tu: now };
      } else {
        const old = ws[id] || {};
        const oldDue = Stats.dueAt(old);
        const daysLeft = clamp(Math.round((oldDue - now) / FSRS.DAY_MS), 1, maxI);
        m[id] = {
          tr: trackOf(w), tg: 'fz', st: FSRS.State.Review,
          d: FSRS.dayStart(now) + daysLeft * FSRS.DAY_MS,
          s: Math.max(3, daysLeft), df: 5.0, r: Math.max(2, old.c || 2), l: old.w || 0,
          lc: (old.w || 0) >= c.leechAt ? 1 : 0, lr: old.t || now, tu: now
        };
      }
    });
    c.updatedAt = now;
    Store.save();
    return ids.length;
  }

  /* ---------- Queue & Statistics ---------- */
  function dueList(now = Date.now()) {
    const m = map(), c = cfg();
    const aheadMs = (c.learnAheadMin || 20) * FSRS.MIN_MS;
    const relearn = [], rev = [];
    Object.entries(m).forEach(([id, rec]) => {
      if (!rec || rec.tg === 'sk' || !rec.st) return;
      const w = word(id); if (!w) return;
      if (rec.st === FSRS.State.Relearning || rec.st === FSRS.State.Learning) {
        if ((rec.d || 0) <= now + aheadMs) relearn.push({ id, w, rec });
      } else if (rec.st === FSRS.State.Review) {
        if ((rec.d || 0) <= now) rev.push({ id, w, rec });
      }
    });
    relearn.sort((a, b) => (a.rec.d || 0) - (b.rec.d || 0));
    return { relearn, rev };
  }

  function dueCounts(now = Date.now()) {
    const { relearn, rev } = dueList(now);
    return { relearning: relearn.length, review: rev.length, total: relearn.length + rev.length };
  }

  function buildDailyQueue(limit = 10, now = Date.now()) {
    const { relearn, rev } = dueList(now);
    const shuffledRev = shuffle(rev);
    return relearn.concat(shuffledRev).slice(0, limit).map(x => x.w);
  }

  function mistakeList() {
    const m = map(), c = cfg();
    const out = [];
    Object.entries(m).forEach(([id, rec]) => {
      if (!rec || rec.tg === 'sk' || (rec.l || 0) < 2) return;
      const w = word(id); if (!w) return;
      out.push({ id, w, rec, isLeech: !!(rec.lc || (rec.l || 0) >= c.leechAt) });
    });
    out.sort((a, b) => (b.isLeech - a.isLeech) || ((b.rec.l || 0) - (a.rec.l || 0)));
    return out;
  }

  function leechList() {
    return mistakeList().filter(x => x.isLeech);
  }

  function triageStats(filter = 'all') {
    const m = map(), all = visibleWords(filter);
    let sk = 0, fz = 0, uk = 0, pend = 0, enrolled = 0;
    all.forEach(w => {
      const rec = m[w.id];
      if (!rec) { pend++; return; }
      if (rec.st >= FSRS.State.Learning && rec.tg !== 'sk') enrolled++;
      if (rec.tg === 'sk') sk++;
      else if (rec.tg === 'fz') fz++;
      else if (rec.tg === 'uk') uk++;
      else pend++;
    });
    return { total: all.length, sk, fz, uk, pend, enrolled, triaged: sk + fz + uk };
  }

  /** Priority order for next new 10-word set:
      Tier 1: Fuzzy (mj -> h14 -> dy -> h56 -> h79) + untriaged/unknown 专业 (mj)
      Tier 2: Unknown (h14 -> dy -> h56)
      Tier 3: Unknown (h79)
      Fallback: untriaged (mj -> h14 -> dy -> h56 -> h79) */
  function nextNewWords(limit = 10, tierPref = 'auto') {
    const m = map(), all = visibleWords('all');
    const isEligible = w => {
      const rec = m[w.id];
      if (!rec) return true;
      if (rec.tg === 'sk') return false;
      if (rec.st >= FSRS.State.Learning) return false;
      return true;
    };
    const trackRank = { mj: 0, h14: 1, dy: 2, h56: 3, h79: 4 };
    const buckets = { t1: [], t2: [], t3: [], untriaged: [] };
    all.forEach(w => {
      if (!isEligible(w)) return;
      const rec = m[w.id], tr = trackOf(w), tg = rec && rec.tg;
      if (tg === 'fz' || (tr === 'mj' && tg !== 'sk')) buckets.t1.push({ w, r: trackRank[tr] ?? 5, lv: +w.lvl || 9 });
      else if (tg === 'uk' && tr !== 'h79') buckets.t2.push({ w, r: trackRank[tr] ?? 5, lv: +w.lvl || 9 });
      else if (tg === 'uk' && tr === 'h79') buckets.t3.push({ w, r: 4, lv: 7 });
      else buckets.untriaged.push({ w, r: trackRank[tr] ?? 5, lv: +w.lvl || 9 });
    });
    const sortByTrack = arr => arr.sort((a, b) => a.r - b.r || a.lv - b.lv).map(x => x.w);
    const t1 = sortByTrack(buckets.t1), t2 = sortByTrack(buckets.t2), t3 = sortByTrack(buckets.t3), un = sortByTrack(buckets.untriaged);
    let ordered;
    if (tierPref === 't1') ordered = t1;
    else if (tierPref === 't2') ordered = t2;
    else if (tierPref === 't3') ordered = t3;
    else ordered = t1.concat(t2, t3, un);
    return {
      words: ordered.slice(0, limit),
      counts: { t1: t1.length, t2: t2.length, t3: t3.length, untriaged: un.length }
    };
  }

  /** Enroll a completed set of words directly into State.Review */
  function enrollSet(ids) {
    const m = map(), c = cfg(), now = Date.now();
    let count = 0;
    (ids || []).forEach(id => {
      const w = word(id); if (!w) return;
      const prev = m[id];
      if (prev && prev.st >= FSRS.State.Review && prev.tg !== 'sk') return;
      m[id] = FSRS.enroll(prev, { track: trackOf(w), triage: (prev && prev.tg) || 'uk', now, cfg: c });
      count++;
    });
    if (count) {
      c.newToday = (c.newToday || 0) + count;
      c.updatedAt = now;
      Store.save();
    }
    return count;
  }

  function isAutoPaused(now = Date.now()) {
    const due = dueCounts(now).total;
    const lim = preset().autoPause;
    return { paused: due > lim, due, lim };
  }

  /* =====================================================================
     HUB VIEW (#/srs · #v-srs)
     ===================================================================== */
  let hubTriageFilter = 'all';

  function showHub() {
    syncMigration();
    const host = $('#v-srs'); if (!host) return;
    const c = cfg(), p = preset(), sp = FSRS.sprintDay(c);
    const maxI = FSRS.dynamicMaxInterval(c);
    const due = dueCounts(), ap = isAutoPaused();
    const nw = nextNewWords(10);
    const mistakes = mistakeList(), leeches = mistakes.filter(x => x.isLeech);
    const ts = triageStats('all');
    const taper = sp.day >= 24 && sp.day <= sp.days && !c.taperOverride;
    const legMast = legacyMasteredUnmigrated();
    const canOpenNew = !ap.paused && !taper && nw.words.length > 0;

    // Build triage scope chips (respecting Gate!)
    const scopes = [['all', L('ทั้งหมด', 'All')], ['hsk1', 'HSK 1'], ['hsk2', 'HSK 2'], ['hsk3', 'HSK 3'], ['hsk4', 'HSK 4']];
    if (isUnlocked()) scopes.push(['hsk5', 'HSK 5'], ['hsk6', 'HSK 6'], ['hsk7', 'HSK 7–9']);
    scopes.push(['mj', L('专业 / คำของฉัน', 'Major')], ['dy', L('ประจำวัน', 'Daily')]);
    if (!scopes.some(x => x[0] === hubTriageFilter)) hubTriageFilter = 'all';
    const tsF = triageStats(hubTriageFilter);

    const pSk = ts.total ? (ts.sk / ts.total * 100) : 0;
    const pFz = ts.total ? (ts.fz / ts.total * 100) : 0;
    const pUk = ts.total ? (ts.uk / ts.total * 100) : 0;

    // Per-track rows
    const trRows = visibleTracks().map(tr => {
      const s = triageStats(tr), meta = TRACK_META[tr];
      const donePct = s.total ? Math.round((s.sk + s.enrolled) / s.total * 100) : 0;
      return `<div class="srs-tr-row">
        <b>${esc(L(meta.th, meta.en))}</b>
        <div class="srs-tr-bar"><i style="width:${donePct}%;background:${meta.color}"></i></div>
        <small>${fmtNum(s.enrolled)} ทวน · ${fmtNum(s.sk)} ข้าม / ${fmtNum(s.total)}</small>
      </div>`;
    }).join('');

    host.innerHTML = `
      <header class="ph">
        <button class="back-btn" data-up="/home" aria-label="${L('กลับ', 'Back')}">${ic('chev-l')}</button>
        <div class="ph-t">
          <p class="eyebrow">30-Day High-Yield SRS · FSRS-5</p>
          <h1>${L('ระบบทวนความจำ 30 วัน', '30-Day SRS')}</h1>
        </div>
        <div class="ph-a">
          <button class="btn sm" id="srsCfgBtn">${ic('sliders')}${L('ตั้งค่า SRS', 'SRS Settings')}</button>
        </div>
      </header>

      <div class="srs-top-meta">
        <span class="srs-pill ${sp.day >= 24 ? 'warn' : ''}">${ic('cal')}${L(`วันที่ ${sp.day} / ${sp.total}`, `Day ${sp.day} / ${sp.total}`)}</span>
        <span class="srs-pill">${ic('clock')}${L(`เว้นสูงสุด ${maxI} วัน`, `Max gap ${maxI}d`)} · ${L('ตัดวัน 04:00', 'Cutoff 04:00')}</span>
        <span class="srs-pill ok">${ic('check')}${L(`วันนี้ทวนแล้ว ${c.revToday || 0} · เปิดใหม่ ${c.newToday || 0}`, `Reviewed ${c.revToday || 0} · New ${c.newToday || 0}`)}</span>
      </div>

      <div class="srs-mode-card">
        <div class="srs-mode-info">
          <b>${L('จังหวะความเข้มข้นรายวัน', 'Daily pace mode')} · ${esc(L(p.nameTh, p.nameEn))} (${esc(L(p.timeTh, p.timeEn))})</b>
          <small>${L(`Auto-Pause เมื่อคิวเกิน ${p.autoPause} คำ · เป้า Fuzzy ${p.fuzzyLabel} · Unknown ${p.unknownLabel}`, `Auto-Pause > ${p.autoPause} due · Fuzzy ${p.fuzzyLabel} · Unknown ${p.unknownLabel}`)}</small>
        </div>
        <div class="seg sm" id="srsModeSeg">
          <button data-m="steady" class="${c.mode === 'steady' ? 'on' : ''}">${L('ยั่งยืน', 'Steady')}</button>
          <button data-m="sprint" class="${c.mode === 'sprint' ? 'on' : ''}">${L('อัดหนัก', 'Sprint')}</button>
        </div>
      </div>

      ${ap.paused ? `<div class="srs-alert">${ic('alert')}<div class="srs-alert-t">
        <b>${L(`Auto-Pause ทำงาน: คิวทวนค้าง ${fmtNum(ap.due)} คำ (เกินเพดาน ${ap.lim} คำของ${p.nameTh})`, `Auto-Pause active: ${fmtNum(ap.due)} due (> ${ap.lim})`)}</b>
        ${L('พักการเปิดเซ็ตคำใหม่ชั่วคราวจนกว่าจะเคลียร์คิวทวนลงต่ำกว่าเพดาน (หรือสลับเป็นโหมดอัดหนักถ้ามีเวลาเพิ่มวันนี้)', 'Pause new sets until due drops below the cap, or switch to Sprint mode if you have extra time today.')}
      </div></div>` : ''}

      ${taper ? `<div class="srs-alert gold">${ic('flame')}<div class="srs-alert-t">
        <b>${L(`ช่วงล็อกความจำ (วันที่ ${sp.day}/${sp.total}) — งดรับคำใหม่ 100%`, `Consolidation week (Day ${sp.day}/${sp.total}) — 0 new words`)}</b>
        ${L('โฟกัสเคลียร์ Due ทั้งหมด + ซ้อม Mistake Drill วันละ 2–3 รอบเพื่อปิดจุดอ่อน Leech', 'Clear all due cards + run Mistake Drill 2–3×/day to lock in Leeches.')}
      </div><button class="btn sm ghost" id="srsTaperToggle">${L('ปลดล็อกรับคำใหม่', 'Override')}</button></div>` : ''}

      ${c.migQueue.length ? `<div class="srs-alert info">${ic('info')}<div class="srs-alert-t">
        <b>${L(`กำลังทยอยโอนคำผิดเดิมเข้า Relearning (เหลือในคิวรอปล่อย ${c.migQueue.length} คำ)`, `Trickling legacy mistakes (${c.migQueue.length} queued)`)}</b>
        ${L('ระบบทยอยปล่อยวันละไม่เกิน 20 คำเพื่อไม่ให้ติด Auto-Pause ตั้งแต่วันแรก', 'Released up to 20/day so Day 1 never hits Auto-Pause.')}
      </div></div>` : ''}

      ${legMast.length ? `<div class="srs-alert info">${ic('mastered')}<div class="srs-alert-t">
        <b>${L(`พบคำที่เคยจำแม่นในระบบเดิม ${fmtNum(legMast.length)} คำ`, `Found ${fmtNum(legMast.length)} previously mastered words`)}</b>
        ${L('จะย้ายเข้าคิวทวน FSRS ตามกำหนดเดิม หรือติดเป็น Skip เลยก็ได้ (ไม่บังคับ)', 'Import them into FSRS Review or mark as Skip (optional).')}
        <div class="row wrap" style="margin-top:8px;gap:8px">
          <button class="btn sm primary" id="srsMigRev">${L('ย้ายเข้า Review', 'Move to Review')}</button>
          <button class="btn sm" id="srsMigSkip">${L('ตั้งเป็น Skip', 'Mark Skip')}</button>
        </div>
      </div></div>` : ''}

      <div class="srs-grid">
        <div class="srs-action primary-card">
          <div>
            <div class="srs-action-h"><span>${ic('repeat')}${L('คิวทวนรายวันรวม', 'Unified Daily Review')}</span>${due.relearning ? `<span class="srs-pill hot">${L('แก้ผิด', 'Relearn')} ${due.relearning}</span>` : ''}</div>
            <div class="srs-action-n" style="color:${due.total ? 'var(--accent)' : 'var(--good)'}">${fmtNum(due.total)}<small>${L('คำถึงรอบ', 'due')}</small></div>
            <p class="srs-action-sub">${due.total
              ? L(`คละข้ามเซ็ต · แทรก Relearning ขึ้นก่อน · พลิกการ์ด 2 ปุ่ม + เสียงอ่าน + เตือน 3 วิ`, `Cross-set shuffled · Relearning first · 2-button self-grade`)
              : L('เคลียร์คิวทวนครบแล้ววันนี้!', 'All due reviews cleared for today!')}</p>
          </div>
          <div class="srs-action-foot">
            <button class="btn primary wide" id="srsRunDaily" ${due.total ? '' : 'disabled'}>${ic('play')}${L(`ทวนรอบละ 10 คำ (${Math.min(10, due.total)})`, `Review 10 (${Math.min(10, due.total)})`)}</button>
          </div>
        </div>

        <div class="srs-action">
          <div>
            <div class="srs-action-h"><span>${ic('bolt')}${L('เปิดเซ็ตคำใหม่ (10 คำ)', 'New 10-Word Set')}</span>${ap.paused ? `<span class="srs-pill hot">Paused</span>` : ''}</div>
            <div class="srs-action-n">${fmtNum(nw.counts.t1)}<small>${L('คำ Tier 1 พร้อมลุย', 'Tier 1 ready')}</small></div>
            <p class="srs-action-sub">${L(`ลำดับ: Fuzzy + 专业 (${fmtNum(nw.counts.t1)}) → Unknown (${fmtNum(nw.counts.t2 + nw.counts.t3)}) · ตอบถูกครบ 10 คำเข้า Review ทันที`, `Priority: Fuzzy + Major (${fmtNum(nw.counts.t1)}) → Unknown (${fmtNum(nw.counts.t2 + nw.counts.t3)})`)}</p>
          </div>
          <div class="srs-action-foot">
            <button class="btn ${canOpenNew ? 'primary' : ''} wide" id="srsRunNew" ${canOpenNew ? '' : 'disabled'}>${ic('cards')}${ap.paused ? L('พักคำใหม่ (เคลียร์ Due ก่อน)', 'Auto-Paused') : taper ? L('ช่วงงดรับคำใหม่ (วันที่ 24–30)', 'Taper week') : L(`เปิดเซ็ต 10 คำ (${Math.min(10, nw.words.length)})`, `Start 10-word set`)}</button>
          </div>
        </div>

        <div class="srs-action">
          <div>
            <div class="srs-action-h"><span>${ic('flame')}${L('ซ้อมคำผิด (Mistake Drill)', 'Mistake Drill')}</span>${leeches.length ? `<span class="srs-pill hot">Leech ${leeches.length}</span>` : ''}</div>
            <div class="srs-action-n" style="color:${mistakes.length ? 'var(--seal)' : 'var(--muted)'}">${fmtNum(mistakes.length)}<small>${L('คำ (ผิด ≥ 2)', 'lapses ≥ 2')}</small></div>
            <p class="srs-action-sub">${L(`ซ้อมเจาะคำที่ผิดซ้ำโดยไม่แก้กำหนดทวนหลัก · แสดงรากศัพท์และประโยคช่วยจำเมื่อติด Leech (ผิด ≥ ${c.leechAt})`, `Practice lapses ≥ 2 without changing main due dates · Leech at ≥ ${c.leechAt}`)}</p>
          </div>
          <div class="srs-action-foot">
            <button class="btn wide" id="srsRunMistake" ${mistakes.length ? '' : 'disabled'}>${ic('repeat')}${L(`ซ้อมคำผิด (${Math.min(10, mistakes.length)} คำ)`, `Drill (${Math.min(10, mistakes.length)})`)}</button>
          </div>
        </div>
      </div>

      <div class="srs-two">
        <div class="card">
          <div class="ch">
            <div>
              <h3>${L('คัดกรองเร็ว (Fast Triage)', 'Fast Triage')}</h3>
              <div class="cap">${L(`คัดแล้ว ${fmtNum(ts.triaged)} / ${fmtNum(ts.total)} คำ (${ts.total ? Math.round(ts.triaged / ts.total * 100) : 0}%) · กวาดเร็ว 1–2 วิ/คำ`, `Triaged ${fmtNum(ts.triaged)} / ${fmtNum(ts.total)}`)}</div>
            </div>
          </div>
          <div class="srs-bar-multi">
            <i class="b-skip" style="width:${pSk.toFixed(1)}%"></i>
            <i class="b-fuzzy" style="width:${pFz.toFixed(1)}%"></i>
            <i class="b-unk" style="width:${pUk.toFixed(1)}%"></i>
          </div>
          <div class="srs-legend">
            <span><i class="b-skip"></i>Skip ${fmtNum(ts.sk)}</span>
            <span><i class="b-fuzzy"></i>Fuzzy ${fmtNum(ts.fz)}</span>
            <span><i class="b-unk"></i>Unknown ${fmtNum(ts.uk)}</span>
            <span><i class="b-pend"></i>${L('ยังไม่คัด', 'Pending')} ${fmtNum(ts.pend)}</span>
          </div>
          <div class="chips" id="srsTriageScope" style="margin-bottom:12px">
            ${scopes.map(([k, lbl]) => `<button class="chip ${hubTriageFilter === k ? 'on' : ''}" data-sc="${k}">${esc(lbl)}</button>`).join('')}
          </div>
          <div class="row wrap" style="gap:8px">
            <button class="btn primary" id="srsGoTriageCard" ${tsF.pend ? '' : 'disabled'}>${ic('bolt')}${L(`การ์ดเร็ว (${fmtNum(tsF.pend)})`, `Instant cards (${fmtNum(tsF.pend)})`)}</button>
            <button class="btn" id="srsGoTriageList" ${tsF.total ? '' : 'disabled'}>${ic('list')}${L('โหมดลิสต์ 25/หน้า', 'List mode 25/page')}</button>
          </div>
        </div>

        <div class="card">
          <div class="ch">
            <div>
              <h3>${L('นำเข้าศัพท์ชุด (专业 / ประจำวัน)', 'Batch Import (专业 / Daily)')}</h3>
              <div class="cap">${L('วาง CSV หรือก๊อปจากตารางทีละหลายสิบคำ เพื่อนำเข้าคลังทันที', 'Paste CSV / tab-separated lines to bulk-import vocabulary')}</div>
            </div>
          </div>
          <div class="srs-tracks" style="margin-bottom:14px">${trRows}</div>
          <div class="row wrap" style="gap:8px">
            <button class="btn soft" id="srsOpenImport">${ic('plus')}${L('นำเข้าศัพท์ชุด 专业 / ประจำวัน', 'Batch Import')}</button>
            ${leeches.length ? `<button class="btn sm ghost" id="srsViewLeech">${ic('alert')}${L(`ดูคำ Leech (${leeches.length})`, `View Leeches (${leeches.length})`)}</button>` : ''}
          </div>
        </div>
      </div>
    `;

    // Wire events
    $('#srsModeSeg').onclick = e => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      c.mode = b.dataset.m; c.updatedAt = Date.now(); Store.save(); sfx('pop');
      toast(L(`สลับเป็น${preset().nameTh}แล้ว (ไม่กระทบกำหนดทวนเดิม)`, `Switched to ${preset().nameEn}`), { icon: 'check' });
      showHub();
    };
    $('#srsCfgBtn').onclick = () => openSettings();
    const tt = $('#srsTaperToggle');
    if (tt) tt.onclick = () => { c.taperOverride = true; c.updatedAt = Date.now(); Store.save(); showHub(); };
    const mr = $('#srsMigRev'), ms = $('#srsMigSkip');
    if (mr) mr.onclick = () => { const n = importLegacyMastered(false); toast(L(`ย้าย ${n} คำเข้าคิว Review เรียบร้อย`, `Imported ${n} words to Review`), { icon: 'check' }); showHub(); };
    if (ms) ms.onclick = () => { const n = importLegacyMastered(true); toast(L(`ตั้ง ${n} คำเป็น Skip เรียบร้อย`, `Marked ${n} words as Skip`), { icon: 'check' }); showHub(); };

    $('#srsRunDaily').onclick = () => startPlay('daily');
    $('#srsRunNew').onclick = () => startPlay('learn10');
    $('#srsRunMistake').onclick = () => startPlay('mistake');

    $('#srsTriageScope').onclick = e => {
      const b = e.target.closest('[data-sc]'); if (!b) return;
      hubTriageFilter = b.dataset.sc; sfx('tap'); showHub();
    };
    $('#srsGoTriageCard').onclick = () => startTriage(hubTriageFilter, 'card');
    $('#srsGoTriageList').onclick = () => startTriage(hubTriageFilter, 'list');
    $('#srsOpenImport').onclick = () => openImport();
    const vl = $('#srsViewLeech');
    if (vl) vl.onclick = () => openLeechSheet();
  }

  /* ---------- Settings & Leech Sheet ---------- */
  function openSettings() {
    const c = cfg(), sp = FSRS.sprintDay(c);
    const body = `
      <div class="sheet-h"><div><h3>${L('ตั้งค่าระบบ SRS 30 วัน', '30-Day SRS Settings')}</h3><p>${L(`วันที่ ${sp.day}/${sp.total} · เพดานช่วงห่างวันนี้ ${FSRS.dynamicMaxInterval(c)} วัน`, `Day ${sp.day}/${sp.total} · Dynamic cap ${FSRS.dynamicMaxInterval(c)}d`)}</p></div></div>
      <div class="set-row col" style="margin-top:10px">
        <div class="lbl"><b>${L('เป้าหมายความจำ (desiredRetention)', 'Desired retention')}</b><small>${L('แนะนำ 0.82 สำหรับอัด 30 วัน (ต่ำลง = คิวทวนน้อยลง)', '0.82 recommended for 30-day sprint')}</small></div>
        <div class="seg sm" id="srsRetSeg">
          <button data-v="0.80" class="${Math.abs(c.retention - 0.80) < 0.005 ? 'on' : ''}">0.80</button>
          <button data-v="0.82" class="${Math.abs(c.retention - 0.82) < 0.005 ? 'on' : ''}">0.82</button>
          <button data-v="0.85" class="${Math.abs(c.retention - 0.85) < 0.005 ? 'on' : ''}">0.85</button>
        </div>
      </div>
      <div class="set-row col">
        <div class="lbl"><b>${L('เกณฑ์ติดป้าย Leech (คำยาก)', 'Leech threshold')}</b><small>${L('แสดงรากศัพท์/ประโยค/คำใกล้เคียงอัตโนมัติเมื่อผิดครบ', 'Show radical & sentence helper at this lapse count')}</small></div>
        <div class="seg sm" id="srsLeechSeg">
          <button data-v="3" class="${c.leechAt === 3 ? 'on' : ''}">${L('ผิด ≥ 3 ครั้ง', '≥ 3 lapses')}</button>
          <button data-v="4" class="${c.leechAt === 4 ? 'on' : ''}">${L('ผิด ≥ 4 ครั้ง', '≥ 4 lapses')}</button>
        </div>
      </div>
      <div class="set-row">
        <div class="lbl"><b>${L('เริ่มนับวันที่ 1 ใหม่วันนี้', 'Restart 30-day countdown today')}</b><small>${L('ไม่ลบความจำการ์ด แค่รีเซ็ตวันนับ 1/30 และ Dynamic cap', 'Keeps all card memory; resets Day 1/30 timer only')}</small></div>
        <button class="btn sm" id="srsRestartDay">${L('รีเซ็ตวันเริ่ม', 'Reset Day 1')}</button>
      </div>
      <div class="set-row">
        <div class="lbl"><b>${L('ดูจำนวน Log ใน IndexedDB', 'IndexedDB review logs')}</b><small id="srsLogCnt">${L('กำลังตรวจสอบ…', 'Checking…')}</small></div>
      </div>
    `;
    Sheet.open(body, `<button class="btn primary wide" id="srsCfgDone">${L('ปิด', 'Done')}</button>`);
    $('#srsCfgDone').onclick = () => { Sheet.close(); showHub(); };
    $('#srsRetSeg').onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      c.retention = +b.dataset.v; c.updatedAt = Date.now(); Store.save();
      $$('#srsRetSeg button').forEach(x => x.classList.toggle('on', x === b)); sfx('pop');
    };
    $('#srsLeechSeg').onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      c.leechAt = +b.dataset.v; c.updatedAt = Date.now(); Store.save();
      $$('#srsLeechSeg button').forEach(x => x.classList.toggle('on', x === b)); sfx('pop');
    };
    $('#srsRestartDay').onclick = () => {
      c.startAt = FSRS.dayStart(); c.taperOverride = false; c.updatedAt = Date.now(); Store.save();
      toast(L('รีเซ็ตเริ่มนับวันที่ 1 / 30 แล้ว', 'Reset to Day 1 / 30'), { icon: 'check' });
      Sheet.close(); showHub();
    };
    if (typeof IDB !== 'undefined' && IDB.getLogs) {
      IDB.getLogs(5000).then(rows => {
        const el = $('#srsLogCnt');
        if (el) el.textContent = L(`บันทึกอยู่ใน IndexedDB ${fmtNum(rows.length)} รายการ (ไม่กินพื้นที่ localStorage)`, `${fmtNum(rows.length)} entries in IndexedDB`);
      });
    }
  }

  function openLeechSheet() {
    const list = leechList();
    const body = `
      <div class="sheet-h"><div><h3>${L(`คำยาก (Leech · ${list.length} คำ)`, `Leeches (${list.length})`)}</h3><p>${L('แตะคำเพื่อเปิดดูรากศัพท์และคำอธิบายละเอียด', 'Tap any word to inspect characters & notes')}</p></div></div>
      <div class="st-rows" style="margin-top:10px">
        ${list.map(x => `<button class="st-row" data-openw="${esc(x.id)}" style="text-align:left;cursor:pointer">
          <div class="st-row-w"><span class="st-row-hz">${esc(x.w.zh)}</span><span class="st-row-py pyx">${esc(x.w.py)}</span><span class="st-row-m">${esc(meaningText(x.w))}</span></div>
          <span class="srs-pill hot">${L('ผิด', 'Lapses')} ${x.rec.l}</span>
        </button>`).join('') || `<p class="muted">${L('ยังไม่มีคำ Leech', 'No leeches yet')}</p>`}
      </div>
    `;
    Sheet.open(body, `<button class="btn primary wide" id="srsLeechDrill">${ic('repeat')}${L('ซ้อมคำกลุ่มนี้ทันที', 'Drill now')}</button>`);
    $('#srsLeechDrill').onclick = () => { Sheet.close(); startPlay('mistake'); };
    $('#sheetBody').onclick = e => {
      const b = e.target.closest('[data-openw]');
      if (b) {
        const wid = b.dataset.openw;
        Sheet.close();
        if (typeof F5REF !== 'undefined' && F5REF.with) F5REF.with(() => Dict.detail(wid));
        else Dict.detail(wid);
      }
    };
  }

  /* =====================================================================
     BATCH IMPORT SHEET (专业 & daily)
     ===================================================================== */
  function parseBatchText(raw) {
    const lines = String(raw || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    const items = [], bad = [];
    const seen = new Set();
    const existing = new Set((Store.d.customWords || []).map(w => `${w.zh}:${w.py}`));
    lines.forEach((line, idx) => {
      if (idx === 0 && /^(hanzi|zh|word|ตัวจีน|คำจีน)/i.test(line)) return; // skip header row
      const sep = line.includes('\t') ? '\t' : line.includes('|') ? '|' : ',';
      const cols = line.split(sep).map(s => s.trim().replace(/^["']|["']$/g, ''));
      const [zh, py, th = '', en = '', ex_zh = '', ex_th = ''] = cols;
      if (!zh || !/[㐀-鿿]/.test(zh) || !py || (!th && !en)) {
        bad.push({ line: idx + 1, text: line });
        return;
      }
      const key = `${zh}:${py}`;
      if (seen.has(key) || existing.has(key)) return;
      seen.add(key);
      items.push({ zh, py, th, en, ex_zh, ex_th });
    });
    return { items, bad };
  }

  function openImport() {
    let track = 'mj', initTriage = 'fz';
    const body = `
      <div class="sheet-h"><div><h3>${L('นำเข้าศัพท์ชุด (Batch Import)', 'Batch Import Vocabulary')}</h3><p>${L('วางทีละบรรทัด: ตัวจีน, พินอิน, ความหมายไทย [, อังกฤษ, ตัวอย่างประโยค] (คั่นด้วยจุลภาค, Tab หรือ |)', 'One per line: hanzi, pinyin, meaning [, english, example]')}</p></div></div>
      <div class="set-row col" style="margin-top:8px">
        <div class="lbl"><b>${L('หมวดคลังศัพท์ (Track)', 'Target Track')}</b></div>
        <div class="seg sm" id="impTrack">
          <button data-v="mj" class="on">${L('ศัพท์เฉพาะทาง (专业)', 'Major (专业)')}</button>
          <button data-v="dy">${L('ศัพท์ประจำวัน (Daily)', 'Daily')}</button>
        </div>
      </div>
      <div class="set-row col">
        <div class="lbl"><b>${L('สถานะเริ่มต้นใน SRS', 'Initial SRS status')}</b></div>
        <div class="seg sm" id="impTg">
          <button data-v="fz" class="on">${L('เข้าคิว Fuzzy (Priority 1)', 'Fuzzy (Priority 1)')}</button>
          <button data-v="pend">${L('ยังไม่คัด (ไปคัดใน Fast Triage)', 'Pending (Fast Triage)')}</button>
        </div>
      </div>
      <textarea class="srs-imp-ta" id="impTa" placeholder="算法, suànfǎ, อัลกอริทึม, algorithm&#10;接口, jiēkǒu, อินเทอร์เฟซ, interface&#10;外卖, wàimài, สั่งอาหารเดลิเวอรี่, takeout"></textarea>
      <div class="srs-imp-prev" id="impPrev">${L('วางรายการศัพท์ด้านบนเพื่อดูตัวอย่างก่อนนำเข้า', 'Paste lines above to preview')}</div>
    `;
    Sheet.open(body, `<button class="btn primary wide" id="impCommit" disabled>${ic('plus')}${L('นำเข้า 0 คำ', 'Import 0 words')}</button>`);
    const ta = $('#impTa'), prev = $('#impPrev'), btn = $('#impCommit');
    const refresh = () => {
      const { items, bad } = parseBatchText(ta.value);
      btn.disabled = !items.length;
      btn.innerHTML = `${ic('plus')}${L(`นำเข้า ${items.length} คำ`, `Import ${items.length} words`)}`;
      if (!ta.value.trim()) { prev.textContent = L('วางรายการศัพท์ด้านบนเพื่อดูตัวอย่างก่อนนำเข้า', 'Paste lines above to preview'); return; }
      prev.innerHTML = `<b>${L(`พร้อมนำเข้า ${items.length} คำ`, `Ready: ${items.length} words`)}</b>${bad.length ? ` · <span style="color:var(--bad)">${L(`ข้าม ${bad.length} บรรทัด (รูปแบบไม่ครบ)`, `Skipped ${bad.length} invalid lines`)}</span>` : ''}`
        + (items.length ? `<div style="margin-top:6px">${items.slice(0, 8).map(x => `<span class="wchip"><span class="hz">${esc(x.zh)}</span><small>${esc(x.py)} · ${esc(x.th || x.en)}</small></span>`).join('')}${items.length > 8 ? ` <small class="muted">+${items.length - 8}…</small>` : ''}</div>` : '');
    };
    ta.addEventListener('input', refresh);
    $('#impTrack').onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      track = b.dataset.v; $$('#impTrack button').forEach(x => x.classList.toggle('on', x === b));
    };
    $('#impTg').onclick = e => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      initTriage = b.dataset.v; $$('#impTg button').forEach(x => x.classList.toggle('on', x === b));
    };
    btn.onclick = () => {
      const { items } = parseBatchText(ta.value);
      if (!items.length) return;
      const now = Date.now(), m = map(), c = cfg();
      items.forEach(x => {
        Store.d.customWords.push({ zh: x.zh, py: x.py, th: x.th, en: x.en, ex_zh: x.ex_zh, ex_th: x.ex_th, track });
        if (initTriage === 'fz') {
          const id = `C:${x.zh}:${x.py}`;
          m[id] = { tr: track, tg: 'fz', st: FSRS.State.New, d: 0, s: 0, df: 0, r: 0, l: 0, lc: 0, lr: 0, tu: now };
        }
      });
      c.updatedAt = now;
      buildWords();
      Store.save();
      sfx('save');
      toast(L(`นำเข้า ${items.length} คำเข้าคลัง${track === 'mj' ? ' 专业' : ' ประจำวัน'}เรียบร้อย`, `Imported ${items.length} words`), { icon: 'check' });
      Sheet.close();
      showHub();
    };
  }

  /* =====================================================================
     FAST TRIAGE (#/srs/triage · #v-srs-triage)
     - Zero-animation instant cards + Undo + Skip flash + 5% Spot-check
     - List mode 25/page + Skip whole page
     ===================================================================== */
  let tState = null;
  let flashTimer = 0;

  function startTriage(scope = 'all', viewMode = 'card') {
    const m = map();
    const all = visibleWords(scope);
    const pending = all.filter(w => !m[w.id]);
    const listPool = viewMode === 'list' ? (pending.length ? pending : all) : pending;
    if (!listPool.length) {
      toast(L('ไม่มีคำค้างคัดในหมวดนี้แล้ว (ลองสลับไปโหมดลิสต์เพื่อปรับสถานะได้)', 'No pending words left in this scope'), { icon: 'info' });
      return;
    }
    tState = {
      scope, viewMode,
      words: listPool,
      idx: 0,
      page: 0,
      pageSize: 25,
      peek: false,
      revealList: false,
      history: [],         // [{ id, prevRec, prevIdx, wasSpot }]
      skips: [],           // recently skipped words for 5% Spot-Check
      sinceSpot: 0,
      spotWord: null,
      counts: { sk: 0, fz: 0, uk: 0 }
    };
    if (location.hash === '#/srs-triage') renderTriage();
    else Router.go('/srs-triage');
  }

  function renderTriage() {
    const host = $('#v-srs-triage'); if (!host) return;
    if (!tState) { Router.replace('/srs'); return; }
    const s = tState;

    const topHTML = `
      <div class="st-top">
        <button class="ibtn" id="stBack" aria-label="${L('กลับ', 'Back')}">${ic('chev-l')}</button>
        <div class="st-title">
          <b>${L('คัดกรองเร็ว · Fast Triage', 'Fast Triage')}</b>
          <small id="stSub"></small>
        </div>
        <div class="st-tally">
          <span class="t-sk">Skip <b id="stNsk">${s.counts.sk}</b></span>
          <span class="t-fz">Fuzzy <b id="stNfz">${s.counts.fz}</b></span>
          <span class="t-uk">Unk <b id="stNuk">${s.counts.uk}</b></span>
        </div>
        <button class="btn sm" id="stUndo" ${s.history.length ? '' : 'disabled'}>${ic('undo')}Undo</button>
        <button class="btn sm ghost" id="stToggleMode">${s.viewMode === 'card' ? ic('list') + L('ลิสต์', 'List') : ic('cards') + L('การ์ด', 'Card')}</button>
      </div>
    `;

    if (s.viewMode === 'card') {
      const done = !s.spotWord && s.idx >= s.words.length;
      if (done) {
        host.innerHTML = topHTML + `<div class="st-card-wrap"><div class="sp-sum">
          <h2>${L('คัดกรองหมวดนี้เสร็จแล้ว!', 'Triage complete!')}</h2>
          <div class="sp-sum-kpis">
            <div><b style="color:var(--good)">${s.counts.sk}</b><span>Skip</span></div>
            <div><b style="color:var(--gold)">${s.counts.fz}</b><span>Fuzzy</span></div>
            <div><b style="color:var(--bad)">${s.counts.uk}</b><span>Unknown</span></div>
          </div>
          <div class="sp-sum-acts"><button class="btn primary wide" id="stFinish">${L('กลับหน้า SRS 30 วัน', 'Back to SRS Hub')}</button></div>
        </div></div>`;
        bindTriageTop(host);
        $('#stFinish').onclick = () => { tState = null; Router.up('/srs'); };
        return;
      }
      const isSpot = !!s.spotWord;
      const w = isSpot ? s.spotWord : s.words[s.idx];
      const wasMastered = Store.d.ws && Store.d.ws[w.id] && Store.d.ws[w.id].b >= 2;
      host.innerHTML = topHTML + `
        <div class="st-card-wrap">
          <div class="st-card ${isSpot ? 'spot' : ''}" id="stCard">
            ${isSpot ? `<span class="st-spot-tag">${L('เช็กชัวร์ (Spot-Check 5%) · คำที่เพิ่งกด Skip', 'Spot-Check 5% · Recently skipped')}</span>` : ''}
            <div class="st-card-badges">
              <span>${lvlBadge(w.lvl)}${wasMastered ? ` <span class="badge" style="color:var(--good)">${L('เคยจำแม่น', 'Mastered')}</span>` : ''}</span>
              <button class="ibtn" id="stSay" aria-label="${L('ฟังเสียง', 'Speak')}">${ic('vol')}</button>
            </div>
            <div class="st-zh">${esc(w.zh)}</div>
            <div class="st-peek" id="stPeek">
              ${s.peek
                ? `<div class="py pyx">${esc(w.py)}</div><div class="mean">${esc(meaningText(w))}</div>`
                : `<span class="st-peek-hint">${L('แตะการ์ดหรือกด Space เพื่อแอบดูคำแปล', 'Tap card or Space to peek')}</span>`}
            </div>
          </div>
          ${isSpot ? `
            <div class="sp-acts">
              <button class="sp-grade again" id="stSpotMiss">${L('จำผิด · ย้ายเป็น Fuzzy', 'Missed → Fuzzy')}<small>1 / ←</small></button>
              <button class="sp-grade good" id="stSpotOk">${L('จำได้จริง · คง Skip', 'Confirmed Skip')}<small>3 / →</small></button>
            </div>
          ` : `
            <div class="st-btns">
              <button class="st-btn uk" data-tg="uk">${L('ไม่รู้เลย', 'Unknown')}<small>1 / ←</small></button>
              <button class="st-btn fz" data-tg="fz">${L('คุ้นไม่แม่น', 'Fuzzy')}<small>2 / ↑</small></button>
              <button class="st-btn sk" data-tg="sk">${L('รู้แม่นแล้ว', 'Skip')}<small>3 / →</small></button>
            </div>
          `}
          <div class="st-flash" id="stFlash"></div>
        </div>
      `;
      $('#stSub').textContent = isSpot
        ? L('ตรวจสุ่มกันหลอกตัวเอง', 'Anti-illusion spot check')
        : `${fmtNum(s.idx + 1)} / ${fmtNum(s.words.length)} · ${L('Z ย้อนกลับ · Space ดูแปล', 'Z undo · Space peek')}`;
      bindTriageTop(host);
      $('#stCard').onclick = e => {
        if (e.target.closest('#stSay')) { speakWord(w); return; }
        s.peek = !s.peek; renderTriage();
      };
      if (isSpot) {
        $('#stSpotMiss').onclick = () => resolveSpot(false);
        $('#stSpotOk').onclick = () => resolveSpot(true);
      } else {
        $$('.st-btn', host).forEach(b => b.onclick = () => gradeTriageCard(b.dataset.tg));
      }
    } else {
      // List mode: 25 words per page + Skip whole page
      const totalPages = Math.max(1, Math.ceil(s.words.length / s.pageSize));
      s.page = clamp(s.page, 0, totalPages - 1);
      const start = s.page * s.pageSize;
      const slice = s.words.slice(start, start + s.pageSize);
      const m = map();
      host.innerHTML = topHTML + `
        <div class="st-list-wrap">
          <div class="st-list-bar">
            <div class="row wrap" style="gap:8px">
              <button class="btn sm primary" id="stSkipPage">${ic('skip')}${L(`Skip ทั้งหน้า (${slice.length} คำ)`, `Skip page (${slice.length})`)}</button>
              <button class="btn sm" id="stMaskToggle">${ic(s.revealList ? 'eye-off' : 'eye')}${s.revealList ? L('ซ่อนคำแปล', 'Hide meanings') : L('แสดงคำแปล', 'Show meanings')}</button>
            </div>
            <div class="row" style="gap:6px">
              <button class="btn sm" id="stPrevPg" ${s.page > 0 ? '' : 'disabled'}>‹</button>
              <span style="font-size:13px;font-weight:600">${s.page + 1} / ${totalPages}</span>
              <button class="btn sm" id="stNextPg" ${s.page + 1 < totalPages ? '' : 'disabled'}>›</button>
            </div>
          </div>
          <div class="st-rows" id="stRows">
            ${slice.map(w => {
              const rec = m[w.id], tg = rec ? rec.tg : '';
              return `<div class="st-row ${tg ? 'is-' + tg : ''}" data-wid="${esc(w.id)}">
                <div class="st-row-w">
                  <span class="st-row-hz">${esc(w.zh)}</span>
                  <span class="st-row-py pyx">${esc(w.py)}</span>
                  <span class="st-row-m ${s.revealList ? '' : 'masked'}">${esc(meaningText(w))}</span>
                </div>
                <div class="st-row-pills">
                  <button data-ltg="uk" class="${tg === 'uk' ? 'on-uk' : ''}">Unk</button>
                  <button data-ltg="fz" class="${tg === 'fz' ? 'on-fz' : ''}">Fuzzy</button>
                  <button data-ltg="sk" class="${tg === 'sk' ? 'on-sk' : ''}">Skip</button>
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>
      `;
      $('#stSub').textContent = L(`หน้า ${s.page + 1}/${totalPages} · แตะแถวเพื่อแอบดูความหมาย`, `Page ${s.page + 1}/${totalPages} · tap row to peek`);
      bindTriageTop(host);
      $('#stMaskToggle').onclick = () => { s.revealList = !s.revealList; renderTriage(); };
      $('#stPrevPg').onclick = () => { if (s.page > 0) { s.page--; renderTriage(); scrollTo(0, 0); } };
      $('#stNextPg').onclick = () => { if (s.page + 1 < totalPages) { s.page++; renderTriage(); scrollTo(0, 0); } };
      $('#stSkipPage').onclick = () => {
        const batch = [], now = Date.now(), mm = map();
        slice.forEach(w => {
          const prev = mm[w.id] ? clone(mm[w.id]) : null;
          // Only mark pending words as Skip so already-marked Fuzzy/Unknown stay protected!
          if (!prev) {
            batch.push({ id: w.id, prev });
            mm[w.id] = { tr: trackOf(w), tg: 'sk', st: FSRS.State.New, d: 0, s: 0, df: 0, r: 0, l: 0, lc: 0, lr: 0, tu: now };
            s.counts.sk++;
          }
        });
        if (!batch.length) { toast(L('หน้านี้คัดครบแล้ว', 'Page already triaged')); return; }
        s.history.push({ batch, prevPage: s.page, tg: 'sk', delta: batch.length });
        if (s.history.length > 60) s.history.shift();
        Store.save(); sfx('pop');
        toast(L(`Skip ${batch.length} คำในหน้านี้แล้ว`, `Skipped ${batch.length} words`), { icon: 'check', ms: 1600 });
        if (s.page + 1 < totalPages) { s.page++; scrollTo(0, 0); }
        renderTriage();
      };
      $('#stRows').onclick = e => {
        const row = e.target.closest('.st-row'); if (!row) return;
        const wid = row.dataset.wid, b = e.target.closest('[data-ltg]');
        if (!b) { row.classList.toggle('revealed'); return; }
        const tg = b.dataset.ltg, w = word(wid); if (!w) return;
        const mm = map(), prev = mm[wid] ? clone(mm[wid]) : null, now = Date.now();
        s.history.push({ batch: [{ id: wid, prev }], prevPage: s.page, tg, delta: 1 });
        mm[wid] = Object.assign({ tr: trackOf(w), st: FSRS.State.New, d: 0, s: 0, df: 0, r: 0, l: 0, lc: 0, lr: 0 }, prev || {}, { tg, tu: now });
        s.counts[tg] = (s.counts[tg] || 0) + 1;
        Store.save(); sfx('tap');
        renderTriage();
      };
    }
  }

  function bindTriageTop(host) {
    $('#stBack', host).onclick = () => { Store.flush(); tState = null; Router.up('/srs'); };
    $('#stUndo', host).onclick = () => undoTriage();
    $('#stToggleMode', host).onclick = () => {
      tState.viewMode = tState.viewMode === 'card' ? 'list' : 'card';
      tState.spotWord = null;
      renderTriage();
    };
  }

  function gradeTriageCard(tg) {
    const s = tState; if (!s || s.spotWord || s.idx >= s.words.length) return;
    const w = s.words[s.idx], mm = map(), now = Date.now();
    const prev = mm[w.id] ? clone(mm[w.id]) : null;
    s.history.push({ batch: [{ id: w.id, prev }], prevIdx: s.idx, tg });
    if (s.history.length > 80) s.history.shift();

    mm[w.id] = Object.assign({ tr: trackOf(w), st: FSRS.State.New, d: 0, s: 0, df: 0, r: 0, l: 0, lc: 0, lr: 0 }, prev || {}, { tg, tu: now });
    s.counts[tg]++;
    s.idx++;
    s.peek = false;
    Store.save();

    if (tg === 'sk') {
      s.skips.push(w);
      if (s.skips.length > 30) s.skips.shift();
      s.sinceSpot++;
      // ~5% Spot-Check after skipping words (triggers every ~15–22 skips)
      if (s.skips.length >= 3 && s.sinceSpot >= 12 && Math.random() < 0.08) {
        s.sinceSpot = 0;
        const pool = s.skips.slice(0, -1); // pick an earlier skipped word, not the one just seen
        s.spotWord = pool[Math.floor(Math.random() * pool.length)];
      }
    }
    renderTriage();

    // Flash skipped word meaning briefly so user catches accidental skips immediately
    if (tg === 'sk' && !s.spotWord) {
      const fl = $('#stFlash');
      if (fl) {
        fl.innerHTML = `<span><b>${esc(w.zh)}</b> ${esc(w.py)} · ${esc(meaningText(w))}</span><button class="btn sm" id="stFlipFz">${L('เปลี่ยนเป็น Fuzzy', 'Make Fuzzy')}</button>`;
        fl.classList.add('show');
        clearTimeout(flashTimer);
        flashTimer = setTimeout(() => { if (fl.isConnected) fl.classList.remove('show'); }, 1500);
        const fb = $('#stFlipFz');
        if (fb) fb.onclick = () => {
          mm[w.id].tg = 'fz'; mm[w.id].tu = Date.now(); Store.save();
          s.counts.sk = Math.max(0, s.counts.sk - 1); s.counts.fz++;
          fl.classList.remove('show');
          toast(L(`ย้าย “${w.zh}” ไปกลุ่ม Fuzzy แล้ว`, `Moved "${w.zh}" to Fuzzy`), { icon: 'check', ms: 1400 });
          const nsk = $('#stNsk'), nfz = $('#stNfz');
          if (nsk) nsk.textContent = s.counts.sk;
          if (nfz) nfz.textContent = s.counts.fz;
        };
      }
    }
  }

  function resolveSpot(confirmedSkip) {
    const s = tState; if (!s || !s.spotWord) return;
    const w = s.spotWord, mm = map();
    if (!confirmedSkip && mm[w.id]) {
      mm[w.id].tg = 'fz'; mm[w.id].tu = Date.now(); Store.save();
      s.counts.sk = Math.max(0, s.counts.sk - 1); s.counts.fz++;
      toast(L(`ดีที่เช็กเจอ! ย้าย “${w.zh}” ไปกลุ่ม Fuzzy แล้ว`, `Good catch! Moved "${w.zh}" to Fuzzy`), { icon: 'check' });
    } else {
      sfx('correct', 1);
    }
    s.spotWord = null;
    s.peek = false;
    renderTriage();
  }

  function undoTriage() {
    const s = tState; if (!s || !s.history.length) return;
    const last = s.history.pop(), mm = map();
    last.batch.forEach(({ id, prev }) => {
      if (prev) mm[id] = prev; else delete mm[id];
    });
    if (last.tg && s.counts[last.tg] > 0) s.counts[last.tg] = Math.max(0, s.counts[last.tg] - (last.delta || 1));
    if (typeof last.prevIdx === 'number') s.idx = last.prevIdx;
    if (typeof last.prevPage === 'number') s.page = last.prevPage;
    s.spotWord = null; s.peek = false;
    Store.save(); sfx('tap');
    renderTriage();
  }

  function triageKey(e) {
    const s = tState; if (!s || s.viewMode !== 'card' || modalOpen()) return;
    if (e.key === 'Escape') { e.preventDefault(); Store.flush(); tState = null; Router.up('/srs'); return; }
    if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); undoTriage(); return; }
    if (e.key === ' ') { e.preventDefault(); s.peek = !s.peek; renderTriage(); return; }
    if (e.key === 'r' || e.key === 'R') { const w = s.spotWord || s.words[s.idx]; if (w) speakWord(w); return; }
    if (s.spotWord) {
      if (e.key === '1' || e.key === 'ArrowLeft') { e.preventDefault(); resolveSpot(false); }
      else if (e.key === '3' || e.key === 'ArrowRight') { e.preventDefault(); resolveSpot(true); }
      return;
    }
    if (e.key === '1' || e.key === 'ArrowLeft') { e.preventDefault(); gradeTriageCard('uk'); }
    else if (e.key === '2' || e.key === 'ArrowUp') { e.preventDefault(); gradeTriageCard('fz'); }
    else if (e.key === '3' || e.key === 'ArrowRight') { e.preventDefault(); gradeTriageCard('sk'); }
  }

  /* =====================================================================
     UNIFIED DAILY REVIEW / LEARN-10 / MISTAKE DRILL (#/srs-play · #v-srs-play)
     ===================================================================== */
  let pState = null;
  let paceRaf = 0;

  function startPlay(mode = 'daily') {
    const c = cfg();
    let words = [], title = '';
    if (mode === 'daily') {
      words = buildDailyQueue(10);
      title = L('ทวนรายวันรวม (FSRS)', 'Unified Daily Review');
      if (!words.length) { toast(L('ไม่มีคำถึงรอบทวนตอนนี้', 'No due cards right now'), { icon: 'check' }); return; }
    } else if (mode === 'learn10') {
      const ap = isAutoPaused();
      if (ap.paused) { toast(L('คิวทวนเกินเพดาน กรุณาเคลียร์ Due ก่อนเปิดคำใหม่', 'Auto-Paused: clear due queue first'), { icon: 'info' }); return; }
      const nw = nextNewWords(10);
      words = shuffle(nw.words);
      title = L('เปิดเซ็ตคำใหม่ (10 คำ)', 'New 10-Word Set');
      if (!words.length) { toast(L('ไม่มีคำใหม่เหลือให้เปิดแล้ว', 'No new words available'), { icon: 'info' }); return; }
    } else {
      words = shuffle(mistakeList().slice(0, 20).map(x => x.w)).slice(0, 10);
      title = L('ซ้อมคำผิด (ไม่แก้กำหนดทวน)', 'Mistake Drill (No Reschedule)');
      if (!words.length) { toast(L('ยังไม่มีคำที่ผิด ≥ 2 ครั้ง', 'No words with lapses ≥ 2'), { icon: 'check' }); return; }
    }

    stopPace();
    pState = {
      mode, title,
      queue: words.map(w => ({ w, relearn: !!(map()[w.id] && map()[w.id].st === FSRS.State.Relearning) })),
      uniqueIds: words.map(w => w.id),
      cleared: new Set(),
      failedOnce: new Set(),
      totalTarget: words.length,
      attempts: 0,
      goodFirstTry: 0,
      timesMs: [],
      revealed: false,
      cardStartMs: performance.now(),
      finished: false
    };
    if (location.hash === '#/srs-play') renderPlay();
    else Router.go('/srs-play');
  }

  function stopPace() {
    cancelAnimationFrame(paceRaf); paceRaf = 0;
  }

  function startPaceLoop() {
    stopPace();
    const s = pState; if (!s || s.revealed || s.finished) return;
    const step = () => {
      if (pState !== s || s.revealed || s.finished) { paceRaf = 0; return; }
      const sec = (performance.now() - s.cardStartMs) / 1000;
      const fill = $('#spPaceFill'), wrap = $('#spPace'), lbl = $('#spPaceLbl');
      if (fill && wrap && lbl) {
        fill.style.width = Math.min(100, (sec / 3) * 100).toFixed(1) + '%';
        const slow = sec > 3;
        wrap.classList.toggle('slow', slow);
        lbl.classList.toggle('slow', slow);
        lbl.textContent = slow ? `${sec.toFixed(1)} วิ · ช้ากว่า 3 วิ` : `${sec.toFixed(1)} / 3.0 วิ`;
      }
      paceRaf = requestAnimationFrame(step);
    };
    paceRaf = requestAnimationFrame(step);
  }

  function renderPlay() {
    const host = $('#v-srs-play'); if (!host) return;
    const s = pState;
    if (!s) { Router.replace('/srs'); return; }

    if (s.finished) {
      renderPlaySummary(host);
      return;
    }

    const item = s.queue[0];
    const w = item.w, m = map(), c = cfg();
    const rec = m[w.id] || null;
    const isLeech = !!(rec && (rec.lc || (rec.l || 0) >= c.leechAt));
    const pctDone = s.totalTarget ? Math.round((s.cleared.size / s.totalTarget) * 100) : 0;

    let modeTag = '';
    if (item.relearn) modeTag = `<span class="sp-tag relearn">${L('Relearning · วนแก้ผิด', 'Relearning')}</span>`;
    else if (s.mode === 'mistake') modeTag = `<span class="sp-tag drill">${L('ซ้อมไม่แก้ Due', 'Practice only')}</span>`;
    else if (s.mode === 'learn10') modeTag = `<span class="sp-tag learn">${L('คำใหม่เซ็ต 10', 'New Set')}</span>`;

    const goodDays = s.mode === 'daily' ? FSRS.previewGoodDays(rec, c) : 0;

    host.innerHTML = `
      <div class="st-top">
        <button class="ibtn" id="spQuit" aria-label="${L('ออก', 'Exit')}">${ic('x')}</button>
        <div class="st-title">
          <b>${esc(s.title)}</b>
          <small>${L(`ผ่านแล้ว ${s.cleared.size} / ${s.totalTarget} คำ · เหลือในคิว ${s.queue.length}`, `Cleared ${s.cleared.size} / ${s.totalTarget} · ${s.queue.length} left`)}</small>
        </div>
        <button class="ibtn" id="spSpeak" aria-label="${L('ฟังเสียง', 'Speak')}">${ic('vol')}</button>
      </div>
      <div class="sp-prog-bar"><i style="width:${pctDone}%"></i></div>
      <div class="sp-stage">
        <p class="sp-rule">${L('นึกทั้งเสียงอ่าน (วรรณยุกต์) + ความหมายใน 2–3 วิ · จำได้แต่ความหมายแต่ลืมเสียง = กด จำไม่ได้', 'Recall both reading (tones) + meaning in 2–3s · Forgot reading = Again')}</p>
        <div class="sp-card ${item.relearn ? 'relearn' : ''} ${isLeech ? 'leech-card' : ''}">
          <div class="sp-card-top">
            <div class="sp-card-tags">
              ${lvlBadge(w.lvl)}
              ${modeTag}
              ${isLeech ? `<span class="sp-tag leech">Leech · ผิด ${rec.l}</span>` : ''}
            </div>
            ${rec && rec.r ? `<small style="font-size:12px;color:var(--paper-muted)">${L(`ทวน ${rec.r}×`, `${rec.r}×`)}</small>` : ''}
          </div>
          ${!s.revealed ? `
            <div class="sp-pace" id="spPace"><i id="spPaceFill"></i></div>
            <div class="sp-pace-lbl" id="spPaceLbl">0.0 / 3.0 วิ</div>
            <div class="sp-front" id="spFront">
              ${hzFront(w.zh)}
              <div class="tap-hint">${L('แตะการ์ด หรือกด Space เพื่อดูเฉลย', 'Tap card or press Space to reveal')}</div>
            </div>
          ` : `
            <div class="sp-back">
              <div class="py pyx">${esc(w.py)}</div>
              <div class="zh-sm">${esc(w.zh)}</div>
              <div>${posBadge(w)}</div>
              <div class="mean-th">${esc(w.th || w.en)}</div>
              ${w.th && w.en ? `<div class="mean-en">${esc(w.en)}</div>` : ''}
              ${w.ex_zh ? `<div class="ex-box">
                ${w.ex_py ? `<div class="ex-py pyx">${esc(w.ex_py)}</div>` : ''}
                <div class="ex-zh">${esc(w.ex_zh)}</div>
                ${w.ex_th || w.ex_en ? `<div class="ex-th">${esc(w.ex_th || w.ex_en)}</div>` : ''}
              </div>` : ''}
              ${isLeech ? `<div class="sp-leech-box" id="spLeechBox">
                <div class="sp-leech-h"><span>${ic('bulb')} ${L(`ตัวช่วยคำยาก (Leech · ผิด ${rec.l} ครั้ง)`, `Leech Helper (${rec.l} lapses)`)}</span><button class="btn sm ghost" id="spFullDict">${L('ดูละเอียด', 'Details')}</button></div>
                <div id="spLeechBody">${L('กำลังดึงรากศัพท์และคำใกล้เคียง…', 'Loading character breakdown…')}</div>
              </div>` : ''}
            </div>
          `}
        </div>
        ${!s.revealed ? `
          <div class="sp-acts single">
            <button class="sp-grade reveal" id="spReveal">${L('ดูเฉลย (Space)', 'Show answer (Space)')}</button>
          </div>
        ` : `
          <div class="sp-acts">
            <button class="sp-grade again" id="spAgain">${L('จำไม่ได้', 'Again')}<small>${s.mode === 'daily' ? L('วนซ้ำภายใน 10 นาที · ← / 1', 'Relearn 10m · ← / 1') : L('วนซ้ำในรอบนี้ · ← / 1', 'Repeat in round · ← / 1')}</small></button>
            <button class="sp-grade good" id="spGood">${L('จำได้', 'Good')}<small>${s.mode === 'daily' ? L(`อีก ${goodDays} วัน · → / 2`, `In ${goodDays}d · → / 2`) : L('ผ่าน · → / 2', 'Pass · → / 2')}</small></button>
          </div>
        `}
      </div>
    `;

    $('#spQuit').onclick = () => quitPlay();
    $('#spSpeak').onclick = () => speakWord(w);
    if (!s.revealed) {
      s.cardStartMs = performance.now();
      startPaceLoop();
      $('#spFront').onclick = () => revealCard();
      $('#spReveal').onclick = () => revealCard();
    } else {
      stopPace();
      $('#spAgain').onclick = () => gradePlay(false);
      $('#spGood').onclick = () => gradePlay(true);
      if (isLeech) {
        const fd = $('#spFullDict');
        if (fd) fd.onclick = () => {
          if (typeof F5REF !== 'undefined' && F5REF.with) F5REF.with(() => Dict.detail(w.id));
          else Dict.detail(w.id);
        };
        populateLeechHelper(w);
      }
    }
  }

  function revealCard() {
    const s = pState; if (!s || s.revealed || s.finished) return;
    s.lastResponseMs = Math.round(performance.now() - s.cardStartMs);
    s.revealed = true;
    stopPace();
    sfx('flip');
    const w = s.queue[0].w;
    if (TTS.ok) setTimeout(() => { if (pState === s && s.revealed) speakWord(w); }, 100);
    renderPlay();
  }

  async function populateLeechHelper(w) {
    const box = $('#spLeechBody'); if (!box) return;
    try {
      if (typeof FIVE !== 'undefined' && FIVE.ensurePack && +w.lvl >= 1 && +w.lvl <= 7) {
        await FIVE.ensurePack(w.lvl).catch(() => { });
      }
    } catch (e) { }
    if (!box.isConnected) return;

    const chars = Array.from(w.zh || '').filter(ch => /[㐀-鿿]/.test(ch));
    const chDict = (typeof FIVE !== 'undefined' && FIVE.CH) ? FIVE.CH : {};
    const charHTML = chars.map(ch => {
      const info = chDict[ch];
      if (!info) return `<span class="sp-lchar"><b>${esc(ch)}</b></span>`;
      const rad = Array.isArray(info.rad) ? info.rad[0] : (info.rad || '');
      const idsParts = Array.from(info.ids || '').filter(x => !/[⿰-⿿]/.test(x));
      const idsTxt = idsParts.length > 1 ? idsParts.join('+') : '';
      const semPho = [info.sem ? `ความหมาย ${info.sem}` : '', info.pho ? `เสียง ${info.pho}` : ''].filter(Boolean).join(' · ');
      const parts = [rad ? `部首 ${rad}` : '', idsTxt, semPho].filter(Boolean).join(' · ');
      return `<span class="sp-lchar"><b>${esc(ch)}</b>${parts ? `<span>${esc(parts)}</span>` : ''}</span>`;
    }).join('');

    const full = (typeof FIVE !== 'undefined' && FIVE.get) ? FIVE.get(w.id) : null;
    const extras = [];
    if (full && Array.isArray(full.coll) && full.coll.length) {
      extras.push(`<div class="sp-leech-line"><strong>${L('คำใช้คู่กัน (搭配):', 'Collocations:')}</strong> ${esc(full.coll.slice(0, 4).map(x => x.zh + (x.th ? ` (${x.th})` : '')).join(' · '))}</div>`);
    }
    if (full && Array.isArray(full.groups) && full.groups.length && FIVE.D && FIVE.D.groups) {
      const gList = full.groups.map(gid => FIVE.D.groups[gid]).filter(Boolean).slice(0, 2);
      gList.forEach(([title, ws, rTh, rEn]) => {
        const rule = LANG === 'en' ? (rEn || rTh) : (rTh || rEn);
        extras.push(`<div class="sp-leech-line"><strong>${L('ระวังสับสน:', 'Confusable:')}</strong> ${esc((ws || []).join(' / ') || title)}${rule ? ` — ${esc(rule)}` : ''}</div>`);
      });
    }
    if (!extras.length && !chars.some(ch => chDict[ch])) {
      extras.push(`<div class="sp-leech-line">${L('โหมดออฟไลน์: ทวนจากประโยคตัวอย่างด้านบน หรือกด "ดูละเอียด" เพื่อดูลำดับขีดและรากศัพท์', 'Offline fallback: study with the example sentence above or tap Details.')}</div>`);
    }

    box.innerHTML = (charHTML ? `<div class="sp-leech-chars">${charHTML}</div>` : '') + extras.join('');
  }

  function gradePlay(ok) {
    const s = pState; if (!s || !s.revealed || s.finished) return;
    const item = s.queue.shift();
    const w = item.w, now = Date.now(), c = cfg(), m = map();
    const responseMs = s.lastResponseMs || 0;
    s.attempts++;
    s.timesMs.push(responseMs);

    if (s.mode === 'daily') {
      const rating = ok ? FSRS.Rating.Good : FSRS.Rating.Again;
      const isRetry = s.failedOnce.has(w.id);
      const { card, log } = FSRS.review(m[w.id], rating, { now, cfg: c, isRetry, responseMs });
      m[w.id] = card;
      c.revToday = (c.revToday || 0) + 1;
      c.updatedAt = now;
      Store.save();
      if (typeof IDB !== 'undefined' && IDB.addLog) {
        IDB.addLog({ word_id: w.id, ...log });
      }
      if (ok) {
        sfx('correct', 1); buzz(12);
        if (!s.failedOnce.has(w.id)) s.goodFirstTry++;
        s.cleared.add(w.id);
      } else {
        sfx('wrong'); buzz([20, 40, 20]);
        const justBecameLeech = !isRetry && card.l === c.leechAt;
        s.failedOnce.add(w.id);
        // Learn-Ahead loop: re-insert card 3 positions ahead (or at tail) so it finishes in this round!
        const pos = Math.min(s.queue.length, 3);
        s.queue.splice(pos, 0, { w, relearn: true });
        if (justBecameLeech) {
          toast(L(`“${w.zh}” ติดป้าย Leech แล้ว — รอบหน้าจะแสดงรากศัพท์ช่วยจำ`, `"${w.zh}" marked as Leech`), { icon: 'alert', ms: 2400 });
        }
      }
    } else if (s.mode === 'learn10') {
      if (ok) {
        sfx('correct', 1); buzz(12);
        if (!s.failedOnce.has(w.id)) s.goodFirstTry++;
        s.cleared.add(w.id);
      } else {
        sfx('wrong'); buzz([20, 40, 20]);
        s.failedOnce.add(w.id);
        const pos = Math.min(s.queue.length, 3);
        s.queue.splice(pos, 0, { w, relearn: true });
      }
    } else {
      // Mistake Drill: NEVER modifies due / stability / lapses!
      if (ok) {
        sfx('correct', 1); buzz(12);
        if (!s.failedOnce.has(w.id)) s.goodFirstTry++;
        s.cleared.add(w.id);
      } else {
        sfx('wrong'); buzz([20, 40, 20]);
        s.failedOnce.add(w.id);
        const pos = Math.min(s.queue.length, 3);
        s.queue.splice(pos, 0, { w, relearn: true });
      }
    }

    s.revealed = false;
    if (!s.queue.length) {
      s.finished = true;
      if (s.mode === 'learn10') {
        enrollSet(s.uniqueIds);
      }
      Store.flush();
      sfx('complete');
    }
    renderPlay();
  }

  function renderPlaySummary(host) {
    const s = pState;
    const acc = s.totalTarget ? Math.round((s.goodFirstTry / s.totalTarget) * 100) : 100;
    const avgSec = s.timesMs.length ? (s.timesMs.reduce((a, b) => a + b, 0) / s.timesMs.length / 1000).toFixed(1) : '0.0';
    const remDue = dueCounts().total;
    const ap = isAutoPaused();
    const nw = nextNewWords(10);

    const chips = s.uniqueIds.map(id => {
      const w = word(id); if (!w) return '';
      const bad = s.failedOnce.has(id);
      return `<button class="wchip ${bad ? 'no' : 'ok'}" data-spw="${esc(id)}"><span class="hz">${esc(w.zh)}</span><small class="pyx">${esc(w.py)}</small></button>`;
    }).join('');

    let nextBtn = '';
    if (s.mode === 'daily' && remDue > 0) {
      nextBtn = `<button class="btn primary wide lg" id="spNextRound">${ic('play')}${L(`ทวนรอบถัดไป 10 คำ (เหลือ ${fmtNum(remDue)} คำ)`, `Next 10 due (${fmtNum(remDue)} left)`)}</button>`;
    } else if (s.mode === 'learn10' && !ap.paused && nw.words.length > 0) {
      nextBtn = `<button class="btn primary wide lg" id="spNextRound">${ic('play')}${L('เปิดเซ็ต 10 คำถัดไป', 'Next 10-word set')}</button>`;
    } else if (s.mode === 'mistake' && mistakeList().length > 0) {
      nextBtn = `<button class="btn primary wide lg" id="spNextRound">${ic('repeat')}${L('ซ้อมคำผิดอีกรอบ', 'Drill mistakes again')}</button>`;
    }

    host.innerHTML = `
      <div class="st-top">
        <button class="ibtn" id="spDoneX" aria-label="${L('ปิด', 'Close')}">${ic('x')}</button>
        <div class="st-title"><b>${esc(s.title)}</b><small>${L('จบรอบแล้ว', 'Round complete')}</small></div>
      </div>
      <div class="sp-stage">
        <div class="sp-sum">
          <h2>${s.mode === 'learn10' ? L('บันทึกเข้าคิว Review เรียบร้อย!', 'Enrolled into Review!') : L('เคลียร์รอบนี้ครบแล้ว!', 'Round Complete!')}</h2>
          <p class="muted" style="font-size:13.5px">${s.mode === 'mistake' ? L('ซ้อมคำผิดเสร็จสิ้น (ไม่ได้แก้กำหนดทวนหลัก)', 'Practice complete (main due dates unchanged)') : L(`คิวทวนคงเหลือตอนนี้ ${fmtNum(remDue)} คำ`, `${fmtNum(remDue)} due cards remaining`)}</p>
          <div class="sp-sum-kpis">
            <div><b style="color:var(--good)">${acc}%</b><span>${L('ถูกตั้งแต่รอบแรก', 'First-try')}</span></div>
            <div><b style="color:${+avgSec <= 3 ? 'var(--good)' : 'var(--gold)'}">${avgSec} วิ</b><span>${L('เฉลี่ยต่อใบ', 'Avg speed')}</span></div>
            <div><b>${s.cleared.size}</b><span>${L('คำที่ผ่าน', 'Cleared')}</span></div>
          </div>
          <div class="wchips" id="spChips">${chips}</div>
          <div class="sp-sum-acts">
            ${nextBtn}
            <button class="btn wide" id="spBackHub">${L('กลับหน้า SRS 30 วัน', 'Back to SRS Hub')}</button>
          </div>
        </div>
      </div>
    `;

    $('#spDoneX').onclick = () => { pState = null; Router.up('/srs'); };
    $('#spBackHub').onclick = () => { pState = null; Router.up('/srs'); };
    const nr = $('#spNextRound');
    if (nr) nr.onclick = () => startPlay(s.mode);
    $('#spChips').onclick = e => {
      const b = e.target.closest('[data-spw]');
      if (b) speakWord(word(b.dataset.spw));
    };
  }

  function quitPlay() {
    stopPace(); TTS.stop(); Store.flush();
    pState = null;
    Router.up('/srs');
  }

  function playKey(e) {
    const s = pState; if (!s || modalOpen()) return;
    if (e.key === 'Escape') { e.preventDefault(); quitPlay(); return; }
    if (s.finished) return;
    if (e.key === 'r' || e.key === 'R') { const it = s.queue[0]; if (it) speakWord(it.w); return; }
    if (!s.revealed) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); revealCard(); }
    } else {
      if (e.key === '1' || e.key === 'ArrowLeft') { e.preventDefault(); gradePlay(false); }
      else if (e.key === '2' || e.key === 'ArrowRight') { e.preventDefault(); gradePlay(true); }
    }
  }

  /* ---------- Home / Practice Banner HTML ---------- */
  function bannerHTML() {
    if (!Store.d) return '';
    syncMigration();
    const due = dueCounts(), p = preset(), sp = FSRS.sprintDay(cfg());
    return `<div class="srs-banner">
      <div class="srs-b-seal">忆</div>
      <div class="srs-b-body">
        <b>${L(`ระบบทวน 30 วัน (FSRS) · วันที่ ${sp.day}/${sp.total}`, `30-Day SRS (FSRS) · Day ${sp.day}/${sp.total}`)}</b>
        <small>${due.total
          ? L(`ถึงรอบทวน ${fmtNum(due.total)} คำ (${L(p.nameTh, p.nameEn)}) · เล่นรอบละ 10 คำ`, `${fmtNum(due.total)} due now (${p.nameEn}) · 10/round`)
          : L(`ไม่มีคำค้างทวน (${L(p.nameTh, p.nameEn)}) · กดเข้าคัดคำหรือเปิดเซ็ตใหม่ได้`, `All caught up (${p.nameEn}) · Open Hub for Triage or new sets`)}</small>
      </div>
      <div class="srs-b-acts">
        ${due.total ? `<button class="btn primary sm" data-srs-go="daily">${ic('play')}${L(`ทวน 10 คำ`, 'Review 10')}</button>` : ''}
        <a class="btn ${due.total ? '' : 'primary'} sm" href="#/srs">${ic('bolt')}${L('เปิดหน้า SRS', 'Open SRS')}</a>
      </div>
    </div>`;
  }

  function resetAll() {
    if (!Store.d) return;
    Store.d.srs = {};
    Store.d.srsCfg = null;
    if (typeof IDB !== 'undefined' && IDB.clearLogs) IDB.clearLogs();
  }

  function removeWordIds(ids) {
    if (!Store.d || !Store.d.srs) return;
    (ids || []).forEach(id => delete Store.d.srs[id]);
  }

  return {
    PRESETS,
    isUnlocked, visibleTracks, visibleWords, word, trackOf,
    cfg, preset, dueCounts, buildDailyQueue, mistakeList, leechList, triageStats, nextNewWords, isAutoPaused,
    enrollSet, syncMigration, importLegacyMastered, parseBatchText,
    showHub,
    showTriage: () => renderTriage(),
    showPlay: () => renderPlay(),
    startTriage, startPlay,
    triageKey, playKey,
    hasActiveTriage: () => !!tState,
    hasActivePlay: () => !!pState && !pState.finished,
    hasPlaySession: () => !!pState,
    leaveTriage: () => { Store.flush(); tState = null; },
    leavePlay: () => { stopPace(); TTS.stop(); Store.flush(); pState = null; },
    bannerHTML, resetAll, removeWordIds
  };
})();
