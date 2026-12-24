# Control panel

| Field        | Value                                                                             |
| ------------ | --------------------------------------------------------------------------------- |
| Last updated | 2026-12-23                                                                        |
| Covers       | The settings window, its IPC, the tray, and what later epics add to them          |
| Built        | E4: one page, seven commands, three events, the tray. Everything in §9 is planned |

The control panel is a Tauri webview with a React application in it. It changes
settings; it never draws the magnified view. The overlay does that on the GPU
([rendering](rendering.md)). Both windows live in one process and on one event
loop ([event loop](../research/event-loop.md)).

## 1. Windows

| Label           | Content                                 | Notes                                                                                                |
| --------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `control-panel` | `ui/index.html`, the React application  | 900 x 640, resizable, declared in `crates/luminos-app/tauri.conf.json`                               |
| `overlay`       | `ui/public/overlay.html`, an empty page | Created in Rust. The webview only provides the window handle for the wgpu surface; it paints nothing |

The interface is embedded in the binary through the default feature
`custom-protocol`. A build without that feature loads `http://localhost:1420`
instead and shows "Connection refused" when no Vite server runs there. Only the
hot-reload workflow turns it off:
`ui/node_modules/.bin/tauri dev --features tauri -- --no-default-features`.

On Linux, `platform_env.rs` sets `GDK_BACKEND=x11` and two WebKit variables that
turn off accelerated compositing and the DMA-BUF renderer, unless they are set
already. On a Wayland session the application therefore runs under XWayland. It
says so only in the log; US-4.3.3 asks for a notice in the panel; E8 makes it unnecessary.

## 2. The interface

```text
main.tsx
  App
    ToastProvider            messages, one live region for the whole panel
      HydrationGate          waits for the engine's settings
        Shell
          Sidebar            <nav aria-label="Settings sections">
          <main>             the current page
```

- **Pages.** `useNavigationStore` knows five: magnification, display, speech,
  keybindings and diagnostics. Only magnification exists. The others are disabled
  buttons. Navigation is a value in a store, not a URL; a router library was
  rejected as a dependency that one page does not need.
- **Magnification page.** A zoom slider (1.5 to 20, step 0.5), a mode selector, and
  a frame-timing readout that exists only in development builds and polls once a
  second.
- **Lens and Docked can be selected but do nothing.** The value reaches the
  engine's state, and nothing draws it. E5 takes the two choices out until they
  work ([plan](../plans/epic-05-implementation-plan.md), P-06).

### Hydration

The panel asks for the settings once, when it starts, and shows "Loading
settings…" in a status region until they arrive. If that fails it shows the
defaults and an error message. It is never blank.

The engine owns the settings. The store in the panel is a copy, and
`ui/src/constants/defaults.ts` repeats the Rust defaults by hand: change both.

### Changing a value

1. The store changes at once, so the control never lags.
2. The command is sent.
3. If it fails, the store goes back to the previous value and an error appears.

One command goes out per change of the slider, without a debounce. A command only
swaps a pointer to new state and sets two flags, so it is cheap. Saving to disk is
not; the engine bundles it (§4).

### Messages

Errors use `role="alert"`, information `role="status"`, both inside a region
that is always in the page, because a screen reader may ignore a live region
that appears together with its text. Messages stay until dismissed: a timeout is
too short for someone who reads at high zoom. The context's actions are memoised
apart from the list. When they were not, a failed hydration raised a message, which
rendered the provider again, which hydrated again, without end.

## 3. IPC

Components import `ui/src/ipc/commands.ts` and `events.ts`, never the generated
`bindings.ts`. The wrappers turn the `{ status: "ok" | "error" }` envelope into a
value or a thrown `IpcCommandError`, and check `AppSettings`, `SettingsStatus` and
`FrameTimingSummary` with Zod.

