'use strict';
/* =====================================================================
   Library of Limu · new offy v6 — Duel Room Beta (js/room.js)
   Completely isolated from personal Cloud Sync (js/cloud.js / Project #1).
   Transport:
     1) Supabase Realtime (Project #2 — Broadcast self:false + Presence, 0 SQL tables)
     2) Local BroadcastChannel fallback (instant 2-tab testing with 0 setup)
   Real-time "แย่งกัน" Modes:
     - quiz  : แย่งกันตอบ (Quick-Draw Buzzer + 1.6s wrong-answer freeze)
     - match : แย่งกันเปิดการ์ด (Shared-Board Memory Rush on Chinese windows)
     - rain  : แย่งกันยิงโคมลอย (Shared-Sky Lantern Snipe + Golden x2 lanterns)
   ===================================================================== */

const Room = (() => {
  /* ---- Project #2 dedicated Supabase credentials (isolated from personal Cloud Sync in cloud.js) ---- */
  const DEFAULT_URL = 'https://ojdcwheatjvludlywaaa.supabase.co';
  const DEFAULT_KEY = 'sb_publishable_v9wbSBVzGqhZe6WEzp5uvw_XR1VzIKl';

  const CFG_KEY = 'offy.v6.room_supa';
  const NICK_KEY = 'offy.v6.room_nick';
  const PID_KEY = 'offy.v6.room_pid';

  const COLORS = ['#d6483b', '#2f7fd6', '#2a9d63', '#d6981b', '#865cd6', '#e07232', '#d15693', '#1ba3b0'];
  const CODE_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

  const MODES = [
    { id: 'quiz', icon: 'bolt', name: L('แย่งกันตอบ', 'Quick-Draw'), sub: L('โจทย์กลาง 4 ตัวเลือก ใครไวกว่าคว้าแต้ม', 'Shared 4-choice race, fastest wins') },
    { id: 'match', icon: 'g-match', name: L('แย่งกันเปิดการ์ด', 'Memory Rush'), sub: L('กระดานหน้าต่างความจำเดียวกัน จิ้มสดพร้อมกัน', 'Shared window board, live free-for-all') },
    { id: 'rain', icon: 'g-rain', name: L('แย่งกันยิงโคมลอย', 'Lantern Snipe'), sub: L('ท้องฟ้าเดียวกัน แย่งเล็ง & ยิงโคมทองคำ ×2', 'Shared night sky + golden ×2 lanterns') }
  ];

  /* ---- Session-scoped player ID (so 2 tabs in the same browser = 2 distinct players) ---- */
  function getPid() {
    let id = '';
    try { id = sessionStorage.getItem(PID_KEY) || ''; } catch (e) { }
    if (!id) {
      id = 'p' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
      try { sessionStorage.setItem(PID_KEY, id); } catch (e) { }
    }
    return id;
  }

  function makeCode() {
    let c = '';
    for (let i = 0; i < 4; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return c;
  }

  function defaultNick() {
    try {
      const saved = localStorage.getItem(NICK_KEY);
      if (saved && saved.trim()) return saved.trim().slice(0, 18);
    } catch (e) { }
    if (typeof Cloud !== 'undefined' && Cloud.user && Cloud.user.username) {
      return String(Cloud.user.username).trim().slice(0, 18);
    }
    return L('บัณฑิต_', 'Scholar_') + Math.floor(10 + Math.random() * 89);
  }

  function colorFor(pid) {
    let h = 0;
    for (let i = 0; i < pid.length; i++) h = (h * 31 + pid.charCodeAt(i)) >>> 0;
    return COLORS[h % COLORS.length];
  }

  /* ---- Project #2 Server Config (NEVER reads Cloud.CFG_KEY / Cloud.DEFAULT_URL) ---- */
  function getSupaCfg() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(CFG_KEY) || 'null') || {}; } catch (e) { }
    const forceLocal = !!saved.forceLocal;
    const url = String(saved.url || DEFAULT_URL || '').trim().replace(/\/+$/, '');
    const key = String(saved.key || DEFAULT_KEY || '').trim();
    const valid = !forceLocal && /^https:\/\/.+\.supabase\.co$/i.test(url) && key.length >= 20;
    return { url, key, forceLocal, valid, isSaved: !!(saved.url && saved.key) };
  }

  function saveSupaCfg(url, key, forceLocal = false) {
    const clean = {
      url: String(url || '').trim().replace(/\/+$/, ''),
      key: String(key || '').trim(),
      forceLocal: !!forceLocal
    };
    try { localStorage.setItem(CFG_KEY, JSON.stringify(clean)); } catch (e) { }
    return clean;
  }

  function isSameAsPersonalSync(url) {
    if (!url || typeof Cloud === 'undefined') return false;
    const personal = (Cloud.getConfig && Cloud.getConfig().url) || Cloud.DEFAULT_URL || '';
    return !!personal && url.toLowerCase().replace(/\/+$/, '') === personal.toLowerCase().replace(/\/+$/, '');
  }

  /* ---- Lazy-load @supabase/supabase-js v2 UMD only when Project #2 is used ---- */
  let _sdkPromise = null;
  const _clientCache = new Map();
  function loadSupabaseSDK() {
    if (window.supabase && typeof window.supabase.createClient === 'function') return Promise.resolve(window.supabase);
    if (_sdkPromise) return _sdkPromise;
    const urls = [
      'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js',
      'https://unpkg.com/@supabase/supabase-js@2/dist/umd/supabase.min.js'
    ];
    _sdkPromise = new Promise((resolve, reject) => {
      const tryLoad = idx => {
        if (idx >= urls.length) { _sdkPromise = null; reject(new Error('Failed to load Supabase SDK')); return; }
        const sc = document.createElement('script');
        sc.src = urls[idx]; sc.async = true;
        sc.onload = () => (window.supabase && window.supabase.createClient ? resolve(window.supabase) : tryLoad(idx + 1));
        sc.onerror = () => { sc.remove(); tryLoad(idx + 1); };
        document.head.appendChild(sc);
      };
      tryLoad(0);
    });
    return _sdkPromise;
  }

  async function getSupabaseClient(url, key) {
    const k = url + '|' + key;
    if (_clientCache.has(k)) return _clientCache.get(k);
    const sdk = await loadSupabaseSDK();
    // persistSession: false keeps Project #2 completely isolated from Project #1 auth/storage
    const client = sdk.createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      realtime: { params: { eventsPerSecond: 25 } }
    });
    _clientCache.set(k, client);
    return client;
  }

  /* =====================================================================
     Transport Layer: Supabase Realtime (Project #2) OR Local BroadcastChannel
     ===================================================================== */
  const Net = {
    mode: 'none', // 'supa' | 'local'
    ch: null,
    client: null,
    bc: null,
    peers: new Map(),
    self: null,
    onMsg: null,
    onPeers: null,

    async connect({ code, selfMeta, onMsg, onPeers }) {
      this.close();
      this.self = { ...selfMeta };
      this.onMsg = onMsg;
      this.onPeers = onPeers;
      this.peers = new Map([[selfMeta.id, { ...selfMeta }]]);

      const cfg = getSupaCfg();
      if (cfg.valid) {
        try {
          const client = await getSupabaseClient(cfg.url, cfg.key);
          this.client = client;
          this.mode = 'supa';
          const ch = client.channel('offy_room_' + code, {
            config: {
              broadcast: { self: false },   // quota saver: sender handles locally
              presence: { key: selfMeta.id }
            }
          });
          this.ch = ch;

          ch.on('broadcast', { event: 'ev' }, ({ payload }) => {
            if (payload && this.onMsg) this.onMsg(payload, payload._from || '');
          });

          ch.on('presence', { event: 'sync' }, () => {
            const st = ch.presenceState();
            const map = new Map();
            Object.entries(st).forEach(([k, metas]) => {
              const m = Array.isArray(metas) && metas.length ? metas[metas.length - 1] : null;
              if (m && m.id) map.set(m.id, m);
            });
            if (!map.has(this.self.id)) map.set(this.self.id, { ...this.self });
            this.peers = map;
            if (this.onPeers) this.onPeers(map);
          });

          await new Promise((resolve, reject) => {
            const to = setTimeout(() => reject(new Error('Realtime connection timeout')), 14000);
            ch.subscribe(async status => {
              if (status === 'SUBSCRIBED') {
                clearTimeout(to);
                try { await ch.track(this.self); } catch (e) { }
                resolve();
              } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                clearTimeout(to);
                reject(new Error('Realtime ' + status));
              }
            });
          });
          return 'supa';
        } catch (err) {
          console.warn('[Room] Supabase Realtime failed, falling back to local BroadcastChannel:', err);
          this.close();
          toast(L('เชื่อมต่อ Supabase Realtime ไม่สำเร็จ — สลับเป็นโหมดทดสอบในเครื่องชั่วคราว', 'Realtime connection failed — using local 2-tab mode'), { icon: 'info', ms: 3800 });
        }
      }

      // Local BroadcastChannel fallback (instant 2-tab testing on the same browser)
      this.mode = 'local';
      this.peers = new Map([[selfMeta.id, { ...selfMeta }]]);
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('offy_room_beta_' + code);
        this.bc = bc;
        bc.onmessage = e => {
          const d = e.data;
          if (!d || d._from === this.self.id) return;
          if (d._sys === 'join') {
            this.peers.set(d.p.id, d.p);
            bc.postMessage({ _sys: 'here', _from: this.self.id, p: this.self });
            if (this.onPeers) this.onPeers(this.peers);
          } else if (d._sys === 'here' || d._sys === 'upd') {
            this.peers.set(d.p.id, d.p);
            if (this.onPeers) this.onPeers(this.peers);
          } else if (d._sys === 'bye') {
            this.peers.delete(d.id);
            if (this.onPeers) this.onPeers(this.peers);
          } else if (d._sys === 'ev') {
            if (this.onMsg) this.onMsg(d.payload, d._from);
          }
        };
        bc.postMessage({ _sys: 'join', _from: this.self.id, p: this.self });
      }
      if (this.onPeers) this.onPeers(this.peers);
      return 'local';
    },

    send(payload) {
      const msg = { ...payload, _from: this.self ? this.self.id : '' };
      if (this.mode === 'supa' && this.ch) {
        this.ch.send({ type: 'broadcast', event: 'ev', payload: msg }).catch(() => { });
      } else if (this.mode === 'local' && this.bc) {
        try { this.bc.postMessage({ _sys: 'ev', _from: msg._from, payload: msg }); } catch (e) { }
      }
    },

    async updatePresence(patch) {
      if (!this.self) return;
      this.self = { ...this.self, ...patch };
      this.peers.set(this.self.id, { ...this.self });
      if (this.mode === 'supa' && this.ch) {
        try { await this.ch.track(this.self); } catch (e) { }
      } else if (this.mode === 'local' && this.bc) {
        try { this.bc.postMessage({ _sys: 'upd', _from: this.self.id, p: this.self }); } catch (e) { }
      }
      if (this.onPeers) this.onPeers(this.peers);
    },

    close() {
      if (this.ch) {
        const ch = this.ch, client = this.client;
        this.ch = null;
        try { ch.untrack(); } catch (e) { }
        try { if (client) client.removeChannel(ch); } catch (e) { }
      }
      if (this.bc) {
        try { this.bc.postMessage({ _sys: 'bye', _from: this.self ? this.self.id : '', id: this.self ? this.self.id : '' }); } catch (e) { }
        try { this.bc.close(); } catch (e) { }
        this.bc = null;
      }
      this.mode = 'none';
      this.peers = new Map();
    }
  };

  /* =====================================================================
     Room State & Controller
     ===================================================================== */
  const st = {
    pid: getPid(),
    nick: defaultNick(),
    color: '',
    code: '',
    phase: 'entry',   // 'entry' | 'lobby' | 'countdown' | 'play' | 'result'
    hostId: '',
    players: [],      // sorted array of player objects
    scores: {},       // pid -> { score, hits, misses, streak }
    cfg: { mode: 'quiz', src: '1', count: 12 }, // src: '1'..'6' | 'ALL' | 'C'
    matchId: 0,
    timers: new Set(),
    raf: 0,
    frozenUntil: 0,
    freezeTimer: 0,
    // Latency compensation & fair adjudication (eliminates Host 0ms advantage)
    myRtt: 0,         // Guest's measured round-trip ms to Host
    rtts: {},         // Host's map: guestPid -> rtt ms
    pingTimer: 0,
    pingBootTimer: 0,
    // Active game state (client + host)
    g: null,
    h: null           // Host-authoritative state
  };
  st.color = colorFor(st.pid);

  const isHost = () => !!st.code && st.hostId === st.pid;
  const playerById = id => st.players.find(p => p.id === id) || { id, name: '?', color: colorFor(id || 'x') };

  function later(fn, ms) {
    const id = setTimeout(() => { st.timers.delete(id); fn(); }, ms);
    st.timers.add(id);
    return id;
  }
  function clearGameTimers() {
    st.timers.forEach(t => clearTimeout(t));
    st.timers.clear();
    clearTimeout(st.freezeTimer); st.freezeTimer = 0;
    st.frozenUntil = 0;
    cancelAnimationFrame(st.raf); st.raf = 0;
  }

  /* ---- Word pool & compact Gate-safe payload helpers ---- */
  function availableSources() {
    const out = [];
    LEVELS.forEach(l => { if (levelWords(l).length >= 6) out.push({ id: String(l), label: `HSK ${l}` }); });
    if (out.length > 1) out.push({ id: 'ALL', label: L('สุ่มรวม', 'Mixed') });
    if (Store.d && (Store.d.customWords || []).length >= 6) out.push({ id: 'C', label: L('คำของฉัน', 'My words') });
    return out;
  }

  function pickWordPool(src, count) {
    let pool = [];
    if (src === 'ALL') pool = WORDS.filter(w => !w.custom);
    else if (src === 'C') pool = WORDS.filter(w => w.custom);
    else pool = levelWords(+src);
    if (pool.length < 4) pool = WORDS.slice();
    return shuffle(pool).slice(0, Math.min(count, pool.length));
  }

  function wordTuple(w) {
    return [w.id, w.zh, w.py || '', w.th || '', w.en || ''];
  }
  function tupleMean(t) {
    const s = S();
    if (s.showTh && t[3]) return t[3];
    return t[4] || t[3] || '';
  }

  function makeQuestionPack(words, mode) {
    return words.map((w, idx) => {
      const ds = distractors(w, 3);
      const opts = shuffle([w, ...ds]);
      const ans = opts.indexOf(w);
      const kind = mode === 'quiz' ? (idx % 2 === 0 ? 'zh' : 'mean') : 'zh';
      return {
        w: wordTuple(w),
        kind,
        opts: opts.map(wordTuple),
        ans
      };
    });
  }

  /* ---- Emit (Host -> all + local), EmitSync (fair synchronized render), Act (Any -> Host) ---- */
  function myHalfRtt() {
    if (isHost() || Net.mode !== 'supa') return 0;
    return Math.round((st.myRtt || 180) / 2);
  }
  function maxHalfRtt() {
    if (Net.mode !== 'supa') return 0;
    const guests = st.players.filter(p => p.id !== st.pid);
    if (!guests.length) return 0;
    let maxRtt = 0;
    guests.forEach(p => { maxRtt = Math.max(maxRtt, st.rtts[p.id] || 180); });
    return Math.round(maxRtt / 2);
  }
  /** Lead time so Host & Guests reveal questions / boards / lanterns at the exact same instant */
  function syncLeadMs() {
    if (st.players.length <= 1 || Net.mode !== 'supa') return 0;
    return clamp(maxHalfRtt() + 35, 90, 360);
  }
  /** Optimal fairness window: waits ONLY for slower players whose click could still be in flight (0ms extra wait when slowest player arrives first!) */
  function fairGraceFor(firstFrom) {
    if (st.players.length <= 1 || Net.mode !== 'supa') return 0;
    const maxH = maxHalfRtt();
    const fromH = firstFrom === st.pid ? 0 : Math.round((st.rtts[firstFrom] || 180) / 2);
    const gap = Math.max(0, maxH - fromH);
    if (gap === 0) return 0;
    return clamp(gap + 85, 130, 420);
  }
  /** Anti-spoof fair reaction time (ms since event became visible to everyone) */
  function fairElapsed(from, reportedMs, eventShownAt) {
    const rawHostElapsed = Math.max(40, Date.now() - eventShownAt);
    const half = from === st.pid ? 0 : Math.round((st.rtts[from] || 180) / 2);
    const est = Math.max(40, rawHostElapsed - half);
    const rep = +reportedMs;
    if (!Number.isFinite(rep) || rep <= 0) return est;
    const tol = Math.max(160, Math.round(half * 0.75) + 90);
    return Math.round(clamp(rep, Math.max(40, est - tol), rawHostElapsed + 80));
  }
  function compareClaims(a, b) {
    return Math.abs(a.ms - b.ms) <= 15 ? (a.tie - b.tie) : (a.ms - b.ms);
  }
  function updatePingBadge() {
    const el = $('#rmPingBadge'); if (!el) return;
    if (Net.mode !== 'supa') { el.textContent = L('ในเครื่อง · 0 ms', 'Local · 0 ms'); return; }
    if (isHost()) {
      const guests = st.players.filter(p => p.id !== st.pid);
      if (!guests.length) { el.textContent = L('โหมดแฟร์พร้อมใช้', 'Fair Sync Ready'); return; }
      const mh = maxHalfRtt();
      el.textContent = L(`ชดเชยดีเลย์ ~${mh} ms`, `Fair Sync ~${mh} ms`);
    } else {
      el.textContent = st.myRtt ? L(`ปิง ~${Math.round(st.myRtt / 2)} ms · แฟร์`, `Ping ~${Math.round(st.myRtt / 2)} ms · Fair`) : L('กำลังวัดปิง...', 'Measuring ping...');
    }
  }
  function sendPing() {
    if (!st.code || isHost() || Net.mode !== 'supa') return;
    Net.send({ t: 'ping', c: performance.now() });
  }
  function startPingLoop() {
    stopPingLoop();
    if (Net.mode !== 'supa') return;
    if (!isHost()) {
      sendPing();
      st.pingBootTimer = setTimeout(() => sendPing(), 1800);
      st.pingTimer = setInterval(() => sendPing(), 12000);
    }
  }
  function stopPingLoop() {
    clearTimeout(st.pingBootTimer); st.pingBootTimer = 0;
    clearInterval(st.pingTimer); st.pingTimer = 0;
  }

  function emit(msg) {
    Net.send(msg);
    onMsg(msg, st.pid);
  }
  function emitSync(msg) {
    const lead = syncLeadMs();
    const out = lead > 0 ? { ...msg, _lead: lead } : msg;
    Net.send(out);
    if (lead > 0) later(() => onMsg(msg, st.pid), lead);
    else onMsg(msg, st.pid);
    return lead;
  }
  function act(msg) {
    if (isHost()) hostHandle(msg, st.pid);
    else Net.send(msg);
  }

  /* ---- Presence reconciliation & Host election ---- */
  function onPeersChange(map) {
    const arr = Array.from(map.values()).sort((a, b) => (a.joinedAt - b.joinedAt) || a.id.localeCompare(b.id));
    const prevIds = new Set(st.players.map(p => p.id));
    const curIds = new Set(arr.map(p => p.id));
    const prevHost = st.hostId;

    st.players = arr;
    // Elect host: keep creator if present, else earliest joiner
    const explicitHost = arr.find(p => p.wantHost);
    st.hostId = (explicitHost ? explicitHost.id : (arr[0] ? arr[0].id : st.pid));

    // Ensure score entry exists for every player
    arr.forEach(p => {
      if (!st.scores[p.id]) st.scores[p.id] = { score: 0, hits: 0, misses: 0, streak: 0 };
    });

    // Clean up RTT entries for departed players
    prevIds.forEach(oldId => { if (!curIds.has(oldId)) delete st.rtts[oldId]; });

    // If Host changed, update ping loop accordingly
    if (prevHost && prevHost !== st.hostId) {
      if (st.hostId === st.pid) {
        stopPingLoop();
        toast(L('คุณกลายเป็นหัวหน้าห้องแล้ว', 'You are now the room host'), { icon: 'info', ms: 2400 });
        if (st.phase === 'play') {
          emit({ t: 'abort', reason: L('หัวหน้าห้องออกจากเกม — กลับสู่ล็อบบี้', 'Host left — returning to lobby') });
          return;
        }
      } else {
        startPingLoop();
      }
    }

    // If a player left during Memory Rush while holding open cards, release them!
    if (isHost() && st.phase === 'play' && st.cfg.mode === 'match' && st.h) {
      prevIds.forEach(oldId => {
        if (!curIds.has(oldId)) releasePlayerCards(oldId);
      });
    }

    // If I'm Host and a new player joined in lobby, send them current room config
    if (isHost() && st.phase === 'lobby') {
      const newcomer = arr.some(p => p.id !== st.pid && !prevIds.has(p.id));
      if (newcomer) Net.send({ t: 'cfg', cfg: st.cfg });
    }
    // If two players in the same lobby share an identical nickname, auto-suffix so they stay distinguishable
    if (st.phase === 'lobby') {
      const earlierSame = arr.filter(p => p.id !== st.pid && ((p.joinedAt < (Net.self?.joinedAt || 0)) || (p.joinedAt === (Net.self?.joinedAt || 0) && p.id < st.pid)) && p.name === st.nick).length;
      if (earlierSame > 0 && !/\s\(\d+\)$/.test(st.nick)) {
        st.nick = `${st.nick} (${earlierSame + 1})`;
        Net.updatePresence({ name: st.nick });
        return;
      }
    }

    if (st.phase === 'lobby') renderLobby();
    else if (st.phase === 'play') renderHUD();
  }

  /* ---- Incoming Broadcast message router ---- */
  function onMsg(msg, from) {
    if (!msg || !msg.t) return;
    const t = msg.t;

    // Guest actions & ping probes routed to Host
    if (isHost() && ['hello', 'ping', 'rtt', 'q_ans', 'm_flip', 'r_shoot', 'r_aim'].includes(t)) {
      hostHandle(msg, from);
      return;
    }

    if (t === 'pong') {
      if (msg.to === st.pid && Number.isFinite(+msg.c)) {
        const sample = clamp(Math.round(performance.now() - +msg.c), 12, 2000);
        st.myRtt = st.myRtt ? Math.round(st.myRtt * 0.55 + sample * 0.45) : sample;
        Net.send({ t: 'rtt', rtt: st.myRtt });
        updatePingBadge();
      }
      return;
    }

    // Synchronized render lead for Guests so Host & Guests reveal questions / boards / lanterns at the exact same millisecond
    if (!isHost() && msg._lead > 0 && !msg._delayed) {
      const wait = Math.max(0, Math.round(msg._lead - myHalfRtt()));
      if (wait > 8) {
        const copy = { ...msg, _delayed: true };
        later(() => onMsg(copy, from), wait);
        return;
      }
    }

    if (t === 'cfg') {
      if (msg.cfg) st.cfg = { ...st.cfg, ...msg.cfg };
      if (st.phase === 'lobby') renderLobby();
    } else if (t === 'cd') {
      st.matchId = msg.mid;
      if (msg.cfg) st.cfg = { ...st.cfg, ...msg.cfg };
      st.scores = {};
      st.players.forEach(p => { st.scores[p.id] = { score: 0, hits: 0, misses: 0, streak: 0 }; });
      showCountdown(msg.n || 3);
    } else if (t === 'start') {
      if (msg.mid !== st.matchId) st.matchId = msg.mid;
      if (msg.cfg) st.cfg = { ...st.cfg, ...msg.cfg };
      enterArena(msg);
    } else if (t === 'q_next') {
      if (st.phase === 'play' && st.cfg.mode === 'quiz') quizRenderQuestion(msg);
    } else if (t === 'q_win') {
      if (st.phase === 'play' && st.cfg.mode === 'quiz') quizOnWin(msg);
    } else if (t === 'q_miss') {
      if (st.phase === 'play' && st.cfg.mode === 'quiz') quizOnMiss(msg);
    } else if (t === 'q_to') {
      if (st.phase === 'play' && st.cfg.mode === 'quiz') quizOnTimeout(msg);
    } else if (t === 'm_open') {
      if (st.phase === 'play' && st.cfg.mode === 'match') matchOnOpen(msg);
    } else if (t === 'm_claim') {
      if (st.phase === 'play' && st.cfg.mode === 'match') matchOnClaim(msg);
    } else if (t === 'm_miss') {
      if (st.phase === 'play' && st.cfg.mode === 'match') matchOnMiss(msg);
    } else if (t === 'm_close') {
      if (st.phase === 'play' && st.cfg.mode === 'match') matchOnClose(msg);
    } else if (t === 'r_spawn') {
      if (st.phase === 'play' && st.cfg.mode === 'rain') rainOnSpawn(msg.d);
    } else if (t === 'r_aim_b') {
      if (st.phase === 'play' && st.cfg.mode === 'rain') rainOnAim(msg);
    } else if (t === 'r_pop') {
      if (st.phase === 'play' && st.cfg.mode === 'rain') rainOnPop(msg);
    } else if (t === 'r_esc') {
      if (st.phase === 'play' && st.cfg.mode === 'rain') rainOnEscape(msg);
    } else if (t === 'end') {
      if (msg.scores) st.scores = msg.scores;
      showResult();
    } else if (t === 'back_lobby') {
      clearGameTimers();
      st.g = null; st.h = null;
      st.phase = 'lobby';
      renderView();
    } else if (t === 'abort') {
      clearGameTimers();
      st.g = null; st.h = null;
      st.phase = 'lobby';
      if (msg.reason) toast(msg.reason, { icon: 'info', ms: 3000 });
      renderView();
    }
  }

  /* =====================================================================
     HOST-AUTHORITATIVE LOGIC (Runs ONLY on Host — 0 race conditions!)
     ===================================================================== */
  function hostHandle(msg, from) {
    if (!isHost()) return;
    const t = msg.t;
    if (t === 'hello') {
      Net.send({ t: 'cfg', cfg: st.cfg });
      return;
    }
    if (t === 'ping') {
      Net.send({ t: 'pong', to: from, c: msg.c });
      return;
    }
    if (t === 'rtt') {
      st.rtts[from] = clamp(+msg.rtt || 180, 12, 2000);
      updatePingBadge();
      return;
    }
    if (st.phase !== 'play' || !st.h) return;

    if (t === 'q_ans' && st.cfg.mode === 'quiz') {
      const h = st.h;
      if (msg.idx !== h.idx || h.solved) return;
      const now = Date.now();
      if ((h.frozen[from] || 0) > now) return;
      if (h.claims.some(c => c.u === from)) return;
      const sc = st.scores[from] || (st.scores[from] = { score: 0, hits: 0, misses: 0, streak: 0 });
      if (msg.opt === h.cur.ans) {
        const ms = fairElapsed(from, msg.ms, h.qStart);
        h.claims.push({ u: from, opt: msg.opt, ms, tie: Math.random() });
        const curIdx = h.idx, mid = st.matchId;
        const finalize = () => {
          if (!isHost() || st.matchId !== mid || !st.h || st.h.idx !== curIdx || st.h.solved) return;
          st.h.solved = true;
          clearTimeout(st.h.qTimer);
          clearTimeout(st.h.graceTimer);
          st.h.claims.sort(compareClaims);
          const win = st.h.claims[0], runner = st.h.claims[1] || null;
          const wsc = st.scores[win.u] || (st.scores[win.u] = { score: 0, hits: 0, misses: 0, streak: 0 });
          const speedBonus = Math.round(clamp(1 - win.ms / st.h.dur, 0, 1) * 50);
          const streakBonus = Math.min(40, wsc.streak * 10);
          const pts = 100 + speedBonus + streakBonus;
          wsc.score += pts; wsc.hits++; wsc.streak++;
          emit({
            t: 'q_win', idx: curIdx, u: win.u, opt: win.opt, pts, ms: win.ms,
            rival: runner ? { u: runner.u, ms: runner.ms } : null,
            scores: st.scores
          });
          later(() => { if (isHost() && st.matchId === mid && st.phase === 'play') hostQuizNext(); }, 1700);
        };
        const grace = fairGraceFor(h.claims[0].u);
        if (grace === 0 || h.claims.length >= st.players.length) {
          finalize();
        } else if (!h.graceTimer) {
          h.graceTimer = later(finalize, grace);
        }
      } else {
        sc.misses++; sc.streak = 0;
        h.frozen[from] = now + 1600;
        emit({ t: 'q_miss', idx: h.idx, u: from, opt: msg.opt, freezeMs: 1600 });
      }
      return;
    }

    if (t === 'm_flip' && st.cfg.mode === 'match') {
      const h = st.h, i = +msg.i;
      const card = h.cards[i];
      if (!card || card.owner || card.heldBy) return;
      const now = Date.now();
      if ((h.locked[from] || 0) > now) return;
      const hand = h.hands[from] || (h.hands[from] = []);
      let inFlight = 0;
      Object.values(h.pending).forEach(p => { if (p.claims.some(c => c.u === from)) inFlight++; });
      if (hand.length + inFlight >= 2) return;

      let pend = h.pending[i];
      if (!pend) pend = h.pending[i] = { claims: [], timer: 0 };
      if (pend.claims.some(c => c.u === from)) return;
      pend.claims.push({ u: from, ms: fairElapsed(from, msg.ms, h.boardAt), tie: Math.random() });

      const mid = st.matchId;
      const resolveFlip = () => {
        const curPend = h.pending[i];
        delete h.pending[i];
        if (!isHost() || st.matchId !== mid || st.phase !== 'play' || !st.h || !curPend) return;
        if (card.owner || card.heldBy) return;
        curPend.claims.sort(compareClaims);
        const now2 = Date.now();
        const winner = curPend.claims.find(c => (h.locked[c.u] || 0) <= now2 && (h.hands[c.u] || []).length < 2);
        if (!winner) return;
        const u = winner.u;
        const uHand = h.hands[u] || (h.hands[u] = []);
        card.heldBy = u;
        uHand.push(i);
        emit({ t: 'm_open', i, u });

        if (uHand.length === 2) {
          const [a, b] = uHand;
          const A = h.cards[a], B = h.cards[b];
          const sc = st.scores[u] || (st.scores[u] = { score: 0, hits: 0, misses: 0, streak: 0 });
          const ok = A.k !== B.k && (A.wIdx === B.wIdx || A.mean === B.mean);
          if (ok) {
            A.owner = B.owner = u;
            A.heldBy = B.heldBy = null;
            h.hands[u] = [];
            h.left--;
            const pts = 100 + Math.min(50, sc.streak * 15);
            sc.score += pts; sc.hits++; sc.streak++;
            emit({ t: 'm_claim', a, b, u, pts, scores: st.scores, left: h.left, zh: A.zh, mean: A.mean });
            if (h.left <= 0) {
              later(() => { if (isHost() && st.matchId === mid && st.phase === 'play') emit({ t: 'end', scores: st.scores }); }, 1100);
            }
          } else {
            sc.misses++; sc.streak = 0;
            h.locked[u] = Date.now() + 820;
            emit({ t: 'm_miss', a, b, u });
            later(() => {
              if (!isHost() || st.matchId !== mid || st.phase !== 'play' || !st.h) return;
              if (h.cards[a].heldBy === u) h.cards[a].heldBy = null;
              if (h.cards[b].heldBy === u) h.cards[b].heldBy = null;
              h.hands[u] = [];
              emit({ t: 'm_close', a, b, u });
            }, 780);
          }
        }
      };

      const grace = Math.min(fairGraceFor(pend.claims[0].u), 260);
      if (grace === 0 || pend.claims.length >= st.players.length) {
        clearTimeout(pend.timer);
        resolveFlip();
      } else if (!pend.timer) {
        pend.timer = later(resolveFlip, grace);
      }
      return;
    }

    if (t === 'r_aim' && st.cfg.mode === 'rain') {
      // Forward lightweight target-change indicator so friends see who is aiming where
      emit({ t: 'r_aim_b', id: +msg.id, u: from });
      return;
    }

    if (t === 'r_shoot' && st.cfg.mode === 'rain') {
      const h = st.h, d = h.live.get(+msg.id);
      if (!d || d.gone) return;
      if (d.claims.some(c => c.u === from)) return;
      d.claims.push({ u: from, ms: fairElapsed(from, msg.ms, d.bornAt), tie: Math.random() });
      const mid = st.matchId;
      const finalizeLantern = () => {
        if (!isHost() || st.matchId !== mid || st.phase !== 'play' || !st.h || d.gone) return;
        d.gone = true;
        clearTimeout(d.escTimer);
        clearTimeout(d.graceTimer);
        h.live.delete(d.id);
        h.left--;
        d.claims.sort(compareClaims);
        const win = d.claims[0], runner = d.claims[1] || null;
        const sc = st.scores[win.u] || (st.scores[win.u] = { score: 0, hits: 0, misses: 0, streak: 0 });
        const pts = (d.gold ? 200 : 100) + Math.min(50, sc.streak * 10);
        sc.score += pts; sc.hits++; sc.streak++;
        emit({
          t: 'r_pop', id: d.id, u: win.u, pts, gold: d.gold,
          diffMs: runner ? Math.max(10, runner.ms - win.ms) : 0,
          scores: st.scores, left: h.left
        });
        hostRainCheckWave();
      };
      const grace = fairGraceFor(d.claims[0].u);
      if (grace === 0 || d.claims.length >= st.players.length) {
        finalizeLantern();
      } else if (!d.graceTimer) {
        d.graceTimer = later(finalizeLantern, grace);
      }
    }
  }

  function releasePlayerCards(pid) {
    const h = st.h; if (!h || !h.cards) return;
    const held = [];
    h.cards.forEach((c, idx) => { if (c.heldBy === pid && !c.owner) { c.heldBy = null; held.push(idx); } });
    if (h.hands) delete h.hands[pid];
    if (held.length) emit({ t: 'm_close', list: held, u: pid });
  }

  /* ---- Host Match Launcher ---- */
  function hostStartMatch() {
    if (!isHost()) return;
    clearGameTimers();
    const mid = Date.now() + Math.floor(Math.random() * 999);
    st.matchId = mid;
    st.scores = {};
    st.players.forEach(p => { st.scores[p.id] = { score: 0, hits: 0, misses: 0, streak: 0 }; });

    const mode = st.cfg.mode;
    const count = mode === 'match' ? (st.cfg.count >= 14 ? 8 : 6) : clamp(+st.cfg.count || 10, 6, 20);
    const words = pickWordPool(st.cfg.src, count);
    if (words.length < 4) { toast(L('คำศัพท์ไม่พอสำหรับเล่น', 'Not enough words'), { icon: 'info' }); return; }

    // 3-2-1 countdown (synced across Host & Guests)
    const cdLead = emitSync({ t: 'cd', mid, cfg: st.cfg, n: 3 });

    later(() => {
      if (!isHost() || st.matchId !== mid) return;
      if (mode === 'quiz') {
        const pack = makeQuestionPack(words, 'quiz');
        st.h = { pack, idx: -1, cur: null, solved: false, qStart: 0, dur: 10000, qTimer: 0, graceTimer: 0, claims: [], frozen: {} };
        const sLead = emitSync({ t: 'start', mid, cfg: st.cfg, total: pack.length });
        later(() => { if (isHost() && st.matchId === mid) hostQuizNext(); }, Math.max(420, sLead + 140));
      } else if (mode === 'match') {
        const pairs = words.length;
        const raw = shuffle(words.flatMap((w, wIdx) => [
          { wIdx, k: 'zh', zh: w.zh, py: w.py || '', mean: meaningText(w), text: w.zh },
          { wIdx, k: 'm', zh: w.zh, py: w.py || '', mean: meaningText(w), text: meaningText(w) }
        ]));
        const compact = raw.map(c => [c.k, c.text, c.zh, c.py, c.mean]);
        const sLead = emitSync({ t: 'start', mid, cfg: st.cfg, pairs, cards: compact });
        st.h = {
          cards: raw.map(c => ({ ...c, owner: null, heldBy: null })),
          hands: {},
          locked: {},
          pending: {},
          boardAt: Date.now() + sLead,
          left: pairs
        };
      } else if (mode === 'rain') {
        const pack = makeQuestionPack(words, 'rain');
        st.h = { queue: pack, nextId: 1, live: new Map(), left: pack.length, spawnTimer: 0 };
        const sLead = emitSync({ t: 'start', mid, cfg: st.cfg, total: pack.length });
        later(() => { if (isHost() && st.matchId === mid) hostRainSpawn(); }, Math.max(450, sLead + 150));
      }
    }, 2400 + cdLead);
  }

  function hostQuizNext() {
    const h = st.h; if (!h || st.phase !== 'play') return;
    h.idx++;
    if (h.idx >= h.pack.length) {
      emit({ t: 'end', scores: st.scores });
      return;
    }
    const q = h.pack[h.idx];
    const lead = emitSync({ t: 'q_next', idx: h.idx, total: h.pack.length, kind: q.kind, w: q.w, opts: q.opts, dur: h.dur });
    h.cur = q; h.solved = false; h.qStart = Date.now() + lead; h.frozen = {}; h.claims = []; h.graceTimer = 0;
    const curIdx = h.idx, mid = st.matchId;
    h.qTimer = later(() => {
      if (!isHost() || st.matchId !== mid || !st.h || st.h.idx !== curIdx || st.h.solved) return;
      st.h.solved = true;
      clearTimeout(st.h.graceTimer);
      emit({ t: 'q_to', idx: curIdx, ans: q.ans });
      later(() => { if (isHost() && st.matchId === mid && st.phase === 'play') hostQuizNext(); }, 1650);
    }, h.dur + lead + 120);
  }

  function hostRainSpawn() {
    const h = st.h; if (!h || st.phase !== 'play') return;
    clearTimeout(h.spawnTimer);
    if (!h.queue.length) {
      if (h.live.size === 0) emit({ t: 'end', scores: st.scores });
      return;
    }
    if (h.live.size >= 4) {
      h.spawnTimer = later(() => hostRainSpawn(), 700);
      return;
    }
    const item = h.queue.shift();
    const gold = Math.random() < 0.2;
    const dur = gold ? 8200 : Math.max(8800, 11800 - (h.nextId * 120));
    const d = {
      id: h.nextId++,
      w: item.w,
      opts: item.opts,
      ans: item.ans,
      xPct: Number((0.14 + Math.random() * 0.72).toFixed(3)),
      dur,
      ph: Number((Math.random() * 6.28).toFixed(2)),
      amp: Math.round(5 + Math.random() * 6),
      gold,
      gone: false,
      claims: [],
      graceTimer: 0,
      bornAt: 0
    };
    const lead = emitSync({ t: 'r_spawn', d: { id: d.id, w: d.w, opts: d.opts, ans: d.ans, xPct: d.xPct, dur: d.dur, ph: d.ph, amp: d.amp, gold: d.gold } });
    d.bornAt = Date.now() + lead;
    h.live.set(d.id, d);

    const mid = st.matchId;
    d.escTimer = later(() => {
      if (!isHost() || st.matchId !== mid || !st.h || d.gone) return;
      d.gone = true;
      clearTimeout(d.graceTimer);
      h.live.delete(d.id);
      h.left--;
      emit({ t: 'r_esc', id: d.id, left: h.left });
      hostRainCheckWave();
    }, dur + lead + 300);

    if (h.queue.length) {
      const gap = h.live.size < 2 ? 1200 : 2100;
      h.spawnTimer = later(() => hostRainSpawn(), gap);
    }
  }

  function hostRainCheckWave() {
    const h = st.h; if (!h || st.phase !== 'play') return;
    if (!h.queue.length && h.live.size === 0) {
      const mid = st.matchId;
      later(() => { if (isHost() && st.matchId === mid && st.phase === 'play') emit({ t: 'end', scores: st.scores }); }, 700);
    } else if (h.queue.length && h.live.size < 2) {
      clearTimeout(h.spawnTimer);
      h.spawnTimer = later(() => hostRainSpawn(), 450);
    }
  }

  /* =====================================================================
     CLIENT RENDERING: Entry, Lobby, Countdown, Arena (3 Modes), Result
     ===================================================================== */
  function rootEl() { return $('#v-room'); }

  function renderView() {
    const v = rootEl(); if (!v) return;
    const playing = st.phase === 'play' || st.phase === 'result';
    v.classList.toggle('rm-playing', playing);
    v.classList.toggle('immersive', playing);
    document.body.classList.toggle('immersive', playing);

    if (st.phase === 'entry') renderEntry();
    else if (st.phase === 'lobby') renderLobby();
  }

  function serverBarHTML() {
    const cfg = getSupaCfg();
    const dotCls = cfg.valid ? 'cloud' : 'local';
    const txt = cfg.valid
      ? L('ออนไลน์ข้ามเครื่อง · Supabase Realtime (โปรเจกต์ที่ 2)', 'Online Cross-Device · Supabase Realtime (Project #2)')
      : L('โหมดทดสอบในเครื่อง (เปิด 2 แท็บแข่งกันได้ทันที)', 'Local 2-Tab Test Mode (open 2 tabs to play right away)');
    return `<div class="rm-srv-bar">
      <div class="rm-srv-state"><i class="rm-dot ${dotCls}"></i><span>${txt}</span></div>
      <button class="btn sm" id="rmSrvBtn">${ic('gear')}${L('ตั้งค่าเซิร์ฟเวอร์ (Project #2)', 'Server Setup (Project #2)')}</button>
    </div>`;
  }

  function renderEntry(prefillCode = '') {
    const v = rootEl();
    v.innerHTML = `
      <header class="ph">
        <button class="back-btn" data-up="/learn" aria-label="${T('กลับ')}">${ic('chev-l')}</button>
        <div class="ph-t">
          <p class="eyebrow">${L('โหมดเล่นกับเพื่อน · Real-time Beta', 'Multiplayer · Real-time Beta')}</p>
          <h1>${L('ห้องดวลมินิเกม', 'Duel Rooms')} <span class="rm-beta-tag">Beta</span></h1>
        </div>
      </header>
      <div class="rm-wrap">
        ${serverBarHTML()}
        <div class="rm-card">
          <h3>${ic('user')}${L('ชื่อเล่นในห้องดวล', 'Your Duel Nickname')}</h3>
          <div class="rm-nick-row">
            <input class="input" id="rmNick" maxlength="18" value="${esc(st.nick)}" placeholder="${L('ตั้งชื่อเล่น (ไม่ต้องสมัครสมาชิก)', 'Enter a nickname (no sign-up needed)')}">
          </div>
          <p class="note">${L('ระบบห้องดวลแยกออกจากบัญชีซิงค์ส่วนตัว 100% — เล่นแบบ Guest ได้ทันที หรือเชื่อมต่อ Supabase โปรเจกต์ที่ 2 เพื่อเล่นข้ามมือถือ/คอม', 'Completely isolated from your personal cloud sync — play as Guest locally across 2 tabs, or connect Supabase Project #2 for online play.')}</p>
        </div>

        <div class="rm-entry-grid">
          <div class="rm-card">
            <h3>${ic('plus')}${L('สร้างห้องดวลใหม่', 'Create a Room')}</h3>
            <p class="note">${L('เป็นหัวหน้าห้อง เลือกโหมด "แย่งกันตอบ / แย่งกันเปิดการ์ด / แย่งกันยิงโคมลอย" แล้วส่งรหัส 4 หลักหรือลิงก์ให้เพื่อน', 'Host a room, pick any of the 3 real-time racing modes, and share the 4-char code or invite link.')}</p>
            <button class="btn primary lg wide" id="rmCreateBtn">${ic('bolt')}${L('สร้างห้องเลย', 'Create Room')}</button>
          </div>
          <div class="rm-card">
            <h3>${ic('link')}${L('เข้าร่วมห้องของเพื่อน', 'Join a Room')}</h3>
            <p class="note">${L('กรอกรหัสห้อง 4 หลักที่เพื่อนส่งมา หรือเปิดผ่านลิงก์เชิญได้เลย', 'Enter the 4-character room code from your friend.')}</p>
            <div class="rm-join-row">
              <input class="input rm-code-input" id="rmJoinCode" maxlength="6" value="${esc(prefillCode)}" placeholder="K7M2" autocomplete="off">
              <button class="btn primary" id="rmJoinBtn">${L('เข้าห้อง', 'Join')}</button>
            </div>
          </div>
        </div>
      </div>`;

    $('#rmSrvBtn').onclick = () => openServerSetup();
    const saveNick = () => {
      const val = ($('#rmNick').value || '').trim().slice(0, 18) || defaultNick();
      st.nick = val;
      try { localStorage.setItem(NICK_KEY, val); } catch (e) { }
    };
    $('#rmNick').onchange = saveNick;
    $('#rmCreateBtn').onclick = () => { saveNick(); joinRoom(makeCode(), true); };
    const doJoin = () => {
      saveNick();
      const raw = ($('#rmJoinCode').value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (raw.length < 3) { toast(L('กรุณากรอกรหัสห้อง 4 หลัก', 'Please enter a room code'), { icon: 'info' }); return; }
      joinRoom(raw, false);
    };
    $('#rmJoinBtn').onclick = doJoin;
    $('#rmJoinCode').onkeydown = e => { if (e.key === 'Enter') doJoin(); };
  }

  async function joinRoom(code, wantHost) {
    clearGameTimers();
    st.code = code.toUpperCase();
    st.phase = 'lobby';
    st.players = [];
    st.scores = {};
    st.myRtt = 0;
    st.rtts = {};
    st.hostId = wantHost ? st.pid : '';

    // Ensure selected word source is valid for this device
    const srcs = availableSources();
    if (!srcs.some(x => x.id === st.cfg.src) && srcs.length) st.cfg.src = srcs[0].id;

    renderLobby(true);

    const selfMeta = {
      id: st.pid,
      name: st.nick,
      color: st.color,
      wantHost: !!wantHost,
      joinedAt: Date.now()
    };

    const transport = await Net.connect({
      code: st.code,
      selfMeta,
      onMsg,
      onPeers: onPeersChange
    });

    if (location.hash !== '#/room/' + st.code) {
      history.replaceState(null, '', location.pathname + '#/room/' + st.code);
    }

    if (!wantHost) Net.send({ t: 'hello' });
    startPingLoop();
    sfx('pop');
    if (transport === 'local') {
      toast(L(`เปิดห้อง ${st.code} แล้ว (ทดสอบ: เปิดอีกแท็บแล้วกรอกรหัส ${st.code})`, `Room ${st.code} ready — open another tab and enter ${st.code} to test!`), { icon: 'check', ms: 4200 });
    } else {
      toast(L(`เชื่อมต่อห้องออนไลน์ ${st.code} แล้ว!`, `Connected to online room ${st.code}!`), { icon: 'check', ms: 2600 });
    }
    renderLobby();
  }

  function inviteURL() {
    const base = location.origin + location.pathname;
    const cfg = getSupaCfg();
    let q = `?room=${encodeURIComponent(st.code)}`;
    // If Project #2 is configured in localStorage (not yet hardcoded), embed publishable config so friend connects right away
    if (cfg.valid && cfg.isSaved && (cfg.url !== DEFAULT_URL || cfg.key !== DEFAULT_KEY)) {
      try {
        const b64 = btoa(cfg.url + '|' + cfg.key).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        q += `&rs=${encodeURIComponent(b64)}`;
      } catch (e) { }
    }
    return base + q;
  }

  function renderLobby(connecting = false) {
    const v = rootEl(); if (!v) return;
    const host = isHost();
    const srcs = availableSources();
    const counts = st.cfg.mode === 'match'
      ? [{ v: 12, label: L('6 คู่ (12 บาน)', '6 pairs (12)') }, { v: 16, label: L('8 คู่ (16 บาน)', '8 pairs (16)') }]
      : [{ v: 8, label: L('8 ข้อ', '8') }, { v: 12, label: L('12 ข้อ', '12') }, { v: 16, label: L('16 ข้อ', '16') }];
    if (!counts.some(c => c.v === st.cfg.count)) st.cfg.count = counts[0].v;

    const rosterHTML = st.players.map(p => {
      const me = p.id === st.pid;
      const isH = p.id === st.hostId;
      return `<div class="rm-player ${me ? 'me' : ''}" style="--pc:${esc(p.color)}">
        <div class="rm-ava">${esc(Array.from(p.name || '?')[0].toUpperCase())}</div>
        <div class="rm-pinfo">
          <b>${esc(p.name)} ${me ? `<small style="color:var(--accent)">(${L('คุณ', 'You')})</small>` : ''}</b>
          <small>${isH ? L('หัวหน้าห้อง · กรรมการกลาง', 'Room Host') : L('ผู้ท้าชิง · พร้อมดวล', 'Challenger · Online')}</small>
        </div>
        <span class="rm-badge ${isH ? 'host' : 'ready'}">${isH ? 'HOST' : L('ออนไลน์', 'Online')}</span>
      </div>`;
    }).join('');

    v.innerHTML = `
      <header class="ph">
        <button class="back-btn" id="rmLeaveBtn" aria-label="${L('ออกจากห้อง', 'Leave room')}">${ic('chev-l')}</button>
        <div class="ph-t">
          <p class="eyebrow">${Net.mode === 'supa' ? L('Supabase Realtime (โปรเจกต์ที่ 2)', 'Supabase Realtime (Project #2)') : L('โหมดทดสอบในเครื่อง (BroadcastChannel)', 'Local 2-Tab Test Mode')}</p>
          <h1>${L('ล็อบบี้ห้องดวล', 'Duel Lobby')} <span class="rm-beta-tag">Beta</span></h1>
        </div>
      </header>
      <div class="rm-wrap">
        <div class="rm-lobby-top">
          <div class="rm-code-box">
            <div class="rm-code-val">${esc(st.code)}</div>
            <div class="rm-code-meta">
              <b>${L('รหัสห้องดวล', 'Room Code')}</b>
              <small>${connecting ? L('กำลังเชื่อมต่อ...', 'Connecting...') : L(`ผู้เล่นในห้อง ${st.players.length} คน`, `${st.players.length} player(s) in room`)} · <span id="rmPingBadge" class="rm-ping"></span></small>
            </div>
          </div>
          <div class="rm-lobby-acts">
            <button class="btn sm" id="rmCopyCode">${ic('copy')}${L('คัดลอกรหัส', 'Copy Code')}</button>
            <button class="btn sm primary" id="rmCopyLink">${ic('link')}${L('คัดลอกลิงก์เชิญ', 'Copy Invite Link')}</button>
            ${Net.mode !== 'supa' ? `<button class="btn sm" id="rmOpenTab">${ic('expand')}${L('เปิดแท็บที่ 2 ทดสอบ', 'Open 2nd Tab')}</button>` : ''}
            <button class="btn sm ghost" id="rmSrvBtn">${ic('gear')}</button>
          </div>
        </div>

        <div class="rm-lobby-grid">
          <div class="rm-card">
            <h3>${ic('pad')}${L('กติกาและมินิเกม', 'Game Settings')} ${!host ? `<span class="rm-badge">${L('หัวหน้าห้องเป็นผู้เลือก', 'Host controls')}</span>` : ''}</h3>
            <div class="rm-modes" id="rmModePick">
              ${MODES.map(m => `<button type="button" class="rm-mode ${st.cfg.mode === m.id ? 'on' : ''}" data-m="${m.id}" ${host ? '' : 'disabled'}>
                <span class="rm-mode-h">${ic(m.icon)}${esc(m.name)}</span>
                <small>${esc(m.sub)}</small>
              </button>`).join('')}
            </div>

            <div class="rm-cfg-row">
              <label>${L('ชุดคำศัพท์', 'Word Pack')}</label>
              <div class="rm-chips" id="rmSrcPick">
                ${srcs.map(s => `<button type="button" class="rm-chip ${st.cfg.src === s.id ? 'on' : ''}" data-src="${esc(s.id)}" ${host ? '' : 'disabled'}>${esc(s.label)}</button>`).join('')}
              </div>
            </div>

            <div class="rm-cfg-row">
              <label>${st.cfg.mode === 'match' ? L('ขนาดกระดาน (เท่ากันทุกจอ)', 'Board Size (identical on all screens)') : L('จำนวนโจทย์ / โคมลอย', 'Number of Questions / Lanterns')}</label>
              <div class="rm-chips" id="rmCntPick">
                ${counts.map(c => `<button type="button" class="rm-chip ${st.cfg.count === c.v ? 'on' : ''}" data-cnt="${c.v}" ${host ? '' : 'disabled'}>${esc(c.label)}</button>`).join('')}
              </div>
            </div>
          </div>

          <div class="rm-card">
            <h3>${ic('user')}${L('ผู้เล่นในห้อง', 'Players')} (${st.players.length})</h3>
            <div class="rm-roster">${rosterHTML || `<p class="note">${L('กำลังเชื่อมต่อ...', 'Connecting...')}</p>`}</div>
            <div class="rm-lobby-foot">
              ${host
                ? `<button class="btn primary lg wide" id="rmStartBtn" ${connecting ? 'disabled' : ''}>${ic('play')}${st.players.length < 2 ? L('เริ่มทดสอบเดี่ยว (หรือรอเพื่อนเข้า)', 'Start Solo Preview (or wait for friends)') : L(`เริ่มดวลเลย! (${st.players.length} คน)`, `Start Duel! (${st.players.length} players)`)}</button>`
                : `<p class="note" style="width:100%;text-align:center">${L('รอหัวหน้าห้องกดเริ่มเกม...', 'Waiting for host to start...')}</p>`}
            </div>
          </div>
        </div>
      </div>`;

    $('#rmLeaveBtn').onclick = () => leaveRoom();
    updatePingBadge();
    $('#rmSrvBtn').onclick = () => openServerSetup();
    $('#rmCopyCode').onclick = () => navigator.clipboard.writeText(st.code).then(() => toast(L(`คัดลอกรหัส ${st.code} แล้ว`, `Copied code ${st.code}`), { icon: 'check' }));
    $('#rmCopyLink').onclick = () => navigator.clipboard.writeText(inviteURL()).then(() => toast(L('คัดลอกลิงก์เชิญแล้ว! ส่งให้เพื่อนกดเข้าห้องได้เลย', 'Invite link copied!'), { icon: 'check' }));
    const openTab = $('#rmOpenTab');
    if (openTab) openTab.onclick = () => window.open(inviteURL(), '_blank');

    if (host) {
      $('#rmModePick').onclick = e => {
        const b = e.target.closest('[data-m]'); if (!b) return;
        st.cfg.mode = b.dataset.m;
        st.cfg.count = st.cfg.mode === 'match' ? 12 : 12;
        sfx('pop');
        Net.send({ t: 'cfg', cfg: st.cfg });
        renderLobby();
      };
      $('#rmSrcPick').onclick = e => {
        const b = e.target.closest('[data-src]'); if (!b) return;
        st.cfg.src = b.dataset.src;
        sfx('tap');
        Net.send({ t: 'cfg', cfg: st.cfg });
        renderLobby();
      };
      $('#rmCntPick').onclick = e => {
        const b = e.target.closest('[data-cnt]'); if (!b) return;
        st.cfg.count = +b.dataset.cnt;
        sfx('tap');
        Net.send({ t: 'cfg', cfg: st.cfg });
        renderLobby();
      };
      const startBtn = $('#rmStartBtn');
      if (startBtn) startBtn.onclick = () => hostStartMatch();
    }
  }

  function showCountdown(n) {
    st.phase = 'countdown';
    let old = $('#rmCd'); if (old) old.remove();
    const el = document.createElement('div');
    el.id = 'rmCd'; el.className = 'rm-cd';
    const mInfo = MODES.find(m => m.id === st.cfg.mode) || MODES[0];
    document.body.appendChild(el);
    const step = k => {
      if (!el.isConnected) return;
      el.innerHTML = `<div><div class="rm-cd-num">${k > 0 ? k : L('ลุย!', 'GO!')}</div><div class="rm-cd-sub">${esc(mInfo.name)}</div></div>`;
      sfx(k > 0 ? 'tick' : 'complete');
      if (k > 0) later(() => step(k - 1), 760);
      else later(() => el.remove(), 420);
    };
    step(n);
  }

  /* ---- Arena Frame & Live Scoreboard HUD ---- */
  function enterArena(initMsg) {
    const cd = $('#rmCd'); if (cd) cd.remove();
    // Only reset client UI animation/freeze timers here — never wipe Host match timers scheduled during emitSync!
    clearTimeout(st.freezeTimer); st.freezeTimer = 0; st.frozenUntil = 0;
    cancelAnimationFrame(st.raf); st.raf = 0;
    st.phase = 'play';
    const v = rootEl();
    v.classList.add('rm-playing', 'immersive');
    document.body.classList.add('immersive');

    const mInfo = MODES.find(m => m.id === st.cfg.mode) || MODES[0];
    v.innerHTML = `
      <div class="rm-top">
        <button class="ibtn" id="rmArenaQuit" aria-label="${L('กลับล็อบบี้', 'Back to lobby')}">${ic('x')}</button>
        <div class="rm-top-meta">
          <b>${esc(mInfo.name)} · ${st.cfg.src === 'ALL' ? L('สุ่มรวม', 'Mixed') : st.cfg.src === 'C' ? L('คำของฉัน', 'My words') : 'HSK ' + st.cfg.src}</b>
          <small id="rmProg">${L('เตรียมพร้อม...', 'Get ready...')}</small>
        </div>
        <span class="rm-ping-pill" id="rmPingBadge"></span>
        <span class="rm-room-tag">${esc(st.code)}</span>
      </div>
      <div class="rm-hud" id="rmHud"></div>
      <div class="rm-body">
        <div class="rm-stage" id="rmStage"></div>
        <div class="rm-result" id="rmResult" hidden></div>
      </div>`;

    $('#rmArenaQuit').onclick = async () => {
      const ok = await modal({
        title: L('ออกจากรอบดวล?', 'Leave this match?'),
        msg: isHost() ? L('คุณเป็นหัวหน้าห้อง หากออกจะพาทุกคนกลับไปที่ล็อบบี้', 'As host, leaving will return everyone to the lobby.') : L('คุณต้องการออกจากห้องดวลนี้หรือไม่', 'Do you want to leave this room?'),
        buttons: [
          { label: L('เล่นต่อ', 'Stay'), cls: 'primary', value: false },
          { label: isHost() ? L('กลับล็อบบี้ทุกคน', 'Return all to lobby') : L('ออกจากห้อง', 'Leave room'), cls: 'danger', value: true }
        ],
        dismiss: false
      });
      if (!ok) return;
      if (isHost()) emit({ t: 'back_lobby' });
      else leaveRoom();
    };

    renderHUD();
    updatePingBadge();

    if (st.cfg.mode === 'quiz') mountQuiz(initMsg);
    else if (st.cfg.mode === 'match') mountMatch(initMsg);
    else if (st.cfg.mode === 'rain') mountRain(initMsg);
  }

  function renderHUD(bumpId = '') {
    const hud = $('#rmHud'); if (!hud) return;
    const sorted = [...st.players].sort((a, b) => ((st.scores[b.id]?.score || 0) - (st.scores[a.id]?.score || 0)) || a.joinedAt - b.joinedAt);
    hud.innerHTML = sorted.map((p, idx) => {
      const sc = st.scores[p.id]?.score || 0;
      return `<div class="rm-pill ${p.id === st.pid ? 'me' : ''} ${p.id === bumpId ? 'bump' : ''}" style="--pc:${esc(p.color)}">
        <span class="rm-pill-dot">${idx + 1}</span>
        <span class="rm-pill-name">${esc(p.name)}</span>
        <span class="rm-pill-sc">${sc}</span>
      </div>`;
    }).join('');
  }

  function showFreeze(hostEl, ms, label) {
    if (!hostEl) return;
    st.frozenUntil = Date.now() + ms;
    clearTimeout(st.freezeTimer);
    let ov = hostEl.querySelector('.rm-freeze');
    if (!ov) { ov = document.createElement('div'); ov.className = 'rm-freeze'; hostEl.appendChild(ov); }
    ov.textContent = label || L(`พลาด! ล็อกมือ ${(ms / 1000).toFixed(1)} วิ`, `Missed! Frozen ${(ms / 1000).toFixed(1)}s`);
    st.freezeTimer = setTimeout(() => { if (ov.isConnected) ov.remove(); st.frozenUntil = 0; }, ms);
  }

  /* =====================================================================
     MODE 1: QUICK-DRAW QUIZ (แย่งกันตอบ)
     ===================================================================== */
  function mountQuiz(initMsg) {
    st.g = { idx: -1, total: initMsg.total || 10, locked: true, startAt: 0, dur: 10000, cur: null };
    $('#rmStage').innerHTML = `
      <div class="rm-q-board" id="rmQBoard">
        <div class="rm-q-tbar"><i id="rmQTbar"></i></div>
        <div class="rm-q-k" id="rmQK">${L('เตรียมพร้อม...', 'Get ready...')}</div>
        <div class="rm-q-main hz" id="rmQMain">...</div>
        <div class="rm-q-py pyx" id="rmQPy"></div>
        <div class="rm-q-banner" id="rmQBan"></div>
      </div>
      <div class="rm-q-opts" id="rmQOpts"></div>`;

    $('#rmQOpts').onclick = e => {
      const b = e.target.closest('.choice'); if (!b) return;
      quizPick(+b.dataset.o);
    };

    const tick = () => {
      if (st.phase !== 'play' || st.cfg.mode !== 'quiz' || !st.g) return;
      const bar = $('#rmQTbar');
      if (bar && !st.g.locked && st.g.startAt) {
        const rem = clamp(1 - (Date.now() - st.g.startAt) / st.g.dur, 0, 1);
        bar.style.transform = `scaleX(${rem})`;
        bar.classList.toggle('low', rem < 0.28);
      }
      st.raf = requestAnimationFrame(tick);
    };
    st.raf = requestAnimationFrame(tick);
  }

  function quizRenderQuestion(msg) {
    const g = st.g; if (!g) return;
    g.idx = msg.idx; g.cur = msg; g.locked = false; g.answered = false;
    g.startAt = Date.now(); g.shownPerf = performance.now(); g.dur = msg.dur || 10000;
    clearTimeout(st.freezeTimer); st.frozenUntil = 0;
    $('#rmProg').textContent = `${L('ข้อที่', 'Q')} ${msg.idx + 1} / ${msg.total}`;
    const isZh = msg.kind === 'zh';
    $('#rmQK').textContent = isZh ? L('แย่งกันเลือกความหมายให้ไวที่สุด!', 'Fastest right meaning wins!') : L('แย่งกันเลือกคำจีนให้ไวที่สุด!', 'Fastest right Chinese word wins!');
    const main = $('#rmQMain');
    main.className = isZh ? 'rm-q-main hz' : 'rm-q-main mean';
    main.textContent = isZh ? msg.w[1] : tupleMean(msg.w);
    const py = $('#rmQPy'); py.textContent = msg.w[2] || ''; py.classList.remove('show');
    $('#rmQBan').textContent = '';
    const bar = $('#rmQTbar'); if (bar) { bar.style.transform = 'scaleX(1)'; bar.classList.remove('low'); }

    $('#rmQOpts').innerHTML = msg.opts.map((o, i) => `<button class="choice" data-o="${i}"><kbd>${i + 1}</kbd>${
      isZh ? `<span>${esc(tupleMean(o))}</span>` : `<span class="hz" style="font-size:calc(24px * var(--s-hz))">${esc(o[1])}</span><small class="pyx o-py">${esc(o[2])}</small>`
    }</button>`).join('');
    if (isZh && S().autoSpeak) TTS.speak(msg.w[1]);
    sfx('swoosh');
  }

  function quizPick(optIdx) {
    const g = st.g;
    if (!g || g.locked || g.answered || Date.now() < st.frozenUntil) return;
    g.answered = true;
    const ms = Math.max(50, Math.round(performance.now() - (g.shownPerf || performance.now())));
    const btn = $(`#rmQOpts .choice[data-o="${optIdx}"]`);
    if (btn) btn.classList.add('rm-picked');
    sfx('tap');
    act({ t: 'q_ans', idx: g.idx, opt: optIdx, ms });
  }

  function quizOnWin(msg) {
    const g = st.g; if (!g || msg.idx !== g.idx) return;
    g.locked = true;
    $$('#rmQOpts .choice.rm-picked').forEach(b => b.classList.remove('rm-picked'));
    st.scores = msg.scores || st.scores;
    renderHUD(msg.u);
    const p = playerById(msg.u);
    const btn = $(`#rmQOpts .choice[data-o="${msg.opt}"]`);
    if (btn) {
      btn.classList.add('rm-win');
      btn.insertAdjacentHTML('beforeend', `<span class="rm-win-tag" style="--pc:${esc(p.color)}">${esc(p.name)}</span>`);
    }
    const py = $('#rmQPy'); if (py) py.classList.add('show');
    if (msg.rival && msg.rival.u) {
      const rv = playerById(msg.rival.u);
      const diff = Math.max(0.01, (msg.rival.ms - msg.ms) / 1000).toFixed(2);
      $('#rmQBan').innerHTML = `<span style="color:${esc(p.color)}">⚡ ${esc(p.name)}</span> ${L(`เฉือนชนะ ${esc(rv.name)} แค่ ${diff} วิ! (${(msg.ms / 1000).toFixed(2)} วิ · +${msg.pts})`, `edged out ${esc(rv.name)} by ${diff}s! (${(msg.ms / 1000).toFixed(2)}s · +${msg.pts})`)}`;
    } else {
      $('#rmQBan').innerHTML = `<span style="color:${esc(p.color)}">⚡ ${esc(p.name)}</span> ${L(`คว้าข้อนี้ใน ${(msg.ms / 1000).toFixed(2)} วิ (+${msg.pts})`, `won in ${(msg.ms / 1000).toFixed(2)}s (+${msg.pts})`)}`;
    }
    const board = $('#rmQBoard');
    if (msg.u === st.pid) {
      sfx('correct', 3); buzz(18);
      if (board) GX.burst(board, board.clientWidth / 2, board.clientHeight / 2, { n: 26, color: p.color, dist: 110 });
    } else {
      sfx('pop');
    }
  }

  function quizOnMiss(msg) {
    const g = st.g; if (!g || msg.idx !== g.idx) return;
    if (msg.u === st.pid) {
      g.answered = false;
      $$('#rmQOpts .choice.rm-picked').forEach(b => b.classList.remove('rm-picked'));
      const btn = $(`#rmQOpts .choice[data-o="${msg.opt}"]`);
      if (btn) { btn.classList.add('rm-miss'); GX.shake(btn, 7); }
      sfx('wrong'); buzz([22, 40, 22]);
      showFreeze($('#rmQOpts'), msg.freezeMs || 1600, L('พลาด! ล็อกมือ 1.6 วิ', 'Missed! Frozen 1.6s'));
    } else {
      const p = playerById(msg.u);
      const ban = $('#rmQBan');
      if (ban && !g.locked) ban.textContent = L(`${p.name} กดพลาด — ชิงตอบเลย!`, `${p.name} missed — strike now!`);
    }
  }

  function quizOnTimeout(msg) {
    const g = st.g; if (!g || msg.idx !== g.idx) return;
    g.locked = true;
    const btn = $(`#rmQOpts .choice[data-o="${msg.ans}"]`);
    if (btn) btn.classList.add('rm-win');
    const py = $('#rmQPy'); if (py) py.classList.add('show');
    $('#rmQBan').textContent = L('หมดเวลา! ไม่มีใครคว้าข้อนี้ได้', 'Time up! Nobody claimed this one');
    sfx('fail');
  }

  /* =====================================================================
     MODE 2: SHARED-BOARD MEMORY RUSH (แย่งกันเปิดการ์ด)
     ===================================================================== */
  function mountMatch(initMsg) {
    const cards = initMsg.cards || [];
    const pairs = initMsg.pairs || Math.floor(cards.length / 2);
    st.g = { cards, pairs, left: pairs, boardAt: performance.now() };
    const n = cards.length;
    const cols = n <= 12 ? (innerWidth < 520 ? 3 : 4) : 4;
    const rows = Math.ceil(n / cols);

    $('#rmProg').textContent = L(`เหลือ ${pairs} คู่ · แย่งกันเปิดสด!`, `${pairs} pairs left · Free-for-all!`);
    $('#rmStage').innerHTML = `
      <div class="m-table wood mw-table rm-mw-table">
        <div class="mw-grid rm-mw-grid" id="rmMwGrid" style="--cols:${cols};--rows:${rows}">
          ${cards.map((c, i) => {
            const isZh = c[0] === 'zh', len = Array.from(c[1]).length;
            return `<button class="mw rm-mw" data-i="${i}" style="--d:${i * 35}ms">
              <span class="mw-in ${c[0]}${isZh && len >= 3 ? ' l' + Math.min(4, len) : ''}">
                ${isZh ? `<b class="hz">${esc(c[1])}</b>` : `<b>${esc(c[1])}</b>`}
              </span>
              <i class="sh l"></i><i class="sh r"></i>
            </button>`;
          }).join('')}
        </div>
      </div>
      <div class="m-panel">
        <div class="mw-found" id="rmFound"></div>
      </div>`;

    $('#rmMwGrid').onclick = e => {
      const btn = e.target.closest('.rm-mw'); if (!btn) return;
      if (btn.classList.contains('open') || btn.classList.contains('got') || btn.classList.contains('rm-tapping')) return;
      btn.classList.add('rm-tapping');
      later(() => btn.classList.remove('rm-tapping'), 650);
      const ms = Math.max(40, Math.round(performance.now() - (st.g ? st.g.boardAt : performance.now())));
      act({ t: 'm_flip', i: +btn.dataset.i, ms });
    };
    sfx('gather', 0);
  }

  function matchOnOpen(msg) {
    const btn = $(`#rmMwGrid .rm-mw[data-i="${msg.i}"]`); if (!btn) return;
    const p = playerById(msg.u);
    btn.classList.remove('rm-tapping');
    btn.classList.add('open', 'rm-held');
    btn.style.setProperty('--pc', p.color);
    let tag = btn.querySelector('.rm-mw-tag');
    if (!tag) { tag = document.createElement('span'); tag.className = 'rm-mw-tag'; btn.appendChild(tag); }
    tag.textContent = p.name;
    sfx('flip');
    if (msg.u === st.pid && S().autoSpeak && st.g && st.g.cards[msg.i] && st.g.cards[msg.i][0] === 'zh') {
      TTS.speak(st.g.cards[msg.i][2]);
    }
  }

  function matchOnClaim(msg) {
    st.scores = msg.scores || st.scores;
    renderHUD(msg.u);
    const p = playerById(msg.u);
    const applyGot = () => {
      [msg.a, msg.b].forEach(i => {
        const btn = $(`#rmMwGrid .rm-mw[data-i="${i}"]`); if (!btn) return;
        btn.classList.remove('rm-held');
        btn.classList.add('open', 'got');
        btn.style.setProperty('--pc', p.color);
        let tag = btn.querySelector('.rm-mw-tag');
        if (!tag) { tag = document.createElement('span'); tag.className = 'rm-mw-tag'; btn.appendChild(tag); }
        tag.textContent = `${p.name} +${msg.pts}`;
      });
      const stage = $('#rmStage'), bEl = $(`#rmMwGrid .rm-mw[data-i="${msg.b}"]`);
      if (stage && bEl) {
        const [x, y] = GX.at(bEl, stage);
        GX.burst(stage, x, y, { n: 20, color: p.color, dist: 72 });
        GX.text(stage, x, y - 16, `+${msg.pts} ${p.name}`, '');
      }
      if (msg.u === st.pid) { sfx('correct', 2); buzz(16); } else sfx('pop');
      const prog = $('#rmProg'); if (prog) prog.textContent = L(`เหลือ ${msg.left} คู่`, `${msg.left} pairs left`);
      const f = $('#rmFound');
      if (f) f.insertAdjacentHTML('afterbegin', `<span class="mw-chip" style="border:1.5px solid ${esc(p.color)}"><b class="hz">${esc(msg.zh)}</b>${esc(msg.mean)}</span>`);
    };
    later(applyGot, 260);
  }

  function matchOnMiss(msg) {
    [msg.a, msg.b].forEach(i => {
      const btn = $(`#rmMwGrid .rm-mw[data-i="${i}"]`);
      if (btn) GX.shake(btn, 6);
    });
    if (msg.u === st.pid) { sfx('wrong'); buzz([18, 35, 18]); }
  }

  function matchOnClose(msg) {
    const idxs = msg.list || [msg.a, msg.b];
    idxs.forEach(i => {
      const btn = $(`#rmMwGrid .rm-mw[data-i="${i}"]`);
      if (!btn || btn.classList.contains('got')) return;
      btn.classList.remove('open', 'rm-held');
      btn.style.removeProperty('--pc');
      const tag = btn.querySelector('.rm-mw-tag'); if (tag) tag.remove();
    });
  }

  /* =====================================================================
     MODE 3: SKY LANTERN SNIPE (แย่งกันยิงโคมลอย)
     ===================================================================== */
  function mountRain(initMsg) {
    st.g = {
      total: initMsg.total || 12,
      left: initMsg.total || 12,
      drops: new Map(), // id -> drop obj
      aims: new Map(),  // pid -> lanternId
      targetId: 0
    };
    $('#rmProg').textContent = L(`โคมลอยเหลือ ${st.g.left} ดวง · แย่งกันยิง!`, `${st.g.left} lanterns left · Snipe them!`);
    const stars = Array.from({ length: 30 }, () => `<i class="r-star" style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 80).toFixed(1)}%;--tw:${(1.5 + Math.random() * 3).toFixed(1)}s"></i>`).join('');
    $('#rmStage').innerHTML = `
      <div class="m-table r-field r-night rm-rain-field" id="rmRField">${stars}</div>
      <div class="rm-rain-panel" id="rmRPanel">
        <div class="rm-rain-target" id="rmRTarget">${L('แตะโคมลอยเพื่อเล็งเป้าหมาย', 'Tap a lantern to aim')}</div>
        <div class="choices r-opts" id="rmROpts"></div>
      </div>`;

    $('#rmRField').onclick = e => {
      const lt = e.target.closest('.lantern'); if (!lt) return;
      rainAim(+lt.dataset.id);
    };
    $('#rmROpts').onclick = e => {
      const b = e.target.closest('.choice'); if (!b) return;
      rainShoot(+b.dataset.o, b);
    };

    // Smooth 60fps local animation for all spawned lanterns (0 network traffic!)
    const loop = now => {
      if (st.phase !== 'play' || st.cfg.mode !== 'rain' || !st.g) return;
      const field = $('#rmRField');
      if (field) {
        const H = field.clientHeight;
        st.g.drops.forEach(d => {
          if (d.gone || !d.el) return;
          const p = clamp((now - d.born) / d.dur, 0, 1.08);
          const sx = Math.sin((now - d.born) / 680 + d.ph) * d.amp;
          const sy = H + 12 - p * (H + 108);
          d.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0)`;
        });
      }
      st.raf = requestAnimationFrame(loop);
    };
    st.raf = requestAnimationFrame(loop);
  }

  function rainOnSpawn(d) {
    const g = st.g, field = $('#rmRField');
    if (!g || !field) return;
    const len = Array.from(d.w[1] || '').length;
    const lenCls = len >= 4 ? ' l4' : len === 3 ? ' l3' : len === 2 ? ' l2' : '';
    const el = document.createElement('button');
    el.className = 'lantern' + (d.gold ? ' gold' : '') + lenCls;
    el.dataset.id = d.id;
    el.style.left = (d.xPct * 100).toFixed(1) + '%';
    el.innerHTML = `${d.gold ? `<span class="rm-gold-badge">×2</span>` : ''}<span class="lt-body hz">${esc(d.w[1])}</span><span class="rm-aims"></span>`;
    field.appendChild(el);
    const obj = { ...d, el, born: performance.now(), gone: false };
    g.drops.set(d.id, obj);
    if (!g.targetId || !g.drops.has(g.targetId)) rainAim(d.id, true);
  }

  function rainAim(id, silent = false) {
    const g = st.g; if (!g) return;
    const d = g.drops.get(id); if (!d || d.gone) return;
    const changed = g.targetId !== id;
    g.targetId = id;
    g.drops.forEach(x => { if (x.el) x.el.classList.toggle('aim', x.id === id); });
    $('#rmRTarget').innerHTML = `${L('กำลังเล็ง:', 'Aiming:')} <span class="hz">${esc(d.w[1])}</span>${d.gold ? ` <span class="rm-beta-tag">×2</span>` : ''}`;
    $('#rmROpts').innerHTML = d.opts.map((o, i) => `<button class="choice" data-o="${i}"><kbd>${i + 1}</kbd><span>${esc(tupleMean(o))}</span></button>`).join('');
    if (changed) {
      if (!silent) sfx('tap');
      act({ t: 'r_aim', id });
    }
  }

  function rainOnAim(msg) {
    const g = st.g; if (!g) return;
    g.aims.set(msg.u, msg.id);
    // Redraw tiny aim dots on all live lanterns
    g.drops.forEach(d => {
      const box = d.el && d.el.querySelector('.rm-aims'); if (!box) return;
      let html = '';
      g.aims.forEach((lid, uid) => {
        if (lid !== d.id) return;
        const p = playerById(uid);
        html += `<i class="rm-aim-dot" style="--pc:${esc(p.color)}" title="${esc(p.name)}">${esc(Array.from(p.name)[0].toUpperCase())}</i>`;
      });
      box.innerHTML = html;
    });
  }

  function rainShoot(optIdx, btn) {
    const g = st.g;
    if (!g || Date.now() < st.frozenUntil) return;
    const d = g.drops.get(g.targetId);
    if (!d || d.gone || d.shooting) return;
    if (optIdx === d.ans) {
      d.shooting = true;
      if (btn) btn.classList.add('rm-picked');
      if (d.el) d.el.classList.add('rm-shooting');
      later(() => { d.shooting = false; if (btn) btn.classList.remove('rm-picked'); if (d.el) d.el.classList.remove('rm-shooting'); }, 700);
      const ms = Math.max(40, Math.round(performance.now() - d.born));
      act({ t: 'r_shoot', id: d.id, ms });
    } else {
      if (btn) { btn.classList.add('wrong'); GX.shake(btn, 6); }
      sfx('wrong'); buzz([20, 40, 20]);
      showFreeze($('#rmROpts'), 1300, L('ยิงพลาด! ล็อกเป้า 1.3 วิ', 'Missed! Reloading 1.3s'));
    }
  }

  function rainRetarget() {
    const g = st.g; if (!g) return;
    const live = Array.from(g.drops.values()).filter(d => !d.gone).sort((a, b) => a.born - b.born);
    if (live.length) rainAim(live[0].id, true);
    else {
      g.targetId = 0;
      const t = $('#rmRTarget'), o = $('#rmROpts');
      if (t) t.textContent = L('รอโคมลอยดวงถัดไป...', 'Waiting for next lantern...');
      if (o) o.innerHTML = '';
    }
  }

  function rainOnPop(msg) {
    const g = st.g; if (!g) return;
    st.scores = msg.scores || st.scores;
    renderHUD(msg.u);
    $('#rmProg').textContent = L(`โคมลอยเหลือ ${msg.left} ดวง`, `${msg.left} lanterns left`);
    const d = g.drops.get(msg.id);
    if (d && !d.gone) {
      d.gone = true;
      const p = playerById(msg.u), field = $('#rmRField');
      if (d.el && field) {
        const [x, y] = GX.at(d.el, field);
        d.el.classList.add('boom');
        setTimeout(() => d.el && d.el.remove(), 480);
        GX.burst(field, x, y, { n: msg.gold ? 36 : 24, dist: msg.gold ? 130 : 95, color: msg.gold ? '#ffe47a' : p.color });
        const diffTxt = msg.diffMs ? ` (${L('เฉือน', 'by')} ${(msg.diffMs / 1000).toFixed(2)}s)` : '';
        GX.text(field, x, y - 16, `+${msg.pts} ${p.name}${diffTxt}`, msg.gold ? 'big' : '');
      }
      if (msg.u === st.pid) {
        sfx('correct', msg.gold ? 5 : 2); buzz(16);
        if (S().autoSpeak) TTS.speak(d.w[1]);
      } else sfx('pop');
      g.drops.delete(msg.id);
      if (g.targetId === msg.id) rainRetarget();
    }
  }

  function rainOnEscape(msg) {
    const g = st.g; if (!g) return;
    $('#rmProg').textContent = L(`โคมลอยเหลือ ${msg.left} ดวง`, `${msg.left} lanterns left`);
    const d = g.drops.get(msg.id);
    if (d && !d.gone) {
      d.gone = true;
      if (d.el) { d.el.classList.add('away'); setTimeout(() => d.el && d.el.remove(), 600); }
      g.drops.delete(msg.id);
      if (g.targetId === msg.id) rainRetarget();
    }
  }

  /* =====================================================================
     END-OF-MATCH PODIUM & REMATCH
     ===================================================================== */
  function showResult() {
    clearGameTimers();
    st.phase = 'result';
    const box = $('#rmResult'); if (!box) return;
    const ranked = [...st.players].sort((a, b) => {
      const sa = st.scores[a.id] || { score: 0, hits: 0 };
      const sb = st.scores[b.id] || { score: 0, hits: 0 };
      return (sb.score - sa.score) || (sb.hits - sa.hits);
    });
    const winner = ranked[0];
    const iWon = winner && winner.id === st.pid;
    const mInfo = MODES.find(m => m.id === st.cfg.mode) || MODES[0];

    box.innerHTML = `<div class="rm-res-panel" role="dialog" aria-label="${L('สรุปผลการดวล', 'Duel Results')}">
      <div>
        <span class="rm-beta-tag">${esc(mInfo.name)} · ${esc(st.code)}</span>
        <h2 style="margin-top:8px">${winner ? (iWon ? L('คุณชนะการดวล!', 'You Won!') : L(`${winner.name} คว้าชัย!`, `${winner.name} Wins!`)) : L('จบรอบแล้ว', 'Match Over')}</h2>
      </div>
      <div class="rm-podium">
        ${ranked.map((p, idx) => {
          const sc = st.scores[p.id] || { score: 0, hits: 0, misses: 0 };
          return `<div class="rm-rank-row ${idx === 0 ? 'r1' : ''}" style="--pc:${esc(p.color)}">
            <span class="rm-rank-no">#${idx + 1}</span>
            <div class="rm-ava">${esc(Array.from(p.name)[0].toUpperCase())}</div>
            <div class="rm-pinfo">
              <b>${esc(p.name)} ${p.id === st.pid ? `(${L('คุณ', 'You')})` : ''}</b>
              <small>${L(`เก็บได้ ${sc.hits} · พลาด ${sc.misses}`, `${sc.hits} hits · ${sc.misses} misses`)}</small>
            </div>
            <span class="rm-rank-pts">${sc.score}</span>
          </div>`;
        }).join('')}
      </div>
      <div class="grid2">
        ${isHost()
          ? `<button class="btn primary lg" id="rmRematch">${ic('retry')}${L('ดวลอีกรอบ (ล็อบบี้)', 'Rematch / Lobby')}</button>`
          : `<button class="btn" id="rmWaitLobby" disabled>${L('รอหัวหน้าห้องเริ่มรอบใหม่...', 'Waiting for host...')}</button>`}
        <button class="btn lg" id="rmExitRes">${L('ออกจากห้อง', 'Leave Room')}</button>
      </div>
    </div>`;
    box.hidden = false;

    if (iWon) { sfx('complete'); if (typeof Fx !== 'undefined' && Fx.confetti) Fx.confetti(); buzz([18, 40, 18, 40, 30]); }
    else sfx('star', 0);

    const rem = $('#rmRematch');
    if (rem) rem.onclick = () => emit({ t: 'back_lobby' });
    $('#rmExitRes').onclick = () => leaveRoom();
  }

  /* =====================================================================
     PROJECT #2 SERVER SETUP SHEET (Zero SQL Tables Needed!)
     ===================================================================== */
  function openServerSetup() {
    const cfg = getSupaCfg();
    const sameWarn = isSameAsPersonalSync(cfg.url);
    Sheet.open(`
      <div class="sheet-h">
        <div>
          <h3>${ic('gear')} ${L('ตั้งค่าเซิร์ฟเวอร์ห้องดวล (Supabase โปรเจกต์ที่ 2)', 'Duel Server Setup (Supabase Project #2)')}</h3>
          <p>${L('แยกขาดจากบัญชีซิงค์ส่วนตัว 100% — ไม่ต้องสร้างตาราง SQL เลย ใช้แค่ Realtime Broadcast + Presence', '100% isolated from personal cloud sync — zero SQL tables needed, pure Realtime Broadcast + Presence')}</p>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px">
        <div class="rm-tip-box">
          <b>${L('วิธีเปิดโปรเจกต์ที่ 2 (ฟรี ในบัญชี Supabase เดิม — ใช้เวลา 30 วิ):', 'How to create Project #2 (Free on your Supabase account — 30 sec):')}</b><br>
          1. ${L('เข้า supabase.com → กด New Project (ตั้งชื่อเช่น offy-duel) · แผนฟรีสร้างได้ 2 โปรเจกต์', 'Open supabase.com → New Project (e.g. offy-duel). Free plan allows 2 projects.')}<br>
          2. ${L('ไปที่ Project Settings → API แล้วคัดลอก Project URL และ anon / publishable key มาวางด้านล่าง', 'Go to Project Settings → API and paste the Project URL + anon/publishable key below.')}<br>
          3. ${L('ไม่ต้องรันคำสั่ง SQL ใดๆ! กดบันทึกแล้วสร้างห้องคัดลอกลิงก์เชิญส่งให้เพื่อนได้เลย', 'No SQL needed! Save, create a room, and share the invite link.')}
        </div>
        <div class="rm-warn-box" id="rmSameWarn" ${sameWarn ? '' : 'hidden'}>
          ⚠ ${L('URL นี้ตรงกับโปรเจกต์ซิงค์ข้อมูลส่วนตัว (โปรเจกต์ที่ 1)! แนะนำให้ใช้ URL ของโปรเจกต์ที่ 2 แยกต่างหากเพื่อไม่ให้แชร์โควต้ากัน', 'This URL matches your personal sync project (Project #1)! Use a separate Project #2 so quotas stay isolated.')}
        </div>
        <input class="input" id="rmSupaUrl" placeholder="https://xxxx.supabase.co" value="${esc(cfg.url)}">
        <input class="input" id="rmSupaKey" placeholder="sb_publishable_... หรือ eyJhbGciOiJI..." value="${esc(cfg.key)}">
        <label class="set-row" style="padding:6px 2px">
          <div class="lbl"><b>${L('บังคับใช้โหมดทดสอบในเครื่อง (2 แท็บ)', 'Force Local 2-Tab Test Mode')}</b><small>${L('ไม่ส่งข้อมูลออกเน็ต เหมาะสำหรับลองเล่นคนเดียว 2 หน้าต่าง', 'Offline BroadcastChannel testing')}</small></div>
          <span class="switch"><input type="checkbox" id="rmForceLocal" ${cfg.forceLocal ? 'checked' : ''}><span></span></span>
        </label>
        <div class="grid2" style="margin-top:4px">
          <button class="btn primary" id="rmSupaSave">${ic('save')}${L('บันทึกการตั้งค่า', 'Save Settings')}</button>
          <button class="btn" id="rmSupaClear">${L('ใช้โหมดทดสอบในเครื่อง', 'Reset to Local')}</button>
        </div>
      </div>
    `);

    const urlInp = $('#rmSupaUrl'), warn = $('#rmSameWarn');
    urlInp.oninput = () => { warn.hidden = !isSameAsPersonalSync(urlInp.value); };
    $('#rmSupaSave').onclick = () => {
      const u = $('#rmSupaUrl').value, k = $('#rmSupaKey').value, fl = $('#rmForceLocal').checked;
      saveSupaCfg(u, k, fl);
      Sheet.close();
      toast(L('บันทึกเซิร์ฟเวอร์ห้องดวลแล้ว', 'Duel server settings saved'), { icon: 'check' });
      if (st.code) joinRoom(st.code, isHost());
      else renderEntry();
    };
    $('#rmSupaClear').onclick = () => {
      saveSupaCfg('', '', true);
      Sheet.close();
      toast(L('สลับเป็นโหมดทดสอบในเครื่อง (2 แท็บ) แล้ว', 'Switched to local 2-tab mode'), { icon: 'info' });
      if (st.code) joinRoom(st.code, isHost());
      else renderEntry();
    };
  }

  /* =====================================================================
     LIFECYCLE, ROUTER HOOKS & KEYBOARD
     ===================================================================== */
  function leaveRoom(goBack = true) {
    stopPingLoop();
    clearGameTimers();
    const cd = $('#rmCd'); if (cd) cd.remove();
    Net.close();
    st.code = ''; st.phase = 'entry'; st.players = []; st.myRtt = 0; st.rtts = {}; st.g = null; st.h = null;
    if (goBack) {
      if (location.hash.startsWith('#/room/')) history.replaceState(null, '', location.pathname + '#/room');
      renderView();
    }
  }

  function disconnect(silent = false) {
    stopPingLoop();
    clearGameTimers();
    const cd = $('#rmCd'); if (cd) cd.remove();
    Net.close();
    st.code = ''; st.phase = 'entry'; st.players = []; st.myRtt = 0; st.rtts = {}; st.g = null; st.h = null;
    if (!silent) renderView();
  }

  function show(codeArg) {
    const code = String(codeArg || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code && code !== st.code) {
      joinRoom(code, false);
      return;
    }
    renderView();
  }

  function key(e) {
    if (st.phase !== 'play') return;
    const n = +e.key;
    if (n >= 1 && n <= 4) {
      if (st.cfg.mode === 'quiz') { e.preventDefault(); quizPick(n - 1); }
      else if (st.cfg.mode === 'rain') {
        e.preventDefault();
        const b = $(`#rmROpts .choice[data-o="${n - 1}"]`);
        if (b) rainShoot(n - 1, b);
      }
    }
  }

  /** Parse ?room=CODE (& optional &rs=base64url) before Router.start() */
  function init() {
    window.addEventListener('pagehide', () => disconnect(true));
    const params = new URLSearchParams(location.search);
    const rCode = (params.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const rs = params.get('rs');
    if (rs) {
      try {
        const b64 = rs.replace(/-/g, '+').replace(/_/g, '/');
        const [u, k] = atob(b64).split('|');
        if (u && k && !isSameAsPersonalSync(u)) saveSupaCfg(u, k, false);
      } catch (e) { }
    }
    if (rCode) {
      history.replaceState(null, '', location.pathname + '#/room/' + rCode);
    }
  }

  /** Banner HTML injected at the top of #v-learn (Mini-games tab) */
  function bannerHTML() {
    return `<button type="button" class="rm-banner" data-go="/room">
      <span class="rm-banner-ic">${ic('bolt')}</span>
      <span class="rm-banner-t">
        <b>${L('ห้องดวลมินิเกมกับเพื่อน', 'Multiplayer Duel Rooms')} <span class="rm-beta-tag">Beta</span></b>
        <small>${L('แย่งกันตอบ · แย่งกันเปิดการ์ด · แย่งกันยิงโคมลอย (แยกเซิร์ฟเวอร์อิสระ)', 'Quick-Draw · Memory Rush · Sky Lantern Snipe (Isolated Server)')}</small>
      </span>
      <span class="rm-banner-go">${ic('arrow-r')}</span>
    </button>`;
  }

  return {
    init, show, key, leaveRoom, disconnect, openServerSetup, bannerHTML,
    isActive: () => !!st.code,
    inMatch: () => st.phase === 'play' || st.phase === 'countdown'
  };
})();
