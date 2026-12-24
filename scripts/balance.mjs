// Evens out every item. node scripts/balance.mjs [rounds] [slots, e.g. w,a,t,c,m]   0 rounds = only measure.
// Each item fights random others from its slot on tops that are otherwise the same. Its power number is nudged until it wins about half: 47% for commons up to 53% for legendaries.
import fs from 'node:fs'
import { run, stop } from './pool.mjs'
import { WEAPONS } from '../shared/weapons.ts'
import { ARMORS, TIPS, CORES, CHIPS } from '../shared/gear.ts'
import { ARENAS } from '../shared/arenas.ts'
import { POWER } from '../shared/balance.ts'

const rounds = +(process.argv[2] ?? 6), slots = (process.argv[3] ?? 'w,a,t,c,m').split(','), PER = +(process.argv[4] ?? 160)
const all = { w: Object.keys(WEAPONS), a: Object.keys(ARMORS), t: Object.keys(TIPS), c: Object.keys(CORES), m: Object.keys(CHIPS).filter((k) => k !== 'magpie') }
const arenas = Object.keys(ARENAS), pick = (l) => l[Math.floor(Math.random() * l.length)]
const tables = { w: WEAPONS, a: ARMORS, t: TIPS, c: CORES, m: CHIPS }, goal = (slot, id) => 0.47 + 0.02 * tables[slot][id].r
const step = { w: 1.1, a: 1.6, t: 1, c: 1.3, m: 2 }, power = { ...POWER }

async function measure(slot, per) {
  const jobs = [], who = []
  for (const id of all[slot]) for (let n = 0; n < per / 2; n++) {
    let other = pick(all[slot]); while (other === id) other = pick(all[slot])
    const same = { w: pick(all.w), a: pick(all.a), t: pick(all.t), c: pick(all.c), m: [pick(all.m), pick(all.m)], lv: Array(6).fill(1 + Math.floor(Math.random() * 8)), look: {} }
    const put = (x) => (slot === 'm' ? { ...same, m: [x, same.m[1] === x ? 'magpie' : same.m[1]] } : { ...same, [slot]: x })
    const flip = n % 2
    jobs.push({ a: put(flip ? other : id), b: put(flip ? id : other), arena: pick(arenas), seed: 1 + Math.floor(Math.random() * 1e9) })
    who.push(flip ? [other, id] : [id, other])
  }
  const res = await run(jobs, power), tot = {}
  let ring = 0, t = 0
  res.forEach((r, i) => { ring += r.how === 'ring'; t += r.t; who[i].forEach((id, side) => { const k = (tot[id] ??= [0, 0]); k[1]++; if (r.win === side) k[0]++ }) })
  return { rate: Object.fromEntries(Object.entries(tot).map(([k, v]) => [k, v[0] / v[1]])), ring: ring / res.length, t: t / res.length, n: res.length }
}
const save = () => fs.writeFileSync(new URL('../shared/balance.ts', import.meta.url), '// Written by scripts/balance.mjs. w weapon, a armor, t tip, c core, m chip.\nexport const POWER: Record<string, number> = ' + JSON.stringify(Object.fromEntries(Object.entries(power).sort().map(([k, v]) => [k, +v.toFixed(3)])), null, 1) + '\n')
const show = (m) => Object.entries(m.rate).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v * 100)}`).join('  ')
for (const slot of slots) {
  const sum = {}; let kept = 0
  for (let i = 0; i < rounds; i++) {
    const m = await measure(slot, PER), k = step[slot] / (1 + i * 0.5)
    for (const [id, v] of Object.entries(m.rate)) power[slot + '.' + id] = Math.max(0.12, Math.min(5, (power[slot + '.' + id] ?? 1) * Math.exp(k * (goal(slot, id) - v))))
    // Random luck in one round shouldn't decide: use the average of the second half.
    if (i >= rounds / 2) { kept++; for (const id of all[slot]) sum[id] = (sum[id] ?? 0) + Math.log(power[slot + '.' + id]) }
  }
  for (const id in sum) power[slot + '.' + id] = Math.exp(sum[id] / kept)
  const m = await measure(slot, PER * 2)
  console.log(`${slot}: ${m.n} fights, ${m.t.toFixed(1)} s, ring-outs ${Math.round(m.ring * 100)}%\n  ${show(m)}`)
  if (rounds) console.log('  power', Object.entries(power).filter(([k]) => k.startsWith(slot + '.')).map(([k, v]) => k.slice(2) + ' ' + v.toFixed(2)).join('  '))
  if (rounds) save()
}
stop()
