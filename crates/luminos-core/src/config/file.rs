//! The settings file, `config.toml`.
//!
//! **Reading never fails and keeps what it can** (NFR-06, SEC-05): a value that is
//! missing, unknown or makes no sense gets its default, the others stay. A number
//! outside its range is limited to it. Before a damaged file is replaced, a copy is
//! put beside it.
//!
//! **Writing is atomic:** a temporary file in the same directory is flushed to disk
//! and renamed over the old one, so a power cut leaves one of the two, never half of
//! one.

use std::io::{ErrorKind, Write as _};
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use toml::{Table, Value};

use crate::config::AppSettings;
use crate::config::error::ConfigError;

/// Version of the file format, for a later format that needs a conversion.
const SCHEMA_VERSION: u32 = 1;

/// Application sub-directory under the platform config directory.
const APP_DIR: &str = "luminos";
/// Config file name within the application config directory.
const CONFIG_FILE_NAME: &str = "config.toml";
/// Name of the copy of a damaged file. Later ones get a number.
const BACKUP_FILE_NAME: &str = "config.toml.bak";
/// The largest file that is read. Ours has about 2 KB. Reading takes time that grows with
/// the square of the number of values, and the user waits for it.
const MAX_FILE_SIZE: u64 = 32 * 1024;
/// Numbered copies tried before giving up.
const MAX_NUMBERED_BACKUPS: u32 = 1000;

/// The content of the file. The version stands outside the settings, so that it can
/// be read before them.
#[derive(Serialize)]
struct FileContent<'a> {
    schema_version: u32,
    settings: &'a AppSettings,
}

/// The place of the settings on the disk.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SettingsFile {
    path: PathBuf,
}

/// What went wrong while the settings were read.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, specta::Type)]
pub enum LoadProblem {
    /// Nothing in the file made sense. Every setting has its default.
    AllReplaced,
    /// Some values made no sense. They have their defaults, the others are kept.
    SomeReplaced,
    /// The file is there but cannot be read. It is left alone, so nothing is saved.
    NotReadable,
    /// The system names no directory for settings, so nothing is saved.
    NoDirectory,
}

/// The settings as read at the start.
#[derive(Debug, Clone, PartialEq)]
pub struct LoadedSettings {
    /// Complete settings, whatever the file looked like.
    pub settings: AppSettings,
    /// What the user has to be told, if anything.
    pub problem: Option<LoadProblem>,
    /// Where the damaged file was copied to.
    pub backup: Option<PathBuf>,
    /// The file holds something else than `settings` and has to be written again.
    pub is_outdated: bool,
}

impl LoadedSettings {
    /// Whether the settings may be written. Not over a file that could not be read or
    /// copied: it may hold settings that the user still wants.
    #[must_use]
    pub fn may_be_saved(&self) -> bool {
        match self.problem {
            None => true,
            Some(LoadProblem::AllReplaced | LoadProblem::SomeReplaced) => self.backup.is_some(),
            Some(LoadProblem::NotReadable | LoadProblem::NoDirectory) => false,
        }
    }

    /// The defaults, with the reason why nothing better was found.
    #[must_use]
    pub fn defaults(problem: Option<LoadProblem>) -> Self {
        Self {
            settings: AppSettings::default(),
            problem,
            backup: None,
            is_outdated: false,
        }
    }
}

/// Resolve the `config.toml` path from explicit `XDG_CONFIG_HOME` / `HOME`
/// values, applying XDG base-directory rules.
///
/// Resolution order:
/// 1. `$XDG_CONFIG_HOME/luminos/config.toml` when it is an **absolute** path.
/// 2. `$HOME/.config/luminos/config.toml` otherwise.
/// 3. [`ConfigError::NoConfigDir`] when neither is usable.
///
/// This is a pure function (no environment access) so the resolution logic is
/// deterministically unit-testable; [`SettingsFile::in_default_place`] feeds it the
/// live environment.
fn resolve_config_path(
    xdg_config_home: Option<PathBuf>,
    home: Option<PathBuf>,
) -> Result<PathBuf, ConfigError> {
    let config_dir = xdg_config_home
        .filter(|p| p.is_absolute())
        .or_else(|| home.map(|h| h.join(".config")))
        .ok_or(ConfigError::NoConfigDir)?;
    Ok(config_dir.join(APP_DIR).join(CONFIG_FILE_NAME))
}

