use chrono::{DateTime, Datelike, Duration as ChronoDuration, Local, NaiveDate, Utc};
use rusqlite::{Connection, OpenFlags};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

const SCAN_DAYS: i64 = 30;
pub const HEATMAP_SCAN_DAYS: i64 = 371;
pub const HEATMAP_SCHEMA_VERSION: u32 = 2;

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct TokenTotals {
    pub input_tokens: u64,
    pub cached_input_tokens: u64,
    pub output_tokens: u64,
    pub reasoning_tokens: u64,
    pub total_tokens: u64,
    pub turns: u64,
}

impl TokenTotals {
    fn add(&mut self, other: &TokenTotals) {
        self.input_tokens = self.input_tokens.saturating_add(other.input_tokens);
        self.cached_input_tokens = self
            .cached_input_tokens
            .saturating_add(other.cached_input_tokens);
        self.output_tokens = self.output_tokens.saturating_add(other.output_tokens);
        self.reasoning_tokens = self.reasoning_tokens.saturating_add(other.reasoning_tokens);
        self.total_tokens = self.total_tokens.saturating_add(other.total_tokens);
        self.turns = self.turns.saturating_add(other.turns);
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModelUsageRow {
    pub model: String,
    pub source: String,
    pub totals: TokenTotals,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyUsagePoint {
    pub date: String,
    pub total_tokens: u64,
    pub antigravity_tokens: u64,
    pub gemini_tokens: u64,
    pub codex_tokens: u64,
    pub claude_tokens: u64,
    #[serde(default)]
    pub totals: TokenTotals,
    #[serde(default)]
    pub antigravity: TokenTotals,
    #[serde(default)]
    pub gemini: TokenTotals,
    #[serde(default)]
    pub codex: TokenTotals,
    #[serde(default)]
    pub claude: TokenTotals,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RangeUsageSummary {
    pub totals: TokenTotals,
    pub antigravity: TokenTotals,
    pub gemini: TokenTotals,
    pub codex: TokenTotals,
    pub claude: TokenTotals,
    pub models: Vec<ModelUsageRow>,
    pub daily: Vec<DailyUsagePoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LocalTokenUsageReport {
    pub provider_filter: String,
    pub scanned_at: String,
    pub scan_duration_ms: u64,
    pub antigravity_sessions: u64,
    pub gemini_sessions: u64,
    pub codex_sessions: u64,
    pub claude_sessions: u64,
    pub today: RangeUsageSummary,
    pub last_7d: RangeUsageSummary,
    pub last_30d: RangeUsageSummary,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HeatmapDayPoint {
    pub date: String,
    pub totals: TokenTotals,
    pub antigravity: TokenTotals,
    pub gemini: TokenTotals,
    pub codex: TokenTotals,
    pub claude: TokenTotals,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HeatmapUsageReport {
    #[serde(default)]
    pub schema_version: u32,
    pub today: String,
    pub days_scanned: u32,
    pub scanned_at: String,
    pub scan_duration_ms: u64,
    pub daily: Vec<HeatmapDayPoint>,
    #[serde(default)]
    pub models_90d: Vec<ModelUsageRow>,
    #[serde(default)]
    pub models_6m: Vec<ModelUsageRow>,
    #[serde(default)]
    pub models_1y: Vec<ModelUsageRow>,
}

struct UsageEvent {
    local_date: NaiveDate,
    source: &'static str,
    model: String,
    totals: TokenTotals,
}

#[derive(Debug, Clone, Default)]
struct AgyGenInfo {
    model: Option<String>,
    last_step_index: Option<i64>,
    uncached_input: u64,
    cached_input: u64,
    output_tokens: u64,
    text_output: u64,
    reasoning_output: u64,
    has_usage_metadata: bool,
}

enum ProtoVal<'a> {
    Varint(u64),
    Bytes(&'a [u8]),
}

fn decode_varint(buf: &[u8], mut offset: usize) -> Option<(u64, usize)> {
    let mut res: u64 = 0;
    for count in 0..10 {
        let b = *buf.get(offset)?;
        offset += 1;
        if count == 9 && b > 1 {
            return None;
        }
        res |= u64::from(b & 0x7f) << (count * 7);
        if (b & 0x80) == 0 {
            return Some((res, offset));
        }
    }
    None
}

fn parse_proto_fields(buf: &[u8]) -> Option<Vec<(u64, ProtoVal<'_>)>> {
    let mut fields = Vec::new();
    let mut offset = 0;
    while offset < buf.len() {
        let (tag, next) = decode_varint(buf, offset)?;
        offset = next;
        let field_num = tag >> 3;
        let wire_type = tag & 7;
        if field_num == 0 {
            return None;
        }
        match wire_type {
            0 => {
                let (val, v_next) = decode_varint(buf, offset)?;
                offset = v_next;
                fields.push((field_num, ProtoVal::Varint(val)));
            }
            2 => {
                let (len, l_next) = decode_varint(buf, offset)?;
                offset = l_next;
                let len = usize::try_from(len).ok()?;
                if len > buf.len().saturating_sub(offset) {
                    return None;
                }
                fields.push((field_num, ProtoVal::Bytes(&buf[offset..offset + len])));
                offset += len;
            }
            1 => {
                if buf.len().saturating_sub(offset) < 8 {
                    return None;
                }
                offset += 8;
            }
            5 => {
                if buf.len().saturating_sub(offset) < 4 {
                    return None;
                }
                offset += 4;
            }
            _ => return None,
        }
    }
    Some(fields)
}

fn find_bytes<'a>(fields: &'a [(u64, ProtoVal<'a>)], num: u64) -> Option<&'a [u8]> {
    fields.iter().find_map(|(n, v)| match v {
        ProtoVal::Bytes(b) if *n == num => Some(*b),
        _ => None,
    })
}

fn find_varint(fields: &[(u64, ProtoVal<'_>)], num: u64) -> Option<u64> {
    fields.iter().find_map(|(n, v)| match v {
        ProtoVal::Varint(x) if *n == num => Some(*x),
        _ => None,
    })
}

/// Safe ceiling to filter sentinel values (e.g. u64::MAX) occasionally written by Antigravity.
fn safe_tok(v: Option<u64>) -> Option<u64> {
    v.filter(|&x| x <= 1_000_000_000)
}

/// Extract native usage metadata from Antigravity SQLite `gen_metadata.data` protobuf blobs.
fn extract_antigravity_gen_info(buf: &[u8]) -> Option<AgyGenInfo> {
    let root = parse_proto_fields(buf)?;
    let f1 = find_bytes(&root, 1)?;
    let inner = parse_proto_fields(f1)?;

    let mut info = AgyGenInfo::default();
    if let Some(m_bytes) = find_bytes(&inner, 19) {
        let m = String::from_utf8_lossy(m_bytes).trim().to_string();
        if !m.is_empty() {
            info.model = Some(m);
        }
    }

    for (num, val) in &inner {
        if *num != 20 {
            continue;
        }
        let ProtoVal::Bytes(kv_bytes) = val else {
            continue;
        };
        if let Some(kv) = parse_proto_fields(kv_bytes) {
            if let (Some(k), Some(v)) = (find_bytes(&kv, 1), find_bytes(&kv, 2)) {
                if k == b"last_step_index" {
                    if let Ok(parsed) = String::from_utf8_lossy(v).trim().parse::<i64>() {
                        info.last_step_index = Some(parsed);
                    }
                }
            }
        }
    }

    if let Some(f4_bytes) = find_bytes(&inner, 4) {
        if let Some(f4) = parse_proto_fields(f4_bytes) {
            let s_tok = safe_tok(find_varint(&f4, 1));
            let p_tok = safe_tok(find_varint(&f4, 2));
            let o_tok = safe_tok(find_varint(&f4, 3));
            let c_tok = safe_tok(find_varint(&f4, 5));
            let t_tok = safe_tok(find_varint(&f4, 9));
            let r_tok = safe_tok(find_varint(&f4, 10));

            if s_tok.is_some()
                || p_tok.is_some()
                || c_tok.is_some()
                || o_tok.is_some()
                || t_tok.is_some()
                || r_tok.is_some()
            {
                info.has_usage_metadata = true;
                info.uncached_input = s_tok.unwrap_or(0).saturating_add(p_tok.unwrap_or(0));
                info.cached_input = c_tok.unwrap_or(0);
                info.output_tokens = o_tok.unwrap_or(0);
                info.text_output = t_tok.unwrap_or(0);
                info.reasoning_output = r_tok.unwrap_or(0);
            }
        }
    }

    if info.has_usage_metadata {
        Some(info)
    } else {
        None
    }
}

fn read_antigravity_db_steps(db_path: &Path) -> HashMap<i64, AgyGenInfo> {
    let mut map = HashMap::new();
    if !db_path.is_file() {
        return map;
    }
    let flags = OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX;
    let Ok(conn) = Connection::open_with_flags(db_path, flags) else {
        return map;
    };
    let _ = conn.busy_timeout(Duration::from_millis(250));
    let Ok(mut stmt) = conn.prepare("SELECT data FROM gen_metadata ORDER BY idx") else {
        return map;
    };
    let Ok(rows) = stmt.query_map([], |row| row.get::<_, Vec<u8>>(0)) else {
        return map;
    };
    for blob in rows.flatten() {
        if let Some(info) = extract_antigravity_gen_info(&blob) {
            if let Some(last_step) = info.last_step_index {
                map.insert(last_step + 1, info);
            }
        }
    }
    map
}

fn pretty_model_name(raw: &str) -> String {
    let s = raw.trim();
    if s.is_empty() {
        return "Unknown".to_string();
    }
    let lower = s.to_ascii_lowercase();
    if lower.starts_with("model_placeholder_") {
        return s.to_string();
    }
    // Strip verbose prefixes/suffixes cleanly while keeping model family & variant recognizable
    s.strip_prefix("models/").unwrap_or(s).to_string()
}

fn parse_rfc3339_local_date(ts: &str) -> Option<NaiveDate> {
    DateTime::parse_from_rfc3339(ts)
        .ok()
        .map(|dt| dt.with_timezone(&Local).date_naive())
}

fn file_recently_modified(path: &Path, cutoff: SystemTime) -> bool {
    path.metadata()
        .and_then(|m| m.modified())
        .map(|mtime| mtime >= cutoff)
        .unwrap_or(false)
}

fn collect_antigravity_brain_dirs(home: &Path) -> Vec<(PathBuf, PathBuf)> {
    let mut roots: Vec<(PathBuf, PathBuf)> = Vec::new();
    let gemini = home.join(".gemini");
    for sub in [
        "antigravity",
        "antigravity-cli",
        "antigravity-ide",
        "antigravity-insiders",
    ] {
        let base = gemini.join(sub);
        let brain = base.join("brain");
        if brain.is_dir() {
            roots.push((base, brain));
        }
    }

    // Also include T3 Code Antigravity ACP profiles if present
    let t3_parent = home
        .join(".t3")
        .join("userdata")
        .join("providers")
        .join("antigravity");
    if let Ok(entries) = fs::read_dir(&t3_parent) {
        for entry in entries.flatten() {
            let base = entry.path().join("antigravity-acp");
            let brain = base.join("brain");
            if brain.is_dir() {
                roots.push((base, brain));
            }
        }
    }

    // Deduplicate by canonical path
    let mut seen = HashSet::new();
    roots.retain(|(_, brain)| {
        let key = fs::canonicalize(brain).unwrap_or_else(|_| brain.clone());
        seen.insert(key)
    });
    roots
}

fn scan_antigravity_sessions(
    home: &Path,
    cutoff_date: NaiveDate,
    cutoff_sys: SystemTime,
    events: &mut Vec<UsageEvent>,
) -> u64 {
    let mut sessions_counted: u64 = 0;

    for (base_dir, brain_dir) in collect_antigravity_brain_dirs(home) {
        let Ok(entries) = fs::read_dir(&brain_dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let uuid = entry.file_name();
            let transcript = entry
                .path()
                .join(".system_generated")
                .join("logs")
                .join("transcript.jsonl");
            if !transcript.is_file() || !file_recently_modified(&transcript, cutoff_sys) {
                continue;
            }

            let db_path = base_dir
                .join("conversations")
                .join(format!("{}.db", uuid.to_string_lossy()));
            let step_map = read_antigravity_db_steps(&db_path);
            if step_map.is_empty() {
                continue;
            }

            let Ok(raw) = fs::read_to_string(&transcript) else {
                continue;
            };
            let mut session_has_event = false;
            let mut current_model = String::from("antigravity");

            for line in raw.lines() {
                let trimmed = line.trim();
                if trimmed.is_empty() {
                    continue;
                }
                let Ok(v) = serde_json::from_str::<Value>(trimmed) else {
                    continue;
                };
                if v.get("type").and_then(Value::as_str) != Some("PLANNER_RESPONSE") {
                    continue;
                }
                let Some(step_idx) = v.get("step_index").and_then(Value::as_i64) else {
                    continue;
                };
                let Some(turn) = step_map.get(&step_idx) else {
                    continue;
                };
                if let Some(ref m) = turn.model {
                    current_model = pretty_model_name(m);
                }
                let Some(ts) = v.get("created_at").and_then(Value::as_str) else {
                    continue;
                };
                let Some(local_date) = parse_rfc3339_local_date(ts) else {
                    continue;
                };
                if local_date < cutoff_date {
                    continue;
                }

                let reasoning = turn.reasoning_output;
                let output = if turn.text_output > 0 {
                    turn.text_output
                } else {
                    turn.output_tokens.saturating_sub(reasoning)
                };
                let total = turn
                    .uncached_input
                    .saturating_add(turn.cached_input)
                    .saturating_add(output)
                    .saturating_add(reasoning);
                if total == 0 {
                    continue;
                }

                session_has_event = true;
                events.push(UsageEvent {
                    local_date,
                    source: "antigravity",
                    model: current_model.clone(),
                    totals: TokenTotals {
                        input_tokens: turn.uncached_input,
                        cached_input_tokens: turn.cached_input,
                        output_tokens: output,
                        reasoning_tokens: reasoning,
                        total_tokens: total,
                        turns: 1,
                    },
                });
            }

            if session_has_event {
                sessions_counted += 1;
            }
        }
    }

    sessions_counted
}

fn val_u64(obj: &Value, key: &str) -> u64 {
    obj.get(key).and_then(Value::as_u64).unwrap_or(0)
}

fn scan_gemini_cli_sessions(
    home: &Path,
    cutoff_date: NaiveDate,
    cutoff_sys: SystemTime,
    events: &mut Vec<UsageEvent>,
) -> u64 {
    let tmp_dir = home.join(".gemini").join("tmp");
    let Ok(projects) = fs::read_dir(&tmp_dir) else {
        return 0;
    };

    let mut sessions_counted: u64 = 0;

    for proj in projects.flatten() {
        let chats_dir = proj.path().join("chats");
        let Ok(files) = fs::read_dir(&chats_dir) else {
            continue;
        };
        for file in files.flatten() {
            let path = file.path();
            let name = file.file_name();
            let name_str = name.to_string_lossy();
            if !name_str.starts_with("session-") || !name_str.ends_with(".json") {
                continue;
            }
            if !path.is_file() || !file_recently_modified(&path, cutoff_sys) {
                continue;
            }

            let Ok(raw) = fs::read_to_string(&path) else {
                continue;
            };
            let Ok(root) = serde_json::from_str::<Value>(&raw) else {
                continue;
            };
            let Some(messages) = root.get("messages").and_then(Value::as_array) else {
                continue;
            };

            let mut session_has_event = false;
            let mut last_model = String::from("gemini");

            for msg in messages {
                if let Some(m) = msg.get("model").and_then(Value::as_str) {
                    if !m.trim().is_empty() {
                        last_model = pretty_model_name(m);
                    }
                }
                let Some(tok) = msg.get("tokens").filter(|v| v.is_object()) else {
                    continue;
                };
                let Some(ts) = msg.get("timestamp").and_then(Value::as_str) else {
                    continue;
                };
                let Some(local_date) = parse_rfc3339_local_date(ts) else {
                    continue;
                };
                if local_date < cutoff_date {
                    continue;
                }

                let cached = val_u64(tok, "cached");
                let raw_input = val_u64(tok, "input");
                // Gemini CLI reports total prompt input in `input` including `cached`
                let uncached_input = raw_input.saturating_sub(cached);
                let output = val_u64(tok, "output").saturating_add(val_u64(tok, "tool"));
                let reasoning = val_u64(tok, "thoughts");
                let total = val_u64(tok, "total").max(
                    uncached_input
                        .saturating_add(cached)
                        .saturating_add(output)
                        .saturating_add(reasoning),
                );
                if total == 0 {
                    continue;
                }

                session_has_event = true;
                events.push(UsageEvent {
                    local_date,
                    source: "gemini",
                    model: last_model.clone(),
                    totals: TokenTotals {
                        input_tokens: uncached_input,
                        cached_input_tokens: cached,
                        output_tokens: output,
                        reasoning_tokens: reasoning,
                        total_tokens: total,
                        turns: 1,
                    },
                });
            }

            if session_has_event {
                sessions_counted += 1;
            }
        }
    }

    sessions_counted
}

fn aggregate_range(events: &[UsageEvent], today: NaiveDate, days: i64) -> RangeUsageSummary {
    let start_date = today - ChronoDuration::days(days - 1);
    let mut totals = TokenTotals::default();
    let mut antigravity = TokenTotals::default();
    let mut gemini = TokenTotals::default();
    let mut codex = TokenTotals::default();
    let mut claude = TokenTotals::default();
    let mut by_model: HashMap<(String, String), TokenTotals> = HashMap::new();
    let mut by_day: BTreeMap<NaiveDate, [TokenTotals; 4]> = BTreeMap::new();

    for d in 0..days {
        let day = start_date + ChronoDuration::days(d);
        by_day.insert(
            day,
            [
                TokenTotals::default(),
                TokenTotals::default(),
                TokenTotals::default(),
                TokenTotals::default(),
            ],
        );
    }

    for ev in events {
        if ev.local_date < start_date || ev.local_date > today {
            continue;
        }
        totals.add(&ev.totals);
        match ev.source {
            "antigravity" => antigravity.add(&ev.totals),
            "gemini" => gemini.add(&ev.totals),
            "codex" => codex.add(&ev.totals),
            "claude" => claude.add(&ev.totals),
            _ => {}
        }
        by_model
            .entry((ev.source.to_string(), ev.model.clone()))
            .or_default()
            .add(&ev.totals);

        if let Some(entry) = by_day.get_mut(&ev.local_date) {
            match ev.source {
                "antigravity" => entry[0].add(&ev.totals),
                "gemini" => entry[1].add(&ev.totals),
                "codex" => entry[2].add(&ev.totals),
                "claude" => entry[3].add(&ev.totals),
                _ => {}
            }
        }
    }

    let mut by_source_models: HashMap<String, Vec<ModelUsageRow>> = HashMap::new();
    for ((source, model), totals) in by_model {
        by_source_models
            .entry(source.clone())
            .or_default()
            .push(ModelUsageRow {
                model,
                source,
                totals,
            });
    }

    let mut models: Vec<ModelUsageRow> = Vec::new();
    for mut rows in by_source_models.into_values() {
        rows.sort_by(|a, b| {
            b.totals
                .total_tokens
                .cmp(&a.totals.total_tokens)
                .then_with(|| a.model.cmp(&b.model))
        });
        rows.truncate(8);
        models.extend(rows);
    }
    models.sort_by(|a, b| {
        b.totals
            .total_tokens
            .cmp(&a.totals.total_tokens)
            .then_with(|| a.model.cmp(&b.model))
            .then_with(|| a.source.cmp(&b.source))
    });

    let daily = by_day
        .into_iter()
        .map(|(d, [agy_tot, gem_tot, codex_tot, claude_tot])| {
            let mut day_totals = TokenTotals::default();
            day_totals.add(&agy_tot);
            day_totals.add(&gem_tot);
            day_totals.add(&codex_tot);
            day_totals.add(&claude_tot);
            DailyUsagePoint {
                date: d.format("%m-%d").to_string(),
                total_tokens: day_totals.total_tokens,
                antigravity_tokens: agy_tot.total_tokens,
                gemini_tokens: gem_tot.total_tokens,
                codex_tokens: codex_tot.total_tokens,
                claude_tokens: claude_tot.total_tokens,
                totals: day_totals,
                antigravity: agy_tot,
                gemini: gem_tot,
                codex: codex_tot,
                claude: claude_tot,
            }
        })
        .collect();

    RangeUsageSummary {
        totals,
        antigravity,
        gemini,
        codex,
        claude,
        models,
        daily,
    }
}

fn normalize_provider_filter(provider_filter: Option<&str>) -> &'static str {
    match provider_filter
        .map(|s| s.trim().to_ascii_lowercase())
        .as_deref()
    {
        Some("antigravity") => "antigravity",
        Some("codex") => "codex",
        Some("claude") => "claude",
        _ => "all",
    }
}

/// Pure offline scan of local CLI logs (Antigravity, Gemini, Codex, Claude Code) —
/// zero network, zero credentials.
pub fn scan_local_token_usage_for(provider_filter: Option<&str>) -> LocalTokenUsageReport {
    let started = std::time::Instant::now();
    let filter = normalize_provider_filter(provider_filter);
    let today = Local::now().date_naive();
    let cutoff_date = today - ChronoDuration::days(SCAN_DAYS - 1);
    let cutoff_sys = SystemTime::now()
        .checked_sub(Duration::from_secs((SCAN_DAYS as u64 + 1) * 86_400))
        .unwrap_or(SystemTime::UNIX_EPOCH);

    let mut events: Vec<UsageEvent> = Vec::new();
    let mut agy_sessions = 0;
    let mut gem_sessions = 0;
    let mut codex_sessions = 0;
    let mut claude_sessions = 0;

    if filter == "all" || filter == "antigravity" {
        if let Some(home) = dirs::home_dir() {
            agy_sessions = scan_antigravity_sessions(&home, cutoff_date, cutoff_sys, &mut events);
            gem_sessions = scan_gemini_cli_sessions(&home, cutoff_date, cutoff_sys, &mut events);
        }
    }

    if filter == "all" || filter == "codex" {
        let (sessions, records) = crate::codex_quota::scan_local_usage(cutoff_date, cutoff_sys);
        codex_sessions = sessions;
        for rec in records {
            if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                continue;
            }
            events.push(UsageEvent {
                local_date: rec.local_date,
                source: "codex",
                model: pretty_model_name(&rec.model),
                totals: TokenTotals {
                    input_tokens: rec.input_tokens,
                    cached_input_tokens: rec.cached_input_tokens,
                    output_tokens: rec.output_tokens,
                    reasoning_tokens: rec.reasoning_tokens,
                    total_tokens: rec.total_tokens,
                    turns: rec.turns,
                },
            });
        }
    }

    if filter == "all" || filter == "claude" {
        let (sessions, records) = crate::claude_quota::scan_local_usage(cutoff_date, cutoff_sys);
        claude_sessions = sessions;
        for rec in records {
            if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                continue;
            }
            events.push(UsageEvent {
                local_date: rec.local_date,
                source: "claude",
                model: pretty_model_name(&rec.model),
                totals: TokenTotals {
                    input_tokens: rec.input_tokens,
                    cached_input_tokens: rec.cached_input_tokens,
                    output_tokens: rec.output_tokens,
                    reasoning_tokens: rec.reasoning_tokens,
                    total_tokens: rec.total_tokens,
                    turns: rec.turns,
                },
            });
        }
    }

    LocalTokenUsageReport {
        provider_filter: filter.to_string(),
        scanned_at: Utc::now().to_rfc3339(),
        scan_duration_ms: started.elapsed().as_millis() as u64,
        antigravity_sessions: agy_sessions,
        gemini_sessions: gem_sessions,
        codex_sessions,
        claude_sessions,
        today: aggregate_range(&events, today, 1),
        last_7d: aggregate_range(&events, today, 7),
        last_30d: aggregate_range(&events, today, SCAN_DAYS),
    }
}

/// Pure offline scan across all local CLI logs — zero network, zero credentials.
#[allow(dead_code)]
pub fn scan_local_token_usage() -> LocalTokenUsageReport {
    scan_local_token_usage_for(None)
}

fn aggregate_heatmap_daily(events: &[UsageEvent], today: NaiveDate, days: i64) -> Vec<HeatmapDayPoint> {
    let start_date = today - ChronoDuration::days(days - 1);
    let mut by_day: BTreeMap<NaiveDate, [TokenTotals; 4]> = BTreeMap::new();

    for d in 0..days {
        let day = start_date + ChronoDuration::days(d);
        by_day.insert(
            day,
            [
                TokenTotals::default(),
                TokenTotals::default(),
                TokenTotals::default(),
                TokenTotals::default(),
            ],
        );
    }

    for ev in events {
        if ev.local_date < start_date || ev.local_date > today {
            continue;
        }
        if let Some(entry) = by_day.get_mut(&ev.local_date) {
            match ev.source {
                "antigravity" => entry[0].add(&ev.totals),
                "gemini" => entry[1].add(&ev.totals),
                "codex" => entry[2].add(&ev.totals),
                "claude" => entry[3].add(&ev.totals),
                _ => {}
            }
        }
    }

    by_day
        .into_iter()
        .map(|(d, [agy_tot, gem_tot, codex_tot, claude_tot])| {
            let mut day_totals = TokenTotals::default();
            day_totals.add(&agy_tot);
            day_totals.add(&gem_tot);
            day_totals.add(&codex_tot);
            day_totals.add(&claude_tot);
            HeatmapDayPoint {
                date: d.format("%Y-%m-%d").to_string(),
                totals: day_totals,
                antigravity: agy_tot,
                gemini: gem_tot,
                codex: codex_tot,
                claude: claude_tot,
            }
        })
        .collect()
}

fn iso_weeks_start_date(today: NaiveDate, weeks: i64) -> NaiveDate {
    let dow = i64::from(today.weekday().num_days_from_monday());
    today - ChronoDuration::days((weeks - 1) * 7 + dow)
}

fn aggregate_top_models(
    events: &[UsageEvent],
    start_date: NaiveDate,
    today: NaiveDate,
) -> Vec<ModelUsageRow> {
    let mut by_model: HashMap<(String, String), TokenTotals> = HashMap::new();
    for ev in events {
        if ev.local_date < start_date || ev.local_date > today {
            continue;
        }
        by_model
            .entry((ev.source.to_string(), ev.model.clone()))
            .or_default()
            .add(&ev.totals);
    }

    let mut by_source: HashMap<String, Vec<ModelUsageRow>> = HashMap::new();
    for ((source, model), totals) in by_model {
        by_source
            .entry(source.clone())
            .or_default()
            .push(ModelUsageRow {
                model,
                source,
                totals,
            });
    }

    let mut models: Vec<ModelUsageRow> = Vec::new();
    for mut rows in by_source.into_values() {
        rows.sort_by(|a, b| {
            b.totals
                .total_tokens
                .cmp(&a.totals.total_tokens)
                .then_with(|| a.model.cmp(&b.model))
        });
        rows.truncate(8);
        models.extend(rows);
    }
    models.sort_by(|a, b| {
        b.totals
            .total_tokens
            .cmp(&a.totals.total_tokens)
            .then_with(|| a.model.cmp(&b.model))
            .then_with(|| a.source.cmp(&b.source))
    });
    models
}

/// Pure offline scan across all 4 local CLI log sources for up to 53 full weeks (371 days)
/// to power the Share Console calendar heatmap & Top Models leaderboard — zero network, zero credentials.
pub fn scan_heatmap_token_usage() -> HeatmapUsageReport {
    let started = std::time::Instant::now();
    let today = Local::now().date_naive();
    let cutoff_date = today - ChronoDuration::days(HEATMAP_SCAN_DAYS - 1);
    let cutoff_sys = SystemTime::now()
        .checked_sub(Duration::from_secs((HEATMAP_SCAN_DAYS as u64 + 2) * 86_400))
        .unwrap_or(SystemTime::UNIX_EPOCH);

    let mut events: Vec<UsageEvent> = Vec::new();

    if let Some(home) = dirs::home_dir() {
        let _ = scan_antigravity_sessions(&home, cutoff_date, cutoff_sys, &mut events);
        let _ = scan_gemini_cli_sessions(&home, cutoff_date, cutoff_sys, &mut events);
    }

    let (_, codex_records) = crate::codex_quota::scan_local_usage(cutoff_date, cutoff_sys);
    for rec in codex_records {
        if rec.local_date < cutoff_date || rec.total_tokens == 0 {
            continue;
        }
        events.push(UsageEvent {
            local_date: rec.local_date,
            source: "codex",
            model: pretty_model_name(&rec.model),
            totals: TokenTotals {
                input_tokens: rec.input_tokens,
                cached_input_tokens: rec.cached_input_tokens,
                output_tokens: rec.output_tokens,
                reasoning_tokens: rec.reasoning_tokens,
                total_tokens: rec.total_tokens,
                turns: rec.turns,
            },
        });
    }

    let (_, claude_records) = crate::claude_quota::scan_local_usage(cutoff_date, cutoff_sys);
    for rec in claude_records {
        if rec.local_date < cutoff_date || rec.total_tokens == 0 {
            continue;
        }
        events.push(UsageEvent {
            local_date: rec.local_date,
            source: "claude",
            model: pretty_model_name(&rec.model),
            totals: TokenTotals {
                input_tokens: rec.input_tokens,
                cached_input_tokens: rec.cached_input_tokens,
                output_tokens: rec.output_tokens,
                reasoning_tokens: rec.reasoning_tokens,
                total_tokens: rec.total_tokens,
                turns: rec.turns,
            },
        });
    }

    HeatmapUsageReport {
        schema_version: HEATMAP_SCHEMA_VERSION,
        today: today.format("%Y-%m-%d").to_string(),
        days_scanned: HEATMAP_SCAN_DAYS as u32,
        scanned_at: Utc::now().to_rfc3339(),
        scan_duration_ms: started.elapsed().as_millis() as u64,
        daily: aggregate_heatmap_daily(&events, today, HEATMAP_SCAN_DAYS),
        models_90d: aggregate_top_models(&events, iso_weeks_start_date(today, 13), today),
        models_6m: aggregate_top_models(&events, iso_weeks_start_date(today, 26), today),
        models_1y: aggregate_top_models(&events, iso_weeks_start_date(today, 53), today),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn encode_varint(mut v: u64, out: &mut Vec<u8>) {
        loop {
            let mut b = (v & 0x7f) as u8;
            v >>= 7;
            if v != 0 {
                b |= 0x80;
            }
            out.push(b);
            if v == 0 {
                break;
            }
        }
    }

    fn push_varint_field(num: u64, val: u64, out: &mut Vec<u8>) {
        encode_varint(num << 3, out);
        encode_varint(val, out);
    }

    fn push_bytes_field(num: u64, bytes: &[u8], out: &mut Vec<u8>) {
        encode_varint((num << 3) | 2, out);
        encode_varint(bytes.len() as u64, out);
        out.extend_from_slice(bytes);
    }

    #[test]
    fn decodes_antigravity_gen_metadata_protobuf() {
        let mut f4 = Vec::new();
        push_varint_field(1, 1200, &mut f4); // system prefix
        push_varint_field(2, 800, &mut f4); // prompt
        push_varint_field(5, 5000, &mut f4); // cached
        push_varint_field(3, 950, &mut f4); // total output
        push_varint_field(9, 600, &mut f4); // text output
        push_varint_field(10, 350, &mut f4); // reasoning output

        let mut kv = Vec::new();
        push_bytes_field(1, b"last_step_index", &mut kv);
        push_bytes_field(2, b"4", &mut kv);

        let mut inner = Vec::new();
        push_bytes_field(4, &f4, &mut inner);
        push_bytes_field(19, b"gemini-4-neon-high", &mut inner);
        push_bytes_field(20, &kv, &mut inner);

        let mut root = Vec::new();
        push_bytes_field(1, &inner, &mut root);

        let info = extract_antigravity_gen_info(&root).expect("should decode protobuf");
        assert_eq!(info.model.as_deref(), Some("gemini-4-neon-high"));
        assert_eq!(info.last_step_index, Some(4));
        assert_eq!(info.uncached_input, 2000);
        assert_eq!(info.cached_input, 5000);
        assert_eq!(info.text_output, 600);
        assert_eq!(info.reasoning_output, 350);
    }

    #[test]
    fn aggregates_ranges_and_models_cleanly() {
        let today = NaiveDate::from_ymd_opt(2026, 12, 1).unwrap();
        let events = vec![
            UsageEvent {
                local_date: today,
                source: "antigravity",
                model: "gemini-4-neon-high".to_string(),
                totals: TokenTotals {
                    input_tokens: 1000,
                    cached_input_tokens: 4000,
                    output_tokens: 500,
                    reasoning_tokens: 200,
                    total_tokens: 5700,
                    turns: 1,
                },
            },
            UsageEvent {
                local_date: today - ChronoDuration::days(3),
                source: "gemini",
                model: "gemini-2.5-pro".to_string(),
                totals: TokenTotals {
                    input_tokens: 300,
                    cached_input_tokens: 0,
                    output_tokens: 100,
                    reasoning_tokens: 50,
                    total_tokens: 450,
                    turns: 1,
                },
            },
        ];

        let r1 = aggregate_range(&events, today, 1);
        assert_eq!(r1.totals.total_tokens, 5700);
        assert_eq!(r1.antigravity.total_tokens, 5700);
        assert_eq!(r1.gemini.total_tokens, 0);

        let r7 = aggregate_range(&events, today, 7);
        assert_eq!(r7.totals.total_tokens, 6150);
        assert_eq!(r7.models.len(), 2);
        assert_eq!(r7.models[0].model, "gemini-4-neon-high");
        assert_eq!(r7.daily.len(), 7);
    }

    #[test]
    fn aggregates_all_four_sources_and_normalizes_provider_filters() {
        assert_eq!(normalize_provider_filter(None), "all");
        assert_eq!(normalize_provider_filter(Some("all")), "all");
        assert_eq!(normalize_provider_filter(Some("ANTIGRAVITY")), "antigravity");
        assert_eq!(normalize_provider_filter(Some("codex")), "codex");
        assert_eq!(normalize_provider_filter(Some("claude")), "claude");
        assert_eq!(normalize_provider_filter(Some("unknown")), "all");

        let today = NaiveDate::from_ymd_opt(2026, 12, 1).unwrap();
        let events = vec![
            UsageEvent {
                local_date: today,
                source: "codex",
                model: "gpt-5.4".to_string(),
                totals: TokenTotals {
                    input_tokens: 1000,
                    cached_input_tokens: 2000,
                    output_tokens: 300,
                    reasoning_tokens: 150,
                    total_tokens: 3300,
                    turns: 2,
                },
            },
            UsageEvent {
                local_date: today,
                source: "claude",
                model: "claude-opus-4-6".to_string(),
                totals: TokenTotals {
                    input_tokens: 500,
                    cached_input_tokens: 1500,
                    output_tokens: 400,
                    reasoning_tokens: 100,
                    total_tokens: 2400,
                    turns: 1,
                },
            },
        ];

        let r1 = aggregate_range(&events, today, 1);
        assert_eq!(r1.totals.total_tokens, 5700);
        assert_eq!(r1.codex.total_tokens, 3300);
        assert_eq!(r1.claude.total_tokens, 2400);
        assert_eq!(r1.antigravity.total_tokens, 0);
        assert_eq!(r1.gemini.total_tokens, 0);
        assert_eq!(r1.daily.len(), 1);
        assert_eq!(r1.daily[0].codex_tokens, 3300);
        assert_eq!(r1.daily[0].claude_tokens, 2400);
        assert_eq!(r1.daily[0].total_tokens, 5700);
        assert_eq!(r1.daily[0].totals.input_tokens, 1500);
        assert_eq!(r1.daily[0].totals.cached_input_tokens, 3500);
        assert_eq!(r1.daily[0].totals.output_tokens, 700);
        assert_eq!(r1.daily[0].totals.reasoning_tokens, 250);
        assert_eq!(r1.daily[0].totals.turns, 3);
        assert_eq!(r1.daily[0].codex.cached_input_tokens, 2000);
        assert_eq!(r1.daily[0].claude.cached_input_tokens, 1500);
        assert_eq!(r1.models.len(), 2);
        assert_eq!(r1.models[0].source, "codex");
    }

    #[test]
    fn retains_top_eight_models_per_source_without_starving_secondary_sources() {
        let today = NaiveDate::from_ymd_opt(2026, 12, 1).unwrap();
        let mut events = Vec::new();
        for i in 1..=10u64 {
            events.push(UsageEvent {
                local_date: today,
                source: "codex",
                model: format!("codex-model-{i:02}"),
                totals: TokenTotals {
                    input_tokens: i * 1000,
                    cached_input_tokens: 0,
                    output_tokens: 0,
                    reasoning_tokens: 0,
                    total_tokens: i * 1000,
                    turns: 1,
                },
            });
        }
        for (name, tok) in [("claude-opus-4-6", 500u64), ("claude-sonnet-4-6", 200u64)] {
            events.push(UsageEvent {
                local_date: today,
                source: "claude",
                model: name.to_string(),
                totals: TokenTotals {
                    input_tokens: tok,
                    cached_input_tokens: 0,
                    output_tokens: 0,
                    reasoning_tokens: 0,
                    total_tokens: tok,
                    turns: 1,
                },
            });
        }

        let summary = aggregate_range(&events, today, 1);
        assert_eq!(summary.models.len(), 10);
        let codex_models: Vec<_> = summary
            .models
            .iter()
            .filter(|m| m.source == "codex")
            .collect();
        let claude_models: Vec<_> = summary
            .models
            .iter()
            .filter(|m| m.source == "claude")
            .collect();
        assert_eq!(codex_models.len(), 8);
        assert_eq!(codex_models[0].model, "codex-model-10");
        assert_eq!(codex_models[7].model, "codex-model-03");
        assert_eq!(claude_models.len(), 2);
        assert_eq!(claude_models[0].model, "claude-opus-4-6");
        assert_eq!(claude_models[1].model, "claude-sonnet-4-6");
        // Verify global descending sort order across retained union.
        for pair in summary.models.windows(2) {
            assert!(pair[0].totals.total_tokens >= pair[1].totals.total_tokens);
        }
    }

    #[test]
    fn aggregates_heatmap_daily_with_iso_dates_and_per_source_totals() {
        let today = NaiveDate::from_ymd_opt(2026, 12, 1).unwrap();
        let events = vec![
            UsageEvent {
                local_date: today - ChronoDuration::days(120),
                source: "claude",
                model: "claude-opus-4-6".to_string(),
                totals: TokenTotals {
                    input_tokens: 1000,
                    cached_input_tokens: 9000,
                    output_tokens: 400,
                    reasoning_tokens: 100,
                    total_tokens: 10500,
                    turns: 5,
                },
            },
            UsageEvent {
                local_date: today,
                source: "antigravity",
                model: "gemini-4-neon".to_string(),
                totals: TokenTotals {
                    input_tokens: 500,
                    cached_input_tokens: 1500,
                    output_tokens: 200,
                    reasoning_tokens: 0,
                    total_tokens: 2200,
                    turns: 2,
                },
            },
            UsageEvent {
                local_date: today,
                source: "codex",
                model: "gpt-5.4".to_string(),
                totals: TokenTotals {
                    input_tokens: 300,
                    cached_input_tokens: 700,
                    output_tokens: 100,
                    reasoning_tokens: 50,
                    total_tokens: 1150,
                    turns: 1,
                },
            },
        ];

        let daily = aggregate_heatmap_daily(&events, today, HEATMAP_SCAN_DAYS);
        assert_eq!(daily.len(), HEATMAP_SCAN_DAYS as usize);
        assert_eq!(daily.last().unwrap().date, "2026-12-01");
        assert_eq!(daily.last().unwrap().totals.total_tokens, 3350);
        assert_eq!(daily.last().unwrap().antigravity.total_tokens, 2200);
        assert_eq!(daily.last().unwrap().codex.total_tokens, 1150);

        let older = daily
            .iter()
            .find(|d| d.date == "2026-08-03")
            .expect("120 days prior should be present");
        assert_eq!(older.claude.total_tokens, 10500);
        assert_eq!(older.claude.cached_input_tokens, 9000);
        assert_eq!(older.totals.total_tokens, 10500);

        // Verify ISO-week top model aggregation respects window boundaries
        let m90 = aggregate_top_models(&events, iso_weeks_start_date(today, 13), today);
        assert_eq!(m90.len(), 2);
        assert_eq!(m90[0].model, "gemini-4-neon");
        assert_eq!(m90[1].model, "gpt-5.4");

        let m6m = aggregate_top_models(&events, iso_weeks_start_date(today, 26), today);
        assert_eq!(m6m.len(), 3);
        assert_eq!(m6m[0].model, "claude-opus-4-6");
        assert_eq!(m6m[0].totals.total_tokens, 10500);
    }
}
