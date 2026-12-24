# Technology evaluation, March 2026

| Field        | Value                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------------- |
| Evaluated    | 2026-03-13 to 2026-03-16, before any code was written                                                           |
| Last updated | 2026-12-23: compared with the code and with today's releases                                                    |
| Covers       | Application framework, GPU layer, screen capture, speech engine, windowing; docking and focus tracking in short |

## Question

Which technologies let Luminos magnify at up to 20x in real time, speak without a
network, run on Linux X11 first and later on Wayland, macOS, OpenBSD and Windows,
and stay compatible with GPLv3?

This report keeps the reasons for the first choices and says what became of them.
What Luminos uses today, with exact versions, is in
[TECH_STACK.md](../TECH_STACK.md).

## Short answer

| Area           | Chosen in March 2026                           | In the code today                                     | Verdict        |
| -------------- | ---------------------------------------------- | ----------------------------------------------------- | -------------- |
| Framework      | Tauri 2 with React, for the control panel only | Tauri 2.11.2, which also owns the overlay window      | Kept, wider    |
| GPU layer      | wgpu 28                                        | wgpu 29.0.3                                           | Kept           |
| Screen capture | xcap instead of scap                           | xcap on X11                                           | Kept, doubtful |
| Windowing      | winit for the overlay                          | tao, through Tauri, with x11rb for X11 properties     | Replaced       |
| X11 input      | rdev                                           | x11rb with XInput2                                    | Replaced       |
| Speech         | Kokoro through sherpa-rs, espeak-ng beside it  | Nothing built; sherpa-rs was abandoned and is removed | Open           |

The main idea held: a webview for the settings, a native GPU surface for the
magnified view, and one interface per platform service. Two of the libraries
around it did not.

## Findings

### Application framework: Tauri 2

The control panel is a settings window. It has to be accessible and quick to
build, not fast. Tauri gives it a system webview, typed calls into Rust, a tray
icon and packaging.

| Alternative                       | Why it lost                                                                                                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Native Rust UI (iced, egui, GPUI) | Fewer ready-made controls for a settings window. The overlay gains nothing from them, as it draws with wgpu.                                                             |
| Electron                          | Ships a browser with every copy: a larger download (NFR-05) and more memory. The memory and size figures quoted in March came from a forum post and were not reproduced. |

### GPU layer: wgpu

One API and one shader language (WGSL) over Vulkan, Metal, DirectX 12 and OpenGL.
Magnification is one textured triangle, which is little work for any GPU.

| Alternative        | Why it lost                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------------- |
| Skia (`skia-safe`) | A 2D drawing library. Its strengths, text and paths, were not needed, and its build is heavy. |

If text is ever drawn again at high zoom, the first argument against Skia weakens;
see [font-re-rendering.md](font-re-rendering.md).

### Screen capture: xcap

scap was the first plan. On Linux it captures through PipeWire, which needs a
desktop portal that many X11 sessions do not run. xcap asks the X server directly.

| Alternative                                           | Why it lost                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| scap                                                  | No direct X11 path; a beta. Its last release is still 0.1.0-beta.1 of 2025-08-04 [1]. |
| Own code per platform (x11rb, ScreenCaptureKit, DXGI) | Most control and speed, three times the code. Put off, not refused.                   |

Two costs were known and accepted. xcap returns pixels in main memory, so every
frame is copied to the GPU. And on X11 it uses `GetImage`, a round trip that copies
the image through the X connection, not the shared-memory extension.

### Speech: Kokoro through sherpa-onnx

Three things decided it: Piper's repository was archived in October 2025, Kokoro's
model is Apache-2.0 and was judged more natural, and sherpa-onnx runs Kokoro,
Piper's voices and others behind one interface.

| Alternative                    | Why it lost                                                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Piper as the main voice        | Archived, and judged less natural. Its voices stay as the fallback for languages Kokoro lacks.                   |
| Supertonic                     | The model licence (OpenRAIL-M) restricts use.                                                                    |
| The system's voice only        | Quality differs by platform, and is poor on Linux. Kept as the fallback without a download (US-11.5.3).          |
| Linking espeak-ng into Luminos | Allowed, as both are GPLv3. A separate process was preferred so that a crash cannot stop magnification (SEC-06). |

"More natural" was the opinion of online forums, not a listening test.

### Windowing: winit

