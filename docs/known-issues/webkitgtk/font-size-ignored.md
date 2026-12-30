# WebKitGTK ignores the size of the system's font

| Field               | Value                                                                                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fix belongs in      | WebKit                                                                                                                                                                                                                                                              |
| Affects             | WebKitGTK 2.54.3                                                                                                                                                                                                                                                    |
| Who is hurt         | People with low vision who made the font of their desktop larger, as the settings of KDE Plasma offer. Every other window has large text, the web page has not                                                                                                      |
| Upstream            | Declined. [WebKit 15378](https://bugs.webkit.org/show_bug.cgi?id=15378) asked for GTK's font by default. It was closed in 2010, for the sake of web pages and because its patch was out of date; a new report was welcome. We have written none. Read on 2026-12-30 |
| Evidence            | Seen in Luminos on 2026-12-30 under Xvfb: with "Noto Sans 10" and "Noto Sans 20" the control panel was the same, pixel for pixel. Not tried without Luminos                                                                                                         |
| Drop the workaround | When the page grows with `gtk-font-name` on its own                                                                                                                                                                                                                 |

## What goes wrong

A desktop can enlarge text in two ways. WebKitGTK follows only the first:

| The user changes                                             | GTK setting     | The page       |
| ------------------------------------------------------------ | --------------- | -------------- |
| The scale of the screen under XWayland, or the dots per inch | `gtk-xft-dpi`   | Is zoomed      |
| The size of the font                                         | `gtk-font-name` | Stays as it is |

For a browser that is sensible, because web pages are not made for the font of the desktop. An
application that draws its own window with WebKit has to follow the font itself.

## Example

Start Luminos without the workaround with `gtk-font-name=Noto Sans 20` in
`~/.config/gtk-3.0/settings.ini`. The title bar and other applications have large text, the control
panel has not.

## Our workaround

`crates/luminos-app/src/panel_window.rs` reads the size of the font and sets the zoom of the page
through Tauri's `set_zoom`. WebKit multiplies that with its own zoom for the dots per inch. The size
of the window grows by both. When the font changes while Luminos runs, the page and the smallest
size of the window follow.

10 points, the default of KDE, and 11, that of GNOME, both count as 100%. A smaller font does not
make the panel smaller.

`panel_window_scale_follows_the_size_of_the_font` guards the calculation, and
`panel_is_twice_as_large_with_a_font_of_twice_the_size` the zoom. The second starts the real
application and does not run in CI.

## References

- [`gtk-font-name`](https://docs.gtk.org/gtk3/property.Settings.gtk-font-name.html)
- [`webkit_web_view_set_zoom_level`](https://webkitgtk.org/reference/webkit2gtk/stable/method.WebView.set_zoom_level.html)
