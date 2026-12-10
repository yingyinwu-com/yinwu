import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Link2,
  ListMusic,
  Loader2,
  Play,
  PlugZap,
  Trophy,
} from 'lucide-react';
import { TrackList } from '../components/TrackList';
import { lxSourceManager } from '../runtime/lxManager';
import {
  fetchPlatformPlaylistDetail,
  fetchPlatformPlazaPlaylists,
  fetchPlatformTopLists,
  parsePlaylistLinkOrId,
  PLATFORM_LABELS,
} from '../services/platformMusicService';
import { usePlayerStore } from '../store/usePlayerStore';
import type { PlatformId, PlaylistDetail, PlaylistSummary } from '../types/music';

const PLAZA_PLATFORMS: PlatformId[] = ['wy', 'tx', 'kw', 'kg'];

export const PlazaPage: React.FC = () => {
  const sourceRuntimes = usePlayerStore((s) => s.sourceRuntimes);
  const setActivePage = usePlayerStore((s) => s.setActivePage);
  const playList = usePlayerStore((s) => s.playList);
  const showToast = usePlayerStore((s) => s.showToast);

  const [platform, setPlatform] = useState<PlatformId>('wy');
  const [tab, setTab] = useState<'plaza' | 'toplist'>('plaza');
  const [linkInput, setLinkInput] = useState('');
  const [items, setItems] = useState<PlaylistSummary[]>([]);
  const [detail, setDetail] = useState<PlaylistDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingPlayId, setLoadingPlayId] = useState<string | null>(null);

  const readyPlatforms = lxSourceManager.getSupportedPlatforms();
  const hasAnyReadySource = readyPlatforms.length > 0;

  // Keep active platform synced when user enables a source
  useEffect(() => {
    if (readyPlatforms.length > 0 && !readyPlatforms.includes(platform)) {
      const firstSupported = PLAZA_PLATFORMS.find((p) => readyPlatforms.includes(p));
      if (firstSupported) setPlatform(firstSupported);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceRuntimes]);

  useEffect(() => {
    if (!hasAnyReadySource) return;
    setDetail(null);
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      try {
        const list =
          tab === 'plaza'
            ? await fetchPlatformPlazaPlaylists(platform)
            : await fetchPlatformTopLists(platform);
        if (!cancelled) setItems(list);
      } catch (err) {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : '加载歌单数据失败', 'error');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [platform, tab, hasAnyReadySource, showToast]);

  const openDetail = async (targetPlatform: PlatformId, playlistId: string) => {
    setLoading(true);
    try {
      const d = await fetchPlatformPlaylistDetail(targetPlatform, playlistId);
      setDetail(d);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '读取歌单详情失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Click cover play button to directly fetch & play entire playlist without entering detail page
  const handleDirectPlayPlaylist = async (
    e: React.MouseEvent,
    summary: PlaylistSummary
  ) => {
    e.stopPropagation();
    setLoadingPlayId(summary.id);
    try {
      const d = await fetchPlatformPlaylistDetail(summary.platform, summary.id);
      if (d.tracks.length === 0) {
        showToast('该歌单暂无可播放歌曲', 'info');
        return;
      }
      await playList(d.tracks, 0);
      showToast(`正在播放歌单「${d.name}」（共 ${d.tracks.length} 首）`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '播放歌单失败', 'error');
    } finally {
      setLoadingPlayId(null);
    }
  };

  const handleSmartParse = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parsePlaylistLinkOrId(linkInput, platform);
    if (!parsed) {
      showToast('未能识别有效的歌单链接或数字 ID，请检查后重试', 'error');
      return;
    }
    setPlatform(parsed.platform);
    await openDetail(parsed.platform, parsed.playlistId);
  };

  if (!hasAnyReadySource) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
          <PlugZap className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold">导入自定义音源后解锁歌单广场与榜单</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          「歌单与榜单」需要搭配您本地导入的自定义音源脚本使用。导入并启用任意音源后，即可畅听各大平台热门歌单、官方排行榜以及分享链接直达。
        </p>
        <button
          type="button"
          onClick={() => setActivePage('sources')}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2.5 text-sm font-semibold shadow-lg shadow-emerald-500/25 transition-colors"
        >
          <PlugZap className="w-4 h-4" />
          <span>前往导入自定义音源</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Smart Playlist Link / ID Resolver */}
      <form
        onSubmit={(e) => void handleSmartParse(e)}
        className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
      >
        <div className="flex items-center gap-2 text-emerald-500 shrink-0">
          <Link2 className="w-4 h-4" />
          <span className="text-xs font-semibold">链接 / ID 直达</span>
        </div>
        <input
          type="text"
          value={linkInput}
          onChange={(e) => setLinkInput(e.target.value)}
          placeholder="粘贴主流平台歌单分享链接、口令或歌单 ID（如 3778678 或 wy:3778678）"
          className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <button
          type="submit"
          className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 text-sm font-medium shrink-0"
        >
          解析歌单
        </button>
      </form>

      {detail ? (
        /* Playlist Detail View */
        <div className="space-y-5">
          <button
            type="button"
            onClick={() => setDetail(null)}
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-emerald-500 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>返回歌单列表</span>
          </button>

          <div className="flex flex-col sm:flex-row gap-5 rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 p-5">
            <div className="h-40 w-40 shrink-0 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 shadow-lg">
              {detail.cover && (
                <img
                  src={detail.cover}
                  alt={detail.name}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <div className="flex-1 min-w-0 flex flex-col justify-between">
              <div>
                <span className="inline-block rounded-full bg-emerald-500/15 text-emerald-500 px-2.5 py-0.5 text-xs font-medium">
                  {PLATFORM_LABELS[detail.platform]}
                </span>
                <h2 className="text-xl font-bold mt-2">{detail.name}</h2>
                {detail.author && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    创建者：{detail.author} · 共 {detail.tracks.length} 首曲目
                  </p>
                )}
                {detail.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 line-clamp-2">
                    {detail.description}
                  </p>
                )}
              </div>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => void playList(detail.tracks, 0)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2.5 text-sm font-semibold shadow-lg shadow-emerald-500/25"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>播放全部歌曲</span>
                </button>
              </div>
            </div>
          </div>

          <TrackList tracks={detail.tracks} />
        </div>
      ) : (
        /* Plaza & Toplist Grid */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Platform switcher */}
            <div className="flex flex-wrap gap-2">
              {PLAZA_PLATFORMS.map((pid) => {
                const supported = readyPlatforms.includes(pid);
                return (
                  <button
                    key={pid}
                    type="button"
                    disabled={!supported}
                    onClick={() => setPlatform(pid)}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      platform === pid
                        ? 'bg-emerald-500 text-white'
                        : supported
                          ? 'bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-700'
                          : 'bg-slate-100 dark:bg-slate-900 text-slate-400 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    {PLATFORM_LABELS[pid]}
                  </button>
                );
              })}
            </div>

            {/* Plaza vs Toplist tabs */}
            <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setTab('plaza')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  tab === 'plaza'
                    ? 'bg-white dark:bg-slate-900 text-emerald-500 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                <ListMusic className="w-3.5 h-3.5" />
                <span>歌单广场</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('toplist')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  tab === 'toplist'
                    ? 'bg-white dark:bg-slate-900 text-emerald-500 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>官方排行榜</span>
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20 text-slate-400 gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
              <span>正在加载{tab === 'plaza' ? '精选歌单' : '官方榜单'}...</span>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {items.map((item) => (
                <div
                  key={`${item.platform}-${item.id}`}
                  onClick={() => void openDetail(item.platform, item.id)}
                  className="group cursor-pointer rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 p-3 hover:border-emerald-500/50 transition-all"
                >
                  <div className="relative aspect-square rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 mb-2.5">
                    {item.cover && (
                      <img
                        src={item.cover}
                        alt={item.name}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                    )}
                    {/* Cover corner play button plays full playlist directly */}
                    <button
                      type="button"
                      onClick={(e) => void handleDirectPlayPlaylist(e, item)}
                      title="直接播放整张歌单"
                      className="absolute right-2.5 bottom-2.5 h-10 w-10 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white shadow-xl flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-all hover:scale-105"
                    >
                      {loadingPlayId === item.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Play className="w-4 h-4 fill-white ml-0.5" />
                      )}
                    </button>
                  </div>
                  <p className="text-sm font-semibold line-clamp-2 leading-snug">
                    {item.name}
                  </p>
                  {item.author && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-1">
                      {item.author}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
