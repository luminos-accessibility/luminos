# xcap uses Wayland whenever the environment mentions it

| Field               | Value                                                                                                 |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| Fix belongs in      | xcap                                                                                                  |
| Affects             | xcap 0.9.11, the version we use, and every one from 0.9.4 to 0.10.2; Linux                            |
| Who is hurt         | Every X11 program that is started from a Wayland session                                              |
| Upstream            | Fixed, newer version: 0.11.0 of 2026-12-22. We found no report                                        |
| Evidence            | Seen in our app and in our tests; read in xcap's source                                               |
| Drop the workaround | Not while Luminos forces X11 on a Wayland session. It goes with E8, when Wayland has its own back end |

## What goes wrong

xcap takes the Wayland path when `XDG_SESSION_TYPE` is `wayland` **or** when
`WAYLAND_DISPLAY` contains "wayland". It does not look at `GDK_BACKEND` or `DISPLAY`,
and offers no way to choose. A program that draws through XWayland, or a test on its own
Xvfb, then captures through Wayland protocols that many compositors do not have.

## Example

In a KDE Plasma session on Wayland, start a program that uses xcap with
`GDK_BACKEND=x11`. The capture fails with "Cannot find required wayland protocol".

xcap 0.11.0 treats `XDG_SESSION_TYPE=x11` as decisive. On a Wayland session it still
chooses Wayland, so the variable has to be changed there too.

## Our workaround

`crates/luminos-app/src/platform_env.rs` removes `WAYLAND_DISPLAY` and sets
`XDG_SESSION_TYPE=x11` before anything else starts, unless the user chose another
`GDK_BACKEND`. The capture tests in `crates/luminos-app/src/capture_driver.rs` do the
same with `force_x11_capture_backend`.

Guarded by `env_plan_scrubs_wayland_hints_on_wayland_session` and
`env_plan_no_wayland_scrub_when_user_opts_into_wayland_backend`.

## References

- [The check in 0.9.11](https://github.com/nashaofu/xcap/blob/v0.9.11/src/linux/utils.rs),
  `wayland_detect`
- [The check in 0.11.0](https://github.com/nashaofu/xcap/blob/v0.11.0/src/linux/wayland/mod.rs),
  `is_session`