/// Read an environment variable as a non-empty [`PathBuf`].
///
/// An unset or empty variable yields `None` so that, e.g., `XDG_CONFIG_HOME=""`
/// is treated as absent rather than resolving to the current directory.
fn env_path(key: &str) -> Option<PathBuf> {
    std::env::var_os(key)
        .filter(|v| !v.is_empty())
        .map(PathBuf::from)
}

impl SettingsFile {
    /// The file in the place where the system keeps settings.
    ///
    /// On Linux that is `$XDG_CONFIG_HOME/luminos/config.toml`, by default
    /// `~/.config/luminos/config.toml`.
    ///
    /// # Errors
    /// Returns [`ConfigError::NoConfigDir`] when the system names no such place.
    pub fn in_default_place() -> Result<Self, ConfigError> {
        // Lower case, because `directories` uses the name as it is on some systems.
        if let Some(dirs) = directories::ProjectDirs::from("dev", APP_DIR, APP_DIR) {
            return Ok(Self::at(dirs.config_dir().join(CONFIG_FILE_NAME)));
        }
        resolve_config_path(env_path("XDG_CONFIG_HOME"), env_path("HOME")).map(Self::at)
    }

    /// The file at an explicit path.
    #[must_use]
    pub fn at(path: PathBuf) -> Self {
        Self { path }
    }

    /// Where the file is, or will be.
    #[must_use]
    pub fn path(&self) -> &Path {
        &self.path
    }

    /// Reads the settings. A missing file gives the defaults, a damaged one is copied
    /// and gives every value that can still be read.
    #[must_use]
    pub fn load(&self) -> LoadedSettings {
        let path = self.path.display();
        let content = match read_small_file(&self.path) {
            Ok(content) => content,
            // A link to nowhere is another matter: its target may be on a drive that is
            // not there yet.
            Err(e) if e.kind() == ErrorKind::NotFound && !self.path.is_symlink() => {
                log::info!("no settings file at '{path}'; using the defaults");
                return LoadedSettings::defaults(None);
            }
            Err(e) => {
                log::warn!("cannot read the settings file '{path}': '{e}'; using the defaults");
                return LoadedSettings::defaults(Some(LoadProblem::NotReadable));
            }
        };

        let stored = match stored_settings(&content) {
            Ok(stored) => stored,
            Err(reason) => {
                log::warn!("the settings file '{path}' is damaged: '{reason}'");
                return LoadedSettings {
                    backup: self.back_up(&content),
                    is_outdated: true,
                    ..LoadedSettings::defaults(Some(LoadProblem::AllReplaced))
                };
            }
        };

        let (settings, unreadable) = readable_settings(stored);
        let limited = settings.clone().limited_to_ranges();
        let is_limited = limited != settings;
        if is_limited {
            log::warn!("the settings file '{path}' has numbers outside their range; limited them");
        }
        if unreadable.is_empty() {
            return LoadedSettings {
                settings: limited,
                problem: None,
                backup: None,
                is_outdated: is_limited,
            };
        }
        log::warn!(
            "the settings file '{path}' has values that cannot be read: '{}'",
            unreadable.join("', '")
        );
        LoadedSettings {
            settings: limited,
            problem: Some(LoadProblem::SomeReplaced),
            backup: self.back_up(&content),
            is_outdated: true,
        }
    }

