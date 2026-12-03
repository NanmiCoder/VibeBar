//! Fast local proxy resolution for spawned official CLI subprocesses.
//!
//! Zero OAuth / zero HTTP to provider APIs: performs only a bounded local TCP port
//! liveness check for loopback proxy URLs and reads the OS system proxy when needed.
//!
//! Fixes two desktop failure modes:
//! 1. GUI launches (macOS Finder/LaunchAgent, Windows Explorer) have no proxy env vars,
//!    causing spawned CLIs to miss the OS system proxy in non-TUN environments.
//! 2. Terminal/IDE launches can leave behind ephemeral loopback proxy env vars (e.g.
//!    `http://127.0.0.1:59718`) whose port dies once the parent session closes, causing
//!    spawned CLIs to inherit the dead proxy and hang until quota timeout expires.

use crate::updater::{detect_os_system_proxy, normalize_proxy_url};
use portable_pty::CommandBuilder;
use std::collections::HashSet;
use std::env;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr, TcpStream};
use std::process::Command;
use std::time::Duration;
use url::{Host, Url};

const PROXY_ENV_KEYS: [&str; 6] = [
    "HTTPS_PROXY",
    "https_proxy",
    "HTTP_PROXY",
    "http_proxy",
    "ALL_PROXY",
    "all_proxy",
];

// Set lowercase first and uppercase last so case-insensitive environments (Windows)
// retain canonical uppercase key names while Unix receives both cases.
const PROXY_ENV_KEYS_INJECT_ORDER: [&str; 6] = [
    "http_proxy",
    "https_proxy",
    "all_proxy",
    "HTTP_PROXY",
    "HTTPS_PROXY",
    "ALL_PROXY",
];

