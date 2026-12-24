// Builds a top out of real shapes: tip, driver, metal ring (armor), plastic frame (skin), core, chips and the weapon on its own ring.
// Units: 1 is the body's edge. y is up. The weapon points along +x at angle 0.
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Loadout } from '../../shared/stats.ts'
import { FRAMES, SKINS, type Finish } from '../../shared/looks.ts'
import { ARMORS, CLASSES, CHIPS } from '../../shared/gear.ts'
import { skinTexture, emblemTexture, chipTexture } from './paint.ts'

const TAU = Math.PI * 2
type Mat = THREE.Material
const std = (color: string, rough: number, metal: number, extra: Partial<THREE.MeshPhysicalMaterialParameters> = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, ...extra })
const lib = new Map<string, Mat>()
const mat = (key: string, make: () => Mat) => { let m = lib.get(key); if (!m) lib.set(key, (m = make())); return m }
/** Solid moulded plastic. */
export const plastic = (c: string) => mat('p' + c, () => std(c, 0.38, 0, { clearcoat: 0.7, clearcoatRoughness: 0.16 }))
const metal = (c: string, rough = 0.28) => mat('m' + c + rough, () => std(c, rough, 1))
const rubber = (c: string) => mat('r' + c, () => std(c, 0.85, 0))
const glow = (c: string, k = 1.5) => mat('g' + c + k, () => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k * 0.32, roughness: 0.4 }))
const steel = () => metal('#cfd5dd'), dark = () => metal('#5a606a', 0.38), brass = () => metal('#d9a441', 0.3), iron = () => metal('#3b3f47', 0.5), bronze = () => metal('#a8632f', 0.35)
const wood = () => mat('wood', () => std('#8a5a30', 0.7, 0, { clearcoat: 0.25 }))
const skinMat = (id: string) => mat('s' + id, () => {
  const s = SKINS[id], f: Record<Finish, Partial<THREE.MeshPhysicalMaterialParameters>> = {
    gloss: { roughness: 0.36, clearcoat: 0.8, clearcoatRoughness: 0.14 }, matte: { roughness: 0.72 }, metal: { roughness: 0.34, metalness: 0.85, clearcoat: 0.5 },
    pearl: { roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.6, sheenColor: new THREE.Color(s.c), iridescence: 0.5, iridescenceIOR: 1.4 }, chrome: { roughness: 0.14, metalness: 0.92, clearcoat: 1, clearcoatRoughness: 0.05 },
  }
  return new THREE.MeshPhysicalMaterial({ map: skinTexture(id, s), ...f[s.f] })
})

/** Collects shapes, then welds everything of one material into one mesh. */
class Kit {
  parts: [THREE.BufferGeometry, Mat][] = []
  private m = new THREE.Matrix4()
  private e = new THREE.Euler()
  put(g: THREE.BufferGeometry, m: Mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    this.m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(this.e.set(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz))
    const c = g.index ? g.toNonIndexed() : g.clone()
    c.applyMatrix4(this.m)
    if (!c.attributes.uv) c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2))
    this.parts.push([c, m])
    return this
  }
  box(w: number, h: number, d: number, m: Mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.put(new THREE.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz) }
  /** Cylinder standing up. */
  cyl(r1: number, r2: number, h: number, m: Mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 24) { return this.put(new THREE.CylinderGeometry(r1, r2, h, seg), m, x, y, z, rx, ry, rz) }
  /** Cylinder lying along x. */
  rod(r1: number, r2: number, l: number, m: Mat, x = 0, y = 0, z = 0, ry = 0, seg = 16) { return this.put(new THREE.CylinderGeometry(r2, r1, l, seg).rotateZ(-Math.PI / 2), m, x, y, z, 0, ry) }
  cone(r: number, l: number, m: Mat, x = 0, y = 0, z = 0, ry = 0, seg = 12, flat = 1) { return this.put(new THREE.ConeGeometry(r, l, seg).rotateZ(-Math.PI / 2), m, x, y, z, 0, ry, 0, 1, flat, 1) }
  ball(r: number, m: Mat, x = 0, y = 0, z = 0, sy = 1) { return this.put(new THREE.SphereGeometry(r, 18, 12), m, x, y, z, 0, 0, 0, 1, sy, 1) }
  tor(r: number, t: number, m: Mat, x = 0, y = 0, z = 0, sy = 1, seg = 40) { return this.put(new THREE.TorusGeometry(r, t, 10, seg).rotateX(Math.PI / 2), m, x, y, z, 0, 0, 0, 1, sy, 1) }
  /** A flat shape seen from above: points are [x, z]. */
  plate(pts: number[][], h: number, m: Mat, x = 0, y = 0, z = 0, ry = 0, bevel = 0.02) {
    const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, -b)))
    return this.put(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 }).rotateX(-Math.PI / 2), m, x, y - h / 2, z, 0, ry)
  }
  /** A blade: flat shape with a sharp ridge along the middle, so light catches it. */
  blade(pts: number[][], h: number, m: Mat, x = 0, y = 0, z = 0, ry = 0) {
    const n = pts.length, cx = pts.reduce((a, p) => a + p[0], 0) / n, cz = pts.reduce((a, p) => a + p[1], 0) / n, v: number[] = []
    for (let i = 0; i < n; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % n]; v.push(cx, h / 2, cz, c, 0, d, a, 0, b, cx, -h / 2, cz, a, 0, b, c, 0, d) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals()
    // Shapes drawn the other way round would be inside out.
    let area = 0; for (let i = 0; i < n; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % n]; area += a * d - c * b }
    if (area < 0) { const p = g.attributes.position.array as Float32Array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t } g.computeVertexNormals() }
    return this.put(g, m, x, y, z, 0, ry)
  }
  around(n: number, f: (a: number, i: number) => void, start = 0) { for (let i = 0; i < n; i++) f(start + (i / n) * TAU, i); return this }
  build(): THREE.Group {
    const g = new THREE.Group(), by = new Map<Mat, THREE.BufferGeometry[]>()
    for (const [q, m] of this.parts) by.set(m, [...(by.get(m) ?? []), q])
    for (const [m, qs] of by) { const mesh = new THREE.Mesh(mergeVertices(mergeGeometries(qs)), m); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh) }
    return g
  }
}
const pol = (r: number, a: number) => [Math.cos(a) * r, Math.sin(a) * r] as const

