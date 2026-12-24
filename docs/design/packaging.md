# Packaging and releases

| Field        | Value                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------- |
| Last updated | 2026-12-23. Versions, prices and measurements are of that day                            |
| Covers       | Packages, signing, releases, updates, voice files: E9, E12, E15 and E18                  |
| Built        | Nothing is packaged or released. There is no tag, no release workflow and no signing key |

This is the researched plan. What a version means and where it is written is in
[VERSIONING.md](../../VERSIONING.md).

## 1. What the tree contains

| Item                          | State                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------ |
| `bundle` in `tauri.conf.json` | Active, for all targets of the platform, with licence, category and descriptions. Nothing per platform |
| Identifier                    | `dev.luminos.app`                                                                                      |
| Icons                         | One PNG of 512 x 512. No `.icns`, no `.ico`, no smaller sizes                                          |
| Tauri CLI                     | 2.11.2, a development dependency of `ui/`                                                              |
| Profile `release`             | Optimised for speed, thin LTO                                                                          |
| Profile `dist`                | Optimised for size, full LTO, one codegen unit, `panic = "abort"`, no symbols. **Does not build**      |
| CI                            | Tests only ([ci.yml](../../.github/workflows/ci.yml))                                                  |

### `dist` does not build

`cargo build --profile dist` stops with a panic in the build script of
`sherpa-rs-sys` 0.6.8, which looks for a directory named after the built-in profile.
The crate is the unused speech dependency, and its project is archived
([speech](speech.md#2-findings-that-change-the-plan)). Removing `sherpa-rs` from
`luminos-tts` should repair the profile, which was not tried, and ends the download
of a prebuilt library by the build. The official crate builds with a custom profile;
that was tried with 2.0.4.

### A trial

On 2026-12-23 the Tauri CLI made a `.deb` and an `.rpm` from a copy of the tree, with
the `dist` settings passed through environment variables. They were inspected, not
installed.

| Measured on x86_64       | Size    |
| ------------------------ | ------- |
| Program, `release`       | 31.1 MB |
| Program, `dist` settings | 11.6 MB |
| `.deb` and `.rpm`, each  | 4.6 MB  |

What they showed:

- They contain the program as `/usr/bin/luminos-app`, one icon and a desktop entry in
  the category Utility only. No licence text, no metadata for software centres.
- They depend on WebKitGTK 4.1 and GTK 3 only. The tray library, which is loaded at
  run time, is missing from the list. Set the dependencies by hand (§2).
- Built on a current rolling distribution, the program needs glibc 2.43 and does not
  start on an Ubuntu LTS before 26.04. Build on the oldest supported one.
- The CLI warns about the identifier: ending in `.app`, it looks like an application
  bundle to macOS. Change it before the first release, because a later change looks
  like a different application to the system.

## 2. Linux (E9)

Built by the Tauri bundler, which makes all three formats natively. `cargo-deb` and
`cargo-generate-rpm` were considered; they would describe the same package a second
time.

| Format   | For                | Notes                                                                                                       |
| -------- | ------------------ | ----------------------------------------------------------------------------------------------------------- |
| deb      | Ubuntu LTS, Debian | Depends on WebKitGTK 4.1, GTK 3, `libayatana-appindicator3-1`, and from E10 `espeak-ng`                     |
| rpm      | Fedora             | The same under Fedora's names                                                                               |
| AppImage | Everything else    | Carries WebKitGTK with it. Tauri's documentation expects more than 70 MB [1], **above the 50 MB of NFR-05** |

- **The AppImage breaks the size budget** whatever we do, because the web engine
  alone is larger. NFR-05 needs an exception for it, or E9 leaves it out.
- **Ubuntu 22.04 to 26.04 all have the libraries.** Their espeak-ng differs: 1.50,
  1.51 and 1.52. [Speech](speech.md) was tried with 1.52 only.
- **Desktop entry.** Tauri's template option takes our own file. It needs
  `Categories=Utility;Accessibility;`, keywords such as "magnifier" and "zoom", and
  translations from E20. A `metainfo.xml` makes Luminos findable in GNOME Software and
  KDE Discover.
- **Icons** at 32, 128 and 256 pixels too, and one for the tray that is legible at 22.
- **Start on login** is a desktop entry in `~/.config/autostart`, written when the
  user turns the option on. The setting exists and does nothing today
  ([control panel](control-panel.md#4-settings-and-the-file)).
- **Upgrading must keep the settings (US-9.1.2).** Today a new settings field makes an
  old file count as damaged. Repair that before the first release, and test every
  release with the settings file of the one before.
- **Removing** a package cannot delete voices, because they are in the home directory.
  The control panel needs a button that deletes them, and US-9.1.2 a sentence about it.

**Flatpak and Snap** are not planned. Both put the application in a sandbox, while
Luminos needs the X server's global input and screen capture. Look again after E8,
when capture goes through the desktop portal.

## 3. macOS (E12)

- An application bundle in a disk image, for Apple silicon and Intel, built on macOS.
- **Signing and notarising** need a paid Apple Developer account, 99 USD a year [2].
  The bundler signs with a Developer ID certificate, sends the application to Apple's
  notary service and attaches the ticket, from environment variables (`APPLE_*`).
- The hardened runtime is required for notarising. The web view and the speech library
  may need entitlements; find out which in the epic.
- macOS ties the Screen Recording and Accessibility permissions to the signature. Test
  permission dialogs with a properly signed build, since a build without a stable
  signature asks again each time.
- An `.icns` icon, and the texts that explain each permission.

## 4. OpenBSD (E15)

- Tauri has no bundler for OpenBSD. Luminos becomes a **port**, built from source by the
  ports system and signed by the project with `signify`.
- Ports build without a network. No build script may download anything, which rules
  out the prebuilt speech library: sherpa-onnx and ONNX Runtime must build from
  source there. Whether they do is unknown and worth a day before E15 is planned.
- WebKitGTK 4.1 and espeak-ng 1.52.0 are in the ports tree. `cpal` has no sndio back
  end that we found.
- No hosted CI has OpenBSD. A virtual machine is the test host (R11).

## 5. Windows (E18)

| Format | For                           | Notes                                                                         |
| ------ | ----------------------------- | ----------------------------------------------------------------------------- |
| NSIS   | One user, and silent installs | Can install without administrator rights                                      |
| MSI    | Organisations (US-20.1)       | Built with WiX, which runs on Windows only and needs its VBScript feature [3] |

- WebView2 is part of Windows 11.
- **Signing.** Unsigned programs are blocked or warned about. Azure Artifact Signing
  costs about 10 USD a month, for organisations in the USA, Canada, the EU and the UK,
  and for individuals in the USA and Canada only. A certificate from an authority costs
  150 to 300 USD a year. An EV certificate has not bypassed the SmartScreen warning
  since 2024: reputation grows with downloads under one identity [4]. Who signs
  depends on OQ-5.
- **Magnifying elevated windows and the secure desktop** may need the `uiAccess`
  privilege. By default Windows gives it only to signed programs in a secure location
  such as `Program Files` [5]. That rules out the per-user installation. Decide it in
  E17, together with R9 and SEC-03.

## 6. Releases

**Signatures and proofs (SEC-07.3)**

| What               | How                                                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Every file         | `SHA256SUMS` with a detached signature. The release page shows the commands to check it                                        |
| rpm                | Signed inside, by the bundler (`TAURI_SIGNING_RPM_KEY`)                                                                        |
| deb                | Not signed inside: the bundler offers no way, apt checks repositories and not files, and Debian removed `dpkg-sig` in 2023 [6] |
| AppImage           | Signed inside, and for the updater (§8). Set `APPIMAGETOOL_FORCE_SIGN=1`, or a failed signature does not fail the build        |
| Origin             | GitHub artifact attestations, which are free for public repositories [7]                                                       |
| List of components | CycloneDX: `cargo-cyclonedx` for Rust, a second file for `ui/`, and the voice files                                            |

Keys are kept offline, with a copy, and the workflow has only a signing subkey. Losing
the updater's key means that no installed copy can update any more.

**The workflow**, started by a tag `vX.Y.Z`:

1. Check that the four version fields and the changelog agree with the tag.
2. Run the whole CI.
3. Build on the oldest supported Ubuntu with `tauri build -- --profile dist`; without
   the argument the CLI takes `release`. Fail above the size budget.
4. Install each package on a clean Ubuntu LTS and Fedora, start it, upgrade from the
   release before, remove it.
5. Sign, attest, write the component lists and `SHA256SUMS`.
6. Create a **draft** release. A person publishes it after trying it on real hardware.

Rules for it:

- Pin actions to a commit and the toolchain to a version. `ci.yml` uses moving tags
  (`@v4`, `@stable`), which SEC-07.1 does not allow for a build that people install.
- Signing keys live in a protected environment that needs approval, out of reach of
  pull requests.
- Packages are built only on their own platform. Cross-building was rejected: Tauri
  supports it only in part, and it cannot be tested.
- Reproducible builds are a goal, not a promise. Start with `--locked` and with build
  paths removed from the binary.

**Measure what ships.** `dist` optimises for size, and frame times (NFR-01) may differ
from `release`. With 11.6 MB of 50 there is room for `opt-level = 3`; decide by
measuring. `panic = "abort"` ends magnification when any thread panics, which matters
from E10 on ([speech](speech.md#4-isolation-and-recovery-sec-06-us-1014)).

## 7. Voice files

Voices are downloaded after installation, never packaged, except in an optional
archive for computers without a network.

- **Source.** Copies under our control, as assets of a release that is never changed.
  The upstream packages have been replaced under the same name before
  ([speech](speech.md#5-voices-and-files)).
- **Manifest.** A list compiled into the program: identifier, language, size, licence,
  address and SHA-256. A new voice needs a new version of Luminos, and in return no
  list from the network has to be trusted.
- **Download.** Only after the user asks (SEC-02.2), to a temporary file, with progress,
  resuming and cancelling. Check the hash, unpack without following paths out of the
  target, then rename into place (SEC-05, SEC-07.2). A wrong hash deletes the file and
  says so.
- **Place.** `$XDG_DATA_HOME/luminos/models/` on Linux, with the platform's equivalent
  elsewhere. Settings stay in the configuration directory.
- **Client.** Rust, not the web view, which has no network access (SEC-04).

## 8. Updates

SEC-02 allows a check only if the user turned it on. It asks for one static file on the
release page and sends nothing about the user.

| Installed from           | Update                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------ |
| deb, rpm                 | Luminos says that there is a new version and opens the release page                  |
| AppImage, macOS, Windows | `tauri-plugin-updater` downloads it, checks its signature and installs it on request |
| OpenBSD port             | The system's `pkg_add -u`                                                            |

- The plugin can install deb and rpm files too, but needs administrator rights for it.
  That is the package manager's work (SEC-03).
- Never install or restart unasked: the magnifier may be all that lets the user see
  the screen.
- An apt and a dnf repository would update deb and rpm users properly. They mean
  hosting and another key; decide after 1.0.0.

## 9. Size budget (NFR-05: 50 MB without voices)

| Part                                            | Size on Linux x86_64                            |
| ----------------------------------------------- | ----------------------------------------------- |
| Application, `dist` settings, no speech         | 11.6 MB, measured                               |
| sherpa-onnx and ONNX Runtime, linked statically | up to 32.5 MB, measured as a small test program |
| espeak-ng with the data of all languages        | about 14 MB, where it is not a dependency       |

The first two make 44.1 MB on disk. All three make about 58 MB, so a bundled espeak-ng
must carry only the languages of the voices offered, or the runtime becomes a separate
download (R7). As a compressed download everything is far smaller: the first two parts
come to about 12 MB. NFR-05 does not say which of the two sizes it means.

## 10. Sources

All read on 2026-12-23.

1. <https://v2.tauri.app/distribute/appimage/>
2. <https://v2.tauri.app/distribute/sign/macos/>
3. <https://v2.tauri.app/distribute/windows-installer/>
4. <https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options>
5. <https://learn.microsoft.com/en-us/windows/security/application-security/application-control/user-account-control/settings-and-configuration>
6. <https://tracker.debian.org/pkg/dpkg-sig>
7. <https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations>

Bundler, updater and CLI: <https://v2.tauri.app/distribute/>. On this day
`tauri` was at 2.13.1, `tauri-plugin-updater` at 2.14.1 and `cargo-cyclonedx` at
0.5.10. The repository pins `tauri` 2.11.2.
