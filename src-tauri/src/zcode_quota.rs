//! Official ZCode CLI (`zcode` / bundled ZCode Desktop `zcode.cjs`) detector & offline local
//! SQLite token scanner.
//!
//! Strictly Zero-OAuth / zero-HTTP design:
//! - CLI status & version are verified only by invoking the user's unmodified local `zcode`
//!   binary or official ZCode Desktop bundled `zcode.cjs` with `--version` (and
//!   `ZCODE_TELEMETRY_ENABLED=0`), never reading `~/.zcode/v2/credentials.json`, OS Keychains,
//!   API keys, or calling BigModel / Z.AI HTTP endpoints.
//! - Token analytics and per-request timing are scanned purely offline from ZCode's local SQLite
//!   database (`~/.zcode/cli/db/db.sqlite`, respecting official `ZCODE_SESSION_DB_PATH` and
//!   `ZCODE_SESSION_DB` environment overrides; never reading `~/.zcode/cli/config.json` or any
//!   credential files).
//! - Only aggregate usage rows in `model_usage` are projected; conversation messages, prompts,
//!   tool inputs/outputs, and credentials are never selected or read.
//! - The database is opened strictly read-only (with `PRAGMA query_only = ON` and SQLite magic
//!   header validation before open): when no non-empty `-wal` exists it uses `?mode=ro&immutable=1`
//!   so SQLite never creates `-wal`/`-shm` sidecars; when an active non-empty `-wal` exists without
//!   a complete `-shm` on the same resolved path, the read is skipped. Otherwise it joins the live WAL
//!   read-only matching `opencode_quota.rs` and `workbuddy_quota.rs`.
//! - Token normalization mirrors ZCode's `inputSideTokensFromStoredUsage` and VibeBar's 4-part
//!   disjoint sum invariant (`input_tokens + cached_input_tokens + output_tokens +
//!   reasoning_tokens == total_tokens`):
//!   - Cache-inclusive providers (e.g., GLM / BigModel / Z.AI / OpenAI): `input_tokens` already
//!     includes `cache_read_input_tokens` and `cache_creation_input_tokens`, so
//!     `input_tokens = raw_input - cache_read` (net uncached + cache write) and
//!     `cached_input_tokens = cache_read`.
//!   - Disjoint providers (e.g., Anthropic-style entries where `provider_total_tokens` matches
//!     `raw_input + cache_read + cache_write + output` or `raw_input < cache_read + cache_write`):
//!     `input_tokens = raw_input + cache_write` and `cached_input_tokens = cache_read`.

use chrono::{DateTime, Local, NaiveDate, TimeZone, Utc};
use rusqlite::types::Value as SqlValue;
use rusqlite::{Connection, OpenFlags};
use std::collections::HashSet;
use std::env;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use crate::cli_proxy::{CliProxyAction, CliProxyPlan};
use crate::codebuddy_quota::{
    candidate_install_dirs, expand_tilde, is_executable_file, parse_codebuddy_version,
};
use crate::node_cli;
use crate::pty_quota::QuotaSnapshot;

pub const ZCODE_LOCAL_SOURCE: &str = "official_zcode_cli_local";
const LOCAL_TOKENS_PLAN: &str = "Local Tokens";
const DEFAULT_MODEL_NAME: &str = "zcode-unknown";
const MAX_SANITY_TOKENS: u64 = 1_000_000_000;
const MAX_MODEL_LEN: usize = 200;
const BUSY_TIMEOUT: Duration = Duration::from_millis(250);
const EPOCH_SECONDS_UPPER_BOUND: i64 = 100_000_000_000;
const CLI_NOT_FOUND_ERR: &str =
    "Official ZCode CLI (`zcode` or ZCode Desktop bundled `zcode.cjs`) not found. Install ZCode or set its path in Settings.";

