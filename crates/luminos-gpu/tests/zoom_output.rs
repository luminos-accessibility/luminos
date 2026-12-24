//! Checks the size and the place of the magnified picture (US-2.1, US-3.1), by
//! reading back what the real [`Renderer`] draws.

#![allow(
    clippy::unwrap_used,
    clippy::cast_possible_truncation,
    clippy::cast_precision_loss,
    clippy::cast_sign_loss
)]

use luminos_gpu::{InterpolationMethod, Renderer, VisibleRect, compute_source_view};
use luminos_types::{CaptureFrame, PixelFormat, ScreenPoint, ScreenRect};

const SCREEN: (u32, u32) = (1920, 1080);
/// Half the brightness of white. The shaders mix colours in linear light, and
/// the target stores them as sRGB, where 0.5 becomes 187.5.
const HALF_BRIGHT: u8 = 187;

const TARGET_FORMAT: wgpu::TextureFormat = wgpu::TextureFormat::Rgba8UnormSrgb;

/// The direction in which a picture is measured.
#[derive(Debug, Clone, Copy)]
enum Axis {
    X,
    Y,
}

impl Axis {
    const BOTH: [Self; 2] = [Self::X, Self::Y];

    fn of(self, (x, y): (u32, u32)) -> u32 {
        match self {
            Self::X => x,
            Self::Y => y,
        }
    }
}

/// Returns no device where the machine has no GPU, and the test is skipped. In
/// the job that exists to run these tests, that is a failure.
async fn generate_test_gpu_device() -> Option<(wgpu::Device, wgpu::Queue)> {
    let device = request_gpu_device().await;
    assert!(
        device.is_some() || !cfg!(feature = "ci_platform_tests"),
        "no GPU adapter available"
    );
    if device.is_none() {
        eprintln!("skipping test: no GPU adapter available");
    }
    device
}

async fn request_gpu_device() -> Option<(wgpu::Device, wgpu::Queue)> {
    let instance = wgpu::Instance::new(wgpu::InstanceDescriptor {
        backends: wgpu::Backends::GL | wgpu::Backends::VULKAN,
        flags: wgpu::InstanceFlags::default(),
        memory_budget_thresholds: wgpu::MemoryBudgetThresholds::default(),
        backend_options: wgpu::BackendOptions::default(),
        display: None,
    });
    let adapter = instance
        .request_adapter(&wgpu::RequestAdapterOptions {
            power_preference: wgpu::PowerPreference::LowPower,
            compatible_surface: None,
            force_fallback_adapter: false,
        })
        .await
        .ok()?;
    adapter
        .request_device(&wgpu::DeviceDescriptor {
            label: Some("zoom_test_device"),
            required_features: wgpu::Features::empty(),
            required_limits: wgpu::Limits::downlevel_webgl2_defaults()
                .using_resolution(adapter.limits()),
            memory_hints: wgpu::MemoryHints::MemoryUsage,
            ..Default::default()
        })
        .await
        .ok()
}

/// A black frame with a white bar across it, `bar` pixels wide along the axis.
fn generate_test_bar_frame(size: (u32, u32), axis: Axis, start: u32, bar: u32) -> CaptureFrame {
    let data: Vec<u8> = (0..size.1)
        .flat_map(|y| (0..size.0).map(move |x| axis.of((x, y))))
        .flat_map(|position| {
            let white = (start..start + bar).contains(&position);
            let value = if white { 255 } else { 0 };
            [value, value, value, 255]
        })
        .collect();
    CaptureFrame {
        data: data.into(),
        width: size.0,
        height: size.1,
        stride: size.0 * 4,
        format: PixelFormat::Rgba8,
    }
}

fn whole(frame: &CaptureFrame) -> VisibleRect {
    VisibleRect {
        x: 0.0,
        y: 0.0,
        width: frame.width as f32,
        height: frame.height as f32,
    }
}

