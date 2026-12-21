// Sorrel's flight model: a forgiving arcade seaplane. Bank to turn, pitch to
// climb or dive, throttle sets the energy, boost and brake bend the rules a
// little. Stall, ground effect and a gentle landing check keep it honest.

import { WORLD, RINGS, groundHeight, bearingTo, ringFacing } from './world.js';

export const LIMITS = {
  minSpeed: 34,        // m/s, below this the wing lets go
  cruise: 88,
  maxSpeed: 168,
  boostSpeed: 205,
  ceiling: 1150,
  runSeconds: 210,
};

export function newFlight() {
  return {
    x: WORLD.start.x, y: WORLD.start.y, z: WORLD.start.z,
    heading: WORLD.start.heading, pitch: 0.02, bank: 0,
    speed: 92, throttle: 0.62, vertical: 0,
    ring: 0, score: 0, combo: 0, timeLeft: LIMITS.runSeconds,
    state: 'title',        // title | flying | landed | crashed | timeout
    message: '', messageT: 0, shake: 0, prop: 0, elapsed: 0,
    bestCombo: 0, nearMiss: 0,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));

// input: {pitch, bank, throttle, boost, brake} each -1..1 / boolean.
// Returns events that happened this step: 'ring', 'landed', 'crashed', ...
export function stepFlight(f, input, dt) {
  const events = [];
  if (f.state !== 'flying') return events;
  f.elapsed += dt;
  f.timeLeft -= dt;
  if (f.timeLeft <= 0) { f.state = 'timeout'; events.push('timeout'); return events; }

  // Controls ease toward the pilot's ask so the plane feels weighted.
  const bankTarget = clamp(input.bank, -1, 1) * 1.05;
  f.bank += (bankTarget - f.bank) * Math.min(1, dt * 3.4);
  const pitchTarget = clamp(input.pitch, -1, 1) * 0.52;
  f.pitch += (pitchTarget - f.pitch) * Math.min(1, dt * 2.6);
  f.throttle = clamp(f.throttle + input.throttle * dt * 0.55, 0, 1);

  // Coordinated turn: bank is what actually swings the nose.
  f.heading += Math.tan(f.bank) * (42 / Math.max(40, f.speed)) * dt * 2.2;

  // Energy: throttle pushes, climbing spends, diving refunds, drag caps it.
  const target = LIMITS.minSpeed + f.throttle * (LIMITS.maxSpeed - LIMITS.minSpeed);
  f.speed += (target - f.speed) * dt * 0.35;
  f.speed -= Math.sin(f.pitch) * 26 * dt;
  if (input.boost) f.speed += 55 * dt;
  if (input.brake) f.speed -= 70 * dt;
  f.speed = clamp(f.speed, 12, LIMITS.boostSpeed);

  const stalled = f.speed < LIMITS.minSpeed + 6;
  const liftPitch = stalled ? Math.min(f.pitch, -0.22) : f.pitch;
  if (stalled) f.shake = Math.max(f.shake, 0.35);

  const fx = Math.sin(f.heading), fz = Math.cos(f.heading);
  f.x += fx * Math.cos(liftPitch) * f.speed * dt;
  f.z += fz * Math.cos(liftPitch) * f.speed * dt;
  f.vertical = Math.sin(liftPitch) * f.speed - (stalled ? 14 : 0);
  f.y += f.vertical * dt;
  f.prop += dt * (18 + f.throttle * 55);
  f.shake = Math.max(0, f.shake - dt * 1.6);
  f.messageT = Math.max(0, f.messageT - dt);

  if (f.y > LIMITS.ceiling) { f.y = LIMITS.ceiling; f.pitch = Math.min(f.pitch, 0); }
  // Soft world edge: a friendly headwind turns you back toward the reef.
  const distOrigin = Math.hypot(f.x, f.z);
  if (distOrigin > WORLD.bound) {
    const home = bearingTo(f.x, f.z, 0, 0);
    f.heading += wrapPi(home - f.heading) * dt * 0.7;
    say(f, 'Headwind off the open sea — turning back to the reef');
  }

  // Lantern rings: pass near the centre while roughly facing along the route.
  if (f.ring < RINGS.length) {
    const ring = RINGS[f.ring];
    const d = Math.hypot(f.x - ring.x, f.y - ring.y, f.z - ring.z);
    if (d < ring.r * 0.92) {
      const facing = Math.abs(wrapPi(f.heading - ringFacing(f.ring)));
      const centred = 1 - d / (ring.r * 0.92);
      f.combo = centred > 0.55 ? f.combo + 1 : 0;
      f.bestCombo = Math.max(f.bestCombo, f.combo);
      const gained = 400 + Math.round(centred * 600) + f.combo * 150 +
        (facing < 0.35 ? 150 : 0);
      f.score += gained;
      f.timeLeft += 7;
      say(f, centred > 0.55
        ? `Lantern ${f.ring + 1} threaded dead-centre  +${gained}`
        : `Lantern ${f.ring + 1} lit  +${gained}`);
      f.ring += 1;
      events.push('ring');
      if (f.ring >= RINGS.length) say(f, 'All twelve lanterns lit — bring Sorrel home to Ember Cay');
    }
  }

  // Ground contact: the runway forgives, the sea and hillsides do not.
  const ground = groundHeight(f.x, f.z);
  const clearance = f.y - Math.max(ground, 0);
  if (clearance < 7) {
    const rw = WORLD.runway;
    const along = (f.x - rw.x) * Math.sin(rw.heading) + (f.z - rw.z) * Math.cos(rw.heading);
    const across = (f.x - rw.x) * Math.cos(rw.heading) - (f.z - rw.z) * Math.sin(rw.heading);
    const onRunway = Math.abs(along) < rw.length / 2 && Math.abs(across) < rw.width + 16;
    const gentle = f.vertical > -16 && f.speed < 115 && Math.abs(f.bank) < 0.45;
    if (onRunway && gentle && f.ring >= RINGS.length) {
      f.state = 'landed';
      f.score += 1500 + Math.round(f.timeLeft) * 12 + f.bestCombo * 200;
      events.push('landed');
    } else if (gentle) {
      // Sorrel is a seaplane: a gentle touch on water or grass is a
      // touch-and-go, not a wreck. Only a hard arrival crashes her.
      f.y = Math.max(ground, 0) + 7; f.vertical = 0;
      say(f, onRunway
        ? 'Touch-and-go! The lanterns still wait out there'
        : 'Skimming the surface — climb away, Sorrel');
      f.pitch = Math.max(f.pitch, 0.14);
      f.speed = Math.max(f.speed, 58);
    } else {
      f.state = 'crashed';
      f.shake = 1;
      events.push('crashed');
    }
  }
  return events;
}

export function say(f, text) { f.message = text; f.messageT = 3.4; }

// Where the pilot should point next, and how far it is.
export function objective(f) {
  if (f.ring < RINGS.length) {
    const ring = RINGS[f.ring];
    return {
      label: `Lantern ${f.ring + 1} of ${RINGS.length}`,
      x: ring.x, y: ring.y, z: ring.z,
      dist: Math.hypot(f.x - ring.x, f.y - ring.y, f.z - ring.z),
      bearing: bearingTo(f.x, f.z, ring.x, ring.z),
    };
  }
  const rw = WORLD.runway;
  return {
    label: 'Land on Ember Cay runway',
    x: rw.x, y: rw.top + 30, z: rw.z,
    dist: Math.hypot(f.x - rw.x, f.z - rw.z),
    bearing: bearingTo(f.x, f.z, rw.x, rw.z),
  };
}

export function gradeFor(f) {
  if (f.state !== 'landed') return '—';
  if (f.score >= 12500) return 'S · Keeper of the Reef';
  if (f.score >= 10500) return 'A · Lantern Ace';
  if (f.score >= 8500) return 'B · Sundown Courier';
  return 'C · Reef Runner';
}
