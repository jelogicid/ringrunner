[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/jelogicid/ringrunner/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/jelogicid/ringrunner/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# RINGRUNNER

**RINGRUNNER** is an original offline 3D island air-courier flight game built for the [make.fun `best-flight-game-20261219-1200` competition](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200).

Fly a low-poly courier seaplane in chase view over a sunset tropical archipelago—complete with a smoking caldera volcano, a rotating-beam lighthouse, and a lit airfield runway. Thread giant glowing gold target rings against the clock, hit ring centers for up to **x8 COMBO** multipliers and bonus seconds, manage fuel and crosswind gusts, and touch down on the runway to finish your sortie.

## Features
- **Pure Offline 3D Canvas Renderer**: Custom software 3D pipeline (`game/src/render.js`) with near-plane clipping, sunset atmospheric fog, ocean sun-path shimmer, lit cockpit canopy, spinning propeller, and navigation lights—zero external dependencies or network requests.
- **Flight Model & Wind**: Banking turns, energy-exchanging pitch/dive speed, stall nose-drop + warning below stall speed, fuel burn, and dynamic crosswind gusts (`game/src/flight.js`).
- **3 Courses & Progression**: *Dawn Patrol* (8 rings), *Volcano Run* (12 rings), and *Lighthouse Final* (16 rings), with deterministic `?seed=` generation and `localStorage` best scores.
- **Lit Flight Instruments & Minimap**: Artificial horizon, airspeed/altimeter dials, throttle bar, compass strip, next-ring directional arrow, and top-down archipelago chart (`game/src/hud.js`).
- **Procedural WebAudio**: Synthesized propeller hum, wind rush, ring chimes, and crash effects (`game/src/audio.js`).

## Controls
- **W / S** or **Up / Down**: Pitch (nose down / climb)
- **A / D** or **Left / Right**: Bank / Roll (turns heading)
- **Mouse Drag** (optional): Yoke pitch & roll
- **Shift / E** and **Ctrl / Q** (or **+ / -**): Increase / decrease throttle
- **1 / 2 / 3**: Select course on title/chart screen
- **C**: Toggle Course Chart
- **P / Esc**: Pause
- **R**: Restart sortie
- **M**: Mute / unmute audio

## Run Locally
Requires Node.js 22.18+:

```bash
node serve.ts
# Open http://localhost:8080 in Chrome
```

Build the competition dossier locally:

```bash
mkdir -p /tmp/flight-out && MAKEFUN_OUTPUT_DIR=/tmp/flight-out node main.ts
```
