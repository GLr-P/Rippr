// Everything that lives outside the screens: the save, the canvas loop, the current fight and the online room.
import { useEffect, useReducer } from 'preact/hooks'
import * as E from '../shared/economy.ts'
import type { Save, Tier, Prize, Slot } from '../shared/economy.ts'
import { foeAt, CHAPTERS } from '../shared/campaign.ts'
import type { Loadout } from '../shared/stats.ts'
import type { ToClient } from '../shared/net.ts'
import { FL, type Frame } from '../shared/frame.ts'
import { Stage, Showroom, paintThumbs, type Rect } from './render/stage.ts'
import { FightView } from './render/view.ts'
import { LocalFight, NetFight, type Source, type Over } from './fight.ts'
import { Net } from './net.ts'
import { sfx, playEvents, whir, wake } from './sfx.ts'
import * as THREE from 'three'

export type Tab = 'play' | 'build' | 'caps' | 'shop' | 'online'
export interface Result { over: Over; coins: number; tier?: Tier; first?: boolean; stage?: number }
const KEY = 'rippr.save'

class App {
  s: Save; tab: Tab = 'play'; stage = 0
  fight: Source | null = null; kind: 'campaign' | 'try' | 'online' = 'campaign'; result: Result | null = null
  /** Shown while opening capsules. */
  opening: { tier: Tier; prizes: Prize[] | null; coins: number } | null = null
  net: Net | null = null; frame: Frame | null = null; power = 0; tryKey = ''
  toast = ''; slot: Slot = 'w'
  dev = new URLSearchParams(location.search).has('dev')
  private subs = new Set<() => void>(); private st!: Stage; private show!: Showroom; private view: FightView | null = null
  private last = 0; private doneT = 0; private powerT = 0; private aimAt = 0; private dirty = false; private saveT = 0
  /** Things that change every frame are written straight to the page by the fight screen. */
  onFrame: ((f: Frame) => void) | null = null
  constructor() {
    let raw: unknown = null
    try { raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { /* start fresh */ }
    this.s = E.repair(raw, Date.now()); this.stage = Math.min(this.s.beaten, 47); this.s.deals = E.dealsFor(Date.now())
  }
  start() {
    this.st = new Stage(document.getElementById('stage') as HTMLCanvasElement); this.show = new Showroom(this.st.env)
    this.show.set(this.s.build)
    const c = document.getElementById('stage')!
    let down: { x: number } | null = null
    c.addEventListener('pointerdown', (e) => { wake(); if (this.fight) return this.touch(e); down = { x: e.clientX } })
    c.addEventListener('pointermove', (e) => { if (this.fight) { if (this.fight.phase === 'aim') this.point(e) } else if (down) { this.show.drag -= (e.clientX - down.x) * 0.45; down.x = e.clientX } })
    addEventListener('pointerup', () => (down = null)); addEventListener('pointerdown', () => wake(), { once: true })
    addEventListener('keydown', (e) => this.key(e))
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.write(); whir(0) } })
    addEventListener('pagehide', () => this.write())
    // Another tab saved: take its version instead of overwriting it.
    addEventListener('storage', (e) => { if (e.key === KEY && e.newValue && !this.fight) { try { this.s = E.repair(JSON.parse(e.newValue), Date.now()); this.dirty = false; this.show.set(this.s.build); this.tell() } catch { /* ignore */ } } })
    requestAnimationFrame((t) => { this.last = t; this.loop(t) })
  }
  tell() { for (const f of this.subs) f() }
  sub(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f) } }
  /** Something in the save changed. */
  changed() { this.dirty = true; if (this.net?.room?.phase === 'lobby') this.net.say({ t: 'build', name: this.s.name, build: E.ready(this.s) }); this.write(); this.tell() }
  write() { if (this.dirty) { this.dirty = false; try { localStorage.setItem(KEY, JSON.stringify(this.s)) } catch { /* private mode */ } } }
  say(t: string) { this.toast = t; this.tell(); clearTimeout(this.saveT); this.saveT = window.setTimeout(() => { this.toast = ''; this.tell() }, 2200) }

  go(t: Tab) { this.tab = t; if (t !== 'build') this.show.mode = 'top'; this.preview(null); this.tell() }
  /** Shows the build, or the build with one other item on. */
  preview(key: string | null) { this.show.set(key ? withItem(this.s.build, key) : this.s.build) }
  display(o: { rect?: Rect; run?: boolean; down?: boolean }) { if (o.rect) this.show.rect = o.rect; if (o.run !== undefined && this.show.mode !== 'capsule') this.show.mode = o.run ? 'run' : 'top'; if (o.down !== undefined) this.show.lookDown(o.down) }

  // ---- items ----
  equip(key: string, chip = 0) {
    const b = this.s.build
    if (key[0] === 'm') { const id = key.slice(2); if (b.m[0] === id || b.m[1] === id) b.m[b.m[0] === id ? 0 : 1] = ''; else if (!b.m[0]) b.m[0] = id; else if (!b.m[1]) b.m[1] = id; else b.m[chip] = id }
    else this.s.build = withItem(b, key)
    this.s.fresh = this.s.fresh.filter((k) => k !== key)
    sfx.equip(); this.show.set(this.s.build); this.changed()
  }
  useSet(i: number) { E.useSet(this.s, i); this.show.set(this.s.build); sfx.equip(); this.changed() }
  isOn(key: string) { const b = this.s.build, id = key.slice(2); return { w: b.w === id, a: b.a === id, t: b.t === id, c: b.c === id, m: b.m.includes(id), f: b.look.frame === id, k: b.look.skin === id, e: b.look.emblem === id, l: b.look.trail === id, u: b.look.aura === id }[key[0]] ?? false }
  upgrade(key: string) { if (E.upgrade(this.s, key)) { sfx.up(); this.changed() } else sfx.no() }
  buy(key: string) { const p = E.price(this.s, key); if (this.s.own[key] || this.s.coins < p || !E.canBuy(this.s, key)) return sfx.no(); this.s.coins -= p; E.gain(this.s, key); sfx.coin(); this.say(`${E.item(key).name} is yours`); this.changed() }
  workshop(id: string) { const lv = this.s.shop[id] ?? 0, c = E.shopCost(id, lv); if (lv >= E.SHOP[id].max || this.s.coins < c) return sfx.no(); this.s.coins -= c; this.s.shop[id] = lv + 1; sfx.up(); this.changed() }
  collect() { const n = E.collect(this.s, Date.now()); if (n > 0) { sfx.coin(); this.say(`+${n.toLocaleString('en')} coins`) } this.changed() }

  // ---- capsules ----
  buyCapsule(t: Tier) { const p = E.CAPSULES[t].price; if (this.s.coins < p) return sfx.no(); this.s.coins -= p; this.s.caps[t]++; sfx.coin(); this.changed() }
  openCapsule(t: Tier) { if (this.s.caps[t] <= 0) return; this.opening = { tier: t, prizes: null, coins: 0 }; this.show.capsule(t); sfx.rattle(); this.tell() }
  crack() {
    const o = this.opening
    if (!o || o.prizes) return
    const r = E.open(this.s, o.tier, Math.random)
    if (!r) return this.closeCapsule()
    o.prizes = r.prizes; o.coins = r.coins
    const best = Math.max(...r.prizes.map((p) => E.item(p.key).r))
    this.show.openCapsule(['#cfd5dd', '#3a9bff', '#b04aff', '#ffc02a'][best]); sfx.open(best); this.changed()
  }
  closeCapsule() { this.opening = null; this.show.mode = 'top'; this.show.set(this.s.build); this.tell() }

  // ---- fights ----
  campaign(n: number) { const f = foeAt(n); this.stage = n; this.kind = 'campaign'; this.begin(new LocalFight(CHAPTERS[f.chapter].arena, [E.ready(this.s), f.l], [this.s.name || 'You', f.name], f.skill)) }
  /** A practice fight with an item you may not own yet. */
  tryOut(key: string) { this.tryKey = key; this.kind = 'try'; const f = foeAt(Math.min(this.s.beaten, 47)); const l = { ...E.ready(this.s) }; this.begin(new LocalFight('classic', [{ ...withItem(l, key), lv: l.lv, up: l.up }, { ...f.l, up: { ...f.l.up, atk: 0.6 } }], [this.s.name || 'You', f.name], 0.35)) }
  begin(src: Source) {
    this.view?.dispose(); this.result = null; this.doneT = 0; this.powerT = 0; this.power = 0
    this.view = new FightView(src.arena, src.loads, this.st.env, document.getElementById('over') as HTMLCanvasElement); this.view.me = src.me
    const extra = this.view.spares(); this.view.scene.add(extra); this.st.post.prepare(this.view.scene, this.view.camera); this.view.scene.remove(extra)
    this.aimAt = src.me ? Math.PI + 0.35 : 0.35; if (src.me === 0) this.aimAt = 0.35
    this.fight = src; this.frame = null; document.body.classList.add('fighting'); this.tell()
  }
  quit() { if (this.kind === 'campaign' && this.fight?.phase === 'run' && !this.result) { E.lose(this.s, this.stage); this.changed() } this.end() }
  end() { this.view?.dispose(); this.view = null; this.fight = null; this.result = null; this.frame = null; whir(0); document.body.classList.remove('fighting'); this.stage = Math.min(this.stage, this.s.beaten, 47); this.tell() }
  private spot(e: PointerEvent) { return this.view?.pick(e.clientX / innerWidth, e.clientY / innerHeight) ?? null }
  private point(e: PointerEvent) { const p = this.spot(e), t = this.frame?.tops[this.fight!.me]; if (p && t && Math.hypot(p[0] - t.x, p[1] - t.y) > 0.6) this.aimAt = Math.atan2(p[1] - t.y, p[0] - t.x) }
  private touch(e: PointerEvent) {
    const f = this.fight!, p = this.spot(e), t = this.frame?.tops[f.me]
    if (!p || !t || this.result) return
    if (f.phase === 'aim') { if (this.powerT < 0.25) return; this.point(e); f.launch(this.aimAt, this.power); this.tell() }
    else if (f.phase === 'run') f.dash(p[0] - t.x, p[1] - t.y)
  }
  private keys = new Set<string>()
  private key(e: KeyboardEvent) {
    const f = this.fight
    if (!f || e.repeat || (e.target as HTMLElement)?.tagName === 'INPUT') return
    if (e.code === 'Escape' && this.kind !== 'online') return this.quit()
    if (e.code === 'Space') { e.preventDefault(); if (f.phase === 'aim' && this.powerT > 0.25) { f.launch(this.aimAt, this.power); this.tell() } else f.special(); return }
    const dirs: Record<string, [number, number]> = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }
    if (!dirs[e.code]) return
    e.preventDefault(); this.keys.add(e.code)
    // Wait a moment, so two keys together make a diagonal.
    if (this.keys.size === 1) setTimeout(() => { let x = 0, y = 0; for (const k of this.keys) { x += dirs[k][0]; y += dirs[k][1] } this.keys.clear(); if (x || y) { if (f.phase === 'aim') this.aimAt = Math.atan2(y, x); else f.dash(x, y) } }, 45)
  }

  // ---- online ----
  connect(code: string) {
    this.net?.leave()
    this.net = new Net(code, () => ({ name: this.s.name, build: E.ready(this.s) }), (m) => this.heard(m), () => this.tell())
    history.replaceState(null, '', '/' + code + location.search); this.tell()
  }
  leaveRoom() { this.net?.leave(); this.net = null; history.replaceState(null, '', '/' + location.search); if (this.kind === 'online' && this.fight) this.end(); this.tell() }
  private heard(m: ToClient) {
    const n = this.net!
    if (m.t === 'start') { const me = n.room?.you ?? 0; this.kind = 'online'; this.begin(new NetFight(m, me, (x) => n.say(x))); this.aimAt = me ? Math.PI + 0.35 : 0.35 }
    if (this.fight instanceof NetFight && this.kind === 'online') {
      const f = this.fight
      if (m.t === 'go') { f.phase = 'run'; this.tell() }
      if (m.t === 'f') f.push(m.f)
      if (m.t === 'end' && !f.over?.final) { f.over = { won: m.winner === f.me, how: m.how, score: f.me ? [m.score[1], m.score[0]] : m.score, final: m.over }; if (m.over && f.over.won) { this.s.pvpWins++; this.s.coins += 60; this.s.caps.plain++; this.changed() } else if (m.over) { this.s.coins += 25; this.changed() } if (m.how === 'left') { f.phase = 'run'; this.doneT = 1 } }
    }
    // The room is back in the lobby and nothing is on screen: close the fight.
    if (m.t === 'room' && m.phase === 'lobby' && this.fight && this.kind === 'online' && !this.fight.over) this.end()
  }

  // ---- every frame ----
  private loop(t: number) {
    requestAnimationFrame((n) => this.loop(n))
    const real = Math.min(0.1, (t - this.last) / 1000); this.last = t
    if (document.hidden) return
    const f = this.fight
    if (!f || !this.view) { this.st.post.mood = { shade: '#1a2a6a', dark: 0.6 }; this.st.post.kick = 0; this.show.draw(real, this.st); paintThumbs(); return }
    const slow = f.over && !(f instanceof NetFight) ? (this.doneT < 0.9 ? 0.16 : this.doneT < 1.5 ? 0.4 : 1) : 1
    if (f.phase === 'aim') { this.powerT += real; const u = (this.powerT / 0.85) % 2; this.power = u < 1 ? u : 2 - u }
    const { f: fr, ev } = f.tick(real * slow)
    if (!fr) return
    this.frame = fr
    this.view.aim = f.phase === 'aim' ? { ang: this.aimAt } : null
    if (f.over) { this.doneT += real; const l = fr.tops[f.over.won ? 1 - f.me : f.me]; this.view.focus = this.doneT < 1.9 && f.over.how !== 'left' ? new THREE.Vector3(Math.max(-9, Math.min(9, l.x)), 1, Math.max(-9, Math.min(9, l.y))) : null; if (this.doneT > 2 && !this.result) this.finish() }
    playEvents(ev); whir(f.phase === 'run' && !f.over ? 0.3 + 0.7 * fr.tops.reduce((a, q) => a + (q.fl & FL.out ? 0 : q.hp / q.max), 0) / 2 : 0)
    this.view.lite = this.st.post.level > 2; this.view.draw(fr, ev, real * slow, this.st.w, this.st.h)
    this.st.post.mood = { shade: this.view.mood.left, dark: 0.8 }; this.st.post.kick = this.view.kick; this.st.render(this.view.scene, this.view.camera); if (f.phase === 'run') this.st.watch(real)
    this.onFrame?.(fr)
  }
  private finish() {
    const o = this.fight!.over!
    if (this.kind === 'campaign') { if (o.won) { const r = E.win(this.s, this.stage, o.how === 'ring'); this.result = { over: o, coins: r.coins, tier: r.tier, first: r.first, stage: this.stage } } else this.result = { over: o, coins: E.lose(this.s, this.stage), stage: this.stage }; this.changed() }
    else this.result = { over: o, coins: this.kind === 'online' && o.final ? (o.won ? 60 : 25) : 0, tier: this.kind === 'online' && o.final && o.won ? 'plain' : undefined }
    o.won ? sfx.win() : sfx.lose(); this.tell()
  }
}
export function withItem(b: Loadout, key: string): Loadout {
  const id = key.slice(2), look = { ...b.look }
  switch (key[0]) {
    case 'w': return { ...b, w: id }; case 'a': return { ...b, a: id }; case 't': return { ...b, t: id }; case 'c': return { ...b, c: id }
    case 'm': return b.m.includes(id) ? b : { ...b, m: [id, b.m[1]] }
    case 'f': look.frame = id; break; case 'k': look.skin = id; break; case 'e': look.emblem = id; break; case 'l': look.trail = id; break; case 'u': look.aura = id; break
  }
  return { ...b, look }
}
export const app = new App()
export function useApp() { const [, f] = useReducer((n: number, _: void) => n + 1, 0); useEffect(() => app.sub(() => f()), []); return app }
;(window as unknown as { app: App }).app = app
