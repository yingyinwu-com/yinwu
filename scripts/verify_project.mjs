import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const errors = [];
function assert(cond, msg) {
  if (!cond) errors.push(msg);
}

console.log('正在执行音屋（YinWu）工程静态契约与产品规范校验...');

// 1. Verify tauri.conf.json & capabilities
const tauriConfPath = path.join(ROOT, 'src-tauri', 'tauri.conf.json');
const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf-8'));
assert(tauriConf.productName === '音屋', 'tauri.conf.json productName 必须为 音屋');
assert(tauriConf.identifier === 'net.yingyinwu.music', 'tauri.conf.json identifier 必须为 net.yingyinwu.music');
assert(tauriConf.build?.frontendDist === '../dist', 'frontendDist 必须指向 ../dist');

for (const capFile of ['default.json', 'desktop.json']) {
  const p = path.join(ROOT, 'src-tauri', 'capabilities', capFile);
  assert(fs.existsSync(p), `缺少权限文件 capabilities/${capFile}`);
  JSON.parse(fs.readFileSync(p, 'utf-8'));
}

// 2. Verify Cargo.toml desktop/mobile target isolation
const cargoToml = fs.readFileSync(path.join(ROOT, 'src-tauri', 'Cargo.toml'), 'utf-8');
const globalDepsSection = cargoToml.split('[target.')[0] ?? '';
assert(!globalDepsSection.includes('tauri-plugin-single-instance'), 'single-instance 不得置于全局依赖');
assert(!globalDepsSection.includes('tauri-plugin-autostart'), 'autostart 不得置于全局依赖');
assert(!globalDepsSection.includes('tray-icon'), 'tray-icon 不得置于全局 tauri features');
assert(cargoToml.includes('crate-type = ["staticlib", "cdylib", "rlib"]'), 'Cargo.toml [lib] 缺少移动端 crate-type');

// 3. Verify Rust #[tauri::command] <-> generate_handler![] <-> Frontend invoke() alignment
const rustSrcDir = path.join(ROOT, 'src-tauri', 'src');
const rustFiles = fs.readdirSync(rustSrcDir).filter((f) => f.endsWith('.rs'));
const definedCommands = new Set();

for (const file of rustFiles) {
  const src = fs.readFileSync(path.join(rustSrcDir, file), 'utf-8');
  const cmdRegex = /#\[tauri::command\]\s*(?:pub\s+)?(?:async\s+)?fn\s+([a-zA-Z0-9_]+)/g;
  let m;
  while ((m = cmdRegex.exec(src)) !== null) {
    definedCommands.add(m[1]);
  }
}

const libRs = fs.readFileSync(path.join(rustSrcDir, 'lib.rs'), 'utf-8');
const handlerMatch = libRs.match(/generate_handler!\[([\s\S]*?)\]/);
assert(Boolean(handlerMatch), 'lib.rs 中缺少 tauri::generate_handler![]');
const registeredCommands = new Set(
  (handlerMatch?.[1] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);

for (const cmd of definedCommands) {
  assert(registeredCommands.has(cmd), `Rust 命令 ${cmd} 未在 generate_handler![] 中注册`);
}

const nativeBridgeTs = fs.readFileSync(path.join(ROOT, 'src', 'bridge', 'nativeBridge.ts'), 'utf-8');
const invokeRegex = /invoke(?:<[^>]+>)?\(\s*['"]([a-zA-Z0-9_]+)['"]/g;
let im;
while ((im = invokeRegex.exec(nativeBridgeTs)) !== null) {
  assert(registeredCommands.has(im[1]), `前端调用的原生命令 ${im[1]} 未在 Rust 中注册`);
}

// 4. Verify all required icons exist and are non-empty
const requiredIcons = [
  'src-tauri/icons/icon.svg',
  'src-tauri/icons/icon.png',
  'src-tauri/icons/32x32.png',
  'src-tauri/icons/128x128.png',
  'src-tauri/icons/128x128@2x.png',
  'src-tauri/icons/icon.ico',
  'src-tauri/icons/icon.icns',
  'public/icon.svg',
  'public/favicon.png',
];
for (const rel of requiredIcons) {
  const full = path.join(ROOT, rel);
  assert(fs.existsSync(full) && fs.statSync(full).size > 0, `图标文件缺失或为空: ${rel}`);
}

// 5. Verify 5 per-platform GitHub Actions workflows
const expectedWorkflows = [
  { file: 'build-windows.yml', tokens: ['workflow_dispatch:', '--bundles nsis'] },
  { file: 'build-macos.yml', tokens: ['workflow_dispatch:', 'universal-apple-darwin'] },
  { file: 'build-linux.yml', tokens: ['workflow_dispatch:', '--bundles deb,appimage'] },
  { file: 'build-android.yml', tokens: ['workflow_dispatch:', 'yinwu-android-universal.apk', 'patch_android_project.py'] },
  { file: 'build-ios.yml', tokens: ['workflow_dispatch:', 'patch_ios_project.py', 'yinwu-ios.ipa', 'CODE_SIGNING_ALLOWED=NO'] },
];
for (const wf of expectedWorkflows) {
  const wfPath = path.join(ROOT, '.github', 'workflows', wf.file);
  assert(fs.existsSync(wfPath), `缺少平台工作流文件 .github/workflows/${wf.file}`);
  const yml = fs.readFileSync(wfPath, 'utf-8');
  for (const token of wf.tokens) {
    assert(yml.includes(token), `${wf.file} 缺少必要配置: ${token}`);
  }
}

// 6. Verify user-facing UI text does NOT leak internal technical stack terms
const forbiddenUiTerms = [
  /\bRust\b/i,
  /\bTauri\b/i,
  /\bWebView\b/i,
  /\bSQLite\b/i,
  /\bNode\.js\b/i,
  /\bNode\b/,
  /\bIPC\b/,
];

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(p));
    else if (entry.name.endsWith('.tsx')) out.push(p);
  }
  return out;
}

const uiFiles = [
  ...walkFiles(path.join(ROOT, 'src', 'pages')),
  ...walkFiles(path.join(ROOT, 'src', 'components')),
];

for (const file of uiFiles) {
  const content = fs.readFileSync(file, 'utf-8');
  // Strip JSX comments and import lines before checking visible UI copy
  const stripped = content
    .replace(/import\s+[\s\S]*?from\s+['"][^'"]+['"];?/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
  // Extract quoted strings and JSX text nodes
  const textChunks = [
    ...Array.from(stripped.matchAll(/>([^<>{}]+)</g)).map((m) => m[1]),
    ...Array.from(stripped.matchAll(/(?:title|placeholder|aria-label)=["']([^"']+)["']/g)).map((m) => m[1]),
  ];
  for (const chunk of textChunks) {
    for (const pat of forbiddenUiTerms) {
      if (pat.test(chunk)) {
        errors.push(`界面文件 ${path.relative(ROOT, file)} 包含禁止展示给用户的底层技术词汇 (${pat}): "${chunk.trim()}"`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error('\n校验失败，发现以下问题:');
  for (const err of errors) {
    console.error('  - ' + err);
  }
  process.exit(1);
}

console.log(`校验全部通过！已核对 ${registeredCommands.size} 个原生命令、${requiredIcons.length} 个图标资产、跨平台依赖隔离与 UI 文案规范。`);
