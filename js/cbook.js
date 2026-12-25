'use strict';
/* =====================================================================
   Library of Limu · new offy v6 — VOL 14 新HSK教程 (Interactive Course Book)
   Routes:
     #/book/course              → Overview shelf (defaults to HSK 3)
     #/book/course/<lv>         → Book TOC (e.g. #/book/course/3)
     #/book/course/<lv>/<n>     → Interactive Lesson (e.g. #/book/course/3/1)
   Hooks into SHELF, BOOK_META, Book, Dict.detail (5-lang Sheet),
   playGame (Flashcards / 听写 / Mini-games), and Grammar Book (#/book/grammar/<id>).
   ===================================================================== */
(function cbook() {
  const ID = 'course';
  const SAVE_KEY = 'offy.course.v1';

  const BOOKS_CATALOG = [
    { key: 'hsk1',  lv: '1',  title: 'HSK 1',  sub: '15 บท',  zh: '新HSK教程 1',  en: 'New HSK Course 1',  color: '#1e7ca6', lessons: 15, audio: 'ครบ 15 บท (ในเครื่อง)', src: null },
    { key: 'hsk2',  lv: '2',  title: 'HSK 2',  sub: '15 บท',  zh: '新HSK教程 2',  en: 'New HSK Course 2',  color: '#c98212', lessons: 15, audio: 'ครบ 15 บท (ในเครื่อง)', src: null },
    { key: 'hsk3',  lv: '3',  title: 'HSK 3',  sub: '18 บท',  zh: '新HSK教程 3',  en: 'New HSK Course 3',  color: '#e6511e', lessons: 18, audio: 'ครบ 18 บท · 144 ไฟล์',  src: 'data/course/hsk3.js?v=2.0.0' },
    { key: 'hsk4a', lv: '4a', title: 'HSK 4上', sub: '10 บท',  zh: '新HSK教程 4上', en: 'New HSK Course 4A', color: '#1f5fa8', lessons: 10, audio: 'ครบ บท 1–10 · 80 ไฟล์', src: null },
    { key: 'hsk4b', lv: '4b', shareTitle: 'VOL. 21 (HSK 4下)', shareNote: 'ไฟล์นี้เปิดได้ทั้ง VOL. 15 (แท็บ 4下) และ VOL. 21', title: 'HSK 4下', sub: '10 บท',  zh: '新HSK教程 4下', en: 'New HSK Course 4B', color: '#23804e', lessons: 10, audio: 'ครบ บท 11–20 · 80 ไฟล์', src: 'data/course/hsk4b.js?v=1.5.0', whole: true },
    // ext: shares the course pack system but has its own book (VOL. 19, js/hzread.js), so it gets no tab here
    { key: 'hzread1', lv: 'hz1', ext: true, title: 'VOL. 19', sub: '10 บท', zh: '汉字与阅读（上）', en: 'Chinese Characters & Reading 1', color: '#9b6428', lessons: 10, audio: 'ไม่มีไฟล์เสียง', src: 'data/course/hzread1.js?v=2.3.1', href: '#/book/hzread',
      meta: { titleTh: 'หนังสือเรียน 汉字与阅读 (上)', level: 'HSK 3–4', badge: '汉字与阅读', tags: ['汉字与阅读', 'บท 1'] } },
    { key: 'enpower1', lv: 'ep1', ext: true, title: 'VOL. 20', sub: '14 บท', zh: '能源电力专业汉语（基础篇）', en: 'Chinese for Energy & Power (Foundation)', color: '#1567b0', lessons: 14, audio: 'ไม่มีไฟล์เสียง', src: 'data/course/enpower1.js?v=2.9.3', href: '#/book/enpower',
      meta: { titleTh: 'หนังสือเรียน 能源电力专业汉语 (พลังงานและไฟฟ้า)', level: 'HSK 3+', badge: '能源电力', tags: ['能源电力', 'บท 1'] } },
    { key: 'hsk4b1', lv: 'h4b', ext: true, old: true,   // old: the lesson-11 prototype; VOL. 21 reads 'hsk4b' now, so this one is never offered for sending
      title: 'VOL. 21', sub: '10 บท', zh: '新HSK教程 4下', en: 'New HSK Course 4B', color: '#23804e', lessons: 10, audio: 'เสียงสำนักพิมพ์ ครบ บท 11–20', src: 'data/course/hsk4b1.js?v=0.1.0', href: '#/book/course/4b',
      meta: { titleTh: 'หนังสือเรียน 新HSK教程 4下', level: 'HSK 3.0 · 4', badge: '新HSK教程4下', tags: ['新HSK教程', 'บท 11–20'] } }
  ];

  const byLv = lv => BOOKS_CATALOG.find(b => b.lv === String(lv || '').toLowerCase()) || BOOKS_CATALOG[2];
  const packData = key => window.OFFY_COURSE && window.OFFY_COURSE[key];
  const packLoading = {};
  const IMG_V = 'hd3';
  const imgUrl = u => (!u || /^(blob:|data:|https?:)/.test(u) || u.includes('?')) ? u : `${u}?v=${IMG_V}`;

  /* Local auto-load flag: on localhost/file://, local data/course/*.js loads automatically.
     On public hosts, unlocked users import .limupack course packs via Settings -> Import/Export. */
  const isLocalHost = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|::1|192\.168\.|10\.|100\.)/.test(location.hostname);
  let importedCourse = [];

  async function refreshImportedCourse(redrawBook) {
    if (typeof LimuPack === 'undefined') return [];
    try { importedCourse = await LimuPack.list('course'); } catch (e) { importedCourse = []; }
    if (redrawBook && Book.id === ID) draw();
    return importedCourse;
  }

  function listCourseCatalog() {
    const impMap = new Map(importedCourse.map(p => [p.id, p]));
    return BOOKS_CATALOG.map(b => {
      const imp = impMap.get(b.key);
      if (imp) return { ...b, ready: true, source: 'idb', bytes: imp.totalBytes || 0 };
      if (isLocalHost && b.src) return { ...b, ready: true, source: 'local', bytes: 0 };
      return { ...b, ready: false, source: b.src ? 'need-pack' : 'soon', bytes: 0 };
    });
  }

  /* Register VOL. 15 on Library Shelf & BOOK_META */
  if (typeof SHELF !== 'undefined' && !SHELF.some(b => b.id === ID)) {
    SHELF.push({ id: ID, tag: 'Course 3.0', hz: '新HSK教程', th: 'หนังสือเรียน HSK 3.0', vol: '15', c: 'orange' });
  }
  if (typeof BOOK_META !== 'undefined') {
    BOOK_META[ID] = {
      vol: 'VOL. 15 · Course 3.0',
      title: '新HSK教程 หนังสือเรียน HSK 3.0',
      toc: 0,
      pages: () => ['<div class="cb" id="cbRoot"></div>'],
      labels: ['1']
    };
  }

  /* ---------- Persistent Reader Preferences & Self-Check Progress (in Store.d.course for Backup & Cloud Sync!) ---------- */
  let _migratedOld = false;
  function cStore() {
    if (typeof Store === 'undefined' || !Store.d) return { py: true, tr: 'both', listen: false, hlNw: true, prog: {} };
    let c = Store.d.course;
    if (!c || typeof c !== 'object') c = Store.d.course = {};
    if (!_migratedOld) {
      _migratedOld = true;
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          const old = JSON.parse(raw);
          if (old && typeof old === 'object') {
            if (c.py == null && old.py != null) c.py = old.py;
            if (!c.tr && old.tr) c.tr = old.tr;
            if (c.listen == null && old.listen != null) c.listen = old.listen;
            if (c.hlNw == null && old.hlNw != null) c.hlNw = old.hlNw;
            if (old.prog && typeof old.prog === 'object') {
              c.prog = c.prog || {};
              Object.entries(old.prog).forEach(([k, v]) => { if (!c.prog[k]) c.prog[k] = v; });
            }
            Store.save();
          }
          localStorage.removeItem(SAVE_KEY);
        }
      } catch (e) {}
    }
    if (c.py == null) c.py = true;
    if (!c.tr) c.tr = 'both';          // 'th' | 'both' | 'en' | 'off'
    if (c.listen == null) c.listen = false;
    if (c.hlNw == null) c.hlNw = true;
    if (!c.sz) c.sz = 'md';            // 'sm' | 'md' | 'lg'
    if (!c.prog || typeof c.prog !== 'object') c.prog = {};
    return c;
  }
  const saveState = () => { if (typeof Store !== 'undefined' && Store.d) Store.save(); };
  const progOf = key => {
    const c = cStore();
    return (c.prog[key] || (c.prog[key] = { obj: {}, u: {}, a: {}, note: '', t: 0 }));
  };

  /* ---------- Route State ---------- */
  let curLv = '3', curLesson = null, curAppx = false, curIntro = false;   // curAppx: #/book/course/<lv>/appx (the book's 附录)

  function parseCourseRoute() {
    const { name, args } = Router.parse(location.hash);
    if (name !== 'book' || args[0] !== ID) return;
    curLv = args[1] ? String(args[1]).toLowerCase() : '3';
    if (!BOOKS_CATALOG.some(b => !b.ext && b.lv === curLv)) curLv = '3';
    curAppx = args[2] === 'appx';
    curIntro = args[2] === 'intro';
    curLesson = args[2] && !curAppx && !curIntro ? +args[2] : null;
  }

  function ensurePack(cat) {
    if (!cat) return Promise.resolve(null);
    if (packData(cat.key)) return Promise.resolve(packData(cat.key));
    if (packLoading[cat.key]) return packLoading[cat.key];
    packLoading[cat.key] = (async () => {
      try {
        if (isLocalHost && cat.src) {
          try {
            await Fx.script(cat.src);
            if (packData(cat.key)) return packData(cat.key);
          } catch (e) { }
        }
        if (typeof LimuPack !== 'undefined') {
          const idbData = await LimuPack.load('course', cat.key);
          if (idbData) {
            window.OFFY_COURSE = window.OFFY_COURSE || {};
            window.OFFY_COURSE[cat.key] = idbData;
            return idbData;
          }
        }
        return null;
      } catch (e) {
        return null;
      } finally {
        packLoading[cat.key] = null;
      }
    })();
    return packLoading[cat.key];
  }

  window.OFFY_COURSE_API = {
    listCatalog: listCourseCatalog,
    ensurePack,
    refresh: () => refreshImportedCourse(true)
  };
  refreshImportedCourse(true);

  /* shared with the other textbook readers (js/hzread.js): tappable words, the 5-language sheet, reader preferences */
  window.OFFY_COURSE_KIT = {
    matcher: (book, lesson) => buildLessonMatcher(book, lesson),
    openWordSheet: (zh, appId, book) => openWordSheet(zh, appId, book),
    getWord: id => getWord(id),
    prefs: () => cStore(),
    progOf: key => progOf(key)
  };

  /* ---------- Single Active HTML5 Audio Engine (Full Track + Exact Sentence/Word Clips!) ---------- */
  const aud = new Audio();
  let audBar = null, audSrc = null, audSpeed = 1, audLoop = false;
  let segEnd = null, activeClipId = null;
  const fmtSec = s => {
    if (!isFinite(s) || s < 0) return '0:00';
    const m = Math.floor(s / 60), r = Math.floor(s % 60);
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  };
  function clearPlayHighlights() {
    const root = $('#bkBody');
    if (!root) return;
    $$('.is-playing', root).forEach(el => el.classList.remove('is-playing'));
    $$('.cb-say-line.playing, .cb-nw-play.playing', root).forEach(el => {
      el.classList.remove('playing');
      const u = el.querySelector('use'); if (u) u.setAttribute('href', '#i-vol');
    });
  }
  function syncActiveItemHighlight() {
    const root = $('#bkBody');
    if (!root || !audSrc || aud.paused) { clearPlayHighlights(); return; }
    const t = aud.currentTime;
    const btns = $$('[data-cb-clip]', root);
    let matchedBtn = null;
    if (activeClipId) {
      matchedBtn = btns.find(b => b.dataset.cbClipId === activeClipId) || null;
    }
    if (!matchedBtn) {
      matchedBtn = btns.find(b => {
        if (b.dataset.cbClipSrc !== audSrc) return false;
        const s = +b.dataset.cbStart, e = +b.dataset.cbEnd;
        return isFinite(s) && isFinite(e) && t >= s - 0.05 && t <= e + 0.05;
      }) || null;
    }
    clearPlayHighlights();
    if (matchedBtn) {
      matchedBtn.classList.add('playing');
      const u = matchedBtn.querySelector('use'); if (u) u.setAttribute('href', '#i-pause');
      const box = matchedBtn.closest('.cb-bub, .cb-diary-s, .cb-nw-row');
      if (box) box.classList.add('is-playing');
    }
  }
  function syncAudioUI() {
    if (audBar && audBar.isConnected) {
      const playBtn = audBar.querySelector('[data-cba-play]');
      if (playBtn) {
        const u = playBtn.querySelector('use');
        if (u) u.setAttribute('href', aud.paused ? '#i-play' : '#i-pause');
      }
      const seek = audBar.querySelector('[data-cba-seek]');
      const tm = audBar.querySelector('[data-cba-time]');
      if (seek && isFinite(aud.duration) && aud.duration > 0) {
        seek.value = String(Math.round((aud.currentTime / aud.duration) * 1000));
      }
      if (tm) tm.textContent = `${fmtSec(aud.currentTime)} / ${fmtSec(aud.duration)}`;
    }
    syncActiveItemHighlight();
  }
  function stopAudio() {
    aud.pause();
    segEnd = null;
    activeClipId = null;
    if (audBar) {
      const playBtn = audBar.querySelector('[data-cba-play]');
      if (playBtn) { const u = playBtn.querySelector('use'); if (u) u.setAttribute('href', '#i-play'); }
      audBar = null;
    }
    audSrc = null;
    clearPlayHighlights();
  }
  function playClip(src, start, end, clipId, barEl) {
    if (!src) return;
    // Toggle pause if tapping the exact same currently-playing clip
    if (audSrc === src && activeClipId === clipId && !aud.paused) {
      aud.pause();
      segEnd = null;
      activeClipId = null;
      syncAudioUI();
      return;
    }
    const needLoad = audSrc !== src;
    if (audBar && audBar !== barEl) {
      const prevBtn = audBar.querySelector('[data-cba-play]');
      if (prevBtn) { const u = prevBtn.querySelector('use'); if (u) u.setAttribute('href', '#i-play'); }
    }
    audBar = barEl || $(`.cb-aud[data-cba-src="${src.replace(/"/g, '\\"')}"]`, $('#bkBody')) || null;
    audSrc = src;
    segEnd = isFinite(end) ? end : null;
    activeClipId = clipId || null;

    const go = () => {
      try { aud.currentTime = Math.max(0, start || 0); } catch (e) {}
      aud.playbackRate = audSpeed;
      aud.play().catch(() => {});
      if (audBar) {
        const sb = audBar.querySelector('[data-cba-spd]'); if (sb) sb.textContent = audSpeed + 'x';
        const lb = audBar.querySelector('[data-cba-loop]'); if (lb) lb.classList.toggle('on', audLoop);
      }
      syncAudioUI();
    };
    if (needLoad) {
      aud.src = src;
      aud.addEventListener('loadedmetadata', go, { once: true });
      aud.load();
    } else {
      go();
    }
  }
  aud.addEventListener('timeupdate', () => {
    if (segEnd != null && aud.currentTime >= segEnd) {
      aud.pause();
      segEnd = null;
      activeClipId = null;
    }
    syncAudioUI();
  });
  aud.addEventListener('loadedmetadata', syncAudioUI);
  aud.addEventListener('ended', () => {
    segEnd = null;
    activeClipId = null;
    if (audLoop) { aud.currentTime = 0; aud.play().catch(() => {}); }
    else syncAudioUI();
  });
  aud.addEventListener('error', () => {
    segEnd = null;
    activeClipId = null;
    if (audBar) toast('ไม่พบไฟล์เสียงสำหรับแทร็กนี้', { icon: 'info' });
    syncAudioUI();
  });

  function renderAudioBar(src, label, compact) {
    return `<div class="cb-aud${compact ? ' compact' : ''}" data-cba-src="${esc(src)}">
      <button type="button" class="cb-aud-play" data-cba-play aria-label="เล่น/หยุดเสียง">${ic('play')}</button>
      <span class="cb-aud-tag">${ic('vol')} ${esc(label)}</span>
      <input type="range" class="cb-aud-seek" data-cba-seek min="0" max="1000" value="0" aria-label="ตำแหน่งเสียง">
      <span class="cb-aud-time" data-cba-time>0:00 / 0:00</span>
      <button type="button" class="cb-aud-btn" data-cba-spd title="ปรับความเร็วเสียง">1x</button>
      <button type="button" class="cb-aud-btn" data-cba-loop title="วนซ้ำ">↻</button>
    </div>`;
  }

  /* ---------- Word Index & Longest-Match Tokenizer (Tappable 5-Lang Words) ---------- */
  let _baseDict = null, _baseHasFive = false;
  function getBaseDict() {
    const hasFive = typeof FIVE !== 'undefined' && FIVE.D && Array.isArray(FIVE.D.words) && FIVE.D.words.length > 0;
    if (_baseDict && _baseHasFive === hasFive) return _baseDict;
    const map = new Map();
    // 1) App WORDS (2,200+ words)
    if (typeof WORDS !== 'undefined') {
      WORDS.forEach(w => { if (w && w.zh && !map.has(w.zh)) map.set(w.zh, { app: w.id, lvl: w.lvl }); });
    }
    // 2) Prioritize 5-language OFFY_DATA entries
    if (hasFive) {
      FIVE.D.words.forEach(f => {
        if (f && f.zh && f.app) map.set(f.zh, { app: f.app, lvl: f.lvl, f5: true });
      });
    }
    _baseDict = map;
    _baseHasFive = hasFive;
    return map;
  }

  function buildLessonMatcher(book, lesson) {
    const base = getBaseDict();
    const nwMap = new Map();
    (lesson.sections || []).forEach(sec => {
      if (sec.type === 'text' && sec.newWords) {
        sec.newWords.forEach(nw => nwMap.set(nw.zh, nw));
      }
    });
    const extra = book.extraWords || {};
    const castByZh = {};
    Object.values(book.cast || {}).forEach(c => { castByZh[c.zh] = c; });
    const aliases = { '同乐': book.cast && book.cast.ytl, '家月': book.cast && book.cast.bjy, '一雪姐': book.cast && book.cast.wyx };
    Object.entries(book.aliases || {}).forEach(([zh, id]) => { if (book.cast && book.cast[id]) aliases[zh] = book.cast[id]; });

    const lookup = zh => {
      if (nwMap.has(zh)) { const nw = nwMap.get(zh); return { kind: 'nw', zh, app: nw.app || (base.get(zh) && base.get(zh).app) || null, nw }; }
      if (extra[zh]) return { kind: 'extra', zh, extra: extra[zh] };
      if (castByZh[zh]) return { kind: 'cast', zh, cast: castByZh[zh] };
      if (aliases[zh]) return { kind: 'cast', zh, cast: aliases[zh] };
      if (base.has(zh)) return { kind: 'dict', zh, app: base.get(zh).app };
      return null;
    };

    // book.splits: phrases where longest-match picks the wrong words, e.g. 让人生病 → 让 / 人 / 生病
    const splits = Object.entries(book.splits || {});
    const span = (zh, hit) => {
      const cls = hit.kind === 'nw' ? 'cb-tok is-nw' : 'cb-tok';
      const appAttr = hit.app ? ` data-cbapp="${esc(hit.app)}"` : '';
      return `<span class="${cls}" data-cbw="${esc(zh)}"${appAttr} role="button" tabindex="0">${esc(zh)}</span>`;
    };

    const tokenize = text => {
      const chars = Array.from(String(text || ''));
      let out = '', i = 0;
      while (i < chars.length) {
        const ch = chars[i];
        const sp = splits.find(([k]) => k[0] === ch && chars.slice(i, i + k.length).join('') === k);
        if (sp) {
          sp[1].forEach(part => { const m = lookup(part); out += m ? span(part, m) : esc(part); });
          i += sp[0].length;
          continue;
        }
        if (!/[\u4e00-\u9fff]/.test(ch)) { out += esc(ch); i++; continue; }
        let hit = null, hitLen = 1;
        for (let len = Math.min(5, chars.length - i); len >= 1; len--) {
          const sub = chars.slice(i, i + len).join('');
          const m = lookup(sub);
          if (m) { hit = m; hitLen = len; break; }
        }
        if (hit) {
          out += span(hit.zh, hit);
          i += hitLen;
        } else {
          out += esc(ch);
          i++;
        }
      }
      return out;
    };
    return { tokenize, lookup, nwMap };
  }

  const getWord = id => (id && typeof BY_ID !== 'undefined' && BY_ID ? (typeof BY_ID.get === 'function' ? BY_ID.get(id) : BY_ID[id]) : null);

  /* Find real FLTRP audio clip for a word if it appears in the active lesson's New Words */
  function findRealWordClip(zh, book) {
    const lesson = curLesson && book && book.lessons && book.lessons[curLesson];
    if (!lesson) return null;
    for (const sec of (lesson.sections || [])) {
      if (sec.type !== 'text' || !sec.vocabAudio || !sec.newWords) continue;
      const hit = sec.newWords.concat(sec.properNouns || []).find(nw => nw.zh === zh && Array.isArray(nw.ts));
      if (hit) return { src: sec.vocabAudio, start: hit.ts[0], end: hit.ts[1], id: `nw_${hit.num}` };
    }
    return null;
  }

  /* Open In-Place 5-Language Sheet Popup without leaving the Lesson! */
  function openWordSheet(zh, appId, book) {
    // 1) Try full 5-language Dict.detail(appId) inside Sheet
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
    // 2) Fallback: rich 5-language inline sheet for extraWords (e.g. 服务台, 行李箱) or Cast character
    const ex = book && book.extraWords && book.extraWords[zh];
    if (ex) {
      sfx('tap');
      const clip = findRealWordClip(ex.zh, book);
      const partsHtml = (ex.parts || []).map(p => {
        const b = getBaseDict().get(p);
        return b && b.app ? `<button type="button" class="chip" data-cbopen-part="${esc(b.app)}" lang="zh-Hans">${esc(p)} ▸</button>` : `<span class="chip">${esc(p)}</span>`;
      }).join('');
      const body = `
        <div class="cb-exsheet-head">
          <div>
            <div class="cb-exsheet-zh hz" lang="zh-Hans">${esc(ex.zh)}</div>
            <div class="cb-exsheet-py">${esc(ex.py)} <span class="cb-nw-pos">${esc(ex.pos)}</span> <span class="cb-nw-pos">${ex.lvl ? `HSK ${ex.lvl >= 7 ? '7–9' : ex.lvl} · ` : ''}${esc(ex.tag || 'เสริม')}</span></div>
          </div>
          ${clip ? `<button type="button" class="ibtn" data-cb-sheet-clip="1" aria-label="ฟังเสียงจริง">${ic('vol')}</button>` : ''}
        </div>
        <div class="cb-exsheet-grid">
          <div class="cb-exsheet-row"><b>TH</b><div>${esc(ex.th)}</div></div>
          <div class="cb-exsheet-row"><b>EN</b><div>${esc(ex.en)}</div></div>
          ${ex.zhDef ? `<div class="cb-exsheet-row"><b>中文</b><div lang="zh-Hans">${esc(ex.zhDef)}</div></div>` : ''}
          ${ex.vi ? `<div class="cb-exsheet-row"><b>VI</b><div>${esc(ex.vi)}</div></div>` : ''}
          ${ex.ja ? `<div class="cb-exsheet-row"><b>JA</b><div lang="ja">${esc(ex.ja)}</div></div>` : ''}
        </div>
        ${ex.ex && ex.ex.zh ? `<div class="ex-card"><div><div class="expy pyx">${esc(ex.ex.py)}</div><div class="exzh" lang="zh-Hans">${esc(ex.ex.zh)}</div><div class="lang-th">${esc(ex.ex.th)}</div></div></div>` : ''}
        ${partsHtml ? `<div style="margin-top:12px"><small class="muted" style="display:block;margin-bottom:6px">เปิดคำประกอบในคลัง 5 ภาษา:</small><div style="display:flex;gap:6px;flex-wrap:wrap">${partsHtml}</div></div>` : ''}
      `;
      const foot = `<button type="button" class="btn primary" data-cb-close>ปิด</button>`;
      Sheet.open(body, foot);
      $('#sheetBody').onclick = e => {
        if (clip && e.target.closest('[data-cb-sheet-clip]')) { playClip(clip.src, clip.start, clip.end, clip.id, null); return; }
        const p = e.target.closest('[data-cbopen-part]'); if (p && typeof Dict !== 'undefined') { Dict.detail(p.dataset.cbopenPart); }
      };
      $('#sheetFoot').onclick = e => { if (e.target.closest('[data-cb-close]')) Sheet.close(); };
      return;
    }
    const cast = Object.values((book && book.cast) || {}).find(c => c.zh === zh || c.zh.includes(zh));
    if (cast) {
      sfx('tap');
      const avaInner = cast.img ? `<img src="${esc(cast.img)}" alt="${esc(cast.zh)}">` : esc(cast.ch);
      const body = `
        <div class="cb-exsheet-head">
          <div style="display:flex;align-items:center;gap:12px">
            <div class="cb-ava" style="background:${cast.bg};width:56px;height:56px;font-size:22px;border-color:${cast.bg}">${avaInner}</div>
            <div>
              <div class="cb-exsheet-zh hz" style="font-size:28px" lang="zh-Hans">${esc(cast.zh)}</div>
              <div class="cb-exsheet-py">${esc(cast.py)}</div>
            </div>
          </div>
        </div>
        <div class="cb-exsheet-grid">
          <div class="cb-exsheet-row"><b>ตัวละคร</b><div><b>${esc(cast.th)}</b> (${esc(cast.en)})<br><span class="muted">${esc(cast.role)}</span></div></div>
        </div>`;
      Sheet.open(body, `<button type="button" class="btn primary" data-cb-close>ปิด</button>`);
      $('#sheetFoot').onclick = e => { if (e.target.closest('[data-cb-close]')) Sheet.close(); };
      return;
    }
    toast(`ยังไม่มีรายการคำ "${zh}" ในพจนานุกรม 5 ภาษา`, { icon: 'info', ms: 1600 });
  }

  /* Collect all app WORDS objects for a lesson to send to Flashcards / Dictation / Games */
  function getLessonWords(lesson) {
    const out = [], seen = new Set();
    (lesson.sections || []).forEach(sec => {
      if (sec.type !== 'text' || !sec.newWords) return;
      sec.newWords.forEach(nw => {
        const id = nw.app || (getBaseDict().get(nw.zh) && getBaseDict().get(nw.zh).app);
        const w = getWord(id);
        if (w && !seen.has(id)) {
          seen.add(id);
          out.push(w);
        }
      });
    });
    return out;
  }

  /* ---------- Render: Overview Shelf & TOC ---------- */
  function renderOverview(cat, book) {
    const tabs = BOOKS_CATALOG.filter(b => !b.ext).map(b => `
      <button type="button" class="cb-lvtab${b.lv === cat.lv ? ' on' : ''}" style="--lc:${b.color}" data-cblv="${b.lv}">
        <b>${esc(b.title)}</b><small>${esc(b.sub)}</small>
      </button>`).join('');

    if (!book) {
      return `<div class="cb" style="--cb:${cat.color}">
        <nav class="cb-lvbar" aria-label="เลือกระดับหนังสือเรียน">${tabs}</nav>
        <div class="cb-ov-hero">
          <span class="cb-ov-badge">${esc(cat.title)} · หนังสือเรียน HSK 3.0</span>
          <h2><span class="hz" lang="zh-Hans">${esc(cat.zh)}</span></h2>
          <p>${esc(cat.en)} · สำนักพิมพ์ FLTRP (2026)</p>
          <div class="cb-ov-stats">
            <span class="cb-stat-pill">${ic('books')} <b>${cat.lessons}</b> บทเรียน</span>
            <span class="cb-stat-pill">${ic('ear')} เสียงแท้: <b>${esc(cat.audio)}</b></span>
            <span class="cb-stat-pill">${ic('pin')} สถานะ: รอยืนยันขยายต่อหลังดูต้นแบบ HSK 3</span>
          </div>
        </div>
        <div class="cb-card" style="text-align:center;padding:28px 18px">
          ${cat.src && !isLocalHost
            ? `<p style="margin:0 0 12px;font-size:15px">ยังไม่ได้นำเข้าแพ็กหนังสือเรียน <b>${esc(cat.zh)}</b> ลงในเครื่องนี้ — สามารถนำเข้าไฟล์ <code>.limupack</code> ได้ในหน้าตั้งค่าครับ</p>
               <button type="button" class="btn primary" data-cb-settings="1">${ic('gear')} ไปตั้งค่าเพื่อนำเข้าแพ็ก .limupack</button>`
            : `<p style="margin:0 0 12px;font-size:15px">ตอนนี้ทำ <b>ต้นแบบเต็มระบบ (เฟส 3)</b> ไว้ที่ <b>HSK 3 บทที่ 1</b> พร้อมเสียงจริงครบ 8 แทร็กครับ</p>
               <button type="button" class="btn primary" data-cbgo-l="3:1">${ic('play')} เปิดดูต้นแบบ HSK 3 บทที่ 1 เลย</button>`}
        </div>
      </div>`;
    }

    const readyCount = book.toc.filter(x => x.ready).length;
    const firstN = (book.toc.find(x => x.ready) || book.toc[0] || { n: 1 }).n;
    const st = cStore();
    const cards = book.toc.map(item => {
      const pKey = `${book.id}:L${item.n}`;
      const pr = st.prog[pKey];
      const doneU = pr ? Object.values(pr.u || {}).filter(Boolean).length : 0;
      const doneA = pr ? Object.values(pr.a || {}).filter(Boolean).length : 0;
      return `<button type="button" class="cb-toc-card ${item.ready ? 'ready' : 'soon'}" ${item.ready ? `data-cbgo-l="${cat.lv}:${item.n}"` : 'data-cbsoon="1"'}>
        <div class="cb-toc-top">
          <span class="cb-toc-no">${item.n}</span>
          <div class="cb-toc-titles">
            <span class="cb-toc-zh hz" lang="zh-Hans">${esc(item.zh)}</span>
            <span class="cb-toc-th">${esc(item.th)}</span>
            <span class="cb-toc-en">${esc(item.en)}</span>
          </div>
        </div>
        <div class="cb-toc-gps">${item.gp.map(g => `<span class="cb-toc-gp" lang="zh-Hans">${esc(g)}</span>`).join('')}</div>
        <div class="cb-toc-foot">
          <span>หน้า ${esc(item.page)}</span>
          ${item.ready
            ? `<span class="cb-ready-tag">${ic('play')} พร้อมเรียน · 8 เสียงจริง${(doneU || doneA) ? ` · ${ic('check')} ${doneU}/${doneA}` : ''}</span>`
            : `<span>ต้นแบบ — รอยืนยันแกะต่อ</span>`}
        </div>
      </button>`;
    }).join('');

    return `<div class="cb" style="${cbVars(book)}">
      <nav class="cb-lvbar" aria-label="เลือกระดับหนังสือเรียน">${tabs}</nav>
      <div class="cb-ov-hero">
        <div class="cb-ov-top">
          <div>
            <span class="cb-ov-badge">${esc(book.badge || 'HSK 3 · ต้นแบบเฟส 3')}</span>
            <h2><span class="hz" lang="zh-Hans">${esc(book.titleZh)}</span> · ${esc(book.titleEn)}</h2>
            <p>${esc(book.publisher)} — โครงสร้างตรงหนังสือจริง + เสียงแท้ + เชื่อมดิก 5 ภาษา & Grammar Book</p>
          </div>
          <button type="button" class="btn primary" data-cbgo-l="${cat.lv}:${firstN}">${ic('play')} เปิดบทที่ ${firstN} (พร้อมเสียงจริง)</button>
        </div>
        <div class="cb-ov-stats">
          <span class="cb-stat-pill">${ic('books')} ทั้งเล่ม <b>${book.totalLessons}</b> บท</span>
          <span class="cb-stat-pill">${ic('check')} ต้นแบบพร้อมเรียน <b>${readyCount}</b> บท</span>
          <span class="cb-stat-pill">${ic('ear')} เสียงแท้ FLTRP <b>${book.audioTracks}</b> แทร็ก</span>
          <span class="cb-stat-pill">${ic('link')} เชื่อมศัพท์ 5 ภาษา + Grammar Book</span>
        </div>
      </div>
      ${book.intro ? renderIntroCard(cat, book) : ''}
      <div class="cb-toc-head">
        <h3>${ic('book')} สารบัญ <span class="hz" lang="zh-Hans">目录</span> (${book.totalLessons} บท)</h3>
        <span class="muted" style="font-size:12.5px">แตะบทที่ ${firstN} เพื่อทดลองเรียนเต็มระบบ</span>
      </div>
      <div class="cb-toc-grid">${cards}</div>
      ${book.appendix ? renderAppxCard(cat, book) : ''}
    </div>`;
  }

  /* ---------- Render: Front matter 序 · 前言 · 使用说明 · 人物 · 教程特色 (books that carry book.intro) ---------- */
  function renderIntroCard(cat, book) {
    const it = book.intro;
    return `<button type="button" class="cb-appx-card cb-intro-card" data-cbgo-l="${cat.lv}:intro">
      ${it.coverImg ? `<img class="cb-intro-thumb" src="${esc(imgUrl(it.coverImg))}" alt="" loading="lazy">` : `<span class="cb-appx-ic hz" lang="zh-Hans">序</span>`}
      <span class="cb-appx-tt">
        <b><span class="hz" lang="zh-Hans">序 · 前言</span> คำนำและวิธีใช้หนังสือ</b>
        <small><span class="hz" lang="zh-Hans">使用说明 · 内容梗概 · 主要人物 · 教程特色</span> — เรื่องย่อของระดับ 4 และตัวละคร ${it.genggai.chars.length} คน</small>
      </span>
      <span class="cb-appx-pg">หน้า III–VIII</span>
    </button>`;
  }
  function renderIntro(cat, book) {
    const it = book.intro;
    const para = p => `<div class="cb-in-p"><p class="hz" lang="zh-Hans">${esc(p.zh)}</p><p class="cb-in-th">${esc(p.th)}</p>${p.en ? `<p class="cb-in-en">${esc(p.en)}</p>` : ''}</div>`;
    const head = (id, sec, sub) => `<h3 class="cb-in-h" id="${id}"><span class="hz" lang="zh-Hans">${esc(sec.title)}</span>${sec.titleEn ? `<small class="cb-in-hen">${esc(sec.titleEn)}</small>` : ''}<small>${esc(sec.titleTh)}${sub ? ` · ${sub}` : ''} · ${/^[0-9IVX]/.test(sec.page) ? 'หน้า ' : ''}${esc(sec.page)}</small></h3>`;
    const sign = sec => `<div class="cb-in-sign"><span class="hz" lang="zh-Hans">${sec.sign.map(esc).join('<br>')}</span><small>${esc(sec.signTh)}</small></div>`;
    const sm = it.shuoming, gg = it.genggai;
    const smHtml = sm.blocks.map(b => b.k === 'h'
      ? `<h4 class="cb-in-sub"><span class="hz" lang="zh-Hans">${esc(b.zh)}</span> <small>${esc(b.en)} · ${esc(b.th)}</small></h4>`
      : b.k === 't'
        ? `<div class="cb-in-term"><div class="cb-in-term-k"><b class="hz" lang="zh-Hans">${esc(b.term)}</b><small>${esc(b.termTh)}</small><small class="cb-in-en">${esc(b.termEn)}</small></div>${para(b)}</div>`
        : para(b)).join('');
    const chars = gg.chars.map(c => `<div class="cb-in-char">
        <img class="cb-in-face" src="${esc(imgUrl(c.img))}" alt="${esc(c.zh)}" loading="lazy">
        <div class="cb-in-cbody">
          <div class="cb-in-cname"><b class="hz" lang="zh-Hans">${esc(c.zh)}</b><span class="cb-in-cpy">${esc(c.py)}</span><span class="cb-in-cth">${esc(c.thName)}</span></div>
          <p class="hz" lang="zh-Hans">${esc(c.zhD)}</p>
          <p class="cb-in-th">${esc(c.th)}</p>
          <p class="cb-in-en">${esc(c.en)}</p>
        </div>
      </div>`).join('');
    return `<div class="cb cb-appx cb-intro" style="${cbVars(book)}">
      <div class="cb-ov-hero cb-in-hero">
        <div class="cb-in-covers">
          ${it.coverImg ? `<img src="${esc(imgUrl(it.coverImg))}" alt="ปกหน้า ${esc(book.titleZh)}">` : ''}
          ${it.backImg ? `<img src="${esc(imgUrl(it.backImg))}" alt="ปกหลัง ${esc(book.titleZh)}">` : ''}
        </div>
        <div class="cb-in-herotx">
          <span class="cb-ov-badge">${esc(book.badge || '')} · หน้าแรกของเล่ม</span>
          <h2><span class="hz" lang="zh-Hans">序 · 前言</span> · คำนำและวิธีใช้</h2>
          <p class="cb-in-note">${esc(it.note)} · คำแปลไทยเป็นของผู้ทำ</p>
          <nav class="cb-ax-jump">
            <a href="#in-tese" data-ax-go="in-tese"><span class="hz" lang="zh-Hans">教程特色</span></a>
            <a href="#in-xu" data-ax-go="in-xu"><span class="hz" lang="zh-Hans">序</span></a>
            <a href="#in-qy" data-ax-go="in-qy"><span class="hz" lang="zh-Hans">前言</span></a>
            <a href="#in-sm" data-ax-go="in-sm"><span class="hz" lang="zh-Hans">使用说明</span> วิธีใช้</a>
            <a href="#in-gg" data-ax-go="in-gg"><span class="hz" lang="zh-Hans">主要人物</span> ตัวละคร</a>
          </nav>
        </div>
      </div>

      <section class="cb-card">
        ${head('in-tese', it.tese)}
        <div class="cb-in-tese">${it.tese.items.map((t, i) => `<div class="cb-in-tese-i"><span class="cb-in-tese-n">${i + 1}</span><b class="hz" lang="zh-Hans">${esc(t.zh)}</b><small>${esc(t.th)}</small><small class="cb-in-en">${esc(t.en)}</small></div>`).join('')}</div>
      </section>

      <section class="cb-card">${head('in-xu', it.xu)}${it.xu.paras.map(para).join('')}${sign(it.xu)}</section>
      <section class="cb-card">${head('in-qy', it.qianyan)}${it.qianyan.paras.map(para).join('')}${sign(it.qianyan)}</section>
      <section class="cb-card">${head('in-sm', sm, 'ต้นฉบับมีภาษาอังกฤษด้วย')}${smHtml}</section>
      <section class="cb-card">
        ${head('in-gg', gg)}
        ${para(gg)}
        <h4 class="cb-in-sub"><span class="hz" lang="zh-Hans">主要人物</span> <small>Main Characters · ตัวละครหลัก</small></h4>
        <div class="cb-in-chars">${chars}</div>
      </section>

      <div class="cb-in-foot">
        <button type="button" class="btn primary" data-cbgo-l="${cat.lv}:${(book.toc.find(x => x.ready) || { n: 1 }).n}">${ic('play')} เริ่มบทแรกของเล่ม</button>
        ${book.appendix ? `<button type="button" class="btn" data-cbgo-l="${cat.lv}:appx">${ic('book')} ภาคผนวก <span class="hz" lang="zh-Hans">附录</span></button>` : ''}
      </div>
    </div>`;
  }

  /* ---------- Render: Appendix 附录 (词性对照表 · 词语表 · 专有名词), books that carry book.appendix ---------- */
  const toneless = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s·’']/g, '');
  const appxInitial = w => { if (/^[0-9A-Z]/.test(w.zh)) return '#'; const c = toneless(w.py).charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; };   // 3D打印机 / AI眼镜 sit before “A” as in the book
  let appxScope = 'b';   // 'b' = this volume only (as printed) · 'all' = whole level (this volume + book.appendix.volA)
  const appxKey = w => (/^[0-9A-Z]/.test(w.zh) ? '0' : '') + toneless(w.py).replace(/[^a-z0-9]/g, '');   // 3D… / AI… first, as in the book
  function appxList(ap, part) {
    const b = ap[part];
    if (appxScope !== 'all' || !ap.volA) return b;
    const a = ap.volA[part].map(w => ({ ...w, vol: ap.volA.vol }));
    const out = []; let i = 0, j = 0;   // merge the two printed lists, keeping each book's own order
    while (i < b.length || j < a.length) {
      if (j >= a.length || (i < b.length && appxKey(b[i]) <= appxKey(a[j]))) out.push(b[i++]); else out.push(a[j++]);
    }
    return out;
  }
  function renderAppxCard(cat, book) {
    const ap = book.appendix, nStar = ap.vocab.filter(w => w.star).length;
    return `<button type="button" class="cb-appx-card" data-cbgo-l="${cat.lv}:appx">
      <span class="cb-appx-ic hz" lang="zh-Hans">附</span>
      <span class="cb-appx-tt">
        <b><span class="hz" lang="zh-Hans">附录</span> ภาคผนวกท้ายเล่ม</b>
        <small><span class="hz" lang="zh-Hans">词性对照表 · 词语表 · 专有名词</span> — ค้นคำทั้งเล่ม ${ap.vocab.length} คำ${ap.volA ? ` (รวม 4上 ได้ ${ap.vocab.length + ap.volA.vocab.length} คำ)` : ''} · ชื่อเฉพาะ ${ap.pn.length} · คำ ★ นอกหลักสูตร ${nStar}</small>
      </span>
      <span class="cb-appx-pg">หน้า ${esc(ap.page)}</span>
    </button>`;
  }
  function renderAppendix(cat, book) {
    const ap = book.appendix;
    const posCount = {};
    ap.vocab.forEach(w => String(w.pos || '').split('/').filter(Boolean).forEach(p => { posCount[p] = (posCount[p] || 0) + 1; }));
    const row = (w, kind) => {
      const key = esc([w.zh, toneless(w.py), w.th, w.en].join(' ').toLowerCase());
      return `<li class="cb-ax-row${w.star ? ' star' : ''}${w.vol ? ' va' : ''}" data-ax-k="${key}" data-ax-l="${appxInitial(w)}"${w.star ? ' data-ax-s="1"' : ''}>
        <button type="button" class="cb-ax-w" data-cbw="${esc(w.zh)}" title="แตะเพื่อเปิดพจนานุกรม">
          <span class="cb-ax-zh hz" lang="zh-Hans">${w.star ? `<span class="cb-nw-star" title="本级超纲词 · คำนอกหลักสูตรระดับนี้">${ic('star')}</span>` : ''}${esc(w.zh)}</span>
          <span class="cb-ax-py">${esc(w.py)}</span>
          <span class="cb-ax-pc">${w.pos ? `<span class="cb-nw-pos">${esc(w.pos)}</span>` : ''}</span>
          <span class="cb-ax-th">${esc(w.th)}</span>
        </button>
        ${w.vol
          ? `<span class="cb-ax-ln cb-ax-lnA" title="อยู่ในเล่ม ${esc(w.vol)} (ยังไม่มีในแอป)">${esc(w.vol)} · บท ${w.ns.join(', ')}</span>`
          : `<button type="button" class="cb-ax-ln" data-cbgo-l="${cat.lv}:${w.n}" title="ไปบทที่ ${w.n}">บท ${w.n}</button>`}
      </li>`;
    };
    const grouped = (list, kind) => {
      let last = '', html = '';
      list.forEach(w => {
        const L = appxInitial(w);
        if (L !== last) { html += `<li class="cb-ax-letter" id="ax-${kind}-${L}" data-ax-l="${L}">${L}</li>`; last = L; }
        html += row(w, kind);
      });
      return html;
    };
    const vList = appxList(ap, 'vocab'), pList = appxList(ap, 'pn');
    const letters = [...new Set(vList.map(appxInitial))];
    const nStar = vList.filter(w => w.star).length;
    const scopeBar = ap.volA ? `<div class="cb-ax-scope" role="group" aria-label="ขอบเขตรายการคำ">
          <button type="button" data-ax-scope="b" aria-pressed="${appxScope !== 'all'}">เล่มนี้ <span class="hz" lang="zh-Hans">4下</span> · ${ap.vocab.length} คำ</button>
          <button type="button" data-ax-scope="all" aria-pressed="${appxScope === 'all'}">ทั้งระดับ 4 (<span class="hz" lang="zh-Hans">4上+4下</span>) · ${ap.vocab.length + ap.volA.vocab.length} คำ</button>
        </div>` : '';
    return `<div class="cb cb-appx" style="${cbVars(book)}">
      <div class="cb-ov-hero">
        <span class="cb-ov-badge">${esc(book.badge || '')} · 附录 · หน้า ${esc(ap.page)}</span>
        <h2><span class="hz" lang="zh-Hans">附录</span> · ภาคผนวกท้ายเล่ม</h2>
        <p>คัดตามหนังสือทุกแถว (คำ พินอิน เลขบท และเครื่องหมาย ★) · คำแปลไทยมาจากศัพท์ในบทเรียน · แตะคำเพื่อเปิดพจนานุกรม แตะ “บท” เพื่อไปบทนั้น</p>
        <nav class="cb-ax-jump">
          <a href="#ax-pos" data-ax-go="ax-pos"><span class="hz" lang="zh-Hans">词性对照表</span> ชนิดคำ</a>
          <a href="#ax-vocab" data-ax-go="ax-vocab"><span class="hz" lang="zh-Hans">词语表</span> ${ap.vocab.length} คำ</a>
          <a href="#ax-pn" data-ax-go="ax-pn"><span class="hz" lang="zh-Hans">专有名词</span> ${ap.pn.length} คำ</a>
        </nav>
      </div>

      <section class="cb-card" id="ax-pos">
        <h3 class="cb-subh"><span class="hz" lang="zh-Hans">词性对照表</span> <small>Abbreviations of Parts of Speech · ตัวย่อชนิดคำ (ตัวเลข = จำนวนคำในเล่มนี้)</small></h3>
        <div class="cb-ax-pos">
          ${ap.pos.map(p => `<div class="cb-ax-pos-i${posCount[p.ab] ? '' : ' zero'}">
            <span class="cb-nw-pos">${esc(p.ab)}</span>
            <span class="cb-ax-pos-t"><b class="hz" lang="zh-Hans">${esc(p.zh)}</b><small>${esc(p.th)} · ${esc(p.en)}</small></span>
            <span class="cb-ax-pos-n">${posCount[p.ab] || 0}</span>
          </div>`).join('')}
        </div>
      </section>

      <section class="cb-card" id="ax-vocab">
        <h3 class="cb-subh"><span class="hz" lang="zh-Hans">词语表</span> <small>Vocabulary · คำศัพท์ทั้งเล่ม เรียงตามพินอิน</small></h3>
        ${scopeBar}
        ${appxScope === 'all' && ap.volA ? `<p class="cb-ax-note">รวมรายการคำของเล่ม <span class="hz" lang="zh-Hans">4上</span> (บท 1–10, หนังสือหน้า ${esc(ap.volA.page)}) · คำแปลของคำจาก 4上 มาจากคลังศัพท์ HSK ในแอป ไม่ใช่จากหนังสือ</p>` : ''}
        <div class="cb-ax-tools">
          <label class="cb-ax-search">${ic('search')}<input type="search" data-ax-q placeholder="ค้นหา: 汉字 · pinyin ไม่ต้องใส่วรรณยุกต์ · ไทย · English" aria-label="ค้นหาคำในภาคผนวก"></label>
          <button type="button" class="cb-ax-starbtn" data-ax-star aria-pressed="false">${ic('star')} เฉพาะคำนอกหลักสูตร (${nStar})</button>
        </div>
        <nav class="cb-ax-letters" aria-label="กระโดดไปตามตัวอักษร">${letters.map(L => `<button type="button" data-ax-go="ax-vocab-${L}">${L}</button>`).join('')}</nav>
        <p class="cb-ax-note"><span class="cb-nw-star">${ic('star')}</span> <span class="hz" lang="zh-Hans">本级超纲词</span> — คำที่หนังสือติดดาว: อยู่นอกหลักสูตร HSK ระดับนี้ <span class="cb-ax-count" data-ax-count></span></p>
        <ul class="cb-ax-list">${grouped(vList, 'vocab')}</ul>
        <p class="cb-ax-empty" data-ax-empty hidden>ไม่พบคำที่ค้นหา</p>
      </section>

      <section class="cb-card" id="ax-pn">
        <h3 class="cb-subh"><span class="hz" lang="zh-Hans">专有名词</span> <small>Proper Nouns · ชื่อเฉพาะ</small></h3>
        <ul class="cb-ax-list">${grouped(pList, 'pn')}</ul>
      </section>
    </div>`;
  }
  function filterAppendix(root) {
    const q = toneless(($('[data-ax-q]', root) || {}).value || '');
    const qRaw = String(($('[data-ax-q]', root) || {}).value || '').trim().toLowerCase();
    const starOnly = root.querySelector('[data-ax-star]').getAttribute('aria-pressed') === 'true';
    const list = root.querySelector('#ax-vocab .cb-ax-list');
    let shown = 0; const seenL = new Set();
    list.querySelectorAll('.cb-ax-row').forEach(li => {
      const k = li.dataset.axK;
      const ok = (!starOnly || li.dataset.axS) && (!qRaw || k.includes(qRaw) || (q && k.includes(q)));
      li.hidden = !ok;
      if (ok) { shown++; seenL.add(li.dataset.axL); }
    });
    list.querySelectorAll('.cb-ax-letter').forEach(h => { h.hidden = !seenL.has(h.dataset.axL); });
    root.querySelector('[data-ax-empty]').hidden = shown > 0;
    root.querySelector('[data-ax-count]').textContent = (qRaw || starOnly) ? `· แสดง ${shown} คำ` : '';
  }

  /* ---------- Render: Full Interactive Textbook Lesson ---------- */
  /* book colours: --cb always; deep ink + hero gradient end only when the book sets them (HSK 3 keeps the CSS defaults) */
  const cbVars = book => `--cb:${book.accent}${book.accentDeep ? `;--cb-ink:${book.accentDeep}` : ''}${book.heroEnd ? `;--cb-hero2:${book.heroEnd}` : ''}`;
  function trLabel(mode) {
    return { both: 'แปล: ไทย+EN', th: 'แปล: ไทย', en: 'แปล: EN', off: 'แปล: ซ่อน' }[mode] || 'แปล: ไทย+EN';
  }
  function szLabel(sz) {
    return { sm: 'อักษร: เล็ก', md: 'อักษร: กลาง', lg: 'อักษร: ใหญ่' }[sz] || 'อักษร: กลาง';
  }

  /* pinyin over each character (book data: rb = one syllable per Han character, made by the builder from the same pinyin).
     Only text between tags is touched, so tappable words, new-word marks and attributes stay as they are. */
  const HAN = /[\u4e00-\u9fff]/g;
  function rubyize(html, rb) {
    if (!Array.isArray(rb) || !rb.length) return null;
    let k = 0;
    const out = html.split(/(<[^>]*>)/).map(part => part.startsWith('<') ? part
      : part.replace(HAN, c => k < rb.length ? `<ruby>${c}<rt>${esc(rb[k++])}</rt></ruby>` : (k++, c))).join('');
    return k === rb.length ? out : null;   // the characters did not match: fall back to the pinyin line
  }
  /** a line of Chinese: pinyin over the characters when the data has it, else the pinyin line above */
  function zhLine(matcher, zh, rb, py, zhCls, pyCls) {
    const r = rubyize(matcher.tokenize(zh), rb);
    return r ? `<div class="${zhCls} cb-rb hz" lang="zh-Hans">${r}</div>`
      : `<div class="${pyCls}">${esc(py)}</div><div class="${zhCls} hz" lang="zh-Hans">${matcher.tokenize(zh)}</div>`;
  }

  function renderLesson(cat, book, lesson) {
    const st = cStore();
    const lWords = getLessonWords(lesson);
    const rootCls = `cb fs-${st.sz || 'md'}${st.py ? '' : ' no-py'}${st.listen ? ' listen-only' : ''}${st.hlNw ? ' hl-nw' : ''}`;

    return `<div class="${rootCls}" id="cbLesson" data-tr="${esc(st.tr)}" style="${cbVars(book)}">
      <!-- Sticky Reader Control Bar -->
      <div class="cb-bar" role="toolbar" aria-label="เครื่องมือการอ่านบทเรียน">
        <button type="button" class="cb-bar-back" data-cb-toc="${cat.lv}">${ic('chev-l')} สารบัญ</button>
        <button type="button" class="cb-ctrl${st.py ? ' on' : ''}" data-cb-toggle="py">${ic(st.py ? 'eye' : 'eye-off')} พินอิน</button>
        <button type="button" class="cb-ctrl${st.tr !== 'off' ? ' on' : ''}" data-cb-toggle="tr">${esc(trLabel(st.tr))}</button>
        <button type="button" class="cb-ctrl${st.listen ? ' on' : ''}" data-cb-toggle="listen">${ic('ear')} ฝึกฟังเปล่า</button>
        <button type="button" class="cb-ctrl${st.hlNw ? ' on' : ''}" data-cb-toggle="hlNw">${ic('sparkle')} ไฮไลต์คำใหม่</button>
        <button type="button" class="cb-ctrl" data-cb-toggle="sz">${esc(szLabel(st.sz))}</button>
        <button type="button" class="cb-ctrl cb-ctrl-cta" data-cb-practice="flash">${ic('play')} ฝึกศัพท์บทนี้ (${lWords.length} คำ)</button>
      </div>

      ${renderLessonBody(cat, book, lesson)}
    </div>`;
  }

  /* a lesson's pages, from the 目标 banner to 学习小结. pg: mark where each printed page starts (the one-page book's page column) */
  function renderLessonBody(cat, book, lesson, pg) {
    const st = cStore();
    const matcher = buildLessonMatcher(book, lesson);
    const pr = cStore().prog[`${book.id}:L${lesson.n}`] || { obj: {}, u: {}, a: {}, note: '', t: 0 };   // read only: drawing a lesson saves nothing
    const lWords = getLessonWords(lesson);
    const at = (html, page) => pg && page ? html.replace(/^\s*<(\w+)/, m => `${m} data-pg="${esc(page)}"`) : html;
    const [p0, p1] = String(lesson.pageRange || '').split(/[–-]/);
    const sectionsHtml = lesson.sections.map((sec, si) => {
      if (sec.type === 'text') return at(renderTextSection(sec, si, book, matcher), sec.page);
      if (sec.type === 'grammar') return at(renderGrammarSection(sec, si, book, matcher), sec.page);
      return '';
    }).join('');
    return `      <!-- Textbook p.001 Hero + Objectives -->
      <header class="cb-hero"${pg && p0 ? ` data-pg="${esc(p0)}"` : ''}>
        <div class="cb-hero-banner">
          <div class="cb-hero-numbox">
            <small>Lesson</small>
            <b>${lesson.n}</b>
          </div>
          <div class="cb-hero-titles">
            <div class="cb-hero-py">${esc(lesson.titlePy)}</div>
            <h2 class="cb-hero-zh hz" lang="zh-Hans">${matcher.tokenize(lesson.titleZh)}</h2>
            <div class="cb-hero-sub">
              <span class="cb-tr-th">${esc(lesson.titleTh)}</span>
              <span class="cb-tr-en cb-en">${esc(lesson.titleEn)}</span>
            </div>
          </div>
          <span class="cb-hero-page">p.${esc(lesson.pageRange)}</span>
        </div>
        <div class="cb-obj">
          <h3 class="cb-obj-h">${ic('target')} <span class="hz" lang="zh-Hans">目标</span> <span class="cb-tr-en">Objectives</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">เป้าหมายของบทนี้</span></h3>
          <ul class="cb-obj-list">
            ${lesson.objectives.map(o => `<li class="cb-obj-item">
              <input type="checkbox" data-cb-obj="${esc(o.id)}" ${pr.obj && pr.obj[o.id] ? 'checked' : ''} aria-label="${esc(o.zh)}">
              <div>
                <span class="cb-obj-zh hz" lang="zh-Hans">${esc(o.zh)}</span>
                <span class="cb-obj-th cb-tr-th">${esc(o.th)}</span>
                <span class="cb-obj-en cb-tr-en">${esc(o.en)}</span>
              </div>
            </li>`).join('')}
          </ul>
        </div>
      </header>

      <!-- 热身 Warm-Up -->
      ${renderWarmUp(lesson.warmup, matcher, st.py)}

      <!-- 课文 1–4 + 小语讲堂 1–3 (Exact page-by-page textbook flow!) -->
      ${sectionsHtml}

      <!-- 综合练习 Comprehensive Exercises -->
      ${at(renderExercises(lesson.exercises, matcher, pr), lesson.exercises.page)}

      <!-- 课堂活动 Classroom Activity -->
      ${at(renderActivity(lesson.activity, matcher, pr), lesson.activity.page)}

      <!-- 学习小结 Self-Check (理解 / 会用) + Practice Dock -->
      ${at(renderSelfCheck(lesson, pr, lWords), p1 || p0)}`;
  }

  function renderWarmUp(wu, matcher, pyOn) {
    if (!wu) return '';
    const m = wu.match;
    const optsHtml = `<option value="">-- เลือกคำ (A–F) --</option>` + m.words.map(w => `<option value="${w.k}" data-py-lbl="${esc(`${w.k}. ${w.zh} (${w.py})`)}" data-nopy-lbl="${esc(`${w.k}. ${w.zh}`)}">${pyOn ? `${w.k}. ${w.zh} (${w.py})` : `${w.k}. ${w.zh}`}</option>`).join('');
    return `<section class="cb-sec" id="cb-warmup">
      <div class="cb-ribbon">
        <span class="cb-rib-zh hz" lang="zh-Hans">热身</span>
        <span class="cb-rib-en"><span class="cb-tr-en">Warm-Up</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">อุ่นเครื่อง</span></span>
        <span class="cb-rib-pg">p.${esc(wu.page)}</span>
      </div>
      <div class="cb-card">
        <h4 class="cb-subh"><span class="cb-sq">1</span> <span class="hz" lang="zh-Hans">${esc(m.promptZh)}</span> <small class="cb-tr-th">${esc(m.promptTh)}</small></h4>
        <div class="cb-wu-bank">
          ${m.words.map(w => `<button type="button" class="cb-wu-chip" data-cbw="${esc(w.zh)}" ${w.app ? `data-cbapp="${esc(w.app)}"` : ''}>
            <b>${w.k}</b><span class="hz" lang="zh-Hans">${esc(w.zh)}</span><span class="pyx">${esc(w.py)}</span>
          </button>`).join('')}
        </div>
        <div class="cb-wu-grid" data-cb-wugroup>
          ${m.cards.map(c => `<div class="cb-wu-pic" data-wu-ans="${c.ans}">
            ${c.img ? `<div class="cb-wu-thumb"><img src="${esc(imgUrl(c.img))}" alt="${esc(c.labelTh)}" loading="lazy"></div>` : ''}
            <div class="cb-wu-desc"><span class="cb-tr-th">${esc(c.labelTh)}</span><small class="cb-tr-en">${esc(c.labelEn)}</small></div>
            <select class="cb-wu-sel" aria-label="เลือกคำให้ตรงกับภาพที่ ${c.id}">${optsHtml}</select>
          </div>`).join('')}
        </div>
        <div class="cb-actions-row">
          <button type="button" class="btn primary" data-cb-wucheck>${ic('check')} ตรวจคำตอบ Warm-Up</button>
          <button type="button" class="btn" data-cb-wureset>เริ่มใหม่</button>
          <span class="cb-score-badge" data-cb-wuscore></span>
        </div>
      </div>

      <div class="cb-card">
        <h4 class="cb-subh"><span class="cb-sq">2</span> <span class="hz" lang="zh-Hans">${esc(wu.discuss.promptZh)}</span> <small class="cb-tr-th">${esc(wu.discuss.promptTh)}</small></h4>
        <div class="cb-disc-list">
          ${wu.discuss.items.map((it, idx) => `<div class="cb-disc-item">
            <span class="cb-disc-zh hz" lang="zh-Hans">(${idx + 1}) ${matcher.tokenize(it.zh)}</span>
            <div class="cb-bub-py" style="margin-top:2px">${esc(it.py)}</div>
            <span class="cb-disc-th cb-tr-th">${esc(it.th)}</span>
            <span class="cb-disc-en cb-tr-en">${esc(it.en)}</span>
            ${it.sampleZh ? `<button type="button" class="cb-reveal-btn" data-cb-reveal="wu-d-${idx}">${ic('bulb')} ดูแนวทางการตอบ</button>
            <div class="cb-sample-box" id="wu-d-${idx}" hidden>
              ${it.samplePy ? `<div class="cb-bub-py">${esc(it.samplePy)}</div>` : ''}
              <div class="hz" lang="zh-Hans">${matcher.tokenize(it.sampleZh)}</div>
              <div class="muted cb-tr-th" style="font-size:12.5px;margin-top:3px">${esc(it.sampleTh)}</div>
            </div>` : ''}
          </div>`).join('')}
        </div>
      </div>
    </section>`;
  }

  function renderNewWordsBox(sec, wide) {
    return `<aside class="cb-nw-card${wide ? ' wide' : ''}">
      <div class="cb-nw-head">
        <div class="cb-nw-title"><span class="hz" lang="zh-Hans">生词</span> <small><span class="cb-tr-en">New Words</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">กดลำโพงฟังเสียงจริงทีละคำ</span></small></div>
        ${renderAudioBar(sec.vocabAudio, sec.vocabAudioLabel, true)}
      </div>
      <ul class="cb-nw-list">
        ${sec.newWords.map(nw => {
          const hasTs = Array.isArray(nw.ts) && nw.ts.length === 2 && sec.vocabAudio;
          const playBtn = hasTs
            ? `<button type="button" class="cb-nw-play" data-cb-clip="1" data-cb-clip-src="${esc(sec.vocabAudio)}" data-cb-start="${nw.ts[0]}" data-cb-end="${nw.ts[1]}" data-cb-clip-id="nw_${nw.num}" title="ฟังเสียงจริงคำว่า ${esc(nw.zh)}" aria-label="ฟังเสียงจริงคำว่า ${esc(nw.zh)}">${ic('vol')}</button>`
            : '<span></span>';
          return `<li class="cb-nw-row" data-cbw="${esc(nw.zh)}" ${nw.app ? `data-cbapp="${esc(nw.app)}"` : ''} role="button" tabindex="0" title="แตะเพื่อเปิดพจนานุกรม 5 ภาษา">
            <span class="cb-nw-no">${nw.num}</span>
            <span class="cb-nw-zh hz" lang="zh-Hans">${nw.star ? `<span class="cb-nw-star" title="คำเสริมนอกหลักสูตร">${ic('star')}</span>` : ''}${esc(nw.zh)}</span>
            <span class="cb-nw-pp"><span class="cb-nw-py">${esc(nw.py)}</span>${nw.pos ? `<span class="cb-nw-pos">${esc(nw.pos)}</span>` : ''}</span>
            <span class="cb-nw-gl"><span class="cb-tr-th">${esc(nw.th)}</span><small class="cb-tr-en">${esc(nw.en)}</small></span>
            ${playBtn}
          </li>`;
        }).join('')}
      </ul>
      ${(sec.properNouns || []).length ? `<div class="cb-pn-head"><span class="hz" lang="zh-Hans">专有名词</span> <small><span class="cb-tr-en">Proper Nouns</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">ชื่อเฉพาะ</span></small></div>
      <ul class="cb-nw-list cb-pn-list">
        ${sec.properNouns.map(nw => {
          const hasTs = Array.isArray(nw.ts) && nw.ts.length === 2 && sec.vocabAudio;
          return `<li class="cb-nw-row" data-cbw="${esc(nw.zh)}" role="button" tabindex="0">
            <span class="cb-nw-no">${nw.num}</span>
            <span class="cb-nw-zh hz" lang="zh-Hans">${esc(nw.zh)}</span>
            <span class="cb-nw-pp"><span class="cb-nw-py">${esc(nw.py)}</span></span>
            <span class="cb-nw-gl"><span class="cb-tr-th">${esc(nw.th)}</span><small class="cb-tr-en">${esc(nw.en)}</small></span>
            ${hasTs ? `<button type="button" class="cb-nw-play" data-cb-clip="1" data-cb-clip-src="${esc(sec.vocabAudio)}" data-cb-start="${nw.ts[0]}" data-cb-end="${nw.ts[1]}" data-cb-clip-id="pn_${nw.num}" aria-label="ฟังเสียงจริงคำว่า ${esc(nw.zh)}">${ic('vol')}</button>` : '<span></span>'}
          </li>`;
        }).join('')}
      </ul>` : ''}
    </aside>`;
  }

  function renderTextSection(sec, si, book, matcher) {
    const isDiary = sec.kind === 'narrative';
    const mcqHtml = (sec.mcq || []).map((q, qi) => {
      const letters = ['A', 'B', 'C', 'D'];
      return `<div class="cb-mcq-q" data-mcq-ans="${q.ans}">
        <div class="cb-mcq-qt">${q.qPy ? `<span class="cb-bub-py">${esc(q.qPy)}</span>` : ''}<span class="hz" lang="zh-Hans">(${qi + 1}) ${esc(q.qZh)}</span><small class="cb-tr-th">${esc(q.qTh)}</small></div>
        <div class="cb-mcq-opts">
          ${q.opts.map((opt, oi) => `<button type="button" class="cb-mcq-opt" data-cb-mcq="${oi}"><b>${letters[oi]}</b> <span class="hz" lang="zh-Hans">${esc(opt)}</span></button>`).join('')}
        </div>
        <div class="cb-mcq-why" hidden>${ic('check')} ${esc(q.whyTh)}</div>
      </div>`;
    }).join('');

    const sceneFig = sec.sceneImg ? `<figure class="cb-scene-fig${isDiary ? ' tall' : ''}">
      <img src="${esc(imgUrl(sec.sceneImg))}" alt="${esc(sec.settingTh || sec.settingZh)}" loading="lazy">
      <figcaption class="cb-tr-th">${esc(sec.settingTh)}</figcaption>
    </figure>` : '';

    let bodyHtml = '';
    if (isDiary) {
      const xyAvaD = book.xiaoyuImg ? `<img class="cb-xiaoyu-ava" src="${esc(imgUrl(book.xiaoyuImg))}" alt="AI小语">` : ic('bulb');
      const sentencesHtml = sec.lines.map((ln, li) => {
        const hasTs = Array.isArray(ln.ts) && ln.ts.length === 2 && sec.audio;
        const tipHtml = ln.tip ? `<div class="cb-tip-wrap">
          <button type="button" class="cb-tip-btn" data-cb-reveal="tip-${si}-${li}">${xyAvaD} 小语助力 · ${esc(ln.tip.zh)}</button>
          <div class="cb-tip-box" id="tip-${si}-${li}" hidden>${esc(ln.tip.th)}</div>
        </div>` : '';
        return `<div class="cb-diary-s" data-cb-peek>
          <span class="cb-peek-hint">${ic('ear')} แตะเพื่อเปิดดูประโยคที่ ${li + 1}</span>
          <div class="cb-bub-top">
            <div class="cb-bub-body">
              ${zhLine(matcher, ln.zh, ln.rb, ln.py, 'cb-bub-zh', 'cb-bub-py')}
              <div class="cb-bub-tr">
                <span class="cb-tr-th">${esc(ln.th)}</span>
                <span class="cb-tr-en">${esc(ln.en)}</span>
              </div>
              ${tipHtml}
            </div>
            ${hasTs ? `<button type="button" class="cb-say-line" data-cb-clip="1" data-cb-clip-src="${esc(sec.audio)}" data-cb-start="${ln.ts[0]}" data-cb-end="${ln.ts[1]}" data-cb-clip-id="t${sec.num}_l${li}" title="ฟังเสียงจริงประโยคนี้" aria-label="ฟังเสียงจริงประโยคที่ ${li + 1}">${ic('vol')}</button>` : ''}
          </div>
        </div>`;
      }).join('');
      bodyHtml = `<div class="cb-stage">
        <div class="cb-diary">${sentencesHtml}</div>
        <div class="cb-side-col">
          ${sceneFig}
          ${renderNewWordsBox(sec, false)}
        </div>
      </div>`;
    } else {
      const turnsHtml = sec.lines.map((ln, li) => {
        const sp = (book.cast && book.cast[ln.sp]) || { zh: ln.sp || '', bg: '#666', ch: '?' };
        const avaInner = sp.img ? `<img src="${esc(imgUrl(sp.img))}" alt="${esc(sp.zh)}" loading="lazy">` : esc(sp.ch);
        const xyAva = book.xiaoyuImg ? `<img class="cb-xiaoyu-ava" src="${esc(imgUrl(book.xiaoyuImg))}" alt="AI小语">` : ic('bulb');
        const tipHtml = ln.tip ? `<div class="cb-tip-wrap">
          <button type="button" class="cb-tip-btn" data-cb-reveal="tip-${si}-${li}">${xyAva} 小语助力 · ${esc(ln.tip.zh)}</button>
          <div class="cb-tip-box" id="tip-${si}-${li}" hidden>${esc(ln.tip.th)}</div>
        </div>` : '';
        const hasTs = Array.isArray(ln.ts) && ln.ts.length === 2 && sec.audio;
        return `<div class="cb-turn">
          <div class="cb-ava-col">
            <div class="cb-ava" style="${sp.img ? '' : `background:${sp.bg}`}" data-cbw="${esc(sp.zh)}" role="button" tabindex="0" title="${esc(sp.th)} (${esc(sp.role)})">${avaInner}</div>
            <span class="cb-ava-name hz" lang="zh-Hans">${esc(sp.zh)}</span>
          </div>
          <div class="cb-bub" data-cb-peek>
            <span class="cb-peek-hint">${ic('ear')} โหมดฝึกฟัง — แตะเพื่อเปิดดูบรรทัดนี้</span>
            <div class="cb-bub-top">
              <div class="cb-bub-body">
                ${zhLine(matcher, ln.zh, ln.rb, ln.py, 'cb-bub-zh', 'cb-bub-py')}
                <div class="cb-bub-tr">
                  <span class="cb-tr-th">${esc(ln.th)}</span>
                  <span class="cb-tr-en">${esc(ln.en)}</span>
                </div>
                ${tipHtml}
              </div>
              ${hasTs ? `<button type="button" class="cb-say-line" data-cb-clip="1" data-cb-clip-src="${esc(sec.audio)}" data-cb-start="${ln.ts[0]}" data-cb-end="${ln.ts[1]}" data-cb-clip-id="t${sec.num}_l${li}" title="ฟังเสียงจริงบรรทัดนี้" aria-label="ฟังเสียงจริงบรรทัดที่ ${li + 1}">${ic('vol')}</button>` : ''}
            </div>
          </div>
        </div>`;
      }).join('');
      bodyHtml = `<div class="cb-stage">
        <div class="cb-bubbles">${turnsHtml}</div>
        <div class="cb-side-col">
          ${sceneFig}
          ${renderNewWordsBox(sec, false)}
        </div>
      </div>`;
    }

    const qaHtml = (sec.qa || []).length ? `<div class="cb-qa">
      <h4 class="cb-subh" style="margin-bottom:4px"><span class="cb-sq">■</span> <span class="hz" lang="zh-Hans">${esc(sec.qaPromptZh || (isDiary ? '朗读课文，读后回答问题。' : '分角色朗读对话，读后回答问题。'))}</span> <small class="cb-tr-th">${esc(sec.qaPromptTh || 'อ่านจบแล้วลองตอบคำถาม')}</small></h4>
      <div class="cb-qa-list">
        ${sec.qa.map((q, qi) => `<div class="cb-qa-item">
          <div class="cb-qa-q">${q.qPy ? `<span class="cb-bub-py">${esc(q.qPy)}</span>` : ''}<span class="hz" lang="zh-Hans">(${qi + 1}) ${matcher.tokenize(q.qZh)}</span><small class="cb-tr-th">${esc(q.qTh)}</small></div>
          <button type="button" class="cb-reveal-btn" data-cb-reveal="qa-${si}-${qi}">ดูแนวคำตอบ</button>
          <div class="cb-sample-box" id="qa-${si}-${qi}" hidden>
            <div class="hz" lang="zh-Hans">${matcher.tokenize(q.aZh)}</div>
            <div class="muted cb-tr-th" style="font-size:12.5px;margin-top:2px">${esc(q.aTh)}</div>
          </div>
        </div>`).join('')}
      </div>
    </div>` : '';

    /* 复述: retell from the book's prompts (……), the full passage behind a reveal */
    const retellHtml = sec.retell ? `<div class="cb-qa cb-retell">
      <h4 class="cb-subh" style="margin-bottom:6px"><span class="cb-sq">■</span> <span class="hz" lang="zh-Hans">${esc(sec.retell.promptZh || '根据给出的提示复述课文。')}</span> <small class="cb-tr-th">${esc(sec.retell.promptTh || 'เล่าเรื่องซ้ำตามโครงที่ให้ (เติมส่วน …… ด้วยคำพูดของตัวเอง)')}</small></h4>
      ${sec.retell.paras.map(pg => `<p class="cb-retell-p hz" lang="zh-Hans">${matcher.tokenize(pg).replace(/……/g, '<span class="cb-retell-gap">……</span>')}</p>`).join('')}
      <button type="button" class="cb-reveal-btn" data-cb-reveal="rt-${si}">${ic('bulb')} ดูตัวอย่างการเล่าเรื่อง</button>
      <div class="cb-sample-box" id="rt-${si}" hidden>
        ${sec.retell.sample.map(pg => `<p class="hz" lang="zh-Hans" style="margin:0 0 6px">${matcher.tokenize(pg)}</p>`).join('')}
      </div>
    </div>` : '';

    const settingHtml = sec.settingZh ? `<div class="cb-setting">
        <span class="cb-pin">${ic('pin')}</span>
        <div>
          ${rubyize(matcher.tokenize(sec.settingZh), sec.settingRb)
            ? `<span class="cb-setting-zh cb-rb hz" lang="zh-Hans">${rubyize(matcher.tokenize(sec.settingZh), sec.settingRb)}</span>`
            : `<span class="cb-setting-zh hz" lang="zh-Hans">${matcher.tokenize(sec.settingZh)}</span>
          <span class="cb-setting-py cb-bub-py">${esc(sec.settingPy)}</span>`}
          <span class="cb-setting-tr"><span class="cb-tr-th">${esc(sec.settingTh)}</span><span class="cb-tr-sep"> · </span><span class="cb-tr-en">${esc(sec.settingEn)}</span></span>
        </div>
      </div>` : '';
    const headHtml = sec.headZh ? `<div class="cb-setting cb-headline">
        <span class="cb-pin">${ic('book')}</span>
        <div>
          <span class="cb-bub-py">${esc(sec.headPy || '')}</span>
          <span class="cb-headline-zh hz" lang="zh-Hans">${matcher.tokenize(sec.headZh)}</span>
          <span class="cb-setting-tr"><span class="cb-tr-th">${esc(sec.headTh || '')}</span><span class="cb-tr-sep"> · </span><span class="cb-tr-en">${esc(sec.headEn || '')}</span></span>
        </div>
        ${Array.isArray(sec.headTs) && sec.audio ? `<button type="button" class="cb-say-line" data-cb-clip="1" data-cb-clip-src="${esc(sec.audio)}" data-cb-start="${sec.headTs[0]}" data-cb-end="${sec.headTs[1]}" data-cb-clip-id="t${sec.num}_head" aria-label="ฟังเสียงจริงชื่อเรื่อง">${ic('vol')}</button>` : ''}
      </div>` : '';

    return `<section class="cb-sec" id="cb-text-${sec.num}">
      <div class="cb-ribbon">
        <span class="cb-rib-zh hz" lang="zh-Hans">课文 ${sec.num}</span>
        <span class="cb-rib-en"><span class="cb-tr-en">Text ${sec.num}</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">${isDiary ? 'บทความ/ไดอารี' : 'บทสนทนา'}</span></span>
        <span class="cb-rib-pg">p.${esc(sec.page)}</span>
      </div>
      ${settingHtml}${headHtml}

      <!-- Listening Comprehension + Real FLTRP Audio Player -->
      <div class="cb-mcq-box">
        <h4 class="cb-subh" style="margin-bottom:4px"><span class="cb-sq">■</span> <span class="hz" lang="zh-Hans">${esc(sec.mcqPromptZh || (isDiary ? '听两遍课文，选择正确答案。' : '听两遍对话，选择正确答案。'))}</span> <small class="cb-tr-th">${esc(sec.mcqPromptTh || 'ฟังเสียงจริงแล้วเลือกคำตอบ')}</small></h4>
        ${renderAudioBar(sec.audio, sec.audioLabel, false)}
        ${mcqHtml}
      </div>

      <!-- 2-Column Textbook Dialogue + Peach New Words -->
      ${bodyHtml}
      ${qaHtml}
      ${retellHtml}
    </section>`;
  }

  function renderGrammarSection(sec, si, book, matcher) {
    const bridges = (sec.gids || []).map(gid => `<a class="cb-bridge-btn" href="#/book/grammar/${esc(gid)}">
      ${ic('book')} เจาะลึกใน Grammar Book · <span>${esc(gid)}</span> ${ic('arrow-r')}
    </a>`).join('');

    const drillsHtml = sec.drills ? `<div class="cb-drills">
      <h4 class="cb-subh"><span class="cb-sq">■</span> <span class="hz" lang="zh-Hans">${esc(sec.drills.titleZh)}</span> <small class="cb-tr-th">${esc(sec.drills.titleTh)}</small></h4>
      ${sec.drills.items.map((it, di) => `<div class="cb-drill-item">
        ${it.lines ? it.lines.map((ln, li) => `<div>${li === 0 ? `(${di + 1}) ` : ''}${ln.sp ? `${esc(ln.sp)}: ` : ''}${ln.zh.split('{_}').map(t => `<span class="hz" lang="zh-Hans">${esc(t)}</span>`).join('<input type="text" class="cb-blank-in" placeholder="พิมพ์ลองแต่งดู…">')}${li === it.lines.length - 1 && it.hint ? `<span class="cb-hint-tag hz" lang="zh-Hans">${esc(it.hint)}</span>` : ''}</div>`).join('')
        : it.ctxA && !it.inlineA ? `<div class="hz" lang="zh-Hans">(${di + 1}) A: ${esc(it.ctxA)}</div><div>B: <span class="hz" lang="zh-Hans">${esc(it.pre)}</span><input type="text" class="cb-blank-in" placeholder="พิมพ์ลองแต่งดู…"><span class="hz" lang="zh-Hans">${esc(it.post)}</span>${it.hint ? `<span class="cb-hint-tag">(${esc(it.hint)})</span>` : ''}</div>`
          : it.inlineA ? `<div>(${di + 1}) A: <span class="hz" lang="zh-Hans">${esc(it.ctxA)}</span><input type="text" class="cb-blank-in" placeholder="พิมพ์ลองแต่งดู…"><span class="hz" lang="zh-Hans">${esc(it.post)}</span>${it.hint ? `<span class="cb-hint-tag">(${esc(it.hint)})</span>` : ''}</div>${it.ctxB ? `<div class="hz" lang="zh-Hans">B: ${esc(it.ctxB)}</div>` : ''}`
          : `<div>(${di + 1}) <span class="hz" lang="zh-Hans">${esc(it.pre)}</span><input type="text" class="cb-blank-in" placeholder="พิมพ์ลองแต่งดู…"><span class="hz" lang="zh-Hans">${esc(it.post)}</span>${it.hint ? `<span class="cb-hint-tag">(${esc(it.hint)})</span>` : ''}</div>`}
        <button type="button" class="cb-reveal-btn" data-cb-reveal="gd-${si}-${di}">ดูแนวคำตอบ</button>
        <div class="cb-sample-box" id="gd-${si}-${di}" hidden>
          <div><b>ตัวอย่างคำตอบ:</b> <span class="hz" lang="zh-Hans">${esc(it.sample)}</span></div>
          <div class="muted cb-tr-th" style="font-size:12.5px;margin-top:2px">${esc(it.fullTh)}</div>
        </div>
      </div>`).join('')}
    </div>` : '';

    const xyBadge = book && book.xiaoyuImg ? `<img class="cb-xiaoyu-ava" src="${esc(imgUrl(book.xiaoyuImg))}" alt="AI小语">` : ic('grad');
    return `<section class="cb-sec" id="cb-gram-${sec.num}">
      <div class="cb-ribbon">
        <span class="cb-rib-zh hz" lang="zh-Hans">${xyBadge} 小语讲堂</span>
        <span class="cb-rib-en"><span class="cb-tr-en">Xiaoyu's Classroom</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">จุดไวยากรณ์ที่ ${sec.num}</span></span>
        <span class="cb-rib-pg">p.${esc(sec.page)}</span>
      </div>
      <div class="cb-gram-card">
        <div class="cb-gram-head">
          <span class="cb-gram-num">${sec.num}</span>
          <h3 class="cb-gram-title"><span class="hz" lang="zh-Hans">${esc(sec.titleZh)}</span><small class="cb-bub-tr"><span class="cb-tr-th">${esc(sec.titleTh)}</span><span class="cb-tr-sep"> · </span><span class="cb-tr-en">${esc(sec.titleEn)}</span></small></h3>
        </div>
        ${bridges ? `<div class="cb-gram-bridges">${bridges}</div>` : ''}
        <div class="cb-gram-exp">
          <p class="cb-exp-th cb-tr-th">${esc(sec.expTh).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>
          <p class="hz" lang="zh-Hans">${esc(sec.expZh)}</p>
          <p class="cb-exp-en cb-tr-en">${esc(sec.expEn)}</p>
        </div>
        <ul class="cb-ex-list">
          ${sec.examples.map((ex, ei) => `<li class="cb-ex-item">
            <span class="cb-ex-no">(${ei + 1})</span>
            <div style="flex:1;min-width:0">
              <div class="cb-ex-py">${esc(ex.py)}</div>
              <div class="cb-ex-zh hz" lang="zh-Hans">${matcher.tokenize(ex.zh)}</div>
              <div class="cb-bub-tr" style="border-top:none;padding-top:2px;margin-top:2px">
                <span class="cb-tr-th">${esc(ex.th)}</span>
                <span class="cb-tr-en">${esc(ex.en)}</span>
              </div>
            </div>
          </li>`).join('')}
        </ul>
        ${drillsHtml}
      </div>
    </section>`;
  }

  /* saved free-text answers (pr.st, merged by cloud.js: newer side wins) */
  const stVal = (pr, k) => (pr && pr.st && typeof pr.st[k] === 'string') ? pr.st[k] : '';
  const hanCount = t => (String(t || '').match(/[\u4e00-\u9fff]/g) || []).length;

  function renderExercises(ex, matcher, pr) {
    if (!ex) return '';
    const groupsHtml = (ex.clozeGroups || []).map(grp => {
      const opts = `<option value="">___</option>` + grp.bank.map(b => `<option value="${b.k}">${b.k} ${b.w}</option>`).join('');
      return `<div class="cb-card" data-cb-clozegroup="${grp.id}">
        <h4 class="cb-subh"><span class="cb-sq">${esc(grp.no || '■')}</span> <span class="hz" lang="zh-Hans">${esc(grp.promptZh || '选词填空')}</span> <small class="cb-tr-th">เลือกคำเติมช่องว่าง · ${esc(grp.titleTh)}</small></h4>
        <div class="cb-bank-bar">
          ${grp.bank.map(b => `<span class="cb-bank-word"><b>${b.k}</b><span class="hz" lang="zh-Hans">${esc(b.w)}</span></span>`).join('')}
        </div>
        ${grp.items.map(it => `<div class="cb-cloze-item" data-cl-ans="${it.ans}">
          ${it.ctxA ? `<div class="hz" lang="zh-Hans">(${it.n}) A: ${esc(it.ctxA)}</div><div>B: <span class="hz" lang="zh-Hans">${esc(it.pre)}</span><select class="cb-cloze-sel">${opts}</select><span class="hz" lang="zh-Hans">${esc(it.post)}</span></div>`
            : it.isA ? `<div>(${it.n}) A: <span class="hz" lang="zh-Hans">${esc(it.pre)}</span><select class="cb-cloze-sel">${opts}</select><span class="hz" lang="zh-Hans">${esc(it.post)}</span></div><div class="hz" lang="zh-Hans">B: ${esc(it.ctxB)}</div>`
            : `<div>(${it.n}) <span class="hz" lang="zh-Hans">${esc(it.pre)}</span><select class="cb-cloze-sel">${opts}</select><span class="hz" lang="zh-Hans">${esc(it.post)}</span></div>`}
          <div class="cb-cl-exp muted" style="font-size:12.5px;margin-top:4px" hidden>เฉลย: <b>${it.ans}</b><span class="cb-tr-th"> — ${esc(it.th)}</span></div>
        </div>`).join('')}
        <div class="cb-actions-row">
          <button type="button" class="btn primary" data-cb-clcheck>${ic('check')} ตรวจคำตอบ</button>
          <button type="button" class="btn" data-cb-clreset>ล้างคำตอบ</button>
          <span class="cb-score-badge" data-cb-clscore></span>
        </div>
      </div>`;
    }).join('');

    /* 选择合适的内容完成短文: inline drop-downs inside one passage */
    const pc = ex.passageCloze;
    const pcHtml = pc ? (() => {
      const opts = `<option value="">___</option>` + pc.bank.map(b => `<option value="${b.k}">${b.k}</option>`).join('');
      let bi = 0;   // blanks are numbered across paragraphs ("\n" in the text = a new paragraph, as printed)
      const blank = () => { const i = bi++; return `<span class="cb-cloze-item cb-pc-blank" data-cl-ans="${esc(pc.ans[i])}"><b class="cb-pc-no">${i + 1}</b><select class="cb-cloze-sel" aria-label="ช่องที่ ${i + 1}">${opts}</select></span>`; };
      const body = pc.text.split('\n').map(para => {
        const parts = para.split('{_}');
        return `<p class="cb-pc-text hz" lang="zh-Hans">${parts.map((t, i) => matcher.tokenize(t) + (i < parts.length - 1 ? blank() : '')).join('')}</p>`;
      }).join('');
      return `<div class="cb-card" data-cb-clozegroup="pc">
        <h4 class="cb-subh"><span class="cb-sq">${esc(pc.no || '■')}</span> <span class="hz" lang="zh-Hans">${esc(pc.promptZh)}</span> <small class="cb-tr-th">${esc(pc.promptTh)}</small></h4>
        <div class="cb-pc-bank">${pc.bank.map(b => `<span class="cb-pc-opt"><b>${b.k}</b><span class="hz" lang="zh-Hans">${matcher.tokenize(b.w)}</span><small class="cb-tr-th">${esc(b.th || '')}</small></span>`).join('')}</div>
        ${body}
        ${pc.notes ? `<p class="cb-pc-notes muted">${pc.notes.map(n => `<span class="hz" lang="zh-Hans">${esc(n.zh)}</span> ${esc(n.py)} — ${esc(n.th)}`).join(' · ')}</p>` : ''}
        <div class="cb-actions-row">
          <button type="button" class="btn primary" data-cb-clcheck>${ic('check')} ตรวจคำตอบ</button>
          <button type="button" class="btn" data-cb-clreset>ล้างคำตอบ</button>
          <button type="button" class="cb-reveal-btn" data-cb-reveal="pc-tr">ดูคำแปลทั้งเรื่อง</button>
          <span class="cb-score-badge" data-cb-clscore></span>
        </div>
        <div class="cb-sample-box" id="pc-tr" hidden>${(pc.why || []).map((w, i) => `<div style="margin-bottom:4px"><b>${i + 1} = ${esc(pc.ans[i])}</b> <span class="cb-tr-th">— ${esc(w)}</span></div>`).join('')}<div class="cb-tr-th" style="margin-top:6px">${esc(pc.th || '')}</div></div>
      </div>`;
    })() : '';

    /* 看图，用词语造句: picture + given word + own sentence (saved) */
    const ps = ex.picSentences;
    const psHtml = ps ? `<div class="cb-card">
      <h4 class="cb-subh"><span class="cb-sq">${esc(ps.no || '■')}</span> <span class="hz" lang="zh-Hans">${esc(ps.promptZh)}</span> <small class="cb-tr-th">${esc(ps.promptTh)}</small></h4>
      <div class="cb-pd-grid">
        ${ps.items.map((it, i) => `<div class="cb-pd-card">
          ${it.img ? `<img class="cb-pd-img" src="${esc(imgUrl(it.img))}" alt="${esc(it.alt || it.word)}" loading="lazy">` : ''}
          <div class="cb-pd-body">
            <div class="cb-ps-word"><span>(${i + 1})</span><button type="button" class="cb-act-chip hz" data-cbw="${esc(it.word)}" lang="zh-Hans">${esc(it.word)}</button><span class="pyx">${esc(it.py || '')}</span></div>
            <textarea class="cb-st-in hz" lang="zh-Hans" rows="2" data-cb-st="ps${i + 1}" placeholder="แต่งประโยคด้วยคำว่า ${esc(it.word)}…">${esc(stVal(pr, 'ps' + (i + 1)))}</textarea>
            <button type="button" class="cb-reveal-btn" data-cb-reveal="ps-${i}">ดูประโยคตัวอย่าง</button>
            <div class="cb-sample-box" id="ps-${i}" hidden>
              <div class="cb-bub-py">${esc(it.samplePy || '')}</div>
              <div class="hz" lang="zh-Hans">${matcher.tokenize(it.sample)}</div>
              <div class="muted cb-tr-th" style="font-size:12.5px;margin-top:2px">${esc(it.sampleTh)}</div>
            </div>
          </div>
        </div>`).join('')}
      </div>
    </div>` : '';

    const pdHtml = !(ex.pictureDialogues || []).length ? '' : `<div class="cb-card">
      <h4 class="cb-subh"><span class="cb-sq">■</span> <span class="hz" lang="zh-Hans">用本课新学的词语和语言点描述图片。</span> <small class="cb-tr-th">เติมบทสนทนาตามภาพด้วยคำศัพท์และไวยากรณ์บทนี้</small></h4>
      <div class="cb-pd-grid">
        ${ex.pictureDialogues.map(pd => `<div class="cb-pd-card">
          ${pd.img ? `<img class="cb-pd-img" src="${esc(imgUrl(pd.img))}" alt="${esc(pd.scene)}" loading="lazy">` : ''}
          <div class="cb-pd-body">
            <div class="cb-pd-scene cb-tr-th">${esc(pd.scene)}</div>
            ${pd.lines.map(l => `<div class="cb-pd-line"><b>${l.sp}:</b><span class="hz" lang="zh-Hans">${esc(l.text)}</span>${l.ans ? `<span class="cb-pd-ans" data-pd-ans hidden>${ic('bulb')} ${esc(l.ans)}</span>` : ''}</div>`).join('')}
            <button type="button" class="cb-reveal-btn" data-cb-pdtog>ดูแนวคำตอบบทสนทนานี้</button>
          </div>
        </div>`).join('')}
      </div>
    </div>`;

    return `<section class="cb-sec" id="cb-exercises">
      <div class="cb-ribbon">
        <span class="cb-rib-zh hz" lang="zh-Hans">综合练习</span>
        <span class="cb-rib-en"><span class="cb-tr-en">Comprehensive Exercises</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">แบบฝึกหัดรวม</span></span>
        <span class="cb-rib-pg">p.${esc(ex.page)}</span>
      </div>
      ${groupsHtml}
      ${pcHtml}
      ${psHtml}
      ${pdHtml}
    </section>`;
  }

  function renderActivity(act, matcher, pr) {
    if (!act) return '';
    const tb = act.table;
    const tableHtml = tb ? `<div class="cb-card">
      <h4 class="cb-subh"><span class="cb-sq">${esc(tb.no || '■')}</span> <span class="hz" lang="zh-Hans">${esc(tb.headZh || '')}</span> <small><span class="cb-tr-en">${esc(tb.headEn || '')}</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">${esc(tb.headTh || '')}</span></small></h4>
      <p class="hz" lang="zh-Hans" style="margin:0 0 4px;font-size:calc(15px * var(--cb-fs));line-height:1.75">${matcher.tokenize(tb.promptZh)}</p>
      <p class="cb-tr-th" style="margin:0 0 4px;font-size:13.5px">${esc(tb.promptTh)}</p>
      <p class="cb-tr-en muted" style="margin:0 0 10px;font-size:12.5px">${esc(tb.promptEn || '')}</p>
      <div class="cb-act-table">
        <div class="cb-act-tt hz" lang="zh-Hans">${esc(tb.title)}</div>
        ${tb.rows.map((r, i) => `<label class="cb-act-tr">
          <span class="cb-act-th"><b class="hz" lang="zh-Hans">${esc(r.zh)}</b><small class="cb-tr-th">${esc(r.th)}</small></span>
          <textarea class="cb-st-in hz" lang="zh-Hans" rows="3" data-cb-st="tb${i + 1}" placeholder="จดประเด็นที่กลุ่มคุยกัน…">${esc(stVal(pr, 'tb' + (i + 1)))}</textarea>
        </label>`).join('')}
      </div>
      ${tb.chips ? `<div class="cb-act-chips">${tb.chips.map(ch => `<button type="button" class="cb-act-chip hz" data-cbw="${esc(ch)}" lang="zh-Hans">${esc(ch)}</button>`).join('')}</div>` : ''}
      <button type="button" class="cb-reveal-btn" data-cb-reveal="tb-s">${ic('bulb')} ดูตัวอย่างประเด็น</button>
      <div class="cb-sample-box" id="tb-s" hidden>${tb.rows.map(r => `<div style="margin-bottom:6px"><b class="hz" lang="zh-Hans">${esc(r.zh)}:</b> ${r.sample.map(x => `<div class="hz" lang="zh-Hans">· ${matcher.tokenize(x.zh)} <span class="muted cb-tr-th" style="font-size:12.5px">${esc(x.th)}</span></div>`).join('')}</div>`).join('')}</div>
    </div>` : '';
    const sv = act.survey;   // survey grid (4下 L17+): the book's blank table — numbered rows × columns, saved per cell
    const svHead = sv ? `<thead><tr><th class="cb-sv-no"></th>${sv.cols.map(c => `<th><b class="hz" lang="zh-Hans">${esc(c.zh)}</b><small class="cb-tr-th">${esc(c.th)}</small></th>`).join('')}</tr></thead>` : '';
    const svHtml = sv ? `<div class="cb-card">
      <h4 class="cb-subh"><span class="cb-sq">${esc(sv.no || '■')}</span> <span class="hz" lang="zh-Hans">${esc(sv.headZh || '')}</span> <small><span class="cb-tr-en">${esc(sv.headEn || '')}</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">${esc(sv.headTh || '')}</span></small></h4>
      <p class="hz" lang="zh-Hans" style="margin:0 0 4px;font-size:calc(15px * var(--cb-fs));line-height:1.75">${matcher.tokenize(sv.promptZh)}</p>
      <p class="cb-tr-th" style="margin:0 0 4px;font-size:13.5px">${esc(sv.promptTh)}</p>
      <p class="cb-tr-en muted" style="margin:0 0 10px;font-size:12.5px">${esc(sv.promptEn || '')}</p>
      <div class="cb-sv-wrap"><table class="cb-sv">${svHead}<tbody>${Array.from({ length: sv.rows || 4 }, (_, r) => `<tr><td class="cb-sv-no">${r + 1}</td>${sv.cols.map((c, ci) => {
        const k = `sv${r + 1}_${ci + 1}`;
        return `<td><input type="text" class="cb-st-in cb-sv-in hz" lang="zh-Hans" data-cb-st="${k}" value="${esc(stVal(pr, k))}" aria-label="${esc(c.th)} · คนที่ ${r + 1}"></td>`;
      }).join('')}</tr>`).join('')}</tbody></table></div>
      ${sv.chips ? `<div class="cb-act-chips">${sv.chips.map(ch => `<button type="button" class="cb-act-chip hz" data-cbw="${esc(ch)}" lang="zh-Hans">${esc(ch)}</button>`).join('')}</div>` : ''}
      ${(sv.sample || []).length ? `<button type="button" class="cb-reveal-btn" data-cb-reveal="sv-s">${ic('bulb')} ดูตัวอย่างผลสำรวจ</button>
      <div class="cb-sample-box" id="sv-s" hidden><div class="cb-sv-wrap"><table class="cb-sv">${svHead}<tbody>${sv.sample.map((row, r) => `<tr><td class="cb-sv-no">${r + 1}</td>${row.cells.map(t => `<td class="cb-sv-cell hz" lang="zh-Hans">${matcher.tokenize(t)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        ${sv.sample.map((row, r) => row.th ? `<div class="muted cb-tr-th" style="font-size:12.5px;margin-top:4px">${r + 1}. ${esc(row.th)}</div>` : '').join('')}</div>` : ''}
    </div>` : '';
    const rp = act.roleplay;
    const rpHtml = rp ? `<div class="cb-card">
      <h4 class="cb-subh"><span class="cb-sq">${esc(rp.no || '■')}</span> <span class="hz" lang="zh-Hans">${esc(rp.headZh || '')}</span> <small><span class="cb-tr-en">${esc(rp.headEn || '')}</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">${esc(rp.headTh || '')}</span></small></h4>
      <p class="hz" lang="zh-Hans" style="margin:0 0 4px;font-size:calc(15px * var(--cb-fs));line-height:1.75">${matcher.tokenize(rp.promptZh)}</p>
      <p class="cb-tr-th" style="margin:0 0 4px;font-size:13.5px">${esc(rp.promptTh)}</p>
      <p class="cb-tr-en muted" style="margin:0 0 10px;font-size:12.5px">${esc(rp.promptEn || '')}</p>
      ${(rp.roles || []).length ? `<div class="cb-rp-roles">${rp.roles.map((r, i) => `<span class="cb-rp-role"><b>${i + 1}</b><span class="hz" lang="zh-Hans">${esc(r.zh)}</span><small class="cb-tr-th">${esc(r.th)}</small></span>`).join('')}</div>` : ''}
      <textarea class="cb-st-in hz" lang="zh-Hans" rows="3" data-cb-st="rp" placeholder="จดประโยคที่จะพูดในบทของตัวเอง…">${esc(stVal(pr, 'rp'))}</textarea>
      ${rp.chips ? `<div class="cb-act-chips">${rp.chips.map(ch => `<button type="button" class="cb-act-chip hz" data-cbw="${esc(ch)}" lang="zh-Hans">${esc(ch)}</button>`).join('')}</div>` : ''}
      ${(rp.sample || []).length ? `<button type="button" class="cb-reveal-btn" data-cb-reveal="rp-s">${ic('bulb')} ดูบทสนทนาตัวอย่าง</button>
      <div class="cb-sample-box" id="rp-s" hidden>${rp.sample.map(ln => `<div class="cb-rp-line"><b class="hz" lang="zh-Hans">${esc(ln.sp)}：</b><div>${ln.py ? `<div class="cb-bub-py">${esc(ln.py)}</div>` : ''}<div class="hz" lang="zh-Hans">${matcher.tokenize(ln.zh)}</div><div class="muted cb-tr-th" style="font-size:12.5px">${esc(ln.th)}</div></div></div>`).join('')}</div>` : ''}
    </div>` : '';
    const wr = act.writing;
    const wrText = stVal(pr, 'essay');
    const writingHtml = wr ? `<div class="cb-card">
      <h4 class="cb-subh"><span class="cb-sq">${esc(wr.no || '■')}</span> <span class="hz" lang="zh-Hans">${esc(wr.headZh || '')}</span> <small><span class="cb-tr-en">${esc(wr.headEn || '')}</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">${esc(wr.headTh || '')}</span></small></h4>
      <p class="hz" lang="zh-Hans" style="margin:0 0 4px;font-size:calc(15px * var(--cb-fs));line-height:1.75">${matcher.tokenize(wr.promptZh)}</p>
      <p class="cb-tr-th" style="margin:0 0 4px;font-size:13.5px">${esc(wr.promptTh)}</p>
      <p class="cb-tr-en muted" style="margin:0 0 10px;font-size:12.5px">${esc(wr.promptEn || '')}</p>
      <textarea class="cb-st-in cb-essay hz" lang="zh-Hans" rows="7" data-cb-st="essay" data-cb-min="${wr.min || 0}" placeholder="เขียนเป็นภาษาจีน อย่างน้อย ${wr.min || 0} ตัวอักษร…">${esc(wrText)}</textarea>
      <div class="cb-essay-foot"><span class="cb-essay-count${hanCount(wrText) >= (wr.min || 0) ? ' ok' : ''}" data-cb-count>${hanCount(wrText)} / ${wr.min || 0} 字</span><span class="muted" style="font-size:12px">บันทึกอัตโนมัติในเครื่อง</span></div>
      ${wr.chips ? `<div class="cb-act-chips">${wr.chips.map(ch => `<button type="button" class="cb-act-chip hz" data-cbw="${esc(ch)}" lang="zh-Hans">${esc(ch)}</button>`).join('')}</div>` : ''}
      ${wr.sample ? `<button type="button" class="cb-reveal-btn" data-cb-reveal="wr-s">${ic('bulb')} ดูเรียงความตัวอย่าง</button>
      <div class="cb-sample-box" id="wr-s" hidden><p class="hz" lang="zh-Hans" style="margin:0 0 6px;line-height:1.9">${matcher.tokenize(wr.sample)}</p><div class="muted cb-tr-th" style="font-size:12.5px">${esc(wr.sampleTh || '')}</div></div>` : ''}
    </div>` : '';
    return `<section class="cb-sec" id="cb-activity">
      <div class="cb-ribbon">
        <span class="cb-rib-zh hz" lang="zh-Hans">${esc(act.ribbonZh || '课堂活动')}</span>
        <span class="cb-rib-en"><span class="cb-tr-en">${esc(act.ribbonEn || 'Classroom Activity')}</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">${esc(act.ribbonTh || 'ฝึกพูดตามสถานการณ์')}</span></span>
        <span class="cb-rib-pg">p.${esc(act.page)}</span>
      </div>
      ${tableHtml}
      ${svHtml}
      ${rpHtml}
      ${writingHtml}
      ${(act.scenes || []).length ? `<div class="cb-act-grid">
        ${act.scenes.map(sc => `<div class="cb-act-card">
          <h4><span class="hz" lang="zh-Hans">${esc(sc.titleZh)}</span><span class="cb-tr-th"> · ${esc(sc.titleTh)}</span></h4>
          <p class="cb-tr-th" style="margin:0 0 5px;font-size:13.5px">${esc(sc.descTh)}</p>
          <p class="hz muted" style="margin:0;font-size:13px" lang="zh-Hans">${esc(sc.descZh)}</p>
          <div class="cb-act-chips">
            ${sc.chips.map(ch => `<button type="button" class="cb-act-chip hz" data-cbw="${esc(ch)}" lang="zh-Hans">${esc(ch)}</button>`).join('')}
          </div>
        </div>`).join('')}
      </div>` : ''}
    </section>`;
  }

  function renderSelfCheck(lesson, pr, lWords) {
    return `<section class="cb-sec" id="cb-summary">
      <div class="cb-ribbon">
        <span class="cb-rib-zh hz" lang="zh-Hans">学习小结</span>
        <span class="cb-rib-en"><span class="cb-tr-en">Learning Summary</span><span class="cb-tr-sep"> · </span><span class="cb-tr-th">ประเมินตัวเอง</span></span>
      </div>
      <div class="cb-card">
        ${lesson.selfCheckIntro ? `<p class="hz" lang="zh-Hans" style="margin:0 0 4px;font-size:14px">${esc(lesson.selfCheckIntro.zh)}</p><p class="cb-tr-th" style="margin:0 0 4px;font-size:13px">${esc(lesson.selfCheckIntro.th)}</p><p class="cb-tr-en muted" style="margin:0 0 8px;font-size:12.5px">${esc(lesson.selfCheckIntro.en || '')}</p>` : ''}
        <p class="muted cb-tr-th" style="margin:0 0 8px;font-size:13px">ติ๊กประเมินความมั่นใจตามแบบหนังสือเรียน (ระบบบันทึกให้อัตโนมัติในเครื่อง):</p>
        <table class="cb-sc-table">
          <thead>
            <tr>
              <th>หัวข้อที่เรียนในบทนี้</th>
              <th class="c">理解<br><small class="cb-tr-th">เข้าใจ</small></th>
              <th class="c">会用<br><small class="cb-tr-th">ใช้เป็นจริง</small></th>
            </tr>
          </thead>
          <tbody>
            ${lesson.selfCheck.map(it => `<tr>
              <td><b class="hz" lang="zh-Hans">${esc(it.zh)}</b><small class="muted cb-tr-th" style="display:block">${esc(it.th)}</small>${it.en ? `<small class="muted cb-tr-en" style="display:block">${esc(it.en)}</small>` : ''}</td>
              <td class="c"><button type="button" class="cb-sc-chk${pr.u && pr.u[it.id] ? ' on' : ''}" data-cb-sc="u:${it.id}" aria-label="เข้าใจ">${ic('check')}</button></td>
              <td class="c"><button type="button" class="cb-sc-chk${pr.a && pr.a[it.id] ? ' on' : ''}" data-cb-sc="a:${it.id}" aria-label="ใช้เป็น">${ic('check')}</button></td>
            </tr>`).join('')}
          </tbody>
        </table>
        <label style="display:block;margin-top:12px;font-size:13px;font-weight:600;color:var(--ink-2)">${ic('pen')} <span class="hz" lang="zh-Hans">我需要努力的</span> · จุดที่อยากฝึกเพิ่มในบทนี้:</label>
        <textarea class="cb-sc-note" data-cb-note placeholder="จดคำศัพท์ที่ยังจำไม่ได้ หรือโครงสร้างที่อยากทบทวนเพิ่ม…">${esc(pr.note || '')}</textarea>
      </div>

      <!-- Practice Handoff Dock (Course → App Flashcards / Dictation / Games!) -->
      <div class="cb-dock">
        <h3>${ic('pad')} ส่งคำศัพท์บทที่ ${lesson.n} ไปฝึกต่อในแอป (${lWords.length} คำในคลัง 5 ภาษา)</h3>
        <p>ฝึกจำคำศัพท์ใหม่ของบทนี้ผ่านแฟลชการ์ด เขียนตามคำบอก หรือมินิเกม — เล่นจบแล้วกลับมาหน้าบทเรียนนี้ทันที</p>
        <div class="cb-dock-btns">
          <button type="button" class="btn primary" data-cb-practice="flash">${ic('play')} แฟลชการ์ด</button>
          <button type="button" class="btn" data-cb-practice="tingxie">${ic('pen')} 听写 เขียนตามคำบอก</button>
          <button type="button" class="btn" data-cb-practice="match">${ic('target')} หน้าต่างความจำ</button>
          <button type="button" class="btn" data-cb-practice="tone">${ic('g-tone')} ล่าวรรณยุกต์</button>
        </div>
      </div>
    </section>`;
  }

  /* ---------- Main Draw Controller ---------- */
  /* ---------- One-page book (catalog entry whole: true · VOL. 21 4下) ----------
     The whole book on one page, like VOL. 20: cover, 序·前言, 目录, every lesson, 附录, back cover.
     Its toolbar, page column and fold-up tab are VOL. 20's (the same ep-* styles from css/enpower.css):
     目录 · page box · topic menu · theme · lock · 拼音 · Aa (translation, size, listening, new-word highlight).
     /<n>, /intro and /appx open the same page at that spot; the address follows the reader. */
  const CNW = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十'];
  const WBARK = 'offy.epBar';   // VOL. 20's key: lock and fold-up are one setting for every one-page book
  const wBarPrefs = () => { try { return Object.assign({ pin: false, hide: false }, JSON.parse(localStorage.getItem(WBARK) || '{}')); } catch (e) { return { pin: false, hide: false }; } };
  const wSaveBar = p => { try { localStorage.setItem(WBARK, JSON.stringify(p)); } catch (e) { } };
  const isWhole = () => { const c = byLv(curLv); return !!(c && c.whole); };
  const wRoot = () => { const r = document.getElementById('cbLesson'); return r && r.classList.contains('cbw') ? r : null; };
  // the address must still be this book: #cbLesson stays in the (hidden) book view after leaving it, and without this
  // check the page rail stayed over the next page and its scroll handler rewrote the address back to the book
  const wOpen = () => /^#\/book\/course\//.test(location.hash) && Book.id === ID && isWhole() && !!wRoot();
  /** the lesson a control belongs to: its own lesson on the one-page book, else the open lesson */
  const lessonNoOf = el => { const a = el && el.closest && el.closest('[data-cb-lesson]'); return a ? +a.dataset.cbLesson : curLesson; };
  const wLessonNos = book => Object.keys(book.lessons || {}).map(Number).filter(n => book.lessons[n]).sort((a, b) => a - b);

  function wBar(st) {
    const bp = wBarPrefs(), tr = st.tr || 'both';
    const seg = (k, list, on) => list.map(([v, t]) => `<button type="button" data-cbw-set="${k}:${v}" class="${on === v ? 'on' : ''}" aria-pressed="${on === v}">${t}</button>`).join('');
    const sw = (k, on, t, sub) => `<button type="button" class="ep-pop-sw${on ? ' on' : ''}" data-cb-toggle="${k}" aria-pressed="${!!on}"><span><b>${t}</b><small>${sub}</small></span><i class="ep-sw-track"></i></button>`;
    return `<div class="ep-bar cbw-bar${bp.hide ? ' away' : ''}" role="toolbar" aria-label="เครื่องมือการอ่าน">
      <button type="button" class="ep-ctrl" data-cbw-to="cbw-toc">${ic('chev-l')} <span class="hz" lang="zh-Hans">目录</span></button>
      <form class="ep-jumpgrp" data-cbw-pageform autocomplete="off">
        <input class="ep-ctrl ep-pgno" data-cbw-pageno type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" enterkeyhint="go" placeholder="หน้า" aria-label="พิมพ์เลขหน้าแล้วกดไป">
        <select class="ep-ctrl" data-cbw-jump aria-label="ไปที่หัวข้อ"><option value="">หัวข้อ…</option></select>
      </form>
      <span class="ep-grow"></span>
      <button type="button" class="ep-ctrl ep-ico js-theme" data-cbw-theme aria-label="สลับธีมสว่าง/มืด" title="ธีม">${ic(currentTheme() === 'dark' ? 'sun' : 'moon')}</button>
      <button type="button" class="ep-ctrl ep-ico${bp.pin ? ' on' : ''}" data-cbw-pin aria-pressed="${!!bp.pin}" aria-label="ล็อกแถบไว้ ไม่ให้ซ่อนเอง" title="ล็อกแถบ">${ic('pin')}</button>
      <button type="button" class="ep-ctrl ep-tog${st.py ? ' on' : ''}" data-cb-toggle="py" aria-pressed="${!!st.py}">${ic(st.py ? 'eye' : 'eye-off')}<span>พินอิน</span></button>
      <button type="button" class="ep-ctrl ep-aa" data-cbw-pop aria-haspopup="dialog" aria-expanded="false" aria-label="ตั้งค่าการอ่าน"><b>Aa</b><span>การอ่าน</span>${ic('chev-d')}</button>
      <div class="ep-pop" role="dialog" aria-label="ตั้งค่าการอ่าน" hidden>
        <div class="ep-pop-row"><div class="ep-pop-lbl">คำแปล</div>
          <div class="ep-seg" role="group" aria-label="คำแปล">${seg('tr', [['off', 'ปิด'], ['th', 'ไทย'], ['en', 'EN'], ['both', 'ไทย+EN']], tr)}</div></div>
        <div class="ep-pop-row"><div class="ep-pop-lbl">ขนาดตัวอักษร</div>
          <div class="ep-seg" role="group" aria-label="ขนาดตัวอักษร">${seg('sz', [['sm', '<span style="font-size:12px">ก</span> เล็ก'], ['md', '<span style="font-size:15px">ก</span> กลาง'], ['lg', '<span style="font-size:18px">ก</span> ใหญ่']], st.sz || 'md')}</div></div>
        ${sw('hlNw', st.hlNw, 'ไฮไลต์คำใหม่', 'ระบายสีคำศัพท์ใหม่ของบทในบทเรียน')}
        ${sw('listen', st.listen, 'ฝึกฟังเปล่า', 'ซ่อนบทเรียนไว้ แตะทีละประโยคเพื่อเปิดดู')}
      </div>
    </div>`;
  }

  function wToc(cat, book, nos) {
    const st = cStore();
    const row = (to, no, zh, th, pg, extra) => `<button type="button" class="cb-toc-card ready" data-cbw-to="${to}">
        <div class="cb-toc-top">
          <span class="cb-toc-no">${no}</span>
          <div class="cb-toc-titles"><span class="cb-toc-zh hz" lang="zh-Hans">${esc(zh)}</span><span class="cb-toc-th">${esc(th)}</span></div>
        </div>${extra || ''}
        <div class="cb-toc-foot"><span>${/^[0-9IVX]/.test(pg) ? 'หน้า ' : ''}${esc(pg)}</span></div>
      </button>`;
    const cards = nos.map(n => {
      const t = (book.toc || []).find(x => x.n === n) || {}, l = book.lessons[n];
      const pr = st.prog[`${book.id}:L${n}`], done = pr ? Object.values(pr.u || {}).filter(Boolean).length + Object.values(pr.a || {}).filter(Boolean).length : 0;
      const gps = (t.gp || []).length ? `<div class="cb-toc-gps">${t.gp.map(g => `<span class="cb-toc-gp" lang="zh-Hans">${esc(g)}</span>`).join('')}</div>` : '';
      return row(`cbw-l${n}`, n, l.titleZh, l.titleTh, l.pageRange + (done ? ` · ✓ ${done}` : ''), gps);
    });
    if (book.intro) cards.unshift(row('cbw-intro', '序', '序 · 前言 · 使用说明', 'คำนำ วิธีใช้หนังสือ ตัวละคร', 'III–VIII'));
    if (book.appendix) cards.push(row('cbw-appx', '附', '附录 · 词语表 · 专有名词', 'ภาคผนวก คำศัพท์ทั้งเล่ม', book.appendix.page));
    return `<div class="cb-toc-head"><h3>${ic('book')} <span class="hz" lang="zh-Hans">目录</span> สารบัญ</h3></div>
      <div class="cb-toc-grid">${cards.join('')}</div>`;
  }

  function renderWhole(cat, book) {
    const st = cStore(), it = book.intro || {}, nos = wLessonNos(book);
    const rootCls = `cb cbw fs-${st.sz || 'md'}${st.py ? '' : ' no-py'}${st.listen ? ' listen-only' : ''}${st.hlNw ? ' hl-nw' : ''}`;
    const cover = (id, src, alt, w, h) => src ? `<div class="cbw-cover" id="${id}"><img src="${esc(imgUrl(src))}" alt="${esc(alt)}" width="${w}" height="${h}" decoding="async"></div>` : '';
    return `<div class="${rootCls}" id="cbLesson" data-cbw="${esc(book.id)}" data-tr="${esc(st.tr)}" style="${cbVars(book)}">
      ${cover('cbw-front', it.coverImg, `ปกหน้า ${book.titleZh}`, 910, 1287)}
      ${wBar(st)}
      ${book.intro ? `<section class="cbw-part" id="cbw-intro">${renderIntro(cat, book)}</section>` : ''}
      <section class="cbw-part cb" id="cbw-toc">${wToc(cat, book, nos)}</section>
      ${nos.map(n => `<article class="cbw-l" id="cbw-l${n}" data-cb-lesson="${n}">${renderLessonBody(cat, book, book.lessons[n], true)}</article>`).join('')}
      ${book.appendix ? `<section class="cbw-part" id="cbw-appx" data-pg="${esc(book.appendix.page)}">${renderAppendix(cat, book)}</section>` : ''}
      ${cover('cbw-back', it.backImg, `ปกหลัง ${book.titleZh}`, 700, 703)}
    </div>`;
  }
  /* the appendix alone (its 4上 / 4下 switch), so the rest of the page and the place being read stay as they are */
  function wRedrawAppx(cat, book) {
    const sec = document.getElementById('cbw-appx'); if (!sec) return null;
    sec.innerHTML = renderAppendix(cat, book); wTopsC = null;
    if (wLP) wAttachLP(book);
    if (wRail) { wFillRail(); wPaint(); }
    return sec.querySelector('.cb-appx');
  }

  /* ---------- the page column, the toolbar that tucks away, the fold-up tab ---------- */
  let wRail = null, wTab = null, wRaf = 0, wFor = null, wOn = null, wHeld = false, wTopsC = null, wSettle = 0, wBarY = 0, wMenu = null;
  const wUnder = () => { const b = wRoot() && wRoot().querySelector('.cbw-bar'); return (b ? b.offsetHeight : 54) + 16; };
  function wAnchors() {
    return $$('[data-pg]', wRoot()).map(el => {
      const m = /(\d+)(?:\D+(\d+))?/.exec(el.dataset.pg || '');
      if (!m) return null;
      const l = el.closest('[data-cb-lesson]');
      return { el, a: +m[1], b: +(m[2] || m[1]), ls: l ? +l.dataset.cbLesson : 'a' };
    }).filter(Boolean);
  }
  /* positions are measured once per page height, not on every scroll frame */
  function wTops() {
    const H = document.documentElement.scrollHeight;
    if (wTopsC && wTopsC.h === H && wTopsC.w === innerWidth) return wTopsC;
    const pages = new Map();
    wAnchors().forEach(x => {
      const r = x.el.getBoundingClientRect(); if (!r.height) return;
      const y = r.top + scrollY;
      for (let p = x.a; p <= x.b; p++) if (!pages.has(p)) pages.set(p, Math.round(y + (p - x.a) / (x.b - x.a + 1) * r.height));
    });
    const secs = $$('.cbw-l, #cbw-appx', wRoot()).map(el => [el.getBoundingClientRect().top + scrollY, el.dataset.cbLesson ? +el.dataset.cbLesson : 'a']);
    return (wTopsC = { h: H, w: innerWidth, pages, secs });
  }
  /** the lesson being read, 'a' for the appendix, null above the first lesson */
  function wCurrent() {
    const line = scrollY + wUnder() + 40;
    let cur = null;
    for (const [y, v] of wTops().secs) { if (y > line) break; cur = v; }
    return cur;
  }
  function wGoTo(to, again) {
    const r = wRoot(); if (!r) return;
    let el;
    if (to.includes('|')) { const [n, id] = to.split('|'); const l = document.getElementById(`cbw-l${n}`); el = l && l.querySelector(`[id="${id}"]`); }
    else el = document.getElementById(to);
    if (!el) return;
    const bar = r.querySelector('.cbw-bar');
    if (bar && !wBarPrefs().hide) bar.classList.remove('away');
    scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + scrollY - (to === 'cbw-front' ? 0 : wUnder())), behavior: 'instant' });
    wBarY = scrollY; wPaint();
    wRecheck(() => wGoTo(to, true), again);
  }
  function wGoPage(b, again) {
    if (again) wTopsC = null;
    const y = wTops().pages.get(+b.dataset.cbwPage);
    if (y == null) return;
    scrollTo({ top: Math.max(0, y - wUnder()), behavior: 'instant' });
    wBarY = scrollY; wPaint();
    if (!wHeld) wRecheck(() => wGoPage(b, true), again);
  }
  /* sections not shown yet carry a measured (or, just after the width changed, a guessed) height; the ones that come into
     view at the landing spot can turn out a little different: look again a moment later, unless the reader has moved on */
  let wInputAt = 0;
  ['wheel', 'touchstart', 'keydown'].forEach(t => addEventListener(t, () => { wInputAt = performance.now(); }, { passive: true, capture: true }));
  function wRecheck(fn, again) {
    if (again) return;
    const t = performance.now();
    const go = () => { if (wInputAt < t && wOpen()) fn(); };
    requestAnimationFrame(() => requestAnimationFrame(go));
    setTimeout(go, 350);
  }
  function wFillRail() {
    if (!wRail) return;
    const seen = new Set(), list = [];
    wAnchors().forEach(x => { for (let p = x.a; p <= x.b; p++) if (!seen.has(p)) { seen.add(p); list.push([p, x.ls]); } });
    list.sort((a, b) => a[0] - b[0]);
    let prev = null;   // the first page of each lesson carries its numeral above it, so the column reads in chapters
    wRail.innerHTML = list.map(([p, ls]) => {
      const first = ls !== prev; prev = ls;
      return `<button type="button" data-cbw-page="${p}" aria-label="หน้า ${p}"${first ? ` class="ls" data-ls="${ls === 'a' ? '附' : (CNW[ls] || ls)}"` : ''}>${p}</button>`;
    }).join('');
  }
  function wFillJump(book, cur) {
    const sel = wRoot().querySelector('[data-cbw-jump]'); if (!sel) return;
    const l = typeof cur === 'number' && book.lessons[cur];
    const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
    const here = !l ? '' : `<optgroup label="ในบทนี้">${opt(`${cur}|cb-warmup`, '热身 · อุ่นเครื่อง')}${l.sections.map(s => s.type === 'text'
      ? opt(`${cur}|cb-text-${s.num}`, `课文${s.num}${s.headZh ? ` · ${s.headZh}` : ''}`)
      : opt(`${cur}|cb-gram-${s.num}`, `小语讲堂 · ${String(s.titleZh || '').slice(0, 14)}`)).join('')}${opt(`${cur}|cb-exercises`, '综合练习 · แบบฝึกหัด')}${opt(`${cur}|cb-activity`, '课堂活动 · กิจกรรม')}${opt(`${cur}|cb-summary`, '学习小结 · สรุป')}</optgroup>`;
    sel.innerHTML = `<option value="">${l ? `第${CNW[cur]}课` : cur === 'a' ? '附录' : 'หัวข้อ…'}</option>${here}<optgroup label="ทั้งเล่ม">${book.intro && book.intro.coverImg ? opt('cbw-front', '封面 · ปกหน้า') : ''}${book.intro ? opt('cbw-intro', '序 · 前言 · คำนำ') : ''}${opt('cbw-toc', '目录 · สารบัญ')}${wLessonNos(book).map(n => opt(`cbw-l${n}`, `第${CNW[n]}课 ${book.lessons[n].titleZh}`)).join('')}${book.appendix ? opt('cbw-appx', '附录 · ภาคผนวก') : ''}${book.intro && book.intro.backImg ? opt('cbw-back', '封底 · ปกหลัง') : ''}</optgroup>`;
  }
  function wHeader(book, cur) {
    const l = typeof cur === 'number' && book.lessons[cur], v = `${book.vol || 'VOL. 15'} · ${book.titleZh}`;
    $('#bkVol').textContent = l ? `${v} · 第${CNW[cur]}课` : cur === 'a' ? `${v} · 附录` : v;
    $('#bkTitle').innerHTML = l ? `<span class="hz" lang="zh-Hans">${esc(l.titleZh)}</span>` : cur === 'a' ? '<span class="hz" lang="zh-Hans">附录</span> ภาคผนวก' : `<span class="hz" lang="zh-Hans">${esc(book.titleZh)}</span> ${esc(book.titleTh || '')}`;
  }
  function wPlaceTab() {
    const bar = wRoot() && wRoot().querySelector('.cbw-bar'); if (!wTab || !bar) return;
    const hid = bar.classList.contains('away'), r = bar.getBoundingClientRect();
    wTab.style.left = Math.round(r.left + r.width / 2) + 'px';
    wTab.style.top = hid ? '0px' : Math.max(0, Math.round(r.bottom - 1)) + 'px';
    wTab.classList.toggle('is-hidden', hid);
    wTab.setAttribute('aria-expanded', String(!hid));
    wTab.setAttribute('aria-label', hid ? 'แสดงแถบเครื่องมือ' : 'ซ่อนแถบเครื่องมือ');
  }
  function wPaint() {
    wRaf = 0;
    if (!wOpen()) return wDrop();
    const book = packData(byLv(curLv).key); if (!book || !wRail) return;
    const cur = wCurrent();
    if (wFor !== String(cur)) { wFor = String(cur); wFillJump(book, cur); wHeader(book, cur); }
    const bar = wRoot().querySelector('.cbw-bar').getBoundingClientRect();
    wPlaceTab();
    if (!wHeld) wRail.style.top = Math.max(8, Math.min(Math.round(bar.bottom), wUnder() + 54) + 4) + 'px';
    const T = wTops().pages, line = scrollY + wUnder() + 24;
    let on = null;
    for (const b of wRail.children) { const y = T.get(+b.dataset.cbwPage); if (y == null) continue; if (y > line) break; on = b; }
    if (!on && !wHeld) { wRail.scrollTop = 0; wOn = null; }
    if (on && on !== wOn && !wHeld) {
      const y = on.offsetTop, h = wRail.clientHeight;
      if (y < wRail.scrollTop + 40 || y + on.offsetHeight > wRail.scrollTop + h - 40) wRail.scrollTop = y - h / 2;
      wOn = on;
    }
    for (const b of wRail.children) { b.classList.toggle('on', b === on); if (b === on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    if (!wSettle) {
      // the address follows the reader, so a reload opens the same lesson
      curLesson = typeof cur === 'number' ? cur : null; curAppx = cur === 'a'; curIntro = false;
      const hash = `#/book/course/${curLv}${typeof cur === 'number' ? `/${cur}` : cur === 'a' ? '/appx' : ''}`;
      if (location.hash !== hash) history.replaceState(history.state, '', hash);
    }
  }
  let wLP = null;   // LongPage (js/longpage.js): sections away from the screen are skipped, so the whole book is never laid out at once
  function wAttachLP(book) {
    if (wLP) { wLP.detach(); wLP = null; }
    if (typeof LongPage === 'undefined' || !wRoot()) return;
    // lesson sections are flex rows (their parts cannot be skipped one by one); the long intro and the word list go piece by piece
    wLP = LongPage.attach(wRoot(), ':scope > .cbw-l > .cb-hero, :scope > .cbw-l > .cb-sec, :scope > #cbw-toc, :scope > #cbw-intro > .cb > *, :scope > #cbw-appx > .cb > *, :scope > #cbw-appx .cb-ax-list > li', `cbw:${book.id}`);
  }
  function wDrop() {
    if (wLP) { wLP.detach(); wLP = null; }
    if (wTab) { wTab.remove(); wTab = null; }
    if (wRail) { wRail.remove(); wRail = null; }
    if (wMenu) { wMenu.remove(); wMenu = null; }
    wTopsC = null; wFor = null; wOn = null; wHeld = false;
    document.documentElement.classList.remove('cbw-railed');
  }
  function wMount(book) {
    wDrop();
    wRail = document.createElement('nav');
    wRail.className = 'ep-pages cbw-pages'; wRail.setAttribute('aria-label', 'ไปที่หน้าในเล่ม');
    wRail.style.setProperty('--cbw-acc', book.accent || '#23804e');
    document.body.appendChild(wRail);
    document.documentElement.classList.add('cbw-railed');   // the column replaces the browser's scrollbar
    let last = null;
    const at = e => { const b = document.elementFromPoint(wRail.getBoundingClientRect().left + wRail.offsetWidth / 2, e.clientY); if (b && b.dataset.cbwPage && b.dataset.cbwPage !== last) { last = b.dataset.cbwPage; wGoPage(b); } };
    wRail.addEventListener('pointerdown', e => { wHeld = true; last = null; try { wRail.setPointerCapture(e.pointerId); } catch (x) { } at(e); e.preventDefault(); });
    wRail.addEventListener('pointermove', e => {
      if (!wHeld) return;
      const r = wRail.getBoundingClientRect();
      if (e.clientY > r.bottom - 36) wRail.scrollTop += 14; else if (e.clientY < r.top + 36) wRail.scrollTop -= 14;
      at(e);
    });
    ['pointerup', 'pointercancel'].forEach(t => wRail.addEventListener(t, () => { wHeld = false; wPaint(); }));
    wRail.addEventListener('click', e => { if (e.detail) return; const b = e.target.closest('[data-cbw-page]'); if (b) wGoPage(b); });   // keyboard
    wTab = document.createElement('button');
    wTab.type = 'button'; wTab.className = 'ep-bartab cbw-tab';
    wTab.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
    wTab.addEventListener('click', () => {
      const bar = wRoot() && wRoot().querySelector('.cbw-bar'); if (!bar) return;
      const p = wBarPrefs(), hid = bar.classList.contains('away');
      wClosePop();
      if (hid) { p.hide = false; bar.classList.remove('away'); wBarY = scrollY; } else { p.hide = true; bar.classList.add('away'); }
      wSaveBar(p); sfx('tap'); wPlaceTab(); setTimeout(wPlaceTab, 380);
    });
    document.body.appendChild(wTab);
    wFillRail();
  }
  function wClosePop() { const p = wRoot() && wRoot().querySelector('.ep-pop:not([hidden])'); if (p) { p.hidden = true; const b = p.parentNode.querySelector('[data-cbw-pop]'); if (b) b.setAttribute('aria-expanded', 'false'); } }

  function drawWhole(cat, book) {
    const body = $('#bkBody');
    const target = curIntro ? 'cbw-intro' : curAppx ? 'cbw-appx' : (curLesson && book.lessons[curLesson]) ? `cbw-l${curLesson}` : null;
    body.innerHTML = renderWhole(cat, book);
    $('#bkToc').hidden = false;
    wMount(book);
    wAttachLP(book);
    wNoPicker(wRoot());
    // pictures above the spot still load after the jump: keep landing on it while the page grows, until the reader moves
    clearTimeout(wSettle);
    if (wSettleRO) wSettleRO.disconnect();
    wMoved = false;
    const land = () => { if (wMoved || !wRoot()) return; wTopsC = null; if (target) wGoTo(target); else scrollTo({ top: 0, behavior: 'instant' }); };
    requestAnimationFrame(() => { land(); wFor = null; wPaint(); });
    if (typeof ResizeObserver !== 'undefined') { wSettleRO = new ResizeObserver(() => land()); wSettleRO.observe(wRoot()); }
    wSettle = setTimeout(() => { land(); if (wSettleRO) { wSettleRO.disconnect(); wSettleRO = null; } wSettle = 0; wFor = null; wPaint(); }, 2500);
  }
  let wSettleRO = null, wMoved = false;
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(t => addEventListener(t, () => { if (wSettle) wMoved = true; }, { passive: true, capture: true }));

  addEventListener('resize', () => { if (wRail && !wRaf) wRaf = requestAnimationFrame(wPaint); });
  addEventListener('scroll', () => {
    if (!wRail) return;
    if (!wRaf) wRaf = requestAnimationFrame(wPaint);
    /* the toolbar tucks away while reading downward and comes back on the first move up; a jump never hides it */
    const bar = wRoot() && wRoot().querySelector('.cbw-bar'); if (!bar) return;
    const y = scrollY, dy = y - wBarY; if (Math.abs(dy) < 8) return; wBarY = y;
    const a = document.activeElement, busy = bar.querySelector('.ep-pop:not([hidden])') || (bar.contains(a) && /^(INPUT|SELECT)$/.test(a.tagName));
    const bp = wBarPrefs();
    if (bp.hide) return;
    if (bp.pin || busy || wHeld || wSettle) { bar.classList.remove('away'); return; }
    if (Math.abs(dy) > innerHeight * .8) { bar.classList.remove('away'); return; }
    bar.classList.toggle('away', dy > 0 && y > 240);
  }, { passive: true });
  addEventListener('hashchange', () => { if (!wOpen()) wDrop(); if (wMenu) { wMenu.remove(); wMenu = null; } });
  document.addEventListener('click', e => { if (wRoot() && !e.target.closest('.ep-pop, [data-cbw-pop]')) wClosePop(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') wClosePop(); });

  /* topic list: the app's own menu instead of the system picker (as VOL. 20) */
  const wCloseMenu = () => { if (wMenu) { wMenu.remove(); wMenu = null; } };
  function wOpenMenu(sel) {
    wCloseMenu();
    const r = sel.getBoundingClientRect();
    wMenu = document.createElement('div');
    wMenu.className = 'ep-menu'; wMenu.setAttribute('role', 'menu');
    wMenu.innerHTML = [...sel.children].map(n => n.tagName === 'OPTGROUP'
      ? `<div class="ep-mh">${esc(n.label)}</div>` + [...n.children].map(o => `<button type="button" data-cbw-to="${esc(o.value)}">${esc(o.textContent)}</button>`).join('') : '').join('');
    document.body.appendChild(wMenu);
    const w = Math.min(320, innerWidth - 16);
    wMenu.style.width = w + 'px';
    wMenu.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    wMenu.style.top = Math.round(r.bottom + 6) + 'px';
    wMenu.style.maxHeight = Math.max(160, innerHeight - r.bottom - 20) + 'px';
    const first = wMenu.querySelector('button'); if (first) first.focus({ preventScroll: true });
  }
  const isWJump = t => t && t.matches && t.matches('[data-cbw-jump]');
  ['pointerdown', 'mousedown'].forEach(ev => document.addEventListener(ev, e => {
    if (!wOpen() || !isWJump(e.target)) return;
    e.preventDefault();
    wMenu ? wCloseMenu() : wOpenMenu(e.target);
  }, { capture: true, passive: false }));
  /* the touch that would open the system picker is stopped on the topic box itself: a non-passive touch listener on the
     whole document made every scroll on the page wait for the page's script first */
  const wNoPicker = root => { const s = root && root.querySelector('[data-cbw-jump]'); if (s) s.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); };
  document.addEventListener('keydown', e => { if (wOpen() && isWJump(e.target) && /^(Enter| |ArrowDown|ArrowUp)$/.test(e.key)) { e.preventDefault(); wOpenMenu(e.target); } });
  document.addEventListener('pointerdown', e => { if (wMenu && !wMenu.contains(e.target) && !isWJump(e.target)) wCloseMenu(); }, true);
  document.addEventListener('keydown', e => { if (wMenu && e.key === 'Escape') { e.stopPropagation(); wCloseMenu(); } }, true);
  document.addEventListener('click', e => {
    const b = wMenu && e.target.closest && e.target.closest('.ep-menu [data-cbw-to]');
    if (!b) return;
    const to = b.dataset.cbwTo; wCloseMenu(); sfx('tap'); if (to) wGoTo(to);
  });
  // the page box: type a printed page number, Enter (or Go on the keyboard) opens that page
  document.addEventListener('input', e => { if (e.target.matches && e.target.matches('[data-cbw-pageno]')) e.target.value = e.target.value.replace(/\D/g, '').slice(0, 3); });
  document.addEventListener('submit', e => {
    if (!wOpen() || !e.target.matches('[data-cbw-pageform]')) return;
    e.preventDefault();
    const inp = e.target.querySelector('[data-cbw-pageno]'), n = String(+inp.value);
    const all = wRail ? [...wRail.children] : [], b = inp.value && all.find(x => x.dataset.cbwPage === n);
    if (!b) {
      const nums = all.map(x => +x.dataset.cbwPage);
      inp.title = nums.length ? `มีหน้า ${Math.min(...nums)}–${Math.max(...nums)}` : '';
      inp.classList.add('bad'); setTimeout(() => inp.classList.remove('bad'), 900);
      return;
    }
    sfx('tap'); wGoPage(b); inp.value = ''; inp.blur();
  });

  function draw() {
    const body = $('#bkBody');
    if (!body || Book.id !== ID) return;
    stopAudio();
    const cat = byLv(curLv);
    const book = packData(cat.key);

    const canLoad = (isLocalHost && cat.src) || importedCourse.some(p => p.id === cat.key);
    if (canLoad && !book) {
      body.innerHTML = `<div class="cb"><p class="muted b5-loading">กำลังโหลดเนื้อหาหนังสือเรียน ${esc(cat.title)}…</p></div>`;
      ensurePack(cat).then(loaded => {
        if (Book.id === ID) {
          if (loaded) draw();
          else body.innerHTML = renderOverview(cat, null);
        }
      });
      return;
    }

    if (cat.whole && book) { drawWhole(cat, book); return; }
    wDrop();
    if (curIntro && book && book.intro) {
      $('#bkVol').textContent = `${book.vol || 'VOL. 15'} · ${book.titleZh} · 序`;
      $('#bkTitle').innerHTML = `<span class="hz" lang="zh-Hans">序 · 前言</span> คำนำ`;
      $('#bkToc').hidden = false;
      body.innerHTML = renderIntro(cat, book);
    } else if (curAppx && book && book.appendix) {
      $('#bkVol').textContent = `${book.vol || 'VOL. 15'} · ${book.titleZh} · 附录`;
      $('#bkTitle').innerHTML = `<span class="hz" lang="zh-Hans">附录</span> ภาคผนวก`;
      $('#bkToc').hidden = false;
      body.innerHTML = renderAppendix(cat, book);
    } else if (curLesson && book && book.lessons && book.lessons[curLesson]) {
      const lesson = book.lessons[curLesson];
      $('#bkVol').textContent = `${book.vol || 'VOL. 15'} · ${book.titleZh} · Lesson ${lesson.n}`;
      $('#bkTitle').innerHTML = `<span class="hz" lang="zh-Hans">${esc(lesson.titleZh)}</span>`;
      $('#bkToc').hidden = false;
      body.innerHTML = renderLesson(cat, book, lesson);
    } else {
      curLesson = null; curAppx = false; curIntro = false;
      $('#bkVol').textContent = `${(book && book.vol) || 'VOL. 15'} · Course 3.0 · ${cat.title}`;
      $('#bkTitle').innerHTML = `<span class="hz" lang="zh-Hans">${esc(cat.zh)}</span> ${esc(cat.title)}`;
      $('#bkToc').hidden = true;
      body.innerHTML = renderOverview(cat, book);
    }
  }

  /* ---------- Hook into Book Lifecycle ---------- */
  const show0 = Book.show, render0 = Book.render;
  Book.show = function (id) {
    if (id === ID) parseCourseRoute();
    else stopAudio();
    return show0.apply(this, arguments);
  };
  Book.render = function () {
    const r = render0.apply(this, arguments);
    const on = this.id === ID;
    $('#v-book').classList.toggle('cb-on', on);
    if (on) draw();
    return r;
  };
  addEventListener('hashchange', () => {
    if (!location.hash.startsWith('#/book/course')) stopAudio();
  });

  /* Smart top-left Back & TOC buttons inside Course Book */
  document.addEventListener('click', e => {
    if (Book.id !== ID) return;
    if (wOpen()) {   // one-page book: 目录 is on the page; the back arrow leaves the book
      if (e.target.closest('#bkToc')) { e.stopImmediatePropagation(); sfx('tap'); wGoTo('cbw-toc'); }
      return;
    }
    if (e.target.closest('#bkToc') && (curLesson || curAppx || curIntro)) {
      e.stopImmediatePropagation();
      sfx('tap');
      Router.up(`/book/course/${curLv}`);
      return;
    }
    if (e.target.closest('#v-book .back-btn') && (curLesson || curAppx || curIntro)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      sfx('tap');
      Router.up(`/book/course/${curLv}`);
    }
  }, true);

  /* ---------- Interactive Event Delegation ---------- */
  $('#bkBody').addEventListener('click', e => {
    if (Book.id !== ID) return;
    const cat = byLv(curLv);
    const book = packData(cat.key);
    const ln = lessonNoOf(e.target);
    const lesson = ln && book && book.lessons && book.lessons[ln];

    // 0. One-page book: toolbar, 目录 rows, topic menu
    const wTo = e.target.closest('[data-cbw-to]');
    if (wTo) { sfx('tap'); wClosePop(); wGoTo(wTo.dataset.cbwTo); return; }
    if (e.target.closest('[data-cbw-theme]')) { toggleTheme({ currentTarget: e.target.closest('[data-cbw-theme]') }); return; }
    const wPin = e.target.closest('[data-cbw-pin]');
    if (wPin) {
      const p = wBarPrefs(); p.pin = !p.pin; wSaveBar(p);
      wPin.classList.toggle('on', p.pin); wPin.setAttribute('aria-pressed', p.pin);
      toast(p.pin ? 'ล็อกแถบไว้แล้ว' : 'ปลดล็อก · แถบจะหลบเองตอนอ่านลง', { icon: p.pin ? 'lock' : 'info', ms: 1800 }); sfx('tap'); return;
    }
    const wPop = e.target.closest('[data-cbw-pop]');
    if (wPop) { const pop = wPop.parentNode.querySelector('.ep-pop'), open = pop.hidden; pop.hidden = !open; wPop.setAttribute('aria-expanded', open); sfx('tap'); return; }
    const wSet = e.target.closest('[data-cbw-set]');
    if (wSet) {
      const [k, v] = wSet.dataset.cbwSet.split(':'), st = cStore(), r = wRoot();
      if (k === 'tr') { st.tr = v; if (r) r.dataset.tr = v; }
      else if (k === 'sz') { st.sz = v; if (r) { r.classList.remove('fs-sm', 'fs-md', 'fs-lg'); r.classList.add(`fs-${v}`); } }
      [...wSet.parentNode.children].forEach(b => { b.classList.toggle('on', b === wSet); b.setAttribute('aria-pressed', b === wSet); });
      saveState(); sfx('tap'); wTopsC = null; return;
    }

    // 1. Audio player controls
    const audEl = e.target.closest('.cb-aud');
    if (audEl) {
      const src = audEl.dataset.cbaSrc;
      if (e.target.closest('[data-cba-play]')) {
        segEnd = null;
        activeClipId = null;
        if (audSrc === src && audBar === audEl) {
          if (aud.paused) aud.play().catch(() => {}); else aud.pause();
        } else {
          stopAudio();
          audBar = audEl; audSrc = src;
          aud.src = src;
          aud.playbackRate = audSpeed;
          aud.play().catch(() => {});
          const sb = audEl.querySelector('[data-cba-spd]'); if (sb) sb.textContent = audSpeed + 'x';
          const lb = audEl.querySelector('[data-cba-loop]'); if (lb) lb.classList.toggle('on', audLoop);
        }
        syncAudioUI();
        return;
      }
      if (e.target.closest('[data-cba-spd]')) {
        const speeds = [1, 0.75, 1.25];
        audSpeed = speeds[(speeds.indexOf(audSpeed) + 1) % speeds.length];
        aud.playbackRate = audSpeed;
        $$('.cb-aud [data-cba-spd]', $('#bkBody')).forEach(b => { b.textContent = audSpeed + 'x'; });
        sfx('tap');
        return;
      }
      if (e.target.closest('[data-cba-loop]')) {
        audLoop = !audLoop;
        $$('.cb-aud [data-cba-loop]', $('#bkBody')).forEach(b => b.classList.toggle('on', audLoop));
        sfx(audLoop ? 'on' : 'off');
        return;
      }
      return;
    }

    // 1b. Appendix: star filter + in-page jumps (hash stays the route)
    const axStar = e.target.closest('[data-ax-star]');
    if (axStar) { sfx('tap'); axStar.setAttribute('aria-pressed', axStar.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); filterAppendix(axStar.closest('.cb-appx')); return; }
    const axSc = e.target.closest('[data-ax-scope]');
    if (axSc) {
      if (appxScope === axSc.dataset.axScope) return;
      sfx('tap'); appxScope = axSc.dataset.axScope;
      const root = axSc.closest('.cb-appx'), q = (root.querySelector('[data-ax-q]') || {}).value || '';
      const star = root.querySelector('[data-ax-star]').getAttribute('aria-pressed');
      const nr = wOpen() ? wRedrawAppx(cat, book) : (draw(), $('#bkBody .cb-appx'));
      if (nr) {
        nr.querySelector('[data-ax-q]').value = q; nr.querySelector('[data-ax-star]').setAttribute('aria-pressed', star);
        filterAppendix(nr); document.getElementById('ax-vocab').scrollIntoView({ block: 'start' });
      }
      return;
    }
    const axGo = e.target.closest('[data-ax-go]');
    if (axGo) { e.preventDefault(); const t = document.getElementById(axGo.dataset.axGo); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }

    // 2. Level switcher & lesson navigation
    const lvBtn = e.target.closest('[data-cblv]');
    if (lvBtn) { sfx('tap'); Router.replace(`/book/course/${lvBtn.dataset.cblv}`); return; }
    const goL = e.target.closest('[data-cbgo-l]');
    if (goL) {
      const [l, n] = goL.dataset.cbgoL.split(':'); sfx('tap');
      if (wOpen() && l === curLv) { wGoTo(n === 'intro' ? 'cbw-intro' : n === 'appx' ? 'cbw-appx' : `cbw-l${n}`); return; }
      Router.go(`/book/course/${l}/${n}`); return;
    }
    const toToc = e.target.closest('[data-cb-toc]');
    if (toToc) { sfx('tap'); if (wOpen()) { wGoTo('cbw-toc'); return; } Router.up(`/book/course/${toToc.dataset.cbToc}`); return; }
    if (e.target.closest('[data-cbsoon]')) { toast('บทนี้เป็นรายการตัวอย่างในสารบัญ — รอคุณยืนยันขยายต่อหลังดูบทที่ 1 ครับ', { icon: 'info' }); return; }

    // 3. Sticky Reader Toggles (Pinyin / Translation / Listening / Highlight NW)
    const tog = e.target.closest('[data-cb-toggle]');
    if (tog) {
      const st = cStore();
      const k = tog.dataset.cbToggle;
      const root = $('#cbLesson');
      if (k === 'py') {
        st.py = !st.py; saveState(); sfx(st.py ? 'on' : 'off');
        if (root) {
          root.classList.toggle('no-py', !st.py);
          $$('.cb-wu-sel option[data-py-lbl]', root).forEach(opt => {
            opt.textContent = st.py ? opt.dataset.pyLbl : opt.dataset.nopyLbl;
          });
        }
        tog.classList.toggle('on', st.py); tog.setAttribute('aria-pressed', st.py);
        const u = tog.querySelector('use'); if (u) u.setAttribute('href', st.py ? '#i-eye' : '#i-eye-off');
      } else if (k === 'tr') {
        const order = ['both', 'th', 'en', 'off'];
        st.tr = order[(order.indexOf(st.tr) + 1) % order.length]; saveState(); sfx('tap');
        if (root) root.dataset.tr = st.tr;
        tog.textContent = trLabel(st.tr);
        tog.classList.toggle('on', st.tr !== 'off');
      } else if (k === 'listen') {
        st.listen = !st.listen; saveState(); sfx(st.listen ? 'on' : 'off');
        if (root) {
          root.classList.toggle('listen-only', st.listen);
          if (!st.listen) $$('.peek', root).forEach(el => el.classList.remove('peek'));
        }
        tog.classList.toggle('on', st.listen); tog.setAttribute('aria-pressed', st.listen);
        toast(st.listen ? 'เปิดโหมดฝึกฟังเปล่า — แตะที่แต่ละประโยคเพื่อเปิดดูเฉลย' : 'ปิดโหมดฝึกฟังแล้ว', { icon: 'info', ms: 2000 });
      } else if (k === 'hlNw') {
        st.hlNw = !st.hlNw; saveState(); sfx(st.hlNw ? 'on' : 'off');
        if (root) root.classList.toggle('hl-nw', st.hlNw);
        tog.classList.toggle('on', st.hlNw); tog.setAttribute('aria-pressed', st.hlNw);
      } else if (k === 'sz') {
        const order = ['sm', 'md', 'lg'];
        st.sz = order[(order.indexOf(st.sz || 'md') + 1) % order.length];
        saveState(); sfx('tap');
        if (root) {
          root.classList.remove('fs-sm', 'fs-md', 'fs-lg');
          root.classList.add(`fs-${st.sz}`);
        }
        tog.textContent = szLabel(st.sz);
      }
      return;
    }

    // 4. Launch Practice (Course → Flashcards / Dictation / Mini-games)
    const prBtn = e.target.closest('[data-cb-practice]');
    if (prBtn && lesson) {
      const mode = prBtn.dataset.cbPractice;
      const words = getLessonWords(lesson);
      if (!words.length) { toast('ยังไม่พบคำศัพท์ในคลังสำหรับบทนี้', { icon: 'info' }); return; }
      stopAudio();
      sfx('pop');
      playGame(mode, {
        words,
        title: `${book.titleZh} · บทที่ ${lesson.n}`,
        kind: 'custom',
        back: `/book/course/${curLv}/${lesson.n}`
      });
      return;
    }

    // 5. Real FLTRP MP3 Clip Playback (Per-Line Dialogue/Diary & Per-Word 生词 New Words — Zero AI TTS!)
    const clipBtn = e.target.closest('[data-cb-clip]');
    if (clipBtn) {
      e.stopPropagation();
      const src = clipBtn.dataset.cbClipSrc;
      const start = parseFloat(clipBtn.dataset.cbStart);
      const end = parseFloat(clipBtn.dataset.cbEnd);
      const cid = clipBtn.dataset.cbClipId || '';
      const secEl = clipBtn.closest('.cb-nw-card, .cb-sec');
      const barEl = secEl ? $(`.cb-aud[data-cba-src="${src.replace(/"/g, '\\"')}"]`, secEl) : null;
      playClip(src, start, end, cid, barEl);
      return;
    }

    // 6. Listening-only peek click on blurred bubble/diary sentence
    const peekEl = e.target.closest('[data-cb-peek]');
    if (peekEl && cStore().listen && !peekEl.classList.contains('peek')) {
      peekEl.classList.add('peek');
      sfx('tap');
      return;
    }

    // 7. Reveal toggles (Xiaoyu's Tip, Q&A sample answers, Grammar drills)
    const rev = e.target.closest('[data-cb-reveal]');
    if (rev) {
      const scope = rev.closest('[data-cb-lesson]');
      const target = scope ? scope.querySelector(`[id="${rev.dataset.cbReveal}"]`) : document.getElementById(rev.dataset.cbReveal);
      if (target) { target.hidden = !target.hidden; sfx('tap'); if (wOpen()) wTopsC = null; }
      return;
    }

    // 8. Picture-dialogue answer toggle
    const pdTog = e.target.closest('[data-cb-pdtog]');
    if (pdTog) {
      const card = pdTog.closest('.cb-pd-card');
      const items = $$('[data-pd-ans]', card);
      const show = items.some(x => x.hidden);
      items.forEach(x => { x.hidden = !show; });
      pdTog.textContent = show ? 'ซ่อนแนวคำตอบ' : 'ดูแนวคำตอบบทสนทนานี้';
      sfx('tap');
      return;
    }

    // 9. Listening MCQ answer check
    const mcqOpt = e.target.closest('[data-cb-mcq]');
    if (mcqOpt) {
      const qBox = mcqOpt.closest('.cb-mcq-q');
      const chosen = +mcqOpt.dataset.cbMcq;
      const ans = +qBox.dataset.mcqAns;
      $$('.cb-mcq-opt', qBox).forEach((b, i) => {
        b.classList.remove('ok', 'bad');
        if (i === ans) b.classList.add('ok');
        else if (i === chosen) b.classList.add('bad');
      });
      const why = $('.cb-mcq-why', qBox);
      if (why) why.hidden = false;
      sfx(chosen === ans ? 'correct' : 'wrong');
      return;
    }

    // 10. Warm-Up Match check / reset
    if (e.target.closest('[data-cb-wucheck]')) {
      const box = e.target.closest('.cb-card');
      let ok = 0, total = 0;
      $$('.cb-wu-pic', box).forEach(card => {
        total++;
        const sel = card.querySelector('select');
        const right = sel && sel.value === card.dataset.wuAns;
        card.classList.toggle('ok', !!right);
        card.classList.toggle('bad', !right);
        if (right) ok++;
      });
      const sc = box.querySelector('[data-cb-wuscore]');
      if (sc) sc.textContent = `ได้ ${ok} / ${total} ข้อ${ok === total ? ' · ยอดเยี่ยม!' : ''}`;
      sfx(ok === total ? 'complete' : 'tap');
      return;
    }
    if (e.target.closest('[data-cb-wureset]')) {
      const box = e.target.closest('.cb-card');
      $$('.cb-wu-pic', box).forEach(card => {
        card.classList.remove('ok', 'bad');
        const sel = card.querySelector('select'); if (sel) sel.value = '';
      });
      const sc = box.querySelector('[data-cb-wuscore]'); if (sc) sc.textContent = '';
      sfx('tap');
      return;
    }

    // 11. Cloze Exercise check / reset
    if (e.target.closest('[data-cb-clcheck]')) {
      const grp = e.target.closest('[data-cb-clozegroup]');
      let ok = 0, total = 0;
      $$('.cb-cloze-item', grp).forEach(item => {
        total++;
        const sel = item.querySelector('select');
        const right = sel && sel.value === item.dataset.clAns;
        item.classList.toggle('ok', !!right);
        item.classList.toggle('bad', !right);
        const exp = item.querySelector('.cb-cl-exp');
        if (exp) exp.hidden = false;
        if (right) ok++;
      });
      const sc = grp.querySelector('[data-cb-clscore]');
      if (sc) sc.textContent = `คะแนน ${ok} / ${total}${ok === total ? ' · ครบหมด!' : ''}`;
      sfx(ok === total ? 'complete' : 'tap');
      return;
    }
    if (e.target.closest('[data-cb-clreset]')) {
      const grp = e.target.closest('[data-cb-clozegroup]');
      $$('.cb-cloze-item', grp).forEach(item => {
        item.classList.remove('ok', 'bad');
        const sel = item.querySelector('select'); if (sel) sel.value = '';
        const exp = item.querySelector('.cb-cl-exp'); if (exp) exp.hidden = true;
      });
      const sc = grp.querySelector('[data-cb-clscore]'); if (sc) sc.textContent = '';
      sfx('tap');
      return;
    }

    // 12. Self-Check (理解 / 会用) checkboxes
    const scBtn = e.target.closest('[data-cb-sc]');
    if (scBtn && lesson) {
      const [col, key] = scBtn.dataset.cbSc.split(':');
      const pr = progOf(`${book.id}:L${lesson.n}`);
      pr[col] = pr[col] || {};
      pr[col][key] = !pr[col][key];
      pr.t = Date.now();
      scBtn.classList.toggle('on', !!pr[col][key]);
      saveState();
      sfx(pr[col][key] ? 'on' : 'off');
      return;
    }

    // 13. Go to Settings Import/Export Hub or Tap ANY word → 5-Language Sheet!
    if (e.target.closest('[data-cb-settings]')) {
      if (typeof LimuPack !== 'undefined' && LimuPack.goToSettingsHub) LimuPack.goToSettingsHub();
      else Router.go('/settings');
      return;
    }
    const wEl = e.target.closest('[data-cbw]');
    if (wEl) {
      openWordSheet(wEl.dataset.cbw, wEl.dataset.cbapp || null, book);
    }
  });

  /* Input events: Audio seek slider, Objective checkboxes, Self-check personal note */
  $('#bkBody').addEventListener('input', e => {
    if (Book.id !== ID) return;
    if (e.target.matches('[data-ax-q]')) { filterAppendix(e.target.closest('.cb-appx')); return; }
    if (e.target.matches('[data-cba-seek]')) {
      const audEl = e.target.closest('.cb-aud');
      if (audBar === audEl && isFinite(aud.duration) && aud.duration > 0) {
        segEnd = null;
        activeClipId = null;
        aud.currentTime = (Number(e.target.value) / 1000) * aud.duration;
        syncAudioUI();
      }
      return;
    }
    if (e.target.matches('[data-cb-st]') && lessonNoOf(e.target)) {
      const cat = byLv(curLv), book = packData(cat.key);
      if (book) {
        const pr = progOf(`${book.id}:L${lessonNoOf(e.target)}`);
        pr.st = { ...(pr.st || {}), [e.target.dataset.cbSt]: e.target.value };
        pr.t = Date.now(); saveState();
      }
      if (e.target.dataset.cbMin) {
        const box = e.target.parentElement.querySelector('[data-cb-count]');
        const n = hanCount(e.target.value), min = +e.target.dataset.cbMin;
        if (box) { box.textContent = `${n} / ${min} 字`; box.classList.toggle('ok', n >= min); }
      }
      return;
    }
    if (e.target.matches('[data-cb-note]') && lessonNoOf(e.target)) {
      const cat = byLv(curLv), book = packData(cat.key);
      if (book) { const pr = progOf(`${book.id}:L${lessonNoOf(e.target)}`); pr.note = e.target.value; pr.t = Date.now(); saveState(); }
    }
  });

  $('#bkBody').addEventListener('change', e => {
    if (Book.id !== ID) return;
    if (e.target.matches('[data-cb-obj]') && lessonNoOf(e.target)) {
      const cat = byLv(curLv), book = packData(cat.key);
      if (book) {
        const pr = progOf(`${book.id}:L${lessonNoOf(e.target)}`);
        pr.obj = pr.obj || {};
        pr.obj[e.target.dataset.cbObj] = e.target.checked;
        pr.t = Date.now();
        saveState();
        sfx(e.target.checked ? 'on' : 'off');
      }
    }
  });
})();
