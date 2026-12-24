//! System tray icon + menu (US-4.3).
//!
//! Adds a `StatusNotifierItem` (SNI) tray icon with a Show/Hide and Quit menu
//! so Luminos can run unobtrusively (minimize-to-tray lives in `app::run`'s
//! `.on_window_event`). On Linux the tray relies on an SNI host
//! (libayatana-appindicator); not every desktop environment runs one (and a
//! headless Xvfb never does). The KEY requirement is **graceful degrade**:
//! where no SNI host exists the app logs a `warn!`, keeps the control-panel
//! window visible, and NEVER panics — `init_tray` returns `Ok(None)` rather
//! than aborting startup.
//!
//! INVARIANT: the tray runs entirely inside the single `tauri::App::run` loop
//! (no separate event loop). Quit routes through `AppHandle::exit(0)` so the
//! existing `ExitRequested`/`Exit` teardown (thread join + GPU drop) runs
//! exactly once.

use std::time::Duration;

use tauri::menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem};
use tauri::tray::{TrayIcon, TrayIconBuilder};
use tauri::{AppHandle, Manager, Wry};

use crate::app_error::AppError;

/// Menu item id for the Show/Hide control-panel toggle.
pub(crate) const MENU_ID_TOGGLE: &str = "toggle";
/// Menu item id for the Quit action.
pub(crate) const MENU_ID_QUIT: &str = "quit";

/// How long to ask the window manager to bring the control panel to the front.
#[cfg(target_os = "linux")]
const ACTIVATION_PATIENCE: Duration = Duration::from_secs(1);

/// Window label of the control panel (the overlay must NEVER be hidden by the
/// tray — hiding it kills magnification).
const CONTROL_PANEL_LABEL: &str = "control-panel";

/// Structured marker logged when the tray icon was created successfully.
pub(crate) const TRAY_READY_MARKER: &str = "tray=ready";
/// Structured marker logged when the tray degraded (no SNI host / build error).
pub(crate) const TRAY_DEGRADED_MARKER: &str = "tray=degraded";

/// Initializes the system tray, returning the live [`TrayIcon`] on success or
/// `None` when no SNI host is available (graceful degrade).
///
/// The returned icon MUST be stashed by the caller: `TrayIcon` is reference
/// counted and dropping it removes the icon from the tray. The caller stores it
/// on [`crate::handle::LuminosHandle`] (Linux) so it outlives `setup`.
///
/// # Errors
///
/// This function does NOT propagate a tray-build failure as an error: an absent
/// SNI host is a normal runtime condition, not a startup failure. It returns
/// `Ok(None)` and logs in that case. The [`Result`] signature is retained so a
/// future hard-failure mode (e.g. a malformed bundled icon) can surface without
/// changing the call site.
//
// `unnecessary_wraps`: every path today returns `Ok` by design — a missing tray
// must not abort startup, so no failure mode currently propagates. The `Result`
// is deliberate forward-looking API surface (see doc comment) and lets the
// `AppError::Tauri` conversions stay at the seam; allow the lint here.
#[allow(clippy::unnecessary_wraps)]
pub(crate) fn init_tray(app: &tauri::App) -> Result<Option<TrayIcon<Wry>>, AppError> {
    // Heuristic pre-check: an SNI host is reachable over the session D-Bus.
    // With no session bus there is provably no host, so skip the build and
    // degrade deterministically rather than relying on the platform's
    // Ok-on-no-host behavior. This makes the degrade path testable headless.
    if !session_bus_available() {
        log::warn!(
            "{TRAY_DEGRADED_MARKER}: no session D-Bus ($DBUS_SESSION_BUS_ADDRESS unset); \
             tray unavailable, keeping control panel visible"
        );
        return Ok(None);
    }

    let menu = match build_menu(app) {
        Ok(menu) => menu,
        Err(e) => {
            // A menu-build failure is non-fatal: degrade rather than abort.
            log::warn!(
                "{TRAY_DEGRADED_MARKER}: tray menu build failed: '{e}'; keeping panel visible"
            );
            return Ok(None);
        }
    };

    let mut builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("Luminos")
        .on_menu_event(handle_menu_event);
    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    } else {
        log::warn!("no default window icon available; tray icon will use the platform default");
    }

    match builder.build(app) {
        Ok(tray) => {
            log::info!("{TRAY_READY_MARKER}: system tray icon created (Show/Hide + Quit menu)");
            Ok(Some(tray))
        }
        Err(e) => {
            // Even with a session bus the build can fail when no SNI *host*
            // listens (e.g. a bare Xvfb session). Degrade, never `?`-propagate.
            log::warn!(
                "{TRAY_DEGRADED_MARKER}: tray build failed: '{e}'; keeping control panel visible"
            );
            Ok(None)
        }
    }
}

