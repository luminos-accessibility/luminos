# Rendering

| Field        | Value                                                                     |
| ------------ | ------------------------------------------------------------------------- |
| Last updated | 2026-12-23                                                                |
| Covers       | How a magnified frame is made, and the design of what E5 and E6 add       |
| Built        | Full-screen magnification on Linux X11 (E2 to E4), with the defects in §6 |
| Planned      | Everything in §7 to §11                                                   |

How the screen is captured and the overlay window controlled on each platform is in
[platform back ends](platform-backends.md). Drawing text again instead of
enlarging it (E13) has its own report:
[font re-rendering](../research/font-re-rendering.md).

Nobody has yet confirmed the picture on a real desktop. CI has never presented a
frame: under Xvfb no graphics adapter can draw to a window, so the tests render
off screen or stop at the clear.

## 1. One frame

```text
timer thread (every 16.666 ms), input threads, IPC commands
    set the dirty flag
main thread, when the event loop has handled its events
    dirty flag set?  no: return
    load the state (lock-free)
    magnification off, or no capture: present a transparent frame, done
    advance the tracking engine once     tracked point
    compute_source_region                part of the screen to show
    capture_region                       pixels (CPU)
    upload to the source texture         GPU
    one render pass, full-screen triangle, magnify shader
    present (waits for the display)
```

- **One thread.** Capture, rendering and the wait for the display run on the main
  thread, which the control panel shares. A slow capture also slows the panel.
- **A timer, not a redraw request.** Tauri's `run` loop offers neither
  `ControlFlow` nor `request_redraw`, and its GTK event loop does not report
  "events cleared" steadily by itself. A thread therefore wakes the main thread
  60 times a second ([event loop](../research/event-loop.md)). The timer is not in
  step with the display.
- **Lock-free state.** `AppState` sits in an `ArcSwap`. Writers replace it, the
  renderer never waits.
- **Tracking advances once per frame.** Computing the region and capturing it are
  separate calls so that a retry cannot move the view twice.
- **Off still draws.** With magnification off, a fully transparent frame is
  presented on every tick. Presenting it once would do.

## 2. Coordinates

| Space          | Used by                                                          | Unit and origin                                                        |
| -------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Virtual screen | `ScreenRect`, `ScreenPoint`, the input events, the source region | Physical pixels, integers; origin at the top left of the whole desktop |
| Display-local  | Inside the capture back end only                                 | Physical pixels from the display's top left                            |
| Texture        | Shaders                                                          | 0 to 1, origin at the top left                                         |

Rules:

- Everything that crosses a crate boundary is in **physical pixels of the virtual
  screen**. A back end converts from what its platform reports.
- The comment on `ScreenCapture::capture_frame` calls the region display-local.
  The X11 back end takes virtual-screen coordinates and subtracts the display's
  origin itself. The code is right, the comment is not.
- The rule is broken in two places when the display is scaled (§6).

## 3. Which part of the screen

`compute_source_region` (`luminos-gpu/src/viewport.rs`) divides the viewport by the
zoom, rounds up, centres the result on the tracked point and moves it back inside
the screen. The region is always completely on the screen, so every corner can be
reached.

| Zoom | Region at 1920x1080 | Data per frame | Region at 3840x2160 | Data per frame |
| ---- | ------------------- | -------------- | ------------------- | -------------- |
| 1.5x | 1280x720            | 3.69 MB        | 2560x1440           | 14.75 MB       |
| 2x   | 960x540             | 2.07 MB        | 1920x1080           | 8.29 MB        |
| 5x   | 384x216             | 0.33 MB        | 768x432             | 1.33 MB        |
| 10x  | 192x108             | 0.08 MB        | 384x216             | 0.33 MB        |
| 20x  | 96x54               | 0.02 MB        | 192x108             | 0.08 MB        |

Only the region is captured. Low zoom is the expensive end.

The tracked point comes from `TrackingEngine` (`luminos-core/src/tracking.rs`):

| Rule        | Default | Effect                                                                                   |
| ----------- | ------- | ---------------------------------------------------------------------------------------- |
| Dead zone   | 0.2     | The view stays still while the pointer is in the central 20% of the region, in both axes |
| Edge margin | 0.15    | Within 15% of the region's edge the target moves on by the depth into that margin        |
| Smoothing   | 0.2     | Each frame covers 20% of the remaining distance                                          |

The first position is taken without smoothing. The values are constants; no setting
changes them.

**The pointer can leave the view.** Smoothing lags behind a fast movement. By
calculation, after a jump of 500 pixels at 20x the pointer is outside the region
for about 11 frames, 0.18 s. A11Y-07.1 does not allow that. The remedy is a limit
after smoothing: move the region at least far enough to contain the pointer.
A11Y-06.2 also needs a way to turn smoothing off.

## 4. On the GPU

