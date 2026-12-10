import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type {
  AppStoreData,
  AudioProxyRegistration,
  LocalScanResult,
  NativeHttpRequest,
  NativeHttpResponse,
  StorageStatus,
  Track,
} from '../types/music';

const FALLBACK_STORAGE_KEY = 'yinwu_local_store_v1';

export type HttpTransport = (req: NativeHttpRequest) => Promise<NativeHttpResponse>;

let customTestTransport: HttpTransport | null = null;

/** Allow unit tests to inject a deterministic HTTP transport mock. */
export function setMockHttpTransport(transport: HttpTransport | null): void {
  customTestTransport = transport;
}

export function isNativeRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);
}

export function isDesktopPlatform(): boolean {
  if (typeof navigator === 'undefined') return true;
  const ua = navigator.userAgent.toLowerCase();
  return !ua.includes('android') && !ua.includes('iphone') && !ua.includes('ipad');
}

export function getDefaultStoreData(): AppStoreData {
  return {
    schemaVersion: 1,
    settings: {
      theme: 'system',
      quality: '320k',
      volume: 0.85,
      playMode: 'list',
      minimizeToTray: true,
      autostart: false,
      jamendoClientId: '',
      localMusicDirs: [],
    },
    favorites: [],
    playlists: [],
    history: [],
    customSources: [],
  };
}

export async function nativeHttpRequest(req: NativeHttpRequest): Promise<NativeHttpResponse> {
  if (customTestTransport) {
    return customTestTransport(req);
  }

  if (isNativeRuntime()) {
    return invoke<NativeHttpResponse>('native_http_request', { req });
  }

  // Browser preview fallback using standard fetch with AbortController timeout
  const controller = new AbortController();
  const timeoutMs = req.timeoutMs ?? 10000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const method = (req.method ?? 'GET').toUpperCase();
    const headers: Record<string, string> = { ...(req.headers ?? {}) };
    let body: string | undefined = req.body;

    if (req.form) {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(req.form)) {
        params.append(k, String(v));
      }
      body = params.toString();
      if (!headers['Content-Type'] && !headers['content-type']) {
        headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=utf-8';
      }
    } else if (req.json !== undefined) {
      body = JSON.stringify(req.json);
      if (!headers['Content-Type'] && !headers['content-type']) {
        headers['Content-Type'] = 'application/json; charset=utf-8';
      }
    }

    const res = await fetch(req.url, {
      method,
      headers,
      body: method !== 'GET' && method !== 'HEAD' ? body : undefined,
      signal: controller.signal,
    });

    const respHeaders: Record<string, string> = {};
    res.headers.forEach((value, key) => {
      respHeaders[key.toLowerCase()] = value;
    });

    const text = await res.text();
    return {
      status: res.status,
      ok: res.ok,
      url: res.url || req.url,
      headers: respHeaders,
      body: text,
      isBase64: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Determine whether a media stream URL needs to be routed through the local
 * audio relay server (plain http://, anti-hotlink Referer/Cookie/UA headers, or
 * HLS playlists requiring custom headers).
 */
export function needsAudioProxy(url: string, headers?: Record<string, string>): boolean {
  const normalized = url.trim().toLowerCase();
  // Never re-proxy URLs already served by our local 127.0.0.1 / localhost audio relay
  if (
    normalized.startsWith('http://127.0.0.1:') ||
    normalized.startsWith('http://localhost:') ||
    normalized.startsWith('data:') ||
    normalized.startsWith('blob:')
  ) {
    return false;
  }
  if (normalized.startsWith('http://')) {
    return true;
  }
  if (headers && Object.keys(headers).length > 0) {
    return true;
  }
  return false;
}

export async function registerAudioStream(
  url: string,
  headers?: Record<string, string>
): Promise<AudioProxyRegistration> {
  if (isNativeRuntime()) {
    return invoke<AudioProxyRegistration>('register_audio_stream', {
      req: { url, headers },
    });
  }
  return {
    proxyUrl: url,
    token: 'preview',
    port: 0,
  };
}

export async function getAudioProxyInfo(): Promise<{
  running: boolean;
  port: number | null;
  activeStreams: number;
}> {
  if (isNativeRuntime()) {
    return invoke('get_audio_proxy_info');
  }
  return { running: false, port: null, activeStreams: 0 };
}

export async function registerLocalAudioFile(path: string): Promise<AudioProxyRegistration> {
  if (isNativeRuntime()) {
    return invoke<AudioProxyRegistration>('register_local_audio_file', { path });
  }
  return {
    proxyUrl: path,
    token: 'local-preview',
    port: 0,
  };
}

export async function getDefaultMusicDir(): Promise<string> {
  if (isNativeRuntime()) {
    return invoke<string>('get_default_music_dir');
  }
  return '';
}

export async function scanLocalMusic(customDirs?: string[]): Promise<LocalScanResult> {
  if (isNativeRuntime()) {
    return invoke<LocalScanResult>('scan_local_music', {
      customDirs: customDirs ?? null,
    });
  }
  return {
    defaultDir: '',
    scannedDirs: [],
    tracks: [],
  };
}

export async function pickLocalFolder(title = '选择本地音乐文件夹'): Promise<string | null> {
  if (!isNativeRuntime()) return null;
  const { open } = await import('@tauri-apps/plugin-dialog');
  const selected = await open({
    title,
    directory: true,
    multiple: false,
  });
  if (!selected || Array.isArray(selected)) return null;
  return selected;
}

export async function loadAppData(): Promise<AppStoreData> {
  if (isNativeRuntime()) {
    return invoke<AppStoreData>('load_app_data');
  }
  try {
    const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (!raw) return getDefaultStoreData();
    const parsed = JSON.parse(raw) as Partial<AppStoreData>;
    const defaults = getDefaultStoreData();
    return {
      ...defaults,
      ...parsed,
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
      favorites: parsed.favorites ?? [],
      playlists: parsed.playlists ?? [],
      history: parsed.history ?? [],
      customSources: parsed.customSources ?? [],
    };
  } catch {
    return getDefaultStoreData();
  }
}

export async function saveAppData(data: AppStoreData): Promise<void> {
  if (isNativeRuntime()) {
    await invoke<void>('save_app_data', { data });
    return;
  }
  try {
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors in browser preview
  }
}

export async function appendPlayHistory(track: Track): Promise<Track[]> {
  if (isNativeRuntime()) {
    return invoke<Track[]>('append_play_history', { track });
  }
  const store = await loadAppData();
  const next = [
    track,
    ...store.history.filter((item) => !(item.id === track.id && item.platform === track.platform)),
  ].slice(0, 120);
  await saveAppData({ ...store, history: next });
  return next;
}

export async function getStorageStatus(): Promise<StorageStatus> {
  if (isNativeRuntime()) {
    return invoke<StorageStatus>('get_storage_status');
  }
  return {
    dataPath: '浏览器本地存储',
    exists: true,
    sizeBytes: (localStorage.getItem(FALLBACK_STORAGE_KEY) ?? '').length,
  };
}

export async function pickLocalTextFile(
  title: string,
  extensions: string[]
): Promise<{ name: string; content: string } | null> {
  if (isNativeRuntime()) {
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const selected = await open({
        title,
        multiple: false,
        filters: [{ name: title, extensions }],
      });
      if (!selected || Array.isArray(selected)) return null;
      const content = await invoke<string>('read_local_text_file', { path: selected });
      const parts = selected.split(/[/\\]/);
      return { name: parts[parts.length - 1] || 'source.js', content };
    } catch {
      // Fall through to HTML file input when mobile content URI requires fallback
    }
  }

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = extensions.map((ext) => `.${ext}`).join(',');
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const content = await file.text();
      resolve({ name: file.name, content });
    };
    input.click();
  });
}

