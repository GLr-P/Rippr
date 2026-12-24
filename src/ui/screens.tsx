import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { app, useApp } from '../app.ts'
import * as E from '../../shared/economy.ts'
import type { Slot, Tier } from '../../shared/economy.ts'
import { CHAPTERS, foeAt, STAGES } from '../../shared/campaign.ts'
import { ARENAS } from '../../shared/arenas.ts'
import { WEAPONS } from '../../shared/weapons.ts'
import { ARMORS, CLASSES, CORES, TIPS } from '../../shared/gear.ts'
import { statsOf, MAX_LEVEL, BASE_HP } from '../../shared/stats.ts'
import { newCode } from '../net.ts'
import { soundOn, setSound, sfx, wake } from '../sfx.ts'
import { NAME } from '../../shared/name.ts'
import { WINS } from '../../shared/net.ts'
import { Icon, Coins, Scraps, Pic, TopPic, Rarity, Ball } from './bits.tsx'

const wide = () => innerWidth >= 900

export function Main() {
  const a = useApp(), panel = useRef<HTMLDivElement>(null), [menu, setMenu] = useState(false), s = a.s
  useLayoutEffect(() => {
    const fit = () => { if (a.opening) return a.display({ rect: { x: 0, y: 0.02, w: 1, h: a.opening.prizes ? 0.45 : 0.85 } }); const r = panel.current?.getBoundingClientRect(); if (!r) return; a.display({ rect: wide() ? { x: 0, y: 0.08, w: r.left / innerWidth, h: 0.8 } : { x: 0, y: 0.05, w: 1, h: r.top / innerHeight - 0.05 } }) }
    fit(); addEventListener('resize', fit); return () => removeEventListener('resize', fit)
  })
  useEffect(() => { panel.current?.scrollTo(0, 0) }, [a.tab])
  if (a.opening) return <Opening />
  const caps = s.caps.plain + s.caps.chrome + s.caps.gold
  const T = (p: { id: typeof a.tab; name: string; n?: number }) => <button aria-current={a.tab === p.id ? 'page' : undefined} onClick={() => { sfx.tap(); a.go(p.id) }}>{Icon[p.id]()}{p.name}{p.n ? <span class="dot">{p.n > 99 ? '99' : p.n}</span> : null}</button>
  return <div>
    <div class="top">
      <span class="logo">{NAME}</span>
      <span class="chipbox"><Coins n={s.coins} /></span><span class="chipbox"><Scraps n={s.scrap} /></span>
      <button class="iconbtn" aria-label="Settings" onClick={() => setMenu(true)}>{Icon.gear()}</button>
    </div>
    <div class="panel" ref={panel}>{a.tab === 'play' ? <Play /> : a.tab === 'build' ? <Build /> : a.tab === 'caps' ? <Caps /> : a.tab === 'shop' ? <Shop /> : <Online />}</div>
    <nav class="nav"><T id="play" name="Campaign" /><T id="build" name="Build" n={s.fresh.length} /><T id="caps" name="Capsules" n={caps} /><T id="shop" name="Shop" /><T id="online" name="1v1" /></nav>
    {a.toast && <div class="toast" role="status">{a.toast}</div>}
    {menu && <Settings close={() => setMenu(false)} />}
  </div>
}

