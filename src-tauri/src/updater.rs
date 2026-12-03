use chrono::Utc;
use semver::Version;
use serde::Serialize;
use std::env;
use std::path::Path;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Runtime};
use tauri_plugin_updater::{Update, UpdaterExt};
use url::Url;

pub const GITHUB_RELEASES_LATEST_URL: &str = "https://github.com/NanmiCoder/VibeBar/releases/latest";
const CHECK_TIMEOUT_SECS: u64 = 18;
const DOWNLOAD_TIMEOUT_SECS: u64 = 300;
const PROGRESS_EMIT_INTERVAL_MS: u64 = 120;

#[derive(Debug, Clone, Serialize)]
pub struct UpdateStatusSnapshot {
    pub current_version: String,
    /// "idle" | "checking" | "up_to_date" | "available" | "downloading" | "installing" | "error"
    pub status: String,
    pub available_version: Option<String>,
    pub notes: Option<String>,
    pub pub_date: Option<String>,
    pub can_auto_install: bool,
    pub downloaded_bytes: u64,
    pub total_bytes: Option<u64>,
    pub last_checked_at: Option<String>,
    pub last_error: Option<String>,
    pub detected_system_proxy: Option<String>,
    pub effective_proxy: Option<String>,
    pub skipped: bool,
    pub pubkey_configured: bool,
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum ProxyChoice {
    Direct,
    Explicit(Url),
    SystemDefault,
}

enum CheckOutcome {
    Manifest(Option<Update>),
    TagFallback(Option<String>),
}

struct UpdaterInner {
    status: String,
    available_version: Option<String>,
    notes: Option<String>,
    pub_date: Option<String>,
    can_auto_install: bool,
    downloaded_bytes: u64,
    total_bytes: Option<u64>,
    last_checked_at: Option<String>,
    last_error: Option<String>,
    detected_system_proxy: Option<String>,
    effective_proxy: Option<String>,
    busy: bool,
}

impl Default for UpdaterInner {
    fn default() -> Self {
        Self {
            status: "idle".to_string(),
            available_version: None,
            notes: None,
            pub_date: None,
            can_auto_install: false,
            downloaded_bytes: 0,
            total_bytes: None,
            last_checked_at: None,
            last_error: None,
            detected_system_proxy: None,
            effective_proxy: None,
            busy: false,
        }
    }
}

#[derive(Clone, Default)]
pub struct UpdateManager {
    inner: Arc<Mutex<UpdaterInner>>,
}

/// Optional build-time public key override (set via `VIBEBAR_UPDATER_PUBKEY` in CI).
pub fn build_time_pubkey() -> Option<&'static str> {
    option_env!("VIBEBAR_UPDATER_PUBKEY")
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

fn configured_pubkey<R: Runtime>(app: &AppHandle<R>) -> Option<String> {
    if let Some(k) = build_time_pubkey() {
        return Some(k.to_string());
    }
    app.config()
        .plugins
        .0
        .get("updater")
        .and_then(|v| v.get("pubkey"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

pub fn normalize_proxy_url(raw: &str) -> Result<Url, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Proxy URL is empty".to_string());
    }
    let candidate = if let Some(rest) = trimmed
        .strip_prefix("socks://")
        .or_else(|| trimmed.strip_prefix("SOCKS://"))
    {
        format!("socks5h://{rest}")
    } else if trimmed.contains("://") {
        trimmed.to_string()
    } else {
        format!("http://{trimmed}")
    };
    let parsed = Url::parse(&candidate).map_err(|e| format!("Invalid proxy URL: {e}"))?;
    match parsed.scheme() {
        "http" | "https" | "socks5" | "socks5h" => {
            if parsed.host_str().is_none() || parsed.path().starts_with("//") {
                return Err("Invalid proxy URL host".to_string());
            }
            Ok(parsed)
        }
        other => Err(format!("Unsupported proxy scheme: {other}")),
    }
}

fn detect_env_proxy() -> Option<String> {
    for key in [
        "HTTPS_PROXY",
        "https_proxy",
        "ALL_PROXY",
        "all_proxy",
        "HTTP_PROXY",
        "http_proxy",
    ] {
        if let Ok(val) = env::var(key) {
            if let Ok(url) = normalize_proxy_url(&val) {
                return Some(url.to_string());
            }
        }
    }
    None
}

#[allow(dead_code)]
pub fn parse_macos_scutil_proxy(output: &str) -> Option<String> {
    let mut https_enabled = false;
    let mut https_host = String::new();
    let mut https_port = String::new();
    let mut http_enabled = false;
    let mut http_host = String::new();
    let mut http_port = String::new();
    let mut socks_enabled = false;
    let mut socks_host = String::new();
    let mut socks_port = String::new();

    for line in output.lines() {
        let Some((k, v)) = line.split_once(':') else {
            continue;
        };
        let key = k.trim();
        let val = v.trim();
        match key {
            "HTTPSEnable" => https_enabled = val == "1",
            "HTTPSProxy" => https_host = val.to_string(),
            "HTTPSPort" => https_port = val.to_string(),
            "HTTPEnable" => http_enabled = val == "1",
            "HTTPProxy" => http_host = val.to_string(),
            "HTTPPort" => http_port = val.to_string(),
            "SOCKSEnable" => socks_enabled = val == "1",
            "SOCKSProxy" => socks_host = val.to_string(),
            "SOCKSPort" => socks_port = val.to_string(),
            _ => {}
        }
    }

    if https_enabled && !https_host.is_empty() && !https_port.is_empty() {
        let candidate = format!("http://{https_host}:{https_port}");
        if let Ok(url) = normalize_proxy_url(&candidate) {
            return Some(url.to_string());
        }
    }
    if http_enabled && !http_host.is_empty() && !http_port.is_empty() {
        let candidate = format!("http://{http_host}:{http_port}");
        if let Ok(url) = normalize_proxy_url(&candidate) {
            return Some(url.to_string());
        }
    }
    if socks_enabled && !socks_host.is_empty() && !socks_port.is_empty() {
        let candidate = format!("socks5h://{socks_host}:{socks_port}");
        if let Ok(url) = normalize_proxy_url(&candidate) {
            return Some(url.to_string());
        }
    }
    None
}

#[allow(dead_code)]
pub fn parse_windows_proxy_server(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    if !trimmed.contains('=') {
        return normalize_proxy_url(trimmed).ok().map(|u| u.to_string());
    }

    let mut https_val = None;
    let mut http_val = None;
    let mut socks_val = None;
    for part in trimmed.split(';') {
        let Some((scheme, addr)) = part.split_once('=') else {
            continue;
        };
        let addr = addr.trim();
        if addr.is_empty() {
            continue;
        }
        let formatted = |default_prefix: &str| {
            if addr.contains("://") {
                addr.to_string()
            } else {
                format!("{default_prefix}://{addr}")
            }
        };
        match scheme.trim().to_ascii_lowercase().as_str() {
            "https" => https_val = Some(formatted("http")),
            "http" => http_val = Some(formatted("http")),
            "socks" | "socks5" => socks_val = Some(formatted("socks5h")),
            _ => {}
        }
    }

    for candidate in [https_val, http_val, socks_val].into_iter().flatten() {
        if let Ok(url) = normalize_proxy_url(&candidate) {
            return Some(url.to_string());
        }
    }
    None
}

#[cfg(target_os = "macos")]
pub fn detect_os_system_proxy() -> Option<String> {
    if let Ok(out) = std::process::Command::new("/usr/sbin/scutil")
        .arg("--proxy")
        .output()
    {
        if out.status.success() {
            let text = String::from_utf8_lossy(&out.stdout);
            if let Some(proxy) = parse_macos_scutil_proxy(&text) {
                return Some(proxy);
            }
        }
    }
    None
}

#[cfg(target_os = "windows")]
pub fn detect_os_system_proxy() -> Option<String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let out = std::process::Command::new("reg")
        .args([
            "query",
            r"HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings",
        ])
        .creation_flags(CREATE_NO_WINDOW)
        .output();

    if let Ok(out) = out {
        if out.status.success() {
            let text = String::from_utf8_lossy(&out.stdout);
            let mut enabled = false;
            let mut server = String::new();
            for line in text.lines() {
                let cols: Vec<&str> = line.split_whitespace().collect();
                if cols.len() >= 3 {
                    match cols[0] {
                        "ProxyEnable" => {
                            enabled = cols[2].eq_ignore_ascii_case("0x1") || cols[2] == "1";
                        }
                        "ProxyServer" => {
                            server = cols[2..].join(" ");
                        }
                        _ => {}
                    }
                }
            }
            if enabled {
                if let Some(proxy) = parse_windows_proxy_server(&server) {
                    return Some(proxy);
                }
            }
        }
    }
    None
}

#[cfg(all(unix, not(target_os = "macos")))]
pub fn detect_os_system_proxy() -> Option<String> {
    None
}

pub fn detect_system_proxy() -> Option<String> {
    detect_os_system_proxy().or_else(detect_env_proxy)
}

fn resolve_proxy_choice(
    mode: &str,
    custom_proxy: Option<&str>,
    detected_system: Option<&str>,
) -> Result<(ProxyChoice, Option<String>), String> {
    match mode {
        "direct" => Ok((ProxyChoice::Direct, None)),
        "custom" => {
            let raw = custom_proxy
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .ok_or_else(|| {
                    "Custom proxy mode requires a proxy URL (e.g. http://127.0.0.1:7897)"
                        .to_string()
                })?;
            let url = normalize_proxy_url(raw)?;
            let display = url.to_string();
            Ok((ProxyChoice::Explicit(url), Some(display)))
        }
        _ => {
            if let Some(sys) = detected_system {
                if let Ok(url) = normalize_proxy_url(sys) {
                    let display = url.to_string();
                    return Ok((ProxyChoice::Explicit(url), Some(display)));
                }
            }
            Ok((ProxyChoice::SystemDefault, None))
        }
    }
}

pub fn parse_release_tag_from_location(location: &str) -> Option<String> {
    let (_, tail) = location.rsplit_once("/releases/tag/")?;
    let tag = tail
        .split(['?', '#', '/'])
        .next()
        .map(str::trim)
        .filter(|s| !s.is_empty())?;
    let clean = tag
        .strip_prefix('v')
        .or_else(|| tag.strip_prefix('V'))
        .unwrap_or(tag);
    Version::parse(clean).ok().map(|v| v.to_string())
}

#[allow(dead_code)]
pub fn is_macos_translocated_path(exe_path: &Path) -> bool {
    exe_path.to_string_lossy().contains("/AppTranslocation/")
}

#[cfg(target_os = "macos")]
fn is_path_on_readonly_mount(path: &Path) -> bool {
    use std::ffi::CString;
    use std::os::unix::ffi::OsStrExt;

    let Ok(c_path) = CString::new(path.as_os_str().as_bytes()) else {
        return false;
    };
    let mut stat: libc::statfs = unsafe { std::mem::zeroed() };
    let rc = unsafe { libc::statfs(c_path.as_ptr(), &mut stat) };
    if rc != 0 {
        return false;
    }
    (stat.f_flags & (libc::MNT_RDONLY as u32)) != 0
}

#[cfg(target_os = "macos")]
fn is_current_exe_non_updatable() -> bool {
    let Ok(exe) = std::env::current_exe() else {
        return false;
    };
    is_macos_translocated_path(&exe) || is_path_on_readonly_mount(&exe)
}

#[cfg(not(target_os = "macos"))]
fn is_current_exe_non_updatable() -> bool {
    false
}

fn build_reqwest_client(choice: &ProxyChoice, timeout: Duration) -> Result<reqwest::Client, String> {
    let mut builder = reqwest::Client::builder()
        .timeout(timeout)
        .redirect(reqwest::redirect::Policy::none())
        .user_agent(format!("VibeBar/{}", env!("CARGO_PKG_VERSION")));

    match choice {
        ProxyChoice::Direct => {
            builder = builder.no_proxy();
        }
        ProxyChoice::Explicit(url) => {
            let proxy = reqwest::Proxy::all(url.as_str())
                .map_err(|e| format!("Failed to configure proxy: {e}"))?;
            builder = builder.no_proxy().proxy(proxy);
        }
        ProxyChoice::SystemDefault => {}
    }

    builder
        .build()
        .map_err(|e| format!("Failed to build HTTP client: {e}"))
}

async fn check_latest_github_tag_fallback(choice: &ProxyChoice) -> Result<Option<String>, String> {
    let client = build_reqwest_client(choice, Duration::from_secs(CHECK_TIMEOUT_SECS))?;
    let resp = client
        .get(GITHUB_RELEASES_LATEST_URL)
        .send()
        .await
        .map_err(|e| format!("Network request failed: {e}"))?;
    let status = resp.status();
    if status.is_redirection() {
        let loc = resp
            .headers()
            .get(reqwest::header::LOCATION)
            .and_then(|v| v.to_str().ok())
            .ok_or_else(|| format!("GitHub redirect ({status}) missing Location header"))?;
        let tag = parse_release_tag_from_location(loc)
            .ok_or_else(|| format!("Unexpected GitHub redirect target: {loc}"))?;
        return Ok(Some(tag));
    }
    if status == reqwest::StatusCode::NOT_FOUND {
        return Ok(None);
    }
    Err(format!("GitHub returned unexpected HTTP {status}"))
}

fn looks_like_missing_manifest_error(err: &str) -> bool {
    let lower = err.to_ascii_lowercase();
    lower.contains("could not fetch a valid release json") || lower.contains("empty release")
}

fn build_updater<R: Runtime>(
    app: &AppHandle<R>,
    choice: &ProxyChoice,
    timeout: Duration,
) -> Result<tauri_plugin_updater::Updater, String> {
    let mut builder = app.updater_builder().timeout(timeout);
    if let Some(pubkey) = build_time_pubkey() {
        builder = builder.pubkey(pubkey);
    }
    match choice {
        ProxyChoice::Direct => {
            builder = builder.no_proxy();
        }
        ProxyChoice::Explicit(url) => {
            builder = builder.proxy(url.clone());
        }
        ProxyChoice::SystemDefault => {}
    }
    builder
        .build()
        .map_err(|e| format!("Failed to initialize updater: {e}"))
}

async fn check_with_choice<R: Runtime>(
    app: &AppHandle<R>,
    choice: &ProxyChoice,
) -> Result<CheckOutcome, String> {
    let updater = build_updater(app, choice, Duration::from_secs(CHECK_TIMEOUT_SECS))?;
    match updater.check().await {
        Ok(opt) => Ok(CheckOutcome::Manifest(opt)),
        Err(err) => {
            let err_str = err.to_string();
            if looks_like_missing_manifest_error(&err_str) {
                // `tauri-plugin-updater` maps all non-2xx statuses (including 404 when a release
                // predates `latest.json`, as well as 403/429/502/503) to ReleaseNotFound.
                // Verify via `/releases/latest` redirect so real HTTP errors still surface and
                // trigger direct fallback instead of falsely reporting `up_to_date`.
                let tag_opt = check_latest_github_tag_fallback(choice).await?;
                Ok(CheckOutcome::TagFallback(tag_opt))
            } else {
                Err(err_str)
            }
        }
    }
}

impl UpdateManager {
    pub fn refresh_system_proxy(&self) -> Option<String> {
        let detected = detect_system_proxy();
        self.inner.lock().unwrap().detected_system_proxy = detected.clone();
        detected
    }

