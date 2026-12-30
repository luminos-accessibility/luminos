# Epic 5 implementation plan: lens and docked modes

| Field  | Value                                                                                                                                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status | Started. ST-1 is built, ST-11 and ST-13 are done; ST-14 is built (P-18), everything else waits for E8 (P-10). P-01 to P-09 are proposals until their stories begin                          |
| Owner  | Renato Oliveira                                                                                                                                                                             |
| Scope  | BRD §9.5 (US-5.1 to US-5.4), the repairs of US-2.1, US-3.1, US-3.2 and US-4.1 to US-4.3, plus every global requirement for what E5 delivers, and the measurements the BRD asks for (R4, R5) |
| Inputs | [BRD.md](../BRD.md), [TECH_STACK.md](../TECH_STACK.md), [rendering](../design/rendering.md), [platform back ends](../design/platform-backends.md)                                           |

## 1. Context

E1 to E4 built the full-screen magnifier on Linux X11 with its control panel. E5
repairs the defects that keep it from being usable, removes the flicker and adds the lens
and the docked strip. The owner decided on 2026-12-23 that Wayland (E8) is the next step,
so only the two repairs that Wayland needs as well come before it.

What exists:

- the types `MagnificationMode` (flat; used in state, settings and IPC) and
  `OverlayMode` (carries lens size and shape, dock edge and size; used by the
  `WindowManager` trait);
- settings fields for the dock edge and size and the lens size and shape, saved
  to `config.toml` but not used;
- the `set_magnification_mode` command, which nothing calls;
- `HotkeyAction::CycleMode`, without a shortcut and without an effect.

What is broken, found on 2026-12-23 by running the shipped crates. Three more are
repaired: a zoom level that hardly changed the picture (US-2.1, ST-1), dependencies with
known holes (SEC-07, ST-11), and settings that were lost at exit (US-4.2, ST-13):

- **Shortcuts and tracking stop when another window is in use** (US-3.1, US-3.2). The
  input monitor asks the root window for ordinary XInput2 events, which X gives to the
  focused window, or the one under the pointer, first. The tests pass because their X
  server has no focused window.
- **A shortcut repeats while it is held**, so holding Ctrl+Alt+8 turns magnification
  on and off about ten times a second (A11Y-07.3).

What is missing:

- **The modes.** `X11WindowManager::set_overlay_mode` accepts full-screen only.
- **A steady picture.** For every captured frame the overlay is unmapped and
  mapped again to keep it out of the capture, and each of those steps opens a new X11
  connection. On a virtual display the plain desktop showed in most samples of the screen
  ([E2](../verification/E2.md)).
- **Numbers.** Frame time, start-up time and memory were never measured on real
  hardware ([verification](../verification/README.md)).

## 2. Decisions

