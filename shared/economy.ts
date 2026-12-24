// Money, capsules, prices, upgrades and the save. Used by the game and by scripts/progress.mjs.
import { WEAPONS } from './weapons.ts'
import { ARMORS, TIPS, CORES, CHIPS } from './gear.ts'
import { FRAMES, SKINS, EMBLEMS, TRAILS, AURAS } from './looks.ts'
import type { Loadout } from './stats.ts'
import { MAX_LEVEL } from './stats.ts'
import { STAGES } from './campaign.ts'

/** Slot letters: gear w a t c m, looks f k e l u. An item's key is slot.id, such as w.sword. */
export const SLOTS = {
  w: { name: 'Weapon', all: WEAPONS }, a: { name: 'Armor', all: ARMORS }, t: { name: 'Tip', all: TIPS }, c: { name: 'Core', all: CORES }, m: { name: 'Chip', all: CHIPS },
  f: { name: 'Frame', all: FRAMES }, k: { name: 'Skin', all: SKINS }, e: { name: 'Emblem', all: EMBLEMS }, l: { name: 'Trail', all: TRAILS }, u: { name: 'Aura', all: AURAS },
} as const
export type Slot = keyof typeof SLOTS
export const GEAR: Slot[] = ['w', 'a', 't', 'c', 'm'], LOOKS: Slot[] = ['f', 'k', 'e', 'l', 'u']
export const RARITY = ['Common', 'Rare', 'Epic', 'Legendary']
export const item = (key: string) => (SLOTS[key[0] as Slot].all as Record<string, { name: string; r: 0 | 1 | 2 | 3; text?: string }>)[key.slice(2)]
export const isGear = (key: string) => GEAR.includes(key[0] as Slot)
export const ALL_KEYS = (Object.keys(SLOTS) as Slot[]).flatMap((s) => Object.keys(SLOTS[s].all).map((id) => `${s}.${id}`)).filter((k) => k !== 'l.none' && k !== 'u.none')

export const SHOP: Record<string, { name: string; text: string; max: number; cost: number; each: string }> = {
  spin: { name: 'Better bearings', text: 'More spin', max: 15, cost: 150, each: '+2%' },
  power: { name: 'Sharpening stone', text: 'More damage', max: 15, cost: 150, each: '+1.5%' },
  tough: { name: 'Thicker plastic', text: 'Less damage taken', max: 10, cost: 180, each: '+1.5%' },
  shove: { name: 'Heavier ring', text: 'Stronger pushes', max: 10, cost: 160, each: '+2%' },
  quick: { name: 'Smoother tips', text: 'Faster movement', max: 10, cost: 160, each: '+1.5%' },
  charge: { name: 'Bigger battery', text: 'Dashes and special refill faster', max: 10, cost: 180, each: '+2%' },
  income: { name: 'Coin press', text: 'More coins over time', max: 15, cost: 120, each: '+20%' },
  jar: { name: 'Bigger jar', text: 'Coins pile up for longer while you’re away', max: 8, cost: 140, each: '+2 h' },
  prize: { name: 'Prize money', text: 'More coins for a win', max: 10, cost: 160, each: '+6%' },
  luck: { name: 'Lucky coin', text: 'Better chances in capsules', max: 10, cost: 240, each: '+6%' },
  scrap: { name: 'Scrap press', text: 'More scrap from doubles', max: 10, cost: 140, each: '+10%' },
  deal: { name: 'Member card', text: 'Lower prices for parts', max: 10, cost: 200, each: '−2%' },
}
export const shopCost = (id: string, lv: number) => Math.round((SHOP[id].cost * Math.pow(1.42, lv)) / 10) * 10

export type Tier = 'plain' | 'chrome' | 'gold'
export const CAPSULES: Record<Tier, { name: string; odds: number[]; price: number; coins: number }> = {
  plain: { name: 'Plain capsule', odds: [66, 27, 6.3, 0.7], price: 450, coins: 25 },
  chrome: { name: 'Chrome capsule', odds: [25, 50, 21, 4], price: 1500, coins: 90 },
  gold: { name: 'Gold capsule', odds: [0, 38, 47, 15], price: 5200, coins: 300 },
}

