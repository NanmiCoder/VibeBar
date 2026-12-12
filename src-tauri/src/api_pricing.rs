use crate::token_usage::PriceInput;
use chrono::{DateTime, Local, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use std::borrow::Cow;
use std::collections::BTreeMap;
use std::sync::{Arc, LazyLock, RwLock};

pub(crate) mod documents;

pub const BUNDLED_DATE: &str = "2026-12-12";
pub const MAX_CATALOG_BYTES: usize = 4 * 1024 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PriceSource {
    pub name: String,
    pub status: String,
    pub last_success_at: Option<DateTime<Utc>>,
    pub models: usize,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub enum Currency {
    USD,
    CNY,
}

#[derive(Debug, Clone, Serialize, Deserialize, Eq, PartialEq)]
#[serde(deny_unknown_fields)]
pub(crate) struct RateTier {
    max_prompt_tokens: Option<u64>,
    input: u64,
    cache_read: Option<u64>,
    cache_write: Option<u64>,
    output: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct PriceVersion {
    observed_from: NaiveDate,
    effective_from: Option<NaiveDate>,
    currency: Currency,
    tiers: Vec<RateTier>,
}

impl PriceVersion {
    fn start(&self) -> NaiveDate {
        self.effective_from.unwrap_or(self.observed_from)
    }

    // Compacted usage has a local calendar day, not a timestamp. Apply the same
    // day boundaries to both requests and rollups. v1 observations are UTC days,
    // whereas explicit vendor effective dates already name a billing day.
    fn report_day<T: chrono::TimeZone>(&self, timezone: &T) -> NaiveDate {
        self.effective_from.unwrap_or_else(|| {
            self.observed_from
                .and_time(chrono::NaiveTime::MIN)
                .and_utc()
                .with_timezone(timezone)
                .date_naive()
        })
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct PriceCatalog {
    schema: u32,
    pub revision: u64,
    pub checked_at: Option<DateTime<Utc>>,
    pub sources: Vec<PriceSource>,
    prices: BTreeMap<String, Vec<PriceVersion>>,
}

static CATALOG: LazyLock<RwLock<Arc<PriceCatalog>>> = LazyLock::new(|| {
    let mut catalog =
        PriceCatalog::parse(include_bytes!("api-prices-bundled.json")).unwrap_or_default();
    catalog.revision = 0;
    RwLock::new(Arc::new(catalog))
});

pub fn current() -> Arc<PriceCatalog> {
    CATALOG.read().expect("price catalog lock").clone()
}

pub fn adopt(catalog: PriceCatalog) {
    *CATALOG.write().expect("price catalog lock") = Arc::new(catalog);
}

impl PriceCatalog {
    pub fn parse(bytes: &[u8]) -> Result<Self, String> {
        if bytes.len() > MAX_CATALOG_BYTES {
            return Err("Price catalog is too large".into());
        }
        let mut catalog: Self = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
        // Older signed feeds included USD per image in a per-million-token
        // field. Logs do not split image and text output for this model.
        if catalog.prices.remove("gemini-2.5-flash-image").is_some() {
            if let Some(google) = catalog
                .sources
                .iter_mut()
                .find(|s| s.name == "Google Gemini API")
            {
                google.models = google.models.saturating_sub(1);
            }
        }
        if catalog.schema != 1
            || catalog.revision == 0
            || catalog.revision >= 1 << 53
            || catalog.checked_at.is_none()
            || catalog.sources.is_empty()
            || catalog.prices.is_empty()
            || catalog.prices.len() > 20_000
        {
            return Err("Incomplete or unsupported price catalog".into());
        }
        let bounded = |rate| rate <= 10_000_000;
        for (model, versions) in &catalog.prices {
            if model.is_empty()
                || model.len() > 200
                || versions.is_empty()
                || versions.len() > 400
                || versions.windows(2).any(|v| v[0].start() >= v[1].start())
            {
                return Err(format!("Invalid model price history: {model}"));
            }
            for v in versions {
                if v.tiers.is_empty()
                    || v.tiers.len() > 10
                    || v.tiers.windows(2).any(|pair| {
                        pair[0].max_prompt_tokens.unwrap_or(u64::MAX)
                            >= pair[1].max_prompt_tokens.unwrap_or(u64::MAX)
                    })
                    || v.tiers.iter().any(|tier| {
                        !bounded(tier.input)
                            || !bounded(tier.output)
                            || tier.cache_read.is_some_and(|rate| !bounded(rate))
                            || tier.cache_write.is_some_and(|rate| !bounded(rate))
                    })
                {
                    return Err(format!("Invalid price tier: {model}"));
                }
            }
        }
        Ok(catalog)
    }

    pub(crate) fn includes_models_of(&self, other: &Self) -> bool {
        other.prices.keys().all(|key| self.prices.contains_key(key))
    }

    pub fn model_count(&self) -> usize {
        self.prices.len()
    }

    pub fn edition(&self) -> String {
        self.prices
            .values()
            .flatten()
            .map(|rate| rate.observed_from)
            .max()
            .map(|date| date.to_string())
            .unwrap_or_else(|| BUNDLED_DATE.into())
    }

    pub(crate) fn price_revision(&self) -> u64 {
        if self.revision > 0 {
            self.revision
        } else {
            self.checked_at.map_or(0, |t| t.timestamp().max(0) as u64)
        }
    }

    pub fn cache_version(&self) -> u64 {
        // Recompute reports cached before vendor attribution was available.
        self.price_revision() ^ (1 << 52)
    }

    fn rate(&self, channel: &str, model: &str, date: NaiveDate) -> Option<(&str, &PriceVersion)> {
        let find = |key: &str| {
            let (matched, versions) = self.prices.get_key_value(key)?;
            versions
                .iter()
                .rev()
                .find(|version| version.report_day(&Local) <= date)
                .or_else(|| {
                    versions
                        .first()
                        .filter(|version| version.effective_from.is_none())
                })
                .map(|version| (matched.as_str(), version))
        };
        let owned_source = if model.starts_with("qwen") {
            Some("aliyun")
        } else if model.starts_with("doubao-seed-") {
            Some("volcengine")
        } else if model.starts_with("hy") {
            Some("tencent")
        } else {
            None
        };
        (!channel.is_empty())
            .then(|| find(&format!("{channel}:{model}")))
            .flatten()
            .or_else(|| find(model))
            .or_else(|| owned_source.and_then(|source| find(&format!("{source}:{model}"))))
    }
}

// Price snapshot verified 2026-12-12. Integer rates are nanodollars per token,
// so partial cents survive summation across requests.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct ApiEstimate {
    // The matched rate can belong to a different vendor than the CLI, e.g.
    // a GLM request in Claude Code or a channel-specific Command Code price.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub price_source: Option<Cow<'static, str>>,
    pub input_nanos: u64,
    pub cache_read_nanos: u64,
    pub cache_write_nanos: u64,
    pub output_nanos: u64,
    pub priced_requests: u64,
    #[serde(default, skip_serializing_if = "is_zero")]
    pub assumed_model_requests: u64,
    #[serde(default)]
    pub cny_nanos: [u64; 4],
}

fn is_zero(value: &u64) -> bool {
    *value == 0
}

impl ApiEstimate {
    pub fn is_unpriced(&self) -> bool {
        self.priced_requests == 0
    }

    fn with_source(mut self, key: &str) -> Self {
        if !self.is_unpriced() {
            self.price_source = documents::SOURCES
                .iter()
                .find(|source| source.owns(key))
                .map(|source| Cow::Borrowed(source.id));
        }
        self
    }

    pub fn add(&mut self, other: &Self) {
        if !other.is_unpriced() {
            if self.is_unpriced() {
                self.price_source.clone_from(&other.price_source);
            } else if self.price_source != other.price_source {
                self.price_source = Some(Cow::Borrowed("mixed"));
            }
        }
        self.input_nanos = self.input_nanos.saturating_add(other.input_nanos);
        self.cache_read_nanos = self.cache_read_nanos.saturating_add(other.cache_read_nanos);
        self.cache_write_nanos = self
            .cache_write_nanos
            .saturating_add(other.cache_write_nanos);
        self.output_nanos = self.output_nanos.saturating_add(other.output_nanos);
        self.priced_requests = self.priced_requests.saturating_add(other.priced_requests);
        self.assumed_model_requests = self
            .assumed_model_requests
            .saturating_add(other.assumed_model_requests);
        for (total, amount) in self.cny_nanos.iter_mut().zip(other.cny_nanos) {
            *total = total.saturating_add(amount);
        }
    }
}

pub fn model_family(raw: &str) -> Cow<'_, str> {
    let raw = raw.trim();
    let raw = raw
        .split_once('/')
        .and_then(|(provider, model)| {
            matches!(
                provider.to_ascii_lowercase().as_str(),
                "anthropic"
                    | "openai"
                    | "google"
                    | "minimax"
                    | "moonshotai"
                    | "deepseek"
                    | "zai"
                    | "kimi-code"
                    | "qoder-cn"
            )
            .then_some(model)
        })
        .unwrap_or(raw);
    let raw = raw.strip_prefix("models/").unwrap_or(raw);
    let lower = raw.to_ascii_lowercase();
    let core = lower
        .rsplit_once(" (")
        .and_then(|(base, suffix)| {
            matches!(
                suffix,
                "minimal)" | "low)" | "medium)" | "high)" | "xhigh)" | "max)" | "thinking)"
            )
            .then_some(base)
        })
        .unwrap_or(&lower);
    for (human, id) in [
        ("gemini 4 argon", "gemini-4-argon"),
        ("gemini 4 carbon", "gemini-4-carbon"),
        ("gemini 4 neon", "gemini-4-neon"),
        ("gemini 4 hydrogen", "gemini-4-hydrogen"),
    ] {
        if core == human
            || core == id
            || core.strip_prefix(id).is_some_and(|suffix| {
                matches!(
                    suffix,
                    "-minimal" | "-low" | "-medium" | "-high" | "-xhigh" | "-max" | "-thinking"
                )
            })
        {
            return Cow::Borrowed(id);
        }
    }
    if let Some(base) = core.strip_suffix("-thinking") {
        if matches!(
            base,
            "claude-opus-5-5" | "claude-sonnet-5-5" | "claude-opus-4-6" | "claude-sonnet-4-6"
        ) {
            return Cow::Owned(base.to_owned());
        }
    }
    if core != lower
        && (core.starts_with("claude-") || core.starts_with("gpt-") || core.starts_with("gemini-"))
    {
        return Cow::Owned(core.to_owned());
    }
    Cow::Borrowed(raw)
}

pub(crate) fn is_missing_model(id: &str, channel: &str) -> bool {
    matches!(id, "" | "unknown" | "<unknown>" | "unknown (checkpoint)")
        || id == channel
        || id.strip_suffix("-unknown") == Some(channel)
        || id.starts_with("model_placeholder_")
}

impl PriceCatalog {
    pub fn estimate(
        &self,
        channel: &str,
        model: &str,
        date: NaiveDate,
        usage: &PriceInput,
    ) -> ApiEstimate {
        let model = model_family(model).to_ascii_lowercase();
        let id = model.as_str();
        let id = match (channel, id) {
            ("kimi", "k3" | "k3.1-pro" | "k3.1-pro-highspeed") => Cow::Owned(format!("kimi-{id}")),
            _ => Cow::Borrowed(id),
        };
        let id = id.as_ref();
        let fallback = match (channel, is_missing_model(id, channel)) {
            ("claude", true) => Some("claude-opus-5-5"),
            ("codex", true) => Some("gpt-6.2-sol"),
            ("antigravity", true) => Some("gemini-4-neon"),
            _ => None,
        };
        let mut estimate = self.estimate_model(channel, fallback.unwrap_or(id), date, usage);
        if fallback.is_some() {
            estimate.assumed_model_requests = estimate.priced_requests;
        }
        estimate
    }

    fn estimate_model(
        &self,
        channel: &str,
        id: &str,
        date: NaiveDate,
        usage: &PriceInput,
    ) -> ApiEstimate {
        let Some((key, rate)) = self.rate(channel, id, date) else {
            return bundled_estimate(id, usage).with_source(id);
        };
        let Some(tier) = rate.tiers.iter().find(|tier| {
            tier.max_prompt_tokens
                .is_none_or(|upper| usage.prompt <= upper)
        }) else {
            return ApiEstimate::default();
        };
        if (usage.cache_read > 0 && tier.cache_read.is_none())
            || (usage.cache_write.unwrap_or(0) > 0 && tier.cache_write.is_none())
            || (id.starts_with("claude-") && usage.input > 0 && usage.cache_write.is_none())
        {
            return ApiEstimate::default();
        }
        price_usage(rate.currency, tier, usage).with_source(key)
    }
}

fn price_usage(currency: Currency, tier: &RateTier, usage: &PriceInput) -> ApiEstimate {
    if usage.input == 0 && usage.cache_read == 0 && usage.generated == 0 {
        return ApiEstimate::default();
    }
    let written = usage.cache_write.unwrap_or(0).min(usage.input);
    let amounts = [
        (usage.input - written).saturating_mul(tier.input),
        usage
            .cache_read
            .saturating_mul(tier.cache_read.unwrap_or(0)),
        written.saturating_mul(tier.cache_write.unwrap_or(0)),
        usage.generated.saturating_mul(tier.output),
    ];
    match currency {
        Currency::USD => ApiEstimate {
            input_nanos: amounts[0],
            cache_read_nanos: amounts[1],
            cache_write_nanos: amounts[2],
            output_nanos: amounts[3],
            priced_requests: usage.requests,
            ..ApiEstimate::default()
        },
        Currency::CNY => ApiEstimate {
            cny_nanos: amounts,
            priced_requests: usage.requests,
            ..ApiEstimate::default()
        },
    }
}

fn bundled_estimate(model: &str, usage: &PriceInput) -> ApiEstimate {
    let family = model_family(model);
    let (mut input_rate, mut read_rate, mut write_rate, mut output_rate): (u64, u64, u64, u64) =
        match family.as_ref() {
            // https://ai.google.dev/gemini-api/docs/pricing (Standard, implicit cache).
            "gemini-4-argon" | "gemini-4-carbon" => (4_000, 200, 4_000, 20_000),
            "gemini-4-neon" => (3_000, 150, 3_000, 15_000),
            "gemini-4-hydrogen" => (1_500, 75, 1_500, 7_500),
            // https://developers.openai.com/api/docs/pricing (Standard, 30-minute cache writes).
            "gpt-6.2-astra" => (8_000, 400, 10_000, 40_000),
            "gpt-6.2-sol" | "gpt-6.1-sol" => (2_000, 100, 2_500, 10_000),
            "gpt-6-astra" => (10_000, 1_000, 12_500, 50_000),
            "gpt-6.1-terra" => (1_000, 50, 1_250, 5_000),
            "gpt-6-luna" => (100, 10, 125, 500),
            // https://platform.claude.com/docs/en/about-claude/pricing (Standard, 5-minute writes).
            "claude-fable-5-2" | "claude-mythos-5-2" => (8_000, 200, 10_000, 40_000),
            "claude-fable-5-1" | "claude-mythos-5-1" => (10_000, 250, 12_500, 50_000),
            "claude-opus-5-5" => (4_000, 200, 5_000, 20_000),
            "claude-sonnet-5-5" => (2_000, 100, 2_500, 10_000),
            "claude-sonnet-5" => (2_000, 200, 2_500, 10_000),
            "claude-opus-5" | "claude-opus-4-8" | "claude-opus-4-7" | "claude-opus-4-6"
            | "claude-opus-4-5" => (5_000, 500, 6_250, 25_000),
            "claude-sonnet-4-6" | "claude-sonnet-4-5" => (3_000, 300, 3_750, 15_000),
            _ => return ApiEstimate::default(),
        };
    if family.starts_with("claude-") && usage.cache_write.is_none() && usage.input > 0 {
        // For Anthropic, the cache-write portion cannot be recovered from folded input.
        return ApiEstimate::default();
    }
    if family.starts_with("gpt-") && usage.prompt > 272_000 {
        input_rate *= 2;
        read_rate *= 2;
        write_rate *= 2;
        output_rate = output_rate * 3 / 2;
    }
    price_usage(
        Currency::USD,
        &RateTier {
            max_prompt_tokens: None,
            input: input_rate,
            cache_read: Some(read_rate),
            cache_write: Some(write_rate),
            output: output_rate,
        },
        usage,
    )
}

pub fn date_at(timestamp_ms: i64) -> NaiveDate {
    DateTime::<Utc>::from_timestamp_millis(timestamp_ms)
        .map(|time| time.with_timezone(&Local).date_naive())
        .unwrap_or_else(|| Local::now().date_naive())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn observations_use_local_report_days_and_explicit_dates_are_preserved() {
        let day = NaiveDate::from_ymd_opt(2026, 12, 12).unwrap();
        let east = chrono::FixedOffset::east_opt(9 * 3600).unwrap();
        let west = chrono::FixedOffset::west_opt(8 * 3600).unwrap();
        let mut row = PriceVersion {
            observed_from: day,
            effective_from: None,
            currency: Currency::USD,
            tiers: Vec::new(),
        };
        assert_eq!(row.report_day(&east), day);
        assert_eq!(row.report_day(&west), day.pred_opt().unwrap());
        row.effective_from = Some(day);
        assert_eq!(row.report_day(&west), day);
    }

    #[test]
    fn old_image_rate_is_excluded_even_from_legacy_feeds() {
        let model = "gemini-2.5-flash-image";
        let mut legacy: serde_json::Value =
            serde_json::from_slice(include_bytes!("api-prices-bundled.json")).unwrap();
        assert!(legacy["prices"].get(model).is_none());
        legacy["prices"][model] = serde_json::json!([{
            "observed_from": "2026-12-11", "currency": "USD",
            "tiers": [{"input": 300, "output": 39}]
        }]);
        let parsed = PriceCatalog::parse(&serde_json::to_vec(&legacy).unwrap()).unwrap();
        assert!(!parsed.prices.contains_key(model));
        assert!(parsed.prices.contains_key("gemini-4-neon"));
    }

    #[test]
    fn bundled_astra_63_prices_short_long_and_channel_rates() {
        let usage = PriceInput {
            prompt: 272_000,
            input: 100,
            cache_read: 271_900,
            cache_write: Some(0),
            generated: 200,
            requests: 1,
        };
        let date = NaiveDate::from_ymd_opt(2026, 12, 12).unwrap();
        let catalog = current();
        for channel in ["codex", "commandcode"] {
            let rate = catalog.estimate(channel, "gpt-6.3-astra", date, &usage);
            assert_eq!(rate.priced_requests, 1);
            assert_eq!(rate.input_nanos, 800_000);
            assert_eq!(rate.cache_read_nanos, 271_900 * 400);
            assert_eq!(rate.output_nanos, 8_000_000);
            let long = catalog.estimate(
                channel,
                "openai/gpt-6.3-astra (High)",
                date,
                &PriceInput {
                    prompt: 272_001,
                    cache_read: 271_901,
                    ..usage
                },
            );
            assert_eq!(long.output_nanos, 12_000_000);
        }
    }

    #[test]
    fn missing_model_uses_requested_provider_default_without_repricing_named_models() {
        let catalog = current();
        let date = NaiveDate::from_ymd_opt(2026, 12, 12).unwrap();
        let usage = PriceInput {
            prompt: 4500,
            input: 500,
            cache_read: 4000,
            cache_write: Some(0),
            generated: 200,
            requests: 1,
        };
        for (provider, unknown, model) in [
            ("claude", "claude", "claude-opus-5-5"),
            ("codex", "codex-unknown", "gpt-6.2-sol"),
            ("antigravity", "unknown (CHECKPOINT)", "gemini-4-neon"),
        ] {
            let mut expected = catalog.estimate(provider, model, date, &usage);
            assert_eq!(expected.priced_requests, 1);
            expected.assumed_model_requests = 1;
            assert_eq!(catalog.estimate(provider, unknown, date, &usage), expected);
            assert!(catalog
                .estimate(provider, "unlisted-model-123", date, &usage)
                .is_unpriced());
        }
        assert!(catalog
            .estimate("gemini", "unknown", date, &usage)
            .is_unpriced());
    }
    fn estimate(
        model: &str,
        input: u64,
        cache_read: u64,
        cache_write: Option<u64>,
        generated: u64,
    ) -> ApiEstimate {
        bundled_estimate(
            model,
            &PriceInput {
                prompt: input + cache_read,
                input,
                cache_read,
                cache_write,
                generated,
                requests: 1,
            },
        )
    }

    #[test]
    fn estimate_attributes_the_matched_rate_and_keeps_mixed_sources_distinct() {
        let catalog = PriceCatalog::parse(include_bytes!("api-prices-bundled.json")).unwrap();
        let date = NaiveDate::from_ymd_opt(2026, 12, 12).unwrap();
        let usage = PriceInput {
            prompt: 100,
            input: 100,
            cache_read: 0,
            cache_write: Some(0),
            generated: 50,
            requests: 1,
        };
        let routed = catalog.estimate("claude", "gpt-6.2-sol", date, &usage);
        assert_eq!(routed.price_source.as_deref(), Some("openai"));
        let command_key = catalog
            .prices
            .keys()
            .find_map(|key| key.strip_prefix("commandcode:"))
            .unwrap();
        let scoped = catalog.estimate("commandcode", command_key, date, &usage);
        assert_eq!(scoped.price_source.as_deref(), Some("commandcode"));
        let mut sum = ApiEstimate::default();
        sum.add(&routed);
        sum.add(&ApiEstimate::default());
        sum.add(&routed);
        assert_eq!(sum.price_source.as_deref(), Some("openai"));
        sum.add(&scoped);
        sum.add(&routed);
        assert_eq!(sum.price_source.as_deref(), Some("mixed"));
        assert_eq!(sum.priced_requests, 4);
        let encoded = serde_json::to_string(&sum).unwrap();
        assert_eq!(serde_json::from_str::<ApiEstimate>(&encoded).unwrap(), sum);
    }

    #[test]
    fn merges_effort_variants_without_merging_distinct_models() {
        for id in [
            "Gemini 4 Neon (XHigh)",
            "Gemini 4 Neon (High)",
            "gemini-4-neon-low",
        ] {
            assert_eq!(model_family(id), "gemini-4-neon");
        }
        assert_eq!(model_family("gemini-4-neon-latest"), "gemini-4-neon-latest");
        assert_eq!(model_family("Gemini 4 Carbon (High)"), "gemini-4-carbon");
    }

    #[test]
    fn prices_reasoning_as_output_and_cache_components_separately() {
        let cost = estimate("claude-opus-5-5", 1200, 5000, Some(200), 250);
        assert_eq!(cost.input_nanos, 4_000_000);
        assert_eq!(cost.cache_write_nanos, 1_000_000);
        assert_eq!(cost.cache_read_nanos, 1_000_000);
        assert_eq!(cost.output_nanos, 5_000_000);
        assert!(estimate("claude-opus-5-5", 1200, 5000, None, 250).is_unpriced());
        assert!(estimate("unlisted-model", 1200, 5000, None, 250).is_unpriced());
        let short = estimate("gpt-6.2-sol", 1000, 271_000, None, 500);
        let long = estimate("gpt-6.2-sol", 1000, 271_001, None, 500);
        assert_eq!(long.input_nanos, short.input_nanos * 2);
        assert_eq!(long.output_nanos, short.output_nanos * 3 / 2);
    }

    #[test]
    fn bundled_catalog_contains_valid_official_rates_and_channel_prices() {
        let catalog = PriceCatalog::parse(include_bytes!("api-prices-bundled.json")).unwrap();
        assert!(catalog.model_count() > 100);
        assert!(catalog
            .sources
            .iter()
            .any(|source| source.name == "Command Code" && source.models > 0));
        let usage = PriceInput {
            prompt: 1000,
            input: 1000,
            cache_read: 0,
            cache_write: Some(0),
            generated: 100,
            requests: 1,
        };
        let date = NaiveDate::from_ymd_opt(2026, 12, 12).unwrap();
        let price = catalog.estimate("kimi", "kimi-code/k3.1-pro", date, &usage);
        assert_eq!(price.cny_nanos[0], 13_000_000);
        assert_eq!(price.input_nanos, 0);
        assert_eq!(price.priced_requests, 1);
    }

    #[test]
    fn uses_observed_date_channel_and_original_prompt_for_compacted_usage() {
        let catalog = PriceCatalog::parse(br#"{
          "schema":1, "revision":42, "checked_at":"2026-12-12T12:00:00Z",
          "sources":[{"name":"Example","status":"ok","last_success_at":null,"models":1}],
          "prices": {
            "commandcode:sample": [
              {"observed_from":"2026-12-11","effective_from":null,"currency":"USD",
               "tiers":[{"max_prompt_tokens":1000,"input":1000,"output":2000,"cache_read":100,"cache_write":1000},
                        {"max_prompt_tokens":null,"input":2500,"output":3000,"cache_read":200,"cache_write":2500}]},
              {"observed_from":"2026-12-12","effective_from":null,"currency":"USD",
               "tiers":[{"max_prompt_tokens":null,"input":500,"output":1000,"cache_read":50,"cache_write":500}]}
            ]
          }
        }"#).unwrap();
        let usage = PriceInput {
            prompt: 800,
            input: 2400,
            cache_read: 0,
            cache_write: Some(0),
            generated: 300,
            requests: 3,
        };
        let old = catalog.prices["commandcode:sample"][0].report_day(&Local);
        let new = old.succ_opt().unwrap();
        assert!(catalog
            .estimate("codex", "sample", new, &usage)
            .is_unpriced());
        let old_amount = catalog.estimate("commandcode", "sample", old, &usage);
        let new_amount = catalog.estimate("commandcode", "sample", new, &usage);
        assert_eq!(old_amount.input_nanos, 2_400_000);
        assert_eq!(
            catalog.estimate("commandcode", "sample", old.pred_opt().unwrap(), &usage),
            old_amount
        );
        assert_eq!(new_amount.input_nanos, 1_200_000);
        assert_eq!(new_amount.priced_requests, 3);
    }
}
