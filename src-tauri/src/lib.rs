mod audio_proxy;
mod http_bridge;
mod local_music;
mod security;
mod storage;
#[cfg(desktop)]
mod tray;

use audio_proxy::{get_audio_proxy_info, register_audio_stream, register_local_audio_file, AudioProxyState};
use http_bridge::{native_http_request, HttpClientState};
use local_music::{get_default_music_dir, scan_local_music};
use storage::{
    append_play_history, get_storage_status, load_app_data, read_local_text_file, save_app_data,
    write_local_text_file, StorageState,
};

#[cfg(desktop)]
use std::sync::atomic::Ordering;
#[cfg(desktop)]
use tauri::Manager;
#[cfg(desktop)]
use tray::{get_autostart_enabled, set_autostart_enabled, setup_tray, update_tray_state, TrayRuntimeState};

#[cfg(not(desktop))]
#[tauri::command]
fn update_tray_state(
    _title: Option<String>,
    _is_playing: bool,
    _minimize_to_tray: bool,
) -> Result<(), String> {
    Ok(())
}

#[cfg(not(desktop))]
#[tauri::command]
fn get_autostart_enabled() -> Result<bool, String> {
    Ok(false)
}

#[cfg(not(desktop))]
#[tauri::command]
fn set_autostart_enabled(_enabled: bool) -> Result<bool, String> {
    Ok(false)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_os::init())
        .manage(HttpClientState::new())
        .manage(AudioProxyState::new())
        .manage(StorageState::new());

    #[cfg(desktop)]
    {
        builder = builder
            .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
                tray::show_main_window(app);
            }))
            .plugin(tauri_plugin_autostart::init(
                tauri_plugin_autostart::MacosLauncher::LaunchAgent,
                Some(vec!["--autostart".into()]),
            ))
            .manage(TrayRuntimeState::<tauri::Wry>::default());
    }

    builder
        .setup(|app| {
            #[cfg(desktop)]
            {
                setup_tray(app.handle())?;
                if let Some(window) = app.get_webview_window("main") {
                    let app_handle = app.handle().clone();
                    window.on_window_event(move |event| {
                        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                            let should_minimize = app_handle
                                .try_state::<TrayRuntimeState<tauri::Wry>>()
                                .map(|s| s.minimize_to_tray.load(Ordering::Relaxed))
                                .unwrap_or(true);
                            if should_minimize {
                                api.prevent_close();
                                if let Some(win) = app_handle.get_webview_window("main") {
                                    let _ = win.hide();
                                }
                            }
                        }
                    });
                }
            }
            let _ = app;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            native_http_request,
            register_audio_stream,
            register_local_audio_file,
            get_audio_proxy_info,
            get_default_music_dir,
            scan_local_music,
            load_app_data,
            save_app_data,
            append_play_history,
            read_local_text_file,
            write_local_text_file,
            get_storage_status,
            update_tray_state,
            get_autostart_enabled,
            set_autostart_enabled
        ])
        .run(tauri::generate_context!())
        .expect("error while running yinwu application");
}
