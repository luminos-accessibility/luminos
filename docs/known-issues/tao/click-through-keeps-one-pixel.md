# A click-through window still catches clicks in one pixel (Linux)

| Field               | Value                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------- |
| Fix belongs in      | tao, Tauri's window library                                                             |
| Affects             | tao 0.35.3, the version we use, up to 0.38.0, the newest; Linux                         |
| Who is hurt         | Everyone who uses the top-left corner of the screen, where the overlay begins (A11Y-02) |
| Upstream            | Not reported (searched 2026-12-23)                                                      |
| Evidence            | Measured in our app under Xvfb on 2026-12-23; read in tao's source                      |
| Drop the workaround | When tao sets an empty region. Until then ours needs a repair, see below                |

## What goes wrong

`set_ignore_cursor_events(true)` should let every click through. On Linux tao gives the
window an input region of one pixel at its top-left corner instead of an empty one. That
pixel still belongs to the window.

For an overlay over the whole screen it is the pixel in the corner, which people hit by
throwing the pointer there: a hot corner, or the menu of a maximised window.

## Example

Start Luminos under Xvfb and read the input shape of the overlay with the SHAPE
extension. It is `(0, 0, 1, 1)`. With the pointer at 0,0, `QueryPointer` names the
overlay; at 1800,1000 it names no window.

## Our workaround

`X11WindowManager::set_input_passthrough` in
`crates/luminos-platform/src/linux_x11/window.rs` empties the region of the overlay and
of every window inside it. `init_window_manager` in `crates/luminos-app/src/app.rs`
calls it at start-up.

**It does not hold today.** Tauri only queues its request, so tao handles it after our
call: in the running application the region was empty for 3 ms and then one pixel again.
Clicks elsewhere passed with and without our call.

The function is guarded by `x11_window_manager_input_passthrough_empties_subtree` and
`x11_window_manager_input_passthrough_false_restores_input`, on a window of the test's
own. No test looks at the running application's region.

## References

- [tao 0.35.3](https://github.com/tauri-apps/tao/blob/tao-v0.35.3/src/platform_impl/linux/event_loop.rs)
  and
  [0.38.0](https://github.com/tauri-apps/tao/blob/tao-v0.38.0/src/platform_impl/linux/event_loop.rs),
  `WindowRequest::CursorIgnoreEvents`
- Related: [tao#1409](https://github.com/tauri-apps/tao/issues/1409), the same code ends
  the program when the window is hidden