winit offered everything the overlay needs: transparent, borderless, on top and
click-through windows, and a handle wgpu can draw to. tao, Tauri's fork of winit,
was put aside as too closely tied to Tauri.

### Docking and focus tracking

| Platform | Reserving a screen edge (E5, E12, E15, E17)                                             | Following the focus (E7, E12, E15, E18)        |
| -------- | --------------------------------------------------------------------------------------- | ---------------------------------------------- |
| X11      | `_NET_WM_STRUT_PARTIAL`, if the window manager honours it                               | AT-SPI over D-Bus (`atspi` crate)              |
| macOS    | No public interface found. A floating panel covers the edge; windows can lie behind it. | `AXUIElement`, with the user's permission      |
| Windows  | The AppBar interface                                                                    | UI Automation focus events                     |
| OpenBSD  | As X11                                                                                  | Nothing in the base system; follow the pointer |

None of this is built. The rows for macOS and Windows were not checked again in
December.

## What happened since

### Kept

- **Tauri, React and TypeScript** (E4, June 2026), with typed calls generated by
  tauri-specta.
- **wgpu**, through one major upgrade. The renderer has a bilinear and a bicubic
  shader; the choice is made at start-up
  ([overlay_gpu.rs](../../crates/luminos-app/src/overlay_gpu.rs)).
- **xcap**, for listing monitors and capturing a region
  ([capture.rs](../../crates/luminos-platform/src/linux_x11/capture.rs)).

### Changed

- **winit became tao.** E2 opened the overlay with winit (2026-03-28). E4 replaced it
  with a second Tauri window (2026-06-06), because a second event loop beside
  Tauri's is not workable on every platform. The tie to Tauri that counted against
  tao in March is why it won. The reasons are in [event-loop.md](event-loop.md).
- **x11rb does what neither offers:** stacking, input shape and window properties,
  on the window Tauri created
  ([window.rs](../../crates/luminos-platform/src/linux_x11/window.rs)).
- **rdev was never used.** E3 reads XInput2 through x11rb (2026-03-29): x11rb was
  there already, and rdev has had no release since 2023-06-26 [1].
  How the events are selected has a defect; the
  [E5 plan](../plans/epic-05-implementation-plan.md) repairs it.
- **winit is still a dependency** of `luminos-core` and `luminos-gpu`, for an unused
  trait implementation and for tests. The application starts no winit loop.

### Not built

`luminos-tts` is an empty crate. cpal and arboard are declared and
pinned, but no code calls them. sherpa-rs, atspi and ashpd were too, until 2026-12-23. No macOS, OpenBSD, Windows or Wayland back end
exists, and CI runs on Linux only.

### What moved outside

Checked on crates.io on 2026-12-23 [1]:

| Crate       | March  | Pinned | Newest stable | Note                                                           |
| ----------- | ------ | ------ | ------------- | -------------------------------------------------------------- |
| tauri       | 2.x    | 2.11.2 | 2.13.1        | 3.0.0-alpha.7 exists; its wry runtime still uses tao and GTK 3 |
| wgpu        | 28.0.0 | 29.0.3 | 31.0.1        | Six major versions between July 2025 and December 2026         |
| xcap        | 0.9.1  | 0.9.11 | 0.11.0        | Released 2026-12-22; still without shared memory on X11 [2]    |
| x11rb       | —      | 0.13.2 | 0.14.0        |                                                                |
| sherpa-rs   | 0.6.8  | —      | 0.6.8         | **Deprecated**, repository archived [3]                        |
| sherpa-onnx | —      | —      | 2.0.4         | The official Rust interface that replaces sherpa-rs            |

## What the evaluation got wrong

