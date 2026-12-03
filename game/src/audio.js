// Procedural sound, no audio files: an engine hum that follows the car's
// speed, a drift hiss, a nitro blip and countdown beeps — all WebAudio.

/** Create the sound engine (lazy: the context starts on the first user gesture). */
export function createAudio() {
  return {
    ctx: null,
    engine: null,
    engineGain: null,
    noise: null,
    noiseGain: null,
    muted: false,
    started: false,
  };
}

function ensure(audio) {
  if (audio.ctx || audio.muted) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    audio.engine = audio.ctx.createOscillator();
    audio.engine.type = 'sawtooth';
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    audio.engine.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.ctx.destination);
    audio.engine.start();
    // Looped noise for the drift hiss.
    const len = audio.ctx.sampleRate;
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    audio.noise = audio.ctx.createBufferSource();
    audio.noise.buffer = buffer;
    audio.noise.loop = true;
    const noiseFilter = audio.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 1200;
    audio.noiseGain = audio.ctx.createGain();
    audio.noiseGain.gain.value = 0;
    audio.noise.connect(noiseFilter);
    noiseFilter.connect(audio.noiseGain);
    audio.noiseGain.connect(audio.ctx.destination);
    audio.noise.start();
    audio.started = true;
  } catch {
    audio.ctx = null;
  }
}

/** Resume the context after a user gesture (browsers block audio before it). */
export function unlockAudio(audio) {
  ensure(audio);
  if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
}

/** Engine hum + drift hiss follow the car every frame. */
export function updateEngineSound(audio, speed, drifting, racing) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const target = racing ? 0.05 + Math.min(0.09, Math.abs(speed) / 640 * 0.09) : 0;
  audio.engineGain.gain.setTargetAtTime(target, t, 0.08);
  audio.engine.frequency.setTargetAtTime(55 + Math.abs(speed) * 0.22, t, 0.1);
  audio.noiseGain.gain.setTargetAtTime(drifting && racing ? 0.06 : 0, t, 0.06);
}

/** Short beep: frequency in Hz, length in seconds, volume 0..1. */
export function beep(audio, freq, seconds, volume = 0.12) {
  if (!audio.ctx || audio.muted) return;
  try {
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, audio.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start();
    osc.stop(audio.ctx.currentTime + seconds);
  } catch {
    // Sound is garnish: a failure here never stops the game.
  }
}

/** Countdown tick (low) and go (high). */
export function countBeep(audio, go) {
  beep(audio, go ? 880 : 440, go ? 0.35 : 0.16, 0.14);
}

/** Nitro pickup blip. */
export function pickupBeep(audio) {
  beep(audio, 660, 0.1, 0.1);
  setTimeout(() => beep(audio, 990, 0.14, 0.1), 70);
}

/** Finish fanfare: a little rising arpeggio. */
export function fanfare(audio) {
  [523, 659, 784, 1047].forEach((freq, i) => {
    setTimeout(() => beep(audio, freq, 0.22, 0.14), i * 110);
  });
}
