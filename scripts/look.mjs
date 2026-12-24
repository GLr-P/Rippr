// Quick pictures while building. node scripts/look.mjs <what> [address]
import { chromium } from 'playwright-core'
import fs from 'node:fs'
fs.mkdirSync('shots', { recursive: true })
const what = process.argv[2], base = process.argv[3] ?? 'http://localhost:4197'
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = async (w, h, phone) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone }); const p = await c.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message, e.stack?.split('\n')[1])); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300))); await p.goto(base + '/?dev'); await p.waitForTimeout(900); return p }
const shot = (p, n) => p.screenshot({ path: `shots/${n}.png` })
if (what === 'ui') {
  for (const [n, w, h, ph] of [['d', 1280, 800, false], ['p', 390, 760, true]]) {
    const p = await page(w, h, ph)
    await p.evaluate(() => { const { app } = window; app.s.coins = 4200; app.s.scrap = 80; app.s.beaten = 8; app.stage = 8; for (const k of ['w.spear', 'w.scythe', 'a.razor', 'k.tiger', 'w.ghost', 'u.blaze', 'l.fire']) app.s.own[k] = 1; app.s.caps.plain = 2; app.s.caps.gold = 1; app.tell() })
    await p.waitForTimeout(900); await shot(p, n + '-play')
    for (const t of ['build', 'caps', 'shop', 'online']) { await p.evaluate((t) => window.app.go(t), t); await p.waitForTimeout(1300); await shot(p, n + '-' + t) }
  }
}
if (what === 'items') {
  const p = await page(1500, 1100, false)
  await p.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<style>.panel{left:0!important;right:0!important;width:auto!important;top:0!important;bottom:0!important;z-index:5}.detail,.stats{display:none!important}.grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))!important}</style>'))
  await p.evaluate(() => { const { app } = window; for (const s of Object.keys({ w: 1, a: 1, t: 1, c: 1, m: 1, f: 1, k: 1, e: 1, l: 1, u: 1 })) void s; app.go('build') })
  for (const s of (process.argv[4] ?? 'w,a,t,c,m,f,k,e,l,u').split(',')) { await p.evaluate((s) => { const { app } = window; app.s.own = new Proxy(app.s.own, { get: (o, k) => (typeof k === 'string' && k[1] === '.' ? 1 : o[k]) }); app.slot = s; app.tell() }, s); await p.waitForTimeout(1800); await shot(p, 'items-' + s) }
}
if (what === 'fight') {
  const [w, h, ph] = process.argv[4] === 'p' ? [390, 760, true] : [1280, 800, false], p = await page(w, h, ph), n = +(process.argv[5] ?? 0), build = process.argv[6]
  await p.evaluate(([n, build]) => { const { app } = window; app.s.beaten = n; if (build) { const [w, a, t, c, skin, frame, trail, aura] = build.split(','); Object.assign(app.s.build, { w, a, t, c }); Object.assign(app.s.build.look, { skin, frame, trail, aura }) } app.campaign(n) }, [n, build])
  await p.waitForTimeout(900); await shot(p, `${w > 900 ? 'f' : 'g'}${n}-aim`)
  for (let i = 0; i < 20 && await p.evaluate(() => window.app.fight?.phase === 'aim'); i++) { await p.keyboard.press('Space'); await p.waitForTimeout(300) }
  for (let i = 0; i < 5; i++) { await p.waitForTimeout(1500); await shot(p, `${w > 900 ? 'f' : 'g'}${n}-${i}`); await p.evaluate(() => { const { app } = window, f = app.frame; if (f && app.fight?.phase === 'run') app.fight.dash(f.tops[1].x - f.tops[0].x, f.tops[1].y - f.tops[0].y) }) }
  await p.waitForFunction(() => window.app.result, null, { timeout: 70000 }).catch(() => console.log('no result')); await p.waitForTimeout(500); await shot(p, `${w > 900 ? 'f' : 'g'}${n}-end`)
}
await b.close()
