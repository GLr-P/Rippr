// How fights go in each bowl. node scripts/arenas.mjs [fights per bowl]
import { run, stop } from './pool.mjs'
import { WEAPONS } from '../shared/weapons.ts'
import { ARMORS, TIPS, CORES, CHIPS } from '../shared/gear.ts'
import { ARENAS } from '../shared/arenas.ts'
const pick = (o) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)] }
const top = (l) => ({ w: pick(WEAPONS), a: pick(ARMORS), t: pick(TIPS), c: pick(CORES), m: [pick(CHIPS), pick(CHIPS)], lv: Array(6).fill(l), look: {} })
const N = +(process.argv[2] ?? 300)
for (const lv of [1, 9]) for (const arena of Object.keys(ARENAS)) {
  const r = await run(Array.from({ length: N }, (_, i) => ({ a: top(lv), b: top(lv), arena, seed: i + 1 })))
  const t = r.map((x) => x.t).sort((a, b) => a - b)
  console.log(`lv${lv} ${arena.padEnd(9)} ring-outs ${Math.round((r.filter((x) => x.how === 'ring').length / N) * 100)}%  length ${t[Math.floor(N * 0.1)].toFixed(0)} / ${t[Math.floor(N / 2)].toFixed(0)} / ${t[Math.floor(N * 0.9)].toFixed(0)} s`)
}
stop()
