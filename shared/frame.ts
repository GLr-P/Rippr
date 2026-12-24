// What the screen needs to know about a fight at one moment. The same thing is drawn offline and online.
import type { World, Ev } from './sim.ts'

export const FL = { loose: 1, stun: 2, chill: 4, poison: 8, burn: 16, bleed: 32, tar: 64, ghost: 128, guard: 256, haste: 512, held: 1024, dash: 2048, out: 4096 }
export interface TopF { x: number; y: number; z: number; vx: number; vy: number; hp: number; max: number; a: number; dash: number; dashes: number; meter: number; size: number; reach: number; n: number; fl: number }
export interface EntF { id: number; k: string; o: number; x: number; y: number; z: number; a: number; r: number; t: number; left: number }
export interface Frame { t: number; tops: [TopF, TopF]; ents: EntF[] }

export function snap(w: World): Frame {
  const top = (i: number): TopF => {
    const t = w.tops[i]
    const fl = (t.loose > 0 ? 1 : 0) | (t.stun > 0 ? 2 : 0) | (t.chill > 0.05 ? 4 : 0) | (t.poisonT > 0 ? 8 : 0) | (t.burnT > 0 ? 16 : 0) | (t.bleedT > 0 ? 32 : 0) | (t.tar > 0 ? 64 : 0) | (t.ghost > 0 ? 128 : 0) | (t.guard > 0 ? 256 : 0) | (t.haste > 0 ? 512 : 0) | (t.held > 0 ? 1024 : 0) | (t.dashT > 0 ? 2048 : 0) | (t.out ? 4096 : 0)
    return { x: t.x, y: t.y, z: t.z, vx: t.vx, vy: t.vy, hp: t.hp, max: t.max, a: t.a, dash: t.dash, dashes: t.s.dashes, meter: t.meter, size: t.size, reach: t.reach, n: t.n, fl }
  }
  return { t: w.t, tops: [top(0), top(1)], ents: w.ents.map((e) => ({ id: e.id, k: e.k, o: e.o, x: e.x, y: e.y, z: e.z, a: e.a, r: e.r, t: e.t, left: e.life - e.t })) }
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k
const turn = (a: number, b: number, k: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k }
/** A moment between two frames. */
export function between(a: Frame, b: Frame, k: number): Frame {
  const top = (i: 0 | 1): TopF => {
    const p = a.tops[i], q = b.tops[i]
    if (Math.hypot(p.x - q.x, p.y - q.y) > 4) return k < 0.5 ? p : q
    return { ...q, x: mix(p.x, q.x, k), y: mix(p.y, q.y, k), z: mix(p.z, q.z, k), a: turn(p.a, q.a, k), hp: mix(p.hp, q.hp, k), meter: mix(p.meter, q.meter, k), dash: mix(p.dash, q.dash, k), size: mix(p.size, q.size, k) }
  }
  const old = new Map(a.ents.map((e) => [e.id, e]))
  return { t: mix(a.t, b.t, k), tops: [top(0), top(1)], ents: b.ents.map((q) => { const p = old.get(q.id); return p ? { ...q, x: mix(p.x, q.x, k), y: mix(p.y, q.y, k), z: mix(p.z, q.z, k), a: turn(p.a, q.a, k) } : q }) }
}

// ---- online: frames as short number lists ----
const r2 = (n: number) => Math.round(n * 100) / 100
export type Packed = [number, number[], number[], (string | number)[][], Ev[]]
export function pack(f: Frame, ev: Ev[]): Packed {
  const t = (q: TopF) => [q.x, q.y, q.z, q.vx, q.vy, q.hp, q.max, q.a % (Math.PI * 2), q.dash, q.dashes, q.meter, q.size, q.reach, q.n, q.fl].map(r2)
  return [r2(f.t), t(f.tops[0]), t(f.tops[1]), f.ents.map((e) => [e.id, e.k, e.o, r2(e.x), r2(e.y), r2(e.z), r2(e.a), r2(e.r), r2(e.t), r2(Math.min(e.left, 99))]), ev.map((e) => e.map((v) => (typeof v === 'number' ? r2(v) : v)) as Ev)]
}
export function unpack(p: Packed): { f: Frame; ev: Ev[] } {
  const t = (n: number[]): TopF => ({ x: n[0], y: n[1], z: n[2], vx: n[3], vy: n[4], hp: n[5], max: n[6], a: n[7], dash: n[8], dashes: n[9], meter: n[10], size: n[11], reach: n[12], n: n[13], fl: n[14] })
  return { f: { t: p[0], tops: [t(p[1]), t(p[2])], ents: p[3].map((e) => ({ id: e[0] as number, k: e[1] as string, o: e[2] as number, x: e[3] as number, y: e[4] as number, z: e[5] as number, a: e[6] as number, r: e[7] as number, t: e[8] as number, left: e[9] as number })) }, ev: p[4] }
}
