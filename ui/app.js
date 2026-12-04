(() => {
  const { invoke } = window.__TAURI__.core;
  const { listen } = window.__TAURI__.event;

  const PROVIDERS = [
    "antigravity",
    "codex",
    "claude",
    "grok",
    "kimi",
    "minimax",
    "codebuddy",
  ];

  const PROVIDER_META = {
    antigravity: {
      id: "antigravity",
      name: "Antigravity",
      shortName: "Agy",
      cliName: "agy",
      engineBadge: "Official agy CLI",
      engineBadgeZh: "官方 agy CLI",
      poolsBadge: "Local PTY",
      poolsBadgeZh: "本地 PTY",
      logHint: "~/.gemini",
      installCmd: null,
      loginCmd: "agy",
      customPathKey: "custom_agy_path",
      inputId: "opt-agy-path",
      dotId: "cli-dot-agy",
      statusId: "cli-status-agy",
    },
    codex: {
      id: "codex",
      name: "Codex",
      shortName: "Codex",
      cliName: "codex",
      engineBadge: "Codex app-server",
      engineBadgeZh: "Codex 官方协议",
      poolsBadge: "JSON-RPC",
      poolsBadgeZh: "JSON-RPC",
      logHint: "~/.codex/sessions",
      installCmd: "npm i -g @openai/codex",
      loginCmd: "codex login",
      customPathKey: "custom_codex_path",
      inputId: "opt-codex-path",
      dotId: "cli-dot-codex",
      statusId: "cli-status-codex",
    },
    claude: {
      id: "claude",
      name: "Claude Code",
      shortName: "Claude",
      cliName: "claude",
      engineBadge: "Official claude CLI",
      engineBadgeZh: "官方 claude CLI",
      poolsBadge: "Official CLI",
      poolsBadgeZh: "官方 CLI",
      logHint: "~/.claude/projects",
      installCmd: "npm i -g @anthropic-ai/claude-code",
      loginCmd: "claude auth login",
      customPathKey: "custom_claude_path",
      inputId: "opt-claude-path",
      dotId: "cli-dot-claude",
      statusId: "cli-status-claude",
    },
    grok: {
      id: "grok",
      name: "Grok",
      shortName: "Grok",
      cliName: "grok",
      engineBadge: "Grok Build ACP",
      engineBadgeZh: "Grok 官方协议",
      poolsBadge: "JSON-RPC",
      poolsBadgeZh: "JSON-RPC",
      logHint: "~/.grok/sessions",
      installCmd: null,
      loginCmd: "grok login",
      customPathKey: "custom_grok_path",
      inputId: "opt-grok-path",
      dotId: "cli-dot-grok",
      statusId: "cli-status-grok",
    },
    kimi: {
      id: "kimi",
      name: "Kimi Code",
      shortName: "Kimi",
      cliName: "kimi",
      engineBadge: "Official kimi CLI",
      engineBadgeZh: "官方 kimi CLI",
      poolsBadge: "Local PTY",
      poolsBadgeZh: "本地 PTY",
      logHint: "~/.kimi-code/sessions",
      installCmd: null,
      loginCmd: "kimi",
      loginHintEn:
        "Kimi Code CLI is detected, but not signed in yet. Run `kimi` in your terminal, enter `/login`, then re-check:",
      loginHintZh:
        "已检测到 Kimi Code CLI，但当前未登录账号。请先在终端运行 `kimi` 后输入 `/login` 完成登录，再点击重新检查：",
      customPathKey: "custom_kimi_path",
      inputId: "opt-kimi-path",
      dotId: "cli-dot-kimi",
      statusId: "cli-status-kimi",
    },
    minimax: {
      id: "minimax",
      name: "MiniMax",
      shortName: "MMX",
      cliName: "mmx",
      engineBadge: "Official mmx CLI",
      engineBadgeZh: "官方 mmx CLI",
      poolsBadge: "CLI JSON",
      poolsBadgeZh: "CLI JSON",
      logHint: "~/.minimax",
      installCmd: "npm i -g mmx-cli",
      loginCmd: "mmx auth login",
      customPathKey: "custom_minimax_path",
      inputId: "opt-minimax-path",
      dotId: "cli-dot-minimax",
      statusId: "cli-status-minimax",
    },
    codebuddy: {
      id: "codebuddy",
      name: "CodeBuddy",
      shortName: "Buddy",
      cliName: "codebuddy",
      engineBadge: "Official codebuddy CLI",
      engineBadgeZh: "官方 codebuddy CLI",
      poolsBadge: "Local Logs",
      poolsBadgeZh: "本地日志",
      logHint: "~/.codebuddy/projects",
      installCmd: "npm i -g @tencent-ai/codebuddy-code",
      loginCmd: "codebuddy",
      customPathKey: "custom_codebuddy_path",
      inputId: "opt-codebuddy-path",
      dotId: "cli-dot-codebuddy",
      statusId: "cli-status-codebuddy",
    },
  };

  const I18N = {
    en: {
      htmlLang: "en",
      navOverview: "Overview",
      navModels: "Models",
      navShare: "Share",
      navSettings: "Settings",
      sidebarProviders: "CLI Providers",
      sidebarHiddenBadge: (n) => `+${n} hidden`,
      sidebarManageTitle: "Restore hidden CLI providers in Settings",
      hideProviderTitle: (name) => `Hide ${name} from sidebar`,
      settingsVisibleProviders: "Visible CLI Providers",
      hideUninstalledBtn: "Hide Uninstalled",
      showAllProvidersBtn: "Show All",
      settingsUpdates: "Software Updates",
      autoUpdateTitle: "Auto-check GitHub Releases for new versions",
      updateCheckBtn: "Check Now",
      updateCheckingBtn: "Checking…",
      updateInstallBtn: (v) => `Update v${v}`,
      updateRetryInstallBtn: (v) => `Retry v${v}`,
      updateDownloadingBtn: "Updating…",
      updateReleaseBtn: "Release",
      updateStatusIdle: "GitHub Releases · Signed updates",
      updateStatusChecking: "Checking GitHub Releases…",
      updateStatusUpToDate: (v) => `Up to date (v${v})`,
      updateStatusAvailable: (v) => `v${v} available`,
      updateStatusManualOnly: (v) => `v${v} available (open Release)`,
      updateStatusDownloading: "Downloading signed package…",
      updateStatusInstalling: "Installing & restarting…",
      updateStatusError: (e) => `Check failed: ${e}`,
      updateProxySystem: "System Proxy",
      updateProxyCustom: "Custom",
      updateProxyDirect: "Direct",
      updateHelpSystem: (p) =>
        p
          ? `Detected OS proxy: ${p} (auto-falls back to direct if unreachable).`
          : "No OS proxy detected — connects directly (auto-detects macOS/Windows proxy).",
      updateHelpCustom:
        "HTTP/HTTPS/SOCKS5 proxy URL (e.g. http://127.0.0.1:7897) for GitHub updates.",
      updateHelpDirect: "Connects directly to GitHub Releases without using any proxy.",
      sidebarWeeklySub: "Weekly left",
      sidebarFiveHourSub: "5H left",
      sidebarUncheckedSub: "Not checked",
      sidebarNotInstalledSub: "Not installed",
      pageTitle: "Your Usage",
      githubTitle: "GitHub · NanmiCoder/VibeBar",
      pinTitle: "Pin on top",
      refreshTitle: (cli) => `Refresh ${cli} quota & rescan local logs`,
      refreshAllLabel: "Refresh All",
      refreshAllTitle: "Refresh all detected CLIs in parallel & rescan local logs",
      hideTitle: "Hide to tray",
      accountUnchecked: "Not checked",
      planTooltip: (cli, raw) => `Subscription tier (${cli}): ${raw}`,
      kpiFiveHour: {
        antigravity: "5-Hour Window",
        codex: "5-Hour Limit",
        claude: "Session (5H)",
        grok: "Session",
        kimi: "5-Hour Limit",
        minimax: "5-Hour Pool",
        codebuddy: "Local Logs",
      },
      kpiWeekly: "Weekly Pool",
      kpiTokens: (rangeLabel) => `Tokens (${rangeLabel})`,
      kpiLocalSessions: "Local Sessions",
      kpiTurns: (rangeLabel) => `Turns (${rangeLabel})`,
      kpiHealthy: "OK",
      kpiLow: "Low",
      kpiCritical: "Critical",
      kpiStale: "Cached",
      kpiOffline: "Offline",
      noLimitVal: "No limit",
      noFiveHourLimit: "No 5h limit",
      apiBalanceTitle: "API Balance",
      apiBalanceChip: "Pay-as-you-go",
      apiBalanceBadge: "PayG",
      apiBalanceDesc: "Pay-as-you-go · Offline token analytics on the right",
      retryBtn: "Retry",
      dismissBtn: "Dismiss",
      staleFailedTag: "Sync failed",
      gaugeTitle: "Quota Health",
      gauge5h: "5H",
      gaugeWk: "Wk",
      gauge7d: "7D",
      gaugeLeft: "left",
      resetsIn: (t) => `Resets in ${t}`,
      quotaAvailable: "Quota available · healthy",
      emptyGaugeDesc: (cli) =>
        `Runs your unmodified local ${cli} CLI. Zero OAuth reads, zero direct API calls.`,
      apiKeyTitle: "API Key Mode",
      apiKeyDesc:
        "No subscription quota window — offline local token analytics remain active.",
      teamPlanTitle: "Team Plan",
      teamPlanDesc:
        "Team workspaces do not expose a personal quota window — offline local token analytics remain active.",
      localOnlyTitle: "Local Token Analytics",
      localOnlyDesc:
        "Tracked purely offline from ~/.codebuddy/projects (aligned with `/cost`) — input, output & cache breakdown on the right.",
      recheckBtn: "Re-check",
      cliNotFoundTitle: (name) => `${name} CLI not found`,
      cliNotFoundAgy:
        "Install official Antigravity CLI (antigravity.google) & run `agy` to sign in, or set its path in Settings.",
      cliNotFoundGrok:
        "Install official Grok Build CLI and run `grok login` to sign in, or set its path in Settings.",
      cliNotFoundKimi:
        "Install official Kimi Code CLI, run `kimi` and enter `/login` to sign in, or set its path in Settings.",
      cliNotFoundMinimax:
        "Install official MiniMax CLI (`mmx`) and run `mmx auth login`, or set its path in Settings.",
      cliNotFoundCodebuddy:
        "Install official CodeBuddy CLI (`npm i -g @tencent-ai/codebuddy-code`) and run `codebuddy`, or set its path in Settings.",
      cliNotFoundInstall: (name, loginCmd) =>
        `Install official ${name} CLI and run \`${loginCmd}\` to sign in, or set a custom path in Settings.`,
      cliNotLoggedInTitle: (name) => `Sign in to ${name}`,
      cliNotLoggedInDesc: (name, loginCmd) =>
        `${name} CLI is detected, but not signed in yet. Run the command below in your terminal, then re-check:`,
      openSettingsBtn: "Open Settings",
      checkQuotaBtn: "Check Quota Now",
      checkingBtn: (cli) => `Querying ${cli}…`,
      checkingShort: "Checking",
      scanningShort: "Scanning",
      updatingShort: "Updating",
      connectingCli: (cli) => `Connecting ${cli}…`,
      queryingOfficialCli: (cli) => `Querying official ${cli} CLI…`,
      obsidianTitle: "Model\nPools",
      obsidianPoolsCount: (n) => (n === 1 ? "1 pool" : `${n} pools`),
      obsidianZeroOauth: "0 OAuth",
      obsidianChecking: "Checking…",
      obsidianApiKey: "API Key",
      obsidianApiKeySub: "Offline logs active",
      obsidianBalanceSub: "Pay-as-you-go · offline logs",
      obsidianTeamSub: "Team plan · offline logs",
      obsidianLocalOnly: "Local",
      obsidianLocalOnlySub: "Offline logs · /cost",
      obsidianNotInstalled: "Not installed",
      obsidianNotInstalledSub: "Set up in Settings",
      obsidianDetectedClis: (n) =>
        n === 1 ? "1 official CLI ready" : `${n} official CLIs ready`,
      obsidianReady: "Ready for first check",
      obsidianDetailTitle: "Inspect all model pools",
      obsidianDetailsLink: "Details",
      maskAccountClickHint: "Click to mask or reveal account",
      analyticsTitle: "Token Analytics",
      scopeCurrent: "Current",
      scopeAll: "All",
      rangeToday: "Today",
      range7d: "7D",
      range30d: "30D",
      srcAll: "All",
      srcAgy: "Antigravity",
      srcGemini: "Gemini",
      srcGeminiFull: "Gemini CLI",
      srcCodex: "Codex",
      srcClaude: "Claude",
      srcClaudeFull: "Claude Code",
      srcGrok: "Grok",
      srcKimi: "Kimi",
      srcMinimax: "MiniMax",
      srcCodebuddy: "CodeBuddy",
      sessionsCount: (n) => (n === 1 ? "1 session" : `${n} sessions`),
      chartMetricTotal: "Local Tokens",
      planLocalTokens: "Local Tokens",
      chartMetricBreakdown: "Today Breakdown",
      turnsCount: (n) => `${n} turns`,
      avgPrefix: (v) => `avg ${v}`,
      hoverPeak: "Peak",
      hoverNoUsage: "No usage",
      hoverVsAvg: (signed) => `${signed} vs avg`,
      hoverCacheHit: "Cache Hit",
      hoverPerTurn: (v) => `${v}/turn`,
      leaderboardHitRate: (pct) => `${pct} hit`,
      tokInput: "Input",
      tokOutput: "Output",
      tokReason: "Think",
      tokCache: "Cache",
      tokensScanning: "Scanning local CLI logs offline…",
      tokensEmpty: "No local token records in this window yet.",
      poolsCardTitle: "Official Quota Pools",
      leaderboardTitle: "Top Models",
      leaderboardBadge: (range, scope) => `${range} · ${scope} · Offline`,
      leaderboardAllScope: "All CLIs",
      fiveHourLabel: "5-Hour Rolling",
      weeklyLabel: "Weekly Limit",
      usedPrefix: (pct) => `Used ${pct}%`,
      modelsCount: (n) => (n === 1 ? "1 model" : `${n} models`),
      settingsLanguage: "Language",
      settingsLanguageAuto: "Follows OS",
      settingsLanguageManual: "Manual",
      langAuto: "System",
      settingsTheme: "Appearance",
      settingsThemeSystem: "Follows OS",
      settingsThemeLight: "Light",
      settingsThemeDark: "Dark",
      themeSystem: "System",
      themeLight: "Light",
      themeDark: "Dark",
      helpTheme: "Follow OS appearance by default or lock Light / Dark.",
      themeBtnTitleSystem: "Theme: System (click for Light)",
      themeBtnTitleLight: "Theme: Light (click for Dark)",
      themeBtnTitleDark: "Theme: Dark (click for System)",
      settingsRefresh: "Auto-Refresh Policy",
      badgeRefreshRandom: "Default · Smart Jitter",
      badgeRefreshFixed: "Fixed Interval",
      badgeRefreshManual: "0 Wakeups",
      modeRandom: "Random",
      modeFixed: "Fixed",
      modeManual: "Manual",
      tierActive: "Active",
      tierBalanced: "Balanced",
      tierRelaxed: "Relaxed",
      helpRefreshRandomHtml: (tierLabel, base, idleMax) =>
        `Random jitter (<strong>${tierLabel}</strong> ${base}) with irregular seconds. Auto-steps up to ${idleMax} when idle (further on errors), and resets when active.`,
      helpRefreshFixedHtml: (m) =>
        `Runs detected official CLIs (<code>agy</code>, <code>codex</code>, <code>claude</code>, <code>grok</code>, <code>kimi</code>, <code>mmx</code>, <code>codebuddy</code>) on a fixed low-frequency interval (every ${m}m).`,
      helpRefreshManualHtml:
        "Manual-only mode keeps 0 background wakeups. Runs official CLIs only when you click refresh.",
      settingsTrayDisplay: "Menu Bar Display",
      trayModeOff: "Off",
      trayModeQuota: "Quota",
      trayModeTokens: "Tokens",
      trayModeBoth: "Both",
      trayBadgeOff: "Icon Only",
      trayBadgeQuota: (src) => `Quota · ${src}`,
      trayBadgeTokens: "Today's Tokens",
      trayBadgeBoth: (src) => `Quota + Tokens · ${src}`,
      trayHelpOff: "Icon only in the macOS menu bar, with 0 background token scans.",
      trayHelpQuota: "macOS menu bar only. Shows remaining quota for the active CLI or a pinned provider.",
      trayHelpTokens:
        "macOS menu bar only. Sums today's local tokens across all CLIs (matches All → Today), refreshed offline every 60s.",
      trayProviderActive: "Active",
      trayProviderFollows: "Active",
      settingsAlert: "Low-Quota Alert",
      alertBadgeOff: "Off",
      alertBadgeOn: (list) => list.map((v) => `≤${v}%`).join(" · "),
      alertTestBtn: "Test Toast",
      helpAlert:
        "Toast alert when remaining drops below threshold; floats on desktop when hidden.",
      toastWarningTitle: (th) => `Low Quota · ≤${th}%`,
      toastCriticalTitle: (th) => `Critical Quota · ≤${th}%`,
      toastTestTag: "Preview",
      toastWindow5h: "5H",
      toastWindowWeekly: "Weekly",
      toastCloseTitle: "Dismiss",
      trustTitle: "Zero-OAuth Compliance Guarantee",
      trustDesc:
        "All 7 official CLIs (agy, codex, claude, grok, kimi, mmx, codebuddy) run locally with zero credential reading and zero AI API calls from this app. Optional update checks only contact GitHub Releases.",
      settingsDisplay: "Privacy & CLI Paths",
      maskAccountLabel: "Privacy mode (mask account)",
      maskAccountSub: "Hide account email or key for screenshots & demos",
      cliPathsTitle: "Custom CLI binary paths",
      cliPathPlaceholder: (cli) => `Auto-detect (${cli})`,
      cliNotDetected: "Not detected",
      saveBtn: "Save",
      backBtn: "Back",
      quitBtn: "Quit App",
      statusRefreshing: (cli) => `Querying official ${cli} CLI…`,
      statusRefreshingAll: "Refreshing detected CLIs…",
      statusScanning: "Scanning local logs offline…",
      statusCooldown: (s) => `Cooldown active — wait ${s}s`,
      statusManual: "Manual mode · 0 background polls · Offline token scanner",
      statusRandom: (tierLabel, level, nextStr) =>
        `Random (${tierLabel}${level > 0 ? ` · L${level}` : ""}) · ${nextStr || "Offline token scanner"}`,
      statusFixed: (m, nextStr) =>
        `Fixed every ${m}m · ${nextStr || "Offline token scanner"}`,
      nextSoon: "Next soon",
      nextUnderMin: "Next in <1m",
      nextInMins: (m) => `Next in ${m}m`,
      nextInHoursMins: (h, m) => (m > 0 ? `Next in ${h}h ${m}m` : `Next in ${h}h`),
      updatedPrefix: (rel) => `Updated ${rel}`,
      notChecked: "Not checked",
      justNow: "just now",
      secsAgo: (n) => `${n}s ago`,
      minsAgo: (n) => `${n}m ago`,
      hoursAgo: (n) => `${n}h ago`,
      daysAgo: (n) => `${n}d ago`,
      weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      shareScopeAll: "All",
      shareRange30d: "30D",
      shareRange90d: "90D",
      shareThemeDark: "Obsidian dark card",
      shareThemeLight: "Alabaster light card",
      shareThemeFollowing: "Following app theme",
      shareThemeLocked: "Locked override",
      shareCopy: "Copy Image",
      shareCopied: "Copied",
      shareScanningBtn: "Scanning…",
      shareSave: "Save PNG",
      shareStatusHint: (sc) => `1920×1200 PNG · Offline Canvas · ${sc}`,
      shareScanning: "Scanning local CLI logs for heatmap…",
      shareScanningTitle: "Scanning local CLI logs…",
      shareScanningProviderReady: (name) => `Analyzing logs · ${name} ready`,
      shareScanningStatus: (done, total, name) =>
        name
          ? `Scanning local logs (${done}/${total}) · ${name} ready`
          : `Scanning local logs (${done}/${total})…`,
      shareUpdatingChip: "Updating…",
      shareUpdatingProgress: (done, total) => `Updating ${done}/${total}`,
      shareCopiedStatus: "Copied 1920×1200 PNG to clipboard",
      shareSavedStatus: (name) => `Saved ${name} to Downloads`,
      shareCopyFailed: (e) => `Failed to copy image: ${e}`,
      shareSaveFailed: (e) => `Failed to save PNG: ${e}`,
      saveFailed: (e) => `Failed to save settings: ${e}`,
      refreshFailed: (e) => `Refresh failed: ${e}`,
    },
    zh: {
      htmlLang: "zh-CN",
      navOverview: "概览",
      navModels: "模型详情",
      navShare: "分享",
      navSettings: "设置",
      sidebarProviders: "CLI 厂商",
      sidebarHiddenBadge: (n) => `+${n} 已隐藏`,
      sidebarManageTitle: "在设置中恢复或管理已隐藏的 CLI 厂商",
      hideProviderTitle: (name) => `从侧边栏隐藏 ${name}`,
      settingsVisibleProviders: "显示 CLI 厂商",
      hideUninstalledBtn: "隐藏未安装",
      showAllProvidersBtn: "全部显示",
      settingsUpdates: "在线更新",
      autoUpdateTitle: "启动与定时自动检查 GitHub 新版本",
      updateCheckBtn: "检查更新",
      updateCheckingBtn: "检查中…",
      updateInstallBtn: (v) => `更新 v${v}`,
      updateRetryInstallBtn: (v) => `重试 v${v}`,
      updateDownloadingBtn: "更新中…",
      updateReleaseBtn: "前往下载",
      updateStatusIdle: "通过 GitHub Releases 检查签名更新",
      updateStatusChecking: "正在连接 GitHub Releases…",
      updateStatusUpToDate: (v) => `已是最新版本 (v${v})`,
      updateStatusAvailable: (v) => `发现新版本 v${v}`,
      updateStatusManualOnly: (v) => `发现 v${v}（请前往 Release 下载）`,
      updateStatusDownloading: "正在下载签名更新包…",
      updateStatusInstalling: "正在安装并自动重启…",
      updateStatusError: (e) => `检查失败：${e}`,
      updateProxySystem: "系统代理",
      updateProxyCustom: "自定义",
      updateProxyDirect: "直连",
      updateHelpSystem: (p) =>
        p
          ? `已识别系统代理：${p}（不可达时自动回退直连）。`
          : "未检测到系统代理，将直接连接（开启系统代理后自动识别）。",
      updateHelpCustom:
        "可填写 HTTP/HTTPS/SOCKS5 代理（如 http://127.0.0.1:7897）用于拉取更新。",
      updateHelpDirect: "忽略系统代理，直接连接 GitHub Releases。",
      sidebarWeeklySub: "本周剩余",
      sidebarFiveHourSub: "5小时剩余",
      sidebarUncheckedSub: "待查询",
      sidebarNotInstalledSub: "未安装",
      pageTitle: "用量与额度",
      githubTitle: "打开 GitHub 仓库 (NanmiCoder/VibeBar)",
      pinTitle: "置顶悬浮",
      refreshTitle: (cli) => `刷新 ${cli} 官方额度并重新扫描本地日志`,
      refreshAllLabel: "全部刷新",
      refreshAllTitle: "并行刷新所有已安装的官方 CLI 并重扫本地日志",
      hideTitle: "收起到托盘",
      accountUnchecked: "未查询账号",
      planTooltip: (cli, raw) => `当前订阅套餐（${cli}）：${raw}`,
      kpiFiveHour: {
        antigravity: "5小时额度",
        codex: "5小时限额",
        claude: "当前会话",
        grok: "当前会话",
        kimi: "5小时限额",
        minimax: "5小时额度",
        codebuddy: "本地统计",
      },
      kpiWeekly: "每周总额度",
      kpiTokens: (rangeLabel) => `${rangeLabel} 消耗`,
      kpiLocalSessions: "本地会话",
      kpiTurns: (rangeLabel) => `${rangeLabel} 轮次`,
      kpiHealthy: "充足",
      kpiLow: "偏低",
      kpiCritical: "告急",
      kpiStale: "缓存",
      kpiOffline: "纯离线",
      noLimitVal: "不限",
      noFiveHourLimit: "无 5 小时限制",
      apiBalanceTitle: "按量余额",
      apiBalanceChip: "按量计费",
      apiBalanceBadge: "按量",
      apiBalanceDesc: "按量计费 · 右侧实时统计本地 Token 消耗",
      retryBtn: "重试",
      dismissBtn: "关闭",
      staleFailedTag: "同步失败",
      gaugeTitle: "核心额度",
      gauge5h: "5H",
      gaugeWk: "周",
      gauge7d: "7天",
      gaugeLeft: "剩余",
      resetsIn: (t) => `${t} 后重置`,
      quotaAvailable: "额度充足 · 状态健康",
      emptyGaugeDesc: (cli) =>
        `仅调用本机原版 ${cli} CLI。零 OAuth 读取，零直接发起网络请求。`,
      apiKeyTitle: "API Key 模式",
      apiKeyDesc:
        "无订阅额度窗口；右侧本地离线 Token 统计继续正常运行。",
      teamPlanTitle: "Team 团队计划",
      teamPlanDesc:
        "团队空间不提供个人订阅额度窗口；右侧本地离线 Token 统计继续正常运行。",
      localOnlyTitle: "本地 Token 用量模式",
      localOnlyDesc:
        "纯离线解析 ~/.codebuddy/projects 会话日志（对齐 `/cost` 口径），按天与模型汇总输入、输出及缓存用量。",
      recheckBtn: "重新检查",
      cliNotFoundTitle: (name) => `未检测到 ${name} CLI`,
      cliNotFoundAgy:
        "请先安装官方 Antigravity CLI（antigravity.google）并运行 agy 登录，或在设置中指定路径。",
      cliNotFoundGrok:
        "请先安装官方 Grok Build CLI 并运行 `grok login` 登录，或在设置中手动指定路径。",
      cliNotFoundKimi:
        "请先安装官方 Kimi Code CLI，运行 `kimi` 并输入 `/login` 登录，或在设置中手动指定路径。",
      cliNotFoundMinimax:
        "请先安装官方 MiniMax CLI（`mmx`）并运行 `mmx auth login` 登录，或在设置中手动指定路径。",
      cliNotFoundCodebuddy:
        "请先安装官方 CodeBuddy CLI（`npm i -g @tencent-ai/codebuddy-code`），或在设置中手动指定路径。",
      cliNotFoundInstall: (name, loginCmd) =>
        `请先安装官方 ${name} CLI 并运行 \`${loginCmd}\` 登录，或在设置中手动指定路径。`,
      cliNotLoggedInTitle: (name) => `尚未登录 ${name}`,
      cliNotLoggedInDesc: (name, loginCmd) =>
        `已检测到 ${name} CLI，但当前未登录账号。请先在终端运行下方命令完成登录，再点击重新检查：`,
      openSettingsBtn: "前往设置",
      checkQuotaBtn: "立即查询额度",
      checkingBtn: (cli) => `正在查询 ${cli}…`,
      checkingShort: "查询中",
      scanningShort: "扫描中",
      updatingShort: "更新中",
      connectingCli: (cli) => `正在连接 ${cli}…`,
      queryingOfficialCli: (cli) => `正在调用官方 ${cli} CLI…`,
      obsidianTitle: "模型额度池",
      obsidianPoolsCount: (n) => `${n} 个池`,
      obsidianZeroOauth: "零 OAuth",
      obsidianChecking: "查询中",
      obsidianApiKey: "API Key",
      obsidianApiKeySub: "离线统计运行中",
      obsidianBalanceSub: "按量计费 · 离线统计",
      obsidianTeamSub: "团队计划 · 离线统计",
      obsidianLocalOnly: "纯离线",
      obsidianLocalOnlySub: "本地日志 · 对齐 /cost",
      obsidianNotInstalled: "未安装",
      obsidianNotInstalledSub: "可在设置中配置",
      obsidianDetectedClis: (n) => `已检测到 ${n} 个官方 CLI`,
      obsidianReady: "等待首次查询",
      obsidianDetailTitle: "查看全部模型明细",
      obsidianDetailsLink: "查看明细",
      maskAccountClickHint: "点击隐藏或显示账号标识",
      analyticsTitle: "Token 消耗趋势",
      scopeCurrent: "当前",
      scopeAll: "全部",
      rangeToday: "今日",
      range7d: "7D",
      range30d: "30D",
      srcAll: "全部",
      srcAgy: "Antigravity",
      srcGemini: "Gemini",
      srcGeminiFull: "Gemini CLI",
      srcCodex: "Codex",
      srcClaude: "Claude",
      srcClaudeFull: "Claude Code",
      srcGrok: "Grok",
      srcKimi: "Kimi",
      srcMinimax: "MiniMax",
      srcCodebuddy: "CodeBuddy",
      sessionsCount: (n) => `${n} 个会话`,
      chartMetricTotal: "本地消耗",
      planLocalTokens: "本地 Token",
      chartMetricBreakdown: "今日构成",
      turnsCount: (n) => `${n} 轮对话`,
      avgPrefix: (v) => `均 ${v}`,
      hoverPeak: "峰值",
      hoverNoUsage: "暂无消耗",
      hoverVsAvg: (signed) => `较均值 ${signed}`,
      hoverCacheHit: "缓存命中率",
      hoverPerTurn: (v) => `均 ${v}/轮`,
      leaderboardHitRate: (pct) => `命中 ${pct}`,
      tokInput: "输入",
      tokOutput: "输出",
      tokReason: "思考",
      tokCache: "缓存",
      tokensScanning: "正在纯离线扫描本地 CLI 日志…",
      tokensEmpty: "当前时间范围暂无本地 Token 消耗记录。",
      poolsCardTitle: "官方模型额度池",
      leaderboardTitle: "模型消耗排行",
      leaderboardBadge: (range, scope) => `${range} · ${scope} · 纯离线`,
      leaderboardAllScope: "全部 CLI",
      fiveHourLabel: "5 小时滚动额度",
      weeklyLabel: "每周总额度",
      usedPrefix: (pct) => `已用 ${pct}%`,
      modelsCount: (n) => `${n} 个模型`,
      settingsLanguage: "界面语言",
      settingsLanguageAuto: "跟随系统",
      settingsLanguageManual: "手动指定",
      langAuto: "跟随系统",
      settingsTheme: "外观主题",
      settingsThemeSystem: "跟随系统",
      settingsThemeLight: "亮色",
      settingsThemeDark: "暗色",
      themeSystem: "跟随系统",
      themeLight: "亮色",
      themeDark: "暗色",
      helpTheme: "默认跟随系统外观，也可手动固定亮色或暗色。",
      themeBtnTitleSystem: "主题：跟随系统（点击切换为亮色）",
      themeBtnTitleLight: "主题：亮色（点击切换为暗色）",
      themeBtnTitleDark: "主题：暗色（点击切换为跟随系统）",
      settingsRefresh: "自动刷新策略",
      badgeRefreshRandom: "默认 · 智能梯度",
      badgeRefreshFixed: "固定周期",
      badgeRefreshManual: "零后台唤醒",
      modeRandom: "随机",
      modeFixed: "固定",
      modeManual: "手动",
      tierActive: "活跃",
      tierBalanced: "均衡",
      tierRelaxed: "舒缓",
      helpRefreshRandomHtml: (tierLabel, base, idleMax) =>
        `默认随机抖动（<strong>${tierLabel}</strong> ${base}，秒级分散）；额度无变化时最高放缓至 ${idleMax}（异常时进一步退避），活跃后即恢复。`,
      helpRefreshFixedHtml: (m) =>
        `按固定低频周期（每 ${m} 分钟）刷新已安装的官方 CLI（<code>agy</code>、<code>codex</code>、<code>claude</code>、<code>grok</code>、<code>kimi</code>、<code>mmx</code>、<code>codebuddy</code>）。`,
      helpRefreshManualHtml:
        "手动模式零后台唤醒；仅在你主动点击刷新时调用官方 CLI。",
      settingsTrayDisplay: "顶部状态栏显示",
      trayModeOff: "关闭",
      trayModeQuota: "额度",
      trayModeTokens: "Token",
      trayModeBoth: "额度+Token",
      trayBadgeOff: "仅图标",
      trayBadgeQuota: (src) => `额度 · ${src}`,
      trayBadgeTokens: "今日 Token",
      trayBadgeBoth: (src) => `额度 + Token · ${src}`,
      trayHelpOff: "仅保留顶部状态栏图标，不显示文字且零后台 Token 扫描。",
      trayHelpQuota: "仅 macOS 顶栏生效；下方可选择跟随当前或固定 CLI 额度来源。",
      trayHelpTokens:
        "仅 macOS 顶栏生效；今日 Token 汇总全部 CLI 本地消耗（与「全部 → 今日」一致），每分钟轻量离线更新。",
      trayProviderActive: "当前",
      trayProviderFollows: "跟随当前",
      settingsAlert: "余额报警",
      alertBadgeOff: "已关闭",
      alertBadgeOn: (list) => list.map((v) => `≤${v}%`).join(" · "),
      alertTestBtn: "试弹",
      helpAlert:
        "剩余低于阈值时弹出 Toast 提醒；收起至托盘时自动桌面浮窗提醒。",
      toastWarningTitle: (th) => `余额预警 · ≤${th}%`,
      toastCriticalTitle: (th) => `余额告急 · ≤${th}%`,
      toastTestTag: "演示",
      toastWindow5h: "5小时额度",
      toastWindowWeekly: "每周额度",
      toastCloseTitle: "关闭提醒",
      trustTitle: "零封号风险 · 合规架构保障",
      trustDesc:
        "全部 7 款官方 CLI（agy、codex、claude、grok、kimi、mmx、codebuddy）均在本地直接运行，零凭据读取、绝不请求 AI 厂商接口；仅软件在线更新访问 GitHub Releases。",
      settingsDisplay: "隐私与 CLI 路径",
      maskAccountLabel: "隐私模式（遮罩账号）",
      maskAccountSub: "截图或录屏时自动隐藏真实账号或密钥标识",
      cliPathsTitle: "自定义 CLI 可执行文件路径",
      cliPathPlaceholder: (cli) => `留空自动探测 (${cli})`,
      cliNotDetected: "未检测到",
      saveBtn: "保存",
      backBtn: "返回",
      quitBtn: "退出程序",
      statusRefreshing: (cli) => `正在调用官方 ${cli} CLI…`,
      statusRefreshingAll: "正在并行刷新已安装的 CLI…",
      statusScanning: "正在纯离线扫描本地日志…",
      statusCooldown: (s) => `冷却保护中，请 ${s}s 后重试`,
      statusManual: "手动模式 · 零后台轮询 · 本地离线统计",
      statusRandom: (tierLabel, level, nextStr) =>
        `随机刷新（${tierLabel}${level > 0 ? ` · 梯度L${level}` : ""}）· ${nextStr || "本地离线统计"}`,
      statusFixed: (m, nextStr) =>
        `固定刷新（每 ${m} 分钟）· ${nextStr || "本地离线统计"}`,
      nextSoon: "即将刷新",
      nextUnderMin: "<1 分钟后",
      nextInMins: (m) => `约 ${m} 分钟后`,
      nextInHoursMins: (h, m) => (m > 0 ? `约 ${h} 小时 ${m} 分后` : `约 ${h} 小时后`),
      updatedPrefix: (rel) => `更新于 ${rel}`,
      notChecked: "尚未查询",
      justNow: "刚刚",
      secsAgo: (n) => `${n}s 前`,
      minsAgo: (n) => `${n}m 前`,
      hoursAgo: (n) => `${n}h 前`,
      daysAgo: (n) => `${n}d 前`,
      weekdays: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
      shareScopeAll: "全部",
      shareRange30d: "30天",
      shareRange90d: "90天",
      shareThemeDark: "暗夜曜石风格",
      shareThemeLight: "瑞士纸白风格",
      shareThemeFollowing: "跟随应用主题",
      shareThemeLocked: "已手动锁定",
      shareCopy: "复制图片",
      shareCopied: "已复制",
      shareScanningBtn: "扫描中…",
      shareSave: "保存 PNG",
      shareStatusHint: (sc) => `1920×1200 高清 PNG · 本地离线生成 · ${sc}`,
      shareScanning: "正在离线扫描本地热力图日志…",
      shareScanningTitle: "正在离线扫描本地日志…",
      shareScanningProviderReady: (name) => `正在离线扫描 · ${name} 已就绪`,
      shareScanningStatus: (done, total, name) =>
        name
          ? `正在离线扫描本地日志 (${done}/${total}) · ${name} 已就绪`
          : `正在离线扫描本地日志 (${done}/${total})…`,
      shareUpdatingChip: "增量更新中…",
      shareUpdatingProgress: (done, total) => `更新中 ${done}/${total}`,
      shareCopiedStatus: "已复制 1920×1200 高清图片到剪贴板",
      shareSavedStatus: (name) => `已保存到下载文件夹：${name}`,
      shareCopyFailed: (e) => `复制图片失败: ${e}`,
      shareSaveFailed: (e) => `保存图片失败: ${e}`,
      saveFailed: (e) => `保存设置失败: ${e}`,
      refreshFailed: (e) => `刷新失败: ${e}`,
    },
  };

  const APP_THEME_STORAGE_KEY = "vibebar.appTheme";
  const SHARE_THEME_OVERRIDE_KEY = "vibebar.shareThemeOverride";
  const HEATMAP_STALE_MS = 180_000;
  const SHARE_REVEAL_MS = 420;
  const SHARE_SCAN_FRAME_MS = 33; // ~30fps low-CPU scan choreography

  function normalizeAppThemePref(raw) {
    const v = String(raw || "").trim().toLowerCase();
    if (v === "light" || v === "dark" || v === "system") return v;
    return "system";
  }

  function getSystemResolvedTheme() {
    if (
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      return "dark";
    }
    return "light";
  }

  function loadPersistedAppThemePref() {
    const fromDom = document.documentElement?.dataset?.themePref;
    if (fromDom === "system" || fromDom === "light" || fromDom === "dark") {
      return fromDom;
    }
    try {
      return normalizeAppThemePref(window.localStorage?.getItem(APP_THEME_STORAGE_KEY));
    } catch (_) {
      return "system";
    }
  }

  function savePersistedAppThemePref(pref) {
    try {
      window.localStorage?.setItem(APP_THEME_STORAGE_KEY, normalizeAppThemePref(pref));
    } catch (_) {}
  }

  function loadShareThemeOverride() {
    try {
      const saved = window.localStorage?.getItem(SHARE_THEME_OVERRIDE_KEY);
      if (saved === "alabaster" || saved === "obsidian") return saved;
    } catch (_) {}
    return null;
  }

  function saveShareThemeOverride(theme) {
    try {
      if (theme === "alabaster" || theme === "obsidian") {
        window.localStorage?.setItem(SHARE_THEME_OVERRIDE_KEY, theme);
      } else {
        window.localStorage?.removeItem(SHARE_THEME_OVERRIDE_KEY);
      }
    } catch (_) {}
  }

  function getAppCardTheme(resolved = state.resolvedTheme) {
    return resolved === "dark" ? "obsidian" : "alabaster";
  }

  function resolveShareTheme(resolved = state.resolvedTheme) {
    return loadShareThemeOverride() || getAppCardTheme(resolved);
  }

  const initialThemePref = loadPersistedAppThemePref();
  const initialResolvedTheme =
    initialThemePref === "light" || initialThemePref === "dark"
      ? initialThemePref
      : getSystemResolvedTheme();

  const state = {
    view: null,
    activeView: "overview", // "overview" | "models" | "settings"
    lastContentView: "overview", // "overview" | "models"
    gaugeWindow: "weekly", // "weekly" | "5h" (weekly prioritized by default)
    tokenScope: "current", // "current" | "all"
    tokenRange: "last_7d", // "today" | "last_7d" | "last_30d"
    tokenSource: "all", // "all" | "antigravity" | "gemini" | "codex" | "claude"
    selectedBarIdx: null,
    currentSeries: [],
    currentSeriesMeta: null,
    tokenReport: null,
    tokenCache: new Map(),
    tokenScanning: false,
    showTokenLoading: false,
    tokenSkeletonShownAt: 0,
    tokenHoldTimer: null,
    justHydratedTokens: false,
    tokenError: null,
    heatmapError: null,
    uiError: null,
    dismissedErrors: new Map(),
    activeErrorEntry: null,
    tokenScanSeq: 0,
    providerSwitchSeq: 0,
    pendingProviderTarget: null,
    lastTokenScopeKey: "",
    pinned: false,
    lang: "en",
    themePref: initialThemePref, // "system" | "light" | "dark"
    resolvedTheme: initialResolvedTheme, // "light" | "dark"
    lastQuotaKey: "",
    lastPoolsRenderKey: "",
    lastLeaderRenderKey: "",
    lastGaugePct: null,
    gaugeAnimFrame: null,
    gaugeTickFrame: null,
    prevGaugeThumbRect: null,
    prevRangeThumbRect: null,
    animateNextBars: true,
    animateNextModels: true,
    receivedLiveStateEvent: false,
    sidebarThumbInitialized: false,
    pillNavThumbInitialized: false,
    saveQueue: Promise.resolve(),
    savePatchSeq: 0,
    pendingSettingsPatch: new Map(),
    dirtyPathInputs: new Set(),
    cooldownDeadlines: new Map(),
    cooldownClearTimer: null,
    shareScope: "all", // "all" | "antigravity" | "codex" | "claude" | "grok" | "kimi" | "minimax" | "codebuddy"
    shareRange: "30d", // "30d" | "90d"
    shareRangeLocked: false,
    shareTheme: resolveShareTheme(initialResolvedTheme), // "alabaster" | "obsidian"
    heatmapReport: null,
    heatmapStale: false,
    heatmapLastLiveAt: 0,
    heatmapScanning: false,
    heatmapScanSeq: 0,
    heatmapScanProgress: null,
    shareAnimRaf: null,
    shareAnimStartMs: 0,
    shareLastFrameMs: 0,
    shareRevealStartMs: null,
    shareExportBusy: false,
    shareCopyTimer: null,
    shareStatusFlash: null,
    shareStatusTimer: null,
    shareScopeThumbInitialized: false,
    shareRangeThumbInitialized: false,
    updateStatus: null,
    dirtyUpdateProxy: false,
    lastVisibleProvidersKey: "",
  };

  const $ = (id) => document.getElementById(id);

  function t() {
    return I18N[state.lang] || I18N.en;
  }

  function escapeHtml(text) {
    return String(text ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clampPct(v) {
    return Math.max(0, Math.min(100, Number(v) || 0));
  }

  function formatCompactPct(v) {
    const n = clampPct(v);
    if (n <= 0) return "0%";
    if (n >= 100) return "100%";
    if (n > 99.9) return "99.9%";
    if (n < 0.1) return "<0.1%";
    return `${n.toFixed(1)}%`;
  }

  function computeCacheHitRate(totals) {
    if (!totals) return null;
    const input = Number(totals.input_tokens) || 0;
    const cached = Number(totals.cached_input_tokens) || 0;
    const promptTotal = input + cached;
    if (promptTotal <= 0) return null;
    return clampPct((cached / promptTotal) * 100);
  }

  function formatCacheHitPct(rate) {
    if (rate == null) return "";
    const n = clampPct(rate);
    if (n <= 0) return "0%";
    if (n >= 100) return "100%";
    if (n > 99.9) return "99.9%";
    if (n < 0.1) return "<0.1%";
    return `${n.toFixed(1)}%`;
  }

  function trimTrailingZero(str) {
    return str.replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
  }

  function formatTokens(n) {
    const num = Math.max(0, Number(n) || 0);
    if (state.lang === "zh") {
      if (num >= 99_995_000) {
        const yi = num / 1e8;
        if (yi >= 99.95) return `${trimTrailingZero(yi.toFixed(1))}亿`;
        if (yi >= 9.995) return `${yi.toFixed(1)}亿`;
        return `${yi.toFixed(2)}亿`;
      }
      if (num >= 9_999.5) {
        const wan = num / 1e4;
        if (wan >= 99.95) return `${Math.round(wan)}万`;
        return `${trimTrailingZero(wan.toFixed(1))}万`;
      }
      return String(Math.round(num));
    }

    if (num >= 999_995_000_000) return `${(num / 1e12).toFixed(2)}T`;
    if (num >= 999_950_000) return `${(num / 1e9).toFixed(2)}B`;
    if (num >= 999_500) {
      const m = num / 1e6;
      return `${m >= 99.995 ? m.toFixed(1) : m.toFixed(2)}M`;
    }
    if (num >= 999.5) {
      const k = num / 1e3;
      return `${k >= 99.95 ? Math.round(k) : k.toFixed(1)}K`;
    }
    return String(Math.round(num));
  }

  function formatAxisTokens(n) {
    const num = Math.max(0, Number(n) || 0);
    if (num === 0) return "0";
    if (state.lang === "zh") {
      if (num >= 99_950_000) {
        const yi = num / 1e8;
        return `${trimTrailingZero(yi >= 9.95 ? yi.toFixed(0) : yi.toFixed(1))}亿`;
      }
      if (num >= 9_999.5) {
        const wan = num / 1e4;
        return `${trimTrailingZero(wan >= 9.95 ? wan.toFixed(0) : wan.toFixed(1))}万`;
      }
      return String(Math.round(num));
    }

    if (num >= 999_500_000_000) {
      const tVal = num / 1e12;
      return `${trimTrailingZero(tVal >= 9.95 ? tVal.toFixed(0) : tVal.toFixed(1))}T`;
    }
    if (num >= 999_500_000) {
      const b = num / 1e9;
      return `${trimTrailingZero(b >= 9.95 ? b.toFixed(0) : b.toFixed(1))}B`;
    }
    if (num >= 999_500) {
      const m = num / 1e6;
      return `${trimTrailingZero(m >= 9.95 ? m.toFixed(0) : m.toFixed(1))}M`;
    }
    if (num >= 999.5) return `${Math.round(num / 1e3)}K`;
    return String(Math.round(num));
  }

  function measurePillTextWidth(text) {
    let w = 0;
    for (const ch of String(text)) {
      w += ch.charCodeAt(0) > 255 ? 10.2 : 6.2;
    }
    return w;
  }

  function maskEmail(rawAccount) {
    const raw = String(rawAccount || "").trim();
    if (!raw) return "";
    const atIdx = raw.indexOf("@");
    if (atIdx > 0 && atIdx === raw.lastIndexOf("@") && atIdx < raw.length - 1) {
      const local = raw.slice(0, atIdx);
      const domain = raw.slice(atIdx + 1);
      const shown = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
      return `${shown}***@${domain}`;
    }
    if (raw.length <= 4) {
      return `${raw.slice(0, 1)}***`;
    }
    if (raw.length <= 8) {
      return `${raw.slice(0, 2)}…${raw.slice(-2)}`;
    }
    const prefixLen = raw.startsWith("sk-") ? 4 : 3;
    return `${raw.slice(0, prefixLen)}…${raw.slice(-4)}`;
  }

  const RANDOM_TIERS = {
    active: { base: "12–24m", idleMax: "58m", labelKey: "tierActive" },
    balanced: { base: "20–40m", idleMax: "96m", labelKey: "tierBalanced" },
    relaxed: { base: "40–70m", idleMax: "150m", labelKey: "tierRelaxed" },
  };

  function getRandomTierMeta(tier) {
    return RANDOM_TIERS[tier] || RANDOM_TIERS.balanced;
  }

  function formatNextRefresh(iso) {
    if (!iso) return "";
    const ms = Date.parse(iso);
    if (Number.isNaN(ms)) return "";
    const dict = t();
    const diffSec = Math.round((ms - Date.now()) / 1000);
    if (diffSec <= 15) return dict.nextSoon;
    if (diffSec < 60) return dict.nextUnderMin;
    const mins = Math.ceil(diffSec / 60);
    if (mins < 60) return dict.nextInMins(mins);
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return dict.nextInHoursMins(hrs, remMins);
  }

  function formatRelativeTime(iso) {
    const dict = t();
    if (!iso) return dict.notChecked;
    const ms = Date.parse(iso);
    if (Number.isNaN(ms)) return dict.notChecked;
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 12) return dict.justNow;
    if (diffSec < 60) return dict.secsAgo(diffSec);
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return dict.minsAgo(diffMin);
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return dict.hoursAgo(diffHr);
    return dict.daysAgo(Math.floor(diffHr / 24));
  }

  function formatWindowResetText(win) {
    const dict = t();
    const resetsIn = String(win?.resets_in || "").trim();
    if (resetsIn) return dict.resetsIn(resetsIn);
    const statusText = String(win?.status_text || "").trim();
    if (statusText) {
      if (state.lang === "zh") {
        const m = /^(\d+(?:\.\d+)?)%\s*used$/i.exec(statusText);
        if (m) return dict.usedPrefix(m[1]);
      }
      return statusText;
    }
    return dict.quotaAvailable;
  }

  function getRangeLabel(rangeKey) {
    const dict = t();
    if (rangeKey === "today") return dict.rangeToday;
    if (rangeKey === "last_30d") return dict.range30d;
    return dict.range7d;
  }

  function resolveLanguage(view) {
    if (view?.resolved_language === "zh" || view?.resolved_language === "en") {
      return view.resolved_language;
    }
    const nav = (navigator.language || "en").toLowerCase();
    return nav.startsWith("zh") ? "zh" : "en";
  }

  const THEME_ICONS = {
    system: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="5.3" stroke="currentColor" stroke-width="1.45"/><path d="M8 2.7a5.3 5.3 0 0 1 0 10.6V2.7Z" fill="currentColor"/></svg>`,
    light: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="3" stroke="currentColor" stroke-width="1.45"/><path d="M8 1.8v1.4M8 12.8v1.4M1.8 8h1.4M12.8 8h1.4M3.6 3.6l1 1M11.4 11.4l1 1M12.4 3.6l-1 1M4.6 11.4l-1 1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    dark: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true"><path d="M12.8 9.9A5.2 5.2 0 0 1 6.1 3.2a5.4 5.4 0 1 0 6.7 6.7Z" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/></svg>`,
  };

  function resolveAppTheme(view) {
    const pref = normalizeAppThemePref(view?.settings?.theme || state.themePref);
    if (pref === "light" || pref === "dark") return pref;
    if (view?.resolved_theme === "dark" || view?.resolved_theme === "light") {
      return view.resolved_theme;
    }
    return getSystemResolvedTheme();
  }

  function syncShareThemeTooltips() {
    const dict = t();
    const override = loadShareThemeOverride();
    const alabasterBtn = $("share-theme-alabaster");
    const obsidianBtn = $("share-theme-obsidian");
    if (alabasterBtn) {
      const status =
        state.shareTheme === "alabaster"
          ? ` (${override === "alabaster" ? dict.shareThemeLocked : dict.shareThemeFollowing})`
          : "";
      const label = `${dict.shareThemeLight}${status}`;
      alabasterBtn.title = label;
      alabasterBtn.setAttribute("aria-label", label);
    }
    if (obsidianBtn) {
      const status =
        state.shareTheme === "obsidian"
          ? ` (${override === "obsidian" ? dict.shareThemeLocked : dict.shareThemeFollowing})`
          : "";
      const label = `${dict.shareThemeDark}${status}`;
      obsidianBtn.title = label;
      obsidianBtn.setAttribute("aria-label", label);
    }
  }

  function getThemeButtonTitle(pref) {
    const dict = t();
    if (pref === "light") return dict.themeBtnTitleLight;
    if (pref === "dark") return dict.themeBtnTitleDark;
    return dict.themeBtnTitleSystem;
  }

  function syncThemeControls() {
    const dict = t();
    const pref = normalizeAppThemePref(state.themePref);

    const themeBtn = $("btn-theme");
    if (themeBtn) {
      const title = getThemeButtonTitle(pref);
      themeBtn.innerHTML = THEME_ICONS[pref] || THEME_ICONS.system;
      themeBtn.title = title;
      themeBtn.setAttribute("aria-label", title);
      themeBtn.dataset.themePref = pref;
    }

    const badge = $("badge-theme");
    if (badge) {
      badge.textContent =
        pref === "light"
          ? dict.settingsThemeLight
          : pref === "dark"
            ? dict.settingsThemeDark
            : dict.settingsThemeSystem;
    }

    document.querySelectorAll("#theme-seg .seg-item").forEach((btn) => {
      const active = btn.dataset.themeOpt === pref;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    syncShareThemeTooltips();
  }

  function applyAppTheme(pref, resolved, options = {}) {
    const normPref = normalizeAppThemePref(pref);
    const nextResolved =
      resolved === "dark" || resolved === "light"
        ? resolved
        : normPref === "light" || normPref === "dark"
          ? normPref
          : getSystemResolvedTheme();
    const resolvedChanged = state.resolvedTheme !== nextResolved;

    state.themePref = normPref;
    state.resolvedTheme = nextResolved;
    document.documentElement.dataset.theme = nextResolved;
    document.documentElement.dataset.themePref = normPref;
    savePersistedAppThemePref(normPref);

    syncThemeControls();

    if (resolvedChanged) {
      const nextShareTheme = resolveShareTheme(nextResolved);
      if (nextShareTheme !== state.shareTheme) {
        state.shareTheme = nextShareTheme;
        if (!options.skipShareRerender && state.activeView === "share") {
          renderShareView(false);
        }
      }
      // Bust WKWebView's <pattern id="hatch-capsule"> raster cache on theme flip
      if (!options.skipChartRerender && $("analytics-card")?.childElementCount) {
        state.animateNextBars = false;
        renderAnalyticsCard();
      }
    }
  }

  function getHiddenProviders(view = state.view) {
    const raw = Array.isArray(view?.settings?.hidden_providers)
      ? view.settings.hidden_providers
      : [];
    const hidden = raw.filter((p) => PROVIDERS.includes(p));
    if (hidden.length >= PROVIDERS.length) {
      const keep = getActiveProvider(view);
      return hidden.filter((p) => p !== keep);
    }
    return hidden;
  }

  function getVisibleProviders(view = state.view) {
    const hidden = getHiddenProviders(view);
    const visible = PROVIDERS.filter((p) => !hidden.includes(p));
    return visible.length ? visible : [PROVIDERS[0]];
  }

  function getActiveProvider(view = state.view) {
    const raw =
      view?.active_provider || view?.settings?.active_provider || "antigravity";
    return PROVIDERS.includes(raw) ? raw : "antigravity";
  }

  function getProviderMeta(providerId) {
    const base = PROVIDER_META[providerId] || PROVIDER_META.antigravity;
    if (state.lang === "zh") {
      return {
        ...base,
        engineBadge: base.engineBadgeZh || base.engineBadge,
        poolsBadge: base.poolsBadgeZh || base.poolsBadge,
      };
    }
    return base;
  }

  function getProviderState(view, providerId) {
    const pid = PROVIDERS.includes(providerId) ? providerId : "antigravity";
    const mapped = view?.providers?.[pid];
    if (mapped) {
      return mapped;
    }
    if (pid === getActiveProvider(view)) {
      return {
        provider: pid,
        snapshot: view?.snapshot || null,
        refreshing: !!view?.refreshing,
        last_error: view?.last_error || null,
        cooldown_remaining_secs: view?.cooldown_remaining_secs ?? null,
        detected_path:
          pid === "antigravity" ? view?.agy_detected_path || null : null,
      };
    }
    return {
      provider: pid,
      snapshot: null,
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: null,
    };
  }

  function getActiveProviderState(view = state.view) {
    return getProviderState(view, getActiveProvider(view));
  }

  function isAnyProviderRefreshing(view = state.view) {
    if (!view) return false;
    if (view.providers) {
      return PROVIDERS.some((pid) => !!view.providers[pid]?.refreshing);
    }
    return !!view.refreshing;
  }

  function getMinimaxBalanceInfo(snap) {
    if (!snap) return null;
    const groups = snap.groups || [];
    if (groups.length > 0) return null;
    const raw = String(snap.plan || "").trim();
    const m = /^api\s*balance(?:\s*[·•:\-]\s*(.+))?$/i.exec(raw);
    if (!m) return null;
    return {
      raw,
      amount: (m[1] || "").trim(),
    };
  }

  function isMinimaxBalanceMode(snap) {
    return !!getMinimaxBalanceInfo(snap);
  }

  function isAuthRequiredError(err) {
    const s = String(err || "");
    if (/proxy\s+authentication\s+required|\b407\b/i.test(s)) return false;
    return /not logged in|not signed in|sign in|auth login|codex login|grok login|mmx auth|authentication required|not authenticated|login required|session expired|unauthorized/i.test(
      s
    );
  }

  function isProviderNeedsLogin(pState) {
    return Boolean(
      pState?.detected_path &&
        pState?.last_error &&
        isAuthRequiredError(pState.last_error)
    );
  }

  function isApiKeyMode(snap) {
    if (!snap) return false;
    const groups = snap.groups || [];
    if (groups.length > 0) return false;
    return /api\s*key|bedrock|vertex|foundry/i.test(String(snap.plan || ""));
  }

  function isTeamNoPersonalQuota(snap) {
    if (!snap) return false;
    const groups = snap.groups || [];
    if (groups.length > 0) return false;
    return snap.provider === "grok" && /\bteam\b/i.test(String(snap.plan || ""));
  }

  function isLocalTokenOnlyMode(snap) {
    if (!snap) return false;
    const groups = snap.groups || [];
    if (groups.length > 0) return false;
    return (
      snap.source === "official_codebuddy_cli_local" ||
      snap.provider === "codebuddy"
    );
  }

  function getPrimaryGroup(snapshot, providerId = getActiveProvider()) {
    if (!snapshot || !snapshot.groups || !snapshot.groups.length) return null;
    if (providerId === "antigravity") {
      return (
        snapshot.groups.find((g) =>
          (g.name || "").toLowerCase().includes("gemini")
        ) || snapshot.groups[0]
      );
    }
    if (providerId === "codex") {
      return (
        snapshot.groups.find((g) =>
          (g.name || "").toLowerCase().includes("codex")
        ) || snapshot.groups[0]
      );
    }
    if (providerId === "claude") {
      return (
        snapshot.groups.find((g) => {
          const n = (g.name || "").toLowerCase();
          return n.includes("all models") || n === "claude models" || n.includes("claude");
        }) || snapshot.groups[0]
      );
    }
    if (providerId === "grok") {
      return (
        snapshot.groups.find((g) =>
          (g.name || "").toLowerCase().includes("grok")
        ) || snapshot.groups[0]
      );
    }
    if (providerId === "kimi") {
      return (
        snapshot.groups.find((g) =>
          (g.name || "").toLowerCase().includes("kimi")
        ) || snapshot.groups[0]
      );
    }
    if (providerId === "minimax") {
      return (
        snapshot.groups.find((g) =>
          (g.name || "").toLowerCase().includes("general")
        ) || snapshot.groups[0]
      );
    }
    return snapshot.groups[0];
  }

  function getEffectiveGaugeWindow(primary) {
    if (!primary) return state.gaugeWindow;
    const has5h = !!primary.five_hour;
    const hasWk = !!primary.weekly;
    if (state.gaugeWindow === "5h" && !has5h && hasWk) return "weekly";
    if (state.gaugeWindow === "weekly" && !hasWk && has5h) return "5h";
    return state.gaugeWindow;
  }

  function isMinimaxBalanceDepleted(balInfo) {
    if (!balInfo || !balInfo.amount) return false;
    const numeric = parseFloat(String(balInfo.amount).replace(/[^0-9.+-]/g, ""));
    return Number.isFinite(numeric) && numeric <= 0;
  }

  function getProviderBadgeSummary(pState) {
    if (isProviderNeedsLogin(pState)) return null;
    const snap = pState?.snapshot;
    if (!snap) return null;
    const balInfo = getMinimaxBalanceInfo(snap);
    if (balInfo) {
      return {
        text: t().apiBalanceBadge,
        pct: null,
        low: isMinimaxBalanceDepleted(balInfo),
        isApi: true,
      };
    }
    if (isApiKeyMode(snap)) {
      return { text: "API", pct: null, low: false, isApi: true };
    }
    if (isTeamNoPersonalQuota(snap)) {
      return { text: "Team", pct: null, low: false, isApi: true };
    }
    if (isLocalTokenOnlyMode(snap)) {
      return { text: "Local", pct: null, low: false, isApi: true };
    }
    const primary = getPrimaryGroup(snap, pState.provider);
    if (!primary) return null;
    // Weekly remaining quota is primary across the top bar and sidebar agent cards;
    // fall back to 5-hour window only when a provider has no weekly pool.
    const win = primary.weekly || primary.five_hour;
    if (!win) return null;
    const pct = clampPct(win.remaining_percent);
    return {
      text: `${Math.round(pct)}%`,
      pct,
      low: pct <= 35,
      isApi: false,
      windowKind: primary.weekly ? "weekly" : "5h",
    };
  }

  function getScanPathHint() {
    if (state.tokenScope === "all") {
      return "~/.gemini · ~/.codex · ~/.claude · ~/.grok · ~/.kimi-code · ~/.minimax · ~/.codebuddy";
    }
    return getProviderMeta(getActiveProvider()).logHint;
  }

  function getEffectiveTokenSource() {
    if (state.tokenScope === "all") {
      if (
        [
          "all",
          "antigravity",
          "gemini",
          "codex",
          "claude",
          "grok",
          "kimi",
          "minimax",
          "codebuddy",
        ].includes(state.tokenSource)
      ) {
        return state.tokenSource;
      }
      return "all";
    }
    const active = getActiveProvider();
    if (active === "antigravity") {
      return ["all", "antigravity", "gemini"].includes(state.tokenSource)
        ? state.tokenSource
        : "all";
    }
    return "all";
  }

  function getActiveRangeData() {
    if (!state.tokenReport) return null;
    return state.tokenReport[state.tokenRange] || state.tokenReport.last_7d || null;
  }

  function getSourceTotalsByKey(rangeData, key) {
    if (!rangeData) return null;
    if (key === "antigravity") return rangeData.antigravity || null;
    if (key === "gemini") return rangeData.gemini || null;
    if (key === "codex") return rangeData.codex || null;
    if (key === "claude") return rangeData.claude || null;
    if (key === "grok") return rangeData.grok || null;
    if (key === "kimi") return rangeData.kimi || null;
    if (key === "minimax") return rangeData.minimax || null;
    if (key === "codebuddy") return rangeData.codebuddy || null;
    return rangeData.totals || null;
  }

  function getSourceTotals(rangeData) {
    return getSourceTotalsByKey(rangeData, getEffectiveTokenSource());
  }

  function formatSourceShortTag(src) {
    const s = String(src || "").toLowerCase();
    if (s === "antigravity") return "Agy";
    if (s === "gemini") return "Gemini";
    if (s === "codex") return "Codex";
    if (s === "claude") return "Claude";
    if (s === "grok") return "Grok";
    if (s === "kimi") return "Kimi";
    if (s === "minimax") return "MMX";
    if (s === "codebuddy") return "Buddy";
    return s || "";
  }

  function shortenPoolName(name, providerId) {
    const raw = String(name || "").trim();
    if (!raw) return getProviderMeta(providerId).name;
    return raw
      .replace(/\s+MODELS$/i, "")
      .replace(/^CLAUDE AND GPT$/i, "Claude & GPT")
      .replace(/^GEMINI$/i, "Gemini")
      .replace(/^CLAUDE$/i, "Claude")
      .replace(/^CODEX$/i, "Codex")
      .replace(/^GROK$/i, "Grok")
      .replace(/^KIMI CODE$/i, "Kimi Code")
      .replace(/^MINIMAX GENERAL$/i, "General")
      .replace(/^MINIMAX VIDEO$/i, "Video");
  }

  function applyStaticStrings() {
    const dict = t();
    const activeMeta = getProviderMeta(getActiveProvider());
    document.documentElement.lang = dict.htmlLang;

    $("nav-overview-label").textContent = dict.navOverview;
    $("nav-models-label").textContent = dict.navModels;
    const navShareLbl = $("nav-share-label");
    if (navShareLbl) navShareLbl.textContent = dict.navShare;
    $("nav-settings-label").textContent = dict.navSettings;

    const shareScopeAllLbl = $("share-scope-all-label");
    if (shareScopeAllLbl) shareScopeAllLbl.textContent = dict.shareScopeAll;
    const r30 = $("share-range-30d");
    if (r30) r30.textContent = dict.shareRange30d;
    const r90 = $("share-range-90d");
    if (r90) r90.textContent = dict.shareRange90d;
    syncShareThemeTooltips();
    const copyBtn = $("btn-share-copy");
    const copyLbl = $("btn-share-copy-label");
    if (copyLbl && (!copyBtn || !copyBtn.classList.contains("copied"))) {
      copyLbl.textContent = isShareInitialScan() ? dict.shareScanningBtn : dict.shareCopy;
    }
    const saveBtn = $("btn-share-save");
    if (saveBtn) {
      saveBtn.title = dict.shareSave;
      saveBtn.setAttribute("aria-label", dict.shareSave);
    }
    const sidebarLbl = $("sidebar-providers-label");
    if (sidebarLbl) sidebarLbl.textContent = dict.sidebarProviders;
    $("hero-page-title").textContent = dict.pageTitle;

    const ghBtn = $("btn-github");
    if (ghBtn) {
      ghBtn.title = dict.githubTitle;
      ghBtn.setAttribute("aria-label", dict.githubTitle);
    }
    const pinBtn = $("btn-pin");
    pinBtn.title = dict.pinTitle;
    pinBtn.setAttribute("aria-label", dict.pinTitle);
    const accBtn = $("tag-account");
    if (accBtn && !accBtn.disabled) {
      accBtn.title = dict.maskAccountClickHint;
      accBtn.setAttribute("aria-label", dict.maskAccountClickHint);
    }
    const refreshBtn = $("btn-refresh");
    refreshBtn.title = dict.refreshTitle(activeMeta.cliName);
    refreshBtn.setAttribute("aria-label", dict.refreshTitle(activeMeta.cliName));
    const hideBtn = $("btn-hide");
    hideBtn.title = dict.hideTitle;
    hideBtn.setAttribute("aria-label", dict.hideTitle);

    $("refresh-all-label").textContent = dict.refreshAllLabel;
    const refreshAllBtn = $("btn-refresh-all");
    refreshAllBtn.title = dict.refreshAllTitle;
    refreshAllBtn.setAttribute("aria-label", dict.refreshAllTitle);

    $("lbl-language").textContent = dict.settingsLanguage;
    $("btn-lang-auto").textContent = dict.langAuto;
    const lblTheme = $("lbl-theme");
    if (lblTheme) lblTheme.textContent = dict.settingsTheme;
    const btnThemeSys = $("btn-theme-system");
    if (btnThemeSys) btnThemeSys.textContent = dict.themeSystem;
    const btnThemeLight = $("btn-theme-light");
    if (btnThemeLight) btnThemeLight.textContent = dict.themeLight;
    const btnThemeDark = $("btn-theme-dark");
    if (btnThemeDark) btnThemeDark.textContent = dict.themeDark;
    const helpTheme = $("help-theme");
    if (helpTheme) helpTheme.textContent = dict.helpTheme;
    syncThemeControls();
    $("lbl-refresh").textContent = dict.settingsRefresh;
    $("btn-mode-random").textContent = dict.modeRandom;
    $("btn-mode-fixed").textContent = dict.modeFixed;
    $("btn-mode-manual").textContent = dict.modeManual;
    $("lbl-tier-active").textContent = dict.tierActive;
    $("lbl-tier-balanced").textContent = dict.tierBalanced;
    $("lbl-tier-relaxed").textContent = dict.tierRelaxed;
    if (!state.view) {
      const defMeta = getRandomTierMeta("balanced");
      $("badge-refresh").textContent = dict.badgeRefreshRandom;
      $("help-refresh").innerHTML = dict.helpRefreshRandomHtml(
        escapeHtml(dict[defMeta.labelKey]),
        defMeta.base,
        defMeta.idleMax
      );
    }
    $("lbl-tray-display").textContent = dict.settingsTrayDisplay;
    $("btn-tray-off").textContent = dict.trayModeOff;
    $("btn-tray-quota").textContent = dict.trayModeQuota;
    $("btn-tray-tokens").textContent = dict.trayModeTokens;
    $("btn-tray-both").textContent = dict.trayModeBoth;
    $("btn-tp-active").textContent = dict.trayProviderActive;
    $("lbl-updates").textContent = dict.settingsUpdates;
    $("lbl-auto-updates-wrap").title = dict.autoUpdateTitle;
    $("btn-proxy-system").textContent = dict.updateProxySystem;
    $("btn-proxy-custom").textContent = dict.updateProxyCustom;
    $("btn-proxy-direct").textContent = dict.updateProxyDirect;
    $("btn-save-proxy").textContent = dict.saveBtn;
    $("btn-open-release").textContent = dict.updateReleaseBtn;
    $("lbl-visible-providers").textContent = dict.settingsVisibleProviders;
    $("lbl-alert").textContent = dict.settingsAlert;
    $("btn-test-alert").textContent = dict.alertTestBtn;
    $("help-alert").textContent = dict.helpAlert;
    $("trust-title").textContent = dict.trustTitle;
    $("trust-desc").textContent = dict.trustDesc;

    $("lbl-display-section").textContent = dict.settingsDisplay;
    $("lbl-mask-account").textContent = dict.maskAccountLabel;
    $("sub-mask-account").textContent = dict.maskAccountSub;
    $("lbl-cli-paths").textContent = dict.cliPathsTitle;
    $("opt-agy-path").placeholder = dict.cliPathPlaceholder("agy");
    $("opt-codex-path").placeholder = dict.cliPathPlaceholder("codex");
    $("opt-claude-path").placeholder = dict.cliPathPlaceholder("claude");
    const grokPathEl = $("opt-grok-path");
    if (grokPathEl) grokPathEl.placeholder = dict.cliPathPlaceholder("grok");
    const kimiPathEl = $("opt-kimi-path");
    if (kimiPathEl) kimiPathEl.placeholder = dict.cliPathPlaceholder("kimi");
    const minimaxPathEl = $("opt-minimax-path");
    if (minimaxPathEl) minimaxPathEl.placeholder = dict.cliPathPlaceholder("mmx");
    const codebuddyPathEl = $("opt-codebuddy-path");
    if (codebuddyPathEl) codebuddyPathEl.placeholder = dict.cliPathPlaceholder("codebuddy");
    $("btn-save-paths").textContent = dict.saveBtn;
    $("btn-back").textContent = dict.backBtn;
    $("btn-quit").textContent = dict.quitBtn;

    const errRetryBtn = $("btn-error-retry");
    if (errRetryBtn) errRetryBtn.textContent = dict.retryBtn;
    const errDismissBtn = $("btn-error-dismiss");
    if (errDismissBtn) {
      errDismissBtn.title = dict.dismissBtn;
      errDismissBtn.setAttribute("aria-label", dict.dismissBtn);
    }
  }

  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function syncHorizontalThumb(container, activeEl, thumbEl, prevRect, immediate) {
    if (!container || !thumbEl) return;
    if (!activeEl) {
      thumbEl.classList.remove("visible");
      return;
    }
    const targetLeft = activeEl.offsetLeft;
    const targetTop = activeEl.offsetTop;
    const targetWidth = activeEl.offsetWidth;
    const targetHeight = activeEl.offsetHeight;
    if (!targetWidth || !targetHeight) return;

    const snap =
      immediate ||
      (!thumbEl.classList.contains("visible") && !prevRect) ||
      prefersReducedMotion();
    if (prevRect && !snap) {
      thumbEl.classList.add("no-anim");
      thumbEl.style.width = `${prevRect.width}px`;
      thumbEl.style.height = `${prevRect.height}px`;
      thumbEl.style.transform = `translate3d(${prevRect.left}px, ${prevRect.top}px, 0)`;
      thumbEl.classList.add("visible");
      void thumbEl.offsetWidth;
      thumbEl.classList.remove("no-anim");
    } else if (snap) {
      thumbEl.classList.add("no-anim");
    }

    thumbEl.style.width = `${targetWidth}px`;
    thumbEl.style.height = `${targetHeight}px`;
    thumbEl.style.transform = `translate3d(${targetLeft}px, ${targetTop}px, 0)`;
    thumbEl.classList.add("visible");

    if (snap) {
      void thumbEl.offsetWidth;
      thumbEl.classList.remove("no-anim");
    }
  }

  function syncOverviewThumbs(immediate = true) {
    const overview = $("view-overview");
    if (!overview || overview.classList.contains("hidden")) return;

    const gaugeToggle = $("gauge-card")?.querySelector(".gauge-toggle");
    if (gaugeToggle) {
      syncHorizontalThumb(
        gaugeToggle,
        gaugeToggle.querySelector(".gauge-toggle-btn.active"),
        gaugeToggle.querySelector(".seg-thumb"),
        null,
        immediate
      );
    }

    const rangePills = $("analytics-card")?.querySelector(".range-pills");
    if (rangePills) {
      syncHorizontalThumb(
        rangePills,
        rangePills.querySelector(".range-btn.active"),
        rangePills.querySelector(".seg-thumb"),
        null,
        immediate
      );
    }
  }

  function syncSidebarThumb(immediate = false, ensureVisible = false) {
    const container = $("provider-pills");
    const thumb = $("sidebar-active-thumb");
    if (!container || !thumb) return;
    const activeItem = container.querySelector(".provider-nav-item.active");
    if (!activeItem) {
      thumb.classList.remove("visible");
      return;
    }
    const left = activeItem.offsetLeft;
    const top = activeItem.offsetTop;
    const width = activeItem.offsetWidth;
    const height = activeItem.offsetHeight;
    if (!height) return;

    const snap = immediate || !state.sidebarThumbInitialized || prefersReducedMotion();
    if (snap) thumb.classList.add("no-anim");
    thumb.style.left = `${left}px`;
    if (width) thumb.style.width = `${width}px`;
    thumb.style.height = `${height}px`;
    thumb.style.transform = `translate3d(0, ${top}px, 0)`;
    thumb.classList.add("visible");
    if (snap) {
      void thumb.offsetWidth;
      thumb.classList.remove("no-anim");
    }
    if (ensureVisible && typeof activeItem.scrollIntoView === "function") {
      activeItem.scrollIntoView({
        block: "nearest",
        behavior: immediate || prefersReducedMotion() ? "auto" : "smooth",
      });
    }
    state.sidebarThumbInitialized = true;
  }

  function syncPillNavThumb(immediate = false) {
    const nav = $("pill-nav");
    const thumb = $("pill-nav-thumb");
    if (!nav || !thumb) return;
    const activeBtn = nav.querySelector(".nav-pill.active");
    syncHorizontalThumb(
      nav,
      activeBtn,
      thumb,
      null,
      immediate || !state.pillNavThumbInitialized
    );
    if (activeBtn) {
      state.pillNavThumbInitialized = true;
    }
  }

  function animateGaugeCountUp(numEl, fromPct, toPct) {
    if (!numEl) return;
    if (state.gaugeAnimFrame) {
      cancelAnimationFrame(state.gaugeAnimFrame);
      state.gaugeAnimFrame = null;
    }
    if (
      prefersReducedMotion() ||
      fromPct == null ||
      Math.abs(toPct - fromPct) < 0.05
    ) {
      numEl.textContent = formatCompactPct(toPct);
      return;
    }
    const duration = 300;
    const started = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const val = fromPct + (toPct - fromPct) * eased;
      numEl.textContent = formatCompactPct(val);
      if (progress < 1) {
        state.gaugeAnimFrame = requestAnimationFrame(step);
      } else {
        state.gaugeAnimFrame = null;
        numEl.textContent = formatCompactPct(toPct);
      }
    };
    state.gaugeAnimFrame = requestAnimationFrame(step);
  }

  function renderProviderRibbon(view, ensureVisible = false) {
    const dict = t();
    const active = getActiveProvider(view);
    const hidden = getHiddenProviders(view);
    const visible = getVisibleProviders(view);
    const canHideAny = visible.length > 1;
    const visKey = visible.join(",");
    const visChanged = visKey !== state.lastVisibleProvidersKey;
    state.lastVisibleProvidersKey = visKey;
    const anyRefreshing = isAnyProviderRefreshing(view);
    const inSettings = state.activeView === "settings";

    const manageBtn = $("btn-manage-providers");
    if (manageBtn) {
      if (hidden.length > 0) {
        manageBtn.textContent = dict.sidebarHiddenBadge(hidden.length);
        manageBtn.title = dict.sidebarManageTitle;
        manageBtn.classList.remove("hidden");
      } else {
        manageBtn.classList.add("hidden");
      }
    }

    PROVIDERS.forEach((pid) => {
      const btn = $(`prov-${pid}`);
      const dot = $(`prov-dot-${pid}`);
      const pctEl = $(`prov-pct-${pid}`);
      const subEl = $(`prov-sub-${pid}`);
      const barEl = $(`prov-bar-${pid}`);
      if (!btn || !dot || !pctEl) return;

      const isHidden = hidden.includes(pid);
      btn.classList.toggle("hidden", isHidden);
      const hideBtn = btn.querySelector(".prov-hide-btn");
      if (hideBtn) {
        const meta = getProviderMeta(pid);
        hideBtn.classList.toggle("hidden", !canHideAny);
        hideBtn.title = dict.hideProviderTitle(meta.name);
        hideBtn.setAttribute("aria-label", dict.hideProviderTitle(meta.name));
      }
      if (isHidden) {
        btn.classList.remove("active", "is-selected-muted");
        btn.setAttribute("aria-selected", "false");
        return;
      }

      const pState = getProviderState(view, pid);
      const isSelected = pid === active;
      const isActiveCard = isSelected && !inSettings;
      const detected = !!pState.detected_path;
      const refreshing = !!pState.refreshing;

      btn.classList.toggle("active", isActiveCard);
      btn.classList.toggle("is-selected-muted", isSelected && inSettings);
      btn.setAttribute("aria-selected", String(isActiveCard));

      dot.className = "prov-dot";
      if (refreshing) {
        dot.classList.add("refreshing");
      } else if (detected && pState?.last_error) {
        dot.classList.add("warn");
      } else if (detected) {
        dot.classList.add("detected");
      } else {
        dot.classList.add("missing");
      }

      const summary = getProviderBadgeSummary(pState);
      if (summary) {
        pctEl.textContent = summary.text;
        pctEl.classList.remove("hidden", "loading");
        pctEl.classList.toggle("low", summary.low);
      } else if (refreshing) {
        pctEl.textContent = "···";
        pctEl.classList.remove("hidden", "low");
        pctEl.classList.add("loading");
      } else {
        pctEl.textContent = "";
        pctEl.classList.add("hidden");
        pctEl.classList.remove("low", "loading");
      }

      if (subEl) {
        const planInfo = formatPlanTier(pState?.snapshot?.plan, pid);
        if (refreshing && !summary) {
          subEl.textContent = `${dict.checkingShort}…`;
        } else if (planInfo) {
          subEl.textContent = planInfo.label;
        } else if (!detected) {
          subEl.textContent = dict.sidebarNotInstalledSub;
        } else if (summary) {
          subEl.textContent =
            summary.windowKind === "5h"
              ? dict.sidebarFiveHourSub
              : dict.sidebarWeeklySub;
        } else {
          subEl.textContent = dict.sidebarUncheckedSub;
        }
      }

      if (barEl) {
        const track = barEl.parentElement;
        if (summary && summary.pct != null) {
          barEl.style.width = `${summary.pct.toFixed(1)}%`;
          barEl.classList.toggle("low", summary.low);
          if (track) track.classList.remove("scanning");
        } else if (refreshing) {
          barEl.style.width = "0%";
          barEl.classList.remove("low");
          if (track) track.classList.add("scanning");
        } else {
          barEl.style.width = "0%";
          barEl.classList.remove("low");
          if (track) track.classList.remove("scanning");
        }
      }

      const meta = getProviderMeta(pid);
      const baseTitle = pState.detected_path
        ? `${meta.name} (${pState.detected_path})`
        : `${meta.name} · ${dict.cliNotDetected}`;
      btn.title = pState?.last_error
        ? `${baseTitle} — ${pState.last_error}`
        : baseTitle;
    });

    const refreshAllBtn = $("btn-refresh-all");
    if (refreshAllBtn) {
      refreshAllBtn.classList.toggle("spinning", anyRefreshing);
    }

    syncSidebarThumb(visChanged, ensureVisible);
  }

  function formatPlanTier(rawPlan, providerId) {
    const raw = String(rawPlan || "").trim();
    if (!raw) return null;
    const lower = raw.toLowerCase();

    const balMatch = /^api\s*balance(?:\s*[·•:\-]\s*(.+))?$/i.exec(raw);
    if (balMatch) {
      const amount = (balMatch[1] || "").trim();
      const prefix = state.lang === "zh" ? "按量余额" : "API Balance";
      return {
        label: amount ? `${prefix} · ${amount}` : prefix,
        raw,
        balanceAmount: amount,
        tierClass: "tier-apikey",
        icon: `<svg viewBox="0 0 14 14" width="10" height="10" fill="none" aria-hidden="true"><rect x="1.8" y="3.2" width="10.4" height="7.6" rx="1.8" stroke="currentColor" stroke-width="1.35"/><path d="M1.8 5.8h10.4M8.8 8.3h1.6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>`,
      };
    }

    if (/api\s*key|bedrock|vertex|foundry/i.test(lower)) {
      return {
        label: /api\s*key/i.test(lower) ? "API Key" : raw,
        raw,
        tierClass: "tier-apikey",
        icon: `<svg viewBox="0 0 14 14" width="10" height="10" fill="none" aria-hidden="true"><circle cx="4.8" cy="7" r="2.2" stroke="currentColor" stroke-width="1.4"/><path d="M7 7h5.2M10.2 7v1.8M12 7v1.3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>`,
      };
    }

    let label = raw
      .replace(/^google\s+ai\s+/i, "AI ")
      .replace(/^gemini\s+enterprise\b/i, "Enterprise")
      .trim();

    if (/ultra\s*(light|lite|5x)/i.test(lower)) {
      label = /5x/i.test(lower) ? "Ultra 5x" : "Ultra Light";
      return {
        label,
        raw,
        tierClass: "tier-ultra-light",
        icon: `<svg viewBox="0 0 14 14" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M7 1.2l1.45 3.65L12.1 6.3 8.45 7.75 7 11.4 5.55 7.75 1.9 6.3l3.65-1.45L7 1.2Z"/></svg>`,
      };
    }

    if (/ultra|\bmax\b/i.test(lower)) {
      if (/ultra/i.test(lower)) {
        label = /20x/i.test(lower) ? "Ultra 20x" : "AI Ultra";
      } else {
        label = raw;
      }
      return {
        label,
        raw,
        tierClass: "tier-ultra",
        icon: `<svg viewBox="0 0 14 14" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M7 1l1.6 3.9 3.9 1.6-3.9 1.6L7 12l-1.6-3.9L1.5 6.5l3.9-1.6L7 1Z"/></svg>`,
      };
    }

    if (/\bpro\b|\bplus\b|\bscale\b|\bhigh-?speed\b|\bm\d*\s*plan\b|token\s*plan/i.test(lower)) {
      if (providerId === "antigravity" && /\bpro\b/i.test(lower)) {
        label = "AI Pro";
      }
      return {
        label,
        raw,
        tierClass: "tier-pro",
        icon: `<svg viewBox="0 0 14 14" width="10" height="10" fill="currentColor" aria-hidden="true"><path d="M7 1.6L11.8 7 7 12.4 2.2 7 7 1.6Z"/></svg>`,
      };
    }

    if (/enterprise|team|business/i.test(lower)) {
      return {
        label,
        raw,
        tierClass: "tier-enterprise",
        icon: "",
      };
    }

    if (/^local\s+tokens$/i.test(lower)) {
      return {
        label: t().planLocalTokens || label,
        raw,
        tierClass: "tier-basic",
        icon: "",
      };
    }

    return {
      label,
      raw,
      tierClass: "tier-basic",
      icon: "",
    };
  }

  function renderHeroRibbon(view) {
    const dict = t();
    const activePid = getActiveProvider(view);
    const meta = getProviderMeta(activePid);
    const pState = getProviderState(view, activePid);
    const snap = pState?.snapshot;
    const needsLogin = isProviderNeedsLogin(pState);
    const effectiveSnap = needsLogin ? null : snap;
    const primary = getPrimaryGroup(effectiveSnap, activePid);
    const mask = !!view?.settings?.mask_account;

    const rawEmail = effectiveSnap?.account || "";
    const accountEl = $("tag-account");
    if (!rawEmail && pState?.refreshing) {
      accountEl.classList.add("is-loading");
      accountEl.disabled = true;
      accountEl.setAttribute("aria-pressed", "false");
      accountEl.title = "";
      accountEl.setAttribute("aria-label", dict.connectingCli(meta.cliName));
      accountEl.innerHTML = `<span class="scan-dot"></span><span class="tag-text">${escapeHtml(dict.connectingCli(meta.cliName))}</span>`;
    } else {
      accountEl.classList.remove("is-loading");
      accountEl.disabled = !rawEmail;
      accountEl.setAttribute("aria-pressed", String(rawEmail ? mask : false));
      accountEl.title = rawEmail ? dict.maskAccountClickHint : "";
      const fallbackAccountLabel = isLocalTokenOnlyMode(effectiveSnap)
        ? effectiveSnap?.cli_version
          ? `${meta.cliName} v${effectiveSnap.cli_version}`
          : meta.logHint
        : dict.accountUnchecked;
      accountEl.setAttribute(
        "aria-label",
        rawEmail ? dict.maskAccountClickHint : fallbackAccountLabel
      );
      const shownEmail = rawEmail
        ? mask
          ? maskEmail(rawEmail)
          : rawEmail
        : fallbackAccountLabel;
      accountEl.innerHTML = `<span class="tag-text">${escapeHtml(shownEmail)}</span>`;
    }

    const planEl = $("tag-plan");
    const planInfo = formatPlanTier(effectiveSnap?.plan, activePid);
    if (planInfo) {
      planEl.className = `tag-pill tag-plan ${planInfo.tierClass}`;
      planEl.innerHTML = `${planInfo.icon}<span class="tag-text">${escapeHtml(planInfo.label)}</span>`;
      planEl.title = dict.planTooltip(meta.engineBadge, planInfo.raw);
    } else {
      planEl.className = "tag-pill tag-plan hidden";
      planEl.textContent = "";
      planEl.title = "";
    }

    const healthy = !pState?.last_error && !pState?.refreshing && !!pState?.detected_path;
    const engineEl = $("tag-engine");
    engineEl.innerHTML = `<span class="tag-dot ${healthy ? "healthy" : ""}"></span><span class="tag-text">${escapeHtml(meta.engineBadge)}</span>`;
    engineEl.title = snap?.cli_version
      ? `${meta.engineBadge} · v${snap.cli_version}`
      : meta.engineBadge;

    // 3 inline KPIs on the right (Weekly first, 5-Hour second, Tokens third)
    const fivePct = primary?.five_hour?.remaining_percent;
    const wkPct = primary?.weekly?.remaining_percent;
    const rangeData = getActiveRangeData();
    const totals = getSourceTotals(rangeData);
    const balInfo = getMinimaxBalanceInfo(effectiveSnap);
    const isLocalOnly = activePid === "codebuddy" || isLocalTokenOnlyMode(effectiveSnap);
    const isMinimaxNo5h =
      activePid === "minimax" && !!primary?.weekly && !primary?.five_hour;
    const isStaleCached = Boolean(
      effectiveSnap && pState?.last_error && !pState?.refreshing && !needsLogin
    );
    const quotaLoading = !!(pState?.refreshing && !primary && !balInfo && !isLocalOnly);
    const tokenLoading = !!(state.tokenScanning && !totals && state.showTokenLoading);

    const tokVal = totals
      ? formatTokens(totals.total_tokens)
      : state.tokenScanning
        ? "…"
        : "--";

    const alertThresholds = Array.isArray(view?.settings?.alert_thresholds)
      ? view.settings.alert_thresholds
      : [10, 5];
    const maxAlertThreshold =
      view?.settings?.low_quota_alert_enabled !== false && alertThresholds.length
        ? Math.max(...alertThresholds)
        : 10;

    let slot1ValRowHtml;
    let slot1Label;
    let slot2ValRowHtml;
    let slot2Label;

    if (isLocalOnly) {
      const cbRangeTotals =
        state.tokenScope === "all"
          ? getSourceTotalsByKey(rangeData, "codebuddy") || totals
          : totals;
      const cbSessions = state.tokenReport
        ? Number(state.tokenReport.codebuddy_sessions || 0)
        : null;
      const cbTurns = cbRangeTotals ? Number(cbRangeTotals.turns || 0) : null;
      slot1ValRowHtml = tokenLoading
        ? `<span class="skel kpi-val-skel"></span>`
        : `<span class="kpi-val">${escapeHtml(
            cbSessions != null ? String(cbSessions) : state.tokenScanning ? "…" : "--"
          )}</span>`;
      slot1Label = dict.kpiLocalSessions;
      slot2ValRowHtml = tokenLoading
        ? `<span class="skel kpi-val-skel"></span>`
        : `<span class="kpi-val">${escapeHtml(
            cbTurns != null ? String(cbTurns) : state.tokenScanning ? "…" : "--"
          )}</span>`;
      slot2Label = dict.kpiTurns(getRangeLabel(state.tokenRange));
    } else if (balInfo) {
      const balDepleted = isMinimaxBalanceDepleted(balInfo);
      const balBadge = isStaleCached
        ? `<span class="kpi-badge stale" title="${escapeHtml(pState.last_error)}">${escapeHtml(dict.kpiStale)}</span>`
        : balDepleted
          ? `<span class="kpi-badge critical">${escapeHtml(dict.kpiLow)}</span>`
          : `<span class="kpi-badge ok">${escapeHtml(dict.apiBalanceBadge)}</span>`;
      slot1ValRowHtml = `<span class="kpi-val">${escapeHtml(balInfo.amount || "--")}</span>${balBadge}`;
      slot1Label = dict.apiBalanceTitle;
      slot2ValRowHtml = `<span class="kpi-val">${escapeHtml(dict.noLimitVal)}</span>`;
      slot2Label = dict.noFiveHourLimit;
    } else {
      const fiveVal = isMinimaxNo5h
        ? dict.noLimitVal
        : fivePct != null
          ? formatCompactPct(fivePct)
          : "--";
      const wkVal = wkPct != null ? formatCompactPct(wkPct) : "--";

      const wkBadge =
        wkPct != null
          ? wkPct <= 5
            ? `<span class="kpi-badge critical">${escapeHtml(dict.kpiCritical)}</span>`
            : isStaleCached
              ? `<span class="kpi-badge stale" title="${escapeHtml(pState.last_error)}">${escapeHtml(dict.kpiStale)}</span>`
              : `<span class="kpi-badge ${wkPct > Math.max(35, maxAlertThreshold) ? "ok" : ""}">${
                  escapeHtml(wkPct > Math.max(35, maxAlertThreshold) ? dict.kpiHealthy : dict.kpiLow)
                }</span>`
          : "";

      const fiveBadge =
        fivePct == null
          ? ""
          : wkPct == null
            ? fivePct <= 5
              ? `<span class="kpi-badge critical">${escapeHtml(dict.kpiCritical)}</span>`
              : isStaleCached
                ? `<span class="kpi-badge stale" title="${escapeHtml(pState.last_error)}">${escapeHtml(dict.kpiStale)}</span>`
                : `<span class="kpi-badge ${fivePct > Math.max(35, maxAlertThreshold) ? "ok" : ""}">${
                    escapeHtml(fivePct > Math.max(35, maxAlertThreshold) ? dict.kpiHealthy : dict.kpiLow)
                  }</span>`
            : fivePct <= maxAlertThreshold
              ? `<span class="kpi-badge ${fivePct <= 5 ? "critical" : ""}">${escapeHtml(
                  fivePct <= 5 ? dict.kpiCritical : dict.kpiLow
                )}</span>`
              : "";

      slot1ValRowHtml = quotaLoading
        ? `<span class="skel kpi-val-skel"></span><span class="skel skel-pill kpi-badge-skel"></span>`
        : `<span class="kpi-val">${escapeHtml(wkVal)}</span>${wkBadge}`;
      slot1Label = dict.kpiWeekly;

      slot2ValRowHtml = quotaLoading
        ? `<span class="skel kpi-val-skel"></span>`
        : `<span class="kpi-val">${escapeHtml(fiveVal)}</span>${fiveBadge}`;
      slot2Label = isMinimaxNo5h
        ? dict.noFiveHourLimit
        : (dict.kpiFiveHour && dict.kpiFiveHour[activePid]) || "5-Hour";
    }

    const tokValRowHtml = tokenLoading
      ? `<span class="skel kpi-val-skel"></span><span class="kpi-unit">${escapeHtml(dict.kpiOffline)}</span>`
      : `<span class="kpi-val">${escapeHtml(tokVal)}</span><span class="kpi-unit">${escapeHtml(dict.kpiOffline)}</span>`;

    $("inline-kpis").innerHTML = `
      <div class="kpi-item">
        <span class="kpi-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
            <rect x="2.5" y="3.2" width="11" height="10.2" rx="2.2" stroke="currentColor" stroke-width="1.5"/>
            <path d="M5.2 2v2.4M10.8 2v2.4M2.5 6.8h11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          </svg>
        </span>
        <div class="kpi-meta">
          <div class="kpi-val-row">
            ${slot1ValRowHtml}
          </div>
          <span class="kpi-label">${escapeHtml(slot1Label)}</span>
        </div>
      </div>

      <div class="kpi-item">
        <span class="kpi-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
            <path d="M8 2.2A5.8 5.8 0 1 1 2.2 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            <path d="M8 5v3.2l2.1 1.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </span>
        <div class="kpi-meta">
          <div class="kpi-val-row">
            ${slot2ValRowHtml}
          </div>
          <span class="kpi-label">${escapeHtml(slot2Label)}</span>
        </div>
      </div>

      <div class="kpi-item">
        <span class="kpi-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
            <path d="M8.8 2L3.5 9h4.2l-.7 5 5.5-7H8.3l.5-5Z" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/>
          </svg>
        </span>
        <div class="kpi-meta">
          <div class="kpi-val-row">
            ${tokValRowHtml}
          </div>
          <span class="kpi-label">${escapeHtml(dict.kpiTokens(getRangeLabel(state.tokenRange)))}</span>
        </div>
      </div>
    `;
  }

  function buildSegmentedGaugeSvg(pct, options = {}) {
    const scanning = !!options.scanning;
    const totalTicks = 26;
    const filledTicks = scanning ? 0 : Math.round((clampPct(pct) / 100) * totalTicks);
    const cx = 112;
    const cy = 108;
    const rInner = 74;
    const rOuter = 97;

    let ticksSvg = "";
    for (let i = 0; i < totalTicks; i++) {
      // Sweep from 180 deg (left) to 0 deg (right)
      const angleDeg = 180 - (i / (totalTicks - 1)) * 180;
      const rad = (angleDeg * Math.PI) / 180;
      const x1 = (cx + Math.cos(rad) * rInner).toFixed(2);
      const y1 = (cy - Math.sin(rad) * rInner).toFixed(2);
      const x2 = (cx + Math.cos(rad) * rOuter).toFixed(2);
      const y2 = (cy - Math.sin(rad) * rOuter).toFixed(2);
      if (scanning) {
        ticksSvg += `<line class="gauge-tick-bg" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="5.3" stroke-linecap="round" />`;
        ticksSvg += `<line class="gauge-tick-sweep" style="--i:${i}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="5.3" stroke-linecap="round" />`;
      } else {
        const active = i < filledTicks;
        const opacity = active ? (0.82 + (i / totalTicks) * 0.18).toFixed(2) : "1";
        ticksSvg += `<line class="gauge-tick-live${active ? " is-active" : ""}" data-tick-idx="${i}" style="--i:${i}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-opacity="${opacity}" stroke-width="5.3" stroke-linecap="round" />`;
      }
    }

    return `
      <svg class="gauge-svg ${scanning ? "scanning" : ""}" viewBox="0 0 224 122" aria-hidden="true">
        ${ticksSvg}
      </svg>
    `;
  }

  function renderGaugeCard(view) {
    if (state.gaugeAnimFrame) {
      cancelAnimationFrame(state.gaugeAnimFrame);
      state.gaugeAnimFrame = null;
    }
    if (state.gaugeTickFrame) {
      cancelAnimationFrame(state.gaugeTickFrame);
      state.gaugeTickFrame = null;
    }

    const dict = t();
    const activePid = getActiveProvider(view);
    const meta = getProviderMeta(activePid);
    const pState = getProviderState(view, activePid);
    const snap = pState?.snapshot;
    const primary = getPrimaryGroup(snap, activePid);
    const card = $("gauge-card");

    // Case 0: CLI detected and latest query clearly reported signed-out / unauthenticated
    // (shown even if an old cached snapshot exists so logged-out users aren't trapped on stale gauges)
    if (isProviderNeedsLogin(pState)) {
      state.lastGaugePct = null;
      const loginDesc =
        state.lang === "zh"
          ? meta.loginHintZh || dict.cliNotLoggedInDesc(meta.name, meta.loginCmd)
          : meta.loginHintEn || dict.cliNotLoggedInDesc(meta.name, meta.loginCmd);
      card.innerHTML = `
        <div class="card-head">
          <h2 class="card-title">${escapeHtml(dict.gaugeTitle)}</h2>
          <span class="chip-muted">${escapeHtml(meta.cliName)}</span>
        </div>
        <div class="gauge-empty">
          <span class="gauge-state-icon" aria-hidden="true">
            <svg viewBox="0 0 18 18" width="18" height="18" fill="none">
              <circle cx="9" cy="6.2" r="2.7" stroke="currentColor" stroke-width="1.5"/>
              <path d="M4.2 14.3c.6-2.4 2.4-3.7 4.8-3.7s4.2 1.3 4.8 3.7" stroke="#FF4522" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
          </span>
          <span class="gauge-state-title">${escapeHtml(dict.cliNotLoggedInTitle(meta.name))}</span>
          <p class="gauge-empty-sub">${escapeHtml(loginDesc)}</p>
          <code class="install-cmd" title="${escapeHtml(meta.loginCmd)}">${escapeHtml(meta.loginCmd)}</code>
          <div class="gauge-state-actions">
            <button type="button" class="pill-btn-dark pill-btn-sm" id="btn-inline-check" ${pState?.refreshing ? "disabled" : ""}>
              ${escapeHtml(pState?.refreshing ? dict.checkingBtn(meta.cliName) : dict.recheckBtn)}
            </button>
          </div>
        </div>
      `;
      const btn = $("btn-inline-check");
      if (btn) btn.addEventListener("click", () => handleManualRefresh());
      return;
    }

    // Case 1: MiniMax pay-as-you-go API Balance, API Key / cloud API billing mode, Team plan without personal quota window, or Local Token mode (e.g. CodeBuddy)
    const balInfo = getMinimaxBalanceInfo(snap);
    if (balInfo || isApiKeyMode(snap) || isTeamNoPersonalQuota(snap) || isLocalTokenOnlyMode(snap)) {
      state.lastGaugePct = null;
      const isBalance = !!balInfo;
      const isTeam = isTeamNoPersonalQuota(snap);
      const isLocalOnly = isLocalTokenOnlyMode(snap);
      const planLabel = isBalance
        ? dict.apiBalanceChip
        : isLocalOnly
          ? snap?.cli_version
            ? `v${snap.cli_version}`
            : dict.obsidianLocalOnly
          : String(snap?.plan || (isTeam ? "Team" : "API Key")).trim() ||
            (isTeam ? "Team" : "API Key");
      const stateTitle = isBalance
        ? dict.apiBalanceTitle
        : isLocalOnly
          ? dict.localOnlyTitle
          : isTeam
            ? dict.teamPlanTitle
            : /api\s*key/i.test(planLabel)
              ? dict.apiKeyTitle
              : planLabel;
      const stateDesc = isBalance
        ? dict.apiBalanceDesc
        : isLocalOnly
          ? dict.localOnlyDesc
          : isTeam
            ? dict.teamPlanDesc
            : dict.apiKeyDesc;
      const stateIconSvg = isBalance
        ? `<svg viewBox="0 0 18 18" width="18" height="18" fill="none">
              <rect x="2.4" y="4.2" width="13.2" height="9.6" rx="2.4" stroke="currentColor" stroke-width="1.5"/>
              <path d="M2.4 7.4h13.2" stroke="currentColor" stroke-width="1.4"/>
              <circle cx="12.2" cy="10.6" r="1.15" fill="#FF4522"/>
            </svg>`
        : isLocalOnly
          ? `<svg viewBox="0 0 18 18" width="18" height="18" fill="none">
                <rect x="2.6" y="3.2" width="12.8" height="11.6" rx="2.6" stroke="currentColor" stroke-width="1.5"/>
                <path d="M5.6 11.4V8.8M9 11.4V6.4M12.4 11.4V7.8" stroke="#00BC90" stroke-width="1.7" stroke-linecap="round"/>
              </svg>`
          : isTeam
            ? `<svg viewBox="0 0 18 18" width="18" height="18" fill="none">
                <circle cx="7" cy="6.6" r="2.4" stroke="currentColor" stroke-width="1.5"/>
                <path d="M2.8 14.1c.5-2.1 2-3.2 4.2-3.2s3.7 1.1 4.2 3.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                <circle cx="12.6" cy="7.2" r="1.9" stroke="#FF4522" stroke-width="1.5"/>
                <path d="M11.8 11.4c1.6.2 2.8 1.1 3.3 2.7" stroke="#FF4522" stroke-width="1.5" stroke-linecap="round"/>
              </svg>`
            : `<svg viewBox="0 0 18 18" width="18" height="18" fill="none">
                <circle cx="6.2" cy="9" r="2.8" stroke="currentColor" stroke-width="1.6"/>
                <path d="M9 9h6.4M12.8 9v2.2M15 9v1.6" stroke="#FF4522" stroke-width="1.6" stroke-linecap="round"/>
              </svg>`;
      const balanceAmountHtml =
        isBalance && balInfo.amount
          ? `<span class="gauge-balance-amount">${escapeHtml(balInfo.amount)}</span>`
          : "";
      card.innerHTML = `
        <div class="card-head">
          <h2 class="card-title">${escapeHtml(dict.gaugeTitle)}</h2>
          <span class="chip-muted">${escapeHtml(planLabel)}</span>
        </div>
        <div class="gauge-empty">
          <span class="gauge-state-icon" aria-hidden="true">
            ${stateIconSvg}
          </span>
          ${balanceAmountHtml}
          <span class="gauge-state-title">${escapeHtml(stateTitle)}</span>
          <p class="gauge-empty-sub">${escapeHtml(stateDesc)}</p>
          <div class="gauge-state-actions">
            <button type="button" class="pill-btn-light pill-btn-sm" id="btn-inline-check" ${pState?.refreshing ? "disabled" : ""}>
              ${escapeHtml(pState?.refreshing ? dict.checkingBtn(meta.cliName) : dict.recheckBtn)}
            </button>
          </div>
        </div>
      `;
      const btn = $("btn-inline-check");
      if (btn) btn.addEventListener("click", () => handleManualRefresh());
      return;
    }

    // Case 2: CLI not installed & no cached quota
    if (!primary && !pState?.detected_path) {
      state.lastGaugePct = null;
      const guidance = meta.installCmd
        ? dict.cliNotFoundInstall(meta.name, meta.loginCmd)
        : activePid === "grok"
          ? dict.cliNotFoundGrok
          : activePid === "kimi"
            ? dict.cliNotFoundKimi
            : activePid === "minimax"
              ? dict.cliNotFoundMinimax
              : activePid === "codebuddy"
                ? dict.cliNotFoundCodebuddy
                : dict.cliNotFoundAgy;
      const setupCmd = meta.installCmd
        ? `${meta.installCmd} && ${meta.loginCmd}`
        : meta.loginCmd;
      card.innerHTML = `
        <div class="card-head">
          <h2 class="card-title">${escapeHtml(dict.gaugeTitle)}</h2>
          <span class="chip-muted">${escapeHtml(meta.cliName)}</span>
        </div>
        <div class="gauge-empty">
          <span class="gauge-state-icon" aria-hidden="true">
            <svg viewBox="0 0 18 18" width="18" height="18" fill="none">
              <rect x="2.5" y="3.2" width="13" height="11.6" rx="2.5" stroke="currentColor" stroke-width="1.5"/>
              <path d="M5.6 7.5l2 1.8-2 1.8M9.5 11.1h2.8" stroke="#FF4522" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
          <span class="gauge-state-title">${escapeHtml(dict.cliNotFoundTitle(meta.name))}</span>
          <p class="gauge-empty-sub">${escapeHtml(guidance)}</p>
          ${setupCmd ? `<code class="install-cmd" title="${escapeHtml(setupCmd)}">${escapeHtml(setupCmd)}</code>` : ""}
          <div class="gauge-state-actions">
            <button type="button" class="pill-btn-dark pill-btn-sm" id="btn-inline-settings">
              ${escapeHtml(dict.openSettingsBtn)}
            </button>
          </div>
        </div>
      `;
      const settingsBtn = $("btn-inline-settings");
      if (settingsBtn) {
        settingsBtn.addEventListener("click", () => switchView("settings"));
      }
      return;
    }

    // Case 3: CLI detected, currently querying for the first time -> Radar sweep gauge
    if (!primary && pState?.refreshing) {
      state.lastGaugePct = null;
      card.innerHTML = `
        <div class="card-head">
          <h2 class="card-title">${escapeHtml(dict.gaugeTitle)}</h2>
          <span class="chip-scanning">
            <span class="scan-dot"></span>
            <span>${escapeHtml(dict.checkingShort)}</span>
          </span>
        </div>

        <div class="gauge-stage">
          ${buildSegmentedGaugeSvg(0, { scanning: true })}
          <div class="gauge-center">
            <div class="gauge-center-loading">
              <span class="gauge-loading-title">${escapeHtml(dict.checkingShort)}</span>
            </div>
          </div>
        </div>

        <div class="gauge-foot-pill scanning">
          <span class="scan-dot"></span>
          <span>${escapeHtml(dict.queryingOfficialCli(meta.cliName))}</span>
        </div>
      `;
      return;
    }

    // Case 3b: CLI detected, but quota has not been fetched yet (e.g. manual mode first open)
    if (!primary) {
      state.lastGaugePct = null;
      card.innerHTML = `
        <div class="card-head">
          <h2 class="card-title">${escapeHtml(dict.gaugeTitle)}</h2>
          <span class="chip-muted">${escapeHtml(dict.obsidianZeroOauth)}</span>
        </div>
        <div class="gauge-empty">
          ${buildSegmentedGaugeSvg(0)}
          <p class="gauge-empty-sub">${escapeHtml(dict.emptyGaugeDesc(meta.cliName))}</p>
          <button type="button" class="pill-btn-accent" id="btn-inline-check">
            ${escapeHtml(dict.checkQuotaBtn)}
          </button>
        </div>
      `;
      const btn = $("btn-inline-check");
      if (btn) btn.addEventListener("click", () => handleManualRefresh());
      return;
    }

    // Case 4: Live/cached quota available (handles dual-window & single-window cleanly; weekly first)
    const has5h = !!primary.five_hour;
    const hasWk = !!primary.weekly;
    const effectiveWindow = getEffectiveGaugeWindow(primary);

    const win =
      effectiveWindow === "weekly"
        ? primary.weekly || primary.five_hour
        : primary.five_hour || primary.weekly;
    const pct = win ? clampPct(win.remaining_percent) : 0;
    const resetText = formatWindowResetText(win);

    const prevPct = state.lastGaugePct;
    const shouldAnimateGauge =
      prevPct != null && Math.abs(pct - prevPct) >= 0.05 && !prefersReducedMotion();

    let windowControlHtml = "";
    if (has5h && hasWk) {
      windowControlHtml = `
        <div class="gauge-toggle" role="radiogroup">
          <span class="seg-thumb" aria-hidden="true"></span>
          <button type="button" class="gauge-toggle-btn ${effectiveWindow === "weekly" ? "active" : ""}" data-gw="weekly">${escapeHtml(dict.gaugeWk)}</button>
          <button type="button" class="gauge-toggle-btn ${effectiveWindow === "5h" ? "active" : ""}" data-gw="5h">${escapeHtml(dict.gauge5h)}</button>
        </div>
      `;
    } else if (hasWk) {
      windowControlHtml = `<span class="chip-muted">${escapeHtml(dict.gauge7d)}</span>`;
    } else if (has5h) {
      windowControlHtml = `<span class="chip-muted">${escapeHtml(dict.gauge5h)}</span>`;
    }

    const scanBarHtml = pState?.refreshing
      ? `<div class="card-scan-bar" aria-hidden="true"></div>`
      : "";

    card.innerHTML = `
      ${scanBarHtml}
      <div class="card-head">
        <h2 class="card-title">${escapeHtml(dict.gaugeTitle)}</h2>
        <div class="gauge-head-right">
          ${windowControlHtml}
        </div>
      </div>

      <div class="gauge-stage">
        ${buildSegmentedGaugeSvg(shouldAnimateGauge ? prevPct : pct)}
        <div class="gauge-center">
          <span class="gauge-num">${escapeHtml(formatCompactPct(shouldAnimateGauge ? prevPct : pct))}</span><span class="gauge-unit">${escapeHtml(dict.gaugeLeft)}</span>
        </div>
      </div>

      <div class="gauge-foot-pill">
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none">
          <circle cx="8" cy="8" r="5.7" stroke="#FF4522" stroke-width="1.5"/>
          <path d="M8 5v3.2l2 1.2" stroke="#FF4522" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
        <span>${escapeHtml(resetText)}</span>
      </div>
    `;

    // Sync spring sliding thumb on [Weekly | 5H] toggle
    const gaugeToggle = card.querySelector(".gauge-toggle");
    if (gaugeToggle) {
      const thumb = gaugeToggle.querySelector(".seg-thumb");
      const activeBtn = gaugeToggle.querySelector(".gauge-toggle-btn.active");
      syncHorizontalThumb(
        gaugeToggle,
        activeBtn,
        thumb,
        state.prevGaugeThumbRect,
        !state.prevGaugeThumbRect
      );
      state.prevGaugeThumbRect = null;
    }

    // CountUp roll + staggered tick ripple when percentage changes
    if (shouldAnimateGauge) {
      const numEl = card.querySelector(".gauge-num");
      animateGaugeCountUp(numEl, prevPct, pct);
      const targetFilled = Math.round((clampPct(pct) / 100) * 26);
      void card.offsetWidth;
      state.gaugeTickFrame = requestAnimationFrame(() => {
        state.gaugeTickFrame = null;
        card.querySelectorAll(".gauge-tick-live").forEach((line) => {
          const i = Number(line.dataset.tickIdx);
          const active = i < targetFilled;
          line.classList.toggle("is-active", active);
          line.setAttribute(
            "stroke-opacity",
            active ? (0.82 + (i / 26) * 0.18).toFixed(2) : "1"
          );
        });
      });
    }
    state.lastGaugePct = pct;

    card.querySelectorAll(".gauge-toggle-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.gw === state.gaugeWindow) return;
        const curActive = gaugeToggle?.querySelector(".gauge-toggle-btn.active");
        if (curActive) {
          state.prevGaugeThumbRect = {
            left: curActive.offsetLeft,
            top: curActive.offsetTop,
            width: curActive.offsetWidth,
            height: curActive.offsetHeight,
          };
        }
        state.gaugeWindow = btn.dataset.gw;
        state.lastQuotaKey = computeQuotaRenderKey(state.view);
        renderGaugeCard(state.view);
      });
    });
  }

  function renderObsidianCard(view) {
    const dict = t();
    const activePid = getActiveProvider(view);
    const visibleProvs = getVisibleProviders(view);
    const meta = getProviderMeta(activePid);
    const pState = getProviderState(view, activePid);
    const snap = isProviderNeedsLogin(pState) ? null : pState?.snapshot;
    const groups = snap?.groups || [];
    const detectedCount = visibleProvs.filter(
      (pid) => !!getProviderState(view, pid)?.detected_path
    ).length;

    const balInfo = getMinimaxBalanceInfo(snap);
    let badgeText = dict.obsidianZeroOauth;
    if (groups.length) {
      badgeText = dict.obsidianPoolsCount(groups.length);
    } else if (pState?.refreshing) {
      badgeText = dict.obsidianChecking;
    } else if (balInfo) {
      badgeText = balInfo.amount || dict.apiBalanceTitle;
    } else if (isApiKeyMode(snap)) {
      badgeText = String(snap?.plan || dict.obsidianApiKey).trim() || dict.obsidianApiKey;
    } else if (isTeamNoPersonalQuota(snap)) {
      badgeText = String(snap?.plan || "Team").trim() || "Team";
    } else if (isLocalTokenOnlyMode(snap)) {
      badgeText = dict.obsidianLocalOnly;
    } else if (!pState?.detected_path) {
      badgeText = dict.obsidianNotInstalled;
    }

    const poolRows = groups.slice(0, 2).map((g) => {
      const shortName = shortenPoolName(g.name, activePid);
      const vals = [];
      if (g.weekly) {
        vals.push(`<span>W ${escapeHtml(formatCompactPct(g.weekly.remaining_percent))}</span>`);
      }
      if (g.five_hour) {
        vals.push(`<span>5H ${escapeHtml(formatCompactPct(g.five_hour.remaining_percent))}</span>`);
      }
      const valsHtml = vals.length
        ? vals.join(`<span class="obsidian-pool-dim">·</span>`)
        : `<span>--</span>`;
      return `
        <div class="obsidian-pool-row">
          <span class="obsidian-pool-name">${escapeHtml(shortName)}</span>
          <span class="obsidian-pool-vals">${valsHtml}</span>
        </div>
      `;
    });

    let bodyHtml;
    if (poolRows.length) {
      bodyHtml = `<div class="obsidian-pools">${poolRows.join("")}</div>`;
    } else if (pState?.refreshing) {
      bodyHtml = `
        <div class="obsidian-pools" aria-hidden="true">
          <div class="obsidian-skel-row">
            <span class="skel skel-dark" style="width:46%;height:9px"></span>
            <span class="skel skel-dark" style="width:32%;height:9px"></span>
          </div>
          <div class="obsidian-skel-row">
            <span class="skel skel-dark" style="width:38%;height:9px"></span>
            <span class="skel skel-dark" style="width:26%;height:9px"></span>
          </div>
        </div>
      `;
    } else {
      const summaryLine = detectedCount > 0
        ? dict.obsidianDetectedClis(detectedCount)
        : meta.engineBadge;
      const summaryTooltip = pState?.detected_path || meta.engineBadge;
      const rightNote = balInfo
        ? dict.obsidianBalanceSub
        : isApiKeyMode(snap)
          ? dict.obsidianApiKeySub
          : isTeamNoPersonalQuota(snap)
            ? dict.obsidianTeamSub
            : isLocalTokenOnlyMode(snap)
              ? dict.obsidianLocalOnlySub
              : !pState?.detected_path
                ? dict.obsidianNotInstalledSub
                : dict.obsidianReady;
      bodyHtml = `
        <div class="obsidian-pools">
          <div class="obsidian-pool-row">
            <span class="obsidian-pool-name" title="${escapeHtml(summaryTooltip)}">${escapeHtml(summaryLine)}</span>
            <span class="obsidian-pool-dim">${escapeHtml(rightNote)}</span>
          </div>
        </div>
      `;
    }

    const activeIdx = Math.max(0, visibleProvs.indexOf(activePid));
    const dotsHtml = visibleProvs.map(
      (_, idx) =>
        `<span class="obsidian-dot ${idx === activeIdx ? "active" : ""}"></span>`
    ).join("");

    const obsCard = $("obsidian-card");
    obsCard.title = dict.obsidianDetailTitle;
    obsCard.setAttribute("aria-label", dict.obsidianDetailTitle);
    obsCard.innerHTML = `
      <div class="obsidian-top">
        <div class="obsidian-title">${escapeHtml(dict.obsidianTitle).replace("\n", "<br/>")}</div>
        <span class="obsidian-outline-pill">${escapeHtml(badgeText)}</span>
      </div>

      ${bodyHtml}

      <div class="obsidian-bottom">
        <span class="obsidian-detail-hint">
          <span>${escapeHtml(dict.obsidianDetailsLink)}</span>
          <svg viewBox="0 0 16 16" width="11" height="11" fill="none" aria-hidden="true">
            <path d="M4.8 11.2L11.2 4.8M6.2 4.8h5v5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>
        <div class="obsidian-dots" aria-hidden="true">
          ${dotsHtml}
        </div>
      </div>
    `;
  }

  function parseMonthDayDate(dateStr) {
    if (!dateStr) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      const dt = new Date(`${dateStr}T12:00:00`);
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
    const m = /^(\d{2})-(\d{2})$/.exec(dateStr);
    if (!m) return null;
    const now = new Date();
    const month = Number(m[1]) - 1;
    const day = Number(m[2]);
    let year = now.getFullYear();
    const candidate = new Date(year, month, day, 12, 0, 0);
    if (candidate.getTime() - now.getTime() > 14 * 86400 * 1000) {
      year -= 1;
    }
    return new Date(year, month, day, 12, 0, 0);
  }

  function niceAxisMax(rawMax) {
    if (rawMax <= 0) return 3;
    const stepRaw = (rawMax * 1.1) / 3;
    const mag = Math.pow(10, Math.floor(Math.log10(stepRaw)));
    const norm = stepRaw / mag;
    let niceNorm = 1;
    if (norm <= 1) niceNorm = 1;
    else if (norm <= 1.5) niceNorm = 1.5;
    else if (norm <= 2) niceNorm = 2;
    else if (norm <= 2.5) niceNorm = 2.5;
    else if (norm <= 3) niceNorm = 3;
    else if (norm <= 4) niceNorm = 4;
    else if (norm <= 5) niceNorm = 5;
    else if (norm <= 6) niceNorm = 6;
    else if (norm <= 8) niceNorm = 8;
    else niceNorm = 10;
    return niceNorm * mag * 3;
  }

  function buildChartSeries(rangeData, sourceTotals) {
    const dict = t();
    if (!rangeData || !sourceTotals) return [];

    // For Today: render 4-capsule breakdown chart (Input / Cache / Output / Think)
    if (state.tokenRange === "today") {
      const todayHitPct = computeCacheHitRate(sourceTotals);
      const items = [
        { label: dict.tokInput, detail: dict.tokInput, title: dict.tokInput, value: sourceTotals.input_tokens || 0, showHit: true },
        { label: dict.tokCache, detail: dict.tokCache, title: dict.tokCache, value: sourceTotals.cached_input_tokens || 0, showHit: true },
        { label: dict.tokOutput, detail: dict.tokOutput, title: dict.tokOutput, value: sourceTotals.output_tokens || 0, showHit: false },
        { label: dict.tokReason, detail: dict.tokReason, title: dict.tokReason, value: sourceTotals.reasoning_tokens || 0, showHit: false },
      ];
      const total = items.reduce((acc, it) => acc + it.value, 0);
      return items.map((it) => ({
        ...it,
        sharePct: total > 0 ? (it.value / total) * 100 : 0,
        cacheHitPct: it.showHit ? todayHitPct : null,
        stats: null,
        breakdown: [],
      }));
    }

    const daily = rangeData.daily || [];
    const src = getEffectiveTokenSource();
    const pickVal = (d) => {
      if (src === "antigravity") return d.antigravity_tokens || 0;
      if (src === "gemini") return d.gemini_tokens || 0;
      if (src === "codex") return d.codex_tokens || 0;
      if (src === "claude") return d.claude_tokens || 0;
      if (src === "grok") return d.grok_tokens || 0;
      if (src === "kimi") return d.kimi_tokens || 0;
      if (src === "minimax") return d.minimax_tokens || 0;
      if (src === "codebuddy") return d.codebuddy_tokens || 0;
      return d.total_tokens || 0;
    };

    const pickDayTotals = (d) => {
      if (!d) return null;
      if (src === "antigravity") return d.antigravity || null;
      if (src === "gemini") return d.gemini || null;
      if (src === "codex") return d.codex || null;
      if (src === "claude") return d.claude || null;
      if (src === "grok") return d.grok || null;
      if (src === "kimi") return d.kimi || null;
      if (src === "minimax") return d.minimax || null;
      if (src === "codebuddy") return d.codebuddy || null;
      return d.totals || null;
    };

    const sumSliceTotals = (slice) => {
      const acc = {
        input_tokens: 0,
        cached_input_tokens: 0,
        output_tokens: 0,
        reasoning_tokens: 0,
        total_tokens: 0,
        turns: 0,
      };
      let hasDetailed = false;
      for (const d of slice) {
        const dt = pickDayTotals(d);
        if (!dt) continue;
        if (
          dt.input_tokens ||
          dt.cached_input_tokens ||
          dt.output_tokens ||
          dt.reasoning_tokens ||
          dt.turns
        ) {
          hasDetailed = true;
        }
        acc.input_tokens += Number(dt.input_tokens) || 0;
        acc.cached_input_tokens += Number(dt.cached_input_tokens) || 0;
        acc.output_tokens += Number(dt.output_tokens) || 0;
        acc.reasoning_tokens += Number(dt.reasoning_tokens) || 0;
        acc.total_tokens += Number(dt.total_tokens) || 0;
        acc.turns += Number(dt.turns) || 0;
      }
      return hasDetailed ? acc : null;
    };

    const collectBreakdown = (slice) => {
      if (src !== "all") return [];
      const sums = [
        { label: "Agy", value: slice.reduce((a, d) => a + (d.antigravity_tokens || 0), 0) },
        { label: "Gemini", value: slice.reduce((a, d) => a + (d.gemini_tokens || 0), 0) },
        { label: "Codex", value: slice.reduce((a, d) => a + (d.codex_tokens || 0), 0) },
        { label: "Claude", value: slice.reduce((a, d) => a + (d.claude_tokens || 0), 0) },
        { label: "Grok", value: slice.reduce((a, d) => a + (d.grok_tokens || 0), 0) },
        { label: "Kimi", value: slice.reduce((a, d) => a + (d.kimi_tokens || 0), 0) },
        { label: "MMX", value: slice.reduce((a, d) => a + (d.minimax_tokens || 0), 0) },
        { label: "Buddy", value: slice.reduce((a, d) => a + (d.codebuddy_tokens || 0), 0) },
      ].filter((x) => x.value > 0);
      sums.sort((a, b) => b.value - a.value);
      return sums.length >= 2 ? sums.slice(0, 3) : [];
    };

    let series;
    if (state.tokenRange === "last_7d") {
      series = daily.map((d) => {
        const dt = parseMonthDayDate(d.date);
        const wd = dt ? dict.weekdays[dt.getDay()] : d.date;
        const mmdd = d.date.length === 10 ? d.date.slice(5) : d.date;
        const stats = sumSliceTotals([d]);
        return {
          label: wd,
          detail: mmdd,
          title: `${wd} · ${mmdd}`,
          value: pickVal(d),
          stats,
          cacheHitPct: computeCacheHitRate(stats),
          breakdown: collectBreakdown([d]),
        };
      });
    } else {
      // For 30D: bucket into 10 clean 3-day capsules
      series = [];
      const chunkSize = 3;
      for (let i = 0; i < daily.length; i += chunkSize) {
        const slice = daily.slice(i, i + chunkSize);
        const sum = slice.reduce((acc, item) => acc + pickVal(item), 0);
        const firstRaw = slice[0]?.date || "";
        const lastRaw = slice[slice.length - 1]?.date || "";
        const first = firstRaw.length === 10 ? firstRaw.slice(5) : firstRaw;
        const last = lastRaw.length === 10 ? lastRaw.slice(5) : lastRaw;
        const detail = first === last ? first : `${first}~${last}`;
        const stats = sumSliceTotals(slice);
        series.push({
          label: first.replace("-", "/"),
          detail,
          title: detail,
          value: sum,
          stats,
          cacheHitPct: computeCacheHitRate(stats),
          breakdown: collectBreakdown(slice),
        });
      }
    }

    const total = series.reduce((acc, it) => acc + it.value, 0);
    return series.map((it) => ({
      ...it,
      sharePct: total > 0 ? (it.value / total) * 100 : 0,
    }));
  }

  function renderHatchedCapsuleSvg(series, selectedIdx, animateBars = false) {
    const dict = t();
    const W = 432;
    const H = 172;
    const padL = 42;
    const padR = 12;
    const padT = 12;
    const padB = 24;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const maxRaw = Math.max(...series.map((s) => s.value), 1);
    const maxVal = niceAxisMax(maxRaw);
    const nonZero = series.filter((s) => s.value > 0);
    const avgVal = nonZero.length
      ? nonZero.reduce((a, b) => a + b.value, 0) / nonZero.length
      : 0;

    const yTicks = [0, maxVal / 3, (maxVal * 2) / 3, maxVal];
    let yAxisSvg = `<line class="chart-baseline" x1="${padL}" y1="${(padT + plotH).toFixed(1)}" x2="${W - padR}" y2="${(padT + plotH).toFixed(1)}" />`;
    yTicks.forEach((v, idx) => {
      const y = (padT + plotH - (v / maxVal) * plotH).toFixed(1);
      yAxisSvg += `<text class="chart-y-label" x="${padL - 8}" y="${Number(y) + 3.5}" text-anchor="end" font-size="9.5" font-family="SF Mono, ui-monospace, Consolas, Menlo, monospace">${escapeHtml(
        idx === 0 ? "0" : formatAxisTokens(v)
      )}</text>`;
    });

    const count = series.length;
    const slotW = plotW / Math.max(count, 1);
    const barW = Math.min(28, Math.max(18, slotW * 0.56));
    const rx = (barW / 2).toFixed(1);
    const minBarH = Math.max(18, barW * 0.72);

    let barsSvg = "";
    series.forEach((item, i) => {
      const cx = padL + slotW * (i + 0.5);
      const x = (cx - barW / 2).toFixed(1);
      const rawH = item.value > 0 ? (item.value / maxVal) * plotH : 0;
      const barH = item.value > 0 ? Math.max(minBarH, rawH) : 10;
      const y = (padT + plotH - barH).toFixed(1);
      const isSelected = i === selectedIdx;
      const barStateClass =
        item.value === 0
          ? "chart-bar-zero"
          : isSelected
            ? "chart-bar-selected"
            : "";
      const fillAttr = item.value === 0 ? "" : ' fill="url(#hatch-capsule)"';
      const fontSize = count > 8 ? "8.5" : "10";

      barsSvg += `
        <g class="bar-hit ${isSelected ? "selected" : ""}" data-bar-idx="${i}">
          <rect x="${(cx - slotW / 2).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH + padB}" fill="transparent" />
          <rect class="bar-shape ${barStateClass} ${animateBars ? "bar-rise" : ""}" style="--bar-idx:${i}" x="${x}" y="${y}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="${rx}" ry="${rx}"${fillAttr} />
          <text class="bar-label chart-bar-label ${isSelected ? "is-selected" : ""}" x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="${fontSize}">${escapeHtml(item.label)}</text>
        </g>
      `;
    });

    let avgOverlaySvg = "";
    if (avgVal > 0 && state.tokenRange !== "today") {
      const avgY = Math.max(
        padT + 11,
        Math.min(padT + plotH - 12, padT + plotH - (avgVal / maxVal) * plotH)
      );
      const tagText = dict.avgPrefix(formatAxisTokens(avgVal));
      const tagW = Math.max(52, measurePillTextWidth(tagText) + 16);
      const tagX = W - padR - tagW + 2;
      avgOverlaySvg = `
        <line class="chart-avg-line" x1="${padL}" y1="${avgY.toFixed(1)}" x2="${tagX - 5}" y2="${avgY.toFixed(1)}" />
        <rect class="chart-avg-pill" x="${tagX.toFixed(1)}" y="${(avgY - 9.5).toFixed(1)}" width="${tagW.toFixed(1)}" height="19" rx="9.5" />
        <text class="chart-avg-pill-text" x="${(tagX + tagW / 2).toFixed(1)}" y="${(avgY + 3.4).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" font-family="SF Mono, ui-monospace, Consolas, Menlo, monospace">${escapeHtml(tagText)}</text>
      `;
    }

    return `
      <svg class="capsule-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        <defs>
          <pattern id="hatch-capsule" width="6" height="6" patternTransform="rotate(-45)" patternUnits="userSpaceOnUse">
            <rect class="chart-hatch-bg" width="6" height="6" />
            <line class="chart-hatch-stripe" x1="0" y1="0" x2="0" y2="6" stroke-width="2" />
          </pattern>
        </defs>
        ${yAxisSvg}
        ${barsSvg}
        ${avgOverlaySvg}
      </svg>
    `;
  }

  function buildSourceTabsHtml(rangeData) {
    const dict = t();
    const activePid = getActiveProvider();
    const effectiveSrc = getEffectiveTokenSource();

    const makeTooltip = (label, key) => {
      const st = getSourceTotalsByKey(rangeData, key);
      if (!st) return label;
      return `${label}: ${formatTokens(st.total_tokens)} (${dict.turnsCount(st.turns)})`;
    };

    if (state.tokenScope === "all") {
      const items = [
        { key: "all", label: dict.srcAll },
        { key: "antigravity", label: dict.srcAgy },
        { key: "gemini", label: dict.srcGemini },
        { key: "codex", label: dict.srcCodex },
        { key: "claude", label: dict.srcClaude },
        { key: "grok", label: dict.srcGrok },
        { key: "kimi", label: dict.srcKimi },
        { key: "minimax", label: dict.srcMinimax },
        { key: "codebuddy", label: dict.srcCodebuddy },
      ];
      return `
        <div class="source-tabs" role="tablist">
          ${items
            .map(
              (it) => `
            <button type="button" class="source-pill ${effectiveSrc === it.key ? "active" : ""}" data-src="${it.key}" title="${escapeHtml(makeTooltip(it.label, it.key))}">
              ${escapeHtml(it.label)}
            </button>
          `
            )
            .join("")}
        </div>
      `;
    }

    if (activePid === "antigravity") {
      const items = [
        { key: "all", label: dict.srcAll },
        { key: "antigravity", label: dict.srcAgy },
        { key: "gemini", label: dict.srcGeminiFull },
      ];
      return `
        <div class="source-tabs" role="tablist">
          ${items
            .map(
              (it) => `
            <button type="button" class="source-pill ${effectiveSrc === it.key ? "active" : ""}" data-src="${it.key}" title="${escapeHtml(makeTooltip(it.label, it.key))}">
              ${escapeHtml(it.label)}
            </button>
          `
            )
            .join("")}
        </div>
      `;
    }

    const meta = getProviderMeta(activePid);
    const sessCount =
      activePid === "codex"
        ? state.tokenReport?.codex_sessions || 0
        : activePid === "grok"
          ? state.tokenReport?.grok_sessions || 0
          : activePid === "kimi"
            ? state.tokenReport?.kimi_sessions || 0
            : activePid === "minimax"
              ? state.tokenReport?.minimax_sessions || 0
              : activePid === "codebuddy"
                ? state.tokenReport?.codebuddy_sessions || 0
                : state.tokenReport?.claude_sessions || 0;
    const hintText = sessCount
      ? `${meta.logHint} · ${dict.sessionsCount(sessCount)}`
      : meta.logHint;

    return `
      <div class="source-quiet-line" title="${escapeHtml(hintText)}">
        <span>${escapeHtml(hintText)}</span>
      </div>
    `;
  }

  function buildAnalyticsSkeletonHtml(dict, metricLabel) {
    const heights =
      state.tokenRange === "today"
        ? [52, 86, 42, 64]
        : state.tokenRange === "last_30d"
          ? [38, 62, 48, 84, 56, 44, 72, 92, 60, 50]
          : [44, 68, 52, 88, 60, 40, 74];
    const peakIdx = heights.indexOf(Math.max(...heights));
    const barsHtml = heights
      .map(
        (h, i) => `
          <div class="analytics-skel-col">
            <div class="analytics-skel-capsule ${i === peakIdx ? "accent-hint" : ""}" style="height:${h}%;--bar-i:${i}"></div>
          </div>
        `
      )
      .join("");
    const labelsHtml = heights
      .map(() => `<span class="skel" style="width:18px;height:7px"></span>`)
      .join("");

    return `
      <div class="chart-subbar">
        <div class="chart-legend-left">
          <span class="legend-sq pulsing"></span>
          <span class="chart-metric-name">${escapeHtml(metricLabel)}</span>
          <span class="skel skel-pill" style="width:54px;height:18px"></span>
          <span class="skel skel-pill" style="width:62px;height:18px"></span>
        </div>
        <span class="scan-inline-path" title="${escapeHtml(dict.tokensScanning)}">${escapeHtml(getScanPathHint())}</span>
      </div>

      <div class="analytics-skel-stage" aria-hidden="true">
        <div class="analytics-skel-yaxis">
          <span class="skel" style="width:24px;height:8px"></span>
          <span class="skel" style="width:20px;height:8px"></span>
          <span class="skel" style="width:22px;height:8px"></span>
          <span class="skel" style="width:12px;height:8px"></span>
        </div>
        <div class="analytics-skel-plot">
          <div class="analytics-skel-bars">${barsHtml}</div>
          <div class="analytics-skel-labels">${labelsHtml}</div>
        </div>
      </div>

      <div class="mini-pills-grid">
        <div class="mini-pill-card">
          <span class="mini-pill-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
              <path d="M8 12.5V3.5M4.5 7L8 3.5 11.5 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
          <div class="mini-pill-copy">
            <span class="mini-pill-lbl">${escapeHtml(dict.tokInput)}</span>
            <span class="skel mini-pill-val-skel"></span>
          </div>
        </div>

        <div class="mini-pill-card">
          <span class="mini-pill-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
              <path d="M8 3.5v9M4.5 9L8 12.5 11.5 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
          <div class="mini-pill-copy">
            <span class="mini-pill-lbl">${escapeHtml(dict.tokOutput)}</span>
            <span class="skel mini-pill-val-skel"></span>
          </div>
        </div>

        <div class="mini-pill-card">
          <span class="mini-pill-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
              <circle cx="8" cy="7" r="3.6" stroke="currentColor" stroke-width="1.5"/>
              <path d="M6.4 12.6h3.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
          </span>
          <div class="mini-pill-copy">
            <span class="mini-pill-lbl">${escapeHtml(dict.tokReason)}</span>
            <span class="skel mini-pill-val-skel"></span>
          </div>
        </div>

        <div class="mini-pill-card featured">
          <span class="mini-pill-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
              <ellipse cx="8" cy="4.8" rx="4.5" ry="2" stroke="currentColor" stroke-width="1.5"/>
              <path d="M3.5 4.8v6.4c0 1.1 2 2 4.5 2s4.5-.9 4.5-2V4.8" stroke="currentColor" stroke-width="1.5"/>
            </svg>
          </span>
          <div class="mini-pill-copy">
            <span class="mini-pill-lbl">${escapeHtml(dict.tokCache)}</span>
            <span class="skel skel-dark mini-pill-val-skel"></span>
          </div>
        </div>
      </div>
    `;
  }

  function renderAnalyticsCard() {
    const dict = t();
    const card = $("analytics-card");
    const rangeData = getActiveRangeData();
    const totals = getSourceTotals(rangeData);
    const metricLabel =
      state.tokenRange === "today"
        ? dict.chartMetricBreakdown
        : dict.chartMetricTotal;

    const scanBarHtml = state.tokenScanning
      ? `<div class="card-scan-bar" aria-hidden="true"></div>`
      : "";

    const headerHtml = `
      ${scanBarHtml}
      <div class="card-head">
        <div class="analytics-head-left">
          <h2 class="card-title">${escapeHtml(dict.analyticsTitle)}</h2>
          <div class="scope-inline-switch" role="radiogroup">
            <button type="button" class="scope-link-btn ${state.tokenScope === "current" ? "active" : ""}" data-scope="current">${escapeHtml(dict.scopeCurrent)}</button>
            <button type="button" class="scope-link-btn ${state.tokenScope === "all" ? "active" : ""}" data-scope="all">${escapeHtml(dict.scopeAll)}</button>
          </div>
        </div>
        <div class="analytics-head-controls">
          <div class="range-pills" role="radiogroup">
            <span class="seg-thumb light" aria-hidden="true"></span>
            <button type="button" class="range-btn ${state.tokenRange === "today" ? "active" : ""}" data-range="today">${escapeHtml(dict.rangeToday)}</button>
            <button type="button" class="range-btn ${state.tokenRange === "last_7d" ? "active" : ""}" data-range="last_7d">${escapeHtml(dict.range7d)}</button>
            <button type="button" class="range-btn ${state.tokenRange === "last_30d" ? "active" : ""}" data-range="last_30d">${escapeHtml(dict.range30d)}</button>
          </div>
        </div>
      </div>

      ${buildSourceTabsHtml(rangeData)}
    `;

    if (state.tokenScanning && !state.tokenReport) {
      card.innerHTML = `
        ${headerHtml}
        ${buildAnalyticsSkeletonHtml(dict, metricLabel)}
      `;
      state.currentSeries = [];
      wireAnalyticsControls(card);
      return;
    }

    if (!totals || totals.total_tokens === 0) {
      card.innerHTML = `
        ${headerHtml}
        <div class="inline-state-box">
          <span>${escapeHtml(dict.tokensEmpty)}</span>
        </div>
      `;
      state.currentSeries = [];
      wireAnalyticsControls(card);
      return;
    }

    const series = buildChartSeries(rangeData, totals);
    state.currentSeries = series;
    let peakIdx = 0;
    series.forEach((s, idx) => {
      if (s.value >= series[peakIdx].value) peakIdx = idx;
    });
    const nonZero = series.filter((s) => s.value > 0);
    const avgVal = nonZero.length
      ? nonZero.reduce((acc, item) => acc + item.value, 0) / nonZero.length
      : 0;
    state.currentSeriesMeta = {
      total: series.reduce((acc, item) => acc + item.value, 0),
      avgVal,
      peakIdx,
      isToday: state.tokenRange === "today",
    };
    const selectedIdx =
      state.selectedBarIdx != null && state.selectedBarIdx < series.length
        ? state.selectedBarIdx
        : peakIdx;
    const selectedItem = series[selectedIdx] || series[0];
    const fadeClass = state.justHydratedTokens ? "data-fade-in" : "";

    card.innerHTML = `
      ${headerHtml}

      <div class="chart-subbar ${fadeClass}">
        <div class="chart-legend-left">
          <span class="legend-sq"></span>
          <span class="chart-metric-name">${escapeHtml(metricLabel)}</span>
          <span class="chart-metric-chip">${escapeHtml(formatTokens(totals.total_tokens))}</span>
          <span class="chart-metric-chip">${escapeHtml(dict.turnsCount(totals.turns))}</span>
        </div>
        <span class="chart-selected-readout">${escapeHtml(
          `${selectedItem.detail} · ${formatTokens(selectedItem.value)}`
        )}</span>
      </div>

      <div class="chart-stage ${fadeClass}">
        ${renderHatchedCapsuleSvg(series, selectedIdx, state.animateNextBars || state.justHydratedTokens)}
        <div class="chart-hover-card" id="chart-hover-card" role="tooltip" aria-hidden="true"></div>
      </div>

      <div class="mini-pills-grid ${fadeClass}">
        <div class="mini-pill-card">
          <span class="mini-pill-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
              <path d="M8 12.5V3.5M4.5 7L8 3.5 11.5 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
          <div class="mini-pill-copy">
            <span class="mini-pill-lbl">${escapeHtml(dict.tokInput)}</span>
            <span class="mini-pill-val">${escapeHtml(formatTokens(totals.input_tokens))}</span>
          </div>
        </div>

        <div class="mini-pill-card">
          <span class="mini-pill-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
              <path d="M8 3.5v9M4.5 9L8 12.5 11.5 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
          <div class="mini-pill-copy">
            <span class="mini-pill-lbl">${escapeHtml(dict.tokOutput)}</span>
            <span class="mini-pill-val">${escapeHtml(formatTokens(totals.output_tokens))}</span>
          </div>
        </div>

        <div class="mini-pill-card">
          <span class="mini-pill-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
              <circle cx="8" cy="7" r="3.6" stroke="currentColor" stroke-width="1.5"/>
              <path d="M6.4 12.6h3.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
          </span>
          <div class="mini-pill-copy">
            <span class="mini-pill-lbl">${escapeHtml(dict.tokReason)}</span>
            <span class="mini-pill-val">${escapeHtml(formatTokens(totals.reasoning_tokens))}</span>
          </div>
        </div>

        <div class="mini-pill-card featured">
          <span class="mini-pill-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
              <ellipse cx="8" cy="4.8" rx="4.5" ry="2" stroke="currentColor" stroke-width="1.5"/>
              <path d="M3.5 4.8v6.4c0 1.1 2 2 4.5 2s4.5-.9 4.5-2V4.8" stroke="currentColor" stroke-width="1.5"/>
            </svg>
          </span>
          <div class="mini-pill-copy">
            <span class="mini-pill-lbl">${escapeHtml(dict.tokCache)}</span>
            <span class="mini-pill-val">${escapeHtml(formatTokens(totals.cached_input_tokens))}</span>
          </div>
        </div>
      </div>
    `;

    state.animateNextBars = false;
    wireAnalyticsControls(card);
  }

  function buildBarHoverCardHtml(item, idx) {
    const dict = t();
    const meta = state.currentSeriesMeta || { avgVal: 0, peakIdx: -1, isToday: false };
    const isPeak = idx === meta.peakIdx && item.value > 0 && !meta.isToday;
    const shareText = item.sharePct >= 0.1
      ? `${item.sharePct >= 10 ? item.sharePct.toFixed(0) : item.sharePct.toFixed(1)}%`
      : item.value > 0
        ? "<0.1%"
        : "0%";

    const pillHtml = isPeak
      ? `<span class="chc-pill peak">${escapeHtml(dict.hoverPeak)}</span>`
      : `<span class="chc-pill">${escapeHtml(shareText)}</span>`;

    let deltaHtml = "";
    if (item.value === 0) {
      deltaHtml = `<span class="chc-delta">${escapeHtml(dict.hoverNoUsage)}</span>`;
    } else if (!meta.isToday && meta.avgVal > 0) {
      const diffPct = Math.round(((item.value - meta.avgVal) / meta.avgVal) * 100);
      const signed = `${diffPct >= 0 ? "+" : ""}${diffPct}%`;
      deltaHtml = `<span class="chc-delta ${diffPct >= 0 ? "up" : ""}">${escapeHtml(dict.hoverVsAvg(signed))}</span>`;
    }

    const shareBarHtml =
      meta.isToday && item.value > 0
        ? `<div class="chc-bar-track"><div class="chc-bar-fill" style="width:${Math.max(4, Math.min(100, item.sharePct)).toFixed(1)}%"></div></div>`
        : "";

    let cacheHitHtml = "";
    if (item.value > 0 && item.cacheHitPct != null) {
      const hitTone =
        item.cacheHitPct >= 70
          ? "hit-high"
          : item.cacheHitPct >= 35
            ? "hit-mid"
            : "";
      const hitBarW = Math.max(3, Math.min(100, item.cacheHitPct)).toFixed(1);
      cacheHitHtml = `
        <div class="chc-cache-block">
          <div class="chc-cache-row">
            <span class="chc-cache-lbl">${escapeHtml(dict.hoverCacheHit)}</span>
            <span class="chc-cache-val ${hitTone}">${escapeHtml(formatCacheHitPct(item.cacheHitPct))}</span>
          </div>
          <div class="chc-bar-track"><div class="chc-bar-fill ${hitTone}" style="width:${hitBarW}%"></div></div>
        </div>
      `;
    }

    let statsHtml = "";
    if (!meta.isToday && item.stats && item.value > 0) {
      const st = item.stats;
      const outTotal = (st.output_tokens || 0) + (st.reasoning_tokens || 0);
      const lineA = `
        <div class="chc-stat-row">
          <span>${escapeHtml(dict.tokInput)} <strong>${escapeHtml(formatTokens(st.input_tokens))}</strong></span>
          <span>${escapeHtml(dict.tokOutput)} <strong>${escapeHtml(formatTokens(outTotal))}</strong></span>
        </div>
      `;
      const avgPerTurn =
        st.turns > 0 ? dict.hoverPerTurn(formatTokens(Math.round(item.value / st.turns))) : "";
      const lineB =
        st.turns > 0
          ? `
        <div class="chc-stat-row">
          <span>${escapeHtml(dict.turnsCount(st.turns))}</span>
          <span>${escapeHtml(avgPerTurn)}</span>
        </div>
      `
          : "";
      statsHtml = `<div class="chc-stats">${lineA}${lineB}</div>`;
    }

    const breakdownHtml =
      Array.isArray(item.breakdown) && item.breakdown.length >= 2
        ? `<div class="chc-breakdown">${item.breakdown
            .map(
              (b, bIdx) =>
                `<span class="chc-src-item"><span class="chc-src-dot ${bIdx > 0 ? "dim" : ""}"></span>${escapeHtml(b.label)} ${escapeHtml(formatTokens(b.value))}</span>`
            )
            .join("")}</div>`
        : "";

    return `
      <div class="chc-head">
        <span class="chc-title">${escapeHtml(item.title || item.detail)}</span>
        ${pillHtml}
      </div>
      <div class="chc-val-row">
        <span class="chc-val">${escapeHtml(formatTokens(item.value))}</span>
        ${deltaHtml}
      </div>
      ${shareBarHtml}
      ${cacheHitHtml}
      ${statsHtml}
      ${breakdownHtml}
    `;
  }

  function wireAnalyticsControls(card) {
    const rangePills = card.querySelector(".range-pills");
    if (rangePills) {
      const thumb = rangePills.querySelector(".seg-thumb");
      const activeBtn = rangePills.querySelector(".range-btn.active");
      syncHorizontalThumb(
        rangePills,
        activeBtn,
        thumb,
        state.prevRangeThumbRect,
        !state.prevRangeThumbRect
      );
      state.prevRangeThumbRect = null;
    }

    card.querySelectorAll(".bar-shape.bar-rise").forEach((bar) => {
      bar.addEventListener(
        "animationend",
        () => bar.classList.remove("bar-rise"),
        { once: true }
      );
    });

    card.querySelectorAll(".scope-link-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextScope = btn.dataset.scope;
        if (nextScope === state.tokenScope) return;
        state.tokenScope = nextScope;
        state.tokenSource = "all";
        state.selectedBarIdx = null;
        state.animateNextBars = true;
        state.animateNextModels = true;
        scanLocalTokens();
      });
    });

    card.querySelectorAll(".range-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.range === state.tokenRange) return;
        const curActive = rangePills?.querySelector(".range-btn.active");
        if (curActive) {
          state.prevRangeThumbRect = {
            left: curActive.offsetLeft,
            top: curActive.offsetTop,
            width: curActive.offsetWidth,
            height: curActive.offsetHeight,
          };
        }
        state.tokenRange = btn.dataset.range;
        state.selectedBarIdx = null;
        state.animateNextBars = true;
        state.animateNextModels = true;
        renderHeroRibbon(state.view);
        renderAnalyticsCard();
        renderModelsView(state.view);
      });
    });

    card.querySelectorAll(".source-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.src === state.tokenSource) return;
        state.tokenSource = btn.dataset.src;
        state.selectedBarIdx = null;
        state.animateNextBars = true;
        state.animateNextModels = true;
        renderHeroRibbon(state.view);
        renderAnalyticsCard();
        renderModelsView(state.view);
      });
    });

    const stage = card.querySelector(".chart-stage");
    const hoverCard = card.querySelector("#chart-hover-card");

    const hideHoverCard = () => {
      card.querySelectorAll(".bar-hit.hovered").forEach((n) => n.classList.remove("hovered"));
      if (hoverCard) {
        hoverCard.classList.remove("visible");
        hoverCard.setAttribute("aria-hidden", "true");
      }
    };

    const getRestingBarRect = (shape) => {
      const svg = shape?.ownerSVGElement;
      if (svg && typeof svg.getScreenCTM === "function") {
        const ctm = svg.getScreenCTM();
        const x = Number(shape.getAttribute("x"));
        const y = Number(shape.getAttribute("y"));
        const w = Number(shape.getAttribute("width"));
        const h = Number(shape.getAttribute("height"));
        if (ctm && Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(w) && Number.isFinite(h)) {
          const left = ctm.a * x + ctm.e;
          const top = ctm.d * y + ctm.f;
          const width = ctm.a * w;
          const height = ctm.d * h;
          return { left, top, right: left + width, bottom: top + height, width, height };
        }
      }
      return shape.getBoundingClientRect();
    };

    const showHoverCardFor = (el) => {
      if (!stage || !hoverCard) return;
      const idx = Number(el.dataset.barIdx);
      const item = state.currentSeries[idx];
      if (!item) return;

      card.querySelectorAll(".bar-hit").forEach((n) => {
        n.classList.toggle("hovered", n === el);
      });

      hoverCard.innerHTML = buildBarHoverCardHtml(item, idx);

      const stageRect = stage.getBoundingClientRect();
      const shape = el.querySelector(".bar-shape") || el;
      const shapeRect = getRestingBarRect(shape);
      const tipW = hoverCard.offsetWidth || 148;
      const tipH = hoverCard.offsetHeight || 58;
      const barCenterX = shapeRect.left - stageRect.left + shapeRect.width / 2;
      const barTopY = shapeRect.top - stageRect.top;
      const pad = 6;

      let left;
      let top;
      if (barTopY >= tipH + 10) {
        // Enough headroom above the bar cap -> float centered directly above it
        left = barCenterX - tipW / 2;
        top = barTopY - tipH - 8;
      } else {
        // Tall bar -> glide neatly beside its upper half so neither bar nor card is clipped
        const barLeftX = shapeRect.left - stageRect.left;
        const barRightX = shapeRect.right - stageRect.left;
        const placeLeft = barCenterX > stageRect.width * 0.52;
        left = placeLeft ? barLeftX - tipW - 10 : barRightX + 10;
        top = Math.max(2, Math.min(stageRect.height - tipH - 22, barTopY + 4));
      }

      left = Math.max(pad, Math.min(stageRect.width - tipW - pad, left));
      top = Math.max(2, Math.min(stageRect.height - tipH - 2, top));

      const wasVisible = hoverCard.classList.contains("visible");
      if (!wasVisible) {
        hoverCard.classList.add("snap");
      }
      hoverCard.style.left = `${left.toFixed(1)}px`;
      hoverCard.style.top = `${top.toFixed(1)}px`;
      if (!wasVisible) {
        void hoverCard.offsetWidth;
        hoverCard.classList.remove("snap");
      }
      hoverCard.classList.add("visible");
      hoverCard.setAttribute("aria-hidden", "false");
    };

    if (stage) {
      stage.addEventListener("mouseleave", hideHoverCard);
      stage.addEventListener("pointermove", (e) => {
        if (!e.target.closest(".bar-hit")) {
          hideHoverCard();
        }
      });
    }

    card.querySelectorAll(".bar-hit").forEach((el) => {
      el.addEventListener("mouseenter", () => showHoverCardFor(el));
      el.addEventListener("click", () => {
        const nextIdx = Number(el.dataset.barIdx);
        state.selectedBarIdx = nextIdx;
        card.querySelectorAll(".bar-hit").forEach((node) => {
          const idx = Number(node.dataset.barIdx);
          const item = state.currentSeries[idx];
          const isSel = idx === nextIdx;
          node.classList.toggle("selected", isSel);
          const shape = node.querySelector(".bar-shape");
          if (shape && item) {
            shape.classList.toggle("chart-bar-zero", item.value === 0);
            shape.classList.toggle("chart-bar-selected", item.value > 0 && isSel);
            if (item.value === 0) {
              shape.removeAttribute("fill");
            } else {
              shape.setAttribute("fill", "url(#hatch-capsule)");
            }
          }
          const lbl = node.querySelector(".bar-label");
          if (lbl) {
            lbl.classList.toggle("is-selected", isSel);
          }
        });
        const readout = card.querySelector(".chart-selected-readout");
        const chosen = state.currentSeries[nextIdx];
        if (readout && chosen) {
          readout.textContent = `${chosen.detail} · ${formatTokens(chosen.value)}`;
        }
        showHoverCardFor(el);
      });
    });
  }

  function renderHatchedQuotaBar(label, win, isAccent) {
    const dict = t();
    if (!win) return "";
    const pct = clampPct(win.remaining_percent);
    const used = Math.max(0, 100 - pct).toFixed(2);
    const resetText = formatWindowResetText(win);
    return `
      <div class="hatched-bar-block">
        <div class="hatched-bar-top">
          <span class="hatched-bar-label">${escapeHtml(label)}</span>
          <span class="hatched-bar-val ${isAccent ? "accent" : ""}">${pct.toFixed(2)}%</span>
        </div>
        <div class="hatched-track">
          <div class="hatched-fill ${isAccent ? "accent" : ""}" style="width:${pct.toFixed(2)}%"></div>
        </div>
        <div class="hatched-bar-sub">
          <span>${escapeHtml(dict.usedPrefix(used))}</span>
          <span>${escapeHtml(resetText)}</span>
        </div>
      </div>
    `;
  }

  function buildPoolsSkeletonHtml(dict, cliName) {
    const skelBox = (titleW, subW) => `
      <div class="pool-box skel-card" aria-hidden="true">
        <div class="pool-box-head">
          <span class="skel" style="width:${titleW};height:13px"></span>
          <span class="skel skel-pill" style="width:52px;height:20px"></span>
        </div>
        <span class="skel" style="width:${subW};height:10px"></span>
        <div class="hatched-bar-block">
          <div class="hatched-bar-top">
            <span class="skel" style="width:72px;height:11px"></span>
            <span class="skel" style="width:46px;height:12px"></span>
          </div>
          <div class="hatched-track scanning"></div>
          <div class="hatched-bar-sub">
            <span class="skel" style="width:58px;height:9px"></span>
            <span class="skel" style="width:74px;height:9px"></span>
          </div>
        </div>
        <div class="hatched-bar-block">
          <div class="hatched-bar-top">
            <span class="skel" style="width:84px;height:11px"></span>
            <span class="skel" style="width:46px;height:12px"></span>
          </div>
          <div class="hatched-track scanning"></div>
          <div class="hatched-bar-sub">
            <span class="skel" style="width:54px;height:9px"></span>
            <span class="skel" style="width:66px;height:9px"></span>
          </div>
        </div>
      </div>
    `;
    return `
      <div class="scan-inline-meta">
        <span class="scan-inline-left">
          <span class="scan-dot"></span>
          <span class="scan-inline-text">${escapeHtml(dict.queryingOfficialCli(cliName))}</span>
        </span>
      </div>
      <div class="scroll-stack">
        ${skelBox("44%", "62%")}
        ${skelBox("36%", "48%")}
      </div>
    `;
  }

  function buildLeaderboardSkeletonHtml(dict) {
    const widths = [
      { top: true, name: "54%", val: "46px", subL: "118px", subR: "56px" },
      { top: false, name: "50%", val: "42px", subL: "110px", subR: "48px" },
      { top: false, name: "42%", val: "40px", subL: "102px", subR: "52px" },
      { top: false, name: "46%", val: "38px", subL: "106px", subR: "46px" },
    ];
    const rows = widths
      .map((w) => {
        const cls = w.top ? "skel skel-dark" : "skel";
        return `
          <div class="model-leader-row skel-card ${w.top ? "top-one" : ""}" aria-hidden="true">
            <div class="hatched-bar-top">
              <span class="${cls}" style="width:${w.name};height:13px"></span>
              <span class="${cls}" style="width:${w.val};height:13px"></span>
            </div>
            <div class="hatched-track scanning"></div>
            <div class="hatched-bar-sub">
              <span class="${cls}" style="width:${w.subL};height:9px"></span>
              <span class="${cls}" style="width:${w.subR};height:9px"></span>
            </div>
          </div>
        `;
      })
      .join("");
    return `
      <div class="scan-inline-meta">
        <span class="scan-inline-left">
          <span class="scan-dot"></span>
          <span class="scan-inline-text">${escapeHtml(dict.tokensScanning)}</span>
        </span>
        <span class="scan-inline-path">${escapeHtml(getScanPathHint())}</span>
      </div>
      <div class="scroll-stack">${rows}</div>
    `;
  }

  function renderModelsView(view, options = {}) {
    const dict = t();
    const activePid = getActiveProvider(view);
    const meta = getProviderMeta(activePid);
    const pState = getProviderState(view, activePid);
    const snap = pState?.snapshot;
    const poolsCard = $("pools-card");
    const leaderCard = $("leaderboard-card");
    const forceAnim = !!options.forceAnimate;
    const shouldStagger =
      (forceAnim || state.animateNextModels) && !prefersReducedMotion();

    const groups = snap?.groups || [];
    const poolsRenderKey = JSON.stringify([
      state.lang,
      activePid,
      !!pState?.refreshing,
      pState?.detected_path || "",
      pState?.last_error || "",
      snap?.plan || "",
      snap?.fetched_at || "",
      groups,
    ]);

    if (forceAnim || poolsRenderKey !== state.lastPoolsRenderKey) {
      const prevScrollTop =
        poolsCard.dataset.provider === activePid
          ? poolsCard.querySelector(".scroll-stack")?.scrollTop || 0
          : 0;
      state.lastPoolsRenderKey = poolsRenderKey;
      poolsCard.dataset.provider = activePid;

      const balInfo = getMinimaxBalanceInfo(snap);
      if (isProviderNeedsLogin(pState)) {
        const loginDesc =
          state.lang === "zh"
            ? meta.loginHintZh || dict.cliNotLoggedInDesc(meta.name, meta.loginCmd)
            : meta.loginHintEn || dict.cliNotLoggedInDesc(meta.name, meta.loginCmd);
        poolsCard.innerHTML = `
          <div class="card-head">
            <h2 class="card-title">${escapeHtml(dict.poolsCardTitle)}</h2>
            <span class="chip-muted">${escapeHtml(meta.cliName)}</span>
          </div>
          <div class="inline-state-box">
            <span class="gauge-state-title">${escapeHtml(dict.cliNotLoggedInTitle(meta.name))}</span>
            <span>${escapeHtml(loginDesc)}</span>
            <code class="install-cmd" title="${escapeHtml(meta.loginCmd)}">${escapeHtml(meta.loginCmd)}</code>
            <button type="button" class="pill-btn-dark pill-btn-sm" id="btn-models-check" ${pState?.refreshing ? "disabled" : ""}>
              ${escapeHtml(pState?.refreshing ? dict.checkingBtn(meta.cliName) : dict.recheckBtn)}
            </button>
          </div>
        `;
        const btn = $("btn-models-check");
        if (btn) btn.addEventListener("click", () => handleManualRefresh());
      } else if (balInfo || isApiKeyMode(snap) || isTeamNoPersonalQuota(snap) || isLocalTokenOnlyMode(snap)) {
        const isBalance = !!balInfo;
        const isTeam = isTeamNoPersonalQuota(snap);
        const isLocalOnly = isLocalTokenOnlyMode(snap);
        const planLabel = isBalance
          ? dict.apiBalanceChip
          : isLocalOnly
            ? snap?.cli_version
              ? `v${snap.cli_version}`
              : dict.obsidianLocalOnly
            : String(snap?.plan || (isTeam ? "Team" : "API Key")).trim() ||
              (isTeam ? "Team" : "API Key");
        const stateTitle = isBalance
          ? dict.apiBalanceTitle
          : isLocalOnly
            ? dict.localOnlyTitle
            : isTeam
              ? dict.teamPlanTitle
              : /api\s*key/i.test(planLabel)
                ? dict.apiKeyTitle
                : planLabel;
        const stateDesc = isBalance
          ? dict.apiBalanceDesc
          : isLocalOnly
            ? dict.localOnlyDesc
            : isTeam
              ? dict.teamPlanDesc
              : dict.apiKeyDesc;
        const balanceAmountHtml =
          isBalance && balInfo.amount
            ? `<span class="gauge-balance-amount">${escapeHtml(balInfo.amount)}</span>`
            : "";
        poolsCard.innerHTML = `
          <div class="card-head">
            <h2 class="card-title">${escapeHtml(dict.poolsCardTitle)}</h2>
            <span class="chip-muted">${escapeHtml(planLabel)}</span>
          </div>
          <div class="inline-state-box">
            ${balanceAmountHtml}
            <span class="gauge-state-title">${escapeHtml(stateTitle)}</span>
            <span>${escapeHtml(stateDesc)}</span>
          </div>
        `;
      } else if (!groups.length && !pState?.detected_path) {
        const guidance = meta.installCmd
          ? dict.cliNotFoundInstall(meta.name, meta.loginCmd)
          : activePid === "grok"
            ? dict.cliNotFoundGrok
            : activePid === "kimi"
              ? dict.cliNotFoundKimi
              : activePid === "minimax"
                ? dict.cliNotFoundMinimax
                : activePid === "codebuddy"
                  ? dict.cliNotFoundCodebuddy
                  : dict.cliNotFoundAgy;
        poolsCard.innerHTML = `
          <div class="card-head">
            <h2 class="card-title">${escapeHtml(dict.poolsCardTitle)}</h2>
            <span class="chip-muted">${escapeHtml(meta.cliName)}</span>
          </div>
          <div class="inline-state-box">
            <span class="gauge-state-title">${escapeHtml(dict.cliNotFoundTitle(meta.name))}</span>
            <span>${escapeHtml(guidance)}</span>
            ${meta.installCmd ? `<code class="install-cmd">${escapeHtml(meta.installCmd)}</code>` : ""}
            <button type="button" class="pill-btn-dark pill-btn-sm" id="btn-models-settings">${escapeHtml(dict.openSettingsBtn)}</button>
          </div>
        `;
        const btn = $("btn-models-settings");
        if (btn) btn.addEventListener("click", () => switchView("settings"));
      } else if (!groups.length && pState?.refreshing) {
        poolsCard.innerHTML = `
          <div class="card-scan-bar" aria-hidden="true"></div>
          <div class="card-head">
            <h2 class="card-title">${escapeHtml(dict.poolsCardTitle)}</h2>
            <span class="chip-scanning">
              <span class="scan-dot"></span>
              <span>${escapeHtml(dict.checkingShort)}</span>
            </span>
          </div>
          ${buildPoolsSkeletonHtml(dict, meta.cliName)}
        `;
      } else if (!groups.length) {
        poolsCard.innerHTML = `
          <div class="card-head">
            <h2 class="card-title">${escapeHtml(dict.poolsCardTitle)}</h2>
            <span class="chip-muted">${escapeHtml(meta.poolsBadge)}</span>
          </div>
          <div class="inline-state-box">
            <span>${escapeHtml(dict.emptyGaugeDesc(meta.cliName))}</span>
            <button type="button" class="pill-btn-accent" id="btn-models-check">${escapeHtml(dict.checkQuotaBtn)}</button>
          </div>
        `;
        const btn = $("btn-models-check");
        if (btn) btn.addEventListener("click", () => handleManualRefresh());
      } else {
        const staggerCls = shouldStagger ? "stagger-in" : "";
        const boxes = groups
          .map((g, idx) => {
            const modelsList = g.models || [];
            const modelsLine = modelsList.join(" · ");
            const hasWk = !!g.weekly;
            return `
              <div class="pool-box ${staggerCls}" style="--stagger:${idx}">
                <div class="pool-box-head">
                  <span class="pool-box-title">${escapeHtml(g.name)}</span>
                  ${
                    modelsList.length
                      ? `<span class="chip-muted">${escapeHtml(dict.modelsCount(modelsList.length))}</span>`
                      : ""
                  }
                </div>
                ${modelsLine ? `<div class="pool-models-list">${escapeHtml(modelsLine)}</div>` : ""}
                ${renderHatchedQuotaBar(dict.weeklyLabel, g.weekly, idx === 0)}
                ${renderHatchedQuotaBar(dict.fiveHourLabel, g.five_hour, idx === 0 && !hasWk)}
              </div>
            `;
          })
          .join("");

        const planInfo = formatPlanTier(snap?.plan, activePid);
        const planChipHtml = planInfo
          ? `<span class="tag-pill tag-plan ${planInfo.tierClass}" title="${escapeHtml(
              dict.planTooltip(meta.engineBadge, planInfo.raw)
            )}">${planInfo.icon}<span class="tag-text">${escapeHtml(planInfo.label)}</span></span>`
          : "";
        const poolsScanBar = pState?.refreshing
          ? `<div class="card-scan-bar" aria-hidden="true"></div>`
          : "";

        poolsCard.innerHTML = `
          ${poolsScanBar}
          <div class="card-head">
            <h2 class="card-title">${escapeHtml(dict.poolsCardTitle)}</h2>
            <div class="card-head-chips">
              ${planChipHtml}
              <span class="chip-muted">${escapeHtml(meta.poolsBadge)}</span>
            </div>
          </div>
          <div class="scroll-stack">${boxes}</div>
        `;
        const stack = poolsCard.querySelector(".scroll-stack");
        if (stack && prevScrollTop > 0) {
          stack.scrollTop = prevScrollTop;
        }
      }
    }

    // Right card: Top Models Leaderboard
    const rangeData = getActiveRangeData();
    const effectiveSrc = getEffectiveTokenSource();
    const rawModels = rangeData?.models || [];
    const filteredModels =
      effectiveSrc === "all"
        ? rawModels
        : rawModels.filter((m) => String(m.source || "").toLowerCase() === effectiveSrc);
    const models = filteredModels.slice(0, 8);
    const scopeLabel =
      effectiveSrc !== "all"
        ? formatSourceShortTag(effectiveSrc)
        : state.tokenScope === "all"
          ? dict.leaderboardAllScope
          : meta.shortName;

    const leaderContextKey = `${activePid}|${state.tokenScope}|${state.tokenRange}|${effectiveSrc}`;
    const leaderRenderKey = JSON.stringify([
      state.lang,
      leaderContextKey,
      !!state.tokenScanning,
      !!state.tokenReport,
      state.tokenReport?.scanned_at || "",
      models,
    ]);

    if (forceAnim || leaderRenderKey !== state.lastLeaderRenderKey) {
      const prevScrollTop =
        leaderCard.dataset.contextKey === leaderContextKey
          ? leaderCard.querySelector(".scroll-stack")?.scrollTop || 0
          : 0;
      state.lastLeaderRenderKey = leaderRenderKey;
      leaderCard.dataset.contextKey = leaderContextKey;

      if (!models.length && state.tokenScanning && !state.tokenReport) {
        leaderCard.innerHTML = `
          <div class="card-scan-bar" aria-hidden="true"></div>
          <div class="card-head">
            <h2 class="card-title">${escapeHtml(dict.leaderboardTitle)}</h2>
            <span class="chip-scanning">
              <span class="scan-dot"></span>
              <span>${escapeHtml(`${dict.scanningShort} · ${scopeLabel}`)}</span>
            </span>
          </div>
          ${buildLeaderboardSkeletonHtml(dict)}
        `;
      } else if (!models.length) {
        leaderCard.innerHTML = `
          <div class="card-head">
            <h2 class="card-title">${escapeHtml(dict.leaderboardTitle)}</h2>
            <span class="chip-muted">${escapeHtml(dict.leaderboardBadge(getRangeLabel(state.tokenRange), scopeLabel))}</span>
          </div>
          <div class="inline-state-box">
            <span>${escapeHtml(dict.tokensEmpty)}</span>
          </div>
        `;
      } else {
        const maxTok = Math.max(...models.map((m) => m.totals?.total_tokens || 0), 1);
        const showSourceTag = state.tokenScope === "all" || activePid === "antigravity";
        const fadeClass = state.justHydratedTokens ? "data-fade-in" : "";
        const staggerCls = shouldStagger ? "stagger-in" : "";
        const rows = models
          .map((m, idx) => {
            const mt = m.totals || {};
            const pct = Math.max(4, ((mt.total_tokens || 0) / maxTok) * 100);
            const isTop = idx === 0;
            const srcTag = showSourceTag && m.source
              ? `<span class="model-src-tag">${escapeHtml(formatSourceShortTag(m.source))}</span>`
              : "";
            const hitPct = computeCacheHitRate(mt);
            const hitPart =
              hitPct != null
                ? ` · ${dict.leaderboardHitRate(formatCacheHitPct(hitPct))}`
                : "";
            return `
              <div class="model-leader-row ${staggerCls} ${isTop ? "top-one" : ""}" style="--stagger:${idx}" ${isTop ? 'data-spotlight="dark"' : ""}>
                <div class="hatched-bar-top">
                  <div class="model-name-wrap">
                    <span class="model-name-mono">${escapeHtml(m.model)}</span>
                    ${srcTag}
                  </div>
                  <span class="hatched-bar-val">${escapeHtml(formatTokens(mt.total_tokens))}</span>
                </div>
                <div class="hatched-track">
                  <div class="hatched-fill ${isTop ? "accent" : ""}" style="width:${pct.toFixed(1)}%"></div>
                </div>
                <div class="hatched-bar-sub">
                  <span>${escapeHtml(dict.tokInput)} ${escapeHtml(formatTokens(mt.input_tokens))} · ${escapeHtml(dict.tokCache)} ${escapeHtml(formatTokens(mt.cached_input_tokens))}${escapeHtml(hitPart)}</span>
                  <span>${escapeHtml(dict.turnsCount(mt.turns || 0))}</span>
                </div>
              </div>
            `;
          })
          .join("");

        const leaderScanBar = state.tokenScanning
          ? `<div class="card-scan-bar" aria-hidden="true"></div>`
          : "";
        const leaderHeadRight = state.tokenScanning
          ? `<span class="chip-scanning"><span class="scan-dot"></span><span>${escapeHtml(dict.updatingShort)}</span></span>`
          : `<span class="chip-muted">${escapeHtml(dict.leaderboardBadge(getRangeLabel(state.tokenRange), scopeLabel))}</span>`;

        leaderCard.innerHTML = `
          ${leaderScanBar}
          <div class="card-head">
            <h2 class="card-title">${escapeHtml(dict.leaderboardTitle)}</h2>
            ${leaderHeadRight}
          </div>
          <div class="scroll-stack ${fadeClass}">${rows}</div>
        `;
        const stack = leaderCard.querySelector(".scroll-stack");
        if (stack && prevScrollTop > 0) {
          stack.scrollTop = prevScrollTop;
        }
      }
    }

    if (state.activeView === "models") {
      state.animateNextModels = false;
    }
  }

  function renderSettings(view) {
    if (!view) return;
    const dict = t();
    const s = view.settings || {};

    const langPref = s.language || "auto";
    $("badge-language").textContent =
      langPref === "auto" ? dict.settingsLanguageAuto : dict.settingsLanguageManual;

    document.querySelectorAll("#language-segmented .seg-item").forEach((btn) => {
      const active = btn.dataset.lang === langPref;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    syncThemeControls();

    const mode = s.refresh_mode || "random";
    const tier = s.random_refresh_tier || "balanced";
    const fixedMins = Number(s.refresh_interval_minutes || 30);
    const tierMeta = getRandomTierMeta(tier);

    document.querySelectorAll("#refresh-mode-segmented .seg-item").forEach((btn) => {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    $("random-tier-segmented").classList.toggle("hidden", mode !== "random");
    $("interval-segmented").classList.toggle("hidden", mode !== "fixed");

    document.querySelectorAll("#random-tier-segmented .seg-item").forEach((btn) => {
      const active = btn.dataset.tier === tier;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    document.querySelectorAll("#interval-segmented .seg-item").forEach((btn) => {
      const val = Number(btn.dataset.interval);
      const active = val === fixedMins;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    if (mode === "manual") {
      $("badge-refresh").textContent = dict.badgeRefreshManual;
      $("help-refresh").innerHTML = dict.helpRefreshManualHtml;
    } else if (mode === "fixed") {
      $("badge-refresh").textContent = dict.badgeRefreshFixed;
      $("help-refresh").innerHTML = dict.helpRefreshFixedHtml(fixedMins);
    } else {
      $("badge-refresh").textContent = dict.badgeRefreshRandom;
      $("help-refresh").innerHTML = dict.helpRefreshRandomHtml(
        escapeHtml(dict[tierMeta.labelKey]),
        tierMeta.base,
        tierMeta.idleMax
      );
    }

    const showQuota = s.show_tray_title !== false;
    const showTokens = !!s.show_tray_tokens;
    const trayMode =
      showQuota && showTokens
        ? "both"
        : showQuota
          ? "quota"
          : showTokens
            ? "tokens"
            : "off";
    const trayProv = s.tray_provider || "active";
    const traySrcLabel =
      trayProv === "active"
        ? dict.trayProviderFollows
        : getProviderMeta(trayProv).shortName;

    const trayBadge = $("badge-tray-display");
    if (trayMode === "both") {
      trayBadge.textContent = dict.trayBadgeBoth(traySrcLabel);
      trayBadge.className = "chip-accent";
    } else if (trayMode === "tokens") {
      trayBadge.textContent = dict.trayBadgeTokens;
      trayBadge.className = "chip-accent";
    } else if (trayMode === "quota") {
      trayBadge.textContent = dict.trayBadgeQuota(traySrcLabel);
      trayBadge.className = "chip-muted";
    } else {
      trayBadge.textContent = dict.trayBadgeOff;
      trayBadge.className = "chip-muted";
    }

    document.querySelectorAll("#tray-display-segmented .seg-item").forEach((btn) => {
      const active = btn.dataset.trayMode === trayMode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    const hiddenProvs = getHiddenProviders(view);
    const visibleProvs = getVisibleProviders(view);

    $("tray-provider-segmented").classList.toggle("hidden", !showQuota);
    document.querySelectorAll("#tray-provider-segmented .seg-item").forEach((btn) => {
      const tp = btn.dataset.trayProvider;
      const isHiddenProv = tp !== "active" && hiddenProvs.includes(tp);
      btn.classList.toggle("hidden", isHiddenProv);
      const active = tp === trayProv;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    $("help-tray-display").textContent =
      trayMode === "off"
        ? dict.trayHelpOff
        : showTokens
          ? dict.trayHelpTokens
          : dict.trayHelpQuota;

    // Visible CLI providers chips + quick hide uninstalled button
    document.querySelectorAll("#provider-vis-chips .prov-vis-chip").forEach((btn) => {
      const pid = btn.dataset.visProvider;
      const isVisible = !hiddenProvs.includes(pid);
      btn.classList.toggle("active", isVisible);
      btn.setAttribute("aria-pressed", String(isVisible));
      btn.disabled = isVisible && visibleProvs.length <= 1;
    });

    const uninstalledVisible = visibleProvs.filter(
      (pid) => !getProviderState(view, pid)?.detected_path
    );
    const hideUninstBtn = $("btn-hide-uninstalled");
    if (hideUninstBtn) {
      if (uninstalledVisible.length > 0 && visibleProvs.length > uninstalledVisible.length) {
        hideUninstBtn.textContent = dict.hideUninstalledBtn;
        hideUninstBtn.dataset.action = "hide-uninstalled";
        hideUninstBtn.disabled = false;
      } else if (hiddenProvs.length > 0) {
        hideUninstBtn.textContent = dict.showAllProvidersBtn;
        hideUninstBtn.dataset.action = "show-all";
        hideUninstBtn.disabled = false;
      } else {
        hideUninstBtn.textContent = dict.hideUninstalledBtn;
        hideUninstBtn.dataset.action = "hide-uninstalled";
        hideUninstBtn.disabled = true;
      }
    }

    renderUpdateSection(view);

    $("opt-mask-account").checked = !!s.mask_account;

    const alertEnabled = s.low_quota_alert_enabled !== false;
    const activeThresholds =
      Array.isArray(s.alert_thresholds) && s.alert_thresholds.length
        ? s.alert_thresholds.map(Number)
        : [10, 5];
    $("opt-alert-enabled").checked = alertEnabled;
    $("alert-controls-row").classList.toggle("disabled", !alertEnabled);
    const badgeEl = $("badge-alert");
    badgeEl.textContent = alertEnabled
      ? dict.alertBadgeOn(activeThresholds)
      : dict.alertBadgeOff;
    badgeEl.className = alertEnabled ? "chip-accent" : "chip-muted";

    document.querySelectorAll("#alert-thresholds .threshold-chip").forEach((btn) => {
      const th = Number(btn.dataset.threshold);
      const active = activeThresholds.includes(th);
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
      btn.disabled = !alertEnabled;
    });

    PROVIDERS.forEach((pid) => {
      const meta = getProviderMeta(pid);
      const pState = getProviderState(view, pid);
      const input = $(meta.inputId);
      const dot = $(meta.dotId);
      const statusEl = $(meta.statusId);

      if (
        input &&
        document.activeElement !== input &&
        !state.dirtyPathInputs.has(meta.inputId)
      ) {
        input.value = s[meta.customPathKey] || "";
      }
      if (dot) {
        dot.className = "prov-dot";
        dot.classList.add(pState?.detected_path ? "detected" : "missing");
      }
      if (statusEl) {
        if (pState?.detected_path) {
          statusEl.textContent = pState.detected_path;
          statusEl.title = pState.detected_path;
          statusEl.classList.add("found");
        } else {
          statusEl.textContent = dict.cliNotDetected;
          statusEl.title = "";
          statusEl.classList.remove("found");
        }
      }
    });
  }

  const TOAST_DURATION_MS = 6500;
  const MAX_VISIBLE_TOASTS = 3;

  function dismissToast(el) {
    if (!el || el.dataset.dismissed === "1") return;
    el.dataset.dismissed = "1";
    if (el._dismissTimer) {
      clearTimeout(el._dismissTimer);
      el._dismissTimer = null;
    }
    el.classList.add("leaving");
    setTimeout(() => {
      el.remove();
    }, 190);
  }

  function pushQuotaToast(item, isTest) {
    const stack = $("toast-stack");
    if (!stack || !item) return;

    while (stack.children.length >= MAX_VISIBLE_TOASTS) {
      dismissToast(stack.firstElementChild);
      if (stack.children.length >= MAX_VISIBLE_TOASTS) {
        stack.firstElementChild.remove();
      }
    }

    const dict = t();
    const isCritical = item.severity === "critical";
    const title = isCritical
      ? dict.toastCriticalTitle(item.threshold_percent)
      : dict.toastWarningTitle(item.threshold_percent);
    const winLabel =
      item.window === "weekly" ? dict.toastWindowWeekly : dict.toastWindow5h;
    const groupLabel = item.group_short_name || item.group_name || "";
    const subParts = [];
    if (item.provider && PROVIDERS.includes(item.provider)) {
      const provName = getProviderMeta(item.provider).name;
      if (!groupLabel.toLowerCase().includes(provName.toLowerCase())) {
        subParts.push(provName);
      }
    }
    if (groupLabel) {
      subParts.push(groupLabel);
    }
    subParts.push(winLabel);
    if (item.resets_in) {
      subParts.push(dict.resetsIn(item.resets_in));
    }

    const el = document.createElement("div");
    el.className = `toast-item ${isCritical ? "severity-critical" : "severity-warning"}`;
    el.setAttribute("role", "status");
    el.style.setProperty("--toast-duration", `${TOAST_DURATION_MS}ms`);

    const iconSvg = isCritical
      ? `<svg viewBox="0 0 16 16" width="15" height="15" fill="none"><path d="M8 2.2 14 13H2L8 2.2Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.2v3.1M8 11.1v.3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`
      : `<svg viewBox="0 0 16 16" width="15" height="15" fill="none"><circle cx="8" cy="8" r="5.8" stroke="currentColor" stroke-width="1.5"/><path d="M8 4.9v3.4M8 10.6v.3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

    const testTag = isTest
      ? `<span class="toast-test-tag">${escapeHtml(dict.toastTestTag)}</span>`
      : "";

    el.innerHTML = `
      <span class="toast-icon" aria-hidden="true">${iconSvg}</span>
      <div class="toast-body">
        <div class="toast-top-row">
          <span class="toast-title">${escapeHtml(title)}</span>
          <span class="toast-pct-pill">${escapeHtml(formatCompactPct(item.remaining_percent))}</span>
          ${testTag}
        </div>
        <span class="toast-sub">${escapeHtml(subParts.join(" · "))}</span>
      </div>
      <button type="button" class="toast-close" title="${escapeHtml(dict.toastCloseTitle)}" aria-label="${escapeHtml(dict.toastCloseTitle)}">
        <svg viewBox="0 0 16 16" width="11" height="11" fill="none">
          <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
        </svg>
      </button>
      <div class="toast-progress"></div>
    `;

    let remainingMs = TOAST_DURATION_MS;
    let startedAt = Date.now();

    const startTimer = () => {
      if (el.dataset.dismissed === "1") return;
      if (el._dismissTimer) {
        clearTimeout(el._dismissTimer);
        el._dismissTimer = null;
      }
      startedAt = Date.now();
      el._dismissTimer = setTimeout(() => dismissToast(el), remainingMs);
    };
    const pauseTimer = () => {
      if (el._dismissTimer) {
        clearTimeout(el._dismissTimer);
        el._dismissTimer = null;
        remainingMs = Math.max(400, remainingMs - (Date.now() - startedAt));
      }
    };

    el.addEventListener("mouseenter", pauseTimer);
    el.addEventListener("mouseleave", startTimer);

    const closeBtn = el.querySelector(".toast-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        dismissToast(el);
      });
    }

    el.addEventListener("click", () => {
      dismissToast(el);
      if (!isTest) {
        if (item.provider && PROVIDERS.includes(item.provider)) {
          handleSelectProvider(item.provider);
        }
        switchView("models");
      }
    });

    stack.appendChild(el);
    if (!el.matches(":hover")) {
      startTimer();
    }
  }

  function showQuotaAlerts(payload) {
    if (!payload || !Array.isArray(payload.items) || !payload.items.length) return;
    payload.items.slice(0, MAX_VISIBLE_TOASTS).forEach((item, idx) => {
      setTimeout(() => pushQuotaToast(item, !!payload.is_test), idx * 90);
    });
  }

  function renderStatusbar(view) {
    const dict = t();
    const activePid = getActiveProvider(view);
    const meta = getProviderMeta(activePid);
    const pState = getProviderState(view, activePid);
    const refreshingCount = view?.providers
      ? PROVIDERS.filter((pid) => !!view.providers[pid]?.refreshing).length
      : view?.refreshing
        ? 1
        : 0;

    const cooldownDeadline = state.cooldownDeadlines.get(activePid) || 0;
    const activeCooldownSecs =
      cooldownDeadline > Date.now()
        ? Math.ceil((cooldownDeadline - Date.now()) / 1000)
        : 0;

    if (state.activeView === "share") {
      const isMac = /mac/i.test(navigator.platform || navigator.userAgent || "");
      const shortcut = isMac ? "⌘⇧C" : "Ctrl+Shift+C";
      const prog = state.heatmapScanProgress;
      const done = prog ? Number(prog.completed) || 0 : 0;
      const total = prog ? Number(prog.total) || PROVIDERS.length : PROVIDERS.length;
      const provName = prog?.provider ? formatShareProviderLabel(prog.provider) : "";
      if (state.shareStatusFlash) {
        $("status-text").textContent = state.shareStatusFlash;
      } else if (state.heatmapScanning && !state.heatmapReport) {
        $("status-text").textContent = prog
          ? dict.shareScanningStatus(done, total, provName)
          : dict.shareScanning;
      } else if (state.heatmapScanning && state.heatmapReport) {
        $("status-text").textContent = prog
          ? dict.shareUpdatingProgress(done, total)
          : dict.shareUpdatingChip;
      } else {
        $("status-text").textContent = dict.shareStatusHint(shortcut);
      }
      const updatedIso = state.heatmapReport?.scanned_at || state.tokenReport?.scanned_at;
      const updatedEl = $("updated-time");
      updatedEl.textContent = updatedIso
        ? dict.updatedPrefix(formatRelativeTime(updatedIso))
        : dict.notChecked;
      updatedEl.classList.remove("is-stale");
      updatedEl.title = "";
      return;
    }

    if (refreshingCount > 1) {
      $("status-text").textContent = dict.statusRefreshingAll;
    } else if (pState?.refreshing) {
      $("status-text").textContent = dict.statusRefreshing(meta.cliName);
    } else if (state.tokenScanning) {
      $("status-text").textContent = dict.statusScanning;
    } else if (activeCooldownSecs > 0) {
      $("status-text").textContent = dict.statusCooldown(activeCooldownSecs);
    } else {
      const mode = view?.settings?.refresh_mode || "random";
      const nextStr = formatNextRefresh(view?.next_refresh_at);
      if (mode === "manual") {
        $("status-text").textContent = dict.statusManual;
      } else if (mode === "fixed") {
        const mins = view?.settings?.refresh_interval_minutes || 30;
        $("status-text").textContent = dict.statusFixed(mins, nextStr);
      } else {
        const tier = view?.settings?.random_refresh_tier || "balanced";
        const tierMeta = getRandomTierMeta(tier);
        const level = Number(view?.refresh_gradient_level || 0);
        $("status-text").textContent = dict.statusRandom(
          dict[tierMeta.labelKey],
          level,
          nextStr
        );
      }
    }

    const updatedIso = pState?.snapshot?.fetched_at || state.tokenReport?.scanned_at;
    const isStaleCached = Boolean(
      pState?.snapshot &&
        pState?.last_error &&
        !pState?.refreshing &&
        !isProviderNeedsLogin(pState)
    );
    const updatedEl = $("updated-time");
    const baseUpdated = updatedIso
      ? dict.updatedPrefix(formatRelativeTime(updatedIso))
      : dict.notChecked;
    if (isStaleCached) {
      updatedEl.textContent = `${baseUpdated} · ${dict.staleFailedTag}`;
      updatedEl.classList.add("is-stale");
      updatedEl.title = String(pState.last_error || "");
    } else {
      updatedEl.textContent = baseUpdated;
      updatedEl.classList.remove("is-stale");
      updatedEl.title = "";
    }
  }

  function pruneDismissedErrors(view) {
    if (!state.dismissedErrors.size) return;
    if (!state.uiError || state.dismissedErrors.get("ui") !== state.uiError) {
      state.dismissedErrors.delete("ui");
    }
    if (!state.heatmapError || state.dismissedErrors.get("heatmap") !== state.heatmapError) {
      state.dismissedErrors.delete("heatmap");
    }
    if (!state.tokenError || state.dismissedErrors.get("token") !== state.tokenError) {
      state.dismissedErrors.delete("token");
    }
    for (const pid of PROVIDERS) {
      const key = `provider:${pid}`;
      const pErr = view ? getProviderState(view, pid)?.last_error || null : null;
      if (!pErr || state.dismissedErrors.get(key) !== pErr) {
        state.dismissedErrors.delete(key);
      }
    }
  }

  function resolveBannerError(view) {
    pruneDismissedErrors(view);
    const curView = state.activeView;
    const candidates = [];

    if (state.uiError) {
      candidates.push({
        key: "ui",
        source: "ui",
        message: String(state.uiError),
        canRetry: false,
      });
    }

    if (curView === "share") {
      if (state.heatmapError) {
        candidates.push({
          key: "heatmap",
          source: "heatmap",
          message: String(state.heatmapError),
          canRetry: true,
        });
      }
    } else if (curView === "overview" || curView === "models") {
      const activePid = getActiveProvider(view);
      const pState = getProviderState(view, activePid);
      const snap = pState?.snapshot;
      const primary = getPrimaryGroup(snap, activePid);
      const hasModeCard = Boolean(
        isMinimaxBalanceMode(snap) ||
          isApiKeyMode(snap) ||
          isTeamNoPersonalQuota(snap) ||
          isLocalTokenOnlyMode(snap)
      );
      const suppressProviderError =
        isProviderNeedsLogin(pState) ||
        (!primary && !hasModeCard && !pState?.detected_path);

      if (pState?.last_error && !suppressProviderError) {
        candidates.push({
          key: `provider:${activePid}`,
          source: "provider",
          message: String(pState.last_error),
          canRetry: true,
        });
      }
      if (state.tokenError) {
        candidates.push({
          key: "token",
          source: "token",
          message: String(state.tokenError),
          canRetry: true,
        });
      }
    }

    for (const entry of candidates) {
      if (state.dismissedErrors.get(entry.key) === entry.message) continue;
      return entry;
    }
    return null;
  }

  function syncChromeStatus(view) {
    const pState = getActiveProviderState(view);
    const activeErr = resolveBannerError(view);
    state.activeErrorEntry = activeErr;
    const banner = $("error-banner");
    const errText = $("error-text");
    const retryBtn = $("btn-error-retry");
    if (activeErr) {
      errText.textContent = activeErr.message;
      errText.title = activeErr.message;
      if (retryBtn) {
        retryBtn.classList.toggle("hidden", !activeErr.canRetry);
      }
      banner.classList.remove("hidden");
    } else {
      errText.textContent = "";
      errText.title = "";
      banner.classList.add("hidden");
    }
    $("btn-refresh").classList.toggle(
      "spinning",
      !!(pState?.refreshing || state.showTokenLoading)
    );
  }

  function renderTokenSections() {
    if (!state.view) return;
    syncChromeStatus(state.view);
    renderHeroRibbon(state.view);
    renderAnalyticsCard();
    renderModelsView(state.view);
    renderStatusbar(state.view);
    state.justHydratedTokens = false;
  }

  function computeQuotaRenderKey(view) {
    const activePid = getActiveProvider(view);
    const pState = getProviderState(view, activePid);
    const visibleProvs = getVisibleProviders(view);
    const hiddenKey = getHiddenProviders(view).join(",");
    const detectedCount = visibleProvs.filter(
      (pid) => !!getProviderState(view, pid)?.detected_path
    ).length;
    return JSON.stringify([
      state.lang,
      activePid,
      state.gaugeWindow,
      hiddenKey,
      detectedCount,
      !!pState?.refreshing,
      pState?.detected_path || "",
      pState?.last_error || "",
      pState?.snapshot?.fetched_at || "",
      pState?.snapshot?.plan || "",
      pState?.snapshot?.groups || null,
    ]);
  }

  function overlayPendingSettings(view) {
    if (!view || !state.pendingSettingsPatch.size) return view;
    const mergedSettings = { ...(view.settings || {}) };
    for (const [key, entry] of state.pendingSettingsPatch.entries()) {
      mergedSettings[key] = entry.value;
    }
    return {
      ...view,
      settings: mergedSettings,
    };
  }

  function syncCooldownTimers(view) {
    const now = Date.now();
    let soonestExpiry = 0;
    for (const pid of PROVIDERS) {
      const pState = getProviderState(view, pid);
      const secs = Number(pState?.cooldown_remaining_secs || 0);
      if (secs > 0) {
        const deadline = now + secs * 1000;
        state.cooldownDeadlines.set(pid, deadline);
        if (!soonestExpiry || deadline < soonestExpiry) {
          soonestExpiry = deadline;
        }
      } else {
        state.cooldownDeadlines.delete(pid);
      }
    }
    if (state.cooldownClearTimer) {
      clearTimeout(state.cooldownClearTimer);
      state.cooldownClearTimer = null;
    }
    if (soonestExpiry > now) {
      state.cooldownClearTimer = setTimeout(() => {
        state.cooldownClearTimer = null;
        if (state.view) renderStatusbar(state.view);
      }, soonestExpiry - now + 150);
    }
  }

  function renderAll(rawView) {
    const view = overlayPendingSettings(rawView);
    const prevActive = state.view ? getActiveProvider(state.view) : null;
    state.view = view;
    syncCooldownTimers(view);
    const activePid = getActiveProvider(view);
    const providerSwitched = !!(prevActive && prevActive !== activePid);
    const prevLang = state.lang;
    const prevResolvedTheme = state.resolvedTheme;
    state.lang = resolveLanguage(view);
    state.pinned = !!view?.settings?.pinned;
    applyAppTheme(
      normalizeAppThemePref(view?.settings?.theme || state.themePref),
      resolveAppTheme(view),
      { skipChartRerender: true, skipShareRerender: true }
    );
    applyStaticStrings();

    // Hydrate cached scoped token report BEFORE rendering so returning providers show instantly
    const shouldRescanTokens = providerSwitched && state.tokenScope === "current";
    if (shouldRescanTokens) {
      state.animateNextBars = true;
    }
    if (providerSwitched) {
      state.animateNextModels = true;
    }
    if (shouldRescanTokens) {
      state.tokenSource = "all";
      state.selectedBarIdx = null;
      const memCached = state.tokenCache.get(activePid) || null;
      state.tokenReport = memCached;
      state.tokenScanning = true;
      state.showTokenLoading = !memCached;
      state.tokenSkeletonShownAt = memCached ? 0 : Date.now();
    }

    renderProviderRibbon(view, providerSwitched);
    syncPillNavThumb();
    syncChromeStatus(view);
    $("btn-pin").classList.toggle("active", state.pinned);
    $("btn-pin").setAttribute("aria-pressed", String(state.pinned));
    const accountBtn = $("tag-account");
    if (accountBtn) {
      accountBtn.classList.toggle("masked", !!view?.settings?.mask_account);
    }

    renderHeroRibbon(view);

    const quotaKey = computeQuotaRenderKey(view);
    if (quotaKey !== state.lastQuotaKey) {
      state.lastQuotaKey = quotaKey;
      renderGaugeCard(view);
      renderObsidianCard(view);
    }

    if (
      prevLang !== state.lang ||
      providerSwitched ||
      prevResolvedTheme !== state.resolvedTheme ||
      !$("analytics-card").childElementCount
    ) {
      if (prevResolvedTheme !== state.resolvedTheme && !providerSwitched) {
        state.animateNextBars = false;
      }
      renderAnalyticsCard();
    }
    if (prevLang !== state.lang && state.activeView === "overview") {
      syncOverviewThumbs(true);
    }
    if (state.activeView === "share") {
      renderShareView(prevLang !== state.lang);
    }
    renderModelsView(view);
    renderSettings(view);
    renderStatusbar(view);

    if (shouldRescanTokens) {
      scanLocalTokens(activePid, {
        skipInitialRender: true,
        immediateSkeleton: !state.tokenReport,
      });
    }
  }

  function renderUpdateSection(view = state.view) {
    const dict = t();
    const s = view?.settings || {};
    const u = state.updateStatus;

    const curVer = u?.current_version || "0.1.9";
    const versionBadge = $("badge-update-version");
    const hasAvailableVersion = !!u?.available_version;
    const hasUpdate =
      hasAvailableVersion &&
      (u?.status === "available" || u?.status === "error");
    const isBusy =
      u?.status === "checking" ||
      u?.status === "downloading" ||
      u?.status === "installing";

    if (versionBadge) {
      if (
        hasAvailableVersion &&
        (u?.status === "available" ||
          u?.status === "downloading" ||
          u?.status === "installing" ||
          u?.status === "error")
      ) {
        versionBadge.textContent = `v${curVer} → v${u.available_version}`;
        versionBadge.className = "chip-accent";
      } else {
        versionBadge.textContent = `v${curVer}`;
        versionBadge.className = "chip-muted";
      }
    }

    const sidebarDot = $("settings-update-dot");
    if (sidebarDot) {
      sidebarDot.classList.toggle("hidden", !(hasUpdate && !u?.skipped));
    }

    const autoSwitch = $("opt-auto-updates");
    if (autoSwitch) {
      autoSwitch.checked = s.auto_check_updates !== false;
    }

    const statusEl = $("update-status-text");
    if (statusEl) {
      statusEl.classList.remove("has-update", "is-error");
      statusEl.title = "";
      if (!u || u.status === "idle") {
        statusEl.textContent = dict.updateStatusIdle;
      } else if (u.status === "checking") {
        statusEl.textContent = dict.updateStatusChecking;
      } else if (u.status === "up_to_date") {
        statusEl.textContent = dict.updateStatusUpToDate(curVer);
      } else if (u.status === "available") {
        statusEl.classList.add("has-update");
        statusEl.textContent = u.can_auto_install
          ? dict.updateStatusAvailable(u.available_version)
          : dict.updateStatusManualOnly(u.available_version);
      } else if (u.status === "downloading") {
        statusEl.classList.add("has-update");
        statusEl.textContent = dict.updateStatusDownloading;
      } else if (u.status === "installing") {
        statusEl.classList.add("has-update");
        statusEl.textContent = dict.updateStatusInstalling;
      } else if (u.status === "error") {
        statusEl.classList.add("is-error");
        statusEl.textContent = dict.updateStatusError(u.last_error || "unknown");
        statusEl.title = u.last_error || "";
      }
    }

    const checkBtn = $("btn-check-update");
    const installBtn = $("btn-install-update");
    const releaseBtn = $("btn-open-release");
    const showInstall =
      (hasAvailableVersion &&
        u?.can_auto_install !== false &&
        (u?.status === "available" || u?.status === "error")) ||
      u?.status === "downloading" ||
      u?.status === "installing";
    if (checkBtn) {
      checkBtn.disabled = isBusy;
      checkBtn.textContent =
        u?.status === "checking" ? dict.updateCheckingBtn : dict.updateCheckBtn;
      checkBtn.classList.toggle("hidden", showInstall);
    }
    if (installBtn) {
      installBtn.classList.toggle("hidden", !showInstall);
      installBtn.disabled = isBusy;
      installBtn.textContent =
        u?.status === "downloading" || u?.status === "installing"
          ? dict.updateDownloadingBtn
          : u?.status === "error"
            ? dict.updateRetryInstallBtn(u?.available_version || "")
            : dict.updateInstallBtn(u?.available_version || "");
    }
    if (releaseBtn) {
      const showRelease =
        (hasAvailableVersion && u?.can_auto_install === false) ||
        u?.status === "error";
      releaseBtn.classList.toggle("hidden", !showRelease);
    }

    const progressWrap = $("update-progress-wrap");
    const progressFill = $("update-progress-fill");
    const progressLabel = $("update-progress-label");
    if (progressWrap && progressFill && progressLabel) {
      const showProgress =
        u?.status === "downloading" || u?.status === "installing";
      progressWrap.classList.toggle("hidden", !showProgress);
      if (showProgress) {
        let pct = 0;
        if (u.status === "installing") {
          pct = 100;
        } else if (u.total_bytes && u.total_bytes > 0) {
          pct = Math.min(100, Math.round((u.downloaded_bytes / u.total_bytes) * 100));
        }
        progressFill.style.width = `${pct}%`;
        progressLabel.textContent = `${pct}%`;
      }
    }

    const proxyMode = s.update_proxy_mode || "system";
    document.querySelectorAll("#update-proxy-segmented .seg-item").forEach((btn) => {
      const active = btn.dataset.proxyMode === proxyMode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    const customRow = $("update-custom-proxy-row");
    const customInput = $("opt-update-proxy");
    if (customRow) {
      customRow.classList.toggle("hidden", proxyMode !== "custom");
    }
    if (
      customInput &&
      document.activeElement !== customInput &&
      !state.dirtyUpdateProxy
    ) {
      customInput.value = s.update_custom_proxy || "";
    }

    const helpEl = $("help-updates");
    if (helpEl) {
      if (proxyMode === "custom") {
        helpEl.textContent = dict.updateHelpCustom;
      } else if (proxyMode === "direct") {
        helpEl.textContent = dict.updateHelpDirect;
      } else {
        helpEl.textContent = dict.updateHelpSystem(u?.detected_system_proxy || null);
      }
    }
  }

  function syncShareThumbs(immediate = false) {
    const view = $("view-share");
    if (!view || view.classList.contains("hidden")) return;

    const scopeSeg = $("share-scope-seg");
    if (scopeSeg) {
      const activeScopeBtn = scopeSeg.querySelector(".share-seg-btn.active");
      syncHorizontalThumb(
        scopeSeg,
        activeScopeBtn,
        $("share-scope-thumb"),
        null,
        immediate || !state.shareScopeThumbInitialized
      );
      if (activeScopeBtn) state.shareScopeThumbInitialized = true;
    }

    const rangeSeg = $("share-range-seg");
    if (rangeSeg) {
      const activeRangeBtn = rangeSeg.querySelector(".share-seg-btn.active");
      syncHorizontalThumb(
        rangeSeg,
        activeRangeBtn,
        $("share-range-thumb"),
        null,
        immediate || !state.shareRangeThumbInitialized
      );
      if (activeRangeBtn) state.shareRangeThumbInitialized = true;
    }
  }

  function setShareStatusFlash(message, durationMs = 2400) {
    state.shareStatusFlash = message;
    if (state.shareStatusTimer) {
      clearTimeout(state.shareStatusTimer);
    }
    if (state.view) renderStatusbar(state.view);
    state.shareStatusTimer = setTimeout(() => {
      state.shareStatusFlash = null;
      state.shareStatusTimer = null;
      if (state.view) renderStatusbar(state.view);
    }, durationMs);
  }

  function formatShareProviderLabel(pid) {
    const p = String(pid || "").toLowerCase();
    if (PROVIDER_META[p]) return PROVIDER_META[p].shortName || PROVIDER_META[p].name;
    return p;
  }

  function unwrapCachedHeatmap(payload) {
    if (!payload) return null;
    if (payload.report && typeof payload.report === "object") {
      return { report: payload.report, stale: Boolean(payload.stale) };
    }
    if (Array.isArray(payload.daily)) {
      return { report: payload, stale: false };
    }
    return null;
  }

  function isShareInitialScan() {
    return Boolean(state.heatmapScanning && !state.heatmapReport);
  }

  function syncShareActionButtons() {
    const dict = t();
    const initialScan = isShareInitialScan();
    const disabled = initialScan || state.shareExportBusy;
    const copyBtn = $("btn-share-copy");
    const copyLbl = $("btn-share-copy-label");
    const saveBtn = $("btn-share-save");

    if (copyBtn) {
      copyBtn.disabled = disabled;
      copyBtn.classList.toggle("is-scanning", initialScan);
      if (copyLbl && !copyBtn.classList.contains("copied")) {
        copyLbl.textContent = initialScan ? dict.shareScanningBtn : dict.shareCopy;
      }
    }
    if (saveBtn) {
      saveBtn.disabled = disabled;
    }
  }

  function syncShareOverlays() {
    const dict = t();
    const stage = $("share-stage");
    if (stage) {
      stage.dataset.cardTheme = state.shareTheme;
    }

    const initialScan = isShareInitialScan();
    const swrUpdating = Boolean(state.heatmapScanning && state.heatmapReport);
    const prog = state.heatmapScanProgress;
    const total = Math.max(1, Number(prog?.total) || PROVIDERS.length);
    const done = Math.max(0, Math.min(total, Number(prog?.completed) || 0));
    const provName = prog?.provider ? formatShareProviderLabel(prog.provider) : "";

    const scanOverlay = $("share-scan-overlay");
    const scanTitle = $("share-scan-title");
    const scanCount = $("share-scan-count");
    const scanFill = $("share-scan-fill");
    if (scanOverlay) {
      scanOverlay.classList.toggle("hidden", !initialScan);
    }
    if (initialScan) {
      if (scanTitle) {
        scanTitle.textContent = provName
          ? dict.shareScanningProviderReady(provName)
          : dict.shareScanningTitle;
      }
      if (scanCount) {
        scanCount.textContent = `${done}/${total}`;
      }
      if (scanFill) {
        const pct = done > 0 ? Math.max(12, Math.round((done / total) * 100)) : 10;
        scanFill.style.width = `${pct}%`;
      }
    }

    const swrBar = $("share-swr-bar");
    const swrChip = $("share-swr-chip");
    const swrLabel = $("share-swr-label");
    if (swrBar) swrBar.classList.toggle("hidden", !swrUpdating);
    if (swrChip) swrChip.classList.toggle("hidden", !swrUpdating);
    if (swrUpdating && swrLabel) {
      swrLabel.textContent = prog && done > 0
        ? dict.shareUpdatingProgress(done, total)
        : dict.shareUpdatingChip;
    }

    syncShareActionButtons();
  }

  function stopShareAnimLoop() {
    if (state.shareAnimRaf !== null) {
      cancelAnimationFrame(state.shareAnimRaf);
      state.shareAnimRaf = null;
    }
  }

  function drawShareCanvasFrame(nowMs = performance.now()) {
    const canvas = $("share-canvas");
    if (!canvas || !window.VibeBarShareCard) return;

    const initialScan = isShareInitialScan();
    let scanPhase = null;
    let revealProgress = 1;

    if (initialScan) {
      if (!state.shareAnimStartMs) state.shareAnimStartMs = nowMs;
      scanPhase = prefersReducedMotion()
        ? 0.35
        : (nowMs - state.shareAnimStartMs) / 1000;
    } else if (state.shareRevealStartMs !== null) {
      const p = (nowMs - state.shareRevealStartMs) / SHARE_REVEAL_MS;
      if (p >= 1 || prefersReducedMotion()) {
        state.shareRevealStartMs = null;
        revealProgress = 1;
      } else {
        revealProgress = Math.max(0, p);
      }
    }

    window.VibeBarShareCard.drawCard(canvas, {
      report: state.heatmapReport,
      scope: state.shareScope,
      range: state.shareRange,
      theme: state.shareTheme,
      lang: state.lang,
      loading: initialScan,
      scanPhase,
      scanProgress: initialScan ? state.heatmapScanProgress : null,
      revealProgress,
    });
  }

  function syncShareAnimLoop() {
    const shouldAnimate =
      state.activeView === "share" &&
      !document.hidden &&
      !prefersReducedMotion() &&
      (isShareInitialScan() || state.shareRevealStartMs !== null);

    if (!shouldAnimate) {
      stopShareAnimLoop();
      return;
    }
    if (state.shareAnimRaf !== null) return;

    const now = performance.now();
    if (!state.shareAnimStartMs) state.shareAnimStartMs = now;
    state.shareLastFrameMs = 0;

    const step = (ts) => {
      state.shareAnimRaf = null;
      const active =
        state.activeView === "share" &&
        !document.hidden &&
        !prefersReducedMotion();
      if (!active) return;

      const initialScan = isShareInitialScan();
      const revealing = !initialScan && state.shareRevealStartMs !== null;
      if (!initialScan && !revealing) return;

      // 30fps during scan for low CPU; 60fps during short 420ms reveal
      if (revealing || ts - state.shareLastFrameMs >= SHARE_SCAN_FRAME_MS) {
        state.shareLastFrameMs = ts;
        drawShareCanvasFrame(ts);
      }

      if (isShareInitialScan() || state.shareRevealStartMs !== null) {
        state.shareAnimRaf = requestAnimationFrame(step);
      }
    };

    state.shareAnimRaf = requestAnimationFrame(step);
  }

  function renderShareView(immediateThumbs = false) {
    const hiddenProvs = getHiddenProviders(state.view);
    if (state.shareScope !== "all" && hiddenProvs.includes(state.shareScope)) {
      state.shareScope = "all";
    }
    document.querySelectorAll("#share-scope-seg .share-seg-btn").forEach((btn) => {
      const sc = btn.dataset.shareScope;
      const isHiddenProv = sc !== "all" && hiddenProvs.includes(sc);
      btn.classList.toggle("hidden", isHiddenProv);
      const active = sc === state.shareScope;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });
    document.querySelectorAll("#share-range-seg .share-seg-btn").forEach((btn) => {
      const active = btn.dataset.shareRange === state.shareRange;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });
    document.querySelectorAll("#share-theme-toggle .share-theme-btn").forEach((btn) => {
      const active = btn.dataset.shareTheme === state.shareTheme;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });
    syncShareThemeTooltips();

    syncShareThumbs(immediateThumbs);
    syncShareOverlays();
    drawShareCanvasFrame();
    syncShareAnimLoop();
  }

  function applySmartShareRange(report) {
    if (state.shareRangeLocked || !window.VibeBarShareCard || !report) return;
    state.shareRange = window.VibeBarShareCard.suggestDefaultRange(
      report,
      state.shareScope
    );
  }

  function loadHeatmapUsage(force = false) {
    if (!force && state.heatmapScanning) return Promise.resolve();
    const seq = ++state.heatmapScanSeq;
    let liveResolved = false;
    const startedWithoutReport = !state.heatmapReport;
    state.heatmapScanning = true;
    state.heatmapScanProgress = {
      scan_id: 0,
      completed: 0,
      total: PROVIDERS.length,
      provider: "",
      completed_providers: [],
      active_providers: [...PROVIDERS],
    };
    if (startedWithoutReport) {
      state.shareAnimStartMs = performance.now();
    }
    if (state.activeView === "share") {
      renderShareView(false);
      if (state.view) renderStatusbar(state.view);
    }

    if (!state.heatmapReport) {
      invoke("get_cached_heatmap_usage")
        .then((rawCached) => {
          const cached = unwrapCachedHeatmap(rawCached);
          if (liveResolved || state.heatmapScanSeq !== seq || !cached) return;
          state.heatmapReport = cached.report;
          state.heatmapStale = cached.stale;
          applySmartShareRange(cached.report);
          if (state.activeView === "share") {
            renderShareView(true);
            if (state.view) renderStatusbar(state.view);
          }
        })
        .catch(() => {});
    }

    return invoke("get_heatmap_token_usage", { force: !!force })
      .then((report) => {
        liveResolved = true;
        if (state.heatmapScanSeq !== seq) return;
        const wasSkeleton = !state.heatmapReport;
        state.heatmapReport = report;
        state.heatmapStale = false;
        state.heatmapLastLiveAt = Date.now();
        state.heatmapScanning = false;
        state.heatmapScanProgress = null;
        state.heatmapError = null;
        applySmartShareRange(report);
        if (wasSkeleton && state.activeView === "share" && !prefersReducedMotion()) {
          state.shareRevealStartMs = performance.now();
        } else {
          state.shareRevealStartMs = null;
        }
        if (state.activeView === "share") {
          renderShareView(false);
          if (state.view) renderStatusbar(state.view);
        }
        if (state.view) syncChromeStatus(state.view);
      })
      .catch((err) => {
        liveResolved = true;
        if (state.heatmapScanSeq !== seq) return;
        state.heatmapScanning = false;
        state.heatmapScanProgress = null;
        state.shareRevealStartMs = null;
        state.heatmapError = String(err);
        if (state.activeView === "share") {
          renderShareView(false);
          if (state.view) renderStatusbar(state.view);
        }
        if (state.view) syncChromeStatus(state.view);
      });
  }

  async function handleCopyShareImage() {
    const copyBtn = $("btn-share-copy");
    const copyLbl = $("btn-share-copy-label");
    if (!copyBtn || !window.VibeBarShareCard || isShareInitialScan() || state.shareExportBusy) {
      return;
    }

    state.uiError = null;
    state.shareExportBusy = true;
    syncShareActionButtons();
    if (state.view) syncChromeStatus(state.view);

    try {
      const dataUrl = window.VibeBarShareCard.exportPngDataUrl({
        report: state.heatmapReport,
        scope: state.shareScope,
        range: state.shareRange,
        theme: state.shareTheme,
        lang: state.lang,
      });
      await invoke("copy_png_to_clipboard", { pngBase64: dataUrl });

      if (state.shareCopyTimer) clearTimeout(state.shareCopyTimer);
      copyBtn.classList.add("copied");
      const iconCopy = copyBtn.querySelector(".icon-copy");
      const iconCheck = copyBtn.querySelector(".icon-check");
      if (iconCopy) iconCopy.classList.add("hidden");
      if (iconCheck) iconCheck.classList.remove("hidden");
      if (copyLbl) copyLbl.textContent = t().shareCopied;

      setShareStatusFlash(t().shareCopiedStatus, 2200);
      state.shareCopyTimer = setTimeout(() => {
        copyBtn.classList.remove("copied");
        if (iconCopy) iconCopy.classList.remove("hidden");
        if (iconCheck) iconCheck.classList.add("hidden");
        state.shareCopyTimer = null;
        syncShareActionButtons();
      }, 1600);
    } catch (err) {
      state.uiError = t().shareCopyFailed(err);
      if (state.view) syncChromeStatus(state.view);
    } finally {
      state.shareExportBusy = false;
      syncShareActionButtons();
    }
  }

  async function handleSaveSharePng() {
    const saveBtn = $("btn-share-save");
    if (!saveBtn || !window.VibeBarShareCard || isShareInitialScan() || state.shareExportBusy) {
      return;
    }

    state.uiError = null;
    state.shareExportBusy = true;
    syncShareActionButtons();
    if (state.view) syncChromeStatus(state.view);

    try {
      const dataUrl = window.VibeBarShareCard.exportPngDataUrl({
        report: state.heatmapReport,
        scope: state.shareScope,
        range: state.shareRange,
        theme: state.shareTheme,
        lang: state.lang,
      });
      const filename = `vibebar-${state.shareScope}-${state.shareRange}.png`;
      const savedPath = await invoke("save_share_png", {
        pngBase64: dataUrl,
        filename,
      });
      const baseName = String(savedPath || filename).split(/[\\/]/).pop() || filename;
      setShareStatusFlash(t().shareSavedStatus(baseName), 3000);
    } catch (err) {
      state.uiError = t().shareSaveFailed(err);
      if (state.view) syncChromeStatus(state.view);
    } finally {
      state.shareExportBusy = false;
      syncShareActionButtons();
    }
  }

  function switchView(nextView) {
    const prevView = state.activeView;
    if (prevView !== nextView) {
      state.uiError = null;
    }
    state.activeView = nextView;
    if (nextView === "overview" || nextView === "models" || nextView === "share") {
      state.lastContentView = nextView;
    }
    document
      .querySelectorAll("[data-spotlight].spot-active")
      .forEach((el) => el.classList.remove("spot-active"));
    document.querySelectorAll("#pill-nav .nav-pill").forEach((btn) => {
      const isActive = btn.dataset.view === nextView;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });
    const settingsBtn = $("nav-settings");
    if (settingsBtn) {
      settingsBtn.classList.toggle("active", nextView === "settings");
    }
    $("view-overview").classList.toggle("hidden", nextView !== "overview");
    $("view-models").classList.toggle("hidden", nextView !== "models");
    const shareView = $("view-share");
    if (shareView) shareView.classList.toggle("hidden", nextView !== "share");
    $("view-settings").classList.toggle("hidden", nextView !== "settings");
    syncPillNavThumb();
    if (state.view) {
      renderProviderRibbon(state.view);
      syncChromeStatus(state.view);
      renderStatusbar(state.view);
    }
    if (nextView !== "share") {
      stopShareAnimLoop();
    }
    if (nextView === "overview") {
      syncOverviewThumbs(true);
    } else if (nextView === "models" && prevView !== "models" && state.view) {
      renderModelsView(state.view, { forceAnimate: true });
    } else if (nextView === "share") {
      renderShareView(true);
      const needsRefresh =
        !state.heatmapReport ||
        state.heatmapStale ||
        Date.now() - state.heatmapLastLiveAt >= HEATMAP_STALE_MS;
      if (needsRefresh) {
        loadHeatmapUsage(false);
      }
    }
  }

  function saveSettingsPatch(patch) {
    if (!state.view) return Promise.resolve();
    state.uiError = null;
    const patchSeq = ++state.savePatchSeq;
    const prevPatchValues = {};
    for (const [key, value] of Object.entries(patch)) {
      prevPatchValues[key] = state.view.settings ? state.view.settings[key] : undefined;
      state.pendingSettingsPatch.set(key, { value, seq: patchSeq });
    }
    state.view = overlayPendingSettings(state.view);

    state.saveQueue = state.saveQueue
      .catch(() => {})
      .then(async () => {
        if (!state.view) return;
        const nextSettings = { ...(state.view.settings || {}) };
        for (const [key, entry] of state.pendingSettingsPatch.entries()) {
          nextSettings[key] = entry.value;
        }
        try {
          const updatedView = await invoke("update_settings", { settings: nextSettings });
          for (const key of Object.keys(patch)) {
            const currentPending = state.pendingSettingsPatch.get(key);
            if (currentPending && currentPending.seq === patchSeq) {
              state.pendingSettingsPatch.delete(key);
            }
          }
          if (
            updatedView &&
            !(
              state.pendingProviderTarget &&
              updatedView.active_provider &&
              updatedView.active_provider !== state.pendingProviderTarget
            )
          ) {
            renderAll(updatedView);
          }
        } catch (err) {
          state.uiError = t().saveFailed(err);
          for (const key of Object.keys(patch)) {
            const currentPending = state.pendingSettingsPatch.get(key);
            if (currentPending && currentPending.seq === patchSeq) {
              state.pendingSettingsPatch.delete(key);
            }
          }
          if (state.view) {
            state.view = {
              ...state.view,
              settings: { ...(state.view.settings || {}), ...prevPatchValues },
            };
            renderAll(state.view);
          } else {
            syncChromeStatus(state.view);
          }
        }
      });
    return state.saveQueue;
  }

  const SKELETON_MIN_HOLD_MS = 240;

  function scanLocalTokens(explicitProvider, options = {}) {
    const providerArg =
      explicitProvider ||
      (state.tokenScope === "all" ? "all" : getActiveProvider());
    const seq = ++state.tokenScanSeq;
    const scopeChanged = providerArg !== state.lastTokenScopeKey;
    state.lastTokenScopeKey = providerArg;
    let liveResolved = false;

    if (state.tokenHoldTimer) {
      clearTimeout(state.tokenHoldTimer);
      state.tokenHoldTimer = null;
    }

    const memCached = state.tokenCache.get(providerArg) || null;
    if (scopeChanged) {
      state.tokenReport = memCached;
      state.selectedBarIdx = null;
    }

    state.tokenScanning = true;
    state.tokenError = null;
    state.justHydratedTokens = false;

    const hadReport = !!state.tokenReport;
    state.showTokenLoading = !hadReport && !!options.immediateSkeleton;
    if (hadReport) {
      state.tokenSkeletonShownAt = 0;
    } else if (state.showTokenLoading && !state.tokenSkeletonShownAt) {
      state.tokenSkeletonShownAt = Date.now();
    }

    if (!options.skipInitialRender && state.view) {
      renderTokenSections();
    }

    // Fast local disk cache hydration when switching to an unvisited provider/scope
    if (!hadReport && !options.skipDiskCacheLookup) {
      invoke("get_cached_token_usage", { provider: providerArg })
        .then((diskCached) => {
          if (liveResolved || state.tokenScanSeq !== seq || !diskCached) return;
          state.tokenCache.set(providerArg, diskCached);
          if (!state.tokenReport) {
            state.tokenReport = diskCached;
            state.showTokenLoading = false;
            state.tokenSkeletonShownAt = 0;
            renderTokenSections();
          }
        })
        .catch(() => {});
    }

    const loadingTimer = setTimeout(() => {
      if (state.tokenScanSeq === seq && state.tokenScanning && !state.tokenReport) {
        state.showTokenLoading = true;
        if (!state.tokenSkeletonShownAt) {
          state.tokenSkeletonShownAt = Date.now();
        }
        renderTokenSections();
      }
    }, 120);

    return invoke("get_local_token_usage", {
      provider: providerArg,
      force: !!options.force,
    })
      .then((report) => {
        liveResolved = true;
        if (state.tokenScanSeq !== seq) return;
        const wasSkeleton = !state.tokenReport && state.showTokenLoading;
        state.tokenCache.set(providerArg, report);

        const commit = () => {
          if (state.tokenScanSeq !== seq) return;
          state.tokenReport = report;
          state.selectedBarIdx = null;
          state.tokenScanning = false;
          state.showTokenLoading = false;
          state.tokenSkeletonShownAt = 0;
          state.justHydratedTokens = wasSkeleton;
          renderTokenSections();
        };

        clearTimeout(loadingTimer);
        if (wasSkeleton && state.tokenSkeletonShownAt > 0) {
          const elapsed = Date.now() - state.tokenSkeletonShownAt;
          const remaining = SKELETON_MIN_HOLD_MS - elapsed;
          if (remaining > 20) {
            state.tokenHoldTimer = setTimeout(() => {
              state.tokenHoldTimer = null;
              commit();
            }, remaining);
            return;
          }
        }
        commit();
      })
      .catch((err) => {
        liveResolved = true;
        clearTimeout(loadingTimer);
        if (state.tokenScanSeq !== seq) return;
        state.tokenError = String(err);
        state.tokenScanning = false;
        state.showTokenLoading = false;
        state.tokenSkeletonShownAt = 0;
        renderTokenSections();
      });
  }

  function handleSelectProvider(providerId) {
    if (!PROVIDERS.includes(providerId)) return Promise.resolve();
    if (state.view && getActiveProvider(state.view) === providerId) return Promise.resolve();

    const seq = ++state.providerSwitchSeq;
    const prevProvider = state.view ? getActiveProvider(state.view) : null;
    state.pendingProviderTarget = providerId;
    state.uiError = null;
    state.tokenError = null;
    state.tokenSource = "all";
    state.selectedBarIdx = null;
    const targetBtn = $(`prov-${providerId}`);
    if (targetBtn && typeof targetBtn.scrollIntoView === "function") {
      targetBtn.scrollIntoView({
        block: "nearest",
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    }

    // Optimistically reflect provider switch immediately (renderAll triggers scoped token rescan)
    if (state.view) {
      const nextP = getProviderState(state.view, providerId);
      renderAll({
        ...state.view,
        active_provider: providerId,
        snapshot: nextP.snapshot,
        refreshing: nextP.refreshing,
        last_error: nextP.last_error,
        cooldown_remaining_secs: nextP.cooldown_remaining_secs,
        settings: {
          ...(state.view.settings || {}),
          active_provider: providerId,
        },
      });
    } else if (state.tokenScope === "current") {
      scanLocalTokens(providerId);
    }

    state.saveQueue = state.saveQueue
      .catch(() => {})
      .then(async () => {
        if (state.providerSwitchSeq !== seq) return;
        try {
          const updated = await invoke("set_active_provider", { provider: providerId });
          if (state.providerSwitchSeq !== seq) return;
          state.pendingProviderTarget = null;
          if (updated) {
            renderAll(updated);
          }
        } catch (err) {
          if (state.providerSwitchSeq !== seq) return;
          state.pendingProviderTarget = null;
          state.uiError = String(err);
          if (state.view && prevProvider && prevProvider !== providerId) {
            const prevP = getProviderState(state.view, prevProvider);
            renderAll({
              ...state.view,
              active_provider: prevProvider,
              snapshot: prevP.snapshot,
              refreshing: prevP.refreshing,
              last_error: prevP.last_error,
              cooldown_remaining_secs: prevP.cooldown_remaining_secs,
              settings: {
                ...(state.view.settings || {}),
                active_provider: prevProvider,
              },
            });
          } else {
            syncChromeStatus(state.view);
          }
        }
      });
    return state.saveQueue;
  }

  async function handleManualRefresh() {
    const activePid = getActiveProvider();
    state.uiError = null;
    state.dismissedErrors.delete("ui");
    state.dismissedErrors.delete("token");
    state.dismissedErrors.delete(`provider:${activePid}`);
    scanLocalTokens(undefined, { force: true });
    if (state.activeView === "share") {
      loadHeatmapUsage(true);
    }
    try {
      await invoke("refresh_quota", { provider: activePid, force: true });
    } catch (err) {
      state.uiError = t().refreshFailed(err);
      syncChromeStatus(state.view);
    }
  }

  async function handleRefreshAll() {
    state.uiError = null;
    state.dismissedErrors.clear();
    scanLocalTokens(undefined, { force: true });
    if (state.activeView === "share") {
      loadHeatmapUsage(true);
    }
    try {
      await invoke("refresh_all_quotas", { force: true });
    } catch (err) {
      state.uiError = t().refreshFailed(err);
      syncChromeStatus(state.view);
    }
  }

  async function saveAllCustomPaths() {
    const agyVal = $("opt-agy-path").value.trim();
    const codexVal = $("opt-codex-path").value.trim();
    const claudeVal = $("opt-claude-path").value.trim();
    const grokVal = ($("opt-grok-path")?.value || "").trim();
    const kimiVal = ($("opt-kimi-path")?.value || "").trim();
    const minimaxVal = ($("opt-minimax-path")?.value || "").trim();
    const codebuddyVal = ($("opt-codebuddy-path")?.value || "").trim();
    state.dirtyPathInputs.clear();
    await saveSettingsPatch({
      custom_agy_path: agyVal || null,
      custom_codex_path: codexVal || null,
      custom_claude_path: claudeVal || null,
      custom_grok_path: grokVal || null,
      custom_kimi_path: kimiVal || null,
      custom_minimax_path: minimaxVal || null,
      custom_codebuddy_path: codebuddyVal || null,
    });
  }

  function wireEvents() {
    document.querySelectorAll("#pill-nav .nav-pill").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    const settingsNav = $("nav-settings");
    if (settingsNav) {
      settingsNav.addEventListener("click", () => switchView("settings"));
    }

    const manageProvsBtn = $("btn-manage-providers");
    if (manageProvsBtn) {
      manageProvsBtn.addEventListener("click", () => switchView("settings"));
    }

    document.querySelectorAll("#provider-pills .prov-hide-btn").forEach((hideEl) => {
      hideEl.addEventListener("click", async (e) => {
        e.stopPropagation();
        e.preventDefault();
        const pid = hideEl.dataset.hideProvider;
        if (!pid || !state.view) return;
        const hidden = getHiddenProviders(state.view);
        const visible = getVisibleProviders(state.view);
        if (visible.length <= 1 || hidden.includes(pid)) return;
        await saveSettingsPatch({ hidden_providers: [...hidden, pid] });
      });
    });

    document.querySelectorAll("#provider-pills .provider-nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.activeView === "settings") {
          switchView(state.lastContentView || "overview");
        }
        if (state.activeView === "share" && btn.dataset.provider) {
          state.shareScope = btn.dataset.provider;
          if (state.heatmapReport) applySmartShareRange(state.heatmapReport);
          renderShareView(false);
        }
        handleSelectProvider(btn.dataset.provider);
      });
    });

    document.querySelectorAll("#share-scope-seg .share-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextScope = btn.dataset.shareScope;
        if (!nextScope || nextScope === state.shareScope) return;
        state.shareScope = nextScope;
        if (state.heatmapReport) applySmartShareRange(state.heatmapReport);
        renderShareView(false);
      });
    });

    document.querySelectorAll("#share-range-seg .share-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextRange = btn.dataset.shareRange;
        if (!nextRange || nextRange === state.shareRange) return;
        state.shareRange = nextRange;
        state.shareRangeLocked = true;
        renderShareView(false);
      });
    });

    document.querySelectorAll("#share-theme-toggle .share-theme-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextTheme = btn.dataset.shareTheme;
        if (nextTheme !== "alabaster" && nextTheme !== "obsidian") return;
        const appCardTheme = getAppCardTheme();
        if (nextTheme === appCardTheme) {
          saveShareThemeOverride(null);
        } else {
          saveShareThemeOverride(nextTheme);
        }
        if (nextTheme === state.shareTheme) {
          syncShareThemeTooltips();
          return;
        }
        state.shareTheme = nextTheme;
        renderShareView(false);
      });
    });

    const shareCopyBtn = $("btn-share-copy");
    if (shareCopyBtn) {
      shareCopyBtn.addEventListener("click", () => handleCopyShareImage());
    }

    const shareSaveBtn = $("btn-share-save");
    if (shareSaveBtn) {
      shareSaveBtn.addEventListener("click", () => handleSaveSharePng());
    }

    const errRetryBtn = $("btn-error-retry");
    if (errRetryBtn) {
      errRetryBtn.addEventListener("click", () => {
        const entry = state.activeErrorEntry;
        if (entry) {
          state.dismissedErrors.delete(entry.key);
        }
        if (entry?.source === "heatmap") {
          state.heatmapError = null;
          if (state.view) syncChromeStatus(state.view);
          loadHeatmapUsage(true);
        } else if (entry?.source === "token") {
          state.tokenError = null;
          if (state.view) syncChromeStatus(state.view);
          scanLocalTokens(undefined, { force: true });
        } else if (entry?.source === "provider") {
          handleManualRefresh();
        }
      });
    }

    const errDismissBtn = $("btn-error-dismiss");
    if (errDismissBtn) {
      errDismissBtn.addEventListener("click", () => {
        const entry = state.activeErrorEntry;
        if (entry) {
          state.dismissedErrors.set(entry.key, entry.message);
          if (entry.key === "ui") {
            state.uiError = null;
          } else if (entry.key === "heatmap") {
            state.heatmapError = null;
          }
        }
        syncChromeStatus(state.view);
      });
    }

    $("btn-refresh-all").addEventListener("click", () => handleRefreshAll());

    $("btn-github").addEventListener("click", async () => {
      try {
        await invoke("open_github_repo");
      } catch (err) {
        state.uiError = String(err);
        syncChromeStatus(state.view);
      }
    });

    $("btn-refresh").addEventListener("click", () => handleManualRefresh());

    $("btn-hide").addEventListener("click", async () => {
      await invoke("hide_window");
    });

    const handleSelectTheme = async (nextPref) => {
      if (!state.view) return;
      const norm = normalizeAppThemePref(nextPref);
      if (norm === "light" || norm === "dark") {
        applyAppTheme(norm, norm);
      } else {
        // Switching back to "system": do not read window.matchMedia synchronously because
        // the native WebView still carries the prior manual override until Rust calls
        // app.set_theme(None) and returns the authoritative OS resolved_theme.
        state.themePref = "system";
        document.documentElement.dataset.themePref = "system";
        savePersistedAppThemePref("system");
        syncThemeControls();
      }
      await saveSettingsPatch({ theme: norm });
    };

    const themeBtn = $("btn-theme");
    if (themeBtn) {
      themeBtn.addEventListener("click", async () => {
        const nextPref =
          state.themePref === "system"
            ? "light"
            : state.themePref === "light"
              ? "dark"
              : "system";
        await handleSelectTheme(nextPref);
      });
    }

    $("btn-pin").addEventListener("click", async () => {
      if (!state.view) return;
      await saveSettingsPatch({ pinned: !state.view.settings.pinned });
    });

    const accountTag = $("tag-account");
    if (accountTag) {
      accountTag.addEventListener("click", async () => {
        if (!state.view) return;
        await saveSettingsPatch({ mask_account: !state.view.settings.mask_account });
      });
    }

    const obsidianCard = $("obsidian-card");
    if (obsidianCard) {
      obsidianCard.addEventListener("click", () => switchView("models"));
      obsidianCard.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          switchView("models");
        }
      });
    }

    // Delegated React-Bits-style SpotlightCard cursor sheen
    let activeSpotEl = null;
    const appShell = $("app");
    if (appShell) {
      appShell.addEventListener("pointermove", (e) => {
        const target = e.target.closest("[data-spotlight]");
        if (activeSpotEl && activeSpotEl !== target) {
          activeSpotEl.classList.remove("spot-active");
        }
        activeSpotEl = target;
        if (!target) return;
        const rect = target.getBoundingClientRect();
        target.style.setProperty("--mx", `${(e.clientX - rect.left).toFixed(1)}px`);
        target.style.setProperty("--my", `${(e.clientY - rect.top).toFixed(1)}px`);
        target.classList.add("spot-active");
      });
      appShell.addEventListener("pointerleave", () => {
        if (activeSpotEl) {
          activeSpotEl.classList.remove("spot-active");
          activeSpotEl = null;
        }
      });
    }

    document.querySelectorAll("#language-segmented .seg-item").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await saveSettingsPatch({ language: btn.dataset.lang });
      });
    });

    document.querySelectorAll("#theme-seg .seg-item").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await handleSelectTheme(btn.dataset.themeOpt);
      });
    });

    document.querySelectorAll("#refresh-mode-segmented .seg-item").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await saveSettingsPatch({ refresh_mode: btn.dataset.mode });
      });
    });

    document.querySelectorAll("#random-tier-segmented .seg-item").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await saveSettingsPatch({
          refresh_mode: "random",
          random_refresh_tier: btn.dataset.tier,
        });
      });
    });

    document.querySelectorAll("#interval-segmented .seg-item").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await saveSettingsPatch({
          refresh_mode: "fixed",
          refresh_interval_minutes: Number(btn.dataset.interval),
        });
      });
    });

    document
      .querySelectorAll("#tray-display-segmented .seg-item")
      .forEach((btn) => {
        btn.addEventListener("click", async () => {
          const mode = btn.dataset.trayMode;
          const patch = {
            show_tray_title: mode === "quota" || mode === "both",
            show_tray_tokens: mode === "tokens" || mode === "both",
          };
          await saveSettingsPatch(patch);
        });
      });

    document
      .querySelectorAll("#tray-provider-segmented .seg-item")
      .forEach((btn) => {
        btn.addEventListener("click", async () => {
          await saveSettingsPatch({ tray_provider: btn.dataset.trayProvider });
        });
      });

    document
      .querySelectorAll("#provider-vis-chips .prov-vis-chip")
      .forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!state.view) return;
          const pid = btn.dataset.visProvider;
          if (!pid) return;
          const hidden = getHiddenProviders(state.view);
          const visible = getVisibleProviders(state.view);
          let next;
          if (hidden.includes(pid)) {
            next = hidden.filter((id) => id !== pid);
          } else {
            if (visible.length <= 1) return;
            next = [...hidden, pid];
          }
          await saveSettingsPatch({ hidden_providers: next });
        });
      });

    const hideUninstBtn = $("btn-hide-uninstalled");
    if (hideUninstBtn) {
      hideUninstBtn.addEventListener("click", async () => {
        if (!state.view) return;
        if (hideUninstBtn.dataset.action === "show-all") {
          await saveSettingsPatch({ hidden_providers: [] });
          return;
        }
        const hidden = new Set(getHiddenProviders(state.view));
        const visible = getVisibleProviders(state.view);
        const uninstalled = visible.filter(
          (pid) => !getProviderState(state.view, pid)?.detected_path
        );
        if (!uninstalled.length || visible.length <= uninstalled.length) return;
        uninstalled.forEach((pid) => hidden.add(pid));
        await saveSettingsPatch({ hidden_providers: [...hidden] });
      });
    }

    const autoUpdatesSwitch = $("opt-auto-updates");
    if (autoUpdatesSwitch) {
      autoUpdatesSwitch.addEventListener("change", async (e) => {
        await saveSettingsPatch({ auto_check_updates: e.target.checked });
      });
    }

    document
      .querySelectorAll("#update-proxy-segmented .seg-item")
      .forEach((btn) => {
        btn.addEventListener("click", async () => {
          await saveSettingsPatch({ update_proxy_mode: btn.dataset.proxyMode });
          try {
            state.updateStatus = await invoke("get_update_status");
            renderUpdateSection(state.view);
          } catch (_) {}
        });
      });

    const saveCustomProxy = async () => {
      const input = $("opt-update-proxy");
      if (!input) return;
      state.dirtyUpdateProxy = false;
      await saveSettingsPatch({ update_custom_proxy: input.value.trim() || null });
    };

    const proxyInput = $("opt-update-proxy");
    if (proxyInput) {
      proxyInput.addEventListener("input", () => {
        state.dirtyUpdateProxy = true;
      });
      proxyInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          saveCustomProxy();
        }
      });
    }

    const saveProxyBtn = $("btn-save-proxy");
    if (saveProxyBtn) {
      saveProxyBtn.addEventListener("click", saveCustomProxy);
    }

    const flushCustomProxyIfNeeded = async () => {
      if (state.view?.settings?.update_proxy_mode !== "custom") return;
      const input = $("opt-update-proxy");
      if (!input) return;
      const currentVal = input.value.trim();
      const savedVal = (state.view?.settings?.update_custom_proxy || "").trim();
      if (state.dirtyUpdateProxy || currentVal !== savedVal) {
        await saveCustomProxy();
      }
    };

    const checkUpdateBtn = $("btn-check-update");
    if (checkUpdateBtn) {
      checkUpdateBtn.addEventListener("click", async () => {
        try {
          await flushCustomProxyIfNeeded();
          state.updateStatus = await invoke("check_for_updates");
          renderUpdateSection(state.view);
        } catch (err) {
          state.updateStatus = {
            ...(state.updateStatus || {}),
            status: "error",
            last_error: String(err),
          };
          renderUpdateSection(state.view);
        }
      });
    }

    const installUpdateBtn = $("btn-install-update");
    if (installUpdateBtn) {
      installUpdateBtn.addEventListener("click", async () => {
        try {
          await flushCustomProxyIfNeeded();
          state.updateStatus = await invoke("download_and_install_update");
          renderUpdateSection(state.view);
        } catch (err) {
          state.updateStatus = {
            ...(state.updateStatus || {}),
            status: "error",
            last_error: String(err),
          };
          renderUpdateSection(state.view);
        }
      });
    }

    const openReleaseBtn = $("btn-open-release");
    if (openReleaseBtn) {
      openReleaseBtn.addEventListener("click", async () => {
        await invoke("open_release_page");
      });
    }

    $("opt-mask-account").addEventListener("change", async (e) => {
      await saveSettingsPatch({ mask_account: e.target.checked });
    });

    $("opt-alert-enabled").addEventListener("change", async (e) => {
      await saveSettingsPatch({ low_quota_alert_enabled: e.target.checked });
    });

    document.querySelectorAll("#alert-thresholds .threshold-chip").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!state.view) return;
        const val = Number(btn.dataset.threshold);
        const current = Array.isArray(state.view.settings.alert_thresholds)
          ? [...state.view.settings.alert_thresholds.map(Number)]
          : [10, 5];
        const exists = current.includes(val);
        let next;
        if (exists) {
          if (current.length <= 1) return; // Keep at least one threshold active
          next = current.filter((v) => v !== val);
        } else {
          next = [...current, val];
        }
        next.sort((a, b) => b - a);
        await saveSettingsPatch({ alert_thresholds: next });
      });
    });

    $("btn-test-alert").addEventListener("click", async () => {
      state.uiError = null;
      try {
        await invoke("test_quota_alert");
      } catch (err) {
        state.uiError = String(err);
        syncChromeStatus(state.view);
      }
    });

    $("btn-save-paths").addEventListener("click", () => saveAllCustomPaths());

    [
      "opt-agy-path",
      "opt-codex-path",
      "opt-claude-path",
      "opt-grok-path",
      "opt-kimi-path",
      "opt-minimax-path",
      "opt-codebuddy-path",
    ].forEach((id) => {
      const el = $(id);
      if (el) {
        el.addEventListener("input", () => {
          state.dirtyPathInputs.add(id);
        });
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            saveAllCustomPaths();
          }
        });
      }
    });

    $("btn-back").addEventListener("click", () =>
      switchView(state.lastContentView || "overview")
    );

    $("btn-quit").addEventListener("click", async () => {
      await invoke("quit_app");
    });

    window.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      if (
        state.activeView === "share" &&
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        String(e.key || "").toLowerCase() === "c"
      ) {
        e.preventDefault();
        if (!isShareInitialScan()) {
          handleCopyShareImage();
        }
        return;
      }
      if (e.key === "Escape") {
        if (state.activeView === "settings") {
          switchView(state.lastContentView || "overview");
        } else if (state.activeView !== "overview") {
          switchView("overview");
        } else {
          invoke("hide_window");
        }
      }
    });
  }

  function waitForPaintOrTimeout(ms = 60) {
    return Promise.race([
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      ),
      new Promise((resolve) => setTimeout(resolve, ms)),
    ]);
  }

  async function init() {
    state.lang = resolveLanguage(null);
    applyAppTheme(state.themePref, state.resolvedTheme, {
      skipChartRerender: true,
      skipShareRerender: true,
    });
    if (window.VibeBarShareCard) {
      window.VibeBarShareCard.preloadIcons(() => {
        if (state.activeView === "share") {
          renderShareView(false);
        }
      });
    }
    applyStaticStrings();
    wireEvents();

    const handleSystemThemeChange = () => {
      if (state.themePref !== "system") return;
      const resolved = getSystemResolvedTheme();
      if (state.view) state.view.resolved_theme = resolved;
      applyAppTheme("system", resolved);
    };
    if (window.matchMedia) {
      const darkMql = window.matchMedia("(prefers-color-scheme: dark)");
      if (typeof darkMql.addEventListener === "function") {
        darkMql.addEventListener("change", handleSystemThemeChange);
      } else if (typeof darkMql.addListener === "function") {
        darkMql.addListener(handleSystemThemeChange);
      }
    }

    await listen("tauri://theme-changed", (event) => {
      if (state.themePref !== "system") return;
      const payload = typeof event?.payload === "string" ? event.payload.trim().toLowerCase() : "";
      const resolved =
        payload === "dark" || payload === "light"
          ? payload
          : getSystemResolvedTheme();
      if (state.view) state.view.resolved_theme = resolved;
      applyAppTheme("system", resolved);
    });

    await listen("quota-state-updated", (event) => {
      if (event && event.payload) {
        state.receivedLiveStateEvent = true;
        // Ignore superseded provider-switch events while a newer switch is in flight
        if (
          state.pendingProviderTarget &&
          event.payload.active_provider &&
          event.payload.active_provider !== state.pendingProviderTarget
        ) {
          return;
        }
        renderAll(event.payload);
      }
    });

    await listen("quota-alert", (event) => {
      if (event && event.payload) {
        showQuotaAlerts(event.payload);
      }
    });

    await listen("navigate-view", (event) => {
      if (typeof event?.payload === "string") {
        switchView(event.payload);
        syncSidebarThumb(false, true);
      }
    });

    await listen("update-status-changed", (event) => {
      if (event && event.payload) {
        state.updateStatus = event.payload;
        renderUpdateSection(state.view);
      }
    });

    await listen("heatmap-scan-progress", (event) => {
      if (!event?.payload || !state.heatmapScanning) return;
      state.heatmapScanProgress = event.payload;
      if (state.activeView === "share") {
        syncShareOverlays();
        if (state.view) renderStatusbar(state.view);
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopShareAnimLoop();
      } else {
        if (state.view) renderStatusbar(state.view);
        if (state.activeView === "share") {
          syncShareAnimLoop();
        }
      }
    });

    invoke("get_update_status")
      .then((snap) => {
        if (snap) {
          state.updateStatus = snap;
          renderUpdateSection(state.view);
        }
      })
      .catch(() => {});

    // Fetch initial state first so we respect smart startup default active_provider
    const initial = await invoke("get_state");
    if (!state.receivedLiveStateEvent) {
      state.view = initial;
    }
    const initialProvider = getActiveProvider(state.view || initial);

    // Instant disk-cache hydration (~1ms) so cold restarts open straight into real charts
    try {
      const cachedTokens = await invoke("get_cached_token_usage", {
        provider: initialProvider,
      });
      if (cachedTokens) {
        state.tokenCache.set(initialProvider, cachedTokens);
        state.tokenReport = cachedTokens;
      }
    } catch (_) {
      // Cache miss or fresh install: skeleton will render cleanly while scanning
    }

    // Kick off live offline token rescan in background without blocking window reveal
    scanLocalTokens(initialProvider, {
      skipInitialRender: true,
      skipDiskCacheLookup: true,
      immediateSkeleton: !state.tokenReport,
    });

    renderAll(state.receivedLiveStateEvent && state.view ? state.view : initial);
    await waitForPaintOrTimeout(48);
    syncSidebarThumb(true, true);
    syncPillNavThumb(true);
    syncOverviewThumbs(true);

    // Keep sliding thumbs aligned when the window is resized or wraps on high-DPI / text-scaled screens
    let resizeRaf = null;
    const scheduleThumbResync = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        syncSidebarThumb(true);
        syncPillNavThumb(true);
        if (state.activeView === "overview") {
          syncOverviewThumbs(true);
        } else if (state.activeView === "share") {
          syncShareThumbs(true);
        }
      });
    };
    window.addEventListener("resize", scheduleThumbResync, { passive: true });
    if (typeof ResizeObserver === "function") {
      const shellEl = document.querySelector(".shell");
      if (shellEl) {
        new ResizeObserver(scheduleThumbResync).observe(shellEl);
      }
    }

    await invoke("show_main_window");

    // Pre-warm other providers' cached token JSON from disk in the background so tab switches are instant
    for (const pid of [...PROVIDERS, "all"]) {
      if (pid === initialProvider || state.tokenCache.has(pid)) continue;
      invoke("get_cached_token_usage", { provider: pid })
        .then((cached) => {
          if (cached && !state.tokenCache.has(pid)) {
            state.tokenCache.set(pid, cached);
          }
        })
        .catch(() => {});
    }

    // Pre-warm cached heatmap report from disk (SWR: never triggers an unprompted 98D scan on startup)
    invoke("get_cached_heatmap_usage")
      .then((rawCached) => {
        const cached = unwrapCachedHeatmap(rawCached);
        if (cached && !state.heatmapReport) {
          state.heatmapReport = cached.report;
          state.heatmapStale = cached.stale;
          applySmartShareRange(cached.report);
          if (state.activeView === "share") {
            renderShareView(true);
            if (cached.stale && !state.heatmapScanning) {
              loadHeatmapUsage(false);
            }
          }
        }
      })
      .catch(() => {});

    setInterval(() => {
      if (!document.hidden && state.view) renderStatusbar(state.view);
    }, 30_000);
  }

  init().catch((err) => {
    const msg = String(err);
    const errText = $("error-text");
    errText.textContent = msg;
    errText.title = msg;
    const retryBtn = $("btn-error-retry");
    if (retryBtn) retryBtn.classList.add("hidden");
    const dismissBtn = $("btn-error-dismiss");
    if (dismissBtn) dismissBtn.classList.add("hidden");
    $("error-banner").classList.remove("hidden");
    invoke("show_main_window").catch(() => {});
  });
})();