fn generate_test_renderer(
    gpu: &(wgpu::Device, wgpu::Queue),
    method: InterpolationMethod,
) -> Renderer {
    Renderer::new(
        gpu.0.clone(),
        gpu.1.clone(),
        TARGET_FORMAT,
        SCREEN.0,
        SCREEN.1,
        method,
    )
    .unwrap()
}

/// Draws the frame with the real renderer and returns the red values of the line
/// through the middle of the picture along the axis.
fn render_middle_line(
    (device, queue): &(wgpu::Device, wgpu::Queue),
    renderer: &mut Renderer,
    frame: &CaptureFrame,
    visible: VisibleRect,
    axis: Axis,
) -> Vec<u8> {
    let target = device.create_texture(&wgpu::TextureDescriptor {
        label: Some("zoom_test_target"),
        size: wgpu::Extent3d {
            width: SCREEN.0,
            height: SCREEN.1,
            depth_or_array_layers: 1,
        },
        mip_level_count: 1,
        sample_count: 1,
        dimension: wgpu::TextureDimension::D2,
        format: TARGET_FORMAT,
        usage: wgpu::TextureUsages::RENDER_ATTACHMENT | wgpu::TextureUsages::COPY_SRC,
        view_formats: &[],
    });
    let view = target.create_view(&wgpu::TextureViewDescriptor::default());
    renderer.render_to_view(&view, frame, visible, false);

    let (origin, width, height) = match axis {
        Axis::X => ((0, SCREEN.1 / 2), SCREEN.0, 1),
        Axis::Y => ((SCREEN.0 / 2, 0), 1, SCREEN.1),
    };
    let bytes_per_row = (width * 4).next_multiple_of(wgpu::COPY_BYTES_PER_ROW_ALIGNMENT);
    let buffer = device.create_buffer(&wgpu::BufferDescriptor {
        label: Some("zoom_test_readback"),
        size: u64::from(bytes_per_row * height),
        usage: wgpu::BufferUsages::COPY_DST | wgpu::BufferUsages::MAP_READ,
        mapped_at_creation: false,
    });
    let mut encoder = device.create_command_encoder(&wgpu::CommandEncoderDescriptor::default());
    encoder.copy_texture_to_buffer(
        wgpu::TexelCopyTextureInfo {
            texture: &target,
            mip_level: 0,
            origin: wgpu::Origin3d {
                x: origin.0,
                y: origin.1,
                z: 0,
            },
            aspect: wgpu::TextureAspect::All,
        },
        wgpu::TexelCopyBufferInfo {
            buffer: &buffer,
            layout: wgpu::TexelCopyBufferLayout {
                offset: 0,
                bytes_per_row: Some(bytes_per_row),
                rows_per_image: None,
            },
        },
        wgpu::Extent3d {
            width,
            height,
            depth_or_array_layers: 1,
        },
    );
    queue.submit(std::iter::once(encoder.finish()));
    let slice = buffer.slice(..);
    let (sender, receiver) = std::sync::mpsc::channel();
    slice.map_async(wgpu::MapMode::Read, move |result| {
        let _ = sender.send(result);
    });
    device
        .poll(wgpu::PollType::Wait {
            submission_index: None,
            timeout: None,
        })
        .unwrap();
    receiver.recv().unwrap().unwrap();
    slice
        .get_mapped_range()
        .chunks(bytes_per_row as usize)
        .flat_map(|row| row[..(width * 4) as usize].as_chunks::<4>().0)
        .map(|pixel| pixel[0])
        .collect()
}

