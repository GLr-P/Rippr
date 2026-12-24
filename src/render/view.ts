// Draws a fight: takes frames and events, knows nothing about rules.
import * as THREE from 'three'
import type { Loadout } from '../../shared/stats.ts'
import { ARENAS } from '../../shared/arenas.ts'
import type { Ev } from '../../shared/sim.ts'
import { FL, type Frame, type EntF } from '../../shared/frame.ts'
import { SKINS } from '../../shared/looks.ts'
import { WEAPONS } from '../../shared/weapons.ts'
import { buildTop, entModel, hasEnt, coreColor, RING_Y, type TopModel } from './top3d.ts'
import { buildArena, type Arena3D } from './arena3d.ts'
import { MOODS, Air, hdr, type Mood } from './mood.ts'
import { Particles, TrailFx, AuraFx, Flashes, height } from './fx.ts'
import { Scars, Sweep, Flares } from './marks.ts'

const TAU = Math.PI * 2
export const slopeAt = (x: number, z: number, out = new THREE.Vector3()) => out.set(-0.052 * x, 1, -0.052 * z).normalize()

const special = {
  ghost: new THREE.MeshPhysicalMaterial({ color: '#dfe6ff', transparent: true, opacity: 0.32, roughness: 0.2, emissive: '#7a8aff', emissiveIntensity: 0.6, depthWrite: false }),
  guard: new THREE.MeshPhysicalMaterial({ color: '#dfe5ee', metalness: 1, roughness: 0.16, clearcoat: 1 }),
  ice: new THREE.MeshPhysicalMaterial({ color: '#bdeaff', roughness: 0.08, clearcoat: 1, emissive: '#2a9ad8', emissiveIntensity: 0.35 }),
}

class TopView {
  m: TopModel; trail: TrailFx; aura: AuraFx; angle = 0; fall = 0; wob = 0; l: Loadout; color: string
  root = new THREE.Group()
  private plain = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>()
  private dressed: THREE.Material | null = null
  frozen = 0; sweep: Sweep | null = null; lastA = 0; gap = 0
  tools: Record<string, THREE.Object3D> = {}
  constructor(l: Loadout) {
    this.l = l; this.color = SKINS[l.look.skin].a
    this.m = buildTop(l); this.trail = new TrailFx(l.look.trail); this.aura = new AuraFx(l.look.aura)
    this.root.add(this.m.group, this.trail.group); this.m.group.add(this.aura.group)
    const tips = WEAPONS[l.w].blades.map((q) => ({ r: Math.hypot(q[2], q[3]), a: Math.atan2(q[3], q[2]) })).filter((q) => q.r > 1.3).slice(0, 6)
    if (tips.length) { this.sweep = new Sweep(tips, hdr(coreColor(l.c), 2.6)); this.sweep.group.position.y = RING_Y; this.m.group.add(this.sweep.group) }
    const T = this.tools, flat = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide })
    if (l.w === 'laser') { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8).rotateZ(Math.PI / 2).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' })), new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1, 10).rotateZ(Math.PI / 2).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: hdr('#ff1f3a', 5), transparent: true, opacity: 0.6, depthWrite: false }))); g.position.set(1.6, 0.05, 0); this.m.weapon.add(g); T.beam = g }
    if (l.w === 'glove') { const g = new THREE.Group(), mt = new THREE.MeshStandardMaterial({ color: '#cfd5dd', metalness: 1, roughness: 0.3 }), tg = new THREE.TorusGeometry(0.15, 0.028, 6, 16).rotateY(Math.PI / 2); for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(tg, mt); r.position.x = i / 9; g.add(r) } g.position.x = 1.15; this.m.weapon.add(g); T.spring = g }
    if (l.w === 'flail') { const g = new THREE.Group(), mt = new THREE.MeshStandardMaterial({ color: '#cfd5dd', metalness: 1, roughness: 0.35 }), tg = new THREE.TorusGeometry(0.09, 0.028, 6, 12).scale(1.3, 1, 1); for (let i = 0; i < 8; i++) g.add(new THREE.Mesh(tg, mt)); this.root.add(g); T.chain = g }
    if (l.w === 'harpoon') { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshStandardMaterial({ color: '#c9a368', roughness: 0.8 })); this.root.add(r); T.rope = r }
    if (l.w === 'clock' || l.w === 'siphon') { const R = l.w === 'clock' ? 4.2 : 3.6, r = new THREE.Mesh(new THREE.RingGeometry(R - 0.09, R, 80).rotateX(-Math.PI / 2), flat(l.w === 'clock' ? '#ffe08a' : '#2affd0', 0.75)); r.position.y = 0.16; this.m.group.add(r); T.field = r }
  }
  dress(m: THREE.Material | null) {
    if (m === this.dressed) return
    this.dressed = m
    if (!this.plain.size) this.m.lean.traverse((o) => { if (o instanceof THREE.Mesh) this.plain.set(o, o.material) })
    for (const [o, was] of this.plain) o.material = m ?? was
  }
}

interface Num { x: number; y: number; z: number; s: string; c: string; t: number; big: number }

