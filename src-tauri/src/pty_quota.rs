use chrono::Utc;
use portable_pty::{native_pty_system, Child, CommandBuilder, PtySize};
use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::env;
use std::ffi::OsStr;
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{mpsc, OnceLock};
use std::thread;
use std::time::{Duration, Instant};

const PTY_ROWS: u16 = 55;
const PTY_COLS: u16 = 180;
const USAGE_AUTOCOMPLETE_RETRY_MS: u64 = 1800;
const STATUSLINE_CAPTURE_FLAG: &str = "--capture-statusline";
static CAPTURE_SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct QuotaWindow {
    pub remaining_percent: f64,
    pub used_percent: f64,
    pub status_text: String,
    pub resets_in: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct QuotaGroup {
    pub name: String,
    pub models: Vec<String>,
    pub weekly: Option<QuotaWindow>,
    pub five_hour: Option<QuotaWindow>,
}

fn default_provider_id() -> String {
    "antigravity".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct QuotaSnapshot {
    #[serde(default = "default_provider_id")]
    pub provider: String,
    pub source: String,
    pub agy_binary: String,
    pub cli_version: Option<String>,
    pub account: Option<String>,
    pub plan: Option<String>,
    pub fetched_at: String,
    pub cached: bool,
    pub groups: Vec<QuotaGroup>,
}

struct ParserRegexes {
    ver: Regex,
    plan: Regex,
    ws: Regex,
    account: Regex,
    header: Regex,
    models: Regex,
    pct_and_status: Regex,
    pct_only: Regex,
    refreshes: Regex,
}

fn parser_regexes() -> &'static ParserRegexes {
    static RE: OnceLock<ParserRegexes> = OnceLock::new();
    RE.get_or_init(|| ParserRegexes {
        ver: Regex::new(r"Antigravity CLI\s+([0-9]+\.[0-9]+\.[0-9A-Za-z.\-]*)").unwrap(),
        // Word-bounded tier names so strings like "(Project)" or "(Profile)" never match.
        plan: Regex::new(
            r"\(\s*((?:Google AI|Gemini Enterprise)[^)\n]*|(?:Free|Plus|Pro|Ultra(?:\s+(?:Light|Lite|5x|20x))?)(?:\s+[^)\n]*)?)\s*\)",
        )
        .unwrap(),
        ws: Regex::new(r"\s+").unwrap(),
        account: Regex::new(r"Account:\s*([^\s\n]+)").unwrap(),
        header: Regex::new(r"(?m)^\s*([A-Z][A-Z0-9 &/\-]{2,}\s+MODELS)\s*$").unwrap(),
        models: Regex::new(r"Models within this group:\s*([^\n]+)").unwrap(),
        pct_and_status: Regex::new(r"(\d+(?:\.\d+)?)%(?:[^\n]*\n\s*([^\n]+))?").unwrap(),
        pct_only: Regex::new(r"\d+(?:\.\d+)?%").unwrap(),
        refreshes: Regex::new(r"(?i)Refreshes in\s+(.+)$").unwrap(),
    })
}

fn new_vt_parser() -> vt100::Parser {
    vt100::Parser::new(
        std::num::NonZeroU16::new(PTY_ROWS).unwrap(),
        std::num::NonZeroU16::new(PTY_COLS).unwrap(),
        0,
    )
}

/// Render raw terminal byte stream through a real VT100 emulator so ConPTY cursor positioning
/// (`\x1b[row;colH`), inline SGR color codes (`\x1b[32m93.82\x1b[0m%`), and TUI redraws
/// resolve into a clean 2D grid of logical lines.
#[cfg(test)]
pub fn render_vt_screen(raw: &[u8]) -> String {
    let mut parser = new_vt_parser();
    parser.process(raw);
    parser.screen().contents()
}

fn is_executable_file(path: &Path) -> bool {
    if !path.is_file() {
        return false;
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        path.metadata()
            .map(|m| (m.permissions().mode() & 0o111) != 0)
            .unwrap_or(false)
    }
    #[cfg(windows)]
    {
        matches!(
            path.extension()
                .and_then(|e| e.to_str())
                .map(|e| e.to_ascii_lowercase())
                .as_deref(),
            Some("exe" | "cmd" | "bat" | "com")
        )
    }
}

fn search_in_path(binary_names: &[&str]) -> Option<PathBuf> {
    let path_var = env::var_os("PATH")?;
    for dir in env::split_paths(&path_var) {
        for name in binary_names {
            let candidate = dir.join(name);
            if is_executable_file(&candidate) {
                return Some(candidate);
            }
        }
    }
    None
}

/// Locate the unmodified official `agy` binary across macOS, Linux, and Windows.
pub fn find_agy_binary(custom_path: Option<&str>) -> Result<PathBuf, String> {
    if let Some(explicit) = custom_path.map(str::trim).filter(|s| !s.is_empty()) {
        let expanded = if let Some(rest) = explicit.strip_prefix("~/") {
            dirs::home_dir()
                .map(|h| h.join(rest))
                .unwrap_or_else(|| PathBuf::from(explicit))
        } else {
            PathBuf::from(explicit)
        };
        if is_executable_file(&expanded) {
            return Ok(expanded);
        }
        return Err(format!(
            "Custom `agy` path is not executable: {}",
            expanded.display()
        ));
    }

    #[cfg(windows)]
    let names = &["agy.exe", "agy.cmd", "agy.bat"];
    #[cfg(not(windows))]
    let names = &["agy"];

    if let Some(found) = search_in_path(names) {
        return Ok(found);
    }

    let mut fallbacks: Vec<PathBuf> = Vec::new();
    if let Some(home) = dirs::home_dir() {
        #[cfg(windows)]
        {
            fallbacks.push(home.join(".local").join("bin").join("agy.exe"));
            fallbacks.push(home.join(".local").join("bin").join("agy.cmd"));
            fallbacks.push(home.join(".antigravity").join("bin").join("agy.exe"));
            if let Ok(local_app_data) = env::var("LOCALAPPDATA") {
                fallbacks.push(
                    PathBuf::from(&local_app_data)
                        .join("Programs")
                        .join("antigravity")
                        .join("agy.exe"),
                );
                fallbacks.push(
                    PathBuf::from(&local_app_data)
                        .join("Antigravity")
                        .join("agy.exe"),
                );
            }
        }
        #[cfg(not(windows))]
        {
            fallbacks.push(home.join(".local").join("bin").join("agy"));
            fallbacks.push(home.join(".antigravity").join("bin").join("agy"));
        }
    }

    #[cfg(not(windows))]
    {
        fallbacks.push(PathBuf::from("/opt/homebrew/bin/agy"));
        fallbacks.push(PathBuf::from("/usr/local/bin/agy"));
    }

    for candidate in fallbacks {
        if is_executable_file(&candidate) {
            return Ok(candidate);
        }
    }

    Err(
        "Official `agy` CLI not found. Install Antigravity CLI or set the binary path in Settings."
            .to_string(),
    )
}

fn augmented_path_env(agy_path: &Path) -> String {
    let mut paths: Vec<PathBuf> = Vec::new();
    if let Some(parent) = agy_path.parent() {
        paths.push(parent.to_path_buf());
    }
    if let Some(existing) = env::var_os("PATH") {
        paths.extend(env::split_paths(&existing));
    }
    #[cfg(not(windows))]
    {
        for extra in ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin"] {
            let p = PathBuf::from(extra);
            if !paths.contains(&p) {
                paths.push(p);
            }
        }
    }
    env::join_paths(paths)
        .map(|os| os.to_string_lossy().into_owned())
        .unwrap_or_default()
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
struct StatuslineMeta {
    plan_tier: Option<String>,
    email: Option<String>,
    version: Option<String>,
}

fn non_empty_trimmed(val: Option<&str>) -> Option<String> {
    val.map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToOwned::to_owned)
}

