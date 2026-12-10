import Hls from 'hls.js';
import { needsAudioProxy, registerAudioStream } from '../bridge/nativeBridge';
import type { Track } from '../types/music';

export interface AudioEngineCallbacks {
  onTimeUpdate: (currentTime: number, duration: number) => void;
  onEnded: () => void;
  onPlayStateChange: (isPlaying: boolean) => void;
  onError: (message: string) => void;
  onNext: () => void;
  onPrev: () => void;
}

/**
 * Manages HTML5 `<audio>` + `hls.js` lifecycle, local audio proxy routing for
 * anti-hotlink/http:// streams, and OS MediaSession lockscreen metadata.
 */
class AudioEngine {
  private audio: HTMLAudioElement | null = null;
  private hls: Hls | null = null;
  private callbacks: AudioEngineCallbacks | null = null;
  private loadSeq = 0;
  private intentionalStop = false;

  init(callbacks: AudioEngineCallbacks): void {
    this.callbacks = callbacks;
    if (this.audio || typeof document === 'undefined') return;

    const audio = new Audio();
    audio.preload = 'auto';
    // Do NOT set `crossOrigin = 'anonymous'` on HTMLAudioElement:
    // most music CDNs do not send CORS headers and setting it blocks playback.

    audio.addEventListener('timeupdate', () => {
      if (this.intentionalStop) return;
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      this.callbacks?.onTimeUpdate(audio.currentTime || 0, dur);
    });

    audio.addEventListener('durationchange', () => {
      if (this.intentionalStop) return;
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      this.callbacks?.onTimeUpdate(audio.currentTime || 0, dur);
    });

    audio.addEventListener('play', () => {
      this.intentionalStop = false;
      this.callbacks?.onPlayStateChange(true);
      this.updateMediaSessionState('playing');
    });

    audio.addEventListener('playing', () => {
      this.intentionalStop = false;
      this.callbacks?.onPlayStateChange(true);
      this.updateMediaSessionState('playing');
    });

    audio.addEventListener('pause', () => {
      this.callbacks?.onPlayStateChange(false);
      this.updateMediaSessionState('paused');
    });

    audio.addEventListener('ended', () => {
      this.callbacks?.onEnded();
    });

    audio.addEventListener('error', () => {
      if (this.intentionalStop) return;
      const currentAttr = audio.getAttribute('src');
      if (!currentAttr) return;
      this.callbacks?.onError('当前音频流无法播放，请尝试切换其他歌曲或音源');
    });

    this.audio = audio;
    this.registerMediaSessionHandlers();
  }

  private destroyHls(): void {
    if (this.hls) {
      this.hls.destroy();
      this.hls = null;
    }
  }

  private registerMediaSessionHandlers(): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => {
        void this.play();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        this.pause();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        this.callbacks?.onPrev();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        this.callbacks?.onNext();
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') {
          this.seek(details.seekTime);
        }
      });
    } catch {
      // Ignore unsupported mediaSession actions
    }
  }

  private updateMediaSessionMetadata(track: Track): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (typeof MediaMetadata === 'undefined') return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork: track.cover ? [{ src: track.cover, sizes: '512x512', type: 'image/png' }] : [],
      });
    } catch {
      // Ignore metadata errors
    }
  }

  private updateMediaSessionState(state: 'playing' | 'paused'): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // Ignore
    }
  }

  isActuallyPlaying(): boolean {
    if (!this.audio) return false;
    return !this.audio.paused && !this.audio.ended;
  }

  async loadAndPlay(track: Track, resolvedUrl: string, headers?: Record<string, string>): Promise<void> {
    if (!this.audio) return;
    const seq = ++this.loadSeq;

    this.intentionalStop = true;
    this.destroyHls();
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.updateMediaSessionMetadata(track);

    let playUrl = resolvedUrl;
    if (needsAudioProxy(resolvedUrl, headers)) {
      const registration = await registerAudioStream(resolvedUrl, headers);
      if (seq !== this.loadSeq) return;
      playUrl = registration.proxyUrl;
    }

    if (seq !== this.loadSeq) return;

    const isHlsStream =
      resolvedUrl.toLowerCase().includes('.m3u8') ||
      resolvedUrl.toLowerCase().includes('mpegurl');

    this.intentionalStop = false;

    if (isHlsStream && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
      });
      this.hls = hls;
      hls.loadSource(playUrl);
      hls.attachMedia(this.audio);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (seq !== this.loadSeq) return;
        void this.audio?.play().catch(() => {
          this.callbacks?.onError('请点击播放按钮开始收听');
        });
      });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal && seq === this.loadSeq) {
          this.callbacks?.onError('电台直播流暂时无法连接，请稍后重试或切换频道');
        }
      });
      return;
    }

    this.audio.src = playUrl;
    this.audio.load();
    try {
      await this.audio.play();
    } catch (err) {
      if (seq === this.loadSeq) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('abort')) {
          return;
        }
        if (msg.toLowerCase().includes('notallowed') || msg.toLowerCase().includes('interact')) {
          this.callbacks?.onError('请手动点击播放按钮开始播放');
        } else {
          this.callbacks?.onError('音频加载失败，该资源可能暂时不可用');
        }
      }
    }
  }

  async play(): Promise<void> {
    if (!this.audio) return;
    this.intentionalStop = false;
    await this.audio.play();
  }

  pause(): void {
    if (!this.audio) return;
    this.audio.pause();
  }

  seek(timeSeconds: number): void {
    if (!this.audio) return;
    if (Number.isFinite(timeSeconds) && timeSeconds >= 0) {
      try {
        this.audio.currentTime = timeSeconds;
      } catch {
        // Ignore seek errors before metadata is ready
      }
    }
  }

  setVolume(volume: number, muted: boolean): void {
    if (!this.audio) return;
    this.audio.volume = Math.max(0, Math.min(1, volume));
    this.audio.muted = muted;
  }

  stop(): void {
    this.loadSeq++;
    this.intentionalStop = true;
    this.destroyHls();
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    }
    this.callbacks?.onPlayStateChange(false);
  }
}

export const audioEngine = new AudioEngine();