| ID   | Decision                                                                                                                                                                                                                                                                                                                                                                               |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P-01 | State, settings and IPC keep the flat `MagnificationMode` with its parameters beside it. The engine derives an `OverlayMode` from the settings in one pure function, and only the renderer and the `WindowManager` see it. The parameters of the modes that are not active are kept (US-5.3.1).                                                                                        |
| P-02 | Every story is a vertical slice: engine, command, control panel, shortcut and tests together, so that each ends with something a user can do.                                                                                                                                                                                                                                          |
| P-03 | After E8, the repair of the input (ST-2) comes first, then the capture without flicker (ST-3). A lens or a strip with the desktop in view shows the flicker far more than the full screen does, and US-5.4 blocks the release.                                                                                                                                                         |
| P-04 | In docked mode the source region is taken from the screen without the strip, so the overlay cannot appear in its own capture and needs no exclusion there.                                                                                                                                                                                                                             |
| P-05 | Docked mode resizes the overlay window to the strip. Lens mode keeps the overlay over the whole screen, transparent outside the lens, and draws the lens and a high-contrast border in the shader.                                                                                                                                                                                     |
| P-06 | The control panel offers a mode only once it works. ST-14 took Lens and Docked out; ST-5 and ST-7 bring them back.                                                                                                                                                                                                                                                                     |
| P-07 | Three new commands: `set_dock_edge(edge, size_percent)`, `set_lens_size(width, height)` and `set_lens_shape(shape)`. Values outside the valid range are limited to it by the engine (SEC-04).                                                                                                                                                                                          |
| P-08 | The strip reserves its space with `_NET_WM_STRUT_PARTIAL` and `_NET_WM_STRUT`. Where the window manager does not list them in `_NET_SUPPORTED`, the strip stays on top without reserving space and the control panel says so (US-5.1.3).                                                                                                                                               |
| P-09 | The pointer is followed through raw XInput2 motion events, and shortcuts are passive key grabs. A grab reaches Luminos whatever has the focus, fails visibly when another program holds the combination, and means that Luminos never sees any other keystroke (A11Y-03.2, SEC-01). Key repeat is ignored for every action but zooming.                                                |
| P-10 | Decided by the owner on 2026-12-23. ST-1 (zoom) and ST-13 (settings) are done now, because the shaders and the settings serve every platform. Then comes E8 with its own plan, and then the rest of this plan, revised for two back ends: P-05, P-08 and P-09 are written for X11 only. The notice of US-4.3.3 is not built: nothing is released before E8, which ends the limitation. |
| P-11 | Decided by the owner on 2026-12-23. The renderer tells the shader which rectangle of the captured frame to show, down to fractions of a pixel. It repairs the zoom, moves the view smoothly at high zoom, and serves Wayland, where the capture is the whole monitor. Rejected: a texture of exactly the frame's size, which repairs only the zoom.                                    |
| P-12 | Decided by the owner on 2026-12-23. The view slides in proportion to the pointer, as GNOME's magnifier does by default and KWin's can, so that the real pointer always lies on what it points at. The still central area, the panning at the edges and the easing are gone. The pointer stays small until E6 can enlarge it.                                                           |
| P-13 | Decided by the owner on 2026-12-23. X11 displays scaled to 150% or 200% are repaired with our own capture in ST-3, not in ST-1, because `xcap` itself refuses the regions. Until then they do not work, and the documents say so.                                                                                                                                                      |
| P-14 | Decided by the owner on 2026-12-23. CI fails on a high or critical advisory in `ui/` or `e2e/`, build and test tools included (D-44).                                                                                                                                                                                                                                                  |
| P-15 | Decided by the owner on 2026-12-23. Whether magnification is on is remembered like any other setting, on and off alike. Rejected: always starting switched off, as before.                                                                                                                                                                                                             |
| P-16 | Decided by the owner on 2026-12-23. Of a damaged settings file, only the values that cannot be read return to their defaults. NFR-06 is reworded: it asked for all defaults.                                                                                                                                                                                                           |
| P-17 | Decided by the owner on 2026-12-23. A second start shows the control panel of the first and ends (US-4.3.4). It is built with the standard library, not with Tauri's plugin (D-46).                                                                                                                                                                                                    |
| P-18 | Decided by the owner on 2026-12-24. The control panel gets a ribbon: tabs and groups of buttons on top, a page with the settings below. How it looks and behaves is in [control-panel-spec.md](../design/control-panel-spec.md). It is built now, before E8 (ST-14). Rejected: the sidebar of E4 in a better look, and a toolbar like that of KMag with a picture below it.            |
| P-19 | Decided by the owner on 2026-12-24. Zooming goes through one list of steps, 1.5, 2, 3, 4.5, 7, 10, 15 and 20x, for the shortcuts and the control panel alike, and US-3.2.1 is reworded. Multiplying by 1.5 left the round values as soon as a limit was reached: 1.5, 2.25, 3.38.                                                                                                      |
| P-20 | Decided by the owner on 2026-12-24. The tab “General” comes with ST-14 instead of E9, as the choice to stay in the tray and the way back to the defaults need a place.                                                                                                                                                                                                                 |
| P-21 | Decided by the owner on 2026-12-24. A lens is 200 to 1600 px wide and 100 to 900 px high. The engine limits it (SEC-04).                                                                                                                                                                                                                                                               |
| P-22 | Decided by the owner on 2026-12-30. The ribbon and the layout of ST-14 are redone: large commands without a border, groups over the whole width, everything in flex boxes that balance themselves, sizes in rem. The closing choice moves from the page into the ribbon, and the window opens at 960 × 560. Rejected: parts with fixed sizes, which left the ribbon half empty.        |

## 3. Design

### 3.1 Capture without flicker (S1)

The spike compares, on Xfce, a tiling window manager and an older KDE Plasma:

1. **capturing around the overlay**, by taking the content below it from the
   window manager's composited windows (XComposite) instead of the root window;
2. **an overlay the capture does not see**, by drawing in the composite overlay
   window or by other means the X server offers;
3. **the present approach made cheaper**, as the fallback: one lasting
   connection, and hiding the overlay only when the capture region overlaps it.

