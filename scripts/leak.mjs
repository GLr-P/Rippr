// Starts and ends many fights in one page and watches what stays in memory. node scripts/leak.mjs [address]
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] })
const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('crash', () => console.log('CRASHED')); await p.goto(process.argv[2] ?? 'http://localhost:4197'); await p.waitForTimeout(1500)
for (let i = 0; i <= 24; i++) {
  await p.evaluate(([i, n]) => window.app.campaign(i % n), [i, +(process.argv[3] ?? 48)]); await p.waitForTimeout(700); await p.keyboard.press('Space'); await p.waitForTimeout(600); await p.evaluate(() => window.app.end())
  if (i % 6 === 0) console.log(i, JSON.stringify(await p.evaluate(() => { globalThis.gc?.(); const m = window.app.st.r.info; return { geo: m.memory.geometries, tex: m.memory.textures, programs: m.programs.length, heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6) } })))
}
await b.close()
