// Linux X11 backend.

mod activation;
pub(crate) mod capture;
pub mod input;
pub mod keymap;
pub mod window;

// `luminos-app` uses these types directly; nothing builds a `PlatformBackends`
// from them yet. No code inside this crate uses the re-exports.
#[allow(unused_imports)]
pub use activation::activate_window;
#[allow(unused_imports)]
pub use capture::XcbCapture;
pub use input::X11InputMonitor;
#[allow(unused_imports)]
pub use window::X11WindowManager;
