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

  function levelClass(remaining) {
    if (remaining >= 50) return "ok";
    if (remaining >= 20) return "warn";
    return "low";
  }

  function maskEmail(email) {
    if (!email) return "未查询";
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

  function renderMetric(label, win) {
    if (!win) return "";
    const rem = Number(win.remaining_percent ?? 0);
    const used = Number(win.used_percent ?? Math.max(0, 100 - rem));
    const cls = levelClass(rem);
    const clamped = Math.max(0, Math.min(100, rem));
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
          <div class="meter-fill ${cls}" style="width: ${clamped}%"></div>
        </div>
        <div class="metric-sub">
          <span>已用 ${used.toFixed(2)}%</span>
          <span class="metric-reset">${escapeHtml(resetText)}</span>
        </div>
      </div>
    `;
  }

  function renderGroups(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.groups) || snapshot.groups.length === 0) {
      els.emptyState.classList.remove("hidden");
      els.groupsContainer.classList.add("hidden");
      els.groupsContainer.innerHTML = "";
      return;
    }

    els.emptyState.classList.add("hidden");
    els.groupsContainer.classList.remove("hidden");

    els.groupsContainer.innerHTML = snapshot.groups
      .map((group) => {
        const models = Array.isArray(group.models) ? group.models : [];
        const tagsHtml = models
          .slice(0, 6)
          .map((m) => `<span class="model-tag">${escapeHtml(m)}</span>`)
          .join("");
        return `
          <article class="group-card">
            <div class="group-head">
              <div class="group-title-row">
                <span class="group-name">${escapeHtml(group.name)}</span>
                <span class="group-count">${models.length > 0 ? `${models.length} models` : ""}</span>
              </div>
              ${tagsHtml ? `<div class="model-tags">${tagsHtml}</div>` : ""}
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
    const { snapshot, settings, refreshing, last_error, agy_detected_path } = appState;

    // LED & refresh spin
    els.led.classList.toggle("busy", Boolean(refreshing));
    els.led.classList.toggle("error", Boolean(!refreshing && last_error));
    els.btnRefresh.classList.toggle("spinning", Boolean(refreshing));
    els.btnRefresh.disabled = Boolean(refreshing);
    els.btnFirstCheck.disabled = Boolean(refreshing);
    els.btnFirstCheck.textContent = refreshing ? "正在调用官方 agy /usage…" : "立即查询额度";

    // Pin button
    els.btnPin.classList.toggle("active", Boolean(settings.pinned));
    els.btnPin.setAttribute("aria-pressed", String(Boolean(settings.pinned)));

    // Mask button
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
    if (last_error) {
      els.errorText.textContent = last_error;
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

    // Settings controls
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

    renderGroups(snapshot);

    // Status bar
    if (refreshing) {
      els.statusText.textContent = "正在通过官方 agy /usage 获取…";
    } else if (interval === 0) {
      els.statusText.textContent = "手动模式 · 零后台轮询";
    } else {
      els.statusText.textContent = `低频自动刷新 · 每 ${interval} 分钟`;
    }
    els.updatedTime.textContent = snapshot?.fetched_at
      ? `更新于 ${formatRelativeTime(snapshot.fetched_at)}`
      : "尚未查询";
  }

  async function savePartialSettings(patch) {
    if (!appState) return;
    const next = { ...appState.settings, ...patch };
    try {
      appState = await invoke("update_settings", { settings: next });
      render();
    } catch (err) {
      console.error("Failed to save settings:", err);
    }
  }

  async function doRefresh() {
    try {
      appState = await invoke("refresh_quota", { force: true });
      render();
    } catch (err) {
      console.error("Refresh error:", err);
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

  // Periodically refresh relative timestamp label (no network or CLI calls!)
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
