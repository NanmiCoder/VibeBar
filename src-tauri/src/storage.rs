use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use crate::alerts::{sanitize_thresholds, DEFAULT_ALERT_THRESHOLDS};
use crate::pty_quota::QuotaSnapshot;
use crate::refresh_policy::{
    normalize_random_tier, normalize_refresh_mode, ALLOWED_FIXED_INTERVALS,
    DEFAULT_FIXED_INTERVAL_MINUTES, RANDOM_TIER_BALANCED, REFRESH_MODE_FIXED, REFRESH_MODE_RANDOM,
};
use crate::token_usage::{HeatmapUsageReport, LocalTokenUsageReport};

pub const PROVIDER_ANTIGRAVITY: &str = "antigravity";
pub const PROVIDER_CODEX: &str = "codex";
pub const PROVIDER_CLAUDE: &str = "claude";
pub const PROVIDER_GROK: &str = "grok";
pub const ALL_PROVIDERS: &[&str] = &[
    PROVIDER_ANTIGRAVITY,
    PROVIDER_CODEX,
    PROVIDER_CLAUDE,
    PROVIDER_GROK,
];

static TMP_SEQ: AtomicU64 = AtomicU64::new(0);

pub fn normalize_provider(raw: &str) -> &'static str {
    match raw.trim().to_ascii_lowercase().as_str() {
        "codex" => PROVIDER_CODEX,
        "claude" => PROVIDER_CLAUDE,
        "grok" => PROVIDER_GROK,
        _ => PROVIDER_ANTIGRAVITY,
    }
}

pub fn normalize_tray_provider(raw: &str) -> &'static str {
    match raw.trim().to_ascii_lowercase().as_str() {
        "antigravity" => PROVIDER_ANTIGRAVITY,
        "codex" => PROVIDER_CODEX,
        "claude" => PROVIDER_CLAUDE,
        "grok" => PROVIDER_GROK,
        _ => "active",
    }
}

fn sanitize_optional_path(path: Option<String>) -> Option<String> {
    path.and_then(|p| {
        let trimmed = p.trim();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed.to_string())
        }
    })
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(default)]
pub struct AppSettings {
    /// UI & tray language: "auto" (follow OS locale), "en", or "zh".
    pub language: String,
    /// Refresh strategy: "random" (default), "fixed", or "manual".
    pub refresh_mode: String,
    /// Random refresh cadence tier when `refresh_mode == "random"`:
    /// "active" (12–24m), "balanced" (20–40m, default), or "relaxed" (40–70m).
    pub random_refresh_tier: String,
    /// Fixed auto-refresh interval in minutes when `refresh_mode == "fixed"`: 15, 30, or 60.
    pub refresh_interval_minutes: u32,
    /// Currently selected provider tab: "antigravity", "codex", "claude", or "grok".
    pub active_provider: String,
    /// Optional explicit path to the official `agy` binary.
    pub custom_agy_path: Option<String>,
    /// Optional explicit path to the official `codex` binary.
    pub custom_codex_path: Option<String>,
    /// Optional explicit path to the official `claude` binary.
    pub custom_claude_path: Option<String>,
    /// Optional explicit path to the official `grok` binary.
    pub custom_grok_path: Option<String>,
    /// Show compact percentage next to the macOS menu bar icon.
    pub show_tray_title: bool,
    /// Which provider's quota is shown in the menu bar: "active", "antigravity", "codex", "claude", or "grok".
    pub tray_provider: String,
    /// Keep popover window pinned above other windows.
    pub pinned: bool,
    /// Hide account email in the UI (privacy mode for screenshots/streaming).
    pub mask_account: bool,
    /// Enable toast alerts when remaining quota drops to or below configured thresholds.
    pub low_quota_alert_enabled: bool,
    /// Remaining-percentage alert thresholds (descending, e.g. [10, 5]).
    pub alert_thresholds: Vec<u32>,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            language: "auto".to_string(),
            refresh_mode: REFRESH_MODE_RANDOM.to_string(),
            random_refresh_tier: RANDOM_TIER_BALANCED.to_string(),
            refresh_interval_minutes: DEFAULT_FIXED_INTERVAL_MINUTES,
            active_provider: PROVIDER_ANTIGRAVITY.to_string(),
            custom_agy_path: None,
            custom_codex_path: None,
            custom_claude_path: None,
            custom_grok_path: None,
            show_tray_title: true,
            tray_provider: "active".to_string(),
            pinned: false,
            mask_account: false,
            low_quota_alert_enabled: true,
            alert_thresholds: DEFAULT_ALERT_THRESHOLDS.to_vec(),
        }
    }
}

