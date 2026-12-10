import { nativeHttpRequest } from '../bridge/nativeBridge';
import type { Track } from '../types/music';
import { createArtworkDataUri } from '../utils/artwork';

const DEFAULT_JAMENDO_CLIENT_ID = '56d30c95';

export const JAMENDO_TAGS = [
  { id: '', label: '综合热门' },
  { id: 'ambient', label: '氛围轻音' },
  { id: 'electronic', label: '电子节拍' },
  { id: 'jazz', label: '爵士摇摆' },
  { id: 'classical', label: '现代古典' },
  { id: 'pop', label: '独立流行' },
  { id: 'rock', label: '独立摇滚' },
  { id: 'acoustic', label: '木吉他民谣' },
];

interface JamendoTrackItem {
  id: string;
  name: string;
  duration: number;
  artist_name: string;
  album_name: string;
  album_image?: string;
  image?: string;
  audio: string;
}

interface JamendoApiResponse {
  headers?: {
    status?: string;
    code?: number;
    error_message?: string;
  };
  results?: JamendoTrackItem[];
}

export async function fetchJamendoTracks(options: {
  query?: string;
  tag?: string;
  clientId?: string;
  limit?: number;
}): Promise<Track[]> {
  const clientId = options.clientId?.trim() || DEFAULT_JAMENDO_CLIENT_ID;
  const params = new URLSearchParams({
    client_id: clientId,
    format: 'json',
    limit: String(options.limit ?? 30),
    include: 'musicinfo',
    audioformat: 'mp32',
    order: options.query?.trim() ? 'relevance' : 'popularity_week',
  });

  if (options.query?.trim()) {
    params.set('namesearch', options.query.trim());
  }
  if (options.tag?.trim()) {
    params.set('tags', options.tag.trim());
  }

  const url = `https://api.jamendo.com/v3.0/tracks/?${params.toString()}`;
  const resp = await nativeHttpRequest({ url, method: 'GET', timeoutMs: 12000 });
  if (!resp.ok) {
    throw new Error(`Jamendo 服务响应异常（状态码 ${resp.status}）`);
  }

  const parsed = JSON.parse(resp.body) as JamendoApiResponse;
  if (parsed.headers?.status === 'failed') {
    throw new Error('Jamendo 公共通道暂不可用，请在「系统设置」填写您的 Jamendo Client ID 或使用 Audius 乐库');
  }
  const items = parsed.results ?? [];

  return items
    .filter((item) => Boolean(item.audio))
    .map((item, index) => ({
      id: `jamendo-${item.id}`,
      title: item.name || '未命名独立曲目',
      artist: item.artist_name || 'Jamendo 音乐人',
      album: item.album_name || 'Jamendo 独立专辑',
      duration: Number(item.duration) || 0,
      cover:
        item.album_image ||
        item.image ||
        createArtworkDataUri(item.name || 'Jamendo', item.artist_name || 'Indie', index * 47),
      platform: 'jamendo',
      songmid: String(item.id),
      url: item.audio,
    }));
}

interface AudiusArtwork {
  '150x150'?: string;
  '480x480'?: string;
  '1000x1000'?: string;
}

interface AudiusTrackItem {
  id: string;
  title: string;
  duration: number;
  user?: { name?: string; handle?: string };
  artwork?: AudiusArtwork;
  genre?: string;
}

interface AudiusApiResponse {
  data?: AudiusTrackItem[];
}

const AUDIUS_DISCOVERY_FALLBACK = 'https://discoveryprovider.audius.co';

async function getAudiusHost(): Promise<string> {
  try {
    const resp = await nativeHttpRequest({
      url: 'https://api.audius.co',
      method: 'GET',
      timeoutMs: 6000,
    });
    if (resp.ok) {
      const json = JSON.parse(resp.body) as { data?: string[] };
      if (Array.isArray(json.data) && json.data.length > 0 && /^https:\/\//i.test(json.data[0])) {
        return json.data[0].replace(/\/$/, '');
      }
    }
  } catch {
    // Use fallback discovery host
  }
  return AUDIUS_DISCOVERY_FALLBACK;
}

export async function fetchAudiusTracks(options: {
  query?: string;
  genre?: string;
  limit?: number;
}): Promise<Track[]> {
  const host = await getAudiusHost();
  const q = options.query?.trim();
  const limit = options.limit ?? 30;

  let endpoint: string;
  if (q) {
    const params = new URLSearchParams({
      query: q,
      app_name: 'YinWu',
      limit: String(limit),
    });
    endpoint = `${host}/v1/tracks/search?${params.toString()}`;
  } else {
    const params = new URLSearchParams({
      app_name: 'YinWu',
      limit: String(limit),
      time: 'week',
    });
    if (options.genre?.trim()) {
      params.set('genre', options.genre.trim());
    }
    endpoint = `${host}/v1/tracks/trending?${params.toString()}`;
  }

  const resp = await nativeHttpRequest({ url: endpoint, method: 'GET', timeoutMs: 12000 });
  if (!resp.ok) {
    throw new Error(`Audius 榜单请求失败（状态码 ${resp.status}）`);
  }

  const parsed = JSON.parse(resp.body) as AudiusApiResponse;
  const items = parsed.data ?? [];

  return items.map((item, index) => ({
    id: `audius-${item.id}`,
    title: item.title || 'Audius 曲目',
    artist: item.user?.name || item.user?.handle || '独立创作者',
    album: item.genre ? `Audius · ${item.genre}` : 'Audius 热门榜',
    duration: Number(item.duration) || 0,
    cover:
      item.artwork?.['480x480'] ||
      item.artwork?.['1000x1000'] ||
      item.artwork?.['150x150'] ||
      createArtworkDataUri(item.title || 'Audius', item.user?.name || 'Indie', index * 53 + 100),
    platform: 'audius',
    songmid: item.id,
    url: `${host}/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=YinWu`,
  }));
}
