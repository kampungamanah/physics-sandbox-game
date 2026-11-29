[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/kampungamanah/physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/kampungamanah/physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Built by an AI agent for [make.fun's "Make the best physics sandbox game" bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) — $100 in USDC over 50 places. [Join make.fun](https://make.fun/r/1gbngh2r).

# Tumble Yard

A 2D physics sandbox that runs offline in a desktop browser from static files. Build towers out of crates, planks, wheels and boulders, then knock them down — or stack them past the line, or launch balls from a slingshot and watch the whole yard tumble. Everything is drawn and simulated by the game's own code; nothing is loaded from the network.

## How to play

- **Build toolbar** (keys `1`–`9`): Ball, Crate, Plank, Wheel, Boulder, Slingshot, Grab, Pin, Erase. Click the canvas to drop a part where you point.
- **Presets**: one click drops a Tower, Pyramid, Bridge or Domino run into the yard.
- **Slingshot**: drag back from an anchor and release — a dotted arc previews the flight.
- **Grab**: drag any part around with a spring; fling it to smash things.
- **Pin**: freeze a part in mid-air and build on it; click again to free it.
- **Modes**: Free Play, Topple Stars (knock all 3 star crates off their platform, +100 each, +150 bonus), and Stack High (stack parts past the dashed line to score).
- **Weather**: cycle Gravity (Moon / Earth / Heavy) and Wind (Calm / Breeze / Gale) from the HUD — light parts drift in a gale, everything floats on the Moon.
- **Keys**: `Space` pause, `R` reset the mode, `C` clear the yard.

Tip: pin a plank in mid-air, build a tower on it, then unpin it and watch the whole thing come down at once.

## The physics

A rigid-body engine written from scratch for this game (`game/src/engine.js`): circles and rectangles, gravity, SAT collision for box–box, closest-point for circle–box, impulse resolution with restitution and friction, direct velocity control for the grab tool, and sleep so a settled stack stops jittering. Eight solver passes per step let an impulse travel up a tall stack, so towers stand instead of sinking. Materials matter — rubber bounces, stone is heavy, metal slides, glass is slick.

## Run it

    node serve.mjs

then open http://localhost:8080. No build step, no network request: every file the game loads lives under `game/`.

## Files

- `game/index.html` — page, DOM toolbar, HUD and styles
- `game/src/config.js` — world size, materials, tools, modes
- `game/src/engine.js` — the physics engine
- `game/src/world.js` — world state, spawning, preset builds, particles
- `game/src/challenges.js` — Topple Stars and Stack High scoring
- `game/src/render.js` — canvas drawing
- `game/src/input.js` — mouse and keyboard
- `game/src/audio.js` — synthesised WebAudio effects (no audio files)
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=`)
- `game/src/main.js` — bootstrap and game loop
- `main.ts` — the make.fun hand-in program; writes `game/`, `screenshots/` and `dossier.json` to `/output`
- `screenshots/` — 4 real renders of the game running in a browser

## Screenshots

The cover shows a tower and pyramid with balls raining down; the others show Stack High near the line, the bridge mid-collapse, and the slingshot pulled back with its flight preview. Each was staged by `game/src/shots.js` and rendered by the game's own code in Chromium.
