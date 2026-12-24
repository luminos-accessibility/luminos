# Tauri brings in crates that nobody maintains

| Field               | Value                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------ |
| Fix belongs in      | Tauri                                                                                      |
| Affects             | Tauri 2.11.2, the version we use; the GTK part on Linux only                               |
| Who is hurt         | Nobody today. A defect found in one of them would not be repaired                          |
| Upstream            | Fixed, newer version: 2.13.0                                                               |
| Evidence            | RustSec advisories; read in our dependency tree and in the manifests of the newer versions |
| Drop the workaround | With the upgrade to Tauri 2.13. The ten entries for GTK 3 can go now                       |

## What goes wrong

`cargo deny` fails on crates that RustSec lists as unmaintained. Three groups come with
Tauri:

| Crates                     | Advisories                                   | Comes through                       | State on 2026-12-23                                                  |
| -------------------------- | -------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------- |
| GTK 3 bindings             | RUSTSEC-2024-0411 to 0420                    | tao, wry, tray-icon                 | Withdrawn on 2026-08-14: they are maintained again                   |
| proc-macro-error           | RUSTSEC-2024-0370                            | `glib-macros` 0.18, of the bindings | Gone with version 0.19 of the bindings, which Tauri uses from 2.13.0 |
| Five crates named `unic-*` | RUSTSEC-2025-0075, 0080, 0081, 0098 and 0100 | `tauri-utils`, `urlpattern` 0.3     | Gone with `urlpattern` 0.6, which Tauri 2.12.0 and later use         |

## Example

Remove the entries from `deny.toml` and run `cargo deny check advisories`. It reports
`proc-macro-error` and the `unic` crates. It no longer reports the GTK 3 bindings.

## Our workaround

`deny.toml` ignores the sixteen advisories, each with a reason. The reasons for the GTK
3 bindings are out of date, since they wait for a move to GTK 4 that is no longer
needed.

Guarded by `cargo deny check` in the `lint` and `security` jobs.

## References

- [RUSTSEC-2024-0415](https://rustsec.org/advisories/RUSTSEC-2024-0415.html), one of the
  withdrawn ones
- [tauri#11942](https://github.com/tauri-apps/tauri/issues/11942) and
  [tauri#10910](https://github.com/tauri-apps/tauri/issues/10910), closed on 2026-11-23
- [tauri#15660](https://github.com/tauri-apps/tauri/pull/15660), the update of
  `urlpattern`, merged on 2026-07-06
