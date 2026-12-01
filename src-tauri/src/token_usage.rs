use chrono::{DateTime, Duration as ChronoDuration, Local, NaiveDate, Utc};
use rusqlite::{Connection, OpenFlags};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

const SCAN_DAYS: i64 = 30;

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
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RangeUsageSummary {
    pub totals: TokenTotals,
    pub antigravity: TokenTotals,
    pub gemini: TokenTotals,
    pub models: Vec<ModelUsageRow>,
    pub daily: Vec<DailyUsagePoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LocalTokenUsageReport {
    pub scanned_at: String,
    pub scan_duration_ms: u64,
    pub antigravity_sessions: u64,
    pub gemini_sessions: u64,
    pub today: RangeUsageSummary,
    pub last_7d: RangeUsageSummary,
    pub last_30d: RangeUsageSummary,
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
    let mut by_model: HashMap<(String, String), TokenTotals> = HashMap::new();
    let mut by_day: BTreeMap<NaiveDate, (u64, u64)> = BTreeMap::new();

    for d in 0..days {
        let day = start_date + ChronoDuration::days(d);
        by_day.insert(day, (0, 0));
    }

    for ev in events {
        if ev.local_date < start_date || ev.local_date > today {
            continue;
        }
        totals.add(&ev.totals);
        if ev.source == "antigravity" {
            antigravity.add(&ev.totals);
        } else {
            gemini.add(&ev.totals);
        }
        by_model
            .entry((ev.source.to_string(), ev.model.clone()))
            .or_default()
            .add(&ev.totals);

        if let Some(entry) = by_day.get_mut(&ev.local_date) {
            if ev.source == "antigravity" {
                entry.0 = entry.0.saturating_add(ev.totals.total_tokens);
            } else {
                entry.1 = entry.1.saturating_add(ev.totals.total_tokens);
            }
        }
    }

    let mut models: Vec<ModelUsageRow> = by_model
        .into_iter()
        .map(|((source, model), totals)| ModelUsageRow {
            model,
            source,
            totals,
        })
        .collect();
    models.sort_by(|a, b| {
        b.totals
            .total_tokens
            .cmp(&a.totals.total_tokens)
            .then_with(|| a.model.cmp(&b.model))
    });
    models.truncate(8);

    let daily = by_day
        .into_iter()
        .map(|(d, (agy_tok, gem_tok))| DailyUsagePoint {
            date: d.format("%m-%d").to_string(),
            total_tokens: agy_tok.saturating_add(gem_tok),
            antigravity_tokens: agy_tok,
            gemini_tokens: gem_tok,
        })
        .collect();

    RangeUsageSummary {
        totals,
        antigravity,
        gemini,
        models,
        daily,
    }
}

/// Pure offline scan of local Antigravity & Gemini CLI logs — zero network, zero credentials.
pub fn scan_local_token_usage() -> LocalTokenUsageReport {
    let started = std::time::Instant::now();
    let today = Local::now().date_naive();
    let cutoff_date = today - ChronoDuration::days(SCAN_DAYS - 1);
    let cutoff_sys = SystemTime::now()
        .checked_sub(Duration::from_secs((SCAN_DAYS as u64 + 1) * 86_400))
        .unwrap_or(SystemTime::UNIX_EPOCH);

    let mut events: Vec<UsageEvent> = Vec::new();
    let mut agy_sessions = 0;
    let mut gem_sessions = 0;

    if let Some(home) = dirs::home_dir() {
        agy_sessions = scan_antigravity_sessions(&home, cutoff_date, cutoff_sys, &mut events);
        gem_sessions = scan_gemini_cli_sessions(&home, cutoff_date, cutoff_sys, &mut events);
    }

    LocalTokenUsageReport {
        scanned_at: Utc::now().to_rfc3339(),
        scan_duration_ms: started.elapsed().as_millis() as u64,
        antigravity_sessions: agy_sessions,
        gemini_sessions: gem_sessions,
        today: aggregate_range(&events, today, 1),
        last_7d: aggregate_range(&events, today, 7),
        last_30d: aggregate_range(&events, today, SCAN_DAYS),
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
        encode_varint((num << 3) | 0, out);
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
}
