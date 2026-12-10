import { nativeHttpRequest } from '../bridge/nativeBridge';
import type { CustomSourceRecord, SourcePlatformInfo } from '../types/music';
import { createLxUtils } from './lxUtils';

export const LX_EVENT_NAMES = {
  request: 'request',
  inited: 'inited',
  updateAlert: 'updateAlert',
} as const;

export interface LxRequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  json?: unknown;
  form?: Record<string, unknown>;
  formData?: Record<string, unknown>;
  timeout?: number;
  responseType?: 'text' | 'json' | 'base64' | 'arraybuffer';
}

export type LxRequestCallback = (
  err: Error | null,
  resp: {
    statusCode: number;
    statusMessage: string;
    headers: Record<string, string>;
    body: unknown;
    raw: string;
  } | null,
  body?: unknown
) => void;

export interface LxScriptRequestPayload {
  source: string;
  action: string;
  info: {
    type?: string;
    musicInfo?: {
      name?: string;
      singer?: string;
      albumName?: string;
      songmid?: string | number;
      hash?: string;
      copyrightId?: string;
      interval?: number;
      img?: string;
      meta?: Record<string, unknown>;
    };
  };
}

export interface LxSandboxInstance {
  sourceId: string;
  rawScript: string;
  ready: boolean;
  sources: Record<string, SourcePlatformInfo>;
  updateAlert?: { log?: string; updateUrl?: string };
  request: (payload: LxScriptRequestPayload) => Promise<unknown>;
  dispose: () => void;
}

/**
 * Execute an LX Music v2.x user script inside an isolated sandbox context
 * with `window`/`global`/`self`/`globalThis` aliasing, full `lx` API surface,
 * and Rust native HTTP bridging.
 */
