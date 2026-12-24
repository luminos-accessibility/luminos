# winit brings in ttf-parser, which nobody maintains (Linux)

| Field               | Value                                                                             |
| ------------------- | --------------------------------------------------------------------------------- |
| Fix belongs in      | winit, and sctk-adwaita and ab_glyph below it                                     |
| Affects             | winit 0.30.13, the version we use and the newest stable one; Linux                |
| Who is hurt         | Nobody today. A defect found in ttf-parser would not be repaired                  |
| Upstream            | Open: sctk-adwaita#99 and ab-glyph#125, since July 2026                           |
| Evidence            | RUSTSEC-2026-0192 of 2026-06-28; read in the dependency tree                      |
| Drop the workaround | When winit draws its title bars without ab_glyph, or we no longer depend on winit |

## What goes wrong

winit draws window title bars on Wayland with `sctk-adwaita`, which draws the text with
`ab_glyph`, which reads fonts with `ttf-parser`. RustSec lists ttf-parser as
unmaintained, and `cargo deny` fails on such a crate.

sctk-adwaita 0.12.0 can use another font library, but not by default. The beta of winit
0.31 has that version, with ab_glyph still as the default.

## Example

`cargo tree -i ttf-parser -p luminos-app` shows the chain.

## Our workaround

`deny.toml` ignores RUSTSEC-2026-0192. Luminos never opens a winit window: the crate
serves an unused trait implementation in `luminos-core` and tests in `luminos-gpu`.
Removing it, or turning off its default feature `wayland-csd-adwaita`, would end the
matter without waiting for anyone.

Guarded by `cargo deny check` in the `lint` and `security` jobs, which would fail
without the entry.

## References

- [RUSTSEC-2026-0192](https://rustsec.org/advisories/RUSTSEC-2026-0192.html)
- [sctk-adwaita#99](https://github.com/PolyMeilex/sctk-adwaita/issues/99) and
  [ab-glyph#125](https://github.com/alexheretic/ab-glyph/issues/125)
