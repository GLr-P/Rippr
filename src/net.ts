// The connection to an online room: joins, reconnects, passes messages on.
import type { ToClient, ToServer, RoomView } from '../shared/net.ts'
import type { Loadout } from '../shared/stats.ts'

const token = () => { let t = sessionStorage.getItem('rippr.seat'); if (!t) { t = crypto.randomUUID(); sessionStorage.setItem('rippr.seat', t) } return t }
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => 'ABCDEFGHJKLMNPRSTUVWXYZ'[b % 23]).join('')

export class Net {
  room: RoomView | null = null; ping = 0; trouble = ''
  private ws: WebSocket | null = null; private done = false; private tries = 0; private beat = 0
  code: string; private who: () => { name: string; build: Loadout }; private on: (m: ToClient) => void; private changed: () => void
  constructor(code: string, who: () => { name: string; build: Loadout }, on: (m: ToClient) => void, changed: () => void) { this.code = code; this.who = who; this.on = on; this.changed = changed; this.open() }
  private open() {
    const ws = (this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${this.code}`))
    ws.onopen = () => { this.trouble = ''; this.say({ t: 'join', token: token(), ...this.who() }); clearInterval(this.beat); this.beat = window.setInterval(() => this.say({ t: 'ping', at: performance.now() }), 5000); this.say({ t: 'ping', at: performance.now() }) }
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data) as ToClient
      if (m.t === 'pong') { this.ping = Math.round(performance.now() - m.at); return this.changed() }
      if (m.t === 'no') { this.done = true; this.trouble = { full: 'That room already has two players.', idle: 'The room closed because nothing happened for a while.', elsewhere: 'You opened this room in another tab.' }[m.why] ?? 'Couldn’t join that room.'; this.room = null; clearInterval(this.beat); return this.changed() }
      if (m.t === 'room') { this.room = m; this.tries = 0; this.changed() }
      this.on(m)
    }
    ws.onclose = () => { clearInterval(this.beat); if (this.done || this.ws !== ws) return; if (++this.tries > 8) { this.trouble = 'Lost the connection to the room.'; this.room = null; return this.changed() } this.trouble = 'Reconnecting'; this.changed(); setTimeout(() => !this.done && this.open(), Math.min(4000, 400 * this.tries)) }
  }
  say(m: ToServer) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)) }
  leave() { this.done = true; this.say({ t: 'leave' }); clearInterval(this.beat); this.ws?.close() }
}
