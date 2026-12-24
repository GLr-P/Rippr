// The computer player. Skill 0 to 1: how fast it thinks, how well it aims, how often it wastes a dash.
import type { World } from './sim.ts'
import { DASH_SPEED } from './sim.ts'
import { CORES } from './gear.ts'

const RANGED = new Set(['bow', 'cannon', 'chakram', 'laser', 'bombs', 'strike', 'glue', 'venom', 'mines', 'fan', 'bats', 'minis', 'hole'])

export class Bot {
  private wait: number
  private held = 0
  i: number
  skill: number
  private rnd: () => number
  constructor(i: number, skill: number, rnd: () => number) { this.i = i; this.skill = skill; this.rnd = rnd; this.wait = 0.6 + rnd() }

  launch(w: World) {
    const t = w.tops[this.i], toMid = Math.atan2(-t.y, -t.x)
    const off = (0.25 + this.rnd() * 0.5) * (this.rnd() < 0.5 ? -1 : 1)
    w.launch(this.i, toMid + off, Math.min(1, 0.35 + this.skill * 0.5 + this.rnd() * 0.3))
  }

  act(w: World, dt: number) {
    const t = w.tops[this.i], f = w.tops[1 - this.i]
    if (t.out || t.hp <= 0) return
    this.wait -= dt
    if (this.wait > 0) return
    const r = this.rnd, k = this.skill
    this.wait = (0.34 - 0.24 * k) * (0.6 + r() * 0.8)
    const dx = f.x + f.vx * 0.22 * k - t.x, dy = f.y + f.vy * 0.22 * k - t.y, d = Math.hypot(dx, dy)

    if (t.meter >= 1) {
      const use = CORES[t.l.c].use, near = w.dist(t) < 4
      this.held += this.wait
      if ((use === 'any' && r() < 0.5) || (use === 'near' && near) || (use === 'hurt' && t.hp < t.max * 0.6) || this.held > 5) { if (r() < 0.3 + 0.7 * k) { w.special(this.i); this.held = 0; return } }
    }
    if (t.dash < 1) return
    // Save itself when it's about to fly out.
    const R = Math.hypot(t.x, t.y) || 1, vr = (t.vx * t.x + t.vy * t.y) / R
    if (R > w.arena.R * 0.55 && vr > 7.5 && r() < 0.15 + 0.75 * k) { w.dash(this.i, -t.x, -t.y); return }
    // Get out of a hot middle or a puddle.
    if (f.ghost > 0 || f.guard > 0.4) return
    const shy = RANGED.has(t.l.w)
    const err = (1 - k) * 0.7 * (r() - 0.5) * 2
    const a = Math.atan2(dy, dx) + err
    // Better when the other top is between us and the rim.
    const push = (Math.cos(a) * f.x + Math.sin(a) * f.y) / w.arena.R
    const reach = DASH_SPEED * 0.6
    if (shy) { if (d < 3 && r() < 0.35 * k + 0.1) w.dash(this.i, -dx - t.x * 0.5, -dy - t.y * 0.5); else if (t.dash > t.s.dashes - 0.3 && push > 0.25 && d < reach) w.dash(this.i, Math.cos(a), Math.sin(a)); return }
    const eager = 0.1 + 0.25 * k + Math.max(0, push) * 0.6 + (t.dash > t.s.dashes - 0.2 ? 0.25 : 0)
    if (d < reach + 1.5 && r() < eager) w.dash(this.i, Math.cos(a), Math.sin(a))
  }
}
