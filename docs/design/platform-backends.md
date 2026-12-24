# Platform back ends

| Field        | Value                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------- |
| Last updated | 2026-12-23                                                                                          |
| Covers       | The platform interfaces, the X11 back end, and the approach for Wayland, macOS, OpenBSD and Windows |
| Built        | Linux X11 (E2 to E4), with the defects in §3. Every other platform is an empty module               |

Statements about other people's software were checked on **2026-12-23** against
the linked pages, unless they say "not verified". Check them again when the epic is
planned. How frames are drawn is in [rendering](rendering.md), and the shortcuts are
in [keymap](keymap.md).

## 1. The interfaces

Six traits in `crates/luminos-platform/src/traits/`. The rest of the application is
meant to see only these.

| Trait           | Promises                                                                                                                        | Implemented by |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| `ScreenCapture` | Lists displays; returns the pixels of a region, synchronously, with a target of 8 ms; reports display changes; excludes windows | X11            |
| `WindowManager` | Controls one overlay window: bounds, mode, always on top, visibility                                                            | X11            |
| `InputMonitor`  | Sends pointer and key events through a channel; answers where the pointer is                                                    | X11            |
| `FocusTracker`  | Sends focus changes; answers which element has the focus and where it is (E7)                                                   | Mock only      |
| `TtsEngine`     | Speaks, stops, lists voices; rate 0.25 to 4, pitch 0.5 to 2 (E10, [speech](speech.md))                                          | Mock only      |
| `AudioOutput`   | Plays and stops samples, sets the volume (E10)                                                                                  | Mock only      |

- **No factory.** `PlatformBackends` groups five of the traits, but nothing builds
  one. `luminos-app` creates the X11 types directly. A factory is due with the
  second back end (E8).
- **Cleanup is `Drop`.** No trait has a shutdown method.
- **`raw_window_handle` and `raw_display_handle`** always return nothing on X11 and
  leave the trait in E5.
- **No windowing library here.** `luminos-platform` depends on neither Tauri nor
  winit. The application passes it the overlay's native window id. This keeps the
  back ends testable without an application, and must stay so.

## 2. Linux X11 as built

### Overlay window

The overlay is an ordinary Tauri window (tao, GTK 3): transparent, undecorated,
always on top, not in the task bar, never focused, sized to the primary monitor. It
is managed by the window manager, not override-redirect. `X11WindowManager` gets its
X id from the application and works on it through `x11rb`.

- A second event loop (winit) for the overlay was rejected
  ([event loop](../research/event-loop.md)).
- **Clicks pass through** by an empty input shape. Tauri's
  `set_ignore_cursor_events` shapes only the top-level window, and WebKit's child
  window inside it went on taking clicks. The back end therefore shapes every
  descendant too.
- Without a compositing manager the overlay is opaque. Start-up checks who owns
  `_NET_WM_CM_S<n>` and warns, in the log only.
- `set_overlay_mode` accepts the lens and docked modes, warns and does nothing.
- `set_always_on_top` replaces the whole `_NET_WM_STATE` property and would lose
  other states, such as "skip the task bar". The application does not call it.
- Moving the window behind GTK's back may be undone by GTK. For docked mode, use
  `_NET_MOVERESIZE_WINDOW` or Tauri's own calls. Not tested.

### Capture

