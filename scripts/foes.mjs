// Sets how strong every campaign opponent is, so a typical player at that point wins as often as planned.
// node scripts/foes.mjs [measure]   With "measure" nothing is written.
import fs from 'node:fs'
import { run, stop } from './pool.mjs'
import { foeAt, CHAPTERS, STAGES, STRENGTH } from '../shared/campaign.ts'
import { WEAPONS } from '../shared/weapons.ts'
import { ARMORS, TIPS, CORES, CHIPS } from '../shared/gear.ts'
const pick = (o) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)] }
/** What a player has around fight n: random parts at the usual level, plus some workshop upgrades. */
const player = (p) => { const lv = 1 + 5 * p; return { w: pick(WEAPONS), a: pick(ARMORS), t: pick(TIPS), c: pick(CORES), m: [pick(CHIPS), p > 0.08 ? pick(CHIPS) : ''], lv: Array.from({ length: 6 }, () => Math.max(1, Math.round(lv + (Math.random() - 0.5) * 1.6))), look: {}, up: { hp: 1 + 0.2 * p, atk: 1 + 0.15 * p, def: 0.09 * p, chg: 1 + 0.1 * p } } }
/** Share of fights a typical player should win: 78% at the start, 36% at the end, bosses 42% down to 30%. */
export const goal = (n) => { const p = n / (STAGES - 1); return n % 6 === 5 ? 0.42 - 0.12 * p : 0.78 - 0.42 * Math.pow(p, 0.6) }
const rate = async (mul, per) => {
  const jobs = []
  for (let n = 0; n < STAGES; n++) for (let i = 0; i < per; i++) { const f = foeAt(n, mul[n]); jobs.push({ a: player(n / (STAGES - 1)), b: f.l, arena: CHAPTERS[f.chapter].arena, seed: 1 + Math.floor(Math.random() * 1e9), sa: 0.6, sb: f.skill }) }
  const r = await run(jobs)
  return mul.map((_, n) => r.slice(n * per, (n + 1) * per).filter((x) => x.win === 0).length / per)
}
let mul = Array.from({ length: STAGES }, (_, n) => STRENGTH[n] ?? 1)
if (process.argv[2] !== 'measure') for (let i = 0; i < 5; i++) { const r = await rate(mul, 110); mul = mul.map((m, n) => Math.max(0.35, Math.min(2.2, m * Math.exp((i < 3 ? 0.9 : 0.45) * (r[n] - goal(n)))))) }
const r = await rate(mul, 200)
for (let c = 0; c < 8; c++) console.log(CHAPTERS[c].name.padEnd(12), r.slice(c * 6, c * 6 + 6).map((x, i) => `${Math.round(x * 100)}/${Math.round(goal(c * 6 + i) * 100)}`.padStart(6)).join(' '), '  strength', mul.slice(c * 6, c * 6 + 6).map((x) => x.toFixed(2)).join(' '))
if (process.argv[2] !== 'measure') fs.writeFileSync(new URL('../shared/strength.ts', import.meta.url), '// Written by scripts/foes.mjs: how strong each campaign opponent is, in order.\nexport const STRENGTH: number[] = [' + mul.map((m) => +m.toFixed(3)).join(', ') + ']\n')
stop()
