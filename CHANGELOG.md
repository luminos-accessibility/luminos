# Changelog

What changed for people who use Luminos. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[VERSIONING.md](VERSIONING.md). Nothing has been released yet.

## [Unreleased]

### Added

- Full-screen magnification from 1.5x to 20x on Linux X11. The view slides with the
  pointer, which always lies on what it points at (US-2.1, US-3.1).
- Global shortcuts to zoom in and out in steps from 1.5x to 20x, turn magnification on and off, and return to
  the default zoom (US-3.2).
- A control panel with a ribbon: a switch for on and off, the zoom, fixed zoom steps, and the
  shortcuts to look up. It has a dark and a light look, follows the scale of the screen and the
  size of the system’s font, works in small windows and with large text, and says in plain words when a setting could not be changed, read or saved
  (US-4.1, A11Y-01, A11Y-04.2).
- A tray icon, the choice to keep running in the tray when the control panel is closed, and
  a way back to the default settings (US-4.3).
- Settings are kept, and magnification is on after a start if it was on before. If the
  settings file is damaged, Luminos keeps what it can read and says so (US-4.2).
- Starting Luminos again brings its control panel to the front, on X11 (US-4.3.4).

### Known limitations

- Magnification needs an X11 session. On Wayland the application starts, but its
  magnification is limited until E8 (US-4.3.3). On the one system where this was tried, with an NVIDIA
  driver, the window for the magnified picture covers the whole screen, the control panel included.
- The magnified picture flickers (US-5.4).
- Magnification does not work on displays with a scaling factor, such as 150% or 200%. The control
  panel does.
- Shortcuts and pointer tracking stop while another window is in use, and a held
  shortcut repeats (US-3.1, US-3.2).
