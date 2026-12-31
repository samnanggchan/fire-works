"use strict";
// New Year's Eve fireworks over a city skyline, reflected in a river.
// 10 s cinematic loop + interactive taps. Tilt camera upward, sparks form the greeting.

const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const COLORS = ["#ffd24a", "#ff3b3b", "#3b8cff", "#b052ff", "#38e06a", "#ffffff"];
const DURATION = 10, LOOP = 11;
const GREETING = ["HAPPY NEW YEAR", "2027"];

let W, H, dpr, M, horizon, viewH;           // world = W x (viewH+M)
let bg, fx, fxc, scene, sc, textPts = [];
let fireworks = [], parts = [], confetti = [], stars = [];
let t0 = performance.now(), lastT = 0, schedule = [], si = 0, formed = false;
const rnd = (a, b) => a + Math.random() * (b - a);
const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));

function mk(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  viewH = H; M = Math.round(H * 0.22);
  horizon = M + Math.round(H * 0.64);            // world y of the waterline
  const WH = M + viewH;
  fx = mk(W, horizon); fxc = fx.getContext("2d");
  scene = mk(W, horizon); sc = scene.getContext("2d");
  buildBackground();
  buildText();
  stars = Array.from({ length: 160 }, () => ({ x: rnd(0, W), y: rnd(0, horizon * 0.8), r: rnd(0.3, 1.3), p: rnd(0, 6) }));
}

function buildBackground() {
  bg = mk(W, horizon);
  const b = bg.getContext("2d");
  const g = b.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, "#02030c"); g.addColorStop(0.6, "#0a1030"); g.addColorStop(1, "#27204f");
  b.fillStyle = g; b.fillRect(0, 0, W, horizon);
  // skyline: two layers
  for (let layer = 0; layer < 2; layer++) {
    let x = -10;
    const base = layer ? "#0b0d22" : "#05060f";
    const maxH = H * (layer ? 0.22 : 0.3);
    while (x < W) {
      const w = rnd(W * 0.025, W * 0.06), h = rnd(maxH * 0.25, maxH) * (layer ? 0.8 : 1);
      b.fillStyle = base; b.fillRect(x, horizon - h, w, h);
      if (Math.random() < 0.15) { b.fillRect(x + w / 2 - 1, horizon - h - rnd(8, 30), 2, 30); }
      // windows
      for (let wy = horizon - h + 6; wy < horizon - 6; wy += 9)
        for (let wx = x + 4; wx < x + w - 5; wx += 7)
          if (Math.random() < (layer ? 0.18 : 0.3)) {
            b.fillStyle = Math.random() < 0.7 ? "rgba(255,210,120,0.85)" : "rgba(140,200,255,0.8)";
            b.fillRect(wx, wy, 3, 4);
          }
      x += w + rnd(0, 4);
    }
  }
  const glow = b.createLinearGradient(0, horizon - H * 0.12, 0, horizon);
  glow.addColorStop(0, "rgba(255,170,80,0)"); glow.addColorStop(1, "rgba(255,150,70,0.25)");
  b.fillStyle = glow; b.fillRect(0, horizon - H * 0.12, W, H * 0.12);
}

// Fit both lines inside the screen on any aspect ratio (phones, tablets, desktop)
function textLayout() {
  const fam = "Georgia, 'Times New Roman', serif";
  ctx.save();
  ctx.font = `900 100px ${fam}`;
  const w1 = ctx.measureText(GREETING[0]).width, w2 = ctx.measureText(GREETING[1]).width * 1.5;
  ctx.restore();
  const fs = Math.min((W * 0.9) / Math.max(w1, w2) * 100, H / 6.5);
  const cy = H * (W < H ? 0.36 : 0.4);
  return { fs, fam, y1: cy - fs * 0.55, y2: cy + fs * 0.8 };
}

function drawGreeting(x, L, dy) {
  x.textAlign = "center"; x.textBaseline = "middle";
  x.font = `900 ${L.fs}px ${L.fam}`; x.fillText(GREETING[0], W / 2, L.y1 + dy);
  x.font = `900 ${L.fs * 1.5}px ${L.fam}`; x.fillText(GREETING[1], W / 2, L.y2 + dy);
}

function buildText() {
  const c = mk(W, H), x = c.getContext("2d");
  x.fillStyle = "#fff";
  drawGreeting(x, textLayout(), 0);
  const d = x.getImageData(0, 0, W, H).data;
  const step = Math.max(2, Math.round(Math.min(W, 1000) / 220));   // denser on small screens
  textPts = [];
  for (let y = 0; y < H; y += step)
    for (let xx = 0; xx < W; xx += step)
      if (d[(y * W + xx) * 4 + 3] > 128) textPts.push({ x: xx, y });
}
// ---------- effects ----------
function launch(x, color, targetY, opts = {}) {
  fireworks.push({ x, y: horizon - 2, vy: -rnd(7, 9) * (H / 800), ty: targetY, color, opts, trail: [] });
}

