import React, { useState } from 'react';
import { Heart, ListPlus, Play, Plus, Radio, Trash2 } from 'lucide-react';
import { PLATFORM_LABELS } from '../services/platformMusicService';
import { usePlayerStore } from '../store/usePlayerStore';
import type { Track } from '../types/music';
import { formatDuration } from '../utils/lrcParser';
import { EqualizerBars } from './EqualizerBars';

interface TrackListProps {
  tracks: Track[];
  emptyText?: string;
  onRemoveTrack?: (track: Track) => void;
  showPlatformBadge?: boolean;
}

export const TrackList: React.FC<TrackListProps> = ({
  tracks,
  emptyText = '暂无曲目',
  onRemoveTrack,
  showPlatformBadge = true,
}) => {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const toggleFavorite = usePlayerStore((s) => s.toggleFavorite);
  const favorites = usePlayerStore((s) => s.favorites);
  const addToQueueNext = usePlayerStore((s) => s.addToQueueNext);
  const playlists = usePlayerStore((s) => s.playlists);
  const addTrackToUserPlaylist = usePlayerStore((s) => s.addTrackToUserPlaylist);
  const createUserPlaylist = usePlayerStore((s) => s.createUserPlaylist);

  const [pickerTrack, setPickerTrack] = useState<Track | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  if (tracks.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-white/60 dark:bg-slate-900/40 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
        {emptyText}
      </div>
    );
  }

  return (
    <>
      <div className="divide-y divide-slate-200/70 dark:divide-slate-800/70 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 backdrop-blur-sm overflow-hidden">
        {tracks.map((track, idx) => {
          const isCurrent =
            currentTrack?.id === track.id && currentTrack?.platform === track.platform;
          const liked = favorites.some(
            (f) => f.id === track.id && f.platform === track.platform
          );

          return (
            <div
              key={`${track.platform}-${track.id}-${idx}`}
              onClick={() => void playTrack(track, tracks)}
              className={`group flex items-center gap-3 px-3 sm:px-4 py-2.5 cursor-pointer transition-colors ${
                isCurrent
                  ? 'bg-emerald-500/10 dark:bg-emerald-500/15'
                  : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
              }`}
            >
              {/* Index or 3-bar dynamic equalizer */}
              <div className="w-6 shrink-0 flex items-center justify-center text-xs font-medium text-slate-400">
                {isCurrent ? (
                  <EqualizerBars paused={!isPlaying} />
                ) : (
                  <span>{idx + 1}</span>
                )}
              </div>

              {/* Cover with hover play overlay */}
              <div className="relative h-11 w-11 shrink-0 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 shadow-sm">
                {track.cover ? (
                  <img
                    src={track.cover}
                    alt={track.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-slate-400">
                    <Radio className="w-5 h-5" />
                  </div>
                )}
                <div
                  className={`absolute inset-0 bg-slate-950/45 flex items-center justify-center transition-opacity ${
                    isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <Play className="w-4 h-4 text-white fill-white" />
                </div>
              </div>

              {/* Title & artist */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p
                    className={`truncate text-sm font-medium ${
                      isCurrent
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {track.title}
                  </p>
                  {track.isLive && (
                    <span className="shrink-0 rounded-full bg-rose-500/15 text-rose-500 px-1.5 py-0.5 text-[10px] font-semibold">
                      LIVE
                    </span>
                  )}
                  {showPlatformBadge && (
                    <span className="hidden sm:inline-block shrink-0 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 text-[10px]">
                      {PLATFORM_LABELS[track.platform] || track.platform}
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {track.artist}
                  {track.album ? ` · ${track.album}` : ''}
                </p>
              </div>

              {/* Duration */}
              <div className="hidden md:block text-xs tabular-nums text-slate-400 w-12 text-right">
                {track.isLive ? '直播' : formatDuration(track.duration)}
              </div>

              {/* Quick actions */}
              <div
                className="flex items-center gap-1 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => toggleFavorite(track)}
                  title={liked ? '取消收藏' : '红心收藏'}
                  className={`p-2 rounded-lg transition-colors ${
                    liked
                      ? 'text-rose-500 hover:bg-rose-500/10'
                      : 'text-slate-400 hover:text-rose-500 hover:bg-slate-200/70 dark:hover:bg-slate-700/60'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${liked ? 'fill-rose-500' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() => addToQueueNext(track)}
                  title="下一首播放"
                  className="hidden sm:inline-flex p-2 rounded-lg text-slate-400 hover:text-emerald-500 hover:bg-slate-200/70 dark:hover:bg-slate-700/60 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setPickerTrack(track)}
                  title="添加到自建歌单"
                  className="p-2 rounded-lg text-slate-400 hover:text-emerald-500 hover:bg-slate-200/70 dark:hover:bg-slate-700/60 transition-colors"
                >
                  <ListPlus className="w-4 h-4" />
                </button>

                {onRemoveTrack && (
                  <button
                    type="button"
                    onClick={() => onRemoveTrack(track)}
                    title="移除"
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add-to-playlist modal */}
      {pickerTrack && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => setPickerTrack(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              收藏到自建歌单
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
              {pickerTrack.title} - {pickerTrack.artist}
            </p>

            <div className="mt-4 flex gap-2">
              <input
                type="text"
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                placeholder="输入新歌单名称..."
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newPlaylistName.trim()) return;
                  createUserPlaylist(newPlaylistName, pickerTrack);
                  setNewPlaylistName('');
                  setPickerTrack(null);
                }}
                className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-3.5 py-2 text-sm font-medium transition-colors"
              >
                新建并添加
              </button>
            </div>

            <div className="mt-4 max-h-56 overflow-y-auto space-y-1.5">
              {playlists.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">
                  暂无自建歌单，请在上方创建
                </p>
              ) : (
                playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      addTrackToUserPlaylist(pl.id, pickerTrack);
                      setPickerTrack(null);
                    }}
                    className="w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm bg-slate-50 hover:bg-emerald-500/10 dark:bg-slate-800/70 dark:hover:bg-emerald-500/20 text-slate-800 dark:text-slate-200 transition-colors"
                  >
                    <span className="truncate font-medium">{pl.name}</span>
                    <span className="text-xs text-slate-400 shrink-0 ml-2">
                      {pl.tracks.length} 首
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
