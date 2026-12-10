import { describe, expect, it } from 'vitest';
import { parsePlaylistLinkOrId } from '../services/platformMusicService';

describe('平台歌单链接与分享文案智能识别', () => {
  it('识别网易云音乐歌单链接与分享文案', () => {
    expect(
      parsePlaylistLinkOrId('分享歌单《华语精选》 https://music.163.com/#/playlist?id=3778678')
    ).toEqual({ platform: 'wy', playlistId: '3778678' });

    expect(
      parsePlaylistLinkOrId('https://y.music.163.com/m/playlist?id=2829816518&userid=12345')
    ).toEqual({ platform: 'wy', playlistId: '2829816518' });
  });

  it('识别 QQ 音乐与酷我音乐歌单链接', () => {
    expect(
      parsePlaylistLinkOrId('https://y.qq.com/n/ryqq/playlist/8847291021')
    ).toEqual({ platform: 'tx', playlistId: '8847291021' });

    expect(
      parsePlaylistLinkOrId('https://www.kuwo.cn/playlist_detail/1082685104')
    ).toEqual({ platform: 'kw', playlistId: '1082685104' });
  });

  it('识别前缀格式与纯数字 ID', () => {
    expect(parsePlaylistLinkOrId('tx:7654321')).toEqual({
      platform: 'tx',
      playlistId: '7654321',
    });

    expect(parsePlaylistLinkOrId('3778678', 'wy')).toEqual({
      platform: 'wy',
      playlistId: '3778678',
    });

    expect(parsePlaylistLinkOrId('无效文本')).toBeNull();
  });
});
