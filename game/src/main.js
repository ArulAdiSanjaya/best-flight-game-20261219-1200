// main.js — Cinder Coast Courier. Wires the coast (world.js), the flight
// model and missions (flight.js), the pseudo-3D renderer (render.js), the
// lit HUD and screens (hud.js), input (input.js) and synth audio (audio.js)
// into one sortie: ring course → cargo drop → runway landing.

import { buildScenery } from './world.js';
import { newSortie, stepFlight, dropCargo, objectiveOf } from './flight.js';
import { createRenderer } from './render.js';
import { drawHud, drawTitle, drawHelp, drawPause, drawEndScreen, headingDegrees } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShotPose } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261219;
const shot = params.get('shot');

const scenery = buildScenery(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
let state = newSortie();
const frozen = applyShotPose(state, shot);

function startSortie() {
  state = newSortie();
  state.mode = 'play';
  state.message = 'Dawn patrol airborne — ring 1 is lit ahead. W/S throttle, mouse steers.';
  state.messageT = 5;
  audio.ensure();
  audio.cue('click');
  announce();
}

function announce() {
  const o = objectiveOf(state);
  status.textContent = state.mode === 'play'
    ? `${o.label}. Altitude ${Math.round(state.y * 3.28)} feet, speed ${Math.round(state.speed * 1.94)} knots, heading ${headingDegrees(state)} degrees, fuel ${Math.round(state.fuel)} percent.`
    : `Cinder Coast Courier, ${state.mode}.`;
}

function onAction(code) {
  if (frozen) return;
  audio.ensure();
  if (code === 'KeyM') { audio.toggleMute(); return; }
  if (state.mode === 'title') {
    if (code === 'Enter' || code === 'Space' || code === 'PointerDown') startSortie();
    else if (code === 'KeyH') { state.helpReturn = 'title'; state.mode = 'help'; }
    return;
  }
  if (state.mode === 'help') {
    if (code === 'KeyH' || code === 'Escape' || code === 'Enter') state.mode = state.helpReturn;
    return;
  }
  if (state.mode === 'pause') {
    if (code === 'KeyP' || code === 'Escape' || code === 'Enter') state.mode = 'play';
    else if (code === 'KeyH') { state.helpReturn = 'pause'; state.mode = 'help'; }
    else if (code === 'KeyR') startSortie();
    return;
  }
  if (state.mode === 'win' || state.mode === 'lose') {
    if (code === 'KeyR' || code === 'Enter' || code === 'PointerDown') startSortie();
    return;
  }
  // Playing.
  if (code === 'KeyP' || code === 'Escape') state.mode = 'pause';
  else if (code === 'KeyH') { state.helpReturn = 'play'; state.mode = 'help'; }
  else if (code === 'KeyR') startSortie();
  else if (code === 'Space') dropCargo(state);
  else if (code === 'KeyG') {
    state.gearDown = !state.gearDown;
    state.message = state.gearDown ? 'Gear down — three greens.' : 'Gear up — cleaner, faster, thirstier no longer.';
    state.messageT = 2.4;
    audio.cue('click');
  } else if (code === 'KeyC') {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    audio.cue('click');
  }
}

const input = createInput(canvas, onAction);

let last = performance.now();
let clock = frozen ? 3.2 : 0;
let announceTimer = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) clock += dt;

  if (!frozen && state.mode === 'play') {
    stepFlight(state, input.read(), dt);
    for (const event of state.events.splice(0)) {
      audio.cue(event);
      if (event === 'ring' || event === 'delivered') renderer.spawnParticles(state, 'ring');
      if (event === 'crash') renderer.spawnParticles(state, 'crash');
    }
    announceTimer -= dt;
    if (announceTimer <= 0) { announceTimer = 2.5; announce(); }
  }
  audio.update(state, frozen ? 0 : dt);

  const { W, H } = renderer.draw(state, scenery, frozen ? 0 : dt, clock);
  const ctx = canvas.getContext('2d');
  drawHud(ctx, state, W, H);
  if (state.mode === 'title') drawTitle(ctx, state, W, H, clock);
  else if (state.mode === 'help') drawHelp(ctx, W, H);
  else if (state.mode === 'pause') drawPause(ctx, W, H);
  else if (state.mode === 'win') drawEndScreen(ctx, state, W, H, true);
  else if (state.mode === 'lose') drawEndScreen(ctx, state, W, H, false);
}

// Test hook: lets the headless play-test read state without reaching inside.
window.__courier = { get state() { return state; }, startSortie };

announce();
requestAnimationFrame(frame);
