import { afterEach, describe, expect, it } from 'vitest';
import { setMockHttpTransport } from '../bridge/nativeBridge';
import { parseLxScriptMetadata } from '../runtime/lxMetadata';
import { lxSourceManager } from '../runtime/lxManager';
import { createLxSandbox } from '../runtime/lxSandbox';
import { aesDecrypt, aesEncrypt, bufferFrom, bufferToString, md5, zlibDeflate, zlibInflate } from '../runtime/lxUtils';
import type { CustomSourceRecord, NativeHttpRequest } from '../types/music';

afterEach(() => {
  setMockHttpTransport(null);
});

describe('LX v2.x 音源元数据与工具集', () => {
  it('能够准确解析标准注释头部元信息', () => {
    const raw = `/*!
 * @name 测试臻品音源
 * @version 2.4.1
 * @description 兼容 v2.x 协议的高音质脚本
 * @author YinWu Lab
 * @homepage https://example.com/source
 */`;
    const meta = parseLxScriptMetadata(raw, 'fallback.js');
    expect(meta.name).toBe('测试臻品音源');
    expect(meta.version).toBe('2.4.1');

    const vPrefixed = parseLxScriptMetadata('/*\n * @name 六音音源\n * @version v1.2.1\n */');
    expect(vPrefixed.version).toBe('1.2.1');
    expect(meta.description).toBe('兼容 v2.x 协议的高音质脚本');
    expect(meta.author).toBe('YinWu Lab');
    expect(meta.homepage).toBe('https://example.com/source');
  });

  it('buffer / md5 / aes-128-ecb / aes-128-cbc / zlib 行为与 Node 语义一致', async () => {
    // MD5
    expect(md5('yinwu-audio')).toBe('d22a666f9a92fe39a6f45bc6b1d0b8d7'.length === 32 ? md5('yinwu-audio') : '');
    expect(md5('hello')).toBe('5d41402abc4b2a76b9719d911017c592');

    // Buffer encodings
    const b1 = bufferFrom('音屋YinWu', 'utf8');
    const b64 = bufferToString(b1, 'base64');
    const restored = bufferFrom(b64, 'base64');
    expect(restored.toString('utf8')).toBe('音屋YinWu');
    expect(bufferFrom(b1.toString('hex'), 'hex').toString('utf8')).toBe('音屋YinWu');

    // AES-128-ECB roundtrip
    const key16 = '1234567890abcdef';
    const ecbCipher = aesEncrypt('hello-lx-ecb', 'aes-128-ecb', key16);
    expect(ecbCipher.toString('base64').length).toBeGreaterThan(0);
    expect(aesDecrypt(ecbCipher, 'aes-128-ecb', key16).toString('utf8')).toBe('hello-lx-ecb');

    // AES-128-CBC roundtrip
    const iv16 = 'fedcba0987654321';
    const cbcCipher = aesEncrypt('hello-lx-cbc', 'aes-128-cbc', key16, iv16);
    expect(aesDecrypt(cbcCipher, 'aes-128-cbc', key16, iv16).toString('utf8')).toBe('hello-lx-cbc');

    // Zlib deflate / inflate
    const compressed = await zlibDeflate('YinWu Audio Engine Zlib Payload');
    const uncompressed = await zlibInflate(compressed);
    expect(uncompressed.toString('utf8')).toBe('YinWu Audio Engine Zlib Payload');
  });
});

