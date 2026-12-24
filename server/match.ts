// One online room for two: lobby, launches, the fight itself, best of three. No Cloudflare code in here.
import { World, DT, type Ev } from '../shared/sim.ts'
import { snap, pack } from '../shared/frame.ts'
import { ARENAS } from '../shared/arenas.ts'
import { cleanBuild, even } from '../shared/economy.ts'
import type { Loadout } from '../shared/stats.ts'
import { WINS, type ToClient, type ToServer, type RoomView } from '../shared/net.ts'

interface P { token: string; name: string; build: Loadout; here: boolean; ready: boolean; gone: number }
const LAUNCH_MS = 12_000, AWAY_MS = 15_000

export class Match {
  seats: (P | null)[] = [null, null]
  even = true; arena = 'classic'; score: [number, number] = [0, 0]; phase: RoomView['phase'] = 'lobby'
  private code: string; private send: (i: number, m: ToClient) => void; private now: () => number
  private world: World | null = null; private ev: Ev[] = []; private last = 0; private until = 0; private owed = 0; private round = 0; private after = 0
  private launched: ({ a: number; p: number } | null)[] = [null, null]
  constructor(code: string, send: (i: number, m: ToClient) => void, now: () => number = Date.now) { this.code = code; this.send = send; this.now = now }

  join(token: unknown, name: unknown, build: unknown): number | string {
    const b = cleanBuild(build)
    if (typeof token !== 'string' || token.length < 8 || token.length > 64 || !b) return 'bad'
    let i = this.seats.findIndex((s) => s?.token === token)
    if (i < 0) {
      // A seat someone left in the lobby is free again.
      i = this.seats.findIndex((s) => !s || (!s.here && this.phase === 'lobby'))
      if (i < 0) return 'full'
      this.seats[i] = { token, name: nameOf(name), build: b, here: true, ready: false, gone: 0 }
      this.score = [0, 0]
    } else { const s = this.seats[i]!; s.here = true; s.name = nameOf(name); if (this.phase === 'lobby') s.build = b }
    this.tell()
    if (this.phase !== 'lobby' && this.world) { this.send(i, this.startMsg()); if (this.phase !== 'launch') this.send(i, { t: 'go' }) }
    return i
  }
  leave(i: number, forGood: boolean) {
    const s = this.seats[i]
    if (!s) return
    s.here = false; s.ready = false; s.gone = this.now()
    if (this.phase === 'lobby') { if (forGood) this.seats[i] = null }
    else if (forGood) this.forfeit(i)
    this.tell()
  }
  handle(i: number, m: ToServer) {
    const s = this.seats[i]
    if (!s) return
    if (m.t === 'build') { const b = cleanBuild(m.build); if (b && this.phase === 'lobby') { s.build = b; s.name = nameOf(m.name); this.tell() } }
    if (m.t === 'ready' && this.phase === 'lobby') { s.ready = !!m.on; if (this.seats.every((p) => p?.ready && p.here)) { this.score = [0, 0]; this.round = 0; this.begin() } this.tell() }
    if (m.t === 'even' && this.phase === 'lobby') { this.even = !!m.on; this.tell() }
    if (m.t === 'arena' && this.phase === 'lobby' && Object.hasOwn(ARENAS, m.id)) { this.arena = m.id; this.tell() }
    if (m.t === 'launch' && this.phase === 'launch' && !this.launched[i] && isFinite(m.a) && isFinite(m.p)) { this.launched[i] = { a: m.a, p: Math.max(0, Math.min(1, m.p)) }; if (this.launched.every(Boolean)) this.go() }
    if (m.t === 'dash' && this.phase === 'fight' && isFinite(m.x) && isFinite(m.y)) this.world?.dash(i, m.x, m.y)
    if (m.t === 'special' && this.phase === 'fight') this.world?.special(i)
  }
  /** Called about 30 times a second while a match is on. */
  tick() {
    const now = this.now(), w = this.world
    if (this.phase === 'lobby' || !w) return
    this.seats.forEach((s, i) => { if (s && !s.here && now - s.gone > AWAY_MS) this.forfeit(i) })
    if (this.phase === 'launch') { if (now > this.until) this.go(); return }
    this.owed = Math.min(0.25, this.owed + (now - this.last) / 1000); this.last = now
    while (this.owed >= DT) { w.step(); this.owed -= DT }
    this.ev.push(...w.ev); w.ev.length = 0
    this.both({ t: 'f', f: pack(snap(w), this.ev) }); this.ev = []
    if (w.result && this.phase === 'fight') {
      this.phase = 'pause'; this.score[w.result.winner]++; this.after = now + 4200
      this.both({ t: 'end', winner: w.result.winner, how: w.result.how, score: [...this.score], over: this.score[w.result.winner] >= WINS })
    } else if (this.phase === 'pause' && now > this.after) {
      if (Math.max(...this.score) >= WINS) this.finish(); else this.begin()
    }
  }
  get busy() { return this.phase !== 'lobby' }

  private begin() {
    const [a, b] = this.loads()
    this.world = new World(a, b, ARENAS[this.arena], 1 + Math.floor(Math.random() * 1e9))
    this.launched = [null, null]; this.phase = 'launch'; this.until = this.now() + LAUNCH_MS; this.round++; this.ev = []
    this.both(this.startMsg())
    this.both({ t: 'f', f: pack(snap(this.world), []) })
  }
  private go() {
    const w = this.world!
    this.launched.forEach((l, i) => { const t = w.tops[i]; w.launch(i, l?.a ?? Math.atan2(-t.y, -t.x), l?.p ?? 0.4) })
    this.phase = 'fight'; this.last = this.now(); this.owed = 0
    this.both({ t: 'go' })
  }
  private forfeit(i: number) {
    if (this.phase === 'lobby') return
    this.score = i ? [WINS, 0] : [0, WINS]
    this.both({ t: 'end', winner: 1 - i, how: 'left', score: [...this.score], over: true })
    this.finish()
  }
  private finish() {
    this.phase = 'lobby'; this.world = null
    this.seats = this.seats.map((s) => (s?.here ? { ...s, ready: false } : null))
    this.tell()
  }
  private loads(): [Loadout, Loadout] { const f = (i: number) => { const b = this.seats[i]!.build; return this.even ? even(b) : b }; return [f(0), f(1)] }
  private startMsg(): ToClient { return { t: 'start', arena: this.arena, loads: this.loads(), names: [this.seats[0]!.name, this.seats[1]!.name], round: this.round, score: [...this.score], left: Math.max(0, this.until - this.now()) } }
  private both(m: ToClient) { this.send(0, m); this.send(1, m) }
  private tell() { for (const i of [0, 1]) this.send(i, { t: 'room', code: this.code, you: i, even: this.even, arena: this.arena, score: this.score, phase: this.phase, seats: this.seats.map((s) => s && { name: s.name, here: s.here, ready: s.ready, build: s.build }) }) }
}
const nameOf = (n: unknown) => (typeof n === 'string' ? n.replace(/\s+/g, ' ').trim().slice(0, 16) : '') || 'Player'