// ---- frame ----
function outline(id: string, k: number, hole = 0) {
  const f = FRAMES[id], pts: THREE.Vector2[] = []
  for (let i = 0; i < f.n; i++) for (const [u, r] of f.wing) { const a = -((i + u) / f.n) * TAU; pts.push(new THREE.Vector2(Math.cos(a) * r * k, Math.sin(a) * r * k)) }
  const s = f.sharp ? new THREE.Shape(pts) : new THREE.Shape(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, 0)), true, 'catmullrom', 0.6).getPoints(140).map((p) => new THREE.Vector2(p.x, p.y)))
  if (hole) s.holes.push(new THREE.Path().absarc(0, 0, hole, 0, TAU, true))
  if (f.holes && k > 0.85) for (let i = 0; i < f.holes; i++) { const a = -((i + 0.55) / f.holes) * TAU, p = new THREE.Path(); p.absellipse(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.13, 0.05, 0, TAU, true, a + Math.PI / 2); s.holes.push(p) }
  return s
}
function frame(kit: Kit, l: Loadout) {
  const { frame: id, skin } = l.look, s = SKINS[skin], m = skinMat(skin)
  const ext = (shape: THREE.Shape, h: number, bevel: number) => new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 20 }).rotateX(-Math.PI / 2)
  kit.put(ext(outline(id, 0.94), 0.15, 0.045), m, 0, 0.68, 0)
  // A raised step in the second color, then the inner disc the weapon ring turns on.
  kit.put(ext(outline(id, 0.68), 0.06, 0.025), plastic(s.b), 0, 0.87, 0)
  kit.cyl(0.47, 0.5, 0.1, plastic(s.c), 0, 0.975, 0, 0, 0, 0, 48)
  kit.cyl(0.9, 0.62, 0.16, plastic(s.a), 0, 0.6, 0, 0, 0, 0, 40)
  const n = Math.max(3, FRAMES[id].n > 6 ? FRAMES[id].n / 2 : FRAMES[id].n)
  kit.around(Math.round(n), (a) => { const [x, z] = pol(0.56, a + 0.35); kit.cyl(0.035, 0.035, 0.05, steel(), x, 0.92, z, 0, 0, 0, 10) })
}

// ---- armor: the metal ring under the plastic ----
function armor(kit: Kit, id: string, skinMetal: string) {
  const A = ARMORS[id], c = CLASSES[A.cls].color, v = Object.keys(ARMORS).filter((k) => ARMORS[k].cls === A.cls).indexOf(id), Y = 0.5
  const m = A.r >= 3 ? metal('#e2b04a', 0.24) : metal(skinMetal, 0.3), acc = A.r >= 2 ? glow(c, 0.7) : plastic(c)
  kit.tor(0.76, 0.1, m, 0, Y, 0, 0.9)
  if (A.r >= 1) kit.tor(0.86, 0.035, acc, 0, Y + 0.1, 0)
  if (A.cls === 'speed') {
    const n = [3, 6, 9, 5, 7][v]
    kit.around(n, (a) => kit.plate([[0.72, -0.12], [1.0, 0.1], [1.12, 0.42 - v * 0.03], [0.98, 0.3], [0.74, 0.24]], 0.07, m, 0, Y, 0, -a))
    kit.around(n, (a) => kit.plate([[0.86, 0.06], [0.98, 0.14], [1.06, 0.34], [0.94, 0.24]], 0.1, acc, 0, Y, 0, -a, 0.01))
  } else if (A.cls === 'attack') {
    const n = [8, 12, 5, 6, 4][v], q = [0.16, 0.12, 0.26, 0.22, 0.34][v]
    kit.around(n, (a) => kit.blade([[0.74, -q], [1.16, q * 0.5], [0.8, q]], 0.16, m, 0, Y, 0, -a))
    kit.around(n, (a) => kit.plate([[0.78, -q * 0.4], [0.96, q * 0.3], [0.8, q * 0.5]], 0.12, acc, 0, Y, 0, -a, 0.01))
  } else if (A.cls === 'defense') {
    const n = [4, 8, 6, 3, 4][v], w = (TAU / n) * 0.86
    kit.around(n, (a) => {
      const pts: number[][] = []; for (let i = 0; i <= 8; i++) pts.push([...pol(1.09, -w / 2 + (w * i) / 8)]); for (let i = 8; i >= 0; i--) pts.push([...pol(0.76, -w / 2 + (w * i) / 8)])
      kit.plate(pts, 0.2, m, 0, Y, 0, -a, 0.03)
      for (const o of [-0.3, 0.3]) { const [x, z] = pol(1.0, a + w * o); kit.cyl(0.045, 0.045, 0.04, acc, x, Y + 0.14, z, 0, 0, 0, 10) }
    })
    if (v >= 3) kit.tor(1.05, 0.05, m, 0, Y - 0.08, 0)
  } else if (A.cls === 'knock') {
    const n = [2, 4, 3, 5, 3][v], rub = v === 1
    kit.around(n, (a) => {
      const [x, z] = pol(0.96, a)
      kit.box(0.34, 0.26, [0.6, 0.42, 0.6, 0.34, 0.74][v], rub ? rubber('#1d1e22') : m, x, Y, z, 0, -a)
      const [x2, z2] = pol(1.1, a); kit.box(0.08, 0.17, [0.42, 0.3, 0.42, 0.24, 0.56][v], acc, x2, Y, z2, 0, -a)
    })
    kit.tor(0.88, 0.07, m, 0, Y, 0)
  } else if (A.cls === 'stamina') {
    kit.tor(1.0, [0.085, 0.13, 0.11, 0.08, 0.1][v], m, 0, Y, 0, v === 1 ? 1.5 : 1, 56)
    kit.around([3, 4, 5, 8, 6][v], (a) => { const [x, z] = pol(0.88, a); kit.box(0.26, 0.08, 0.1, m, x, Y, z, 0, -a) })
    if (v === 2) kit.around(12, (a) => { const [x, z] = pol(1.0, a); kit.ball(0.07, brass(), x, Y + 0.1, z) })
    if (v === 3) kit.around(8, (a) => kit.plate([[0.7, -0.12], [0.94, -0.16], [1.1, 0], [0.94, 0.16], [0.7, 0.12]], 0.04, acc, 0, Y + 0.09, 0, -a))
    if (v === 4) { kit.tor(1.0, 0.035, acc, 0, Y + 0.12, 0); kit.tor(1.0, 0.035, acc, 0, Y - 0.12, 0) }
  } else if (A.cls === 'grip') {
    const n = [14, 10, 6, 5, 9][v], blk = v >= 3 ? iron() : rubber('#26221f')
    kit.cyl(0.94, 0.88, 0.2, blk, 0, Y, 0, 0, 0, 0, 40)
    kit.around(n, (a) => { const [x, z] = pol(0.98, a); kit.box(0.2, 0.26, (TAU / n) * 0.55, blk, x, Y - 0.01, z, 0, -a); if (v >= 2) { const [q, w] = pol(1.02, a); kit.box(0.12, 0.05, (TAU / n) * 0.35, acc, q, Y + 0.14, w, 0, -a) } })
    if (v === 4) kit.around(9, (a) => { const [x, z] = pol(0.82, a + 0.3); kit.cone(0.1, 0.42, brass(), x, Y - 0.12, z, -a - 0.3) })
  } else if (A.cls === 'spike') {
    const n = [10, 16, 20, 8, 12][v], len = [0.32, 0.24, 0.26, 0.42, 0.36][v]
    kit.tor(0.86, 0.09, m, 0, Y, 0)
    kit.around(n, (a, i) => { const [x, z] = pol(0.86 + len / 2, a); kit.cone(v === 3 ? 0.11 : 0.065, len, i % 2 && A.r >= 1 ? acc : m, x, Y + (i % 2 ? 0.05 : -0.03), z, -a) })
  } else {
    // Charge: wound wire around the ring, with cells between the coils.
    const n = [6, 4, 8, 3, 5][v]
    kit.tor(0.93, 0.07, m, 0, Y, 0)
    kit.around(n, (a) => { for (let i = -3; i <= 3; i++) { const b = a + i * 0.055, [x, z] = pol(0.93, b); kit.put(new THREE.TorusGeometry(0.115, 0.022, 6, 14).rotateY(0), bronze(), x, Y, z, 0, -b, 0) } })
    kit.around(n, (a) => { const [x, z] = pol(0.95, a + Math.PI / n); kit.cyl(0.075, 0.075, 0.2, glow(c, 1.1), x, Y, z, 0, 0, 0, 12); kit.cyl(0.08, 0.08, 0.04, m, x, Y + 0.12, z, 0, 0, 0, 12) })
  }
}

