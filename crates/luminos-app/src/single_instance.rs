//! One Luminos per user. A second start shows the control panel of the first and ends.
//!
//! Two of them would overwrite each other's settings (US-4.2) and magnify each other's
//! view. It is also the way back to a hidden control panel on a desktop without a tray
//! (US-4.3).
//!
//! A lock on a file in the user's runtime directory decides who is first. The system
//! drops it when the process ends, however it ends. A socket beside it takes the
//! request to show the panel. Nothing is read from it, and only the user can reach it.

use std::fs::{File, OpenOptions, TryLockError};
use std::io::{Read as _, Write as _};
use std::os::unix::net::{UnixListener, UnixStream};
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

const LOCK_NAME: &str = "luminos.lock";
const SOCKET_NAME: &str = "luminos.sock";

/// How long a second start waits for the first to answer or to end.
const PATIENCE: Duration = Duration::from_secs(5);
/// Pause between two attempts.
const PAUSE: Duration = Duration::from_millis(50);
/// Pause after a connection could not be taken.
const ACCEPT_PAUSE: Duration = Duration::from_secs(1);

/// The outcome of a start.
#[derive(Debug)]
pub(crate) enum Start {
    /// Nobody else runs. Without an `Instance` nobody can tell, and a second start
    /// will not notice this one.
    First(Option<Instance>),
    /// The one that runs has shown its control panel.
    Second,
    /// One runs and does not answer.
    NoAnswer,
}

/// The right to be the only one.
#[derive(Debug)]
pub(crate) struct Instance {
    lock: File,
    listener: UnixListener,
}

