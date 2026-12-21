// Heads-up display and screens: compass tape, big ALT / SPD / HDG readouts,
// objective arrow, score and timer, plus title, pause and end cards drawn
// over the live scene so the aircraft and terrain always stay in frame.

import { RINGS } from './world.js';
import { objective, gradeFor } from './flight.js';
import { roundRect } from './aircraft.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));
const FONT = 'system-ui, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(18,16,38,${alpha})`;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,140,0.45)'; ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}

export function drawHud(ctx, w, h, f, view) {
  const altFt = Math.max(0, Math.round(f.y * 3.281));
  const spdKt = Math.round(f.speed * 1.944);
  const hdg = ((Math.round(f.heading * 180 / Math.PI) % 360) + 360) % 360;
  drawCompass(ctx, w, f, hdg);

  // Left instrument stack: ALT / SPD / HDG, big enough to read at a glance.
  panel(ctx, 22, 92, 196, 196);
  const rows = [
    ['ALT', `${altFt}`, 'FT', '#ffd977'],
    ['SPD', `${spdKt}`, 'KT', '#8ef0d2'],
    ['HDG', `${String(hdg).padStart(3, '0')}°`, '', '#ffb37a'],
  ];
  rows.forEach(([label, value, unit, col], i) => {
    const y = 140 + i * 62;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(244,227,194,0.9)';
    ctx.font = `800 17px ${FONT}`;
    ctx.fillText(label, 40, y);
    ctx.fillStyle = col;
    ctx.font = `900 42px ${FONT}`;
    ctx.fillText(value, 92, y + 6);
    if (unit) {
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText(unit, 92 + ctx.measureText(value).width + 8, y + 6);
    }
  });
  // Vertical-speed tick beside ALT.
  const vs = clamp(f.vertical * 2.2, -26, 26);
  ctx.strokeStyle = f.vertical >= 0 ? '#8ef0d2' : '#ff9d5c';
  ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(206, 134); ctx.lineTo(206, 134 - vs); ctx.stroke();

  // Right stack: score, lanterns, clock.
  panel(ctx, w - 244, 92, 222, 196);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(244,227,194,0.9)'; ctx.font = `800 15px ${FONT}`;
  ctx.fillText('SCORE', w - 224, 122);
  ctx.fillStyle = '#ffe9a8'; ctx.font = `900 40px ${FONT}`;
  ctx.fillText(`${f.score}`, w - 224, 162);
  ctx.fillStyle = 'rgba(244,227,194,0.9)'; ctx.font = `800 15px ${FONT}`;
  ctx.fillText(`LANTERNS  ${Math.min(f.ring, RINGS.length)} / ${RINGS.length}`, w - 224, 196);
  for (let i = 0; i < RINGS.length; i++) {
    const x = w - 218 + i * 16.5, y = 216;
    ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = i < f.ring ? '#ffd977' : i === f.ring ? '#ff9d5c' : 'rgba(255,255,255,0.22)';
    ctx.fill();
  }
  const t = Math.max(0, Math.ceil(f.timeLeft));
  const clock = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  ctx.fillStyle = t < 30 ? '#ff7a5c' : '#8ef0d2';
  ctx.font = `900 34px ${FONT}`;
  ctx.fillText(clock, w - 224, 268);
  ctx.fillStyle = 'rgba(244,227,194,0.85)'; ctx.font = `700 13px ${FONT}`;
  ctx.fillText(f.combo > 1 ? `COMBO x${f.combo}` : 'TIME TO DARK', w - 118, 268);

  drawObjective(ctx, w, h, f);
  if (view === 'chase') drawThrottle(ctx, w, h, f);
  if (f.messageT > 0) {
    ctx.globalAlpha = clamp(f.messageT, 0, 1);
    panel(ctx, w / 2 - 330, h - 118, 660, 46, 0.62);
    ctx.fillStyle = '#fff3d0'; ctx.font = `800 21px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(f.message, w / 2, h - 88);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = 'rgba(255,243,208,0.75)'; ctx.font = `600 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('←→ bank · ↑↓ pitch · W/S throttle · SPACE boost · B brake · C cockpit · P pause', 22, h - 18);
}

function drawCompass(ctx, w, f, hdg) {
  panel(ctx, w / 2 - 270, 18, 540, 56, 0.5);
  ctx.save();
  ctx.beginPath(); roundRect(ctx, w / 2 - 262, 22, 524, 48, 10); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = w / 2 + d * 4.4;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? '#ffe9a8' : 'rgba(255,233,168,0.4)';
    ctx.lineWidth = major ? 3 : 1.5;
    ctx.beginPath(); ctx.moveTo(x, 26); ctx.lineTo(x, major ? 44 : 36); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] || `${deg / 10}`;
      ctx.fillStyle = '#fff3d0'; ctx.font = `900 19px ${FONT}`;
      ctx.fillText(label, x, 66);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ff9d5c';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 9, 16); ctx.lineTo(w / 2 + 9, 16); ctx.lineTo(w / 2, 30);
  ctx.closePath(); ctx.fill();
  // Objective tick on the tape.
  const obj = objective(f);
  const rel = wrapPi(obj.bearing - f.heading) * 180 / Math.PI;
  if (Math.abs(rel) < 58) {
    const x = w / 2 + rel * 4.4;
    ctx.beginPath(); ctx.arc(x, 64, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd977'; ctx.fill();
  }
}

function drawObjective(ctx, w, h, f) {
  const obj = objective(f);
  const rel = wrapPi(obj.bearing - f.heading);
  const x = w / 2, y = 118;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rel);
  ctx.fillStyle = '#ffd977';
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(13, 12); ctx.lineTo(0, 4); ctx.lineTo(-13, 12);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d0'; ctx.font = `800 19px ${FONT}`;
  ctx.fillText(`${obj.label} · ${Math.round(obj.dist)} m`, x, y + 42);
  void h;
}