impl AppSettings {
    pub fn sanitize(mut self) -> Self {
        self.language = match self.language.trim().to_ascii_lowercase().as_str() {
            "en" => "en".to_string(),
            "zh" | "zh-cn" | "zh-hans" | "zh-tw" | "zh-hant" => "zh".to_string(),
            _ => "auto".to_string(),
        };
        self.refresh_mode = normalize_refresh_mode(&self.refresh_mode).to_string();
        self.random_refresh_tier = normalize_random_tier(&self.random_refresh_tier).to_string();
        if !ALLOWED_FIXED_INTERVALS.contains(&self.refresh_interval_minutes) {
            self.refresh_interval_minutes = DEFAULT_FIXED_INTERVAL_MINUTES;
        }
        self.active_provider = normalize_provider(&self.active_provider).to_string();
        self.tray_provider = normalize_tray_provider(&self.tray_provider).to_string();
        self.custom_agy_path = sanitize_optional_path(self.custom_agy_path);
        self.custom_codex_path = sanitize_optional_path(self.custom_codex_path);
        self.custom_claude_path = sanitize_optional_path(self.custom_claude_path);
        self.custom_grok_path = sanitize_optional_path(self.custom_grok_path);
        self.alert_thresholds = sanitize_thresholds(self.alert_thresholds);
        self
    }
}

/// Parse persisted settings JSON with backward-compatible migration from pre-random configs:
/// - Legacy configs lacking `refresh_mode` with an explicit fixed interval (15/30/60) keep `"fixed"`.
/// - Legacy configs lacking `refresh_mode` with `refresh_interval_minutes == 0` (old default)
///   upgrade to the new default `"random"` (`"balanced"` tier).
pub fn parse_settings_json(raw: &str) -> Option<AppSettings> {
    let val: Value = serde_json::from_str(raw).ok()?;
    let has_refresh_mode = val
        .as_object()
        .map(|obj| obj.contains_key("refresh_mode"))
        .unwrap_or(false);
    let legacy_interval = val
        .get("refresh_interval_minutes")
        .and_then(|v| v.as_u64())
        .map(|v| v as u32);

    let mut settings: AppSettings = serde_json::from_value(val).ok()?;
    if !has_refresh_mode {
        if let Some(mins) = legacy_interval {
            if ALLOWED_FIXED_INTERVALS.contains(&mins) {
                settings.refresh_mode = REFRESH_MODE_FIXED.to_string();
                settings.refresh_interval_minutes = mins;
            } else {
                settings.refresh_mode = REFRESH_MODE_RANDOM.to_string();
                settings.refresh_interval_minutes = DEFAULT_FIXED_INTERVAL_MINUTES;
            }
        }
    }
    Some(settings.sanitize())
}

fn app_data_dir() -> PathBuf {
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("vibebar")
}

fn legacy_agy_usage_dir() -> PathBuf {
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("agy-usage")
}

fn legacy_data_dir() -> PathBuf {
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("agy-quota")
}

fn settings_path() -> PathBuf {
    app_data_dir().join("settings.json")
}

fn cache_filename_for(provider: &str) -> Option<&'static str> {
    match provider.trim().to_ascii_lowercase().as_str() {
        PROVIDER_ANTIGRAVITY => Some("last-quota.json"),
        PROVIDER_CODEX => Some("last-quota-codex.json"),
        PROVIDER_CLAUDE => Some("last-quota-claude.json"),
        PROVIDER_GROK => Some("last-quota-grok.json"),
        _ => None,
    }
}

fn cache_path_for(provider: &str) -> Option<PathBuf> {
    cache_filename_for(provider).map(|name| app_data_dir().join(name))
}

fn token_cache_filename_for(provider_filter: &str) -> &'static str {
    match provider_filter.trim().to_ascii_lowercase().as_str() {
        PROVIDER_ANTIGRAVITY => "last-tokens-antigravity.json",
        PROVIDER_CODEX => "last-tokens-codex.json",
        PROVIDER_CLAUDE => "last-tokens-claude.json",
        PROVIDER_GROK => "last-tokens-grok.json",
        _ => "last-tokens-all.json",
    }
}