#[derive(Debug, Clone)]
pub struct ZCodeUsageRecord {
    pub session_id: String,
    pub local_date: NaiveDate,
    pub model: String,
    pub input_tokens: u64,
    pub cached_input_tokens: u64,
    pub output_tokens: u64,
    pub reasoning_tokens: u64,
    pub total_tokens: u64,
    pub cache_writes: Option<u64>,
    pub turns: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct NormalizedZCodeTokens {
    pub input_tokens: u64,
    pub cached_input_tokens: u64,
    pub output_tokens: u64,
    pub reasoning_tokens: u64,
    pub total_tokens: u64,
    pub cache_writes: Option<u64>,
}

pub fn db_path_under_home(home: &Path) -> PathBuf {
    home.join(".zcode").join("cli").join("db").join("db.sqlite")
}

fn resolve_db_path_from(
    session_db_path_env: Option<&str>,
    session_db_env: Option<&str>,
    home: Option<&Path>,
) -> Option<PathBuf> {
    for raw in [session_db_path_env, session_db_env] {
        if let Some(trimmed) = raw.map(str::trim).filter(|s| !s.is_empty()) {
            return Some(expand_tilde(trimmed));
        }
    }
    home.map(db_path_under_home)
}

/// Resolve ZCode's local SQLite database path following official ZCode CLI env precedence
/// (`ZCODE_SESSION_DB_PATH` > `ZCODE_SESSION_DB` > `~/.zcode/cli/db/db.sqlite`).
/// Never reads `~/.zcode/cli/config.json` or `~/.zcode/v2/credentials.json`.
pub fn default_db_path() -> Option<PathBuf> {
    let env_path = env::var("ZCODE_SESSION_DB_PATH").ok();
    let env_alias = env::var("ZCODE_SESSION_DB").ok();
    let home = dirs::home_dir();
    resolve_db_path_from(env_path.as_deref(), env_alias.as_deref(), home.as_deref())
}

/// Keep the database identity, WAL stamp and SQLite open on the same target.
/// Check both names so an alias cannot hide a forbidden credential path.
fn db_target(path: &Path) -> Option<PathBuf> {
    if is_forbidden_credential_path(path) {
        return None;
    }
    let target = fs::canonicalize(path).ok()?;
    (target.is_file() && !is_forbidden_credential_path(&target)).then_some(target)
}

pub(crate) struct DbFiles {
    pub key: String,
    pub db: PathBuf,
    pub wal: PathBuf,
}

pub(crate) fn db_files(path: &Path) -> Option<DbFiles> {
    let db = db_target(path)?;
    Some(DbFiles {
        key: format!("zcode:{}", db.to_str()?),
        wal: sibling_path(&db, "-wal"),
        db,
    })
}

// An initialized but empty usage table is valid before the first session.
fn has_usage_schema(path: &Path) -> bool {
    with_zcode_readonly_retry(path, |conn| {
        let columns = table_columns(conn, "model_usage")?;
        let has = |name: &str| columns.iter().any(|col| col == name);
        Ok((has("started_at") || has("completed_at"))
            && [
                "input_tokens",
                "output_tokens",
                "reasoning_tokens",
                "cache_read_input_tokens",
                "cache_creation_input_tokens",
            ]
            .iter()
            .any(|name| has(name)))
    })
    .unwrap_or(false)
}

pub fn has_local_zcode_db() -> bool {
    default_db_path().is_some_and(|path| has_usage_schema(&path))
}

fn is_js_entrypoint(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .is_some_and(|ext| matches!(ext.as_str(), "cjs" | "mjs" | "js"))
}

fn is_valid_zcode_candidate(path: &Path) -> bool {
    if !path.is_file() {
        return false;
    }
    if is_js_entrypoint(path) {
        return true;
    }
    is_executable_file(path)
}

fn push_unique_candidate(out: &mut Vec<PathBuf>, candidate: PathBuf) {
    if is_valid_zcode_candidate(&candidate) && !out.contains(&candidate) {
        out.push(candidate);
    }
}

fn candidates_in_dirs(dirs: impl IntoIterator<Item = PathBuf>) -> Vec<PathBuf> {
    let mut out = Vec::new();
    for dir in dirs {
        if dir.as_os_str().is_empty() {
            continue;
        }
        for name in ["zcode", "zcode-cli"] {
            #[cfg(windows)]
            for ext in ["cmd", "exe", "bat", "com"] {
                push_unique_candidate(&mut out, dir.join(format!("{name}.{ext}")));
            }
            push_unique_candidate(&mut out, dir.join(name));
        }
    }
    out
}

fn candidate_zcode_binaries() -> Vec<PathBuf> {
    let path = env::var_os("PATH").unwrap_or_default();
    let mut out = candidates_in_dirs(env::split_paths(&path).chain(candidate_install_dirs()));

    // Official ZCode Desktop bundled CLI entrypoint (`resources/glm/zcode.cjs`).
    #[cfg(target_os = "macos")]
    {
        push_unique_candidate(
            &mut out,
            PathBuf::from("/Applications/ZCode.app/Contents/Resources/glm/zcode.cjs"),
        );
        if let Some(home) = dirs::home_dir() {
            push_unique_candidate(
                &mut out,
                home.join("Applications/ZCode.app/Contents/Resources/glm/zcode.cjs"),
            );
        }
    }

    #[cfg(windows)]
    {
        if let Some(local_appdata) = env::var_os("LOCALAPPDATA") {
            let base = PathBuf::from(local_appdata);
            push_unique_candidate(
                &mut out,
                base.join("Programs")
                    .join("ZCode")
                    .join("resources")
                    .join("glm")
                    .join("zcode.cjs"),
            );
            push_unique_candidate(
                &mut out,
                base.join("ZCode")
                    .join("resources")
                    .join("glm")
                    .join("zcode.cjs"),
            );
        }
        if let Some(program_files) = env::var_os("ProgramFiles") {
            push_unique_candidate(
                &mut out,
                PathBuf::from(program_files)
                    .join("ZCode")
                    .join("resources")
                    .join("glm")
                    .join("zcode.cjs"),
            );
        }
    }

    #[cfg(target_os = "linux")]
    {
        push_unique_candidate(
            &mut out,
            PathBuf::from("/opt/ZCode/resources/glm/zcode.cjs"),
        );
        push_unique_candidate(
            &mut out,
            PathBuf::from("/usr/lib/zcode/resources/glm/zcode.cjs"),
        );
        if let Some(home) = dirs::home_dir() {
            push_unique_candidate(
                &mut out,
                home.join(".local/share/zcode/resources/glm/zcode.cjs"),
            );
        }
    }

    out
}

/// Locate all candidate ZCode CLI binaries or bundled Desktop `zcode.cjs` entrypoints.
/// Explicit `custom_path` returns that single validated path with no fallback.
fn resolve_zcode_candidates(custom_path: Option<&str>) -> Result<Vec<PathBuf>, String> {
    if let Some(raw) = custom_path.map(str::trim).filter(|s| !s.is_empty()) {
        let p = expand_tilde(raw);
        if is_valid_zcode_candidate(&p) {
            return Ok(vec![p]);
        }
        return Err(format!(
            "Custom zcode path does not exist or is not executable: {}",
            p.display()
        ));
    }

    let candidates = candidate_zcode_binaries();
    if candidates.is_empty() {
        return Err(CLI_NOT_FOUND_ERR.to_string());
    }
    Ok(candidates)
}

/// Prefer the candidate that actually passed --version if it is still available.
/// A newly configured override always takes precedence over the previous snapshot.
pub fn detect_provider_path(
    custom_path: Option<&str>,
    snapshot: Option<&QuotaSnapshot>,
) -> Option<PathBuf> {
    let candidates = resolve_zcode_candidates(custom_path).ok()?;
    detected_candidate(&candidates, snapshot)
}

fn detected_candidate(candidates: &[PathBuf], snapshot: Option<&QuotaSnapshot>) -> Option<PathBuf> {
    let verified = snapshot.map(|snap| Path::new(&snap.agy_binary));
    candidates
        .iter()
        .find(|path| Some(path.as_path()) == verified)
        .or_else(|| candidates.first())
        .cloned()
}

fn probe_zcode_version(binary: &Path, timeout: Duration) -> Option<String> {
    let proxy_plan = CliProxyPlan {
        action: CliProxyAction::ClearProxyEnv,
    };
    let run_res = if is_js_entrypoint(binary) {
        let script_str = binary.to_string_lossy().into_owned();
        if let Ok(node_bin) = node_cli::find_binary("node", None) {
            node_cli::run(
                "ZCode",
                &node_bin,
                &[script_str.as_str(), "--version"],
                timeout,
                &proxy_plan,
                |cmd| {
                    cmd.env("CI", "1")
                        .env("DO_NOT_TRACK", "1")
                        .env("ZCODE_TELEMETRY_ENABLED", "0");
                },
            )
        } else {
            #[cfg(unix)]
            {
                if is_executable_file(binary) {
                    node_cli::run(
                        "ZCode",
                        binary,
                        &["--version"],
                        timeout,
                        &proxy_plan,
                        |cmd| {
                            cmd.env("CI", "1")
                                .env("DO_NOT_TRACK", "1")
                                .env("ZCODE_TELEMETRY_ENABLED", "0");
                        },
                    )
                } else {
                    return None;
                }
            }
            #[cfg(not(unix))]
            {
                return None;
            }
        }
    } else {
        node_cli::run(
            "ZCode",
            binary,
            &["--version"],
            timeout,
            &proxy_plan,
            |cmd| {
                cmd.env("CI", "1")
                    .env("DO_NOT_TRACK", "1")
                    .env("ZCODE_TELEMETRY_ENABLED", "0");
            },
        )
    };

    let (code, stdout, stderr) = run_res.ok()?;
    if code != 0 {
        return None;
    }
    let combined = if stdout.trim().is_empty() {
        stderr
    } else {
        stdout
    };
    parse_codebuddy_version(&combined)
}

fn local_snapshot(agy_binary: String, cli_version: Option<String>) -> QuotaSnapshot {
    QuotaSnapshot {
        provider: "zcode".to_string(),
        source: ZCODE_LOCAL_SOURCE.to_string(),
        agy_binary,
        balance: None,
        cli_version,
        account: None,
        plan: Some(LOCAL_TOKENS_PLAN.to_string()),
        fetched_at: Utc::now().to_rfc3339(),
        anonymous_since: None,
        cached: false,
        groups: Vec::new(),
    }
}

/// Probe each candidate in order. An explicit override never falls back to local logs.
fn fetch_zcode_quota_from_candidates(
    candidates: &[PathBuf],
    has_custom: bool,
    has_local_db: bool,
    timeout: Duration,
) -> Result<QuotaSnapshot, String> {
    for binary in candidates {
        if let Some(version) = probe_zcode_version(binary, timeout) {
            return Ok(local_snapshot(
                binary.to_string_lossy().into_owned(),
                Some(version),
            ));
        }
    }
    if !has_custom && has_local_db {
        return Ok(local_snapshot(String::new(), None));
    }
    let Some(last) = candidates.last() else {
        return Err(CLI_NOT_FOUND_ERR.to_string());
    };
    Err(format!(
        "ZCode CLI failed to execute (`{} --version`). Verify the installed ZCode CLI / Desktop binary or custom path in Settings.",
        last.display()
    ))
}

pub fn fetch_zcode_quota(
    custom_path: Option<&str>,
    timeout: Duration,
) -> Result<QuotaSnapshot, String> {
    let has_custom = custom_path.is_some_and(|s| !s.trim().is_empty());
    let candidates = match resolve_zcode_candidates(custom_path) {
        Ok(candidates) => candidates,
        Err(err) if has_custom => return Err(err),
        Err(_) => Vec::new(),
    };
    let db = default_db_path().filter(|path| !has_custom && path.is_file());
    let has_local_db = db.as_deref().is_some_and(has_usage_schema);
    let result = fetch_zcode_quota_from_candidates(&candidates, has_custom, has_local_db, timeout);
    if result.is_err() && db.is_some() && !has_local_db {
        return Err("ZCode usage database is unreadable or lacks a compatible model_usage table. Check the session database path and try again.".to_string());
    }
    result
}

fn sibling_path(path: &Path, suffix: &str) -> PathBuf {
    let mut os = path.as_os_str().to_os_string();
    os.push(suffix);
    PathBuf::from(os)
}

fn encode_sqlite_immutable_ro_uri_str(raw: &str, is_windows: bool) -> String {
    let (prefix, normalized) = if is_windows {
        if let Some(unc) = raw.strip_prefix(r"\\?\UNC\") {
            (
                "file:////",
                unc.replace('\\', "/").trim_start_matches('/').to_string(),
            )
        } else if let Some(stripped) = raw.strip_prefix(r"\\?\") {
            (
                "file:///",
                stripped
                    .replace('\\', "/")
                    .trim_start_matches('/')
                    .to_string(),
            )
        } else if let Some(unc) = raw.strip_prefix(r"\\") {
            (
                "file:////",
                unc.replace('\\', "/").trim_start_matches('/').to_string(),
            )
        } else {
            (
                "file:///",
                raw.replace('\\', "/").trim_start_matches('/').to_string(),
            )
        }
    } else {
        ("file://", raw.to_string())
    };

    let mut uri = String::with_capacity(prefix.len() + normalized.len() + 32);
    uri.push_str(prefix);
    for byte in normalized.as_bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'/' | b'-' | b'_' | b'.' | b'~' | b':' => {
                uri.push(*byte as char)
            }
            _ => uri.push_str(&format!("%{byte:02X}")),
        }
    }
    uri.push_str("?mode=ro&immutable=1");
    uri
}

