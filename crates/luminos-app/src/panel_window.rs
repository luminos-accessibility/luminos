//! The window of the control panel when it first opens.
//!
//! The webview enlarges the page with the text size of the system, which includes the
//! scale of the screen under `XWayland`. The window has to grow with it. Otherwise a screen
//! at 125% has room for the layout of a small window only (A11Y-06.1).

use tauri::{LogicalSize, Manager as _};

/// Label of the control panel in `tauri.conf.json`, which also has its size at 100%.
pub(crate) const LABEL: &str = "control-panel";

/// Height kept free for the title bar, which the window manager adds.
const TITLE_BAR: f64 = 40.0;

/// Sizes the control panel for the text size of the system and shows it.
///
/// It is hidden until then, so that nobody sees it change. A size that cannot be set is
/// logged and leaves the window as it is.
///
/// # Errors
///
/// Returns the error of Tauri when the window cannot be shown.
pub(crate) fn open(app: &tauri::App) -> tauri::Result<()> {
    let Some(panel) = app.get_webview_window(LABEL) else {
        return Err(tauri::Error::WindowNotFound);
    };
    let config = app.config().app.windows.iter().find(|w| w.label == LABEL);
    if let Some(config) = config {
        let scale = text_scale();
        let room = room_for_window(app);
        let smallest = (
            config.min_width.unwrap_or_default(),
            config.min_height.unwrap_or_default(),
        );
        let size = scaled((config.width, config.height), scale, room);
        let resized = panel
            .set_min_size(Some(scaled(smallest, scale, room)))
            .and_then(|()| panel.set_size(size));
        match resized {
            Ok(()) => log::info!(
                "control panel opens at '{}x{}' for text at '{scale}'",
                size.width,
                size.height
            ),
            Err(e) => log::warn!("cannot size the control panel: '{e}'"),
        }
    }
    panel.show()
}

/// A size at 100% as it is at `scale`, but never larger than the `room` on the screen.
fn scaled(size: (f64, f64), scale: f64, room: Option<(f64, f64)>) -> LogicalSize<f64> {
    let (max_width, max_height) = room.unwrap_or((f64::INFINITY, f64::INFINITY));
    LogicalSize::new(
        (size.0 * scale).min(max_width),
        (size.1 * scale).min(max_height),
    )
}

/// The part of the primary screen that panels leave free, less a title bar.
fn room_for_window(app: &tauri::App) -> Option<(f64, f64)> {
    let monitor = app.primary_monitor().ok().flatten()?;
    let area = monitor
        .work_area()
        .size
        .to_logical::<f64>(monitor.scale_factor());
    let height = area.height - TITLE_BAR;
    (area.width > 0.0 && height > 0.0).then_some((area.width, height))
}

/// How much larger than usual the system wants text. `WebKitGTK` zooms the page by the same
/// value.
#[cfg(target_os = "linux")]
fn text_scale() -> f64 {
    use gtk::prelude::GtkSettingsExt as _;

    gtk::Settings::default().map_or(1.0, |settings| scale_from_dpi(settings.gtk_xft_dpi()))
}

#[cfg(not(target_os = "linux"))]
fn text_scale() -> f64 {
    1.0
}

/// GTK gives 1024 times the dots per inch, of which 96 are 100%, or -1 for "not set".
#[cfg(target_os = "linux")]
fn scale_from_dpi(xft_dpi: i32) -> f64 {
    (f64::from(xft_dpi) / 1024.0 / 96.0).max(1.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    const DEFAULT: (f64, f64) = (960.0, 720.0);

    #[test]
    fn panel_window_grows_with_the_text() {
        let room = Some((3440.0, 1400.0));
        assert_eq!(scaled(DEFAULT, 1.0, room), LogicalSize::new(960.0, 720.0));
        assert_eq!(scaled(DEFAULT, 1.25, room), LogicalSize::new(1200.0, 900.0));
    }

    #[test]
    fn panel_window_is_never_larger_than_the_room_on_the_screen() {
        let room = Some((1366.0, 684.0));
        assert_eq!(scaled(DEFAULT, 2.0, room), LogicalSize::new(1366.0, 684.0));
        assert_eq!(scaled(DEFAULT, 2.0, None), LogicalSize::new(1920.0, 1440.0));
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn panel_window_scale_follows_the_dots_per_inch() {
        let is = |dpi: i32, scale: f64| (scale_from_dpi(dpi) - scale).abs() < 1e-9;
        assert!(is(96 * 1024, 1.0));
        assert!(is(120 * 1024, 1.25));
        assert!(is(192 * 1024, 2.0));
        assert!(is(-1, 1.0), "not set");
    }
}
