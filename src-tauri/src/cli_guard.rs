//! Shared safety boundary for vendor CLI discovery and process lifetime.
use std::path::Path;
use std::process::{Child, ChildStdin, Command};
use std::thread;
use std::time::{Duration, Instant};

/// A candidate must be usable from the probe's sandbox, not relative to a
/// potentially different working directory at launch.
pub(crate) fn is_executable_file(path: &Path) -> bool {
    if !path.is_absolute() {
        return false;
    }
    let Ok(metadata) = path.metadata() else {
        return false;
    };
    if !metadata.is_file() || metadata.len() == 0 {
        return false;
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        // Resolve symlinks to the main GUI launcher, but keep bundled CLI
        // tools (e.g. Contents/Resources/codex) eligible.
        let Ok(target) = path.canonicalize() else {
            return false;
        };
        let target = target.to_string_lossy().to_ascii_lowercase();
        metadata.permissions().mode() & 0o111 != 0
            && !target.ends_with(".desktop")
            && !target.contains(".app/contents/macos/")
    }
    #[cfg(windows)]
    {
        let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
            return false;
        };
        match ext.to_ascii_lowercase().as_str() {
            "exe" | "com" => is_console_image(path),
            "cmd" | "bat" => is_cli_shim(path),
            _ => false,
        }
    }
    #[cfg(not(any(unix, windows)))]
    {
        true
    }
}

#[cfg(windows)]
pub(crate) fn system_cmd() -> std::ffi::OsString {
    use std::os::windows::ffi::OsStringExt;
    use windows_sys::Win32::System::SystemInformation::GetSystemDirectoryW;
    // ComSpec can point to a custom interpreter or wrapper. Launch batch
    // shims only through the system interpreter, independent of PATH.
    let mut buf = [0; 1024];
    // SAFETY: the buffer is writable for its stated length in UTF-16 units.
    let len = unsafe { GetSystemDirectoryW(buf.as_mut_ptr(), buf.len() as u32) } as usize;
    if len == 0 || len >= buf.len() {
        return std::ffi::OsString::new(); // fail closed at launch
    }
    Path::new(&std::ffi::OsString::from_wide(&buf[..len]))
        .join("cmd.exe")
        .into_os_string()
}

#[cfg(windows)]
fn is_console_image(path: &Path) -> bool {
    use std::io::{Read, Seek, SeekFrom};
    // Reject opaque aliases, empty stubs and graphical PE images *before*
    // trying --version. Read just the DOS header and PE subsystem.
    let Ok(mut file) = std::fs::File::open(path) else {
        return false;
    };
    let mut dos = [0; 64];
    if file.read_exact(&mut dos).is_err() || &dos[..2] != b"MZ" {
        return false;
    }
    let offset = u32::from_le_bytes(dos[60..64].try_into().unwrap());
    let mut pe = [0; 94];
    offset >= 64
        && file.seek(SeekFrom::Start(offset.into())).is_ok()
        && file.read_exact(&mut pe).is_ok()
        && &pe[..4] == b"PE\0\0"
        && u16::from_le_bytes([pe[20], pe[21]]) >= 70
        && u16::from_le_bytes([pe[22], pe[23]]) & 0x2000 == 0 // not a DLL
        && matches!(u16::from_le_bytes([pe[24], pe[25]]), 0x10b | 0x20b)
        && u16::from_le_bytes([pe[92], pe[93]]) == 3 // IMAGE_SUBSYSTEM_WINDOWS_CUI
}

