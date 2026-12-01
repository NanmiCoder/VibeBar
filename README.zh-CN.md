<p align="center">
  <img src="./assets/readme/hero.png" width="100%" alt="AgyUsage — 基于 Rust 与 Tauri v2 的零 OAuth Google Antigravity 额度与离线 Token 监控桌面工具">
</p>

<p align="center">
  <strong>轻量级跨平台 Google Antigravity 额度与本地 Token 消耗托盘监控器 —— 严格通过原版官方 <code>agy</code> CLI 与纯本地日志扫描实现，零封号风险。</strong>
</p>

<p align="center">
  <a href="./README.md">English</a> · <strong>简体中文</strong>
</p>

<p align="center">
  <a href="#真机界面预览">界面预览</a> ·
  <a href="#为什么零-oauth-更安全">安全对比</a> ·
  <a href="#技术原理架构">技术架构</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#防风控护栏">安全护栏</a>
</p>

---

## 真机界面预览

<p align="center">
  <img src="./assets/readme/preview.png" width="100%" alt="AgyUsage.app macOS 菜单栏浮窗真实截图，展示 240 度剩余额度仪表盘与本地离线 Token 消耗面板">
</p>

- **原生 Rust + Tauri v2**（零 `node_modules`、零前端打包器、秒级启动、极小体积）。
- **双视图遥测面板**：
  - **剩余额度（Quota）**：顶部非对称 240° 弧形仪表盘直出 Gemini 5 小时剩余额度，下方分段刻度条展示 Gemini、Claude 与 GPT 的 **5 小时滚动额度**与**每周总额度**。
  - **本地消耗（Local Tokens）**：纯离线只读扫描本机 **Antigravity**（`conversations/*.db` + `transcript.jsonl`）与 **Gemini CLI**（`tmp/*/chats/session-*.json`），支持 **今日 / 7 天 / 30 天** 总量、输入/缓存/输出/思考拆分、趋势柱图与分模型消耗排行。
- **开箱即用的桌面体验**：中英双语自动跟随操作系统语言（`sys-locale`，设置内支持 `自动 / English / 中文` 即时切换）、一键隐私遮罩隐藏邮箱、多屏 DPI 自适应定位、支持置顶悬浮与 macOS 顶栏余量显示。

---

## 为什么零 OAuth 更安全？

<p align="center">
  <img src="./assets/readme/comparison.svg" width="100%" alt="第三方 OAuth 直连查额度工具与 AgyUsage 官方 CLI PTY 方案的风控对比图">
</p>

许多第三方额度监控工具会读取系统钥匙串或 `~/.gemini/` 中的个人 OAuth 凭证，并在代码中嵌入官方 `client_id` / `client_secret` 直接高频轮询 Google 内部 `v1internal` 接口——这直接踩在 Antigravity 服务条款红线上。

**AgyUsage 采用完全可审计的合规方案**：打开 [`src-tauri/Cargo.toml`](./src-tauri/Cargo.toml) 即可验证，整个项目**没有任何 HTTP 网络库**（无 `reqwest` / `hyper`），也**没有任何系统钥匙串或 OAuth 文件读取代码**。

---

## 技术原理架构

<p align="center">
  <img src="./assets/readme/architecture.svg" width="100%" alt="AgyUsage 三段式技术原理架构图：Tauri v2 桌面核心与离线 Token 扫描器、portable-pty 与 VT100 55x180 终端仿真器、零 OAuth 信任边界与原版官方 agy CLI">
</p>

1. **Tauri v2 桌面核心（`src-tauri/src/lib.rs`、`storage.rs`）**
   负责系统托盘、多屏 DPI 浮窗定位、`sys-locale` 自动中英双语、基于 `Condvar` 的低频调度器（默认手动模式 **0 后台唤醒**）、单飞并发锁、10s/60s 冷却防抖与原子化本地缓存。
2. **纯离线本地 Token 扫描器（`src-tauri/src/token_usage.rs`）**
   直接以只读方式解析 Antigravity 本地 SQLite `gen_metadata` 原生 Protobuf 元数据与 Gemini CLI 会话 JSON，毫秒级完成最近 30 天消耗统计，全程零网络通信。
3. **跨平台 PTY + VT100 引擎（`src-tauri/src/pty_quota.rs`）**
   通过 `portable-pty`（macOS/Linux POSIX PTY、Windows ConPTY 且自动兼容 `.cmd`/`.bat`）在独立空目录 `pty-sandbox` 中拉起原版未修改的官方 `agy` 二进制，输入 `/usage`，经 `vt100`（`55×180`）仿真终端还原屏幕网格后按边界精确解析，并通过 RAII `ChildGuard` 立即清理退出。
4. **零 OAuth 信任边界（Trust Wall）**
   所有钥匙串读取、OAuth 刷新、User-Agent、TLS 指纹与后端通信 **100% 由 Google 官方原版 `agy` 独立完成**。

---

## 快速开始

### 直接下载发行版

每次推送版本标签（`v*`）时，GitHub Actions 自动构建全架构安装包：
- **macOS**：Apple Silicon（`aarch64`）`.dmg` 与 Intel（`x86_64`）`.dmg`
- **Windows**：Intel/AMD（`x64`）与 ARM64（`aarch64`）`.msi` / `-setup.exe`

前往 [Releases](https://github.com/NanmiCoder/agy-usage/releases) 页面下载。

### 从源码构建

**环境要求**：已安装并登录官方 [Antigravity CLI (`agy`)](https://antigravity.google)，已安装 [Rust](https://rustup.rs)（`1.80+`）。Linux 需安装 `libwebkit2gtk-4.1-dev` 与 `libappindicator3-dev`。

```bash
git clone https://github.com/NanmiCoder/agy-usage.git
cd agy-usage/src-tauri

# 运行全部单元测试（VT100、ConPTY、Protobuf Token 扫描、多语言、托盘摘要）
cargo test

# 启动桌面托盘程序
cargo run
```

```bash
# macOS：一键构建本地 AgyUsage.app（无需安装 tauri-cli）
./scripts/build-macos-app.sh
open ./dist/AgyUsage.app

# 构建跨平台安装包（.dmg / .msi / .AppImage / .deb）
cargo install tauri-cli --version "^2"
cargo tauri build
```

---

## 防风控护栏

| 机制 / 默认值 | 说明 |
|---|---|
| **默认手动刷新（0 唤醒）** | 仅在你点击刷新时执行一次官方 `agy /usage`，行为与真人手敲完全一致 |
| **可选低频自动刷新** | 仅开放 `15m` / `30m` / `60m`，基于墙钟时间的 `Condvar` 调度，杜绝高频轮询 |
| **冷却防抖保护** | 手动 10s / 自动 60s 冷却窗口，防止误触连点 |
| **纯本地 Token 统计** | 只读扫描本机 `~/.gemini/` 日志与 SQLite，零联网请求 |
| **零凭证接触** | 绝不读取钥匙串、Secret Service 或任何 OAuth 凭证文件 |
| **本地配置目录** | `~/.config/agy-usage/` 仅保存 `settings.json` 与 `last-quota.json`（不含任何 Token） |

---

## 开源协议

[MIT](./LICENSE)
