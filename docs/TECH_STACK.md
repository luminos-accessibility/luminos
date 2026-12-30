# Luminos — Tech Stack

| Field        | Value                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------- |
| Status       | E1 to E4 are built for Linux X11, with the defects in §3.7. Everything marked "planned" is a choice, not code |
| Owner        | Renato Oliveira                                                                                               |
| Last updated | 2026-12-23. Checked against the code, the manifests and the registries of that day                            |
| Requirements | [BRD.md](BRD.md). It sets the scope: nothing beyond it is built                                               |

This document says what Luminos is built with, how the parts fit together, and why
each choice was made. The rule throughout: **one choice per need, and an interface of
our own around whatever may have to be replaced.** Requirement IDs (`A11Y-*`, `SEC-*`,
`NFR-*`, `US-*`, `R*`, `OQ-*`) refer to the BRD. How each part works in detail is in
`docs/design/`.

Nothing has been released. Frame time, start-up time and memory were never measured on
real hardware (R5), so no choice below is proven to meet its target.

---

## 1. Summary

| Layer                    | Choice                                                                              | State                       | Main reason                                                                                                       |
| ------------------------ | ----------------------------------------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Languages                | Rust (engine), TypeScript (control panel, tests, scripts), WGSL (shaders)           | Built                       | Each where it is strongest (§2)                                                                                   |
| Application shell        | Tauri 2, one event loop, two windows                                                | Built                       | System webview, typed IPC, tray and packaging without shipping a browser (D-03, D-06)                             |
| Control panel            | React 19, Zustand, Zod, Vite 6                                                      | Built                       | Native, accessible controls that axe can check (D-04)                                                             |
| Magnified view           | wgpu 29 on a transparent, click-through window                                      | Built, with a defect (§3.7) | One renderer for every platform (D-08)                                                                            |
| Screen capture           | xcap on X11                                                                         | Built, likely to change     | Asks the X server directly; slow path and flicker to be solved in E5 (D-11, D-12)                                 |
| Input and window control | x11rb: XInput2, SHAPE, EWMH                                                         | Built, with a defect (§3.7) | Full control, no abandoned library in between (D-13, D-15)                                                        |
| State                    | Immutable `AppState` behind `ArcSwap`                                               | Built                       | No lock in the frame path (D-18)                                                                                  |
| IPC                      | Tauri commands and events, typed by tauri-specta                                    | Built                       | Rust and TypeScript cannot drift apart (D-21)                                                                     |
| Settings                 | One TOML file, replaced atomically                                                  | Built                       | Readable, and safe in a power cut (D-25, D-45)                                                                    |
| Checks                   | Clippy pedantic, nextest, Vitest with axe, WebdriverIO, GitHub Actions              | Built                       | Every layer is tested without a real display (§6)                                                                 |
| Focus tracking           | AT-SPI2 through `atspi`                                                             | Planned, E7                 | The accessibility interface of Linux (D-38)                                                                       |
| Wayland                  | Desktop portals, PipeWire, layer-shell                                              | Next, E8                    | Should do for the docked strip, except on GNOME; full-screen and lens may need the desktop's own magnifier (D-39) |
| Packages                 | Tauri bundler: deb, rpm, AppImage                                                   | Planned, E9                 | A tool we already have (D-40)                                                                                     |
| Speech                   | Kokoro or Piper voices through `sherpa-onnx`; espeak-ng as a separate process; cpal | Planned, E10                | A natural voice on the device, with a compatible licence (D-34, D-35, D-36)                                       |

## 2. Languages

- **Rust, edition 2024:** everything that captures, draws, listens or speaks. It runs
  for hours above every other application, so memory safety and steady frame times
  count more than speed of writing.
- **TypeScript 6:** the control panel, the end-to-end tests and the scripts in
  `tools/`, which Node runs directly (D-31).
- **WGSL:** two magnification shaders.

No Python, Ruby or Kotlin. `rust-version` is 1.92, our own choice; the newest version
a direct dependency asks for is 1.88 (`image`). The toolchain file says `stable`, so a
new Rust release can break the lint job without a change of ours; new Clippy lints did
so in June 2026.

## 3. Architecture

### 3.1 One process, one loop, two windows

```text
 luminos-app (one process)
 ┌──────────────────────── main thread: tauri::App::run ───────────────────────┐
 │                                                                             │
 │  Control panel window                    Overlay window                     │
 │  WebKitGTK webview, React                transparent, on top, click-through │
 │        │        ▲                              ▲                            │
 │        │ command│ event                        │ present (wgpu)             │
 │        ▼        │                              │                            │
 │   StateManager ─┴──────► ArcSwap<AppState> ──► frame: track, capture,       │
 │        ▲                                       upload, draw                 │
 └────────┼───────────────────────────────────────────▲────────────────────────┘
          │ state change                              │ "draw", 60 times a second
 luminos-input-processor                       luminos-cadence
          ▲ channel (256)                      timer thread; also handles signals
 luminos-input-x11
 waits for XInput2 events
```

- **Control panel:** the window `control-panel`, 960 by 560 times the text size of the system
  (D-49), a webview with the React application from `ui/`.
- **Overlay:** the window `overlay`, without decoration, over the whole primary monitor.
  It loads an empty page; wgpu draws to the window itself.
- **One loop** owns both (D-06). Never start a second one. The reasons, the
  alternatives and the limits are in [event-loop.md](research/event-loop.md).
- **A compositor is needed** for transparency. Without one Luminos logs a warning and
  goes on with an opaque overlay.

### 3.2 Crates

| Crate              | Owns                                                                                                                                                            | Must not                                         |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `luminos-types`    | Data types shared by all: rectangles, displays, frames, modes                                                                                                   | Depend on another crate of the workspace         |
| `luminos-platform` | Six traits (`ScreenCapture`, `WindowManager`, `InputMonitor`, `FocusTracker`, `TtsEngine`, `AudioOutput`) and a mock of each. X11 back ends for the first three | Depend on Tauri or winit                         |
| `luminos-gpu`      | Device, surface, source texture, shaders, the arithmetic of the view (tracking and zoom), frame timings                                                         | Know about settings or windows                   |
| `luminos-core`     | State, settings, shortcuts, the input pipeline                                                                                                                  | Need a display                                   |
| `luminos-tts`      | Nothing yet; a placeholder until E10                                                                                                                            | —                                                |
| `luminos-app`      | Start-up, both windows, the frame, IPC, tray, signals                                                                                                           | Hold logic that could be tested in a lower crate |

`luminos-core` and `luminos-gpu` do not depend on each other. The modules for Wayland, macOS, OpenBSD and Windows are
empty.

### 3.3 Threads

| Thread                    | Does                                                                                                            |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Main                      | The loop, both windows, and the whole frame: capture, upload, draw, present. There is no separate render thread |
| `luminos-cadence`         | Every 16.7 ms asks the loop for a frame; checks the flag of the signal handler                                  |
| `luminos-input-x11`       | Waits for X11 input. Pointer moves are dropped when the channel is full, keys never                             |
| `luminos-input-processor` | Turns input into state changes: pointer position, shortcuts                                                     |
| `luminos-settings`        | Writes the settings file 20 ms after a change, and once more at exit; every 5 s while that fails (D-45)         |
| `luminos-instance`        | Waits for further starts of Luminos and has the control panel shown (D-46)                                      |
| `luminos-show-panel`      | Short-lived: brings the control panel to the front when the tray's menu asks for it                             |
| Tauri's own               | Run the commands of the control panel                                                                           |

