# Verification

What was tested, measured or looked at, epic by epic, against the user stories and
global requirements of the [BRD](../BRD.md), and above all what was **not**. "Built" in
the BRD means that the code exists; whether it works is answered here. **No epic is
verified on the reference hardware**, and nobody has recorded seeing the magnified
picture on a real screen. Two defects are expected to keep Luminos from being usable on an X11
desktop: the magnified picture flickers, because the overlay is hidden for every captured frame
([E2](E2.md)), and shortcuts stop while another window has the focus ([E3](E3.md)).

| Field        | Value                                                                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Last updated | 2026-12-24                                                                                                                                                                           |
| Epics        | [E1](E1.md) foundation, [E2](E2.md) capture and magnification, [E3](E3.md) tracking and shortcuts, [E4](E4.md) control panel and tray                                                |
| Results      | **Met**; **In part**; **Not met**, known to fail; **Not verified**, nobody checked. A green test alone does not make a requirement met. "Never" means that there is no record of it  |
| Adding       | One file per epic, written while it is verified (BRD §11.2). Name the test, or say who looked, when and on what. Record missed targets too, and keep the list of what nobody checked |

## What each environment can show

| Environment             | Shows                                                                                        | Cannot show                                                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CI, Ubuntu on GitHub    | Logic, X11 calls under Xvfb with `picom`, shaders, the control panel through WebKitWebDriver | Anything about speed or a real screen: it renders in software. No desktop, tray, window manager or screen reader. Presenting the live overlay does not work there             |
| The developer's machine | The real application, on an NVIDIA GPU                                                       | X11 sessions, because the desktop is KDE Plasma on Wayland. The end-to-end suite (no WebKitWebDriver). Software rendering (no software Vulkan driver). The reference hardware |
| jsdom, for the UI tests | Names, roles, states, behaviour                                                              | Contrast, layout, zoom, real focus                                                                                                                                            |

GPU, input and application tests **skip themselves and pass** when they find no GPU
adapter, `xdotool`, Xvfb or window manager. A green job does not prove that they ran.

## State of CI on 2026-12-23

- **All eight jobs passed** on commit `5f50e81` ([run](https://github.com/luminos-accessibility/luminos/actions/runs/51480780001)). Two more jobs
  are placeholders and switched off.
- The last green run before that was on 2026-06-30. Two runs on 2026-12-23 failed first, one
  on new Clippy lints and one on a package that Ubuntu 26.04 renamed, and new advisories
  would have stopped CI too. None of that came from a change of ours: CI takes the
  newest Rust, the newest runner image and that day's advisories, so this can happen again
  at any time.
- The history was rewritten on 2026-12-23 without changing a file. GitHub lists older runs
  under the old hashes; `140081c` was `7de4023`.
- App Shell Tests pass since the 26 tests below are ignored.
- **A green job can hide a flaky test**, because the `ci` profile tries a failed one again.
  `render_pipeline_stale_frame_recovery` needed a second try on 2026-12-23: its surface was
  `Outdated`.
- CI does not run ten X11 tests in `luminos-core`.

## Open: 26 application tests that CI ignores

These tests in `crates/luminos-app/tests/` start the real application on an Xvfb of
their own and wait for lines in its log. 19 have been marked `#[ignore]` since
2026-06-29. Seven followed as a precaution, because they start the application in the same way:
the five of `settings_kept.rs`, one of `ipc_events.rs` and that of `panel_text_size.rs`. They have
never run on the runner.

| Question           | Answer                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| What happens       | On the runner the application is sometimes not ready within the 20 to 25 s that the tests wait. In the run of 2026-06-15, 7 of 75 failed three times and 4 passed on a retry. Those that passed took 14 to 25 s                                                                                                                                                                                  |
| Where it stops     | After the settings are read and before the first line of the set-up, perhaps while the webview is created                                                                                                                                                                                                                                                                                        |
| Ruled out          | GTK's accessibility bridge (`NO_AT_BRIDGE=1` did not help), starting a D-Bus session, WebKitGTK's sandbox, and the application itself: the same program starts in the end-to-end job                                                                                                                                                                                                             |
| Leading hypothesis | Not confirmed: the runner is short of processor and disk time, and a new Xvfb, compositor and software renderer for every test make it worse. Next: one display for all tests, and a trace of where the start-up waits                                                                                                                                                                           |
| On a desktop       | On 2026-12-23, with an NVIDIA GPU: all 19 passed in five runs in a row, each ready in about a second. In three earlier runs, while the machine was compiling, 3 of 57 attempts failed in another way: the application was ready, but missed an event. In one case the cause is ours: the control panel is not told of a shortcut pressed before the first pass of the loop (`emit_state_events`) |

```bash
pnpm --dir ui build    # needs Xvfb, picom, xdotool, and openbox, xfwm4 or kwin_x11
env -u WAYLAND_DISPLAY XDG_SESSION_TYPE=x11 cargo nextest run -p luminos-app \
  --features "tauri custom-protocol ci_platform_tests" --run-ignored all --test-threads 1
```

**Rule:** un-ignore them only after several CI runs in a row were green with all 26
switched on. One green run proves nothing about a test that fails now and then.
