import { afterEach, describe, expect, it } from 'vitest';
import {
  nativeHttpRequest,
  needsAudioProxy,
  setMockHttpTransport,
} from '../bridge/nativeBridge';

afterEach(() => {
  setMockHttpTransport(null);
});

describe('原生桥接契约与音频代理判定', () => {
  it('完整透传非 2xx 状态码、响应头与响应体', async () => {
    setMockHttpTransport(async (req) => ({
      status: 403,
      ok: false,
      url: req.url,
      headers: { 'x-reason': 'hotlink-blocked' },
      body: '{"error":"forbidden"}',
      isBase64: false,
    }));

    const resp = await nativeHttpRequest({
      url: 'https://api.example.com/resource',
      method: 'GET',
      headers: { Referer: 'https://example.com/' },
    });

    expect(resp.status).toBe(403);
    expect(resp.ok).toBe(false);
    expect(resp.headers['x-reason']).toBe('hotlink-blocked');
    expect(resp.body).toBe('{"error":"forbidden"}');
  });

  it('准确判定需要本地音频中继的 http 明文流与防盗链流，并放行本地回环流', () => {
    expect(needsAudioProxy('http://stream.example.com/live.mp3')).toBe(true);
    expect(
      needsAudioProxy('https://cdn.example.com/track.m4a', {
        Referer: 'https://music.example.com/',
      })
    ).toBe(true);
    expect(needsAudioProxy('https://cdn.example.com/open.mp3')).toBe(false);
    expect(needsAudioProxy('http://127.0.0.1:54321/local/token123')).toBe(false);
    expect(needsAudioProxy('http://localhost:1420/stream/abc')).toBe(false);
  });
});
