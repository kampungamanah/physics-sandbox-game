// Tumble Yard — sound. No audio files: every effect is a short WebAudio
// blip synthesised at play time, so the game stays a handful of files and
// loads nothing over the network.

let audioContext = null;
let muted = false;
let unlocked = false;

function context() {
  if (!audioContext) {
    const AudioCtor = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioCtor) return null;
    audioContext = new AudioCtor();
  }
  if (audioContext.state === 'suspended') audioContext.resume();
  return audioContext;
}

export function unlockAudio() {
  unlocked = true;
  context();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function blip(frequency, duration, type, gainValue, slideTo) {
  // No sound before the player's first gesture: creating an AudioContext
  // earlier only earns the browser's autoplay warning.
  if (muted || !unlocked) return;
  const ctx = context();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
  gain.gain.setValueAtTime(gainValue, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

// A soft thud, louder for harder impacts.
export function playThud(strength) {
  const volume = Math.min(0.25, 0.03 + strength * 0.0004);
  blip(90 + Math.random() * 40, 0.12, 'sine', volume, 50);
}

// A bright pop when a star crate is knocked off.
export function playStar() {
  blip(660, 0.12, 'triangle', 0.2, 990);
  setTimeout(() => blip(990, 0.18, 'triangle', 0.18, 1320), 90);
}

// A quick click for toolbar actions and spawning.
export function playClick() {
  blip(520, 0.06, 'square', 0.08, 700);
}

// A rising whoosh for the slingshot launch.
export function playLaunch() {
  blip(220, 0.22, 'sawtooth', 0.1, 660);
}