// ---- campaign ----
function Jar() {
  const a = useApp(), [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t) }, [])
  const n = E.jar(a.s, Date.now()), full = E.incomePerMin(a.s) * E.jarHours(a.s) * 60
  return <div class="jar"><div class="fill" style={{ flex: 1 }}><b>Coin jar</b><div class="soft num">{E.incomePerMin(a.s).toFixed(0)} coins a minute, also while you’re away{n >= Math.floor(full) ? '. It’s full' : ''}</div></div><button class="btn quiet"  disabled={n < 1} onClick={() => a.collect()}><Coins n={n} /></button></div>
}
function Play() {
  const a = useApp(), s = a.s, [ch, setCh] = useState(Math.floor(a.stage / 6))
  const c = CHAPTERS[ch], n = Math.floor(a.stage / 6) === ch ? a.stage : Math.min(ch * 6 + 5, Math.max(ch * 6, Math.min(s.beaten, STAGES - 1)))
  const f = foeAt(n), locked = n > s.beaten, won = n < s.beaten, r = E.reward(s, n)
  useEffect(() => setCh(Math.floor(a.stage / 6)), [a.stage])
  const move = (d: number) => { const k = ch + d; setCh(k); a.stage = Math.min(k * 6 + 5, Math.max(k * 6, Math.min(s.beaten, STAGES - 1))); sfx.tap(); a.tell() }
  return <div class="stack">
    <div class="row"><button class="arrowbtn" aria-label="Previous bowl" disabled={ch === 0} onClick={() => move(-1)}>{Icon.left()}</button><div class="fill" style={{ textAlign: 'center' }}><h2>{ch + 1}. {c.name}</h2><div class="soft">{c.text}</div></div><button class="arrowbtn" aria-label="Next bowl" disabled={ch === 7} onClick={() => move(1)}>{Icon.right()}</button></div>
    <div class="foes">{[0, 1, 2, 3, 4, 5].map((i) => { const k = ch * 6 + i, q = foeAt(k); return <button key={k} class={`foe ${q.boss ? 'boss' : ''} ${k < s.beaten ? 'won' : k > s.beaten ? 'lock' : ''}`} aria-pressed={k === n} aria-label={k > s.beaten ? 'Locked' : q.name} onClick={() => { a.stage = k; sfx.tap(); a.tell() }}><TopPic l={q.l} /></button> })}</div>
    <div class={'versus ' + (f.boss ? 'boss' : '')}>{locked ? null : <TopPic l={f.l} />}<div class="facts"><h2>{locked ? 'Locked' : f.name}</h2>{locked ? <span class="soft">Beat everyone before them first.</span> : <><span class="soft">{f.boss ? 'Boss, level' : 'Level'} {f.level}</span><span>{WEAPONS[f.l.w].name}</span><span>{ARMORS[f.l.a].name}</span><span>Special: {CORES[f.l.c].special}</span></>}</div></div>
    <button class="btn go tall wide" disabled={locked} onClick={() => { wake(); a.campaign(n) }}>{won ? 'Fight again' : 'Fight'}</button>
    <Sets />
    {!locked && <div class="row soft" style={{ justifyContent: 'center', color: 'inherit' }}>For a win: <Coins n={r.coins} /> <span style={{ display: 'inline-flex', transform: 'scale(.45)', margin: '-20px -14px' }}><Ball t={r.tier} /></span> {E.CAPSULES[r.tier].name.toLowerCase()}</div>}
    <Jar />
  </div>
}

