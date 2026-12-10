use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};

const STORE_FILENAME: &str = "yinwu_data.json";
const MAX_HISTORY_ITEMS: usize = 120;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackRecord {
    pub id: String,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub duration: f64,
    pub cover: Option<String>,
    pub platform: String,
    pub songmid: Option<String>,
    pub url: Option<String>,
    pub lrc: Option<String>,
    pub headers: Option<HashMap<String, String>>,
    pub is_live: Option<bool>,
    pub radio_tags: Option<Vec<String>>,
    pub radio_country: Option<String>,
    pub bitrate: Option<u32>,
    pub added_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserPlaylist {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub cover: Option<String>,
    pub tracks: Vec<TrackRecord>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomSourceRecord {
    pub id: String,
    pub name: String,
    pub version: String,
    pub author: String,
    pub description: String,
    pub homepage: String,
    pub raw_script: String,
    pub enabled: bool,
    pub origin_url: Option<String>,
    pub imported_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerSettings {
    pub theme: String,
    pub quality: String,
    pub volume: f64,
    pub play_mode: String,
    pub minimize_to_tray: bool,
    pub autostart: bool,
    pub jamendo_client_id: String,
    #[serde(default)]
    pub local_music_dirs: Vec<String>,
}

impl Default for PlayerSettings {
    fn default() -> Self {
        Self {
            theme: "system".to_string(),
            quality: "320k".to_string(),
            volume: 0.85,
            play_mode: "list".to_string(),
            minimize_to_tray: true,
            autostart: false,
            jamendo_client_id: String::new(),
            local_music_dirs: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AppStoreData {
    #[serde(default = "default_schema_version")]
    pub schema_version: u32,
    #[serde(default)]
    pub settings: PlayerSettings,
    #[serde(default)]
    pub favorites: Vec<TrackRecord>,
    #[serde(default)]
    pub playlists: Vec<UserPlaylist>,
    #[serde(default)]
    pub history: Vec<TrackRecord>,
    #[serde(default)]
    pub custom_sources: Vec<CustomSourceRecord>,
}

fn default_schema_version() -> u32 {
    1
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageStatus {
    pub data_path: String,
    pub exists: bool,
    pub size_bytes: u64,
}

pub struct StorageState {
    pub lock: Mutex<()>,
}

impl StorageState {
    pub fn new() -> Self {
        Self {
            lock: Mutex::new(()),
        }
    }
}

impl Default for StorageState {
    fn default() -> Self {
        Self::new()
    }
}

fn resolve_store_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("无法获取应用数据目录: {e}"))?;
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| format!("创建数据目录失败: {e}"))?;
    }
    Ok(dir.join(STORE_FILENAME))
}

fn read_store_from_disk(path: &PathBuf) -> Result<AppStoreData, String> {
    if !path.exists() {
        return Ok(AppStoreData {
            schema_version: 1,
            ..Default::default()
        });
    }
    let content = fs::read_to_string(path).map_err(|e| format!("读取本地数据失败: {e}"))?;
    if content.trim().is_empty() {
        return Ok(AppStoreData {
            schema_version: 1,
            ..Default::default()
        });
    }
    serde_json::from_str::<AppStoreData>(&content)
        .map_err(|e| format!("解析本地数据格式失败: {e}"))
}

fn write_store_to_disk(path: &PathBuf, data: &AppStoreData) -> Result<(), String> {
    let mut normalized = data.clone();
    if normalized.history.len() > MAX_HISTORY_ITEMS {
        normalized.history.truncate(MAX_HISTORY_ITEMS);
    }

    let json = serde_json::to_string_pretty(&normalized)
        .map_err(|e| format!("序列化本地数据失败: {e}"))?;

    let tmp_path = path.with_extension("json.tmp");
    fs::write(&tmp_path, json.as_bytes()).map_err(|e| format!("写入临时数据文件失败: {e}"))?;
    if path.exists() {
        let _ = fs::remove_file(path);
    }
    fs::rename(&tmp_path, path).map_err(|e| format!("保存本地数据文件失败: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn load_app_data(
    app: AppHandle,
    state: State<'_, StorageState>,
) -> Result<AppStoreData, String> {
    let _guard = state.lock.lock().map_err(|_| "存储锁异常".to_string())?;
    let path = resolve_store_path(&app)?;
    read_store_from_disk(&path)
}

#[tauri::command]
pub fn save_app_data(
    app: AppHandle,
    state: State<'_, StorageState>,
    data: AppStoreData,
) -> Result<(), String> {
    let _guard = state.lock.lock().map_err(|_| "存储锁异常".to_string())?;
    let path = resolve_store_path(&app)?;
    write_store_to_disk(&path, &data)
}

#[tauri::command]
pub fn append_play_history(
    app: AppHandle,
    state: State<'_, StorageState>,
    track: TrackRecord,
) -> Result<Vec<TrackRecord>, String> {
    let _guard = state.lock.lock().map_err(|_| "存储锁异常".to_string())?;
    let path = resolve_store_path(&app)?;
    let mut store = read_store_from_disk(&path)?;

    store
        .history
        .retain(|item| !(item.id == track.id && item.platform == track.platform));
    store.history.insert(0, track);
    if store.history.len() > MAX_HISTORY_ITEMS {
        store.history.truncate(MAX_HISTORY_ITEMS);
    }

    write_store_to_disk(&path, &store)?;
    Ok(store.history)
}

#[tauri::command]
pub fn read_local_text_file(path: String) -> Result<String, String> {
    fs::read_to_string(&path).map_err(|e| format!("读取本地文件失败: {e}"))
}

#[tauri::command]
pub fn write_local_text_file(path: String, content: String) -> Result<(), String> {
    fs::write(&path, content.as_bytes()).map_err(|e| format!("导出文件失败: {e}"))
}

#[tauri::command]
pub fn get_storage_status(
    app: AppHandle,
    state: State<'_, StorageState>,
) -> Result<StorageStatus, String> {
    let _guard = state.lock.lock().map_err(|_| "存储锁异常".to_string())?;
    let path = resolve_store_path(&app)?;
    let exists = path.exists();
    let size_bytes = if exists {
        fs::metadata(&path).map(|m| m.len()).unwrap_or(0)
    } else {
        0
    };
    Ok(StorageStatus {
        data_path: path.to_string_lossy().to_string(),
        exists,
        size_bytes,
    })
}
