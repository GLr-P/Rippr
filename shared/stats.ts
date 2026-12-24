// Turns a build (items, levels, upgrades) into the numbers the engine uses.
import { WEAPONS } from './weapons.ts'
import { ARMORS, TIPS, CORES, CHIPS } from './gear.ts'
import { POWER } from './balance.ts'

export interface Stats {
  hp: number; atk: number; def: number; spd: number; kb: number; mass: number; grip: number; chg: number; rot: number
  /** Extra spin as a share of the base. */
  hpx: number
  /** Special tricks from armor and chips; 0 means off. */
  thorns: number; leech: number; crit: number; opener: number; last: number; kick: number; parry: number; ram: number; regen: number; resist: number
  plate: number; shot: number; combo: number; jolt: number; skid: number; start: number; dashes: number; reach: number; long: number; edge: number; spare: number
  bounce: number; coins: number; corex: number
  weaponPw: number; corePw: number; tipPw: number
}

export interface Look { frame: string; skin: string; emblem: string; trail: string; aura: string }
export interface Loadout {
  w: string; a: string; t: string; c: string; m: [string, string]
  /** Levels in the same order: weapon, armor, tip, core, chip, chip. */
  lv: number[]
  look: Look
  /** Workshop upgrades or an opponent's boost, as multipliers. */
  up?: { hp?: number; atk?: number; def?: number; chg?: number; kb?: number; spd?: number }
}

export const BASE_HP = 122
export const MAX_LEVEL = 10
export const weaponLv = (l: number) => 1 + 0.07 * (l - 1)
export const gearLv = (l: number) => 1 + 0.09 * (l - 1)
/** Every level of anything you wear also adds a little spin. */
export const HP_PER_LEVEL = 0.012

const weaponGives: Record<string, Partial<Stats>> = {
  shield: { def: 0.03 }, mirror: { thorns: 0.24, def: 0.03 }, anchor: { mass: 0.25, grip: 0.3 },
  leech: { spd: 0.08 }, slinger: { spd: 0.08 }, glove: { mass: 0.06 }, clock: { def: 0.05 },
}

export function statsOf(l: Loadout): Stats {
  const s: Stats = {
    hp: 0, atk: 1, def: 0, spd: 1, kb: 1, mass: 1, grip: 1, chg: 1, rot: 1, hpx: 0,
    thorns: 0, leech: 0, crit: 0, opener: 0, last: 0, kick: 0, parry: 0, ram: 0, regen: 0, resist: 0, plate: 0, shot: 0, combo: 0, jolt: 0, skid: 0,
    start: 0, dashes: 3, reach: 0, long: 0, edge: 0, spare: 0, bounce: 0, coins: 0, corex: 0, weaponPw: 1, corePw: 1, tipPw: 1,
  }
  // Things that are on or off don't grow with levels.
  const flat = new Set(['dashes', 'edge', 'skid'])
  const give = (from: Partial<Stats> | undefined, k: number) => { for (const [n, v] of Object.entries(from ?? {})) s[n as keyof Stats] += (v as number) * (flat.has(n) || (v as number) < 0 ? 1 : k) }
  const [lw, la, lt, lc, l1, l2] = l.lv
  const p = (id: string) => POWER[id] ?? 1
  give(weaponGives[l.w], 1)
  give(ARMORS[l.a].s, gearLv(la) * p('a.' + l.a))
  give(TIPS[l.t].s, gearLv(lt))
  give(CORES[l.c].s, gearLv(lc))
  give(CHIPS[l.m[0]]?.s, gearLv(l1) * p('m.' + l.m[0]))
  if (l.m[1] !== l.m[0]) give(CHIPS[l.m[1]]?.s, gearLv(l2) * p('m.' + l.m[1]))
  void WEAPONS
  const levels = l.lv.reduce((a, b) => a + b - 1, 0)
  s.weaponPw = weaponLv(lw) * p('w.' + l.w)
  s.corePw = gearLv(lc) * p('c.' + l.c) * (1 + s.corex)
  s.tipPw = gearLv(lt)
  s.spd += (p('t.' + l.t) - 1) * 0.5 + 0.015 * (lt - 1)
  s.hpx += (p('t.' + l.t) - 1) * 0.5
  const u = l.up ?? {}
  s.hp = BASE_HP * (1 + s.hpx + HP_PER_LEVEL * levels) * (u.hp ?? 1)
  s.atk *= u.atk ?? 1; s.kb *= u.kb ?? 1; s.chg *= u.chg ?? 1; s.spd *= u.spd ?? 1
  s.def += u.def ?? 0
  s.crit = Math.min(0.6, s.crit); s.resist = Math.min(0.85, s.resist); s.shot = Math.min(0.75, s.shot); s.long = Math.min(0.6, s.long)
  s.jolt = Math.min(0.5, s.jolt); s.thorns = Math.min(0.8, s.thorns); s.start = Math.min(1, s.start); s.reach = Math.min(0.5, s.reach); s.bounce = Math.min(0.5, s.bounce)
  s.mass = Math.max(0.6, s.mass); s.def = Math.max(-0.3, s.def)
  return s
}
