use chrono::Utc;
use semver::Version;
use serde::{Deserialize, Serialize};
use std::env;
use std::path::Path;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Runtime};
use tauri_plugin_updater::{Update, UpdaterExt};
use url::Url;

#[cfg(target_os = "linux")]
mod linux;

enum InstallOutcome {
    Installed,
    #[cfg(target_os = "linux")]
    Cancelled,
}

pub const GITHUB_RELEASES_LATEST_URL: &str = "https://github.com/NanmiCoder/VibeBar/releases/latest";
const PRICE_FEED_URL: &str =
    "https://github.com/NanmiCoder/VibeBar/releases/download/pricing-feed/api-prices.json";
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

fn format_host_port(host: &str, port: &str) -> String {
    let host = host.trim();
    let port = port.trim();
    if host.contains(':') && !host.starts_with('[') && !host.ends_with(']') {
        format!("[{host}]:{port}")
    } else {
        format!("{host}:{port}")
    }
}

fn normalize_no_proxy_entries<'a>(
    raw_entries: impl IntoIterator<Item = &'a str>,
) -> Option<String> {
    let mut cleaned: Vec<String> = Vec::new();
    for raw in raw_entries {
        for part in raw.split([',', ';']) {
            for token in part.split_whitespace() {
                let trimmed = token.trim();
                if trimmed.is_empty() || trimmed == "*" || trimmed.eq_ignore_ascii_case("<local>") {
                    continue;
                }
                if !cleaned
                    .iter()
                    .any(|existing| existing.eq_ignore_ascii_case(trimmed))
                {
                    cleaned.push(trimmed.to_string());
                }
            }
        }
    }
    if cleaned.is_empty() {
        None
    } else {
        Some(cleaned.join(","))
    }
}

fn detect_env_proxy_from<FProbe>(
    entries: &[(&str, String)],
    mut probe_reachable: FProbe,
) -> (Option<String>, bool)
where
    FProbe: FnMut(&Url) -> bool,
{
    let mut saw_unreachable = false;
    for (_, val) in entries {
        if val.trim().is_empty() {
            continue;
        }
        if let Ok(url) = normalize_proxy_url(val) {
            if probe_reachable(&url) {
                return (Some(url.to_string()), false);
            }
            saw_unreachable = true;
        }
    }
    (None, saw_unreachable)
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
        let candidate = format!("http://{}", format_host_port(&https_host, &https_port));
        if let Ok(url) = normalize_proxy_url(&candidate) {
            return Some(url.to_string());
        }
    }
    if http_enabled && !http_host.is_empty() && !http_port.is_empty() {
        let candidate = format!("http://{}", format_host_port(&http_host, &http_port));
        if let Ok(url) = normalize_proxy_url(&candidate) {
            return Some(url.to_string());
        }
    }
    if socks_enabled && !socks_host.is_empty() && !socks_port.is_empty() {
        let candidate = format!("socks5h://{}", format_host_port(&socks_host, &socks_port));
        if let Ok(url) = normalize_proxy_url(&candidate) {
            return Some(url.to_string());
        }
    }
    None
}

#[allow(dead_code)]
pub fn parse_macos_scutil_no_proxy(output: &str) -> Option<String> {
    let mut in_exceptions = false;
    let mut items: Vec<&str> = Vec::new();

    for line in output.lines() {
        let trimmed = line.trim();
        if !in_exceptions {
            if let Some((k, v)) = trimmed.split_once(':') {
                if k.trim() == "ExceptionsList" && v.contains('{') {
                    in_exceptions = true;
                }
            }
            continue;
        }

        if trimmed.starts_with('}') {
            in_exceptions = false;
            continue;
        }

        if let Some((idx, val)) = trimmed.split_once(':') {
            let idx = idx.trim();
            if !idx.is_empty() && idx.chars().all(|c| c.is_ascii_digit()) {
                items.push(val.trim());
            }
        }
    }

    normalize_no_proxy_entries(items)
}

#[allow(dead_code)]
pub fn parse_windows_proxy_override(raw: &str) -> Option<String> {
    normalize_no_proxy_entries(std::iter::once(raw))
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

#[cfg(target_os = "macos")]
pub fn detect_os_system_no_proxy() -> Option<String> {
    if let Ok(out) = std::process::Command::new("/usr/sbin/scutil")
        .arg("--proxy")
        .output()
    {
        if out.status.success() {
            let text = String::from_utf8_lossy(&out.stdout);
            return parse_macos_scutil_no_proxy(&text);
        }
    }
    None
}

#[cfg(target_os = "windows")]
pub fn detect_os_system_no_proxy() -> Option<String> {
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
            let mut override_raw = String::new();
            for line in text.lines() {
                let cols: Vec<&str> = line.split_whitespace().collect();
                if cols.len() >= 3 {
                    match cols[0] {
                        "ProxyEnable" => {
                            enabled = cols[2].eq_ignore_ascii_case("0x1") || cols[2] == "1";
                        }
                        "ProxyOverride" => {
                            override_raw = cols[2..].join(" ");
                        }
                        _ => {}
                    }
                }
            }
            if enabled {
                return parse_windows_proxy_override(&override_raw);
            }
        }
    }
    None
}

#[cfg(all(unix, not(target_os = "macos")))]
pub fn detect_os_system_no_proxy() -> Option<String> {
    None
}

fn detect_system_proxy_state() -> (Option<String>, bool) {
    let os_raw = detect_os_system_proxy();
    let has_os = os_raw.is_some();
    if let Some(os_proxy) = os_raw {
        if let Ok(url) = normalize_proxy_url(&os_proxy) {
            if crate::cli_proxy::is_proxy_url_reachable(&url) {
                return (Some(os_proxy), false);
            }
        }
    }
    let env_entries: Vec<(&'static str, String)> = [
        "HTTPS_PROXY",
        "https_proxy",
        "ALL_PROXY",
        "all_proxy",
        "HTTP_PROXY",
        "http_proxy",
    ]
    .iter()
    .filter_map(|&key| env::var(key).ok().map(|v| (key, v)))
    .collect();
    let (env_proxy, saw_unreachable_env) =
        detect_env_proxy_from(&env_entries, crate::cli_proxy::is_proxy_url_reachable);
    if env_proxy.is_some() {
        return (env_proxy, false);
    }
    (None, has_os || saw_unreachable_env)
}

