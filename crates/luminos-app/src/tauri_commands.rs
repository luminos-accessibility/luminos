//! The Tauri IPC commands.
//!
//! Each `#[tauri::command] #[specta::specta]` entry point is a thin async
//! wrapper that retrieves the per-field seams from the managed
//! [`LuminosHandle`] and delegates to a synchronous, runtime-free inner `fn`
//! (the `*_inner` functions). Splitting the logic out lets the command bodies
//! be unit-tested in-process without spinning up a full Tauri runtime
//! (constructing a `tauri::State<LuminosHandle>` requires a live `AppHandle`).
//!
//! Wiring:
//! - reads go straight off `app_state.load()` / the frame-timing slot;
//! - mutations go through the handle's `luminos_core::StateManager`, which also has the
//!   settings saved, then wake the loop via the `AppNotifier` dirty flag.
//!
//! Commands return `Result<T, String>` (Tauri convention); no `unwrap`/`expect`.

use std::sync::{Mutex, PoisonError};

use arc_swap::ArcSwap;
use tauri::State;

use luminos_core::{AppSettings, AppState, EventNotifier, StateManager};
use luminos_gpu::FrameTimingSummary;
use luminos_types::MagnificationMode;

use crate::handle::LuminosHandle;
use crate::notifier::AppNotifier;
use crate::settings::SettingsStatus;

// ---------------------------------------------------------------------------
// Read commands
// ---------------------------------------------------------------------------

/// Returns the engine's current settings (a clone of `AppState.settings`). No
/// wake (a read does not mutate state).
fn get_current_settings_inner(app_state: &ArcSwap<AppState>) -> AppSettings {
    app_state.load().settings.clone()
}

/// Returns the latest frame-timing summary. Never errors — a poisoned lock
/// yields the last-known value rather than propagating. Returns a zeroed
/// summary until the render loop has presented a frame.
fn get_frame_timings_inner(slot: &Mutex<FrameTimingSummary>) -> FrameTimingSummary {
    match slot.lock() {
        Ok(guard) => guard.clone(),
        Err(poisoned) => poisoned.into_inner().clone(),
    }
}

// ---------------------------------------------------------------------------
// Mutation commands
// ---------------------------------------------------------------------------

/// Clamps `level` to `[1.5, 20]` via `StateManager::update_zoom_level`, then
/// wakes the loop. Rejects `NaN` explicitly (clamp would silently pass it
/// through): every value the webview sends is checked here (SEC-04).
fn set_zoom_level_inner(
    state_manager: &StateManager,
    notifier: &AppNotifier,
    level: f32,
) -> Result<(), String> {
    if level.is_nan() {
        return Err("zoom level must be a number (got NaN)".to_string());
    }
    state_manager.update_zoom_level(level);
    notifier.notify_state_changed();
    Ok(())
}

/// Writes the magnification mode via `StateManager` (RCU on
/// `settings.magnification.mode`), then wakes the loop. The enum is validated
/// by deserialization at the IPC boundary.
fn set_magnification_mode_inner(
    state_manager: &StateManager,
    notifier: &AppNotifier,
    mode: MagnificationMode,
) {
    state_manager.set_magnification_mode(mode);
    notifier.notify_state_changed();
}

/// Turns magnification on or off, wakes the loop, and returns the new state.
fn toggle_magnification_inner(state_manager: &StateManager, notifier: &AppNotifier) -> bool {
    state_manager.toggle_magnification();
    notifier.notify_state_changed();
    state_manager.load().is_active()
}

/// Writes whether closing the control panel keeps Luminos in the tray, then wakes the loop.
fn set_minimize_to_tray_inner(
    state_manager: &StateManager,
    notifier: &AppNotifier,
    minimize: bool,
) {
    state_manager.set_minimize_to_tray(minimize);
    notifier.notify_state_changed();
}

/// Returns every setting to its default, but leaves the screen magnified if it is.
/// Wakes the loop and returns the new settings.
fn reset_settings_inner(state_manager: &StateManager, notifier: &AppNotifier) -> AppSettings {
    state_manager.reset_settings();
    notifier.notify_state_changed();
    state_manager.load().settings.clone()
}