| Command                        | Returns              | Contract                                                                                                      |
| ------------------------------ | -------------------- | ------------------------------------------------------------------------------------------------------------- |
| `get_current_settings`         | `AppSettings`        | The engine's state, not the file                                                                              |
| `get_frame_timings`            | `FrameTimingSummary` | Never fails; zeros until the first frame                                                                      |
| `set_zoom_level(level)`        | nothing              | Limited to 1.5 to 20; NaN is an error                                                                         |
| `set_magnification_mode(mode)` | nothing              | `FullScreen`, `Lens` or `Docked`; anything else fails to parse                                                |
| `toggle_magnification`         | `boolean`            | The new state. No component calls it                                                                          |
| `reset_settings`               | `AppSettings`        | Defaults, applied and saved, but magnification stays on or off as it is. No component calls it                |
| `get_settings_status`          | `SettingsStatus`     | What went wrong when the settings were read, where the old file is, and whether saving fails now. Never fails |

| Event                     | Payload             | Sent when                                                                            |
| ------------------------- | ------------------- | ------------------------------------------------------------------------------------ |
| `zoom_changed`            | number              | The render loop sees a zoom level other than the last one it reported                |
| `mode_changed`            | `MagnificationMode` | The same for the mode. No shortcut changes the mode yet, so today it is only an echo |
| `settings_status_changed` | `SettingsStatus`    | Saving begins to fail, or works again. Not sent for every failure                    |

- **The first two events come from the render loop**, not from the input thread, which has no
  application handle. The first observation is remembered without an event. The third
  event comes from the thread that saves.
- **The panel gets an echo of its own changes.** That is harmless while the values
  are the same, but a slow echo can pull a moving slider back. E5 marks the origin.
- **Every command is a thin wrapper** around a plain function that takes its parts as
  arguments. The functions are tested without a Tauri runtime.
- **Names on the wire.** Settings use `snake_case` keys, enum values are the Rust
  names, an absent option is `null`. `FrameTimingSummary` alone is `camelCase`.

### Generated bindings

`tauri-specta` writes `ui/src/ipc/bindings.ts` from the Rust definitions. Commit it
with every change to a command, an event or a type they use; CI generates it again
and fails on a difference.

```bash
cargo run -p luminos-app -- --export-bindings    # writes the file, opens no window
```

A debug build also writes it at every start. Four things to know:

- An event without `event_name` gets the struct's name in kebab case,
  `zoom-changed-event`, and the listener never fires.
- Without `enable_lossless_floats`, every float becomes `number | null`.
- In Zod 4, `z.record` over an enum demands every key. The shortcut map is sparse and
  needs `z.partialRecord`.
- The order of the commands in `ipc.rs` is the order in the file. Append.

## 4. Settings and the file

`SettingsFile` in `luminos-core` reads `$XDG_CONFIG_HOME/luminos/config.toml`, or
`~/.config/luminos/config.toml`, at start. It writes a temporary file, syncs it and
renames it over the old one, with mode 0600. When `config.toml` is a link, the file it
points to is replaced and the link stays.

**Reading never fails.** What the user gets depends on the file:

| The file                                                                       | The settings                                                                | The control panel says                            |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------- | ------------------------------------------------- |
| is missing                                                                     | Defaults                                                                    | Nothing                                           |
| lacks a setting, or has one we do not know                                     | A default for the missing one                                               | Nothing                                           |
| has a number that is too large or too small                                    | The number is limited to its range; one that is not finite gets its default | Nothing; it is in the log                         |
| has a value that makes no sense, such as text for a number or a negative width | That one gets its default, the others are kept                              | That some are replaced, and where the old file is |
| is no TOML, no UTF-8, or has no table `settings`                               | Defaults                                                                    | That all are replaced, and where the old file is  |
| cannot be read: no permission, a link to nowhere, no file, more than 32 KB     | Defaults; the file is left alone and nothing is saved                       | That, and what to check                           |
| is damaged, and no copy can be made                                            | As for a damaged file, but it is left alone and nothing is saved            | That, and what to do                              |

A damaged file is copied to `config.toml.bak` (then `.bak.1` and so on) before the repaired
settings are written. A copy never replaces an earlier one. To find the values that can be read,
each one is put into the complete defaults, and stays there if the whole still makes sense to
`serde`. So the types are the only description of what is valid.

