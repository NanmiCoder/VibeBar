(() => {
  const { invoke } = window.__TAURI__.core;
  const { listen } = window.__TAURI__.event;

  const I18N = {
    en: {
      htmlLang: "en",
      safetyTitle:
        "Quota uses official agy CLI /usage; Token consumption scans local logs offline. Zero OAuth reads, zero direct Google API requests.",
      pinTitle: "Pin on top",
      settingsTitle: "Settings",
      refreshQuotaTitle: "Refresh quota (official agy /usage)",
      refreshTokensTitle: "Rescan local logs (offline)",
      hideTitle: "Hide to tray",
      maskTitle: "Privacy mask: hide or show account email",
      tabQuota: "Quota",
      tabTokens: "Local Tokens",
      accountPlaceholder: "Click refresh to check quota",
      emptyTitle: "Check quota safely via official CLI",
      emptyDescHtml:
        "Runs your unmodified local <code>agy</code> binary and invokes built-in <code>/usage</code>. Never reads OS Keychain, never touches OAuth tokens, and makes zero third-party HTTP calls.",
      checkQuotaBtn: "Check Quota Now",
      checkingBtn: "Querying official agy /usage…",
      detectedCli: (p) => `Detected official CLI: ${p}`,
      notDetectedCli: "Official agy CLI not auto-detected — set path in Settings",
      heroUnit: "left",
      resetsIn: (t) => `Resets in ${t}`,
      quotaAvailable: "Quota available",
      fiveHourLabel: "5-Hour Rolling",
      weeklyLabel: "Weekly Limit",
      usedPrefix: (pct) => `Used ${pct}%`,
      modelsCount: (n) => `${n} models`,
      rangeToday: "Today",
      offlinePill: "Offline Scan · 0 Net",
      tokensScanning: "Scanning local ~/.gemini logs…",
      tokensEyebrow: (label) => `LOCAL TOKENS · ${label}`,
      tokensTurns: (n) => `${n} turns`,
      tokInput: "Input",
      tokCache: "Cache",
      tokOutput: "Output",
      tokReason: "Think",
      topModelsLabel: "TOP MODELS",
      tokensEmpty:
        "No Antigravity or Gemini CLI token logs found in this window. Use agy or gemini locally, then click refresh to rescan.",
      settingsLanguage: "Language",
      settingsLanguageAutoBadge: "Follows system",
      settingsLanguageManualBadge: "Manual",
      langAuto: "System",
      settingsRefresh: "Auto-Refresh Policy",
      settingsRefreshBadge: "Safest: Manual",
      intervalManual: "Manual",
      helpRefreshHtml:
        "Manual mode keeps 0 background wakeups. Optional intervals run official <code>agy /usage</code> at low frequency.",
      trayTitleLabel: "Menu bar percentage",
      trayTitleSub: "macOS top menu bar only",
      maskAccountLabel: "Privacy mode (mask email)",
      maskAccountSub: "Hide account address for screenshots & streaming",
      customPathLabel: "Custom agy binary path",
      customPathPlaceholder: "Auto-detect (~/.local/bin/agy)",
      saveBtn: "Save",
      backBtn: "Back",
      quitBtn: "Quit",
      statusRefreshing: "Querying official agy /usage…",
      statusScanningTokens: "Scanning local logs offline…",
      statusTokensDone: (ms, agyS, gemS) =>
        `Local scan ${ms}ms · ${agyS} Agy / ${gemS} Gemini`,
      statusCooldown: (s) => `Cooldown active — wait ${s}s before retrying`,
      statusManual: "Manual mode · 0 background polls",
      statusAuto: (m) => `Low-freq auto-refresh · every ${m}m`,
      updatedPrefix: (rel) => `Updated ${rel}`,
      notChecked: "Not checked",
      justNow: "just now",
      secsAgo: (n) => `${n}s ago`,
      minsAgo: (n) => `${n}m ago`,
      hoursAgo: (n) => `${n}h ago`,
      daysAgo: (n) => `${n}d ago`,
      saveFailed: (e) => `Failed to save settings: ${e}`,
      refreshFailed: (e) => `Refresh failed: ${e}`,
    },
    zh: {
      htmlLang: "zh-CN",
      safetyTitle:
        "查额度仅走官方原版 agy /usage；Token 统计纯本地离线扫描日志。零 OAuth 读取，零直连 Google API。",
      pinTitle: "置顶悬浮",
      settingsTitle: "设置",
      refreshQuotaTitle: "立即刷新额度（官方 agy /usage）",
      refreshTokensTitle: "重新扫描本地日志（纯离线）",
      hideTitle: "收起到托盘",
      maskTitle: "隐私遮罩：隐藏或显示账号邮箱",
      tabQuota: "剩余额度",
      tabTokens: "本地消耗",
      accountPlaceholder: "点击右上角刷新按钮查询",
      emptyTitle: "通过官方 CLI 安全读取额度",
      emptyDescHtml:
        "仅启动本机原版 <code>agy</code> 并执行内置 <code>/usage</code>。不读取系统钥匙串，不碰个人 OAuth 凭证，不发送任何第三方网络请求。",
      checkQuotaBtn: "立即查询额度",
      checkingBtn: "正在调用官方 agy /usage…",
      detectedCli: (p) => `已探测到官方 CLI: ${p}`,
      notDetectedCli: "未自动检测到 agy，请在设置中指定路径",
      heroUnit: "剩余",
      resetsIn: (t) => `重置倒计时 ${t}`,
      quotaAvailable: "额度充足",
      fiveHourLabel: "5 小时滚动额度 (5-Hour)",
      weeklyLabel: "每周总额度 (Weekly)",
      usedPrefix: (pct) => `已用 ${pct}%`,
      modelsCount: (n) => `${n} 个模型`,
      rangeToday: "今日",
      offlinePill: "纯本地扫描 · 0 联网",
      tokensScanning: "正在扫描本地 ~/.gemini 会话日志…",
      tokensEyebrow: (label) => `本地 TOKEN 消耗 · ${label}`,
      tokensTurns: (n) => `${n} 轮对话`,
      tokInput: "输入",
      tokCache: "缓存",
      tokOutput: "输出",
      tokReason: "思考",
      topModelsLabel: "模型消耗排行",
      tokensEmpty:
        "该时间窗口内暂未扫描到 Antigravity 或 Gemini CLI 的本地 Token 记录；使用 agy / gemini 对话后点击刷新即可统计。",
      settingsLanguage: "界面语言",
      settingsLanguageAutoBadge: "跟随系统",
      settingsLanguageManualBadge: "手动指定",
      langAuto: "自动",
      settingsRefresh: "自动刷新策略",
      settingsRefreshBadge: "防风控建议：手动",
      intervalManual: "手动",
      helpRefreshHtml:
        "手动模式下后台零唤醒；开启自动刷新后仅按低频间隔通过官方 <code>agy /usage</code> 同步。",
      trayTitleLabel: "菜单栏显示余量百分比",
      trayTitleSub: "仅 macOS 顶部状态栏生效",
      maskAccountLabel: "隐私模式（遮罩邮箱）",
      maskAccountSub: "录屏或截图时自动隐藏账号地址",
      customPathLabel: "自定义 agy 路径",
      customPathPlaceholder: "留空自动探测 (~/.local/bin/agy)",
      saveBtn: "保存",
      backBtn: "返回面板",
      quitBtn: "退出程序",
      statusRefreshing: "正在通过官方 agy /usage 获取…",
      statusScanningTokens: "正在离线扫描本地日志…",
      statusTokensDone: (ms, agyS, gemS) =>
        `本地扫描 ${ms}ms · ${agyS} Agy / ${gemS} Gemini`,
      statusCooldown: (s) => `冷却保护中，请 ${s} 秒后再手动刷新`,
      statusManual: "手动模式 · 零后台轮询",
      statusAuto: (m) => `低频自动刷新 · 每 ${m} 分钟`,
      updatedPrefix: (rel) => `更新于 ${rel}`,
      notChecked: "尚未查询",
      justNow: "刚刚",
      secsAgo: (n) => `${n}s 前`,
      minsAgo: (n) => `${n}m 前`,
      hoursAgo: (n) => `${n}h 前`,
      daysAgo: (n) => `${n}d 前`,
      saveFailed: (e) => `保存设置失败: ${e}`,
      refreshFailed: (e) => `刷新失败: ${e}`,
    },
  };

  const els = {
    safetyPill: document.getElementById("safety-pill"),
    led: document.getElementById("status-led"),
    btnPin: document.getElementById("btn-pin"),
    btnSettings: document.getElementById("btn-settings"),
    btnRefresh: document.getElementById("btn-refresh"),
    btnHide: document.getElementById("btn-hide"),
    btnMask: document.getElementById("btn-mask"),
    btnFirstCheck: document.getElementById("btn-first-check"),
    btnBack: document.getElementById("btn-back"),
    btnQuit: document.getElementById("btn-quit"),
    btnSavePath: document.getElementById("btn-save-path"),
    accountEmail: document.getElementById("account-email"),
    planChip: document.getElementById("plan-chip"),
    cliVer: document.getElementById("cli-ver"),
    tabStrip: document.getElementById("tab-strip"),
    tabQuota: document.getElementById("tab-quota"),
    tabTokens: document.getElementById("tab-tokens"),
    errorBanner: document.getElementById("error-banner"),
    errorText: document.getElementById("error-text"),
    quotaView: document.getElementById("quota-view"),
    tokensView: document.getElementById("tokens-view"),
    tokensBody: document.getElementById("tokens-body"),
    rangeSegmented: document.getElementById("range-segmented"),
    btnRangeToday: document.getElementById("btn-range-today"),
    offlinePill: document.getElementById("offline-pill"),
    settingsView: document.getElementById("settings-view"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyDesc: document.getElementById("empty-desc"),
    emptyCliPath: document.getElementById("empty-cli-path"),
    skeletonState: document.getElementById("skeleton-state"),
    telemetryView: document.getElementById("telemetry-view"),
    heroSplit: document.getElementById("hero-split"),
    groupsContainer: document.getElementById("groups-container"),
    lblLanguage: document.getElementById("lbl-language"),
    badgeLanguage: document.getElementById("badge-language"),
    languageSegmented: document.getElementById("language-segmented"),
    btnLangAuto: document.getElementById("btn-lang-auto"),
    lblRefresh: document.getElementById("lbl-refresh"),
    badgeRefresh: document.getElementById("badge-refresh"),
    intervalSegmented: document.getElementById("interval-segmented"),
    btnIntManual: document.getElementById("btn-int-manual"),
    helpRefresh: document.getElementById("help-refresh"),
    lblTrayTitle: document.getElementById("lbl-tray-title"),
    subTrayTitle: document.getElementById("sub-tray-title"),
    lblMaskAccount: document.getElementById("lbl-mask-account"),
    subMaskAccount: document.getElementById("sub-mask-account"),
    lblAgyPath: document.getElementById("lbl-agy-path"),
    optTrayTitle: document.getElementById("opt-tray-title"),
    optMaskAccount: document.getElementById("opt-mask-account"),
    optAgyPath: document.getElementById("opt-agy-path"),
    detectedPathText: document.getElementById("detected-path-text"),
    statusText: document.getElementById("status-text"),
    updatedTime: document.getElementById("updated-time"),
  };

  let appState = null;
  let tokenReport = null;
  let scanningTokens = false;
  let activeTab = "quota"; // "quota" | "tokens"
  let activeRange = "last_7d"; // "today" | "last_7d" | "last_30d"
  let showingSettings = false;
  let transientUiError = null;
  let settingsQueue = Promise.resolve();

  function activeLang() {
    const pref = appState?.settings?.language || "auto";
    if (pref === "zh" || pref === "en") return pref;
    const backend = appState?.resolved_language;
    if (backend === "zh" || backend === "en") return backend;
    const nav = String(navigator.language || "").toLowerCase();
    return nav.startsWith("zh") ? "zh" : "en";
  }

  function t() {
    return I18N[activeLang()] || I18N.en;
  }

  function levelClass(remaining) {
    if (remaining >= 50) return "ok";
    if (remaining >= 20) return "warn";
    return "low";
  }

  function formatTokens(n) {
    const num = Number(n || 0);
    if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
    return String(num);
  }

  function maskEmail(email) {
    if (!email) return t().accountPlaceholder;
    const at = email.indexOf("@");
    if (at <= 2) return "***" + (at >= 0 ? email.slice(at) : "");
    return email.slice(0, 2) + "***" + email.slice(at);
  }

  function formatRelativeTime(iso) {
    const dict = t();
    if (!iso) return "--";
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return "--";
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 15) return dict.justNow;
    if (diffSec < 60) return dict.secsAgo(diffSec);
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return dict.minsAgo(mins);
    const hours = Math.floor(mins / 60);
    if (hours < 24) return dict.hoursAgo(hours);
    return dict.daysAgo(Math.floor(hours / 24));
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatWindowStatus(win) {
    const dict = t();
    if (!win) return "";
    if (win.resets_in) return dict.resetsIn(win.resets_in);
    const raw = String(win.status_text || "").trim();
    if (!raw || raw.toLowerCase() === "quota available") {
      return dict.quotaAvailable;
    }
    return raw;
  }

  function pickHeroMetric(snapshot) {
    const groups = Array.isArray(snapshot?.groups) ? snapshot.groups : [];
    const gemini = groups.find((g) => String(g.name || "").includes("GEMINI")) || groups[0];
    if (!gemini) return null;
    const isFiveHour = Boolean(gemini.five_hour);
    const win = gemini.five_hour || gemini.weekly;
    if (!win) return null;
    const shortName = String(gemini.name || "").replace(/\s+MODELS$/i, "");
    return {
      eyebrow: `${shortName} · ${isFiveHour ? "5-HOUR REMAINING" : "WEEKLY REMAINING"}`,
      badge: isFiveHour ? "5H" : "7D",
      window: win,
    };
  }

  function renderHero(snapshot) {
    const dict = t();
    const hero = pickHeroMetric(snapshot);
    if (!hero) {
      els.heroSplit.innerHTML = "";
      return;
    }

    const rem = Math.max(0, Math.min(100, Number(hero.window.remaining_percent ?? 0)));
    const cls = levelClass(rem);
    const meta = formatWindowStatus(hero.window);

    const arcLen = 108.91;
    const dashOffset = arcLen * (1 - rem / 100);

    els.heroSplit.innerHTML = `
      <div>
        <div class="hero-eyebrow">${escapeHtml(hero.eyebrow)}</div>
        <div class="hero-value-row">
          <span class="hero-value ${cls}">${rem.toFixed(2)}%</span>
          <span class="hero-unit">${escapeHtml(dict.heroUnit)}</span>
        </div>
        <div class="hero-meta">${escapeHtml(meta)}</div>
      </div>
      <div class="hero-dial" aria-hidden="true">
        <svg viewBox="0 0 68 68" width="68" height="68">
          <circle
            class="dial-track"
            cx="34"
            cy="34"
            r="26"
            fill="none"
            stroke-width="4.5"
            stroke-linecap="round"
            stroke-dasharray="${arcLen} 200"
            transform="rotate(150 34 34)"
          />
          <circle
            class="dial-fill ${cls}"
            cx="34"
            cy="34"
            r="26"
            fill="none"
            stroke-width="4.5"
            stroke-linecap="round"
            stroke-dasharray="${arcLen} 200"
            stroke-dashoffset="${dashOffset.toFixed(2)}"
            transform="rotate(150 34 34)"
          />
        </svg>
        <span class="dial-center">${escapeHtml(hero.badge)}</span>
      </div>
    `;
  }

  function renderMetric(label, win) {
    if (!win) return "";
    const dict = t();
    const rem = Math.max(0, Math.min(100, Number(win.remaining_percent ?? 0)));
    const used = Math.max(0, Math.min(100, Number(win.used_percent ?? 100 - rem)));
    const cls = levelClass(rem);
    const scale = (rem / 100).toFixed(4);
    const resetText = formatWindowStatus(win);

    return `
      <div class="metric">
        <div class="metric-top">
          <span class="metric-label">${escapeHtml(label)}</span>
          <span class="metric-value ${cls}">${rem.toFixed(2)}%</span>
        </div>
        <div class="meter-track">
          <div class="meter-fill ${cls}" style="transform: scaleX(${scale})"></div>
        </div>
        <div class="metric-sub">
          <span>${escapeHtml(dict.usedPrefix(used.toFixed(2)))}</span>
          <span class="metric-reset">${escapeHtml(resetText)}</span>
        </div>
      </div>
    `;
  }

  function renderTelemetry(snapshot, refreshing) {
    const dict = t();
    const hasGroups = Boolean(
      snapshot && Array.isArray(snapshot.groups) && snapshot.groups.length > 0,
    );

    if (!hasGroups && refreshing) {
      els.emptyState.classList.add("hidden");
      els.skeletonState.classList.remove("hidden");
      els.telemetryView.classList.add("hidden");
      return;
    }

    if (!hasGroups) {
      els.emptyState.classList.remove("hidden");
      els.skeletonState.classList.add("hidden");
      els.telemetryView.classList.add("hidden");
      els.groupsContainer.innerHTML = "";
      return;
    }

    els.emptyState.classList.add("hidden");
    els.skeletonState.classList.add("hidden");
    els.telemetryView.classList.remove("hidden");

    renderHero(snapshot);

    els.groupsContainer.innerHTML = snapshot.groups
      .map((group, idx) => {
        const models = Array.isArray(group.models) ? group.models : [];
        const modelsSummary = models.join(" · ");
        return `
          <article class="group-section" style="--i: ${idx}">
            <div class="group-head">
              <div class="group-title-row">
                <span class="group-name">${escapeHtml(group.name)}</span>
                <span class="group-count">${models.length > 0 ? escapeHtml(dict.modelsCount(models.length)) : ""}</span>
              </div>
              ${
                modelsSummary
                  ? `<div class="group-models-inline" title="${escapeHtml(modelsSummary)}">${escapeHtml(modelsSummary)}</div>`
                  : ""
              }
            </div>
            ${renderMetric(dict.fiveHourLabel, group.five_hour)}
            ${renderMetric(dict.weeklyLabel, group.weekly)}
          </article>
        `;
      })
      .join("");
  }

  function renderTokensView() {
    const dict = t();
    els.offlinePill.textContent = dict.offlinePill;
    els.btnRangeToday.textContent = dict.rangeToday;
    els.rangeSegmented.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.range === activeRange);
    });

    if (scanningTokens && !tokenReport) {
      els.tokensBody.innerHTML = `<div class="tokens-empty">${escapeHtml(dict.tokensScanning)}</div>`;
      return;
    }

    const summary = tokenReport?.[activeRange];
    if (!summary || !summary.totals || summary.totals.total_tokens === 0) {
      els.tokensBody.innerHTML = `<div class="tokens-empty">${escapeHtml(dict.tokensEmpty)}</div>`;
      return;
    }

    const rangeLabel =
      activeRange === "today" ? dict.rangeToday : activeRange === "last_7d" ? "7D" : "30D";
    const daily = Array.isArray(summary.daily) ? summary.daily : [];
    const maxDaily = Math.max(1, ...daily.map((d) => Number(d.total_tokens || 0)));
    const sparkHtml = daily
      .map((d, idx) => {
        const ratio = Math.max(0.08, Number(d.total_tokens || 0) / maxDaily);
        const isLast = idx === daily.length - 1;
        return `<div class="spark-bar ${isLast ? "active" : ""}" style="transform: scaleY(${ratio.toFixed(3)})" title="${escapeHtml(d.date)}: ${escapeHtml(formatTokens(d.total_tokens))}"></div>`;
      })
      .join("");

    const models = Array.isArray(summary.models) ? summary.models.slice(0, 5) : [];
    const maxModel = Math.max(1, ...models.map((m) => Number(m.totals?.total_tokens || 0)));
    const modelsHtml = models
      .map((m) => {
        const tok = Number(m.totals?.total_tokens || 0);
        const scale = Math.max(0.03, tok / maxModel).toFixed(4);
        return `
          <div class="model-row">
            <div class="model-row-top">
              <span class="model-row-name" title="${escapeHtml(m.model)}">${escapeHtml(m.model)}</span>
              <span class="model-row-val">${escapeHtml(formatTokens(tok))}</span>
            </div>
            <div class="meter-track">
              <div class="meter-fill ok" style="transform: scaleX(${scale})"></div>
            </div>
          </div>
        `;
      })
      .join("");

    els.tokensBody.innerHTML = `
      <div class="tokens-hero">
        <div>
          <div class="hero-eyebrow">${escapeHtml(dict.tokensEyebrow(rangeLabel))}</div>
          <div class="hero-value-row">
            <span class="hero-value ok">${escapeHtml(formatTokens(summary.totals.total_tokens))}</span>
            <span class="hero-unit">tokens</span>
          </div>
          <div class="hero-meta">${escapeHtml(dict.tokensTurns(summary.totals.turns))}</div>
        </div>
        <div class="tokens-spark" aria-hidden="true">${sparkHtml}</div>
      </div>

      <div class="tokens-stats-grid">
        <div class="stat-cell">
          <span class="stat-k">${escapeHtml(dict.tokInput)}</span>
          <span class="stat-v">${escapeHtml(formatTokens(summary.totals.input_tokens))}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-k">${escapeHtml(dict.tokCache)}</span>
          <span class="stat-v">${escapeHtml(formatTokens(summary.totals.cached_input_tokens))}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-k">${escapeHtml(dict.tokOutput)}</span>
          <span class="stat-v">${escapeHtml(formatTokens(summary.totals.output_tokens))}</span>
        </div>
        <div class="stat-cell">
          <span class="stat-k">${escapeHtml(dict.tokReason)}</span>
          <span class="stat-v">${escapeHtml(formatTokens(summary.totals.reasoning_tokens))}</span>
        </div>
      </div>

      <div class="sources-row">
        <span class="source-chip"><span class="source-dot"></span>Antigravity ${escapeHtml(formatTokens(summary.antigravity.total_tokens))}</span>
        <span class="source-chip"><span class="source-dot gemini"></span>Gemini CLI ${escapeHtml(formatTokens(summary.gemini.total_tokens))}</span>
      </div>

      <div class="models-breakdown">
        <div class="group-name">${escapeHtml(dict.topModelsLabel)}</div>
        ${modelsHtml}
      </div>
    `;
  }

  function applyStaticCopy(dict, langPref) {
    document.documentElement.lang = dict.htmlLang;
    els.safetyPill.title = dict.safetyTitle;
    els.btnPin.title = dict.pinTitle;
    els.btnSettings.title = dict.settingsTitle;
    els.btnRefresh.title =
      activeTab === "tokens" ? dict.refreshTokensTitle : dict.refreshQuotaTitle;
    els.btnHide.title = dict.hideTitle;
    els.btnMask.title = dict.maskTitle;

    els.tabQuota.textContent = dict.tabQuota;
    els.tabTokens.textContent = dict.tabTokens;

    els.emptyTitle.textContent = dict.emptyTitle;
    els.emptyDesc.innerHTML = dict.emptyDescHtml;

    els.lblLanguage.textContent = dict.settingsLanguage;
    els.badgeLanguage.textContent =
      langPref === "auto" ? dict.settingsLanguageAutoBadge : dict.settingsLanguageManualBadge;
    els.btnLangAuto.textContent = dict.langAuto;

    els.lblRefresh.textContent = dict.settingsRefresh;
    els.badgeRefresh.textContent = dict.settingsRefreshBadge;
    els.btnIntManual.textContent = dict.intervalManual;
    els.helpRefresh.innerHTML = dict.helpRefreshHtml;

    els.lblTrayTitle.textContent = dict.trayTitleLabel;
    els.subTrayTitle.textContent = dict.trayTitleSub;
    els.lblMaskAccount.textContent = dict.maskAccountLabel;
    els.subMaskAccount.textContent = dict.maskAccountSub;
    els.lblAgyPath.textContent = dict.customPathLabel;
    els.optAgyPath.placeholder = dict.customPathPlaceholder;
    els.btnSavePath.textContent = dict.saveBtn;
    els.btnBack.textContent = dict.backBtn;
    els.btnQuit.textContent = dict.quitBtn;
  }

  function render() {
    if (!appState) return;
    const dict = t();
    const {
      snapshot,
      settings,
      refreshing,
      last_error,
      cooldown_remaining_secs,
      agy_detected_path,
    } = appState;

    const langPref = settings.language || "auto";
    applyStaticCopy(dict, langPref);

    const effectiveError = transientUiError || last_error;
    const isBusy = activeTab === "tokens" ? scanningTokens : Boolean(refreshing);

    // LED & refresh controls
    els.led.classList.toggle("busy", isBusy);
    els.led.classList.toggle("error", Boolean(!isBusy && effectiveError));
    els.btnRefresh.classList.toggle("spinning", isBusy);
    els.btnRefresh.disabled = isBusy;
    els.btnFirstCheck.disabled = Boolean(refreshing);
    els.btnFirstCheck.textContent = refreshing ? dict.checkingBtn : dict.checkQuotaBtn;

    // Pin & privacy controls
    els.btnPin.classList.toggle("active", Boolean(settings.pinned));
    els.btnPin.setAttribute("aria-pressed", String(Boolean(settings.pinned)));
    els.btnMask.classList.toggle("active", Boolean(settings.mask_account));

    // Account strip
    const rawAccount = snapshot?.account || null;
    els.accountEmail.textContent = rawAccount
      ? settings.mask_account
        ? maskEmail(rawAccount)
        : rawAccount
      : dict.accountPlaceholder;

    if (snapshot?.plan) {
      els.planChip.textContent = snapshot.plan;
      els.planChip.classList.remove("hidden");
    } else {
      els.planChip.classList.add("hidden");
    }

    els.cliVer.textContent = snapshot?.cli_version ? `agy v${snapshot.cli_version}` : "";

    // Tabs visibility & active state
    els.tabStrip.classList.toggle("hidden", showingSettings);
    els.tabQuota.classList.toggle("active", activeTab === "quota");
    els.tabTokens.classList.toggle("active", activeTab === "tokens");

    // Error banner
    if (effectiveError && !showingSettings && activeTab === "quota") {
      els.errorText.textContent = effectiveError;
      els.errorBanner.classList.remove("hidden");
    } else if (transientUiError) {
      els.errorText.textContent = transientUiError;
      els.errorBanner.classList.remove("hidden");
    } else {
      els.errorBanner.classList.add("hidden");
    }

    // Detected CLI path hints
    const pathHint = agy_detected_path
      ? dict.detectedCli(agy_detected_path)
      : dict.notDetectedCli;
    els.emptyCliPath.textContent = pathHint;
    els.detectedPathText.textContent = pathHint;

    // Settings controls
    els.languageSegmented.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === langPref);
    });
    const interval = Number(settings.refresh_interval_minutes || 0);
    els.intervalSegmented.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.interval) === interval);
    });
    els.optTrayTitle.checked = Boolean(settings.show_tray_title);
    els.optMaskAccount.checked = Boolean(settings.mask_account);
    if (document.activeElement !== els.optAgyPath) {
      els.optAgyPath.value = settings.custom_agy_path || "";
    }

    // View visibility
    els.btnSettings.classList.toggle("active", showingSettings);
    els.btnSettings.setAttribute("aria-expanded", String(showingSettings));
    els.settingsView.classList.toggle("hidden", !showingSettings);
    els.quotaView.classList.toggle("hidden", showingSettings || activeTab !== "quota");
    els.tokensView.classList.toggle("hidden", showingSettings || activeTab !== "tokens");

    renderTelemetry(snapshot, refreshing);
    if (!showingSettings && activeTab === "tokens") {
      renderTokensView();
    }

    // Bottom status bar
    const cooldownSecs = Number(cooldown_remaining_secs || 0);
    if (activeTab === "tokens" && !showingSettings) {
      els.statusText.classList.remove("notice");
      if (scanningTokens) {
        els.statusText.textContent = dict.statusScanningTokens;
      } else if (tokenReport) {
        els.statusText.textContent = dict.statusTokensDone(
          tokenReport.scan_duration_ms,
          tokenReport.antigravity_sessions,
          tokenReport.gemini_sessions,
        );
      } else {
        els.statusText.textContent = dict.offlinePill;
      }
      els.updatedTime.textContent = tokenReport?.scanned_at
        ? dict.updatedPrefix(formatRelativeTime(tokenReport.scanned_at))
        : dict.notChecked;
    } else {
      els.statusText.classList.toggle("notice", Boolean(!refreshing && cooldownSecs > 0));
      if (refreshing) {
        els.statusText.textContent = dict.statusRefreshing;
      } else if (cooldownSecs > 0) {
        els.statusText.textContent = dict.statusCooldown(cooldownSecs);
      } else if (interval === 0) {
        els.statusText.textContent = dict.statusManual;
      } else {
        els.statusText.textContent = dict.statusAuto(interval);
      }
      els.updatedTime.textContent = snapshot?.fetched_at
        ? dict.updatedPrefix(formatRelativeTime(snapshot.fetched_at))
        : dict.notChecked;
    }
  }

  function savePartialSettings(patch) {
    settingsQueue = settingsQueue.then(async () => {
      if (!appState) return;
      const next = { ...appState.settings, ...patch };
      try {
        transientUiError = null;
        appState = await invoke("update_settings", { settings: next });
        render();
      } catch (err) {
        transientUiError = t().saveFailed(String(err));
        render();
      }
    });
  }

  async function doScanTokens() {
    if (scanningTokens) return;
    scanningTokens = true;
    transientUiError = null;
    render();
    try {
      tokenReport = await invoke("scan_token_usage");
    } catch (err) {
      transientUiError = t().refreshFailed(String(err));
    } finally {
      scanningTokens = false;
      render();
    }
  }

  async function doRefresh() {
    if (!showingSettings && activeTab === "tokens") {
      await doScanTokens();
      return;
    }
    try {
      transientUiError = null;
      appState = await invoke("refresh_quota", { force: true });
      render();
    } catch (err) {
      transientUiError = t().refreshFailed(String(err));
      render();
    }
  }

  // Event bindings
  els.btnRefresh.addEventListener("click", doRefresh);
  els.btnFirstCheck.addEventListener("click", () => {
    activeTab = "quota";
    doRefresh();
  });

  els.tabStrip.addEventListener("click", (e) => {
    const btn = e.target.closest(".tab-btn");
    if (!btn) return;
    const nextTab = btn.dataset.tab;
    if (nextTab === "quota" || nextTab === "tokens") {
      activeTab = nextTab;
      render();
      if (activeTab === "tokens" && !tokenReport && !scanningTokens) {
        doScanTokens();
      }
    }
  });

  els.rangeSegmented.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    const range = btn.dataset.range;
    if (range === "today" || range === "last_7d" || range === "last_30d") {
      activeRange = range;
      render();
    }
  });

  els.btnHide.addEventListener("click", () => invoke("hide_window"));
  els.btnQuit.addEventListener("click", () => invoke("quit_app"));

  els.btnPin.addEventListener("click", () => {
    if (!appState) return;
    savePartialSettings({ pinned: !appState.settings.pinned });
  });

  els.btnMask.addEventListener("click", () => {
    if (!appState) return;
    savePartialSettings({ mask_account: !appState.settings.mask_account });
  });

  els.btnSettings.addEventListener("click", () => {
    showingSettings = !showingSettings;
    render();
  });

  els.btnBack.addEventListener("click", () => {
    showingSettings = false;
    render();
  });

  els.languageSegmented.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    const lang = btn.dataset.lang;
    if (lang === "auto" || lang === "en" || lang === "zh") {
      savePartialSettings({ language: lang });
    }
  });

  els.intervalSegmented.addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    const mins = Number(btn.dataset.interval);
    if (Number.isFinite(mins)) {
      savePartialSettings({ refresh_interval_minutes: mins });
    }
  });

  els.optTrayTitle.addEventListener("change", () => {
    savePartialSettings({ show_tray_title: els.optTrayTitle.checked });
  });

  els.optMaskAccount.addEventListener("change", () => {
    savePartialSettings({ mask_account: els.optMaskAccount.checked });
  });

  els.btnSavePath.addEventListener("click", () => {
    savePartialSettings({ custom_agy_path: els.optAgyPath.value.trim() || null });
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (showingSettings) {
        showingSettings = false;
        render();
      } else {
        invoke("hide_window");
      }
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "r") {
      e.preventDefault();
      doRefresh();
    }
  });

  setInterval(() => {
    const ts =
      activeTab === "tokens" && !showingSettings
        ? tokenReport?.scanned_at
        : appState?.snapshot?.fetched_at;
    if (ts) {
      els.updatedTime.textContent = t().updatedPrefix(formatRelativeTime(ts));
    }
  }, 15_000);

  async function bootstrap() {
    await listen("quota-state-updated", (event) => {
      appState = event.payload;
      render();
    });
    appState = await invoke("get_state");
    render();
  }

  bootstrap();
})();
