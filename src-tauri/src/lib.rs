mod pty_quota;
mod storage;
mod token_usage;

use chrono::{DateTime, Utc};
use pty_quota::QuotaSnapshot;
use token_usage::LocalTokenUsageReport;
use serde::Serialize;
use std::sync::{Arc, Condvar, Mutex};
use std::thread;
use std::time::{Duration, Instant};
use storage::AppSettings;
use tauri::image::Image;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, State, WebviewWindow, WindowEvent,
};

const TRAY_ID: &str = "main-tray";
const GITHUB_REPO_URL: &str = "https://github.com/NanmiCoder/agy-usage";
const MANUAL_DEBOUNCE_SECS: u64 = 10;
const AUTO_COOLDOWN_SECS: u64 = 60;
const QUERY_TIMEOUT_SECS: u64 = 22;
const BLUR_TOGGLE_SUPPRESS_MS: u64 = 450;
const SHOW_BLUR_GRACE_MS: u64 = 280;

#[derive(Debug, Clone, Serialize)]
pub struct AppStateSnapshot {
    pub snapshot: Option<QuotaSnapshot>,
    pub settings: AppSettings,
    pub resolved_language: String,
    pub refreshing: bool,
    pub last_error: Option<String>,
    pub cooldown_remaining_secs: Option<u64>,
    pub agy_detected_path: Option<String>,
}

struct SharedState {
    snapshot: Option<QuotaSnapshot>,
    settings: AppSettings,
    refreshing: bool,
    last_error: Option<String>,
    cooldown_remaining_secs: Option<u64>,
    last_live_fetch: Option<Instant>,
    last_live_fetch_utc: Option<DateTime<Utc>>,
    last_attempt_utc: Option<DateTime<Utc>>,
    last_blur_hide: Option<Instant>,
    last_show_at: Option<Instant>,
    /// Incremented ONLY when `refresh_interval_minutes` changes.
    schedule_epoch: u64,
}

fn detect_system_language() -> &'static str {
    let locale = sys_locale::get_locale().unwrap_or_default();
    if locale.to_ascii_lowercase().starts_with("zh") {
        "zh"
    } else {
        "en"
    }
}

fn resolve_language(pref: &str, system_lang: &str) -> &'static str {
    match pref.trim().to_ascii_lowercase().as_str() {
        "zh" => "zh",
        "en" => "en",
        _ => {
            if system_lang.to_ascii_lowercase().starts_with("zh") {
                "zh"
            } else {
                "en"
            }
        }
    }
}

#[derive(Clone)]
struct AppStateHandle {
    inner: Arc<(Mutex<SharedState>, Condvar)>,
    settings_io_lock: Arc<Mutex<()>>,
}

impl AppStateHandle {
    fn new(initial: SharedState) -> Self {
        Self {
            inner: Arc::new((Mutex::new(initial), Condvar::new())),
            settings_io_lock: Arc::new(Mutex::new(())),
        }
    }

    fn effective_lang(&self) -> &'static str {
        let pref = self.inner.0.lock().unwrap().settings.language.clone();
        resolve_language(&pref, detect_system_language())
    }

    fn view(&self) -> AppStateSnapshot {
        // Clone state and drop mutex BEFORE scanning PATH on disk.
        let (snapshot, settings, refreshing, last_error, cooldown_remaining_secs) = {
            let guard = self.inner.0.lock().unwrap();
            (
                guard.snapshot.clone(),
                guard.settings.clone(),
                guard.refreshing,
                guard.last_error.clone(),
                guard.cooldown_remaining_secs,
            )
        };
        let resolved_language =
            resolve_language(&settings.language, detect_system_language()).to_string();
        let detected = pty_quota::find_agy_binary(settings.custom_agy_path.as_deref())
            .ok()
            .map(|p| p.to_string_lossy().into_owned());
        AppStateSnapshot {
            snapshot,
            settings,
            resolved_language,
            refreshing,
            last_error,
            cooldown_remaining_secs,
            agy_detected_path: detected,
        }
    }
}

