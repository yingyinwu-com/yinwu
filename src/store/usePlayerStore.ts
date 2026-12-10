import { create } from 'zustand';
import {
  appendPlayHistory,
  getAutostartEnabled,
  getDefaultMusicDir,
  getDefaultStoreData,
  listenTrayActions,
  loadAppData,
  pickLocalFolder,
  registerLocalAudioFile,
  saveAppData,
  scanLocalMusic,
  setAutostartEnabled,
  syncTrayState,
} from '../bridge/nativeBridge';
import { audioEngine } from '../player/audioEngine';
import { lxSourceManager } from '../runtime/lxManager';
import { checkLatestRelease, type UpdateCheckResult } from '../services/updateService';
import type {
  AppPage,
  AppStoreData,
  AudioQuality,
  CustomSourceRecord,
  CustomSourceRuntimeState,
  LrcLine,
  PlayerSettings,
  PlayMode,
  ThemeMode,
  Track,
  UserPlaylist,
} from '../types/music';
import { parseLrc } from '../utils/lrcParser';

export interface ToastItem {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

interface PlayerStoreState {
  initialized: boolean;
  activePage: AppPage;
  searchQuery: string;
  submittedSearchQuery: string;
  searchNonce: number;
  searchActiveTab: string;
  searchResultsByTab: Record<string, Track[]>;
  immersiveOpen: boolean;
  queueOpen: boolean;

  settings: PlayerSettings;
  favorites: Track[];
  playlists: UserPlaylist[];
  history: Track[];
  customSources: CustomSourceRecord[];
  sourceRuntimes: Record<string, CustomSourceRuntimeState>;

  localTracks: Track[];
  defaultMusicDir: string;
  scannedLocalDirs: string[];
  isScanningLocal: boolean;

  updateInfo: UpdateCheckResult | null;
  isCheckingUpdate: boolean;

  queue: Track[];
  currentIndex: number;
  currentTrack: Track | null;
  isPlaying: boolean;
  isLoadingTrack: boolean;
  currentTime: number;
  duration: number;
  muted: boolean;
  lyrics: LrcLine[];

  sleepTimerMinutes: number | null;
  sleepTimerEndAt: number | null;
  toasts: ToastItem[];

  // Actions
  initApp: () => Promise<void>;
  setActivePage: (page: AppPage) => void;
  setSearchQuery: (q: string) => void;
  triggerGlobalSearch: (q?: string) => void;
  setSearchActiveTab: (tab: string) => void;
  setSearchResultsForTab: (tab: string, tracks: Track[]) => void;
  setImmersiveOpen: (open: boolean) => void;
  setQueueOpen: (open: boolean) => void;
  showToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;

  // Playback
  playTrack: (track: Track, list?: Track[]) => Promise<void>;
  playList: (tracks: Track[], startIndex?: number) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seekTo: (seconds: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  cyclePlayMode: () => void;
  addToQueueNext: (track: Track) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  setSleepTimer: (minutes: number | null) => void;

  // Library
  toggleFavorite: (track: Track) => void;
  isFavorite: (track: Track) => boolean;
  createUserPlaylist: (name: string, initialTrack?: Track) => UserPlaylist;
  renameUserPlaylist: (playlistId: string, name: string) => void;
  deleteUserPlaylist: (playlistId: string) => void;
  addTrackToUserPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromUserPlaylist: (playlistId: string, trackId: string, platform: string) => void;
  clearHistory: () => void;

  // Custom sources
  importSourceScript: (rawScript: string, fallbackName?: string, originUrl?: string) => Promise<CustomSourceRecord>;
  importSourceFromUrl: (url: string) => Promise<CustomSourceRecord>;
  toggleSourceEnabled: (id: string) => Promise<void>;
  promoteSourceToTop: (id: string) => Promise<void>;
  removeSource: (id: string) => Promise<void>;
  testCustomSource: (record: CustomSourceRecord) => Promise<{ ok: boolean; message: string; platforms: string[] }>;

  // Local music
  scanLocalLibrary: (silent?: boolean) => Promise<void>;
  addLocalMusicFolder: () => Promise<void>;
  removeLocalMusicFolder: (dir: string) => Promise<void>;

  // Settings & backup
  checkForUpdates: (silent?: boolean) => Promise<void>;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  updateSettings: (patch: Partial<PlayerSettings>) => void;
  toggleAutostart: (enabled: boolean) => Promise<void>;
  exportAllDataJson: () => string;
  importAllDataJson: (jsonText: string) => Promise<void>;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let sleepCheckTimer: ReturnType<typeof setInterval> | null = null;
let themeMediaBound = false;
let initPromiseRef: Promise<void> | null = null;
let playSessionSeq = 0;

function schedulePersist(getState: () => PlayerStoreState): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const s = getState();
    const payload: AppStoreData = {
      schemaVersion: 1,
      settings: s.settings,
      favorites: s.favorites,
      playlists: s.playlists,
      history: s.history.slice(0, 120),
      customSources: s.customSources,
    };
    void saveAppData(payload);
  }, 280);
}