`XcbCapture` uses `xcap` 0.9.4, which asks the X server for a copy of the root
window (`GetImage`). For each frame it lists the monitors, checks the region, hides
the overlay, captures and shows the overlay again. Each step opens connections of its
own to the X server, and `xcap` converts every pixel to RGBA on the processor. The
cost is in [rendering §5](rendering.md#5-frame-timings).

`LUMINOS_NO_EXCLUDE=1` skips the hiding, for debugging. Display changes are not
reported: the subscription returns an error.

### Input

`X11InputMonitor` needs XInput2 and uses two connections: one answers queries, the
other belongs to the thread `luminos-input-x11`. It selects ordinary motion, button
and key events on the root window.

- Pointer moves are dropped when the channel is full; other events wait.
- Buttons 4 to 7 become scroll events.
- Keys are translated with the first column of the keyboard map, read once at the
  start. A later change of layout is not noticed.
- Only Shift, Ctrl, Alt and Super count as modifiers. Caps Lock and Num Lock are
  ignored.

`rdev` was rejected (D-13): see the table in §9.

### Start and stop

`platform_env.rs` selects GTK's X11 back end and turns off two WebKit renderers that
fail under software graphics. On a Wayland session it also removes
`WAYLAND_DISPLAY`, so Luminos runs under XWayland (D-27), and logs a notice. There the
capture of the root window failed with a `Match` error (seen on one computer,
2026-03-28), so nothing is magnified.

SIGTERM and SIGINT set a flag that the timer thread turns into a normal exit. The
exit runs once: it joins the timer thread, abandons the input threads and frees the
GPU. The input thread waits for X events without a way to wake it, and dies with
the process.

## 3. Known defects of the X11 back end

Found on 2026-12-23 by running the shipped code under Xvfb. Key grabs and raw events
were tried in the same way. The defects of the picture, including scaled
displays, are in [rendering §6](rendering.md#6-known-defects).

| Defect                                                                                                                               | Requirement        | What works instead                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------ | ------------------------------------------------------------------ |
| **Shortcuts do not arrive** while any window has the focus. Ordinary events go to the focused window first, and the root gets none   | US-3.2, A11Y-05    | Passive key grabs (below)                                          |
| **The view stops following the pointer** over a window that asks for motion events itself, as applications that react to hovering do | US-3.1             | Raw XInput2 motion events. They reach the root in every case tried |
| **A held shortcut repeats.** Holding Ctrl+Alt+8 switches magnification on and off quickly                                            | A11Y-07.3          | Ignore repeats, except for zooming                                 |
| **The keypad and some layouts do not work**                                                                                          | US-3.2.3, US-3.2.4 | [keymap](keymap.md#known-defects)                                  |

The tests did not show the first two because no window had the focus on their X
server.

**Grabs or raw key events?** Both reach Luminos whatever has the focus.

|                                                        | Passive grab (`GrabKey`)                                       | Raw key events                               |
| ------------------------------------------------------ | -------------------------------------------------------------- | -------------------------------------------- |
| What Luminos sees                                      | Only its own shortcuts (A11Y-03.2, SEC-01)                     | Every key the user types, passwords included |
| What the application sees                              | Nothing: the shortcut is consumed                              | The shortcut as well                         |
| Another program has the keys                           | The grab fails with `BadAccess`, which can be shown (US-7.2.2) | Not noticed                                  |
| Repeats                                                | Arrive and must be filtered                                    | None arrived                                 |
| Another client holds the keyboard, as an open menu can | Does not arrive (from the protocol, not tested)                | Arrives, from XInput 2.1 on                  |
| Caps Lock and Num Lock                                 | One grab for each combination of the two; that worked          | Read the modifier state separately           |

The [E5 plan](../plans/epic-05-implementation-plan.md) proposes grabs for shortcuts
and raw events for motion (P-09).

Raw events are delivered to the root window, from XInput 2.1 on even while another
client holds a grab. `input.rs` asks for 2.0 today, so ST-2 has to ask for 2.1
([XI2 specification](https://gitlab.freedesktop.org/xorg/proto/xorgproto/-/raw/master/specs/XI2proto.txt)).
Raw motion carries no usable screen position, so ask for the position after it.

**For docked mode** the window manager reserves space when the window sets
`_NET_WM_STRUT_PARTIAL`: twelve numbers in root coordinates, the widths at the four
edges and where each begins and ends
([EWMH §5.10](https://specifications.freedesktop.org/wm-spec/latest/ar01s05.html)).
Set `_NET_WM_STRUT` too, for older window managers. Struts belong to the edges of the
whole desktop, not of one monitor.

## 4. Linux Wayland (E8)

Wayland gives no client a general way to capture, to stay on top or to see global
keys. What exists differs by desktop (R2):

| Needed                               | GNOME (Mutter 51) | KDE Plasma (KWin 6.7) | wlroots (Sway 1.11) | Hyprland 0.57       | COSMIC 1.11  |
| ------------------------------------ | ----------------- | --------------------- | ------------------- | ------------------- | ------------ |
| Capture: ScreenCast portal           | Yes               | Yes                   | Yes                 | Yes                 | Yes          |
| Remember the permission              | Yes               | Yes                   | Off by default      | Not verified        | Not verified |
| Capture: `ext-image-copy-capture-v1` | No                | No                    | Yes                 | Yes                 | Yes          |
| Overlay: `wlr-layer-shell`           | **No**            | Yes                   | Yes                 | Yes                 | Yes          |
| Shortcuts: GlobalShortcuts portal    | Yes, since 48     | Yes                   | **No**              | Yes                 | **No**       |
| Keep our overlay out of the capture  | No way found      | User's window rule    | No way found        | Leaves a black area | Not verified |

Sources: protocol support from wayland.app
([layer shell](https://wayland.app/protocols/wlr-layer-shell-unstable-v1),
[image copy capture](https://wayland.app/protocols/ext-image-copy-capture-v1));
portals from the back ends' own files
([GNOME](https://gitlab.gnome.org/GNOME/xdg-desktop-portal-gnome/-/blob/main/NEWS),
[KDE](https://invent.kde.org/plasma/xdg-desktop-portal-kde),
[wlr](https://github.com/emersion/xdg-desktop-portal-wlr),
[Hyprland](https://github.com/hyprwm/xdg-desktop-portal-hyprland),
[COSMIC](https://github.com/pop-os/xdg-desktop-portal-cosmic)).

### The hard problem: the overlay in its own picture

A full-screen overlay on Wayland captures itself, and there is no portable way to
prevent it.

- KWin has `excludeFromCapture`, a window property that a user's rule or script
  sets ([merge request 8442](https://invent.kde.org/plasma/kwin/-/merge_requests/8442),
  merged 2025-11-19).
- Hyprland (`no_screen_share`) and
  [niri](https://github.com/niri-wm/niri/blob/main/docs/wiki/Configuration:-Layer-Rules.md)
  (`block-out-from`) can hide a surface from capture, by a rule in the user's
  configuration, but paint black in its place, which is useless for a magnifier.
  niri's documentation now also names `kind="hide"`; not tested.
- A protocol for it is only a proposal
  ([wayland-protocols 450](https://gitlab.freedesktop.org/wayland/wayland-protocols/-/merge_requests/450),
  open).
- The portal cannot leave out one window. It shares a whole monitor or chosen
  windows.

What remains, for the spike that R2 asks for:

1. **Docked mode** never captures itself and can work wherever the layer shell
   exists. The layer shell also reserves its space ("exclusive zone").
2. **The compositor's own magnifier** for full-screen and lens. GNOME's has settings
   for zoom, lens mode, crosshairs, colours, and pointer, focus and caret tracking
   ([schema](https://gitlab.gnome.org/GNOME/gsettings-desktop-schemas/-/blob/master/schemas/org.gnome.desktop.a11y.magnifier.gschema.xml.in)).
   KWin has a [zoom effect](https://invent.kde.org/plasma/kwin/-/blob/master/src/plugins/zoom/zoom.cpp)
   that follows the pointer, the focus and the caret, and COSMIC
   [a protocol](https://wayland.app/protocols/cosmic-a11y-unstable-v1) that turns its
   magnifier on. Luminos would control what the desktop draws. That gives up our
   shaders there, and needs neither a capture nor its permission dialog.
3. **On GNOME** there is no layer shell either, so an own overlay would be an
   ordinary window: not reliably on top and without reserved space. For GNOME the
   second way is the realistic one.

US-8.1.1 allows for this: what a compositor makes impossible is said in the control
panel.

### Capture

- The [ScreenCast portal](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.ScreenCast.html)
  asks the user, then delivers a PipeWire stream. A `restore_token` (interface
  version 4 and later) avoids the next question. **Each token works once**: save the
  new one after every start.
- The wlr back end remembers nothing unless the environment variable
  `XDPW_PERSIST_MODE` is set. There the dialog returns at each start (US-8.2.2).
- The dialog comes before any magnification exists, so Luminos explains it first, in
  large text (US-8.2.1).
- The stream delivers the whole monitor, not our region. Import its DMA-BUF into the
  GPU and crop there.
- `xcap` describes its Wayland support as "not fully supported in some special
  scenarios" ([README](https://github.com/nashaofu/xcap)). Use the portal and PipeWire
  directly: `ashpd` for the portal, declared behind the feature `wayland` and unused
  so far, and the `pipewire` crate.

### Pointer and shortcuts

- **Pointer position.** With the portal's cursor mode "metadata" the stream carries
  the position. GNOME and KDE offer it; the wlr back end refuses it. There,
  `ext-image-copy-capture` has a cursor session.
- **Shortcuts.** With the
  [GlobalShortcuts portal](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.GlobalShortcuts.html)
  an application names its actions and suggests keys. The desktop asks the user, who
  may choose others, so the control panel must show what the desktop answers. On Sway
  and COSMIC the user binds a key in the compositor's configuration to a command,
  which Luminos would have to offer (for example `luminos --zoom-in`).
- **Rejected: reading `/dev/input`** (`evdev`, as `rdev` does with `grab`). It needs
  membership of the `input` group and shows Luminos every key the user types
  (SEC-01, SEC-03).
- **GNOME has a D-Bus interface for assistive technology**, with key grabs and the
  pointer position
  ([org.freedesktop.a11y](https://gitlab.gnome.org/GNOME/mutter/-/blob/main/data/dbus-interfaces/org.freedesktop.a11y.xml)).
  Mutter's source admits only Orca's bus name. Ask upstream before E8.

## 5. macOS (E12)

| Need      | Approach                                                                                                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Capture   | ScreenCaptureKit. `SCContentFilter` takes a display and [the windows to leave out](https://developer.apple.com/documentation/screencapturekit/sccontentfilter), which solves self-capture |
| Overlay   | A borderless window above the others that ignores the mouse. macOS lets no application reserve screen space, so docked mode floats (not verified)                                         |
| Shortcuts | The system's hot-key registration, which sees only its own keys, or an event tap, which needs a permission. Not verified                                                                  |
| Focus     | The accessibility API (§8)                                                                                                                                                                |

- **Do not rely on `NSWindow.SharingType.none`.** Apple documents it as
  [a legacy constant that macOS no longer uses](https://developer.apple.com/documentation/appkit/nswindow/sharingtype-swift.enum/none).
- **The old capture call is gone.** `CGWindowListCreateImage` is
  [unavailable to programs built for macOS 15](https://bugs.webkit.org/show_bug.cgi?id=277564).
- **The permission comes back.** Since macOS 15 the system asks again, monthly, whether
  an application may record the screen
  ([MacRumors, 2024-08-15](https://www.macrumors.com/2024/08/15/macos-sequoia-screen-recording-app-permissions/));
  15.1 asks less often
  ([2024-10-07](https://www.macrumors.com/2024/10/07/apple-screen-recording-popup-update/)).
  Apple grants an entitlement against it, on request and meant for remote desktop
  applications. Whether a magnifier qualifies is not known: ask early.
- Two permissions are needed, Screen Recording and Accessibility (US-12.1.3).
- Coordinates arrive in points. The back end converts them to physical pixels.
- Ctrl+Alt is VoiceOver's own modifier ([keymap](keymap.md)).

## 6. OpenBSD (E15)

OpenBSD runs X11 (xenocara), so the X11 back end carries over, with limits:

- **`xcap` does not build there.** Version 0.9.4 supports Linux, macOS, Windows and
  Android. If E5 captures through `x11rb`, this obstacle is gone. Our X11 module is
  also compiled for Linux only.
- **A screen reader exists.** Orca 51.2 and at-spi2-core are in the ports tree
  ([Orca](https://github.com/openbsd/ports/tree/master/x11/gnome/orca),
  [at-spi2-core](https://github.com/openbsd/ports/tree/master/x11/gnome/at-spi2-core)).
  Focus tracking can work where they are installed. Without them the view follows the
  pointer.
- Tauri's window library names OpenBSD among its targets. That WebKitGTK, wgpu and
  the whole application work there is not verified (R11).
- `pledge` and `unveil` can restrict the process after start-up. A plan, not tested.

## 7. Windows (E17, E18)

| Need      | Approach                                                                                                                                                                                                                                                |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Capture   | Windows.Graphics.Capture or DXGI desktop duplication, as GPU textures                                                                                                                                                                                   |
| Exclusion | [`SetWindowDisplayAffinity` with `WDA_EXCLUDEFROMCAPTURE`](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwindowdisplayaffinity), Windows 10 version 2004 and later. Neither capture method leaves the overlay out by itself |
| Overlay   | A layered, transparent, topmost window                                                                                                                                                                                                                  |
| Docked    | An [application desktop toolbar](https://learn.microsoft.com/en-us/windows/win32/api/shellapi/nf-shellapi-shappbarmessage), which reserves its edge                                                                                                     |
| Shortcuts | `RegisterHotKey`, which sees only its own keys                                                                                                                                                                                                          |

- **UIAccess or not?** A window stays above everything, the Start menu included, only
  with UIAccess. That needs
  [an Authenticode signature and an installation in a protected place](https://learn.microsoft.com/en-us/windows/win32/winauto/uiauto-securityoverview)
  such as Program Files, which needs an administrator. SEC-03 prefers an installation
  for one user. Decide it in E17.
- **The alternative is the [Magnification API](https://learn.microsoft.com/en-us/windows/win32/winauto/magapi/magapi-intro)**.
  It magnifies the whole screen inside the system, without capture or self-capture, and
  has a colour matrix. It offers no shaders of our own, and its list of windows to leave
  out works only for its window control, not for full-screen. Touch and pen input need
  UIAccess to arrive in the right place. Compare it in the spike for R9.
- NVDA has its own full-screen magnifier since 2026.2
  ([user guide](https://download.nvaccess.org/documentation/userGuide.html)). Two
  magnifiers at once must not fight (US-18.2).

## 8. Following the focus (E7 and later)

| Platform           | Source             | Focus                          | Caret                     | Constraint                                                  |
| ------------------ | ------------------ | ------------------------------ | ------------------------- | ----------------------------------------------------------- |
| Linux X11, OpenBSD | AT-SPI2 over D-Bus | `object:state-changed:focused` | `object:text-caret-moved` | Applications must have joined the accessibility bus         |
| Linux Wayland      | The same           | The same                       | The same                  | **Positions are relative to the window, not to the screen** |
| macOS              | Accessibility API  | `AXFocusedUIElementChanged`    | `AXSelectedTextChanged`   | Needs the Accessibility permission; positions in points     |
| Windows            | UI Automation      | Focus-changed event            | Text pattern selection    | Some applications answer slowly; ask off the main thread    |

- `atspi` 0.30.0 is a dependency already and not used. Its D-Bus calls are
  asynchronous, so the tracker needs a thread of its own that sends to a channel. It
  must never hold up a frame.
- **On Wayland** no interface tells one program where another program's window is
  ([mutter 2074](https://gitlab.gnome.org/GNOME/mutter/-/issues/2074)). GNOME's
  magnifier can follow the focus because it runs inside the shell and converts the
  positions there ([gnome-shell 2301](https://gitlab.gnome.org/GNOME/gnome-shell/-/merge_requests/2301)).
  An outside program cannot do the same. This is one more reason for way 2 in §4.
- Where an application reports nothing, the view goes on following the pointer
  (US-7.1.4, R8).

## 9. Libraries considered

Versions on crates.io on 2026-12-23. The pins and their reasons are in
[TECH_STACK.md](../TECH_STACK.md).

| Library           | Newest (date)       | Pinned  | Verdict                                                                                                                                           |
| ----------------- | ------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `xcap`            | 0.11.0 (2026-12-22) | 0.9.4   | In use. New connections for every capture, no shared memory, sizes divided by the scale. Replace on X11 in E5                                     |
| `x11rb`           | 0.14.0 (2026-07-16) | 0.13.2  | In use for windows and input; can do the capture as well                                                                                          |
| `rdev`            | 0.5.3 (2023-06-26)  | —       | Rejected: no release for three years; [its `listen` does not work on Wayland](https://github.com/Narsil/rdev), its `grab` needs the `input` group |
| `ashpd`           | 0.14.3 (2026-11-21) | 0.13.11 | For the portals in E8                                                                                                                             |
| `pipewire`        | 0.10.1 (2026-08-19) | —       | For the capture in E8                                                                                                                             |
| `atspi`           | 0.30.0 (2026-05-06) | 0.30.0  | For the focus in E7                                                                                                                               |
| `gtk-layer-shell` | 0.8.2 (2024-12-09)  | —       | GTK 3, as Tauri uses, so it could turn the overlay into a layer surface. Not tested                                                               |
| `windows-capture` | 2.0.1 (2026-08-08)  | —       | A candidate for E17. Not evaluated                                                                                                                |
