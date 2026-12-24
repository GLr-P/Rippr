// Armor, tips, cores and chips.
import type { World, Top } from './sim.ts'
import type { Stats } from './stats.ts'

type R = 0 | 1 | 2 | 3
export const CLASSES = {
  speed: { name: 'Speed', text: 'Moves and swings faster', color: '#ffc400' },
  attack: { name: 'Attack', text: 'Hits harder', color: '#e5202b' },
  defense: { name: 'Defense', text: 'Takes less damage', color: '#1f5fd6' },
  knock: { name: 'Knockback', text: 'Pushes harder', color: '#ff6a13' },
  stamina: { name: 'Stamina', text: 'More spin to lose', color: '#12a150' },
  grip: { name: 'Grip', text: 'Hard to push out', color: '#6b4a2f' },
  spike: { name: 'Spike', text: 'Hurts whoever touches it', color: '#7a2bd0' },
  charge: { name: 'Charge', text: 'Dashes and special come back faster', color: '#00a7c4' },
} as const
export type Cls = keyof typeof CLASSES

export interface Armor { name: string; r: R; cls: Cls; text: string; s: Partial<Stats> }
const BASE: Record<Cls, Partial<Stats>> = {
  speed: { spd: 0.26, rot: 0.1, chg: 0.12, atk: 0.05 },
  attack: { atk: 0.14 },
  defense: { def: 0.16 },
  knock: { kb: 0.34, atk: 0.03 },
  stamina: { hpx: 0.15 },
  grip: { grip: 0.6, mass: 0.16, def: 0.05 },
  spike: { thorns: 0.2, def: 0.03 },
  charge: { chg: 0.38, start: 0.15 },
}
const TIER = [1, 1.12, 1.24, 1.36]
const armor = (name: string, cls: Cls, r: R, text: string, extra: Partial<Stats> = {}): Armor => {
  const s: Partial<Stats> = {}
  for (const [k, v] of Object.entries(BASE[cls])) s[k as keyof Stats] = v * TIER[r]
  for (const [k, v] of Object.entries(extra)) s[k as keyof Stats] = (s[k as keyof Stats] ?? 0) + (v as number)
  return { name, r, cls, text, s }
}
export const ARMORS: Record<string, Armor> = {
  fin: armor('Swift Fin', 'speed', 0, 'Thin fins that cut the air.'),
  dart: armor('Dart Ring', 'speed', 0, 'Lighter and quicker still, but easy to push.', { spd: 0.08, mass: -0.06 }),
  turbine: armor('Turbine', 'speed', 1, 'Your weapon turns faster too.', { rot: 0.08 }),
  comet: armor('Comet Band', 'speed', 2, 'Dashes hit much harder.', { ram: 0.8 }),
  mach: armor('Mach Halo', 'speed', 3, 'Bouncing off the rim throws you back faster and gives dash charge.', { kick: 0.9, ram: 0.3 }),

  edge: armor('Notched Edge', 'attack', 0, 'Teeth all the way round.'),
  razor: armor('Razor Wheel', 'attack', 0, 'More damage, less protection.', { atk: 0.07, def: -0.06 }),
  raptor: armor('Raptor Claws', 'attack', 1, 'Now and then a hit does double.', { crit: 0.07 }),
  war: armor('War Crown', 'attack', 2, 'Hits in a row get stronger.', { combo: 0.02 }),
  dragon: armor('Dragon Jaw', 'attack', 3, 'Much stronger when you’re almost out of spin.', { last: 0.3 }),

  plate: armor('Steel Plate', 'defense', 0, 'Simple and thick.'),
  brick: armor('Brickwork', 'defense', 0, 'Heavier, slower to push and to move.', { def: 0.04, mass: 0.1, spd: -0.05 }),
  turtle: armor('Turtle Shell', 'defense', 1, 'Shots do less.', { shot: 0.25 }),
  vault: armor('Bank Vault', 'defense', 2, 'Takes a little off every single hit.', { plate: 0.5 }),
  titan: armor('Titan Wall', 'defense', 3, 'Poison, fire, cold and stuns wear off sooner.', { resist: 0.4, plate: 0.3 }),

  ram: armor('Ram Horns', 'knock', 0, 'Two blunt horns.'),
  bumper: armor('Rubber Bumper', 'knock', 0, 'Bounces off everything harder.', { bounce: 0.22 }),
  maul: armor('Maul Ring', 'knock', 1, 'Heavier, so you win the shove.', { mass: 0.12 }),
  quake: armor('Quake Wheel', 'knock', 2, 'Bumps sometimes stun.', { jolt: 0.18 }),
  meteor: armor('Meteor Rim', 'knock', 3, 'Heavy, and dashes hit much harder.', { mass: 0.14, ram: 0.7 }),

  loop: armor('Wide Loop', 'stamina', 0, 'Weight on the outside keeps it spinning.'),
  drum: armor('Barrel Drum', 'stamina', 0, 'More spin, a little slower.', { hpx: 0.05, spd: -0.05 }),
  flywheel: armor('Heavy Flywheel', 'stamina', 1, 'Slowly winds itself back up.', { regen: 0.0022 }),
  lotus: armor('Steel Lotus', 'stamina', 2, 'A bit of all the damage you do comes back as spin.', { leech: 0.07 }),
  eternal: armor('Endless Coil', 'stamina', 3, 'Loses half as much in overtime and winds itself up.', { long: 0.5, regen: 0.0025 }),

  tread: armor('Tank Tread', 'grip', 0, 'Rubber blocks that hold on.'),
  boot: armor('Work Boot', 'grip', 0, 'Not quite as sticky, but tougher.', { grip: -0.15, hpx: 0.05 }),
  clamp: armor('Clamp Ring', 'grip', 1, 'Effects wear off sooner.', { resist: 0.3 }),
  bedrock: armor('Bedrock', 'grip', 2, 'Very heavy.', { mass: 0.2, def: 0.05 }),
  root: armor('Iron Root', 'grip', 3, 'Survives being thrown out once per fight.', { edge: 1 }),

  thorn: armor('Thorn Ring', 'spike', 0, 'Short spikes all round.'),
  cactus: armor('Cactus', 'spike', 0, 'More spikes, thinner walls.', { thorns: 0.1, def: -0.05 }),
  urchin: armor('Sea Urchin', 'spike', 1, 'Parries hurt them too.', { parry: 1.6 }),
  iron: armor('Iron Maiden', 'spike', 2, 'Takes a little off every hit.', { plate: 0.45, thorns: 0.05 }),
  hydra: armor('Hydra Spine', 'spike', 3, 'Heals from every bit of damage it does, spikes included.', { leech: 0.08, thorns: 0.06 }),

  coil: armor('Copper Coil', 'charge', 0, 'Everything recharges faster.'),
  spark: armor('Spark Plug', 'charge', 0, 'Starts the fight with a lot of special charge.', { start: 0.3, chg: -0.06 }),
  dynamo: armor('Dynamo', 'charge', 1, 'Room for one more dash.', { dashes: 1 }),
  reactor: armor('Reactor', 'charge', 2, 'Stronger specials.', { corex: 0.3 }),
  storm: armor('Storm Cage', 'charge', 3, 'Another dash, and bumps sometimes stun.', { dashes: 1, jolt: 0.15 }),
}