function burst(x, y, color, opts = {}) {
  const n = Math.round((opts.n || 90) * (W < 600 ? 0.7 : 1)), ring = Math.random() < 0.5, sp = (opts.speed || rnd(2.6, 4.2)) * (H / 800);
  const col2 = COLORS[(Math.random() * 5) | 0];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, s = ring ? sp : sp * Math.sqrt(Math.random());
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: rnd(70, 110),
      color: Math.random() < 0.25 ? col2 : color, glitter: Math.random() < 0.5, kind: 0 });
  }
}

function formText(cx, cy) {
  formed = true;
  // golden sparks gather: spawn from around a finale position
  for (const p of textPts) {
    const a = rnd(0, 6.28), r = rnd(40, W * 0.5);
    parts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.6, tx: p.x, ty: p.y,
      kind: 1, start: performance.now(), delay: rnd(0, 0.5), life: 0, max: 1e9, ph: rnd(0, 6.28) });
  }
}

function spawnConfetti() {
  for (let i = 0; i < (W < 600 ? 80 : 160); i++)
    confetti.push({ x: rnd(0, W), y: rnd(-H * 0.6, -10) + 0, vx: rnd(-0.3, 0.3), vy: rnd(0.6, 1.6) * (H / 800),
      s: rnd(4, 8), r: rnd(0, 6), vr: rnd(-0.1, 0.1), c: COLORS[(Math.random() * 5) | 0], sw: rnd(0, 6) });
}

function makeSchedule() {
  const s = [];
  const cols = ["#ffd24a", "#ff3b3b", "#3b8cff", "#b052ff", "#38e06a"];
  for (let i = 0; i < 9; i++) s.push({ t: 0.3 + i * 0.5, f: () => launch(rnd(W * 0.12, W * 0.88), cols[i % 5], M + rnd(H * 0.08, H * 0.3)) });
  // finale at 4.6 s
  s.push({ t: 4.4, f: () => { for (let i = 0; i < 7; i++) setTimeout(() => launch(W * (0.12 + i * 0.126), cols[i % 5], M + rnd(H * 0.05, H * 0.25)), i * 70); } });
  s.push({ t: 5.2, f: () => { burst(W / 2, M + H * 0.22, "#ffd24a", { n: 220, speed: 5.5 }); formText(W / 2, M + H * 0.22); spawnConfetti(); } });
  for (let i = 0; i < 8; i++) s.push({ t: 6.4 + i * 0.4, f: () => launch(Math.random() < 0.5 ? rnd(W * 0.05, W * 0.25) : rnd(W * 0.75, W * 0.95), cols[(Math.random() * 5) | 0], M + rnd(H * 0.06, H * 0.28)) });
  return s.sort((a, b) => a.t - b.t);
}

function reset() {
  fireworks = []; parts = []; confetti = []; formed = false; si = 0;
  schedule = makeSchedule(); fxc.clearRect(0, 0, W, horizon);
}