// ---- tip ----
function tip(kit: Kit, id: string) {
  const k = dark()
  kit.cyl(0.58, 0.3, 0.18, plastic('#26282d'), 0, 0.35, 0, 0, 0, 0, 32)
  const c = '#e5202b'
  switch (id) {
    case 'ball': kit.ball(0.16, steel(), 0, 0.16, 0); break
    case 'flat': kit.cyl(0.24, 0.24, 0.26, plastic(c), 0, 0.13, 0); break
    case 'point': kit.put(new THREE.ConeGeometry(0.13, 0.32, 20).rotateX(Math.PI), steel(), 0, 0.16, 0); break
    case 'hunter': kit.cyl(0.2, 0.14, 0.26, plastic('#ff6a13'), 0, 0.13, 0); kit.cone(0.08, 0.2, k, 0.22, 0.16, 0); break
    case 'orbit': kit.cyl(0.12, 0.12, 0.28, k, 0, 0.14, 0); kit.tor(0.24, 0.04, plastic('#1f5fd6'), 0, 0.12, 0); break
    case 'rubber': kit.cyl(0.3, 0.27, 0.26, rubber('#c3141c'), 0, 0.13, 0); break
    case 'dodger': kit.cyl(0.13, 0.08, 0.28, plastic('#12a150'), 0, 0.14, 0); break
    case 'pogo': for (let i = 0; i < 4; i++) kit.tor(0.13, 0.025, steel(), 0, 0.08 + i * 0.06, 0); kit.cyl(0.12, 0.12, 0.05, rubber('#222222'), 0, 0.03, 0); break
    case 'slick': kit.ball(0.2, plastic('#e8ecf2'), 0, 0.17, 0, 0.8); break
    case 'gear': kit.cyl(0.15, 0.15, 0.26, k, 0, 0.13, 0); kit.around(10, (a) => { const [x, z] = pol(0.18, a); kit.box(0.08, 0.16, 0.05, brass(), x, 0.14, z, 0, -a) }); break
    case 'wide': kit.cyl(0.36, 0.38, 0.12, k, 0, 0.07, 0); kit.cyl(0.18, 0.2, 0.16, k, 0, 0.2, 0); break
    case 'zigzag': kit.box(0.4, 0.26, 0.1, plastic('#ffc400'), 0, 0.13, 0); kit.box(0.1, 0.26, 0.4, plastic('#ffc400'), 0, 0.13, 0); break
    case 'spring': for (let i = 0; i < 5; i++) kit.tor(0.18 - i * 0.012, 0.022, brass(), 0, 0.26 - i * 0.05, 0); break
    case 'claw': kit.around(3, (a) => { const [x, z] = pol(0.16, a); kit.put(new THREE.ConeGeometry(0.07, 0.3, 8).rotateX(Math.PI), k, x, 0.14, z) }); break
    case 'spiral': kit.put(new THREE.ConeGeometry(0.2, 0.3, 24).rotateX(Math.PI), plastic('#7a2bd0'), 0, 0.15, 0); kit.tor(0.14, 0.02, steel(), 0, 0.18, 0); break
    default: kit.cyl(0.16, 0.16, 0.26, plastic('#17181b'), 0, 0.13, 0); kit.tor(0.17, 0.03, glow('#ff3a3a', 1), 0, 0.12, 0)
  }
}

