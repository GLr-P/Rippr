// Moving effects: chunky solid particles, trails, auras, shockwaves and lightning.
import * as THREE from 'three'
import { TRAILS, AURAS, type Trail } from '../../shared/looks.ts'

const TAU = Math.PI * 2
export const height = (r: number) => 0.026 * Math.min(r, 7.68) ** 2
/** Shaded from above without needing any lights, so it stays cheap and can glow. */
const round = () => { const m = new THREE.MeshBasicMaterial(); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float up;').replace('#include <begin_vertex>', '#include <begin_vertex>\nup = normalize(mat3(instanceMatrix) * normal).y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float up;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .62 + .38 * up;') }; return m }
type Shape = 'spark' | 'puff' | 'star' | 'square' | 'petal'
interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s: number; grow: number; g: number; a: THREE.Color; b: THREE.Color; r: number; vr: number; drag: number }

const colors = new Map<string, THREE.Color>()
export const col = (h: string) => { let c = colors.get(h); if (!c) colors.set(h, (c = new THREE.Color(h))); return c }

/** Strong colors burn brighter than white, so sparks and fire glow. Greys stay as they are. */
const hots = new Map<string, THREE.Color>(), hsl = { h: 0, s: 0, l: 0 }
const hot = (h: string, k: number) => { const key = h + k; let c = hots.get(key); if (!c) { c = new THREE.Color(h); const m = Math.max(c.r, c.g, c.b), low = Math.min(c.r, c.g, c.b); c.getHSL(hsl); c.multiplyScalar(1 + k * m * (m > 0 ? (m - low) / m : 0)); hots.set(key, c) } return c }
const HOT: Record<Shape, number> = { spark: 4, puff: 0.8, star: 2, square: 0.9, petal: 0.4 }

export class Particles {
  group = new THREE.Group()
  private sets = new Map<Shape, { mesh: THREE.InstancedMesh; list: P[] }>()
  private d = new THREE.Object3D()
  private c = new THREE.Color()
  dispose() { this.group.traverse((o) => { const m = o as THREE.InstancedMesh; if (!m.isMesh) return; m.geometry.dispose(); for (const x of [m.material].flat()) x.dispose(); if (m.isInstancedMesh) m.dispose() }) }
  constructor(max = 260) {
    const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, r = i % 2 ? 0.45 : 1; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r) }))
    const geo: Record<Shape, THREE.BufferGeometry> = {
      spark: new THREE.BoxGeometry(1, 0.16, 0.16), puff: new THREE.IcosahedronGeometry(1, 1), square: new THREE.BoxGeometry(1, 1, 1),
      star: new THREE.ExtrudeGeometry(star, { depth: 0.25, bevelEnabled: false }).rotateX(-Math.PI / 2), petal: new THREE.SphereGeometry(1, 8, 5).scale(1, 0.2, 0.6),
    }
    for (const k of Object.keys(geo) as Shape[]) {
      const mesh = new THREE.InstancedMesh(geo[k], k === 'puff' || k === 'petal' ? round() : new THREE.MeshBasicMaterial(), max)
      mesh.frustumCulled = false; mesh.count = 0
      mesh.setColorAt(0, col('#ffffff'))
      this.sets.set(k, { mesh, list: [] }); this.group.add(mesh)
    }
  }
  add(k: Shape, x: number, y: number, z: number, o: Partial<Omit<P, 'a' | 'b'>> & { a: string; b?: string }) {
    const s = this.sets.get(k)!
    if (s.list.length >= s.mesh.instanceMatrix.count) s.list.shift()
    s.list.push({ x, y, z, vx: 0, vy: 0, vz: 0, t: 0, life: 0.5, s: 0.15, grow: -1, g: 0, r: Math.random() * TAU, vr: 0, drag: 0, ...o, a: hot(o.a, HOT[k]), b: hot(o.b ?? o.a, HOT[k]) })
  }
  /** A burst in all directions, or around one angle. */
  burst(k: Shape, n: number, x: number, y: number, z: number, speed: number, o: Partial<Omit<P, 'a' | 'b'>> & { a: string; b?: string; ang?: number; spread?: number; up?: number }) {
    const { ang, spread, up = 4, ...rest } = o
    for (let i = 0; i < n; i++) {
      const a = ang === undefined ? Math.random() * TAU : ang + (Math.random() - 0.5) * (spread ?? 1.4), v = speed * (0.35 + Math.random() * 0.75)
      this.add(k, x, y, z, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: Math.random() * up, g: 14, ...rest, life: (rest.life ?? 0.4) * (0.6 + Math.random() * 0.7), s: (rest.s ?? 0.15) * (0.6 + Math.random() * 0.8) })
    }
  }
  update(dt: number) {
    const d = this.d
    for (const [k, { mesh, list }] of this.sets) {
      for (let i = list.length - 1; i >= 0; i--) if ((list[i].t += dt) >= list[i].life) list.splice(i, 1)
      list.forEach((p, i) => {
        const f = p.drag ? Math.exp(-p.drag * dt) : 1
        p.vx *= f; p.vz *= f; p.vy = p.vy * f - p.g * dt
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt
        const floor = height(Math.hypot(p.x, p.z)) + 0.04
        if (p.g > 0 && p.y < floor) { p.y = floor; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7 }
        const u = p.t / p.life, s = p.s * (p.grow < 0 ? 1 - u * u : Math.min(1, u * 6) * (1 + p.grow * u) * (u > 0.65 ? (1 - u) / 0.35 : 1))
        d.position.set(p.x, p.y, p.z)
        if (k === 'spark') { const v = Math.hypot(p.vx, p.vy, p.vz); d.rotation.set(0, -Math.atan2(p.vz, p.vx), Math.asin(v > 0.01 ? p.vy / v : 0), 'YXZ'); d.scale.set(s * (1 + v * 0.18), s, s) }
        else { d.rotation.set(p.r * 0.7, p.r, k === 'star' ? p.r * 0.4 : 0); d.scale.setScalar(Math.max(0.0001, s)) }
        d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, this.c.copy(p.a).lerp(p.b, u))
      })
      mesh.count = list.length; mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
  clear() { for (const s of this.sets.values()) { s.list.length = 0; s.mesh.count = 0 } }
}