// ---- build ----
const BARS: [string, (s: ReturnType<typeof statsOf>) => number][] = [
  ['Spin', (s) => (s.hp - BASE_HP * 0.8) / (BASE_HP * 1.6)], ['Damage', (s) => (s.atk - 0.6) / 1.6], ['Defense', (s) => (s.def + 0.15) / 0.95], ['Speed', (s) => (s.spd - 0.6) / 1.3], ['Push', (s) => (s.kb - 0.6) / 1.6], ['Weight', (s) => (s.mass - 0.6) / 1.1], ['Grip', (s) => (s.grip - 0.6) / 2], ['Recharge', (s) => (s.chg - 0.6) / 1.5],
]
const SLOT_ORDER: Slot[] = ['w', 'a', 't', 'c', 'm', 'f', 'k', 'e', 'l', 'u']
const sortKeys = (keys: string[], s: E.Save) => keys.sort((x, y) => (s.own[y] ? 1 : 0) - (s.own[x] ? 1 : 0) || E.item(y).r - E.item(x).r || E.item(x).name.localeCompare(E.item(y).name))
const LABEL: Record<Slot, string> = { w: 'Weapon', a: 'Armor', t: 'Tip', c: 'Core', m: 'Chips', f: 'Frame', k: 'Skin', e: 'Emblem', l: 'Trail', u: 'Aura' }
export function describe(key: string) {
  const it = E.item(key), id = key.slice(2)
  if (key[0] === 'w') return { sub: WEAPONS[id].kind, text: it.text! }
  if (key[0] === 'a') { const c = CLASSES[ARMORS[id].cls]; return { sub: c.name, text: `${c.text}. ${it.text}` } }
  if (key[0] === 'c') return { sub: 'Special: ' + CORES[id].special, text: it.text! }
  if (key[0] === 't') return { sub: 'Tip', text: TIPS[id].text }
  return { sub: LABEL[key[0] as Slot].replace('Chips', 'Chip'), text: it.text ?? 'Looks only.' }
}
/** Saved builds: tap one to put it on. */
function Sets({ edit, used }: { edit?: boolean; used?: () => void }) {
  const a = useApp(), s = a.s, cur = s.sets[s.set], same = cur && E.sameBuild(cur.build, s.build), [sure, setSure] = useState(false)
  useEffect(() => setSure(false), [s.set])
  if (!edit && !s.sets.length) return null
  return <div class="stack" style={{ gap: '10px' }}><div class="row"><h3 class="fill">Saved builds</h3><span class="soft num">{s.sets.length} of {E.MAX_SETS}</span></div>
    <div class="sets">{s.sets.map((q, i) => <button class="set" key={i} aria-pressed={i === s.set} onClick={() => { a.useSet(i); used?.() }}><TopPic l={q.build} /><span>{q.name}</span></button>)}
      {edit && s.sets.length < E.MAX_SETS && <button class="set add" onClick={() => { E.saveSet(s); sfx.equip(); a.changed() }}><span class="pic"><b>+</b></span><span>Save this</span></button>}</div>
    {edit && cur && <div class="row"><input type="text" class="fill" aria-label="Build name" maxLength={16} value={cur.name} onChange={(e) => { cur.name = e.currentTarget.value.trim() || cur.name; a.changed() }} />
      {!same && <button class="btn go" onClick={() => { cur.build = structuredClone(s.build); sfx.up(); a.changed() }}>Save changes</button>}
      <button class="btn quiet" onClick={() => { if (!sure) return setSure(true); E.dropSet(s, s.set); a.changed() }}>{sure ? 'Really?' : 'Delete'}</button></div>}
  </div>
}
function Build() {
  const a = useApp(), s = a.s, slot = a.slot, on = Object.keys(s.own).find((k) => k[0] === slot && a.isOn(k))
  const [sel, setSel] = useState<string | null>(null), key = sel && sel[0] === slot ? sel : on ?? null
  useEffect(() => { a.display({ run: slot === 'l' || slot === 'u', down: slot === 'f' || slot === 'k' || slot === 'e' }); return () => a.display({ run: false, down: false }) }, [slot])
  const keys = sortKeys(Object.keys(E.SLOTS[slot].all).map((i) => `${slot}.${i}`), s), have = keys.filter((k) => s.own[k]).length, st = statsOf(E.ready(s))
  return <div class="stack">
    <Sets edit used={() => setSel(null)} />
    <div class="tabs">{SLOT_ORDER.map((k) => <button key={k} aria-pressed={k === slot} onClick={() => { a.slot = k; setSel(null); a.preview(null); sfx.tap(); a.tell() }}>{LABEL[k]}{s.fresh.some((f) => f[0] === k) && <i />}</button>)}</div>
    {key && <Detail k={key} />}
    {E.GEAR.includes(slot) && <div class="stats">{BARS.map(([n, f]) => <div class="stat" key={n}>{n}<span class="bar"><i style={{ width: `${Math.max(4, Math.min(100, f(st) * 100))}%` }} /></span></div>)}</div>}
    <div class="row"><h3 class="fill">{LABEL[slot]}</h3><span class="soft num">{have} of {keys.length}</span></div>
    {slot === 'm' && <div class="soft">Two chips fit. Tap one that’s on to take it off.</div>}
    <div class="grid">{keys.map((k) => <Tile key={k} k={k} on={a.isOn(k)} picked={k === key} tap={() => { setSel(k); if (s.own[k]) a.equip(k); else { a.preview(k); sfx.tap() } }} />)}</div>
  </div>
}
function Tile({ k, on, picked, tap }: { k: string; on: boolean; picked: boolean; tap: () => void }) {
  const s = app.s, lv = s.own[k]
  return <button class={'tile' + (lv ? '' : ' none')} aria-pressed={picked} onClick={tap}><Pic k={k}>{lv && E.isGear(k) ? <span class="tag">Lv {lv}</span> : null}{on ? <span class="tag on">On</span> : s.fresh.includes(k) ? <span class="tag new">New</span> : null}</Pic>{E.item(k).name}</button>
}
function Detail({ k }: { k: string }) {
  const a = useApp(), s = a.s, it = E.item(k), lv = s.own[k], d = describe(k), c = lv && E.isGear(k) && lv < MAX_LEVEL ? E.upgradeCost(k, lv) : null, p = E.price(s, k), open = E.canBuy(s, k)
  return <div class="detail">
    <div class="row" style={{ alignItems: 'start' }}><Pic k={k} /><div class="fill"><h3>{it.name}</h3><div class="row" style={{ gap: '10px', fontSize: '13px', fontWeight: 650, margin: '3px 0 4px' }}><Rarity r={it.r} /><span>{d.sub}</span></div><div style={{ fontSize: '14px' }}>{d.text}</div></div></div>
    {lv ? E.isGear(k) && (c ? <button class="btn wide" disabled={s.coins < c.coins || s.scrap < c.scrap} onClick={() => a.upgrade(k)}>Upgrade to level {lv + 1} <Coins n={c.coins} /> <Scraps n={c.scrap} /></button> : <b>Level {MAX_LEVEL}, as good as it gets.</b>)
      : <div class="row">{E.isGear(k) && <button class="btn quiet fill"  onClick={() => { wake(); a.tryOut(k) }}>Try it</button>}<button class="btn go fill" disabled={!open || s.coins < p} onClick={() => a.buy(k)}>{open ? <>Buy <Coins n={p} /></> : `Beat bowl ${E.NEEDS[it.r]} first`}</button></div>}
  </div>
}