// ---- tips: how the top moves ----

export interface Tip {
  name: string; r: R; text: string
  power: number; drag: number
  s?: Partial<Stats>
  drive(w: World, t: Top, f: Top, want: { x: number; y: number }, dt: number): void
}
type V = { x: number; y: number }
const add = (v: V, x: number, y: number, k: number) => { const d = Math.hypot(x, y) || 1e-6; v.x += (x / d) * k; v.y += (y / d) * k }
const seek = (t: Top, f: Top, v: V, k: number, lead = 0.25) => add(v, f.x + f.vx * lead - t.x, f.y + f.vy * lead - t.y, k)
/** Laps stop speeding up here. Without a limit a top swings out to the rim and stays there. */
const LAP = 11
const ring = (t: Top, v: V, r: number, k: number) => { const d = Math.hypot(t.x, t.y) || 1e-6; const along = ((-t.y * t.vx + t.x * t.vy) / d) * t.spin, go = Math.max(0, 1 - Math.max(0, along) / LAP); v.x += (-t.y / d) * t.spin * k * go; v.y += (t.x / d) * t.spin * k * go; add(v, t.x, t.y, k * Math.max(-1, Math.min(1, (r - d) / 2))) }
const roam = (w: World, t: Top, v: V, k: number, dt: number) => { t.tipT -= dt; if (t.tipT <= 0) { t.tipT = 0.5 + w.rnd() * 0.8; t.tipN = -w.rnd() * 6.28 } v.x += Math.cos(t.tipN) * k; v.y += Math.sin(t.tipN) * k }