#[cfg(windows)]
fn is_cli_shim(path: &Path) -> bool {
    use std::io::Read;
    // cmd expands %VAR% even inside quotes. Do not run a different path
    // than the one just inspected.
    if path.to_string_lossy().contains(['%', '\r', '\n', '"']) {
        return false;
    }
    let Ok(file) = std::fs::File::open(path) else {
        return false;
    };
    let mut raw = String::new();
    if file.take(65_537).read_to_string(&mut raw).is_err()
        || raw.len() > 65_536
        || raw.contains('\0')
    {
        return false;
    }
    let normalized = raw.to_ascii_lowercase().replace('/', "\\");
    let mut recognized = false;
    for line in normalized.lines() {
        let line = line.trim_start_matches([' ', '\t', '@']);
        if line.is_empty() || line.starts_with("rem ") || line.starts_with("::") {
            continue;
        }
        for command in line
            .split(['&', '|', '(', ')'])
            .flat_map(str::split_ascii_whitespace)
        {
            if matches!(
                command.trim_matches(['@', '"']),
                "start"
                    | "start.exe"
                    | "explorer"
                    | "explorer.exe"
                    | "powershell"
                    | "powershell.exe"
                    | "pwsh"
                    | "pwsh.exe"
            ) {
                return false;
            }
        }
        let mut words = line.split([' ', '\t', '"', '(', ')', '=', '\\', '&', '|']);
        if words
            .clone()
            .any(|word| word.contains(".exe") && !matches!(word, "node.exe" | "python.exe"))
        {
            // Accept the simple adjacent native CLI wrapper only if we can
            // independently verify its target. Avoid desktop app forwarding.
            let Some(relative) = line.trim_start_matches('"').strip_prefix("%~dp0") else {
                return false;
            };
            let Some((target, args)) = relative.split_once(".exe") else {
                return false;
            };
            let target = target.strip_prefix('\\').unwrap_or(target);
            if args.trim_start_matches('"').trim() != "%*"
                || target.starts_with('\\')
                || target.contains(['%', ':', '&', '|'])
                || !path
                    .parent()
                    .is_some_and(|dir| is_console_image(&dir.join(format!("{target}.exe"))))
            {
                return false;
            }
            recognized = true;
        }
        // npm, pnpm and Yarn generate shims that dispatch to a JS entry
        // point through node or "%_prog%". Accept Python module launchers too.
        let interpreter = words.any(|word| {
            matches!(
                word,
                "node" | "node.exe" | "%_prog%" | "python" | "python.exe" | "py"
            )
        });
        let entry = [".js", ".cjs", ".mjs", ".py", " -m ", "\\node_modules\\"]
            .iter()
            .any(|token| line.contains(token));
        recognized |= interpreter && entry && line.contains("%*");
    }
    recognized
}

fn before_spawn(path: &Path) -> Result<(), String> {
    if !is_executable_file(path) {
        return Err(format!(
            "Unsupported or unavailable CLI executable: {}",
            path.display()
        ));
    }
    crate::check_refresh_allowed()
}

pub(crate) fn needs_confirmation(screen: &str) -> bool {
    let lower = screen.to_ascii_lowercase();
    [
        "trust this",
        "do you trust",
        "trust the",
        "trust folder",
        "permission required",
        "press enter to",
        "are you sure",
        "would you like",
        "confirm ",
        "update available",
        "install update",
        "accept the",
        "[y/n]",
        "(y/n)",
        "是否信任",
        "信任此",
        "是否允许",
    ]
    .iter()
    .any(|s| lower.contains(s))
}

