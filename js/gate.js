'use strict';
/* =====================================================================
   Library of Limu · the friends' gate
   Without the password the app shows: home, mini-games, practice, stats and the word bank for HSK 1–4,
   in Chinese / Thai / English only — and nothing locked is shown at all (no lock icons, no locked tiles).
   The password opens everything (HSK 5–9, Vietnamese + Japanese and the hanzi section; books come from packs, js/vault.js)
   on this device for one hour after the password is entered (or until it is locked again in Settings).
   The way in is hidden: tap the mountain picture on the home page 7 times in a row.
   The password is a fixed word followed by today's day of the month as two digits (01–31);
   only a hash of the fixed word is kept here.
   This is a door, not a safe: the data files can still be read by anyone who opens them directly.
   Load order: right after data/words.js (trims the word list before core.js reads it);
   five.js trims data/hsk.js through Gate.trimFive; boot() calls Gate.wire().
   ===================================================================== */

const Gate = (() => {
  const KEY = 'offy.gate';
  /* to change the fixed word: run Gate.hash('<new word>') in the console and paste the result here */
  const HASH = '25i5hqfoqe9';
  const MAX_LV = 4;                                   // highest open level while locked
  const LANGS = ['th', 'en', 'zh'];                   // open languages while locked (order as FIVE.L5)
  const LOCKED_VIEWS = new Set(['hanzi']);           // the bookshelf is open to all: it shows only the books whose packs are on the device
  const TAPS = 7, TAP_GAP = 1500;                     // the secret: 7 taps on the home picture, each within 1.5 s of the last

  /** small, fast string hash (cyrb53) — enough to keep the word out of plain sight */
  function hash(str) {
    let h1 = 0xdeadbeef ^ 77, h2 = 0x41c6ce57 ^ 77;
    const s = 'limu:' + String(str);
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  /** fixed word + today's date (two digits) */
  function check(v) {
    v = String(v || '').trim();
    const dd = String(new Date().getDate()).padStart(2, '0');
    return v.length > 2 && v.slice(-2) === dd && hash(v.slice(0, -2)) === HASH;
  }
  // the unlock lasts 1 hour by default, or longer if the password holder picked a longer duration:
  // stored as "<hash>:<startTime>" (legacy 1h) or "<hash>:<startTime>:<ttlMs>"
  const TTL = 60 * 60 * 1000;
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { }
  const [sh, st, sttl] = String(saved || '').split(':');
  const ttlMs = +sttl > 0 ? +sttl : TTL;
  const until = sh === HASH ? (+st || 0) + ttlMs : 0;
  const open = until > Date.now();
  if (saved && !open) try { localStorage.removeItem(KEY); } catch (e) { }

  // trim the old word list before core.js turns it into RAW_WORDS
  if (!open && Array.isArray(window.OFFY_WORDS)) window.OFFY_WORDS = window.OFFY_WORDS.filter(r => +r[0] <= MAX_LV);
  if (!open) document.documentElement.classList.add('gated');

  const L2 = (th, en) => (typeof LANG !== 'undefined' && LANG === 'en' ? en : th);

  return {
    open, MAX_LV, LANGS, hash,
    /** data/hsk.js: drop HSK 5+ words and packs and the 7–9 skeleton (Vietnamese / Japanese are hidden in five.js) */
    trimFive(D) {
      if (open || !D) return;
      D.words = (D.words || []).filter(w => !w || !w.lvl || +w.lvl <= MAX_LV);
      if (D.packs) Object.keys(D.packs).forEach(k => { if (+k > MAX_LV) delete D.packs[k]; });
      delete D.ref;
    },
    ask() {
      const items = [
        ['hanzi', L2('หมวดอักษร · สายวิวัฒนาการ · ดาวรากศัพท์', 'Hanzi · character families · radical sky')],
        ['vocab', L2('คำศัพท์ HSK 5, 6 และ 7–9', 'HSK 5, 6 and 7–9 vocabulary')],
        ['globe', L2('ภาษาเวียดนามและภาษาญี่ปุ่น', 'Vietnamese and Japanese')]
      ];
      const body = `<div class="gate">
        <div class="gate-seal"><svg class="ic"><use href="#i-key"/></svg></div>
        <h2>${L2('ปลดล็อกทั้งหมด', 'Unlock everything')}</h2>
        <ul class="gate-list">${items.map(([i, t]) => `<li><svg class="ic"><use href="#i-${i}"/></svg>${t}</li>`).join('')}</ul>
        <form class="gate-form" autocomplete="off">
          <input class="input" type="password" id="gatePw" placeholder="${L2('รหัสผ่าน', 'Password')}" aria-label="${L2('รหัสผ่าน', 'Password')}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go">
          <div class="seg sm" id="gateDur" role="radiogroup" aria-label="${L2('ระยะเวลาปลดล็อก', 'Unlock duration')}" style="margin-top:10px">
            <button type="button" class="on" data-dur="1h">${L2('1 ชม.', '1 hr')}</button>
            <button type="button" data-dur="day">${L2('ถึงตี 4 วันนี้', 'Until 04:00')}</button>
            <button type="button" data-dur="30d">${L2('จำเครื่องนี้ 30 วัน', '30 days')}</button>
          </div>
          <p class="gate-err" id="gateErr" hidden>${L2('รหัสไม่ถูก ลองใหม่อีกครั้ง', 'Wrong password, try again')}</p>
        </form></div>`;
      const foot = `<button class="btn" data-gx="no">${L2('ปิด', 'Close')}</button><button class="btn primary" data-gx="go"><svg class="ic"><use href="#i-key"/></svg>${L2('ปลดล็อก', 'Unlock')}</button>`;
      Sheet.open(body, foot);
      const inp = $('#gatePw'), err = $('#gateErr'), box = $('.gate'), durWrap = $('#gateDur');
      let dur = '1h';
      if (durWrap) durWrap.onclick = e => {
        const b = e.target.closest('[data-dur]'); if (!b) return;
        dur = b.dataset.dur;
        durWrap.querySelectorAll('[data-dur]').forEach(x => x.classList.toggle('on', x === b));
      };
      const computeTtl = () => {
        if (dur === '30d') return 30 * 24 * 60 * 60 * 1000;
        if (dur === 'day') {
          const now = new Date(), next4 = new Date(now);
          next4.setHours(4, 0, 0, 0);
          if (next4.getTime() <= now.getTime()) next4.setDate(next4.getDate() + 1);
          return Math.max(TTL, next4.getTime() - now.getTime());
        }
        return TTL;
      };
      const tryIt = () => {
        if (check(inp.value)) {
          const ms = computeTtl();
          try { localStorage.setItem(KEY, `${HASH}:${Date.now()}:${ms}`); sessionStorage.setItem('offy.gate.just', '1'); } catch (e) { }
          location.reload();
        } else {
          err.hidden = false; box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
          if (typeof buzz === 'function') buzz([30, 40, 30]); inp.select();
        }
      };
      $('.gate-form').onsubmit = e => { e.preventDefault(); tryIt(); };
      inp.oninput = () => { err.hidden = true; };
      $('#sheetFoot').onclick = e => { const b = e.target.closest('[data-gx]'); if (!b) return; if (b.dataset.gx === 'go') tryIt(); else Sheet.close(); };
      setTimeout(() => inp.focus({ preventScroll: true }), 250);
    },
    lock() {
      try { localStorage.removeItem(KEY); } catch (e) { }
      if (LOCKED_VIEWS.has(Router.parse(location.hash).name)) history.replaceState(null, '', '#/home');
      location.reload();
    },
    /** called at the start of boot() */
    wire() {
      if (open) {
        // the unlock window is up: lock again — but never in the middle of a game, dictation or other full-screen round
        const untilDt = new Date(until);
        const longUnlock = (until - Date.now()) > 24 * 60 * 60 * 1000;
        const hhmm = longUnlock
          ? untilDt.toLocaleDateString(LANG === 'en' ? 'en-GB' : 'th-TH', { day: 'numeric', month: 'short' }) + ' ' + untilDt.toLocaleTimeString(LANG === 'en' ? 'en-GB' : 'th-TH', { hour: '2-digit', minute: '2-digit' })
          : untilDt.toLocaleTimeString(LANG === 'en' ? 'en-GB' : 'th-TH', { hour: '2-digit', minute: '2-digit' });
        const tick = setInterval(() => {
          if (Date.now() < until || document.body.classList.contains('immersive')) return;
          clearInterval(tick); this.lock();
        }, 15000);
        // unlocked: a way to lock again in Settings
        const col = $$('#v-settings .set-grid .col'), host = col[col.length - 1];
        if (host) {
          host.insertAdjacentHTML('beforeend', `<h3 class="st">${L2('การเข้าถึง', 'Access')}</h3><div class="card rows"><div class="set-row">
            <div class="lbl"><b>${L2('ปลดล็อกแล้ว', 'Unlocked')}</b><small>${L2(`เปิดครบทุกส่วนถึง ${hhmm} น. แล้วจะล็อกเอง`, `Everything is open until ${hhmm}, then it locks itself`)}</small></div>
            <button class="btn sm" id="gateBtn"><svg class="ic"><use href="#i-lock"/></svg>${L2('ล็อกกลับ', 'Lock again')}</button></div></div>`);
          $('#gateBtn').onclick = () => this.lock();
        }
        try { if (sessionStorage.getItem('offy.gate.just')) { sessionStorage.removeItem('offy.gate.just'); setTimeout(() => toast(L2('ปลดล็อกทั้งหมดแล้ว', 'Everything unlocked'), { icon: 'check' }), 300); } } catch (e) { }
        return;
      }

      // locked pages simply do not exist: a link or an old bookmark lands on the home page
      const guard = Router.guard;
      Router.guard = h => {
        if (LOCKED_VIEWS.has(Router.parse(h).name)) {
          const cur = Router.stack[Router.stack.length - 1];
          if (cur) Router.restore(cur); else setTimeout(() => Router.replace('/home'));
          return false;
        }
        return guard ? guard(h) : true;
      };
      // the secret way in: 7 quick taps on the mountain picture of the home page (not on its button)
      let n = 0, last = 0;
      const hero = $('#homeHero');
      if (hero) hero.addEventListener('pointerup', e => {
        if (e.target.closest('button, a')) { n = 0; return; }
        const t = performance.now(); n = t - last > TAP_GAP ? 1 : n + 1; last = t;
        if (n >= TAPS) { n = 0; this.ask(); }
      });
      // account & sync are hidden too (css/app.css); the backup note stops pointing at a sync card that is not there
      const note = $('#sExport')?.closest('.card')?.querySelector('.note');
      if (note) note.textContent = L2('สำรองเป็นไฟล์ JSON เพื่อเก็บไว้ในเครื่อง (นำเข้าไฟล์สำรองจาก new offy v1–v4 ได้)', 'Back up to a JSON file kept on this device (backups from new offy v1–v4 can be imported)');
      // mini-games: no "HSK 7–9 coming soon" tile either
      const learn = VIEWS.learn.show;
      VIEWS.learn.show = a => { learn(a); $$('#lvGrid .lv.off').forEach(x => x.remove()); };
      // word bank (library.js builds its toolbar after boot): the "5 ภาษา" chip reads "3 ภาษา"
      const dict = VIEWS.dict.show;
      const relabel = () => { const five = $('#qFive span'); if (five) five.textContent = L2('3 ภาษา', '3 languages'); };
      VIEWS.dict.show = a => { dict(a); relabel(); };
      addEventListener('load', relabel);
    }
  };
})();
