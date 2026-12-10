import React, { useEffect, useMemo, useState } from 'react';
import { Heart, Loader2, Play, Radio, RefreshCw, Search } from 'lucide-react';
import { EqualizerBars } from '../components/EqualizerBars';
import { fetchRadioStations, RADIO_CATEGORIES } from '../services/radioService';
import { usePlayerStore } from '../store/usePlayerStore';
import type { Track } from '../types/music';

export const RadioPage: React.FC = () => {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const searchQuery = usePlayerStore((s) => s.searchQuery);
  const favorites = usePlayerStore((s) => s.favorites);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const toggleFavorite = usePlayerStore((s) => s.toggleFavorite);
  const showToast = usePlayerStore((s) => s.showToast);

  const [categoryId, setCategoryId] = useState('featured');
  const [localQuery, setLocalQuery] = useState('');
  const [stations, setStations] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);

  const loadStations = async () => {
    setLoading(true);
    try {
      const list = await fetchRadioStations({
        categoryId,
        query: localQuery,
      });
      setStations(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '获取网络电台失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId]);

  const displayedStations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return stations;
    return stations.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.radioTags?.some((t) => t.toLowerCase().includes(q))
    );
  }, [stations, searchQuery]);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Radio className="w-5 h-5 text-emerald-500" />
            <span>全球网络电台 FM</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            支持高清直播音频流实时收听，随时陪伴工作、阅读与深夜时光
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadStations();
          }}
          className="flex items-center gap-2"
        >
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder="搜索电台名称..."
              className="w-48 sm:w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-3.5 py-2 text-sm font-medium"
          >
            查找
          </button>
          <button
            type="button"
            onClick={() => void loadStations()}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            title="刷新电台列表"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </form>
      </div>

      {/* Category chips */}
      <div className="flex flex-wrap gap-2">
        {RADIO_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryId(cat.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
              categoryId === cat.id
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-700'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Station Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
          <span>正在连接电台频道...</span>
        </div>
      ) : displayedStations.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 p-12 text-center text-sm text-slate-400">
          未找到符合条件的网络电台
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedStations.map((station) => {
            const active =
              currentTrack?.id === station.id && currentTrack?.platform === station.platform;
            const liked = favorites.some(
              (f) => f.id === station.id && f.platform === station.platform
            );

            return (
              <div
                key={station.id}
                onClick={() => void playTrack(station, displayedStations)}
                className={`group rounded-2xl border p-4 cursor-pointer transition-all flex items-start gap-3.5 ${
                  active
                    ? 'border-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/15 shadow-md'
                    : 'border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 hover:border-emerald-500/40'
                }`}
              >
                <div className="relative h-16 w-16 shrink-0 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800">
                  {station.cover ? (
                    <img
                      src={station.cover}
                      alt={station.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-slate-400">
                      <Radio className="w-6 h-6" />
                    </div>
                  )}
                  <div
                    className={`absolute inset-0 bg-slate-950/45 flex items-center justify-center transition-opacity ${
                      active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    {active ? (
                      <EqualizerBars paused={!isPlaying} />
                    ) : (
                      <Play className="w-5 h-5 text-white fill-white" />
                    )}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold truncate">{station.title}</h3>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(station);
                      }}
                      className={`p-1 rounded-lg shrink-0 ${
                        liked ? 'text-rose-500' : 'text-slate-400 hover:text-rose-500'
                      }`}
                      title="收藏电台"
                    >
                      <Heart className={`w-4 h-4 ${liked ? 'fill-rose-500' : ''}`} />
                    </button>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {station.artist}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="rounded-full bg-rose-500/15 text-rose-500 px-2 py-0.5 text-[10px] font-bold">
                      LIVE
                    </span>
                    {station.bitrate && (
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 text-[10px]">
                        {station.bitrate} kbps
                      </span>
                    )}
                    {station.radioTags?.slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 text-[10px]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
