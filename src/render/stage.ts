// The one big canvas behind everything: shows either a fight or the top on its stand.
import * as THREE from 'three'
import type { Loadout } from '../../shared/stats.ts'
import { buildTop, weaponModel, bodyModel, partModel, plastic, type TopModel } from './top3d.ts'
import { Particles, TrailFx, AuraFx } from './fx.ts'
import { item, type Tier } from '../../shared/economy.ts'
import { SKINS } from '../../shared/looks.ts'
import { Post } from './post.ts'
import { drawEmblem, canvas as make } from './paint.ts'

/** A photo studio: big soft lights in a pale room, for clean highlights on plastic and metal. */
function studio(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), box = (w: number, h: number, x: number, y: number, z: number, k: number, c = '#ffffff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) }
  s.background = new THREE.Color('#9ca1a9')
  box(9, 6, 0, 10, 2, 7); box(3, 8, -9, 4, 3, 5); box(3, 8, 9, 3, 4, 4, '#dfe9ff'); box(18, 5, 0, 5.5, -9, 1.1); box(8, 3, 0, 1.5, 10, 2); box(20, 20, 0, -8, 0, 0.35, '#4a4c52')
  const g = new THREE.PMREMGenerator(r), t = g.fromScene(s, 0.02).texture
  g.dispose()
  return t
}

export interface Rect { x: number; y: number; w: number; h: number }
export class Stage {
  r: THREE.WebGLRenderer; env: THREE.Texture; post: Post; w = 1; h = 1
  constructor(c: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas: c, antialias: false, depth: false, powerPreference: 'high-performance' })
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap
    this.env = studio(this.r); this.post = new Post(this.r)
    this.size()
    addEventListener('resize', () => this.size())
  }
  size() { this.w = innerWidth; this.h = innerHeight; this.post.size(this.w, this.h) }
  /** Draws less sharp if this device can't keep up. */
  watch(dt: number) { if (this.post.watch(dt)) this.size() }
  render(s: THREE.Scene, c: THREE.Camera) { this.post.render(s, c) }
}

/** The solid color the top stands out from most. */
function backdrop(k: { a: string; b: string }) {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), far = (x: string, y: string) => { const [p, q] = [rgb(x), rgb(y)]; return Math.hypot((p[0] - q[0]) * 0.8, (p[1] - q[1]) * 1.2, (p[2] - q[2]) * 0.7) }
  return ['#f2a900', '#c4202c', '#1a55c9', '#0b8a72', '#e8601a', '#7a2be0', '#0fb8d8'].map((c) => [c, Math.min(far(c, k.a), far(c, k.b) * 1.4)] as const).sort((x, y) => y[1] - x[1])[0][0]
}

const CAP: Record<Tier, [string, string, boolean]> = { plain: ['#12a08c', '#f1f1ec', false], chrome: ['#cfd5dd', '#1f5fd6', true], gold: ['#e8ae1c', '#17181b', true] }
export function capsuleModel(t: Tier) {
  const [a, b, shiny] = CAP[t], g = new THREE.Group(), half = (c: string, up: number) => {
    const h = new THREE.Group(), m = shiny && up > 0 ? new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: 0.16, clearcoat: 1 }) : plastic(c)
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), m), lip = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.12, 48), m), dark = new THREE.Mesh(new THREE.CircleGeometry(0.96, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#101114', side: THREE.DoubleSide }))
    s.position.y = 0.02; lip.position.y = 0.06; dark.position.y = -0.012; for (const o of [s, lip]) o.castShadow = true
    h.add(s, lip, dark); if (up < 0) h.rotation.x = Math.PI
    return h
  }
  g.add(half(a, 1), half(b, -1))
  return g
}

