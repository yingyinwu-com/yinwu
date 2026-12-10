export type PlatformId =
  | 'curated'
  | 'jamendo'
  | 'audius'
  | 'radio'
  | 'local'
  | 'wy'
  | 'tx'
  | 'kw'
  | 'kg'
  | 'mg';

export type PlayMode = 'list' | 'single' | 'shuffle';
export type ThemeMode = 'system' | 'dark' | 'light';
export type AudioQuality = '128k' | '320k' | 'flac' | 'flac24bit';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  cover?: string;
  platform: PlatformId;
  songmid?: string;
  url?: string;
  lrc?: string;
  headers?: Record<string, string>;
  isLive?: boolean;
  radioTags?: string[];
  radioCountry?: string;
  bitrate?: number;
  addedAt?: number;
}

export interface PlaylistSummary {
  id: string;
  name: string;
  cover?: string;
  description?: string;
  author?: string;
  playCount?: number;
  trackCount?: number;
  platform: PlatformId;
}

export interface PlaylistDetail extends PlaylistSummary {
  tracks: Track[];
}

export interface UserPlaylist {
  id: string;
  name: string;
  description?: string;
  cover?: string;
  tracks: Track[];
  createdAt: number;
  updatedAt: number;
}

export interface CustomSourceRecord {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  homepage: string;
  rawScript: string;
  enabled: boolean;
  originUrl?: string;
  importedAt: number;
}

export interface SourcePlatformInfo {
  name?: string;
  type: 'music';
  actions: string[];
  qualitys: string[];
}

export interface CustomSourceRuntimeState {
  id: string;
  ready: boolean;
  error?: string;
  sources: Record<string, SourcePlatformInfo>;
  updateAlert?: {
    log?: string;
    updateUrl?: string;
  };
}

export interface PlayerSettings {
  theme: ThemeMode;
  quality: AudioQuality;
  volume: number;
  playMode: PlayMode;
  minimizeToTray: boolean;
  autostart: boolean;
  jamendoClientId: string;
  localMusicDirs: string[];
}

export interface AppStoreData {
  schemaVersion: number;
  settings: PlayerSettings;
  favorites: Track[];
  playlists: UserPlaylist[];
  history: Track[];
  customSources: CustomSourceRecord[];
}

export interface LrcLine {
  time: number;
  text: string;
}

export interface NativeHttpRequest {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  json?: unknown;
  form?: Record<string, string>;
  timeoutMs?: number;
  responseType?: 'text' | 'json' | 'base64' | 'arraybuffer';
}

export interface NativeHttpResponse {
  status: number;
  ok: boolean;
  url: string;
  headers: Record<string, string>;
  body: string;
  isBase64: boolean;
}

export interface AudioProxyRegistration {
  proxyUrl: string;
  token: string;
  port: number;
}

export interface StorageStatus {
  dataPath: string;
  exists: boolean;
  sizeBytes: number;
}

export interface LocalScanResult {
  defaultDir: string;
  scannedDirs: string[];
  tracks: Track[];
}

export type AppPage =
  | 'discover'
  | 'search'
  | 'local'
  | 'radio'
  | 'plaza'
  | 'sources'
  | 'library'
  | 'settings';
