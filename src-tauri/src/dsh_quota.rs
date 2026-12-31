//! DeepSeek Harness. Only the unmodified official CLI queries the account.
//! Session analytics are independent of login and read legacy JSONL and segmented SQLite stores.
use crate::node_cli;
use crate::pty_quota::{AccountBalance, QuotaSnapshot};
use crate::storage::PROVIDER_DSH;
use crate::token_usage::{pretty_model_name, TokenTotals, UsageEvent};
use chrono::{DateTime, Local, NaiveDate, Utc};
use rusqlite::types::ValueRef;
use rusqlite::Connection;
use serde::Deserialize;
use std::collections::{HashMap, HashSet};
use std::fmt::Write as _;
use std::fs::{self, File};
use std::io::{self, BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant, SystemTime};

pub const LOCAL_SOURCE: &str = "official_dsh_cli_local";
const ACCOUNT_FILE: &str = ".credentials.yaml";
const MAX_DECODED_EVENT_BYTES: u64 = 16 * 1024 * 1024;
// Version 3 shared the JSONL stamp and could attribute forks to a later model.
pub(crate) const SQLITE_PARSER_VERSION: u32 = 4;

fn home() -> Option<PathBuf> {
    std::env::var("DSH_HOME")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .map(|s| crate::codebuddy_quota::expand_tilde(&s))
        .or_else(|| dirs::home_dir().map(|p| p.join(".dsh")))
}

pub fn sessions_dir() -> Option<PathBuf> {
    home().map(|p| p.join("sessions"))
}

pub fn sqlite_db_path(root: &Path) -> PathBuf {
    root.join(".segments").join("sessions.sqlite")
}

/// Mirror `@deepseek-ai/dsh-session-persistence-sqlite`'s `encodeSegment` so
/// SQLite `session_id` values map to the exact same key as JSONL session directories.
pub fn encode_segment(raw: &str) -> String {
    if raw == "." {
        return "~002E".to_string();
    }
    if raw == ".." {
        return "~002E~002E".to_string();
    }
    let mut out = String::with_capacity(raw.len());
    for unit in raw.encode_utf16() {
        if let Some(ch) = char::from_u32(unit as u32) {
            if ch.is_ascii_alphanumeric() || matches!(ch, '.' | '_' | '-') {
                out.push(ch);
                continue;
            }
        }
        let _ = write!(out, "~{unit:04X}");
    }
    out
}

/// Canonical session key for a JSONL file `<root>/<project>/<encoded_session_id>/session...`.
pub fn jsonl_session_key(path: &Path) -> String {
    path.parent()
        .and_then(|dir| dir.file_name())
        .and_then(|name| name.to_str())
        .filter(|s| !s.is_empty())
        .map(str::to_owned)
        .unwrap_or_else(|| path.to_string_lossy().into_owned())
}

pub fn find_dsh_binary(custom: Option<&str>) -> Result<PathBuf, String> {
    #[cfg(target_os = "macos")]
    if custom.is_none_or(|s| s.trim().is_empty()) {
        // Desktop ships a self-contained CLI even before the optional PATH link is installed.
        let bundled =
            Path::new("/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh");
        if crate::codebuddy_quota::is_executable_file(bundled) {
            return Ok(bundled.to_owned());
        }
    }
    node_cli::find_binary("dsh", custom)
}

// credentials-local can migrate a document or expire a login during startup.
// Its writeFileAtomic contract replaces the *directory entry* by rename.
// Link only the file into a private disposable home: lock, temporary file and
// replacement all stay there, even if the account service rejects the issuer.
// VibeBar never opens or copies the document. Never fall back to the real home.
fn link_account_file(home: &Path, dir: &Path) -> io::Result<()> {
    let source = std::path::absolute(home.join(ACCOUNT_FILE))?;
    let target = dir.join(ACCOUNT_FILE);
    match fs::metadata(&source) {
        Ok(meta) if meta.is_file() => {}
        Ok(_) => return Err(io::Error::other("Invalid Harness account file")),
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(()),
        Err(e) => return Err(e),
    }
    #[cfg(unix)]
    return std::os::unix::fs::symlink(source, target);
    #[cfg(windows)]
    // Creating a symlink can require Developer Mode. A same-volume file link
    // has the same atomic replacement semantics on NTFS.
    return std::os::windows::fs::symlink_file(&source, &target)
        .or_else(|_| fs::hard_link(source, target));
    #[cfg(not(any(unix, windows)))]
    Err(io::Error::other("Cannot isolate Harness account"))
}

// No built-in balance subcommand. Load only the official services and the
// one-shot getBalance consumer. The CLI defaults to the disposable DSH_HOME.
fn write_profile(dir: &Path, home: &Path, legacy: bool) -> io::Result<()> {
    link_account_file(home, dir)?;
    let profile = dir.join("profiles/vibebar");
    fs::create_dir_all(&profile)?;
    fs::write(
        profile.join("package.json"),
        r#"{"name":"vibebar","private":true,"dsh":{"profile":{"bundles":[]}}}"#,
    )?;
    let plugin = profile.join("balance.mjs");
    fs::write(&plugin, include_str!("dsh_balance.mjs"))?;
    let entry = serde_json::to_string(&plugin)?;
    let suffix = if legacy { "-platform" } else { "" };
    fs::write(
        profile.join("cordis.patch.yml"),
        format!(
            r#"- insert:
    - name: '@deepseek-ai/dsh-credentials-local'
      config:
        watch: false
    - name: '@deepseek-ai/dsh-authorization'
    - name: '@deepseek-ai/dsh-deepseek-account{suffix}'
    - name: {entry}
"#
        ),
    )
}

fn parse_balance(out: &str) -> Result<Option<AccountBalance>, String> {
    let failed = "DeepSeek Harness balance unavailable. Retry or update dsh.";
    let line = out
        .lines()
        .find_map(|l| l.strip_prefix("VIBEBAR_DSH="))
        .ok_or(failed)?;
    let value: serde_json::Value = serde_json::from_str(line).map_err(|_| failed)?;
    match value["status"].as_str() {
        Some("signed-out") => return Ok(None),
        Some("ready") => {}
        _ => return Err(failed.into()),
    }
    let balance: AccountBalance = serde_json::from_value(value).map_err(|_| failed)?;
    // The platform also returns ready for an account with no wallets yet.
    if !balance.recharge.iter().chain(&balance.bonus).all(|w| {
        matches!(w.currency.as_str(), "CNY" | "USD")
            && w.balance.len() <= 80
            && w.balance.parse::<f64>().is_ok_and(f64::is_finite)
    }) {
        return Err(failed.into());
    }
    Ok(Some(balance))
}

pub fn fetch_dsh_quota(custom: Option<&str>, timeout: Duration) -> Result<QuotaSnapshot, String> {
    let original = home().ok_or("Cannot locate DeepSeek Harness home.")?;
    fetch_from_home(custom, timeout, &original)
}

fn fetch_from_home(
    custom: Option<&str>,
    timeout: Duration,
    original: &Path,
) -> Result<QuotaSnapshot, String> {
    let mut snapshot = QuotaSnapshot {
        provider: PROVIDER_DSH.into(),
        source: LOCAL_SOURCE.into(),
        agy_binary: String::new(),
        cli_version: None,
        account: None,
        balance: None,
        plan: None,
        fetched_at: Utc::now().to_rfc3339(),
        anonymous_since: None,
        cached: false,
        groups: vec![],
    };
    let binary = match find_dsh_binary(custom) {
        Ok(path) => path,
        Err(_) if custom.is_none() && original.join("sessions").is_dir() => return Ok(snapshot),
        Err(e) => return Err(e),
    };
    let mut builder = tempfile::Builder::new();
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        builder.permissions(fs::Permissions::from_mode(0o700));
    }
    let temp = builder
        .prefix("vibebar-dsh-")
        .tempdir()
        .map_err(|e| e.to_string())?;
    let proxy = crate::cli_proxy::resolve_cli_proxy_plan();
    let start = Instant::now();
    let run = |args: &[&str], version: &str, limit: Duration| {
        node_cli::run("dsh", &binary, args, limit, &proxy, |cmd| {
            cmd.current_dir(temp.path())
                .env("DSH_HOME", temp.path())
                .env("VIBEBAR_DSH_VERSION", version);
        })
    };
    let (code, stdout, _) = run(&["--version"], "", timeout.min(Duration::from_secs(5)))?;
    let version = stdout.trim().trim_start_matches('v');
    if code != 0 || semver::Version::parse(version).is_err() {
        return Err("Cannot identify the official DeepSeek Harness CLI (dsh).".into());
    }
    write_profile(temp.path(), original, version.starts_with("0.1."))
        .map_err(|_| "Cannot isolate the DeepSeek Harness account for balance lookup.")?;
    let (code, out, _) = run(
        &["--profile", "vibebar"],
        version,
        timeout.saturating_sub(start.elapsed()),
    )?;
    if code != 0 {
        return Err("DeepSeek Harness account service unavailable. Check your dsh version.".into());
    }
    snapshot.cli_version = Some(version.to_owned());
    snapshot.agy_binary = binary.to_string_lossy().into_owned();
    snapshot.balance = parse_balance(&out)?;
    if snapshot.balance.is_some() {
        snapshot.source = "official_dsh_cli".into();
        snapshot.plan = Some("API Balance".into());
    }
    snapshot.fetched_at = Utc::now().to_rfc3339();
    Ok(snapshot)
}

