import { nativeHttpRequest } from '../bridge/nativeBridge';
import type { PlatformId, PlaylistDetail, PlaylistSummary, Track } from '../types/music';
import { createArtworkDataUri } from '../utils/artwork';

export const PLATFORM_LABELS: Record<string, string> = {
  wy: '网易云音乐',
  tx: 'QQ 音乐',
  kw: '酷我音乐',
  kg: '酷狗音乐',
  mg: '咪咕音乐',
  curated: '精选免费',
  jamendo: 'Jamendo',
  audius: 'Audius',
  radio: '电台 FM',
};

export interface ParsedPlaylistInput {
  platform: PlatformId;
  playlistId: string;
}

/**
 * Intelligently recognize playlist links, share text snippets, or bare numeric IDs
 * across supported Chinese music platforms.
 */
export function parsePlaylistLinkOrId(
  rawInput: string,
  fallbackPlatform: PlatformId = 'wy'
): ParsedPlaylistInput | null {
  const input = rawInput.trim();
  if (!input) return null;

  // NetEase Cloud Music URLs: music.163.com/#/playlist?id=12345 or /playlist/12345
  const wyMatch =
    input.match(/163\.com[^\s]*?[?&]id=(\d{4,15})/i) ||
    input.match(/music\.163\.com\/(?:m\/)?playlist\/(\d{4,15})/i) ||
    input.match(/163cn\.tv\/[^\s]+/i);
  if (wyMatch) {
    if (wyMatch[1]) {
      return { platform: 'wy', playlistId: wyMatch[1] };
    }
  }

  // QQ Music URLs: y.qq.com/n/ryqq/playlist/12345 or disstid=12345 or id=12345
  const txMatch =
    input.match(/qq\.com[^\s]*?\/playlist\/(\d{5,15})/i) ||
    input.match(/qq\.com[^\s]*?[?&](?:disstid|id)=(\d{5,15})/i);
  if (txMatch && txMatch[1]) {
    return { platform: 'tx', playlistId: txMatch[1] };
  }

  // Kuwo Music URLs: kuwo.cn/playlist_detail/12345 or pid=12345
  const kwMatch =
    input.match(/kuwo\.cn[^\s]*?playlist_detail\/(\d{4,15})/i) ||
    input.match(/kuwo\.cn[^\s]*?[?&]pid=(\d{4,15})/i);
  if (kwMatch && kwMatch[1]) {
    return { platform: 'kw', playlistId: kwMatch[1] };
  }

  // Kugou Music URLs
  const kgMatch = input.match(/kugou\.com[^\s]*?(?:special\/single\/|collection_)(\d{4,15})/i);
  if (kgMatch && kgMatch[1]) {
    return { platform: 'kg', playlistId: kgMatch[1] };
  }

  // Explicit prefix like `wy:12345` or `tx:12345`
  const prefixMatch = input.match(/^(wy|tx|kw|kg|mg)\s*[:：]\s*(\d{4,15})$/i);
  if (prefixMatch) {
    return {
      platform: prefixMatch[1].toLowerCase() as PlatformId,
      playlistId: prefixMatch[2],
    };
  }

  // Pure numeric ID or share snippet containing a numeric ID
  const pureDigits = input.match(/^(\d{4,15})$/);
  if (pureDigits) {
    return { platform: fallbackPlatform, playlistId: pureDigits[1] };
  }

  // Fallback extract ID query param from arbitrary URL
  const genericId = input.match(/[?&](?:id|disstid|pid)=(\d{4,15})/i);
  if (genericId) {
    return { platform: fallbackPlatform, playlistId: genericId[1] };
  }

  return null;
}

