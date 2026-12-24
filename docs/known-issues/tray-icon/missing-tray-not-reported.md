# Creating a tray icon succeeds on a desktop without a tray (Linux)

| Field               | Value                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------- |
| Fix belongs in      | tray-icon, Tauri's tray library                                                             |
| Affects             | tray-icon 0.23.1, the version we use; Linux, with the libappindicator back end              |
| Who is hurt         | People on a desktop without a tray, such as GNOME without an extension                      |
| Upstream            | Not reported (searched 2026-12-23)                                                          |
| Evidence            | Read in the source; the case without a session bus is tested in our app                     |
| Drop the workaround | When tray-icon says whether a tray exists. Its newer `ksni` back end does not say so either |

## What goes wrong

On Linux `TrayIcon::new` returns success whether or not a tray is there to show the
icon. The library below it registers the icon over D-Bus and does not report that nobody
answered. An application that hides its window "to the tray" can leave the user without
a way to bring it back.

## Example

Create a tray icon on a desktop that has no tray. The call succeeds and nothing appears.

## Our workaround

`crates/luminos-app/src/tray.rs` looks for a session bus in `DBUS_SESSION_BUS_ADDRESS`
first. Without one it creates no icon, says so in the log, and closing the control panel
quits.

**This covers only a part.** With a session bus but without a tray, Luminos believes
that the icon is there. With `minimize_to_tray` on, closing the control panel then hides
it with no icon to bring it back. Starting Luminos again shows it, tested on X11
(US-4.3.4), but nothing tells the user so. Asking D-Bus whether anyone owns
`org.kde.StatusNotifierWatcher` would find that out.

Guarded by the `tray_session_bus_*` tests in `tray.rs`, and by
`tray_absent_host_degrades`, which [CI does not run](../../verification/README.md).

## References

- [tray-icon 0.23.1](https://github.com/tauri-apps/tray-icon/blob/tray-icon-v0.23.1/src/platform_impl/gtk/mod.rs),
  `TrayIcon::new`
- [tray-icon#201](https://github.com/tauri-apps/tray-icon/pull/201), the `ksni` back
  end, merged on 2026-09-08; since
  [#372](https://github.com/tauri-apps/tray-icon/pull/372) it waits for a tray without
  reporting that there is none