/// Builds the tray context menu (Show/Hide Panel, separator, Quit).
fn build_menu(app: &tauri::App) -> Result<Menu<Wry>, AppError> {
    let toggle = MenuItem::with_id(app, MENU_ID_TOGGLE, "Show/Hide Panel", true, None::<&str>)
        .map_err(AppError::Tauri)?;
    let separator = PredefinedMenuItem::separator(app).map_err(AppError::Tauri)?;
    // Not `PredefinedMenuItem::quit`: muda leaves that one out of the menu on Linux.
    let quit = MenuItem::with_id(app, MENU_ID_QUIT, "Quit Luminos", true, None::<&str>)
        .map_err(AppError::Tauri)?;
    Menu::with_items(app, &[&toggle, &separator, &quit]).map_err(AppError::Tauri)
}

/// Routes a tray menu event to its action.
///
/// Closures registered on the tray are `Send + Sync + 'static`, so they reach
/// app state through the `AppHandle` (never a borrow).
//
// `needless_pass_by_value`: the `MenuEvent` is taken by value to match Tauri's
// `on_menu_event` closure signature `Fn(&AppHandle<R>, MenuEvent)`; it cannot be
// a reference here.
#[allow(clippy::needless_pass_by_value)]
fn handle_menu_event(app: &AppHandle, event: MenuEvent) {
    match event.id().as_ref() {
        MENU_ID_TOGGLE => toggle_control_panel(app),
        MENU_ID_QUIT => {
            log::info!("tray=quit requested; exiting");
            app.exit(0);
        }
        other => log::debug!("tray menu event ignored: id='{other}'"),
    }
}

/// Shows or hides the control-panel window from the tray (the way back after
/// minimize-to-tray).
///
/// Hides ONLY the control panel — NEVER the overlay (hiding the overlay kills
/// magnification). All window calls are logged-and-continued: a failure here is
/// non-fatal and must not panic.
pub(crate) fn toggle_control_panel(app: &AppHandle) {
    let Some(window) = app.get_webview_window(CONTROL_PANEL_LABEL) else {
        log::warn!("tray toggle: control-panel window '{CONTROL_PANEL_LABEL}' not found");
        return;
    };

    // A minimized window counts as visible, but the user does not see it. When a query
    // fails, show the panel, so that the user is never left without one.
    let is_shown = window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(false);
    if is_shown {
        match window.hide() {
            Ok(()) => log::info!("tray=hide control-panel"),
            Err(e) => log::warn!("tray toggle: hide failed: '{e}'"),
        }
        return;
    }
    // The menu runs on the main thread, which has to be free to show the window.
    let app = app.clone();
    let shown = std::thread::Builder::new()
        .name("luminos-show-panel".to_string())
        .spawn(move || bring_panel_to_front(&app));
    if let Err(e) = shown {
        log::warn!("tray toggle: cannot start a thread: '{e}'");
    }
}

/// Shows the control panel in front of everything else and gives it the keyboard,
/// whether it was hidden, minimized, covered or on another desktop. Only for something
/// the user has just asked for.
///
/// Waits for the main thread and for the window manager, so it must not run on the main
/// thread. Returns `false` when the application is ending and shows nothing any more.
pub(crate) fn bring_panel_to_front(app: &AppHandle) -> bool {
    let Some(window) = app.get_webview_window(CONTROL_PANEL_LABEL) else {
        log::warn!("control-panel window '{CONTROL_PANEL_LABEL}' not found");
        return false;
    };
    if let Err(e) = show(&window) {
        log::warn!("cannot show the control panel: '{e}'");
        return false;
    }
    activate(&window);
    log::info!("panel=shown");
    true
}

