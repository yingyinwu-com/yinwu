import React, { useEffect, useRef } from 'react';
import {
  ChevronDown,
  Heart,
  ListMusic,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { PLATFORM_LABELS } from '../services/platformMusicService';
import { usePlayerStore } from '../store/usePlayerStore';
import { findActiveLrcIndex, formatDuration } from '../utils/lrcParser';

export const ImmersivePlayer: React.FC = () => {
  const immersiveOpen = usePlayerStore((s) => s.immersiveOpen);
  const setImmersiveOpen = usePlayerStore((s) => s.setImmersiveOpen);
  const setQueueOpen = usePlayerStore((s) => s.setQueueOpen);
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const lyrics = usePlayerStore((s) => s.lyrics);
  const playMode = usePlayerStore((s) => s.settings.playMode);
  const favorites = usePlayerStore((s) => s.favorites);

  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const nextTrack = usePlayerStore((s) => s.nextTrack);
  const prevTrack = usePlayerStore((s) => s.prevTrack);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const cyclePlayMode = usePlayerStore((s) => s.cyclePlayMode);
  const toggleFavorite = usePlayerStore((s) => s.toggleFavorite);

  const lyricContainerRef = useRef<HTMLDivElement | null>(null);
  const activeLineIdx = findActiveLrcIndex(lyrics, currentTime);

  useEffect(() => {
    if (!immersiveOpen || activeLineIdx < 0 || !lyricContainerRef.current) return;
    const activeEl = lyricContainerRef.current.querySelector<HTMLElement>(
      `[data-lrc-idx="${activeLineIdx}"]`
    );
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLineIdx, immersiveOpen]);

  if (!immersiveOpen || !currentTrack) return null;

  const isLive = Boolean(currentTrack.isLive);
  const effectiveDuration = isLive ? 0 : Math.max(duration, currentTrack.duration || 0);
  const progressPct =
    !isLive && effectiveDuration > 0
      ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100))
      : 0;
  const isLiked = favorites.some(
    (f) => f.id === currentTrack.id && f.platform === currentTrack.platform
  );
  const ModeIcon =
    playMode === 'single' ? Repeat1 : playMode === 'shuffle' ? Shuffle : Repeat;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white overflow-hidden safe-top safe-bottom">
      {/* Dynamic Gaussian-blurred ambient cover aura */}
      {currentTrack.cover && (
        <div
          aria-hidden="true"
          className="absolute inset-0 scale-125 opacity-45 blur-3xl transition-all duration-700 pointer-events-none"
          style={{
            backgroundImage: `url("${currentTrack.cover}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-slate-950/65 via-slate-950/75 to-slate-950/95 pointer-events-none"
      />

      {/* Top header */}
      <header className="relative z-10 flex items-center justify-between px-4 sm:px-8 py-4">
        <button
          type="button"
          onClick={() => setImmersiveOpen(false)}
          className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md transition-colors"
          aria-label="收起播放页"
        >
          <ChevronDown className="w-5 h-5" />
        </button>

        <div className="text-center min-w-0 px-4">
          <div className="flex items-center justify-center gap-2">
            <span className="text-xs uppercase tracking-wider text-emerald-300 font-medium">
              {PLATFORM_LABELS[currentTrack.platform] || currentTrack.platform}
            </span>
            {isLive && (
              <span className="rounded-full bg-rose-500/25 text-rose-300 px-2 py-0.5 text-[10px] font-bold">
                LIVE
              </span>
            )}
          </div>
          <p className="text-xs text-slate-300/80 truncate mt-0.5">
            {currentTrack.album}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setQueueOpen(true)}
          className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md transition-colors"
          aria-label="播放队列"
        >
          <ListMusic className="w-5 h-5" />
        </button>
      </header>

      {/* Main content: Vinyl disc + LRC lyrics */}
      <main className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 px-6 sm:px-12 py-4 items-center overflow-hidden">
        {/* Left: Vinyl Turntable */}
        <div className="flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center">
            {/* Stylus arm */}
            <div
              className={`hidden sm:block absolute -top-6 right-4 z-20 w-24 h-2 origin-top-right rounded-full bg-gradient-to-r from-slate-200 to-slate-400 shadow-lg transition-transform duration-500 ${
                isPlaying ? '-rotate-12' : '-rotate-45'
              }`}
            />

            {/* Outer Vinyl Disc */}
            <div
              className={`relative w-56 h-56 sm:w-72 sm:h-72 md:w-80 md:h-80 rounded-full p-7 sm:p-9 bg-gradient-to-br from-slate-800 via-slate-950 to-slate-900 shadow-[0_24px_80px_rgba(0,0,0,0.75)] ring-4 ring-white/10 flex items-center justify-center ${
                isPlaying ? 'yinwu-vinyl-spinning' : 'yinwu-vinyl-paused'
              }`}
            >
              {/* Vinyl grooves */}
              <div className="absolute inset-3 rounded-full border border-white/5 pointer-events-none" />
              <div className="absolute inset-6 rounded-full border border-white/5 pointer-events-none" />
              <div className="absolute inset-9 rounded-full border border-white/5 pointer-events-none" />

              {/* Inner artwork */}
              <div className="relative w-full h-full rounded-full overflow-hidden ring-2 ring-white/15 bg-slate-800 flex items-center justify-center">
                {currentTrack.cover ? (
                  <img
                    src={currentTrack.cover}
                    alt={currentTrack.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Radio className="w-16 h-16 text-emerald-400" />
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 text-center max-w-md px-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">
              {currentTrack.title}
            </h1>
            <p className="text-sm text-slate-300 mt-1 truncate">
              {currentTrack.artist}
            </p>
          </div>
        </div>

        {/* Right: Synchronized LRC Lyrics */}
        <div
          ref={lyricContainerRef}
          className="h-56 sm:h-72 lg:h-[420px] overflow-y-auto px-4 py-12 text-center space-y-4 mask-fade"
        >
          {lyrics.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400/80 text-sm space-y-2">
              <p>{isLive ? '正在收听实时网络广播电台' : '暂无同步歌词，尽享纯粹旋律'}</p>
              {currentTrack.radioTags && currentTrack.radioTags.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2 mt-2">
                  {currentTrack.radioTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-white/10 px-3 py-1 text-xs text-emerald-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            lyrics.map((line, idx) => {
              const isActive = idx === activeLineIdx;
              return (
                <p
                  key={`${line.time}-${idx}`}
                  data-lrc-idx={idx}
                  onClick={() => !isLive && seekTo(line.time)}
                  className={`cursor-pointer transition-all duration-300 leading-relaxed ${
                    isActive
                      ? 'text-lg sm:text-xl font-semibold text-emerald-300 scale-105'
                      : 'text-sm sm:text-base text-slate-300/60 hover:text-slate-100'
                  }`}
                >
                  {line.text}
                </p>
              );
            })
          )}
        </div>
      </main>

      {/* Bottom full controls */}
      <footer className="relative z-10 max-w-2xl w-full mx-auto px-6 pb-6 pt-2">
        <div className="flex items-center gap-3 text-xs tabular-nums text-slate-300/80">
          <span className="w-11 text-right">
            {isLive ? 'LIVE' : formatDuration(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={effectiveDuration > 0 ? effectiveDuration : 100}
            step={0.5}
            disabled={isLive || effectiveDuration <= 0}
            value={isLive ? 0 : Math.min(currentTime, effectiveDuration || 100)}
            onChange={(e) => seekTo(Number(e.target.value))}
            aria-label="沉浸播放进度"
            className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer accent-emerald-400"
            style={{
              background: isLive
                ? 'linear-gradient(90deg, #f43f5e, #10b981)'
                : `linear-gradient(90deg, #34d399 ${progressPct}%, rgba(255,255,255,0.2) ${progressPct}%)`,
            }}
          />
          <span className="w-11">
            {isLive ? '直播中' : formatDuration(effectiveDuration)}
          </span>
        </div>

        <div className="mt-4 flex items-center justify-center gap-6 sm:gap-8">
          <button
            type="button"
            onClick={cyclePlayMode}
            className="p-2.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            title="播放模式"
          >
            <ModeIcon className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => void prevTrack()}
            className="p-3 rounded-full text-white hover:bg-white/10 transition-colors"
            title="上一首"
          >
            <SkipBack className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={() => void togglePlayPause()}
            className="h-14 w-14 rounded-full bg-emerald-500 hover:bg-emerald-400 text-white shadow-xl shadow-emerald-500/30 flex items-center justify-center transition-transform active:scale-95"
            title={isPlaying ? '暂停' : '播放'}
          >
            {isPlaying ? (
              <Pause className="w-7 h-7 fill-white" />
            ) : (
              <Play className="w-7 h-7 fill-white ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void nextTrack()}
            className="p-3 rounded-full text-white hover:bg-white/10 transition-colors"
            title="下一首"
          >
            <SkipForward className="w-6 h-6" />
          </button>

          <button
            type="button"
            onClick={() => toggleFavorite(currentTrack)}
            className={`p-2.5 rounded-full hover:bg-white/10 transition-colors ${
              isLiked ? 'text-rose-400' : 'text-slate-300 hover:text-white'
            }`}
            title="红心收藏"
          >
            <Heart className={`w-5 h-5 ${isLiked ? 'fill-rose-400' : ''}`} />
          </button>
        </div>
      </footer>
    </div>
  );
};