fn encode_sqlite_immutable_ro_uri(abs_path: &Path) -> Option<String> {
    let raw = abs_path.to_str()?;
    Some(encode_sqlite_immutable_ro_uri_str(raw, cfg!(windows)))
}

fn is_forbidden_credential_path(path: &Path) -> bool {
    let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
        return false;
    };
    let lower = name.to_ascii_lowercase();
    lower.contains("credential")
        || lower.ends_with(".json")
        || lower.ends_with(".yaml")
        || lower.ends_with(".yml")
        || lower.ends_with(".env")
        || lower.ends_with(".pem")
        || lower.ends_with(".key")
}

fn has_sqlite3_magic_header(path: &Path) -> bool {
    const SQLITE_MAGIC: &[u8; 16] = b"SQLite format 3\0";
    let Ok(mut file) = fs::File::open(path) else {
        return false;
    };
    let mut buf = [0u8; 16];
    file.read_exact(&mut buf).is_ok() && &buf == SQLITE_MAGIC
}

fn sqlite_is_readable(conn: &Connection) -> bool {
    conn.prepare("SELECT 1 FROM sqlite_master LIMIT 1").is_ok()
}

// SQLite allocates the WAL index in 32 KiB regions. Even a read-only
// connection can create a missing index or extend a truncated one.
const WAL_INDEX_REGION_BYTES: u64 = 32 * 1024;

fn sidecar_len(db: &Path, suffix: &str) -> Result<u64, String> {
    match fs::symlink_metadata(sibling_path(db, suffix)) {
        Ok(meta) if meta.is_file() => Ok(meta.len()),
        Ok(_) => Err(format!(
            "Refusing non-regular ZCode SQLite {suffix} sidecar"
        )),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(0),
        Err(e) => Err(format!("Cannot inspect ZCode SQLite {suffix} sidecar: {e}")),
    }
}

fn is_sqlite_retryable_err(msg: &str) -> bool {
    let lower = msg.to_ascii_lowercase();
    [
        "corrupt",
        "not a database",
        "busy",
        "locked",
        "cantopen",
        "unable to open",
        "malformed",
    ]
    .iter()
    .any(|needle| lower.contains(needle))
}