fn parse_statusline_stream(raw: &str) -> StatuslineMeta {
    let mut merged = StatuslineMeta::default();
    let stream = serde_json::Deserializer::from_str(raw).into_iter::<Value>();
    for item in stream.flatten() {
        if let Some(plan) = non_empty_trimmed(item.get("plan_tier").and_then(Value::as_str)) {
            merged.plan_tier = Some(plan);
        }
        if let Some(email) = non_empty_trimmed(item.get("email").and_then(Value::as_str)) {
            merged.email = Some(email);
        }
        if let Some(ver) = non_empty_trimmed(item.get("version").and_then(Value::as_str)) {
            merged.version = Some(ver);
        }
    }
    merged
}

/// Fast headless helper invoked by official `agy --settings` `statusLine.command`
/// to capture the official JSON `plan_tier` field without mutating user settings.
pub fn run_statusline_capture_if_requested() -> bool {
    let mut args = env::args_os().skip(1);
    if args.next().as_deref() != Some(OsStr::new(STATUSLINE_CAPTURE_FLAG)) {
        return false;
    }
    let Some(out_path) = args.next().map(PathBuf::from) else {
        return true;
    };

    let mut stdin_buf = Vec::new();
    let _ = std::io::stdin()
        .take(256 * 1024)
        .read_to_end(&mut stdin_buf);
    let incoming = parse_statusline_stream(&String::from_utf8_lossy(&stdin_buf));

    // Preserve any previously captured non-empty `plan_tier` if a subsequent state tick omits it.
    let mut merged = fs::read_to_string(&out_path)
        .ok()
        .map(|existing| parse_statusline_stream(&existing))
        .unwrap_or_default();

    if incoming.plan_tier.is_some() {
        merged.plan_tier = incoming.plan_tier;
    }
    if incoming.email.is_some() {
        merged.email = incoming.email;
    }
    if incoming.version.is_some() {
        merged.version = incoming.version;
    }

    if let Ok(json) = serde_json::to_string(&merged) {
        let tmp = out_path.with_extension(format!("tmp.{}", std::process::id()));
        if fs::write(&tmp, &json).is_ok() && fs::rename(&tmp, &out_path).is_err() {
            let _ = fs::write(&out_path, &json);
            let _ = fs::remove_file(&tmp);
        }
    }
    true
}

#[cfg(not(windows))]
fn shell_quote_posix(s: &str) -> String {
    format!("'{}'", s.replace('\'', "'\\''"))
}

fn build_statusline_settings_json(capture_path: &Path) -> Option<String> {
    let capture_str = capture_path.to_str()?;
    let exe_is_app = env::current_exe().ok().and_then(|p| {
        let stem = p.file_stem()?.to_str()?.to_ascii_lowercase();
        if stem == "vibebar" || stem == "agy-usage" {
            p.to_str().map(ToOwned::to_owned)
        } else {
            None
        }
    });

    #[cfg(windows)]
    let command = if let Some(exe) = exe_is_app {
        // Extra outer quotes satisfy `cmd /c` quote-stripping rules when paths contain spaces.
        format!("\"\"{exe}\" {STATUSLINE_CAPTURE_FLAG} \"{capture_str}\"\"")
    } else {
        format!("more >> \"{capture_str}\"")
    };

    #[cfg(not(windows))]
    let command = {
        let _ = exe_is_app;
        // `/bin/cat` is always present on macOS/Linux and avoids spawning the full GUI binary per tick.
        format!("cat >> {}; echo ''", shell_quote_posix(capture_str))
    };

    serde_json::to_string(&serde_json::json!({
        "statusLine": {
            "type": "command",
            "command": command,
            "enabled": true
        }
    }))
    .ok()
}