const CORE: Record<string, string> = { over: '#ff9a1a', quake: '#ffa51f', guard: '#5ab0ff', second: '#38d86a', blink: '#ff4ad8', giant: '#ff5a2a', vortex: '#4a5aff', meteor: '#ff3a1a', phantom: '#cfd8ff', nova: '#ffe93b', clones: '#ff8ac8', toxic: '#8aff2a', freeze: '#8fe6ff', barrage: '#c7ccd4', tether: '#9ba1aa', blood: '#e5002a' }
/** Every core has its own cut of stone. */
function gem(id: string): THREE.BufferGeometry {
  switch (id) {
    case 'over': return new THREE.ConeGeometry(0.36, 0.56, 5).translate(0, 0.12, 0)
    case 'quake': return new THREE.CylinderGeometry(0.24, 0.42, 0.34, 6)
    case 'guard': return new THREE.BoxGeometry(0.5, 0.42, 0.5)
    case 'second': return new THREE.TorusGeometry(0.24, 0.1, 6, 10).rotateX(Math.PI / 2)
    case 'blink': return new THREE.OctahedronGeometry(0.4, 0).scale(0.7, 1.2, 0.7)
    case 'giant': return new THREE.DodecahedronGeometry(0.42, 0)
    case 'vortex': return new THREE.TorusKnotGeometry(0.22, 0.08, 40, 6).rotateX(Math.PI / 2)
    case 'meteor': return new THREE.ConeGeometry(0.4, 0.5, 3).rotateX(Math.PI).translate(0, 0.14, 0)
    case 'phantom': return new THREE.CapsuleGeometry(0.22, 0.24, 3, 8)
    case 'nova': return new THREE.OctahedronGeometry(0.42, 0).scale(1, 0.7, 1)
    case 'clones': return mergeGeometries([new THREE.IcosahedronGeometry(0.21, 0).translate(-0.2, 0, 0), new THREE.IcosahedronGeometry(0.21, 0).translate(0.2, 0, 0)])!
    case 'toxic': return mergeGeometries([0, 1, 2].map((i) => new THREE.IcosahedronGeometry(0.19, 1).translate(Math.cos(i * 2.094) * 0.2, 0, Math.sin(i * 2.094) * 0.2)))!
    case 'freeze': return mergeGeometries([0, 1, 2, 3, 4].map((i) => new THREE.ConeGeometry(0.1, i ? 0.36 : 0.62, 5).translate(i ? Math.cos(i * 1.571) * 0.22 : 0, i ? 0.06 : 0.16, i ? Math.sin(i * 1.571) * 0.22 : 0)))!
    case 'barrage': return mergeGeometries([0, 1, 2, 3, 4, 5].map((i) => new THREE.TetrahedronGeometry(0.17).rotateY(i).translate(Math.cos(i * 1.047) * 0.25, 0, Math.sin(i * 1.047) * 0.25)))!
    case 'tether': return mergeGeometries([new THREE.TorusGeometry(0.17, 0.06, 6, 12).rotateX(Math.PI / 2).translate(-0.16, 0, 0), new THREE.TorusGeometry(0.17, 0.06, 6, 12).rotateX(0.5).translate(0.14, 0.04, 0)])!
    default: return new THREE.ConeGeometry(0.3, 0.42, 8).translate(0, 0.18, 0)
  }
}
export const coreColor = (id: string) => CORE[id]
const CHIP = ['#d6dbe2', '#3a9bff', '#b04aff', '#ffc02a']

