// Sorrel herself: a cream-and-coral twin-float seaplane built from shaded
// polygons, plus the cockpit view — walnut dash, brass-rimmed gauges with
// needles, warning lamps lit, prop blur over the nose.

import { project } from './render3d.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Local axes: +x right wing, +y up, +z nose. Faces are [points, colour].
function sorrelFaces(propAngle) {
  const cream = '#f6ead2', coral = '#e4572e', teal = '#177e89', dark = '#2e3440';
  const glass = '#bfe8ef', wood = '#8a5a34';
  const F = [];
  const quad = (a, b, c, d, col) => F.push({ pts: [a, b, c, d], col });
  const tri = (a, b, c, col) => F.push({ pts: [a, b, c], col });
  // Fuselage: tapered body from tail (z=-7) to nose (z=6.4).
  const ring = (z, w, h, cy = 0) => [
    [-w, cy + h * 0.4, z], [w, cy + h * 0.4, z],
    [w * 0.82, cy - h * 0.6, z], [-w * 0.82, cy - h * 0.6, z],
  ];
  const sections = [ring(-7, 0.5, 1.1, 0.5), ring(-3.4, 1.25, 2.1), ring(1.2, 1.45, 2.4),
    ring(4.4, 1.3, 2.2), ring(6.4, 0.95, 1.7, -0.1)];
  const sideCols = [cream, coral, teal, cream];
  for (let s = 0; s < sections.length - 1; s++) {
    for (let k = 0; k < 4; k++) {
      const a = sections[s][k], b = sections[s][(k + 1) % 4];
      const c = sections[s + 1][(k + 1) % 4], d = sections[s + 1][k];
      quad(a, b, c, d, k === 0 ? cream : sideCols[k]);
    }
  }
  // Canopy bubble.
  quad([-0.95, 1.05, 0.4], [0.95, 1.05, 0.4], [0.8, 1.05, 3.2], [-0.8, 1.05, 3.2], glass);
  quad([-0.95, 1.05, 0.4], [-0.8, 1.05, 3.2], [-0.55, 1.95, 1.9], [-0.7, 1.9, 0.7], glass);
  quad([0.95, 1.05, 0.4], [0.7, 1.9, 0.7], [0.55, 1.95, 1.9], [0.8, 1.05, 3.2], glass);
  quad([-0.7, 1.9, 0.7], [-0.55, 1.95, 1.9], [0.55, 1.95, 1.9], [0.7, 1.9, 0.7], '#d9f4f8');
  // High wing with coral tips and a lantern roundel on each side.
  quad([-11.5, 1.55, 0.6], [11.5, 1.55, 0.6], [11.5, 1.55, 3.1], [-11.5, 1.55, 3.1], cream);
  quad([-11.5, 1.38, 0.6], [-11.5, 1.38, 3.1], [11.5, 1.38, 3.1], [11.5, 1.38, 0.6], '#e8d9ba');
  quad([-11.5, 1.55, 0.6], [-8.6, 1.55, 0.6], [-8.6, 1.55, 3.1], [-11.5, 1.55, 3.1], coral);
  quad([8.6, 1.55, 0.6], [11.5, 1.55, 0.6], [11.5, 1.55, 3.1], [8.6, 1.55, 3.1], coral);
  // Wing struts down to the floats.
  for (const s of [-1, 1]) {
    quad([s * 1.1, -1.2, 2.6], [s * 5.6, 1.4, 2.2], [s * 5.6, 1.4, 1.7], [s * 1.1, -1.2, 2.1], dark);
    quad([s * 1.1, -1.2, 0.6], [s * 5.6, 1.4, 1.2], [s * 5.6, 1.4, 0.7], [s * 1.1, -1.2, 0.1], dark);
  }
  // Tailplane and coral fin.
  quad([-4.4, 0.85, -7.4], [4.4, 0.85, -7.4], [4.4, 0.85, -5.7], [-4.4, 0.85, -5.7], cream);
  quad([-4.4, 0.85, -7.4], [-3.2, 0.85, -7.4], [-3.2, 0.85, -5.7], [-4.4, 0.85, -5.7], coral);
  quad([3.2, 0.85, -7.4], [4.4, 0.85, -7.4], [4.4, 0.85, -5.7], [3.2, 0.85, -5.7], coral);
  tri([0, 0.7, -7.6], [0, 3.6, -7.2], [0, 0.9, -4.6], coral);
  tri([0, 3.6, -7.2], [0, 2.6, -5.6], [0, 0.9, -4.6], '#f07a45');
  // Twin floats with teal tops.
  for (const s of [-1, 1]) {
    const cx = s * 2.5;
    quad([cx - 0.62, -3.1, -3.6], [cx + 0.62, -3.1, -3.6], [cx + 0.62, -3.1, 5.4], [cx - 0.62, -3.1, 5.4], teal);
    quad([cx - 0.62, -4.1, -3.2], [cx - 0.62, -3.1, -3.6], [cx - 0.62, -3.1, 5.4], [cx - 0.4, -4.0, 6.6], cream);
    quad([cx + 0.62, -3.1, -3.6], [cx + 0.62, -4.1, -3.2], [cx + 0.4, -4.0, 6.6], [cx + 0.62, -3.1, 5.4], cream);
    tri([cx - 0.62, -3.1, 5.4], [cx + 0.62, -3.1, 5.4], [cx, -3.7, 7.4], coral);
  }
  // Propeller: two wooden blades, frozen at propAngle (blur drawn separately).
  const px = Math.cos(propAngle), py = Math.sin(propAngle);
  for (const s of [-1, 1]) {
    quad([s * px * 0.5 - py * 0.34, s * py * 0.5 + px * 0.34, 6.85],
      [s * px * 4.6 - py * 0.5, s * py * 4.6 + px * 0.5, 6.85],
      [s * px * 4.6 + py * 0.5, s * py * 4.6 - px * 0.5, 6.85],
      [s * px * 0.5 + py * 0.34, s * py * 0.5 - px * 0.34, 6.85], wood);
  }
  tri([-0.55, 0.55, 6.4], [0.55, 0.55, 6.4], [0, 0, 7.5], coral);
  tri([-0.55, -0.75, 6.4], [0, 0, 7.5], [0.55, -0.75, 6.4], coral);
  return F;
}

