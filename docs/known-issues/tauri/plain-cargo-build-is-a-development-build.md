# A Tauri application built with plain Cargo looks for a development server

| Field               | Value                                                                    |
| ------------------- | ------------------------------------------------------------------------ |
| Fix belongs in      | Tauri                                                                    |
| Affects             | Tauri 2.11.2, the version we use, and every other 2.x; all platforms     |
| Who is hurt         | Contributors, and packages that are built without Tauri's own tool       |
| Upstream            | Declined: intended. The feature is documented as set by Tauri's own tool |
| Evidence            | Seen in our app in June 2026; read in the source                         |
| Drop the workaround | Not planned (D-26)                                                       |

## What goes wrong

Tauri decides by its Cargo feature `custom-protocol`, not by the build profile, whether
an application is finished. `tauri build` turns the feature on. `cargo build` and
`cargo run` do not, with `--release` either. Such an application ignores the pages it
contains and loads the address of the development server.

## Example

Build the application with `cargo build --release` and without the feature, and start
it. The control panel shows "Could not connect to localhost: Connection refused", and no
command reaches the engine.

## Our workaround

`custom-protocol` is a default feature of `crates/luminos-app/Cargo.toml`. The one build
that must not have it is the one with hot reload:
`ui/node_modules/.bin/tauri dev --features tauri -- --no-default-features`.

Guarded by the end-to-end suite, `e2e/tests/ipc.e2e.ts`, which has no development server
and needs a page that answers. The suite names the feature itself, so it would not
notice if the default were lost.

## References

- [Tauri 2.11.2](https://github.com/tauri-apps/tauri/blob/tauri-v2.11.2/crates/tauri/src/lib.rs),
  `is_dev`
