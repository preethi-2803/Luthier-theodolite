# Luthier Theodolite

A steampunk-inspired acoustic workshop HTML5 Canvas & JavaScript game foundation.

## Highlights

- **Zero-dependency, cross-browser foundation** — runs cleanly over both `http://` (via `npm start`) and direct `file://` opening of `index.html`, with graceful compatibility checks and fallbacks (`Canvas 2D`, `devicePixelRatio` capped at `2×`, `ResizeObserver`, `PointerEvent` fallback, `requestAnimationFrame` fallback, `Web Audio` optional synthesis, custom rounded-rect path helper).
- **Scalable HiDPI Rendering** — virtual `1280 × 720` logical stage centered inside any viewport aspect ratio with seamless edge-to-edge background bleeding (no dead black bars).
- **Explicit Game State Machine** — `BOOT` → `LOADING` → `TITLE` → `WORKSHOP` ⇄ `PAUSED`, with smooth brass-shadow transitions and accessible HTML HUD overlays.
- **Asset Structure & Procedural Surfaces** — declarative `assets/manifest.js` plus cached offscreen-canvas generators for plaster patina, vertical walnut wainscoting, workbench wood grain, spruce soundboard grain, brushed brass, parchment, and subtle film grain.
- **Interactive Acoustic Workshop Scene** — arched dusk mullioned window with distant steam plumes, hanging brass resonator pipes, copper conduits & gauge, framed blueprint, meshing clockwork gears, tool rack, brass oil lamp, A440 tuning fork, glass vacuum tube, and the centerpiece **Luthier Theodolite** with harmonic strings and a live resonance oscilloscope dial.

## Project Structure

```text
index.html                  # Single-screen responsive HTML shell
styles.css                  # Steampunk brass/walnut UI chrome & responsive layout
server.js                   # Zero-dependency local HTTP server (npm start)
assets/
  manifest.js               # External asset registry
  sprites/                  # Foreground sprites & overlays
  textures/                 # Tileable material textures
  audio/                    # Audio samples & ambience
src/
  game.js                   # Engine bootstrap, loop, state wiring, telemetry
  core/
    config.js               # Virtual resolution, DPR cap, states, palette tokens
    compat.js               # Browser capability detection & Canvas helpers
    events.js               # Decoupled pub/sub event bus
    viewport.js             # Scalable HiDPI canvas viewport manager
    input.js                # Unified pointer + keyboard input mapped to stage coords
    state.js                # Finite state machine with transition fades
    audio.js                # Optional procedural Web Audio acoustic engine
    assets.js               # Asset loader & procedural offscreen textures
  scene/
    drawing.js              # Reusable steampunk/luthier vector & instrument helpers
    workshopEnvironment.js  # Cached vaults, subterranean chasms, benches & instruments
    workshopScene.js        # Layered single-screen acoustic workshop scene
```

## Running Locally

Option 1 — Serve locally (recommended):

```bash
npm start
```

Then open `http://127.0.0.1:4173/`.

Option 2 — Open `index.html` directly in any modern browser.

## Controls

- **Enter / Space** — Enter Workshop from Title screen
- **Click objects** — Pluck the 4 harmonic strings (`G`, `D`, `A`, `E`), strike the A440 tuning fork, wind the clockwork gears, nudge the pendulum, tilt the theodolite sight, or dim/brighten the oil lamp
- **Keys `1`–`4`** — Pluck `G`, `D`, `A`, `E` strings directly
- **`P` / `Esc`** — Pause / Resume
- **`M`** — Toggle sound mute
- **`F3` / `` ` ``** — Toggle live rendering telemetry overlay
