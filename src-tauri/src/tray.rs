use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use tauri::menu::{MenuBuilder, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, Runtime, State};
use tauri_plugin_autostart::ManagerExt;

pub struct TrayRuntimeState<R: Runtime> {
    pub minimize_to_tray: AtomicBool,
    now_playing_item: Mutex<Option<MenuItem<R>>>,
    toggle_item: Mutex<Option<MenuItem<R>>>,
}

impl<R: Runtime> Default for TrayRuntimeState<R> {
    fn default() -> Self {
        Self {
            minimize_to_tray: AtomicBool::new(true),
            now_playing_item: Mutex::new(None),
            toggle_item: Mutex::new(None),
        }
    }
}

pub fn show_main_window<R: Runtime>(app: &AppHandle<R>) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

pub fn setup_tray<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let now_playing = MenuItem::with_id(app, "now_playing", "音屋 - 静候聆听", false, None::<&str>)?;
    let toggle_play = MenuItem::with_id(app, "toggle_play", "播放 / 暂停", true, None::<&str>)?;
    let prev_track = MenuItem::with_id(app, "prev_track", "上一首", true, None::<&str>)?;
    let next_track = MenuItem::with_id(app, "next_track", "下一首", true, None::<&str>)?;
    let show_window = MenuItem::with_id(app, "show_window", "显示主窗口", true, None::<&str>)?;
    let toggle_autostart =
        MenuItem::with_id(app, "toggle_autostart", "切换开机自启", true, None::<&str>)?;
    let quit_app = MenuItem::with_id(app, "quit_app", "退出音屋", true, None::<&str>)?;

    if let Some(state) = app.try_state::<TrayRuntimeState<R>>() {
        if let Ok(mut guard) = state.now_playing_item.lock() {
            *guard = Some(now_playing.clone());
        }
        if let Ok(mut guard) = state.toggle_item.lock() {
            *guard = Some(toggle_play.clone());
        }
    }

    let menu = MenuBuilder::new(app)
        .item(&now_playing)
        .separator()
        .item(&toggle_play)
        .item(&prev_track)
        .item(&next_track)
        .separator()
        .item(&show_window)
        .item(&toggle_autostart)
        .separator()
        .item(&quit_app)
        .build()?;

    let mut tray_builder = TrayIconBuilder::with_id("yinwu-tray")
        .menu(&menu)
        .tooltip("音屋 - 纯粹原生音乐与电台")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "toggle_play" => {
                let _ = app.emit("tray:action", "toggle_play");
            }
            "prev_track" => {
                let _ = app.emit("tray:action", "prev_track");
            }
            "next_track" => {
                let _ = app.emit("tray:action", "next_track");
            }
            "show_window" => {
                show_main_window(app);
            }
            "toggle_autostart" => {
                let manager = app.autolaunch();
                let current = manager.is_enabled().unwrap_or(false);
                if current {
                    let _ = manager.disable();
                } else {
                    let _ = manager.enable();
                }
                let _ = app.emit("tray:action", "autostart_toggled");
            }
            "quit_app" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        tray_builder = tray_builder.icon(icon);
    }

    let _tray = tray_builder.build(app)?;
    Ok(())
}

#[tauri::command]
pub fn update_tray_state<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, TrayRuntimeState<R>>,
    title: Option<String>,
    is_playing: bool,
    minimize_to_tray: bool,
) -> Result<(), String> {
    state
        .minimize_to_tray
        .store(minimize_to_tray, Ordering::Relaxed);

    if let Ok(guard) = state.now_playing_item.lock() {
        if let Some(item) = guard.as_ref() {
            let label = match title {
                Some(ref t) if !t.trim().is_empty() => format!("正在聆听：{t}"),
                _ => "音屋 - 静候聆听".to_string(),
            };
            let _ = item.set_text(label);
        }
    }

    if let Ok(guard) = state.toggle_item.lock() {
        if let Some(item) = guard.as_ref() {
            let _ = item.set_text(if is_playing { "暂停播放" } else { "继续播放" });
        }
    }

    if let Some(tray) = app.tray_by_id("yinwu-tray") {
        let tip = match title {
            Some(t) if !t.trim().is_empty() => format!("音屋 · {t}"),
            _ => "音屋 - 纯粹原生音乐与电台".to_string(),
        };
        let _ = tray.set_tooltip(Some(tip));
    }

    Ok(())
}

#[tauri::command]
pub fn get_autostart_enabled<R: Runtime>(app: AppHandle<R>) -> Result<bool, String> {
    app.autolaunch()
        .is_enabled()
        .map_err(|e| format!("读取开机自启状态失败: {e}"))
}

#[tauri::command]
pub fn set_autostart_enabled<R: Runtime>(app: AppHandle<R>, enabled: bool) -> Result<bool, String> {
    let manager = app.autolaunch();
    if enabled {
        manager
            .enable()
            .map_err(|e| format!("开启开机自启失败: {e}"))?;
    } else {
        manager
            .disable()
            .map_err(|e| format!("关闭开机自启失败: {e}"))?;
    }
    Ok(manager.is_enabled().unwrap_or(enabled))
}
