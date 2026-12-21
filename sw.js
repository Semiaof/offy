// Library of Limu · new offy v6 (lab) — offline support.
// Bump CACHE_NAME whenever app files change so old caches are dropped.
const CACHE_NAME = 'new-offy-v6-194';
const CORE_ASSETS = ['./', './index.html', './css/app.css', './css/navhide.css', './js/navhide.js', './css/v4.css', './css/five.css', './css/poly.css', './css/books5.css', './css/sbook.css', './css/refbooks.css', './css/radbook.css', './css/timebook.css', './css/cbook.css', './css/hzread.css', './css/enpower.css', './css/hsk4b.css', './css/bookwords.css', './css/hskbook.css', './css/exam.css', './css/exambook.css', './css/ibooks.css', './css/tree.css', './css/digi.css', './css/compose.css', './css/ink.css', './css/room.css', './js/i18n-en.js', './js/gate.js', './js/vault.js', './js/core.js', './js/cloud.js', './js/play.js', './js/games.js', './js/room.js', './js/app.js', './js/gami.js', './js/scene.js', './js/views.js', './js/library.js', './css/library.css', './data/nonhsk.js', './data/words.js', './data/hsk14.js', './data/hsk59.js', './js/books5.js', './js/gbook.js', './js/sbook.js', './js/longpage.js', './js/cbook.js', './js/hzread.js', './js/tgram.js', './js/enpower.js', './js/hsk4b.js', './js/bookwords.js', './js/hskbook.js', './js/exam.js', './js/pack.js', './js/exambook.js', './js/ibooks.js', './js/ink.js', './js/tree.js', './js/sky.js', './js/digi.js', './js/compose.js', './js/handpad.js', './js/hanzi.js', './js/credits.js', './js/five.js', './data/poly.js', './js/poly.js', './manifest.json', './fonts/PinyinSans.woff', './fonts/KaiTi.woff', './fonts/TW-Kai-rad.woff', './fonts/TW-Kai-rad-ext.woff', './icon.svg', './icons/icon-180.png', './icons/icon-192.png'];
// The Thai interface fonts come from Google Fonts. They are fetched and kept at install time
// (the stylesheet and every font file it points to), so even the very first offline start keeps its typeface.
const FONT_CSS = ['https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600&family=Noto+Serif+Thai:wght@600;700&display=swap'];

