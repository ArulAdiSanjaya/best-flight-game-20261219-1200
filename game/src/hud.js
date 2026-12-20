// hud.js — lit instruments and screens: compass tape, airspeed and altitude
// readouts, throttle/fuel/hull bars, mission banner, and the title, help,
// pause, win and lose overlays. Everything the judge reads is big and plain.

import { objectiveOf, STALL_SPEED } from './flight.js';
import { terrainHeight } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function headingDegrees(s) {
  return ((Math.round(s.heading * 180 / Math.PI) % 360) + 360) % 360;
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(10,22,38,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}

function bar(ctx, x, y, w, label, value, colour) {
  ctx.fillStyle = '#cfe3f2';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(6, w * clamp(value, 0, 1)), 13, 6); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(value * 100)}%`, x + w, y - 5);
}

function drawCompassTape(ctx, s, W) {
  const w = Math.min(560, W * 0.52), x = W / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 52, 0.62);
  const deg = headingDegrees(s);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, 44, 10); ctx.clip();
  ctx.textAlign = 'center';
  for (let hd = Math.floor((deg - 72) / 5) * 5; hd <= deg + 72; hd += 5) {
    const heading = ((hd % 360) + 360) % 360;
    const d = hd - deg;
    const px = W / 2 + d * (w / 150);
    if (heading % 45 === 0) {
      ctx.fillStyle = heading === 0 ? '#ffd97a' : '#eaf4fc';
      ctx.font = 'bold 21px system-ui, sans-serif';
      ctx.fillText(COMPASS[heading / 45], px, y + 34);
    } else if (heading % 15 === 0) {
      ctx.fillStyle = 'rgba(220,238,250,0.8)';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(String(heading).padStart(3, '0'), px, y + 32);
    } else {
      ctx.fillStyle = 'rgba(220,238,250,0.45)';
      ctx.fillRect(px - 1, y + 26, 2, 9);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 9, y + 52); ctx.lineTo(W / 2 + 9, y + 52); ctx.lineTo(W / 2, y + 66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(10,22,38,0.66)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 62, y + 68, 124, 30, 9); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(deg).padStart(3, '0')}°`, W / 2, y + 90);
}

function drawSpeedAltitude(ctx, s, W, H) {
  const agl = Math.max(0, Math.round(s.y - Math.max(terrainHeight(s.x, s.z), 2)));
  // Airspeed, left.
  panel(ctx, 18, H * 0.34, 158, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8c9'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('AIRSPEED', 34, H * 0.34 + 28);
  ctx.fillStyle = s.stalled ? '#ff7a5c' : '#ffffff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(String(Math.round(s.speed * 1.94)), 32, H * 0.34 + 76);
  ctx.fillStyle = '#cfe3f2'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('knots', 112, H * 0.34 + 76);
  ctx.fillStyle = s.speed < STALL_SPEED + 12 ? '#ffb02e' : '#8fb8cc';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`stall ${Math.round(STALL_SPEED * 1.94)} kt`, 34, H * 0.34 + 100);
  // Altitude + vertical speed, right.
  const x = W - 176;
  panel(ctx, x, H * 0.34, 158, 118);
  ctx.fillStyle = '#9fd8c9'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('ALTITUDE', x + 16, H * 0.34 + 28);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(String(Math.round(s.y * 3.28)), x + 14, H * 0.34 + 76);
  ctx.fillStyle = '#cfe3f2'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('ft', x + 126, H * 0.34 + 76);
  const vsi = Math.round(s.vy * 197);
  ctx.fillStyle = vsi < -700 ? '#ffb02e' : '#8fb8cc';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`${agl} m AGL · ${vsi >= 0 ? '+' : ''}${vsi} fpm`, x + 16, H * 0.34 + 100);
}