// ---- weapons: y 0 is the height of the weapon ring ----
type W = (k: Kit) => void
const R = Math.PI / 180
/** The arm from the ring to where the weapon starts. */
const arm = (k: Kit, deg = 0, to = 1.05, w = 0.16, m: Mat = dark()) => { const a = deg * R, [x, z] = pol((0.55 + to) / 2, a); k.box(to - 0.55, 0.1, w, m, x, 0, z, 0, -a) }
const WEAPON: Record<string, W> = {
  sword: (k) => { arm(k); k.box(0.1, 0.12, 0.52, brass(), 1.1); k.blade([[1.12, -0.15], [2.12, -0.12], [2.38, 0], [2.12, 0.12], [1.12, 0.15]], 0.14, steel()); k.ball(0.09, plastic('#d4121f'), 0.98, 0.05) },
  spear: (k) => { arm(k, 0, 0.95); k.rod(0.055, 0.055, 1.5, wood(), 1.6); k.blade([[2.25, 0], [2.4, -0.17], [2.84, 0], [2.4, 0.17]], 0.15, steel()); k.rod(0.08, 0.08, 0.14, brass(), 2.24); k.box(0.12, 0.03, 0.3, plastic('#d4121f'), 2.08, 0.02) },
  daggers: (k) => { for (const d of [0, 180]) { arm(k, d, 1.0, 0.12); k.box(0.07, 0.1, 0.34, brass(), ...at(1.05, d)); k.blade([[1.07, -0.12], [1.5, -0.09], [1.78, 0.02], [1.5, 0.09], [1.07, 0.1]], 0.12, steel(), 0, 0, 0, -d * R) } },
  axe: (k) => { for (const d of [0, 180]) { arm(k, d, 1.7, 0.1, wood()); k.blade([[1.32, -0.12], [1.5, -0.42], [1.98, -0.36], [2.06, 0], [1.98, 0.36], [1.5, 0.42], [1.32, 0.12]], 0.2, steel(), 0, 0, 0, -d * R); k.plate([[1.3, -0.14], [1.62, -0.2], [1.62, 0.2], [1.3, 0.14]], 0.14, plastic('#c3141c'), 0, 0, 0, -d * R) } },
  scythe: (k) => { arm(k, 0, 1); k.rod(0.05, 0.05, 1.05, dark(), 1.5); k.blade([[1.9, -0.2], [2.12, 0.05], [2.1, 0.5], [1.86, 0.95], [1.95, 0.5], [1.86, 0.18]], 0.12, steel()); k.ball(0.1, glow('#e5002a', 1), 1.98, 0.04, -0.06) },
  fangs: (k) => { for (const d of [-20, 20, 180]) { arm(k, d, 1.0, 0.13, plastic('#1f7a34')); k.blade([[1.0, -0.13], [1.4, -0.11], [d === 180 ? 1.52 : 1.88, 0.06], [1.4, 0.06], [1.0, 0.13]], 0.16, mat('ivory', () => std('#f4ecd2', 0.35, 0, { clearcoat: 0.6 })), 0, 0, 0, -d * R); const [x, z] = pol(d === 180 ? 1.46 : 1.8, d * R); k.ball(0.06, glow('#7dff1f', 1.2), x, 0, z) } },
  icicles: (k) => { const ice = mat('ice', () => std('#a5e4ff', 0.08, 0, { clearcoat: 1, emissive: new THREE.Color('#2a9ad8'), emissiveIntensity: 0.35 })); k.tor(0.95, 0.07, ice); k.around(6, (a) => { const [x, z] = pol(1.25, a); k.cone(0.13, 0.66, ice, x, 0, z, -a, 5); for (const s of [-1, 1]) { const [q, w] = pol(1.12, a + s * 0.17); k.cone(0.07, 0.34, ice, q, 0.03, w, -a - s * 0.3, 5) } }) },
  saws: (k) => { for (const d of [0, 180]) { arm(k, d, 1.35, 0.2, plastic('#ffbe0a')); const [x, z] = at2(1.35, d); k.plate(starRing(18, 0.54, 0.44), 0.05, steel(), x, 0, z, 0, 0.008); k.cyl(0.16, 0.16, 0.14, plastic('#e5202b'), x, 0.02, z); k.cyl(0.06, 0.06, 0.2, dark(), x, 0.03, z) } },
  whip: (k) => { arm(k, 0, 1.05, 0.14, wood()); const c = new THREE.CatmullRomCurve3([[1, 0], [1.7, 0.03], [2.4, -0.26], [3.05, -0.72], [3.2, -0.8]].map(([x, z]) => new THREE.Vector3(x, 0, z))); k.put(new THREE.TubeGeometry(c, 24, 0.055, 8), mat('leather', () => std('#4a2a18', 0.6, 0))); for (let i = 5; i < 20; i += 2) { const p = c.getPoint(i / 20); k.put(new THREE.OctahedronGeometry(0.1), steel(), p.x, p.y, p.z) } k.put(new THREE.OctahedronGeometry(0.17), steel(), 3.12, 0, -0.76) },
  dice: (k) => { arm(k, 0, 1.4, 0.16); const w = plastic('#f6f3ea'); k.box(0.7, 0.44, 0.44, w, 1.72, 0.02); const p = plastic('#d4121f'); for (const [x, z] of [[1.48, -0.1], [1.48, 0.1], [1.72, -0.1], [1.72, 0.1], [1.96, -0.1], [1.96, 0.1]]) k.cyl(0.05, 0.05, 0.03, p, x, 0.25, z, 0, 0, 0, 12); k.put(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12).rotateZ(Math.PI / 2), p, 2.08, 0.02) },
  ghost: (k) => { arm(k); const g = mat('ghostb', () => std('#b9c8ff', 0.15, 0.2, { transparent: true, opacity: 0.78, emissive: new THREE.Color('#6a7aff'), emissiveIntensity: 0.9 })); k.plate([[1.02, -0.3], [1.2, -0.12], [1.2, 0.12], [1.02, 0.3], [1.08, 0]], 0.1, metal('#2c2c46')); k.blade([[1.15, -0.14], [1.7, -0.22], [2.36, 0], [1.9, 0.02], [1.7, 0.16], [1.15, 0.12]], 0.14, g) },
  hammer: (k) => { arm(k, 0, 1.7, 0.13, wood()); k.box(0.46, 0.42, 0.78, iron(), 1.86, 0.02); for (const s of [-1, 1]) k.box(0.52, 0.48, 0.1, steel(), 1.86, 0.02, s * 0.4); k.box(0.08, 0.44, 0.3, plastic('#ffbe0a'), 2.1, 0.02) },
  flail: (k) => { arm(k, 0, 1.0, 0.2, iron()); k.tor(0.13, 0.04, steel(), 1.08, 0, 0, 1, 16) },
  glove: (k) => { arm(k, 0, 1.12, 0.3, dark()); k.box(0.1, 0.3, 0.4, steel(), 1.12) },
  drill: (k) => { arm(k, 0, 1.1, 0.4, plastic('#ffbe0a')); k.cone(0.34, 0.95, steel(), 1.55, 0.02, 0, 0, 20); for (let i = 0; i < 5; i++) k.put(new THREE.TorusGeometry(0.31 - i * 0.055, 0.035, 6, 20).rotateY(Math.PI / 2 + 0.25), dark(), 1.18 + i * 0.16, 0.02); k.rod(0.36, 0.36, 0.12, dark(), 1.06, 0.02) },
  anchor: (k) => { const m = metal('#41597a', 0.45); arm(k, 0, 1.75, 0.16, m); k.plate([[1.55, -0.06], [1.72, -0.34], [1.5, -0.62], [1.82, -0.5], [2.0, 0], [1.82, 0.5], [1.5, 0.62], [1.72, 0.34], [1.55, 0.06]], 0.16, m); k.box(0.1, 0.12, 0.62, m, 1.15); k.tor(0.13, 0.04, brass(), 0.98, 0.06, 0, 1, 16) },
  jet: (k) => { for (const s of [-1, 1]) { k.rod(0.22, 0.2, 0.8, plastic('#e8ecf2'), 0.35, 0.18, s * 0.42); k.cone(0.2, 0.3, plastic('#e5202b'), 0.9, 0.18, s * 0.42, 0, 20); k.rod(0.24, 0.16, 0.16, dark(), -0.1, 0.18, s * 0.42); k.rod(0.17, 0.13, 0.1, glow('#ff8a1a', 1.6), -0.18, 0.18, s * 0.42) } k.plate([[1.0, -0.42], [1.5, -0.1], [1.5, 0.1], [1.0, 0.42]], 0.16, dark()); arm(k, 0, 1.05, 0.4) },
  bow: (k) => { arm(k, 0, 1.1, 0.14, wood()); const c = new THREE.CatmullRomCurve3([[1.02, -0.78], [1.2, -0.62], [1.42, -0.28], [1.36, 0], [1.42, 0.28], [1.2, 0.62], [1.02, 0.78]].map(([x, z]) => new THREE.Vector3(x, 0, z))); k.put(new THREE.TubeGeometry(c, 30, 0.06, 8), wood()); k.box(0.02, 0.02, 1.54, plastic('#f1f1ec'), 1.02); k.rod(0.025, 0.025, 0.75, wood(), 1.38, 0.05); k.cone(0.07, 0.17, steel(), 1.82, 0.05) },
  scatter: (k) => { arm(k, 0, 1.05, 0.3, wood()); for (const s of [-1, 1]) k.rod(0.1, 0.1, 0.8, iron(), 1.42, 0.03, s * 0.1); k.box(0.3, 0.2, 0.36, brass(), 1.05, 0.02) },
  cannon: (k) => { k.rod(0.3, 0.24, 0.95, iron(), 1.32, 0.12); k.rod(0.31, 0.31, 0.12, brass(), 1.76, 0.12); k.rod(0.17, 0.17, 0.02, plastic('#08080a'), 1.83, 0.12); k.ball(0.3, iron(), 0.85, 0.12); k.rod(0.33, 0.33, 0.08, brass(), 1.1, 0.12); arm(k, 0, 1.2, 0.36, wood()) },
  chakram: (k) => { arm(k, 0, 1.0, 0.22, dark()); k.box(0.1, 0.12, 0.5, brass(), 1.0) },
  harpoon: (k) => { arm(k, 0, 1.0, 0.26, plastic('#1f5fd6')); k.rod(0.1, 0.1, 0.5, iron(), 1.2, 0.05); k.rod(0.035, 0.035, 0.5, steel(), 1.55, 0.05); k.blade([[1.72, 0], [1.62, -0.14], [1.98, 0], [1.62, 0.14]], 0.1, steel(), 0, 0.05); k.put(new THREE.TorusGeometry(0.16, 0.055, 8, 20), wood(), 0.98, 0.14) },
  bombs: (k) => { arm(k, 0, 1.0, 0.4, dark()); k.put(new THREE.CylinderGeometry(0.26, 0.24, 0.6, 24, 1).rotateZ(-0.75), plastic('#2b3d1a'), 1.12, 0.22); k.put(new THREE.TorusGeometry(0.25, 0.045, 8, 24).rotateX(Math.PI / 2).rotateZ(-0.75), brass(), 1.32, 0.43); k.ball(0.17, iron(), 1.32, 0.42) },
  laser: (k) => { arm(k, 0, 1.0, 0.3, plastic('#e8ecf2')); k.rod(0.17, 0.12, 0.6, plastic('#e8ecf2'), 1.24, 0.05); for (const x of [1.1, 1.24, 1.38]) k.rod(0.19, 0.19, 0.04, dark(), x, 0.05); k.rod(0.09, 0.06, 0.12, glow('#ff1f3a', 2), 1.58, 0.05) },
  strike: (k) => { arm(k, 0, 1.0, 0.24, plastic('#ff6a13')); k.rod(0.14, 0.14, 0.55, plastic('#ff6a13'), 1.24, 0.08); k.rod(0.16, 0.16, 0.06, dark(), 1.52, 0.08); k.ball(0.1, glow('#ff3a1a', 2), 1.54, 0.08) },
  venom: (k) => { arm(k, 180, 1.0, 0.3, dark()); k.put(new THREE.CapsuleGeometry(0.24, 0.42, 6, 16).rotateX(Math.PI / 2), mat('tox', () => std('#7dff1f', 0.15, 0, { clearcoat: 1, emissive: new THREE.Color('#3fa80a'), emissiveIntensity: 0.5 })), -1.0, 0.14); for (const s of [-0.24, 0.24]) k.put(new THREE.TorusGeometry(0.25, 0.035, 8, 20), steel(), -1.0, 0.14, s); k.rod(0.08, 0.05, 0.3, dark(), -1.32, 0.05) },
  mines: (k) => { arm(k, 180, 1.05, 0.44, plastic('#ffbe0a')); for (let i = 0; i < 3; i++) k.cyl(0.24, 0.24, 0.07, i % 2 ? iron() : plastic('#c3141c'), -1.16, 0.06 + i * 0.09); k.ball(0.06, glow('#ff2a2a', 2), -1.16, 0.32) },
  glue: (k) => { arm(k, 0, 1.0, 0.26, plastic('#ff8a12')); k.put(new THREE.CapsuleGeometry(0.2, 0.3, 6, 16), plastic('#ff8a12'), 0.95, 0.26); k.rod(0.16, 0.05, 0.55, plastic('#f6f3ea'), 1.35, 0.08); k.ball(0.07, plastic('#fff3a8'), 1.63, 0.08) },
  hole: (k) => { for (const d of [0, 120, 240]) { arm(k, d, 1.15, 0.12, metal('#33225a', 0.3)); const [x, z] = at2(1.25, d); k.ball(0.17, plastic('#050308'), x, 0.03, z); k.tor(0.24, 0.03, glow('#a34aff', 1.8), x, 0.03, z, 1, 20) } },
  leech: (k) => { for (const s of [-1, 1]) { const m = plastic('#8a1030'); k.plate([[0.9, s * 0.12], [1.15, s * 0.44], [1.5, s * 0.42], [1.72, s * 0.1], [1.5, s * 0.22], [1.2, s * 0.2]], 0.16, m); for (let i = 0; i < 3; i++) k.cone(0.05, 0.16, mat('ivory', () => std('#f4ecd2', 0.35, 0)), 1.22 + i * 0.15, 0, s * (0.16 - i * 0.02), s * (Math.PI / 2)) } arm(k, 0, 1.0, 0.34, plastic('#8a1030')); k.ball(0.15, glow('#ff1f4a', 0.8), 0.95, 0.12) },
  slinger: (k) => { arm(k, 0, 1.0, 0.28, plastic('#ffbe0a')); k.cyl(0.18, 0.18, 0.2, dark(), 1.02); for (const s of [-1, 1]) { k.plate([[1.02, s * 0.08], [1.25, s * 0.5], [1.55, s * 0.5], [1.78, s * 0.14], [1.7, s * 0.12], [1.48, s * 0.36], [1.3, s * 0.36], [1.12, s * 0.06]], 0.15, steel()); k.cyl(0.06, 0.06, 0.2, plastic('#c3141c'), 1.25, 0, s * 0.42) } },
  shield: (k) => { arm(k, 0, 1.35, 0.3); const pts: number[][] = []; for (let i = -6; i <= 6; i++) pts.push([1.55 - (i / 6) ** 2 * 0.2, (i / 6) * 0.98]); for (let i = 6; i >= -6; i--) pts.push([1.42 - (i / 6) ** 2 * 0.2, (i / 6) * 0.98]); k.plate(pts, 0.52, plastic('#1f5fd6')); for (const y of [-0.27, 0.27]) k.plate(pts.map(([x, z]) => [x + 0.02, z * 1.01]), 0.05, steel(), 0, y); k.put(new THREE.SphereGeometry(0.2, 18, 12), brass(), 1.5, 0, 0, 0, 0, 0, 0.6, 1, 1) },
  mirror: (k) => { const mm = metal('#f4f8ff', 0.04); for (const d of [0, 120, 240]) { arm(k, d, 1.3, 0.16); const [x, z] = at2(1.36, d); k.box(0.1, 0.44, 1.02, brass(), x, 0.02, z, 0, -d * R); const [q, w] = at2(1.4, d); k.box(0.06, 0.36, 0.92, mm, q, 0.02, w, 0, -d * R) } },
  torch: (k) => { arm(k, 0, 1.0, 0.26, dark()); k.rod(0.11, 0.11, 0.5, dark(), 1.25, 0.05); k.rod(0.12, 0.19, 0.16, brass(), 1.52, 0.05); k.rod(0.1, 0.1, 0.02, glow('#ff8a1a', 2), 1.59, 0.05); for (const s of [-1, 1]) k.put(new THREE.CapsuleGeometry(0.12, 0.34, 5, 14).rotateZ(Math.PI / 2), plastic('#c3141c'), 0.8, 0.2, s * 0.24) },
  tesla: (k) => { for (const d of [0, 180]) { arm(k, d, 1.05, 0.16); const [x, z] = at2(1.12, d); for (let i = 0; i < 5; i++) k.tor(0.14 - i * 0.015, 0.028, bronze(), x, -0.02 + i * 0.07, z, 1, 18); k.tor(0.14, 0.055, steel(), x, 0.38, z, 1, 20); k.ball(0.1, glow('#7ad0ff', 1.8), x, 0.4, z) } },
  magnet: (k) => { arm(k, 0, 0.95, 0.4, dark()); for (const s of [-1, 1]) { const a = 35 * R * s, [x, z] = pol(1.12, a); k.box(0.5, 0.28, 0.26, plastic('#e5202b'), x, 0, z, 0, -a * 0.35); const [q, w] = pol(1.44, a * 0.92); k.box(0.2, 0.28, 0.26, steel(), q, 0, w, 0, -a * 0.35) } k.box(0.26, 0.28, 0.98, plastic('#e5202b'), 0.84) },
  fan: (k) => { arm(k, 0, 1.2, 0.2, plastic('#e8ecf2')); k.put(new THREE.TorusGeometry(0.5, 0.05, 8, 32).rotateY(Math.PI / 2), plastic('#00a7c4'), 1.38, 0.16); k.ball(0.1, plastic('#00a7c4'), 1.4, 0.16); for (let i = 0; i < 5; i++) k.put(new THREE.BoxGeometry(0.03, 0.4, 0.17).translate(0, 0.26, 0).rotateY(0.5).rotateX((i / 5) * TAU), plastic('#e8ecf2'), 1.38, 0.16) },
  siphon: (k) => { k.tor(0.98, 0.05, metal('#2b6f66', 0.3)); for (const d of [0, 90, 180, 270]) { arm(k, d, 1.1, 0.12, dark()); const [x, z] = at2(1.2, d); k.rod(0.08, 0.2, 0.3, brass(), x, 0.02, z, -d * R); const [q, w] = at2(1.34, d); k.rod(0.12, 0.12, 0.02, glow('#2affd0', 1.4), q, 0.02, w, -d * R) } },
  clock: (k) => { k.cyl(0.98, 0.98, 0.05, plastic('#f6f3ea'), 0, -0.02, 0, 0, 0, 0, 40); k.tor(1.0, 0.055, brass()); k.around(12, (a, i) => { const [x, z] = pol(0.84, a); k.box(i % 3 ? 0.08 : 0.16, 0.02, 0.035, plastic('#17181b'), x, 0.02, z, 0, -a) }); k.blade([[0.5, -0.05], [1.7, -0.08], [1.98, 0], [1.7, 0.08], [0.5, 0.05]], 0.1, plastic('#17181b'), 0, 0.08); k.blade([[0.5, -0.07], [1.25, -0.1], [1.52, 0], [1.25, 0.1], [0.5, 0.07]], 0.1, plastic('#17181b'), 0, 0.06, 0, -Math.PI / 2) },
  moons: (k) => { k.tor(2.35, 0.018, steel(), 0, 0, 0, 1, 72); for (const [i, d] of [0, 120, 240].entries()) { arm(k, d, 2.05, 0.05, steel()); const [x, z] = at2(2.35, d); k.ball(0.34, plastic(['#d9d3c4', '#e0703a', '#5a8fd0'][i]), x, 0, z); for (const [a, b] of [[0.16, 0.12], [-0.12, 0.17], [0.02, -0.18]]) k.cyl(0.07, 0.07, 0.02, plastic(['#a8a192', '#a8471c', '#e8f0ff'][i]), x + a, 0.29, z + b, 0, 0, 0, 12) } },
  bats: (k) => { k.box(0.62, 0.34, 0.62, wood(), 0, 0.3); k.box(0.68, 0.06, 0.68, plastic('#3a0d52'), 0, 0.5); for (const d of [0, 90, 180, 270]) { const [x, z] = at2(0.32, d); k.put(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14).rotateZ(Math.PI / 2), plastic('#08080a'), x, 0.3, z, 0, -d * R) } },
  minis: (k) => { for (const d of [0, 180]) { arm(k, d, 1.1, 0.4, dark()); const [x, z] = at2(1.16, d); k.cyl(0.26, 0.3, 0.12, plastic('#ffbe0a'), x, 0.08, z); k.cyl(0.16, 0.16, 0.08, plastic('#d4121f'), x, 0.16, z); k.put(new THREE.ConeGeometry(0.12, 0.16, 12).rotateX(Math.PI), steel(), x, -0.04, z) } },
}
function at(r: number, d: number) { const [x, z] = pol(r, d * R); return [x, 0, z, 0, -d * R] as [number, number, number, number, number] }
function at2(r: number, d: number) { return pol(r, d * R) }
function starRing(n: number, a: number, b: number) { return Array.from({ length: n * 2 }, (_, i) => { const t = (i / (n * 2)) * TAU, r = i % 2 ? b : a; return [Math.cos(t) * r, Math.sin(t) * r] }) }