| Part         | Choice                                                                    | Why                                                                                       |
| ------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Texture      | `Rgba8UnormSrgb`, reused, allocated 1.5 times the frame in each direction | A small zoom change does not allocate again. The spare area causes the first defect in §6 |
| Colour space | sRGB texture and sRGB surface, so the shader works on linear light        | Mixing gamma-encoded colours darkens edges                                                |
| Byte order   | A flag in the uniforms swaps red and blue                                 | `xcap` returns RGBA on X11; shared memory and other platforms return BGRA                 |
| Scaling      | Bilinear (one sample) or bicubic (Catmull-Rom, 16 samples)                | Chosen from the settings at start-up only; no command changes it                          |
| Blending     | Premultiplied alpha; falls back to postmultiplied, then opaque            | A transparent overlay needs it. Opaque means a black screen when magnification is off     |
| Present mode | Always `Fifo`, at most two frames queued                                  | No tearing. The `present_mode` setting is not read                                        |
| Adapter      | Low-power preferred; Vulkan or OpenGL on Linux                            | The integrated GPU is the reference (NFR-01). The `gpu_preference` setting is not read    |

`present_mode`, `gpu_preference`, `smooth_scrolling`, `tracking_mode`,
`color_filter`, `cursor` and the lens and docked fields are saved in
`config.toml`, and nothing in rendering reads them yet. `target_fps` is only
repeated in the timing summary.

**When something fails.** A lost or outdated surface is configured again and the
frame tried once more. The two cases are recognised by their error text. The loss of
the whole device is not handled. When a capture fails, nothing is drawn and the
last picture stays, with a warning in the log after 60 failures in a row. That is a
frozen screen, which A11Y-02.3 forbids: after a short run of failures the overlay
should become transparent and the control panel should say why.

## 5. Frame timings

`FrameTimings` keeps the last 120 frame times and gives the average, 99th
percentile, minimum and maximum through `get_frame_timings`. After 300 recordings
in a row with the 99th percentile above 20 ms it logs a warning, above 33 ms an
error. Nothing else happens.

> **The clock starts after the capture.** It covers the upload to the present, so it
> cannot show whether NFR-01 holds. The capture is probably the largest part.

NFR-01 was never measured on the reference hardware (R5). One measurement exists,
of the capture alone: under Xvfb on a fast desktop processor (Core i9-12900K), 200
captures each, on 2026-12-23. It compares methods; it does not predict a real
desktop.

| Median time for one capture              | 1280x720 | 960x540 | 192x108 |
| ---------------------------------------- | -------- | ------- | ------- |
| As shipped, hiding the overlay each time | 9.42 ms  | 2.92 ms | 1.11 ms |
| As shipped, overlay not hidden           | 5.97 ms  | 2.66 ms | 0.95 ms |
| `GetImage` on one lasting connection     | 2.95 ms  | 0.29 ms | 0.02 ms |
| Shared memory on one lasting connection  | 0.21 ms  | 0.08 ms | 0.01 ms |

## 6. Known defects

Found on 2026-12-23 by running the shipped crates, unless the row says otherwise.

| Defect                                                                                                                                                                                                                                                      | Requirement       | Remedy                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The zoom level hardly changes the picture.** The shader stretches the whole texture over the screen, spare area included. At 1080p with a new renderer, 1.5x to 20x all come out at about 1.33x in the top-left corner, and the rest shows unused texture | US-2.1            | Pass the used part of the texture in the uniforms, scale the coordinates by it and keep samples half a texel inside. Bicubic must take its texel size from the texture, not the frame. Or allocate exactly |
| **The overlay flickers.** It is unmapped and mapped again for every captured frame. Read in the code                                                                                                                                                        | US-5.4, A11Y-07.3 | §7                                                                                                                                                                                                         |
| **On a scaled display only part of the screen can be captured.** `xcap` divides sizes by `Xft.dpi`/96. At 200% a 3840x2160 screen is reported as 1920x1080, and regions further right or down are refused                                                   | US-3.1.2, R10     | Take sizes from RandR, in physical pixels                                                                                                                                                                  |
| **On a scaled display the overlay gets the wrong size.** The window builder takes logical pixels and is given physical ones. Read in the code, not run                                                                                                      | US-2.1, R10       | Convert, or set the size in physical pixels after creation                                                                                                                                                 |
| **The pointer does not match the picture.** An X11 capture has no pointer in it, and the real one is drawn over the overlay at its real place, not where the magnified content is. Reasoned, not tested                                                     | A11Y-07           | §9                                                                                                                                                                                                         |

The shader tests missed the first one because their texture has exactly the
frame's size.

## 7. Keeping the overlay out of its own picture (E5)

A captured overlay would be magnified again, without end. Docked mode avoids the
problem (§8). Full-screen and lens need one of these; spike S1 in the
[E5 plan](../plans/epic-05-implementation-plan.md) decides.

| Way                                                                                                                                                | Assessment                                                                                                                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Compose from window pixmaps.** Take each top-level window below the overlay with XComposite's `NameWindowPixmap` and draw them in stacking order | The candidate. The overlay is never touched. Needs a compositing manager; a window that is not redirected or not visible gives an error; a pixmap must be named again after every map or resize. Wallpaper, menus, transparency and shadows are our work |
| **Hide the overlay for each capture** (as shipped, D-12)                                                                                           | Flickers. As a fallback: one lasting connection, and hide only when the region overlaps the overlay                                                                                                                                                      |
| **Capture the root window or the composite overlay window**                                                                                        | Rejected as a way out: the compositing manager has already painted our overlay into them                                                                                                                                                                 |
| **Draw in the composite overlay window**                                                                                                           | Shared with the compositing manager, which paints there too, and a root capture should include it. Not tested                                                                                                                                            |
| **Remove the overlay with an input shape**                                                                                                         | Rejected: an input shape changes who gets clicks, not what is captured                                                                                                                                                                                   |

