//! The settings: what there is, where they are kept, and when they are saved.
//!
//! [`schema`] defines [`AppSettings`], [`mod@file`] reads and writes `config.toml`, and
//! [`saver`] writes it after every change.

pub mod error;
pub mod file;
pub mod saver;
pub mod schema;

pub use error::ConfigError;
pub use file::{LoadProblem, LoadedSettings, SettingsFile};
pub use saver::{SaveTrigger, SettingsSaver};
pub use schema::AppSettings;
