// Every weapon: what it says, how it hits, what it does. Numbers here are before balance.ts evens them out.
import type { World, Top, Ent, Fx } from './sim.ts'
import { angDiff } from './sim.ts'

export type Kind = 'Blade' | 'Heavy' | 'Ranged' | 'Trap' | 'Latch' | 'Field' | 'Swarm'

export interface Weapon {
  name: string
  /** Rarity 0 common, 1 rare, 2 epic, 3 legendary. */
  r: 0 | 1 | 2 | 3
  kind: Kind
  text: string
  /** Hit segments around the top: x1, y1, x2, y2, half width. The body's edge is at 1. */
  blades: number[][]
  live?(t: Top): number[][]
  rot: number
  dmg: number
  kb: number
  cd: number
  fx?: Fx
  aimed?: boolean
  noParry?: boolean
  reflects?: boolean
  hastens?: number
  parryKb?: number
  shot?: string
  scale?(w: World, me: Top, foe: Top, along: number): number
  on?(w: World, me: Top, foe: Top, dealt: number, e?: Ent): void
  tick?(w: World, me: Top, foe: Top, dt: number): void
  touch?(w: World, me: Top, foe: Top): void
  ent?(w: World, me: Top, foe: Top, e: Ent, dt: number): void
}

const at = (deg: number, r0: number, r1: number, w: number) => { const a = (deg * Math.PI) / 180; return [Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, w] }
/** A plate standing across the direction it points in. */
const plate = (deg: number, r: number, half: number, w: number) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [c * r + s * half, s * r - c * half, c * r - s * half, s * r + c * half, w] }
const every = (me: Top, dt: number, t: number) => { me.t1 -= dt * (me.haste > 0 ? 1.6 : 1) * (1 - me.chill) * me.s.rot; if (me.t1 > 0) return false; me.t1 += t; if (me.t1 < 0) me.t1 = t; return true }
/** Where the other top will be in t seconds. */
const lead = (foe: Top, t: number, k = 0.8) => [foe.x + foe.vx * t * k, foe.y + foe.vy * t * k]

