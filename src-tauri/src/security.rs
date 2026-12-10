use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};
use url::Url;

/// Check whether an IPv4 address belongs to loopback, private, link-local,
/// shared CGNAT, documentation, or multicast ranges that must not be reached
/// via outbound music/HTTP requests (SSRF protection).
fn is_restricted_ipv4(ip: Ipv4Addr) -> bool {
    let octets = ip.octets();
    // 0.0.0.0/8 (unspecified / current network)
    if octets[0] == 0 {
        return true;
    }
    // 10.0.0.0/8 (RFC1918)
    if octets[0] == 10 {
        return true;
    }
    // 100.64.0.0/10 (RFC6598 CGNAT)
    if octets[0] == 100 && (octets[1] & 0b1100_0000) == 64 {
        return true;
    }
    // 127.0.0.0/8 (loopback)
    if ip.is_loopback() {
        return true;
    }
    // 169.254.0.0/16 (link-local & cloud metadata 169.254.169.254)
    if ip.is_link_local() {
        return true;
    }
    // 172.16.0.0/12 (RFC1918)
    if octets[0] == 172 && (16..=31).contains(&octets[1]) {
        return true;
    }
    // 192.0.0.0/24 & 192.0.2.0/24
    if octets[0] == 192 && octets[1] == 0 && (octets[2] == 0 || octets[2] == 2) {
        return true;
    }
    // 192.168.0.0/16 (RFC1918)
    if octets[0] == 192 && octets[1] == 168 {
        return true;
    }
    // 198.18.0.0/15 (benchmarking)
    if octets[0] == 198 && (octets[1] == 18 || octets[1] == 19) {
        return true;
    }
    // 224.0.0.0/4 (multicast) & 240.0.0.0/4 (reserved / broadcast)
    if ip.is_multicast() || ip.is_broadcast() || octets[0] >= 240 {
        return true;
    }
    false
}

/// Check whether an IPv6 address belongs to loopback, ULA, link-local,
/// multicast, or an IPv4-mapped restricted address.
fn is_restricted_ipv6(ip: Ipv6Addr) -> bool {
    if ip.is_loopback() || ip.is_unspecified() || ip.is_multicast() {
        return true;
    }
    if let Some(mapped_v4) = ip.to_ipv4_mapped() {
        return is_restricted_ipv4(mapped_v4);
    }
    let segments = ip.segments();
    // fc00::/7 (Unique Local Addresses)
    if (segments[0] & 0xfe00) == 0xfc00 {
        return true;
    }
    // fe80::/10 (Link-Local)
    if (segments[0] & 0xffc0) == 0xfe80 {
        return true;
    }
    false
}

/// Validate an outbound URL before dispatching via `reqwest` or `audio_proxy`.
/// Only public `http://` and `https://` targets without embedded credentials
/// are permitted.
pub fn validate_outbound_url(raw_url: &str) -> Result<Url, String> {
    let trimmed = raw_url.trim();
    if trimmed.is_empty() {
        return Err("请求地址不能为空".to_string());
    }

    let parsed = Url::parse(trimmed).map_err(|e| format!("无效的网络地址: {e}"))?;

    match parsed.scheme() {
        "http" | "https" => {}
        other => return Err(format!("不支持的协议类型: {other}，仅支持 http/https")),
    }

    if !parsed.username().is_empty() || parsed.password().is_some() {
        return Err("不允许在请求地址中包含认证凭据".to_string());
    }

    let host = parsed
        .host_str()
        .ok_or_else(|| "请求地址缺少有效主机名".to_string())?;
    let host_lower = host.trim_end_matches('.').to_ascii_lowercase();

    if host_lower.is_empty()
        || host_lower == "localhost"
        || host_lower.ends_with(".localhost")
        || host_lower.ends_with(".local")
        || host_lower.ends_with(".internal")
        || host_lower == "metadata.google.internal"
    {
        return Err(format!("安全策略已拦截受限内网域名: {host}"));
    }

    // Strip IPv6 brackets when parsing literal IP hosts
    let bare_host = host_lower
        .strip_prefix('[')
        .and_then(|s| s.strip_suffix(']'))
        .unwrap_or(&host_lower);

    if let Ok(ip) = bare_host.parse::<IpAddr>() {
        let blocked = match ip {
            IpAddr::V4(v4) => is_restricted_ipv4(v4),
            IpAddr::V6(v6) => is_restricted_ipv6(v6),
        };
        if blocked {
            return Err(format!("安全策略已拦截受限 IP 地址: {bare_host}"));
        }
    }

    Ok(parsed)
}

#[cfg(test)]
mod tests {
    use super::validate_outbound_url;

    #[test]
    fn allows_public_http_and_https() {
        assert!(validate_outbound_url("https://api.audius.co/v1/tracks/trending").is_ok());
        assert!(validate_outbound_url("http://music.163.com/song/media/outer/url?id=1").is_ok());
    }

    #[test]
    fn blocks_non_http_and_private_targets() {
        assert!(validate_outbound_url("file:///etc/passwd").is_err());
        assert!(validate_outbound_url("ftp://example.com/a.mp3").is_err());
        assert!(validate_outbound_url("http://127.0.0.1:8080/secret").is_err());
        assert!(validate_outbound_url("http://localhost:3000/").is_err());
        assert!(validate_outbound_url("http://192.168.1.1/admin").is_err());
        assert!(validate_outbound_url("http://10.0.0.8/api").is_err());
        assert!(validate_outbound_url("http://169.254.169.254/latest/meta-data/").is_err());
        assert!(validate_outbound_url("http://[::1]:8080/").is_err());
        assert!(validate_outbound_url("https://user:pass@example.com/").is_err());
    }
}
