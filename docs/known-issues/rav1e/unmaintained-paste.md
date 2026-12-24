# rav1e brings in paste, which nobody maintains

| Field               | Value                                                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Fix belongs in      | rav1e, the AV1 encoder                                                                                                     |
| Affects             | rav1e 0.8.1, the version we use and the newest                                                                             |
| Who is hurt         | Nobody today. `paste` runs only while the program is compiled                                                              |
| Upstream            | Fixed, newer version: in the main branch since 2025-06-22, not released                                                    |
| Evidence            | RUSTSEC-2024-0436; read in the dependency tree                                                                             |
| Drop the workaround | When rav1e publishes a version after 0.8.1 and `image` uses it, **and** we use a `specta` without `paste` (rc.29 has none) |

## What goes wrong

The `image` crate can write AVIF pictures and brings an encoder for them: `ravif`, then
`rav1e`, then `paste`. RustSec lists `paste` as unmaintained, and `cargo deny` fails on
it. We get `image` through `arboard` and xcap, and never write a picture.

rav1e replaced `paste` six days after its last release. `specta` 2.0.0-rc.25, which we
use for the IPC types, brings it too.

## Example

`cargo tree -i paste -p luminos-app` shows the chain.

## Our workaround

`deny.toml` ignores RUSTSEC-2024-0436. The reason written there, wgpu and metal, is
wrong for Linux.

Guarded by `cargo deny check` in the `lint` and `security` jobs.

## References

- [RUSTSEC-2024-0436](https://rustsec.org/advisories/RUSTSEC-2024-0436.html)
- [rav1e#3430: Migrate to pastey](https://github.com/xiph/rav1e/pull/3430), merged on
  2025-06-22