fn format_tray_summary(snapshot: &QuotaSnapshot) -> (Option<String>, String) {
    let mut parts: Vec<String> = Vec::new();
    let mut short_title: Option<String> = None;

    for g in &snapshot.groups {
        let tag = if g.name.contains("GEMINI") {
            "Gemini"
        } else if g.name.contains("CLAUDE") {
            "Claude/GPT"
        } else {
            g.name.as_str()
        };

        if short_title.is_none() && g.name.contains("GEMINI") {
            if let Some(w) = g.five_hour.as_ref().or(g.weekly.as_ref()) {
                short_title = Some(format!(" {}%", w.remaining_percent.round() as i64));
            }
        }

        match (g.five_hour.as_ref(), g.weekly.as_ref()) {
            (Some(w5), Some(w7)) => parts.push(format!(
                "{tag} 5h:{:.0}% 7d:{:.0}%",
                w5.remaining_percent, w7.remaining_percent
            )),
            (Some(w5), None) => parts.push(format!("{tag} 5h:{:.0}%", w5.remaining_percent)),
            (None, Some(w7)) => parts.push(format!("{tag} 7d:{:.0}%", w7.remaining_percent)),
            (None, None) => {}
        }
    }

    if short_title.is_none() {
        if let Some(first_pct) = snapshot
            .groups
            .first()
            .and_then(|g| g.five_hour.as_ref().or(g.weekly.as_ref()))
            .map(|w| w.remaining_percent.round() as i64)
        {
            short_title = Some(format!(" {first_pct}%"));
        }
    }

    let tooltip = if parts.is_empty() {
        "AgyUsage · Official CLI".to_string()
    } else {
        format!("AgyUsage · {}", parts.join(" | "))
    };
    (short_title, tooltip)
}

fn build_tray_menu<R: tauri::Runtime, M: Manager<R>>(
    manager: &M,
    lang: &str,
) -> tauri::Result<Menu<R>> {
    let is_zh = lang == "zh";
    let toggle_label = if is_zh { "显示 / 隐藏面板" } else { "Show / Hide Panel" };
    let refresh_label = if is_zh { "立即刷新额度" } else { "Refresh Quota Now" };
    let quit_label = if is_zh { "退出 AgyUsage" } else { "Quit AgyUsage" };

    let toggle_i = MenuItem::with_id(manager, "toggle", toggle_label, true, None::<&str>)?;
    let refresh_i = MenuItem::with_id(manager, "refresh", refresh_label, true, None::<&str>)?;
    let sep = PredefinedMenuItem::separator(manager)?;
    let quit_i = MenuItem::with_id(manager, "quit", quit_label, true, None::<&str>)?;
    Menu::with_items(manager, &[&toggle_i, &refresh_i, &sep, &quit_i])
}

fn update_tray_appearance(app: &AppHandle, state: &AppStateHandle) {
    let Some(tray) = app.tray_by_id(TRAY_ID) else {
        return;
    };
    let lang = state.effective_lang();
    let is_zh = lang == "zh";
    let (show_title, refreshing, snap) = {
        let guard = state.inner.0.lock().unwrap();
        (
            guard.settings.show_tray_title,
            guard.refreshing,
            guard.snapshot.clone(),
        )
    };

    if refreshing {
        let tip = if is_zh {
            "AgyUsage · 正在通过官方 agy /usage 查询…"
        } else {
            "AgyUsage · Querying official agy /usage…"
        };
        let _ = tray.set_tooltip(Some(tip));
        #[cfg(target_os = "macos")]
        {
            if show_title {
                let _ = tray.set_title(Some(" …"));
            } else {
                let _ = tray.set_title(Some(""));
            }
        }
        return;
    }

    if let Some(snapshot) = snap {
        let (title, tooltip) = format_tray_summary(&snapshot);
        let _ = tray.set_tooltip(Some(&tooltip));
        #[cfg(target_os = "macos")]
        {
            if show_title {
                let _ = tray.set_title(title.as_deref());
            } else {
                let _ = tray.set_title(Some(""));
            }
        }
        #[cfg(not(target_os = "macos"))]
        let _ = title;
    } else {
        let tip = if is_zh {
            "AgyUsage · 点击通过官方 agy CLI 查看额度与用量"
        } else {
            "AgyUsage · Click to check quota & local token usage"
        };
        let _ = tray.set_tooltip(Some(tip));
        #[cfg(target_os = "macos")]
        let _ = tray.set_title(Some(""));
    }
}

fn emit_state(app: &AppHandle, state: &AppStateHandle) {
    let payload = state.view();
    let _ = app.emit("quota-state-updated", &payload);
    update_tray_appearance(app, state);
}