export async function fetchPlatformPlazaPlaylists(
  platform: PlatformId,
  limit = 20
): Promise<PlaylistSummary[]> {
  if (platform === 'wy') {
    const url = `https://music.163.com/api/playlist/list?cat=%E5%85%A8%E9%83%A8&order=hot&limit=${limit}&offset=0`;
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      headers: { Referer: 'https://music.163.com/' },
      timeoutMs: 10000,
    });
    const data = JSON.parse(resp.body) as {
      playlists?: Array<{
        id: number;
        name: string;
        coverImgUrl?: string;
        description?: string;
        playCount?: number;
        trackCount?: number;
        creator?: { nickname?: string };
      }>;
    };
    return (data.playlists ?? []).map((p) => ({
      id: String(p.id),
      name: p.name,
      cover: p.coverImgUrl?.replace(/^http:/, 'https:'),
      description: p.description || '',
      author: p.creator?.nickname || '网易云精选',
      playCount: p.playCount,
      trackCount: p.trackCount,
      platform: 'wy',
    }));
  }

  if (platform === 'tx') {
    const url =
      'https://u.y.qq.com/cgi-bin/musicu.fcg?data=' +
      encodeURIComponent(
        JSON.stringify({
          comm: { ct: 24 },
          playlist: {
            module: 'playlist.HotPlaylistServer',
            method: 'get_hot_recommend',
            param: { async: 1, cmd: 2 },
          },
        })
      );
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      headers: { Referer: 'https://y.qq.com/' },
      timeoutMs: 10000,
    });
    const json = JSON.parse(resp.body) as {
      playlist?: {
        data?: {
          v_playlist?: Array<{
            tid: number;
            title: string;
            cover_url_medium?: string;
            access_num?: number;
            song_ids?: number[];
            creator_info?: { nick?: string };
          }>;
        };
      };
    };
    return (json.playlist?.data?.v_playlist ?? []).slice(0, limit).map((p) => ({
      id: String(p.tid),
      name: p.title,
      cover: p.cover_url_medium?.replace(/^http:/, 'https:'),
      author: p.creator_info?.nick || 'QQ 音乐精选',
      playCount: p.access_num,
      trackCount: p.song_ids?.length,
      platform: 'tx',
    }));
  }

  if (platform === 'kw') {
    const url = `https://www.kuwo.cn/api/www/classify/playlist/getRcmPlayList?pn=1&rn=${limit}&order=hot`;
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      headers: {
        Referer: 'https://www.kuwo.cn/',
        Cookie: 'kw_token=YINWU2026',
        csrf: 'YINWU2026',
      },
      timeoutMs: 10000,
    });
    const json = JSON.parse(resp.body) as {
      data?: {
        data?: Array<{
          id: string | number;
          name: string;
          img?: string;
          listencnt?: number;
          total?: number;
          uname?: string;
        }>;
      };
    };
    return (json.data?.data ?? []).map((p) => ({
      id: String(p.id),
      name: p.name,
      cover: p.img?.replace(/^http:/, 'https:'),
      author: p.uname || '酷我精选',
      playCount: p.listencnt,
      trackCount: p.total,
      platform: 'kw',
    }));
  }

  return [];
}

export async function fetchPlatformTopLists(platform: PlatformId): Promise<PlaylistSummary[]> {
  if (platform === 'wy') {
    const url = 'https://music.163.com/api/toplist/detail';
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      headers: { Referer: 'https://music.163.com/' },
      timeoutMs: 10000,
    });
    const json = JSON.parse(resp.body) as {
      list?: Array<{
        id: number;
        name: string;
        coverImgUrl?: string;
        description?: string;
        playCount?: number;
        updateFrequency?: string;
      }>;
    };
    return (json.list ?? []).slice(0, 24).map((b) => ({
      id: String(b.id),
      name: b.name,
      cover: b.coverImgUrl?.replace(/^http:/, 'https:'),
      description: b.description || b.updateFrequency || '官方实时榜单',
      author: b.updateFrequency || '官方榜单',
      playCount: b.playCount,
      platform: 'wy',
    }));
  }

  if (platform === 'tx') {
    const url =
      'https://u.y.qq.com/cgi-bin/musicu.fcg?data=' +
      encodeURIComponent(
        JSON.stringify({
          comm: { ct: 24 },
          toplist: {
            module: 'musicToplist.ToplistInfoServer',
            method: 'GetAll',
            param: {},
          },
        })
      );
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      headers: { Referer: 'https://y.qq.com/' },
      timeoutMs: 10000,
    });
    const json = JSON.parse(resp.body) as {
      toplist?: {
        data?: {
          group?: Array<{
            toplist?: Array<{
              topId: number;
              title: string;
              frontPicUrl?: string;
              headPicUrl?: string;
              intro?: string;
              listenNum?: number;
              period?: string;
            }>;
          }>;
        };
      };
    };
    const allBoards: PlaylistSummary[] = [];
    for (const grp of json.toplist?.data?.group ?? []) {
      for (const item of grp.toplist ?? []) {
        allBoards.push({
          id: `toplist:${item.topId}:${item.period ?? ''}`,
          name: item.title,
          cover: (item.frontPicUrl || item.headPicUrl)?.replace(/^http:/, 'https:'),
          description: item.intro || 'QQ 音乐官方排行榜',
          author: '官方排行榜',
          playCount: item.listenNum,
          platform: 'tx',
        });
      }
    }
    return allBoards.slice(0, 24);
  }

  if (platform === 'kw') {
    return [
      { id: '93', name: '酷我飙升榜', author: '每日更新', platform: 'kw', cover: createArtworkDataUri('飙升榜', '酷我榜单', 15) },
      { id: '17', name: '酷我新歌榜', author: '每日更新', platform: 'kw', cover: createArtworkDataUri('新歌榜', '酷我榜单', 165) },
      { id: '16', name: '酷我热歌榜', author: '每周更新', platform: 'kw', cover: createArtworkDataUri('热歌榜', '酷我榜单', 290) },
      { id: '158', name: '抖音热歌榜', author: '热门精选', platform: 'kw', cover: createArtworkDataUri('热歌风向', '酷我榜单', 220) },
    ];
  }

  return [];
}