#[tokio::test]
async fn zoom_output_magnifies_by_the_zoom_level() {
    let Some(gpu) = generate_test_gpu_device().await else {
        return;
    };
    for method in [InterpolationMethod::Bilinear, InterpolationMethod::Bicubic] {
        let mut renderer = generate_test_renderer(&gpu, method);
        for zoom in [1.5_f32, 2.0, 5.0, 10.0, 20.0] {
            let size = (
                (SCREEN.0 as f32 / zoom).round() as u32,
                (SCREEN.1 as f32 / zoom).round() as u32,
            );
            for axis in Axis::BOTH {
                let frame = generate_test_bar_frame(size, axis, axis.of(size) / 2, 20);
                let line = render_middle_line(&gpu, &mut renderer, &frame, whole(&frame), axis);
                let bar = line.iter().filter(|&&value| value > HALF_BRIGHT).count() as f32;
                assert!(
                    (bar - 20.0 * zoom).abs() <= 2.0,
                    "{method:?} at {zoom}x along {axis:?}: a bar of 20 pixels is {bar} wide, not {}",
                    20.0 * zoom
                );
            }
        }
    }
}

#[tokio::test]
async fn zoom_output_shows_under_the_pointer_what_it_points_at() {
    let Some(gpu) = generate_test_gpu_device().await else {
        return;
    };
    let bounds = ScreenRect {
        x: 0,
        y: 0,
        width: SCREEN.0,
        height: SCREEN.1,
    };
    for method in [InterpolationMethod::Bilinear, InterpolationMethod::Bicubic] {
        let mut renderer = generate_test_renderer(&gpu, method);
        for (zoom, axis) in [1.5_f32, 2.0, 3.375, 10.0, 20.0]
            .into_iter()
            .flat_map(|zoom| Axis::BOTH.map(|axis| (zoom, axis)))
        {
            let length = axis.of(SCREEN);
            for place in [
                0,
                1,
                300,
                length / 2 - 1,
                length * 3 / 4,
                length - 2,
                length - 1,
            ] {
                // A black screen with one white row or column, right under the pointer.
                let (x, y) = match axis {
                    Axis::X => (place, SCREEN.1 / 2),
                    Axis::Y => (SCREEN.0 / 2, place),
                };
                let pointer = ScreenPoint {
                    x: x.cast_signed(),
                    y: y.cast_signed(),
                };
                let view = compute_source_view(pointer, zoom, SCREEN, bounds);
                let start = (view.region.x.cast_unsigned(), view.region.y.cast_unsigned());
                let frame = generate_test_bar_frame(
                    (view.region.width, view.region.height),
                    axis,
                    place - axis.of(start),
                    1,
                );
                let line = render_middle_line(&gpu, &mut renderer, &frame, view.visible, axis);

                assert!(
                    line[place as usize] > HALF_BRIGHT,
                    "{method:?} at {zoom}x along {axis:?}: not under the pointer at {place}"
                );
                let bar = line.iter().filter(|&&value| value > HALF_BRIGHT).count() as f32;
                assert!(
                    bar <= zoom + 2.0,
                    "{method:?} at {zoom}x along {axis:?}: one pixel is {bar} wide at {place}"
                );
            }
        }
    }
}

#[tokio::test]
async fn zoom_output_never_shows_an_older_frame_beside_a_smaller_one() {
    let Some(gpu) = generate_test_gpu_device().await else {
        return;
    };
    for method in [InterpolationMethod::Bilinear, InterpolationMethod::Bicubic] {
        let mut renderer = generate_test_renderer(&gpu, method);
        for axis in Axis::BOTH {
            let white = generate_test_bar_frame((1280, 720), axis, 0, 1280);
            let line = render_middle_line(&gpu, &mut renderer, &white, whole(&white), axis);
            assert!(
                line.iter().all(|&value| value == 255),
                "{method:?} along {axis:?}: the white frame has gaps"
            );

            let black = generate_test_bar_frame((96, 54), axis, 0, 0);
            let line = render_middle_line(&gpu, &mut renderer, &black, whole(&black), axis);
            assert!(
                line.iter().all(|&value| value == 0),
                "{method:?} along {axis:?}: the old frame shines through"
            );
        }
    }
}