export const TIPS: Record<string, Tip> = {
  ball: { name: 'Ball', r: 0, text: 'A bit of everything. Drifts towards them.', power: 9, drag: 0.42, s: { hpx: 0.03 }, drive: (w, t, f, v, dt) => { seek(t, f, v, 0.6); roam(w, t, v, 0.5, dt) } },
  flat: { name: 'Flat', r: 0, text: 'Fast and wild all over the bowl.', power: 15, drag: 0.45, s: { atk: 0.05, kb: 0.1 }, drive: (w, t, f, v, dt) => { roam(w, t, v, 0.8, dt); seek(t, f, v, 0.45) } },
  point: { name: 'Needle', r: 0, text: 'Holds the middle and saves its spin.', power: 8, drag: 0.8, s: { hpx: 0.08, grip: 0.1 }, drive: (_w, t, f, v) => { add(v, -t.x, -t.y, Math.min(1, Math.hypot(t.x, t.y) / 2)); seek(t, f, v, 0.25) } },
  hunter: { name: 'Hunter', r: 1, text: 'Goes straight for them, always.', power: 13, drag: 0.55, drive: (_w, t, f, v) => seek(t, f, v, 1, 0.3) },
  orbit: { name: 'Orbit', r: 0, text: 'Runs a short lap, then cuts across at them.', power: 12, drag: 0.4, s: { kb: 0.06 }, drive: (_w, t, f, v, dt) => { t.tipT = (t.tipT + dt) % 2.6; if (t.tipT < 1.2) { ring(t, v, 3.6, 0.9); seek(t, f, v, 0.2) } else seek(t, f, v, 1.1) } },
  rubber: { name: 'Rubber', r: 1, text: 'The strongest push, but it wears down spin.', power: 19, drag: 0.85, s: { hpx: -0.09, kb: 0.05 }, drive: (w, t, f, v, dt) => { seek(t, f, v, 0.75); roam(w, t, v, 0.4, dt) } },
  dodger: { name: 'Dodger', r: 1, text: 'Keeps its distance. Good with anything that shoots.', power: 12, drag: 0.5, drive: (_w, t, f, v) => { const d = Math.hypot(f.x - t.x, f.y - t.y); if (d < 5) seek(t, f, v, -0.9, 0.2); ring(t, v, 4, 0.5) } },
  pogo: { name: 'Pogo', r: 2, text: 'Hops every few seconds and lands with a thump.', power: 10, drag: 0.45, drive: (_w, t, f, v, dt) => { seek(t, f, v, 0.8); t.tipT -= dt; if (t.tipT <= 0 && t.z <= 0 && Math.hypot(t.x, t.y) < 5.6) { t.tipT = 2.4; t.vz = 9.5; t.tipN = 1 } } },
  slick: { name: 'Slick', r: 1, text: 'Hardly slows down. Long sweeping curves.', power: 8, drag: 0.12, s: { ram: 0.1 }, drive: (_w, t, f, v) => { seek(t, f, v, 0.7); ring(t, v, 3.2, 0.35) } },
  gear: { name: 'Gear Rail', r: 2, text: 'Catches the rim and shoots across at them.', power: 11, drag: 0.4, s: { grip: 0.25 }, drive: (w, t, f, v, dt) => { t.tipT -= dt; const d = Math.hypot(t.x, t.y); if (d > w.arena.R - 2.2 && t.tipT <= 0) { t.tipT = 1.5; const a = Math.atan2(f.y - t.y, f.x - t.x); t.vx = Math.cos(a) * 12; t.vy = Math.sin(a) * 12; t.dashT = 0.35; w.ev.push(['rail', t.i, t.x, t.y]) } if (t.tipT <= 0) ring(t, v, w.arena.R, 1); else seek(t, f, v, 0.7) } },
  wide: { name: 'Wide Base', r: 0, text: 'Slow and very hard to move.', power: 8, drag: 0.7, s: { mass: 0.16, grip: 0.25, hpx: 0.05 }, drive: (_w, t, f, v) => { seek(t, f, v, 0.8); add(v, -t.x, -t.y, 0.3) } },
  zigzag: { name: 'Zigzag', r: 1, text: 'Changes direction all the time. Hard to hit.', power: 17, drag: 0.7, s: { shot: 0.12 }, drive: (_w, t, f, v, dt) => { t.tipT -= dt; if (t.tipT <= 0) { t.tipT = 0.55; t.tipN = t.tipN === -1 ? 0 : -1 } const a = Math.atan2(f.y - t.y, f.x - t.x) + (t.tipN === -1 ? 0.95 : -0.95); v.x += Math.cos(a); v.y += Math.sin(a) } },
  spring: { name: 'Spring', r: 1, text: 'Bounces off them and the rim with extra force.', power: 11, drag: 0.4, s: { bounce: 0.15, kick: 0.45 }, drive: (_w, t, f, v) => seek(t, f, v, 0.85) },
  claw: { name: 'Claw', r: 2, text: 'Digs in when they come close and gets heavy.', power: 11, drag: 0.5, s: { grip: 0.3, def: 0.05 }, drive: (w, t, f, v) => { const d = w.dist(t); seek(t, f, v, d < 3 ? 1.2 : 0.7); if (d < 2.8 && t.dashT <= 0) { t.vx *= 0.992; t.vy *= 0.992 } } },
  spiral: { name: 'Spiral', r: 2, text: 'Winds in and out, crossing the middle at speed.', power: 14, drag: 0.35, drive: (w, t, f, v) => { ring(t, v, 3.2 + 2.7 * Math.sin(w.t * 1.7), 1); seek(t, f, v, 0.4) } },
  lunge: { name: 'Stutter', r: 3, text: 'Waits, then lunges at them. Lunges count as dashes.', power: 9, drag: 0.7, s: { ram: 0.1 }, drive: (_w, t, f, v, dt) => { t.tipT -= dt; if (t.tipT <= 0) { t.tipT = 2.1; const a = Math.atan2(f.y + f.vy * 0.25 - t.y, f.x + f.vx * 0.25 - t.x); t.vx = t.vx * 0.3 + Math.cos(a) * 9.5; t.vy = t.vy * 0.3 + Math.sin(a) * 9.5; t.dashT = 0.4 } seek(t, f, v, 0.5) } },
}