// Rotate a local point by bank/pitch/heading into world space at the plane.
function place(f, p) {
  const cb = Math.cos(f.bank), sb = Math.sin(f.bank);
  let [x, y, z] = p.map(v => v * 1.32);
  [x, y] = [x * cb - y * sb, x * sb + y * cb];
  const cp = Math.cos(f.pitch), sp = Math.sin(f.pitch);
  [y, z] = [y * cp - z * sp, y * sp + z * cp];
  const ch = Math.cos(f.heading), sh = Math.sin(f.heading);
  return [f.x + x * ch + z * sh, f.y + y, f.z - x * sh + z * ch];
}

export function drawAircraft(ctx, cam, f) {
  const faces = sorrelFaces(f.prop).map(face => {
    const world = face.pts.map(p => place(f, p));
    const screen = world.map(p => project(cam, p[0], p[1], p[2]));
    const depth = screen.reduce((s, p) => s + (p ? p[2] : 0), 0) / screen.length;
    return { screen, col: face.col, depth };
  }).filter(face => face.screen.every(Boolean));
  faces.sort((a, b) => b.depth - a.depth);
  for (const face of faces) {
    ctx.beginPath();
    face.screen.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
    ctx.closePath();
    ctx.fillStyle = face.col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(46,32,40,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Prop blur disc + nav lights (red port, green starboard, white tail).
  const hub = project(cam, ...place(f, [0, 0, 6.9]));
  if (hub) {
    const r = clamp(4.7 * cam.focal / hub[2], 4, 190);
    ctx.beginPath(); ctx.arc(hub[0], hub[1], r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(60,44,36,0.16)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,210,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  }
  for (const [p, col] of [[[-11.5, 1.5, 1.8], '#ff5040'], [[11.5, 1.5, 1.8], '#3dff7a'],
                          [[0, 0.9, -7.7], '#ffffff']]) {
    const s = project(cam, ...place(f, p));
    if (!s) continue;
    const r = clamp(700 / s[2], 1.5, 7);
    ctx.beginPath(); ctx.arc(s[0], s[1], r * 2.4, 0, Math.PI * 2);
    ctx.fillStyle = col + '44'; ctx.fill();
    ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.fill();
  }
}

// ---- Cockpit: dash, gauges, lamps, nose and prop over the panel ----
export function drawCockpit(ctx, w, h, f, time) {
  const dashY = h * 0.66;
  // Windshield pillars and glareshield.
  ctx.fillStyle = '#241a20';
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, h * 0.3); ctx.lineTo(w * 0.1, dashY);
  ctx.lineTo(w * 0.9, dashY); ctx.lineTo(w, h * 0.3); ctx.lineTo(w, h);
  ctx.closePath(); ctx.fill();
  const panel = ctx.createLinearGradient(0, dashY, 0, h);
  panel.addColorStop(0, '#4a2f22'); panel.addColorStop(0.25, '#5d3b28');
  panel.addColorStop(1, '#33200f');
  ctx.fillStyle = panel;
  ctx.fillRect(w * 0.06, dashY + 14, w * 0.88, h - dashY);
  ctx.fillStyle = 'rgba(255,190,110,0.16)';
  ctx.fillRect(w * 0.06, dashY + 14, w * 0.88, 4);
  // Nose + prop blur above the panel centre.
  const cx = w / 2;
  ctx.beginPath();
  ctx.moveTo(cx - 92, dashY + 26); ctx.quadraticCurveTo(cx, dashY - 66, cx + 92, dashY + 26);
  ctx.closePath(); ctx.fillStyle = '#e4572e'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, dashY - 34, 102, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(50,36,30,0.13)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.3)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.save();
  ctx.translate(cx, dashY - 34); ctx.rotate(f.prop % (Math.PI * 2));
  ctx.fillStyle = 'rgba(122,78,44,0.6)';
  ctx.fillRect(-5, -100, 10, 200);
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, dashY - 34, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#2e3440'; ctx.fill();

  const altFt = Math.max(0, Math.round(f.y * 3.281));
  const spdKt = Math.round(f.speed * 1.944);
  const hdg = ((Math.round(f.heading * 180 / Math.PI) % 360) + 360) % 360;
  gauge(ctx, w * 0.2, dashY + 96, 66, 'ALTITUDE', `${altFt} FT`,
    clamp(altFt / 3800, 0, 1), '#ffd977');
  gauge(ctx, w * 0.36, dashY + 96, 66, 'AIRSPEED', `${spdKt} KT`,
    clamp(spdKt / 400, 0, 1), '#8ef0d2');
  gauge(ctx, w * 0.64, dashY + 96, 66, 'HEADING', `${String(hdg).padStart(3, '0')}°`,
    hdg / 360, '#ffb37a');
  horizonGauge(ctx, w * 0.8, dashY + 96, 66, f);
  // Throttle quadrant + warning lamps, all lit.
  const tx = w * 0.5, ty = dashY + 150;
  ctx.fillStyle = '#1c1410';
  roundRect(ctx, tx - 86, ty - 16, 172, 30, 8); ctx.fill();
  ctx.fillStyle = '#ffb347';
  roundRect(ctx, tx - 82, ty - 12, 164 * f.throttle, 22, 6); ctx.fill();
  ctx.fillStyle = '#ffe9c4'; ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`THROTTLE ${Math.round(f.throttle * 100)}%`, tx, ty + 34);
  const lamps = [
    ['LANTERN', '#ffd977', true], ['BOOST', '#8ef0d2', f.speed > 150],
    ['STALL', '#ff5040', f.speed < 44 && Math.sin(time * 9) > -0.2],
    ['GEAR', '#7ac7ff', true],
  ];
  lamps.forEach(([label, col, lit], i) => {
    const lx = w * 0.5 + (i - 1.5) * 74, ly = dashY + 48;
    ctx.beginPath(); ctx.arc(lx, ly, 10, 0, Math.PI * 2);
    ctx.fillStyle = lit ? col : '#3a2c22'; ctx.fill();
    if (lit) {
      ctx.beginPath(); ctx.arc(lx, ly, 19, 0, Math.PI * 2);
      ctx.fillStyle = col + '33'; ctx.fill();
    }
    ctx.fillStyle = '#f4e3c2'; ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(label, lx, ly + 28);
  });
}