**Every change is saved by the engine,** not by the panel, so that shortcuts are covered too.
`StateManager` tells the thread `luminos-settings` that something changed, without waiting.
The thread waits 20 ms for more changes, takes the newest state, and writes it if it differs
from the file. At exit it does so once more. NFR-06 allows 100 ms. While saving fails, it
tries again every 5 s; the panel hears of the first failure and of the recovery only.

**Whether magnification is on is a setting** like the others (`magnification.enabled`), by the
owner's decision of 2026-12-23: someone who needs it finds it on after a restart.
`reset_settings` leaves it alone.

**One Luminos per user,** or two would overwrite each other's settings. The first holds a lock
on `$XDG_RUNTIME_DIR/luminos.lock` and listens on `luminos.sock` beside it. A second one
connects, waits until the first has shown its control panel, and ends. If the first does not
answer within 5 s, the second ends with an error, which is only in the log (ST-12). Without
`XDG_RUNTIME_DIR` nobody checks.

**Bringing the panel to the front** takes more than Tauri's `show()` and `set_focus()`. On X11,
`set_focus()` ignores a window that is minimized or was shown just now, and KWin refuses it for a
covered one. So the X11 back end sends `_NET_ACTIVE_WINDOW` marked as a request of the user, and
repeats it for up to a second until the window is active. The tray's menu does the same. On
Wayland a window cannot do that by itself: E8 has to pass on the activation token that the second
start got from the desktop.

Gaps:

| Gap                                                                           | Requirement                                                                                              |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `minimize_to_tray` works, but only a person who edits the file can turn it on | US-4.3.2                                                                                                 |
| `start_on_login` and `show_panel_on_start` are stored and never read          | US-9.4 for `start_on_login`; nothing asks for `show_panel_on_start`, and starting Luminos at login is E9 |

Ranges, applied when the file is read, and for the controls to come:

| Setting           | Range       | Setting         | Range      |
| ----------------- | ----------- | --------------- | ---------- |
| Docked size       | 10 to 90 %  | Crosshair width | 1 to 10    |
| Target frame rate | 15 to 144   | Halo radius     | 10 to 200  |
| Brightness        | -1.0 to 1.0 | Speech rate     | 0.5 to 3.0 |
| Contrast          | 0 to 3      | Speech volume   | 0 to 1     |
| Pointer scale     | 1 to 4      |                 |            |

## 5. Confinement (SEC-04)

- The capability file grants `core:default` and `core:event:default` to the two
  windows. No file, network, shell or opener permission. A test fails when one is
  added. **Gap:** `core:default` also lets the page call Tauri's own commands, such as those for
  menus and tray icons (SEC-04). ST-9 leaves only listening for events.
- The content security policy is `default-src 'self'`, plus inline styles. It has no
  `connect-src` for Tauri's `ipc:` scheme. By Tauri's source, the first call is then
  refused and all calls use the slower `postMessage` path, with a warning in the
  web console. This was read, not observed. Adding `ipc: http://ipc.localhost` is
  the documented setting.

## 6. Tray and closing

The tray icon has a menu with Show/Hide Panel and Quit Luminos. It hides only the
panel, never the overlay.

- It uses the StatusNotifierItem protocol over D-Bus. Without a session bus,
  Luminos logs `tray=degraded` and goes on. GNOME shows such icons only with an
  extension, and Luminos cannot tell: creation succeeds and nothing appears.
- The icon must be kept in the application's handle. When the value is dropped,
  the icon goes.
- Closing the panel quits, because the overlay window would otherwise keep a process
  running that nobody can see. With `minimize_to_tray` it hides the panel instead.
  On a desktop that shows no tray icon, starting Luminos again is the way back to the panel
  (US-4.3.4), so the control for this setting must say so.
- The close is caught in `Builder::on_window_event`. The run loop's own event comes
  too late to prevent it.

## 7. Accessibility

What the code does:

- Native controls first: a range input, radio buttons in a named group, buttons.
  The slider speaks "5.0x" through `aria-valuetext`.