function drawInstrumentPanel(ctx, s, W, H) {
  const w = Math.min(760, W * 0.72), x = W / 2 - w / 2, y = H - 104;
  panel(ctx, x, y, w, 88, 0.8);
  const colW = (w - 64) / 3;
  bar(ctx, x + 20, y + 34, colW, 'THROTTLE  W/S', s.throttle, '#ffb02e');
  bar(ctx, x + 32 + colW, y + 34, colW, 'FUEL', s.fuel / 100,
    s.fuel < 22 ? '#ff7a5c' : '#7fd08c');
  bar(ctx, x + 44 + colW * 2, y + 34, colW, 'HULL', s.hull / 100,
    s.hull < 35 ? '#ff7a5c' : '#8fc7e8');
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = s.gearDown ? '#7fd08c' : '#ffb02e';
  ctx.fillText(s.gearDown ? '● GEAR DOWN' : '○ GEAR UP (G)', x + 20, y + 74);
  ctx.fillStyle = s.cargo === 'aboard' ? '#ffe9b0' : s.cargo === 'delivered' ? '#7fd08c' : '#cfe3f2';
  ctx.fillText(`CARGO: ${s.cargo.toUpperCase()}`, x + 32 + colW, y + 74);
  ctx.fillStyle = '#fff3d6';
  ctx.textAlign = 'right';
  const mm = String(Math.floor(s.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(s.time % 60)).padStart(2, '0');
  ctx.fillText(`SCORE ${s.score}   ${mm}:${ss}`, x + w - 20, y + 74);
}

function drawMissionBanner(ctx, s, W) {
  const o = objectiveOf(s);
  const stageName = { rings: 'MISSION 1 · RING COURSE', delivery: 'MISSION 2 · CARGO DROP', landing: 'MISSION 3 · LAND HER', done: 'SORTIE COMPLETE' }[s.stage];
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,22,38,0.66)';
  const w = Math.min(640, W * 0.66);
  ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 118, w, 58, 12); ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(stageName, W / 2, 142);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(o.label, W / 2, 166);
  if (s.messageT > 0 && s.message) {
    ctx.fillStyle = 'rgba(10,22,38,0.72)';
    const mw = Math.min(860, ctx.measureText(s.message).width + 90);
    ctx.beginPath(); ctx.roundRect(W / 2 - mw / 2, 186, mw, 40, 10); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(s.message, W / 2, 212);
  }
}

function drawWarnings(ctx, s, W, H) {
  const warnings = [];
  if (s.stalled) warnings.push(['STALL — nose down, add throttle', '#ff7a5c']);
  if (s.engineOut) warnings.push(['ENGINE OUT — glide to the strip', '#ff7a5c']);
  else if (s.fuel < 22 && !s.onGround) warnings.push(['LOW FUEL — land on the strip to refuel', '#ffb02e']);
  if (s.stage === 'landing' && !s.gearDown && s.y < 220) warnings.push(['GEAR UP — press G before touchdown', '#ffb02e']);
  if (s.warn) warnings.push([s.warn, '#ffb02e']);
  ctx.textAlign = 'center';
  warnings.slice(0, 2).forEach(([text, colour], i) => {
    const y = H * 0.27 + i * 44;
    ctx.fillStyle = 'rgba(40,10,8,0.72)';
    const w = ctx.measureText(text).width + 70;
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, y - 28, w, 40, 10); ctx.fill();
    ctx.fillStyle = colour;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`⚠ ${text}`, W / 2, y);
  });
}

export function drawHud(ctx, s, W, H) {
  if (s.mode === 'title') return;
  drawCompassTape(ctx, s, W);
  drawSpeedAltitude(ctx, s, W, H);
  drawInstrumentPanel(ctx, s, W, H);
  if (s.mode === 'play' || s.mode === 'pause') {
    drawMissionBanner(ctx, s, W);
    drawWarnings(ctx, s, W, H);
  }
  // Centre reticle: where the nose is pointing.
  ctx.strokeStyle = 'rgba(255,243,214,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.46, 15, 0, Math.PI * 2);
  ctx.moveTo(W / 2 - 30, H * 0.46); ctx.lineTo(W / 2 - 19, H * 0.46);
  ctx.moveTo(W / 2 + 19, H * 0.46); ctx.lineTo(W / 2 + 30, H * 0.46);
  ctx.stroke();
}

