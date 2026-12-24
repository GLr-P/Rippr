// Runs many fights on several processor cores. fights: [{a, b, arena, seed, sa, sb}] -> [{win, how, t, ...}]
import { Worker, isMainThread, parentPort } from 'node:worker_threads'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { World, DT } from '../shared/sim.ts'
import { Bot } from '../shared/ai.ts'
import { ARENAS } from '../shared/arenas.ts'
import { POWER } from '../shared/balance.ts'

export function fight(f) {
  const w = new World(f.a, f.b, ARENAS[f.arena], f.seed), r = () => w.rnd()
  const bots = [new Bot(0, f.sa ?? 0.75, r), new Bot(1, f.sb ?? 0.75, r)]
  for (const b of bots) b.launch(w)
  while (!w.result && w.t < 130) { for (const b of bots) b.act(w, DT); w.step(); w.ev.length = 0 }
  if (!w.result) throw new Error('fight never ended: ' + JSON.stringify(f))
  if (!isFinite(w.tops[0].x + w.tops[1].x + w.tops[0].hp + w.tops[1].hp)) throw new Error('broken numbers: ' + JSON.stringify(f))
  return { win: w.result.winner, how: w.result.how, t: w.t }
}
if (!isMainThread) parentPort.on('message', ({ id, jobs, power }) => {
  if (power) { for (const k of Object.keys(POWER)) delete POWER[k]; Object.assign(POWER, power) }
  parentPort.postMessage({ id, out: jobs.map(fight) })
})
const N = Math.max(2, Math.min(14, os.availableParallelism() - 3))
let workers = []
export async function run(jobs, power) {
  if (!workers.length) workers = Array.from({ length: N }, () => new Worker(fileURLToPath(import.meta.url), { resourceLimits: { maxYoungGenerationSizeMb: 64 } }))
  const size = Math.max(4, Math.ceil(jobs.length / (N * 6))), parts = []
  for (let i = 0; i < jobs.length; i += size) parts.push(jobs.slice(i, i + size))
  const out = new Array(parts.length); let next = 0
  await Promise.all(workers.map((w) => new Promise((ok, no) => {
    const go = () => { if (next >= parts.length) { w.off('message', got); w.off('error', no); return ok() } const id = next++; w.postMessage({ id, jobs: parts[id], power }) }
    const got = (m) => { out[m.id] = m.out; go() }
    w.on('message', got); w.on('error', no); go()
  })))
  return out.flat()
}
export const stop = () => { for (const w of workers) w.terminate(); workers = [] }