// ---- cores: the special on the button ----

export interface Core { name: string; r: R; special: string; text: string; use: 'near' | 'any' | 'hurt'; s?: Partial<Stats>; go(w: World, me: Top, foe: Top, pw: number): void }
export const CORES: Record<string, Core> = {
  over: { name: 'Overdrive', r: 0, special: 'Overdrive', text: 'Moves and swings much faster for five seconds, with all dashes back.', use: 'any', go: (_w, me, _f, pw) => { me.haste = 5 * (0.5 + 0.5 * pw); me.dash = me.s.dashes; me.first = true; _w.heal(me, me.max * 0.05 * pw) } },
  quake: { name: 'Quake', r: 0, special: 'Shockwave', text: 'A shockwave that throws anything close.', use: 'near', go: (w, me, foe, _pw) => { w.ev.push(['slam', me.x, me.y, 5]); if (w.dist(me) < 5.5) w.strike(me, foe, 9, 14, w.angTo(me), {}, 'core') } },
  guard: { name: 'Bastion', r: 0, special: 'Iron skin', text: 'Nothing gets through for two seconds, and some spin comes back.', use: 'near', go: (w, me, _f, pw) => { me.guard = 1.5 * (0.5 + 0.5 * pw); me.poison = me.bleed = 0; me.burnT = 0; w.heal(me, me.max * 0.025 * pw) } },
  second: { name: 'Second Wind', r: 0, special: 'Rewind', text: 'Winds back a good part of your lost spin.', use: 'hurt', go: (w, me, _f, pw) => { w.heal(me, (me.max - me.hp) * 0.16 * pw + me.max * 0.07 * pw) } },
  blink: { name: 'Blink', r: 1, special: 'Blink strike', text: 'Appear behind them and ram.', use: 'any', go: (w, me, foe) => { const a = Math.atan2(foe.vy, foe.vx) + Math.PI; let x = foe.x + Math.cos(a) * 2.6, y = foe.y + Math.sin(a) * 2.6; const d = Math.hypot(x, y), m = w.arena.R - 2; if (d > m) { x *= m / d; y *= m / d } w.ev.push(['blink', me.x, me.y, x, y]); me.x = x; me.y = y; const b = w.angTo(me); me.vx = foe.vx + Math.cos(b) * 12; me.vy = foe.vy + Math.sin(b) * 12; me.dashT = 0.5; w.strike(me, foe, 7, 5, b, {}, 'core') } },
  giant: { name: 'Titan', r: 2, special: 'Grow', text: 'Half again as big and heavy, for five seconds.', use: 'near', go: (w, me, _f, pw) => { me.size = 1.5; me.sizeT = 5.5 * (0.6 + 0.4 * pw); w.heal(me, me.max * 0.08 * pw) } },
  vortex: { name: 'Vortex', r: 1, special: 'Vortex', text: 'Opens a whirlpool under you that drags them in.', use: 'any', go: (w, me) => { w.zone(me, 'hole', me.x, me.y, 1.7, 2.6, 6 * me.s.corePw / Math.max(0.3, me.s.weaponPw), { pull: 8, kb: 30 / Math.max(0.3, me.s.weaponPw) }) } },
  meteor: { name: 'Skyfall', r: 2, special: 'Skyfall', text: 'Jump up and come down on their heads.', use: 'any', go: (w, me, foe) => { me.vz = 11.5; const T = 0.86; me.vx = (foe.x + foe.vx * T * 0.6 - me.x) / T; me.vy = (foe.y + foe.vy * T * 0.6 - me.y) / T; me.tipN = 0; w.zone(me, 'mark', foe.x + foe.vx * T * 0.6, foe.y + foe.vy * T * 0.6, 2.3, 9, 0, { arm: T, boom: 2.8, dmg: 20 * me.s.corePw / me.s.weaponPw, kb: 11 }) } },
  phantom: { name: 'Phantom', r: 1, special: 'Vanish', text: 'Pass through everything for a moment, then hit harder.', use: 'near', go: (w, me, _f, pw) => { me.ghost = 1.3 * (0.5 + 0.5 * pw); me.dash = Math.min(me.s.dashes, me.dash + 1); me.first = true; w.heal(me, me.max * 0.05 * pw) } },
  nova: { name: 'Static Nova', r: 1, special: 'Stun', text: 'Knocks their motor out for a moment.', use: 'near', go: (w, me, foe) => { w.ev.push(['pulse', me.x, me.y, 6]); if (w.dist(me) < 6.5) { w.strike(me, foe, 7, 1, w.angTo(me), { stun: 1.1 }, 'core') } } },
  clones: { name: 'Double', r: 3, special: 'Clones', text: 'Three little copies of you join in.', use: 'any', go: (w, me) => { for (let i = 0; i < 3; i++) w.shoot(me, 'mini', i * 2.1, 9, { r: 0.5, dmg: 3.4 * me.s.corePw / me.s.weaponPw, kb: 4, life: 7, home: 3.2, slope: 0.35, again: 0.55, hp: 5 }) } },
  toxic: { name: 'Blight', r: 1, special: 'Poison burst', text: 'A cloud of poison all around you.', use: 'near', go: (w, me, foe, pw) => { w.ev.push(['pulse', me.x, me.y, 4]); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; w.zone(me, 'poison', me.x + Math.cos(a) * 2.4, me.y + Math.sin(a) * 2.4, 1.1, 4, 5 * pw / Math.max(0.3, me.s.weaponPw)) } if (w.dist(me) < 4.5) w.status(me, foe, { poison: 5 }, pw) } },
  freeze: { name: 'Deep Freeze', r: 2, special: 'Freeze', text: 'Freezes them solid where they are.', use: 'any', go: (w, me, foe) => { if (w.dist(me) < 9) { w.stun(foe, 1.5); foe.vx *= 0.15; foe.vy *= 0.15; w.strike(me, foe, 4, 0, 0, { chill: 0.4 }, 'core'); w.ev.push(['freeze', foe.i]) } } },
  barrage: { name: 'Shrapnel', r: 1, special: 'Shrapnel', text: 'Fires sixteen spikes in every direction.', use: 'near', go: (w, me) => { for (let i = 0; i < 16; i++) w.shoot(me, 'arrow', me.a + (i * Math.PI) / 8, 15, { r: 0.16, dmg: 4.6 * me.s.corePw / me.s.weaponPw, kb: 2.6, life: 1.1, pierce: false }) } },
  tether: { name: 'Ball and Chain', r: 2, special: 'Throw', text: 'Yanks them towards you and hurls them past.', use: 'any', go: (w, me, foe) => { const a = w.angTo(me); w.ev.push(['hook', me.i, foe.i]); if (foe.ghost > 0 || foe.guard > 0) return; w.strike(me, foe, 7, 0, 0, {}, 'core'); const v = 15 / foe.s.mass; foe.vx = -Math.cos(a + 0.24) * v; foe.vy = -Math.sin(a + 0.24) * v; foe.loose = 1 } },
  blood: { name: 'Blood Pact', r: 3, special: 'Drain', text: 'Rips spin out of them and gives it to you.', use: 'any', go: (w, me, foe) => { w.ev.push(['zap', foe.x, foe.y, me.x, me.y]); if (w.dist(me) < 9) { const d = w.strike(me, foe, 9, 0, 0, {}, 'core'); w.heal(me, d) } } },
}