fn token_cache_path_for(provider_filter: &str) -> PathBuf {
    app_data_dir().join(token_cache_filename_for(provider_filter))
}

fn write_atomic_json(path: &Path, json: &str) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create config dir: {e}"))?;
    }
    let seq = TMP_SEQ.fetch_add(1, Ordering::Relaxed);
    let pid = std::process::id();
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("data.json");
    let tmp = path.with_file_name(format!(".{file_name}.{pid}.{seq}.tmp"));

    if let Err(e) = fs::write(&tmp, json) {
        let _ = fs::remove_file(&tmp);
        return Err(format!("Failed to write temp file: {e}"));
    }
    if let Err(e) = fs::rename(&tmp, path) {
        let _ = fs::remove_file(&tmp);
        return Err(format!("Failed to commit file: {e}"));
    }
    Ok(())
}

pub fn settings_file_exists() -> bool {
    settings_path().is_file()
        || legacy_agy_usage_dir().join("settings.json").is_file()
        || legacy_data_dir().join("settings.json").is_file()
}

pub fn load_settings() -> AppSettings {
    let path = settings_path();
    let fallback_agy_usage = legacy_agy_usage_dir().join("settings.json");
    let fallback_legacy = legacy_data_dir().join("settings.json");
    let raw = fs::read_to_string(&path)
        .or_else(|_| fs::read_to_string(&fallback_agy_usage))
        .or_else(|_| fs::read_to_string(&fallback_legacy));
    raw.ok()
        .and_then(|raw| parse_settings_json(&raw))
        .unwrap_or_default()
}

pub fn save_settings(settings: &AppSettings) -> Result<(), String> {
    let json = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("Failed to serialize settings: {e}"))?;
    write_atomic_json(&settings_path(), &json)
}

pub fn load_cached_snapshot_for(provider: &str) -> Option<QuotaSnapshot> {
    let normalized = match provider.trim().to_ascii_lowercase().as_str() {
        PROVIDER_ANTIGRAVITY => PROVIDER_ANTIGRAVITY,
        PROVIDER_CODEX => PROVIDER_CODEX,
        PROVIDER_CLAUDE => PROVIDER_CLAUDE,
        PROVIDER_GROK => PROVIDER_GROK,
        _ => return None,
    };
    let file_name = cache_filename_for(normalized)?;
    let path = app_data_dir().join(file_name);
    let fallback_agy_usage = legacy_agy_usage_dir().join(file_name);
    let raw = if normalized == PROVIDER_ANTIGRAVITY {
        let fallback_legacy = legacy_data_dir().join("last-quota.json");
        fs::read_to_string(&path)
            .or_else(|_| fs::read_to_string(&fallback_agy_usage))
            .or_else(|_| fs::read_to_string(&fallback_legacy))
            .ok()?
    } else {
        fs::read_to_string(&path)
            .or_else(|_| fs::read_to_string(&fallback_agy_usage))
            .ok()?
    };
    let mut snap = serde_json::from_str::<QuotaSnapshot>(&raw).ok()?;
    snap.provider = normalized.to_string();
    snap.cached = true;
    Some(snap)
}

pub fn save_cached_snapshot_for(provider: &str, snapshot: &QuotaSnapshot) {
    let Some(path) = cache_path_for(provider) else {
        return;
    };
    let mut to_save = snapshot.clone();
    to_save.provider = normalize_provider(provider).to_string();
    if let Ok(json) = serde_json::to_string_pretty(&to_save) {
        let _ = write_atomic_json(&path, &json);
    }
}

#[allow(dead_code)]
pub fn load_cached_snapshot() -> Option<QuotaSnapshot> {
    load_cached_snapshot_for(PROVIDER_ANTIGRAVITY)
}

#[allow(dead_code)]
pub fn save_cached_snapshot(snapshot: &QuotaSnapshot) {
    let provider = if snapshot.provider.trim().is_empty() {
        PROVIDER_ANTIGRAVITY
    } else {
        snapshot.provider.as_str()
    };
    save_cached_snapshot_for(provider, snapshot);
}

