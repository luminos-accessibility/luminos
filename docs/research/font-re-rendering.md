# Drawing text again at high zoom

| Field        | Value                                                             |
| ------------ | ----------------------------------------------------------------- |
| Status       | Desk research. Nothing here was tried in Luminos                  |
| Last updated | 2026-12-23, with a new search for open-source work                |
| Covers       | E13 (US-13.1) and its risk R1; the sharper scaling of E6 (US-6.3) |

## Question

Enlarged pixels make blurry letters. ZoomText and SuperNova show crisp ones at any
zoom. Can Luminos, with what the platforms let a normal application see, and
without ever showing a wrong word?

## Short answer

- **In part, it seems.** A Windows magnifier whose source appeared in October 2026
  draws text again from its font where the result matches the pixels on the screen, and
  leaves the rest to a scaling filter [1]. US-13.1 asks for just that. By its author's
  tests it redraws about 60% of the words; we have not run it. It has no licence, so we
  cannot use its code.
- **We found nothing for Linux or macOS** that does this in the magnified view.
- **Sharper scaling is available now.** Two open-source zooms rebuild the edges of
  letters from the pixels in a shader: KDE's, since Plasma 6.7 (June 2026) [2], and an
  extension for GNOME 50 (November 2026) [3]. Both are GPL-2.0-or-later, so a GPLv3
  program may use them. They need no accessibility interface and work on all text.
- **So the order changes.** Build the shader first, in E6. Then let the E13 spike
  measure how much a redraw adds to it. It may not be worth its cost.

## How the commercial products behave

We found no explanation by either maker of how its product gets at the text. The
manuals tell what it can and cannot do:

|                   | ZoomText xFont [4]                                                                    | SuperNova True Fonts [5]                                                                    |
| ----------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Where it fails    | "missing or corrupted text" in some applications                                      | The Windows 10 Start menu and the pages of Chrome and Firefox get ordinary smoothing (2020) |
| What it does then | "Geometric Smoothing", an edge filter, "in places where xFont magnification can't go" | "Standard" font smoothing and sharpening                                                    |
| User control      | On and off by shortcut; a list of excluded applications, partly filled in advance     | None, Standard or True Fonts, by shortcut                                                   |
| Not covered       | Text in pictures, logos and icons [6]                                                 | Unequal horizontal and vertical zoom                                                        |

Both need a good filter underneath and a way to turn the redraw off, and ZoomText
needs exceptions per application. Luminos should plan for all three.

## Open source on 2026-12-23

| Project                            | Platform, licence          | What it does                                                                                      |
| ---------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------- |
| AGL Access Works Magnifier [1]     | Windows; **no licence**    | Redraws text from its font, checked against the pixels. Never released                            |
| KWin zoom, Plasma 6.7 [2]          | Linux; GPL-2.0-or-later    | xBRZ shader: guesses shapes from pixel patterns. On by default, can be turned off                 |
| Scroll Zoom [3]                    | GNOME 50; GPL-2.0-or-later | Shader that reads grey edge pixels as "how much of this pixel is letter" and draws the edge again |
| Louper [7]                         | Linux; GPLv3               | Shows selected text large in its own window, in a real font                                       |
| NVDA's magnifier, since 2026.2 [8] | Windows; GPL               | Full-screen zoom. Its guide says nothing about sharper text                                       |

The search covered GitHub's `magnifier` topic and the web, in English. Small projects
can be missing from it.

## Ways to do it

### A. Ask the accessibility interface

Applications tell assistive technology their text, its font and its position. With
all three, a letter can be drawn at the magnified size.

| Source                    | Font name and size                 | Position of characters                                    | Known gaps                                                              |
| ------------------------- | ---------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------- |
| GTK 4 [9]                 | Yes                                | Yes, relative to the window, not to the screen            | Single-line entries refuse to give positions                            |
| Qt 6 widgets [10]         | Multi-line text widgets only       | In text fields                                            | Line edits have no font data; labels offer no text interface            |
| Firefox, LibreOffice [11] | Yes                                | Not checked                                               |                                                                         |
| Chromium, Electron [12]   | Yes                                | Yes, but counted from the page's corner, not the window's | No data until a client asks in a way Chromium takes for a screen reader |
| macOS [13]                | Yes, by the interface's definition | Rectangle for a range of text                             | Coverage per application unknown                                        |
| Windows [14]              | Yes                                | Rectangles for a range of text, one per line              | Coverage per application unknown                                        |
| OpenBSD                   | —                                  | —                                                         | Not looked into; plan without it                                        |

