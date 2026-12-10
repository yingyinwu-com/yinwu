use std::collections::HashMap;
use std::time::Duration;

use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine;
use reqwest::header::{HeaderMap, HeaderName, HeaderValue, CONTENT_TYPE};
use reqwest::{redirect, Client, Method};
use serde::{Deserialize, Serialize};
use tauri::State;

use crate::security::validate_outbound_url;

const DEFAULT_TIMEOUT_MS: u64 = 10_000;
const MAX_TIMEOUT_MS: u64 = 60_000;
const MAX_REDIRECTS: usize = 8;

/// Shared HTTP client wrapper managed in Tauri state.
pub struct HttpClientState {
    pub client: Client,
}

impl HttpClientState {
    pub fn new() -> Self {
        // Custom redirect policy disables automatic blind redirects so every hop
        // can be validated against SSRF rules manually.
        let client = Client::builder()
            .use_rustls_tls()
            .redirect(redirect::Policy::none())
            .connect_timeout(Duration::from_secs(15))
            .pool_idle_timeout(Duration::from_secs(30))
            .build()
            .expect("Failed to initialize reqwest HTTP client");

        Self { client }
    }
}

impl Default for HttpClientState {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeHttpRequest {
    pub url: String,
    pub method: Option<String>,
    pub headers: Option<HashMap<String, String>>,
    pub body: Option<String>,
    pub json: Option<serde_json::Value>,
    pub form: Option<HashMap<String, String>>,
    pub timeout_ms: Option<u64>,
    pub response_type: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeHttpResponse {
    pub status: u16,
    pub ok: bool,
    pub url: String,
    pub headers: HashMap<String, String>,
    pub body: String,
    pub is_base64: bool,
}

fn build_header_map(headers_opt: Option<&HashMap<String, String>>) -> HeaderMap {
    let mut header_map = HeaderMap::new();
    let mut has_ua = false;

    if let Some(map) = headers_opt {
        for (raw_key, raw_val) in map {
            if let (Ok(name), Ok(val)) = (
                HeaderName::from_bytes(raw_key.trim().as_bytes()),
                HeaderValue::from_str(raw_val),
            ) {
                if name.as_str().eq_ignore_ascii_case("user-agent") {
                    has_ua = true;
                }
                header_map.insert(name, val);
            }
        }
    }

    if !has_ua {
        if let Ok(default_ua) = HeaderValue::from_str(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        ) {
            header_map.insert(reqwest::header::USER_AGENT, default_ua);
        }
    }

    header_map
}

fn encode_form_body(form: &HashMap<String, String>) -> String {
    let mut serializer = url::form_urlencoded::Serializer::new(String::new());
    for (k, v) in form {
        serializer.append_pair(k, v);
    }
    serializer.finish()
}

/// Dispatch an HTTP/HTTPS request natively via Rust `reqwest` with SSRF checks,
/// manual hop-validated redirects, form/JSON encoding, custom headers, and
/// complete status/header passthrough.
#[tauri::command]
pub async fn native_http_request(
    state: State<'_, HttpClientState>,
    req: NativeHttpRequest,
) -> Result<NativeHttpResponse, String> {
    let mut current_url = validate_outbound_url(&req.url)?;
    let initial_method = req
        .method
        .as_deref()
        .unwrap_or("GET")
        .trim()
        .to_ascii_uppercase();
    let mut method = Method::from_bytes(initial_method.as_bytes())
        .map_err(|_| format!("不支持的请求方法: {initial_method}"))?;

    let timeout_ms = req
        .timeout_ms
        .unwrap_or(DEFAULT_TIMEOUT_MS)
        .clamp(1_000, MAX_TIMEOUT_MS);
    let timeout = Duration::from_millis(timeout_ms);

    let mut base_headers = build_header_map(req.headers.as_ref());

    // Prepare optional request body
    let body_bytes: Option<Vec<u8>> = if let Some(form) = &req.form {
        if !base_headers.contains_key(CONTENT_TYPE) {
            base_headers.insert(
                CONTENT_TYPE,
                HeaderValue::from_static("application/x-www-form-urlencoded; charset=utf-8"),
            );
        }
        Some(encode_form_body(form).into_bytes())
    } else if let Some(json_val) = &req.json {
        if !base_headers.contains_key(CONTENT_TYPE) {
            base_headers.insert(
                CONTENT_TYPE,
                HeaderValue::from_static("application/json; charset=utf-8"),
            );
        }
        let serialized =
            serde_json::to_vec(json_val).map_err(|e| format!("JSON 序列化失败: {e}"))?;
        Some(serialized)
    } else {
        req.body.as_ref().map(|b| b.as_bytes().to_vec())
    };

    let mut current_body = body_bytes;
    let mut redirects = 0usize;

    let response = loop {
        let mut builder = state
            .client
            .request(method.clone(), current_url.clone())
            .headers(base_headers.clone())
            .timeout(timeout);

        if let Some(ref bytes) = current_body {
            if method != Method::GET && method != Method::HEAD {
                builder = builder.body(bytes.clone());
            }
        }

        let resp = builder.send().await.map_err(|e| {
            let mut detail = e.to_string();
            if e.is_timeout() {
                detail = "请求超时，请检查网络连接或稍后重试".to_string();
            } else if e.is_connect() {
                detail = format!("无法连接到目标服务器（请检查网络或代理设置）: {e}");
            }
            format!("网络请求失败: {detail}")
        })?;

        let status = resp.status();
        if status.is_redirection() && redirects < MAX_REDIRECTS {
            if let Some(loc) = resp.headers().get(reqwest::header::LOCATION) {
                if let Ok(loc_str) = loc.to_str() {
                    let next_url = current_url
                        .join(loc_str)
                        .map_err(|e| format!("重定向地址解析失败: {e}"))?;
                    let validated_next = validate_outbound_url(next_url.as_str())?;

                    // 301/302/303 downgrade non-GET/HEAD to GET
                    if matches!(status.as_u16(), 301..=303)
                        && method != Method::GET
                        && method != Method::HEAD
                    {
                        method = Method::GET;
                        current_body = None;
                    }
                    // Strip sensitive cross-origin headers on redirect
                    if validated_next.host_str() != current_url.host_str() {
                        base_headers.remove(reqwest::header::COOKIE);
                        base_headers.remove(reqwest::header::AUTHORIZATION);
                    }
                    current_url = validated_next;
                    redirects += 1;
                    continue;
                }
            }
        }

        break resp;
    };

    let status_code = response.status().as_u16();
    let is_ok = response.status().is_success();
    let final_url = response.url().to_string();

    let mut resp_headers = HashMap::new();
    for (name, value) in response.headers() {
        let key = name.as_str().to_ascii_lowercase();
        let val = String::from_utf8_lossy(value.as_bytes()).to_string();
        resp_headers
            .entry(key)
            .and_modify(|existing: &mut String| {
                existing.push_str(", ");
                existing.push_str(&val);
            })
            .or_insert(val);
    }

    let raw_bytes = response
        .bytes()
        .await
        .map_err(|e| format!("读取响应数据失败: {e}"))?;

    let wants_binary = req
        .response_type
        .as_deref()
        .map(|s| s.eq_ignore_ascii_case("base64") || s.eq_ignore_ascii_case("arraybuffer"))
        .unwrap_or(false);

    let (body_str, is_base64) = if wants_binary {
        (BASE64_STANDARD.encode(&raw_bytes), true)
    } else {
        (String::from_utf8_lossy(&raw_bytes).to_string(), false)
    };

    Ok(NativeHttpResponse {
        status: status_code,
        ok: is_ok,
        url: final_url,
        headers: resp_headers,
        body: body_str,
        is_base64,
    })
}
