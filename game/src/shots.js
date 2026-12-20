// shots.js — deterministic ?shot= poses for the entry screenshots. Each pose
// parks the sortie in a real game state (same renderer, same HUD); physics
// is frozen so the frame is repeatable.

export function applyShotPose(s, shot) {
  if (!shot) return false;
  s.propAngle = 0.7;
  if (shot === 'title') {
    // Title over the coast, aircraft climbing away from the strip.
    Object.assign(s, {
      mode: 'title', x: -260, y: 330, z: -420, heading: 0.34, pitch: 0.1,
      roll: -0.32, speed: 104, throttle: 0.78, gearDown: false, fuel: 96, hull: 100,
    });
  } else if (shot === 'cover') {
    // Best gameplay: banked chase view, ring 1 dead ahead, runway and town
    // below, sea to the left, ridge to the right, full HUD lit.
    Object.assign(s, {
      mode: 'play', stage: 'rings', ringIndex: 0, ringsHit: 0,
      x: -30, y: 292, z: 470, heading: 0.04, pitch: -0.03, roll: -0.28,
      speed: 108, throttle: 0.74, vy: 3.2, gearDown: false,
      fuel: 88, hull: 100, score: 0, time: 24,
      message: 'Ring 1 ahead — fly through the hoop!', messageT: 9,
    });
  } else if (shot === 'delivery') {
    // Mission 2: crate under its parachute over the fishing-village beacon.
    Object.assign(s, {
      mode: 'play', stage: 'delivery', ringIndex: 6, ringsHit: 6,
      x: -330, y: 265, z: -680, heading: -2.28, pitch: -0.05, roll: 0.26,
      speed: 88, throttle: 0.46, vy: -2.4, gearDown: false,
      fuel: 61, hull: 91, score: 4280, time: 187,
      cargo: 'falling', cargoX: -575, cargoY: 140, cargoZ: -1010, cargoVy: -18,
      message: 'Cargo away…', messageT: 9,
    });
  } else if (shot === 'landing') {
    // Mission 3: short final, gear down, strip and town ahead, sink gentle.
    Object.assign(s, {
      mode: 'play', stage: 'landing', ringIndex: 6, ringsHit: 6,
      x: 118, y: 74, z: -960, heading: -0.13, pitch: -0.05, roll: 0.06,
      speed: 71, throttle: 0.3, vy: -3.1, gearDown: true,
      fuel: 38, hull: 91, score: 6120, time: 264, cargo: 'delivered', dropScore: 1040,
      message: 'Short final — flare over the numbers.', messageT: 9,
    });
  } else if (shot === 'win') {
    Object.assign(s, {
      mode: 'win', stage: 'done', ringIndex: 6, ringsHit: 6,
      x: 0, y: 12, z: 120, heading: 0, pitch: 0, roll: 0, speed: 18,
      throttle: 0.1, gearDown: true, onGround: true,
      fuel: 34, hull: 91, score: 8412, time: 281, cargo: 'delivered',
      dropScore: 1040, landingQuality: 'greased',
      scoreBreakdown: { landingBonus: 1200, fuelBonus: 204, hullBonus: 364, timeBonus: 338 },
    });
  } else {
    return false;
  }
  return true;
}