/// Keeps other starts out for as long as it lives.
pub(crate) struct InstanceLock(#[allow(dead_code)] File);

/// Finds out whether Luminos already runs for this user.
pub(crate) fn claim() -> Start {
    let directory = std::env::var_os("XDG_RUNTIME_DIR").map(PathBuf::from);
    if let Some(directory) = directory.filter(|path| path.is_absolute()) {
        return claim_in(&directory, PATIENCE);
    }
    log::warn!("no XDG_RUNTIME_DIR; cannot tell whether Luminos already runs");
    Start::First(None)
}

fn claim_in(directory: &Path, patience: Duration) -> Start {
    let end = Instant::now() + patience;
    loop {
        match try_to_be_first(directory) {
            Ok(Some(instance)) => return Start::First(Some(instance)),
            Ok(None) => {}
            Err(e) => {
                log::warn!("cannot tell whether Luminos already runs: '{e}'");
                return Start::First(None);
            }
        }
        // No answer when the other one is ending. Then the lock is free soon.
        let left = end.saturating_duration_since(Instant::now());
        if left.is_zero() {
            return Start::NoAnswer;
        }
        if has_shown_its_panel(directory, left) {
            return Start::Second;
        }
        std::thread::sleep(PAUSE);
    }
}

/// Takes the lock and opens the socket. Returns `None` when another process has it.
fn try_to_be_first(directory: &Path) -> std::io::Result<Option<Instance>> {
    let lock = OpenOptions::new()
        .create(true)
        .write(true)
        .truncate(false)
        .open(directory.join(LOCK_NAME))?;
    match lock.try_lock() {
        Ok(()) => {}
        Err(TryLockError::WouldBlock) => return Ok(None),
        Err(TryLockError::Error(e)) => return Err(e),
    }
    // Whoever left a socket here is gone, or we would not have the lock.
    let socket = directory.join(SOCKET_NAME);
    let _ = std::fs::remove_file(&socket);
    let listener = UnixListener::bind(&socket)?;
    Ok(Some(Instance { lock, listener }))
}

/// Asks the running Luminos to show its control panel and waits until it has.
fn has_shown_its_panel(directory: &Path, patience: Duration) -> bool {
    let Ok(mut stream) = UnixStream::connect(directory.join(SOCKET_NAME)) else {
        return false;
    };
    stream.set_read_timeout(Some(patience)).is_ok() && stream.read_exact(&mut [0]).is_ok()
}

impl Instance {
    /// Calls `show` for every later start, on a thread of its own, and tells that start
    /// that it can end once `show` returns `true`. Returns the lock.
    ///
    /// # Errors
    /// Returns the error of the operating system when it cannot start a thread.
    pub(crate) fn answer(
        self,
        show: impl Fn() -> bool + Send + 'static,
    ) -> std::io::Result<InstanceLock> {
        let Self { lock, listener } = self;
        std::thread::Builder::new()
            .name("luminos-instance".to_string())
            .spawn(move || {
                loop {
                    match listener.accept() {
                        // Without an answer the stream closes, and the other start takes over
                        // as soon as this process has ended. It may also have lost its
                        // patience, and then nobody listens, and that is fine.
                        Ok((mut stream, _)) => {
                            if show() {
                                let _ = stream.write_all(&[1]);
                            }
                        }
                        // Such as too many open files, which can pass.
                        Err(e) => {
                            log::warn!("cannot take a request of a second start: '{e}'");
                            std::thread::sleep(ACCEPT_PAUSE);
                        }
                    }
                }
            })?;
        Ok(InstanceLock(lock))
    }
}

#[cfg(test)]
#[allow(clippy::unwrap_used)]
mod tests {
    use std::sync::Arc;
    use std::sync::atomic::{AtomicUsize, Ordering};

    use super::*;

    const SHORT: Duration = Duration::from_millis(300);

    fn first(start: Start) -> Instance {
        match start {
            Start::First(Some(instance)) => instance,
            other => panic!("expected to be the first, got {other:?}"),
        }
    }

    #[test]
    fn single_instance_second_start_shows_the_first() {
        let dir = tempfile::tempdir().unwrap();
        let shown = Arc::new(AtomicUsize::new(0));
        let counter = Arc::clone(&shown);
        let _lock = first(claim_in(dir.path(), SHORT))
            .answer(move || {
                counter.fetch_add(1, Ordering::SeqCst);
                true
            })
            .unwrap();

        for count in 1..=2 {
            assert!(matches!(claim_in(dir.path(), PATIENCE), Start::Second));
            assert_eq!(shown.load(Ordering::SeqCst), count);
        }
    }

    #[test]
    fn single_instance_socket_left_behind_does_not_matter() {
        let dir = tempfile::tempdir().unwrap();
        drop(first(claim_in(dir.path(), SHORT)));
        assert!(dir.path().join(SOCKET_NAME).exists(), "as after a crash");
        first(claim_in(dir.path(), SHORT));
    }

    #[test]
    fn single_instance_start_waits_for_one_that_is_ending() {
        let dir = tempfile::tempdir().unwrap();
        let ending = first(claim_in(dir.path(), SHORT));
        let end = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(200));
            drop(ending);
        });
        first(claim_in(dir.path(), PATIENCE));
        end.join().unwrap();
    }

    #[test]
    fn single_instance_start_does_not_end_when_nothing_was_shown() {
        let dir = tempfile::tempdir().unwrap();
        let _lock = first(claim_in(dir.path(), SHORT)).answer(|| false).unwrap();
        assert!(matches!(claim_in(dir.path(), SHORT), Start::NoAnswer));
    }

    #[test]
    fn single_instance_no_answer_is_reported() {
        let dir = tempfile::tempdir().unwrap();
        let _silent = first(claim_in(dir.path(), SHORT));
        assert!(matches!(claim_in(dir.path(), SHORT), Start::NoAnswer));
    }

    #[test]
    fn single_instance_unusable_directory_does_not_stop_the_start() {
        let dir = tempfile::tempdir().unwrap();
        let missing = dir.path().join("missing");
        assert!(matches!(claim_in(&missing, SHORT), Start::First(None)));
    }
}