The two input threads cannot be interrupted while they wait, so at exit they end with
the process (NFR-09).

### 3.4 State

`AppState` is one immutable value: the settings, among them whether magnification is on,
and the pointer position. `StateManager` is the only writer. It copies the value, changes the
copy and swaps it in (D-18). The frame loads it once and works with that copy, so a
frame never sees half a change. The zoom level is limited to 1.5 to 20 here, whoever
asks. `StateManager` also tells the thread that saves about every change of a setting, so
no caller can forget it.

### 3.5 How a frame is made

1. The timer thread sends a small closure to the loop, which sets a **dirty flag**. Input
   and commands set the same flag (D-19).
2. When the loop has emptied its queue and the flag is set, it loads the state.
3. Magnification off: it presents one empty, transparent frame. Done.
4. Magnification on: the part of the screen to show is the size of the view divided by the
   zoom level. It lies in proportion to the pointer: at the left edge of the screen it
   shows the left edge, in the middle the middle (D-42).
5. xcap captures that part and a margin of two pixels. The overlay is hidden before and
   shown after (D-12).
6. The pixels go to a texture. A shader scales the visible part of them to the window
   (D-43), and wgpu presents at the next vertical sync (D-09, D-10).

If a capture fails, nothing is drawn and the last picture stays on the screen, frozen
(A11Y-02.3; ST-12). If the surface is lost, it is set up
again once. The last 120 frame times are kept; a 99th percentile above 20 ms, or 33 ms,
for 300 frames is written to the log. More in [rendering.md](design/rendering.md).

### 3.6 How a setting travels

**From the control panel.** The slider calls `set_zoom_level`. The command checks the
value, `StateManager` limits and stores it, and the flag is set. The next frame uses it,
at most one tick of the timer later (NFR-07).

**From a shortcut.** The input thread matches the keys and changes the same state through
the same `StateManager`. **Defect:** keys and pointer moves do not arrive while another
window has the focus or takes them (§3.7); ST-2 of the
[E5 plan](plans/epic-05-implementation-plan.md) repairs it.

**Back to the control panel.** The loop compares the state with what it last reported and
emits an event when the zoom level, the mode or on and off differ. The panel therefore also hears of
its own changes. It shows a change at once and takes it back, with a message, when the
command fails.

IPC as it is today. Every command can fail with a text message.

| Command                          | Does                                                                                |
| -------------------------------- | ----------------------------------------------------------------------------------- |
| `get_current_settings`           | Returns all settings                                                                |
| `set_zoom_level(level)`          | Refuses what is not a number, limits the rest                                       |
| `set_magnification_mode(mode)`   | Stores full-screen, lens or docked. Only full-screen is drawn                       |
| `toggle_magnification`           | Turns magnification on or off, returns the new state                                |
| `reset_settings`                 | Restores the defaults, except whether magnification is on, and returns the settings |
| `get_frame_timings`              | Returns the frame time summary                                                      |
| `get_settings_status`            | Says what went wrong with the settings file, if anything                            |
| `set_minimize_to_tray(minimize)` | Sets whether closing the control panel hides it in the tray or quits                |

Four events go the other way: `zoom_changed` with the new level, `mode_changed` with
the new mode, `enabled_changed` when magnification goes on or off, and
`settings_status_changed` when saving begins to fail or works again.

The types and the zoom steps come from Rust: `ui/src/ipc/bindings.ts` is generated,
committed and compared in CI (D-21). More in
[control-panel.md](design/control-panel.md).

### 3.7 Known defects in what is built

Found on 2026-12-23. Until the first two are repaired, Luminos is not expected to be
usable on X11. The [E5 plan](plans/epic-05-implementation-plan.md) repairs them all, after E8. Details are in [rendering.md](design/rendering.md) and
[platform-backends.md](design/platform-backends.md).

- **The overlay flickers** (US-5.4, R3), because it is hidden for every capture. On a
  virtual display the plain desktop showed in most samples of the screen
  ([E2](verification/E2.md)).
- **Shortcuts and tracking stop over other applications** (US-3.1, US-3.2). `input.rs`
  selects ordinary XInput2 events on the root window, and X offers those to the
  application's window first. In a test under Xvfb, a focused window that listens for
  motion and keys left Luminos with none of ten pointer moves and none of three key
  presses. Raw events did arrive.
- **A held shortcut repeats** (A11Y-07.3). Key repeats are not filtered, so holding
  Ctrl+Alt+8 turns magnification on and off again and again.
- **Scaled displays do not work** (R10). `xcap` reports them too small and refuses the rest
  of the screen, and the overlay gets the wrong size.

### 3.8 Planned: speech (E10, E11)

```text
text ─► espeak-ng (own process) ─► phonemes ─► sherpa-onnx, Kokoro ─► rubato ─► cpal
```

No code exists. The choices were checked again on 2026-12-23 (sources in §13):

| Part                         | State in December 2026                                                                                                      | Consequence                                                             |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| sherpa-rs                    | Archived and marked deprecated; last release 0.6.8, 2025-10-05; MIT                                                         | Removed on 2026-12-23 (D-34)                                            |
| sherpa-onnx                  | Active: 2.0.4 of 2026-12-09, with an official Rust crate; Apache-2.0                                                        | Replaces sherpa-rs                                                      |
| espeak-ng inside sherpa-onnx | Removed with 2.0.0 (October 2026). Callers may pass phonemes; its own Kokoro word lists cover English and Chinese only      | Our own espeak-ng process is now the way to every other language (D-35) |
| Kokoro-82M                   | Apache-2.0. Model unchanged since 2025-04-10. The 8-bit file is 92 MB, the full one 326 MB                                  | Usable, but quiet: plan for a second model                              |
| Piper                        | The MIT repository is archived. Its successor `piper1-gpl` is GPL-3.0, active (1.9.2, 2026-12-15) and looks for maintainers | Voices for more languages; each voice has a licence of its own to check |
| espeak-ng                    | 1.52.0 of 2024-12-12 is the newest release; GPL-3.0                                                                         | Compatible with GPLv3                                                   |
| cpal                         | 0.18.2 of 2026-08-16; Apache-2.0. Names no sndio                                                                            | OpenBSD needs its own back end (E15)                                    |