pub fn load_cached_token_usage_for(provider_filter: Option<&str>) -> Option<LocalTokenUsageReport> {
    let key = provider_filter.unwrap_or("all");
    let path = token_cache_path_for(key);
    let raw = fs::read_to_string(&path).ok()?;
    let report = serde_json::from_str::<LocalTokenUsageReport>(&raw).ok()?;
    // Reject cross-midnight stale caches so a previous calendar day is never labeled "Today".
    let today_local = chrono::Local::now().date_naive();
    let scanned_local = chrono::DateTime::parse_from_rfc3339(&report.scanned_at)
        .ok()
        .map(|dt| dt.with_timezone(&chrono::Local).date_naive());
    if scanned_local != Some(today_local) {
        return None;
    }
    Some(report)
}

pub fn save_cached_token_usage_for(provider_filter: &str, report: &LocalTokenUsageReport) {
    let path = token_cache_path_for(provider_filter);
    if let Ok(json) = serde_json::to_string(report) {
        let _ = write_atomic_json(&path, &json);
    }
}

fn heatmap_cache_path() -> PathBuf {
    app_data_dir().join("last-heatmap-usage.json")
}

pub fn load_cached_heatmap_usage() -> Option<HeatmapUsageReport> {
    let raw = fs::read_to_string(heatmap_cache_path()).ok()?;
    let report = serde_json::from_str::<HeatmapUsageReport>(&raw).ok()?;
    let today_str = chrono::Local::now().date_naive().format("%Y-%m-%d").to_string();
    if report.today != today_str || report.schema_version < crate::token_usage::HEATMAP_SCHEMA_VERSION {
        return None;
    }
    Some(report)
}

