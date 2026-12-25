# Luminos — Business Requirements Document

| Field        | Value                                                                  |
| ------------ | ---------------------------------------------------------------------- |
| Status       | v1.0                                                                   |
| Owner        | Renato Oliveira                                                        |
| Last updated | 2026-12-23                                                             |
| Scope        | Twenty epics; E1 to E4 are built; E8 is next                           |
| Companions   | [TECH_STACK.md](TECH_STACK.md), [plans](plans/), [research](research/) |

The keywords MUST, MUST NOT, SHOULD, SHOULD NOT and MAY follow
[RFC 2119](https://www.rfc-editor.org/rfc/rfc2119). This document says **what**
Luminos does for the people who use it and **why**. How it is built is in
[TECH_STACK.md](TECH_STACK.md) and in each epic's plan.

---

## 1. Summary

Luminos is a free, open-source (GPLv3) desktop application that magnifies the
screen and reads it aloud, for people with low vision. It is one tool with one
set of shortcuts and settings on Linux, macOS, OpenBSD and Windows.

The user turns magnification on with a keyboard shortcut and keeps working in
their own applications: the magnified view follows the mouse pointer, the
keyboard focus or the text caret, and clicks and keystrokes go to the
application underneath. When reading at high zoom becomes tiring, the user
presses a key and hears the text in a natural voice. Everything runs on the
user's computer; nothing on the screen ever leaves it.

This describes the goal. What exists today is in [§9](#9-epics).

A small settings window, the **control panel**, adjusts zoom, colours, pointer
aids, tracking, shortcuts and voices. It is never needed to magnify.

**Accessibility is the product, not a feature of it.** The people who depend on
Luminos cannot work around its defects, so accessibility, privacy and
performance are global requirements ([§8](#8-global-requirements)): every epic
meets them in full for what it delivers, and a release that fails one does not
ship.

## 2. Problem

People with low vision who work at a computer have three options today, and each
fails some of them:

1. **Built-in magnifiers** (Windows Magnifier, macOS Zoom, GNOME and KDE zoom)
   are free but basic. None draws text again at the magnified size, and on Linux
   speech is a separate tool with separate shortcuts.
2. **Commercial suites** (ZoomText, Fusion, SuperNova) combine magnification and
   speech, but run only on Windows, and cost hundreds to thousands of dollars per
   seat outside the home licences sold in the United States and Canada.
3. **Open-source tools** cover one half or one system. NVDA has had a full-screen
   magnifier since August 2026, but runs only on Windows. Orca reads and does not
   magnify. The standalone Linux magnifiers (KMag, Magnus, xzoom) magnify, do not
   speak, and were made for X11, which current GNOME and KDE Plasma no longer offer.

No product combines magnification and speech, works the same on every desktop
platform, and is free. Linux and OpenBSD users have the least to choose from, which is
why Luminos starts there. The evidence, with its sources and dates, is in
[research/market-and-users.md](research/market-and-users.md).

### 2.1 Why we don't wait for the existing tools

The free tools that people with low vision depend on here live on whatever time
volunteers have left. KMag, KDE's magnifier, shows what that means:

- **Docked mode**, a magnified strip along a screen edge, was
  [written in August 2005](https://invent.kde.org/accessibility/kmag/-/commit/1884b51a07f4a7a4d28bb325e4664e0bdc8802b6)
  for KDE 3.5 and never reached KDE 4. A
  [request to bring it back](https://bugs.kde.org/show_bug.cgi?id=252711) has been open
  since September 2010, and the
  [report that KMag covers what its users need to see](https://bugs.kde.org/show_bug.cgi?id=108068)
  since June 2005.
- **On Wayland** KMag has shown an empty window
  [since at least June 2021](https://bugs.kde.org/show_bug.cgi?id=438912). Plasma dropped
  X11 on 14 October 2026. What KMag got, one day later, was
  [an error message](https://invent.kde.org/accessibility/kmag/-/merge_requests/25).
- **A fix is there.** The owner of Luminos offered KDE a
  [merge request](https://invent.kde.org/accessibility/kmag/-/merge_requests/22) with
  both, docked mode and Wayland, in June 2026. It had no review for six months. Asked
  again on 23 December 2026, a KDE developer offered to help with the small fixes and had
  "no motivation nor time for the biggest stuff".

Meanwhile, part of that community wants to forbid the tools that let few people do much
work. In September 2026 a campaign called for a ban on AI-generated code in KDE. KDE has
adopted neither that ban nor the milder guidelines that started the dispute
([report of 23 September 2026](https://www.linuxcompatible.org/story/kdes-dont-be-lazy-ai-draft-sparks-ban-call)).
The Linux kernel shows another way: it has rules for such code instead of a ban. A person
must understand it, answer for it and
[be open about its origin](https://docs.kernel.org/process/generated-content.html) (read
on 2026-12-23).

We think that a ban gets the priorities wrong. Those who can work without a magnifier
would decide on principle, and those who can't would go on waiting. Assistive technology
has too few developers to turn down help because of the tool that wrote it. Luminos judges
a change by whether it works, is tested, and is understood by the person who submits it.

## 3. Goals

| ID  | Goal                                                                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | **See clearly.** Smooth magnification from 1.5x to 20x that follows what the user is doing, with text that stays readable at high zoom.   |
| G2  | **Hear everything.** Speech in a natural voice, in the same tool and with the same shortcuts, for any text the user can see.              |
| G3  | **One tool everywhere.** The same features, shortcuts and settings on every supported platform.                                           |
| G4  | **Works on day one.** Useful magnification within minutes of installing, with no configuration; depth is there for those who look for it. |
| G5  | **Private and free.** Everything runs on the device, without telemetry. No feature is ever behind a payment.                              |
| G6  | **A good neighbour.** Luminos runs beside the user's screen reader and other assistive technology and never makes either worse.           |

What Luminos does not try to do is in [§12](#12-out-of-scope).

## 4. Tenets

1. **Accessibility is the product.** When a choice trades accessibility for
   looks, speed of delivery or engineering convenience, accessibility wins.
2. **The magnified view is the user's screen.** A stutter, a flicker or a lost
   pointer is a defect of the first rank, not a cosmetic one.
3. **Never trap the user.** Turning magnification off and returning to the
   default zoom work at all times, from any application, with one shortcut.
4. **What is on the screen stays on the device.** We do not send it, store it or
   log it.
5. **Built for the margins.** Design for the highest zoom, the slowest computer
   and the least-served platform first; everyone else benefits.
6. **Nothing beyond this document.** We build what a requirement here asks for,
   when its epic arrives, and nothing earlier "because we will need it".

## 5. Personas

| Persona        | Description                                                                                                                                                                                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Margaret**   | Recently retired, with progressive macular degeneration. Moderate computer skills, fixed income. Finds the built-in magnifier jerky and has never tried speech. Needs it to work without configuration.              |
| **David**      | Quality engineer with retinitis pigmentosa and a visual field of about 10 degrees. Uses Linux and Windows every day. Needs the same shortcuts on both, and never to lose track of where they are on the screen.      |
| **Amara**      | Student with albinism, nystagmus and light sensitivity, on a shared low-end laptop with 4 GB of memory. Needs dark and inverted colours, low resource use, and "read this paragraph" without an internet connection. |
| **Robert**     | IT administrator for a municipality. Has no vision impairment. Needs one signed package to deploy, a configuration file to manage it with, and a bill of materials for procurement.                                  |
| **Dr. Fatima** | Assistive-technology specialist at a rehabilitation centre. Sets the tool up for clients. Needs profiles to save and share, presets by eye condition, and an Arabic interface.                                       |

## 6. Glossary

| Term               | Meaning                                                                                                                                      |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Overlay            | The transparent window that shows the magnified view on top of everything else. It never takes focus or clicks.                              |
| Control panel      | The settings window.                                                                                                                         |
| Mode               | Where the magnified view appears: **full-screen**, a **lens** that moves with the pointer, or a **docked** strip along a screen edge.        |
| Viewport           | The part of the real screen that is being magnified.                                                                                         |
| Tracking           | What the viewport follows: the pointer, the keyboard focus or the text caret.                                                                |
| Colour filter      | A change of the magnified view's colours, such as inversion or yellow on blue.                                                               |
| Profile            | A named set of settings the user can save, load and share.                                                                                   |
| Voice model        | The file a natural voice needs. It is downloaded once and then works offline.                                                                |
| AT                 | Assistive technology: screen readers, magnifiers, voice control, braille displays.                                                           |
| Global requirement | A requirement every epic MUST meet for everything it delivers ([§8](#8-global-requirements)). IDs: `A11Y-*`, `SEC-*`, `NFR-*`.               |
| Epic               | An increment users can use for real ([§9](#9-epics)). IDs: `E1` to `E20`.                                                                    |
| User story         | A customer-facing behaviour that is part of an epic's acceptance criteria. IDs: `US-<epic>.<n>`; its numbered lines are `US-<epic>.<n>.<m>`. |

## 7. Platform support

### 7.1 Order

| Order | Platform      | Epics                   | Why in this place                                                                                                                                                                            |
| ----- | ------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Linux X11     | E1 to E4, then E5 to E7 | The simplest platform to capture the screen on. It serves desktops that still use X11, such as Xfce, Cinnamon, MATE, tiling window managers and older long-term releases, and later OpenBSD. |
| 2     | Linux Wayland | E8, before E5 to E7     | The only session of current GNOME and KDE Plasma, where the standalone magnifiers stopped working. Until E8, Luminos cannot reach their users.                                               |
| 3     | macOS         | E12                     | Has a good built-in zoom, but no reading aloud designed to go with it.                                                                                                                       |
| 4     | OpenBSD       | E15                     | Has assistive technology in its ports, but no tool that combines the two. Shares much with Linux X11.                                                                                        |
| 5     | Windows       | E17 to E18              | Has the most users and also the most alternatives.                                                                                                                                           |

What is built for Linux from E8 on works on X11 and on Wayland. Where a compositor makes
something impossible, the control panel says so, as in US-8.1.1, and the story counts as
met there. X11 stays supported: its own defects are repaired in E5, after E8, and OpenBSD
builds on it.

Do not build ahead for later platforms, and do not make choices that block them.

### 7.2 Versions

| Platform | Supported                                                                                                                                       |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Linux    | x86_64; Ubuntu LTS and Fedora as references. X11: the desktops named in §7.1. Wayland, from E8: GNOME, KDE Plasma and wlroots-based compositors |
| macOS    | macOS 14 or later, Apple silicon and Intel; confirmed when E12 is planned                                                                       |
| OpenBSD  | `-current` on amd64, on X11 (xenocara)                                                                                                          |
| Windows  | Windows 11, x86_64                                                                                                                              |

A dedicated graphics card MUST NOT be needed on any platform (NFR-01).

### 7.3 Assistive technology to coexist with

| Platform       | Screen readers       | Also                                               |
| -------------- | -------------------- | -------------------------------------------------- |
| Linux, OpenBSD | Orca                 | The desktop's high-contrast and text-size settings |
| macOS          | VoiceOver            | Increase Contrast, Reduce Motion                   |
| Windows        | NVDA, JAWS, Narrator | Contrast themes, Text size                         |

## 8. Global requirements

Every epic meets every requirement here for what it delivers. A requirement
about something that does not exist yet (speech, for example) applies from the
epic that builds it.

### 8.1 Accessibility (A11Y)

#### A11Y-01 — The control panel works for everyone

1. Every control-panel page conforms to WCAG 2.2 Level AA.
2. Every setting can be reached and changed with the keyboard alone, in a
   logical order, with a focus indicator that is always visible.
3. Every control has a name, a role, a state and a value that the platform's
   screen reader speaks. Changes the user did not make, such as a zoom change by
   shortcut, are announced politely and not repeated.
4. The page stays usable at 400% zoom and with the largest system text size,
   without scrolling in two directions.

#### A11Y-02 — The overlay never gets in the way

1. Clicks, drags, scrolling and keystrokes always reach the application under
   the overlay. The overlay never takes the keyboard focus.
2. The overlay is not announced by screen readers and does not appear in the
   window switcher or the task bar.
3. If the overlay fails, the user gets their normal screen back, not a black or
   frozen one.

#### A11Y-03 — Other assistive technology keeps working

1. A screen reader running beside Luminos reads and announces the same things it
   would without it.
2. Luminos only acts on its own shortcuts and passes every other key on. Its
   defaults avoid the shortcuts of the screen readers in
   [§7.3](#73-assistive-technology-to-coexist-with).
3. Luminos never speaks over a running screen reader unless the user asked for
   that speech.

#### A11Y-04 — Usable before it is configured

1. First run, permission prompts, warnings and errors can be read by someone who
   cannot yet see the screen well: large text, high contrast, one step at a time.
2. An error says what happened and what the user can do, in plain words, in the
   interface. A message only in a log does not count.

#### A11Y-05 — Everything important has a shortcut

1. Turning magnification on and off, zooming, resetting the zoom, changing the
   mode, finding the pointer and every speech action work from any application
   with a global shortcut.
2. From E7, every shortcut can be changed or removed, and a conflict is shown
   when it is made.

#### A11Y-06 — The user's display preferences are respected

1. The control panel follows the system's dark mode, contrast, reduced-motion
   and text-size settings.
2. With reduced motion on, the viewport and all animations move without easing.

#### A11Y-07 — The user always knows where they are

1. The pointer is always inside the viewport while the viewport follows it. When the
   pointer is faster than smooth movement allows, this wins over smoothness. While the
   pointer is on the docked strip itself, the nearest part of the screen is shown.
2. The viewport moves smoothly and never jumps further than what it follows did.
3. Nothing Luminos draws flashes more than three times in one second (WCAG
   2.3.1).

### 8.2 Security and privacy (SEC)

#### SEC-01 — Screen content stays on the device

1. Captured pixels, recognised text, spoken text and keystrokes never leave the
   computer.
2. They are never written to disk, to a log or to a crash report, at any log
   level.

#### SEC-02 — No telemetry, and no silent network access

1. Luminos collects no usage data.
2. It uses the network only to download a voice or recognition model the user
   asked for, and to check for updates if the user turned that on. Both say what
   they contact and send nothing about the user.

#### SEC-03 — No special privileges

Luminos installs for the user where the platform allows it and always runs as
the user. It asks only for the permissions the operating system requires for
screen capture, input and accessibility, and says why before asking.

#### SEC-04 — A confined control panel

The control panel's web content has no access to files, the network or programs.
It can only call the typed commands the application offers, and every value it
sends is checked and limited to its valid range.

#### SEC-05 — Untrusted input is treated as such

Configuration files, imported profiles, model files, captured text and plugins
are validated before use. A malformed one is refused or replaced by defaults with
a message; it never crashes the application or runs code.

#### SEC-06 — Helpers are isolated

A helper process, such as the phonemizer, is started by its full path, without a
shell, with only the input it needs. When it crashes, magnification continues
and the helper is restarted.

#### SEC-07 — A supply chain users can check

1. Every dependency is pinned to an exact version that is at least two weeks
   old, and is checked for known vulnerabilities and licences in CI. A version that
   repairs a confirmed advisory may be younger; the advisory is recorded.
2. Downloaded models are verified against a published SHA-256 before use.
3. From E9, releases are signed and carry a software bill of materials.
4. Everything shipped is compatible with GPLv3.

### 8.3 Non-functional requirements (NFR)

Measured on the reference hardware: an integrated GPU (Intel UHD 630 or
equivalent) and 8 GB of memory, unless a row says otherwise. A number that is missing here
or in another list was withdrawn or, in §14, answered; numbers are not reused.

| ID     | Requirement                                                                                                                                                                                                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-01 | **Smooth.** The overlay draws 60 frames per second; the 99th percentile of the frame time is below 20 ms, and no frame takes longer than 33 ms.                                                                          |
| NFR-02 | **Ready quickly.** Magnification can be turned on within 2 s of starting the application, and never later than 3 s.                                                                                                      |
| NFR-03 | **Light.** Luminos uses less than 1 GB of memory in normal use, and never more than 4 GB, with every model loaded.                                                                                                       |
| NFR-04 | **Speaks promptly.** With the voice Luminos suggests first, once it is downloaded, speech starts within 200 ms of asking for it; the 99th percentile is below 300 ms.                                                    |
| NFR-06 | **Settings are safe.** A change is saved within 100 ms and survives a crash or a power cut. Of a damaged file, what can be read is kept and the rest gets its default; the old file is backed up, and a message says so. |
| NFR-07 | **Immediate.** A change made in the control panel or by shortcut shows in the overlay within one frame of being applied, and the other surface shows the new value.                                                      |
| NFR-08 | **Degrades with notice.** When the computer cannot hold NFR-01, Luminos says so and lowers quality before it lets the view stutter. The user can turn the automatic part off.                                            |
| NFR-09 | **Clean exit.** Quitting or crashing leaves no process, no reserved screen space and no hidden window behind.                                                                                                            |
| NFR-10 | **Same everywhere.** Shortcuts, settings and their names are the same on every platform, except where the operating system, its screen reader or the keyboard layout needs a key (OQ-9).                                 |

## 9. Epics

An epic is a release: something the people it is for can install, or build, and
use. It is done when every user story and every global requirement
([§8](#8-global-requirements)) holds for what it delivers, on every platform it
names. The order of the table is the order of delivery; the sections below it go by number. An epic's breakdown into
implementation stories lives in `docs/plans/epic-NN-implementation-plan.md`, not
here.

| Epic | Delivers                                                 | Platform     | Status                       |
| ---- | -------------------------------------------------------- | ------------ | ---------------------------- |
| E1   | Foundation: workspace, platform interfaces, CI           | —            | Built (2026-03-28)           |
| E2   | Screen capture and GPU magnification                     | Linux X11    | Built (2026-03-28)           |
| E3   | Pointer tracking and keyboard shortcuts                  | Linux X11    | Built (2026-03-29)           |
| E4   | Control panel, saved settings and tray                   | Linux X11    | Built (2026-06-05)           |
| E8   | Wayland                                                  | Linux        | Next                         |
| E5   | Lens and docked modes; repairs of what is built          | Linux        | Started; the modes follow E8 |
| E6   | Colours, pointer aids, sharper scaling                   | Linux        | Planned                      |
| E7   | Follow the keyboard; choose your shortcuts               | Linux        | Planned                      |
| E9   | Install and update; profiles                             | Linux        | Planned                      |
| E10  | Speech engine                                            | Linux        | Planned                      |
| E11  | Reading aloud                                            | Linux        | Planned                      |
| E12  | macOS                                                    | macOS        | Planned                      |
| E13  | Sharp text at high zoom                                  | Linux, macOS | Planned                      |
| E14  | Text in images; image descriptions                       | Linux, macOS | Planned                      |
| E15  | OpenBSD                                                  | OpenBSD      | Planned                      |
| E16  | Several monitors, orientation aids, presets, setup guide | All so far   | Planned                      |
| E17  | Windows magnification                                    | Windows      | Planned                      |
| E18  | Windows speech, focus tracking and installer             | Windows      | Planned                      |
| E19  | Plugins                                                  | All          | Planned                      |
| E20  | Organisations, languages, per-application profiles       | All          | Planned                      |

**"Built" means that the code exists, not that the epic is done** by
[§11.2](#112-when-an-epic-is-done). Known not to hold today: parts of US-1.1, US-2.1,
US-3.1, US-3.2, US-4.1 and parts of US-4.3. Two defects are expected to
keep Luminos from being usable on a real X11 desktop, and both are repaired after E8. The
overlay is hidden for every captured frame, so the picture flickers: on a virtual display
the plain desktop showed most of the time (US-5.4, R3). Shortcuts stop while another window
is in use (US-3.1, US-3.2). X11 displays with a scaling factor do not work either (R10).
What was and was not verified is in [verification/](verification/README.md).

Nothing has been released: E1 to E4 run from source. 1.0.0, the first stable release,
follows E9 ([VERSIONING.md](../VERSIONING.md), OQ-1).

### 9.1 E1 — Foundation

**US-1.1 — Build and check Luminos from a clean checkout.**

1. A contributor builds the workspace and runs every check with documented commands,
   without special hardware.
2. Every push runs the same checks in CI and shows which one failed.

### 9.2 E2 — Screen capture and GPU magnification

**US-2.1 — See the screen magnified.**

1. The user sees the area they are working in enlarged, from 1.5x to 20x, over
   the whole screen.
2. The image is smoothed, not blocky, and moves at 60 frames per second (NFR-01).
3. The overlay does not magnify itself.

### 9.3 E3 — Pointer tracking and keyboard shortcuts

**US-3.1 — The view follows the pointer.**

1. The view moves with the pointer, in proportion to its place on the screen. The
   pointer always lies on what it points at, so a click reaches what the user sees
   under it.
2. Every corner of the screen can be reached at every zoom level.

**US-3.2 — Control magnification without leaving the application.**

1. Ctrl+Alt+= and Ctrl+Alt+- zoom in and out in steps that feel even: 1.5, 2, 3, 4.5, 7,
   10, 15 and 20x. From a level in between they go to the next step.
2. Ctrl+Alt+8 turns magnification on and off, and Ctrl+Alt+0 returns to the
   default zoom of 2x.
3. The shortcuts work on US, German and French keyboard layouts.
4. Zooming and resetting also have shortcuts on the keypad, on keys that the system
   leaves to applications.

### 9.4 E4 — Control panel, saved settings and tray

**US-4.1 — Adjust magnification in a window.**

1. The user changes the zoom level with a slider that shows its value, and sees
   the overlay change as it moves.
2. A change made by shortcut shows in the control panel at once.
3. The control panel shows whether magnification is on, turns it on and off, and names
   the shortcut for it.

**US-4.2 — Settings are remembered.**

1. After a restart, Luminos opens with the settings it had. The screen is magnified if it
   was before.
2. A damaged settings file never stops Luminos from starting (NFR-06).

**US-4.3 — Luminos stays out of the way, and leaves when told to.**

1. A tray icon shows and hides the control panel and quits Luminos. On a desktop
   without a tray, everything else still works.
2. Closing the control panel quits Luminos, unless the user chose to keep it in
   the tray.
3. Until E8, Luminos is for X11 sessions. On a Wayland session it starts, and the
   control panel says that magnification is limited there.
4. Luminos runs once per user. Starting it again shows the control panel of the one that
   runs, also when that was hidden.

### 9.5 E5 — Lens and docked modes

The user chooses how much of the screen the magnified view takes, and keeps the
rest of the desktop in sight, on X11 and on Wayland.

The epic also repairs what E2 to E4 left broken. The zoom level of US-2.1.1 and the settings
of US-4.2 are repaired already, because Wayland needs both. What
concerns X11 alone follows after E8: the flicker, which keeps US-2.1.1 from holding there
(US-5.4), and US-3.1 and US-3.2.

**US-5.1 — Keep a magnified strip along one edge.**

1. The user docks the magnified view at the top, bottom, left or right edge.
2. They set its size between 10% and 90% of the screen, and the strip follows
   the change at once.
3. Other windows, maximised ones included, stay clear of the strip where the
   window manager supports that. Where it does not, the strip stays visible and
   Luminos says that windows can lie behind it.
4. Leaving docked mode or quitting gives the space back (NFR-09).

**US-5.2 — Move a magnifying lens over the screen.**

1. A lens follows the pointer as smoothly as the full-screen view does.
2. The user sets its width and height, and chooses a rectangle or an ellipse
   with a smooth edge.
3. Near the edge of the screen the lens still shows what is under the pointer.

**US-5.3 — Change mode without looking for a setting.**

1. One shortcut goes from full-screen to lens to docked and back. The zoom level
   and each mode's own settings are kept.
2. The control panel shows the active mode and only that mode's settings, however
   the mode was changed.

**US-5.4 — The view does not flicker.**

1. The overlay stays steady in every mode, with no flicker from Luminos keeping
   itself out of its own picture (A11Y-07.3).

### 9.6 E6 — Colours, pointer aids and sharper scaling

**US-6.1 — Change colours to ones that can be read.**

1. The user chooses inverted colours, inverted colours that leave pictures
   alone, greyscale, white on black, yellow on blue or green on black.
2. They adjust brightness and contrast with any of them, and see the result while
   adjusting.
3. The filter applies to the whole magnified view and to nothing else.

**US-6.2 — Never lose the pointer.**

1. The user enlarges the pointer and adds crosshairs or a halo in a colour and
   size of their choice. They stay visible at every zoom level and on every
   background.
2. A shortcut shows where the pointer is with a short animation, or with a steady
   marker when reduced motion is on.

**US-6.3 — Read sharper text.**

1. The user chooses a sharper scaling method. A recorded side-by-side comparison at 2x,
   5x and 10x shows crisper text edges than the default.
2. If the computer cannot keep up with the chosen effects, NFR-08 applies.

### 9.7 E7 — Follow the keyboard; choose your shortcuts

**US-7.1 — The view follows what the user is doing.**

1. When the user moves with Tab or the arrow keys, the view goes to the control
   that has the focus.
2. When they type, the view follows the text caret within 100 ms and keeps some
   of the line around it in sight.
3. They choose to follow the pointer, the focus, the caret, or whichever moved
   last, in the control panel or by shortcut.
4. Where an application does not report its focus, Luminos goes on following the
   pointer. The user guide lists what is known.

**US-7.2 — Use shortcuts that fit.**

1. The control panel lists every action with its shortcut. The user changes one
   by pressing the new keys, removes one, or restores the defaults.
2. A shortcut that is already taken, by Luminos or by the desktop where that can
   be known, is reported before it is saved.
3. Changes work at once and after a restart.

### 9.8 E8 — Wayland

This epic comes before E5 to E7 and starts with the spike of R2. Full-screen, the only mode
there is so far, is the hard one on Wayland: an overlay of our own captures itself there. If
the spike finds that only a docked strip works on some desktops, US-5.1 moves into E8 for
them.

**US-8.1 — Use Luminos on a current Linux desktop.**

1. Everything E2 to E4 deliver works in a Wayland session on GNOME, KDE Plasma
   and a wlroots-based compositor, without XWayland and without choosing
   anything. What a compositor makes impossible is said in the control panel.
2. Luminos recognises the session by itself.

**US-8.2 — Give permission once.**

1. Before the desktop's screen-sharing dialog appears, Luminos explains in large
   text what will be asked and what to choose (A11Y-04.1).
2. Where the desktop supports it, the permission is remembered and the dialog
   does not return at the next start.
3. If permission is refused, Luminos says what does not work and how to ask
   again.

### 9.9 E9 — Install and update; profiles

**US-9.1 — Install without building.**

1. The user installs Luminos from a `.deb`, an `.rpm` or an AppImage and starts
   it from the desktop's application menu.
2. Upgrading keeps the settings; removing leaves nothing behind but the user's own
   settings and downloaded voices, which the control panel can delete.
3. The release page shows how to check the signature and lists every component
   (SEC-07.3).

**US-9.2 — Keep settings for different situations.**

1. The user saves the current settings under a name, switches between saved
   profiles in the control panel, and deletes them.

**US-9.3 — Stay up to date.**

1. If the user turned it on, Luminos says when a newer version exists and how to get it
   (SEC-02.2).
2. Nothing is installed and nothing restarts unasked: the magnifier may be all that lets
   the user see the screen.

**US-9.4 — Be there from the start.** The user chooses whether Luminos starts when they
log in, and whether magnification is on then.

### 9.10 E10 — Speech engine

**US-10.1 — Hear text in a natural voice.**

1. Text given to Luminos is spoken in a natural voice, without an internet
   connection, starting within the time of NFR-04. The languages are OQ-10.
2. Sentences follow each other without clicks or gaps. Numbers, dates and common
   abbreviations are read as in a fixed list of examples for each language.
3. A new request stops the current one, or waits for it if the user prefers.
4. A failure in the speech engine never affects magnification, and speech comes
   back by itself (SEC-06).
5. The control panel suggests one voice, downloads it when the user agrees (SEC-07.2),
   and has a button that speaks a sample sentence with it.

### 9.11 E11 — Reading aloud

**US-11.1 — Read what I see.** A shortcut reads the text at the point the view is
following: the control, line or paragraph there.

**US-11.2 — Read what I selected.** A shortcut reads the text selected in any
application, and leaves the clipboard as it was.

**US-11.3 — Stop.** One shortcut stops speech at once.

**US-11.4 — Follow along.** The word being spoken is highlighted in the magnified
view, within 100 ms of the sound; where words cannot be located, the sentence is.

**US-11.5 — Choose a voice.**

1. The user picks among all voices, tries one, and sets speed and volume while
   listening.
2. Voices that are not installed show their language and size. A download shows
   its progress, can be cancelled, and is verified (SEC-07.2).
3. Without a downloaded voice, the system's own voice speaks.
4. The control panel shows whether speech is ready, loading, speaking or failed,
   and why (A11Y-04.2).

### 9.12 E12 — macOS

**US-12.1 — The same tool on a Mac.**

1. The user installs Luminos from a signed, notarised disk image.
2. Everything E2 to E7, E10 and E11 deliver, and US-9.2 to US-9.4, works on macOS
   with the same settings and, as far as NFR-10 allows, the same shortcuts.
3. Luminos explains the Screen Recording and Accessibility permissions before
   macOS asks, notices when one is missing, and opens the right settings page.
4. VoiceOver works as before while Luminos runs (A11Y-03).

### 9.13 E13 — Sharp text at high zoom

**US-13.1 — Read crisp letters instead of enlarged pixels.**

1. From about 4x, text in supported applications is drawn again at the magnified
   size. A recorded side-by-side comparison shows it sharper than any scaling.
2. The words, their position and their colours are never wrong: where Luminos is
   not sure, it shows the plain magnified image.
3. The user turns it on and off at any time. With it on, the view keeps at least
   30 frames per second.

Whether and how far this can be done is the largest technical risk in the
product (R1). The epic starts with a spike.

### 9.14 E14 — Text in images; image descriptions

**US-14.1 — Hear text that is only a picture.** A shortcut recognises the text in
the magnified area, such as a scanned page or a button without a label, and
reads it within 2 s, on the device. On clean printed text at least 90% of the
characters are right.

**US-14.2 — Know what a picture shows.** On request, Luminos describes a photo, a
chart or a screenshot in words, always marked as generated and possibly wrong.
The model is an optional download and can be turned off.

### 9.15 E15 — OpenBSD

**US-15.1 — The same tool on OpenBSD.** The user installs Luminos as a package and
has the control panel, profiles, start on login, magnification and speech of Linux X11;
updates come from the package manager. Where an application does not report its focus,
the view follows the pointer.

### 9.16 E16 — Several monitors, orientation aids, presets and setup guide

**US-16.1 — Work across monitors.** The view follows the pointer or the focus from
one monitor to another within 100 ms, at the right scale on each.

**US-16.2 — See the original beside the magnified view.** A split view shows both,
and both stay smooth.

**US-16.3 — Know where the view is on the screen.** A small map shows the whole
screen and the magnified part of it.

**US-16.4 — Start from a preset.** Presets for at least macular degeneration,
glaucoma, diabetic retinopathy and cataract set zoom, colours and pointer aids to
a sensible start. They are suggestions, not medical advice, and are worded so.

**US-16.5 — Be guided the first time.** On first start, a short guide asks what is
hard to see and sets Luminos up. It can be skipped, and it works with the keyboard
and a screen reader.

**US-16.6 — See how Luminos performs.** A diagnostics page shows frame times and
system details that the user can copy into a report. It holds no screen content.

### 9.17 E17 — Windows magnification

**US-17.1 — Magnify on Windows 11.** Everything E2 to E6 and E16 deliver, and US-9.2 to
US-9.4, works on Windows with the same settings and, as far as NFR-10 allows, the same
shortcuts.

### 9.18 E18 — Windows speech, focus tracking and installer

**US-18.1 — The whole tool on Windows.** What E7, E10, E11 and E14 deliver works
on Windows, in desktop, Store and browser-based applications, and so does the sharp
text of E13 where its spike found it feasible.

**US-18.2 — Keep using NVDA or JAWS.** Both read, announce and respond as they do
without Luminos (A11Y-03). This gates the release.

**US-18.3 — Install it the Windows way.** A signed installer installs, upgrades
and removes Luminos cleanly, for one user or silently for an organisation.

### 9.19 E19 — Plugins

**US-19.1 — Add what Luminos lacks.** A user installs a plugin, such as a colour
filter or a voice engine, sees what it may do before turning it on, and turns it
off or removes it without a trace.

**US-19.2 — Write a plugin.** A developer builds one from the documentation and a
working example, without changing Luminos. A plugin cannot do what it did not
declare.

### 9.20 E20 — Organisations, languages and per-application profiles

**US-20.1 — Deploy to many computers.** An administrator installs Luminos silently
with settings they chose and decides which ones users can change.

**US-20.2 — Use Luminos in my language.** The interface is available in at least
ten languages, right-to-left ones included, laid out correctly.

**US-20.3 — Different settings per application.** Luminos switches to the profile
the user chose for an application within 500 ms of it getting the focus.

**US-20.4 — Take settings along.** The user exports a profile to a file and
imports it on another computer, whatever its platform.

## 10. Business objectives

Luminos is a public good first. It earns trust by staying free, private and
maintained, not by its number of features.

| ID   | Objective                                                     | First year after 1.0.0 | Third year     |
| ---- | ------------------------------------------------------------- | ---------------------- | -------------- |
| BO-1 | Downloads on all platforms                                    | 50,000                 | 500,000        |
| BO-2 | Organisations that deploy more than ten seats                 | 20                     | 200            |
| BO-3 | Assistive-technology specialists who recommend it, when asked | More than 50%          | More than 75%  |
| BO-4 | Time from installing to useful magnification                  | Below 3 minutes        | Below 1 minute |
| BO-5 | People with more than one merged contribution in 90 days      | 25                     | 100            |

These are planning hypotheses without a source, not forecasts. BO-2 and BO-3 count from
the first release with speech on Windows (E18), as most organisations and specialists
work there. With no telemetry (SEC-02), all are measured from download counts, surveys
and public contributions only.

Funding is meant to come from donations, sponsorship, paid support for organisations
and, where their conditions fit, grants. Never from paid features, advertising, user data or a
proprietary edition. The options are weighed in
[research/funding-and-governance.md](research/funding-and-governance.md).

## 11. Guidance for development

### 11.1 How work flows

1. **This document** says what to build. A new behaviour starts as a change here;
   work without a requirement does not start.
2. **[TECH_STACK.md](TECH_STACK.md)** says what to build it with. A new or changed
   dependency, tool or architectural choice is recorded there, with a `D-nn`
   decision, before it is used.
3. **A spike** answers a question the plan cannot, when a risk
   ([§13](#13-risks-and-spikes)) asks for one. Its result is a short report in
   `docs/spikes/`.
4. **The epic's plan**, `docs/plans/epic-NN-implementation-plan.md`, breaks the
   epic into implementation stories `ST-<n>`, each naming the requirements it
   meets and how that is checked, records planning decisions `P-<nn>`, and holds
   the status table. One file per epic is all the planning paperwork there is.
5. **Code, tests and documentation** change together. Tests are written with the
   code, and commits name the requirements they implement.
6. **Verification** of an epic (measurements, assistive-technology passes and a
   security review) is recorded in `docs/verification/`.
7. **A defect in someone else's software** that we work around gets a file in
   `docs/known-issues/`.

Identifiers are never reused. `ST-` and `P-` numbers run on from one epic's plan
to the next.

### 11.2 When an epic is done

An epic ships when all of these hold:

1. Every user story of the epic passes, each shown by an automated test or a
   recorded manual check.
2. The global requirements hold for it. NFR figures are measured on real
   hardware, not only in CI, and recorded.
3. A person has used it with the platform's screen reader, with the keyboard
   alone and at high zoom, and the notes are in `docs/verification/`.
4. A review found no critical or high finding that is still open.
5. The user-facing documentation and the changelog say what changed.

An accessibility, privacy or data-loss defect blocks a release whatever the
schedule. Anything else can be weighed.

### 11.3 How to choose

- Prefer the platform's own accessibility interface to inventing one.
- Prefer less: one dependency per need, one way to do a thing, no setting that a
  good default would make unnecessary.
- Prefer a plain message and a working fallback to a clever recovery.
- Say what is not known. "Not verified on real hardware" is a useful sentence; a
  tick beside something nobody ran is not.
- Involve people with low vision and assistive-technology specialists before a
  design is fixed, not after.

## 12. Out of scope

- Being a full screen reader. Luminos reads what the user points at, focuses or
  selects; it complements Orca, VoiceOver, NVDA and JAWS.
- Braille output, touch and trackpad gestures, and a version that runs from a USB
  drive. Dolphin [withdrew SuperNova's USB edition](https://yourdolphin.com/SuperNova-USB)
  in January 2025 and names Windows 11 as the reason.
- Phones, tablets, browser extensions and headsets.
- Cloud processing, accounts and synchronisation through a server.
- A registry of plugins. E19 installs a plugin from a file; a list of them can follow
  when there are some.
- Magnification that follows meaning (paragraphs, sections) and profiles that
  learn. Both are ideas for after E20.

## 13. Risks and spikes

| ID  | Risk                                                                                                                                                                                                                                                 | Affects     | What we do about it                                                                                                                                                                                             |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Drawing text again at high zoom may not be feasible across applications; the commercial engines took decades.                                                                                                                                        | E13         | Scaling that rebuilds the edges of letters comes first, with E6 (US-6.3), and sets the bar. A **spike** then decides whether drawing text again adds enough. Partial coverage is acceptable, wrong text is not. |
| R2  | Wayland gives an application no general way to capture the screen without its own overlay, to stay on top, to see global keys, or to learn where a window is, and compositors differ. The permission dialog must be read before magnification works. | E5 to E8    | **Spike** per compositor family, the first step of E8. Steering the desktop's own magnifier may be the better way on some. Say what is impossible instead of hiding it (US-8.1.1).                              |
| R3  | Keeping the overlay out of its own capture makes it flicker today, because it is hidden for every captured frame. On a virtual display the plain desktop showed most of the time (2026-12-23). Nobody has looked at a real one.                      | E5, E8      | On X11, a **spike** in E5 for another way to keep it out; on Wayland, the spike of R2. US-5.4 blocks the release.                                                                                               |
| R4  | X11 capture may be too slow for large areas at low zoom on high-resolution displays.                                                                                                                                                                 | E2 to E7    | Measure on real hardware in E5; shared-memory capture is the known remedy.                                                                                                                                      |
| R5  | Frame time, start-up time and memory have not been measured on the reference hardware; CI has only software rendering.                                                                                                                               | All         | Measure from E8 on and record it. Until then no document claims these targets are met.                                                                                                                          |
| R6  | Neural speech may start too late on slow processors.                                                                                                                                                                                                 | E10         | **Spike** on the slowest supported computer, with a fast, smaller voice (Piper) beside the natural one (Kokoro). The system's voice is the last fallback.                                                       |
| R8  | Many applications report little or nothing to accessibility interfaces.                                                                                                                                                                              | E7, E11     | Fall back to the pointer and to the selection; text recognition arrives with E14.                                                                                                                               |
| R9  | An overlay above everything may disturb NVDA or JAWS. Staying above windows of elevated programs may need an installation by an administrator.                                                                                                       | E17, E18    | **Spike** with both screen readers before E17 is planned; US-18.2 gates the release.                                                                                                                            |
| R10 | Scaling factors and monitor layouts are handled differently by every platform. On X11 a scaled screen is reported too small, so scaled X11 displays do not work yet.                                                                                 | E5, E8, E16 | One coordinate convention in the code; test at 100%, 150% and 200%, on Wayland in E8 and on X11 with the capture that replaces the present one.                                                                 |
| R11 | OpenBSD has limited GPU drivers and audio support, no hosted CI, and our capture library does not build there.                                                                                                                                       | E15         | A virtual machine as test host; capture through our own X11 code.                                                                                                                                               |
| R12 | Fast-moving or single-maintainer dependencies (graphics, windowing, capture, speech) can break or be abandoned, as sherpa-rs was.                                                                                                                    | All         | Exact pins, one interface per platform service, planned upgrades between epics.                                                                                                                                 |
| R13 | One maintainer, twenty epics, and users who depend on the tool every day.                                                                                                                                                                            | All         | Every epic is usable by itself. Funding and maintainers before breadth.                                                                                                                                         |

## 14. Open questions

For the owner. The working answer holds until one is given. An answered question leaves
the table, and the text it decides says the answer.

| ID    | Question                                                                                                                           | Needed by | Working answer                                                                           |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------- |
| OQ-1  | What does 1.0.0 contain? Earlier documents disagreed: after E9, or after E20; with or without Wayland.                             | E9        | After E9, with X11 and Wayland, as Wayland is what current Linux desktops run.           |
| OQ-2  | Which macOS and Qt versions do we commit to?                                                                                       | E7, E12   | The ones their vendors support when the epic is planned.                                 |
| OQ-3  | Is a zoom level per monitor needed, as Windows and macOS offer, or one view that moves between monitors?                           | E16       | One view that moves.                                                                     |
| OQ-4  | Do organisations need group policy, or is a configuration file deployed by their tools enough?                                     | E20       | A configuration file first.                                                              |
| OQ-5  | Which legal form carries funding, and when?                                                                                        | 1.0.0     | Undecided; see [research/funding-and-governance.md](research/funding-and-governance.md). |
| OQ-8  | How much memory may Luminos use on a computer that has only 4 GB, like Amara's?                                                    | E10       | The 1 GB of normal use; larger models are the user's choice.                             |
| OQ-9  | Are the Ctrl+Alt shortcuts right outside Linux? On macOS that is VoiceOver's modifier, and on Windows it is AltGr on many layouts. | E12       | They stay on Linux; E12 and E17 choose their own defaults.                               |
| OQ-10 | Which languages must speech cover? The planned natural voice has no Arabic, which Dr. Fatima's clients need.                       | E10       | English first, then the languages of the interface, with other voices where needed.      |

## 15. References

- [WCAG 2.2](https://www.w3.org/TR/WCAG22/), and
  [EN 301 549](https://www.etsi.org/deliver/etsi_en/301500_301599/301549/) V4.1.1 for
  procurement in Europe
- [research/market-and-users.md](research/market-and-users.md): users, market,
  competition and regulation, with sources
- [research/nvda-tts-orchestration.md](research/nvda-tts-orchestration.md): how
  NVDA decides what to say and when
- [TECH_STACK.md](TECH_STACK.md): technology, architecture and decisions
