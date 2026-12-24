# A WebKitGTK window stays blank under Xvfb with software rendering

| Field               | Value                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------ |
| Fix belongs in      | WebKitGTK; Tauri could report it                                                                             |
| Affects             | WebKitGTK 2.52.3 by the upstream report; the version in our CI was not recorded                              |
| Who is hurt         | Tests on a virtual display, and computers without a usable graphics driver                                   |
| Upstream            | Open: tauri#15936, since 2026-08-29. It asks Tauri for a message or the variable, not WebKitGTK for a repair |
| Evidence            | Seen in our app in June 2026. Not reproduced on 2026-12-23 with WebKitGTK 2.54.3 and an NVIDIA driver        |
| Drop the workaround | When the end-to-end job passes several times in a row without the two variables                              |

## What goes wrong

WebKitGTK tries to share its picture through graphics buffers. Under Xvfb with software
rendering that fails, with "Failed to create GBM buffer" in the output. The window stays
blank, or is never set up, and the page's scripts may not run. Nothing reaches the
application as an error.

## Example

Run a Tauri application under `xvfb-run` with `LIBGL_ALWAYS_SOFTWARE=1`. The window is
blank. With `WEBKIT_DISABLE_COMPOSITING_MODE=1` the page appears.

On 2026-12-23 we started Luminos under Xvfb on the developer's machine with each
variable on and off. The panel was drawn and called the engine all four times, but that
machine has a hardware driver, so this says nothing about CI.

## Our workaround

`WEBKIT_DISABLE_COMPOSITING_MODE=1` and `WEBKIT_DISABLE_DMABUF_RENDERER=1`, set in:

- `crates/luminos-app/src/platform_env.rs`, for every user, because a control panel that
  stays blank is worse than one that draws more slowly;
- `crates/luminos-app/tests/common/mod.rs`, `e2e/wdio.conf.ts` and the `test-e2e` job in
  `.github/workflows/ci.yml`.

Guarded by `env_plan_sets_all_backend_vars_when_absent_on_x11`. The end-to-end suite
fails when the page does not come up.

## References

- [tauri#15936: Blank window under Xvfb](https://github.com/tauri-apps/tauri/issues/15936)
- Blank or wrong windows with other causes:
  [tauri#8655](https://github.com/tauri-apps/tauri/issues/8655),
  [#9304](https://github.com/tauri-apps/tauri/issues/9304),
  [#10011](https://github.com/tauri-apps/tauri/issues/10011) and
  [#12361](https://github.com/tauri-apps/tauri/issues/12361)
