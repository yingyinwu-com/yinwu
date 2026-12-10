import { nativeHttpRequest } from '../bridge/nativeBridge';
import type {
  AudioQuality,
  CustomSourceRecord,
  CustomSourceRuntimeState,
  PlatformId,
  Track,
} from '../types/music';
import { parseLxScriptMetadata } from './lxMetadata';
import { createLxSandbox, type LxSandboxInstance } from './lxSandbox';

const QUALITY_FALLBACK_ORDER: AudioQuality[] = ['flac24bit', 'flac', '320k', '128k'];
const SINGLE_SOURCE_REQUEST_TIMEOUT_MS = 12000;

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function extractPlayableUrl(res: unknown): string | null {
  if (typeof res === 'string') {
    const clean = res.trim();
    if (/^https?:\/\//i.test(clean)) return clean;
    return null;
  }
  if (res && typeof res === 'object' && 'url' in res) {
    const raw = (res as { url?: unknown }).url;
    if (typeof raw === 'string') {
      const clean = raw.trim();
      if (/^https?:\/\//i.test(clean)) return clean;
    }
  }
  return null;
}

class LxSourceManager {
  private sandboxes = new Map<string, LxSandboxInstance>();
  private orderedIds: string[] = [];
  private runtimeStates = new Map<string, CustomSourceRuntimeState>();
  private healthScores = new Map<string, number>();

  async syncSources(records: CustomSourceRecord[]): Promise<Record<string, CustomSourceRuntimeState>> {
    this.orderedIds = records.map((r) => r.id);

    const enabledIds = new Set(records.filter((r) => r.enabled).map((r) => r.id));
    for (const [id, sandbox] of this.sandboxes.entries()) {
      if (!enabledIds.has(id)) {
        sandbox.dispose();
        this.sandboxes.delete(id);
      }
    }

    for (const record of records) {
      if (!record.enabled) {
        this.runtimeStates.set(record.id, {
          id: record.id,
          ready: false,
          sources: {},
        });
        continue;
      }

      const existing = this.sandboxes.get(record.id);
      if (existing && existing.rawScript === record.rawScript && existing.ready) {
        continue;
      }

      if (existing) {
        existing.dispose();
        this.sandboxes.delete(record.id);
      }

      try {
        const sandbox = await createLxSandbox(record);
        this.sandboxes.set(record.id, sandbox);
        this.runtimeStates.set(record.id, {
          id: record.id,
          ready: true,
          sources: sandbox.sources,
          updateAlert: sandbox.updateAlert,
        });
      } catch (err) {
        this.runtimeStates.set(record.id, {
          id: record.id,
          ready: false,
          error: err instanceof Error ? err.message : String(err),
          sources: {},
        });
      }
    }

    const validIds = new Set(records.map((r) => r.id));
    for (const id of this.runtimeStates.keys()) {
      if (!validIds.has(id)) {
        this.runtimeStates.delete(id);
        this.healthScores.delete(id);
      }
    }

    return this.getRuntimeStates();
  }

  getRuntimeStates(): Record<string, CustomSourceRuntimeState> {
    const out: Record<string, CustomSourceRuntimeState> = {};
    for (const [id, st] of this.runtimeStates.entries()) {
      out[id] = st;
    }
    return out;
  }

  hasReadySourceForPlatform(platform: PlatformId): boolean {
    for (const sandbox of this.sandboxes.values()) {
      if (sandbox.ready && sandbox.sources[platform]) {
        return true;
      }
    }
    return false;
  }

  getSupportedPlatforms(): PlatformId[] {
    const set = new Set<PlatformId>();
    for (const sandbox of this.sandboxes.values()) {
      if (!sandbox.ready) continue;
      for (const key of Object.keys(sandbox.sources)) {
        if (['wy', 'tx', 'kw', 'kg', 'mg'].includes(key)) {
          set.add(key as PlatformId);
        }
      }
    }
    return Array.from(set);
  }

  private getOrderedCandidates(platform: PlatformId): LxSandboxInstance[] {
    const list: Array<{ sb: LxSandboxInstance; orderIdx: number; score: number }> = [];
    this.orderedIds.forEach((id, idx) => {
      const sb = this.sandboxes.get(id);
      if (sb && sb.ready && sb.sources[platform]) {
        list.push({
          sb,
          orderIdx: idx,
          score: this.healthScores.get(id) ?? 0,
        });
      }
    });

    // Prefer healthy sources first while preserving user order among equal health scores
    list.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.orderIdx - b.orderIdx;
    });

    return list.map((item) => item.sb);
  }

  private async resolveFromSingleSandbox(
    sandbox: LxSandboxInstance,
    track: Track,
    preferredQuality: AudioQuality
  ): Promise<string> {
    const platformInfo = sandbox.sources[track.platform];
    const supportedQualities = platformInfo?.qualitys ?? ['128k', '320k'];
    const startIndex = QUALITY_FALLBACK_ORDER.indexOf(preferredQuality);
    const tryOrder = [
      ...QUALITY_FALLBACK_ORDER.slice(Math.max(0, startIndex)),
      ...QUALITY_FALLBACK_ORDER.slice(0, Math.max(0, startIndex)),
    ].filter((q) => supportedQualities.includes(q));

    const qualityList = tryOrder.length > 0 ? tryOrder : [preferredQuality];
    let lastError = '未能解析出有效播放地址';

    for (const quality of qualityList) {
      try {
        const res = await withTimeout(
          sandbox.request({
            source: track.platform,
            action: 'musicUrl',
            info: {
              type: quality,
              musicInfo: {
                name: track.title,
                singer: track.artist,
                albumName: track.album,
                songmid: track.songmid ?? track.id,
                hash: track.songmid ?? track.id,
                copyrightId: track.songmid ?? track.id,
                interval: track.duration,
                img: track.cover,
              },
            },
          }),
          SINGLE_SOURCE_REQUEST_TIMEOUT_MS,
          '音源响应超时'
        );

        const validUrl = extractPlayableUrl(res);
        if (validUrl) {
          this.healthScores.set(
            sandbox.sourceId,
            Math.min(3, (this.healthScores.get(sandbox.sourceId) ?? 0) + 1)
          );
          return validUrl;
        }
        lastError = '音源未返回有效播放地址';
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        if (
          lastError.includes('超时') ||
          lastError.includes('网络请求失败') ||
          lastError.includes('Failed')
        ) {
          break;
        }
      }
    }

    this.healthScores.set(
      sandbox.sourceId,
      Math.max(-3, (this.healthScores.get(sandbox.sourceId) ?? 0) - 1)
    );
    throw new Error(lastError);
  }

  async resolveMusicUrl(track: Track, preferredQuality: AudioQuality): Promise<string> {
    const candidates = this.getOrderedCandidates(track.platform);
    if (candidates.length === 0) {
      throw new Error('请先在「自定义音源」中导入并启用支持该平台的音源脚本');
    }

    if (candidates.length === 1) {
      return this.resolveFromSingleSandbox(candidates[0], track, preferredQuality);
    }

    // Race all enabled sources concurrently: the fastest valid playable URL wins immediately
    try {
      return await Promise.any(
        candidates.map((sandbox) =>
          this.resolveFromSingleSandbox(sandbox, track, preferredQuality)
        )
      );
    } catch (aggErr) {
      if (aggErr instanceof AggregateError && aggErr.errors.length > 0) {
        const first = aggErr.errors[0];
        throw new Error(first instanceof Error ? first.message : String(first));
      }
      throw new Error('所有已启用音源均未能解析出有效播放地址');
    }
  }

  async resolveLyric(track: Track): Promise<string | null> {
    const candidates = this.getOrderedCandidates(track.platform).filter((sb) =>
      sb.sources[track.platform]?.actions?.includes('lyric')
    );
    for (const sandbox of candidates) {
      try {
        const res = (await withTimeout(
          sandbox.request({
            source: track.platform,
            action: 'lyric',
            info: {
              musicInfo: {
                name: track.title,
                singer: track.artist,
                songmid: track.songmid ?? track.id,
                hash: track.songmid ?? track.id,
              },
            },
          }),
          8000,
          '歌词超时'
        )) as { lyric?: string } | string | null;

        if (typeof res === 'string' && res.trim()) return res;
        if (res && typeof res === 'object' && typeof res.lyric === 'string' && res.lyric.trim()) {
          return res.lyric;
        }
      } catch {
        // Fallback to next candidate
      }
    }
    return null;
  }

  async resolvePic(track: Track): Promise<string | null> {
    const candidates = this.getOrderedCandidates(track.platform).filter((sb) =>
      sb.sources[track.platform]?.actions?.includes('pic')
    );
    for (const sandbox of candidates) {
      try {
        const res = await withTimeout(
          sandbox.request({
            source: track.platform,
            action: 'pic',
            info: {
              musicInfo: {
                name: track.title,
                singer: track.artist,
                songmid: track.songmid ?? track.id,
                hash: track.songmid ?? track.id,
              },
            },
          }),
          8000,
          '封面超时'
        );
        if (typeof res === 'string' && /^https?:\/\//i.test(res.trim())) {
          return res.trim();
        }
      } catch {
        // Fallback to next candidate
      }
    }
    return null;
  }

  buildRecordFromScript(
    rawScript: string,
    options?: { fallbackName?: string; originUrl?: string }
  ): CustomSourceRecord {
    const trimmed = rawScript.trim();
    if (!trimmed) {
      throw new Error('音源脚本内容不能为空');
    }
    const meta = parseLxScriptMetadata(trimmed, options?.fallbackName);
    return {
      id: `src_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      name: meta.name,
      version: meta.version,
      author: meta.author,
      description: meta.description,
      homepage: meta.homepage,
      rawScript: trimmed,
      enabled: true,
      originUrl: options?.originUrl,
      importedAt: Date.now(),
    };
  }

  async fetchScriptFromUrl(url: string): Promise<CustomSourceRecord> {
    const cleanUrl = url.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      throw new Error('请输入以 http:// 或 https:// 开头的脚本链接');
    }
    const resp = await nativeHttpRequest({
      url: cleanUrl,
      method: 'GET',
      timeoutMs: 15000,
    });
    if (!resp.ok) {
      throw new Error(`拉取远程脚本失败（状态码 ${resp.status}）`);
    }
    const fileName = cleanUrl.split('/').pop()?.split('?')[0];
    return this.buildRecordFromScript(resp.body, {
      fallbackName: fileName,
      originUrl: cleanUrl,
    });
  }

  async testSource(record: CustomSourceRecord): Promise<{
    ok: boolean;
    message: string;
    platforms: string[];
  }> {
    const start = Date.now();
    const sandbox = await createLxSandbox(record);
    try {
      const platforms = Object.keys(sandbox.sources);
      if (platforms.length === 0) {
        return {
          ok: false,
          message: '脚本已加载但未声明任何可用音乐平台',
          platforms: [],
        };
      }
      const elapsed = Date.now() - start;
      return {
        ok: true,
        message: `初始化正常（耗时 ${elapsed}ms），支持 ${platforms.length} 个平台接口`,
        platforms,
      };
    } finally {
      sandbox.dispose();
    }
  }
}

export const lxSourceManager = new LxSourceManager();
