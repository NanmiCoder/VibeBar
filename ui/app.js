(() => {
  const { invoke } = window.__TAURI__.core;
  const { listen } = window.__TAURI__.event;

  const I18N = {
    en: {
      htmlLang: "en",
      navOverview: "Overview",
      navModels: "Models",
      navSettings: "Settings",
      pageTitle: "Your Usage",
      githubTitle: "GitHub · NanmiCoder/agy-usage",
      pinTitle: "Pin on top",
      maskTitle: "Privacy mask: hide or show account email",
      refreshTitle: "Refresh quota (official agy /usage) & rescan local logs",
      hideTitle: "Hide to tray",
      accountUnchecked: "Not checked",
      planTooltip: (raw) => `Subscription tier (official agy CLI): ${raw}`,
      engineOfficial: "Official CLI",
      kpiFiveHour: "Gemini 5-Hour",
      kpiWeekly: "Weekly Pool",
      kpiTokens: (rangeLabel) => `Tokens (${rangeLabel})`,
      kpiHealthy: "OK",
      kpiLow: "Low",
      kpiOffline: "Offline",
      gaugeTitle: "Quota Health",
      gauge5h: "5H",
      gaugeWk: "Wk",
      gaugeLeft: "left",
      resetsIn: (t) => `Resets in ${t}`,
      quotaAvailable: "Quota available · healthy",
      emptyGaugeDesc:
        "Runs your unmodified local agy /usage. Zero OAuth reads, zero direct API calls.",
      checkQuotaBtn: "Check Quota Now",
      checkingBtn: "Querying agy /usage…",
      obsidianTitle: "Model\nPools",
      obsidianPoolsCount: (n) => `${n} pools`,
      obsidianZeroOauth: "0 OAuth",
      obsidianRefreshTitle: "Refresh quota now",
      obsidianDetailTitle: "Inspect all model pools",
      analyticsTitle: "Token Analytics",
      rangeToday: "Today",
      range7d: "7D",
      range30d: "30D",
      srcAll: "All Tokens",
      srcAgy: "Antigravity",
      srcGemini: "Gemini CLI",
      chartMetricTotal: "Local Tokens",
      chartMetricBreakdown: "Today Breakdown",
      turnsCount: (n) => `${n} turns`,
      avgPrefix: (v) => `avg ${v}`,
      tokInput: "Input",
      tokOutput: "Output",
      tokReason: "Think",
      tokCache: "Cache",
      tokensScanning: "Scanning local ~/.gemini logs offline…",
      tokensEmpty: "No local token records in this window yet.",
      poolsCardTitle: "Official Quota Pools",
      poolsCardBadge: "Local PTY",
      leaderboardTitle: "Top Models",
      leaderboardBadge: (range) => `${range} · Offline`,
      fiveHourLabel: "5-Hour Rolling",
      weeklyLabel: "Weekly Limit",
      usedPrefix: (pct) => `Used ${pct}%`,
      modelsCount: (n) => `${n} models`,
      settingsLanguage: "Language",
      settingsLanguageAuto: "Follows OS",
      settingsLanguageManual: "Manual",
      langAuto: "System",
      settingsRefresh: "Auto-Refresh Policy",
      settingsRefreshBadge: "Safest: Manual",
      intervalManual: "Manual",
      helpRefreshHtml:
        "Manual mode keeps 0 background wakeups. Optional intervals run official <code>agy /usage</code> at low frequency.",
      trustTitle: "Zero-OAuth Compliance Guarantee",
      trustDesc:
        "Quota uses your unmodified local agy binary. Token analytics reads ~/.gemini logs offline with zero network calls.",
      settingsDisplay: "Display & Binary",
      trayTitleLabel: "Menu bar percentage",
      trayTitleSub: "macOS top menu bar only",
      maskAccountLabel: "Privacy mode (mask email)",
      maskAccountSub: "Hide account address for screenshots & demos",
      customPathLabel: "Custom agy binary path",
      customPathPlaceholder: "Auto-detect (~/.local/bin/agy)",
      detectedCli: (p) => `Detected official CLI: ${p}`,
      notDetectedCli: "Official agy CLI not auto-detected — specify path above",
      saveBtn: "Save",
      backBtn: "Back",
      quitBtn: "Quit App",
      statusRefreshing: "Querying official agy /usage…",
      statusScanning: "Scanning local logs offline…",
      statusCooldown: (s) => `Cooldown active — wait ${s}s`,
      statusManual: "Manual mode · 0 background polls · Offline token scanner",
      statusAuto: (m) => `Low-freq auto-refresh every ${m}m · Offline token scanner`,
      updatedPrefix: (rel) => `Updated ${rel}`,
      notChecked: "Not checked",
      justNow: "just now",
      secsAgo: (n) => `${n}s ago`,
      minsAgo: (n) => `${n}m ago`,
      hoursAgo: (n) => `${n}h ago`,
      daysAgo: (n) => `${n}d ago`,
      weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      saveFailed: (e) => `Failed to save settings: ${e}`,
      refreshFailed: (e) => `Refresh failed: ${e}`,
    },
    zh: {
      htmlLang: "zh-CN",
      navOverview: "概览",
      navModels: "模型详情",
      navSettings: "设置",
      pageTitle: "用量与额度",
      githubTitle: "打开 GitHub 仓库 (NanmiCoder/agy-usage)",
      pinTitle: "置顶悬浮",
      maskTitle: "隐私遮罩：隐藏或显示账号邮箱",
      refreshTitle: "刷新官方额度并重新扫描本地日志",
      hideTitle: "收起到托盘",
      accountUnchecked: "未查询账号",
      planTooltip: (raw) => `当前订阅套餐（官方 agy CLI）：${raw}`,
      engineOfficial: "Official CLI",
      kpiFiveHour: "5小时额度",
      kpiWeekly: "每周总额度",
      kpiTokens: (rangeLabel) => `${rangeLabel} 消耗`,
      kpiHealthy: "充足",
      kpiLow: "偏低",
      kpiOffline: "纯离线",
      gaugeTitle: "核心额度",
      gauge5h: "5H",
      gaugeWk: "周",
      gaugeLeft: "剩余",
      resetsIn: (t) => `${t} 后重置`,
      quotaAvailable: "额度充足 · 状态健康",
      emptyGaugeDesc:
        "仅调用本机原版 agy /usage。零 OAuth 读取，零直连谷歌接口。",
      checkQuotaBtn: "立即查询额度",
      checkingBtn: "正在查询 agy /usage…",
      obsidianTitle: "模型额度池",
      obsidianPoolsCount: (n) => `${n} 个池`,
      obsidianZeroOauth: "0 OAuth",
      obsidianRefreshTitle: "立即刷新官方额度",
      obsidianDetailTitle: "查看全部模型明细",
      analyticsTitle: "Token 消耗趋势",
      rangeToday: "今日",
      range7d: "7D",
      range30d: "30D",
      srcAll: "全部消耗",
      srcAgy: "Antigravity",
      srcGemini: "Gemini CLI",
      chartMetricTotal: "本地消耗",
      chartMetricBreakdown: "今日构成",
      turnsCount: (n) => `${n} 轮对话`,
      avgPrefix: (v) => `均 ${v}`,
      tokInput: "输入",
      tokOutput: "输出",
      tokReason: "思考",
      tokCache: "缓存",
      tokensScanning: "正在纯离线扫描本地 ~/.gemini 日志…",
      tokensEmpty: "当前时间范围暂无本地 Token 消耗记录。",
      poolsCardTitle: "官方模型额度池",
      poolsCardBadge: "本地 PTY",
      leaderboardTitle: "模型消耗排行",
      leaderboardBadge: (range) => `${range} · 纯离线`,
      fiveHourLabel: "5 小时滚动额度",
      weeklyLabel: "每周总额度",
      usedPrefix: (pct) => `已用 ${pct}%`,
      modelsCount: (n) => `${n} 个模型`,
      settingsLanguage: "界面语言",
      settingsLanguageAuto: "跟随系统",
      settingsLanguageManual: "手动指定",
      langAuto: "跟随系统",
      settingsRefresh: "自动刷新策略",
      settingsRefreshBadge: "最安全：手动",
      intervalManual: "手动",
      helpRefreshHtml:
        "手动模式零后台唤醒；可选低频自动通过官方 <code>agy /usage</code> 更新。",
      trustTitle: "零封号风险 · 合规架构保障",
      trustDesc:
        "查额度仅驱动本机原版 agy CLI；Token 统计纯离线扫描 ~/.gemini 本地日志，零 Keychain 读取、零第三方联网。",
      settingsDisplay: "显示与路径",
      trayTitleLabel: "顶部状态栏显示剩余百分比",
      trayTitleSub: "仅 macOS 顶部菜单栏生效",
      maskAccountLabel: "隐私模式（遮罩邮箱）",
      maskAccountSub: "截图或录屏时自动隐藏真实邮箱",
      customPathLabel: "自定义 agy 可执行文件路径",
      customPathPlaceholder: "留空自动探测 (~/.local/bin/agy)",
      detectedCli: (p) => `已探测官方 CLI: ${p}`,
      notDetectedCli: "未自动检测到 agy，请在上方手动指定路径",
      saveBtn: "保存",
      backBtn: "返回",
      quitBtn: "退出程序",
      statusRefreshing: "正在调用官方 agy /usage…",
      statusScanning: "正在纯离线扫描本地日志…",
      statusCooldown: (s) => `冷却保护中，请 ${s}s 后重试`,
      statusManual: "手动模式 · 零后台轮询 · 本地离线 Token 统计",
      statusAuto: (m) => `低频自动刷新（每 ${m} 分钟）· 本地离线统计`,
      updatedPrefix: (rel) => `更新于 ${rel}`,
      notChecked: "尚未查询",
      justNow: "刚刚",
      secsAgo: (n) => `${n}s 前`,
      minsAgo: (n) => `${n}m 前`,
      hoursAgo: (n) => `${n}h 前`,
      daysAgo: (n) => `${n}d 前`,
      weekdays: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
      saveFailed: (e) => `保存设置失败: ${e}`,
      refreshFailed: (e) => `刷新失败: ${e}`,
    },
  };

  const state = {
    view: null,
    activeView: "overview", // "overview" | "models" | "settings"
    gaugeWindow: "5h", // "5h" | "weekly"
    tokenRange: "last_7d", // "today" | "last_7d" | "last_30d"
    tokenSource: "all", // "all" | "antigravity" | "gemini"
    selectedBarIdx: null,
    currentSeries: [],
    tokenReport: null,
    tokenScanning: false,
    showTokenLoading: false,
    tokenError: null,
    pinned: false,
    lang: "en",
    lastQuotaKey: "",
    saveQueue: Promise.resolve(),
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
      .replace(/"/g, "&quot;");
  }

  function clampPct(v) {
    return Math.max(0, Math.min(100, Number(v) || 0));
  }

  function formatCompactPct(v) {
    const n = clampPct(v);
    if (n === 100 || n === 0) return `${n.toFixed(0)}%`;
    return `${n.toFixed(1)}%`;
  }

  function trimTrailingZero(str) {
    return str.replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
  }

  function formatTokens(n) {
    const num = Number(n) || 0;
    if (state.lang === "zh") {
      if (num >= 1e8) {
        const yi = num / 1e8;
        if (yi >= 100) return `${trimTrailingZero(yi.toFixed(1))}亿`;
        if (yi >= 10) return `${yi.toFixed(1)}亿`;
        return `${yi.toFixed(2)}亿`;
      }
      if (num >= 1e4) {
        const wan = num / 1e4;
        if (wan >= 100) return `${Math.round(wan)}万`;
        return `${trimTrailingZero(wan.toFixed(1))}万`;
      }
      return String(Math.round(num));
    }

    if (num >= 1e9) return `${(num / 1e9).toFixed(2)}B`;
    if (num >= 1e6) return `${(num / 1e6).toFixed(num >= 1e8 ? 1 : 2)}M`;
    if (num >= 1e3) return `${(num / 1e3).toFixed(num >= 1e5 ? 0 : 1)}K`;
    return String(Math.round(num));
  }

  function formatAxisTokens(n) {
    const num = Number(n) || 0;
    if (num === 0) return "0";
    if (state.lang === "zh") {
      if (num >= 1e8) {
        const yi = num / 1e8;
        return `${trimTrailingZero(yi >= 10 ? yi.toFixed(0) : yi.toFixed(1))}亿`;
      }
      if (num >= 1e4) {
        const wan = num / 1e4;
        return `${trimTrailingZero(wan >= 10 ? wan.toFixed(0) : wan.toFixed(1))}万`;
      }
      return String(Math.round(num));
    }

    if (num >= 1e9) return `${(num / 1e9).toFixed(num % 1e9 === 0 ? 0 : 1)}B`;
    if (num >= 1e6) return `${(num / 1e6).toFixed(num >= 1e7 ? 0 : 1)}M`;
    if (num >= 1e3) return `${Math.round(num / 1e3)}K`;
    return String(Math.round(num));
  }

  function measurePillTextWidth(text) {
    let w = 0;
    for (const ch of String(text)) {
      w += ch.charCodeAt(0) > 255 ? 10.2 : 6.2;
    }
    return w;
  }

  function maskEmail(email) {
    if (!email) return "";
    const parts = email.split("@");
    if (parts.length !== 2) return "***";
    const local = parts[0];
    const shown = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
    return `${shown}***@${parts[1]}`;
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

  function getPrimaryGroup(snapshot) {
    if (!snapshot || !snapshot.groups || !snapshot.groups.length) return null;
    return (
      snapshot.groups.find((g) => (g.name || "").toLowerCase().includes("gemini")) ||
      snapshot.groups[0]
    );
  }

  function getActiveRangeData() {
    if (!state.tokenReport) return null;
    return state.tokenReport[state.tokenRange] || state.tokenReport.last_7d;
  }

  function getSourceTotals(rangeData) {
    if (!rangeData) return null;
    if (state.tokenSource === "antigravity") return rangeData.antigravity;
    if (state.tokenSource === "gemini") return rangeData.gemini;
    return rangeData.totals;
  }

  function applyStaticStrings() {
    const dict = t();
    document.documentElement.lang = dict.htmlLang;

    $("nav-overview-label").textContent = dict.navOverview;
    $("nav-models-label").textContent = dict.navModels;
    $("nav-settings-label").textContent = dict.navSettings;
    $("hero-page-title").textContent = dict.pageTitle;

    $("btn-github").title = dict.githubTitle;
    $("btn-pin").title = dict.pinTitle;
    $("btn-mask").title = dict.maskTitle;
    $("btn-refresh").title = dict.refreshTitle;
    $("btn-hide").title = dict.hideTitle;

    $("lbl-language").textContent = dict.settingsLanguage;
    $("btn-lang-auto").textContent = dict.langAuto;
    $("lbl-refresh").textContent = dict.settingsRefresh;
    $("badge-refresh").textContent = dict.settingsRefreshBadge;
    $("btn-int-manual").textContent = dict.intervalManual;
    $("help-refresh").innerHTML = dict.helpRefreshHtml;
    $("trust-title").textContent = dict.trustTitle;
    $("trust-desc").textContent = dict.trustDesc;
    $("lbl-display-section").textContent = dict.settingsDisplay;
    $("lbl-tray-title").textContent = dict.trayTitleLabel;
    $("sub-tray-title").textContent = dict.trayTitleSub;
    $("lbl-mask-account").textContent = dict.maskAccountLabel;
    $("sub-mask-account").textContent = dict.maskAccountSub;
    $("lbl-agy-path").textContent = dict.customPathLabel;
    $("opt-agy-path").placeholder = dict.customPathPlaceholder;
    $("btn-save-path").textContent = dict.saveBtn;
    $("btn-back").textContent = dict.backBtn;
    $("btn-quit").textContent = dict.quitBtn;
  }

  function formatPlanTier(rawPlan) {
    const raw = String(rawPlan || "").trim();
    if (!raw) return null;
    const lower = raw.toLowerCase();

    // Compact display label while preserving exact tier distinction (Pro / Ultra Light / Ultra 5x / Ultra 20x / Ultra / Plus / Free)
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

    if (/ultra/i.test(lower)) {
      label = /20x/i.test(lower) ? "Ultra 20x" : "AI Ultra";
      return {
        label,
        raw,
        tierClass: "tier-ultra",
        icon: `<svg viewBox="0 0 14 14" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M7 1l1.6 3.9 3.9 1.6-3.9 1.6L7 12l-1.6-3.9L1.5 6.5l3.9-1.6L7 1Z"/></svg>`,
      };
    }

    if (/\bpro\b/i.test(lower)) {
      return {
        label: "AI Pro",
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

    return {
      label,
      raw,
      tierClass: "tier-basic",
      icon: "",
    };
  }

  function renderHeroRibbon(view) {
    const dict = t();
    const snap = view?.snapshot;
    const primary = getPrimaryGroup(snap);
    const mask = !!view?.settings?.mask_account;

    const rawEmail = snap?.account || "";
    const shownEmail = rawEmail
      ? mask
        ? maskEmail(rawEmail)
        : rawEmail
      : dict.accountUnchecked;
    $("tag-account").textContent = shownEmail;

    const planEl = $("tag-plan");
    const planInfo = formatPlanTier(snap?.plan);
    if (planInfo) {
      planEl.className = `tag-pill tag-plan ${planInfo.tierClass}`;
      planEl.innerHTML = `${planInfo.icon}${escapeHtml(planInfo.label)}`;
      planEl.title = dict.planTooltip(planInfo.raw);
    } else {
      planEl.className = "tag-pill tag-plan hidden";
      planEl.textContent = "";
      planEl.title = "";
    }

    const cliLabel = snap?.cli_version
      ? `agy v${snap.cli_version}`
      : dict.engineOfficial;
    const healthy = !view?.last_error && !view?.refreshing;
    $("tag-engine").innerHTML = `<span class="tag-dot ${healthy ? "healthy" : ""}"></span>${escapeHtml(cliLabel)}`;

    // 3 inline KPIs on the right (identical rhythm to Healthsnap top KPI ribbon)
    const fivePct = primary?.five_hour?.remaining_percent;
    const wkPct = primary?.weekly?.remaining_percent;
    const rangeData = getActiveRangeData();
    const totals = getSourceTotals(rangeData);

    const fiveVal = fivePct != null ? formatCompactPct(fivePct) : "--";
    const wkVal = wkPct != null ? formatCompactPct(wkPct) : "--";
    const tokVal = totals ? formatTokens(totals.total_tokens) : state.tokenScanning ? "…" : "--";

    const fiveBadge =
      fivePct != null
        ? `<span class="kpi-badge ${fivePct > 35 ? "ok" : ""}">${
            fivePct > 35 ? dict.kpiHealthy : dict.kpiLow
          }</span>`
        : "";

    $("inline-kpis").innerHTML = `
      <div class="kpi-item">
        <span class="kpi-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
            <path d="M8 2.2A5.8 5.8 0 1 1 2.2 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            <path d="M8 5v3.2l2.1 1.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </span>
        <div class="kpi-meta">
          <div class="kpi-val-row">
            <span class="kpi-val">${escapeHtml(fiveVal)}</span>
            ${fiveBadge}
          </div>
          <span class="kpi-label">${escapeHtml(dict.kpiFiveHour)}</span>
        </div>
      </div>

      <div class="kpi-item">
        <span class="kpi-icon" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
            <rect x="2.5" y="3.2" width="11" height="10.2" rx="2.2" stroke="currentColor" stroke-width="1.5"/>
            <path d="M5.2 2v2.4M10.8 2v2.4M2.5 6.8h11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          </svg>
        </span>
        <div class="kpi-meta">
          <div class="kpi-val-row">
            <span class="kpi-val">${escapeHtml(wkVal)}</span>
          </div>
          <span class="kpi-label">${escapeHtml(dict.kpiWeekly)}</span>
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
            <span class="kpi-val">${escapeHtml(tokVal)}</span>
            <span class="kpi-unit">${escapeHtml(dict.kpiOffline)}</span>
          </div>
          <span class="kpi-label">${escapeHtml(dict.kpiTokens(getRangeLabel(state.tokenRange)))}</span>
        </div>
      </div>
    `;
  }

  function buildSegmentedGaugeSvg(pct) {
    const totalTicks = 26;
    const filledTicks = Math.round((clampPct(pct) / 100) * totalTicks);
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
      const active = i < filledTicks;
      const stroke = active ? "#FF4522" : "#E4E6EC";
      const opacity = active ? (0.82 + (i / totalTicks) * 0.18).toFixed(2) : "1";
      ticksSvg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="5.3" stroke-linecap="round" />`;
    }

    return `
      <svg class="gauge-svg" viewBox="0 0 224 122" aria-hidden="true">
        ${ticksSvg}
      </svg>
    `;
  }

  function renderGaugeCard(view) {
    const dict = t();
    const snap = view?.snapshot;
    const primary = getPrimaryGroup(snap);
    const card = $("gauge-card");

    if (!primary) {
      card.innerHTML = `
        <div class="card-head">
          <h2 class="card-title">${escapeHtml(dict.gaugeTitle)}</h2>
          <span class="chip-muted">0 OAuth</span>
        </div>
        <div class="gauge-empty">
          ${buildSegmentedGaugeSvg(0)}
          <p class="gauge-empty-sub">${escapeHtml(dict.emptyGaugeDesc)}</p>
          <button type="button" class="pill-btn-dark" id="btn-inline-check" ${view?.refreshing ? "disabled" : ""}>
            ${escapeHtml(view?.refreshing ? dict.checkingBtn : dict.checkQuotaBtn)}
          </button>
        </div>
      `;
      const btn = $("btn-inline-check");
      if (btn) btn.addEventListener("click", () => handleManualRefresh());
      return;
    }

    const win =
      state.gaugeWindow === "weekly"
        ? primary.weekly || primary.five_hour
        : primary.five_hour || primary.weekly;
    const pct = win ? clampPct(win.remaining_percent) : 0;
    const resetText = win?.resets_in
      ? dict.resetsIn(win.resets_in)
      : dict.quotaAvailable;

    card.innerHTML = `
      <div class="card-head">
        <h2 class="card-title">${escapeHtml(dict.gaugeTitle)}</h2>
        <div class="gauge-head-right">
          <div class="gauge-toggle" role="radiogroup">
            <button type="button" class="gauge-toggle-btn ${state.gaugeWindow === "5h" ? "active" : ""}" data-gw="5h">${escapeHtml(dict.gauge5h)}</button>
            <button type="button" class="gauge-toggle-btn ${state.gaugeWindow === "weekly" ? "active" : ""}" data-gw="weekly">${escapeHtml(dict.gaugeWk)}</button>
          </div>
          <button type="button" class="gauge-arrow-btn" id="btn-gauge-models" title="${escapeHtml(dict.obsidianDetailTitle)}">
            <svg viewBox="0 0 16 16" width="11" height="11" fill="none">
              <path d="M5 11L11 5M6.2 5H11v4.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
      </div>

      <div class="gauge-stage">
        ${buildSegmentedGaugeSvg(pct)}
        <div class="gauge-center">
          <span class="gauge-num">${escapeHtml(formatCompactPct(pct))}</span><span class="gauge-unit">${escapeHtml(dict.gaugeLeft)}</span>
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

    card.querySelectorAll(".gauge-toggle-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.gaugeWindow = btn.dataset.gw;
        renderGaugeCard(state.view);
      });
    });
    const arrowBtn = $("btn-gauge-models");
    if (arrowBtn) {
      arrowBtn.addEventListener("click", () => switchView("models"));
    }
  }

  function renderObsidianCard(view) {
    const dict = t();
    const snap = view?.snapshot;
    const groups = snap?.groups || [];
    const badgeText = groups.length
      ? dict.obsidianPoolsCount(groups.length)
      : dict.obsidianZeroOauth;

    const poolRows = groups.slice(0, 2).map((g) => {
      const shortName = (g.name || "")
        .replace(/\s+MODELS$/i, "")
        .replace(/CLAUDE AND GPT/i, "Claude & GPT")
        .replace(/GEMINI/i, "Gemini");
      const h5 = g.five_hour ? formatCompactPct(g.five_hour.remaining_percent) : "--";
      const wk = g.weekly ? formatCompactPct(g.weekly.remaining_percent) : "--";
      return `
        <div class="obsidian-pool-row">
          <span class="obsidian-pool-name">${escapeHtml(shortName)}</span>
          <span class="obsidian-pool-vals">
            <span>5H ${escapeHtml(h5)}</span>
            <span class="obsidian-pool-dim">·</span>
            <span>W ${escapeHtml(wk)}</span>
          </span>
        </div>
      `;
    });

    const bodyHtml = poolRows.length
      ? `<div class="obsidian-pools">${poolRows.join("")}</div>`
      : `<div class="obsidian-pools"><div class="obsidian-pool-row"><span class="obsidian-pool-name">${escapeHtml(
          view?.agy_detected_path || "agy /usage"
        )}</span></div></div>`;

    $("obsidian-card").innerHTML = `
      <div class="obsidian-top">
        <div class="obsidian-title">${escapeHtml(dict.obsidianTitle).replace("\n", "<br/>")}</div>
        <span class="obsidian-outline-pill">${escapeHtml(badgeText)}</span>
      </div>

      ${bodyHtml}

      <div class="obsidian-bottom">
        <div class="obsidian-actions">
          <button type="button" class="obsidian-circle-btn" id="btn-obs-refresh" title="${escapeHtml(dict.obsidianRefreshTitle)}">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
              <path d="M13.2 8A5.2 5.2 0 1 1 11.7 4.3M13.2 2.5v2.4h-2.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
          <button type="button" class="obsidian-circle-btn" id="btn-obs-models" title="${escapeHtml(dict.obsidianDetailTitle)}">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
              <path d="M4.8 11.2L11.2 4.8M6.2 4.8h5v5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
        <div class="obsidian-dots" aria-hidden="true">
          <span class="obsidian-dot active"></span>
          <span class="obsidian-dot"></span>
          <span class="obsidian-dot"></span>
        </div>
      </div>
    `;

    $("btn-obs-refresh").addEventListener("click", () => handleManualRefresh());
    $("btn-obs-models").addEventListener("click", () => switchView("models"));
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
    // Handle Jan looking back into Dec of previous year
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

    // For Today: 1 day alone is sparse, so render a 4-capsule breakdown chart (Input / Cache / Output / Think)
    if (state.tokenRange === "today") {
      return [
        { label: dict.tokInput, detail: dict.tokInput, value: sourceTotals.input_tokens || 0 },
        { label: dict.tokCache, detail: dict.tokCache, value: sourceTotals.cached_input_tokens || 0 },
        { label: dict.tokOutput, detail: dict.tokOutput, value: sourceTotals.output_tokens || 0 },
        { label: dict.tokReason, detail: dict.tokReason, value: sourceTotals.reasoning_tokens || 0 },
      ];
    }

    const daily = rangeData.daily || [];
    const pickVal = (d) => {
      if (state.tokenSource === "antigravity") return d.antigravity_tokens || 0;
      if (state.tokenSource === "gemini") return d.gemini_tokens || 0;
      return d.total_tokens || 0;
    };

    if (state.tokenRange === "last_7d") {
      return daily.map((d) => {
        const dt = parseMonthDayDate(d.date);
        const wd = dt ? dict.weekdays[dt.getDay()] : d.date;
        const mmdd = d.date.length === 10 ? d.date.slice(5) : d.date;
        return {
          label: wd,
          detail: mmdd,
          value: pickVal(d),
        };
      });
    }

    // For 30D: bucket into 10 clean 3-day capsules so bars stay thick, rounded & sculptural
    const buckets = [];
    const chunkSize = 3;
    for (let i = 0; i < daily.length; i += chunkSize) {
      const slice = daily.slice(i, i + chunkSize);
      const sum = slice.reduce((acc, item) => acc + pickVal(item), 0);
      const firstRaw = slice[0]?.date || "";
      const lastRaw = slice[slice.length - 1]?.date || "";
      const first = firstRaw.length === 10 ? firstRaw.slice(5) : firstRaw;
      const last = lastRaw.length === 10 ? lastRaw.slice(5) : lastRaw;
      buckets.push({
        label: first.replace("-", "/"),
        detail: first === last ? first : `${first}~${last}`,
        value: sum,
      });
    }
    return buckets;
  }

  function renderHatchedCapsuleSvg(series, selectedIdx) {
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

    // 4 clean rounded Y ticks + subtle floor baseline
    const yTicks = [0, maxVal / 3, (maxVal * 2) / 3, maxVal];
    let yAxisSvg = `<line x1="${padL}" y1="${(padT + plotH).toFixed(1)}" x2="${W - padR}" y2="${(padT + plotH).toFixed(1)}" stroke="#141518" stroke-opacity="0.06" stroke-width="1" />`;
    yTicks.forEach((v, idx) => {
      const y = (padT + plotH - (v / maxVal) * plotH).toFixed(1);
      yAxisSvg += `<text x="${padL - 8}" y="${Number(y) + 3.5}" text-anchor="end" font-size="9.5" font-family="SF Mono, ui-monospace, Consolas, Menlo, monospace" fill="#9CA3AF">${escapeHtml(
        idx === 0 ? "0" : formatAxisTokens(v)
      )}</text>`;
    });

    // Sculptural capsule bars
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
      const fill =
        item.value === 0
          ? "#ECEEF2"
          : isSelected
            ? "#FF4522"
            : "url(#hatch-capsule)";
      const labelColor = isSelected ? "#141518" : "#8B919D";
      const labelWeight = isSelected ? "700" : "500";
      const fontSize = count > 8 ? "8.5" : "10";

      barsSvg += `
        <g class="bar-hit ${isSelected ? "selected" : ""}" data-bar-idx="${i}">
          <rect x="${(cx - slotW / 2).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH + padB}" fill="transparent" />
          <rect class="bar-shape" x="${x}" y="${y}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="${rx}" ry="${rx}" fill="${fill}" />
          <text class="bar-label" x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="${fontSize}" font-weight="${labelWeight}" fill="${labelColor}">${escapeHtml(item.label)}</text>
        </g>
      `;
    });

    // Horizontal dashed average reference line + solid black pill tag on the right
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
        <line x1="${padL}" y1="${avgY.toFixed(1)}" x2="${tagX - 5}" y2="${avgY.toFixed(1)}" stroke="#8B919D" stroke-opacity="0.55" stroke-width="1.2" stroke-dasharray="2.5 3.5" />
        <rect x="${tagX.toFixed(1)}" y="${(avgY - 9.5).toFixed(1)}" width="${tagW.toFixed(1)}" height="19" rx="9.5" fill="#141518" />
        <text x="${(tagX + tagW / 2).toFixed(1)}" y="${(avgY + 3.4).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="600" font-family="SF Mono, ui-monospace, Consolas, Menlo, monospace" fill="#FFFFFF">${escapeHtml(tagText)}</text>
      `;
    }

    return `
      <svg class="capsule-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        <defs>
          <pattern id="hatch-capsule" width="6" height="6" patternTransform="rotate(-45)" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill="#E7E9EF" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#C9CED8" stroke-width="2" />
          </pattern>
        </defs>
        ${yAxisSvg}
        ${barsSvg}
        ${avgOverlaySvg}
      </svg>
    `;
  }

  function renderAnalyticsCard() {
    const dict = t();
    const card = $("analytics-card");
    const rangeData = getActiveRangeData();
    const totals = getSourceTotals(rangeData);

    const headerHtml = `
      <div class="card-head">
        <h2 class="card-title">${escapeHtml(dict.analyticsTitle)}</h2>
        <div class="range-pills" role="radiogroup">
          <button type="button" class="range-btn ${state.tokenRange === "today" ? "active" : ""}" data-range="today">${escapeHtml(dict.rangeToday)}</button>
          <button type="button" class="range-btn ${state.tokenRange === "last_7d" ? "active" : ""}" data-range="last_7d">${escapeHtml(dict.range7d)}</button>
          <button type="button" class="range-btn ${state.tokenRange === "last_30d" ? "active" : ""}" data-range="last_30d">${escapeHtml(dict.range30d)}</button>
        </div>
      </div>

      <div class="source-tabs" role="tablist">
        <button type="button" class="source-pill ${state.tokenSource === "all" ? "active" : ""}" data-src="all">${escapeHtml(dict.srcAll)}</button>
        <button type="button" class="source-pill ${state.tokenSource === "antigravity" ? "active" : ""}" data-src="antigravity">${escapeHtml(dict.srcAgy)}</button>
        <button type="button" class="source-pill ${state.tokenSource === "gemini" ? "active" : ""}" data-src="gemini">${escapeHtml(dict.srcGemini)}</button>
      </div>
    `;

    if (state.tokenScanning && !state.tokenReport) {
      card.innerHTML = `
        ${headerHtml}
        <div class="inline-state-box">
          ${state.showTokenLoading ? '<div class="pulse-bar"></div>' : ""}
          <span>${escapeHtml(dict.tokensScanning)}</span>
        </div>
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
    const selectedIdx =
      state.selectedBarIdx != null && state.selectedBarIdx < series.length
        ? state.selectedBarIdx
        : peakIdx;
    const selectedItem = series[selectedIdx] || series[0];

    const metricLabel =
      state.tokenRange === "today"
        ? dict.chartMetricBreakdown
        : dict.chartMetricTotal;

    card.innerHTML = `
      ${headerHtml}

      <div class="chart-subbar">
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

      <div class="chart-stage">
        ${renderHatchedCapsuleSvg(series, selectedIdx)}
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

    wireAnalyticsControls(card);
  }

  function wireAnalyticsControls(card) {
    card.querySelectorAll(".range-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tokenRange = btn.dataset.range;
        state.selectedBarIdx = null;
        renderHeroRibbon(state.view);
        renderAnalyticsCard();
        renderModelsView(state.view);
      });
    });

    card.querySelectorAll(".source-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.tokenSource = btn.dataset.src;
        state.selectedBarIdx = null;
        renderHeroRibbon(state.view);
        renderAnalyticsCard();
      });
    });

    card.querySelectorAll(".bar-hit").forEach((el) => {
      el.addEventListener("click", () => {
        const nextIdx = Number(el.dataset.barIdx);
        state.selectedBarIdx = nextIdx;
        // Update bar selection in-place without tearing down the SVG DOM/pattern cache
        card.querySelectorAll(".bar-hit").forEach((node) => {
          const idx = Number(node.dataset.barIdx);
          const item = state.currentSeries[idx];
          const isSel = idx === nextIdx;
          node.classList.toggle("selected", isSel);
          const shape = node.querySelector(".bar-shape");
          if (shape && item) {
            shape.setAttribute(
              "fill",
              item.value === 0 ? "#ECEEF2" : isSel ? "#FF4522" : "url(#hatch-capsule)"
            );
          }
          const lbl = node.querySelector(".bar-label");
          if (lbl) {
            lbl.setAttribute("fill", isSel ? "#141518" : "#8B919D");
            lbl.setAttribute("font-weight", isSel ? "700" : "500");
          }
        });
        const readout = card.querySelector(".chart-selected-readout");
        const chosen = state.currentSeries[nextIdx];
        if (readout && chosen) {
          readout.textContent = `${chosen.detail} · ${formatTokens(chosen.value)}`;
        }
      });
    });
  }

  function renderHatchedQuotaBar(label, win, isAccent) {
    const dict = t();
    if (!win) return "";
    const pct = clampPct(win.remaining_percent);
    const used = Math.max(0, 100 - pct).toFixed(2);
    const resetText = win.resets_in ? dict.resetsIn(win.resets_in) : dict.quotaAvailable;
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

  function renderModelsView(view) {
    const dict = t();
    const snap = view?.snapshot;
    const poolsCard = $("pools-card");
    const leaderCard = $("leaderboard-card");

    const groups = snap?.groups || [];
    if (!groups.length) {
      poolsCard.innerHTML = `
        <div class="card-head">
          <h2 class="card-title">${escapeHtml(dict.poolsCardTitle)}</h2>
          <span class="chip-muted">${escapeHtml(dict.poolsCardBadge)}</span>
        </div>
        <div class="inline-state-box">
          <span>${escapeHtml(dict.emptyGaugeDesc)}</span>
          <button type="button" class="pill-btn-dark" id="btn-models-check">${escapeHtml(dict.checkQuotaBtn)}</button>
        </div>
      `;
      const btn = $("btn-models-check");
      if (btn) btn.addEventListener("click", () => handleManualRefresh());
    } else {
      const boxes = groups
        .map((g, idx) => {
          const modelsLine = (g.models || []).join(" · ");
          return `
            <div class="pool-box">
              <div class="pool-box-head">
                <span class="pool-box-title">${escapeHtml(g.name)}</span>
                <span class="chip-muted">${escapeHtml(dict.modelsCount((g.models || []).length))}</span>
              </div>
              ${modelsLine ? `<div class="pool-models-list">${escapeHtml(modelsLine)}</div>` : ""}
              ${renderHatchedQuotaBar(dict.fiveHourLabel, g.five_hour, idx === 0)}
              ${renderHatchedQuotaBar(dict.weeklyLabel, g.weekly, false)}
            </div>
          `;
        })
        .join("");

      const planInfo = formatPlanTier(snap?.plan);
      const planChipHtml = planInfo
        ? `<span class="tag-pill tag-plan ${planInfo.tierClass}" title="${escapeHtml(
            dict.planTooltip(planInfo.raw)
          )}">${planInfo.icon}${escapeHtml(planInfo.label)}</span>`
        : "";

      poolsCard.innerHTML = `
        <div class="card-head">
          <h2 class="card-title">${escapeHtml(dict.poolsCardTitle)}</h2>
          <div class="card-head-chips">
            ${planChipHtml}
            <span class="chip-muted">${escapeHtml(dict.poolsCardBadge)}</span>
          </div>
        </div>
        <div class="scroll-stack">${boxes}</div>
      `;
    }

    // Right card: Top Models Leaderboard
    const rangeData = getActiveRangeData();
    const models = (rangeData?.models || []).slice(0, 6);
    if (!models.length) {
      leaderCard.innerHTML = `
        <div class="card-head">
          <h2 class="card-title">${escapeHtml(dict.leaderboardTitle)}</h2>
          <span class="chip-muted">${escapeHtml(dict.leaderboardBadge(getRangeLabel(state.tokenRange)))}</span>
        </div>
        <div class="inline-state-box">
          <span>${escapeHtml(state.tokenScanning ? dict.tokensScanning : dict.tokensEmpty)}</span>
        </div>
      `;
    } else {
      const maxTok = Math.max(...models.map((m) => m.totals.total_tokens), 1);
      const rows = models
        .map((m, idx) => {
          const pct = Math.max(4, (m.totals.total_tokens / maxTok) * 100);
          const isTop = idx === 0;
          return `
            <div class="model-leader-row ${isTop ? "top-one" : ""}">
              <div class="hatched-bar-top">
                <span class="model-name-mono">${escapeHtml(m.model)}</span>
                <span class="hatched-bar-val">${escapeHtml(formatTokens(m.totals.total_tokens))}</span>
              </div>
              <div class="hatched-track">
                <div class="hatched-fill ${isTop ? "accent" : ""}" style="width:${pct.toFixed(1)}%"></div>
              </div>
              <div class="hatched-bar-sub">
                <span>${escapeHtml(dict.tokInput)} ${escapeHtml(formatTokens(m.totals.input_tokens))} · ${escapeHtml(dict.tokCache)} ${escapeHtml(formatTokens(m.totals.cached_input_tokens))}</span>
                <span>${escapeHtml(dict.turnsCount(m.totals.turns))}</span>
              </div>
            </div>
          `;
        })
        .join("");

      leaderCard.innerHTML = `
        <div class="card-head">
          <h2 class="card-title">${escapeHtml(dict.leaderboardTitle)}</h2>
          <span class="chip-muted">${escapeHtml(dict.leaderboardBadge(getRangeLabel(state.tokenRange)))}</span>
        </div>
        <div class="scroll-stack">${rows}</div>
      `;
    }
  }

  function renderSettings(view) {
    if (!view) return;
    const dict = t();
    const s = view.settings;

    const langPref = s.language || "auto";
    $("badge-language").textContent =
      langPref === "auto" ? dict.settingsLanguageAuto : dict.settingsLanguageManual;

    document.querySelectorAll("#language-segmented .seg-item").forEach((btn) => {
      const active = btn.dataset.lang === langPref;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    document.querySelectorAll("#interval-segmented .seg-item").forEach((btn) => {
      const val = Number(btn.dataset.interval);
      const active = val === Number(s.refresh_interval_minutes || 0);
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    $("opt-tray-title").checked = !!s.show_tray_title;
    $("opt-mask-account").checked = !!s.mask_account;
    if (document.activeElement !== $("opt-agy-path")) {
      $("opt-agy-path").value = s.custom_agy_path || "";
    }
    $("detected-path-text").textContent = view.agy_detected_path
      ? dict.detectedCli(view.agy_detected_path)
      : dict.notDetectedCli;
  }

  function renderStatusbar(view) {
    const dict = t();
    if (view?.refreshing) {
      $("status-text").textContent = dict.statusRefreshing;
    } else if (state.tokenScanning) {
      $("status-text").textContent = dict.statusScanning;
    } else if (view?.cooldown_remaining_secs) {
      $("status-text").textContent = dict.statusCooldown(view.cooldown_remaining_secs);
    } else {
      const mins = view?.settings?.refresh_interval_minutes || 0;
      $("status-text").textContent = mins > 0 ? dict.statusAuto(mins) : dict.statusManual;
    }

    const updatedIso = view?.snapshot?.fetched_at || state.tokenReport?.scanned_at;
    $("updated-time").textContent = updatedIso
      ? dict.updatedPrefix(formatRelativeTime(updatedIso))
      : dict.notChecked;
  }

  function syncChromeStatus(view) {
    const err = view?.last_error || state.tokenError;
    if (err) {
      $("error-text").textContent = err;
      $("error-banner").classList.remove("hidden");
    } else {
      $("error-banner").classList.add("hidden");
    }
    $("btn-refresh").classList.toggle(
      "spinning",
      !!(view?.refreshing || state.showTokenLoading)
    );
  }

  function renderTokenSections() {
    if (!state.view) return;
    syncChromeStatus(state.view);
    renderHeroRibbon(state.view);
    renderAnalyticsCard();
    renderModelsView(state.view);
    renderStatusbar(state.view);
  }

  function computeQuotaRenderKey(view) {
    return JSON.stringify([
      state.lang,
      state.gaugeWindow,
      !!view?.refreshing,
      view?.agy_detected_path || "",
      view?.snapshot?.fetched_at || "",
      view?.snapshot?.groups || null,
    ]);
  }

  function renderAll(view) {
    state.view = view;
    const prevLang = state.lang;
    state.lang = resolveLanguage(view);
    state.pinned = !!view?.settings?.pinned;
    applyStaticStrings();

    syncChromeStatus(view);
    $("btn-pin").classList.toggle("active", state.pinned);
    $("btn-pin").setAttribute("aria-pressed", String(state.pinned));
    $("btn-mask").classList.toggle("active", !!view?.settings?.mask_account);

    renderHeroRibbon(view);

    const quotaKey = computeQuotaRenderKey(view);
    if (quotaKey !== state.lastQuotaKey) {
      state.lastQuotaKey = quotaKey;
      renderGaugeCard(view);
      renderObsidianCard(view);
    }

    if (prevLang !== state.lang || !$("analytics-card").childElementCount) {
      renderAnalyticsCard();
    }
    renderModelsView(view);
    renderSettings(view);
    renderStatusbar(view);
  }

  function switchView(nextView) {
    state.activeView = nextView;
    document.querySelectorAll("#pill-nav .nav-pill").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === nextView);
    });
    $("view-overview").classList.toggle("hidden", nextView !== "overview");
    $("view-models").classList.toggle("hidden", nextView !== "models");
    $("view-settings").classList.toggle("hidden", nextView !== "settings");
  }

  function saveSettingsPatch(patch) {
    if (!state.view) return Promise.resolve();
    const prevSettings = { ...state.view.settings };
    state.view = {
      ...state.view,
      settings: { ...state.view.settings, ...patch },
    };
    const nextSettings = { ...state.view.settings };

    state.saveQueue = state.saveQueue
      .catch(() => {})
      .then(async () => {
        try {
          // Backend emits `quota-state-updated`, avoiding double full re-renders.
          await invoke("update_settings", { settings: nextSettings });
        } catch (err) {
          state.view = { ...state.view, settings: prevSettings };
          renderAll(state.view);
          $("error-text").textContent = t().saveFailed(err);
          $("error-banner").classList.remove("hidden");
        }
      });
    return state.saveQueue;
  }

  function scanLocalTokens() {
    if (state.tokenScanning) return Promise.resolve();
    state.tokenScanning = true;
    state.showTokenLoading = false;
    state.tokenError = null;

    // Delay shimmer/spinner by 180ms so fast local scans never flash loading states.
    const loadingTimer = setTimeout(() => {
      if (state.tokenScanning) {
        state.showTokenLoading = true;
        renderTokenSections();
      }
    }, 180);

    return invoke("scan_token_usage")
      .then((report) => {
        state.tokenReport = report;
        state.selectedBarIdx = null;
      })
      .catch((err) => {
        state.tokenError = String(err);
      })
      .finally(() => {
        clearTimeout(loadingTimer);
        state.tokenScanning = false;
        state.showTokenLoading = false;
        renderTokenSections();
      });
  }

  async function handleManualRefresh() {
    scanLocalTokens();
    try {
      // Backend emits `quota-state-updated` immediately on start and finish.
      await invoke("refresh_quota");
    } catch (err) {
      $("error-text").textContent = t().refreshFailed(err);
      $("error-banner").classList.remove("hidden");
    }
  }

  function wireEvents() {
    document.querySelectorAll("#pill-nav .nav-pill").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    $("btn-github").addEventListener("click", async () => {
      try {
        await invoke("open_github_repo");
      } catch (err) {
        $("error-text").textContent = String(err);
        $("error-banner").classList.remove("hidden");
      }
    });

    $("btn-refresh").addEventListener("click", () => handleManualRefresh());

    $("btn-hide").addEventListener("click", async () => {
      await invoke("hide_window");
    });

    $("btn-pin").addEventListener("click", async () => {
      if (!state.view) return;
      await saveSettingsPatch({ pinned: !state.view.settings.pinned });
    });

    $("btn-mask").addEventListener("click", async () => {
      if (!state.view) return;
      await saveSettingsPatch({ mask_account: !state.view.settings.mask_account });
    });

    document.querySelectorAll("#language-segmented .seg-item").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await saveSettingsPatch({ language: btn.dataset.lang });
      });
    });

    document.querySelectorAll("#interval-segmented .seg-item").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await saveSettingsPatch({ refresh_interval_minutes: Number(btn.dataset.interval) });
      });
    });

    $("opt-tray-title").addEventListener("change", async (e) => {
      await saveSettingsPatch({ show_tray_title: e.target.checked });
    });

    $("opt-mask-account").addEventListener("change", async (e) => {
      await saveSettingsPatch({ mask_account: e.target.checked });
    });

    $("btn-save-path").addEventListener("click", async () => {
      const val = $("opt-agy-path").value.trim();
      await saveSettingsPatch({ custom_agy_path: val || null });
    });

    $("btn-back").addEventListener("click", () => switchView("overview"));

    $("btn-quit").addEventListener("click", async () => {
      await invoke("quit_app");
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (state.activeView !== "overview") {
          switchView("overview");
        } else {
          invoke("hide_window");
        }
      }
    });
  }

  function waitForPaintOrTimeout(ms = 60) {
    // Hidden WKWebView / occluded WebView2 windows may throttle requestAnimationFrame;
    // cap wait so show_main_window is guaranteed to run promptly after DOM hydration.
    return Promise.race([
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      ),
      new Promise((resolve) => setTimeout(resolve, ms)),
    ]);
  }

  async function init() {
    // Hydrate static labels synchronously before first paint to avoid empty-header jump
    state.lang = resolveLanguage(null);
    applyStaticStrings();
    wireEvents();

    await listen("quota-state-updated", (event) => {
      if (event && event.payload) {
        renderAll(event.payload);
      }
    });

    // Run initial state fetch & local token scan in parallel; wait up to 220ms for fast scans
    // so the very first visible frame already contains the complete chart with zero shimmer flash.
    const scanPromise = scanLocalTokens();
    const initial = await invoke("get_state");
    await Promise.race([
      scanPromise,
      new Promise((resolve) => setTimeout(resolve, 220)),
    ]);

    renderAll(initial);
    await waitForPaintOrTimeout(60);
    await invoke("show_main_window");

    setInterval(() => {
      if (state.view) renderStatusbar(state.view);
    }, 30_000);
  }

  init().catch((err) => {
    $("error-text").textContent = String(err);
    $("error-banner").classList.remove("hidden");
    invoke("show_main_window").catch(() => {});
  });
})();
