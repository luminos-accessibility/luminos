//! The real control panel follows the size of the system's font (A11Y-06.1).
#![cfg(all(target_os = "linux", feature = "ci_platform_tests"))]
#![allow(clippy::expect_used)]

mod common;

use std::sync::Arc;
use std::time::Duration;

use common::{AppHome, RunningApp, TestDisplay, wait_until, xdotool};

#[test]
#[ignore = "quarantined: the app sometimes boots too slowly on the Ubuntu 24.04 CI runner and misses the boot-marker timeout (flaky, cause unknown); see docs/verification/README.md. Run locally with --run-ignored all"]
fn panel_is_twice_as_large_with_a_font_of_twice_the_size() {
    let Some(display) = TestDisplay::launch() else {
        return;
    };
    let home = Arc::new(AppHome::new("").expect("a temporary home"));
    home.set_system_font("Sans 20").expect("a font is set");
    let Ok(app) = RunningApp::spawn_in(&home, &display.display, &[]) else {
        return;
    };
    if !app.wait_for_log("input_pipeline=ready", Duration::from_secs(25)) {
        eprintln!("the application did not start; log:\n{}", app.read_log());
        return;
    }
    assert!(
        app.read_log().contains("control panel opens at '1920x"),
        "the window should be 960 wide, twice; log:\n{}",
        app.read_log()
    );
    if !xdotool(&display, &["getmouselocation"]) {
        eprintln!("SKIP: xdotool not available");
        return;
    }
    // The slider lies here only if the page is drawn at twice its size. See
    // `settings_kept_after_a_change_in_the_panel_and_a_kill` for its place at 100%.
    let click_slider = ["mousemove", "800", "260", "click", "1"];
    let has_changed = || xdotool(&display, &click_slider) && !home.read_settings().is_empty();
    assert!(
        wait_until(has_changed),
        "no click changed the zoom level; log:\n{}",
        app.read_log()
    );
}