([Composite protocol](https://gitlab.freedesktop.org/xorg/proto/xorgproto/-/raw/master/compositeproto.txt),
read 2026-12-23.) Other platforms can exclude a window from capture; Wayland has no
portable way ([platform back ends](platform-backends.md)).

**Shared memory.** Whatever S1 chooses should use `ShmGetImage` with one lasting
connection. It returns BGRA, which the shader already handles. The Cargo feature
`xshm` exists and does nothing. This is the remedy for R4.

## 8. Lens and docked modes (E5)

|                | Docked                                                   | Lens                                                                 |
| -------------- | -------------------------------------------------------- | -------------------------------------------------------------------- |
| Overlay window | Resized to the strip                                     | Stays full-screen, transparent outside the lens                      |
| Source region  | Strip size / zoom, inside the screen **minus the strip** | Lens size / zoom, inside the screen                                  |
| Self-capture   | Impossible by construction                               | Possible, so §7 applies                                              |
| Shape          | Rectangle                                                | Rectangle, or an ellipse masked per pixel with a one-pixel soft edge |
| Size           | 10% to 90% of the screen, at any edge                    | Width and height                                                     |

- The lens is centred on the pointer and may leave the screen in part. Its region
  may not, so near an edge the region stops while the lens moves on. The shader
  then has to offset the picture so that what is under the pointer is still in the
  visible part of the lens (US-5.2.3).
- The border needs two contrasting colours to be visible on any background.
- While the pointer is on the strip itself, the strip shows the nearest part of the
  remaining screen.
- The renderer needs a destination rectangle and a shape besides the region.
  `OverlayMode` in `luminos-types` already carries them.

Today `magnification.mode` is stored and announced, and the renderer ignores it.

## 9. Colours and pointer aids (E6)

Order of the passes: magnify, colour filter, pointer aids. With no filter and no
aids, one pass is enough. The filter comes before the aids so that a chosen
crosshair colour is not inverted.

**Filters** (US-6.1). Greyscale, inversion and the two-colour schemes are a 4x4
matrix with an offset; brightness and contrast fit into the same matrix. "Inverted,
but leaves pictures alone" needs more than a matrix. Inverting lightness and keeping
the hue, with the weights 0.2126, 0.7152 and 0.0722, keeps colours recognisable but
does not recognise pictures.

> **Decide the colour space first.** The shader works on linear light. Inverting
> there looks different from the inversion people know, which works on encoded
> values: mid-grey, 0.21 in linear light, becomes 0.79, which looks like a very light
> grey (0.90 encoded). Contrast around 0.5 has the same problem. Convert to encoded
> values for the filter, or choose the constants for linear light.

**Pointer aids** (US-6.2). In full-screen mode Luminos has to draw the pointer
itself, at (pointer − region origin) × zoom, and hide the real one. On X11 the XFixes
extension offers both parts, `GetCursorImage` and `HideCursor`. If Luminos crashes,
the real pointer must come back (NFR-09); X11 should do that when the connection
closes. Not tested. Working ranges: pointer 1x to 4x, crosshair 1 to 10
pixels, halo radius 10 to 200 pixels. The animation that finds the pointer has a
steady form for reduced motion and flashes at most three times a second.

The need for a drawn pointer does not wait for E6: without it, full-screen mode
shows the pointer in the wrong place.

**Sharper scaling** (US-6.3). The bicubic shader exists and is tested off screen. E6
has to switch it at run time and offer it in the control panel.

## 10. Lowering quality (NFR-08)

Planned; today only the log lines of §5 exist.

| Step | When (99th percentile, whole frame) | What happens                                        |
| ---- | ----------------------------------- | --------------------------------------------------- |
| 1    | Above 20 ms for 5 s                 | The control panel says so                           |
| 2    | Above 33 ms for 10 s                | Bicubic becomes bilinear and the halo is dropped    |
| 3    | Average above 33 ms for 30 s        | The frame rate or the internal resolution is halved |
| Back | Below 16.7 ms for 30 s              | One step up                                         |

The user can turn steps 2 and 3 off. The figures are starting points. The capture
must be inside the measurement first.

## 11. Less work per frame

In the order of expected use; none is built.

1. **One lasting X11 connection and shared memory** (§5, §7).
2. **Draw only when something changed.** XDamage reports changes on X11. With
   nothing moving, no frame is needed. When most of the screen changes, tracking the
   parts costs more than it saves.
3. **Capture off the main thread**, so that a slow capture does not hold up the
   control panel.
4. **No copy through main memory**: DMA-BUF on Wayland, IOSurface on macOS, DXGI
   textures on Windows.