export interface Save {
  v: 1; coins: number; scrap: number
  /** Item key to level. Looks are always 1. */
  own: Record<string, number>
  build: Loadout
  beaten: number; caps: Record<Tier, number>; shop: Record<string, number>
  last: number; pity: number; name: string; fresh: string[]
  wins: number; losses: number; rings: number; opened: number; pvpWins: number; deals: string[]; seen: string[]
  /** Saved builds, and which one is in use (-1 for none). */
  sets: { name: string; build: Loadout }[]; set: number
}
export const MAX_SETS = 12
export const newSave = (now: number): Save => ({
  v: 1, coins: 200, scrap: 0,
  own: { 'w.sword': 1, 'w.hammer': 1, 'a.edge': 1, 'a.plate': 1, 't.ball': 1, 'c.quake': 1, 'm.opener': 1, 'f.trio': 1, 'k.cobalt': 1, 'k.cherry': 1, 'e.bolt': 1, 'l.none': 1, 'l.white': 1, 'u.none': 1 },
  build: { w: 'sword', a: 'edge', t: 'ball', c: 'quake', m: ['opener', ''], lv: [1, 1, 1, 1, 1, 1], look: { frame: 'trio', skin: 'cobalt', emblem: 'bolt', trail: 'white', aura: 'none' } },
  beaten: 0, caps: { plain: 0, chrome: 0, gold: 0 }, shop: {}, last: now, pity: 0, name: '', fresh: [], wins: 0, losses: 0, rings: 0, opened: 0, pvpWins: 0, deals: [], seen: [], sets: [], set: -1,
})

const lvl = (s: Save, id: string) => s.shop[id] ?? 0
/** The build with owned levels and shop upgrades filled in. */
export function ready(s: Save): Loadout {
  const b = s.build, l = (slot: string, id: string) => s.own[slot + '.' + id] ?? 1
  return {
    ...b, lv: [l('w', b.w), l('a', b.a), l('t', b.t), l('c', b.c), l('m', b.m[0]), l('m', b.m[1])],
    up: { hp: 1 + 0.02 * lvl(s, 'spin'), atk: 1 + 0.015 * lvl(s, 'power'), def: 0.015 * lvl(s, 'tough'), kb: 1 + 0.02 * lvl(s, 'shove'), spd: 1 + 0.015 * lvl(s, 'quick'), chg: 1 + 0.02 * lvl(s, 'charge') },
  }
}
/** Online with even levels on: everyone's parts count as level 5. */
export const even = (l: Loadout): Loadout => ({ ...l, lv: [5, 5, 5, 5, 5, 5], up: {} })

export const incomePerMin = (s: Save) => (5 + 1.3 * s.beaten) * (1 + 0.2 * lvl(s, 'income'))
export const jarHours = (s: Save) => 8 + 2 * lvl(s, 'jar')
export const jar = (s: Save, now: number) => Math.floor((incomePerMin(s) * Math.min(Math.max(0, now - s.last), jarHours(s) * 3600_000)) / 60_000)
export function collect(s: Save, now: number) { const n = jar(s, now); if (n > 0) { s.coins += n; s.last = now } return n }

export const PRICE = [350, 1100, 3600, 11000]
export const price = (s: Save, key: string) => Math.round((PRICE[item(key).r] * (isGear(key) ? 1 : 0.6) * (1 - 0.02 * lvl(s, 'deal')) * (s.deals.includes(key) ? 0.65 : 1)) / 10) * 10
/** Chapters you need to have cleared before the shop sells a rarity. */
export const NEEDS = [0, 0, 2, 4]
export const canBuy = (s: Save, key: string) => s.beaten >= NEEDS[item(key).r] * 6

export function upgradeCost(key: string, lv: number) {
  const r = item(key).r
  return { coins: Math.round((50 * Math.pow(lv, 1.5) * (1 + 0.3 * r)) / 5) * 5, scrap: Math.round((3 + 3.2 * (lv - 1)) * (1 + 0.25 * r)) }
}
export function upgrade(s: Save, key: string) {
  const lv = s.own[key]
  if (!lv || lv >= MAX_LEVEL || !isGear(key)) return false
  const c = upgradeCost(key, lv)
  if (s.coins < c.coins || s.scrap < c.scrap) return false
  s.coins -= c.coins; s.scrap -= c.scrap; s.own[key] = lv + 1
  return true
}
export const SCRAP = [5, 11, 27, 75]

