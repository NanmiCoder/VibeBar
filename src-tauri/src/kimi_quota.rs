//! Official Kimi Code CLI (`kimi`) quota fetcher & offline local session token scanner.
//!
//! Zero-OAuth / zero-HTTP design:
//! - Live quota is fetched exclusively by spawning the user's unmodified local `kimi` binary
//!   inside an isolated empty sandbox directory via `portable-pty` + `vt100` and sending `/usage`.
//!   All authentication and networking stay 100% inside the official `kimi` binary.
//! - Token analytics is scanned purely offline from `~/.kimi-code/sessions/*/*/agents/*/wire.jsonl`.

use chrono::{DateTime, Local, NaiveDate, TimeZone, Utc};
use portable_pty::{native_pty_system, CommandBuilder, PtySize};
use regex::Regex;
use serde_json::Value;
use std::collections::HashSet;
use std::env;
use std::fs::{self, File};
use std::io::{BufRead, BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::mpsc::{self, RecvTimeoutError};
use std::sync::OnceLock;
use std::thread;
use std::time::{Duration, Instant, SystemTime};

use crate::pty_quota::{QuotaGroup, QuotaSnapshot, QuotaWindow};

const PTY_ROWS: u16 = 50;
const PTY_COLS: u16 = 160;
const MAX_JSONL_LINE_BYTES: usize = 8 * 1024 * 1024;
const MAX_SANITY_TOKENS: u64 = 1_000_000_000;

#[derive(Debug, Clone)]
pub struct KimiUsageRecord {
    pub local_date: NaiveDate,
    pub model: String,
    pub input_tokens: u64,
    pub cached_input_tokens: u64,
    pub output_tokens: u64,
    pub reasoning_tokens: u64,
    pub total_tokens: u64,
    pub turns: u64,
}

fn expand_tilde(raw: &str) -> PathBuf {
    let trimmed = raw.trim();
    if trimmed == "~" {
        if let Some(home) = dirs::home_dir() {
            return home;
        }
    } else if let Some(rest) = trimmed
        .strip_prefix("~/")
        .or_else(|| trimmed.strip_prefix("~\\"))
    {
        if let Some(home) = dirs::home_dir() {
            return home.join(rest);
        }
    }
    PathBuf::from(trimmed)
}

fn is_executable_file(path: &Path) -> bool {
    if !path.is_file() {
        return false;
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::metadata(path)
            .map(|meta| (meta.permissions().mode() & 0o111) != 0)
            .unwrap_or(false)
    }
    #[cfg(windows)]
    {
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase());
        matches!(ext.as_deref(), Some("exe" | "cmd" | "bat" | "com"))
    }
    #[cfg(not(any(unix, windows)))]
    {
        true
    }
}

fn find_in_path(binary_name: &str) -> Option<PathBuf> {
    let path_var = env::var_os("PATH")?;
    for dir in env::split_paths(&path_var) {
        #[cfg(windows)]
        {
            for ext in ["exe", "cmd", "bat", "com"] {
                let with_ext = dir.join(format!("{binary_name}.{ext}"));
                if is_executable_file(&with_ext) {
                    return Some(with_ext);
                }
            }
        }
        let candidate = dir.join(binary_name);
        if is_executable_file(&candidate) {
            return Some(candidate);
        }
    }
    None
}

/// Locate the user's official `kimi` CLI binary without reading any credentials.
pub fn find_kimi_binary(custom_path: Option<&str>) -> Result<PathBuf, String> {
    if let Some(raw) = custom_path.map(str::trim).filter(|s| !s.is_empty()) {
        let p = expand_tilde(raw);
        if is_executable_file(&p) {
            return Ok(p);
        }
        return Err(format!(
            "Custom kimi path does not exist or is not executable: {}",
            p.display()
        ));
    }

    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Some(home) = dirs::home_dir() {
        #[cfg(windows)]
        {
            candidates.push(home.join(".kimi-code").join("bin").join("kimi.exe"));
            candidates.push(home.join(".kimi").join("bin").join("kimi.exe"));
            candidates.push(home.join(".local").join("bin").join("kimi.exe"));
        }
        #[cfg(not(windows))]
        {
            candidates.push(home.join(".kimi-code").join("bin").join("kimi"));
            candidates.push(home.join(".kimi").join("bin").join("kimi"));
            candidates.push(home.join(".local").join("bin").join("kimi"));
        }
    }

    for cand in candidates {
        if is_executable_file(&cand) {
            return Ok(cand);
        }
    }

    if let Some(found) = find_in_path("kimi") {
        return Ok(found);
    }

    #[cfg(not(windows))]
    for dir in ["/opt/homebrew/bin", "/usr/local/bin"] {
        let p = PathBuf::from(dir).join("kimi");
        if is_executable_file(&p) {
            return Ok(p);
        }
    }

    Err("Official Kimi Code CLI (`kimi`) not found. Install Kimi Code or set its path in Settings.".to_string())
}

