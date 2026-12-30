# Control panel

| Field        | Value                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------ |
| Last updated | 2026-12-30                                                                                 |
| Covers       | The settings window, its IPC, the tray, and what later epics add to them                   |
| Built        | E4 and ST-14: two tabs, eight commands, four events, the tray. Everything in §9 is planned |

How the panel looks and behaves is in [control-panel-spec.md](control-panel-spec.md), the
north star. This document says how it works inside.

The control panel is a Tauri webview with a React application in it. It changes
settings; it never draws the magnified view. The overlay does that on the GPU
([rendering](rendering.md)). Both windows live in one process and on one event
loop ([event loop](../research/event-loop.md)).

## 1. Windows

| Label           | Content                                 | Notes                                                                                                                                                                                                            |
| --------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `control-panel` | `ui/index.html`, the React application  | 960 x 560, at least 480 x 480, declared in `crates/luminos-app/tauri.conf.json`. Starts hidden; `panel_window.rs` multiplies the size with the text size of the system, keeps it within the screen, and shows it |
| `overlay`       | `ui/public/overlay.html`, an empty page | Created in Rust. The webview only provides the window handle for the wgpu surface; it paints nothing                                                                                                             |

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
  App                        loads the settings, listens to the engine
    Panel                    the window; the keys that work everywhere in it
      TabRow                 role="tablist", MainSwitch, the button that folds the ribbon
      role="tabpanel"
        ribbon               the groups of the chosen tab
        <main>
          MessageList        a region that is always there
          page               the settings of the chosen tab
      Announcer              what the screen reader should say
