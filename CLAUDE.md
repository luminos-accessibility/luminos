# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

E1 to E4 are built: a full-screen magnifier for Linux X11 with pointer tracking,
global shortcuts, a control panel, a settings file and a tray icon. ST-1, ST-11, ST-13 and
ST-14 of `docs/plans/epic-05-implementation-plan.md` repaired the zoom level, the
dependencies and the settings, and gave the control panel its ribbon. Next comes E8, Wayland, whose plan does not exist yet. The
rest of E5, the lens and docked modes, follows E8. Nothing has been released: there are no
tags and no packages, and 1.0.0 follows E9 (`VERSIONING.md`).

Things that are easy to get wrong:

- "Built" is not "works". Two defects are expected to keep the magnifier from being usable
  on a real desktop although all tests pass: the picture flickers, because the overlay is hidden for
  every captured frame (ST-3), and input stops while another window has the focus (ST-2).
  Both concern X11 and wait until after E8.
- Scaled X11 displays (150%, 200%) do not work until ST-3.
- CI can break without a change of ours: it takes the newest Rust, the newest Ubuntu image
  and the advisories of the day. Look at the last run on `main` before you blame a change.
- The engine draws full-screen only, whatever the setting `mode` says. The control panel does
  not offer Lens and Docked until they work.
- Frame time, start-up time and memory were never measured on real hardware. Do not
  write that a target is met; `docs/verification/` says what was checked.

## What the product is

A desktop application for people with low vision. It magnifies the screen in a
transparent, click-through overlay that follows what the user does, and will read
the screen aloud from E11. It is free (GPLv3), runs entirely on the device, and
works beside the user's screen reader.

## How work flows

`docs/BRD.md` is the source of truth for requirements. Cite its IDs in plans, code
reviews and commits:

- Global requirements every epic must meet: `A11Y-*`, `SEC-*`, `NFR-*`.
- Epics `E1` to `E20`, delivered in the order of the table in BRD §9: E8 (Wayland) comes
  before E5 to E7. An epic's acceptance criteria are its
  user stories, `US-<epic>.<n>`. Risks are `R<n>`, open questions `OQ-<n>`.

`docs/TECH_STACK.md` records the architecture, the languages, libraries and tools,
and the decision log (`D-01`…). Keep the stack minimal: the BRD is the scope, so add
nothing it doesn't need. Record a new or changed dependency, tool or architectural
choice there first.

Each epic has one plan, `docs/plans/epic-NN-implementation-plan.md`, written when
the epic starts. Its stories are `ST-<n>` and its planning decisions `P-<nn>`,
numbered on from the previous plan so every identifier stays unique. Keep its status
table current. There is no other planning paperwork.

The rest of `docs/`:

- `design/`: how the parts work, and the researched approach for the planned ones.
  `design/keymap.md` must match `crates/luminos-core/src/hotkeys.rs`.
  `design/control-panel-spec.md` is the north star for the look and behaviour of the control
  panel, approved by the owner. Follow it when you change the panel. Where it is wrong, change
  it first.
- `spikes/`: short reports that answer a question (`S<n>`) before a plan relies on it.
- `research/`: dated reports on users, market, funding and technology.
- `verification/`: per epic, what was tested or measured, how, and what was not.
- `known-issues/`: one file per defect in someone else's software that we work around,
  in the folder of the project where the fix belongs. Add one with every new
  workaround, and look through a dependency's folder when upgrading it.

Platforms arrive in this order (BRD §7.1): Linux X11, Linux Wayland (E8, next), macOS
(E12), OpenBSD (E15), Windows (E17, E18). Don't build ahead for later platforms, and
don't make choices that block them.

An epic is done when BRD §11.2 says so: every story and global requirement shown by a
test or a recorded check, real measurements, a pass with a screen reader, and a review
without open critical or high findings.

## Commands

Setup: Rust stable, Node 24, pnpm 10.33.4 (through `corepack`), cargo-nextest,
cargo-deny, cargo-audit, and the system libraries listed in the README.
`luminos-app` embeds `ui/dist`, so build the UI once before building the app.

