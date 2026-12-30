//! Shared harness for the subprocess integration tests of the app.
//!
//! `tauri::App::run` never returns and must own the main thread, so the running
//! app cannot be asserted in-process. Each test spawns the real `luminos-app`
//! binary under a DEDICATED `Xvfb` display + `picom` compositor, drives it
//! externally, and asserts via:
//! - structured stdout log lines (`redraw=N`, `surface_created`, `shutdown=clean`),
//! - the X11 window tree (via `x11rb`, which sees override-redirect/WM-less windows
//!   that `xdotool --name` does not), and
//! - the process exit code.
//!
//! Tests gracefully SKIP (return without asserting) when `Xvfb`/`picom` are not
//! available, like the `luminos-platform` input tests. CI MUST provide them.
//!
//! Only compiled on Linux under the `ci_platform_tests` feature.
#![cfg(all(target_os = "linux", feature = "ci_platform_tests"))]
#![allow(dead_code)]

use std::os::unix::process::CommandExt;
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Arc;
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::{Duration, Instant};

use x11rb::connection::Connection;
use x11rb::protocol::xproto::{
    AtomEnum, ClientMessageEvent, ConnectionExt, EventMask, MapState, PropMode,
};
use x11rb::wrapper::ConnectionExt as _;

/// Picks a per-test X display number to avoid collisions across parallel tests.
fn next_display() -> u32 {
    static COUNTER: AtomicU32 = AtomicU32::new(0);
    // Base well clear of the live :1 and the CI default :99.
    180 + COUNTER.fetch_add(1, Ordering::Relaxed)
}

/// Returns whether a binary is on `PATH`.
fn tool_available(name: &str) -> bool {
    Command::new("sh")
        .arg("-c")
        .arg(format!("command -v {name}"))
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .is_ok_and(|s| s.success())
}

/// A running `Xvfb` + `picom` display that tears itself down on drop.
pub struct TestDisplay {
    pub display: String,
    xvfb: Child,
    picom: Option<Child>,
    window_manager: Option<(Child, tempfile::TempDir)>,
}

impl TestDisplay {
    /// Launches `Xvfb` + `picom` on a fresh display. Returns `None` (skip) if
    /// `Xvfb` is unavailable.
    pub fn launch() -> Option<Self> {
        if !tool_available("Xvfb") {
            eprintln!("SKIP: Xvfb not available");
            return None;
        }
        let n = next_display();
        let display = format!(":{n}");
        let _ = std::fs::remove_file(format!("/tmp/.X{n}-lock"));

        let xvfb = Command::new("Xvfb")
            .args([&display, "-screen", "0", "1920x1080x24"])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .ok()?;

        // Wait for the X server to accept connections.
        let mut this = Self {
            display: display.clone(),
            xvfb,
            picom: None,
            window_manager: None,
        };
        if !this.wait_for_x(Duration::from_secs(10)) {
            eprintln!("SKIP: Xvfb '{display}' did not become ready");
            return None;
        }

        if tool_available("picom") {
            this.picom = Command::new("picom")
                .args(["--backend", "xrender", "--no-vsync"])
                .env("DISPLAY", &display)
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .ok();
            // Give picom a moment to acquire the _NET_WM_CM_S0 selection.
            std::thread::sleep(Duration::from_millis(800));
        } else {
            eprintln!("note: picom not available; transparency path untested");
        }
        Some(this)
    }

    /// Launches `Xvfb` WITHOUT a compositor (no picom), to exercise the
    /// `NoCompositor` path. Returns `None` (skip) if `Xvfb` is missing.
    pub fn launch_without_compositor() -> Option<Self> {
        if !tool_available("Xvfb") {
            eprintln!("SKIP: Xvfb not available");
            return None;
        }
        let n = next_display();
        let display = format!(":{n}");
        let _ = std::fs::remove_file(format!("/tmp/.X{n}-lock"));
        let xvfb = Command::new("Xvfb")
            .args([&display, "-screen", "0", "1920x1080x24"])
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
            .ok()?;
        let this = Self {
            display,
            xvfb,
            picom: None,
            window_manager: None,
        };
        if !this.wait_for_x(Duration::from_secs(10)) {
            eprintln!("SKIP: Xvfb did not become ready");
            return None;
        }
        Some(this)
    }

