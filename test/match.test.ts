import { test, expect } from 'vitest'
import { Match } from '../server/match.ts'
import { newSave } from '../shared/economy.ts'
import type { ToClient } from '../shared/net.ts'

function room() {
  let now = 1000; const got: ToClient[][] = [[], []], b = newSave(0).build
  const m = new Match('ABCD', (i, x) => got[i].push(JSON.parse(JSON.stringify(x))), () => now)
  return { m, got, b, go: (ms: number) => { for (let t = 0; t < ms; t += 33) { now += 33; m.tick() } }, last: (i: number, t: string) => got[i].filter((x) => x.t === t).at(-1) as any }
}
const start = () => { const r = room(); r.m.join('token-aaaa', 'Ann', r.b); r.m.join('token-bbbb', 'Bo', r.b); r.m.handle(0, { t: 'ready', on: true }); r.m.handle(1, { t: 'ready', on: true }); return r }

test('a whole match: first to two, then back to the lobby', () => {
  const r = start(); expect(r.m.phase).toBe('launch')
  for (let k = 0; k < 3 && r.m.busy; k++) { expect(r.m.phase).toBe('launch'); r.m.handle(0, { t: 'launch', a: 0, p: 1 }); r.m.handle(1, { t: 'launch', a: 3.1, p: 0.8 }); expect(r.m.phase).toBe('fight'); for (let q = 0; q < 1500 && ['fight', 'pause'].includes(r.m.phase); q++) r.go(100) }
  const end = r.last(0, 'end'); expect(end.over).toBe(true); expect(Math.max(...end.score)).toBe(2); expect(r.m.phase).toBe('lobby')
}, 60_000)
test('a third player is turned away', () => { const r = start(); expect(r.m.join('token-cccc', 'Cy', r.b)).toBe('full') })
test('nobody has to launch for the fight to begin', () => { const r = start(); r.go(12_500); expect(r.m.phase).toBe('fight') })
test('coming back in time carries on, staying away loses', () => {
  const r = start(); r.go(13_000); r.m.leave(1, false); r.go(5000); expect(r.m.join('token-bbbb', 'Bo', r.b)).toBe(1); expect(r.last(1, 'start')).toBeTruthy()
  if (!r.m.busy) return
  r.m.leave(1, false); r.go(16_000); const e = r.last(0, 'end'); expect(e.winner).toBe(0); expect(e.how).toBe('left'); expect(r.m.phase).toBe('lobby')
})
test('nonsense messages are ignored', () => {
  const r = start(); r.go(12_500)
  for (const x of [{ t: 'dash', x: NaN, y: 1 }, { t: 'dash' }, { t: 'launch', a: 'x', p: {} }, { t: 'arena', id: '__proto__' }, { t: 'what' }, { t: 'build', build: 4 }]) r.m.handle(0, x as any)
  r.go(500); expect(isFinite(r.last(0, 'f').f ? 1 : NaN)).toBe(true); expect(r.m.join('token-dddd', 5, { w: 'sword' })).toBe('bad')
})
