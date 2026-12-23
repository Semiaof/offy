'use strict';
/* =====================================================================
   Library of Limu · FSRS-5 Core Engine (Vanilla JS, Zero-Dependency)
   30-Day High-Yield Deadline SRS:
   - Official FSRS-5 19-parameter forgetting curve & stability/difficulty update
   - Dynamic maximumInterval capped to the 30-day sprint deadline
   - Day cutoff at 04:00 local time
   - Fuzzing to prevent review avalanches
   - Direct enrollment to State.Review + 10m Relearning with Learn-Ahead
   ===================================================================== */
const FSRS = (() => {
  const DAY_MS = 86400000;
  const MIN_MS = 60000;
  const CUTOFF_HOUR = 4; // 04:00 local time = start of a new SRS day

  const State = { New: 0, Learning: 1, Review: 2, Relearning: 3 };
  const Rating = { Again: 1, Hard: 2, Good: 3, Easy: 4 };

  // Official FSRS-5 default weights (w0..w18)
  const W = [
    0.40255, 1.18385, 3.173, 15.69105,
    7.1949, 0.5345, 1.4604, 0.0046,
    1.54575, 0.1192, 1.01925, 1.9395,
    0.11, 0.29605, 2.2698, 0.2315,
    2.9898, 0.51655, 0.6621
  ];
  const DECAY = -0.5;
  const FACTOR = 19 / 81; // 0.9^(1/DECAY) - 1

  const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round2 = v => Math.round(v * 100) / 100;

  /** Start of the current SRS day (04:00 local time) in epoch ms */
  function dayStart(ts = Date.now()) {
    const d = new Date(ts - CUTOFF_HOUR * 3600000);
    d.setHours(0, 0, 0, 0);
    return d.getTime() + CUTOFF_HOUR * 3600000;
  }

  /** YYYY-MM-DD key for the SRS day (00:00–03:59 belongs to the previous SRS day) */
  function dayKey(ts = Date.now()) {
    const d = new Date(ts - CUTOFF_HOUR * 3600000);
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  /** Current day index inside the 30-day sprint (1..totalDays+) */
  function sprintDay(cfg, now = Date.now()) {
    const total = Math.max(7, +(cfg && cfg.days) || 30);
    const start = dayStart((cfg && cfg.startAt) || now);
    const cur = dayStart(now);
    const day = Math.floor((cur - start) / DAY_MS) + 1;
    return { day: Math.max(1, day), total, left: Math.max(0, total - day + 1) };
  }

  /** Dynamic maximum interval: starts up to 21d, tightens as deadline nears, floors at 7d */
  function dynamicMaxInterval(cfg, now = Date.now()) {
    if (cfg && cfg.fixedMaxInterval > 0) return cfg.fixedMaxInterval;
    const sp = sprintDay(cfg, now);
    // Once past day 30, relax smoothly to 15d so the SRS stays useful beyond the sprint
    if (sp.day > sp.total) return 15;
    return Math.min(21, Math.max(7, sp.left - 2));
  }

  function initStability(r) {
    return Math.max(0.1, W[r - 1]);
  }

  function initDifficulty(r) {
    return clampNum(W[4] - Math.exp(W[5] * (r - 1)) + 1, 1, 10);
  }

  function forgettingCurve(elapsedDays, stability) {
    if (stability <= 0) return 0;
    return Math.pow(1 + FACTOR * Math.max(0, elapsedDays) / stability, DECAY);
  }

  function nextInterval(stability, retention, maxInterval) {
    const r = clampNum(retention || 0.82, 0.70, 0.95);
    const raw = (stability / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);
    return clampNum(Math.round(raw), 1, Math.max(1, maxInterval));
  }

  function nextDifficulty(d, r) {
    const delta = -W[6] * (r - 3);
    const damped = d + delta * ((10 - d) / 9);
    const d0 = initDifficulty(Rating.Easy);
    const reverted = W[7] * d0 + (1 - W[7]) * damped;
    return clampNum(reverted, 1, 10);
  }

  function nextRecallStability(d, s, r, rating) {
    const hardPenalty = rating === Rating.Hard ? W[15] : 1;
    const easyBonus = rating === Rating.Easy ? W[16] : 1;
    const gain = Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) *
      (Math.exp((1 - r) * W[10]) - 1) * hardPenalty * easyBonus;
    return Math.max(0.1, s * (1 + gain));
  }

  function nextForgetStability(d, s, r) {
    const sMin = s / Math.exp(W[17] * W[18]);
    const calc = W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]);
    return Math.max(0.1, Math.min(calc, sMin));
  }

  function shortTermStability(s, rating) {
    return Math.max(0.1, s * Math.exp(W[17] * (rating - 3 + W[18])));
  }

  function applyFuzz(days, maxInterval, enableFuzz) {
    if (!enableFuzz || days < 2.5) return clampNum(Math.round(days), 1, maxInterval);
    let delta = 1;
    if (days < 7) delta = Math.max(1, Math.round(days * 0.15));
    else if (days < 20) delta = Math.max(1, Math.round(days * 0.10));
    else delta = Math.max(1, Math.round(days * 0.05));
    const minI = Math.max(2, Math.round(days - delta));
    const maxI = Math.min(maxInterval, Math.round(days + delta));
    if (maxI <= minI) return clampNum(minI, 1, maxInterval);
    return minI + Math.floor(Math.random() * (maxI - minI + 1));
  }

  /**
   * Directly enroll a newly learned card (e.g. finished 10-word set) into State.Review.
   * Skips redundant 5m/30m learning steps because the 10-word set serves as initial encoding.
   */
  function enroll(existing, { track = 'h14', triage = 'uk', now = Date.now(), cfg = {} } = {}) {
    const maxI = dynamicMaxInterval(cfg, now);
    const retention = (cfg && cfg.retention) || 0.82;
    const s = initStability(Rating.Good);
    const df = initDifficulty(Rating.Good);
    const baseI = nextInterval(s, retention, maxI);
    const ivl = applyFuzz(baseI, maxI, cfg.enableFuzz !== false);
    const due = dayStart(now) + ivl * DAY_MS;
    const prev = existing || {};
    return {
      tr: prev.tr || track,
      tg: prev.tg && prev.tg !== 'sk' ? prev.tg : triage,
      st: State.Review,
      d: due,
      s: round2(s),
      df: round2(df),
      r: (prev.r || 0) + 1,
      l: prev.l || 0,
      lc: prev.lc || 0,
      lr: now,
      tu: prev.tu || now
    };
  }

  /**
   * Apply a 2-button Daily Review rating (Again = 1, Good = 3) to a compact SRS card record.
   * Returns { card, log, intervalDays, relearnDue }.
   * - Again: lapses += 1 (unless `isRetry` inside same relearning loop), state = Relearning, due = now + 10m
   * - Good: graduates/advances to State.Review, due = next SRS day start (04:00) + fuzzed interval (<= dynamicMaxInterval)
   */
  function review(existing, rating, { now = Date.now(), cfg = {}, isRetry = false, responseMs = 0 } = {}) {
    const retention = (cfg && cfg.retention) || 0.82;
    const enableFuzz = cfg.enableFuzz !== false;
    const leechAt = (cfg && cfg.leechAt) || 4;
    const relearnMin = (cfg && cfg.relearnMin) || 10;
    const maxI = dynamicMaxInterval(cfg, now);

    const prev = existing || {
      tr: 'h14', tg: 'uk', st: State.New, d: now, s: 0, df: 0, r: 0, l: 0, lc: 0, lr: 0, tu: now
    };
    const elapsedDays = prev.lr > 0 ? Math.max(0, (now - prev.lr) / DAY_MS) : 0;
    const card = { ...prev };
    let intervalDays = 0;

    if (rating === Rating.Again) {
      let newS, newD;
      if (prev.st === State.New || !prev.s) {
        newS = initStability(Rating.Again);
        newD = initDifficulty(Rating.Again);
      } else if (prev.st === State.Relearning || prev.st === State.Learning) {
        newS = shortTermStability(prev.s, Rating.Again);
        newD = nextDifficulty(prev.df || initDifficulty(Rating.Good), Rating.Again);
      } else {
        const R = forgettingCurve(elapsedDays, prev.s);
        newS = nextForgetStability(prev.df || initDifficulty(Rating.Good), prev.s, R);
        newD = nextDifficulty(prev.df || initDifficulty(Rating.Good), Rating.Again);
      }
      card.st = State.Relearning;
      card.s = round2(newS);
      card.df = round2(newD);
      card.r = (prev.r || 0) + 1;
      if (!isRetry) card.l = (prev.l || 0) + 1;
      card.lc = card.l >= leechAt ? 1 : (prev.lc || 0);
      card.d = now + relearnMin * MIN_MS;
      card.lr = now;
    } else {
      // Rating.Good (or Easy if ever passed)
      const effRating = rating === Rating.Easy ? Rating.Easy : Rating.Good;
      let newS, newD;
      if (prev.st === State.New || !prev.s) {
        newS = initStability(effRating);
        newD = initDifficulty(effRating);
      } else if (prev.st === State.Relearning || prev.st === State.Learning) {
        newS = shortTermStability(prev.s, effRating);
        newD = nextDifficulty(prev.df || initDifficulty(Rating.Good), effRating);
      } else {
        const R = forgettingCurve(elapsedDays, prev.s);
        newS = nextRecallStability(prev.df || initDifficulty(Rating.Good), prev.s, R, effRating);
        newD = nextDifficulty(prev.df || initDifficulty(Rating.Good), effRating);
      }
      const rawI = nextInterval(newS, retention, maxI);
      intervalDays = applyFuzz(rawI, maxI, enableFuzz);
      card.st = State.Review;
      card.s = round2(newS);
      card.df = round2(newD);
      card.r = (prev.r || 0) + 1;
      card.lc = (card.l || 0) >= leechAt ? 1 : (prev.lc || 0);
      card.d = dayStart(now) + intervalDays * DAY_MS;
      card.lr = now;
    }

    const log = {
      rating,
      elapsed_days: round2(elapsedDays),
      response_ms: Math.round(responseMs || 0),
      reviewed_at: now
    };
    return { card, log, intervalDays };
  }

  /** Preview human-readable next interval for Good button without mutating card */
  function previewGoodDays(existing, cfg = {}, now = Date.now()) {
    const res = review(existing, Rating.Good, { now, cfg: { ...cfg, enableFuzz: false } });
    return res.intervalDays;
  }

  return {
    DAY_MS, MIN_MS, CUTOFF_HOUR, State, Rating, W,
    dayStart, dayKey, sprintDay, dynamicMaxInterval,
    forgettingCurve, nextInterval, enroll, review, previewGoodDays
  };
})();
