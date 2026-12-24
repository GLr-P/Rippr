// What stands around each bowl: a garage, an arcade, a rink... Everything is merged into a few meshes, so a whole place costs about five draws.
import * as THREE from 'three'
import { rand } from './paint.ts'

const TAU = Math.PI * 2, FLOOR = -0.75
type V3 = [number, number, number]

/** One growing list of triangles: positions, normals, colors, blinking. */
class Bin { p: number[] = []; n: number[] = []; c: number[] = []; f: number[] = [] }
const unit = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), UP = unit.attributes.position.array, UN = unit.attributes.normal.array
const pane = new THREE.PlaneGeometry(1, 1).toNonIndexed().attributes.position.array

/** Collects shapes. Solid ones are lit, glowing ones shine on their own, soft ones are light in the air or on the floor. */
class Kit {
  solid = new Bin(); glow = new Bin(); soft = new Bin()
  r: () => number
  private m = new THREE.Matrix4(); private w = new THREE.Matrix4(); private e = new THREE.Euler(); private c = new THREE.Color()
  constructor(seed: number) { this.r = rand(seed) }
  /** Everything after this is placed here, turned so its front (+z) looks at the bowl. */
  at(x: number, z: number, turn = 0, y = 0) { return this.flat(x, z, Math.atan2(-x, -z) + turn, y) }
  /** Same, with a fixed direction. */
  flat(x: number, z: number, turn = 0, y = 0) { this.m.makeRotationY(turn).setPosition(x, FLOOR + y, z); return this }
  private put(b: Bin, m: THREE.Matrix4, P: ArrayLike<number>, N: ArrayLike<number> | null, ix: ArrayLike<number> | null, sx: number, sy: number, sz: number, k: number, f: number) {
    const e = m.elements, c = this.c, n = ix ? ix.length : P.length / 3
    for (let i = 0; i < n; i++) {
      const j = (ix ? ix[i] : i) * 3, x = P[j] * sx, y = P[j + 1] * sy, z = P[j + 2] * sz
      b.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14])
      if (N && !k) { const u = N[j], v = N[j + 1], w = N[j + 2]; b.n.push(e[0] * u + e[4] * v + e[8] * w, e[1] * u + e[5] * v + e[9] * w, e[2] * u + e[6] * v + e[10] * w) }
      b.c.push(c.r, c.g, c.b); if (k) b.f.push(f)
    }
    return this
  }
  private paint(color: string, k: number) { this.c.set(color); if (k) this.c.multiplyScalar(k); return k ? this.glow : this.solid }
  /** k: 0 for a lit surface, more to glow. f: 0 steady, 0..1 slow blink, 1..2 rare flash. */
  add(g: THREE.BufferGeometry, color: string, k = 0, f = 0) { const b = this.paint(color, k); this.put(b, this.m, g.attributes.position.array, g.attributes.normal.array, g.index?.array ?? null, 1, 1, 1, k, f); g.dispose(); return this }
  box(p: V3, s: V3, color: string, k = 0, f = 0, rx = 0, ry = 0, rz = 0) { this.w.makeRotationFromEuler(this.e.set(rx, ry, rz, 'YZX')).setPosition(...p).premultiply(this.m); return this.put(this.paint(color, k), this.w, UP, UN, null, ...s, k, f) }
  /** A flat glowing rectangle, for windows. */
  pane(p: V3, w: number, h: number, ry: number, color: string, k: number) { this.w.makeRotationY(ry).setPosition(...p).premultiply(this.m); return this.put(this.paint(color, k), this.w, pane, null, null, w, h, 1, k, 0) }
  cyl(p: V3, r: number, h: number, color: string, k = 0, top = r, n = 14, side = false) { const g = new THREE.CylinderGeometry(top, r, h, n); if (side) g.rotateX(Math.PI / 2); return this.add(g.translate(...p), color, k) }
  tyre(p: V3, r = 0.75, side = false) { const g = new THREE.TorusGeometry(r, r * 0.36, 7, 16); if (!side) g.rotateX(Math.PI / 2); return this.add(g.translate(...p), '#24262b') }
  /** Light lying on the floor, fading out to its edge. */
  pool(x: number, z: number, r: number, color: string, k = 0.25, y = 0.03) {
    const c = this.c.set(color).multiplyScalar(k), v = new THREE.Vector3(), S = this.soft
    for (let i = 0; i < 24; i++) for (const [a, d] of [[0, 0], [i, 1], [i + 1, 1]]) { v.set(x + Math.cos((a / 24) * TAU) * r * d, y, z + Math.sin((a / 24) * TAU) * r * d).applyMatrix4(this.m); S.p.push(v.x, v.y, v.z); if (d) S.c.push(0, 0, 0); else S.c.push(c.r, c.g, c.b) }
    return this
  }
  /** A beam of light from a lamp, fading out on its way down. */
  beam(x: number, y: number, z: number, r: number, h: number, color: string, k = 0.12, rx = 0, rz = 0) {
    const c = this.c.set(color).multiplyScalar(k), v = new THREE.Vector3(), S = this.soft; this.w.makeRotationFromEuler(this.e.set(rx, 0, rz, 'YZX')).setPosition(x, y, z).premultiply(this.m)
    for (let i = 0; i < 20; i++) for (const [a, d] of [[i, 0], [i, 1], [i + 1, 1], [i, 0], [i + 1, 1], [i + 1, 0]]) { const q = d ? r : 0.15; v.set(Math.cos((a / 20) * TAU) * q, -h * d, Math.sin((a / 20) * TAU) * q).applyMatrix4(this.w); S.p.push(v.x, v.y, v.z); if (d) S.c.push(0, 0, 0); else S.c.push(c.r, c.g, c.b) }
    return this
  }
}

