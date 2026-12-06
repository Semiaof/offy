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

  return { mount, unmount, pan: move };
})();
