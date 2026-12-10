import React, { useMemo, useState } from 'react';
import { FolderPlus, Heart, History, ListMusic, Play, Trash2 } from 'lucide-react';
import { TrackList } from '../components/TrackList';
import { usePlayerStore } from '../store/usePlayerStore';

export const LibraryPage: React.FC = () => {
  const favorites = usePlayerStore((s) => s.favorites);
  const playlists = usePlayerStore((s) => s.playlists);
  const history = usePlayerStore((s) => s.history);
  const playList = usePlayerStore((s) => s.playList);
  const toggleFavorite = usePlayerStore((s) => s.toggleFavorite);
  const createUserPlaylist = usePlayerStore((s) => s.createUserPlaylist);
  const deleteUserPlaylist = usePlayerStore((s) => s.deleteUserPlaylist);
  const removeTrackFromUserPlaylist = usePlayerStore((s) => s.removeTrackFromUserPlaylist);
  const clearHistory = usePlayerStore((s) => s.clearHistory);

  const [tab, setTab] = useState<'favorites' | 'playlists' | 'history'>('favorites');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [localFilter, setLocalFilter] = useState('');

  const filterByQuery = <T extends { title: string; artist: string }>(list: T[]): T[] => {
    const q = localFilter.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.title.toLowerCase().includes(q) || item.artist.toLowerCase().includes(q)
    );
  };

  const activeUserPlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) || playlists[0] || null,
    [playlists, selectedPlaylistId]
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-bold">我的音乐空间</h2>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={localFilter}
            onChange={(e) => setLocalFilter(e.target.value)}
            placeholder="筛选收藏或历史..."
            className="w-44 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
          />
          <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => setTab('favorites')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'favorites'
                ? 'bg-emerald-500 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>红心收藏 ({favorites.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('playlists')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'playlists'
                ? 'bg-emerald-500 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>自建歌单 ({playlists.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'history'
                ? 'bg-emerald-500 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>最近播放 ({history.length})</span>
          </button>
        </div>
        </div>
      </div>

      {tab === 'favorites' && (
        <div className="space-y-4">
          {favorites.length > 0 && (
            <button
              type="button"
              onClick={() => void playList(favorites, 0)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 text-sm font-semibold"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>播放全部收藏</span>
            </button>
          )}
          <TrackList
            tracks={filterByQuery(favorites)}
            emptyText="还没有红心收藏，点击任意歌曲旁的心形图标即可收藏"
            onRemoveTrack={(t) => toggleFavorite(t)}
          />
        </div>
      )}

      {tab === 'playlists' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newName.trim()) return;
              const created = createUserPlaylist(newName);
              setSelectedPlaylistId(created.id);
              setNewName('');
            }}
            className="flex gap-2 max-w-md"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="输入新自建歌单名称..."
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 text-sm font-medium shrink-0"
            >
              <FolderPlus className="w-4 h-4" />
              <span>创建歌单</span>
            </button>
          </form>

          {playlists.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 p-12 text-center text-sm text-slate-400">
              暂无自建歌单，请在上方创建一个专属歌单
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
              <div className="space-y-2">
                {playlists.map((pl) => {
                  const active = activeUserPlaylist?.id === pl.id;
                  return (
                    <div
                      key={pl.id}
                      onClick={() => setSelectedPlaylistId(pl.id)}
                      className={`flex items-center justify-between rounded-2xl px-3.5 py-3 cursor-pointer border transition-colors ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/10'
                          : 'border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 hover:border-emerald-500/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{pl.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {pl.tracks.length} 首曲目
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteUserPlaylist(pl.id);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                        title="删除歌单"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="lg:col-span-3 space-y-4">
                {activeUserPlaylist && (
                  <>
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold">
                        {activeUserPlaylist.name}（{activeUserPlaylist.tracks.length} 首）
                      </h3>
                      {activeUserPlaylist.tracks.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void playList(activeUserPlaylist.tracks, 0)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 text-white px-3.5 py-1.5 text-xs font-semibold"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          <span>播放歌单</span>
                        </button>
                      )}
                    </div>
                    <TrackList
                      tracks={filterByQuery(activeUserPlaylist.tracks)}
                      emptyText="该歌单暂无歌曲，可在曲目列表点击「添加到自建歌单」"
                      onRemoveTrack={(t) =>
                        removeTrackFromUserPlaylist(activeUserPlaylist.id, t.id, t.platform)
                      }
                    />
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-4">
          {history.length > 0 && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void playList(history, 0)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 text-sm font-semibold"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>播放最近曲目</span>
              </button>
              <button
                type="button"
                onClick={clearHistory}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm text-slate-500 hover:text-rose-500"
              >
                <Trash2 className="w-4 h-4" />
                <span>清空记录</span>
              </button>
            </div>
          )}
          <TrackList
            tracks={filterByQuery(history)}
            emptyText="暂无播放历史（最多自动保存最近 120 首）"
          />
        </div>
      )}
    </div>
  );
};
