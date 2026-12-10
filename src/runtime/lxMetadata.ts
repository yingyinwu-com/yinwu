export interface LxScriptMetadata {
  name: string;
  version: string;
  description: string;
  author: string;
  homepage: string;
}

const DEFAULT_META: LxScriptMetadata = {
  name: '未命名自定义音源',
  version: '1.0.0',
  description: '用户导入的自定义音源脚本',
  author: '未知作者',
  homepage: '',
};

/**
 * Extract `@name`, `@version`, `@description`, `@author`, `@homepage` from
 * standard LX Music user script header comments.
 */
export function parseLxScriptMetadata(rawScript: string, fallbackName?: string): LxScriptMetadata {
  const headerSlice = rawScript.slice(0, 4096);
  const meta: LxScriptMetadata = {
    ...DEFAULT_META,
    name: fallbackName?.replace(/\.js$/i, '') || DEFAULT_META.name,
  };

  const tagRegex = /^\s*(?:\*|\/\/)?\s*@([a-zA-Z0-9_-]+)\s+(.+?)\s*$/gm;
  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(headerSlice)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2].trim();
    if (!val) continue;

    switch (key) {
      case 'name':
        meta.name = val;
        break;
      case 'version':
        meta.version = val.replace(/^v+/i, '').trim() || val;
        break;
      case 'description':
      case 'desc':
        meta.description = val;
        break;
      case 'author':
        meta.author = val;
        break;
      case 'homepage':
      case 'url':
        meta.homepage = val;
        break;
    }
  }

  return meta;
}