- Build the UI: `pnpm --dir ui install --frozen-lockfile && pnpm --dir ui build`
- Run the app: `cargo run -p luminos-app`
- Run it with hot reload:
  `ui/node_modules/.bin/tauri dev --features tauri -- --no-default-features`. This is the only build
  without `custom-protocol`; without that feature the control panel loads
  `localhost:1420` instead of the embedded UI.
- Format: `cargo fmt --all -- --check`
- Clippy, as strict as CI:

  ```bash
  RUSTFLAGS="--deny warnings" cargo clippy --workspace --all-targets --all-features \
    -- -D warnings -W clippy::unwrap_used -W clippy::expect_used \
    -W clippy::pedantic -A clippy::module_name_repetitions
  ```

- Unit tests: `cargo nextest run --workspace --exclude luminos-app`; one test:
  `cargo nextest run <name>`. CI adds `--profile ci` (retries, longer timeouts).
- App tests: `cargo nextest run -p luminos-app --features "tauri custom-protocol ci_platform_tests" --test-threads 1`
- UI: `pnpm --dir ui lint`, `typecheck`, `format:check` and `test`; one test:
  `pnpm --dir ui exec vitest run <file> -t <name>`. Upgrade packages with
  `pnpm update`; `pnpm-workspace.yaml` refuses versions younger than two weeks.
- Documents: `node tools/check-docs.ts` checks that every identifier and relative link
  in the documents, and every requirement ID in the code, exists. Its own tests:
  `node --test tools/*.test.ts`.
- Licences and advisories: `cargo deny check licenses advisories`, `cargo audit`, and
  `pnpm audit --audit-level high` in `ui/` and `e2e/`
- Coverage: `cargo llvm-cov --workspace --exclude luminos-app --lcov --output-path lcov.info`

After changing a `#[tauri::command]`, an event or a type either uses, regenerate the
TypeScript bindings and commit them; CI fails while they are stale:

```bash
cargo run -p luminos-app --features tauri -- --export-bindings
```

Tests that need a display run under Xvfb with a compositor and software rendering:

```bash
xvfb-run -s "-screen 0 1920x1080x24" bash -c \
  "picom --backend xrender --daemon && cargo nextest run --profile ci \
   -p luminos-platform --features ci_platform_tests"

MESA_GL_VERSION_OVERRIDE=4.5 LIBGL_ALWAYS_SOFTWARE=1 \
  xvfb-run -s "-screen 0 1920x1080x24" bash -c \
  "picom --backend xrender --daemon && cargo nextest run --profile ci \
   -p luminos-gpu --features ci_platform_tests"
```

The end-to-end suite in `e2e/` drives the built app through `tauri-driver` and
WebKitWebDriver. It runs in CI's `test-e2e` job, whose steps are the reference for
running it by hand; anywhere else, `pnpm --dir e2e typecheck` is the least to run.

CI (`.github/workflows/ci.yml`) runs on every push: `lint`, then `test-rust-unit`,
`security`, `coverage`, `test-platform`, `test-gpu`, `test-app`, `test-e2e` and `test-ui`. When
you change it, change this section too.

## Architecture

`docs/TECH_STACK.md` and `docs/design/` have the details. What spans the system:

- **One process, one event loop.** `tauri::App::run` owns the loop and both windows:
  the control panel (a webview with the React app in `ui/`) and the overlay (a
  transparent window that wgpu draws on). Never start a second event loop.
- **Crates** (`crates/`), lowest first:
  - `luminos-types`: shared data types; depends on nothing in the workspace.
  - `luminos-platform`: one trait per platform service (`ScreenCapture`,
    `WindowManager`, `InputMonitor`, `FocusTracker`, `TtsEngine`, `AudioOutput`) with
    a back end per platform and mocks. Only the X11 back end exists. It must not
    depend on Tauri.
  - `luminos-core`: state, settings, shortcuts and the input pipeline.
  - `luminos-gpu`: capture texture, shaders, the maths of the view (tracking and zoom)
    and frame timings.
  - `luminos-tts`: empty until E10.
  - `luminos-app`: the application that joins them, with IPC, overlay and tray.
- **State** is an immutable `AppState` behind `ArcSwap`, changed only through
  `StateManager`. The render path loads it once per frame and takes no lock.
