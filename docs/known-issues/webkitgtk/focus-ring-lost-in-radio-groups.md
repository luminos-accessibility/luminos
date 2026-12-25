# A radio button chosen with an arrow key loses its focus ring

| Field               | Value                                                                                                                                                                                                                    |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fix belongs in      | WebKit                                                                                                                                                                                                                   |
| Affects             | WebKitGTK 2.54.3                                                                                                                                                                                                         |
| Who is hurt         | Everyone who uses the keyboard and has to see where the focus is                                                                                                                                                         |
| Upstream            | Not reported. [WebKit 236331](https://bugs.webkit.org/show_bug.cgi?id=236331), repaired in 2022, was about clicks on labels, and [WebKit 258670](https://bugs.webkit.org/show_bug.cgi?id=258670), open, is about a table |
| Evidence            | Seen in Luminos on 2026-12-24 under Xvfb. Not tried without Luminos                                                                                                                                                      |
| Drop the workaround | When the ring shows after an arrow key without `useInputKind`                                                                                                                                                            |

## What goes wrong

A radio button reached with Tab matches `:focus-visible`, so the browser or our style sheet draws
a ring around it. An arrow key moves the focus to the next radio button and chooses it, and that
one does not match. The ring disappears while the user is moving through the group.

In [`RadioInputType.cpp`](https://github.com/WebKit/WebKit/blob/webkitgtk-2.54.3/Source/WebCore/html/RadioInputType.cpp)
the arrow key calls `setFocusedElement` without saying that the keyboard caused it, and then
simulates a click. We did not follow it further, so this is a likely cause and no more.

## Example

Run Luminos, press Tab until the zoom step has the ring, then press the right arrow key. With
the workaround taken out, the next step is chosen and has no ring.

## Our workaround

`ui/src/hooks/useInputKind.ts` notes on the root element whether the last input was a key or the
pointer. The ring of radio buttons in `ui/src/styles/global.css` goes by that and by `:focus`
instead of `:focus-visible`.

`input_kind_follows_the_last_input_for_the_focus_ring` guards the note. No test guards the ring
itself: jsdom draws nothing. It was seen with the workaround on 2026-12-24, after an arrow key
and not after a click.

## References

- [HTML and CSS: when `:focus-visible` matches](https://www.w3.org/TR/selectors-4/#the-focus-visible-pseudo)
