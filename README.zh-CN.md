<p align="center">
  <img src="./assets/readme/hero-banner.jpg" width="100%" alt="VibeBar — 瑞士纸白与黑曜石 Bento 风格桌面监控栏，统一管理六大官方 AI 编程 CLI 额度、增量离线 Token 统计与热力图">
</p>

<h1 align="center">VibeBar</h1>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-NO%20CLAUDE-B91C1C?style=for-the-badge" alt="License: NO CLAUDE"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/Commercial%20Resale-Requires%20Permission-374151?style=for-the-badge" alt="Commercial Resale Requires Permission"></a>
</p>

<p align="center"><strong>抵制 Anthropic。我们拒绝授权 Anthropic 使用 VibeBar 代码，包括用于训练或评测 Claude。</strong></p>

<p align="center">
  <strong>零 OAuth、零封号风险的跨平台 AI 编程 CLI 桌面与托盘监控器 —— 支持 12 款官方 CLI 与 2 款桌面助手（8 款实时额度、1 款按量余额、5 款仅本地统计）、文件级增量 Token 与缓存命中分析、单次请求测速、热力图分享卡片及验签在线更新。</strong>
</p>

<p align="center">
  <a href="./README.md">English</a> · <strong>简体中文</strong> · <a href="https://github.com/NanmiCoder/VibeBar/releases/latest">下载最新发行版</a>
</p>

<div align="center">
<table>
  <tr>
    <td align="center" width="144">
      <img src="./ui/icons/antigravity-color.svg" width="28" height="28" alt="Google Antigravity" /><br />
      <strong>Antigravity</strong><br /><sub><code>agy</code> · <code>gemini</code></sub>
    </td>
    <td align="center" width="144">
      <img src="./ui/icons/codex-color.svg" width="28" height="28" alt="OpenAI Codex" /><br />
      <strong>Codex</strong><br /><sub><code>codex</code></sub>
    </td>
    <td align="center" width="144">
      <img src="./ui/icons/claude-color.svg" width="28" height="28" alt="Anthropic Claude Code" /><br />
      <strong>Claude Code</strong><br /><sub><code>claude</code></sub>
    </td>
    <td align="center" width="144">
      <img src="./ui/icons/grok-color.svg" width="28" height="28" alt="xAI Grok" /><br />
      <strong>Grok</strong><br /><sub><code>grok</code></sub>
    </td>
    <td align="center" width="144">
      <img src="./ui/icons/kimi-color.svg" width="28" height="28" alt="Kimi Code" /><br />
      <strong>Kimi Code</strong><br /><sub><code>kimi</code></sub>
    </td>
    <td align="center" width="144">
      <img src="./ui/icons/minimax-color.svg" width="28" height="28" alt="MiniMax" /><br />
      <strong>MiniMax</strong><br /><sub><code>mmx</code></sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="144">
      <img src="./ui/icons/codebuddy-color.svg" width="28" height="28" alt="Tencent CodeBuddy" /><br />
      <strong>CodeBuddy</strong><br /><sub><code>codebuddy</code></sub>
    </td>
    <td align="center" width="144">
      <img src="./ui/icons/qoder-color.svg" width="28" height="28" alt="Alibaba Qoder" /><br />
      <strong>Qoder</strong><br /><sub><code>qodercli</code></sub>
    </td>
    <td align="center" width="144">
      <img src="./ui/icons/trae-color.svg" width="28" height="28" alt="ByteDance TRAE CLI" /><br />
      <strong>TRAE CLI</strong><br /><sub><code>traecli</code></sub>
    </td>
    <td align="center" width="144">
      <img src="./ui/icons/commandcode-color.svg" width="28" height="28" alt="Command Code" /><br />
      <strong>Command Code</strong><br /><sub><code>command-code</code></sub>
    </td>
    <td align="center" width="144">
      <img src="./ui/icons/dsh-color.svg" width="28" height="28" alt="DeepSeek Harness" /><br />
      <strong>DeepSeek Harness</strong><br /><sub><code>dsh</code></sub>
    </td>
    <td align="center" width="144">
      <img src="./ui/icons/opencode-color.svg" width="28" height="28" alt="OpenCode" /><br />
      <strong>OpenCode</strong><br /><sub><code>opencode</code></sub>
    </td>
  </tr>
  <tr>
    <td colspan="3" align="center">
      <img src="./ui/icons/workbuddy-color.png" width="28" height="28" alt="WorkBuddy" /><br />
      <strong>WorkBuddy</strong>
    </td>
    <td colspan="3" align="center">
      <img src="./ui/icons/doubaowork-color.png" width="28" height="28" alt="Doubao Work" /><br />
      <strong>豆包工作</strong>
    </td>
  </tr>
</table>
</div>

<p align="center">
  <a href="#核心特性">核心特性</a> ·
  <a href="#当前各平台查询方式">查询方式</a> ·
  <a href="#配置-cli-或桌面助手">使用准备</a> ·
  <a href="#为什么零-oauth-更安全">安全对比</a> ·
  <a href="#技术原理架构">技术架构</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#防风控与性能护栏">安全护栏</a>