// ---- chips: small passive tricks, two at a time ----

export interface Chip { name: string; r: R; text: string; s: Partial<Stats> }
export const CHIPS: Record<string, Chip> = {
  opener: { name: 'First Word', r: 0, text: 'Your first hit does four times the damage.', s: { opener: 3 } },
  last: { name: 'Cornered', r: 0, text: '+40% damage below a third of your spin.', s: { last: 0.4 } },
  crit: { name: 'Loaded Die', r: 1, text: 'One hit in nine does double.', s: { crit: 0.11 } },
  straw: { name: 'Straw', r: 1, text: 'Heals you for 9% of the damage you do.', s: { leech: 0.09 } },
  burr: { name: 'Burr', r: 0, text: 'Sends back 14% of hits.', s: { thorns: 0.14 } },
  winder: { name: 'Little Winder', r: 1, text: 'Winds you up slowly all fight.', s: { regen: 0.003 } },
  rail: { name: 'Rail Rider', r: 0, text: 'The rim throws you back faster and gives dash charge.', s: { kick: 1, grip: 0.25, def: 0.04 } },
  counter: { name: 'Counter', r: 1, text: 'Every parry hurts them.', s: { parry: 0.9 } },
  ramp: { name: 'Ram Plate', r: 0, text: 'Dashes hit much harder.', s: { ram: 1 } },
  spare: { name: 'Spare Spin', r: 3, text: 'Once per fight, get back up with a little spin.', s: { spare: 0.09 } },
  gasket: { name: 'Gasket', r: 1, text: 'Poison, fire, cold and stuns are cut in half.', s: { resist: 0.5, hpx: 0.03 } },
  deflect: { name: 'Deflector', r: 1, text: 'Shots and bombs do 30% less.', s: { shot: 0.3, def: 0.03 } },
  rhythm: { name: 'Rhythm', r: 2, text: 'Each hit in a row does 2.5% more, up to 25%.', s: { combo: 0.025 } },
  wire: { name: 'Loose Wire', r: 2, text: 'One bump in five stuns them.', s: { jolt: 0.2 } },
  hot: { name: 'Hot Rubber', r: 1, text: 'Dashes leave fire behind.', s: { skid: 1 } },
  charged: { name: 'Charged', r: 0, text: 'Start with half your special ready.', s: { start: 0.5, chg: 0.05 } },
  tank: { name: 'Extra Tank', r: 2, text: 'Room for a fourth dash, and all of them refill faster.', s: { dashes: 1, chg: 0.12 } },
  lead: { name: 'Lead Weight', r: 0, text: 'Heavier. Harder to push, a bit slower.', s: { mass: 0.18, spd: -0.05, def: 0.02 } },
  hollow: { name: 'Hollow Shell', r: 0, text: 'Lighter, quicker, and dashes come back faster.', s: { spd: 0.28, mass: -0.03, chg: 0.12, rot: 0.05 } },
  swing: { name: 'Big Swing', r: 2, text: 'Your weapon reaches further.', s: { reach: 0.3, rot: 0.06 } },
  oil: { name: 'Bearing Oil', r: 1, text: 'Your weapon turns and reloads faster.', s: { rot: 0.09 } },
  paint: { name: 'Wet Paint', r: 0, text: 'Everything you do pushes harder.', s: { kb: 0.22 } },
  haul: { name: 'Long Haul', r: 0, text: 'More spin, and overtime costs you less.', s: { hpx: 0.06, long: 0.4 } },
  cliff: { name: 'Cliffhanger', r: 3, text: 'Once per fight, bounce back instead of going out.', s: { edge: 1, def: 0.03 } },
  amp: { name: 'Amplifier', r: 2, text: 'Your special is much stronger.', s: { corex: 0.35, chg: 0.06 } },
  magpie: { name: 'Magpie', r: 1, text: '+25% coins from every win. Does nothing in the fight.', s: { coins: 0.25 } },
}