    /// Writes the settings, readable by the user only. Creates the directory.
    ///
    /// # Errors
    /// [`ConfigError::Serialize`] when the settings cannot be written as TOML, or
    /// [`ConfigError::Io`] on any failure of the file system. The old file is then
    /// still in place.
    pub fn save(&self, settings: &AppSettings) -> Result<(), ConfigError> {
        let body = toml::to_string_pretty(&FileContent {
            schema_version: SCHEMA_VERSION,
            settings,
        })?;
        // Some people keep the file elsewhere and put a link here. Write to where the
        // link points instead of replacing it.
        let target = if self.path.is_symlink() {
            std::fs::canonicalize(&self.path).map_err(|source| ConfigError::Io {
                path: self.path.display().to_string(),
                source,
            })?
        } else {
            self.path.clone()
        };
        atomic_write(&target, body.as_bytes())?;
        log::debug!("saved the settings to '{}'", target.display());
        Ok(())
    }

    /// Copies a damaged file, so that the user can look into it, and returns the place.
    ///
    /// Copies and does not move it: until the repaired settings are written, the
    /// damaged file is all there is. An earlier copy is never overwritten, and one
    /// with the same content is not made twice.
    fn back_up(&self, content: &[u8]) -> Option<PathBuf> {
        let numbered = (1..=MAX_NUMBERED_BACKUPS).map(|n| format!("{BACKUP_FILE_NAME}.{n}"));
        for name in std::iter::once(BACKUP_FILE_NAME.to_string()).chain(numbered) {
            let copy = self.path.with_file_name(name);
            match write_new(&copy, content) {
                Ok(()) => {
                    log::warn!("kept the damaged settings file as '{}'", copy.display());
                    return Some(copy);
                }
                Err(e) if e.kind() == ErrorKind::AlreadyExists => {
                    if read_small_file(&copy).is_ok_and(|existing| existing == content) {
                        return Some(copy);
                    }
                }
                Err(e) => {
                    log::warn!(
                        "cannot copy the damaged settings to '{}': '{e}'",
                        copy.display()
                    );
                    return None;
                }
            }
        }
        log::warn!("no free name for a copy of the damaged settings file");
        None
    }
}

/// Takes the table of settings out of the content of the file.
fn stored_settings(content: &[u8]) -> Result<Table, String> {
    let text = std::str::from_utf8(content).map_err(|e| e.to_string())?;
    let mut file: Table = text.parse().map_err(|e: toml::de::Error| e.to_string())?;
    match file.remove("settings") {
        Some(Value::Table(settings)) => Ok(settings),
        _ => Err("it has no table named settings".to_string()),
    }
}

/// Puts every stored value that can be read over the defaults, and names the others.
fn readable_settings(stored: Table) -> (AppSettings, Vec<String>) {
    let mut merged = Table::try_from(AppSettings::default()).unwrap_or_default();
    let mut unreadable = Vec::new();
    merge_readable(&mut merged, &[], stored, &mut unreadable);
    (merged.try_into().unwrap_or_default(), unreadable)
}

/// Tries the values of one table one by one, each within the complete settings, so
/// that the types of [`AppSettings`] decide what can be read.
fn merge_readable(
    merged: &mut Table,
    path: &[String],
    stored: Table,
    unreadable: &mut Vec<String>,
) {
    for (key, value) in stored {
        let mut here = path.to_vec();
        here.push(key.clone());
        let known = table_at(merged, path).and_then(|table| table.get(&key));
        match (known, value) {
            (Some(Value::Table(_)), Value::Table(inner)) => {
                merge_readable(merged, &here, inner, unreadable);
            }
            (_, value) => {
                let mut candidate = merged.clone();
                if let Some(table) = table_at(&mut candidate, path) {
                    table.insert(key, value);
                }
                if candidate.clone().try_into::<AppSettings>().is_ok() {
                    *merged = candidate;
                } else {
                    unreadable.push(here.join("."));
                }
            }
        }
    }
}

