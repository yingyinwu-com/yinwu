use std::collections::HashMap;
use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Instant;

use axum::body::Body;
use axum::extract::{Path, Query, State};
use axum::http::{header, HeaderMap, HeaderName, HeaderValue, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::any;
use axum::Router;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use futures_util::TryStreamExt;
use reqwest::{redirect, Client};
use serde::{Deserialize, Serialize};
use tauri::State as TauriState;
use tokio::io::{AsyncReadExt, AsyncSeekExt};
use tokio::net::TcpListener;
use tokio::sync::{Mutex, RwLock};
use tokio_util::io::ReaderStream;
use url::Url;
use uuid::Uuid;

use crate::security::validate_outbound_url;

const MAX_REGISTERED_STREAMS: usize = 160;
const MAX_REDIRECTS: usize = 6;

#[derive(Clone, Debug)]
struct StreamEntry {
    upstream_url: String,
    headers: HashMap<String, String>,
    created_at: Instant,
}

#[derive(Default)]
struct ProxyRegistry {
    entries: HashMap<String, StreamEntry>,
    local_files: HashMap<String, PathBuf>,
}

impl ProxyRegistry {
    fn insert(&mut self, token: String, entry: StreamEntry) {
        if self.entries.len() >= MAX_REGISTERED_STREAMS {
            if let Some(oldest_key) = self
                .entries
                .iter()
                .min_by_key(|(_, v)| v.created_at)
                .map(|(k, _)| k.clone())
            {
                self.entries.remove(&oldest_key);
            }
        }
        self.entries.insert(token, entry);
    }

    fn insert_local(&mut self, token: String, path: PathBuf) {
        if self.local_files.len() >= MAX_REGISTERED_STREAMS {
            if let Some(any_key) = self.local_files.keys().next().cloned() {
                self.local_files.remove(&any_key);
            }
        }
        self.local_files.insert(token, path);
    }
}

#[derive(Clone)]
struct ProxyServerCtx {
    client: Client,
    registry: Arc<RwLock<ProxyRegistry>>,
}

/// Manages the lazy-started 127.0.0.1 ephemeral audio relay server.
pub struct AudioProxyState {
    port: Mutex<Option<u16>>,
    registry: Arc<RwLock<ProxyRegistry>>,
    client: Client,
}

impl AudioProxyState {
    pub fn new() -> Self {
        let client = Client::builder()
            .use_rustls_tls()
            .redirect(redirect::Policy::none())
            .connect_timeout(std::time::Duration::from_secs(10))
            .build()
            .expect("Failed to initialize audio proxy HTTP client");

        Self {
            port: Mutex::new(None),
            registry: Arc::new(RwLock::new(ProxyRegistry::default())),
            client,
        }
    }

    async fn ensure_running(&self) -> Result<u16, String> {
        let mut guard = self.port.lock().await;
        if let Some(p) = *guard {
            return Ok(p);
        }

        let addr: SocketAddr = "127.0.0.1:0"
            .parse()
            .map_err(|e| format!("绑定地址解析失败: {e}"))?;
        let listener = TcpListener::bind(addr)
            .await
            .map_err(|e| format!("本地音频中继服务启动失败: {e}"))?;
        let actual_port = listener
            .local_addr()
            .map_err(|e| format!("读取本地服务端口失败: {e}"))?
            .port();

        let ctx = ProxyServerCtx {
            client: self.client.clone(),
            registry: self.registry.clone(),
        };

        let app = Router::new()
            .route("/stream/:token", any(handle_stream))
            .route("/segment/:token", any(handle_segment))
            .route("/local/:token", any(handle_local_file))
            .with_state(ctx);

        tokio::spawn(async move {
            if let Err(err) = axum::serve(listener, app).await {
                eprintln!("Audio proxy server exited: {err}");
            }
        });

        *guard = Some(actual_port);
        Ok(actual_port)
    }
}

impl Default for AudioProxyState {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterAudioStreamRequest {
    pub url: String,
    pub headers: Option<HashMap<String, String>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioProxyRegistration {
    pub proxy_url: String,
    pub token: String,
    pub port: u16,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioProxyInfo {
    pub running: bool,
    pub port: Option<u16>,
    pub active_streams: usize,
}

#[derive(Debug, Deserialize)]
struct SegmentQuery {
    url: String,
}

/// Register a remote audio/HLS stream URL and its required anti-hotlink headers
/// (`Referer`, `User-Agent`, `Cookie`) and return a local `http://127.0.0.1:<port>/stream/<token>` URL.
#[tauri::command]
pub async fn register_audio_stream(
    state: TauriState<'_, AudioProxyState>,
    req: RegisterAudioStreamRequest,
) -> Result<AudioProxyRegistration, String> {
    let validated = validate_outbound_url(&req.url)?;
    let port = state.ensure_running().await?;
    let token = Uuid::new_v4().simple().to_string();

    let entry = StreamEntry {
        upstream_url: validated.to_string(),
        headers: req.headers.unwrap_or_default(),
        created_at: Instant::now(),
    };

    {
        let mut reg = state.registry.write().await;
        reg.insert(token.clone(), entry);
    }

    Ok(AudioProxyRegistration {
        proxy_url: format!("http://127.0.0.1:{port}/stream/{token}"),
        token,
        port,
    })
}

#[tauri::command]
pub async fn register_local_audio_file(
    state: TauriState<'_, AudioProxyState>,
    path: String,
) -> Result<AudioProxyRegistration, String> {
    let file_path = PathBuf::from(path.trim());
    if !file_path.exists() || !file_path.is_file() {
        return Err("本地音频文件不存在或已被移动".to_string());
    }
    let port = state.ensure_running().await?;
    let token = Uuid::new_v4().simple().to_string();

    {
        let mut reg = state.registry.write().await;
        reg.insert_local(token.clone(), file_path);
    }

    Ok(AudioProxyRegistration {
        proxy_url: format!("http://127.0.0.1:{port}/local/{token}"),
        token,
        port,
    })
}

#[tauri::command]
pub async fn get_audio_proxy_info(
    state: TauriState<'_, AudioProxyState>,
) -> Result<AudioProxyInfo, String> {
    let port = *state.port.lock().await;
    let count = state.registry.read().await.entries.len();
    Ok(AudioProxyInfo {
        running: port.is_some(),
        port,
        active_streams: count,
    })
}

fn apply_cors_headers(headers: &mut HeaderMap) {
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_ORIGIN,
        HeaderValue::from_static("*"),
    );
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_METHODS,
        HeaderValue::from_static("GET, HEAD, OPTIONS"),
    );
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_HEADERS,
        HeaderValue::from_static("Range, If-Range, Content-Type"),
    );
    headers.insert(
        header::ACCESS_CONTROL_EXPOSE_HEADERS,
        HeaderValue::from_static("Content-Length, Content-Range, Accept-Ranges, Content-Type"),
    );
}

fn cors_preflight_response() -> Response {
    let mut resp = Response::new(Body::empty());
    *resp.status_mut() = StatusCode::NO_CONTENT;
    apply_cors_headers(resp.headers_mut());
    resp
}

fn text_error_response(status: StatusCode, msg: &str) -> Response {
    let mut resp = (status, msg.to_string()).into_response();
    apply_cors_headers(resp.headers_mut());
    resp
}

async fn handle_stream(
    State(ctx): State<ProxyServerCtx>,
    Path(token): Path<String>,
    method: Method,
    req_headers: HeaderMap,
) -> Response {
    if method == Method::OPTIONS {
        return cors_preflight_response();
    }
    if method != Method::GET && method != Method::HEAD {
        return text_error_response(StatusCode::METHOD_NOT_ALLOWED, "Method not allowed");
    }

    let entry = {
        let reg = ctx.registry.read().await;
        reg.entries.get(&token).cloned()
    };

    let Some(entry) = entry else {
        return text_error_response(StatusCode::NOT_FOUND, "Stream token not found");
    };

    forward_upstream(&ctx.client, &token, &entry.upstream_url, &entry.headers, &method, &req_headers).await
}

async fn handle_segment(
    State(ctx): State<ProxyServerCtx>,
    Path(token): Path<String>,
    Query(query): Query<SegmentQuery>,
    method: Method,
    req_headers: HeaderMap,
) -> Response {
    if method == Method::OPTIONS {
        return cors_preflight_response();
    }
    if method != Method::GET && method != Method::HEAD {
        return text_error_response(StatusCode::METHOD_NOT_ALLOWED, "Method not allowed");
    }

    let entry = {
        let reg = ctx.registry.read().await;
        reg.entries.get(&token).cloned()
    };

    let Some(entry) = entry else {
        return text_error_response(StatusCode::NOT_FOUND, "Stream token not found");
    };

    let decoded_bytes = match URL_SAFE_NO_PAD.decode(query.url.as_bytes()) {
        Ok(b) => b,
        Err(_) => return text_error_response(StatusCode::BAD_REQUEST, "Invalid segment URL"),
    };
    let target_url = match String::from_utf8(decoded_bytes) {
        Ok(s) => s,
        Err(_) => return text_error_response(StatusCode::BAD_REQUEST, "Invalid UTF-8 segment URL"),
    };

    forward_upstream(&ctx.client, &token, &target_url, &entry.headers, &method, &req_headers).await
}

fn guess_audio_mime(path: &std::path::Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .as_deref()
    {
        Some("mp3") => "audio/mpeg",
        Some("flac") => "audio/flac",
        Some("wav") => "audio/wav",
        Some("m4a") | Some("aac") => "audio/mp4",
        Some("ogg") | Some("opus") => "audio/ogg",
        Some("wma") => "audio/x-ms-wma",
        _ => "application/octet-stream",
    }
}

async fn handle_local_file(
    State(ctx): State<ProxyServerCtx>,
    Path(token): Path<String>,
    method: Method,
    req_headers: HeaderMap,
) -> Response {
    if method == Method::OPTIONS {
        return cors_preflight_response();
    }
    if method != Method::GET && method != Method::HEAD {
        return text_error_response(StatusCode::METHOD_NOT_ALLOWED, "Method not allowed");
    }

    let file_path = {
        let reg = ctx.registry.read().await;
        reg.local_files.get(&token).cloned()
    };

    let Some(file_path) = file_path else {
        return text_error_response(StatusCode::NOT_FOUND, "Local audio token not found");
    };

    let mut file = match tokio::fs::File::open(&file_path).await {
        Ok(f) => f,
        Err(_) => return text_error_response(StatusCode::NOT_FOUND, "Local audio file missing"),
    };

    let total_len = match file.metadata().await {
        Ok(m) => m.len(),
        Err(_) => return text_error_response(StatusCode::INTERNAL_SERVER_ERROR, "Metadata error"),
    };

    let mime = guess_audio_mime(&file_path);
    let mut start: u64 = 0;
    let mut end: u64 = total_len.saturating_sub(1);
    let mut is_partial = false;

    if let Some(range_hdr) = req_headers.get(header::RANGE).and_then(|v| v.to_str().ok()) {
        if let Some(spec) = range_hdr.strip_prefix("bytes=") {
            if let Some((s_str, e_str)) = spec.split_once('-') {
                if let Ok(s) = s_str.trim().parse::<u64>() {
                    if s < total_len {
                        start = s;
                        if let Ok(e) = e_str.trim().parse::<u64>() {
                            end = e.min(total_len.saturating_sub(1));
                        }
                        if end >= start {
                            is_partial = true;
                        }
                    }
                }
            }
        }
    }

    let content_len = if total_len == 0 { 0 } else { end - start + 1 };
    let mut out_headers = HeaderMap::new();
    out_headers.insert(header::CONTENT_TYPE, HeaderValue::from_static(mime));
    out_headers.insert(header::ACCEPT_RANGES, HeaderValue::from_static("bytes"));
    if let Ok(cl) = HeaderValue::from_str(&content_len.to_string()) {
        out_headers.insert(header::CONTENT_LENGTH, cl);
    }
    if is_partial {
        let cr = format!("bytes {start}-{end}/{total_len}");
        if let Ok(cr_val) = HeaderValue::from_str(&cr) {
            out_headers.insert(header::CONTENT_RANGE, cr_val);
        }
    }
    apply_cors_headers(&mut out_headers);

    if method == Method::HEAD {
        let mut resp = Response::new(Body::empty());
        *resp.status_mut() = if is_partial {
            StatusCode::PARTIAL_CONTENT
        } else {
            StatusCode::OK
        };
        *resp.headers_mut() = out_headers;
        return resp;
    }

    if start > 0 && file.seek(std::io::SeekFrom::Start(start)).await.is_err() {
        return text_error_response(StatusCode::RANGE_NOT_SATISFIABLE, "Seek failed");
    }

    let limited = file.take(content_len);
    let stream = ReaderStream::new(limited);
    let mut resp = Response::new(Body::from_stream(stream));
    *resp.status_mut() = if is_partial {
        StatusCode::PARTIAL_CONTENT
    } else {
        StatusCode::OK
    };
    *resp.headers_mut() = out_headers;
    resp
}

fn rewrite_m3u8_playlist(playlist_text: &str, base_url: &Url, token: &str) -> String {
    let mut lines = Vec::new();

    for raw_line in playlist_text.lines() {
        let line = raw_line.trim_end_matches('\r');
        let trimmed = line.trim();

        if trimmed.is_empty() {
            lines.push(String::new());
            continue;
        }

        if trimmed.starts_with('#') {
            // Rewrite URI="..." inside tags such as #EXT-X-KEY or #EXT-X-MAP
            if let Some(rewritten) = rewrite_tag_uri_attribute(trimmed, base_url, token) {
                lines.push(rewritten);
            } else {
                lines.push(line.to_string());
            }
            continue;
        }

        if let Ok(resolved) = base_url.join(trimmed) {
            if validate_outbound_url(resolved.as_str()).is_ok() {
                let encoded = URL_SAFE_NO_PAD.encode(resolved.as_str().as_bytes());
                lines.push(format!("/segment/{token}?url={encoded}"));
                continue;
            }
        }
        lines.push(line.to_string());
    }

    lines.join("\n")
}

fn rewrite_tag_uri_attribute(tag_line: &str, base_url: &Url, token: &str) -> Option<String> {
    let marker = "URI=\"";
    let start = tag_line.find(marker)?;
    let value_start = start + marker.len();
    let rest = &tag_line[value_start..];
    let end_rel = rest.find('"')?;
    let raw_uri = &rest[..end_rel];

    let resolved = base_url.join(raw_uri).ok()?;
    validate_outbound_url(resolved.as_str()).ok()?;
    let encoded = URL_SAFE_NO_PAD.encode(resolved.as_str().as_bytes());
    let proxied = format!("/segment/{token}?url={encoded}");

    let mut out = String::with_capacity(tag_line.len() + proxied.len());
    out.push_str(&tag_line[..value_start]);
    out.push_str(&proxied);
    out.push_str(&rest[end_rel..]);
    Some(out)
}

async fn forward_upstream(
    client: &Client,
    token: &str,
    target_url: &str,
    custom_headers: &HashMap<String, String>,
    method: &Method,
    incoming_headers: &HeaderMap,
) -> Response {
    let mut current_url = match validate_outbound_url(target_url) {
        Ok(u) => u,
        Err(e) => return text_error_response(StatusCode::FORBIDDEN, &e),
    };

    let mut upstream_headers = HeaderMap::new();
    let mut has_ua = false;

    for (k, v) in custom_headers {
        if let (Ok(name), Ok(val)) = (
            HeaderName::from_bytes(k.trim().as_bytes()),
            HeaderValue::from_str(v),
        ) {
            if name.as_str().eq_ignore_ascii_case("user-agent") {
                has_ua = true;
            }
            upstream_headers.insert(name, val);
        }
    }

    if !has_ua {
        if let Ok(ua) = HeaderValue::from_str(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        ) {
            upstream_headers.insert(reqwest::header::USER_AGENT, ua);
        }
    }

    // Forward Range / If-Range for seeking inside <audio>
    if let Some(range) = incoming_headers.get(header::RANGE) {
        if let Ok(val) = HeaderValue::from_bytes(range.as_bytes()) {
            upstream_headers.insert(reqwest::header::RANGE, val);
        }
    }
    if let Some(if_range) = incoming_headers.get(header::IF_RANGE) {
        if let Ok(val) = HeaderValue::from_bytes(if_range.as_bytes()) {
            upstream_headers.insert(reqwest::header::IF_RANGE, val);
        }
    }

    let reqwest_method = if *method == Method::HEAD {
        reqwest::Method::HEAD
    } else {
        reqwest::Method::GET
    };

    let mut redirects = 0usize;
    let resp = loop {
        let res = client
            .request(reqwest_method.clone(), current_url.clone())
            .headers(upstream_headers.clone())
            .send()
            .await;

        let resp = match res {
            Ok(r) => r,
            Err(e) => {
                return text_error_response(
                    StatusCode::BAD_GATEWAY,
                    &format!("Upstream fetch failed: {e}"),
                );
            }
        };

        if resp.status().is_redirection() && redirects < MAX_REDIRECTS {
            if let Some(loc) = resp.headers().get(reqwest::header::LOCATION) {
                if let Ok(loc_str) = loc.to_str() {
                    if let Ok(next_url) = current_url.join(loc_str) {
                        if validate_outbound_url(next_url.as_str()).is_ok() {
                            if next_url.host_str() != current_url.host_str() {
                                upstream_headers.remove(reqwest::header::COOKIE);
                            }
                            current_url = next_url;
                            redirects += 1;
                            continue;
                        }
                    }
                }
            }
        }
        break resp;
    };

    let status = StatusCode::from_u16(resp.status().as_u16()).unwrap_or(StatusCode::OK);
    let final_url = resp.url().clone();
    let content_type = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_ascii_lowercase();

    let is_hls_playlist = *method == Method::GET
        && (content_type.contains("mpegurl")
            || final_url.path().to_ascii_lowercase().ends_with(".m3u8"));

    if is_hls_playlist {
        match resp.text().await {
            Ok(playlist_text) => {
                let rewritten = rewrite_m3u8_playlist(&playlist_text, &final_url, token);
                let mut response = Response::new(Body::from(rewritten));
                *response.status_mut() = status;
                response.headers_mut().insert(
                    header::CONTENT_TYPE,
                    HeaderValue::from_static("application/vnd.apple.mpegurl; charset=utf-8"),
                );
                apply_cors_headers(response.headers_mut());
                return response;
            }
            Err(e) => {
                return text_error_response(
                    StatusCode::BAD_GATEWAY,
                    &format!("Failed to read HLS playlist: {e}"),
                );
            }
        }
    }

    let mut out_headers = HeaderMap::new();
    for header_key in [
        reqwest::header::CONTENT_TYPE,
        reqwest::header::CONTENT_LENGTH,
        reqwest::header::CONTENT_RANGE,
        reqwest::header::ACCEPT_RANGES,
        reqwest::header::ETAG,
        reqwest::header::LAST_MODIFIED,
    ] {
        if let Some(val) = resp.headers().get(&header_key) {
            if let (Ok(name), Ok(hval)) = (
                HeaderName::from_bytes(header_key.as_str().as_bytes()),
                HeaderValue::from_bytes(val.as_bytes()),
            ) {
                out_headers.insert(name, hval);
            }
        }
    }

    if !out_headers.contains_key(header::ACCEPT_RANGES) {
        out_headers.insert(header::ACCEPT_RANGES, HeaderValue::from_static("bytes"));
    }
    apply_cors_headers(&mut out_headers);

    if *method == Method::HEAD {
        let mut response = Response::new(Body::empty());
        *response.status_mut() = status;
        *response.headers_mut() = out_headers;
        return response;
    }

    let byte_stream = resp
        .bytes_stream()
        .map_err(|err| std::io::Error::new(std::io::ErrorKind::Other, err));
    let body = Body::from_stream(byte_stream);

    let mut response = Response::new(body);
    *response.status_mut() = status;
    *response.headers_mut() = out_headers;
    response
}
