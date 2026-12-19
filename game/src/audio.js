// Procedural WebAudio synthesizer: propeller hum, wind rush, ring chimes, stall tone, and crash.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let propOsc = null;
  let propGain = null;
  let windGain = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();

      propOsc = ctx.createOscillator();
      propOsc.type = 'sawtooth';
      propOsc.frequency.value = 68;

      const propFilter = ctx.createBiquadFilter();
      propFilter.type = 'lowpass';
      propFilter.frequency.value = 240;

      propGain = ctx.createGain();
      propGain.gain.value = 0.0;

      propOsc.connect(propFilter);
      propFilter.connect(propGain);
      propGain.connect(ctx.destination);
      propOsc.start();

      // Wind noise buffer
      const bufSize = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 1.2;

      windGain = ctx.createGain();
      windGain.gain.value = 0.0;

      noise.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(ctx.destination);
      noise.start();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function updateEngine(throttle, speed, active) {
    if (!ctx || !propOsc || !propGain || !windGain) return;
    if (muted || !active) {
      propGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      return;
    }
    const freq = 52 + throttle * 64 + speed * 0.14;
    propOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.06);
    propGain.gain.setTargetAtTime(0.03 + throttle * 0.04, ctx.currentTime, 0.06);
    windGain.gain.setTargetAtTime(Math.min(0.05, speed * 0.00028), ctx.currentTime, 0.08);
  }

  function playRingChime(combo) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const freqs = combo > 1 ? [523.25, 659.25, 783.99, 1046.5] : [440, 587.33];
    freqs.forEach((f, idx) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);
      g.gain.setValueAtTime(0.08, now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.28);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.3);
    });
  }

  function playCrash() {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.45);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  function toggleMute() {
    muted = !muted;
    if (ctx && propGain && windGain && muted) {
      propGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
      windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    }
    return muted;
  }

  return {
    ensureContext,
    updateEngine,
    playRingChime,
    playCrash,
    toggleMute,
    isMuted: () => muted,
  };
}
