# An arrow key leaves the next radio button half outside the window

| Field               | Value                                                                                                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fix belongs in      | WebKit                                                                                                                                                                               |
| Affects             | WebKitGTK 2.54.3                                                                                                                                                                     |
| Who is hurt         | Everyone who uses the keyboard with large text or in a small window: they choose something they cannot see                                                                           |
| Upstream            | Not reported. [WebKit 201552](https://bugs.webkit.org/show_bug.cgi?id=201552), fixed in 2025, was about radio buttons that are wholly outside the window, and its repair stops there |
| Evidence            | Measured on 2026-12-30 with the control panel in a small WebKitGTK window, with real key presses. Not tried without the panel                                                        |
| Drop the workaround | When an arrow key scrolls to the whole of a radio button without `useOptionInView`                                                                                                   |

## What goes wrong

A radio button that gets the focus with Tab or by `focus()` scrolls into view as a whole. An arrow
key moves the focus to the next one and chooses it, but scrolls only if nothing of that one can be
seen. If one line of it can, the window stays where it is.

In [`RadioInputType.cpp`](https://github.com/WebKit/WebKit/blob/webkitgtk-2.54.3/Source/WebCore/html/RadioInputType.cpp)
the arrow key calls `setFocusedElement` and then `scrollIntoViewIfNotVisible`.

## Example

Run Luminos at a text size of 400% on a screen of 1920 x 1080. Press Tab until a zoom step has the
focus, then press the right arrow key until 7x is chosen. Without the workaround, one of the 44
pixels of that button can be seen.

## Our workaround

`ui/src/hooks/useOptionInView.ts` scrolls to a radio button when it gets the focus and the last input
was a key. With the pointer it does nothing: the button would move away between the press and the
release. `.option-input` in `global.css` makes the radio button as large as its label, so that all of
the label is scrolled to.

`option_chosen_with_an_arrow_key_is_scrolled_to_but_not_one_that_is_clicked` guards the call, and the
end-to-end tests of the layout press arrow keys in a low window.

## References

- [`Element.scrollIntoView`](https://drafts.csswg.org/cssom-view/#dom-element-scrollintoview)
