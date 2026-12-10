import type { Track } from '../types/music';
import { createArtworkDataUri } from '../utils/artwork';

/**
 * Built-in out-of-the-box Chinese traditional & CC0 public-domain instrumental tracks
 * hosted on reliable CDNs accessible directly in mainland China and globally.
 */
export const CURATED_TRACKS: Track[] = [
  {
    id: 'curated-gaoshan',
    title: '高山流水（古筝名曲）',
    artist: '中华传统民乐 · 伯牙子期意境',
    album: '东方雅韵 · 传统民乐典藏',
    duration: 215,
    platform: 'curated',
    cover: createArtworkDataUri('高山流水', '古筝独奏 · 典藏', 165),
    url: 'https://upload.wikimedia.org/wikipedia/commons/transcoded/9/9e/Gu_Zheng_-_Gao_Shan_Liu_Shui.ogg/Gu_Zheng_-_Gao_Shan_Liu_Shui.ogg.mp3',
    lrc: `[00:00.00]高山流水 · 传世古筝名曲
[00:08.00]巍巍乎若泰山，汤汤乎若流水
[00:22.00]指尖轻拢慢捻，如清泉穿石而过
[00:48.00]松风入怀，山岚缭绕
[01:18.00]泉声漱玉，万壑生清音
[01:55.00]千载知音难觅，一曲高山流水长存
[02:40.00]余韵悠长，心归宁静`,
  },
  {
    id: 'curated-yuzhou',
    title: '渔舟唱晚（古筝清赏）',
    artist: '娄树华编曲 · 传统丝竹',
    album: '东方雅韵 · 传统民乐典藏',
    duration: 224,
    platform: 'curated',
    cover: createArtworkDataUri('渔舟唱晚', '古筝雅乐 · 晚霞', 195),
    url: 'https://upload.wikimedia.org/wikipedia/commons/transcoded/4/45/Guzheng_-_Yu_Zhou_Chang_Wan.ogg/Guzheng_-_Yu_Zhou_Chang_Wan.ogg.mp3',
    lrc: `[00:00.00]渔舟唱晚 · 古筝传统十大名曲
[00:10.00]落霞与孤鹜齐飞，秋水共长天一色
[00:32.00]渔舟逐水爱山春，两岸桃花夹古津
[01:05.00]轻摇双桨，水波粼粼映夕阳
[01:45.00]渔歌互答，满载江风归去
[02:25.00]万籁渐静，唯有江水拍岸低吟`,
  },
  {
    id: 'curated-molihua',
    title: '茉莉花（江南丝竹）',
    artist: '中国民乐合奏',
    album: '东方雅韵 · 传统民乐典藏',
    duration: 182,
    platform: 'curated',
    cover: createArtworkDataUri('茉莉花', '江南丝竹 · 雅集', 142),
    url: 'https://upload.wikimedia.org/wikipedia/commons/transcoded/7/75/Jasmine_Flower_%28Mo_Li_Hua%29.ogg/Jasmine_Flower_%28Mo_Li_Hua%29.ogg.mp3',
    lrc: `[00:00.00]好一朵美丽的茉莉花
[00:14.00]芬芳美丽满枝桠
[00:28.00]又香又白人人夸
[00:46.00]江南烟雨微凉，竹笛与二胡轻和
[01:20.00]满园春色关不住，一缕清香入晚风`,
  },
  {
    id: 'curated-chunjiang',
    title: '春江花月夜（琵琶合奏）',
    artist: '传统江南大曲',
    album: '东方雅韵 · 传统民乐典藏',
    duration: 280,
    platform: 'curated',
    cover: createArtworkDataUri('春江花月夜', '琵琶古曲 · 汐月', 218),
    url: 'https://upload.wikimedia.org/wikipedia/commons/transcoded/c/c8/Chun_Jiang_Hua_Yue_Ye.ogg/Chun_Jiang_Hua_Yue_Ye.ogg.mp3',
    lrc: `[00:00.00]春江潮水连海平，海上明月共潮生
[00:24.00]滟滟随波千万里，何处春江无月明
[01:02.00]江流宛转绕芳甸，月照花林皆似霰
[01:50.00]此时相望不相闻，愿逐月华流照君
[02:45.00]江天一色无纤尘，皎皎空中孤月轮`,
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
    lrc: `[00:00.00]Clair de Lune · 德彪西《贝加莫组曲》第三乐章
[00:18.00]银白月华倾洒在静谧湖面
[00:52.00]印象派琴键化作柔波与微风
[01:40.00]旋律如月影摇曳，渐入梦幻深处
[02:40.00]夜色温柔，音符轻轻停驻在星光里`,
  },
  {
    id: 'curated-gymnopedie',
    title: '第一号吉诺佩蒂 Gymnopédie No.1',
    artist: '埃里克·萨蒂（CC0 公共领域）',
    album: '西洋古典 · 静谧钢琴诗',
    duration: 185,
    platform: 'curated',
    cover: createArtworkDataUri('吉诺佩蒂', '萨蒂 · 极简钢琴', 275),
    url: 'https://upload.wikimedia.org/wikipedia/commons/transcoded/3/35/Erik_Satie_-_gymnopedie_no_1.ogg/Erik_Satie_-_gymnopedie_no_1.ogg.mp3',
    lrc: `[00:00.00]Gymnopédie No.1 · 慢板而忧郁的摇曳
[00:15.00]三拍子的缓缓呼吸，抚平白日喧嚣
[00:48.00]极简和弦之间留有大片温柔空白
[01:30.00]适合阅读、夜雨与独自漫步的旋律`,
  },
  {
    id: 'curated-nocturne-op9',
    title: '降E大调夜曲 Op.9 No.2',
    artist: '弗雷德里克·肖邦（CC0 公共领域）',
    album: '西洋古典 · 浪漫夜曲集',
    duration: 266,
    platform: 'curated',
    cover: createArtworkDataUri('夜曲 Op.9', '肖邦 · 浪漫主义', 310),
    url: 'https://upload.wikimedia.org/wikipedia/commons/transcoded/2/26/Chopin_Nocturne_op_9_no_2.ogg/Chopin_Nocturne_op_9_no_2.ogg.mp3',
    lrc: `[00:00.00]降E大调夜曲 Op.9 No.2 · 肖邦
[00:16.00]左手温柔流淌的琶音托起如歌旋律
[00:54.00]细腻的装饰音如同夜空闪烁的星辰
[01:48.00]浪漫而克制的深情在琴声中徐徐展开
[02:55.00]尾声轻盈上升，消散在静夜微光里`,
  },
  {
    id: 'curated-bach-air',
    title: 'G弦上的咏叹调 Air on the G String',
    artist: '约翰·塞巴斯蒂安·巴赫（CC0 公共领域）',
    album: '西洋古典 · 巴洛克室内乐',
    duration: 245,
    platform: 'curated',
    cover: createArtworkDataUri('G弦咏叹调', '巴赫 · 管弦乐组曲', 35),
    url: 'https://upload.wikimedia.org/wikipedia/commons/transcoded/9/96/Air_on_the_G_String_BWV_1068.ogg/Air_on_the_G_String_BWV_1068.ogg.mp3',
    lrc: `[00:00.00]G弦上的咏叹调 BWV 1068 · 巴赫
[00:16.00]弦乐声部沉稳如江河舒缓前行
[00:56.00]复调织体交织出庄重而宁静的秩序感
[01:50.00]在巴洛克光影中感受时间的从容流动`,
  },
  {
    id: 'curated-canon-d',
    title: 'D大调卡农 Canon in D',
    artist: '约翰·帕赫贝尔（CC0 公共领域）',
    album: '西洋古典 · 巴洛克室内乐',
    duration: 274,
    platform: 'curated',
    cover: createArtworkDataUri('D大调卡农', '帕赫贝尔 · 弦乐合奏', 15),
    url: 'https://upload.wikimedia.org/wikipedia/commons/transcoded/6/63/Pachelbel%27s_Canon.ogg/Pachelbel%27s_Canon.ogg.mp3',
    lrc: `[00:00.00]D大调卡农 · 帕赫贝尔
[00:14.00]大提琴八小节顽固低音稳步起奏
[00:44.00]三把小提琴依次追随交错，声部层层绽放
[01:32.00]绵延不绝的和声织出温暖而明亮的晨光`,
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
    lrc: `[00:00.00]升c小调第十四钢琴奏鸣曲《月光》第一乐章
[00:22.00]持续的三连音如湖水轻拍扁舟
[01:05.00]深沉而克制的叹息在夜幕下低回
[02:15.00]凝望湖心倒映的星月，沉静而深邃`,
  },
];

export const CURATED_CATEGORIES = [
  { id: 'all', label: '全部精选' },
  { id: 'chinese', label: '中国民乐' },
  { id: 'classical', label: '古典纯音' },
];

export function filterCuratedTracks(categoryId: string, query?: string): Track[] {
  let list = CURATED_TRACKS;
  if (categoryId === 'chinese') {
    list = list.filter((t) => t.album.includes('民乐'));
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
