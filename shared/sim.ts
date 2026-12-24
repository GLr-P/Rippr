// The fight engine: two tops on a bowl slope. No browser or server code in here.
// Lengths are in top radii (a top is 1 wide from its middle), speeds per second.
import { WEAPONS } from './weapons.ts'
import { TIPS, CORES } from './gear.ts'
import type { Arena } from './arenas.ts'
import type { Stats, Loadout } from './stats.ts'
import { statsOf } from './stats.ts'

export const DT = 1 / 120
/** Weapon hits land less often and count for more. */
const HEAVY = 2.3
/** How fast turning weapons go round, on top of their own `rot`, and the most they can reach (radians a second). */
const SPIN = 3, SPIN_MAX = 26
/** How hard every tip drives. */
const PACE = 1.45
export const OVERTIME = 35
export const DASH_SPEED = 10.0

/** What a hit does besides damage. Numbers are amounts before the attacker's power. */
export interface Fx { poison?: number; burn?: number; bleed?: number; chill?: number; stun?: number; heal?: number; pierce?: boolean }

export interface Top {
  i: number
  x: number; y: number; z: number; vx: number; vy: number; vz: number
  hp: number; max: number
  /** Weapon ring: angle, turning direction, current turning speed. */
  a: number; wd: number; rot: number
  spin: number
  s: Stats
  l: Loadout
  dash: number; dashT: number; meter: number
  loose: number; stun: number; chill: number; chillT: number
  poison: number; poisonT: number; burn: number; burnT: number; bleed: number; bleedT: number
  tar: number; ghost: number; guard: number; haste: number
  size: number; sizeT: number
  /** Being held by the other top's weapon. */
  held: number
  out: boolean
  hitCd: number; parryCd: number
  /** Weapon memory: reach bonus, damage bonus, timers. */
  reach: number; grow: number; t1: number; t2: number; n: number; hist: number[]
  first: boolean; combo: number; comboT: number; spare: boolean; edge: boolean
  want: { x: number; y: number }; wall: number; tipT: number; tipN: number
  /** Totals for the result screen and the balance tools. */
  dealt: number; healed: number; parries: number
}

export interface Ent {
  id: number; k: string; o: number
  x: number; y: number; z: number; vx: number; vy: number; vz: number
  a: number; r: number; t: number; life: number
  dmg: number; kb: number; fx: Fx
  arm: number; drag: number; slope: number; home: number; bounce: number; pierce: boolean
  boom: number; solid: boolean; ret: boolean; cd: number; again: number
  /** Zones: damage per second while standing in it, plus slow and pull. */
  dps: number; slow: number; pull: number; zone: boolean
  hp: number; n: number
}

export type Ev = [string, ...number[]]
export type Result = { winner: number; how: 'spin' | 'ring' | 'draw' } | null

const TAU = Math.PI * 2
export const angDiff = (a: number, b: number) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d }

export class World {
  t = 0
  tops: [Top, Top]
  ents: Ent[] = []
  ev: Ev[] = []
  result: Result = null
  arena: Arena
  private seed: number
  private nid = 1

  constructor(a: Loadout, b: Loadout, arena: Arena, seed = 1) {
    this.seed = (seed * 2654435761) >>> 0 || 1
    this.arena = arena
    this.tops = [this.make(0, a), this.make(1, b)]
  }

