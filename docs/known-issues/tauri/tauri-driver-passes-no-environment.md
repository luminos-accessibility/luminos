# tauri-driver cannot give the application environment variables

| Field               | Value                                                                   |
| ------------------- | ----------------------------------------------------------------------- |
| Fix belongs in      | tauri-driver, part of Tauri                                             |
| Affects             | tauri-driver 2.0.6, the version we use, up to 2.2.0, the newest; Linux  |
| Who is hurt         | Tests of an application that needs a variable to start                  |
| Upstream            | Not reported (searched 2026-12-23)                                      |
| Evidence            | Read in the source of both versions                                     |
| Drop the workaround | When `tauri:options` accepts variables, or our tests no longer need any |

## What goes wrong

A test names the application in the capability `tauri:options`. It accepts the path and
the arguments of the program, but no environment. Unknown fields are ignored, so a
variable written there has no effect and causes no error.

## Example

Add `env: { GDK_BACKEND: 'x11' }` to `tauri:options`. The application starts without it.

## Our workaround

The application inherits its environment from `tauri-driver` through WebKitWebDriver.
`beforeSession` in `e2e/wdio.conf.ts` therefore starts `tauri-driver` with the variables
the control panel needs under Xvfb, and the `test-e2e` job in `.github/workflows/ci.yml`
sets them too. All sessions of a run share them.

No test guards this by itself; the end-to-end suite fails when the application does not
come up.

## References

- [tauri-driver 2.0.6](https://github.com/tauri-apps/tauri/blob/tauri-driver-v2.0.6/crates/tauri-driver/src/server.rs)
  and
  [2.2.0](https://github.com/tauri-apps/tauri/blob/tauri-driver-v2.2.0/crates/tauri-driver/src/server.rs),
  `TauriOptions`
