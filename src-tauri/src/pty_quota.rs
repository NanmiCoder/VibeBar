use chrono::Utc;
use portable_pty::{native_pty_system, CommandBuilder, PtySize};
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::env;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{mpsc, OnceLock};
use std::thread;
use std::time::{Duration, Instant};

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

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct QuotaSnapshot {
    pub source: String,
    pub agy_binary: String,
    pub cli_version: Option<String>,
    pub account: Option<String>,
    pub plan: Option<String>,
    pub fetched_at: String,
    pub cached: bool,
    pub groups: Vec<QuotaGroup>,
}

struct StripRegexes {
    osc: Regex,
    csi: Regex,
    esc: Regex,
}

fn strip_regexes() -> &'static StripRegexes {
    static RE: OnceLock<StripRegexes> = OnceLock::new();
    RE.get_or_init(|| StripRegexes {
        osc: Regex::new(r"\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)").unwrap(),
        csi: Regex::new(r"\x1b\[[0-9;?]*[ -/]*[@-~]").unwrap(),
        esc: Regex::new(r"\x1b[@-Z\\-_]").unwrap(),
    })
}

pub fn strip_ansi(raw: &[u8]) -> String {
    let text = String::from_utf8_lossy(raw);
    let re = strip_regexes();
    let step1 = re.osc.replace_all(&text, "");
    let step2 = re.csi.replace_all(&step1, " ");
    let step3 = re.esc.replace_all(&step2, "");
    step3.replace("\r\n", "\n").replace('\r', "\n")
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
        true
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
    let names = &["agy.exe", "agy.cmd", "agy"];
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

pub fn parse_usage_screen(clean_text: &str, agy_binary: &str) -> Result<QuotaSnapshot, String> {
    let ver_re = Regex::new(r"Antigravity CLI\s+([0-9]+\.[0-9]+\.[0-9A-Za-z.\-]*)").unwrap();
    let cli_version = ver_re
        .captures(clean_text)
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string());

    let plan_re = Regex::new(r"\(\s*(Google AI [^)\n]+|Free[^)\n]*|Pro[^)\n]*|Ultra[^)\n]*)\s*\)")
        .unwrap();
    let ws_re = Regex::new(r"\s+").unwrap();
    let plan = plan_re
        .captures(clean_text)
        .and_then(|c| c.get(1))
        .map(|m| ws_re.replace_all(m.as_str(), " ").trim().to_string());

    let idx = clean_text.rfind("Models & Quota").ok_or_else(|| {
        "Could not capture 'Models & Quota' view from `agy` output. Please verify `agy` is signed in."
            .to_string()
    })?;
    let mut block = &clean_text[idx..];
    if let Some(footer_idx) = block.find("Within each group,") {
        block = &block[..footer_idx];
    }

    let account_re = Regex::new(r"Account:\s*([^\s\n]+)").unwrap();
    let account = account_re
        .captures(block)
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().trim().to_string());

    let header_re = Regex::new(r"(?m)^\s*([A-Z][A-Z0-9 &/\-]{2,}\s+MODELS)\s*$").unwrap();
    let headers: Vec<_> = header_re.find_iter(block).collect();
    if headers.is_empty() {
        return Err("Opened 'Models & Quota', but no model quota groups were found.".to_string());
    }

    let models_re = Regex::new(r"Models within this group:\s*([^\n]+)").unwrap();
    let weekly_re =
        Regex::new(r"(?s)Weekly Limit Remaining.*?(\d+(?:\.\d+)?)%\s*\n\s*([^\n]+)").unwrap();
    let five_hour_re =
        Regex::new(r"(?s)Five Hour Limit Remaining.*?(\d+(?:\.\d+)?)%\s*\n\s*([^\n]+)").unwrap();
    let refreshes_re = Regex::new(r"(?i)Refreshes in\s+(.+)$").unwrap();

    let extract_window = |re: &Regex, section: &str| -> Option<QuotaWindow> {
        let caps = re.captures(section)?;
        let remaining_raw: f64 = caps.get(1)?.as_str().parse().ok()?;
        let remaining_percent = (remaining_raw * 100.0).round() / 100.0;
        let used_percent = (((100.0 - remaining_percent).clamp(0.0, 100.0)) * 100.0).round() / 100.0;
        let status_text = ws_re
            .replace_all(caps.get(2)?.as_str(), " ")
            .trim()
            .to_string();
        let resets_in = refreshes_re
            .captures(&status_text)
            .and_then(|c| c.get(1))
            .map(|m| m.as_str().trim().to_string());
        Some(QuotaWindow {
            remaining_percent,
            used_percent,
            status_text,
            resets_in,
        })
    };

    let mut groups = Vec::with_capacity(headers.len());
    for (i, h) in headers.iter().enumerate() {
        let name = ws_re.replace_all(h.as_str(), " ").trim().to_string();
        let start = h.end();
        let end = headers
            .get(i + 1)
            .map(|next| next.start())
            .unwrap_or(block.len());
        let section = &block[start..end];

        let models = models_re
            .captures(section)
            .and_then(|c| c.get(1))
            .map(|m| {
                m.as_str()
                    .split(',')
                    .map(|s| ws_re.replace_all(s, " ").trim().to_string())
                    .filter(|s| !s.is_empty())
                    .collect::<Vec<_>>()
            })
            .unwrap_or_default();

        groups.push(QuotaGroup {
            name,
            models,
            weekly: extract_window(&weekly_re, section),
            five_hour: extract_window(&five_hour_re, section),
        });
    }

    Ok(QuotaSnapshot {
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

fn quota_output_ready(clean_text: &str) -> bool {
    let Some(idx) = clean_text.rfind("Models & Quota") else {
        return false;
    };
    let tail = &clean_text[idx..];
    if !tail.contains("Weekly Limit Remaining")
        || !tail.contains("Five Hour Limit Remaining")
        || !tail.contains("Within each group,")
    {
        return false;
    }
    let pct_re = Regex::new(r"\d+(?:\.\d+)?%").unwrap();
    pct_re.find_iter(tail).count() >= 2
}

fn pump_until<F>(
    rx: &mpsc::Receiver<Vec<u8>>,
    writer: &mut dyn Write,
    buf: &mut Vec<u8>,
    overall_deadline: Instant,
    step_limit: Duration,
    predicate: F,
) -> bool
where
    F: Fn(&str) -> bool,
{
    let step_deadline = (Instant::now() + step_limit).min(overall_deadline);
    while Instant::now() < step_deadline {
        let wait = step_deadline
            .saturating_duration_since(Instant::now())
            .min(Duration::from_millis(60));
        match rx.recv_timeout(wait) {
            Ok(bytes) => {
                // Reply to ANSI Device Status Report (\x1b[6n) so TUI frameworks never stall
                if bytes.windows(4).any(|w| w == b"\x1b[6n") {
                    let _ = writer.write_all(b"\x1b[1;1R");
                    let _ = writer.flush();
                }
                buf.extend_from_slice(&bytes);
            }
            Err(mpsc::RecvTimeoutError::Timeout) => {}
            Err(mpsc::RecvTimeoutError::Disconnected) => break,
        }
        let clean = strip_ansi(buf);
        if predicate(&clean) {
            return true;
        }
    }
    predicate(&strip_ansi(buf))
}

/// Launch the unmodified official `agy` binary inside a cross-platform PTY,
/// invoke its interactive `/usage` view, parse the rendered screen, and exit cleanly.
pub fn fetch_live_quota(
    custom_agy_path: Option<&str>,
    timeout: Duration,
) -> Result<QuotaSnapshot, String> {
    let agy_path = find_agy_binary(custom_agy_path)?;
    let agy_display = agy_path.to_string_lossy().into_owned();

    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows: 55,
            cols: 180,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| format!("Failed to open PTY: {e}"))?;

    let sandbox_dir = dirs::config_dir()
        .unwrap_or_else(env::temp_dir)
        .join("agy-quota")
        .join("pty-sandbox");
    let _ = std::fs::create_dir_all(&sandbox_dir);

    let mut cmd = CommandBuilder::new(&agy_path);
    cmd.cwd(&sandbox_dir);
    cmd.env("TERM", "xterm-256color");
    cmd.env("COLUMNS", "180");
    cmd.env("LINES", "55");
    let path_env = augmented_path_env(&agy_path);
    if !path_env.is_empty() {
        cmd.env("PATH", path_env);
    }

    let mut child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("Failed to launch official `agy` CLI: {e}"))?;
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
    let mut buf: Vec<u8> = Vec::with_capacity(16 * 1024);

    let result = (|| -> Result<QuotaSnapshot, String> {
        // Wait for either the interactive prompt, an auth error, or the first-run folder trust dialog
        let first_screen = pump_until(
            &rx,
            writer.as_mut(),
            &mut buf,
            overall_deadline,
            Duration::from_secs(12),
            |txt| {
                txt.contains("? for shortcuts")
                    || txt.contains("Do you trust the contents")
                    || (txt.contains("You are currently not signed in")
                        && !txt.contains("Signing in"))
            },
        );

        if !first_screen {
            return Err(
                "Timed out waiting for official `agy` CLI to start. Try launching `agy` in Terminal once."
                    .to_string(),
            );
        }

        // Auto-confirm first-run trust prompt for our empty pty-sandbox directory
        if strip_ansi(&buf).contains("Do you trust the contents") {
            thread::sleep(Duration::from_millis(120));
            let _ = writer.write_all(b"\r");
            let _ = writer.flush();

            let ready_after_trust = pump_until(
                &rx,
                writer.as_mut(),
                &mut buf,
                overall_deadline,
                Duration::from_secs(10),
                |txt| {
                    txt.contains("? for shortcuts")
                        || (txt.contains("You are currently not signed in")
                            && !txt.contains("Signing in"))
                },
            );
            if !ready_after_trust {
                return Err(
                    "Timed out waiting for official `agy` CLI after confirming sandbox directory."
                        .to_string(),
                );
            }
        }

        let pre = strip_ansi(&buf);
        if !pre.contains("? for shortcuts") && pre.to_lowercase().contains("not signed in") {
            return Err(
                "`agy` is not signed in. Open Terminal and run `agy` to complete official sign-in."
                    .to_string(),
            );
        }

        // Wait briefly for startup banner to settle, then invoke `/usage`
        thread::sleep(Duration::from_millis(250));
        writer
            .write_all(b"/usage")
            .map_err(|e| format!("Failed to write `/usage`: {e}"))?;
        let _ = writer.flush();
        thread::sleep(Duration::from_millis(250));
        writer
            .write_all(b"\r")
            .map_err(|e| format!("Failed to submit `/usage`: {e}"))?;
        let _ = writer.flush();

        let remaining = overall_deadline.saturating_duration_since(Instant::now());
        let loaded = pump_until(
            &rx,
            writer.as_mut(),
            &mut buf,
            overall_deadline,
            remaining.max(Duration::from_secs(3)),
            quota_output_ready,
        );
        if !loaded {
            return Err(
                "Sent `/usage` to `agy`, but timed out waiting for quota data. Check network or proxy settings."
                    .to_string(),
            );
        }

        // Drain a short tail so plan label / footer finish flushing
        pump_until(
            &rx,
            writer.as_mut(),
            &mut buf,
            overall_deadline,
            Duration::from_millis(180),
            |_| false,
        );
        let final_clean = strip_ansi(&buf);
        parse_usage_screen(&final_clean, &agy_display)
    })();

    // Cleanly close `agy` and ensure no orphan process remains
    let _ = writer.write_all(b"\x1b");
    let _ = writer.flush();
    thread::sleep(Duration::from_millis(50));
    let _ = writer.write_all(b"\x04");
    let _ = writer.flush();
    thread::sleep(Duration::from_millis(120));
    let _ = writer.write_all(b"\x04");
    let _ = writer.flush();

    let exit_deadline = Instant::now() + Duration::from_millis(500);
    let mut exited = false;
    while Instant::now() < exit_deadline {
        if let Ok(Some(_)) = child.try_wait() {
            exited = true;
            break;
        }
        thread::sleep(Duration::from_millis(40));
    }
    if !exited {
        let _ = child.kill();
        let _ = child.wait();
    }
    drop(writer);
    drop(pair.master);

    result
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE_RAW: &str = "\
\x1b[32mAntigravity CLI 1.5.21\x1b[0m
Gemini 4 Neon · medium (Google AI Ultra)
Models & Quota

  Account: developer@example.com

 GEMINI MODELS
   Models within this group: Gemini 4 Neon, Gemini 4 Carbon, Gemini 4 Hydrogen

   Weekly Limit Remaining
 [ ███████████████████████████████████████████████░░░ ] 93.82%
  Refreshes in 6d 20h 9m

   Five Hour Limit Remaining
 [ ███████████████████████████████████████░░░░░░░░░░░ ] 78.29%
  Refreshes in 1h 9m

 CLAUDE AND GPT MODELS
   Models within this group: Claude Opus 5.5, Claude Sonnet 5.5

   Weekly Limit Remaining
 [ ██████████████████████████████████████████████████ ] 100.00%
  Quota available

   Five Hour Limit Remaining
 [ ██████████████████████████████████████████████████ ] 100.00%
  Quota available

   │ Within each group, models share a weekly limit and a 5-hour limit.
";

    #[test]
    fn parses_two_groups_cleanly() {
        let clean = strip_ansi(SAMPLE_RAW.as_bytes());
        assert!(quota_output_ready(&clean));

        let snap = parse_usage_screen(&clean, "/usr/local/bin/agy").expect("parse should succeed");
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
    fn rejects_missing_quota_panel() {
        let err = parse_usage_screen("Welcome to Antigravity CLI", "/usr/local/bin/agy")
            .expect_err("should fail when panel missing");
        assert!(err.contains("Models & Quota"));
    }

    #[test]
    #[ignore = "invokes local official agy CLI"]
    fn live_pty_usage_smoke() {
        let snap = fetch_live_quota(None, Duration::from_secs(22)).expect("live agy /usage failed");
        println!("{}", serde_json::to_string_pretty(&snap).unwrap());
        assert!(!snap.groups.is_empty());
    }
}
