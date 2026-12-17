use chrono::DateTime;
use serde::{Deserialize, Serialize};
use std::sync::LazyLock;

use crate::api_pricing::model_family;
use crate::pty_quota::{QuotaGroup, QuotaSnapshot, QuotaWindow};
use crate::token_usage::{RangeUsageSummary, TokenTotals};

pub(crate) const FIVE_HOURS_MS: i64 = 5 * 3_600_000;
pub(crate) const WEEK_MS: i64 = 7 * 86_400_000;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum QuotaCycle {
    Anchored {
        start_ms: i64,
        end_ms: i64,
        precision_ms: i64,
        inferred_start: bool,
    },
    Rolling {
        duration_ms: i64,
    },
    ResetOnly {
        end_ms: i64,
        precision_ms: i64,
    },
}

impl QuotaCycle {
    pub(crate) fn anchored(
        start_ms: i64,
        end_ms: i64,
        precision_ms: i64,
        inferred_start: bool,
    ) -> Option<Self> {
        (start_ms > 0 && start_ms < end_ms).then_some(Self::Anchored {
            start_ms,
            end_ms,
            precision_ms,
            inferred_start,
        })
    }

    pub(crate) fn from_reset(end_ms: i64, duration_ms: i64, precision_ms: i64) -> Option<Self> {
        Self::anchored(end_ms.checked_sub(duration_ms)?, end_ms, precision_ms, true)
    }

    pub(crate) fn from_countdown(
        raw: Option<&str>,
        observed_ms: i64,
        duration_ms: i64,
    ) -> Option<Self> {
        let (remaining_ms, precision_ms) = countdown(raw?)?;
        if remaining_ms > duration_ms + precision_ms {
            return None;
        }
        Self::from_reset(
            observed_ms.checked_add(remaining_ms)?,
            duration_ms,
            precision_ms,
        )
    }

    pub(crate) fn duration_ms(&self) -> Option<i64> {
        match *self {
            Self::Anchored {
                start_ms, end_ms, ..
            } => Some(end_ms.saturating_sub(start_ms)),
            Self::Rolling { duration_ms } => Some(duration_ms),
            Self::ResetOnly { .. } => None,
        }
    }
}

fn countdown(raw: &str) -> Option<(i64, i64)> {
    static PART: LazyLock<regex::Regex> =
        LazyLock::new(|| regex::Regex::new(r"\s*(\d+)\s*([dhms])").unwrap());
    let raw = raw.trim();
    if raw == "< 1m" || raw == "<1m" {
        return Some((30_000, 60_000));
    }
    let (mut total, mut last_unit, mut consumed) = (0_i64, i64::MAX, 0);
    while let Some(captures) = PART.captures_at(raw, consumed) {
        let span = captures.get(0)?;
        if span.start() != consumed {
            return None;
        }
        let value = captures.get(1)?.as_str().parse::<i64>().ok()?;
        let unit = match captures.get(2)?.as_str() {
            "d" => 86_400_000,
            "h" => 3_600_000,
            "m" => 60_000,
            "s" => 1000,
            _ => return None,
        };
        if unit >= last_unit {
            return None;
        }
        total = total.checked_add(value.checked_mul(unit)?)?;
        last_unit = unit;
        consumed = span.end();
    }
    (consumed == raw.len() && total > 0).then_some((total, last_unit))
}

pub(crate) fn observation_ms(snapshot: &QuotaSnapshot) -> Option<i64> {
    Some(
        DateTime::parse_from_rfc3339(&snapshot.fetched_at)
            .ok()?
            .timestamp_millis(),
    )
}

/// A CLI may return stale subscription windows even after it switches to API billing.
pub(crate) fn is_api_plan(snapshot: &QuotaSnapshot) -> bool {
    let plan = snapshot.plan.as_deref().unwrap_or_default().trim().to_ascii_lowercase();
    matches!(plan.as_str(), "api" | "api key" | "api_key" | "api-key" | "apikey"
        | "custom provider" | "google cloud" | "gateway")
        || plan.starts_with("api balance")
        || ["bedrock", "vertex", "foundry"].iter().any(|kind| plan.contains(kind))
}

