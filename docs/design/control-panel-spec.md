# Control panel: the design

| Field        | Value                                                                                                                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Last updated | 2026-12-30                                                                                                                                                                               |
| Covers       | How the control panel looks and behaves, for every epic that adds to it                                                                                                                  |
| Status       | The north star, approved by the owner on 2026-12-24 and, with a new ribbon and layout, on 2026-12-30. What is built, and how it works inside, is in [control-panel.md](control-panel.md) |

The control panel has a ribbon on top and a page below it. This document says how both
look and behave. Follow it when you build or change the panel. Where the code differs,
the code is behind; where this document is wrong, change it here first.

The tab “Magnification” follows settled requirements. The other tabs are a first layout,
and each is checked again when its epic starts. Sizes are for normal text size, where 1
rem is 16 px. Names in square brackets are placeholders.

![The control panel in light mode: tab row, ribbon, a message about settings that cannot be saved, and the page of the docked view](control-panel-spec/light.png)

## 1. Rules that decide the rest

1. The ribbon holds what people change often. The page below holds the settings of what
   they chose in the ribbon.
2. Every change works at once. There is no OK, Apply or Save.
3. Nothing is hidden, cut off or shrunk to save space. What does not fit goes to a new
   row.
4. Choosing something never moves its neighbours.
5. What is chosen is never shown by colour alone. It also gets heavier text, and a border or
   a filled background. What is not chosen never looks filled.
6. A tab or a button appears when it works, not before.
7. The layout balances itself. It is made of flex boxes that share the width and wrap, with
   sizes in rem (§10).

## 2. Parts of the window

Three bands from top to bottom: the tab row, the ribbon and the page.

![The control panel in dark mode with its parts numbered from 1 to 13](control-panel-spec/parts.png)

| No. | Part        | What it does                                                                                                                                                 |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Title bar   | Drawn by the desktop, not by us. The title is “Luminos”.                                                                                                     |
| 2   | Mark        | Decoration. It is not a button.                                                                                                                              |
| 3   | Tabs        | Choose what the ribbon and the page show. One tab is always chosen.                                                                                          |
| 4   | Main switch | Turns magnification on and off. It is visible on every tab.                                                                                                  |
| 5   | Fold button | Hides or shows the ribbon. The tabs stay.                                                                                                                    |
| 6   | Ribbon      | The commands of the chosen tab, in groups.                                                                                                                   |
| 7   | Group       | Controls that belong together. Groups share the width of the ribbon. A line from top to bottom separates them.                                               |
| 8   | Group name  | Below its controls, in the middle.                                                                                                                           |
| 9   | Page        | Scrolls when it is longer than the room below the ribbon. Messages appear at its top.                                                                        |
| 10  | Card        | One topic of the page. Cards share the width, two in a row when there is room.                                                                               |
| 11  | Picture     | The user’s screen, with the magnified part filled in. It follows every setting at once and keeps the true proportions of the screen, the strip and the lens. |
| 12  | Settings    | Only those of the chosen view.                                                                                                                               |
| 13  | Shortcuts   | The keys that work in every application, with the keys that are built in, and from E7 those the user has set.                                                |

### What makes it a ribbon

- Commands are large: an icon with the name below it. They have no border until they are chosen,
  so that a row of them reads as one group.
- The groups fill the ribbon from side to side, and so do the lines between them.
- The chosen tab and the ribbon have one background and touch.
- As long as the groups of every tab fit one row, all ribbons have the same height, and the page does
  not jump. In a narrow window a tab with wider groups has a higher ribbon.