function drawThrottle(ctx, w, h, f) {
  const x = w - 64, y0 = h - 300, bh = 210;
  panel(ctx, x - 14, y0 - 34, 62, bh + 78, 0.5);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y0, 22, bh, 8); ctx.fill();
  const fill = bh * f.throttle;
  const g = ctx.createLinearGradient(0, y0 + bh, 0, y0);
  g.addColorStop(0, '#177e89'); g.addColorStop(0.7, '#ffb347'); g.addColorStop(1, '#ff7a5c');
  ctx.fillStyle = g;
  roundRect(ctx, x, y0 + bh - fill, 22, fill, 8); ctx.fill();
  ctx.fillStyle = '#ffe9c4'; ctx.font = `800 13px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('THR', x + 11, y0 - 12);
  ctx.fillText(`${Math.round(f.throttle * 100)}%`, x + 11, y0 + bh + 26);
  // Mini attitude ball under the left stack.
  const ax = 120, ay = h - 128, r = 52;
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(ax, ay); ctx.rotate(-f.bank);
  const off = clamp(f.pitch, -0.6, 0.6) * r * 1.1;
  ctx.fillStyle = '#4a90c4'; ctx.fillRect(-r * 1.6, -r * 1.6 + off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(-r * 1.6, off, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#fff3d0'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-r, off); ctx.lineTo(r, off); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(ax, ay, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,214,140,0.7)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = '#ffd977'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax - 30, ay); ctx.lineTo(ax - 9, ay); ctx.lineTo(ax, ay + 7);
  ctx.lineTo(ax + 9, ay); ctx.lineTo(ax + 30, ay); ctx.stroke();
}

export function drawTitle(ctx, w, h, f) {
  // Card on the left; Sorrel, the ring and the reef stay visible on the right.
  panel(ctx, 44, 120, 560, 470, 0.68);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd977'; ctx.font = `800 19px ${FONT}`;
  ctx.fillText('A SUNDOWN SEAPLANE RUN', 78, 172);
  ctx.fillStyle = '#fff3d0'; ctx.font = `900 74px ${FONT}`;
  ctx.fillText('LANTERN', 74, 240);
  ctx.fillText('REEF', 74, 314);
  ctx.fillStyle = '#ffb37a'; ctx.font = `italic 700 24px ${FONT}`;
  ctx.fillText("Sorrel's Sundown Run", 78, 352);
  ctx.fillStyle = 'rgba(255,243,208,0.92)'; ctx.font = `500 19px ${FONT}`;
  const lines = [
    'Thread all 12 lantern rings over the reef,',
    'then land Sorrel on the Ember Cay runway',
    'before dark. Dead-centre rings build combo.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 78, 392 + i * 27));
  ctx.fillStyle = '#8ef0d2'; ctx.font = `800 20px ${FONT}`;
  ctx.fillText('← → bank    ↑ ↓ pitch    W / S throttle', 78, 492);
  ctx.fillText('SPACE boost   B brake   C cockpit   mouse steers', 78, 522);
  const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 280);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd977'; ctx.font = `900 27px ${FONT}`;
  ctx.fillText('Press ENTER or click to take off', 78, 566);
  ctx.globalAlpha = 1;
  void f;
}

export function drawEnd(ctx, w, h, f) {
  panel(ctx, w / 2 - 340, 150, 680, 400, 0.72);
  ctx.textAlign = 'center';
  const titles = {
    landed: 'HOME BEFORE DARK', crashed: 'SORREL IS DOWN',
    timeout: 'NIGHT FELL ON THE REEF',
  };
  const subs = {
    landed: 'Twelve lanterns lit and a gentle touchdown on Ember Cay.',
    crashed: 'The reef keeps its lanterns tonight. Shake off the spray and go again.',
    timeout: 'The last light faded with lanterns still unlit.',
  };
  ctx.fillStyle = f.state === 'landed' ? '#ffd977' : '#ff9d5c';
  ctx.font = `900 52px ${FONT}`;
  ctx.fillText(titles[f.state] || '', w / 2, 228);
  ctx.fillStyle = 'rgba(255,243,208,0.92)'; ctx.font = `500 20px ${FONT}`;
  ctx.fillText(subs[f.state] || '', w / 2, 268);
  ctx.fillStyle = '#fff3d0'; ctx.font = `900 64px ${FONT}`;
  ctx.fillText(`${f.score}`, w / 2, 348);
  ctx.fillStyle = 'rgba(244,227,194,0.9)'; ctx.font = `800 16px ${FONT}`;
  ctx.fillText('SCORE', w / 2, 376);
  ctx.font = `700 21px ${FONT}`; ctx.fillStyle = '#8ef0d2';
  ctx.fillText(
    `Lanterns ${Math.min(f.ring, RINGS.length)}/${RINGS.length}   ·   Best combo x${f.bestCombo}` +
    `   ·   ${Math.round(f.elapsed)}s flown`, w / 2, 420);
  if (f.state === 'landed') {
    ctx.fillStyle = '#ffd977'; ctx.font = `900 30px ${FONT}`;
    ctx.fillText(gradeFor(f), w / 2, 468);
  }
  ctx.fillStyle = '#ffd977'; ctx.font = `900 24px ${FONT}`;
  ctx.fillText('Press ENTER or click to fly again', w / 2, 516);
}

export function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(14,10,30,0.45)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d0'; ctx.font = `900 54px ${FONT}`;
  ctx.fillText('PAUSED', w / 2, h / 2 - 10);
  ctx.font = `700 21px ${FONT}`; ctx.fillStyle = '#ffd977';
  ctx.fillText('P or ENTER to keep flying · R to restart', w / 2, h / 2 + 36);
}
