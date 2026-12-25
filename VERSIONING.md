# Versioning

Luminos follows [Semantic Versioning 2.0.0](https://semver.org/). All crates, the
application and the control panel share one version.

## What a version means

For a desktop application a breaking change is one the **user** notices: a shortcut,
a mode or a setting that disappears or changes its meaning, or a settings file that a
new version can no longer read. The Rust and TypeScript interfaces inside the
repository are not public and do not count. The plugin interface will, from E19.

| Before 1.0.0 | From 1.0.0 | When                                                                |
| ------------ | ---------- | ------------------------------------------------------------------- |
| `0.MINOR`    | `MAJOR`    | A breaking change (`!` or a `BREAKING CHANGE` footer in the commit) |
| `0.MINOR`    | `MINOR`    | A finished epic, or a new feature (`feat`)                          |
| `0.x.PATCH`  | `PATCH`    | Fixes and speed-ups only (`fix`, `perf`)                            |

Documentation, tests, refactoring and build changes need no release of their own.

Test releases before a version carry a suffix: `0.9.0-alpha.1`, `-beta.1`, `-rc.1`.

## Milestones

| Version         | Content                                                                                               |
| --------------- | ----------------------------------------------------------------------------------------------------- |
| `0.1.0`         | The version in the tree since E1. Never tagged or published                                           |
| `0.5.0`–`0.9.0` | E8, E5, E6, E7 and E9, in this order, one minor version per epic                                      |
| **`1.0.0`**     | The first stable release: complete magnification on Linux, X11 and Wayland, installable from packages |
| `1.x`           | E10 and later                                                                                         |

Releases before 1.0.0 are for testing and say so. Packages exist from E9; until then a
version is a tag in the repository. What 1.0.0 contains is OQ-1 in the
[BRD](docs/BRD.md#14-open-questions).

## Where the version is written

| File                                 | Field                                            |
| ------------------------------------ | ------------------------------------------------ |
| `Cargo.toml`                         | `[workspace.package] version`; crates inherit it |
| `crates/luminos-app/tauri.conf.json` | `version`                                        |
| `ui/package.json`                    | `version`                                        |
| `e2e/package.json`                   | `version`                                        |

All four change in the commit that makes the release, together with `Cargo.lock`, the
[generated bindings](docs/design/control-panel.md#generated-bindings), from which the control
panel shows the version, and a dated section in [CHANGELOG.md](CHANGELOG.md). The tag is `v` and the version.