```

- **Tabs.** Each has a folder in `ui/src/tabs/` with its ribbon and its page. A new tab is an
  entry in `TAB_IDS` (`useNavigationStore`) and in `TABS` (`Panel.tsx`). What is shown is a value
  in a store, not a URL; two tabs need no router library.
- **Magnification.** The zoom, its steps, a picture of the screen and the shortcuts. Lens and
  Docked are not offered until they work, and the page always says "Full screen", because
  that is what the engine draws, whatever `mode` says.
- **General.** What closing does and the way back to the defaults, both in the ribbon; the version. Served by Vite in
  development, it also shows the frame times, once a second.

### Loading the settings

The panel first listens to the engine and then asks for the settings, and asks again if
something changed meanwhile. Until they arrive it shows "Loading settings…". If that fails it shows the defaults and a message. It is never blank. The main
switch waits for the settings, as it could only show a guess.

The engine owns the settings. The store in the panel is a copy, and
`ui/src/constants/defaults.ts` repeats the Rust defaults by hand: change both.

### Changing a value

The functions in `ui/src/actions/settings.ts` do it:

1. The store changes at once, so the control never lags.
2. The command is sent.
3. If it fails, the old value comes back and a message says so. The text of the error stays
   out of it: it means nothing to the user.

One command goes out per change of the slider, without a debounce. A command only
swaps a pointer to new state and sets two flags, so it is cheap. Saving to disk is
not; the engine bundles it (§4).

**The zoom needs more care.** A slider sends many values in a row, and the engine reports each of
them back. While the user holds the slider, or a change is on its way, the store only notes
what the engine reports (`engineZoom`). When that ends, it shows the last value it noted.
**Gap:** a shortcut that arrives in the few milliseconds between a command and its reply is
overwritten by the reply, until the next change. Numbered changes would repair that (ST-9).

### Messages and announcements

A problem has `role="alert"`, which a screen reader reads when it appears. Information goes through
`Announcer` instead: a polite live region has to be on the page before its text, or the text
may not be read ([MDN](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions),
2026-12-24). Messages stay until dismissed: a timeout is too short for someone who reads at
high zoom.

`Announcer` also says what changed away from the focus: a zoom or a switch by shortcut, and a zoom
by the buttons − and +. A reported value that changes what is shown came from elsewhere;
one that does not is an echo. **The same text needs a new element**, or nothing changes on the
page and nothing is said.

### Styles

- `styles/tokens.css` has the colours, `styles/global.css` everything else.
  `tokens.test.ts` checks the contrast of the pairs that occur.
- **Everything is a flex box**, with sizes in rem. Parts share the width through `flex-grow` and wrap
  when they reach their smallest width, so the content decides what fits. No grid, no float, no
  container query; `global.test.ts` checks that. A container query would
  [count the text size twice for rem](../known-issues/webkitgtk/container-query-counts-text-size-twice.md).
- `.panel` is a column as high as the window, and `.page` scrolls in what the ribbon leaves. One
  media query makes everything scroll together in a low window.
- The page is a stop of the Tab key while it scrolls (`useOverflows`), or the arrow keys could not
  reach it. Otherwise it has `tabindex="-1"`: without one, a page with the focus would lose it when
  the window grows. WebKit rounds the heights when the page is zoomed, so one pixel does not count.
- The borders of the ribbon's groups overlap its edge by one line, which `overflow: clip` cuts off.
  That is how any number of groups in any number of rows gets lines between them only.
- WebKitGTK reports GTK's high-contrast theme as `prefers-contrast: more`, and enlarges the
  page with the dots per inch of the system, which under XWayland include the scale of the screen.
  `devicePixelRatio` tells by how much. Both were seen on 2026-12-24 with 2.54.3. The
  colours for `forced-colors` were checked in Chrome only.
- The window scrolls to a radio button that gets the focus, not to its label. `.option-input` makes
  it as large as the label, or the label would stay half outside a low window. With arrow keys WebKit
  [does not even scroll to all of the button](../known-issues/webkitgtk/arrow-key-leaves-option-half-hidden.md);
  `useOptionInView` does. Test such things with real key presses: `focus()` scrolls in another way.
- WebKitGTK [loses the focus ring of radio buttons](../known-issues/webkitgtk/focus-ring-lost-in-radio-groups.md)
  after an arrow key. `useInputKind` works around it.
- WebKitGTK [ignores the size of the system's font](../known-issues/webkitgtk/font-size-ignored.md).
  `panel_window.rs` zooms the page with it, also when the user changes it while Luminos runs.
  How small the window may become then follows too.
- Vite must not turn the font into a `data:` address (`assetsInlineLimit`), which the content
  security policy blocks.

## 3. IPC

Components import `ui/src/ipc/commands.ts`, `events.ts` and `constants.ts`, never the generated
`bindings.ts`. The wrappers turn the `{ status: "ok" | "error" }` envelope into a
value or a thrown `IpcCommandError`, and check `AppSettings`, `SettingsStatus` and
`FrameTimingSummary` with Zod.

| Command                          | Returns              | Contract                                                                                                      |
| -------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------- |
| `get_current_settings`           | `AppSettings`        | The engine's state, not the file                                                                              |
| `get_frame_timings`              | `FrameTimingSummary` | Never fails; zeros until the first frame                                                                      |
| `set_zoom_level(level)`          | nothing              | Limited to 1.5 to 20; NaN is an error                                                                         |
| `set_magnification_mode(mode)`   | nothing              | `FullScreen`, `Lens` or `Docked`; anything else fails to parse. No component calls it until E5                |
| `toggle_magnification`           | `boolean`            | The new state                                                                                                 |
| `reset_settings`                 | `AppSettings`        | Defaults, applied and saved, but magnification stays on or off as it is                                       |
| `get_settings_status`            | `SettingsStatus`     | What went wrong when the settings were read, where the old file is, and whether saving fails now. Never fails |
| `set_minimize_to_tray(minimize)` | nothing              | What closing the panel does                                                                                   |

| Event                     | Payload             | Sent when                                                                            |
| ------------------------- | ------------------- | ------------------------------------------------------------------------------------ |
| `zoom_changed`            | number              | The render loop sees a zoom level other than the last one it reported                |
| `mode_changed`            | `MagnificationMode` | The same for the mode. No shortcut changes the mode yet, so today it is only an echo |
| `enabled_changed`         | `boolean`           | The same for magnification being on or off                                           |
| `settings_status_changed` | `SettingsStatus`    | Saving begins to fail, or works again. Not sent for every failure                    |

- **The first three events come from the render loop**, not from the input thread, which has no
  application handle. The first observation is remembered without an event. The fourth
  event comes from the thread that saves.
- **The panel gets an echo of its own changes.** The store copes with that (§2).
- **Constants.** `MIN_ZOOM`, `MAX_ZOOM`, `DEFAULT_ZOOM` and `ZOOM_STEPS` are exported from Rust
  with the bindings, so that the buttons and the shortcuts cannot drift apart. So is
  `APP_VERSION`; generate the bindings again after changing the version.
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

| Gap                                                                  | Requirement                                                                                              |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `start_on_login` and `show_panel_on_start` are stored and never read | US-9.4 for `start_on_login`; nothing asks for `show_panel_on_start`, and starting Luminos at login is E9 |

Ranges, applied when the file is read, and for the controls to come:

| Setting           | Range         | Setting         | Range          |
| ----------------- | ------------- | --------------- | -------------- |
| Docked size       | 10 to 90 %    | Crosshair width | 1 to 10        |
| Target frame rate | 15 to 144     | Halo radius     | 10 to 200      |
| Brightness        | -1.0 to 1.0   | Speech rate     | 0.5 to 3.0     |
| Contrast          | 0 to 3        | Speech volume   | 0 to 1         |
| Pointer scale     | 1 to 4        | Lens width      | 200 to 1600 px |
| Lens height       | 100 to 900 px |                 |                |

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
  (US-4.3.4), and the control for this setting says so.
- The close is caught in `Builder::on_window_event`. The run loop's own event comes
  too late to prevent it.

## 7. Accessibility

What the user gets is in the [design](control-panel-spec.md#11-keyboard-and-screen-reader).
Worth knowing when you change the code:

- Native controls first: a range input, radio buttons, buttons. Only the tabs and the main
  switch have a role of their own.
- **The focus must never get lost.** Before a control disappears, move the focus to the heading of
  the page (`focusPageHeading`). `Panel` catches the case in which a tab takes it along.
- A folded ribbon is `hidden`, so nobody can tab into it.
- At its limit a zoom button is `aria-disabled`, not `disabled`, and says why.

Open for A11Y-01: **no session with a screen reader is recorded.**

## 8. Tests

| Level         | Tool                                         | Covers                                                                                                                                                                                                                       |
| ------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Components    | Vitest, Testing Library, jsdom               | 169 tests in 20 files, all passing on 2026-12-30                                                                                                                                                                             |
| Accessibility | jest-axe, `eslint-plugin-jsx-a11y`           | Every tab and state. Add new ones to `ui/src/accessibility.test.tsx`                                                                                                                                                         |
| Colours       | Vitest                                       | The contrast of the tokens, dark and light                                                                                                                                                                                   |
| Commands      | `cargo nextest`                              | The inner functions, the event names, the capability file                                                                                                                                                                    |
| End to end    | WebdriverIO, `tauri-driver`, WebKitWebDriver | Slider, zoom step, zoom button and main switch, checked against the engine with `get_current_settings`, and a zoom level that survives a restart; CI only                                                                    |
| Layout        | The same                                     | `layout.e2e.ts`: six window sizes and five low ones, both tabs, also with arrow keys. Nothing scrolls sideways or sticks out, targets are at least 44 px, groups fill the ribbon, and what has the focus is visible; CI only |

- jsdom, because axe does not work with happy-dom.
- jsdom does not move a slider with the arrow keys. Use `fireEvent.change`.
- **jsdom draws nothing.** Colours, focus rings and the look of the ribbon have to be looked at
  in the real webview.
- WebKitWebDriver refuses to type into a range input. The end-to-end test sets the
  value through the native setter and sends an `input` event.
- The end-to-end test must ask the engine. The panel's store changes before the
  engine does, so checking the page proves nothing.

## 9. Planned

| Epic | Page              | Added to the interface                                                                                                                       | Commands and events                                                                 |
| ---- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| E8   | First start       | What the desktop will ask and why; what the desktop does not allow; the shortcuts as the desktop assigned them (US-8.1, US-8.2)              | An event for the state of the permission                                            |
| E5   | Magnification     | The group "Magnified view"; settings of the active view only: dock edge and size, lens size and shape; messages when something fails (ST-12) | `set_dock_edge`, `set_lens_size`, `set_lens_shape`; an event for failures           |
| E6   | Colours & pointer | Filter, brightness, contrast, pointer aids, scaling method; a notice when quality is lowered                                                 | One command per group of settings; an event for the notice                          |
| E7   | Shortcuts         | The list of shortcuts, with recording, conflicts and reset; what to follow, on the tab Magnification                                         | Read, change, remove and reset a shortcut; set the tracking mode                    |
| E9   | General           | Profiles; start-up options; the opt-in update check                                                                                          | List, save, switch and delete a profile; check for an update                        |
| E10  | Speech            | The suggested voice with its download; a button that speaks a sample sentence (US-10.1.5)                                                    | Download, speak, stop; events for progress                                          |
| E11  | Speech            | Voices with language and size, download with progress and cancel, try, speed, volume, status and why                                         | Voices, download, speak, stop; events for status and progress ([speech](speech.md)) |
| E16  | General           | Frame times and system details to copy; presets; the first-run guide                                                                         | System details without screen content                                               |
| E20  | All               | Translations and right-to-left layout; settings locked by an organisation; profile files                                                     | Export and import a profile; which settings are locked                              |

Rules for all of them:

1. Every value is limited to its range in Rust. The panel's own limit is a
   convenience.
2. A choice appears when it works, not before.
3. Recording a shortcut must leave a way out: Escape cancels, Tab still moves.
4. A change the user did not make is announced once, politely, and moves no focus.
5. From E20 on, text lives in message files. Until then keep it out of logic, and
   use logical CSS properties (`margin-inline-start`), so that right-to-left needs
   no second layout.