- Sizes in `rem`. System colours only (`Canvas`, `CanvasText`, `Highlight`,
  `GrayText`), so dark mode and forced colours need no second style sheet. Disabled
  items use `GrayText`, not opacity, which would lower contrast.
- A focus outline of 0.1875rem, and rules for reduced motion and more contrast.

Open for A11Y-01 and A11Y-06:

- **No session with a screen reader is recorded.** One suspicion for it: the
  slider's value is also a polite live region, so Orca may say it twice.
- **400% zoom** was not tried. The sidebar is a fixed 14rem column.
- **Contrast** was not measured. axe cannot compute it in jsdom.
- No link skips the sidebar.

## 8. Tests

| Level         | Tool                                         | Covers                                                                                                                   |
| ------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Components    | Vitest, Testing Library, jsdom               | 82 tests in 16 files, all passing on 2026-12-23                                                                          |
| Accessibility | jest-axe, `eslint-plugin-jsx-a11y`           | Every page and control. Add new ones to `ui/src/accessibility.test.tsx`                                                  |
| Commands      | `cargo nextest`                              | The inner functions, the event names, the capability file                                                                |
| End to end    | WebdriverIO, `tauri-driver`, WebKitWebDriver | Zoom and mode, checked against the engine with `get_current_settings`, and a zoom level that survives a restart; CI only |

- jsdom, because axe does not work with happy-dom.
- jsdom does not move a slider with the arrow keys. Use `fireEvent.change`.
- WebKitWebDriver refuses to type into a range input. The end-to-end test sets the
  value through the native setter and sends an `input` event.
- The end-to-end test must ask the engine. The panel's store changes before the
  engine does, so checking the page proves nothing.

## 9. Planned

| Epic | Page          | Added to the interface                                                                                                                                                                                       | Commands and events                                                                                                 |
| ---- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| E8   | First start   | What the desktop will ask and why; what the desktop does not allow; the shortcuts as the desktop assigned them (US-8.1, US-8.2)                                                                              | An event for the state of the permission                                                                            |
| E5   | Magnification | A switch for on and off that names its shortcut (US-4.1.3); settings of the active mode only: dock edge and size, lens size and shape; the choice to stay in the tray; messages when something fails (ST-12) | `set_dock_edge`, `set_lens_size`, `set_lens_shape`, one for the tray choice; events for on and off and for failures |
| E6   | Display       | Filter, brightness, contrast, pointer aids, scaling method; a notice when quality is lowered                                                                                                                 | One command per group of settings; an event for the notice                                                          |
| E7   | Keybindings   | What to follow; the list of shortcuts, with recording, conflicts and reset                                                                                                                                   | Read, change, remove and reset a shortcut; set the tracking mode                                                    |
| E9   | General (new) | Profiles; start-up options; the opt-in update check                                                                                                                                                          | List, save, switch and delete a profile; check for an update                                                        |
| E10  | Speech        | The suggested voice with its download; a button that speaks a sample sentence (US-10.1.5)                                                                                                                    | Download, speak, stop; events for progress                                                                          |
| E11  | Speech        | Voices with language and size, download with progress and cancel, try, speed, volume, status and why                                                                                                         | Voices, download, speak, stop; events for status and progress ([speech](speech.md))                                 |
| E16  | Diagnostics   | Frame times and system details to copy; presets; the first-run guide                                                                                                                                         | System details without screen content                                                                               |
| E20  | All           | Translations and right-to-left layout; settings locked by an organisation; profile files                                                                                                                     | Export and import a profile; which settings are locked                                                              |

Rules for all of them:

1. Every value is limited to its range in Rust. The panel's own limit is a
   convenience.
2. A choice appears when it works, not before.
3. Recording a shortcut must leave a way out: Escape cancels, Tab still moves.
4. A change the user did not make is announced once, politely, and moves no focus.
5. From E20 on, text lives in message files. Until then keep it out of logic, and
   use logical CSS properties (`margin-inline-start`), so that right-to-left needs
   no second layout.