const WHITE = new THREE.Color('#fff'), COLD = new THREE.Color('#3a6aff')
export class Showroom {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100)
  private p = new Particles(160); private top: TopModel | null = null; private trail: TrailFx | null = null; private aura: AuraFx | null = null
  private key = ''; private turn = 0; private weaponTurn = 0; private now = 0; private spin = 0
  private dark = new THREE.Color(); private fog = new THREE.Fog('#000', 9, 24); private back: THREE.Color; private want: THREE.Color; private plate: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshPhysicalMaterial>; private neon: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>; private sides: THREE.DirectionalLight[]
  rect: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private tubes: THREE.InstancedMesh[] = []; private o = new THREE.Object3D(); private tint = new THREE.Color()
  drag = 0; tilt = 0.62; mode: 'top' | 'run' | 'capsule' | 'none' = 'top'
  private wantTilt = 0.62; private pop = 0
  private cap: THREE.Group | null = null; private capT = 0; private opened = false
  constructor(env: THREE.Texture) {
    this.scene.environment = env; this.scene.environmentIntensity = 0.16
    this.back = new THREE.Color('#1246c8'); this.want = this.back.clone(); this.scene.background = this.dark; this.scene.fog = this.fog
    const l = new THREE.SpotLight('#ffe8cc', 2.6, 0, 0.42, 0.9, 0); l.position.set(-3, 9, 4); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { near: 4, far: 18 }); l.shadow.bias = -0.0008; l.shadow.normalBias = 0.02
    this.sides = [-1, 1].map((s) => { const d = new THREE.DirectionalLight('#fff', s < 0 ? 2 : 1.3); d.position.set(s * 7, 2.6, -5); return d }); this.scene.add(l, ...this.sides, this.p.group)
    this.plate = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.4, 0.24, 96), new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.6 })); this.plate.position.y = -0.14; this.plate.receiveShadow = true; this.plate.castShadow = true
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1c1e25', roughness: 0.45, metalness: 0.2 })); floor.position.y = -0.27; floor.receiveShadow = true
    this.neon = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.035, 8, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial()); this.neon.position.y = -0.2
    // Light tubes standing in a half circle behind the stand, and their reflection in the floor.
    floor.renderOrder = -3
    const tube = new THREE.CylinderGeometry(0.035, 0.035, 1, 8).translate(0, 0.5, 0)
    this.tubes = [new THREE.InstancedMesh(tube, new THREE.MeshBasicMaterial(), 13), new THREE.InstancedMesh(tube, new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide }), 13)]
    this.tubes[1].renderOrder = -2; for (const t of this.tubes) t.frustumCulled = false
    this.scene.add(this.plate, floor, this.neon, ...this.tubes)
  }
  set(l: Loadout) {
    const key = JSON.stringify([l.w, l.a, l.t, l.c, l.m, l.look])
    if (key === this.key) return
    this.key = key; this.pop = 1
    if (this.top) this.scene.remove(this.top.group); if (this.trail) { this.scene.remove(this.trail.group); this.trail.dispose() }
    this.top = buildTop(l); this.trail = new TrailFx(l.look.trail); this.aura = new AuraFx(l.look.aura)
    this.top.group.add(this.aura.group); this.scene.add(this.top.group, this.trail.group)
    this.want.set(backdrop(SKINS[l.look.skin]))
  }
  capsule(t: Tier) { if (this.cap) this.scene.remove(this.cap); this.cap = capsuleModel(t); this.capT = 0; this.opened = false; this.scene.add(this.cap); this.mode = 'capsule'; this.want.set({ plain: '#e8601a', chrome: '#3a1a6a', gold: '#8a1420' }[t]) }
  openCapsule(color: string) { this.opened = true; this.capT = 0; for (const h of this.cap?.children ?? []) { const m = (h.children[2] as THREE.Mesh).material as THREE.MeshStandardMaterial; m.emissive.set(color); m.emissiveIntensity = 1.6 } this.p.burst('star', 26, 0, 1, 0, 5, { a: color, b: '#ffffff', s: 0.16, life: 1, up: 6, vr: 6, g: 7 }); this.p.burst('square', 22, 0, 1, 0, 5, { a: '#ffffff', b: color, s: 0.09, life: 1, up: 6, vr: 8, g: 7 }) }
  private wasMode = ''
  draw(dt: number, st: Stage) {
    this.now += dt; this.back.lerp(this.want, Math.min(1, dt * 5)); this.plate.material.color.set('#1a1b20'); this.dark.copy(this.back).multiplyScalar(0.03); this.fog.color.copy(this.dark); this.neon.material.color.copy(this.back).multiplyScalar(4).addScalar(0.15); this.sides[0].color.copy(this.back).lerp(WHITE, 0.15); this.sides[1].color.copy(this.back).lerp(COLD, 0.6)
    for (let i = 0; i < 13; i++) {
      const a = Math.PI * (1.02 + (i / 12) * 0.96), h = 1.5 + 0.9 * Math.sin(this.now * 0.9 + i * 0.8), k = 1.1 + 0.9 * Math.sin(this.now * 0.9 + i * 0.8 + 0.6)
      for (const [j, t] of this.tubes.entries()) { this.o.position.set(Math.cos(a) * 4.7, -0.27, Math.sin(a) * 4.7); this.o.scale.set(1, j ? -h * 0.8 : h, 1); this.o.updateMatrix(); t.setMatrixAt(i, this.o.matrix); t.setColorAt(i, this.tint.copy(i % 3 === 1 ? COLD : this.back).multiplyScalar((j ? 0.22 : 2.6) * k)) }
    }
    for (const t of this.tubes) { t.instanceMatrix.needsUpdate = true; t.instanceColor!.needsUpdate = true }
    const isCap = this.mode === 'capsule'
    if (this.mode !== this.wasMode) { this.wasMode = this.mode; this.p.clear() }
    if (this.top) this.top.group.visible = this.mode === 'top' || this.mode === 'run'
    if (this.trail) this.trail.group.visible = this.mode === 'run'
    if (this.cap) this.cap.visible = isCap
    this.pop = Math.max(0, this.pop - dt * 3.4)
    if (this.top && !isCap) {
      const run = this.mode === 'run', a = this.now * 2.1, R = run ? 1.3 : 0, x = Math.cos(a) * R, z = Math.sin(a) * R
      this.spin += dt * (run ? 11 : 0.35); this.turn += this.drag * 0.01; this.drag *= Math.exp(-dt * 5)
      this.weaponTurn += dt * (run ? 3 : 0.35)
      this.top.body.rotation.y = -(this.spin + this.turn); this.top.weapon.rotation.y = -(this.weaponTurn + this.turn) + 0.5
      this.top.group.position.set(x, 0, z)
      const s = run ? 0.62 : 1, k = s * (1 + 0.12 * Math.sin(this.pop * Math.PI) * this.pop); this.top.group.scale.setScalar(k)
      this.top.lean.rotation.set(run ? Math.sin(a) * 0.12 : 0, 0, run ? -Math.cos(a) * -0.12 : 0)
      if (run) this.trail?.update(this.p, x, 0, z, -Math.sin(a) * 3, Math.cos(a) * 3, this.now, dt)
      this.aura?.update(this.p, x, 0, z, this.now, dt, s)
    }
    if (this.cap && isCap) {
      this.capT += dt
      const [u, d] = this.cap.children, drop = Math.min(1, this.capT * 2.4), b = Math.abs(Math.cos(this.capT * 7)) * Math.exp(-this.capT * 3.5) * 1.5
      if (!this.opened) { this.cap.position.y = 1.05 + b; this.cap.rotation.set(0.25, this.capT * 0.9, Math.sin(this.capT * 24) * 0.06 * (this.capT % 1.6 < 0.35 ? 1 : 0)); u.position.y = 0; d.position.y = 0; this.cap.scale.setScalar(0.3 + 0.7 * drop); u.rotation.z = 0 }
      else { const o = 1 - (1 - Math.min(1, this.capT * 2.6)) ** 3; u.position.set(o * -1.7, o * 0.7, -o * 0.6); u.rotation.z = o * 1.9; d.position.set(o * 0.4, -o * 0.1, 0); this.cap.rotation.y *= 0.9; this.cap.rotation.z = 0 }
    }
    this.p.update(dt)
    // Fit the stand into the free part of the screen.
    const c = this.camera, R = this.rect, W = st.w, H = st.h, rw = R.w * W, rh = R.h * H
    this.tilt += (this.wantTilt - this.tilt) * Math.min(1, dt * 5)
    c.aspect = W / H
    const need = Math.max(2.6 / (rw / H), 1.75 / (rh / H)), dist = need / Math.tan((c.fov * Math.PI) / 360)
    this.fog.near = dist * 0.95; this.fog.far = dist * 1.7
    c.position.set(0, 0.55 + Math.sin(this.tilt) * dist, Math.cos(this.tilt) * dist); c.lookAt(0, 0.55, 0)
    c.setViewOffset(W, H, W / 2 - (R.x + R.w / 2) * W, H / 2 - (R.y + R.h / 2) * H, W, H)
    c.updateProjectionMatrix()
    st.render(this.scene, c)
  }
  lookDown(on: boolean) { this.wantTilt = on ? 1.12 : 0.62 }
}

