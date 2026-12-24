//! Which part of the screen fills the magnified view.
//!
//! Pure arithmetic without GPU, I/O or allocation, run once per frame.

use luminos_types::{ScreenPoint, ScreenRect};

/// Pixels captured around the visible part, so that scaling has real
/// neighbours to mix at the edges of the view. The bicubic shader reaches two
/// pixels far.
const CAPTURE_MARGIN: f64 = 2.0;

/// The pixels to capture for one frame, and the part of them to show.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct SourceView {
    /// Whole pixels to capture, in the coordinates of the virtual screen.
    pub region: ScreenRect,
    /// The part of `region` that fills the view.
    pub visible: VisibleRect,
}

/// The part of a captured frame that fills the view, in pixels from the top
/// left corner of the frame. Fractions let the view move by less than one
/// source pixel, which is 20 pixels on the screen at 20x.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct VisibleRect {
    /// Distance from the left edge of the frame.
    pub x: f32,
    /// Distance from the top edge of the frame.
    pub y: f32,
    /// Width of the visible part.
    pub width: f32,
    /// Height of the visible part.
    pub height: f32,
}

/// Finds the part of the screen that fills the view at a zoom level.
///
/// The view slides over the screen in proportion to the pointer: at the left
/// edge of the screen it shows the left edge, in the middle the middle. With a
/// view as large as the screen, the pointer therefore always lies on the very
/// pixel it points at, and what the user sees under it is what a click reaches
/// (US-3.1). Every corner can be reached.
///
/// A zoom level below 1 or one that is not a finite number counts as 1.
#[must_use]
pub fn compute_source_view(
    pointer: ScreenPoint,
    zoom_level: f32,
    view_size: (u32, u32),
    screen_bounds: ScreenRect,
) -> SourceView {
    let zoom = if zoom_level.is_finite() {
        f64::from(zoom_level).max(1.0)
    } else {
        1.0
    };
    let x = SourceSpan::new(
        pointer.x,
        zoom,
        view_size.0,
        screen_bounds.x,
        screen_bounds.width,
    );
    let y = SourceSpan::new(
        pointer.y,
        zoom,
        view_size.1,
        screen_bounds.y,
        screen_bounds.height,
    );
    SourceView {
        region: ScreenRect {
            x: x.start,
            y: y.start,
            width: x.length,
            height: y.length,
        },
        visible: VisibleRect {
            x: x.visible_start,
            y: y.visible_start,
            width: x.visible_length,
            height: y.visible_length,
        },
    }
}

/// One axis of a [`SourceView`].
struct SourceSpan {
    start: i32,
    length: u32,
    visible_start: f32,
    visible_length: f32,
}

impl SourceSpan {
    /// All values lie between 0 and the length of the screen, far inside the
    /// range of the types they are converted to.
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    fn new(pointer: i32, zoom: f64, view: u32, screen_start: i32, screen_length: u32) -> Self {
        let screen = f64::from(screen_length);
        let visible = (f64::from(view) / zoom).min(screen);

        // 0 with the pointer on the first pixel, 1 on the last one.
        let last_pixel = (screen - 1.0).max(1.0);
        let along = (f64::from(pointer) - f64::from(screen_start)) / last_pixel;
        let offset = along.clamp(0.0, 1.0) * (screen - visible);

        let first = (offset.floor() - CAPTURE_MARGIN).max(0.0);
        let end = ((offset + visible).ceil() + CAPTURE_MARGIN).min(screen);
        Self {
            start: screen_start + first as i32,
            length: (end - first) as u32,
            visible_start: (offset - first) as f32,
            visible_length: visible as f32,
        }
    }
}

#[cfg(test)]
#[allow(
    clippy::unwrap_used,
    clippy::cast_possible_wrap,
    clippy::cast_possible_truncation
)]
mod tests {
    use super::*;

    const ZOOM_LEVELS: [f32; 7] = [1.0, 1.5, 2.0, 3.375, 5.0, 10.0, 20.0];

    fn screen(x: i32, y: i32, width: u32, height: u32) -> ScreenRect {
        ScreenRect {
            x,
            y,
            width,
            height,
        }
    }

    /// The source position, on the virtual screen, that the view shows at the
    /// centre of the output pixel `output`.
    fn shown_at(view: &SourceView, view_size: (u32, u32), output: (i32, i32)) -> (f64, f64) {
        let part = |output: i32, size: u32, start: i32, visible_start: f32, length: f32| {
            let along = (f64::from(output) + 0.5) / f64::from(size);
            f64::from(start) + f64::from(visible_start) + along * f64::from(length)
        };
        let VisibleRect {
            x,
            y,
            width,
            height,
        } = view.visible;
        (
            part(output.0, view_size.0, view.region.x, x, width),
            part(output.1, view_size.1, view.region.y, y, height),
        )
    }

    #[test]
    fn source_view_shows_under_the_pointer_the_pixel_it_points_at() {
        for bounds in [screen(0, 0, 1920, 1080), screen(-2560, 300, 2560, 1440)] {
            let size = (bounds.width, bounds.height);
            for zoom in ZOOM_LEVELS {
                for step in 0..size.0.max(size.1) as i32 {
                    let local = (step.min(size.0 as i32 - 1), step.min(size.1 as i32 - 1));
                    let pointer = ScreenPoint {
                        x: bounds.x + local.0,
                        y: bounds.y + local.1,
                    };
                    let view = compute_source_view(pointer, zoom, size, bounds);
                    let (x, y) = shown_at(&view, size, local);
                    assert_eq!(
                        (x.floor() as i32, y.floor() as i32),
                        (pointer.x, pointer.y),
                        "at {zoom}x under the pointer at {pointer:?}"
                    );
                }
            }
        }
    }

