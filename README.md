# FantasyUI

[![License: MIT](https://img.shields.io/badge/license-MIT-5cff93.svg)](LICENSE)

**A retro-futuristic starship console for your monitors. It runs in the browser, with nothing to install.**

### ▶ [Launch it: thulrus.github.io/FantasyUI](https://thulrus.github.io/FantasyUI/)

Open it on every screen you have, give each one a different station and go fullscreen.
Your desk turns into the bridge of a ship that is flying, scanning, jumping and
occasionally on fire, all on its own.

![Bridge station in the Neon noir theme during a red alert](docs/screenshots/bridge-noir.jpg)

FantasyUI looks like the computers in '70s and '80s science fiction: CRT glow, scanlines,
vector beams and segment digits. Under the surface it runs a small but real simulation of
a ship. Reactor temperatures rise during a burn because the drive is pulling power. CO₂
creeps up until a scrubber bed swaps over. The comms data rate drops when the signal fades.
Nothing on screen is random noise for its own sake.

It works as a background for streams, a prop for a tabletop game, a set dressing for a film
shoot or a bar, or simply something to look at.

## Quick start

1. Open **https://thulrus.github.io/FantasyUI/**.
2. Pick a **station** and a **theme** in the menu, then press **Launch fullscreen**.
3. **More monitors?** Press **Open another window** (or open the link again), drag the window
   to the next screen, pick a different station and press `F`.

Every window in the same browser shows the **same ship** in sync. Sound an alert on one
screen and every screen goes to Condition Red. The URL remembers each window's station and
theme (for example `#helm-noir` or `#eng-amber`), so you can bookmark one link per monitor.

## Stations

| | |
| --- | --- |
| ![Helm, Phosphor theme, in orbit over a planet](docs/screenshots/helm-phosphor.jpg) **Helm** (Phosphor): forward view, attitude, velocity, drive, sequencer | ![Engineering, Amber theme, during a reactor fault](docs/screenshots/eng-amber.jpg) **Engineering** (Amber): reactor trends, power distribution, first wall, coolant pumps, bus matrix |
| ![Navigation, Vector theme, spooling the jump drive](docs/screenshots/nav-vector.jpg) **Navigation** (Vector): system map, ground track, jump drive, trajectory | ![Science, Monolith theme, mapping a planet](docs/screenshots/science-monolith.jpg) **Science** (Monolith): surface scanner, spectrometer, survey, radiation |
| ![Comms, Neon noir theme](docs/screenshots/comms-noir.jpg) **Comms** (Neon noir): spectrogram, demodulator, link budget, message decoder | ![Tactical, Amber theme, at red alert](docs/screenshots/tactical-amber.jpg) **Tactical** (Amber): radar, target analysis, shields, defence |
| ![Life support, Origin theme](docs/screenshots/life-origin.jpg) **Life support** (Origin): crew heartbeats, CO₂ scrubber cycle, O₂, atmosphere | **Bridge** (top of page): a bit of everything, the one to put on your main screen |

### Any screen size

Each station has a separate layout for each shape and size of screen, and the window picks one
automatically (it switches live when you resize or rotate):

| Screen | Layout |
| --- | --- |
| Phone or tablet held upright | Panels stacked in a column, only the most important ones |
| Phone held sideways, small windows | Three or four big panels |
| Ordinary monitors (4:3 to 16:9) | The standard layout |
| Big 16:9 screens (4K at 100% scaling) | More panels: extra readouts, charts and the ship's log |
| Ultrawide (21:9) | Wider layout with extra panels down the side |
| Super-wide (32:9) | Two screens' worth of panels side by side |

On a touch screen, tap to show the hint, then tap again to open the menu.

## Themes

Every station works in every theme. Each theme has its own typefaces, panel frames, digit
style and screen effects.

| Theme | Feel |
| --- | --- |
| **Phosphor** | 1970s green-screen terminal: curved glass, long afterglow, rolling odometer digits |
| **Amber** | Warm amber terminal with vacuum-fluorescent seven-segment readouts |
| **Neon noir** | Rain on the glass, cyan and hot magenta, colour fringing, a city that never sleeps |
| **Vector** | 1980s vector monitor: thin bright beams on pure black, LED segment digits |
| **Origin** | The original FantasyUI teal-and-cream palette, clean and flat |
| **Monolith** | Late-sixties mission control: wide lettering, white on black, one red eye |

## Controls

| Key | Action |
| --- | --- |
| `Esc` or `?` | Open or close the menu |
| `1`–`8` | Jump to a station |
| `S` / `Shift+S` | Next / previous station |
| `T` / `Shift+T` | Next / previous theme |
| `F` | Fullscreen |
| `A` | Red alert (press again to stand down) |
| `J` | Plot and spool a jump to a new star system |
| `M` | Sound on / off (synthesised hum, radar pings, klaxons) |
| `Q` | Screen effects: full, lite, off (use lite or off on slower machines) |

The menu also has **director commands** for when you want something to happen now: an
engine burn, a planet survey, an unknown contact, an ion storm, a jump or a reactor fault.
Left alone, the ship picks its own adventures.

## What's going on under the hood

- **A ship model, not random numbers.** About a dozen linked systems are updated every
  50 ms:
  - a fusion reactor with heat balance and a coolant loop that controls itself,
  - a power bus with a battery and switched loads,
  - swing-bed CO₂ scrubbers, O₂ and N₂ make-up valves and a cabin thermostat,
  - rocket-equation Δv, orbital approach and capture, and attitude thrusters holding a dead band,
  - a radio link budget (path loss, signal-to-noise, data-rate steps, Doppler, light delay),
  - radiation counts, shields, crew heart rates and more.
- **Instruments that behave like instruments.** About 65 sensor channels read that model.
  Each has its own update rate, resolution, noise and caution and warning limits, so readouts
  tick and jitter the way real telemetry does, and warning lamps light for real reasons.
- **A scenario director** strings events into little stories (contacts that turn out
  friendly or hostile, surveys with orbit insertion, jumps, faults and recovery) and writes
  the ship's log as it goes.
- **Procedural star systems.** Every jump lands somewhere new, with its own star, planets,
  terrain and composition.
- **CRT rendering.** Panels are drawn on a canvas, then a WebGL pass adds phosphor
  persistence, bloom, scanlines, aperture mask, screen curvature, colour fringing, grain,
  flicker and vignette, plus flashes, glitches and warp for big moments.
- **Multi-window sync with no server.** The windows talk over `BroadcastChannel`. One is
  elected (with a Web Lock) to run the simulation and broadcast it 20 times a second. If it
  closes, another takes over.

## Running it yourself

There is no build step. It's plain HTML and JavaScript modules in [`web/`](web/).
Browsers won't load modules from `file://`, so serve the folder with any static server:

```bash
cd web && python3 -m http.server 8000
```

(`npx serve web -l 8000` works too.)

Then open http://localhost:8000.

Every push to `main` is published to GitHub Pages by
[`.github/workflows/pages.yml`](.github/workflows/pages.yml). To host your own copy, fork the
repo and set **Settings → Pages → Source** to **GitHub Actions**.

## Project layout

```
web/
  index.html            page, menu and styles
  js/main.js            boot, render loop, menu and keys
  js/sim/               ship model, telemetry, scenario director, star systems
  js/widgets/           radar, maps, viewscreen, gauges, charts, log…
  js/gfx/               canvas helpers and the WebGL CRT pass
  js/themes.js          the six themes
  js/stations.js        the eight stations, with a layout per screen size
  js/sync.js            multi-window sync
docs/screenshots/       images for this README
.github/workflows/      GitHub Pages deploy
```

FantasyUI started as a Python/PyQt6 desktop app. That version is no longer maintained; it's
still in the git history at commit
[`cad46f7`](https://github.com/thulrus/FantasyUI/tree/cad46f7) if you want to look at it.

## License

FantasyUI is released under the [MIT License](LICENSE). Use it for anything you like,
commercial projects included: streams, films, games, installations, your own forks. The only
condition is that you keep the copyright and license notice with any copy of the code. A
credit line and a link back to this repo are always appreciated.
