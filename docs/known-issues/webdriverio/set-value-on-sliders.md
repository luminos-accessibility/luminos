# WebdriverIO's setValue does not work on a slider

| Field               | Value                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------- |
| Fix belongs in      | WebdriverIO                                                                                   |
| Affects             | WebdriverIO 9.x. We use 10.2.0 since 2026-12-23, but have not tried it without the workaround |
| Who is hurt         | Our end-to-end tests                                                                          |
| Upstream            | Fixed, newer version: 10.0.0 of 2026-10-05                                                    |
| Evidence            | Seen in our CI in June 2026; read in the source of both versions                              |
| Drop the workaround | When the slider test passes in CI with `setValue`                                             |

## What goes wrong

`setValue` clears the element and then types the text. A slider, `<input type="range">`,
has no text to type into. In our CI WebKitWebDriver already refused to clear it, with
"invalid element state". WebKit's source seems to allow that for a slider, so why it
refused is not known.

Version 10 sets the value of sliders, dates and similar inputs directly.

## Example

`await $('input[type=range]').setValue(8)` in a WebKitGTK webview, with WebdriverIO
9.27.1.

## Our workaround

`driveZoomSlider` in `e2e/support/ipc.ts` sets the value inside the page through the
input's own setter and sends the `input` event that React listens for.

The price: the test shows that a change of the slider reaches the engine, not that a
person can operate it with the keyboard.

Guarded by `zoom slider round-trips through IPC to engine zoom` in
`e2e/tests/ipc.e2e.ts`.

## References

- [setValue in 9.27.1](https://github.com/webdriverio/webdriverio/blob/v9.27.1/packages/webdriverio/src/commands/element/setValue.ts)
  and
  [in 10.0.0](https://github.com/webdriverio/webdriverio/blob/v10.0.0/packages/webdriverio/src/commands/element/setValue.ts)
- [tauri#6541](https://github.com/tauri-apps/tauri/issues/6541), similar reports with
  tauri-driver, open