const NO_PROXY_ENV_KEYS: [&str; 2] = ["NO_PROXY", "no_proxy"];
const NO_PROXY_ENV_KEYS_INJECT_ORDER: [&str; 2] = ["no_proxy", "NO_PROXY"];
const DEFAULT_NO_PROXY: &str = "localhost,127.0.0.1,::1";
const LOOPBACK_PROBE_TIMEOUT: Duration = Duration::from_millis(150);

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CliProxyAction {
    /// Leave inherited process proxy environment variables untouched.
    KeepInherited,
    /// Remove specific dead loopback proxy environment variables while preserving
    /// remaining live or non-loopback proxy environment variables.
    SanitizeProxyEnv { remove_keys: Vec<String> },
    /// Remove all dead inherited proxy environment variables (fall back to direct connection).
    ClearProxyEnv,
    /// Inject a verified HTTP/HTTPS OS system proxy URL across standard proxy env vars.
    InjectProxy {
        proxy_url: String,
        set_default_no_proxy: bool,
    },
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CliProxyPlan {
    pub action: CliProxyAction,
}

fn is_http_proxy_scheme(url: &Url) -> bool {
    matches!(url.scheme(), "http" | "https")
}

fn is_http_proxy_url_str(raw: &str) -> bool {
    Url::parse(raw)
        .map(|u| is_http_proxy_scheme(&u))
        .unwrap_or(false)
}

const HTTP_ONLY_PROXY_ENV_KEYS: [&str; 4] = [
    "HTTP_PROXY",
    "http_proxy",
    "HTTPS_PROXY",
    "https_proxy",
];

const ALL_PROXY_ENV_KEYS_INJECT_ORDER: [&str; 2] = ["all_proxy", "ALL_PROXY"];

impl CliProxyPlan {
    pub fn apply_to_pty_command(&self, cmd: &mut CommandBuilder) {
        match &self.action {
            CliProxyAction::KeepInherited => {}
            CliProxyAction::SanitizeProxyEnv { remove_keys } => {
                for key in remove_keys {
                    cmd.env_remove(key);
                }
            }
            CliProxyAction::ClearProxyEnv => {
                for key in PROXY_ENV_KEYS {
                    cmd.env_remove(key);
                }
            }
            CliProxyAction::InjectProxy {
                proxy_url,
                set_default_no_proxy,
            } => {
                if is_http_proxy_url_str(proxy_url) {
                    for key in PROXY_ENV_KEYS_INJECT_ORDER {
                        cmd.env(key, proxy_url);
                    }
                } else {
                    // Defense in depth: never place non-HTTP(S) schemes (e.g. socks5h://)
                    // into HTTP_PROXY/HTTPS_PROXY where Node undici / Python httpx fail.
                    for key in HTTP_ONLY_PROXY_ENV_KEYS {
                        cmd.env_remove(key);
                    }
                    for key in ALL_PROXY_ENV_KEYS_INJECT_ORDER {
                        cmd.env(key, proxy_url);
                    }
                }
                if *set_default_no_proxy {
                    for key in NO_PROXY_ENV_KEYS_INJECT_ORDER {
                        cmd.env(key, DEFAULT_NO_PROXY);
                    }
                }
            }
        }
    }

    pub fn apply_to_std_command(&self, cmd: &mut Command) {
        match &self.action {
            CliProxyAction::KeepInherited => {}
            CliProxyAction::SanitizeProxyEnv { remove_keys } => {
                for key in remove_keys {
                    cmd.env_remove(key);
                }
            }
            CliProxyAction::ClearProxyEnv => {
                for key in PROXY_ENV_KEYS {
                    cmd.env_remove(key);
                }
            }
            CliProxyAction::InjectProxy {
                proxy_url,
                set_default_no_proxy,
            } => {
                if is_http_proxy_url_str(proxy_url) {
                    for key in PROXY_ENV_KEYS_INJECT_ORDER {
                        cmd.env(key, proxy_url);
                    }
                } else {
                    for key in HTTP_ONLY_PROXY_ENV_KEYS {
                        cmd.env_remove(key);
                    }
                    for key in ALL_PROXY_ENV_KEYS_INJECT_ORDER {
                        cmd.env(key, proxy_url);
                    }
                }
                if *set_default_no_proxy {
                    for key in NO_PROXY_ENV_KEYS_INJECT_ORDER {
                        cmd.env(key, DEFAULT_NO_PROXY);
                    }
                }
            }
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
enum LoopbackTarget {
    Ip(IpAddr),
    Localhost,
}

fn classify_loopback_host(url: &Url) -> Option<LoopbackTarget> {
    match url.host()? {
        Host::Ipv4(ip) if ip.is_loopback() => Some(LoopbackTarget::Ip(IpAddr::V4(ip))),
        Host::Ipv6(ip) if ip.is_loopback() => Some(LoopbackTarget::Ip(IpAddr::V6(ip))),
        Host::Domain(host) => {
            if host.eq_ignore_ascii_case("localhost") || host.eq_ignore_ascii_case("localhost.") {
                return Some(LoopbackTarget::Localhost);
            }
            // Non-special URL schemes (such as `socks5://` and `socks5h://`) parse IP literals
            // into `Host::Domain(...)` per WHATWG URL rules.
            let stripped = host
                .strip_prefix('[')
                .and_then(|s| s.strip_suffix(']'))
                .unwrap_or(host);
            if let Ok(ip) = stripped.parse::<IpAddr>() {
                if ip.is_loopback() {
                    return Some(LoopbackTarget::Ip(ip));
                }
            }
            None
        }
        _ => None,
    }
}

pub(crate) fn is_loopback_proxy(url: &Url) -> bool {
    classify_loopback_host(url).is_some()
}

fn proxy_port(url: &Url) -> Option<u16> {
    url.port_or_known_default().or_else(|| match url.scheme() {
        "socks5" | "socks5h" => Some(1080),
        _ => None,
    })
}

fn loopback_probe_addrs(url: &Url) -> Vec<SocketAddr> {
    let Some(port) = proxy_port(url).filter(|&p| p != 0) else {
        return Vec::new();
    };
    match classify_loopback_host(url) {
        Some(LoopbackTarget::Ip(ip)) => vec![SocketAddr::new(ip, port)],
        Some(LoopbackTarget::Localhost) => vec![
            SocketAddr::new(IpAddr::V4(Ipv4Addr::LOCALHOST), port),
            SocketAddr::new(IpAddr::V6(Ipv6Addr::LOCALHOST), port),
        ],
        None => Vec::new(),
    }
}

fn loopback_cache_key(url: &Url) -> Option<(LoopbackTarget, u16)> {
    let target = classify_loopback_host(url)?;
    let port = proxy_port(url)?;
    Some((target, port))
}

fn format_env_proxy_url(url: &Url) -> String {
    if url.path() == "/" && url.query().is_none() && url.fragment().is_none() {
        url.as_str().trim_end_matches('/').to_string()
    } else {
        url.as_str().to_string()
    }
}

pub(crate) fn is_proxy_url_reachable(url: &Url) -> bool {
    if !is_loopback_proxy(url) {
        return true;
    }
    let addrs = loopback_probe_addrs(url);
    if addrs.is_empty() {
        return false;
    }
    addrs
        .into_iter()
        .any(|addr| TcpStream::connect_timeout(&addr, LOOPBACK_PROBE_TIMEOUT).is_ok())
}

pub(crate) fn resolve_cli_proxy_plan_with<FDetect, FProbe>(
    env_entries: &[(&str, String)],
    has_no_proxy: bool,
    detect_os_proxy: FDetect,
    mut probe_reachable: FProbe,
) -> CliProxyPlan
where
    FDetect: FnOnce() -> Option<String>,
    FProbe: FnMut(&Url) -> bool,
{
    let configured: Vec<(&str, &str)> = env_entries
        .iter()
        .map(|(k, v)| (*k, v.trim()))
        .filter(|(_, v)| !v.is_empty())
        .collect();

    let mut live_loopback_targets: HashSet<(LoopbackTarget, u16)> = HashSet::new();
    let mut dead_loopback_targets: HashSet<(LoopbackTarget, u16)> = HashSet::new();

    if configured.is_empty() {
        // Case 3: No proxy env vars configured in this process -> try OS system proxy.
        // Only auto-inject HTTP/HTTPS proxies: SOCKS URLs (e.g. socks5h://) crash
        // Node undici CLIs (mmx) and Python httpx CLIs (kimi).
        if let Some(raw_os_proxy) = detect_os_proxy() {
            if let Ok(url) = normalize_proxy_url(&raw_os_proxy) {
                if is_http_proxy_scheme(&url) {
                    let reachable = !is_loopback_proxy(&url) || probe_reachable(&url);
                    if reachable {
                        return CliProxyPlan {
                            action: CliProxyAction::InjectProxy {
                                proxy_url: format_env_proxy_url(&url),
                                set_default_no_proxy: !has_no_proxy,
                            },
                        };
                    }
                }
            }
        }
        return CliProxyPlan {
            action: CliProxyAction::KeepInherited,
        };
    }

    // Env proxy vars are configured: classify EVERY configured variable so a live or
    // non-loopback key never masks a dead loopback sibling (e.g. dead HTTPS_PROXY alongside
    // live ALL_PROXY, or dead lowercase https_proxy alongside live uppercase HTTPS_PROXY).
    let mut dead_keys: Vec<String> = Vec::new();
    let mut has_live_or_unknown = false;

    for (key, raw) in configured {
        let Ok(url) = normalize_proxy_url(raw) else {
            // Unrecognized non-empty value: cannot prove it is a dead loopback port.
            has_live_or_unknown = true;
            continue;
        };

        if !is_loopback_proxy(&url) {
            // Non-loopback env proxy -> keep intact.
            has_live_or_unknown = true;
            continue;
        }

        let cache_key = loopback_cache_key(&url);
        if let Some(ref ck) = cache_key {
            if live_loopback_targets.contains(ck) {
                has_live_or_unknown = true;
                continue;
            }
            if dead_loopback_targets.contains(ck) {
                dead_keys.push(key.to_string());
                continue;
            }
        }

        if probe_reachable(&url) {
            if let Some(ck) = cache_key {
                live_loopback_targets.insert(ck);
            }
            has_live_or_unknown = true;
        } else {
            if let Some(ck) = cache_key {
                dead_loopback_targets.insert(ck);
            }
            dead_keys.push(key.to_string());
        }
    }

    if dead_keys.is_empty() {
        // Case 1: All configured env proxy vars are live or non-loopback.
        return CliProxyPlan {
            action: CliProxyAction::KeepInherited,
        };
    }

    if has_live_or_unknown {
        // Case 1c (mixed): Remove only the dead loopback env vars while preserving
        // remaining live/non-loopback proxy settings.
        return CliProxyPlan {
            action: CliProxyAction::SanitizeProxyEnv {
                remove_keys: dead_keys,
            },
        };
    }

    // Case 2: All configured env proxy URLs point to dead loopback ports.
    // Check OS system proxy (strictly HTTP/HTTPS & excluding env fallback) and inject if reachable.
    if let Some(raw_os_proxy) = detect_os_proxy() {
        if let Ok(url) = normalize_proxy_url(&raw_os_proxy) {
            if is_http_proxy_scheme(&url) {
                let reachable = if !is_loopback_proxy(&url) {
                    true
                } else if loopback_cache_key(&url)
                    .as_ref()
                    .is_some_and(|key| dead_loopback_targets.contains(key))
                {
                    false
                } else {
                    probe_reachable(&url)
                };

                if reachable {
                    return CliProxyPlan {
                        action: CliProxyAction::InjectProxy {
                            proxy_url: format_env_proxy_url(&url),
                            set_default_no_proxy: !has_no_proxy,
                        },
                    };
                }
            }
        }
    }

    // No usable HTTP/HTTPS OS proxy -> clear dead proxy env vars so child connects directly.
    CliProxyPlan {
        action: CliProxyAction::ClearProxyEnv,
    }
}

/// Resolve how proxy environment variables should be configured for a spawned official CLI.
pub fn resolve_cli_proxy_plan() -> CliProxyPlan {
    let env_entries: Vec<(&'static str, String)> = PROXY_ENV_KEYS
        .iter()
        .filter_map(|&key| env::var(key).ok().map(|v| (key, v)))
        .collect();
    let has_no_proxy = NO_PROXY_ENV_KEYS
        .iter()
        .any(|&key| env::var(key).ok().is_some_and(|v| !v.trim().is_empty()));

    resolve_cli_proxy_plan_with(
        &env_entries,
        has_no_proxy,
        detect_os_system_proxy,
        is_proxy_url_reachable,
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::ffi::OsStr;
    use std::net::TcpListener;
    use std::sync::atomic::{AtomicUsize, Ordering};

    fn bind_live_ipv4_port() -> (TcpListener, u16) {
        let listener = TcpListener::bind("127.0.0.1:0").expect("bind ephemeral loopback listener");
        let port = listener.local_addr().unwrap().port();
        (listener, port)
    }

    fn allocate_dead_ipv4_port() -> u16 {
        let listener = TcpListener::bind("127.0.0.1:0").expect("bind ephemeral port");
        let port = listener.local_addr().unwrap().port();
        drop(listener);
        port
    }

    #[test]
    fn detects_loopback_and_non_loopback_proxy_hosts() {
        for raw in [
            "http://127.0.0.1:7897",
            "http://127.0.1.1:8080",
            "http://localhost:7897",
            "http://LOCALHOST:7897",
            "http://[::1]:7897",
            "socks5://127.0.0.1:1080",
            "socks5h://127.0.0.1:1080",
            "socks5h://[::1]:1080",
            "socks5h://localhost:1080",
            "[::1]:7897",
        ] {
            let url = normalize_proxy_url(raw).expect("valid proxy URL");
            assert!(is_loopback_proxy(&url), "expected loopback for {raw}");
        }

        for raw in [
            "http://192.168.1.10:7897",
            "http://10.0.0.2:3128",
            "http://proxy.example.com:8080",
            "socks5h://192.168.1.10:1080",
            "socks5h://proxy.internal:1080",
        ] {
            let url = normalize_proxy_url(raw).expect("valid proxy URL");
            assert!(!is_loopback_proxy(&url), "expected non-loopback for {raw}");
        }
    }

    #[test]
    fn dead_socks5_loopback_env_proxy_falls_back_to_live_os_proxy() {
        let dead_port = allocate_dead_ipv4_port();
        let (_os_listener, os_port) = bind_live_ipv4_port();
        let env_entries = vec![
            ("ALL_PROXY", format!("socks5://127.0.0.1:{dead_port}")),
            ("all_proxy", format!("socks5h://127.0.0.1:{dead_port}")),
        ];

        let plan = resolve_cli_proxy_plan_with(
            &env_entries,
            false,
            || Some(format!("http://127.0.0.1:{os_port}/")),
            is_proxy_url_reachable,
        );

        assert_eq!(
            plan.action,
            CliProxyAction::InjectProxy {
                proxy_url: format!("http://127.0.0.1:{os_port}"),
                set_default_no_proxy: true,
            }
        );
    }

    #[test]
    fn live_loopback_env_proxy_keeps_inherited_without_querying_os_proxy() {
        let (_listener, live_port) = bind_live_ipv4_port();
        let env_entries = vec![
            ("HTTPS_PROXY", format!("http://127.0.0.1:{live_port}")),
            ("HTTP_PROXY", format!("http://127.0.0.1:{live_port}")),
        ];

        let plan = resolve_cli_proxy_plan_with(
            &env_entries,
            false,
            || panic!("OS proxy detector should not be called when env proxy is live"),
            is_proxy_url_reachable,
        );

        assert_eq!(plan.action, CliProxyAction::KeepInherited);
    }

    #[test]
    fn live_localhost_env_proxy_keeps_inherited() {
        let (_listener, live_port) = bind_live_ipv4_port();
        let env_entries = vec![("HTTPS_PROXY", format!("http://localhost:{live_port}"))];

        let plan = resolve_cli_proxy_plan_with(
            &env_entries,
            false,
            || panic!("OS proxy detector should not be called when localhost env proxy is live"),
            is_proxy_url_reachable,
        );

        assert_eq!(plan.action, CliProxyAction::KeepInherited);
    }

    #[test]
    fn live_ipv6_loopback_env_proxy_keeps_inherited() {
        let Ok(listener) = TcpListener::bind("[::1]:0") else {
            // Skip cleanly on environments without IPv6 loopback enabled.
            return;
        };
        let live_port = listener.local_addr().unwrap().port();
        let env_entries = vec![("HTTPS_PROXY", format!("http://[::1]:{live_port}"))];

        let plan = resolve_cli_proxy_plan_with(
            &env_entries,
            false,
            || panic!("OS proxy detector should not be called when [::1] env proxy is live"),
            is_proxy_url_reachable,
        );

        assert_eq!(plan.action, CliProxyAction::KeepInherited);
        drop(listener);
    }

    #[test]
    fn non_loopback_env_proxy_keeps_inherited_without_probing() {
        let env_entries = vec![("HTTPS_PROXY", "http://proxy.corp.internal:8080".to_string())];

        let plan = resolve_cli_proxy_plan_with(
            &env_entries,
            false,
            || panic!("OS proxy detector should not be called for non-loopback env proxy"),
            |_| panic!("TCP probe should not run for non-loopback env proxy"),
        );

        assert_eq!(plan.action, CliProxyAction::KeepInherited);
    }

    #[test]
    fn dead_loopback_env_proxy_falls_back_to_live_os_proxy() {
        let dead_port = allocate_dead_ipv4_port();
        let (_os_listener, os_port) = bind_live_ipv4_port();
        let env_entries = vec![
            ("HTTP_PROXY", format!("http://127.0.0.1:{dead_port}")),
            ("HTTPS_PROXY", format!("http://127.0.0.1:{dead_port}")),
            ("ALL_PROXY", format!("http://127.0.0.1:{dead_port}")),
        ];

        let probe_calls = AtomicUsize::new(0);
        let plan = resolve_cli_proxy_plan_with(
            &env_entries,
            false,
            || Some(format!("http://127.0.0.1:{os_port}/")),
            |url| {
                probe_calls.fetch_add(1, Ordering::Relaxed);
                is_proxy_url_reachable(url)
            },
        );

        // Duplicate dead env proxy target is probed once, then OS proxy is probed once.
        assert_eq!(probe_calls.load(Ordering::Relaxed), 2);
        assert_eq!(
            plan.action,
            CliProxyAction::InjectProxy {
                proxy_url: format!("http://127.0.0.1:{os_port}"),
                set_default_no_proxy: true,
            }
        );
    }

    #[test]
    fn dead_loopback_env_proxy_with_live_os_proxy_preserves_existing_no_proxy() {
        let dead_port = allocate_dead_ipv4_port();
        let (_os_listener, os_port) = bind_live_ipv4_port();
        let env_entries = vec![("HTTPS_PROXY", format!("http://127.0.0.1:{dead_port}"))];

        let plan = resolve_cli_proxy_plan_with(
            &env_entries,
            true,
            || Some(format!("http://127.0.0.1:{os_port}/")),
            is_proxy_url_reachable,
        );

        assert_eq!(
            plan.action,
            CliProxyAction::InjectProxy {
                proxy_url: format!("http://127.0.0.1:{os_port}"),
                set_default_no_proxy: false,
            }
        );
    }

    #[test]
    fn dead_loopback_env_proxy_without_os_proxy_clears_proxy_env() {
        let dead_port = allocate_dead_ipv4_port();
        let env_entries = vec![
            ("HTTP_PROXY", format!("http://127.0.0.1:{dead_port}")),
            ("HTTPS_PROXY", format!("http://127.0.0.1:{dead_port}")),
        ];

        let plan =
            resolve_cli_proxy_plan_with(&env_entries, false, || None, is_proxy_url_reachable);

        assert_eq!(plan.action, CliProxyAction::ClearProxyEnv);
    }

    #[test]
    fn dead_loopback_env_proxy_with_same_dead_os_proxy_clears_without_reprobing() {
        let dead_port = allocate_dead_ipv4_port();
        let env_entries = vec![("HTTPS_PROXY", format!("http://127.0.0.1:{dead_port}"))];

        let probe_calls = AtomicUsize::new(0);
        let plan = resolve_cli_proxy_plan_with(
            &env_entries,
            false,
            || Some(format!("http://127.0.0.1:{dead_port}/")),
            |url| {
                probe_calls.fetch_add(1, Ordering::Relaxed);
                is_proxy_url_reachable(url)
            },
        );

        assert_eq!(probe_calls.load(Ordering::Relaxed), 1);
        assert_eq!(plan.action, CliProxyAction::ClearProxyEnv);
    }

    #[test]
    fn dead_loopback_env_proxy_with_different_dead_os_proxy_clears_proxy_env() {
        let dead_env_port = allocate_dead_ipv4_port();
        let dead_os_port = allocate_dead_ipv4_port();
        let env_entries = vec![("HTTP_PROXY", format!("http://127.0.0.1:{dead_env_port}"))];

        let plan = resolve_cli_proxy_plan_with(
            &env_entries,
            false,
            || Some(format!("http://127.0.0.1:{dead_os_port}/")),
            is_proxy_url_reachable,
        );

        assert_eq!(plan.action, CliProxyAction::ClearProxyEnv);
    }

    #[test]
    fn no_env_proxy_injects_live_os_system_proxy() {
        let (_os_listener, os_port) = bind_live_ipv4_port();
        let env_entries: Vec<(&str, String)> = vec![("HTTP_PROXY", "   ".to_string())];

        let plan = resolve_cli_proxy_plan_with(
            &env_entries,
            false,
            || Some(format!("http://127.0.0.1:{os_port}/")),
            is_proxy_url_reachable,
        );

        assert_eq!(
            plan.action,
            CliProxyAction::InjectProxy {
                proxy_url: format!("http://127.0.0.1:{os_port}"),
                set_default_no_proxy: true,
            }
        );
    }

    #[test]
    fn no_env_proxy_ignores_dead_os_system_proxy() {
        let dead_os_port = allocate_dead_ipv4_port();
        let plan = resolve_cli_proxy_plan_with(
            &[],
            false,
            || Some(format!("http://127.0.0.1:{dead_os_port}/")),
            is_proxy_url_reachable,
        );

        assert_eq!(plan.action, CliProxyAction::KeepInherited);
    }

    #[test]
    fn no_env_proxy_injects_non_loopback_os_proxy_without_probing() {
        let plan = resolve_cli_proxy_plan_with(
            &[],
            false,
            || Some("http://proxy.corp.local:3128/".to_string()),
            |_| panic!("TCP probe should not run for non-loopback OS proxy"),
        );

        assert_eq!(
            plan.action,
            CliProxyAction::InjectProxy {
                proxy_url: "http://proxy.corp.local:3128".to_string(),
                set_default_no_proxy: true,
            }
        );
    }

    #[test]
    fn no_env_proxy_does_not_inject_socks_os_system_proxy() {
        let (_os_listener, os_port) = bind_live_ipv4_port();
        for socks_url in [
            format!("socks5h://127.0.0.1:{os_port}"),
            format!("socks5://127.0.0.1:{os_port}"),
        ] {
            let plan = resolve_cli_proxy_plan_with(
                &[],
                false,
                || Some(socks_url.clone()),
                |_| panic!("SOCKS OS proxy should be skipped before probing"),
            );
            assert_eq!(plan.action, CliProxyAction::KeepInherited);
        }
    }

    #[test]
    fn dead_env_proxy_with_socks_only_os_proxy_clears_instead_of_injecting_socks() {
        let dead_port = allocate_dead_ipv4_port();
        let (_os_listener, os_port) = bind_live_ipv4_port();
        let env_entries = vec![("HTTPS_PROXY", format!("http://127.0.0.1:{dead_port}"))];

        let plan = resolve_cli_proxy_plan_with(
            &env_entries,
            false,
            || Some(format!("socks5h://127.0.0.1:{os_port}")),
            is_proxy_url_reachable,
        );

        assert_eq!(plan.action, CliProxyAction::ClearProxyEnv);
    }

    #[test]
    fn mixed_env_proxies_sanitizes_only_dead_loopback_keys() {
        let dead_port = allocate_dead_ipv4_port();
        let (_live_listener, live_port) = bind_live_ipv4_port();

        // Dead HTTP_PROXY alongside live HTTPS_PROXY
        let env_entries = vec![
            ("HTTP_PROXY", format!("http://127.0.0.1:{dead_port}")),
            ("HTTPS_PROXY", format!("http://127.0.0.1:{live_port}")),
        ];
        let plan = resolve_cli_proxy_plan_with(
            &env_entries,
            false,
            || panic!("OS proxy detector should not be called when a live env proxy exists"),
            is_proxy_url_reachable,
        );
        assert_eq!(
            plan.action,
            CliProxyAction::SanitizeProxyEnv {
                remove_keys: vec!["HTTP_PROXY".to_string()],
            }
        );

        // Live uppercase HTTPS_PROXY alongside dead lowercase https_proxy
        let env_case_mixed = vec![
            ("HTTPS_PROXY", format!("http://127.0.0.1:{live_port}")),
            ("https_proxy", format!("http://127.0.0.1:{dead_port}")),
        ];
        let plan_case = resolve_cli_proxy_plan_with(
            &env_case_mixed,
            false,
            || panic!("OS proxy detector should not be called"),
            is_proxy_url_reachable,
        );
        assert_eq!(
            plan_case.action,
            CliProxyAction::SanitizeProxyEnv {
                remove_keys: vec!["https_proxy".to_string()],
            }
        );

        // Dead HTTPS_PROXY alongside non-loopback ALL_PROXY
        let env_non_loopback = vec![
            ("HTTPS_PROXY", format!("http://127.0.0.1:{dead_port}")),
            ("ALL_PROXY", "http://proxy.corp.internal:8080".to_string()),
        ];
        let plan_corp = resolve_cli_proxy_plan_with(
            &env_non_loopback,
            false,
            || panic!("OS proxy detector should not be called"),
            is_proxy_url_reachable,
        );
        assert_eq!(
            plan_corp.action,
            CliProxyAction::SanitizeProxyEnv {
                remove_keys: vec!["HTTPS_PROXY".to_string()],
            }
        );
    }

    #[test]
    fn applies_clear_sanitize_and_inject_plans_to_pty_command_builder() {
        // Clear removes all proxy env vars from the builder.
        let mut clear_cmd = CommandBuilder::new("agy");
        for key in PROXY_ENV_KEYS {
            clear_cmd.env(key, "http://127.0.0.1:59718");
        }
        CliProxyPlan {
            action: CliProxyAction::ClearProxyEnv,
        }
        .apply_to_pty_command(&mut clear_cmd);
        for key in PROXY_ENV_KEYS {
            assert!(
                clear_cmd.get_env(key).is_none(),
                "expected {key} to be cleared"
            );
        }

        // Sanitize removes only dead keys and preserves live keys.
        let mut sanitize_cmd = CommandBuilder::new("agy");
        sanitize_cmd.env("HTTPS_PROXY", "http://127.0.0.1:7897");
        sanitize_cmd.env("HTTP_PROXY", "http://127.0.0.1:59718");
        CliProxyPlan {
            action: CliProxyAction::SanitizeProxyEnv {
                remove_keys: vec!["HTTP_PROXY".to_string()],
            },
        }
        .apply_to_pty_command(&mut sanitize_cmd);
        assert_eq!(
            sanitize_cmd.get_env("HTTPS_PROXY"),
            Some(OsStr::new("http://127.0.0.1:7897"))
        );
        assert!(sanitize_cmd.get_env("HTTP_PROXY").is_none());

        // On case-sensitive environments (Unix), removing a dead lowercase key must preserve
        // a live uppercase sibling.
        #[cfg(not(windows))]
        {
            let mut case_cmd = CommandBuilder::new("agy");
            case_cmd.env("HTTPS_PROXY", "http://127.0.0.1:7897");
            case_cmd.env("https_proxy", "http://127.0.0.1:59718");
            CliProxyPlan {
                action: CliProxyAction::SanitizeProxyEnv {
                    remove_keys: vec!["https_proxy".to_string()],
                },
            }
            .apply_to_pty_command(&mut case_cmd);
            assert_eq!(
                case_cmd.get_env("HTTPS_PROXY"),
                Some(OsStr::new("http://127.0.0.1:7897"))
            );
            assert!(case_cmd.get_env("https_proxy").is_none());
        }

        // Inject sets all proxy vars + default NO_PROXY when requested.
        let mut inject_cmd = CommandBuilder::new("agy");
        inject_cmd.env("HTTPS_PROXY", "http://127.0.0.1:59718");
        inject_cmd.env_remove("NO_PROXY");
        inject_cmd.env_remove("no_proxy");
        CliProxyPlan {
            action: CliProxyAction::InjectProxy {
                proxy_url: "http://127.0.0.1:7897".to_string(),
                set_default_no_proxy: true,
            },
        }
        .apply_to_pty_command(&mut inject_cmd);
        for key in PROXY_ENV_KEYS {
            assert_eq!(
                inject_cmd.get_env(key),
                Some(OsStr::new("http://127.0.0.1:7897")),
                "expected {key} to be injected"
            );
        }
        assert_eq!(
            inject_cmd.get_env("NO_PROXY"),
            Some(OsStr::new(DEFAULT_NO_PROXY))
        );
        assert_eq!(
            inject_cmd.get_env("no_proxy"),
            Some(OsStr::new(DEFAULT_NO_PROXY))
        );

        // Inject with set_default_no_proxy = false preserves custom NO_PROXY.
        let mut keep_no_proxy_cmd = CommandBuilder::new("agy");
        keep_no_proxy_cmd.env("NO_PROXY", "corp.internal");
        CliProxyPlan {
            action: CliProxyAction::InjectProxy {
                proxy_url: "http://127.0.0.1:7897".to_string(),
                set_default_no_proxy: false,
            },
        }
        .apply_to_pty_command(&mut keep_no_proxy_cmd);
        assert_eq!(
            keep_no_proxy_cmd.get_env("NO_PROXY"),
            Some(OsStr::new("corp.internal"))
        );
    }

    fn std_cmd_env_entry<'a>(cmd: &'a Command, key: &str) -> Option<Option<&'a OsStr>> {
        cmd.get_envs().find_map(|(k, v)| {
            #[cfg(windows)]
            let matches = k.to_string_lossy().eq_ignore_ascii_case(key);
            #[cfg(not(windows))]
            let matches = k == OsStr::new(key);
            matches.then_some(v)
        })
    }

    #[test]
    fn applies_clear_sanitize_and_inject_plans_to_std_command() {
        let mut clear_cmd = Command::new("codex");
        CliProxyPlan {
            action: CliProxyAction::ClearProxyEnv,
        }
        .apply_to_std_command(&mut clear_cmd);
        for key in PROXY_ENV_KEYS {
            assert_eq!(
                std_cmd_env_entry(&clear_cmd, key),
                Some(None),
                "expected std Command to explicitly remove {key}"
            );
        }

        let mut sanitize_cmd = Command::new("codex");
        CliProxyPlan {
            action: CliProxyAction::SanitizeProxyEnv {
                remove_keys: vec!["HTTPS_PROXY".to_string()],
            },
        }
        .apply_to_std_command(&mut sanitize_cmd);
        assert_eq!(std_cmd_env_entry(&sanitize_cmd, "HTTPS_PROXY"), Some(None));
        assert_eq!(sanitize_cmd.get_envs().count(), 1);

        let mut inject_http_cmd = Command::new("codex");
        CliProxyPlan {
            action: CliProxyAction::InjectProxy {
                proxy_url: "http://127.0.0.1:7897".to_string(),
                set_default_no_proxy: true,
            },
        }
        .apply_to_std_command(&mut inject_http_cmd);
        for key in PROXY_ENV_KEYS {
            assert_eq!(
                std_cmd_env_entry(&inject_http_cmd, key),
                Some(Some(OsStr::new("http://127.0.0.1:7897"))),
                "expected std Command to inject {key}"
            );
        }
        assert_eq!(
            std_cmd_env_entry(&inject_http_cmd, "NO_PROXY"),
            Some(Some(OsStr::new(DEFAULT_NO_PROXY)))
        );
        assert_eq!(
            std_cmd_env_entry(&inject_http_cmd, "no_proxy"),
            Some(Some(OsStr::new(DEFAULT_NO_PROXY)))
        );

        // Defense in depth: even if a SOCKS URL reaches InjectProxy directly, it must never
        // populate HTTP_PROXY / HTTPS_PROXY.
        let mut inject_socks_cmd = Command::new("codex");
        CliProxyPlan {
            action: CliProxyAction::InjectProxy {
                proxy_url: "socks5h://127.0.0.1:1080".to_string(),
                set_default_no_proxy: false,
            },
        }
        .apply_to_std_command(&mut inject_socks_cmd);
        for key in HTTP_ONLY_PROXY_ENV_KEYS {
            assert_eq!(
                std_cmd_env_entry(&inject_socks_cmd, key),
                Some(None),
                "expected {key} to be removed for SOCKS proxy"
            );
        }
        assert_eq!(
            std_cmd_env_entry(&inject_socks_cmd, "ALL_PROXY"),
            Some(Some(OsStr::new("socks5h://127.0.0.1:1080")))
        );

        let mut keep_cmd = Command::new("codex");
        CliProxyPlan {
            action: CliProxyAction::KeepInherited,
        }
        .apply_to_std_command(&mut keep_cmd);
        assert_eq!(keep_cmd.get_envs().count(), 0);
    }
}