// ---------------------------------------------------------------------------
// Tauri command entry points
// ---------------------------------------------------------------------------

/// Returns the engine's current [`AppSettings`].
#[tauri::command]
#[specta::specta]
pub(crate) async fn get_current_settings(
    h: State<'_, LuminosHandle>,
) -> Result<AppSettings, String> {
    Ok(get_current_settings_inner(&h.app_state))
}

/// Returns the latest [`FrameTimingSummary`] (zeroed/last-known before the loop
/// runs; never errors).
#[tauri::command]
#[specta::specta]
pub(crate) async fn get_frame_timings(
    h: State<'_, LuminosHandle>,
) -> Result<FrameTimingSummary, String> {
    Ok(get_frame_timings_inner(&h.frame_timings))
}

/// Sets the zoom level (clamped to `[1.5, 20]`; `NaN` rejected) and wakes the
/// loop.
#[tauri::command]
#[specta::specta]
pub(crate) async fn set_zoom_level(level: f32, h: State<'_, LuminosHandle>) -> Result<(), String> {
    set_zoom_level_inner(&h.state_manager, &h.notifier, level)
}

/// Sets the magnification mode and wakes the loop.
#[tauri::command]
#[specta::specta]
pub(crate) async fn set_magnification_mode(
    mode: MagnificationMode,
    h: State<'_, LuminosHandle>,
) -> Result<(), String> {
    set_magnification_mode_inner(&h.state_manager, &h.notifier, mode);
    Ok(())
}

/// Toggles magnification, wakes the loop, and returns the new active state.
#[tauri::command]
#[specta::specta]
pub(crate) async fn toggle_magnification(h: State<'_, LuminosHandle>) -> Result<bool, String> {
    Ok(toggle_magnification_inner(&h.state_manager, &h.notifier))
}

/// Sets whether closing the control panel hides it in the tray (`true`) or quits
/// Luminos (`false`).
#[tauri::command]
#[specta::specta]
pub(crate) async fn set_minimize_to_tray(
    minimize: bool,
    h: State<'_, LuminosHandle>,
) -> Result<(), String> {
    set_minimize_to_tray_inner(&h.state_manager, &h.notifier, minimize);
    Ok(())
}

/// Returns every setting to its default, except whether the screen is magnified, and
/// returns the new settings.
#[tauri::command]
#[specta::specta]
pub(crate) async fn reset_settings(h: State<'_, LuminosHandle>) -> Result<AppSettings, String> {
    Ok(reset_settings_inner(&h.state_manager, &h.notifier))
}

/// Returns what the user has to know about the settings file. The control panel asks
/// once it is loaded, because an event sent before that would be lost.
#[tauri::command]
#[specta::specta]
pub(crate) async fn get_settings_status(
    h: State<'_, LuminosHandle>,
) -> Result<SettingsStatus, String> {
    let status = h.settings_status.lock();
    Ok(status.unwrap_or_else(PoisonError::into_inner).clone())
}

#[cfg(test)]
#[allow(clippy::unwrap_used)]
mod tests {
    use std::sync::Arc;
    use std::sync::atomic::Ordering;

    use super::*;
    use crate::notifier::tests::generate_test_notifier;

    // ---- shared fixtures -------------------------------------------------

    /// A manager over a new state with the defaults. Nothing is saved.
    fn generate_test_state_manager() -> StateManager {
        StateManager::new(Arc::new(ArcSwap::from_pointee(AppState::default())))
    }

    // ---- Read commands --------------------------------------------------

    #[test]
    fn get_current_settings_returns_state() {
        let state_manager = generate_test_state_manager();
        state_manager.update_zoom_level(6.0);
        let settings = get_current_settings_inner(&state_manager.inner());
        assert!((settings.magnification.zoom_level - 6.0).abs() < f32::EPSILON);
    }

    #[test]
    fn get_frame_timings_zeroed_before_loop() {
        let slot = Mutex::new(FrameTimingSummary {
            average_ms: 0.0,
            p99_ms: 0.0,
            min_ms: 0.0,
            max_ms: 0.0,
            target_fps: 60,
        });
        let summary = get_frame_timings_inner(&slot);
        assert!(summary.p99_ms.abs() < f64::EPSILON);
        assert_eq!(summary.target_fps, 60);
    }

