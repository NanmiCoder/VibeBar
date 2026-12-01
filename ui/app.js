(() => {
  const { invoke } = window.__TAURI__.core;
  const { listen } = window.__TAURI__.event;

  const els = {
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
    errorBanner: document.getElementById("error-banner"),
    errorText: document.getElementById("error-text"),
    mainView: document.getElementById("main-view"),
    settingsView: document.getElementById("settings-view"),
    emptyState: document.getElementById("empty-state"),
    emptyCliPath: document.getElementById("empty-cli-path"),
    skeletonState: document.getElementById("skeleton-state"),
    telemetryView: document.getElementById("telemetry-view"),
    heroSplit: document.getElementById("hero-split"),
    groupsContainer: document.getElementById("groups-container"),
    intervalSegmented: document.getElementById("interval-segmented"),
    optTrayTitle: document.getElementById("opt-tray-title"),
    optMaskAccount: document.getElementById("opt-mask-account"),
    optAgyPath: document.getElementById("opt-agy-path"),
    detectedPathText: document.getElementById("detected-path-text"),
    statusText: document.getElementById("status-text"),
    updatedTime: document.getElementById("updated-time"),
  };

  let appState = null;
  let showingSettings = false;
  let transientUiError = null;
  // Serialize rapid setting clicks so concurrent updates never clobber each other.
  let settingsQueue = Promise.resolve();

  function levelClass(remaining) {
    if (remaining >= 50) return "ok";
    if (remaining >= 20) return "warn";
    return "low";
  }

  function maskEmail(email) {
    if (!email) return "等待首次查询";
    const at = email.indexOf("@");
    if (at <= 2) return "***" + (at >= 0 ? email.slice(at) : "");
    return email.slice(0, 2) + "***" + email.slice(at);
  }

  function formatRelativeTime(iso) {
    if (!iso) return "--";
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return "--";
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 15) return "刚刚";
    if (diffSec < 60) return `${diffSec}s 前`;
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `${mins}m 前`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h 前`;
    return `${Math.floor(hours / 24)}d 前`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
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
    const hero = pickHeroMetric(snapshot);
    if (!hero) {
      els.heroSplit.innerHTML = "";
      return;
    }

    const rem = Math.max(0, Math.min(100, Number(hero.window.remaining_percent ?? 0)));
    const cls = levelClass(rem);
    const meta = hero.window.resets_in
      ? `重置倒计时 ${hero.window.resets_in}`
      : hero.window.status_text || "Quota available";

    // 240-degree open precision arc (r = 26, circumference = 163.36, arcLen = 108.91)
    const arcLen = 108.91;
    const dashOffset = arcLen * (1 - rem / 100);

    els.heroSplit.innerHTML = `
      <div>
        <div class="hero-eyebrow">${escapeHtml(hero.eyebrow)}</div>
        <div class="hero-value-row">
          <span class="hero-value ${cls}">${rem.toFixed(2)}%</span>
          <span class="hero-unit">剩余</span>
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
    const rem = Math.max(0, Math.min(100, Number(win.remaining_percent ?? 0)));
    const used = Math.max(0, Math.min(100, Number(win.used_percent ?? 100 - rem)));
    const cls = levelClass(rem);
    const scale = (rem / 100).toFixed(4);
    const resetText = win.resets_in
      ? `重置倒计时 ${win.resets_in}`
      : win.status_text || "";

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
          <span>已用 ${used.toFixed(2)}%</span>
          <span class="metric-reset">${escapeHtml(resetText)}</span>
        </div>
      </div>
    `;
  }

  function renderTelemetry(snapshot, refreshing) {
    const hasGroups = Boolean(snapshot && Array.isArray(snapshot.groups) && snapshot.groups.length > 0);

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
                <span class="group-count">${models.length > 0 ? `${models.length} models` : ""}</span>
              </div>
              ${
                modelsSummary
                  ? `<div class="group-models-inline" title="${escapeHtml(modelsSummary)}">${escapeHtml(modelsSummary)}</div>`
                  : ""
              }
            </div>
            ${renderMetric("5 小时滚动额度 (5-Hour)", group.five_hour)}
            ${renderMetric("每周总额度 (Weekly)", group.weekly)}
          </article>
        `;
      })
      .join("");
  }

  function render() {
    if (!appState) return;
    const {
      snapshot,
      settings,
      refreshing,
      last_error,
      cooldown_notice,
      agy_detected_path,
    } = appState;

    const effectiveError = transientUiError || last_error;

    // LED & refresh controls
    els.led.classList.toggle("busy", Boolean(refreshing));
    els.led.classList.toggle("error", Boolean(!refreshing && effectiveError));
    els.btnRefresh.classList.toggle("spinning", Boolean(refreshing));
    els.btnRefresh.disabled = Boolean(refreshing);
    els.btnFirstCheck.disabled = Boolean(refreshing);
    els.btnFirstCheck.textContent = refreshing ? "正在调用官方 agy /usage…" : "立即查询额度";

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
      : "点击右上角刷新按钮查询";

    if (snapshot?.plan) {
      els.planChip.textContent = snapshot.plan;
      els.planChip.classList.remove("hidden");
    } else {
      els.planChip.classList.add("hidden");
    }

    els.cliVer.textContent = snapshot?.cli_version ? `agy v${snapshot.cli_version}` : "";

    // Error banner
    if (effectiveError) {
      els.errorText.textContent = effectiveError;
      els.errorBanner.classList.remove("hidden");
    } else {
      els.errorBanner.classList.add("hidden");
    }

    // Detected CLI path hints
    const pathHint = agy_detected_path
      ? `已探测到官方 CLI: ${agy_detected_path}`
      : "未自动检测到 agy，请在设置中指定路径";
    els.emptyCliPath.textContent = pathHint;
    els.detectedPathText.textContent = pathHint;

    // Settings controls (always synchronized with authoritative state)
    const interval = Number(settings.refresh_interval_minutes || 0);
    els.intervalSegmented.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.interval) === interval);
    });
    els.optTrayTitle.checked = Boolean(settings.show_tray_title);
    els.optMaskAccount.checked = Boolean(settings.mask_account);
    if (document.activeElement !== els.optAgyPath) {
      els.optAgyPath.value = settings.custom_agy_path || "";
    }

    // Main vs Settings view
    els.btnSettings.classList.toggle("active", showingSettings);
    els.btnSettings.setAttribute("aria-expanded", String(showingSettings));
    els.mainView.classList.toggle("hidden", showingSettings);
    els.settingsView.classList.toggle("hidden", !showingSettings);

    renderTelemetry(snapshot, refreshing);

    // Bottom status bar (surfaces cooldown notice cleanly when triggered)
    els.statusText.classList.toggle("notice", Boolean(!refreshing && cooldown_notice));
    if (refreshing) {
      els.statusText.textContent = "正在通过官方 agy /usage 获取…";
    } else if (cooldown_notice) {
      els.statusText.textContent = cooldown_notice;
    } else if (interval === 0) {
      els.statusText.textContent = "手动模式 · 零后台轮询";
    } else {
      els.statusText.textContent = `低频自动刷新 · 每 ${interval} 分钟`;
    }

    els.updatedTime.textContent = snapshot?.fetched_at
      ? `更新于 ${formatRelativeTime(snapshot.fetched_at)}`
      : "尚未查询";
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
        transientUiError = `保存设置失败: ${String(err)}`;
        // Re-render immediately so checkboxes/controls revert to authoritative persisted state.
        render();
      }
    });
  }

  async function doRefresh() {
    try {
      transientUiError = null;
      appState = await invoke("refresh_quota", { force: true });
      render();
    } catch (err) {
      transientUiError = `刷新失败: ${String(err)}`;
      render();
    }
  }

  // Event bindings
  els.btnRefresh.addEventListener("click", doRefresh);
  els.btnFirstCheck.addEventListener("click", doRefresh);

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

  // Update relative timestamp text every 15s (local clock only, zero CLI/network calls)
  setInterval(() => {
    if (appState?.snapshot?.fetched_at) {
      els.updatedTime.textContent = `更新于 ${formatRelativeTime(appState.snapshot.fetched_at)}`;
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