export async function saveLocalTextFile(
  defaultName: string,
  content: string,
  extensions: string[]
): Promise<boolean> {
  if (isNativeRuntime()) {
    try {
      const { save } = await import('@tauri-apps/plugin-dialog');
      const targetPath = await save({
        title: '保存备份文件',
        defaultPath: defaultName,
        filters: [{ name: '备份文件', extensions }],
      });
      if (!targetPath) return false;
      await invoke<void>('write_local_text_file', { path: targetPath, content });
      return true;
    } catch {
      // Fallback to browser download
    }
  }

  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = defaultName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export async function syncTrayState(
  title: string | null,
  isPlaying: boolean,
  minimizeToTray: boolean
): Promise<void> {
  if (!isNativeRuntime() || !isDesktopPlatform()) return;
  try {
    await invoke<void>('update_tray_state', {
      title,
      isPlaying,
      minimizeToTray,
    });
  } catch {
    // Ignore tray sync errors on unsupported environments
  }
}

export async function getAutostartEnabled(): Promise<boolean> {
  if (!isNativeRuntime() || !isDesktopPlatform()) return false;
  try {
    return await invoke<boolean>('get_autostart_enabled');
  } catch {
    return false;
  }
}

export async function setAutostartEnabled(enabled: boolean): Promise<boolean> {
  if (!isNativeRuntime() || !isDesktopPlatform()) return false;
  return invoke<boolean>('set_autostart_enabled', { enabled });
}

export async function listenTrayActions(
  handler: (action: string) => void
): Promise<UnlistenFn | null> {
  if (!isNativeRuntime() || !isDesktopPlatform()) return null;
  return listen<string>('tray:action', (event) => {
    handler(event.payload);
  });
}