/// Open ZCode's SQLite DB strictly read-only without modifying source files or creating sidecars.
pub(crate) fn open_zcode_readonly(db_path: &Path) -> Result<(Connection, bool), String> {
    let target = db_target(db_path).ok_or_else(|| {
        format!(
            "Missing or forbidden ZCode SQLite database: {}",
            db_path.display()
        )
    })?;
    let target_path = target.as_path();
    if !has_sqlite3_magic_header(target_path) {
        return Err(format!(
            "Target path is not a valid ZCode SQLite database: {}",
            db_path.display()
        ));
    }
    let wal_nonempty = sidecar_len(target_path, "-wal")? > 0;
    let flags = OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX;

    if !wal_nonempty {
        let uri = encode_sqlite_immutable_ro_uri(target_path).ok_or_else(|| {
            format!(
                "ZCode SQLite path is not valid UTF-8: {}",
                db_path.display()
            )
        })?;
        let conn = Connection::open_with_flags(&uri, flags | OpenFlags::SQLITE_OPEN_URI)
            .map_err(|e| format!("Failed to open ZCode SQLite DB {}: {e}", db_path.display()))?;
        let _ = conn.busy_timeout(Duration::ZERO);
        conn.execute_batch("PRAGMA query_only = ON;")
            .map_err(|e| format!("Cannot enable SQLite query_only: {e}"))?;
        if !sqlite_is_readable(&conn) {
            return Err(format!(
                "ZCode SQLite DB is not readable: {}",
                db_path.display()
            ));
        }
        return Ok((conn, true));
    }

    let shm_len = sidecar_len(target_path, "-shm")?;
    if shm_len < WAL_INDEX_REGION_BYTES || shm_len % WAL_INDEX_REGION_BYTES != 0 {
        return Err(format!(
            "ZCode SQLite WAL found without a complete -shm sidecar ({}); skipping read to avoid modifying source",
            db_path.display()
        ));
    }

    let conn = Connection::open_with_flags(target_path, flags).map_err(|e| {
        format!(
            "Failed to open ZCode live-WAL SQLite DB {}: {e}",
            db_path.display()
        )
    })?;
    let _ = conn.busy_timeout(BUSY_TIMEOUT);
    conn.execute_batch("PRAGMA query_only = ON;")
        .map_err(|e| format!("Cannot enable SQLite query_only: {e}"))?;
    if !sqlite_is_readable(&conn) {
        return Err(format!(
            "ZCode live-WAL SQLite DB is not readable: {}",
            db_path.display()
        ));
    }
    Ok((conn, false))
}

/// Run a read-only query against ZCode's SQLite DB, retrying once if an `immutable=1` open races
/// against a concurrent ZCode write transition.
pub(crate) fn with_zcode_readonly_retry<T, F>(db_path: &Path, mut f: F) -> Result<T, String>
where
    F: FnMut(&Connection) -> Result<T, String>,
{
    let (conn, used_immutable) = open_zcode_readonly(db_path)?;
    match f(&conn) {
        Ok(val) => Ok(val),
        Err(err) if used_immutable && is_sqlite_retryable_err(&err) => {
            drop(conn);
            let (conn_retry, _) = open_zcode_readonly(db_path)?;
            f(&conn_retry)
        }
        Err(err) => Err(err),
    }
}

pub(crate) fn table_columns(conn: &Connection, table: &str) -> Result<Vec<String>, String> {
    let mut stmt = conn
        .prepare(&format!("PRAGMA table_info(\"{table}\")"))
        .map_err(|e| format!("Failed to inspect ZCode table {table}: {e}"))?;
    let rows = stmt
        .query_map([], |row| row.get::<_, String>(1))
        .map_err(|e| format!("Failed to inspect ZCode columns {table}: {e}"))?;
    let mut cols = Vec::new();
    for row in rows {
        cols.push(
            row.map_err(|e| format!("Failed to read ZCode column info {table}: {e}"))?
                .to_ascii_lowercase(),
        );
    }
    Ok(cols)
}

pub(crate) fn sql_value_text(value: SqlValue) -> Option<String> {
    match value {
        SqlValue::Null => None,
        SqlValue::Text(text) => {
            let trimmed = text.trim();
            (!trimmed.is_empty()).then(|| trimmed.to_string())
        }
        SqlValue::Integer(n) => Some(n.to_string()),
        SqlValue::Real(f) if f.is_finite() => Some(f.to_string()),
        _ => None,
    }
}

pub(crate) fn sql_value_u64(value: SqlValue) -> Option<u64> {
    match value {
        SqlValue::Integer(n) if n >= 0 => (n as u64 <= MAX_SANITY_TOKENS).then_some(n as u64),
        SqlValue::Real(f) if f.is_finite() && f >= 0.0 => {
            let n = f.trunc() as u64;
            (n <= MAX_SANITY_TOKENS).then_some(n)
        }
        SqlValue::Text(text) => text
            .trim()
            .parse::<u64>()
            .ok()
            .filter(|&n| n <= MAX_SANITY_TOKENS),
        _ => None,
    }
}

pub(crate) fn normalize_timestamp_ms(raw: i64) -> Option<i64> {
    if raw <= 0 {
        return None;
    }
    if raw < EPOCH_SECONDS_UPPER_BOUND {
        raw.checked_mul(1000)
    } else {
        Some(raw)
    }
}

pub(crate) fn parse_sqlite_timestamp(value: SqlValue) -> Option<i64> {
    match value {
        SqlValue::Integer(n) => normalize_timestamp_ms(n),
        SqlValue::Real(f) if f.is_finite() && f > 0.0 => {
            normalize_timestamp_ms(if f < EPOCH_SECONDS_UPPER_BOUND as f64 {
                (f * 1000.0) as i64
            } else {
                f as i64
            })
        }
        SqlValue::Text(text) => {
            let trimmed = text.trim();
            if trimmed.is_empty() {
                return None;
            }
            if let Ok(n) = trimmed.parse::<i64>() {
                return normalize_timestamp_ms(n);
            }
            DateTime::parse_from_rfc3339(trimmed)
                .ok()
                .map(|dt| dt.timestamp_millis())
                .filter(|&ms| ms > 0)
        }
        _ => None,
    }
}

pub(crate) fn normalize_model(raw: Option<&str>) -> String {
    let Some(s) = raw.map(str::trim).filter(|s| !s.is_empty()) else {
        return DEFAULT_MODEL_NAME.to_string();
    };
    if s.eq_ignore_ascii_case("unknown")
        || s.len() > MAX_MODEL_LEN
        || s.chars().any(char::is_control)
    {
        return DEFAULT_MODEL_NAME.to_string();
    }
    s.to_string()
}

fn prefers_disjoint_input(provider_id: Option<&str>, model_id: Option<&str>) -> bool {
    let prov = provider_id.unwrap_or_default().to_ascii_lowercase();
    let model = model_id.unwrap_or_default().to_ascii_lowercase();
    // Anthropic / Claude APIs emit uncached `input_tokens` disjoint from `cache_read` /
    // `cache_creation`, with `output_tokens` inclusive of thinking tokens.
    // Exclude Z.AI / BigModel / GLM coding-plan endpoints even when routed via Anthropic compat.
    // Replay accepts these namespaces too. A prefix must not change bucket semantics.
    let model = match model.split_once('/') {
        Some(("z-ai" | "zhipu" | "bigmodel", id)) => id,
        _ => model.as_str(),
    };
    if prov.contains("bigmodel")
        || prov.contains("z.ai")
        || prov.contains("zai")
        || model.starts_with("glm")
    {
        return false;
    }
    prov.contains("anthropic")
        || prov.contains("claude")
        || prov.contains("bedrock")
        || model.contains("claude")
}