fn kimi_sandbox_dir() -> PathBuf {
    let dir = dirs::config_dir()
        .unwrap_or_else(env::temp_dir)
        .join("vibebar")
        .join("kimi-sandbox");
    let _ = fs::create_dir_all(&dir);
    dir
}

struct PtyChildGuard {
    master: Option<Box<dyn portable_pty::MasterPty + Send>>,
    child: Box<dyn portable_pty::Child + Send + Sync>,
    pid: Option<u32>,
}

impl PtyChildGuard {
    fn new(
        master: Box<dyn portable_pty::MasterPty + Send>,
        child: Box<dyn portable_pty::Child + Send + Sync>,
    ) -> Self {
        let pid = child.process_id();
        Self {
            master: Some(master),
            child,
            pid,
        }
    }

    fn force_kill(&mut self) {
        // Close master PTY FD *before* waiting on child so macOS XNU `tty_close()`
        // never blocks waiting for an unread PTY output buffer to drain.
        let _ = self.master.take();

        #[cfg(windows)]
        if let Some(pid) = self.pid {
            if pid > 0 {
                use std::os::windows::process::CommandExt;
                const CREATE_NO_WINDOW: u32 = 0x0800_0000;
                let _ = std::process::Command::new("taskkill")
                    .args(["/PID", &pid.to_string(), "/T", "/F"])
                    .stdin(std::process::Stdio::null())
                    .stdout(std::process::Stdio::null())
                    .stderr(std::process::Stdio::null())
                    .creation_flags(CREATE_NO_WINDOW)
                    .status();
            }
        }
        let _ = self.child.kill();
        #[cfg(unix)]
        if let Some(pid) = self.pid {
            // portable-pty runs child in its own session (`setsid`); SIGKILLing
            // both the process group `-pid` and `pid` guarantees immediate teardown
            // even if the TUI traps SIGHUP/SIGTERM.
            if pid > 1 {
                unsafe {
                    libc::kill(-(pid as i32), libc::SIGKILL);
                    libc::kill(pid as i32, libc::SIGKILL);
                }
            }
        }
        let reap_deadline = Instant::now() + Duration::from_secs(2);
        while Instant::now() < reap_deadline {
            match self.child.try_wait() {
                Ok(Some(_)) | Err(_) => break,
                Ok(None) => thread::sleep(Duration::from_millis(15)),
            }
        }
    }
}

