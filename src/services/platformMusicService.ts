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
  local: '本地音乐',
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
      'https://c.y.qq.com/splcloud/fcgi-bin/fcg_get_diss_by_tag.fcg?picmid=1&rnd=0.5&g_tk=5381&loginUin=0&hostUin=0&format=json&inCharset=utf8&outCharset=utf-8&notice=0&platform=yqq.json&needNewCode=0&categoryId=10000000&sortId=5&sin=0&ein=' +
      String(Math.max(0, limit - 1));
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      headers: { Referer: 'https://y.qq.com/' },
      timeoutMs: 12000,
    });
    const json = JSON.parse(resp.body) as {
      data?: {
        list?: Array<{
          dissid: string;
          dissname: string;
          imgurl?: string;
          listennum?: number;
          creator?: { name?: string };
        }>;
      };
    };
    return (json.data?.list ?? []).slice(0, limit).map((p) => ({
      id: String(p.dissid),
      name: p.dissname,
      cover: p.imgurl?.replace(/^http:/, 'https:'),
      author: p.creator?.name || 'QQ 音乐精选',
      playCount: p.listennum,
      platform: 'tx',
    }));
  }

  if (platform === 'kw') {
    const url = `http://wapi.kuwo.cn/api/pc/classify/playlist/getRcmPlayList?loginUid=0&loginSid=0&appUid=76039576&pn=1&rn=${limit}&order=hot`;
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      headers: { Referer: 'https://www.kuwo.cn/' },
      timeoutMs: 12000,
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

  if (platform === 'kg') {
    const url = 'http://m.kugou.com/plist/index&json=true&page=1';
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      timeoutMs: 12000,
    });
    const json = JSON.parse(resp.body) as {
      plist?: {
        list?: {
          info?: Array<{
            specialid: number;
            specialname: string;
            imgurl?: string;
            intro?: string;
            playcount?: number;
            songcount?: number;
            username?: string;
          }>;
        };
      };
    };
    return (json.plist?.list?.info ?? []).slice(0, limit).map((p) => ({
      id: String(p.specialid),
      name: p.specialname,
      cover: p.imgurl?.replace('{size}', '400').replace(/^http:/, 'https:'),
      description: p.intro || '',
      author: p.username || '酷狗精选',
      playCount: p.playcount,
      trackCount: p.songcount,
      platform: 'kg',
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
      { id: '145', name: '会员畅听榜', author: '官方精选', platform: 'kw', cover: createArtworkDataUri('畅听榜', '酷我榜单', 45) },
      { id: '26', name: '经典怀旧榜', author: '经典回响', platform: 'kw', cover: createArtworkDataUri('怀旧榜', '酷我榜单', 310) },
    ];
  }

  if (platform === 'kg') {
    const url = 'http://m.kugou.com/rank/list&json=true';
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      timeoutMs: 12000,
    });
    const json = JSON.parse(resp.body) as {
      rank?: {
        list?: Array<{
          rankid: number;
          rankname: string;
          imgurl?: string;
          banner7url?: string;
          intro?: string;
          update_frequency?: string;
        }>;
      };
    };
    return (json.rank?.list ?? []).slice(0, 24).map((b) => ({
      id: `rank:${b.rankid}`,
      name: b.rankname,
      cover: (b.imgurl || b.banner7url)?.replace('{size}', '400').replace(/^http:/, 'https:'),
      description: b.intro || '酷狗官方排行榜',
      author: b.update_frequency || '官方榜单',
      platform: 'kg',
    }));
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

    const disstid = Number(playlistId);
    const url =
      'https://u.y.qq.com/cgi-bin/musicu.fcg?data=' +
      encodeURIComponent(
        JSON.stringify({
          comm: { ct: 24 },
          req: {
            module: 'music.srfDissInfo.aiDissInfo',
            method: 'uniform_get_Dissinfo',
            param: {
              disstid: Number.isFinite(disstid) ? disstid : playlistId,
              userinfo: 1,
              tag: 1,
              orderlist: 1,
              song_begin: 0,
              song_num: 100,
              onlysonglist: 0,
            },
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
      req?: {
        data?: {
          dirinfo?: {
            id?: number;
            title?: string;
            picurl?: string;
            desc?: string;
            creator?: { nick?: string };
          };
          songlist?: Array<{
            mid: string;
            name: string;
            interval?: number;
            singer?: Array<{ name: string }>;
            album?: { name?: string; mid?: string };
          }>;
        };
      };
    };
    const dir = json.req?.data?.dirinfo;
    const list = json.req?.data?.songlist ?? [];
    if (!dir && list.length === 0) {
      throw new Error('未能读取该 QQ 音乐歌单内容');
    }
    const tracks: Track[] = list.map((s) => ({
      id: s.mid,
      songmid: s.mid,
      title: s.name,
      artist: (s.singer ?? []).map((a) => a.name).join(' / ') || '未知歌手',
      album: s.album?.name || dir?.title || 'QQ 音乐歌单',
      duration: s.interval ?? 0,
      cover: s.album?.mid
        ? `https://y.gtimg.cn/music/photo_new/T002R300x300M000${s.album.mid}.jpg`
        : undefined,
      platform: 'tx',
    }));
    return {
      id: String(dir?.id || playlistId),
      name: dir?.title || 'QQ 音乐歌单',
      cover: dir?.picurl?.replace(/^http:/, 'https:'),
      description: dir?.desc || '',
      author: dir?.creator?.nick || 'QQ 音乐歌单',
      trackCount: tracks.length,
      platform: 'tx',
      tracks,
    };
  }

  if (platform === 'kw') {
    const isBoard = playlistId.length <= 4;
    if (isBoard) {
      const url = `http://kbangserver.kuwo.cn/ksong.s?from=pc&fmt=json&pn=0&rn=100&type=bang&data=content&id=${encodeURIComponent(
        playlistId
      )}&show_copyright_off=0&pcmp4=1&isbang=1`;
      const resp = await nativeHttpRequest({ url, method: 'GET', timeoutMs: 12000 });
      const json = JSON.parse(resp.body) as {
        name?: string;
        pic?: string;
        info?: string;
        musiclist?: Array<{
          id: string | number;
          name: string;
          artist: string;
          album?: string;
          duration?: string | number;
        }>;
      };
      const tracks: Track[] = (json.musiclist ?? []).map((m) => ({
        id: String(m.id),
        songmid: String(m.id),
        title: m.name,
        artist: m.artist || '未知歌手',
        album: m.album || json.name || '酷我榜单',
        duration: Number(m.duration) || 0,
        platform: 'kw',
      }));
      return {
        id: playlistId,
        name: json.name || '酷我官方榜',
        cover: json.pic?.replace(/^http:/, 'https:'),
        description: json.info || '',
        author: '酷我音乐',
        trackCount: tracks.length,
        platform: 'kw',
        tracks,
      };
    }

    const url = `http://nplserver.kuwo.cn/pl.svc?op=getlistinfo&pid=${encodeURIComponent(
      playlistId
    )}&pn=0&rn=100&encode=utf8&keyset=pl2012&identity=kuwo&pcmp4=1&vipver=MUSIC_9.0.5.0_W1`;
    const resp = await nativeHttpRequest({ url, method: 'GET', timeoutMs: 12000 });
    const json = JSON.parse(resp.body) as {
      title?: string;
      pic?: string;
      info?: string;
      uname?: string;
      musiclist?: Array<{
        id: string | number;
        name: string;
        artist: string;
        album?: string;
        duration?: string | number;
      }>;
    };
    const tracks: Track[] = (json.musiclist ?? []).map((m) => ({
      id: String(m.id),
      songmid: String(m.id),
      title: m.name,
      artist: m.artist || '未知歌手',
      album: m.album || json.title || '酷我歌单',
      duration: Number(m.duration) || 0,
      platform: 'kw',
    }));
    return {
      id: playlistId,
      name: json.title || '酷我歌单',
      cover: json.pic?.replace(/^http:/, 'https:'),
      description: json.info || '',
      author: json.uname || '酷我音乐',
      trackCount: tracks.length,
      platform: 'kw',
      tracks,
    };
  }

  if (platform === 'kg') {
    if (playlistId.startsWith('rank:')) {
      const rankId = playlistId.slice('rank:'.length);
      const url = `http://m.kugou.com/rank/info/?rankid=${encodeURIComponent(rankId)}&page=1&json=true`;
      const resp = await nativeHttpRequest({ url, method: 'GET', timeoutMs: 12000 });
      const json = JSON.parse(resp.body) as {
        info?: { rankname?: string; imgurl?: string; intro?: string };
        songs?: {
          list?: Array<{
            hash: string;
            filename: string;
            duration?: number;
            remark?: string;
          }>;
        };
      };
      const tracks: Track[] = (json.songs?.list ?? []).map((s) => {
        const parts = (s.filename || '').split(' - ');
        const artist = parts.length > 1 ? parts[0].trim() : '未知歌手';
        const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : s.filename;
        return {
          id: s.hash,
          songmid: s.hash,
          title,
          artist,
          album: s.remark || json.info?.rankname || '酷狗榜单',
          duration: s.duration ?? 0,
          platform: 'kg',
        };
      });
      return {
        id: playlistId,
        name: json.info?.rankname || '酷狗排行榜',
        cover: json.info?.imgurl?.replace('{size}', '400').replace(/^http:/, 'https:'),
        description: json.info?.intro || '',
        author: '酷狗音乐',
        trackCount: tracks.length,
        platform: 'kg',
        tracks,
      };
    }

    const [infoResp, songsResp] = await Promise.all([
      nativeHttpRequest({
        url: `http://mobilecdn.kugou.com/api/v3/special/info?specialid=${encodeURIComponent(playlistId)}`,
        method: 'GET',
        timeoutMs: 12000,
      }),
      nativeHttpRequest({
        url: `http://mobilecdn.kugou.com/api/v3/special/song?specialid=${encodeURIComponent(playlistId)}&page=1&pagesize=100&plat=0&version=9108`,
        method: 'GET',
        timeoutMs: 12000,
      }),
    ]);

    const infoJson = JSON.parse(infoResp.body) as {
      data?: { specialname?: string; imgurl?: string; intro?: string; nickname?: string };
    };
    const songsJson = JSON.parse(songsResp.body) as {
      data?: {
        info?: Array<{
          hash: string;
          filename: string;
          duration?: number;
          remark?: string;
        }>;
      };
    };

    const tracks: Track[] = (songsJson.data?.info ?? []).map((s) => {
      const parts = (s.filename || '').split(' - ');
      const artist = parts.length > 1 ? parts[0].trim() : '未知歌手';
      const title = parts.length > 1 ? parts.slice(1).join(' - ').trim() : s.filename;
      return {
        id: s.hash,
        songmid: s.hash,
        title,
        artist,
        album: s.remark || infoJson.data?.specialname || '酷狗歌单',
        duration: s.duration ?? 0,
        platform: 'kg',
      };
    });

    return {
      id: playlistId,
      name: infoJson.data?.specialname || '酷狗歌单',
      cover: infoJson.data?.imgurl?.replace('{size}', '400').replace(/^http:/, 'https:'),
      description: infoJson.data?.intro || '',
      author: infoJson.data?.nickname || '酷狗音乐',
      trackCount: tracks.length,
      platform: 'kg',
      tracks,
    };
  }

  throw new Error('暂不支持直接拉取该平台的在线歌单详情');
}

export async function searchPlatformSongs(
  platform: PlatformId,
  query: string,
  limit = 25
): Promise<Track[]> {
  const q = query.trim();
  if (!q) return [];
  const qe = encodeURIComponent(q);

  if (platform === 'wy') {
    const url = `https://music.163.com/api/search/get/web?s=${qe}&type=1&offset=0&total=true&limit=${limit}`;
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      headers: { Referer: 'https://music.163.com/' },
      timeoutMs: 10000,
    });
    const json = JSON.parse(resp.body) as {
      result?: {
        songs?: Array<{
          id: number;
          name: string;
          duration?: number;
          artists?: Array<{ name: string }>;
          album?: { name?: string; picUrl?: string };
        }>;
      };
    };
    return (json.result?.songs ?? []).map((s) => ({
      id: String(s.id),
      songmid: String(s.id),
      title: s.name,
      artist: (s.artists ?? []).map((a) => a.name).join(' / ') || '未知歌手',
      album: s.album?.name || '网易云搜索',
      duration: Math.floor((s.duration ?? 0) / 1000),
      cover: s.album?.picUrl?.replace(/^http:/, 'https:'),
      platform: 'wy',
    }));
  }

  if (platform === 'tx') {
    const url = `https://c.y.qq.com/soso/fcgi-bin/client_search_cp?p=1&n=${limit}&w=${qe}&format=json`;
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      headers: { Referer: 'https://y.qq.com/' },
      timeoutMs: 10000,
    });
    const json = JSON.parse(resp.body) as {
      data?: {
        song?: {
          list?: Array<{
            songmid: string;
            songname: string;
            interval?: number;
            singer?: Array<{ name: string }>;
            albumname?: string;
            albummid?: string;
          }>;
        };
      };
    };
    return (json.data?.song?.list ?? []).map((s) => ({
      id: s.songmid,
      songmid: s.songmid,
      title: s.songname,
      artist: (s.singer ?? []).map((a) => a.name).join(' / ') || '未知歌手',
      album: s.albumname || 'QQ 音乐搜索',
      duration: s.interval ?? 0,
      cover: s.albummid
        ? `https://y.gtimg.cn/music/photo_new/T002R300x300M000${s.albummid}.jpg`
        : undefined,
      platform: 'tx',
    }));
  }

  if (platform === 'kw') {
    const url = `http://search.kuwo.cn/r.s?all=${qe}&ft=music&itemset=web_2013&client=kt&pn=0&rn=${limit}&rformat=json&encoding=utf8`;
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      timeoutMs: 10000,
    });
    // Kuwo search returns single-quoted JS object literals
    const parsed = new Function(`return (${resp.body})`)() as {
      abslist?: Array<{
        MUSICRID?: string;
        SONGNAME?: string;
        ARTIST?: string;
        ALBUM?: string;
        DURATION?: string | number;
      }>;
    };
    return (parsed.abslist ?? []).map((m) => {
      const rid = String(m.MUSICRID ?? '').replace(/^MUSIC_/i, '');
      return {
        id: rid,
        songmid: rid,
        title: m.SONGNAME || '未知曲目',
        artist: m.ARTIST || '未知歌手',
        album: m.ALBUM || '酷我音乐',
        duration: Number(m.DURATION) || 0,
        platform: 'kw',
      };
    });
  }

  if (platform === 'kg') {
    const url = `http://mobilecdn.kugou.com/api/v3/search/song?format=json&keyword=${qe}&page=1&pagesize=${limit}&showtype=1`;
    const resp = await nativeHttpRequest({
      url,
      method: 'GET',
      timeoutMs: 10000,
    });
    const json = JSON.parse(resp.body) as {
      data?: {
        info?: Array<{
          hash: string;
          songname: string;
          singername?: string;
          album_name?: string;
          duration?: number;
        }>;
      };
    };
    return (json.data?.info ?? []).map((s) => ({
      id: s.hash,
      songmid: s.hash,
      title: s.songname,
      artist: s.singername || '未知歌手',
      album: s.album_name || '酷狗音乐',
      duration: s.duration ?? 0,
      platform: 'kg',
    }));
  }

  return [];
}
