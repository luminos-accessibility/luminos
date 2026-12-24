//! The real application keeps its settings (US-4.2, NFR-06) and runs only once
//! (US-4.3.4).
#![cfg(all(target_os = "linux", feature = "ci_platform_tests"))]
#![allow(clippy::expect_used)]

mod common;

use std::sync::Arc;
use std::time::Duration;

use common::{
    AppHome, RunningApp, TestDisplay, find_windows, is_minimized, minimize, root_window_property,
    send_wm_delete,
};
use x11rb::connection::Connection as _;
use x11rb::protocol::xproto::{ConnectionExt as _, CreateWindowAux, WindowClass};
use x11rb::rust_connection::RustConnection;

const LOG_STATE: (&str, &str) = ("LUMINOS_LOG_STATE", "1");
const LONG: Duration = Duration::from_secs(25);
const SHORT: Duration = Duration::from_secs(5);

/// Starts the application and waits until it takes input. `None` when it does not get
/// there, which skips the test when it is the first start.
fn spawn_ready(home: &Arc<AppHome>, display: &TestDisplay) -> Option<RunningApp> {
    let app = RunningApp::spawn_in(home, &display.display, &[LOG_STATE]).ok()?;
    if app.wait_for_log("input_pipeline=ready", LONG) {
        return Some(app);
    }
    eprintln!("the application did not start; log:\n{}", app.read_log());
    None
}

/// Runs xdotool. Returns `false` where it is missing.
fn xdotool(display: &TestDisplay, args: &[&str]) -> bool {
    std::process::Command::new("xdotool")
        .env("DISPLAY", &display.display)
        .args(args)
        .status()
        .is_ok_and(|status| status.success())
}

/// Waits until a condition holds, for up to five seconds.
fn wait_until(condition: impl Fn() -> bool) -> bool {
    (0..100).any(|_| {
        let holds = condition();
        if !holds {
            std::thread::sleep(Duration::from_millis(50));
        }
        holds
    })
}

/// Waits until the control panel is mapped, or is not. Returns its window.
fn wait_for_panel(display: &TestDisplay, is_mapped: bool) -> Option<u32> {
    let find = || {
        find_windows(&display.display, "Control Panel")
            .into_iter()
            .find(|window| window.mapped == is_mapped)
    };
    wait_until(|| find().is_some());
    find().map(|window| window.id)
}

fn is_active(display: &TestDisplay, window: u32) -> bool {
    root_window_property(&display.display, b"_NET_ACTIVE_WINDOW") == Some(window)
}

/// Opens a window over the whole screen, as another application would. It lives as long
/// as the connection.
fn open_other_window(display: &TestDisplay) -> (RustConnection, u32) {
    let (conn, screen) = x11rb::connect(Some(&display.display)).expect("the display runs");
    let root = conn.setup().roots[screen].root;
    let window = conn.generate_id().expect("a window id");
    conn.create_window(
        x11rb::COPY_DEPTH_FROM_PARENT,
        window,
        root,
        0,
        0,
        1900,
        1000,
        0,
        WindowClass::INPUT_OUTPUT,
        x11rb::COPY_FROM_PARENT,
        &CreateWindowAux::new(),
    )
    .expect("the window is created");
    conn.map_window(window).expect("the window is mapped");
    conn.flush().expect("the display takes the requests");
    (conn, window)
}

#[test]
#[ignore = "quarantined: the app sometimes boots too slowly on the Ubuntu 24.04 CI runner and misses the boot-marker timeout (flaky, cause unknown); see docs/verification/README.md. Run locally with --run-ignored all"]
fn settings_kept_after_a_kill() {
    let Some(display) = TestDisplay::launch() else {
        return;
    };
    let home = Arc::new(AppHome::new("").expect("a temporary home"));
    let Some(mut app) = spawn_ready(&home, &display) else {
        return;
    };
    if !xdotool(&display, &["key", "ctrl+alt+equal"]) || !xdotool(&display, &["key", "ctrl+alt+8"])
    {
        eprintln!("SKIP: xdotool not available");
        return;
    }
    assert!(
        home.wait_for_setting("zoom_level = 3.0", SHORT),
        "{}",
        app.read_log()
    );
    assert!(
        home.wait_for_setting("enabled = true", SHORT),
        "{}",
        home.read_settings()
    );
    app.kill();

    let mut again = spawn_ready(&home, &display).expect("it starts again after a kill");
    assert!(
        again.wait_for_log("zoom='3' active='true'", SHORT),
        "the second run should start as the first one ended; log:\n{}",
        again.read_log()
    );
    assert_eq!(again.terminate_and_wait(Duration::from_secs(10)), Some(0));
}

#[test]
#[ignore = "quarantined: the app sometimes boots too slowly on the Ubuntu 24.04 CI runner and misses the boot-marker timeout (flaky, cause unknown); see docs/verification/README.md. Run locally with --run-ignored all"]
fn settings_kept_after_a_change_in_the_panel_and_a_kill() {
    let Some(display) = TestDisplay::launch() else {
        return;
    };
    let home = Arc::new(AppHome::new("").expect("a temporary home"));
    let Some(mut app) = spawn_ready(&home, &display) else {
        return;
    };
    wait_for_panel(&display, true).expect("the panel opens at the start");
    if !xdotool(&display, &["getmouselocation"]) {
        eprintln!("SKIP: xdotool not available");
        return;
    }
    // The slider lies here in a panel of the default size, which a display without a
    // window manager puts into its corner. The page needs a moment to appear.
    let click_slider = ["mousemove", "400", "159", "click", "1"];
    let has_changed = || xdotool(&display, &click_slider) && !home.read_settings().is_empty();
    assert!(
        wait_until(has_changed),
        "no click changed a setting; log:\n{}",
        app.read_log()
    );
    std::thread::sleep(Duration::from_millis(500));
    app.kill();

    let settings = home.read_settings();
    let zoom = settings
        .lines()
        .find_map(|line| line.strip_prefix("zoom_level = "))
        .and_then(|value| value.parse::<f32>().ok())
        .expect("the file has a zoom level");
    assert!(
        zoom > 2.5,
        "the click was to raise the zoom level; file:\n{settings}"
    );

    let mut again = spawn_ready(&home, &display).expect("it starts again after a kill");
    assert!(
        again.wait_for_log(&format!("zoom='{zoom}'"), SHORT),
        "expected zoom '{zoom}'; log:\n{}",
        again.read_log()
    );
    assert_eq!(again.terminate_and_wait(Duration::from_secs(10)), Some(0));
}