const cache = new Map<string, THREE.Group>()
const cached = (key: string, make: () => THREE.Group) => { let g = cache.get(key); if (!g) cache.set(key, (g = make())); if (cache.size > 400) cache.delete(cache.keys().next().value!); return g.clone() }

export const RING_Y = 1.0
export function weaponModel(id: string) {
  return cached('w' + id, () => { const k = new Kit(); k.tor(0.55, 0.055, metal('#9ba1aa', 0.25), 0, 0, 0, 1, 44); WEAPON[id](k); return k.build() })
}
export function bodyModel(l: Loadout) {
  const k = l.look, key = ['b', l.a, l.t, l.c, l.m[0], l.m[1], k.frame, k.skin, k.emblem].join('.')
  return cached(key, () => {
    const kit = new Kit(), s = SKINS[k.skin]
    tip(kit, l.t); armor(kit, l.a, s.m); frame(kit, l)
    // Core: a lit ring around the emblem. Chips: two studs.
    kit.tor(0.36, 0.045, glow(CORE[l.c], 1.3), 0, 1.045, 0, 1, 40)
    l.m.forEach((id, i) => { if (id) { const [x, z] = pol(0.43, i * Math.PI + 0.8); kit.box(0.1, 0.05, 0.1, glow(CHIP[CHIPS[id].r], 0.5), x, 1.04, z, 0, 0.8) } })
    const g = kit.build()
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.09, 40).rotateY(Math.PI / 2), [plastic(s.c), mat('e' + [k.emblem, k.skin].join(), () => new THREE.MeshPhysicalMaterial({ map: emblemTexture(k.emblem, s.c, readable(s), s.b === s.c ? s.a : s.b), roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.12 })), plastic(s.c)])
    cap.position.y = 1.07
    g.add(cap)
    return g
  })
}
/** The skin color that stands out most on the inner disc. */
function readable(s: { a: string; b: string; c: string }) {
  const lum = (h: string) => { const c = new THREE.Color(h); return Math.pow(0.21 * c.r + 0.72 * c.g + 0.07 * c.b, 1 / 2.2) }
  const base = lum(s.c)
  return [s.a, s.b, '#ffffff', '#101114'].map((c) => [c, Math.abs(lum(c) - base)] as const).find(([, d], i) => d > (i < 2 ? 0.32 : 0.4))?.[0] ?? '#101114'
}

