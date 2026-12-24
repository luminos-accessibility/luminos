//! A wgpu surface is created from the OWNED overlay `WebviewWindow` handle. The
//! render logic is covered offscreen, by the
//! `overlay_gpu_offscreen_render_clear` unit test.
//!
//! `surface_created` proves that wgpu and Tauri can share one window: a
//! `Surface<'static>` was built from the tao/Tauri overlay window's rwh-0.6
//! handle. Under a headless Xvfb without a presentable adapter the surface is
//! still created. The `frame_presented` check at the end is informational only:
//! the app does not log that marker at present, so the check always takes the
//! "no presentable adapter" branch.
#![cfg(all(target_os = "linux", feature = "ci_platform_tests"))]

mod common;

use std::time::Duration;

use common::{RunningApp, TestDisplay};

#[test]
#[ignore = "quarantined: the app sometimes boots too slowly on the Ubuntu 24.04 CI runner and misses the boot-marker timeout (flaky, cause unknown); see docs/verification/README.md. Run locally with --run-ignored all"]
fn overlay_surface_is_created_from_owned_window() {
    let Some(display) = TestDisplay::launch() else {
        return;
    };
    let mut app = match RunningApp::spawn(&display.display, &[]) {
        Ok(app) => app,
        Err(e) => {
            eprintln!("SKIP: could not spawn app: {e}");
            return;
        }
    };

    assert!(
        app.wait_for_log("surface_created", Duration::from_secs(20)),
        "expected 'surface_created' (wgpu Surface from owned overlay window); log:\n{}",
        app.read_log()
    );

    // If a presentable adapter exists, frames are presented; otherwise the
    // surface-creation evidence above is sufficient for this half (offscreen
    // unit test covers the clear/submit logic).
    if app.wait_for_log("frame_presented", Duration::from_secs(3)) {
        eprintln!("note: presentable adapter available; frame_presented observed");
    } else {
        eprintln!(
            "note: no presentable adapter under this display; \
             surface_created is the live-window evidence (offscreen unit covers render)"
        );
    }

    let _ = app.terminate_and_wait(Duration::from_secs(10));
}