/// The table at a path of keys.
fn table_at<'a>(root: &'a mut Table, path: &[String]) -> Option<&'a mut Table> {
    path.iter().try_fold(root, |table, key| {
        table.get_mut(key).and_then(Value::as_table_mut)
    })
}

/// Reads a file, if it is one and not larger than a settings file can be. Opening a pipe
/// would wait for somebody to write into it.
fn read_small_file(path: &Path) -> std::io::Result<Vec<u8>> {
    let metadata = std::fs::metadata(path)?;
    if !metadata.is_file() {
        return Err(std::io::Error::other("it is not a file"));
    }
    if metadata.len() > MAX_FILE_SIZE {
        return Err(std::io::Error::other("it is far too large"));
    }
    std::fs::read(path)
}

/// Writes a file that must not exist yet, readable by the user only.
fn write_new(path: &Path, content: &[u8]) -> std::io::Result<()> {
    let mut file = std::fs::File::create_new(path)?;
    let written = set_owner_only_permissions(&file)
        .and_then(|()| file.write_all(content))
        .and_then(|()| file.sync_all());
    if written.is_err() {
        let _ = std::fs::remove_file(path);
    }
    written
}

/// Write `bytes` to `path` atomically.
///
/// Steps: create the parent directory, write to a uniquely-named temp file in
/// the **same** directory (so `rename` stays on one filesystem and is atomic),
/// flush + `sync_all`, set mode `0600` on Unix, then `rename` over the target.
/// On any error the temp file is removed (best-effort) before returning. After
/// a successful rename, the parent **directory** is fsync'd (best-effort, Unix)
/// so the directory-entry change is itself durable (see [`sync_parent_dir`]).
fn atomic_write(path: &Path, bytes: &[u8]) -> Result<(), ConfigError> {
    let parent = path.parent().ok_or_else(|| ConfigError::Io {
        path: path.display().to_string(),
        source: std::io::Error::new(
            std::io::ErrorKind::InvalidInput,
            "config path has no parent directory",
        ),
    })?;

    let io_err = |p: &Path, source: std::io::Error| ConfigError::Io {
        path: p.display().to_string(),
        source,
    };

    std::fs::create_dir_all(parent).map_err(|e| io_err(parent, e))?;

    let tmp = temp_path_for(path);
    if let Err(err) = write_synced(&tmp, bytes) {
        let _ = std::fs::remove_file(&tmp);
        return Err(io_err(&tmp, err));
    }

    if let Err(err) = std::fs::rename(&tmp, path) {
        let _ = std::fs::remove_file(&tmp);
        return Err(io_err(path, err));
    }

    // Durability of the rename itself: on ext4/xfs the directory-entry change is
    // not on stable storage until the directory is fsync'd. Best-effort — the
    // data write already succeeded; a failed dir-sync should not fail the save.
    sync_parent_dir(parent);
    Ok(())
}

/// fsync the directory `parent` so a preceding `rename` into it is durable.
///
/// Best-effort and Unix-only: opens the directory as a read handle and
/// `sync_all()`s it. Errors are ignored (the standard atomic-write idiom) —
/// the file data is already synced; only crash-window durability of the
/// directory entry is at stake.
#[cfg(unix)]
fn sync_parent_dir(parent: &Path) {
    if let Ok(dir) = std::fs::File::open(parent) {
        let _ = dir.sync_all();
    }
}

/// Non-Unix no-op for [`sync_parent_dir`] (directory fsync semantics differ on
/// Windows/macOS; handled in their platform branches).
#[cfg(not(unix))]
fn sync_parent_dir(_parent: &Path) {}

/// Write `bytes` to `tmp`, flush, `fsync`, and (on Unix) chmod 0600.
///
/// Returns the raw [`std::io::Error`] so the caller can attach the offending
/// path. Kept separate from [`atomic_write`] to keep its `?` chain flat.
fn write_synced(tmp: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let mut file = std::fs::File::create(tmp)?;
    file.write_all(bytes)?;
    file.flush()?;
    file.sync_all()?;
    set_owner_only_permissions(&file)?;
    Ok(())
}

