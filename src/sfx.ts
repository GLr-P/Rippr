// All sounds are made here, from noise and tones. Nothing plays before the first tap.
let ac: AudioContext | null = null, out: GainNode, noise: AudioBuffer, hum: { g: GainNode; o: OscillatorNode; f: BiquadFilterNode } | null = null
let on = localStorage.getItem('rippr.sound') !== 'off'
export const soundOn = () => on
export function setSound(v: boolean) { on = v; localStorage.setItem('rippr.sound', v ? 'on' : 'off'); if (ac) out.gain.value = v ? 0.5 : 0 }
export function wake() {
  if (!ac) {
    ac = new AudioContext(); const c = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = on ? 0.5 : 0; out.connect(c).connect(ac.destination)
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ac.state === 'suspended') void ac.resume()
}
function tone(f: number, to: number, t: number, v: number, type: OscillatorType = 'triangle', at = 0) {
  if (!ac || !on) return
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + at
  o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t)
  g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, s + t)
  o.connect(g).connect(out); o.start(s); o.stop(s + t + 0.02)
}
function hiss(f: number, q: number, t: number, v: number, type: BiquadFilterType = 'bandpass', to = f, at = 0) {
  if (!ac || !on) return
  const b = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(), s = ac.currentTime + at
  b.buffer = noise; b.loop = true; k.type = type; k.Q.value = q; k.frequency.setValueAtTime(f, s); k.frequency.exponentialRampToValueAtTime(to, s + t)
  g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t)
  b.connect(k).connect(g).connect(out); b.start(s, Math.random()); b.stop(s + t)
}
let last: Record<string, number> = {}
const soon = (k: string, ms: number) => { const n = performance.now(); if (n - (last[k] ?? -1e9) < ms) return true; last[k] = n; return false }
export const sfx: Record<string, (p?: number) => void> = {
  clack: (p = 5) => { if (soon('clack', 45)) return; const v = Math.min(0.7, 0.15 + p * 0.03), f = 1500 + Math.random() * 900; tone(f, f * 0.55, 0.09, v, 'square'); tone(f * 2.76, f * 1.6, 0.13, v * 0.4); hiss(3200, 1.2, 0.06, v); if (p > 7) tone(150, 55, 0.16, v, 'sine') },
  cut: (p = 3) => { if (soon('cut', 60)) return; hiss(5200, 2, 0.09, Math.min(0.4, 0.08 + p * 0.025), 'bandpass', 2200); tone(900 + Math.random() * 300, 300, 0.07, 0.12, 'sawtooth') },
  clink: () => { if (soon('clink', 60)) return; const f = 2600 + Math.random() * 1400; tone(f, f * 0.92, 0.24, 0.2); tone(f * 1.52, f * 1.4, 0.17, 0.1) },
  boom: () => { if (soon('boom', 70)) return; tone(140, 32, 0.4, 0.7, 'sine'); hiss(900, 0.6, 0.38, 0.55, 'lowpass', 120) },
  shoot: () => { if (soon('shoot', 60)) return; hiss(1800, 1.4, 0.1, 0.25, 'bandpass', 600); tone(420, 160, 0.08, 0.16, 'square') },
  zap: () => { if (soon('zap', 80)) return; tone(1800, 220, 0.13, 0.2, 'sawtooth'); hiss(4000, 3, 0.12, 0.2) },
  dash: () => { hiss(700, 1.2, 0.2, 0.35, 'bandpass', 3200) },
  special: () => { tone(220, 880, 0.35, 0.3, 'sawtooth'); tone(330, 1320, 0.35, 0.22, 'square'); hiss(600, 0.8, 0.4, 0.3, 'bandpass', 5000) },
  launch: () => { for (let i = 0; i < 12; i++) hiss(2400 + i * 160, 5, 0.03, 0.4, 'bandpass', 2400, i * 0.016); tone(200, 1200, 0.28, 0.25, 'sawtooth', 0.12) },
  out: () => { tone(900, 120, 0.7, 0.35, 'triangle'); hiss(2400, 0.7, 0.5, 0.3, 'bandpass', 300); tone(110, 40, 0.5, 0.5, 'sine', 0.05) },
  bounce: () => { if (soon('bounce', 90)) return; tone(300, 620, 0.12, 0.28, 'square') },
  rim: (p = 4) => { if (soon('rim', 90)) return; tone(520, 240, 0.09, Math.min(0.3, p * 0.03)); hiss(1400, 1, 0.06, 0.16) },
  win: () => [523, 659, 784, 1047].forEach((f, i) => { tone(f, f, 0.22, 0.24, 'square', i * 0.11); tone(f / 2, f / 2, 0.25, 0.2, 'triangle', i * 0.11) }),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.97, 0.3, 0.22, 'triangle', i * 0.17)),
  tap: () => tone(700, 480, 0.05, 0.12, 'square'),
  equip: () => { tone(420, 380, 0.05, 0.2, 'square'); tone(900, 860, 0.09, 0.16, 'square', 0.05) },
  coin: () => { tone(1180, 1180, 0.07, 0.16, 'square'); tone(1760, 1760, 0.18, 0.16, 'square', 0.06) },
  up: () => [440, 587, 740, 880].forEach((f, i) => tone(f, f, 0.09, 0.18, 'square', i * 0.05)),
  rattle: () => { for (let i = 0; i < 5; i++) hiss(2600, 3, 0.03, 0.22, 'bandpass', 2000, i * 0.06) },
  open: (r = 0) => { hiss(900, 1, 0.16, 0.4, 'bandpass', 3000); [523, 659, 784, 988, 1175, 1568].slice(0, 2 + r * 1.4).forEach((f, i) => tone(f, f, 0.26, 0.2, 'square', 0.06 + i * 0.075)) },
  no: () => tone(190, 150, 0.13, 0.22, 'square'),
}
/** The whir of spinning tops during a fight; 0 stops it. */
export function whir(level: number) {
  if (!ac) return
  if (!hum) { if (level <= 0) return; const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; o.connect(f).connect(g).connect(out); o.start(); hum = { g, o, f } }
  hum.g.gain.setTargetAtTime(level > 0 ? 0.035 : 0, ac.currentTime, 0.08); hum.o.frequency.setTargetAtTime(48 + level * 90, ac.currentTime, 0.08)
}
const MAP: Record<string, (e: number[]) => void> = { cut: (e) => e[2] > 0.7 && sfx.cut(e[2]), body: (e) => sfx.clack(e[2]), clink: () => sfx.clink(), boom: () => sfx.boom(), shoot: () => sfx.shoot(), zap: () => sfx.zap(), dash: () => sfx.dash(), special: () => sfx.special(), launch: () => sfx.launch(), out: () => sfx.out(), post: () => sfx.bounce(), rim: (e) => sfx.rim(e[2]), slam: () => sfx.boom(), punch: () => sfx.boom(), pulse: () => sfx.zap(), throw: () => sfx.dash(), jet: () => sfx.dash(), freeze: () => sfx.clink(), rail: () => sfx.dash(), land: () => sfx.clack(9) }
export const playEvents = (ev: (string | number)[][]) => { for (const [k, ...n] of ev) MAP[k as string]?.(n as number[]) }