function resolveEffectiveTheme(theme: ThemeMode): 'dark' | 'light' {
  if (theme === 'dark' || theme === 'light') return theme;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark';
}

function applyThemeToDom(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const effective = resolveEffectiveTheme(theme);
  const root = document.documentElement;
  if (effective === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export const usePlayerStore = create<PlayerStoreState>((set, get) => ({
  initialized: false,
  activePage: 'discover',
  searchQuery: '',
  submittedSearchQuery: '',
  searchNonce: 0,
  searchActiveTab: 'wy',
  searchResultsByTab: {},
  immersiveOpen: false,
  queueOpen: false,

  settings: getDefaultStoreData().settings,
  favorites: [],
  playlists: [],
  history: [],
  customSources: [],
  sourceRuntimes: {},

  localTracks: [],
  defaultMusicDir: '',
  scannedLocalDirs: [],
  isScanningLocal: false,

  updateInfo: null,
  isCheckingUpdate: false,

  queue: [],
  currentIndex: -1,
  currentTrack: null,
  isPlaying: false,
  isLoadingTrack: false,
  currentTime: 0,
  duration: 0,
  muted: false,
  lyrics: [],

  sleepTimerMinutes: null,
  sleepTimerEndAt: null,
  toasts: [],

  initApp: async () => {
    if (get().initialized) return;
    if (initPromiseRef) return initPromiseRef;

    initPromiseRef = (async () => {
      audioEngine.init({
        onTimeUpdate: (currentTime, duration) => {
          set({ currentTime, duration });
        },
        onEnded: () => {
          const state = get();
          if (state.settings.playMode === 'single') {
            audioEngine.seek(0);
            void audioEngine.play();
          } else {
            void state.nextTrack();
          }
        },
        onPlayStateChange: (isPlaying) => {
          set({ isPlaying });
          const st = get();
          void syncTrayState(
            st.currentTrack ? `${st.currentTrack.title} - ${st.currentTrack.artist}` : null,
            isPlaying,
            st.settings.minimizeToTray
          );
        },
        onError: (msg) => {
          get().showToast(msg, 'error');
        },
        onNext: () => {
          void get().nextTrack();
        },
        onPrev: () => {
          void get().prevTrack();
        },
      });

      const data = await loadAppData();
      const realAutostart = await getAutostartEnabled().catch(() => data.settings.autostart);
      const mergedSettings: PlayerSettings = {
        ...data.settings,
        autostart: realAutostart,
      };

      applyThemeToDom(mergedSettings.theme);
      if (!themeMediaBound && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        themeMediaBound = true;
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const onSystemThemeChange = () => {
          if (get().settings.theme === 'system') {
            applyThemeToDom('system');
          }
        };
        if (typeof mq.addEventListener === 'function') {
          mq.addEventListener('change', onSystemThemeChange);
        }
      }
      audioEngine.setVolume(mergedSettings.volume, false);

      set({
        initialized: true,
        settings: mergedSettings,
        favorites: data.favorites,
        playlists: data.playlists,
        history: data.history,
        customSources: data.customSources,
      });

      if (data.customSources.length > 0) {
        const runtimes = await lxSourceManager.syncSources(data.customSources);
        set({ sourceRuntimes: runtimes });
      }

      // Silently scan default system music folder and user-configured folders on startup
      void getDefaultMusicDir()
        .then((dir) => {
          if (dir) set({ defaultMusicDir: dir });
        })
        .catch(() => {});
      void get().scanLocalLibrary(true);
      setTimeout(() => {
        void get().checkForUpdates(true);
      }, 3000);

      void syncTrayState(null, false, mergedSettings.minimizeToTray);

      void listenTrayActions((action) => {
        const s = get();
        if (action === 'toggle_play') {
          void s.togglePlayPause();
        } else if (action === 'next_track') {
          void s.nextTrack();
        } else if (action === 'prev_track') {
          void s.prevTrack();
        } else if (action === 'autostart_toggled') {
          void getAutostartEnabled().then((enabled) => {
            get().updateSettings({ autostart: enabled });
          });
        }
      });

      if (!sleepCheckTimer) {
        sleepCheckTimer = setInterval(() => {
          const { sleepTimerEndAt, isPlaying } = get();
          if (sleepTimerEndAt && Date.now() >= sleepTimerEndAt) {
            set({ sleepTimerMinutes: null, sleepTimerEndAt: null });
            if (isPlaying) {
              audioEngine.pause();
              get().showToast('睡眠定时已到，已自动暂停播放', 'info');
            }
          }
        }, 1000);
      }
    })();

    return initPromiseRef;
  },

  setActivePage: (activePage) => set({ activePage }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  triggerGlobalSearch: (q) => {
    const keyword = (q !== undefined ? q : get().searchQuery).trim();
    if (!keyword) {
      get().showToast('请输入要搜索的歌曲、歌手或电台关键词', 'info');
      return;
    }
    set((s) => ({
      searchQuery: keyword,
      submittedSearchQuery: keyword,
      searchNonce: s.searchNonce + 1,
      searchResultsByTab: {},
      activePage: 'search',
    }));
  },
  setSearchActiveTab: (searchActiveTab) => set({ searchActiveTab }),
  setSearchResultsForTab: (tab, tracks) =>
    set((s) => ({
      searchResultsByTab: { ...s.searchResultsByTab, [tab]: tracks },
    })),
  setImmersiveOpen: (immersiveOpen) => set({ immersiveOpen }),
  setQueueOpen: (queueOpen) => set({ queueOpen }),

  showToast: (message, type = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, type }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 3400);
  },

  dismissToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  playTrack: async (track, list) => {
    if (initPromiseRef) {
      await initPromiseRef;
    }
    const sessionId = ++playSessionSeq;
    const state = get();
    let queue = state.queue;
    let index = state.currentIndex;

    if (list && list.length > 0) {
      queue = list;
      index = list.findIndex((t) => t.id === track.id && t.platform === track.platform);
      if (index === -1) {
        queue = [track, ...list];
        index = 0;
      }
    } else {
      index = queue.findIndex((t) => t.id === track.id && t.platform === track.platform);
      if (index === -1) {
        queue = [track, ...queue];
        index = 0;
      }
    }

    audioEngine.stop();
    set({
      queue,
      currentIndex: index,
      currentTrack: track,
      isLoadingTrack: true,
      isPlaying: false,
      currentTime: 0,
      duration: track.duration || 0,
      lyrics: parseLrc(track.lrc),
    });

    try {
      let playUrl = track.url;
      if (track.platform === 'local') {
        const filePath = track.songmid || track.id;
        const reg = await registerLocalAudioFile(filePath);
        playUrl = reg.proxyUrl;
      } else if (!playUrl) {
        playUrl = await lxSourceManager.resolveMusicUrl(track, state.settings.quality);
      }

      if (sessionId !== playSessionSeq) return;

      const enrichedTrack = track.platform === 'local' ? { ...track, url: undefined } : { ...track, url: playUrl };
      if (!track.lrc && ['wy', 'tx', 'kw', 'kg', 'mg'].includes(track.platform)) {
        void lxSourceManager.resolveLyric(track).then((lrc) => {
          if (lrc && sessionId === playSessionSeq && get().currentTrack?.id === track.id) {
            set({
              lyrics: parseLrc(lrc),
              currentTrack: { ...get().currentTrack!, lrc },
            });
          }
        });
      }
      if (!track.cover && ['wy', 'tx', 'kw', 'kg', 'mg'].includes(track.platform)) {
        void lxSourceManager.resolvePic(track).then((pic) => {
          if (pic && sessionId === playSessionSeq && get().currentTrack?.id === track.id) {
            set({ currentTrack: { ...get().currentTrack!, cover: pic } });
          }
        });
      }

      if (sessionId !== playSessionSeq) return;

      await audioEngine.loadAndPlay(enrichedTrack, playUrl, track.headers);
      if (sessionId !== playSessionSeq) return;
      set({ isLoadingTrack: false });

      if (!track.isLive) {
        const nextHistory = await appendPlayHistory({
          ...enrichedTrack,
          addedAt: Date.now(),
        });
        if (sessionId === playSessionSeq) {
          set({ history: nextHistory });
        }
      }
    } catch (err) {
      if (sessionId !== playSessionSeq) return;
      set({ isLoadingTrack: false, isPlaying: false });
      get().showToast(err instanceof Error ? err.message : '播放失败', 'error');
    }
  },

  playList: async (tracks, startIndex = 0) => {
    if (!tracks || tracks.length === 0) {
      get().showToast('歌单暂无可播放曲目', 'info');
      return;
    }
    const idx = Math.max(0, Math.min(startIndex, tracks.length - 1));
    await get().playTrack(tracks[idx], tracks);
  },

  togglePlayPause: async () => {
    const { currentTrack, queue } = get();
    if (!currentTrack) {
      if (queue.length > 0) {
        await get().playTrack(queue[0], queue);
      }
      return;
    }
    if (audioEngine.isActuallyPlaying()) {
      audioEngine.pause();
      set({ isPlaying: false });
    } else {
      try {
        await audioEngine.play();
        set({ isPlaying: true });
      } catch {
        await get().playTrack(currentTrack, queue);
      }
    }
  },

  nextTrack: async () => {
    const { queue, currentIndex, settings } = get();
    if (queue.length === 0) return;

    let nextIdx: number;
    if (settings.playMode === 'shuffle' && queue.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * queue.length);
      } while (nextIdx === currentIndex);
    } else {
      nextIdx = (currentIndex + 1) % queue.length;
    }

    await get().playTrack(queue[nextIdx], queue);
  },

  prevTrack: async () => {
    const { queue, currentIndex, currentTime, settings } = get();
    if (queue.length === 0) return;
    if (currentTime > 4) {
      audioEngine.seek(0);
      return;
    }
    let prevIdx: number;
    if (settings.playMode === 'shuffle' && queue.length > 1) {
      do {
        prevIdx = Math.floor(Math.random() * queue.length);
      } while (prevIdx === currentIndex);
    } else {
      prevIdx = (currentIndex - 1 + queue.length) % queue.length;
    }
    await get().playTrack(queue[prevIdx], queue);
  },

  seekTo: (seconds) => {
    audioEngine.seek(seconds);
    set({ currentTime: seconds });
  },

  setVolume: (volume) => {
    const clamped = Math.max(0, Math.min(1, volume));
    audioEngine.setVolume(clamped, false);
    set((s) => ({
      muted: clamped === 0,
      settings: { ...s.settings, volume: clamped },
    }));
    schedulePersist(get);
  },

  toggleMute: () => {
    const { muted, settings } = get();
    const nextMuted = !muted;
    audioEngine.setVolume(settings.volume, nextMuted);
    set({ muted: nextMuted });
  },

  cyclePlayMode: () => {
    const order: PlayMode[] = ['list', 'single', 'shuffle'];
    const current = get().settings.playMode;
    const next = order[(order.indexOf(current) + 1) % order.length];
    get().updateSettings({ playMode: next });
    const labels: Record<PlayMode, string> = {
      list: '列表循环',
      single: '单曲循环',
      shuffle: '随机播放',
    };
    get().showToast(`已切换为：${labels[next]}`, 'info');
  },

  addToQueueNext: (track) => {
    const { queue, currentIndex, currentTrack } = get();
    if (!currentTrack) {
      void get().playTrack(track, [track]);
      return;
    }
    const filtered = queue.filter((t) => !(t.id === track.id && t.platform === track.platform));
    const insertAt = Math.min(filtered.length, Math.max(0, currentIndex + 1));
    filtered.splice(insertAt, 0, track);
    const newCurrentIdx = filtered.findIndex(
      (t) => t.id === currentTrack.id && t.platform === currentTrack.platform
    );
    set({ queue: filtered, currentIndex: newCurrentIdx });
    get().showToast(`已将《${track.title}》加入下一首播放`, 'success');
  },

  removeFromQueue: (index) => {
    const { queue, currentIndex } = get();
    if (index < 0 || index >= queue.length) return;
    const nextQueue = queue.filter((_, i) => i !== index);
    if (nextQueue.length === 0) {
      audioEngine.stop();
      set({ queue: [], currentIndex: -1, currentTrack: null, isPlaying: false, lyrics: [] });
      return;
    }
    if (index === currentIndex) {
      const nextIdx = Math.min(index, nextQueue.length - 1);
      set({ queue: nextQueue, currentIndex: nextIdx });
      void get().playTrack(nextQueue[nextIdx], nextQueue);
    } else {
      const adjusted = index < currentIndex ? currentIndex - 1 : currentIndex;
      set({ queue: nextQueue, currentIndex: adjusted });
    }
  },

  clearQueue: () => {
    audioEngine.stop();
    set({
      queue: [],
      currentIndex: -1,
      currentTrack: null,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      lyrics: [],
    });
  },

  setSleepTimer: (minutes) => {
    if (!minutes || minutes <= 0) {
      set({ sleepTimerMinutes: null, sleepTimerEndAt: null });
      get().showToast('已关闭睡眠定时', 'info');
      return;
    }
    set({
      sleepTimerMinutes: minutes,
      sleepTimerEndAt: Date.now() + minutes * 60 * 1000,
    });
    get().showToast(`已设置 ${minutes} 分钟后自动暂停播放`, 'success');
  },

  toggleFavorite: (track) => {
    const { favorites } = get();
    const exists = favorites.some((t) => t.id === track.id && t.platform === track.platform);
    const next = exists
      ? favorites.filter((t) => !(t.id === track.id && t.platform === track.platform))
      : [{ ...track, addedAt: Date.now() }, ...favorites];
    set({ favorites: next });
    schedulePersist(get);
    get().showToast(exists ? '已移出红心收藏' : '已加入红心收藏', 'success');
  },

  isFavorite: (track) => {
    return get().favorites.some((t) => t.id === track.id && t.platform === track.platform);
  },

  createUserPlaylist: (name, initialTrack) => {
    const now = Date.now();
    const pl: UserPlaylist = {
      id: `pl_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim() || '新建歌单',
      tracks: initialTrack ? [initialTrack] : [],
      cover: initialTrack?.cover,
      createdAt: now,
      updatedAt: now,
    };
    set((s) => ({ playlists: [pl, ...s.playlists] }));
    schedulePersist(get);
    get().showToast(`已创建歌单「${pl.name}」`, 'success');
    return pl;
  },

  renameUserPlaylist: (playlistId, name) => {
    const clean = name.trim();
    if (!clean) return;
    set((s) => ({
      playlists: s.playlists.map((p) =>
        p.id === playlistId ? { ...p, name: clean, updatedAt: Date.now() } : p
      ),
    }));
    schedulePersist(get);
  },

  deleteUserPlaylist: (playlistId) => {
    set((s) => ({ playlists: s.playlists.filter((p) => p.id !== playlistId) }));
    schedulePersist(get);
    get().showToast('已删除自建歌单', 'info');
  },

  addTrackToUserPlaylist: (playlistId, track) => {
    set((s) => ({
      playlists: s.playlists.map((p) => {
        if (p.id !== playlistId) return p;
        if (p.tracks.some((t) => t.id === track.id && t.platform === track.platform)) return p;
        const tracks = [...p.tracks, track];
        return {
          ...p,
          tracks,
          cover: p.cover || track.cover,
          updatedAt: Date.now(),
        };
      }),
    }));
    schedulePersist(get);
    get().showToast('已收藏到歌单', 'success');
  },

  removeTrackFromUserPlaylist: (playlistId, trackId, platform) => {
    set((s) => ({
      playlists: s.playlists.map((p) =>
        p.id === playlistId
          ? {
              ...p,
              tracks: p.tracks.filter((t) => !(t.id === trackId && t.platform === platform)),
              updatedAt: Date.now(),
            }
          : p
      ),
    }));
    schedulePersist(get);
  },

  clearHistory: () => {
    set({ history: [] });
    schedulePersist(get);
    get().showToast('已清空播放历史', 'info');
  },

  importSourceScript: async (rawScript, fallbackName, originUrl) => {
    const record = lxSourceManager.buildRecordFromScript(rawScript, { fallbackName, originUrl });
    const nextSources = [record, ...get().customSources];
    set({ customSources: nextSources });
    const runtimes = await lxSourceManager.syncSources(nextSources);
    set({ sourceRuntimes: runtimes });
    schedulePersist(get);

    const rt = runtimes[record.id];
    if (rt?.ready) {
      get().showToast(`音源「${record.name}」已就绪`, 'success');
    } else {
      get().showToast(`音源已导入，但初始化异常：${rt?.error || '未知错误'}`, 'error');
    }
    return record;
  },

  importSourceFromUrl: async (url) => {
    const record = await lxSourceManager.fetchScriptFromUrl(url);
    const nextSources = [record, ...get().customSources];
    set({ customSources: nextSources });
    const runtimes = await lxSourceManager.syncSources(nextSources);
    set({ sourceRuntimes: runtimes });
    schedulePersist(get);

    const rt = runtimes[record.id];
    if (rt?.ready) {
      get().showToast(`远程音源「${record.name}」导入并启用成功`, 'success');
    } else {
      get().showToast(`远程音源已保存，但初始化异常：${rt?.error || '未知错误'}`, 'error');
    }
    return record;
  },

  toggleSourceEnabled: async (id) => {
    const nextSources = get().customSources.map((s) =>
      s.id === id ? { ...s, enabled: !s.enabled } : s
    );
    set({ customSources: nextSources });
    const runtimes = await lxSourceManager.syncSources(nextSources);
    set({ sourceRuntimes: runtimes });
    schedulePersist(get);
  },

  promoteSourceToTop: async (id) => {
    const current = get().customSources;
    const target = current.find((s) => s.id === id);
    if (!target) return;
    const nextSources = [target, ...current.filter((s) => s.id !== id)];
    set({ customSources: nextSources });
    const runtimes = await lxSourceManager.syncSources(nextSources);
    set({ sourceRuntimes: runtimes });
    schedulePersist(get);
    get().showToast(`已将「${target.name}」设为优先音源`, 'success');
  },

  removeSource: async (id) => {
    const nextSources = get().customSources.filter((s) => s.id !== id);
    set({ customSources: nextSources });
    const runtimes = await lxSourceManager.syncSources(nextSources);
    set({ sourceRuntimes: runtimes });
    schedulePersist(get);
    get().showToast('已移除该自定义音源', 'info');
  },

  testCustomSource: async (record) => {
    return lxSourceManager.testSource(record);
  },

  scanLocalLibrary: async (silent = false) => {
    set({ isScanningLocal: true });
    try {
      const customDirs = get().settings.localMusicDirs ?? [];
      const res = await scanLocalMusic(customDirs);
      set({
        localTracks: res.tracks,
        defaultMusicDir: res.defaultDir,
        scannedLocalDirs: res.scannedDirs,
      });
      if (!silent) {
        get().showToast(`扫描完成，共发现 ${res.tracks.length} 首本地曲目`, 'success');
      }
    } catch (err) {
      if (!silent) {
        get().showToast(err instanceof Error ? err.message : '扫描本地音乐失败', 'error');
      }
    } finally {
      set({ isScanningLocal: false });
    }
  },

  addLocalMusicFolder: async () => {
    try {
      const folder = await pickLocalFolder('选择本地音乐文件夹');
      if (!folder) return;
      const existing = get().settings.localMusicDirs ?? [];
      if (existing.includes(folder) || folder === get().defaultMusicDir) {
        get().showToast('该文件夹已在扫描列表中', 'info');
        return;
      }
      const nextDirs = [...existing, folder];
      get().updateSettings({ localMusicDirs: nextDirs });
      await get().scanLocalLibrary(false);
    } catch (err) {
      get().showToast(err instanceof Error ? err.message : '添加文件夹失败', 'error');
    }
  },

  removeLocalMusicFolder: async (dir) => {
    const existing = get().settings.localMusicDirs ?? [];
    const nextDirs = existing.filter((d) => d !== dir);
    get().updateSettings({ localMusicDirs: nextDirs });
    await get().scanLocalLibrary(true);
    get().showToast('已移除该自定义文件夹', 'info');
  },

  checkForUpdates: async (silent = false) => {
    set({ isCheckingUpdate: true });
    try {
      const info = await checkLatestRelease();
      set({ updateInfo: info });
      if (!silent) {
        if (info.hasUpdate) {
          get().showToast(`发现新版本 v${info.latestVersion}，可立即下载升级`, 'success');
        } else {
          get().showToast(`当前已是最新版本 (v${info.currentVersion})`, 'info');
        }
      }
    } catch (err) {
      if (!silent) {
        get().showToast(err instanceof Error ? err.message : '检查更新失败', 'error');
      }
    } finally {
      set({ isCheckingUpdate: false });
    }
  },

  setTheme: (theme) => {
    applyThemeToDom(theme);
    get().updateSettings({ theme });
  },

  toggleTheme: () => {
    const order: ThemeMode[] = ['system', 'light', 'dark'];
    const current = get().settings.theme;
    const next = order[(order.indexOf(current) + 1) % order.length];
    get().setTheme(next);
  },

  updateSettings: (patch) => {
    set((s) => ({
      settings: { ...s.settings, ...patch },
    }));
    const s = get();
    void syncTrayState(
      s.currentTrack ? `${s.currentTrack.title} - ${s.currentTrack.artist}` : null,
      s.isPlaying,
      s.settings.minimizeToTray
    );
    schedulePersist(get);
  },

  toggleAutostart: async (enabled) => {
    try {
      const actual = await setAutostartEnabled(enabled);
      get().updateSettings({ autostart: actual });
      get().showToast(actual ? '已开启开机自启' : '已关闭开机自启', 'success');
    } catch (err) {
      get().showToast(err instanceof Error ? err.message : '修改开机自启失败', 'error');
    }
  },

  exportAllDataJson: () => {
    const s = get();
    const payload: AppStoreData = {
      schemaVersion: 1,
      settings: s.settings,
      favorites: s.favorites,
      playlists: s.playlists,
      history: s.history,
      customSources: s.customSources,
    };
    return JSON.stringify(payload, null, 2);
  },

  importAllDataJson: async (jsonText) => {
    const parsed = JSON.parse(jsonText) as Partial<AppStoreData>;
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('备份文件格式不正确');
    }
    const defaults = getDefaultStoreData();
    const merged: AppStoreData = {
      schemaVersion: 1,
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
        quality: (parsed.settings?.quality as AudioQuality) || defaults.settings.quality,
      },
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 120) : [],
      customSources: Array.isArray(parsed.customSources) ? parsed.customSources : [],
    };

    applyThemeToDom(merged.settings.theme);
    audioEngine.setVolume(merged.settings.volume, false);

    set({
      settings: merged.settings,
      favorites: merged.favorites,
      playlists: merged.playlists,
      history: merged.history,
      customSources: merged.customSources,
    });

    const runtimes = await lxSourceManager.syncSources(merged.customSources);
    set({ sourceRuntimes: runtimes });
    await saveAppData(merged);
    get().showToast('已成功恢复本地数据备份', 'success');
  },
}));
