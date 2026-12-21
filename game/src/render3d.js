// A small software-3D renderer on a 2D canvas: painter-sorted low-poly
// terrain, sea, rings, trees and houses under a sundown sky. No libraries,
// no assets — every polygon is projected here each frame.

import { WORLD, RINGS, VOLCANO, groundHeight, ringFacing, hash2 } from './world.js';

export const SUN = { az: 2.55, el: 0.16 };   // low in the west, golden hour
const FOG = [246, 178, 128];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const rgb = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const fogged = (c, d) => {
  const t = clamp((d - 900) / 4200, 0, 0.82);
  return [mix(c[0], FOG[0], t), mix(c[1], FOG[1], t), mix(c[2], FOG[2], t)];
};

// Camera basis from heading/pitch/bank. Forward is +z in camera space.
export function makeCamera(x, y, z, heading, pitch, bank, w, h) {
  const sh = Math.sin(heading), ch = Math.cos(heading);
  const sp = Math.sin(pitch), cp = Math.cos(pitch);
  const fwd = [sh * cp, sp, ch * cp];
  let right = [ch, 0, -sh];
  let up = [
    fwd[1] * right[2] - fwd[2] * right[1],
    fwd[2] * right[0] - fwd[0] * right[2],
    fwd[0] * right[1] - fwd[1] * right[0],
  ];
  const cb = Math.cos(bank), sb = Math.sin(bank);
  const r2 = right.map((v, i) => v * cb + up[i] * sb);
  const u2 = up.map((v, i) => v * cb - right[i] * sb);
  return {
    x, y, z, right: r2, up: u2, fwd,
    cx: w / 2, cy: h / 2, focal: h * 0.92, w, h,
  };
}

// World point -> camera space [right, up, depth]; null when behind.
export function toCam(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  return [
    dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2],
    dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2],
    dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2],
  ];
}
export function project(cam, x, y, z) {
  const c = toCam(cam, x, y, z);
  if (c[2] < 2) return null;
  return [cam.cx + cam.focal * c[0] / c[2], cam.cy - cam.focal * c[1] / c[2], c[2]];
}

function poly(ctx, cam, pts, colour) {
  ctx.beginPath();
  let started = false, depth = 0;
  for (const p of pts) {
    const s = project(cam, p[0], p[1], p[2]);
    if (!s) return -1;
    depth += s[2];
    if (!started) { ctx.moveTo(s[0], s[1]); started = true; }
    else ctx.lineTo(s[0], s[1]);
  }
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
  return depth / pts.length;
}

// Terrain colour by height and steepness, lit by the low sun.
function terrainColour(h, slope, shade) {
  let c;
  if (h < 3) c = [238, 205, 150];                    // wet sand
  else if (h < 26) c = [222, 190, 128];              // dry beach grass
  else if (h < 90) c = [94, 158, 92];                // green hillside
  else if (h < 180) c = [62, 128, 84];               // deep forest green
  else if (h < 265) c = [110, 104, 96];              // bare rock
  else c = [146, 128, 118];                          // volcano ash
  if (slope > 0.85) c = [118, 96, 86];
  const lit = 0.62 + shade * 0.55;
  return [c[0] * lit, c[1] * lit, c[2] * lit];
}

const GRID_STEP = 92, GRID_R = 26;   // 52x52 cells around the camera

export function drawWorld(ctx, cam, decor, flight, time) {
  drawSky(ctx, cam, time);
  const polys = [];
  const gx = Math.round(cam.x / GRID_STEP) * GRID_STEP;
  const gz = Math.round(cam.z / GRID_STEP) * GRID_STEP;
  const sunDir = [Math.sin(SUN.az), 0.55, Math.cos(SUN.az)];

  for (let i = -GRID_R; i < GRID_R; i++) {
    for (let j = -GRID_R; j < GRID_R; j++) {
      const x0 = gx + i * GRID_STEP, z0 = gz + j * GRID_STEP;
      const corners = [
        [x0, z0], [x0 + GRID_STEP, z0],
        [x0 + GRID_STEP, z0 + GRID_STEP], [x0, z0 + GRID_STEP],
      ].map(([x, z]) => [x, groundHeight(x, z), z]);
      const centreH = corners.reduce((s, c) => s + c[1], 0) / 4;
      const mid = [(corners[0][0] + corners[2][0]) / 2, 0, (corners[0][2] + corners[2][2]) / 2];
      const camMid = toCam(cam, mid[0], centreH, mid[2]);
      if (camMid[2] < -GRID_STEP * 2) continue;
      const depth = Math.hypot(mid[0] - cam.x, mid[2] - cam.z);
      if (centreH < 1.5) {
        // Sea cell: sundown teal with a glitter path toward the sun.
        const flat = corners.map(c => [c[0], 0, c[2]]);
        const sparkle = hash2(i + gx / GRID_STEP, j + gz / GRID_STEP);
        const glint = sparkle > 0.9 ? 30 : sparkle * 7;
        const sea = fogged([34 + glint, 112 + glint, 138 + glint * 0.6], depth);
        polys.push({ pts: flat, colour: rgb(sea), depth });
      } else {
        const [a, b, , d] = corners;
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const shade = clamp(nx * sunDir[0] + ny * sunDir[1] + nz * sunDir[2], 0, 1);
        const slope = 1 - ny;
        const col = fogged(terrainColour(centreH, slope, shade), depth);
        polys.push({ pts: corners, colour: rgb(col), depth });
      }
    }
  }
  polys.sort((a, b) => b.depth - a.depth);
  for (const p of polys) poly(ctx, cam, p.pts, p.colour);

  drawRunway(ctx, cam, time);
  drawDecor(ctx, cam, decor, time);
  drawRings(ctx, cam, flight, time);
  drawClouds(ctx, cam, decor, time);
}

