'use strict';
/* =====================================================================
   Library of Limu · Cross-OS Offline Pack & Easy Transfer Engine (js/pack.js v3)
   Binary Formats (100% backward compatible, zero external dependencies):
     1) Single Pack (LIMUPK01):
        [0..7]        ASCII Magic "LIMUPK01"
        [8..11]       uint32 LE manifest byte length (M)
        [12..12+M-1]  UTF-8 JSON manifest { v, kind, id, ..., data, files[] }
        [12+M..]      Raw binary media bytes (MP3 / JPEG / WebP)
     2) Multi-Pack Bundle (LIMUBDL1 — all books & exams in 1 file!):
        [0..7]        ASCII Magic "LIMUBDL1"
        [8..11]       uint32 LE pack count (N)
        [12..]        N records of [uint32 LE byteLen][raw LIMUPK01 bytes]
   Transfer Channels (Option 1 + Option 2 Combined):
     - Offline: Bundle All (1 file), Native Web Share (AirDrop / LINE),
                Global Drag & Drop anywhere in the app
     - Cloud:   Supabase Private Vault (20 MB automatic chunking -> works
                for 68 MB+ exam packs & bundles under 50 MB object limits!)
                with 6-char Transfer Code, Real ISO 18004 Scannable QR Code,
                and 1-Click Magic Install Link (?pack=CODE) + Direct URL import
   Zero Emojis (inline SVGs only) · iOS/iPadOS Safari PWA safe · Light & Dark
   ===================================================================== */