// ---- capsules ----
function Caps() {
  const a = useApp(), s = a.s, left = 30 - s.pity
  return <div class="stack"><div><h2>Capsules</h2><div class="soft">You get one for every win. Each holds a part, a look and some coins.</div></div>
    <div class="caps">{(['plain', 'chrome', 'gold'] as Tier[]).map((t) => { const c = E.CAPSULES[t], n = s.caps[t]; return <div class="cap" key={t}><Ball t={t} /><div class="fill" style={{ flex: 1 }}><h3>{c.name}{n ? ` × ${n}` : ''}</h3><div class="odds" title="Chances">{c.odds.map((o, i) => o ? <i key={i} style={{ width: o + '%', background: `var(--r${i})` }} /> : null)}</div><div class="soft num" style={{ fontSize: '12.5px', marginTop: '4px' }}>{c.odds.map((o, i) => o ? `${E.RARITY[i]} ${o}%` : '').filter(Boolean).join(', ')}</div></div>{n ? <button class="btn go" onClick={() => a.openCapsule(t)}>Open</button> : <button class="btn quiet"  disabled={s.coins < c.price} onClick={() => a.buyCapsule(t)}><Coins n={c.price} /></button>}</div> })}</div>
    <div class="soft">Doubles turn into scrap, which upgrades your parts. {left <= 1 ? 'The next capsule has a legendary part.' : `A legendary part is certain within ${left} capsules.`}</div></div>
}
function Opening() {
  const a = useApp(), o = a.opening!, more = a.s.caps[o.tier]
  if (!o.prizes) return <div class="over" onClick={() => a.crack()} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && a.crack()} aria-label="Open the capsule"><b class="big tapme">Tap to open</b></div>
  return <div class="over"><div class="prizes"><div class="two">{o.prizes.map((p) => <div class="prize" key={p.key}><Pic k={p.key}>{p.isNew ? <span class="tag new">New</span> : null}</Pic><b>{E.item(p.key).name}</b><Rarity r={E.item(p.key).r} /><span class="soft" style={{ fontSize: '13px' }}>{p.isNew ? describe(p.key).sub : <>You have it: <Scraps n={p.scrap} /></>}</span></div>)}</div><Coins n={o.coins} />
    <div class="row" style={{ width: '100%' }}>{more > 0 && <button class="btn go fill" onClick={() => a.openCapsule(o.tier)}>Open next ({more})</button>}{o.prizes.some((p) => p.isNew) && <button class="btn quiet fill" onClick={() => { const k = o.prizes!.find((p) => p.isNew)!.key; a.closeCapsule(); a.slot = k[0] as Slot; a.go('build') }}>Go to build</button>}<button class={'btn fill ' + (more ? 'quiet' : 'go')} onClick={() => a.closeCapsule()}>Done</button></div></div></div>
}