- **Kokoro is probably too slow for NFR-04.** On an i9-12900K, far faster than the
  reference hardware, it needs 261 ms with four threads for a sentence of four words, and
  a Piper voice 30 ms. On a Raspberry Pi 4 Kokoro needs 3.2 s for one second of speech.
  Working answer: a Piper voice is the default, Kokoro a choice
  ([speech](design/speech.md#2-findings-that-change-the-plan)). S3 decides on the slowest
  supported computer (R6).
- **Size looks manageable.** The runtime and the application without speech make about
  44 MB on disk and about 17 MB as a deb or rpm
  ([packaging](design/packaging.md#9-size)).
- **The build downloads code.** The build script of the `sherpa-onnx` crate fetches a
  native library from GitHub unless told otherwise, and we found no checksum
  in it. Point `SHERPA_ONNX_ARCHIVE_DIR` at a directory with an archive whose hash we
  have checked (SEC-07).

The pipeline, voices and reading order are in [speech.md](design/speech.md).

## 4. Accessibility and security of the implementation

**Control panel** (A11Y-01, A11Y-06)

- Native controls first: a range input, radio buttons, buttons, headings and landmarks. Tabs and
  the main switch have the roles that ARIA has for them.
- Sizes are in `rem`, colours are our own tokens (D-47), and the system's in a high-contrast
  mode. The style sheet honours reduced motion and higher contrast, and the focus outline is
  never removed.
- Changes are announced through live regions, politely unless something failed.
- `eslint-plugin-jsx-a11y` and axe tests run with the UI checks, and a test computes the contrast
  of the tokens. jsdom draws nothing, so layout is not covered. No pass with a real screen reader is on
  record; see [verification](verification/README.md).

**Overlay** (A11Y-02, A11Y-03)

- **Click-through.** The input region of the overlay and of every window inside it is
  empty (D-16), so clicks reach the application below. One pixel in the top-left corner
  is left over ([known issue](known-issues/tao/click-through-keeps-one-pixel.md)), which
  ST-9 repairs.
- It opens without the focus, is not in the task bar and stays on top.
- Shortcuts are observed, not taken (D-14). Today they do not reach Luminos at all while
  another window has the focus (§3.7).

**Confinement** (SEC-01 to SEC-05)

- **Capabilities.** `capabilities/default.json` gives both windows `core:default` and
  `core:event:default`, nothing else. No plugin for files, network or programs is
  installed (D-24). **Gap:** `core:default` also lets the page call Tauri's own commands, such as those for
  menus and tray icons (SEC-04). ST-9 leaves only listening for events.
- **Our own commands** are open to both windows. Tauri does not limit an application's
  commands unless the build script lists them, and ours does not. The overlay's page is
  empty, so nothing uses this today.
- **Content policy:** `default-src 'self'`, with inline styles allowed.
- **Validation.** Commands refuse a zoom level that is not a number and limit the rest;
  modes are enumerations. The control panel checks the settings and timings it receives
  with Zod (D-22). Every value read from `config.toml` is checked for its type, and a number with
  a documented range is limited to it. The colours have no range yet; nothing uses them before E6 (SEC-05).
- **No privileges.** Capture, input and window control use the user's own X11
  connection. X11 lets every client read the screen and the keyboard; Luminos adds no
  right to that.
- **Nothing leaves.** The code opens no network connection. Screen pixels go from the X
  server to the GPU and are neither logged nor stored. Pointer coordinates appear in the
  log at `debug` level.
- **The socket for a second start** lies in `$XDG_RUNTIME_DIR`, which only the user can enter.
  Luminos reads nothing from it; a connection only shows the control panel.
- Four `LUMINOS_*` environment variables for tests, such as `LUMINOS_LOG_STATE`, are
  compiled into every build. They must be off or gone before the first release (E9).

## 5. Settings and files on disk

### 5.1 The file

| What                   | Where                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| Settings               | `$XDG_CONFIG_HOME/luminos/config.toml`, by default `~/.config/luminos/config.toml`          |
| Damaged settings       | Beside it, as `config.toml.bak`, `config.toml.bak.1` and so on; none is overwritten         |
| One instance per user  | `luminos.lock` and `luminos.sock` in `$XDG_RUNTIME_DIR`, which the system empties at logout |
| Profiles (planned, E9) | `~/.config/luminos/profiles/`                                                               |
| Voices (planned, E10)  | Under `$XDG_DATA_HOME/luminos/`                                                             |
| Log                    | Standard error only; `RUST_LOG` sets the level, `info` by default                           |

- **Format:** `schema_version = 1`, then one table per group of settings (D-25).
- **Writing:** a temporary file in the same directory, with mode 0600, flushed to disk
  and renamed over the old one; then the directory is flushed.
- **Reading:** a missing file gives the defaults. Of a damaged one, every value that can be
  read is kept, and the others get their defaults; the file is copied first, and the control
  panel says what happened (NFR-06). When no copy can be made, the file is left alone and
  nothing is saved in that run.
- **Saving:** on a thread of its own, 20 ms after the first of one or more changes, whoever made
  them, and once more at exit (D-45). When it fails, the control panel says so, and another
  attempt follows every 5 s.

### 5.2 What to know before touching settings

- **A new field needs a default and a range.** A file without it gets the default. The range
  goes into `AppSettings::limited_to_ranges`, and the field into the schema of the control panel.
- **A file that cannot be read** gives the defaults and is left alone, and nothing is saved in
  that run. The control panel says so. This covers missing permissions, a link to nowhere,
  something that is no file, and more than 32 KB.
- **An older version drops what a newer one has stored.** `schema_version` is written but not
  read yet. That has to change with the first release that alters the format (US-9.1.2).
- **Changing the file by hand** has an effect at the next start only. While Luminos runs, the
  next change in it overwrites the file.

Most fields exist ahead of their feature:

| Fields                                                                                                                                              | Effect today                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `enabled` of the magnification                                                                                                                      | Works                                            |
| `zoom_level`                                                                                                                                        | Works                                            |
| `minimize_to_tray`                                                                                                                                  | Works                                            |
| `interpolation`                                                                                                                                     | Read once at start                               |
| `mode`                                                                                                                                              | Stored and reported, does not change the picture |
| `target_fps`                                                                                                                                        | Labels the frame time summary, limits nothing    |
| Dock, lens, tracking, colours, cursor, speech, shortcuts, `present_mode`, `gpu_preference`, `smooth_scrolling`, start on login, show panel on start | None                                             |

## 6. Tooling

### 6.1 Build

- **Order matters:** `pnpm --dir ui build` first, then Cargo. The application embeds
  `ui/dist`.
- **pnpm 10.33.4 through `corepack`, Node 24.** `ui/` and `e2e/` are separate projects,
  each with its lock file.
- **Profiles:** `dev`; `release` (thin link-time optimisation); `dist` for what we will
  ship (optimised for size, no unwinding, stripped). It is
  not used yet, but it builds ([packaging](design/packaging.md#1-what-the-tree-contains)).

| Feature of `luminos-app`         | Default | Meaning                                                                 |
| -------------------------------- | ------- | ----------------------------------------------------------------------- |
| `tauri`                          | On      | The application itself. Without it the crate builds without WebKitGTK   |
| `custom-protocol`                | On      | Serve the embedded control panel. Off only for hot reload (D-26)        |
| `ci_platform_tests`              | Off     | Tests that need a display; also in `luminos-platform` and `luminos-gpu` |
| `integration_tests`, `profiling` | Off     | Test helpers; reserved                                                  |

### 6.2 Checks

| Tool                              | Covers                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------- |
| rustfmt; Prettier                 | Format of Rust; of `ui/`                                                                    |
| Clippy                            | `pedantic`, no `unwrap` or `expect` outside tests, warnings are errors; at most 7 arguments |
| ESLint, `tsc`                     | `ui/`: typescript-eslint, React hooks, jsx-a11y, no `any`                                   |
| cargo-nextest                     | Rust tests. The `ci` profile retries twice, so a flaky test shows as flaky, not as failed   |
| Vitest, Testing Library, jest-axe | Components, stores, schemas and IPC wrappers in jsdom                                       |
| WebdriverIO with `tauri-driver`   | The built application: the real webview against the real engine (D-32)                      |
| `tools/check-docs.ts`             | Identifiers and links in the documents                                                      |

Tests with a display use a private Xvfb, `picom` as compositor and Mesa's software
renderer. That proves logic, not speed, and an empty Xvfb hid the input defect of §3.7:
**a test of input or capture needs another window on the screen.**

### 6.3 CI

GitHub Actions, on every push and on pull requests to `main`; Linux only. Everything waits
for `lint`.

| Job              | Runs                                                                                                 |
| ---------------- | ---------------------------------------------------------------------------------------------------- |
| `lint`           | rustfmt, `tools/check-docs.ts` and its tests, Clippy without `luminos-app`, `cargo deny`             |
| `test-rust-unit` | Tests of every crate but `luminos-app`                                                               |
| `security`       | `cargo deny`, `cargo audit`                                                                          |
| `coverage`       | cargo-llvm-cov, sent to Codecov                                                                      |
| `test-platform`  | X11 back ends under Xvfb, input sent by `xdotool`                                                    |
| `test-gpu`       | Shaders and renderer on Mesa's software renderer                                                     |
| `test-app`       | UI build, Clippy and unit tests of `luminos-app`, comparison of the IPC bindings                     |
| `test-e2e`       | The end-to-end tests                                                                                 |
| `test-ui`        | Type check, ESLint, format check and tests of `ui/`, type check of `e2e/`, and `pnpm audit` for both |

The last run checked, on 2026-12-23 for commit `5f50e81`, passed in all eight. What CI does not do:

- run the ten X11 tests of `luminos-core`;
- run the 26 tests that start the real application (D-33);
- show a presented frame, a tray icon or a real frame time.

**Git hook.** `.githooks/pre-commit` runs rustfmt and Clippy. Each clone switches it on
with `git config core.hooksPath .githooks`.

## 7. Supply chain

### 7.1 Rules (SEC-07)

- **Exact versions** in every manifest (`=1.2.3` in Cargo, no `^` or `~` in npm), at least
  two weeks old, with committed lock files (D-41).
- **No automatic upgrades.** Upgrades are planned between epics (R12).
- **A security fix does not wait,** neither for the next upgrade nor for the two weeks, when
  a confirmed advisory says that the version we use is affected. The commit and §7.3 name
  the advisory. A withdrawn or merely outdated version is no such case.
- **Licences:** `deny.toml` lists what is compatible with GPLv3; anything else fails CI.
- **An ignored advisory needs its reason** in `deny.toml`.
- **A new dependency gets a decision** in §10 before it is used.

Not covered by the rules yet: the Rust toolchain (`stable`), the runner image
(`ubuntu-latest`), the GitHub Actions (pinned
by major version, not by commit) and the Cargo tools CI installs, except `tauri-driver`.

### 7.2 Ignored advisories

All eight are about crates without a maintainer, not about a known hole.

| Advisory                                  | Crate                | Comes through                               | Why it is ignored                                                          |
| ----------------------------------------- | -------------------- | ------------------------------------------- | -------------------------------------------------------------------------- |
| RUSTSEC-2024-0436                         | `paste`              | `specta`; `image`, used by xcap and arboard | Runs at build time only. Replaced upstream, but not in the versions we use |
| RUSTSEC-2026-0192                         | `ttf-parser`         | winit                                       | No fixed version. Goes when our unused winit code goes                     |
| RUSTSEC-2024-0370                         | `proc-macro-error`   | Tauri, GTK 3 bindings                       | Runs at build time only                                                    |
| RUSTSEC-2025-0075, 0080, 0081, 0098, 0100 | five `unic-*` crates | Tauri, `urlpattern`                         | Unicode tables; waits for Tauri                                            |

### 7.3 State on 2026-12-23

**The Rust side is clean.** `cargo deny` and `cargo audit` pass with that day's advisory
database. Before, `cargo audit` reported 16 vulnerabilities in 8 crates. What repaired them:

- the unused `sherpa-rs`, `atspi` and `ashpd` are gone from our manifests until their
  epics (xcap still brings an `ashpd` of its own);
- `serde_json`, `tokio` and `xcap` have new pins (§11.1);
- the lock file has repaired versions of `quick-xml`, `cookie`, `url` and
  `crossbeam-epoch`, chosen one by one, because a plain `cargo update` also takes
  versions younger than two weeks.

Warnings remain that stop neither check: `tao` 0.35.3 and `glib` 0.18 are unsound in
places (RUSTSEC-2026-0717, RUSTSEC-2024-0429) and wait for a newer Tauri; `chrono`, which is in
the lock file but in no build of ours, has no maintainer (RUSTSEC-2026-0543); and `owned_ttf_parser` 0.25.1 was withdrawn by its author, while 0.25.3 of 2026-12-11
is too young for our rule and does not compile with the `ab_glyph` we have.
Together with `ab_glyph` 0.2.33 it does, and both are old enough from 2026-12-26.

**The npm side** had 72 advisories in `ui/` and 98 in `e2e/`, two of them critical, as
`pnpm audit` counts them. Newer versions of `zod`, `vite`, `vitest` and WebdriverIO, and of
what they bring in, leave 2 and 13. Of these, three are high; they concern HTML parsers in
the end-to-end tests and are listed as exceptions with their reason
([known issue](known-issues/cheerio/outdated-html-parsers.md)). CI fails on any other
advisory that is high or critical (D-44).

## 8. Adoption by epic

| Epic     | Joins                                                                                                                                                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1 to E4 | **Built.** Everything in §11 except what is marked unused there                                                                                                                                                                   |
| E8       | `ashpd`, PipeWire and layer-shell (D-39); D-27 ends                                                                                                                                                                               |
| E5       | X11 struts for the docked strip, on Wayland the space the layer shell reserves (D-39), a lens in the shader, raw input events and key grabs, and what S1 recommends for capture (XComposite or shared memory, both through x11rb) |
| E6       | Colour filters and pointer aids in WGSL; a setting for the scaling method                                                                                                                                                         |
| E7       | AT-SPI2 through `atspi` (D-38); shortcuts from the settings                                                                                                                                                                       |
| E9       | Tauri bundler, signatures, a software bill of materials, signed updates (D-40); profiles                                                                                                                                          |
| E10      | `sherpa-onnx`, Kokoro and Piper voices, espeak-ng, cpal, rubato (D-34 to D-37)                                                                                                                                                    |
| E11      | Reading text through AT-SPI2; `arboard` for the selection; speech-dispatcher as fallback (D-37)                                                                                                                                   |
| E12      | macOS: ScreenCaptureKit, `AXUIElement`, Metal, the system voices; notarised disk image                                                                                                                                            |
| E13      | Font rendering, if S4 says so                                                                                                                                                                                                     |
| E14      | Text recognition: Tesseract, or the one of the system; image descriptions on the device                                                                                                                                           |
| E15      | OpenBSD: the X11 back ends again, sndio, a port. xcap does not build there                                                                                                                                                        |
| E16      | RandR for several monitors                                                                                                                                                                                                        |
| E17      | Windows: Windows.Graphics.Capture or DXGI, DirectX 12, AppBar                                                                                                                                                                     |
| E18      | Windows: UI Automation, SAPI voices, a signed installer                                                                                                                                                                           |
| E19      | Plugins. The mechanism is undecided: native libraries or WebAssembly                                                                                                                                                              |
| E20      | Translations; per-application profiles; a configuration file for organisations (OQ-4)                                                                                                                                             |

From E11 on these are candidates, confirmed when the epic is planned. More in
[platform-backends.md](design/platform-backends.md) and
[packaging.md](design/packaging.md).

## 9. Spikes

A spike answers one question before a plan relies on it. Its report goes to
`docs/spikes/`. S2 is the next one, because E8 comes before E5 to E7.

| ID  | Question                                                                                                                                                                                                                   | For | Blocks                         |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------------------------------ |
| S1  | How does the overlay stay out of its own capture without being hidden, on Xfce, a tiling window manager and an older KDE Plasma, and how long does each way of capturing take?                                             | E5  | US-5.4, NFR-01; R3, R4         |
| S2  | Per compositor family (GNOME, KDE Plasma, wlroots): can Luminos capture without seeing itself, stay on top, let clicks through and receive global shortcuts? Can the permission dialog be read before magnification works? | E8  | US-8.1, US-8.2; R2             |
| S3  | On the slowest supported computer: how soon does Kokoro start to speak, how soon does a Piper voice, how much memory do they take, and what does the runtime add to the package?                                           | E10 | US-10.1, NFR-03, NFR-04; R6    |
| S4  | Can text be found through the accessibility interface and drawn again in the right place, font and size, and in how many applications?                                                                                     | E13 | The scope of E13; R1           |
| S5  | Do NVDA and JAWS keep working with a click-through overlay above everything, and do they see it?                                                                                                                           | E17 | The design of E17, US-18.2; R9 |

## 10. Decision log

"Planned, confirm in E<n>" marks a choice that no code depends on yet. A decision that
changes gets a new row, and the old row says which one replaced it.

| ID   | Decision                                                                                                                                                                                                                                             | Reason and rejected alternatives                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-01 | Luminos is GPLv3 (`GPL-3.0-only`)                                                                                                                                                                                                                    | Everyone may use, study, change and share it. espeak-ng is GPL-3.0 too, so combining the two needs no legal construction. The price: libraries and models with a licence that is not compatible are out (SEC-07).                                                                                                                                                                                                                                                                                                          |
| D-02 | The engine is written in Rust                                                                                                                                                                                                                        | No garbage collector in the frame path, memory safety in a program that sees the screen and the keyboard, and direct access to every platform interface we need.                                                                                                                                                                                                                                                                                                                                                           |
| D-03 | Tauri 2 for the control panel                                                                                                                                                                                                                        | A system webview, typed calls into Rust, a tray icon and packaging. Rejected: Electron, which ships a browser with every copy; native Rust interfaces (iced, egui, GPUI), whose accessibility was less certain.                                                                                                                                                                                                                                                                                                            |
| D-04 | React and TypeScript for the control panel                                                                                                                                                                                                           | Native HTML controls reach the accessibility tree without work of ours, and axe and Testing Library can check them (A11Y-01).                                                                                                                                                                                                                                                                                                                                                                                              |
| D-05 | Two windows: a webview for the settings, a GPU surface for the view                                                                                                                                                                                  | The view must not pass through a webview (NFR-01). Rejected: both in one window; they fight for the surface and flicker ([tauri#9220](https://github.com/tauri-apps/tauri/issues/9220), closed as not planned).                                                                                                                                                                                                                                                                                                            |
| D-06 | One event loop, `tauri::App::run`                                                                                                                                                                                                                    | Rejected: a winit loop of its own for the overlay, as E2 had it. On macOS two such loops displace each other. Reasons and evidence: [event-loop.md](research/event-loop.md).                                                                                                                                                                                                                                                                                                                                               |
| D-07 | The overlay is a second Tauri window                                                                                                                                                                                                                 | Follows from one loop. It replaced a winit window. The price is an empty, transparent page inside it, because a window without a webview needs Tauri's `unstable` feature.                                                                                                                                                                                                                                                                                                                                                 |
| D-08 | wgpu draws the view                                                                                                                                                                                                                                  | One interface and one shader language over Vulkan, OpenGL, Metal and DirectX 12. Rejected: Skia, a heavy build for text and paths we do not draw; one renderer per platform.                                                                                                                                                                                                                                                                                                                                               |
| D-09 | Bilinear scaling by default, bicubic (Catmull-Rom) available; colours in sRGB formats; pixel order swapped in the shader                                                                                                                             | Correct colour blending and no conversion on the processor. The method is read once at start. Rejected: multisampling, which smooths the edges of shapes and would change nothing on one full-screen triangle.                                                                                                                                                                                                                                                                                                             |
| D-10 | Vertical sync (`Fifo`), and the low-power GPU                                                                                                                                                                                                        | No tearing, and the integrated GPU is the target (NFR-01). The settings `present_mode` and `gpu_preference` exist but are ignored.                                                                                                                                                                                                                                                                                                                                                                                         |
| D-11 | xcap captures the screen                                                                                                                                                                                                                             | It asks the X server directly. Rejected: scap, which on Linux captures only through PipeWire. A capture of our own on x11rb was put off, not refused; it is the likely successor (R4).                                                                                                                                                                                                                                                                                                                                     |
| D-12 | Until S1 is answered: hide the overlay for every captured frame                                                                                                                                                                                      | The one way found in E2 that keeps the overlay out of its own picture. It flickers (R3). Rejected: capturing the composited root window, because compositors draw the overlay into it too. E5 replaces this.                                                                                                                                                                                                                                                                                                               |
| D-13 | x11rb with XInput2 reads the X11 input                                                                                                                                                                                                               | It was a dependency already and gives full control. Rejected: rdev, with one maintainer, no release since 2023-06-26, and no way to listen passively on Wayland.                                                                                                                                                                                                                                                                                                                                                           |
| D-14 | Shortcuts are fixed, start with Ctrl+Alt, and are observed, not grabbed                                                                                                                                                                              | Ctrl+Alt rarely collides with an application, and Ctrl+Alt+8 resembles GNOME's magnifier key. Rejected: Ctrl+Alt+F1 to F12, which switch consoles, and Caps Lock, which would take a key away. **Does not work over other windows (§3.7).** The [E5 plan](plans/epic-05-implementation-plan.md) proposes to replace it: raw motion events for the pointer and passive key grabs for the shortcuts, so that Luminos never sees any other key (P-09). Own shortcuts come with E7.                                            |
| D-15 | `X11WindowManager` controls the overlay from outside, by its X11 window number                                                                                                                                                                       | `luminos-platform` stays free of Tauri and winit, and the window library could be replaced once already without changing the `WindowManager` trait.                                                                                                                                                                                                                                                                                                                                                                        |
| D-16 | Clicks pass through because the input region of the overlay and of all its child windows is empty                                                                                                                                                    | The window library was meant to do it for the outer window alone. In June clicks were swallowed; since then one pixel is left, because tao sets its own region again right after ours ([known issue](known-issues/tao/click-through-keeps-one-pixel.md); A11Y-02).                                                                                                                                                                                                                                                         |
| D-17 | One trait per platform service, with a mock for each; shared types in `luminos-types`; the back end is chosen by `target_os`                                                                                                                         | A library or a platform can change without the engine noticing (R12), and the engine is tested without a display. Rejected: Cargo features to choose the platform, which can be combined wrongly.                                                                                                                                                                                                                                                                                                                          |
| D-18 | State is one immutable value behind `ArcSwap`                                                                                                                                                                                                        | The frame path reads it without a lock. Rejected: `Mutex` or `RwLock` around the state, and separate atomics for the view position, which can be read half changed.                                                                                                                                                                                                                                                                                                                                                        |
| D-19 | A dirty flag, and a timer thread that asks the loop for a frame 60 times a second                                                                                                                                                                    | Tauri has no "draw now" call, and its loop sleeps until something arrives ([tao#635](https://github.com/tauri-apps/tao/issues/635)). The price: it never rests, and it is not tied to the display.                                                                                                                                                                                                                                                                                                                         |
| D-20 | **Replaced by D-42.** Tracking is pure logic in `luminos-core`, run once per frame by the render path                                                                                                                                                | Testable without a display, and the view moves at the pace of the frames, not of the mouse events.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| D-21 | Typed IPC with tauri-specta; the TypeScript bindings are generated, committed, and compared in CI                                                                                                                                                    | A command cannot change on one side only. Rejected: types written by hand. The price: tauri-specta 2 is still a release candidate, so three crates are pinned as one set.                                                                                                                                                                                                                                                                                                                                                  |
| D-22 | Zod checks what the control panel receives; settings keep their Rust names (snake_case)                                                                                                                                                              | The panel fails with a message instead of showing nonsense, and a setting has the same name in `config.toml`, in IPC and in the store.                                                                                                                                                                                                                                                                                                                                                                                     |
| D-23 | Zustand for the panel's state; no router, no immer                                                                                                                                                                                                   | One page and one settings object need neither.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| D-24 | The webview gets the core permissions only, and a strict content policy                                                                                                                                                                              | SEC-04. No file, network or shell plugin is installed, so none can be allowed by mistake. E5 narrows the core permissions to listening for events (ST-9).                                                                                                                                                                                                                                                                                                                                                                  |
| D-25 | Settings in one TOML file, replaced atomically, readable by the user only, and backed up when damaged                                                                                                                                                | People can read and edit it. A power cut leaves the old file or the new one, never half of one (NFR-06). `schema_version` stands outside the settings, so that a later format can be recognised first.                                                                                                                                                                                                                                                                                                                     |
| D-26 | `custom-protocol` is a default feature                                                                                                                                                                                                               | Without it Tauri loads `localhost:1420` and a plain `cargo run` shows a connection error. Only the hot-reload build turns it off.                                                                                                                                                                                                                                                                                                                                                                                          |
| D-27 | On a Wayland session Luminos forces X11 and runs through XWayland, until E8                                                                                                                                                                          | It starts instead of failing, but capture is limited there. Someone who sets `GDK_BACKEND` keeps their choice.                                                                                                                                                                                                                                                                                                                                                                                                             |
| D-28 | Closing the control panel quits, unless `minimize_to_tray` is on; the tray is optional                                                                                                                                                               | Without a tray a hidden panel cannot be reached again, and Luminos cannot always tell that there is none ([known issue](known-issues/tray-icon/missing-tray-not-reported.md)); ST-12 repairs what it can.                                                                                                                                                                                                                                                                                                                  |
| D-29 | SIGTERM and SIGINT set a flag that the timer thread checks                                                                                                                                                                                           | tao does not turn them into an exit. Rejected: blocking the signals and waiting for them, which stops GTK from opening windows.                                                                                                                                                                                                                                                                                                                                                                                            |
| D-30 | **Replaced by D-41.** Exact versions at least two weeks old, with lock files; `cargo deny` and `cargo audit` in CI                                                                                                                                   | SEC-07. A bad release is usually found within days. The price is that we upgrade by hand (R12).                                                                                                                                                                                                                                                                                                                                                                                                                            |
| D-31 | Scripts are TypeScript, run by Node without a build step or dependencies                                                                                                                                                                             | One language beside Rust for everything around the engine. Rejected: Python, a third toolchain.                                                                                                                                                                                                                                                                                                                                                                                                                            |
| D-32 | WebdriverIO with `tauri-driver` for the end-to-end tests                                                                                                                                                                                             | Drives the real webview and the real engine. It has no driver for the webview of macOS, so E12 needs another way.                                                                                                                                                                                                                                                                                                                                                                                                          |
| D-33 | The 26 tests that start the real application are ignored in CI                                                                                                                                                                                       | They start too slowly on the hosted runners, and a job that fails at random hides real failures. They run locally; see [verification](verification/README.md).                                                                                                                                                                                                                                                                                                                                                             |
| D-34 | **Planned, confirm in E10.** Kokoro through the official `sherpa-onnx` crate                                                                                                                                                                         | Apache-2.0 model and runtime, on the device (SEC-01), and one interface for Kokoro and Piper voices. Replaces sherpa-rs, which is abandoned. Rejected: `ort` alone, still a release candidate and leaving the text processing to us; cloud voices. Kokoro may be too slow to be the default voice (§3.8); S3 decides.                                                                                                                                                                                                      |
| D-35 | **Planned, confirm in E10.** espeak-ng as a separate process turns text into phonemes                                                                                                                                                                | A crash in it cannot stop magnification (SEC-06). Rejected: linking it. sherpa-onnx 2 no longer contains it and accepts phonemes from outside (§3.8).                                                                                                                                                                                                                                                                                                                                                                      |
| D-36 | **Planned, confirm in E10.** cpal plays the audio, rubato resamples it                                                                                                                                                                               | cpal covers ALSA, PipeWire, CoreAudio and WASAPI. It does not resample, and Kokoro speaks at 24 kHz. PipeWire needs 0.18 or newer. It lists no sndio, so OpenBSD needs a back end of its own (E15).                                                                                                                                                                                                                                                                                                                        |
| D-37 | **Planned, confirm in E10 (Piper) and E11 (the system's voice).** The system's voice when no model is installed, and Piper voices for slow computers and for languages Kokoro lacks                                                                  | Speech without a download (US-11.5), and a way out for computers too slow for Kokoro (R6).                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| D-38 | **Planned, confirm in E7.** AT-SPI2 through the `atspi` crate finds the focus and the text cursor                                                                                                                                                    | It is the accessibility interface of Linux, and the crate speaks D-Bus without a C library. Applications that report nothing fall back to the pointer (R8). Its newest version, 0.30.0, still brings three unmaintained D-Bus crates (RUSTSEC-2026-0370 to 0372), so E7 has to settle that with `cargo deny`.                                                                                                                                                                                                              |
| D-39 | **Planned, confirm in E8.** Desktop portals (`ashpd`) and PipeWire on Wayland, and layer-shell where the compositor has it                                                                                                                           | Portals are the way Wayland desktops give out the screen and global shortcuts. GNOME has no layer-shell, so S2 must find what replaces it. Neither keeps the overlay out of its own capture, so for full-screen and lens S2 also examines steering the desktop's own magnifier (R2).                                                                                                                                                                                                                                       |
| D-40 | **Planned, confirm in E9.** Tauri's bundler makes deb, rpm and AppImage; updates are signed and only looked for when the user agrees                                                                                                                 | One tool we already have. An update check is network access, so it is never silent (SEC-02). Flatpak and Snap are not formats it makes.                                                                                                                                                                                                                                                                                                                                                                                    |
| D-41 | Exact versions with lock files, at least two weeks old, or younger if they repair a confirmed advisory; `cargo deny` and `cargo audit` in CI                                                                                                         | SEC-07, the owner's decision of 2026-12-23. As D-30, but a known hole does not stay open only because its repair is new. The price is that we upgrade by hand (R12).                                                                                                                                                                                                                                                                                                                                                       |
| D-42 | The view moves in proportion to the pointer: one pure function in `luminos-gpu`, run once per frame, without a memory of earlier frames                                                                                                              | The owner's decision of 2026-12-23. The real pointer lies on what it points at, so clicks land where the user looks, and the pointer cannot leave the view (A11Y-07.1). GNOME's magnifier does so by default. Rejected: a still central area with panning and easing, where the pointer and the picture under it do not match unless we draw the pointer ourselves.                                                                                                                                                        |
| D-43 | The shader gets the visible rectangle of the frame, in fractions of a pixel, and never samples outside the frame                                                                                                                                     | The owner's decision of 2026-12-23. The texture may be larger than the frame, the view moves by less than a source pixel, and a capture of a whole monitor on Wayland can be used as it is. Rejected: a texture of exactly the frame's size, allocated again with every zoom step.                                                                                                                                                                                                                                         |
| D-44 | `pnpm audit` in CI fails on high and critical advisories in `ui/` and `e2e/`; exceptions stand in `pnpm-workspace.yaml` with their reason, and `minimumReleaseAge` there refuses versions younger than two weeks                                     | SEC-07, the owner's decision of 2026-12-23. Build tools are covered too, because a compromised one can reach the application. Rejected: checking only what ships, and a report that fails nothing.                                                                                                                                                                                                                                                                                                                         |
| D-45 | A thread of its own saves the settings 20 ms after a change. Whether magnification is on is a setting. A damaged file gives every value that can still be read                                                                                       | US-4.2 and NFR-06; the owner's decisions of 2026-12-23. A slow disk delays neither the picture nor the input, and one writer cannot overtake itself. GNOME keeps the switch of its magnifier in its settings, and KWin [restores the zoom level at login on purpose](https://bugs.kde.org/show_bug.cgi?id=514739). Rejected: saving only at exit, which a crash loses; saving in the control panel, which misses the shortcuts; all defaults for one bad value.                                                            |
| D-46 | One Luminos per user: a file lock decides who is first, and a Unix socket asks the first to show its control panel. Both come from Rust's standard library. On X11 the first asks the window manager to activate the panel, as a request of the user | US-4.3.4; the owner's decision of 2026-12-23. Two would overwrite each other's settings. The kernel gives the lock back when a process dies, so nothing is left to clean up after a crash. Rejected: `tauri-plugin-single-instance`. Its version 2.4.5 brings 27 more crates, among them a second D-Bus library and an async runtime, and 2.5 needs a newer Tauri.                                                                                                                                                         |
| D-47 | The control panel has colours of its own, a dark and a light set, as CSS custom properties, and lays itself out with flex boxes that share the width and wrap, all sizes in rem. No component or style library                                       | The owner’s decisions of 2026-12-24 and, for the layout, 2026-12-30 ([the design](design/control-panel-spec.md)). The contrast is known and tested instead of left to the desktop’s theme. High-contrast modes still use the system’s colours (A11Y-06.1). Larger text gets the layout for small windows (A11Y-01.4), because the page is zoomed with it (D-49). Rejected: system colours only, as in E4, which look different on every desktop; layouts for fixed window widths, which every new tab or group would move. |
| D-48 | IBM Plex Sans, 400 and 600, shipped with the control panel through `@fontsource/ibm-plex-sans`                                                                                                                                                       | The owner’s decision of 2026-12-24. It tells I, l and 1 apart, and the panel looks and measures the same on every system. The webview has no network access (SEC-04), so the files are part of the application. Its licence, OFL-1.1, allows that beside GPLv3. Rejected: the system’s font, which can be any.                                                                                                                                                                                                             |
| D-49 | The control panel opens at its size times the text size of the system, and its page is zoomed by the size of the system’s font. Both are read through `gtk` 0.18.2 as a direct dependency                                                            | WebKitGTK zooms the page by the dots per inch, which under XWayland include the scale of the screen, but [ignores the font](known-issues/webkitgtk/font-size-ignored.md). A window that does not grow with it has room for the layout of a small window only (A11Y-06.1). `gtk` is the version that Tauri brings in anyway. Rejected: asking the page for its zoom, because the window would then change its size after it is shown.                                                                                       |

## 11. Versions as pinned today

Generated from the manifests on 2026-12-23. "Newest" is the newest stable release on
crates.io that day, for orientation, not a recommendation.

### 11.1 Rust

| Crate               | Pinned      | Newest                  | For                                         | Used by                                            |
| ------------------- | ----------- | ----------------------- | ------------------------------------------- | -------------------------------------------------- |
| `serde`             | 1.0.228     | 1.0.230                 | Reading and writing settings and IPC values | types, core, gpu, app                              |
| `serde_json`        | 1.0.157     | 1.0.157                 | IPC values                                  | tests only                                         |
| `toml`              | 1.1.2       | 1.2.3                   | `config.toml`                               | core                                               |
| `arc-swap`          | 1.9.1       | 1.9.5                   | Shared state (D-18)                         | core, app                                          |
| `crossbeam-channel` | 0.5.15      | 0.5.17                  | Channels                                    | nothing yet                                        |
| `log`               | 0.4.29      | 0.4.35                  | Logging                                     | core, platform, gpu, app                           |
| `env_logger`        | 0.11.10     | 0.11.13                 | Log output                                  | app                                                |
| `thiserror`         | 2.0.18      | 2.0.24                  | Error types                                 | core, platform, gpu, app                           |
| `bytemuck`          | 1.25.0      | 1.25.2                  | Shader uniforms                             | gpu                                                |
| `wgpu`              | 29.0.3      | 31.0.1                  | GPU (D-08)                                  | gpu, app                                           |
| `winit`             | 0.30.13     | 0.30.13                 | Windowing                                   | an unused trait implementation (core); tests (gpu) |
| `xcap`              | 0.9.11      | 0.11.0                  | Screen capture (D-11)                       | platform; tests (gpu)                              |
| `image`             | 0.25.10     | 0.25.10                 | Image type of xcap                          | declared, not used directly                        |
| `cpal`              | 0.17.3      | 0.18.2                  | Audio output (D-36)                         | nothing yet (E10)                                  |
| `arboard`           | 3.6.1       | 3.7.0                   | Clipboard                                   | nothing yet (E11)                                  |
| `tauri`             | 2.11.2      | 2.13.1                  | Application, windows, tray (D-03)           | app                                                |
| `tauri-build`       | 2.6.2       | 2.8.1                   | Build script of Tauri                       | app                                                |
| `tauri-specta`      | 2.0.0-rc.25 | 2.0.0-rc.30 (candidate) | Typed IPC (D-21)                            | app                                                |
| `specta-typescript` | 0.0.12      | 0.0.16                  | Typed IPC                                   | app                                                |
| `specta`            | 2.0.0-rc.25 | 2.0.0-rc.29 (candidate) | Typed IPC                                   | types, core, gpu, app                              |
| `x11rb`             | 0.13.2      | 0.14.0                  | X11 (D-13, D-15)                            | platform, app; tests (gpu)                         |
| `tokio`             | 1.53.3      | 1.55.0                  | One channel type; feature `sync` only       | core, platform; tests (gpu)                        |
| `raw-window-handle` | 0.6.2       | 0.6.2                   | Window handle for wgpu                      | platform, app                                      |
| `pollster`          | 0.4.0       | 1.0.3                   | Waits for wgpu at start-up                  | app                                                |
| `libc`              | 0.2.191     | 0.2.192                 | Signal handler (D-29)                       | app                                                |
| `gtk`               | 0.18.2      | 0.19.0                  | Text size of the system (D-49)              | app                                                |
| `directories`       | 6.0.0       | 6.0.0                   | Location of the settings                    | core                                               |
| `tempfile`          | 3.27.0      | 3.27.0                  | Temporary files                             | tests                                              |

Pulled in by Tauri: tao 0.35.3, wry 0.55.1, webkit2gtk 2.0.2 (GTK 3) and
tray-icon 0.23.1. `Cargo.lock` holds 742 packages, the workspace included.

### 11.2 npm and tools

| Project | Group           | Pinned                                                                                                                                                                                                                                                     |
| ------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ui/`   | Shipped         | @fontsource/ibm-plex-sans 5.3.1, @tauri-apps/api 2.11.0, react 19.2.6, react-dom 19.2.6, zod 4.6.7, zustand 5.0.13                                                                                                                                         |
| `ui/`   | Build           | vite 6.4.6, @vitejs/plugin-react 5.2.0, typescript 6.0.3, @types/react 19.2.15, @types/react-dom 19.2.3, @tauri-apps/cli 2.11.2                                                                                                                            |
| `ui/`   | Lint and format | eslint 9.39.4, @eslint/js 9.39.4, typescript-eslint 8.59.4, eslint-plugin-react-hooks 7.1.1, eslint-plugin-jsx-a11y 6.10.2, globals 16.5.0, prettier 3.8.3                                                                                                 |
| `ui/`   | Tests           | vitest 4.1.12, @vitest/coverage-v8 4.1.12, jsdom 29.1.1, @testing-library/react 16.3.2, @testing-library/user-event 14.6.1, @testing-library/jest-dom 6.9.1, axe-core 4.11.4, jest-axe 10.0.0                                                              |
| `e2e/`  | Tests           | @wdio/cli 10.2.0, @wdio/globals 10.2.0, @wdio/local-runner 10.2.0, @wdio/mocha-framework 10.2.0, @wdio/spec-reporter 10.2.0, @wdio/types 10.2.0, @types/mocha 10.0.10, @types/node 24.12.4, mocha 12.0.3, tsx 4.22.3, typescript 6.0.3, webdriverio 10.2.0 |
| Tools   | Build and tests | Node 24 (24.14.0 or newer; 24.22.1 for `e2e/`), pnpm 10.33.4, tauri-driver 2.0.6                                                                                                                                                                           |

### 11.3 What holds versions together

- `tauri-specta` rc.25, `specta` rc.25 and `specta-typescript` 0.0.12 move as one set.
- `raw-window-handle` 0.6 connects wgpu and Tauri.
- Never add `tray-icon` directly; it must be the version Tauri uses.
- `eslint-plugin-jsx-a11y` 6.10.2 keeps ESLint at 9. `@vitejs/plugin-react` 6 needs
  Vite 8. `typescript-eslint` 8.59 keeps TypeScript below 6.1. `@vitest/coverage-v8`
  must equal `vitest`.

## 12. Not used, and why

| Left out                               | Why                                                                                                                                                              |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sherpa-rs                              | Abandoned; it was in the manifest until 2026-12-23, unused (D-34)                                                                                                |
| A second event loop (winit)            | D-06. The crate remains for an unused trait implementation and for tests                                                                                         |
| rdev                                   | No passive listening on Wayland, one maintainer, no release since 2023 (D-13)                                                                                    |
| scap                                   | No direct X11 path (D-11)                                                                                                                                        |
| Electron, native Rust interfaces, Skia | D-03, D-08                                                                                                                                                       |
| Multisampling, FXAA                    | The first smooths the edges of shapes, and the view is one triangle (D-09); the second would soften text                                                         |
| `ort` (ONNX Runtime directly)          | Still 2.0.0-rc.15; sherpa-onnx brings the text and audio steps too                                                                                               |
| misaki (text to phonemes)              | The original is Python; the Rust port is young and links espeak-ng into the process ([speech](design/speech.md#8-dependencies)); espeak-ng covers more languages |
| Cloud speech, cloud image descriptions | Text on the screen never leaves the device (SEC-01)                                                                                                              |
| Telemetry, crash reports               | SEC-02                                                                                                                                                           |
| Tauri plugins for shell, files, HTTP   | The control panel must not have them (SEC-04)                                                                                                                    |
| React Router, immer                    | One page, one settings object (D-23)                                                                                                                             |
| happy-dom, vitest-axe                  | axe needs jsdom; vitest-axe is abandoned, jest-axe works with Vitest                                                                                             |

## 13. Sources

All read on 2026-12-23.

- Speech: [sherpa-rs](https://github.com/thewh1teagle/sherpa-rs);
  [sherpa-onnx releases](https://github.com/k2-fsa/sherpa-onnx/releases),
  [the removal of espeak-ng](https://github.com/k2-fsa/sherpa-onnx/pull/4055) and
  [the crate](https://crates.io/crates/sherpa-onnx);
  [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) and
  [its ONNX files](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/main/onnx);
  [Piper, archived](https://github.com/rhasspy/piper) and
  [piper1-gpl](https://github.com/OHF-Voice/piper1-gpl);
  [espeak-ng releases](https://github.com/espeak-ng/espeak-ng/releases);
  [cpal](https://github.com/RustAudio/cpal)
- Versions: [crates.io](https://crates.io). Advisories: [RustSec](https://rustsec.org),
  [the withdrawn GTK 3 notice](https://rustsec.org/advisories/RUSTSEC-2024-0411.html);
  [OSV](https://osv.dev)
- Tauri: [capabilities](https://v2.tauri.app/security/capabilities/);
  [tauri#9220](https://github.com/tauri-apps/tauri/issues/9220);
  [tao#635](https://github.com/tauri-apps/tao/issues/635)
