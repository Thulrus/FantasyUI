# FantasyUI — browser prototype

A proof of concept for rebuilding FantasyUI as a browser app: one simulated ship, several
station screens, switchable retro themes, and a WebGL CRT pass over everything.

## Run it

Open `index.html` in any modern browser. Nothing to install or build.

## Controls

| Key | Action |
| --- | --- |
| `T` / `Shift+T` | Next / previous theme (Phosphor, Amber, Neon noir, Vector, Origin) |
| `S` / `Shift+S` | Next / previous station (Bridge, Viewscreen, Engineering, Navigation) |
| `A` | Trigger / cancel red alert (synced to every open window) |
| `F` | Fullscreen |

The URL hash picks the station and theme, so each monitor can bookmark its own,
for example `index.html#view-noir` on the centre screen and `index.html#eng-noir` on the side.

## How it works

- **Clock-driven simulation.** Every value, radar track, log line and scenario phase is a
  function of the wall clock and fixed seeds, so separate windows on separate monitors show
  the same ship without a server. A `BroadcastChannel` syncs user actions (theme, red alert).
- **Scenario director.** A ~4 minute loop: cruise → contact → red alert → cruise → planet
  survey. Channels ease toward per-phase targets with noise on top, so systems react together.
- **Rendering.** Panels draw to a 2D canvas; a two-pass WebGL shader adds phosphor persistence,
  bloom, scanlines, curvature, chromatic aberration, grain, flicker and vignette, tuned per theme.

Carried over from the Python version: the noise-driven data bus, the radar's sweep reveal and
ghost trails, the contour terrain, the light grid, the terminal message corpus, and the
original teal/cream palette (the "Origin" theme).