/// Normalize ZCode `model_usage` token counts into VibeBar's 4-part disjoint invariant:
/// `input_tokens + cached_input_tokens + output_tokens + reasoning_tokens == total_tokens`.
///
/// Jointly resolves `(input_disjoint, reasoning_disjoint)` against `provider_total` /
/// `computed_total` using provider/model semantics as the tie-breaker so ambiguous equal-total
/// layouts (e.g., Anthropic disjoint input + inclusive reasoning vs. inclusive input + disjoint
/// reasoning) resolve accurately, while preserving explicit `Some(0)` cache writes for Replay.
#[allow(clippy::too_many_arguments)]
pub(crate) fn normalize_zcode_tokens(
    provider_id: Option<&str>,
    model_id: Option<&str>,
    raw_input: u64,
    raw_output: u64,
    raw_reasoning: u64,
    cache_write_opt: Option<u64>,
    cache_read: u64,
    provider_total: Option<u64>,
    computed_total: Option<u64>,
) -> Option<NormalizedZCodeTokens> {
    let cache_write = cache_write_opt.unwrap_or(0);
    let cache_sum = cache_write.saturating_add(cache_read);
    let reference_total = provider_total
        .filter(|&v| v > 0)
        .or_else(|| computed_total.filter(|&v| v > 0))
        .unwrap_or(0);
    let prefer_disjoint_inp = prefers_disjoint_input(provider_id, model_id);

    let input_must_be_disjoint = raw_input == 0 || raw_input < cache_sum;
    let input_candidates: &[bool] = if input_must_be_disjoint {
        &[true]
    } else if cache_sum == 0 {
        &[false]
    } else {
        &[false, true]
    };

    let reasoning_must_be_disjoint =
        raw_reasoning > 0 && (raw_output == 0 || raw_reasoning > raw_output);
    let reasoning_candidates: &[bool] = if raw_reasoning == 0 {
        &[false]
    } else if reasoning_must_be_disjoint {
        &[true]
    } else {
        &[false, true]
    };

    let mut best: Option<(u64, u8, u64, u64, u64, u64)> = None;
    for &inp_disjoint in input_candidates {
        let (input_tokens, cached_input_tokens) = if inp_disjoint {
            (raw_input.saturating_add(cache_write), cache_read)
        } else {
            (raw_input.saturating_sub(cache_read), cache_read)
        };
        for &reas_disjoint in reasoning_candidates {
            let (output_tokens, reasoning_tokens) = if raw_reasoning == 0 {
                (raw_output, 0)
            } else if reas_disjoint {
                (raw_output, raw_reasoning)
            } else {
                let r = raw_reasoning.min(raw_output);
                (raw_output.saturating_sub(r), r)
            };
            let total = input_tokens
                .saturating_add(cached_input_tokens)
                .saturating_add(output_tokens)
                .saturating_add(reasoning_tokens);
            let err = if reference_total > 0 {
                reference_total.abs_diff(total)
            } else {
                0
            };
            // Deterministic provider-aware tie-breaker: prefer provider's native input semantics
            // first (disjoint for Anthropic/Claude, cache-inclusive for GLM/OpenAI), then
            // output-inclusive reasoning.
            let input_mismatch = inp_disjoint != prefer_disjoint_inp;
            let tie_rank = (u8::from(input_mismatch) << 1) | u8::from(reas_disjoint);
            let replace = match best {
                None => true,
                Some((best_err, best_rank, _, _, _, _)) => {
                    err < best_err || (err == best_err && tie_rank < best_rank)
                }
            };
            if replace {
                best = Some((
                    err,
                    tie_rank,
                    input_tokens,
                    cached_input_tokens,
                    output_tokens,
                    reasoning_tokens,
                ));
            }
        }
    }

    let (_, _, input_tokens, cached_input_tokens, output_tokens, reasoning_tokens) = best?;
    let total_tokens = input_tokens
        .saturating_add(cached_input_tokens)
        .saturating_add(output_tokens)
        .saturating_add(reasoning_tokens);
    if total_tokens == 0 {
        return None;
    }

    Some(NormalizedZCodeTokens {
        input_tokens,
        cached_input_tokens,
        output_tokens,
        reasoning_tokens,
        total_tokens,
        cache_writes: cache_write_opt,
    })
}

fn local_midnight_ms(date: NaiveDate) -> Option<i64> {
    date.and_hms_opt(0, 0, 0)
        .and_then(|naive| Local.from_local_datetime(&naive).earliest())
        .map(|dt| dt.with_timezone(&Utc).timestamp_millis())
}