function drawSky(ctx, cam, time) {
  const { w, h } = cam;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2c2a63');
  g.addColorStop(0.34, '#7a4a86');
  g.addColorStop(0.58, '#d96f5e');
  g.addColorStop(0.78, '#f6b280');
  g.addColorStop(1, '#f9cf9a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Sun disc + halo, placed by its true bearing so it sweeps as you turn.
  const sunPos = project(cam,
    cam.x + Math.sin(SUN.az) * 6000, cam.y + Math.sin(SUN.el) * 6000 - 260,
    cam.z + Math.cos(SUN.az) * 6000);
  if (sunPos) {
    const halo = ctx.createRadialGradient(sunPos[0], sunPos[1], 8, sunPos[0], sunPos[1], 340);
    halo.addColorStop(0, 'rgba(255,236,190,0.95)');
    halo.addColorStop(0.18, 'rgba(255,190,120,0.55)');
    halo.addColorStop(1, 'rgba(255,160,110,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunPos[0] - 340, sunPos[1] - 340, 680, 680);
    ctx.beginPath();
    ctx.arc(sunPos[0], sunPos[1], 46, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3d0';
    ctx.fill();
  }
  // Early stars up top.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 70; i++) {
    const sx = hash2(i, 31) * w, sy = hash2(i, 32) * h * 0.3;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.globalAlpha = tw * (1 - sy / (h * 0.32));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawRunway(ctx, cam, time) {
  const rw = WORLD.runway;
  const s = Math.sin(rw.heading), c = Math.cos(rw.heading);
  const corner = (along, across, lift = 0) => [
    rw.x + s * along + c * across, rw.top + 1.2 + lift, rw.z + c * along - s * across,
  ];
  const L = rw.length / 2, W = rw.width / 2;
  poly(ctx, cam, [corner(-L, -W), corner(L, -W), corner(L, W), corner(-L, W)], '#3c4048');
  poly(ctx, cam, [corner(-L, -W), corner(L, -W), corner(L, -W + 3), corner(-L, -W + 3)], '#e8e2d2');
  poly(ctx, cam, [corner(-L, W - 3), corner(L, W - 3), corner(L, W), corner(-L, W)], '#e8e2d2');
  for (let a = -L + 40; a < L - 20; a += 64) {           // centreline dashes
    poly(ctx, cam, [corner(a, -2), corner(a + 34, -2), corner(a + 34, 2), corner(a, 2)], '#f4ecd8');
  }
  for (let a = -L; a <= L; a += 56) {                    // edge lights, lit
    for (const side of [-W - 4, W + 4]) {
      const p = project(cam, ...corner(a, side, 2));
      if (!p) continue;
      const r = clamp(900 / p[2], 1.2, 6);
      ctx.beginPath(); ctx.arc(p[0], p[1], r * 2.1, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,214,120,0.35)'; ctx.fill();
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe9a8'; ctx.fill();
    }
  }
  // Threshold chevrons at the near end.
  for (let k = -2; k <= 2; k++) {
    poly(ctx, cam, [corner(-L + 8, k * 8 - 2.4), corner(-L + 52, k * 8 - 2.4),
      corner(-L + 52, k * 8 + 2.4), corner(-L + 8, k * 8 + 2.4)], '#f4ecd8');
  }
  void time;
}

function drawDecor(ctx, cam, decor, time) {
  const items = [];
  for (const t of decor.trees) {
    const d = Math.hypot(t.x - cam.x, t.z - cam.z);
    if (d < 2600) items.push({ d, draw: () => drawTree(ctx, cam, t) });
  }
  for (const hs of decor.houses) {
    const d = Math.hypot(hs.x - cam.x, hs.z - cam.z);
    if (d < 3000) items.push({ d, draw: () => drawHouse(ctx, cam, hs) });
  }
  for (const lh of decor.lighthouses) {
    const d = Math.hypot(lh.x - cam.x, lh.z - cam.z);
    if (d < 4200) items.push({ d, draw: () => drawLighthouse(ctx, cam, lh, time) });
  }
  items.sort((a, b) => b.d - a.d);
  for (const it of items) it.draw();
  // Volcano crater glow.
  const crater = project(cam, VOLCANO.x, VOLCANO.h - 78, VOLCANO.z);
  if (crater) {
    const r = clamp(26000 / crater[2], 3, 60);
    const g = ctx.createRadialGradient(crater[0], crater[1], 1, crater[0], crater[1], r);
    g.addColorStop(0, 'rgba(255,170,80,0.9)');
    g.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(crater[0] - r, crater[1] - r, r * 2, r * 2);
  }
}

function drawTree(ctx, cam, t) {
  const top = project(cam, t.x, t.h + (t.palm ? 26 : 34) * t.s, t.z);
  const base = project(cam, t.x, t.h, t.z);
  if (!top || !base) return;
  const wdt = clamp(2600 * t.s / top[2], 1.5, 40);
  ctx.strokeStyle = '#5d4230';
  ctx.lineWidth = Math.max(1, wdt * 0.14);
  ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
  ctx.fillStyle = t.palm ? '#3f9e5f' : '#2e7048';
  ctx.beginPath();
  if (t.palm) {
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2;
      ctx.moveTo(top[0], top[1]);
      ctx.quadraticCurveTo(top[0] + Math.cos(a) * wdt, top[1] - wdt * 0.5,
        top[0] + Math.cos(a) * wdt * 1.5, top[1] + wdt * 0.25);
    }
    ctx.strokeStyle = '#3f9e5f'; ctx.lineWidth = Math.max(1, wdt * 0.16); ctx.stroke();
  } else {
    ctx.moveTo(top[0], top[1] - wdt * 0.7);
    ctx.lineTo(top[0] - wdt * 0.75, top[1] + wdt * 0.9);
    ctx.lineTo(top[0] + wdt * 0.75, top[1] + wdt * 0.9);
    ctx.closePath(); ctx.fill();
  }
}

function drawHouse(ctx, cam, hs) {
  const s = hs.s;
  const wall = ['#f2e3c8', '#eec9a8', '#dfe6ea', '#f0d7d7'][Math.floor(hs.hue * 4) % 4];
  const roof = ['#b5503c', '#8c4a56', '#46617a', '#a86a34'][Math.floor(hs.hue * 7) % 4];
  const b = (dx, dy, dz) => [hs.x + dx * s, hs.h + dy * s, hs.z + dz * s];
  poly(ctx, cam, [b(-13, 0, -10), b(13, 0, -10), b(13, 15, -10), b(-13, 15, -10)], wall);
  poly(ctx, cam, [b(13, 0, -10), b(13, 0, 10), b(13, 15, 10), b(13, 15, -10)], wall);
  poly(ctx, cam, [b(-16, 15, -13), b(16, 15, -13), b(0, 26, 0)], roof);
  poly(ctx, cam, [b(16, 15, -13), b(16, 15, 13), b(0, 26, 0)], roof);
  poly(ctx, cam, [b(16, 15, 13), b(-16, 15, 13), b(0, 26, 0)], roof);
  const win = project(cam, hs.x, hs.h + 8 * s, hs.z - 10.4 * s);
  if (win && win[2] < 1500) {
    const r = clamp(700 / win[2], 1, 5);
    ctx.fillStyle = '#ffd977';
    ctx.fillRect(win[0] - r, win[1] - r, r * 2, r * 2.4);
  }
}

function drawLighthouse(ctx, cam, lh, time) {
  const b = (dx, dy, dz) => [lh.x + dx, lh.h + dy, lh.z + dz];
  poly(ctx, cam, [b(-9, 0, -9), b(9, 0, -9), b(6, 62, -6), b(-6, 62, -6)], '#f4efe4');
  poly(ctx, cam, [b(-8, 20, -8.4), b(8, 20, -8.4), b(7, 36, -7.4), b(-7, 36, -7.4)], '#c8433a');
  poly(ctx, cam, [b(-7, 62, -7), b(7, 62, -7), b(0, 78, 0)], '#37404e');
  const lamp = project(cam, lh.x, lh.h + 66, lh.z);
  if (lamp) {
    const sweep = 0.55 + 0.45 * Math.sin(time * 0.9 + lh.x);
    const r = clamp(9000 / lamp[2], 2, 26) * sweep;
    const g = ctx.createRadialGradient(lamp[0], lamp[1], 1, lamp[0], lamp[1], r * 3);
    g.addColorStop(0, 'rgba(255,240,190,0.95)');
    g.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lamp[0] - r * 3, lamp[1] - r * 3, r * 6, r * 6);
  }
}

// Lantern rings: the next one burns gold with hanging paper lanterns, the
// rest wait in teal, finished ones fade to embers.
export function drawRings(ctx, cam, flight, time) {
  const order = RINGS.map((ring, i) => ({
    ring, i, d: Math.hypot(ring.x - cam.x, ring.z - cam.z),
  })).sort((a, b) => b.d - a.d);
  for (const { ring, i } of order) {
    const active = i === flight.ring;
    const done = i < flight.ring;
    const facing = ringFacing(i);
    const rx = Math.cos(facing), rz = -Math.sin(facing);
    const pulse = active ? 1 + Math.sin(time * 3.2) * 0.035 : 1;
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const a = k / 40 * Math.PI * 2;
      const lx = Math.cos(a) * ring.r * pulse, ly = Math.sin(a) * ring.r * pulse;
      pts.push(project(cam, ring.x + rx * lx, ring.y + ly, ring.z + rz * lx));
    }
    if (pts.some(p => !p)) continue;
    const depth = pts[0][2];
    const width = clamp(2600 / depth, 1.4, 15);
    const stroke = path => {
      ctx.beginPath();
      pts.forEach((p, k) => k === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
      ctx.strokeStyle = path; ctx.stroke();
    };
    if (active) {
      ctx.lineWidth = width * 3.4; stroke('rgba(255,176,66,0.28)');
      ctx.lineWidth = width * 1.7; stroke('rgba(255,205,92,0.75)');
      ctx.lineWidth = width; stroke('#ffe9a8');
      // Paper lanterns strung around the rim.
      for (let k = 0; k < 10; k++) {
        const p = pts[k * 4];
        const r = clamp(1500 / p[2], 1.5, 13);
        const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 2.6);
        g.addColorStop(0, 'rgba(255,224,150,0.95)');
        g.addColorStop(1, 'rgba(255,160,60,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p[0], p[1], r * 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(p[0], p[1], r * 0.62, 0, Math.PI * 2);
        ctx.fillStyle = k % 2 ? '#ff9d5c' : '#ffd977'; ctx.fill();
      }
      // Light column so the objective reads from across the reef.
      const top = project(cam, ring.x, ring.y + 420, ring.z);
      const mid = project(cam, ring.x, ring.y, ring.z);
      if (top && mid) {
        const g = ctx.createLinearGradient(0, top[1], 0, mid[1]);
        g.addColorStop(0, 'rgba(255,205,92,0)');
        g.addColorStop(1, 'rgba(255,205,92,0.30)');
        ctx.fillStyle = g;
        const wdt = clamp(5000 / mid[2], 2, 30);
        ctx.fillRect(mid[0] - wdt / 2, top[1], wdt, mid[1] - top[1]);
      }
    } else {
      ctx.lineWidth = width * 0.8;
      stroke(done ? 'rgba(255,150,90,0.35)' : 'rgba(120,230,220,0.55)');
    }
  }
}

function drawClouds(ctx, cam, decor, time) {
  const sorted = [...decor.clouds]
    .map(c => ({ c, d: Math.hypot(c.x - cam.x, c.z - cam.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { c } of sorted) {
    const drift = (time * 6) % 9000;
    const p = project(cam, c.x + drift - 4500, c.y, c.z);
    if (!p || p[2] < 300) continue;
    const wdt = clamp(c.s * cam.focal / p[2], 8, 520);
    ctx.fillStyle = 'rgba(255,196,168,0.5)';
    for (const [ox, oy, s] of [[0, 0, 1], [-0.45, 0.14, 0.7], [0.45, 0.12, 0.75], [0.1, -0.22, 0.6]]) {
      ctx.beginPath();
      ctx.ellipse(p[0] + ox * wdt, p[1] + oy * wdt * 0.4, wdt * 0.5 * s, wdt * 0.16 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,226,196,0.45)';
    ctx.beginPath();
    ctx.ellipse(p[0], p[1] - wdt * 0.05, wdt * 0.42, wdt * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
