# Tauri has no steady signal to draw a frame (Linux)

| Field               | Value                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------- |
| Fix belongs in      | tao, Tauri's window library, and Tauri                                                  |
| Affects             | tao 0.35.3 and Tauri 2.11.2, the versions we use, up to Tauri 2.13.1, the newest        |
| Who is hurt         | Programs that draw to a Tauri window themselves                                         |
| Upstream            | Open, in part: tao#635, since 2022-11-30                                                |
| Evidence            | Measured in our app in June 2026; read in the source                                    |
| Drop the workaround | When Tauri lets an application ask for a frame, or drawing moves to a thread of its own |

## What goes wrong

A program that draws needs a call for every frame. tao's loop for GTK reports
`MainEventsCleared` only after it has handled an event, so an idle application hears
nothing. tao can ask for a redraw, but Tauri does not pass that on. Asking the loop to
run an empty function did not help reliably: we measured about 60 calls in one second
and one in the next.

## Example

Count `RunEvent::MainEventsCleared` in a Tauri application that is left alone.

## Our workaround

`spawn_cadence_timer` in `crates/luminos-app/src/app.rs` sends a small function to the
loop 60 times a second. It marks the picture as out of date, and the loop draws at the
next `MainEventsCleared`.

This gives 60 requests a second, not 60 frames: requests that arrive during a slow frame
are answered by one frame ([E2](../../verification/E2.md)).

Guarded by `redraw_cadence_advances_over_one_second`, which counts the requests and is
one of the tests [CI does not run](../../verification/README.md).

## References

- [tao#635: Improve event loop on Linux/Gtk](https://github.com/tauri-apps/tao/issues/635)
- [tao#1335](https://github.com/tauri-apps/tao/issues/1335), redraw notifications pile
  up, open