/** A flat band on the bowl that follows a top. */
class Ribbon {
  mesh: THREE.Mesh
  private pts: { x: number; y: number; z: number; t: number }[] = []
  private pos: THREE.BufferAttribute; private colr: THREE.BufferAttribute
  private N = 34; private w: number; private a: THREE.Color; private b: THREE.Color; private rainbow: boolean; private side: number
  constructor(w: number, a: string, b: string, rainbow = false, side = 0) {
    this.w = w; this.a = hot(a, 1.5); this.b = hot(b, 1.5); this.rainbow = rainbow; this.side = side
    const g = new THREE.BufferGeometry(), idx: number[] = []
    this.pos = new THREE.BufferAttribute(new Float32Array(this.N * 6), 3); this.colr = new THREE.BufferAttribute(new Float32Array(this.N * 8), 4)
    for (let i = 0; i < this.N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    g.setAttribute('position', this.pos); g.setAttribute('color', this.colr); g.setIndex(idx)
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1
  }
  update(x: number, y: number, z: number, now: number, len: number) {
    const last = this.pts[0]
    if (last && Math.hypot(last.x - x, last.z - z) > 4) this.pts.length = 0
    if (!last || Math.hypot(last.x - x, last.z - z) > 0.12 || now - last.t > 0.05) this.pts.unshift({ x, y, z, t: now })
    while (this.pts.length > this.N || (this.pts.length && now - this.pts[this.pts.length - 1].t > len)) this.pts.pop()
    const c = new THREE.Color()
    for (let i = 0; i < this.N; i++) {
      const p = this.pts[Math.min(i, this.pts.length - 1)] ?? { x, y, z, t: now }, q = this.pts[Math.min(i + 1, this.pts.length - 1)] ?? p, o = this.pts[Math.max(0, Math.min(i, this.pts.length - 1) - 1)] ?? p
      let dx = o.x - q.x, dz = o.z - q.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l
      const u = Math.min(1, (now - p.t) / len), w = this.w * (1 - u), cx = p.x - dz * this.side, cz = p.z + dx * this.side
      this.pos.setXYZ(i * 2, cx - dz * w, p.y, cz + dx * w); this.pos.setXYZ(i * 2 + 1, cx + dz * w, p.y, cz - dx * w)
      if (this.rainbow) c.setHSL((now * 0.6 + i * 0.05) % 1, 0.95, 0.55).multiplyScalar(1.8); else c.copy(this.a).lerp(this.b, u)
      const al = i < this.pts.length - 1 ? 0.92 * (1 - u * u) : 0
      this.colr.setXYZW(i * 2, c.r, c.g, c.b, al); this.colr.setXYZW(i * 2 + 1, c.r, c.g, c.b, al)
    }
    this.pos.needsUpdate = true; this.colr.needsUpdate = true
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

export class TrailFx {
  group = new THREE.Group()
  private ribbons: Ribbon[] = []; private left = 0; private T: Trail; private on: boolean
  constructor(id: string) {
    const T = (this.T = TRAILS[id]); this.on = id !== 'none'
    if (!this.on) return
    if (T.k === 'ribbon') this.ribbons.push(new Ribbon(0.36, T.a, T.b))
    if (T.k === 'rainbow') this.ribbons.push(new Ribbon(0.46, T.a, T.b, true))
    if (T.k === 'double') this.ribbons.push(new Ribbon(0.11, T.a, T.b, false, 0.42), new Ribbon(0.11, T.a, T.b, false, -0.42))
    if (T.k === 'flames') this.ribbons.push(new Ribbon(0.3, T.b, T.b))
    for (const r of this.ribbons) this.group.add(r.mesh)
  }
  update(p: Particles, x: number, y: number, z: number, vx: number, vz: number, now: number, dt: number) {
    if (!this.on) return
    const T = this.T, sp = Math.hypot(vx, vz), nx = sp ? vx / sp : 1, nz = sp ? vz / sp : 0
    for (const r of this.ribbons) r.update(x, y + 0.05, z, now, 0.75)
    this.left += sp * dt
    const gap = { ribbon: 9e9, rainbow: 9e9, double: 9e9, dashes: 0.62, dots: 0.34, flames: 0.26, bolts: 0.42, smoke: 0.42, squares: 0.36, stars: 0.36 }[T.k]
    while (this.left > gap) {
      this.left -= gap
      const j = () => (Math.random() - 0.5) * 0.7, bx = x - nx * 0.6, bz = z - nz * 0.6, pick = Math.random() < 0.5 ? T.a : T.b
      if (T.k === 'dashes') p.add('square', bx, y + 0.05, bz, { a: this.alt() ? T.a : T.b, s: 0.24, life: 1, r: -Math.atan2(nz, nx) })
      if (T.k === 'dots') p.add('puff', bx + j(), y + 0.15, bz + j(), { a: pick, s: 0.15, life: 0.9, vy: 0.7, grow: 0.2 })
      if (T.k === 'flames') p.add('puff', bx + j() * 0.6, y + 0.12, bz + j() * 0.6, { a: T.a, b: T.b, s: 0.3, life: 0.5, vy: 2.2 })
      if (T.k === 'bolts') { const a = Math.random() * TAU; p.add('spark', bx, y + 0.2, bz, { a: T.a, b: T.b, s: 0.36, life: 0.35, vx: Math.cos(a) * 4, vz: Math.sin(a) * 4, vy: 1, drag: 4 }) }
      if (T.k === 'smoke') p.add('puff', bx + j() * 0.5, y + 0.2, bz + j() * 0.5, { a: T.a, b: T.b, s: 0.3, life: 0.9, vy: 0.8, grow: 0.9 })
      if (T.k === 'squares') p.add('square', bx + j(), y + 0.12, bz + j(), { a: pick, s: 0.17, life: 0.8, vy: 0.5, r: 0 })
      if (T.k === 'stars') p.add('star', bx + j(), y + 0.2, bz + j(), { a: T.a, b: T.b, s: 0.17, life: 0.8, vy: 0.8, vr: 4 })
    }
  }
  private flip = false
  private alt() { return (this.flip = !this.flip) }
  dispose() { for (const r of this.ribbons) r.dispose() }
}

const flat = (c: string, o = 1) => new THREE.MeshBasicMaterial({ color: hot(c, 1.6), transparent: o < 1, opacity: o, depthWrite: o === 1, side: THREE.DoubleSide })
export class AuraFx {
  group = new THREE.Group()
  private id: string; private acc = 0
  private parts: THREE.Object3D[] = []
  constructor(id: string) {
    this.id = id
    if (id === 'none') return
    const A = AURAS[id], g = this.group
    if (A.k === 'ring') { g.add(new THREE.Mesh(new THREE.RingGeometry(1.16, 1.3, 64).rotateX(-Math.PI / 2), flat(A.a)), new THREE.Mesh(new THREE.RingGeometry(1.36, 1.42, 64).rotateX(-Math.PI / 2), flat(A.b))); g.position.y = 0.08 }
    if (A.k === 'halo') for (const [r, c, t] of [[1.32, A.a, 0.32], [1.5, A.b, -0.24]] as const) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 64).rotateX(Math.PI / 2), flat(c)); m.rotation.x = t; m.position.y = 0.6; const h = new THREE.Group(); h.add(m); g.add(h); this.parts.push(h) }
    if (A.k === 'orbs') for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(i % 2 ? 0.14 : 0.18, i % 2 ? 0 : 1), new THREE.MeshStandardMaterial({ color: i % 2 ? A.b : A.a, roughness: 0.25, emissive: i % 2 ? A.b : A.a, emissiveIntensity: 1.3 })); g.add(m); this.parts.push(m) }
    if (A.k === 'spikes') for (let i = 0; i < 10; i++) { const h = new THREE.Group(), m = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 4).rotateZ(-Math.PI / 2), flat(i % 2 ? A.a : A.b)); m.position.set(1.45, 0.12, 0); h.rotation.y = (i / 10) * TAU; h.add(m); g.add(h); this.parts.push(m) }
  }
  update(p: Particles, x: number, y: number, z: number, now: number, dt: number, size = 1) {
    if (this.id === 'none') return
    const A = AURAS[this.id], t = now
    if (A.k === 'ring') { const s = 1 + Math.sin(t * 5) * 0.03; this.group.scale.set(s, 1, s) }
    if (A.k === 'halo') this.parts.forEach((h, i) => { h.rotation.y = t * (i ? -2.4 : 1.8) })
    if (A.k === 'orbs') this.parts.forEach((m, i) => { const a = t * 2.4 + (i / 4) * TAU; m.position.set(Math.cos(a) * 1.5, 0.6 + Math.sin(t * 3 + i * 2) * 0.22, Math.sin(a) * 1.5); m.rotation.set(t * 2, t * 3, 0) })
    if (A.k === 'spikes') { this.group.rotation.y = -t * 1.2; this.parts.forEach((m, i) => { m.scale.x = 0.7 + 0.5 * Math.abs(Math.sin(t * 4 + i * 1.7)) }) }
    const rate = { ring: 0, halo: 0, orbs: 0, spikes: 0, flames: 30, bolts: 9, snow: 12, smoke: 11, petals: 9, bubbles: 13 }[A.k]
    this.acc += rate * dt
    while (this.acc > 1) {
      this.acc--
      const a = Math.random() * TAU, r = (1.08 + Math.random() * 0.22) * size, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, tx = -Math.sin(a), tz = Math.cos(a)
      if (A.k === 'flames') p.add('puff', px, y + 0.2, pz, { a: A.a, b: A.b, s: 0.24, life: 0.45, vy: 3, vx: tx * 1.6, vz: tz * 1.6 })
      if (A.k === 'bolts') for (let i = 0; i < 3; i++) p.add('spark', px, y + 0.4, pz, { a: A.a, b: A.b, s: 0.34, life: 0.22, vx: tx * 7 + (Math.random() - 0.5) * 5, vz: tz * 7 + (Math.random() - 0.5) * 5, vy: (Math.random() - 0.3) * 5, drag: 5 })
      if (A.k === 'snow') p.add('star', px + tx, y + 1.5 + Math.random() * 0.5, pz + tz, { a: A.a, b: A.b, s: 0.09, life: 1.1, vy: -1.2, vr: 2, grow: 0 })
      if (A.k === 'smoke') p.add('puff', px, y + 0.2, pz, { a: A.a, b: A.b, s: 0.24, life: 1, vy: 1, grow: 0.8, vx: tx, vz: tz })
      if (A.k === 'petals') p.add('petal', px, y + 0.5 + Math.random() * 0.7, pz, { a: Math.random() < 0.5 ? A.a : A.b, s: 0.15, life: 1.1, vx: tx * 2.4, vz: tz * 2.4, vy: 0.4, vr: 5, grow: 0 })
      if (A.k === 'bubbles') p.add('puff', px, y + 0.1, pz, { a: A.a, b: A.b, s: 0.1, life: 0.9, vy: 2, grow: 0.3 })
    }
  }
}