pub fn detect_system_proxy() -> Option<String> {
    detect_system_proxy_state().0
}

// Keep authentication available to the networking layer only. Never send
// URL userinfo, paths or query strings to the webview.
fn proxy_label(url: &Url) -> String {
    let host = url.host().map(|h| h.to_string()).unwrap_or_default();
    let port = url.port().map(|p| format!(":{p}")).unwrap_or_default();
    format!("{}://{host}{port}", url.scheme())
}

fn display_proxy(raw: &str) -> Option<String> {
    normalize_proxy_url(raw).ok().map(|url| proxy_label(&url))
}

pub(crate) fn proxy_contains_auth(raw: &str) -> bool {
    raw.contains('@')
        || normalize_proxy_url(raw).ok().is_some_and(|u| {
            !u.username().is_empty()
                || u.password().is_some()
                || u.query().is_some()
                || u.fragment().is_some()
                || !matches!(u.path(), "" | "/")
        })
}

pub(crate) fn redact_error(message: &str) -> String {
    static AUTH: std::sync::LazyLock<regex::Regex> = std::sync::LazyLock::new(|| {
        regex::Regex::new(r"(?i)(?:https?|socks5h?)://[^\s]+").unwrap()
    });
    AUTH.replace_all(message, |caps: &regex::Captures<'_>| {
        let raw = &caps[0];
        if proxy_contains_auth(raw) && (raw.contains('@') || raw.contains('?') || raw.contains('#'))
        {
            display_proxy(raw).unwrap_or_else(|| "[redacted]".to_owned())
        } else {
            raw.to_owned()
        }
    })
    .into_owned()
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
            let display = proxy_label(&url);
            Ok((ProxyChoice::Explicit(url), Some(display)))
        }
        _ => {
            if let Some(sys) = detected_system {
                if let Ok(url) = normalize_proxy_url(sys) {
                    let display = proxy_label(&url);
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
fn is_current_exe_non_updatable<R: Runtime>(_app: &AppHandle<R>) -> bool {
    let Ok(exe) = std::env::current_exe() else {
        return false;
    };
    is_macos_translocated_path(&exe) || is_path_on_readonly_mount(&exe)
}

#[cfg(target_os = "linux")]
fn is_current_exe_non_updatable<R: Runtime>(app: &AppHandle<R>) -> bool {
    linux::install_target(app).is_none()
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
fn is_current_exe_non_updatable<R: Runtime>(_app: &AppHandle<R>) -> bool {
    false
}

fn build_reqwest_client(
    choice: &ProxyChoice,
    timeout: Duration,
) -> Result<reqwest::Client, String> {
    build_reqwest_client_with_redirects(choice, timeout, reqwest::redirect::Policy::none())
}

fn build_reqwest_client_with_redirects(
    choice: &ProxyChoice,
    timeout: Duration,
    redirects: reqwest::redirect::Policy,
) -> Result<reqwest::Client, String> {
    // Pricing can run before the Tauri updater has initialized rustls.
    if rustls::crypto::CryptoProvider::get_default().is_none() {
        let _ = rustls::crypto::ring::default_provider().install_default();
    }
    let mut builder = reqwest::Client::builder()
        .timeout(timeout)
        .redirect(redirects)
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

use crate::api_pricing::documents::{self, Changes, Observation, Source};

#[derive(Debug, Clone, Serialize)]
pub struct PriceSourceStatus {
    id: &'static str,
    #[serde(flatten)]
    details: crate::api_pricing::PriceSource,
}

#[derive(Clone, Serialize)]
pub struct PriceSyncStatus {
    state: &'static str,
    revision: u64,
    edition: String,
    model_count: usize,
    checked_at: Option<String>,
    source_checked_at: Option<String>,
    sources: Vec<PriceSourceStatus>,
    scope: Option<&'static str>,
    changes: Changes,
}

struct PriceAttempt {
    state: &'static str,
    checked_at: Option<String>,
    scope: Option<&'static str>,
    changes: Changes,
}

#[derive(Clone)]
pub struct PriceSync {
    attempt: Arc<Mutex<PriceAttempt>>,
}

impl Default for PriceSync {
    fn default() -> Self {
        Self {
            attempt: Arc::new(Mutex::new(PriceAttempt {
                state: "ready",
                checked_at: None,
                scope: None,
                changes: Changes::default(),
            })),
        }
    }
}

const DOCUMENT_LIMIT: usize = 10 * 1024 * 1024;

fn decode_public_prices(bytes: &[u8]) -> Result<String, &'static str> {
    use std::io::Read;
    if bytes.len() > DOCUMENT_LIMIT {
        return Err("parse_failed");
    }
    let mut text = String::new();
    if bytes.starts_with(&[0x1f, 0x8b]) {
        flate2::read::GzDecoder::new(bytes)
            .take(DOCUMENT_LIMIT as u64 + 1)
            .read_to_string(&mut text)
            .map_err(|_| "parse_failed")?;
    } else {
        text.push_str(std::str::from_utf8(bytes).map_err(|_| "parse_failed")?);
    }
    if text.is_empty() || text.len() > DOCUMENT_LIMIT {
        return Err("parse_failed");
    }
    Ok(text)
}

async fn fetch_price_page(
    client: &reqwest::Client,
    source: Source,
) -> Result<Vec<u8>, &'static str> {
    // Only these compile-time URLs, no redirects, cookies, credentials or local usage.
    let request = || {
        client
            .get(source.url)
            .header("Accept", "text/markdown,text/html;q=0.9")
            .header("Accept-Encoding", "identity")
            .header("User-Agent", "VibeBar public pricing catalog")
            .send()
    };
    // Retry a transient gateway or connection failure once. A rate limit,
    // redirect or denial must never trigger a second request.
    let first = request().await;
    let transient = match &first {
        Err(err) => err.is_connect() && !err.is_timeout(),
        Ok(resp) => {
            matches!(resp.status().as_u16(), 502..=504)
                && !resp.headers().contains_key(reqwest::header::RETRY_AFTER)
        }
    };
    let mut response = if transient {
        drop(first);
        tokio::time::sleep(Duration::from_millis(800)).await;
        request().await
    } else {
        first
    }
    .map_err(|_| "stale")?;
    if !response.status().is_success()
        || response
            .content_length()
            .is_some_and(|n| n > DOCUMENT_LIMIT as u64)
    {
        return Err("stale");
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "stale")? {
        if bytes.len().saturating_add(chunk.len()) > DOCUMENT_LIMIT {
            return Err("parse_failed");
        }
        bytes.extend_from_slice(&chunk);
    }
    Ok(bytes)
}

async fn collect_public_prices(
    choice: &ProxyChoice,
    selected: Vec<Source>,
) -> Result<Vec<Observation>, String> {
    use futures_util::stream::{self, StreamExt};
    let client = build_reqwest_client_with_redirects(
        choice,
        Duration::from_secs(CHECK_TIMEOUT_SECS),
        reqwest::redirect::Policy::none(),
    )?;
    let jobs = stream::iter(selected).map(|source| {
        let client = client.clone();
        async move {
            let result = match fetch_price_page(&client, source).await {
                Ok(data) => tokio::task::spawn_blocking(move || {
                    decode_public_prices(&data).and_then(|text| source.parse(&text).result)
                })
                .await
                .unwrap_or(Err("parse_failed")),
                Err(reason) => Err(reason),
            };
            Observation { source, result }
        }
    });
    Ok(jobs.buffered(4).collect().await)
}

#[cfg(test)]
#[test]
fn price_client_can_start_before_the_app_updater() {
    assert!(build_reqwest_client(&ProxyChoice::Direct, Duration::from_secs(1)).is_ok());
}

#[cfg(test)]
#[test]
fn accepts_plain_and_bounded_gzip_price_docs_only() {
    use flate2::{write::GzEncoder, Compression};
    use std::io::Write;
    let gzip = |plain: &[u8]| {
        let mut compressed = GzEncoder::new(Vec::new(), Compression::fast());
        compressed.write_all(plain).unwrap();
        compressed.finish().unwrap()
    };
    assert_eq!(decode_public_prices(b"Test"), Ok("Test".to_string()));
    assert_eq!(
        decode_public_prices(&gzip(b"Table")),
        Ok("Table".to_string())
    );
    assert!(decode_public_prices(&gzip(&vec![b'x'; DOCUMENT_LIMIT + 1])).is_err());
    assert!(decode_public_prices(&[0x1f, 0x8b]).is_err());
    assert!(decode_public_prices(&[0xff]).is_err());
}

#[cfg(test)]
#[test]
#[ignore = "Contacts allowlisted public pricing documents"]
fn live_price_documents_smoke() {
    tauri::async_runtime::block_on(async {
        for scope in [Some("openai"), None] {
            let selected = documents::select(scope).unwrap();
            let pages = collect_public_prices(&ProxyChoice::SystemDefault, selected)
                .await
                .unwrap();
            assert_eq!(
                pages.len(),
                if scope.is_some() {
                    1
                } else {
                    documents::SOURCES.len()
                }
            );
            let openai = pages.iter().find(|o| o.source.id == "openai").unwrap();
            assert!(openai
                .result
                .as_ref()
                .unwrap()
                .contains_key("gpt-6.3-astra"));
            for obs in &pages {
                println!(
                    "{} {:?}",
                    obs.source.id,
                    obs.result.as_ref().map(|r| r.len())
                );
            }
            let mut catalog = (*crate::api_pricing::current()).clone();
            let changes = catalog.apply_documents(pages, Utc::now());
            println!(
                "Verified {} reference {} failed {} changed {} added {:?}",
                changes.verified, changes.reference, changes.failed, changes.changed, changes.added
            );
            for s in &catalog.sources {
                if s.status != "ok" {
                    println!("{} {}", s.name, s.status);
                }
            }
            catalog.revision = catalog.revision.max(1);
            let bytes = serde_json::to_vec_pretty(&catalog).unwrap();
            crate::api_pricing::PriceCatalog::parse(&bytes).unwrap();
            if scope.is_none() {
                assert_eq!(changes.verified, 12);
                assert_eq!(changes.reference, 3);
            } else {
                assert_eq!(changes.verified, 1);
            }
        }
    });
}

fn official_price_cache_path() -> std::path::PathBuf {
    crate::storage::app_data_dir().join("official-prices-v1.json")
}

fn read_limited(path: &Path, cap: usize) -> Option<Vec<u8>> {
    use std::io::Read;
    let mut bytes = Vec::new();
    std::fs::File::open(path)
        .ok()?
        .take(cap as u64 + 1)
        .read_to_end(&mut bytes)
        .ok()?;
    (bytes.len() <= cap).then_some(bytes)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct SignedPriceFeed {
    payload: String,
    signature: String,
}

const PRICE_ENVELOPE_LIMIT: usize = crate::api_pricing::MAX_CATALOG_BYTES * 2;

fn price_cache_path() -> std::path::PathBuf {
    crate::storage::app_data_dir().join("signed-api-prices-v1.json")
}

fn verify_price_feed(bytes: &[u8], key: &str) -> Result<crate::api_pricing::PriceCatalog, String> {
    use base64::{engine::general_purpose::STANDARD, Engine};
    use minisign_verify::{PublicKey, Signature};

    if bytes.len() > PRICE_ENVELOPE_LIMIT {
        return Err("Price feed is too large".into());
    }
    let feed: SignedPriceFeed = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
    let decode = |encoded: &str| {
        let decoded = STANDARD.decode(encoded.trim()).map_err(|e| e.to_string())?;
        String::from_utf8(decoded).map_err(|e| e.to_string())
    };
    let key = PublicKey::decode(&decode(key)?).map_err(|e| e.to_string())?;
    let signature = Signature::decode(&decode(&feed.signature)?).map_err(|e| e.to_string())?;
    key.verify(feed.payload.as_bytes(), &signature, true)
        .map_err(|e| e.to_string())?;
    crate::api_pricing::PriceCatalog::parse(feed.payload.as_bytes())
}

#[cfg(test)]
#[test]
fn verifies_signed_price_fixture_and_rejects_modified_payload() {
    const PUBLIC_KEY: &str = include_str!("test-data/price-feed-public-key.txt");
    let signed = include_bytes!("test-data/signed-price-feed.json");
    let catalog = verify_price_feed(signed, PUBLIC_KEY).unwrap();
    assert_eq!(catalog.revision, 42);
    let modified = String::from_utf8_lossy(signed).replace("test-model", "another-model");
    assert!(verify_price_feed(modified.as_bytes(), PUBLIC_KEY).is_err());
    assert!(verify_price_feed(signed, "invalid-signing-key").is_err());
}

async fn download_price_feed(choice: &ProxyChoice) -> Result<Option<Vec<u8>>, String> {
    let redirects = reqwest::redirect::Policy::custom(|attempt| {
        let url = attempt.url();
        if attempt.previous().len() > 3
            || url.scheme() != "https"
            || url.port().is_some()
            || !url.username().is_empty()
            || url.password().is_some()
            || !matches!(
                url.host_str(),
                Some(
                    "release-assets.githubusercontent.com"
                        | "objects.githubusercontent.com"
                        | "github-releases.githubusercontent.com"
                )
            )
        {
            return attempt.error("Unexpected GitHub price feed redirect");
        }
        attempt.follow()
    });
    let client = build_reqwest_client_with_redirects(
        choice,
        Duration::from_secs(CHECK_TIMEOUT_SECS),
        redirects,
    )?;
    let mut response = client
        .get(PRICE_FEED_URL)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(None);
    }
    response = response.error_for_status().map_err(|e| e.to_string())?;
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|e| e.to_string())? {
        if bytes.len().saturating_add(chunk.len()) > PRICE_ENVELOPE_LIMIT {
            return Err("Price feed is too large".into());
        }
        bytes.extend_from_slice(&chunk);
    }
    Ok(Some(bytes))
}

impl PriceSync {
    pub fn load<R: Runtime>(app: &AppHandle<R>) {
        // Signed releases remain independently verified. A document-derived cache
        // never occupies the signed asset path or passes through its trust chain.
        if let Some(key) = configured_pubkey(app) {
            if let Some(bytes) = read_limited(&price_cache_path(), PRICE_ENVELOPE_LIMIT) {
                if let Ok(catalog) = verify_price_feed(&bytes, &key) {
                    if catalog.checked_at >= crate::api_pricing::current().checked_at
                        && catalog.includes_models_of(&crate::api_pricing::current())
                    {
                        crate::api_pricing::adopt(catalog);
                    }
                }
            }
        }
        if let Some(bytes) = read_limited(
            &official_price_cache_path(),
            crate::api_pricing::MAX_CATALOG_BYTES,
        ) {
            if let Ok(catalog) = crate::api_pricing::PriceCatalog::parse(&bytes) {
                if catalog.checked_at >= crate::api_pricing::current().checked_at
                    && catalog.includes_models_of(&crate::api_pricing::current())
                {
                    crate::api_pricing::adopt(catalog);
                }
            }
        }
    }

    pub fn snapshot(&self) -> PriceSyncStatus {
        let attempt = self.attempt.lock().unwrap();
        let catalog = crate::api_pricing::current();
        let sources = documents::SOURCES
            .iter()
            .map(|source| PriceSourceStatus {
                id: source.id,
                details: catalog
                    .sources
                    .iter()
                    .find(|s| s.name == source.name)
                    .cloned()
                    .unwrap_or_else(|| crate::api_pricing::PriceSource {
                        name: source.name.to_owned(),
                        status: "stale".to_owned(),
                        last_success_at: None,
                        models: 0,
                    }),
            })
            .collect();
        PriceSyncStatus {
            state: attempt.state,
            scope: attempt.scope,
            changes: attempt.changes.clone(),
            revision: catalog.price_revision(),
            edition: catalog.edition(),
            model_count: catalog.model_count(),
            checked_at: attempt.checked_at.clone(),
            source_checked_at: catalog.checked_at.map(|t| t.to_rfc3339()),
            sources,
        }
    }

    async fn try_refresh<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        proxy_mode: &str,
        custom_proxy: Option<&str>,
        selected: Vec<Source>,
    ) -> Result<(&'static str, Changes), String> {
        let (detected, _) = if proxy_mode == "system" {
            tauri::async_runtime::spawn_blocking(detect_system_proxy_state)
                .await
                .map_err(|e| e.to_string())?
        } else {
            (None, false)
        };
        let (choice, _) = resolve_proxy_choice(proxy_mode, custom_proxy, detected.as_deref())?;
        let all_sources = selected.len() == documents::SOURCES.len();
        let pages = collect_public_prices(&choice, selected).await?;
        let current = crate::api_pricing::current();
        let mut catalog = (*current).clone();
        let changes = catalog.apply_documents(pages, Utc::now());
        let changed = !changes.added.is_empty() || changes.changed > 0;
        // Optional recovery for a failed full refresh on an installation with
        // only the bundled table. Never replace a single-source update with a feed.
        if all_sources && !changed && changes.verified == 0 && current.revision == 0 {
            if let Some(key) = configured_pubkey(app) {
                if let Ok(Some(bytes)) = download_price_feed(&choice).await {
                    if let Ok(feed) = verify_price_feed(&bytes, &key) {
                        if feed.checked_at > current.checked_at && feed.includes_models_of(&current)
                        {
                            crate::storage::write_atomic_bytes(&price_cache_path(), &bytes)?;
                            crate::api_pricing::adopt(feed);
                            return Ok(("signed_fallback", changes));
                        }
                    }
                }
            }
        }
        let state = if changes.failed > 0 {
            if changes.verified == 0 && !changed {
                "failed"
            } else {
                "partial"
            }
        } else if changes.reference > 0 && changes.verified == 0 {
            "reference"
        } else if changed {
            "updated"
        } else {
            "current"
        };
        // Keep old price components on failed reads; don't write a failed-only
        // attempt as a new on-disk edition.
        if changes.verified + changes.reference > 0 || changed {
            if catalog.revision == 0 {
                catalog.revision = current.price_revision().max(1);
            }
            let bytes = serde_json::to_vec(&catalog).map_err(|e| e.to_string())?;
            crate::api_pricing::PriceCatalog::parse(&bytes)?;
            crate::storage::write_atomic_bytes(&official_price_cache_path(), &bytes)?;
        }
        crate::api_pricing::adopt(catalog);
        Ok((state, changes))
    }

    pub async fn refresh<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        proxy_mode: &str,
        custom_proxy: Option<&str>,
        source: Option<&str>,
    ) -> Result<PriceSyncStatus, String> {
        let selected = documents::select(source)?;
        {
            let mut attempt = self.attempt.lock().unwrap();
            if attempt.state == "checking" {
                return Err("Price refresh in progress".to_owned());
            }
            attempt.state = "checking";
            attempt.scope = source.map(|_| selected[0].id);
            attempt.changes = Changes::default();
        }
        let _ = app.emit_to("main", "price-catalog-status", self.snapshot());
        let outcome = self
            .try_refresh(app, proxy_mode, custom_proxy, selected)
            .await;
        {
            let mut attempt = self.attempt.lock().unwrap();
            let (status, changes) = outcome.unwrap_or_else(|_| ("failed", Changes::default()));
            attempt.state = status;
            attempt.changes = changes;
            attempt.checked_at = Some(Utc::now().to_rfc3339());
        }
        let snapshot = self.snapshot();
        let _ = app.emit_to("main", "price-catalog-status", &snapshot);
        Ok(snapshot)
    }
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
    lower.contains("could not fetch a valid release json")
        || lower.contains("empty release")
        || lower.contains("none of the fallback platforms")
        || (lower.contains("in the response `platforms` object")
            && (lower.contains("was not found") || lower.contains("were found")))
        || lower.contains("targetsnotfound")
}