struct TempFileGuard(PathBuf);

impl Drop for TempFileGuard {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.0);
    }
}

fn build_agy_command(
    agy_path: &Path,
    sandbox_dir: &Path,
    settings_json: Option<&str>,
) -> CommandBuilder {
    #[cfg(windows)]
    let mut cmd = {
        let is_batch = matches!(
            agy_path
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| e.to_ascii_lowercase())
                .as_deref(),
            Some("cmd" | "bat")
        );
        if is_batch {
            let comspec = env::var_os("ComSpec").unwrap_or_else(|| "cmd.exe".into());
            let mut c = CommandBuilder::new(comspec);
            c.arg("/C");
            c.arg(agy_path);
            c
        } else {
            CommandBuilder::new(agy_path)
        }
    };

    #[cfg(not(windows))]
    let mut cmd = CommandBuilder::new(agy_path);

    if let Some(settings) = settings_json {
        cmd.arg("--settings");
        cmd.arg(settings);
    }

    cmd.cwd(sandbox_dir);
    cmd.env("TERM", "xterm-256color");
    cmd.env("COLUMNS", PTY_COLS.to_string());
    cmd.env("LINES", PTY_ROWS.to_string());
    let path_env = augmented_path_env(agy_path);
    if !path_env.is_empty() {
        cmd.env("PATH", path_env);
    }
    crate::cli_proxy::resolve_cli_proxy_plan().apply_to_pty_command(&mut cmd);
    cmd
}

/// Extract a single window block without allowing regexes to bleed across sibling headings.
fn extract_bounded_window(section: &str, heading: &str, stop_heading: &str) -> Option<QuotaWindow> {
    let re = parser_regexes();
    let start = section.find(heading)? + heading.len();
    let after = &section[start..];
    let bounded = match after.find(stop_heading) {
        Some(stop_idx) => &after[..stop_idx],
        None => after,
    };

    let caps = re.pct_and_status.captures(bounded)?;
    let remaining_raw: f64 = caps.get(1)?.as_str().parse().ok()?;
    let remaining_percent = (remaining_raw * 100.0).round() / 100.0;
    let used_percent = (((100.0 - remaining_percent).clamp(0.0, 100.0)) * 100.0).round() / 100.0;

    let raw_status = caps
        .get(2)
        .map(|m| re.ws.replace_all(m.as_str(), " ").trim().to_string())
        .unwrap_or_default();
    // Ignore status text if the next line was actually another section label or box border
    let status_text = if raw_status.is_empty()
        || raw_status.starts_with('│')
        || raw_status.contains("Limit Remaining")
    {
        String::new()
    } else {
        raw_status
    };

    let resets_in = re
        .refreshes
        .captures(&status_text)
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string());

    Some(QuotaWindow {
        remaining_percent,
        used_percent,
        status_text,
        resets_in,
    })
}

pub fn parse_usage_screen(
    screen_text: &str,
    banner_text: Option<&str>,
    agy_binary: &str,
) -> Result<QuotaSnapshot, String> {
    let re = parser_regexes();
    let combined_meta = match banner_text {
        Some(banner) if !banner.is_empty() => format!("{banner}\n{screen_text}"),
        _ => screen_text.to_string(),
    };

    let cli_version = re
        .ver
        .captures(&combined_meta)
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string());

    let plan = re
        .plan
        .captures(&combined_meta)
        .and_then(|c| c.get(1))
        .map(|m| re.ws.replace_all(m.as_str(), " ").trim().to_string());

    // Prefer the last complete "Models & Quota" block if multiple appear
    let mut block: Option<&str> = None;
    for (idx, _) in screen_text.rmatch_indices("Models & Quota") {
        let candidate = &screen_text[idx..];
        let trimmed = match candidate.find("Within each group,") {
            Some(footer_idx) => &candidate[..footer_idx],
            None => candidate,
        };
        if re.header.is_match(trimmed) && re.pct_only.is_match(trimmed) {
            block = Some(trimmed);
            break;
        }
    }

    let block = block.ok_or_else(|| {
        "Could not capture 'Models & Quota' view from `agy` output. Please verify `agy` is signed in."
            .to_string()
    })?;

    let account = re
        .account
        .captures(block)
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string());

    let headers: Vec<_> = re.header.find_iter(block).collect();
    if headers.is_empty() {
        return Err("Opened 'Models & Quota', but no model quota groups were found.".to_string());
    }

    let mut groups = Vec::with_capacity(headers.len());
    for (i, h) in headers.iter().enumerate() {
        let name = re.ws.replace_all(h.as_str(), " ").trim().to_string();
        let start = h.end();
        let end = headers
            .get(i + 1)
            .map(|next| next.start())
            .unwrap_or(block.len());
        let section = &block[start..end];

        let models = re
            .models
            .captures(section)
            .and_then(|c| c.get(1))
            .map(|m| {
                m.as_str()
                    .split(',')
                    .map(|s| re.ws.replace_all(s, " ").trim().to_string())
                    .filter(|s| !s.is_empty())
                    .collect::<Vec<_>>()
            })
            .unwrap_or_default();

        let weekly = extract_bounded_window(
            section,
            "Weekly Limit Remaining",
            "Five Hour Limit Remaining",
        );
        let five_hour = extract_bounded_window(
            section,
            "Five Hour Limit Remaining",
            "Weekly Limit Remaining",
        );

        groups.push(QuotaGroup {
            name,
            models,
            weekly,
            five_hour,
        });
    }

    let has_any_window = groups
        .iter()
        .any(|g| g.weekly.is_some() || g.five_hour.is_some());
    if !has_any_window {
        return Err(
            "Opened 'Models & Quota', but no valid percentage windows could be parsed.".to_string(),
        );
    }

    Ok(QuotaSnapshot {
        provider: "antigravity".to_string(),
        source: "official_agy_cli_usage".to_string(),
        agy_binary: agy_binary.to_string(),
        cli_version,
        account,
        plan,
        fetched_at: Utc::now().to_rfc3339(),
        cached: false,
        groups,
    })
}

