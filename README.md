```
 ██╗     ██╗   ██╗███╗   ███╗██╗███╗   ██╗ ██████╗ ███████╗
 ██║     ██║   ██║████╗ ████║██║████╗  ██║██╔═══██╗██╔════╝
 ██║     ██║   ██║██╔████╔██║██║██╔██╗ ██║██║   ██║███████╗
 ██║     ██║   ██║██║╚██╔╝██║██║██║╚██╗██║██║   ██║╚════██║
 ███████╗╚██████╔╝██║ ╚═╝ ██║██║██║ ╚████║╚██████╔╝███████║
 ╚══════╝ ╚═════╝ ╚═╝     ╚═╝╚═╝╚═╝  ╚═══╝ ╚═════╝ ╚══════╝
                See clearly. Hear everything.
```

[![CI](https://github.com/luminos-accessibility/luminos/actions/workflows/ci.yml/badge.svg)](https://github.com/luminos-accessibility/luminos/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/luminos-accessibility/luminos/graph/badge.svg)](https://codecov.io/gh/luminos-accessibility/luminos)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue)](LICENSE)

Luminos is a free, open-source screen magnifier for people with low vision, and will
read the screen aloud too: one tool, with the same shortcuts and settings on Linux,
macOS, OpenBSD and Windows.

**It is in early development and not ready for daily use.** The parts of a full-screen
magnifier for Linux with X11 are built, but two defects keep them from working together
on a real desktop. There is no release yet.

## Why

People with low vision choose between the magnifier built into their system, which is
basic, commercial suites that run only on Windows and can cost hundreds to thousands of
dollars, and open-source tools that cover one half or one system. On Linux and OpenBSD
nothing joins magnification and speech, and most standalone Linux magnifiers do not
work on Wayland.

Luminos joins magnification and speech in one tool that is free for everyone, works
beside your screen reader, and never sends anything on your screen anywhere. The
[business requirements](docs/BRD.md) say what it will do, and the
[market report](docs/research/market-and-users.md) has the evidence.

## Where it stands

Built, for Linux with X11:

- Full-screen magnification from 1.5x to 20x that follows the mouse pointer.
- Global shortcuts:

  | Keys       | Action                         |
  | ---------- | ------------------------------ |
  | Ctrl+Alt+= | Zoom in                        |
  | Ctrl+Alt+- | Zoom out                       |
  | Ctrl+Alt+8 | Turn magnification on and off  |
  | Ctrl+Alt+0 | Return to the default zoom, 2x |

- A control panel with the zoom level, and a tray icon.

Known defects, which the [current plan](docs/plans/epic-05-implementation-plan.md) and
the work on Wayland fix:

- The magnified picture flickers. On a test display the plain desktop showed most of the
  time.
- Shortcuts and pointer tracking stop while another window is in use.
- Settings are not kept: every start begins with the ones in `config.toml`, which
  nothing writes yet.
- Displays with a scaling factor, such as 150% or 200%, do not work.
- The Lens and Docked choices in the control panel do nothing yet.
- On Wayland the application starts, but its magnification is limited.

## What comes next

| Epics      | What they bring                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------- |
| First      | A repair: settings that are kept                                                                     |
| E8         | Wayland, which current GNOME and KDE Plasma need                                                     |
| E5 to E7   | Lens and docked modes; colours and pointer aids; following the keyboard focus and your own shortcuts |
| E9         | Packages to install. Version 1.0.0 follows                                                           |
| E10, E11   | A natural voice, on your computer, that reads what you see or select                                 |
| E12 to E16 | macOS; sharp text at high zoom; text in images; OpenBSD; several monitors, presets and a setup guide |
| E17 to E20 | Windows; plugins; organisations and languages                                                        |

Each epic and its user stories are in the [BRD](docs/BRD.md#9-epics).

## Build and run

You need Linux, stable [Rust](https://rustup.rs), Node 24 with `corepack`, and these
libraries (Debian and Ubuntu names):

```bash
sudo apt-get install libwebkit2gtk-4.1-dev libsoup-3.0-dev \
  libjavascriptcoregtk-4.1-dev libayatana-appindicator3-dev libpipewire-0.3-dev \
  libasound2-dev libwayland-dev libx11-dev libxi-dev libxtst-dev libegl-dev libgbm-dev
```

Then:

```bash
git clone https://github.com/luminos-accessibility/luminos.git
cd luminos
corepack enable
pnpm --dir ui install --frozen-lockfile
pnpm --dir ui build
cargo run -p luminos-app
```

Transparency needs a compositor, which GNOME and KDE Plasma have; with a plain window
manager, start one such as `picom`. Closing the control panel quits Luminos.

To run the unit tests, install [cargo-nextest](https://nexte.st) and run
`cargo nextest run --workspace --exclude luminos-app`, and `pnpm --dir ui test` for the
control panel. [CLAUDE.md](CLAUDE.md) lists every check that CI makes.

## How it is built

Rust for the engine, with [wgpu](https://wgpu.rs) drawing the magnified view in a
transparent window that lets every click through, and [Tauri](https://tauri.app) with
React for the control panel. Each platform service, such as capturing the screen, is
behind an interface with one back end per platform.

```
crates/
├── luminos-types/      Shared data types
├── luminos-platform/   Platform interfaces, the X11 back end, mocks
├── luminos-core/       State, settings, shortcuts
├── luminos-gpu/        Textures, shaders, the view, frame timings
├── luminos-tts/        Speech (empty until E10)
└── luminos-app/        The application: windows, IPC, tray
ui/                     The control panel (React)
e2e/                    End-to-end tests
tools/                  Development scripts
docs/                   Requirements, design, plans and reports
```

| Document                                            | What it answers                                     |
| --------------------------------------------------- | --------------------------------------------------- |
| [BRD.md](docs/BRD.md)                               | What Luminos does, for whom, and in which order     |
| [TECH_STACK.md](docs/TECH_STACK.md)                 | What it is built with, and every technical decision |
| [plans/](docs/plans/epic-05-implementation-plan.md) | How the current epic is broken down, and its status |
| [design/](docs/design/rendering.md)                 | How the parts work                                  |
| [verification/](docs/verification/README.md)        | What was tested, and what was not                   |
| [known-issues/](docs/known-issues/README.md)        | Defects in other projects that we work around       |
| [research/](docs/research/market-and-users.md)      | Users, market, funding and technology               |

## Contributing

- **Tell us how you use your computer.** If you have low vision, or work with people who
  do, your experience is the most useful contribution there is. Open an
  [issue](https://github.com/luminos-accessibility/luminos/issues).
- **Code.** Requirements come first: a change implements something in the
  [BRD](docs/BRD.md), and [BRD §11](docs/BRD.md#11-guidance-for-development) says how work
  flows from there. Coding and commit rules are in [CLAUDE.md](CLAUDE.md).
- **Rights.** Contributions stay under GPLv3, and there is no contributor licence
  agreement. Sign off your commits (`git commit -s`) to state that you may contribute them,
  as the [Developer Certificate of Origin](https://developercertificate.org) puts it.

Versions follow [VERSIONING.md](VERSIONING.md), and changes are listed in
[CHANGELOG.md](CHANGELOG.md).

## The name

From the Latin _lumen_, light. See clearly. Hear everything.

## Licence

[GNU General Public License v3.0](LICENSE). Accessibility software should be a public
good, and this keeps Luminos and everything derived from it free.

Luminos owes much to [NVDA](https://www.nvaccess.org/), which showed that free
accessibility software can reach everyone, and to the authors of
[wgpu](https://github.com/gfx-rs/wgpu), [Tauri](https://github.com/tauri-apps/tauri),
[xcap](https://github.com/nashaofu/xcap) and [x11rb](https://github.com/psychon/x11rb).
