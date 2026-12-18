'use strict';
/* =====================================================================
   Library of Limu · the book vault
   The bookshelf's content is not in Git and not on the public web site. Friends get it from the owner
   as one file (offy-books.limupack, built by tools/build_books_pack.py) and import it in Settings,
   the same way as the VOL. 19 / VOL. 20 course packs.
   · On the owner's own machine (file:// or localhost) the files are on disk, so the vault is always on.
   · Elsewhere the vault is on once the pack has been imported (localStorage 'offy.vault').
     The service worker (sw.js) then answers every request for a vault file from the imported pack.
   · Without the vault the books that need it are left off the shelf and their scripts are never requested.
   Load order: right after gate.js, before the first vault script tag.
   ===================================================================== */

const Vault = (() => {
  const KEY = 'offy.vault';
  const LOCAL = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  let flag = false;
  try { flag = localStorage.getItem(KEY) === '1'; } catch (e) { }
  const on = LOCAL || flag;
  if (!on) document.documentElement.classList.add('no-vault');   // css: links into vault books are hidden
  /* the shelf volumes whose content lives in the vault (VOL. 15, 17, 19 and 20 have their own packs) */
  const NEEDS = new Set(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '16', '18']);
  return {
    KEY, LOCAL, on,
    /** write vault <script> tags in place (keeps the load order of index.html), only when the vault is on */
    tags(list) { if (on) list.forEach(src => document.write(`<script src="${src}"><\/script>`)); },
    /** does this shelf book need the vault? (takes a SHELF entry or a book id) */
    needs(b) {
      if (typeof b === 'string') b = (typeof SHELF !== 'undefined' && SHELF.find(x => x.id === b)) || null;
      return !!b && NEEDS.has(String(b.vol));
    },
    /** a book that needs the vault, and the vault is off */
    missing(b) { return !on && this.needs(b); },
    /** set after a books pack is imported; the page reloads so the scripts load */
    mark() { try { localStorage.setItem(KEY, '1'); } catch (e) { } },
    clear() { try { localStorage.removeItem(KEY); } catch (e) { } }
  };
})();