/// Read local token usage rows from ZCode's `model_usage` table in `db_path`.
pub fn parse_usage_rows(
    db_path: &Path,
    cutoff_date: NaiveDate,
) -> Result<Vec<ZCodeUsageRecord>, String> {
    let query_cutoff_ms =
        local_midnight_ms(cutoff_date).map(|ms| ms.saturating_sub(24 * 60 * 60 * 1000));

    with_zcode_readonly_retry(db_path, |conn| {
        let cols = table_columns(conn, "model_usage")?;
        if cols.is_empty() {
            return Ok(Vec::new());
        }
        let has = |name: &str| cols.iter().any(|c| c == name);
        let col = |name: &str| {
            if has(name) {
                format!("\"{name}\"")
            } else {
                "NULL".to_string()
            }
        };

        let ts_expr = if has("completed_at") && has("started_at") {
            "COALESCE(NULLIF(\"completed_at\", 0), \"started_at\")"
        } else if has("completed_at") {
            "NULLIF(\"completed_at\", 0)"
        } else if has("started_at") {
            "\"started_at\""
        } else {
            return Ok(Vec::new());
        };

        let mut where_parts = Vec::new();
        if let Some(min_ms) = query_cutoff_ms {
            let min_secs = min_ms / 1000;
            where_parts.push(format!(
                "({ts_expr} IS NULL OR typeof({ts_expr}) = 'text' OR ({ts_expr} >= {min_ms}) OR ({ts_expr} < {EPOCH_SECONDS_UPPER_BOUND} AND {ts_expr} >= {min_secs}))"
            ));
        }
        let where_clause = if where_parts.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", where_parts.join(" AND "))
        };

        let sql = format!(
            "SELECT {session_id}, {provider_id}, {model_id}, {completed_at}, {started_at}, \
                    {input_tokens}, {output_tokens}, {reasoning_tokens}, \
                    {cache_creation}, {cache_read}, {provider_total}, {computed_total} \
             FROM \"model_usage\" \
             {where_clause}",
            session_id = col("session_id"),
            provider_id = col("provider_id"),
            model_id = col("model_id"),
            completed_at = col("completed_at"),
            started_at = col("started_at"),
            input_tokens = col("input_tokens"),
            output_tokens = col("output_tokens"),
            reasoning_tokens = col("reasoning_tokens"),
            cache_creation = col("cache_creation_input_tokens"),
            cache_read = col("cache_read_input_tokens"),
            provider_total = col("provider_total_tokens"),
            computed_total = col("computed_total_tokens"),
        );

        let mut stmt = conn
            .prepare(&sql)
            .map_err(|e| format!("Failed to prepare ZCode model_usage query: {e}"))?;
        let mut rows = stmt
            .query([])
            .map_err(|e| format!("Failed to query ZCode model_usage: {e}"))?;

        let mut out = Vec::new();
        while let Some(row) = rows
            .next()
            .map_err(|e| format!("Failed to iterate ZCode model_usage: {e}"))?
        {
            let session_id =
                sql_value_text(row.get(0).unwrap_or(SqlValue::Null)).unwrap_or_default();
            let provider_raw = sql_value_text(row.get(1).unwrap_or(SqlValue::Null));
            let model_raw = sql_value_text(row.get(2).unwrap_or(SqlValue::Null));
            let completed_ms = parse_sqlite_timestamp(row.get(3).unwrap_or(SqlValue::Null));
            let started_ms = parse_sqlite_timestamp(row.get(4).unwrap_or(SqlValue::Null));
            let Some(ts_ms) = completed_ms.or(started_ms) else {
                continue;
            };
            let Some(local_date) = Utc
                .timestamp_millis_opt(ts_ms)
                .single()
                .map(|dt: DateTime<Utc>| dt.with_timezone(&Local).date_naive())
            else {
                continue;
            };
            if local_date < cutoff_date {
                continue;
            }

            let raw_input = sql_value_u64(row.get(5).unwrap_or(SqlValue::Null)).unwrap_or(0);
            let raw_output = sql_value_u64(row.get(6).unwrap_or(SqlValue::Null)).unwrap_or(0);
            let raw_reasoning = sql_value_u64(row.get(7).unwrap_or(SqlValue::Null)).unwrap_or(0);
            let cache_write = sql_value_u64(row.get(8).unwrap_or(SqlValue::Null));
            let cache_read = sql_value_u64(row.get(9).unwrap_or(SqlValue::Null)).unwrap_or(0);
            let provider_total = sql_value_u64(row.get(10).unwrap_or(SqlValue::Null));
            let computed_total = sql_value_u64(row.get(11).unwrap_or(SqlValue::Null));

            let Some(norm) = normalize_zcode_tokens(
                provider_raw.as_deref(),
                model_raw.as_deref(),
                raw_input,
                raw_output,
                raw_reasoning,
                cache_write,
                cache_read,
                provider_total,
                computed_total,
            ) else {
                continue;
            };

            out.push(ZCodeUsageRecord {
                session_id,
                local_date,
                model: normalize_model(model_raw.as_deref()),
                input_tokens: norm.input_tokens,
                cached_input_tokens: norm.cached_input_tokens,
                output_tokens: norm.output_tokens,
                reasoning_tokens: norm.reasoning_tokens,
                total_tokens: norm.total_tokens,
                cache_writes: norm.cache_writes,
                turns: 1,
            });
        }
        Ok(out)
    })
}

pub fn scan_local_usage_in_db(
    db_path: &Path,
    cutoff_date: NaiveDate,
    _cutoff_mtime: SystemTime,
) -> (u64, Vec<ZCodeUsageRecord>) {
    if !db_path.is_file() {
        return (0, Vec::new());
    }
    let Ok(records) = parse_usage_rows(db_path, cutoff_date) else {
        return (0, Vec::new());
    };
    let mut sessions = HashSet::new();
    for rec in &records {
        if !rec.session_id.is_empty() {
            sessions.insert(rec.session_id.as_str());
        }
    }
    (sessions.len() as u64, records)
}

