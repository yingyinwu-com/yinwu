import { nativeHttpRequest } from '../bridge/nativeBridge';
import type { Track } from '../types/music';
import { createArtworkDataUri } from '../utils/artwork';

export const RADIO_CATEGORIES = [
  { id: 'featured', label: '精选电台' },
  { id: 'chinese', label: '华语之声' },
  { id: 'lofi', label: 'Lo-Fi 学习' },
  { id: 'classical', label: '古典雅乐' },
  { id: 'jazz', label: '爵士夜话' },
  { id: 'chill', label: '轻音助眠' },
  { id: 'pop', label: '全球热歌' },
  { id: 'news', label: '资讯广播' },
];

export const BUILTIN_RADIO_STATIONS: Track[] = [
  {
    id: 'radio-china-classical',
    title: '经典音乐广播 FM 94.7（华语古典）',
    artist: '24 小时不间断古典与影视原声',
    album: '电台 FM · 在线直播',
    duration: 0,
    platform: 'radio',
    isLive: true,
    radioCountry: '中国',
    radioTags: ['华语', '古典', 'HLS'],
    bitrate: 128,
    cover: createArtworkDataUri('经典 94.7', '古典直播流', 180),
    url: 'https://lhttp.qingting.fm/live/267/64k.mp3',
  },
  {
    id: 'radio-asia-pop',
    title: '亚洲流行音乐台 Asia Hitz',
    artist: '华语及亚洲流行金曲 24h 轮播',
    album: '电台 FM · 在线直播',
    duration: 0,
    platform: 'radio',
    isLive: true,
    radioCountry: '亚洲',
    radioTags: ['华语', '流行', '热歌'],
    bitrate: 192,
    cover: createArtworkDataUri('Asia Hitz', '华语流行直播', 330),
    url: 'https://lhttp.qingting.fm/live/4866/64k.mp3',
  },
  {
    id: 'radio-somafm-groovesalad',
    title: 'SomaFM · Groove Salad',
    artist: '氛围电子与微醺节拍（旧金山）',
    album: '电台 FM · 在线直播',
    duration: 0,
    platform: 'radio',
    isLive: true,
    radioCountry: '美国',
    radioTags: ['轻音', '氛围', '电子'],
    bitrate: 128,
    cover: createArtworkDataUri('Groove Salad', 'SomaFM 氛围电台', 148),
    url: 'https://ice1.somafm.com/groovesalad-128-mp3',
  },
  {
    id: 'radio-somafm-dronezone',
    title: 'SomaFM · Drone Zone',
    artist: '深空环境声景 · 深度专注与助眠',
    album: '电台 FM · 在线直播',
    duration: 0,
    platform: 'radio',
    isLive: true,
    radioCountry: '美国',
    radioTags: ['助眠', '环境', '专注'],
    bitrate: 128,
    cover: createArtworkDataUri('Drone Zone', 'SomaFM 深空助眠', 228),
    url: 'https://ice1.somafm.com/dronezone-128-mp3',
  },
  {
    id: 'radio-radioparadise-mellow',
    title: 'Radio Paradise · Mellow Mix (HLS)',
    artist: '无广告高品质跨界舒缓电台',
    album: '电台 FM · HLS 高清流',
    duration: 0,
    platform: 'radio',
    isLive: true,
    radioCountry: '美国',
    radioTags: ['HLS', '轻音', '民谣'],
    bitrate: 320,
    cover: createArtworkDataUri('Mellow Mix', 'HLS 实时流', 26),
    url: 'https://stream.radioparadise.com/mellow-aac-320',
  },
  {
    id: 'radio-fip-france',
    title: 'FIP Radio（巴黎浪漫爵士与香颂）',
    artist: '法国国家广播电台 · 精选音乐频道',
    album: '电台 FM · 在线直播',
    duration: 0,
    platform: 'radio',
    isLive: true,
    radioCountry: '法国',
    radioTags: ['爵士', '香颂', 'HLS'],
    bitrate: 128,
    cover: createArtworkDataUri('FIP Paris', '爵士香颂电台', 300),
    url: 'https://icecast.radiofrance.fr/fip-midfi.mp3',
  },
  {
    id: 'radio-nightwave-plaza',
    title: 'Nightwave Plaza（蒸汽波与深夜 Lo-Fi）',
    artist: '24 小时复古合成器与深夜都市节拍',
    album: '电台 FM · 在线直播',
    duration: 0,
    platform: 'radio',
    isLive: true,
    radioCountry: '国际',
    radioTags: ['Lo-Fi', 'Synthwave'],
    bitrate: 128,
    cover: createArtworkDataUri('Nightwave', '深夜合成器', 278),
    url: 'https://radio.plaza.one/mp3',
  },
  {
    id: 'radio-bbc-world',
    title: 'BBC World Service（全球英语资讯）',
    artist: '24 小时国际新闻与深度访谈',
    album: '电台 FM · 实时资讯',
    duration: 0,
    platform: 'radio',
    isLive: true,
    radioCountry: '英国',
    radioTags: ['资讯', '英语', 'HLS'],
    bitrate: 96,
    cover: createArtworkDataUri('BBC World', '全球新闻广播', 10),
    url: 'https://stream.live.vc.bbcmedia.co.uk/bbc_world_service',
  },
];

