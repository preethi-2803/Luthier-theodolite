# Asset Pipeline Structure

Place external art and sound assets in the folders below and register them in `assets/manifest.js`:

- `sprites/` — Foreground instrument parts, UI emblems, animated sprite sheets (PNG/WebP/SVG).
- `textures/` — Tileable wood grain, plaster, brass, parchment, or fabric textures.
- `audio/` — Recorded string plucks, brass clicks, tuning fork chimes, and workshop ambience (OGG/MP3/WAV).

By default, **Luthier Theodolite** synthesizes all textures and acoustic sound cues procedurally so the game runs cleanly offline and with zero missing-asset errors.
