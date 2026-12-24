// Canvas painting: skin patterns, emblems and floors. No image files anywhere in the game.
import * as THREE from 'three'
import type { Skin, Pattern } from '../../shared/looks.ts'

type G = CanvasRenderingContext2D
const TAU = Math.PI * 2
export const canvas = (w: number, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const }
export function rand(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

const patterns: Record<Pattern, (g: G, S: number, col: string, base: string) => void> = {
  none: () => {},
  split: (g, S) => { for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(S / 2, S / 2); g.arc(S / 2, S / 2, S, (i * TAU) / 3, (i * TAU) / 3 + TAU / 6); g.fill() } },
  stripes: (g, S) => { for (let i = 0; i < 8; i++) { g.beginPath(); const a = (i * TAU) / 8; g.moveTo(S / 2, S / 2); g.arc(S / 2, S / 2, S, a, a + 0.24); g.fill() } },
  flames: (g, S, col) => {
    // Licks of fire running outwards from the middle, all leaning the same way.
    for (const [n, len, tint] of [[9, 0.5, col], [9, 0.36, '#ffd23a']] as const) { g.fillStyle = tint; for (let i = 0; i < n; i++) { g.save(); g.translate(S / 2, S / 2); g.rotate((i * TAU) / n); g.beginPath(); g.moveTo(S * 0.1, -S * 0.09); g.bezierCurveTo(S * len * 0.6, -S * 0.12, S * len * 0.7, S * 0.02, S * len * 0.98, S * 0.09); g.bezierCurveTo(S * len * 0.7, S * 0.09, S * len * 0.5, S * 0.04, S * 0.1, S * 0.09); g.fill(); g.restore() } }
  },
  camo: (g, S, _c, base) => { const r = rand(7); for (let i = 0; i < 30; i++) { g.globalAlpha = i % 3 ? 1 : 0.55; g.beginPath(); const x = r() * S, y = r() * S, q = S * (0.05 + r() * 0.06); for (let k = 0; k <= 8; k++) { const a = (k / 8) * TAU, d = q * (0.6 + r() * 0.8); g.lineTo(x + Math.cos(a) * d * 1.6, y + Math.sin(a) * d) } g.fill() } g.globalAlpha = 1; void base },
  dots: (g, S) => { for (let ring = 1; ring < 5; ring++) for (let i = 0; i < ring * 6; i++) { const a = (i / (ring * 6)) * TAU + ring * 0.3, d = ring * S * 0.105; g.beginPath(); g.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, S * 0.026, 0, TAU); g.fill() } },
  marble: (g, S) => { const r = rand(3); for (let i = 0; i < 9; i++) { g.beginPath(); const a = r() * TAU, d = S * (0.15 + r() * 0.3); const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, q = S * (0.05 + r() * 0.08); g.moveTo(x + q * 1.6, y); for (let k = 1; k <= 10; k++) { const b = (k / 10) * TAU, e = q * (0.7 + r() * 0.9); g.quadraticCurveTo(x + Math.cos(b - 0.3) * e * 1.5, y + Math.sin(b - 0.3) * e * 1.5, x + Math.cos(b) * e * 1.3, y + Math.sin(b) * e) } g.fill() } },
  hex: (g, S, col) => { g.strokeStyle = col; g.lineWidth = S * 0.012; const q = S * 0.055; for (let y = -1; y < 13; y++) for (let x = -1; x < 12; x++) { const cx = (x + (y % 2) / 2) * q * 1.732, cy = y * q * 1.5; g.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + TAU / 12; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q) } g.closePath(); (x * 7 + y * 3) % 5 === 0 ? g.fill() : g.stroke() } },
  checker: (g, S) => { for (let ring = 0; ring < 8; ring++) for (let i = 0; i < 24; i++) if ((ring + i) % 2) { g.beginPath(); g.arc(S / 2, S / 2, S * (0.07 * ring + 0.07), (i / 24) * TAU, ((i + 1) / 24) * TAU); g.arc(S / 2, S / 2, S * 0.07 * ring, ((i + 1) / 24) * TAU, (i / 24) * TAU, true); g.fill() } },
  scales: (g, S, col, base) => { const q = S * 0.05; for (let y = 22; y >= 0; y--) for (let x = 0; x < 22; x++) { const cx = (x + (y % 2) / 2) * q, cy = y * q; g.beginPath(); g.arc(cx, cy, q * 0.62, 0, TAU); g.fillStyle = col; g.fill(); g.beginPath(); g.arc(cx, cy - q * 0.12, q * 0.52, 0, TAU); g.fillStyle = base; g.fill() } },
  bolts: (g, S) => { for (let i = 0; i < 5; i++) { g.save(); g.translate(S / 2, S / 2); g.rotate((i * TAU) / 5); g.beginPath(); for (const [x, y] of [[0.16, -0.05], [0.33, -0.035], [0.3, 0.012], [0.5, 0.02], [0.24, 0.075], [0.29, 0.02], [0.14, 0.03]]) g.lineTo(x * S, y * S); g.fill(); g.restore() } },
  tiger: (g, S) => { for (let i = 0; i < 18; i++) { g.save(); g.translate(S / 2, S / 2); g.rotate((i / 18) * TAU + (i % 3) * 0.06); g.beginPath(); const a = S * (0.17 + (i % 2) * 0.09); g.moveTo(S * 0.52, -S * 0.026); g.quadraticCurveTo(S * 0.36, -S * 0.03, a, S * 0.018); g.quadraticCurveTo(S * 0.38, S * 0.025, S * 0.52, S * 0.034); g.fill(); g.restore() } },
  stars: (g, S, col) => { const r = rand(11); const h = g.createRadialGradient(S * 0.4, S * 0.4, 0, S / 2, S / 2, S * 0.5); h.addColorStop(0, 'rgba(255,95,208,.75)'); h.addColorStop(0.55, 'rgba(90,60,220,.45)'); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(0, 0, S, S); g.fillStyle = col; for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(r() * S, r() * S, S * (0.002 + r() * r() * 0.009), 0, TAU); g.fill() } },
  circuit: (g, S, col) => { g.strokeStyle = col; g.lineWidth = S * 0.01; const r = rand(5); for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, d1 = S * 0.2, d2 = S * (0.3 + r() * 0.14), b = a + (r() - 0.5) * 0.18; const p = (q: number, d: number) => [S / 2 + Math.cos(q) * d, S / 2 + Math.sin(q) * d] as const; g.beginPath(); g.moveTo(...p(a, d1)); g.lineTo(...p(a, (d1 + d2) / 2)); g.lineTo(...p(b, d2)); g.stroke(); g.beginPath(); g.arc(...p(b, d2), S * 0.012, 0, TAU); g.fill() } },
  cracks: (g, S, col) => { g.strokeStyle = col; g.lineCap = 'round'; const r = rand(9); for (let i = 0; i < 9; i++) { let a = (i / 9) * TAU, x = S / 2 + Math.cos(a) * S * 0.14, y = S / 2 + Math.sin(a) * S * 0.14; for (let k = 0; k < 6; k++) { const na = a + (r() - 0.5) * 1.3, l = S * 0.065, nx = x + Math.cos(na) * l, ny = y + Math.sin(na) * l; g.lineWidth = S * (0.017 - k * 0.002); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); if (r() < 0.5) { g.lineWidth = S * 0.006; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(na + 1) * l * 0.9, y + Math.sin(na + 1) * l * 0.9); g.stroke() } x = nx; y = ny } void a } },
  drip: (g, S) => { const r = rand(4); g.beginPath(); g.arc(S / 2, S / 2, S * 0.27, 0, TAU); g.fill(); for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU, l = S * (0.3 + r() * 0.16), w = S * 0.022; g.save(); g.translate(S / 2, S / 2); g.rotate(a); g.fillRect(S * 0.2, -w, l - S * 0.2, w * 2); g.beginPath(); g.arc(l, 0, w * 1.35, 0, TAU); g.fill(); g.restore() } },
  rings: (g, S, col) => { g.strokeStyle = col; for (let i = 1; i < 5; i++) { g.lineWidth = S * (0.008 + i * 0.003); g.beginPath(); g.arc(S / 2, S / 2, S * (0.1 + i * 0.085), 0, TAU); g.stroke() } },
  brush: (g, S, col) => { g.strokeStyle = col; g.lineWidth = 1; const r = rand(2); for (let i = 0; i < 260; i++) { g.globalAlpha = 0.1 + r() * 0.3; const a = r() * TAU; g.beginPath(); g.arc(S / 2, S / 2, r() * S * 0.5, a, a + 0.4 + r() * 1.6); g.stroke() } g.globalAlpha = 1 },
}
const cache = new Map<string, THREE.CanvasTexture>()
/** The skin as a top-down picture; the frame's own outline cuts it out. */
export function skinTexture(id: string, s: Skin): THREE.CanvasTexture {
  let t = cache.get(id)
  if (t) return t
  const S = 512, [c, g] = canvas(S)
  g.fillStyle = s.a; g.fillRect(0, 0, S, S)
  g.fillStyle = s.b
  patterns[s.p](g, S, s.b, s.a)
  t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  // Extruded shapes use their own coordinates (-1..1) as texture coordinates.
  t.repeat.set(0.48, 0.48); t.offset.set(0.5, 0.5); t.anisotropy = 4
  cache.set(id, t)
  return t
}

