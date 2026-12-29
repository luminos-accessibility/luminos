# A container query in rem counts the text size twice

| Field               | Value                                                                                                                                                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fix belongs in      | WebKit                                                                                                                                                                                                                  |
| Affects             | WebKitGTK 2.54.3                                                                                                                                                                                                        |
| Who is hurt         | Everyone with a scaled screen under XWayland, or with larger text in the system settings: they get the layout for a small window                                                                                        |
| Upstream            | Not reported. [WebKit 319197](https://bugs.webkit.org/show_bug.cgi?id=319197), "Convert media/container queries to use unzoomed lengths", was fixed on 2026-07-13. That change is part of 2.54.3 and does not cure this |
| Evidence            | Measured on 2026-12-28 with a small GTK program, without Luminos                                                                                                                                                        |
| Drop the workaround | When 20rem in a container query is 320 px at a text size of 125%                                                                                                                                                        |

## What goes wrong

WebKitGTK enlarges the whole page by the text size of the system (`gtk-xft-dpi`). Under XWayland that
includes the scale of the screen. One rem should therefore stay 16 px everywhere, and it does in the
layout and in media queries. In a container query, rem and em are enlarged a second time:

| Text size | `devicePixelRatio` | 1rem in the layout | 1rem in a media query | 1rem in a container query | 1px in a container query |
| --------- | ------------------ | ------------------ | --------------------- | ------------------------- | ------------------------ |
| 100%      | 1                  | 16 px              | 16 px                 | 16 px                     | 1 px                     |
| 125%      | 1.25               | 16 px              | 16 px                 | **20 px**                 | 1 px                     |
| 200%      | 2                  | 16 px              | 16 px                 | **32 px**                 | 1 px                     |

At 125%, a window of 768 px was laid out as if it had 614.

## Example

```html
<style>
    #box {
        container-type: inline-size;
        width: 1000px;
    }
    @container (width >= 60rem) {
        p {
            color: green;
        }
    }
</style>
<div id="box">
    <p>Green at 100%. Not green at 125%, although 60rem are 960 px.</p>
</div>
```

## Our workaround

The container queries in `ui/src/styles/global.css` count in px, which is right at every text size. Most
of the layout needs no query: rows are flex boxes that wrap.

`layouts_count_the_width_of_the_window_in_px` guards the unit.

## References

- [CSS Containment 3: units in a container query](https://www.w3.org/TR/css-contain-3/#container-queries)
