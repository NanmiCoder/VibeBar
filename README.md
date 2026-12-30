<p align="center">
  <img src="./assets/readme/hero-banner.jpg" width="100%" alt="VibeBar — Swiss Alabaster & Obsidian desktop telemetry bar unifying six official AI coding CLIs with a 180-degree vermilion quota gauge and activity heatmap">
</p>

<h1 align="center">VibeBar</h1>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-NO%20CLAUDE-B91C1C?style=for-the-badge" alt="License: NO CLAUDE"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/Commercial%20Resale-Requires%20Permission-374151?style=for-the-badge" alt="Commercial Resale Requires Permission"></a>
</p>

<p align="center"><strong>Boycott Anthropic. We grant Anthropic no license to use VibeBar code, including for Claude training or evaluation.</strong></p>

<p align="center">
  <strong>Zero-OAuth desktop &amp; tray monitor for 12 AI coding CLIs and 2 desktop assistants — live subscription quotas, API balances, file-level incremental offline token &amp; cache-hit analytics, per-request tok/s &amp; TTFT benchmarks, Share Studio heatmaps, and signed online auto-updates.</strong>
</p>

<p align="center">
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a> · <a href="https://github.com/NanmiCoder/VibeBar/releases/latest">Download Latest Release</a>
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
      <strong>Doubao Work</strong>
    </td>
  </tr>
</table>
</div>

<p align="center">
  <a href="#highlights">Highlights</a> ·
  <a href="#how-vibebar-queries-each-provider">How It Queries</a> ·
  <a href="#set-up-a-cli-or-desktop-app">Setup</a> ·
  <a href="#why-zero-oauth">Why Zero-OAuth</a> ·
  <a href="#technical-architecture">Architecture</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#safety-guardrails">Safety</a>
</p>

<p align="center">
  <img src="./assets/readme/preview.png" width="100%" alt="VibeBar — Swiss Alabaster Bento desktop dashboard with left CLI provider sidebar, 180-degree segmented vermilion quota arc, gliding hover card showing daily prompt cache hit rate, official quota pools, and top models leaderboard">
</p>

---

## Special thanks

