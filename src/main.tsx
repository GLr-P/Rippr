import { render } from 'preact'
import './style.css'
import { app, useApp } from './app.ts'
import { Main } from './ui/screens.tsx'
import { Hud } from './ui/hud.tsx'

function Root() { const a = useApp(); return a.fight ? <Hud key={String(a.fight.loads[1].w) + a.fight.names.join() + a.kind} /> : <Main /> }
try { app.start(); render(<Root />, document.getElementById('app')!) } catch (e) {
  console.error(e)
  document.getElementById('app')!.innerHTML = '<div class="sheet"><div><h2>This browser can’t show the game</h2><p>It needs 3D graphics (WebGL). Try the newest Chrome, Edge or Safari, and check that hardware acceleration is on.</p></div></div>'
}
// Opened through a room link: go straight in.
const code = location.pathname.match(/^\/([A-Za-z]{4})$/)?.[1]?.toUpperCase()
if (code) { app.go('online'); app.connect(code) }