    /// Starts a window manager, without which nothing is minimized, covered or active.
    /// Returns `false` where none is installed. It gets directories of its own and no
    /// session bus, so that it cannot disturb the desktop of whoever runs the tests.
    pub fn start_window_manager(&mut self) -> bool {
        let Some(name) = ["openbox", "xfwm4", "kwin_x11"]
            .into_iter()
            .find(|name| tool_available(name))
        else {
            eprintln!("SKIP: no window manager available");
            return false;
        };
        let Ok(home) = tempfile::tempdir() else {
            return false;
        };
        let child = Command::new(name)
            .env("DISPLAY", &self.display)
            .env_remove("WAYLAND_DISPLAY")
            .env("DBUS_SESSION_BUS_ADDRESS", "disabled:")
            .env("XDG_RUNTIME_DIR", home.path())
            .env("XDG_CONFIG_HOME", home.path())
            .env("XDG_CACHE_HOME", home.path())
            .env("XDG_DATA_HOME", home.path())
            .env("QT_QPA_PLATFORM", "xcb")
            .env("KWIN_COMPOSE", "N")
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn();
        let Ok(child) = child else {
            return false;
        };
        self.window_manager = Some((child, home));
        let deadline = Instant::now() + Duration::from_secs(10);
        while Instant::now() < deadline {
            if root_window_property(&self.display, b"_NET_SUPPORTING_WM_CHECK").is_some() {
                return true;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        eprintln!("SKIP: '{name}' did not become ready");
        false
    }

    fn wait_for_x(&self, timeout: Duration) -> bool {
        let deadline = Instant::now() + timeout;
        while Instant::now() < deadline {
            if x11rb::connect(Some(&self.display)).is_ok() {
                return true;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        false
    }

    /// Whether picom is running on this display.
    pub fn has_compositor(&self) -> bool {
        self.picom.is_some()
    }
}

impl Drop for TestDisplay {
    fn drop(&mut self) {
        if let Some((mut manager, _home)) = self.window_manager.take() {
            let _ = manager.kill();
            let _ = manager.wait();
        }
        if let Some(mut p) = self.picom.take() {
            let _ = p.kill();
            let _ = p.wait();
        }
        let _ = self.xvfb.kill();
        let _ = self.xvfb.wait();
    }
}

/// Path to the compiled `luminos-app` binary under test.
pub fn app_binary() -> PathBuf {
    PathBuf::from(env!("CARGO_BIN_EXE_luminos-app"))
}

/// The directories of one user: the settings, and the runtime files by which a second
/// start finds the first. Never those of the person who runs the tests.
pub struct AppHome {
    dir: tempfile::TempDir,
}

impl AppHome {
    /// A home with this content in the settings file. Settings that it does not name
    /// have their defaults; an empty text makes no file.
    pub fn new(settings: &str) -> std::io::Result<Self> {
        let home = Self {
            dir: tempfile::tempdir()?,
        };
        std::fs::create_dir_all(home.dir.path().join("run"))?;
        if !settings.is_empty() {
            let file = home.settings_path();
            std::fs::create_dir_all(home.dir.path().join("config/luminos"))?;
            std::fs::write(file, settings)?;
        }
        Ok(home)
    }

    /// Makes the font of the system this one, for an application started afterwards.
    pub fn set_system_font(&self, font: &str) -> std::io::Result<()> {
        let directory = self.dir.path().join("config/gtk-3.0");
        std::fs::create_dir_all(&directory)?;
        let settings = format!("[Settings]\ngtk-font-name={font}\n");
        std::fs::write(directory.join("settings.ini"), settings)
    }

    /// Where the application keeps its settings.
    pub fn settings_path(&self) -> PathBuf {
        self.dir.path().join("config/luminos/config.toml")
    }

    /// The content of the settings file, empty when there is none.
    pub fn read_settings(&self) -> String {
        std::fs::read_to_string(self.settings_path()).unwrap_or_default()
    }

    /// Waits until the settings file contains a text.
    pub fn wait_for_setting(&self, needle: &str, timeout: Duration) -> bool {
        let deadline = Instant::now() + timeout;
        while Instant::now() < deadline {
            if self.read_settings().contains(needle) {
                return true;
            }
            std::thread::sleep(Duration::from_millis(10));
        }
        false
    }
}

impl Drop for AppHome {
    /// Without a session bus, libdbus starts one of its own, and a desktop portal on it
    /// mounts a file system in the runtime directory. Both end with the display, so a
    /// test without a bus makes its home before the display.
    fn drop(&mut self) {
        for _ in 0..30 {
            if std::fs::remove_dir_all(self.dir.path()).is_ok() {
                return;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
    }
}

/// Runs xdotool. Returns `false` where it is missing.
pub fn xdotool(display: &TestDisplay, args: &[&str]) -> bool {
    Command::new("xdotool")
        .env("DISPLAY", &display.display)
        .args(args)
        .status()
        .is_ok_and(|status| status.success())
}

/// Waits until a condition holds, for up to five seconds.
pub fn wait_until(condition: impl Fn() -> bool) -> bool {
    (0..100).any(|_| {
        let holds = condition();
        if !holds {
            std::thread::sleep(Duration::from_millis(50));
        }
        holds
    })
}

/// A spawned `luminos-app` process with captured stdout+stderr.
pub struct RunningApp {
    child: Child,
    log_path: PathBuf,
    home: Arc<AppHome>,
}

impl RunningApp {
    /// Spawns the app on the given display with the headless-webkit env vars
    /// required for GTK window realization + software GL under Xvfb.
    pub fn spawn(display: &str, extra_env: &[(&str, &str)]) -> std::io::Result<Self> {
        Self::spawn_in(&Arc::new(AppHome::new("")?), display, extra_env)
    }

    /// Like [`Self::spawn`], with these settings.
    pub fn spawn_with_settings(
        display: &str,
        settings: &str,
        extra_env: &[(&str, &str)],
    ) -> std::io::Result<Self> {
        Self::spawn_in(&Arc::new(AppHome::new(settings)?), display, extra_env)
    }

    /// Like [`Self::spawn`], for a user who may have run it before.
    pub fn spawn_in(
        home: &Arc<AppHome>,
        display: &str,
        extra_env: &[(&str, &str)],
    ) -> std::io::Result<Self> {
        let log_path = std::env::temp_dir().join(format!(
            "luminos_app_{}_{}.log",
            std::process::id(),
            next_display()
        ));
        let log_file = std::fs::File::create(&log_path)?;
        let err_clone = log_file.try_clone()?;

        let mut cmd = Command::new(app_binary());
        // Put the app (and its webkit subprocesses) in its OWN process group so
        // the SIGTERM we send to it — and any signals it blocks/handles — never
        // propagate to the nextest runner's process group.
        cmd.process_group(0)
            .env("DISPLAY", display)
            .env("XDG_CONFIG_HOME", home.dir.path().join("config"))
            .env("XDG_RUNTIME_DIR", home.dir.path().join("run"))
            // Not the bus of whoever runs the tests: their desktop would show a tray icon
            // for each. And not none, or libdbus starts one (see `AppHome`).
            .env("DBUS_SESSION_BUS_ADDRESS", "disabled:")
            // `luminos_app=debug` so the per-frame heartbeat/magnify markers
            // (`redraw=N`, `magnify_present`, …) — emitted at DEBUG to keep a
            // normal `cargo run` quiet — remain visible as subprocess-test log
            // oracles; dependency crates stay at INFO to limit noise.
            .env("RUST_LOG", "info,luminos_app=debug")
            // Force the GDK X11 backend: under a headless Xvfb, GDK's backend
            // auto-detection can fail to realize windows; pinning x11 fixes it.
            .env("GDK_BACKEND", "x11")
            // Headless webkit: without these the GTK windows never realize under
            // Xvfb (the dmabuf/compositing renderer fails on the broken DRI).
            .env("WEBKIT_DISABLE_COMPOSITING_MODE", "1")
            .env("WEBKIT_DISABLE_DMABUF_RENDERER", "1")
            .env("LIBGL_ALWAYS_SOFTWARE", "1")
            // Disable the GTK AT-SPI accessibility bridge: headless hygiene to
            // avoid the atk-bridge module probing a non-existent a11y D-Bus.
            // NOTE: this does NOT resolve the Ubuntu-24.04 CI-runner boot flake
            // (the spawned app intermittently misses the boot-marker timeout —
            // flaky, not a deterministic hang; the stall point is not
            // confirmed). That flake is unreproduced locally and not yet
            // root-caused; the spawning boot tests are `#[ignore]`-quarantined
            // (see docs/verification/README.md) until it is. Kept because it is
            // harmless and quiets a11y-bus noise for local `--run-ignored all`
            // runs on a working desktop.
            .env("NO_AT_BRIDGE", "1")
            .stdout(Stdio::from(log_file))
            .stderr(Stdio::from(err_clone));
        for (k, v) in extra_env {
            cmd.env(k, v);
        }
        let child = cmd.spawn()?;
        Ok(Self {
            child,
            log_path,
            home: Arc::clone(home),
        })
    }

    /// The directories the application uses.
    pub fn home(&self) -> &Arc<AppHome> {
        &self.home
    }

    /// Kills the process without a chance to clean up, as a crash would.
    pub fn kill(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }

    /// The OS process id.
    pub fn pid(&self) -> u32 {
        self.child.id()
    }

    /// Reads the current captured log contents.
    pub fn read_log(&self) -> String {
        std::fs::read_to_string(&self.log_path).unwrap_or_default()
    }

    /// Blocks until `needle` appears in the log or the timeout elapses.
    pub fn wait_for_log(&self, needle: &str, timeout: Duration) -> bool {
        let deadline = Instant::now() + timeout;
        while Instant::now() < deadline {
            if self.read_log().contains(needle) {
                return true;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        false
    }

    /// Counts occurrences of lines containing `needle` in the log.
    pub fn count_log_lines(&self, needle: &str) -> usize {
        self.read_log()
            .lines()
            .filter(|l| l.contains(needle))
            .count()
    }

    /// Sends SIGTERM and waits up to `timeout` for the process to exit,
    /// returning the exit code (or `None` on timeout/no code).
    pub fn terminate_and_wait(&mut self, timeout: Duration) -> Option<i32> {
        let pid = i32::try_from(self.child.id()).unwrap_or(-1);
        // SAFETY: `kill(2)` with a valid pid and SIGTERM (15).
        unsafe {
            let _ = kill(pid, 15);
        }
        let deadline = Instant::now() + timeout;
        while Instant::now() < deadline {
            match self.child.try_wait() {
                Ok(Some(status)) => return status.code(),
                Ok(None) => std::thread::sleep(Duration::from_millis(50)),
                Err(_) => return None,
            }
        }
        // Hung — force kill and report failure.
        let _ = self.child.kill();
        let _ = self.child.wait();
        None
    }

    /// Waits for the child to exit ON ITS OWN (no signal sent), returning its
    /// exit code, or `None` if it is still running when `timeout` elapses. Used
    /// to assert a self-initiated shutdown (e.g. close-quits-app) rather than a
    /// SIGTERM-driven one.
    pub fn wait_for_exit(&mut self, timeout: Duration) -> Option<i32> {
        let deadline = Instant::now() + timeout;
        while Instant::now() < deadline {
            match self.child.try_wait() {
                Ok(Some(status)) => return status.code(),
                Ok(None) => std::thread::sleep(Duration::from_millis(50)),
                Err(_) => return None,
            }
        }
        None
    }
}

impl Drop for RunningApp {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
        let _ = std::fs::remove_file(&self.log_path);
    }
}

// Minimal `kill(2)` binding for sending SIGTERM to the child under test.
unsafe extern "C" {
    fn kill(pid: i32, sig: i32) -> i32;
}

/// An observed top-level X11 window.
#[derive(Debug, Clone)]
pub struct XWindow {
    pub id: u32,
    pub name: String,
    pub mapped: bool,
    pub override_redirect: bool,
    pub width: u16,
    pub height: u16,
    pub has_motif_undecorated: bool,
}

/// A window manager puts a window into a frame, or into a wrapper in a frame.
const FRAMES: u32 = 2;

/// The windows of the control panel. Its whole name counts, because the name of the
/// overlay, "Luminos Overlay", begins the same.
pub fn find_control_panel(display: &str) -> Vec<XWindow> {
    let mut windows = find_windows(display, "Luminos");
    windows.retain(|window| window.name == "Luminos");
    windows
}

/// Returns the windows of applications whose `WM_NAME` contains `name_substr`: the
/// children of the root window, or what a window manager has put into frames there. Uses `x11rb` so override-redirect and
/// WM-less windows are visible (unlike `xdotool --name`).
pub fn find_windows(display: &str, name_substr: &str) -> Vec<XWindow> {
    let Ok((conn, screen_num)) = x11rb::connect(Some(display)) else {
        return Vec::new();
    };
    let root = conn.setup().roots[screen_num].root;
    let motif_atom = conn
        .intern_atom(true, b"_MOTIF_WM_HINTS")
        .ok()
        .and_then(|c| c.reply().ok())
        .map(|r| r.atom);

    let mut out = Vec::new();
    let mut candidates: Vec<_> = children(&conn, root).into_iter().map(|w| (w, 0)).collect();
    while let Some((w, depth)) = candidates.pop() {
        let name = window_name(&conn, w);
        if !name.contains(name_substr) {
            if depth < FRAMES {
                candidates.extend(children(&conn, w).into_iter().map(|w| (w, depth + 1)));
            }
            continue;
        }
        let Some(attrs) = conn
            .get_window_attributes(w)
            .ok()
            .and_then(|c| c.reply().ok())
        else {
            continue;
        };
        let geo = conn.get_geometry(w).ok().and_then(|c| c.reply().ok());
        let (width, height) = geo.map_or((0, 0), |g| (g.width, g.height));
        let has_motif_undecorated =
            motif_atom.is_some_and(|atom| motif_undecorated(&conn, w, atom));

        out.push(XWindow {
            id: w,
            name,
            mapped: attrs.map_state == MapState::VIEWABLE,
            override_redirect: attrs.override_redirect,
            width,
            height,
            has_motif_undecorated,
        });
    }
    out
}

fn children<C: Connection>(conn: &C, window: u32) -> Vec<u32> {
    let reply = conn.query_tree(window).ok().and_then(|c| c.reply().ok());
    reply.map(|tree| tree.children).unwrap_or_default()
}

fn window_name<C: Connection>(conn: &C, w: u32) -> String {
    conn.get_property(false, w, AtomEnum::WM_NAME, AtomEnum::STRING, 0, 1024)
        .ok()
        .and_then(|c| c.reply().ok())
        .map(|r| String::from_utf8_lossy(&r.value).to_string())
        .unwrap_or_default()
}

/// `_MOTIF_WM_HINTS` decorations bit: set in `flags` when `decorations` is valid.
const MWM_HINTS_DECORATIONS: u32 = 1 << 1;

/// Reads `_MOTIF_WM_HINTS` and returns whether decorations are disabled.
///
/// Motif hints layout: `[flags, functions, decorations, input_mode, status]`.
/// `flags & MWM_HINTS_DECORATIONS` set with `decorations == 0` = undecorated.
fn motif_undecorated<C: Connection>(conn: &C, w: u32, motif_atom: u32) -> bool {
    let Some(reply) = conn
        .get_property(false, w, motif_atom, motif_atom, 0, 5)
        .ok()
        .and_then(|c| c.reply().ok())
    else {
        return false;
    };
    // Property is an array of 32-bit values.
    let vals: Vec<u32> = reply
        .value32()
        .map(std::iter::Iterator::collect)
        .unwrap_or_default();
    if vals.len() < 3 {
        return false;
    }
    (vals[0] & MWM_HINTS_DECORATIONS) != 0 && vals[2] == 0
}

/// Sends a `WM_DELETE_WINDOW` `ClientMessage` to `window` via the `WM_PROTOCOLS`
/// mechanism, the standard way to request a graceful close with no running WM.
/// Returns whether the message was dispatched.
pub fn send_wm_delete(display: &str, window: u32) -> bool {
    let Ok((conn, _)) = x11rb::connect(Some(display)) else {
        return false;
    };
    let Some(wm_protocols) = intern(&conn, b"WM_PROTOCOLS") else {
        return false;
    };
    let Some(wm_delete) = intern(&conn, b"WM_DELETE_WINDOW") else {
        return false;
    };

    // Ensure the window advertises WM_DELETE_WINDOW so GTK honors the protocol.
    let _ = conn.change_property32(
        PropMode::REPLACE,
        window,
        wm_protocols,
        AtomEnum::ATOM,
        &[wm_delete],
    );

    let data = [wm_delete, x11rb::CURRENT_TIME, 0, 0, 0];
    let event = ClientMessageEvent::new(32, window, wm_protocols, data);
    let sent = conn
        .send_event(false, window, EventMask::NO_EVENT, event)
        .is_ok();
    // The server may drop what it has not read yet when the connection closes, so wait
    // until it has read everything.
    sent && conn.sync().is_ok()
}

/// Interns an atom by name, returning its id on success.
fn intern<C: Connection>(conn: &C, name: &[u8]) -> Option<u32> {
    conn.intern_atom(false, name)
        .ok()
        .and_then(|c| c.reply().ok())
        .map(|r| r.atom)
}

/// Reads a property of the root window that names a window.
pub fn root_window_property(display: &str, name: &[u8]) -> Option<u32> {
    let (conn, screen) = x11rb::connect(Some(display)).ok()?;
    let root = conn.setup().roots[screen].root;
    let property = intern(&conn, name)?;
    let reply = conn
        .get_property(false, root, property, AtomEnum::WINDOW, 0, 1)
        .ok()?
        .reply()
        .ok()?;
    reply.value32()?.next().filter(|window| *window != 0)
}

/// `IconicState` of the ICCCM: minimized.
const ICONIC_STATE: u32 = 3;

/// Asks the window manager to minimize a window, as its title bar would.
pub fn minimize(display: &str, window: u32) -> bool {
    let Ok((conn, screen)) = x11rb::connect(Some(display)) else {
        return false;
    };
    let Some(change_state) = intern(&conn, b"WM_CHANGE_STATE") else {
        return false;
    };
    let root = conn.setup().roots[screen].root;
    let event = ClientMessageEvent::new(32, window, change_state, [ICONIC_STATE, 0, 0, 0, 0]);
    let mask = EventMask::SUBSTRUCTURE_REDIRECT | EventMask::SUBSTRUCTURE_NOTIFY;
    conn.send_event(false, root, mask, event).is_ok() && conn.sync().is_ok()
}

/// Whether a window is minimized, as the window manager has recorded it.
pub fn is_minimized(display: &str, window: u32) -> bool {
    let read_state = || {
        let (conn, _) = x11rb::connect(Some(display)).ok()?;
        let state = intern(&conn, b"WM_STATE")?;
        let reply = conn
            .get_property(false, window, state, state, 0, 1)
            .ok()?
            .reply()
            .ok()?;
        reply.value32()?.next()
    };
    read_state() == Some(ICONIC_STATE)
}