The Linux rows come from reading the toolkits' source, not from running them. We found
no interface that reports hinting, kerning, letter spacing, the substitute font used
for a missing character, or whether another window covers the text. A web font has a
name but no installed file. Answers can also arrive after a scroll has moved the pixels.

### B. Read the pixels

Recognise the text, guess the font, draw it. It works everywhere, including pictures,
but recognition makes mistakes, and a crisp wrong letter is worse than a blurry right
one.

### C. Both, checked against the screen

Take text from A, or from B where A has nothing. Draw it at normal size, compare
it with the captured pixels, and use it only where the two agree. Text that moves or
changes falls back to the filter until it has been checked again.

This is what the Windows project does [1]. Its published scores, on scenes its author
made and we have not run:

| Scenes             | Words | Drawn correctly | Wrong | Left to the filter, whole or in part |
| ------------------ | ----- | --------------- | ----- | ------------------------------------ |
| All 24             | 2,496 | 1,486 (59.5%)   | 2     | 1,008                                |
| Look-alike letters | 288   | 62 (21.5%)      | 0     | 226                                  |
| Text over a photo  | 80    | 1 (1.3%)        | 0     | 79                                   |

Checking recognised text took 0.15 to 3.7 s per scene, so it runs beside the
frames, never in them. The two wrong words show that "never wrong" needs a strict
threshold even with a check.

### D. Rebuild edges in the shader

Letters are drawn with grey edge pixels, and each grey says how much of the pixel the
letter covers. A shader can turn that back into an edge and draw it sharp at any zoom.
Its author measured the GNOME extension at 140 to 144 frames per second at 2560x1440
[3]; a tester of KDE's filter called its GPU use "relatively high" [2]. Neither was
measured on an integrated GPU.

It cannot put a wrong word on the screen, but it can distort a letter: KDE describes
its filter as better contrast "at the cost of font accuracy". Coloured (subpixel)
smoothing defeats the GNOME one, which then falls back to softer scaling.

### Weighed and put aside

| Idea                                      | Why not                                                                                                                                                               |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signed distance fields                    | A good way to store letters whose outline is known, and to draw them at any size [15]. They add nothing to a captured image. An option for the glyph cache in A or C. |
| Learned super-resolution                  | Can invent detail; published work on text reports "hallucinated textures" [16]. That breaks US-13.1.2.                                                                |
| Asking applications to draw larger        | Only a Wayland compositor can. KDE's developers doubted it even there: applications may ignore the scale, lay the page out differently, or overload the GPU [2].      |
| Hooking the drawing calls of applications | Needs code inside other programs. Against SEC-03, and fragile.                                                                                                        |
| A separate reading window                 | Easy and reliable: Louper, and Hover Text on macOS [17]. Not what US-13.1 asks, but a cheap addition once E11 can fetch the text at the pointer.                      |

## Feasibility per platform

| Platform      | Edges in the shader (D) | Redraw with a check (C)                                                                                              |
| ------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Linux X11     | Yes                     | Likely for documents and web pages, doubtful for Qt labels and menus. Window positions can be asked of the X server. |
| Linux Wayland | Yes                     | Harder: no application knows where its window is on the screen, so the text has to be found in the pixels.           |
| macOS         | Yes                     | The interface looks the most complete. Untested.                                                                     |
| Windows       | Yes                     | Shown to work in part [1].                                                                                           |
| OpenBSD       | Yes                     | From pixels only.                                                                                                    |

## Risks

1. **Wrong text**: the one failure US-13.1.2 forbids. Only a check against the pixels
   guards against it.
2. **A patchwork.** Crisp and filtered words side by side, changing while the page
   scrolls, may read worse than an even picture. Only users can judge that.
3. **Uneven coverage** across applications, which looks like a defect (R8).
4. **Time per frame.** Glyphs must be cached and checks made off the main thread, which
   already does all the capturing and drawing ([event-loop.md](event-loop.md)).
5. **Private text in memory** (SEC-01): nothing read this way may reach a log.
6. **Effort.** The first plan allowed five weeks. Nothing we found supports that.

## Questions for the E13 spike

Two weeks, on Linux X11, after E6 has shipped its shader and E7 its accessibility
connection:

1. How much better is a redraw than the E6 shader at 4x, 8x and 16x? Ask people with
   low vision, with both pictures side by side. **If the difference is small, stop.**
2. For ten common applications, what share of the visible words comes with font, size
   and a usable position?