window.LimuPack = (function () {
  const DB_NAME = 'limu_packs_v1';
  const DB_VER = 1;
  const MAGIC = 'LIMUPK01';
  const BUNDLE_MAGIC = 'LIMUBDL1';
  const MEDIA_RE = /^(?:audio|data)\/.+\.(?:mp3|wav|m4a|ogg|jpg|jpeg|png|webp)$/i;

  const BUCKET = 'limu-packs';
  const PUBLIC_APP_URL = 'https://semiaof.github.io/offy/';
  const CHUNK_BYTES = 8 * 1024 * 1024; // 8 MB per chunk (VPN & mobile-friendly, well under 50 MB limit)
  const XHR_TIMEOUT_MS = 90000;
  const DROP_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
  const DROPS_LS_KEY = 'limu.cloudDrops.v1';
  const PENDING_SS_KEY = 'limu.pendingPack';
  const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const VAULT_PATH = 'packs/offy-books.limupack', VAULT_FILE = 'offy-books.limupack';
  const VAULT_TITLE = 'ชั้นหนังสือหลัก · 14 เล่ม', VAULT_SUB = 'VOL. 01–07 · 10–14 · 16 · 18 (ไม่รวม VOL. 15 · 17 · 19 · 20 · 21 ที่ส่งแยกด้านล่าง)';
  const IS_HTTP_LOCAL = /^https?:$/.test(location.protocol) && /^(localhost|127\.0\.0\.1|::1)$/.test(location.hostname);
  const IS_ANY_LOCAL = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|::1|192\.168\.|10\.|100\.)/.test(location.hostname);

  let _dbPromise = null;
  let _vaultUpdated = false;
  const _urlCache = new Map(); // blobKey -> objectURL

  /* ---------- Hand-Crafted Inline SVG Icons (Zero Emojis!) ---------- */
  const SVGS = {
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
    cloudUp: '<path d="M12 16V8m0 0l-3 3m3-3l3 3"/><path d="M20 16.6A4.5 4.5 0 0017.5 8h-1.1A7 7 0 104 14.9"/>',
    cloudDown: '<path d="M12 9v8m0 0l-3-3m3 3l3-3"/><path d="M20 16.6A4.5 4.5 0 0017.5 8h-1.1A7 7 0 104 14.9"/>',
    qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2"/>',
    link: '<path d="M10 13a5 5 0 007.54.54l2-2a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-2 2a5 5 0 007.07 7.07l1.71-1.71"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>',
    pkg: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>'
  };
  const pkSvg = (name, cls) => `<svg class="ic pk-ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVGS[name] || ''}</svg>`;

  /* =====================================================================
     1. REAL ISO/IEC 18004 SCANNABLE QR CODE GENERATOR (Byte Mode · ECC-L)
     Supports Versions 1–8 (up to 192 UTF-8 bytes) — scannable by iOS/Android
     ===================================================================== */
  const QRGen = (function () {
    // GF(256) tables with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
    const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x; LOG[x] = i;
      x <<= 1; if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
    const mul = (a, b) => (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];

    function rsGenPoly(deg) {
      let p = [1];
      for (let i = 0; i < deg; i++) {
        const next = new Array(p.length + 1).fill(0);
        const root = EXP[i];
        for (let j = 0; j < p.length; j++) {
          next[j] ^= p[j];
          next[j + 1] ^= mul(p[j], root);
        }
        p = next;
      }
      return p;
    }

    function rsEncode(data, ecLen) {
      const gen = rsGenPoly(ecLen);
      const rem = new Uint8Array(ecLen);
      for (let i = 0; i < data.length; i++) {
        const f = data[i] ^ rem[0];
        for (let j = 0; j < ecLen - 1; j++) rem[j] = rem[j + 1] ^ mul(gen[j + 1], f);
        rem[ecLen - 1] = mul(gen[ecLen], f);
      }
      return rem;
    }

    // ECC Level L table for Versions 1..8: [totalDataCW, ecPerBlock, [[numBlocks, dataCWPerBlock], ...], alignCenters]
    const SPEC = [
      null,
      [19,  7,  [[1, 19]],           []],
      [34,  10, [[1, 34]],           [6, 18]],
      [55,  15, [[1, 55]],           [6, 22]],
      [80,  20, [[1, 80]],           [6, 26]],
      [108, 26, [[1, 108]],          [6, 30]],
      [136, 18, [[2, 68]],           [6, 34]],
      [156, 20, [[2, 78]],           [6, 22, 38]],
      [194, 24, [[2, 97]],           [6, 24, 42]]
    ];

    function bchFormat(fmt5) {
      let d = fmt5 << 10;
      for (let i = 4; i >= 0; i--) if ((d >> (i + 10)) & 1) d ^= 0x537 << i;
      return ((fmt5 << 10) | d) ^ 0x5412;
    }

    function bchVersion(ver) {
      let d = ver << 12;
      for (let i = 5; i >= 0; i--) if ((d >> (i + 12)) & 1) d ^= 0x1f25 << i;
      return (ver << 12) | d;
    }

    function buildMatrix(text) {
      const bytes = new TextEncoder().encode(String(text || ''));
      let ver = 0;
      for (let v = 1; v < SPEC.length; v++) {
        // 4 bits mode + 8 bits len + bytes*8 + 4 bits terminator <= totalDataCW*8
        if (bytes.length + 2 <= SPEC[v][0]) { ver = v; break; }
      }
      if (!ver) return null;

      const [totalData, ecLen, groups, aligns] = SPEC[ver];
      const bits = [];
      const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
      pushBits(0b0100, 4); // Byte mode
      pushBits(bytes.length, 8);
      for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
      const capBits = totalData * 8;
      for (let i = 0; i < 4 && bits.length < capBits; i++) bits.push(0);
      while (bits.length % 8) bits.push(0);

      const dataCW = [];
      for (let i = 0; i < bits.length; i += 8) {
        let b = 0;
        for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
        dataCW.push(b);
      }
      const pads = [0xec, 0x11];
      for (let i = 0; dataCW.length < totalData; i++) dataCW.push(pads[i & 1]);

      // Split into RS blocks & interleave
      const dBlocks = [], eBlocks = [];
      let pos = 0;
      for (const [cnt, len] of groups) {
        for (let b = 0; b < cnt; b++) {
          const blk = dataCW.slice(pos, pos + len);
          pos += len;
          dBlocks.push(blk);
          eBlocks.push(rsEncode(blk, ecLen));
        }
      }
      const codewords = [];
      const maxD = Math.max(...dBlocks.map(b => b.length));
      for (let i = 0; i < maxD; i++) for (const b of dBlocks) if (i < b.length) codewords.push(b[i]);
      for (let i = 0; i < ecLen; i++) for (const e of eBlocks) codewords.push(e[i]);

      const N = ver * 4 + 17;
      const mat = Array.from({ length: N }, () => new Uint8Array(N));
      const fn = Array.from({ length: N }, () => new Uint8Array(N));

      const setFn = (r, c, v) => {
        if (r < 0 || r >= N || c < 0 || c >= N) return;
        mat[r][c] = v ? 1 : 0;
        fn[r][c] = 1;
      };
      const finder = (r0, c0) => {
        for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
          const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const dark = inside && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setFn(r0 + r, c0 + c, dark);
        }
      };
      finder(0, 0); finder(0, N - 7); finder(N - 7, 0);

      // Alignment patterns
      for (let i = 0; i < aligns.length; i++) {
        for (let j = 0; j < aligns.length; j++) {
          const r0 = aligns[i], c0 = aligns[j];
          if (fn[r0][c0]) continue;
          for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFn(r0 + dr, c0 + dc, dark);
          }
        }
      }
      // Timing patterns
      for (let i = 8; i < N - 8; i++) {
        setFn(6, i, (i & 1) === 0);
        setFn(i, 6, (i & 1) === 0);
      }
      // Dark module & reserve format info areas
      setFn(4 * ver + 9, 8, 1);
      for (let i = 0; i < 9; i++) {
        if (!fn[8][i]) setFn(8, i, 0);
        if (!fn[i][8]) setFn(i, 8, 0);
      }
      for (let i = 0; i < 8; i++) {
        setFn(8, N - 1 - i, 0);
        setFn(N - 1 - i, 8, 0);
      }
      // Version info for Version >= 7
      if (ver >= 7) {
        const vb = bchVersion(ver);
        for (let i = 0; i < 18; i++) {
          const bit = (vb >> i) & 1;
          const r = Math.floor(i / 3), c = N - 11 + (i % 3);
          setFn(r, c, bit);
          setFn(c, r, bit);
        }
      }

      // Place data bits in upward/downward 2-column zigzag
      let bitIdx = 0;
      const totalBits = codewords.length * 8;
      for (let right = N - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        const upward = (((N - 1 - (right > 6 ? right : right + 1)) >> 1) & 1) === 0;
        for (let step = 0; step < N; step++) {
          const r = upward ? N - 1 - step : step;
          for (let dx = 0; dx < 2; dx++) {
            const c = right - dx;
            if (fn[r][c]) continue;
            let b = 0;
            if (bitIdx < totalBits) {
              b = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            mat[r][c] = b;
          }
        }
      }

      const maskCond = (m, r, c) => {
        switch (m) {
          case 0: return ((r + c) & 1) === 0;
          case 1: return (r & 1) === 0;
          case 2: return c % 3 === 0;
          case 3: return (r + c) % 3 === 0;
          case 4: return (((r >> 1) + Math.floor(c / 3)) & 1) === 0;
          case 5: return ((r * c) & 1) + ((r * c) % 3) === 0;
          case 6: return ((((r * c) & 1) + ((r * c) % 3)) & 1) === 0;
          default: return ((((r + c) & 1) + ((r * c) % 3)) & 1) === 0;
        }
      };

      const applyMaskAndFormat = m => {
        const g = mat.map(row => new Uint8Array(row));
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          if (!fn[r][c] && maskCond(m, r, c)) g[r][c] ^= 1;
        }
        // ECC-L indicator = 01
        const fmt = bchFormat((0b01 << 3) | m);
        for (let i = 0; i <= 5; i++) g[8][i] = (fmt >> (14 - i)) & 1;
        g[8][7] = (fmt >> 8) & 1;
        g[8][8] = (fmt >> 7) & 1;
        g[7][8] = (fmt >> 6) & 1;
        for (let i = 0; i <= 5; i++) g[5 - i][8] = (fmt >> (5 - i)) & 1;
        for (let i = 0; i <= 7; i++) g[8][N - 1 - i] = (fmt >> i) & 1;
        for (let i = 0; i <= 6; i++) g[N - 1 - i][8] = (fmt >> (14 - i)) & 1;
        return g;
      };

      // Choose best mask via simple run + balance penalty
      let best = null, bestScore = Infinity;
      for (let m = 0; m < 8; m++) {
        const g = applyMaskAndFormat(m);
        let pen = 0, dark = 0;
        for (let r = 0; r < N; r++) {
          let runR = 1, runC = 1;
          for (let c = 0; c < N; c++) {
            dark += g[r][c];
            if (c > 0) {
              if (g[r][c] === g[r][c - 1]) { runR++; if (runR === 5) pen += 3; else if (runR > 5) pen += 1; }
              else runR = 1;
              if (g[c][r] === g[c - 1][r]) { runC++; if (runC === 5) pen += 3; else if (runC > 5) pen += 1; }
              else runC = 1;
            }
            if (r > 0 && c > 0 && g[r][c] === g[r - 1][c] && g[r][c] === g[r][c - 1] && g[r][c] === g[r - 1][c - 1]) pen += 3;
          }
        }
        pen += Math.floor(Math.abs((dark * 100) / (N * N) - 50) / 5) * 10;
        if (pen < bestScore) { bestScore = pen; best = g; }
      }
      return best;
    }

    function svg(text, size = 200) {
      const g = buildMatrix(text);
      if (!g) return '';
      const N = g.length, pad = 4, dim = N + pad * 2;
      let d = '';
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (g[r][c]) d += `M${c + pad},${r + pad}h1v1h-1z`;
        }
      }
      return `<svg class="pk-qr-svg" viewBox="0 0 ${dim} ${dim}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="100%" height="100%" rx="3" fill="#ffffff"/><path d="${d}" fill="#141619"/></svg>`;
    }

    return { buildMatrix, svg };
  })();

  /* =====================================================================
     2. INDEXEDDB STORAGE ENGINE (iOS Safari Safe — Zero Awaits Inside Tx)
     ===================================================================== */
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

  function collectMediaPaths(data) {
    const found = new Set();
    const walk = v => {
      if (!v) return;
      if (typeof v === 'string') { if (MEDIA_RE.test(v)) found.add(v); return; }
      if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) walk(v[i]); return; }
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
      for (let i = 0; i < keys.length; i++) obj[keys[i]] = swapMediaPaths(obj[keys[i]], urlMap);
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

  /* =====================================================================
     3. BINARY ENCODER / DECODER (Single LIMUPK01 & Multi-Pack LIMUBDL1)
     ===================================================================== */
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
    for (let i = 0; i < entries.length; i++) if (entries[i].buf) parts.push(entries[i].buf);
    return new Blob(parts, { type: 'application/octet-stream' });
  }

  function buildBundleBlob(packBlobs) {
    const listB = Array.isArray(packBlobs) ? packBlobs.filter(Boolean) : [];
    const head = new ArrayBuffer(12);
    const u8 = new Uint8Array(head);
    for (let i = 0; i < 8; i++) u8[i] = BUNDLE_MAGIC.charCodeAt(i);
    new DataView(head).setUint32(8, listB.length, true);
    const parts = [head];
    for (let i = 0; i < listB.length; i++) {
      const lenBuf = new ArrayBuffer(4);
      new DataView(lenBuf).setUint32(0, listB[i].size, true);
      parts.push(lenBuf, listB[i]);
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

  function canShareFiles() {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false;
      const probe = new File([new Uint8Array(4)], 'probe.limupack', { type: 'application/octet-stream' });
      return navigator.canShare({ files: [probe] });
    } catch (e) {
      return false;
    }
  }

  async function shareOrDownload(blob, filename, title) {
    if (canShareFiles()) {
      try {
        const file = new File([blob], filename, { type: 'application/octet-stream' });
        await navigator.share({
          files: [file],
          title: title || 'Library of Limu · Pack',
          text: 'ไฟล์แพ็กหนังสือ Library of Limu (.limupack) — เปิดในแอปเพื่อนำเข้าได้ทันที'
        });
        return { shared: true, cancelled: false, needsGesture: false };
      } catch (err) {
        if (err && err.name === 'AbortError') return { shared: false, cancelled: true, needsGesture: false };
        if (err && err.name === 'NotAllowedError') return { shared: false, cancelled: false, needsGesture: true };
      }
    }
    downloadBlob(blob, filename);
    return { shared: false, cancelled: false, needsGesture: false };
  }

  /* Import a single LIMUPK01 Blob/File slice into IndexedDB */
  async function importSingleBlob(blob, displayName, onProgress) {
    if (!blob || blob.size < 16) throw new Error('ไฟล์ขนาดเล็กเกินไปหรือไม่ใช่ไฟล์ .limupack');
    if (onProgress) onProgress(5, `กำลังตรวจสอบ ${displayName}...`);

    const headBuf = await blob.slice(0, 12).arrayBuffer();
    const magic = String.fromCharCode(...new Uint8Array(headBuf).slice(0, 8));
    if (magic !== MAGIC) throw new Error(`ไฟล์ "${displayName}" ไม่ใช่แพ็ก Library of Limu (.limupack)`);

    const manifestLen = new DataView(headBuf).getUint32(8, true);
    if (!manifestLen || 12 + manifestLen > blob.size) throw new Error(`ไฟล์ "${displayName}" เสียหายหรือไม่สมบูรณ์`);

    if (onProgress) onProgress(15, 'กำลังอ่านข้อมูลแพ็ก...');
    const manBuf = await blob.slice(12, 12 + manifestLen).arrayBuffer();
    const manifest = JSON.parse(new TextDecoder('utf-8').decode(manBuf));
    if (!manifest || !manifest.kind || !manifest.id || !manifest.data) {
      throw new Error(`ข้อมูลภายในไฟล์ "${displayName}" ไม่ครบถ้วน`);
    }

    const baseOffset = 12 + manifestLen;
    const files = Array.isArray(manifest.files) ? manifest.files : [];
    const packKey = `${manifest.kind}:${manifest.id}`;

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const start = baseOffset + (f.offset || 0);
      const end = start + (f.size || 0);
      if (start < baseOffset || end > blob.size) throw new Error(`ไฟล์สื่อ "${f.path}" ในแพ็กไม่สมบูรณ์`);
    }

    const db = await openDB();
    const prevRec = await runTx(db, ['packs'], 'readonly', tx => {
      const r = tx.objectStore('packs').get(packKey);
      return () => r.result;
    });
    const oldPaths = (prevRec && prevRec.filePaths) || [];
    const newPathSet = new Set(files.map(f => f.path));

    revokeForPack(packKey);

    // Write media blobs in small batches (~8 MB or 64 files per tx) so large packs like VOL.21 (~78 MB) import safely on iOS/iPadOS Safari
    const BATCH_BYTES = 8 * 1024 * 1024;
    const BATCH_COUNT = 64;
    let batch = [];
    let batchBytes = 0;
    const flushBatch = async () => {
      if (!batch.length) return;
      const toWrite = batch;
      batch = [];
      batchBytes = 0;
      await runTx(db, ['blobs'], 'readwrite', tx => {
        const bStore = tx.objectStore('blobs');
        toWrite.forEach(e => bStore.put(e.val, e.key));
      });
    };

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const start = baseOffset + (f.offset || 0);
      const end = start + (f.size || 0);
      const buf = await blob.slice(start, end).arrayBuffer();
      batch.push({ key: `${packKey}::${f.path}`, val: { buf, mime: f.mime || guessMime(f.path) } });
      batchBytes += buf.byteLength;
      if (batch.length >= BATCH_COUNT || batchBytes >= BATCH_BYTES) {
        await flushBatch();
      }
      if (onProgress) {
        const pct = 20 + Math.round(((i + 1) / Math.max(1, files.length)) * 72);
        onProgress(pct, `กำลังบันทึกไฟล์สื่อ (${i + 1}/${files.length})...`);
      }
    }
    await flushBatch();

    if (onProgress) onProgress(95, 'กำลังบันทึกข้อมูลแพ็ก...');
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
      totalBytes: blob.size,
      importedAt: Date.now(),
      data: manifest.data
    };

    await runTx(db, ['packs', 'blobs'], 'readwrite', tx => {
      const pStore = tx.objectStore('packs');
      const bStore = tx.objectStore('blobs');
      oldPaths.forEach(p => { if (!newPathSet.has(p)) bStore.delete(`${packKey}::${p}`); });
      pStore.put(record);
    });

    // Importing the real VOL.21 pack (course:hsk4b) supersedes the obsolete lesson-11 prototype (course:hsk4b1)
    if (manifest.kind === 'course' && manifest.id === 'hsk4b') {
      remove('course', 'hsk4b1').catch(() => {});
    }

    if (manifest.kind === 'vault' && manifest.id === 'books') _vaultUpdated = true;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if (onProgress) onProgress(100, 'นำเข้าเสร็จสมบูรณ์');
    return record;
  }

  /* Universal importer: auto-detects Single Pack (LIMUPK01) OR Multi-Pack Bundle (LIMUBDL1) */
  async function importFile(file, onProgress) {
    if (!file || file.size < 16) throw new Error('ไฟล์ขนาดเล็กเกินไปหรือไม่ใช่ไฟล์ .limupack');
    const name = file.name || 'pack.limupack';
    const headBuf = await file.slice(0, 12).arrayBuffer();
    const magic = String.fromCharCode(...new Uint8Array(headBuf).slice(0, 8));

    if (magic === MAGIC) {
      return importSingleBlob(file, name, onProgress);
    }

    if (magic === BUNDLE_MAGIC) {
      const count = new DataView(headBuf).getUint32(8, true);
      if (!count || count > 200) throw new Error(`ไฟล์รวม "${name}" เสียหายหรือไม่สมบูรณ์`);
      const records = [];
      let pos = 12;
      for (let i = 0; i < count; i++) {
        if (pos + 4 > file.size) throw new Error(`ไฟล์รวม "${name}" ขาดหายที่ชุดที่ ${i + 1}`);
        const lenBuf = await file.slice(pos, pos + 4).arrayBuffer();
        const byteLen = new DataView(lenBuf).getUint32(0, true);
        pos += 4;
        if (!byteLen || pos + byteLen > file.size) throw new Error(`ข้อมูลชุดที่ ${i + 1} ในไฟล์รวมไม่สมบูรณ์`);
        const slice = file.slice(pos, pos + byteLen);
        pos += byteLen;
        const rec = await importSingleBlob(slice, `${name} [${i + 1}/${count}]`, (p, m) => {
          if (onProgress) {
            const tot = Math.round(((i + p / 100) / count) * 100);
            onProgress(tot, `ชุดที่ ${i + 1}/${count}: ${m}`);
          }
        });
        records.push(rec);
      }
      return { bundle: true, count: records.length, records };
    }

    throw new Error(`ไฟล์ "${name}" ไม่ใช่แพ็ก Library of Limu (.limupack) ที่ถูกต้อง`);
  }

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
        if (_urlCache.has(bKey)) { urlMap[p] = _urlCache.get(bKey); return; }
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

  /* Build a .limupack Blob from IndexedDB without downloading */
  async function buildStoredBlob(kind, id, onProgress) {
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
    const filename = record.kind === 'vault' ? VAULT_FILE : `${record.kind === 'course' ? record.id + '_course' : record.id}.limupack`;
    return {
      blob, filename, title: record.kind === 'vault' ? VAULT_TITLE : (record.titleZh || record.id),
      bytes: blob.size, mediaCount: entries.length, skippedMedia: 0, fileProtoBlocked: false
    };
  }

  /* Build a .limupack Blob from Local Course/Exam files (NEVER silently outputs hollow audio-less packs!) */
  async function buildLocalBlob(meta, data, onProgress, op) {
    if (!data) throw new Error('ยังไม่ได้โหลดข้อมูลของชุดนี้');
    const paths = collectMediaPaths(data);
    const entries = [];
    const failedPaths = [];

    for (let i = 0; i < paths.length; i++) {
      checkAborted(op);
      const p = paths[i];
      if (onProgress) onProgress(10 + Math.round((i / Math.max(1, paths.length)) * 75), `กำลังรวมไฟล์สื่อ (${i + 1}/${paths.length})...`);
      try {
        const res = await fetch(p, { cache: 'no-cache' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const buf = await res.arrayBuffer();
        if (!buf || !buf.byteLength) throw new Error('Empty file');
        entries.push({ path: p, mime: guessMime(p), buf });
      } catch (err) {
        failedPaths.push(p);
      }
    }

    if (failedPaths.length > 0) {
      if (location.protocol === 'file:') {
        throw new Error(`เปิดผ่าน file:// เบราว์เซอร์บล็อกการอ่านไฟล์เสียง/รูป (${failedPaths.length}/${paths.length} ไฟล์) — ดับเบิลคลิกไฟล์ ส่งหนังสือ.bat ในโฟลเดอร์แอป แล้วส่งจากหน้าที่เปิดขึ้นมา เพื่อส่งออกให้ครบทั้งเสียงและรูป`);
      }
      throw new Error(`โหลดไฟล์สื่อไม่สำเร็จ ${failedPaths.length}/${paths.length} ไฟล์ (เช่น ${failedPaths[0]}) — ตรวจสอบว่าเซิร์ฟเวอร์ localhost ยังเปิดอยู่หรือไม่`);
    }

    if (onProgress) onProgress(90, 'กำลังแพ็กไฟล์ .limupack...');
    const blob = buildBlob(meta, data, entries);
    const filename = `${meta.kind === 'course' ? meta.id + '_course' : meta.id}.limupack`;
    return {
      blob, filename, title: meta.titleZh || meta.id,
      bytes: blob.size, mediaCount: entries.length, skippedMedia: 0, fileProtoBlocked: false
    };
  }

  async function exportStored(kind, id, onProgress) {
    const res = await buildStoredBlob(kind, id, onProgress);
    downloadBlob(res.blob, res.filename);
    if (onProgress) onProgress(100, 'ส่งออกเสร็จสมบูรณ์');
    return res;
  }

  async function exportFromLocal(meta, data, onProgress) {
    const res = await buildLocalBlob(meta, data, onProgress);
    downloadBlob(res.blob, res.filename);
    if (onProgress) onProgress(100, 'ส่งออกเสร็จสมบูรณ์');
    return res;
  }

  /* The main shelf (VOL. 01–07, 10–14, 16, 18, js/vault.js) is one file built by tools/build_books_pack.py.
     On the owner's machine it is read from disk as it is; on a friend's device from the copy they imported. */
  async function resolveVaultBlob(hasStored, onProgress, op) {
    const fromDisk = async () => {
      if (onProgress) onProgress(10, 'กำลังอ่านไฟล์ชั้นหนังสือ...');
      let res;
      try { res = await fetch(VAULT_PATH, { cache: 'no-cache' }); } catch (e) { res = null; }
      checkAborted(op);
      if (!res || !res.ok) return null;
      const blob = await res.blob();
      const head = await blob.slice(0, 8).arrayBuffer();
      if (blob.size < 16 || String.fromCharCode(...new Uint8Array(head)) !== MAGIC) return null;
      if (onProgress) onProgress(100, 'พร้อมส่ง');
      return { blob, filename: VAULT_FILE, title: VAULT_TITLE, bytes: blob.size, mediaCount: 0, skippedMedia: 0, fileProtoBlocked: false };
    };
    const local = typeof Vault !== 'undefined' && Vault.LOCAL;
    if (local && location.protocol !== 'file:') { const r = await fromDisk(); if (r) return r; }
    if (hasStored) {
      const r = await buildStoredBlob('vault', 'books', onProgress);
      return { ...r, filename: VAULT_FILE, title: VAULT_TITLE };
    }
    if (location.protocol === 'file:') {
      throw new Error('เปิดแอปผ่าน file:// เบราว์เซอร์ไม่ให้อ่านไฟล์ชั้นหนังสือ — ดับเบิลคลิกไฟล์ ส่งหนังสือ.bat ในโฟลเดอร์แอป แล้วส่งจากหน้าที่เปิดขึ้นมา หรือส่งไฟล์ packs/offy-books.limupack ให้เพื่อนโดยตรง');
    }
    throw new Error('ไม่พบไฟล์ชั้นหนังสือ (packs/offy-books.limupack) — สร้างด้วย python tools/build_books_pack.py แล้วลองใหม่');
  }

  async function resolvePackBlob(kind, id, onProgress, op) {
    const stored = await list(kind);
    const hasStored = stored.some(x => x.id === id);
    if (kind === 'vault') return resolveVaultBlob(hasStored, onProgress, op);

    // On http://127.0.0.1 / localhost, prefer fresh local disk sources so newly updated books ALWAYS export fresh!
    const tryLocalFirst = async () => {
      if (kind === 'course') {
        const api = window.OFFY_COURSE_API;
        const cat = api && api.listCatalog().find(c => c.key === id);
        if (!cat || !cat.src) return null;
        if (onProgress) onProgress(8, `กำลังโหลดข้อมูลล่าสุด ${cat.zh}...`);
        // (the data already loaded is used as it is: dropping it to reload never worked, the script loader runs each file once, so the export failed with 'cannot load')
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
          tags: [cat.title, cat.sub, 'เสียงแท้'],
          ...(cat.meta || {})
        };
        return buildLocalBlob(meta, data, onProgress, op);
      }
      if (kind === 'exam') {
        const api = window.OFFY_EXAM_API;
        const cat = api && api.listCatalog().find(c => c.id === id);
        if (!cat || !cat.src || !cat.localReady) return null;
        if (onProgress) onProgress(8, `กำลังโหลดข้อมูลล่าสุด ${cat.zh}...`);
        // (as above: the loaded data is used as it is)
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
        return buildLocalBlob(meta, data, onProgress, op);
      }
      return null;
    };

    if (IS_HTTP_LOCAL) {
      const localRes = await tryLocalFirst();
      if (localRes) return localRes;
    }
    if (hasStored) return buildStoredBlob(kind, id, onProgress);
    const fallbackLocal = await tryLocalFirst();
    if (fallbackLocal) return fallbackLocal;
    throw new Error('ไม่พบข้อมูลแพ็กนี้ในเครื่อง');
  }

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
     4. CLOUD TRANSFER VAULT (Supabase Storage · 20 MB Chunking · 6-Char Code)
     ===================================================================== */
  function genTransferCode() {
    const arr = new Uint8Array(6);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(arr);
    else for (let i = 0; i < 6; i++) arr[i] = Math.floor(Math.random() * 256);
    let out = '';
    for (let i = 0; i < 6; i++) out += CODE_ALPHABET[arr[i] % CODE_ALPHABET.length];
    return out;
  }

  function normCode(raw) {
    const s = String(raw || '').trim();
    // Extract ?pack=CODE if user pasted a full Magic Link
    const m = /[?&#]pack=([A-Za-z0-9-]{4,12})/.exec(s);
    const cleaned = (m ? m[1] : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
    return /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/.test(cleaned) ? cleaned : '';
  }

  function fmtCode(code) {
    const c = normCode(code) || String(code || '').toUpperCase();
    return c.length === 6 ? `${c.slice(0, 3)}-${c.slice(3)}` : c;
  }

  /* Dedicated Supabase Project #2 (hosts limu-packs Storage + Duel Room, isolated from personal Cloud Sync) */
  const PACK_SUPA_URL = 'https://ojdcwheatjvludlywaaa.supabase.co';
  const PACK_SUPA_KEY = 'sb_publishable_v9wbSBVzGqhZe6WEzp5uvw_XR1VzIKl';

  function getSupaCfg() {
    try {
      const saved = JSON.parse(localStorage.getItem('offy.v6.room_supa') || 'null') || {};
      if (saved.url && saved.key) return { url: saved.url, key: saved.key };
    } catch (e) {}
    return { url: PACK_SUPA_URL, key: PACK_SUPA_KEY };
  }

  function supaHeaders(extra) {
    const cfg = getSupaCfg();
    const h = { apikey: cfg.key, ...(extra || {}) };
    if (cfg.key && cfg.key.startsWith('eyJ')) h.Authorization = `Bearer ${cfg.key}`;
    return h;
  }

  function loadRecentDrops() {
    try {
      const listD = JSON.parse(localStorage.getItem(DROPS_LS_KEY) || '[]');
      const now = Date.now();
      return Array.isArray(listD) ? listD.filter(d => d && d.code && (!d.expiresAt || d.expiresAt > now)) : [];
    } catch (e) { return []; }
  }
  function saveRecentDrops(listD) {
    try { localStorage.setItem(DROPS_LS_KEY, JSON.stringify(listD.slice(0, 12))); } catch (e) {}
  }

  /* Cancellation handle for active cloud/local operations */
  let activeOp = null;
  function createOp() {
    const op = {
      aborted: false,
      xhrs: new Set(),
      abort() {
        if (this.aborted) return;
        this.aborted = true;
        this.xhrs.forEach(x => { try { x.abort(); } catch (e) {} });
        this.xhrs.clear();
      }
    };
    activeOp = op;
    return op;
  }
  function checkAborted(op) {
    if (op && op.aborted) {
      const err = new Error('ยกเลิกรายการแล้ว');
      err.aborted = true;
      throw err;
    }
  }

  /* Always generate a real public HTTPS link so QR codes created on localhost/127.0.0.1 scan cleanly on iPad/iPhone! */
  function magicLinkFor(code) {
    if (/^https?:$/.test(location.protocol) && !IS_ANY_LOCAL) {
      return `${location.origin}${location.pathname}?pack=${code}`;
    }
    return `${PUBLIC_APP_URL}?pack=${code}`;
  }

  function xhrTransfer({ method, url, headers, body, responseType, onProgress, op }) {
    return new Promise((resolve, reject) => {
      if (op && op.aborted) { const e = new Error('ยกเลิกรายการแล้ว'); e.aborted = true; reject(e); return; }
      const xhr = new XMLHttpRequest();
      if (op) op.xhrs.add(xhr);
      const done = () => { if (op) op.xhrs.delete(xhr); };

      xhr.open(method, url, true);
      xhr.timeout = XHR_TIMEOUT_MS;
      if (responseType) xhr.responseType = responseType;
      Object.entries(headers || {}).forEach(([k, v]) => xhr.setRequestHeader(k, v));

      const progTarget = method === 'POST' ? xhr.upload : xhr;
      if (onProgress && progTarget) {
        progTarget.onprogress = e => {
          if (e.lengthComputable) onProgress(e.loaded, e.total);
        };
      }
      xhr.onload = () => {
        done();
        if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.response);
        else {
          let detail = (typeof xhr.response === 'string' ? xhr.response : '') || `HTTP ${xhr.status}`;
          try { const j = JSON.parse(detail); detail = j.message || j.error || detail; } catch (e) {}
          const err = new Error(detail);
          err.status = xhr.status;
          reject(err);
        }
      };
      xhr.onabort = () => { done(); const e = new Error('ยกเลิกรายการแล้ว'); e.aborted = true; reject(e); };
      xhr.ontimeout = () => { done(); reject(new Error('หมดเวลาเชื่อมต่อเซิร์ฟเวอร์ (Timeout) — หากเปิด VPN ลองปิดหรือส่งใหม่อีกครั้ง')); };
      xhr.onerror = () => { done(); reject(new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ต')); };
      xhr.send(body || null);
    });
  }

  async function withRetry(fn, maxAttempts, op, onRetry) {
    let lastErr;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      checkAborted(op);
      try {
        return await fn(attempt);
      } catch (err) {
        lastErr = err;
        if (err && (err.aborted || [400, 401, 403, 404, 413].includes(err.status))) throw err;
        if (attempt < maxAttempts) {
          if (onRetry) onRetry(attempt, maxAttempts);
          await new Promise(r => setTimeout(r, attempt * 1100));
        }
      }
    }
    throw lastErr;
  }

  function isBucketSetupError(err) {
    const msg = String((err && err.message) || '').toLowerCase();
    const st = err && err.status;
    return st === 400 || st === 401 || st === 403 || st === 404
      || /bucket|not found|row-level|policy|unauthorized|forbidden/.test(msg);
  }

  const SUPA_SETUP_SQL = `-- รันครั้งเดียวใน Supabase Dashboard -> SQL Editor
insert into storage.buckets (id, name, public, file_size_limit)
values ('limu-packs', 'limu-packs', true, 52428800)
on conflict (id) do update set public = true, file_size_limit = 52428800;

drop policy if exists "limu_packs_rw" on storage.objects;
create policy "limu_packs_rw" on storage.objects
  for all to anon, authenticated
  using (bucket_id = 'limu-packs')
  with check (bucket_id = 'limu-packs');`;

  async function cloudUploadBlob(blob, info, onProgress, op) {
    const cfg = getSupaCfg();
    if (!cfg.url || !cfg.key) throw new Error('ยังไม่ได้ตั้งค่า Supabase ในแอป');

    const code = genTransferCode();
    const chunks = Math.max(1, Math.ceil(blob.size / CHUNK_BYTES));
    const uploadedPrefixes = [];
    let uploadedBytesBase = 0;

    try {
      for (let i = 0; i < chunks; i++) {
        checkAborted(op);
        const start = i * CHUNK_BYTES;
        const end = Math.min(blob.size, start + CHUNK_BYTES);
        const slice = blob.slice(start, end);
        const partName = `part_${String(i).padStart(3, '0')}.bin`;
        const objPath = `drops/${code}/${partName}`;
        const uploadUrl = `${cfg.url}/storage/v1/object/${BUCKET}/${objPath}`;

        await withRetry(
          () => xhrTransfer({
            method: 'POST',
            url: uploadUrl,
            headers: supaHeaders({ 'Content-Type': 'application/octet-stream', 'x-upsert': 'true' }),
            body: slice,
            op,
            onProgress: (loaded) => {
              if (onProgress) {
                const sent = Math.min(blob.size, uploadedBytesBase + loaded);
                const pct = Math.min(95, Math.round((sent / Math.max(1, blob.size)) * 92) + 3);
                onProgress(pct, `กำลังอัปโหลดส่วนที่ ${i + 1}/${chunks} (${fmtBytes(sent)} / ${fmtBytes(blob.size)})`);
              }
            }
          }),
          3,
          op,
          (att, max) => {
            if (onProgress) onProgress(Math.round((uploadedBytesBase / Math.max(1, blob.size)) * 92) + 3, `เน็ตสะดุด กำลังลองอัปโหลดส่วนที่ ${i + 1}/${chunks} ใหม่ (${att}/${max})...`);
          }
        );

        uploadedPrefixes.push(objPath);
        uploadedBytesBase = end;
      }

      checkAborted(op);
      if (onProgress) onProgress(96, 'กำลังสร้างรหัส 6 หลักและ QR Code...');
      const now = Date.now();
      const meta = {
        v: 1,
        code,
        filename: info.filename || 'pack.limupack',
        title: info.title || 'Library of Limu Pack',
        packCount: info.packCount || 1,
        totalBytes: blob.size,
        chunks,
        chunkSize: CHUNK_BYTES,
        createdAt: now,
        expiresAt: now + DROP_TTL_MS
      };
      const metaPath = `drops/${code}/meta.json`;
      await withRetry(
        () => xhrTransfer({
          method: 'POST',
          url: `${cfg.url}/storage/v1/object/${BUCKET}/${metaPath}`,
          headers: supaHeaders({ 'Content-Type': 'application/json', 'x-upsert': 'true' }),
          body: new Blob([JSON.stringify(meta)], { type: 'application/json' }),
          op
        }),
        3,
        op
      );
      uploadedPrefixes.push(metaPath);

      const recent = loadRecentDrops().filter(d => d.code !== code);
      recent.unshift(meta);
      saveRecentDrops(recent);
      if (onProgress) onProgress(100, 'พร้อมแชร์แล้ว!');
      return meta;
    } catch (err) {
      // Automatic orphan cleanup so partial uploads NEVER waste free Supabase 1 GB storage!
      if (uploadedPrefixes.length) {
        fetch(`${cfg.url}/storage/v1/object/${BUCKET}`, {
          method: 'DELETE',
          headers: supaHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ prefixes: uploadedPrefixes })
        }).catch(() => {});
      }
      throw err;
    }
  }

  async function cloudFetchMeta(code) {
    const cfg = getSupaCfg();
    if (!cfg.url || !cfg.key) throw new Error('ยังไม่ได้ตั้งค่า Supabase ในแอป');
    const c = normCode(code);
    if (!c) throw new Error('รหัสต้องเป็นตัวอักษร/ตัวเลข 6 หลัก (เช่น K7M-4P2)');

    const url = `${cfg.url}/storage/v1/object/public/${BUCKET}/drops/${c}/meta.json?t=${Date.now()}`;
    let res = await fetch(url);
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      res = await fetch(`${cfg.url}/storage/v1/object/${BUCKET}/drops/${c}/meta.json?t=${Date.now()}`, {
        headers: supaHeaders()
      });
    }
    if (!res.ok) {
      const err = new Error(res.status === 404 ? `ไม่พบรหัส ${fmtCode(c)} (อาจหมดอายุหรือถูกลบแล้ว)` : `ดึงข้อมูลไม่สำเร็จ (HTTP ${res.status})`);
      err.status = res.status;
      throw err;
    }
    const meta = await res.json();
    if (meta.expiresAt && meta.expiresAt < Date.now()) {
      throw new Error(`รหัส ${fmtCode(c)} หมดอายุแล้ว (ครบ 7 วัน)`);
    }
    return meta;
  }

  async function cloudDownloadAndImport(code, onProgress, op) {
    const cfg = getSupaCfg();
    const meta = await cloudFetchMeta(code);
    const c = meta.code;
    const chunks = Math.max(1, meta.chunks || 1);
    const parts = [];
    let gotBytesBase = 0;

    for (let i = 0; i < chunks; i++) {
      checkAborted(op);
      const partName = `part_${String(i).padStart(3, '0')}.bin`;
      const pubUrl = `${cfg.url}/storage/v1/object/public/${BUCKET}/drops/${c}/${partName}`;
      const buf = await withRetry(
        () => xhrTransfer({
          method: 'GET',
          url: pubUrl,
          responseType: 'arraybuffer',
          op,
          onProgress: (loaded) => {
            if (onProgress) {
              const got = Math.min(meta.totalBytes || (gotBytesBase + loaded), gotBytesBase + loaded);
              const pct = Math.min(78, Math.round((got / Math.max(1, meta.totalBytes || 1)) * 74) + 4);
              onProgress(pct, `กำลังดาวน์โหลดส่วนที่ ${i + 1}/${chunks} (${fmtBytes(got)} / ${fmtBytes(meta.totalBytes)})`);
            }
          }
        }),
        3,
        op,
        (att, max) => {
          if (onProgress) onProgress(Math.round((gotBytesBase / Math.max(1, meta.totalBytes || 1)) * 74) + 4, `เน็ตสะดุด กำลังโหลดส่วนที่ ${i + 1}/${chunks} ใหม่ (${att}/${max})...`);
        }
      );
      parts.push(buf);
      gotBytesBase += buf.byteLength;
    }

    checkAborted(op);
    const fullBlob = new Blob(parts, { type: 'application/octet-stream' });
    fullBlob.name = meta.filename || `${c}.limupack`;
    const imported = await importFile(fullBlob, (pct, msg) => {
      if (onProgress) onProgress(80 + Math.round(pct * 0.2), msg);
    });
    return { meta, imported };
  }

  async function directUrlDownloadAndImport(urlStr, onProgress, op) {
    const u = String(urlStr || '').trim();
    if (!/^https?:\/\//i.test(u)) throw new Error('ลิงก์ต้องขึ้นต้นด้วย https:// หรือ http://');
    if (onProgress) onProgress(8, 'กำลังดาวน์โหลดไฟล์จากลิงก์...');
    const buf = await withRetry(
      () => xhrTransfer({
        method: 'GET',
        url: u,
        responseType: 'arraybuffer',
        op,
        onProgress: (loaded, total) => {
          if (onProgress && total > 0) {
            onProgress(Math.min(54, Math.round((loaded / total) * 48) + 6), `กำลังดาวน์โหลด (${fmtBytes(loaded)} / ${fmtBytes(total)})`);
          }
        }
      }),
      2,
      op
    );
    const blob = new Blob([buf], { type: 'application/octet-stream' });
    const cleanName = (u.split('/').pop() || 'pack.limupack').split('?')[0];
    blob.name = cleanName || 'pack.limupack';
    const imported = await importFile(blob, (pct, msg) => {
      if (onProgress) onProgress(55 + Math.round(pct * 0.45), msg);
    });
    return { filename: blob.name, bytes: blob.size, imported };
  }

  async function cloudDeleteDrop(code, chunksCount) {
    const cfg = getSupaCfg();
    const c = normCode(code);
    if (!c) return false;
    const prefixes = [`drops/${c}/meta.json`];
    const n = Math.max(1, chunksCount || 1);
    for (let i = 0; i < n; i++) prefixes.push(`drops/${c}/part_${String(i).padStart(3, '0')}.bin`);
    let serverOk = false;
    try {
      const res = await fetch(`${cfg.url}/storage/v1/object/${BUCKET}`, {
        method: 'DELETE',
        headers: supaHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ prefixes })
      });
      serverOk = res.ok;
    } catch (e) {}
    saveRecentDrops(loadRecentDrops().filter(d => d.code !== c));
    return serverOk;
  }

  /* =====================================================================
     5. UNIFIED SETTINGS HUB + MODALS + GLOBAL DRAG & DROP + MAGIC LINK
     ===================================================================== */
  let hubBusy = false;
  let hubPct = 0;
  let hubMsg = '';
  let hubWired = false;
  let globalWired = false;

  const escH = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icH = name => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const isGated = () => document.documentElement.classList.contains('gated');

  function setProgress(pct, msg) {
    hubPct = Math.max(0, Math.min(100, Math.round(pct || 0)));
    hubMsg = msg || '';
    const card = document.getElementById('sPackCard');
    if (card) {
      const bar = card.querySelector('.pk-prog-bar > span');
      const txt = card.querySelector('.pk-prog-txt');
      if (bar) bar.style.width = `${hubPct}%`;
      if (txt) txt.innerHTML = `<span>${escH(hubMsg)}</span><span>${hubPct}%</span>`;
    }
    const fl = document.getElementById('pkFloatProg');
    if (fl) {
      fl.hidden = !hubBusy;
      const fb = fl.querySelector('.pk-prog-bar > span');
      const ft = fl.querySelector('.pk-prog-txt');
      if (fb) fb.style.width = `${hubPct}%`;
      if (ft) ft.innerHTML = `<span>${escH(hubMsg)}</span><span>${hubPct}%</span>`;
    }
  }

  function clearPackCache(rec) {
    if (!rec) return;
    if (rec.bundle && Array.isArray(rec.records)) { rec.records.forEach(clearPackCache); return; }
    if (rec.kind === 'exam' && window.OFFY_EXAM && window.OFFY_EXAM[rec.id]) delete window.OFFY_EXAM[rec.id];
    if (rec.kind === 'course' && window.OFFY_COURSE && window.OFFY_COURSE[rec.id]) delete window.OFFY_COURSE[rec.id];
  }

  async function refreshAllModules() {
    // a books pack (kind 'vault', js/vault.js) was just imported or updated: reload so the fresh book scripts load from it
    if (typeof Vault !== 'undefined' && (!Vault.on || _vaultUpdated)) {
      const got = await list('vault').catch(() => []);
      if (got.some(r => r.id === 'books')) {
        const wasOn = Vault.on && _vaultUpdated;
        _vaultUpdated = false;
        Vault.mark();
        if (typeof toast === 'function') toast(wasOn ? 'อัปเดตหนังสือทั้งชั้นแล้ว กำลังเปิดใหม่...' : 'นำเข้าหนังสือทั้งชั้นแล้ว กำลังเปิดใหม่...', { icon: 'check' });
        setTimeout(() => location.reload(), 900);
        return;
      }
    }
    if (window.OFFY_EXAM_API && typeof window.OFFY_EXAM_API.refresh === 'function') await window.OFFY_EXAM_API.refresh();
    if (window.OFFY_COURSE_API && typeof window.OFFY_COURSE_API.refresh === 'function') await window.OFFY_COURSE_API.refresh();
    if (typeof Library !== 'undefined') {
      Library.packs = null;
      const lv = document.getElementById('v-library');
      if (lv && lv.classList.contains('active') && typeof Library.show === 'function') Library.show();
    }
    await renderSettingsHub();
  }

  async function copyText(str, okMsg) {
    try {
      await navigator.clipboard.writeText(str);
      if (typeof toast === 'function') toast(okMsg || 'คัดลอกแล้ว', { icon: 'check', ms: 2200 });
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = str; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e2) {}
      ta.remove();
      if (typeof toast === 'function') toast(okMsg || 'คัดลอกแล้ว', { icon: 'check', ms: 2200 });
      return true;
    }
  }

  /* Show Share Code + Real Scannable QR Sheet (Always points QR/Link to public HTTPS site!) */
  function openShareCodeSheet(meta) {
    if (typeof Sheet === 'undefined' || !Sheet.open) return;
    const link = magicLinkFor(meta.code);
    const qrHtml = QRGen.svg(link, 200);
    const expDate = meta.expiresAt ? new Date(meta.expiresAt).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) : '7 วัน';
    const chatMsg = `แพ็กหนังสือ Library of Limu (${meta.title})\nรหัสรับหนังสือ: ${fmtCode(meta.code)}\nลิงก์ติดตั้ง 1 คลิก: ${link}`;

    const body = `<div class="pk-sheet">
      <div class="pk-sheet-eyebrow">ส่งหนังสือผ่านรหัส & QR (คลังส่วนตัว)</div>
      <h2 class="pk-sheet-title"><span class="hz" lang="zh-Hans">${escH(meta.title)}</span></h2>
      <p class="pk-sheet-sub">${meta.packCount > 1 ? `รวม ${meta.packCount} ชุด` : '1 ชุด'} · ${escH(fmtBytes(meta.totalBytes))} · เก็บไว้ถึง ${escH(expDate)}</p>

      <div class="pk-code-box">
        <span class="pk-code-lbl">รหัสรับหนังสือ 6 หลัก</span>
        <strong class="pk-code-val">${escH(fmtCode(meta.code))}</strong>
        <div class="pk-code-acts">
          <button type="button" class="btn sm" data-pks-copy="${escH(meta.code)}">${pkSvg('copy')} คัดลอกรหัส</button>
          <button type="button" class="btn sm" data-pks-chat="1">${pkSvg('share')} คัดลอกข้อความส่งแชต</button>
        </div>
      </div>

      <div class="pk-qr-wrap">
        ${qrHtml}
        <small>ใช้กล้องมือถือ / iPad สแกนเพื่อเปิดหน้าติดตั้งทันที</small>
      </div>

      <div class="pk-link-box">
        <input class="input" type="text" readonly value="${escH(link)}" aria-label="ลิงก์ติดตั้ง 1 คลิก">
        <button type="button" class="btn sm primary" data-pks-copy="${escH(link)}">${pkSvg('link')} คัดลอกลิงก์</button>
      </div>
    </div>`;

    const foot = `
      <button type="button" class="btn" data-pks-del="${escH(meta.code)}:${meta.chunks || 1}">ลบออกจากคลาวด์</button>
      <button type="button" class="btn primary" data-pks-close="1">เสร็จสิ้น</button>`;

    Sheet.open(body, foot);
    const sb = document.getElementById('sheetBody');
    const sf = document.getElementById('sheetFoot');
    if (sb) sb.onclick = e => {
      if (e.target.closest('[data-pks-chat]')) { copyText(chatMsg, 'คัดลอกข้อความพร้อมรหัสและลิงก์แล้ว'); return; }
      const cb = e.target.closest('[data-pks-copy]');
      if (cb) copyText(cb.dataset.pksCopy, 'คัดลอกเรียบร้อยแล้ว');
    };
    if (sf) sf.onclick = async e => {
      if (e.target.closest('[data-pks-close]')) { Sheet.close(); return; }
      const db = e.target.closest('[data-pks-del]');
      if (db) {
        const [c, ch] = db.dataset.pksDel.split(':');
        const ok = await cloudDeleteDrop(c, +ch);
        Sheet.close();
        await renderSettingsHub();
        if (typeof toast === 'function') toast(ok ? `ลบรหัส ${fmtCode(c)} ออกจากคลาวด์แล้ว` : `ลบรายการ ${fmtCode(c)} ออกจากหน้านี้แล้ว (ตรวจสอบคลาวด์อีกครั้งหากออฟไลน์)`, { icon: 'check', ms: 3000 });
      }
    };
  }

  /* Fresh User-Gesture Sheet for iOS/iPadOS Safari when packing took too long for navigator.share() */
  function openReadyShareSheet(res) {
    if (typeof Sheet === 'undefined' || !Sheet.open) { downloadBlob(res.blob, res.filename); return; }
    const body = `<div class="pk-sheet">
      <div class="pk-sheet-eyebrow">แพ็กไฟล์พร้อมส่งแล้ว</div>
      <h2 class="pk-sheet-title"><span class="hz" lang="zh-Hans">${escH(res.title)}</span></h2>
      <p class="pk-sheet-sub">${escH(res.filename)} · ขนาด ${escH(fmtBytes(res.bytes))}</p>
      <p class="pk-sheet-hint">แตะปุ่มด้านล่างเพื่อเปิดเมนูแชร์ของเครื่อง (AirDrop / LINE / Messenger) หรือบันทึกลงเครื่อง</p>
    </div>`;
    const foot = `
      <button type="button" class="btn" data-pksh-dl="1">${icH('down')} บันทึกไฟล์</button>
      <button type="button" class="btn primary" data-pksh-go="1">${pkSvg('share')} แตะเพื่อแชร์ทันที</button>`;
    Sheet.open(body, foot);
    const sf = document.getElementById('sheetFoot');
    if (sf) sf.onclick = async e => {
      if (e.target.closest('[data-pksh-dl]')) {
        Sheet.close();
        downloadBlob(res.blob, res.filename);
        if (typeof toast === 'function') toast(`บันทึก ${res.filename} แล้ว (${fmtBytes(res.bytes)})`, { icon: 'check', ms: 3500 });
        return;
      }
      if (e.target.closest('[data-pksh-go]')) {
        Sheet.close();
        const sh = await shareOrDownload(res.blob, res.filename, res.title);
        if (!sh.cancelled && typeof toast === 'function') {
          toast(sh.shared ? `แชร์ ${res.filename} เรียบร้อย` : `บันทึก ${res.filename} แล้ว`, { icon: 'check', ms: 3500 });
        }
      }
    };
  }

  /* Show 1-Time Supabase Bucket Setup Modal when bucket is missing */
  function openSupaSetupSheet(errMsg) {
    if (typeof Sheet === 'undefined' || !Sheet.open) return;
    const body = `<div class="pk-sheet">
      <div class="pk-sheet-eyebrow">ตั้งค่าคลังรับ-ส่งครั้งแรก (ครั้งเดียวจบ)</div>
      <h2 class="pk-sheet-title">สร้าง Storage Bucket ชื่อ <code>limu-packs</code> ใน Supabase</h2>
      <p class="pk-sheet-sub">ระบบตรวจพบว่ายังไม่มี Bucket สำหรับรับ-ส่งหนังสือบน Supabase ของคุณ (${escH(errMsg || 'Bucket not found')}) — คัดลอกคำสั่งด้านล่างไปวางแล้วกด Run ใน <b>Supabase Dashboard → SQL Editor</b> ครั้งเดียว ใช้ได้ทันทีครับ</p>
      <pre class="pk-sql">${escH(SUPA_SETUP_SQL)}</pre>
    </div>`;
    const foot = `
      <button type="button" class="btn" data-pks-close="1">ปิด</button>
      <button type="button" class="btn primary" data-pks-sql="1">${pkSvg('copy')} คัดลอก SQL</button>`;
    Sheet.open(body, foot);
    const sf = document.getElementById('sheetFoot');
    if (sf) sf.onclick = e => {
      if (e.target.closest('[data-pks-close]')) { Sheet.close(); return; }
      if (e.target.closest('[data-pks-sql]')) copyText(SUPA_SETUP_SQL, 'คัดลอกคำสั่ง SQL แล้ว — นำไปรันใน Supabase SQL Editor ได้เลย');
    };
  }

  /* Show Receive Pack Confirmation Sheet (for Magic Link ?pack=CODE) */
  async function openMagicReceiveSheet(rawCode) {
    const code = normCode(rawCode);
    if (!code) return;
    if (isGated()) {
      try { sessionStorage.setItem(PENDING_SS_KEY, code); } catch (e) {}
      if (typeof toast === 'function') toast(`พบลิงก์รับหนังสือ (${fmtCode(code)}) — ปลดล็อกแอปก่อนเพื่อติดตั้ง`, { icon: 'info', ms: 4200 });
      return;
    }
    try {
      const meta = await cloudFetchMeta(code);
      if (typeof Sheet === 'undefined' || !Sheet.open) {
        await handleReceiveInput(code);
        return;
      }
      const body = `<div class="pk-sheet">
        <div class="pk-sheet-eyebrow">มีแพ็กหนังสือส่งมาให้คุณ</div>
        <h2 class="pk-sheet-title"><span class="hz" lang="zh-Hans">${escH(meta.title)}</span></h2>
        <p class="pk-sheet-sub">รหัส <b>${escH(fmtCode(code))}</b> · ${meta.packCount > 1 ? `รวม ${meta.packCount} ชุด` : '1 ชุด'} · ขนาด ${escH(fmtBytes(meta.totalBytes))}</p>
        <p class="pk-sheet-hint">กดปุ่มด้านล่างเพื่อดาวน์โหลดและติดตั้งลงหน่วยความจำออฟไลน์ของเครื่องนี้ทันที (ไม่ต้องจัดการไฟล์เอง)</p>
      </div>`;
      const foot = `
        <button type="button" class="btn" data-pkr-no="1">ไว้ทีหลัง</button>
        <button type="button" class="btn primary" data-pkr-go="1">${pkSvg('cloudDown')} ติดตั้งลงเครื่องทันที</button>`;
      Sheet.open(body, foot);
      const sf = document.getElementById('sheetFoot');
      if (sf) sf.onclick = async e => {
        if (e.target.closest('[data-pkr-no]')) { Sheet.close(); return; }
        if (e.target.closest('[data-pkr-go]')) {
          Sheet.close();
          await handleReceiveInput(code);
        }
      };
    } catch (err) {
      if (typeof toast === 'function') toast(err && err.message ? err.message : 'เปิดลิงก์รับหนังสือไม่สำเร็จ', { icon: 'info', ms: 4500 });
    }
  }

  /* Collect all currently ready packs (course + exam) */
  async function getAllReadyDescriptors() {
    const allStored = await list();
    const storedMap = new Map(allStored.map(p => [`${p.kind}:${p.id}`, p]));
    const items = [];

    const cApi = window.OFFY_COURSE_API;
    const cList = cApi && typeof cApi.listCatalog === 'function' ? cApi.listCatalog() : [];
    cList.forEach(c => {
      const st = storedMap.get(`course:${c.key}`);
      if (c.old) {   // an old prototype pack: never offered; if one was received, say so (it can be deleted)
        if (st) items.push({ kind: 'course', id: c.key, title: `${c.zh} · ต้นแบบเก่า`, sub: 'ไฟล์ทดลองเก่า มีแค่บท 11 (ไม่ขึ้นเป็น VOL. 21 แล้ว) — ลบอันนี้ แล้วส่ง/นำเข้า "新HSK教程 4下 · VOL. 21 (HSK 4下)" แทน', source: 'idb', bytes: st.totalBytes || 0, href: '', old: true });
        return;
      }
      if (st || c.ready) {
        items.push({
          kind: 'course', id: c.key, title: `${c.zh} · ${c.shareTitle || c.title}`,
          sub: `${c.shareNote ? c.shareNote + ' · ' : ''}${c.sub} · ${c.audio}`, source: st ? 'idb' : 'local',
          bytes: st ? st.totalBytes : 0, href: c.href || `#/book/course/${c.lv}`
        });
      }
    });
    allStored.filter(p => p.kind === 'course' && !items.some(x => x.kind === 'course' && x.id === p.id)).forEach(p => {
      items.push({
        kind: 'course', id: p.id, title: p.titleZh || p.id,
        sub: p.titleTh || p.summary || 'หนังสือเรียน HSK นำเข้าออฟไลน์',
        source: 'idb', bytes: p.totalBytes || 0, href: ''   // not in this app's catalog: no page to open (it used to fall through to HSK 3)
      });
    });

    // the main shelf: on the owner's machine (files on disk) or once its pack was imported here
    const vSt = storedMap.get('vault:books');
    if (vSt || (typeof Vault !== 'undefined' && Vault.LOCAL)) {
      items.push({
        kind: 'vault', id: 'books', title: VAULT_TITLE, sub: VAULT_SUB,
        source: vSt ? 'idb' : 'local', bytes: vSt ? vSt.totalBytes : 0, href: '#/library'
      });
    }

    const eApi = window.OFFY_EXAM_API;
    const eList = eApi && typeof eApi.listCatalog === 'function' ? eApi.listCatalog() : [];
    eList.forEach(c => {
      const st = storedMap.get(`exam:${c.id}`);
      if (st || c.ready) {
        items.push({
          kind: 'exam', id: c.id, title: c.zh,
          sub: `${c.level} · ${c.th}`, source: st ? 'idb' : 'local',
          bytes: st ? st.totalBytes : 0, href: `#/book/exam/${c.id}`
        });
      }
    });
    allStored.filter(p => p.kind === 'exam' && !items.some(x => x.kind === 'exam' && x.id === p.id)).forEach(p => {
      items.push({
        kind: 'exam', id: p.id, title: p.titleZh || p.id,
        sub: `${p.level || 'HSK'} · ${p.titleTh || ''}`,
        source: 'idb', bytes: p.totalBytes || 0, href: `#/book/exam/${p.id}`
      });
    });

    return { items, allStored };
  }

  /* Build 1-file bundle containing ALL ready course + exam packs */
  async function buildAllBundleBlob(onProgress, op) {
    const items = (await getAllReadyDescriptors()).items.filter(x => !x.old);   // (an old prototype pack is never sent)
    if (!items.length) throw new Error('ยังไม่มีแพ็กหนังสือหรือข้อสอบในเครื่องสำหรับรวมไฟล์');
    const blobs = [];
    for (let i = 0; i < items.length; i++) {
      checkAborted(op);
      const it = items[i];
      const res = await resolvePackBlob(it.kind, it.id, (p, m) => {
        if (onProgress) {
          const tot = Math.round(((i + p / 100) / items.length) * 90);
          onProgress(tot, `[${i + 1}/${items.length}] ${it.title}: ${m}`);
        }
      }, op);
      blobs.push(res.blob);
    }
    checkAborted(op);
    if (onProgress) onProgress(95, `กำลังรวมทั้งหมด ${blobs.length} ชุดเป็นไฟล์เดียว...`);
    const bundleBlob = buildBundleBlob(blobs);
    const today = typeof ymd === 'function' ? ymd() : new Date().toISOString().slice(0, 10);
    return {
      blob: bundleBlob,
      filename: `limu-all-books-${today}.limupack`,
      title: `แพ็กรวมทั้งหมด (${blobs.length} ชุด)`,
      packCount: blobs.length,
      bytes: bundleBlob.size
    };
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
      setProgress(2, `กำลังเตรียมนำเข้า ${packFiles.length} ไฟล์...`);
      await renderSettingsHub();

      let okN = 0;
      const errs = [];
      for (let i = 0; i < packFiles.length; i++) {
        const f = packFiles[i];
        try {
          const rec = await importFile(f, (pct, msg) => {
            const tot = Math.round(((i + pct / 100) / packFiles.length) * 100);
            setProgress(tot, packFiles.length > 1 ? `[${i + 1}/${packFiles.length}] ${msg}` : msg);
          });
          if (rec) {
            clearPackCache(rec);
            okN += rec.bundle ? (rec.count || 0) : 1;
          }
        } catch (err) {
          errs.push(`${f.name}: ${err && err.message ? err.message : 'นำเข้าไม่สำเร็จ'}`);
        }
      }

      hubBusy = false;
      setProgress(0, '');
      await refreshAllModules();
      if (okN > 0) {
        if (typeof sfx === 'function') sfx('complete');
        if (typeof toast === 'function') toast(`นำเข้าแพ็กออฟไลน์สำเร็จ ${okN} ชุด พร้อมใช้งานทันที`, { icon: 'check', ms: 3800 });
      }
      if (errs.length && typeof toast === 'function') toast(errs[0], { icon: 'info', ms: 5000 });
    }

    if (jsonFiles.length && typeof Settings !== 'undefined' && Settings.importData) {
      Settings.importData(jsonFiles[0]);
    }
  }

  async function handlePackAction(mode, kind, id) {
    if (hubBusy) return;
    const op = createOp();
    hubBusy = true;
    setProgress(4, 'กำลังเตรียมไฟล์หนังสือ...');
    await renderSettingsHub();

    try {
      const res = (kind === 'bundle' && id === 'all')
        ? await buildAllBundleBlob((p, m) => setProgress(mode === 'cloud' ? Math.round(p * 0.4) : p, m), op)
        : await resolvePackBlob(kind, id, (p, m) => setProgress(mode === 'cloud' ? Math.round(p * 0.4) : p, m), op);

      checkAborted(op);

      if (mode === 'cloud') {
        const meta = await cloudUploadBlob(
          res.blob,
          { filename: res.filename, title: res.title, packCount: res.packCount || 1 },
          (p, m) => setProgress(40 + Math.round(p * 0.6), m),
          op
        );
        hubBusy = false; activeOp = null; setProgress(0, '');
        await renderSettingsHub();
        if (typeof sfx === 'function') sfx('complete');
        openShareCodeSheet(meta);
        return;
      }

      if (mode === 'share') {
        const sh = await shareOrDownload(res.blob, res.filename, res.title);
        if (sh.needsGesture) {
          hubBusy = false; activeOp = null; setProgress(0, '');
          await renderSettingsHub();
          openReadyShareSheet(res);
          return;
        }
        if (!sh.cancelled) {
          if (typeof sfx === 'function') sfx('complete');
          if (typeof toast === 'function') {
            toast(sh.shared
              ? `แชร์ ${res.filename} เรียบร้อย (${fmtBytes(res.bytes)})`
              : `บันทึก ${res.filename} แล้ว (${fmtBytes(res.bytes)})`, { icon: 'check', ms: 3800 });
          }
        }
      } else {
        downloadBlob(res.blob, res.filename);
        if (typeof sfx === 'function') sfx('complete');
        if (typeof toast === 'function') {
          toast(`ส่งออก ${res.filename} สำเร็จ (${fmtBytes(res.bytes)} · ครบทุกสื่อ)`, { icon: 'check', ms: 4000 });
        }
      }
    } catch (err) {
      if (err && err.aborted) {
        if (typeof toast === 'function') toast('ยกเลิกรายการแล้ว', { icon: 'info', ms: 2400 });
      } else if (mode === 'cloud' && isBucketSetupError(err)) {
        hubBusy = false; activeOp = null; setProgress(0, '');
        await renderSettingsHub();
        openSupaSetupSheet(err && err.message);
        return;
      } else if (typeof toast === 'function') {
        toast(err && err.message ? err.message : 'ดำเนินการไม่สำเร็จ', { icon: 'info', ms: 5500 });
      }
    } finally {
      activeOp = null;
      if (hubBusy) {
        hubBusy = false; setProgress(0, '');
        await renderSettingsHub();
      }
    }
  }

  async function handleReceiveInput(rawVal) {
    if (hubBusy) return;
    const raw = String(rawVal || '').trim();
    if (!raw) {
      if (typeof toast === 'function') toast('กรุณากรอกรหัส 6 หลัก (เช่น K7M-4P2) หรือวางลิงก์ไฟล์', { icon: 'info', ms: 3000 });
      return;
    }
    const code = normCode(raw);
    const isDirectUrl = !code && /^https?:\/\//i.test(raw);
    if (!code && !isDirectUrl) {
      if (typeof toast === 'function') toast('รหัสไม่ถูกต้อง — ใช้รหัส 6 หลัก (เช่น K7M-4P2) หรือลิงก์ https://', { icon: 'info', ms: 3600 });
      return;
    }

    const op = createOp();
    hubBusy = true;
    setProgress(4, code ? `กำลังค้นหารหัส ${fmtCode(code)}...` : 'กำลังเชื่อมต่อลิงก์...');
    await renderSettingsHub();

    try {
      let imported;
      if (code) {
        const res = await cloudDownloadAndImport(code, (p, m) => setProgress(p, m), op);
        imported = res.imported;
      } else {
        const res = await directUrlDownloadAndImport(raw, (p, m) => setProgress(p, m), op);
        imported = res.imported;
      }
      clearPackCache(imported);
      const cnt = imported && imported.bundle ? (imported.count || 0) : 1;
      hubBusy = false; activeOp = null; setProgress(0, '');
      await refreshAllModules();
      if (typeof sfx === 'function') sfx('complete');
      if (typeof toast === 'function') toast(`รับและติดตั้งหนังสือสำเร็จ ${cnt} ชุด พร้อมใช้งานออฟไลน์ทันที!`, { icon: 'check', ms: 4200 });
    } catch (err) {
      hubBusy = false; activeOp = null; setProgress(0, '');
      await renderSettingsHub();
      if (err && err.aborted) {
        if (typeof toast === 'function') toast('ยกเลิกการดาวน์โหลดแล้ว', { icon: 'info', ms: 2400 });
      } else if (code && isBucketSetupError(err) && err.status !== 404) {
        openSupaSetupSheet(err && err.message);
      } else if (typeof toast === 'function') {
        toast(err && err.message ? err.message : 'รับไฟล์ไม่สำเร็จ', { icon: 'info', ms: 4800 });
      }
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
        if (!window.OFFY_HSKSPEC && typeof Fx !== 'undefined' && Fx.script) await Fx.script('data/hskspec.js?v=1.0.0');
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
    const { items, allStored } = gated ? { items: [], allStored: [] } : await getAllReadyDescriptors();
    const courseItems = items.filter(x => x.kind === 'course');
    const examItems = items.filter(x => x.kind === 'exam');
    const vaultItems = items.filter(x => x.kind === 'vault');
    const totalBytes = allStored.filter(p => p.kind !== 'vault').reduce((s, p) => s + (p.totalBytes || 0), 0);   // (the shelf file shows its own size)
    const totalReady = courseItems.filter(x => !x.old).length + examItems.length + vaultItems.length;
    const nativeShare = canShareFiles();
    const recentDrops = gated ? [] : loadRecentDrops();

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
          ${item.old ? '' : `
          <button type="button" class="btn sm primary" data-pk-act="cloud:${item.kind}:${escH(item.id)}"${hubBusy ? ' disabled' : ''} title="อัปขึ้นคลังส่วนตัวแล้วรับรหัส 6 หลัก + QR Code">${pkSvg('qr')} ส่งด้วยรหัส/QR</button>
          ${nativeShare ? `<button type="button" class="btn sm" data-pk-act="share:${item.kind}:${escH(item.id)}"${hubBusy ? ' disabled' : ''} title="แชร์ไฟล์ผ่าน AirDrop / LINE">${pkSvg('share')} แชร์</button>` : ''}
          <button type="button" class="btn sm" data-pk-act="dl:${item.kind}:${escH(item.id)}"${hubBusy ? ' disabled' : ''} title="บันทึกเป็นไฟล์ .limupack">${icH('down')} ไฟล์</button>
          ${item.href ? `<a class="btn sm" href="${escH(item.href)}">${icH('book')} เปิด</a>` : `<span class="btn sm" aria-disabled="true" style="opacity:.6;pointer-events:none" title="แอปเวอร์ชันนี้ยังไม่รู้จักหนังสือเล่มนี้ — รีเฟรช/อัปเดตแอปก่อน">ต้องอัปเดตแอป</span>`}`}
          ${item.source === 'idb' && item.kind !== 'vault' ? `<button type="button" class="btn sm danger" data-pk-del="${item.kind}:${escH(item.id)}"${hubBusy ? ' disabled' : ''} title="ลบแพ็กออกจากเครื่องนี้">${icH('trash')}</button>` : ''}
        </div>
      </div>`;
    };

    const myWordsN = (typeof Store !== 'undefined' && Store.d && Array.isArray(Store.d.customWords)) ? Store.d.customWords.length : 0;
    const examHistN = (typeof Store !== 'undefined' && Store.d && Store.d.exam && Store.d.exam.papers)
      ? Object.values(Store.d.exam.papers).reduce((s, p) => s + (Array.isArray(p.history) ? p.history.length : 0), 0)
      : 0;

    const fileProtoWarn = (!gated && location.protocol === 'file:' && items.some(x => x.source === 'local'))
      ? `<div class="pk-note">${icH('info')} <span>เปิดผ่านไฟล์ในเครื่อง (file://) — แพ็กที่นำเข้าไว้ในเครื่องส่งพร้อมเสียงได้ทันที ส่วนหนังสือแบบ Local หากต้องการรวมเสียง MP3 ครบชุดให้ดับเบิลคลิกไฟล์ <b>ส่งหนังสือ.bat</b> ในโฟลเดอร์แอป แล้วส่งจากหน้าที่เปิดขึ้นมา</span></div>`
      : '';

    card.innerHTML = `<div class="pk-hub">
      ${!gated ? `
        <!-- Fast Receive Bar: 6-Char Code / Magic Link / Direct URL -->
        <div class="pk-recv">
          <div class="pk-recv-h">
            <b>${pkSvg('cloudDown')} รับหนังสือด่วนด้วยรหัส 6 หลัก หรือ ลิงก์</b>
            <small>ไม่ต้องโหลดไฟล์เข้าเครื่อง — กรอกรหัส (เช่น K7M-4P2) หรือวางลิงก์แล้วติดตั้งลงแอปอัตโนมัติ</small>
          </div>
          <form class="pk-recv-form" id="sPackRecvForm" autocomplete="off">
            <input type="text" class="input pk-recv-in" id="sPackCodeIn" placeholder="รหัส 6 หลัก (เช่น K7M-4P2) หรือวางลิงก์ https://..." autocapitalize="characters" spellcheck="false"${hubBusy ? ' disabled' : ''}>
            <button type="submit" class="btn primary sm"${hubBusy ? ' disabled' : ''}>${pkSvg('cloudDown')} รับและติดตั้ง</button>
          </form>
        </div>
      ` : ''}

      <!-- Offline Drop & File Picker (Single Pack, Multi-Pack Bundle, or JSON Backup) -->
      <div class="pk-drop" id="sPackDrop">
        <div class="pk-drop-l">
          <b>${icH('up')} นำเข้าไฟล์จากเครื่อง (คลิกเลือก หรือ ลากวางหน้าไหนของแอปก็ได้)</b>
          <small>${gated
            ? 'รองรับไฟล์สำรองข้อมูลความก้าวหน้า (.json) จาก new offy v1–v6'
            : 'รองรับทั้งไฟล์เดี่ยว (.limupack), ไฟล์รวมทุกเล่ม และไฟล์สำรอง (.json) — ใช้ได้ทุก OS (Windows · macOS · iOS · Android)'}</small>
        </div>
        <div class="pk-drop-r">
          <input type="file" id="sPackFile" multiple hidden>
          <button type="button" class="btn sm" data-pk-pick="1"${hubBusy ? ' disabled' : ''}>${icH('up')} ${hubBusy ? 'กำลังดำเนินการ...' : (gated ? 'เลือกไฟล์ .json' : 'เลือกไฟล์')}</button>
        </div>
        ${hubBusy ? `<div class="pk-prog">
          <div class="pk-prog-top">
            <div class="pk-prog-txt"><span>${escH(hubMsg)}</span><span>${hubPct}%</span></div>
            ${activeOp ? `<button type="button" class="pk-cancel" data-pk-cancel="1">ยกเลิก</button>` : ''}
          </div>
          <div class="pk-prog-bar"><span style="width:${hubPct}%"></span></div>
        </div>` : ''}
      </div>

      ${!gated && totalReady > 1 ? `
        <!-- Bundle All Action Strip -->
        <div class="pk-bundle">
          <div class="pk-bundle-l">
            <b>${pkSvg('pkg')} ส่งทั้งหมดพร้อมกันในครั้งเดียว (${totalReady} ชุด)</b>
            <small>รวมชั้นหนังสือหลัก + หนังสือเรียน + ข้อสอบทุกชุดเป็นก้อนเดียว ฝั่งรับกดติดตั้งทีเดียวจบครบทุกเล่ม</small>
          </div>
          <div class="pk-bundle-r">
            <button type="button" class="btn sm primary" data-pk-act="cloud:bundle:all"${hubBusy ? ' disabled' : ''}>${pkSvg('qr')} สร้างรหัส/QR รวมทุกเล่ม</button>
            ${nativeShare ? `<button type="button" class="btn sm" data-pk-act="share:bundle:all"${hubBusy ? ' disabled' : ''}>${pkSvg('share')} แชร์รวมไฟล์</button>` : ''}
            <button type="button" class="btn sm" data-pk-act="dl:bundle:all"${hubBusy ? ' disabled' : ''}>${icH('down')} รวมเป็น 1 ไฟล์</button>
          </div>
        </div>
      ` : ''}

      ${!gated && recentDrops.length ? `
        <!-- Active Cloud Share Codes -->
        <div class="pk-sec">
          <div class="pk-sec-h">
            <b>${pkSvg('cloudUp')} รหัสแชร์ที่กำลังออนไลน์ (เก็บไว้ 7 วัน)</b>
            <span>${recentDrops.length} รายการ</span>
          </div>
          <div class="pk-list">
            ${recentDrops.map(d => `<div class="pk-item">
              <div class="pk-item-l">
                <div class="pk-item-t">
                  <span class="pk-badge ok">${escH(fmtCode(d.code))}</span>
                  <span class="hz" lang="zh-Hans">${escH(d.title)}</span>
                </div>
                <small>${d.packCount > 1 ? `รวม ${d.packCount} ชุด · ` : ''}${escH(fmtBytes(d.totalBytes))}</small>
              </div>
              <div class="pk-item-r">
                <button type="button" class="btn sm" data-pk-showdrop="${escH(d.code)}">${pkSvg('qr')} ดู QR / ลิงก์</button>
                <button type="button" class="btn sm danger" data-pk-deldrop="${escH(d.code)}:${d.chunks || 1}" title="ลบออกจากคลาวด์">${icH('trash')}</button>
              </div>
            </div>`).join('')}
          </div>
        </div>
      ` : ''}

      ${!gated ? `
        ${vaultItems.length ? `<div class="pk-sec">
          <div class="pk-sec-h">
            <b>${icH('books')} ชั้นหนังสือหลัก (VOL. 01–18)</b>
            <span>14 เล่มในไฟล์เดียว</span>
          </div>
          <div class="pk-list">${vaultItems.map(rowTpl).join('')}</div>
        </div>` : ''}

        <div class="pk-sec">
          <div class="pk-sec-h">
            <b>${icH('books')} หนังสือเรียน & ตำราเสริม (VOL. 15 · 19 · 20 · 21)</b>
            <span>${courseItems.filter(x => !x.old).length} เล่มพร้อมส่ง</span>
          </div>
          ${courseItems.length
            ? `<div class="pk-list">${courseItems.map(rowTpl).join('')}</div>`
            : `<p class="pk-empty">ยังไม่มีแพ็กหนังสือเรียน HSK ในเครื่อง — กรอกรหัส 6 หลัก หรือนำเข้าไฟล์ .limupack ด้านบน</p>`}
        </div>

        <div class="pk-sec">
          <div class="pk-sec-h">
            <b>${icH('grad')} หนังสือสอบ & ข้อสอบจำลอง (VOL. 17 · 真题模考)</b>
            <span>${examItems.length} ชุดพร้อมส่ง${totalBytes ? ` · เก็บในเครื่อง ${escH(fmtBytes(totalBytes))}` : ''}</span>
          </div>
          ${examItems.length
            ? `<div class="pk-list">${examItems.map(rowTpl).join('')}</div>`
            : `<p class="pk-empty">ยังไม่มีแพ็กข้อสอบในเครื่อง — กรอกรหัส 6 หลัก หรือนำเข้าไฟล์ .limupack ด้านบน</p>`}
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

    card.addEventListener('submit', e => {
      if (e.target && e.target.id === 'sPackRecvForm') {
        e.preventDefault();
        const inp = document.getElementById('sPackCodeIn');
        if (inp) handleReceiveInput(inp.value);
      }
    });

    card.addEventListener('click', async e => {
      if (e.target.closest('[data-pk-cancel]')) {
        if (activeOp) activeOp.abort();
        return;
      }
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
      const actBtn = e.target.closest('[data-pk-act]');
      if (actBtn) {
        const [mode, kind, id] = actBtn.dataset.pkAct.split(':');
        await handlePackAction(mode, kind, id);
        return;
      }
      const showDrop = e.target.closest('[data-pk-showdrop]');
      if (showDrop) {
        const hit = loadRecentDrops().find(d => d.code === showDrop.dataset.pkShowdrop);
        if (hit) openShareCodeSheet(hit);
        return;
      }
      const delDrop = e.target.closest('[data-pk-deldrop]');
      if (delDrop) {
        const [c, ch] = delDrop.dataset.pkDeldrop.split(':');
        await cloudDeleteDrop(c, +ch);
        await renderSettingsHub();
        if (typeof toast === 'function') toast(`ลบรหัส ${fmtCode(c)} ออกจากคลาวด์แล้ว`, { icon: 'check', ms: 2400 });
        return;
      }
      const jsonBtn = e.target.closest('[data-pk-json]');
      if (jsonBtn) { await handleExportJson(jsonBtn.dataset.pkJson); return; }

      const delBtn = e.target.closest('[data-pk-del]');
      if (delBtn) {
        const [kind, id] = delBtn.dataset.pkDel.split(':');
        const ok = typeof confirmDlg === 'function'
          ? await confirmDlg('ลบแพ็กออกจากเครื่องนี้?', 'ไฟล์เนื้อหาและเสียงของแพ็กนี้จะถูกลบออกจากหน่วยความจำในเครื่อง (ประวัติการเรียนและคะแนนสอบจะยังอยู่ครบ และนำเข้าใหม่ได้ทุกเมื่อ)', 'ลบแพ็ก', true)
          : true;
        if (!ok) return;
        await remove(kind, id);
        clearPackCache({ kind, id });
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
      e.stopPropagation();
      dz.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        handleUnifiedFiles(e.dataTransfer.files);
      }
    });
  }

  /* Global Drag-and-Drop Overlay + Magic Install Link (?pack=CODE) Detector */
  function initGlobal() {
    if (globalWired) return;
    globalWired = true;

    // 1. Floating progress card + full-screen drag-and-drop veil
    if (!document.getElementById('pkGlobalDrop')) {
      document.body.insertAdjacentHTML('beforeend', `
        <div class="pk-gdrop" id="pkGlobalDrop" hidden aria-hidden="true">
          <div class="pk-gdrop-box">
            ${pkSvg('pkg', 'lg')}
            <strong>ปล่อยไฟล์หนังสือ (.limupack) ที่นี่</strong>
            <span>นำเข้าได้ทั้งไฟล์เดี่ยว ไฟล์รวมทุกเล่ม หรือไฟล์สำรอง .json</span>
          </div>
        </div>
        <div class="pk-fprog" id="pkFloatProg" hidden role="status" aria-live="polite">
          <div class="pk-prog-top">
            <div class="pk-prog-txt"><span>กำลังดำเนินการ...</span><span>0%</span></div>
            <button type="button" class="pk-cancel" id="pkFloatCancel">ยกเลิก</button>
          </div>
          <div class="pk-prog-bar"><span style="width:0%"></span></div>
        </div>`);
      const fc = document.getElementById('pkFloatCancel');
      if (fc) fc.onclick = () => { if (activeOp) activeOp.abort(); };
    }

    const veil = document.getElementById('pkGlobalDrop');
    let dragDepth = 0;
    const hasFiles = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');

    window.addEventListener('dragenter', e => {
      if (isGated() || !hasFiles(e)) return;
      dragDepth++;
      if (veil) veil.hidden = false;
    });
    window.addEventListener('dragover', e => {
      if (isGated() || !hasFiles(e)) return;
      e.preventDefault();
    });
    window.addEventListener('dragleave', e => {
      if (isGated()) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0 && veil) veil.hidden = true;
    });
    window.addEventListener('drop', e => {
      dragDepth = 0;
      if (veil) veil.hidden = true;
      if (isGated() || !e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
      e.preventDefault();
      handleUnifiedFiles(e.dataTransfer.files);
    });

    // 2. Magic Link (?pack=CODE) & Post-Unlock Pending Pack Auto-Prompt
    let code = '';
    try {
      const sp = new URLSearchParams(location.search);
      const qCode = sp.get('pack');
      if (qCode) {
        code = normCode(qCode);
        sp.delete('pack');
        const nextQs = sp.toString();
        history.replaceState(null, '', location.pathname + (nextQs ? '?' + nextQs : '') + location.hash);
      }
    } catch (e) {}

    if (!code && !isGated()) {
      try {
        const pend = sessionStorage.getItem(PENDING_SS_KEY);
        if (pend) {
          sessionStorage.removeItem(PENDING_SS_KEY);
          code = normCode(pend);
        }
      } catch (e) {}
    }

    if (code) {
      setTimeout(() => openMagicReceiveSheet(code), 550);
    }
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
    buildBlob, buildBundleBlob, exportStored, exportFromLocal, downloadBlob, shareOrDownload,
    collectMediaPaths, fmtBytes, MAGIC, BUNDLE_MAGIC,
    QRGen, normCode, fmtCode, cloudUploadBlob, cloudFetchMeta, cloudDownloadAndImport,
    renderSettingsHub, bindSettings, initGlobal, goToSettingsHub
  };
})();
