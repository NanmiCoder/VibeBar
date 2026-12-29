(() => {
  const { invoke } = window.__TAURI__.core;
  const { listen } = window.__TAURI__.event;

  const ICONS = {
    antigravity: "./icons/antigravity-color.svg",
    geminiweb: "./icons/gemini-color.svg",
    codex: "./icons/codex-color.svg",
    claude: "./icons/claude-color.svg",
    grok: "./icons/grok-color.svg",
    kimi: "./icons/kimi-color.svg",
    minimax: "./icons/minimax-color.svg",
    qoder: "./icons/qoder-color.svg",
    opencode: "./icons/opencode-color.svg",
  };

  let locked = false;
  let dragStart = null;
  let didDrag = false;

  const root = document.getElementById("dock-root");

  function levelClass(pct) {
    if (typeof pct !== "number" || Number.isNaN(pct)) return "level-none";
    if (pct >= 50) return "level-ok";
    if (pct >= 20) return "level-warn";
    return "level-crit";
  }

  function buildRingSvg(pctNum, hasPct) {
    const size = 30;
    const r = 13;
    const c = 2 * Math.PI * r;
    const arc = c * 0.78;
    const fill = hasPct && pctNum > 0 ? arc * (pctNum / 100) : 0;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
    svg.setAttribute("class", "dock-ring-svg");

    const track = document.createElementNS(ns, "circle");
    track.setAttribute("cx", String(size / 2));
    track.setAttribute("cy", String(size / 2));
    track.setAttribute("r", String(r));
    track.setAttribute("class", "dock-ring-track");
    track.setAttribute("stroke-dasharray", `${arc.toFixed(2)} ${c.toFixed(2)}`);
    svg.appendChild(track);

    if (fill > 0) {
      const prog = document.createElementNS(ns, "circle");
      prog.setAttribute("cx", String(size / 2));
      prog.setAttribute("cy", String(size / 2));
      prog.setAttribute("r", String(r));
      prog.setAttribute("class", `dock-ring-fill ${levelClass(pctNum)}`);
      prog.setAttribute("stroke-dasharray", `${fill.toFixed(2)} ${c.toFixed(2)}`);
      svg.appendChild(prog);
    }
    return svg;
  }

  let lastPayload;
  function render(payload) {
    if (!payload || !root) return;
    lastPayload = payload;
    locked = Boolean(payload.locked);
    const orientation = payload.orientation === "vertical" ? "vertical" : "horizontal";
    document.documentElement.dataset.theme = payload.resolved_theme === "dark" ? "dark" : "light";
    root.dataset.orientation = orientation;
    root.classList.toggle("is-locked", locked);

    const items = Array.isArray(payload.items) ? payload.items : [];
    root.innerHTML = "";

    for (const item of items) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dock-tile";
      btn.dataset.provider = item.provider;

      const hasPct = typeof item.remaining_percent === "number" && !Number.isNaN(item.remaining_percent);
      const pctNum = hasPct ? Math.max(0, Math.min(100, Math.round(item.remaining_percent))) : null;
      const pctText = item.refreshing && !hasPct ? "…" : hasPct ? `${pctNum}%` : "--";
      const metricText = item.metric_label || "Weekly";
      const stale = item.stale && hasPct;
      const staleLabel = payload.language === "zh" ? "旧数据" : "Stale";
      const resetText = stale ? staleLabel : window.compactQuotaReset(item, item.fetched_at);
      btn.classList.toggle("is-stale", Boolean(stale));
      btn.title = resetText
        ? `${item.name} · ${metricText}: ${pctText} (${resetText})`
        : `${item.name} · ${metricText}: ${pctText}`;

      const ringWrap = document.createElement("span");
      ringWrap.className = "dock-ring-wrap";
      ringWrap.appendChild(buildRingSvg(pctNum, hasPct && !stale));

      const img = document.createElement("img");
      img.className = "dock-icon";
      img.src = ICONS[item.provider] || ICONS.antigravity;
      img.alt = "";
      img.width = 14;
      img.height = 14;
      img.draggable = false;
      ringWrap.appendChild(img);

      const meta = document.createElement("span");
      meta.className = "dock-meta";

      const pct = document.createElement("span");
      pct.className = `dock-pct${hasPct ? "" : " is-muted"}`;
      pct.textContent = pctText;
      meta.appendChild(pct);

      if (resetText) {
        const rst = document.createElement("span");
        rst.className = "dock-reset";
        rst.textContent = resetText;
        meta.appendChild(rst);
      }

      btn.appendChild(ringWrap);
      btn.appendChild(meta);
      root.appendChild(btn);
    }

    if (payload.today_tokens_label) {
      const tokBtn = document.createElement("button");
      tokBtn.type = "button";
      tokBtn.className = "dock-tile dock-token-tile";
      tokBtn.title = payload.language === "zh"
        ? `今日总 Token: ${payload.today_tokens_label}`
        : `Today's Tokens: ${payload.today_tokens_label}`;

      const lbl = document.createElement("span");
      lbl.className = "dock-token-lbl";
      lbl.textContent = payload.language === "zh" ? "今日" : "TOK";

      const val = document.createElement("span");
      val.className = "dock-pct";
      val.textContent = payload.today_tokens_label;

      tokBtn.appendChild(lbl);
      tokBtn.appendChild(val);
      root.appendChild(tokBtn);
    }
  }

  document.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    dragStart = { x: ev.screenX, y: ev.screenY };
    didDrag = false;
  });

  document.addEventListener("pointermove", (ev) => {
    if (!dragStart || locked || didDrag) return;
    if ((ev.buttons & 1) === 0) {
      dragStart = null;
      return;
    }
    const dx = Math.abs(ev.screenX - dragStart.x);
    const dy = Math.abs(ev.screenY - dragStart.y);
    if (dx > 4 || dy > 4) {
      didDrag = true;
      dragStart = null;
      invoke("dock_widget_start_drag").catch(() => {});
    }
  });

  document.addEventListener("pointerup", () => {
    dragStart = null;
  });

  root.addEventListener("click", (ev) => {
    if (didDrag) {
      didDrag = false;
      return;
    }
    const tile = ev.target.closest(".dock-tile");
    const provider = tile ? tile.dataset.provider : null;
    invoke("dock_widget_toggle_main", { provider }).catch(() => {});
  });

  // Subscribe before reading. A late initial reply must never undo a newer event.
  let generation = 0;
  async function reconcile() {
    const request = ++generation;
    try {
      const payload = await invoke("get_dock_widget_payload");
      if (request === generation) render(payload);
    } catch (err) {
      console.error("Dock sync failed", err);
    }
  }

  async function subscribe() {
    try {
      await listen("dock-widget-update", (event) => {
        generation++;
        render(event.payload);
      });
    } catch (err) {
      console.error("Dock subscription failed", err);
      setTimeout(subscribe, 1000);
    }
    await reconcile();
  }

  // Windows can deliver resize notifications out of order during a burst.
  // Check the settled viewport once per frame, never replay old resize data.
  let frame;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const expected = innerHeight > innerWidth ? "vertical" : "horizontal";
      if (root.dataset.orientation !== expected) reconcile();
    });
  });
  // Recompute countdowns even in manual refresh mode without calling a CLI.
  setInterval(() => {
    if (!document.hidden && !dragStart && lastPayload) render(lastPayload);
  }, 30_000);
  subscribe();
})();