impl Drop for PtyChildGuard {
    fn drop(&mut self) {
        let _ = self.master.take();
        if let Ok(None) = self.child.try_wait() {
            self.force_kill();
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
struct ParsedKimiUsage {
    cli_version: Option<String>,
    model_name: Option<String>,
    plan: Option<String>,
    five_hour: Option<QuotaWindow>,
    weekly: Option<QuotaWindow>,
}

fn clean_reset_duration(raw: &str) -> Option<String> {
    let trimmed = raw
        .trim()
        .trim_end_matches(|c: char| matches!(c, '│' | '╮' | '╯' | '─' | ')' | '.' | ','));
    let trimmed = trimmed.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

fn parse_window_line(line: &str) -> Option<QuotaWindow> {
    static RE_USED: OnceLock<Regex> = OnceLock::new();
    static RE_LEFT: OnceLock<Regex> = OnceLock::new();
    static RE_RESET: OnceLock<Regex> = OnceLock::new();

    let re_used = RE_USED.get_or_init(|| {
        Regex::new(r"(?i)(\d+(?:\.\d+)?)\s*%\s*(?:used|已用)").unwrap()
    });
    let re_left = RE_LEFT.get_or_init(|| {
        Regex::new(r"(?i)(\d+(?:\.\d+)?)\s*%\s*(?:left|remaining|剩余)").unwrap()
    });
    let re_reset = RE_RESET.get_or_init(|| {
        Regex::new(r"(?i)resets?\s+in\s+([0-9a-zA-Z\s]+?)(?:\s{2,}|│|$)").unwrap()
    });

    let (used_pct, rem_pct) = if let Some(cap) = re_used.captures(line) {
        let used = cap.get(1)?.as_str().parse::<f64>().ok()?.clamp(0.0, 100.0);
        (used, (100.0 - used).clamp(0.0, 100.0))
    } else if let Some(cap) = re_left.captures(line) {
        let rem = cap.get(1)?.as_str().parse::<f64>().ok()?.clamp(0.0, 100.0);
        ((100.0 - rem).clamp(0.0, 100.0), rem)
    } else {
        return None;
    };

    let resets_in = re_reset
        .captures(line)
        .and_then(|c| c.get(1))
        .and_then(|m| clean_reset_duration(m.as_str()));

    let status_text = match &resets_in {
        Some(r) => format!("Resets in {r}"),
        None => format!("{used_pct:.0}% used"),
    };

    Some(QuotaWindow {
        remaining_percent: rem_pct,
        used_percent: used_pct,
        status_text,
        resets_in,
    })
}

fn parse_kimi_usage_screen(screen: &str) -> Result<ParsedKimiUsage, String> {
    static RE_VER: OnceLock<Regex> = OnceLock::new();
    static RE_MODEL: OnceLock<Regex> = OnceLock::new();

    let re_ver = RE_VER.get_or_init(|| Regex::new(r"(?i)\bVersion:\s*([0-9][0-9A-Za-z._-]*)").unwrap());
    let re_model = RE_MODEL.get_or_init(|| {
        Regex::new(r"(?i)\bModel:\s*([^\r\n│]+)").unwrap()
    });

    let cli_version = re_ver
        .captures(screen)
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string());

    let model_name = re_model
        .captures(screen)
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string())
        .filter(|s| !s.is_empty());

    let mut five_hour: Option<QuotaWindow> = None;
    let mut weekly: Option<QuotaWindow> = None;

    for raw_line in screen.lines() {
        let line = raw_line.trim();
        if line.is_empty() {
            continue;
        }
        let lower = line.to_ascii_lowercase();
        if five_hour.is_none()
            && (lower.contains("5h limit") || lower.contains("5-hour") || lower.contains("5 hour"))
        {
            five_hour = parse_window_line(line);
        } else if weekly.is_none()
            && (lower.contains("weekly limit") || lower.contains("7d limit") || lower.contains("weekly"))
            && line.contains('%')
        {
            weekly = parse_window_line(line);
        }
    }

    if five_hour.is_none() && weekly.is_none() {
        let lower = screen.to_ascii_lowercase();
        if lower.contains("not logged in")
            || lower.contains("login with kimi")
            || lower.contains("run `kimi login`")
            || lower.contains("please login")
            || lower.contains("authenticate with kimi")
        {
            return Err("Kimi Code CLI is not signed in. Run `kimi login` in your terminal.".to_string());
        }
        return Err("Unable to parse Kimi Code `/usage` panel output.".to_string());
    }

    let plan = model_name.as_deref().and_then(|m| {
        let lower = m.to_ascii_lowercase();
        if lower.contains("highspeed") || lower.contains("allegretto") {
            Some("Kimi Pro".to_string())
        } else {
            Some("Kimi Code".to_string())
        }
    });

    Ok(ParsedKimiUsage {
        cli_version,
        model_name,
        plan,
        five_hour,
        weekly,
    })
}

fn extract_dsr_count(buf: &mut Vec<u8>, chunk: &[u8]) -> usize {
    buf.extend_from_slice(chunk);
    let needle = b"\x1b[6n";
    let mut count = 0;
    let mut start = 0;
    while let Some(pos) = buf[start..].windows(needle.len()).position(|w| w == needle) {
        count += 1;
        start += pos + needle.len();
    }
    if start > 0 {
        buf.drain(..start);
    } else if buf.len() > 64 {
        let keep = buf.len() - 3;
        buf.drain(..keep);
    }
    count
}

/// Fetch live Kimi Code subscription quota via official `kimi` PTY `/usage` (zero OAuth).
pub fn fetch_kimi_quota(custom_path: Option<&str>, timeout: Duration) -> Result<QuotaSnapshot, String> {
    let binary = find_kimi_binary(custom_path)?;
    let sandbox = kimi_sandbox_dir();

    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows: PTY_ROWS,
            cols: PTY_COLS,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| format!("Failed to open PTY for kimi: {e}"))?;

    let mut cmd = CommandBuilder::new(&binary);
    cmd.cwd(&sandbox);
    cmd.env("TERM", "xterm-256color");
    cmd.env("COLORTERM", "truecolor");
    cmd.env("NO_COLOR", "0");
    crate::cli_proxy::resolve_cli_proxy_plan().apply_to_pty_command(&mut cmd);

    let child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("Failed to spawn official kimi CLI: {e}"))?;
    drop(pair.slave);

    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|e| format!("Failed to clone kimi PTY reader: {e}"))?;
    let writer_raw = pair
        .master
        .take_writer()
        .map_err(|e| format!("Failed to open kimi PTY writer: {e}"))?;
    let _child_guard = PtyChildGuard::new(pair.master, child);
    // Rebind after `_child_guard` so `writer` always drops before `_child_guard` on every exit path.
    let mut writer = writer_raw;

    let (tx, rx) = mpsc::channel::<Vec<u8>>();
    thread::spawn(move || {
        let mut buf = [0u8; 4096];
        loop {
            match reader.read(&mut buf) {
                Ok(0) | Err(_) => break,
                Ok(n) => {
                    if tx.send(buf[..n].to_vec()).is_err() {
                        break;
                    }
                }
            }
        }
    });

    let mut parser = vt100::Parser::new(
        std::num::NonZeroU16::new(PTY_ROWS).expect("non-zero rows"),
        std::num::NonZeroU16::new(PTY_COLS).expect("non-zero cols"),
        0,
    );
    let mut dsr_tail: Vec<u8> = Vec::new();
    let deadline = Instant::now() + timeout;
    let mut trust_accepted = false;
    let mut usage_sent = false;
    let mut usage_sent_at: Option<Instant> = None;
    let mut parsed_ready: Option<(ParsedKimiUsage, Instant)> = None;

    while Instant::now() < deadline {
        let wait = deadline
            .saturating_duration_since(Instant::now())
            .min(Duration::from_millis(120));
        match rx.recv_timeout(wait) {
            Ok(chunk) => {
                let dsr_hits = extract_dsr_count(&mut dsr_tail, &chunk);
                for _ in 0..dsr_hits {
                    let _ = writer.write_all(b"\x1b[1;1R");
                    let _ = writer.flush();
                }
                parser.process(&chunk);
            }
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => break,
        }

        let screen = parser.screen().contents();
        let lower = screen.to_ascii_lowercase();

        if !trust_accepted && lower.contains("trust this folder") {
            let _ = writer.write_all(b"\r");
            let _ = writer.flush();
            trust_accepted = true;
            continue;
        }

        if !usage_sent
            && (lower.contains("welcome to kimi code")
                || lower.contains("send /help")
                || lower.contains("no session yet"))
        {
            let _ = writer.write_all(b"/usage");
            let _ = writer.flush();
            thread::sleep(Duration::from_millis(260));
            let _ = writer.write_all(b"\r");
            let _ = writer.flush();
            usage_sent = true;
            usage_sent_at = Some(Instant::now());
            continue;
        }

        if usage_sent {
            if let Ok(parsed) = parse_kimi_usage_screen(&screen) {
                let has_both = parsed.five_hour.is_some() && parsed.weekly.is_some();
                if has_both {
                    parsed_ready = Some((parsed, Instant::now()));
                    break;
                }
                if parsed_ready.is_none() {
                    parsed_ready = Some((parsed, Instant::now()));
                } else if let Some((_, first_seen)) = &parsed_ready {
                    if first_seen.elapsed() >= Duration::from_millis(900) {
                        break;
                    }
                }
            } else if let Some(sent_at) = usage_sent_at {
                // Retry submitting Enter once if autocomplete intercepted the first Enter
                if sent_at.elapsed() >= Duration::from_secs(4)
                    && !lower.contains("plan usage")
                    && lower.contains("/usage")
                {
                    let _ = writer.write_all(b"\r");
                    let _ = writer.flush();
                    usage_sent_at = Some(Instant::now() + Duration::from_secs(30));
                }
            }
        }
    }

    let final_screen = parser.screen().contents();
    let parsed = match parsed_ready {
        Some((p, _)) => p,
        None => parse_kimi_usage_screen(&final_screen)?,
    };

    let models = parsed
        .model_name
        .as_ref()
        .map(|m| vec![m.clone()])
        .unwrap_or_else(|| vec!["Kimi Code".to_string()]);

    let group = QuotaGroup {
        name: "Kimi Code".to_string(),
        models,
        weekly: parsed.weekly,
        five_hour: parsed.five_hour,
    };

    Ok(QuotaSnapshot {
        provider: "kimi".to_string(),
        source: "official-kimi-cli".to_string(),
        agy_binary: binary.to_string_lossy().into_owned(),
        cli_version: parsed.cli_version,
        account: None,
        plan: parsed.plan,
        fetched_at: Utc::now().to_rfc3339(),
        cached: false,
        groups: vec![group],
    })
}

