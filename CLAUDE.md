# Rippr (code)

1v1 spinning top game. TypeScript 7, Vite, Preact, Three.js, one Cloudflare Worker. Plan and status: `../Information/PLAN.md`, `../ABOUTME.md`.

## Commands
- `npm run dev`: builds, then `wrangler dev` on port 5197 (page + online rooms). Stop it by killing the whole process tree (`taskkill /PID <pid> /T /F`).
- `npm run typecheck`, `npm test` (vitest), `npm run ship` (build, tests, deploy). A deploy drops running online matches.
- `node scripts/e2e.mjs [address] [campaign|online]`: plays the game in real Chrome, fails on any console error. Run the halves separately if the PC is busy.
- `node scripts/look.mjs ui|items|fight [address] ...`: screenshots into `shots/`. Needs `npx vite preview --port 4197` (use `localhost`, not 127.0.0.1).
- `node scripts/pictures.mjs`: remakes `public/icon.png`; card frames go to `shots/card*.png`, copy the best one to `public/card.png`.
- `node scripts/rim.mjs`: how each tip and the first opponents move, how many hits a fight takes.
- `node scripts/leak.mjs [address] [opponents]`: memory across many fights.

## Where things are
- `shared/`: rules, no browser code. `sim.ts` is the engine (120 steps a second, seeded). `weapons.ts`, `gear.ts`, `looks.ts`, `arenas.ts`, `campaign.ts` are the content, `economy.ts` the save, prices and capsules, `ai.ts` the opponents.
- `src/render/`: only draws `Frame` + events, never changes the fight. Every item is built from shapes in `top3d.ts`.
- `src/render/post.ts`: glow, contrast and the automatic detail level (`rippr.detail` in localStorage; drops when fights run under 48 fps). `mood.ts`: light, strip color and weather per bowl. Colors above 1 glow (`hdr`, `hot`).
- `place.ts`: what stands around each bowl, merged into a few meshes (add shapes with `Kit`; the last place stays in memory). `marks.ts`: glowing scratches, burns, weapon sweeps, hit flares.
- Saved builds: `sets` and `set` in the save (`economy.ts`), `Sets` in `src/ui/screens.tsx`.
- `src/app.ts`: state and frame loop (`window.app`). `src/ui/`: screens. `?dev` in the address adds test buttons in Settings.
- `server/match.ts`: online room logic, tested without Cloudflare. `server/worker.ts`: the Cloudflare side.
- The name lives in `shared/name.ts`, `package.json`, `wrangler.toml`, the manifest and `index.html` (card address).

## Rules
- Files run directly in Node: `.ts` in imports, no enums or other syntax that needs compiling.
- After changing numbers or adding items: `node scripts/balance.mjs 3 <slots>` (writes `shared/balance.ts`), then `node scripts/foes.mjs` (writes `shared/strength.ts`), then `node scripts/progress.mjs 16 0.6`. A part stuck at 0.12 or 5 needs its own numbers changed.
- Changing item ids breaks saves; `repair()` drops unknown ones.
- Anything added per fight in `view.ts` or `fx.ts` must be freed in `dispose()`.
- The trademarked name of the toy brand is never used in the game, repo or store texts. Part names and shapes are our own.
- Text in the game: plain words, no slogans.
