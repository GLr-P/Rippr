// Makes public/icon.png and public/card.png from the game itself. node scripts/pictures.mjs [address]
import { chromium } from 'playwright-core'
const base = process.argv[2] ?? 'http://localhost:4197'
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 512, height: 512 } }); await p.goto(base); await p.waitForTimeout(800)
await p.addStyleTag({ content: '#app{display:none}' })
await p.evaluate(() => { const { app } = window, s = app.show; app.s.build = { ...app.s.build, w: 'saws', a: 'plate', look: { frame: 'trio', skin: 'cherry', emblem: 'star', trail: 'none', aura: 'none' } }; s.set(app.s.build); s.tilt = s.wantTilt = 1.02; Object.defineProperty(s, 'rect', { value: { x: -0.1, y: -0.08, w: 1.2, h: 1.22 }, writable: false }); s.plate.visible = false })
await p.waitForTimeout(1500); await p.screenshot({ path: 'public/icon.png' })
await p.setViewportSize({ width: 1200, height: 630 })
await p.evaluate(() => { const { app } = window; app.s.build = { ...app.s.build, w: 'scythe', look: { frame: 'hurricane', skin: 'tiger', emblem: 'star', trail: 'fire', aura: 'none' } }; app.campaign(0); document.getElementById('over').style.display = 'none' })
for (let i = 0; i < 40 && await p.evaluate(() => window.app.fight.phase === 'aim' ); i++) { await p.waitForTimeout(200); await p.keyboard.press('Space') }
await p.evaluate(() => { const c = window.app.view.camera; c.setViewOffset(1200, 630, 120, 20, 960, 504) })
for (let i = 0; i < 12; i++) { await p.waitForTimeout(250); await p.screenshot({ path: `shots/card${i}.png` }) }
await b.close()