    fn snapshot_cached<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        skipped_version: Option<&str>,
    ) -> UpdateStatusSnapshot {
        let pubkey_configured = configured_pubkey(app).is_some();
        let installable_location = !is_current_exe_non_updatable();
        let guard = self.inner.lock().unwrap();
        let skipped = match (guard.available_version.as_deref(), skipped_version) {
            (Some(avail), Some(skip)) => {
                avail.eq_ignore_ascii_case(skip.trim().trim_start_matches('v'))
            }
            _ => false,
        };
        UpdateStatusSnapshot {
            current_version: app.package_info().version.to_string(),
            status: guard.status.clone(),
            available_version: guard.available_version.clone(),
            notes: guard.notes.clone(),
            pub_date: guard.pub_date.clone(),
            can_auto_install: guard.can_auto_install && pubkey_configured && installable_location,
            downloaded_bytes: guard.downloaded_bytes,
            total_bytes: guard.total_bytes,
            last_checked_at: guard.last_checked_at.clone(),
            last_error: guard.last_error.clone(),
            detected_system_proxy: guard.detected_system_proxy.clone(),
            effective_proxy: guard.effective_proxy.clone(),
            skipped,
            pubkey_configured,
        }
    }

    pub fn snapshot<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        skipped_version: Option<&str>,
    ) -> UpdateStatusSnapshot {
        let _ = self.refresh_system_proxy();
        self.snapshot_cached(app, skipped_version)
    }

    fn emit_snapshot<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        skipped_version: Option<&str>,
    ) -> UpdateStatusSnapshot {
        let snap = self.snapshot_cached(app, skipped_version);
        let _ = app.emit("update-status-changed", &snap);
        snap
    }

    pub async fn check_for_updates<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        proxy_mode: &str,
        custom_proxy: Option<&str>,
        skipped_version: Option<&str>,
    ) -> UpdateStatusSnapshot {
        {
            let mut guard = self.inner.lock().unwrap();
            if guard.busy {
                drop(guard);
                return self.snapshot_cached(app, skipped_version);
            }
            guard.busy = true;
            guard.status = "checking".to_string();
            guard.last_error = None;
            guard.downloaded_bytes = 0;
            guard.total_bytes = None;
        }
        let detected_sys = self.refresh_system_proxy();
        let _ = self.emit_snapshot(app, skipped_version);

        let resolved = resolve_proxy_choice(proxy_mode, custom_proxy, detected_sys.as_deref());
        let (primary_choice, primary_proxy_label) = match resolved {
            Ok(pair) => pair,
            Err(err) => {
                {
                    let mut guard = self.inner.lock().unwrap();
                    guard.busy = false;
                    guard.status = "error".to_string();
                    guard.last_error = Some(err);
                    guard.last_checked_at = Some(Utc::now().to_rfc3339());
                }
                return self.emit_snapshot(app, skipped_version);
            }
        };

        let mut active_proxy_label = primary_proxy_label;
        let mut res = check_with_choice(app, &primary_choice).await;

        // If auto-detected system proxy is stale/unreachable/failing, retry once directly.
        if res.is_err()
            && proxy_mode == "system"
            && matches!(primary_choice, ProxyChoice::Explicit(_))
        {
            let direct_res = check_with_choice(app, &ProxyChoice::Direct).await;
            if direct_res.is_ok() {
                active_proxy_label = None;
                res = direct_res;
            }
        }

        let pubkey_ok = configured_pubkey(app).is_some() && !is_current_exe_non_updatable();
        let now_iso = Utc::now().to_rfc3339();
        let current_ver = app.package_info().version.clone();

        match res {
            Ok(CheckOutcome::Manifest(Some(update))) => {
                let mut guard = self.inner.lock().unwrap();
                guard.busy = false;
                guard.status = "available".to_string();
                guard.available_version = Some(update.version.clone());
                guard.notes = update.body.clone();
                guard.pub_date = update.date.map(|d| d.to_string());
                guard.can_auto_install = pubkey_ok;
                guard.effective_proxy = active_proxy_label;
                guard.last_checked_at = Some(now_iso);
                guard.last_error = None;
            }
            Ok(CheckOutcome::Manifest(None)) => {
                let mut guard = self.inner.lock().unwrap();
                guard.busy = false;
                guard.status = "up_to_date".to_string();
                guard.available_version = None;
                guard.notes = None;
                guard.pub_date = None;
                guard.can_auto_install = false;
                guard.effective_proxy = active_proxy_label;
                guard.last_checked_at = Some(now_iso);
                guard.last_error = None;
            }
            Ok(CheckOutcome::TagFallback(Some(latest_str))) => {
                let is_newer = Version::parse(&latest_str)
                    .map(|v| v > current_ver)
                    .unwrap_or(false);
                let mut guard = self.inner.lock().unwrap();
                guard.busy = false;
                guard.effective_proxy = active_proxy_label;
                guard.last_checked_at = Some(now_iso);
                guard.last_error = None;
                if is_newer {
                    guard.status = "available".to_string();
                    guard.available_version = Some(latest_str);
                    guard.notes = None;
                    guard.pub_date = None;
                    guard.can_auto_install = false;
                } else {
                    guard.status = "up_to_date".to_string();
                    guard.available_version = None;
                    guard.notes = None;
                    guard.pub_date = None;
                    guard.can_auto_install = false;
                }
            }
            Ok(CheckOutcome::TagFallback(None)) => {
                let mut guard = self.inner.lock().unwrap();
                guard.busy = false;
                guard.status = "up_to_date".to_string();
                guard.available_version = None;
                guard.notes = None;
                guard.pub_date = None;
                guard.can_auto_install = false;
                guard.effective_proxy = active_proxy_label;
                guard.last_checked_at = Some(now_iso);
                guard.last_error = None;
            }
            Err(err) => {
                let mut guard = self.inner.lock().unwrap();
                guard.busy = false;
                guard.status = "error".to_string();
                guard.effective_proxy = active_proxy_label;
                guard.last_checked_at = Some(now_iso);
                guard.last_error = Some(err);
            }
        }

        self.emit_snapshot(app, skipped_version)
    }

    pub async fn download_and_install<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        proxy_mode: &str,
        custom_proxy: Option<&str>,
        skipped_version: Option<&str>,
    ) -> Result<UpdateStatusSnapshot, String> {
        #[cfg(target_os = "macos")]
        if is_current_exe_non_updatable() {
            return Err(
                "Please move VibeBar.app to a writable Applications folder before running in-app updates."
                    .to_string(),
            );
        }

        if configured_pubkey(app).is_none() {
            return Err(
                "In-app signature verification key is not configured for this build. Please download the latest release from GitHub."
                    .to_string(),
            );
        }

        let detected_sys = self.refresh_system_proxy();
        let (choice, proxy_label) =
            resolve_proxy_choice(proxy_mode, custom_proxy, detected_sys.as_deref())?;

        {
            let mut guard = self.inner.lock().unwrap();
            if guard.busy {
                return Err("An update operation is already in progress.".to_string());
            }
            guard.busy = true;
            guard.status = "downloading".to_string();
            guard.downloaded_bytes = 0;
            guard.total_bytes = None;
            guard.last_error = None;
        }
        let _ = self.emit_snapshot(app, skipped_version);

        // Use short CHECK_TIMEOUT_SECS for manifest fetch so dead proxies fall back quickly,
        // then explicitly set `pending.timeout = Some(DOWNLOAD_TIMEOUT_SECS)` for the binary stream.
        let fetch_pending = async |c: &ProxyChoice| -> Result<Option<Update>, String> {
            let updater = build_updater(app, c, Duration::from_secs(CHECK_TIMEOUT_SECS))?;
            updater.check().await.map_err(|e| e.to_string())
        };

        let mut active_proxy_label = proxy_label;
        let mut check_res = fetch_pending(&choice).await;
        if check_res.is_err()
            && proxy_mode == "system"
            && matches!(choice, ProxyChoice::Explicit(_))
        {
            let direct_res = fetch_pending(&ProxyChoice::Direct).await;
            if direct_res.is_ok() {
                active_proxy_label = None;
                check_res = direct_res;
            }
        }

        let mut pending = match check_res {
            Ok(Some(u)) => {
                self.inner.lock().unwrap().effective_proxy = active_proxy_label;
                u
            }
            Ok(None) => {
                {
                    let mut guard = self.inner.lock().unwrap();
                    guard.busy = false;
                    guard.status = "up_to_date".to_string();
                    guard.effective_proxy = active_proxy_label;
                }
                return Ok(self.emit_snapshot(app, skipped_version));
            }
            Err(msg) => {
                {
                    let mut guard = self.inner.lock().unwrap();
                    guard.busy = false;
                    guard.status = "error".to_string();
                    guard.last_error = Some(msg.clone());
                }
                let _ = self.emit_snapshot(app, skipped_version);
                return Err(msg);
            }
        };

        // `Updater::update_from_release` initializes `Update.timeout = None`; set it explicitly
        // so stalled CDN/proxy binary downloads time out cleanly instead of locking `busy` forever.
        pending.timeout = Some(Duration::from_secs(DOWNLOAD_TIMEOUT_SECS));

        let inner_progress = self.inner.clone();
        let app_progress = app.clone();
        let skipped_owned = skipped_version.map(str::to_string);
        let last_emit = Arc::new(Mutex::new(Instant::now() - Duration::from_secs(1)));
        let mgr_progress = self.clone();

        let inner_finish = self.inner.clone();
        let app_finish = app.clone();
        let skipped_finish = skipped_version.map(str::to_string);
        let mgr_finish = self.clone();

        let install_res = pending
            .download_and_install(
                move |chunk_len, content_len| {
                    let should_emit = {
                        let mut guard = inner_progress.lock().unwrap();
                        guard.downloaded_bytes =
                            guard.downloaded_bytes.saturating_add(chunk_len as u64);
                        if content_len.is_some() {
                            guard.total_bytes = content_len;
                        }
                        let mut last = last_emit.lock().unwrap();
                        if last.elapsed() >= Duration::from_millis(PROGRESS_EMIT_INTERVAL_MS) {
                            *last = Instant::now();
                            true
                        } else {
                            false
                        }
                    };
                    if should_emit {
                        let _ = mgr_progress.emit_snapshot(&app_progress, skipped_owned.as_deref());
                    }
                },
                move || {
                    {
                        let mut guard = inner_finish.lock().unwrap();
                        guard.status = "installing".to_string();
                    }
                    let _ = mgr_finish.emit_snapshot(&app_finish, skipped_finish.as_deref());
                },
            )
            .await;

        match install_res {
            Ok(()) => {
                {
                    let mut guard = self.inner.lock().unwrap();
                    guard.busy = false;
                    guard.status = "installing".to_string();
                    guard.last_error = None;
                }
                let _ = self.emit_snapshot(app, skipped_version);
                tokio::time::sleep(Duration::from_millis(180)).await;
                app.restart();
            }
            Err(e) => {
                let msg = e.to_string();
                {
                    let mut guard = self.inner.lock().unwrap();
                    guard.busy = false;
                    guard.status = "error".to_string();
                    guard.last_error = Some(msg.clone());
                }
                let _ = self.emit_snapshot(app, skipped_version);
                Err(msg)
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_macos_scutil_proxy_priority() {
        let sample = r#"
<dictionary> {
  HTTPEnable : 1
  HTTPPort : 7890
  HTTPProxy : 127.0.0.1
  HTTPSEnable : 1
  HTTPSPort : 7897
  HTTPSProxy : 127.0.0.1
  SOCKSEnable : 1
  SOCKSPort : 7891
  SOCKSProxy : 127.0.0.1
}
"#;
        assert_eq!(
            parse_macos_scutil_proxy(sample).as_deref(),
            Some("http://127.0.0.1:7897/")
        );

        let socks_only = r#"
<dictionary> {
  HTTPEnable : 0
  HTTPSEnable : 0
  SOCKSEnable : 1
  SOCKSPort : 1080
  SOCKSProxy : 127.0.0.1
}
"#;
        assert_eq!(
            parse_macos_scutil_proxy(socks_only).as_deref(),
            Some("socks5h://127.0.0.1:1080")
        );

        let disabled = "HTTPEnable : 0\nHTTPSEnable : 0\nSOCKSEnable : 0\n";
        assert_eq!(parse_macos_scutil_proxy(disabled), None);
    }

    #[test]
    fn parses_windows_proxy_server_formats_including_prefixed_schemes() {
        assert_eq!(
            parse_windows_proxy_server("127.0.0.1:7897").as_deref(),
            Some("http://127.0.0.1:7897/")
        );
        assert_eq!(
            parse_windows_proxy_server("http=127.0.0.1:7890;https=127.0.0.1:7891").as_deref(),
            Some("http://127.0.0.1:7891/")
        );
        assert_eq!(
            parse_windows_proxy_server("http=http://127.0.0.1:7890;https=http://127.0.0.1:7897")
                .as_deref(),
            Some("http://127.0.0.1:7897/")
        );
        assert_eq!(
            parse_windows_proxy_server("https=https://127.0.0.1:7890").as_deref(),
            Some("https://127.0.0.1:7890/")
        );
        assert_eq!(
            parse_windows_proxy_server("socks=127.0.0.1:1080").as_deref(),
            Some("socks5h://127.0.0.1:1080")
        );
        assert_eq!(
            parse_windows_proxy_server("socks=socks5://127.0.0.1:1080").as_deref(),
            Some("socks5://127.0.0.1:1080")
        );
        assert_eq!(
            parse_windows_proxy_server("socks=socks://127.0.0.1:1080").as_deref(),
            Some("socks5h://127.0.0.1:1080")
        );
        assert_eq!(parse_windows_proxy_server("   "), None);
    }

    #[test]
    fn normalizes_proxy_urls_and_rejects_invalid_or_double_schemes() {
        assert_eq!(
            normalize_proxy_url("127.0.0.1:7897").unwrap().as_str(),
            "http://127.0.0.1:7897/"
        );
        assert_eq!(
            normalize_proxy_url("socks5://127.0.0.1:1080").unwrap().as_str(),
            "socks5://127.0.0.1:1080"
        );
        assert_eq!(
            normalize_proxy_url("socks://127.0.0.1:1080").unwrap().as_str(),
            "socks5h://127.0.0.1:1080"
        );
        assert!(normalize_proxy_url("http://http://127.0.0.1:7890").is_err());
        assert!(normalize_proxy_url("ftp://127.0.0.1:21").is_err());
        assert!(normalize_proxy_url("   ").is_err());
    }

    #[test]
    fn parses_release_tag_from_github_redirect() {
        assert_eq!(
            parse_release_tag_from_location(
                "https://github.com/NanmiCoder/VibeBar/releases/tag/v0.2.0"
            )
            .as_deref(),
            Some("0.2.0")
        );
        assert_eq!(
            parse_release_tag_from_location(
                "https://github.com/NanmiCoder/VibeBar/releases/tag/0.1.7?foo=1"
            )
            .as_deref(),
            Some("0.1.7")
        );
        assert_eq!(
            parse_release_tag_from_location("https://github.com/NanmiCoder/VibeBar/releases"),
            None
        );
    }

    #[test]
    fn missing_manifest_matcher_does_not_swallow_unrelated_not_found_errors() {
        assert!(looks_like_missing_manifest_error(
            "Could not fetch a valid release JSON from the remote"
        ));
        assert!(!looks_like_missing_manifest_error(
            "target darwin-aarch64 not found in manifest"
        ));
        assert!(!looks_like_missing_manifest_error(
            "dns lookup failed: host not found"
        ));
    }

    #[test]
    fn detects_macos_translocated_paths_without_blocking_external_volumes() {
        assert!(is_macos_translocated_path(Path::new(
            "/private/var/folders/xx/AppTranslocation/ABC/d/VibeBar.app/Contents/MacOS/vibebar"
        )));
        // Writable external SSDs mounted under /Volumes must NOT be rejected by path prefix alone
        assert!(!is_macos_translocated_path(Path::new(
            "/Volumes/ExternalSSD/VibeBar.app/Contents/MacOS/vibebar"
        )));
        assert!(!is_macos_translocated_path(Path::new(
            "/Applications/VibeBar.app/Contents/MacOS/vibebar"
        )));
    }
}