// ---------- loop ----------
function frame(now) {
  let t = (now - t0) / 1000;
  if (t > LOOP) { t0 = now; t = 0; reset(); }
  const tt = Math.min(t, DURATION);
  while (si < schedule.length && schedule[si].t <= t) schedule[si++].f();

  // camera: slow tilt upward (scene slides down)
  const tilt = ease(tt / DURATION);
  const camY = M * (1 - tilt);   // world y of view top: from M (low) to 0 (high)

  // update fx with trails
  fxc.globalCompositeOperation = "destination-out";
  fxc.fillStyle = "rgba(0,0,0,0.16)"; fxc.fillRect(0, 0, W, horizon);
  fxc.globalCompositeOperation = "lighter";

  for (let i = fireworks.length - 1; i >= 0; i--) {
    const f = fireworks[i];
    f.trail.push([f.x, f.y]); if (f.trail.length > 10) f.trail.shift();
    f.y += f.vy; f.vy *= 0.985; f.x += Math.sin(f.y * 0.05) * 0.2;
    fxc.strokeStyle = "#ffe9b0"; fxc.lineWidth = 2; fxc.beginPath();
    f.trail.forEach(([x, y], k) => (k ? fxc.lineTo(x, y) : fxc.moveTo(x, y))); fxc.stroke();
    if (f.y <= f.ty || Math.abs(f.vy) < 1.2) { burst(f.x, f.y, f.color, f.opts); fireworks.splice(i, 1); }
  }

  const nowMs = performance.now(), fade = 1 - ease((t - 9.3) / 0.7);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    if (p.kind === 0) {
      p.life++; p.vx *= 0.985; p.vy = p.vy * 0.985 + 0.045; p.x += p.vx; p.y += p.vy;
      const a = 1 - p.life / p.max;
      if (a <= 0) { parts.splice(i, 1); continue; }
      const tw = p.glitter && Math.random() < 0.3 ? 1 : 0.85;
      fxc.globalAlpha = a * tw; fxc.fillStyle = p.color;
      fxc.beginPath(); fxc.arc(p.x, p.y, 1.8 * (0.5 + a), 0, 6.3); fxc.fill();
    } else {
      const k = ease(((nowMs - p.start) / 1000 - p.delay) / 1.6);
      const x = p.x + (p.tx - p.x) * k, y = p.y + (p.ty - p.y) * k;
      const sh = 0.6 + 0.4 * Math.sin(t * 6 + p.ph + p.tx * 0.02);
      const hue = k > 0.99 ? "#ffd86a" : "#ffb938";
      fxc.globalAlpha = Math.max(0, (0.35 + 0.65 * k) * sh * fade);
      fxc.fillStyle = hue; fxc.beginPath(); fxc.arc(x, y, 1.4 + k * 0.8, 0, 6.3); fxc.fill();
      if (fade <= 0) parts.splice(i, 1);
    }
  }
  fxc.globalAlpha = 1; fxc.globalCompositeOperation = "source-over";

  // compose scene (sky + stars + fx + skyline glow)
  sc.globalCompositeOperation = "source-over"; sc.drawImage(bg, 0, 0);
  sc.fillStyle = "#fff";
  for (const s of stars) { sc.globalAlpha = 0.4 + 0.4 * Math.sin(t * 2 + s.p); sc.fillRect(s.x, s.y, s.r, s.r); }
  sc.globalAlpha = 1;
  sc.globalCompositeOperation = "lighter"; sc.drawImage(fx, 0, 0); sc.globalCompositeOperation = "source-over";

  // draw to screen
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#02030a"; ctx.fillRect(0, 0, W, H);
  const oy = -camY;
  ctx.drawImage(scene, 0, oy);

  // sky flash glow from bursts (cheap): soft light over the skyline
  // river with rippled reflection
  const wy = horizon + oy, rh = H - wy;
  if (rh > 0) {
    const strip = 3;
    ctx.save(); ctx.beginPath(); ctx.rect(0, wy, W, rh); ctx.clip();
    for (let y = 0; y < rh; y += strip) {
      const sy = horizon - 1 - y * 1.0;          // mirrored source row
      if (sy < 0) break;
      const dx = Math.sin(y * 0.18 + t * 2.2) * (1 + y * 0.04);
      ctx.globalAlpha = Math.max(0, 0.6 - y / rh * 0.45);
      ctx.drawImage(scene, 0, sy, W, strip, dx, wy + y, W, strip);
    }
    ctx.globalAlpha = 1;
    const wg = ctx.createLinearGradient(0, wy, 0, H);
    wg.addColorStop(0, "rgba(10,16,40,0.35)"); wg.addColorStop(1, "rgba(2,4,14,0.8)");
    ctx.fillStyle = wg; ctx.fillRect(0, wy, W, rh);
    ctx.restore();
  }

  // text glow + shimmer
  if (formed && t > 5.8) {
    const a = ease((t - 5.8) / 1.5) * fade;
    ctx.save(); ctx.globalAlpha = a * (0.12 + 0.08 * Math.sin(t * 4)); ctx.shadowColor = "#ffb938"; ctx.shadowBlur = 40;
    ctx.fillStyle = "#ffd86a";
    drawGreeting(ctx, textLayout(), oy);
    ctx.restore();
  }

  // confetti
  for (const c of confetti) {
    c.sw += 0.05; c.x += c.vx + Math.sin(c.sw) * 0.5; c.y += c.vy; c.r += c.vr;
    if (c.y > H + 20) { c.y = -10; }
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.globalAlpha = 0.85 * fade;
    ctx.scale(1, Math.abs(Math.cos(c.sw))); ctx.fillStyle = c.c; ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2); ctx.restore();
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}

addEventListener("pointerdown", (e) => {
  const y = e.clientY + (M * (1 - ease(Math.min((performance.now() - t0) / 1000, DURATION) / DURATION)));
  launch(e.clientX, COLORS[(Math.random() * 5) | 0], Math.min(y, horizon - 40));
});
addEventListener("resize", () => { resize(); reset(); t0 = performance.now(); });

resize(); reset(); requestAnimationFrame(frame);