export async function fetchPlatformPlaylistDetail(
  platform: PlatformId,
  playlistId: string
): Promise<PlaylistDetail> {
  if (platform === 'wy') {
    const url = `https://music.163.com/api/v6/playlist/detail?id=${encodeURIComponent(playlistId)}&n=100`;
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      headers: { Referer: 'https://music.163.com/' },
      timeoutMs: 12000,
    });
    const json = JSON.parse(resp.body) as {
      playlist?: {
        id: number;
        name: string;
        coverImgUrl?: string;
        description?: string;
        creator?: { nickname?: string };
        tracks?: Array<{
          id: number;
          name: string;
          dt?: number;
          ar?: Array<{ name: string }>;
          al?: { name?: string; picUrl?: string };
        }>;
      };
    };

    const pl = json.playlist;
    if (!pl) {
      throw new Error('未能获取到该歌单详情，请检查歌单 ID 是否正确');
    }

    const tracks: Track[] = (pl.tracks ?? []).map((t) => ({
      id: String(t.id),
      songmid: String(t.id),
      title: t.name,
      artist: (t.ar ?? []).map((a) => a.name).join(' / ') || '未知歌手',
      album: t.al?.name || pl.name,
      duration: Math.floor((t.dt ?? 0) / 1000),
      cover: t.al?.picUrl?.replace(/^http:/, 'https:'),
      platform: 'wy',
    }));

    return {
      id: String(pl.id),
      name: pl.name,
      cover: pl.coverImgUrl?.replace(/^http:/, 'https:'),
      description: pl.description || '',
      author: pl.creator?.nickname || '网易云歌单',
      trackCount: tracks.length,
      platform: 'wy',
      tracks,
    };
  }

  if (platform === 'tx') {
    if (playlistId.startsWith('toplist:')) {
      const [, topIdStr, period] = playlistId.split(':');
      const topId = Number(topIdStr);
      const url =
        'https://u.y.qq.com/cgi-bin/musicu.fcg?data=' +
        encodeURIComponent(
          JSON.stringify({
            comm: { ct: 24 },
            detail: {
              module: 'musicToplist.ToplistInfoServer',
              method: 'GetDetail',
              param: { topId, offset: 0, num: 100, period: period || undefined },
            },
          })
        );
      const resp = await nativeHttpRequest({
        url,
        method: 'GET',
        headers: { Referer: 'https://y.qq.com/' },
        timeoutMs: 12000,
      });
      const json = JSON.parse(resp.body) as {
        detail?: {
          data?: {
            data?: { title?: string; intro?: string; frontPicUrl?: string };
            songInfoList?: Array<{
              mid: string;
              name: string;
              interval?: number;
              singer?: Array<{ name: string }>;
              album?: { name?: string; mid?: string };
            }>;
          };
        };
      };
      const meta = json.detail?.data?.data;
      const tracks: Track[] = (json.detail?.data?.songInfoList ?? []).map((s) => ({
        id: s.mid,
        songmid: s.mid,
        title: s.name,
        artist: (s.singer ?? []).map((a) => a.name).join(' / ') || '未知歌手',
        album: s.album?.name || meta?.title || 'QQ 音乐榜单',
        duration: s.interval ?? 0,
        cover: s.album?.mid
          ? `https://y.gtimg.cn/music/photo_new/T002R300x300M000${s.album.mid}.jpg`
          : undefined,
        platform: 'tx',
      }));
      return {
        id: playlistId,
        name: meta?.title || 'QQ 音乐官方榜',
        cover: meta?.frontPicUrl?.replace(/^http:/, 'https:'),
        description: meta?.intro || '',
        author: '官方排行榜',
        trackCount: tracks.length,
        platform: 'tx',
        tracks,
      };
    }

    const url = `https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&onlysong=0&disstid=${encodeURIComponent(
      playlistId
    )}&format=json`;
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      headers: { Referer: 'https://y.qq.com/' },
      timeoutMs: 12000,
    });
    const json = JSON.parse(resp.body) as {
      cdlist?: Array<{
        disstid: string;
        dissname: string;
        logo?: string;
        desc?: string;
        nickname?: string;
        songlist?: Array<{
          songmid: string;
          songname: string;
          interval?: number;
          singer?: Array<{ name: string }>;
          albumname?: string;
          albummid?: string;
        }>;
      }>;
    };
    const cd = json.cdlist?.[0];
    if (!cd) {
      throw new Error('未能读取该 QQ 音乐歌单内容');
    }
    const tracks: Track[] = (cd.songlist ?? []).map((s) => ({
      id: s.songmid,
      songmid: s.songmid,
      title: s.songname,
      artist: (s.singer ?? []).map((a) => a.name).join(' / ') || '未知歌手',
      album: s.albumname || cd.dissname,
      duration: s.interval ?? 0,
      cover: s.albummid
        ? `https://y.gtimg.cn/music/photo_new/T002R300x300M000${s.albummid}.jpg`
        : undefined,
      platform: 'tx',
    }));
    return {
      id: String(cd.disstid || playlistId),
      name: cd.dissname,
      cover: cd.logo?.replace(/^http:/, 'https:'),
      description: cd.desc || '',
      author: cd.nickname || 'QQ 音乐歌单',
      trackCount: tracks.length,
      platform: 'tx',
      tracks,
    };
  }

  if (platform === 'kw') {
    const isBoard = playlistId.length <= 4;
    const url = isBoard
      ? `https://www.kuwo.cn/api/www/bang/bang/musicList?bangId=${encodeURIComponent(playlistId)}&pn=1&rn=100`
      : `https://www.kuwo.cn/api/www/playlist/playListInfo?pid=${encodeURIComponent(playlistId)}&pn=1&rn=100`;
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      headers: {
        Referer: 'https://www.kuwo.cn/',
        Cookie: 'kw_token=YINWU2026',
        csrf: 'YINWU2026',
      },
      timeoutMs: 12000,
    });
    const json = JSON.parse(resp.body) as {
      data?: {
        name?: string;
        img?: string;
        info?: string;
        uname?: string;
        musicList?: Array<{
          rid: number;
          name: string;
          artist: string;
          album?: string;
          duration?: number;
          pic?: string;
        }>;
      };
    };
    const pl = json.data;
    if (!pl) {
      throw new Error('未能读取酷我音乐歌单详情');
    }
    const tracks: Track[] = (pl.musicList ?? []).map((m) => ({
      id: String(m.rid),
      songmid: String(m.rid),
      title: m.name,
      artist: m.artist || '未知歌手',
      album: m.album || pl.name || '酷我音乐',
      duration: m.duration ?? 0,
      cover: m.pic?.replace(/^http:/, 'https:'),
      platform: 'kw',
    }));
    return {
      id: playlistId,
      name: pl.name || '酷我歌单',
      cover: pl.img?.replace(/^http:/, 'https:'),
      description: pl.info || '',
      author: pl.uname || '酷我音乐',
      trackCount: tracks.length,
      platform: 'kw',
      tracks,
    };
  }

  throw new Error('暂不支持直接拉取该平台的在线歌单详情');
}
