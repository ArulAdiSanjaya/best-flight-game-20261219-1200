// world.js — the Cinder Coast itself: seeded terrain heightfield, the runway,
// the ring course, the delivery beacon, town buildings, trees and clouds.
// Everything is generated from a seed, so ?seed= gives a repeatable coast.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const gauss = (x, z, cx, cz, r) => Math.exp(-(((x - cx) / r) ** 2 + ((z - cz) / r) ** 2));

// The runway: a north–south strip at x=0, z from -700 to 700, deck height 8.
export const RUNWAY = { x: 0, zMin: -700, zMax: 700, halfWidth: 34, deck: 8 };
export const SEA_LEVEL = 2;

// Terrain height in metres. Sea to the west, a green coastal plain around the
// airfield, a high ridge to the east, and two offshore islands.
export function terrainHeight(x, z) {
  const coastLine = -1150 + 520 * Math.sin(z / 1050) + 260 * Math.sin(z / 430 + 1.7);
  const land = smoothstep(coastLine - 500, coastLine + 900, x);
  const hills = 46 + 34 * Math.sin(x / 620 + z / 880) + 26 * Math.cos(z / 540 - x / 910)
    + 18 * Math.sin((x + z) / 310);
  const ridge = 235 * gauss(x, z, 2650, 300, 1150) + 150 * gauss(x, z, 2300, -1900, 900);
  const islandA = 120 * gauss(x, z, -2100, 1500, 620);
  const islandB = 88 * gauss(x, z, -1750, -1650, 520);
  let h = -26 + land * (hills + ridge) + islandA + islandB;
  // Flatten the airfield plain so the strip and town sit level.
  const airfield = gauss(x, z, 260, 0, 1150);
  h = h * (1 - airfield * 0.92) + RUNWAY.deck * airfield * 0.92;
  // Hard-flatten the runway rectangle itself.
  const rx = smoothstep(190, 60, Math.abs(x - RUNWAY.x));
  const rz = smoothstep(1050, 760, Math.abs(z));
  const flat = rx * rz;
  return h * (1 - flat) + RUNWAY.deck * flat;
}

export function isOverRunway(x, z, margin = 0) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth + margin
    && z >= RUNWAY.zMin - margin && z <= RUNWAY.zMax + margin;
}

// Six rings: north over the field, east along the ridge foot, then back south.
export const RINGS = [
  { x: 0, y: 300, z: 1150, r: 82, heading: 0 },
  { x: 620, y: 360, z: 2050, r: 78, heading: 0.6 },
  { x: 1500, y: 330, z: 2450, r: 78, heading: 1.35 },
  { x: 2150, y: 450, z: 1500, r: 84, heading: 2.5 },
  { x: 1650, y: 380, z: 350, r: 78, heading: 3.0 },
  { x: 750, y: 320, z: -350, r: 82, heading: -2.2 },
];

// Cargo drop zone on the west coast fishing village.
export const DROP_ZONE = { x: -780, z: -1250, r: 150 };

// Deterministic scenery: town blocks east of the strip, a lighthouse on the
// point, pine trees on the green slopes, and drifting cloud puffs.
export function buildScenery(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const buildings = [];
  for (let i = 0; i < 64; i++) {
    const x = 240 + rng() * 760;
    const z = -640 + rng() * 1280;
    if (Math.abs(z) < 90 && x < 420) continue; // keep the apron clear
    buildings.push({
      x, z, w: 34 + rng() * 46, d: 34 + rng() * 46,
      h: 22 + rng() * (rng() > 0.85 ? 120 : 52),
      hue: rng(),
    });
  }
  // Fishing village huts around the drop zone.
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2, d = 190 + rng() * 260;
    buildings.push({
      x: DROP_ZONE.x + Math.cos(a) * d, z: DROP_ZONE.z + Math.sin(a) * d,
      w: 26 + rng() * 22, d: 26 + rng() * 22, h: 16 + rng() * 20, hue: rng(),
    });
  }
  const trees = [];
  for (let i = 0; i < 900; i++) {
    const x = -2600 + rng() * 5600, z = -3000 + rng() * 6000;
    const h = terrainHeight(x, z);
    if (h < 14 || h > 210 || isOverRunway(x, z, 160)) continue;
    if (x > 180 && x < 1150 && Math.abs(z) < 760) continue; // not in town
    trees.push({ x, z, h, s: 0.7 + rng() * 0.9 });
  }
  const clouds = [];
  for (let i = 0; i < 42; i++) {
    clouds.push({
      x: -3400 + rng() * 6800, y: 620 + rng() * 380, z: -3400 + rng() * 6800,
      s: 130 + rng() * 220, drift: 2 + rng() * 4,
    });
  }
  return { buildings, trees, clouds, lighthouse: { x: -980, z: 620 } };
}