async function cacheFonts(cache) {
  for (const u of FONT_CSS) {
    try {
      const res = await fetch(u, { mode: 'cors' }); if (!res.ok) continue;
      const css = await res.clone().text(); await cache.put(u, res);
      const files = [...new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]))];
      await Promise.all(files.map(f => fetch(f, { mode: 'cors' }).then(r => r.ok && cache.put(f, r)).catch(() => { })));
    } catch (e) { }
  }
}

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then(c => Promise.all([c.addAll(CORE_ASSETS).catch(() => { }), cacheFonts(c)])));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Versioned app files (?v=…): from the cache at once, refreshed in the background; fonts: cache-first
// (see the fetch handler). Everything else is network-first (always the newest files); the cache is only the offline fallback.
// Dev hosts (this computer, a phone / iPad on the home network) are always network-first, so edits show at once.
// Keep this test the same as the one in index.html (which loads the full data/hsk.js there).
const DEV_HOST = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$|\.local$/.test(self.location.hostname);
const stamp = r => r.headers.get('etag') || r.headers.get('last-modified') || '';
/** stale-while-revalidate for same-origin ?v= files: answer from the cache, check the server in the background */
function swr(event, req) {
  let finish; event.waitUntil(new Promise(r => { finish = r; }));
  return caches.open(CACHE_NAME).then(async c => {
    const hit = await c.match(req);
    let save = Promise.resolve();
    const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
      if (res && res.status === 200 && res.type === 'basic' && (!hit || !stamp(res) || stamp(res) !== stamp(hit))) {
        const u = new URL(req.url);
        save = c.put(req, res.clone())
          // drop the copies of this file under older ?v= numbers (the plain precached path stays as the offline copy)
          .then(() => c.keys()).then(ks => Promise.all(ks.filter(k => { const x = new URL(k.url); return x.pathname === u.pathname && x.search && x.search !== u.search; }).map(k => c.delete(k))))
          .catch(() => { });
      }
      return res;
    });
    net.then(() => save, () => { }).then(finish, finish);
    if (hit) return hit;
    return net.catch(() => c.match(req, { ignoreSearch: true }).then(old => old || Response.error()));
  }).catch(() => { finish(); return fetch(req); });
}
// Fonts and the stroke-order library from the CDNs are cached too, so they keep working offline once seen.
// ---------- the book vault (js/vault.js) ----------
// Book content is not in Git or on the public site. A friend imports offy-books.limupack (IndexedDB 'limu_packs_v1',
// record 'vault:books', one blob per file) and this worker answers every request for a vault file from it.
// On the owner's machine (localhost) the files are on disk, so the network comes first there.
const VAULT_RE = /^(?:data\/(?:books5?|exambook|hskspec|synonyms|radicals_zh)\.js|data\/grammar\/|books\/|js\/(?:refbooks|timebook|numbook|radbook)\.js)/;
const VAULT_LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(self.location.hostname);
function vaultPath(url) {
  const scope = self.registration ? self.registration.scope : new URL('./', self.location).href;
  const u = new URL(url); u.search = ''; u.hash = '';
  const href = u.href;
  return href.startsWith(scope) ? decodeURIComponent(href.slice(scope.length)) : null;
}
function vaultBlob(path) {
  return new Promise(resolve => {
    let open; try { open = indexedDB.open('limu_packs_v1'); } catch (e) { resolve(null); return; }
    open.onerror = () => resolve(null);
    open.onupgradeneeded = () => { try { open.transaction.abort(); } catch (e) { } resolve(null); };
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains('blobs')) { db.close(); resolve(null); return; }
      const r = db.transaction('blobs', 'readonly').objectStore('blobs').get('vault:books::' + path);
      r.onsuccess = () => { db.close(); resolve(r.result || null); };
      r.onerror = () => { db.close(); resolve(null); };
    };
  });
}
async function vaultResponse(req, path) {
  const item = await vaultBlob(path);
  if (!item) return null;
  const buf = item instanceof Blob ? await item.arrayBuffer() : item.buf;
  const type = (item.mime || (item instanceof Blob && item.type) || 'application/octet-stream');
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (range) {   // audio in Safari asks for byte ranges
    const size = buf.byteLength, start = range[1] ? +range[1] : 0, end = range[2] ? Math.min(+range[2], size - 1) : size - 1;
    return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
  }
  return new Response(buf, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(buf.byteLength), 'Accept-Ranges': 'bytes' } });
}
async function vaultFetch(req, path) {
  const net = () => fetch(req).then(r => (r && r.ok ? r : null)).catch(() => null);
  if (VAULT_LOCAL) return (await net()) || (await vaultResponse(req, path)) || new Response('', { status: 404 });
  return (await vaultResponse(req, path)) || (await net()) || new Response('', { status: 404 });
}
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method === 'GET' && new URL(req.url).origin === self.location.origin) {
    const vp = vaultPath(req.url);
    if (vp && VAULT_RE.test(vp)) { event.respondWith(vaultFetch(req, vp)); return; }
  }
  if (req.method !== 'GET' || !/^https?:/.test(req.url) || /\/audio\/(?:course|exam)\/|supabase\.co\//.test(req.url)) return;
  const same = new URL(req.url).origin === self.location.origin;
  // Speed on the public site: an app file asked for with ?v=… is answered from the cache at once (no wait for the
  // network on every start), then checked against the server in the background. The cache is rewritten only when
  // the file really changed (ETag / Last-Modified differ), so a file edited without a new ?v= is fresh on the next start.
  // Page loads (index.html), files without ?v=, byte-range requests (audio in Safari) and every dev host stay network-first.
  const range = req.headers.has('range');
  if (same && !DEV_HOST && !range && req.mode !== 'navigate' && new URL(req.url).searchParams.has('v')) {
    event.respondWith(swr(event, req));
    return;
  }
  // font files and version-pinned CDN libraries never change under their address: cache-first
  if (!same && !range && /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net)\//.test(req.url)) {
    event.respondWith(caches.open(CACHE_NAME).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.status === 200 && res.type === 'cors') c.put(req, res.clone());
      return res;
    }))).catch(() => caches.match(req).then(old => old || Response.error())));
    return;
  }
  const net = same ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req);
  event.respondWith(net.then(res => {
    if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) { const c = res.clone(); caches.open(CACHE_NAME).then(x => x.put(req, c)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: same }).then(hit => hit || Response.error())));
});
