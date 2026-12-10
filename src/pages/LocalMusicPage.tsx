import React, { useMemo, useState } from 'react';
import {
  FolderOpen,
  FolderPlus,
  HardDrive,
  Loader2,
  Play,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { TrackList } from '../components/TrackList';
import { usePlayerStore } from '../store/usePlayerStore';

export const LocalMusicPage: React.FC = () => {
  const localTracks = usePlayerStore((s) => s.localTracks);
  const defaultMusicDir = usePlayerStore((s) => s.defaultMusicDir);
  const customDirs = usePlayerStore((s) => s.settings.localMusicDirs ?? []);
  const isScanningLocal = usePlayerStore((s) => s.isScanningLocal);

  const scanLocalLibrary = usePlayerStore((s) => s.scanLocalLibrary);
  const addLocalMusicFolder = usePlayerStore((s) => s.addLocalMusicFolder);
  const removeLocalMusicFolder = usePlayerStore((s) => s.removeLocalMusicFolder);
  const playList = usePlayerStore((s) => s.playList);

  const [filterText, setFilterText] = useState('');

  const filteredTracks = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return localTracks;
    return localTracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
    );
  }, [localTracks, filterText]);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-emerald-500" />
            <span>本地音乐</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            自动扫描系统音乐文件夹与自定义目录（支持 MP3、FLAC、WAV、M4A、OGG 等格式及同目录 LRC 歌词）
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isScanningLocal}
            onClick={() => void addLocalMusicFolder()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <FolderPlus className="w-4 h-4 text-emerald-500" />
            <span>添加文件夹</span>
          </button>

          <button
            type="button"
            disabled={isScanningLocal}
            onClick={() => void scanLocalLibrary(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-60"
          >
            {isScanningLocal ? (
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
            ) : (
              <RefreshCw className="w-4 h-4 text-emerald-500" />
            )}
            <span>{isScanningLocal ? '扫描中...' : '重新扫描'}</span>
          </button>

          {filteredTracks.length > 0 && (
            <button
              type="button"
              onClick={() => void playList(filteredTracks, 0)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 text-xs font-semibold shadow-md shadow-emerald-500/20"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>播放全部 ({filteredTracks.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Folder Management Card */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            扫描文件夹目录
          </h3>
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="筛选本地曲名、歌手或文件夹..."
            className="w-48 sm:w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 text-xs focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {defaultMusicDir && (
            <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 text-xs">
              <FolderOpen className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate max-w-xs" title={defaultMusicDir}>
                {defaultMusicDir}
              </span>
              <span className="rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 text-[10px] font-medium">
                系统默认
              </span>
            </div>
          )}

          {customDirs.map((dir) => (
            <div
              key={dir}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs"
            >
              <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate max-w-xs" title={dir}>
                {dir}
              </span>
              <button
                type="button"
                onClick={() => void removeLocalMusicFolder(dir)}
                className="text-slate-400 hover:text-rose-500 transition-colors"
                title="移除此文件夹"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Local Tracks List */}
      <TrackList
        tracks={filteredTracks}
        emptyText={
          isScanningLocal
            ? '正在扫描本地音乐文件夹...'
            : '当前扫描目录中暂未发现音频文件，可点击上方「添加文件夹」导入本地音乐'
        }
      />
    </div>
  );
};
