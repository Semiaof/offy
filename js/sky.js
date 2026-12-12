/* Sky background for the constellation views (js/digi.js · .dg.is-radial .dg-view).
   One canvas behind .dg-world, driven by a clock (hours):
   - the sun and the moon ride one arc (rise bottom-left, set bottom-right); the sky colour follows the hour
     (dawn, day, golden hour, sunset, dusk, night), clouds drift and take the colour of the hour, birds by day;
   - at night: three depth layers of twinkling stars that follow the camera a little (parallax on pan,
     spread / gather on zoom), a faint Milky Way band and now and then a shooting star.
   Light theme rests at the user's day hour, dark theme at their night hour (both default 14:00 / 02:00).
   Tap the sun → it sets and the moon rises (the app turns dark when the sun goes down); tap the moon → morning.
   Drag the sun or the moon along the arc to pick an hour yourself; it becomes that theme's resting hour (saved).
   The sidebar theme button moves the clock too. The sky eases after the camera, so jumps still glide.
   Full frame rate while something moves, 30 fps while it only twinkles / drifts; stops when the view leaves
   the page, the tab is hidden or the canvas is off screen. Reduced motion: still frames, no flights. */
const DigiSky = (() => {
  let cv = null, cx = null, view = null, ro = null, io = null, tip = null;
  let W = 0, H = 0, dpr = 1, raf = 0, last = 0, prev = 0, seen = true, born = 0;
  let stars = [], shoot = null, nextShoot = 0;
  const want = { x: 0, y: 0, k: 1 }, shown = { x: 0, y: 0, k: 1 };
  let fresh = true;                              // first camera value after a mount: take it as is
  const DEPTH = [0.015, 0.04, 0.085];            // how far each layer follows a pan
  const ZOOM = [0.6, 1.4, 2.4];                  // how strongly each layer spreads on zoom (k ^ (depth · this))
  const M = 30;                                  // stars wrap outside the view, so none pop in at the edge
  const IDLE_FPS = 30;

  const dark = () => document.documentElement.dataset.theme === 'dark';
  const still = () => (typeof reducedMotion === 'function' ? reducedMotion() : matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const mod = (a, n) => ((a % n) + n) % n;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const hour = h => mod(h, 24);

  /* ---------- the clock ---------- */
  const KEY = 'offy-v6-sky';
  const pref = { dayH: 14, nightH: 2 };
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { if (isFinite(s.dayH)) pref.dayH = s.dayH; if (isFinite(s.nightH)) pref.nightH = s.nightH; } } catch (e) { }
  const savePref = () => { try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch (e) { } };
  let clock = null, anim = null, night = 0, sunE = 1, moonE = -1, grab = null, hov = null, swallow = 0, tipT = 0;
  const thSun = h => (h - 6) / 12 * Math.PI, thMoon = h => (h - 18) / 12 * Math.PI;
  function nightOf(h) { const n = clamp((.12 - Math.sin(thSun(h))) / .42); return n * n * (3 - 2 * n); }
  const rest = () => (dark() ? pref.nightH : pref.dayH);

  // sky colours by hour: top, middle, horizon, cloud tint (rgb + strength)
  const KEYS = [
    [0, [5, 8, 20], [10, 17, 38], [20, 29, 58], [18, 24, 58, .8]],
    [4.6, [6, 10, 28], [14, 22, 52], [34, 40, 82], [20, 26, 62, .78]],
    [5.4, [20, 26, 72], [52, 52, 112], [122, 86, 140], [70, 56, 118, .6]],
    [6.1, [46, 70, 140], [150, 110, 170], [255, 160, 130], [255, 150, 140, .45]],
    [6.9, [70, 128, 210], [160, 198, 238], [255, 214, 180], [255, 205, 175, .25]],
    [8.5, [58, 132, 214], [130, 190, 240], [232, 243, 252], [255, 255, 255, 0]],
    [15.5, [58, 132, 214], [130, 190, 240], [232, 243, 252], [255, 255, 255, 0]],
    [17, [62, 116, 196], [150, 186, 228], [255, 222, 170], [255, 212, 150, .22]],
    [17.9, [52, 72, 150], [205, 128, 150], [255, 160, 90], [255, 140, 90, .48]],
    [18.6, [34, 38, 96], [118, 72, 130], [235, 110, 90], [205, 92, 112, .52]],
    [19.4, [14, 20, 56], [36, 38, 90], [80, 58, 110], [44, 38, 84, .7]],
    [20.5, [5, 8, 20], [10, 17, 38], [20, 29, 58], [18, 24, 58, .8]],
    [24, [5, 8, 20], [10, 17, 38], [20, 29, 58], [18, 24, 58, .8]]];
  function skyAt(h) {
    h = hour(h); let i = 0; while (KEYS[i + 1][0] < h) i++;
    const a = KEYS[i], b = KEYS[i + 1]; let f = (h - a[0]) / (b[0] - a[0]); f = f * f * (3 - 2 * f);
    const L = (p, q) => p.map((v, j) => v + (q[j] - v) * f);
    return [L(a[1], b[1]), L(a[2], b[2]), L(a[3], b[3]), L(a[4], b[4])];
  }
  const rgba = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
  const lerpC = (p, q, f) => p.map((v, j) => v + (q[j] - v) * f);
  // where the sun / moon is in the view for an arc angle (a whisker of parallax with the camera)
  function arcPos(th) { return [W * .5 - W * .42 * Math.cos(th) + shown.x * DEPTH[0], H * .98 - H * .85 * Math.sin(th) + shown.y * DEPTH[0]]; }
  function hourFrom(x, y, which) {
    let th = Math.atan2((H * .98 + shown.y * DEPTH[0] - y) / (H * .85), (W * .5 + shown.x * DEPTH[0] - x) / (W * .42));
    if (th < -Math.PI / 2) th += 2 * Math.PI;
    th = clamp(th, -.35, Math.PI + .35);
    return hour((which === 'sun' ? 6 : 18) + th / Math.PI * 12);
  }
  function bodyAt(x, y) {
    if (clock == null) return null;
    const d = p => Math.hypot(x - p[0], y - p[1]), r = Math.max(30, Math.min(46, W * .05));
    if (Math.sin(thSun(clock)) > 0 && d(arcPos(thSun(clock))) < r) return 'sun';
    if (Math.sin(thMoon(clock)) > 0 && d(arcPos(thMoon(clock))) < r) return 'moon';
    return null;
  }

  /* ---------- theme ---------- */
  function themeTo(wantDark, at) {
    if (dark() === wantDark) return;
    const next = wantDark ? 'dark' : 'light';
    if (at && typeof setTheme === 'function') {
      const r = view ? view.getBoundingClientRect() : { left: 0, top: 0 };
      const x = r.left + clamp(at[0], 0, W), y = r.top + clamp(at[1], 0, H);
      setTheme(next, { getBoundingClientRect: () => ({ left: x, top: y, width: 0, height: 0 }) });
    } else if (typeof S === 'function' && typeof applySettings === 'function') {
      S().theme = next; applySettings(); if (typeof Store !== 'undefined') Store.save();
    } else document.documentElement.dataset.theme = next;
  }
  // always forward in time, like a real day
  function flyTo(h, wantDark, flip) {
    const base = anim && anim.wantDark === wantDark ? anim.to : clock, gap = mod(h - hour(base), 24);
    if (gap < .01 && !anim) { if (flip) themeTo(wantDark, null); return; }
    if (still()) { clock = hour(base + gap); anim = null; if (flip) themeTo(wantDark, null); draw(performance.now()); return; }
    anim = { from: clock, to: base + gap, wantDark, flipped: !flip };
    kick();
  }
  function stepClock(dt) {
    if (!anim) return false;
    const s = dt / 1000;
    const sp = 3.6 * (.28 + .72 * clamp(Math.abs(sunE) / .35)) * Math.min(1, .18 + (clock - anim.from) / 1.4) * Math.min(1, .1 + (anim.to - clock) / 1.8);
    clock = Math.min(anim.to, clock + s * sp);
    if (!anim.flipped && (nightOf(clock) > .5) === anim.wantDark) {
      anim.flipped = true;
      themeTo(anim.wantDark, arcPos(anim.wantDark ? thSun(clock) : thMoon(clock)));
    }
    if (clock >= anim.to) { if (!anim.flipped) themeTo(anim.wantDark, null); anim = null; clock = hour(clock); }
    return true;
  }

  /* ---------- clouds & birds ---------- */
  let clouds = [], cl = null, clx = null, birds = null, nextBird = 0;
  function puff(w) {
    const c = document.createElement('canvas'), h = w * .55; c.width = w + 80; c.height = h + 80;
    const g = c.getContext('2d'); g.filter = 'blur(7px)';
    const n = 7 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) {
      const r = w * rnd(.12, .26), x = 40 + r + Math.random() * (w - 2 * r), y = 40 + h * .55 - Math.random() * h * .35;
      const gr = g.createRadialGradient(x, y - r * .3, r * .1, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.7, 'rgba(255,255,255,.92)'); gr.addColorStop(1, 'rgba(235,244,252,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
    }
    g.filter = 'none'; g.globalCompositeOperation = 'source-atop';
    const sh = g.createLinearGradient(0, 40, 0, h + 40); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(150,180,215,.35)');
    g.fillStyle = sh; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function seedClouds() {
    if (clouds.length) return;
    for (let i = 0; i < 12; i++) { const z = rnd(.25, 1); clouds.push({ img: puff(140 + z * 240), x: rnd(-.2, 1.2), y: Math.random(), z, v: .004 + z * .01 }); }
    clouds.sort((a, b) => a.z - b.z);
  }
  function drawClouds(dt, tint, calm) {
    if (!cl) { cl = document.createElement('canvas'); clx = cl.getContext('2d'); }
    if (cl.width !== cv.width || cl.height !== cv.height) { cl.width = cv.width; cl.height = cv.height; }
    clx.setTransform(dpr, 0, 0, dpr, 0, 0); clx.clearRect(0, 0, W, H);
    const s = Math.min(1.2, Math.max(.6, Math.sqrt(W * H) / 900));   // smaller clouds in a small view
    for (const c of clouds) {
      if (!calm) { c.x += c.v * dt / 1000 * .6; if (c.x > 1.25) c.x = -.35; }
      const w = c.img.width * s, h = c.img.height * s;
      clx.globalAlpha = .55 + .45 * c.z;
      clx.drawImage(c.img, c.x * W + shown.x * c.z * .05, c.y * H * .95 + shown.y * c.z * .05 - w * .2, w, h);
    }
    clx.globalAlpha = 1;
    if (tint[3] > 0) { clx.globalCompositeOperation = 'source-atop'; clx.fillStyle = rgba(tint, tint[3]); clx.fillRect(0, 0, W, H); clx.globalCompositeOperation = 'source-over'; }
    cx.globalAlpha = 1 - night * .85; cx.drawImage(cl, 0, 0, W, H); cx.globalAlpha = 1;
  }
  function drawBirds(now, dt) {
    if (!birds) {
      if (!nextBird) nextBird = now + rnd(3000, 8000);
      if (now < nextBird || night > .3) return;
      birds = { x: -60, y: H * rnd(.12, .4), k: [0, 1, 2, 3, 4].map(i => [i * -18, (i % 2 ? 1 : -1) * i * 6]) };
    }
    birds.x += dt / 1000 * 70;
    cx.strokeStyle = `rgba(30,50,80,${.5 * (1 - night)})`; cx.lineWidth = 1.4; cx.lineCap = 'round';
    birds.k.forEach(([dx, dy], i) => {
      const x = birds.x + dx, y = birds.y + dy, f = Math.sin(now / 120 + i) * 4;
      cx.beginPath(); cx.moveTo(x - 7, y - f); cx.quadraticCurveTo(x - 3, y - 2, x, y); cx.quadraticCurveTo(x + 3, y - 2, x + 7, y - f); cx.stroke();
    });
    if (birds.x > W + 120) { birds = null; nextBird = now + rnd(9000, 18000); }
  }

  /* ---------- stars ---------- */
  function seed() {
    const n = Math.max(140, Math.min(460, Math.round(W * H / 2300)));
    stars = Array.from({ length: n }, () => {
      const d = Math.random() < .55 ? 0 : Math.random() < .7 ? 1 : 2;
      const bright = d === 2 && Math.random() < .1;   // few glints, so they never look like a character star
      return {
        x: Math.random(), y: Math.random(), d, bright,
        r: bright ? rnd(1, 1.35) : [rnd(.35, .65), rnd(.55, .9), rnd(.8, 1.15)][d],
        a: [rnd(.22, .45), rnd(.35, .6), rnd(.5, .8)][d],
        p: rnd(0, 6.3), s: rnd(.6, 2.2), tw: Math.random() < .75,
        warm: Math.random() < .22
      };
    });
  }

  function size() {
    if (!cv || !view) return;
    const w = view.clientWidth, h = view.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const reseed = !stars.length || Math.abs(w * h - W * H) > W * H * .5;
    W = w; H = h;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reseed) seed();
    draw(performance.now());
  }

  function band(a) {
    // a soft tilted ellipse, drifting with the slowest layer
    const ox = shown.x * DEPTH[0], oy = shown.y * DEPTH[0];
    cx.save();
    cx.translate(W * .5 + ox, H * .55 + oy);
    cx.rotate(-.42);
    cx.scale(1, .2);
    const R = Math.max(W, H) * .9;
    const g = cx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, `rgba(170,180,240,${.13 * a})`); g.addColorStop(.35, `rgba(130,150,225,${.07 * a})`); g.addColorStop(1, 'rgba(120,140,220,0)');
    cx.fillStyle = g;
    cx.beginPath(); cx.arc(0, 0, R, 0, 6.2832); cx.fill();
    cx.restore();
  }

  function glow(x, y, r, a, rgb) {
    const g = cx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, `rgba(${rgb},${a * .4})`); g.addColorStop(1, `rgba(${rgb},0)`);
    cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r * 3.2, 0, 6.2832); cx.fill();
    cx.strokeStyle = `rgba(${rgb},${a * .3})`; cx.lineWidth = .5;
    const k = r * 3;
    cx.beginPath(); cx.moveTo(x - k, y); cx.lineTo(x + k, y); cx.moveTo(x, y - k); cx.lineTo(x, y + k); cx.stroke();
  }

  function dot(x, y, s, r, a, rgb) {
    if (s.bright) glow(x, y, r, a, rgb);
    cx.fillStyle = `rgba(${rgb},${a})`;
    if (r < .8) cx.fillRect(x - r, y - r, r * 2, r * 2);
    else { cx.beginPath(); cx.arc(x, y, r, 0, 6.2832); cx.fill(); }
  }

  function drawStars(t, calm, now) {
    const fade = calm ? 1 : Math.min(1, (now - born) / 900);
    const Wm = W + 2 * M, Hm = H + 2 * M;
    const k = Math.max(.1, shown.k);
    for (let d = 0; d < 3; d++) {
      const f = DEPTH[d], z = Math.pow(k, f * ZOOM[d]);
      const Pw = Wm * z, Ph = Hm * z;               // the tiled field's period after the zoom spread
      const ox = shown.x * f, oy = shown.y * f;
      const rz = Math.min(1.35, Math.max(.75, Math.sqrt(z)));
      for (const s of stars) {
        if (s.d !== d) continue;
        const tw = calm || !s.tw ? 1 : .55 + .45 * Math.sin(t * s.s + s.p);
        const a = s.a * tw * fade * night;
        if (a < .02) continue;
        const rgb = s.warm ? '255,226,180' : '218,228,255';
        // place in the (M-padded) tile, follow the pan, spread around the centre, wrap; repeat the tile when zoomed out
        const x0 = mod((s.x * Wm + ox - Wm / 2) * z + W / 2 + M, Pw) - M;
        const y0 = mod((s.y * Hm + oy - Hm / 2) * z + H / 2 + M, Ph) - M;
        for (let x = x0; x < W + M; x += Pw)
          for (let y = y0; y < H + M; y += Ph) dot(x, y, s, s.r * rz, a, rgb);
      }
    }
  }

  function drawSun(t, calm) {
    const [sx, sy] = arcPos(thSun(clock));
    const a = clamp((sunE + .3) / .35), warm = 1 - clamp(sunE / .45), big = Math.max(W, H);
    const gc = lerpC([255, 242, 205], [255, 140, 64], warm);
    const sg = cx.createRadialGradient(sx, sy, 0, sx, sy, big * (.55 + warm * .25));
    sg.addColorStop(0, rgba(gc, .95 * a)); sg.addColorStop(.06, rgba(gc, .7 * a)); sg.addColorStop(.28, rgba(gc, (.16 + warm * .22) * a)); sg.addColorStop(1, rgba(gc, 0));
    cx.fillStyle = sg; cx.fillRect(0, 0, W, H);
    if (warm > .3) {                                   // the horizon glows around a low sun
      const ha = (warm - .3) / .7 * a, hg = cx.createRadialGradient(sx, H, 0, sx, H, W * .7);
      hg.addColorStop(0, `rgba(255,150,80,${.45 * ha})`); hg.addColorStop(.5, `rgba(255,120,110,${.15 * ha})`); hg.addColorStop(1, 'rgba(255,120,110,0)');
      cx.fillStyle = hg; cx.fillRect(0, 0, W, H);
    }
    if (sunE > .15 && !calm) {                         // slow rays
      cx.save(); cx.translate(sx, sy); cx.rotate(t / 40); cx.globalAlpha = .07 * clamp((sunE - .15) / .3); cx.fillStyle = '#fff7da';
      for (let i = 0; i < 12; i++) { cx.rotate(Math.PI / 6); cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(big, -40); cx.lineTo(big, 40); cx.fill(); }
      cx.restore();
    }
    const r = Math.max(16, Math.min(24, W * .028)) + warm * 6;
    cx.globalAlpha = a; cx.fillStyle = rgba(lerpC([255, 250, 238], [255, 128, 70], warm));
    cx.beginPath(); cx.arc(sx, sy, r, 0, 6.2832); cx.fill(); cx.globalAlpha = 1;
    if (hov === 'sun' || (grab && grab.which === 'sun')) ring(sx, sy, r + 12, t, 'rgba(255,255,255,.8)');
  }
  function drawMoon(t) {
    const [mx, my] = arcPos(thMoon(clock));
    const a = clamp((moonE + .15) / .3) * (.35 + .65 * night), warm = 1 - clamp(moonE / .4);
    const R = 140, mg = cx.createRadialGradient(mx, my, 0, mx, my, R);
    mg.addColorStop(0, `rgba(220,230,255,${.28 * a})`); mg.addColorStop(1, 'rgba(220,230,255,0)');
    cx.fillStyle = mg; cx.fillRect(mx - R, my - R, R * 2, R * 2);
    const r = Math.max(15, Math.min(22, W * .026));
    cx.save(); cx.globalAlpha = a; cx.beginPath(); cx.arc(mx, my, r, 0, 6.2832); cx.clip();
    cx.fillStyle = rgba(lerpC([244, 241, 228], [255, 214, 150], warm));
    cx.beginPath(); cx.arc(mx, my, r, 0, 6.2832); cx.arc(mx + r * .41, my - r * .23, r * .91, 0, 6.2832, true); cx.fill('evenodd');
    cx.restore();
    if (hov === 'moon' || (grab && grab.which === 'moon')) ring(mx, my, r + 12, t, 'rgba(220,230,255,.75)');
  }
  function ring(x, y, r, t, c) { cx.strokeStyle = c; cx.lineWidth = 2; cx.beginPath(); cx.arc(x, y, r + Math.sin(t * 5) * 2, 0, 6.2832); cx.stroke(); }

  let lastDraw = 0;
  function draw(now) {
    if (!cx || !W) return;
    if (clock == null) clock = rest();
    const t = now / 1000, calm = still(), dt = lastDraw ? Math.min(100, now - lastDraw) : 16; lastDraw = now;
    sunE = Math.sin(thSun(clock)); moonE = Math.sin(thMoon(clock)); night = nightOf(clock);
    const [top, mid, hor, tint] = skyAt(clock);
    const g = cx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgba(top)); g.addColorStop(.55, rgba(mid)); g.addColorStop(1, rgba(hor));
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    if (night > .02) { band(night); drawStars(t, calm, now); }
    if (sunE > -.3) drawSun(t, calm);
    if (moonE > -.15) drawMoon(t);
    if (night < .98) { seedClouds(); drawClouds(dt, tint, calm); }
    if (!calm) { drawBirds(now, dt); if (night > .85) meteor(now); else shoot = null; }
  }

  function meteor(now) {
    if (!shoot) {
      if (!nextShoot) nextShoot = now + rnd(4000, 9000);
      if (now < nextShoot) return;
      const ang = rnd(.35, .6);
      shoot = { x: rnd(W * .25, W * 1.05), y: rnd(-10, H * .35), ang, v: rnd(.55, .8), len: rnd(70, 130), t0: now };
    }
    const k = (now - shoot.t0) / 1000, dist = k * shoot.v * 1000;
    const hx = shoot.x - Math.cos(shoot.ang) * dist, hy = shoot.y + Math.sin(shoot.ang) * dist;
    const life = Math.min(1, k * 4) * Math.max(0, 1 - k / 1.1);
    if (life <= 0 || hx < -shoot.len || hy > H + shoot.len) { shoot = null; nextShoot = now + rnd(7000, 16000); return; }
    const tx = hx + Math.cos(shoot.ang) * shoot.len, ty = hy - Math.sin(shoot.ang) * shoot.len;
    const g = cx.createLinearGradient(hx, hy, tx, ty);
    g.addColorStop(0, `rgba(255,255,255,${.9 * life * night})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    cx.strokeStyle = g; cx.lineWidth = 1.4; cx.lineCap = 'round';
    cx.beginPath(); cx.moveTo(hx, hy); cx.lineTo(tx, ty); cx.stroke();
  }

  // ease the sky after the camera; true while it is still catching up
  function ease(dt) {
    const dx = want.x - shown.x, dy = want.y - shown.y, dk = want.k - shown.k;
    if (Math.abs(dx) < .3 && Math.abs(dy) < .3 && Math.abs(dk) < .002) { shown.x = want.x; shown.y = want.y; shown.k = want.k; return false; }
    const e = 1 - Math.exp(-Math.min(dt, 64) / 110);
    shown.x += dx * e; shown.y += dy * e; shown.k += dk * e;
    return true;
  }

  function loop(now) {
    raf = 0;
    if (!cv || !cv.isConnected) { unmount(); return; }
    const dt = prev ? now - prev : 16; prev = now;
    if (still()) { shown.x = want.x; shown.y = want.y; shown.k = want.k; draw(now); return; }
    const moving = ease(dt) | stepClock(dt) | !!grab | !!hov;
    if (!seen || document.hidden) { if (moving) draw(now); prev = 0; return; }
    if (moving || now - last >= 1000 / IDLE_FPS - 2) { last = now; draw(now); }
    raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && cv) { prev = 0; raf = requestAnimationFrame(loop); } }

  /* ---------- tap / drag the sun and the moon ---------- */
  const SKIP = '.dg-n, button, a, input, .dg-zoom, .dg-ovl, .dg-side, .dg-more-bar, .dg-top, .dg-zones, .dg-subbar, .dg-hover-tip';
  const local = e => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const PART = [[4.6, 'ใกล้รุ่ง'], [5, 'รุ่งเช้า'], [6.6, 'ยามเช้า'], [9, 'กลางวัน'], [15.5, 'แดดเย็น'], [17.5, 'พระอาทิตย์ตก'], [18.8, 'หัวค่ำ'], [20, 'กลางคืน']];
  const partOf = h => { let n = 'กลางคืน'; PART.forEach(([k, v]) => { if (hour(h) >= k) n = v; }); return typeof T === 'function' ? T(n) : n; };
  const hhmm = h => { const m = Math.round(hour(h) * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  function showTip(p) {
    if (!tip) return;
    clearTimeout(tipT);
    tip.textContent = `${hhmm(clock)} · ${partOf(clock)}`;
    tip.style.left = clamp(p[0] - 60, 8, Math.max(8, W - 160)) + 'px';
    tip.style.top = Math.max(8, p[1] - 70) + 'px';
    tip.classList.add('on');
  }
  function onDown(e) {
    if (!view || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest(SKIP)) return;
    const p = local(e), b = bodyAt(p[0], p[1]);
    if (!b) return;
    e.stopPropagation(); e.preventDefault();
    grab = { which: b, x0: e.clientX, y0: e.clientY, moved: false, id: e.pointerId };
    window.addEventListener('pointermove', onDrag, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    view.classList.add('sky-grab');
    kick();
  }
  function onDrag(e) {
    if (!grab || e.pointerId !== grab.id) return;
    e.stopPropagation();
    if (!grab.moved && Math.hypot(e.clientX - grab.x0, e.clientY - grab.y0) > 6) grab.moved = true;
    if (!grab.moved) return;
    anim = null;
    const p = local(e);
    clock = hourFrom(p[0], p[1], grab.which);
    const n = nightOf(clock) > .5;
    if (n !== dark()) themeTo(n, null);
    showTip(arcPos(grab.which === 'sun' ? thSun(clock) : thMoon(clock)));
    kick();
  }
  function onUp(e) {
    if (!grab || e.pointerId !== grab.id) return;
    e.stopPropagation();
    window.removeEventListener('pointermove', onDrag, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onUp, true);
    const g = grab; grab = null; swallow = performance.now() + 450;
    if (view) view.classList.remove('sky-grab');
    if (!g.moved) {                                      // a tap: sunset / sunrise
      if (typeof sfx === 'function') sfx('pop');
      const toDark = g.which === 'sun';
      flyTo(toDark ? pref.nightH : pref.dayH, toDark, true);
    } else {                                             // a drag: keep this hour for the theme it ended in
      if (nightOf(clock) > .5) pref.nightH = clock; else pref.dayH = clock;
      savePref();
      tipT = setTimeout(() => tip && tip.classList.remove('on'), 1400);
    }
    kick();
  }
  function onHover(e) {
    if (grab || e.buttons || !view) return;
    const p = local(e), b = e.target.closest(SKIP) ? null : bodyAt(p[0], p[1]);
    if (b !== hov) { hov = b; view.classList.toggle('sky-hov', !!b); kick(); }
  }
  function onLeave() { if (hov) { hov = null; if (view) view.classList.remove('sky-hov'); } }
  // the tap / drag on the sun must not also reach the map (no deselect, no bar toggle)
  window.addEventListener('click', e => { if (performance.now() < swallow) { e.stopPropagation(); e.preventDefault(); swallow = 0; } }, true);

  function unmount() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (ro) ro.disconnect();
    if (io) io.disconnect();
    if (view) { view.removeEventListener('pointerdown', onDown, true); view.removeEventListener('pointermove', onHover); view.removeEventListener('pointerleave', onLeave); view.classList.remove('sky-hov', 'sky-grab'); }
    if (cv && cv.isConnected) cv.remove();
    if (tip && tip.isConnected) tip.remove();
    cv = cx = view = ro = io = tip = null; hov = null;
  }

  function mount(v) {
    unmount();
    if (!v) return;
    view = v;
    cv = document.createElement('canvas');
    cv.className = 'dg-sky-bg';
    cv.setAttribute('aria-hidden', 'true');
    v.prepend(cv);
    tip = document.createElement('div');
    tip.className = 'dg-sky-tip';
    tip.setAttribute('aria-live', 'polite');
    v.appendChild(tip);
    cx = cv.getContext('2d');
    if (!born) born = performance.now();         // fade in once; a rebuilt view keeps the same sky
    if (!stars.length) fresh = true;
    if (clock == null || (!anim && (nightOf(clock) > .5) !== dark())) clock = rest();
    v.addEventListener('pointerdown', onDown, true);
    v.addEventListener('pointermove', onHover);
    v.addEventListener('pointerleave', onLeave);
    if ('ResizeObserver' in window) { ro = new ResizeObserver(size); ro.observe(v); }
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; kick(); }); io.observe(v); }
    size();
    kick();
  }

  function move(tx, ty, k) {
    want.x = tx; want.y = ty; want.k = k || 1;
    if (fresh) { shown.x = want.x; shown.y = want.y; shown.k = want.k; fresh = false; }
    kick();
  }

  document.addEventListener('visibilitychange', kick);
  // theme switched elsewhere (sidebar button, settings): the sun sets or rises to that theme's hour
  new MutationObserver(() => {
    if (clock == null || grab) return;
    const d = dark();
    if (anim && anim.wantDark === d) return;
    if ((nightOf(clock) > .5) === d && !anim) return;
    if (!cv) { clock = rest(); anim = null; return; }
    flyTo(rest(), d, false);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* ---------- reusable controlled sky stage (for VOL. 07 Time Book; never flips app theme) ---------- */
  function createStage(host, opts = {}) {
    if (!host) return null;
    const scv = document.createElement('canvas');
    scv.className = 'tb-sky-bg';
    scv.setAttribute('aria-hidden', 'true');
    host.prepend(scv);
    const scx = scv.getContext('2d');
    const stip = document.createElement('div');
    stip.className = 'tb-sky-tip';
    stip.setAttribute('aria-live', 'polite');
    host.appendChild(stip);

    const SKIP_S = opts.skip || '.tb-clock-wrap, .tb-side-glass, button, a, input';
    let sW = 0, sH = 0, sdpr = 1, sraf = 0, slast = 0, slastDraw = 0, sseen = true, dead = false;
    let sclock = isFinite(opts.hour) ? hour(opts.hour) : 14, sanim = null;
    let sstars = [], sclouds = [], scl = null, sclx = null, sbirds = null, snextBird = 0, sshoot = null, snextShoot = 0;
    let sgrab = null, shov = null, stipT = 0;

    function sArcParams() {
      const mobile = sW < 420;
      const topZone = mobile ? 124 : Math.min(148, Math.max(106, sH * .38));
      return { cx: sW * .5, cy: topZone, rx: sW * (mobile ? .38 : .42), ry: mobile ? 66 : Math.max(60, topZone - 38) };
    }
    function sArcPos(th) { const a = sArcParams(); return [a.cx - a.rx * Math.cos(th), a.cy - a.ry * Math.sin(th)]; }
    function sHourFrom(x, y, which) {
      const a = sArcParams();
      let th = Math.atan2((a.cy - y) / a.ry, (a.cx - x) / a.rx);
      if (th < -Math.PI / 2) th += 2 * Math.PI;
      th = clamp(th, -.28, Math.PI + .28);
      return hour((which === 'sun' ? 6 : 18) + th / Math.PI * 12);
    }
    function sBodyAt(x, y) {
      const d = p => Math.hypot(x - p[0], y - p[1]), r = Math.max(34, Math.min(46, sW * .06));
      if (Math.sin(thSun(sclock)) > -.08 && d(sArcPos(thSun(sclock))) < r) return 'sun';
      if (Math.sin(thMoon(sclock)) > -.08 && d(sArcPos(thMoon(sclock))) < r) return 'moon';
      return null;
    }
    function sSeedStars() {
      const n = Math.max(80, Math.min(200, Math.round(sW * sH / 1700)));
      sstars = Array.from({ length: n }, () => {
        const bright = Math.random() < .09;
        return { x: Math.random(), y: Math.random(), bright, r: bright ? rnd(1, 1.35) : rnd(.45, 1.05), a: rnd(.32, .85), p: rnd(0, 6.3), s: rnd(.7, 2.2), warm: Math.random() < .22 };
      });
    }
    function sSeedClouds() {
      if (sclouds.length) return;
      for (let i = 0; i < 10; i++) {
        const z = rnd(.28, 1);
        sclouds.push({ img: puff(115 + z * 160), x: rnd(-.2, 1.2), y: rnd(.08, .86), z, v: .005 + z * .011 });
      }
      sclouds.sort((a, b) => a.z - b.z);
    }
    function sSize() {
      if (dead || !host.isConnected) return;
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      sdpr = Math.min(2, window.devicePixelRatio || 1);
      const reseed = !sstars.length || Math.abs(w * h - sW * sH) > sW * sH * .45;
      sW = w; sH = h;
      scv.width = Math.round(sW * sdpr); scv.height = Math.round(sH * sdpr);
      scx.setTransform(sdpr, 0, 0, sdpr, 0, 0);
      if (reseed) sSeedStars();
      sDraw(performance.now());
    }
    function sDrawClouds(dt, tint, sNight, calm) {
      if (!scl) { scl = document.createElement('canvas'); sclx = scl.getContext('2d'); }
      if (scl.width !== scv.width || scl.height !== scv.height) { scl.width = scv.width; scl.height = scv.height; }
      sclx.setTransform(sdpr, 0, 0, sdpr, 0, 0); sclx.clearRect(0, 0, sW, sH);
      const s = Math.min(1.05, Math.max(.52, Math.sqrt(sW * sH) / 620));
      for (const c of sclouds) {
        if (!calm) { c.x += c.v * dt / 1000 * .6; if (c.x > 1.25) c.x = -.35; }
        const w = c.img.width * s, h = c.img.height * s;
        sclx.globalAlpha = .52 + .42 * c.z;
        sclx.drawImage(c.img, c.x * sW, c.y * sH * .88 - w * .15, w, h);
      }
      sclx.globalAlpha = 1;
      if (tint[3] > 0) { sclx.globalCompositeOperation = 'source-atop'; sclx.fillStyle = rgba(tint, tint[3]); sclx.fillRect(0, 0, sW, sH); sclx.globalCompositeOperation = 'source-over'; }
      scx.globalAlpha = 1 - sNight * .84; scx.drawImage(scl, 0, 0, sW, sH); scx.globalAlpha = 1;
    }
    function sDrawBirds(now, dt, sNight) {
      if (!sbirds) {
        if (!snextBird) snextBird = now + rnd(2800, 7500);
        if (now < snextBird || sNight > .3) return;
        sbirds = { x: -50, y: sH * rnd(.12, .36), k: [0, 1, 2, 3, 4].map(i => [i * -15, (i % 2 ? 1 : -1) * i * 5]) };
      }
      sbirds.x += dt / 1000 * 60;
      scx.strokeStyle = `rgba(30,50,80,${.5 * (1 - sNight)})`; scx.lineWidth = 1.3; scx.lineCap = 'round';
      sbirds.k.forEach(([dx, dy], i) => {
        const x = sbirds.x + dx, y = sbirds.y + dy, f = Math.sin(now / 120 + i) * 3.5;
        scx.beginPath(); scx.moveTo(x - 6, y - f); scx.quadraticCurveTo(x - 2.5, y - 1.5, x, y); scx.quadraticCurveTo(x + 2.5, y - 1.5, x + 6, y - f); scx.stroke();
      });
      if (sbirds.x > sW + 100) { sbirds = null; snextBird = now + rnd(8500, 16500); }
    }
    function sDrawMeteor(now, sNight) {
      if (!sshoot) {
        if (!snextShoot) snextShoot = now + rnd(3500, 8500);
        if (now < snextShoot) return;
        sshoot = { x: rnd(sW * .25, sW * .98), y: rnd(-5, sH * .3), ang: rnd(.32, .55), v: rnd(.45, .7), len: rnd(55, 105), t0: now };
      }
      const k = (now - sshoot.t0) / 1000, dist = k * sshoot.v * 900;
      const hx = sshoot.x - Math.cos(sshoot.ang) * dist, hy = sshoot.y + Math.sin(sshoot.ang) * dist;
      const life = Math.min(1, k * 4) * Math.max(0, 1 - k / 1.0);
      if (life <= 0 || hx < -sshoot.len || hy > sH + sshoot.len) { sshoot = null; snextShoot = now + rnd(6500, 14500); return; }
      const tx = hx + Math.cos(sshoot.ang) * sshoot.len, ty = hy - Math.sin(sshoot.ang) * sshoot.len;
      const g = scx.createLinearGradient(hx, hy, tx, ty);
      g.addColorStop(0, `rgba(255,255,255,${.9 * life * sNight})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      scx.strokeStyle = g; scx.lineWidth = 1.3; scx.lineCap = 'round';
      scx.beginPath(); scx.moveTo(hx, hy); scx.lineTo(tx, ty); scx.stroke();
    }
    function sRing(x, y, r, t, c) { scx.strokeStyle = c; scx.lineWidth = 2; scx.beginPath(); scx.arc(x, y, r + Math.sin(t * 5) * 2, 0, 6.2832); scx.stroke(); }

    function sDraw(now) {
      if (dead || !sW) return;
      const t = now / 1000, calm = still(), dt = slastDraw ? Math.min(80, now - slastDraw) : 16; slastDraw = now;
      const sSunE = Math.sin(thSun(sclock)), sMoonE = Math.sin(thMoon(sclock)), sNight = nightOf(sclock);
      const [top, mid, hor, tint] = skyAt(sclock);
      const isNightNow = sNight > .46, isDawnNow = !isNightNow && sSunE < .24;
      host.classList.toggle('is-night', isNightNow);
      host.classList.toggle('is-dawn', isDawnNow);

      const g = scx.createLinearGradient(0, 0, 0, sH);
      g.addColorStop(0, rgba(top)); g.addColorStop(.55, rgba(mid)); g.addColorStop(1, rgba(hor));
      scx.fillStyle = g; scx.fillRect(0, 0, sW, sH);

      if (sNight > .02) {
        scx.save(); scx.translate(sW * .5, sH * .5); scx.rotate(-.38); scx.scale(1, .22);
        const R = Math.max(sW, sH) * .85, mg = scx.createRadialGradient(0, 0, 0, 0, 0, R);
        mg.addColorStop(0, `rgba(170,180,240,${.14 * sNight})`); mg.addColorStop(.4, `rgba(130,150,225,${.07 * sNight})`); mg.addColorStop(1, 'rgba(120,140,220,0)');
        scx.fillStyle = mg; scx.beginPath(); scx.arc(0, 0, R, 0, 6.2832); scx.fill(); scx.restore();
        for (const s of sstars) {
          const tw = calm ? 1 : .55 + .45 * Math.sin(t * s.s + s.p), a = s.a * tw * sNight;
          if (a < .02) continue;
          const rgb = s.warm ? '255,226,180' : '220,232,255', x = s.x * sW, y = s.y * sH;
          scx.fillStyle = `rgba(${rgb},${a})`;
          if (s.bright) { scx.strokeStyle = `rgba(${rgb},${a * .35})`; scx.lineWidth = .6; scx.beginPath(); scx.moveTo(x - 3.5, y); scx.lineTo(x + 3.5, y); scx.moveTo(x, y - 3.5); scx.lineTo(x, y + 3.5); scx.stroke(); }
          scx.beginPath(); scx.arc(x, y, s.r, 0, 6.2832); scx.fill();
        }
      }
      if (sSunE > -.3) {
        const [sx, sy] = sArcPos(thSun(sclock)), a = clamp((sSunE + .3) / .35), warm = 1 - clamp(sSunE / .45), big = Math.max(sW, sH);
        const gc = lerpC([255, 242, 205], [255, 140, 64], warm), sg = scx.createRadialGradient(sx, sy, 0, sx, sy, big * (.45 + warm * .2));
        sg.addColorStop(0, rgba(gc, .92 * a)); sg.addColorStop(.08, rgba(gc, .65 * a)); sg.addColorStop(.32, rgba(gc, (.16 + warm * .2) * a)); sg.addColorStop(1, rgba(gc, 0));
        scx.fillStyle = sg; scx.fillRect(0, 0, sW, sH);
        if (warm > .3) {
          const ha = (warm - .3) / .7 * a, hg = scx.createRadialGradient(sx, sH, 0, sx, sH, sW * .7);
          hg.addColorStop(0, `rgba(255,150,80,${.42 * ha})`); hg.addColorStop(.55, `rgba(255,120,110,${.14 * ha})`); hg.addColorStop(1, 'rgba(255,120,110,0)');
          scx.fillStyle = hg; scx.fillRect(0, 0, sW, sH);
        }
        if (sSunE > .15 && !calm) {
          scx.save(); scx.translate(sx, sy); scx.rotate(t / 40); scx.globalAlpha = .07 * clamp((sSunE - .15) / .3); scx.fillStyle = '#fff7da';
          for (let i = 0; i < 12; i++) { scx.rotate(Math.PI / 6); scx.beginPath(); scx.moveTo(0, 0); scx.lineTo(big, -34); scx.lineTo(big, 34); scx.fill(); }
          scx.restore();
        }
        const r = Math.max(15, Math.min(20, sW * .026)) + warm * 4;
        scx.globalAlpha = a; scx.fillStyle = rgba(lerpC([255, 250, 238], [255, 128, 70], warm));
        scx.beginPath(); scx.arc(sx, sy, r, 0, 6.2832); scx.fill(); scx.globalAlpha = 1;
        if (shov === 'sun' || (sgrab && sgrab.which === 'sun')) sRing(sx, sy, r + 9, t, 'rgba(255,255,255,.85)');
      }
      if (sMoonE > -.15) {
        const [mx, my] = sArcPos(thMoon(sclock)), a = clamp((sMoonE + .15) / .3) * (.38 + .62 * sNight), warm = 1 - clamp(sMoonE / .4);
        const R = 110, mg = scx.createRadialGradient(mx, my, 0, mx, my, R);
        mg.addColorStop(0, `rgba(220,230,255,${.28 * a})`); mg.addColorStop(1, 'rgba(220,230,255,0)');
        scx.fillStyle = mg; scx.fillRect(mx - R, my - R, R * 2, R * 2);
        const r = Math.max(14, Math.min(18, sW * .024));
        scx.save(); scx.globalAlpha = a; scx.beginPath(); scx.arc(mx, my, r, 0, 6.2832); scx.clip();
        scx.fillStyle = rgba(lerpC([244, 241, 228], [255, 214, 150], warm));
        scx.beginPath(); scx.arc(mx, my, r, 0, 6.2832); scx.arc(mx + r * .41, my - r * .23, r * .91, 0, 6.2832, true); scx.fill('evenodd'); scx.restore();
        if (shov === 'moon' || (sgrab && sgrab.which === 'moon')) sRing(mx, my, r + 9, t, 'rgba(220,230,255,.8)');
      }
      if (sNight < .98) { sSeedClouds(); sDrawClouds(dt, tint, sNight, calm); }
      if (!calm) { sDrawBirds(now, dt, sNight); if (sNight > .84) sDrawMeteor(now, sNight); else sshoot = null; }
    }

    function sStep(dt) {
      if (!sanim) return false;
      const e = Math.sin(thSun(sclock));
      const done = Math.abs(sclock - sanim.from), rem = Math.abs(sanim.to - sclock);
      const sp = 7.6 * (.38 + .62 * clamp(Math.abs(e) / .35)) * Math.min(1, .25 + done / 1.1) * Math.min(1, .16 + rem / 1.5);
      const step = (dt / 1000) * sp;
      sclock = sanim.dir > 0 ? Math.min(sanim.to, sclock + step) : Math.max(sanim.to, sclock - step);
      if (opts.onFlyTick) opts.onFlyTick(hour(sclock), false);
      if ((sanim.dir > 0 && sclock >= sanim.to) || (sanim.dir < 0 && sclock <= sanim.to)) {
        const target = hour(sanim.to); sanim = null; sclock = target;
        if (opts.onFlyTick) opts.onFlyTick(target, true);
      }
      return true;
    }
    function sLoop(now) {
      sraf = 0;
      if (dead || !scv.isConnected) { destroy(); return; }
      if (still()) { sDraw(now); return; }
      const dt = slast ? Math.min(64, now - slast) : 16;
      if (!sseen || document.hidden) {
        if (sanim) {
          const target = hour(sanim.to); sanim = null; sclock = target;
          if (opts.onFlyTick) opts.onFlyTick(target, true);
          sDraw(now);
        }
        slast = 0; return;
      }
      const moving = sStep(dt) || !!sgrab || !!shov;
      if (moving || now - slast >= 1000 / IDLE_FPS - 2) { slast = now; sDraw(now); }
      sraf = requestAnimationFrame(sLoop);
    }
    function sKick() { if (!dead && !sraf && scv.isConnected) { slast = 0; sraf = requestAnimationFrame(sLoop); } }

    const sLocal = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function sShowTip(p) {
      clearTimeout(stipT);
      stip.textContent = typeof opts.labelOf === 'function' ? opts.labelOf(sclock) : `${hhmm(sclock)} · ${partOf(sclock)}`;
      stip.style.left = clamp(p[0], 78, Math.max(78, sW - 78)) + 'px';
      stip.style.top = Math.max(36, p[1] - 26) + 'px';
      stip.classList.add('on');
    }
    function sDown(e) {
      if (dead || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest(SKIP_S)) return;
      const p = sLocal(e), b = sBodyAt(p[0], p[1]);
      if (!b) return;
      e.stopPropagation(); e.preventDefault();
      sgrab = { which: b, x0: e.clientX, y0: e.clientY, moved: false, id: e.pointerId };
      host.classList.add('sky-grab');
      window.addEventListener('pointermove', sDrag, true);
      window.addEventListener('pointerup', sUp, true);
      window.addEventListener('pointercancel', sUp, true);
      sKick();
    }
    function sDrag(e) {
      if (!sgrab || e.pointerId !== sgrab.id) return;
      e.stopPropagation();
      if (!sgrab.moved && Math.hypot(e.clientX - sgrab.x0, e.clientY - sgrab.y0) > 5) sgrab.moved = true;
      if (!sgrab.moved) return;
      sanim = null;
      const p = sLocal(e);
      sclock = sHourFrom(p[0], p[1], sgrab.which);
      sShowTip(sArcPos(sgrab.which === 'sun' ? thSun(sclock) : thMoon(sclock)));
      if (opts.onDragHour) opts.onDragHour(sclock);
      sKick();
    }
    function sUp(e) {
      if (!sgrab || e.pointerId !== sgrab.id) return;
      e.stopPropagation();
      window.removeEventListener('pointermove', sDrag, true);
      window.removeEventListener('pointerup', sUp, true);
      window.removeEventListener('pointercancel', sUp, true);
      const g = sgrab; sgrab = null;
      host.classList.remove('sky-grab');
      if (!g.moved) {
        if (opts.onTapBody) opts.onTapBody(g.which);
      } else {
        stipT = setTimeout(() => stip.classList.remove('on'), 1200);
        if (opts.onDragEnd) opts.onDragEnd(sclock);
      }
      sKick();
    }
    function sHover(e) {
      if (dead || sgrab || e.buttons) return;
      const p = sLocal(e), b = e.target.closest(SKIP_S) ? null : sBodyAt(p[0], p[1]);
      if (b !== shov) { shov = b; host.classList.toggle('sky-hov', !!b); sKick(); }
    }
    function sLeave() { if (shov) { shov = null; host.classList.remove('sky-hov'); } }

    host.addEventListener('pointerdown', sDown, true);
    host.addEventListener('pointermove', sHover);
    host.addEventListener('pointerleave', sLeave);
    document.addEventListener('visibilitychange', sKick);
    const sro = 'ResizeObserver' in window ? new ResizeObserver(sSize) : null;
    if (sro) sro.observe(host);
    const sio = 'IntersectionObserver' in window ? new IntersectionObserver(e => { sseen = e[e.length - 1].isIntersecting; sKick(); }) : null;
    if (sio) sio.observe(host);
    sSize();
    sKick();

    function destroy() {
      if (dead) return;
      dead = true;
      if (sraf) cancelAnimationFrame(sraf); sraf = 0;
      clearTimeout(stipT);
      if (sro) sro.disconnect();
      if (sio) sio.disconnect();
      host.removeEventListener('pointerdown', sDown, true);
      host.removeEventListener('pointermove', sHover);
      host.removeEventListener('pointerleave', sLeave);
      window.removeEventListener('pointermove', sDrag, true);
      window.removeEventListener('pointerup', sUp, true);
      window.removeEventListener('pointercancel', sUp, true);
      document.removeEventListener('visibilitychange', sKick);
      host.classList.remove('sky-hov', 'sky-grab');
      if (scv.isConnected) scv.remove();
      if (stip.isConnected) stip.remove();
    }

    return {
      setHour(h) { if (dead) return; sanim = null; sclock = hour(h); sDraw(performance.now()); sKick(); },
      flyTo(h, forwardOnly = false) {
        if (dead) return;
        const cur = hour(sclock);
        let gap = forwardOnly ? mod(h - cur, 24) : mod(h - cur + 12, 24) - 12;
        if (!forwardOnly && Math.abs(gap + 12) < .01) gap = 12;
        if (Math.abs(gap) < .01) { sclock = hour(h); sanim = null; if (opts.onFlyTick) opts.onFlyTick(sclock, true); sDraw(performance.now()); return; }
        if (still() || !sseen || document.hidden) { sclock = hour(h); sanim = null; if (opts.onFlyTick) opts.onFlyTick(sclock, true); sDraw(performance.now()); return; }
        sclock = cur;
        sanim = { from: cur, to: cur + gap, dir: gap > 0 ? 1 : -1 };
        sKick();
      },
      destroy
    };
  }

  return { mount, unmount, pan: move, createStage };
})();
