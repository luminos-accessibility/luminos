# One event loop for two windows

| Field        | Value                                                                          |
| ------------ | ------------------------------------------------------------------------------ |
| Researched   | 2026-06-04 and 2026-06-05, with a prototype that became the application (E4)   |
| Last updated | 2026-12-23: checked against the code and the source of the pinned dependencies |
| Covers       | Who runs the event loop, how a frame is triggered, and what that costs         |

## Question

Luminos has two windows: the control panel, a webview that Tauri manages, and the
overlay, which wgpu draws. The first design gave the overlay its own winit event
loop beside Tauri's. Can one process run both, on every platform we aim for?

## Short answer

No, not in a portable way. Luminos runs **one loop, `tauri::App::run`**, and it owns
both windows. The overlay is a second Tauri window that lets clicks through, and
wgpu draws to it through its window handle. A thread asks the loop for a frame
about 60 times a second. All of it is in
[app.rs](../../crates/luminos-app/src/app.rs).

This runs on X11. On macOS and Windows it is the plan, not something we have run.

## Why not two loops

| Fact                                                                                                                              | Evidence                                   |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `App::run` takes the main thread and never returns; it ends with `std::process::exit`.                                            | Tauri 2.11.2 documentation [1]             |
| On macOS both tao (Tauri's window library) and winit refuse to start outside the main thread.                                     | Source of tao 0.35.3 and winit 0.30.13 [2] |
| On macOS each makes itself the application's delegate, so the second replaces the first.                                          | The same files                             |
| winit can be pumped from another loop, but says that this is not portable and that "you almost certainly shouldn't use this API". | winit documentation [3]                    |

The proof cited in June, a crash saying that winit "requires control over the principal
class" [4], no longer holds: winit dropped that demand in 0.30.10, and we pin
0.30.13. The other facts stand without it.

## Alternatives

| Alternative                            | Why it lost                                                                                                                                                 |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A winit loop beside Tauri's            | See above. It might run on Linux, and would have to be replaced for macOS.                                                                                  |
| Webview and wgpu in one visible window | The two fight for the surface and flicker; reported to Tauri and closed as not planned [5].                                                                 |
| tao and wry without Tauri              | Gives full control of the loop, but loses typed commands, tray, permissions and packaging. It was the fallback if the prototype failed, and was not needed. |
| The control panel in its own process   | Isolates the two best, but every setting would need a protocol between processes. Still the way out if the shared main thread proves too slow.              |

## How a frame happens

Tauri has no "draw now" call for a window. Its loop sleeps until something arrives,
and reports `MainEventsCleared` each time the queue has been emptied.

1. A thread wakes every 16.7 ms and sends a small closure to the main thread with
   `run_on_main_thread`. That wakes the loop. The closure sets a **dirty flag** and
   counts one heartbeat.
2. When `MainEventsCleared` follows, the loop clears the flag. If it was set, the
   loop reads the state without a lock, captures, draws and presents.
3. The input thread and the control panel's commands change the state and set the
   same flag through
   [`AppNotifier`](../../crates/luminos-app/src/notifier.rs). Setting it does not wake
   the loop; the change is drawn at the next tick, at most one frame later (NFR-07).

**What was measured** (2026-06-05, Xvfb with a compositor): 60 to 61 heartbeats a
second. In an earlier version, with an empty closure, the passes of the loop
alternated between 60 and about 1 a second. That was never explained; by its
source, tao should report one pass after each delivery.

**What was not:** the heartbeat counts closures, **not frames shown**. The virtual
display could not present a frame at all, and the tests that start the application
are switched off in CI because its start is unreliable there. A steady 60 frames
per second on a real screen is unproven (NFR-01, R5).

## Consequences and limits

- **Not tied to the display.** The timer sleeps a fixed time, while presenting waits
  for the vertical sync. On a 60 Hz display the two drift, so a frame can be shown
  twice or late. On a faster display Luminos stays at 60.
- **One thread does it all.** Capture, upload, drawing and the control panel's window
  share the main thread. A slow capture delays the panel, and a busy panel delays
  the view.
- **It never rests.** The timer runs while magnification is off, and the overlay then
  presents an empty frame at every tick. The cost in power is not measured.
- **The overlay holds a webview it does not need.** Creating a Tauri window without
  one needs Tauri's `unstable` feature, so the overlay loads an empty, transparent
  page. That is close to the arrangement that flickered in [5]; whether it does on
  real hardware was not checked apart from the flicker of R3. In June the overlay
  also swallowed clicks. Emptying its input region was meant to repair that, but tao
  sets it to one pixel again right after
  ([known issue](../known-issues/tao/click-through-keeps-one-pixel.md)).
- **Closing the control panel does not end the loop,** because the overlay keeps it
  alive. The application quits explicitly, unless the user keeps it in the tray.
- **Clean-up belongs in `ExitRequested` and `Exit`.** Nothing after `App::run` runs.
  tao does not turn SIGTERM into an exit, so a signal handler sets a flag that the
  timer thread checks. Blocking the signals instead stops GTK from opening windows.
- **`luminos-platform` knows neither Tauri nor winit.** It receives the overlay's X11
  window number and works on that.

## Open points

1. Count presented frames, not heartbeats, on real hardware (E5).
2. If they are not steady: draw from a thread of its own that waits for the display,
   and leave only windows and events to the main thread. Not tried.
3. Draw only when something changed, once a frame can be requested reliably.
4. macOS (E12): an overlay above full-screen applications probably needs a special
   panel window. Not verified.
5. Tauri 3 is in alpha. Its wry runtime still uses tao and GTK 3; a second runtime
   uses GTK 4, and one process cannot hold both [6]. Check again before upgrading.

## Sources

Read on 2026-12-23.

1. [`tauri::App::run`](https://docs.rs/tauri/2.11.2/tauri/struct.App.html#method.run)
2. tao 0.35.3, [macOS event loop](https://docs.rs/crate/tao/0.35.3/source/src/platform_impl/macos/event_loop.rs)
   and [GTK event loop](https://docs.rs/crate/tao/0.35.3/source/src/platform_impl/linux/event_loop.rs);
   winit 0.30.13, [macOS event loop](https://docs.rs/crate/winit/0.30.13/source/src/platform_impl/macos/event_loop.rs)
3. winit 0.30.13, [`pump_events`](https://docs.rs/winit/0.30.13/winit/platform/pump_events/trait.EventLoopExtPumpEvents.html)
4. [winit#3772](https://github.com/rust-windowing/winit/issues/3772), closed 2025-02-24, and
   [winit's 0.30 changelog](https://docs.rs/winit/0.30.13/winit/changelog/v0_30/index.html)
5. [tauri#9220](https://github.com/tauri-apps/tauri/issues/9220), closed 2024-03-28
6. [Changelog of Tauri 3](https://github.com/tauri-apps/tauri/blob/v3/crates/tauri/CHANGELOG.md)