fn quota_output_ready(screen_text: &str) -> bool {
    let re = parser_regexes();
    let Some(idx) = screen_text.rfind("Models & Quota") else {
        return false;
    };
    let tail = &screen_text[idx..];
    if !tail.contains("Weekly Limit Remaining")
        || !tail.contains("Five Hour Limit Remaining")
        || !tail.contains("Within each group,")
    {
        return false;
    }
    re.pct_only.find_iter(tail).count() >= 2
}

fn looks_like_usage_autocomplete_open(screen_text: &str) -> bool {
    if screen_text.contains("Models & Quota") {
        return false;
    }
    let lower = screen_text.to_ascii_lowercase();
    if lower.contains("loading quota") {
        return false;
    }
    let has_nav_hint = screen_text.contains("↑/↓ Navigate")
        || (lower.contains("enter select") && lower.contains("tab complete"));
    has_nav_hint && lower.contains("/usage")
}

fn format_usage_timeout_error(screen_text: &str) -> String {
    let lower = screen_text.to_ascii_lowercase();
    if (lower.contains("not signed in") || lower.contains("sign in to"))
        && !lower.contains("signing in")
    {
        return "`agy` is not signed in. Open Terminal and run `agy` to complete official sign-in."
            .to_string();
    }
    if lower.contains("loading quota") {
        return "Sent `/usage` to `agy`, but timed out while `agy` was stuck on 'Loading quota summary...'. Check network or proxy settings."
            .to_string();
    }
    if looks_like_usage_autocomplete_open(screen_text) {
        return "Sent `/usage` to `agy`, but timed out with the `/usage` command menu still open. Try running `agy` and `/usage` in Terminal once."
            .to_string();
    }
    if screen_text.contains("Models & Quota") {
        return "Opened `agy` 'Models & Quota' view, but timed out waiting for complete quota data. Check network or proxy settings."
            .to_string();
    }
    if screen_text.contains("? for shortcuts")
        || (screen_text.contains("Antigravity CLI") && screen_text.contains("────────"))
    {
        return "Sent `/usage` to `agy`, but timed out while `agy` remained at the prompt. Try running `agy` and `/usage` in Terminal once."
            .to_string();
    }
    "Sent `/usage` to `agy`, but timed out waiting for quota data. Check network or proxy settings."
        .to_string()
}

fn check_dsr_and_reply(chunk: &[u8], dsr_tail: &mut Vec<u8>, writer: &mut dyn Write) {
    // Combine up to 3 trailing bytes from the previous chunk so split `\x1b[6n` sequences match.
    let mut scan = Vec::with_capacity(dsr_tail.len() + chunk.len());
    scan.extend_from_slice(dsr_tail);
    scan.extend_from_slice(chunk);

    if scan.windows(4).any(|w| w == b"\x1b[6n") {
        let _ = writer.write_all(b"\x1b[1;1R");
        let _ = writer.flush();
    }

    dsr_tail.clear();
    let keep = scan.len().min(3);
    dsr_tail.extend_from_slice(&scan[scan.len() - keep..]);
}

fn pump_vt_until<F>(
    rx: &mpsc::Receiver<Vec<u8>>,
    writer: &mut dyn Write,
    vt: &mut vt100::Parser,
    dsr_tail: &mut Vec<u8>,
    deadline: Instant,
    predicate: F,
) -> bool
where
    F: Fn(&str) -> bool,
{
    while Instant::now() < deadline {
        let wait = deadline
            .saturating_duration_since(Instant::now())
            .min(Duration::from_millis(60));
        match rx.recv_timeout(wait) {
            Ok(bytes) => {
                check_dsr_and_reply(&bytes, dsr_tail, writer);
                vt.process(&bytes);
            }
            Err(mpsc::RecvTimeoutError::Timeout) => {}
            Err(mpsc::RecvTimeoutError::Disconnected) => break,
        }
        let screen = vt.screen().contents();
        if predicate(&screen) {
            return true;
        }
    }
    predicate(&vt.screen().contents())
}

/// Format a `cmd.exe /D /S /C` raw command line for invoking a `.cmd`/`.bat` wrapper on Windows.
///
/// With `/S`, `cmd.exe` always strips strictly the single outer leading and trailing `"` pair,
/// leaving the quoted batch path and any quoted/empty arguments (such as `--setting-sources ""`)
/// intact even when the path contains spaces or shell metacharacters (`&`, `(`, `)`, `^`, `@`).
#[cfg(any(windows, test))]
pub(crate) fn format_windows_cmd_c_raw_arg(batch_path: &str, args: &[&str]) -> String {
    let mut inner = String::with_capacity(batch_path.len() + 64);
    inner.push('"');
    for ch in batch_path.chars() {
        if ch != '"' && ch != '\r' && ch != '\n' {
            inner.push(ch);
        }
    }
    inner.push('"');

    for arg in args {
        inner.push(' ');
        let needs_quotes = arg.is_empty()
            || arg.chars().any(|c| {
                c.is_whitespace() || matches!(c, '"' | '&' | '<' | '>' | '|' | '^' | '(' | ')' | '%' | '!')
            });
        if !needs_quotes {
            inner.push_str(arg);
        } else {
            inner.push('"');
            let mut backslashes = 0usize;
            for ch in arg.chars() {
                match ch {
                    '\\' => {
                        backslashes += 1;
                        inner.push('\\');
                    }
                    '"' => {
                        for _ in 0..backslashes {
                            inner.push('\\');
                        }
                        backslashes = 0;
                        inner.push_str("\\\"");
                    }
                    '\r' | '\n' => {
                        backslashes = 0;
                    }
                    _ => {
                        backslashes = 0;
                        inner.push(ch);
                    }
                }
            }
            for _ in 0..backslashes {
                inner.push('\\');
            }
            inner.push('"');
        }
    }

    format!("\"{inner}\"")
}