/// Core single-flight refresh runner with anti-spam cooldown protection.
fn trigger_refresh(app: AppHandle, state: AppStateHandle, force: bool) {
    let custom_path = {
        let mut guard = state.inner.0.lock().unwrap();
        if guard.refreshing {
            return;
        }
        let min_gap = Duration::from_secs(if force {
            MANUAL_DEBOUNCE_SECS
        } else {
            AUTO_COOLDOWN_SECS
        });
        if let Some(last) = guard.last_live_fetch {
            let elapsed = last.elapsed();
            if elapsed < min_gap && guard.snapshot.is_some() {
                if force {
                    let wait_s = (min_gap - elapsed).as_secs().max(1);
                    guard.cooldown_remaining_secs = Some(wait_s);
                }
                drop(guard);
                emit_state(&app, &state);
                return;
            }
        }
        guard.refreshing = true;
        guard.last_error = None;
        guard.cooldown_remaining_secs = None;
        guard.last_attempt_utc = Some(Utc::now());
        guard.settings.custom_agy_path.clone()
    };

    emit_state(&app, &state);

    thread::spawn(move || {
        let res = pty_quota::fetch_live_quota(
            custom_path.as_deref(),
            Duration::from_secs(QUERY_TIMEOUT_SECS),
        );

        {
            let mut guard = state.inner.0.lock().unwrap();
            guard.refreshing = false;
            guard.cooldown_remaining_secs = None;
            match res {
                Ok(snapshot) => {
                    storage::save_cached_snapshot(&snapshot);
                    guard.snapshot = Some(snapshot);
                    guard.last_error = None;
                    guard.last_live_fetch = Some(Instant::now());
                    guard.last_live_fetch_utc = Some(Utc::now());
                }
                Err(err) => {
                    guard.last_error = Some(err);
                }
            }
        }

        emit_state(&app, &state);
    });
}

fn find_monitor_for_tray(
    window: &WebviewWindow,
    tray_rect: &tauri::Rect,
) -> Option<tauri::Monitor> {
    if let Ok(monitors) = window.available_monitors() {
        for m in monitors {
            let scale = m.scale_factor();
            let pos = tray_rect.position.to_physical::<i32>(scale);
            let m_pos = m.position();
            let m_size = m.size();
            let in_x = pos.x >= m_pos.x && pos.x < m_pos.x + m_size.width as i32;
            let in_y = pos.y >= m_pos.y && pos.y < m_pos.y + m_size.height as i32;
            if in_x && in_y {
                return Some(m);
            }
        }
    }
    window
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| window.primary_monitor().ok().flatten())
}

fn position_popover_near_tray(window: &WebviewWindow, tray_rect: &tauri::Rect) {
    let monitor = find_monitor_for_tray(window, tray_rect);
    let scale = monitor
        .as_ref()
        .map(|m| m.scale_factor())
        .or_else(|| window.scale_factor().ok())
        .unwrap_or(1.0);

    let tray_pos = tray_rect.position.to_physical::<i32>(scale);
    let tray_size = tray_rect.size.to_physical::<u32>(scale);

    // Some Linux tray backends (ksni) report an empty (0,0,0,0) rect; keep current/centered position.
    if tray_pos.x == 0 && tray_pos.y == 0 && tray_size.width == 0 && tray_size.height == 0 {
        return;
    }

    let Ok(win_size) = window.outer_size() else {
        return;
    };
    let current_scale = window.scale_factor().unwrap_or(scale);
    let ratio = if current_scale > 0.0 {
        scale / current_scale
    } else {
        1.0
    };
    let win_w = (win_size.width as f64 * ratio).round() as i32;
    let win_h = (win_size.height as f64 * ratio).round() as i32;
    let gap = (8.0 * scale).round() as i32;

    let mut x = tray_pos.x + (tray_size.width as i32 / 2) - (win_w / 2);
    let mut y = tray_pos.y + tray_size.height as i32 + gap;

    if let Some(m) = monitor {
        let m_pos = m.position();
        let m_size = m.size();
        let min_x = m_pos.x + gap;
        let max_x = m_pos.x + m_size.width as i32 - win_w - gap;
        if max_x >= min_x {
            x = x.clamp(min_x, max_x);
        }
        // If tray sits at the bottom (Windows taskbar / bottom Linux panel), open upward.
        let max_y = m_pos.y + m_size.height as i32 - win_h - gap;
        if y > max_y {
            y = (tray_pos.y - win_h - gap).max(m_pos.y + gap);
        }
    }

    let target = PhysicalPosition::new(x, y);
    if window.outer_position().ok() != Some(target) {
        let _ = window.set_position(target);
    }
}

