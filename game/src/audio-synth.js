// Tiny WebAudio synth: no assets, every sound is an oscillator or filtered noise.
let ctx = null;
let muted = false;

function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensureAudio()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.1, lowpass = 900, delay = 0) {
  if (muted || !ensureAudio()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = lowpass;
  const amp = ctx.createGain(); amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.07); },
  move() { noiseBurst(0.12, 0.05, 600); tone(220, 0.1, 'sine', 0.04, 180); },
  hit() { noiseBurst(0.16, 0.16, 1400); tone(140, 0.18, 'square', 0.08, 70); },
  miss() { noiseBurst(0.14, 0.06, 2400); tone(880, 0.12, 'sine', 0.05, 520); },
  splash() { noiseBurst(0.45, 0.16, 800); tone(320, 0.4, 'sine', 0.06, 90); },
  heal() { tone(523, 0.22, 'sine', 0.09); tone(784, 0.3, 'sine', 0.09, null, 0.1); },
  tide() { noiseBurst(0.9, 0.14, 500); tone(98, 0.9, 'sine', 0.1, 65); },
  erupt() { noiseBurst(0.6, 0.2, 350); tone(70, 0.6, 'sawtooth', 0.1, 40); },
  down() { tone(392, 0.25, 'triangle', 0.1, 196); tone(196, 0.4, 'triangle', 0.1, 98, 0.16); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, null, i * 0.13)); },
  lose() { [330, 262, 196, 147].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.16)); },
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
};
