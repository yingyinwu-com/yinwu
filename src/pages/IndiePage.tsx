import React, { useEffect, useState } from 'react';
import { Disc3, Loader2, Play, RefreshCw, Search } from 'lucide-react';
import { TrackList } from '../components/TrackList';
import {
  fetchAudiusTracks,
  fetchJamendoTracks,
  JAMENDO_TAGS,
} from '../services/indieMusicService';
import { usePlayerStore } from '../store/usePlayerStore';
import type { Track } from '../types/music';

export const IndiePage: React.FC = () => {
  const jamendoClientId = usePlayerStore((s) => s.settings.jamendoClientId);
  const playList = usePlayerStore((s) => s.playList);
  const showToast = usePlayerStore((s) => s.showToast);

  const [provider, setProvider] = useState<'jamendo' | 'audius'>('jamendo');
  const [selectedTag, setSelectedTag] = useState('');
  const [keyword, setKeyword] = useState('');
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);

  const loadTracks = async (overrideQuery?: string) => {
    setLoading(true);
    try {
      const q = overrideQuery !== undefined ? overrideQuery : keyword;
      const res =
        provider === 'jamendo'
          ? await fetchJamendoTracks({
              tag: selectedTag,
              query: q,
              clientId: jamendoClientId,
            })
          : await fetchAudiusTracks({
              query: q,
            });
      setTracks(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '加载独立乐库失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTracks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, selectedTag]);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Disc3 className="w-5 h-5 text-emerald-500" />
            <span>全球独立音乐人乐库</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            探索来自世界各地独立创作者的原创好声音，免费在线畅听
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800/80 p-1">
          <button
            type="button"
            onClick={() => setProvider('jamendo')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              provider === 'jamendo'
                ? 'bg-emerald-500 text-white shadow'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Jamendo 乐库
          </button>
          <button
            type="button"
            onClick={() => setProvider('audius')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              provider === 'audius'
                ? 'bg-emerald-500 text-white shadow'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Audius 热门榜
          </button>
        </div>
      </div>

      {/* Search & action bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void loadTracks();
        }}
        className="flex flex-wrap items-center gap-2.5"
      >
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={
              provider === 'jamendo'
                ? '搜索 Jamendo 曲名、风格或关键词...'
                : '搜索 Audius 独立音乐或创作者...'
            }
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <button
          type="submit"
          className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 text-sm font-medium transition-colors"
        >
          搜索
        </button>

        <button
          type="button"
          onClick={() => void loadTracks()}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="刷新"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>

        {tracks.length > 0 && (
          <button
            type="button"
            onClick={() => void playList(tracks, 0)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-sm font-medium"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>全部播放</span>
          </button>
        )}
      </form>

      {/* Jamendo Category Chips */}
      {provider === 'jamendo' && (
        <div className="flex flex-wrap gap-2">
          {JAMENDO_TAGS.map((tag) => (
            <button
              key={tag.id || 'all'}
              type="button"
              onClick={() => setSelectedTag(tag.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedTag === tag.id
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-slate-700'
              }`}
            >
              {tag.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400 gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
          <span>正在获取独立乐库曲目...</span>
        </div>
      ) : (
        <TrackList tracks={tracks} emptyText="暂无匹配的独立音乐曲目" />
      )}
    </div>
  );
};