/// Restrict a file to owner read/write (`0600`) on Unix. No-op elsewhere
/// (Windows/macOS ACL handling is deferred to their platform branches).
#[cfg(unix)]
fn set_owner_only_permissions(file: &std::fs::File) -> std::io::Result<()> {
    use std::os::unix::fs::PermissionsExt;
    file.set_permissions(std::fs::Permissions::from_mode(0o600))
}

/// Non-Unix no-op for [`set_owner_only_permissions`].
#[cfg(not(unix))]
fn set_owner_only_permissions(_file: &std::fs::File) -> std::io::Result<()> {
    Ok(())
}

/// Build a unique sibling temp path for `path` (same directory, so `rename` is
/// atomic). Uniqueness comes from the process id plus a monotonic counter, so
/// concurrent saves within or across processes don't collide.
fn temp_path_for(path: &Path) -> PathBuf {
    use std::sync::atomic::{AtomicU64, Ordering};
    static COUNTER: AtomicU64 = AtomicU64::new(0);

    let seq = COUNTER.fetch_add(1, Ordering::Relaxed);
    let pid = std::process::id();
    let stem = path.file_name().map_or_else(
        || CONFIG_FILE_NAME.to_string(),
        |n| n.to_string_lossy().into_owned(),
    );
    let tmp_name = format!(".{stem}.{pid}.{seq}.tmp");
    match path.parent() {
        Some(parent) => parent.join(tmp_name),
        None => PathBuf::from(tmp_name),
    }
}

#[cfg(test)]
#[allow(clippy::unwrap_used, clippy::expect_used)]
mod tests {
    use super::*;
    use crate::state::MagnificationMode;

    /// Settings that differ from the defaults in every group.
    fn generate_test_settings() -> AppSettings {
        let mut settings = AppSettings::default();
        settings.magnification.enabled = true;
        settings.magnification.zoom_level = 5.0;
        settings.magnification.mode = MagnificationMode::Docked;
        settings.magnification.docked_size_percent = Some(30);
        settings.color_filter.brightness = 0.25;
        settings.cursor.enlarged_cursor = true;
        settings.speech.voice_id = "voice".to_string();
        settings.start_on_login = true;
        settings
    }

    /// A settings file in a new directory, with this content if there is any.
    fn generate_test_file(content: Option<&[u8]>) -> (tempfile::TempDir, SettingsFile) {
        let dir = tempfile::tempdir().unwrap();
        let file = SettingsFile::at(dir.path().join(APP_DIR).join(CONFIG_FILE_NAME));
        if let Some(content) = content {
            std::fs::create_dir_all(file.path().parent().unwrap()).unwrap();
            std::fs::write(file.path(), content).unwrap();
        }
        (dir, file)
    }

    /// The names of all files beside the settings file, itself included.
    fn files_beside(file: &SettingsFile) -> Vec<String> {
        let mut names: Vec<_> = std::fs::read_dir(file.path().parent().unwrap())
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        names
    }

    // ---- Path resolution -------------------------------------------------

    #[test]
    fn config_path_xdg_then_home() {
        // XDG_CONFIG_HOME set → <xdg>/luminos/config.toml
        let xdg = Path::new("/tmp/xdg-test");
        let resolved = resolve_config_path(Some(xdg.to_path_buf()), Some(PathBuf::from("/home/u")))
            .expect("xdg present resolves");
        assert_eq!(resolved, xdg.join("luminos").join("config.toml"));
    }

    #[test]
    fn config_path_home_fallback() {
        // No XDG, HOME present → $HOME/.config/luminos/config.toml
        let home = Path::new("/home/u");
        let resolved =
            resolve_config_path(None, Some(home.to_path_buf())).expect("home present resolves");
        assert_eq!(
            resolved,
            home.join(".config").join("luminos").join("config.toml")
        );
    }

