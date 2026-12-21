// Lantern Reef — Sorrel's Sundown Run. Game loop, input (keyboard + mouse),
// camera work (chase and cockpit), particles and the deterministic
// ?shot= scenes used to take the entry's screenshots.

import { buildDecor, RINGS, WORLD, bearingTo } from './world.js';
import { newFlight, stepFlight, say } from './flight.js';
import { makeCamera, drawWorld, project } from './render3d.js';
import { drawAircraft, drawCockpit } from './aircraft.js';
import { drawHud, drawTitle, drawEnd, drawPause } from './hud.js';
import { ReefAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const decor = buildDecor();
const audio = new ReefAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let flight = newFlight();
let view = 'chase';           // chase | cockpit
let paused = false;
let particles = [];
const keys = new Set();
const mouse = { x: 0, y: 0, active: false };

function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

function startRun() {
  flight = newFlight();
  flight.state = 'flying';
  particles = [];
  paused = false;
  say(flight, 'Thread the gold lantern rings — then land home before dark');
  audio.start();
}

addEventListener('keydown', e => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === 'Enter') {
    if (paused) paused = false;
    else if (flight.state !== 'flying') startRun();
  }
  if (e.code === 'KeyC' && flight.state === 'flying') {
    view = view === 'chase' ? 'cockpit' : 'chase';
  }
  if (e.code === 'KeyP' && flight.state === 'flying') paused = !paused;
  if (e.code === 'KeyR') startRun();
  if (e.code === 'KeyM') audio.start();
});
addEventListener('keyup', e => keys.delete(e.code));
canvas.addEventListener('pointermove', e => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
  mouse.active = true;
});
canvas.addEventListener('pointerdown', () => {
  if (flight.state !== 'flying') startRun();
});

function readInput() {
  let bank = 0, pitch = 0, throttle = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) bank -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) bank += 1;
  if (keys.has('ArrowUp')) pitch += 1;
  if (keys.has('ArrowDown')) pitch -= 1;
  if (keys.has('KeyW') || keys.has('ShiftLeft')) throttle += 1;
  if (keys.has('KeyS') || keys.has('ControlLeft')) throttle -= 1;
  if (bank === 0 && pitch === 0 && mouse.active && flight.state === 'flying') {
    bank = Math.max(-1, Math.min(1, mouse.x * 1.4));
    pitch = Math.max(-1, Math.min(1, -mouse.y * 1.1));
    if (Math.abs(bank) < 0.08) bank = 0;
    if (Math.abs(pitch) < 0.08) pitch = 0;
  }
  return {
    bank, pitch, throttle,
    boost: keys.has('Space'),
    brake: keys.has('KeyB'),
  };
}

function burst(x, y, z, colour, count = 46) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, up = Math.random() - 0.3;
    const sp = 14 + Math.random() * 38;
    particles.push({
      x, y, z,
      vx: Math.cos(a) * sp, vy: up * sp, vz: Math.sin(a) * sp,
      life: 1.4 + Math.random(), colour,
    });
  }
}

function drawParticles(cam, dt) {
  particles = particles.filter(p => (p.life -= dt) > 0);
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt - 6 * dt; p.z += p.vz * dt;
    const s = project(cam, p.x, p.y, p.z);
    if (!s) continue;
    const r = Math.max(1, Math.min(7, 900 / s[2])) * Math.min(1, p.life);
    ctx.beginPath(); ctx.arc(s[0], s[1], r * 2.2, 0, Math.PI * 2);
    ctx.fillStyle = p.colour + '33'; ctx.fill();
    ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, Math.PI * 2);
    ctx.fillStyle = p.colour; ctx.fill();
  }
}

