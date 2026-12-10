import React, { useEffect, useState } from 'react';
import { Loader2, Play, PlugZap, Search } from 'lucide-react';
import { TrackList } from '../components/TrackList';
import { lxSourceManager } from '../runtime/lxManager';
import { filterCuratedTracks } from '../services/curatedCatalog';
import {
  fetchAudiusTracks,
  fetchJamendoTracks,
  JAMENDO_TAGS,
} from '../services/indieMusicService';
import { PLATFORM_LABELS, searchPlatformSongs } from '../services/platformMusicService';
import { fetchRadioStations } from '../services/radioService';
import { usePlayerStore } from '../store/usePlayerStore';
import type { PlatformId, Track } from '../types/music';

const SEARCH_TABS: Array<{ id: PlatformId; label: string; needsSource?: boolean }> = [
  { id: 'wy', label: '网易云音乐', needsSource: true },
  { id: 'tx', label: 'QQ 音乐', needsSource: true },
  { id: 'kw', label: '酷我音乐', needsSource: true },
  { id: 'kg', label: '酷狗音乐', needsSource: true },
  { id: 'jamendo', label: 'Jamendo 独立乐库' },
  { id: 'audius', label: 'Audius 热门榜' },
  { id: 'radio', label: '电台 FM' },
  { id: 'curated', label: '精选免费' },
];

export const SearchPage: React.FC = () => {
  const submittedSearchQuery = usePlayerStore((s) => s.submittedSearchQuery);
  const searchNonce = usePlayerStore((s) => s.searchNonce);
  const searchActiveTab = usePlayerStore((s) => s.searchActiveTab) as PlatformId;
  const searchResultsByTab = usePlayerStore((s) => s.searchResultsByTab);
  const setSearchActiveTab = usePlayerStore((s) => s.setSearchActiveTab);
  const setSearchResultsForTab = usePlayerStore((s) => s.setSearchResultsForTab);

  const jamendoClientId = usePlayerStore((s) => s.settings.jamendoClientId);
  const playList = usePlayerStore((s) => s.playList);
  const setActivePage = usePlayerStore((s) => s.setActivePage);
  const showToast = usePlayerStore((s) => s.showToast);

  const readyPlatforms = lxSourceManager.getSupportedPlatforms();
  const [jamendoTag, setJamendoTag] = useState('');
  const [loading, setLoading] = useState(false);

  const tab: PlatformId = SEARCH_TABS.some((t) => t.id === searchActiveTab)
    ? searchActiveTab
    : 'wy';
  const cacheKey = tab === 'jamendo' ? `jamendo:${jamendoTag}` : tab;
  const cachedTracks: Track[] | undefined = searchResultsByTab[cacheKey];
  const tracks = cachedTracks ?? [];

  useEffect(() => {
    const q = submittedSearchQuery.trim();
    const canBrowseWithoutQuery =
      tab === 'jamendo' || tab === 'audius' || tab === 'curated' || tab === 'radio';

    if (!q && !canBrowseWithoutQuery) {
      return;
    }

    // Reuse cached results when switching back from another page
    if (cachedTracks && searchNonce === 0 && !q) {
      return;
    }
    if (cachedTracks && cachedTracks.length > 0 && searchNonce > 0) {
      // Only re-fetch if cache for this tab hasn't been populated for current search
      return;
    }

    let cancelled = false;
    const run = async () => {
      setLoading(true);
      try {
        let result: Track[] = [];
        if (tab === 'curated') {
          result = filterCuratedTracks('all', q);
        } else if (tab === 'jamendo') {
          result = await fetchJamendoTracks({
            query: q,
            tag: jamendoTag,
            clientId: jamendoClientId,
          });
        } else if (tab === 'audius') {
          result = await fetchAudiusTracks({ query: q });
        } else if (tab === 'radio') {
          result = await fetchRadioStations({ categoryId: 'featured', query: q });
        } else {
          result = await searchPlatformSongs(tab, q, 30);
        }
        if (!cancelled) {
          setSearchResultsForTab(cacheKey, result);
        }
      } catch (err) {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : '搜索失败，请稍后重试', 'error');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    submittedSearchQuery,
    searchNonce,
    tab,
    jamendoTag,
    jamendoClientId,
    cacheKey,
    cachedTracks,
    setSearchResultsForTab,
    showToast,
  ]);

  const currentTabRequiresSource =
    SEARCH_TABS.find((t) => t.id === tab)?.needsSource && !readyPlatforms.includes(tab);

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Search className="w-5 h-5 text-emerald-500" />
            <span>
              {submittedSearchQuery
                ? `「${submittedSearchQuery}」的搜索结果`
                : '全网搜索与独立乐库'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            当前来源：{PLATFORM_LABELS[tab] || tab} · 共 {tracks.length} 条结果
          </p>
        </div>

        {tracks.length > 0 && (
          <button
            type="button"
            onClick={() => void playList(tracks, 0)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 text-sm font-semibold shadow-md shadow-emerald-500/20"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>播放全部</span>
          </button>
        )}
      </div>

      {/* Platform / Source Tabs */}
      <div className="flex flex-wrap gap-2">
        {SEARCH_TABS.map((item) => {
          const active = tab === item.id;
          const locked = Boolean(item.needsSource && !readyPlatforms.includes(item.id));
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSearchActiveTab(item.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                active
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-700'
              }`}
            >
              <span>{item.label}</span>
              {locked && <span className="text-[10px] opacity-70">（未配源）</span>}
            </button>
          );
        })}
      </div>

      {/* Jamendo Genre Chips */}
      {tab === 'jamendo' && (
        <div className="flex flex-wrap gap-2">
          {JAMENDO_TAGS.map((tag) => (
            <button
              key={tag.id || 'all'}
              type="button"
              onClick={() => setJamendoTag(tag.id)}
              className={`rounded-xl px-3 py-1 text-xs font-medium transition-colors ${
                jamendoTag === tag.id
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-700'
              }`}
            >
              {tag.label}
            </button>
          ))}
        </div>
      )}

      {currentTabRequiresSource && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-amber-700 dark:text-amber-300">
            可先浏览「{PLATFORM_LABELS[tab]}」搜索列表；如需直接播放完整曲目，请先启用支持该平台的自定义音源。
          </span>
          <button
            type="button"
            onClick={() => setActivePage('sources')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 font-medium"
          >
            <PlugZap className="w-3.5 h-3.5" />
            <span>配置音源</span>
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
          <span>正在检索「{submittedSearchQuery || PLATFORM_LABELS[tab]}」...</span>
        </div>
      ) : (
        <TrackList
          tracks={tracks}
          emptyText={
            submittedSearchQuery
              ? `在 ${PLATFORM_LABELS[tab]} 中暂未找到「${submittedSearchQuery}」相关结果`
              : '请在顶部搜索框输入歌曲名、歌手或电台关键词后按回车搜索，或切换到独立乐库直接浏览'
          }
        />
      )}
    </div>
  );
};
