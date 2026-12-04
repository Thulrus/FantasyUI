# FantasyUI

A retro-futuristic starship console that runs in the browser. Open one window per monitor,
pick a station on each, go fullscreen, and every screen shows the same living ship.

**Live:** https://thulrus.github.io/FantasyUI/

## Using it

1. Open the site. The menu (`Esc`) lets you pick a **station**, a **theme** and launch.
2. For more monitors, press **Open another window**, drag it to the next screen, pick a
   different station, and press `F` for fullscreen.
3. All windows in the same browser share one simulation. One window runs the ship and
   broadcasts it to the others. If that window closes or is hidden, another takes over.

The URL hash remembers the station and theme (`#helm-noir`, `#eng-amber`), so each monitor
can be bookmarked.

### Stations

| # | Station | What's on it |
| - | --- | --- |
| 1 | Bridge | Forward view, radar, ship log, velocity, caution & warning, key status |
| 2 | Helm | Big forward view, attitude indicator, velocity, drive, sequencer, proximity |
| 3 | Engineering | Reactor trends, power distribution schematic, first wall, coolant, fusion core, bus matrix |
| 4 | Navigation | System map, ground track, jump drive, trajectory, velocity |
| 5 | Science | Surface scanner, ground track, spectrometer, survey, radiation |
| 6 | Comms | Spectrogram, demodulator, link budget, decoder, signal trend |
| 7 | Tactical | Large radar, target analysis, shields, defence |
| 8 | Life support | Crew ECGs, CO₂ scrubber cycle, O₂, atmosphere, radiation |

### Themes

- **Phosphor**: 1970s green tube, heavy curvature and afterglow, rolling odometer digits.
- **Amber**: warm terminal with vacuum-fluorescent seven-segment readouts.
- **Neon noir**: rain on the glass, cyan and magenta, chromatic fringing.
- **Vector**: thin bright beams on pure black, LED segment digits.
- **Origin**: the original FantasyUI teal-and-cream palette.
- **Monolith**: late-sixties mission control, wide lettering, white on black.

### Keys

| Key | Action |
| --- | --- |
| `Esc` / `?` | Menu |
| `S` / `Shift+S`, `1`–`8` | Next / previous station, or jump to one |
| `T` / `Shift+T` | Next / previous theme |
| `F` | Fullscreen |
| `A` | Red alert (press again to stand down) |
| `J` | Plot and spool a jump |
| `M` | Sound on / off |
| `Q` | Effects quality (full, lite, off) |

The menu also has director commands (burn, survey, contact, ion storm, jump, reactor fault).

## How it works

- **A physical ship model, not random signals.** `js/sim/ship.js` integrates a small set of
  real-ish systems every 50 ms: reactor heat balance with a PI-controlled coolant loop,
  a power bus with loads and battery, CO₂ swing-bed scrubbers (the sawtooth on Life
  support), bang-bang O₂/N₂ valves, rocket-equation Δv, vis-viva approach and orbit,
  an RCS dead-band limit cycle, a comms link budget (path loss, SNR, data-rate ladder,
  Doppler, light time), Poisson radiation counts and crew heart rates. Values move because
  something caused them to.
- **Sensors on top.** `js/sim/telemetry.js` reads the model through ~65 channels, each with
  its own sample rate, quantisation, sensor noise and caution/warning limits, so readouts
  tick and jitter like instruments instead of drifting smoothly.
- **A scenario director** (`js/sim/director.js`) strings together cruise, burns, contacts
  (friendly or hostile), ion storms, planet surveys, jumps and reactor faults, and writes
  the ship's log as it goes.
- **Procedural star systems** (`js/sim/galaxy.js`): every jump lands somewhere new.
- **Rendering.** Widgets draw to a 2D canvas, then a WebGL pass adds phosphor persistence,
  bloom, scanlines, aperture mask, curvature, aberration, grain, flicker and vignette,
  tuned per theme, plus flashes, glitches and warp for events.
- **Multi-window sync.** `BroadcastChannel` plus a Web Lock elect a leader that runs the
  simulation and broadcasts state at 20 Hz; followers interpolate between packets.

## Running locally

It's plain ES modules with no build step, but browsers won't load modules from `file://`.
Serve the folder:

```bash
cd web && python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploying

`.github/workflows/pages.yml` publishes `web/` to GitHub Pages on every push to `main`
(Settings → Pages → Source: GitHub Actions).