It ends with a report in `docs/spikes/S1.md` that names the way chosen, the
capture time of each on real hardware, and what fails where. Whatever is chosen
uses one lasting X11 connection, bound to the display that is being captured.

### 3.2 From settings to picture

One pure function turns the settings and the display into an `OverlayMode`; a
second turns that and the tracked point into a source region, a destination
rectangle and a shape. The renderer and the window manager only follow them. Both
functions are tested without a display, with property tests for the invariants:
the source region stays on the screen, never overlaps the strip, and contains the
tracked point or, while that is on the strip, the point nearest to it.

### 3.3 Lens

The lens centre is the pointer. At the edges the lens may leave the screen in part, but
its source region does not. The shader then offsets the picture so that what is under
the pointer stays in the visible part of the lens (US-5.2.3); a test puts the pointer in
each corner. The ellipse is a mask in the fragment shader with a soft
edge of one pixel; the rectangle uses the same path without the mask.

### 3.4 Control panel

The look and the behaviour are in [control-panel-spec.md](../design/control-panel-spec.md)
(P-18). Each mode's settings are a group that is present only while the mode is active. A
change of mode by shortcut arrives as the existing `mode_changed` event, moves no
focus, and is announced politely (A11Y-01.3).

## 4. Stories

**ST-1 A zoom level that means something** (US-2.1, US-4.1.1)

P-11 and P-12. Tests draw through the real renderer at 1.5x to 20x, with the texture
larger than the frame, and measure the size of the result; others check that the picture
shows, under the pointer, the pixel it points at, and that every corner can be reached
(US-3.1).

Nobody has looked at it on a real X11 desktop. That waits for ST-3, by the owner's decision
of 2026-12-23, as the flicker would be in the way.

**ST-2 Input that arrives** (US-3.1, US-3.2, US-4.1.2, A11Y-03.2, A11Y-07.3)

P-09. Digits are bound to the physical key and = and - to whichever key carries the
character, so that French and German layouts work; the X server keeps Ctrl+Alt with the
keypad's plus and minus for itself, so the keypad gets other keys, recorded in
[keymap.md](../design/keymap.md).

Tests under Xvfb with a focused window that takes motion and key events, with a held
shortcut, and with other layouts. By hand on two desktops that still have an X11
session, such as Xfce and a tiling window manager, with Orca running.

**ST-3 A steady overlay** (US-5.4, A11Y-07.3, NFR-01; R3)

Spike S1, then the implementation it recommends, and one lasting connection in
the capture. Test: a run under Xvfb records no unmap of the overlay while frames
are captured, and a captured frame never contains the overlay's marker colour.
On real hardware: a person looks for flicker in full-screen mode, and confirms the zoom and
the place of the pointer from ST-1.

Scaled displays belong here (P-13): `xcap` reports a scaled screen too small and refuses
the rest of it, and the overlay gets the wrong size (R10). Tests at 100%, 150% and 200%.
So does a change of the display while Luminos runs: the capture and the view follow it,
where today the screen is measured once at the start (US-3.1.1).

**ST-4 Modes in the engine** (US-5.3, A11Y-04.2)

The functions of §3.2 and their use in the render loop. No visible change in full-screen mode.
The unfinished modes left the selector with ST-14.

**ST-5 A docked strip** (US-5.1, US-5.3)

Docked at the bottom edge at a fixed size, chosen in the control panel. A shortcut
switches between full-screen and docked; its default is chosen against the
conflicts in [keymap.md](../design/keymap.md) and recorded there. Tests: the geometry
without a display, the window under Xvfb, the selector in the panel.

**ST-6 Every edge, any size, reserved space** (US-5.1, NFR-07, NFR-09)

Four edges, 10% to 90%, space reserved and given back (P-08), also after a crash.
Tests under Xvfb read the window properties; by hand on Xfce, a tiling window manager
and an older KDE Plasma.

**ST-7 A rectangular lens** (US-5.2, US-5.3, NFR-01)

The lens, its size in the control panel, and the full cycle of three modes. Tests: the
regions without a display, the picture with software rendering, the cycle by shortcut
under Xvfb.

**ST-8 An elliptical lens** (US-5.2)

The mask of §3.3 and the shape in the control panel, with a shader test of the edge. It
can ship later than the other stories without holding them back.

**ST-9 Paying E4's debts** (US-4.1, US-4.3, NFR-09, SEC-04, A11Y-01.3, A11Y-04.2)

- What the control panel lacked came with ST-14: plain error messages, the choice to stay in the
  tray, and the switch for on and off with its event.