pub fn save_cached_heatmap_usage(report: &HeatmapUsageReport) {
    if let Ok(json) = serde_json::to_string(report) {
        let _ = write_atomic_json(&heatmap_cache_path(), &json);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::refresh_policy::{RANDOM_TIER_ACTIVE, REFRESH_MODE_MANUAL};

    #[test]
    fn deserializes_legacy_settings_with_multi_provider_defaults() {
        let raw = r#"{
            "language": "zh",
            "refresh_interval_minutes": 30,
            "custom_agy_path": "/usr/local/bin/agy",
            "show_tray_title": false,
            "pinned": true,
            "mask_account": true
        }"#;
        let clean = parse_settings_json(raw).unwrap();
        assert_eq!(clean.language, "zh");
        assert_eq!(clean.refresh_mode, REFRESH_MODE_FIXED);
        assert_eq!(clean.refresh_interval_minutes, 30);
        assert_eq!(clean.active_provider, "antigravity");
        assert_eq!(clean.tray_provider, "active");
        assert_eq!(clean.custom_agy_path.as_deref(), Some("/usr/local/bin/agy"));
        assert_eq!(clean.custom_codex_path, None);
        assert_eq!(clean.custom_claude_path, None);
        assert!(!clean.show_tray_title);
        assert!(clean.pinned);
        assert!(clean.mask_account);
        assert!(clean.low_quota_alert_enabled);
        assert_eq!(clean.alert_thresholds, vec![10, 5]);
    }

    #[test]
    fn sanitizes_provider_fields_and_empty_paths() {
        let raw = AppSettings {
            language: "ZH-CN".to_string(),
            refresh_interval_minutes: 99,
            active_provider: "CODEX".to_string(),
            custom_agy_path: Some("   ".to_string()),
            custom_codex_path: Some("  /opt/homebrew/bin/codex  ".to_string()),
            custom_claude_path: Some("".to_string()),
            show_tray_title: true,
            tray_provider: "invalid".to_string(),
            pinned: false,
            mask_account: false,
            ..AppSettings::default()
        };
        let clean = raw.sanitize();
        assert_eq!(clean.language, "zh");
        assert_eq!(clean.refresh_interval_minutes, DEFAULT_FIXED_INTERVAL_MINUTES);
        assert_eq!(clean.active_provider, "codex");
        assert_eq!(clean.tray_provider, "active");
        assert_eq!(clean.custom_agy_path, None);
        assert_eq!(
            clean.custom_codex_path.as_deref(),
            Some("/opt/homebrew/bin/codex")
        );
        assert_eq!(clean.custom_claude_path, None);

        let claude_tray = AppSettings {
            tray_provider: "CLAUDE".to_string(),
            active_provider: "unknown".to_string(),
            ..AppSettings::default()
        }
        .sanitize();
        assert_eq!(claude_tray.tray_provider, "claude");
        assert_eq!(claude_tray.active_provider, "antigravity");
    }

    #[test]
    fn maps_cache_filenames_per_provider() {
        assert_eq!(cache_filename_for("antigravity"), Some("last-quota.json"));
        assert_eq!(cache_filename_for("codex"), Some("last-quota-codex.json"));
        assert_eq!(cache_filename_for("claude"), Some("last-quota-claude.json"));
        assert_eq!(cache_filename_for("unknown"), None);
        assert_eq!(
            token_cache_filename_for("antigravity"),
            "last-tokens-antigravity.json"
        );
        assert_eq!(token_cache_filename_for("codex"), "last-tokens-codex.json");
        assert_eq!(
            token_cache_filename_for("claude"),
            "last-tokens-claude.json"
        );
        assert_eq!(token_cache_filename_for("all"), "last-tokens-all.json");
        assert_eq!(token_cache_filename_for("unknown"), "last-tokens-all.json");
    }

    #[test]
    fn default_settings_use_balanced_random_mode() {
        let s = AppSettings::default();
        assert_eq!(s.refresh_mode, REFRESH_MODE_RANDOM);
        assert_eq!(s.random_refresh_tier, RANDOM_TIER_BALANCED);
        assert_eq!(s.refresh_interval_minutes, 30);
        assert_eq!(s.active_provider, PROVIDER_ANTIGRAVITY);
        assert_eq!(s.tray_provider, "active");
        assert!(s.low_quota_alert_enabled);
        assert_eq!(s.alert_thresholds, vec![10, 5]);
    }

    #[test]
    fn migrates_legacy_settings_cleanly() {
        // Legacy default (0 = manual) upgrades to new default random mode
        let legacy_default = r#"{"language":"zh","refresh_interval_minutes":0}"#;
        let parsed = parse_settings_json(legacy_default).unwrap();
        assert_eq!(parsed.language, "zh");
        assert_eq!(parsed.refresh_mode, REFRESH_MODE_RANDOM);
        assert_eq!(parsed.random_refresh_tier, RANDOM_TIER_BALANCED);
        assert_eq!(parsed.refresh_interval_minutes, 30);
        assert!(parsed.low_quota_alert_enabled);
        assert_eq!(parsed.alert_thresholds, vec![10, 5]);

        // Legacy explicit fixed interval (15/30/60) stays fixed with that interval
        let legacy_fixed = r#"{"language":"en","refresh_interval_minutes":15}"#;
        let parsed = parse_settings_json(legacy_fixed).unwrap();
        assert_eq!(parsed.refresh_mode, REFRESH_MODE_FIXED);
        assert_eq!(parsed.refresh_interval_minutes, 15);

        // Explicit manual mode is preserved
        let explicit_manual =
            r#"{"refresh_mode":"manual","random_refresh_tier":"active","refresh_interval_minutes":60}"#;
        let parsed = parse_settings_json(explicit_manual).unwrap();
        assert_eq!(parsed.refresh_mode, REFRESH_MODE_MANUAL);
        assert_eq!(parsed.random_refresh_tier, RANDOM_TIER_ACTIVE);
        assert_eq!(parsed.refresh_interval_minutes, 60);
    }

    #[test]
    fn sanitizes_invalid_values() {
        let bad = AppSettings {
            language: "fr".to_string(),
            refresh_mode: "turbo".to_string(),
            random_refresh_tier: "instant".to_string(),
            refresh_interval_minutes: 5,
            custom_agy_path: Some("   ".to_string()),
            alert_thresholds: vec![0, 99],
            ..AppSettings::default()
        }
        .sanitize();
        assert_eq!(bad.language, "auto");
        assert_eq!(bad.refresh_mode, REFRESH_MODE_RANDOM);
        assert_eq!(bad.random_refresh_tier, RANDOM_TIER_BALANCED);
        assert_eq!(bad.refresh_interval_minutes, 30);
        assert_eq!(bad.custom_agy_path, None);
        assert_eq!(bad.alert_thresholds, vec![10, 5]);
    }
}