/// Quota snapshots remain the authority. A refill with the same end does not
/// start a new token accounting period, and an expired snapshot is never rolled forward.
pub(crate) fn observe_snapshot(
    previous: Option<&QuotaSnapshot>,
    next: &mut QuotaSnapshot,
    last_identity: &mut Option<String>,
) {
    let Some(observed_ms) = observation_ms(next) else { return };
    let current = next.account.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let account_changed = last_identity.as_deref()
        .or_else(|| previous.and_then(|p| p.account.as_deref()))
        .zip(current)
        .is_some_and(|(old, new)| !old.trim().is_empty() && !old.trim().eq_ignore_ascii_case(new));
    if let Some(current) = current {
        *last_identity = Some(current.to_owned());
    } else if last_identity.is_none() {
        *last_identity = previous.and_then(|p| p.account.clone());
    }
    let billing_changed = previous.is_some_and(|old| is_api_plan(old) != is_api_plan(next));
    next.account_observed_since_ms = if account_changed || billing_changed {
        Some(observed_ms)
    } else {
        previous.and_then(|previous| previous.account_observed_since_ms)
    };
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum CycleSlot {
    #[default]
    Weekly,
    FiveHour,
}

fn is_codex_main_group(group: &QuotaGroup) -> bool {
    group.name.eq_ignore_ascii_case("codex")
        || group.name.eq_ignore_ascii_case("codex models")
        || group
            .models
            .iter()
            .any(|model| model.eq_ignore_ascii_case("all models"))
}

pub(crate) fn cycle_for(
    snapshot: &QuotaSnapshot,
    group: &QuotaGroup,
    window: &QuotaWindow,
    slot: CycleSlot,
) -> Option<QuotaCycle> {
    if let Some(cycle) = &window.cycle {
        return Some(cycle.clone());
    }
    // Only backfill slot lengths documented for this provider and type of window.
    if matches!(snapshot.provider.as_str(), "antigravity" | "claude")
        || (snapshot.provider == "minimax" && slot == CycleSlot::Weekly)
    {
        let duration = if slot == CycleSlot::Weekly {
            WEEK_MS
        } else {
            FIVE_HOURS_MS
        };
        return QuotaCycle::from_countdown(
            window.resets_in.as_deref(),
            observation_ms(snapshot)?,
            duration,
        );
    }
    if snapshot.provider == "kimi" && slot == CycleSlot::FiveHour {
        return Some(QuotaCycle::Rolling {
            duration_ms: FIVE_HOURS_MS,
        });
    }
    if snapshot.provider == "kimi" && !window.status_text.to_ascii_lowercase().contains("monthly") {
        return QuotaCycle::from_countdown(
            window.resets_in.as_deref(),
            observation_ms(snapshot)?,
            WEEK_MS,
        );
    }
    let (remaining_ms, precision_ms) = countdown(window.resets_in.as_deref()?)?;
    let end_ms = observation_ms(snapshot)?.checked_add(remaining_ms)?;
    if snapshot.provider == "codex"
        && snapshot.source == "official-codex-app-server"
        && slot == CycleSlot::Weekly
        && is_codex_main_group(group)
        && matches!(snapshot.plan.as_deref(), Some("Plus" | "Pro"))
        && remaining_ms <= WEEK_MS
    {
        // The app-server adapter floors the countdown to hours once it displays days.
        return QuotaCycle::from_reset(end_ms, WEEK_MS, precision_ms.min(3_600_000));
    }
    Some(QuotaCycle::ResetOnly {
        end_ms,
        precision_ms,
    })
}

pub(crate) fn group_window(group: &QuotaGroup, slot: CycleSlot) -> Option<&QuotaWindow> {
    match slot {
        CycleSlot::Weekly => group.weekly.as_ref(),
        CycleSlot::FiveHour => group.five_hour.as_ref(),
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct QuotaCycleSelection {
    pub provider: String,
    pub group: Option<usize>,
    pub group_name: Option<String>,
    pub slot: Option<CycleSlot>,
}

#[derive(Debug, Clone, Serialize)]
pub struct QuotaCycleOption {
    pub group: usize,
    pub name: String,
    pub slot: CycleSlot,
    pub duration_ms: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct QuotaCycleUsage {
    pub provider: String,
    pub options: Vec<QuotaCycleOption>,
    pub selected: Option<QuotaCycleOption>,
    pub cycle: Option<QuotaCycle>,
    pub start_ms: Option<i64>,
    pub covered_start_ms: Option<i64>,
    pub through_ms: Option<i64>,
    pub status: &'static str,
    pub history_partial: bool,
    pub account_partial: bool,
    pub unassigned_requests: u64,
    pub summary: Option<RangeUsageSummary>,
    pub hourly: Vec<QuotaCycleHour>,
}

#[derive(Debug, Default, Serialize)]
pub struct QuotaCycleReport {
    pub rows: Vec<QuotaCycleUsage>,
    pub combined: Option<RangeUsageSummary>,
}

#[derive(Debug, Clone, Serialize)]
pub struct QuotaCycleHour {
    pub start_ms: i64,
    pub totals: TokenTotals,
}

impl QuotaCycleUsage {
    pub(crate) fn resolve(
        selection: &QuotaCycleSelection,
        snapshot: Option<&QuotaSnapshot>,
        now_ms: i64,
    ) -> Self {
        let mut usage = Self {
            provider: selection.provider.clone(),
            options: Vec::new(),
            selected: None,
            cycle: None,
            start_ms: None,
            covered_start_ms: None,
            through_ms: None,
            status: "unavailable",
            history_partial: false,
            account_partial: false,
            unassigned_requests: 0,
            summary: None,
            hourly: Vec::new(),
        };
        let Some(snapshot) = snapshot else {
            return usage;
        };
        if is_api_plan(snapshot) {
            return usage;
        }
        for (index, group) in snapshot.groups.iter().enumerate() {
            for slot in [CycleSlot::Weekly, CycleSlot::FiveHour] {
                if let Some(window) = group_window(group, slot) {
                    usage.options.push(QuotaCycleOption {
                        group: index,
                        name: group.name.clone(),
                        slot,
                        duration_ms: cycle_for(snapshot, group, window, slot)
                            .and_then(|cycle| cycle.duration_ms()),
                    });
                }
            }
        }
        let named_group = selection.group_name.as_ref().and_then(|name| {
            usage
                .options
                .iter()
                .find(|option| &option.name == name)
                .map(|option| option.group)
        });
        let requested_group =
            named_group.or_else(|| selection.group.filter(|_| selection.group_name.is_none()));
        let group_index = requested_group
            .filter(|index| usage.options.iter().any(|option| option.group == *index))
            .or_else(|| {
                usage
                    .options
                    .iter()
                    .find(|option| option.duration_ms.is_some())
                    .map(|option| option.group)
            })
            .or_else(|| usage.options.first().map(|option| option.group));
        let Some(group_index) = group_index else {
            return usage;
        };
        usage.selected = usage
            .options
            .iter()
            .find(|option| {
                option.group == group_index
                    && requested_group == Some(group_index)
                    && selection.slot == Some(option.slot)
            })
            .or_else(|| {
                usage
                    .options
                    .iter()
                    .filter(|option| option.group == group_index)
                    .max_by_key(|option| option.duration_ms)
            })
            .cloned();
        let Some(option) = &usage.selected else {
            return usage;
        };
        let Some(group) = snapshot.groups.get(option.group) else {
            return usage;
        };
        let Some(window) = group_window(group, option.slot) else {
            return usage;
        };
        let Some(cycle) = cycle_for(snapshot, group, window, option.slot) else {
            return usage;
        };
        let (start_ms, through_ms, ended) = match cycle {
            QuotaCycle::Anchored {
                start_ms, end_ms, ..
            } => (start_ms, now_ms.min(end_ms), now_ms >= end_ms),
            QuotaCycle::Rolling { duration_ms } => {
                (now_ms.saturating_sub(duration_ms), now_ms, false)
            }
            QuotaCycle::ResetOnly { .. } => {
                usage.cycle = Some(cycle);
                return usage;
            }
        };
        usage.cycle = Some(cycle);
        usage.start_ms = Some(start_ms);
        usage.through_ms = Some(through_ms);
        usage.status = if start_ms <= 0 || CycleModels::for_group(snapshot, option.group).is_none()
        {
            "unavailable"
        } else if start_ms >= through_ms {
            "pending"
        } else if ended {
            "ended"
        } else {
            "ready"
        };
        usage
    }
}

fn normalized_model(raw: &str) -> String {
    let lower = raw.trim().to_ascii_lowercase();
    let clean = lower
        .strip_suffix(')')
        .and_then(|name| name.rsplit_once(" ("))
        .and_then(|(base, suffix)| {
            matches!(
                suffix,
                "minimal" | "low" | "medium" | "high" | "xhigh" | "max" | "thinking"
            )
            .then_some(base)
        })
        .unwrap_or(&lower);
    let family = model_family(clean);
    let name = family.trim().to_ascii_lowercase();
    let name = match name.as_str() {
        "orchestrator (neon)" => "gemini-4-neon",
        "orchestrator (carbon)" => "gemini-4-carbon",
        "orchestrator (argon)" => "gemini-4-argon",
        "orchestrator (hydrogen)" => "gemini-4-hydrogen",
        _ => &name,
    };
    let id = name
        .split_whitespace()
        .collect::<Vec<_>>()
        .join("-")
        .replace('.', "-");
    let spark_slug = id.starts_with("gpt-")
        && id
            .split_once("-codex-spark")
            .is_some_and(|(_, suffix)| suffix.is_empty() || suffix.starts_with('-'));
    if spark_slug
        || matches!(
            id.as_str(),
            "spark" | "codex-spark" | "spark-models" | "codex-spark-models"
        )
    {
        "codex-spark".into()
    } else {
        id
    }
}

#[derive(Debug)]
pub(crate) struct CycleModels {
    native_provider: Option<String>,
    names: Vec<String>,
    excluded: Vec<String>,
}

impl CycleModels {
    pub(crate) fn for_group(snapshot: &QuotaSnapshot, index: usize) -> Option<Self> {
        let provider = snapshot.provider.as_str();
        let group = snapshot.groups.get(index)?;
        let all = matches!(provider, "grok" | "kimi")
            || (provider == "claude"
                && group
                    .models
                    .iter()
                    .any(|model| model.eq_ignore_ascii_case("all models")))
            || (provider == "codex" && is_codex_main_group(group))
            || (provider == "minimax"
                && group
                    .models
                    .iter()
                    .any(|model| model.eq_ignore_ascii_case("general")));
        let names = group_model_names(group);
        let excluded = if all && provider == "codex" {
            snapshot
                .groups
                .iter()
                .enumerate()
                .filter(|(sibling, _)| *sibling != index)
                .flat_map(|(_, group)| group_model_names(group))
                .collect()
        } else {
            Vec::new()
        };
        (all || !names.is_empty()).then_some(Self {
            native_provider: all.then(|| provider.to_owned()),
            names,
            excluded,
        })
    }

    pub(crate) fn includes(&self, model: &str) -> bool {
        let model = normalized_model(model);
        if let Some(provider) = &self.native_provider {
            return is_native_model(provider, &model) && !matches_model(&self.excluded, &model);
        }
        matches_model(&self.names, &model)
    }
}

fn group_model_names(group: &QuotaGroup) -> Vec<String> {
    let mut models: Vec<_> = group
        .models
        .iter()
        .map(|model| normalized_model(model))
        .filter(|model| !matches!(model.as_str(), "" | "all-models" | "general" | "unknown"))
        .collect();
    if models.is_empty() && normalized_model(&group.name) == "codex-spark" {
        models.push("codex-spark".into());
    }
    models
}

fn matches_model(names: &[String], model: &str) -> bool {
    names.iter().any(|name| {
        model == name
            || model
                .strip_prefix(name)
                .is_some_and(|rest| rest.starts_with('-'))
    })
}

fn is_native_model(provider: &str, model: &str) -> bool {
    if crate::api_pricing::is_missing_model(model, provider) {
        return false;
    }
    let numbered_family = |prefix: &str| {
        model
            .strip_prefix(prefix)
            .is_some_and(|rest| rest.as_bytes().first().is_some_and(u8::is_ascii_digit))
    };
    match provider {
        "claude" => {
            ["claude-", "opus-", "sonnet-", "haiku-"]
                .iter()
                .any(|prefix| model.starts_with(*prefix))
                || matches!(model, "opus" | "sonnet" | "haiku")
        }
        "codex" => model.starts_with("gpt-") || model.starts_with("codex-") || numbered_family("o"),
        "kimi" => model.starts_with("kimi-") || numbered_family("k"),
        "grok" => model.starts_with("grok-") || numbered_family("grok"),
        "minimax" => model.starts_with("minimax-") || numbered_family("abab"),
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn api_plan_ignores_retained_windows_and_resets_coverage_when_resubscribing() {
        let mut active = fixture("codex", QuotaCycle::anchored(1, 100, 0, false).unwrap(), 50);
        let selection = QuotaCycleSelection {
            provider: "codex".into(), group: None, group_name: None, slot: None,
        };
        let mut api = active.clone();
        for plan in ["API Key", "API Balance · 6.0", "Google Cloud", "Amazon Bedrock", "Custom Provider"] {
            api.plan = Some(plan.into());
            assert!(QuotaCycleUsage::resolve(&selection, Some(&api), 10).cycle.is_none());
        }
        observe_snapshot(Some(&api), &mut active, &mut None);
        assert_eq!(active.account_observed_since_ms, observation_ms(&active));
    }

    #[test]
    fn countdown_uses_the_granularity_of_the_last_displayed_unit() {
        assert_eq!(countdown("2d 10h"), Some((208_800_000, 3_600_000)));
        assert_eq!(countdown("40m"), Some((2_400_000, 60_000)));
        assert_eq!(countdown("< 1m"), Some((30_000, 60_000)));
        for bad in ["tomorrow", "2 hours", "5h13m junk", "2h 1h", "0m"] {
            assert_eq!(countdown(bad), None);
        }
    }

    fn fixture(provider: &str, cycle: QuotaCycle, used_percent: u64) -> QuotaSnapshot {
        serde_json::from_value(json!({
            "provider": provider, "source": "fixture", "agy_binary": "fixture",
            "fetched_at": "2026-12-12T12:00:00Z", "cached": false, "account": "first",
            "groups": [{"name": "codex", "models": ["All Models"], "weekly": {
                "remaining_percent":100-used_percent, "used_percent":used_percent,
                "status_text":"", "cycle":cycle
            }}]
        }))
        .unwrap()
    }

    #[test]
    fn legacy_codex_countdown_only_backfills_personal_main_weekly_window() {
        let now = 1_797_076_800_000_i64;
        let official_cycle = QuotaCycle::from_reset(now + WEEK_MS, WEEK_MS, 0).unwrap();
        let mut snapshot = fixture("codex", official_cycle.clone(), 34);
        snapshot.source = "official-codex-app-server".into();
        snapshot.plan = Some("Pro".into());
        let group = &mut snapshot.groups[0];
        group.name = "CODEX MODELS".into();
        group.models.clear();
        let window = group.weekly.as_mut().unwrap();
        window.resets_in = Some("5d 14h".into());
        assert_eq!(
            cycle_for(
                &snapshot,
                &snapshot.groups[0],
                snapshot.groups[0].weekly.as_ref().unwrap(),
                CycleSlot::Weekly
            ),
            Some(official_cycle)
        );
        let mut window = snapshot.groups[0].weekly.clone().unwrap();
        window.cycle = None;
        let observed = observation_ms(&snapshot).unwrap();
        let expected_end = observed + 5 * 86_400_000 + 14 * 3_600_000;
        let cycle = cycle_for(&snapshot, &snapshot.groups[0], &window, CycleSlot::Weekly);
        assert_eq!(
            cycle,
            QuotaCycle::from_reset(expected_end, WEEK_MS, 3_600_000)
        );
        assert!(CycleModels::for_group(&snapshot, 0)
            .unwrap()
            .includes("gpt-6.2-sol"));

        let mut spark = snapshot.groups[0].clone();
        spark.name = "Spark".into();
        assert!(matches!(
            cycle_for(&snapshot, &spark, &window, CycleSlot::Weekly),
            Some(QuotaCycle::ResetOnly { .. })
        ));
        for plan in [Some("Team"), Some("Go"), None] {
            snapshot.plan = plan.map(str::to_owned);
            assert!(matches!(
                cycle_for(&snapshot, &snapshot.groups[0], &window, CycleSlot::Weekly),
                Some(QuotaCycle::ResetOnly { .. })
            ));
        }
    }

    #[test]
    fn refills_keep_the_old_boundary_and_restarts_adopt_the_replacement_schedule() {
        let now = 1_797_076_800_000_i64;
        let selection = QuotaCycleSelection {
            provider: "claude".into(),
            group: None,
            group_name: None,
            slot: None,
        };
        let old = fixture(
            "claude",
            QuotaCycle::from_reset(now + 86_400_000, WEEK_MS, 0).unwrap(),
            80,
        );
        let mut refill = fixture(
            "claude",
            old.groups[0]
                .weekly
                .as_ref()
                .unwrap()
                .cycle
                .clone()
                .unwrap(),
            0,
        );
        let mut previous_identity = None;
        observe_snapshot(Some(&old), &mut refill, &mut previous_identity);
        assert_eq!(
            QuotaCycleUsage::resolve(&selection, Some(&old), now).start_ms,
            QuotaCycleUsage::resolve(&selection, Some(&refill), now).start_ms
        );
        let new_cycle = QuotaCycle::from_reset(now + WEEK_MS, WEEK_MS, 0).unwrap();
        let restarted = fixture("claude", new_cycle, 0);
        assert_eq!(
            QuotaCycleUsage::resolve(&selection, Some(&restarted), now + 1).start_ms,
            Some(now)
        );
        let ended = QuotaCycleUsage::resolve(&selection, Some(&old), now + 2 * 86_400_000);
        assert_eq!(
            (ended.status, ended.through_ms),
            ("ended", Some(now + 86_400_000))
        );
        refill.account = None;
        observe_snapshot(Some(&old), &mut refill, &mut previous_identity);
        assert!(refill.account.is_none());
        let mut new_account = old.clone();
        new_account.account = Some("second".into());
        observe_snapshot(Some(&refill), &mut new_account, &mut previous_identity);
        assert_eq!(
            new_account.account_observed_since_ms,
            observation_ms(&new_account)
        );
    }

    #[test]
    fn rolling_window_advances_but_an_unknown_duration_never_creates_a_start() {
        let now = 1_797_076_800_000_i64;
        let selection = QuotaCycleSelection {
            provider: "kimi".into(),
            group: None,
            group_name: None,
            slot: None,
        };
        let snapshot = fixture(
            "kimi",
            QuotaCycle::Rolling {
                duration_ms: FIVE_HOURS_MS,
            },
            20,
        );
        let cycle = QuotaCycleUsage::resolve(&selection, Some(&snapshot), now + 60_000);
        assert_eq!(cycle.start_ms, Some(now + 60_000 - FIVE_HOURS_MS));
        let snapshot = fixture(
            "kimi",
            QuotaCycle::ResetOnly {
                end_ms: now + 60_000,
                precision_ms: 60_000,
            },
            20,
        );
        let cycle = QuotaCycleUsage::resolve(&selection, Some(&snapshot), now);
        assert_eq!((cycle.status, cycle.start_ms), ("unavailable", None));
        assert!(cycle.cycle.is_some());
    }

    #[test]
    fn all_models_scopes_exclude_proxy_models_and_codex_sibling_pools() {
        let cycle = QuotaCycle::Rolling {
            duration_ms: FIVE_HOURS_MS,
        };
        let mut codex = fixture("codex", cycle.clone(), 20);
        let mut spark = codex.groups[0].clone();
        spark.name = "Spark".into();
        spark.models = vec!["Spark".into()];
        codex.groups.push(spark);
        let main = CycleModels::for_group(&codex, 0).unwrap();
        assert!(main.includes("gpt-6.2-sol"));
        assert!(main.includes("o3"));
        assert!(!main.includes("gpt-5.3-codex-spark"));
        assert!(!main.includes("gemini-4-neon"));
        assert!(CycleModels::for_group(&codex, 1)
            .unwrap()
            .includes("gpt-5.3-codex-spark"));
        let claude = fixture("claude", cycle, 20);
        let main = CycleModels::for_group(&claude, 0).unwrap();
        assert!(main.includes("claude-opus-5-5"));
        assert!(!main.includes("glm-5"));
        assert!(!main.includes("deepseek-v4"));
        assert!(!main.includes("unknown"));
    }

    #[test]
    fn model_group_matches_display_names_with_reasoning_effort() {
        let mut snapshot = fixture(
            "antigravity",
            QuotaCycle::Rolling {
                duration_ms: FIVE_HOURS_MS,
            },
            20,
        );
        snapshot.groups[0].models = vec![
            "Claude Opus 5.5 (Thinking)".into(),
            "Gemini 3.1 Pro (High)".into(),
        ];
        let scope = CycleModels::for_group(&snapshot, 0).unwrap();
        assert!(scope.includes("claude-opus-5-5-thinking"));
        assert!(scope.includes("gemini-3.1-pro"));
        assert!(!scope.includes("gemini-4-neon"));
    }
}
