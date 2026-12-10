use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::{AppHandle, Manager};

use crate::storage::TrackRecord;

const MAX_SCAN_DEPTH: usize = 8;
const MAX_LOCAL_TRACKS: usize = 5000;

const AUDIO_EXTENSIONS: &[&str] = &[
    "mp3", "flac", "wav", "m4a", "aac", "ogg", "opus", "wma", "alac", "aiff",
];

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalScanResult {
    pub default_dir: String,
    pub scanned_dirs: Vec<String>,
    pub tracks: Vec<TrackRecord>,
}

fn is_supported_audio(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|ext| {
            let lower = ext.to_ascii_lowercase();
            AUDIO_EXTENSIONS.contains(&lower.as_str())
        })
        .unwrap_or(false)
}

fn parse_artist_and_title(stem: &str) -> (String, String) {
    if let Some((left, right)) = stem.split_once(" - ") {
        let artist = left.trim();
        let title = right.trim();
        if !artist.is_empty() && !title.is_empty() {
            return (artist.to_string(), title.to_string());
        }
    }
    ("本地音乐".to_string(), stem.trim().to_string())
}

fn read_sidecar_lrc(audio_path: &Path) -> Option<String> {
    let lrc_path = audio_path.with_extension("lrc");
    if !lrc_path.is_file() {
        return None;
    }
    fs::read_to_string(&lrc_path)
        .ok()
        .filter(|s| !s.trim().is_empty())
}

fn collect_audio_files(
    dir: &Path,
    depth: usize,
    seen_paths: &mut HashSet<PathBuf>,
    tracks: &mut Vec<TrackRecord>,
) {
    if depth > MAX_SCAN_DEPTH || tracks.len() >= MAX_LOCAL_TRACKS {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };

    let mut subdirs = Vec::new();
    for entry in entries.flatten() {
        if tracks.len() >= MAX_LOCAL_TRACKS {
            break;
        }
        let path = entry.path();
        if path.is_dir() {
            // Skip hidden directories
            let hidden = path
                .file_name()
                .and_then(|n| n.to_str())
                .map(|s| s.starts_with('.'))
                .unwrap_or(false);
            if !hidden {
                subdirs.push(path);
            }
            continue;
        }

        if !path.is_file() || !is_supported_audio(&path) {
            continue;
        }

        let canonical = fs::canonicalize(&path).unwrap_or_else(|_| path.clone());
        if !seen_paths.insert(canonical.clone()) {
            continue;
        }

        let stem = path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("未命名曲目");
        let (artist, title) = parse_artist_and_title(stem);
        let album = path
            .parent()
            .and_then(|p| p.file_name())
            .and_then(|n| n.to_str())
            .unwrap_or("本地文件夹")
            .to_string();

        let path_str = canonical.to_string_lossy().to_string();
        let lrc = read_sidecar_lrc(&canonical);

        tracks.push(TrackRecord {
            id: path_str.clone(),
            title,
            artist,
            album,
            duration: 0.0,
            cover: None,
            platform: "local".to_string(),
            songmid: Some(path_str),
            url: None,
            lrc,
            headers: None,
            is_live: Some(false),
            radio_tags: None,
            radio_country: None,
            bitrate: None,
            added_at: None,
        });
    }

    for subdir in subdirs {
        if tracks.len() >= MAX_LOCAL_TRACKS {
            break;
        }
        collect_audio_files(&subdir, depth + 1, seen_paths, tracks);
    }
}

#[tauri::command]
pub fn get_default_music_dir(app: AppHandle) -> Result<String, String> {
    match app.path().audio_dir() {
        Ok(dir) => Ok(dir.to_string_lossy().to_string()),
        Err(_) => Ok(String::new()),
    }
}

#[tauri::command]
pub fn scan_local_music(
    app: AppHandle,
    custom_dirs: Option<Vec<String>>,
) -> Result<LocalScanResult, String> {
    let default_dir = app
        .path()
        .audio_dir()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default();

    let mut target_dirs: Vec<PathBuf> = Vec::new();
    let mut scanned_labels: Vec<String> = Vec::new();

    if !default_dir.is_empty() {
        let p = PathBuf::from(&default_dir);
        if p.exists() && p.is_dir() {
            target_dirs.push(p);
            scanned_labels.push(default_dir.clone());
        }
    }

    if let Some(dirs) = custom_dirs {
        for raw in dirs {
            let trimmed = raw.trim();
            if trimmed.is_empty() {
                continue;
            }
            let p = PathBuf::from(trimmed);
            if p.exists() && p.is_dir() && !target_dirs.contains(&p) {
                target_dirs.push(p);
                scanned_labels.push(trimmed.to_string());
            }
        }
    }

    let mut seen_paths = HashSet::new();
    let mut tracks = Vec::new();
    for dir in &target_dirs {
        collect_audio_files(dir, 0, &mut seen_paths, &mut tracks);
    }

    tracks.sort_by(|a, b| a.title.to_lowercase().cmp(&b.title.to_lowercase()));

    Ok(LocalScanResult {
        default_dir,
        scanned_dirs: scanned_labels,
        tracks,
    })
}