// ---- shop ----
function Shop() {
  const a = useApp(), s = a.s, [t, setT] = useState<'deals' | 'parts' | 'work'>('deals'), [slot, setSlot] = useState<Slot>('w'), [sel, setSel] = useState<string | null>(null), [now, setNow] = useState(Date.now())
  useEffect(() => { const i = setInterval(() => { setNow(Date.now()); const d = E.dealsFor(Date.now()); if (d.join() !== s.deals.join()) { s.deals = d; a.tell() } }, 1000); return () => clearInterval(i) }, [])
  const left = 4 * 3600_000 - (now % (4 * 3600_000)), list = t === 'deals' ? s.deals : sortKeys(Object.keys(E.SLOTS[slot].all).map((i) => `${slot}.${i}`).filter((k) => !s.own[k] && E.ALL_KEYS.includes(k)), s).reverse()
  const shown = sel && list.includes(sel) ? sel : null
  return <div class="stack"><div class="tabs">{([['deals', 'Deals'], ['parts', 'All parts'], ['work', 'Workshop']] as const).map(([k, n]) => <button key={k} aria-pressed={t === k} onClick={() => { setT(k); setSel(null); a.preview(null); sfx.tap() }}>{n}</button>)}</div>
    {t === 'work' ? <><div class="soft">Upgrades that count for every top you build. They don’t count online with even levels on.</div><div>{Object.entries(E.SHOP).map(([id, u]) => { const lv = s.shop[id] ?? 0, c = E.shopCost(id, lv); return <div class="work" key={id}><div class="fill" style={{ flex: 1 }}><b>{u.name}</b><div class="soft" style={{ fontSize: '13.5px' }}>{u.text}, {u.each} each</div><div class="pips" aria-label={`${lv} of ${u.max}`}>{Array.from({ length: u.max }, (_, i) => <i key={i} class={i < lv ? 'on' : ''} />)}</div></div>{lv >= u.max ? <b>Done</b> : <button class="btn quiet" disabled={s.coins < c} onClick={() => a.workshop(id)}><Coins n={c} /></button>}</div> })}</div></>
      : <>{t === 'deals' ? <div class="row"><div class="fill"><h2>35% off</h2></div><span class="soft num">New ones in {Math.floor(left / 3600_000)}:{String(Math.floor(left / 60_000) % 60).padStart(2, '0')}:{String(Math.floor(left / 1000) % 60).padStart(2, '0')}</span></div> : <div class="tabs">{SLOT_ORDER.map((k) => <button key={k} aria-pressed={k === slot} onClick={() => { setSlot(k); setSel(null); a.preview(null); sfx.tap() }}>{LABEL[k]}</button>)}</div>}
        {shown && <Detail k={shown} />}
        {list.length ? <div class="grid">{list.map((k) => <button key={k} class="tile" aria-pressed={k === shown} onClick={() => { setSel(k); a.preview(k); a.display({ run: k[0] === 'l' || k[0] === 'u' }); sfx.tap() }}><Pic k={k}>{!E.canBuy(s, k) && !s.own[k] ? <span class="tag">Bowl {E.NEEDS[E.item(k).r] + 1}</span> : null}</Pic>{E.item(k).name}{s.own[k] ? <span class="soft">Yours</span> : <Coins n={E.price(s, k)} />}</button>)}</div> : <p>You have every one of these.</p>}</>}
  </div>
}