export interface TopModel { group: THREE.Group; lean: THREE.Group; body: THREE.Group; weapon: THREE.Group; load: Loadout; extra?: THREE.Object3D }
export function buildTop(l: Loadout): TopModel {
  const group = new THREE.Group(), lean = new THREE.Group(), body = bodyModel(l), weapon = new THREE.Group()
  weapon.position.y = RING_Y; weapon.add(weaponModel(l.w)); lean.add(body, weapon); group.add(lean)
  const m: TopModel = { group, lean, body, weapon, load: l }
  if (l.w === 'glove') { m.extra = gloveModel(); weapon.add(m.extra) }
  if (l.w === 'chakram') { m.extra = entModel('chakram'); m.extra.position.set(1.35, 0, 0); weapon.add(m.extra) }
  if (l.w === 'flail') { const b = entModel('flail'); b.position.set(1.85, 0, 0); m.extra = b; weapon.add(b) }
  return m
}
function gloveModel() {
  return cached('glove', () => { const k = new Kit(), r = plastic('#d4121f'); k.ball(0.36, r, 0.3, 0.02, 0, 0.9); k.ball(0.17, r, 0.22, 0.12, 0.26); k.rod(0.24, 0.26, 0.2, plastic('#f6f3ea'), 0); return k.build() })
}