/// RAII child guard guarantees cleanup even on early `?` returns or panics.
struct ChildGuard {
    child: Box<dyn Child + Send + Sync>,
    pid: Option<u32>,
}

impl ChildGuard {
    fn new(child: Box<dyn Child + Send + Sync>) -> Self {
        let pid = child.process_id();
        Self { child, pid }
    }

    fn shutdown(mut self, writer: &mut dyn Write) {
        // Attempt graceful TUI exit first
        let _ = writer.write_all(b"\x1b");
        let _ = writer.flush();
        thread::sleep(Duration::from_millis(50));

        #[cfg(windows)]
        {
            let _ = writer.write_all(b"/exit\r");
            let _ = writer.flush();
            thread::sleep(Duration::from_millis(120));
            let _ = writer.write_all(b"\x03");
            let _ = writer.flush();
        }
        #[cfg(not(windows))]
        {
            let _ = writer.write_all(b"\x04");
            let _ = writer.flush();
            thread::sleep(Duration::from_millis(120));
            let _ = writer.write_all(b"\x04");
            let _ = writer.flush();
        }

        let exit_deadline = Instant::now() + Duration::from_millis(450);
        while Instant::now() < exit_deadline {
            if let Ok(Some(_)) = self.child.try_wait() {
                return;
            }
            thread::sleep(Duration::from_millis(40));
        }

        self.force_kill();
    }

    fn force_kill(&mut self) {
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
            // portable-pty runs child in its own session (`setsid`), so killing `-pid`
            // ensures child subprocesses cannot hold the slave PTY FD open forever.
            if pid > 1 {
                unsafe {
                    libc::kill(-(pid as i32), libc::SIGKILL);
                }
            }
        }
        let _ = self.child.wait();
    }
}

impl Drop for ChildGuard {
    fn drop(&mut self) {
        if let Ok(None) = self.child.try_wait() {
            self.force_kill();
        }
    }
}

/// Launch the unmodified official `agy` binary inside a cross-platform PTY,
/// invoke its interactive `/usage` view, parse the rendered VT100 screen (plus
/// session-only official `statusLine` JSON for `plan_tier`), and exit cleanly.
pub fn fetch_live_quota(
    custom_agy_path: Option<&str>,
    timeout: Duration,
) -> Result<QuotaSnapshot, String> {
    let agy_path = find_agy_binary(custom_agy_path)?;
    let agy_display = agy_path.to_string_lossy().into_owned();
    let sandbox_dir = dirs::config_dir()
        .unwrap_or_else(env::temp_dir)
        .join("vibebar")
        .join("pty-sandbox");
    let _ = fs::create_dir_all(&sandbox_dir);

    match fetch_live_quota_once(&agy_path, &agy_display, &sandbox_dir, timeout, true) {
        Ok(snap) => Ok(snap),
        Err(err) if err.contains("SETTINGS_FLAG_UNSUPPORTED") => {
            fetch_live_quota_once(&agy_path, &agy_display, &sandbox_dir, timeout, false)
        }
        Err(err) => Err(err),
    }
}