/// Shows the window if it is hidden or minimized. Only then: the main thread fulfils a
/// request some time later, and it must not undo what the user does next.
///
/// Fails when the main loop has ended, which then answers no question.
fn show(window: &tauri::WebviewWindow) -> tauri::Result<()> {
    if window.is_minimized()? {
        window.unminimize()?;
    }
    if !window.is_visible()? {
        window.show()?;
    }
    Ok(())
}

/// Has the window manager bring the window to the front. Tauri's `set_focus` does not do
/// it on X11: it ignores a window that is minimized or was shown just now, and a window
/// manager refuses its request for a window that is covered.
#[cfg(target_os = "linux")]
fn activate(window: &tauri::WebviewWindow) {
    use luminos_platform::linux_x11::activate_window;

    let xid = match crate::overlay_bridge::extract_xid(window) {
        Ok(xid) => xid,
        Err(e) => {
            log::warn!("cannot bring the control panel to the front: '{e}'");
            return;
        }
    };
    match activate_window(xid, ACTIVATION_PATIENCE) {
        Ok(true) => {}
        Ok(false) => log::info!("the window manager did not bring the control panel to the front"),
        Err(e) => log::warn!("cannot bring the control panel to the front: '{e}'"),
    }
}

/// Has the window manager bring the window to the front.
#[cfg(not(target_os = "linux"))]
fn activate(window: &tauri::WebviewWindow) {
    if let Err(e) = window.set_focus() {
        log::warn!("cannot bring the control panel to the front: '{e}'");
    }
}

/// Whether a session D-Bus is reachable (`$DBUS_SESSION_BUS_ADDRESS` set).
///
/// An SNI tray host is reached over the session bus, so with no session bus
/// there is provably no host — the deterministic degrade signal.
fn session_bus_available() -> bool {
    std::env::var_os("DBUS_SESSION_BUS_ADDRESS").is_some_and(|v| !v.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tray_menu_ids_are_stable() {
        // The wire ids the menu-event handler matches on must not drift (the
        // subprocess tray test and the menu wiring both depend on them).
        assert_eq!(MENU_ID_TOGGLE, "toggle");
        assert_eq!(MENU_ID_QUIT, "quit");
    }

    #[test]
    fn tray_markers_are_distinct() {
        // The degrade subprocess test (`tray_absent_host_degrades`) keys on
        // these markers; ready and degraded must be unambiguous.
        assert_ne!(TRAY_READY_MARKER, TRAY_DEGRADED_MARKER);
        assert!(TRAY_READY_MARKER.starts_with("tray="));
        assert!(TRAY_DEGRADED_MARKER.starts_with("tray="));
    }

    #[test]
    fn tray_session_bus_detected_when_address_set() {
        // SAFETY: single-threaded test; restore the prior value after.
        let prior = std::env::var_os("DBUS_SESSION_BUS_ADDRESS");
        unsafe {
            std::env::set_var("DBUS_SESSION_BUS_ADDRESS", "unix:path=/tmp/test-bus");
        }
        assert!(
            session_bus_available(),
            "a set, non-empty session bus address must be detected"
        );
        unsafe {
            match prior {
                Some(v) => std::env::set_var("DBUS_SESSION_BUS_ADDRESS", v),
                None => std::env::remove_var("DBUS_SESSION_BUS_ADDRESS"),
            }
        }
    }

    #[test]
    fn tray_session_bus_absent_when_address_unset() {
        // SAFETY: single-threaded test; restore the prior value after.
        let prior = std::env::var_os("DBUS_SESSION_BUS_ADDRESS");
        unsafe {
            std::env::remove_var("DBUS_SESSION_BUS_ADDRESS");
        }
        assert!(
            !session_bus_available(),
            "an unset session bus address means no SNI host (degrade path)"
        );
        // An empty value is also "no bus".
        unsafe {
            std::env::set_var("DBUS_SESSION_BUS_ADDRESS", "");
        }
        assert!(
            !session_bus_available(),
            "an empty session bus address must be treated as no bus"
        );
        unsafe {
            match prior {
                Some(v) => std::env::set_var("DBUS_SESSION_BUS_ADDRESS", v),
                None => std::env::remove_var("DBUS_SESSION_BUS_ADDRESS"),
            }
        }
    }
}