export async function createLxSandbox(record: CustomSourceRecord): Promise<LxSandboxInstance> {
  const listeners = new Map<string, Array<(payload: unknown) => unknown>>();
  const activeTimers = new Set<number>();
  let disposed = false;

  let initedResolve: ((info: { sources: Record<string, SourcePlatformInfo> }) => void) | null =
    null;
  let initedReject: ((err: Error) => void) | null = null;
  let isInited = false;
  let registeredSources: Record<string, SourcePlatformInfo> = {};
  let updateAlertInfo: { log?: string; updateUrl?: string } | undefined;

  const initPromise = new Promise<{ sources: Record<string, SourcePlatformInfo> }>(
    (resolve, reject) => {
      initedResolve = resolve;
      initedReject = reject;
    }
  );

  const utils = createLxUtils();

  const lxApi = {
    version: '2.0.0',
    env: 'desktop',
    EVENT_NAMES: { ...LX_EVENT_NAMES },
    currentScriptInfo: {
      name: record.name,
      description: record.description,
      version: record.version,
      author: record.author,
      homepage: record.homepage,
      rawScript: record.rawScript,
    },
    utils,
    on(eventName: string, handler: (payload: unknown) => unknown) {
      if (typeof handler !== 'function') return;
      const list = listeners.get(eventName) ?? [];
      list.push(handler);
      listeners.set(eventName, list);
    },
    async send(eventName: string, data: unknown) {
      if (eventName === LX_EVENT_NAMES.inited) {
        const payload = (data ?? {}) as {
          status?: boolean;
          openDevTools?: boolean;
          sources?: Record<string, SourcePlatformInfo>;
        };
        if (payload.status === false) {
          initedReject?.(new Error('音源脚本初始化返回失败状态'));
          return;
        }
        registeredSources = payload.sources ?? {};
        isInited = true;
        initedResolve?.({ sources: registeredSources });
        return;
      }

      if (eventName === LX_EVENT_NAMES.updateAlert) {
        const payload = (data ?? {}) as { log?: string; updateUrl?: string };
        updateAlertInfo = payload;
        return;
      }

      const handlers = listeners.get(eventName) ?? [];
      let lastResult: unknown;
      for (const h of handlers) {
        lastResult = await h(data);
      }
      return lastResult;
    },
    request(url: string, optionsOrCb: LxRequestOptions | LxRequestCallback, maybeCb?: LxRequestCallback) {
      let options: LxRequestOptions = {};
      let callback: LxRequestCallback | undefined;
      if (typeof optionsOrCb === 'function') {
        callback = optionsOrCb;
      } else {
        options = optionsOrCb ?? {};
        callback = maybeCb;
      }

      let aborted = false;
      const formNormalized: Record<string, string> | undefined = options.form
        ? Object.fromEntries(
            Object.entries(options.form).map(([k, v]) => [k, v == null ? '' : String(v)])
          )
        : options.formData
          ? Object.fromEntries(
              Object.entries(options.formData).map(([k, v]) => [k, v == null ? '' : String(v)])
            )
          : undefined;

      const timeoutMs = typeof options.timeout === 'number' && options.timeout > 0 ? options.timeout : 20000;

      const run = async () => {
        try {
          const resp = await nativeHttpRequest({
            url,
            method: (options.method ?? (formNormalized || options.json || options.body ? 'POST' : 'GET')).toUpperCase(),
            headers: options.headers,
            body: typeof options.body === 'string' ? options.body : undefined,
            json: options.json,
            form: formNormalized,
            timeoutMs,
            responseType: options.responseType ?? 'text',
          });

          if (aborted || disposed) return;

          let parsedBody: unknown = resp.body;
          if (!resp.isBase64 && typeof resp.body === 'string') {
            const trimmed = resp.body.trim();
            if (
              (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
              (trimmed.startsWith('[') && trimmed.endsWith(']'))
            ) {
              try {
                parsedBody = JSON.parse(trimmed);
              } catch {
                parsedBody = resp.body;
              }
            }
          }

          const respObj = {
            statusCode: resp.status,
            statusMessage: resp.ok ? 'OK' : `HTTP ${resp.status}`,
            headers: resp.headers,
            body: parsedBody,
            raw: resp.body,
          };

          callback?.(null, respObj, parsedBody);
        } catch (err) {
          if (aborted || disposed) return;
          const errorObj = err instanceof Error ? err : new Error(String(err));
          callback?.(errorObj, null, undefined);
        }
      };

      void run();

      return () => {
        aborted = true;
      };
    },
  };

  const BufferShim = {
    from: utils.buffer.from,
    alloc: (size: number, fill = 0) => {
      const len = Math.max(0, Math.floor(size));
      const arr = new Uint8Array(len);
      if (fill) arr.fill(fill);
      return utils.buffer.from(arr);
    },
    isBuffer: (obj: unknown) => obj instanceof Uint8Array,
    byteLength: (str: string) => new TextEncoder().encode(str).length,
    concat: (list: Uint8Array[]) => {
      const total = list.reduce((sum, item) => sum + item.length, 0);
      const out = new Uint8Array(total);
      let offset = 0;
      for (const item of list) {
        out.set(item, offset);
        offset += item.length;
      }
      return utils.buffer.from(out);
    },
  };

  // Build isolated global scope without leaking host globals like Tauri internals or localStorage
  const sandboxGlobal: Record<string, unknown> = {
    lx: lxApi,
    Buffer: BufferShim,
    console,
    Math,
    Date,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    TypeError,
    SyntaxError,
    Promise,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Symbol,
    Uint8Array,
    Int8Array,
    Uint16Array,
    Int32Array,
    ArrayBuffer,
    DataView,
    TextEncoder,
    TextDecoder,
    URL,
    URLSearchParams,
    encodeURIComponent,
    decodeURIComponent,
    encodeURI,
    decodeURI,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    atob: globalThis.atob.bind(globalThis),
    btoa: globalThis.btoa.bind(globalThis),
    setTimeout: (fn: (...args: unknown[]) => void, ms?: number, ...args: unknown[]) => {
      const id = window.setTimeout(() => {
        activeTimers.delete(id);
        if (!disposed) fn(...args);
      }, ms);
      activeTimers.add(id);
      return id;
    },
    clearTimeout: (id: number) => {
      activeTimers.delete(id);
      window.clearTimeout(id);
    },
    setInterval: (fn: (...args: unknown[]) => void, ms?: number, ...args: unknown[]) => {
      const id = window.setInterval(() => {
        if (!disposed) fn(...args);
      }, ms);
      activeTimers.add(id);
      return id;
    },
    clearInterval: (id: number) => {
      activeTimers.delete(id);
      window.clearInterval(id);
    },
  };

  sandboxGlobal.window = sandboxGlobal;
  sandboxGlobal.global = sandboxGlobal;
  sandboxGlobal.self = sandboxGlobal;
  sandboxGlobal.globalThis = sandboxGlobal;

  try {
    // Non-strict mode function allows legacy/obfuscated LX scripts that rely on implicit globals
    const runner = new Function(
      'lx',
      'window',
      'global',
      'self',
      'globalThis',
      record.rawScript
    );
    runner.call(
      sandboxGlobal,
      lxApi,
      sandboxGlobal,
      sandboxGlobal,
      sandboxGlobal,
      sandboxGlobal
    );
  } catch (err) {
    throw new Error(
      `音源脚本执行异常: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  // Wait up to 6 seconds for script to emit `inited`
  const timeoutGuard = new Promise<never>((_, reject) => {
    const id = window.setTimeout(() => {
      activeTimers.delete(id);
      reject(new Error('音源脚本初始化超时（未收到 inited 就绪信号）'));
    }, 6000);
    activeTimers.add(id);
  });

  if (!isInited) {
    await Promise.race([initPromise, timeoutGuard]);
  }

  return {
    sourceId: record.id,
    rawScript: record.rawScript,
    ready: true,
    sources: registeredSources,
    updateAlert: updateAlertInfo,
    async request(payload: LxScriptRequestPayload): Promise<unknown> {
      if (disposed) {
        throw new Error('音源实例已销毁');
      }
      const handlers = listeners.get(LX_EVENT_NAMES.request) ?? [];
      if (handlers.length === 0) {
        throw new Error('当前音源未注册请求处理监听器');
      }
      let result: unknown;
      for (const handler of handlers) {
        result = await handler(payload);
      }
      return result;
    },
    dispose() {
      disposed = true;
      for (const id of activeTimers) {
        window.clearTimeout(id);
        window.clearInterval(id);
      }
      activeTimers.clear();
      listeners.clear();
    },
  };
}
