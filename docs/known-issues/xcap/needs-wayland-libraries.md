# xcap needs the Wayland and PipeWire libraries even for X11

| Field               | Value                                                                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fix belongs in      | xcap                                                                                                                                                               |
| Affects             | xcap 0.9.11, the version we use, and every one from 0.9.4 to 0.10.2; 0.11.0 of 2026-12-22 still needs PipeWire, but no longer the Wayland and GBM libraries; Linux |
| Who is hurt         | Everyone who builds Luminos, and later every package, which gets more dependencies                                                                                 |
| Upstream            | Open: xcap#35, since 2023-01-13                                                                                                                                    |
| Evidence            | Seen in our CI; read in the dependency tree                                                                                                                        |
| Drop the workaround | When xcap can be built for X11 alone, or another capture library replaces it. From 0.11.0 on, xcap itself needs only `libpipewire-0.3-dev`                         |

## What goes wrong

xcap has no Cargo feature that leaves Wayland out. Through `libwayshot-xcap` and
`pipewire` it links against `libwayland-client`, `libgbm` and `libpipewire`, also in a
program that only ever captures through X11.

## Example

Build `luminos-platform` on a system without the Wayland development files. The build
script of `wayland-sys` stops with an error. That happened in our CI on 2026-06-06, in
the job that tests `luminos-platform`.

wgpu is not the cause, although it uses `wayland-sys` too: it loads the library when it
runs, so its build needs none.

## Our workaround

`.github/workflows/ci.yml` installs `libwayland-dev`, `libgbm-dev` and
`libpipewire-0.3-dev` in the jobs that build the crate, and the README lists them for
contributors. Until 2026-12-23 `test-rust-unit` and `coverage` lacked `libwayland-dev` and
passed only because `wayland-sys` came from the build cache. No test guards this; a job
without them fails to build.

## References

- [xcap#35: Add feature gate to enable wayland or x11 support](https://github.com/nashaofu/xcap/issues/35)
