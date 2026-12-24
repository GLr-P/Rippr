// Where a fight comes from: the engine on this device, or an online room.
import { World, DT, type Ev } from '../shared/sim.ts'
import { Bot } from '../shared/ai.ts'
import { ARENAS } from '../shared/arenas.ts'
import type { Loadout } from '../shared/stats.ts'
import { snap, unpack, between, type Frame } from '../shared/frame.ts'
import type { ToServer, ToClient } from '../shared/net.ts'

export interface Over { won: boolean; how: string; score?: [number, number]; final?: boolean }
export interface Source {
  me: number; arena: string; loads: [Loadout, Loadout]; names: [string, string]
  /** Waiting for the player's launch, waiting for the other player, or running. */
  phase: 'aim' | 'wait' | 'run'
  over: Over | null
  tick(dt: number): { f: Frame; ev: Ev[] }
  launch(a: number, p: number): void
  dash(x: number, y: number): void
  special(): void
}

export class LocalFight implements Source {
  me = 0; phase: Source['phase'] = 'aim'; over: Over | null = null
  arena: string; loads: [Loadout, Loadout]; names: [string, string]
  w: World; private bot: Bot; private owed = 0
  constructor(arena: string, loads: [Loadout, Loadout], names: [string, string], skill: number) {
    this.arena = arena; this.loads = loads; this.names = names
    this.w = new World(loads[0], loads[1], ARENAS[arena], 1 + Math.floor(Math.random() * 1e9))
    this.bot = new Bot(1, skill, () => this.w.rnd())
  }
  tick(dt: number) {
    const w = this.w
    if (this.phase === 'run') {
      this.owed = Math.min(0.1, this.owed + dt)
      while (this.owed >= DT) { this.owed -= DT; if (!w.result) this.bot.act(w, DT); w.step() }
      if (w.result && !this.over) this.over = { won: w.result.winner === 0, how: w.result.how }
    }
    const ev = w.ev; w.ev = []
    return { f: snap(w), ev }
  }
  launch(a: number, p: number) { if (this.phase !== 'aim') return; this.phase = 'run'; this.w.launch(0, a, p); this.bot.launch(this.w) }
  dash(x: number, y: number) { if (this.phase === 'run') this.w.dash(0, x, y) }
  special() { if (this.phase === 'run') this.w.special(0) }
}

/** Shows an online fight a tenth of a second behind, so movement stays smooth between messages. */
export class NetFight implements Source {
  me: number; phase: Source['phase'] = 'aim'; over: Over | null = null
  arena: string; loads: [Loadout, Loadout]; names: [string, string]
  deadline: number
  private buf: { f: Frame; ev: Ev[]; at: number }[] = []; private clock = -1; private say: (m: ToServer) => void
  constructor(m: Extract<ToClient, { t: 'start' }>, me: number, say: (m: ToServer) => void) { this.me = me; this.arena = m.arena; this.loads = m.loads; this.names = m.names; this.say = say; this.deadline = performance.now() + m.left }
  push(p: Parameters<typeof unpack>[0]) { this.buf.push({ ...unpack(p), at: performance.now() }); if (this.buf.length > 60) this.buf.splice(0, 30) }
  tick(dt: number) {
    const b = this.buf, ev: Ev[] = [], newest = b[b.length - 1]
    if (!newest) return { f: null as unknown as Frame, ev }
    const want = newest.f.t + Math.min(0.1, (performance.now() - newest.at) / 1000) - 0.1
    // Follow the server's clock gently instead of jumping.
    if (this.clock < 0 || Math.abs(want - this.clock) > 0.6) this.clock = want
    else this.clock += dt + (want - this.clock) * Math.min(1, dt * 3)
    while (b.length > 2 && b[1].f.t <= this.clock) { ev.push(...b[0].ev); b[0].ev = []; b.shift() }
    if (b.length === 1) { ev.push(...b[0].ev); b[0].ev = []; return { f: b[0].f, ev } }
    if (b[0].f.t <= this.clock) { ev.push(...b[0].ev); b[0].ev = [] }
    const span = b[1].f.t - b[0].f.t
    return { f: between(b[0].f, b[1].f, span > 0 ? Math.max(0, Math.min(1, (this.clock - b[0].f.t) / span)) : 1), ev }
  }
  launch(a: number, p: number) { if (this.phase !== 'aim') return; this.phase = 'wait'; this.say({ t: 'launch', a, p }) }
  dash(x: number, y: number) { if (this.phase === 'run') this.say({ t: 'dash', x, y }) }
  special() { if (this.phase === 'run') this.say({ t: 'special' }) }
}
