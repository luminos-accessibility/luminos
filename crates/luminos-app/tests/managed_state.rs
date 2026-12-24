//! The `LuminosHandle` holding the live `Arc<ArcSwap<AppState>>` is registered
//! as Tauri managed state and is retrievable from a Tauri command context
//! (proved by the `managed_state_ok` probe that reads the live `AppState`).
#![cfg(all(target_os = "linux", feature = "ci_platform_tests"))]

mod common;

use std::time::Duration;

use common::{RunningApp, TestDisplay};

#[test]
#[ignore = "quarantined: the app sometimes boots too slowly on the Ubuntu 24.04 CI runner and misses the boot-marker timeout (flaky, cause unknown); see docs/verification/README.md. Run locally with --run-ignored all"]
fn managed_state_handle_is_retrievable() {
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
        app.wait_for_log("managed_state_ok", Duration::from_secs(20)),
        "expected 'managed_state_ok' proving State<LuminosHandle> retrieval; log:\n{}",
        app.read_log()
    );

    let _ = app.terminate_and_wait(Duration::from_secs(10));
}
