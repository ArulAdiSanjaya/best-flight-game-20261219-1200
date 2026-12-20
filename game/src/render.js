// render.js — canvas pseudo-3D: a perspective camera over the heightfield
// coast, drawn painter-style far-to-near. Chase and cockpit views, the
// aircraft in frame, lit rings, the runway strip and the delivery beacon.

import { RINGS, DROP_ZONE, RUNWAY, terrainHeight } from './world.js';
import { objectiveOf } from './flight.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 1280, H = 720;
  const particles = [];

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // Camera basis from heading/pitch (roll is applied to the horizon lightly,
  // so the camera never fights the pilot in a bank).
  function cameraFor(s) {
    const back = s.camera === 'cockpit' ? 0 : 58;
    const up = s.camera === 'cockpit' ? 5 : 17;
    const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
    const cam = { x: s.x - fx * back + fz * (s.camera === 'cockpit' ? 0 : 19), y: s.y + up, z: s.z - fz * back - fx * (s.camera === 'cockpit' ? 0 : 19) };
    const cp = Math.cos(s.pitch * 0.55), sp = Math.sin(s.pitch * 0.55);
    const fwd = { x: fx * cp, y: sp, z: fz * cp };
    const right = { x: fz, y: 0, z: -fx };
    const upv = { // fwd × right: world-up when level and heading north
      x: fwd.y * right.z - fwd.z * right.y,
      y: fwd.z * right.x - fwd.x * right.z,
      z: fwd.x * right.y - fwd.y * right.x,
    };
    const focal = H * 1.05;
    const horizonRoll = -s.roll * 0.38;
    return { cam, fwd, right, upv, focal, horizonRoll };
  }

  function toCam(c, x, y, z) {
    const dx = x - c.cam.x, dy = y - c.cam.y, dz = z - c.cam.z;
    return {
      r: dx * c.right.x + dy * c.right.y + dz * c.right.z,
      u: dx * c.upv.x + dy * c.upv.y + dz * c.upv.z,
      f: dx * c.fwd.x + dy * c.fwd.y + dz * c.fwd.z,
    };
  }

  function project(c, p) {
    const scale = c.focal / Math.max(1, p.f);
    let sx = p.r * scale, sy = -p.u * scale;
    const cos = Math.cos(c.horizonRoll), sin = Math.sin(c.horizonRoll);
    const rx = sx * cos - sy * sin, ry = sx * sin + sy * cos;
    return { x: W / 2 + rx, y: H * 0.46 + ry, scale, f: p.f };
  }

  // Sutherland–Hodgman clip against the near plane, in camera space.
  function clipNear(points) {
    const out = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const aIn = a.f > 6, bIn = b.f > 6;
      if (aIn) out.push(a);
      if (aIn !== bIn) {
        const t = (6 - a.f) / (b.f - a.f);
        out.push({ r: a.r + (b.r - a.r) * t, u: a.u + (b.u - a.u) * t, f: 6 });
      }
    }
    return out;
  }

  function poly3D(c, worldPoints, fill, stroke) {
    const clipped = clipNear(worldPoints.map(([x, y, z]) => toCam(c, x, y, z)));
    if (clipped.length < 3) return false;
    ctx.beginPath();
    clipped.forEach((p, i) => {
      const s = project(c, p);
      if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
    });
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
    return true;
  }

  function point3D(c, x, y, z) {
    const p = toCam(c, x, y, z);
    return p.f > 6 ? project(c, p) : null;
  }

  function drawSky(c, s, t) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#2c5f9e');
    grad.addColorStop(0.42, '#7fb2dd');
    grad.addColorStop(0.62, '#f6c98b');
    grad.addColorStop(0.72, '#f2a56b');
    grad.addColorStop(1, '#31556e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Dawn sun low over the western sea.
    const sun = point3D(c, s.x - 5200, 620, s.z + 2600);
    if (sun) {
      const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 260);
      glow.addColorStop(0, 'rgba(255,236,190,0.95)');
      glow.addColorStop(0.18, 'rgba(255,196,110,0.55)');
      glow.addColorStop(1, 'rgba(255,170,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sun.x - 260, sun.y - 260, 520, 520);
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, Math.PI * 2); ctx.fill();
    }
    void t;
  }

  function terrainColour(h, ix, iz, t) {
    if (h < 2) { // sea, with a slow dawn shimmer
      const shimmer = 0.5 + 0.5 * Math.sin(ix * 1.7 + iz * 2.3 + t * 0.7);
      return `rgb(${30 + shimmer * 12},${98 + shimmer * 16},${132 + shimmer * 18})`;
    }
    if (h < 7) return '#d9bd85';                       // sand
    if (h < 70) return (ix + iz) % 2 ? '#5d9c4e' : '#6cab57'; // patchwork fields
    if (h < 130) return (ix + iz) % 2 ? '#497c46' : '#558a4c'; // pine slopes
    if (h < 205) return '#7d7a6d';                      // rock
    return '#e8e4da';                                   // pale ridge crest
  }

  function drawTerrain(c, s, t) {
    const step = 155, range = 3500;
    const cells = [];
    const x0 = Math.floor((s.x - range) / step), x1 = Math.ceil((s.x + range) / step);
    const z0 = Math.floor((s.z - range) / step), z1 = Math.ceil((s.z + range) / step);
    for (let ix = x0; ix < x1; ix++) {
      for (let iz = z0; iz < z1; iz++) {
        const cx = (ix + 0.5) * step, cz = (iz + 0.5) * step;
        const d2 = (cx - s.x) ** 2 + (cz - s.z) ** 2;
        if (d2 > range * range) continue;
        cells.push({ ix, iz, d2 });
      }
    }
    cells.sort((a, b) => b.d2 - a.d2);
    for (const { ix, iz } of cells) {
      const x = ix * step, z = iz * step;
      const corners = [
        [x, z], [x + step, z], [x + step, z + step], [x, z + step],
      ].map(([px, pz]) => [px, Math.max(terrainHeight(px, pz), 1.5), pz]);
      const h = corners.reduce((a, p) => a + p[1], 0) / 4;
      // Distance haze toward the dawn horizon.
      poly3D(c, corners, terrainColour(h, ix, iz, t));
    }
  }

  function drawRunway(c, t) {
    const { x, zMin, zMax, halfWidth, deck } = RUNWAY;
    poly3D(c, [
      [x - halfWidth, deck + 0.4, zMin], [x + halfWidth, deck + 0.4, zMin],
      [x + halfWidth, deck + 0.4, zMax], [x - halfWidth, deck + 0.4, zMax],
    ], '#33383f');
    // Threshold piano keys at both ends.
    for (const zEnd of [zMin + 46, zMax - 46]) {
      for (let i = -2; i <= 2; i++) {
        poly3D(c, [
          [x + i * 13 - 4, deck + 0.7, zEnd - 26], [x + i * 13 + 4, deck + 0.7, zEnd - 26],
          [x + i * 13 + 4, deck + 0.7, zEnd + 26], [x + i * 13 - 4, deck + 0.7, zEnd + 26],
        ], '#e9edf2');
      }
    }
    // Centreline dashes and lit edge markers.
    for (let z = zMin + 110; z < zMax - 80; z += 110) {
      poly3D(c, [
        [x - 2.2, deck + 0.7, z], [x + 2.2, deck + 0.7, z],
        [x + 2.2, deck + 0.7, z + 52], [x - 2.2, deck + 0.7, z + 52],
      ], '#f4f6f8');
    }
    const blink = 0.65 + 0.35 * Math.sin(t * 3);
    for (let z = zMin; z <= zMax; z += 140) {
      for (const side of [-1, 1]) {
        const p = point3D(c, x + side * (halfWidth + 7), deck + 3, z);
        if (!p) continue;
        ctx.fillStyle = `rgba(255,214,120,${blink})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 2.4, 1.2, 5), 0, Math.PI * 2); ctx.fill();
      }
    }
    // Apron + hangar block beside the strip.
    poly3D(c, [[70, deck + 0.3, -140], [240, deck + 0.3, -140], [240, deck + 0.3, 140], [70, deck + 0.3, 140]], '#4a5058');
  }

  function drawBox(c, b) {
    const base = Math.max(terrainHeight(b.x, b.z), 2);
    const top = base + b.h, hw = b.w / 2, hd = b.d / 2;
    const walls = ['#c8b393', '#b7c4c9', '#d3a583', '#a9bfa4', '#cbb7c9'][Math.floor(b.hue * 5) % 5];
    const roof = ['#8a4f3d', '#5d6b74', '#7a5a44'][Math.floor(b.hue * 3) % 3];
    const faces = [
      { pts: [[b.x - hw, base, b.z - hd], [b.x + hw, base, b.z - hd], [b.x + hw, top, b.z - hd], [b.x - hw, top, b.z - hd]], fill: shade(walls, 0.82) },
      { pts: [[b.x + hw, base, b.z - hd], [b.x + hw, base, b.z + hd], [b.x + hw, top, b.z + hd], [b.x + hw, top, b.z - hd]], fill: shade(walls, 0.66) },
      { pts: [[b.x + hw, base, b.z + hd], [b.x - hw, base, b.z + hd], [b.x - hw, top, b.z + hd], [b.x + hw, top, b.z + hd]], fill: walls },
      { pts: [[b.x - hw, base, b.z + hd], [b.x - hw, base, b.z - hd], [b.x - hw, top, b.z - hd], [b.x - hw, top, b.z + hd]], fill: shade(walls, 0.74) },
      { pts: [[b.x - hw, top, b.z - hd], [b.x + hw, top, b.z - hd], [b.x + hw, top, b.z + hd], [b.x - hw, top, b.z + hd]], fill: roof },
    ];
    // Lit windows on the nearest tall blocks read as a waking town.
    for (const f of faces) poly3D(c, f.pts, f.fill);
    if (b.h > 70) {
      const p = point3D(c, b.x, top - 14, b.z);
      if (p && p.f < 2400) {
        ctx.fillStyle = 'rgba(255,220,140,0.9)';
        for (let i = -1; i <= 1; i++) ctx.fillRect(p.x + i * p.scale * 12 - 2, p.y, 4, 5);
      }
    }
  }

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.round(((n >> 16) & 255) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
    return `rgb(${r},${g},${b})`;
  }

  function drawScenery(c, s, scenery, t) {
    const near = scenery.buildings
      .map((b) => ({ b, d: Math.hypot(b.x - s.x, b.z - s.z) }))
      .filter(({ d }) => d < 3300)
      .sort((a, b) => b.d - a.d);
    for (const { b } of near) drawBox(c, b);
    // Hangar with a curved-looking roof slab.
    drawBox(c, { x: 155, z: 0, w: 130, d: 170, h: 42, hue: 0.1 });
    // Lighthouse on the point, beam sweeping the bay.
    const lh = scenery.lighthouse;
    const lhBase = Math.max(terrainHeight(lh.x, lh.z), 2);
    drawBox(c, { x: lh.x, z: lh.z, w: 26, d: 26, h: 86, hue: 0.55 });
    const lamp = point3D(c, lh.x, lhBase + 92, lh.z);
    if (lamp) {
      const beamA = t * 0.5;
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.moveTo(lamp.x, lamp.y);
      ctx.lineTo(lamp.x + Math.cos(beamA) * 340, lamp.y + Math.sin(beamA) * 60 + 40);
      ctx.lineTo(lamp.x + Math.cos(beamA + 0.14) * 340, lamp.y + Math.sin(beamA + 0.14) * 60 + 66);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#fff2bb';
      ctx.beginPath(); ctx.arc(lamp.x, lamp.y, clamp(lamp.scale * 5, 2, 7), 0, Math.PI * 2); ctx.fill();
    }
    // Pines as dark cones, only where they can be read.
    for (const tree of scenery.trees) {
      const d = Math.hypot(tree.x - s.x, tree.z - s.z);
      if (d > 2300) continue;
      const base = point3D(c, tree.x, tree.h, tree.z);
      const tip = point3D(c, tree.x, tree.h + 30 * tree.s, tree.z);
      if (!base || !tip) continue;
      const w = clamp(base.scale * 11 * tree.s, 1, 26);
      ctx.fillStyle = '#2e5d3a';
      ctx.beginPath();
      ctx.moveTo(base.x - w, base.y); ctx.lineTo(tip.x, tip.y); ctx.lineTo(base.x + w, base.y);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawClouds(c, s, scenery, dt) {
    const sorted = [...scenery.clouds]
      .map((cl) => ({ cl, d: Math.hypot(cl.x - s.x, cl.z - s.z) }))
      .sort((a, b) => b.d - a.d);
    for (const { cl } of sorted) {
      cl.x += cl.drift * dt;
      if (cl.x > 3800) cl.x = -3800;
      const p = point3D(c, cl.x, cl.y, cl.z);
      if (!p || p.f > 5200 || p.f < 420) continue;
      const w = clamp(p.scale * cl.s, 8, 300), h = w * 0.3;
      ctx.fillStyle = 'rgba(255,246,235,0.82)';
      for (const [ox, oy, k] of [[-0.35, 0.08, 0.62], [0, -0.12, 0.85], [0.38, 0.06, 0.58]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + ox * w, p.y + oy * h, w * k * 0.55, h * k, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(244,183,140,0.18)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + h * 0.32, w * 0.5, h * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawRings(c, s, t) {
    RINGS.forEach((r, i) => {
      const done = i < s.ringsHit || s.stage !== 'rings';
      const active = s.stage === 'rings' && i === s.ringIndex;
      const rx = Math.cos(r.heading), rz = -Math.sin(r.heading);
      const pts = [];
      for (let k = 0; k <= 36; k++) {
        const a = (k / 36) * Math.PI * 2;
        pts.push([r.x + rx * Math.cos(a) * r.r, r.y + Math.sin(a) * r.r, r.z + rz * Math.cos(a) * r.r]);
      }
      const pulse = active ? 0.75 + 0.25 * Math.sin(t * 4) : 1;
      ctx.save();
      ctx.lineJoin = 'round';
      for (const [width, colour] of [
        [15, active ? `rgba(255,170,40,${0.35 * pulse})` : 'rgba(120,140,160,0.18)'],
        [7, done ? 'rgba(110,200,140,0.75)' : active ? '#ffb02e' : 'rgba(190,215,235,0.8)'],
        [2.5, active ? '#fff3d6' : 'rgba(255,255,255,0.65)'],
      ]) {
        ctx.strokeStyle = colour; ctx.lineWidth = width;
        ctx.beginPath();
        let started = false;
        for (const [x, y, z] of pts) {
          const p = point3D(c, x, y, z);
          if (!p) { started = false; continue; }
          const wScale = clamp(p.scale, 0.25, 2.2);
          ctx.lineWidth = width * wScale;
          if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
      ctx.restore();
      if (active) {
        const top = point3D(c, r.x, r.y + r.r + 26, r.z);
        if (top) {
          ctx.fillStyle = '#ffd97a';
          ctx.font = 'bold 20px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`▼ RING ${i + 1}`, top.x, top.y);
        }
      }
    });
  }

  function drawDropZone(c, s, t) {
    const g = Math.max(terrainHeight(DROP_ZONE.x, DROP_ZONE.z), 2);
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const x = DROP_ZONE.x + Math.cos(a) * DROP_ZONE.r;
      const z = DROP_ZONE.z + Math.sin(a) * DROP_ZONE.r;
      pts.push([x, Math.max(terrainHeight(x, z), 2) + 2, z]);
    }
    poly3D(c, pts, s.stage === 'delivery' ? 'rgba(255,176,46,0.30)' : 'rgba(255,176,46,0.13)');
    // Beacon pillar so the village can be found from altitude.
    const base = point3D(c, DROP_ZONE.x, g, DROP_ZONE.z);
    const top = point3D(c, DROP_ZONE.x, g + 330, DROP_ZONE.z);
    if (base && top) {
      const grad = ctx.createLinearGradient(0, top.y, 0, base.y);
      grad.addColorStop(0, 'rgba(255,200,80,0)');
      grad.addColorStop(1, `rgba(255,190,60,${s.stage === 'delivery' ? 0.5 : 0.22})`);
      ctx.fillStyle = grad;
      const w = clamp(base.scale * 16, 3, 26);
      ctx.fillRect(base.x - w / 2, top.y, w, base.y - top.y);
      ctx.fillStyle = '#ffe2a0';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◆ DROP', top.x, top.y - 8 + Math.sin(t * 2.4) * 4);
    }
    if (s.cargo === 'falling') {
      const p = point3D(c, s.cargoX, s.cargoY, s.cargoZ);
      if (p) {
        const w = clamp(p.scale * 13, 3, 30);
        ctx.fillStyle = '#a9743f';
        ctx.fillRect(p.x - w / 2, p.y - w / 2, w, w);
        ctx.strokeStyle = '#6e4a26'; ctx.strokeRect(p.x - w / 2, p.y - w / 2, w, w);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(p.x, p.y - w * 0.9, w * 0.85, Math.PI, 0);
        ctx.stroke();
      }
    }
  }

  function drawObjectiveMarker(c, s) {
    if (s.mode !== 'play') return;
    const o = objectiveOf(s);
    const dist = Math.round(Math.hypot(o.x - s.x, o.y - s.y, o.z - s.z));
    const p = point3D(c, o.x, o.y, o.z);
    ctx.save();
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (p && p.x > -80 && p.x < W + 80 && p.y > -60 && p.y < H + 60) {
      ctx.fillStyle = 'rgba(10,24,40,0.55)';
      const label = `${dist} m`;
      const w = ctx.measureText(label).width + 18;
      ctx.beginPath(); ctx.roundRect(p.x - w / 2, p.y + 34, w, 26, 7); ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText(label, p.x, p.y + 52);
    } else {
      // Off-screen: an edge arrow pointing the way to turn.
      const bearing = Math.atan2(o.x - s.x, o.z - s.z);
      let rel = bearing - s.heading;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      const ex = W / 2 + Math.sin(rel) * (W * 0.42);
      const ey = H * 0.4 - Math.cos(rel) * (H * 0.3);
      ctx.translate(clamp(ex, 70, W - 70), clamp(ey, 110, H - 190));
      ctx.rotate(rel);
      ctx.fillStyle = '#ffb02e';
      ctx.beginPath();
      ctx.moveTo(0, -26); ctx.lineTo(17, 14); ctx.lineTo(0, 4); ctx.lineTo(-17, 14);
      ctx.closePath(); ctx.fill();
      ctx.rotate(-rel);
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText(`${dist} m`, 0, 42);
    }
    ctx.restore();
  }

  function spawnParticles(s, kind) {
    const n = kind === 'crash' ? 60 : 26;
    for (let i = 0; i < n; i++) {
      particles.push({
        x: W / 2 + (Math.random() - 0.5) * 160, y: H * 0.58 + (Math.random() - 0.5) * 60,
        vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 190,
        life: 0.9 + Math.random() * 0.9, kind,
      });
    }
  }

  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.fillStyle = p.kind === 'crash'
        ? `rgba(90,84,80,${clamp(p.life, 0, 0.75)})`
        : `rgba(255,205,90,${clamp(p.life, 0, 0.9)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 4 + (1.4 - p.life) * 7, 0, Math.PI * 2); ctx.fill();
    }
  }

  // The aircraft, drawn large in chase view: banked wings, spinning prop,
  // lit canopy, gear legs when down, exhaust shimmer at full throttle.
  function drawAircraft(s, t) {
    const cx = W / 2, cy = H * 0.60;
    const scale = Math.min(W, H) / 720;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(s.roll * 0.82);
    ctx.scale(scale, scale);
    if (s.camera === 'cockpit') {
      // Glareshield, nose and yoke; the HUD gauges stay lit below.
      ctx.fillStyle = '#8c3b2e';
      ctx.beginPath(); ctx.ellipse(0, 128, 190, 92, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#22262d';
      ctx.beginPath(); ctx.roundRect(-430, 96, 860, 150, 34); ctx.fill();
      ctx.fillStyle = '#31363f';
      ctx.beginPath(); ctx.roundRect(-430, 96, 860, 26, 13); ctx.fill();
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = i === 0 ? '#ffd97a' : '#9fd8c9';
        ctx.beginPath(); ctx.arc(i * 86, 158, 27, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#16202c';
        ctx.beginPath(); ctx.arc(i * 86, 158, 21, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 3;
        const a = -2.2 + (i + 3) / 6 * 4.4 + Math.sin(t * 2 + i) * 0.12;
        ctx.beginPath(); ctx.moveTo(i * 86, 158);
        ctx.lineTo(i * 86 + Math.cos(a) * 16, 158 + Math.sin(a) * 16); ctx.stroke();
      }
      ctx.strokeStyle = '#14181f'; ctx.lineWidth = 15; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-58, 262); ctx.quadraticCurveTo(0, 196, 58, 262); ctx.stroke();
      ctx.restore();
      return;
    }
    // Prop blur disc ahead of the nose.
    ctx.fillStyle = 'rgba(230,238,245,0.20)';
    ctx.beginPath(); ctx.ellipse(0, -64, 118, 20 + Math.abs(Math.sin(s.propAngle)) * 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,44,52,0.55)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    const pa = s.propAngle;
    ctx.beginPath();
    ctx.moveTo(Math.cos(pa) * -112, -64 + Math.sin(pa) * 15);
    ctx.lineTo(Math.cos(pa) * 112, -64 - Math.sin(pa) * 15);
    ctx.stroke();
    // Wings with dawn-lit tips and roundels.
    const wing = (side) => {
      ctx.fillStyle = '#b8452f';
      ctx.beginPath();
      ctx.moveTo(side * 26, -6); ctx.lineTo(side * 330, 34); ctx.lineTo(side * 344, 58);
      ctx.lineTo(side * 40, 44); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8e2d2';
      ctx.beginPath();
      ctx.moveTo(side * 292, 27); ctx.lineTo(side * 330, 34); ctx.lineTo(side * 344, 58);
      ctx.lineTo(side * 304, 50); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath(); ctx.arc(side * 238, 34, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c5f9e';
      ctx.beginPath(); ctx.arc(side * 238, 34, 9, 0, Math.PI * 2); ctx.fill();
    };
    wing(-1); wing(1);
    // Tailplane and fin.
    ctx.fillStyle = '#a03c28';
    ctx.beginPath();
    ctx.moveTo(-118, 118); ctx.lineTo(118, 118); ctx.lineTo(96, 140); ctx.lineTo(-96, 140);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c14c33';
    ctx.beginPath();
    ctx.moveTo(-9, 66); ctx.lineTo(9, 66); ctx.lineTo(15, 138); ctx.lineTo(-15, 138);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(-15, 118, 30, 9);
    // Fuselage.
    const body = ctx.createLinearGradient(-44, 0, 44, 0);
    body.addColorStop(0, '#8c3524'); body.addColorStop(0.45, '#d9603f');
    body.addColorStop(0.72, '#e87a4e'); body.addColorStop(1, '#933a26');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -86);
    ctx.bezierCurveTo(40, -70, 46, -10, 34, 62);
    ctx.bezierCurveTo(26, 108, 14, 138, 0, 146);
    ctx.bezierCurveTo(-14, 138, -26, 108, -34, 62);
    ctx.bezierCurveTo(-46, -10, -40, -70, 0, -86);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(-35, 34, 70, 10);
    // Canopy with a lit instrument glow inside.
    const canopy = ctx.createLinearGradient(0, -34, 0, 42);
    canopy.addColorStop(0, '#bfe6f2'); canopy.addColorStop(0.55, '#4d86a8'); canopy.addColorStop(1, '#274b63');
    ctx.fillStyle = canopy;
    ctx.beginPath(); ctx.ellipse(0, 4, 25, 42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,217,122,0.85)';
    ctx.beginPath(); ctx.ellipse(0, 26, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.ellipse(-9, -12, 7, 18, 0.35, 0, Math.PI * 2); ctx.fill();
    // Spinner and exhausts.
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.ellipse(0, -72, 15, 20, 0, 0, Math.PI * 2); ctx.fill();
    if (s.throttle > 0.75 && !s.engineOut) {
      ctx.fillStyle = 'rgba(200,210,220,0.35)';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 40, 66 + Math.sin(t * 31 + side) * 4, 9, 30, side * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Gear legs and wheels.
    if (s.gearDown) {
      ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(side * 52, 44); ctx.lineTo(side * 78, 104); ctx.stroke();
        ctx.fillStyle = '#1c1f24';
        ctx.beginPath(); ctx.ellipse(side * 80, 114, 13, 19, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#cfd6dd';
        ctx.beginPath(); ctx.arc(side * 80, 114, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function draw(s, scenery, dt, t) {
    const c = cameraFor(s);
    ctx.save();
    if (s.shake > 0) {
      ctx.translate((Math.random() - 0.5) * s.shake * 16, (Math.random() - 0.5) * s.shake * 12);
    }
    drawSky(c, s, t);
    drawTerrain(c, s, t);
    drawRunway(c, t);
    drawDropZone(c, s, t);
    drawScenery(c, s, scenery, t);
    drawRings(c, s, t);
    drawClouds(c, s, scenery, dt);
    drawObjectiveMarker(c, s);
    drawAircraft(s, t);
    drawParticles(dt);
    ctx.restore();
    return { W, H };
  }

  return { draw, spawnParticles, size: () => ({ W, H }) };
}
