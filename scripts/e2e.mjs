// Plays the game like a person would, in real Chrome. node scripts/e2e.mjs [address]   (default: npm run dev on port 5197)
// Add "campaign" or "online" after the address for only that half.
// One phone player goes through the campaign loop, two others play an online match with a reload in the middle.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
fs.mkdirSync('shots', { recursive: true })
const base = process.argv[2] ?? 'http://localhost:5197', problems = [], ok = (n) => console.log('  ok  ' + n)
const check = (v, n) => { if (!v) throw new Error('FAILED: ' + n); ok(n) }
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
async function open(who, phone, path = '/') {
  const c = await b.newContext(phone ? { viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } }), p = await c.newPage()
  p.on('pageerror', (e) => problems.push(`${who}: ${e.message}`)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${who}: ${m.text().slice(0, 250)}`))
  p.setDefaultTimeout(20_000); await p.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 60_000 }); await p.waitForSelector('nav', { timeout: 60_000 }); return p
}

/** Taps the bowl at the other top, the way a player would. */
async function play(p, stop, max = 120_000) {
  const end = Date.now() + max
  while (Date.now() < end) {
    if (await p.evaluate(stop)) return true
    const at = await p.evaluate(() => { const a = window.app, f = a.frame; if (!f || !a.fight || a.fight.phase === 'wait' || a.fight.over) return null; const t = f.tops[1 - a.fight.me], v = a.view.camera.matrixWorldInverse.elements, q = a.view.camera.projectionMatrix.elements, w = [t.x, 0.3, t.y, 1], m = (e, u) => [0, 1, 2, 3].map((i) => e[i] * u[0] + e[4 + i] * u[1] + e[8 + i] * u[2] + e[12 + i] * u[3]), c = m(q, m(v, w)); return { x: ((c[0] / c[3] + 1) / 2) * innerWidth, y: ((1 - c[1] / c[3]) / 2) * innerHeight, aim: a.fight.phase === 'aim', pw: a.power, full: f.tops[a.fight.me].meter >= 1 } })
    if (at && (!at.aim || at.pw > 0.8)) { await p.mouse.click(Math.max(5, Math.min(at.x, p.viewportSize().width - 5)), Math.max(80, Math.min(at.y, p.viewportSize().height - 150))); if (at.full) await p.locator('.spec').click({ timeout: 500 }).catch(() => {}) }
    await p.waitForTimeout(at?.aim ? 40 : 700)
  }
  return false
}
async function campaign() {
  const p = await open('campaign', true)
  check((await p.textContent('.logo')) === (await p.title()).split(' ')[0].replace(/[,:]$/, ''), 'the name shows')
  await p.evaluate(() => { const { app } = window; app.campaign(0); app.fight.launch(0, 0.5); app.fight.w.t = 36; for (const t of app.fight.w.tops) t.guard = 9 })
  await p.waitForFunction(() => document.querySelector('.clock')?.textContent === 'Overtime'); await p.screenshot({ path: 'shots/e2e-overtime.png' })
  check(await p.evaluate(() => { const w = (q) => [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect().width); return w('.clock')[0] < 110 && Math.min(...w('.hp')) > 80 }), 'the bars and clock keep their size in overtime')
  await p.evaluate(() => window.app.quit())
  let won = false
  for (let i = 0; i < 8 && !won; i++) {
    if (i) await p.getByRole('button', { name: 'Try again' }).click(); else await p.getByRole('button', { name: 'Fight', exact: true }).click()
    check(await play(p, () => !!window.app.result), 'the fight ends'); won = await p.evaluate(() => window.app.result.over.won)
  }
  check(won, 'a new player beats the first opponent'); await p.screenshot({ path: 'shots/e2e-win.png' })
  await p.getByRole('button', { name: 'Open it' }).click(); await p.waitForTimeout(700); await p.screenshot({ path: 'shots/e2e-capsule.png' })
  await p.getByRole('button', { name: 'Open the capsule' }).click(); await p.waitForSelector('.prize'); await p.waitForTimeout(900); await p.screenshot({ path: 'shots/e2e-prizes.png' })
  check((await p.locator('.prize').count()) === 2, 'the capsule holds a part and a look')
  await p.getByRole('button', { name: 'Done' }).click(); await p.getByRole('button', { name: 'Build' }).click()
  const look = () => p.evaluate(() => JSON.stringify(window.app.s.build))
  let was = await look(); await p.locator('.tile', { hasText: 'Sledgehammer' }).first().click(); check((await look()) !== was, 'a weapon can be put on'); await p.waitForTimeout(500); await p.screenshot({ path: 'shots/e2e-hammer.png' })
  await p.getByRole('button', { name: 'Save this' }).click(); await p.getByLabel('Build name').fill('Hammer time'); await p.getByLabel('Build name').blur()
  await p.locator('.tile', { hasText: 'Longsword' }).first().click(); await p.locator('.set', { hasText: 'Hammer time' }).click(); check(await p.evaluate(() => window.app.s.build.w === 'hammer'), 'a saved build can be put back on')
  await p.evaluate(() => { window.app.s.coins += 3000; window.app.s.scrap += 50; window.app.changed() })
  await p.getByRole('button', { name: /Upgrade to level 2/ }).click(); check((await p.evaluate(() => window.app.s.own['w.hammer'])) === 2, 'a part can be upgraded')
  await p.getByRole('button', { name: 'Shop' }).click(); await p.getByRole('button', { name: 'All parts' }).click(); const [want, name] = await p.evaluate(() => [['w.spear', 'Spear'], ['w.flail', 'Flail'], ['w.bow', 'Bow']].find(([k]) => !window.app.s.own[k])); await p.locator('.tile', { hasText: name }).first().click(); await p.getByRole('button', { name: /^Buy/ }).click(); check(await p.evaluate((k) => !!window.app.s.own[k], want), 'a chosen part can be bought')
  await p.getByRole('button', { name: 'Settings' }).click(); await p.getByRole('button', { name: 'Get a code' }).click(); const code = (await p.locator('.sheet .code').textContent()).trim(); check(/^[A-Z0-9]{8}$/.test(code), 'a save code is made')
  await p.reload(); await p.waitForSelector('nav'); check(await p.evaluate((k) => !!window.app.s.own[k] && window.app.s.beaten === 1 && window.app.s.sets[0].name === 'Hammer time', want), 'progress survives a reload')
  const q = await open('second device', false); await q.getByRole('button', { name: 'Settings' }).click(); await q.getByLabel('Save code').fill(code); await q.getByRole('button', { name: 'Load' }).click(); await q.waitForFunction((k) => window.app.s.beaten === 1 && window.app.s.own[k], want); ok('the save code works on another device')
  await p.context().close(); await q.context().close()
}
async function online() {
  const a = await open('player 1', false); await a.getByRole('button', { name: '1v1' }).click(); await a.getByRole('button', { name: 'Make a room' }).click()
  const code = (await a.locator('.code').textContent()).trim(), c = await open('player 2', true, '/' + code); await c.getByRole('button', { name: 'Ready', exact: true }).waitFor(); await c.waitForTimeout(500); await a.screenshot({ path: 'shots/e2e-room.png' })
  const d = await open('player 3', false, '/' + code); await d.getByText('already has two players').waitFor(); ok('a third player is turned away'); await d.context().close()
  await a.getByRole('button', { name: 'Ready', exact: true }).click(); await c.getByRole('button', { name: 'Ready', exact: true }).click()
  await a.waitForFunction(() => window.app.fight); const done = () => !!window.app.fight?.over?.final
  let again = false
  const second = (async () => { await play(c, () => window.app.fight?.phase === 'run'); await c.waitForTimeout(2500); await c.screenshot({ path: 'shots/e2e-online.png' }); await c.reload(); await c.waitForFunction(() => window.app.fight && window.app.frame); again = true; return play(c, done, 200_000) })()
  const r = await Promise.all([play(a, done, 230_000), second])
  check(again, 'a reload in the middle joins the same fight again'); check(r[0] && r[1], 'the match goes to two wins')
  const [x, y] = await Promise.all([a, c].map((p) => p.evaluate(() => window.app.fight.over.won))); check(x !== y, 'one wins, the other loses')
  await a.getByRole('button', { name: 'Back to the room' }).click(); await a.getByRole('button', { name: 'Ready', exact: true }).waitFor(); ok('back in the room for another match')
  await a.context().close(); await c.context().close()
}
let bad = 0
for (const r of await Promise.allSettled([process.argv[3] !== 'online' && campaign(), process.argv[3] !== 'campaign' && online()])) if (r.status === 'rejected') { bad++; console.log(String(r.reason?.stack ?? r.reason).slice(0, 900)) }
console.log(problems.length ? 'Console problems:\n' + [...new Set(problems)].join('\n') : 'No console errors or warnings')
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))])
console.log(bad || problems.length ? 'FAILED' : 'PASSED'); process.exit(bad || problems.length ? 1 : 0)
