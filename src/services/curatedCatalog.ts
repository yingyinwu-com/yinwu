import type { Track } from '../types/music';
import { createArtworkDataUri } from '../utils/artwork';

const WIKI_AUDIO_HEADERS = {
  'User-Agent': 'YinWu/1.0 (https://github.com/yingyinwu-com/yinwu)',
  Referer: 'https://commons.wikimedia.org/',
};

/**
 * Verified out-of-the-box public-domain Chinese folk & classical instrumental tracks.
 * Every URL below has been verified to return HTTP 200 audio streams.
 */
export const CURATED_TRACKS: Track[] = [
  {
    id: 'curated-erquan',
    title: '二泉映月（经典二胡名曲）',
    artist: '华彦钧（阿炳）传谱 · 传统民乐',
    album: '东方雅韵 · 传统民乐典藏',
    duration: 368,
    platform: 'curated',
    cover: createArtworkDataUri('二泉映月', '二胡独奏 · 典藏', 165),
    url: 'https://upload.wikimedia.org/wikipedia/commons/f/ff/%E4%BA%8C%E6%B3%89%E6%98%A0%E6%9C%88.ogg',
    headers: WIKI_AUDIO_HEADERS,
    lrc: `[00:00.00]二泉映月 · 中国十大传统名曲
[00:12.00]天下第二泉畔，清夜月华如水
[00:38.00]弓弦低回婉转，诉尽沧桑与坚韧
[01:25.00]如泣如诉，在月色松风间徐徐流淌
[02:30.00]苍劲深沉，余韵悠长`,
  },
  {
    id: 'curated-yudabajiao',
    title: '雨打芭蕉（广东音乐名曲）',
    artist: '广东丝竹合奏 · 传统民乐',
    album: '东方雅韵 · 传统民乐典藏',
    duration: 210,
    platform: 'curated',
    cover: createArtworkDataUri('雨打芭蕉', '广东丝竹 · 雅集', 142),
    url: 'https://upload.wikimedia.org/wikipedia/commons/f/f3/%E9%9B%A8%E6%89%93%E8%8A%AD%E8%95%89.ogg',
    headers: WIKI_AUDIO_HEADERS,
    lrc: `[00:00.00]雨打芭蕉 · 广东传统丝竹名曲
[00:14.00]初夏细雨轻叩芭蕉绿叶
[00:42.00]明快灵动的音韵尽显岭南春意
[01:30.00]雨声淅沥，清凉入耳`,
  },
  {
    id: 'curated-guzheng-morning',
    title: '古筝晨曲 Guzheng Morning',
    artist: 'Antti Luode · 东方古筝小品',
    album: '东方雅韵 · 古筝清赏',
    duration: 192,
    platform: 'curated',
    cover: createArtworkDataUri('古筝晨曲', '古筝清赏 · 晨光', 195),
    url: 'https://upload.wikimedia.org/wikipedia/commons/a/aa/Guzheng_Morning_%28Antti_Luode%29.mp3',
    headers: WIKI_AUDIO_HEADERS,
    lrc: `[00:00.00]古筝晨曲 · 清晨静谧冥想旋律
[00:16.00]晨雾微散，拨弦清脆如露珠滴落
[00:52.00]在舒缓的五声音阶里开启美好一天`,
  },
  {
    id: 'curated-greensleeves-guzheng',
    title: '绿袖子（古筝意境版）',
    artist: '古筝改编演奏 · 跨界纯音',
    album: '东方雅韵 · 古筝清赏',
    duration: 185,
    platform: 'curated',
    cover: createArtworkDataUri('绿袖子', '古筝改编 · 跨界', 175),
    url: 'https://upload.wikimedia.org/wikipedia/commons/4/47/Green_Sleeves_%28The_piano_skills_abstracted_from_Chinese_Guzheng%29.ogg',
    headers: WIKI_AUDIO_HEADERS,
    lrc: `[00:00.00]绿袖子 · 东方古筝技法改编
[00:18.00]西方经典民谣遇上中国古筝韵味
[00:56.00]轮指与泛音交织出别样温柔`,
  },
  {
    id: 'curated-clair-de-lune',
    title: '月光曲 Clair de Lune',
    artist: '克劳德·德彪西（CC0 公共领域）',
    album: '西洋古典 · 静谧钢琴诗',
    duration: 302,
    platform: 'curated',
    cover: createArtworkDataUri('月光曲', '德彪西 · 贝加莫组曲', 240),
    url: 'https://upload.wikimedia.org/wikipedia/commons/transcoded/b/be/Clair_de_lune_%28Claude_Debussy%29_Suite_bergamasque.ogg/Clair_de_lune_%28Claude_Debussy%29_Suite_bergamasque.ogg.mp3',
    headers: WIKI_AUDIO_HEADERS,
    lrc: `[00:00.00]Clair de Lune · 德彪西《贝加莫组曲》第三乐章
[00:18.00]银白月华倾洒在静谧湖面
[00:52.00]印象派琴键化作柔波与微风
[01:40.00]旋律如月影摇曳，渐入梦幻深处
[02:40.00]夜色温柔，音符轻轻停驻在星光里`,
  },
  {
    id: 'curated-moonlight-1st',
    title: '月光奏鸣曲第一乐章',
    artist: '路德维希·范·贝多芬（CC0 公共领域）',
    album: '西洋古典 · 浪漫夜曲集',
    duration: 332,
    platform: 'curated',
    cover: createArtworkDataUri('月光奏鸣曲', '贝多芬 · Op.27 No.2', 205),
    url: 'https://upload.wikimedia.org/wikipedia/commons/transcoded/e/eb/Beethoven_Moonlight_1st_movement.ogg/Beethoven_Moonlight_1st_movement.ogg.mp3',
    headers: WIKI_AUDIO_HEADERS,
    lrc: `[00:00.00]升c小调第十四钢琴奏鸣曲《月光》第一乐章
[00:22.00]持续的三连音如湖水轻拍扁舟
[01:05.00]深沉而克制的叹息在夜幕下低回
[02:15.00]凝望湖心倒映的星月，沉静而深邃`,
  },
];

export const CURATED_CATEGORIES = [
  { id: 'all', label: '全部精选' },
  { id: 'chinese', label: '民乐雅韵' },
  { id: 'classical', label: '古典纯音' },
];

export function filterCuratedTracks(categoryId: string, query?: string): Track[] {
  let list = CURATED_TRACKS;
  if (categoryId === 'chinese') {
    list = list.filter((t) => t.album.includes('东方雅韵'));
  } else if (categoryId === 'classical') {
    list = list.filter((t) => t.album.includes('西洋古典'));
  }

  const q = query?.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
    );
  }
  return list;
}