fn reveal_window(window: &WebviewWindow, state: &AppStateHandle) {
    {
        let mut guard = state.inner.0.lock().unwrap();
        guard.last_show_at = Some(Instant::now());
        guard.last_blur_hide = None;
    }
    let _ = window.show();
    let _ = window.set_focus();
}

fn toggle_popover(app: &AppHandle, state: &AppStateHandle, tray_rect: Option<tauri::Rect>) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let visible = window.is_visible().unwrap_or(false);
    if visible {
        let _ = window.hide();
        return;
    }

    // Prevent blur→click race: if clicking the tray icon just blurred & hid the unpinned
    // popover milliseconds ago, treat this click as "close" instead of immediately re-opening.
    {
        let mut guard = state.inner.0.lock().unwrap();
        if let Some(ts) = guard.last_blur_hide.take() {
            if ts.elapsed() < Duration::from_millis(BLUR_TOGGLE_SUPPRESS_MS) {
                return;
            }
        }
    }

    if let Some(rect) = tray_rect {
        position_popover_near_tray(&window, &rect);
    }
    reveal_window(&window, state);
}

/// Condvar-driven low-frequency scheduler:
/// - Zero wakeups (0% CPU) in default manual mode (`interval == 0`).
/// - Uses wall-clock `Utc::now()` so waking from laptop sleep catches overdue intervals.
fn start_low_freq_scheduler(app: AppHandle, state: AppStateHandle) {
    thread::spawn(move || {
        let (lock, cvar) = &*state.inner;
        let mut guard = lock.lock().unwrap();
        loop {
            let interval_mins = guard.settings.refresh_interval_minutes;
            let epoch = guard.schedule_epoch;

            if interval_mins == 0 {
                guard = cvar.wait(guard).unwrap();
                continue;
            }

            let target_secs = i64::from(interval_mins) * 60;
            let last_utc = guard
                .last_attempt_utc
                .or(guard.last_live_fetch_utc)
                .or_else(|| {
                    guard
                        .snapshot
                        .as_ref()
                        .and_then(|s| DateTime::parse_from_rfc3339(&s.fetched_at).ok())
                        .map(|dt| dt.with_timezone(&Utc))
                })
                .unwrap_or_else(Utc::now);

            let elapsed_secs = (Utc::now() - last_utc).num_seconds().max(0);
            let wait_secs = (target_secs - elapsed_secs).max(0) as u64;

            if wait_secs > 0 {
                // Cap wait slice at 60s so wall-clock sleep/wake drift is detected promptly.
                let slice = Duration::from_secs(wait_secs.min(60));
                let (next_guard, _) = cvar.wait_timeout(guard, slice).unwrap();
                guard = next_guard;
                if guard.schedule_epoch != epoch {
                    continue;
                }
                // Re-evaluate wall-clock deadline on wakeup
                let now_elapsed = (Utc::now() - last_utc).num_seconds().max(0);
                if now_elapsed < target_secs {
                    continue;
                }
            }

            drop(guard);
            trigger_refresh(app.clone(), state.clone(), false);
            // Brief settle before re-acquiring lock so last_live_fetch_utc updates
            thread::sleep(Duration::from_secs(2));
            guard = lock.lock().unwrap();
        }
    });
}

#[tauri::command]
fn get_state(state: State<'_, AppStateHandle>) -> AppStateSnapshot {
    state.view()
}

#[tauri::command]
fn refresh_quota(
    app: AppHandle,
    state: State<'_, AppStateHandle>,
    force: Option<bool>,
) -> AppStateSnapshot {
    trigger_refresh(app, state.inner().clone(), force.unwrap_or(true));
    state.view()
}

