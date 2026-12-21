// Lantern Reef world data: a volcanic archipelago at sundown, twelve lantern
// rings strung between its islands, and the home runway on Ember Cay.
// Everything is analytic (no assets): terrain height is a sum of island
// domes, one volcano cone and a little ridged noise.

export const WORLD = {
  seaLevel: 0,
  bound: 3400,          // soft edge of the play area, metres from origin
  start: { x: -1150, y: 150, z: -1750, heading: 0.62 },
  runway: { x: -1250, z: -1980, heading: 0.62, length: 560, width: 46, top: 14 },
};

// Island domes: centre, radius, peak height. The last one is the volcano.
export const ISLANDS = [
  { x: -1250, z: -1980, r: 620, h: 34, name: 'Ember Cay' },
  { x: -420,  z: -1250, r: 560, h: 120, name: 'Tern Holm' },
  { x: 520,   z: -820,  r: 700, h: 165, name: 'Saffron Isle' },
  { x: 1180,  z: -180,  r: 540, h: 105, name: 'Gull Rock' },
  { x: 760,   z: 620,   r: 820, h: 210, name: 'Marigold Head' },
  { x: -80,   z: 1080,  r: 640, h: 150, name: 'Plum Atoll' },
  { x: -980,  z: 760,   r: 580, h: 130, name: 'Vesper Cay' },
  { x: -1560, z: -240,  r: 660, h: 175, name: 'Cinder Shoulder' },
  { x: 1750,  z: 1050,  r: 760, h: 190, name: 'Far Lantern' },
  { x: 300,   z: -2050, r: 600, h: 95,  name: 'Low Shoal' },
];
export const VOLCANO = { x: 760, z: 620, r: 430, h: 330, crater: 120 };

// The twelve lantern rings, in flying order. Each faces the previous one so
// the route reads as a slalom over water, beaches and the volcano shoulder.
export const RINGS = [
  { x: -760,  y: 175, z: -1420, r: 62 },
  { x: -260,  y: 235, z: -1080, r: 58 },
  { x: 300,   y: 300, z: -760,  r: 58 },
  { x: 880,   y: 265, z: -430,  r: 55 },
  { x: 1120,  y: 330, z: 180,   r: 55 },
  { x: 830,   y: 430, z: 700,   r: 52 },
  { x: 260,   y: 360, z: 980,   r: 52 },
  { x: -420,  y: 285, z: 1120,  r: 55 },
  { x: -1020, y: 320, z: 700,   r: 55 },
  { x: -1480, y: 380, z: 60,    r: 58 },
  { x: -1420, y: 300, z: -720,  r: 58 },
  { x: -1280, y: 210, z: -1380, r: 62 },
];

// Small deterministic hash so trees, houses and sparkle never move between runs.
export function hash2(a, b) {
  let n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function ridge(x, z) {
  return Math.sin(x * 0.011 + Math.sin(z * 0.007) * 2.1) *
         Math.cos(z * 0.009 + Math.sin(x * 0.005) * 1.7);
}

// Terrain height in metres at (x,z); negative under the sea.
export function groundHeight(x, z) {
  let h = -26;
  for (const isle of ISLANDS) {
    const dx = x - isle.x, dz = z - isle.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isle.r;
    if (d < 1.6) {
      const dome = Math.max(0, 1 - d * d);
      h = Math.max(h, -18 + isle.h * dome * dome * (1 + 0.16 * ridge(x, z)));
    }
  }
  // Volcano: a steep cone with a scooped crater on Marigold Head.
  const vx = x - VOLCANO.x, vz = z - VOLCANO.z;
  const vd = Math.sqrt(vx * vx + vz * vz);
  if (vd < VOLCANO.r * 1.5) {
    let cone = VOLCANO.h * Math.max(0, 1 - vd / VOLCANO.r);
    if (vd < VOLCANO.crater) cone -= (1 - vd / VOLCANO.crater) * 95;
    h = Math.max(h, cone * (1 + 0.07 * ridge(x * 2, z * 2)));
  }
  // Flatten Ember Cay's top into the airfield plateau.
  const rw = WORLD.runway;
  const rd = Math.hypot(x - rw.x, z - rw.z);
  if (rd < 460) {
    const t = Math.min(1, Math.max(0, (460 - rd) / 240));
    h = h * (1 - t) + rw.top * t;
  }
  return h;
}

// Heading (radians, 0 = north/+z, clockwise) from one point to another.
export function bearingTo(x0, z0, x1, z1) {
  return Math.atan2(x1 - x0, z1 - z0);
}

// Ring facing: each ring looks back along the route so you fly through it.
export function ringFacing(i) {
  const prev = i === 0 ? WORLD.start : RINGS[i - 1];
  return bearingTo(prev.x, prev.z, RINGS[i].x, RINGS[i].z);
}

// Decorations placed once: palms on beaches, pines higher up, harbour houses
// and lit windows near the runway, plus two lighthouse towers.
export function buildDecor() {
  const trees = [], houses = [];
  for (let i = 0; i < 2600 && trees.length < 720; i++) {
    const x = (hash2(i, 1) - 0.5) * 5600;
    const z = (hash2(i, 2) - 0.5) * 5600;
    const h = groundHeight(x, z);
    if (h > 6 && h < 210 && hash2(i, 3) > 0.25) {
      trees.push({ x, z, h, s: 0.8 + hash2(i, 4) * 0.9, palm: h < 42 });
    }
  }
  for (let i = 0; i < 46; i++) {
    const a = hash2(i, 7) * Math.PI * 2, d = 120 + hash2(i, 8) * 330;
    const x = WORLD.runway.x + Math.sin(a) * d, z = WORLD.runway.z + Math.cos(a) * d;
    const h = groundHeight(x, z);
    if (h > 8) houses.push({ x, z, h, s: 0.8 + hash2(i, 9) * 0.7, hue: hash2(i, 10) });
  }
  const lighthouses = [
    { x: -1680, z: -1620 }, { x: 1420, z: -560 }, { x: -300, z: 1560 },
  ].map(p => ({ ...p, h: Math.max(4, groundHeight(p.x, p.z)) }));
  const clouds = [];
  for (let i = 0; i < 90; i++) {
    clouds.push({
      x: (hash2(i, 21) - 0.5) * 9000, z: (hash2(i, 22) - 0.5) * 9000,
      y: 620 + hash2(i, 23) * 420, s: 160 + hash2(i, 24) * 340,
    });
  }
  return { trees, houses, lighthouses, clouds };
}