#[cfg(windows)]
mod windows {
    use std::io;
    use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle, RawHandle};
    use std::ptr;
    use windows_sys::Win32::{
        Foundation::INVALID_HANDLE_VALUE,
        System::{
            Diagnostics::ToolHelp::{
                CreateToolhelp32Snapshot, Thread32First, Thread32Next, TH32CS_SNAPTHREAD,
                THREADENTRY32,
            },
            JobObjects::{
                AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
                SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
                JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
            },
            Threading::{
                GetProcessIdOfThread, OpenThread, ResumeThread, THREAD_QUERY_LIMITED_INFORMATION,
                THREAD_SUSPEND_RESUME,
            },
        },
    };

    pub(super) struct Job(OwnedHandle);
    impl Job {
        pub(super) fn new() -> io::Result<Self> {
            // SAFETY: unnamed non-inheritable job, owned by exactly one handle.
            let handle = unsafe { CreateJobObjectW(ptr::null(), ptr::null()) };
            if handle.is_null() {
                return Err(io::Error::last_os_error());
            }
            let owner = unsafe { OwnedHandle::from_raw_handle(handle) };
            let mut info = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
            info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            // SAFETY: the buffer has the requested type and lives through the call.
            if unsafe {
                SetInformationJobObject(
                    handle,
                    JobObjectExtendedLimitInformation,
                    (&info as *const JOBOBJECT_EXTENDED_LIMIT_INFORMATION).cast(),
                    std::mem::size_of_val(&info) as u32,
                )
            } == 0
            {
                return Err(io::Error::last_os_error());
            }
            Ok(Self(owner))
        }

        pub(super) fn attach(&self, child: RawHandle) -> io::Result<()> {
            // SAFETY: the caller keeps the fresh Child alive until assignment finishes.
            if unsafe { AssignProcessToJobObject(self.0.as_raw_handle(), child) } == 0 {
                return Err(io::Error::last_os_error());
            }
            Ok(())
        }
    }

    /// std::process retains only the process handle. The fresh process has
    /// exactly one suspended primary thread. Only resume it *after* joining
    /// the private job, so even fast wrappers cannot leak their descendants.
    pub(super) fn resume_primary(child: &std::process::Child) -> io::Result<()> {
        // SAFETY: the snapshot, child, and thread handles remain live while
        // in use. The owner's PID is checked again on the opened thread handle.
        unsafe {
            let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPTHREAD, 0);
            if snapshot == INVALID_HANDLE_VALUE {
                return Err(io::Error::last_os_error());
            }
            let snapshot = OwnedHandle::from_raw_handle(snapshot);
            let mut entry = THREADENTRY32 {
                dwSize: std::mem::size_of::<THREADENTRY32>() as u32,
                ..Default::default()
            };
            let mut found = Thread32First(snapshot.as_raw_handle(), &mut entry);
            while found != 0 {
                if entry.th32OwnerProcessID == child.id() {
                    let raw = OpenThread(
                        THREAD_QUERY_LIMITED_INFORMATION | THREAD_SUSPEND_RESUME,
                        0,
                        entry.th32ThreadID,
                    );
                    if raw.is_null() {
                        return Err(io::Error::last_os_error());
                    }
                    let thread = OwnedHandle::from_raw_handle(raw);
                    if GetProcessIdOfThread(thread.as_raw_handle()) != child.id() {
                        return Err(io::Error::other("Unexpected CLI thread owner"));
                    }
                    if ResumeThread(thread.as_raw_handle()) == u32::MAX {
                        return Err(io::Error::last_os_error());
                    }
                    return Ok(());
                }
                found = Thread32Next(snapshot.as_raw_handle(), &mut entry);
            }
            Err(io::Error::other("No primary thread for new CLI process"))
        }
    }
}

pub(crate) struct ProbeChild {
    pub(crate) child: Child,
    #[cfg(windows)]
    job: Option<windows::Job>,
}

impl ProbeChild {
    pub(crate) fn spawn(cmd: &mut Command, path: &Path) -> Result<Self, String> {
        #[cfg(windows)]
        let job = {
            use std::os::windows::process::CommandExt;
            use windows_sys::Win32::System::Threading::{CREATE_NO_WINDOW, CREATE_SUSPENDED};
            cmd.creation_flags(CREATE_NO_WINDOW | CREATE_SUSPENDED);
            windows::Job::new().map_err(|e| format!("Cannot isolate CLI: {e}"))?
        };
        before_spawn(path)?;
        let guard = Self {
            child: cmd.spawn().map_err(|e| e.to_string())?,
            #[cfg(windows)]
            job: Some(job),
        };
        #[cfg(windows)]
        {
            use std::os::windows::io::AsRawHandle;
            guard
                .job
                .as_ref()
                .unwrap()
                .attach(guard.child.as_raw_handle())
                .map_err(|e| format!("Cannot isolate CLI: {e}"))?;
            crate::check_refresh_allowed()?;
            windows::resume_primary(&guard.child)
                .map_err(|e| format!("Cannot start isolated CLI: {e}"))?;
        }
        Ok(guard)
    }

