import { isNativeRuntime, nativeHttpRequest } from '../bridge/nativeBridge';

export const APP_VERSION = '1.0.0';
const LATEST_RELEASE_API = 'https://api.github.com/repos/yingyinwu-com/yinwu/releases/latest';
const RELEASES_PAGE_URL = 'https://github.com/yingyinwu-com/yinwu/releases';

export interface ReleaseAssetInfo {
  name: string;
  size: number;
  downloadUrl: string;
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseName: string;
  notes: string;
  releaseUrl: string;
  matchedAsset: ReleaseAssetInfo | null;
  checkedAt: number;
}

export function compareVersions(a: string, b: string): number {
  const cleanA = a.replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const cleanB = b.replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(cleanA.length, cleanB.length);
  for (let i = 0; i < len; i++) {
    const va = cleanA[i] ?? 0;
    const vb = cleanB[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

function matchAssetForPlatform(assets: ReleaseAssetInfo[]): ReleaseAssetInfo | null {
  if (assets.length === 0) return null;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';

  if (ua.includes('android')) {
    return assets.find((a) => a.name.endsWith('.apk')) ?? null;
  }
  if (ua.includes('iphone') || ua.includes('ipad')) {
    return assets.find((a) => a.name.endsWith('.ipa')) ?? null;
  }
  if (ua.includes('mac os') || ua.includes('macintosh')) {
    return assets.find((a) => a.name.endsWith('.dmg')) ?? null;
  }
  if (ua.includes('linux')) {
    return (
      assets.find((a) => a.name.endsWith('.AppImage')) ??
      assets.find((a) => a.name.endsWith('.deb')) ??
      null
    );
  }
  // Windows default
  return (
    assets.find((a) => a.name.endsWith('x64-setup.exe')) ??
    assets.find((a) => a.name.endsWith('.exe')) ??
    assets.find((a) => a.name.endsWith('.zip')) ??
    null
  );
}

export async function checkLatestRelease(): Promise<UpdateCheckResult> {
  const resp = await nativeHttpRequest({
    url: LATEST_RELEASE_API,
    method: 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
    },
    timeoutMs: 12000,
  });

  if (!resp.ok) {
    throw new Error(`检查更新失败（状态码 ${resp.status}）`);
  }

  const data = JSON.parse(resp.body) as {
    tag_name?: string;
    name?: string;
    body?: string;
    html_url?: string;
    assets?: Array<{
      name?: string;
      size?: number;
      browser_download_url?: string;
    }>;
  };

  const latestVersion = (data.tag_name ?? APP_VERSION).replace(/^v/i, '').trim();
  const hasUpdate = compareVersions(latestVersion, APP_VERSION) > 0;

  const assets: ReleaseAssetInfo[] = (data.assets ?? [])
    .filter((a) => Boolean(a.name && a.browser_download_url))
    .map((a) => ({
      name: a.name!,
      size: a.size ?? 0,
      downloadUrl: a.browser_download_url!,
    }));

  return {
    hasUpdate,
    currentVersion: APP_VERSION,
    latestVersion,
    releaseName: data.name || `v${latestVersion}`,
    notes: data.body || '',
    releaseUrl: data.html_url || RELEASES_PAGE_URL,
    matchedAsset: matchAssetForPlatform(assets),
    checkedAt: Date.now(),
  };
}

export async function openExternalDownload(url: string): Promise<void> {
  if (isNativeRuntime()) {
    try {
      const { openUrl } = await import('@tauri-apps/plugin-opener');
      await openUrl(url);
      return;
    } catch {
      // Fallback to window.open
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
