//! The text size of the control panel, and its window when it first opens (A11Y-06.1).
//!
//! The system asks for larger text in two ways. With more dots per inch, which include the
//! scale of the screen under `XWayland`, `WebKitGTK` zooms the page on its own. A larger
//! font it ignores, so the page is zoomed here. The window grows with both. Otherwise it
//! would have room for the layout of a small window only.

use tauri::utils::config::WindowConfig;
use tauri::{LogicalSize, Manager as _, WebviewWindow};

/// Label of the control panel in `tauri.conf.json`, which also has its size at 100%.
pub(crate) const LABEL: &str = "control-panel";

/// Height kept free at 100% for the title bar, which the window manager adds.
const TITLE_BAR: f64 = 40.0;

/// How much larger than usual the system wants text.
#[derive(Debug, Clone, Copy)]
struct TextScale {
    /// From the dots per inch.
    dpi: f64,
    /// From the size of the font.
    font: f64,
}

impl TextScale {
    fn total(self) -> f64 {
        self.dpi * self.font
    }
}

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
    let text = text_scale();
    fit_to_text(&panel, text);
    follow_text_scale(&panel);

    if let Some(config) = window_config(&panel) {
        let room = room_for_window(&panel, text.dpi);
        let size = scaled((config.width, config.height), text.total(), room);
        match panel.set_size(size) {
            Ok(()) => log::info!(
                "control panel opens at '{}x{}' for text at '{}'",
                size.width,
                size.height,
                text.total()
            ),
            Err(e) => log::warn!("cannot size the control panel: '{e}'"),
        }
    }
    panel.show()
}

/// Zooms the page and sets how small the window may become. Without it the text is too
/// small, but the panel works.
fn fit_to_text(panel: &WebviewWindow, text: TextScale) {
    let zoomed = panel.set_zoom(text.font);
    let limited = window_config(panel).map_or(Ok(()), |config| {
        let smallest = (
            config.min_width.unwrap_or_default(),
            config.min_height.unwrap_or_default(),
        );
        let room = room_for_window(panel, text.dpi);
        panel.set_min_size(Some(scaled(smallest, text.total(), room)))
    });
    if let Err(e) = zoomed.and(limited) {
        log::warn!("cannot fit the control panel to text at '{text:?}': '{e}'");
    }
}

/// What `tauri.conf.json` says about the control panel.
fn window_config(panel: &WebviewWindow) -> Option<&WindowConfig> {
    let windows = &panel.config().app.windows;
    windows.iter().find(|window| window.label == LABEL)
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
fn room_for_window(panel: &WebviewWindow, dpi_scale: f64) -> Option<(f64, f64)> {
    let monitor = panel.primary_monitor().ok().flatten()?;
    let area = monitor
        .work_area()
        .size
        .to_logical::<f64>(monitor.scale_factor());
    let height = area.height - TITLE_BAR * dpi_scale;
    (area.width > 0.0 && height > 0.0).then_some((area.width, height))
}

#[cfg(target_os = "linux")]
fn text_scale() -> TextScale {
    use gtk::prelude::GtkSettingsExt;

    let settings = gtk::Settings::default();
    let settings = settings.as_ref();
    TextScale {
        dpi: settings.map_or(1.0, |s| scale_from_dpi(s.gtk_xft_dpi())),
        font: settings
            .and_then(GtkSettingsExt::gtk_font_name)
            .map_or(1.0, |name| scale_from_font(&name)),
    }
}

#[cfg(not(target_os = "linux"))]
fn text_scale() -> TextScale {
    TextScale {
        dpi: 1.0,
        font: 1.0,
    }
}

/// Fits the panel again when the user changes the size of text. The window keeps its size,
/// which is the user's by then.
#[cfg(target_os = "linux")]
fn follow_text_scale(panel: &WebviewWindow) {
    use gtk::prelude::GtkSettingsExt as _;

    let Some(settings) = gtk::Settings::default() else {
        return;
    };
    let on_font = panel.clone();
    settings.connect_gtk_font_name_notify(move |_| fit_to_text(&on_font, text_scale()));
    let on_dpi = panel.clone();
    settings.connect_gtk_xft_dpi_notify(move |_| fit_to_text(&on_dpi, text_scale()));
}

#[cfg(not(target_os = "linux"))]
fn follow_text_scale(_panel: &WebviewWindow) {}

/// GTK gives 1024 times the dots per inch, of which 96 are 100%, or -1 for "not set".
#[cfg(target_os = "linux")]
fn scale_from_dpi(xft_dpi: i32) -> f64 {
    (f64::from(xft_dpi) / 1024.0 / 96.0).max(1.0)
}

/// The scale for a font such as `Noto Sans, 20`. The defaults of the desktops, 10 points in
/// KDE and 11 in GNOME, both count as 100%.
#[cfg(target_os = "linux")]
fn scale_from_font(name: &str) -> f64 {
    const DEFAULT: f64 = 10.0;
    const LARGEST_DEFAULT: f64 = 11.0;
    const POINTS_PER_PIXEL: f64 = 0.75;

    let font = gtk::pango::FontDescription::from_string(name);
    let size = f64::from(font.size()) / f64::from(gtk::pango::SCALE);
    let points = if font.is_size_absolute() {
        size * POINTS_PER_PIXEL
    } else {
        size
    };
    if points > LARGEST_DEFAULT {
        points / DEFAULT
    } else {
        1.0
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DEFAULT: (f64, f64) = (960.0, 560.0);

    #[test]
    fn panel_window_grows_with_the_text() {
        let room = Some((3440.0, 1400.0));
        assert_eq!(scaled(DEFAULT, 1.0, room), LogicalSize::new(960.0, 560.0));
        assert_eq!(scaled(DEFAULT, 1.25, room), LogicalSize::new(1200.0, 700.0));
    }

    #[test]
    fn panel_window_is_never_larger_than_the_room_on_the_screen() {
        let room = Some((1366.0, 684.0));
        assert_eq!(scaled(DEFAULT, 2.0, room), LogicalSize::new(1366.0, 684.0));
        assert_eq!(scaled(DEFAULT, 2.0, None), LogicalSize::new(1920.0, 1120.0));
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

    #[cfg(target_os = "linux")]
    #[test]
    fn panel_window_scale_follows_the_size_of_the_font() {
        let is = |name: &str, scale: f64| (scale_from_font(name) - scale).abs() < 1e-9;
        assert!(is("Noto Sans,  10", 1.0), "the default of KDE");
        assert!(is("Adwaita Sans 11", 1.0), "the default of GNOME");
        assert!(is("Noto Sans,  20", 2.0));
        assert!(is("Noto Sans Bold 12.5", 1.25));
        assert!(is("Noto Sans 32px", 2.4), "32 pixels are 24 points");
        assert!(is("Noto Sans 8", 1.0), "never smaller than usual");
        assert!(is("Noto Sans", 1.0), "no size");
        assert!(is("", 1.0));
    }
}
