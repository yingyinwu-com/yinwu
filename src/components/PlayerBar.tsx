import React, { useState } from 'react';
import {
  ChevronUp,
  Clock,
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePlayerStore } from '../store/usePlayerStore';
import { formatDuration } from '../utils/lrcParser';

const SLEEP_OPTIONS = [
  { label: '关闭定时', minutes: null },
  { label: '15 分钟', minutes: 15 },
  { label: '30 分钟', minutes: 30 },
  { label: '45 分钟', minutes: 45 },
  { label: '60 分钟', minutes: 60 },
];

export const PlayerBar: React.FC = () => {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isLoadingTrack = usePlayerStore((s) => s.isLoadingTrack);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.settings.volume);
  const muted = usePlayerStore((s) => s.muted);
  const playMode = usePlayerStore((s) => s.settings.playMode);
  const sleepTimerMinutes = usePlayerStore((s) => s.sleepTimerMinutes);
  const favorites = usePlayerStore((s) => s.favorites);
  const queue = usePlayerStore((s) => s.queue);

  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const nextTrack = usePlayerStore((s) => s.nextTrack);
  const prevTrack = usePlayerStore((s) => s.prevTrack);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const cyclePlayMode = usePlayerStore((s) => s.cyclePlayMode);
  const toggleFavorite = usePlayerStore((s) => s.toggleFavorite);
  const setImmersiveOpen = usePlayerStore((s) => s.setImmersiveOpen);
  const setQueueOpen = usePlayerStore((s) => s.setQueueOpen);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);

  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const [draggingTime, setDraggingTime] = useState<number | null>(null);

  const isLive = Boolean(currentTrack?.isLive);
  const effectiveDuration = isLive ? 0 : Math.max(duration, currentTrack?.duration ?? 0);
  const displayTime = draggingTime !== null ? draggingTime : currentTime;
  const progressPct =
    !isLive && effectiveDuration > 0
      ? Math.min(100, Math.max(0, (displayTime / effectiveDuration) * 100))
      : 0;

  const isLiked = currentTrack
    ? favorites.some((f) => f.id === currentTrack.id && f.platform === currentTrack.platform)
    : false;

  const ModeIcon =
    playMode === 'single' ? Repeat1 : playMode === 'shuffle' ? Shuffle : Repeat;

  return (
    <footer className="relative z-30 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl px-3 sm:px-5 py-2.5 select-none">
      {/* Progress slider bar on top edge */}
      <div className="absolute top-0 left-0 right-0 -translate-y-1/2 px-0 group">
        <input
          type="range"
          min={0}
          max={effectiveDuration > 0 ? effectiveDuration : 100}
          step={0.5}
          disabled={!currentTrack || isLive || effectiveDuration <= 0}
          value={isLive ? 0 : Math.min(displayTime, effectiveDuration || 100)}
          onChange={(e) => {
            const val = Number(e.target.value);
            setDraggingTime(val);
            seekTo(val);
          }}
          onMouseUp={() => setDraggingTime(null)}
          onTouchEnd={() => setDraggingTime(null)}
          aria-label="播放进度"
          className="w-full h-1.5 appearance-none bg-slate-200 dark:bg-slate-800 cursor-pointer accent-emerald-500 disabled:cursor-default"
          style={{
            background: isLive
              ? 'linear-gradient(90deg, rgba(244,63,94,0.45), rgba(16,185,129,0.45))'
              : `linear-gradient(90deg, #10b981 ${progressPct}%, rgba(148,163,184,0.22) ${progressPct}%)`,
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-3 pt-0.5">
        {/* Left: Cover & Track meta */}
        <div className="flex items-center gap-3 min-w-0 flex-1 sm:flex-initial sm:w-72">
          <button
            type="button"
            disabled={!currentTrack}
            onClick={() => currentTrack && setImmersiveOpen(true)}
            className="group relative h-12 w-12 shrink-0 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 shadow-md focus:outline-none disabled:opacity-60"
            title="展开全屏沉浸播放"
          >
            {currentTrack?.cover ? (
              <img
                src={currentTrack.cover}
                alt={currentTrack.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-slate-400">
                <Radio className="w-5 h-5" />
              </div>
            )}
            {currentTrack && (
              <div className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                <ChevronUp className="w-5 h-5 text-white" />
              </div>
            )}
          </button>

          <div
            className="min-w-0 flex-1 cursor-pointer"
            onClick={() => currentTrack && setImmersiveOpen(true)}
          >
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {currentTrack ? currentTrack.title : '音屋 · 静候聆听'}
              </p>
              {isLive && (
                <span className="shrink-0 rounded-full bg-rose-500/15 text-rose-500 px-1.5 py-0.5 text-[10px] font-bold">
                  LIVE
                </span>
              )}
            </div>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {currentTrack ? currentTrack.artist : '选择一首曲目或电台开始播放'}
            </p>
          </div>

          {currentTrack && (
            <button
              type="button"
              onClick={() => toggleFavorite(currentTrack)}
              className={`hidden sm:inline-flex p-1.5 rounded-lg transition-colors ${
                isLiked
                  ? 'text-rose-500'
                  : 'text-slate-400 hover:text-rose-500'
              }`}
              title={isLiked ? '取消收藏' : '红心收藏'}
            >
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-500' : ''}`} />
            </button>
          )}
        </div>

        {/* Center: Transport controls */}
        <div className="flex items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={cyclePlayMode}
            className="hidden sm:inline-flex p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="切换播放模式"
          >
            <ModeIcon className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => void prevTrack()}
            className="hidden sm:inline-flex p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="上一首"
          >
            <SkipBack className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => void togglePlayPause()}
            className="h-10 w-10 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/25 flex items-center justify-center transition-transform active:scale-95"
            title={isPlaying ? '暂停' : '播放'}
          >
            {isLoadingTrack ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-5 h-5 fill-white" />
            ) : (
              <Play className="w-5 h-5 fill-white ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void nextTrack()}
            className="p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="下一首"
          >
            <SkipForward className="w-5 h-5" />
          </button>

          <span className="hidden lg:inline-block text-xs tabular-nums text-slate-400 ml-2 w-24">
            {isLive
              ? '实时直播'
              : `${formatDuration(currentTime)} / ${formatDuration(effectiveDuration)}`}
          </span>
        </div>

        {/* Right: Volume, Sleep timer & Queue */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2.5 sm:w-64">
          {/* Volume slider (desktop) */}
          <div className="hidden md:flex items-center gap-1.5 w-28">
            <button
              type="button"
              onClick={toggleMute}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              title={muted ? '取消静音' : '静音'}
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="音量调节"
              className="w-full h-1.5 accent-emerald-500 cursor-pointer"
            />
          </div>

          {/* Sleep timer */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSleepMenuOpen((v) => !v)}
              className={`p-2 rounded-xl transition-colors flex items-center gap-1 text-xs ${
                sleepTimerMinutes
                  ? 'bg-emerald-500/15 text-emerald-500 font-medium'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="睡眠定时"
            >
              <Clock className="w-4 h-4" />
              {sleepTimerMinutes && (
                <span className="hidden sm:inline">{sleepTimerMinutes}m</span>
              )}
            </button>

            {sleepMenuOpen && (
              <div className="absolute bottom-12 right-0 w-36 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-1.5 z-50">
                <p className="px-2.5 py-1 text-[11px] font-medium text-slate-400">
                  睡眠定时停止
                </p>
                {SLEEP_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setSleepTimer(opt.minutes);
                      setSleepMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs transition-colors ${
                      sleepTimerMinutes === opt.minutes
                        ? 'bg-emerald-500 text-white font-medium'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Queue drawer trigger */}
          <button
            type="button"
            onClick={() => setQueueOpen(true)}
            className="relative p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="播放队列"
          >
            <ListMusic className="w-4 h-4" />
            {queue.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500 text-white text-[10px] font-semibold flex items-center justify-center">
                {queue.length > 99 ? '99+' : queue.length}
              </span>
            )}
          </button>
        </div>
      </div>
    </footer>
  );
};