/** A ring that lies on the curved bowl instead of cutting through it. */
function onBowl() {
  const at = { value: new THREE.Vector3() }, m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => { s.uniforms.at = at; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 at;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat far = min(length(position.xz * at.z + at.xy), 7.68); transformed.y = .026 * far * far + .16;') }
  return { m, at: at.value }
}
/** Shockwave rings and lightning, taken from a small pool. */
export class Flashes {
  dispose() { this.group.traverse((o) => { const m = o as THREE.InstancedMesh; if (!m.isMesh) return; m.geometry.dispose(); for (const x of [m.material].flat()) x.dispose(); if (m.isInstancedMesh) m.dispose() }) }
  group = new THREE.Group()
  private rings: { m: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; t: number; life: number; r: number; at: THREE.Vector3 }[] = []
  private bolts: { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; life: number }[] = []
  ring(x: number, z: number, r: number, c: string, life = 0.38) {
    let q = this.rings.find((a) => a.t >= a.life)
    if (!q) { const b = onBowl(), m = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 72).rotateX(-Math.PI / 2), b.m); m.frustumCulled = false; q = { m, t: 0, life, r, at: b.at }; this.rings.push(q); this.group.add(m) }
    q.t = 0; q.life = life; q.r = r; q.m.material.color.copy(hot(c, 2.2)); q.m.position.set(x, 0, z); q.m.visible = true
  }
  bolt(a: THREE.Vector3, b: THREE.Vector3, c: string, w = 0.09, life = 0.16) {
    let q = this.bolts.find((k) => k.t >= k.life)
    if (!q) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 6), 3)); const idx: number[] = []; for (let i = 0; i < 9; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.frustumCulled = false; q = { m, t: 0, life }; this.bolts.push(q); this.group.add(m) }
    q.t = 0; q.life = life; q.m.visible = true; q.m.material.color.copy(hot(c, 6)).multiplyScalar(1.6)
    const p = q.m.geometry.attributes.position as THREE.BufferAttribute, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l
    for (let i = 0; i < 10; i++) { const u = i / 9, off = i && i < 9 ? (Math.random() - 0.5) * 0.7 : 0, x = a.x + dx * u + nx * off, z = a.z + dz * u + nz * off, y = a.y + (b.y - a.y) * u + (i && i < 9 ? Math.random() * 0.4 : 0), h = w * (i && i < 9 ? 1 : 0.4); p.setXYZ(i * 2, x + nx * h, y, z + nz * h); p.setXYZ(i * 2 + 1, x - nx * h, y, z - nz * h) }
    p.needsUpdate = true
  }
  update(dt: number) {
    for (const q of this.rings) if (q.t < q.life) { q.t += dt; const u = Math.min(1, q.t / q.life), s = q.r * (0.25 + 0.75 * (1 - (1 - u) ** 3)); q.m.scale.set(s, 1, s); q.at.set(q.m.position.x, q.m.position.z, s); q.m.material.opacity = 0.9 * (1 - u); if (u >= 1) q.m.visible = false }
    for (const q of this.bolts) if (q.t < q.life) { q.t += dt; if (q.t >= q.life) q.m.visible = false }
  }
}
