// flight.js — aircraft state, arcade-but-honest flight model, and the
// three-mission sortie: ring course → cargo delivery → runway landing.
// Throttle, fuel, stall, gear and hull turn the sortie into decisions.

import { RINGS, DROP_ZONE, RUNWAY, terrainHeight, isOverRunway } from './world.js';

export const STALL_SPEED = 52;      // m/s shown as knots-ish on the HUD
export const MAX_SPEED = 168;

export function newSortie() {
  return {
    mode: 'title',            // title | play | help | pause | win | lose
    helpReturn: 'title',
    // Aircraft state. x east, y up, z north; heading 0 = north, radians.
    x: 0, y: 300, z: -1550, heading: 0, pitch: 0.02, roll: 0,
    speed: 96, throttle: 0.62, vy: 0, onGround: false, gearDown: true,
    fuel: 100, hull: 100, stalled: false, engineOut: false,
    // Mission state.
    stage: 'rings',           // rings | delivery | landing | done
    ringIndex: 0, ringsHit: 0, cargo: 'aboard', // aboard | falling | delivered | lost
    cargoX: 0, cargoY: 0, cargoZ: 0, cargoVy: 0, dropScore: 0,
    score: 0, time: 0, message: '', messageT: 0, warn: '',
    landingQuality: '', prevRingSide: null, shake: 0, propAngle: 0,
    camera: 'chase',          // chase | cockpit
    events: [],               // sound cues drained by main.js
  };
}