    #[test]
    fn config_path_neither_is_no_config_dir() {
        // Neither XDG nor HOME → NoConfigDir.
        let err = resolve_config_path(None, None).expect_err("no dirs → error");
        assert!(matches!(err, ConfigError::NoConfigDir));
    }

    #[test]
    fn config_path_ignores_relative_xdg() {
        // XDG_CONFIG_HOME must be an absolute path per the XDG spec; a relative
        // value is ignored in favour of the HOME fallback.
        let resolved = resolve_config_path(
            Some(PathBuf::from("relative/dir")),
            Some(PathBuf::from("/home/u")),
        )
        .expect("relative xdg falls back to home");
        assert_eq!(
            resolved,
            Path::new("/home/u")
                .join(".config")
                .join("luminos")
                .join("config.toml")
        );
    }

    #[test]
    fn settings_file_default_place_ends_with_our_name() {
        let file = SettingsFile::in_default_place().expect("this machine has a home directory");
        assert!(
            file.path()
                .ends_with(Path::new("luminos").join("config.toml"))
        );
    }

    // ---- Reading ---------------------------------------------------------

    #[test]
    fn settings_file_missing_gives_defaults_without_a_problem() {
        let (_dir, file) = generate_test_file(None);
        assert_eq!(file.load(), LoadedSettings::defaults(None));
        assert!(!file.path().exists(), "reading must not create the file");
    }

    #[test]
    fn settings_file_saved_settings_come_back() {
        let (_dir, file) = generate_test_file(None);
        let settings = generate_test_settings();
        file.save(&settings).unwrap();
        assert_eq!(
            file.load(),
            LoadedSettings {
                settings,
                ..LoadedSettings::defaults(None)
            }
        );
        assert_eq!(files_beside(&file), ["config.toml"]);
    }

    #[test]
    fn settings_file_without_newer_fields_keeps_the_others() {
        let content =
            b"[settings.magnification]\nzoom_level = 8\n[settings]\nminimize_to_tray = true\n";
        let (_dir, file) = generate_test_file(Some(content));
        let loaded = file.load();
        assert_eq!(loaded.problem, None, "a missing field is no damage");
        let mut expected = AppSettings::default();
        expected.magnification.zoom_level = 8.0;
        expected.minimize_to_tray = true;
        assert_eq!(loaded.settings, expected);
    }

    #[test]
    fn settings_file_unknown_fields_are_ignored() {
        let content = b"[settings]\nfrom_the_future = 3\nstart_on_login = true\n[settings.sound]\nloud = true\n";
        let (_dir, file) = generate_test_file(Some(content));
        let loaded = file.load();
        assert_eq!(loaded.problem, None);
        assert!(loaded.settings.start_on_login);
    }

    #[test]
    fn settings_file_unreadable_values_get_defaults_and_the_others_stay() {
        let content = br#"
schema_version = 1
[settings]
start_on_login = true
minimize_to_tray = "perhaps"
cursor = 3
[settings.magnification]
zoom_level = 6.5
mode = "Sideways"
target_fps = -5
[settings.keybindings]
Dance = { key = "F1", modifiers = [] }
ZoomIn = { key = "F2", modifiers = ["Ctrl"] }
"#;
        let (_dir, file) = generate_test_file(Some(content));
        let loaded = file.load();

        let mut expected = AppSettings {
            start_on_login: true,
            keybindings: loaded.settings.keybindings.clone(),
            ..AppSettings::default()
        };
        expected.magnification.zoom_level = 6.5;
        assert_eq!(loaded.settings, expected);
        assert_eq!(
            loaded.settings.keybindings.len(),
            1,
            "one shortcut can be read"
        );

        assert_eq!(loaded.problem, Some(LoadProblem::SomeReplaced));
        assert!(
            loaded.is_outdated,
            "the repaired settings have to be written"
        );
        assert_eq!(std::fs::read(loaded.backup.unwrap()).unwrap(), content);
    }