// Deterministic scenes for screenshots: same state every load, real renders.
function stageShot(name) {
  flight = newFlight();
  flight.state = 'flying';
  const put = (x, y, z, heading, pitch, bank, speed, throttle) => {
    Object.assign(flight, { x, y, z, heading, pitch, bank, speed, throttle });
  };
  if (name === 'title') {
    // Banking over Ember Cay toward lantern 1, title card on the left.
    put(-980, 215, -1620, bearingTo(-980, -1620, RINGS[0].x, RINGS[0].z), 0.04, -0.34, 104, 0.72);
    flight.state = 'title';
    flight.score = 0;
  } else if (name === 'ring') {
    // Lining up on lantern 4 above Gull Rock, two already lit.
    put(560, 292, -700, bearingTo(560, -700, RINGS[3].x, RINGS[3].z), 0.02, 0.38, 118, 0.8);
    flight.ring = 3; flight.score = 3450; flight.combo = 2; flight.timeLeft = 168;
    say(flight, 'Lantern 3 threaded dead-centre  +1250');
  } else if (name === 'cockpit') {
    // Cockpit over Saffron Isle, gauges lit, lantern 3 ahead.
    view = 'cockpit';
    put(-120, 295, -1010, bearingTo(-120, -1010, RINGS[2].x, RINGS[2].z), -0.02, -0.18, 112, 0.78);
    flight.ring = 2; flight.score = 2100; flight.combo = 1; flight.timeLeft = 182;
  } else if (name === 'final') {
    // Final approach: all lanterns lit, runway lights ahead below.
    const rw = WORLD.runway;
    const bx = rw.x - Math.sin(rw.heading) * 900, bz = rw.z - Math.cos(rw.heading) * 900;
    put(bx, 150, bz, rw.heading, -0.06, 0.1, 76, 0.34);
    flight.ring = RINGS.length; flight.score = 10850; flight.bestCombo = 5;
    flight.timeLeft = 64;
    say(flight, 'All twelve lanterns lit — bring Sorrel home to Ember Cay');
  }
  flight.prop = 0.7;
  return name === 'title';
}

let last = performance.now();
let titleScene = false;
if (shot) titleScene = stageShot(shot);

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  const f = flight;

  if (!shot && !paused) {
    const events = stepFlight(f, readInput(), dt);
    for (const ev of events) {
      if (ev === 'ring') {
        const ring = RINGS[f.ring - 1];
        burst(ring.x, ring.y, ring.z, '#ffd977');
        audio.ring(f.combo);
      }
      if (ev === 'landed') { burst(f.x, f.y + 8, f.z, '#8ef0d2', 70); audio.landed(); }
      if (ev === 'crashed') { burst(f.x, f.y + 6, f.z, '#ff9d5c', 70); audio.crashed(); }
    }
    // Wingtip sparkle trail at speed.
    if (f.state === 'flying' && f.speed > 120 && Math.random() < 0.6) {
      particles.push({
        x: f.x, y: f.y - 2, z: f.z, vx: 0, vy: -3, vz: 0,
        life: 0.8, colour: '#ffe9a8',
      });
    }
  }
  audio.update(f, f.state === 'flying' && !paused);

  // Camera: chase sits behind and above, offset so Sorrel rides low-centre
  // with the objective in frame; cockpit sits at the pilot's eyes.
  let cam;
  const shakeX = f.shake ? (Math.random() - 0.5) * f.shake * 6 : 0;
  const shakeY = f.shake ? (Math.random() - 0.5) * f.shake * 6 : 0;
  if (view === 'cockpit' && f.state !== 'title') {
    cam = makeCamera(f.x, f.y + 2.2, f.z, f.heading, f.pitch * 0.85, f.bank * 0.92, W, H);
  } else {
    const back = titleScene ? 66 : 54, up = titleScene ? 15 : 10;
    const side = titleScene ? 34 : 13;
    const rx = Math.cos(f.heading), rz = -Math.sin(f.heading);
    const cx = f.x - Math.sin(f.heading) * back - rx * side;
    const cz = f.z - Math.cos(f.heading) * back - rz * side;
    cam = makeCamera(cx + shakeX, f.y + up + shakeY, cz,
      f.heading + (titleScene ? 0.16 : 0.05), f.pitch * 0.55 - 0.07, f.bank * 0.55, W, H);
  }

  drawWorld(ctx, cam, decor, f, shot ? 12.5 : time);
  if (view === 'cockpit' && f.state !== 'title') {
    drawParticles(cam, shot ? 0 : dt);
    drawCockpit(ctx, W, H, f, shot ? 12.5 : time);
  } else {
    drawAircraft(ctx, cam, f);
    drawParticles(cam, shot ? 0 : dt);
  }
  if (f.state === 'title') { drawTitle(ctx, W, H, f); }
  else if (f.state === 'flying') drawHud(ctx, W, H, f, view);
  else { drawHud(ctx, W, H, f, view); drawEnd(ctx, W, H, f); }
  if (paused) drawPause(ctx, W, H);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