pub fn scan_local_usage(
    cutoff_date: NaiveDate,
    cutoff_mtime: SystemTime,
) -> (u64, Vec<ZCodeUsageRecord>) {
    let Some(db_path) = default_db_path() else {
        return (0, Vec::new());
    };
    scan_local_usage_in_db(&db_path, cutoff_date, cutoff_mtime)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicU64, Ordering};

    static TEST_SEQ: AtomicU64 = AtomicU64::new(0);

    fn temp_test_dir(tag: &str) -> PathBuf {
        let seq = TEST_SEQ.fetch_add(1, Ordering::Relaxed);
        let dir = env::temp_dir().join(format!(
            "vibebar-zcode-test-{tag}-{}-{seq}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn create_test_zcode_db(path: &Path) -> Connection {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).unwrap();
        }
        let conn = Connection::open(path).unwrap();
        conn.execute_batch(
            "CREATE TABLE model_usage (
                id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                provider_id TEXT,
                model_id TEXT,
                status TEXT NOT NULL,
                started_at INTEGER NOT NULL,
                first_token_at INTEGER,
                completed_at INTEGER,
                duration_ms INTEGER,
                time_to_first_token_ms INTEGER,
                input_tokens INTEGER NOT NULL DEFAULT 0,
                output_tokens INTEGER NOT NULL DEFAULT 0,
                reasoning_tokens INTEGER NOT NULL DEFAULT 0,
                cache_creation_input_tokens INTEGER NOT NULL DEFAULT 0,
                cache_read_input_tokens INTEGER NOT NULL DEFAULT 0,
                provider_total_tokens INTEGER,
                computed_total_tokens INTEGER NOT NULL DEFAULT 0
            );",
        )
        .unwrap();
        conn
    }

    #[test]
    fn normalizes_cache_inclusive_glm_tokens_without_double_counting() {
        let norm = normalize_zcode_tokens(
            Some("account:zai-individual-coding-plan"),
            Some("GLM-5.4"),
            725_812,
            593,
            0,
            Some(0),
            725_184,
            Some(726_405),
            Some(726_405),
        )
        .unwrap();
        assert_eq!(norm.input_tokens, 628);
        assert_eq!(norm.cached_input_tokens, 725_184);
        assert_eq!(norm.output_tokens, 593);
        assert_eq!(norm.reasoning_tokens, 0);
        assert_eq!(norm.total_tokens, 726_405);
        assert_eq!(norm.cache_writes, Some(0));
    }

    #[test]
    fn normalizes_disjoint_anthropic_style_tokens_and_reasoning() {
        let norm = normalize_zcode_tokens(
            Some("anthropic"),
            Some("claude-opus-5-5"),
            100,
            200,
            50,
            Some(400),
            1_000,
            Some(1_750),
            Some(1_700),
        )
        .unwrap();
        assert_eq!(norm.input_tokens, 500);
        assert_eq!(norm.cached_input_tokens, 1_000);
        assert_eq!(norm.output_tokens, 200);
        assert_eq!(norm.reasoning_tokens, 50);
        assert_eq!(norm.total_tokens, 1_750);
        assert_eq!(norm.cache_writes, Some(400));

        // Ambiguous equal-total tie (both layouts sum to 2,500):
        // Anthropic/Claude must pick disjoint input (1,000 + 500 cached) + inclusive output (500 + 500 reasoning).
        let tied = normalize_zcode_tokens(
            Some("anthropic"),
            Some("claude-opus-5-5"),
            1_000,
            1_000,
            500,
            Some(0),
            500,
            Some(2_500),
            Some(2_500),
        )
        .unwrap();
        assert_eq!(tied.input_tokens, 1_000);
        assert_eq!(tied.cached_input_tokens, 500);
        assert_eq!(tied.output_tokens, 500);
        assert_eq!(tied.reasoning_tokens, 500);
        assert_eq!(tied.total_tokens, 2_500);
    }

    #[test]
    fn joint_resolution_avoids_cache_vs_disjoint_reasoning_cross_contamination() {
        // Cache-inclusive input (1000 includes 500 cache_read) + disjoint reasoning (600) -> 1800 total.
        let norm = normalize_zcode_tokens(
            Some("account:zai-individual-coding-plan"),
            Some("GLM-5.4"),
            1_000,
            200,
            600,
            Some(0),
            500,
            Some(1_800),
            None,
        )
        .unwrap();
        assert_eq!(norm.input_tokens, 500);
        assert_eq!(norm.cached_input_tokens, 500);
        assert_eq!(norm.output_tokens, 200);
        assert_eq!(norm.reasoning_tokens, 600);
        assert_eq!(norm.total_tokens, 1_800);

        // Reasoning-only interrupted turn (output=0, reasoning=500, no reference_total) must not drop reasoning.
        let norm2 = normalize_zcode_tokens(
            Some("account:zai-individual-coding-plan"),
            Some("GLM-5.4"),
            1_000,
            0,
            500,
            None,
            200,
            None,
            None,
        )
        .unwrap();
        assert_eq!(norm2.input_tokens, 800);
        assert_eq!(norm2.cached_input_tokens, 200);
        assert_eq!(norm2.output_tokens, 0);
        assert_eq!(norm2.reasoning_tokens, 500);
        assert_eq!(norm2.total_tokens, 1_500);
        assert_eq!(norm2.cache_writes, None);
    }

    #[cfg(unix)]
    #[test]
    fn multi_candidate_probe_falls_back_past_broken_first_binary() {
        use std::os::unix::fs::PermissionsExt;
        let dir = temp_test_dir("multi-cand");
        let first = dir.join("first");
        let second = dir.join("second");
        fs::create_dir_all(&first).unwrap();
        fs::create_dir_all(&second).unwrap();
        let broken = first.join("zcode");
        let working = second.join("zcode");
        fs::write(&broken, "#!/bin/sh\nexit 1\n").unwrap();
        fs::write(&working, "#!/bin/sh\necho '0.18.4'\n").unwrap();
        fs::set_permissions(&broken, fs::Permissions::from_mode(0o755)).unwrap();
        fs::set_permissions(&working, fs::Permissions::from_mode(0o755)).unwrap();

        let candidates = candidates_in_dirs([first.clone(), first, second]);
        assert_eq!(candidates, [broken.clone(), working.clone()]);
        let snap =
            fetch_zcode_quota_from_candidates(&candidates, false, false, Duration::from_secs(5))
                .unwrap();
        assert_eq!(snap.cli_version.as_deref(), Some("0.18.4"));
        assert_eq!(snap.agy_binary, working.to_string_lossy());
        assert_eq!(detected_candidate(&candidates, Some(&snap)), Some(working));
        assert_eq!(
            detect_provider_path(broken.to_str(), Some(&snap)),
            Some(broken)
        );
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn parses_model_usage_rows_strictly_readonly_without_creating_sidecars() {
        let dir = temp_test_dir("ro-parse");
        let db = db_path_under_home(&dir);
        let now_ms = Utc::now().timestamp_millis();
        {
            let conn = create_test_zcode_db(&db);
            conn.execute(
                "INSERT INTO model_usage VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17)",
                rusqlite::params![
                    "mu_1",
                    "sess_a",
                    "account:zai-individual-coding-plan",
                    "GLM-5.4",
                    "completed",
                    now_ms - 5_000,
                    now_ms - 4_000,
                    now_ms,
                    5_000i64,
                    1_000i64,
                    10_000i64,
                    500i64,
                    0i64,
                    0i64,
                    9_000i64,
                    10_500i64,
                    10_500i64,
                ],
            )
            .unwrap();
            // Zero-token error row should be skipped by token usage scan.
            conn.execute(
                "INSERT INTO model_usage VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17)",
                rusqlite::params![
                    "mu_err",
                    "sess_a",
                    "account:zai-individual-coding-plan",
                    "GLM-5.4",
                    "error",
                    now_ms - 2_000,
                    Option::<i64>::None,
                    now_ms - 1_000,
                    1_000i64,
                    Option::<i64>::None,
                    0i64,
                    0i64,
                    0i64,
                    0i64,
                    0i64,
                    0i64,
                    0i64,
                ],
            )
            .unwrap();
        }

        let cutoff = Local::now().date_naive() - chrono::Duration::days(7);
        let (sessions, rows) = scan_local_usage_in_db(&db, cutoff, SystemTime::UNIX_EPOCH);
        assert_eq!(sessions, 1);
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].model, "GLM-5.4");
        assert_eq!(rows[0].input_tokens, 1_000);
        assert_eq!(rows[0].cached_input_tokens, 9_000);
        assert_eq!(rows[0].output_tokens, 500);
        assert_eq!(rows[0].total_tokens, 10_500);

        // Verify zero sidecar files were created by the read-only scan.
        assert!(!sibling_path(&db, "-wal").exists());
        assert!(!sibling_path(&db, "-shm").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn skips_nonempty_wal_without_shm_sidecar() {
        let dir = temp_test_dir("wal-no-shm");
        let db = db_path_under_home(&dir);
        {
            let _conn = create_test_zcode_db(&db);
        }
        fs::write(sibling_path(&db, "-wal"), b"fake-wal-bytes").unwrap();
        let err = open_zcode_readonly(&db).unwrap_err();
        assert!(err.contains("-shm"));
        assert!(!sibling_path(&db, "-shm").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn db_only_mode_requires_a_readable_usage_schema() {
        let tmp = tempfile::tempdir().unwrap();
        let db = tmp.path().join("test.sqlite");
        fs::write(&db, b"not SQLite").unwrap();
        assert!(!has_usage_schema(&db));
        fs::remove_file(&db).unwrap();
        {
            let c = Connection::open(&db).unwrap();
            c.execute_batch("CREATE TABLE other (started_at INTEGER)")
                .unwrap();
            assert!(!has_usage_schema(&db));
            c.execute_batch("CREATE TABLE model_usage (started_at INTEGER)")
                .unwrap();
            assert!(!has_usage_schema(&db));
            c.execute_batch("ALTER TABLE model_usage ADD COLUMN input_tokens INTEGER")
                .unwrap();
        }
        assert!(has_usage_schema(&db));
        let probe = |custom| {
            fetch_zcode_quota_from_candidates(&[], custom, has_usage_schema(&db), Duration::ZERO)
        };
        assert!(probe(false).unwrap().agy_binary.is_empty());
        assert!(probe(true).is_err());
    }

    #[test]
    fn reads_live_wal_but_never_rebuilds_incomplete_sidecars() {
        let tmp = tempfile::tempdir().unwrap();
        let live = tmp.path().join("live.sqlite");
        let c = create_test_zcode_db(&live);
        c.execute_batch(
            "PRAGMA journal_mode=WAL;
             INSERT INTO model_usage (id, session_id, status, started_at, input_tokens)
             VALUES ('req', 's', 'completed', 1760000000000, 720);",
        )
        .unwrap();
        let cutoff = NaiveDate::from_ymd_opt(2025, 1, 1).unwrap();
        let wal = sibling_path(&live, "-wal");
        let before = fs::read(&wal).unwrap();
        assert!(!before.is_empty());
        let rows = parse_usage_rows(&live, cutoff).unwrap();
        assert_eq!(rows[0].total_tokens, 720);
        assert_eq!(fs::read(&wal).unwrap(), before);

        // Simulate a database copy with its WAL but no usable WAL index.
        let db = tmp.path().join("copy.sqlite");
        fs::copy(&live, &db).unwrap();
        fs::copy(&wal, sibling_path(&db, "-wal")).unwrap();
        let shm = sibling_path(&db, "-shm");
        #[cfg(unix)]
        {
            let alias = tmp.path().join("alias.sqlite");
            std::os::unix::fs::symlink(&db, &alias).unwrap();
            fs::write(sibling_path(&alias, "-shm"), vec![0u8; 32768]).unwrap();
            assert!(parse_usage_rows(&alias, cutoff).is_err());
            assert!(!shm.exists());
        }
        for size in [0, 512, 32769] {
            let bytes = vec![0u8; size];
            fs::write(&shm, &bytes).unwrap();
            assert!(parse_usage_rows(&db, cutoff).is_err());
            assert_eq!(fs::read(&shm).unwrap(), bytes);
        }
    }

    #[test]
    fn glm_namespaces_do_not_change_cache_or_reasoning_buckets() {
        for prefix in ["", "z-ai/", "zhipu/", "bigmodel/"] {
            let model = format!("{prefix}GLM-5.4");
            let norm = normalize_zcode_tokens(
                Some("anthropic"),
                Some(&model),
                1000,
                100,
                0,
                Some(0),
                900,
                None,
                Some(0),
            )
            .unwrap();
            assert_eq!((norm.input_tokens, norm.total_tokens), (100, 1100));
            let tied = normalize_zcode_tokens(
                Some("anthropic"),
                Some(&model),
                1000,
                1000,
                500,
                Some(0),
                500,
                Some(2500),
                None,
            )
            .unwrap();
            assert_eq!(
                (tied.input_tokens, tied.output_tokens, tied.reasoning_tokens),
                (500, 1000, 500)
            );
        }
    }

    #[test]
    fn custom_path_missing_returns_explicit_error() {
        let err = resolve_zcode_candidates(Some("/nonexistent/path/to/zcode")).unwrap_err();
        assert!(err.contains("Custom zcode path"));
    }

    #[test]
    fn encodes_windows_extended_drive_unc_and_unix_sqlite_uris_correctly() {
        let win_ext =
            encode_sqlite_immutable_ro_uri_str(r"\\?\C:\Users\demo\.zcode\cli\db\db.sqlite", true);
        let win_ext_unc =
            encode_sqlite_immutable_ro_uri_str(r"\\?\UNC\server\share\db.sqlite", true);
        let win_unc = encode_sqlite_immutable_ro_uri_str(r"\\server\share\db.sqlite", true);
        assert_eq!(
            win_ext,
            "file:///C:/Users/demo/.zcode/cli/db/db.sqlite?mode=ro&immutable=1"
        );
        assert_eq!(
            win_ext_unc,
            "file:////server/share/db.sqlite?mode=ro&immutable=1"
        );
        assert_eq!(
            win_unc,
            "file:////server/share/db.sqlite?mode=ro&immutable=1"
        );
        assert_eq!(
            encode_sqlite_immutable_ro_uri_str(r"C:\Users\demo\my db.sqlite", true),
            "file:///C:/Users/demo/my%20db.sqlite?mode=ro&immutable=1"
        );
        assert_eq!(
            encode_sqlite_immutable_ro_uri_str("/Users/demo/.zcode/cli/db/db.sqlite", false),
            "file:///Users/demo/.zcode/cli/db/db.sqlite?mode=ro&immutable=1"
        );

        // Verify against the actual bundled SQLite URI parser that empty-authority UNC URIs are
        // accepted (never failing with `invalid uri authority`).
        let flags = OpenFlags::SQLITE_OPEN_READ_ONLY
            | OpenFlags::SQLITE_OPEN_NO_MUTEX
            | OpenFlags::SQLITE_OPEN_URI;
        for uri in [&win_ext, &win_ext_unc, &win_unc] {
            if let Err(err) = Connection::open_with_flags(uri, flags) {
                let msg = err.to_string().to_ascii_lowercase();
                assert!(
                    !msg.contains("invalid uri authority"),
                    "SQLite rejected URI authority for {uri}: {msg}"
                );
            }
        }
    }

    #[test]
    fn resolves_official_zcode_db_env_precedence_and_refuses_credential_files() {
        let home = PathBuf::from("/tmp/fake-home");
        assert_eq!(
            resolve_db_path_from(
                Some("/a/custom.sqlite"),
                Some("/b/alias.sqlite"),
                Some(&home)
            ),
            Some(PathBuf::from("/a/custom.sqlite"))
        );
        assert_eq!(
            resolve_db_path_from(Some("  "), Some("/b/alias.sqlite"), Some(&home)),
            Some(PathBuf::from("/b/alias.sqlite"))
        );
        assert_eq!(
            resolve_db_path_from(None, None, Some(&home)),
            Some(PathBuf::from("/tmp/fake-home/.zcode/cli/db/db.sqlite"))
        );

        let dir = temp_test_dir("cred-guard");
        let cred = dir.join("credentials.json");
        fs::write(&cred, r#"{"secret":"never-read"}"#).unwrap();
        assert!(open_zcode_readonly(&cred).is_err());

        let non_sqlite = dir.join("not-a-db.sqlite");
        fs::write(&non_sqlite, b"plain text not sqlite").unwrap();
        assert!(open_zcode_readonly(&non_sqlite).is_err());

        #[cfg(unix)]
        {
            let link = dir.join("sneaky.sqlite");
            std::os::unix::fs::symlink(&cred, &link).unwrap();
            assert!(open_zcode_readonly(&link).is_err());
        }
        let _ = fs::remove_dir_all(&dir);
    }
}