fn generation(name: &str) -> Option<u32> {
    let base = name
        .strip_suffix(".zstd")
        .unwrap_or(name)
        .strip_suffix(".jsonl")?;
    if base == "session" {
        return Some(0);
    }
    let n = base.strip_prefix("session.v")?;
    if n.starts_with('0') || !n.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    n.parse().ok()
}

fn directories(root: &Path) -> impl Iterator<Item = PathBuf> {
    fs::read_dir(root)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()))
        .map(|e| e.path())
}

/// One current artifact per project/session. Migration keeps older generations
/// beside it. Select the highest canonical generation *before* filtering on mtime.
pub fn candidates(root: &Path, cutoff: SystemTime) -> Vec<PathBuf> {
    let mut paths = Vec::new();
    for project in directories(root) {
        for dir in directories(&project) {
            let newest = fs::read_dir(dir)
                .into_iter()
                .flatten()
                .flatten()
                .filter_map(|e| {
                    let version = generation(e.file_name().to_str()?)?;
                    e.file_type().ok()?.is_file().then(|| (version, e.path()))
                })
                .max();
            if let Some((_, path)) = newest {
                if fs::metadata(&path)
                    .and_then(|m| m.modified())
                    .is_ok_and(|t| t >= cutoff)
                {
                    paths.push(path);
                }
            }
        }
    }
    paths.sort_unstable();
    paths
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Sample {
    input_tokens: u64,
    output_tokens: u64,
    total_tokens: Option<u64>,
    cache_read_tokens: Option<u64>,
    cache_write_tokens: Option<u64>,
    #[serde(default)]
    reasoning_tokens: u64,
}

impl Sample {
    fn totals(&self) -> Option<TokenTotals> {
        // DSH token-meter uses disjoint prompt buckets. Reasoning is already
        // included in outputTokens. VibeBar reports it in its own bucket.
        let input_tokens = self
            .input_tokens
            .checked_add(self.cache_write_tokens.unwrap_or(0))?;
        let cached_input_tokens = self.cache_read_tokens.unwrap_or(0);
        let known = input_tokens
            .checked_add(cached_input_tokens)?
            .checked_add(self.output_tokens)?;
        // Harness allows a precise total with incomplete cache details. Keep
        // that total without inventing a cache hit or write for the difference.
        let total_tokens = self.total_tokens.unwrap_or(known);
        if !(1..=1_000_000_000).contains(&total_tokens)
            || total_tokens < known
            || (self.cache_read_tokens.is_some()
                && self.cache_write_tokens.is_some()
                && total_tokens != known)
        {
            return None;
        }
        Some(TokenTotals {
            input_tokens,
            cached_input_tokens,
            output_tokens: self.output_tokens.checked_sub(self.reasoning_tokens)?,
            reasoning_tokens: self.reasoning_tokens,
            total_tokens,
            turns: 1,
        })
    }
}

// Deserialize metadata only. Text, reasoning, tool arguments and results never
// enter the index or IPC payload.
#[derive(Default, Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct Data {
    model: Option<String>,
    compaction_id: Option<String>,
    llm_stream_call: Option<bool>,
    inherited: bool,
    message: Option<Message>,
    usage: Option<Sample>,
    stream: Vec<StreamRecord>,
    turn: Option<u64>,
    step: Option<u64>,
}

#[derive(Deserialize)]
struct Message {
    id: Option<String>,
    source: Option<Route>,
}

#[derive(Deserialize)]
struct Route {
    model: Option<String>,
}

#[derive(Deserialize)]
struct StreamRecord {
    chunk: Option<Chunk>,
}

#[derive(Deserialize)]
struct Chunk {
    #[serde(rename = "type")]
    kind: String,
    usage: Option<Sample>,
}

#[derive(Deserialize)]
struct Event {
    #[serde(rename = "type")]
    kind: String,
    time: i64,
    seq: Option<u64>,
    data: Data,
}

#[derive(Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LegacyHeader {
    seed_length: Option<u64>,
}

pub struct Turn {
    pub id: String,
    pub cache_writes: Option<u64>,
    pub has_cache_read: bool,
    pub ts_ms: i64,
    pub start_ms: Option<i64>,
    pub event: UsageEvent,
}

#[derive(Default)]
pub struct ParsedSession {
    pub turns: Vec<Turn>,
    // Keep inherited requests for cross-file deduplication when the parent
    // has been removed. Only local activity counts towards active sessions.
    inherited_count: usize,
}

impl ParsedSession {
    pub fn latest_own_date(&self) -> Option<NaiveDate> {
        self.turns
            .iter()
            .skip(self.inherited_count)
            .map(|t| t.event.local_date)
            .max()
    }
}

pub fn parse_file(path: &Path) -> ParsedSession {
    try_parse_file(path).unwrap_or_default()
}

pub(crate) fn try_parse_file(path: &Path) -> io::Result<ParsedSession> {
    let file = File::open(path)?;
    if path.extension().is_some_and(|ext| ext == "zstd") {
        let reader = zstd::stream::read::Decoder::new(file)?;
        parse_session(BufReader::new(reader))
    } else {
        parse_session(BufReader::new(file))
    }
}

#[cfg(test)]
fn parse(reader: impl BufRead) -> ParsedSession {
    parse_session(reader).unwrap()
}

#[derive(Default)]
struct EventFold {
    turns: Vec<(u64, Turn)>,
    model: String,
    last: Option<((u64, u64), usize)>,
    step_start: Option<((u64, u64), i64)>,
    inherited_count: usize,
}

impl EventFold {
    fn with_model(model: String) -> Self {
        Self {
            model,
            ..Self::default()
        }
    }