const pick = <T,>(k: Kit, a: T[]) => a[Math.floor(k.r() * a.length)]
/** Spots all round the bowl, close ones for wide screens and far ones for phones, which see more above and below. */
function round(k: Kit, n: number, near: number, far: number, put: (x: number, z: number, i: number) => void) {
  for (let i = 0; i < n; i++) { const a = ((i + 0.5 * k.r()) / n) * TAU, d = near + k.r() * (far - near); put(Math.cos(a) * d, Math.sin(a) * d, i) }
}

const PLACES: Record<string, (k: Kit) => void> = {
  classic(k) {
    // A garage at night: tool chests, tyres, a workbench and strip lights on stands.
    const chest = (x: number, z: number, c: string) => { k.at(x, z).box([0, 1.1, 0], [2.6, 1.9, 1.3], c); for (let i = 0; i < 4; i++) k.box([0, 0.45 + i * 0.43, 0.67], [2.3, 0.34, 0.06], '#30343d').box([0, 0.52 + i * 0.43, 0.73], [1.5, 0.05, 0.05], '#c9ced6'); k.box([0, 2.1, 0], [2.7, 0.1, 1.4], '#1b1d22').box([-0.6, 2.25, 0], [0.8, 0.25, 0.5], '#ffc21f').box([0.6, 2.2, 0.1], [0.9, 0.08, 0.12], '#c9ced6', 0, 0, 0, 0.5) }
    const tyres = (x: number, z: number, n: number) => { k.at(x, z); for (let i = 0; i < n; i++) k.tyre([(k.r() - 0.5) * 0.2, 0.28 + i * 0.52, (k.r() - 0.5) * 0.2]) }
    const lamp = (x: number, z: number, c: string) => { k.at(x, z).cyl([0, 0.06, 0], 0.5, 0.12, '#15161a').cyl([0, 1.7, 0], 0.05, 3.4, '#5a5f6a').box([0, 2.3, 0.1], [0.14, 2.4, 0.14], c, 5).pool(0, 0.6, 3.2, c, 0.16) }
    chest(-12.6, -6.6, '#c2262e'); chest(12.8, 5.4, '#2458c0'); tyres(12.2, -6.8, 4); tyres(13.9, -5.2, 2); tyres(14.4, -7.4, 3); tyres(-12.4, 6.4, 3); tyres(-14.2, 5.2, 1)
    lamp(-14.4, -3.6, '#2f9bff'); lamp(14.6, -2.6, '#ff6a1f'); lamp(-10.6, -10.8, '#ff6a1f'); lamp(10.4, -11, '#2f9bff'); lamp(13.4, 9.6, '#2f9bff'); lamp(-12.8, 9.8, '#ff6a1f')
    k.at(0, -13.6).box([0, 1.5, 0], [9, 0.2, 1.8], '#8a5a34').box([-4, 0.7, 0], [0.3, 1.5, 1.5], '#30343d').box([4, 0.7, 0], [0.3, 1.5, 1.5], '#30343d').box([-2.4, 1.9, 0], [1, 0.6, 0.8], '#2458c0').box([2.6, 1.8, 0.2], [0.5, 0.5, 0.5], '#c2262e').cyl([0.6, 1.85, 0], 0.25, 0.5, '#c9ced6').box([0, 3.2, -0.8], [8, 0.12, 0.12], '#2f9bff', 5)
    // The car somebody never finished, seen from above on a phone.
    k.flat(-3, -21.5, 0.25).box([0, 0.9, 0], [8.4, 0.9, 3.6], '#1f4a8f').box([-0.3, 1.7, 0], [4.2, 0.8, 3.1], '#0c0f16').box([4.25, 0.9, 1.2], [0.1, 0.25, 0.7], '#fff0c8', 6).box([4.25, 0.9, -1.2], [0.1, 0.25, 0.7], '#fff0c8', 6).box([-4.25, 0.9, 1.2], [0.1, 0.25, 0.7], '#ff2a1a', 5).box([-4.25, 0.9, -1.2], [0.1, 0.25, 0.7], '#ff2a1a', 5).pool(7.4, 0, 3.4, '#fff0c8', 0.2)
    chest(8, -20, '#30343d'); tyres(11, -18.5, 4); tyres(-13, -17, 3); tyres(6, 17.5, 3); tyres(8, 19, 2); chest(-7, 18.5, '#c2262e'); lamp(0, 21, '#2f9bff'); lamp(12, -24, '#ff6a1f'); lamp(-12, 23, '#ff6a1f'); chest(5, 26, '#2458c0')
  },
  bumpers(k) {
    // Rows of arcade machines, all switched on.
    const cs = ['#ff2fa0', '#18d0ff', '#ffd21f', '#7dff3a', '#a34aff', '#ff6a1f']
    const machine = (x: number, z: number, i: number) => {
      const c = cs[i % 6], d = cs[(i * 3 + 1) % 6]
      k.at(x, z, (k.r() - 0.5) * 0.16).box([0, 1.7, -0.3], [1.7, 3.4, 1.2], '#1b1530').box([-0.88, 1.7, -0.1], [0.08, 3.4, 1.6], c, 1.4).box([0.88, 1.7, -0.1], [0.08, 3.4, 1.6], c, 1.4).box([0, 3.2, 0.36], [1.6, 0.5, 0.2], d, 3.4, i % 3 === 0 ? 0.1 + k.r() * 0.8 : 0).box([0, 1.2, 0.55], [1.7, 0.14, 0.9], '#0d0a18', 0, 0, 0.18)
      k.box([0, 2.25, 0.34], [1.36, 1.1, 0.06], d, 0.5, 0, -0.25); for (let q = 0; q < 7; q++) k.box([(k.r() - 0.5) * 1.1, 1.9 + k.r() * 0.75, 0.44], [0.12 + k.r() * 0.25, 0.12, 0.05], pick(k, cs), 3.6, 0.05 + k.r() * 0.9, -0.25)
      for (let q = 0; q < 3; q++) k.cyl([-0.2 + q * 0.3, 1.34, 0.72], 0.08, 0.08, pick(k, cs), 3); k.cyl([-0.55, 1.42, 0.62], 0.04, 0.3, '#c9ced6').cyl([-0.55, 1.6, 0.62], 0.1, 0.12, '#ff2a3a', 2).pool(0, 1.6, 1.9, d, 0.2)
    }
    let i = 0
    for (const a of [2.62, 2.8, 2.98, 3.5, 3.68, 3.86, 4.04, 4.22, 4.4, 4.58, 4.86, 5.04, 5.22, 5.4, 5.58, 5.76, 6.4, 6.58, 6.76, 0.9, 1.12, 1.34, 1.58, 1.8, 2.02, 2.24]) machine(Math.cos(a) * 14, Math.sin(a) * 14, i++)
    for (const z of [-19.5, -25.5, 20, 26]) for (let x = -10; x <= 10; x += 2.5) machine(x, z, i++)
  },
  ice(k) {
    // Boards round the rink, goals, seats.
    const N = 40, R = 14.6
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU; if (Math.abs(Math.sin(a)) > 0.9 && Math.sin(a) > 0) continue; k.at(Math.cos(a) * R, Math.sin(a) * R).box([0, 0.65, 0], [2.34, 1.3, 0.24], '#e8f1f8').box([0, 0.18, 0.13], [2.34, 0.2, 0.04], '#ffd21f').box([0, 1.34, 0], [2.34, 0.09, 0.3], i % 2 ? '#48ccff' : '#a070ff', 3.2); if (i % 2) k.box([0, 2.2, 0], [0.08, 1.7, 0.08], '#8fa4b4') }
    const goal = (x: number, z: number) => { k.at(x, z); for (const s of [-1.6, 1.6]) k.cyl([s, 0.9, 0], 0.08, 1.8, '#ff2a3a', 1.6); k.box([0, 1.8, 0], [3.3, 0.14, 0.14], '#ff2a3a', 1.6); for (let i = 0; i < 9; i++) k.box([-1.6 + i * 0.4, 0.9, -0.7], [0.03, 1.8, 0.03], '#cfe2ee'); for (let i = 0; i < 5; i++) k.box([0, 0.2 + i * 0.4, -0.7], [3.2, 0.03, 0.03], '#cfe2ee') }
    goal(-12, -4.4); goal(12, 4.4); goal(0, -19); goal(0, 19)
    // Seats behind the glass.
    for (let row = 0; row < 7; row++) for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU, d = 17 + row * 2.1; if (Math.abs(Math.cos(a)) > 0.93) continue; k.at(Math.cos(a) * d, Math.sin(a) * d).box([0, 0.5 + row * 0.5, 0], [1.5, 0.2, 0.9], row % 2 ? '#29507c' : '#1d3a60').box([0, 0.9 + row * 0.5, -0.4], [1.5, 0.8, 0.14], row % 2 ? '#29507c' : '#1d3a60') }
    for (const [x, z] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) k.flat(x, z).beam(0, 14, 0, 4.4, 14, '#9fe0ff', 0.16).pool(0, 0, 4.4, '#9fe0ff', 0.1)
  },
  scrap(k) {
    // Hills of crushed cars, barrels with a fire in them.
    const paint = ['#8a2f24', '#a8702a', '#3f6a78', '#6d7278', '#4a4038', '#7a8a30', '#b08a4a']
    const heap = (x: number, z: number, n: number, w: number) => { for (let i = 0; i < n; i++) { const h = Math.floor(i / Math.max(2, n / 3)); k.at(x + (k.r() - 0.5) * w * (1 - h * 0.25), z + (k.r() - 0.5) * w * (1 - h * 0.25), k.r() * TAU).box([0, 0.55 + h * 0.95, 0], [1.6 + k.r() * 1.3, 0.8 + k.r() * 0.4, 1.2 + k.r() * 0.7], pick(k, paint), 0, 0, (k.r() - 0.5) * 0.5, 0, (k.r() - 0.5) * 0.5); if (i % 3 === 0) k.tyre([1 - k.r() * 2, 0.6 + h, 1], 0.6, k.r() < 0.5); if (i % 4 === 0) k.cyl([0, 1.2 + h, 0], 0.08, 2.4 + k.r() * 1.5, '#9aa0a8', 0, 0.08, 6, k.r() < 0.5) } }
    const fire = (x: number, z: number) => { k.at(x, z).cyl([0, 0.85, 0], 0.62, 1.7, '#5a2a1a').cyl([0, 0.5, 0], 0.66, 0.1, '#3a1a10').cyl([0, 1.2, 0], 0.66, 0.1, '#3a1a10').cyl([0, 1.68, 0], 0.54, 0.1, '#ff7a1a', 7); for (let i = 0; i < 5; i++) k.add(new THREE.ConeGeometry(0.16, 0.7 + k.r() * 0.7, 5).translate((k.r() - 0.5) * 0.7, 2.1, (k.r() - 0.5) * 0.7), i % 2 ? '#ffb02a' : '#ff5a10', 5, 0.1 + k.r() * 0.8); k.pool(0, 0, 4.4, '#ff6a1a', 0.24) }
    for (const [x, z, n, w] of [[-14, -8, 14, 5], [14, -8.6, 14, 5], [-15, 4, 10, 4], [15, 3, 10, 4], [-13.6, 11, 9, 4], [13.8, 11, 9, 4], [0, -17, 18, 9], [-9, -20, 14, 7], [10, -21, 14, 7], [0, 19, 14, 8], [-9, 23, 14, 7], [9, 24, 14, 7], [0, -28, 16, 12]]) heap(x, z, n, w)
    fire(-11.6, -7.4); fire(12, -5.2); fire(12.2, 7.4); fire(-12.2, 7.8); fire(3.4, -13.6); fire(-4, 14.6); fire(5, 20)
  },
  drain(k) {
    // Under the street: big pipes pouring glowing water, pillars, warning lights.
    const pipe = (x: number, z: number, s = 1) => { k.at(x, z); const g = new THREE.TorusGeometry(1.7 * s, 0.3 * s, 10, 26).translate(0, 2 * s, 0); k.add(g, '#5d7a70').add(new THREE.CylinderGeometry(1.7 * s, 1.7 * s, 2.4, 24, 1, true).rotateX(Math.PI / 2).translate(0, 2 * s, -1.2), '#3a4f49').add(new THREE.CircleGeometry(1.6 * s, 24).translate(0, 2 * s, -1.8), '#04110e'); for (let i = 0; i < 9; i++) k.box([(i - 4) * 0.26 * s, 0.75 * s, 0.45 + 0.1 * Math.cos(i)], [0.16 * s, 1.5 * s, 0.06], '#18f5a8', 0.9 + k.r() * 1.5, k.r() < 0.6 ? 0.1 + k.r() * 0.8 : 0); k.pool(0, 1.6, 3 * s, '#18f5a8', 0.36).box([0, 0.02, 3.2], [1.8 * s, 0.04, 5], '#18f5a8', 0.16) }
    const pillar = (x: number, z: number) => { k.at(x, z).box([0, 4, 0], [2, 8, 2], '#49655c').box([0, 0.4, 0], [2.6, 0.8, 2.6], '#3a4f49').box([0, 2.9, 1.04], [1.5, 0.16, 0.06], '#ffd21f', 2.6) }
    pipe(-13.4, -7.6); pipe(13.4, -7.6); pipe(-14.6, 6.6); pipe(14.6, 6.6); pipe(0, -16, 1.4); pipe(-8, -21, 1.2); pipe(8, -21, 1.2); pipe(0, 19, 1.4); pipe(-8, 24, 1.2); pipe(8, 24, 1.2)
    for (const [x, z] of [[-15.5, -1], [15.5, -1], [-10, -13.4], [10, -13.4], [-10.5, 14.6], [10.5, 14.6]]) pillar(x, z)
    round(k, 30, 11.6, 16, (x, z) => k.at(x, z, k.r() * 6).box([0, 0.12, 0], [0.4 + k.r() * 0.7, 0.24, 0.3 + k.r() * 0.4], pick(k, ['#5d7a70', '#7a8a80', '#3a4f49'])))
  },
  roof(k) {
    // The edge of the roof, and the city far below it.
    const E = 14.2
    for (const [x, z, w, d] of [[0, -E, 2 * E + 1, 0.8], [0, E, 2 * E + 1, 0.8], [-E, 0, 0.8, 2 * E], [E, 0, 0.8, 2 * E]] as const) k.flat(x, z).box([0, 0.5, 0], [w, 1, d], '#5a6276').box([0, 1.04, 0], [w, 0.08, d * 0.3], '#8a4dff', 2.6)
    k.flat(0, 0).box([0, -20.2, 0], [2 * E, 40, 2 * E], '#1c2030')
    const vent = (x: number, z: number) => { k.at(x, z).box([0, 0.8, 0], [2.4, 1.6, 1.9], '#6a7388').cyl([0, 1.66, 0], 0.78, 0.12, '#15181f').box([0, 1.74, 0], [1.4, 0.05, 0.16], '#9aa6bc', 0, 0, 0, 0.6).box([0, 1.74, 0], [1.4, 0.05, 0.16], '#9aa6bc', 0, 0, 0, 2.2); for (let i = 0; i < 4; i++) k.box([0, 0.35 + i * 0.3, 0.97], [2, 0.08, 0.05], '#2a2f3c') }
    vent(-12, -7.6); vent(12.2, 6.8); vent(-12.4, 8.6)
    k.flat(11.8, -10).cyl([0, 3, 0], 0.1, 6, '#9aa6bc').box([0, 4.4, 0], [1.6, 0.06, 0.06], '#9aa6bc').box([0, 5, 0], [1, 0.06, 0.06], '#9aa6bc').box([0, 6.1, 0], [0.26, 0.26, 0.26], '#ff2030', 9, 0.4)
    for (const [x, z] of [[-13.2, -13.2], [13.2, 13.2], [-13.2, 13.2]]) k.flat(x, z).cyl([0, 1.3, 0], 0.16, 0.3, '#ff2030', 6)
    // Buildings with lit windows, streets with cars.
    const warm = ['#ffd890', '#ffc060', '#ffe8c0', '#9fd0ff', '#ff70d0'], step = 9
    for (let gx = -6; gx <= 6; gx++) for (let gz = -6; gz <= 6; gz++) {
      const x = gx * step, z = gz * step
      if (Math.abs(x) < E + 4 && Math.abs(z) < E + 4) continue
      const w = 5 + k.r() * 1.8, d = 5 + k.r() * 1.8, top = -9 - k.r() * 17, base = -40, h = top - base
      k.flat(x, z).box([0, (top + base) / 2, 0], [w, h, d], pick(k, ['#232a40', '#2a2440', '#1c2438'])).box([0, top + 0.1, 0], [w * 0.4, 0.8, d * 0.4], '#343c54')
      if (k.r() < 0.35) { const c = pick(k, ['#ff2fa0', '#18d0ff', '#8a4dff', '#ff6a1f']); for (const [a, b, q, e] of [[0, d / 2, w, 0.16], [0, -d / 2, w, 0.16], [w / 2, 0, 0.16, d], [-w / 2, 0, 0.16, d]]) k.box([a, top + 0.1, b], [q, 0.2, e], c, 3) }
      const sx = x > 0 ? -1 : 1
      for (let y = top - 1; y > base + 4; y -= 1.7) for (let i = 0; i < 4; i++) { if (k.r() < 0.42) k.pane([(i - 1.5) * w * 0.22, y, d / 2 + 0.05], w * 0.13, 0.8, 0, pick(k, warm), 1.6 + k.r() * 1.4); if (gx && k.r() < 0.42) k.pane([sx * (w / 2 + 0.05), y, (i - 1.5) * d * 0.22], d * 0.13, 0.8, (sx * Math.PI) / 2, pick(k, warm), 1.6 + k.r() * 1.4) }
    }
    for (let i = -6; i <= 6; i++) for (let j = 0; j < 26; j++) { const c = j % 2 ? '#ff3020' : '#fff0c0', u = (k.r() - 0.5) * 108, o = (i + 0.5) * step + (j % 2 ? 0.7 : -0.7); k.flat(0, 0); if (j % 4 < 2) k.box([o, -39.6, u], [0.35, 0.1, 1.5], c, 4.5); else k.box([u, -39.6, o], [1.5, 0.1, 0.35], c, 4.5) }
  },
  foundry(k) {
    // Channels of molten metal in the floor, crucibles, stacks of hot bars, chains.
    const cs = '#ff5a10'
    const river = (x: number, z: number, w: number, d: number) => { k.flat(x, z).box([0, 0.02, 0], [w + 0.7, 0.16, d + 0.7], '#2a2422').box([0, 0.08, 0], [w, 0.1, d], '#ff3c08', 1.25); for (let i = 0; i < (w + d) * 2; i++) { const hot = k.r() < 0.22; k.flat(x, z).box([(k.r() - 0.5) * (w - 0.5), 0.14, (k.r() - 0.5) * (d - 0.5)], [0.3 + k.r() * 0.7, 0.05, 0.25 + k.r() * 0.7], hot ? '#ffa020' : '#3a0c05', hot ? 2.4 : 0.45, hot ? 0.1 + k.r() * 0.8 : 0, 0, k.r() * 3) } }
    river(-13.4, 0, 1.6, 60); river(13.4, 0, 1.6, 60); river(0, -14.6, 25, 1.6); river(0, 16, 25, 1.6)
    const pot = (x: number, z: number) => { k.at(x, z).cyl([0, 1.4, 0], 1, 2.2, '#3a3230', 0, 1.4, 18).cyl([0, 2.5, 0], 1.46, 0.2, '#5a4c46', 0, 1.46, 18).cyl([0, 2.56, 0], 1.24, 0.14, '#ff9a30', 4.4, 1.24, 18).pool(0, 0, 3.4, cs, 0.2); for (const s of [-1.5, 1.5]) k.box([s, 1.6, 0], [0.3, 3.2, 0.5], '#4a3e3a') }
    const bars = (x: number, z: number) => { k.at(x, z, 0.3); for (let y = 0; y < 3; y++) for (let i = 0; i < 4 - y; i++) k.box([(i - (3 - y) / 2) * 0.62, 0.2 + y * 0.4, 0], [0.5, 0.32, 2], y === 2 ? '#ff7a20' : y ? '#c83a10' : '#6a3428', y === 2 ? 3 : y ? 1.1 : 0) }
    pot(-16, -8); pot(16, -8); pot(-16.2, 7); pot(16.2, 7); pot(-6, -19); pot(6, -19); pot(6, 21); pot(-6, 21); bars(-11, -10.8); bars(11, -10.8); bars(11.4, 9.4); bars(-11.4, 9.4); bars(0, -22); bars(0, 24)
  },
  cup(k) {
    // A full stadium: rows of people, phones lit up, spotlights, big cups at the corners.
    const shirt = ['#c01838', '#e8a81a', '#3a2a5a', '#d8d0c0', '#6a1a3a', '#a0561a', '#28406a']
    for (let row = 0; row < 9; row++) {
      const d = 14.6 + row * 1.7, y = 0.3 + row * 0.75, n = Math.floor(d * 7)
      k.flat(0, 0).add(new THREE.RingGeometry(d - 0.85, d + 0.85, 72).rotateX(-Math.PI / 2).translate(0, y, 0), '#2a1a22').add(new THREE.CylinderGeometry(d - 0.85, d - 0.85, 0.75, 72, 1, true).scale(-1, 1, 1).translate(0, y - 0.37, 0), '#3a2028')
      if (row % 3 === 0) k.add(new THREE.TorusGeometry(d - 0.85, 0.05, 4, 96).rotateX(Math.PI / 2).translate(0, y + 0.02, 0), '#ffb81c', 2.6)
      for (let i = 0; i < n; i++) { if (i % 14 === 0 || k.r() < 0.12) continue; const a = ((i + k.r() * 0.3) / n) * TAU, h = 0.75 + k.r() * 0.3; k.at(Math.cos(a) * d, Math.sin(a) * d, 0, y).box([0, h / 2, 0], [0.62, h, 0.42], pick(k, shirt)).box([0, h + 0.2, 0], [0.34, 0.36, 0.34], pick(k, ['#8a5a3c', '#d8a07a', '#5a3826', '#e8bc98'])); const p = k.r(); if (p < 0.1) k.box([0.3, h + 0.35, 0.3], [0.14, 0.2, 0.05], '#e8f4ff', 5, p < 0.05 ? 1 + k.r() : 0.1 + k.r() * 0.8) }
    }
    const cup = (x: number, z: number) => { k.at(x, z).box([0, 0.4, 0], [1.6, 0.8, 1.6], '#1b1216').box([0, 0.82, 0], [1.66, 0.06, 1.66], '#c88a10').cyl([0, 1.1, 0], 0.5, 0.5, '#f0b020', 0, 0.2).cyl([0, 1.6, 0], 0.14, 0.7, '#f0b020').cyl([0, 2.4, 0], 0.3, 1.1, '#f0b020', 0, 0.85, 20); for (const s of [-0.85, 0.85]) k.add(new THREE.TorusGeometry(0.34, 0.08, 6, 14).translate(s, 2.5, 0), '#f0b020') }
    cup(-11, -7.4); cup(11, -7.4); cup(11, 7.6); cup(-11, 7.6)
    for (const [x, z, a, b] of [[-13, -11, 0.35, 0.45], [13, -11, 0.35, -0.45], [-14, 9, -0.3, 0.5], [14, 9, -0.3, -0.5]]) k.flat(x, z).beam(0, 15, 0, 2.6, 19, a > 0 ? '#ffd890' : '#ff4a6a', 0.07, -a, b)
  },
}

