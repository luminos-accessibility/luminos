# Changelog

What changed for people who use Luminos. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[VERSIONING.md](VERSIONING.md). Nothing has been released yet.

## [Unreleased]

### Added

- Full-screen magnification from 1.5x to 20x on Linux X11. The view slides with the
  pointer, which always lies on what it points at (US-2.1, US-3.1).
- Global shortcuts to zoom in and out, turn magnification on and off, and return to
  the default zoom (US-3.2).
- A control panel with a zoom slider, and a tray icon (US-4.1, US-4.3).
- Settings are kept, and magnification is on after a start if it was on before. If the
  settings file is damaged, Luminos keeps what it can read and says so (US-4.2).
- Starting Luminos again brings its control panel to the front, on X11 (US-4.3.4).

### Known limitations

- Magnification needs an X11 session. On Wayland the application starts, but its
  magnification is limited until E8 (US-4.3.3).
- The magnified picture flickers (US-5.4).
- Displays with a scaling factor, such as 150% or 200%, do not work.
- Shortcuts and pointer tracking stop while another window is in use, and a held
  shortcut repeats (US-3.1, US-3.2).
- The Lens and Docked choices in the control panel do nothing yet (US-5.1, US-5.2).
