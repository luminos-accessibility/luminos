//! Connects the settings file to the running application: reads it at the start, has
//! every change saved, and keeps what the control panel has to tell the user.

use std::sync::{Arc, Mutex, PoisonError};

use arc_swap::ArcSwap;
use tauri_specta::Event as _;

use luminos_core::{
    AppState, LoadProblem, LoadedSettings, SettingsFile, SettingsSaver, StateManager,
};

use crate::events::SettingsStatusChangedEvent;

/// What the user has to know about the settings file (NFR-06, A11Y-04.2). The control
/// panel puts it into words.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize, specta::Type)]
pub struct SettingsStatus {
    /// Where the settings are kept, if the system has a place for them.
    pub path: Option<String>,
    /// What went wrong when they were read at the start.
    pub load_problem: Option<LoadProblem>,
    /// Where a damaged file was copied to.
    pub backup_path: Option<String>,
    /// Changes cannot be saved at the moment.
    pub is_save_failing: bool,
}

impl SettingsStatus {
    fn new(file: Option<&SettingsFile>, loaded: &LoadedSettings) -> Self {
        Self {
            path: file.map(|file| file.path().display().to_string()),
            load_problem: loaded.problem,
            backup_path: loaded
                .backup
                .as_ref()
                .map(|path| path.display().to_string()),
            is_save_failing: false,
        }
    }
}

/// Reads the settings. There is no file when the system names no place for one.
pub(crate) fn read_at_start() -> (Option<SettingsFile>, LoadedSettings) {
    match SettingsFile::in_default_place() {
        Ok(file) => {
            let loaded = file.load();
            (Some(file), loaded)
        }
        Err(e) => {
            log::warn!("no place for the settings: '{e}'; using the defaults");
            let loaded = LoadedSettings::defaults(Some(LoadProblem::NoDirectory));
            (None, loaded)
        }
    }
}

/// The parts of [`LuminosHandle`](crate::LuminosHandle) that belong to the settings.
pub(crate) struct Settings {
    /// Changes the state, and has changed settings saved.
    pub(crate) state_manager: StateManager,
    /// What the control panel has to tell the user.
    pub(crate) status: Arc<Mutex<SettingsStatus>>,
    /// Saves the settings. `None` when that is not possible in this run.
    pub(crate) saver: Option<SettingsSaver>,
}

impl Settings {
    /// Has every change saved from now on. A failure is told to the control panel.
    pub(crate) fn keep(
        app: &tauri::AppHandle,
        app_state: &Arc<ArcSwap<AppState>>,
        file: Option<SettingsFile>,
        loaded: LoadedSettings,
    ) -> Self {
        let status = Arc::new(Mutex::new(SettingsStatus::new(file.as_ref(), &loaded)));

        let file = file.filter(|_| loaded.may_be_saved());
        let saver = file.and_then(|file| {
            let stored = (!loaded.is_outdated).then_some(loaded.settings);
            let (app, shared) = (app.clone(), Arc::clone(&status));
            let report = move |is_save_failing| {
                let changed = {
                    let mut status = shared.lock().unwrap_or_else(PoisonError::into_inner);
                    status.is_save_failing = is_save_failing;
                    status.clone()
                };
                if let Err(e) = SettingsStatusChangedEvent(changed).emit(&app) {
                    log::warn!("emit settings_status_changed failed: '{e}'");
                }
            };
            SettingsSaver::start(file, Arc::clone(app_state), stored, report)
                .inspect_err(|e| log::error!("cannot start the thread that saves: '{e}'"))
                .ok()
        });

        let state_manager = match &saver {
            Some(saver) => StateManager::with_trigger(Arc::clone(app_state), saver.trigger()),
            None => StateManager::new(Arc::clone(app_state)),
        };
        Self {
            state_manager,
            status,
            saver,
        }
    }
}

#[cfg(test)]
#[allow(clippy::unwrap_used)]
mod tests {
    use super::*;

    #[test]
    fn settings_status_names_the_file_and_the_copy() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("config.toml");
        std::fs::write(&path, "damage").unwrap();
        let file = SettingsFile::at(path.clone());
        let status = SettingsStatus::new(Some(&file), &file.load());
        assert_eq!(
            status,
            SettingsStatus {
                path: Some(path.display().to_string()),
                load_problem: Some(LoadProblem::AllReplaced),
                backup_path: Some(format!("{}.bak", path.display())),
                is_save_failing: false,
            }
        );
    }
}
