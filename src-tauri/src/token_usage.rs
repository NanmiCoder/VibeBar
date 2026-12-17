use crate::api_pricing::{self, ApiEstimate};
use chrono::{DateTime, Datelike, Duration as ChronoDuration, Local, NaiveDate, TimeZone, Utc};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::borrow::Cow;
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

pub(crate) const SCAN_DAYS: i64 = 30;
pub const LONG_RANGE_DAYS: i64 = 180;
/// 27 full ISO weeks (189 days) cleanly covers 30D (5 ISO weeks), 90D (13 ISO weeks),
/// 180D (26 ISO weeks = 176..182 days) in Share Studio, and exact 180-day Overview/Models ranges.
pub const HEATMAP_SCAN_DAYS: i64 = 189;
pub const HEATMAP_SCHEMA_VERSION: u32 = 10;

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
pub struct TokenTotals {
    #[serde(default, skip_serializing_if = "ApiEstimate::is_unpriced")]
    pub api_estimate: ApiEstimate,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) cache_write_tokens: Option<u64>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub(crate) price_inputs: Vec<PriceInput>,
    pub input_tokens: u64,
    pub cached_input_tokens: u64,
    pub output_tokens: u64,
    pub reasoning_tokens: u64,
    pub total_tokens: u64,
    pub turns: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct PriceInput {
    pub prompt: u64,
    pub input: u64,
    pub cache_read: u64,
    pub cache_write: Option<u64>,
    pub generated: u64,
    pub requests: u64,
}

impl TokenTotals {
    pub(crate) fn with_cache_writes(mut self, cache_write: Option<u64>) -> Self {
        self.cache_write_tokens = cache_write;
        self
    }

    pub(crate) fn price_input(&self) -> Option<PriceInput> {
        (self.turns == 1).then_some(PriceInput {
            prompt: self.input_tokens.saturating_add(self.cached_input_tokens),
            input: self.input_tokens,
            cache_read: self.cached_input_tokens,
            cache_write: self.cache_write_tokens,
            generated: self.output_tokens.saturating_add(self.reasoning_tokens),
            requests: 1,
        })
    }