export interface Place { group: THREE.Group; /** lite: leave out the reflections. */ tick(t: number, lite: boolean): void }
/** The last place stays in memory, so fighting in the same bowl again costs nothing. */
let kept: { id: string; place: Place; drop(): void } | null = null
/** Glowing things, with blinking. As a reflection they are dimmer the higher up they are. */
function shine(time: THREE.IUniform, mirror: boolean) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: mirror ? THREE.DoubleSide : THREE.FrontSide })
  if (mirror) { m.blending = THREE.AdditiveBlending; m.depthTest = false; m.depthWrite = false }
  m.onBeforeCompile = (s) => {
    s.uniforms.time = time
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float f; uniform float time;').replace('#include <color_vertex>', `#include <color_vertex>
if (f > 1.) vColor.rgb *= .15 + 9. * pow(max(0., sin(time * (1.1 + f) + f * 90.)), 60.); else if (f > 0.) vColor.rgb *= .45 + .55 * sin(time * (2. + f * 5.) + f * 60.);
${mirror ? `vColor.rgb *= .2 * exp(-max(0., position.y + .75) * .55);` : ''}`)
  }
  m.customProgramCacheKey = () => 'shine' + mirror
  return m
}
export function buildPlace(id: string): Place {
  if (kept?.id === id) return kept.place
  kept?.drop()
  const k = new Kit(id.length * 53 + 7), group = new THREE.Group(), time = { value: 0 }, trash: { dispose(): void }[] = []
  PLACES[id]?.(k)
  const join = (b: Bin, m: THREE.Material) => { trash.push(m); if (!b.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); if (b.n.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); if (b.f.length) g.setAttribute('f', new THREE.Float32BufferAttribute(b.f, 1)); trash.push(g); const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.matrixAutoUpdate = false; group.add(x); return x }
  join(k.solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }))
  const g = join(k.glow, shine(time, false))
  // The same lights upside down, drawn right after the floor and under everything else: a cheap reflection.
  let mirror: THREE.Mesh | null = null
  if (g && id !== 'roof' && id !== 'cup') { const m = mirror = new THREE.Mesh(g.geometry, shine(time, true)); m.scale.y = -1; m.position.y = FLOOR * 2; m.renderOrder = -2; m.frustumCulled = false; trash.push(m.material); group.add(m) }
  const s = join(k.soft, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); if (s) s.renderOrder = 1
  const place = { group, tick(t: number, lite: boolean) { time.value = t; if (mirror) mirror.visible = !lite } }
  kept = { id, place, drop() { for (const x of trash) x.dispose() } }
  return place
}
