// Simulated players going through the whole campaign with real rewards and prices.
// node scripts/progress.mjs [players] [skill]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { fight } from './pool.mjs'
import * as E from '../shared/economy.ts'
import { foeAt, CHAPTERS, STAGES } from '../shared/campaign.ts'
import { SHOP } from '../shared/economy.ts'

function play(seed, skill) {
  let x = seed * 7919; const rnd = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff }
  let now = 0; const s = E.newSave(0), tries = [], times = []
  const best = (slot, not, swap) => {
    const own = Object.keys(s.own).filter((k) => k[0] === slot && k.slice(2) !== not && k !== 'm.magpie')
    const score = (k) => s.own[k] + E.item(k).r * 0.7 + (swap ? rnd() * 4 : 0)
    return own.sort((a, b) => score(b) - score(a))[0]?.slice(2) ?? ''
  }
  const dress = (swap) => { const b = s.build; b.w = best('w', '', swap); b.a = best('a', '', swap); b.t = best('t', '', swap); b.c = best('c', '', swap); b.m[0] = best('m', '', swap); b.m[1] = best('m', b.m[0], swap) }
  const spend = () => {
    for (const t of ['plain', 'chrome', 'gold']) while (E.open(s, t, rnd));
    for (let i = 0; i < 40; i++) {
      const opts = ['w.' + s.build.w, 'a.' + s.build.a, 't.' + s.build.t, 'c.' + s.build.c, 'm.' + s.build.m[0], 'm.' + s.build.m[1]].filter((k) => s.own[k] && s.own[k] < 10).sort((a, b) => s.own[a] - s.own[b])
      if (opts.some((k) => E.upgrade(s, k))) continue
      const up = Object.keys(SHOP).filter((k) => (s.shop[k] ?? 0) < SHOP[k].max && ['spin', 'power', 'tough', 'income', 'charge'].includes(k)).sort((a, b) => E.shopCost(a, s.shop[a] ?? 0) - E.shopCost(b, s.shop[b] ?? 0))[0]
      const c = up && E.shopCost(up, s.shop[up] ?? 0)
      if (up && s.coins > c * 1.5) { s.coins -= c; s.shop[up] = (s.shop[up] ?? 0) + 1; continue }
      break
    }
  }
  for (let st = 0; st < STAGES; st++) {
    let n = 0
    for (;;) {
      n++; now += 60_000; E.collect(s, now)
      const f = foeAt(st), r = fight({ a: E.ready(s), b: f.l, arena: CHAPTERS[f.chapter].arena, seed: 1 + Math.floor(rnd() * 1e9), sa: skill, sb: f.skill })
      if (r.win === 0) { E.win(s, st, r.how === 'ring'); break }
      E.lose(s, st); spend()
      // Stuck: try another build, or go back for an easier win.
      if (n % 3 === 0) dress(true)
      if (n % 2 === 0 && st > 1) { const back = Math.max(0, st - 1 - Math.floor(rnd() * 4)), g = foeAt(back); now += 60_000; if (fight({ a: E.ready(s), b: g.l, arena: CHAPTERS[g.chapter].arena, seed: 1 + Math.floor(rnd() * 1e9), sa: skill, sb: g.skill }).win === 0) E.win(s, back, false); spend() }
      if (n > 80) break
    }
    tries.push(n); times.push(now / 60000); spend(); if (rnd() < 0.5) dress(false)
  }
  return { tries, times, own: Object.keys(s.own).length, lv: E.ready(s).lv }
}
if (!isMainThread && workerData?.seeds) parentPort.postMessage(workerData.seeds.map((q) => play(q, workerData.skill)))
else if (isMainThread) {
  const P = +(process.argv[2] ?? 24), skill = +(process.argv[3] ?? 0.6), N = Math.min(P, 12, os.availableParallelism() - 3)
  const all = (await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { skill, seeds: Array.from({ length: P }, (_, k) => k + 1).filter((k) => k % N === i) } }); w.on('message', (m) => { ok(m); w.terminate() }); w.on('error', no) })))).flat()
  const med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)], avg = (a) => a.reduce((x, y) => x + y) / a.length
  console.log(`${P} players, skill ${skill}. Average tries per fight (boss last), minutes since the start`)
  CHAPTERS.forEach((c, i) => console.log(c.name.padEnd(12), [0, 1, 2, 3, 4, 5].map((k) => avg(all.map((p) => p.tries[i * 6 + k])).toFixed(1).padStart(5)).join(' '), '  done at', med(all.map((p) => p.times[i * 6 + 5])).toFixed(0), 'min'))
  console.log('items owned', med(all.map((p) => p.own)), 'levels', all[0].lv.join(' '), 'stuck', all.filter((p) => p.tries.some((t) => t > 80)).length)
}
