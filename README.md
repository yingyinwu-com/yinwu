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

## 下载与安装

请前往仓库的 [**Releases**](https://github.com/yingyinwu-com/yinwu/releases) 页面下载对应平台安装包：

| 平台 | 安装包 | 说明 |
| --- | --- | --- |
| **Windows (`x86_64`)** | `YinWu_1.0.0_x64-setup.exe` / `YinWu_1.0.0_x64-portable.zip` | 提供标准安装向导与绿色免安装便携版 |
| **macOS (`Universal`)** | `YinWu_1.0.0_universal.dmg` | 原生通用版，同时兼容 Apple Silicon (M 系列) 与 Intel 芯片 |
| **Linux (`x86_64`)** | `YinWu_1.0.0_amd64.AppImage` / `YinWu_1.0.0_amd64.deb` | 提供免安装 AppImage 与 Debian / Ubuntu 安装包 |
| **Android (`Universal`)** | `YinWu_1.0.0_android-universal.apk` | 全架构通用直装包，支持主流手机、平板与模拟器直接安装 |
| **iOS (`arm64`)** | `YinWu_1.0.0_ios.ipa` | 标准无签名 IPA，可使用巨魔（TrollStore）、轻松签、Sideloadly 或 AltStore 导入安装 |

---

## 目录结构

```text
yinwu_app/
├── .github/workflows/              # 各平台独立自动化构建工作流
├── public/                         # 静态资源与图标
├── scripts/                        # 图标生成、移动端工程补丁与工程校验脚本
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

## 本地开发与源码构建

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