    fn push(
        &mut self,
        kind: &str,
        time: i64,
        seq: Option<u64>,
        data: Data,
        legacy_cut: Option<u64>,
    ) {
        let slot = data.turn.zip(data.step);
        match kind {
            "request/context" => {
                self.model = data.model.unwrap_or_default();
                return;
            }
            "step/start" => {
                self.step_start = slot.map(|key| (key, time));
                return;
            }
            "llm/retry-started" => {
                // A step may span several attempts and retry delays. Never
                // present that whole interval as the final request latency.
                self.step_start = None;
                if self.last.map(|(key, _)| key) == slot {
                    self.last = None;
                }
                return;
            }
            "session/end-seed" => {
                if data.inherited {
                    self.inherited_count = self.turns.len();
                }
                self.last = None;
                self.step_start = None;
                return;
            }
            // Older logs can omit both llmStreamCall and compactionId. Only
            // actual usage qualifies, never shadowedTokenCount or text length.
            "compaction/summary" if data.llm_stream_call != Some(false) && data.usage.is_some() => {
            }
            "assistant/message" | "assistant/attempt" => {}
            _ => return,
        }
        let summary = kind == "compaction/summary";
        // Match DSH token-meter's usage-projection: an `assistant/attempt` whose
        // stream reached a `finish` chunk closes the replacement slot so a later
        // attempt/message in the same (turn, step) adds rather than overwrites.
        let finished_attempt = kind == "assistant/attempt"
            && data
                .stream
                .iter()
                .filter_map(|r| r.chunk.as_ref())
                .any(|c| c.kind == "finish");
        let sample = data.usage.or_else(|| {
            data.stream
                .into_iter()
                .rev()
                .filter_map(|r| r.chunk)
                .find(|c| c.kind == "usage")?
                .usage
        });
        let Some(sample) = sample else {
            return;
        };
        let Some(totals) = sample.totals() else {
            return;
        };
        let Some(date) = DateTime::from_timestamp_millis(time) else {
            return;
        };
        let route = data
            .message
            .as_ref()
            .and_then(|m| m.source.as_ref())
            .and_then(|s| s.model.as_deref())
            .or(data.model.as_deref())
            .filter(|s| !s.is_empty())
            .unwrap_or(&self.model);
        let route = pretty_model_name(if route.is_empty() {
            "dsh-unknown"
        } else {
            route
        });
        let id = if summary {
            data.compaction_id
                .filter(|id| !id.is_empty())
                .map(|id| format!("summary:{id}"))
                .unwrap_or_else(|| format!("summary:{time}:{route}:{}", totals.total_tokens))
        } else {
            data.message
                .and_then(|m| m.id)
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| {
                    format!("attempt:{time}:{slot:?}:{route}:{}", totals.total_tokens)
                })
        };
        let turn = Turn {
            id,
            // A reported total is checked against the buckets again before pricing.
            // Otherwise keep the write count only if the read split is also known.
            cache_writes: (sample.total_tokens.is_some()
                || (sample.cache_read_tokens.is_some() && sample.cache_write_tokens.is_some()))
            .then_some(sample.cache_write_tokens.unwrap_or(0)),
            has_cache_read: sample.cache_read_tokens.is_some(),
            ts_ms: time,
            start_ms: self
                .step_start
                .filter(|(key, _)| !summary && Some(*key) == slot)
                .map(|(_, start)| start),
            event: UsageEvent {
                local_date: date.with_timezone(&Local).date_naive(),
                source: PROVIDER_DSH,
                model: route,
                totals,
            },
        };
        let seq_val = seq.unwrap_or(0);
        // A summary is a separate model call. It cannot close or replace
        // the assistant's pending attempt, even in the middle of a retry.
        if !summary {
            if let Some((key, i)) = self.last {
                if Some(key) == slot {
                    self.turns[i] = (seq_val, turn);
                    if finished_attempt {
                        self.last = None;
                    }
                    return;
                }
            }
            self.last = if finished_attempt {
                None
            } else {
                slot.map(|key| (key, self.turns.len()))
            };
        }
        self.turns.push((seq_val, turn));
        if seq.zip(legacy_cut).is_some_and(|(n, cut)| n < cut) {
            self.inherited_count = self.turns.len();
        }
    }
}

fn parse_session(mut reader: impl BufRead) -> io::Result<ParsedSession> {
    let mut line = Vec::new();
    let mut fold = EventFold::default();
    let mut legacy_cut = None;
    let mut first_line = true;
    loop {
        line.clear();
        match reader
            .by_ref()
            .take(MAX_DECODED_EVENT_BYTES)
            .read_until(b'\n', &mut line)?
        {
            0 => break,
            n if n as u64 == MAX_DECODED_EVENT_BYTES && !line.ends_with(b"\n") => {
                reader.skip_until(b'\n')?;
                continue;
            }
            _ => {}
        }
        if first_line {
            first_line = false;
            // Older formats put the inherited event count in the header.
            legacy_cut = serde_json::from_slice::<LegacyHeader>(&line)
                .ok()
                .and_then(|h| h.seed_length);
        }
        // Skip the many legacy streaming rows and tool payloads cheaply.
        const TYPE_PREFIX: &[u8] = br#"{"type":""#;
        if line.starts_with(TYPE_PREFIX)
            && ![
                b"assistant/message".as_slice(),
                b"assistant/attempt",
                b"compaction/summary",
                b"session/end-seed",
                b"request/context",
                b"step/start",
                b"llm/retry-started",
            ]
            .iter()
            .any(|k| line[TYPE_PREFIX.len()..].starts_with(k))
        {
            continue;
        }
        let Ok(Event {
            kind,
            time,
            seq,
            data,
        }) = serde_json::from_slice::<Event>(&line)
        else {
            continue;
        };
        fold.push(&kind, time, seq, data, legacy_cut);
    }
    Ok(ParsedSession {
        turns: fold.turns.into_iter().map(|(_, t)| t).collect(),
        inherited_count: fold.inherited_count,
    })
}

#[derive(Default)]
pub struct SqliteScanResult {
    /// Active sessions in SQLite with their latest own (non-inherited) usage date.
    pub session_dates: Vec<(String, NaiveDate)>,
    /// Deduplicated turns across all stored segments (shared fork prefixes stored once).
    pub turns: Vec<Turn>,
}

fn sqlite_table_exists(conn: &Connection, name: &str) -> bool {
    conn.query_row(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?1 LIMIT 1",
        [name],
        |_| Ok(()),
    )
    .is_ok()
}

fn decode_sqlite_event_data(codec: i64, value: ValueRef<'_>) -> Option<Data> {
    match (codec, value) {
        (0, ValueRef::Text(bytes)) if bytes.len() as u64 <= MAX_DECODED_EVENT_BYTES => {
            serde_json::from_slice::<Data>(bytes).ok()
        }
        (1, ValueRef::Blob(bytes)) => {
            let decoder = zstd::stream::read::Decoder::new(bytes).ok()?;
            let mut decoded = Vec::new();
            decoder
                .take(MAX_DECODED_EVENT_BYTES + 1)
                .read_to_end(&mut decoded)
                .ok()?;
            if decoded.len() as u64 > MAX_DECODED_EVENT_BYTES {
                return None;
            }
            serde_json::from_slice::<Data>(&decoded).ok()
        }
        _ => None,
    }
}

