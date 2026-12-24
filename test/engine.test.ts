import { test, expect } from 'vitest'
import { World, DT, OVERTIME } from '../shared/sim.ts'
import { Bot } from '../shared/ai.ts'
import { ARENAS } from '../shared/arenas.ts'
import { WEAPONS } from '../shared/weapons.ts'
import { ARMORS, TIPS, CORES, CHIPS } from '../shared/gear.ts'
import { foeAt, STAGES, STRENGTH } from '../shared/campaign.ts'
import { newSave } from '../shared/economy.ts'
import { snap, pack, unpack } from '../shared/frame.ts'
import { POWER } from '../shared/balance.ts'
import type { Loadout } from '../shared/stats.ts'

const base = () => structuredClone(newSave(0).build) as Loadout
function fight(a: Loadout, b: Loadout, arena: string, seed: number) {
  const w = new World(a, b, ARENAS[arena], seed), bots = [new Bot(0, 0.7, () => w.rnd()), new Bot(1, 0.7, () => w.rnd())]
  bots.forEach((x) => x.launch(w))
  while (!w.result && w.t < 130) { bots.forEach((x) => x.act(w, DT)); w.step(); w.ev.length = 0 }
  expect(w.result, JSON.stringify([a, b, arena, seed])).toBeTruthy()
  expect(isFinite(w.tops[0].x + w.tops[1].y + w.tops[0].hp + w.tops[1].hp)).toBe(true)
  return w
}
const arenas = Object.keys(ARENAS)

test('every weapon, armor, tip, core and chip plays a full fight', () => {
  let n = 0
  for (const [slot, all] of [['w', WEAPONS], ['a', ARMORS], ['t', TIPS], ['c', CORES]] as const) for (const id of Object.keys(all)) fight({ ...base(), [slot]: id }, base(), arenas[n % 8], ++n)
  for (const id of Object.keys(CHIPS)) fight({ ...base(), m: [id, ''] }, base(), arenas[n % 8], ++n)
}, 90_000)

test('the same fight plays out the same way twice', () => {
  const a = fight(foeAt(20).l, foeAt(33).l, 'cup', 7), b = fight(foeAt(20).l, foeAt(33).l, 'cup', 7)
  expect([a.t, a.result, a.tops[0].hp]).toEqual([b.t, b.result, b.tops[0].hp])
})

test('a top left alone is pulled to the middle by the bowl', () => {
  const w = new World(base(), base(), ARENAS.classic, 3)
  w.tops[1].x = 60
  w.tops[0].x = 6; w.tops[0].y = 0; w.tops[0].vx = w.tops[0].vy = 0
  let far = 0
  for (let i = 0; i < 120 * 3; i++) { w.tops[1].x = 60; w.tops[1].y = 0; w.tops[1].vx = w.tops[1].vy = 0; w.step(); if (i > 240) far = Math.max(far, Math.hypot(w.tops[0].x, w.tops[0].y)) }
  expect(far).toBeLessThan(5.9)
})

test('two of the toughest healers still finish in overtime', () => {
  const tank: Loadout = { ...base(), w: 'siphon', a: 'eternal', c: 'second', m: ['haul', 'winder'], lv: [10, 10, 10, 10, 10, 10] }
  const w = fight(tank, tank, 'scrap', 5)
  expect(w.t).toBeLessThan(OVERTIME + 60)
})

test('frames survive the trip over the network', () => {
  const w = new World(base(), base(), ARENAS.classic, 1); w.launch(0, 0, 1); w.launch(1, 3, 1)
  for (let i = 0; i < 100; i++) w.step()
  const f = snap(w), g = unpack(JSON.parse(JSON.stringify(pack(f, w.ev)))).f
  expect(g.tops[0].x).toBeCloseTo(f.tops[0].x, 1); expect(g.tops[1].hp).toBeCloseTo(f.tops[1].hp, 0)
})

test('tuning files are complete and stay within limits', () => {
  for (const [s, all] of [['w', WEAPONS], ['a', ARMORS], ['t', TIPS], ['c', CORES]] as const) for (const id of Object.keys(all)) { const p = POWER[`${s}.${id}`]; expect(p, `${s}.${id}`).toBeGreaterThanOrEqual(0.12); expect(p).toBeLessThanOrEqual(5) }
  expect(STRENGTH).toHaveLength(STAGES)
})

test('nobody can camp by the rim', () => {
  const run = (foe: Loadout, arena: string, skill: number, name: string) => {
    let edge = 0, n = 0, longest = 0
    for (let s = 1; s <= 8; s++) {
      const w = new World(base(), foe, ARENAS[arena], s * 7), bots = [new Bot(0, 0.6, () => w.rnd()), new Bot(1, skill, () => w.rnd())]
      bots.forEach((x) => x.launch(w))
      for (let stay = 0; !w.result && w.t < 60; n++) {
        bots.forEach((x) => x.act(w, DT)); w.step(); w.ev.length = 0
        if (Math.hypot(w.tops[1].x, w.tops[1].y) > w.arena.R * 0.72) { edge++; stay += DT; longest = Math.max(longest, stay) } else stay = 0
      }
    }
    expect(edge / n, name + ' share of the fight by the rim').toBeLessThan(0.5)
    expect(longest, name + ' longest stay by the rim').toBeLessThan(5)
  }
  for (const t of Object.keys(TIPS)) for (const a of ['classic', 'drain']) run({ ...base(), t }, a, 0.5, t + ' in ' + a)
  const pickle = foeAt(1); run(pickle.l, 'classic', pickle.skill, pickle.name)
}, 60000)
