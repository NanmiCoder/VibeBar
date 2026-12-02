(() => {
  const LOGICAL_W = 960;
  const LOGICAL_H = 600;
  const EXPORT_SCALE = 2;

  const FONT_SANS =
    '-apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Segoe UI", "Microsoft YaHei UI", "Helvetica Neue", sans-serif';
  const FONT_MONO = '"SF Mono", ui-monospace, Menlo, Consolas, monospace';

  const THEMES = {
    obsidian: {
      isDark: true,
      matBg: "#090A0D",
      matDot: "rgba(255, 255, 255, 0.036)",
      cardBgTop: "#16181D",
      cardBgBot: "#111216",
      cardBorder: "rgba(255, 255, 255, 0.085)",
      cardTopRim: "rgba(255, 255, 255, 0.14)",
      shadow1: "rgba(0, 0, 0, 0.48)",
      shadow2: "rgba(0, 0, 0, 0.32)",
      ink1: "#F8FAFC",
      ink2: "#9CA3AF",
      ink3: "#646B78",
      accent: "#FF4522",
      hairline: "rgba(255, 255, 255, 0.07)",
      pillBg: "rgba(255, 255, 255, 0.048)",
      pillBorder: "rgba(255, 255, 255, 0.085)",
      trayBg: "#0E1014",
      trayBorder: "rgba(255, 255, 255, 0.068)",
      podBg: "#181B21",
      podBorderHigh: "rgba(34, 197, 94, 0.25)",
      podBorderMid: "rgba(245, 158, 11, 0.25)",
      podBorderLow: "rgba(255, 255, 255, 0.085)",
      emerald: "#22C55E",
      amber: "#F59E0B",
      slate: "#94A3B8",
      tickOff: "rgba(255, 255, 255, 0.085)",
      barTrack: "rgba(255, 255, 255, 0.06)",
      rankBars: [
        "#FF4522",
        "rgba(248, 250, 252, 0.56)",
        "rgba(248, 250, 252, 0.40)",
        "rgba(248, 250, 252, 0.30)",
        "rgba(248, 250, 252, 0.22)",
      ],
      heat: ["#1D2027", "#4A231D", "#8C3020", "#CF3D23", "#FF4522"],
      peakReticle: "rgba(255, 255, 255, 0.90)",
      agentColors: {
        claude: "#D97757",
        codex: "#6366F1",
        antigravity: "#3186FF",
        gemini: "#3186FF",
        grok: "#CBD5E1",
      },
      watermarkAlpha: 0.52,
    },
    alabaster: {
      isDark: false,
      matBg: "#ECEEF2",
      matDot: "rgba(20, 21, 24, 0.045)",
      cardBgTop: "#FFFFFF",
      cardBgBot: "#FFFFFF",
      cardBorder: "rgba(20, 21, 24, 0.09)",
      cardTopRim: "rgba(255, 255, 255, 0.92)",
      shadow1: "rgba(15, 23, 42, 0.075)",
      shadow2: "rgba(15, 23, 42, 0.05)",
      ink1: "#141518",
      ink2: "#5B616E",
      ink3: "#8B919D",
      accent: "#FF4522",
      hairline: "rgba(20, 21, 24, 0.075)",
      pillBg: "#F4F5F7",
      pillBorder: "rgba(20, 21, 24, 0.07)",
      trayBg: "#F6F7F9",
      trayBorder: "rgba(20, 21, 24, 0.068)",
      podBg: "#F6F8FA",
      podBorderHigh: "rgba(22, 163, 74, 0.24)",
      podBorderMid: "rgba(217, 119, 6, 0.24)",
      podBorderLow: "rgba(20, 21, 24, 0.085)",
      emerald: "#16A34A",
      amber: "#D97706",
      slate: "#8B919D",
      tickOff: "rgba(20, 21, 24, 0.085)",
      barTrack: "rgba(20, 21, 24, 0.065)",
      rankBars: [
        "#FF4522",
        "#2A2E37",
        "#5B616E",
        "#828996",
        "#A3A9B5",
      ],
      heat: ["#EBEEF3", "#FFD7CC", "#FFA188", "#FF6A45", "#E83615"],
      peakReticle: "rgba(20, 21, 24, 0.85)",
      agentColors: {
        claude: "#D97757",
        codex: "#4F46E5",
        antigravity: "#2563EB",
        gemini: "#2563EB",
        grok: "#1F2937",
      },
      watermarkAlpha: 0.56,
    },
  };

  const MONTHS_EN = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const MONTHS_EN_UPPER = MONTHS_EN.map((m) => m.toUpperCase());

  const AGENT_DISPLAY = {
    antigravity: { name: "Antigravity", short: "Agy", icon: "./icons/antigravity-color.svg" },
    codex: { name: "Codex", short: "Codex", icon: "./icons/codex-color.svg" },
    claude: { name: "Claude Code", short: "Claude", icon: "./icons/claude-color.svg" },
    grok: { name: "Grok", short: "Grok", icon: "./icons/grok-color.svg" },
  };

  const SOURCE_SHORT = {
    antigravity: "Agy",
    gemini: "Gemini",
    codex: "Codex",
    claude: "Claude",
    grok: "Grok",
  };

  const iconCache = new Map();
  let iconListeners = [];

  function preloadIcons(onReady) {
    if (typeof onReady === "function") {
      iconListeners.push(onReady);
    }
    for (const [id, meta] of Object.entries(AGENT_DISPLAY)) {
      if (iconCache.has(id)) continue;
      const img = new Image();
      const entry = { img, loaded: false };
      iconCache.set(id, entry);
      img.onload = () => {
        entry.loaded = true;
        iconListeners.forEach((fn) => {
          try {
            fn();
          } catch (_) {}
        });
      };
      img.onerror = () => {
        entry.loaded = false;
      };
      img.src = meta.icon;
    }
  }

  function trimTrailingZero(str) {
    return str.replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
  }

  function formatTokensParts(n, lang) {
    const num = Math.max(0, Number(n) || 0);
    if (lang === "zh") {
      if (num >= 1e8) {
        const yi = num / 1e8;
        const val =
          yi >= 100
            ? trimTrailingZero(yi.toFixed(1))
            : yi >= 10
              ? yi.toFixed(1)
              : yi.toFixed(2);
        return { num: val, unit: "亿" };
      }
      if (num >= 1e4) {
        const wan = num / 1e4;
        const val = wan >= 100 ? String(Math.round(wan)) : trimTrailingZero(wan.toFixed(1));
        return { num: val, unit: "万" };
      }
      return { num: String(Math.round(num)), unit: "" };
    }

    if (num >= 1e12) return { num: (num / 1e12).toFixed(2), unit: "T" };
    if (num >= 1e9) return { num: (num / 1e9).toFixed(2), unit: "B" };
    if (num >= 1e6) return { num: (num / 1e6).toFixed(num >= 1e8 ? 1 : 2), unit: "M" };
    if (num >= 1e3) return { num: (num / 1e3).toFixed(num >= 1e5 ? 0 : 1), unit: "K" };
    return { num: String(Math.round(num)), unit: "" };
  }

  function formatTokensCompact(n, lang) {
    const p = formatTokensParts(n, lang);
    return `${p.num}${p.unit}`;
  }

  function addTotals(dst, src) {
    if (!src) return dst;
    dst.input_tokens += Number(src.input_tokens) || 0;
    dst.cached_input_tokens += Number(src.cached_input_tokens) || 0;
    dst.output_tokens += Number(src.output_tokens) || 0;
    dst.reasoning_tokens += Number(src.reasoning_tokens) || 0;
    dst.total_tokens += Number(src.total_tokens) || 0;
    dst.turns += Number(src.turns) || 0;
    return dst;
  }

  function emptyTotals() {
    return {
      input_tokens: 0,
      cached_input_tokens: 0,
      output_tokens: 0,
      reasoning_tokens: 0,
      total_tokens: 0,
      turns: 0,
    };
  }

  function extractDayScopeTotals(dayPoint, scope) {
    if (!dayPoint) return emptyTotals();
    if (scope === "antigravity") {
      const out = emptyTotals();
      addTotals(out, dayPoint.antigravity);
      addTotals(out, dayPoint.gemini);
      return out;
    }
    if (scope === "codex") return addTotals(emptyTotals(), dayPoint.codex);
    if (scope === "claude") return addTotals(emptyTotals(), dayPoint.claude);
    if (scope === "grok") return addTotals(emptyTotals(), dayPoint.grok);
    return addTotals(emptyTotals(), dayPoint.totals);
  }

  function parseIsoDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function formatIsoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function addDays(date, offset) {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    next.setDate(next.getDate() + offset);
    return next;
  }

  function suggestDefaultRange(_report, _scope) {
    return "30d";
  }

  function extractTopModels(report, scope, range, totalScopeTokens) {
    if (!report) return [];
    const raw = range === "90d" ? report.models_90d : report.models_30d;
    if (!Array.isArray(raw) || !raw.length) return [];

    const filtered = raw.filter((row) => {
      const tok = Number(row?.totals?.total_tokens) || 0;
      if (tok <= 0) return false;
      const src = String(row.source || "").toLowerCase();
      if (scope === "all") return true;
      if (scope === "antigravity") return src === "antigravity" || src === "gemini";
      return src === scope;
    });

    filtered.sort(
      (a, b) =>
        (Number(b.totals?.total_tokens) || 0) - (Number(a.totals?.total_tokens) || 0)
    );

    const denom = Math.max(
      1,
      totalScopeTokens ||
        filtered.reduce((acc, r) => acc + (Number(r.totals?.total_tokens) || 0), 0)
    );

    return filtered.slice(0, 5).map((r) => {
      const tok = Number(r.totals?.total_tokens) || 0;
      return {
        model: String(r.model || "Unknown"),
        source: String(r.source || "").toLowerCase(),
        tokens: tok,
        sharePct: Math.min(100, (tok / denom) * 100),
      };
    });
  }

  function buildShareModel(report, scope, range) {
    const is30d = range === "30d";
    const cols = is30d ? 10 : 13;
    const rows = is30d ? 3 : 7;
    const todayDate = (report && parseIsoDate(report.today)) || new Date();
    const todayNorm = new Date(
      todayDate.getFullYear(),
      todayDate.getMonth(),
      todayDate.getDate()
    );
    const todayDow = (todayNorm.getDay() + 6) % 7; // ISO Mon=0..Sun=6
    const startDate = is30d
      ? addDays(todayNorm, -29)
      : addDays(todayNorm, -((cols - 1) * 7 + todayDow));

    const byDate = new Map();
    if (report && Array.isArray(report.daily)) {
      for (const pt of report.daily) {
        byDate.set(pt.date, pt);
      }
    }

    const totals = emptyTotals();
    const agentTotals = {
      claude: 0,
      codex: 0,
      antigravity: 0,
      grok: 0,
    };

    const cells = [];
    const activeValues = [];
    let activeDays = 0;
    let totalDays = 0;
    let peakCell = null;

    if (is30d) {
      // Exact 30-day calendar matrix arranged chronologically in 10 columns x 3 rows
      for (let idx = 0; idx < 30; idx++) {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const dt = addDays(startDate, idx);
        const iso = formatIsoDate(dt);
        totalDays += 1;
        const pt = byDate.get(iso);
        const dayTot = extractDayScopeTotals(pt, scope);
        addTotals(totals, dayTot);

        if (pt) {
          agentTotals.claude += Number(pt.claude?.total_tokens) || 0;
          agentTotals.codex += Number(pt.codex?.total_tokens) || 0;
          agentTotals.antigravity +=
            (Number(pt.antigravity?.total_tokens) || 0) +
            (Number(pt.gemini?.total_tokens) || 0);
          agentTotals.grok += Number(pt.grok?.total_tokens) || 0;
        }

        const val = dayTot.total_tokens;
        const cell = { col, row, date: dt, iso, future: false, tokens: val, level: 0 };
        if (val > 0) {
          activeDays += 1;
          activeValues.push(val);
          if (!peakCell || val > peakCell.tokens) {
            peakCell = cell;
          }
        }
        cells.push(cell);
      }
    } else {
      // Classic 13-week ISO Mon..Sun activity matrix (~90 days)
      for (let col = 0; col < cols; col++) {
        for (let row = 0; row < rows; row++) {
          const dayIdx = col * 7 + row;
          const dt = addDays(startDate, dayIdx);
          const isFuture = dt > todayNorm;
          const iso = formatIsoDate(dt);
          if (isFuture) {
            cells.push({ col, row, date: dt, iso, future: true, tokens: 0, level: 0 });
            continue;
          }
          totalDays += 1;
          const pt = byDate.get(iso);
          const dayTot = extractDayScopeTotals(pt, scope);
          addTotals(totals, dayTot);

          if (pt) {
            agentTotals.claude += Number(pt.claude?.total_tokens) || 0;
            agentTotals.codex += Number(pt.codex?.total_tokens) || 0;
            agentTotals.antigravity +=
              (Number(pt.antigravity?.total_tokens) || 0) +
              (Number(pt.gemini?.total_tokens) || 0);
            agentTotals.grok += Number(pt.grok?.total_tokens) || 0;
          }

          const val = dayTot.total_tokens;
          const cell = { col, row, date: dt, iso, future: false, tokens: val, level: 0 };
          if (val > 0) {
            activeDays += 1;
            activeValues.push(val);
            if (!peakCell || val > peakCell.tokens) {
              peakCell = cell;
            }
          }
          cells.push(cell);
        }
      }
    }

    // Outlier-resistant P90-anchored 5-step intensity scale
    if (activeValues.length > 0) {
      activeValues.sort((a, b) => a - b);
      const anchorIdx =
        activeValues.length >= 4
          ? Math.min(activeValues.length - 1, Math.floor((activeValues.length - 1) * 0.9))
          : activeValues.length - 1;
      const anchor = Math.max(1, activeValues[anchorIdx]);
      for (const c of cells) {
        if (c.future || c.tokens <= 0) {
          c.level = 0;
          continue;
        }
        const ratio = c.tokens / anchor;
        if (ratio <= 0.2) c.level = 1;
        else if (ratio <= 0.5) c.level = 2;
        else if (ratio <= 0.85) c.level = 3;
        else c.level = 4;
      }
    }

    const promptTotal = totals.input_tokens + totals.cached_input_tokens;
    const cacheHitRate =
      promptTotal > 0
        ? Math.max(0, Math.min(100, (totals.cached_input_tokens / promptTotal) * 100))
        : null;

    const agentBreakdown = [
      { id: "claude", tokens: agentTotals.claude },
      { id: "codex", tokens: agentTotals.codex },
      { id: "antigravity", tokens: agentTotals.antigravity },
      { id: "grok", tokens: agentTotals.grok },
    ]
      .filter((a) => a.tokens > 0)
      .sort((a, b) => b.tokens - a.tokens);

    const agentSum = agentBreakdown.reduce((acc, a) => acc + a.tokens, 0) || 1;
    for (const a of agentBreakdown) {
      a.pct = (a.tokens / agentSum) * 100;
    }

    const topModels = extractTopModels(report, scope, range, totals.total_tokens);

    return {
      scope,
      range,
      cols,
      rows,
      weeks: cols,
      startDate,
      endDate: todayNorm,
      cells,
      totals,
      promptTotal,
      cacheHitRate,
      activeDays,
      totalDays,
      peakCell,
      activeAvg: activeDays > 0 ? totals.total_tokens / activeDays : 0,
      agentBreakdown,
      topModels,
    };
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function clipText(ctx, text, maxWidth) {
    const str = String(text || "");
    if (ctx.measureText(str).width <= maxWidth) return str;
    const ell = "…";
    const ellW = ctx.measureText(ell).width;
    let lo = 0;
    let hi = str.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ctx.measureText(str.slice(0, mid)).width + ellW <= maxWidth) {
        lo = mid;
      } else {
        hi = mid - 1;
      }
    }
    return str.slice(0, Math.max(1, lo)) + ell;
  }

  function drawProviderIcon(ctx, id, x, y, size) {
    const entry = iconCache.get(id);
    if (!entry || !entry.loaded) return false;
    ctx.save();
    if (id === "codex" || id === "grok") {
      roundRectPath(ctx, x, y, size, size, 3.5);
      ctx.clip();
    }
    ctx.drawImage(entry.img, x, y, size, size);
    ctx.restore();
    return true;
  }

  function formatHorizonLabel(startDate, endDate, range, lang) {
    const sy = startDate.getFullYear();
    const sm = startDate.getMonth();
    const sd = startDate.getDate();
    const ey = endDate.getFullYear();
    const em = endDate.getMonth();
    const ed = endDate.getDate();
    if (range === "30d") {
      if (lang === "zh") {
        const sStr = `${String(sm + 1).padStart(2, "0")}.${String(sd).padStart(2, "0")}`;
        const eStr = `${String(em + 1).padStart(2, "0")}.${String(ed).padStart(2, "0")}`;
        return `${sStr} – ${eStr} · 30天`;
      }
      return `${MONTHS_EN_UPPER[sm]} ${sd} – ${MONTHS_EN_UPPER[em]} ${ed} · 30D`;
    }
    if (lang === "zh") {
      const sStr = `${sy}.${String(sm + 1).padStart(2, "0")}`;
      const eStr = `${ey}.${String(em + 1).padStart(2, "0")}`;
      return `${sStr} – ${eStr} · 90天`;
    }
    return `${MONTHS_EN_UPPER[sm]} ${sy} – ${MONTHS_EN_UPPER[em]} ${ey} · 90D`;
  }

  function formatShortDate(date, lang) {
    if (!date) return "--";
    if (lang === "zh") {
      return `${date.getMonth() + 1}月${date.getDate()}日`;
    }
    return `${MONTHS_EN[date.getMonth()]} ${date.getDate()}`;
  }

  function formatSharePct(pct) {
    if (pct >= 99.95) return "100%";
    if (pct < 0.1 && pct > 0) return "<0.1%";
    if (pct >= 10) return `${pct.toFixed(1)}%`;
    return `${pct.toFixed(1)}%`;
  }

  function drawCard(canvas, options) {
    if (!canvas) return null;
    const {
      report = null,
      scope = "all",
      range = "30d",
      theme: themeName = "obsidian",
      lang = "en",
      loading = false,
    } = options || {};

    const th = THEMES[themeName] || THEMES.obsidian;
    const isZh = lang === "zh";
    const model = buildShareModel(report, scope, range);

    const targetW = LOGICAL_W * EXPORT_SCALE;
    const targetH = LOGICAL_H * EXPORT_SCALE;
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.setTransform(EXPORT_SCALE, 0, 0, EXPORT_SCALE, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    // 1. Studio Mat + Architectural Micro-Dot Grid + Subtle Obsidian Ember Wash
    ctx.fillStyle = th.matBg;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    ctx.fillStyle = th.matDot;
    for (let x = 12; x <= LOGICAL_W - 12; x += 24) {
      for (let y = 12; y <= LOGICAL_H - 12; y += 24) {
        ctx.beginPath();
        ctx.arc(x, y, 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (th.isDark) {
      const glow = ctx.createRadialGradient(220, 130, 0, 220, 130, 420);
      glow.addColorStop(0, "rgba(255, 69, 34, 0.088)");
      glow.addColorStop(1, "rgba(255, 69, 34, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }

    // 2. Card Chassis (24, 24, 912, 552, rx=24) with 2-Layer Shadow + Specular Top Rim
    const cardX = 24;
    const cardY = 24;
    const cardW = 912;
    const cardH = 552;
    const cardR = 24;

    ctx.save();
    ctx.shadowColor = th.shadow1;
    ctx.shadowBlur = th.isDark ? 40 : 32;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = th.isDark ? 18 : 12;
    roundRectPath(ctx, cardX, cardY, cardW, cardH, cardR);
    ctx.fillStyle = th.cardBgTop;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = th.shadow2;
    ctx.shadowBlur = th.isDark ? 6 : 3;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = th.isDark ? 2 : 1;
    roundRectPath(ctx, cardX, cardY, cardW, cardH, cardR);
    const cardGrad = ctx.createLinearGradient(0, cardY, 0, cardY + cardH);
    cardGrad.addColorStop(0, th.cardBgTop);
    cardGrad.addColorStop(1, th.cardBgBot);
    ctx.fillStyle = cardGrad;
    ctx.fill();
    ctx.restore();

    roundRectPath(ctx, cardX + 0.5, cardY + 0.5, cardW - 1, cardH - 1, cardR);
    ctx.strokeStyle = th.cardBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle specular catchlight along the top edge
    ctx.save();
    const rimGrad = ctx.createLinearGradient(cardX + 24, 0, cardX + cardW - 24, 0);
    rimGrad.addColorStop(0, "rgba(255,255,255,0)");
    rimGrad.addColorStop(0.25, th.cardTopRim);
    rimGrad.addColorStop(0.75, th.cardTopRim);
    rimGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX + 28, cardY + 0.5);
    ctx.lineTo(cardX + cardW - 28, cardY + 0.5);
    ctx.stroke();
    ctx.restore();

    // 3. Header Strip (y=48..74, center y=61)
    let curX = 64;
    const headerCy = 61;

    if (scope === "all") {
      const iconsToDraw =
        model.agentBreakdown.length > 0
          ? model.agentBreakdown.map((a) => a.id)
          : ["antigravity", "codex", "claude", "grok"];
      for (const pid of iconsToDraw) {
        roundRectPath(ctx, curX, headerCy - 11, 22, 22, 6);
        ctx.fillStyle = th.pillBg;
        ctx.fill();
        ctx.strokeStyle = th.pillBorder;
        ctx.lineWidth = 1;
        ctx.stroke();
        drawProviderIcon(ctx, pid, curX + 3, headerCy - 8, 16);
        curX += 26;
      }
      curX += 6;
    } else {
      roundRectPath(ctx, curX, headerCy - 11, 22, 22, 6);
      ctx.fillStyle = th.pillBg;
      ctx.fill();
      ctx.strokeStyle = th.pillBorder;
      ctx.lineWidth = 1;
      ctx.stroke();
      drawProviderIcon(ctx, scope, curX + 3, headerCy - 8, 16);
      curX += 31;
    }

    const scopeTitle =
      scope === "all"
        ? isZh
          ? "全部 Agent"
          : "All Agents"
        : AGENT_DISPLAY[scope]?.name || scope;

    ctx.font = `700 15px ${FONT_SANS}`;
    ctx.fillStyle = th.ink1;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(scopeTitle, curX, headerCy + 0.5);
    curX += ctx.measureText(scopeTitle).width + 9;

    ctx.fillStyle = th.ink3;
    ctx.font = `600 12px ${FONT_SANS}`;
    ctx.fillText("·", curX, headerCy + 0.5);
    curX += ctx.measureText("·").width + 9;

    const subtitle = isZh ? "Token 用量" : "TOKEN LEDGER";
    ctx.font = isZh ? `600 12.5px ${FONT_SANS}` : `600 11.5px ${FONT_MONO}`;
    ctx.fillStyle = th.ink3;
    ctx.fillText(subtitle, curX, headerCy + 0.5);

    // Header Right: Horizon Capsule
    const horizonText = formatHorizonLabel(model.startDate, model.endDate, range, lang);
    ctx.font = `600 11px ${FONT_MONO}`;
    const horizonW = Math.ceil(ctx.measureText(horizonText).width) + 22;
    const pillX = 896 - horizonW;
    const pillY = 48;
    roundRectPath(ctx, pillX, pillY, horizonW, 26, 13);
    ctx.fillStyle = th.pillBg;
    ctx.fill();
    ctx.strokeStyle = th.pillBorder;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = th.ink2;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(horizonText, pillX + horizonW / 2, pillY + 13.5);

    // 4. Hero Left: Monumental Total Tokens (x=64..596, y=88..198)
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = isZh ? `700 11px ${FONT_SANS}` : `700 10.5px ${FONT_SANS}`;
    ctx.fillStyle = th.ink3;
    ctx.fillText(isZh ? "总 TOKEN 消耗" : "TOTAL TOKENS", 64, 102);

    const tokParts = formatTokensParts(model.totals.total_tokens, lang);
    let numSize = 64;
    let unitSize = isZh ? 40 : 44;
    const unitGap = isZh ? 5 : 4;

    const measureHero = (ns, us) => {
      ctx.font = `800 ${ns}px ${FONT_SANS}`;
      const nw = ctx.measureText(tokParts.num).width;
      ctx.font = `700 ${us}px ${FONT_SANS}`;
      const uw = tokParts.unit ? ctx.measureText(tokParts.unit).width + unitGap : 0;
      return { nw, uw, total: nw + uw };
    };

    let dims = measureHero(numSize, unitSize);
    if (dims.total > 516) {
      numSize = 56;
      unitSize = isZh ? 35 : 38;
      dims = measureHero(numSize, unitSize);
    }
    if (dims.total > 516) {
      numSize = 48;
      unitSize = isZh ? 30 : 32;
      dims = measureHero(numSize, unitSize);
    }

    const heroBaselineY = 160;
    ctx.font = `800 ${numSize}px ${FONT_SANS}`;
    ctx.fillStyle = th.ink1;
    ctx.fillText(tokParts.num, 64, heroBaselineY);

    if (tokParts.unit) {
      ctx.font = `700 ${unitSize}px ${FONT_SANS}`;
      ctx.fillStyle = th.accent;
      ctx.fillText(tokParts.unit, 64 + dims.nw + unitGap, heroBaselineY - (isZh ? 2 : 0));
    }

    // Hero Left Sub-context: Multi-agent stacked bar when All & >=2 agents, else In/Out/Cache breakdown
    if (scope === "all" && model.agentBreakdown.length >= 2) {
      const barX = 64;
      const barY = 175;
      const barW = 460;
      const barH = 5;
      const segGap = 2.5;
      const count = model.agentBreakdown.length;
      const availW = barW - segGap * (count - 1);

      const rawWidths = model.agentBreakdown.map((a) =>
        Math.max(8, Math.round((a.pct / 100) * availW))
      );
      const sumW = rawWidths.reduce((s, w) => s + w, 0);
      rawWidths[0] = Math.max(8, rawWidths[0] + (availW - sumW));

      let sx = barX;
      model.agentBreakdown.forEach((a, idx) => {
        const sw = rawWidths[idx];
        roundRectPath(ctx, sx, barY, sw, barH, 2.5);
        ctx.fillStyle = th.agentColors[a.id] || th.accent;
        ctx.fill();
        sx += sw + segGap;
      });

      let lx = barX;
      const ly = 196;
      ctx.textBaseline = "alphabetic";
      model.agentBreakdown.forEach((a) => {
        const meta = AGENT_DISPLAY[a.id];
        const color = th.agentColors[a.id] || th.accent;
        ctx.beginPath();
        ctx.arc(lx + 3, ly - 3.5, 3, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        lx += 11;

        const nameTxt = meta ? meta.name : a.id;
        ctx.font = `600 11.5px ${FONT_SANS}`;
        ctx.fillStyle = th.ink2;
        ctx.fillText(nameTxt, lx, ly);
        lx += ctx.measureText(nameTxt).width + 5;

        const pctTxt = `${Math.round(a.pct)}%`;
        ctx.font = `600 11.5px ${FONT_MONO}`;
        ctx.fillStyle = th.ink1;
        ctx.fillText(pctTxt, lx, ly);
        lx += ctx.measureText(pctTxt).width + 16;
      });
    } else {
      const inStr = formatTokensCompact(model.totals.input_tokens, lang);
      const outStr = formatTokensCompact(
        model.totals.output_tokens + model.totals.reasoning_tokens,
        lang
      );
      const cacheStr = formatTokensCompact(model.totals.cached_input_tokens, lang);
      const subText = isZh
        ? `输入 ${inStr} · 输出 ${outStr} · 缓存 ${cacheStr}`
        : `In ${inStr} · Out ${outStr} · Cache ${cacheStr}`;
      ctx.font = `500 12px ${isZh ? FONT_SANS : FONT_MONO}`;
      ctx.fillStyle = th.ink2;
      ctx.fillText(subText, 64, 190);
    }

    // 5. Hero Right: Machined Cache Efficiency Pod (616, 88, 280, 110, rx=16)
    const podX = 616;
    const podY = 88;
    const podW = 280;
    const podH = 110;

    const rate = model.cacheHitRate;
    const tierColor =
      rate == null
        ? th.slate
        : rate >= 70
          ? th.emerald
          : rate >= 35
            ? th.amber
            : th.slate;
    const podBorder =
      rate == null
        ? th.podBorderLow
        : rate >= 70
          ? th.podBorderHigh
          : rate >= 35
            ? th.podBorderMid
            : th.podBorderLow;

    roundRectPath(ctx, podX, podY, podW, podH, 16);
    ctx.fillStyle = th.podBg;
    ctx.fill();
    ctx.strokeStyle = podBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    if (th.isDark && rate != null && rate >= 35) {
      ctx.save();
      roundRectPath(ctx, podX, podY, podW, podH, 16);
      ctx.clip();
      const podGlow = ctx.createRadialGradient(
        podX + podW - 20,
        podY + 10,
        0,
        podX + podW - 20,
        podY + 10,
        135
      );
      podGlow.addColorStop(
        0,
        rate >= 70 ? "rgba(34, 197, 94, 0.10)" : "rgba(245, 158, 11, 0.10)"
      );
      podGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = podGlow;
      ctx.fillRect(podX, podY, podW, podH);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(podX + 21, podY + 17, 3, 0, Math.PI * 2);
    ctx.fillStyle = tierColor;
    ctx.fill();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `700 10.5px ${FONT_SANS}`;
    ctx.fillStyle = th.ink2;
    ctx.fillText(isZh ? "缓存命中率" : "CACHE HIT RATE", podX + 30, podY + 17.5);

    ctx.textBaseline = "alphabetic";
    if (rate == null) {
      ctx.font = `800 36px ${FONT_SANS}`;
      ctx.fillStyle = th.ink3;
      ctx.fillText("--", podX + 18, podY + 60);
    } else {
      const rateNum = rate >= 99.95 ? "100" : rate <= 0 ? "0" : rate.toFixed(1);
      ctx.font = `800 38px ${FONT_SANS}`;
      ctx.fillStyle = th.ink1;
      ctx.fillText(rateNum, podX + 18, podY + 60);
      const rw = ctx.measureText(rateNum).width;
      ctx.font = `700 22px ${FONT_SANS}`;
      ctx.fillStyle = tierColor;
      ctx.fillText("%", podX + 18 + rw + 2, podY + 59);
    }

    const ticks = 20;
    const filledTicks = rate == null ? 0 : Math.round((rate / 100) * ticks);
    const tickW = 8;
    const tickH = 9;
    const tickGap = 4.4;
    const tickStartX = podX + 18;
    const tickY = podY + 71;
    for (let i = 0; i < ticks; i++) {
      roundRectPath(ctx, tickStartX + i * (tickW + tickGap), tickY, tickW, tickH, 2);
      ctx.fillStyle = i < filledTicks ? tierColor : th.tickOff;
      ctx.fill();
    }

    const ratioText =
      model.promptTotal > 0
        ? isZh
          ? `缓存 ${formatTokensCompact(model.totals.cached_input_tokens, lang)} / 总输入 ${formatTokensCompact(model.promptTotal, lang)}`
          : `${formatTokensCompact(model.totals.cached_input_tokens, lang)} cached / ${formatTokensCompact(model.promptTotal, lang)} prompt`
        : isZh
          ? "暂无输入缓存样本"
          : "No prompt cache data";
    ctx.font = `500 10.5px ${isZh ? FONT_SANS : FONT_MONO}`;
    ctx.fillStyle = th.ink3;
    ctx.fillText(ratioText, podX + 18, podY + 98);

    // 6. PRIMARY CO-HERO: Top Models Leaderboard Module (64, 212, 832, 180, rx=16)
    const modX = 64;
    const modY = 212;
    const modW = 832;
    const modH = 180;

    roundRectPath(ctx, modX, modY, modW, modH, 16);
    ctx.fillStyle = th.trayBg;
    ctx.fill();
    ctx.strokeStyle = th.trayBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Module Header
    const modHeadY = modY + 21;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `700 11px ${FONT_SANS}`;
    ctx.fillStyle = th.ink2;
    const modTitle = isZh ? "模型消耗排行" : "TOP MODELS";
    ctx.fillText(modTitle, modX + 20, modHeadY);
    const modTitleW = ctx.measureText(modTitle).width;

    const topCount = model.topModels.length;
    if (topCount > 0) {
      const badgeTxt = `TOP ${topCount}`;
      ctx.font = `700 9.5px ${FONT_MONO}`;
      const bw = Math.ceil(ctx.measureText(badgeTxt).width) + 12;
      const bx = modX + 20 + modTitleW + 9;
      roundRectPath(ctx, bx, modHeadY - 8.5, bw, 17, 8.5);
      ctx.fillStyle = th.pillBg;
      ctx.fill();
      ctx.strokeStyle = th.pillBorder;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = th.ink3;
      ctx.textAlign = "center";
      ctx.fillText(badgeTxt, bx + bw / 2, modHeadY + 0.5);
    }

    ctx.textAlign = "right";
    ctx.font = `600 10px ${isZh ? FONT_SANS : FONT_MONO}`;
    ctx.fillStyle = th.ink3;
    ctx.fillText(isZh ? "消耗量 · 占比" : "TOKENS · SHARE", modX + modW - 20, modHeadY);

    ctx.strokeStyle = th.hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(modX + 20, modY + 36.5);
    ctx.lineTo(modX + modW - 20, modY + 36.5);
    ctx.stroke();

    // Model Rows (up to Top 5, smoothly spaced for 1..5 models)
    if (topCount === 0) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `500 12px ${FONT_SANS}`;
      ctx.fillStyle = th.ink3;
      ctx.fillText(
        loading
          ? isZh
            ? "正在离线扫描模型消耗数据…"
            : "Scanning local model usage offline…"
          : isZh
            ? "该时间窗口内暂无模型使用记录"
            : "No model usage records in this window",
        modX + modW / 2,
        modY + 108
      );
    } else {
      const listTop = modY + 44;
      const listBottom = modY + modH - 10;
      const listH = listBottom - listTop;
      const rowStep = Math.min(34, listH / topCount);
      const startY = listTop + (listH - rowStep * topCount) / 2;
      const maxModelTok = Math.max(1, model.topModels[0].tokens);

      const rankX = modX + 20;
      const dotX = modX + 46;
      const nameX = modX + 58;
      const barX = modX + 356;
      const barW = 286;
      const tokRightX = modX + 748;
      const pctRightX = modX + modW - 20;

      model.topModels.forEach((row, idx) => {
        const cy = startY + idx * rowStep + rowStep / 2;
        const isFirst = idx === 0;

        // Subtle highlight pill behind #1 row
        if (isFirst) {
          roundRectPath(ctx, modX + 12, cy - rowStep * 0.44, modW - 24, rowStep * 0.88, 8);
          ctx.fillStyle = th.isDark
            ? "rgba(255, 69, 34, 0.065)"
            : "rgba(255, 69, 34, 0.048)";
          ctx.fill();
        }

        // Rank number 01..05
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.font = `700 11px ${FONT_MONO}`;
        ctx.fillStyle = isFirst ? th.accent : th.ink3;
        ctx.fillText(`0${idx + 1}`, rankX, cy + 0.5);

        // Provider color dot
        ctx.beginPath();
        ctx.arc(dotX, cy, 3, 0, Math.PI * 2);
        ctx.fillStyle = th.agentColors[row.source] || th.accent;
        ctx.fill();

        // Model name (+ compact source tag when scope === "all")
        let sourceTagW = 0;
        const srcLabel = scope === "all" ? SOURCE_SHORT[row.source] || "" : "";
        if (srcLabel) {
          ctx.font = `600 9.5px ${FONT_MONO}`;
          sourceTagW = Math.ceil(ctx.measureText(srcLabel).width) + 12 + 7;
        }
        const maxNameW = barX - nameX - 16 - sourceTagW;
        ctx.font = `${isFirst ? 700 : 600} 12.5px ${FONT_SANS}`;
        ctx.fillStyle = isFirst ? th.ink1 : th.ink1;
        const clippedName = clipText(ctx, row.model, maxNameW);
        ctx.fillText(clippedName, nameX, cy + 0.5);
        const nameW = ctx.measureText(clippedName).width;

        if (srcLabel) {
          const sx = nameX + nameW + 7;
          ctx.font = `600 9.5px ${FONT_MONO}`;
          const tw = Math.ceil(ctx.measureText(srcLabel).width) + 10;
          roundRectPath(ctx, sx, cy - 8, tw, 16, 4);
          ctx.fillStyle = th.pillBg;
          ctx.fill();
          ctx.strokeStyle = th.pillBorder;
          ctx.lineWidth = 0.75;
          ctx.stroke();
          ctx.fillStyle = th.ink3;
          ctx.textAlign = "center";
          ctx.fillText(srcLabel, sx + tw / 2, cy + 0.5);
          ctx.textAlign = "left";
        }

        // Proportional horizontal capsule bar
        const barH = 6;
        const barY = cy - barH / 2;
        roundRectPath(ctx, barX, barY, barW, barH, 3);
        ctx.fillStyle = th.barTrack;
        ctx.fill();

        const fillW = Math.max(6, Math.round((row.tokens / maxModelTok) * barW));
        roundRectPath(ctx, barX, barY, fillW, barH, 3);
        ctx.fillStyle = th.rankBars[idx] || th.rankBars[th.rankBars.length - 1];
        ctx.fill();

        // Token count (right-aligned)
        ctx.textAlign = "right";
        ctx.font = `700 12.5px ${isZh ? FONT_SANS : FONT_MONO}`;
        ctx.fillStyle = isFirst ? th.ink1 : th.ink1;
        ctx.fillText(formatTokensCompact(row.tokens, lang), tokRightX, cy + 0.5);

        // Share % (right-aligned)
        ctx.font = `600 11px ${FONT_MONO}`;
        ctx.fillStyle = isFirst ? th.accent : th.ink3;
        ctx.fillText(formatSharePct(row.sharePct), pctRightX, cy + 0.5);
      });
    }

    // 7. COMPACT SECONDARY STRIP: Activity Heatmap + Key Stats (64, 404, 832, 126, rx=16)
    const trayX = 64;
    const trayY = 404;
    const trayW = 832;
    const trayH = 126;

    roundRectPath(ctx, trayX, trayY, trayW, trayH, 16);
    ctx.fillStyle = th.trayBg;
    ctx.fill();
    ctx.strokeStyle = th.trayBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Compact tray header: Left title + Right Less/More legend
    const heatHeadY = trayY + 16;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `700 10px ${FONT_SANS}`;
    ctx.fillStyle = th.ink3;
    ctx.fillText(isZh ? "活跃热力图" : "ACTIVITY HEATMAP", trayX + 20, heatHeadY);

    const moreText = isZh ? "多" : "More";
    const lessText = isZh ? "少" : "Less";
    ctx.font = `500 9.5px ${isZh ? FONT_SANS : FONT_MONO}`;
    ctx.textAlign = "right";
    ctx.fillStyle = th.ink3;
    ctx.fillText(moreText, trayX + trayW - 20, heatHeadY);
    const moreW = ctx.measureText(moreText).width;
    const swSize = 8.5;
    const swGap = 3;
    const swatchesW = 5 * swSize + 4 * swGap;
    const swStartX = trayX + trayW - 20 - moreW - 6 - swatchesW;
    for (let i = 0; i < 5; i++) {
      roundRectPath(
        ctx,
        swStartX + i * (swSize + swGap),
        heatHeadY - swSize / 2,
        swSize,
        swSize,
        2
      );
      ctx.fillStyle = th.heat[i];
      ctx.fill();
    }
    ctx.fillStyle = th.ink3;
    ctx.fillText(lessText, swStartX - 6, heatHeadY);

    // Compact Heatmap Matrix + Companion Telemetry
    let gridX = trayX + 20;
    let gridY, cellSize, cellGap, cellR;
    if (range === "30d") {
      cellSize = 18;
      cellGap = 5;
      cellR = 4.5;
      gridY = trayY + 41;
    } else {
      cellSize = 10.5;
      cellGap = 2.5;
      cellR = 2.5;
      gridY = trayY + 31;
    }
    const stride = cellSize + cellGap;
    const gridW = model.cols * cellSize + (model.cols - 1) * cellGap;

    for (const c of model.cells) {
      if (c.future) continue;
      const cx = gridX + c.col * stride;
      const cy = gridY + c.row * stride;
      const isPeak = model.peakCell && model.peakCell === c;

      if (isPeak && th.isDark) {
        ctx.save();
        ctx.shadowColor = "rgba(255, 69, 34, 0.44)";
        ctx.shadowBlur = 5;
        roundRectPath(ctx, cx, cy, cellSize, cellSize, cellR);
        ctx.fillStyle = th.heat[c.level];
        ctx.fill();
        ctx.restore();
      } else {
        roundRectPath(ctx, cx, cy, cellSize, cellSize, cellR);
        ctx.fillStyle = th.heat[c.level];
        ctx.fill();
      }

      if (isPeak) {
        const pad = 1.2;
        roundRectPath(
          ctx,
          cx - pad,
          cy - pad,
          cellSize + pad * 2,
          cellSize + pad * 2,
          cellR + pad
        );
        ctx.strokeStyle = th.peakReticle;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
    }

    // Companion stats right next to the compact heatmap
    const activeValStr = String(model.activeDays);
    const activeDenomStr = isZh ? `/${model.totalDays}天` : `/${model.totalDays}d`;
    const peakValStr = model.peakCell
      ? formatTokensCompact(model.peakCell.tokens, lang)
      : "--";
    const peakDateStr = model.peakCell ? formatShortDate(model.peakCell.date, lang) : "";
    const avgValStr =
      model.activeDays > 0 ? formatTokensCompact(model.activeAvg, lang) : "--";
    const avgUnitStr = model.activeDays > 0 ? (isZh ? "/天" : "/d") : "";

    const divX = Math.round(gridX + gridW + 24);
    ctx.strokeStyle = th.hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(divX + 0.5, trayY + 32);
    ctx.lineTo(divX + 0.5, trayY + trayH - 14);
    ctx.stroke();

    const statsLeft = divX + 22;
    const statsRight = trayX + trayW - 20;
    const statsW = statsRight - statsLeft;

    // 3 crisp horizontal telemetry columns beside 30D / 90D matrix
    const colW = statsW / 3;
    const cols = [
      {
        label: isZh ? "活跃天数" : "ACTIVE DAYS",
        val: activeValStr,
        sub: activeDenomStr,
        meta: isZh ? "有消耗记录" : "logged days",
      },
      {
        label: isZh ? "单日峰值" : "PEAK DAY",
        val: peakValStr,
        sub: "",
        meta: peakDateStr || "--",
      },
      {
        label: isZh ? "活跃日均" : "ACTIVE AVG",
        val: avgValStr,
        sub: avgUnitStr,
        meta: isZh ? "按活跃日计" : "per active day",
      },
    ];

    cols.forEach((c, i) => {
      const cx = statsLeft + i * colW;
      if (i > 0) {
        ctx.strokeStyle = th.hairline;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(cx - 10) + 0.5, trayY + 38);
        ctx.lineTo(Math.round(cx - 10) + 0.5, trayY + trayH - 18);
        ctx.stroke();
      }

      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.font = `700 10px ${FONT_SANS}`;
      ctx.fillStyle = th.ink3;
      ctx.fillText(c.label, cx, trayY + 48);

      ctx.font = `700 22px ${FONT_SANS}`;
      ctx.fillStyle = th.ink1;
      ctx.fillText(c.val, cx, trayY + 80);
      const vw = ctx.measureText(c.val).width;

      if (c.sub) {
        ctx.font = `500 11.5px ${isZh ? FONT_SANS : FONT_MONO}`;
        ctx.fillStyle = th.ink3;
        ctx.fillText(c.sub, cx + vw + 4, trayY + 79);
      }

      ctx.font = `500 10.5px ${isZh ? FONT_SANS : FONT_MONO}`;
      ctx.fillStyle = th.ink3;
      ctx.fillText(c.meta, cx, trayY + 104);
    });

    // 8. Whisper-Quiet Bottom-Right GitHub URL + VibeBar Maker's Stamp (bottom-left stays clean)
    ctx.save();
    ctx.globalAlpha = th.watermarkAlpha;
    const wmRight = 896;
    const wmCy = 553;
    ctx.font = `600 12px ${FONT_SANS}`;
    ctx.fillStyle = th.ink1;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("VibeBar", wmRight, wmCy + 0.5);
    const wordW = ctx.measureText("VibeBar").width;

    const markSize = 14;
    const markX = wmRight - wordW - 6 - markSize;
    const markY = wmCy - markSize / 2;
    const s = markSize / 24;

    ctx.beginPath();
    ctx.arc(markX + 9.5 * s, markY + 9.5 * s, 3.4 * s, 0, Math.PI * 2);
    ctx.fillStyle = th.accent;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(markX + 15.8 * s, markY + 14.5 * s, 2.7 * s, 0, Math.PI * 2);
    ctx.fillStyle = th.ink1;
    ctx.fill();

    ctx.save();
    ctx.globalAlpha = th.watermarkAlpha * 0.34;
    ctx.beginPath();
    ctx.arc(markX + 15.2 * s, markY + 7.8 * s, 1.7 * s, 0, Math.PI * 2);
    ctx.fillStyle = th.ink1;
    ctx.fill();
    ctx.restore();

    // Subtle GitHub repo address right to the left of the VibeBar mark
    ctx.save();
    ctx.globalAlpha = th.watermarkAlpha * 0.82;
    ctx.font = `500 10.5px ${FONT_MONO}`;
    ctx.fillStyle = th.ink2;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("github.com/NanmiCoder/VibeBar  ·", markX - 8, wmCy + 0.5);
    ctx.restore();
    ctx.restore();

    ctx.restore();
    return model;
  }

  window.VibeBarShareCard = {
    LOGICAL_W,
    LOGICAL_H,
    EXPORT_SCALE,
    preloadIcons,
    suggestDefaultRange,
    buildShareModel,
    drawCard,
  };
})();