// ---- emblems: drawn around 0,0 in a box from -1 to 1, y down ----
const poly = (g: G, pts: number[][]) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.closePath(); g.fill() }
const disc = (g: G, x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
const mirror = (g: G, f: () => void) => { f(); g.save(); g.scale(-1, 1); f(); g.restore() }
const starPts = (n: number, a: number, b: number) => Array.from({ length: n * 2 }, (_, i) => { const t = (i / (n * 2)) * TAU - TAU / 4, r = i % 2 ? b : a; return [Math.cos(t) * r, Math.sin(t) * r] })
const cut = (g: G, f: () => void) => { g.save(); g.globalCompositeOperation = 'destination-out'; f(); g.restore() }
const EMBLEM: Record<string, (g: G) => void> = {
  bolt: (g) => poly(g, [[0.2, -0.85], [-0.5, 0.12], [-0.06, 0.12], [-0.22, 0.85], [0.5, -0.2], [0.06, -0.2]]),
  star: (g) => poly(g, starPts(5, 0.86, 0.36)),
  flame: (g) => { g.beginPath(); g.moveTo(0.05, -0.88); g.bezierCurveTo(0.15, -0.4, 0.62, -0.2, 0.56, 0.32); g.bezierCurveTo(0.5, 0.75, 0.2, 0.82, 0, 0.82); g.bezierCurveTo(-0.3, 0.82, -0.6, 0.6, -0.56, 0.2); g.bezierCurveTo(-0.53, -0.1, -0.35, -0.2, -0.32, -0.45); g.bezierCurveTo(-0.15, -0.3, -0.1, -0.2, -0.08, -0.08); g.bezierCurveTo(0.08, -0.3, 0.1, -0.6, 0.05, -0.88); g.fill(); cut(g, () => { g.beginPath(); g.moveTo(0.04, 0.08); g.bezierCurveTo(0.35, 0.35, 0.22, 0.68, 0, 0.68); g.bezierCurveTo(-0.25, 0.68, -0.28, 0.4, 0.04, 0.08); g.fill() }) },
  wave: (g) => { g.beginPath(); g.moveTo(-0.85, 0.5); g.bezierCurveTo(-0.7, -0.5, 0.1, -0.9, 0.62, -0.35); g.bezierCurveTo(0.3, -0.45, 0.02, -0.25, 0.12, 0.05); g.bezierCurveTo(0.2, 0.3, 0.6, 0.35, 0.85, 0.2); g.bezierCurveTo(0.7, 0.75, -0.3, 0.85, -0.85, 0.5); g.fill() },
  fang: (g) => mirror(g, () => { poly(g, [[0.04, -0.5], [0.72, -0.62], [0.6, -0.2], [0.42, 0.75], [0.2, -0.12]]) }),
  eye: (g) => { g.beginPath(); g.moveTo(-0.88, 0); g.quadraticCurveTo(0, -0.95, 0.88, 0); g.quadraticCurveTo(0, 0.95, -0.88, 0); g.fill(); cut(g, () => disc(g, 0, 0, 0.36)); poly(g, [[0, -0.34], [0.1, 0], [0, 0.34], [-0.1, 0]]) },
  arrow: (g) => { for (const y of [-0.45, 0.05, 0.55]) poly(g, [[0, y - 0.38], [0.66, y + 0.16], [0.66, y + 0.36], [0, y - 0.1], [-0.66, y + 0.36], [-0.66, y + 0.16]]) },
  cross: (g) => { for (const a of [0, 1, 2, 3]) { g.save(); g.rotate((a * TAU) / 4); poly(g, [[-0.1, 0], [-0.34, -0.8], [0.34, -0.8], [0.1, 0]]); g.restore() } },
  skull: (g) => { disc(g, 0, -0.16, 0.62); g.fillRect(-0.34, 0.2, 0.68, 0.55); cut(g, () => { disc(g, -0.25, -0.08, 0.18); disc(g, 0.25, -0.08, 0.18); poly(g, [[0, 0.12], [0.09, 0.32], [-0.09, 0.32]]); for (const x of [-0.17, 0, 0.17]) g.fillRect(x - 0.025, 0.5, 0.05, 0.3) }) },
  crown: (g) => { poly(g, [[-0.78, 0.35], [-0.86, -0.42], [-0.4, -0.02], [0, -0.72], [0.4, -0.02], [0.86, -0.42], [0.78, 0.35]]); g.fillRect(-0.78, 0.46, 1.56, 0.2) },
  snake: (g) => { g.lineWidth = 0.24; g.lineCap = 'round'; g.beginPath(); g.moveTo(0.5, 0.72); g.bezierCurveTo(-0.9, 0.85, -0.7, 0.15, 0, 0.12); g.bezierCurveTo(0.75, 0.08, 0.6, -0.5, 0, -0.42); g.stroke(); poly(g, [[0.12, -0.72], [-0.3, -0.76], [-0.62, -0.42], [-0.3, -0.16], [0.12, -0.2]]); cut(g, () => disc(g, -0.22, -0.52, 0.07)) },
  paw: (g) => { g.beginPath(); g.ellipse(0, 0.32, 0.46, 0.38, 0, 0, TAU); g.fill(); for (const [x, y] of [[-0.58, -0.08], [-0.22, -0.48], [0.22, -0.48], [0.58, -0.08]]) { g.beginPath(); g.ellipse(x, y, 0.17, 0.24, x * 0.5, 0, TAU); g.fill() } },
  moon: (g) => { disc(g, 0, 0, 0.8); cut(g, () => disc(g, 0.34, -0.16, 0.68)); g.save(); g.translate(0.4, -0.1); g.scale(0.3, 0.3); poly(g, starPts(5, 0.9, 0.38)); g.restore() },
  sun: (g) => { poly(g, starPts(12, 0.9, 0.58)); cut(g, () => disc(g, 0, 0, 0.46)); disc(g, 0, 0, 0.36) },
  sword: (g) => { for (const s of [1, -1]) { g.save(); g.scale(s, 1); g.rotate(TAU / 8); poly(g, [[-0.09, 0.42], [-0.09, -0.75], [0, -0.92], [0.09, -0.75], [0.09, 0.42]]); g.fillRect(-0.28, 0.42, 0.56, 0.12); g.fillRect(-0.06, 0.52, 0.12, 0.34); g.restore() } },
  wing: (g) => mirror(g, () => { for (let i = 0; i < 4; i++) { g.save(); g.translate(0.08, -0.05 + i * 0.17); g.rotate(-0.62 + i * 0.26); g.beginPath(); g.moveTo(0, -0.1); g.quadraticCurveTo(0.6, -0.22, 0.9 - i * 0.14, 0); g.quadraticCurveTo(0.4, 0.12, 0, 0.08); g.fill(); g.restore() } }),
  shark: (g) => { g.beginPath(); g.moveTo(-0.55, 0.42); g.bezierCurveTo(-0.35, -0.3, 0.0, -0.8, 0.52, -0.86); g.bezierCurveTo(0.24, -0.35, 0.3, 0.1, 0.52, 0.42); g.closePath(); g.fill(); g.lineWidth = 0.13; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.86, 0.68); g.quadraticCurveTo(-0.6, 0.5, -0.3, 0.68); g.quadraticCurveTo(0, 0.86, 0.3, 0.68); g.quadraticCurveTo(0.6, 0.5, 0.86, 0.68); g.stroke() },
  bull: (g) => { mirror(g, () => { g.beginPath(); g.moveTo(0.2, -0.3); g.bezierCurveTo(0.6, -0.25, 0.72, -0.5, 0.66, -0.88); g.bezierCurveTo(1.0, -0.4, 0.75, 0.05, 0.3, 0.06); g.fill() }); poly(g, [[-0.4, -0.28], [0.4, -0.28], [0.3, 0.35], [0.2, 0.75], [-0.2, 0.75], [-0.3, 0.35]]); cut(g, () => { disc(g, -0.09, 0.56, 0.06); disc(g, 0.09, 0.56, 0.06); poly(g, [[-0.32, -0.05], [-0.1, 0.06], [-0.28, 0.12]]); poly(g, [[0.32, -0.05], [0.1, 0.06], [0.28, 0.12]]) }) },
  dragon: (g) => { poly(g, [[-0.9, -0.05], [-0.42, -0.36], [-0.2, -0.88], [-0.02, -0.46], [0.4, -0.78], [0.3, -0.36], [0.86, -0.34], [0.46, -0.02], [0.8, 0.3], [0.36, 0.26], [0.42, 0.82], [0.02, 0.4], [-0.3, 0.3], [-0.72, 0.42], [-0.5, 0.2], [-0.86, 0.16], [-0.4, 0.06]]); cut(g, () => poly(g, [[-0.28, -0.18], [-0.02, -0.26], [-0.08, -0.06]])) },
  wolf: (g) => { mirror(g, () => poly(g, [[0, -0.34], [0.3, -0.4], [0.62, -0.88], [0.74, -0.1], [0.62, 0.16], [0.78, 0.3], [0.36, 0.42], [0.16, 0.82], [0, 0.88]])); cut(g, () => { mirror(g, () => poly(g, [[0.16, 0.06], [0.5, -0.12], [0.4, 0.14]])); poly(g, [[-0.12, 0.56], [0.12, 0.56], [0, 0.72]]) }) },
  scorpion: (g) => { g.lineWidth = 0.13; g.lineCap = 'round'; mirror(g, () => { for (const y of [-0.02, 0.2, 0.42]) { g.beginPath(); g.moveTo(0.15, y); g.lineTo(0.52, y - 0.06); g.lineTo(0.68, y + 0.16); g.stroke() } g.beginPath(); g.moveTo(0.15, 0.5); g.quadraticCurveTo(0.6, 0.62, 0.42, 0.86); g.stroke() }); g.beginPath(); g.ellipse(0, 0.25, 0.22, 0.42, 0, 0, TAU); g.fill(); g.lineWidth = 0.17; g.beginPath(); g.moveTo(0, -0.1); g.bezierCurveTo(-0.5, -0.4, -0.3, -0.9, 0.16, -0.76); g.stroke(); poly(g, [[0.12, -0.92], [0.5, -0.6], [0.1, -0.6]]) },
  spider: (g) => { g.lineWidth = 0.09; g.lineCap = 'round'; mirror(g, () => { for (const [a, b, c, d] of [[0.42, -0.62, 0.5, -0.9], [0.62, -0.28, 0.9, -0.36], [0.62, 0.2, 0.9, 0.42], [0.44, 0.5, 0.52, 0.9]]) { g.beginPath(); g.moveTo(0.1, 0); g.lineTo(a, b); g.lineTo(c, d); g.stroke() } }); disc(g, 0, 0.26, 0.3); disc(g, 0, -0.16, 0.19) },
  atom: (g) => { g.lineWidth = 0.09; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(0, 0, 0.88, 0.32, (i * TAU) / 6, 0, TAU); g.stroke() } disc(g, 0, 0, 0.17) },
  phoenix: (g) => { mirror(g, () => { for (let i = 0; i < 5; i++) { g.save(); g.translate(0.05, 0); g.rotate(-1.15 + i * 0.3); g.beginPath(); g.moveTo(0, -0.08); g.quadraticCurveTo(0.5, -0.2, 0.92 - i * 0.09, -0.06); g.quadraticCurveTo(0.45, 0.06, 0, 0.09); g.fill(); g.restore() } poly(g, [[0, 0.1], [0.12, 0.3], [0.34, 0.86], [0.06, 0.6], [0, 0.92]]) }); disc(g, 0, -0.32, 0.14); poly(g, [[0, -0.86], [0.09, -0.4], [-0.09, -0.4]]) },
  infinity: (g) => { g.lineWidth = 0.22; g.beginPath(); for (let i = 0; i <= 60; i++) { const t = (i / 60) * TAU, d = 1 + Math.sin(t) ** 2; g.lineTo((0.8 * Math.cos(t)) / d, (0.95 * Math.sin(t) * Math.cos(t)) / d) } g.closePath(); g.stroke() },
  third: (g) => { poly(g, [[0, -0.92], [0.86, 0.58], [-0.86, 0.58]]); cut(g, () => { g.beginPath(); g.moveTo(-0.46, 0.14); g.quadraticCurveTo(0, -0.32, 0.46, 0.14); g.quadraticCurveTo(0, 0.52, -0.46, 0.14); g.fill() }); disc(g, 0, 0.12, 0.14); for (let i = -2; i <= 2; i++) g.fillRect(i * 0.28 - 0.04, 0.68, 0.08, 0.2) },
}
export function drawEmblem(g: G, id: string, x: number, y: number, r: number, color: string) {
  const [c, q] = canvas(Math.ceil(r * 2.4))
  q.translate(c.width / 2, c.height / 2); q.scale(r, r); q.fillStyle = q.strokeStyle = color
  EMBLEM[id]?.(q)
  g.drawImage(c, x - c.width / 2, y - c.height / 2)
}
const emCache = new Map<string, THREE.CanvasTexture>()
export function emblemTexture(id: string, bg: string, fg: string, edge: string) {
  const key = [id, bg, fg, edge].join()
  let t = emCache.get(key)
  if (t) return t
  const S = 256, [c, g] = canvas(S)
  g.fillStyle = bg; g.fillRect(0, 0, S, S)
  g.strokeStyle = edge; g.lineWidth = S * 0.05; g.beginPath(); g.arc(S / 2, S / 2, S * 0.45, 0, TAU); g.stroke()
  drawEmblem(g, id, S / 2, S / 2, S * 0.33, fg)
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  emCache.set(key, t)
  return t
}