/// Read DSH 0.4+ SQLite session persistence (`<sessions_dir>/.segments/sessions.sqlite`)
/// strictly read-only. Counts each stored segment event once (forked sessions share parent
/// segments via `segment_paths`), falls back to the `llm_calls` derived table for
/// cold-archived segments (`codec = 254`), and computes per-session own-activity dates
/// excluding inherited fork prefixes.
pub fn try_scan_sqlite(
    db_path: &Path,
    min_local_date: Option<NaiveDate>,
) -> Result<SqliteScanResult, String> {
    if !db_path.is_file() {
        return Ok(SqliteScanResult::default());
    }
    crate::opencode_quota::with_opencode_readonly_retry(db_path, |conn| {
        // Keep the session paths and events on the same snapshot during live writes.
        let snapshot = conn.unchecked_transaction().map_err(|e| e.to_string())?;
        let conn = &snapshot;
        if !sqlite_table_exists(conn, "sessions")
            || !sqlite_table_exists(conn, "segments")
            || !sqlite_table_exists(conn, "segment_paths")
            || !sqlite_table_exists(conn, "events")
        {
            return Err("Incomplete DSH session schema".to_owned());
        }

        let mut paths_by_head: HashMap<i64, Vec<(i64, u64)>> = HashMap::new();
        {
            let mut stmt = conn
                .prepare("SELECT segment_id, member_id, end_seq FROM segment_paths")
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map([], |row| {
                    Ok((
                        row.get::<_, i64>(0)?,
                        row.get::<_, i64>(1)?,
                        row.get::<_, i64>(2)?,
                    ))
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                let (head_seg, member_id, end_seq_raw) = row.map_err(|e| e.to_string())?;
                if let Ok(end_seq) = u64::try_from(end_seq_raw) {
                    paths_by_head
                        .entry(head_seg)
                        .or_default()
                        .push((member_id, end_seq));
                }
            }
        }

        // Contexts are ordered by segment sequence, not wall-clock time.
        let mut segment_contexts: HashMap<i64, Vec<(u64, String)>> = HashMap::new();
        let mut segment_turn_dates: HashMap<i64, Vec<(u64, NaiveDate)>> = HashMap::new();
        let mut cold_keys: HashSet<(i64, u64)> = HashSet::new();
        let mut all_turns: Vec<Turn> = Vec::new();

        {
            let mut stmt = conn
                .prepare(
                    "SELECT segment_id, seq, type, time, codec, data \
                     FROM events \
                     WHERE type IN ( \
                       'request/context', \
                       'step/start', \
                       'llm/retry-started', \
                       'assistant/attempt', \
                       'assistant/message', \
                       'compaction/summary' \
                     ) \
                     ORDER BY segment_id ASC, seq ASC",
                )
                .map_err(|e| e.to_string())?;
            let mut rows = stmt.query([]).map_err(|e| e.to_string())?;
            let mut current_seg: Option<i64> = None;
            let mut fold = EventFold::default();

            let flush_segment = |seg_id: i64,
                                 fold: EventFold,
                                 segment_turn_dates: &mut HashMap<i64, Vec<(u64, NaiveDate)>>,
                                 all_turns: &mut Vec<Turn>| {
                if !fold.turns.is_empty() {
                    let dates = segment_turn_dates.entry(seg_id).or_default();
                    for (seq, turn) in fold.turns {
                        dates.push((seq, turn.event.local_date));
                        all_turns.push(turn);
                    }
                }
            };

            while let Some(row) = rows.next().map_err(|e| e.to_string())? {
                let seg_id: i64 = row.get(0).map_err(|e| e.to_string())?;
                let seq_raw: i64 = row.get(1).map_err(|e| e.to_string())?;
                let Ok(seq) = u64::try_from(seq_raw) else {
                    continue;
                };
                let kind: String = row.get(2).map_err(|e| e.to_string())?;
                let time: i64 = row.get(3).map_err(|e| e.to_string())?;
                let codec: i64 = row.get(4).map_err(|e| e.to_string())?;

                if current_seg != Some(seg_id) {
                    if let Some(prev) = current_seg.replace(seg_id) {
                        flush_segment(
                            prev,
                            std::mem::take(&mut fold),
                            &mut segment_turn_dates,
                            &mut all_turns,
                        );
                    }
                    // DSH assigns ancestor segment IDs before their descendants.
                    // Use the materialized path's exclusive end_seq, not the
                    // parent's final context (which may be newer than the fork).
                    // One binary search per visible ancestor also handles nested
                    // and empty-prefix forks without replaying inherited events.
                    let inherited_model = paths_by_head
                        .get(&seg_id)
                        .into_iter()
                        .flatten()
                        .filter(|(member, _)| *member != seg_id)
                        .filter_map(|(member, end_seq)| {
                            let contexts = segment_contexts.get(member)?;
                            let end = contexts.partition_point(|(seq, _)| seq < end_seq);
                            end.checked_sub(1).map(|i| &contexts[i])
                        })
                        .max_by_key(|(seq, _)| *seq)
                        .map(|(_, model)| model.clone())
                        .unwrap_or_default();
                    fold = EventFold::with_model(inherited_model);
                }

                if codec == 254 {
                    if matches!(kind.as_str(), "assistant/message" | "compaction/summary") {
                        cold_keys.insert((seg_id, seq));
                    }
                    if kind == "request/context" {
                        // Archived context is unavailable; do not guess across the gap.
                        segment_contexts
                            .entry(seg_id)
                            .or_default()
                            .push((seq, String::new()));
                        fold.model.clear();
                    }
                    continue;
                }
                let data_ref = row.get_ref(5).map_err(|e| e.to_string())?;
                let data = decode_sqlite_event_data(codec, data_ref);
                if kind == "request/context" {
                    // An unreadable value is a known context change, not permission
                    // to inherit a stale model from before it.
                    let model = data
                        .as_ref()
                        .and_then(|d| d.model.clone())
                        .unwrap_or_default();
                    segment_contexts
                        .entry(seg_id)
                        .or_default()
                        .push((seq, model));
                    if data.is_none() {
                        fold.model.clear();
                    }
                }
                let Some(data) = data else {
                    continue;
                };
                fold.push(&kind, time, Some(seq), data, None);
            }
            if let Some(prev) = current_seg {
                flush_segment(
                    prev,
                    fold,
                    &mut segment_turn_dates,
                    &mut all_turns,
                );
            }
        }

        // Cold-archived segments (idle > 30 days) clear inline `events.data` (codec = 254)
        // while keeping their derived `llm_calls` rows in SQLite.
        if !cold_keys.is_empty() && sqlite_table_exists(conn, "llm_calls") {
            let mut stmt = conn
                .prepare(
                    "SELECT segment_id, seq, time, model, \
                            input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, reasoning_tokens \
                     FROM llm_calls",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map([], |row| {
                    Ok((
                        row.get::<_, i64>(0)?,
                        row.get::<_, i64>(1)?,
                        row.get::<_, i64>(2)?,
                        row.get::<_, String>(3)?,
                        row.get::<_, i64>(4)?,
                        row.get::<_, i64>(5)?,
                        row.get::<_, Option<i64>>(6)?,
                        row.get::<_, Option<i64>>(7)?,
                        row.get::<_, Option<i64>>(8)?,
                    ))
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                let (
                    seg_id,
                    seq_raw,
                    time,
                    model,
                    input_raw,
                    output_raw,
                    cache_read_raw,
                    cache_write_raw,
                    reasoning_raw,
                ) = row.map_err(|e| e.to_string())?;
                let Ok(seq) = u64::try_from(seq_raw) else {
                    continue;
                };
                if !cold_keys.contains(&(seg_id, seq)) {
                    continue;
                }
                let (Ok(input_tokens), Ok(output_tokens)) =
                    (u64::try_from(input_raw), u64::try_from(output_raw))
                else {
                    continue;
                };
                let cache_read_tokens = cache_read_raw.and_then(|v| u64::try_from(v).ok());
                let cache_write_tokens = cache_write_raw.and_then(|v| u64::try_from(v).ok());
                let reasoning_tokens = reasoning_raw
                    .and_then(|v| u64::try_from(v).ok())
                    .unwrap_or(0);
                let sample = Sample {
                    input_tokens,
                    output_tokens,
                    total_tokens: None,
                    cache_read_tokens,
                    cache_write_tokens,
                    reasoning_tokens,
                };
                let Some(totals) = sample.totals() else {
                    continue;
                };
                let Some(date) = DateTime::from_timestamp_millis(time) else {
                    continue;
                };
                let local_date = date.with_timezone(&Local).date_naive();
                let route = pretty_model_name(if model.is_empty() {
                    "dsh-unknown"
                } else {
                    &model
                });
                segment_turn_dates
                    .entry(seg_id)
                    .or_default()
                    .push((seq, local_date));
                all_turns.push(Turn {
                    id: format!("sqlite:{seg_id}:{seq}"),
                    cache_writes: (sample.cache_read_tokens.is_some()
                        && sample.cache_write_tokens.is_some())
                    .then_some(sample.cache_write_tokens.unwrap_or(0)),
                    has_cache_read: sample.cache_read_tokens.is_some(),
                    ts_ms: time,
                    start_ms: None,
                    event: UsageEvent {
                        local_date,
                        source: PROVIDER_DSH,
                        model: route,
                        totals,
                    },
                });
            }
        }

        let mut session_dates = Vec::new();
        {
            let mut stmt = conn
                .prepare("SELECT session_id, head_segment_id, inherited_count FROM sessions")
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map([], |row| {
                    Ok((
                        row.get::<_, String>(0)?,
                        row.get::<_, i64>(1)?,
                        row.get::<_, i64>(2)?,
                    ))
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                let (session_id, head_seg, inherited_raw) = row.map_err(|e| e.to_string())?;
                let Ok(inherited_count) = u64::try_from(inherited_raw) else {
                    continue;
                };
                let mut latest_own: Option<NaiveDate> = None;
                if let Some(members) = paths_by_head.get(&head_seg) {
                    for &(member_id, end_seq) in members {
                        if let Some(dates) = segment_turn_dates.get(&member_id) {
                            for &(seq, local_date) in dates {
                                if seq >= inherited_count && seq < end_seq {
                                    latest_own =
                                        Some(latest_own.map_or(local_date, |d| d.max(local_date)));
                                }
                            }
                        }
                    }
                }
                if let Some(d) = latest_own {
                    if min_local_date.is_none_or(|cutoff| d >= cutoff) {
                        session_dates.push((session_id, d));
                    }
                }
            }
        }

        if let Some(cutoff) = min_local_date {
            all_turns.retain(|t| t.event.local_date >= cutoff);
        }

        Ok(SqliteScanResult {
            session_dates,
            turns: all_turns,
        })
    })
}

pub fn scan_local_usage(cutoff_date: NaiveDate, cutoff: SystemTime) -> (u64, Vec<UsageEvent>) {
    let Some(root) = sessions_dir() else {
        return (0, vec![]);
    };
    scan_sessions(&root, cutoff_date, cutoff)
}

fn scan_sessions(
    root: &Path,
    cutoff_date: NaiveDate,
    cutoff: SystemTime,
) -> (u64, Vec<UsageEvent>) {
    let mut seen_turns = HashSet::new();
    let mut seen_sessions = HashSet::new();
    let mut events = Vec::new();

    let db_path = sqlite_db_path(root);
    if let Ok(sqlite) = try_scan_sqlite(&db_path, Some(cutoff_date)) {
        for (session_id, d) in sqlite.session_dates {
            if d >= cutoff_date {
                seen_sessions.insert(encode_segment(&session_id));
            }
        }
        for turn in sqlite.turns {
            if turn.event.local_date >= cutoff_date && seen_turns.insert(turn.id) {
                events.push(turn.event);
            }
        }
    }

    for path in candidates(root, cutoff) {
        let session = parse_file(&path);
        if session.latest_own_date().is_some_and(|d| d >= cutoff_date) {
            seen_sessions.insert(jsonl_session_key(&path));
        }
        for turn in session.turns {
            if turn.event.local_date >= cutoff_date && seen_turns.insert(turn.id) {
                events.push(turn.event);
            }
        }
    }
    (seen_sessions.len() as u64, events)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn account_replacement_stays_inside_the_probe_home() {
        let original = tempfile::tempdir().unwrap();
        let probe = tempfile::tempdir().unwrap();
        let source = original.path().join(ACCOUNT_FILE);
        fs::write(&source, "fixture").unwrap();
        write_profile(probe.path(), original.path(), false).unwrap();
        let isolated = probe.path().join(ACCOUNT_FILE);
        assert!(isolated.is_file());
        let config =
            fs::read_to_string(probe.path().join("profiles/vibebar/cordis.patch.yml")).unwrap();
        assert!(!config.contains("dshHome") && !config.contains("VIBEBAR_DSH_HOME"));

        // Model the official CLI's atomic replacement on issuer mismatch.
        let next = probe.path().join("next");
        fs::write(&next, "signed out").unwrap();
        fs::rename(next, isolated).unwrap();
        assert_eq!(fs::read_to_string(source).unwrap(), "fixture");
    }

    #[test]
    #[ignore = "requires an installed official dsh, uses a disposable synthetic login"]
    fn live_dsh_private_issuer_preserves_original_login() {
        let original = tempfile::tempdir().unwrap();
        let path = original.path().join(ACCOUNT_FILE);
        let fixture = "version: 1\nrecords:\n  deepseek-account-platform/default:\n    kind: grant\n    payload:\n      version: 1\n      token: fixture-only\n      issuer: https://review.invalid\n";
        fs::write(&path, fixture).unwrap();
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            fs::set_permissions(&path, fs::Permissions::from_mode(0o600)).unwrap();
        }
        let snap = fetch_from_home(None, Duration::from_secs(22), original.path()).unwrap();
        assert_eq!(snap.source, LOCAL_SOURCE);
        assert!(snap.balance.is_none());
        assert_eq!(fs::read_to_string(path).unwrap(), fixture);
        assert_eq!(fs::read_dir(original.path()).unwrap().count(), 1);
    }

    #[test]
    fn uses_exact_total_with_incomplete_cache_details_and_rejects_contradictions() {
        let session = parse(concat!(
            r#"{"type":"assistant/message","time":1000,"data":{"turn":1,"step":1,"usage":{"inputTokens":100,"outputTokens":20,"totalTokens":175,"cacheReadTokens":50,"cacheWriteTokens":5,"reasoningTokens":2}}}"#, "\n",
            r#"{"type":"assistant/message","time":1100,"data":{"turn":1,"step":2,"usage":{"inputTokens":100,"outputTokens":20,"totalTokens":170}}}"#, "\n",
            r#"{"type":"assistant/message","time":1200,"data":{"usage":{"inputTokens":100,"outputTokens":20,"totalTokens":119}}}"#, "\n",
            r#"{"type":"assistant/message","time":1300,"data":{"usage":{"inputTokens":100,"outputTokens":20,"totalTokens":171,"cacheReadTokens":50,"cacheWriteTokens":0}}}"#,
        ).as_bytes());
        assert_eq!(session.turns.len(), 2);
        let mut totals = TokenTotals::default();
        for t in session.turns {
            totals.add(&t.event.totals);
        }
        assert_eq!(totals.total_tokens, 345);
        assert_eq!(totals.cached_input_tokens, 50);
        assert_eq!(totals.input_tokens, 205);
    }

    #[test]
    fn summary_is_independent_of_assistant_settlement_and_shadow_estimates() {
        let session = parse(concat!(
            r#"{"type":"step/start","time":500,"data":{"turn":1,"step":1}}"#, "\n",
            r#"{"type":"assistant/attempt","time":700,"data":{"turn":1,"step":1,"usage":{"inputTokens":15,"outputTokens":5}}}"#, "\n",
            r#"{"type":"compaction/summary","time":800,"data":{"llmStreamCall":true,"compactionId":"sum-1","model":"summary-model","usage":{"inputTokens":80000,"outputTokens":500},"shadowedTokenCount":66000}}"#, "\n",
            r#"{"type":"compaction/summary","time":900,"data":{"compactionId":"sum-2","shadowedTokenCount":70000}}"#, "\n",
            r#"{"type":"assistant/message","time":1000,"data":{"turn":1,"step":1,"usage":{"inputTokens":155,"outputTokens":20}}}"#,
        ).as_bytes());
        assert_eq!(session.turns.len(), 2);
        assert_eq!(session.turns[0].event.totals.total_tokens, 175);
        assert_eq!(session.turns[0].start_ms, Some(500));
        let summary = &session.turns[1];
        assert_eq!(summary.event.totals.total_tokens, 80500);
        assert_eq!(summary.id, "summary:sum-1");
        assert_eq!(summary.event.model, "summary-model");
        assert_eq!(summary.start_ms, None);
    }

    #[test]
    fn legacy_seed_and_nested_forks_do_not_create_local_activity() {
        let row = r#"{"type":"assistant/message","seq":1,"time":1000,"data":{"message":{"id":"inherited"},"usage":{"inputTokens":15,"outputTokens":5}}}"#;
        let marker = r#"{"type":"session/end-seed","time":2000,"data":{"inherited":true}}"#;
        let legacy = parse(format!("{{\"type\":\"session\",\"seedLength\":2}}\n{row}").as_bytes());
        assert_eq!(legacy.latest_own_date(), None);
        assert_eq!(legacy.turns.len(), 1);
        let nested = parse(format!("{row}\n{marker}\n{row}\n{marker}").as_bytes());
        assert_eq!(nested.latest_own_date(), None);
        assert_eq!(nested.turns.len(), 2);
    }

    #[test]
    fn direct_and_indexed_scans_count_forks_independently_of_directory_order() {
        use crate::token_index::{ScanRoots, TokenIndexManager};
        let time = Utc::now().timestamp_millis() - 1000;
        let shared = serde_json::json!({
            "type": "assistant/message", "time": time,
            "data": {"message":{"id":"shared"}, "usage":{"inputTokens":80,"outputTokens":20}}
        });
        let marker = serde_json::json!({
            "type":"session/end-seed","time":time,"data":{"inherited":true}
        });
        let own = serde_json::json!({
            "type":"assistant/message","time":time,
            "data":{"message":{"id":"fork"}, "usage":{"inputTokens":80,"outputTokens":20}}
        });
        for (parent, child) in [("a", "b"), ("b", "a")] {
            let home = tempfile::tempdir().unwrap();
            let root = home.path().join(".dsh/sessions");
            for (id, log) in [
                (parent, format!("{shared}\n")),
                (child, format!("{shared}\n{marker}\n{own}\n")),
                ("seed-only", format!("{shared}\n{marker}\n")),
            ] {
                let dir = root.join("project").join(id);
                fs::create_dir_all(&dir).unwrap();
                fs::write(dir.join("session.v4.jsonl"), log).unwrap();
            }
            let (count, events) = scan_sessions(&root, NaiveDate::MIN, SystemTime::UNIX_EPOCH);
            assert_eq!((count, events.len()), (2, 2));
            let index = TokenIndexManager::with_config(
                home.path().join("index.zst"),
                Some(ScanRoots::under_home(home.path())),
                Duration::ZERO,
            );
            let (report, _) = index.local_token_usage(Some("dsh"), true);
            assert_eq!(report.dsh_sessions, 2);
            assert_eq!(report.last_7d.dsh.total_tokens, 200);
        }
    }

    #[test]
    fn balance_keeps_wallets_separate_and_rejects_incomplete_responses() {
        let parsed = parse_balance(concat!(
            "other output\n",
            r#"VIBEBAR_DSH={"status":"ready","recharge":[{"currency":"CNY","balance":"0E-16"},{"currency":"USD","balance":"1.23"}],"bonus":[{"currency":"CNY","balance":"5.0000000000000000"}]}"#
        )).unwrap().unwrap();
        assert_eq!(parsed.recharge[0].balance, "0E-16");
        assert_eq!(parsed.recharge[1].currency, "USD");
        assert_eq!(parsed.bonus[0].balance, "5.0000000000000000");
        assert_eq!(
            parse_balance(r#"VIBEBAR_DSH={"status":"signed-out"}"#).unwrap(),
            None
        );
        let empty = parse_balance(r#"VIBEBAR_DSH={"status":"ready","recharge":[],"bonus":[]}"#)
            .unwrap()
            .unwrap();
        assert!(empty.recharge.is_empty() && empty.bonus.is_empty());
        for invalid in [
            r#"{"status":"failed"}"#,
            r#"{"status":"ready","recharge":[{"currency":"CNY","balance":"NaN"}],"bonus":[]}"#,
            r#"{"status":"ready","recharge":[{"currency":"CNY","balance":"1"}]}"#,
        ] {
            assert!(parse_balance(&format!("VIBEBAR_DSH={invalid}")).is_err());
        }
    }

    #[test]
    fn follows_token_meter_replacements_retries_and_cache_buckets() {
        let events = concat!(
            r#"{"type":"request/context","time":1000,"data":{"model":"deepseek-flash"}}"#,
            "\n",
            r#"{"type":"step/start","time":1020,"data":{"turn":1,"step":1}}"#,
            "\n",
            r#"{"type":"assistant/chunk","time":1050,"data":{"usage":{"inputTokens":300,"outputTokens":600}}}"#,
            "\n",
            r#"{"type":"assistant/attempt","time":1100,"data":{"turn":1,"step":1,"stream":[{"type":"chunk","chunk":{"type":"usage","usage":{"inputTokens":80,"outputTokens":2}}},{"type":"chunk","chunk":{"type":"usage","usage":{"inputTokens":90,"outputTokens":4}}}]}}"#,
            "\n",
            r#"{"type":"llm/retry-started","time":1120,"data":{"turn":1,"step":1}}"#,
            "\n",
            r#"{"type":"assistant/attempt","time":1200,"data":{"turn":1,"step":1,"stream":[{"type":"chunk","chunk":{"type":"usage","usage":{"inputTokens":99,"outputTokens":1}}}]}}"#,
            "\n",
            r#"{"type":"assistant/message","time":1300,"data":{"turn":1,"step":1,"message":{"id":"abc","source":{"model":"deepseek-pro"}},"usage":{"inputTokens":12,"cacheReadTokens":50,"cacheWriteTokens":8,"outputTokens":20,"reasoningTokens":7,"totalTokens":90}}}"#,
            "\n",
            r#"{"type":"compaction/summary","time":1400,"data":{"usage":{"inputTokens":500,"outputTokens":300}}}"#,
            "\n",
            r#"{"type":"assistant/message","time":1500,"data":{"usage":{"inputTokens":100,"outputTokens":1,"reasoningTokens":3}}}"#,
            "\n",
            r#"{"type":"assistant/message","time":"#,
        );
        let turns = parse(events.as_bytes()).turns;
        assert_eq!(turns.len(), 3);
        assert_eq!(turns[2].event.totals.total_tokens, 800);
        assert!(turns[2].id.starts_with("summary:"));
        assert_eq!(turns[0].event.model, "deepseek-flash");
        assert_eq!(turns[0].event.totals.total_tokens, 94);
        assert_eq!(turns[1].event.model, "deepseek-pro");
        assert_eq!(turns[1].id, "abc");
        assert_eq!(turns[1].start_ms, None);
        assert_eq!(
            turns[1].event.totals,
            TokenTotals {
                input_tokens: 20,
                cached_input_tokens: 50,
                output_tokens: 13,
                reasoning_tokens: 7,
                total_tokens: 90,
                turns: 1,
            }
        );
    }

    #[test]
    fn finished_attempt_closes_replacement_slot() {
        let events = concat!(
            r#"{"type":"request/context","time":1000,"data":{"model":"deepseek-pro"}}"#,
            "\n",
            r#"{"type":"assistant/attempt","time":1100,"data":{"turn":1,"step":1,"stream":[{"type":"chunk","chunk":{"type":"usage","usage":{"inputTokens":60,"outputTokens":10}}},{"type":"chunk","chunk":{"type":"finish"}}]}}"#,
            "\n",
            r#"{"type":"assistant/message","time":1200,"data":{"turn":1,"step":1,"message":{"id":"m-after-finish","source":{"model":"deepseek-pro"}},"usage":{"inputTokens":40,"outputTokens":20}}}"#,
            "\n",
        );
        let turns = parse(events.as_bytes()).turns;
        assert_eq!(turns.len(), 2);
        assert_eq!(turns[0].event.totals.total_tokens, 70);
        assert_eq!(turns[1].event.totals.total_tokens, 60);
    }

    #[test]
    fn sqlite_rejects_missing_schema_and_incomplete_wal_without_writing() {
        let dir = tempfile::tempdir().unwrap();
        let db = dir.path().join("sessions.sqlite");
        assert!(try_scan_sqlite(&db, None).unwrap().turns.is_empty());
        assert!(!db.exists());
        Connection::open(&db)
            .unwrap()
            .execute_batch("CREATE TABLE unrelated(id INTEGER)")
            .unwrap();
        let before = fs::read(&db).unwrap();
        assert!(try_scan_sqlite(&db, None).is_err());
        let wal = dir.path().join("sessions.sqlite-wal");
        fs::write(&wal, [1u8; 128]).unwrap();
        assert!(try_scan_sqlite(&db, None).is_err());
        assert!(!dir.path().join("sessions.sqlite-shm").exists());
        assert_eq!(fs::read(&db).unwrap(), before);
        assert_eq!(fs::read(wal).unwrap(), [1u8; 128]);
        assert!(decode_sqlite_event_data(1, ValueRef::Blob(b"invalid")).is_none());
        assert_eq!(encode_segment("a/b"), "a~002Fb");
        assert_eq!(encode_segment(".."), "~002E~002E");
    }

    #[test]
    fn sqlite_forks_inherit_context_only_within_their_visible_prefix() {
        let home = tempfile::tempdir().unwrap();
        let root = home.path().join("sessions");
        fs::create_dir_all(root.join(".segments")).unwrap();
        let db_path = sqlite_db_path(&root);
        let conn = Connection::open(&db_path).unwrap();
        conn.execute_batch(
            "CREATE TABLE segments(segment_id INTEGER PRIMARY KEY, parent_id INTEGER, base_seq INTEGER);
             CREATE TABLE segment_paths(segment_id INTEGER, member_id INTEGER, end_seq INTEGER);
             CREATE TABLE sessions(session_id TEXT, head_segment_id INTEGER, inherited_count INTEGER);
             CREATE TABLE events(segment_id INTEGER, seq INTEGER, type TEXT, time INTEGER, codec INTEGER, data ANY);
             CREATE TABLE llm_calls(segment_id INTEGER, seq INTEGER, time INTEGER, model TEXT,
               input_tokens INTEGER, output_tokens INTEGER, cache_read_tokens INTEGER,
               cache_write_tokens INTEGER, reasoning_tokens INTEGER);
             INSERT INTO segments VALUES (1, NULL, 0), (2, 1, 2), (3, 2, 4),
               (4, 1, 0), (5, NULL, 0), (6, 5, 2);
             INSERT INTO segment_paths VALUES
               (1, 1, 9007199254740991),
               (2, 1, 2), (2, 2, 9007199254740991),
               (3, 1, 2), (3, 2, 4), (3, 3, 9007199254740991),
               (4, 1, 0), (4, 4, 9007199254740991),
               (5, 5, 9007199254740991),
               (6, 5, 2), (6, 6, 9007199254740991);
             INSERT INTO sessions VALUES ('parent', 1, 0), ('fork', 2, 2), ('nested', 3, 4),
               ('zero-cut', 4, 0), ('cold', 5, 0), ('cold-fork', 6, 2);",
        )
        .unwrap();
        let now = Utc::now().timestamp_millis() - 5_000;
        // The parent's model switch at the exclusive cutoff is invisible to
        // the original and nested forks.
        for (seg, seq, kind, payload) in [
            (1, 0, "request/context", r#"{"model":"deepseek-flash"}"#),
            (1, 1, "assistant/message", r#"{"message":{"id":"parent-before"},"usage":{"inputTokens":11,"outputTokens":1}}"#),
            (1, 2, "request/context", r#"{"model":"deepseek-pro"}"#),
            (1, 3, "assistant/message", r#"{"message":{"id":"parent-after"},"usage":{"inputTokens":22,"outputTokens":2}}"#),
            (2, 2, "assistant/message", r#"{"message":{"id":"fork-implicit"},"usage":{"inputTokens":33,"outputTokens":3}}"#),
            (2, 3, "assistant/message", r#"{"message":{"id":"fork-explicit","source":{"model":"explicit-model"}},"usage":{"inputTokens":44,"outputTokens":4}}"#),
            (3, 4, "assistant/message", r#"{"message":{"id":"nested-implicit"},"usage":{"inputTokens":55,"outputTokens":5}}"#),
            (4, 0, "assistant/message", r#"{"message":{"id":"empty-prefix"},"usage":{"inputTokens":66,"outputTokens":6}}"#),
            (6, 2, "assistant/message", r#"{"message":{"id":"cold-prefix"},"usage":{"inputTokens":77,"outputTokens":7}}"#),
        ] {
            conn.execute(
                "INSERT INTO events VALUES (?1, ?2, ?3, ?4, 0, ?5)",
                rusqlite::params![seg, seq, kind, now + seq, payload],
            )
            .unwrap();
        }
        // Cold context stays unknown; the explicit derived usage row is counted once.
        conn.execute(
            "INSERT INTO events VALUES (5, 0, 'request/context', ?1, 254, X'')",
            [now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO events VALUES (5, 1, 'assistant/message', ?1, 254, X'')",
            [now],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO llm_calls VALUES (5, 1, ?1, 'cold-model', 88, 8, NULL, NULL, NULL)",
            [now],
        )
        .unwrap();
        drop(conn);
        let result = try_scan_sqlite(&db_path, None).unwrap();
        assert_eq!(result.session_dates.len(), 6);
        assert_eq!(result.turns.len(), 8);
        assert_eq!(
            result.turns.iter().map(|t| t.event.totals.total_tokens).sum::<u64>(),
            432
        );
        let model = |id: &str| {
            result.turns.iter().find(|t| t.id == id).unwrap().event.model.as_str()
        };
        assert_eq!(model("parent-before"), "deepseek-flash");
        assert_eq!(model("parent-after"), "deepseek-pro");
        assert_eq!(model("fork-implicit"), "deepseek-flash");
        assert_eq!(model("fork-explicit"), "explicit-model");
        assert_eq!(model("nested-implicit"), "deepseek-flash");
        assert_eq!(model("empty-prefix"), "dsh-unknown");
        assert_eq!(model("sqlite:5:1"), "cold-model");
        assert_eq!(model("cold-prefix"), "dsh-unknown");
        let (sessions, events) = scan_sessions(&root, NaiveDate::MIN, SystemTime::UNIX_EPOCH);
        assert_eq!(sessions, 6);
        assert_eq!(events.len(), 8);
        assert_eq!(events.iter().map(|e| e.totals.total_tokens).sum::<u64>(), 432);
    }

    #[test]
    fn sqlite_segments_forks_zstd_cold_and_jsonl_dedup() {
        use crate::request_metrics::{
            RequestMetricsManager, RequestMetricsQuery, PRECISION_ESTIMATED,
        };
        use crate::token_index::{ScanRoots, TokenIndexManager};

        let home = tempfile::tempdir().unwrap();
        let root = home.path().join(".dsh/sessions");
        let segments_dir = root.join(".segments");
        fs::create_dir_all(&segments_dir).unwrap();
        let db_path = segments_dir.join("sessions.sqlite");

        let now = Utc::now().timestamp_millis() - 5_000;
        let conn = Connection::open(&db_path).unwrap();
        conn.execute_batch(
            "CREATE TABLE segments (
               segment_id INTEGER PRIMARY KEY,
               segment_uuid TEXT NOT NULL UNIQUE,
               parent_id INTEGER REFERENCES segments(segment_id),
               base_seq INTEGER NOT NULL
             ) STRICT;
             CREATE TABLE segment_paths (
               segment_id INTEGER NOT NULL,
               member_id INTEGER NOT NULL,
               end_seq INTEGER NOT NULL,
               PRIMARY KEY(segment_id, member_id)
             ) STRICT, WITHOUT ROWID;
             CREATE TABLE sessions (
               session_key INTEGER PRIMARY KEY,
               session_id TEXT NOT NULL UNIQUE,
               header TEXT NOT NULL,
               head_segment_id INTEGER NOT NULL UNIQUE,
               inherited_count INTEGER NOT NULL
             ) STRICT;
             CREATE TABLE events (
               event_no INTEGER PRIMARY KEY,
               segment_id INTEGER NOT NULL,
               seq INTEGER NOT NULL,
               type TEXT NOT NULL,
               time INTEGER NOT NULL,
               codec INTEGER NOT NULL,
               data ANY NOT NULL,
               UNIQUE(segment_id, seq)
             ) STRICT;
             CREATE TABLE llm_calls (
               segment_id INTEGER NOT NULL,
               seq INTEGER NOT NULL,
               time INTEGER NOT NULL,
               provider TEXT NOT NULL,
               model TEXT NOT NULL,
               turn INTEGER,
               step INTEGER,
               input_tokens INTEGER NOT NULL,
               output_tokens INTEGER NOT NULL,
               cache_read_tokens INTEGER,
               cache_write_tokens INTEGER,
               reasoning_tokens INTEGER,
               PRIMARY KEY(segment_id, seq)
             ) STRICT, WITHOUT ROWID;",
        )
        .unwrap();

        // Segment 1: parent session ("sess-parent"), seq 0..3
        // Segment 2: active fork ("sess-fork") inheriting seg 1 up to seq 3, own turn at seq 3
        // Segment 3: seed-only fork ("sess-seed-only") inheriting seg 1 up to seq 3, no own turns
        // Segment 4: cold-archived session ("sess-cold") with codec=254 + llm_calls row
        conn.execute_batch(
            "INSERT INTO segments VALUES (1, 'seg-1', NULL, 0);
             INSERT INTO segments VALUES (2, 'seg-2', 1, 3);
             INSERT INTO segments VALUES (3, 'seg-3', 1, 3);
             INSERT INTO segments VALUES (4, 'seg-4', NULL, 0);
             INSERT INTO segment_paths VALUES (1, 1, 9007199254740991);
             INSERT INTO segment_paths VALUES (2, 2, 9007199254740991);
             INSERT INTO segment_paths VALUES (2, 1, 3);
             INSERT INTO segment_paths VALUES (3, 3, 9007199254740991);
             INSERT INTO segment_paths VALUES (3, 1, 3);
             INSERT INTO segment_paths VALUES (4, 4, 9007199254740991);
             INSERT INTO sessions VALUES (1, 'sess-parent', '{}', 1, 0);
             INSERT INTO sessions VALUES (2, 'sess-fork', '{}', 2, 3);
             INSERT INTO sessions VALUES (3, 'sess-seed-only', '{}', 3, 3);
             INSERT INTO sessions VALUES (4, 'sess-cold', '{}', 4, 0);",
        )
        .unwrap();

        // Seg 1: request/context + step/start + codec-0 assistant/message (100 tok, 400ms)
        conn.execute(
            "INSERT INTO events VALUES (1, 1, 0, 'request/context', ?1, 0, ?2)",
            rusqlite::params![now - 1000, r#"{"model":"deepseek-flash"}"#],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO events VALUES (2, 1, 1, 'step/start', ?1, 0, ?2)",
            rusqlite::params![now - 800, r#"{"turn":1,"step":1}"#],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO events VALUES (3, 1, 2, 'assistant/message', ?1, 0, ?2)",
            rusqlite::params![
                now - 400,
                r#"{"turn":1,"step":1,"message":{"id":"m-parent-1","source":{"model":"deepseek-pro"}},"usage":{"inputTokens":60,"cacheReadTokens":20,"outputTokens":20}}"#
            ],
        )
        .unwrap();

        // The parent changes model at the exclusive fork cutoff.
        conn.execute(
            "INSERT INTO events VALUES (6, 1, 3, 'request/context', ?1, 0, ?2)",
            rusqlite::params![now - 300, r#"{"model":"post-fork-model"}"#],
        )
        .unwrap();

        // Seg 2 (fork): codec-1 Zstd-compressed assistant/message (250 tok), inherits model from seg 1
        let zstd_payload = zstd::stream::encode_all(
            r#"{"turn":2,"step":1,"message":{"id":"m-fork-1"},"usage":{"inputTokens":150,"cacheReadTokens":50,"outputTokens":50}}"#.as_bytes(),
            3,
        )
        .unwrap();
        conn.execute(
            "INSERT INTO events VALUES (4, 2, 3, 'assistant/message', ?1, 1, ?2)",
            rusqlite::params![now - 200, zstd_payload],
        )
        .unwrap();

        // Seg 4 (cold-archived): codec=254 empty blob in events + derived row in llm_calls (300 tok)
        conn.execute(
            "INSERT INTO events VALUES (5, 4, 0, 'assistant/message', ?1, 254, X'')",
            rusqlite::params![now - 100],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO llm_calls VALUES (4, 0, ?1, 'deepseek', 'deepseek-chat', 1, 1, 120, 80, 100, 0, 10)",
            rusqlite::params![now - 100],
        )
        .unwrap();
        drop(conn);

        // Retained JSONL copy of already-migrated `sess-parent` (must NOT double-count session or tokens)
        let migrated_dir = root.join("--proj--").join("sess-parent");
        fs::create_dir_all(&migrated_dir).unwrap();
        let migrated_line = serde_json::json!({
            "type": "assistant/message",
            "time": now - 400,
            "data": {
                "turn": 1, "step": 1,
                "message": {"id": "m-parent-1", "source": {"model": "deepseek-pro"}},
                "usage": {"inputTokens": 60, "cacheReadTokens": 20, "outputTokens": 20}
            }
        });
        fs::write(
            migrated_dir.join("session.v4.jsonl"),
            format!("{migrated_line}\n"),
        )
        .unwrap();

        // Unmigrated JSONL-only session `sess-legacy-only` (150 tok)
        let legacy_dir = root.join("--proj--").join("sess-legacy-only");
        fs::create_dir_all(&legacy_dir).unwrap();
        let legacy_line = serde_json::json!({
            "type": "assistant/message",
            "time": now - 50,
            "data": {
                "turn": 1, "step": 1,
                "message": {"id": "m-legacy-1", "source": {"model": "deepseek-flash"}},
                "usage": {"inputTokens": 100, "outputTokens": 50}
            }
        });
        fs::write(
            legacy_dir.join("session.v4.jsonl"),
            format!("{legacy_line}\n"),
        )
        .unwrap();

        // Expected: 4 active sessions (sess-parent deduped, sess-fork, sess-cold, sess-legacy-only;
        // sess-seed-only excluded) and 100 + 250 + 300 + 150 = 800 total tokens.
        let (direct_sessions, direct_events) =
            scan_sessions(&root, NaiveDate::MIN, SystemTime::UNIX_EPOCH);
        assert_eq!(direct_sessions, 4);
        let direct_total: u64 = direct_events.iter().map(|e| e.totals.total_tokens).sum();
        assert_eq!(direct_total, 800);

        let index = TokenIndexManager::with_config(
            home.path().join("index.zst"),
            Some(ScanRoots::under_home(home.path())),
            Duration::ZERO,
        );
        let (report, _) = index.local_token_usage(Some("dsh"), true);
        assert_eq!(report.dsh_sessions, 4);
        assert_eq!(report.last_7d.dsh.total_tokens, 800);
        assert_eq!(report.last_7d.dsh.turns, 4);
        let flash = report.last_7d.models.iter().find(|m| m.model == "deepseek-flash").unwrap();
        assert_eq!(flash.totals.total_tokens, 400); // fork (250) + legacy-only (150)

        let metrics = RequestMetricsManager::with_config(
            home.path().join("metrics.db"),
            ScanRoots::under_home(home.path()),
        );
        let req_report = metrics
            .query(&RequestMetricsQuery {
                provider: Some("dsh".into()),
                range: Some("7d".into()),
                force: true,
                ..Default::default()
            })
            .unwrap();
        assert_eq!(req_report.summary.total_requests, 4);
        assert!(req_report.rows.iter().any(|r| r.model == "deepseek-flash" && r.total_tokens == 250));
        let parent_row = req_report
            .rows
            .iter()
            .find(|r| r.model == "deepseek-pro")
            .unwrap();
        assert_eq!(parent_row.total_tokens, 100);
        assert_eq!(parent_row.latency_ms, Some(400));
        assert_eq!(parent_row.timing_precision, PRECISION_ESTIMATED);

        // An uncommitted append is invisible. After commit, only the WAL changes.
        let conn = Connection::open(&db_path).unwrap();
        conn.execute_batch(
            "PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0; BEGIN IMMEDIATE;",
        )
        .unwrap();
        let original = fs::read(&db_path).unwrap();
        conn.execute(
            "INSERT INTO events VALUES (20, 1, 4, 'assistant/message', ?1, 0, ?2)",
            rusqlite::params![now, r#"{"turn":3,"step":1,"message":{"id":"new"},"usage":{"inputTokens":20,"outputTokens":5}}"#],
        ).unwrap();
        assert_eq!(try_scan_sqlite(&db_path, None).unwrap().turns.len(), 3);
        conn.execute_batch("COMMIT").unwrap();
        assert_eq!(try_scan_sqlite(&db_path, None).unwrap().turns.len(), 4);
        assert_eq!(fs::read(&db_path).unwrap(), original);
        let (updated, _) = index.local_token_usage(Some("dsh"), true);
        assert_eq!(updated.last_7d.dsh.total_tokens, 825);
        assert_eq!(updated.dsh_sessions, 4);
        metrics.mark_stale();
        let updated_requests = metrics
            .query(&RequestMetricsQuery {
                provider: Some("dsh".into()),
                range: Some("7d".into()),
                force: true,
                ..Default::default()
            })
            .unwrap();
        assert_eq!(updated_requests.summary.total_requests, 5);
    }

    #[test]
    #[ignore = "requires local Harness sessions and a signed-in official dsh"]
    fn live_dsh_balance_and_sessions() {
        let snap = fetch_dsh_quota(None, Duration::from_secs(22)).unwrap();
        assert!(snap.balance.is_some());
        let today = Local::now().date_naive();
        let (sessions, events) = scan_local_usage(
            today - chrono::Duration::days(29),
            SystemTime::now() - Duration::from_secs(31 * 86400),
        );
        println!("Harness sessions in 30 days: {sessions}");
        for days in [1, 7, 30] {
            let summary = crate::token_usage::aggregate_range(&events, today, days);
            println!("DSH {days}d: {:?}", summary.dsh);
            assert_eq!(summary.dsh, summary.totals);
        }
        assert!(!events.is_empty());
        let temp = tempfile::tempdir().unwrap();
        let index = crate::token_index::TokenIndexManager::with_config(
            temp.path().join("index.zst"),
            None,
            Duration::ZERO,
        );
        let (report, _) = index.local_token_usage(Some("dsh"), true);
        assert_eq!(report.dsh_sessions, sessions);
        assert_eq!(
            report.last_30d.dsh,
            crate::token_usage::aggregate_range(&events, today, 30).totals
        );
    }
}