#[tauri::command]
fn update_settings(
    app: AppHandle,
    state: State<'_, AppStateHandle>,
    settings: AppSettings,
) -> Result<AppStateSnapshot, String> {
    // Serialize file persistence and in-memory mutation so rapid toggles cannot race.
    let _io_guard = state.settings_io_lock.lock().unwrap();
    let clean = settings.sanitize();
    storage::save_settings(&clean)?;

    let pinned = clean.pinned;
    let (notify_scheduler, lang_changed, pinned_changed) = {
        let mut guard = state.inner.0.lock().unwrap();
        let interval_changed =
            guard.settings.refresh_interval_minutes != clean.refresh_interval_minutes;
        let path_changed = guard.settings.custom_agy_path != clean.custom_agy_path;
        let lang_changed = guard.settings.language != clean.language;
        let pinned_changed = guard.settings.pinned != clean.pinned;

        guard.settings = clean;
        guard.cooldown_remaining_secs = None;
        if path_changed {
            // Allow immediate manual refresh after changing the custom `agy` binary path.
            guard.last_live_fetch = None;
        }
        if interval_changed {
            guard.schedule_epoch = guard.schedule_epoch.wrapping_add(1);
        }
        (interval_changed, lang_changed, pinned_changed)
    };

    if notify_scheduler {
        state.inner.1.notify_all();
    }

    if lang_changed {
        if let Some(tray) = app.tray_by_id(TRAY_ID) {
            if let Ok(menu) = build_tray_menu(&app, state.effective_lang()) {
                let _ = tray.set_menu(Some(menu));
            }
        }
    }

    if pinned_changed {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.set_always_on_top(pinned);
        }
    }

    emit_state(&app, state.inner());
    Ok(state.view())
}

#[tauri::command]
async fn scan_token_usage() -> Result<LocalTokenUsageReport, String> {
    tauri::async_runtime::spawn_blocking(token_usage::scan_local_token_usage)
        .await
        .map_err(|e| format!("Local token scan task failed: {e}"))
}

#[tauri::command]
fn open_github_repo() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(GITHUB_REPO_URL)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
        return Ok(());
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        std::process::Command::new("cmd")
            .args(["/C", "start", "", GITHUB_REPO_URL])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
        return Ok(());
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(GITHUB_REPO_URL)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
        return Ok(());
    }
}

#[tauri::command]
fn show_main_window(app: AppHandle, state: State<'_, AppStateHandle>) {
    if let Some(window) = app.get_webview_window("main") {
        if !window.is_visible().unwrap_or(false) {
            reveal_window(&window, state.inner());
        }
    }
}

#[tauri::command]
fn hide_window(app: AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
}

#[tauri::command]
fn quit_app(app: AppHandle) {
    app.exit(0);
}