const UP = new THREE.Vector3(0, 1, 0)
export class FightView {
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(34, 1, 1, 200)
  tops: [TopView, TopView]
  private world: Arena3D; private p = new Particles(); private f = new Flashes(); private scars = new Scars(); private flares = new Flares()
  /** How hard the picture is being hit right now, for the last step of drawing. */
  kick = 0; lite = false; private intro = 0
  private ents = new Map<number, THREE.Object3D>()
  private look = new THREE.Vector3(0, 0, 0); private zoom = 1; private shake = 0
  private nums: Num[] = []; private owed = [0, 0]; private owedT = 0
  private seen = new Set<number>()
  private now = 0
  private g: CanvasRenderingContext2D
  /** Direction arrow while launching. */
  aim: { ang: number } | null = null
  private arrow: THREE.Mesh
  /** Rings on the floor in the colors of the two spin bars, so you never lose track of your own top. */
  private marks: THREE.Mesh[]
  me = 0
  private orbit = 0; private deep: boolean
  private zoneGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2)
  private blob: THREE.BufferGeometry
  focus: THREE.Vector3 | null = null
  private key: THREE.SpotLight; mood: Mood; private air: Air; private glows: THREE.PointLight[]; private flash: THREE.PointLight
  constructor(arena: string, loads: [Loadout, Loadout], env: THREE.Texture, overlay: HTMLCanvasElement) {
    const A = ARENAS[arena]
    this.g = overlay.getContext('2d')!
    const M = (this.mood = MOODS[arena]); this.deep = arena === 'roof'
    this.scene.background = new THREE.Color(M.dark)
    this.scene.fog = new THREE.Fog(this.scene.background, 34, 62)
    this.scene.environment = env; this.scene.environmentIntensity = 0.13
    this.world = buildArena(arena, A); this.scene.add(this.world.group)
    // One big lamp over the bowl, two colored lights low behind it.
    const key = (this.key = new THREE.SpotLight(M.lamp, 2.5, 0, 0.4, 0.9, 0)); key.position.set(-6, 24, 5); key.castShadow = true
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { near: 10, far: 40 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03
    const l = new THREE.DirectionalLight(M.left, 1.1), r = new THREE.DirectionalLight(M.right, 0.9); l.position.set(-14, 6, -9); r.position.set(14, 5, -7)
    this.glows = [0, 1].map((i) => new THREE.PointLight(coreColor(loads[i].c), 16, 6, 1.6)); this.flash = new THREE.PointLight('#ffffff', 0, 14, 1.4)
    this.air = new Air(M); this.scene.add(key, l, r, new THREE.HemisphereLight(M.left, M.dark, 0.12), this.air.mesh); this.world.bowl.add(...this.glows, this.flash)
    this.tops = [new TopView(loads[0]), new TopView(loads[1])]
    for (const t of this.tops) this.world.bowl.add(t.root)
    this.world.bowl.add(this.p.group, this.f.group, this.scars.mesh, this.flares.group)
    const s = new THREE.Shape(); [[1.5, -0.16], [3.6, -0.16], [3.6, -0.5], [4.7, 0], [3.6, 0.5], [3.6, 0.16], [1.5, 0.16]].forEach(([x, y]) => s.lineTo(x, y))
    this.arrow = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }))
    this.marks = ['#2fd15a', '#ff4a3a'].map((c) => { const m = new THREE.Mesh(new THREE.RingGeometry(1.32, 1.46, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hdr(c, 1.5), transparent: true, opacity: 0.85, depthWrite: false })); this.world.bowl.add(m); return m })
    this.arrow.visible = false; this.world.bowl.add(this.arrow)
    // A splat: a circle with a wavy edge.
    const b = new THREE.Shape(Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * TAU, r = 1 + 0.1 * Math.sin(a * 5) + 0.06 * Math.sin(a * 9 + 1); return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r) }))
    this.blob = new THREE.ExtrudeGeometry(b, { depth: 0.02, bevelSize: 0.06, bevelThickness: 0.05, bevelSegments: 2 }).rotateX(-Math.PI / 2)
  }

  /** Everything that can turn up later in a fight, for preparing it at the start. */
  spares() {
    const g = new THREE.Group(), geo = this.zoneGeo
    for (const m of [...Object.values(special), ...Object.values(this.zoneMats), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })]) g.add(new THREE.Mesh(geo, m))
    for (const k of ['arrow', 'bomb', 'mine', 'bat', 'mini', 'flail', 'ball']) g.add(entModel(k))
    this.f.ring(0, 0, 1, '#ffffff', 0.01); this.f.bolt(new THREE.Vector3(), new THREE.Vector3(1, 0, 0), '#ffffff', 0.01, 0.01)
    return g
  }
  private light(x: number, z: number, c: string, k: number) { if (k < this.flash.intensity) return; this.flash.color.set(c); this.flash.intensity = k; this.flash.position.set(x, height(Math.hypot(x, z)) + 1.8, z) }
  private at(x: number, z: number, up = 0) { return new THREE.Vector3(x, height(Math.hypot(x, z)) + up, z) }

  draw(fr: Frame, ev: Ev[], dt: number, w: number, h: number) {
    this.now += dt
    const F = fr
    for (const e of ev) this.event(e, F)
    F.tops.forEach((t, i) => this.top(i, F, dt))
    F.tops.forEach((t, i) => { const m = this.marks[i === this.me ? 0 : 1], n = slopeAt(t.x, t.y); m.visible = !(t.fl & FL.out) && t.hp > 0; m.position.set(t.x, height(Math.hypot(t.x, t.y)) + 0.07, t.y); m.scale.setScalar(t.size); m.quaternion.setFromUnitVectors(UP, new THREE.Vector3(n.x, 1, n.z).normalize()) })
    this.things(F, dt)
    F.tops.forEach((t, i) => { const g = this.glows[i]; g.position.set(t.x, height(Math.hypot(t.x, t.y)) + 0.45 + t.z, t.y); g.intensity = t.fl & FL.out || t.hp <= 0 ? 0 : 2.5 + 5 * t.meter })
    this.flash.intensity *= Math.exp(-dt * 9); if (this.flash.intensity < 0.3) this.flash.intensity = 0
    this.air.update(this.now, h)
    this.p.update(dt); this.f.update(dt); this.world.tilt(F.t); this.world.tick(this.now, this.lite); this.scars.update(this.now); this.flares.update(dt, this.camera); this.kick *= Math.exp(-dt * 7)
    this.owedT -= dt
    if (this.owedT <= 0) { this.owedT = 0.2; this.owed.forEach((n, i) => { if (n >= 0.5) this.number(F.tops[i], String(Math.max(1, Math.round(n))), i === this.me ? '#ff5a4a' : '#ffffff', Math.min(1.7, 0.8 + n * 0.055)); this.owed[i] = n >= 0.5 ? 0 : n }) }
    this.arrow.visible = !!this.aim
    if (this.aim) { const t = F.tops[this.me], q = this.at(t.x, t.y, 0.9); this.arrow.position.copy(q); this.arrow.rotation.y = -this.aim.ang; this.arrow.scale.setScalar(1 + Math.sin(this.now * 7) * 0.05) }
    this.cam(F, dt, w, h)
    this.paint(dt, w, h)
  }

  private top(i: number, F: Frame, dt: number) {
    const t = F.tops[i], v = this.tops[i], foe = F.tops[1 - i], left = t.hp / t.max, out = !!(t.fl & FL.out), dead = t.hp <= 0
    const r = Math.hypot(t.x, t.y), y = (out ? height(7.68) : height(r)) + t.z
    v.m.group.position.set(t.x, Math.max(out ? -0.4 : -9, y), t.y)
    v.m.group.scale.setScalar(t.size)
    const stun = !!(t.fl & FL.stun), rate = (3 + 15 * left) * (dead ? Math.max(0, 1 - v.fall * 1.6) : 1) * (stun ? 0.12 : 1) * (t.fl & FL.haste ? 1.5 : 1)
    v.angle += rate * dt * (i ? 1 : -1)
    v.m.body.rotation.y = v.angle
    v.m.weapon.rotation.y = -t.a
    if (v.sweep) { let d = (t.a - v.lastA) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; v.sweep.group.rotation.y = -t.a; const b = Math.max(1, t.reach); v.sweep.group.scale.set(b, 1, b); v.sweep.update(dt > 0 ? d / dt : 0, !dead && !out && !(t.fl & FL.ghost), dt) } v.lastA = t.a
    // Lean with the slope and the speed, wobble when tired, fall over when done.
    v.wob += dt * (5 + 4 * left)
    const n = slopeAt(t.x, t.y), amp = Math.max(0, 0.42 - left) * 0.75 * (dead ? 0 : 1)
    if (dead || out) v.fall = Math.min(1, v.fall + dt * (out ? 1.4 : 1.7))
    const lx = n.x + t.vx * 0.012 + Math.cos(v.wob) * amp, lz = n.z + t.vy * 0.012 + Math.sin(v.wob) * amp
    const lean = new THREE.Vector3(lx, 1, lz).normalize()
    if (v.fall > 0) { const e = v.fall * v.fall, a = out ? v.fall * 9 : 1.32 * e, dir = Math.atan2(t.vy || 0.3, t.vx || 0.8); lean.set(Math.cos(dir) * Math.sin(a), Math.cos(a), Math.sin(dir) * Math.sin(a)); if (!out) v.m.group.position.y += Math.sin(a) * 0.75 }
    v.m.lean.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), lean)
    v.aura.group.visible = !dead && !out
    v.dress(t.fl & FL.ghost ? special.ghost : t.fl & FL.guard ? special.guard : v.frozen > 0 && stun ? special.ice : null)
    v.frozen = stun ? v.frozen : 0
    const gy = height(r), P = this.p, chance = (k: number) => Math.random() < k * dt
    if (!dead && !out) {
      // The tip scrapes the bowl when a top is going fast or is nearly out of spin.
      const sp = Math.hypot(t.vx, t.vy); v.gap += sp * dt; if (t.z < 0.1 && (sp > 11 || left < 0.25) && v.gap > 0.5) { v.gap = 0; this.scars.scratch(t.x, t.y, Math.atan2(t.vy, t.vx), 0.34, this.now, sp > 11 ? 0.9 : 0.5) }
      v.trail.update(P, t.x, gy, t.y, t.vx, t.vy, this.now, dt)
      if (!(t.fl & FL.ghost)) v.aura.update(P, t.x, gy, t.y, this.now, dt, t.size)
      if (t.fl & FL.poison && chance(16)) P.add('puff', t.x + rnd(), y + 0.9, t.y + rnd(), { a: '#8aff2a', b: '#2a7a0a', s: 0.15, life: 0.6, vy: 2 })
      if (t.fl & FL.burn && chance(34)) P.add('puff', t.x + rnd(), y + 0.8, t.y + rnd(), { a: '#ffd23a', b: '#ff2a0a', s: 0.24, life: 0.45, vy: 3.4 })
      if (t.fl & FL.bleed && chance(14)) P.add('puff', t.x + rnd(), y + 0.7, t.y + rnd(), { a: '#e5202b', b: '#7a0a12', s: 0.1, life: 0.6, g: 12, vy: 2 })
      if (t.fl & FL.chill && !stun && chance(14)) P.add('star', t.x + rnd(), y + 1.4, t.y + rnd(), { a: '#ffffff', b: '#8fe6ff', s: 0.11, life: 0.6, vy: -0.6, vr: 3 })
      if (stun) for (let k = 0; k < 3; k++) if (chance(20)) { const a = this.now * 6 + (k / 3) * TAU; P.add('star', t.x + Math.cos(a) * 0.8, y + 1.9, t.y + Math.sin(a) * 0.8, { a: '#ffe93b', s: 0.17, life: 0.22, vr: 6 }) }
      if (t.fl & FL.haste && chance(40)) P.add('spark', t.x - t.vx * 0.08 + rnd(), y + 0.6, t.y - t.vy * 0.08 + rnd(), { a: coreColor(v.l.c), s: 0.3, life: 0.25, vx: t.vx * 0.3, vz: t.vy * 0.3 })
      if (t.fl & FL.dash && chance(70)) P.add('puff', t.x - t.vx * 0.06 + rnd() * 0.6, gy + 0.2, t.y - t.vy * 0.06 + rnd() * 0.6, { a: '#ffffff', b: v.color, s: 0.22, life: 0.3, vy: 0.8 })
      if (left < 0.3 && chance(9)) P.add('puff', t.x, y + 1.1, t.y, { a: '#5a5d64', b: '#1b1c20', s: 0.17, life: 0.9, vy: 2.2, grow: 0.8 })
    }
    this.tool(i, F, dt, foe, y, dead || out)
  }

  /** Beams, flames, chains and wind that belong to the weapon. */
  private tool(i: number, F: Frame, dt: number, foe: Frame['tops'][0], y: number, off: boolean) {
    const t = F.tops[i], v = this.tops[i], T = v.tools, P = this.p, w = v.l.w, c = Math.cos(t.a), s = Math.sin(t.a), Y = y + RING_Y * t.size, chance = (k: number) => !off && Math.random() < k * dt, on = t.n > 0 && !off && !(t.fl & FL.stun)
    // Reach stretches the weapon outwards.
    const b = WEAPONS[w].blades; if (b.length && t.reach > 1.01) { const tip = Math.max(...b.map((q) => Math.hypot(q[2], q[3]))); const k = (1 + (tip - 1) * t.reach) / tip; v.m.weapon.scale.set(k, 1, k) }
    if (T.beam) { const len = Math.min(16, 9.6 + 4); T.beam.visible = on; T.beam.scale.set(len, 0.85 + Math.random() * 0.3, 0.85 + Math.random() * 0.3); const d = Math.hypot(foe.x - t.x, foe.y - t.y); if (on) { const ex = t.x + c * d, ez = t.y + s * d; if (Math.hypot(ex - foe.x, ez - foe.y) < 1.1) { T.beam.scale.x = Math.max(0.1, d - 2.5); if (chance(50)) P.burst('spark', 2, foe.x - c, height(Math.hypot(foe.x, foe.y)) + 1, foe.y - s, 7, { a: '#ffd0d0', b: '#ff1f3a', life: 0.2, s: 0.2 }) } } }
    if (T.spring && v.m.extra) { const x = on ? 1.5 : 0.3; T.spring.scale.x += (x - T.spring.scale.x) * Math.min(1, dt * (on ? 40 : 9)); v.m.extra.position.x = 1.15 + T.spring.scale.x }
    if (w === 'chakram' && v.m.extra) { v.m.extra.visible = !F.ents.some((e) => e.k === 'chakram' && e.o === i); v.m.extra.rotation.y += dt * 12 }
    if (w === 'flail') {
      const e = F.ents.find((q) => q.k === 'flail' && q.o === i); if (v.m.extra) v.m.extra.visible = !e; T.chain.visible = !!e
      if (e) { const x0 = t.x + Math.cos(t.a) * 1.05 * t.size, z0 = t.y + Math.sin(t.a) * 1.05 * t.size, y1 = height(Math.hypot(e.x, e.y)) + 0.85; T.chain.children.forEach((o, k) => { const u = (k + 0.5) / 8; o.position.set(x0 + (e.x - x0) * u, Y + (y1 - Y) * u, z0 + (e.y - z0) * u); o.rotation.set(k % 2 ? 0 : Math.PI / 2, -Math.atan2(e.y - z0, e.x - x0), 0, 'YXZ') }) }
    }
    if (T.rope) { const e = F.ents.find((q) => q.k === 'harpoon' && q.o === i), to = e ? this.at(e.x, e.y, 0.9) : on ? this.at(foe.x, foe.y, 0.7) : null; T.rope.visible = !!to; if (to) { T.rope.position.set(t.x + c * 1.4, Y, t.y + s * 1.4); T.rope.scale.z = T.rope.position.distanceTo(to); T.rope.lookAt(this.world.bowl.localToWorld(to)) } }
    if (T.field) { T.field.visible = !off; if (w === 'siphon' && on && chance(45)) { const u = 0.35; P.add('puff', foe.x + rnd(), y + 0.9, foe.y + rnd(), { a: '#2affd0', b: '#0a6a5a', s: 0.16, life: u, vx: (t.x - foe.x) / u, vz: (t.y - foe.y) / u }) } }
    if (w === 'torch' && on) for (let k = 0; k < 2; k++) if (chance(60)) { const a = t.a + (Math.random() - 0.5) * 0.5; P.add('puff', t.x + c * 1.6, Y, t.y + s * 1.6, { a: '#ffe27a', b: '#ff2a0a', s: 0.34, life: 0.36, vx: Math.cos(a) * 11 + t.vx, vz: Math.sin(a) * 11 + t.vy, vy: 0.4, grow: 0.5, drag: 1 }) }
    if (w === 'fan' && chance(26)) { const o = (Math.random() - 0.5) * 1.1; P.add('spark', t.x + c * 1.6 - s * o, Y + rnd() * 0.4, t.y + s * 1.6 + c * o, { a: '#ffffff', b: '#bfefff', s: 0.24, life: 0.36, vx: c * 14, vz: s * 14, grow: 0.2 }) }
    if (w === 'magnet' && chance(16)) { const a = t.a + (Math.random() - 0.5) * 0.8, d = 2.6 + Math.random() * 1.6; P.add('spark', t.x + Math.cos(a) * d, Y, t.y + Math.sin(a) * d, { a: '#ff5a5a', b: '#ffffff', s: 0.22, life: 0.24, vx: -Math.cos(a) * 7, vz: -Math.sin(a) * 7 }) }
    if (w === 'jet' && on) for (let k = 0; k < 2; k++) P.add('puff', t.x - c * 1.1 - s * (k ? 0.42 : -0.42), Y + 0.15, t.y - s * 1.1 + c * (k ? 0.42 : -0.42), { a: '#fff0a0', b: '#ff4a0a', s: 0.3, life: 0.28, vx: -c * 7, vz: -s * 7 })
    if (w === 'leech' && on && chance(40)) P.add('puff', foe.x + rnd() * 0.5, y + 0.9, foe.y + rnd() * 0.5, { a: '#ff1f4a', b: '#7a0a22', s: 0.17, life: 0.3, vx: (t.x - foe.x) * 3, vz: (t.y - foe.y) * 3, vy: 1 })
    if (w === 'ghost' && chance(8)) P.add('puff', t.x + c * 2, Y, t.y + s * 2, { a: '#cfd8ff', b: '#6a7aff', s: 0.13, life: 0.5, vy: 0.8 })
  }

  private things(F: Frame, dt: number) {
    this.seen.clear()
    for (const e of F.ents) {
      this.seen.add(e.id)
      let o = this.ents.get(e.id)
      if (!o) { o = this.make(e); this.ents.set(e.id, o); this.world.bowl.add(o) }
      const r = Math.hypot(e.x, e.y), y = height(r) + e.z
      if (e.k === 'poison' || e.k === 'glue' || e.k === 'fire' || e.k === 'hole' || e.k === 'mark') {
        const grow = Math.min(1, e.t * 6) * Math.min(1, e.left * 2.5), s = e.r * Math.max(0.01, grow)
        o.position.set(e.x, y + 0.03 + (e.id % 7) * 0.004, e.y)
        o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), slopeAt(e.x, e.y))
        o.scale.set(s, e.k === 'hole' ? s : 1, s)
        const c = (k: number) => Math.random() < k * dt
        if (e.k === 'hole') { o.children[1].rotation.y = this.now * 9; o.children[2].rotation.y = -this.now * 6; if (c(40)) { const a = Math.random() * TAU; this.p.add('spark', e.x + Math.cos(a) * 3, y + 0.5, e.y + Math.sin(a) * 3, { a: '#c98aff', b: '#4a1aa0', s: 0.24, life: 0.34, vx: -Math.cos(a + 0.5) * 8, vz: -Math.sin(a + 0.5) * 8 }) } }
        if (e.k === 'fire' && c(13)) this.p.add('puff', e.x + rnd() * e.r, y + 0.1, e.y + rnd() * e.r, { a: '#ffd23a', b: '#ff2a0a', s: 0.26, life: 0.5, vy: 2.6 })
        if (e.k === 'poison' && c(1.6)) this.p.add('puff', e.x + rnd() * e.r, y + 0.1, e.y + rnd() * e.r, { a: '#b4ff4a', b: '#3fa80a', s: 0.12, life: 0.6, vy: 1.4 })
        if (e.k === 'mark') { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial; m.opacity = 0.35 + 0.4 * Math.abs(Math.sin(this.now * 14)); if (c(24)) this.p.add('spark', e.x, y + 7, e.y, { a: '#ffd23a', b: '#ff3a1a', s: 0.4, life: 0.25, vy: -26 }) }
      } else {
        const up = { mine: 0, mini: 0, bomb: 0.35, ball: 0.55, flail: 0.85, bat: 1.3 + Math.sin(this.now * 7 + e.id) * 0.2 }[e.k] ?? 0.95
        o.position.set(e.x, y + up, e.y)
        if (e.k === 'mini') { o.rotation.y = this.now * 16; o.scale.setScalar(e.r / 0.42) }
        else if (e.k === 'chakram') o.rotation.y = this.now * 20
        else if (e.k === 'ball' || e.k === 'bomb') o.rotation.set(this.now * 6, 0, this.now * 4)
        else if (e.k !== 'mine') o.rotation.y = -e.a
        if (e.k === 'bat') o.children.forEach((q) => { q.scale.z = 0.75 + 0.35 * Math.sin(this.now * 22 + e.id) })
        if (e.k === 'arrow' || e.k === 'harpoon' || e.k === 'ball') { if (Math.random() < 30 * dt) this.p.add('puff', e.x, y + up, e.y, { a: '#ffffff', b: '#b9bfc8', s: 0.09, life: 0.25 }) }
        if (e.k === 'bomb' && Math.random() < 40 * dt) this.p.add('spark', e.x, y + up + 0.45, e.y, { a: '#ffd23a', b: '#ff5a0a', s: 0.16, life: 0.2, vx: rnd() * 4, vz: rnd() * 4, vy: 3 })
      }
    }
    for (const [id, o] of this.ents) if (!this.seen.has(id)) { this.world.bowl.remove(o); this.ents.delete(id) }
  }
  private zoneMats: Record<string, THREE.Material> = {
    poison: new THREE.MeshPhysicalMaterial({ color: '#58d010', roughness: 0.12, clearcoat: 1, emissive: '#3aa000', emissiveIntensity: 0.75 }), glue: new THREE.MeshPhysicalMaterial({ color: '#fff0b0', roughness: 0.15, clearcoat: 1 }),
    fire: new THREE.MeshStandardMaterial({ color: '#2a1610', roughness: 1, emissive: '#ff3a0a', emissiveIntensity: 1.6 }), hole: new THREE.MeshBasicMaterial({ color: '#07030d' }), swirl: new THREE.MeshBasicMaterial({ color: hdr('#a34aff', 3), side: THREE.DoubleSide }), swirl2: new THREE.MeshBasicMaterial({ color: '#4a1aa0', side: THREE.DoubleSide }),
  }
  private make(e: EntF): THREE.Object3D {
    if (hasEnt(e.k)) return entModel(e.k)
    if (e.k === 'mark') return new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hdr('#ff3a1a', 3), transparent: true, depthWrite: false }))
    if (e.k === 'hole') { const g = new THREE.Group(); g.add(new THREE.Mesh(this.zoneGeo, this.zoneMats.hole)); const arc = (r: number, m: THREE.Material) => { const q = new THREE.Group(); for (let i = 0; i < 3; i++) { const a = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.22, 24, 1, (i / 3) * TAU, 1.4).rotateX(-Math.PI / 2), m); a.position.y = 0.05; q.add(a) } return q }; g.add(arc(1.05, this.zoneMats.swirl), arc(1.42, this.zoneMats.swirl2)); return g }
    const m = new THREE.Mesh(this.blob, this.zoneMats[e.k] ?? this.zoneMats.poison); m.receiveShadow = true; m.rotation.y = e.a
    const g = new THREE.Group(); g.add(m); return g
  }

  private number(at: { x: number; y: number }, s: string, c: string, big: number) { const q = this.at(at.x, at.y, 1.8); this.nums.push({ x: q.x + rnd() * 0.5, y: q.y, z: q.z, s, c, t: 0, big }) }

  private event(e: Ev, F: Frame) {
    const P = this.p, [k, a, b, c, d] = e as [string, number, number, number, number, number]
    const Y = (x: number, z: number) => height(Math.hypot(x, z)) + 0.95
    const foeCol = (i: number) => this.tops[i]?.color ?? '#ffffff'
    switch (k) {
      case 'hit': this.owed[a] += d; if (d > 5) { this.flares.add(b, Y(b, c), c, Math.min(5.5, 1.6 + d * 0.16), hdr('#ffb050', 1.6)); this.kick = Math.max(this.kick, Math.min(1, d * 0.035)) } if (d > 7) this.light(b, c, '#ffb060', Math.min(40, d * 2)); if (d > 9) this.shake = Math.max(this.shake, Math.min(0.55, d * 0.022)); break
      case 'cut': if (c > 0.8) { if (c > 2) this.scars.scratch(a + rnd() * 0.5, b + rnd() * 0.5, Math.random() * TAU, 0.3 + Math.min(0.8, c * 0.07), this.now); P.burst('spark', Math.min(12, 3 + c), a, Y(a, b), b, 9, { a: '#fff6c8', b: '#ff8a1a', s: 0.24, life: 0.28 }); P.burst('square', Math.min(5, c / 2), a, Y(a, b), b, 5, { a: '#cfd5dd', s: 0.11, life: 0.6, vr: 9 }) } break
      case 'clink': P.burst('spark', 9, a, Y(a, b), b, 8, { a: '#ffffff', b: '#ffd23a', s: 0.24, life: 0.24 }); break
      case 'body': if (c > 3) { this.flares.add(a, Y(a, b) - 0.3, b, Math.min(3.4, 1 + c * 0.12), hdr('#ffd890', 1.2)); for (let i = 0; i < 2; i++) this.scars.scratch(a + rnd() * 0.6, b + rnd() * 0.6, Math.random() * TAU, 0.3 + Math.random() * 0.4, this.now) } P.burst('spark', Math.min(16, 4 + c), a, Y(a, b) - 0.35, b, 5 + c * 0.5, { a: '#fff0b0', b: '#ff7a1a', s: 0.22, life: 0.3 }); this.shake = Math.max(this.shake, Math.min(0.4, c * 0.02)); break
      case 'boom': this.light(a, b, '#ff9a3a', 55); this.scars.burn(a, b, c * 0.75 + 0.5, this.now); this.flares.add(a, Y(a, b), b, 6, hdr('#ff9a3a', 1.6)); this.kick = Math.max(this.kick, 0.6); this.f.ring(a, b, c + 0.8, '#fff0b0'); P.burst('puff', 16, a, Y(a, b) - 0.5, b, c * 5, { a: '#ffe27a', b: '#e0300a', s: 0.5, life: 0.42, drag: 3, up: 6, g: 2 }); P.burst('puff', 7, a, Y(a, b) - 0.4, b, c * 3, { a: '#5a5d64', b: '#2a2b30', s: 0.42, life: 0.8, drag: 3, up: 5, g: -1 }); this.shake = Math.max(this.shake, 0.32); break
      case 'zap': { this.light(c, d, '#6ab8ff', 34); const p = this.at(a, b, 1.3), q = this.at(c, d, 0.9); this.scars.burn(c, d, 0.5, this.now, 0.6); this.f.bolt(p, q, '#bfe8ff'); this.f.bolt(p, q, '#5ab0ff', 0.05); P.burst('spark', 6, c, q.y, d, 6, { a: '#ffffff', b: '#5ab0ff', s: 0.2, life: 0.2 }); break }
      case 'dash': { P.burst('puff', 7, a === undefined ? 0 : b, Y(b, c) - 0.75, c, 4, { a: '#ffffff', b: foeCol(a), s: 0.26, life: 0.35, g: 0, up: 1.4, ang: Math.atan2(e[5] as number, e[4] as number) + Math.PI, spread: 1.1 }); break }
      case 'launch': { const t = F.tops[a]; this.f.ring(t.x, t.y, 2.4, '#ffffff'); P.burst('spark', 14, t.x, Y(t.x, t.y), t.y, 9, { a: '#ffffff', b: foeCol(a), life: 0.4 }); break }
      case 'special': this.kick = Math.max(this.kick, 0.7); this.light(b, c, coreColor(this.tops[a].l.c), 65); this.f.ring(b, c, 3.4, coreColor(this.tops[a].l.c), 0.5); this.f.ring(b, c, 2.2, '#ffffff', 0.35); P.burst('star', 12, b, Y(b, c), c, 7, { a: coreColor(this.tops[a].l.c), b: '#ffffff', s: 0.24, life: 0.6, vr: 6 }); this.shake = Math.max(this.shake, 0.25); break
      case 'slam': this.kick = Math.max(this.kick, 0.5); for (let i = 0; i < 7; i++) { const q = (i / 7) * TAU + Math.random() * 0.5; this.scars.scratch(a + Math.cos(q) * 1.3, b + Math.sin(q) * 1.3, q, 0.7, this.now, 0.8) } this.f.ring(a, b, c, '#ffffff'); P.burst('puff', 14, a, Y(a, b) - 0.8, b, c * 2.6, { a: '#d8dade', b: '#8a8d94', s: 0.32, life: 0.5, drag: 3, up: 1.5, g: 0 }); this.shake = Math.max(this.shake, 0.3); break
      case 'pulse': this.f.ring(a, b, c, '#8ad0ff'); this.f.ring(a, b, c * 0.7, '#ffffff', 0.3); break
      case 'punch': P.burst('star', 7, b, Y(b, c), c, 8, { a: '#ffd23a', b: '#ffffff', s: 0.3, life: 0.4, vr: 8 }); this.shake = Math.max(this.shake, 0.35); break
      case 'rim': P.burst('spark', 6, a, Y(a, b), b, 5, { a: '#ffffff', s: 0.18, life: 0.25 }); break
      case 'post': this.f.ring(a, b, 1.6, '#ffd21f', 0.25); P.burst('star', 5, a, Y(a, b), b, 6, { a: '#ffd21f', s: 0.2, life: 0.4 }); break
      case 'land': this.f.ring(b, c, 1.8, '#ffffff', 0.25); break
      case 'blink': P.burst('puff', 12, a, Y(a, b), b, 4, { a: '#ff4ad8', b: '#4a1aa0', s: 0.3, life: 0.4 }); P.burst('puff', 12, c, Y(c, d), d, 4, { a: '#ff4ad8', b: '#4a1aa0', s: 0.3, life: 0.4 }); break
      case 'heal': if (b > 1.5) { const t = F.tops[a]; this.number(t, '+' + Math.round(b), '#5dff7a', 0.9) } break
      case 'crit': this.number({ x: a, y: b }, 'x2', '#ffd21f', 1.2); break
      case 'dice': this.number({ x: b, y: c }, ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][a - 1] ?? '', a === 6 ? '#ffd21f' : '#ffffff', a === 6 ? 2 : 1.5); break
      case 'block': { P.burst('spark', 3, b, Y(b, c), c, 6, { a: '#ffffff', b: '#5ab0ff', s: 0.2, life: 0.2 }); break }
      case 'freeze': this.tops[a].frozen = 1; { const t = F.tops[a]; P.burst('square', 12, t.x, Y(t.x, t.y), t.y, 5, { a: '#ffffff', b: '#8fe6ff', s: 0.2, life: 0.5 }) } break
      case 'spare': case 'save': case 'rewind': { const t = F.tops[a]; this.f.ring(t.x, t.y, 3, '#5dff7a', 0.5); this.number(t, k === 'rewind' ? 'Rewind' : 'Saved', '#5dff7a', 1.2); break }
      case 'latch': case 'hook': { const t = F.tops[b]; P.burst('spark', 8, t.x, Y(t.x, t.y), t.y, 6, { a: '#ff5a5a', b: '#ffffff', s: 0.22, life: 0.3 }); break }
      case 'throw': this.f.ring(a, b, 2.4, '#ffd21f', 0.35); this.shake = 0.35; break
      case 'jet': this.shake = Math.max(this.shake, 0.12); break
      case 'rail': this.f.ring(b, c, 2, '#ffd21f', 0.3); P.burst('spark', 12, b, Y(b, c), c, 9, { a: '#ffd21f', b: '#ff5a0a', life: 0.35 }); break
      case 'out': this.kick = 1.6; this.flares.add(b, Y(b, c), c, 9, hdr('#ffffff', 1.4)); this.light(b, c, '#ffffff', 70); P.burst('puff', 22, b, Y(b, c) + 0.6, c, 8, { a: '#ffffff', b: foeCol(a), s: 0.42, life: 0.7, drag: 2, up: 9 }); P.burst('star', 14, b, Y(b, c) + 0.6, c, 10, { a: '#ffd21f', b: '#ffffff', s: 0.3, life: 0.9, up: 10, vr: 6 }); this.shake = 0.8; break
      case 'end': { this.kick = 1.6; const t = F.tops[1 - a]; if (!(t.fl & FL.out)) { P.burst('square', 22, t.x, Y(t.x, t.y), t.y, 8, { a: foeCol(1 - a), b: '#ffffff', s: 0.22, life: 1, up: 9, vr: 9 }); this.f.ring(t.x, t.y, 4, '#ffffff', 0.6); this.shake = 0.6 } break }
    }
  }

  private cam(F: Frame, dt: number, w: number, h: number) {
    const [a, b] = F.tops, cam = this.camera, asp = w / h
    cam.aspect = asp
    const inside = (t: Frame['tops'][0]) => (t.fl & FL.out ? 0.35 : 1)
    const mx = (a.x * inside(a) + b.x * inside(b)) / 2, mz = (a.y * inside(a) + b.y * inside(b)) / 2, gap = Math.hypot(a.x - b.x, a.y - b.y)
    const tall = asp < 1, el = tall ? 1.05 : 0.93, tan = Math.tan((cam.fov * Math.PI) / 360)
    const far = Math.max(9.5 / (tan * asp), (9.9 * Math.sin(el) + 0.7) / tan)
    const k = Math.min(1, dt * 2.2), want = this.focus ? 0.46 : 0.84 + Math.min(0.16, gap * 0.018)
    this.zoom += (want - this.zoom) * k
    const to = this.focus ?? new THREE.Vector3(mx * 0.24, 0.4, mz * 0.24 - (tall ? 0 : 0.35))
    this.look.lerp(to, this.focus ? Math.min(1, dt * 5) : k)
    this.shake = Math.max(0, this.shake - dt * 1.7)
    // A swing down from the side at the start, and a slow turn round the loser at the end.
    this.intro = Math.min(1, this.intro + dt / 1.5); this.orbit += ((this.focus ? 0.5 : 0) - this.orbit) * Math.min(1, dt * 1.6)
    const e = (1 - this.intro) ** 3, up = el - e * 0.62 - this.orbit * 0.5, yaw = e * 1.5 + this.orbit
    const sh = this.shake * this.shake * 1.6, D = far * this.zoom * (1 - e * 0.3)
    cam.position.set(this.look.x + Math.sin(yaw) * Math.cos(up) * D + rnd() * sh, this.look.y + Math.sin(up) * D + rnd() * sh, this.look.z + Math.cos(yaw) * Math.cos(up) * D)
    const fog = this.scene.fog as THREE.Fog; fog.near = D + 7; fog.far = D + (this.deep ? 62 : 34)
    cam.lookAt(this.look)
    cam.updateProjectionMatrix()
  }

  /** Point on the bowl under a screen position (0..1 coordinates). */
  pick(u: number, v: number): [number, number] | null {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(u * 2 - 1, 1 - v * 2), this.camera)
    const o = ray.ray.origin, d = ray.ray.direction
    let t = (0.8 - o.y) / d.y
    for (let i = 0; i < 4; i++) { const x = o.x + d.x * t, z = o.z + d.z * t; t = (height(Math.hypot(x, z)) - o.y) / d.y }
    return isFinite(t) && t > 0 ? [o.x + d.x * t, o.z + d.z * t] : null
  }

  private paint(dt: number, w: number, h: number) {
    const g = this.g, c = g.canvas, dpr = Math.min(2, devicePixelRatio || 1)
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr) }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h)
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
    const v = new THREE.Vector3(), unit = Math.max(15, Math.min(26, Math.min(w, h) * 0.034))
    this.nums = this.nums.filter((n) => (n.t += dt) < 0.85)
    for (const n of this.nums) {
      v.set(n.x, n.y + n.t * 2.2, n.z).project(this.camera)
      const pop = n.t < 0.12 ? 0.6 + n.t * 5 : 1.2 - Math.min(0.2, (n.t - 0.12) * 1.2)
      g.globalAlpha = n.t > 0.6 ? (0.85 - n.t) / 0.25 : 1
      g.font = `800 ${unit * n.big * pop}px "Archivo Variable", Archivo, sans-serif`
      g.lineWidth = unit * 0.26; g.strokeStyle = '#101114'; g.fillStyle = n.c
      const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h
      g.strokeText(n.s, x, y); g.fillText(n.s, x, y)
    }
    g.globalAlpha = 1
  }
  dispose() { this.world.dispose(); this.air.dispose(); for (const m of Object.values(this.zoneMats)) m.dispose(); this.key.dispose(); for (const m of [...this.marks, this.arrow]) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } this.blob.dispose(); this.zoneGeo.dispose(); this.p.dispose(); this.f.dispose(); this.g.clearRect(0, 0, this.g.canvas.width, this.g.canvas.height); this.scars.dispose(); this.flares.dispose(); for (const t of this.tops) { t.trail.dispose(); t.sweep?.dispose() } this.scene.environment = null }
}
const rnd = () => Math.random() * 2 - 1