    #[test]
    fn settings_file_names_what_it_could_not_read() {
        let stored: Table = "minimize_to_tray = 1\n[magnification]\nmode = 2\nzoom_level = 3.0"
            .parse()
            .unwrap();
        let (_, mut unreadable) = readable_settings(stored);
        unreadable.sort();
        assert_eq!(unreadable, ["magnification.mode", "minimize_to_tray"]);
    }

    #[test]
    fn settings_file_damaged_as_a_whole_gives_defaults_and_a_copy() {
        let contents: [&[u8]; 5] = [
            b"this is not valid toml @@@ {{{",
            b"[settings.magnification]\nzoom_level = 5.0\n\xff\xfe",
            b"\0\0\0\0",
            b"",
            b"settings = 4",
        ];
        for content in contents {
            let (_dir, file) = generate_test_file(Some(content));
            let loaded = file.load();
            assert_eq!(loaded.settings, AppSettings::default());
            assert_eq!(
                loaded.problem,
                Some(LoadProblem::AllReplaced),
                "{content:?}"
            );
            assert!(loaded.is_outdated && loaded.may_be_saved());
            assert_eq!(std::fs::read(loaded.backup.unwrap()).unwrap(), content);
            assert_eq!(
                std::fs::read(file.path()).unwrap(),
                content,
                "the file stays until the new one is written"
            );
        }
    }

    #[test]
    fn settings_file_copy_never_replaces_an_earlier_one() {
        let (_dir, file) = generate_test_file(Some(b"new damage"));
        let first = file.path().with_file_name(BACKUP_FILE_NAME);
        std::fs::write(&first, "old damage").unwrap();

        let copy = file.load().backup.unwrap();
        assert_eq!(copy, file.path().with_file_name("config.toml.bak.1"));
        assert_eq!(std::fs::read(&first).unwrap(), b"old damage");
        assert_eq!(std::fs::read(&copy).unwrap(), b"new damage");
    }

    #[test]
    fn settings_file_same_damage_is_copied_once() {
        let (_dir, file) = generate_test_file(Some(b"damage"));
        assert_eq!(file.load().backup, file.load().backup);
        assert_eq!(files_beside(&file), ["config.toml", "config.toml.bak"]);
    }

    #[test]
    fn settings_file_numbers_are_limited_to_their_range() {
        let content = b"[settings.magnification]\nzoom_level = 500.0\ntarget_fps = 1\n[settings.cursor]\ncursor_scale = nan\n";
        let (_dir, file) = generate_test_file(Some(content));
        let loaded = file.load();
        assert!((loaded.settings.magnification.zoom_level - 20.0).abs() < f32::EPSILON);
        assert_eq!(loaded.settings.magnification.target_fps, 15);
        assert!((loaded.settings.cursor.cursor_scale - 1.0).abs() < f32::EPSILON);
        assert_eq!(loaded.problem, None);
        assert!(loaded.is_outdated);
    }

    #[test]
    fn settings_file_that_cannot_be_read_is_left_alone() {
        // A directory cannot be read as a file, whoever runs the test.
        let (_dir, directory) = generate_test_file(None);
        std::fs::create_dir_all(directory.path()).unwrap();
        let too_large = vec![b'#'; usize::try_from(MAX_FILE_SIZE).unwrap() + 1];
        let (_dir, large) = generate_test_file(Some(&too_large));
        for file in [directory, large] {
            let loaded = file.load();
            assert_eq!(
                loaded,
                LoadedSettings::defaults(Some(LoadProblem::NotReadable))
            );
            assert!(!loaded.may_be_saved());
            assert_eq!(files_beside(&file), ["config.toml"], "no copy, no change");
        }
    }