export const WEAPONS: Record<string, Weapon> = {
  // ---- blades ----
  sword: { name: 'Longsword', r: 0, kind: 'Blade', text: 'Every hit makes the next one hurt more.', blades: [at(0, 1, 2.35, 0.14)], rot: 4.4, dmg: 5, kb: 2, cd: 0.4, on: (_w, me) => { me.grow = Math.min(9, me.grow + 0.7) } },
  spear: { name: 'Spear', r: 0, kind: 'Blade', text: 'Longest reach there is, and it grows with every hit.', blades: [at(0, 1, 2.8, 0.1)], rot: 3.6, dmg: 5, kb: 2.4, cd: 0.45, on: (_w, me) => { me.reach = Math.min(1.7 + me.s.reach, me.reach + 0.07); me.grow = Math.min(5, me.grow + 0.35) } },
  daggers: { name: 'Twin Daggers', r: 0, kind: 'Blade', text: 'Short and weak, but every hit spins them faster.', blades: [at(0, 1, 1.75, 0.13), at(180, 1, 1.75, 0.13)], rot: 5, dmg: 2.6, kb: 0.9, cd: 0.16, hastens: 0.07, on: (_w, me) => { me.n = Math.min(26, me.n + 1) } },
  axe: { name: 'Double Axe', r: 0, kind: 'Blade', text: 'Hits harder the more damaged the other top is.', blades: [at(0, 1.1, 1.95, 0.3), at(180, 1.1, 1.95, 0.3)], rot: 3.4, dmg: 4.5, kb: 2.4, cd: 0.4, scale: (_w, _m, foe) => 1 + 1.4 * (1 - foe.hp / foe.max) },
  scythe: { name: 'Scythe', r: 1, kind: 'Blade', text: 'Heals you for half of what it cuts.', blades: [at(0, 1, 2.1, 0.1), at(24, 1.7, 2.15, 0.14)], rot: 4, dmg: 4.6, kb: 1.6, cd: 0.42, fx: { heal: 0.5 } },
  fangs: { name: 'Snake Fangs', r: 1, kind: 'Blade', text: 'Bites leave venom that stacks up.', blades: [at(-20, 1, 1.85, 0.12), at(20, 1, 1.85, 0.12), at(180, 1, 1.5, 0.12)], rot: 4.6, dmg: 1.6, kb: 1.2, cd: 0.34, fx: { poison: 1.7 } },
  icicles: { name: 'Icicle Ring', r: 1, kind: 'Blade', text: 'Six cold spikes. Each hit slows, enough hits freeze.', blades: [0, 60, 120, 180, 240, 300].map((d) => at(d, 1, 1.55, 0.13)), rot: 3, dmg: 2.4, kb: 1.4, cd: 0.4, fx: { chill: 0.16 }, on: (w, me, foe) => { if (++me.n >= 5) { me.n = 0; w.stun(foe, 1); w.ev.push(['freeze', foe.i]) } } },
  saws: { name: 'Buzzsaws', r: 1, kind: 'Blade', text: 'Two motor saws that keep grinding as long as they touch.', blades: [at(0, 1.35, 1.36, 0.52), at(180, 1.35, 1.36, 0.52)], rot: 3.8, dmg: 1.7, kb: 0.5, cd: 0.1, noParry: true },
  whip: { name: 'Barbed Whip', r: 1, kind: 'Blade', text: 'Very long. The tip does triple damage and opens a cut.', blades: [at(0, 1, 1.7, 0.06), at(-6, 1.7, 2.4, 0.06), at(-14, 2.4, 3.2, 0.09)], rot: 3.8, dmg: 2.2, kb: 0.8, cd: 0.4, noParry: true, scale: (_w, me, foe) => { const d = Math.hypot(foe.x - me.x, foe.y - me.y); return d > 3.1 ? 3 : 1 }, on: (w, me, foe) => { if (Math.hypot(foe.x - me.x, foe.y - me.y) > 3.1) w.status(me, foe, { bleed: 2.4 }, me.s.weaponPw) } },
  dice: { name: 'Lucky Seven', r: 2, kind: 'Blade', text: 'Each hit rolls a die. Six is a monster, one helps them.', blades: [at(0, 1, 2.1, 0.2)], rot: 4.2, dmg: 2, kb: 1.2, cd: 0.42, scale: (w, me) => { me.n = 1 + Math.floor(w.rnd() * 6); return me.n }, on: (w, me, foe) => { w.ev.push(['dice', me.n, foe.x, foe.y]); if (me.n === 6) w.push(me, foe, w.angTo(me), 8); if (me.n === 1) w.heal(foe, 2) } },
  ghost: { name: 'Ghost Blade', r: 3, kind: 'Blade', text: 'Fades out every few seconds. Can’t be parried and cuts through armor.', blades: [at(0, 1, 2.3, 0.14)], rot: 4.6, dmg: 4.6, kb: 1.6, cd: 0.42, noParry: true, fx: { pierce: true }, tick: (w, me, _f, dt) => { if (every(me, dt, 3.6)) { me.ghost = Math.max(me.ghost, 1); w.ev.push(['ghost', me.i]) } } },

  // ---- heavy ----
  hammer: { name: 'Sledgehammer', r: 0, kind: 'Heavy', text: 'Slow, with the biggest swing-knockback of any blade.', blades: [at(0, 1, 1.7, 0.1), plate(0, 1.85, 0.4, 0.26)], rot: 2.7, dmg: 5.5, kb: 9.5, cd: 0.6 },
  flail: {
    name: 'Flail', r: 0, kind: 'Heavy', text: 'A spiked ball on a chain. The faster it whips round, the harder it lands.', blades: [], rot: 4.2, dmg: 1.25, kb: 0.95, cd: 0.4,
    tick: (w, me) => { if (!me.t2) { me.t2 = 1e9; w.shoot(me, 'flail', me.a, 6, { r: 0.46, life: 1e9, solid: false }) } },
    ent: (w, me, foe, e, dt) => {
      if (me.out || me.hp <= 0) { e.life = 0; return }
      const max = 2.35 * me.reach, dx = e.x - me.x, dy = e.y - me.y, d = Math.hypot(dx, dy) || 1e-6, nx = dx / d, ny = dy / d
      const want = 4.2 * me.s.rot * (me.haste > 0 ? 1.6 : 1) * (1 - me.chill) * me.wd * max, tv = (e.vx - me.vx) * -ny + (e.vy - me.vy) * nx
      const f = (want - tv) * 5 * dt * (me.stun > 0 ? 0 : 1)
      e.vx += -ny * f; e.vy += nx * f
      if (d > max) { const vn = (e.vx - me.vx) * nx + (e.vy - me.vy) * ny; if (vn > 0) { e.vx -= vn * nx; e.vy -= vn * ny } e.x = me.x + nx * max; e.y = me.y + ny * max } else { e.vx += nx * 14 * dt; e.vy += ny * 14 * dt }
      e.x += e.vx * dt; e.y += e.vy * dt
      e.a = Math.atan2(dy, dx); me.a = e.a
      if (e.cd <= 0 && foe.ghost <= 0 && !foe.out && foe.z < 1 && Math.hypot(foe.x - e.x, foe.y - e.y) < e.r + foe.size) {
        const v = Math.min(16, Math.hypot(e.vx - foe.vx, e.vy - foe.vy)), ang = Math.atan2(foe.y - e.y, foe.x - e.x)
        e.cd = 0.42
        const n = w.strike(me, foe, 1 + v * 0.55, 1 + v * 0.42, ang)
        w.ev.push(['cut', e.x, e.y, n])
        me.wd *= -1; e.vx = -Math.cos(ang) * v * 0.6 + me.vx; e.vy = -Math.sin(ang) * v * 0.6 + me.vy
      }
    },
  },
  glove: {
    name: 'Spring Glove', r: 1, kind: 'Heavy', text: 'A boxing glove on a spring. Little damage, sends them flying.', blades: [at(0, 1, 1.5, 0.3)], aimed: true, noParry: true, rot: 4.5, dmg: 0, kb: 0, cd: 0,
    live: (t) => [at(0, 1, t.n > 0 ? 3 : 1.5, 0.34)],
    tick: (w, me, foe, dt) => {
      const off = w.aim(me, 4.5, dt), d = w.dist(me)
      me.t1 -= dt * me.s.rot
      if (me.n > 0) me.n = Math.max(0, me.n - dt)
      if (me.t1 <= 0 && d < 2.1 + 0.95 * me.reach && off < 0.3) { me.t1 = 2; me.n = 0.18; w.strike(me, foe, 3.4, 12.5, w.angTo(me)); w.push(null, me, w.angTo(me) + Math.PI, 2.5); w.ev.push(['punch', me.i, foe.x, foe.y]) }
    },
  },
  drill: {
    name: 'Ram Drill', r: 1, kind: 'Heavy', text: 'Points at them and pushes. Damage grows with your own speed and ignores armor.', blades: [at(0, 1, 1.95, 0.26)], aimed: true, rot: 5, dmg: 0.55, kb: 1.6, cd: 0.34, fx: { pierce: true },
    scale: (_w, me) => 1 + Math.hypot(me.vx, me.vy) * 0.62,
    tick: (w, me, _f, dt) => { if (w.aim(me, 5, dt) < 0.35) { me.vx += Math.cos(me.a) * 4 * dt; me.vy += Math.sin(me.a) * 4 * dt } },
  },
  anchor: {
    name: 'Ship Anchor', r: 2, kind: 'Heavy', text: 'Very hard to push. Slams the bowl every few seconds.', blades: [at(0, 1, 1.75, 0.16), plate(0, 1.75, 0.5, 0.14)], rot: 2.6, dmg: 5, kb: 4, cd: 0.55,
    tick: (w, me, foe, dt) => { if (every(me, dt, 3)) { w.ev.push(['slam', me.x, me.y, 3]); if (w.dist(me) < 4 && foe.z < 0.6) w.strike(me, foe, 5, 5, w.angTo(me)) } },
  },
  jet: {
    name: 'Rocket Pack', r: 2, kind: 'Heavy', text: 'Fires you at them every two seconds and leaves the ground burning.', blades: [at(0, 1, 1.45, 0.4)], aimed: true, rot: 6, dmg: 3.6, kb: 3.6, cd: 0.5,
    tick: (w, me, foe, dt) => {
      w.aim(me, 6, dt)
      if (every(me, dt, 2.1)) { const [x, y] = lead(foe, 0.25); const a = Math.atan2(y - me.y, x - me.x); me.vx = me.vx * 0.4 + Math.cos(a) * 7.5; me.vy = me.vy * 0.4 + Math.sin(a) * 7.5; me.dashT = 0.4; me.n = 0.45; w.ev.push(['jet', me.i, me.x, me.y]) }
      if (me.n > 0) { const was = Math.floor(me.n / 0.09); me.n -= dt; if (Math.floor(me.n / 0.09) !== was) w.zone(me, 'fire', me.x, me.y, 0.65, 2.2, 5) }
    },
  },

  // ---- ranged ----
  bow: {
    name: 'Bow', r: 0, kind: 'Ranged', text: 'Shoots arrows. Every hit adds one more to the next shot.', blades: [plate(0, 1.3, 0.55, 0.06)], aimed: true, rot: 5, dmg: 0, kb: 0, cd: 0, shot: 'arrow',
    on: (_w, me) => { me.n = Math.min(4, me.n + 1) },
    tick: (w, me, foe, dt) => { w.aim(me, 5, dt); if (every(me, dt, 1.5)) { const [x, y] = lead(foe, w.dist(me) / 17), a = Math.atan2(y - me.y, x - me.x), n = 1 + me.n; for (let i = 0; i < n; i++) w.shoot(me, 'arrow', a + (i - (n - 1) / 2) * 0.17, 17, { r: 0.14, dmg: 3.4, kb: 1.3, life: 1.4 }); w.ev.push(['shoot', me.i]) } },
  },
  scatter: {
    name: 'Scattergun', r: 0, kind: 'Ranged', text: 'Seven pellets at once. Deadly up close, nothing from afar.', blades: [at(0, 1, 1.7, 0.2)], aimed: true, rot: 4, dmg: 0, kb: 0, cd: 0, shot: 'pellet',
    tick: (w, me, _f, dt) => { const off = w.aim(me, 4.5, dt); me.t1 -= dt * me.s.rot; if (me.t1 <= 0 && off < 0.4 && w.dist(me) < 5) { me.t1 = 1.7; for (let i = 0; i < 7; i++) w.shoot(me, 'pellet', me.a + (i - 3) * 0.1 + (w.rnd() - 0.5) * 0.07, 15 + w.rnd() * 4, { r: 0.12, dmg: 1.5, kb: 1.3, life: 0.3 }); w.push(null, me, me.a + Math.PI, 3); w.ev.push(['shoot', me.i]) } },
  },
  cannon: {
    name: 'Cannon', r: 1, kind: 'Ranged', text: 'One heavy ball at a time. Kicks both of you.', blades: [at(0, 1, 1.8, 0.28)], aimed: true, rot: 3, dmg: 0, kb: 0, cd: 0, shot: 'ball',
    tick: (w, me, foe, dt) => { w.aim(me, 3.5, dt); if (every(me, dt, 2.4)) { const [x, y] = lead(foe, w.dist(me) / 13), a = Math.atan2(y - me.y, x - me.x); w.shoot(me, 'ball', a, 13, { r: 0.42, dmg: 7.5, kb: 8.5, life: 2 }); w.push(null, me, a + Math.PI, 3.5); w.ev.push(['shoot', me.i]) } },
  },
  chakram: {
    name: 'Chakram', r: 1, kind: 'Ranged', text: 'Flies out, comes back, and cuts both ways.', blades: [], rot: 5, dmg: 0, kb: 0, cd: 0, shot: 'chakram',
    tick: (w, me, foe, dt) => { if (w.ents.some((e) => e.k === 'chakram' && e.o === me.i)) return; if (every(me, dt, 0.7)) { const [x, y] = lead(foe, w.dist(me) / 13); w.shoot(me, 'chakram', Math.atan2(y - me.y, x - me.x), 13, { r: 0.5, dmg: 4.6, kb: 2, life: 2.2, ret: true, again: 0.45 }); w.ev.push(['shoot', me.i]) } },
  },
  harpoon: {
    name: 'Harpoon', r: 2, kind: 'Ranged', text: 'Spears them, then reels them into you for a crash.', blades: [at(0, 1, 1.6, 0.12)], aimed: true, rot: 4, dmg: 0, kb: 0, cd: 0, shot: 'harpoon',
    on: (w, me, foe) => { me.n = 0.7; w.ev.push(['hook', me.i, foe.i]) },
    tick: (w, me, foe, dt) => {
      w.aim(me, 4.5, dt)
      if (me.n > 0) { me.n -= dt; const a = w.angTo(me), v = (34 * dt) / foe.s.mass; foe.vx -= Math.cos(a) * v; foe.vy -= Math.sin(a) * v; if (w.dist(me) < 2.35) { me.n = 0; w.strike(me, foe, 5, 4, a) } }
      else if (every(me, dt, 2.1)) { const [x, y] = lead(foe, w.dist(me) / 19), a = Math.atan2(y - me.y, x - me.x); w.shoot(me, 'harpoon', a, 19, { r: 0.18, dmg: 4, kb: 0, life: 1 }); w.ev.push(['shoot', me.i]) }
    },
  },
  bombs: {
    name: 'Bomb Lobber', r: 1, kind: 'Ranged', text: 'Lobs bombs at where they’re going. The blast throws them.', blades: [at(0, 1, 1.4, 0.3)], aimed: true, rot: 4, dmg: 0, kb: 0, cd: 0, shot: 'bomb',
    tick: (w, me, foe, dt) => { w.aim(me, 4, dt); if (every(me, dt, 1.9)) { const [x, y] = lead(foe, 0.55), d = Math.hypot(x - me.x, y - me.y), a = Math.atan2(y - me.y, x - me.x); w.shoot(me, 'bomb', a, d / 0.55, { r: 0.34, dmg: 13, kb: 8, boom: 2, arm: 0.72, vz: 7.2, z: 0.3, life: 3, solid: false }); w.ev.push(['shoot', me.i]) } },
  },
  laser: {
    name: 'Laser Cutter', r: 2, kind: 'Ranged', text: 'A long beam that sweeps after them. It turns slowly, so keep them in front.', blades: [at(0, 1, 1.6, 0.16)], aimed: true, rot: 1.3, dmg: 0, kb: 0, cd: 0,
    tick: (w, me, foe, dt) => {
      const off = w.aim(me, me.n ? 1.15 : 3.4, dt)
      if (every(me, dt, me.n ? 1.4 : 1.5)) me.n = me.n ? 0 : 1
      if (me.n && Math.sin(off) * w.dist(me) < 1.05 && off < 1.4) w.strike(me, foe, 9.5 * dt, 2.2 * dt, w.angTo(me), {}, 'shot')
    },
  },
  strike: {
    name: 'Flare Gun', r: 2, kind: 'Ranged', text: 'Calls four blasts in a line along the way they’re heading.', blades: [at(0, 1, 1.5, 0.14)], aimed: true, rot: 4, dmg: 0, kb: 0, cd: 0,
    tick: (w, me, foe, dt) => { w.aim(me, 4, dt); if (every(me, dt, 3)) { const a = Math.atan2(foe.vy, foe.vx); for (let i = 0; i < 4; i++) { const d = i * 1.7 + 0.5; w.zone(me, 'mark', foe.x + Math.cos(a) * d, foe.y + Math.sin(a) * d, 1.25, 9, 0, { arm: 0.55 + i * 0.16, boom: 1.35, dmg: 9, kb: 5 }) } w.ev.push(['shoot', me.i]) } },
  },

  // ---- traps ----
  venom: { name: 'Venom Tank', r: 0, kind: 'Trap', text: 'Leaks a line of poison everywhere you go.', blades: [at(180, 1, 1.35, 0.3)], rot: 2, dmg: 1.5, kb: 1, cd: 0.6, tick: (w, me, _f, dt) => { if (every(me, dt, 0.17)) w.zone(me, 'poison', me.x, me.y, 0.62, 4.2, 5.5) } },
  mines: { name: 'Mine Layer', r: 1, kind: 'Trap', text: 'Drops mines behind you that blow up on touch.', blades: [at(180, 1, 1.45, 0.3)], rot: 2, dmg: 1.5, kb: 1, cd: 0.6, tick: (w, me, _f, dt) => { if (every(me, dt, 1.25) && w.ents.filter((e) => e.k === 'mine' && e.o === me.i).length < 9) w.shoot(me, 'mine', 0, 0, { x: me.x, y: me.y, r: 0.4, life: 11, arm: 0.45, boom: 1.2, dmg: 6.5, kb: 6 }) } },
  glue: { name: 'Glue Gun', r: 1, kind: 'Trap', text: 'Spits glue puddles that slow, weaken dashes and burn a little.', blades: [at(0, 1, 1.5, 0.24)], aimed: true, rot: 4, dmg: 0, kb: 0, cd: 0, tick: (w, me, foe, dt) => { w.aim(me, 4, dt); if (every(me, dt, 1.35)) { const [x, y] = lead(foe, 0.45); w.zone(me, 'glue', x, y, 1.35, 4, 7, { slow: 1 }); w.ev.push(['shoot', me.i]) } } },
  hole: { name: 'Black Hole', r: 3, kind: 'Trap', text: 'Opens a hole in the bowl that drags them in and crushes.', blades: [at(0, 1, 1.4, 0.2), at(120, 1, 1.4, 0.2), at(240, 1, 1.4, 0.2)], rot: 3, dmg: 1.5, kb: 1, cd: 0.5, tick: (w, me, foe, dt) => { if (every(me, dt, 3.6)) { const [x, y] = lead(foe, 0.5); w.zone(me, 'hole', x, y, 1.1, 2.3, 9, { pull: 3.6, kb: 26 }) } } },

  // ---- latch ----
  leech: {
    name: 'Leech Jaws', r: 1, kind: 'Latch', text: 'Bites on, hangs there and drinks their spin.', blades: [at(-14, 1, 1.6, 0.14), at(14, 1, 1.6, 0.14)], aimed: true, noParry: true, rot: 6, dmg: 0, kb: 0, cd: 0,
    tick: (w, me, foe, dt) => {
      w.aim(me, 6, dt); me.t1 -= dt
      if (me.n > 0) {
        me.n -= dt
        const a = w.angTo(me), gap = w.dist(me) - (me.size + foe.size)
        if (gap > 1.6 || foe.ghost > 0 || foe.guard > 0) { me.n = 0; return }
        const pull = gap * 60 * dt; me.vx += Math.cos(a) * pull; me.vy += Math.sin(a) * pull
        const mx = (me.vx + foe.vx) / 2, my = (me.vy + foe.vy) / 2, k = Math.min(1, 9 * dt)
        me.vx += (mx - me.vx) * k; me.vy += (my - me.vy) * k; foe.vx += (mx - foe.vx) * k; foe.vy += (my - foe.vy) * k
        me.held = 0.05
        const d = w.hurt(me, foe, 7.5 * me.s.weaponPw * dt, 'dot'); w.heal(me, d * 0.75)
        if (me.n <= 0) { w.push(me, foe, a, 4); me.t1 = 1.7 }
      }
    },
    touch: (w, me, foe) => { if (me.t1 <= 0 && me.n <= 0 && foe.ghost <= 0 && foe.guard <= 0) { me.n = 1.7; w.ev.push(['latch', me.i, foe.i]) } },
  },
  slinger: {
    name: 'Tow Claw', r: 3, kind: 'Latch', text: 'Grabs them, swings them round and lets go towards the rim.', blades: [at(-20, 1, 1.65, 0.16), at(20, 1, 1.65, 0.16)], aimed: true, noParry: true, rot: 6, dmg: 0, kb: 0, cd: 0,
    tick: (w, me, foe, dt) => {
      me.t1 -= dt
      if (me.n <= 0) { w.aim(me, 6, dt); return }
      me.n -= dt
      if (foe.ghost > 0 || foe.guard > 0 || foe.out) { me.n = 0; me.t1 = 2; return }
      me.a += 9 * me.wd * dt
      foe.x = me.x + Math.cos(me.a) * (me.size + foe.size + 0.25); foe.y = me.y + Math.sin(me.a) * (me.size + foe.size + 0.25)
      foe.vx = me.vx; foe.vy = me.vy; foe.held = 0.05; me.vx *= 1 - 2 * dt; me.vy *= 1 - 2 * dt
      const out = Math.atan2(foe.y, foe.x)
      if (me.n <= 0 || (me.n < 0.55 && Math.abs(angDiff(me.a, out)) < 0.3)) { me.n = 0; me.t1 = 2.6; foe.vx = 0; foe.vy = 0; w.strike(me, foe, 6, 13, out); w.ev.push(['throw', foe.x, foe.y, out]) }
    },
    touch: (w, me, foe) => { if (me.t1 <= 0 && me.n <= 0 && foe.ghost <= 0 && foe.guard <= 0) { me.n = 0.95; w.ev.push(['latch', me.i, foe.i]) } },
  },

  // ---- fields ----
  shield: { name: 'Tower Shield', r: 0, kind: 'Field', text: 'Sends shots back, shoves on contact and takes the edge off all damage.', blades: [plate(0, 1.45, 0.95, 0.13)], aimed: true, rot: 5, dmg: 3, kb: 3.6, cd: 0.7, reflects: true, parryKb: 2, tick: (w, me, _f, dt) => { w.aim(me, 5, dt) } },
  mirror: { name: 'Mirror Plates', r: 2, kind: 'Field', text: 'Three plates that bounce shots, and a quarter of every hit goes back.', blades: [plate(0, 1.35, 0.5, 0.1), plate(120, 1.35, 0.5, 0.1), plate(240, 1.35, 0.5, 0.1)], rot: 3.2, dmg: 2.6, kb: 3, cd: 0.45, reflects: true },
  torch: {
    name: 'Flamethrower', r: 1, kind: 'Field', text: 'Breathes fire in front. The burn keeps going for a moment.', blades: [at(0, 1, 1.5, 0.2)], aimed: true, rot: 3.4, dmg: 0, kb: 0, cd: 0,
    tick: (w, me, foe, dt) => { const off = w.aim(me, 3, dt); me.t1 -= dt; me.n = w.dist(me) < 4.6 * me.reach && off < 0.9 ? 1 : 0; if (me.n && off < 0.42) { w.strike(me, foe, 4 * dt, 0, 0, {}, 'shot'); if (me.t1 <= 0) { me.t1 = 0.3; w.status(me, foe, { burn: 2.6 }, me.s.weaponPw) } } },
  },
  tesla: { name: 'Tesla Coil', r: 1, kind: 'Field', text: 'Shocks anything close, with a short stun.', blades: [at(0, 1, 1.3, 0.2), at(180, 1, 1.3, 0.2)], rot: 3, dmg: 1, kb: 1, cd: 0.6, tick: (w, me, foe, dt) => { me.t1 -= dt * me.s.rot; if (me.t1 <= 0 && w.dist(me) < 4.3 * (0.6 + 0.4 * me.reach) && foe.ghost <= 0) { me.t1 = 1.15; w.ev.push(['zap', me.x, me.y, foe.x, foe.y]); w.strike(me, foe, 4, 0.6, w.angTo(me), { stun: 0.16 }, 'shot') } } },
  magnet: { name: 'Electromagnet', r: 1, kind: 'Field', text: 'Drags them in, then flips and blasts them away.', blades: [at(-35, 1, 1.45, 0.22), at(35, 1, 1.45, 0.22)], aimed: true, rot: 5, dmg: 0, kb: 0, cd: 0, noParry: true, tick: (w, me, foe, dt) => { w.aim(me, 5, dt); const d = w.dist(me), a = w.angTo(me); if (every(me, dt, 2.3)) { if (d < 4.4) { w.ev.push(['pulse', me.x, me.y, 4.4]); w.strike(me, foe, 5.5, 9.5, a) } } else if (d < 8 && foe.ghost <= 0) { const v = (9 * dt) / foe.s.mass; foe.vx -= Math.cos(a) * v; foe.vy -= Math.sin(a) * v } } },
  fan: { name: 'Storm Fan', r: 1, kind: 'Field', text: 'Blows them towards the rim and never stops. The wind stings.', blades: [plate(0, 1.4, 0.6, 0.14)], aimed: true, rot: 4, dmg: 0, kb: 0, cd: 0, tick: (w, me, foe, dt) => { const off = w.aim(me, 4, dt), d = w.dist(me); if (off < 0.6 && d < 6.5 && foe.ghost <= 0 && foe.guard <= 0) { const a = w.angTo(me), v = ((15 - d) * (0.6 + 0.4 * me.s.weaponPw) * me.s.kb * dt) / foe.s.mass; foe.vx += Math.cos(a) * v; foe.vy += Math.sin(a) * v; foe.loose = Math.max(foe.loose, 0.1); w.hurt(me, foe, 3.2 * me.s.weaponPw * dt, 'dot') } } },
  siphon: { name: 'Siphon', r: 2, kind: 'Field', text: 'Steals dash charge and special charge from anyone nearby.', blades: [at(0, 1, 1.35, 0.18), at(90, 1, 1.35, 0.18), at(180, 1, 1.35, 0.18), at(270, 1, 1.35, 0.18)], rot: 2.6, dmg: 1.6, kb: 1, cd: 0.5, tick: (w, me, foe, dt) => { me.n = 0; if (w.dist(me) < 3.6 * me.reach && foe.ghost <= 0) { me.n = 1; const d = Math.min(foe.dash, 0.35 * dt), m = Math.min(foe.meter, 0.07 * dt); foe.dash -= d; me.dash = Math.min(me.s.dashes, me.dash + d); foe.meter -= m; me.meter = Math.min(1, me.meter + m); const h = w.hurt(me, foe, 4 * me.s.weaponPw * dt, 'dot'); w.heal(me, h * 0.35) } } },
  clock: {
    name: 'Stopwatch', r: 3, kind: 'Field', text: 'Time crawls around you. Every six seconds, your spin jumps back to what it was.', blades: [at(0, 1, 1.95, 0.1), at(90, 1, 1.5, 0.12)], rot: 2.4, dmg: 4, kb: 1.6, cd: 0.5,
    tick: (w, me, foe, dt) => {
      if (w.dist(me) < 4.2 && foe.ghost <= 0) { foe.chill = Math.max(foe.chill, 0.32 * (1 - foe.s.resist)); foe.chillT = Math.max(foe.chillT, 0.1) }
      me.n += dt; if (me.n >= 0.5) { me.n = 0; me.hist.push(me.hp); if (me.hist.length > 7) me.hist.shift() }
      if (every(me, dt, 6)) { const was = me.hist[0] ?? me.hp; if (was > me.hp) { w.heal(me, Math.min(was - me.hp, 11 * Math.min(2.5, me.s.weaponPw))); w.ev.push(['rewind', me.i]) } }
    },
  },

  // ---- swarm ----
  moons: { name: 'Orbit Moons', r: 1, kind: 'Swarm', text: 'Three moons circle you, hitting and blocking shots.', blades: [0, 120, 240].map((d) => at(d, 2.35, 2.36, 0.33)), rot: 2.9, dmg: 3.4, kb: 2.2, cd: 0.35 },
  bats: { name: 'Bat Box', r: 2, kind: 'Swarm', text: 'Lets out bats that chase, bite and bring the spin back to you.', blades: [], rot: 3, dmg: 0, kb: 0, cd: 0, tick: (w, me, _f, dt) => { if (every(me, dt, 1.7) && w.ents.filter((e) => e.k === 'bat' && e.o === me.i).length < 4) w.shoot(me, 'bat', w.rnd() * 6.28, 6.4, { r: 0.28, dmg: 2.2, kb: 0.5, life: 7, home: 5, again: 0.9, hp: 2, fx: { heal: 0.7 } }) } },
  minis: { name: 'Mini Tops', r: 2, kind: 'Swarm', text: 'Launches little tops that ram them again and again.', blades: [at(0, 1, 1.35, 0.26), at(180, 1, 1.35, 0.26)], rot: 3, dmg: 1.2, kb: 1, cd: 0.6, tick: (w, me, _f, dt) => { if (every(me, dt, 2) && w.ents.filter((e) => e.k === 'mini' && e.o === me.i).length < 3) { w.shoot(me, 'mini', me.a, 9, { r: 0.42, dmg: 2.8, kb: 3, life: 9, home: 2.6, slope: 0.35, again: 0.6, hp: 3 }); w.ev.push(['shoot', me.i]) } } },
}
export const WEAPON_IDS = Object.keys(WEAPONS)
