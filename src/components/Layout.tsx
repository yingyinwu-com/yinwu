import React from 'react';
import {
  Compass,
  HardDrive,
  Heart,
  ListMusic,
  Monitor,
  Moon,
  PlugZap,
  Radio,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { usePlayerStore } from '../store/usePlayerStore';
import type { AppPage } from '../types/music';
import { ImmersivePlayer } from './ImmersivePlayer';
import { PlayerBar } from './PlayerBar';
import { QueueDrawer } from './QueueDrawer';

interface LayoutProps {
  children: React.ReactNode;
}

const DESKTOP_NAV: Array<{ id: AppPage; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'discover', label: '发现精选', icon: Compass },
  { id: 'search', label: '全网搜索', icon: Search },
  { id: 'local', label: '本地音乐', icon: HardDrive },
  { id: 'radio', label: '电台 FM', icon: Radio },
  { id: 'plaza', label: '歌单与榜单', icon: ListMusic },
  { id: 'sources', label: '自定义音源', icon: PlugZap },
  { id: 'library', label: '我的音乐', icon: Heart },
  { id: 'settings', label: '系统设置', icon: Settings },
];

const MOBILE_NAV: Array<{ id: AppPage; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'discover', label: '精选', icon: Compass },
  { id: 'search', label: '搜索', icon: Search },
  { id: 'radio', label: '电台', icon: Radio },
  { id: 'plaza', label: '歌单', icon: ListMusic },
  { id: 'library', label: '我的', icon: Heart },
];

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const activePage = usePlayerStore((s) => s.activePage);
  const setActivePage = usePlayerStore((s) => s.setActivePage);
  const searchQuery = usePlayerStore((s) => s.searchQuery);
  const setSearchQuery = usePlayerStore((s) => s.setSearchQuery);
  const triggerGlobalSearch = usePlayerStore((s) => s.triggerGlobalSearch);
  const theme = usePlayerStore((s) => s.settings.theme);
  const toggleTheme = usePlayerStore((s) => s.toggleTheme);
  const updateInfo = usePlayerStore((s) => s.updateInfo);
  const toasts = usePlayerStore((s) => s.toasts);
  const dismissToast = usePlayerStore((s) => s.dismissToast);

  return (
    <div className="flex flex-col h-full w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Desktop Left Sidebar */}
        <aside className="hidden md:flex w-60 shrink-0 flex-col border-r border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/50 backdrop-blur-xl p-4">
          <div className="flex items-center gap-3 px-2 py-2 mb-5">
            <img
              src="/icon.svg"
              alt="音屋"
              className="w-9 h-9 rounded-xl shadow-md shadow-emerald-500/20"
            />
            <div>
              <h1 className="text-lg font-bold tracking-tight">音屋</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                原生音乐与电台空间
              </p>
            </div>
          </div>

          <nav className="flex-1 space-y-1">
            {DESKTOP_NAV.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="flex-1 text-left">{item.label}</span>
                  {item.id === 'settings' && updateInfo?.hasUpdate && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" title="发现新版本" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800/80">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-800/60 hover:bg-slate-200/80 dark:hover:bg-slate-800 transition-colors"
            >
              <span className="flex items-center gap-2.5">
                {theme === 'system' ? (
                  <Monitor className="w-4 h-4 text-emerald-500" />
                ) : theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
                <span>
                  {theme === 'system' ? '跟随系统' : theme === 'dark' ? '深色模式' : '浅色模式'}
                </span>
              </span>
              <span className="text-xs text-slate-400">切换</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace Area */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Top Bar */}
          <header className="shrink-0 flex items-center justify-between gap-4 px-4 sm:px-6 pt-[calc(0.875rem+env(safe-area-inset-top,0px))] pb-3.5 border-b border-slate-200/70 dark:border-slate-800/70 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md">
            <div className="flex items-center gap-2 md:hidden shrink-0">
              <img src="/icon.svg" alt="音屋" className="w-7 h-7 rounded-lg" />
              <span className="font-bold text-base">音屋</span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                triggerGlobalSearch();
              }}
              className="flex-1 max-w-xl flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80 pl-3.5 pr-1.5 py-1.5 focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 transition-all"
            >
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索歌曲、歌手或电台，回车全网检索..."
                className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 shrink-0 transition-colors"
                  title="清空"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white px-3 py-1.5 text-xs font-medium transition-colors"
                title="全网搜索"
              >
                搜索
              </button>
            </form>

            <div className="flex items-center gap-1.5 md:hidden">
              <button
                type="button"
                onClick={() => setActivePage('local')}
                className={`p-2 rounded-xl transition-colors ${
                  activePage === 'local'
                    ? 'bg-emerald-500 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="本地音乐"
              >
                <HardDrive className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActivePage('sources')}
                className={`p-2 rounded-xl transition-colors ${
                  activePage === 'sources'
                    ? 'bg-emerald-500 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="自定义音源"
              >
                <PlugZap className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActivePage('settings')}
                className={`p-2 rounded-xl transition-colors ${
                  activePage === 'settings'
                    ? 'bg-emerald-500 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title="设置"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="切换主题（跟随系统 / 浅色 / 深色）"
              >
                {theme === 'system' ? (
                  <Monitor className="w-4 h-4 text-emerald-500" />
                ) : theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
              </button>
            </div>
          </header>

          {/* Scrollable Page Content */}
          <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
            {children}
          </main>
        </div>
      </div>

      {/* Persistent Player Bar */}
      <PlayerBar />

      {/* Mobile Bottom 5-Key Navigation */}
      <nav className="md:hidden safe-bottom shrink-0 grid grid-cols-5 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl">
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivePage(item.id)}
              className={`flex flex-col items-center justify-center py-2 gap-0.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-emerald-500'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Overlays */}
      <QueueDrawer />
      <ImmersivePlayer />

      {/* Global Toast notifications */}
      <div className="fixed top-4 right-4 z-[60] flex flex-col gap-2 pointer-events-none max-w-xs w-full">
        {toasts.map((t) => (
          <div
            key={t.id}
            onClick={() => dismissToast(t.id)}
            className={`pointer-events-auto cursor-pointer rounded-xl px-4 py-2.5 text-sm font-medium shadow-xl backdrop-blur-md border transition-all ${
              t.type === 'error'
                ? 'bg-rose-500/95 text-white border-rose-400/50'
                : t.type === 'success'
                  ? 'bg-emerald-600/95 text-white border-emerald-400/50'
                  : 'bg-slate-900/90 dark:bg-slate-800/95 text-white border-slate-700/70'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
};