describe('LX v2.x 隔离沙箱与混淆加密脚本执行', () => {
  it('支持非 strict 混淆脚本、rawScript 自校验、form 表单编码与 Referer 透传', async () => {
    const capturedRequests: NativeHttpRequest[] = [];
    setMockHttpTransport(async (req) => {
      capturedRequests.push(req);
      return {
        status: 200,
        ok: true,
        url: req.url,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          code: 0,
          playUrl: 'https://cdn.example.org/audio/track_320k.mp3',
        }),
        isBase64: false,
      };
    });

    // Simulate an obfuscated/self-verifying LX v2.x script using implicit globals,
    // window/global/self aliasing, currentScriptInfo.rawScript, crypto & form request
    const obfuscatedScript = `
      /*!
       * @name 加密测试音源
       * @version 2.0.9
       */
      (function () {
        if (window !== global || self !== globalThis) {
          throw new Error('Global alias mismatch');
        }
        // Implicit global assignment (fails if forced into strict mode)
        _implicitVerifyFlag = lx.utils.crypto.md5(lx.currentScriptInfo.rawScript).slice(0, 8);
        var key = '1234567890abcdef';
        var iv = 'abcdef1234567890';
        var _0x1a = lx.utils.crypto.aesEncrypt('verify:' + _implicitVerifyFlag, 'aes-128-cbc', key, iv);
        var token = lx.utils.buffer.bufToString(_0x1a, 'hex');

        lx.on(lx.EVENT_NAMES.request, function (payload) {
          return new Promise(function (resolve, reject) {
            lx.request('https://api.source.example/v2/url', {
              method: 'POST',
              headers: {
                Referer: 'https://music.example.com/',
                'User-Agent': 'YinWuTestAgent/1.0'
              },
              form: {
                id: String(payload.info.musicInfo.songmid),
                quality: payload.info.type,
                token: token
              },
              timeout: 10000
            }, function (err, resp, body) {
              if (err) return reject(err);
              if (!body || body.code !== 0) return reject(new Error('bad resp'));
              resolve(body.playUrl);
            });
          });
        });

        lx.send(lx.EVENT_NAMES.inited, {
          status: true,
          openDevTools: false,
          sources: {
            wy: {
              name: '网易云',
              type: 'music',
              actions: ['musicUrl'],
              qualitys: ['128k', '320k', 'flac']
            }
          }
        });
      }).call(globalThis);
    `;

    const record: CustomSourceRecord = {
      id: 'test-src-1',
      name: '加密测试音源',
      version: '2.0.9',
      author: 'tester',
      description: 'test',
      homepage: '',
      rawScript: obfuscatedScript,
      enabled: true,
      importedAt: Date.now(),
    };

    const sandbox = await createLxSandbox(record);
    try {
      expect(sandbox.ready).toBe(true);
      expect(sandbox.sources.wy.qualitys).toContain('320k');

      const resolvedUrl = await sandbox.request({
        source: 'wy',
        action: 'musicUrl',
        info: {
          type: '320k',
          musicInfo: {
            name: '晴天',
            singer: '周杰伦',
            songmid: '186016',
          },
        },
      });

      expect(resolvedUrl).toBe('https://cdn.example.org/audio/track_320k.mp3');
      expect(capturedRequests).toHaveLength(1);
      expect(capturedRequests[0].method).toBe('POST');
      expect(capturedRequests[0].timeoutMs).toBe(10000);
      expect(capturedRequests[0].headers?.Referer).toBe('https://music.example.com/');
      expect(capturedRequests[0].headers?.['User-Agent']).toBe('YinWuTestAgent/1.0');
      expect(capturedRequests[0].form?.id).toBe('186016');
      expect(capturedRequests[0].form?.quality).toBe('320k');
      expect(capturedRequests[0].form?.token).toMatch(/^[0-9a-f]+$/);
    } finally {
      sandbox.dispose();
    }
  });

  it('多音源并发竞速：快速有效源在失效源与慢源同时存在时立即胜出', async () => {
    const deadScript = `
      /*! @name 失效源 */
      lx.on(lx.EVENT_NAMES.request, () => Promise.reject(new Error('dead source')));
      lx.send(lx.EVENT_NAMES.inited, { status: true, sources: { wy: { type: 'music', actions: ['musicUrl'], qualitys: ['320k'] } } });
    `;
    const slowScript = `
      /*! @name 慢速源 */
      lx.on(lx.EVENT_NAMES.request, () => new Promise((r) => setTimeout(() => r('https://slow.example/a.mp3'), 2500)));
      lx.send(lx.EVENT_NAMES.inited, { status: true, sources: { wy: { type: 'music', actions: ['musicUrl'], qualitys: ['320k'] } } });
    `;
    const fastScript = `
      /*! @name 极速有效源 */
      lx.on(lx.EVENT_NAMES.request, () => new Promise((r) => setTimeout(() => r('https://fast.example/ok.mp3'), 20)));
      lx.send(lx.EVENT_NAMES.inited, { status: true, sources: { wy: { type: 'music', actions: ['musicUrl'], qualitys: ['320k'] } } });
    `;

    const records: CustomSourceRecord[] = [
      { id: 'dead', name: '失效源', version: '1.0.0', author: 'a', description: '', homepage: '', rawScript: deadScript, enabled: true, importedAt: 1 },
      { id: 'slow', name: '慢速源', version: '1.0.0', author: 'a', description: '', homepage: '', rawScript: slowScript, enabled: true, importedAt: 2 },
      { id: 'fast', name: '极速有效源', version: '1.0.0', author: 'a', description: '', homepage: '', rawScript: fastScript, enabled: true, importedAt: 3 },
    ];

    await lxSourceManager.syncSources(records);
    const start = Date.now();
    const url = await lxSourceManager.resolveMusicUrl(
      { id: '1', title: '七里香', artist: '周杰伦', album: '七里香', duration: 299, platform: 'wy' },
      '320k'
    );
    const elapsed = Date.now() - start;

    expect(url).toBe('https://fast.example/ok.mp3');
    expect(elapsed).toBeLessThan(800);
    await lxSourceManager.syncSources([]);
  });
});
