// Cloudflare side: static pages, one Durable Object per room, and one per parked save.
import { DurableObject } from 'cloudflare:workers'
import { Match } from './match.ts'
import type { ToClient, ToServer } from '../shared/net.ts'

const IDLE = 20 * 60_000

export class Room extends DurableObject {
  match: Match | null = null
  sockets: (WebSocket | null)[] = [null, null]
  touched = 0
  timer: ReturnType<typeof setInterval> | null = null
  watch: ReturnType<typeof setInterval> | null = null

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a websocket', { status: 426 })
    const code = new URL(req.url).pathname.slice(4)
    const [client, ws] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]
    ;(ws as unknown as { accept(): void }).accept()
    this.match ??= new Match(code, (i, m) => { const s = this.sockets[i]; if (s) this.raw(s, m) })
    this.touched = Date.now()
    this.watch ??= setInterval(() => this.idle(), 60_000)
    let me = -1, n = 0, since = Date.now()
    ws.addEventListener('message', (e) => {
      if (typeof e.data !== 'string' || e.data.length > 4000) return
      // Nobody taps this fast: stop answering a flood.
      if (Date.now() - since > 1000) { since = Date.now(); n = 0 }
      if (++n > 60) return
      let m: ToServer
      try { m = JSON.parse(e.data) } catch { return }
      if (!m || typeof m !== 'object') return
      if (m.t === 'ping') return this.raw(ws, { t: 'pong', at: m.at })
      this.touched = Date.now()
      const g = this.match
      if (!g) return
      if (m.t === 'join') {
        if (me >= 0) return
        const seat = g.seats.findIndex((s) => s?.token === m.token)
        // The seat's socket has to be known before joining sends anything.
        const free = seat >= 0 ? seat : g.seats.findIndex((s) => !s || (!s.here && !g.busy))
        const old = free >= 0 ? this.sockets[free] : null
        if (free >= 0) this.sockets[free] = ws
        const r = g.join(m.token, m.name, m.build)
        if (typeof r === 'string') { if (free >= 0) this.sockets[free] = old; this.raw(ws, { t: 'no', why: r }); ws.close(4000, r); return }
        me = r
        if (old && old !== ws) { this.raw(old, { t: 'no', why: 'elsewhere' }); try { old.close(4002, 'elsewhere') } catch { /* gone */ } }
        return
      }
      if (me < 0 || this.sockets[me] !== ws) return
      if (m.t === 'leave') { this.gone(me, ws, true); try { ws.close(1000) } catch { /* gone */ } return }
      g.handle(me, m)
      if (g.busy) this.timer ??= setInterval(() => { try { g.tick() } catch (err) { console.error(err) } if (!g.busy && this.timer) { clearInterval(this.timer); this.timer = null } }, 33)
    })
    const bye = () => { if (me >= 0) this.gone(me, ws, false) }
    ws.addEventListener('close', bye); ws.addEventListener('error', bye)
    return new Response(null, { status: 101, webSocket: client } as ResponseInit)
  }
  raw(ws: WebSocket, m: ToClient) { try { ws.send(JSON.stringify(m)) } catch { /* closing */ } }
  gone(i: number, ws: WebSocket, forGood: boolean) { if (this.sockets[i] !== ws) return; this.sockets[i] = null; this.match?.leave(i, forGood) }
  idle() {
    if (this.sockets.some(Boolean) && Date.now() - this.touched < IDLE) return
    this.sockets.forEach((ws, i) => { if (ws) { this.raw(ws, { t: 'no', why: 'idle' }); try { ws.close(4001, 'idle') } catch { /* gone */ } } this.sockets[i] = null })
    for (const t of [this.timer, this.watch]) if (t) clearInterval(t)
    this.timer = this.watch = null; this.match = null
  }
}

/** Holds one save under a code for a week, so it can be picked up on another device. */
export class Locker extends DurableObject {
  async fetch(req: Request): Promise<Response> {
    const s = (this.ctx as unknown as { storage: { put(k: string, v: string): Promise<void>; get(k: string): Promise<string | undefined>; setAlarm(t: number): Promise<void> } }).storage
    if (req.method === 'POST') { await s.put('save', await req.text()); await s.setAlarm(Date.now() + 7 * 86400_000); return new Response('ok') }
    const v = await s.get('save')
    return v ? new Response(v, { headers: { 'content-type': 'application/json' } }) : new Response('none', { status: 404 })
  }
  async alarm() { await (this.ctx as unknown as { storage: { deleteAll(): Promise<void> } }).storage.deleteAll() }
}

interface NS { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request | string, i?: RequestInit): Promise<Response> } }
interface Env { ROOMS: NS; LOCKERS: NS; ASSETS: { fetch(r: Request): Promise<Response> } }
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (new URL(req.url).pathname.startsWith('/files/')) {
      // While a new version spreads, a file can be missing for a few seconds and the page comes back instead. That must never be kept.
      const r = await env.ASSETS.fetch(req)
      if (r.headers.get('content-type')?.includes('text/html')) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })
      const h = new Headers(r.headers); if (r.ok) h.set('cache-control', 'public, max-age=31536000, immutable')
      return new Response(r.body, { status: r.status, headers: h })
    }
    const path = new URL(req.url).pathname
    const room = path.match(/^\/ws\/([A-Z]{4})$/)?.[1]
    if (room) return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(req)
    if (path === '/save' && req.method === 'POST') {
      const body = await req.text()
      if (body.length > 60_000) return new Response('too big', { status: 413 })
      try { if (JSON.parse(body)?.v !== 1) throw 0 } catch { return new Response('bad', { status: 400 }) }
      const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => LETTERS[b % LETTERS.length]).join('')
      await env.LOCKERS.get(env.LOCKERS.idFromName(code)).fetch('https://locker/', { method: 'POST', body })
      return Response.json({ code })
    }
    const code = path.match(/^\/save\/([A-Z0-9]{8})$/)?.[1]
    if (code && req.method === 'GET') return env.LOCKERS.get(env.LOCKERS.idFromName(code)).fetch('https://locker/')
    return new Response('Not found', { status: 404 })
  },
}
