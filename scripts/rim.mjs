// How each tip moves: share of the fight spent by the rim, hits a second and speed. node scripts/rim.mjs [fights]
import { World, DT, OVERTIME } from '../shared/sim.ts'
import { Bot } from '../shared/ai.ts'
import { ARENAS } from '../shared/arenas.ts'
import { TIPS } from '../shared/gear.ts'
import { foeAt } from '../shared/campaign.ts'
import { newSave } from '../shared/economy.ts'
const N = +(process.argv[2] ?? 40), me = newSave(0).build
function go(name, foe, arena, skill) {
  let edge = 0, n = 0, hits = 0, T = 0, sp = 0, ot = 0, far = 0, max = 0
  for (let s = 1; s <= N; s++) {
    const w = new World(me, foe, ARENAS[arena], s * 7), b = [new Bot(0, 0.6, () => w.rnd()), new Bot(1, skill, () => w.rnd())]; b.forEach((x) => x.launch(w))
    let run = 0
    while (!w.result && w.t < 130) { b.forEach((x) => x.act(w, DT)); w.step(); const t = w.tops[1], r = Math.hypot(t.x, t.y); n++; if (r > w.arena.R * 0.72) { edge++; run += DT; far = Math.max(far, run) } else run = 0; sp += Math.hypot(t.vx, t.vy); hits += w.ev.filter((e) => e[0] === 'hit').length; w.ev.length = 0 }
    T += w.t; ot += w.t > OVERTIME; max = Math.max(max, w.t)
  }
  console.log(name.padEnd(12), `rim ${Math.round(100 * edge / n)}%  longest ${far.toFixed(1)}s  speed ${(sp / n).toFixed(1)}  hits ${(hits / N).toFixed(1)}  fight ${(T / N).toFixed(1)}s max ${max.toFixed(0)}  overtime ${Math.round(100 * ot / N)}%`)
}
for (const i of [0, 1, 2, 3, 4, 5]) { const f = foeAt(i); go(f.name, f.l, 'classic', f.skill) }
for (const t of Object.keys(TIPS)) go(t, { ...me, t }, 'classic', 0.5)