- **A change** from the control panel (a typed command) and one from a shortcut take
  the same way: `StateManager`, then a wake-up of the loop, then an event to the panel.
- **The overlay window** belongs to Tauri's windowing library; `X11WindowManager` sets
  its X11 properties from outside through x11rb.

## Non-negotiable constraints

- **Accessibility is the product and a release gate** (`A11Y-*`). Every control works
  with the keyboard and a screen reader, the overlay takes no focus, clicks or keys,
  and nothing flashes. A change of the control panel comes with its axe and keyboard
  tests.
- **Screen content never leaves the device and is never logged or saved**, at any log
  level (SEC-01). That includes text we recognise or speak.
- **No telemetry, no silent network access** (SEC-02), and no elevated rights (SEC-03).
- **The webview stays confined** (SEC-04): no file, network or shell permission in
  `crates/luminos-app/capabilities/`. Rust checks and limits every value it receives.
- **The frame path is hot** (NFR-01): no lock, no blocking call and no per-frame log
  above `debug`.
- **Dependencies are pinned to exact versions** at least two weeks old, with their lock
  files, and must be compatible with GPLv3 (SEC-07). No version ranges, no automatic
  updates. Only a version that repairs a
  confirmed advisory may be younger, and the commit names the advisory. An ignored
  advisory needs its reason in `deny.toml`.

## Things that surprise

- On a Wayland session the app forces X11 and runs through XWayland
  (`platform_env::force_x11_backend`), where magnification is limited; use an X11
  session to try it. Wayland variables also mislead the capture library in tests:
  unset them or use a private Xvfb.
- Closing the control panel quits the app unless `minimize_to_tray` is on.
- Luminos runs once per user: a second start only shows the control panel of the first. Give
  a test run its own `XDG_RUNTIME_DIR` and `XDG_CONFIG_HOME`, or it finds yours.
- The zoom steps and limits come to the panel from Rust, through the bindings.
- A new setting needs a default, a range in `AppSettings::limited_to_ranges` and a field in
  the Zod schema. Only `StateManager` changes settings; that is what has them saved.
- 25 tests that start the real app are `#[ignore]`d because they start too slowly on
  CI's runners. Run them with `--run-ignored all`. Don't un-ignore them before the
  conditions in `docs/verification/README.md` are met.
- jsdom draws nothing. After changing the styles of the control panel, look at the real one:
  WebKitGTK, for example, loses the focus ring of radio buttons (`docs/known-issues/webkitgtk/`).
- Tests that need an invalid display use `:54321`; `xvfb-run` itself takes `:99`.
- Tests that send input need `xdotool` and skip themselves without it.

## Writing code

- Scripts and tools are TypeScript, run by Node directly (`node tools/<name>.ts`), without
  dependencies where possible. No Python, Ruby or Kotlin.
- **Rust.** No `unwrap()` or `expect()` outside tests; propagate with `?` and typed
  errors (`thiserror`). Return early instead of nesting. Keep synchronous code
  synchronous. Put dynamic values in log messages in single quotes. Name tests by
  subject first (`screen_capture_init_missing_permission`) so that a prefix selects a
  group, and test-data builders `generate_test_*`.
- **TypeScript.** No `any`. Validate what crosses a boundary with a Zod schema and
  derive the type from it. Arrow functions, `readonly` where nothing changes,
  `import type` for types. Never edit `ui/src/ipc/bindings.ts` by hand.
- Tests are written with the code they check. Look up a library's current documentation
  before using it; several of ours change their API with every release.
- Comments say why, in plain words. They may cite a BRD ID; they never cite a plan.
- Documents: plain, short sentences. A claim about the world needs a source and a date.

## Commits

- [Conventional Commits](https://www.conventionalcommits.org/) format:
  `type(scope): subject`, imperative, lower case, without a full stop, at most 72
  characters. One logical change per commit.
- After the subject, a body of one to three short paragraphs that says what changed and
  why, wrapped at 72 columns.
- Name the BRD IDs the change implements or affects (`US-5.1`, `A11Y-02`).
- No `Co-Authored-By` or other attribution lines. The one exception is `Signed-off-by`
  with the contributor's own name (README).