// ---- things that fly, lie or run around ----
const ENT: Record<string, (k: Kit) => void> = {
  arrow: (k) => { k.rod(0.03, 0.03, 0.8, wood(), -0.1); k.cone(0.09, 0.22, steel(), 0.4); k.box(0.2, 0.02, 0.2, plastic('#e5202b'), -0.45); k.box(0.2, 0.2, 0.02, plastic('#e5202b'), -0.45) },
  pellet: (k) => { k.ball(0.13, brass()) },
  ball: (k) => { k.ball(0.42, iron()) },
  chakram: (k) => { const pts = starRing(8, 0.52, 0.42), s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); s.holes.push(new THREE.Path().absarc(0, 0, 0.27, 0, TAU, true)); k.put(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }).rotateX(-Math.PI / 2), steel(), 0, -0.03, 0); k.tor(0.29, 0.03, brass(), 0, 0, 0, 1, 24) },
  harpoon: (k) => { k.rod(0.04, 0.04, 0.8, steel(), -0.2); k.blade([[0.2, 0], [0.1, -0.2], [0.55, 0], [0.1, 0.2]], 0.12, steel()) },
  bomb: (k) => { k.ball(0.34, iron()); k.cyl(0.09, 0.1, 0.12, brass(), 0, 0.35); k.ball(0.07, glow('#ffb21a', 2.5), 0.02, 0.46) },
  mine: (k) => { k.cyl(0.3, 0.38, 0.14, iron(), 0, 0.07); k.tor(0.36, 0.035, plastic('#ffbe0a'), 0, 0.06, 0, 1, 24); k.ball(0.09, glow('#ff2a2a', 2), 0, 0.16) },
  bat: (k) => { const m = plastic('#4a1a6a'); k.ball(0.15, m); for (const s of [-1, 1]) { k.plate([[0.1, s * 0.08], [0.16, s * 0.5], [-0.02, s * 0.62], [-0.06, s * 0.42], [-0.16, s * 0.34], [-0.1, s * 0.08]], 0.03, m, 0, 0.03); k.cone(0.05, 0.12, m, 0.1, 0.13, s * 0.07); k.ball(0.03, glow('#ff2a4a', 2), 0.13, 0.05, s * 0.06) } },
  mini: (k) => { k.put(new THREE.ConeGeometry(0.2, 0.3, 14).rotateX(Math.PI), steel(), 0, 0.15); k.plate(starRing(6, 0.46, 0.34), 0.12, plastic('#ffbe0a'), 0, 0.36); k.cyl(0.18, 0.2, 0.1, plastic('#d4121f'), 0, 0.46) },
  flail: (k) => { k.ball(0.36, iron()); for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0.7, 0.5, 0.7], [-0.7, 0.5, 0.7], [0.7, 0.5, -0.7], [-0.7, 0.5, -0.7]]) { const d = new THREE.Vector3(x, y, z).normalize(), g = new THREE.ConeGeometry(0.09, 0.24, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); k.put(g, steel(), d.x * 0.43, d.y * 0.43, d.z * 0.43) } },
}
export const hasEnt = (k: string) => k in ENT
export function entModel(kind: string) { return cached('n' + kind, () => { const k = new Kit(); ENT[kind](k); return k.build() }) }
/** One armor ring, tip or core by itself, for item pictures. */
export function partModel(slot: string, id: string): THREE.Group {
  return cached('part' + slot + id, () => {
    const k = new Kit()
    if (slot === 'a') { armor(k, id, '#b9bfc8'); k.cyl(0.66, 0.6, 0.1, plastic('#26282d'), 0, 0.5, 0, 0, 0, 0, 36) }
    if (slot === 't') { tip(k, id); k.cyl(0.6, 0.58, 0.08, plastic('#3b3f47'), 0, 0.47, 0, 0, 0, 0, 32) }
    if (slot === 'c') { k.cyl(0.6, 0.66, 0.14, dark(), 0, 0, 0, 0, 0, 0, 40); k.tor(0.5, 0.07, glow(CORE[id], 1.3), 0, 0.1, 0, 1, 44); k.put(gem(id), mat('gem' + id, () => std(CORE[id], 0.12, 0, { clearcoat: 1, emissive: new THREE.Color(CORE[id]), emissiveIntensity: 0.45, flatShading: true })), 0, 0.16, 0) }
    if (slot === 'm') { const r = CHIPS[id].r; k.box(1, 0.16, 1, plastic('#17202b'), 0, 0, 0); k.box(0.62, 0.12, 0.62, glow(CHIP[r], 0.35), 0, 0.12); k.put(new THREE.PlaneGeometry(0.58, 0.58).rotateX(-Math.PI / 2), mat('chip' + id, () => new THREE.MeshStandardMaterial({ map: chipTexture(id), transparent: true, roughness: 0.6 })), 0, 0.186, 0, 0, -0.5); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { k.box(0.1, 0.06, 0.16, brass(), -0.33 + i * 0.22, -0.02, s * 0.56); k.box(0.16, 0.06, 0.1, brass(), s * 0.56, -0.02, -0.33 + i * 0.22) } }
    return k.build()
  })
}
