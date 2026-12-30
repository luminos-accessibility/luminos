# Known issues in other projects

Defects and gaps in the software we build on that this code works around. One file each,
in the folder of the project **where the fix belongs**. Each says what goes wrong, who
is hurt, how to see it, what we do about it and when that can go.

Our own defects are not here. They are in the
[current plan](../plans/epic-05-implementation-plan.md) and in
[verification](../verification/README.md).

Upstream states were checked on 2026-12-23, 24, 28 and 30. We have reported none of these ourselves.

## States

| State                | Meaning                                                                       |
| -------------------- | ----------------------------------------------------------------------------- |
| Not reported         | We searched and found no report. One may exist that is private or named oddly |
| Open                 | Reported and not fixed. "In part": the report covers only some of it          |
| Fixed, newer version | Fixed, but not in the version we use, or not yet released                     |
| Declined             | Closed without a fix, or intended                                             |

## Index

### tao, Tauri's window library

| Issue                                                                                            | Area          | Platform | State         |
| ------------------------------------------------------------------------------------------------ | ------------- | -------- | ------------- |
| [A click-through window still catches clicks in one pixel](tao/click-through-keeps-one-pixel.md) | Accessibility | Linux    | Not reported  |
| [Tauri has no steady signal to draw a frame](tao/no-steady-redraw.md)                            | Drawing       | Linux    | Open, in part |

### Tauri

| Issue                                                                                                                     | Area         | Platform | State                |
| ------------------------------------------------------------------------------------------------------------------------- | ------------ | -------- | -------------------- |
| [An application built with plain Cargo looks for a development server](tauri/plain-cargo-build-is-a-development-build.md) | Build        | All      | Declined             |
| [tauri-driver cannot give the application environment variables](tauri/tauri-driver-passes-no-environment.md)             | Tests        | Linux    | Not reported         |
| [Tauri brings in crates that nobody maintains](tauri/unmaintained-crates.md)                                              | Supply chain | All      | Fixed, newer version |

### tray-icon, Tauri's tray library

| Issue                                                                                               | Area | Platform | State        |
| --------------------------------------------------------------------------------------------------- | ---- | -------- | ------------ |
| [Creating a tray icon succeeds on a desktop without a tray](tray-icon/missing-tray-not-reported.md) | Tray | Linux    | Not reported |

### WebKitGTK, which draws the control panel

| Issue                                                                                                                 | Area          | Platform | State                |
| --------------------------------------------------------------------------------------------------------------------- | ------------- | -------- | -------------------- |
| [WebKitGTK ends the program with "Error 71" on Wayland with an NVIDIA GPU](webkitgtk/wayland-protocol-error.md)       | Start-up      | Linux    | Fixed, newer version |
| [A window stays blank under Xvfb with software rendering](webkitgtk/blank-under-software-rendering.md)                | Drawing       | Linux    | Open, in part        |
| [A radio button chosen with an arrow key loses its focus ring](webkitgtk/focus-ring-lost-in-radio-groups.md)          | Accessibility | Linux    | Not reported         |
| [An arrow key leaves the next radio button half outside the window](webkitgtk/arrow-key-leaves-option-half-hidden.md) | Accessibility | Linux    | Not reported         |
| [A container query in rem counts the text size twice](webkitgtk/container-query-counts-text-size-twice.md)            | Layout        | Linux    | Not reported         |
| [WebKitGTK ignores the size of the system's font](webkitgtk/font-size-ignored.md)                                     | Accessibility | Linux    | Declined             |

### xcap, which captures the screen

| Issue                                                                                             | Area    | Platform | State                |
| ------------------------------------------------------------------------------------------------- | ------- | -------- | -------------------- |
| [xcap uses Wayland whenever the environment mentions it](xcap/wayland-chosen-from-environment.md) | Capture | Linux    | Fixed, newer version |
| [xcap needs the Wayland and PipeWire libraries even for X11](xcap/needs-wayland-libraries.md)     | Build   | Linux    | Open                 |

### WebdriverIO, for the end-to-end tests

| Issue                                                                     | Area  | Platform | State                |
| ------------------------------------------------------------------------- | ----- | -------- | -------------------- |
| [setValue does not work on a slider](webdriverio/set-value-on-sliders.md) | Tests | All      | Fixed, newer version |

### cheerio, which WebdriverIO brings in

| Issue                                                                               | Area         | Platform | State                |
| ----------------------------------------------------------------------------------- | ------------ | -------- | -------------------- |
| [cheerio brings in HTML parsers with known holes](cheerio/outdated-html-parsers.md) | Supply chain | All      | Fixed, newer version |

### corepack, which provides pnpm

| Issue                                                                                   | Area  | Platform | State        |
| --------------------------------------------------------------------------------------- | ----- | -------- | ------------ |
| [corepack ignores `pnpm --dir` when it chooses a version](corepack/ignores-pnpm-dir.md) | Build | All      | Not reported |

### winit and rav1e, for crates below them

| Issue                                                                                  | Area         | Platform | State                |
| -------------------------------------------------------------------------------------- | ------------ | -------- | -------------------- |
| [winit brings in ttf-parser, which nobody maintains](winit/unmaintained-ttf-parser.md) | Supply chain | Linux    | Open                 |
| [rav1e brings in paste, which nobody maintains](rav1e/unmaintained-paste.md)           | Supply chain | All      | Fixed, newer version |

## Adding one

1. Pick the folder by where the fix belongs, not by where we noticed the problem.
2. Copy the shape of an existing file. **Evidence** matters most: say whether you saw it
   in Luminos, reproduced it without Luminos, or only read the source.
3. Search upstream and write down the date. Link code by tag or commit, not by branch.
4. Name the test that guards the workaround, and what must happen before it can go. If
   no test guards it, say so.
5. Add it to the index. If everyone who touches the code has to remember it, add one
   line to [CLAUDE.md](../../CLAUDE.md).

Before upgrading a dependency, look through its folder. When a state changes, update the
file and the index together.