    pub(crate) fn shutdown(self, stdin: Option<ChildStdin>) {
        drop(stdin);
        drop(self);
    }

    pub(crate) fn force_kill_process_group(&mut self) {
        #[cfg(windows)]
        drop(self.job.take());
        #[cfg(unix)]
        if self.child.id() > 1 {
            // Every std CLI launcher creates its own process group.
            unsafe {
                libc::kill(-(self.child.id() as i32), libc::SIGKILL);
            }
        }
    }

    pub(crate) fn force_kill(&mut self) {
        self.force_kill_process_group();
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

impl Drop for ProbeChild {
    fn drop(&mut self) {
        // Cancellation and partial setup failures get the same graceful
        // stdin shutdown as the normal RPC path.
        drop(self.child.stdin.take());
        let end = Instant::now() + Duration::from_millis(350);
        while Instant::now() < end {
            match self.child.try_wait() {
                Ok(Some(_)) => return,
                Ok(None) => thread::sleep(Duration::from_millis(20)),
                Err(_) => break,
            }
        }
        self.force_kill();
    }
}

pub(crate) struct PtyProbe {
    master: Option<Box<dyn portable_pty::MasterPty + Send>>,
    child: Box<dyn portable_pty::Child + Send + Sync>,
    #[cfg(windows)]
    job: Option<windows::Job>,
}

impl PtyProbe {
    pub(crate) fn spawn(
        pair: portable_pty::PtyPair,
        cmd: portable_pty::CommandBuilder,
        path: &Path,
    ) -> Result<Self, String> {
        #[cfg(windows)]
        let job = windows::Job::new().map_err(|e| format!("Cannot isolate PTY: {e}"))?;
        before_spawn(path)?;
        let child = pair.slave.spawn_command(cmd).map_err(|e| e.to_string())?;
        let guard = Self {
            child,
            master: Some(pair.master),
            #[cfg(windows)]
            job: Some(job),
        };
        // portable-pty does not support suspended creation. Attach immediately,
        // before any terminal I/O. Never look up or kill a process by name/PID.
        #[cfg(windows)]
        guard
            .job
            .as_ref()
            .unwrap()
            .attach(guard.child.as_raw_handle().ok_or("No PTY child handle")?)
            .map_err(|e| format!("Cannot isolate PTY: {e}"))?;
        Ok(guard)
    }

    pub(crate) fn master(&self) -> &dyn portable_pty::MasterPty {
        self.master.as_deref().unwrap()
    }
}

impl Drop for PtyProbe {
    fn drop(&mut self) {
        // Close terminal before waiting to avoid XNU tty_close stalls. Do
        // not send /exit or Enter into an unrecognized or trust prompt.
        drop(self.master.take());
        let deadline = Instant::now() + Duration::from_millis(450);
        while Instant::now() < deadline {
            if matches!(self.child.try_wait(), Ok(Some(_))) {
                return;
            }
            thread::sleep(Duration::from_millis(20));
        }
        #[cfg(windows)]
        drop(self.job.take());
        #[cfg(unix)]
        if let Some(pid) = self.child.process_id().filter(|pid| *pid > 1) {
            // portable-pty creates a new session for each child.
            unsafe {
                libc::kill(-(pid as i32), libc::SIGKILL);
            }
        }
        let _ = self.child.kill();
        let deadline = Instant::now() + Duration::from_secs(2);
        while Instant::now() < deadline && matches!(self.child.try_wait(), Ok(None)) {
            thread::sleep(Duration::from_millis(15));
        }
    }
}

#[cfg(all(test, windows))]
pub(crate) fn mock_console_exe() -> Vec<u8> {
    let mut data = vec![0u8; 512];
    data[..2].copy_from_slice(b"MZ");
    data[60] = 64;
    data[64..68].copy_from_slice(b"PE\0\0");
    data[84] = 240;
    data[88..90].copy_from_slice(&0x20bu16.to_le_bytes());
    data[156] = 3;
    data
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn no_input_on_consent_prompts() {
        for prompt in [
            "Do you trust the contents?",
            "Trust this folder",
            "Confirm installation",
            "Press ENTER to accept",
            "是否信任",
        ] {
            assert!(needs_confirmation(prompt));
        }
        assert!(!needs_confirmation("Welcome to Kimi Code! Send /help"));
    }

    #[test]
    fn cancelled_refresh_rejects_even_valid_followup_binary() {
        thread::spawn(|| {
            let run = std::sync::Arc::new(());
            crate::REFRESH_RUN
                .with(|slot| *slot.borrow_mut() = Some(std::sync::Arc::downgrade(&run)));
            let path = std::env::current_exe().unwrap();
            assert!(before_spawn(&path).is_ok());
            drop(run);
            assert!(before_spawn(&path).is_err());
        })
        .join()
        .unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn reject_desktop_launchers_even_when_symlinked() {
        use std::os::unix::fs::{symlink, PermissionsExt};
        let tmp = tempfile::tempdir().unwrap();
        for (file, allowed) in [
            ("Codex.app/Contents/MacOS/Codex", false),
            ("Codex.app/Contents/Resources/codex", true),
            ("Codex.desktop", false),
        ] {
            let target = tmp.path().join(file);
            std::fs::create_dir_all(target.parent().unwrap()).unwrap();
            std::fs::write(&target, "#!/bin/sh\nexit 0\n").unwrap();
            std::fs::set_permissions(&target, std::fs::Permissions::from_mode(0o755)).unwrap();
            let alias = tmp.path().join("codex");
            symlink(&target, &alias).unwrap();
            assert_eq!(is_executable_file(&alias), allowed, "{file}");
            std::fs::remove_file(alias).unwrap();
        }
    }

    #[cfg(windows)]
    #[test]
    fn adapter_resolution_rejects_gui_and_empty_aliases_without_starting_them() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let mut gui = mock_console_exe();
        gui[156] = 2;
        type Resolver = fn(Option<&str>) -> Result<std::path::PathBuf, String>;
        let cases: [(&str, Resolver); 10] = [
            ("codex", crate::codex_quota::find_codex_binary),
            ("agy", crate::pty_quota::find_agy_binary),
            ("kimi", crate::kimi_quota::find_kimi_binary),
            ("grok", crate::grok_quota::find_grok_binary),
            ("claude", crate::claude_quota::find_claude_binary),
            ("mmx", crate::minimax_quota::find_mmx_binary),
            ("codebuddy", crate::codebuddy_quota::find_codebuddy_binary),
            ("qodercli", crate::qoder_quota::find_qoder_binary),
            ("traecli", crate::trae_quota::find_trae_binary),
            (
                "commandcode",
                crate::commandcode_quota::find_commandcode_binary,
            ),
        ];
        for (name, resolve) in cases {
            let path = root.join(format!("{name}.exe"));
            std::fs::write(&path, &gui).unwrap();
            assert!(resolve(path.to_str()).is_err(), "{name} accepted GUI");
            std::fs::write(&path, []).unwrap();
            assert!(
                resolve(path.to_str()).is_err(),
                "{name} accepted placeholder"
            );
            std::fs::write(&path, mock_console_exe()).unwrap();
            assert_eq!(resolve(path.to_str()).unwrap(), path);
            std::fs::remove_file(path).unwrap();
        }
        let wrapper = root.join("codex.cmd");
        for line in [
            r#"@start "" "%~dp0Codex.exe" %*"#,
            r#""%~dp0Codex.exe" %*"#,
            r#"@start node "%~dp0cli.js" %*"#,
            r#"@if defined TEST start node "%~dp0cli.js" %*"#,
            r#"@desktop.exe node.exe "%~dp0cli.js" %*"#,
            r#"@desktopNode.exe "%~dp0cli.js" %*"#,
            r#"@desktop "%dp0%\node_modules\cli.js" %*"#,
            r#"@echo hello"#,
        ] {
            std::fs::write(&wrapper, line).unwrap();
            assert!(!is_executable_file(&wrapper));
        }
        std::fs::write(
            &wrapper,
            r#"@echo off
IF EXIST "%dp0%\node.exe" (
    SET "_prog=%dp0%\node.exe"
) ELSE (
    SET "_prog=node"
)
endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%" "%dp0%\node_modules\@openai\codex\bin\codex.js" %*"#,
        )
        .unwrap();
        assert!(is_executable_file(&wrapper));
        let native = root.join("codex.exe");
        std::fs::write(&wrapper, r#""%~dp0\codex.exe" %*"#).unwrap();
        std::fs::write(&native, &gui).unwrap();
        assert!(!is_executable_file(&wrapper));
        std::fs::write(&native, mock_console_exe()).unwrap();
        assert!(is_executable_file(&wrapper));
    }

    #[cfg(windows)]
    #[test]
    fn job_starts_only_the_isolated_test_child() {
        let exe = std::env::current_exe().unwrap();
        let mut cmd = Command::new(&exe);
        cmd.args([
            "--list",
            "--exact",
            "cli_guard::tests::no_input_on_consent_prompts",
        ])
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null());
        let mut guard = ProbeChild::spawn(&mut cmd, &exe).unwrap();
        let deadline = Instant::now() + Duration::from_secs(5);
        loop {
            if let Some(status) = guard.child.try_wait().unwrap() {
                assert!(status.success());
                break;
            }
            assert!(
                Instant::now() < deadline,
                "isolated test CLI did not resume"
            );
            thread::sleep(Duration::from_millis(20));
        }
    }

    #[cfg(windows)]
    #[test]
    fn closing_job_releases_inherited_pipe_after_wrapper_exits() {
        use std::io::Read;
        use std::process::Stdio;
        const STAGE: &str = "VIBEBAR_TEST_PROBE_STAGE";
        let mut cmd = Command::new(std::env::current_exe().unwrap());
        cmd.args([
            "--exact",
            "cli_guard::tests::closing_job_releases_inherited_pipe_after_wrapper_exits",
            "--nocapture",
        ]);
        match std::env::var(STAGE).as_deref() {
            Ok("wrapper") => {
                // Deliberately leave a descendant holding the wrapper's stdout.
                drop(cmd.env(STAGE, "descendant").spawn().unwrap());
                return;
            }
            Ok("descendant") => {
                thread::sleep(Duration::from_secs(12));
                return;
            }
            _ => {}
        }
        cmd.env(STAGE, "wrapper").stdout(Stdio::piped());
        let mut probe = ProbeChild::spawn(&mut cmd, &std::env::current_exe().unwrap()).unwrap();
        let mut stdout = probe.child.stdout.take().unwrap();
        let (tx, rx) = std::sync::mpsc::channel();
        thread::spawn(move || {
            let _ = stdout.read_to_end(&mut Vec::new());
            let _ = tx.send(());
        });
        assert!(probe.child.wait().unwrap().success());
        assert!(rx.recv_timeout(Duration::from_millis(150)).is_err());
        drop(probe);
        rx.recv_timeout(Duration::from_secs(3))
            .expect("an orphan kept the probe pipe open");
    }
}