1. **Kokoro's speed.** March quoted a real-time factor (computing time divided by
   the length of the speech; below 1 is faster than real time) of 0.25 to 0.4 on a
   Raspberry Pi 4. The sherpa-onnx project publishes about ten times that [4]:

   | Model                       | 1 thread | 4 threads |
   | --------------------------- | -------- | --------- |
   | Kokoro 1.0 (multi-language) | 7.635    | 3.191     |
   | Kokoro 0.19 (English)       | 6.629    | 2.774     |
   | Piper, `lessac` medium      | 0.774    | 0.357     |

   So Kokoro cannot keep up on such a computer, and Piper can. On a fast
   desktop processor (i9-12900K, four threads) we measured 261 ms for a sentence of four
   words with Kokoro and 30 ms with a Piper voice
   ([speech](../design/speech.md#2-findings-that-change-the-plan)). So Kokoro is unlikely
   to start within 200 ms (NFR-04), and a Piper voice may.

2. **Kokoro's size.** The 4-bit file is 305 MB, not about 80 MB. The smallest one is
   86 MB (`q8f16`), the 8-bit one 92 MB, the full one 326 MB [5].
3. **xcap on OpenBSD.** It was "expected to work". xcap 0.9.11 has code for Linux, macOS,
   Windows, Android and OpenHarmony only and selects it by operating system, so it cannot be
   built there, although
   [our manifest](../../crates/luminos-platform/Cargo.toml) lists it for OpenBSD.
4. **Multisampling for smooth text.** It smooths the edges of shapes, not of what is
   painted on them. The magnified view is one triangle that covers the screen, so it
   would change nothing, and the code does not use it.
5. **Adjustable frame rate.** It was to follow from wgpu's present modes. The code
   uses vertical sync only, and the `target_fps` setting only labels the timing
   summary.
6. **Frame times.** The table of expected times (2 to 8 ms per frame) was an
   estimate. Nothing has been measured on real hardware (R5).

## What it means for Luminos

- **Capture is the choice most likely to change.** A back end of our own on x11rb,
  with shared memory, would serve Linux and OpenBSD alike, spare the copy through
  the X connection, and drop xcap's PipeWire and Wayland parts, which are built
  although only its X11 path is used. x11rb is a dependency already. E5 measures
  capture first (R4) and has to change how the overlay is kept out of the picture
  anyway (R3, US-5.4).
- **Choose the speech stack again when E10 is planned.** Start from the official
  `sherpa-onnx` crate. Measure Kokoro and Piper on the slowest supported computer in
  the spike R6 asks for, and let a slow computer use the lighter voice.
- **Remove what is declared but unused** until its epic arrives. cpal and arboard are left. Unused dependencies
  are built, audited and upgraded for nothing (SEC-07).
- **Upgrade wgpu and Tauri between epics** (R12). The longer the wait, the more
  majors at once.
- **Keep the interfaces.** winit was replaced behind the `WindowManager` trait without a
  change to its methods or to `luminos-core`. That is some evidence for one trait per
  platform service.

## Open points

- Frame, capture and start-up times on the reference hardware: E5.
- Whether Kokoro, or any neural voice, meets NFR-04 on a low-end laptop: E10.
- The size of the speech runtime against NFR-05 (R7): a test program was 32.5 MB on disk
  ([packaging](../design/packaging.md#9-size-budget-nfr-05-50-mb-without-voices)); no
  package was built with it.
- Languages. Kokoro 1.0 lists American and British English, Japanese, Mandarin,
  Spanish, French, Hindi, Italian and Brazilian Portuguese [6]. Arabic, in which one
  of our personas needs the interface, is not among them.
- xcap picks its Wayland path when it sees a Wayland session, even under XWayland.
  The application removes those hints at start-up
  ([platform_env.rs](../../crates/luminos-app/src/platform_env.rs)); E8 must undo that.

## Sources

All read on 2026-12-23. Statements about our code were checked in the tree of that
day, statements about dependencies in the source of the pinned versions.

1. [crates.io](https://crates.io): the pages of
   [scap](https://crates.io/crates/scap), [rdev](https://crates.io/crates/rdev),
   [tauri](https://crates.io/crates/tauri), [wgpu](https://crates.io/crates/wgpu),
   [xcap](https://crates.io/crates/xcap), [x11rb](https://crates.io/crates/x11rb) and
   [sherpa-onnx](https://crates.io/crates/sherpa-onnx)
2. [xcap's manifest](https://github.com/nashaofu/xcap/blob/master/Cargo.toml) and
   [lib.rs](https://github.com/nashaofu/xcap/blob/master/src/lib.rs)
3. [sherpa-rs README](https://github.com/thewh1teagle/sherpa-rs), "This crate is
   deprecated"; [Piper's archived repository](https://github.com/rhasspy/piper) and
   its [active GPL successor](https://github.com/OHF-Voice/piper1-gpl)
4. sherpa-onnx, [real-time factors on a Raspberry Pi 4](https://k2-fsa.github.io/sherpa/onnx/tts/pretrained_models/rtf.html)
5. [Kokoro 1.0 ONNX files](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/main/onnx)
6. Kokoro, [VOICES.md](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)
