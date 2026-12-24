# cheerio brings in HTML parsers with known holes

| Field               | Value                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------- |
| Fix belongs in      | cheerio                                                                               |
| Affects             | cheerio 1.2.0, the newest, through WebdriverIO 10.2.0                                 |
| Who is hurt         | Nobody today: only our end-to-end tests use it, on our own control panel              |
| Upstream            | Fixed, not yet released: the main branch asks for `domutils` 4.1.2 and `parse5` 8.1.1 |
| Evidence            | `pnpm audit`; read in the manifests of 1.2.0 and of the main branch on 2026-12-23     |
| Drop the workaround | When `pnpm --dir e2e audit --audit-level high` passes without the exceptions          |

## What goes wrong

WebdriverIO parses HTML with cheerio. cheerio 1.2.0 asks for `domutils` 3 and `parse5` 7,
which have advisories of high severity. They are repaired in `domutils` 4.1.0 and
`parse5` 8.1.1, new major versions that cheerio does not accept.

## Example

Remove `auditConfig` from `e2e/pnpm-workspace.yaml` and run
`pnpm --dir e2e audit --audit-level high`. It fails with three advisories.

## Our workaround

`e2e/pnpm-workspace.yaml` ignores GHSA-42h4-gpjh-8xhf, GHSA-67qx-9g9r-35qr and
GHSA-wp8c-jm64-5g84. Nothing of this is part of Luminos, and the tests never open a page
that is not ours.

Guarded by the `test-ui` job, which fails on any other advisory of high severity.

## References

- [cheerio#5863](https://github.com/cheeriojs/cheerio/pull/5863), the update of `domutils`,
  merged on 2026-12-11
- [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf),
  [GHSA-67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr) and
  [GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84)