- The input thread waits for X11 events without a way to interrupt it, so it is
  abandoned at exit. Poll with a stop flag, and join it.
- Failures to set window properties are reported as
  `WindowError::PropertyFailed`, and surface errors as a type instead of text.
- Changes get a number, which replies and events carry. Today a reply can overwrite the zoom
  that a shortcut set a few milliseconds earlier (US-4.1.2).
- `raw_window_handle()` and `raw_display_handle()` leave the `WindowManager`
  trait, as its X11 back end always returns nothing for them.
- One constant for the control panel's window label, and no menu branch that
  cannot be reached.
- The overlay catches no click anywhere, not even in its top-left pixel or while it
  starts (A11Y-02.1; [known issue](../known-issues/tao/click-through-keeps-one-pixel.md)).
- The control panel's capability shrinks from `core:default` to listening for events, so
  that the page can call nothing but our commands (SEC-04).

**ST-10 Measured on real hardware** (NFR-01, NFR-02, NFR-03; R4, R5)

A repeatable way to measure frame times, start-up time and memory, run on an
integrated GPU at 1.5x, 5x, 10x and 20x in all three modes, at 1080p and 4K. The
results, met or not, go to `docs/verification/E5.md`, with the pass with Orca and
the keyboard-only pass.

**ST-11 Dependencies without known holes** (SEC-07, US-1.1.2)

Done on 2026-12-23: the unused `sherpa-rs`, `atspi` and `ashpd` are gone from our
manifests, the rest has repaired versions, and `cargo deny`, `cargo audit`, Clippy and all of CI pass.

The npm packages followed, with WebdriverIO 9 to 10 among them, and CI got the job `test-ui`,
which runs the checks of `ui/` and fails on high and critical advisories (P-14).

**ST-12 Failing safely** (A11Y-02.3, A11Y-04.2, US-4.3.1, NFR-08)

- Without a compositor the overlay is opaque: it must not cover the screen with black.
  After a failed capture the view is taken away instead of freezing.
- No GPU, no compositor, a failed capture and a slow view are reported in the control
  panel, with what the user can do.