export function objectiveOf(s) {
  if (s.stage === 'rings') {
    const r = RINGS[s.ringIndex];
    return { x: r.x, y: r.y, z: r.z, label: `Ring ${s.ringIndex + 1} of ${RINGS.length}` };
  }
  if (s.stage === 'delivery') {
    return { x: DROP_ZONE.x, y: terrainHeight(DROP_ZONE.x, DROP_ZONE.z) + 30, z: DROP_ZONE.z, label: 'Drop zone — press SPACE over the beacon' };
  }
  return { x: RUNWAY.x, y: RUNWAY.deck, z: 0, label: 'Land on the runway — gear down (G), gentle sink' };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function say(s, text) { s.message = text; s.messageT = 3.6; }

// One physics step. `input` = {rollAxis, pitchAxis, throttleDelta, brake, boost}
// with axes in [-1, 1] already merged from keyboard and mouse by input.js.
export function stepFlight(s, input, dt) {
  if (s.mode !== 'play') return;
  s.time += dt;
  s.messageT = Math.max(0, s.messageT - dt);
  s.shake = Math.max(0, s.shake - dt * 2.2);
  s.propAngle += dt * (6 + s.throttle * 46) * (s.engineOut ? 0.15 : 1);

  // Throttle and fuel: full power climbs and hurries, but drinks.
  s.throttle = clamp(s.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const burn = (0.32 + s.throttle * s.throttle * 1.55 + (input.boost ? 1.1 : 0)) * dt;
  if (!s.onGround) s.fuel = Math.max(0, s.fuel - burn);
  s.engineOut = s.fuel <= 0;
  if (s.engineOut) s.throttle = 0;

  // Attitude: roll banks the turn, pitch trades speed for height.
  const authority = clamp(s.speed / 90, 0.35, 1.25);
  const targetRoll = input.rollAxis * 1.05;
  s.roll += (targetRoll - s.roll) * Math.min(1, dt * 3.4);
  const targetPitch = input.pitchAxis * 0.52;
  s.pitch += (targetPitch - s.pitch) * Math.min(1, dt * 2.6);
  if (!s.onGround) s.heading = wrapAngle(s.heading + Math.sin(s.roll) * 0.62 * authority * dt * (96 / Math.max(48, s.speed)) * 1.55);

  // Energy: thrust vs drag vs gravity along the flight path.
  const thrust = s.engineOut ? 0 : s.throttle * 26 + (input.boost ? 14 : 0);
  const drag = 0.0016 * s.speed * s.speed + Math.abs(s.roll) * 3.2 + (s.gearDown ? 1.6 : 0) + (input.brake ? 16 : 0);
  s.speed = clamp(s.speed + (thrust - drag - Math.sin(s.pitch) * 21) * dt, 0, MAX_SPEED);

  // Stall: too slow with the nose up and the wing lets go.
  s.stalled = !s.onGround && s.speed < STALL_SPEED;
  if (s.stalled) {
    s.pitch = Math.max(-0.55, s.pitch - dt * 0.9);
    if (Math.random() < dt * 2) s.events.push('stall');
  }

  const groundY = Math.max(terrainHeight(s.x, s.z), isOverRunway(s.x, s.z) ? RUNWAY.deck : -Infinity);
  if (s.onGround) {
    // Rolling: steer with roll keys, lift off when fast and pitched up.
    s.heading = wrapAngle(s.heading + input.rollAxis * dt * 0.5 * clamp(s.speed / 40, 0, 1));
    s.roll *= 0.8; s.pitch = Math.max(0, s.pitch);
    s.y = groundY + 4; s.vy = 0;
    if (s.speed > 62 && input.pitchAxis > 0.25) {
      s.onGround = false; say(s, 'Airborne again. Mind the fuel gauge.');
      s.events.push('liftoff');
    }
    // Slow roll on the strip refuels and patches the hull a little.
    if (isOverRunway(s.x, s.z) && s.speed < 14) {
      if (s.fuel < 100) { s.fuel = Math.min(100, s.fuel + dt * 7); s.warn = 'Refuelling on the strip…'; }
      s.hull = Math.min(100, s.hull + dt * 1.2);
    }
  } else {
    const liftSink = s.stalled ? -17 : Math.sin(s.pitch) * s.speed * 0.92 - Math.max(0, (58 - s.speed)) * 0.16;
    s.vy = liftSink;
    s.y += s.vy * dt;
  }
  s.x += Math.sin(s.heading) * Math.cos(s.pitch) * s.speed * dt;
  s.z += Math.cos(s.heading) * Math.cos(s.pitch) * s.speed * dt;
  // Soft world edge: a gentle headwind wall turns you back to the coast.
  const edge = 3900;
  if (Math.abs(s.x) > edge || Math.abs(s.z) > edge) {
    s.x = clamp(s.x, -edge, edge); s.z = clamp(s.z, -edge, edge);
    s.warn = 'Edge of the chart — turn back to the coast.';
  } else if (!s.onGround || s.fuel >= 100) s.warn = '';

  if (!s.onGround && s.y <= groundY + 4) touchDown(s, groundY);
  updateMissions(s, dt);
  updateCargo(s, dt);
}

function touchDown(s, groundY) {
  const sink = -s.vy;
  const onStrip = isOverRunway(s.x, s.z, 6);
  const aligned = Math.abs(wrapAngle(s.heading)) < 0.35 || Math.abs(Math.abs(wrapAngle(s.heading)) - Math.PI) < 0.35;
  s.y = groundY + 4;
  if (sink > 15 || (!s.gearDown && sink > 7) || (Math.abs(s.roll) > 0.75 && sink > 6)) {
    return crash(s, sink > 15 ? `You arrived at ${Math.round(sink)} m/s sink. The coast keeps the wreck.`
      : 'Gear up and hard: the belly tore open on touchdown.');
  }
  if (!s.gearDown) {
    s.hull -= 34; s.shake = 1; s.events.push('scrape');
    say(s, 'Belly landing! Hull torn — G lowers the gear.');
    if (s.hull <= 0) return crash(s, 'The airframe gave up after the belly landing.');
  } else if (!onStrip) {
    const rough = sink > 7 ? 22 : 9;
    s.hull -= rough; s.shake = 0.8; s.events.push('thump');
    say(s, groundY < 4 ? 'Ditched in the shallows — throttle up and climb out, gently.'
      : 'Rough field landing. Hull dented; roll and lift off again.');
    if (s.hull <= 0) return crash(s, 'One rough landing too many for the old airframe.');
  } else {
    s.events.push('touchdown');
    const quality = sink < 2.5 && aligned ? 'greased' : sink < 5.5 ? 'firm' : 'heavy';
    s.landingQuality = quality;
    if (s.stage === 'landing') return finishSortie(s, quality);
    say(s, `Touchdown (${quality}). ${s.speed > 30 ? 'Roll out, or climb away.' : 'Refuel, then take off: full throttle, pitch up.'}`);
  }
  s.onGround = true;
  s.speed = Math.min(s.speed, onStrip ? s.speed : 34);
  s.pitch = 0;
}

function crash(s, reason) {
  s.mode = 'lose'; s.shake = 1.6; s.events.push('crash');
  s.loseReason = reason;
}

function finishSortie(s, quality) {
  s.stage = 'done'; s.mode = 'win'; s.onGround = true;
  const landingBonus = quality === 'greased' ? 1200 : quality === 'firm' ? 800 : 450;
  const fuelBonus = Math.round(s.fuel) * 6;
  const hullBonus = Math.round(s.hull) * 4;
  const timeBonus = Math.max(0, 900 - Math.round(s.time) * 2);
  s.score += landingBonus + fuelBonus + hullBonus + timeBonus;
  s.scoreBreakdown = { landingBonus, fuelBonus, hullBonus, timeBonus };
  s.events.push('win');
}

function updateMissions(s, dt) {
  if (s.stage !== 'rings' || s.onGround) return;
  const r = RINGS[s.ringIndex];
  // Signed distance to the ring plane, along its facing.
  const nx = Math.sin(r.heading), nz = Math.cos(r.heading);
  const side = (s.x - r.x) * nx + (s.z - r.z) * nz;
  const radial = Math.hypot(s.x - r.x - side * nx, s.y - r.y, s.z - r.z - side * nz);
  const crossed = s.prevRingSide !== null && Math.sign(side) !== Math.sign(s.prevRingSide) && Math.abs(side) < 90;
  const threaded = (crossed && radial < r.r) || Math.hypot(s.x - r.x, s.y - r.y, s.z - r.z) < 42;
  if (threaded) {
    const centreBonus = Math.round(300 * Math.max(0, 1 - radial / r.r));
    s.score += 500 + centreBonus;
    s.ringsHit += 1; s.ringIndex += 1; s.prevRingSide = null;
    s.events.push('ring');
    if (s.ringIndex >= RINGS.length) {
      s.stage = 'delivery';
      say(s, 'Ring course clear! Cargo to the fishing village beacon, west coast.');
    } else say(s, `Ring ${s.ringsHit} threaded (+${500 + centreBonus}). Next gate lit.`);
  } else {
    if (crossed && radial >= r.r && radial < r.r * 2.4) say(s, 'Outside the hoop — circle back and thread it.');
    s.prevRingSide = side;
  }
}

export function dropCargo(s) {
  if (s.stage !== 'delivery' || s.cargo !== 'aboard' || s.onGround) return;
  s.cargo = 'falling';
  s.cargoX = s.x; s.cargoY = s.y - 6; s.cargoZ = s.z; s.cargoVy = s.vy;
  s.events.push('drop');
  say(s, 'Cargo away…');
}

function updateCargo(s, dt) {
  if (s.cargo !== 'falling') return;
  s.cargoVy -= 26 * dt;
  s.cargoY += s.cargoVy * dt;
  s.cargoX += Math.sin(s.heading) * s.speed * 0.35 * dt;
  s.cargoZ += Math.cos(s.heading) * s.speed * 0.35 * dt;
  const ground = Math.max(terrainHeight(s.cargoX, s.cargoZ), 2);
  if (s.cargoY > ground + 2) return;
  const dist = Math.hypot(s.cargoX - DROP_ZONE.x, s.cargoZ - DROP_ZONE.z);
  if (dist <= DROP_ZONE.r) {
    s.cargo = 'delivered';
    s.dropScore = 600 + Math.round(600 * (1 - dist / DROP_ZONE.r));
    s.score += s.dropScore;
    s.stage = 'landing';
    s.events.push('delivered');
    say(s, `Cargo delivered ${Math.round(dist)} m from the beacon (+${s.dropScore}). Now bring her home: land on the strip.`);
  } else {
    // One spare crate: a miss costs score and a return trip over the beacon.
    s.cargo = 'aboard'; s.score = Math.max(0, s.score - 200);
    s.events.push('miss');
    say(s, `Splash — ${Math.round(dist)} m out. Spare crate loaded (−200): lead the beacon, drop earlier.`);
  }
}