    // ---- Mutation commands ----------------------------------------------

    #[test]
    fn set_zoom_level_clamps() {
        let state_manager = generate_test_state_manager();
        let notifier = generate_test_notifier();
        set_zoom_level_inner(&state_manager, &notifier, 0.5).unwrap();
        assert!(
            (state_manager.load().settings.magnification.zoom_level - 1.5).abs() < f32::EPSILON
        );
        set_zoom_level_inner(&state_manager, &notifier, 50.0).unwrap();
        assert!(
            (state_manager.load().settings.magnification.zoom_level - 20.0).abs() < f32::EPSILON
        );
    }

    #[test]
    fn set_zoom_level_rejects_nan() {
        let state_manager = generate_test_state_manager();
        let notifier = generate_test_notifier();
        let result = set_zoom_level_inner(&state_manager, &notifier, f32::NAN);
        assert!(result.is_err(), "NaN zoom must be rejected");
    }

    #[test]
    fn set_zoom_level_wakes_loop() {
        let state_manager = generate_test_state_manager();
        let notifier = generate_test_notifier();
        let flag = notifier.dirty_flag();
        flag.store(false, Ordering::Release);
        set_zoom_level_inner(&state_manager, &notifier, 5.0).unwrap();
        assert!(
            flag.load(Ordering::Acquire),
            "set_zoom_level must wake the loop"
        );
    }

    #[test]
    fn set_minimize_to_tray_writes_state_and_wakes_loop() {
        let state_manager = generate_test_state_manager();
        let notifier = generate_test_notifier();
        let flag = notifier.dirty_flag();
        flag.store(false, Ordering::Release);
        set_minimize_to_tray_inner(&state_manager, &notifier, true);
        assert!(state_manager.load().settings.minimize_to_tray);
        assert!(flag.load(Ordering::Acquire));
        set_minimize_to_tray_inner(&state_manager, &notifier, false);
        assert!(!state_manager.load().settings.minimize_to_tray);
    }

    #[test]
    fn set_magnification_mode_writes_state() {
        let state_manager = generate_test_state_manager();
        let notifier = generate_test_notifier();
        set_magnification_mode_inner(&state_manager, &notifier, MagnificationMode::Lens);
        assert_eq!(
            state_manager.load().settings.magnification.mode,
            MagnificationMode::Lens
        );
    }

    #[test]
    fn set_magnification_mode_wakes_loop() {
        let state_manager = generate_test_state_manager();
        let notifier = generate_test_notifier();
        let flag = notifier.dirty_flag();
        flag.store(false, Ordering::Release);
        set_magnification_mode_inner(&state_manager, &notifier, MagnificationMode::Docked);
        assert!(flag.load(Ordering::Acquire));
    }

    #[test]
    fn toggle_magnification_returns_new_state() {
        let state_manager = generate_test_state_manager();
        let notifier = generate_test_notifier();
        assert!(!state_manager.load().is_active(), "default inactive");
        let after_first = toggle_magnification_inner(&state_manager, &notifier);
        assert!(after_first, "first toggle returns true");
        let after_second = toggle_magnification_inner(&state_manager, &notifier);
        assert!(!after_second, "second toggle returns false");
    }

    #[test]
    fn reset_settings_returns_defaults_and_stays_magnified() {
        let state_manager = generate_test_state_manager();
        let notifier = generate_test_notifier();
        state_manager.update_zoom_level(9.0);
        state_manager.toggle_magnification();

        let returned = reset_settings_inner(&state_manager, &notifier);
        let mut expected = AppSettings::default();
        expected.magnification.enabled = true;
        assert_eq!(returned, expected);
        assert_eq!(state_manager.load().settings, expected);
    }

    #[test]
    fn reset_settings_wakes_loop() {
        let state_manager = generate_test_state_manager();
        let notifier = generate_test_notifier();
        let flag = notifier.dirty_flag();
        flag.store(false, Ordering::Release);
        reset_settings_inner(&state_manager, &notifier);
        assert!(
            flag.load(Ordering::Acquire),
            "reset_settings must wake the loop"
        );
    }
}
