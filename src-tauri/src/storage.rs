use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use crate::pty_quota::QuotaSnapshot;

/// Allowed low-frequency auto-refresh intervals (minutes).
/// `0` means manual-only (safest default).
pub const ALLOWED_INTERVALS: &[u32] = &[0, 15, 30, 60];

static TMP_SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(default)]
pub struct AppSettings {
    /// UI & tray language: "auto" (follow OS locale), "en", or "zh".
    pub language: String,
    /// Auto-refresh interval in minutes: 0 (manual), 15, 30, or 60.
    pub refresh_interval_minutes: u32,
    /// Optional explicit path to the official `agy` binary.
    pub custom_agy_path: Option<String>,
    /// Show compact percentage next to the macOS menu bar icon.
    pub show_tray_title: bool,
    /// Keep popover window pinned above other windows.
    pub pinned: bool,
    /// Hide account email in the UI (privacy mode for screenshots/streaming).
    pub mask_account: bool,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            language: "auto".to_string(),
            refresh_interval_minutes: 0, // Safe default: manual refresh only
            custom_agy_path: None,
            show_tray_title: true,
            pinned: false,
            mask_account: false,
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
        if !ALLOWED_INTERVALS.contains(&self.refresh_interval_minutes) {
            self.refresh_interval_minutes = 0;
        }
        if let Some(ref p) = self.custom_agy_path {
            let trimmed = p.trim();
            if trimmed.is_empty() {
                self.custom_agy_path = None;
            } else {
                self.custom_agy_path = Some(trimmed.to_string());
            }
        }
        self
    }
}

fn app_data_dir() -> PathBuf {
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

fn cache_path() -> PathBuf {
    app_data_dir().join("last-quota.json")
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

pub fn load_settings() -> AppSettings {
    let path = settings_path();
    let fallback = legacy_data_dir().join("settings.json");
    let raw = fs::read_to_string(&path).or_else(|_| fs::read_to_string(&fallback));
    raw.ok()
        .and_then(|raw| serde_json::from_str::<AppSettings>(&raw).ok())
        .map(AppSettings::sanitize)
        .unwrap_or_default()
}

pub fn save_settings(settings: &AppSettings) -> Result<(), String> {
    let json = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("Failed to serialize settings: {e}"))?;
    write_atomic_json(&settings_path(), &json)
}

pub fn load_cached_snapshot() -> Option<QuotaSnapshot> {
    let path = cache_path();
    let fallback = legacy_data_dir().join("last-quota.json");
    let raw = fs::read_to_string(&path)
        .or_else(|_| fs::read_to_string(&fallback))
        .ok()?;
    let mut snap = serde_json::from_str::<QuotaSnapshot>(&raw).ok()?;
    snap.cached = true;
    Some(snap)
}

pub fn save_cached_snapshot(snapshot: &QuotaSnapshot) {
    if let Ok(json) = serde_json::to_string_pretty(snapshot) {
        let _ = write_atomic_json(&cache_path(), &json);
    }
}