fn file_recently_modified(path: &Path, cutoff: SystemTime) -> bool {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .map(|mtime| mtime >= cutoff)
        .unwrap_or(false)
}

fn parse_epoch_ms_local_date(ms: i64) -> Option<NaiveDate> {
    let secs = ms.div_euclid(1000);
    let nanos = (ms.rem_euclid(1000) as u32) * 1_000_000;
    Utc.timestamp_opt(secs, nanos)
        .single()
        .map(|dt: DateTime<Utc>| dt.with_timezone(&Local).date_naive())
}

fn normalize_kimi_model(raw: &str) -> String {
    let trimmed = raw.trim();
    let stripped = trimmed.strip_prefix("kimi-code/").unwrap_or(trimmed);
    if stripped.is_empty() {
        "kimi".to_string()
    } else {
        stripped.to_string()
    }
}

fn sane_tok(v: Option<u64>) -> u64 {
    v.filter(|&n| n <= MAX_SANITY_TOKENS).unwrap_or(0)
}

fn parse_wire_jsonl_reader<R: BufRead>(
    mut reader: R,
    cutoff_date: NaiveDate,
    out: &mut Vec<KimiUsageRecord>,
) -> bool {
    let mut has_usage = false;
    let mut line = String::new();

    loop {
        line.clear();
        match reader.read_line(&mut line) {
            Ok(0) => break,
            Ok(_) => {}
            Err(_) => break,
        }
        if line.len() > MAX_JSONL_LINE_BYTES || !line.contains("\"usage.record\"") {
            continue;
        }
        let Ok(v) = serde_json::from_str::<Value>(&line) else {
            continue;
        };
        if v.get("type").and_then(Value::as_str) != Some("usage.record") {
            continue;
        }
        let Some(time_ms) = v.get("time").and_then(Value::as_i64) else {
            continue;
        };
        let Some(local_date) = parse_epoch_ms_local_date(time_ms) else {
            continue;
        };
        if local_date < cutoff_date {
            continue;
        }
        let Some(usage) = v.get("usage").and_then(Value::as_object) else {
            continue;
        };

        let input_other = sane_tok(usage.get("inputOther").and_then(Value::as_u64));
        let cache_create = sane_tok(usage.get("inputCacheCreation").and_then(Value::as_u64));
        let cache_read = sane_tok(usage.get("inputCacheRead").and_then(Value::as_u64));
        let output = sane_tok(usage.get("output").and_then(Value::as_u64));
        let reasoning = sane_tok(
            usage
                .get("reasoning")
                .or_else(|| usage.get("thinking"))
                .and_then(Value::as_u64),
        );

        let input_tokens = input_other.saturating_add(cache_create);
        let cached_input_tokens = cache_read;
        let output_tokens = output;
        let reasoning_tokens = reasoning;
        let total_tokens = input_tokens
            .saturating_add(cached_input_tokens)
            .saturating_add(output_tokens)
            .saturating_add(reasoning_tokens);
        if total_tokens == 0 {
            continue;
        }

        let model = v
            .get("model")
            .and_then(Value::as_str)
            .map(normalize_kimi_model)
            .unwrap_or_else(|| "kimi".to_string());

        out.push(KimiUsageRecord {
            local_date,
            model,
            input_tokens,
            cached_input_tokens,
            output_tokens,
            reasoning_tokens,
            total_tokens,
            turns: 1,
        });
        has_usage = true;
    }

    has_usage
}

