# 音屋（YinWu）

一款纯净、优雅、100% 本地运行的全平台原生音乐与网络电台播放器，支持 **Windows、macOS、Linux、Android、iOS** 五大平台。

---

## 核心特性

- **100% 本地运行，零外部中转服务器**：所有网络请求、音频流转发、自定义音源解析与个人数据存储全部在您的设备本地完成。
- **内置精选免费曲库**：开箱即听中国传统民乐名曲（《高山流水》《渔舟唱晚》《春江花月夜》《茉莉花》等）与公共领域古典钢琴室内乐作品。
- **全球独立乐库**：集成 Jamendo（支持分类标签、关键词搜索与个人密钥配置）与 Audius 热门榜单。
- **网络广播电台 FM**：内置精选华语及国际直播频道，支持分类筛选、关键词搜索、`LIVE` 实时流播放与自适应高清码流解码。
- **自定义音源扩展生态**：兼容标准 v2.x 洛雪自定义音源脚本（`.js`），支持本地文件导入、粘贴源码、远程链接拉取；完整隔离运行时与加密解密工具集，解锁主流平台歌单广场、官方排行榜与分享链接直达。
- **沉浸式聆听体验**：
  - 深色 / 浅色双主题一键切换，桌面端左侧边栏 + 移动端底部 5 键导航自适应布局；
  - 列表正在播放曲目展示 3 柱动态声波动画；
  - 全屏沉浸播放页配备动态氛围光、黑胶唱片转动效与逐行同步滚动歌词；
  - 桌面端支持系统托盘控制、关闭最小化到托盘、开机自启与单实例防多开。
- **本地安全备份**：收藏、自建歌单、最近 120 首播放历史与音源配置支持一键导出/导入 `.json` 备份还原。

---

## 目录结构

```text
yinwu_app/
├── .github/workflows/
│   ├── build-windows.yml           # Windows 构建工作流
│   ├── build-macos.yml             # macOS Universal 通用版构建工作流
│   ├── build-linux.yml             # Linux (.AppImage / .deb) 构建工作流
│   ├── build-android.yml           # Android APK 构建工作流
│   └── build-ios.yml               # iOS 无签名 IPA 构建工作流
├── public/                         # 静态资源与浏览器预览图标
├── scripts/
│   ├── generate_icons.py           # 全平台图标生成脚本
│   ├── patch_android_project.py    # Android 权限与签名配置补丁
│   ├── patch_ios_project.py        # iOS 后台音频与网络配置补丁
│   └── verify_project.mjs          # 工程结构与契约一致性校验脚本
├── src/
│   ├── bridge/                     # 原生能力通信桥接层
│   ├── components/                 # 布局、播放栏、队列抽屉、全屏沉浸页
│   ├── pages/                      # 发现精选、独立乐库、电台、歌单、音源、我的、设置
│   ├── player/                     # 音频播放内核（支持实时流解码与媒体锁屏控制）
│   ├── runtime/                    # 自定义音源隔离沙箱与加解密工具
│   ├── services/                   # 精选曲库、独立乐库、电台与歌单数据服务
│   ├── store/                      # 全局状态与本地持久化调度
│   ├── utils/                      # LRC 歌词解析与封面渲染工具
│   └── __tests__/                  # 自动化单元测试套件
└── src-tauri/
    ├── capabilities/               # 全平台与桌面端权限声明
    ├── icons/                      # 全平台应用图标（ico / icns / png / svg）
    ├── mobile/android/             # Android 网络安全策略模板
    ├── src/                        # 原生核心模块（网络桥接、音频中继、存储、托盘）
    ├── Cargo.toml
    └── tauri.conf.json
```

---

## 本地开发运行

### 前置依赖
- Node.js >= 20
- Rust 工具链（`rustup`、`cargo`）及对应平台桌面端编译环境

### 启动开发环境

```bash
# 1. 安装前端依赖
npm install

# 2. 启动桌面端开发预览
npm run tauri dev
```

### 运行测试与工程检查

```bash
npm run typecheck
npm test
npm run build:web
npm run verify
```

---

## Android 正式签名配置（GitHub Actions）

工作流默认会自动为打包生成的 APK 进行签名并输出 `yinwu-android-universal.apk`（若未配置正式密钥，将自动生成临时证书以便个人设备测试安装）。

如需使用您自己的正式长期签名证书（推荐，便于后续版本覆盖升级），请在 GitHub 仓库的 **Settings → Secrets and variables → Actions** 中添加以下 3 个 Secret：

| Secret 名称 | 说明 |
| --- | --- |
| `ANDROID_KEY_BASE64` | `.jks` 签名证书文件经 Base64 编码后的单行字符串 |
| `ANDROID_KEY_ALIAS` | 证书别名（alias） |
| `ANDROID_KEY_PASSWORD` | 证书库与密钥密码 |

生成 `.jks` 并转换为 Base64 示例：

```bash
# 生成签名证书
keytool -genkey -v -keystore yinwu-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias yinwu

# Windows PowerShell 转 Base64
[Convert]::ToBase64String([IO.File]::ReadAllBytes("yinwu-release.jks")) | Set-Clipboard

# macOS / Linux 转 Base64
base64 -w 0 yinwu-release.jks
```

---

## 一键触发五端云端自动打包

1. 在本地提交代码并推送到您的 GitHub 仓库：
   ```bash
   git add .
   git commit -m "feat: 初始化音屋 YinWu 全平台播放器"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
   git push -u origin main
   ```
2. 推送版本标签触发全平台自动构建与 Release 发布：
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
3. 也可以在 GitHub 仓库的 **Actions** 左侧选择任意单个平台工作流（Windows / macOS / Linux / Android / iOS）点击 **Run workflow** 单独触发打包，并在运行结束后下载对应安装包、`yinwu-android-universal.apk` 或 `yinwu-ios.ipa`（无签名标准 `.ipa`，支持巨魔 TrollStore、轻松签、Sideloadly、AltStore 直接导入安装或自签）。