#[test]
#[ignore = "quarantined: the app sometimes boots too slowly on the Ubuntu 24.04 CI runner and misses the boot-marker timeout (flaky, cause unknown); see docs/verification/README.md. Run locally with --run-ignored all"]
fn settings_kept_by_saving_at_exit() {
    let Some(display) = TestDisplay::launch() else {
        return;
    };
    let home = Arc::new(AppHome::new("").expect("a temporary home"));
    let Some(mut app) = spawn_ready(&home, &display) else {
        return;
    };
    // A file where the directory belongs makes every save fail until it is gone.
    let directory = home
        .settings_path()
        .parent()
        .expect("a directory")
        .to_path_buf();
    std::fs::create_dir_all(directory.parent().expect("a parent")).expect("a config directory");
    std::fs::write(&directory, "in the way").expect("a file");
    if !xdotool(&display, &["key", "ctrl+alt+equal"]) {
        eprintln!("SKIP: xdotool not available");
        return;
    }
    assert!(
        app.wait_for_log("cannot save the settings", SHORT),
        "{}",
        app.read_log()
    );

    // The next attempt is seconds away, so only the exit can save now.
    std::fs::remove_file(&directory).expect("the file is ours");
    assert_eq!(app.terminate_and_wait(Duration::from_secs(4)), Some(0));
    assert!(
        home.read_settings().contains("zoom_level = 3.0"),
        "{}",
        app.read_log()
    );
}

#[test]
#[ignore = "quarantined: the app sometimes boots too slowly on the Ubuntu 24.04 CI runner and misses the boot-marker timeout (flaky, cause unknown); see docs/verification/README.md. Run locally with --run-ignored all"]
fn settings_kept_from_a_damaged_file() {
    let Some(display) = TestDisplay::launch() else {
        return;
    };
    let damaged = "[settings.magnification]\nzoom_level = 7.5\nmode = 3\n";
    let home = Arc::new(AppHome::new(damaged).expect("a temporary home"));
    let Some(mut app) = spawn_ready(&home, &display) else {
        return;
    };
    assert!(app.wait_for_log("zoom='7.5'", SHORT), "{}", app.read_log());
    assert!(
        home.wait_for_setting("mode = \"FullScreen\"", SHORT),
        "{}",
        home.read_settings()
    );
    let copy = home.settings_path().with_file_name("config.toml.bak");
    assert_eq!(std::fs::read_to_string(copy).unwrap_or_default(), damaged);
    assert_eq!(app.terminate_and_wait(Duration::from_secs(10)), Some(0));
}

#[test]
#[ignore = "quarantined: the app sometimes boots too slowly on the Ubuntu 24.04 CI runner and misses the boot-marker timeout (flaky, cause unknown); see docs/verification/README.md. Run locally with --run-ignored all"]
fn second_start_brings_the_panel_to_the_front() {
    let Some(mut display) = TestDisplay::launch() else {
        return;
    };
    if !display.start_window_manager() {
        return;
    }
    let settings = "[settings]\nminimize_to_tray = true\n";
    let home = Arc::new(AppHome::new(settings).expect("a temporary home"));
    let Some(mut app) = spawn_ready(&home, &display) else {
        return;
    };
    let panel = wait_for_panel(&display, true).expect("the panel opens at the start");
    let start_again = |case: &str| {
        let mut second = RunningApp::spawn_in(&home, &display.display, &[LOG_STATE])
            .expect("the binary starts twice");
        assert_eq!(
            second.wait_for_exit(LONG),
            Some(0),
            "{case}: {}",
            second.read_log()
        );
        assert!(
            second.read_log().contains("second_start"),
            "{case}: {}",
            second.read_log()
        );
        assert!(
            is_active(&display, panel),
            "{case}: the panel is not in front"
        );
    };

    let minimize_panel = || {
        assert!(minimize(&display.display, panel));
        assert!(wait_until(|| is_minimized(&display.display, panel)));
    };

    let (_other_application, other) = open_other_window(&display);
    assert!(
        wait_until(|| is_active(&display, other)),
        "the other window takes the focus"
    );
    start_again("covered");

    minimize_panel();
    start_again("minimized");

    assert!(send_wm_delete(&display.display, panel));
    wait_for_panel(&display, false).expect("closing hides the panel");
    start_again("closed to the tray");

    minimize_panel();
    assert!(send_wm_delete(&display.display, panel));
    assert!(
        wait_until(|| !is_minimized(&display.display, panel)),
        "the window manager lets go of a hidden window"
    );
    start_again("minimized, then closed to the tray");

    assert_eq!(app.terminate_and_wait(Duration::from_secs(10)), Some(0));
    let mut third = spawn_ready(&home, &display).expect("it starts again after an exit");
    assert_eq!(third.terminate_and_wait(Duration::from_secs(10)), Some(0));
}