Microsoft advises [three to five commands for most groups](https://learn.microsoft.com/en-us/windows/win32/uxguide/cmd-ribbons)
and doubts that a ribbon is worth its weight for a few commands (page of 2025-04-15, read on
2026-12-30). Ours starts with few, because a command appears only when it works, and grows with
the epics. Until then the groups spread over the width and leave no empty corner.

## 3. Sizes

Every size is in rem, so that it grows with the text; px are for normal text. A width is a
limit or a wish, not a fixed measure: §10 says how the parts share the room.

| Part             | px        | rem          | Notes                                                                                                                                                     |
| ---------------- | --------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Window           | 960 × 560 | 60 × 35      | When it first opens, times the text size of the system: 1200 × 700 at 125%. Never larger than the screen. At least 480 × 480 px, times the same.          |
| Tab row          | 56 high   | 3.5          | 8 px above the tabs, 16 px at the sides, 10 px between mark, tabs, switch and fold button.                                                                |
| Tab              | 48 high   | 3            | As wide as its bold text plus 16 px on each side. Top corners 8 px.                                                                                       |
| Chosen tab       | 3 line    | 0.1875       | Accent line inside its top edge.                                                                                                                          |
| Ribbon           | 136 high  | 8.5          | With one row of groups. A 1 px line below it.                                                                                                             |
| Group            | 136 high  | 8.5          | At least as wide as its controls. 10 px above, 12 px at the sides, 8 px below. 94 px for controls, 4 px gap, 20 px for the name. A 1 px line to the next. |
| Round button     | 44 × 44   | 2.75 × 2.75  | For close and fold. Corners 8 px.                                                                                                                         |
| Zoom step        | 56 × 44   | 3.5 × 2.75   | At least. Four in a row, 6 px apart, sharing the width of the group.                                                                                      |
| Large button     | 92 × 94   | 5.75 × 5.875 | At least. It grows with its text. 4 px apart. Icon 32 px, picture of a view 54 px wide, 8 px above the text.                                              |
| Slider           | 128 × 44  | 8 × 2.75     | At least. It takes the free width, in the ribbon and on the page. Groove 8 px, handle 26 px.                                                              |
| Main switch      | 60 × 32   | 3.75 × 2     | The word On or Off stands before it, 12 px away. The whole is 44 px high.                                                                                 |
| Page             | 16        | 1            | Space around it, and between messages and cards.                                                                                                          |
| Card             | 416 wide  | 26           | Below that it goes to a row of its own. 20 px above and below, 24 px at the sides. Corners 12 px, a 1 px line around it.                                  |
| Picture          | 176 high  | 11           | At most, and at least 192 px wide if there is room. The shape is that of the user’s screen. 28 px to the settings.                                        |
| Row of a setting | 44 high   | 2.75         | Name 62 px, control, value 78 px, with 12 px between them. 8 px between rows. The name column grows with the longest name.                                |
| Content          | 1552 wide | 97           | At most. On a wider window tab row, groups and cards stay in the middle, with the same edges.                                                             |
| Row in a list    | 52 high   | 3.25         | At least. 16 px at the sides.                                                                                                                             |

## 4. Colours

The panel follows the system’s dark or light mode. There is no switch of our own. Use
the token names in code, never the values.

| Token              | Dark      | Light     | Used for                                                                |
| ------------------ | --------- | --------- | ----------------------------------------------------------------------- |
| `--surface-page`   | `#12161b` | `#f3f5f7` | Page behind the cards                                                   |
| `--surface-tabs`   | `#0c1014` | `#e6ebef` | Tab row                                                                 |
| `--surface-raised` | `#1b2128` | `#ffffff` | Ribbon, chosen tab, cards, buttons                                      |
| `--line`           | `#323d49` | `#d0d8df` | Lines around cards and between rows                                     |
| `--text`           | `#f2f5f8` | `#12181f` | Text, icons, focus outline                                              |
| `--text-quiet`     | `#b2bdc9` | `#4a5663` | Group names, hints, other tabs                                          |
| `--control-line`   | `#8a97a6` | `#76828f` | Borders of controls; lines of the ribbon; text of what is not available |
| `--groove`         | `#667585` | `#84909c` | Empty part of a slider                                                  |
| `--accent`         | `#7cc4f0` | `#0b5a8f` | Chosen, on, filled part of a slider                                     |
| `--on-accent`      | `#0d1319` | `#ffffff` | Text on the accent                                                      |
| `--accent-soft`    | `#1d3547` | `#d5e7f4` | Behind a chosen large button or list row                                |
| `--problem`        | `#ff9b9b` | `#a01c26` | Border and icon of a problem                                            |
| `--problem-soft`   | `#3a1f24` | `#fbe6e7` | Behind a problem                                                        |

### Contrast

| Pair                                  | Needed  | Dark     | Light    |
| ------------------------------------- | ------- | -------- | -------- |
| Text on page                          | 4.5 : 1 | 16.6 : 1 | 16.3 : 1 |
| Text on ribbon and card               | 4.5 : 1 | 14.8 : 1 | 17.9 : 1 |
| Quiet text on tab row                 | 4.5 : 1 | 10.0 : 1 | 6.2 : 1  |
| Quiet text on ribbon and card         | 4.5 : 1 | 8.5 : 1  | 7.5 : 1  |
| Text on the accent                    | 4.5 : 1 | 9.8 : 1  | 7.3 : 1  |
| Text on a chosen large button         | 4.5 : 1 | 11.6 : 1 | 14.1 : 1 |
| Text in a problem                     | 4.5 : 1 | 13.7 : 1 | 14.9 : 1 |
| Border of a control on ribbon or card | 3 : 1   | 5.5 : 1  | 3.9 : 1  |
| Accent on ribbon and card             | 3 : 1   | 8.5 : 1  | 7.3 : 1  |
| Groove on ribbon and card             | 3 : 1   | 3.4 : 1  | 3.3 : 1  |
| Problem border on page                | 3 : 1   | 9.0 : 1  | 7.1 : 1  |

Needed by WCAG 2.2 AA (A11Y-01.1). The filled part of a slider and its handle show the
value; the groove shows where the slider ends.

### More contrast and high-contrast mode

When the system asks for more contrast:

- `--line` becomes `--control-line`.
- `--text-quiet` becomes `--text`.
- Borders of controls are 2 px, the focus outline is 4 px.
- Large buttons have a border also when they are not chosen.

In high-contrast mode (forced colours):

- The system’s colours replace ours: Canvas, CanvasText, ButtonBorder, GrayText.
- What is chosen or on uses Highlight and HighlightText.
- The slider and the switch are drawn with backgrounds, which this mode removes. They
  keep them through `forced-color-adjust: none` and use the system’s colours by name.

## 5. Type, icons and spacing

One font in two weights. Nothing is smaller than 15 px.

| Text                       | px  | rem    | Weight                         | Line height   |
| -------------------------- | --- | ------ | ------------------------------ | ------------- |
| Zoom value                 | 32  | 2      | 600                            | 1             |
| Page heading               | 28  | 1.75   | 600                            | 1.2           |
| Section heading            | 19  | 1.1875 | 600                            | 1.3           |
| Message title, main switch | 18  | 1.125  | 600                            | 1.4           |
| Body, tabs, values         | 17  | 1.0625 | 400; chosen tab and values 600 | 1.4           |
| Buttons with a picture     | 16  | 1      | 400; chosen 600                | 1.2           |
| Group names, keys          | 15  | 0.9375 | 400; keys 600                  | 20 px; keys 1 |

### Font

- IBM Plex Sans 400 and 600, from the package `@fontsource/ibm-plex-sans` 5.3.1 of 6
  December 2026. Its licence, OFL 1.1, allows shipping it with the app.
- The files are part of the app. The panel has no network access (SEC-04).
- Numbers that change use figures of equal width (`tabular-nums`), so that they do not
  jump.
- If the font is missing, `system-ui` takes its place.
- Vite turns small files into `data:` addresses, which our security policy blocks. Turn
  that off for fonts.

### Icons

![The icons with their meaning, among them zoom out, zoom in, quit, keep in the tray and restore; in the last row the pictures of the three views as outlines, and the lens once more as it looks when it is chosen, with its middle filled](control-panel-spec/icons.png)

- Drawn as inline SVG on a 24 px square, line 1.8 px, round ends, in the colour of the
  text.
- Outlines, never filled areas. A filled icon looks switched on. Only the picture of the chosen
  view or edge has its magnified part filled.
- An icon of the ribbon takes the accent colour when its button is chosen or on.
- 32 px above a text, 24 px inside a round button, 28 px in a message.
- An icon always comes with a word. The exceptions are fold and close, which have a name for
  the screen reader. Tabs have no icon.
- The pictures of the views are 44 × 30 px, drawn 54 px wide in the ribbon and 30 px
  wide on the page.

### Spacing

Gaps and padding are 4, 6, 8, 10, 12, 16, 20, 24 or 28 px, nothing else, in rem. Corners are 5
px for keys, 8 px for controls and tabs, 10 px for the picture, and 12 px for cards and
messages.

## 6. Controls and their states

Real HTML controls first: buttons, radio buttons, range inputs. The drawing sits on top
of them.

![Every control in its states: normal, pointer over, keyboard focus, pressed, chosen or on, not available](control-panel-spec/controls.png)

How the user sees what is chosen or on:

| Control                                                       | Not chosen, off                                                    | Chosen, on                                                                                                               |
| ------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Large button that holds a state: view, closing choice, on/off | Outlined icon and normal text in the colour of the text, no border | 2 px border and icon in the accent colour, `--accent-soft` behind it, bold text. In a view, the magnified part is filled |
| Zoom step; choice on the page                                 | Border of a control, normal text                                   | Filled with the accent colour, bold text                                                                                 |
| Tab                                                           | Quiet text on the tab row                                          | Bold text on the background of the ribbon, accent line on top                                                            |
| Main switch                                                   | The word “Off”, knob at the start, grey                            | The word “On”, knob at the end, filled with the accent colour                                                            |

A command such as “Zoom in” or “Restore defaults” holds no state and never looks chosen.

- Every control is at least 44 × 44 px to click or touch.
- Focus is a 3 px line in the colour of the text, 2 px away from the control. It shows
  for the keyboard only.
- Pointer over shows the border in the accent colour, or changes the background of a row in a
  list, never the size.
- A control that is not available has a dashed border. It stays reachable with Tab and
  tells the screen reader why: “Zoom in, not available, this is the highest zoom”. Use
  `aria-disabled`, not `disabled`, or the focus is lost.
- A button keeps the width of its bold text, so nothing moves when it is chosen.
- A value next to a slider is text, not a field to type in.
- No control works on hover alone, and no text is only in a tooltip.

## 7. Tabs

A tab appears with the first epic that puts something on it.

| Tab               | Arrives with              |
| ----------------- | ------------------------- |
| Magnification     | E5                        |
| General           | E5, grows with E9 and E16 |
| Shortcuts         | E7                        |
| Colours & pointer | E6                        |
| Speech            | E10, E11                  |

Their order in the tab row is Magnification, Shortcuts, Colours & pointer, Speech, General.

The pictures of Shortcuts, Colours & pointer and Speech are older than the ribbon of
2026-12-30. They show what is on the tab; sections 2 to 6 say how it looks.

### 7.1 Magnification

The first tab, and the one that is open when Luminos starts. While full screen is the
only view that works, the group “Magnified view” is not shown.

![The Magnification tab with the lens chosen: groups for zoom, zoom steps and the magnified view; below, a card with the settings of the lens and one with the shortcuts](control-panel-spec/tab-magnification.png)

In the ribbon:

| Control           | Values                                | What it does                                                                                        | Setting      |
| ----------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------ |
| Zoom out, Zoom in | The next step down or up              | The same as the shortcuts. Not available at 1.5x and at 20x.                                        | `zoom_level` |
| Zoom slider       | 1.5x to 20x, by 0.5                   | The magnified picture follows while the handle moves (US-4.1.1).                                    | `zoom_level` |
| Zoom steps        | 1.5x, 2x, 3x, 4.5x, 7x, 10x, 15x, 20x | Goes straight to that zoom. One is chosen only when the zoom is exactly that value.                 | `zoom_level` |
| Magnified view    | Full screen, Lens, Docked             | Changes the view and the page below. Each view keeps its own settings, and the zoom stays (US-5.3). | `mode`       |

On the page:

| Control      | Values                                                                      | What it does                                                                                                    | Setting               |
| ------------ | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------- |
| Full screen  | Nothing to set                                                              | The text says so: “The whole screen is magnified and moves with the pointer. There is nothing else to set.”     |                       |
| Lens: Shape  | Rectangle, Ellipse. Default: Rectangle                                      | Both have a smooth edge (US-5.2).                                                                               | `lens_shape`          |
| Lens: Width  | 200 to 1600 px, by 50. Default: 600                                         | Never wider than the screen.                                                                                    | `lens_width`          |
| Lens: Height | 100 to 900 px, by 50. Default: 300                                          | Never higher than the screen.                                                                                   | `lens_height`         |
| Docked: Edge | Top, Bottom, Left, Right. Default: Top                                      | The strip moves at once (US-5.1).                                                                               | `docked_edge`         |
| Docked: Size | 10 to 90%, by 5. Default: 35%                                               | Height of the strip at the top and bottom, width at the sides.                                                  | `docked_size_percent` |
| Follow       | Pointer, Keyboard focus, Text cursor, Whatever moved last. Default: Pointer | From E7, for every view (US-7.1). Until then it is not shown.                                                   | `tracking_mode`       |
| Shortcuts    | On and off, Zoom in, Back to 2x, Zoom out                                   | Text only. It shows the keys that are built in, and from E7 the user’s own. An action without keys is left out. | `keybindings`         |

### 7.2 Shortcuts

Arrives with E7 (US-7.2). Choose an action on the page, then use the buttons in the ribbon.

![The Shortcuts tab while it waits for new keys: the chosen row says “Press the new keys”, and a line below the list says that Ctrl + Alt + 8 is taken](control-panel-spec/tab-shortcuts.png)

1. The user chooses a row. “Change keys” belongs to it.
2. They press “Change keys”. The row says “Press the new keys”, and the button turns
   into “Cancel”.
3. They press the keys. The first combination that is allowed counts, and it works at
   once.
4. Escape or “Cancel” ends the waiting and changes nothing. Tab still moves to the next
   control and ends it too.

| Case                  | Text below the list                                                                 | Then                       |
| --------------------- | ----------------------------------------------------------------------------------- | -------------------------- |
| Keys changed          | “Zoom in” is now Ctrl + Alt + Up.                                                   | The row shows the new keys |
| Taken by Luminos      | Ctrl + Alt + 8 already belongs to “Turn magnification on or off”. Press other keys. | Still waiting              |
| Taken by the desktop  | Your desktop uses Ctrl + Alt + T already. Press other keys.                         | Still waiting              |
| No Ctrl, Alt or Super | Hold Ctrl, Alt or Super together with another key.                                  | Still waiting              |
| Insert or Caps Lock   | Screen readers need this key. Press other keys.                                     | Still waiting              |
| Removed               | “Zoom in” has no shortcut now.                                                      | The row shows “None”       |
| Defaults restored     | All shortcuts are back to the defaults.                                             | Asks first, see below      |

- Restore defaults asks on the page: “Put all shortcuts back to the defaults? Your own
  keys are lost.” with the buttons “Restore” and “Cancel”. The focus goes to “Cancel”.
- The list holds every action that works: on or off, zoom in, zoom out, back to 2x, next
  view (E5), find the pointer (E6), choose what to follow (E7), read here, read
  selection, stop (E11).
- The names of keys are those on the user’s keyboard: Super on Linux, Control and Option
  on a Mac.
- On Wayland the desktop may assign the keys itself. Then the list shows them and the
  buttons are not available; the text says where to change them (E8).

### 7.3 Colours & pointer

Arrives with E6 (US-6.1 to US-6.3).

![The Colours & pointer tab: seven colour buttons and three pointer buttons; below, sliders for brightness, contrast, pointer size and halo](control-panel-spec/tab-colours.png)

In the ribbon:

| Control        | Values                                                                                                 | What it does                                                                                       | Setting              |
| -------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | -------------------- |
| Colours        | None, Inverted, Inverted with pictures kept, Greyscale, White on black, Yellow on blue, Green on black | Works on the whole magnified view and on nothing else (US-6.1). Each button wears its own colours. | `filter_type`        |
| Larger pointer | On, off                                                                                                | Turns the size on the page on or off.                                                              | `enlarged_cursor`    |
| Crosshairs     | On, off                                                                                                | Two lines through the pointer, across the view.                                                    | `crosshairs_enabled` |
| Halo           | On, off                                                                                                | A ring around the pointer.                                                                         | `halo_enabled`       |

On the page:

| Control      | Values                                 | What it does                                                      | Setting                              |
| ------------ | -------------------------------------- | ----------------------------------------------------------------- | ------------------------------------ |
| Brightness   | −100% to 100%, by 5. Default: 0%       | With every filter, also with “None”.                              | `brightness`, −1 to 1                |
| Contrast     | 0% to 300%, by 10. Default: 100%       | As above.                                                         | `contrast`, 0 to 3                   |
| Letters      | Smooth, Sharper. Default: Smooth       | How enlarged letters are drawn (US-6.3).                          | `interpolation`                      |
| Pointer size | 1x to 4x, by 0.5                       | Shown while “Larger” is on.                                       | `cursor_scale`                       |
| Crosshairs   | 1 to 10 px. Default: 2                 | Thickness and colour. Shown while they are on.                    | `crosshair_width`, `crosshair_color` |
| Halo         | 10 to 200 px, by 10. Default: 50       | Size and colour. Shown while it is on.                            | `halo_radius`, `halo_color`          |
| Colour lists | Yellow, Red, Green, Blue, White, Black | By name, not from a colour wheel. Each line shows its colour too. |                                      |

What E6 has to look out for:

- The panel is magnified and filtered as well. With a filter on, the buttons no longer
  show true colours. So each carries its name, and the chosen one has a thick outline
  and bold text.
- The settings know no colour pairs yet: `filter_type` has only “HighContrast” and
  “Custom”. E6 adds the three pairs.
- The engine reads `interpolation` only when it starts. It has to change at once.

### 7.4 Speech

Arrives with E10 and E11 (US-10.1, US-11.1 to US-11.5).

![The Speech tab: buttons to read here, read the selection and stop, the choice of a voice, sliders for speed and volume; below, the list of voices](control-panel-spec/tab-speech.png)

In the ribbon:

| Control   | Values                              | What it does                                                  | Setting                 |
| --------- | ----------------------------------- | ------------------------------------------------------------- | ----------------------- |
| Read here |                                     | Reads the text where the view is (US-11.1).                   | Action `ReadWhatISee`   |
| Selection |                                     | Reads the selected text of any application (US-11.2).         | Action `ReadSelection`  |
| Stop      |                                     | Stops at once (US-11.3). Not available while nothing is read. | Action `StopSpeech`     |
| Voice     | Installed voices only               | The page has the others.                                      | `voice_id`              |
| Try it    |                                     | Speaks one sample sentence with this voice, speed and volume. |                         |
| Speed     | 0.5x to 3.0x, by 0.1. Default: 1.0x | Changes while listening.                                      | `speech_rate`           |
| Volume    | 0 to 100%, by 5. Default: 100%      | Changes while listening.                                      | `speech_volume`, 0 to 1 |

On the page:

| Part              | What it shows                                                                                                              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| State             | One line: “Ready”, “Loading the voice…”, “Speaking” or “Speech does not work:” with the reason and what to do (US-11.5.4). |
| List of voices    | Name, language and size. The suggested voice comes first (US-10.1.5).                                                      |
| Before a download | Where it comes from and how large it is. Nothing is downloaded before the user says so (SEC-02.2).                         |
| Download          | Progress in percent and “Cancel”. The file is checked before it is used (SEC-07.2).                                        |
| No voice yet      | The system’s own voice speaks. If there is none, the page says so and offers the suggested one.                            |

### 7.5 General

Starts small with E5 and grows with E9 and E16.

![The General tab: groups for profiles, for what happens at login, for closing this window, where “Quit Luminos” is chosen, and for the settings; below, a card that says what closing does and one about Luminos](control-panel-spec/tab-general.png)

In the ribbon:

| Control             | Values                                                | What it does                                                                                                         | Setting                  |
| ------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Profile             | Saved profiles                                        | Switches all settings at once (US-9.2).                                                                              | New in E9                |
| Save as             | A name of 1 to 40 characters                          | Asks for the name on the page. If the name exists already, the page says so before saving.                           | New in E9                |
| Delete              |                                                       | Asks first. Not available for the profile in use.                                                                    | New in E9                |
| Start Luminos       | On, off. Default: off                                 | At login (US-9.4).                                                                                                   | `start_on_login`         |
| Magnify             | On, off. Default: off                                 | Whether magnification is on after login. Not available while “Start Luminos” is off.                                 | New in E9                |
| Closing this window | Quit Luminos, Keep in the tray. Default: Quit Luminos | What closing the panel does (US-4.3.2).                                                                              | `minimize_to_tray`       |
| Restore defaults    |                                                       | Asks first: “Put all settings back to their defaults? Magnification stays as it is.” Buttons “Restore” and “Cancel”. | Command `reset_settings` |

On the page:

| Control             | Values                | What it does                                                                                                                                | Setting             |
| ------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Closing this window | Text only             | What the chosen way of closing means. With “Keep in the tray” the hint must stay: some desktops show no tray icon, and Luminos cannot tell. |                     |
| New versions (E9)   | On, off. Default: off | “Tell me when there is a new version.” Says which address it asks. Nothing installs itself (US-9.3).                                        | New in E9           |
| About               | Version, licence      | As text that can be copied. The panel cannot open links (SEC-04).                                                                           |                     |
| Diagnostics (E16)   | Frame times, system   | With a button “Copy”. It holds no screen content (US-16.6).                                                                                 | `get_frame_timings` |

## 8. Behaviour

| When                          | What happens                                                                                                                                                                 |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The panel opens               | The tab “Magnification”, with the ribbon open. The focus is on the chosen tab. Coming back from the tray, it is as the user left it.                                         |
| The settings are loading      | The page says “Loading settings…”. The tabs are visible, and the ribbon is empty at its normal height. The main switch appears with the settings. The window is never blank. |
| Loading fails                 | The panel shows the defaults, with a message.                                                                                                                                |
| The user changes something    | The control changes at once, then the magnified picture (NFR-07). The engine saves it within 100 ms (NFR-06).                                                                |
| The engine refuses a change   | The control goes back to the last value, and a message says so.                                                                                                              |
| A shortcut changes something  | The panel shows it at once (US-4.1.2). The focus stays where it is.                                                                                                          |
| The user moves a slider       | Until they let go, values from the engine are ignored. A late one would pull the handle back.                                                                                |
| The user chooses another view | The page below changes. Ribbon and focus stay.                                                                                                                               |
| Magnification is off          | Everything stays usable and counts when it is turned on again.                                                                                                               |
| The user folds the ribbon     | Only the tab row stays, and the page gets the room, both at once. Choosing a tab leaves it folded. At the next start it is open again.                                       |
| A question needs an answer    | It appears on the page, not in a window of its own. The focus goes to “Cancel”.                                                                                              |
| The focused control goes away | The focus moves to the heading of the page, never to nowhere.                                                                                                                |

### Scrolling

Tab row and ribbon stay in place while the page scrolls. In a low window everything scrolls
together, or the ribbon would leave the page no room: below 34 rem of height, and below 46 rem
when the window is also narrower than 40 rem, because the groups then need two rows.
Nothing scrolls sideways down to a width of 320 px, the least that WCAG asks for (1.4.10).

### Motion

| What moves               | How                        | With reduced motion |
| ------------------------ | -------------------------- | ------------------- |
| Ribbon folds and unfolds | At once                    | The same            |
| Knob of a switch         | Position, 120 ms, ease-out | At once             |
| Border under the pointer | Colour, 100 ms, linear     | At once             |
| Everything else          | Does not move              | The same            |

Nothing blinks, pulses or moves by itself (A11Y-06.2, A11Y-07.3).

### The weak spot of a ribbon

People who magnify the screen see only a part of it. A study of Office found that they
lose time moving back and forth between the ribbon and the text ([Lee, Ashok and
Ramakrishnan, ASSETS 2020](https://doi.org/10.1145/3373625.3418049)). So:

- On and off, zoom and view need the ribbon alone, never the page.
- All three also have shortcuts that work anywhere (A11Y-05).
- The settings of the chosen view start right below the ribbon.
- F6 jumps between tab row, ribbon and page. From E7 the magnified picture follows the
  focus there.
- What is used most comes first in the ribbon.

## 9. Messages

A message says what happened and what the user can do (A11Y-04.2). It appears at the top
of the page, above the cards.

![Two messages: a problem with a red border and a warning sign, and an information with a blue border and an i](control-panel-spec/messages.png)

- The first sentence is the title. The rest follows below it.
- The newest message is on top. All stay until the user dismisses them. Nothing
  disappears by itself.
- A message is not added twice. If the same thing happens again, the one on screen moves
  to the top and is read again.
- After dismissing, the focus goes to the next message, or else to the heading of the
  page.
- A message pushes the cards down. It never covers a control.
- Paths wrap. They are never cut.

| Kind        | Title                                                          | Text                                                                                                                                                                                    |
| ----------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Problem     | Luminos cannot save your settings                              | Your changes are lost when it quits. Check that the disk is not full and that you may write to [path].                                                                                  |
| Problem     | Your settings file was damaged                                 | All settings are back to their defaults, so please set them again. The old file is kept as [path].                                                                                      |
| Problem     | Some settings could not be read and are back to their defaults | The others are as you left them. Please check your settings. The old file is kept as [path].                                                                                            |
| Problem     | Luminos cannot read its settings file, [path]                  | It uses the default settings, and your changes are lost when it quits. Check that it is an ordinary, small file that you may read, or move it somewhere else. Then start Luminos again. |
| Problem     | Luminos found no home folder to keep your settings in          | It uses the default settings, and your changes are lost when it quits. Check that HOME names your home folder, then start Luminos again.                                                |
| Problem     | Luminos cannot tell whether your settings are saved            |                                                                                                                                                                                         |
| Problem     | Luminos could not load your settings                           | It shows the defaults. Start Luminos again to get your settings back.                                                                                                                   |
| Problem     | The zoom level could not be changed                            | It is still [zoom]. Try again. If that does not help, start Luminos again.                                                                                                              |
| Problem     | The view could not be changed                                  | It is still [view]. Try again. If that does not help, start Luminos again.                                                                                                              |
| Problem     | Magnification could not be turned [on or off]                  | It is still [off or on]. Try again. If that does not help, start Luminos again.                                                                                                         |
| Problem     | This setting could not be changed                              | Closing this window still [quits Luminos, or keeps it running in the tray]. Try again. If that does not help, start Luminos again.                                                      |
| Problem     | The settings could not be put back                             | They are as they were. Try again. If that does not help, start Luminos again.                                                                                                           |
| Information | All settings are back to their defaults                        |                                                                                                                                                                                         |
| Information | Your settings are saved again                                  |                                                                                                                                                                                         |

When the damaged file could not be copied, the last sentence is: “The damaged file could
not be copied, so Luminos leaves it alone, and your changes are lost when it quits. Move
[path] somewhere else, then start Luminos again.”

### Words

- Sentence case everywhere: “Zoom level”, not “Zoom Level”.
- “View” for full screen, lens and docked; “zoom” for how large; “step” for the eight
  fixed values.
- The value always has one decimal, “3.0x”. The step buttons have only what they need,
  “3x” and “4.5x”.
- Sizes in px or %, with a space before px and none before %.
- Buttons say what they do: “Restore”, not “Yes” or “OK”.
- Names have at most 24 characters, so that they fit a button on two lines.

## 10. Small windows and large text

A small window, 400% zoom and very large system text are the same case: less room for
the same controls. Nothing is left out (A11Y-01.4).

![Left, a window 560 px wide: the switch above the tabs, one group per row. Right, 341 px wide as at 400% zoom: the same, with the slider below its buttons and the settings below the picture](control-panel-spec/small-windows.png)

No list of window sizes decides the layout. Every row is a flex box that wraps, and the content
decides when:

- **Parts share the width.** Groups of the ribbon, zoom steps, cards, picture and settings grow
  until the row is full. A part that would get less than its smallest width goes to a new row and
  shares that one.
- **Switch and fold button** go to a row above the tabs, so that the tabs still stand on the
  ribbon.
- **The page** gets the height that tab row and ribbon leave.
- **On a very wide window** the content stops growing at 97 rem and stays in the middle, or name
  and value would drift apart. The backgrounds of tab row and ribbon still go from side to side.
- **One rule asks for the size of the window**, in rem: in a low window everything scrolls together
  (§8).

What that gives for “Magnification” with all five tabs and three groups, at normal text size, to a
pixel or two:

| Width of the window | What it looks like                                 |
| ------------------- | -------------------------------------------------- |
| From 943 px         | Everything in one row each, as when it first opens |
| Below 943 px        | “Magnified view” in a second row of the ribbon     |
| Below 880 px        | One card per row                                   |
| Below 843 px        | Switch and fold button above the tabs              |
| Below 670 px        | Tabs in two rows                                   |
| Below 585 px        | One group per row                                  |

Today there are two tabs with two groups each. The cards go to one per row below 880 px as well,
the groups of “Magnification” below 625 px and those of “General” below 443 px, and the switch above
the tabs below 477 px. The tabs stay in one row down to 320 px. “General” will need 1090 px for the
four groups of E9 in one row; at 960 px “Settings” goes to a second one.

- All widths are what is left after the scale of the screen and the text size: a window of 960 px at
  125% counts as 768. Larger text moves the panel to the next layout by itself.
- **The page follows the text size of the system** up to its largest step (A11Y-06.1), whether the
  user asks for it with the scale of the screen, more dots per inch or a larger font.
- Sizes and queries count in rem. Use media queries for the size of the window, never container
  queries, where WebKitGTK counts rem twice
  ([known issue](../known-issues/webkitgtk/container-query-counts-text-size-twice.md)).
- Lines and outlines may have a fixed width, in rem too.
- Every control stays at least 44 × 44 px.
- **What gets the focus scrolls into view as a whole**, with its outline, also when the window is
  hardly higher than one button. So the real radio button of a drawn option is as large as the
  option; a hidden dot in its middle would let the window stop halfway.

**Open, for when the third tab arrives:** once the tabs need two rows, a chosen tab in the upper row
does not touch the ribbon.

### Longer texts and other languages

- Labels wrap to a second line. They are never cut and never end in “…”.
- Buttons and groups grow with their text; then the rules above apply.
- From E20 the panel also runs from right to left. Use logical CSS properties. The mark
  is then on the right and sliders grow to the left; numbers and keys stay as they are.

## 11. Keyboard and screen reader

Everything works without a mouse (A11Y-01.2) and without seeing the screen (A11Y-01.3).

### Order of the Tab key

1. Tabs: one stop
2. Main switch
3. Fold button
4. Ribbon, group by group: Zoom out, Zoom in, slider, zoom steps (one stop), views (one
   stop); on “General” the closing choice (one stop), Restore defaults
5. Page: the page itself, but only when it scrolls, so that the arrow keys can move it; then
   messages, if there are any, and the settings from top to bottom

In a narrow window switch and fold button stand above the tabs but keep their place in this order.
They belong to every tab, so the tabs come first.

### Keys

| Key                            | Where                                 | What it does                                               |
| ------------------------------ | ------------------------------------- | ---------------------------------------------------------- |
| F6, Shift+F6                   | Everywhere                            | To the next or previous of: tab row, ribbon, message, page |
| Ctrl+Page Up, Ctrl+Page Down   | Everywhere                            | Previous or next tab                                       |
| Arrow keys                     | Tabs, steps, views, choices           | Moves and chooses at once                                  |
| Arrow keys, Page Up, Page Down | The page                              | Scrolls it                                                 |
| Arrow keys                     | Sliders                               | One step of the slider: 0.5x for zoom                      |
| Page Up, Page Down             | Zoom slider                           | Next zoom step up or down                                  |
| Home, End                      | Sliders                               | Lowest or highest value                                    |
| Space, Enter                   | Buttons and switches                  | Presses it                                                 |
| Escape                         | While waiting for keys; in a question | Cancels                                                    |

These work only inside the window. They are not global shortcuts and are not in the list
of the tab “Shortcuts”.

Folding the ribbon has no key of its own; its button is the third stop of the Tab key.
Ctrl+F1, which Microsoft Office uses, was dropped by the owner on 2026-12-28: KDE Plasma
takes it for its desktops ([keymap](keymap.md)).

### What the screen reader gets

| Part                              | Role                              | Name                                 | State or value                                                                                                                          |
| --------------------------------- | --------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Tabs                              | `tablist`, `tab`                  | “Settings sections”; “Magnification” | selected or not                                                                                                                         |
| Ribbon and page                   | one `tabpanel`                    | The name of the tab                  |                                                                                                                                         |
| Group                             | `group`                           | “Zoom”, “Zoom steps”                 |                                                                                                                                         |
| Main switch                       | `switch`                          | “Magnification”                      | on or off                                                                                                                               |
| Fold button                       | `button`                          | “Ribbon”                             | expanded or collapsed. The name never changes                                                                                           |
| Zoom out, Zoom in                 | `button`                          | “Zoom out”, “Zoom in”                | not available at the limit, with the reason                                                                                             |
| Zoom slider                       | `slider`                          | “Zoom level”                         | “3.0x”                                                                                                                                  |
| Zoom steps, views, closing choice | `radiogroup`, `radio`             | “Zoom steps”; “3x”                   | checked or not. None is checked between two zoom steps. A closing choice also has a description: what it means                          |
| On/off button                     | `button`                          | “Halo”                               | pressed or not                                                                                                                          |
| Picture                           | hidden                            |                                      | The text beside it says the same                                                                                                        |
| Page                              | `main`, `h1`                      | The view or the topic                |                                                                                                                                         |
| Messages                          | `region`; a problem is an `alert` | “Notifications”                      | Information is read through the region for announcements, which is always in the page. Together with its region, a text may not be read |

### What is announced

- Zoom, view and on or off, when a shortcut or a button changed them: “Zoom 4.5x”,
  “Lens”, “Magnification off”. Once, politely, and only the last value when several
  follow within 300 ms.
- Not what the user has just done with the slider, a zoom step or the main switch. The
  screen reader reads those already.
- Problems at once, information politely.
- The same text again, when the same thing happens again.
- A download at its start, at each quarter and at its end.

## 12. Done when

A tab is done when:

1. axe finds nothing on every tab, in every view and with a message.
2. Someone reached and changed every setting with the keyboard alone.
3. Someone used every tab with Orca, and the result is written down.
4. Someone used it at 320 px width, with 200% text, in dark, light and high-contrast
   mode, and with reduced motion.
5. The contrast table was checked against the built panel, not against this page.