fn is_updater_network_error(err: &tauri_plugin_updater::Error) -> bool {
    matches!(
        err,
        tauri_plugin_updater::Error::Reqwest(_) | tauri_plugin_updater::Error::Network(_)
    ) || crate::cli_proxy::looks_like_transient_network_error(&err.to_string())
}

fn apply_check_error(
    inner: &mut UpdaterInner,
    prev_status: String,
    prev_had_available: bool,
    silent: bool,
    active_proxy_label: Option<String>,
    now_iso: String,
    err: String,
) {
    inner.busy = false;
    inner.effective_proxy = active_proxy_label;
    inner.last_checked_at = Some(now_iso);
    inner.last_error = Some(err);
    if prev_had_available {
        // Keep previously discovered update available & installable on transient check failure.
        inner.status = "available".to_string();
    } else if silent {
        inner.status = prev_status;
    } else {
        inner.status = "error".to_string();
    }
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
            let use_tag_fallback = matches!(
                err,
                tauri_plugin_updater::Error::ReleaseNotFound
                    | tauri_plugin_updater::Error::TargetNotFound(_)
                    | tauri_plugin_updater::Error::TargetsNotFound(_)
            ) || looks_like_missing_manifest_error(&err_str);
            if use_tag_fallback {
                // `tauri-plugin-updater` maps non-2xx manifest fetches to ReleaseNotFound and
                // missing platform keys (e.g. Linux or generic target fallback) to
                // TargetNotFound/TargetsNotFound. Verify via `/releases/latest` redirect so real
                // HTTP errors still surface and missing-target builds get a clean GitHub Releases link.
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
        self.inner.lock().unwrap().detected_system_proxy =
            detected.as_deref().and_then(display_proxy);
        detected.as_deref().and_then(display_proxy)
    }

    async fn refresh_system_proxy_state_async(&self) -> (Option<String>, bool) {
        let (detected, had_unreachable_proxy) =
            tauri::async_runtime::spawn_blocking(detect_system_proxy_state)
                .await
                .unwrap_or((None, false));
        self.inner.lock().unwrap().detected_system_proxy =
            detected.as_deref().and_then(display_proxy);
        (detected, had_unreachable_proxy)
    }

    fn snapshot_cached<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        skipped_version: Option<&str>,
    ) -> UpdateStatusSnapshot {
        let pubkey_configured = configured_pubkey(app).is_some();
        let installable_location = !is_current_exe_non_updatable(app);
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
            last_error: guard.last_error.as_deref().map(redact_error),
            detected_system_proxy: guard.detected_system_proxy.clone(),
            effective_proxy: guard.effective_proxy.clone(),
            skipped,
            pubkey_configured,
        }
    }

    #[allow(dead_code)]
    pub fn snapshot<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        skipped_version: Option<&str>,
    ) -> UpdateStatusSnapshot {
        let _ = self.refresh_system_proxy();
        self.snapshot_cached(app, skipped_version)
    }

    pub async fn snapshot_async<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        skipped_version: Option<&str>,
    ) -> UpdateStatusSnapshot {
        let _ = self.refresh_system_proxy_state_async().await;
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
        self.check_for_updates_with_mode(app, proxy_mode, custom_proxy, skipped_version, false)
            .await
    }

    pub async fn check_for_updates_silent<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        proxy_mode: &str,
        custom_proxy: Option<&str>,
        skipped_version: Option<&str>,
    ) -> UpdateStatusSnapshot {
        self.check_for_updates_with_mode(app, proxy_mode, custom_proxy, skipped_version, true)
            .await
    }

    pub async fn check_for_updates_with_mode<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        proxy_mode: &str,
        custom_proxy: Option<&str>,
        skipped_version: Option<&str>,
        silent: bool,
    ) -> UpdateStatusSnapshot {
        let (prev_status, prev_had_available) = {
            let mut guard = self.inner.lock().unwrap();
            if guard.busy {
                drop(guard);
                return self.snapshot_cached(app, skipped_version);
            }
            let prev_status = guard.status.clone();
            let prev_had_available =
                guard.status == "available" && guard.available_version.is_some();
            guard.busy = true;
            if !silent {
                guard.status = "checking".to_string();
                guard.last_error = None;
            }
            guard.downloaded_bytes = 0;
            guard.total_bytes = None;
            (prev_status, prev_had_available)
        };
        let (detected_sys, had_unreachable_proxy) = self.refresh_system_proxy_state_async().await;
        if !silent {
            let _ = self.emit_snapshot(app, skipped_version);
        }

        let resolved = resolve_proxy_choice(proxy_mode, custom_proxy, detected_sys.as_deref());
        let (mut primary_choice, primary_proxy_label) = match resolved {
            Ok(pair) => pair,
            Err(err) => {
                {
                    let mut guard = self.inner.lock().unwrap();
                    guard.busy = false;
                    guard.last_checked_at = Some(Utc::now().to_rfc3339());
                    guard.last_error = Some(err);
                    if silent && prev_had_available {
                        guard.status = "available".to_string();
                    } else if silent {
                        guard.status = prev_status;
                    } else {
                        guard.status = "error".to_string();
                    }
                }
                return self.emit_snapshot(app, skipped_version);
            }
        };

        if proxy_mode == "system"
            && matches!(primary_choice, ProxyChoice::SystemDefault)
            && had_unreachable_proxy
        {
            primary_choice = ProxyChoice::Direct;
        }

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

        let pubkey_ok = configured_pubkey(app).is_some() && !is_current_exe_non_updatable(app);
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
                apply_check_error(
                    &mut guard,
                    prev_status,
                    prev_had_available,
                    silent,
                    active_proxy_label,
                    now_iso,
                    err,
                );
            }
        }

        self.emit_snapshot(app, skipped_version)
    }

    async fn download_update_bytes<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        pending: &Update,
        skipped_version: Option<&str>,
    ) -> Result<Vec<u8>, tauri_plugin_updater::Error> {
        let inner_progress = self.inner.clone();
        let app_progress = app.clone();
        let skipped_owned = skipped_version.map(str::to_string);
        let last_emit = Arc::new(Mutex::new(Instant::now() - Duration::from_secs(1)));
        let mgr_progress = self.clone();

        let inner_finish = self.inner.clone();
        let app_finish = app.clone();
        let skipped_finish = skipped_version.map(str::to_string);
        let mgr_finish = self.clone();

        pending
            .download(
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
            .await
    }

    pub async fn download_and_install<R: Runtime>(
        &self,
        app: &AppHandle<R>,
        proxy_mode: &str,
        custom_proxy: Option<&str>,
        skipped_version: Option<&str>,
    ) -> Result<UpdateStatusSnapshot, String> {
        #[cfg(target_os = "macos")]
        if is_current_exe_non_updatable(app) {
            return Err(
                "Please move VibeBar.app to a writable Applications folder before running in-app updates."
                    .to_string(),
            );
        }

        #[cfg(target_os = "linux")]
        let target = linux::install_target(app).ok_or(
            "This installation requires a manual update. Download the latest release from GitHub.",
        )?;

        if configured_pubkey(app).is_none() {
            return Err(
                "In-app signature verification key is not configured for this build. Please download the latest release from GitHub."
                    .to_string(),
            );
        }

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

        let (detected_sys, had_unreachable_proxy) = self.refresh_system_proxy_state_async().await;
        let (mut choice, proxy_label) =
            match resolve_proxy_choice(proxy_mode, custom_proxy, detected_sys.as_deref()) {
                Ok(pair) => pair,
                Err(err) => {
                    {
                        let mut guard = self.inner.lock().unwrap();
                        guard.busy = false;
                        guard.status = "error".to_string();
                        guard.last_error = Some(redact_error(&err));
                    }
                    let _ = self.emit_snapshot(app, skipped_version);
                    return Err(err);
                }
            };

        if proxy_mode == "system"
            && matches!(choice, ProxyChoice::SystemDefault)
            && had_unreachable_proxy
        {
            choice = ProxyChoice::Direct;
        }

        let _ = self.emit_snapshot(app, skipped_version);

        // Use short CHECK_TIMEOUT_SECS for manifest fetch so dead proxies fall back quickly,
        // then explicitly set `pending.timeout = Some(DOWNLOAD_TIMEOUT_SECS)` for the binary stream.
        let fetch_pending = async |c: &ProxyChoice| -> Result<Option<Update>, String> {
            let updater = build_updater(app, c, Duration::from_secs(CHECK_TIMEOUT_SECS))?;
            updater.check().await.map_err(|e| e.to_string())
        };

        let mut active_proxy_label = proxy_label;
        let mut used_direct = matches!(choice, ProxyChoice::Direct);
        let mut check_res = fetch_pending(&choice).await;
        let should_retry_check_direct = match &check_res {
            Err(_) => {
                !used_direct && matches!(choice, ProxyChoice::Explicit(_)) && proxy_mode == "system"
            }
            Ok(_) => false,
        };
        if should_retry_check_direct {
            let direct_res = fetch_pending(&ProxyChoice::Direct).await;
            if direct_res.is_ok() {
                active_proxy_label = None;
                used_direct = true;
                check_res = direct_res;
            }
        }

        let mut pending = match check_res {
            Ok(Some(u)) => {
                {
                    let mut guard = self.inner.lock().unwrap();
                    guard.available_version = Some(u.version.clone());
                    guard.notes = u.body.clone();
                    guard.pub_date = u.date.map(|d| d.to_string());
                    guard.can_auto_install = true;
                    guard.effective_proxy = active_proxy_label.clone();
                }
                u
            }
            Ok(None) => {
                {
                    let mut guard = self.inner.lock().unwrap();
                    guard.busy = false;
                    guard.status = "up_to_date".to_string();
                    guard.available_version = None;
                    guard.notes = None;
                    guard.pub_date = None;
                    guard.can_auto_install = false;
                    guard.effective_proxy = active_proxy_label;
                }
                return Ok(self.emit_snapshot(app, skipped_version));
            }
            Err(msg) => {
                {
                    let mut guard = self.inner.lock().unwrap();
                    guard.busy = false;
                    guard.status = "error".to_string();
                    guard.downloaded_bytes = 0;
                    guard.total_bytes = None;
                    guard.last_error = Some(redact_error(&msg));
                }
                let _ = self.emit_snapshot(app, skipped_version);
                return Err(redact_error(&msg));
            }
        };

        // `Updater::update_from_release` initializes `Update.timeout = None`; set it explicitly
        // so stalled CDN/proxy binary downloads time out cleanly instead of locking `busy` forever.
        pending.timeout = Some(Duration::from_secs(DOWNLOAD_TIMEOUT_SECS));

        let mut download_res = self
            .download_update_bytes(app, &pending, skipped_version)
            .await;

        // If binary download via the system proxy fails with a network
        // error, automatically retry once directly.
        let should_retry_download_direct = match &download_res {
            Err(first_err) => {
                !used_direct
                    && proxy_mode == "system"
                    && !pending.no_proxy
                    && matches!(choice, ProxyChoice::Explicit(_))
                    && is_updater_network_error(first_err)
            }
            Ok(_) => false,
        };
        if should_retry_download_direct {
            {
                let mut guard = self.inner.lock().unwrap();
                guard.status = "downloading".to_string();
                guard.downloaded_bytes = 0;
                guard.total_bytes = None;
                guard.effective_proxy = None;
            }
            let _ = self.emit_snapshot(app, skipped_version);

            pending.proxy = None;
            pending.no_proxy = true;
            let direct_res = self
                .download_update_bytes(app, &pending, skipped_version)
                .await;
            if direct_res.is_ok() {
                download_res = direct_res;
            } else {
                self.inner.lock().unwrap().effective_proxy = active_proxy_label;
            }
        }

        let install_res = match download_res {
            #[cfg(target_os = "linux")]
            Ok(bytes) => linux::install(target, pending, bytes).await,
            #[cfg(not(target_os = "linux"))]
            Ok(bytes) => pending
                .install(&bytes)
                .map(|()| InstallOutcome::Installed)
                .map_err(|e| e.to_string()),
            Err(e) => Err(e.to_string()),
        };

        match install_res {
            #[cfg(target_os = "linux")]
            Ok(InstallOutcome::Cancelled) => {
                {
                    let mut guard = self.inner.lock().unwrap();
                    guard.busy = false;
                    guard.status = "available".to_string();
                    guard.downloaded_bytes = 0;
                    guard.total_bytes = None;
                    guard.last_error = None;
                }
                Ok(self.emit_snapshot(app, skipped_version))
            }
            Ok(InstallOutcome::Installed) => {
                {
                    let mut guard = self.inner.lock().unwrap();
                    guard.busy = false;
                    guard.status = "installing".to_string();
                    guard.last_error = None;
                }
                let _ = self.emit_snapshot(app, skipped_version);
                tokio::time::sleep(Duration::from_millis(180)).await;
                tauri_plugin_single_instance::destroy(app);
                app.restart();
            }
            Err(msg) => {
                {
                    // Preserve `available_version`, `notes`, `pub_date`, and `can_auto_install`
                    // so the user can retry installation without re-checking.
                    let mut guard = self.inner.lock().unwrap();
                    guard.busy = false;
                    guard.status = "error".to_string();
                    guard.downloaded_bytes = 0;
                    guard.total_bytes = None;
                    guard.last_error = Some(redact_error(&msg));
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
    fn proxy_details_are_never_part_of_display_or_errors() {
        let raw = "http://user:test-pass@proxy.example:1234/private?token=xyz";
        assert!(proxy_contains_auth(raw));
        assert!(proxy_contains_auth("http://proxy.example:1234/private"));
        assert!(!proxy_contains_auth("socks5h://127.0.0.1:1080"));
        assert_eq!(
            display_proxy(raw).as_deref(),
            Some("http://proxy.example:1234")
        );
        let (_, label) = resolve_proxy_choice("system", None, Some(raw)).unwrap();
        assert_eq!(label, display_proxy(raw));
        let msg = redact_error(&format!("network failed for {raw}"));
        assert!(!msg.contains("test-pass"));
        assert!(!msg.contains("xyz"));
    }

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
            normalize_proxy_url("socks5://127.0.0.1:1080")
                .unwrap()
                .as_str(),
            "socks5://127.0.0.1:1080"
        );
        assert_eq!(
            normalize_proxy_url("socks://127.0.0.1:1080")
                .unwrap()
                .as_str(),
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
    fn parses_macos_scutil_proxy_ipv6_hosts_with_brackets() {
        let ipv6_https = r#"
<dictionary> {
  HTTPSEnable : 1
  HTTPSPort : 7897
  HTTPSProxy : ::1
}
"#;
        assert_eq!(
            parse_macos_scutil_proxy(ipv6_https).as_deref(),
            Some("http://[::1]:7897/")
        );

        let ipv6_socks = r#"
<dictionary> {
  HTTPEnable : 0
  HTTPSEnable : 0
  SOCKSEnable : 1
  SOCKSPort : 1080
  SOCKSProxy : fe80::1
}
"#;
        assert_eq!(
            parse_macos_scutil_proxy(ipv6_socks).as_deref(),
            Some("socks5h://[fe80::1]:1080")
        );

        assert_eq!(format_host_port("::1", "7897"), "[::1]:7897");
        assert_eq!(format_host_port("[::1]", "7897"), "[::1]:7897");
        assert_eq!(format_host_port("127.0.0.1", "7897"), "127.0.0.1:7897");
    }

    #[test]
    fn parses_macos_exceptions_list_and_windows_proxy_override() {
        let scutil = r#"
<dictionary> {
  ExceptionsList : <array> {
    0 : 127.0.0.1
    1 : 192.168.0.0/16
    2 : localhost
    3 : *.local
    4 : <local>
    5 : ::1
    6 : *
    7 : LOCALHOST
  }
  HTTPEnable : 1
  HTTPPort : 7897
  HTTPProxy : 127.0.0.1
}
"#;
        assert_eq!(
            parse_macos_scutil_no_proxy(scutil).as_deref(),
            Some("127.0.0.1,192.168.0.0/16,localhost,*.local,::1")
        );

        assert_eq!(
            parse_windows_proxy_override("localhost;127.*;10.*;*.local;<local>;*;LOCALHOST")
                .as_deref(),
            Some("localhost,127.*,10.*,*.local")
        );
        assert_eq!(parse_windows_proxy_override("<local>;*"), None);
    }

    #[test]
    fn env_proxy_detection_skips_unreachable_loopback_proxies() {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").expect("bind live loopback port");
        let live_port = listener.local_addr().unwrap().port();
        let dead_listener =
            std::net::TcpListener::bind("127.0.0.1:0").expect("bind ephemeral port");
        let dead_port = dead_listener.local_addr().unwrap().port();
        drop(dead_listener);

        let dead_only = vec![("HTTPS_PROXY", format!("http://127.0.0.1:{dead_port}"))];
        assert_eq!(
            detect_env_proxy_from(&dead_only, crate::cli_proxy::is_proxy_url_reachable),
            (None, true)
        );

        let mixed = vec![
            ("HTTPS_PROXY", format!("http://127.0.0.1:{dead_port}")),
            ("HTTP_PROXY", format!("http://127.0.0.1:{live_port}")),
        ];
        assert_eq!(
            detect_env_proxy_from(&mixed, crate::cli_proxy::is_proxy_url_reachable),
            (Some(format!("http://127.0.0.1:{live_port}/")), false)
        );
    }

    #[test]
    fn missing_manifest_matcher_handles_targets_not_found_without_swallowing_dns_errors() {
        assert!(looks_like_missing_manifest_error(
            "Could not fetch a valid release JSON from the remote"
        ));
        assert!(looks_like_missing_manifest_error(
            "None of the fallback platforms `[\"windows-x86_64-msi\", \"windows-x86_64\"]` were found in the response `platforms` object"
        ));
        assert!(looks_like_missing_manifest_error(
            "the platform `linux-x86_64` was not found in the response `platforms` object"
        ));
        assert!(looks_like_missing_manifest_error(
            "TargetsNotFound([\"linux-x86_64\"])"
        ));
        assert!(!looks_like_missing_manifest_error(
            "target darwin-aarch64 not found in manifest"
        ));
        assert!(!looks_like_missing_manifest_error(
            "dns lookup failed: host not found"
        ));
    }

    #[test]
    fn check_error_preserves_available_update_and_silent_state() {
        let mut inner = UpdaterInner {
            status: "checking".to_string(),
            available_version: Some("0.2.0".to_string()),
            can_auto_install: true,
            busy: true,
            ..UpdaterInner::default()
        };
        apply_check_error(
            &mut inner,
            "available".to_string(),
            true,
            true,
            None,
            "2026-01-01T00:00:00Z".to_string(),
            "network timeout".to_string(),
        );
        assert!(!inner.busy);
        assert_eq!(inner.status, "available");
        assert_eq!(inner.available_version.as_deref(), Some("0.2.0"));
        assert!(inner.can_auto_install);

        // Silent check from up_to_date keeps up_to_date instead of flashing red error.
        let mut silent_inner = UpdaterInner {
            status: "up_to_date".to_string(),
            busy: true,
            ..UpdaterInner::default()
        };
        apply_check_error(
            &mut silent_inner,
            "up_to_date".to_string(),
            false,
            true,
            None,
            "2026-01-01T00:00:00Z".to_string(),
            "connection refused".to_string(),
        );
        assert_eq!(silent_inner.status, "up_to_date");

        // Interactive check with no known available update surfaces error state.
        let mut interactive_inner = UpdaterInner {
            status: "checking".to_string(),
            busy: true,
            ..UpdaterInner::default()
        };
        apply_check_error(
            &mut interactive_inner,
            "idle".to_string(),
            false,
            false,
            None,
            "2026-01-01T00:00:00Z".to_string(),
            "connection refused".to_string(),
        );
        assert_eq!(interactive_inner.status, "error");
        assert_eq!(
            interactive_inner.last_error.as_deref(),
            Some("connection refused")
        );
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
