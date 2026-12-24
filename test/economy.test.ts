import { test, expect } from 'vitest'
import * as E from '../shared/economy.ts'

const all = () => { let s = 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } }
test('capsules pay out at the odds shown', () => {
  const s = E.newSave(0), rnd = all(), n = 20000, got = [0, 0, 0, 0]
  for (let i = 0; i < n; i++) { s.caps.plain = 1; s.pity = 0; const r = E.open(s, 'plain', rnd)!; got[E.item(r.prizes[0].key).r]++; s.own = {}; s.fresh = [] }
  E.CAPSULES.plain.odds.forEach((o, i) => expect(Math.abs((got[i] / n) * 100 - o)).toBeLessThan(1.5))
})
test('a capsule holds a part and a look, and doubles become scrap', () => {
  const s = E.newSave(0); s.caps.gold = 1
  const r = E.open(s, 'gold', all())!
  expect(E.isGear(r.prizes[0].key)).toBe(true); expect(E.isGear(r.prizes[1].key)).toBe(false); expect(s.caps.gold).toBe(0)
  const before = s.scrap; expect(E.gain(s, 'w.sword').isNew).toBe(false); expect(s.scrap).toBeGreaterThan(before)
  expect(E.open(s, 'gold', all())).toBeNull()
})
test('coins pile up over time, but only as long as the jar allows', () => {
  const s = E.newSave(0)
  expect(E.jar(s, 60 * 60_000)).toBe(Math.floor(60 * E.incomePerMin(s)))
  expect(E.jar(s, 1000 * 3600_000)).toBe(Math.floor(E.jarHours(s) * 60 * E.incomePerMin(s)))
  E.collect(s, 3600_000); expect(E.jar(s, 3600_000)).toBe(0)
})
test('upgrades cost what they say and stop at the top level', () => {
  const s = E.newSave(0); expect(E.upgrade({ ...s, coins: 0 }, 'w.sword')).toBe(false)
  s.coins = s.scrap = 1e9; let n = 0; while (E.upgrade(s, 'w.sword')) n++
  expect(n).toBe(9); expect(E.upgrade(s, 'k.cobalt')).toBe(false)
})
test('wins move the campaign on, replays do not', () => {
  const s = E.newSave(0); E.win(s, 0, true); expect(s.beaten).toBe(1); E.win(s, 0, false); expect(s.beaten).toBe(1); expect(s.caps.plain).toBe(2)
})
test('broken or edited saves are repaired', () => {
  for (const raw of [null, 5, {}, { own: { 'w.nope': 3, 'w.sword': 99, zz: 1 }, coins: 'a', beaten: 900, build: { w: 'x' } }, { build: null, caps: null, own: null }]) {
    const s = E.repair(raw, 1000); expect(E.cleanBuild(s.build)).toBeTruthy(); expect(s.beaten).toBeLessThanOrEqual(48); expect(isFinite(s.coins)).toBe(true); expect(s.own['w.sword']).toBeLessThanOrEqual(10)
  }
})
test('a cheated online build is cut down to what is possible', () => {
  const b = E.cleanBuild({ ...E.newSave(0).build, lv: [99, -4, NaN, 1, 1, 1], up: { hp: 50, atk: 9 } })!
  expect(b.lv).toEqual([10, 1, 1, 1, 1, 1]); expect(b.up!.hp).toBe(1.3)
})
test('six different deals every time', () => { for (let i = 0; i < 200; i++) { const d = E.dealsFor(i * 4 * 3600_000); expect(new Set(d).size).toBe(6); d.forEach((k) => expect(E.item(k)).toBeTruthy()) } })

test('saved builds can be kept, used, changed and dropped, and survive a reload', () => {
  const s = E.newSave(0)
  s.own['w.spear'] = 1
  expect(E.saveSet(s, 'First')).toBe(true)
  s.build.w = 'spear'; s.build.look.skin = 'cherry'
  expect(E.saveSet(s)).toBe(true)
  expect(E.sameBuild(s.sets[0].build, s.build)).toBe(false)
  E.useSet(s, 0)
  expect([s.build.w, s.build.look.skin, s.set]).toEqual(['sword', 'cobalt', 0])
  s.build.w = 'hammer'
  expect(s.sets[0].build.w).toBe('sword')
  const back = E.repair(JSON.parse(JSON.stringify(s)), 0)
  expect(back.sets.map((q) => q.name)).toEqual(['First', 'Build 2'])
  // A build with something you don't own, or a broken one, is left out.
  const bad = JSON.parse(JSON.stringify(s)); bad.sets[1].build.w = 'scythe'; bad.sets.push({ name: 'x' }, null); bad.set = 9
  expect([E.repair(bad, 0).sets.length, E.repair(bad, 0).set]).toEqual([1, -1])
  // Saves from before this existed.
  const old = JSON.parse(JSON.stringify(s)); delete old.sets; delete old.set
  expect([E.repair(old, 0).sets.length, E.repair(old, 0).set]).toEqual([0, -1])
  E.dropSet(s, 0); expect([s.sets.length, s.set]).toEqual([1, -1])
  while (s.sets.length < E.MAX_SETS) E.saveSet(s)
  expect(E.saveSet(s)).toBe(false)
})
