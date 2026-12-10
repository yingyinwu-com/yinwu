import React, { useMemo, useState } from 'react';
import { Play, Radio, Sparkles } from 'lucide-react';
import { TrackList } from '../components/TrackList';
import { CURATED_CATEGORIES, filterCuratedTracks } from '../services/curatedCatalog';
import { BUILTIN_RADIO_STATIONS } from '../services/radioService';
import { usePlayerStore } from '../store/usePlayerStore';

export const DiscoverPage: React.FC = () => {
  const searchQuery = usePlayerStore((s) => s.searchQuery);
  const history = usePlayerStore((s) => s.history);
  const playList = usePlayerStore((s) => s.playList);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const setActivePage = usePlayerStore((s) => s.setActivePage);

  const [category, setCategory] = useState('all');

  const curatedList = useMemo(
    () => filterCuratedTracks(category, searchQuery),
    [category, searchQuery]
  );

  const quickStations = BUILTIN_RADIO_STATIONS.slice(0, 4);

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 text-white p-6 sm:p-8 shadow-xl">
        <div className="absolute -right-12 -top-12 w-64 h-64 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-3 py-1 text-xs font-medium text-emerald-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>纯粹本地聆听 · 开箱即享</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight">
            在静谧的音屋里，遇见好声音
          </h2>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
            精选传世民乐、公共领域古典钢琴曲与全球实时网络广播电台，支持自定义音源脚本扩展，数据全部留存本地设备。
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void playList(curatedList, 0)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white px-4 py-2.5 text-sm font-semibold shadow-lg shadow-emerald-500/25 transition-colors"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>立即聆听精选集</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('sources')}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 text-white px-4 py-2.5 text-sm font-medium backdrop-blur-sm transition-colors"
            >
              <span>管理自定义音源</span>
            </button>
          </div>
        </div>
      </section>

      {/* Live Radio Quick Picks */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold flex items-center gap-2">
            <Radio className="w-4 h-4 text-emerald-500" />
            <span>热门实时电台</span>
          </h3>
          <button
            type="button"
            onClick={() => setActivePage('radio')}
            className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            浏览全部电台 →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {quickStations.map((station) => (
            <div
              key={station.id}
              onClick={() => void playTrack(station, quickStations)}
              className="group flex items-center gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 p-3 cursor-pointer hover:border-emerald-500/50 transition-all"
            >
              <div className="relative h-14 w-14 shrink-0 rounded-xl overflow-hidden">
                <img
                  src={station.cover}
                  alt={station.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <Play className="w-5 h-5 text-white fill-white" />
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold">{station.title}</p>
                </div>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {station.artist}
                </p>
                <span className="inline-block mt-1 rounded-full bg-rose-500/15 text-rose-500 px-1.5 py-0.5 text-[10px] font-semibold">
                  LIVE · {station.radioCountry}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent History Quick Strip */}
      {history.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold">最近聆听</h3>
            <button
              type="button"
              onClick={() => setActivePage('library')}
              className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              查看全部（{history.length}）→
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {history.slice(0, 5).map((track) => (
              <button
                key={`${track.platform}-${track.id}`}
                type="button"
                onClick={() => void playTrack(track, history)}
                className="text-left group rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 p-2.5 hover:border-emerald-500/50 transition-all"
              >
                <div className="relative aspect-square rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 mb-2">
                  {track.cover && (
                    <img
                      src={track.cover}
                      alt={track.title}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                    />
                  )}
                  <div className="absolute right-2 bottom-2 h-8 w-8 rounded-full bg-emerald-500 text-white shadow-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Play className="w-4 h-4 fill-white ml-0.5" />
                  </div>
                </div>
                <p className="truncate text-xs font-semibold">{track.title}</p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {track.artist}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Curated Free Catalog */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold">精选免费曲库</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              中国传统民乐名曲与公共领域古典佳作，点击即刻播放
            </p>
          </div>

          <div className="flex items-center gap-2">
            {CURATED_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                  category === cat.id
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <TrackList tracks={curatedList} emptyText="未找到匹配的精选曲目" />
      </section>
    </div>
  );
};