#[derive(Debug, Clone)]
pub(crate) struct KimiCandidateFile {
    pub session_key: String,
    pub wire_path: PathBuf,
}

pub(crate) fn default_kimi_sessions_dir() -> Option<PathBuf> {
    dirs::home_dir().map(|home| home.join(".kimi-code").join("sessions"))
}

pub(crate) fn collect_kimi_wire_candidates(
    sessions_dir: &Path,
    cutoff_sys: SystemTime,
) -> Vec<KimiCandidateFile> {
    if !sessions_dir.is_dir() {
        return Vec::new();
    }
    let mut out = Vec::new();
    let Ok(workspaces) = fs::read_dir(sessions_dir) else {
        return out;
    };
    for ws_entry in workspaces.flatten() {
        let ws_path = ws_entry.path();
        if !ws_path.is_dir() {
            continue;
        }
        let Ok(sessions) = fs::read_dir(&ws_path) else {
            continue;
        };
        for sess_entry in sessions.flatten() {
            let sess_path = sess_entry.path();
            let agents_dir = sess_path.join("agents");
            if !agents_dir.is_dir() {
                continue;
            }
            let Ok(agents) = fs::read_dir(&agents_dir) else {
                continue;
            };
            let session_key = sess_path.to_string_lossy().into_owned();
            for agent_entry in agents.flatten() {
                let wire_path = agent_entry.path().join("wire.jsonl");
                if wire_path.is_file() && file_recently_modified(&wire_path, cutoff_sys) {
                    out.push(KimiCandidateFile {
                        session_key: session_key.clone(),
                        wire_path,
                    });
                }
            }
        }
    }
    out.sort_by(|a, b| a.wire_path.cmp(&b.wire_path));
    out
}