</p>

<p align="center">
  <img src="./assets/readme/preview.zh-CN.png" width="100%" alt="VibeBar 浅色 Bento 桌面端界面：左侧官方品牌 CLI 侧栏、180° 分段朱红额度表盘、带每日缓存命中率的柱状图悬浮卡、官方模型额度池与模型消耗排行">
</p>

---

## 特别致谢

[@informalgit](https://github.com/informalgit)，谢谢你，兄弟！你当时在直播间分享的那个点子，给了我最初的灵感。后来，就有了 VibeBar。

## 核心特性

- **原生 Rust + Tauri v2**：零 `node_modules`、零前端打包器、约 11 MB 轻量体积，macOS 版经 Developer ID 签名与 Apple 公证（支持 Windows x64 / ARM64 与 Linux x64）；支持独立 Dock/任务栏桌面应用与后台托盘常驻（可选仅托盘模式）、浅色/深色/跟随系统主题，配合持久化本地缓存实现秒开即显。
- **12 款官方 CLI 与 2 款桌面助手统一侧栏（支持自定义隐藏）**：支持 **Google Antigravity (`agy` · `gemini`)**、**OpenAI Codex (`codex`)**、**Anthropic Claude Code (`claude`)**、**xAI Grok (`grok`)**、**Kimi Code (`kimi`)**、**MiniMax (`mmx`)**、**Qoder / Qoder CN (`qodercli` · `qoderclicn`)** 与 **OpenCode (`opencode`)**（Go 5H/周额度、CLI 与桌面端共享 SQLite Token 及请求测速）实时额度 + 离线 Token、**DeepSeek Harness (`dsh`)** 账户余额与本地会话用量，同时支持 **CodeBuddy (`codebuddy`)**、**TRAE CLI (`traecli`)** 与 **Command Code (`command-code`)** 纯离线本地 Token 与请求测速。**WorkBuddy** 和 **豆包工作** 可独立查看桌面端本地用量。全新安装默认展示 Antigravity、Codex、Claude Code 及本机已检测到的来源，其余可通过 **+ 添加更多来源** 或 **设置 → 显示数据来源**（含「隐藏未检测到的来源」）随时增删。
- **统一文件级增量 Token 索引与 >30 天留存引导（不伤机器性能）**：采用 zstd 压缩的文件级增量索引（`token-index-v1.json.zst`），基于 `(mtime, size)` 精确跳过未变动的历史会话文件，并支持超过 25 天的历史数据按日压实归档（即便 Claude Code / Gemini CLI 30 天自动清理旧日志也不会丢失已统计历史），**最多 4 线程温和并发**、**Single-Flight 合并**、**150 秒新鲜度 TTL**、**空闲 0 写盘**。概览（今日/7D/30D/180D）、模型详情排行（支持直接切换 今日/7D/30D/180D）、分享热力图（30D/90D/180D）与顶栏今日统计共用同一套索引，内置纯只读的 **>30 天 CLI 会话留存检测与引导**（Claude Code / Gemini CLI / CodeBuddy / Qoder）。
- **单次请求测速与 TTFT 基准（「请求」页）**：纯离线解析每次请求的 tok/s、TTFT、总耗时与缓存命中率，拆清 **端到端 / 流式吐字** 双测速口径，支持 `近15m` / `近20次` 实时速、时段柱状图下钻、异常筛选与 15 秒静默增量刷新。
- **macOS 顶部状态栏显示（额度 + 今日 Token）**：支持 **关闭 / 额度 / Token / 额度+Token** 四档切换，可实时展示所有 CLI 今日 Token 总消耗（与「全部 → 今日」完全一致）。
- **分享卡片工作室（30 天 / 90 天 / 180 天热力图）**：纯离线本地绘制 `1920×1200` 高清 PNG，默认 **瑞士纸白** 主题（可切换 **暗夜曜石** 并记住偏好），含 Top 5 模型消耗排行、最高 26 周 P90 活跃热力图、缓存命中仪表、清晰醒目的 GitHub Logo 与仓库地址底栏、扫描中实时进度与流畅动效，支持一键复制（`⌘⇧C` / `Ctrl+Shift+C`）或保存至下载目录。
- **验签在线自动更新 + 系统代理自适应**：内置基于 GitHub Releases 的 Ed25519 验签一键更新，自动识别 macOS（`scutil`）与 Windows 系统代理，支持自定义 HTTP/HTTPS/SOCKS5 代理及不可达自动直连回退。
- **低余额悬浮预警、过期缓存提示与双语细节**：支持每周/5H 双窗口多档阈值（`20%` / `10%` / `5%`）不抢焦点桌面浮窗提醒；刷新失败时清晰标注过期缓存额度与上次同步时间；自动跟随系统语言（中文原生 **亿/万** · 英文 `B/M/K`），并支持点击邮箱一键隐私遮罩。

---

### 每日额度消耗

在**概览 → 核心额度**点击**今日消耗**，可查看近 7 个本地自然日（00:00–23:59）的累计降幅、首次和末次剩余额度、采样时段与次数。用下拉菜单切换额度池和窗口。周额度与 5 小时额度可能反映同一批请求，请分开看。

![近 7 天的订阅额度消耗，使用 Codex 示例数据](./assets/readme/quota-history.png)

- 每天以第一次成功刷新为起点，只累计相邻读数的下降。例如剩余 80% → 60% → 100% → 90%，累计下降 30 个百分点。多次重置后可能超过 100 个百分点。只有一次采样时，面板会提示采样次数，消耗尚未知。
- 沿用现有的自动或手动刷新设置。不会把缓存当作新采样，也不会跨午夜推算。关闭应用、休眠或两次刷新之间发生的消耗和回补可能漏计。该数值仅为观测结果，不能直接折算成 Token 或金额。
- 每个额度池和窗口的日汇总写入本机配置目录的 `quota-history.sqlite`，不会上传。历史库用带本机随机盐的散列区分可识别的账号和套餐，不存明文邮箱。CLI 不提供账号时（如 Kimi 和 OpenCode），切换账号可能混算。退出 VibeBar 后删除该文件可清空记录。
- Antigravity 明确提示退出登录时，VibeBar 会清除额度缓存。未返回账号的连续读数单独统计，可在重启后接续。账号从可识别变为未知时会重新设定基线。若本次写入失败，面板仍展示之前保存的记录并提示本次未保存。

**分析字段**保存在 `daily_quota` 表中。版本 2 按服务、账号与套餐范围、本地日期、额度池和窗口分别累计。旧版记录保留在下拉菜单中，单独显示，缺失的指标留空。

| 字段 | 含义 |
| --- | --- |
| `plan_tier` | 标准化的已知套餐名。无法确定或仅能从模型推断时留空，临时加速倍数不计入套餐名。 |
| `pool_id` | 服务内的稳定标识。Codex 使用 CLI 返回的额度池 ID，其他服务使用统一大小写和空白的池名。 |
| `window_minutes` | 已知窗口时长，单位为分钟。时长未知、按自然月或按积分结算时留空。Codex 未给时长时按原始主、次窗口分开记录。 |
| `reset_count` | 当天相邻采样中剩余额度回升的次数。部分回补也会计入，采样之间的重置可能漏计。 |
| `max_sample_gap` | 当天相邻有效采样的最长间隔，单位为秒。仅一次采样时留空。判断覆盖程度还要看首末采样时间。 |
| `schema_version` | 日汇总的记录格式版本。分析新字段时可筛选版本 2。 |

### 年度报告 · VibeBar Replay

![VibeBar Replay 年度模型榜，使用示例数据](./assets/readme/replay.png)

在侧栏选择 **年度报告**，选择年份和来源，点击 **同意并生成年度报告**。可以预览、拖动进度条、隐藏金额，或将带配乐的横屏 36 秒、竖屏 19 秒视频保存到下载目录。导出时请保持窗口可见。保存成功后，点击底部的 **在 Finder 中显示**（macOS）或 **在文件资源管理器中显示**（Windows）即可选中视频，Linux 可点击 **打开所在文件夹**。优先使用系统 WebView 的 MP4 编码器，部分系统会导出 WebM，缺少编码器时仍可预览。

- 按本地自然年汇总所选来源的可读日志和留存记录，当年统计至今天。可单独选择 DeepSeek Harness、WorkBuddy 和豆包工作。豆包工作仅含已记录的输入 Token。已清理的记录可能无法恢复。
- 可选的深夜时刻（00:00–04:59）和最长对话（按年内用户消息条数）支持 Codex、Claude Code 和 DeepSeek Harness。明细会分开提示用量读取失败和对话统计不完整。报告不含聊天原文或路径。
- 点击 **年度模型榜** 可直接跳到按 Token 排序的前 10 名。横竖屏都保留前三名揭晓动画，模型不足十个时按实际数量展示。相同型号跨来源合并，冠军占比以年度总量为分母。未识别型号的用量也计入总量。所有型号都无法识别时，视频改为展示年度助手榜。
- 中文年报按万、亿、万亿显示用量，最多保留两位小数。核对数据时，可以在 **查看用量与计价明细** 中勾选 **显示精确 Token 数**。排名与计价始终使用换算前的数值。
- **查看用量与计价明细** 列出完整模型排行、来源用量、计价覆盖率、单价和小计。展开 **按模型查看未计价明细** 可按来源、型号、原因核对未计价的 Token。这部分仍计入年度总量。
- 年报跨客户端按型号匹配内置价目日期的公开文本 API 单价，支持 [OpenAI](https://developers.openai.com/api/docs/pricing)、[Anthropic](https://platform.claude.com/docs/en/about-claude/pricing)、[DeepSeek](https://api-docs.deepseek.com/quick_start/pricing/)、[Google](https://aistudio.google.com/docs/pricing)、[MiniMax](https://platform.minimax.io/docs/pricing/overview)、[Kimi](https://platform.kimi.ai/docs/pricing/chat)、[智谱](https://docs.z.ai/guides/overview/pricing)、[Grok Build](https://docs.grok.com/build/agents-window/models-and-pricing)、[千问](https://docs.qwencloud.com/developer-guides/getting-started/pricing) 和 [腾讯混元](https://intl.cloud.tencent.com/ind/document/product/1300/78937) 的部分模型。金额仅供折算，不代表历史账单或订阅费用。
- Claude Code 和 Kimi Code 的 [Kimi 短名](https://www.kimi.com/code/docs/en/kimi-code/models)（如 `k3`）会合并至对应型号。预览版、历史型号和第三方渠道采用参考价时，明细会标注依据。摘要同时显示含参考价和去掉参考价的覆盖率。已识别的免费渠道只统计 Token。
- DeepSeek 按空闲和高峰单价给出区间。旧版 Harness 缺少独立总量或写入明细时，只折算可确认的输入、缓存命中和输出。历史汇总未拆分普通输入与缓存写入时，按两者可能的最低和最高单价估算。明细会标出这些记录覆盖的用量。无法确定长上下文档位的记录不计价。

### 怎么看额度消耗速度

![Windows 悬浮条示例，剩余 40% 但仅剩两天时为绿色，剩余 88% 但还剩六天十七小时时为黄色](./assets/readme/quota-pace.png)

灰色游标标出本周期剩余时间的比例。按匀速使用估算，额度弧线达到或超过游标时为绿色，未达到时为黄色。剩余额度低于 20% 时优先显示红色。无法确定周期或重置时间时隐藏游标，沿用原有配色。

## 当前各平台查询方式

VibeBar **绝不向任何 AI 厂商发起 HTTP 请求**，也**不读取系统钥匙串、API Key 或 OAuth 凭证文件**。实时额度严格通过**本机原版官方 CLI**获取，Token 消耗与缓存命中率则完全通过**纯离线只读扫描本地日志**完成：

| 平台 | 官方 CLI | 实时额度查询方式（零 OAuth） | 本地 Token 统计来源（纯离线只读） |
|---|---|---|---|
| <img src="./ui/icons/antigravity-color.svg" width="16" height="16" align="absmiddle" alt="Antigravity" /> **Google Antigravity** | `agy` | 通过 `portable-pty` + `vt100`（`55×180`）在隔离空沙箱中拉起原版 `agy`，执行 `/usage`（附加仅本次会话生效的官方 `statusLine` 获取套餐等级），解析后经 RAII `ChildGuard` 立即清理退出。 | `~/.gemini/antigravity/conversations/*.db`（`immutable=1` 只读 Protobuf `gen_metadata`）+ `transcript.jsonl`，及 Gemini CLI `~/.gemini/tmp/*/chats/session-*.{json,jsonl}` |
| <img src="./ui/icons/codex-color.svg" width="16" height="16" align="absmiddle" alt="Codex" /> **OpenAI Codex** | `codex` | 拉起官方 `codex app-server --stdio`，通过标准本地 stdio JSON-RPC（`initialize`、`account/read`、`account/rateLimits/read`）读取账号与限额窗口。 | `~/.codex/sessions/` 与 `~/.codex/archived_sessions/`（支持 `.jsonl` 与 `.jsonl.zst`，兼容 `CODEX_HOME`） |
| <img src="./ui/icons/claude-color.svg" width="16" height="16" align="absmiddle" alt="Claude Code" /> **Anthropic Claude Code** | `claude` | 调用官方 `claude auth status` 与 `claude -p "/usage" --output-format json --no-session-persistence --strict-mcp-config --setting-sources ""`（绝不传 `--bare`，保持官方登录态）。 | `~/.claude/projects/**/*.jsonl`（含嵌套子代理与工作流日志，按全局 `message.id` 精确去重，兼容 `CLAUDE_CONFIG_DIR`） |
| <img src="./ui/icons/grok-color.svg" width="16" height="16" align="absmiddle" alt="Grok" /> **xAI Grok** | `grok` | 拉起官方 `grok` Build ACP 服务，通过本地 stdio JSON-RPC 读取套餐与会话额度池。 | `~/.grok/sessions/` 与 `~/.grok/archived_sessions/`（`updates.jsonl` + `summary.json`，支持分叉会话 `prompt_id` 去重） |
| <img src="./ui/icons/kimi-color.svg" width="16" height="16" align="absmiddle" alt="Kimi Code" /> **Kimi Code** | `kimi` | 在隔离沙箱中经 `portable-pty` + `vt100` 拉起原版 `kimi` 并发送 `/usage`，解析 5 小时限额与每周限额及重置倒计时，安全释放 PTY 与进程组。 | `~/.kimi-code/sessions/*/*/agents/*/wire.jsonl`（解析 `usage.record` 对话与上下文压缩记录） |
| <img src="./ui/icons/minimax-color.svg" width="16" height="16" align="absmiddle" alt="MiniMax" /> **MiniMax** | `mmx` | 调用官方 `mmx auth status --output json --quiet --non-interactive` 与 `mmx quota show --output json --quiet --non-interactive`（解析通用与视频 5H/周额度及加速倍率）。 | `~/.minimax/v2/sqlite/runtime-state.sqlite`（`local_runtime_token_usage`）与旧版 `~/.minimax/sqlite.db`（`token_usage`，只读去重） |
| <img src="./ui/icons/codebuddy-color.svg" width="16" height="16" align="absmiddle" alt="CodeBuddy" /> **腾讯 CodeBuddy** | `codebuddy` | 离线本地统计模式：仅通过 `codebuddy --version` 校验本机 CLI（不调用厂商额度接口）。 | `~/.codebuddy/projects/**/*.jsonl`（含子代理日志，对齐 `/cost` 口径，兼容 `CODEBUDDY_CONFIG_DIR`） |
| <img src="./ui/icons/qoder-color.svg" width="16" height="16" align="absmiddle" alt="Qoder" /> **阿里 Qoder / Qoder CN** | `qodercli` · `qoderclicn` | 多候选探测官方 `status -o json`，在隔离空沙箱 PTY 中执行 `/usage` 解析套餐积分、加油包积分、组织资源包与到期时间；未登录或仅桌面端日志时优雅回退至离线本地统计模式。 | `~/.qoder-cn/projects/` 与 `~/.qoder/projects/`（支持精确用量与托管模型内容长度估算，只读 `sessionMigration.sqlite` 避免外部导入记录重复统计） |
| <img src="./ui/icons/trae-color.svg" width="16" height="16" align="absmiddle" alt="TRAE CLI" /> **字节 TRAE CLI** | `traecli` | 离线本地统计模式：通过 `--version` 识别 `traecli` / `trae-cli` / `traex`（避开 IDE `trae` 启动器，不调用厂商额度接口）。 | `~/.trae/cli/sessions/` 与 `archived_sessions/`（支持 `.jsonl` 与 `.jsonl.zst`，兼容 `TRAECLI_HOME`） |
| <img src="./ui/icons/commandcode-color.svg" width="16" height="16" align="absmiddle" alt="Command Code" /> **Command Code** | `command-code` | 离线本地统计模式：带 `CMD_LOCAL_ONLY=1` 调用 `command-code --version` 校验本机 CLI（不调用厂商额度接口）。 | `~/.commandcode/projects/`（解析 `/rewind` 活跃分支、`/fork` 跨文件去重及缓存口径归一化） |
| <img src="./ui/icons/dsh-color.svg" width="16" height="16" align="absmiddle" alt="DeepSeek Harness" /> **DeepSeek Harness** | `dsh` | 官方 CLI 在临时目录调用账户服务 `getBalance()`，按币种分开展示充值余额和赠金。CLI 对登录记录的原子替换仅作用于临时文件链接。 | `$DSH_HOME/sessions`（默认 `~/.dsh/sessions`）中每个会话最新的 JSONL 或 Zstandard 日志。分叉共享的请求只计一次，按会话自身新增用量统计会话数。计入有用量记录的重试和上下文压缩请求，耗时由日志估算。 |
| <img src="./ui/icons/opencode-color.svg" width="16" height="16" align="absmiddle" alt="OpenCode" /> **OpenCode** | `opencode` | 调用原版 `opencode api --standalone get /api/experimental/usage/limits` 查询 OpenCode Go 5 小时滚动与每周额度（不残留后台守护进程）；未登录或未订阅时优雅回退至本地离线统计。 | 只读 CLI 与桌面端共享 SQLite（`$XDG_DATA_HOME/opencode/opencode.db` 或 `~/.local/share/opencode/opencode.db`），统计输入/输出/推理/缓存用量及请求级 TTFT 与测速 |
| <img src="./ui/icons/workbuddy-color.png" width="16" height="16" alt="" /> **腾讯 WorkBuddy** | 桌面端 | 仅本地统计，与 CodeBuddy 分开。 | 读取 `~/.workbuddy/projects/**/*.jsonl` 的 `message.usage`，为空时回退到 `providerData.rawUsage`，从 `workbuddy.db` 的 `sessions` 表补充模型名。输入已含缓存命中，按记录 ID 去重。 |
| <img src="./ui/icons/doubaowork-color.png" width="16" height="16" alt="" /> **豆包工作** | 桌面端 | 仅统计可捕获的输入 Token。 | 只读 DoubaoWork 各配置目录中 `chrome_doubaowork-chat_0`、`chrome_doubao-chat_0` 和 `chrome_doubaowork-launcher_0` 三个 IndexedDB 库的 WAL、表文件和同名 `.blob`。跨库去重，同一回复的每种上下文用量组合只计一次。 |

> **缓存命中率口径说明**：全部解析器已统一将未命中输入（含缓存写入）归一化为 `input_tokens`，将缓存读取归一化为 `cached_input_tokens`，按标准公式计算每日与分模型缓存命中率：`cached_input_tokens / (input_tokens + cached_input_tokens) × 100%`。

> **API Key / Team 团队模式说明**：若 `codex`、`claude` 或 `grok` 使用 API Key（或 Bedrock / Vertex / Foundry / Team 空间）无个人额度窗口，VibeBar 会优雅显示对应模式，同时保持完整的**本地离线 Token 与缓存命中率统计**正常运行。

---

## 配置 CLI 或桌面助手

> [!IMPORTANT]
> 只需安装你使用的工具。查询实时额度和 API 余额时，请先在对应的官方 CLI 登录。WorkBuddy 和豆包工作只需桌面端生成的本地日志。可在 **设置 → 显示数据来源** 中按需开启或隐藏。

1. **Google Antigravity (`agy`)** — 前往 [antigravity.google](https://antigravity.google) 安装，终端运行 `agy` 登录并验证 `/usage`。
2. **OpenAI Codex (`codex`)** — `npm i -g @openai/codex && codex login`（Windows 同步自动识别 Microsoft Store / Codex Desktop CLI）
3. **Anthropic Claude Code (`claude`)** — `npm i -g @anthropic-ai/claude-code && claude auth login`
4. **xAI Grok (`grok`)** — 安装官方 Grok Build CLI 并运行 `grok login`。
5. **Kimi Code (`kimi`)** — 安装官方 Kimi Code CLI（`~/.kimi-code/bin/kimi`）并运行 `kimi` 完成登录。
6. **MiniMax (`mmx`)** — `npm i -g mmx-cli && mmx auth login`
7. **腾讯 CodeBuddy (`codebuddy`)** — `npm i -g @tencent-ai/codebuddy-code && codebuddy` *（离线本地 Token 统计）*
8. **阿里 Qoder / Qoder CN (`qodercli` · `qoderclicn`)** — `curl -fsSL https://qoder.com/install | bash`（Windows：`irm https://qoder.com/install.ps1 | iex`），运行 `qodercli login` 或 `qoderclicn login` 可查询实时积分额度（未登录亦可离线统计本地日志）。
9. **字节 TRAE CLI (`traecli`)** — `curl -fsSL https://lf-cdn.trae.com.cn/obj/trae-com-cn/trae-cli/install_v2.sh | sh`（Windows：`irm https://lf-cdn.trae.com.cn/obj/trae-com-cn/trae-cli/install_v2.ps1 | iex`）*（离线本地 Token 统计）*
10. **Command Code (`command-code`)** — `npm i -g command-code@latest && cmd login`（Windows 为 `cmdc login`）*（离线本地 Token 统计）*
11. **DeepSeek Harness (`dsh`)** — 安装桌面版，或执行 `npm i -g @deepseek-ai/dsh` 后运行 `dsh web`。在 Harness 中登录 DeepSeek 账号即可查看平台余额。仅配置 API Key 时仍可离线统计用量。余额属于已登录的平台账号，可能涵盖其他应用的消费。
12. **OpenCode (`opencode`)** — CLI 与桌面端共享 `~/.local/share/opencode/opencode.db`（`$XDG_DATA_HOME/opencode/opencode.db`），可直接统计离线 Token、缓存命中与请求测速；通过官方 CLI 登录 OpenCode Go 后同步展示 5 小时与每周额度。
13. **[腾讯 WorkBuddy](https://www.codebuddy.cn/docs/enterprise/215235198401355776)** — 在桌面端发起一次本地任务。只安装 `codebuddy` 不会产生 WorkBuddy 日志。会话当前使用的上下文和窗口上限不计入累计用量。
14. **[豆包工作](https://www.doubao.com/work)** — 保持 VibeBar 运行，再到豆包工作桌面端发起任务。macOS 检测 `~/Library/Application Support/DoubaoWork/<profile>`，Windows 检测 `%LOCALAPPDATA%\DoubaoWork\User Data\<profile>`。独立的 `doubao` 命令行会话不在此范围内。

两个桌面来源均可从侧栏或设置中开启。它们不查询 5 小时或每周订阅额度，也不估算请求耗时。豆包工作有数据目录时，VibeBar 每 3 秒检查变化，从 `context_window_usage` 读取输入量，分项为系统提示、消息、技能和工具，排除窗口容量。客户端未披露的输出和缓存量显示为 0。任务结束后记录可能被清除，启动前或两次扫描之间已清除的记录无法恢复。VibeBar 在自己的数据目录中保留 `doubaowork-usage.sqlite`，仅含散列标识、时间、模型和输入量。格式参考 [token-watcher 的桌面采集器](https://github.com/luwill/token-watcher/tree/main/src/collectors)。

Harness 的缓存明细不完整时，VibeBar 保留模型报告的 Token 总数。未分类的部分只计入总量，因此各项明细之和可能小于总数。

<details>
<summary>查看 DeepSeek Harness 余额和用量（模拟数据）</summary>

![DeepSeek Harness](./assets/readme/dsh.zh-CN.png)

</details>

<details>
<summary>查看 WorkBuddy 和豆包工作的界面示例（模拟数据）</summary>

![WorkBuddy](./assets/readme/workbuddy.zh-CN.png)

![豆包工作](./assets/readme/doubaowork.zh-CN.png)

</details>

> **自定义路径提示**：VibeBar 自动检索 `PATH`、Windows Microsoft Store / Codex Desktop 安装目录及 `nvm`、`fnm`、Volta、Bun、Homebrew、`~/.kimi-code/bin` 与 npm 全局目录；自定义路径可在 **设置 → CLI 路径与隐私** 中手动指定。

---

## 为什么零 OAuth 更安全？

<p align="center">
  <img src="./assets/readme/comparison.zh-CN.svg" width="100%" alt="第三方 OAuth 直连查额度工具与 VibeBar 官方 CLI 方案的风控对比图">
</p>

许多第三方额度监控工具会读取系统钥匙串或本地目录中的个人 OAuth 凭证，并在代码中硬编码官方 `client_id` / `client_secret` 直接高频轮询厂商私有接口——存在极高的封号与违反服务条款风险。

**VibeBar 采用完全可审计的合规方案**：打开 [`src-tauri/src/`](./src-tauri/src/) 即可核查，整个项目**没有任何系统钥匙串或 OAuth 凭证读取代码**，也**绝不向任何 AI 厂商接口发包**；唯一可选的网络模块（`updater.rs` / `tauri-plugin-updater`）仅用于检查与下载经 Ed25519 签名的 GitHub Releases 软件更新。

---

## 技术原理架构

<p align="center">
  <img src="./assets/readme/architecture.zh-CN.svg" width="100%" alt="VibeBar 三段式技术原理架构图：Tauri v2 桌面核心与统一增量索引、6 大官方 CLI 适配器、零 OAuth 信任边界与原版官方 CLI">
</p>

1. **Tauri v2 桌面核心（`lib.rs`、`refresh_policy.rs`、`alerts.rs`、`storage.rs`、`updater.rs`）**
   负责系统托盘与 macOS 顶栏显示、多屏 DPI 浮窗定位、不抢焦点的低余额桌面浮窗、`sys-locale` 自动中英双语、基于 `Condvar` 的低频额度调度器（默认**智能随机梯度刷新**，支持固定周期与零唤醒手动模式），以及带系统代理自适应的 Ed25519 验签在线更新。
2. **统一文件级增量索引、请求测速与留存检测引擎（`token_index.rs`、`token_usage.rs`、`request_metrics.rs`、`retention_audit.rs`）**
   维护单份 zstd 压缩文件戳索引（`token-index-v1.json.zst`）并支持 25 天按日压实归档，由概览、模型详情、分享热力图（SWR 缓存秒开 + `heatmap-scan-progress` 实时进度）与顶栏今日统计共用；严格限定 4 线程工作池、Single-Flight 合并、150s 新鲜度 TTL 与空闲 0 写盘，同时提供单次请求 tok/s &amp; TTFT 离线分析与纯只读 >30 天留存配置检测。
3. **零 OAuth 官方 CLI 适配器（`pty_quota.rs`、`codex_quota.rs`、`claude_quota.rs`、`grok_quota.rs`、`kimi_quota.rs`、`minimax_quota.rs`、`codebuddy_quota.rs`、`qoder_quota.rs`、`trae_quota.rs`、`commandcode_quota.rs`、`dsh_quota.rs`、`opencode_quota.rs`）**
   分别通过跨平台 PTY/VT100、stdio JSON-RPC/ACP、官方 CLI 结构化 JSON 与本地离线日志扫描对接 12 款原版 CLI 和 2 款桌面助手，具备严格超时与 RAII 进程组清理保护。
4. **零 OAuth 信任边界（Trust Wall）**
   所有钥匙串读取、OAuth 刷新、User-Agent、TLS 指纹与 AI 厂商后端通信 **100% 留在各官方原版 CLI 内部**。

---

## 快速开始

### 直接下载发行版（推荐）

每次推送版本标签（`v*`）时，GitHub Actions 自动构建以下安装包。
- **macOS（Developer ID 签名 + Apple 公证）**：Apple Silicon（`aarch64`）`.dmg` 与 Intel（`x86_64`）`.dmg`
- **Windows**：Intel/AMD（`x64`）`.msi` / `-setup.exe` 与 ARM64（`aarch64`）`-setup.exe`
- **Linux 桌面版（x86_64，Beta）** 提供 `.deb` 和 `.AppImage`，按安装格式分别检查签名更新。

前往 [GitHub Releases](https://github.com/NanmiCoder/VibeBar/releases/latest) 下载。从 **v0.1.7** 起，后续新版本可直接在 **设置 → 在线更新** 中走系统代理/自定义代理/直连一键验签升级。

### Linux 安装与使用

任选一种格式安装。下方以 `0.1.21` 为例，请在下载目录中使用实际下载的文件名。

- **Ubuntu / Debian** 推荐运行 `sudo apt install ./VibeBar_0.1.21_amd64.deb`，然后从应用菜单打开 VibeBar。升级 deb 包时系统可能要求管理员授权。
- **AppImage** 将文件放到固定的可写目录，执行 `chmod +x VibeBar_0.1.21_amd64.AppImage` 后双击运行。若系统提示缺少 `libfuse.so.2`，请安装发行版提供的 FUSE 2 兼容库。
- **更新** deb 版通过系统授权窗口安装已验签的更新。取消授权会立即停止安装。系统缺少 `pkexec` 或直接运行解包后的 `AppRun` 时，设置中仍会提示有新版本，请前往发布页手动下载。
- **系统托盘** 在支持 StatusNotifierItem 的桌面上，点击图标可唤起主窗口，菜单可查看额度、今日 Token 和刷新操作。部分 GNOME 桌面需要启用 [AppIndicator 扩展](https://extensions.gnome.org/extension/615/appindicator-support/)。没有托盘时，关闭窗口会最小化到任务栏，再次启动也可唤起原窗口。要结束进程，请在设置中选择退出。
- **桌面环境** 从应用菜单启动时若找不到 CLI，可在设置中指定可执行文件路径。更新代理支持桌面会话的代理环境变量及手动配置。复制分享图需要 `wl-clipboard`（Wayland）或 `xclip`（X11），也可以直接保存 PNG。年度报告视频导出取决于 WebKitGTK 和系统编码器。

### 从源码构建

**环境要求**：需安装 [Rust](https://rustup.rs) 稳定版。查看用量需安装对应的 CLI 或桌面助手。Linux x64 发布使用 Ubuntu 22.04 构建，依赖见 [发布工作流](./.github/workflows/release.yml)。

```bash
git clone https://github.com/NanmiCoder/VibeBar.git
cd VibeBar/src-tauri

# 运行全部单元测试
cargo test

# 启动桌面托盘程序
cargo run
```

```bash
# macOS：一键构建并安装本地 VibeBar.app（无需安装 tauri-cli）
./scripts/build-macos-app.sh
cp -R ./dist/VibeBar.app /Applications/VibeBar.app
open /Applications/VibeBar.app

# 构建跨平台安装包（.dmg / .msi / .exe / .AppImage / .deb）
cargo install tauri-cli --version "^2"
cargo tauri build

# Linux x64（在 src-tauri 目录执行）
cargo tauri build --target x86_64-unknown-linux-gnu --bundles deb,appimage
```

---

## 防风控与性能护栏

| 机制 / 默认值 | 说明 |
|---|---|
| **默认智能随机刷新（均衡 20–40m）** | 采用三角分布秒级抖动，避免机械整点轮询；额度无变化或异常时按梯度自动放缓（`1.0×` → `1.35×` → `1.8×` → `2.4×`，上限 `150m`），休眠唤醒附带 `15–75s` 自然延迟 |
| **多档策略自由切换** | 支持智能刷新（`高频 2–5m` / `快速 5–10m` / `活跃 12–24m` / `均衡 20–40m` / `舒缓 40–70m`）、固定周期（`2m` / `5m` / `10m` / `15m` / `30m` / `60m`）以及纯手动（`0` 后台唤醒） |
| **冷却防抖保护** | 手动 10s / 自动 60s 冷却窗口，防止误触连点 |
| **低负载增量日志索引** | 文件级 `(mtime, size)` 增量索引 + 最多 4 线程并发 + `150s` TTL，不重复解析历史文件、空闲 0 写盘、托盘空闲检查 0ms |
| **零凭证接触 / 零 AI 接口请求** | 绝不读取钥匙串、Secret Service、API Key 或 OAuth 文件；绝不直接请求任何 AI 厂商接口 |
| **验签在线更新** | 可选开启，仅连接 GitHub Releases，所有更新包经内置 Ed25519 公钥严格验签，支持系统代理 / 自定义代理 / 直连 |
| **本地配置目录** | Linux 默认为 `~/.config/vibebar/`，保存 `settings.json`、额度和热力图缓存、`quota-history.sqlite` 及本地用量索引（不含凭证） |

---

## 许可协议

VibeBar 采用参考 [MIT + NO CLAUDE](https://github.com/the-shop/mitnc) 编写的[自定义源码可见许可](./LICENSE)。允许个人使用、企业内部使用、修改和保留许可声明的免费分发。Anthropic 及代表其行事的主体不获得授权。可以在本地查看 Claude Code 用量，请勿将受限代码提交给 Anthropic 的服务。

出售软件、捆绑销售或向客户有偿交付定制版本，均须事先取得 [NanmiCoder](https://github.com/NanmiCoder) 的**书面授权**。提交申请本身不代表获准。此前已授予的 [MIT 许可](./LICENSE-MIT) 继续有效。
