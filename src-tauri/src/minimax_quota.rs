//! Official MiniMax CLI (`mmx`) quota fetcher & offline local SQLite token scanner.
//!
//! Zero-OAuth / zero-HTTP design:
//! - Live quota is fetched exclusively by invoking the user's unmodified local `mmx` CLI
//!   (`mmx quota show --output json --quiet --non-interactive` and `mmx auth status --output json`).
//!   All authentication and networking stay 100% inside the official `mmx` binary.
//! - Token analytics is scanned purely offline from MiniMax local SQLite stores:
//!   `~/.minimax/v2/sqlite/runtime-state.sqlite` (`local_runtime_token_usage`) and
//!   `~/.minimax/sqlite.db` (`token_usage`).

use chrono::{DateTime, Local, NaiveDate, TimeZone, Utc};
use rusqlite::{Connection, OpenFlags};
use serde_json::Value;
use std::collections::HashSet;
use std::env;
use std::ffi::OsString;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::thread;
use std::time::{Duration, Instant, SystemTime};

use crate::pty_quota::{QuotaGroup, QuotaSnapshot, QuotaWindow};

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

const MAX_SANITY_TOKENS: u64 = 1_000_000_000;

#[derive(Debug, Clone)]
pub struct MinimaxUsageRecord {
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
            for ext in ["cmd", "exe", "bat", "com"] {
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

fn candidate_node_dirs() -> Vec<PathBuf> {
    let mut dirs_out = Vec::new();
    #[cfg(not(windows))]
    {
        dirs_out.push(PathBuf::from("/opt/homebrew/bin"));
        dirs_out.push(PathBuf::from("/usr/local/bin"));
    }
    if let Some(home) = dirs::home_dir() {
        dirs_out.push(home.join(".local").join("bin"));
        dirs_out.push(home.join(".npm-global").join("bin"));
        dirs_out.push(home.join(".volta").join("bin"));
        dirs_out.push(home.join(".bun").join("bin"));
        #[cfg(windows)]
        if let Some(appdata) = env::var_os("APPDATA") {
            dirs_out.push(PathBuf::from(appdata).join("npm"));
        }
        // Scan nvm / fnm installed node bins (newest first)
        let nvm_dir = home.join(".nvm").join("versions").join("node");
        if let Ok(entries) = fs::read_dir(nvm_dir) {
            let mut vers: Vec<PathBuf> = entries
                .flatten()
                .map(|e| e.path().join("bin"))
                .filter(|p| p.is_dir())
                .collect();
            vers.sort();
            vers.reverse();
            dirs_out.extend(vers);
        }
        let fnm_dir = home.join(".fnm").join("node-versions");
        if let Ok(entries) = fs::read_dir(fnm_dir) {
            let mut vers: Vec<PathBuf> = entries
                .flatten()
                .map(|e| e.path().join("installation").join("bin"))
                .filter(|p| p.is_dir())
                .collect();
            vers.sort();
            vers.reverse();
            dirs_out.extend(vers);
        }
    }
    dirs_out
}

/// Locate the user's official `mmx` CLI binary.
pub fn find_mmx_binary(custom_path: Option<&str>) -> Result<PathBuf, String> {
    if let Some(raw) = custom_path.map(str::trim).filter(|s| !s.is_empty()) {
        let p = expand_tilde(raw);
        if is_executable_file(&p) {
            return Ok(p);
        }
        return Err(format!(
            "Custom mmx path does not exist or is not executable: {}",
            p.display()
        ));
    }

    if let Some(found) = find_in_path("mmx") {
        return Ok(found);
    }

    for dir in candidate_node_dirs() {
        #[cfg(windows)]
        {
            for ext in ["cmd", "exe", "bat"] {
                let p = dir.join(format!("mmx.{ext}"));
                if is_executable_file(&p) {
                    return Ok(p);
                }
            }
        }
        let p = dir.join("mmx");
        if is_executable_file(&p) {
            return Ok(p);
        }
    }

    Err("Official MiniMax CLI (`mmx`) not found. Install via `npm i -g mmx-cli` or set its path in Settings.".to_string())
}

fn augmented_path_for(binary: &Path) -> OsString {
    let mut paths: Vec<PathBuf> = Vec::new();
    if let Some(parent) = binary.parent() {
        paths.push(parent.to_path_buf());
    }
    paths.extend(candidate_node_dirs());
    if let Some(existing) = env::var_os("PATH") {
        paths.extend(env::split_paths(&existing));
    }
    env::join_paths(paths).unwrap_or_else(|_| env::var_os("PATH").unwrap_or_default())
}

fn run_mmx_command(
    binary: &Path,
    args: &[&str],
    timeout: Duration,
    proxy_plan: &crate::cli_proxy::CliProxyPlan,
) -> Result<(i32, String, String), String> {
    let mut cmd = Command::new(binary);
    cmd.args(args)
        .env("PATH", augmented_path_for(binary))
        .env("NO_COLOR", "1")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    proxy_plan.apply_to_std_command(&mut cmd);

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to spawn official mmx CLI: {e}"))?;

    let mut stdout_pipe = child.stdout.take();
    let mut stderr_pipe = child.stderr.take();

    let out_handle = thread::spawn(move || {
        let mut s = String::new();
        if let Some(ref mut p) = stdout_pipe {
            let _ = p.read_to_string(&mut s);
        }
        s
    });
    let err_handle = thread::spawn(move || {
        let mut s = String::new();
        if let Some(ref mut p) = stderr_pipe {
            let _ = p.read_to_string(&mut s);
        }
        s
    });

    let deadline = Instant::now() + timeout;
    let status = loop {
        match child.try_wait() {
            Ok(Some(st)) => break st,
            Ok(None) => {
                if Instant::now() >= deadline {
                    let _ = child.kill();
                    let _ = child.wait();
                    return Err("Timed out waiting for official mmx CLI.".to_string());
                }
                thread::sleep(Duration::from_millis(40));
            }
            Err(e) => {
                let _ = child.kill();
                let _ = child.wait();
                return Err(format!("Failed waiting for mmx CLI: {e}"));
            }
        }
    };

    let stdout = out_handle.join().unwrap_or_default();
    let stderr = err_handle.join().unwrap_or_default();
    Ok((status.code().unwrap_or(-1), stdout, stderr))
}

fn extract_json_object(raw: &str) -> Option<Value> {
    let trimmed = raw.trim();
    if let Ok(v) = serde_json::from_str::<Value>(trimmed) {
        return Some(v);
    }
    let start = trimmed.find('{')?;
    let end = trimmed.rfind('}')?;
    if end <= start {
        return None;
    }
    serde_json::from_str::<Value>(&trimmed[start..=end]).ok()
}

pub fn format_duration_ms(ms: u64) -> Option<String> {
    let total_secs = ms / 1000;
    if total_secs == 0 {
        return None;
    }
    let days = total_secs / 86_400;
    let hours = (total_secs % 86_400) / 3600;
    let mins = (total_secs % 3600) / 60;
    if days > 0 {
        if hours > 0 {
            Some(format!("{days}d {hours}h"))
        } else {
            Some(format!("{days}d"))
        }
    } else if hours > 0 {
        if mins > 0 {
            Some(format!("{hours}h {mins}m"))
        } else {
            Some(format!("{hours}h"))
        }
    } else {
        Some(format!("{}m", mins.max(1)))
    }
}

fn pretty_pool_name(model_name: &str) -> String {
    match model_name.trim().to_ascii_lowercase().as_str() {
        "general" => "MiniMax General".to_string(),
        "video" => "MiniMax Video".to_string(),
        "speech" | "audio" => "MiniMax Speech".to_string(),
        "music" => "MiniMax Music".to_string(),
        "image" => "MiniMax Image".to_string(),
        other if !other.is_empty() => format!("MiniMax {other}"),
        _ => "MiniMax".to_string(),
    }
}

fn parse_quota_payload(
    val: &Value,
    binary: &Path,
    cli_version: Option<String>,
    account: Option<String>,
) -> Result<QuotaSnapshot, String> {
    if let Some(base) = val.get("base_resp") {
        let code = base.get("status_code").and_then(Value::as_i64).unwrap_or(0);
        if code != 0 {
            let msg = base
                .get("status_msg")
                .and_then(Value::as_str)
                .unwrap_or("Unknown MiniMax quota error");
            return Err(format!("MiniMax quota error ({code}): {msg}"));
        }
    }

    let items = val
        .get("model_remains")
        .and_then(Value::as_array)
        .ok_or_else(|| "Unexpected mmx quota JSON: missing `model_remains`.".to_string())?;

    let mut groups: Vec<QuotaGroup> = Vec::new();
    let mut boost_note: Option<String> = None;

    for item in items {
        let raw_name = item
            .get("model_name")
            .and_then(Value::as_str)
            .unwrap_or("general");
        let name = pretty_pool_name(raw_name);

        let five_h = item
            .get("current_interval_remaining_percent")
            .and_then(Value::as_f64)
            .map(|rem| {
                let rem = rem.clamp(0.0, 100.0);
                let used = (100.0 - rem).clamp(0.0, 100.0);
                let resets_in = item
                    .get("remains_time")
                    .and_then(Value::as_u64)
                    .and_then(format_duration_ms);
                let total_cnt = item
                    .get("current_interval_total_count")
                    .and_then(Value::as_u64)
                    .unwrap_or(0);
                let used_cnt = item
                    .get("current_interval_usage_count")
                    .and_then(Value::as_u64)
                    .unwrap_or(0);
                let status_text = match (&resets_in, total_cnt > 0) {
                    (Some(r), true) => format!("{used_cnt}/{total_cnt} used · Resets in {r}"),
                    (Some(r), false) => format!("Resets in {r}"),
                    (None, true) => format!("{used_cnt}/{total_cnt} used"),
                    (None, false) => format!("{used:.0}% used"),
                };
                QuotaWindow {
                    remaining_percent: rem,
                    used_percent: used,
                    status_text,
                    resets_in,
                }
            });

        let weekly = item
            .get("current_weekly_remaining_percent")
            .and_then(Value::as_f64)
            .map(|rem| {
                let rem = rem.clamp(0.0, 100.0);
                let used = (100.0 - rem).clamp(0.0, 100.0);
                let resets_in = item
                    .get("weekly_remains_time")
                    .and_then(Value::as_u64)
                    .and_then(format_duration_ms);
                let total_cnt = item
                    .get("current_weekly_total_count")
                    .and_then(Value::as_u64)
                    .unwrap_or(0);
                let used_cnt = item
                    .get("current_weekly_usage_count")
                    .and_then(Value::as_u64)
                    .unwrap_or(0);
                let status_text = match (&resets_in, total_cnt > 0) {
                    (Some(r), true) => format!("{used_cnt}/{total_cnt} used · Resets in {r}"),
                    (Some(r), false) => format!("Resets in {r}"),
                    (None, true) => format!("{used_cnt}/{total_cnt} used"),
                    (None, false) => format!("{used:.0}% used"),
                };
                QuotaWindow {
                    remaining_percent: rem,
                    used_percent: used,
                    status_text,
                    resets_in,
                }
            });

        if raw_name.eq_ignore_ascii_case("general") {
            if let Some(permille) = item.get("weekly_boost_permille").and_then(Value::as_u64) {
                if permille > 1000 {
                    let mult = (permille as f64) / 1000.0;
                    boost_note = Some(format!("Token Plan · {mult:.1}x"));
                }
            }
        }

        if five_h.is_some() || weekly.is_some() {
            groups.push(QuotaGroup {
                name,
                models: vec![raw_name.to_string()],
                weekly,
                five_hour: five_h,
            });
        }
    }

    // Ensure "MiniMax General" is always first (primary pool).
    groups.sort_by_key(|g| {
        if g.name.eq_ignore_ascii_case("MiniMax General") {
            0
        } else {
            1
        }
    });

    let plan = if groups.is_empty() {
        Some("API Key".to_string())
    } else {
        Some(boost_note.unwrap_or_else(|| "Token Plan".to_string()))
    };

    Ok(QuotaSnapshot {
        provider: "minimax".to_string(),
        source: "official-mmx-cli".to_string(),
        agy_binary: binary.to_string_lossy().into_owned(),
        cli_version,
        account,
        plan,
        fetched_at: Utc::now().to_rfc3339(),
        cached: false,
        groups,
    })
}

/// Fetch live MiniMax Token Plan quota via official `mmx` CLI (zero OAuth).
pub fn fetch_minimax_quota(
    custom_path: Option<&str>,
    timeout: Duration,
) -> Result<QuotaSnapshot, String> {
    let binary = find_mmx_binary(custom_path)?;
    let proxy_plan = crate::cli_proxy::resolve_cli_proxy_plan();

    let cli_version = run_mmx_command(&binary, &["--version"], Duration::from_secs(4), &proxy_plan)
        .ok()
        .filter(|(code, _, _)| *code == 0)
        .and_then(|(_, out, _)| {
            out.trim()
                .strip_prefix("mmx ")
                .or_else(|| out.trim().strip_prefix("v"))
                .or(Some(out.trim()))
                .map(|s| s.split_whitespace().next().unwrap_or("").to_string())
        })
        .filter(|s| !s.is_empty());

    let account = run_mmx_command(
        &binary,
        &["auth", "status", "--output", "json", "--quiet", "--non-interactive"],
        Duration::from_secs(5),
        &proxy_plan,
    )
    .ok()
    .filter(|(code, _, _)| *code == 0)
    .and_then(|(_, out, _)| extract_json_object(&out))
    .and_then(|v| {
        v.get("email")
            .or_else(|| v.get("account"))
            .or_else(|| v.get("key"))
            .and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
    });

    let (code, stdout, stderr) = run_mmx_command(
        &binary,
        &["quota", "show", "--output", "json", "--quiet", "--non-interactive"],
        timeout,
        &proxy_plan,
    )?;

    if code == 3 {
        return Err(
            "MiniMax CLI (`mmx`) is not signed in. Run `mmx auth login` in your terminal."
                .to_string(),
        );
    }

    if code != 0 {
        let combined = format!("{stderr}\n{stdout}");
        let lower = combined.to_ascii_lowercase();
        if lower.contains("not authenticated")
            || lower.contains("not logged in")
            || lower.contains("no credentials")
            || lower.contains("unauthorized")
            || lower.contains("api key")
                && lower.contains("missing")
        {
            return Err(
                "MiniMax CLI (`mmx`) is not signed in. Run `mmx auth login` in your terminal."
                    .to_string(),
            );
        }
        let first_line = combined
            .lines()
            .map(str::trim)
            .find(|l| !l.is_empty())
            .unwrap_or("mmx quota show failed");
        return Err(format!("MiniMax CLI error: {first_line}"));
    }

    let val = extract_json_object(&stdout)
        .ok_or_else(|| "Failed to parse JSON output from `mmx quota show`.".to_string())?;
    parse_quota_payload(&val, &binary, cli_version, account)
}

fn any_recently_modified(paths: &[PathBuf], cutoff: SystemTime) -> bool {
    paths.iter().any(|p| {
        fs::metadata(p)
            .and_then(|m| m.modified())
            .map(|mtime| mtime >= cutoff)
            .unwrap_or(false)
    })
}

fn parse_epoch_ms_local_date(ms: i64) -> Option<NaiveDate> {
    let secs = ms.div_euclid(1000);
    let nanos = (ms.rem_euclid(1000) as u32) * 1_000_000;
    Utc.timestamp_opt(secs, nanos)
        .single()
        .map(|dt: DateTime<Utc>| dt.with_timezone(&Local).date_naive())
}

fn normalize_minimax_model(raw: Option<&str>) -> String {
    let trimmed = raw.unwrap_or("").trim();
    let stripped = trimmed
        .strip_prefix("minimax/")
        .or_else(|| trimmed.strip_prefix("MiniMax/"))
        .unwrap_or(trimmed);
    if stripped.is_empty() {
        "MiniMax".to_string()
    } else {
        stripped.to_string()
    }
}

fn sane_i64(v: i64) -> u64 {
    if v <= 0 {
        0
    } else {
        (v as u64).min(MAX_SANITY_TOKENS)
    }
}

fn cutoff_epoch_ms(cutoff_date: NaiveDate) -> i64 {
    cutoff_date
        .and_hms_opt(0, 0, 0)
        .and_then(|naive| Local.from_local_datetime(&naive).earliest())
        .map(|dt| dt.with_timezone(&Utc).timestamp_millis().saturating_sub(3_600_000))
        .unwrap_or(0)
}

#[derive(Debug, Clone)]
pub(crate) struct MinimaxDbPaths {
    pub v2_db: PathBuf,
    pub v2_wal: PathBuf,
    pub legacy_db: PathBuf,
    pub legacy_wal: PathBuf,
}

#[derive(Debug, Clone)]
pub(crate) struct MinimaxParsedRow {
    pub local_date: NaiveDate,
    pub session_id: String,
    pub record: MinimaxUsageRecord,
}

fn wal_sibling(db_path: &Path) -> PathBuf {
    let mut wal_os = db_path.as_os_str().to_os_string();
    wal_os.push("-wal");
    PathBuf::from(wal_os)
}

pub(crate) fn minimax_db_paths_under(minimax_dir: &Path) -> MinimaxDbPaths {
    let v2_db = minimax_dir
        .join("v2")
        .join("sqlite")
        .join("runtime-state.sqlite");
    let legacy_db = minimax_dir.join("sqlite.db");
    MinimaxDbPaths {
        v2_wal: wal_sibling(&v2_db),
        v2_db,
        legacy_wal: wal_sibling(&legacy_db),
        legacy_db,
    }
}

pub(crate) fn default_minimax_db_paths() -> Option<MinimaxDbPaths> {
    dirs::home_dir().map(|home| minimax_db_paths_under(&home.join(".minimax")))
}

fn scan_sqlite_token_table(
    db_path: &Path,
    wal_path: &Path,
    table_name: &str,
    cutoff_date: NaiveDate,
    cutoff_sys: SystemTime,
    seen_keys: &mut HashSet<String>,
    out: &mut Vec<MinimaxParsedRow>,
) {
    if !db_path.is_file() {
        return;
    }
    if !any_recently_modified(&[db_path.to_path_buf(), wal_path.to_path_buf()], cutoff_sys) {
        return;
    }

    let Ok(conn) = Connection::open_with_flags(
        db_path,
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    ) else {
        return;
    };
    let _ = conn.busy_timeout(Duration::from_millis(120));

    let sql = format!(
        "SELECT session_id, turn_id, model, ts, input_tokens, output_tokens, reasoning_tokens, cache_read_tokens, cache_write_tokens \
         FROM {table_name} WHERE ts >= ?1"
    );
    let Ok(mut stmt) = conn.prepare(&sql) else {
        return;
    };
    let min_ms = cutoff_epoch_ms(cutoff_date);
    let Ok(rows) = stmt.query_map([min_ms], |row| {
        Ok((
            row.get::<_, String>(0).unwrap_or_default(),
            row.get::<_, Option<String>>(1).unwrap_or(None),
            row.get::<_, Option<String>>(2).unwrap_or(None),
            row.get::<_, i64>(3).unwrap_or(0),
            row.get::<_, i64>(4).unwrap_or(0),
            row.get::<_, i64>(5).unwrap_or(0),
            row.get::<_, i64>(6).unwrap_or(0),
            row.get::<_, i64>(7).unwrap_or(0),
            row.get::<_, i64>(8).unwrap_or(0),
        ))
    }) else {
        return;
    };

    for row in rows.flatten() {
        let (session_id, turn_id, model_raw, ts, inp, outp, reas, cache_r, cache_w) = row;
        let Some(local_date) = parse_epoch_ms_local_date(ts) else {
            continue;
        };
        if local_date < cutoff_date {
            continue;
        }
        let dedup_key = format!(
            "{}:{}:{}:{}:{}",
            session_id,
            turn_id.as_deref().unwrap_or(""),
            ts,
            inp,
            outp
        );
        if !seen_keys.insert(dedup_key) {
            continue;
        }

        let input_tokens = sane_i64(inp).saturating_add(sane_i64(cache_w));
        let cached_input_tokens = sane_i64(cache_r);
        let output_tokens = sane_i64(outp);
        let reasoning_tokens = sane_i64(reas);
        let total_tokens = input_tokens
            .saturating_add(cached_input_tokens)
            .saturating_add(output_tokens)
            .saturating_add(reasoning_tokens);
        if total_tokens == 0 {
            continue;
        }

        out.push(MinimaxParsedRow {
            local_date,
            session_id,
            record: MinimaxUsageRecord {
                local_date,
                model: normalize_minimax_model(model_raw.as_deref()),
                input_tokens,
                cached_input_tokens,
                output_tokens,
                reasoning_tokens,
                total_tokens,
                turns: 1,
            },
        });
    }
}

pub(crate) fn scan_minimax_dbs_rows(
    paths: &MinimaxDbPaths,
    cutoff_date: NaiveDate,
    cutoff_sys: SystemTime,
) -> Vec<MinimaxParsedRow> {
    let mut seen_keys = HashSet::new();
    let mut rows = Vec::new();
    scan_sqlite_token_table(
        &paths.v2_db,
        &paths.v2_wal,
        "local_runtime_token_usage",
        cutoff_date,
        cutoff_sys,
        &mut seen_keys,
        &mut rows,
    );
    scan_sqlite_token_table(
        &paths.legacy_db,
        &paths.legacy_wal,
        "token_usage",
        cutoff_date,
        cutoff_sys,
        &mut seen_keys,
        &mut rows,
    );
    rows
}

/// Pure offline read-only scan of MiniMax local SQLite token usage databases.
pub fn scan_local_usage(
    cutoff_date: NaiveDate,
    cutoff_sys: SystemTime,
) -> (u64, Vec<MinimaxUsageRecord>) {
    let Some(paths) = default_minimax_db_paths() else {
        return (0, Vec::new());
    };
    let rows = scan_minimax_dbs_rows(&paths, cutoff_date, cutoff_sys);
    let mut seen_sessions = HashSet::new();
    let mut records = Vec::with_capacity(rows.len());
    for row in rows {
        if !row.session_id.is_empty() {
            seen_sessions.insert(row.session_id);
        }
        records.push(row.record);
    }
    (seen_sessions.len() as u64, records)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_real_mmx_quota_json_payload() {
        let raw = r#"{
            "model_remains": [
                {
                    "remains_time": 5303495,
                    "current_interval_total_count": 0,
                    "current_interval_usage_count": 0,
                    "model_name": "general",
                    "current_weekly_total_count": 0,
                    "current_weekly_usage_count": 0,
                    "weekly_remains_time": 314903495,
                    "current_interval_remaining_percent": 99,
                    "current_weekly_remaining_percent": 99,
                    "weekly_boost_permille": 1500
                },
                {
                    "remains_time": 55703495,
                    "current_interval_total_count": 5,
                    "current_interval_usage_count": 1,
                    "model_name": "video",
                    "current_weekly_total_count": 35,
                    "current_weekly_usage_count": 2,
                    "weekly_remains_time": 314903495,
                    "current_interval_remaining_percent": 80,
                    "current_weekly_remaining_percent": 94
                }
            ],
            "base_resp": {
                "status_code": 0,
                "status_msg": "success"
            }
        }"#;
        let val: Value = serde_json::from_str(raw).unwrap();
        let snap = parse_quota_payload(
            &val,
            Path::new("/opt/homebrew/bin/mmx"),
            Some("1.0.19".to_string()),
            Some("sk-a...zSiQ".to_string()),
        )
        .expect("should parse mmx quota");

        assert_eq!(snap.provider, "minimax");
        assert_eq!(snap.plan.as_deref(), Some("Token Plan · 1.5x"));
        assert_eq!(snap.groups.len(), 2);
        assert_eq!(snap.groups[0].name, "MiniMax General");
        let w5 = snap.groups[0].five_hour.as_ref().unwrap();
        assert!((w5.remaining_percent - 99.0).abs() < 0.01);
        assert_eq!(w5.resets_in.as_deref(), Some("1h 28m"));
        let w7 = snap.groups[0].weekly.as_ref().unwrap();
        assert!((w7.remaining_percent - 99.0).abs() < 0.01);
        assert_eq!(w7.resets_in.as_deref(), Some("3d 15h"));

        assert_eq!(snap.groups[1].name, "MiniMax Video");
        assert!(snap.groups[1]
            .five_hour
            .as_ref()
            .unwrap()
            .status_text
            .contains("1/5 used"));
    }

    #[test]
    #[ignore = "runs against real local `mmx` CLI and `~/.minimax` SQLite databases"]
    fn live_smoke_fetch_and_scan_minimax() {
        let snap = fetch_minimax_quota(None, Duration::from_secs(15)).expect("live mmx quota");
        println!("MINIMAX LIVE SNAPSHOT: {snap:#?}");
        assert_eq!(snap.provider, "minimax");
        let cutoff = Local::now().date_naive() - chrono::Duration::days(30);
        let cutoff_sys = SystemTime::now()
            .checked_sub(Duration::from_secs(31 * 86_400))
            .unwrap_or(SystemTime::UNIX_EPOCH);
        let (sessions, recs) = scan_local_usage(cutoff, cutoff_sys);
        let total: u64 = recs.iter().map(|r| r.total_tokens).sum();
        println!(
            "MINIMAX LOCAL SCAN: sessions={sessions}, records={}, total={total}",
            recs.len()
        );
    }
}