// ---- item pictures ----
let tr: THREE.WebGLRenderer | null = null, ts: THREE.Scene, tc: THREE.PerspectiveCamera
const thumbs = new Map<string, HTMLCanvasElement>(), queue: { key: string; done: (c: HTMLCanvasElement) => void }[] = []
const S = 200
const demo: Loadout = { w: 'sword', a: 'plate', t: 'ball', c: 'over', m: ['', ''], lv: [1, 1, 1, 1, 1, 1], look: { frame: 'trio', skin: 'chalk', emblem: 'star', trail: 'none', aura: 'none' } }
function picture(key: string): HTMLCanvasElement {
  const [out, g] = make(S), slot = key[0], id = key.slice(2)
  if (slot === 'e') { g.fillStyle = '#17181b'; g.beginPath(); g.arc(S / 2, S / 2, S * 0.42, 0, 7); g.fill(); drawEmblem(g, id, S / 2, S / 2, S * 0.29, '#ffffff'); return out }
  if (!tr) {
    tr = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); tr.setSize(S, S, false); tr.toneMapping = THREE.NeutralToneMapping; tr.setClearColor(0, 0)
    ts = new THREE.Scene(); ts.environment = studio(tr); ts.environmentIntensity = 0.62; const l = new THREE.DirectionalLight('#fff', 1.9); l.position.set(-3, 7, 4); ts.add(l); tc = new THREE.PerspectiveCamera(24, 1, 0.1, 60)
  }
  let o: THREE.Object3D, p: Particles | null = null, tilt = 0.85, t: TrailFx | null = null
  if (slot === 'w') { o = weaponModel(id); if (id === 'glove' || id === 'chakram' || id === 'flail') { const m = buildTop({ ...demo, w: id }); o = m.weapon; if (id === 'glove') m.extra!.position.x = 1.5 } tilt = 1.05 }
  else if (slot === 'f') { o = bodyModel({ ...demo, look: { ...demo.look, frame: id, skin: 'cherry' } }); tilt = 1.25 }
  else if (slot === 'k') { o = bodyModel({ ...demo, look: { ...demo.look, skin: id } }); tilt = 1.05 }
  else if (slot === 'u' || slot === 'l') {
    o = new THREE.Group(); p = new Particles(120); const b = bodyModel({ ...demo, look: { ...demo.look, skin: 'tar' } }); o.add(b, p.group)
    if (slot === 'u') { const a = new AuraFx(id); o.add(a.group); for (let i = 0; i < 50; i++) { a.update(p, 0, 0, 0, i / 50, 1 / 50); p.update(1 / 50) } }
    else { t = new TrailFx(id); o.add(t.group); for (let i = 0; i <= 60; i++) { const a = -2.5 + (i / 60) * 2.6, x = Math.cos(a) * 3 - 2.4, z = Math.sin(a) * 3 + 0.9; t.update(p, x, 0, z, -Math.sin(a) * 8, Math.cos(a) * 8, i / 60, 1 / 60); p.update(1 / 60); b.position.set(x, 0, z); b.scale.setScalar(0.8) } }
    tilt = 1.0
  } else { o = partModel(slot, id); if (slot === 't') tilt = 0.06; else if (slot === 'm') tilt = 0.95 }
  const h = new THREE.Group(); h.add(o); if (slot === 't') h.rotation.x = 0; h.rotation.y = slot === 'w' ? 0.5 : slot === 'm' || slot === 'c' ? 0.5 : 0
  ts.add(h); h.updateMatrixWorld(true)
  const bb = new THREE.Box3().setFromObject(slot === 'l' ? o.children[0] : o), s = bb.getBoundingSphere(new THREE.Sphere())
  if (slot === 'l') { s.center.set(-0.4, 0.2, -0.6); s.radius = 2.2 } else if (slot === 'u') { s.center.set(0, 0.7, 0); s.radius = 1.75 }
  const d = (s.radius * (slot === 'w' ? 0.84 : 0.9)) / Math.sin((12 * Math.PI) / 180)
  tc.position.set(s.center.x, s.center.y + Math.sin(tilt) * d, s.center.z + Math.cos(tilt) * d); tc.lookAt(s.center)
  tr.render(ts, tc); ts.remove(h); t?.dispose()
  g.drawImage(tr.domElement, 0, 0, S, S)
  return out
}
/** Paints an item's picture into a canvas, now if it's ready, otherwise soon. */
export function thumb(key: string, done: (c: HTMLCanvasElement) => void) {
  const c = thumbs.get(key)
  if (c) return done(c)
  queue.push({ key, done })
}
/** Called every frame: draws a few waiting pictures without holding up the screen. */
export function paintThumbs(ms = 7) {
  const t0 = performance.now()
  while (queue.length && performance.now() - t0 < ms) { const q = queue.shift()!; let c = thumbs.get(q.key); if (!c) { item(q.key); c = picture(q.key); thumbs.set(q.key, c) } q.done(c) }
}
/** A full picture of a build, for opponents in lists. */
export function topPicture(l: Loadout, done: (c: HTMLCanvasElement) => void) {
  const key = 'x.' + JSON.stringify([l.w, l.a, l.look]), c = thumbs.get(key)
  if (c) return done(c)
  setTimeout(() => {
    picture('t.ball')
    const m = buildTop(l), [out, g] = make(S), h = new THREE.Group(); m.weapon.rotation.y = -0.6; h.add(m.group); ts.add(h); h.updateMatrixWorld(true)
    const s = new THREE.Box3().setFromObject(h).getBoundingSphere(new THREE.Sphere()), d = (Math.min(s.radius, 2.4) * 0.92) / Math.sin((12 * Math.PI) / 180)
    tc.position.set(s.center.x, s.center.y + Math.sin(0.95) * d, s.center.z + Math.cos(0.95) * d); tc.lookAt(s.center)
    tr!.render(ts, tc); ts.remove(h); g.drawImage(tr!.domElement, 0, 0, S, S); thumbs.set(key, out); done(out)
  }, 0)
}
