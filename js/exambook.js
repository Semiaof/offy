'use strict';
/* =====================================================================
   Library of Limu · new offy v6 — VOL. 18 考题解码 (v3.0 Monograph Reader)
   Definitive HSK Exam Autopsy Textbook (HSK 2.0 & 3.0 · Levels 1–9 + HSKK)
   Routes:
     #/book/decode                  -> Chapter 1 (2.0 vs 3.0 & Passing Scores)
     #/book/decode/<tab>            -> map | patterns | traps | arsenal | lab
     #/book/decode/<tab>/<itemId>   -> Direct jump to specific lesson / drill
   Features:
     - Calm 2-Column Monograph Reader (quiet TOC rail + single-lesson canvas)
     - Real Official Exam Audio Player (LimuPack IndexedDB + localhost MP3, zero TTS)
     - Listen-First mode on Lab audio drills (script hidden until toggled/answered)
     - Complete 4-Option (A–D) Forensic Walkthroughs + 1-to-1 Verified <ruby> Pinyin
     - Zero Emojis (custom inline SVGs only) · Zero Spoilers · Light & Dark Mode
   ===================================================================== */
(function exambook() {
  const ID = 'decode';
  const TABS = [
    { id: 'map',      no: '1', zh: '演变总图', th: 'แผนที่ 2.0 vs 3.0 & เกณฑ์ผ่าน' },
    { id: 'patterns', no: '2', zh: '题型全解', th: '28 แบบโจทย์แยกตามทักษะ' },
    { id: 'traps',    no: '3', zh: '陷阱解剖', th: '18 กับดัก CTI + เสียงจริง' },
    { id: 'arsenal',  no: '4', zh: '高分武器', th: 'อาวุธลับ สถิติจริง & เกณฑ์ตรวจ' },
    { id: 'lab',      no: '5', zh: '真题演练', th: 'ด่านโจทย์จริง 21 ข้อ' }
  ];

  const SKILL_ORDER = ['listening', 'reading', 'writing', 'speaking', 'translation'];
  const SKILL_META = {
    listening:   { zh: '听力', th: 'พาร์ตฟัง',   short: 'ฟัง',  c: '#1d4ed8' },
    reading:     { zh: '阅读', th: 'พาร์ตอ่าน',  short: 'อ่าน', c: '#0f766e' },
    writing:     { zh: '写作', th: 'พาร์ตเขียน', short: 'เขียน', c: '#b45309' },
    speaking:    { zh: '口语', th: 'พาร์ตพูด',   short: 'พูด',  c: '#6d28d9' },
    translation: { zh: '翻译', th: 'พาร์ตแปล',   short: 'แปล',  c: '#b91c1c' }
  };

  const ARSENAL_SECS = [
    { id: 'stats',        no: '4.1', zh: '语料统计', th: 'สถิติจริงจากคลังข้อสอบ (พร้อม %)' },
    { id: 'scenes',       no: '4.2', zh: '高频场景', th: '10 ฉากทองคำพาร์ตฟัง' },
    { id: 'skeletons',    no: '4.3', zh: '核心句式', th: '7 โครงสร้างเรียงคำ 完成句子' },
    { id: 'collocations', no: '4.4', zh: '固定搭配', th: '18 คู่คำตายตัว 搭配 (HSK 4–6)' },
    { id: 'bingju',       no: '4.5', zh: '六大病句', th: '6 โรคประโยคผิด 病句 (HSK 6)' },
    { id: 'rubrics',      no: '4.6', zh: '评分标准', th: 'เกณฑ์ตรวจข้อเขียน & พูดทางการ' }
  ];

  const LAB_LV_FILTERS = [
    { id: 'all', lbl: 'ทั้งหมด' },
    { id: '1-3', lbl: 'HSK 1–3' },
    { id: '4',   lbl: 'HSK 4' },
    { id: '5-6', lbl: 'HSK 5–6' },
    { id: '7-9', lbl: 'HSK 7–9' },
    { id: 'spk', lbl: 'สอบพูด' }
  ];

  /* ---------- Hand-Crafted Inline SVG Icons (Zero Emojis!) ---------- */
  const ICONS = {
    menu:       '<path d="M4 7h16M4 12h16M4 17h11"/>',
    close:      '<path d="M6 6l12 12M18 6L6 18"/>',
    check:      '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    cross:      '<path d="M6 6l12 12M18 6L6 18"/>',
    arrowL:     '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    arrowR:     '<path d="M5 12h14M13 6l6 6-6 6"/>',
    eye:        '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff:     '<path d="M3 3l18 18"/><path d="M10.6 10.6a3 3 0 004.2 4.2"/><path d="M9.5 5.2A10.7 10.7 0 0112 5.5c6.2 0 10 6.5 10 6.5a17 17 0 01-4 4.5M6.3 6.3A16.5 16.5 0 002 12s3.8 6.5 10 6.5c1.5 0 2.9-.3 4.1-.9"/>',
    play:       '<polygon points="6.5,4.5 19.5,12 6.5,19.5" fill="currentColor" stroke="none"/>',
    pause:      '<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/>',
    replay:     '<path d="M4 12a8 8 0 102.3-5.6L4 8.7"/><path d="M4 4v4.7h4.7"/>',
    headphones: '<path d="M4 14v-2a8 8 0 0116 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
    book:       '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v16H6.5A2.5 2.5 0 004 21V5.5z"/><path d="M4 18.5A2.5 2.5 0 016.5 16H20"/>',
    exam:       '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    bulb:       '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.7.6 1 1.3 1 2.1h5c0-.8.3-1.5 1-2.1A6 6 0 0012 3z"/>',
    shield:     '<path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z"/><path d="M12 8v4"/><circle cx="12" cy="15.5" r=".7" fill="currentColor" stroke="none"/>',
    alert:      '<path d="M12 3L2.5 19.5h19L12 3z"/><path d="M12 9.5v4.5"/><circle cx="12" cy="16.8" r=".7" fill="currentColor" stroke="none"/>',
    settings:   '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3h.1a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8v.1a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>'
  };
  const svg = (name, cls) => `<svg class="dc-ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

  /* Register VOL. 18 on Library Shelf & BOOK_META */
  if (typeof SHELF !== 'undefined' && !SHELF.some(b => b.id === ID)) {
    SHELF.push({ id: ID, tag: 'Textbook', hz: '考题解码', th: 'คัมภีร์ผ่าข้อสอบ & เปิดไต๋กับดัก', vol: '18', c: 'dark' });
  }
  if (typeof BOOK_META !== 'undefined') {
    BOOK_META[ID] = {
      vol: 'VOL. 18 · Textbook',
      title: '考题解码 คัมภีร์ผ่าข้อสอบ HSK',
      toc: 0,
      pages: () => ['<div class="dc" id="dcRoot"></div>'],
      labels: ['1']
    };
  }

  /* ---------- Persistent Reader State (Store.d.decode) ---------- */
  function dStore() {
    if (typeof Store === 'undefined' || !Store.d) {
      return {
        tab: 'map', mapSel: 'overview', patSk: 'listening', patStd: 'all',
        trapId: 'T_L1', arsSec: 'stats', labLv: 'all', labId: 'lab1',
        py: true, sz: 'md', speed: 1, mastered: {}, labAns: {}
      };
    }
    let s = Store.d.decode;
    if (!s || typeof s !== 'object') s = Store.d.decode = {};
    if (!s.tab || !TABS.some(t => t.id === s.tab)) s.tab = 'map';
    if (!s.mapSel) s.mapSel = 'overview';
    if (!s.patSk || !SKILL_ORDER.includes(s.patSk)) s.patSk = 'listening';
    if (!s.patStd) s.patStd = 'all';
    if (!s.trapId) s.trapId = 'T_L1';
    if (!s.arsSec || !ARSENAL_SECS.some(a => a.id === s.arsSec)) s.arsSec = 'stats';
    if (!s.labLv) s.labLv = 'all';
    if (!s.labId) s.labId = 'lab1';
    if (s.py == null) s.py = true;
    if (!s.sz) s.sz = 'md';
    if (s.speed !== 0.85 && s.speed !== 1) s.speed = 1;
    if (!s.mastered || typeof s.mastered !== 'object') s.mastered = {};
    if (!s.labAns || typeof s.labAns !== 'object') s.labAns = {};
    return s;
  }
  const saveState = () => { if (typeof Store !== 'undefined' && Store.d) Store.save(); };

  /* Ephemeral UI flags (reset per session / question) */
  let tocOpen = false;
  const labScriptOpen = new Set(); // revealed Chinese script on Listen-First drills
  const labHintOpen = new Set();   // revealed Thai hint before answering

  /* ---------- Real Official Exam Audio Engine (Zero AI TTS!) ---------- */
  const ClipPlayer = (function () {
    let audio = null;
    let active = null; // { id, pack, track, start, end, playing, loading }
    let rafId = 0;
    const urlCache = new Map(); // "pack:track" -> url

    function fmtTime(sec) {
      const s = Math.max(0, Math.floor(sec || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${m}:${r < 10 ? '0' : ''}${r}`;
    }

    async function resolveUrl(pack, track) {
      const key = `${pack}:${track}`;
      if (urlCache.has(key)) return urlCache.get(key);
      const field = track === 'speaking' ? 'audioSpeaking' : 'audioWritten';

      // 1. Already hydrated exam pack in memory (from VOL. 17 or prior LimuPack load)
      if (window.OFFY_EXAM && window.OFFY_EXAM[pack] && window.OFFY_EXAM[pack].meta && window.OFFY_EXAM[pack].meta[field]) {
        const u = window.OFFY_EXAM[pack].meta[field];
        urlCache.set(key, u);
        return u;
      }

      // 2. IndexedDB imported .limupack (works on GitHub Pages & mobile PWA offline!)
      if (typeof LimuPack !== 'undefined' && LimuPack.load) {
        try {
          const hydrated = await LimuPack.load('exam', pack);
          if (hydrated && hydrated.meta && hydrated.meta[field]) {
            window.OFFY_EXAM = window.OFFY_EXAM || {};
            window.OFFY_EXAM[pack] = hydrated;
            const u = hydrated.meta[field];
            urlCache.set(key, u);
            return u;
          }
        } catch (e) {}
      }

      // 3. Direct local file fallback (localhost / file:// with audio/exam/*.mp3 on disk)
      const localPath = `audio/exam/${pack}/${track}.mp3`;
      urlCache.set(key, localPath);
      return localPath;
    }

    function ensureAudio() {
      if (audio) return audio;
      audio = new Audio();
      audio.preload = 'metadata';
      audio.addEventListener('ended', () => finishClip());
      audio.addEventListener('error', () => {
        if (!active) return;
        const cid = active.id;
        // Clear cached URL in case user imports pack later
        urlCache.delete(`${active.pack}:${active.track}`);
        active.playing = false;
        active.loading = false;
        cancelRaf();
        syncUI(cid, 0, Math.max(1, active.end - active.start), false, false, true);
      });
      return audio;
    }

    function cancelRaf() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    }

    function syncUI(cid, relSec, durSec, playing, loading, hasErr) {
      const box = document.querySelector(`[data-dc-audio="${cid}"]`);
      if (!box) return;
      box.classList.toggle('is-playing', !!playing);
      box.classList.toggle('is-loading', !!loading);
      const btn = box.querySelector('[data-dc-aplay]');
      if (btn) {
        btn.innerHTML = playing ? svg('pause') : svg('play');
        btn.setAttribute('aria-label', playing ? 'หยุดชั่วคราว' : 'เล่นเสียงข้อสอบจริง');
      }
      const fill = box.querySelector('[data-dc-afill]');
      if (fill) {
        const pct = durSec > 0 ? Math.min(100, Math.max(0, (relSec / durSec) * 100)) : 0;
        fill.style.width = `${pct.toFixed(1)}%`;
      }
      const tm = box.querySelector('[data-dc-atime]');
      if (tm) tm.textContent = `${fmtTime(relSec)} / ${fmtTime(durSec)}`;
      const err = box.querySelector('[data-dc-aerr]');
      if (err) err.hidden = !hasErr;
    }

    function finishClip() {
      if (!active) return;
      const cid = active.id;
      const dur = Math.max(0.5, active.end - active.start);
      active.playing = false;
      active.loading = false;
      if (audio) {
        try { audio.pause(); } catch (e) {}
      }
      cancelRaf();
      syncUI(cid, 0, dur, false, false, false);
    }

    function tick() {
      if (!active || !active.playing || !audio) return;
      const dur = Math.max(0.5, active.end - active.start);
      const cur = audio.currentTime || active.start;
      if (cur >= active.end - 0.05) {
        finishClip();
        return;
      }
      syncUI(active.id, Math.max(0, cur - active.start), dur, true, false, false);
      rafId = requestAnimationFrame(tick);
    }

    function stop() {
      cancelRaf();
      if (audio) {
        try { audio.pause(); } catch (e) {}
      }
      if (active) {
        const prev = active;
        active = null;
        syncUI(prev.id, 0, Math.max(0.5, prev.end - prev.start), false, false, false);
      }
    }

    async function playClip(spec, forceRestart) {
      const a = ensureAudio();
      const dur = Math.max(0.5, spec.end - spec.start);
      const st = dStore();

      // Same clip toggle pause / resume
      if (active && active.id === spec.id && !forceRestart) {
        if (active.playing) {
          active.playing = false;
          cancelRaf();
          try { a.pause(); } catch (e) {}
          syncUI(spec.id, Math.max(0, (a.currentTime || spec.start) - spec.start), dur, false, false, false);
          return;
        }
        if (active.url && a.readyState >= 1) {
          if (a.currentTime < spec.start || a.currentTime >= spec.end - 0.15) {
            try { a.currentTime = spec.start; } catch (e) {}
          }
          a.playbackRate = st.speed || 1;
          active.playing = true;
          syncUI(spec.id, Math.max(0, a.currentTime - spec.start), dur, true, false, false);
          try {
            await a.play();
            tick();
          } catch (e) {
            active.playing = false;
            syncUI(spec.id, 0, dur, false, false, true);
          }
          return;
        }
      }

      // Stop any previous clip cleanly
      if (active && active.id !== spec.id) stop();

      const token = { ...spec, playing: false, loading: true, url: null };
      active = token;
      syncUI(spec.id, 0, dur, false, true, false);

      const url = await resolveUrl(spec.pack, spec.track);
      if (active !== token) return; // cancelled while resolving
      token.url = url;

      const needLoad = a.getAttribute('data-dc-src') !== url;
      if (needLoad) {
        a.setAttribute('data-dc-src', url);
        a.src = url;
      }

      const startPlayback = async () => {
        if (active !== token) return;
        try { a.currentTime = spec.start; } catch (e) {}
        a.playbackRate = st.speed || 1;
        token.loading = false;
        token.playing = true;
        syncUI(spec.id, 0, dur, true, false, false);
        try {
          await a.play();
          tick();
        } catch (e) {
          if (active !== token) return;
          token.playing = false;
          syncUI(spec.id, 0, dur, false, false, true);
        }
      };

      if (!needLoad && a.readyState >= 1) {
        startPlayback();
      } else {
        const onMeta = () => {
          a.removeEventListener('loadedmetadata', onMeta);
          startPlayback();
        };
        a.addEventListener('loadedmetadata', onMeta);
        try { a.load(); } catch (e) {}
      }
    }

    function seek(spec, ratio) {
      const clamped = Math.min(0.98, Math.max(0, ratio));
      const dur = Math.max(0.5, spec.end - spec.start);
      const target = spec.start + dur * clamped;
      if (active && active.id === spec.id && audio && audio.readyState >= 1) {
        try { audio.currentTime = target; } catch (e) {}
        syncUI(spec.id, dur * clamped, dur, active.playing, false, false);
      } else {
        playClip(spec, true).then(() => {
          if (active && active.id === spec.id && audio && audio.readyState >= 1) {
            try { audio.currentTime = target; } catch (e) {}
          }
        });
      }
    }

    function setSpeed(rate) {
      if (audio) audio.playbackRate = rate;
    }

    return { playClip, stop, seek, setSpeed, fmtTime };
  })();

  function renderAudioPlayer(clipId, aud, label) {
    if (!aud) return '';
    const st = dStore();
    const dur = Math.max(1, Math.round((aud.end || 0) - (aud.start || 0)));
    const spd = st.speed === 0.85 ? '0.85x' : '1x';
    return `<div class="dc-audio" data-dc-audio="${esc(clipId)}"
      data-apack="${esc(aud.pack)}" data-atrack="${esc(aud.track)}"
      data-astart="${aud.start}" data-aend="${aud.end}">
      <button type="button" class="dc-aplay" data-dc-aplay="${esc(clipId)}" aria-label="เล่นเสียงข้อสอบจริง">${svg('play')}</button>
      <div class="dc-amain">
        <div class="dc-ameta">
          <span class="dc-albl">${svg('headphones')} ${esc(label || 'เสียงข้อสอบจริง (ไฟล์ทางการ)')}</span>
          <span class="dc-atime" data-dc-atime="${esc(clipId)}">0:00 / ${ClipPlayer.fmtTime(dur)}</span>
        </div>
        <div class="dc-atrack" data-dc-aseek="${esc(clipId)}" role="slider" aria-label="แถบเลื่อนเสียง">
          <div class="dc-afill" data-dc-afill="${esc(clipId)}" style="width:0%"></div>
        </div>
      </div>
      <div class="dc-actrls">
        <button type="button" class="dc-abtn" data-dc-aspeed="${esc(clipId)}" title="สลับความเร็ว 0.85x / 1x">${spd}</button>
        <button type="button" class="dc-abtn dc-abtn-ic" data-dc-areplay="${esc(clipId)}" title="ฟังซ้ำตั้งแต่ต้น" aria-label="ฟังซ้ำ">${svg('replay')}</button>
      </div>
      <div class="dc-aerr" data-dc-aerr="${esc(clipId)}" hidden>
        ${svg('alert')}
        <span>ยังไม่พบไฟล์เสียงในเครื่องนี้ — นำเข้าแพ็กข้อสอบ <code>.limupack</code> ในหน้าตั้งค่าเพื่อเปิดเสียงจริง</span>
        <a class="dc-aerr-link" href="#/settings">${svg('settings')} ตั้งค่า</a>
      </div>
    </div>`;
  }

  /* ---------- Longest-Match Chinese Word Tokenizer + Verified Interlinear <ruby> ---------- */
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

  const isHanziCode = ch => ch >= 0x4e00 && ch <= 0x9fff;
  const isThaiCode  = ch => ch >= 0x0e00 && ch <= 0x0e7f;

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

  function openWordSheet(zh, appId) {
    if (typeof Dict !== 'undefined' && Dict.detail) {
      const id = appId || (typeof WORDS !== 'undefined' && (WORDS.find(w => w.zh === zh) || {}).id);
      if (id) { Dict.detail(id); return; }
    }
    toast(`คำว่า "${zh}" — ค้นหาเพิ่มเติมได้ในคลังคำศัพท์`, { icon: 'info', ms: 2000 });
  }

  function grammarHref(gid) {
    const m = /^g3-(\d)-/.exec(gid || '');
    return `#/grammar/hsk${m ? m[1] : '3'}/${gid}`;
  }

  function stdLabel(std) {
    if (std === '2.0') return 'HSK 2.0';
    if (std === '3.0') return 'HSK 3.0';
    return 'HSK 2.0 & 3.0';
  }

  /* ---------- Routing Helpers (No Double Render) ---------- */
  function parseRoute() {
    if (typeof Router === 'undefined' || !Router.parse) return;
    const { name, args } = Router.parse(location.hash);
    if (name !== 'book' || args[0] !== ID) return;
    const st = dStore();
    const D = window.OFFY_DECODE;
    const t = args[1];
    const sub = args[2];
    if (t && TABS.some(x => x.id === t)) st.tab = t;
    if (sub && D) {
      if (st.tab === 'map' && (sub === 'overview' || D.evolution.some(e => e.id === sub))) st.mapSel = sub;
      else if (st.tab === 'patterns' && SKILL_ORDER.includes(sub)) st.patSk = sub;
      else if (st.tab === 'traps' && D.traps.some(x => x.id === sub)) st.trapId = sub;
      else if (st.tab === 'arsenal' && ARSENAL_SECS.some(x => x.id === sub)) st.arsSec = sub;
      else if (st.tab === 'lab' && D.lab.some(x => x.id === sub)) { st.labLv = 'all'; st.labId = sub; }
    }
  }

  function syncHash(tab, sub) {
    const h = sub ? `#/book/decode/${tab}/${sub}` : `#/book/decode/${tab}`;
    if (location.hash === h) return;
    try { history.replaceState(null, '', h); } catch (e) {}
    if (typeof Router !== 'undefined' && Array.isArray(Router.stack) && Router.stack.length) {
      Router.stack[Router.stack.length - 1] = h;
    }
  }

  function currentSubKey(st) {
    if (st.tab === 'map') return st.mapSel;
    if (st.tab === 'patterns') return st.patSk;
    if (st.tab === 'traps') return st.trapId;
    if (st.tab === 'arsenal') return st.arsSec;
    if (st.tab === 'lab') return st.labId;
    return '';
  }

  /* ---------- Left Table of Contents Rail ---------- */
  function renderTocRail(D, st) {
    const mCount = Object.values(st.mastered).filter(Boolean).length;
    const lRight = D.lab.filter(q => st.labAns[q.id] === q.ans).length;

    const renderSubList = tabId => {
      if (st.tab !== tabId) return '';

      if (tabId === 'map') {
        return `<ul class="dc-toc-sub">
          <li><button type="button" class="dc-toc-item${st.mapSel === 'overview' ? ' on' : ''}" data-dc-map="overview">ภาพรวมทุกระดับ & วิธีใช้เล่มนี้</button></li>
          ${D.evolution.map(r => `<li><button type="button" class="dc-toc-item${st.mapSel === r.id ? ' on' : ''}" data-dc-map="${esc(r.id)}">${esc(r.level)}</button></li>`).join('')}
        </ul>`;
      }

      if (tabId === 'patterns') {
        return `<ul class="dc-toc-sub">
          ${SKILL_ORDER.map(sk => {
            const cnt = D.patterns.filter(p => p.skill === sk).length;
            const m = SKILL_META[sk];
            return `<li><button type="button" class="dc-toc-item${st.patSk === sk ? ' on' : ''}" data-dc-patsk="${sk}">
              <span>${esc(m.th)}</span><span class="dc-toc-cnt">${cnt}</span>
            </button></li>`;
          }).join('')}
        </ul>`;
      }

      if (tabId === 'traps') {
        const groups = [
          { lbl: 'พาร์ตฟัง (01–06)', skills: ['listening'] },
          { lbl: 'พาร์ตอ่าน (07–12)', skills: ['reading'] },
          { lbl: 'พาร์ตเขียน (13–15)', skills: ['writing'] },
          { lbl: 'พาร์ตพูด & แปล (16–18)', skills: ['speaking', 'translation'] }
        ];
        return `<div class="dc-toc-groups">
          ${groups.map(g => {
            const items = D.traps.filter(t => g.skills.includes(t.skill));
            return `<div class="dc-toc-grp">
              <div class="dc-toc-glbl">${esc(g.lbl)}</div>
              <ul class="dc-toc-sub">
                ${items.map(t => {
                  const idx = D.traps.indexOf(t) + 1;
                  const done = !!st.mastered[t.id];
                  const hasAud = !!(t.example && t.example.audio);
                  return `<li><button type="button" class="dc-toc-item${st.trapId === t.id ? ' on' : ''}${done ? ' done' : ''}" data-dc-trap="${esc(t.id)}">
                    <span class="dc-toc-no">${String(idx).padStart(2, '0')}</span>
                    <span class="dc-toc-txt">${esc(t.zh)}</span>
                    ${hasAud ? `<span class="dc-toc-ico" title="มีเสียงข้อสอบจริง">${svg('headphones')}</span>` : ''}
                    ${done ? `<span class="dc-toc-chk" title="เข้าใจแล้ว">${svg('check')}</span>` : ''}
                  </button></li>`;
                }).join('')}
              </ul>
            </div>`;
          }).join('')}
        </div>`;
      }

      if (tabId === 'arsenal') {
        return `<ul class="dc-toc-sub">
          ${ARSENAL_SECS.map(a => `<li><button type="button" class="dc-toc-item${st.arsSec === a.id ? ' on' : ''}" data-dc-ars="${a.id}">
            <span class="dc-toc-no">${a.no}</span>
            <span class="dc-toc-txt">${esc(a.th)}</span>
          </button></li>`).join('')}
        </ul>`;
      }

      if (tabId === 'lab') {
        const filtered = getFilteredLab(D, st);
        return `<div class="dc-toc-lab">
          <div class="dc-toc-fgrid">
            ${LAB_LV_FILTERS.map(f => `<button type="button" class="dc-toc-fpill${st.labLv === f.id ? ' on' : ''}" data-dc-lablv="${f.id}">${esc(f.lbl)}</button>`).join('')}
          </div>
          <div class="dc-toc-qgrid">
            ${filtered.map(q => {
              const gNo = D.lab.indexOf(q) + 1;
              const picked = st.labAns[q.id];
              const cls = picked == null ? '' : (picked === q.ans ? ' ok' : ' bad');
              return `<button type="button" class="dc-qcell${st.labId === q.id ? ' on' : ''}${cls}" data-dc-lab="${esc(q.id)}" data-dc-qcell="${esc(q.id)}" title="ข้อ ${gNo} · ${esc(q.lv)}">
                <span>${String(gNo).padStart(2, '0')}</span>
                ${q.audio ? '<i class="dc-qaud" aria-hidden="true"></i>' : ''}
              </button>`;
            }).join('')}
          </div>
          ${Object.keys(st.labAns).length ? `<button type="button" class="dc-toc-reset" data-dc-lab-reset="1">${svg('replay')} รีเซ็ตคำตอบทั้งหมด</button>` : ''}
        </div>`;
      }
      return '';
    };

    return `<aside class="dc-rail${tocOpen ? ' open' : ''}" id="dcRail" aria-label="สารบัญหนังสือ">
      <div class="dc-rail-hd">
        <div class="dc-rail-brand">
          <span class="dc-rail-vol">VOL. 18</span>
          <strong class="hz" lang="zh-Hans">考题解码</strong>
        </div>
        <button type="button" class="dc-rail-close" data-dc-toc="0" aria-label="ปิดสารบัญ">${svg('close')}</button>
      </div>

      <nav class="dc-toc-nav">
        ${TABS.map(t => `<div class="dc-toc-ch${st.tab === t.id ? ' active' : ''}">
          <button type="button" class="dc-toc-chbtn${st.tab === t.id ? ' on' : ''}" data-dc-tab="${t.id}">
            <span class="dc-ch-no">บท ${t.no}</span>
            <span class="dc-ch-name">${esc(t.th)}</span>
          </button>
          ${renderSubList(t.id)}
        </div>`).join('')}
      </nav>

      <div class="dc-rail-ft">
        <div class="dc-rail-stat">
          <span>เข้าใจกับดัก</span><strong data-dc-mcount="1">${mCount} / ${D.traps.length}</strong>
        </div>
        <div class="dc-rail-stat">
          <span>ด่านโจทย์จริง</span><strong data-dc-lcount="1">${lRight} / ${D.lab.length}</strong>
        </div>
        <a class="dc-rail-exam" href="#/book/exam">${svg('exam')} ไปห้องจำลองสอบ (VOL. 17)</a>
      </div>
    </aside>`;
  }

  /* ---------- Chapter 1: 2.0 vs 3.0 & Passing Scores ---------- */
  function renderMapChapter(D, st) {
    if (st.mapSel === 'overview') {
      return `<article class="dc-doc">
        <header class="dc-doc-hd">
          <div class="dc-eyebrow">บทที่ 1 · แผนที่โครงสร้างข้อสอบ & เกณฑ์สอบผ่าน</div>
          <h2 class="dc-h1"><span class="hz" lang="zh-Hans">考题解码</span> · คัมภีร์ผ่าข้อสอบ HSK ฉบับอ่านก่อนลงสนาม</h2>
          <p class="dc-lead">${esc(D.meta.subtitle)}</p>
        </header>

        <section class="dc-sec">
          <h3 class="dc-h2">3 ขั้นตอนอ่านเล่มนี้ก่อนไปทำข้อสอบจริง</h3>
          <ol class="dc-roadmap">
            <li>
              <strong>ขั้นที่ 1 · รู้สนามสอบและเกณฑ์ผ่าน (บทที่ 1–2)</strong>
              <p>เช็กให้ขาดว่าระดับที่จะสอบใช้ระบบ 2.0 หรือ 3.0 มีกี่พาร์ต กี่ข้อ และต้องเก็บกี่คะแนนถึงผ่าน</p>
            </li>
            <li>
              <strong>ขั้นที่ 2 · อ่านบทผ่า 18 กับดักพร้อมฟังเสียงจริง (บทที่ 3–4)</strong>
              <p>เรียนรู้กลไกหลอกของผู้ออกข้อสอบ CTI ทีละคดี พร้อมฟังเสียงจากสนามสอบจริงและดูเหตุผลครบทั้ง 4 ตัวเลือก A–D</p>
            </li>
            <li>
              <strong>ขั้นที่ 3 · ลงด่านโจทย์จริง 21 ข้อแบบไม่สปอยล์ (บทที่ 5)</strong>
              <p>ฝึกจับไต๋จากโจทย์จริง HSK 2–9 และ HSKK โดยพาร์ตฟังจะซ่อนสคริปต์ก่อนให้ฝึกหูเหมือนวันสอบจริง แล้วค่อยเปิดเฉลยผ่าทุกตัวเลือก</p>
            </li>
          </ol>
        </section>

        <section class="dc-sec">
          <h3 class="dc-h2">ตารางเทียบโครงสร้าง HSK 2.0 vs 3.0 และเกณฑ์สอบผ่านทุกระดับ</h3>
          <p class="dc-note">คลิกที่ระดับใดก็ได้ในตารางหรือสารบัญด้านซ้ายเพื่ออ่านเจาะลึกแบบละเอียด</p>
          <div class="dc-tbl-wrap">
            <table class="dc-tbl">
              <thead>
                <tr>
                  <th>ระดับ</th>
                  <th>ระบบ 2.0 (เดิม)</th>
                  <th>ระบบ 3.0 (ใหม่)</th>
                  <th>เกณฑ์ผ่าน & จุดเปลี่ยนสำคัญ</th>
                </tr>
              </thead>
              <tbody>
                ${D.evolution.map(r => `<tr class="dc-tbl-click" data-dc-map="${esc(r.id)}">
                  <td class="dc-tbl-lv"><strong>${esc(r.level)}</strong></td>
                  <td>${r.v20 ? `${esc(r.v20.totalQ)} · ${esc(r.v20.min)}` : '<span class="dc-muted">ยังไม่มีใน 2.0</span>'}</td>
                  <td>${esc(r.v30.totalQ)} · ${esc(r.v30.min)}</td>
                  <td>
                    <div class="dc-tbl-pass">${esc(r.passScore)}</div>
                    <div class="dc-tbl-diff">${esc(r.keyChanges)}</div>
                  </td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </section>

        <footer class="dc-pager">
          <span></span>
          <button type="button" class="dc-pbtn primary" data-dc-map="${esc(D.evolution[0].id)}">เจาะลึก ${esc(D.evolution[0].level)} ${svg('arrowR')}</button>
        </footer>
      </article>`;
    }

    const idx = Math.max(0, D.evolution.findIndex(r => r.id === st.mapSel));
    const r = D.evolution[idx];
    const prev = idx > 0 ? D.evolution[idx - 1] : null;
    const next = idx < D.evolution.length - 1 ? D.evolution[idx + 1] : null;

    return `<article class="dc-doc">
      <header class="dc-doc-hd">
        <div class="dc-eyebrow">บทที่ 1 · เจาะลึกระดับสอบ (${idx + 1} / ${D.evolution.length})</div>
        <h2 class="dc-h1">${esc(r.level)} — เปรียบเทียบระบบ 2.0 กับ 3.0</h2>
        <p class="dc-lead">${esc(r.keyChanges)}</p>
      </header>

      <div class="dc-callout">
        <div class="dc-callout-lbl">เกณฑ์สอบผ่าน & โครงสร้างคะแนน</div>
        <p>${esc(r.passScore)}</p>
      </div>

      <section class="dc-sec">
        <div class="dc-diff-cols">
          <div class="dc-diff-col">
            <div class="dc-diff-tag v20">ระบบ HSK 2.0 (เดิม)</div>
            ${r.v20 ? `
              <div class="dc-diff-num">${esc(r.v20.totalQ)} · ${esc(r.v20.min)}</div>
              <p class="dc-diff-parts">${esc(r.v20.parts)}</p>
              <ul class="dc-ul">${r.v20.types.map(t => `<li>${tokenizeZh(t, false, false)}</li>`).join('')}</ul>
            ` : `<p class="dc-muted">ในระบบ 2.0 ยังไม่มีระดับนี้ — เริ่มเปิดสอบครั้งแรกในระบบ 3.0</p>`}
          </div>
          <div class="dc-diff-col">
            <div class="dc-diff-tag v30">ระบบ HSK 3.0 (ใหม่)</div>
            <div class="dc-diff-num">${esc(r.v30.totalQ)} · ${esc(r.v30.min)}</div>
            <p class="dc-diff-parts">${esc(r.v30.parts)}</p>
            <ul class="dc-ul">${r.v30.types.map(t => `<li>${tokenizeZh(t, false, false)}</li>`).join('')}</ul>
          </div>
        </div>
      </section>

      <section class="dc-sec">
        <h3 class="dc-h2">สิ่งที่เพิ่มใหม่ vs สิ่งที่ลดลง / เปลี่ยนรูป</h3>
        <div class="dc-two-notes">
          <div>
            <div class="dc-sublbl ok">เพิ่มใหม่ใน 3.0</div>
            <ul class="dc-ul">${r.added.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
          </div>
          <div>
            <div class="dc-sublbl warn">ตัดออก / ลดสัดส่วน</div>
            <ul class="dc-ul">${r.removed.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
          </div>
        </div>
      </section>

      <section class="dc-sec">
        <h3 class="dc-h2">คำแนะนำสำหรับผู้เตรียมสอบ ${esc(r.level)}</h3>
        <p class="dc-prose">${esc(r.advice)}</p>
      </section>

      <footer class="dc-pager">
        ${prev
          ? `<button type="button" class="dc-pbtn" data-dc-map="${esc(prev.id)}">${svg('arrowL')} ${esc(prev.level)}</button>`
          : `<button type="button" class="dc-pbtn" data-dc-map="overview">${svg('arrowL')} ภาพรวมทุกระดับ</button>`}
        ${next
          ? `<button type="button" class="dc-pbtn primary" data-dc-map="${esc(next.id)}">${esc(next.level)} ${svg('arrowR')}</button>`
          : `<button type="button" class="dc-pbtn primary" data-dc-tab="patterns">ไปบทที่ 2 · 28 แบบโจทย์ ${svg('arrowR')}</button>`}
      </footer>
    </article>`;
  }

  /* ---------- Chapter 2: 28 Exam Patterns (1 Skill Chapter at a Time) ---------- */
  function renderPatternsChapter(D, st) {
    const sk = st.patSk;
    const skIdx = SKILL_ORDER.indexOf(sk);
    const meta = SKILL_META[sk];
    const allInSkill = D.patterns.filter(p => p.skill === sk);
    const items = allInSkill.filter(p => st.patStd === 'all' || p.std === 'both' || p.std === st.patStd);

    const prevSk = skIdx > 0 ? SKILL_ORDER[skIdx - 1] : null;
    const nextSk = skIdx < SKILL_ORDER.length - 1 ? SKILL_ORDER[skIdx + 1] : null;

    return `<article class="dc-doc">
      <header class="dc-doc-hd">
        <div class="dc-eyebrow">บทที่ 2 · แบบโจทย์ทางการแยกตามทักษะ (${skIdx + 1} / ${SKILL_ORDER.length})</div>
        <h2 class="dc-h1">${esc(meta.th)} <span class="hz dc-h1-zh" lang="zh-Hans">${esc(meta.zh)}</span> — ${allInSkill.length} รูปแบบโจทย์</h2>
        <div class="dc-inline-filter">
          <span>กรองระบบข้อสอบ:</span>
          ${[['all', 'ทั้งหมด'], ['2.0', 'HSK 2.0'], ['3.0', 'HSK 3.0']].map(([v, l]) =>
            `<button type="button" class="dc-ifbtn${st.patStd === v ? ' on' : ''}" data-dc-patstd="${v}">${l}</button>`
          ).join('')}
        </div>
      </header>

      ${items.length ? items.map((p, i) => `
        <section class="dc-pat-sec">
          <div class="dc-pat-head">
            <span class="dc-pat-num">${String(i + 1).padStart(2, '0')}</span>
            <div>
              <div class="dc-pat-meta">${esc(stdLabel(p.std))} · ระดับ ${esc(p.levels.join(', '))}</div>
              <h3 class="dc-pat-title">${esc(p.th)} <span class="hz dc-pat-zh" lang="zh-Hans">${esc(p.zh)}</span></h3>
            </div>
          </div>

          <p class="dc-prose"><strong>สิ่งที่โจทย์วัด:</strong> ${esc(p.tests || '')}</p>

          <div class="dc-steps-wrap">
            <div class="dc-sublbl">ขั้นตอนทำข้อสอบในห้องสอบ</div>
            <ol class="dc-ol">${p.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
          </div>

          ${p.sample ? `<div class="dc-quote">
            <div class="dc-quote-src">ตัวอย่างจริง · ${esc(p.sample.src)}</div>
            <div class="dc-zh-line">${tokenizeZh(p.sample.zh, true, true)}</div>
            ${p.sample.th ? `<div class="dc-th-line">${esc(p.sample.th)}</div>` : ''}
          </div>` : ''}

          ${p.traps && p.traps.length ? `<div class="dc-rel-row">
            <span>กับดักที่มักออกคู่กัน:</span>
            ${p.traps.map(tid => {
              const tr = D.traps.find(x => x.id === tid);
              return tr ? `<button type="button" class="dc-linkbtn" data-dc-jump-trap="${esc(tid)}">${svg('shield')} ${esc(tr.zh)} (${esc(tr.th.slice(0, 32))}${tr.th.length > 32 ? '…' : ''})</button>` : '';
            }).join('')}
          </div>` : ''}
        </section>
      `).join('') : `<p class="dc-empty">ไม่มีรูปแบบโจทย์ในระบบ HSK ${esc(st.patStd)} สำหรับทักษะนี้</p>`}

      <footer class="dc-pager">
        ${prevSk
          ? `<button type="button" class="dc-pbtn" data-dc-patsk="${prevSk}">${svg('arrowL')} ${esc(SKILL_META[prevSk].th)}</button>`
          : `<button type="button" class="dc-pbtn" data-dc-tab="map">${svg('arrowL')} บทที่ 1 แผนที่ 2.0 vs 3.0</button>`}
        ${nextSk
          ? `<button type="button" class="dc-pbtn primary" data-dc-patsk="${nextSk}">${esc(SKILL_META[nextSk].th)} ${svg('arrowR')}</button>`
          : `<button type="button" class="dc-pbtn primary" data-dc-tab="traps">ไปบทที่ 3 · 18 กับดัก CTI ${svg('arrowR')}</button>`}
      </footer>
    </article>`;
  }

  /* ---------- Shared 4-Option Forensic Walkthrough Block ---------- */
  function renderFourOptionBreakdown(opts, ansIdx) {
    return `<div class="dc-opts-audit">
      ${opts.map((o, idx) => {
        const status = o.status || (ansIdx != null ? (idx === ansIdx ? 'ans' : 'wrong') : 'wrong');
        const badge = status === 'ans' ? 'เฉลยจริง' : (status === 'bait' ? 'เหยื่อล่อ' : 'ตัดทิ้ง');
        return `<div class="dc-oa-row is-${status}">
          <div class="dc-oa-hd">
            <span class="dc-oa-k">${esc(o.k)}</span>
            <span class="dc-oa-zh">${tokenizeZh(o.zh, true, true)}</span>
            <span class="dc-oa-th">(${esc(o.th)})</span>
            <span class="dc-oa-badge is-${status}">${badge}</span>
          </div>
          <p class="dc-oa-why">${esc(o.why)}</p>
        </div>`;
      }).join('')}
    </div>`;
  }

  /* ---------- Chapter 3: 18 Deep Trap Lessons (ONE Focused Lesson at a Time!) ---------- */
  function renderTrapChapter(D, st) {
    const idx = Math.max(0, D.traps.findIndex(t => t.id === st.trapId));
    const t = D.traps[idx];
    const ex = t.example;
    const sk = SKILL_META[t.skill] || { zh: '', th: '', c: '#334155' };
    const done = !!st.mastered[t.id];
    const prev = idx > 0 ? D.traps[idx - 1] : null;
    const next = idx < D.traps.length - 1 ? D.traps[idx + 1] : null;
    const relatedLab = D.lab.find(q => q.trap === t.id);

    return `<article class="dc-doc">
      <header class="dc-doc-hd">
        <div class="dc-doc-top">
          <div class="dc-eyebrow">บทที่ 3 · คดีที่ ${String(idx + 1).padStart(2, '0')} / ${D.traps.length} · ${esc(sk.th)} · ${esc(stdLabel(t.std))} · ระดับ ${esc(t.levels.join(', '))}</div>
          <button type="button" class="dc-mast-btn${done ? ' on' : ''}" data-dc-mast="${esc(t.id)}">
            ${svg('check')} <span>${done ? 'เข้าใจคดีนี้แล้ว' : 'บันทึกว่าเข้าใจแล้ว'}</span>
          </button>
        </div>
        <h2 class="dc-h1">${esc(t.th)}</h2>
        <div class="dc-h1-sub hz" lang="zh-Hans">${esc(t.zh)}</div>
        <p class="dc-evidence">${esc(t.corpusEvidence)}</p>
      </header>

      <!-- Open-Page Editorial Explanation (Zero Nested Boxes!) -->
      <section class="dc-sec">
        <div class="dc-dual-prose">
          <div>
            <h3 class="dc-sublbl warn">กลไกที่ข้อสอบใช้หลอก</h3>
            <p class="dc-prose">${esc(t.mechanism)}</p>
          </div>
          <div>
            <h3 class="dc-sublbl ok">สูตรแก้เกมใน 5 วินาที</h3>
            <p class="dc-prose">${esc(t.counter)}</p>
          </div>
        </div>

        <div class="dc-sig-row">
          <span class="dc-sig-lbl">คำสัญญาณต้องระวัง:</span>
          ${t.signals.map(s => `<span class="dc-sig-item">
            <span class="dc-sig-zh">${tokenizeZh(s.zh, true, true)}</span>
            <span class="dc-sig-note">${esc(s.note)}</span>
          </span>`).join('')}
        </div>
      </section>

      <!-- THE ONE TINTED PANEL: Real Official Exam Specimen -->
      <section class="dc-specimen">
        <div class="dc-spec-hd">
          <span class="dc-spec-src">ตัวอย่างจากข้อสอบจริง · ${esc(ex.source)}</span>
          <span class="dc-spec-tip">แตะคำจีนเปิดดิก 5 ภาษาได้</span>
        </div>

        ${ex.audio ? renderAudioPlayer(`trap_${t.id}`, ex.audio, 'ฟังเสียงข้อสอบจริงของคดีนี้') : ''}

        <div class="dc-spec-zh">${tokenizeZh(ex.zh, true, true)}</div>
        <div class="dc-spec-th">${esc(ex.th)}</div>

        ${ex.modelZh ? `<div class="dc-model-box">
          <div class="dc-sublbl ok">คำตอบต้นแบบระดับสูง (高档)</div>
          <div class="dc-spec-zh">${tokenizeZh(ex.modelZh, true, true)}</div>
          <div class="dc-spec-th">${esc(ex.modelTh)}</div>
        </div>` : ''}
      </section>

      <!-- Forensic Walkthrough Below (Clean Hairline Dividers, NO Box-in-Box!) -->
      <section class="dc-sec dc-forensic">
        <h3 class="dc-h2">ผ่าข้อสอบข้อนี้แบบละเอียด</h3>

        <div class="dc-fblock">
          <div class="dc-sublbl">1. ถอดรหัสโจทย์</div>
          <p class="dc-prose">${esc(ex.summary)}</p>
        </div>

        <div class="dc-fblock">
          <div class="dc-sublbl">2. ประโยค / จุดชี้ขาด</div>
          <div class="dc-cue-line">${tokenizeZh(ex.cue, true, true)}</div>
        </div>

        ${ex.opts ? `<div class="dc-fblock">
          <div class="dc-sublbl">3. วิเคราะห์ทีละตัวเลือกครบทั้ง ${ex.opts.length} ข้อ</div>
          ${renderFourOptionBreakdown(ex.opts)}
        </div>` : `<div class="dc-fblock">
          <div class="dc-sublbl">3. จุดพลาดที่พบบ่อย vs วิธีคว้าคะแนนสูง</div>
          <div class="dc-dual-prose">
            <div>
              <div class="dc-sublbl warn">จุดที่ผู้สอบมักพลาด</div>
              <p class="dc-prose">${esc(ex.pitfall)}</p>
            </div>
            <div>
              <div class="dc-sublbl ok">วิธีทำคะแนนระดับสูง</div>
              <p class="dc-prose">${esc(ex.strategy)}</p>
            </div>
          </div>
        </div>`}
      </section>

      <!-- Verified Grammar Book Links + Related Practice Drill -->
      <section class="dc-sec dc-links-sec">
        ${t.gids && t.gids.length ? `<div class="dc-link-group">
          <div class="dc-sublbl">ไวยากรณ์ต้นตอ (เปิดอ่านใน Grammar Book)</div>
          <div class="dc-link-list">
            ${t.gids.map(g => `<a class="dc-glink" href="${grammarHref(g.id)}">${svg('book')} <span>${esc(g.lbl)}</span> ${svg('arrowR')}</a>`).join('')}
          </div>
        </div>` : ''}

        ${relatedLab ? `<div class="dc-link-group">
          <div class="dc-sublbl">ลองทดสอบตัวเองกับโจทย์จริงของกับดักนี้</div>
          <button type="button" class="dc-labjump" data-dc-jump-lab="${esc(relatedLab.id)}">
            ${svg('exam')} ไปทำโจทย์ด่านจริง ข้อที่ ${String(D.lab.indexOf(relatedLab) + 1).padStart(2, '0')} (${esc(relatedLab.lv)}) ${svg('arrowR')}
          </button>
        </div>` : ''}
      </section>

      <footer class="dc-pager">
        ${prev
          ? `<button type="button" class="dc-pbtn" data-dc-trap="${esc(prev.id)}">${svg('arrowL')} คดี ${String(idx).padStart(2, '0')}</button>`
          : `<button type="button" class="dc-pbtn" data-dc-tab="patterns">${svg('arrowL')} บทที่ 2 แบบโจทย์</button>`}
        <button type="button" class="dc-pbtn${done ? ' is-done' : ''}" data-dc-mast="${esc(t.id)}">${svg('check')} <span>${done ? 'เข้าใจแล้ว' : 'เข้าใจคดีนี้'}</span></button>
        ${next
          ? `<button type="button" class="dc-pbtn primary" data-dc-trap="${esc(next.id)}">คดี ${String(idx + 2).padStart(2, '0')} ${svg('arrowR')}</button>`
          : `<button type="button" class="dc-pbtn primary" data-dc-tab="lab">ไปด่านโจทย์จริง 21 ข้อ ${svg('arrowR')}</button>`}
      </footer>
    </article>`;
  }

  /* ---------- Chapter 4: Arsenal (6 Focused Sub-Chapters) ---------- */
  function renderBarList(rows, total) {
    const max = Math.max(...rows.map(r => r[1]), 1);
    return `<div class="dc-bars">
      ${rows.map(r => {
        const lbl = r[0], cnt = r[1];
        const pct = r[2] != null ? r[2] : (total ? Math.round((cnt / total) * 100) : null);
        return `<div class="dc-bar-row">
          <span class="dc-bar-lbl">${esc(lbl)}</span>
          <span class="dc-bar-track"><span class="dc-bar-fill" style="width:${Math.round((cnt / max) * 100)}%"></span></span>
          <span class="dc-bar-val">${cnt}${pct != null ? ` <em>(${pct}%)</em>` : ''}</span>
        </div>`;
      }).join('')}
    </div>`;
  }

  function renderArsenalChapter(D, st) {
    const A = D.arsenal;
    const S = D.stats;
    const idx = Math.max(0, ARSENAL_SECS.findIndex(x => x.id === st.arsSec));
    const cur = ARSENAL_SECS[idx];
    const prev = idx > 0 ? ARSENAL_SECS[idx - 1] : null;
    const next = idx < ARSENAL_SECS.length - 1 ? ARSENAL_SECS[idx + 1] : null;

    let body = '';

    if (cur.id === 'stats') {
      const twistSum = S.hsk4Twist.reduce((a, r) => a + r[1], 0);
      body = `
        <section class="dc-sec">
          <h3 class="dc-h2">1. หัวข้อคำถามที่พบบ่อยในพาร์ตฟัง HSK 4 (${S.hsk4ListenTotal} ข้อจริง)</h3>
          <p class="dc-note">ตัวเลข/เวลา และคำถามสรุปรายละเอียด (可以知道) + สาเหตุ (为什么) กินสัดส่วนเกือบ 60% ของทั้งพาร์ต</p>
          ${renderBarList(S.hsk4ListenStems, S.hsk4ListenTotal)}
        </section>

        <section class="dc-sec">
          <h3 class="dc-h2">2. หัวข้อคำถามพาร์ตอ่าน HSK 4 (${S.hsk4ReadTotal} ข้อจริง)</h3>
          <p class="dc-note">คำถามกลับด้าน (不正确 / 没提到) ครองอันดับ 1 ถึง 36% — ห้ามรีบกาข้อที่ถูกต้องเด็ดขาด!</p>
          ${renderBarList(S.hsk4ReadStems, S.hsk4ReadTotal)}
        </section>

        <section class="dc-sec">
          <h3 class="dc-h2">3. คำหักมุมที่ออกถี่สุดในสคริปต์ฟัง HSK 4</h3>
          <p class="dc-note">${esc(S.hsk4TwistNote)} (คิดสัดส่วนเทียบใน 10 คำยอดฮิตรวม ${twistSum} ครั้ง)</p>
          ${renderBarList(S.hsk4Twist, twistSum)}
        </section>

        <section class="dc-sec">
          <h3 class="dc-h2">4. คำยึดโยงที่ใช้จับลำดับประโยค 排列顺序 (${S.hsk4OrderTotal} ข้อจริง)</h3>
          <p class="dc-note">คำสรรพนามชี้เฉพาะ (这 / 他 / 它 / 那) โผล่เกินครึ่ง — ประโยคที่ขึ้นต้นด้วยคำเหล่านี้ห้ามอยู่ลำดับที่ 1</p>
          ${renderBarList(S.hsk4OrderAnchors, S.hsk4OrderTotal)}
        </section>`;
    } else if (cur.id === 'scenes') {
      body = `<section class="dc-sec">
        <p class="dc-note">แตะคำจีนทุกคำเพื่อเปิดพจนานุกรม 5 ภาษา — ได้ยินคำใดคำหนึ่งในกลุ่มนี้ = เดาฉากสถานที่ได้ทันทีใน 2 วินาที</p>
        <div class="dc-scene-list">
          ${A.goldenScenes.map(sc => `<div class="dc-scene-row">
            <h3 class="dc-scene-title">${esc(sc.scene)}</h3>
            <div class="dc-scene-words">${sc.clues.map(w => `<span class="dc-wchip">${tokenizeZh(w, true, true)}</span>`).join('')}</div>
          </div>`).join('')}
        </div>
      </section>`;
    } else if (cur.id === 'skeletons') {
      body = `<section class="dc-sec">
        <p class="dc-note">สรุปจากการสแกนข้อสอบเรียงคำจริง HSK 4 จำนวน ${S.arrangeTotal4} ข้อ — รู้ 7 โครงสร้างนี้เก็บคะแนนพาร์ตเขียนได้ทันที</p>
        ${A.arrangeSkeletons.map((sk, i) => `<div class="dc-skel-row">
          <div class="dc-skel-hd">
            <span class="dc-pat-num">0${i + 1}</span>
            <div class="dc-skel-title">
              <strong>${esc(sk.name)}</strong>
              <span class="dc-muted">${sk.count} ข้อจริง (${sk.pct}%)</span>
            </div>
            <a class="dc-glink-sm" href="${grammarHref(sk.gid)}">${svg('book')} ไวยากรณ์</a>
          </div>
          <div class="dc-skel-formula">${esc(sk.formula)}</div>
          <div class="dc-skel-ex">
            <span class="dc-muted">${esc(sk.src)}:</span>
            <span>${tokenizeZh(sk.ex, true, true)}</span>
          </div>
        </div>`).join('')}
      </section>`;
    } else if (cur.id === 'collocations') {
      body = `<section class="dc-sec">
        <p class="dc-note">จำศัพท์ระดับ HSK 4–6 เป็นก้อนคู่คำ (กริยา + กรรม) เสมอ เพื่อไม่หลงคำแปลภาษาไทยที่ใกล้เคียงกัน</p>
        <div class="dc-colloc-list">
          ${A.topCollocations.map(c => `<div class="dc-colloc-row">
            <div class="dc-colloc-zh">${tokenizeZh(c.zh, true, true)}</div>
            <div class="dc-colloc-body">
              <strong>${esc(c.th)}</strong> <span class="dc-lv-tag">HSK ${esc(c.lv)}</span>
              <p>${esc(c.note)}</p>
            </div>
          </div>`).join('')}
        </div>
      </section>`;
    } else if (cur.id === 'bingju') {
      body = `<section class="dc-sec">
        <p class="dc-note">6 โรคไวยากรณ์จริงจากข้อสอบ HSK 6 (ชุด H61001) — อ่านจุดสังเกตและประโยคที่แก้ให้ถูกควบคู่กัน</p>
        ${A.bingjuSix.map(b => `<div class="dc-bj-row">
          <div class="dc-bj-hd">
            <span class="dc-pat-num">0${esc(b.code)}</span>
            <div>
              <strong>${esc(b.th)}</strong> <span class="hz dc-muted" lang="zh-Hans">${esc(b.zh)}</span>
              <div class="dc-bj-src">${esc(b.src)}</div>
            </div>
          </div>
          <div class="dc-bj-pair">
            <div class="dc-bj-bad"><span class="dc-oa-badge is-bait">ผิด</span> <div>${tokenizeZh(b.bad, true, true)}</div></div>
            <div class="dc-bj-fix"><span class="dc-oa-badge is-ans">แก้ถูก</span> <div>${tokenizeZh(b.fix, true, true)}</div></div>
          </div>
        </div>`).join('')}
      </section>`;
    } else if (cur.id === 'rubrics') {
      body = `
        <section class="dc-sec">
          <h3 class="dc-h2">เกณฑ์ตรวจพาร์ตเขียน (书写 / 写作) ตามคู่มือทางการ CTI</h3>
          <ul class="dc-ul dc-ul-airy">${A.officialRubrics.writing.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
        </section>
        <section class="dc-sec">
          <h3 class="dc-h2">เกณฑ์ตรวจพาร์ตพูด (口语 / HSKK) ตามคู่มือทางการ CTI</h3>
          <ul class="dc-ul dc-ul-airy">${A.officialRubrics.speaking.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
        </section>`;
    }

    return `<article class="dc-doc">
      <header class="dc-doc-hd">
        <div class="dc-eyebrow">บทที่ 4 · อาวุธลับ & สถิติจริง (${cur.no})</div>
        <h2 class="dc-h1">${esc(cur.th)}</h2>
        <div class="dc-h1-sub hz" lang="zh-Hans">${esc(cur.zh)}</div>
      </header>
      ${body}
      <footer class="dc-pager">
        ${prev
          ? `<button type="button" class="dc-pbtn" data-dc-ars="${prev.id}">${svg('arrowL')} ${esc(prev.no)}</button>`
          : `<button type="button" class="dc-pbtn" data-dc-tab="traps">${svg('arrowL')} บทที่ 3 กับดัก CTI</button>`}
        ${next
          ? `<button type="button" class="dc-pbtn primary" data-dc-ars="${next.id}">${esc(next.no)} ${esc(next.th.slice(0, 22))}… ${svg('arrowR')}</button>`
          : `<button type="button" class="dc-pbtn primary" data-dc-tab="lab">ไปบทที่ 5 · ด่านโจทย์จริง 21 ข้อ ${svg('arrowR')}</button>`}
      </footer>
    </article>`;
  }

  /* ---------- Chapter 5: 21 Real Exam Drills (ONE Focused Question + Listen-First + Zero Spoilers!) ---------- */
  function getFilteredLab(D, st) {
    if (!st.labLv || st.labLv === 'all') return D.lab;
    return D.lab.filter(q => Array.isArray(q.lvTags) && q.lvTags.includes(st.labLv));
  }

  function renderLabChapter(D, st) {
    const list = getFilteredLab(D, st);
    if (!list.length) {
      return `<article class="dc-doc"><p class="dc-empty">ไม่พบโจทย์ในหมวดระดับนี้</p></article>`;
    }
    let idx = list.findIndex(q => q.id === st.labId);
    if (idx < 0) { idx = 0; st.labId = list[0].id; }
    const q = list[idx];
    const globalNo = D.lab.indexOf(q) + 1;
    const sk = SKILL_META[q.skill] || { th: '', c: '#334155' };
    const picked = st.labAns[q.id];
    const done = picked !== undefined;
    const isRight = done && picked === q.ans;
    const hasAudio = !!q.audio;
    const showScript = !hasAudio || done || labScriptOpen.has(q.id);
    const showHint = done || labHintOpen.has(q.id);
    const trapObj = D.traps.find(t => t.id === q.trap);

    const prev = idx > 0 ? list[idx - 1] : null;
    const next = idx < list.length - 1 ? list[idx + 1] : null;
    const totalRight = D.lab.filter(x => st.labAns[x.id] === x.ans).length;
    const totalAns = Object.keys(st.labAns).length;

    return `<article class="dc-doc dc-lab-view${done ? (isRight ? ' ok' : ' bad') : ''}" data-dc-labcard="${esc(q.id)}">
      <header class="dc-doc-hd">
        <div class="dc-doc-top">
          <div class="dc-eyebrow">บทที่ 5 · ด่านโจทย์จริง ข้อที่ ${String(globalNo).padStart(2, '0')} / ${D.lab.length} · ${esc(sk.th)} · ${esc(q.lv)}</div>
          <div class="dc-lab-tally" data-dc-lscore="1">ทำถูก <strong>${totalRight} / ${D.lab.length}</strong> (ทำแล้ว ${totalAns})</div>
        </div>
        <div class="dc-lab-fstrip">
          ${LAB_LV_FILTERS.map(f => `<button type="button" class="dc-ifbtn${st.labLv === f.id ? ' on' : ''}" data-dc-lablv="${f.id}">${esc(f.lbl)}</button>`).join('')}
        </div>
      </header>

      <!-- THE ONE TINTED SPECIMEN PANEL (Listen-First + Zero Spoilers!) -->
      <section class="dc-specimen">
        <div class="dc-spec-hd">
          <span class="dc-spec-src">${hasAudio ? 'โหมดฝึกหูเหมือนสอบจริง · ฟังเสียงก่อนแล้วเลือกคำตอบ' : 'โจทย์จริงจากคลังข้อสอบ · เลือกคำตอบเพื่อเปิดบทวิเคราะห์'}</span>
          <span class="dc-spec-stat" data-dc-lstat="${esc(q.id)}">
            ${done ? (isRight ? `${svg('check')} จับไต๋สำเร็จ!` : `${svg('cross')} ติดกับดักแล้ว!`) : 'ยังไม่ตอบ'}
          </span>
        </div>

        ${hasAudio ? renderAudioPlayer(`lab_${q.id}`, q.audio, 'กดฟังเสียงข้อสอบจริง (ซ่อนสคริปต์ไว้ก่อนเหมือนสอบจริง)') : ''}

        ${hasAudio ? `<div class="dc-helper-row" data-dc-srow="${esc(q.id)}"${done ? ' hidden' : ''}>
          <button type="button" class="dc-helper-btn" data-dc-script="${esc(q.id)}">
            ${svg(showScript ? 'eyeOff' : 'eye')} ${showScript ? 'ซ่อนสคริปต์เสียง' : 'แสดงสคริปต์เสียง (ดูเมื่อฟังไม่ออก)'}
          </button>
          <button type="button" class="dc-helper-btn" data-dc-hint="${esc(q.id)}">
            ${svg(showHint ? 'eyeOff' : 'eye')} ${showHint ? 'ซ่อนคำแปลไทย' : 'ขอดูคำแปลไทย'}
          </button>
        </div>` : ''}

        <div class="dc-spec-zh" data-dc-lscript="${esc(q.id)}"${showScript ? '' : ' hidden'}>
          ${tokenizeZh(q.stemZh, true, true)}
        </div>

        ${!hasAudio ? `<div class="dc-helper-row" data-dc-hrow="${esc(q.id)}"${done ? ' hidden' : ''}>
          <button type="button" class="dc-helper-btn" data-dc-hint="${esc(q.id)}">
            ${svg(showHint ? 'eyeOff' : 'eye')} ${showHint ? 'ซ่อนคำแปลไทย' : 'ขอดูคำแปลไทย (ตัวช่วย)'}
          </button>
        </div>` : ''}

        <div class="dc-spec-th" data-dc-lth="${esc(q.id)}"${showHint ? '' : ' hidden'}>${esc(q.stemTh)}</div>
      </section>

      <!-- Clickable Options (clickable=false on tokenizer so taps NEVER intercept answer submit!) -->
      <section class="dc-lab-opts" role="group" aria-label="ตัวเลือกคำตอบ">
        ${q.opts.map((o, oi) => {
          let cls = '';
          if (done) {
            if (oi === q.ans) cls = ' right';
            else if (oi === picked) cls = ' wrong';
          }
          return `<button type="button" class="dc-opt-btn${cls}" data-dc-pick="${esc(q.id)}:${oi}">
            <span class="dc-opt-k">${esc(o.k)}</span>
            <span class="dc-opt-txt">${tokenizeZh(o.zh, true, false)}</span>
          </button>`;
        }).join('')}
      </section>

      <!-- Full 4-Option Forensic Reveal (Zero-Bounce In-Place Unhide!) -->
      <section class="dc-sec dc-forensic dc-lab-exp" data-dc-lexp="${esc(q.id)}"${done ? '' : ' hidden'}>
        <div class="dc-verdict" data-dc-verdict="${esc(q.id)}">
          <strong>${done ? (isRight ? 'จับไต๋ได้แม่นยำ!' : 'ข้อนี้โดนกับดักหลอก!') : ''}</strong>
          <span>ต้นฉบับ: ${esc(q.source)}</span>
        </div>

        <div class="dc-fblock">
          <div class="dc-sublbl">1. ถอดรหัสโจทย์</div>
          <p class="dc-prose">${esc(q.summary)}</p>
        </div>

        <div class="dc-fblock">
          <div class="dc-sublbl">2. ประโยค / จุดชี้ขาด</div>
          <div class="dc-cue-line">${tokenizeZh(q.cue, true, true)}</div>
        </div>

        <div class="dc-fblock">
          <div class="dc-sublbl">3. เฉลยละเอียดครบทั้ง ${q.opts.length} ตัวเลือก</div>
          ${renderFourOptionBreakdown(q.opts, q.ans)}
        </div>

        <div class="dc-lab-links">
          ${trapObj ? `<button type="button" class="dc-linkbtn" data-dc-jump-trap="${esc(q.trap)}">${svg('shield')} อ่านบทผ่ากับดักนี้: ${esc(trapObj.zh)} ${svg('arrowR')}</button>` : ''}
          ${q.gid ? `<a class="dc-glink" href="${grammarHref(q.gid)}">${svg('book')} เปิดบทไวยากรณ์ (${esc(q.gid)}) ${svg('arrowR')}</a>` : ''}
        </div>
      </section>

      <footer class="dc-pager">
        ${prev
          ? `<button type="button" class="dc-pbtn" data-dc-lab="${esc(prev.id)}">${svg('arrowL')} ข้อก่อนหน้า</button>`
          : `<button type="button" class="dc-pbtn" data-dc-tab="arsenal">${svg('arrowL')} บทที่ 4 อาวุธลับ</button>`}
        <span class="dc-pager-mid">ข้อที่ ${idx + 1} / ${list.length}</span>
        ${next
          ? `<button type="button" class="dc-pbtn primary" data-dc-lab="${esc(next.id)}">ข้อถัดไป ${svg('arrowR')}</button>`
          : `<a class="dc-pbtn primary" href="#/book/exam">พร้อมลงสนามสอบจริง (VOL. 17) ${svg('arrowR')}</a>`}
      </footer>
    </article>`;
  }

  /* ---------- Main Shell Renderer ---------- */
  function renderBook() {
    const D = window.OFFY_DECODE;
    if (!D) return `<div class="dc"><p class="dc-empty">กำลังโหลดเนื้อหาคัมภีร์ผ่าข้อสอบ…</p></div>`;
    const st = dStore();
    const curTab = TABS.find(t => t.id === st.tab) || TABS[0];

    let canvas = '';
    if (st.tab === 'map') canvas = renderMapChapter(D, st);
    else if (st.tab === 'patterns') canvas = renderPatternsChapter(D, st);
    else if (st.tab === 'traps') canvas = renderTrapChapter(D, st);
    else if (st.tab === 'arsenal') canvas = renderArsenalChapter(D, st);
    else canvas = renderLabChapter(D, st);

    const szLbl = { sm: 'อักษร: เล็ก', md: 'อักษร: กลาง', lg: 'อักษร: ใหญ่' }[st.sz] || 'อักษร: กลาง';

    return `<div class="dc dc-app fs-${esc(st.sz)}${st.py ? '' : ' no-py'}" id="dcApp">
      <!-- Solid Elevated Top Reading Ribbon -->
      <div class="dc-bar">
        <div class="dc-bar-l">
          <button type="button" class="dc-toc-toggle" data-dc-toc="1" aria-label="เปิดสารบัญหนังสือ">${svg('menu')} <span>สารบัญ</span></button>
          <span class="dc-bar-crumb">บทที่ ${curTab.no} · ${esc(curTab.th)}</span>
        </div>
        <div class="dc-bar-r">
          <button type="button" class="dc-ctrl${st.py ? ' on' : ''}" data-dc-tog="py">${svg(st.py ? 'eye' : 'eyeOff')} <span>พินอิน: ${st.py ? 'เปิด' : 'ปิด'}</span></button>
          <button type="button" class="dc-ctrl" data-dc-tog="sz">${szLbl}</button>
        </div>
      </div>

      <div class="dc-shell">
        <div class="dc-backdrop${tocOpen ? ' open' : ''}" data-dc-toc="0"></div>
        ${renderTocRail(D, st)}
        <main class="dc-canvas" id="dcCanvas">${canvas}</main>
      </div>
    </div>`;
  }

  function draw(scrollTop) {
    const body = $('#bkBody');
    if (!body || Book.id !== ID) return;
    $('#bkVol').textContent = 'VOL. 18 · Textbook';
    $('#bkTitle').innerHTML = '<span class="hz" lang="zh-Hans">考题解码</span>';
    $('#bkToc').hidden = true;
    body.innerHTML = renderBook();
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- Lifecycle Hooks & Clean Audio Teardown ---------- */
  const show0 = Book.show, render0 = Book.render;
  Book.show = function (id) {
    if (id !== ID) { ClipPlayer.stop(); tocOpen = false; }
    else parseRoute();
    return show0.apply(this, arguments);
  };
  Book.render = function () {
    const r = render0.apply(this, arguments);
    const on = this.id === ID;
    $('#v-book').classList.toggle('dc-on', on);
    if (on) draw(false);
    else ClipPlayer.stop();
    return r;
  };
  window.addEventListener('hashchange', () => {
    if (!location.hash.startsWith('#/book/decode')) {
      ClipPlayer.stop();
      tocOpen = false;
    }
  });

  function readAudioSpec(el) {
    const box = el.closest('[data-dc-audio]');
    if (!box) return null;
    return {
      id: box.dataset.dcAudio,
      pack: box.dataset.apack,
      track: box.dataset.atrack,
      start: parseFloat(box.dataset.astart) || 0,
      end: parseFloat(box.dataset.aend) || 0
    };
  }

  /* ---------- Unified Event Delegation (Zero-Bounce Interactions) ---------- */
  $('#bkBody').addEventListener('click', e => {
    if (Book.id !== ID) return;
    const D = window.OFFY_DECODE;
    if (!D) return;
    const st = dStore();

    // 1. Mobile TOC drawer toggle
    const tocBtn = e.target.closest('[data-dc-toc]');
    if (tocBtn) {
      tocOpen = tocBtn.dataset.dcToc === '1';
      const rail = $('#dcRail'), bd = $('.dc-backdrop');
      if (rail) rail.classList.toggle('open', tocOpen);
      if (bd) bd.classList.toggle('open', tocOpen);
      sfx('tap');
      return;
    }

    // 2. Real Official Audio Controls (Play/Pause, Replay, Speed, Seek)
    const playBtn = e.target.closest('[data-dc-aplay]');
    if (playBtn) {
      const spec = readAudioSpec(playBtn);
      if (spec) { sfx('tap'); ClipPlayer.playClip(spec, false); }
      return;
    }
    const repBtn = e.target.closest('[data-dc-areplay]');
    if (repBtn) {
      const spec = readAudioSpec(repBtn);
      if (spec) { sfx('tap'); ClipPlayer.playClip(spec, true); }
      return;
    }
    const spdBtn = e.target.closest('[data-dc-aspeed]');
    if (spdBtn) {
      st.speed = st.speed === 0.85 ? 1 : 0.85;
      saveState(); sfx('tap');
      ClipPlayer.setSpeed(st.speed);
      $$('[data-dc-aspeed]').forEach(b => { b.textContent = st.speed === 0.85 ? '0.85x' : '1x'; });
      return;
    }
    const seekEl = e.target.closest('[data-dc-aseek]');
    if (seekEl) {
      const spec = readAudioSpec(seekEl);
      if (spec) {
        const rect = seekEl.getBoundingClientRect();
        const ratio = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0;
        ClipPlayer.seek(spec, ratio);
      }
      return;
    }

    // 3. Tappable Chinese words -> 5-Language Dict
    const tok = e.target.closest('[data-dcw]');
    if (tok) {
      e.stopPropagation();
      sfx('tap');
      openWordSheet(tok.dataset.dcw, tok.dataset.dcapp);
      return;
    }

    // 4. Chapter Navigation
    const tabBtn = e.target.closest('[data-dc-tab]');
    if (tabBtn) {
      const next = tabBtn.dataset.dcTab;
      if (TABS.some(t => t.id === next)) {
        ClipPlayer.stop();
        st.tab = next;
        tocOpen = false;
        saveState(); sfx('tap');
        syncHash(next, currentSubKey(st));
        draw(true);
      }
      return;
    }

    // 5. Sub-chapter Navigation (Map level / Pattern skill / Trap lesson / Arsenal topic / Lab drill)
    const mapBtn = e.target.closest('[data-dc-map]');
    if (mapBtn) {
      ClipPlayer.stop();
      st.tab = 'map'; st.mapSel = mapBtn.dataset.dcMap; tocOpen = false;
      saveState(); sfx('tap'); syncHash('map', st.mapSel); draw(true); return;
    }
    const patSkBtn = e.target.closest('[data-dc-patsk]');
    if (patSkBtn) {
      ClipPlayer.stop();
      st.tab = 'patterns'; st.patSk = patSkBtn.dataset.dcPatsk; tocOpen = false;
      saveState(); sfx('tap'); syncHash('patterns', st.patSk); draw(true); return;
    }
    const patStdBtn = e.target.closest('[data-dc-patstd]');
    if (patStdBtn) {
      st.patStd = patStdBtn.dataset.dcPatstd;
      saveState(); sfx('tap'); draw(false); return;
    }
    const trapBtn = e.target.closest('[data-dc-trap], [data-dc-jump-trap]');
    if (trapBtn) {
      ClipPlayer.stop();
      st.tab = 'traps';
      st.trapId = trapBtn.dataset.dcTrap || trapBtn.dataset.dcJumpTrap;
      tocOpen = false;
      saveState(); sfx('tap'); syncHash('traps', st.trapId); draw(true); return;
    }
    const arsBtn = e.target.closest('[data-dc-ars]');
    if (arsBtn) {
      ClipPlayer.stop();
      st.tab = 'arsenal'; st.arsSec = arsBtn.dataset.dcArs; tocOpen = false;
      saveState(); sfx('tap'); syncHash('arsenal', st.arsSec); draw(true); return;
    }
    const labLvBtn = e.target.closest('[data-dc-lablv]');
    if (labLvBtn) {
      ClipPlayer.stop();
      st.tab = 'lab'; st.labLv = labLvBtn.dataset.dcLablv;
      const list = getFilteredLab(D, st);
      if (list.length && !list.some(q => q.id === st.labId)) st.labId = list[0].id;
      saveState(); sfx('tap'); syncHash('lab', st.labId); draw(false); return;
    }
    const labBtn = e.target.closest('[data-dc-lab], [data-dc-jump-lab]');
    if (labBtn) {
      ClipPlayer.stop();
      st.tab = 'lab';
      if (labBtn.dataset.dcJumpLab) st.labLv = 'all';
      st.labId = labBtn.dataset.dcLab || labBtn.dataset.dcJumpLab;
      tocOpen = false;
      saveState(); sfx('tap'); syncHash('lab', st.labId); draw(true); return;
    }

    // 6. Reader Toggles (Pinyin / Font Size — instant in-place!)
    const tog = e.target.closest('[data-dc-tog]');
    if (tog) {
      const k = tog.dataset.dcTog;
      const app = $('#dcApp');
      if (k === 'py') {
        st.py = !st.py; saveState(); sfx(st.py ? 'on' : 'off');
        if (app) app.classList.toggle('no-py', !st.py);
        tog.classList.toggle('on', st.py);
        tog.innerHTML = `${svg(st.py ? 'eye' : 'eyeOff')} <span>พินอิน: ${st.py ? 'เปิด' : 'ปิด'}</span>`;
      } else if (k === 'sz') {
        const order = ['sm', 'md', 'lg'];
        st.sz = order[(order.indexOf(st.sz || 'md') + 1) % order.length];
        saveState(); sfx('tap');
        if (app) { app.classList.remove('fs-sm', 'fs-md', 'fs-lg'); app.classList.add(`fs-${st.sz}`); }
        tog.textContent = { sm: 'อักษร: เล็ก', md: 'อักษร: กลาง', lg: 'อักษร: ใหญ่' }[st.sz];
      }
      return;
    }

    // 7. Listen-First Script Toggle & Thai Hint Toggle (instant in-place!)
    const scrBtn = e.target.closest('[data-dc-script]');
    if (scrBtn) {
      const qid = scrBtn.dataset.dcScript;
      if (labScriptOpen.has(qid)) labScriptOpen.delete(qid); else labScriptOpen.add(qid);
      const show = labScriptOpen.has(qid);
      sfx('tap');
      scrBtn.innerHTML = `${svg(show ? 'eyeOff' : 'eye')} ${show ? 'ซ่อนสคริปต์เสียง' : 'แสดงสคริปต์เสียง (ดูเมื่อฟังไม่ออก)'}`;
      const el = $(`[data-dc-lscript="${qid}"]`);
      if (el) el.hidden = !show;
      return;
    }
    const hintBtn = e.target.closest('[data-dc-hint]');
    if (hintBtn) {
      const qid = hintBtn.dataset.dcHint;
      if (labHintOpen.has(qid)) labHintOpen.delete(qid); else labHintOpen.add(qid);
      const show = labHintOpen.has(qid);
      sfx('tap');
      hintBtn.innerHTML = `${svg(show ? 'eyeOff' : 'eye')} ${show ? 'ซ่อนคำแปลไทย' : 'ขอดูคำแปลไทย'}`;
      const el = $(`[data-dc-lth="${qid}"]`);
      if (el) el.hidden = !show;
      return;
    }

    // 8. Mastery Toggle (instant in-place!)
    const mastBtn = e.target.closest('[data-dc-mast]');
    if (mastBtn) {
      const tid = mastBtn.dataset.dcMast;
      if (st.mastered[tid]) delete st.mastered[tid]; else st.mastered[tid] = true;
      saveState(); sfx(st.mastered[tid] ? 'on' : 'off');
      const on = !!st.mastered[tid];
      $$(`[data-dc-mast="${tid}"]`).forEach(b => {
        b.classList.toggle('on', on);
        b.classList.toggle('is-done', on);
        const sp = b.querySelector('span');
        if (sp) sp.textContent = b.classList.contains('dc-pbtn') ? (on ? 'เข้าใจแล้ว' : 'เข้าใจคดีนี้') : (on ? 'เข้าใจคดีนี้แล้ว' : 'บันทึกว่าเข้าใจแล้ว');
      });
      const tocItem = $(`[data-dc-trap="${tid}"]`);
      if (tocItem) {
        tocItem.classList.toggle('done', on);
        const existing = tocItem.querySelector('.dc-toc-chk');
        if (on && !existing) tocItem.insertAdjacentHTML('beforeend', `<span class="dc-toc-chk" title="เข้าใจแล้ว">${svg('check')}</span>`);
        if (!on && existing) existing.remove();
      }
      const mCount = Object.values(st.mastered).filter(Boolean).length;
      const mc = $('[data-dc-mcount]'); if (mc) mc.textContent = `${mCount} / ${D.traps.length}`;
      return;
    }

    // 9. Lab Answer Pick (instant in-place, zero scroll jump, audio uninterrupted!)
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

      const card = $(`[data-dc-labcard="${qid}"]`);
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
        const srow = $(`[data-dc-srow="${qid}"]`, card); if (srow) srow.hidden = true;
        const hrow = $(`[data-dc-hrow="${qid}"]`, card); if (hrow) hrow.hidden = true;
        const scr  = $(`[data-dc-lscript="${qid}"]`, card); if (scr) scr.hidden = false;
        const lth  = $(`[data-dc-lth="${qid}"]`, card); if (lth) lth.hidden = false;
        const vd   = $(`[data-dc-verdict="${qid}"] strong`, card);
        if (vd) vd.textContent = isRight ? 'จับไต๋ได้แม่นยำ!' : 'ข้อนี้โดนกับดักหลอก!';
        const exp  = $(`[data-dc-lexp="${qid}"]`, card); if (exp) exp.hidden = false;
      }

      const cell = $(`[data-dc-qcell="${qid}"]`);
      if (cell) { cell.classList.toggle('ok', isRight); cell.classList.toggle('bad', !isRight); }

      const totalRight = D.lab.filter(x => st.labAns[x.id] === x.ans).length;
      const totalAns = Object.keys(st.labAns).length;
      const sc = $('[data-dc-lscore]'); if (sc) sc.innerHTML = `ทำถูก <strong>${totalRight} / ${D.lab.length}</strong> (ทำแล้ว ${totalAns})`;
      const lc = $('[data-dc-lcount]'); if (lc) lc.textContent = `${totalRight} / ${D.lab.length}`;
      return;
    }

    // 10. Reset Lab Answers
    if (e.target.closest('[data-dc-lab-reset]')) {
      ClipPlayer.stop();
      st.labAns = {};
      labScriptOpen.clear();
      labHintOpen.clear();
      saveState(); sfx('tap');
      draw(false);
      toast('รีเซ็ตคำตอบด่านโจทย์จริงทั้งหมดแล้ว', { icon: 'replay', ms: 1800 });
    }
  });
})();
