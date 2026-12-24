import { useEffect, useRef, useState } from 'preact/hooks'
import { useApp } from '../app.ts'
import { CORES, CHIPS } from '../../shared/gear.ts'
import { OVERTIME } from '../../shared/sim.ts'
import { coreColor } from '../render/top3d.ts'
import { WINS } from '../../shared/net.ts'
import { STAGES } from '../../shared/campaign.ts'
import * as E from '../../shared/economy.ts'
import { NetFight } from '../fight.ts'
import { Coins, Ball } from './bits.tsx'

const TIPS = ['Tap the bowl to dash that way. You have three dashes, and they refill.', 'Hit them when they’re near the rim. The less spin they have left, the easier they fly out.', 'When the round button lights up, press it for your special.']
export function Hud() {
  const a = useApp(), f = a.fight!, box = useRef<HTMLDivElement>(null), me = f.me, core = f.loads[me].c, r = a.result, slots = 3 + f.loads[me].m.reduce((n, id) => n + (CHIPS[id]?.s.dashes ?? 0), 0) + (['dynamo', 'storm'].includes(f.loads[me].a) ? 1 : 0)
  const learn = a.kind === 'campaign' && a.s.beaten < 3 && a.stage < 3 && a.stage === a.s.beaten, [left, setLeft] = useState(false)
  useEffect(() => {
    const q = <T extends HTMLElement>(s: string) => box.current!.querySelector<T>(s), lag = [1, 1]
    const hp = [q('[data-hp="0"]')!, q('[data-hp="1"]')!], lg = [q('[data-lag="0"]')!, q('[data-lag="1"]')!], clock = q('.clock')!, spec = q('.spec')!, fill = [...box.current!.querySelectorAll<HTMLElement>('.dashes u')]
    a.onFrame = (fr) => {
      const T = [fr.tops[me], fr.tops[1 - me]]
      T.forEach((t, i) => { const u = Math.max(0, t.hp / t.max); lag[i] = Math.max(u, lag[i] - 0.006); hp[i].style.width = u * 100 + '%'; lg[i].style.width = lag[i] * 100 + '%'; hp[i].parentElement!.classList.toggle('low', u < 0.25 && u > 0) })
      const over = fr.t > OVERTIME; clock.textContent = over ? 'Overtime' : String(Math.ceil(OVERTIME - fr.t)); clock.classList.toggle('late', over)
      spec.style.setProperty('--m', String(T[0].meter)); spec.classList.toggle('on', T[0].meter >= 1)
      fill.forEach((u, i) => { const v = Math.max(0, Math.min(1, T[0].dash - i)); u.style.width = v * 100 + '%'; u.style.background = v >= 1 ? '#ffc91f' : '#fff' })
      const m = box.current?.querySelector<HTMLElement>('.meter i'); if (m) m.style.left = a.power * 100 + '%'
    }
    return () => { a.onFrame = null }
  }, [f])
  const score = f.over?.score ?? (f instanceof NetFight && a.net?.room ? (me ? [a.net.room.score[1], a.net.room.score[0]] : a.net.room.score) : null)
  const next = a.kind === 'campaign' && r?.over.won && a.stage + 1 < STAGES && a.stage + 1 <= a.s.beaten
  return <div class="hud" ref={box}>
    <div class="bars">{[0, 1].map((i) => <><div class={'who ' + (i ? 'r' : '')} key={i} style={{ order: i * 2 }}><b>{f.names[i ? 1 - me : me]}</b><div class="hp"><i class="lag" data-lag={i} /><i class="now" data-hp={i} /></div>{a.kind === 'online' && score && <div class="wins" aria-label={`${score[i]} rounds`}>{Array.from({ length: WINS }, (_, k) => <i key={k} class={k < score[i] ? 'on' : ''} />)}</div>}</div>{i === 0 && <div class="clock num" style={{ order: 1 }}>{OVERTIME}</div>}</>)}</div>
    {f.phase === 'aim' && <div class="launch"><p>Point where you want to go and tap when the needle is in the green</p><div class="meter"><i /></div></div>}
    {f.phase === 'wait' && <div class="launch"><p>Waiting for {f.names[1 - me]}</p></div>}
    {f.phase === 'run' && !f.over && learn && <div class="tip">{TIPS[a.stage]}</div>}
    <div style={{ display: r || f.phase !== 'run' ? 'none' : 'contents' }}><div class="acts"><div><span class="dlabel">Dash</span><div class="dashes">{Array.from({ length: slots }, (_, i) => <i key={i}><u /></i>)}</div></div><button class="spec" style={{ '--c': coreColor(core), '--m': 0 }} onPointerDown={(e) => { e.preventDefault(); f.special() }}><span>{CORES[core].special}</span></button></div></div>
    {!r && <button class="leave" onClick={() => { if (a.kind !== 'try' && f.phase === 'run' && !left) { setLeft(true); setTimeout(() => setLeft(false), 2500); return } a.kind === 'online' ? a.leaveRoom() : a.quit() }}>{left ? 'Tap again to give up' : a.kind === 'try' ? 'Stop' : 'Give up'}</button>}
    {r && <div class="end"><div><div class="big">{r.over.won ? 'You win' : 'You lose'}</div><div class="soft">{why(r.over.won, r.over.how, f.names[1 - me])}</div></div>
      {(r.coins > 0 || r.tier) && <div class="loot"><Coins n={r.coins} />{r.tier && <span class="row" style={{ gap: '8px' }}><Ball t={r.tier} />{E.CAPSULES[r.tier].name}</span>}</div>}
      {a.kind === 'online' ? (r.over.final ? <button class="btn go tall" onClick={() => a.end()}>Back to the room</button> : <b>Next round coming up</b>)
        : a.kind === 'try' ? <button class="btn go tall" onClick={() => a.end()}>Back</button>
        : <><div class="row">{r.tier && <button class="btn go fill" onClick={() => { const t = r.tier!; a.end(); a.go('caps'); a.openCapsule(t) }}>Open it</button>}{!r.over.won && <button class="btn go fill" onClick={() => a.campaign(a.stage)}>Try again</button>}{next && <button class="btn fill" onClick={() => a.campaign(a.stage + 1)}>Next fight</button>}</div>
          <button class="btn quiet" onClick={() => { a.end(); if (!r.over.won) a.go('build') }}>{r.over.won ? 'Back' : 'Change my build'}</button></>}
    </div>}
  </div>
}
function why(won: boolean, how: string, foe: string) {
  if (how === 'left') return won ? `${foe} left.` : 'You were gone too long.'
  if (how === 'ring') return won ? `${foe} went over the rim.` : 'You went over the rim.'
  return won ? `${foe} ran out of spin.` : 'You ran out of spin.'
}
