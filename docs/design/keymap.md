# Shortcuts

| Field        | Value                                                                              |
| ------------ | ---------------------------------------------------------------------------------- |
| Last updated | 2026-12-24                                                                         |
| Covers       | The global shortcuts, how they are matched, and the combinations to stay away from |
| Built        | Linux X11 only, with the defects below. Changing shortcuts arrives with E7         |

The defaults live in `crates/luminos-core/src/hotkeys.rs`; this table must match it, and so
must `ui/src/tabs/magnification/ShortcutList.tsx`, which shows them.

| Shortcut                            | Action                       | Effect                                                  |
| ----------------------------------- | ---------------------------- | ------------------------------------------------------- |
| Ctrl+Alt+= or Ctrl+Alt+keypad plus  | Zoom in                      | The next larger of 1.5, 2, 3, 4.5, 7, 10, 15 and 20x    |
| Ctrl+Alt+- or Ctrl+Alt+keypad minus | Zoom out                     | The next smaller of them                                |
| Ctrl+Alt+8                          | Turn magnification on or off | Keeps the zoom level. The 8 follows GNOME's Alt+Super+8 |
| Ctrl+Alt+0 or Ctrl+Alt+keypad 0     | Reset the zoom               | Back to 2x                                              |

The steps are `ZOOM_STEPS` in `crates/luminos-core/src/state_manager.rs`. The buttons of the
control panel get the same list through the generated bindings.

Actions without a shortcut, which also do nothing yet: `CycleMode` (E5, US-5.3),
`FindCursor` (E6, US-6.2), `ReadWhatISee`, `ReadSelection` and `StopSpeech` (E11,
US-11.1 to US-11.3). Choosing what the view follows (E7, US-7.1.3) needs an action
that does not exist yet. The `keybindings` setting is saved and never read.

## Rules

1. **On press**, never on release.
2. **Exact modifiers.** Ctrl+Alt+Shift+= does nothing. Caps Lock and Num Lock do not
   count.
3. **The key is not consumed** today: the application gets it too. With key grabs, as
   planned for E5 (P-09), it no longer does.
4. **Every important action has a shortcut** (A11Y-05.1), the same on every platform
   except where the system reserves the keys (NFR-10).

## Known defects

Found on 2026-12-23 by running the shipped code under Xvfb. More on the
first two is in
[platform back ends](platform-backends.md#3-known-defects-of-the-x11-back-end).

- **No shortcut arrives while a window has the focus** (US-3.2).
- **Holding a shortcut repeats it**, so Ctrl+Alt+8 flashes (A11Y-07.3).
- **No keypad shortcut works** (US-3.2.4). The X server keeps Ctrl+Alt+keypad plus
  and minus for changing the video mode, and even a key grab does not get them.
  Keypad 0 arrives as "Insert", which the table does not know; a grab does get it.
- **Other keyboard layouts** (US-3.2.3). Only a key's unshifted character counts. On a French
  layout 8 and 0 fail, as the digits need Shift there; on a German one = fails for the
  same reason. Bind the digits to the physical key, and = and - to whichever key
  carries the character.

## Keys to stay away from

Checked on 2026-12-23. "Collides" means a default of ours is affected.

| Software                                                                                                                  | Uses                                                                                                                                       | Result                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| [Orca](https://github.com/GNOME/orca)                                                                                     | Insert, keypad Insert or Caps Lock with other keys; no default with Ctrl+Alt alone in its source                                           | Free. Never bind Insert or Caps Lock                                                       |
| [NVDA](https://download.nvaccess.org/documentation/userGuide.html)                                                        | Insert or Caps Lock with other keys; Ctrl+Alt+N starts it; Ctrl+Alt with arrows, Home, End, Page Up and Page Down in tables                | Free                                                                                       |
| [JAWS](https://support.freedomscientific.com/Content/Documents/Manuals/JAWS/Keystrokes.txt)                               | Insert or Caps Lock with other keys; Ctrl+Alt with arrows in tables, and with Page Up and Page Down for the speech rate                    | Free                                                                                       |
| [VoiceOver](https://support.apple.com/guide/voiceover/get-started-with-voiceover-vo4be8816d70/mac)                        | Control+Option (that is Ctrl+Alt) or Caps Lock is its modifier                                                                             | **Every default collides**                                                                 |
| macOS Zoom                                                                                                                | Option+Command with 8, = and -                                                                                                             | Free                                                                                       |
| GNOME                                                                                                                     | Alt+Super with 8, = and - (its magnifier) and S (Orca); Ctrl+Alt+Delete                                                                    | Free                                                                                       |
| KDE Plasma                                                                                                                | Meta with +, - and 0 (its zoom); Ctrl+Alt+T (Konsole); Ctrl+F1 to F4 (its desktops). The full list was not checked                         | Free as far as known. **Ctrl+F1, which folds the ribbon, never reaches the control panel** |
| Linux consoles                                                                                                            | Ctrl+Alt+F1 to F12                                                                                                                         | Free. Never bind them                                                                      |
| [Windows Magnifier](https://support.microsoft.com/en-us/accessibility/windows/magnifier/keyboard-shortcuts-for-magnifier) | Ctrl+Alt with **-**, F, L, D, M, I, H, K, P, Space, Enter and arrows; Win with + and Esc                                                   | **Ctrl+Alt+- collides**                                                                    |
| Windows, many layouts                                                                                                     | [Ctrl+Alt is AltGr](https://devblogs.microsoft.com/oldnewthing/20040329-00/?p=40003): on a German layout, AltGr+8 and AltGr+0 type [ and } | **Ctrl+Alt+8 and Ctrl+Alt+0 collide**                                                      |

- macOS (E12) and Windows (E17) therefore need other defaults, as NFR-10 allows. They
  are OQ-9, to be decided when E12 is planned.
- For `CycleMode`, Ctrl+Alt+M was rejected: Windows Magnifier uses it for the same
  thing. Ctrl+Alt+9, between 8 and 0, is free on Linux in the table above. It is a
  proposal.
