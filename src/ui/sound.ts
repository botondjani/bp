// Szintetizált hangok WebAudio-val (nincs hangfájl).
let ctx: AudioContext | null = null;
export let muted = false;
export function setMuted(m: boolean) { muted = m; }
export function unlockAudio() { ctx ??= new AudioContext(); void ctx.resume(); }

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.15) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}

export const sfx = {
  /** „Ding-dong-ding” hangosbemondó-gong */
  chime() { [659, 523, 784].forEach((f, i) => tone(f, i * 0.32, 0.9, 'sine', 0.12)); },
  alert() { [880, 660, 880, 660].forEach((f, i) => tone(f, i * 0.13, 0.12, 'square', 0.05)); },
  resolved() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.08, 0.25, 'triangle', 0.08)); },
  click() { tone(1200, 0, 0.05, 'square', 0.03); },
  upgrade() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.1, 0.4, 'triangle', 0.08)); },
  gameOver() { [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.35, 0.7, 'sawtooth', 0.06)); },
};