function gauge(ctx, x, y, r, label, value, frac, colour) {
  ctx.beginPath(); ctx.arc(x, y, r + 7, 0, Math.PI * 2);
  ctx.fillStyle = '#c9a24d'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#141a24'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,168,0.5)'; ctx.lineWidth = 2;
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI * 0.75 + k / 10 * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12));
    ctx.lineTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4));
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = colour; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(na) * (r - 16), y + Math.sin(na) * (r - 16)); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#e8e2d2'; ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9c4'; ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(value, x, y + r * 0.52);
  ctx.fillStyle = 'rgba(244,227,194,0.85)'; ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(label, x, y + r * 0.52 + 20);
}

function horizonGauge(ctx, x, y, r, f) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r + 7, 0, Math.PI * 2);
  ctx.fillStyle = '#c9a24d'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y); ctx.rotate(-f.bank);
  const off = clamp(f.pitch, -0.6, 0.6) * r * 1.1;
  ctx.fillStyle = '#4a90c4'; ctx.fillRect(-r * 1.6, -r * 1.6 + off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(-r * 1.6, off, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#fff3d0'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-r, off); ctx.lineTo(r, off); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#ffd977'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 34, y); ctx.lineTo(x - 10, y); ctx.lineTo(x, y + 8);
  ctx.lineTo(x + 10, y); ctx.lineTo(x + 34, y); ctx.stroke();
  ctx.fillStyle = '#ffe9c4'; ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', x, y + r * 0.52 + 20);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
