// All sound is synthesised with WebAudio: no audio files, nothing downloaded.
// A kick is a filtered thump, a whistle is two tones, a cheer is shaped noise,
// and the crowd hums quietly under play. The context starts on the first gesture,
// so a silent page load never complains.

export function createAudio() {
  return { ctx: null, crowdGain: null, enabled: true };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    // The crowd hum: looped noise through a low-pass filter, kept very quiet.
    const len = audio.ctx.sampleRate * 2;
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const source = audio.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = audio.ctx.createGain();
    gain.gain.value = 0.012;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.ctx.destination);
    source.start();
    audio.crowdGain = gain;
  } catch {
    audio.ctx = null;
  }
  return audio.ctx;
}

export function unlockAudio(audio) {
  const ctx = ensure(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(audio, freq, dur, type, vol, when = 0) {
  const ctx = ensure(audio);
  if (!ctx || !audio.enabled) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playKick(audio, hard) {
  const ctx = ensure(audio);
  if (!ctx || !audio.enabled) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(hard ? 150 : 110, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  gain.gain.setValueAtTime(hard ? 0.5 : 0.3, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.16);
}

export function playWhistle(audio, blasts) {
  for (let i = 0; i < blasts; i++) {
    tone(audio, 2350, 0.22, 'square', 0.06, i * 0.3);
    tone(audio, 2480, 0.22, 'square', 0.05, i * 0.3);
  }
}

export function playCheer(audio) {
  const ctx = ensure(audio);
  if (!ctx || !audio.enabled) return;
  const t = ctx.currentTime;
  const len = ctx.sampleRate * 1.8;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const env = Math.min(1, i / (ctx.sampleRate * 0.12)) * (1 - i / len);
    data[i] = (Math.random() * 2 - 1) * env * 0.5;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  const gain = ctx.createGain();
  gain.gain.value = 0.5;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(t);
  if (audio.crowdGain) audio.crowdGain.gain.setTargetAtTime(0.03, t, 0.1);
  if (audio.crowdGain) audio.crowdGain.gain.setTargetAtTime(0.012, t + 1.6, 0.8);
}

export function playClick(audio) {
  tone(audio, 660, 0.07, 'sine', 0.12);
}
