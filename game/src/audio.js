// audio.js — WebAudio synthesis only: engine hum tracking the throttle,
// ring chimes, cargo and touchdown cues, a quiet dawn arpeggio. M mutes.

export function createAudio() {
  let ctx = null, master = null, engineOsc = null, engineGain = null;
  let muted = false, musicTimer = 0, noteIndex = 0;
  const SCALE = [261.6, 329.6, 392.0, 523.3, 659.3, 523.3, 392.0, 329.6];

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineOsc.connect(filter).connect(engineGain).connect(master);
    engineOsc.start();
  }

  function tone(freq, dur, type = 'sine', gain = 0.16, when = 0, slideTo = null) {
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain = 0.3, freq = 900) {
    if (!ctx) return;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(master);
    src.start();
  }

  function cue(name) {
    ensure();
    if (!ctx) return;
    if (name === 'ring') { tone(880, 0.22, 'sine', 0.18); tone(1318, 0.34, 'sine', 0.16, 0.09); }
    else if (name === 'drop') tone(620, 0.5, 'sine', 0.12, 0, 240);
    else if (name === 'delivered') [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.16, i * 0.1));
    else if (name === 'miss') tone(220, 0.4, 'triangle', 0.14, 0, 150);
    else if (name === 'touchdown') { noise(0.18, 0.2, 500); tone(140, 0.25, 'sine', 0.14); }
    else if (name === 'thump' || name === 'scrape') noise(0.35, 0.32, 700);
    else if (name === 'crash') { noise(0.9, 0.5, 480); tone(90, 0.9, 'sawtooth', 0.2, 0, 38); }
    else if (name === 'stall') tone(980, 0.14, 'square', 0.05);
    else if (name === 'liftoff') tone(392, 0.25, 'triangle', 0.12, 0, 587);
    else if (name === 'win') [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, 'triangle', 0.17, i * 0.13));
    else if (name === 'click') tone(660, 0.08, 'triangle', 0.1);
  }

  function update(s, dt) {
    if (!ctx) return;
    const flying = s.mode === 'play';
    const target = flying && !s.engineOut ? 0.028 + s.throttle * 0.075 : 0;
    engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
    engineOsc.frequency.setTargetAtTime(52 + s.throttle * 88 + s.speed * 0.14, ctx.currentTime, 0.12);
    if (flying) {
      musicTimer -= dt;
      if (musicTimer <= 0) {
        musicTimer = 0.46;
        tone(SCALE[noteIndex % SCALE.length], 0.5, 'triangle', 0.045);
        noteIndex += 1;
      }
    }
  }

  function toggleMute() {
    muted = !muted;
    ensure();
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  return { ensure, cue, update, toggleMute, isMuted: () => muted };
}
