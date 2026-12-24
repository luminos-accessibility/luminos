# corepack ignores `pnpm --dir` when it chooses a version

| Field               | Value                                                                            |
| ------------------- | -------------------------------------------------------------------------------- |
| Fix belongs in      | corepack                                                                         |
| Affects             | corepack up to 0.37.0, the newest; all platforms                                 |
| Who is hurt         | Our CI, and contributors who run `pnpm --dir ui` from the root of the repository |
| Upstream            | Not reported (searched 2026-12-23)                                               |
| Evidence            | Seen in our CI on 2026-06-06; read in the source                                 |
| Drop the workaround | When corepack follows `--dir`, or the root has a `package.json` that names pnpm  |

## What goes wrong

corepack reads the wanted version of pnpm from the `packageManager` field of the nearest
`package.json`, starting in the current directory and going up. It passes `--dir` on to
pnpm without looking at it. From the root of our repository it finds no file and starts
its default version. That pnpm then does go to `ui/`, reads the field there and refuses
to work, because it is not the version named.

## Example

```bash
corepack enable
pnpm --dir ui install    # from the root: runs corepack's default pnpm, not 10.33.4
```

In our CI this started pnpm 11.5.2, which stopped at `pnpm@10.33.4` in
`ui/package.json`.

## Our workaround

The jobs in `.github/workflows/ci.yml` run `corepack prepare pnpm@10.33.4 --activate`
after `corepack enable`, which makes that version the default. The version is written in
three places there and in both `package.json` files, and they must agree.

No test guards this; the job fails at its first pnpm command.

## References

- [corepack 0.37.0](https://github.com/nodejs/corepack/blob/v0.37.0/sources/specUtils.ts),
  `loadSpecAndEnv`