export interface Prize { key: string; isNew: boolean; scrap: number }
export function gain(s: Save, key: string): Prize {
  if (!s.own[key]) { s.own[key] = 1; s.fresh.push(key); return { key, isNew: true, scrap: 0 } }
  const n = Math.round(SCRAP[item(key).r] * (isGear(key) ? 1 : 0.7) * (1 + 0.1 * lvl(s, 'scrap')))
  s.scrap += n
  return { key, isNew: false, scrap: n }
}
function roll(s: Save, tier: Tier, slots: Slot[], rnd: () => number, min = 0) {
  const luck = 1 + 0.06 * lvl(s, 'luck')
  const odds = CAPSULES[tier].odds.map((o, i) => (i < min ? 0 : i ? o * (i === 1 ? 1 : luck) : o))
  let x = rnd() * odds.reduce((a, b) => a + b), r = 0
  while (r < 3 && (x -= odds[r]) > 0) r++
  const pool = ALL_KEYS.filter((k) => slots.includes(k[0] as Slot) && item(k).r === r)
  const one = () => pool[Math.floor(rnd() * pool.length)]
  let key = one()
  // Leans towards things you don't have yet.
  if (s.own[key] && rnd() < 0.6) key = one()
  return key
}
/** One capsule: a part, a look, and some coins. */
export function open(s: Save, tier: Tier, rnd: () => number): { prizes: Prize[]; coins: number } | null {
  if (s.caps[tier] <= 0) return null
  s.caps[tier]--; s.opened++
  const sure = ++s.pity >= 30
  const keys = [roll(s, tier, GEAR, rnd, sure ? 3 : 0), roll(s, tier, LOOKS, rnd)]
  if (keys.some((k) => item(k).r === 3)) s.pity = 0
  const coins = Math.round(CAPSULES[tier].coins * (0.8 + rnd() * 0.5))
  s.coins += coins
  return { prizes: keys.map((k) => gain(s, k)), coins }
}

export function reward(s: Save, stage: number) {
  const first = stage >= s.beaten, boss = stage % 6 === 5
  const coins = Math.round((40 + stage * 13) * (first ? 2.2 : 0.7) * (boss ? 1.6 : 1) * (1 + 0.06 * lvl(s, 'prize')) * (s.build.m.includes('magpie') ? 1 + 0.25 * (1 + 0.09 * ((s.own['m.magpie'] ?? 1) - 1)) : 1))
  const tier: Tier = first ? (boss ? 'gold' : stage % 2 ? 'chrome' : 'plain') : boss ? 'chrome' : 'plain'
  return { coins, tier, first }
}
export function win(s: Save, stage: number, ring: boolean) {
  const r = reward(s, stage)
  s.coins += r.coins; s.caps[r.tier]++; s.wins++
  if (ring) s.rings++
  if (r.first) s.beaten = Math.min(STAGES, stage + 1)
  return r
}
/** Losing still pays a little, so nobody gets stuck. */
export function lose(s: Save, stage: number) { const c = Math.round((40 + stage * 13) * 0.18); s.coins += c; s.losses++; return c }

