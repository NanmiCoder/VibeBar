mod pty_quota;
mod storage;

use pty_quota::QuotaSnapshot;
use serde::Serialize;
use std::sync::{Arc, Mutex};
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
const MANUAL_DEBOUNCE_SECS: u64 = 10;
const AUTO_COOLDOWN_SECS: u64 = 60;
const QUERY_TIMEOUT_SECS: u64 = 22;

#[derive(Debug, Clone, Serialize)]
pub struct AppStateSnapshot {
    pub snapshot: Option<QuotaSnapshot>,
    pub settings: AppSettings,
    pub refreshing: bool,
    pub last_error: Option<String>,
    pub agy_detected_path: Option<String>,
}

struct SharedState {
    snapshot: Option<QuotaSnapshot>,
    settings: AppSettings,
    refreshing: bool,
    last_error: Option<String>,
    last_live_fetch: Option<Instant>,
    /// Incremented whenever settings change so background scheduler resets its sleep.
    schedule_epoch: u64,
}

#[derive(Clone)]
struct AppStateHandle(Arc<Mutex<SharedState>>);

impl AppStateHandle {
    fn view(&self) -> AppStateSnapshot {
        let guard = self.0.lock().unwrap();
        let detected = pty_quota::find_agy_binary(guard.settings.custom_agy_path.as_deref())
            .ok()
            .map(|p| p.to_string_lossy().into_owned());
        AppStateSnapshot {
            snapshot: guard.snapshot.clone(),
            settings: guard.settings.clone(),
            refreshing: guard.refreshing,
            last_error: guard.last_error.clone(),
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
        if let Some(ref w5) = g.five_hour {
            if short_title.is_none() && g.name.contains("GEMINI") {
                short_title = Some(format!(" {}%", w5.remaining_percent.round() as i64));
            }
            if let Some(ref w7) = g.weekly {
                parts.push(format!(
                    "{tag} 5h:{:.0}% 7d:{:.0}%",
                    w5.remaining_percent, w7.remaining_percent
                ));
            } else {
                parts.push(format!("{tag} 5h:{:.0}%", w5.remaining_percent));
            }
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
        "AgyQuota · Official CLI".to_string()
    } else {
        format!("AgyQuota · {}", parts.join(" | "))
    };
    (short_title, tooltip)
}

fn update_tray_appearance(app: &AppHandle, state: &AppStateHandle) {
    let Some(tray) = app.tray_by_id(TRAY_ID) else {
        return;
    };
    let guard = state.0.lock().unwrap();
    let show_title = guard.settings.show_tray_title;
    let refreshing = guard.refreshing;
    let snap = guard.snapshot.clone();
    drop(guard);

    if refreshing {
        let _ = tray.set_tooltip(Some("AgyQuota · Querying official agy /usage…"));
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
        let _ = tray.set_tooltip(Some("AgyQuota · Click to check quota via official agy CLI"));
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
        let mut guard = state.0.lock().unwrap();
        if guard.refreshing {
            return;
        }
        let min_gap = Duration::from_secs(if force {
            MANUAL_DEBOUNCE_SECS
        } else {
            AUTO_COOLDOWN_SECS
        });
        if let Some(last) = guard.last_live_fetch {
            if last.elapsed() < min_gap && guard.snapshot.is_some() {
                // Within safety cooldown window: serve existing snapshot cleanly
                drop(guard);
                emit_state(&app, &state);
                return;
            }
        }
        guard.refreshing = true;
        guard.last_error = None;
        guard.settings.custom_agy_path.clone()
    };

    emit_state(&app, &state);

    thread::spawn(move || {
        let res = pty_quota::fetch_live_quota(
            custom_path.as_deref(),
            Duration::from_secs(QUERY_TIMEOUT_SECS),
        );

        {
            let mut guard = state.0.lock().unwrap();
            guard.refreshing = false;
            match res {
                Ok(snapshot) => {
                    storage::save_cached_snapshot(&snapshot);
                    guard.snapshot = Some(snapshot);
                    guard.last_error = None;
                    guard.last_live_fetch = Some(Instant::now());
                }
                Err(err) => {
                    guard.last_error = Some(err);
                }
            }
        }

        emit_state(&app, &state);
    });
}

fn position_popover_near_tray(window: &WebviewWindow, tray_rect: &tauri::Rect) {
    let Ok(win_size) = window.outer_size() else {
        return;
    };
    let scale = window.scale_factor().unwrap_or(1.0);
    let tray_pos = tray_rect.position.to_physical::<i32>(scale);
    let tray_size = tray_rect.size.to_physical::<u32>(scale);

    let win_w = win_size.width as i32;
    let win_h = win_size.height as i32;

    let mut x = tray_pos.x + (tray_size.width as i32 / 2) - (win_w / 2);
    let mut y = tray_pos.y + tray_size.height as i32 + (8.0 * scale) as i32;

    if let Ok(Some(monitor)) = window.current_monitor() {
        let m_pos = monitor.position();
        let m_size = monitor.size();
        let min_x = m_pos.x + (8.0 * scale) as i32;
        let max_x = m_pos.x + m_size.width as i32 - win_w - (8.0 * scale) as i32;
        if max_x >= min_x {
            x = x.clamp(min_x, max_x);
        }
        // If tray is at the bottom (e.g. Windows taskbar), open upward above the tray icon
        let max_y = m_pos.y + m_size.height as i32 - win_h - (8.0 * scale) as i32;
        if y > max_y {
            y = (tray_pos.y - win_h - (8.0 * scale) as i32).max(m_pos.y + (8.0 * scale) as i32);
        }
    }

    let _ = window.set_position(PhysicalPosition::new(x, y));
}

fn toggle_popover(app: &AppHandle, tray_rect: Option<tauri::Rect>) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let visible = window.is_visible().unwrap_or(false);
    if visible {
        let _ = window.hide();
    } else {
        if let Some(rect) = tray_rect {
            position_popover_near_tray(&window, &rect);
        }
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn start_low_freq_scheduler(app: AppHandle, state: AppStateHandle) {
    thread::spawn(move || {
        loop {
            let (interval_mins, epoch) = {
                let guard = state.0.lock().unwrap();
                (guard.settings.refresh_interval_minutes, guard.schedule_epoch)
            };

            if interval_mins == 0 {
                // Manual mode: sleep lightly and re-check if settings changed
                thread::sleep(Duration::from_secs(2));
                continue;
            }

            let target = Duration::from_secs(u64::from(interval_mins) * 60);
            let started = Instant::now();
            let mut interrupted = false;

            while started.elapsed() < target {
                thread::sleep(Duration::from_secs(2));
                let cur_epoch = state.0.lock().unwrap().schedule_epoch;
                if cur_epoch != epoch {
                    interrupted = true;
                    break;
                }
            }

            if !interrupted {
                trigger_refresh(app.clone(), state.clone(), false);
            }
        }
    });
}

#[tauri::command]
fn get_state(state: State<'_, AppStateHandle>) -> AppStateSnapshot {
    state.view()
}

#[tauri::command]
fn refresh_quota(app: AppHandle, state: State<'_, AppStateHandle>, force: Option<bool>) -> AppStateSnapshot {
    trigger_refresh(app, state.inner().clone(), force.unwrap_or(true));
    state.view()
}

#[tauri::command]
fn update_settings(
    app: AppHandle,
    state: State<'_, AppStateHandle>,
    settings: AppSettings,
) -> Result<AppStateSnapshot, String> {
    let clean = settings.sanitize();
    storage::save_settings(&clean)?;

    let pinned = clean.pinned;
    {
        let mut guard = state.0.lock().unwrap();
        guard.settings = clean;
        guard.schedule_epoch = guard.schedule_epoch.wrapping_add(1);
    }

    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_always_on_top(pinned);
    }

    emit_state(&app, state.inner());
    Ok(state.view())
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_settings = storage::load_settings();
    let initial_snapshot = storage::load_cached_snapshot();
    let initial_pinned = initial_settings.pinned;

    let shared = AppStateHandle(Arc::new(Mutex::new(SharedState {
        snapshot: initial_snapshot,
        settings: initial_settings,
        refreshing: false,
        last_error: None,
        last_live_fetch: None,
        schedule_epoch: 0,
    })));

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
                        let pinned = state_for_blur.0.lock().unwrap().settings.pinned;
                        if !pinned {
                            let _ = win_clone.hide();
                        }
                    }
                    _ => {}
                });
            }

            // Build native system tray icon + context menu
            let toggle_i = MenuItem::with_id(app, "toggle", "Show / Hide Panel", true, None::<&str>)?;
            let refresh_i = MenuItem::with_id(app, "refresh", "Refresh Quota Now", true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit AgyQuota", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&toggle_i, &refresh_i, &sep, &quit_i])?;

            let tray_bytes = include_bytes!("../icons/tray-icon.png");
            let tray_image = Image::from_bytes(tray_bytes)
                .unwrap_or_else(|_| app.default_window_icon().unwrap().clone());

            let state_for_menu = shared.clone();
            let builder = TrayIconBuilder::with_id(TRAY_ID)
                .tooltip("AgyQuota · Official CLI")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "toggle" => toggle_popover(app, None),
                    "refresh" => trigger_refresh(app.clone(), state_for_menu.clone(), true),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        rect,
                        ..
                    } = event
                    {
                        toggle_popover(tray.app_handle(), Some(rect));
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
            update_settings,
            hide_window,
            quit_app
        ])
        .run(tauri::generate_context!())
        .expect("error while running AgyQuota");
}