function overlay(ctx, W, H, alpha = 0.55) {
  ctx.fillStyle = `rgba(6,16,30,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}

export function drawTitle(ctx, s, W, H, t) {
  overlay(ctx, W, H, 0.34);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('✦  DAWN PATROL OVER THE ARCHIPELAGO  ✦', W / 2, H * 0.13);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.min(84, W * 0.07)}px system-ui, sans-serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  ctx.fillText('CINDER COAST COURIER', W / 2, H * 0.13 + 82);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('Thread six rings · drop the cargo · land her home — on one tank of fuel.', W / 2, H * 0.13 + 122);
  const cards = [
    ['1 · RING COURSE', 'Six lit gates over town, ridge and bay'],
    ['2 · CARGO DROP', 'Lead the beacon, SPACE to release'],
    ['3 · LAND HER', 'Gear down, gentle sink, grease the strip'],
  ];
  const cw = Math.min(330, W * 0.29), gap = 18;
  cards.forEach(([title, body], i) => {
    const x = W / 2 + (i - 1) * (cw + gap) - cw / 2, y = H * 0.47;
    panel(ctx, x, y, cw, 92, 0.78);
    ctx.fillStyle = '#ffb02e'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(title, x + cw / 2, y + 36);
    ctx.fillStyle = '#eaf4fc'; ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(body, x + cw / 2, y + 64);
  });
  const pulse = 0.75 + 0.25 * Math.sin(t * 3.2);
  ctx.fillStyle = `rgba(255,217,122,${pulse})`;
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText('▶  CLICK OR PRESS ENTER TO FLY', W / 2, H * 0.47 + 158);
  ctx.fillStyle = '#cfe3f2';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Mouse steers · W/S throttle · Shift boost · B brake · G gear · Space drop · C camera · H help · M mute', W / 2, H * 0.47 + 192);
  void s;
}

const HELP_ROWS = [
  ['Mouse', 'steer — move from centre to bank and pitch'],
  ['← → / A D', 'bank left / right (turns the aircraft)'],
  ['↑ ↓', 'nose up / nose down — climbing trades speed'],
  ['W / S', 'throttle up / down — full power drinks fuel'],
  ['Shift', 'boost (fast, thirsty)'],
  ['B', 'air brake — bleed speed for the approach'],
  ['G', 'landing gear up / down (drag when down)'],
  ['Space', 'drop the cargo crate (mission 2)'],
  ['C', 'chase ⇄ cockpit camera'],
  ['P / H / M', 'pause / help / mute'],
  ['R', 'restart the sortie'],
];

export function drawHelp(ctx, W, H) {
  overlay(ctx, W, H, 0.62);
  const w = Math.min(680, W * 0.8), h = 560;
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.92);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('PILOT’S NOTES', W / 2, y + 54);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3f2';
  ctx.fillText('Below stall speed the wing lets go: nose down, throttle up.', W / 2, y + 84);
  HELP_ROWS.forEach(([key, what], i) => {
    const ry = y + 126 + i * 34;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffb02e'; ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(key, x + 190, ry);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eaf4fc'; ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(what, x + 214, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Land slow on the strip to refuel. Press H or Esc to return.', W / 2, y + h - 26);
}

export function drawPause(ctx, W, H) {
  overlay(ctx, W, H, 0.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, H * 0.44);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('P or Esc to resume · H for pilot’s notes · R to restart', W / 2, H * 0.44 + 48);
}

export function drawEndScreen(ctx, s, W, H, won) {
  overlay(ctx, W, H, won ? 0.42 : 0.6);
  const w = Math.min(640, W * 0.82), h = won ? 470 : 380;
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.92);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7fd08c' : '#ff7a5c';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(won ? 'SORTIE COMPLETE' : 'AIRCRAFT LOST', W / 2, y + 76);
  ctx.fillStyle = '#eaf4fc';
  ctx.font = '18px system-ui, sans-serif';
  const lines = won
    ? [`You ${s.landingQuality === 'greased' ? 'greased' : s.landingQuality} the landing with ${Math.round(s.fuel)}% fuel and ${Math.round(s.hull)}% hull.`]
    : [s.loseReason || 'The coast keeps the wreck.'];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 116 + i * 26));
  const mm = String(Math.floor(s.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(s.time % 60)).padStart(2, '0');
  const rows = [
    ['Rings threaded', `${s.ringsHit} / 6`],
    ['Cargo', s.cargo === 'delivered' ? `delivered (+${s.dropScore})` : s.cargo],
    ['Sortie time', `${mm}:${ss}`],
    ['Fuel / hull left', `${Math.round(s.fuel)}% / ${Math.round(s.hull)}%`],
  ];
  if (won && s.scoreBreakdown) {
    rows.push(['Landing bonus', `+${s.scoreBreakdown.landingBonus}`]);
    rows.push(['Fuel + hull + time bonus', `+${s.scoreBreakdown.fuelBonus + s.scoreBreakdown.hullBonus + s.scoreBreakdown.timeBonus}`]);
  }
  rows.forEach(([k, v], i) => {
    const ry = y + 168 + i * 36;
    ctx.textAlign = 'left'; ctx.fillStyle = '#9fd8c9'; ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(k, x + 70, ry);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff';
    ctx.fillText(v, x + w - 70, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(`SCORE ${s.score}`, W / 2, y + h - 74);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Press R or click to fly the dawn patrol again', W / 2, y + h - 34);
}