    #[test]
    fn source_view_visible_size_follows_the_zoom_level() {
        let bounds = screen(0, 0, 1920, 1080);
        for zoom in ZOOM_LEVELS {
            let view =
                compute_source_view(ScreenPoint { x: 700, y: 400 }, zoom, (1920, 1080), bounds);
            assert!(
                (view.visible.width * zoom - 1920.0).abs() < 0.01,
                "width at {zoom}x"
            );
            assert!(
                (view.visible.height * zoom - 1080.0).abs() < 0.01,
                "height at {zoom}x"
            );
        }
    }

    #[test]
    fn source_view_reaches_every_corner() {
        let bounds = screen(1920, -200, 1280, 1024);
        for zoom in ZOOM_LEVELS {
            let first =
                compute_source_view(ScreenPoint { x: 1920, y: -200 }, zoom, (1280, 1024), bounds);
            assert_eq!((first.region.x, first.region.y), (1920, -200));
            assert_eq!((first.visible.x, first.visible.y), (0.0, 0.0));

            let last =
                compute_source_view(ScreenPoint { x: 3199, y: 823 }, zoom, (1280, 1024), bounds);
            assert_eq!(last.region.x + last.region.width as i32, 3200);
            assert_eq!(last.region.y + last.region.height as i32, 824);
            let right = f64::from(last.visible.x + last.visible.width);
            assert!(
                (right - f64::from(last.region.width)).abs() < 0.01,
                "right edge at {zoom}x"
            );
        }
    }

    #[test]
    fn source_view_region_stays_on_the_screen_and_holds_the_visible_part() {
        let bounds = screen(100, 50, 1366, 768);
        // The pointer may be on another monitor, far outside.
        for x in [i32::MIN, -5000, 100, 101, 640, 1465, 9000, i32::MAX] {
            for zoom in ZOOM_LEVELS {
                let view = compute_source_view(ScreenPoint { x, y: x }, zoom, (1366, 768), bounds);
                let ScreenRect {
                    x: left,
                    y: top,
                    width,
                    height,
                } = view.region;
                assert!(left >= 100 && top >= 50, "{view:?}");
                assert!(
                    left + width as i32 <= 1466 && top + height as i32 <= 818,
                    "{view:?}"
                );
                assert!(view.visible.x >= 0.0 && view.visible.y >= 0.0, "{view:?}");
                assert!(f64::from(view.visible.x + view.visible.width) <= f64::from(width) + 0.01);
                assert!(
                    f64::from(view.visible.y + view.visible.height) <= f64::from(height) + 0.01
                );
            }
        }
    }

    #[test]
    fn source_view_region_holds_the_neighbours_that_scaling_needs() {
        let bounds = screen(0, 0, 1920, 1080);
        for zoom in &ZOOM_LEVELS[1..] {
            let pointer = ScreenPoint { x: 960, y: 540 };
            let view = compute_source_view(pointer, *zoom, (1920, 1080), bounds);
            let VisibleRect {
                x,
                y,
                width,
                height,
            } = view.visible;
            let right = f64::from(view.region.width) - f64::from(x + width);
            let below = f64::from(view.region.height) - f64::from(y + height);
            for margin in [f64::from(x), f64::from(y), right, below] {
                assert!((1.99..3.01).contains(&margin), "{margin} pixels at {zoom}x");
            }
        }
    }

    #[test]
    fn source_view_moves_by_fractions_of_a_pixel() {
        let bounds = screen(0, 0, 1920, 1080);
        let left_edge = |x| {
            let view = compute_source_view(ScreenPoint { x, y: 0 }, 2.0, (1920, 1080), bounds);
            f64::from(view.region.x) + f64::from(view.visible.x)
        };
        let step = left_edge(701) - left_edge(700);
        assert!(
            (step - 0.5).abs() < 0.01,
            "one pixel of the pointer moved the view by {step}"
        );
    }

    #[test]
    fn source_view_never_moves_further_than_the_pointer() {
        let bounds = screen(0, 0, 1920, 1080);
        for zoom in ZOOM_LEVELS {
            let top_left = |x| {
                let view = compute_source_view(ScreenPoint { x, y: x }, zoom, (1920, 1080), bounds);
                (
                    f64::from(view.region.x) + f64::from(view.visible.x),
                    f64::from(view.region.y) + f64::from(view.visible.y),
                )
            };
            for x in 0..1919 {
                let (from, to) = (top_left(x), top_left(x + 1));
                for step in [to.0 - from.0, to.1 - from.1] {
                    assert!(
                        (-0.001..=1.001).contains(&step),
                        "at {zoom}x from {x}: {step}"
                    );
                }
            }
        }
    }

    #[test]
    fn source_view_invalid_zoom_shows_the_whole_screen() {
        let bounds = screen(0, 0, 800, 600);
        for zoom in [0.0, -3.0, 0.5, f32::NAN, f32::INFINITY, f32::NEG_INFINITY] {
            let view = compute_source_view(ScreenPoint { x: 10, y: 10 }, zoom, (800, 600), bounds);
            assert_eq!(view.region, bounds, "zoom {zoom}");
        }
    }
}
