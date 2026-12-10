import React, { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  Download,
  HardDrive,
  Info,
  Loader2,
  Monitor,
  Moon,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  Upload,
} from 'lucide-react';
import {
  getStorageStatus,
  isDesktopPlatform,
  pickLocalTextFile,
  saveLocalTextFile,
} from '../bridge/nativeBridge';
import { APP_VERSION, openExternalDownload } from '../services/updateService';
import { usePlayerStore } from '../store/usePlayerStore';
import type { AudioQuality } from '../types/music';

const QUALITY_OPTIONS: Array<{ value: AudioQuality; label: string }> = [
  { value: '128k', label: '标准音质 (128k)' },
  { value: '320k', label: '极高音质 (320k)' },
  { value: 'flac', label: '无损音质 (FLAC)' },
  { value: 'flac24bit', label: '母带臻品 (Hi-Res)' },
];

export const SettingsPage: React.FC = () => {
  const settings = usePlayerStore((s) => s.settings);
  const updateInfo = usePlayerStore((s) => s.updateInfo);
  const isCheckingUpdate = usePlayerStore((s) => s.isCheckingUpdate);
  const checkForUpdates = usePlayerStore((s) => s.checkForUpdates);
  const setTheme = usePlayerStore((s) => s.setTheme);
  const updateSettings = usePlayerStore((s) => s.updateSettings);
  const toggleAutostart = usePlayerStore((s) => s.toggleAutostart);
  const exportAllDataJson = usePlayerStore((s) => s.exportAllDataJson);
  const importAllDataJson = usePlayerStore((s) => s.importAllDataJson);
  const showToast = usePlayerStore((s) => s.showToast);

  const [storagePath, setStoragePath] = useState('');
  const [jamendoKey, setJamendoKey] = useState(settings.jamendoClientId);
  const desktopMode = isDesktopPlatform();

  useEffect(() => {
    void getStorageStatus().then((st) => {
      setStoragePath(st.dataPath);
    });
  }, []);

  const handleExport = async () => {
    try {
      const json = exportAllDataJson();
      const dateTag = new Date().toISOString().slice(0, 10);
      const saved = await saveLocalTextFile(`yinwu-backup-${dateTag}.json`, json, ['json']);
      if (saved) {
        showToast('本地数据备份导出成功', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导出备份失败', 'error');
    }
  };

  const handleImport = async () => {
    try {
      const file = await pickLocalTextFile('导入音屋备份文件', ['json']);
      if (!file) return;
      await importAllDataJson(file.content);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '恢复备份失败', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Settings className="w-5 h-5 text-emerald-500" />
          <span>软件设置与本地数据</span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          个性化外观、音质偏好及全量本地歌单收藏备份管理
        </p>
      </div>

      {/* Appearance & Quality */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold">界面主题</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              默认跟随系统外观，也可手动固定为深色或浅色
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setTheme('system')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                settings.theme === 'system'
                  ? 'bg-emerald-500 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>跟随系统</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                settings.theme === 'dark'
                  ? 'bg-emerald-500 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>深色</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                settings.theme === 'light'
                  ? 'bg-emerald-500 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>浅色</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-slate-200/70 dark:border-slate-800/70 pt-4">
          <div>
            <h3 className="text-sm font-semibold">优先播放音质</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              解析高规格音质不可用时将自动向下兼容
            </p>
          </div>
          <select
            value={settings.quality}
            onChange={(e) => updateSettings({ quality: e.target.value as AudioQuality })}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {QUALITY_OPTIONS.map((q) => (
              <option key={q.value} value={q.value}>
                {q.label}
              </option>
            ))}
          </select>
        </div>

        {desktopMode && (
          <>
            <div className="flex items-center justify-between gap-4 border-t border-slate-200/70 dark:border-slate-800/70 pt-4">
              <div>
                <h3 className="text-sm font-semibold">关闭窗口时最小化到系统托盘</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  保持后台持续播放，可通过桌面托盘图标切歌或恢复窗口
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateSettings({ minimizeToTray: !settings.minimizeToTray })
                }
                className={`w-12 h-6 rounded-full transition-colors p-0.5 ${
                  settings.minimizeToTray ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    settings.minimizeToTray ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-slate-200/70 dark:border-slate-800/70 pt-4">
              <div>
                <h3 className="text-sm font-semibold">开机自动启动音屋</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  随系统登录自动就绪，随时一键续播
                </p>
              </div>
              <button
                type="button"
                onClick={() => void toggleAutostart(!settings.autostart)}
                className={`w-12 h-6 rounded-full transition-colors p-0.5 ${
                  settings.autostart ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    settings.autostart ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </>
        )}
      </section>

      {/* Jamendo Personal Client Key */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 p-5 space-y-3">
        <div>
          <h3 className="text-sm font-semibold">独立乐库个人访问密钥（可选）</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            留空将使用内置公共通道；如需更高并发配额，可填写您申请的 Jamendo Client ID
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={jamendoKey}
            onChange={(e) => setJamendoKey(e.target.value)}
            placeholder="留空则使用默认内置密钥"
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="button"
            onClick={() => {
              updateSettings({ jamendoClientId: jamendoKey.trim() });
              showToast('独立乐库密钥设置已保存', 'success');
            }}
            className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 text-sm font-medium shrink-0"
          >
            保存
          </button>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 p-5 space-y-4">
        <div className="flex items-start gap-3">
          <HardDrive className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold">全量本地数据备份与还原</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              包含红心收藏、自建歌单、播放历史、自定义音源与个人偏好设置
            </p>
            {storagePath && (
              <p className="text-[11px] text-slate-400 mt-1.5 break-all">
                本地存储位置：{storagePath}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            <span>导出全量备份 (.json)</span>
          </button>
          <button
            type="button"
            onClick={() => void handleImport()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <Upload className="w-4 h-4" />
            <span>从备份文件恢复</span>
          </button>
        </div>
      </section>

      {/* About & Version Upgrade */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span>音屋 YinWu · 版本 {APP_VERSION}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-500 px-2 py-0.5 text-[11px]">
                  <ShieldCheck className="w-3 h-3" />
                  <span>纯本地运行</span>
                </span>
              </p>
              <p>
                100% 本地原生运行，零外部中转服务器依赖，所有播放记录、收藏歌单与自定义音源均保存在您的设备中。
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isCheckingUpdate}
            onClick={() => void checkForUpdates(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold shrink-0 disabled:opacity-60"
          >
            {isCheckingUpdate ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-emerald-500" />
            )}
            <span>{isCheckingUpdate ? '检查中...' : '检查版本更新'}</span>
          </button>
        </div>

        {updateInfo && (
          <div
            className={`rounded-2xl border p-4 text-xs space-y-2 ${
              updateInfo.hasUpdate
                ? 'border-emerald-500/40 bg-emerald-500/10'
                : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                {updateInfo.hasUpdate
                  ? `发现新版本：v${updateInfo.latestVersion}`
                  : `当前已是最新版本（v${updateInfo.currentVersion}）`}
              </span>
              {updateInfo.hasUpdate && (
                <button
                  type="button"
                  onClick={() =>
                    void openExternalDownload(
                      updateInfo.matchedAsset?.downloadUrl || updateInfo.releaseUrl
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-3.5 py-1.5 text-xs font-semibold shadow-sm"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  <span>
                    {updateInfo.matchedAsset
                      ? `下载更新 (${updateInfo.matchedAsset.name})`
                      : '前往发布页下载'}
                  </span>
                </button>
              )}
            </div>
            {updateInfo.hasUpdate && updateInfo.notes && (
              <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-4 leading-relaxed">
                {updateInfo.notes}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
