'use strict';
/* =====================================================================
   Library of Limu · Cross-OS Offline Pack & Import/Export Engine (js/pack.js)
   Format: .limupack (v1 binary container — works on Windows, macOS,
           Linux, iOS/iPadOS Safari PWA, Android Chrome with zero libs)
     [0..7]        ASCII Magic "LIMUPK01"
     [8..11]       uint32 LE manifest byte length (M)
     [12..12+M-1]  UTF-8 JSON manifest { v, kind, id, titleZh, titleTh,
                   level, system, tier, lv, badge, code, summary, tags,
                   data, files[] }
     [12+M..]      Raw binary media bytes (MP3 / JPEG) sliced by offset+size
   Supports:
     - kind = 'exam'   (VOL. 17 真题模考 · HSK 1.0/2.0/3.0 & HSKK)
     - kind = 'course' (VOL. 15 新HSK教程 · HSK 3.0 Course Books)
   Storage: IndexedDB ("limu_packs_v1") with stores:
     - packs: metadata + JSON data (key = "<kind>:<id>")
     - blobs: { buf: ArrayBuffer, mime } (key = "<kind>:<id>::<path>")
              (ArrayBuffer storage avoids iOS Safari File.slice/Blob eviction bugs)
   ===================================================================== */
window.LimuPack = (function () {
  const DB_NAME = 'limu_packs_v1';
  const DB_VER = 1;
  const MAGIC = 'LIMUPK01';
  const MEDIA_RE = /^(?:audio|data)\/.+\.(?:mp3|wav|m4a|ogg|jpg|jpeg|png|webp)$/i;

  let _dbPromise = null;
  const _urlCache = new Map(); // blobKey -> objectURL

  function openDB() {
    if (_dbPromise) return _dbPromise;
    _dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('เบราว์เซอร์นี้ไม่รองรับ IndexedDB'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('packs')) db.createObjectStore('packs', { keyPath: 'key' });
        if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
      };
      req.onsuccess = e => resolve(e.target.result);
      req.onerror = () => {
        _dbPromise = null;
        reject(req.error || new Error('เปิดฐานข้อมูลแพ็กไม่สำเร็จ'));
      };
    });
    return _dbPromise;
  }

  /* Run an IndexedDB transaction cleanly with ZERO awaits inside fn (100% WebKit/iOS safe) */
  function runTx(db, stores, mode, fn) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      let getter;
      try { getter = fn(tx); } catch (err) { reject(err); return; }
      tx.oncomplete = () => resolve(typeof getter === 'function' ? getter() : getter);
      tx.onerror = () => reject(tx.error || new Error('เกิดข้อผิดพลาดในการบันทึกฐานข้อมูล'));
      tx.onabort = () => reject(tx.error || new Error('การบันทึกข้อมูลถูกยกเลิก'));
    });
  }

  function revokeForPack(packKey) {
    const prefix = packKey + '::';
    for (const [k, url] of _urlCache.entries()) {
      if (k.startsWith(prefix)) {
        try { URL.revokeObjectURL(url); } catch (e) {}
        _urlCache.delete(k);
      }
    }
  }

  /* ---------- Universal Media Path Collector & Swapper ---------- */
  function collectMediaPaths(data) {
    const found = new Set();
    const walk = v => {
      if (!v) return;
      if (typeof v === 'string') {
        if (MEDIA_RE.test(v)) found.add(v);
        return;
      }
      if (Array.isArray(v)) {
        for (let i = 0; i < v.length; i++) walk(v[i]);
        return;
      }
      if (typeof v === 'object') {
        const keys = Object.keys(v);
        for (let i = 0; i < keys.length; i++) walk(v[keys[i]]);
      }
    };
    walk(data);
    return Array.from(found);
  }

  function swapMediaPaths(obj, urlMap) {
    if (!obj) return obj;
    if (typeof obj === 'string') return urlMap[obj] || obj;
    if (Array.isArray(obj)) {
      for (let i = 0; i < obj.length; i++) obj[i] = swapMediaPaths(obj[i], urlMap);
      return obj;
    }
    if (typeof obj === 'object') {
      const keys = Object.keys(obj);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        obj[k] = swapMediaPaths(obj[k], urlMap);
      }
    }
    return obj;
  }

  function guessMime(path) {
    const p = String(path || '').toLowerCase();
    if (p.endsWith('.mp3')) return 'audio/mpeg';
    if (p.endsWith('.m4a')) return 'audio/mp4';
    if (p.endsWith('.ogg')) return 'audio/ogg';
    if (p.endsWith('.wav')) return 'audio/wav';
    if (p.endsWith('.jpg') || p.endsWith('.jpeg')) return 'image/jpeg';
    if (p.endsWith('.png')) return 'image/png';
    if (p.endsWith('.webp')) return 'image/webp';
    return 'application/octet-stream';
  }

  /* ---------- Binary .limupack Encoder (LIMUPK01) ---------- */
  function buildBlob(meta, data, fileEntries) {
    const entries = Array.isArray(fileEntries) ? fileEntries : [];
    const filesMeta = [];
    let offset = 0;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const size = e.buf ? e.buf.byteLength : 0;
      filesMeta.push({ path: e.path, mime: e.mime || guessMime(e.path), offset, size });
      offset += size;
    }
    const manifest = {
      v: meta.v || 1,
      kind: meta.kind,
      id: meta.id,
      titleZh: meta.titleZh || meta.id,
      titleTh: meta.titleTh || '',
      level: meta.level || '',
      system: meta.system || '',
      tier: meta.tier || '',
      lv: meta.lv || '',
      badge: meta.badge || '',
      code: meta.code || '',
      summary: meta.summary || '',
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      files: filesMeta,
      data
    };
    const manBytes = new TextEncoder().encode(JSON.stringify(manifest));
    const head = new ArrayBuffer(12);
    const u8 = new Uint8Array(head);
    for (let i = 0; i < 8; i++) u8[i] = MAGIC.charCodeAt(i);
    new DataView(head).setUint32(8, manBytes.byteLength, true);

    const parts = [head, manBytes];
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].buf) parts.push(entries[i].buf);
    }
    return new Blob(parts, { type: 'application/octet-stream' });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} a.remove(); }, 1000);
  }

  /* ---------- Parse & Import a .limupack File into IndexedDB ---------- */
  async function importFile(file, onProgress) {
    if (!file || file.size < 16) throw new Error('ไฟล์ขนาดเล็กเกินไปหรือไม่ใช่ไฟล์ .limupack');

    if (onProgress) onProgress(5, `กำลังตรวจสอบไฟล์ ${file.name}...`);
    const headBuf = await file.slice(0, 12).arrayBuffer();
    const headBytes = new Uint8Array(headBuf);
    const magic = String.fromCharCode(...headBytes.slice(0, 8));
    if (magic !== MAGIC) {
      throw new Error(`ไฟล์ "${file.name}" ไม่ใช่แพ็ก Library of Limu (.limupack) ที่ถูกต้อง`);
    }
    const manifestLen = new DataView(headBuf).getUint32(8, true);
    if (!manifestLen || 12 + manifestLen > file.size) {
      throw new Error(`ไฟล์ "${file.name}" เสียหายหรือไม่สมบูรณ์`);
    }

    if (onProgress) onProgress(15, 'กำลังอ่านข้อมูลแพ็ก...');
    const manBuf = await file.slice(12, 12 + manifestLen).arrayBuffer();
    const manifest = JSON.parse(new TextDecoder('utf-8').decode(manBuf));
    if (!manifest || !manifest.kind || !manifest.id || !manifest.data) {
      throw new Error(`ข้อมูลภายในไฟล์ "${file.name}" ไม่ครบถ้วน`);
    }

    const baseOffset = 12 + manifestLen;
    const files = Array.isArray(manifest.files) ? manifest.files : [];
    const packKey = `${manifest.kind}:${manifest.id}`;

    // Read all media slices into ArrayBuffers BEFORE opening IDB write tx (iOS Safari safe!)
    const blobEntries = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const start = baseOffset + (f.offset || 0);
      const end = start + (f.size || 0);
      if (end > file.size) throw new Error(`ไฟล์สื่อ "${f.path}" ในแพ็กไม่สมบูรณ์`);
      const buf = await file.slice(start, end).arrayBuffer();
      blobEntries.push({
        key: `${packKey}::${f.path}`,
        val: { buf, mime: f.mime || guessMime(f.path) }
      });
      if (onProgress) {
        const pct = 20 + Math.round(((i + 1) / Math.max(1, files.length)) * 55);
        onProgress(pct, `กำลังเตรียมไฟล์สื่อ (${i + 1}/${files.length})...`);
      }
    }

    if (onProgress) onProgress(82, 'กำลังบันทึกลงหน่วยความจำออฟไลน์ในเครื่อง...');
    const db = await openDB();
    const prevRec = await runTx(db, ['packs'], 'readonly', tx => {
      const r = tx.objectStore('packs').get(packKey);
      return () => r.result;
    });
    const oldPaths = (prevRec && prevRec.filePaths) || [];
    const newPathSet = new Set(files.map(f => f.path));

    revokeForPack(packKey);

    const record = {
      key: packKey,
      kind: manifest.kind,
      id: manifest.id,
      v: manifest.v || 1,
      titleZh: manifest.titleZh || manifest.id,
      titleTh: manifest.titleTh || '',
      level: manifest.level || '',
      system: manifest.system || '',
      tier: manifest.tier || '',
      lv: manifest.lv || '',
      badge: manifest.badge || 'นำเข้าแล้ว',
      code: manifest.code || '',
      summary: manifest.summary || '',
      tags: Array.isArray(manifest.tags) ? manifest.tags : [],
      filePaths: files.map(f => f.path),
      totalBytes: file.size,
      importedAt: Date.now(),
      data: manifest.data
    };

    await runTx(db, ['packs', 'blobs'], 'readwrite', tx => {
      const pStore = tx.objectStore('packs');
      const bStore = tx.objectStore('blobs');
      oldPaths.forEach(p => { if (!newPathSet.has(p)) bStore.delete(`${packKey}::${p}`); });
      pStore.put(record);
      blobEntries.forEach(e => bStore.put(e.val, e.key));
    });

    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }

    if (onProgress) onProgress(100, 'นำเข้าเสร็จสมบูรณ์');
    return record;
  }

  /* ---------- List Imported Packs (Optionally Filtered by Kind) ---------- */
  async function list(kind) {
    try {
      const db = await openDB();
      const rows = (await runTx(db, ['packs'], 'readonly', tx => {
        const r = tx.objectStore('packs').getAll();
        return () => r.result;
      })) || [];
      return rows
        .filter(r => !kind || r.kind === kind)
        .map(r => ({
          key: r.key, kind: r.kind, id: r.id,
          titleZh: r.titleZh, titleTh: r.titleTh, level: r.level,
          system: r.system || '', tier: r.tier || '', lv: r.lv || '',
          badge: r.badge, code: r.code, summary: r.summary,
          tags: r.tags || [], fileCount: (r.filePaths || []).length,
          totalBytes: r.totalBytes || 0,
          importedAt: r.importedAt || 0
        }))
        .sort((a, b) => (a.importedAt || 0) - (b.importedAt || 0));
    } catch (e) {
      return [];
    }
  }

  /* ---------- Load Hydrated Pack (Swaps Media Paths to Local Blob URLs) ---------- */
  async function load(kind, id) {
    const db = await openDB();
    const packKey = `${kind}:${id}`;
    const record = await runTx(db, ['packs'], 'readonly', tx => {
      const r = tx.objectStore('packs').get(packKey);
      return () => r.result;
    });
    if (!record || !record.data) return null;

    const urlMap = {};
    const paths = record.filePaths || [];
    if (paths.length) {
      const rawItems = await runTx(db, ['blobs'], 'readonly', tx => {
        const bStore = tx.objectStore('blobs');
        const reqs = paths.map(p => bStore.get(`${packKey}::${p}`));
        return () => reqs.map(r => r.result);
      });
      paths.forEach((p, i) => {
        const bKey = `${packKey}::${p}`;
        if (_urlCache.has(bKey)) {
          urlMap[p] = _urlCache.get(bKey);
          return;
        }
        const item = rawItems[i];
        if (!item) return;
        const blob = (item instanceof Blob)
          ? item
          : (item.buf ? new Blob([item.buf], { type: item.mime || 'application/octet-stream' }) : null);
        if (blob) {
          const u = URL.createObjectURL(blob);
          _urlCache.set(bKey, u);
          urlMap[p] = u;
        }
      });
    }

    const clone = JSON.parse(JSON.stringify(record.data));
    return swapMediaPaths(clone, urlMap);
  }

  /* ---------- Export Stored IndexedDB Pack Directly as .limupack (Works Everywhere!) ---------- */
  async function exportStored(kind, id, onProgress) {
    if (onProgress) onProgress(10, 'กำลังอ่านแพ็กจากหน่วยความจำเครื่อง...');
    const db = await openDB();
    const packKey = `${kind}:${id}`;
    const record = await runTx(db, ['packs'], 'readonly', tx => {
      const r = tx.objectStore('packs').get(packKey);
      return () => r.result;
    });
    if (!record || !record.data) throw new Error('ไม่พบข้อมูลแพ็กในเครื่อง');

    const paths = record.filePaths || [];
    const entries = [];
    if (paths.length) {
      const rawItems = await runTx(db, ['blobs'], 'readonly', tx => {
        const bStore = tx.objectStore('blobs');
        const reqs = paths.map(p => bStore.get(`${packKey}::${p}`));
        return () => reqs.map(r => r.result);
      });
      for (let i = 0; i < paths.length; i++) {
        const item = rawItems[i];
        if (!item) continue;
        const buf = item instanceof Blob ? await item.arrayBuffer() : item.buf;
        if (buf) entries.push({ path: paths[i], mime: item.mime || guessMime(paths[i]), buf });
        if (onProgress) onProgress(15 + Math.round(((i + 1) / paths.length) * 70), `กำลังรวมไฟล์สื่อ (${i + 1}/${paths.length})...`);
      }
    }
    if (onProgress) onProgress(92, 'กำลังสร้างไฟล์ .limupack...');
    const blob = buildBlob(record, record.data, entries);
    const filename = `${record.kind === 'course' ? record.id + '_course' : record.id}.limupack`;
    downloadBlob(blob, filename);
    if (onProgress) onProgress(100, 'ส่งออกเสร็จสมบูรณ์');
    return { filename, bytes: blob.size, mediaCount: entries.length, skippedMedia: 0 };
  }

  /* ---------- Export Local Loaded Book/Exam Directly into .limupack ---------- */
  async function exportFromLocal(meta, data, onProgress) {
    if (!data) throw new Error('ยังไม่ได้โหลดข้อมูลของชุดนี้');
    const paths = collectMediaPaths(data);
    const entries = [];
    let skippedMedia = 0;
    let fileProtoBlocked = false;

    for (let i = 0; i < paths.length; i++) {
      const p = paths[i];
      if (onProgress) onProgress(10 + Math.round((i / Math.max(1, paths.length)) * 75), `กำลังรวมไฟล์สื่อ (${i + 1}/${paths.length})...`);
      try {
        const res = await fetch(p);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const buf = await res.arrayBuffer();
        entries.push({ path: p, mime: guessMime(p), buf });
      } catch (err) {
        skippedMedia++;
        if (location.protocol === 'file:') fileProtoBlocked = true;
      }
    }

    if (onProgress) onProgress(90, 'กำลังแพ็กไฟล์ .limupack...');
    const blob = buildBlob(meta, data, entries);
    const filename = `${meta.kind === 'course' ? meta.id + '_course' : meta.id}.limupack`;
    downloadBlob(blob, filename);
    if (onProgress) onProgress(100, 'ส่งออกเสร็จสมบูรณ์');
    return { filename, bytes: blob.size, mediaCount: entries.length, skippedMedia, fileProtoBlocked };
  }

  /* ---------- Delete a Pack & All Its Media Entries ---------- */
  async function remove(kind, id) {
    const db = await openDB();
    const packKey = `${kind}:${id}`;
    const record = await runTx(db, ['packs'], 'readonly', tx => {
      const r = tx.objectStore('packs').get(packKey);
      return () => r.result;
    });
    const paths = (record && record.filePaths) || [];
    revokeForPack(packKey);
    await runTx(db, ['packs', 'blobs'], 'readwrite', tx => {
      tx.objectStore('packs').delete(packKey);
      const bStore = tx.objectStore('blobs');
      paths.forEach(p => bStore.delete(`${packKey}::${p}`));
    });
    return true;
  }

  function fmtBytes(b) {
    if (!b || b < 1024) return (b || 0) + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(1) + ' MB';
  }

  /* =====================================================================
     UNIFIED SETTINGS IMPORT & EXPORT HUB (#sPackCard inside #v-settings)
     Centralizes ALL Import & Export for:
       - VOL. 15 新HSK教程 (HSK Course Books -> .limupack)
       - VOL. 17 真题模考 (HSK Exam Books -> .limupack)
       - VOL. 16 考试大纲 (HSK 3.0 Syllabus -> .json)
       - User Progress Backup, My Words & Exam History (-> .json)
     ===================================================================== */
  let hubBusy = false;
  let hubPct = 0;
  let hubMsg = '';
  let hubWired = false;

  const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icH = name => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const isGated = () => document.documentElement.classList.contains('gated');

  function setHubProgress(pct, msg) {
    hubPct = pct;
    hubMsg = msg || '';
    const card = document.getElementById('sPackCard');
    if (!card) return;
    const bar = card.querySelector('.pk-prog-bar > span');
    const txt = card.querySelector('.pk-prog-txt');
    if (bar) bar.style.width = `${hubPct}%`;
    if (txt) txt.innerHTML = `<span>${escH(hubMsg)}</span><span>${hubPct}%</span>`;
  }

  async function refreshAllModules() {
    if (window.OFFY_EXAM_API && typeof window.OFFY_EXAM_API.refresh === 'function') {
      await window.OFFY_EXAM_API.refresh();
    }
    if (window.OFFY_COURSE_API && typeof window.OFFY_COURSE_API.refresh === 'function') {
      await window.OFFY_COURSE_API.refresh();
    }
    await renderSettingsHub();
  }

  async function handleUnifiedFiles(fileList) {
    if (hubBusy || !fileList || !fileList.length) return;
    const files = Array.from(fileList);
    const jsonFiles = files.filter(f => /\.json$/i.test(f.name) || f.type === 'application/json');
    const packFiles = files.filter(f => !jsonFiles.includes(f));

    if (jsonFiles.length && !packFiles.length) {
      if (typeof Settings !== 'undefined' && Settings.importData) Settings.importData(jsonFiles[0]);
      return;
    }

    if (packFiles.length) {
      hubBusy = true;
      hubPct = 0;
      hubMsg = `กำลังเตรียมนำเข้า ${packFiles.length} ไฟล์...`;
      await renderSettingsHub();

      let okN = 0;
      const errs = [];
      for (let i = 0; i < packFiles.length; i++) {
        const f = packFiles[i];
        try {
          const rec = await importFile(f, (pct, msg) => {
            const tot = Math.round(((i + pct / 100) / packFiles.length) * 100);
            setHubProgress(tot, packFiles.length > 1 ? `[${i + 1}/${packFiles.length}] ${msg}` : msg);
          });
          if (rec && rec.id) {
            if (rec.kind === 'exam' && window.OFFY_EXAM && window.OFFY_EXAM[rec.id]) delete window.OFFY_EXAM[rec.id];
            if (rec.kind === 'course' && window.OFFY_COURSE && window.OFFY_COURSE[rec.id]) delete window.OFFY_COURSE[rec.id];
            okN++;
          }
        } catch (err) {
          errs.push(`${f.name}: ${err && err.message ? err.message : 'นำเข้าไม่สำเร็จ'}`);
        }
      }

      hubBusy = false; hubPct = 0; hubMsg = '';
      await refreshAllModules();
      if (okN > 0) {
        if (typeof sfx === 'function') sfx('complete');
        if (typeof toast === 'function') toast(`นำเข้าแพ็กออฟไลน์สำเร็จ ${okN} ชุด พร้อมใช้งานทันที`, { icon: 'check', ms: 3800 });
      }
      if (errs.length && typeof toast === 'function') {
        toast(errs[0], { icon: 'info', ms: 5000 });
      }
    }

    if (jsonFiles.length && typeof Settings !== 'undefined' && Settings.importData) {
      Settings.importData(jsonFiles[0]);
    }
  }

  async function handleExportItem(kind, id) {
    if (hubBusy) return;
    hubBusy = true; hubPct = 5; hubMsg = 'กำลังเตรียมข้อมูลสำหรับส่งออก...';
    await renderSettingsHub();

    try {
      const stored = await list(kind);
      const hitStored = stored.find(x => x.id === id);
      let res;

      if (hitStored) {
        res = await exportStored(kind, id, (pct, msg) => setHubProgress(pct, msg));
      } else if (kind === 'course') {
        const api = window.OFFY_COURSE_API;
        const cat = api && api.listCatalog().find(c => c.key === id);
        if (!cat) throw new Error('ไม่พบข้อมูลหนังสือเรียนชุดนี้');
        setHubProgress(10, `กำลังโหลดข้อมูล ${cat.zh}...`);
        const data = await api.ensurePack(cat);
        if (!data) throw new Error('ไม่สามารถโหลดเนื้อหาหนังสือเรียนชุดนี้ได้');
        const meta = {
          kind: 'course', id: cat.key,
          titleZh: data.titleZh || cat.zh,
          titleTh: data.titleTh || `หนังสือเรียน ${cat.title} (HSK 3.0)`,
          level: cat.title, system: '3.0',
          tier: ['1', '2', '3'].includes(cat.lv) ? '1-3' : '4-6',
          lv: cat.lv.replace(/[ab]$/i, ''),
          badge: 'หนังสือเรียน HSK 3.0',
          summary: `${cat.en} · ${cat.sub} · ${cat.audio}`,
          tags: [cat.title, cat.sub, 'เสียงแท้']
        };
        res = await exportFromLocal(meta, data, (pct, msg) => setHubProgress(pct, msg));
      } else if (kind === 'exam') {
        const api = window.OFFY_EXAM_API;
        const cat = api && api.listCatalog().find(c => c.id === id);
        if (!cat) throw new Error('ไม่พบข้อมูลชุดข้อสอบนี้');
        setHubProgress(10, `กำลังโหลดข้อมูล ${cat.zh}...`);
        const data = await api.ensurePack(id);
        if (!data) throw new Error('ไม่สามารถโหลดข้อมูลชุดข้อสอบนี้ได้');
        const meta = {
          kind: 'exam', id: cat.id,
          titleZh: (data.meta && data.meta.titleZh) || cat.zh,
          titleTh: (data.meta && data.meta.titleTh) || cat.th,
          level: cat.level, system: cat.system || '3.0',
          tier: cat.tier || '4-6', lv: cat.lv || '4',
          badge: cat.badge || 'ข้อสอบ HSK',
          code: (data.meta && data.meta.code) || '',
          summary: cat.meta || '',
          tags: cat.tags || []
        };
        res = await exportFromLocal(meta, data, (pct, msg) => setHubProgress(pct, msg));
      } else {
        throw new Error('ไม่รองรับชนิดแพ็กนี้');
      }

      if (typeof sfx === 'function') sfx('complete');
      if (typeof toast === 'function') {
        if (res.fileProtoBlocked && res.skippedMedia > 0) {
          toast(`ส่งออก ${res.filename} แล้ว (${fmtBytes(res.bytes)} · เฉพาะเนื้อหา) — หากต้องการรวมเสียง MP3 ให้เปิดผ่าน http://127.0.0.1:8765`, { icon: 'info', ms: 6000 });
        } else {
          toast(`ส่งออก ${res.filename} สำเร็จ (${fmtBytes(res.bytes)} · สื่อ ${res.mediaCount} ไฟล์)`, { icon: 'check', ms: 4200 });
        }
      }
    } catch (err) {
      if (typeof toast === 'function') toast(err && err.message ? err.message : 'ส่งออกไม่สำเร็จ', { icon: 'info', ms: 4200 });
    } finally {
      hubBusy = false; hubPct = 0; hubMsg = '';
      await renderSettingsHub();
    }
  }

  async function handleExportJson(kind) {
    const today = typeof ymd === 'function' ? ymd() : new Date().toISOString().slice(0, 10);
    try {
      if (kind === 'backup') {
        if (typeof Settings !== 'undefined' && Settings.exportData) Settings.exportData();
        return;
      }
      if (kind === 'mywords') {
        const listW = (typeof Store !== 'undefined' && Store.d && Array.isArray(Store.d.customWords)) ? Store.d.customWords : [];
        const blob = new Blob([JSON.stringify({ kind: 'mywords', exportedAt: new Date().toISOString(), count: listW.length, words: listW }, null, 2)], { type: 'application/json' });
        downloadBlob(blob, `offy-mywords-${today}.json`);
        if (typeof toast === 'function') toast(`ส่งออกคำศัพท์ของฉันแล้ว (${listW.length} คำ)`, { icon: 'down', ms: 2600 });
        return;
      }
      if (kind === 'examhist') {
        const ex = (typeof Store !== 'undefined' && Store.d && Store.d.exam) ? Store.d.exam : {};
        const blob = new Blob([JSON.stringify({ kind: 'exam_history', exportedAt: new Date().toISOString(), exam: ex }, null, 2)], { type: 'application/json' });
        downloadBlob(blob, `hsk-exam-history-${today}.json`);
        if (typeof toast === 'function') toast('ส่งออกประวัติการสอบและ 错题本 แล้ว', { icon: 'down', ms: 2600 });
        return;
      }
      if (kind === 'hskspec') {
        if (!window.OFFY_HSKSPEC && typeof Fx !== 'undefined' && Fx.script) {
          await Fx.script('data/hskspec.js?v=1.0.0');
        }
        if (!window.OFFY_HSKSPEC) throw new Error('โหลดข้อมูลข้อกำหนด HSK 3.0 ไม่สำเร็จ');
        const blob = new Blob([JSON.stringify(window.OFFY_HSKSPEC, null, 2)], { type: 'application/json' });
        downloadBlob(blob, `hsk3-syllabus-limu-${today}.json`);
        if (typeof toast === 'function') toast('ส่งออกข้อกำหนดการสอบ HSK 3.0 (考试大纲) แล้ว', { icon: 'down', ms: 2800 });
      }
    } catch (err) {
      if (typeof toast === 'function') toast(err && err.message ? err.message : 'ส่งออกไม่สำเร็จ', { icon: 'info', ms: 3200 });
    }
  }

  async function renderSettingsHub() {
    const card = document.getElementById('sPackCard');
    if (!card) return;
    const gated = isGated();
    const allStored = gated ? [] : await list();
    const storedMap = new Map(allStored.map(p => [`${p.kind}:${p.id}`, p]));
    const totalBytes = allStored.reduce((s, p) => s + (p.totalBytes || 0), 0);

    // 1. Course Books (VOL. 15 新HSK教程)
    const courseItems = [];
    if (!gated) {
      const cApi = window.OFFY_COURSE_API;
      const cList = cApi && typeof cApi.listCatalog === 'function' ? cApi.listCatalog() : [];
      cList.forEach(c => {
        const st = storedMap.get(`course:${c.key}`);
        if (st || c.ready) {
          courseItems.push({
            kind: 'course', id: c.key,
            title: `${c.zh} · ${c.title}`,
            sub: `${c.sub} · ${c.audio}`,
            source: st ? 'idb' : 'local',
            bytes: st ? st.totalBytes : 0,
            href: `#/book/course/${c.lv}`
          });
        }
      });
      allStored.filter(p => p.kind === 'course' && !courseItems.some(x => x.id === p.id)).forEach(p => {
        courseItems.push({
          kind: 'course', id: p.id,
          title: p.titleZh || p.id,
          sub: p.titleTh || p.summary || 'หนังสือเรียน HSK นำเข้าออฟไลน์',
          source: 'idb', bytes: p.totalBytes || 0,
          href: `#/book/course/${p.lv || '3'}`
        });
      });
    }

    // 2. Exam Books (VOL. 17 真题模考)
    const examItems = [];
    if (!gated) {
      const eApi = window.OFFY_EXAM_API;
      const eList = eApi && typeof eApi.listCatalog === 'function' ? eApi.listCatalog() : [];
      eList.forEach(c => {
        const st = storedMap.get(`exam:${c.id}`);
        if (st || c.ready) {
          examItems.push({
            kind: 'exam', id: c.id,
            title: c.zh,
            sub: `${c.level} · ${c.th}`,
            source: st ? 'idb' : 'local',
            bytes: st ? st.totalBytes : 0,
            href: `#/book/exam/${c.id}`
          });
        }
      });
      allStored.filter(p => p.kind === 'exam' && !examItems.some(x => x.id === p.id)).forEach(p => {
        examItems.push({
          kind: 'exam', id: p.id,
          title: p.titleZh || p.id,
          sub: `${p.level || 'HSK'} · ${p.titleTh || ''}`,
          source: 'idb', bytes: p.totalBytes || 0,
          href: `#/book/exam/${p.id}`
        });
      });
    }

    const rowTpl = item => {
      const badge = item.source === 'idb'
        ? `<span class="pk-badge ok">ออฟไลน์ในเครื่อง · ${escH(fmtBytes(item.bytes))}</span>`
        : `<span class="pk-badge local">พร้อมในเครื่อง (Local)</span>`;
      return `<div class="pk-item">
        <div class="pk-item-l">
          <div class="pk-item-t"><span class="hz" lang="zh-Hans">${escH(item.title)}</span> ${badge}</div>
          <small>${escH(item.sub)}</small>
        </div>
        <div class="pk-item-r">
          <button type="button" class="btn sm primary" data-pk-exp="${item.kind}:${escH(item.id)}"${hubBusy ? ' disabled' : ''}>${icH('down')} ส่งออก .limupack</button>
          <a class="btn sm" href="${escH(item.href)}">${icH('book')} เปิด</a>
          ${item.source === 'idb' ? `<button type="button" class="btn sm danger" data-pk-del="${item.kind}:${escH(item.id)}"${hubBusy ? ' disabled' : ''} title="ลบแพ็กออกจากเครื่องนี้">${icH('trash')}</button>` : ''}
        </div>
      </div>`;
    };

    const myWordsN = (typeof Store !== 'undefined' && Store.d && Array.isArray(Store.d.customWords)) ? Store.d.customWords.length : 0;
    const examHistN = (typeof Store !== 'undefined' && Store.d && Store.d.exam && Store.d.exam.papers)
      ? Object.values(Store.d.exam.papers).reduce((s, p) => s + (Array.isArray(p.history) ? p.history.length : 0), 0)
      : 0;

    const fileProtoWarn = (!gated && location.protocol === 'file:' && (courseItems.some(x => x.source === 'local') || examItems.some(x => x.source === 'local')))
      ? `<div class="pk-note">${icH('info')} <span>เปิดผ่านไฟล์ในเครื่อง (file://) — แพ็กที่นำเข้าไว้ในเครื่องส่งออกพร้อมเสียงได้ทันที ส่วนหนังสือแบบ Local หากต้องการส่งออกพร้อมเสียง MP3 ครบชุดให้เปิดผ่าน <code>http://127.0.0.1:8765</code></span></div>`
      : '';

    card.innerHTML = `<div class="pk-hub">
      <div class="pk-drop" id="sPackDrop">
        <div class="pk-drop-l">
          <b>${icH('up')} นำเข้าไฟล์ (คลิกเลือก หรือ ลากวางที่นี่)</b>
          <small>${gated
            ? 'รองรับไฟล์สำรองข้อมูลความก้าวหน้า (.json) จาก new offy v1–v6'
            : 'รองรับทั้งแพ็กหนังสือ HSK / ข้อสอบ (.limupack) หลายไฟล์พร้อมกัน และไฟล์สำรองข้อมูล (.json) — ใช้ได้ทุกเครื่อง (Windows · macOS · iOS · Android)'}</small>
        </div>
        <div class="pk-drop-r">
          <input type="file" id="sPackFile" multiple hidden>
          <button type="button" class="btn primary sm" data-pk-pick="1"${hubBusy ? ' disabled' : ''}>${icH('up')} ${hubBusy ? 'กำลังดำเนินการ...' : (gated ? 'เลือกไฟล์ .json' : 'เลือกไฟล์ .limupack / .json')}</button>
        </div>
        ${hubBusy ? `<div class="pk-prog">
          <div class="pk-prog-txt"><span>${escH(hubMsg)}</span><span>${hubPct}%</span></div>
          <div class="pk-prog-bar"><span style="width:${hubPct}%"></span></div>
        </div>` : ''}
      </div>

      ${!gated ? `
        <div class="pk-sec">
          <div class="pk-sec-h">
            <b>${icH('books')} หนังสือเรียน HSK (VOL. 15 · 新HSK教程)</b>
            <span>${courseItems.length} เล่มพร้อมส่งออก</span>
          </div>
          ${courseItems.length
            ? `<div class="pk-list">${courseItems.map(rowTpl).join('')}</div>`
            : `<p class="pk-empty">ยังไม่มีแพ็กหนังสือเรียน HSK ในเครื่อง — นำเข้าไฟล์ .limupack ด้านบนเพื่อใช้งานออฟไลน์</p>`}
        </div>

        <div class="pk-sec">
          <div class="pk-sec-h">
            <b>${icH('grad')} หนังสือสอบ & ข้อสอบจำลอง (VOL. 17 · 真题模考)</b>
            <span>${examItems.length} ชุดพร้อมส่งออก${totalBytes ? ` · เก็บในเครื่อง ${escH(fmtBytes(totalBytes))}` : ''}</span>
          </div>
          ${examItems.length
            ? `<div class="pk-list">${examItems.map(rowTpl).join('')}</div>`
            : `<p class="pk-empty">ยังไม่มีแพ็กข้อสอบในเครื่อง — นำเข้าไฟล์ .limupack ด้านบนเพื่อเปิดใช้งาน</p>`}
        </div>
        ${fileProtoWarn}
      ` : ''}

      <div class="pk-sec">
        <div class="pk-sec-h">
          <b>${icH('save')} ข้อมูลการเรียน & คู่มืออ้างอิง (.json · ส่งออกได้ทันที)</b>
        </div>
        <div class="pk-list">
          <div class="pk-item">
            <div class="pk-item-l">
              <div class="pk-item-t">สำรองความก้าวหน้า & การตั้งค่าทั้งหมด</div>
              <small>สถิติการเรียน ดาว คำศัพท์ ประวัติสอบ และการตั้งค่า (นำเข้าย้อนกลับจาก v1–v6 ได้)</small>
            </div>
            <div class="pk-item-r">
              <button type="button" class="btn sm" id="sExport" data-pk-json="backup">${icH('down')} ส่งออก .json</button>
              <button type="button" class="btn sm" id="sImport" data-pk-pick-json="1">${icH('up')} นำเข้า .json</button>
            </div>
          </div>
          <div class="pk-item">
            <div class="pk-item-l">
              <div class="pk-item-t">คำศัพท์ของฉัน (My Words)</div>
              <small>รายการคำศัพท์ที่เพิ่มเองทั้งหมด (${myWordsN} คำ)</small>
            </div>
            <div class="pk-item-r">
              <button type="button" class="btn sm" data-pk-json="mywords">${icH('down')} ส่งออก .json</button>
            </div>
          </div>
          ${!gated ? `
            <div class="pk-item">
              <div class="pk-item-l">
                <div class="pk-item-t">ข้อกำหนดการสอบ HSK 3.0 (VOL. 16 · <span class="hz" lang="zh-Hans">考试大纲</span>)</div>
                <small>ข้อมูลโครงสร้างข้อสอบ ภารกิจ Can-Do และหัวข้อสื่อสารครบระดับ 1–9</small>
              </div>
              <div class="pk-item-r">
                <button type="button" class="btn sm" data-pk-json="hskspec">${icH('down')} ส่งออก .json</button>
                <a class="btn sm" href="#/book/hskspec">${icH('book')} เปิด</a>
              </div>
            </div>
            <div class="pk-item">
              <div class="pk-item-l">
                <div class="pk-item-t">ประวัติคะแนนสอบ & สมุดข้อผิด (<span class="hz" lang="zh-Hans">错题本</span>)</div>
                <small>บันทึกผลสอบทุกชุด (${examHistN} รอบที่บันทึกไว้) และรายการข้อปักธง</small>
              </div>
              <div class="pk-item-r">
                <button type="button" class="btn sm" data-pk-json="examhist">${icH('down')} ส่งออก .json</button>
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    </div>`;
  }

  function bindSettings() {
    const card = document.getElementById('sPackCard');
    if (!card || hubWired) return;
    hubWired = true;

    card.addEventListener('click', async e => {
      if (e.target.closest('[data-pk-pick]')) {
        const inp = document.getElementById('sPackFile');
        if (inp) { inp.value = ''; inp.click(); }
        return;
      }
      if (e.target.closest('[data-pk-pick-json]')) {
        const inp = document.getElementById('sImportFile');
        if (inp) { inp.value = ''; inp.click(); }
        return;
      }
      const expBtn = e.target.closest('[data-pk-exp]');
      if (expBtn) {
        const [kind, id] = expBtn.dataset.pkExp.split(':');
        await handleExportItem(kind, id);
        return;
      }
      const jsonBtn = e.target.closest('[data-pk-json]');
      if (jsonBtn) {
        await handleExportJson(jsonBtn.dataset.pkJson);
        return;
      }
      const delBtn = e.target.closest('[data-pk-del]');
      if (delBtn) {
        const [kind, id] = delBtn.dataset.pkDel.split(':');
        const ok = typeof confirmDlg === 'function'
          ? await confirmDlg('ลบแพ็กออกจากเครื่องนี้?', 'ไฟล์เนื้อหาและเสียงของแพ็กนี้จะถูกลบออกจากหน่วยความจำในเครื่อง (ประวัติการเรียนและคะแนนสอบจะยังอยู่ครบ และนำเข้าใหม่ได้ทุกเมื่อ)', 'ลบแพ็ก', true)
          : true;
        if (!ok) return;
        await remove(kind, id);
        if (kind === 'exam' && window.OFFY_EXAM && window.OFFY_EXAM[id]) delete window.OFFY_EXAM[id];
        if (kind === 'course' && window.OFFY_COURSE && window.OFFY_COURSE[id]) delete window.OFFY_COURSE[id];
        await refreshAllModules();
        if (typeof toast === 'function') toast('ลบแพ็กออกจากเครื่องเรียบร้อยแล้ว', { icon: 'check', ms: 2600 });
      }
    });

    card.addEventListener('change', e => {
      if (e.target && e.target.id === 'sPackFile' && e.target.files && e.target.files.length) {
        handleUnifiedFiles(e.target.files);
      }
    });

    card.addEventListener('dragover', e => {
      const dz = e.target.closest('#sPackDrop');
      if (!dz) return;
      e.preventDefault();
      dz.classList.add('dragover');
    });
    card.addEventListener('dragleave', e => {
      const dz = e.target.closest('#sPackDrop');
      if (dz && !dz.contains(e.relatedTarget)) dz.classList.remove('dragover');
    });
    card.addEventListener('drop', e => {
      const dz = e.target.closest('#sPackDrop');
      if (!dz) return;
      e.preventDefault();
      dz.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        handleUnifiedFiles(e.dataTransfer.files);
      }
    });
  }

  function goToSettingsHub() {
    if (typeof Router !== 'undefined' && Router.go) Router.go('/settings');
    else location.hash = '#/settings';
    setTimeout(() => {
      const card = document.getElementById('sPackCard');
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.remove('pk-flash'); void card.offsetWidth; card.classList.add('pk-flash');
      }
    }, 120);
  }

  return {
    importFile, list, load, remove,
    buildBlob, exportStored, exportFromLocal, downloadBlob,
    collectMediaPaths, fmtBytes, MAGIC,
    renderSettingsHub, bindSettings, goToSettingsHub
  };
})();