    #[test]
    fn settings_file_damaged_without_a_copy_may_not_be_saved_over() {
        let dir = tempfile::tempdir().unwrap();
        // Every name for a copy is taken.
        let file = SettingsFile::at(dir.path().join("settings"));
        std::fs::write(file.path(), "damage").unwrap();
        let copies = std::iter::once(BACKUP_FILE_NAME.to_string())
            .chain((1..=MAX_NUMBERED_BACKUPS).map(|n| format!("{BACKUP_FILE_NAME}.{n}")));
        for name in copies {
            std::fs::write(dir.path().join(name), "an older one").unwrap();
        }
        let loaded = file.load();
        assert_eq!(loaded.problem, Some(LoadProblem::AllReplaced));
        assert_eq!(loaded.backup, None);
        assert!(!loaded.may_be_saved());
    }

    // ---- Writing ---------------------------------------------------------

    #[test]
    fn settings_file_save_replaces_the_old_one_and_leaves_nothing_else() {
        let (_dir, file) = generate_test_file(None);
        file.save(&AppSettings::default()).unwrap();
        file.save(&generate_test_settings()).unwrap();
        assert_eq!(file.load().settings, generate_test_settings());
        assert_eq!(files_beside(&file), ["config.toml"]);
    }

    #[test]
    fn settings_file_save_states_the_version() {
        let (_dir, file) = generate_test_file(None);
        file.save(&AppSettings::default()).unwrap();
        let content: Table = std::fs::read_to_string(file.path())
            .unwrap()
            .parse()
            .unwrap();
        assert_eq!(content.get("schema_version"), Some(&Value::Integer(1)));
    }

    #[test]
    fn settings_file_save_failure_leaves_no_temporary_file() {
        let dir = tempfile::tempdir().unwrap();
        let blocker = dir.path().join("blocker");
        std::fs::write(&blocker, "a file, not a directory").unwrap();
        let file = SettingsFile::at(blocker.join(CONFIG_FILE_NAME));

        let error = file.save(&AppSettings::default()).unwrap_err();
        assert!(matches!(error, ConfigError::Io { .. }), "{error:?}");
        assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 1);
    }

    #[test]
    #[cfg(unix)]
    fn settings_file_and_copy_are_for_the_user_only() {
        use std::os::unix::fs::PermissionsExt;
        let (_dir, file) = generate_test_file(Some(b"damage"));
        let copy = file.load().backup.unwrap();
        file.save(&AppSettings::default()).unwrap();
        for path in [file.path(), copy.as_path()] {
            let mode = std::fs::metadata(path).unwrap().permissions().mode();
            assert_eq!(mode & 0o777, 0o600, "{}", path.display());
        }
    }

    #[test]
    #[cfg(unix)]
    fn settings_file_that_is_a_link_stays_a_link() {
        let (dir, file) = generate_test_file(None);
        let elsewhere = dir.path().join("dotfiles.toml");
        SettingsFile::at(elsewhere.clone())
            .save(&AppSettings::default())
            .unwrap();
        std::fs::create_dir_all(file.path().parent().unwrap()).unwrap();
        std::os::unix::fs::symlink(&elsewhere, file.path()).unwrap();

        file.save(&generate_test_settings()).unwrap();
        assert!(std::fs::symlink_metadata(file.path()).unwrap().is_symlink());
        assert_eq!(
            SettingsFile::at(elsewhere).load().settings,
            generate_test_settings()
        );
    }

    #[test]
    #[cfg(unix)]
    fn settings_file_that_is_a_link_to_nowhere_is_left_alone() {
        let (dir, file) = generate_test_file(None);
        std::fs::create_dir_all(file.path().parent().unwrap()).unwrap();
        let missing = dir.path().join("not-mounted").join("config.toml");
        std::os::unix::fs::symlink(&missing, file.path()).unwrap();

        assert!(!file.load().may_be_saved());
        assert!(file.save(&generate_test_settings()).is_err());
        assert_eq!(std::fs::read_link(file.path()).unwrap(), missing);
    }
}