interface RadioBrowserStation {
  stationuuid: string;
  name: string;
  url_resolved: string;
  url: string;
  favicon?: string;
  tags?: string;
  country?: string;
  bitrate?: number;
  hls?: number;
}

const RADIO_BROWSER_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://nl1.api.radio-browser.info',
  'https://at1.api.radio-browser.info',
];

const CATEGORY_TO_TAG: Record<string, { tag?: string; countrycode?: string }> = {
  chinese: { countrycode: 'CN' },
  lofi: { tag: 'lofi' },
  classical: { tag: 'classical' },
  jazz: { tag: 'jazz' },
  chill: { tag: 'ambient' },
  pop: { tag: 'pop' },
  news: { tag: 'news' },
};

export async function fetchRadioStations(options: {
  categoryId: string;
  query?: string;
  limit?: number;
}): Promise<Track[]> {
  const q = options.query?.trim();
  if (options.categoryId === 'featured' && !q) {
    return BUILTIN_RADIO_STATIONS;
  }

  const params = new URLSearchParams({
    limit: String(options.limit ?? 30),
    order: 'clickcount',
    reverse: 'true',
    hidebroken: 'true',
  });

  if (q) {
    params.set('name', q);
  }

  const mapping = CATEGORY_TO_TAG[options.categoryId];
  if (mapping?.tag) {
    params.set('tag', mapping.tag);
  }
  if (mapping?.countrycode) {
    params.set('countrycode', mapping.countrycode);
  }

  for (const host of RADIO_BROWSER_MIRRORS) {
    try {
      const url = `${host}/json/stations/search?${params.toString()}`;
      const resp = await nativeHttpRequest({ url, method: 'GET', timeoutMs: 8000 });
      if (!resp.ok) continue;

      const items = JSON.parse(resp.body) as RadioBrowserStation[];
      const mapped: Track[] = items
        .filter((s) => Boolean(s.url_resolved || s.url))
        .map((s, idx) => {
          const streamUrl = (s.url_resolved || s.url).trim();
          const isHls = s.hls === 1 || streamUrl.toLowerCase().includes('.m3u8');
          const tags = (s.tags ?? '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 3);
          if (isHls && !tags.includes('HLS')) {
            tags.unshift('HLS');
          }

          return {
            id: `radio-${s.stationuuid}`,
            title: s.name?.trim() || '在线网络电台',
            artist: s.country ? `${s.country} · 网络直播电台` : '在线广播电台',
            album: isHls ? '电台 FM · HLS 直播流' : '电台 FM · 实时广播',
            duration: 0,
            platform: 'radio',
            isLive: true,
            radioCountry: s.country || '国际',
            radioTags: tags,
            bitrate: s.bitrate || 128,
            cover:
              s.favicon && /^https?:\/\//i.test(s.favicon)
                ? s.favicon
                : createArtworkDataUri(s.name?.trim() || 'FM', s.country || 'LIVE', idx * 39 + 60),
            url: streamUrl,
          };
        });

      if (mapped.length > 0) {
        return mapped;
      }
    } catch {
      // Try next Radio Browser mirror
    }
  }

  // Fallback to filtering built-in curated stations locally
  if (q) {
    const lower = q.toLowerCase();
    return BUILTIN_RADIO_STATIONS.filter(
      (s) =>
        s.title.toLowerCase().includes(lower) ||
        s.artist.toLowerCase().includes(lower) ||
        s.radioTags?.some((t) => t.toLowerCase().includes(lower))
    );
  }
  return BUILTIN_RADIO_STATIONS;
}
