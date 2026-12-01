use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

use crate::pty_quota::QuotaSnapshot;

/// Allowed low-frequency auto-refresh intervals (minutes).
/// `0` means manual-only (safest default).
pub const ALLOWED_INTERVALS: &[u32] = &[0, 15, 30, 60];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct AppSettings {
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
        .join("agy-quota")
}

fn settings_path() -> PathBuf {
    app_data_dir().join("settings.json")
}

fn cache_path() -> PathBuf {
    app_data_dir().join("last-quota.json")
}

pub fn load_settings() -> AppSettings {
    let path = settings_path();
    fs::read_to_string(path)
        .ok()
        .and_then(|raw| serde_json::from_str::<AppSettings>(&raw).ok())
        .map(AppSettings::sanitize)
        .unwrap_or_default()
}

pub fn save_settings(settings: &AppSettings) -> Result<(), String> {
    let dir = app_data_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create config dir: {e}"))?;
    let path = settings_path();
    let tmp = path.with_extension("json.tmp");
    let json = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("Failed to serialize settings: {e}"))?;
    fs::write(&tmp, json).map_err(|e| format!("Failed to write settings: {e}"))?;
    fs::rename(&tmp, &path).map_err(|e| format!("Failed to commit settings: {e}"))?;
    Ok(())
}

pub fn load_cached_snapshot() -> Option<QuotaSnapshot> {
    let path = cache_path();
    let raw = fs::read_to_string(path).ok()?;
    let mut snap = serde_json::from_str::<QuotaSnapshot>(&raw).ok()?;
    snap.cached = true;
    Some(snap)
}

pub fn save_cached_snapshot(snapshot: &QuotaSnapshot) {
    let dir = app_data_dir();
    if fs::create_dir_all(&dir).is_err() {
        return;
    }
    let path = cache_path();
    let tmp = path.with_extension("json.tmp");
    if let Ok(json) = serde_json::to_string_pretty(snapshot) {
        if fs::write(&tmp, json).is_ok() {
            let _ = fs::rename(&tmp, &path);
        }
    }
}