/** The symbol on each chip, as SVG paths in a 24 by 24 box. "f" is filled, "s" is drawn as a line. */
const CHIP_ART: Record<string, { f?: string; s?: string }> = {
  opener: { s: 'M12 3v11M12 19v1.5' }, last: { s: 'M4 4v16h16', f: 'M20 4l-9 3 6 6z' },
  crit: { s: 'M4 4h16v16H4z', f: 'M8 6.5a1.7 1.7 0 1 0 .1 0zM16 6.5a1.7 1.7 0 1 0 .1 0zM12 10.3a1.7 1.7 0 1 0 .1 0zM8 14.200a1.700 1.700 0 1 0 .1 0zM16 14.200a1.700 1.700 0 1 0 .1 0z' },
  straw: { s: 'M5 9l2 12h8l2-12zM11 9l3-6h5' }, burr: { s: 'M12 2v20M2 12h20M5 5l14 14M19 5L5 19' },
  winder: { s: 'M12 22V11', f: 'M12 11C3 14 1 3 6 3s6 8 6 8 1-8 6-8 3 11-6 8z' }, rail: { s: 'M3 5a15 15 0 0 1 0 14M9 12h12M13 7l-5 5 5 5' },
  counter: { s: 'M4 4l16 16M20 4L4 20M3 16l5 5M21 16l-5 5' }, ramp: { f: 'M13 3l9 9-9 9v-6H2V9h11z' },
  spare: { s: 'M12 4v16M4 12h16' }, gasket: { s: 'M12 2.500a9.500 9.500 0 1 0 .1 0zM12 8.500a3.500 3.500 0 1 0 .1 0z' }, deflect: { f: 'M12 2l9 3v7c0 5-4 8-9 10-5-2-9-5-9-10V5z' },
  rhythm: { s: 'M4 20v-5M9.500 20v-9M15 20V8M20.500 20V3' }, wire: { f: 'M14 1L4 14h7l-2 9 11-14h-7z' }, hot: { f: 'M12 1c1 6 8 8 8 14a8 8 0 0 1-16 0c0-3 2-5 3-7 1 2 2 3 3 3 1-3 0-6 2-10z' },
  charged: { s: 'M2.500 7h16v10h-16zM22 10v4', f: 'M5 9.500h6v5H5z' }, tank: { f: 'M2 5h4v14H2zM8 5h4v14H8zM14 5h4v14h-4zM20 5h3v14h-3z' },
  lead: { f: 'M8 8h8l5 13H3z', s: 'M12 8a2.500 2.500 0 1 1 .1 0' }, hollow: { s: 'M20 3C9 4 5 10 5 17M20 3c0 9-6 13-13 13M3 22l5-9' },
  swing: { s: 'M3 12h18M7 7l-5 5 5 5M17 7l5 5-5 5' }, oil: { f: 'M12 1c4 6 7 9 7 14a7 7 0 0 1-14 0c0-5 3-8 7-14z' }, paint: { s: 'M4 4h14v6H4zM18 7h4v6H12v3', f: 'M10 16h4v7h-4z' },
  haul: { s: 'M12 2.500a9.500 9.500 0 1 0 .1 0zM12 7v5.500l4 2.500' }, cliff: { f: 'M1 9h10v14H1z', s: 'M20 20C22 10 19 5 13 5M17 1l-4 4 4 4' },
  amp: { f: 'M2 9h5l6-6v18l-6-6H2z', s: 'M17 8a6 6 0 0 1 0 8M20 4.500a11 11 0 0 1 0 15' }, magpie: { s: 'M12 2.500a9.500 9.500 0 1 0 .1 0z', f: 'M12 6l1.800 3.900 4.200.500-3.100 2.900.800 4.200L12 15.400l-3.700 2.100.800-4.200L6 10.400l4.200-.500z' },
}
const chipCache = new Map<string, THREE.CanvasTexture>()
export function chipTexture(id: string) {
  let t = chipCache.get(id)
  if (t) return t
  const [c, g] = canvas(192), a = CHIP_ART[id]
  g.translate(24, 24); g.scale(6, 6); g.fillStyle = g.strokeStyle = '#17202b'; g.lineWidth = 3; g.lineJoin = 'round'; g.lineCap = 'round'
  if (a?.f) g.fill(new Path2D(a.f)); if (a?.s) g.stroke(new Path2D(a.s))
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; chipCache.set(id, t)
  return t
}