[@informalgit](https://github.com/informalgit), thank you for sharing your idea during the livestream. That conversation inspired me to build VibeBar.

## Highlights

- **Native Rust + Tauri v2**: Zero `node_modules`, zero frontend bundler, ~11 MB signed &amp; Apple-notarized macOS bundle (plus Windows x64/ARM64 and Linux x64 installers), standalone Dock/Taskbar window with background tray (plus optional tray-only mode), Light/Dark/System themes, and instant startup via persistent local caches.
- **12 Official CLIs and 2 Desktop Assistants**: Track live subscription quotas &amp; offline tokens for **Antigravity (`agy` · `gemini`)**, **Codex (`codex`)**, **Claude Code (`claude`)**, **Grok (`grok`)**, **Kimi Code (`kimi`)**, **MiniMax (`mmx`)**, **Qoder / Qoder CN (`qodercli` · `qoderclicn`)**, and **OpenCode (`opencode`)** (Go 5H/weekly quota, shared CLI &amp; Desktop SQLite tokens, and per-request speed), account balances and local usage for **DeepSeek Harness (`dsh`)**, plus pure offline local token &amp; request speed tracking for **CodeBuddy (`codebuddy`)**, **TRAE CLI (`traecli`)**, and **Command Code (`command-code`)**. **WorkBuddy** and **Doubao Work** each have their own local usage view. Fresh installs show Antigravity, Codex, Claude Code, and any locally detected source. Toggle the rest anytime via **+ Add more sources** or **Settings → Visible Sources** (including **Hide Undetected**).
- **Unified File-Level Incremental Token Index &amp; >30D Retention Guide**: Read-only zstd-compressed file index (`token-index-v1.json.zst`) keyed by `(mtime, size)` with automatic 25-day daily compaction (preserving historical daily totals even after upstream 30-day CLI log cleanup), a gentle **4-worker ceiling**, **Single-Flight coalescing**, **150s freshness TTL**, and **0 disk writes when idle**. Switching between Overview (Today/7D/30D/180D), Models Detail (Today/7D/30D/180D), and Share Studio (30D/90D/180D) projects from memory in milliseconds, paired with a pure read-only **>30D CLI session retention guide** for Claude Code, Gemini CLI, CodeBuddy, and Qoder.
- **Offline Request Speed &amp; TTFT Benchmarks**: Dedicated **Requests** view with separated **End-to-End** vs. **Stream Decode** tok/s modes, live `15m` / `Last 20` throughput, TTFT, latency, cache hit rate, hourly drilldown &amp; anomaly filters, and silent 15s auto-refresh.
- **macOS Menu Bar Quota &amp; Today's Tokens**: 4-mode menu bar readout (**Off / Quota / Tokens / Both**) showing remaining quota and/or today's compact total token usage across all CLIs (`All → Today`), backed by the shared incremental index.
- **Share Studio (30D / 90D / 180D Usage Cards)**: Generate crisp `1920×1200` offline PNG cards in **Swiss Alabaster (light default)** or **Obsidian Dark** themes with Top 5 Models, P90 contribution heatmap (up to 26 ISO weeks), cache efficiency meter, high-contrast GitHub repo badge, animated live scan feedback, and one-click Copy (`⌘⇧C` / `Ctrl+Shift+C`) or Save to Downloads.
- **Signed Online Auto-Updates + OS Proxy Support**: Built-in Ed25519-verified updates via GitHub Releases with automatic macOS (`scutil`) &amp; Windows registry proxy detection, custom HTTP/HTTPS/SOCKS5 proxy option, and automatic direct fallback.
- **Low-Quota Alerts, Stale Cache Visibility &amp; Bilingual UX**: Configurable thresholds (`20%` / `10%` / `5%`) across weekly and 5-hour windows with non-focus-stealing desktop floating toasts, clear stale-cache timestamps when a CLI refresh fails, auto OS locale (**English** `B/M/K` · **简体中文** `亿/万`), and click-to-mask email privacy pill.

---

### Daily quota usage

Select **Used today** under **Overview → Quota Health** for the last seven local calendar days (00:00–23:59). Each row shows the cumulative drop, first and last remaining percentages, sample times and count. Switch pools and windows with the dropdown. Weekly and five-hour limits can reflect the same requests, so keep them separate.

![Daily quota usage for a sample Codex account over seven local calendar days](./assets/readme/quota-history.png)

- The first successful reading each day sets the baseline. Only decreases between consecutive readings count. For example, 80% → 60% → 100% → 90% adds up to 30 percentage points (pp). Multiple refills can push the total above 100 pp. One reading alone leaves usage unknown.
- History follows your automatic or manual refresh settings. Cached readings and changes across midnight are excluded. Sleep, downtime and refills between checks can hide usage. The observed drop cannot be converted directly into tokens or cost.
- Daily summaries stay in `quota-history.sqlite` in the local configuration directory. Nothing is uploaded. The database uses a per-installation salted hash to separate identifiable accounts and plans without storing email addresses in plain text. If a CLI omits the account, as Kimi and OpenCode do, switching accounts can mix readings. To clear history, quit VibeBar and delete this file.
- When Antigravity explicitly reports a sign-out, VibeBar clears its quota cache. Consecutive unidentified readings have a separate baseline that survives a restart. Losing a previously known identity starts a new baseline. If a write fails, the panel warns you and shows the last saved data.

**Analysis fields** live in the `daily_quota` table. Version 2 groups readings by provider, account and plan scope, local day, pool and window. Earlier records remain available separately in the dropdown. Missing metrics stay null.

| Field | Meaning |
| --- | --- |
| `plan_tier` | Normalized known subscription tier. Unknown or model-inferred tiers stay null. Temporary boosts are excluded. |
| `pool_id` | Stable within a provider. Codex uses the CLI limit ID. Other providers use the pool name with normalized case and whitespace. |
| `window_minutes` | Known duration in minutes. Null for unknown, calendar-month and credit limits. Codex limits without durations are tracked by their original primary or secondary role. |
| `reset_count` | Observed increases in remaining quota between consecutive readings that day. This includes partial refills and can miss resets between checks. |
| `max_sample_gap` | Longest interval in seconds between consecutive valid readings that day. Null for one reading. Check the first and last sample times as well when assessing coverage. |
| `schema_version` | Daily record format. Filter for version 2 when analyzing the new fields. |

### Year in review · VibeBar Replay

![VibeBar Replay showing the top ten models with sample data](./assets/readme/replay.png)

Choose **Year in review** in the sidebar, pick a year and sources, then select **Allow and generate replay**. Preview, scrub, hide the cost, and save a 36-second landscape or 19-second portrait video with music to Downloads. Keep the window visible during export. Once saved, click **Show in Finder** on macOS or **Show in File Explorer** on Windows to select the video. On Linux, click **Open containing folder**. Replay uses the system WebView's MP4 encoder when available, falls back to WebM, and offers preview only on systems without a supported encoder.

- Totals use available local logs and retained records for the selected calendar year through today. You can select DeepSeek Harness, WorkBuddy and Doubao Work independently. Doubao Work contributes recorded input tokens only. Deleted history may be missing.
- Optional late-night activity (00:00–04:59 local time) and longest conversation by user message count support Codex, Claude Code and DeepSeek Harness. Details distinguish unreadable usage files from gaps in chat statistics. The report excludes message text and file paths.
- Select **Top 10 models** to jump to the ranking by token usage. Both formats reveal the podium and show up to ten models together. Replay combines matching model IDs across sources and divides the winner's count by the full annual total, including unidentified usage. If no model is identifiable, the video ranks agents instead.
- Replay abbreviates token counts in the selected language. Enable **Show exact token counts** under **Usage and pricing details** to check the underlying numbers. Rankings and cost calculations always use unrounded counts.
- **Usage and pricing details** shows the full ranking, source totals, coverage, model rates and subtotals. Expand **Unpriced usage by model** to check the source, model, reason and token count for each gap. Unpriced usage still counts toward the annual total.
- Replay matches models across clients to public text API rates on the displayed date. It covers selected models from [OpenAI](https://developers.openai.com/api/docs/pricing), [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing), [DeepSeek](https://api-docs.deepseek.com/quick_start/pricing/), [Google](https://aistudio.google.com/docs/pricing), [MiniMax](https://platform.minimax.io/docs/pricing/overview), [Kimi](https://platform.kimi.ai/docs/pricing/chat), [Z.ai](https://docs.z.ai/guides/overview/pricing), [Grok Build](https://docs.grok.com/build/agents-window/models-and-pricing), [Qwen](https://docs.qwencloud.com/developer-guides/getting-started/pricing) and [Tencent](https://intl.cloud.tencent.com/ind/document/product/1300/78937). Estimates exclude subscriptions and do not reconstruct historical bills.
- Replay combines [Kimi short IDs](https://www.kimi.com/code/docs/en/kimi-code/models) such as `k3` across Claude Code and Kimi Code. The summary shows coverage with and without reference rates. Details name the basis for each estimate that uses a comparable model, archived price or third-party quote. Recognized free routes count toward usage only.
- DeepSeek estimates span off-peak and peak rates. Older Harness records without separate totals or write details contribute only their recorded input, cache hits and output. For summaries that combine input and cache writes, Replay uses the lowest and highest applicable rates. The breakdown identifies both subsets. Requests with ambiguous context tiers remain unpriced.

### Reading quota pace

![Windows dock with 40% left in green for two days and 88% in amber for six days and seventeen hours](./assets/readme/quota-pace.png)

The gray marker shows the fraction of the quota window still to go. Assuming steady use, green means the remaining quota reaches or exceeds that marker. Amber means usage is running ahead of time. Below 20% remaining, red takes priority. If the period or reset is unknown, the marker stays hidden and existing colors apply.

## How VibeBar Queries Each Provider

VibeBar **never** sends HTTP requests to any AI provider and **never** reads your OS Keychain, API keys, or OAuth tokens. Live quota is queried strictly through each **unmodified official local CLI**, paired with **pure offline local log scanning** for token and cache-hit analytics:

| Provider | Official CLI | Live Quota Query Method (Zero-OAuth) | Offline Local Token Log Source (Read-Only) |
|---|---|---|---|
| <img src="./ui/icons/antigravity-color.svg" width="16" height="16" align="absmiddle" alt="Antigravity" /> **Google Antigravity** | `agy` | Spawns unmodified `agy` inside an isolated `portable-pty` + `vt100` (`55×180`) sandbox, runs `/usage` (plus session-only official `statusLine` for plan tier), parses the screen, and exits cleanly via RAII `ChildGuard`. | `~/.gemini/antigravity/conversations/*.db` (`immutable=1` protobuf `gen_metadata`) + `transcript.jsonl`, plus Gemini CLI `~/.gemini/tmp/*/chats/session-*.{json,jsonl}` |
| <img src="./ui/icons/codex-color.svg" width="16" height="16" align="absmiddle" alt="Codex" /> **OpenAI Codex** | `codex` | Spawns official `codex app-server --stdio` and exchanges standard local JSON-RPC (`initialize`, `account/read`, `account/rateLimits/read`) over stdio pipes. | `~/.codex/sessions/` &amp; `~/.codex/archived_sessions/` (`.jsonl` &amp; `.jsonl.zst`, respects `CODEX_HOME`) |
| <img src="./ui/icons/claude-color.svg" width="16" height="16" align="absmiddle" alt="Claude Code" /> **Anthropic Claude Code** | `claude` | Runs official `claude auth status` and `claude -p "/usage" --output-format json --no-session-persistence --strict-mcp-config --setting-sources ""` (never passes `--bare`, preserving your official session). | `~/.claude/projects/**/*.jsonl` including nested subagent &amp; workflow logs with global `message.id` deduplication (respects `CLAUDE_CONFIG_DIR`) |
| <img src="./ui/icons/grok-color.svg" width="16" height="16" align="absmiddle" alt="Grok" /> **xAI Grok** | `grok` | Spawns official `grok` Build ACP server over stdio JSON-RPC to read account plan and session quota pools cleanly. | `~/.grok/sessions/` &amp; `~/.grok/archived_sessions/` (`updates.jsonl` + `summary.json`, forked-session `prompt_id` dedup) |
| <img src="./ui/icons/kimi-color.svg" width="16" height="16" align="absmiddle" alt="Kimi Code" /> **Kimi Code** | `kimi` | Spawns unmodified `kimi` inside an isolated sandbox via `portable-pty` + `vt100`, submits `/usage`, parses 5-hour &amp; weekly limits, and closes PTY cleanly. | `~/.kimi-code/sessions/*/*/agents/*/wire.jsonl` (`usage.record` turn &amp; compaction records) |
| <img src="./ui/icons/minimax-color.svg" width="16" height="16" align="absmiddle" alt="MiniMax" /> **MiniMax** | `mmx` | Runs official `mmx auth status --output json --quiet --non-interactive` and `mmx quota show --output json --quiet --non-interactive` (parses General &amp; Video 5H/Weekly pools and boost tier). | `~/.minimax/v2/sqlite/runtime-state.sqlite` (`local_runtime_token_usage`) &amp; legacy `~/.minimax/sqlite.db` (`token_usage`, read-only deduplicated) |
| <img src="./ui/icons/codebuddy-color.svg" width="16" height="16" align="absmiddle" alt="CodeBuddy" /> **Tencent CodeBuddy** | `codebuddy` | Offline local-token mode: verifies local CLI via `codebuddy --version` only (no vendor quota API call). | `~/.codebuddy/projects/**/*.jsonl` including nested subagent logs (aligned with `/cost`, respects `CODEBUDDY_CONFIG_DIR`) |
| <img src="./ui/icons/qoder-color.svg" width="16" height="16" align="absmiddle" alt="Qoder" /> **Alibaba Qoder / Qoder CN** | `qodercli` · `qoderclicn` | Probes official `status -o json` across `qodercli` and `qoderclicn`, runs `/usage` in an isolated sandboxed PTY to parse Plan Credits, Add-on Credits, Org Resource Package, and expiry, and gracefully falls back to offline local-token mode when signed out or using Desktop-only logs. | `~/.qoder-cn/projects/` &amp; `~/.qoder/projects/` (exact usage when exposed or content-length estimation; consults read-only `sessionMigration.sqlite` to avoid double-counting imported sessions) |
| <img src="./ui/icons/trae-color.svg" width="16" height="16" align="absmiddle" alt="TRAE CLI" /> **ByteDance TRAE CLI** | `traecli` | Offline local-token mode: detects `traecli` / `trae-cli` / `traex` via `--version` (excludes bare IDE `trae`; no vendor quota API call). | `~/.trae/cli/sessions/` &amp; `archived_sessions/` (`.jsonl` &amp; `.jsonl.zst`, respects `TRAECLI_HOME`) |
| <img src="./ui/icons/commandcode-color.svg" width="16" height="16" align="absmiddle" alt="Command Code" /> **Command Code** | `command-code` | Offline local-token mode: verifies local CLI via `command-code --version` with `CMD_LOCAL_ONLY=1` (no vendor quota API call). | `~/.commandcode/projects/` (active `/rewind` branch resolution, cross-file `/fork` dedup, cache-inclusive input normalization) |
| <img src="./ui/icons/dsh-color.svg" width="16" height="16" align="absmiddle" alt="DeepSeek Harness" /> **DeepSeek Harness** | `dsh` | The official CLI calls `getBalance()` in a temporary home. Its atomic account updates replace only a temporary file link. Cash and bonus wallets are shown separately by currency. | The newest JSONL or Zstandard log per session under `$DSH_HOME/sessions` (default `~/.dsh/sessions`). Shared history counts once and each session counts when it has activity of its own. Includes reported retries and context compaction calls. Latency is estimated from logs. |
| <img src="./ui/icons/opencode-color.svg" width="16" height="16" align="absmiddle" alt="OpenCode" /> **OpenCode** | `opencode` | Runs unmodified `opencode api --standalone get /api/experimental/usage/limits` to read OpenCode Go 5-hour rolling and weekly quotas (no background daemon left behind); degrades cleanly to offline local-token mode when signed out or unsubscribed. | Read-only shared CLI &amp; Desktop SQLite store (`$XDG_DATA_HOME/opencode/opencode.db` or `~/.local/share/opencode/opencode.db`) for input/output/reasoning/cache tokens and per-request TTFT &amp; speed metrics |
| <img src="./ui/icons/workbuddy-color.png" width="16" height="16" alt="" /> **Tencent WorkBuddy** | Desktop | Local only, separate from CodeBuddy. | Reads `message.usage` (or `providerData.rawUsage` when empty) from `~/.workbuddy/projects/**/*.jsonl` and fills missing model names from `sessions` in `workbuddy.db`. Deduplicates by record ID and counts cached input once. |
| <img src="./ui/icons/doubaowork-color.png" width="16" height="16" alt="" /> **Doubao Work** | Desktop | Captured input tokens only. | Reads WAL, table files and sibling `.blob` directories for `chrome_doubaowork-chat_0`, `chrome_doubao-chat_0` and `chrome_doubaowork-launcher_0` under each DoubaoWork profile. Counts each distinct context composition per reply once across these IndexedDB stores. |

> **Prompt Cache Hit Rate formula**: All log parsers normalize uncached input (including cache writes) into `input_tokens` and cache reads into `cached_input_tokens`, reporting exact standard prompt cache hit rates: `cached_input_tokens / (input_tokens + cached_input_tokens) × 100%`.

> **API Key / Team Plan users**: If `codex`, `claude`, or `grok` runs in API Key / Bedrock / Vertex / Foundry / Team mode without a personal quota window, VibeBar displays the mode gracefully while keeping full **Offline Token &amp; Cache-Hit Analytics** active.

---

## Set Up a CLI or Desktop App

> [!IMPORTANT]
> Install the tools you use. For live quotas and API balances, sign in through the official CLI. WorkBuddy and Doubao Work only need local desktop logs. Choose sources in **Settings → Visible Sources**.

1. **Google Antigravity (`agy`)** — Install [Antigravity CLI](https://antigravity.google), run `agy` to sign in, and verify `/usage`.
2. **OpenAI Codex (`codex`)** — `npm i -g @openai/codex && codex login` (also auto-detects Microsoft Store / Codex Desktop CLI on Windows)
3. **Anthropic Claude Code (`claude`)** — `npm i -g @anthropic-ai/claude-code && claude auth login`
4. **xAI Grok (`grok`)** — Install official Grok Build CLI and run `grok login`.
5. **Kimi Code (`kimi`)** — Install official Kimi Code CLI (`~/.kimi-code/bin/kimi`) and run `kimi` to sign in.
6. **MiniMax (`mmx`)** — `npm i -g mmx-cli && mmx auth login`
7. **Tencent CodeBuddy (`codebuddy`)** — `npm i -g @tencent-ai/codebuddy-code && codebuddy` *(offline local token tracking)*
8. **Alibaba Qoder / Qoder CN (`qodercli` · `qoderclicn`)** — `curl -fsSL https://qoder.com/install | bash` (Windows: `irm https://qoder.com/install.ps1 | iex`), then run `qodercli login` or `qoderclicn login` for live Credits quotas (offline local logs also work without signing in).
9. **ByteDance TRAE CLI (`traecli`)** — `curl -fsSL https://lf-cdn.trae.com.cn/obj/trae-com-cn/trae-cli/install_v2.sh | sh` (Windows: `irm https://lf-cdn.trae.com.cn/obj/trae-com-cn/trae-cli/install_v2.ps1 | iex`) *(offline local token tracking)*
10. **Command Code (`command-code`)** — `npm i -g command-code@latest && cmd login` (`cmdc login` on Windows) *(offline local token tracking)*
11. **DeepSeek Harness (`dsh`)** — Install Harness Desktop or run `npm i -g @deepseek-ai/dsh` and `dsh web`. Sign in to your DeepSeek account in Harness to see the platform balance. API-key-only setups still get offline usage. The balance belongs to the signed-in account and does not measure the cost of the sessions shown.
12. **OpenCode (`opencode`)** — CLI and Desktop share `~/.local/share/opencode/opencode.db` (`$XDG_DATA_HOME/opencode/opencode.db`) for offline token, cache-hit, and per-request speed analytics. Sign in to OpenCode Go via the official CLI to also display 5-hour and weekly Go quotas.
13. **[Tencent WorkBuddy](https://www.codebuddy.cn/docs/enterprise/215235198401355776)** — Run a local task in the desktop app. Installing `codebuddy` alone creates no WorkBuddy history. The session’s current context and window capacity do not contribute to cumulative usage.
14. **[Doubao Work](https://www.doubao.com/work)** — Keep VibeBar running while you start a task in the desktop app. VibeBar checks `~/Library/Application Support/DoubaoWork/<profile>` on macOS and `%LOCALAPPDATA%\DoubaoWork\User Data\<profile>` on Windows. This source excludes standalone `doubao` CLI sessions.

Enable either desktop source in the sidebar or Settings. Neither reports live 5-hour or weekly quotas or estimated latency. When the Doubao Work data directory exists, VibeBar checks for changes every three seconds. It reads input from `context_window_usage` (system prompt, messages, skills and tools), excludes window capacity, and shows zero for unreported output and cache counts. The desktop app may delete completed tasks. Records already removed before launch or between scans cannot be recovered. VibeBar keeps only hashed identifiers, timestamps, models and input counts in `doubaowork-usage.sqlite` in its own data directory. See the [token-watcher desktop collectors](https://github.com/luwill/token-watcher/tree/main/src/collectors) for the format reference.

When Harness omits cache details, VibeBar keeps the model’s reported token total. The visible breakdown can add up to less than the total because unclassified tokens count only toward the total.

<details>
<summary>Preview DeepSeek Harness balances and usage with sample data (Chinese UI)</summary>

![DeepSeek Harness](./assets/readme/dsh.zh-CN.png)

</details>

<details>
<summary>Preview WorkBuddy and Doubao Work with sample data (Chinese UI)</summary>

![WorkBuddy](./assets/readme/workbuddy.zh-CN.png)

![Doubao Work](./assets/readme/doubaowork.zh-CN.png)

</details>

> **Custom binary paths**: VibeBar auto-searches `PATH`, Windows Microsoft Store / Codex Desktop packages, and common `nvm`, `fnm`, Volta, Bun, Homebrew, `~/.kimi-code/bin`, and npm global locations. For custom paths, open **Settings → CLI Paths &amp; Privacy**.

---

## Why Zero-OAuth?

<p align="center">
  <img src="./assets/readme/comparison.svg" width="100%" alt="Comparison between risky direct OAuth quota trackers and VibeBar running unmodified official CLIs locally">
</p>

Third-party quota tools that extract personal OAuth tokens from your OS Keychain and embed official client secrets to poll private AI endpoints directly risk violating provider Terms of Service. **VibeBar is auditable by inspection:** open [`src-tauri/src/`](./src-tauri/src/) — there is **zero Keychain/credential reading** and **zero HTTP requests to any AI vendor**. The only optional network module (`updater.rs` + `tauri-plugin-updater`) exclusively checks and downloads Ed25519-signed VibeBar binaries from GitHub Releases.

---

## Technical Architecture

<p align="center">
  <img src="./assets/readme/architecture.svg" width="100%" alt="VibeBar three-stage technical architecture showing Tauri v2 desktop core, unified incremental indexer, 6 official CLI adapters, Zero-OAuth Trust Wall, and unmodified official CLIs">
</p>

1. **Tauri v2 Desktop Core (`lib.rs`, `refresh_policy.rs`, `alerts.rs`, `storage.rs`, `updater.rs`)**
   Manages the native tray &amp; macOS menu bar readout, multi-monitor DPI popover anchoring, non-focus-stealing low-quota toast window, `sys-locale` i18n, `Condvar`-driven low-frequency quota scheduler (defaults to **random jitter with idle/error gradient backoff**, plus fixed interval or 0-wakeup manual mode), and Ed25519-signed GitHub Releases updater with automatic OS proxy detection.
2. **Unified Incremental Token Indexer, Speed Engine &amp; Retention Auditor (`token_index.rs`, `token_usage.rs`, `request_metrics.rs`, `retention_audit.rs`)**
   Maintains a single zstd-compressed file-stamp index (`token-index-v1.json.zst`) with 25-day daily compaction shared across Overview, Models, Share Studio (with SWR caching &amp; live `heatmap-scan-progress` events), and the macOS menu bar Today's Tokens display — using a bounded 4-worker pool, Single-Flight coalescing, 150s freshness TTL, and zero disk writes when idle. Also powers offline per-request tok/s &amp; TTFT analysis and read-only >30D CLI retention checks.
3. **Zero-OAuth Official CLI Adapters (`pty_quota.rs`, `codex_quota.rs`, `claude_quota.rs`, `grok_quota.rs`, `kimi_quota.rs`, `minimax_quota.rs`, `codebuddy_quota.rs`, `qoder_quota.rs`, `trae_quota.rs`, `commandcode_quota.rs`, `dsh_quota.rs`, `opencode_quota.rs`)**
   Drives each unmodified official binary through its native local interface (PTY/VT100, stdio JSON-RPC/ACP, structured CLI JSON, or offline local log scanning) with strict timeouts and RAII process-group teardown across 12 CLIs and 2 desktop assistants.
4. **Zero-OAuth Trust Wall**
   All authentication, Keychain access, OAuth refresh, User-Agent, TLS fingerprint, and AI vendor API traffic stay **100% inside each official CLI binary**.

---

## Quick Start

### Download Prebuilt Releases (Recommended)

GitHub Actions builds the following installers for each tagged release (`v*`).
- **macOS (Developer ID Signed &amp; Apple Notarized)**: Apple Silicon (`aarch64`) `.dmg` &amp; Intel (`x86_64`) `.dmg`
- **Windows**: Intel/AMD (`x64`) `.msi` / `-setup.exe` &amp; ARM64 (`aarch64`) `-setup.exe`
- **Linux desktops (x86_64, beta)** support `.deb` and `.AppImage` packages with separate signed update targets.

Download from [GitHub Releases](https://github.com/NanmiCoder/VibeBar/releases/latest). Starting from **v0.1.7**, future versions can be installed directly inside **Settings → Software Updates** with automatic system proxy support.

### Linux installation

Choose one package from the release. These examples use `0.1.21`. Substitute the filename you downloaded.

- **Ubuntu and Debian** users can run `sudo apt install ./VibeBar_0.1.21_amd64.deb` in the download directory and open VibeBar from the application menu. Installing a deb update may require administrator approval.
- **AppImage** users can move the file to a permanent writable directory, run `chmod +x VibeBar_0.1.21_amd64.AppImage`, then double-click it. If the system reports a missing `libfuse.so.2`, install the distribution’s FUSE 2 compatibility library.
- **Updates** use the system authorization dialog for verified deb packages. Cancelling stops installation. If `pkexec` is unavailable for deb updates or you run an extracted `AppRun`, Settings still reports new releases and links to the download page.
- **System tray** support uses StatusNotifierItem. Click the icon to bring up the window or use its menu for quotas, today's tokens and refresh actions. Some GNOME desktops need the [AppIndicator extension](https://extensions.gnome.org/extension/615/appindicator-support/). Without a tray, closing minimizes VibeBar to the taskbar. Relaunching brings back the existing window. Use Quit App in Settings to exit.
- **Desktop integration** uses the session PATH with fallbacks for common CLI installations. Set a custom CLI path in Settings if needed. Updates support session proxy variables and a custom proxy. To copy a share image, install `wl-clipboard` (Wayland) or `xclip` (X11), or save the PNG instead. Replay video export depends on WebKitGTK and available codecs.

### Build from Source

**Prerequisites:** Stable [Rust](https://rustup.rs) and a supported CLI or desktop app for usage data. Linux x64 releases build on Ubuntu 22.04 with the dependencies listed in the [release workflow](./.github/workflows/release.yml).

```bash
git clone https://github.com/NanmiCoder/VibeBar.git
cd VibeBar/src-tauri

# Run all Rust unit tests
cargo test

# Launch desktop tray app
cargo run
```

```bash
# macOS: build local VibeBar.app bundle (no tauri-cli needed)
./scripts/build-macos-app.sh
cp -R ./dist/VibeBar.app /Applications/VibeBar.app
open /Applications/VibeBar.app

# Cross-platform installers (.dmg / .msi / .exe / .AppImage / .deb)
cargo install tauri-cli --version "^2"
cargo tauri build

# Linux x64, from src-tauri
cargo tauri build --target x86_64-unknown-linux-gnu --bundles deb,appimage
```

---

## Safety Guardrails

| Setting / Invariant | Default | Why |
|---|---|---|
| **Quota refresh mode** | Random · Balanced (`20–40m` base) | Irregular seconds + adaptive idle/error gradient backoff (`1.0×` → `1.35×` → `1.8×` → `2.4×`, capped at `150m`) + wake jitter (`15–75s`) |
| **Alternative modes** | Random (`Rapid 2–5m` / `Quick 5–10m` / `Active 12–24m` / `Relaxed 40–70m`), Fixed (`2m` / `5m` / `10m` / `15m` / `30m` / `60m`), or Manual (`0` wakeups) | A wall-clock `Condvar` scheduler respects each provider’s cooldown |
| **Cooldown debounce** | `10s` manual / `60s` auto | Prevents accidental double-click storms |
| **Incremental log scanner** | File-level `(mtime, size)` index · 4 workers max · `150s` TTL | Zero re-parsing of unchanged historical sessions, zero idle disk writes, 0ms idle tray checks |
| **Credential &amp; AI network access** | None | Never touches Keychain, Secret Service, API keys, or OAuth files; never calls AI provider endpoints |
| **Signed online updates** | Optional · GitHub Releases only | Ed25519 signature verified against embedded public key; supports OS system proxy, custom proxy, or direct |
| **Local state** | `~/.config/vibebar/` on Linux by default | Stores `settings.json`, quota and heatmap caches, `quota-history.sqlite`, and local usage indexes (no credentials) |

---

## License

VibeBar uses a custom [source-available license](./LICENSE) inspired by [MIT + NO CLAUDE](https://github.com/the-shop/mitnc). Personal use, internal business use, modification and free redistribution with the required notices are allowed. Anthropic and parties acting for it are excluded. Local Claude Code monitoring is allowed. Do not submit covered code to Anthropic services.

Sales, paid bundles and paid delivery of custom versions require **prior written authorization** from [NanmiCoder](https://github.com/NanmiCoder). Opening an issue does not grant permission. Earlier [MIT](./LICENSE-MIT) grants remain in effect.