    pub(crate) fn add(&mut self, other: &TokenTotals) {
        self.api_estimate.add(&other.api_estimate);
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
    pub grok_tokens: u64,
    #[serde(default)]
    pub kimi_tokens: u64,
    #[serde(default)]
    pub minimax_tokens: u64,
    #[serde(default)]
    pub codebuddy_tokens: u64,
    #[serde(default)]
    pub qoder_tokens: u64,
    #[serde(default)]
    pub trae_tokens: u64,
    #[serde(default)]
    pub commandcode_tokens: u64,
    #[serde(default)]
    pub workbuddy_tokens: u64,
    #[serde(default)]
    pub doubaowork_tokens: u64,
    #[serde(default)]
    pub dsh_tokens: u64,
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
    #[serde(default)]
    pub grok: TokenTotals,
    #[serde(default)]
    pub kimi: TokenTotals,
    #[serde(default)]
    pub minimax: TokenTotals,
    #[serde(default)]
    pub codebuddy: TokenTotals,
    #[serde(default)]
    pub qoder: TokenTotals,
    #[serde(default)]
    pub trae: TokenTotals,
    #[serde(default)]
    pub commandcode: TokenTotals,
    #[serde(default)]
    pub workbuddy: TokenTotals,
    #[serde(default)]
    pub doubaowork: TokenTotals,
    #[serde(default)]
    pub dsh: TokenTotals,
}

// Record the matched source before grouping by model. A channel can start
// publishing its own rate midway through a selected reporting window.
pub(crate) type VendorTotals = BTreeMap<Cow<'static, str>, TokenTotals>;

pub(crate) fn record_vendor(
    vendors: &mut VendorTotals,
    estimate: &ApiEstimate,
    tokens: u64,
    turns: u64,
) {
    let source = estimate.price_source.clone().unwrap_or_else(|| {
        Cow::Borrowed(if estimate.is_unpriced() { "missing" } else { "other" })
    });
    let totals = vendors.entry(source).or_default();
    totals.total_tokens = totals.total_tokens.saturating_add(tokens);
    totals.turns = totals.turns.saturating_add(turns);
    totals.api_estimate.add(estimate);
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RangeUsageSummary {
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub vendor_totals: VendorTotals,
    pub totals: TokenTotals,
    pub antigravity: TokenTotals,
    pub gemini: TokenTotals,
    pub codex: TokenTotals,
    pub claude: TokenTotals,
    #[serde(default)]
    pub grok: TokenTotals,
    #[serde(default)]
    pub kimi: TokenTotals,
    #[serde(default)]
    pub minimax: TokenTotals,
    #[serde(default)]
    pub codebuddy: TokenTotals,
    #[serde(default)]
    pub qoder: TokenTotals,
    #[serde(default)]
    pub trae: TokenTotals,
    #[serde(default)]
    pub commandcode: TokenTotals,
    #[serde(default)]
    pub workbuddy: TokenTotals,
    #[serde(default)]
    pub doubaowork: TokenTotals,
    #[serde(default)]
    pub dsh: TokenTotals,
    pub models: Vec<ModelUsageRow>,
    pub daily: Vec<DailyUsagePoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LocalTokenUsageReport {
    #[serde(default)]
    pub pricing_version: u64,
    pub provider_filter: String,
    pub scanned_at: String,
    pub scan_duration_ms: u64,
    pub antigravity_sessions: u64,
    pub gemini_sessions: u64,
    pub codex_sessions: u64,
    pub claude_sessions: u64,
    #[serde(default)]
    pub grok_sessions: u64,
    #[serde(default)]
    pub kimi_sessions: u64,
    #[serde(default)]
    pub minimax_sessions: u64,
    #[serde(default)]
    pub codebuddy_sessions: u64,
    #[serde(default)]
    pub qoder_sessions: u64,
    #[serde(default)]
    pub trae_sessions: u64,
    #[serde(default)]
    pub commandcode_sessions: u64,
    #[serde(default)]
    pub workbuddy_sessions: u64,
    #[serde(default)]
    pub doubaowork_sessions: u64,
    #[serde(default)]
    pub dsh_sessions: u64,
    pub today: RangeUsageSummary,
    pub last_7d: RangeUsageSummary,
    pub last_30d: RangeUsageSummary,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LocalTokenRangeReport {
    pub provider_filter: String,
    pub days: u32,
    pub scanned_at: String,
    pub scan_duration_ms: u64,
    pub summary: RangeUsageSummary,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HeatmapDayPoint {
    pub date: String,
    pub totals: TokenTotals,
    pub antigravity: TokenTotals,
    pub gemini: TokenTotals,
    pub codex: TokenTotals,
    pub claude: TokenTotals,
    #[serde(default)]
    pub grok: TokenTotals,
    #[serde(default)]
    pub kimi: TokenTotals,
    #[serde(default)]
    pub minimax: TokenTotals,
    #[serde(default)]
    pub codebuddy: TokenTotals,
    #[serde(default)]
    pub qoder: TokenTotals,
    #[serde(default)]
    pub trae: TokenTotals,
    #[serde(default)]
    pub commandcode: TokenTotals,
    #[serde(default)]
    pub workbuddy: TokenTotals,
    #[serde(default)]
    pub doubaowork: TokenTotals,
    #[serde(default)]
    pub dsh: TokenTotals,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HeatmapUsageReport {
    #[serde(default)]
    pub pricing_version: u64,
    #[serde(default)]
    pub schema_version: u32,
    pub today: String,
    pub days_scanned: u32,
    pub scanned_at: String,
    pub scan_duration_ms: u64,
    pub daily: Vec<HeatmapDayPoint>,
    #[serde(default)]
    pub models_30d: Vec<ModelUsageRow>,
    #[serde(default)]
    pub models_90d: Vec<ModelUsageRow>,
    #[serde(default)]
    pub models_180d: Vec<ModelUsageRow>,
}

#[derive(Debug, Clone)]
pub(crate) struct UsageEvent {
    pub local_date: NaiveDate,
    pub source: &'static str,
    pub model: String,
    pub totals: TokenTotals,
}

pub(crate) fn reprice_events(events: &mut [UsageEvent], catalog: &api_pricing::PriceCatalog) {
    for event in events {
        event.totals.api_estimate = ApiEstimate::default();
        let estimate = |input: &PriceInput| {
            catalog.estimate(event.source, &event.model, event.local_date, input)
        };
        if event.totals.price_inputs.is_empty() {
            if let Some(input) = event.totals.price_input() {
                event.totals.api_estimate = estimate(&input);
            }
        } else {
            for input in std::mem::take(&mut event.totals.price_inputs) {
                event.totals.api_estimate.add(&estimate(&input));
            }
        }
        event.totals.cache_write_tokens = None;
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
struct AgyUsageIds([Option<String>; 3]);

impl AgyUsageIds {
    fn from_fields(fields: &[(u64, ProtoVal<'_>)]) -> Self {
        Self([11, 12, 7].map(|tag| {
            let id = std::str::from_utf8(find_bytes(fields, tag)?).ok()?.trim();
            (id.len() >= 4
                && !id.chars().any(char::is_control)
                && !matches!(
                    id.to_ascii_lowercase().as_str(),
                    "unknown" | "null" | "none" | "default"
                )
                && !id.chars().all(|ch| ch == '0'))
            .then(|| id.to_owned())
        }))
    }

    fn count(&self) -> usize {
        self.0.iter().flatten().count()
    }

    fn compatible(&self, other: &Self) -> bool {
        self.0
            .iter()
            .zip(&other.0)
            .all(|(a, b)| a.as_ref().zip(b.as_ref()).is_none_or(|(a, b)| a == b))
    }
}

#[derive(Debug)]
struct AgyUsage {
    cache_write: Option<u64>,
    ids: AgyUsageIds,
    totals: TokenTotals,
    visible_output: bool,
}

#[derive(Debug, Default)]
struct AgyGenInfo {
    model: Option<String>,
    last_step_index: Option<i64>,
    timestamp: Option<DateTime<Utc>>,
    usages: Vec<(usize, Option<DateTime<Utc>>, AgyUsage)>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub(crate) enum AntigravityTimingGap {
    None,
    NonStreamingFlush,
    BufferedToolCall,
    BufferedThinking,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub(crate) struct AntigravityTiming {
    pub latency_ms: i64,
    pub ttft_ms: Option<i64>,
    pub decode_ms: Option<i64>,
    pub gap: AntigravityTimingGap,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub(crate) struct AntigravityRequest {
    pub(crate) session_id: String,
    pub(crate) local_date: NaiveDate,
    pub(crate) model: String,
    pub(crate) totals: TokenTotals,
    ids: AgyUsageIds,
    pub(crate) step: Option<i64>,
    pub(crate) attempt: usize,
    pub(crate) timestamp: DateTime<Utc>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) generation: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) timing: Option<AntigravityTiming>,
    time_rank: u8,
    native_usage: bool,
    visible_output: bool,
}

impl AntigravityRequest {
    fn new(
        session_id: &str,
        location: (Option<i64>, usize),
        time: (DateTime<Utc>, u8),
        model: Option<&str>,
        usage: AgyUsage,
        native_usage: bool,
    ) -> Self {
        Self {
            session_id: session_id.to_ascii_lowercase(),
            local_date: time.0.with_timezone(&Local).date_naive(),
            model: model.map_or_else(|| "antigravity".to_owned(), pretty_model_name),
            totals: usage.totals.with_cache_writes(usage.cache_write),
            ids: usage.ids,
            step: location.0,
            attempt: location.1,
            timestamp: time.0,
            generation: None,
            timing: None,
            time_rank: time.1,
            native_usage,
            visible_output: usage.visible_output,
        }
    }

    pub(crate) fn into_event(self) -> UsageEvent {
        UsageEvent {
            local_date: self.local_date,
            source: "antigravity",
            model: self.model,
            totals: self.totals,
        }
    }
}

#[derive(PartialEq, Eq, Hash)]
enum AgyRequestKey<'a> {
    Id(usize, &'a str),
    Step(&'a str, i64, usize),
    Generation(&'a str, i64, usize),
}

fn request_keys(request: &AntigravityRequest) -> impl Iterator<Item = AgyRequestKey<'_>> {
    request
        .ids
        .0
        .iter()
        .enumerate()
        .filter_map(|(tag, id)| id.as_deref().map(|id| AgyRequestKey::Id(tag, id)))
        .chain(
            request
                .step
                .map(|step| AgyRequestKey::Step(&request.session_id, step, request.attempt))
                .or_else(|| {
                    request.generation.map(|generation| {
                        AgyRequestKey::Generation(&request.session_id, generation, request.attempt)
                    })
                }),
        )
}

fn antigravity_model_has_effort(model: &str) -> bool {
    let lower = model.trim().to_ascii_lowercase();
    let parts = lower
        .strip_suffix(')')
        .and_then(|name| name.rsplit_once(" ("))
        .or_else(|| lower.rsplit_once('-'));
    parts.is_some_and(|(base, effort)| {
        matches!(
            effort,
            "minimal" | "low" | "medium" | "high" | "xhigh" | "max" | "thinking"
        ) && api_pricing::model_family(&lower) == api_pricing::model_family(base)
    })
}

pub(crate) fn merge_antigravity_requests<'a>(
    requests: impl IntoIterator<Item = &'a AntigravityRequest>,
) -> Vec<AntigravityRequest> {
    let mut sorted: Vec<_> = requests.into_iter().collect();
    // Anchor complete identities before considering partial records that could match
    // more than one attempt. Preserve source order for otherwise identical candidates.
    sorted.sort_by_key(|r| std::cmp::Reverse((r.ids.count(), r.native_usage)));
    let mut by_key: HashMap<AgyRequestKey<'_>, Vec<usize>> = HashMap::new();
    let mut groups: Vec<AntigravityRequest> = Vec::new();
    for request in sorted {
        let candidate = request_keys(request)
            .flat_map(|key| by_key.get(&key).into_iter().flatten().copied())
            .filter(|&index| request.ids.compatible(&groups[index].ids))
            .max_by_key(|&index| {
                let matched_ids = request
                    .ids
                    .0
                    .iter()
                    .zip(&groups[index].ids.0)
                    .filter(|(a, b)| a.is_some() && a == b)
                    .count();
                (matched_ids, std::cmp::Reverse(index))
            });
        let index = if let Some(index) = candidate {
            let group = &mut groups[index];
            for (target, source) in group.ids.0.iter_mut().zip(&request.ids.0) {
                if target.is_none() {
                    target.clone_from(source);
                }
            }
            let quality = |r: &AntigravityRequest| {
                (
                    r.native_usage,
                    r.totals
                        .output_tokens
                        .saturating_add(r.totals.reasoning_tokens),
                    r.totals.total_tokens,
                    r.visible_output,
                )
            };
            if quality(request) > quality(group) {
                group.totals.clone_from(&request.totals);
                group.native_usage = request.native_usage;
                group.visible_output = request.visible_output;
            }
            if (request.time_rank, std::cmp::Reverse(request.timestamp))
                > (group.time_rank, std::cmp::Reverse(group.timestamp))
            {
                group.local_date = request.local_date;
                group.timestamp = request.timestamp;
                group.time_rank = request.time_rank;
            }
            let resolved_model =
                api_pricing::is_missing_model(&group.model.to_ascii_lowercase(), "antigravity")
                    && !api_pricing::is_missing_model(
                        &request.model.to_ascii_lowercase(),
                        "antigravity",
                    );
            let more_specific_model = group.model != request.model
                && antigravity_model_has_effort(&request.model)
                && !antigravity_model_has_effort(&group.model)
                && api_pricing::model_family(&group.model)
                    == api_pricing::model_family(&request.model);
            if resolved_model || more_specific_model {
                group.model.clone_from(&request.model);
            }
            if group.timing.is_none() {
                group.timing = request.timing;
            }
            index
        } else {
            groups.push(request.clone());
            groups.len() - 1
        };

        for key in request_keys(request) {
            let candidates = by_key.entry(key).or_default();
            if !candidates.contains(&index) {
                candidates.push(index);
            }
        }
    }
    groups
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

fn resolve_antigravity_model(inner: &[(u64, ProtoVal<'_>)]) -> Option<String> {
    let base = find_bytes(inner, 19)
        .map(|b| String::from_utf8_lossy(b).trim().to_string())
        .filter(|s| !s.is_empty());
    let tiered = find_bytes(inner, 21)
        .map(|b| String::from_utf8_lossy(b).trim().to_string())
        .filter(|s| !s.is_empty());

    // Map known Antigravity orchestrator aliases to concrete model identifiers.
    let orchestrator_model = match base.as_deref() {
        Some("gemini-pro-orchestrator") => Some("gemini-4-carbon"),
        Some("gemini-pro-orchestrator-argon" | "gemini-pro-orchestrator-g1-pro") => {
            Some("gemini-4-argon")
        }
        Some("gemini-pro-orchestrator-neon") => Some("gemini-4-neon"),
        Some("gemini-flash-worker-agy") => Some("gemini-4-hydrogen"),
        _ => None,
    };

    let filtered_tiered = tiered.filter(|m| {
        let lower = m.to_ascii_lowercase();
        !(orchestrator_model.is_some()
            && (lower.contains("orchestrator")
                || matches!(lower.as_str(), "gemini-flash" | "gemini-flash-worker-agy")))
    });

    [
        filtered_tiered,
        orchestrator_model.map(str::to_string),
        base,
    ]
    .into_iter()
    .flatten()
    .find(|m| !m.is_empty() && !m.eq_ignore_ascii_case("unknown"))
}

/// Parse Antigravity protobuf `StepUsage` (used in both `gen_metadata` f4 and `steps.metadata` f9):
/// - tag 1: Model Enum ID (NOT tokens — intentionally ignored!)
/// - tag 2: fresh prompt input tokens
/// - tag 3: billed total output tokens (fallback when tag 10 is absent)
/// - tag 4: cache creation (write) tokens (folded into uncached input like Claude)
/// - tag 5: cache read tokens
/// - tag 9: thinking / reasoning output tokens
/// - tag 10: visible response output tokens
fn parse_antigravity_step_usage(usage_bytes: &[u8]) -> Option<AgyUsage> {
    let fields = parse_proto_fields(usage_bytes)?;
    let token = |tag| safe_tok(find_varint(&fields, tag));
    let visible = token(10);
    let totals = build_antigravity_totals(
        token(2).unwrap_or(0).saturating_add(token(4).unwrap_or(0)),
        token(5).unwrap_or(0),
        token(3).unwrap_or(0),
        visible,
        token(9).unwrap_or(0),
    )?;
    Some(AgyUsage {
        cache_write: Some(token(4).unwrap_or(0)),
        ids: AgyUsageIds::from_fields(&fields),
        totals,
        visible_output: visible.is_some_and(|value| value > 0),
    })
}

fn build_antigravity_totals(
    uncached_input: u64,
    cached_input: u64,
    billed_output: u64,
    text_output: Option<u64>,
    reasoning: u64,
) -> Option<TokenTotals> {
    // Some incomplete attempts report only reasoning; others report billed output
    // and omit visible output. Take the larger observed output without counting it twice.
    let output = billed_output
        .max(text_output.unwrap_or(0).saturating_add(reasoning))
        .saturating_sub(reasoning);
    let total = uncached_input
        .saturating_add(cached_input)
        .saturating_add(output)
        .saturating_add(reasoning);
    (total > 0).then_some(TokenTotals {
        input_tokens: uncached_input,
        cached_input_tokens: cached_input,
        output_tokens: output,
        reasoning_tokens: reasoning,
        total_tokens: total,
        turns: 1,
        api_estimate: Default::default(),
        cache_write_tokens: None,
        price_inputs: Vec::new(),
    })
}

fn antigravity_attempts(
    fields: &[(u64, ProtoVal<'_>)],
    usage_tag: u64,
    retry_tag: u64,
) -> Vec<(usize, Option<DateTime<Utc>>, AgyUsage)> {
    let mut attempts = Vec::new();
    if let Some(usage) = find_bytes(fields, usage_tag).and_then(parse_antigravity_step_usage) {
        attempts.push((0, None, usage));
    }
    for (index, retry) in fields
        .iter()
        .filter_map(|(tag, field)| match field {
            ProtoVal::Bytes(bytes) if *tag == retry_tag => Some(*bytes),
            _ => None,
        })
        .enumerate()
    {
        let Some(retry) = parse_proto_fields(retry) else {
            continue;
        };
        if let Some(usage) = find_bytes(&retry, 2).and_then(parse_antigravity_step_usage) {
            let timestamp = find_bytes(&retry, 7).and_then(parse_antigravity_timestamp);
            attempts.push((index + 1, timestamp, usage));
        }
    }
    attempts
}

/// Extract native use from the Antigravity SQLite generation envelope.
fn extract_antigravity_gen_info(buf: &[u8]) -> Option<AgyGenInfo> {
    let root = parse_proto_fields(buf)?;
    let inner = parse_proto_fields(find_bytes(&root, 1)?)?;
    let last_step_index = inner.iter().find_map(|(number, field)| {
        let ProtoVal::Bytes(bytes) = field else {
            return None;
        };
        if *number != 20 {
            return None;
        }
        let field = parse_proto_fields(bytes)?;
        if find_bytes(&field, 1)? != b"last_step_index" {
            return None;
        }
        std::str::from_utf8(find_bytes(&field, 2)?)
            .ok()?
            .trim()
            .parse()
            .ok()
    });
    let timestamp = find_bytes(&inner, 9)
        .and_then(parse_proto_fields)
        .and_then(|dates| find_bytes(&dates, 4).and_then(parse_antigravity_timestamp));
    Some(AgyGenInfo {
        model: resolve_antigravity_model(&inner),
        last_step_index,
        timestamp,
        usages: antigravity_attempts(&inner, 4, 17),
    })
}

fn parse_antigravity_timestamp(bytes: &[u8]) -> Option<DateTime<Utc>> {
    let mut seconds = None;
    let mut nanos = None;
    let mut offset = 0;
    while offset < bytes.len() {
        let (wire_tag, next) = decode_varint(bytes, offset)?;
        let (value, next) = decode_varint(bytes, next)?;
        match wire_tag {
            8 if seconds.is_none() => seconds = Some(i64::try_from(value).ok()?),
            16 if nanos.is_none() => nanos = Some(u32::try_from(value).ok()?),
            _ => return None,
        }
        offset = next;
    }
    let seconds = seconds?;
    let nanos = nanos.unwrap_or(0);
    if !(1_577_836_800..=4_102_444_800).contains(&seconds) || nanos >= 1_000_000_000 {
        return None;
    }
    Utc.timestamp_opt(seconds, nanos).single()
}

struct AgyStep {
    index: i64,
    step_type: i64,
    generation: Option<i64>,
    borrowed: bool,
    date: Option<DateTime<Utc>>,
    model: Option<String>,
    usages: Vec<(usize, Option<DateTime<Utc>>, AgyUsage)>,
}

// An old session database may only have one of the two tables.
fn read_antigravity_rows<T>(
    conn: &Connection,
    sql: &str,
    row: impl FnMut(&rusqlite::Row<'_>) -> rusqlite::Result<T>,
) -> Result<Vec<T>, String> {
    let mut statement = match conn.prepare(sql) {
        Ok(statement) => statement,
        Err(error) if error.to_string().contains("no such table") => return Ok(Vec::new()),
        Err(error) => return Err(error.to_string()),
    };
    let rows = statement
        .query_map([], row)
        .map_err(|error| error.to_string())?;
    let mut output = Vec::new();
    for row in rows {
        match row {
            Ok(row) => output.push(row),
            Err(error) => return Err(error.to_string()),
        }
    }
    Ok(output)
}

fn read_antigravity_steps(
    conn: &Connection,
    session_id: &str,
) -> Result<Vec<AgyStep>, String> {
    let rows = read_antigravity_rows(
        conn,
        "SELECT idx, step_type, metadata FROM steps WHERE metadata IS NOT NULL ORDER BY idx",
        |row| Ok((row.get(0)?, row.get(1)?, row.get::<_, Vec<u8>>(2)?)),
    )?;
    let mut steps = Vec::new();
    for (index, step_type, blob) in rows {
        let Some(fields) = parse_proto_fields(&blob) else {
            continue;
        };
        let reference = find_bytes(&fields, 20).and_then(parse_proto_fields);
        let generation = reference
            .as_ref()
            .and_then(|reference| i64::try_from(find_varint(reference, 3).unwrap_or(0)).ok());
        let borrowed = reference
            .as_ref()
            .and_then(|reference| std::str::from_utf8(find_bytes(reference, 4)?).ok())
            .is_some_and(|source| !source.is_empty() && !source.eq_ignore_ascii_case(session_id));
        let model = find_bytes(&fields, 24)
            .and_then(parse_proto_fields)
            .and_then(|model| {
                [12, 8]
                    .into_iter()
                    .filter_map(|tag| std::str::from_utf8(find_bytes(&model, tag)?).ok())
                    .find(|name| {
                        !name.is_empty()
                            && !name.starts_with("model_")
                            && !name.starts_with("model-")
                            && !name.contains("orchestrator")
                    })
                    .map(str::to_owned)
            });
        let date = [8, 1]
            .into_iter()
            .find_map(|tag| find_bytes(&fields, tag).and_then(parse_antigravity_timestamp));
        let usages = antigravity_attempts(&fields, 9, 28);
        if !usages.is_empty() || generation.is_some() || step_type == 15 {
            steps.push(AgyStep {
                index,
                step_type,
                generation,
                borrowed,
                date,
                model,
                usages,
            });
        }
    }
    Ok(steps)
}

pub(crate) fn pretty_model_name(raw: &str) -> String {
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

fn file_recently_modified(path: &Path, cutoff: SystemTime) -> bool {
    path.metadata()
        .and_then(|m| m.modified())
        .map(|mtime| mtime >= cutoff)
        .unwrap_or(false)
}

fn any_recently_modified(paths: &[PathBuf], cutoff: SystemTime) -> bool {
    paths.iter().any(|p| file_recently_modified(p, cutoff))
}

fn collect_antigravity_roots(home: &Path) -> Vec<PathBuf> {
    let mut roots: Vec<PathBuf> = Vec::new();
    let gemini = home.join(".gemini");
    for sub in [
        "antigravity",
        "antigravity-cli",
        "antigravity-ide",
        "antigravity-insiders",
        "antigravity-acp",
    ] {
        let base = gemini.join(sub);
        if base.join("conversations").is_dir() || base.join("brain").is_dir() {
            roots.push(base);
        }
    }

    // Also include T3 Code Antigravity ACP profiles (userdata & dev) if present
    for t3_tier in ["userdata", "dev"] {
        let t3_parent = home
            .join(".t3")
            .join(t3_tier)
            .join("providers")
            .join("antigravity");
        if let Ok(entries) = fs::read_dir(&t3_parent) {
            for entry in entries.flatten() {
                let base = entry.path().join("antigravity-acp");
                if base.join("conversations").is_dir() || base.join("brain").is_dir() {
                    roots.push(base);
                }
            }
        }
    }

    // Deduplicate by canonical path
    let mut seen = HashSet::new();
    roots.retain(|base| {
        let key = fs::canonicalize(base).unwrap_or_else(|_| base.clone());
        seen.insert(key)
    });
    roots
}

#[derive(Debug, Clone)]
pub(crate) struct AntigravityCandidate {
    pub uuid: String,
    pub key: String,
    pub db_path: PathBuf,
    pub wal_path: PathBuf,
    pub transcript_full: PathBuf,
    pub transcript_compact: PathBuf,
}

pub(crate) fn collect_antigravity_candidates(
    home: &Path,
    cutoff_sys: SystemTime,
) -> Vec<AntigravityCandidate> {
    let mut seen_paths = HashSet::new();
    let mut worklist: Vec<AntigravityCandidate> = Vec::new();

    for base_dir in collect_antigravity_roots(home) {
        let conv_dir = base_dir.join("conversations");
        let brain_dir = base_dir.join("brain");

        // Collect all session UUIDs present in conversations/*.db or brain/<uuid>.
        let mut uuids: Vec<String> = Vec::new();
        let mut local_seen: HashSet<String> = HashSet::new();

        if let Ok(entries) = fs::read_dir(&conv_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                let is_db = path
                    .extension()
                    .and_then(|e| e.to_str())
                    .is_some_and(|e| e.eq_ignore_ascii_case("db"));
                if is_db && path.is_file() {
                    if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
                        let key = stem.to_ascii_lowercase();
                        if local_seen.insert(key) {
                            uuids.push(stem.to_string());
                        }
                    }
                }
            }
        }

        if let Ok(entries) = fs::read_dir(&brain_dir) {
            for entry in entries.flatten() {
                if let Ok(ft) = entry.file_type() {
                    if ft.is_dir() {
                        if let Some(name) = entry.file_name().to_str() {
                            let key = name.to_ascii_lowercase();
                            if local_seen.insert(key) {
                                uuids.push(name.to_string());
                            }
                        }
                    }
                }
            }
        }

        uuids.sort_by_cached_key(|u| u.to_ascii_lowercase());

        for uuid in uuids {
            let db_path = conv_dir.join(format!("{uuid}.db"));
            let mut wal_os = db_path.as_os_str().to_os_string();
            wal_os.push("-wal");
            let wal_path = PathBuf::from(wal_os);
            let logs_dir = brain_dir.join(&uuid).join(".system_generated").join("logs");
            let transcript_full = logs_dir.join("transcript_full.jsonl");
            let transcript_compact = logs_dir.join("transcript.jsonl");

            if !any_recently_modified(
                &[
                    db_path.clone(),
                    wal_path.clone(),
                    transcript_full.clone(),
                    transcript_compact.clone(),
                ],
                cutoff_sys,
            ) {
                continue;
            }

            let path = fs::canonicalize(&db_path).unwrap_or_else(|_| db_path.clone());
            let key = path.to_string_lossy().into_owned();
            if !seen_paths.insert(key.clone()) {
                continue;
            }

            worklist.push(AntigravityCandidate {
                uuid,
                key,
                db_path,
                wal_path,
                transcript_full,
                transcript_compact,
            });
        }
    }

    worklist
}

#[derive(Default)]
struct AgyTranscriptStep {
    time: Option<DateTime<Utc>>,
    model: Option<String>,
    totals: Option<TokenTotals>,
}

fn antigravity_transcript_steps(full: &Path, compact: &Path) -> BTreeMap<i64, AgyTranscriptStep> {
    let mut output = BTreeMap::new();
    let transcript = fs::File::open(full).or_else(|_| fs::File::open(compact));
    let Ok(transcript) = transcript else {
        return output;
    };
    use std::io::BufRead;

    for line in std::io::BufReader::new(transcript)
        .lines()
        .map_while(Result::ok)
    {
        if !line.contains("PLANNER_RESPONSE") {
            continue;
        }
        let Ok(row) = serde_json::from_str::<Value>(&line) else {
            continue;
        };
        if row.get("type").and_then(Value::as_str) != Some("PLANNER_RESPONSE") {
            continue;
        }
        let Some(index) = row.get("step_index").and_then(Value::as_i64) else {
            continue;
        };
        let time = row
            .get("created_at")
            .and_then(Value::as_str)
            .and_then(|value| DateTime::parse_from_rfc3339(value).ok())
            .map(|value| value.with_timezone(&Utc));
        let token = |key| safe_tok(row.get(key).and_then(Value::as_u64));
        let totals = token("input_tokens")
            .zip(token("cache_read_tokens"))
            .zip(token("output_tokens"))
            .and_then(|((input, cached), output)| {
                build_antigravity_totals(input, cached, output, None, 0)
            });
        let entry = output
            .entry(index)
            .or_insert_with(AgyTranscriptStep::default);
        if let Some(time) = time {
            entry.time = Some(time);
        }
        if let Some(model) = row
            .get("model")
            .and_then(Value::as_str)
            .filter(|m| !m.is_empty())
        {
            entry.model = Some(model.to_owned());
        }
        if totals.as_ref().is_some_and(|totals| {
            entry
                .totals
                .as_ref()
                .is_none_or(|old| totals.total_tokens >= old.total_tokens)
        }) {
            entry.totals = totals;
        }
    }
    output
}

type AgyDatabaseRows = (BTreeMap<i64, AgyGenInfo>, Vec<AgyStep>);

fn read_antigravity_session(
    conn: &Connection,
    uuid: &str,
) -> Result<AgyDatabaseRows, String> {
    let generations = read_antigravity_rows(
        conn,
        "SELECT idx, data FROM gen_metadata ORDER BY idx",
        |row| Ok((row.get(0)?, row.get::<_, Vec<u8>>(1)?)),
    )?
    .into_iter()
    .filter_map(|(index, bytes)| extract_antigravity_gen_info(&bytes).map(|record| (index, record)))
    .collect();
    let steps = read_antigravity_steps(conn, uuid)?;
    Ok((generations, steps))
}

pub(crate) fn try_scan_single_antigravity_session(
    uuid: &str,
    db_path: &Path,
    transcript_full: &Path,
    transcript_compact: &Path,
    cutoff_date: NaiveDate,
) -> Result<Vec<AntigravityRequest>, String> {
    let transcript = antigravity_transcript_steps(transcript_full, transcript_compact);
    let (generations, steps) = if db_path.try_exists().map_err(|e| e.to_string())? {
        let conn = crate::log_db::open(db_path)?;
        read_antigravity_session(&conn, uuid)?
    } else {
        (BTreeMap::new(), Vec::new())
    };

    let mut requests = Vec::new();
    let mut borrowed_steps = HashSet::new();
    let mut borrowed_generations = HashSet::new();
    let mut borrowed_ids = Vec::new();
    let mut generation_steps = HashMap::new();
    let mut step_dates = HashMap::new();
    let mut represented_steps = HashSet::new();
    for step in steps {
        if step.borrowed {
            borrowed_steps.insert(step.index);
            borrowed_generations.extend(step.generation);
            borrowed_ids.extend(
                step.usages
                    .into_iter()
                    .filter_map(|(_, _, usage)| (usage.ids.count() > 0).then_some(usage.ids)),
            );
            continue;
        }
        if let Some(index) = step.generation {
            generation_steps
                .entry(index)
                .and_modify(|previous| *previous = None)
                .or_insert(Some(step.index));
        }
        let generation = step.generation.and_then(|index| generations.get(&index));
        let context = transcript.get(&step.index);
        let date = step
            .date
            .map(|time| (time, 3))
            .or_else(|| context.and_then(|row| row.time).map(|time| (time, 2)))
            .or_else(|| {
                generation
                    .and_then(|row| row.timestamp)
                    .map(|time| (time, 1))
            });
        if let Some(date) = date {
            step_dates.insert(step.index, date);
        }
        let generated_model = generation.and_then(|row| row.model.as_ref());
        let model = match (step.model, generated_model) {
            (Some(step_model), Some(generated_model))
                if api_pricing::model_family(&step_model)
                    == api_pricing::model_family(generated_model)
                    && (antigravity_model_has_effort(generated_model)
                        || !antigravity_model_has_effort(&step_model)) =>
            {
                // The generation metadata carries this request's reasoning tier.
                Some(generated_model.clone())
            }
            (Some(step_model), _)
                if !api_pricing::is_missing_model(
                    &step_model.to_ascii_lowercase(),
                    "antigravity",
                ) =>
            {
                Some(step_model)
            }
            (step_model, model) => model
                .cloned()
                .or_else(|| context.and_then(|row| row.model.clone()))
                .or(step_model),
        };
        for (attempt, own_time, usage) in step.usages {
            if attempt == 0 && step.step_type != 15 && usage.ids.count() == 0 {
                continue;
            }
            let Some(time) = own_time.map(|time| (time, 4)).or(date) else {
                continue;
            };
            if attempt == 0 {
                represented_steps.insert(step.index);
            }
            requests.push(AntigravityRequest::new(
                uuid,
                (Some(step.index), attempt),
                time,
                model.as_deref(),
                usage,
                true,
            ));
        }
    }

    for (index, generation) in generations {
        if borrowed_generations.contains(&index) && !generation_steps.contains_key(&index) {
            continue;
        }
        let step = generation_steps.get(&index).copied().flatten().or_else(|| {
            generation
                .last_step_index
                .and_then(|index| index.checked_add(1))
        });
        if step.is_some_and(|step| borrowed_steps.contains(&step)) {
            continue;
        }
        let context = step.and_then(|step| transcript.get(&step));
        let date = generation
            .timestamp
            .map(|time| (time, 3))
            .or_else(|| step.and_then(|step| step_dates.get(&step).copied()))
            .or_else(|| context.and_then(|row| row.time).map(|time| (time, 2)));
        for (attempt, own_time, usage) in generation.usages {
            if borrowed_ids.iter().any(|ids| {
                ids.compatible(&usage.ids)
                    && ids
                        .0
                        .iter()
                        .zip(&usage.ids.0)
                        .any(|(a, b)| a.is_some() && a == b)
            }) {
                continue;
            }
            let Some(time) = own_time.map(|time| (time, 4)).or(date) else {
                continue;
            };
            if attempt == 0 {
                represented_steps.extend(step);
            }
            let model = generation
                .model
                .as_deref()
                .or_else(|| context.and_then(|row| row.model.as_deref()));
            let mut request = AntigravityRequest::new(
                uuid,
                (step, attempt),
                time,
                model,
                usage,
                true,
            );
            request.generation = Some(index);
            requests.push(request);
        }
    }

    for (step, record) in transcript {
        if borrowed_steps.contains(&step) || represented_steps.contains(&step) {
            continue;
        }
        if let (Some(time), Some(totals)) = (record.time, record.totals) {
            requests.push(AntigravityRequest::new(
                uuid,
                (Some(step), 0),
                (time, 2),
                record.model.as_deref(),
                AgyUsage {
                    cache_write: None,
                    ids: AgyUsageIds::default(),
                    totals,
                    visible_output: false,
                },
                false,
            ));
        }
    }
    // Keep a small boundary margin so different encodings of the same timestamp can
    // still be merged before the caller applies its exact reporting window.
    let boundary = cutoff_date.pred_opt().unwrap_or(cutoff_date);
    requests.retain(|request| request.local_date >= boundary);
    Ok(requests)
}

fn scan_antigravity_sessions(
    home: &Path,
    cutoff_date: NaiveDate,
    cutoff_sys: SystemTime,
    events: &mut Vec<UsageEvent>,
) -> u64 {
    let worklist = collect_antigravity_candidates(home, cutoff_sys);
    let worker_count = std::thread::available_parallelism()
        .map_or(4, |n| n.get())
        .clamp(1, 4);
    if worklist.is_empty() {
        return 0;
    }
    let chunk_size = worklist.len().div_ceil(worker_count);
    let parts: Vec<Vec<AntigravityRequest>> = std::thread::scope(|scope| {
        let handles: Vec<_> = worklist
            .chunks(chunk_size)
            .map(|chunk| {
                scope.spawn(move || {
                    chunk
                        .iter()
                        .filter_map(|candidate| {
                            try_scan_single_antigravity_session(
                                &candidate.uuid,
                                &candidate.db_path,
                                &candidate.transcript_full,
                                &candidate.transcript_compact,
                                cutoff_date,
                            )
                            .ok()
                        })
                        .flatten()
                        .collect()
                })
            })
            .collect();
        handles
            .into_iter()
            .filter_map(|handle| handle.join().ok())
            .collect()
    });
    let mut sessions = HashSet::new();
    for request in merge_antigravity_requests(parts.iter().flatten()) {
        if request.local_date >= cutoff_date {
            sessions.insert(request.session_id.clone());
            events.push(request.into_event());
        }
    }
    sessions.len() as u64
}

fn val_u64(obj: &Value, key: &str) -> u64 {
    obj.get(key)
        .and_then(Value::as_u64)
        .filter(|&count| count <= 1_000_000_000)
        .unwrap_or(0)
}

fn is_gemini_session_file(path: &Path) -> bool {
    let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
        return false;
    };
    if !name.starts_with("session-") {
        return false;
    }
    match path.extension().and_then(|e| e.to_str()) {
        Some(ext) if ext.eq_ignore_ascii_case("jsonl") => true,
        Some(ext) if ext.eq_ignore_ascii_case("json") => !path.with_extension("jsonl").exists(),
        _ => false,
    }
}

#[cfg(test)]
#[derive(Default)]
struct GeminiMessageLog {
    messages: Vec<Value>,
    index: HashMap<String, usize>,
}

#[cfg(test)]
impl GeminiMessageLog {
    fn upsert(&mut self, msg: Value) {
        let Some(id) = msg.get("id").and_then(Value::as_str).map(str::to_string) else {
            return;
        };
        match self.index.get(&id) {
            Some(&i) => self.messages[i] = msg,
            None => {
                self.index.insert(id, self.messages.len());
                self.messages.push(msg);
            }
        }
    }

    fn rewind_to(&mut self, id: &str) {
        let len = self.index.get(id).copied().unwrap_or(0);
        self.messages.truncate(len);
        self.index.retain(|_, i| *i < len);
    }

    fn reset(&mut self, list: Vec<Value>) {
        self.messages.clear();
        self.index.clear();
        for msg in list {
            self.upsert(msg);
        }
    }
}

/// Parse either a legacy Gemini CLI `session-*.json` document or a modern `session-*.jsonl`
/// append-only log (supporting `$set`, `$rewindTo`, and per-`id` message upserts).
#[cfg(test)]
pub(crate) fn parse_gemini_session_document(data: &str) -> Option<Value> {
    if let Ok(Value::Object(mut map)) = serde_json::from_str::<Value>(data) {
        map.entry("messages")
            .or_insert_with(|| Value::Array(Vec::new()));
        return Some(Value::Object(map));
    }

    let mut metadata = serde_json::Map::new();
    let mut log = GeminiMessageLog::default();
    let mut seen_record = false;

    for line in data.lines() {
        let Ok(Value::Object(mut record)) = serde_json::from_str::<Value>(line) else {
            continue;
        };
        seen_record = true;
        if let Some(id) = record.get("$rewindTo").and_then(Value::as_str) {
            log.rewind_to(id);
        } else if record.get("id").is_some_and(Value::is_string) {
            log.upsert(Value::Object(record));
        } else if let Some(Value::Object(mut set)) = record.remove("$set") {
            if let Some(Value::Array(list)) = set.remove("messages") {
                log.reset(list);
            }
            metadata.extend(set);
        } else if record.get("sessionId").is_some_and(Value::is_string) {
            if let Some(Value::Array(list)) = record.remove("messages") {
                for msg in list {
                    log.upsert(msg);
                }
            }
            metadata.extend(record);
        }
    }

    if !seen_record {
        return None;
    }
    metadata.insert("messages".to_string(), Value::Array(log.messages));
    Some(Value::Object(metadata))
}

fn gemini_usage_totals(message: &Value) -> Option<TokenTotals> {
    let tokens = message.get("tokens").filter(|tokens| tokens.is_object())?;
    let raw_input = val_u64(tokens, "input");
    let cached = val_u64(tokens, "cached").min(raw_input);
    let output = val_u64(tokens, "output");
    let reasoning = val_u64(tokens, "thoughts");
    let total = raw_input.saturating_add(output).saturating_add(reasoning);
    let tool = val_u64(tokens, "tool");
    let reported = val_u64(tokens, "total");
    let extra_input = if total == 0 {
        tool.max(reported)
    } else if reported > total && total.saturating_add(tool) == reported {
        tool
    } else {
        0
    };
    let total = total.saturating_add(extra_input);
    (total > 0).then_some(TokenTotals {
        input_tokens: raw_input.saturating_sub(cached).saturating_add(extra_input),
        cached_input_tokens: cached,
        output_tokens: output,
        reasoning_tokens: reasoning,
        total_tokens: total,
        turns: 1,
        api_estimate: Default::default(),
        cache_write_tokens: None,
        price_inputs: Vec::new(),
    })
}

#[derive(Default)]
struct GeminiUsageHistory {
    messages: Vec<Value>,
    positions: HashMap<String, usize>,
}

impl GeminiUsageHistory {
    fn record(&mut self, message: Value) {
        let Some(usage) = gemini_usage_totals(&message) else {
            return;
        };
        let id = message
            .get("id")
            .and_then(Value::as_str)
            .filter(|id| !id.is_empty())
            .map(|id| format!("id:{id}"))
            .or_else(|| {
                // A legacy snapshot can repeat the same anonymous message in a reset.
                let timestamp = message.get("timestamp")?.as_str()?;
                let model = message.get("model").and_then(Value::as_str).unwrap_or("");
                Some(format!(
                    "snapshot:{timestamp}:{model}:{}",
                    message.get("tokens")?
                ))
            });
        if let Some(id) = id {
            if let Some(&position) = self.positions.get(&id) {
                let old = &mut self.messages[position];
                if usage.total_tokens
                    > gemini_usage_totals(old).map_or(0, |totals| totals.total_tokens)
                {
                    *old = message;
                }
                return;
            }
            self.positions.insert(id, self.messages.len());
        }
        self.messages.push(message);
    }
}

// Rewind and set change the visible chat. They cannot reverse requests already made.
fn parse_gemini_usage_document(data: &str) -> std::io::Result<(String, Vec<Value>)> {
    let mut history = GeminiUsageHistory::default();
    let mut session_id = String::new();
    let mut record = |mut row: Value| {
        if let Some(set) = row.get_mut("$set") {
            row = set.take();
        }
        if let Some(id) = row
            .get("sessionId")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|id| !id.is_empty())
        {
            session_id = id.to_owned();
        }
        if let Some(messages) = row
            .get_mut("messages")
            .and_then(Value::as_array_mut)
            .map(std::mem::take)
        {
            for message in messages {
                history.record(message);
            }
        } else if row.get("tokens").is_some() {
            history.record(row);
        }
    };
    if let Ok(json) = serde_json::from_str(data) {
        record(json);
    } else {
        let mut read_object = false;
        for line in data.lines() {
            if let Ok(row @ Value::Object(_)) = serde_json::from_str(line) {
                record(row);
                read_object = true;
            }
        }
        if !read_object && !data.trim().is_empty() {
            return Err(std::io::Error::new(
                std::io::ErrorKind::InvalidData,
                "No valid Gemini session records",
            ));
        }
    }
    Ok((session_id, history.messages))
}

#[derive(Debug, Clone)]
pub(crate) struct GeminiParsedTurn {
    pub ts_ms: i64,
    pub local_date: NaiveDate,
    pub msg_id: Option<String>,
    pub model: String,
    pub totals: TokenTotals,
}

pub(crate) fn collect_gemini_candidates(home: &Path, cutoff_sys: SystemTime) -> Vec<PathBuf> {
    let tmp_dir = home.join(".gemini").join("tmp");
    let Ok(projects) = fs::read_dir(&tmp_dir) else {
        return Vec::new();
    };
    let mut out = Vec::new();
    for proj in projects.flatten() {
        let chats_dir = proj.path().join("chats");
        let Ok(files) = fs::read_dir(&chats_dir) else {
            continue;
        };
        for file in files.flatten() {
            let path = file.path();
            if path.is_file()
                && is_gemini_session_file(&path)
                && file_recently_modified(&path, cutoff_sys)
            {
                out.push(path);
            }
        }
    }
    out.sort();
    out
}

pub(crate) fn parse_gemini_candidate_file(
    path: &Path,
    cutoff_date: NaiveDate,
) -> (String, Vec<GeminiParsedTurn>) {
    try_parse_gemini_candidate_file(path, cutoff_date).unwrap_or_default()
}

pub(crate) fn try_parse_gemini_candidate_file(
    path: &Path,
    cutoff_date: NaiveDate,
) -> std::io::Result<(String, Vec<GeminiParsedTurn>)> {
    let raw = fs::read_to_string(path)?;
    let (session_id, messages) = parse_gemini_usage_document(&raw)?;
    let mut turns = Vec::new();
    let mut last_model = String::from("gemini");

    for msg in messages {
        if let Some(msg_type) = msg.get("type").and_then(Value::as_str) {
            if msg_type != "gemini" {
                continue;
            }
        }
        if let Some(m) = msg.get("model").and_then(Value::as_str) {
            if !m.trim().is_empty() {
                last_model = pretty_model_name(m);
            }
        }
        let Some(totals) = gemini_usage_totals(&msg) else {
            continue;
        };
        let msg_id = msg
            .get("id")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);
        let Some(ts) = msg.get("timestamp").and_then(Value::as_str) else {
            continue;
        };
        let Ok(timestamp) = DateTime::parse_from_rfc3339(ts) else {
            continue;
        };
        let local_date = timestamp.with_timezone(&Local).date_naive();
        if local_date < cutoff_date {
            continue;
        }

        turns.push(GeminiParsedTurn {
            ts_ms: timestamp.timestamp_millis(),
            local_date,
            msg_id,
            model: last_model.clone(),
            totals: totals,
        });
    }

    Ok((session_id, turns))
}

fn scan_gemini_cli_sessions(
    home: &Path,
    cutoff_date: NaiveDate,
    cutoff_sys: SystemTime,
    events: &mut Vec<UsageEvent>,
) -> u64 {
    let mut sessions = HashSet::new();
    let mut by_message: HashMap<(String, String), GeminiParsedTurn> = HashMap::new();
    let mut unique = Vec::new();
    for path in collect_gemini_candidates(home, cutoff_sys) {
        let (session, turns) =
            parse_gemini_candidate_file(&path, cutoff_date.pred_opt().unwrap_or(cutoff_date));
        let session = if session.is_empty() {
            path.to_string_lossy().into_owned()
        } else {
            session
        };
        for mut turn in turns {
            if let Some(msg_id) = turn.msg_id.take() {
                let winner = by_message.entry((session.clone(), msg_id));
                match winner {
                    std::collections::hash_map::Entry::Vacant(entry) => {
                        entry.insert(turn);
                    }
                    std::collections::hash_map::Entry::Occupied(mut entry) => {
                        if turn.totals.total_tokens > entry.get().totals.total_tokens {
                            entry.insert(turn);
                        }
                    }
                }
            } else {
                unique.push((session.clone(), turn));
            }
        }
    }
    for (session, turn) in unique.into_iter().chain(
        by_message
            .into_iter()
            .map(|((session, _), turn)| (session, turn)),
    ) {
        if turn.local_date < cutoff_date {
            continue;
        }
        sessions.insert(session);
        events.push(UsageEvent {
            local_date: turn.local_date,
            source: "gemini",
            model: turn.model,
            totals: turn.totals,
        });
    }
    sessions.len() as u64
}

pub(crate) fn aggregate_range(events: &[UsageEvent], today: NaiveDate, days: i64) -> RangeUsageSummary {
    let limit = if days > SCAN_DAYS { 12 } else { 8 };
    aggregate_model_range(events, today, days, limit)
}

/// The scrollable ranking needs all rows. Keep the compact overview's per-source limit.
pub(crate) fn aggregate_model_range(
    events: &[UsageEvent],
    today: NaiveDate,
    days: i64,
    per_source_limit: usize,
) -> RangeUsageSummary {
    let start_date = today - ChronoDuration::days(days - 1);
    let mut totals = TokenTotals::default();
    let mut antigravity = TokenTotals::default();
    let mut gemini = TokenTotals::default();
    let mut codex = TokenTotals::default();
    let mut claude = TokenTotals::default();
    let mut grok = TokenTotals::default();
    let mut kimi = TokenTotals::default();
    let mut minimax = TokenTotals::default();
    let mut codebuddy = TokenTotals::default();
    let mut qoder = TokenTotals::default();
    let mut trae = TokenTotals::default();
    let mut commandcode = TokenTotals::default();
    let mut workbuddy = TokenTotals::default();
    let mut doubaowork = TokenTotals::default();
    let mut dsh = TokenTotals::default();
    let mut by_model: HashMap<(String, String), TokenTotals> = HashMap::new();
    let mut vendor_totals = VendorTotals::new();
    let mut by_day: BTreeMap<NaiveDate, [TokenTotals; 14]> = BTreeMap::new();

    for d in 0..days {
        let day = start_date + ChronoDuration::days(d);
        by_day.insert(day, std::array::from_fn(|_| TokenTotals::default()));
    }

    for ev in events {
        if ev.local_date < start_date || ev.local_date > today {
            continue;
        }
        totals.add(&ev.totals);
        if per_source_limit == usize::MAX {
            record_vendor(
                &mut vendor_totals,
                &ev.totals.api_estimate,
                ev.totals.total_tokens,
                ev.totals.turns,
            );
        }
        match ev.source {
            "antigravity" => antigravity.add(&ev.totals),
            "gemini" => gemini.add(&ev.totals),
            "codex" => codex.add(&ev.totals),
            "claude" => claude.add(&ev.totals),
            "grok" => grok.add(&ev.totals),
            "kimi" => kimi.add(&ev.totals),
            "minimax" => minimax.add(&ev.totals),
            "codebuddy" => codebuddy.add(&ev.totals),
            "qoder" => qoder.add(&ev.totals),
            "trae" => trae.add(&ev.totals),
            "commandcode" => commandcode.add(&ev.totals),
            "workbuddy" => workbuddy.add(&ev.totals),
            "doubaowork" => doubaowork.add(&ev.totals),
            "dsh" => dsh.add(&ev.totals),
            _ => {}
        }
        by_model
            .entry((ev.source.to_string(), api_pricing::model_family(&ev.model).into_owned()))
            .or_default()
            .add(&ev.totals);

        if let Some(entry) = by_day.get_mut(&ev.local_date) {
            match ev.source {
                "antigravity" => entry[0].add(&ev.totals),
                "gemini" => entry[1].add(&ev.totals),
                "codex" => entry[2].add(&ev.totals),
                "claude" => entry[3].add(&ev.totals),
                "grok" => entry[4].add(&ev.totals),
                "kimi" => entry[5].add(&ev.totals),
                "minimax" => entry[6].add(&ev.totals),
                "codebuddy" => entry[7].add(&ev.totals),
                "qoder" => entry[8].add(&ev.totals),
                "trae" => entry[9].add(&ev.totals),
                "commandcode" => entry[10].add(&ev.totals),
                "workbuddy" => entry[11].add(&ev.totals),
                "doubaowork" => entry[12].add(&ev.totals),
                "dsh" => entry[13].add(&ev.totals),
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
        rows.truncate(per_source_limit);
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
        .map(
            |(
                d,
                [
                    agy_tot,
                    gem_tot,
                    codex_tot,
                    claude_tot,
                    grok_tot,
                    kimi_tot,
                    minimax_tot,
                    codebuddy_tot,
                    qoder_tot,
                    trae_tot,
                    commandcode_tot,
                    workbuddy_tot,
                    doubaowork_tot,
                    dsh_tot,
                ],
            )| {
                let mut day_totals = TokenTotals::default();
                day_totals.add(&agy_tot);
                day_totals.add(&gem_tot);
                day_totals.add(&codex_tot);
                day_totals.add(&claude_tot);
                day_totals.add(&grok_tot);
                day_totals.add(&kimi_tot);
                day_totals.add(&minimax_tot);
                day_totals.add(&codebuddy_tot);
                day_totals.add(&qoder_tot);
                day_totals.add(&trae_tot);
                day_totals.add(&commandcode_tot);
                day_totals.add(&workbuddy_tot);
                day_totals.add(&doubaowork_tot);
                day_totals.add(&dsh_tot);
                DailyUsagePoint {
                    date: d.format("%Y-%m-%d").to_string(),
                    total_tokens: day_totals.total_tokens,
                    antigravity_tokens: agy_tot.total_tokens,
                    gemini_tokens: gem_tot.total_tokens,
                    codex_tokens: codex_tot.total_tokens,
                    claude_tokens: claude_tot.total_tokens,
                    grok_tokens: grok_tot.total_tokens,
                    kimi_tokens: kimi_tot.total_tokens,
                    minimax_tokens: minimax_tot.total_tokens,
                    codebuddy_tokens: codebuddy_tot.total_tokens,
                    qoder_tokens: qoder_tot.total_tokens,
                    trae_tokens: trae_tot.total_tokens,
                    commandcode_tokens: commandcode_tot.total_tokens,
                    workbuddy_tokens: workbuddy_tot.total_tokens,
                    doubaowork_tokens: doubaowork_tot.total_tokens,
                    dsh_tokens: dsh_tot.total_tokens,
                    totals: day_totals,
                    antigravity: agy_tot,
                    gemini: gem_tot,
                    codex: codex_tot,
                    claude: claude_tot,
                    grok: grok_tot,
                    kimi: kimi_tot,
                    minimax: minimax_tot,
                    codebuddy: codebuddy_tot,
                    qoder: qoder_tot,
                    trae: trae_tot,
                    commandcode: commandcode_tot,
                    workbuddy: workbuddy_tot,
                    doubaowork: doubaowork_tot,
                    dsh: dsh_tot,
                }
            },
        )
        .collect();

    RangeUsageSummary {
        vendor_totals,
        totals,
        antigravity,
        gemini,
        codex,
        claude,
        grok,
        kimi,
        minimax,
        codebuddy,
        qoder,
        trae,
        commandcode,
        workbuddy,
        doubaowork,
        dsh,
        models,
        daily,
    }
}

pub(crate) fn normalize_provider_filter(provider_filter: Option<&str>) -> &'static str {
    match provider_filter
        .map(|s| s.trim().to_ascii_lowercase())
        .as_deref()
    {
        Some("antigravity") => "antigravity",
        Some("codex") => "codex",
        Some("claude") => "claude",
        Some("grok") => "grok",
        Some("kimi") => "kimi",
        Some("minimax") | Some("mmx") => "minimax",
        Some("codebuddy") | Some("cbc") => "codebuddy",
        Some("workbuddy") => "workbuddy",
        Some("doubaowork") | Some("doubao-work") => "doubaowork",
        Some("qoder") | Some("qodercli") | Some("qodercn") | Some("qoderclicn")
        | Some("qoder-cn") => "qoder",
        Some("trae") | Some("traecli") | Some("trae-cli") | Some("traex") => "trae",
        Some("dsh") | Some("deepseek") | Some("deepseek-harness") => "dsh",
        Some("commandcode") | Some("command-code") | Some("cmdc") => "commandcode",
        _ => "all",
    }
}

/// Pure offline scan of local CLI logs (Antigravity, Gemini, Codex, Claude Code, Grok) —
/// zero network, zero credentials.
#[allow(dead_code)]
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
    let mut grok_sessions = 0;
    let mut kimi_sessions = 0;
    let mut minimax_sessions = 0;
    let mut codebuddy_sessions = 0;
    let mut qoder_sessions = 0;
    let mut trae_sessions = 0;
    let mut commandcode_sessions = 0;
    let mut dsh_sessions = 0;

    let want_agy = filter == "all" || filter == "antigravity";
    let want_codex = filter == "all" || filter == "codex";
    let want_claude = filter == "all" || filter == "claude";
    let want_grok = filter == "all" || filter == "grok";
    let want_kimi = filter == "all" || filter == "kimi";
    let want_minimax = filter == "all" || filter == "minimax";
    let want_codebuddy = filter == "all" || filter == "codebuddy";
    let want_qoder = filter == "all" || filter == "qoder";
    let want_trae = filter == "all" || filter == "trae";
    let want_commandcode = filter == "all" || filter == "commandcode";
    let want_dsh = filter == "all" || filter == "dsh";

    std::thread::scope(|s| {
        let agy_handle = want_agy.then(|| {
            s.spawn(move || {
                let mut evs = Vec::new();
                let mut agy_s = 0;
                let mut gem_s = 0;
                if let Some(home) = dirs::home_dir() {
                    agy_s = scan_antigravity_sessions(&home, cutoff_date, cutoff_sys, &mut evs);
                    gem_s = scan_gemini_cli_sessions(&home, cutoff_date, cutoff_sys, &mut evs);
                }
                (agy_s, gem_s, evs)
            })
        });
        let codex_handle = want_codex
            .then(|| s.spawn(move || crate::codex_quota::scan_local_usage(cutoff_date, cutoff_sys)));
        let claude_handle = want_claude
            .then(|| s.spawn(move || crate::claude_quota::scan_local_usage(cutoff_date, cutoff_sys)));
        let grok_handle = want_grok
            .then(|| s.spawn(move || crate::grok_quota::scan_local_usage(cutoff_date, cutoff_sys)));
        let kimi_handle = want_kimi
            .then(|| s.spawn(move || crate::kimi_quota::scan_local_usage(cutoff_date, cutoff_sys)));
        let minimax_handle = want_minimax.then(|| {
            s.spawn(move || crate::minimax_quota::scan_local_usage(cutoff_date, cutoff_sys))
        });
        let codebuddy_handle = want_codebuddy.then(|| {
            s.spawn(move || crate::codebuddy_quota::scan_local_usage(cutoff_date, cutoff_sys))
        });
        let qoder_handle = want_qoder
            .then(|| s.spawn(move || crate::qoder_quota::scan_local_usage(cutoff_date, cutoff_sys)));
        let trae_handle = want_trae
            .then(|| s.spawn(move || crate::trae_quota::scan_local_usage(cutoff_date, cutoff_sys)));
        let dsh_handle = want_dsh.then(|| {
            s.spawn(move || crate::dsh_quota::scan_local_usage(cutoff_date, cutoff_sys))
        });
        let commandcode_handle = want_commandcode.then(|| {
            s.spawn(move || crate::commandcode_quota::scan_local_usage(cutoff_date, cutoff_sys))
        });

        if let Some(h) = agy_handle {
            if let Ok((a, g, evs)) = h.join() {
                agy_sessions = a;
                gem_sessions = g;
                events.extend(evs);
            }
        }
        if let Some(h) = codex_handle {
            if let Ok((sessions, records)) = h.join() {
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
                            api_estimate: Default::default(),
                            cache_write_tokens: None,
                            price_inputs: Vec::new(),
                        },
                    });
                }
            }
        }
        if let Some(h) = claude_handle {
            if let Ok((sessions, records)) = h.join() {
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
                            api_estimate: Default::default(),
                            cache_write_tokens: None,
                            price_inputs: Vec::new(),
                        }.with_cache_writes(Some(rec.cache_writes.total)),
                    });
                }
            }
        }
        if let Some(h) = grok_handle {
            if let Ok((sessions, records)) = h.join() {
                grok_sessions = sessions;
                for rec in records {
                    if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                        continue;
                    }
                    events.push(UsageEvent {
                        local_date: rec.local_date,
                        source: "grok",
                        model: pretty_model_name(&rec.model),
                        totals: TokenTotals {
                            input_tokens: rec.input_tokens,
                            cached_input_tokens: rec.cached_input_tokens,
                            output_tokens: rec.output_tokens,
                            reasoning_tokens: rec.reasoning_tokens,
                            total_tokens: rec.total_tokens,
                            turns: rec.turns,
                            api_estimate: Default::default(),
                            cache_write_tokens: None,
                            price_inputs: Vec::new(),
                        },
                    });
                }
            }
        }
        if let Some(h) = kimi_handle {
            if let Ok((sessions, records)) = h.join() {
                kimi_sessions = sessions;
                for rec in records {
                    if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                        continue;
                    }
                    events.push(UsageEvent {
                        local_date: rec.local_date,
                        source: "kimi",
                        model: pretty_model_name(&rec.model),
                        totals: TokenTotals {
                            input_tokens: rec.input_tokens,
                            cached_input_tokens: rec.cached_input_tokens,
                            output_tokens: rec.output_tokens,
                            reasoning_tokens: rec.reasoning_tokens,
                            total_tokens: rec.total_tokens,
                            turns: rec.turns,
                            api_estimate: Default::default(),
                            cache_write_tokens: Some(rec.cache_write_tokens),
                            price_inputs: Vec::new(),
                        },
                    });
                }
            }
        }
        if let Some(h) = minimax_handle {
            if let Ok((sessions, records)) = h.join() {
                minimax_sessions = sessions;
                for rec in records {
                    if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                        continue;
                    }
                    events.push(UsageEvent {
                        local_date: rec.local_date,
                        source: "minimax",
                        model: pretty_model_name(&rec.model),
                        totals: TokenTotals {
                            input_tokens: rec.input_tokens,
                            cached_input_tokens: rec.cached_input_tokens,
                            output_tokens: rec.output_tokens,
                            reasoning_tokens: rec.reasoning_tokens,
                            total_tokens: rec.total_tokens,
                            turns: rec.turns,
                            api_estimate: Default::default(),
                            cache_write_tokens: Some(rec.cache_write_tokens),
                            price_inputs: Vec::new(),
                        },
                    });
                }
            }
        }
        if let Some(h) = codebuddy_handle {
            if let Ok((sessions, records)) = h.join() {
                codebuddy_sessions = sessions;
                for rec in records {
                    if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                        continue;
                    }
                    events.push(UsageEvent {
                        local_date: rec.local_date,
                        source: "codebuddy",
                        model: pretty_model_name(&rec.model),
                        totals: TokenTotals {
                            input_tokens: rec.input_tokens,
                            cached_input_tokens: rec.cached_input_tokens,
                            output_tokens: rec.output_tokens,
                            reasoning_tokens: rec.reasoning_tokens,
                            total_tokens: rec.total_tokens,
                            turns: rec.turns,
                            api_estimate: Default::default(),
                            cache_write_tokens: Some(rec.cache_write_tokens),
                            price_inputs: Vec::new(),
                        },
                    });
                }
            }
        }
        if let Some(h) = qoder_handle {
            if let Ok((sessions, records)) = h.join() {
                qoder_sessions = sessions;
                for rec in records {
                    if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                        continue;
                    }
                    events.push(UsageEvent {
                        local_date: rec.local_date,
                        source: "qoder",
                        model: pretty_model_name(&rec.model),
                        totals: TokenTotals {
                            input_tokens: rec.input_tokens,
                            cached_input_tokens: rec.cached_input_tokens,
                            output_tokens: rec.output_tokens,
                            reasoning_tokens: rec.reasoning_tokens,
                            total_tokens: rec.total_tokens,
                            turns: rec.turns,
                            api_estimate: Default::default(),
                            cache_write_tokens: Some(rec.cache_write_tokens),
                            price_inputs: Vec::new(),
                        },
                    });
                }
            }
        }
        if let Some(h) = trae_handle {
            if let Ok((sessions, records)) = h.join() {
                trae_sessions = sessions;
                for rec in records {
                    if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                        continue;
                    }
                    events.push(UsageEvent {
                        local_date: rec.local_date,
                        source: "trae",
                        model: pretty_model_name(&rec.model),
                        totals: TokenTotals {
                            input_tokens: rec.input_tokens,
                            cached_input_tokens: rec.cached_input_tokens,
                            output_tokens: rec.output_tokens,
                            reasoning_tokens: rec.reasoning_tokens,
                            total_tokens: rec.total_tokens,
                            turns: rec.turns,
                            api_estimate: Default::default(),
                            cache_write_tokens: None,
                            price_inputs: Vec::new(),
                        },
                    });
                }
            }
        }
        if let Some(Ok((sessions, records))) = dsh_handle.map(|h| h.join()) {
            dsh_sessions = sessions;
            events.extend(records);
        }
        if let Some(h) = commandcode_handle {
            if let Ok((sessions, records)) = h.join() {
                commandcode_sessions = sessions;
                for rec in records {
                    if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                        continue;
                    }
                    events.push(UsageEvent {
                        local_date: rec.local_date,
                        source: "commandcode",
                        model: pretty_model_name(&rec.model),
                        totals: TokenTotals {
                            input_tokens: rec.input_tokens,
                            cached_input_tokens: rec.cached_input_tokens,
                            output_tokens: rec.output_tokens,
                            reasoning_tokens: rec.reasoning_tokens,
                            total_tokens: rec.total_tokens,
                            turns: rec.turns,
                            api_estimate: Default::default(),
                            cache_write_tokens: Some(rec.cache_write_tokens),
                            price_inputs: Vec::new(),
                        },
                    });
                }
            }
        }
    });

    let [workbuddy_sessions, doubaowork_sessions] =
        crate::desktop_usage::scan(filter, cutoff_date, cutoff_sys, &mut events);
    let catalog = api_pricing::current();
    reprice_events(&mut events, &catalog);
    LocalTokenUsageReport {
        pricing_version: catalog.cache_version(),
        provider_filter: filter.to_string(),
        scanned_at: Utc::now().to_rfc3339(),
        scan_duration_ms: started.elapsed().as_millis() as u64,
        antigravity_sessions: agy_sessions,
        gemini_sessions: gem_sessions,
        codex_sessions,
        claude_sessions,
        grok_sessions,
        kimi_sessions,
        minimax_sessions,
        codebuddy_sessions,
        qoder_sessions,
        trae_sessions,
        commandcode_sessions,
        workbuddy_sessions,
        doubaowork_sessions,
        dsh_sessions,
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

pub(crate) fn today_cutoff_system_time(today: NaiveDate) -> SystemTime {
    let midnight_utc = today
        .and_hms_opt(0, 0, 0)
        .and_then(|naive| Local.from_local_datetime(&naive).earliest())
        .map(|dt| dt.with_timezone(&Utc));
    match midnight_utc {
        Some(utc) => {
            // Subtract a 1-hour safety buffer for DST transitions and filesystem mtime skew.
            let secs = utc.timestamp().saturating_sub(3600).max(0) as u64;
            SystemTime::UNIX_EPOCH + Duration::from_secs(secs)
        }
        None => SystemTime::now()
            .checked_sub(Duration::from_secs(26 * 3600))
            .unwrap_or(SystemTime::UNIX_EPOCH),
    }
}

/// Lightweight offline scan of today's total local tokens across all CLIs
/// (Antigravity, Gemini CLI, Codex, Claude Code, Grok).
/// Uses the exact same parsers and aggregation semantics as `scan_local_token_usage_for(None).today`
/// while pruning files unmodified since local midnight for millisecond-level background refresh.
#[allow(dead_code)]
pub fn scan_today_total_tokens() -> (String, u64) {
    let today = Local::now().date_naive();
    let cutoff_date = today;
    let cutoff_sys = today_cutoff_system_time(today);
    let mut total_tokens: u64 = 0;

    std::thread::scope(|s| {
        let agy_handle = s.spawn(move || {
            let mut evs = Vec::new();
            if let Some(home) = dirs::home_dir() {
                let _ = scan_antigravity_sessions(&home, cutoff_date, cutoff_sys, &mut evs);
                let _ = scan_gemini_cli_sessions(&home, cutoff_date, cutoff_sys, &mut evs);
            }
            evs.into_iter()
                .filter(|ev| ev.local_date == today)
                .fold(0u64, |acc, ev| acc.saturating_add(ev.totals.total_tokens))
        });
        let codex_handle =
            s.spawn(move || crate::codex_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let claude_handle =
            s.spawn(move || crate::claude_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let grok_handle =
            s.spawn(move || crate::grok_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let kimi_handle =
            s.spawn(move || crate::kimi_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let minimax_handle =
            s.spawn(move || crate::minimax_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let codebuddy_handle =
            s.spawn(move || crate::codebuddy_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let qoder_handle =
            s.spawn(move || crate::qoder_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let trae_handle =
            s.spawn(move || crate::trae_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let dsh_handle =
            s.spawn(move || crate::dsh_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let commandcode_handle =
            s.spawn(move || crate::commandcode_quota::scan_local_usage(cutoff_date, cutoff_sys));

        if let Ok(sum) = agy_handle.join() {
            total_tokens = total_tokens.saturating_add(sum);
        }
        if let Ok((_, records)) = codex_handle.join() {
            for rec in records {
                if rec.local_date == today {
                    total_tokens = total_tokens.saturating_add(rec.total_tokens);
                }
            }
        }
        if let Ok((_, records)) = claude_handle.join() {
            for rec in records {
                if rec.local_date == today {
                    total_tokens = total_tokens.saturating_add(rec.total_tokens);
                }
            }
        }
        if let Ok((_, records)) = grok_handle.join() {
            for rec in records {
                if rec.local_date == today {
                    total_tokens = total_tokens.saturating_add(rec.total_tokens);
                }
            }
        }
        if let Ok((_, records)) = kimi_handle.join() {
            for rec in records {
                if rec.local_date == today {
                    total_tokens = total_tokens.saturating_add(rec.total_tokens);
                }
            }
        }
        if let Ok((_, records)) = minimax_handle.join() {
            for rec in records {
                if rec.local_date == today {
                    total_tokens = total_tokens.saturating_add(rec.total_tokens);
                }
            }
        }
        if let Ok((_, records)) = codebuddy_handle.join() {
            for rec in records {
                if rec.local_date == today {
                    total_tokens = total_tokens.saturating_add(rec.total_tokens);
                }
            }
        }
        if let Ok((_, records)) = qoder_handle.join() {
            for rec in records {
                if rec.local_date == today {
                    total_tokens = total_tokens.saturating_add(rec.total_tokens);
                }
            }
        }
        if let Ok((_, records)) = trae_handle.join() {
            for rec in records {
                if rec.local_date == today {
                    total_tokens = total_tokens.saturating_add(rec.total_tokens);
                }
            }
        }
        if let Ok((_, records)) = dsh_handle.join() {
            for rec in records {
                if rec.local_date == today {
                    total_tokens = total_tokens.saturating_add(rec.totals.total_tokens);
                }
            }
        }
        if let Ok((_, records)) = commandcode_handle.join() {
            for rec in records {
                if rec.local_date == today {
                    total_tokens = total_tokens.saturating_add(rec.total_tokens);
                }
            }
        }
    });

    let mut desktop = Vec::new();
    crate::desktop_usage::scan("all", cutoff_date, cutoff_sys, &mut desktop);
    for row in desktop.iter().filter(|r| r.local_date == today) {
        total_tokens = total_tokens.saturating_add(row.totals.total_tokens);
    }
    (today.format("%Y-%m-%d").to_string(), total_tokens)
}

pub(crate) fn aggregate_heatmap_daily(
    events: &[UsageEvent],
    today: NaiveDate,
    days: i64,
) -> Vec<HeatmapDayPoint> {
    let start_date = today - ChronoDuration::days(days - 1);
    let mut by_day: BTreeMap<NaiveDate, [TokenTotals; 14]> = BTreeMap::new();

    for d in 0..days {
        let day = start_date + ChronoDuration::days(d);
        by_day.insert(day, std::array::from_fn(|_| TokenTotals::default()));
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
                "grok" => entry[4].add(&ev.totals),
                "kimi" => entry[5].add(&ev.totals),
                "minimax" => entry[6].add(&ev.totals),
                "codebuddy" => entry[7].add(&ev.totals),
                "qoder" => entry[8].add(&ev.totals),
                "trae" => entry[9].add(&ev.totals),
                "commandcode" => entry[10].add(&ev.totals),
                "workbuddy" => entry[11].add(&ev.totals),
                "doubaowork" => entry[12].add(&ev.totals),
                "dsh" => entry[13].add(&ev.totals),
                _ => {}
            }
        }
    }

    by_day
        .into_iter()
        .map(
            |(
                d,
                [
                    agy_tot,
                    gem_tot,
                    codex_tot,
                    claude_tot,
                    grok_tot,
                    kimi_tot,
                    minimax_tot,
                    codebuddy_tot,
                    qoder_tot,
                    trae_tot,
                    commandcode_tot,
                    workbuddy_tot,
                    doubaowork_tot,
                    dsh_tot,
                ],
            )| {
                let mut day_totals = TokenTotals::default();
                day_totals.add(&agy_tot);
                day_totals.add(&gem_tot);
                day_totals.add(&codex_tot);
                day_totals.add(&claude_tot);
                day_totals.add(&grok_tot);
                day_totals.add(&kimi_tot);
                day_totals.add(&minimax_tot);
                day_totals.add(&codebuddy_tot);
                day_totals.add(&qoder_tot);
                day_totals.add(&trae_tot);
                day_totals.add(&commandcode_tot);
                day_totals.add(&workbuddy_tot);
                day_totals.add(&doubaowork_tot);
                day_totals.add(&dsh_tot);
                HeatmapDayPoint {
                    date: d.format("%Y-%m-%d").to_string(),
                    totals: day_totals,
                    antigravity: agy_tot,
                    gemini: gem_tot,
                    codex: codex_tot,
                    claude: claude_tot,
                    grok: grok_tot,
                    kimi: kimi_tot,
                    minimax: minimax_tot,
                    codebuddy: codebuddy_tot,
                    qoder: qoder_tot,
                    trae: trae_tot,
                    commandcode: commandcode_tot,
                    workbuddy: workbuddy_tot,
                    doubaowork: doubaowork_tot,
                    dsh: dsh_tot,
                }
            },
        )
        .collect()
}

pub(crate) fn iso_weeks_start_date(today: NaiveDate, weeks: i64) -> NaiveDate {
    let dow = i64::from(today.weekday().num_days_from_monday());
    today - ChronoDuration::days((weeks - 1) * 7 + dow)
}

pub(crate) fn aggregate_top_models(
    events: &[UsageEvent],
    start_date: NaiveDate,
    today: NaiveDate,
) -> Vec<ModelUsageRow> {
    aggregate_top_models_with_limit(events, start_date, today, 8)
}

pub(crate) fn aggregate_top_models_with_limit(
    events: &[UsageEvent],
    start_date: NaiveDate,
    today: NaiveDate,
    per_source_limit: usize,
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
        rows.truncate(per_source_limit);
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

/// Pure offline scan across all 4 local CLI log sources for 14 full ISO weeks (98 days)
/// to power the Share Studio 30D & 90D calendar heatmap and Top Models leaderboard —
/// zero network, zero credentials.
#[allow(dead_code)]
pub fn scan_heatmap_token_usage() -> HeatmapUsageReport {
    let started = std::time::Instant::now();
    let today = Local::now().date_naive();
    let cutoff_date = today - ChronoDuration::days(HEATMAP_SCAN_DAYS - 1);
    let cutoff_sys = SystemTime::now()
        .checked_sub(Duration::from_secs((HEATMAP_SCAN_DAYS as u64 + 2) * 86_400))
        .unwrap_or(SystemTime::UNIX_EPOCH);

    let mut events: Vec<UsageEvent> = Vec::new();

    std::thread::scope(|s| {
        let agy_handle = s.spawn(move || {
            let mut evs = Vec::new();
            if let Some(home) = dirs::home_dir() {
                let _ = scan_antigravity_sessions(&home, cutoff_date, cutoff_sys, &mut evs);
                let _ = scan_gemini_cli_sessions(&home, cutoff_date, cutoff_sys, &mut evs);
            }
            evs
        });
        let codex_handle =
            s.spawn(move || crate::codex_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let claude_handle =
            s.spawn(move || crate::claude_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let grok_handle =
            s.spawn(move || crate::grok_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let kimi_handle =
            s.spawn(move || crate::kimi_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let minimax_handle =
            s.spawn(move || crate::minimax_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let codebuddy_handle =
            s.spawn(move || crate::codebuddy_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let qoder_handle =
            s.spawn(move || crate::qoder_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let trae_handle =
            s.spawn(move || crate::trae_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let dsh_handle =
            s.spawn(move || crate::dsh_quota::scan_local_usage(cutoff_date, cutoff_sys));
        let commandcode_handle =
            s.spawn(move || crate::commandcode_quota::scan_local_usage(cutoff_date, cutoff_sys));

        if let Ok(evs) = agy_handle.join() {
            events.extend(evs);
        }
        if let Ok((_, codex_records)) = codex_handle.join() {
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
                        api_estimate: Default::default(),
                        cache_write_tokens: None,
                        price_inputs: Vec::new(),
                    },
                });
            }
        }
        if let Ok((_, claude_records)) = claude_handle.join() {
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
                        api_estimate: Default::default(),
                        cache_write_tokens: None,
                        price_inputs: Vec::new(),
                    }.with_cache_writes(Some(rec.cache_writes.total)),
                });
            }
        }
        if let Ok((_, grok_records)) = grok_handle.join() {
            for rec in grok_records {
                if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                    continue;
                }
                events.push(UsageEvent {
                    local_date: rec.local_date,
                    source: "grok",
                    model: pretty_model_name(&rec.model),
                    totals: TokenTotals {
                        input_tokens: rec.input_tokens,
                        cached_input_tokens: rec.cached_input_tokens,
                        output_tokens: rec.output_tokens,
                        reasoning_tokens: rec.reasoning_tokens,
                        total_tokens: rec.total_tokens,
                        turns: rec.turns,
                        api_estimate: Default::default(),
                        cache_write_tokens: None,
                        price_inputs: Vec::new(),
                    },
                });
            }
        }
        if let Ok((_, kimi_records)) = kimi_handle.join() {
            for rec in kimi_records {
                if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                    continue;
                }
                events.push(UsageEvent {
                    local_date: rec.local_date,
                    source: "kimi",
                    model: pretty_model_name(&rec.model),
                    totals: TokenTotals {
                        input_tokens: rec.input_tokens,
                        cached_input_tokens: rec.cached_input_tokens,
                        output_tokens: rec.output_tokens,
                        reasoning_tokens: rec.reasoning_tokens,
                        total_tokens: rec.total_tokens,
                        turns: rec.turns,
                        api_estimate: Default::default(),
                        cache_write_tokens: Some(rec.cache_write_tokens),
                        price_inputs: Vec::new(),
                    },
                });
            }
        }
        if let Ok((_, minimax_records)) = minimax_handle.join() {
            for rec in minimax_records {
                if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                    continue;
                }
                events.push(UsageEvent {
                    local_date: rec.local_date,
                    source: "minimax",
                    model: pretty_model_name(&rec.model),
                    totals: TokenTotals {
                        input_tokens: rec.input_tokens,
                        cached_input_tokens: rec.cached_input_tokens,
                        output_tokens: rec.output_tokens,
                        reasoning_tokens: rec.reasoning_tokens,
                        total_tokens: rec.total_tokens,
                        turns: rec.turns,
                        api_estimate: Default::default(),
                        cache_write_tokens: Some(rec.cache_write_tokens),
                        price_inputs: Vec::new(),
                    },
                });
            }
        }
        if let Ok((_, codebuddy_records)) = codebuddy_handle.join() {
            for rec in codebuddy_records {
                if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                    continue;
                }
                events.push(UsageEvent {
                    local_date: rec.local_date,
                    source: "codebuddy",
                    model: pretty_model_name(&rec.model),
                    totals: TokenTotals {
                        input_tokens: rec.input_tokens,
                        cached_input_tokens: rec.cached_input_tokens,
                        output_tokens: rec.output_tokens,
                        reasoning_tokens: rec.reasoning_tokens,
                        total_tokens: rec.total_tokens,
                        turns: rec.turns,
                        api_estimate: Default::default(),
                        cache_write_tokens: Some(rec.cache_write_tokens),
                        price_inputs: Vec::new(),
                    },
                });
            }
        }
        if let Ok((_, qoder_records)) = qoder_handle.join() {
            for rec in qoder_records {
                if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                    continue;
                }
                events.push(UsageEvent {
                    local_date: rec.local_date,
                    source: "qoder",
                    model: pretty_model_name(&rec.model),
                    totals: TokenTotals {
                        input_tokens: rec.input_tokens,
                        cached_input_tokens: rec.cached_input_tokens,
                        output_tokens: rec.output_tokens,
                        reasoning_tokens: rec.reasoning_tokens,
                        total_tokens: rec.total_tokens,
                        turns: rec.turns,
                        api_estimate: Default::default(),
                        cache_write_tokens: Some(rec.cache_write_tokens),
                        price_inputs: Vec::new(),
                    },
                });
            }
        }
        if let Ok((_, trae_records)) = trae_handle.join() {
            for rec in trae_records {
                if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                    continue;
                }
                events.push(UsageEvent {
                    local_date: rec.local_date,
                    source: "trae",
                    model: pretty_model_name(&rec.model),
                    totals: TokenTotals {
                        input_tokens: rec.input_tokens,
                        cached_input_tokens: rec.cached_input_tokens,
                        output_tokens: rec.output_tokens,
                        reasoning_tokens: rec.reasoning_tokens,
                        total_tokens: rec.total_tokens,
                        turns: rec.turns,
                        api_estimate: Default::default(),
                        cache_write_tokens: None,
                        price_inputs: Vec::new(),
                    },
                });
            }
        }
        if let Ok((_, records)) = dsh_handle.join() {
            events.extend(records);
        }
        if let Ok((_, commandcode_records)) = commandcode_handle.join() {
            for rec in commandcode_records {
                if rec.local_date < cutoff_date || rec.total_tokens == 0 {
                    continue;
                }
                events.push(UsageEvent {
                    local_date: rec.local_date,
                    source: "commandcode",
                    model: pretty_model_name(&rec.model),
                    totals: TokenTotals {
                        input_tokens: rec.input_tokens,
                        cached_input_tokens: rec.cached_input_tokens,
                        output_tokens: rec.output_tokens,
                        reasoning_tokens: rec.reasoning_tokens,
                        total_tokens: rec.total_tokens,
                        turns: rec.turns,
                        api_estimate: Default::default(),
                        cache_write_tokens: Some(rec.cache_write_tokens),
                        price_inputs: Vec::new(),
                    },
                });
            }
        }
    });

    crate::desktop_usage::scan("all", cutoff_date, cutoff_sys, &mut events);
    let catalog = api_pricing::current();
    reprice_events(&mut events, &catalog);
    HeatmapUsageReport {
        pricing_version: catalog.cache_version(),
        schema_version: HEATMAP_SCHEMA_VERSION,
        today: today.format("%Y-%m-%d").to_string(),
        days_scanned: HEATMAP_SCAN_DAYS as u32,
        scanned_at: Utc::now().to_rfc3339(),
        scan_duration_ms: started.elapsed().as_millis() as u64,
        daily: aggregate_heatmap_daily(&events, today, HEATMAP_SCAN_DAYS),
        models_30d: aggregate_top_models(&events, today - ChronoDuration::days(29), today),
        models_90d: aggregate_top_models(&events, iso_weeks_start_date(today, 13), today),
        models_180d: aggregate_top_models_with_limit(
            &events,
            iso_weeks_start_date(today, 26),
            today,
            12,
        ),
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
        push_varint_field(1, 1532, &mut f4); // model enum ID — MUST be ignored!
        push_varint_field(2, 800, &mut f4); // fresh prompt input
        push_varint_field(3, 950, &mut f4); // billed total output fallback
        push_varint_field(4, 200, &mut f4); // cache write (folded into uncached input)
        push_varint_field(5, 5000, &mut f4); // cache read
        push_varint_field(9, 350, &mut f4); // thinking / reasoning output
        push_varint_field(10, 600, &mut f4); // visible response output

        let mut kv = Vec::new();
        push_bytes_field(1, b"last_step_index", &mut kv);
        push_bytes_field(2, b"4", &mut kv);

        let mut inner = Vec::new();
        push_bytes_field(4, &f4, &mut inner);
        push_bytes_field(19, b"gemini-pro-orchestrator-neon", &mut inner);
        push_bytes_field(20, &kv, &mut inner);

        let mut root = Vec::new();
        push_bytes_field(1, &inner, &mut root);

        let info = extract_antigravity_gen_info(&root).expect("should decode protobuf");
        // Orchestrator alias should resolve to concrete model name
        assert_eq!(info.model.as_deref(), Some("gemini-4-neon"));
        assert_eq!(info.last_step_index, Some(4));
        // The model enum does not contribute to usage.
        let totals = &info.usages[0].2.totals;
        assert_eq!(totals.input_tokens, 1000);
        assert_eq!(totals.cached_input_tokens, 5000);
        assert_eq!(totals.output_tokens, 600);
        assert_eq!(totals.reasoning_tokens, 350);
        assert_eq!(totals.total_tokens, 6950);
    }

    #[test]
    fn replays_gemini_cli_jsonl_with_upsert_rewind_and_set() {
        let jsonl = [
            r#"{"sessionId":"sess-1","projectHash":"abc"}"#,
            r#"{"id":"m1","type":"gemini","model":"gemini-2.5-pro","timestamp":"2026-12-01T10:00:00Z","tokens":{"input":1000,"cached":600,"output":100,"thoughts":40,"tool":250,"total":1390}}"#,
            // Upsert same id m1 with updated output
            r#"{"id":"m1","type":"gemini","model":"gemini-2.5-pro","timestamp":"2026-12-01T10:00:05Z","tokens":{"input":1000,"cached":600,"output":200,"thoughts":50,"tool":250,"total":1500}}"#,
            r#"{"id":"m2","type":"gemini","model":"gemini-2.5-pro","timestamp":"2026-12-01T10:01:00Z","tokens":{"input":500,"cached":0,"output":50,"thoughts":0,"total":550}}"#,
            // Rewind removes m2
            r#"{"$rewindTo":"m2"}"#,
        ]
        .join("\n");

        let doc = parse_gemini_session_document(&jsonl).expect("should parse jsonl");
        assert_eq!(doc.get("sessionId").and_then(Value::as_str), Some("sess-1"));
        let msgs = doc.get("messages").and_then(Value::as_array).unwrap();
        assert_eq!(msgs.len(), 1);
        assert_eq!(msgs[0].get("id").and_then(Value::as_str), Some("m1"));
        assert_eq!(
            msgs[0]
                .get("tokens")
                .and_then(|t| t.get("output"))
                .and_then(Value::as_u64),
            Some(200)
        );
    }

    #[test]
    fn overview_merges_effort_variants_and_keeps_unpriced_usage_in_totals() {
        let today = NaiveDate::from_ymd_opt(2026, 12, 12).unwrap();
        let mut events: Vec<_> = ["Gemini 4 Neon (High)", "gemini-4-neon-xhigh", "custom"].into_iter()
            .map(|model| UsageEvent {
                local_date: today,
                model: model.into(),
                source: "antigravity",
                totals: TokenTotals {
                    input_tokens: 1000,
                    cached_input_tokens: 500,
                    output_tokens: 40,
                    total_tokens: 1540,
                    turns: 1,
                    ..Default::default()
                },
            })
            .collect();
        reprice_events(&mut events, &api_pricing::current());
        let range = aggregate_range(&events, today, 1);
        assert_eq!(range.totals.total_tokens, 4620);
        assert_eq!(range.totals.turns, 3);
        assert_eq!(range.totals.api_estimate.priced_requests, 2);
        assert_eq!(range.models.len(), 2);
        assert_eq!(range.models[0].model, "gemini-4-neon");
        assert_eq!(range.models[0].totals.total_tokens, 3080);
        assert_eq!(range.models[0].totals.api_estimate, range.totals.api_estimate);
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
                    api_estimate: Default::default(),
                    cache_write_tokens: None,
                    price_inputs: Vec::new(),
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
                    api_estimate: Default::default(),
                    cache_write_tokens: None,
                    price_inputs: Vec::new(),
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
        assert_eq!(r7.models[0].model, "gemini-4-neon");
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
                    api_estimate: Default::default(),
                    cache_write_tokens: None,
                    price_inputs: Vec::new(),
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
                    api_estimate: Default::default(),
                    cache_write_tokens: None,
                    price_inputs: Vec::new(),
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
                    api_estimate: Default::default(),
                    cache_write_tokens: None,
                    price_inputs: Vec::new(),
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
                    api_estimate: Default::default(),
                    cache_write_tokens: None,
                    price_inputs: Vec::new(),
                },
            });
        }

        let summary = aggregate_range(&events, today, 1);
        assert_eq!(summary.models.len(), 10);
        let full = aggregate_model_range(&events, today, 1, usize::MAX);
        assert_eq!(full.models.len(), 12);
        assert_eq!(full.vendor_totals["missing"].total_tokens, full.totals.total_tokens);
        assert_eq!(full.totals.total_tokens, summary.totals.total_tokens);
        assert_eq!(full.models.last().unwrap().model, "claude-sonnet-4-6");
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
    fn ranking_splits_a_single_models_usage_by_historical_price_source() {
        let today = NaiveDate::from_ymd_opt(2026, 12, 12).unwrap();
        let events = [("anthropic", 100), ("commandcode", 200)].map(|(source, cost)| UsageEvent {
            local_date: today,
            source: "commandcode",
            model: "claude-opus-5-5".into(),
            totals: TokenTotals {
                turns: 1,
                total_tokens: 50,
                api_estimate: ApiEstimate {
                    price_source: Some(Cow::Borrowed(source)),
                    input_nanos: cost,
                    priced_requests: 1,
                    ..Default::default()
                },
                ..Default::default()
            },
        });
        let full = aggregate_model_range(&events, today, 1, usize::MAX);
        assert_eq!(full.models.len(), 1);
        assert_eq!(full.models[0].totals.api_estimate.input_nanos, 300);
        assert_eq!(full.vendor_totals["anthropic"].api_estimate.input_nanos, 100);
        assert_eq!(full.vendor_totals["commandcode"].api_estimate.input_nanos, 200);
    }

    #[test]
    fn keeps_harness_and_desktop_usage_separate_in_daily_totals_and_heatmaps() {
        let today = NaiveDate::from_ymd_opt(2026, 12, 1).unwrap();
        let events = [("workbuddy", 10), ("doubaowork", 20), ("dsh", 40)].map(
            |(source, count)| UsageEvent {
                local_date: today,
                source,
                model: "shared-model".into(),
                totals: TokenTotals {
                    input_tokens: count,
                    total_tokens: count,
                    turns: 1,
                    ..Default::default()
                },
            },
        );
        let report = aggregate_range(&events, today, 1);
        let day = &report.daily[0];
        assert_eq!(report.totals.total_tokens, 70);
        assert_eq!(report.models.len(), 3);
        assert_eq!(day.workbuddy_tokens, 10);
        assert_eq!(day.doubaowork_tokens, 20);
        assert_eq!(day.dsh_tokens, 40);
        let heatmap = aggregate_heatmap_daily(&events, today, 1);
        assert_eq!(heatmap[0].totals, report.totals);
        assert_eq!(heatmap[0].workbuddy, report.workbuddy);
        assert_eq!(heatmap[0].doubaowork, report.doubaowork);
        assert_eq!(heatmap[0].dsh, report.dsh);
    }

    #[test]
    fn aggregates_heatmap_daily_with_iso_dates_and_per_source_totals() {
        let today = NaiveDate::from_ymd_opt(2026, 12, 1).unwrap();
        let events = vec![
            UsageEvent {
                local_date: today - ChronoDuration::days(150),
                source: "kimi",
                model: "kimi-k2.5".to_string(),
                totals: TokenTotals {
                    input_tokens: 2000,
                    cached_input_tokens: 8000,
                    output_tokens: 1200,
                    reasoning_tokens: 300,
                    total_tokens: 11500,
                    turns: 4,
                    api_estimate: Default::default(),
                    cache_write_tokens: None,
                    price_inputs: Vec::new(),
                },
            },
            UsageEvent {
                local_date: today - ChronoDuration::days(60),
                source: "claude",
                model: "claude-opus-4-6".to_string(),
                totals: TokenTotals {
                    input_tokens: 1000,
                    cached_input_tokens: 9000,
                    output_tokens: 400,
                    reasoning_tokens: 100,
                    total_tokens: 10500,
                    turns: 5,
                    api_estimate: Default::default(),
                    cache_write_tokens: None,
                    price_inputs: Vec::new(),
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
                    api_estimate: Default::default(),
                    cache_write_tokens: None,
                    price_inputs: Vec::new(),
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
                    api_estimate: Default::default(),
                    cache_write_tokens: None,
                    price_inputs: Vec::new(),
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
            .find(|d| d.date == "2026-10-02")
            .expect("60 days prior should be present");
        assert_eq!(older.claude.total_tokens, 10500);
        assert_eq!(older.claude.cached_input_tokens, 9000);
        assert_eq!(older.totals.total_tokens, 10500);

        // Verify top model aggregation respects 30D (exact 30 days) vs 90D (13 ISO weeks) windows
        let m30 = aggregate_top_models(&events, today - ChronoDuration::days(29), today);
        assert_eq!(m30.len(), 2);
        assert_eq!(m30[0].model, "gemini-4-neon");
        assert_eq!(m30[1].model, "gpt-5.4");

        let m90 = aggregate_top_models(&events, iso_weeks_start_date(today, 13), today);
        assert_eq!(m90.len(), 3);
        assert_eq!(m90[0].model, "claude-opus-4-6");
        assert_eq!(m90[0].totals.total_tokens, 10500);

        let m180 = aggregate_top_models_with_limit(
            &events,
            iso_weeks_start_date(today, 26),
            today,
            12,
        );
        assert_eq!(m180.len(), 4);
        assert_eq!(m180[0].model, "kimi-k2.5");
        assert_eq!(m180[0].totals.total_tokens, 11500);

        let older150 = daily
            .iter()
            .find(|d| d.date == "2026-07-04")
            .expect("150 days prior should be present");
        assert_eq!(older150.kimi.total_tokens, 11500);
    }

    #[test]
    fn antigravity_proto3_omitted_gen_idx_zero_resolves_to_gen_metadata_zero() {
        let tmp_dir = std::env::temp_dir().join(format!(
            "vibebar-agy-gen0-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&tmp_dir);
        fs::create_dir_all(&tmp_dir).expect("create temp dir");
        let db_path = tmp_dir.join("sess-gen0.db");

        let conn = Connection::open(&db_path).expect("create test sqlite db");
        conn.execute_batch(
            "CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB);
             CREATE TABLE steps (idx INTEGER PRIMARY KEY, step_type INTEGER, status INTEGER, metadata BLOB);",
        )
        .expect("create schema");

        // gen_metadata[0] => gemini-pro-orchestrator -> gemini-4-carbon
        let mut inner0 = Vec::new();
        push_bytes_field(19, b"gemini-pro-orchestrator", &mut inner0);
        let mut root0 = Vec::new();
        push_bytes_field(1, &inner0, &mut root0);
        conn.execute(
            "INSERT INTO gen_metadata (idx, data) VALUES (?1, ?2)",
            rusqlite::params![0i64, root0],
        )
        .expect("insert gen_metadata 0");

        // gen_metadata[1] => claude-opus-4-6
        let mut inner1 = Vec::new();
        push_bytes_field(19, b"claude-opus-4-6", &mut inner1);
        let mut root1 = Vec::new();
        push_bytes_field(1, &inner1, &mut root1);
        conn.execute(
            "INSERT INTO gen_metadata (idx, data) VALUES (?1, ?2)",
            rusqlite::params![1i64, root1],
        )
        .expect("insert gen_metadata 1");

        let now_secs = Utc::now().timestamp() as u64;
        let make_step_meta = |input: u64, output: u64, gen_ref: &[u8]| {
            let mut ts = Vec::new();
            push_varint_field(1, now_secs, &mut ts);
            let mut usage = Vec::new();
            push_varint_field(2, input, &mut usage);
            push_varint_field(10, output, &mut usage);
            let mut meta = Vec::new();
            push_bytes_field(1, &ts, &mut meta);
            push_bytes_field(9, &usage, &mut meta);
            push_bytes_field(20, gen_ref, &mut meta);
            meta
        };

        // Step 0: gen_ref has tag 4 = current session_uuid, and OMITS tag 3 (proto3 default 0).
        let mut gen_ref_0 = Vec::new();
        push_bytes_field(4, b"sess-gen0", &mut gen_ref_0);
        conn.execute(
            "INSERT INTO steps (idx, step_type, status, metadata) VALUES (0, 15, 3, ?1)",
            rusqlite::params![make_step_meta(1000, 250, &gen_ref_0)],
        )
        .expect("insert step 0");

        // Step 1: gen_ref is completely empty (both default src and default gen_idx == 0).
        conn.execute(
            "INSERT INTO steps (idx, step_type, status, metadata) VALUES (1, 15, 3, ?1)",
            rusqlite::params![make_step_meta(400, 100, &[])],
        )
        .expect("insert step 1");

        // Step 2: explicit gen_idx == 1 -> resolves to claude-opus-4-6.
        let mut gen_ref_1 = Vec::new();
        push_varint_field(3, 1, &mut gen_ref_1);
        conn.execute(
            "INSERT INTO steps (idx, step_type, status, metadata) VALUES (2, 15, 3, ?1)",
            rusqlite::params![make_step_meta(500, 200, &gen_ref_1)],
        )
        .expect("insert step 2");

        // Step 3: forked step from another session -> must be skipped.
        let mut gen_ref_fork = Vec::new();
        push_bytes_field(4, b"other-parent-session", &mut gen_ref_fork);
        conn.execute(
            "INSERT INTO steps (idx, step_type, status, metadata) VALUES (3, 15, 3, ?1)",
            rusqlite::params![make_step_meta(9999, 9999, &gen_ref_fork)],
        )
        .expect("insert forked step");
        drop(conn);

        let cutoff = Local::now().date_naive() - ChronoDuration::days(1);
        let missing = tmp_dir.join("missing.jsonl");
        let events = try_scan_single_antigravity_session(
            "sess-gen0",
            &db_path,
            &missing,
            &missing,
            cutoff,
        )
        .expect("scan should succeed");

        assert_eq!(events.len(), 3);
        assert_eq!(events[0].model, "gemini-4-carbon");
        assert_eq!(events[0].totals.total_tokens, 1250);
        assert_eq!(events[1].model, "gemini-4-carbon");
        assert_eq!(events[1].totals.total_tokens, 500);
        assert_eq!(events[2].model, "claude-opus-4-6");
        assert_eq!(events[2].totals.total_tokens, 700);

        let _ = fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn antigravity_attempts_merge_partial_identities_without_joining_conflicts() {
        let mut time = Vec::new();
        push_varint_field(1, Utc::now().timestamp() as u64, &mut time);
        let ts = parse_antigravity_timestamp(&time).unwrap();
        let attempt = |step, ids: [Option<&str>; 3], input, session| {
            AntigravityRequest::new(
                session,
                (Some(step), 0),
                (ts, 3),
                Some("test-model"),
                AgyUsage {
                    cache_write: None,
                    ids: AgyUsageIds(ids.map(|id| id.map(str::to_string))),
                    totals: build_antigravity_totals(input, 0, 0, None, 25).unwrap(),
                    visible_output: false,
                },
                true,
            )
        };
        let mut rows = [
            attempt(1, [Some("req-group"), Some("first"), None], 20, "parent"),
            attempt(1, [Some("req-group"), Some("retry"), None], 70, "parent"),
            attempt(
                5,
                [Some("req-group"), Some("first"), Some("trace-first")],
                30,
                "mirror",
            ),
            attempt(1, [Some("req-group"), None, None], 20, "mirror"),
        ];
        rows[0].model = "Gemini 4 Neon (High)".into();
        rows[2].model = "gemini-4-neon".into();
        let merged = merge_antigravity_requests(&rows);
        assert_eq!(merged.len(), 2);
        assert_eq!(
            merged.iter().map(|r| r.totals.total_tokens).sum::<u64>(),
            150
        );
        assert!(merged.iter().all(|r| r.totals.reasoning_tokens == 25));
        assert_eq!(merged[0].model, "Gemini 4 Neon (High)");

        let mut invalid = Vec::new();
        push_bytes_field(11, &[0xff, 0xff, 0xff, 0xff], &mut invalid);
        push_bytes_field(12, b"unknown", &mut invalid);
        push_bytes_field(7, b"0000", &mut invalid);
        assert_eq!(
            AgyUsageIds::from_fields(&parse_proto_fields(&invalid).unwrap()).count(),
            0
        );
        push_varint_field(3, 1, &mut time);
        assert!(parse_antigravity_timestamp(&time).is_none());
        assert_eq!(
            build_antigravity_totals(0, 0, 80, Some(0), 25)
                .unwrap()
                .output_tokens,
            55
        );
    }

    #[test]
    fn antigravity_unfinished_attempts_and_retries_are_counted_once_and_forks_are_excluded() {
        use crate::request_metrics::{RequestMetricsManager, RequestMetricsQuery};
        use crate::token_index::ScanRoots;

        let root = std::env::temp_dir().join(format!("vibebar-agy-retries-{}", std::process::id()));
        let native = root.join(".gemini/antigravity");
        let acp = root.join(".t3/userdata/providers/antigravity/demo/antigravity-acp");
        let logs = native.join("brain/session/.system_generated/logs");
        fs::create_dir_all(&logs).unwrap();
        fs::create_dir_all(native.join("conversations")).unwrap();
        fs::create_dir_all(acp.join("conversations")).unwrap();
        let db = native.join("conversations/session.db");
        let transcript = logs.join("transcript.jsonl");
        let conn = Connection::open(&db).unwrap();
        conn.execute_batch(
            "CREATE TABLE gen_metadata (idx INTEGER PRIMARY KEY, data BLOB);
             CREATE TABLE steps (idx INTEGER PRIMARY KEY, step_type INTEGER, status INTEGER, metadata BLOB);",
        ).unwrap();
        let now = Utc::now();
        let mut date = Vec::new();
        push_varint_field(1, now.timestamp() as u64, &mut date);
        let usage = |id: &[u8], input, reasoning| {
            let mut buf = Vec::new();
            push_bytes_field(11, id, &mut buf);
            push_varint_field(2, input, &mut buf);
            push_varint_field(9, reasoning, &mut buf);
            buf
        };
        let primary = usage(b"primary-request", 100, 10);
        let retry = usage(b"attempt-retried", 300, 20);
        let inherited = usage(b"forked-request", 999, 0);
        let mut retry_record = Vec::new();
        push_bytes_field(2, &retry, &mut retry_record);
        let generation = |primary: &[u8], retry: Option<&[u8]>| {
            let mut inner = Vec::new();
            let mut when = Vec::new();
            push_bytes_field(4, &date, &mut when);
            push_bytes_field(9, &when, &mut inner);
            push_bytes_field(19, b"gemini-pro-orchestrator-neon", &mut inner);
            push_bytes_field(4, primary, &mut inner);
            let mut duration = Vec::new();
            push_varint_field(1, 2, &mut duration);
            push_bytes_field(11, &duration, &mut inner);
            duration.clear();
            push_varint_field(1, 5, &mut duration);
            push_bytes_field(12, &duration, &mut inner);
            if let Some(retry) = retry {
                push_bytes_field(17, retry, &mut inner);
            }
            let mut root = Vec::new();
            push_bytes_field(1, &inner, &mut root);
            root
        };
        conn.execute(
            "INSERT INTO gen_metadata VALUES (10, ?1)",
            [generation(&primary, Some(&retry_record))],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO gen_metadata VALUES (12, ?1)",
            [generation(&inherited, Some(&retry_record))],
        )
        .unwrap();
        let step = |usage: &[u8], idx, parent: &[u8], retry: Option<&[u8]>| {
            let mut reference = Vec::new();
            push_varint_field(3, idx, &mut reference);
            push_bytes_field(4, parent, &mut reference);
            let mut row = Vec::new();
            push_bytes_field(1, &date, &mut row);
            push_bytes_field(9, usage, &mut row);
            push_bytes_field(20, &reference, &mut row);
            if let Some(retry) = retry {
                push_bytes_field(28, retry, &mut row);
            }
            row
        };
        conn.execute(
            "INSERT INTO steps VALUES (1, 15, 5, ?1)",
            [step(&primary, 10, b"session", Some(&retry_record))],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO steps VALUES (2, 15, 3, ?1)",
            [step(&inherited, 12, b"parent", None)],
        )
        .unwrap();
        drop(conn);
        fs::write(&transcript, serde_json::json!({
            "type":"PLANNER_RESPONSE", "step_index":2,"status":"DONE",
            "created_at":now.to_rfc3339(), "input_tokens":999,"cache_read_tokens":0,"output_tokens":0
        }).to_string()).unwrap();
        let rows = try_scan_single_antigravity_session(
            "session",
            &db,
            &transcript,
            &transcript,
            now.with_timezone(&Local).date_naive(),
        )
        .unwrap();
        let merged = merge_antigravity_requests(&rows);
        assert_eq!(merged.len(), 2);
        assert_eq!(
            merged.iter().map(|r| r.totals.total_tokens).sum::<u64>(),
            430
        );
        assert!(merged.iter().all(|row| row.model == "gemini-4-neon"));

        let replica = acp.join("conversations/session.db");
        fs::copy(&db, &replica).unwrap();
        let conn = Connection::open(&db).unwrap();
        conn.execute("UPDATE steps SET status = 3 WHERE idx = 1", [])
            .unwrap();
        let mut stamp = Vec::new();
        push_bytes_field(4, &date, &mut stamp);
        let mut checkpoint = Vec::new();
        push_bytes_field(9, &stamp, &mut checkpoint);
        push_bytes_field(4, &usage(b"checkpoint-id", 600, 50), &mut checkpoint);
        let mut checkpoint_blob = Vec::new();
        push_bytes_field(1, &checkpoint, &mut checkpoint_blob);
        conn.execute(
            "INSERT INTO gen_metadata VALUES (13, ?1)",
            [checkpoint_blob],
        )
        .unwrap();
        drop(conn);

        // The second scan must detect the transcript change after the hot-file grace period.
        let modified = SystemTime::now() - Duration::from_secs(10);
        for path in [&db, &replica, &transcript] {
            fs::OpenOptions::new()
                .write(true)
                .open(path)
                .unwrap()
                .set_times(fs::FileTimes::new().set_modified(modified))
                .unwrap();
        }

        let metrics_db = root.join("metrics.sqlite");
        let query = RequestMetricsQuery {
            provider: Some("antigravity".into()),
            range: Some("7d".into()),
            ..Default::default()
        };
        let scan = || {
            RequestMetricsManager::with_config(metrics_db.clone(), ScanRoots::under_home(&root))
                .query(&query)
                .unwrap()
        };
        let report = scan();
        assert_eq!(report.summary.total_requests, 3);
        assert_eq!(
            report.summary.api_estimate.priced_requests,
            report.summary.total_requests
        );
        assert_eq!(report.summary.api_estimate.assumed_model_requests, 1);
        assert_eq!(
            report.rows.iter().map(|row| row.total_tokens).sum::<u64>(),
            1080
        );
        let timings: Vec<_> = report
            .rows
            .iter()
            .filter_map(|row| row.ttft_ms.zip(row.decode_ms))
            .collect();
        assert_eq!(timings, [(2000, 5000)]);
        let mut summed_cost = crate::api_pricing::ApiEstimate::default();
        for row in &report.rows {
            summed_cost.add(&row.api_estimate);
        }
        assert_eq!(report.summary.api_estimate, summed_cost);

        // Reparse transcript changes even when the DB itself is unchanged. Removing
        // the duplicate ACP source must leave the original requests counted once.
        let mut log = fs::read_to_string(&transcript).unwrap();
        log.push('\n');
        log.push_str(&serde_json::json!({
            "type":"PLANNER_RESPONSE", "step_index":3, "created_at":now.to_rfc3339(),
            "model":"gemini-4-neon", "input_tokens":20, "cache_read_tokens":0, "output_tokens":20
        }).to_string());
        fs::write(&transcript, log).unwrap();
        fs::remove_file(replica).unwrap();
        let updated = scan();
        assert_eq!(updated.summary.total_requests, 4);
        assert_eq!(
            updated.rows.iter().map(|row| row.total_tokens).sum::<u64>(),
            1120
        );
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn gemini_usage_preserves_rewound_requests_and_the_most_complete_snapshot() {
        let data = [
            r#"{"sessionId":"usage-session"}"#,
            r#"{"id":"m1","tokens":{"input":150,"output":10,"tool":50,"total":160}}"#,
            r#"{"id":"m1","tokens":{"input":150,"output":20,"tool":50,"total":170}}"#,
            r#"{"id":"m2","tokens":{"total":100}}"#,
            r#"{"$rewindTo":"m2"}"#,
            r#"{"$set":{"messages":[{"id":"m1","tokens":{"input":150,"output":10}},{"id":"m3","tokens":{"input":125,"output":25,"tool":20,"total":170}}]}}"#,
        ].join("\n");
        let (session, messages) = parse_gemini_usage_document(&data).unwrap();
        assert_eq!(session, "usage-session");
        assert_eq!(
            messages
                .iter()
                .filter_map(gemini_usage_totals)
                .map(|row| row.total_tokens)
                .collect::<Vec<_>>(),
            [170, 100, 170]
        );
        let current = parse_gemini_session_document(&data).unwrap();
        assert!(current["messages"]
            .as_array()
            .unwrap()
            .iter()
            .all(|msg| msg["id"] != "m2"));
    }

    #[test]
    fn gemini_cli_enforces_four_part_sum_invariant_for_tool_and_total_only_turns() {
        let tmp_dir = std::env::temp_dir().join(format!(
            "vibebar-gemini-sum-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&tmp_dir);
        fs::create_dir_all(&tmp_dir).expect("create temp dir");
        let path = tmp_dir.join("session-sum.jsonl");

        let ts = Utc::now().to_rfc3339();
        let jsonl = [
            r#"{"sessionId":"sess-sum"}"#.to_string(),
            format!(
                r#"{{"id":"m1","type":"gemini","model":"gemini-2.5-pro","timestamp":"{ts}","tokens":{{"input":1000,"cached":600,"output":100,"thoughts":40,"tool":250,"total":1390}}}}"#
            ),
            format!(
                r#"{{"id":"m2","type":"gemini","model":"gemini-2.5-pro","timestamp":"{ts}","tokens":{{"input":0,"cached":0,"output":0,"thoughts":0,"tool":250,"total":250}}}}"#
            ),
            format!(
                r#"{{"id":"m3","type":"gemini","model":"gemini-2.5-pro","timestamp":"{ts}","tokens":{{"input":0,"cached":0,"output":0,"thoughts":0,"total":320}}}}"#
            ),
            format!(
                r#"{{"id":"m4","type":"gemini","model":"gemini-2.5-pro","timestamp":"{ts}","tokens":{{"input":0,"cached":0,"output":0,"thoughts":0,"tool":0,"total":0}}}}"#
            ),
        ]
        .join("\n");
        fs::write(&path, jsonl).expect("write test jsonl");

        let cutoff = Local::now().date_naive() - ChronoDuration::days(1);
        let (sid, turns) = parse_gemini_candidate_file(&path, cutoff);
        assert_eq!(sid, "sess-sum");
        assert_eq!(turns.len(), 3, "zero-token turn m4 must be skipped");

        for turn in &turns {
            let t = &turn.totals;
            assert_eq!(
                t.input_tokens + t.cached_input_tokens + t.output_tokens + t.reasoning_tokens,
                t.total_tokens,
                "4-part sum invariant must hold for turn {:?}",
                turn.msg_id
            );
        }

        // The reported total confirms these 250 tool-prompt tokens are additional.
        assert_eq!(turns[0].totals.input_tokens, 650);
        assert_eq!(turns[0].totals.cached_input_tokens, 600);
        assert_eq!(turns[0].totals.output_tokens, 100);
        assert_eq!(turns[0].totals.reasoning_tokens, 40);
        assert_eq!(turns[0].totals.total_tokens, 1390);

        // m2: tool-only remainder attributed into input_tokens
        assert_eq!(turns[1].totals.input_tokens, 250);
        assert_eq!(turns[1].totals.total_tokens, 250);

        // m3: total-only remainder attributed into input_tokens
        assert_eq!(turns[2].totals.input_tokens, 320);
        assert_eq!(turns[2].totals.total_tokens, 320);

        let _ = fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    #[ignore = "scans real local ~/.gemini, ~/.codex, ~/.claude, ~/.grok logs"]
    fn live_smoke_full_token_scan_and_heatmap() {
        let rep = scan_local_token_usage_for(None);
        println!(
            "30D SCAN ({}ms): agy_sess={} gem_sess={} codex_sess={} claude_sess={} grok_sess={}",
            rep.scan_duration_ms,
            rep.antigravity_sessions,
            rep.gemini_sessions,
            rep.codex_sessions,
            rep.claude_sessions,
            rep.grok_sessions
        );
        println!(
            "  30D totals={} (agy={} gem={} codex={} claude={} grok={})",
            rep.last_30d.totals.total_tokens,
            rep.last_30d.antigravity.total_tokens,
            rep.last_30d.gemini.total_tokens,
            rep.last_30d.codex.total_tokens,
            rep.last_30d.claude.total_tokens,
            rep.last_30d.grok.total_tokens
        );
        for m in rep.last_30d.models.iter().take(8) {
            let prompt = m.totals.input_tokens + m.totals.cached_input_tokens;
            let hit = if prompt > 0 {
                (m.totals.cached_input_tokens as f64 / prompt as f64) * 100.0
            } else {
                0.0
            };
            println!(
                "  30D model [{}] {}: total={} in={} cache={} out={} reason={} hit={:.1}%",
                m.source,
                m.model,
                m.totals.total_tokens,
                m.totals.input_tokens,
                m.totals.cached_input_tokens,
                m.totals.output_tokens,
                m.totals.reasoning_tokens,
                hit
            );
        }

        let hm = scan_heatmap_token_usage();
        let hm_sum: u64 = hm.daily.iter().map(|d| d.totals.total_tokens).sum();
        println!(
            "189D HEATMAP ({}ms): days={} total_tokens={} models_30d={} models_90d={} models_180d={}",
            hm.scan_duration_ms,
            hm.daily.len(),
            hm_sum,
            hm.models_30d.len(),
            hm.models_90d.len(),
            hm.models_180d.len()
        );

        let today_started = std::time::Instant::now();
        let (today_ymd, today_fast) = scan_today_total_tokens();
        let today_ms = today_started.elapsed().as_millis();
        println!(
            "TODAY FAST SCAN ({today_ms}ms): date={today_ymd} fast={today_fast} full_today={}",
            rep.today.totals.total_tokens
        );
        // Re-scan if live logs grew during the test; fast scan should be >= earlier full scan
        // and equal to a back-to-back full scan when no new turn landed in between.
        assert!(today_fast >= rep.today.totals.total_tokens);
    }
}