- Without a tray, closing the control panel quits even if it should stay in the tray.
- When frames stay slow, the frame rate or the internal resolution is halved until they
  recover, and a setting turns that off
  ([rendering](../design/rendering.md#10-lowering-quality-nfr-08)).
- A second start that gets no answer from the first says so on the screen, not only in the log.

Tests: the application under Xvfb without a compositor, with a capture that fails on
purpose, and with a session bus but no tray.

**ST-13 Settings that are kept** (US-4.2, US-4.3.4, NFR-06, SEC-05)

Done on 2026-12-23, with P-15 to P-17:

- The engine saves shortly after a change, whoever made it, and at exit.
- A file without a newer field keeps the user's other settings, and values read from it are
  limited to their range.
- A file that is not valid UTF-8 is treated like any other damaged file.
- The control panel says when a damaged file was repaired, and when the settings cannot be
  read or saved.
- Luminos runs once per user.

How it works is in [control-panel.md](../design/control-panel.md#4-settings-and-the-file), what
was tested in [E4](../verification/E4.md). The choice to stay in the tray got its control with ST-14.

Tests: a change from the control panel and one from a shortcut survive a kill, and one that could
not be saved is saved at exit; reading old, damaged, out-of-range and non-UTF-8 files; a second
start under a window manager; an end-to-end test that changes the zoom level, restarts the
application and finds it again. The 100 ms of NFR-06 are measured, not asserted: on a busy disk
one flushed write can take longer than that, whatever Luminos does.

**ST-14 The ribbon** (US-3.2.1, US-4.1, US-4.3.2, A11Y-01, A11Y-04.2, A11Y-06.1)

P-18 to P-21. The panel of E4 is rebuilt to [the design](../design/control-panel-spec.md):

- the tab row with the switch for on and off, the ribbon, the page, and the layouts for small
  windows and large text;
- the tab “Magnification” with the zoom and its steps. Lens and Docked leave the panel until
  they work (P-06), and with them the group “Magnified view”;
- the tab “General” with the choice to stay in the tray, the way back to the defaults, and
  the version;
- our own colours, dark and light, and the font;
- messages in plain words, with a title;
- the keys inside the window, and what a screen reader hears.

The engine gets the list of zoom steps, the limits of the lens, an event when magnification goes
on or off, and a command for the choice to stay in the tray. This takes over what ST-4, ST-9 and
ST-12 planned for the panel, except for the messages about GPU, compositor,
capture and a slow view.

Tests: components with axe and the keyboard; the steps and the limits; the event; the end-to-end
suite; the built panel looked at in each layout, dark and light. A pass with Orca stays with ST-10.

## 5. Order and status

**Now:** E8, in a plan of its own. ST-1, ST-11 and ST-13 are done, ST-14 is built. US-8.1.1 asks for everything that E2 to E4 deliver, so
that plan takes over what they still lack on Wayland:

- from ST-9, the confined webview;
- from ST-10, the measuring;
- from ST-12, what is not about X11.

If S2 finds that only a docked strip works on some desktops, ST-4 and ST-5 move into E8 too
(BRD §9.8).

**After E8:** the rest of ST-2, and ST-3, which concern X11 only. ST-4 is independent of them, and ST-5
to ST-8 build on it, in order. ST-9 fits anywhere. ST-10 comes last, but its measuring tool
helps S1, so it is started first if S1 needs it.

| Story | Depends on       | Status                                                                                              |
| ----- | ---------------- | --------------------------------------------------------------------------------------------------- |
| ST-1  | —                | Built on 2026-12-23; seen on a real desktop with ST-3                                               |
| ST-2  | —                | After E8                                                                                            |
| ST-3  | —                | After E8                                                                                            |
| ST-4  | —                | After E8                                                                                            |
| ST-5  | ST-4             | After E8                                                                                            |
| ST-6  | ST-5             | After E8                                                                                            |
| ST-7  | ST-4             | After E8                                                                                            |
| ST-8  | ST-7             | After E8                                                                                            |
| ST-9  | —                | After E8                                                                                            |
| ST-10 | ST-3, ST-6, ST-7 | After E8                                                                                            |
| ST-11 | —                | Done on 2026-12-23                                                                                  |
| ST-12 | ST-1             | After E8                                                                                            |
| ST-13 | —                | Done on 2026-12-23                                                                                  |
| ST-14 | —                | Built on 2026-12-24, its layout again on 2026-12-30 (P-22); Orca, and a person using it, with ST-10 |

## 6. Verification

| Requirement                      | How                                                                                                  |
| -------------------------------- | ---------------------------------------------------------------------------------------------------- |
| US-1.1                           | A CI run with every check, green                                                                     |
| US-2.1, US-4.1.1                 | ST-1's test of the size of the picture; by hand on a real desktop                                    |
| US-3.1, US-3.2, US-4.1.2         | ST-2's tests with a focused window, other layouts and a held key; by hand on two desktops            |
| US-4.1.3, US-4.3.1 to US-4.3.3   | Component tests; the tray menu used by hand                                                          |
| US-4.2, US-4.3.4, NFR-06, SEC-05 | The tests of ST-13                                                                                   |
| US-5.1                           | Unit tests of the geometry; Xvfb tests of position, size and struts; by hand on three desktops       |
| US-5.2                           | Unit and property tests of the regions; shader tests with software rendering; by hand                |
| US-5.3                           | Unit tests of the cycle; an Xvfb test that sends the shortcut; component tests in the panel          |
| US-5.4, A11Y-07.3                | ST-3's test, the held-key test, and a look at a real screen                                          |
| A11Y-01, A11Y-04.2               | axe checks and keyboard tests for each new control and message; a pass with Orca                     |
| A11Y-02                          | The input-passthrough tests, extended to the strip and the lens; ST-12's tests                       |
| A11Y-03                          | Orca running through ST-2's manual pass; no key but our own is grabbed (test)                        |
| A11Y-05.1                        | The table in keymap.md against `hotkeys.rs`                                                          |
| A11Y-06                          | The view has no easing (P-12); the panel by hand in dark mode, high contrast and with reduced motion |
| A11Y-07.1, A11Y-07.2             | ST-1's tests of the view, with the pointer on every row and column of the screen                     |
| SEC-01                           | A test that no log at any level holds pixels or keys                                                 |
| SEC-04                           | The capability test; tests that commands limit their values                                          |
| SEC-07                           | `cargo deny`, `cargo audit` and the npm audit in CI                                                  |
| NFR-01 to NFR-03                 | ST-10                                                                                                |
| NFR-07                           | A test from a command and from a shortcut to the next frame                                          |
| NFR-08                           | A test with artificially slow frames: the notice, the lower quality, the way back, and the setting   |
| NFR-09                           | The application ended and killed under Xvfb: no process, no strut, no window left                    |

Out of scope: several monitors (E16), other tracking targets (E7) and a split view
(E16).
