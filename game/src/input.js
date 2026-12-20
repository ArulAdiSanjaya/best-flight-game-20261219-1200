// input.js — keyboard and mouse merged into one flight input. The mouse
// steers by offset from screen centre; keys override while held.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) onAction(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointermove', (e) => {
    mouse.x = clamp((e.clientX / window.innerWidth - 0.5) * 2.4, -1, 1);
    mouse.y = clamp((0.5 - e.clientY / window.innerHeight) * 2.4, -1, 1);
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', () => onAction('PointerDown'));

  // Dead-zone so a resting mouse near centre flies straight.
  const dead = (v) => (Math.abs(v) < 0.09 ? 0 : v);

  function read() {
    let rollAxis = mouse.active ? dead(mouse.x) : 0;
    let pitchAxis = mouse.active ? dead(mouse.y) : 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) rollAxis = -1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) rollAxis = 1;
    if (keys.has('ArrowUp')) pitchAxis = 1;
    if (keys.has('ArrowDown')) pitchAxis = -1;
    return {
      rollAxis,
      pitchAxis,
      throttleDelta: (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0),
      brake: keys.has('KeyB'),
      boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    };
  }

  return { read };
}
