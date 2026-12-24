import { useEffect, useRef } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { thumb, topPicture } from '../render/stage.ts'
import { item, RARITY, CAPSULES, type Tier } from '../../shared/economy.ts'
import type { Loadout } from '../../shared/stats.ts'

const S = ({ d, fill }: { d: string; fill?: boolean }) => <svg viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d={d} fill-rule="evenodd" /></svg>
export const Icon = {
  // A top from the side, a wrench, a capsule, a shop awning, two arrows meeting.
  play: () => <S fill d="M11 2h2v4h3a2 2 0 0 1 2 2h3l-2 5H5L3 8h3a2 2 0 0 1 2-2h3zM7 15h10l-5 7z" />,
  build: () => <S fill d="M21 6.5a5.5 5.5 0 0 1-7.3 5.2L7 18.4a2 2 0 1 1-2.9-2.9l6.8-6.7A5.5 5.5 0 0 1 17.8 2l-3 3 .5 3.4 3.4.5 2-2.4z" />,
  caps: () => <S fill d="M12 2a10 10 0 0 1 10 9H2A10 10 0 0 1 12 2zM2 13h20a10 10 0 0 1-20 0z" />,
  shop: () => <S fill d="M4 3h16l2 6a3 3 0 0 1-5 2 3 3 0 0 1-5 0 3 3 0 0 1-5 0 3 3 0 0 1-5-2zM4 13h16v8h-6v-5h-4v5H4z" />,
  online: () => <S fill d="M7 4a5 5 0 1 1 0 10A5 5 0 0 1 7 4zm10 6a5 5 0 1 1 0 10 5 5 0 0 1 0-10z" />,
  left: () => <S d="M15 5l-7 7 7 7" />, right: () => <S d="M9 5l7 7-7 7" />, gear: () => <S d="M4 7h10M18 7h2M4 17h2M10 17h10M16 4.5v5M8 14.5v5" />,
}
export const Coins = ({ n }: { n: number }) => <span class="coin"><svg viewBox="0 0 20 20" aria-label="coins"><circle cx="10" cy="10" r="9" fill="#c78f00" /><circle cx="10" cy="9" r="8.2" fill="#ffc91f" /><path d="M10 3.6l1.6 3.4 3.7.5-2.7 2.6.7 3.7L10 12l-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z" fill="#a87400" /></svg>{Math.floor(n).toLocaleString('en')}</span>
export const Scraps = ({ n }: { n: number }) => <span class="scrap"><svg viewBox="0 0 20 20" aria-label="scrap"><path d="M10 1l3 3 4.2-.4L17 8l2.4 3.5L16 14l-.6 4.4L11 17l-4 2-2-4-4.3-1.4L2.5 9 1.6 4.6 6 4.4z" fill="#6c737e" /><circle cx="10" cy="10" r="3.4" fill="#fff" /></svg>{Math.floor(n).toLocaleString('en')}</span>

export function Pic({ k, children }: { k: string; children?: ComponentChildren }) {
  const c = useRef<HTMLCanvasElement>(null), box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let live = true
    const g = c.current!.getContext('2d')!; g.clearRect(0, 0, 200, 200)
    // Only draw pictures that are on screen.
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); thumb(k, (src) => { if (live) { g.clearRect(0, 0, 200, 200); g.drawImage(src, 0, 0) } }) } }, { rootMargin: '150px' })
    o.observe(box.current!)
    return () => { live = false; o.disconnect() }
  }, [k])
  return <span ref={box} class={'pic r' + item(k).r}><canvas ref={c} width={200} height={200} />{children}</span>
}
export function TopPic({ l, children }: { l: Loadout; children?: ComponentChildren }) {
  const c = useRef<HTMLCanvasElement>(null), key = l.w + l.a + JSON.stringify(l.look)
  useEffect(() => { let live = true; topPicture(l, (src) => { if (!live) return; const g = c.current!.getContext('2d')!; g.clearRect(0, 0, 200, 200); g.drawImage(src, 0, 0) }); return () => { live = false } }, [key])
  return <span class="pic"><canvas ref={c} width={200} height={200} />{children}</span>
}
export const Rarity = ({ r }: { r: number }) => <span class="rar"><b class={'r' + r} style={r ? undefined : { background: 'var(--r0)' }} />{RARITY[r]}</span>
const BALL: Record<Tier, string> = { plain: 'linear-gradient(#12a08c 52%, #f1f1ec 52%)', chrome: 'linear-gradient(#cfd5dd 52%, #1f5fd6 52%)', gold: 'linear-gradient(#f2b91f 52%, #2b2c31 52%)' }
export const Ball = ({ t }: { t: Tier }) => <span class="ball" style={{ background: BALL[t] }} role="img" aria-label={CAPSULES[t].name} />