3. Does FreeType, with the system's settings, reproduce their pixels closely enough to
   check against? In which toolkits does it not?
4. With a check strict enough for no wrong word in the test set, how much is still
   redrawn?
5. How long after a scroll is the text right again, and how does the change look?
6. Does the frame rate stay at 30 or more on the reference hardware (US-13.1.3)?
7. Which of this carries over to Wayland and macOS?

Go on if at least half of the words in five of the ten applications are redrawn, none
of them wrong. These numbers are a proposal, to be settled when the spike is planned.

## What it means for Luminos

- **E6:** build an edge-rebuilding shader for US-6.3 and compare it with bicubic. Start
  from the two GPL ones, keeping their copyright notices. Today's choice is bilinear or
  bicubic, in a single pass ([shaders](../../crates/luminos-gpu/src/shaders/mod.rs)).
- **E7:** the `FocusTracker` interface has no text, fonts or character positions, and no
  implementation. The pinned `atspi` crate can ask for all three.
- **E13:** plan C on top of D, with a switch and exceptions per application. Do not
  read the unlicensed project's source while writing ours.

## Sources

Read on 2026-12-23 unless dated.

1. [AGLAccess-Works/magnifier](https://github.com/AGLAccess-Works/magnifier), 2026-10-25: README, CREDITS (licence), `tests/text/baseline-scores.tsv`
2. [KDE bug 509770](https://bugs.kde.org/show_bug.cgi?id=509770), [shader](https://github.com/KDE/kwin/blob/master/src/plugins/zoom/shaders/upscaler.frag), [Plasma 6.7](https://kde.org/announcements/plasma/6/6.7.0/), 2026-06-16
3. [nwmetcal/gnome-scroll-zoom](https://github.com/nwmetcal/gnome-scroll-zoom), decision 0004, 2026-11-10
4. [ZoomText 2018 User Guide](https://d1da7yrcucvk6m.cloudfront.net/sites/428/media/205335_ZoomText_2018_User_Guide_English_UK.pdf), pages 3 and 118 to 121
5. [SuperNova 19 manual](https://www.oit.va.gov/Services/TRM/files/US_English_SnovaMagScrReader_Man.pdf), 2020-01-16, pages 217 to 220
6. [AFB AccessWorld review of ZoomText 9](https://afb.org/aw/7/2/14524)
7. [Louper](https://www.linuxlinks.com/louper-text-magnification-utility/), 2026-12-19
8. [NVDA 2026.2](https://www.nvaccess.org/post/nvda-2026-2/), 2026-08-31
9. GTK, [gtkatspitext.c](https://github.com/GNOME/gtk/blob/main/gtk/a11y/gtkatspitext.c) and [gtkpango.c](https://github.com/GNOME/gtk/blob/main/gtk/gtkpango.c)
10. Qt, [atspiadaptor.cpp](https://github.com/qt/qtbase/blob/dev/src/gui/accessible/linux/atspiadaptor.cpp) and [simplewidgets.cpp](https://github.com/qt/qtbase/blob/dev/src/widgets/accessible/simplewidgets.cpp)
11. Firefox, [TextAttrs.cpp](https://github.com/mozilla-firefox/firefox/blob/main/accessible/base/TextAttrs.cpp); LibreOffice, [atktextattributes.cxx](https://github.com/LibreOffice/core/blob/master/vcl/unx/gtk3/a11y/atktextattributes.cxx)
12. Chromium, [ax_platform_node_auralinux.cc](https://github.com/chromium/chromium/blob/main/ui/accessibility/platform/ax_platform_node_auralinux.cc)
13. Apple, `AXTextAttributedString.h`, [macOS 11.3 SDK copy](https://github.com/phracker/MacOSX-SDKs)
14. Microsoft, [text attributes](https://learn.microsoft.com/en-us/windows/win32/winauto/uiauto-textattribute-ids) and [GetBoundingRectangles](https://learn.microsoft.com/en-us/windows/win32/api/uiautomationclient/nf-uiautomationclient-iuiautomationtextrange-getboundingrectangles)
15. C. Green, Valve, [Improved Alpha-Tested Magnification](https://steamcdn-a.akamaihd.net/apps/valve/2007/SIGGRAPH2007_AlphaTestedMagnification.pdf), 2007
16. [TextSR](https://arxiv.org/abs/2505.23119), 2025
17. Apple, [Hover Text](https://support.apple.com/guide/mac-help/view-a-larger-version-of-colors-or-text-mchlb203bc78/mac)
