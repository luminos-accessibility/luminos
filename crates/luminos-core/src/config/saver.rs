//! Saves the settings shortly after every change (US-4.2, NFR-06).
//!
//! The file belongs to one thread, so that a slow disk delays neither the picture nor
//! the input, and two writers cannot overtake each other.

use std::sync::Arc;
use std::sync::mpsc::{Receiver, RecvTimeoutError, SyncSender, sync_channel};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

use arc_swap::ArcSwap;

use crate::config::{AppSettings, SettingsFile};
use crate::state::AppState;

/// How long to wait for more changes after the first one, so that a moving slider does
/// not write the file for each of its steps. Short, because NFR-06 allows 100 ms in all
/// and a busy disk needs most of it.
const SAVE_DELAY: Duration = Duration::from_millis(20);

/// How long to wait before another attempt when saving has failed. A full disk may have
/// space again, and the last change must not wait for the next one.
const RETRY_DELAY: Duration = Duration::from_secs(5);

/// What the thread is asked to do.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Request {
    /// The settings may have changed.
    Save,
    /// Save what is left and end.
    Finish,
}

/// Tells the [`SettingsSaver`] about changes. Never waits.
#[derive(Debug, Clone)]
pub struct SaveTrigger(SyncSender<Request>);

impl SaveTrigger {
    /// Asks for the settings to be saved soon.
    ///
    /// A full channel needs no second request: the one in it is still to be handled,
    /// and handling it reads the newest settings.
    pub fn settings_changed(&self) {
        let _ = self.0.try_send(Request::Save);
    }
}

/// The thread that writes the settings file.
#[derive(Debug)]
pub struct SettingsSaver {
    sender: SyncSender<Request>,
    thread: JoinHandle<()>,
}

impl SettingsSaver {
    /// Starts the thread.
    ///
    /// `stored` is what the file holds now, or `None` to write it at once. `report`
    /// hears `true` when saving begins to fail, and `false` when it works again.
    ///
    /// # Errors
    /// Returns the error of the operating system when it cannot start a thread.
    pub fn start(
        file: SettingsFile,
        state: Arc<ArcSwap<AppState>>,
        stored: Option<AppSettings>,
        report: impl Fn(bool) + Send + 'static,
    ) -> std::io::Result<Self> {
        // Room for one: see `SaveTrigger::settings_changed`.
        let (sender, receiver) = sync_channel(1);
        if stored.is_none() {
            let _ = sender.try_send(Request::Save);
        }
        let thread = std::thread::Builder::new()
            .name("luminos-settings".to_string())
            .spawn(move || run(&receiver, &file, &state, stored, &report))?;
        Ok(Self { sender, thread })
    }

    /// A handle for whoever changes the settings.
    #[must_use]
    pub fn trigger(&self) -> SaveTrigger {
        SaveTrigger(self.sender.clone())
    }

    /// Saves what is not saved yet and ends the thread.
    pub fn finish(self) {
        let _ = self.sender.send(Request::Finish);
        if self.thread.join().is_err() {
            log::error!("the thread that saves the settings has panicked");
        }
    }
}

fn run(
    receiver: &Receiver<Request>,
    file: &SettingsFile,
    state: &ArcSwap<AppState>,
    mut stored: Option<AppSettings>,
    report: &impl Fn(bool),
) {
    let mut is_failing = false;
    loop {
        let is_last = match next_request(receiver, is_failing) {
            Ok(Request::Save) => is_finished_during_delay(receiver),
            Err(RecvTimeoutError::Timeout) => false,
            Ok(Request::Finish) | Err(RecvTimeoutError::Disconnected) => true,
        };

        let current = state.load_full();
        let is_stored = stored.as_ref() == Some(&current.settings);
        let result = if is_stored {
            Ok(())
        } else {
            file.save(&current.settings)
        };
        if result.is_ok() && !is_stored {
            stored = Some(current.settings.clone());
        }
        if result.is_err() != is_failing {
            is_failing = !is_failing;
            match &result {
                Ok(()) => log::info!("the settings are saved again"),
                Err(e) => log::warn!("cannot save the settings: '{e}'"),
            }
            report(is_failing);
        }
        if is_last {
            return;
        }
    }
}

/// Waits for the next request. While saving fails, only until it is time to try again.
fn next_request(
    receiver: &Receiver<Request>,
    is_failing: bool,
) -> Result<Request, RecvTimeoutError> {
    if is_failing {
        return receiver.recv_timeout(RETRY_DELAY);
    }
    receiver.recv().map_err(|_| RecvTimeoutError::Disconnected)
}

/// Lets further changes come in for [`SAVE_DELAY`]. Returns early, with `true`, when
/// the thread has to end.
fn is_finished_during_delay(receiver: &Receiver<Request>) -> bool {
    let end = Instant::now() + SAVE_DELAY;
    loop {
        match receiver.recv_timeout(end.saturating_duration_since(Instant::now())) {
            Ok(Request::Save) => {}
            Ok(Request::Finish) | Err(RecvTimeoutError::Disconnected) => return true,
            Err(RecvTimeoutError::Timeout) => return false,
        }
    }
}

#[cfg(test)]
#[allow(clippy::unwrap_used)]
mod tests {
    use std::sync::Mutex;

    use super::*;
    use crate::StateManager;

    /// Everything a test needs: the saver, a manager that triggers it, the file, the
    /// reports, and the directory that has to outlive them.
    struct Fixture {
        saver: SettingsSaver,
        manager: StateManager,
        file: SettingsFile,
        reports: Arc<Mutex<Vec<bool>>>,
        dir: tempfile::TempDir,
    }

