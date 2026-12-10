import React from 'react';
import { Trash2, X } from 'lucide-react';
import { usePlayerStore } from '../store/usePlayerStore';
import { EqualizerBars } from './EqualizerBars';

export const QueueDrawer: React.FC = () => {
  const queueOpen = usePlayerStore((s) => s.queueOpen);
  const setQueueOpen = usePlayerStore((s) => s.setQueueOpen);
  const queue = usePlayerStore((s) => s.queue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const clearQueue = usePlayerStore((s) => s.clearQueue);

  if (!queueOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
      onClick={() => setQueueOpen(false)}
    >
      <aside
        className="w-full max-w-sm h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col safe-top safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              当前播放队列
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              共 {queue.length} 首曲目
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {queue.length > 0 && (
              <button
                type="button"
                onClick={clearQueue}
                className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs text-slate-500 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                清空
              </button>
            )}
            <button
              type="button"
              onClick={() => setQueueOpen(false)}
              className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="关闭队列"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 p-2">
          {queue.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-400">
              播放队列为空
            </div>
          ) : (
            queue.map((item, idx) => {
              const active = idx === currentIndex;
              return (
                <div
                  key={`${item.platform}-${item.id}-${idx}`}
                  onClick={() => void playTrack(item, queue)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-colors ${
                    active
                      ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="w-5 shrink-0 flex items-center justify-center text-xs text-slate-400">
                    {active ? <EqualizerBars paused={!isPlaying} /> : idx + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {item.artist}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFromQueue(idx);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                    title="移出队列"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
};
