//! Engine -> control-panel `tauri-specta` events.
//!
//! These are the **panel-sync** channel: emitted to the webview when the engine
//! changes them out-of-band (e.g. a global hotkey), so the Zustand store
//! stays in sync. Waking the render loop is a separate matter, done with the
//! `AppNotifier` dirty flag.
//!
//! ## `event_name` is MANDATORY
//!
//! The `#[derive(tauri_specta::Event)]` macro derives the wire name from the
//! struct identifier kebab-cased when no `event_name` is given — so
//! `ZoomChangedEvent` would become `"zoom-changed-event"`, breaking the
//! frontend (which listens for `"zoom_changed"`). The explicit
//! `#[tauri_specta(event_name = "...")]` pins the wire name to the `snake_case`
//! identifier the frontend expects.

/// Emitted when the engine changes the zoom level (hotkey-origin). Payload is
/// the new zoom multiplier. Wire name: `zoom_changed`; generated TS object key:
/// `events.zoomChanged`.
#[derive(Clone, serde::Serialize, serde::Deserialize, specta::Type, tauri_specta::Event)]
#[tauri_specta(event_name = "zoom_changed")]
pub struct ZoomChangedEvent(pub f32);

/// Emitted when the magnification mode changes. Payload is the new mode. Wire
/// name: `mode_changed`; generated TS object key: `events.modeChanged`.
///
/// No shortcut changes the mode yet (`dispatch_hotkey` in
/// `luminos_core::hotkeys` ignores `CycleMode` until E5), so today the event
/// only echoes a mode that was set from the panel itself.
#[derive(Clone, serde::Serialize, serde::Deserialize, specta::Type, tauri_specta::Event)]
#[tauri_specta(event_name = "mode_changed")]
pub struct ModeChangedEvent(pub luminos_types::MagnificationMode);

/// Emitted when magnification is turned on or off, so that the switch in the panel also
/// follows the shortcut (US-4.1). Payload is whether the screen is magnified. Wire name:
/// `enabled_changed`; generated TS object key: `events.enabledChanged`.
#[derive(Clone, serde::Serialize, serde::Deserialize, specta::Type, tauri_specta::Event)]
#[tauri_specta(event_name = "enabled_changed")]
pub struct EnabledChangedEvent(pub bool);

/// Emitted when saving the settings begins to fail and when it works again. Wire name:
/// `settings_status_changed`; generated TS object key: `events.settingsStatusChanged`.
#[derive(Clone, serde::Serialize, serde::Deserialize, specta::Type, tauri_specta::Event)]
#[tauri_specta(event_name = "settings_status_changed")]
pub struct SettingsStatusChangedEvent(pub crate::settings::SettingsStatus);