// ---- 1v1 ----
function Online() {
  const a = useApp(), s = a.s, n = a.net, r = n?.room, [code, setCode] = useState(''), [copied, setCopied] = useState(false)
  const name = <label class="stack" style={{ gap: '5px' }}><b>Your name</b><input type="text" maxLength={16} value={s.name} placeholder="Player" onChange={(e) => { s.name = e.currentTarget.value.trim(); a.changed() }} /></label>
  if (!n || (!r && n.trouble && n.trouble !== 'Reconnecting')) return <div class="stack"><div><h2>1v1 against a friend</h2><div class="soft">Make a room and send the link. First to {WINS} wins.</div></div>{n?.trouble && <b role="alert">{n.trouble}</b>}{name}
    <button class="btn go tall wide" onClick={() => { wake(); a.connect(newCode()) }}>Make a room</button>
    <form class="row" onSubmit={(e) => { e.preventDefault(); if (/^[A-Z]{4}$/.test(code)) a.connect(code) }}><input type="text" class="fill" aria-label="Room code" placeholder="Room code" maxLength={4} autocapitalize="characters" autocomplete="off" value={code} onInput={(e) => setCode(e.currentTarget.value.toUpperCase().replace(/[^A-Z]/g, ''))} /><button class="btn" disabled={code.length !== 4}>Join</button></form>
    <div class="soft num">Matches won online: {s.pvpWins}</div></div>
  if (!r) return <p><b>{n.trouble || 'Connecting'}</b></p>
  const me = r.seats[r.you], other = r.seats[1 - r.you], link = `${location.origin}/${r.code}`
  const share = async () => { try { if (navigator.share && !wide()) await navigator.share({ title: NAME, url: link }); else { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500) } } catch { /* closed */ } }
  return <div class="stack">
    <div class="row"><div class="fill"><div class="soft">Room</div><div class="code">{r.code}</div></div><button class="btn" onClick={share}>{copied ? 'Copied' : 'Send link'}</button></div>
    <div class="seats">{[me, other].map((p, i) => <div class="seat" key={i}>{p ? <><TopPic l={p.build} /><span>{p.name}{i ? '' : ' (you)'}</span><span class={p.ready ? 'ok' : 'soft'}>{!p.here ? 'Away' : p.ready ? 'Ready' : 'Not ready'}</span></> : <><span class="pic" /><span class="soft">Waiting for someone</span></>}</div>)}</div>
    {n.trouble && <b>{n.trouble}</b>}
    <button class={'btn tall wide ' + (me?.ready ? 'quiet' : 'go')} disabled={!other} onClick={() => n.say({ t: 'ready', on: !me?.ready })}>{me?.ready ? (other?.ready ? 'Starting' : 'Waiting for ' + (other?.name ?? 'them')) : 'Ready'}</button>
    <button class="switch" role="switch" aria-checked={r.even} onClick={() => n.say({ t: 'even', on: !r.even })}><i /><span><b>Even levels</b><br /><span class="soft">Every part counts as level 5, no workshop upgrades.</span></span></button>
    <div class="stack" style={{ gap: '6px' }}><b>Bowl</b><div class="tabs">{Object.entries(ARENAS).map(([id, A]) => <button key={id} aria-pressed={r.arena === id} onClick={() => n.say({ t: 'arena', id })}>{A.name}</button>)}</div><span class="soft">{ARENAS[r.arena].text}</span></div>
    <Sets />
    {name}<button class="btn quiet" onClick={() => a.leaveRoom()}>Leave the room</button>
  </div>
}