pub fn run_statusline_capture_if_requested() -> bool {
    pty_quota::run_statusline_capture_if_requested()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_settings = storage::load_settings();
    let initial_snapshot = storage::load_cached_snapshot();
    let initial_pinned = initial_settings.pinned;
    let initial_utc = initial_snapshot
        .as_ref()
        .and_then(|s| DateTime::parse_from_rfc3339(&s.fetched_at).ok())
        .map(|dt| dt.with_timezone(&Utc));

    let shared = AppStateHandle::new(SharedState {
        snapshot: initial_snapshot,
        settings: initial_settings,
        refreshing: false,
        last_error: None,
        cooldown_remaining_secs: None,
        last_live_fetch: None,
        last_live_fetch_utc: initial_utc,
        last_attempt_utc: None,
        last_blur_hide: None,
        last_show_at: None,
        schedule_epoch: 0,
    });

    tauri::Builder::default()
        .manage(shared.clone())
        .setup(move |app| {
            // Hide Dock icon on macOS so it behaves like a pure menu bar utility
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_always_on_top(initial_pinned);
                let state_for_blur = shared.clone();
                let win_clone = window.clone();
                window.on_window_event(move |event| match event {
                    WindowEvent::CloseRequested { api, .. } => {
                        api.prevent_close();
                        let _ = win_clone.hide();
                    }
                    WindowEvent::Focused(false) => {
                        if !win_clone.is_visible().unwrap_or(false) {
                            return;
                        }
                        let should_hide = {
                            let guard = state_for_blur.inner.0.lock().unwrap();
                            if guard.settings.pinned {
                                false
                            } else if let Some(shown) = guard.last_show_at {
                                shown.elapsed() >= Duration::from_millis(SHOW_BLUR_GRACE_MS)
                            } else {
                                true
                            }
                        };
                        if !should_hide {
                            return;
                        }

                        #[cfg(target_os = "windows")]
                        {
                            // Windows WebView2 COM LostFocus can fire transiently during taskbar /
                            // overflow handoff; verify focus stays lost before auto-hiding.
                            let win_deferred = win_clone.clone();
                            let state_deferred = state_for_blur.clone();
                            thread::spawn(move || {
                                thread::sleep(Duration::from_millis(90));
                                if !win_deferred.is_visible().unwrap_or(false)
                                    || win_deferred.is_focused().unwrap_or(false)
                                {
                                    return;
                                }
                                let mut guard = state_deferred.inner.0.lock().unwrap();
                                if guard.settings.pinned {
                                    return;
                                }
                                if let Some(shown) = guard.last_show_at {
                                    if shown.elapsed() < Duration::from_millis(SHOW_BLUR_GRACE_MS) {
                                        return;
                                    }
                                }
                                guard.last_blur_hide = Some(Instant::now());
                                drop(guard);
                                let _ = win_deferred.hide();
                            });
                        }

                        #[cfg(not(target_os = "windows"))]
                        {
                            let mut guard = state_for_blur.inner.0.lock().unwrap();
                            if !guard.settings.pinned {
                                guard.last_blur_hide = Some(Instant::now());
                                drop(guard);
                                let _ = win_clone.hide();
                            }
                        }
                    }
                    _ => {}
                });
            }

            // Build native system tray icon + localized context menu
            let menu = build_tray_menu(app, shared.effective_lang())?;

            // macOS uses monochrome template icon (auto-inverts for light/dark menu bar);
            // Windows & Linux use dark-backed colored icon so it stays visible on light taskbars.
            #[cfg(target_os = "macos")]
            let tray_bytes: &[u8] = include_bytes!("../icons/tray-icon.png");
            #[cfg(not(target_os = "macos"))]
            let tray_bytes: &[u8] = include_bytes!("../icons/32x32.png");

            let tray_image = Image::from_bytes(tray_bytes)
                .unwrap_or_else(|_| app.default_window_icon().unwrap().clone());

            let state_for_menu = shared.clone();
            let state_for_click = shared.clone();
            let builder = TrayIconBuilder::with_id(TRAY_ID)
                .tooltip("AgyUsage · Official CLI")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "toggle" => toggle_popover(app, &state_for_menu, None),
                    "refresh" => trigger_refresh(app.clone(), state_for_menu.clone(), true),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(move |tray, event| {
                    #[cfg(target_os = "windows")]
                    let expected_state = MouseButtonState::Down;
                    #[cfg(not(target_os = "windows"))]
                    let expected_state = MouseButtonState::Up;

                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state,
                        rect,
                        ..
                    } = event
                    {
                        if button_state == expected_state {
                            toggle_popover(tray.app_handle(), &state_for_click, Some(rect));
                        }
                    }
                });

            #[cfg(target_os = "macos")]
            let builder = builder.icon_templated(tray_image);
            #[cfg(not(target_os = "macos"))]
            let builder = builder.icon(tray_image);

            builder.build(app)?;
            update_tray_appearance(app.handle(), &shared);
            start_low_freq_scheduler(app.handle().clone(), shared.clone());

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_state,
            refresh_quota,
            scan_token_usage,
            update_settings,
            open_github_repo,
            show_main_window,
            hide_window,
            quit_app
        ])
        .run(tauri::generate_context!())
        .expect("error while running AgyUsage");
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pty_quota::{QuotaGroup, QuotaWindow};

    #[test]
    fn tray_summary_includes_weekly_only_groups() {
        let snap = QuotaSnapshot {
            source: "official_agy_cli_usage".to_string(),
            agy_binary: "/bin/agy".to_string(),
            cli_version: Some("1.5.21".to_string()),
            account: None,
            plan: None,
            fetched_at: Utc::now().to_rfc3339(),
            cached: false,
            groups: vec![QuotaGroup {
                name: "GEMINI MODELS".to_string(),
                models: vec![],
                weekly: Some(QuotaWindow {
                    remaining_percent: 88.0,
                    used_percent: 12.0,
                    status_text: "Refreshes in 2d".to_string(),
                    resets_in: Some("2d".to_string()),
                }),
                five_hour: None,
            }],
        };
        let (title, tooltip) = format_tray_summary(&snap);
        assert_eq!(title.as_deref(), Some(" 88%"));
        assert!(tooltip.contains("Gemini 7d:88%"));
    }

    #[test]
    fn resolves_language_from_preference_and_system_locale() {
        assert_eq!(resolve_language("auto", "zh-Hans-CN"), "zh");
        assert_eq!(resolve_language("auto", "zh_CN"), "zh");
        assert_eq!(resolve_language("auto", "en-US"), "en");
        assert_eq!(resolve_language("auto", "ja-JP"), "en");
        assert_eq!(resolve_language("en", "zh-CN"), "en");
        assert_eq!(resolve_language("zh", "en-US"), "zh");
    }
}