/** Six parts at 35% off, new every four hours, the same for everyone. */
export function dealsFor(now: number): string[] {
  let x = Math.floor(now / (4 * 3600_000)) * 2654435761 >>> 0
  const rnd = () => { x = (x + 0x6d2b79f5) >>> 0; let t = Math.imul(x ^ (x >>> 15), x | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const out: string[] = []
  for (const r of [0, 1, 1, 2, 2, 3]) { const pool = ALL_KEYS.filter((k) => item(k).r === r && !out.includes(k)); out.push(pool[Math.floor(rnd() * pool.length)]) }
  return out
}

/** Makes a loaded save safe: unknown items dropped, missing fields filled in. */
export function repair(raw: unknown, now: number): Save {
  const d = newSave(now), s = { ...d, ...(raw && typeof raw === 'object' ? (raw as Save) : {}) }
  s.own = { ...d.own, ...Object.fromEntries(Object.entries(s.own ?? {}).filter(([k, v]) => SLOTS[k[0] as Slot] && item(k) && v >= 1).map(([k, v]) => [k, Math.min(MAX_LEVEL, Math.floor(v))])) }
  s.caps = { ...d.caps, ...s.caps }; s.shop = { ...s.shop }
  for (const k of ['coins', 'scrap', 'beaten', 'last', 'pity', 'wins', 'losses', 'rings', 'opened', 'pvpWins'] as const) if (!isFinite(s[k])) s[k] = d[k]
  s.beaten = Math.max(0, Math.min(STAGES, Math.floor(s.beaten)))
  if (s.last > now) s.last = now
  s.build = cleanBuild(s.build) ?? d.build
  for (const k of ['fresh', 'deals', 'seen'] as const) if (!Array.isArray(s[k])) s[k] = []
  s.fresh = s.fresh.filter((k) => s.own[k])
  s.sets = (Array.isArray(s.sets) ? s.sets : []).flatMap((q) => { const b = cleanBuild(q?.build); return b && partsOf(b).every((k) => s.own[k]) ? [{ name: String(q.name ?? '').slice(0, 16) || 'Build', build: b }] : [] }).slice(0, MAX_SETS)
  s.set = Number.isInteger(s.set) && s.set >= -1 && s.set < s.sets.length ? s.set : -1
  return s
}
/** Every item a build uses. */
export const partsOf = (b: Loadout) => [`w.${b.w}`, `a.${b.a}`, `t.${b.t}`, `c.${b.c}`, ...b.m.filter(Boolean).map((m) => `m.${m}`), `f.${b.look.frame}`, `k.${b.look.skin}`, `e.${b.look.emblem}`, `l.${b.look.trail}`, `u.${b.look.aura}`]
export const sameBuild = (a: Loadout, b: Loadout) => partsOf(a).sort().join() === partsOf(b).sort().join()
/** Keeps the current build under a name. Returns false when there's no room. */
export function saveSet(s: Save, name?: string) {
  if (s.sets.length >= MAX_SETS) return false
  s.sets.push({ name: (name ?? '').trim().slice(0, 16) || `Build ${s.sets.length + 1}`, build: structuredClone(s.build) }); s.set = s.sets.length - 1
  return true
}
export function useSet(s: Save, i: number) { if (!s.sets[i]) return; s.build = structuredClone(s.sets[i].build); s.set = i }
export function dropSet(s: Save, i: number) { s.sets.splice(i, 1); s.set = s.set === i ? -1 : s.set > i ? s.set - 1 : s.set }
/** Checks a build from a save or from another player. */
export function cleanBuild(b: unknown): Loadout | null {
  const l = b as Loadout
  const has = (o: object, k: unknown) => typeof k === 'string' && Object.hasOwn(o, k)
  if (!l || !has(WEAPONS, l.w) || !has(ARMORS, l.a) || !has(TIPS, l.t) || !has(CORES, l.c) || !Array.isArray(l.m) || !l.look) return null
  const k = l.look
  if (!has(FRAMES, k.frame) || !has(SKINS, k.skin) || !has(EMBLEMS, k.emblem) || !has(TRAILS, k.trail) || !has(AURAS, k.aura)) return null
  const m = [0, 1].map((i) => (has(CHIPS, l.m[i]) ? l.m[i] : '')) as [string, string]
  const n = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d)
  const u = l.up ?? {}
  return {
    w: l.w, a: l.a, t: l.t, c: l.c, m, lv: Array.from({ length: 6 }, (_, i) => n(l.lv?.[i], 1, MAX_LEVEL, 1)),
    look: { frame: k.frame, skin: k.skin, emblem: k.emblem, trail: k.trail, aura: k.aura },
    up: { hp: n(u.hp, 1, 1.3, 1), atk: n(u.atk, 1, 1.23, 1), def: n(u.def, 0, 0.15, 0), kb: n(u.kb, 1, 1.2, 1), spd: n(u.spd, 1, 1.15, 1), chg: n(u.chg, 1, 1.2, 1) },
  }
}
