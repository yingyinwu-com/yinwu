import React, { useState } from 'react';
import {
  ArrowUpToLine,
  CheckCircle2,
  FileCode2,
  Globe,
  Link2,
  PlayCircle,
  PlugZap,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { pickLocalTextFile } from '../bridge/nativeBridge';
import { PLATFORM_LABELS } from '../services/platformMusicService';
import { usePlayerStore } from '../store/usePlayerStore';
import type { CustomSourceRecord } from '../types/music';

export const SourcesPage: React.FC = () => {
  const customSources = usePlayerStore((s) => s.customSources);
  const sourceRuntimes = usePlayerStore((s) => s.sourceRuntimes);
  const importSourceScript = usePlayerStore((s) => s.importSourceScript);
  const importSourceFromUrl = usePlayerStore((s) => s.importSourceFromUrl);
  const toggleSourceEnabled = usePlayerStore((s) => s.toggleSourceEnabled);
  const promoteSourceToTop = usePlayerStore((s) => s.promoteSourceToTop);
  const removeSource = usePlayerStore((s) => s.removeSource);
  const testCustomSource = usePlayerStore((s) => s.testCustomSource);
  const showToast = usePlayerStore((s) => s.showToast);

  const [importTab, setImportTab] = useState<'file' | 'paste' | 'url'>('file');
  const [pasteCode, setPasteCode] = useState('');
  const [remoteUrl, setRemoteUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const handlePickFile = async () => {
    try {
      const file = await pickLocalTextFile('选择自定义音源脚本', ['js']);
      if (!file) return;
      setBusy(true);
      await importSourceScript(file.content, file.name);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导入脚本文件失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleImportPaste = async () => {
    if (!pasteCode.trim()) {
      showToast('请先粘贴音源脚本代码', 'error');
      return;
    }
    setBusy(true);
    try {
      await importSourceScript(pasteCode);
      setPasteCode('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '解析脚本失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleImportUrl = async () => {
    if (!remoteUrl.trim()) {
      showToast('请输入音源脚本下载链接', 'error');
      return;
    }
    setBusy(true);
    try {
      await importSourceFromUrl(remoteUrl);
      setRemoteUrl('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '拉取远程脚本失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async (record: CustomSourceRecord) => {
    try {
      const result = await testCustomSource(record);
      showToast(result.message, result.ok ? 'success' : 'error');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '测试运行失败', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <PlugZap className="w-5 h-5 text-emerald-500" />
          <span>自定义音源管理</span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          兼容标准 v2.x 洛雪自定义音源脚本，全部解析均在本地安全隔离沙箱内完成
        </p>
      </div>

      {/* Import Box */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setImportTab('file')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              importTab === 'file'
                ? 'bg-emerald-500 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>本地文件导入</span>
          </button>
          <button
            type="button"
            onClick={() => setImportTab('url')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              importTab === 'url'
                ? 'bg-emerald-500 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>远程链接导入</span>
          </button>
          <button
            type="button"
            onClick={() => setImportTab('paste')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              importTab === 'paste'
                ? 'bg-emerald-500 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>粘贴源码导入</span>
          </button>
        </div>

        {importTab === 'file' && (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 p-8 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              从设备中选择 `.js` 格式的自定义音源脚本文件
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePickFile()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              <Upload className="w-4 h-4" />
              <span>{busy ? '正在导入...' : '选择本地 .js 脚本'}</span>
            </button>
          </div>
        )}

        {importTab === 'url' && (
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              value={remoteUrl}
              onChange={(e) => setRemoteUrl(e.target.value)}
              placeholder="输入远程音源脚本地址（https://.../source.js）"
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleImportUrl()}
              className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2.5 text-sm font-semibold disabled:opacity-60 shrink-0"
            >
              {busy ? '拉取中...' : '拉取并导入'}
            </button>
          </div>
        )}

        {importTab === 'paste' && (
          <div className="space-y-3">
            <textarea
              rows={6}
              value={pasteCode}
              onChange={(e) => setPasteCode(e.target.value)}
              placeholder="在此粘贴完整自定义音源脚本源码..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleImportPaste()}
              className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2 text-sm font-semibold disabled:opacity-60"
            >
              解析并保存音源
            </button>
          </div>
        )}
      </div>

      {/* Installed Sources List */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">
          已导入音源（{customSources.length}）
        </h3>

        {customSources.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 p-10 text-center text-sm text-slate-400">
            尚未导入自定义音源，可通过上方任意方式添加
          </div>
        ) : (
          customSources.map((src, idx) => {
            const rt = sourceRuntimes[src.id];
            const platformKeys = rt?.sources ? Object.keys(rt.sources) : [];
            const displayVersion = src.version.replace(/^v+/i, '');

            return (
              <div
                key={src.id}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-slate-900/60 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 text-[11px] font-semibold">
                        #{idx + 1}
                      </span>
                      <h4 className="text-base font-bold">{src.name}</h4>
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs text-slate-500">
                        v{displayVersion}
                      </span>
                      {src.enabled ? (
                        rt?.ready ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-500 px-2.5 py-0.5 text-xs font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>运行正常</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 text-rose-500 px-2.5 py-0.5 text-xs font-medium">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{rt?.error || '初始化异常'}</span>
                          </span>
                        )
                      ) : (
                        <span className="rounded-full bg-slate-200 dark:bg-slate-800 text-slate-500 px-2.5 py-0.5 text-xs">
                          已停用
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      作者：{src.author} · {src.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => void promoteSourceToTop(src.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="设为主用优先音源"
                      >
                        <ArrowUpToLine className="w-3.5 h-3.5 text-emerald-500" />
                        <span>优先</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleTest(src)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <PlayCircle className="w-3.5 h-3.5 text-emerald-500" />
                      <span>自检</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void toggleSourceEnabled(src.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                        src.enabled
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {src.enabled ? '已启用' : '启用'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void removeSource(src.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                      title="删除音源"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {platformKeys.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-slate-400 mr-1">支持平台：</span>
                    {platformKeys.map((pk) => (
                      <span
                        key={pk}
                        className="rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 text-[11px] font-medium"
                      >
                        {PLATFORM_LABELS[pk] || pk}
                      </span>
                    ))}
                  </div>
                )}

                {src.homepage && (
                  <p className="text-[11px] text-slate-400 flex items-center gap-1 truncate">
                    <Globe className="w-3 h-3 shrink-0" />
                    <span className="truncate">{src.homepage}</span>
                  </p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