  rnd() {
    this.seed = (this.seed + 0x6d2b79f5) >>> 0
    let t = this.seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  private make(i: number, l: Loadout): Top {
    const s = statsOf(l)
    const side = i ? 1 : -1
    return {
      i, x: side * this.arena.R * 0.72, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      hp: s.hp, max: s.hp, a: i ? Math.PI : 0, wd: i ? -1 : 1, rot: 0, spin: i ? -1 : 1, s, l,
      dash: 2, dashT: 0, meter: s.start, loose: 0, stun: 0, chill: 0, chillT: 0, poison: 0, poisonT: 0, burn: 0, burnT: 0, bleed: 0, bleedT: 0,
      tar: 0, ghost: 0, guard: 0, haste: 0, size: 1, sizeT: 0, held: 0, out: false, hitCd: 0, parryCd: 0,
      reach: 1 + s.reach, grow: 0, t1: 1, t2: 0, n: 0, hist: [], first: true, combo: 0, comboT: 0, spare: s.spare > 0, edge: s.edge > 0,
      want: { x: 0, y: 0 }, wall: 0, tipT: 0, tipN: 0, dealt: 0, healed: 0, parries: 0,
    }
  }

  /** ang: direction, power 0..1 (1 is a perfect launch). */
  launch(i: number, ang: number, power: number) {
    const t = this.tops[i], v = 6 + 7 * power
    t.vx = Math.cos(ang) * v
    t.vy = Math.sin(ang) * v
    t.meter = Math.min(1, t.meter + 0.25 * power)
    if (power > 0.9) t.dash = Math.min(t.s.dashes, t.dash + 1)
    this.ev.push(['launch', i, power])
  }

  foe(t: Top) { return this.tops[1 - t.i] }
  dist(t: Top) { const f = this.foe(t); return Math.hypot(f.x - t.x, f.y - t.y) }
  angTo(t: Top) { const f = this.foe(t); return Math.atan2(f.y - t.y, f.x - t.x) }

  // ---- what players can do ----

  dash(i: number, dx: number, dy: number) {
    const t = this.tops[i], d = Math.hypot(dx, dy)
    if (this.result || t.dash < 1 || t.stun > 0 || t.out || !(d > 0.01) || !isFinite(d)) return false
    t.dash -= 1
    const v = DASH_SPEED * (0.75 + 0.25 * t.s.spd) * (t.tar > 0 ? 0.6 : 1)
    // Mostly replaces the old direction, so a dash goes where you point it.
    t.vx = t.vx * 0.35 + (dx / d) * v
    t.vy = t.vy * 0.35 + (dy / d) * v
    t.dashT = 0.38
    t.held = 0
    if (t.s.skid) for (let n = 1; n <= 3; n++) this.zone(t, 'fire', t.x + (dx / d) * n * 0.9, t.y + (dy / d) * n * 0.9, 0.7, 1.4, 1.8)
    this.ev.push(['dash', i, t.x, t.y, dx / d, dy / d])
    return true
  }

  special(i: number) {
    const t = this.tops[i]
    if (this.result || t.meter < 1 || t.out || t.stun > 0) return false
    t.meter = 0
    CORES[t.l.c].go(this, t, this.foe(t), t.s.corePw)
    this.ev.push(['special', i, t.x, t.y])
    return true
  }

  // ---- helpers used by weapons and cores ----

  /** Damage from one top to the other. Everything that hurts goes through here. */
  hurt(from: Top, to: Top, amount: number, src: 'weapon' | 'body' | 'shot' | 'dot' | 'core', fx: Fx = {}): number {
    if (to.out || to.hp <= 0 || amount <= 0) return 0
    if (to.guard > 0 && src !== 'dot') { this.ev.push(['block', to.i, to.x, to.y]); return 0 }
    if (to.ghost > 0 && src !== 'dot') return 0
    const s = from.s
    let d = amount * s.atk
    if (src !== 'dot') {
      if (from.first) { d *= 1 + s.opener; from.first = false }
      if (from.hp < from.max * 0.35) d *= 1 + s.last
      if (s.combo) { d *= 1 + s.combo * Math.min(10, from.combo); from.combo++; from.comboT = 2.5 }
      if (s.crit && this.rnd() < s.crit) { d *= 2; this.ev.push(['crit', to.x, to.y]) }
      if (src === 'shot') d *= 1 - to.s.shot
    }
    if (!fx.pierce) d = d / (1 + to.s.def)
    if (src !== 'dot') d = Math.max(d * 0.3, d - to.s.plate)
    d = Math.min(d, to.hp)
    to.hp -= d
    from.dealt += d
    if (s.leech) this.heal(from, d * s.leech)
    if (to.s.thorns && (src === 'weapon' || src === 'body') && from.hp > 0) {
      const back = d * to.s.thorns
      from.hp = Math.max(from.hp > 1 ? 0.5 : 0, from.hp - back / (1 + from.s.def))
      to.dealt += back
      if (back > 0.7) this.ev.push(['thorn', from.x, from.y, back])
    }
    from.meter = Math.min(1, from.meter + (d / to.max) * 0.55 * s.chg)
    to.meter = Math.min(1, to.meter + (d / to.max) * 0.75 * to.s.chg)
    if (to.hp <= 0 && to.spare) { to.spare = false; to.hp = to.max * to.s.spare; to.guard = 0.8; this.ev.push(['spare', to.i, to.x, to.y]) }
    if (src !== 'dot') this.ev.push(['hit', to.i, to.x, to.y, d, Math.atan2(to.y - from.y, to.x - from.x)])
    return d
  }

  heal(t: Top, n: number) {
    if (t.hp <= 0 || t.out) return
    // Healing dries up in overtime, or two healers would go on for ever.
    n *= Math.max(0, 1 - Math.max(0, this.t - OVERTIME) / 20)
    const h = Math.min(n, t.max - t.hp)
    if (h > 0) { t.hp += h; t.healed += h; if (h > 1) this.ev.push(['heal', t.i, h]) }
  }

  /** Push away from a point. kb is speed added to a top of normal weight. */
  push(from: Top | null, to: Top, ang: number, kb: number) {
    if (to.out || to.ghost > 0) return
    if (to.guard > 0) kb *= 0.25
    const v = (kb * (from ? from.s.kb : 1)) / (to.s.mass * to.size)
    to.vx += Math.cos(ang) * v
    to.vy += Math.sin(ang) * v
    if (v > 2.2) to.loose = Math.max(to.loose, Math.min(1.1, (0.35 + v * 0.05) / to.s.grip))
  }

  status(from: Top, to: Top, fx: Fx, pw = 1) {
    if (to.guard > 0 || to.ghost > 0 || to.out) return
    const k = 1 - to.s.resist
    if (fx.poison) { to.poison = Math.min(14, to.poison + fx.poison * pw * k); to.poisonT = 3 }
    if (fx.burn) { to.burn = Math.max(to.burn, fx.burn * pw * k); to.burnT = 1.6 }
    if (fx.bleed) { to.bleed = Math.min(9, to.bleed + fx.bleed * pw * k); to.bleedT = 2.5 }
    if (fx.chill) { to.chill = Math.min(0.6, to.chill + fx.chill * k); to.chillT = 2.2 }
    if (fx.stun) this.stun(to, fx.stun)
    void from
  }
  stun(to: Top, t: number) {
    if (to.guard > 0 || to.ghost > 0) return
    if (to.stun <= 0) this.ev.push(['stun', to.i, t])
    to.stun = Math.max(to.stun, t * (1 - to.s.resist))
  }

  /** A weapon hit: damage, push and effects in one. */
  strike(me: Top, foe: Top, dmg: number, kb: number, ang: number, fx: Fx = {}, src: 'weapon' | 'shot' | 'core' = 'weapon') {
    if (foe.ghost > 0) return 0
    const pw = src === 'core' ? me.s.corePw : me.s.weaponPw
    const d = this.hurt(me, foe, dmg * pw, src, fx)
    this.push(me, foe, ang, kb * (src === 'core' ? 1 : 0.55 + 0.45 * me.s.weaponPw))
    this.status(me, foe, fx, pw)
    if (fx.heal) this.heal(me, d * fx.heal)
    return d
  }

  shoot(me: Top, k: string, ang: number, speed: number, o: Partial<Ent>): Ent {
    const e: Ent = {
      id: this.nid++, k, o: me.i, x: me.x + Math.cos(ang) * 1.3, y: me.y + Math.sin(ang) * 1.3, z: 0,
      vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, vz: 0, a: ang, r: 0.2, t: 0, life: 2, dmg: 1, kb: 0, fx: {},
      arm: 0, drag: 0, slope: 0, home: 0, bounce: 0, pierce: false, boom: 0, solid: true, ret: false, cd: 0, again: 0.6,
      dps: 0, slow: 0, pull: 0, zone: false, hp: 1, n: 0, ...o,
    }
    this.ents.push(e)
    return e
  }

  zone(me: Top, k: string, x: number, y: number, r: number, life: number, dps: number, o: Partial<Ent> = {}) {
    return this.shoot(me, k, this.rnd() * TAU, 0, { x, y, r, life, dps, zone: true, solid: false, ...o })
  }

  /** Explosion: hurts and pushes the other top, stronger near the middle. */
  boom(me: Top, x: number, y: number, r: number, dmg: number, kb: number, fx: Fx = {}, src: 'shot' | 'core' = 'shot') {
    const f = this.foe(me), d = Math.hypot(f.x - x, f.y - y)
    this.ev.push(['boom', x, y, r, me.i])
    if (d < r + 1 && f.z < 1.2) {
      const near = 1 - 0.45 * Math.min(1, d / (r + 1))
      this.strike(me, f, dmg * near, kb * near, d > 0.05 ? Math.atan2(f.y - y, f.x - x) : this.rnd() * TAU, fx, src)
      return true
    }
    return false
  }

  /** Turn an aimed weapon towards the other top. Returns how far off it still is. */
  aim(me: Top, rate: number, dt: number) {
    const d = angDiff(me.a, this.angTo(me)), step = rate * me.s.rot * dt * (1 - me.chill)
    me.a += Math.max(-step, Math.min(step, d))
    me.rot = Math.sign(d) * (Math.abs(d) > step ? rate : 0)
    return Math.abs(d)
  }

  // ---- one step ----

  step() {
    const dt = DT
    this.t += dt
    const [a, b] = this.tops
    for (const t of this.tops) this.timers(t, dt)
    for (const t of this.tops) { this.move(t, dt); }
    this.collide(a, b)
    for (const t of this.tops) if (!t.out && t.hp > 0 && t.stun <= 0) {
      const w = WEAPONS[t.l.w]
      if (!w.aimed) { t.rot = Math.min(SPIN_MAX, w.rot * SPIN * t.s.rot * (t.haste > 0 ? 1.7 : 1) * (t.n && w.hastens ? 1 + t.n * w.hastens : 1)) * t.wd * (1 - t.chill); t.a += t.rot * dt }
      w.tick?.(this, t, this.foe(t), dt)
    }
    this.blades(a, b, dt)
    this.entities(dt)
    for (const t of this.tops) this.rim(t)
    this.judge()
  }

  private timers(t: Top, dt: number) {
    const s = t.s
    t.dash = Math.min(s.dashes, t.dash + (dt / 2) * s.chg)
    t.meter = Math.min(1, t.meter + (dt / 15) * s.chg)
    for (const k of ['dashT', 'loose', 'stun', 'tar', 'ghost', 'guard', 'haste', 'held', 'hitCd', 'parryCd'] as const) if (t[k] > 0) t[k] -= dt
    if (t.sizeT > 0) { t.sizeT -= dt; if (t.sizeT <= 0) t.size = 1 }
    if ((t.comboT -= dt) <= 0) t.combo = 0
    if (t.chillT > 0) { t.chillT -= dt } else if (t.chill > 0) t.chill = Math.max(0, t.chill - dt * 0.5)
    const f = this.foe(t)
    if (t.poisonT > 0) { t.poisonT -= dt; this.hurt(f, t, t.poison * dt * 0.8, 'dot'); if (t.poisonT <= 0) t.poison = 0 }
    if (t.burnT > 0) { t.burnT -= dt; this.hurt(f, t, t.burn * dt, 'dot') }
    if (t.bleedT > 0) { t.bleedT -= dt; this.hurt(f, t, t.bleed * dt * (0.35 + Math.hypot(t.vx, t.vy) * 0.07), 'dot'); if (t.bleedT <= 0) t.bleed = 0 }
    if (s.regen && t.hp > 0) this.heal(t, t.max * s.regen * dt)
    // Spin runs down slowly, then fast in overtime.
    const over = this.t - OVERTIME
    const drain = over > 0 ? (0.018 + over * 0.0022) * (1 - s.long) + over * over * 0.0002 : 0.0022
    if (t.hp > 0) t.hp = Math.max(0, t.hp - t.max * drain * dt)
    if (this.arena.hot && Math.hypot(t.x, t.y) < this.arena.hot && t.z < 0.5) t.hp = Math.max(0, t.hp - t.max * 0.03 * dt)
  }

  private move(t: Top, dt: number) {
    const A = this.arena, r = Math.hypot(t.x, t.y) || 1e-6
    if (t.out) { t.vz -= 26 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; return }
    // Bowl slope.
    let ax = -A.k * t.x, ay = -A.k * t.y
    if (A.swirl) { ax += (-t.y / r) * A.swirl * Math.min(1, r / 4); ay += (t.x / r) * A.swirl * Math.min(1, r / 4) }
    if (A.tilt) { ax += Math.cos(this.t * 0.7) * A.tilt; ay += Math.sin(this.t * 0.7) * A.tilt }
    // Nobody gets to camp by the rim: after a moment up there the slope wins. A top that was just hit still flies.
    t.wall = r > A.R * 0.66 ? Math.min(2.5, t.wall + dt) : Math.max(0, t.wall - dt * 1.5)
    const tired = t.loose > 0 ? 0 : Math.max(0, t.wall - 0.5)
    // Overtime pulls both tops together.
    const pull = tired * 14 + Math.max(0, Math.min(6, this.t - OVERTIME))
    ax -= (t.x / r) * pull * Math.min(1, r / 2); ay -= (t.y / r) * pull * Math.min(1, r / 2)
    const tip = TIPS[t.l.t]
    const slow = (1 - t.chill) * (t.tar > 0 ? 0.5 : 1)
    if (t.stun <= 0 && t.hp > 0 && t.held <= 0) {
      const f = this.foe(t), spd = t.s.spd * slow * (0.8 + 0.2 * (t.hp / t.max)) * (t.haste > 0 ? 1.6 : 1)
      t.want.x = 0; t.want.y = 0
      tip.drive(this, t, f, t.want, dt)
      ax += t.want.x * tip.power * PACE * spd
      ay += t.want.y * tip.power * PACE * spd
      // A spinning top leans into its spin, which bends its path.
      const c = 0.34 * t.spin * (1 - 0.6 * (t.dashT > 0 ? 1 : 0))
      ax += -t.vy * c; ay += t.vx * c
    }
    const sp = Math.hypot(t.vx, t.vy)
    const air = t.z > 0.05
    const drag = air ? 0 : (tip.drag * A.fric * (1 + sp * 0.035) + (t.tar > 0 ? 1.6 : 0) + tired * 1.2) * (t.dashT > 0 ? 0.4 : 1) * (t.loose > 0 ? 0.55 : 1)
    t.vx += (ax - t.vx * drag) * dt
    t.vy += (ay - t.vy * drag) * dt
    const top = 28, v = Math.hypot(t.vx, t.vy)
    if (v > top) { t.vx *= top / v; t.vy *= top / v }
    t.x += t.vx * dt
    t.y += t.vy * dt
    if (air || t.vz > 0) { t.vz -= 26 * dt; t.z += t.vz * dt; if (t.z <= 0) { t.z = 0; t.vz = 0; this.ev.push(['land', t.i, t.x, t.y]); if (t.tipN > 0) { t.tipN = 0; this.boom(t, t.x, t.y, 1.1, 3 * t.s.tipPw, 3.5 * t.s.tipPw, {}, 'core') } } }
    for (const p of A.posts ?? []) {
      const dx = t.x - p[0], dy = t.y - p[1], d = Math.hypot(dx, dy) || 1e-6
      if (d < 1 + p[2] && t.z < 0.8) {
        const nx = dx / d, ny = dy / d, vn = t.vx * nx + t.vy * ny
        t.x = p[0] + nx * (1 + p[2]); t.y = p[1] + ny * (1 + p[2])
        if (vn < 0) { const kick = Math.max(6.5, -vn * 1.05); t.vx += nx * (kick - vn); t.vy += ny * (kick - vn); this.ev.push(['post', t.x - nx, t.y - ny]) }
      }
    }
  }

  private collide(a: Top, b: Top) {
    if (a.out || b.out || a.ghost > 0 || b.ghost > 0 || Math.abs(a.z - b.z) > 0.9) return
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, min = a.size + b.size
    if (d >= min) return
    const nx = dx / d, ny = dy / d
    const ma = a.s.mass * a.size, mb = b.s.mass * b.size, over = min - d
    a.x -= nx * over * (mb / (ma + mb)); a.y -= ny * over * (mb / (ma + mb))
    b.x += nx * over * (ma / (ma + mb)); b.y += ny * over * (ma / (ma + mb))
    const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
    const held = a.held > 0 || b.held > 0
    if (vn > 0) {
      const e = held ? 0 : 0.6 + a.s.bounce + b.s.bounce
      const j = ((1 + e) * vn) / (1 / ma + 1 / mb)
      a.vx -= (j / ma) * nx; a.vy -= (j / ma) * ny
      b.vx += (j / mb) * nx; b.vy += (j / mb) * ny
    }
    for (const [me, foe] of [[a, b], [b, a]] as const) if (me.stun <= 0 && me.hp > 0) WEAPONS[me.l.w].touch?.(this, me, foe)
    if (a.hitCd > 0 || held) return
    a.hitCd = b.hitCd = 0.32
    // Spinning edges grab each other: a sideways kick, plus each top's own punch.
    const hard = Math.max(0, vn), side = (0.8 + hard * 0.09) * (a.spin === b.spin ? 1 : 0.6)
    a.vx += ny * side; a.vy -= nx * side
    b.vx -= ny * side; b.vy += nx * side
    const ang = Math.atan2(ny, nx)
    this.ev.push(['body', a.x + nx * a.size, a.y + ny * a.size, hard])
    const am = a.dashT > 0 ? 1.7 + a.s.ram : 1, bm = b.dashT > 0 ? 1.7 + b.s.ram : 1
    const pa = a.dashT > 0 ? 1.3 + a.s.ram * 0.45 : 1, pb = b.dashT > 0 ? 1.3 + b.s.ram * 0.45 : 1, bump = 1.3 + Math.min(16, hard) * 0.1
    this.push(a, b, ang, bump * pa)
    this.push(b, a, ang + Math.PI, bump * pb)
    this.hurt(a, b, (0.7 + hard * 0.28) * am, 'body')
    this.hurt(b, a, (0.7 + hard * 0.28) * bm, 'body')
    if (a.dashT > 0) a.dashT = 0
    if (b.dashT > 0) b.dashT = 0
    if (a.s.jolt && this.rnd() < a.s.jolt) this.stun(b, 0.4)
    if (b.s.jolt && this.rnd() < b.s.jolt) this.stun(a, 0.4)
  }

  /** The furthest a top's weapon can reach from its middle. */
  private far(t: Top) {
    const w = WEAPONS[t.l.w]
    if (w.live) return 99
    let m = 0
    for (const b of w.blades) m = Math.max(m, Math.hypot(b[0], b[1]) + b[4], Math.hypot(b[2], b[3]) + b[4])
    return Math.max(m, 1 + (m - 1) * t.reach, m * t.reach) * t.size
  }

  /** Weapon segments of a top in the world: x1, y1, x2, y2, half width, tag. */
  segs(t: Top): number[][] {
    const w = WEAPONS[t.l.w]
    if (!w.blades.length) return []
    const c = Math.cos(t.a), s = Math.sin(t.a), k = t.size, out: number[][] = []
    const list = w.live ? w.live(t) : w.blades
    for (const b of list) {
      const f = (px: number, py: number) => {
        // Reach stretches the part outside the body.
        const l = Math.hypot(px, py), g = l > 1 ? (1 + (l - 1) * t.reach) / l : 1
        const X = px * g * k, Y = py * g * k
        return [t.x + X * c - Y * s, t.y + X * s + Y * c]
      }
      out.push([...f(b[0], b[1]), ...f(b[2], b[3]), b[4] * k])
    }
    return out
  }

  private blades(a: Top, b: Top, dt: number) {
    if (a.out || b.out || a.hp <= 0 || b.hp <= 0) return
    if (Math.hypot(a.x - b.x, a.y - b.y) > 7.5 * Math.max(a.size, b.size)) { a.t2 -= a.t2 > 0 ? dt : 0; b.t2 -= b.t2 > 0 ? dt : 0; return }
    // Too far apart for either weapon to touch anything: skip the exact check.
    const ra = this.far(a), rb = this.far(b), gap = Math.hypot(a.x - b.x, a.y - b.y)
    if (gap > ra + rb && gap > ra + b.size && gap > rb + a.size) { for (const t of this.tops) if (t.t2 > 0) t.t2 -= dt; return }
    const sa = a.stun > 0 ? [] : this.segs(a), sb = b.stun > 0 ? [] : this.segs(b)
    const wa = WEAPONS[a.l.w], wb = WEAPONS[b.l.w]
    // Parry.
    if (a.parryCd <= 0 && b.parryCd <= 0 && !wa.noParry && !wb.noParry && a.ghost <= 0 && b.ghost <= 0) {
      outer: for (const p of sa) for (const q of sb) {
        const g = segSeg(p, q)
        if (g[0] < p[4] + q[4]) {
          a.parryCd = b.parryCd = 0.28
          // Swap turning directions only if they were driving into each other.
          if (!wa.aimed) a.wd *= -1
          if (!wb.aimed) b.wd *= -1
          const ang = this.angTo(a)
          this.push(a, b, ang, 1.6 + (wa.parryKb ?? 0)); this.push(b, a, ang + Math.PI, 1.6 + (wb.parryKb ?? 0))
          a.parries++; b.parries++
          if (a.s.parry) this.hurt(a, b, a.s.parry, 'weapon')
          if (b.s.parry) this.hurt(b, a, b.s.parry, 'weapon')
          this.ev.push(['clink', g[1], g[2]])
          break outer
        }
      }
    }
    for (const [me, foe, segs, w] of [[a, b, sa, wa], [b, a, sb, wb]] as const) {
      if (!segs.length || w.dmg <= 0 || me.t2 > 0 || Math.abs(me.z - foe.z) > 1 || me.parryCd > 0.2) continue
      for (let n = 0; n < segs.length; n++) {
        const p = segs[n]
        const [px, py, u] = near(p, foe.x, foe.y)
        if (Math.hypot(foe.x - px, foe.y - py) < foe.size + p[4] && foe.ghost <= 0) {
          me.t2 = w.cd * HEAVY
          const away = Math.atan2(foe.y - me.y, foe.x - me.x), sweep = away + (Math.PI / 2) * Math.sign(me.rot || 1)
          const ang = Math.atan2(Math.sin(away) * 0.8 + Math.sin(sweep) * 0.35, Math.cos(away) * 0.8 + Math.cos(sweep) * 0.35)
          const mul = w.scale ? w.scale(this, me, foe, u) : 1
          const d = this.strike(me, foe, (w.dmg + me.grow) * mul * HEAVY, w.kb * 1.3, ang, w.fx)
          this.ev.push(['cut', px, py, d])
          if (d > 0 || foe.guard <= 0) w.on?.(this, me, foe, d)
          break
        }
      }
    }
    for (const t of this.tops) if (t.t2 > 0) t.t2 -= dt
  }

  private entities(dt: number) {
    const A = this.arena
    // Blades and shields swat things out of the air.
    if (!this.ents.length) return
    const swat = this.ents.some((e) => e.solid)
    const segs = this.tops.map((t) => (!swat || t.stun > 0 || t.out || t.ghost > 0 ? [] : this.segs(t)))
    for (const e of this.ents) {
      const me = this.tops[e.o], foe = this.tops[1 - e.o]
      e.t += dt
      if (e.cd > 0) e.cd -= dt
      if (e.zone) {
        const dx = foe.x - e.x, dy = foe.y - e.y, d = Math.hypot(dx, dy)
        if (e.arm > 0) { e.arm -= dt; if (e.arm <= 0 && e.boom) { this.boom(me, e.x, e.y, e.boom, e.dmg, e.kb, e.fx); e.life = 0 } continue }
        if (e.pull && d < e.pull + 1 && d > 0.2 && foe.ghost <= 0 && foe.guard <= 0) { const f = (e.kb * me.s.weaponPw * dt) / foe.s.mass; foe.vx -= (dx / d) * f; foe.vy -= (dy / d) * f }
        if (d < e.r + 0.75 && foe.z < 0.4 && !foe.out) {
          if (e.dps) this.hurt(me, foe, e.dps * me.s.weaponPw * dt, 'dot')
          if (e.slow) foe.tar = Math.max(foe.tar, 0.15)
          if (e.cd <= 0 && (e.fx.poison || e.fx.burn || e.fx.chill)) { e.cd = 0.25; this.status(me, foe, e.fx, me.s.weaponPw) }
        }
        continue
      }
      if (e.k === 'flail') { WEAPONS.flail.ent!(this, me, foe, e, dt); continue }
      if (e.home) {
        const to = e.ret && e.n ? me : foe
        const want = Math.atan2(to.y - e.y, to.x - e.x), v = Math.hypot(e.vx, e.vy), cur = Math.atan2(e.vy, e.vx)
        const turn = Math.max(-e.home * dt, Math.min(e.home * dt, angDiff(cur, want)))
        e.vx = Math.cos(cur + turn) * v; e.vy = Math.sin(cur + turn) * v
      }
      if (e.ret) {
        if (!e.n && e.t > e.life * 0.32) { e.n = 1; e.cd = 0; e.home = 30 }
        if (e.n && Math.hypot(me.x - e.x, me.y - e.y) < 1.2) { e.life = 0; me.t1 = Math.min(me.t1, 0.35) }
      }
      if (e.slope) { e.vx -= e.x * A.k * e.slope * dt; e.vy -= e.y * A.k * e.slope * dt }
      if (e.drag) { const f = Math.exp(-e.drag * dt); e.vx *= f; e.vy *= f }
      if (e.vz || e.z > 0) { e.vz -= 26 * dt; e.z += e.vz * dt; if (e.z <= 0) { e.z = 0; e.vz = 0; e.vx *= 0.3; e.vy *= 0.3 } }
      e.x += e.vx * dt; e.y += e.vy * dt
      if (!e.drag && (e.vx || e.vy)) e.a = Math.atan2(e.vy, e.vx); else e.a += dt * 3
      const er = Math.hypot(e.x, e.y)
      if (er > A.R - e.r) {
        if (e.bounce > 0 || e.slope || e.ret) { const nx = e.x / er, ny = e.y / er, vn = e.vx * nx + e.vy * ny; if (vn > 0) { e.vx -= 1.8 * vn * nx; e.vy -= 1.8 * vn * ny; e.bounce-- } e.x = nx * (A.R - e.r); e.y = ny * (A.R - e.r) }
        else if (er > A.R + 1.5) e.life = 0
      }
      if (e.arm > 0) { e.arm -= dt; if (e.arm <= 0 && e.boom && e.k !== 'mine') { this.boom(me, e.x, e.y, e.boom, e.dmg, e.kb, e.fx); e.life = 0 } continue }
      if (e.solid && e.z < 1.2) {
        let gone = false
        for (const p of segs[1 - e.o]) {
          const [px, py] = near(p, e.x, e.y)
          if (Math.hypot(e.x - px, e.y - py) < p[4] + e.r) {
            const w = WEAPONS[foe.l.w]
            this.ev.push(['clink', e.x, e.y])
            if (w.reflects) {
              // Sent back to where it came from, now working for the other side.
              const back = Math.atan2(me.y - e.y, me.x - e.x), v = Math.hypot(e.vx, e.vy) * 1.1
              const ratio = me.s.weaponPw / Math.max(0.05, foe.s.weaponPw)
              e.o = foe.i; e.vx = Math.cos(back) * v; e.vy = Math.sin(back) * v; e.dmg *= Math.min(6, ratio); e.t = 0; e.ret = false; if (e.home > 10) e.home = 0
            } else if (e.k === 'mini' || e.k === 'bat') { e.hp -= 1; const o = Math.atan2(e.y - foe.y, e.x - foe.x); e.vx = Math.cos(o) * 7; e.vy = Math.sin(o) * 7; e.cd = 0.4; if (e.hp <= 0) e.life = 0 }
            else if (e.boom) { this.boom(me, e.x, e.y, e.boom, e.dmg, e.kb, e.fx); e.life = 0 }
            else if (e.ret) { e.n = 1; e.home = 30; e.cd = 0.3 }
            else e.life = 0
            gone = true
            break
          }
        }
        if (gone) continue
      }
      if (e.cd <= 0 && e.z < 1 && foe.z < 1 && !foe.out && foe.ghost <= 0 && Math.hypot(foe.x - e.x, foe.y - e.y) < e.r + foe.size) {
        const ang = Math.atan2(foe.y - e.y, foe.x - e.x)
        if (e.boom) { this.boom(me, e.x, e.y, e.boom, e.dmg, e.kb, e.fx); e.life = 0; continue }
        const d = this.strike(me, foe, e.dmg, e.kb, e.k === 'mini' || e.k === 'bat' ? ang : Math.atan2(e.vy, e.vx), e.fx, 'shot')
        this.ev.push(['cut', e.x, e.y, d])
        const w = WEAPONS[me.l.w]
        if (e.k === w.shot) w.on?.(this, me, foe, d, e)
        if (e.k === 'mini' || e.k === 'bat') { e.vx = -Math.cos(ang) * 6; e.vy = -Math.sin(ang) * 6; e.cd = e.again; e.hp -= 0.5; if (e.hp <= 0) e.life = 0 }
        else if (e.pierce || e.ret) e.cd = e.again
        else e.life = 0
      }
    }
    this.ents = this.ents.filter((e) => e.t < e.life)
  }

  /** Is this direction one of the bowl's open pockets? */
  pocket(ang: number) {
    const n = this.arena.pockets
    if (!n) return false
    const step = TAU / n
    const d = Math.abs(((ang + (this.arena.pocketTurn ?? 0) + TAU * 2) % step) - step / 2)
    return d < (this.arena.pocketW ?? 0.3)
  }

  private rim(t: Top) {
    if (t.out) return
    const A = this.arena, r = Math.hypot(t.x, t.y), lim = A.R - 0.85 * t.size
    if (r <= lim) return
    const nx = t.x / r, ny = t.y / r, vr = t.vx * nx + t.vy * ny
    const over = Math.max(0, this.t - OVERTIME)
    let need = A.lip * (0.7 + 0.3 * t.s.grip) * (t.loose > 0 ? 0.62 : 1.45) * Math.max(0.4, 1 - over * 0.02)
    // A top with lots of spin left holds on; a tired one flies out easily.
    need *= 0.72 + 0.75 * (t.hp / t.max)
    if (this.pocket(Math.atan2(t.y, t.x))) need *= 0.74
    if (t.guard > 0) need *= 2
    // No ring-outs before the fight has started properly.
    need *= 1 + 0.6 * Math.max(0, 1 - this.t / 6)
    if (vr > need || (t.z > 1.2 && vr > 0)) {
      if (t.edge) { t.edge = false; t.vx = -nx * 9; t.vy = -ny * 9; t.x = nx * lim; t.y = ny * lim; t.guard = 0.5; t.loose = 0; this.ev.push(['save', t.i, t.x, t.y]); return }
      t.out = true
      t.vz = 7 + Math.min(6, (vr - need) * 0.6)
      t.vx *= 0.8; t.vy *= 0.8
      this.ev.push(['out', t.i, t.x, t.y])
      return
    }
    t.x = nx * lim; t.y = ny * lim
    if (vr > 0) {
      const back = 0.55 + t.s.kick * 0.5
      t.vx -= (1 + back) * vr * nx; t.vy -= (1 + back) * vr * ny
      if (vr > 2.5) {
        this.ev.push(['rim', t.x + nx, t.y + ny, vr])
        if (t.s.kick && t.dash < t.s.dashes) t.dash = Math.min(t.s.dashes, t.dash + 0.35)
        if (A.spikes) { const f = this.foe(t); this.hurt(f, t, A.spikes, 'dot'); this.ev.push(['hit', t.i, t.x, t.y, A.spikes, Math.atan2(-ny, -nx)]) }
      }
    }
  }

  private judge() {
    if (this.result) return
    const [a, b] = this.tops
    const da = a.out || a.hp <= 0, db = b.out || b.hp <= 0
    if (!da && !db) return
    if (da && db) {
      // Both in the same step is very rare: the one still in the bowl, or with more dealt, wins.
      const w = a.out !== b.out ? (a.out ? 1 : 0) : a.dealt >= b.dealt ? 0 : 1
      this.result = { winner: w, how: this.tops[1 - w].out ? 'ring' : 'spin' }
    } else { const w = da ? 1 : 0; this.result = { winner: w, how: this.tops[1 - w].out ? 'ring' : 'spin' } }
    this.ev.push(['end', this.result.winner])
  }
}

/** Closest point on a segment to a point, and how far along it is (0..1). */
export function near(p: number[], x: number, y: number): [number, number, number] {
  const dx = p[2] - p[0], dy = p[3] - p[1], l = dx * dx + dy * dy
  const u = l < 1e-9 ? 0 : Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / l))
  return [p[0] + dx * u, p[1] + dy * u, u]
}
function segSeg(p: number[], q: number[]): [number, number, number] {
  const d1x = p[2] - p[0], d1y = p[3] - p[1], d2x = q[2] - q[0], d2y = q[3] - q[1]
  const den = d1x * d2y - d1y * d2x
  if (Math.abs(den) > 1e-9) {
    const ex = q[0] - p[0], ey = q[1] - p[1], u = (ex * d2y - ey * d2x) / den, v = (ex * d1y - ey * d1x) / den
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return [0, p[0] + d1x * u, p[1] + d1y * u]
  }
  let best: [number, number, number] = [1e9, 0, 0]
  const tryPt = (s: number[], x: number, y: number) => { const [a, b] = near(s, x, y), d = Math.hypot(a - x, b - y); if (d < best[0]) best = [d, (a + x) / 2, (b + y) / 2] }
  tryPt(p, q[0], q[1]); tryPt(p, q[2], q[3]); tryPt(q, p[0], p[1]); tryPt(q, p[2], p[3])
  return best
}