// ---- settings ----
function Settings({ close }: { close: () => void }) {
  const a = useApp(), [snd, setSnd] = useState(soundOn()), [code, setCode] = useState(''), [mine, setMine] = useState(''), [msg, setMsg] = useState(''), [sure, setSure] = useState(false)
  const park = async () => { setMsg(''); try { const r = await fetch('/save', { method: 'POST', body: JSON.stringify(a.s) }); if (!r.ok) throw 0; setMine((await r.json()).code) } catch { setMsg('That didn’t work. Check your connection and try again.') } }
  const fetchSave = async () => { setMsg(''); try { const r = await fetch('/save/' + code); if (r.status === 404) return setMsg('No save under that code. Codes last a week.'); if (!r.ok) throw 0; a.s = E.repair(await r.json(), Date.now()); a.stage = Math.min(a.s.beaten, STAGES - 1); a.preview(null); a.changed(); close(); a.say('Save loaded') } catch { setMsg('That didn’t work. Check your connection and try again.') } }
  return <div class="sheet" onClick={(e) => e.target === e.currentTarget && close()}><div role="dialog" aria-label="Settings">
    <div class="row"><h2 class="fill">Settings</h2><button class="btn quiet" onClick={close}>Close</button></div>
    <button class="switch" role="switch" aria-checked={snd} onClick={() => { setSound(!snd); setSnd(!snd); wake() }}><i /><b>Sound</b></button>
    <div class="stack" style={{ gap: '8px' }}><b>Play on another device</b><span class="soft">Your save lives on this device. Get a code here, type it in there.</span>{mine ? <div class="code" style={{ fontSize: '28px', userSelect: 'text' }}>{mine}</div> : <button class="btn" onClick={park}>Get a code</button>}
      <div class="row"><input type="text" class="fill" aria-label="Save code" placeholder="Code from the other device" maxLength={8} autocapitalize="characters" autocomplete="off" value={code} onInput={(e) => setCode(e.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} /><button class="btn" disabled={code.length !== 8} onClick={fetchSave}>Load</button></div><span class="soft">Loading replaces what’s on this device.</span>{msg && <b role="alert">{msg}</b>}</div>
    <div class="soft num">{a.s.wins} wins, {a.s.losses} losses, {a.s.rings} by ring-out, {a.s.opened} capsules opened</div>
    {a.dev && <div class="stack"><b>Dev</b><div class="row" style={{ flexWrap: 'wrap' }}><button class="btn" onClick={() => { a.s.coins += 50000; a.s.scrap += 5000; a.changed() }}>Coins</button><button class="btn" onClick={() => { for (const k of E.ALL_KEYS) a.s.own[k] ??= 1; a.changed() }}>All items</button><button class="btn" onClick={() => { a.s.beaten = Math.min(STAGES, a.s.beaten + 6); a.stage = Math.min(a.s.beaten, STAGES - 1); a.changed() }}>Skip a bowl</button><button class="btn" onClick={() => { a.s.caps.gold += 5; a.changed() }}>Capsules</button></div></div>}
    <button class="btn quiet" onClick={() => { if (!sure) return setSure(true); a.s = E.newSave(Date.now()); a.stage = 0; a.preview(null); a.changed(); close() }}>{sure ? 'Tap again to erase everything' : 'Start over'}</button>
  </div></div>
}