fn fetch_live_quota_once(
    agy_path: &Path,
    agy_display: &str,
    sandbox_dir: &Path,
    timeout: Duration,
    with_statusline_capture: bool,
) -> Result<QuotaSnapshot, String> {
    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows: PTY_ROWS,
            cols: PTY_COLS,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| format!("Failed to open PTY: {e}"))?;

    let seq = CAPTURE_SEQ.fetch_add(1, Ordering::Relaxed);
    let capture_path = sandbox_dir.join(format!("sl-{}-{}.json", std::process::id(), seq));
    let _capture_guard = TempFileGuard(capture_path.clone());
    let settings_json = if with_statusline_capture {
        build_statusline_settings_json(&capture_path)
    } else {
        None
    };

    let cmd = build_agy_command(agy_path, sandbox_dir, settings_json.as_deref());
    let child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("Failed to launch official `agy` CLI: {e}"))?;
    let child_guard = ChildGuard::new(child);
    // Close slave side in parent so EOF propagates cleanly on exit
    drop(pair.slave);

    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|e| format!("Failed to clone PTY reader: {e}"))?;
    let mut writer = pair
        .master
        .take_writer()
        .map_err(|e| format!("Failed to open PTY writer: {e}"))?;

    let (tx, rx) = mpsc::channel::<Vec<u8>>();
    thread::spawn(move || {
        let mut chunk = [0u8; 8192];
        loop {
            match reader.read(&mut chunk) {
                Ok(0) => break,
                Ok(n) => {
                    if tx.send(chunk[..n].to_vec()).is_err() {
                        break;
                    }
                }
                Err(_) => break,
            }
        }
    });

    let overall_deadline = Instant::now() + timeout;
    let mut vt = new_vt_parser();
    let mut dsr_tail: Vec<u8> = Vec::with_capacity(4);

    let is_signed_out_screen = |screen: &str| {
        screen.contains("You are currently not signed in") && !screen.contains("Signing in")
    };
    let is_prompt_ready = |screen: &str| {
        screen.contains("? for shortcuts")
            || (screen.contains("Antigravity CLI")
                && screen.contains("────────")
                && !screen.contains("Signing in")
                && !screen.contains("not signed in"))
    };
    let is_settings_flag_error = |screen: &str| {
        screen.contains("flag provided but not defined: -settings")
            || screen.contains("unknown flag: --settings")
    };

    let result = (|| -> Result<QuotaSnapshot, String> {
        let startup_deadline = (Instant::now() + Duration::from_secs(12)).min(overall_deadline);
        let first_screen = pump_vt_until(
            &rx,
            writer.as_mut(),
            &mut vt,
            &mut dsr_tail,
            startup_deadline,
            |screen| {
                is_prompt_ready(screen)
                    || screen.contains("Do you trust the contents")
                    || is_signed_out_screen(screen)
                    || is_settings_flag_error(screen)
            },
        );

        let initial_contents = vt.screen().contents();
        if with_statusline_capture && is_settings_flag_error(&initial_contents) {
            return Err("SETTINGS_FLAG_UNSUPPORTED".to_string());
        }

        if !first_screen {
            return Err(
                "Timed out waiting for official `agy` CLI to start. Try launching `agy` in Terminal once."
                    .to_string(),
            );
        }

        // Auto-confirm first-run trust prompt for our empty pty-sandbox directory
        if initial_contents.contains("Do you trust the contents") {
            thread::sleep(Duration::from_millis(120));
            let _ = writer.write_all(b"\r");
            let _ = writer.flush();

            let trust_deadline = (Instant::now() + Duration::from_secs(10)).min(overall_deadline);
            let ready_after_trust = pump_vt_until(
                &rx,
                writer.as_mut(),
                &mut vt,
                &mut dsr_tail,
                trust_deadline,
                |screen| is_prompt_ready(screen) || is_signed_out_screen(screen),
            );
            if !ready_after_trust {
                return Err(
                    "Timed out waiting for official `agy` CLI after confirming sandbox directory."
                        .to_string(),
                );
            }
        }

        let banner_screen = vt.screen().contents();
        if !is_prompt_ready(&banner_screen)
            && banner_screen.to_lowercase().contains("not signed in")
        {
            return Err(
                "`agy` is not signed in. Open Terminal and run `agy` to complete official sign-in."
                    .to_string(),
            );
        }

        // Wait briefly for startup banner to settle, then invoke `/usage`
        thread::sleep(Duration::from_millis(220));
        writer
            .write_all(b"/usage")
            .map_err(|e| format!("Failed to write `/usage`: {e}"))?;
        let _ = writer.flush();
        thread::sleep(Duration::from_millis(220));
        writer
            .write_all(b"\r")
            .map_err(|e| format!("Failed to submit `/usage`: {e}"))?;
        let _ = writer.flush();

        // Guarantee at least 8s for `/usage` even if first-run trust dialog ate into overall budget.
        let usage_deadline = overall_deadline.max(Instant::now() + Duration::from_secs(8));
        let retry_deadline =
            (Instant::now() + Duration::from_millis(USAGE_AUTOCOMPLETE_RETRY_MS)).min(usage_deadline);
        let mut loaded = pump_vt_until(
            &rx,
            writer.as_mut(),
            &mut vt,
            &mut dsr_tail,
            retry_deadline,
            quota_output_ready,
        );
        if !loaded && Instant::now() < usage_deadline {
            // If the first `\r` was absorbed by `/usage` autocomplete, send one safe retry `\r`.
            let mid_screen = vt.screen().contents();
            if looks_like_usage_autocomplete_open(&mid_screen) {
                let _ = writer.write_all(b"\r");
                let _ = writer.flush();
            }
            loaded = pump_vt_until(
                &rx,
                writer.as_mut(),
                &mut vt,
                &mut dsr_tail,
                usage_deadline,
                quota_output_ready,
            );
        }
        if !loaded {
            let timeout_screen = vt.screen().contents();
            return Err(format_usage_timeout_error(&timeout_screen));
        }

        // Capture a known-good snapshot before the short tail drain so a mid-frame redraw cannot break parsing.
        // Also wait briefly (up to 2200ms, exiting immediately once `plan_tier` lands — typically ~350ms)
        // for official statusLine metadata.
        let ready_screen = vt.screen().contents();
        let meta_deadline = Instant::now()
            + Duration::from_millis(if settings_json.is_some() { 2200 } else { 180 });
        let min_drain_until = Instant::now() + Duration::from_millis(180);
        pump_vt_until(
            &rx,
            writer.as_mut(),
            &mut vt,
            &mut dsr_tail,
            meta_deadline,
            |_| {
                if Instant::now() < min_drain_until {
                    return false;
                }
                if settings_json.is_some() {
                    fs::read_to_string(&capture_path)
                        .ok()
                        .map(|raw| parse_statusline_stream(&raw).plan_tier.is_some())
                        .unwrap_or(false)
                } else {
                    true
                }
            },
        );
        let final_screen = vt.screen().contents();

        let mut snap = parse_usage_screen(&final_screen, Some(&banner_screen), agy_display)
            .or_else(|_| parse_usage_screen(&ready_screen, Some(&banner_screen), agy_display))?;

        if settings_json.is_some() {
            if let Ok(raw) = fs::read_to_string(&capture_path) {
                let meta = parse_statusline_stream(&raw);
                if meta.plan_tier.is_some() {
                    snap.plan = meta.plan_tier;
                }
                if snap.account.is_none() && meta.email.is_some() {
                    snap.account = meta.email;
                }
                if snap.cli_version.is_none() && meta.version.is_some() {
                    snap.cli_version = meta.version;
                }
            }
        }

        Ok(snap)
    })();

    child_guard.shutdown(writer.as_mut());
    drop(writer);
    drop(pair.master);

    result
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE_RAW: &str = "\
\x1b[32mAntigravity CLI 1.5.21\x1b[0m\r\n\
Gemini 4 Neon · medium (Google AI Ultra)\r\n\
Models & Quota\r\n\r\n\
  Account: developer@example.com\r\n\r\n\
 GEMINI MODELS\r\n\
   Models within this group: Gemini 4 Neon, Gemini 4 Carbon, Gemini 4 Hydrogen\r\n\r\n\
   Weekly Limit Remaining\r\n\
 [ ███████████████████████████████████████████████░░░ ] \x1b[32m93.82\x1b[0m%\r\n\
  Refreshes in 6d 20h 9m\r\n\r\n\
   Five Hour Limit Remaining\r\n\
 [ ███████████████████████████████████████░░░░░░░░░░░ ] \x1b[32m78.29\x1b[0m%\r\n\
  Refreshes in 1h 9m\r\n\r\n\
 CLAUDE AND GPT MODELS\r\n\
   Models within this group: Claude Opus 5.5, Claude Sonnet 5.5\r\n\r\n\
   Weekly Limit Remaining\r\n\
 [ ██████████████████████████████████████████████████ ] 100.00%\r\n\
  Quota available\r\n\r\n\
   Five Hour Limit Remaining\r\n\
 [ ██████████████████████████████████████████████████ ] 100.00%\r\n\
  Quota available\r\n\r\n\
   │ Within each group, models share a weekly limit and a 5-hour limit.\r\n\
";

    #[test]
    fn parses_inline_sgr_and_two_groups_via_vt100() {
        let screen = render_vt_screen(SAMPLE_RAW.as_bytes());
        assert!(quota_output_ready(&screen));

        let snap =
            parse_usage_screen(&screen, None, "/usr/local/bin/agy").expect("parse should succeed");
        assert_eq!(snap.provider, "antigravity");
        assert_eq!(snap.cli_version.as_deref(), Some("1.5.21"));
        assert_eq!(snap.account.as_deref(), Some("developer@example.com"));
        assert_eq!(snap.plan.as_deref(), Some("Google AI Ultra"));
        assert_eq!(snap.groups.len(), 2);

        let gemini = &snap.groups[0];
        assert_eq!(gemini.name, "GEMINI MODELS");
        assert_eq!(gemini.models.len(), 3);
        let g_weekly = gemini.weekly.as_ref().unwrap();
        assert_eq!(g_weekly.remaining_percent, 93.82);
        assert_eq!(g_weekly.used_percent, 6.18);
        assert_eq!(g_weekly.resets_in.as_deref(), Some("6d 20h 9m"));

        let g_5h = gemini.five_hour.as_ref().unwrap();
        assert_eq!(g_5h.remaining_percent, 78.29);
        assert_eq!(g_5h.resets_in.as_deref(), Some("1h 9m"));

        let claude = &snap.groups[1];
        assert_eq!(claude.name, "CLAUDE AND GPT MODELS");
        let c_5h = claude.five_hour.as_ref().unwrap();
        assert_eq!(c_5h.remaining_percent, 100.0);
        assert_eq!(c_5h.status_text, "Quota available");
        assert_eq!(c_5h.resets_in, None);
    }

    #[test]
    fn parses_conpty_cursor_positioned_rows() {
        // Simulates Windows ConPTY positioning rows via CSI H without literal \r\n.
        let conpty_stream = concat!(
            "\x1b[1;1HModels & Quota",
            "\x1b[2;1HAccount: winuser@example.com",
            "\x1b[4;1HGEMINI MODELS",
            "\x1b[5;1HModels within this group: Gemini 4 Neon",
            "\x1b[6;1HWeekly Limit Remaining",
            "\x1b[7;1H[██████████] 81.50%",
            "\x1b[8;1HRefreshes in 3d 2h",
            "\x1b[10;1HFive Hour Limit Remaining",
            "\x1b[11;1H[█████░░░░░] 52.00%",
            "\x1b[12;1HRefreshes in 40m",
            "\x1b[14;1HWithin each group, models share limits."
        );
        let screen = render_vt_screen(conpty_stream.as_bytes());
        assert!(quota_output_ready(&screen));
        let snap = parse_usage_screen(&screen, None, "C:\\agy.exe").expect("ConPTY parse failed");
        assert_eq!(snap.groups[0].weekly.as_ref().unwrap().remaining_percent, 81.5);
        assert_eq!(snap.groups[0].five_hour.as_ref().unwrap().remaining_percent, 52.0);
    }

    #[test]
    fn weekly_missing_percent_does_not_bleed_into_five_hour() {
        let text = "\
Models & Quota
Account: dev@example.com
GEMINI MODELS
Weekly Limit Remaining
Unavailable
Five Hour Limit Remaining
[████] 44.00%
Refreshes in 20m
Within each group,
";
        let snap = parse_usage_screen(text, None, "/bin/agy").expect("should parse 5h only");
        assert!(snap.groups[0].weekly.is_none());
        assert_eq!(snap.groups[0].five_hour.as_ref().unwrap().remaining_percent, 44.0);
    }

    #[test]
    fn plan_regex_ignores_project_or_profile_parentheticals() {
        let text = "\
Starting workspace (Project) with (Profile)
Models & Quota
Account: dev@example.com
GEMINI MODELS
Weekly Limit Remaining
[████] 90.00%
Quota available
Within each group,
";
        let snap = parse_usage_screen(text, None, "/bin/agy").unwrap();
        assert_eq!(snap.plan, None);
    }

    #[test]
    fn rejects_empty_window_groups_and_missing_panel() {
        let err = parse_usage_screen("Welcome to Antigravity CLI", None, "/usr/local/bin/agy")
            .expect_err("should fail when panel missing");
        assert!(err.contains("Models & Quota"));

        let empty_windows = "Models & Quota\nGEMINI MODELS\nWeekly Limit Remaining\nWithin each group,\n";
        assert!(parse_usage_screen(empty_windows, None, "/bin/agy").is_err());
    }

    #[test]
    fn split_dsr_reply_triggers_across_chunks() {
        let mut out: Vec<u8> = Vec::new();
        let mut tail: Vec<u8> = Vec::new();
        check_dsr_and_reply(b"hello\x1b[", &mut tail, &mut out);
        assert!(out.is_empty());
        check_dsr_and_reply(b"6nworld", &mut tail, &mut out);
        assert_eq!(out, b"\x1b[1;1R");
    }

    #[test]
    fn parses_statusline_stream_and_preserves_plan_tier() {
        let raw = r#"
{"agent_state":"authenticating","version":"1.5.21","email":"dev@example.com"}
{"agent_state":"idle","plan_tier":"Google AI Ultra 5x","version":"1.5.21"}
{"agent_state":"idle","version":"1.5.21"}
"#;
        let meta = parse_statusline_stream(raw);
        assert_eq!(meta.plan_tier.as_deref(), Some("Google AI Ultra 5x"));
        assert_eq!(meta.email.as_deref(), Some("dev@example.com"));
        assert_eq!(meta.version.as_deref(), Some("1.5.21"));
    }

    #[test]
    fn plan_regex_recognizes_pro_ultra_light_and_ultra() {
        for (banner, expected) in [
            ("auto · (Google AI Pro)", "Google AI Pro"),
            ("auto · (Google AI Ultra Light)", "Google AI Ultra Light"),
            ("auto · (Google AI Ultra 5x)", "Google AI Ultra 5x"),
            ("auto · (Google AI Ultra)", "Google AI Ultra"),
            ("auto · (Ultra Light)", "Ultra Light"),
        ] {
            let screen = format!(
                "{banner}\nModels & Quota\nGEMINI MODELS\nWeekly Limit Remaining\n[████] 90%\nWithin each group,\n"
            );
            let snap = parse_usage_screen(&screen, None, "/bin/agy").unwrap();
            assert_eq!(snap.plan.as_deref(), Some(expected));
        }
    }

    #[test]
    fn deserializes_legacy_snapshot_without_provider_as_antigravity() {
        let raw = r#"{
            "source": "official_agy_cli_usage",
            "agy_binary": "/usr/local/bin/agy",
            "cli_version": "1.5.21",
            "account": "dev@example.com",
            "plan": "Google AI Pro",
            "fetched_at": "2026-12-01T00:00:00Z",
            "cached": false,
            "groups": []
        }"#;
        let snap: QuotaSnapshot =
            serde_json::from_str(raw).expect("legacy snapshot JSON should deserialize");
        assert_eq!(snap.provider, "antigravity");
    }

    #[test]
    fn windows_cmd_c_raw_arg_preserves_spaces_empty_arg_and_metachars() {
        let cmdline = format_windows_cmd_c_raw_arg(
            r"C:\Users\John Doe (R&D)\AppData\Roaming\npm\claude.cmd",
            &[
                "-p",
                "/usage",
                "--output-format",
                "json",
                "--setting-sources",
                "",
            ],
        );
        // Outer quotes for `cmd.exe /D /S /C` wrap `"<path>" ... ""` (so 3 trailing quotes total).
        assert_eq!(
            cmdline,
            r#"""C:\Users\John Doe (R&D)\AppData\Roaming\npm\claude.cmd" -p /usage --output-format json --setting-sources """"#
        );
        let stripped = &cmdline[1..cmdline.len() - 1];
        assert_eq!(
            stripped,
            r#""C:\Users\John Doe (R&D)\AppData\Roaming\npm\claude.cmd" -p /usage --output-format json --setting-sources """#
        );
    }

    #[test]
    fn detects_usage_autocomplete_popup_only_when_models_and_loading_absent() {
        let popup = "\
Antigravity CLI 1.5.21
────────────────────────────────
> /usage
  /usage   View model quota and limits
↑/↓ Navigate · enter Select · tab Complete
";
        assert!(looks_like_usage_autocomplete_open(popup));

        let loading = "\
Antigravity CLI 1.5.21
Loading quota summary...
↑/↓ Navigate · enter Select · tab Complete
/usage
";
        assert!(!looks_like_usage_autocomplete_open(loading));

        let models_open = "\
Models & Quota
/usage
↑/↓ Navigate · enter Select · tab Complete
";
        assert!(!looks_like_usage_autocomplete_open(models_open));

        let idle_prompt = "\
Antigravity CLI 1.5.21
────────────────────────────────
? for shortcuts
";
        assert!(!looks_like_usage_autocomplete_open(idle_prompt));
    }

    #[test]
    fn timeout_diagnostics_distinguish_loading_network_vs_autocomplete_vs_prompt() {
        let loading_err = format_usage_timeout_error(
            "Antigravity CLI 1.5.21\nModels & Quota\nLoading quota summary...\n",
        );
        assert!(loading_err.contains("Loading quota summary..."));
        assert!(loading_err.contains("network or proxy"));

        let autocomplete_err = format_usage_timeout_error(
            "> /usage\n↑/↓ Navigate · enter Select · tab Complete\n",
        );
        assert!(autocomplete_err.contains("command menu still open"));
        assert!(!autocomplete_err.contains("Loading quota summary"));

        let prompt_err = format_usage_timeout_error(
            "Antigravity CLI 1.5.21\n────────────────\n? for shortcuts\n",
        );
        assert!(prompt_err.contains("remained at the prompt"));

        let signed_out_err = format_usage_timeout_error("You are currently not signed in.");
        assert!(signed_out_err.contains("not signed in"));

        let generic_err = format_usage_timeout_error("");
        assert!(generic_err.contains("Check network or proxy settings"));
    }

    #[test]
    #[ignore = "invokes local official agy CLI"]
    fn live_pty_usage_smoke() {
        let snap = fetch_live_quota(None, Duration::from_secs(22)).expect("live agy /usage failed");
        println!("{}", serde_json::to_string_pretty(&snap).unwrap());
        assert!(!snap.groups.is_empty());
    }
}
