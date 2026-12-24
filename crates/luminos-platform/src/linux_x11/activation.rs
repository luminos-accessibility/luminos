//! Brings a window of ours to the front.

use std::time::{Duration, Instant};

use x11rb::connection::Connection as _;
use x11rb::protocol::xproto::{
    AtomEnum, ClientMessageEvent, ConnectionExt as _, EventMask, Window,
};
use x11rb::rust_connection::RustConnection;

use crate::traits::WindowError;

/// Pause between two requests.
const PAUSE: Duration = Duration::from_millis(50);
/// Source of a request that the user made directly (EWMH). A window manager may refuse
/// a program that brings itself to the front, and then only marks it in the task bar.
const SOURCE_USER: u32 = 2;

/// Asks the window manager to restore a window, raise it, switch to its desktop and give
/// it the keyboard. Only for something the user has just asked for.
///
/// Repeats the request until it is fulfilled or `patience` ends, because a window
/// manager ignores a window that is not mapped yet. Returns whether the window is the
/// active one, and `false` at once when no window manager runs.
///
/// # Errors
/// Returns [`WindowError::Platform`] when the X server does not answer.
pub fn activate_window(window: Window, patience: Duration) -> Result<bool, WindowError> {
    let (conn, screen) = x11rb::connect(None).map_err(platform_error)?;
    let root = conn.setup().roots[screen].root;
    let active_window = intern(&conn, b"_NET_ACTIVE_WINDOW")?;
    let manager = intern(&conn, b"_NET_SUPPORTING_WM_CHECK")?;
    if window_property(&conn, root, manager)?.is_none() {
        return Ok(false);
    }

    let end = Instant::now() + patience;
    while window_property(&conn, root, active_window)? != Some(window) {
        if Instant::now() >= end {
            return Ok(false);
        }
        let data = [SOURCE_USER, x11rb::CURRENT_TIME, 0, 0, 0];
        let request = ClientMessageEvent::new(32, window, active_window, data);
        let mask = EventMask::SUBSTRUCTURE_REDIRECT | EventMask::SUBSTRUCTURE_NOTIFY;
        conn.send_event(false, root, mask, request)
            .map_err(platform_error)?;
        conn.flush().map_err(platform_error)?;
        std::thread::sleep(PAUSE);
    }
    Ok(true)
}

/// Reads a property of the root window that names a window.
fn window_property(
    conn: &RustConnection,
    root: Window,
    property: u32,
) -> Result<Option<Window>, WindowError> {
    let reply = conn
        .get_property(false, root, property, AtomEnum::WINDOW, 0, 1)
        .map_err(platform_error)?
        .reply()
        .map_err(platform_error)?;
    Ok(reply.value32().and_then(|mut values| values.next()))
}

fn intern(conn: &RustConnection, name: &[u8]) -> Result<u32, WindowError> {
    let cookie = conn.intern_atom(false, name).map_err(platform_error)?;
    Ok(cookie.reply().map_err(platform_error)?.atom)
}

#[allow(clippy::needless_pass_by_value)] // the signature that `map_err` wants
fn platform_error(error: impl std::fmt::Display) -> WindowError {
    WindowError::Platform {
        message: format!("cannot activate a window: {error}"),
    }
}

#[cfg(all(test, feature = "ci_platform_tests"))]
#[allow(clippy::unwrap_used)]
mod tests {
    use super::*;

    #[test]
    fn activation_without_a_window_manager_does_not_wait() {
        let start = Instant::now();
        assert!(!activate_window(1, Duration::from_secs(30)).unwrap());
        assert!(start.elapsed() < Duration::from_secs(10));
    }
}