pub(crate) fn parse_kimi_wire_file(
    wire_path: &Path,
    cutoff_date: NaiveDate,
) -> Vec<KimiUsageRecord> {
    let Ok(file) = File::open(wire_path) else {
        return Vec::new();
    };
    let mut records = Vec::new();
    let _ = parse_wire_jsonl_reader(BufReader::new(file), cutoff_date, &mut records);
    records
}

fn scan_kimi_sessions_root(
    sessions_dir: &Path,
    cutoff_date: NaiveDate,
    cutoff_sys: SystemTime,
) -> (u64, Vec<KimiUsageRecord>) {
    let mut records = Vec::new();
    let mut counted_sessions: HashSet<String> = HashSet::new();

    for cand in collect_kimi_wire_candidates(sessions_dir, cutoff_sys) {
        let file_recs = parse_kimi_wire_file(&cand.wire_path, cutoff_date);
        if !file_recs.is_empty() {
            counted_sessions.insert(cand.session_key);
            records.extend(file_recs);
        }
    }

    (counted_sessions.len() as u64, records)
}

/// Pure offline read-only scan of `~/.kimi-code/sessions/*/*/agents/*/wire.jsonl`.
pub fn scan_local_usage(
    cutoff_date: NaiveDate,
    cutoff_sys: SystemTime,
) -> (u64, Vec<KimiUsageRecord>) {
    let Some(sessions_dir) = default_kimi_sessions_dir() else {
        return (0, Vec::new());
    };
    scan_kimi_sessions_root(&sessions_dir, cutoff_date, cutoff_sys)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn parses_real_kimi_usage_panel_output() {
        let screen = r#"
╭──────────────────────────────────────────────────────────────────╮
│    ▐█▛█▛█▌     Welcome to Kimi Code!                             │
│     Model:       K3.1 Pro Highspeed 2x Usage Cost                │
│     Version:     2.8.1                                           │
╰──────────────────────────────────────────────────────────────────╯
╭   Usage   ─────────────────────────────────────────────────────  ╮
│    Plan usage                                                    │
│     5h limit        ████████░░░░░░░░░░░░    41% used    resets in 39m         │
│     Weekly limit    ███████████████░░░░░    74% used    resets in 2d 5h 39m   │
╰──────────────────────────────────────────────────────────────────╯
"#;
        let parsed = parse_kimi_usage_screen(screen).expect("should parse kimi usage");
        assert_eq!(parsed.cli_version.as_deref(), Some("2.8.1"));
        assert_eq!(
            parsed.model_name.as_deref(),
            Some("K3.1 Pro Highspeed 2x Usage Cost")
        );
        assert_eq!(parsed.plan.as_deref(), Some("Kimi Pro"));

        let w5 = parsed.five_hour.expect("5h window");
        assert!((w5.used_percent - 41.0).abs() < 0.01);
        assert!((w5.remaining_percent - 59.0).abs() < 0.01);
        assert_eq!(w5.resets_in.as_deref(), Some("39m"));

        let w7 = parsed.weekly.expect("weekly window");
        assert!((w7.used_percent - 74.0).abs() < 0.01);
        assert!((w7.remaining_percent - 26.0).abs() < 0.01);
        assert_eq!(w7.resets_in.as_deref(), Some("2d 5h 39m"));
    }

    #[test]
    fn parses_wire_jsonl_usage_records_and_cache_hit_normalization() {
        let ts_ms = Utc::now().timestamp_millis();
        let jsonl = format!(
            concat!(
                "{{\"type\":\"metadata\",\"version\":2}}\n",
                "{{\"type\":\"usage.record\",\"agentId\":\"main\",\"model\":\"kimi-code/k3.1-pro-highspeed\",",
                "\"usage\":{{\"inputOther\":12000,\"output\":600,\"inputCacheRead\":10000,\"inputCacheCreation\":500}},",
                "\"usageScope\":\"turn\",\"time\":{}}}\n",
                "{{\"type\":\"usage.record\",\"agentId\":\"main\",\"model\":\"kimi-code/k3\",",
                "\"usage\":{{\"inputOther\":2000,\"output\":300,\"inputCacheRead\":8000,\"inputCacheCreation\":0}},",
                "\"usageScope\":\"session\",\"time\":{}}}\n"
            ),
            ts_ms, ts_ms
        );
        let cutoff = Local::now().date_naive() - chrono::Duration::days(1);
        let mut records = Vec::new();
        assert!(parse_wire_jsonl_reader(
            Cursor::new(jsonl.as_bytes()),
            cutoff,
            &mut records
        ));
        assert_eq!(records.len(), 2);
        assert_eq!(records[0].model, "k3.1-pro-highspeed");
        assert_eq!(records[0].input_tokens, 12_500);
        assert_eq!(records[0].cached_input_tokens, 10_000);
        assert_eq!(records[0].output_tokens, 600);
        assert_eq!(records[0].total_tokens, 23_100);
        assert_eq!(records[1].model, "k3");
        assert_eq!(records[1].total_tokens, 10_300);
    }

    #[test]
    #[ignore = "runs against real local ~/.kimi-code/bin/kimi and ~/.kimi-code/sessions"]
    fn live_smoke_fetch_and_scan_kimi() {
        let snap = fetch_kimi_quota(None, Duration::from_secs(20)).expect("live kimi quota");
        println!("KIMI LIVE SNAPSHOT: {snap:#?}");
        assert_eq!(snap.provider, "kimi");
        let cutoff = Local::now().date_naive() - chrono::Duration::days(30);
        let cutoff_sys = SystemTime::now()
            .checked_sub(Duration::from_secs(31 * 86_400))
            .unwrap_or(SystemTime::UNIX_EPOCH);
        let (sessions, recs) = scan_local_usage(cutoff, cutoff_sys);
        let total: u64 = recs.iter().map(|r| r.total_tokens).sum();
        println!("KIMI LOCAL SCAN: sessions={sessions}, records={}, total={total}", recs.len());
    }
}