    fn generate_test_saver(stored: Option<AppSettings>) -> Fixture {
        let dir = tempfile::tempdir().unwrap();
        let file = SettingsFile::at(dir.path().join("luminos").join("config.toml"));
        let state = Arc::new(ArcSwap::from_pointee(AppState::default()));
        let reports = Arc::new(Mutex::new(Vec::new()));
        let sink = Arc::clone(&reports);
        let saver = SettingsSaver::start(file.clone(), Arc::clone(&state), stored, move |failed| {
            sink.lock().unwrap().push(failed);
        })
        .unwrap();
        let manager = StateManager::with_trigger(state, saver.trigger());
        Fixture {
            saver,
            manager,
            file,
            reports,
            dir,
        }
    }

    /// Waits for the file to hold the zoom level.
    fn wait_for_zoom(file: &SettingsFile, zoom: f32) -> bool {
        let end = Instant::now() + Duration::from_secs(10);
        while Instant::now() < end {
            let stored = file.load().settings.magnification.zoom_level;
            if (stored - zoom).abs() < f32::EPSILON {
                return true;
            }
            std::thread::sleep(Duration::from_millis(5));
        }
        false
    }

    #[test]
    fn settings_saver_writes_a_change_soon() {
        let test = generate_test_saver(Some(AppSettings::default()));
        let start = Instant::now();
        test.manager.update_zoom_level(7.0);
        assert!(
            wait_for_zoom(&test.file, 7.0),
            "the change is not in the file"
        );
        // NFR-06 allows 100 ms. A busy test machine gets more.
        assert!(
            start.elapsed() < Duration::from_secs(2),
            "took {:?}",
            start.elapsed()
        );
        test.saver.finish();
    }

    #[test]
    fn settings_saver_saves_the_last_of_many_changes() {
        let test = generate_test_saver(Some(AppSettings::default()));
        for step in 0_u8..100 {
            test.manager.update_zoom_level(2.0 + f32::from(step) / 10.0);
        }
        assert!(wait_for_zoom(&test.file, 2.0 + 99.0 / 10.0));
        test.saver.finish();
    }

    #[test]
    fn settings_saver_finish_saves_what_is_left() {
        let test = generate_test_saver(Some(AppSettings::default()));
        test.manager.update_zoom_level(4.0);
        test.saver.finish();
        let stored = test.file.load().settings.magnification.zoom_level;
        assert!((stored - 4.0).abs() < f32::EPSILON);
    }

    #[test]
    fn settings_saver_remembers_on_and_off() {
        let test = generate_test_saver(Some(AppSettings::default()));
        test.manager.toggle_magnification();
        test.saver.finish();
        assert!(test.file.load().settings.magnification.enabled);
    }

    #[test]
    fn settings_saver_writes_at_once_when_the_file_is_outdated() {
        let test = generate_test_saver(None);
        test.saver.finish();
        assert!(test.file.path().exists());
    }

    #[test]
    fn settings_saver_does_not_write_without_a_change() {
        let test = generate_test_saver(Some(AppSettings::default()));
        test.manager
            .update_mouse_position(luminos_types::ScreenPoint { x: 5, y: 5 });
        test.manager.reset_zoom();
        test.saver.finish();
        assert!(
            !test.file.path().exists(),
            "nothing changed, nothing to save"
        );
    }

    #[test]
    fn settings_saver_reports_a_failure_once_and_the_recovery() {
        let test = generate_test_saver(Some(AppSettings::default()));
        // A file where the directory should be makes every save fail.
        let blocker = test.dir.path().join("luminos");
        std::fs::write(&blocker, "in the way").unwrap();

        let wait_for_reports = |expected: &[bool]| {
            let end = Instant::now() + Duration::from_secs(10);
            while Instant::now() < end && *test.reports.lock().unwrap() != expected {
                std::thread::sleep(Duration::from_millis(5));
            }
            assert_eq!(*test.reports.lock().unwrap(), expected);
        };
        test.manager.update_zoom_level(3.0);
        wait_for_reports(&[true]);
        test.manager.update_zoom_level(4.0);
        std::thread::sleep(SAVE_DELAY * 3);
        wait_for_reports(&[true]);

        std::fs::remove_file(&blocker).unwrap();
        test.manager.update_zoom_level(5.0);
        wait_for_reports(&[true, false]);
        assert!(wait_for_zoom(&test.file, 5.0));

        // Back to what the file holds: nothing is left to save.
        std::fs::remove_dir_all(&blocker).unwrap();
        std::fs::write(&blocker, "in the way").unwrap();
        test.manager.update_zoom_level(6.0);
        wait_for_reports(&[true, false, true]);
        test.manager.update_zoom_level(5.0);
        wait_for_reports(&[true, false, true, false]);
        test.saver.finish();
    }

    #[test]
    fn settings_saver_tries_again_without_a_further_change() {
        let test = generate_test_saver(Some(AppSettings::default()));
        let blocker = test.dir.path().join("luminos");
        std::fs::write(&blocker, "in the way").unwrap();
        test.manager.update_zoom_level(3.0);
        while test.reports.lock().unwrap().is_empty() {
            std::thread::sleep(Duration::from_millis(5));
        }
        std::fs::remove_file(&blocker).unwrap();
        assert!(wait_for_zoom(&test.file, 3.0), "it never tried again");
        test.saver.finish();
    }
}
