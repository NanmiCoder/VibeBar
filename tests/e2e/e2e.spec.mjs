import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const UI_DIR = path.resolve(HERE, "../../ui");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".mp3": "audio/mpeg",
  ".json": "application/json; charset=utf-8",
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const safeRel = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
      const filePath = path.resolve(rootDir, safeRel);
      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

/**
 * Injected before page scripts run: provides a deterministic in-memory mock of
 * `window.__TAURI__.core.invoke` and `window.__TAURI__.event.listen` matching
 * VibeBar's exact Rust command signatures.
 */
function installMockTauriInitScript(mockOptions = {}) {
  const opts = mockOptions || {};
  let priceChecks = 0;
  const priceSources = opts.priceScope ? [
    { id: "openai", name: "OpenAI", status: "ok", models: 24 },
    { id: "google", name: "Google Gemini API", status: "ok", models: 6 },
    { id: "qoder", name: "Qoder", status: "unverified", models: 0 },
  ] : [];
  let quotaCycleRefreshed = false;
  let quotaCycleGate = null;
  if (opts.platform) Object.defineProperty(navigator, "platform", { value: opts.platform });
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const pad = (n) => String(n).padStart(2, "0");
  const todayStr = (() => {
    const d = new Date(nowMs);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  })();

  const makeTotals = (input, cached, output, reasoning, turns, sessions) => ({
    input_tokens: input,
    cached_input_tokens: cached,
    output_tokens: output,
    reasoning_tokens: reasoning,
    total_tokens: input + cached + output + reasoning,
    turns,
    sessions,
    ...(opts.requestTimingGaps ? {
      api_estimate: { input_nanos: 100_000_000, output_nanos: 200_000_000, priced_requests: turns },
    } : {}),
  });

  const makeProviderSnapshot = (provider, plan, weeklyPct, fiveHourPct, groupName, models) => ({
    provider,
    source: `official_${provider}_cli`,
    agy_binary: `/usr/local/bin/${provider}`,
    cli_version: "1.4.2",
    account: `${provider}@vibebar.dev`,
    plan,
    fetched_at: nowIso,
    cached: false,
    groups: [
      {
        name: groupName,
        models,
        weekly: {
          remaining_percent: weeklyPct,
          used_percent: 100 - weeklyPct,
          status_text: "OK",
          resets_in: "4d 6h",
        },
        five_hour: {
          remaining_percent: fiveHourPct,
          used_percent: 100 - fiveHourPct,
          status_text: "OK",
          resets_in: "2h 15m",
        },
      },
    ],
  });

  const providers = {
    antigravity: {
      provider: "antigravity",
      snapshot: makeProviderSnapshot(
        "antigravity",
        "AI Ultra",
        78,
        84,
        "Gemini 4",
        ["Gemini 4 Neon (High)", "Gemini 4 Carbon (High)"],
      ),
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: "/usr/local/bin/agy",
    },
    codex: {
      provider: "codex",
      snapshot: makeProviderSnapshot("codex", "Pro", 80, 91, "Codex", ["gpt-5.4-codex"]),
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: "/usr/local/bin/codex",
    },
    claude: {
      provider: "claude",
      snapshot: makeProviderSnapshot("claude", opts.apiClaude ? "API Key" : "Max 5x", 64, 72, "Claude", ["claude-opus-4-6"]),
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: "/usr/local/bin/claude",
    },
    grok: {
      provider: "grok",
      snapshot: makeProviderSnapshot("grok", "SuperGrok", 95, 100, "Grok", ["grok-4"]),
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: "/usr/local/bin/grok",
    },
    kimi: {
      provider: "kimi",
      snapshot: makeProviderSnapshot("kimi", "Kimi Pro", 88, 92, "Kimi", ["kimi-k2.5"]),
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: "/usr/local/bin/kimi",
    },
    minimax: {
      provider: "minimax",
      snapshot: makeProviderSnapshot("minimax", "Token Plan", 92, 96, "MiniMax", ["MiniMax-M2.5"]),
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: "/usr/local/bin/mmx",
    },
    codebuddy: {
      provider: "codebuddy",
      snapshot: {
        provider: "codebuddy",
        source: "official_codebuddy_cli_local",
        agy_binary: "/usr/local/bin/codebuddy",
        cli_version: "1.1.0",
        account: null,
        plan: "Local Tokens",
        fetched_at: nowIso,
        cached: false,
        groups: [],
      },
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: "/usr/local/bin/codebuddy",
    },
    qoder: {
      provider: "qoder",
      snapshot: {
        provider: "qoder",
        source: "official_qoder_cli_local",
        agy_binary: "/usr/local/bin/qodercli",
        cli_version: "1.1.109",
        account: null,
        plan: "Local Tokens",
        fetched_at: nowIso,
        cached: false,
        groups: [],
      },
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: "/usr/local/bin/qodercli",
    },
    trae: {
      provider: "trae",
      snapshot: {
        provider: "trae",
        source: "official_trae_cli_local",
        agy_binary: "/usr/local/bin/traecli",
        cli_version: "0.221.0",
        account: null,
        plan: "Local Tokens",
        fetched_at: nowIso,
        cached: false,
        groups: [],
      },
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: "/usr/local/bin/traecli",
    },
    commandcode: {
      provider: "commandcode",
      snapshot: {
        provider: "commandcode",
        source: "official_commandcode_cli_local",
        agy_binary: "/usr/local/bin/command-code",
        cli_version: "1.96.1",
        account: null,
        plan: "Local Tokens",
        fetched_at: nowIso,
        cached: false,
        groups: [],
      },
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: "/usr/local/bin/command-code",
    },
    dsh: {
      provider: "dsh",
      snapshot: {
        provider: "dsh",
        source: opts.dshSignedOut ? "official_dsh_cli_local" : "official_dsh_cli",
        agy_binary: "/usr/local/bin/dsh",
        cli_version: "0.3.0",
        account: null,
        plan: opts.dshSignedOut ? null : "API Balance",
        balance: opts.dshSignedOut ? null : opts.dshBalance ?? {
          recharge: [{ currency: "CNY", balance: "42.1875000000000000" }, { currency: "USD", balance: "0E-16" }],
          bonus: [{ currency: "CNY", balance: "7.50" }],
        },
        fetched_at: nowIso,
        cached: false,
        groups: [],
      },
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: "/usr/local/bin/dsh",
    },
  };

  for (const [id, dir] of [
    ["workbuddy", "/Users/demo/.workbuddy"],
    ["doubaowork", "/Users/demo/Library/Application Support/DoubaoWork"],
  ]) {
    providers[id] = {
      provider: id,
      snapshot: {
        provider: id,
        source: `${id}_desktop_local`,
        agy_binary: dir,
        cli_version: null,
        account: null,
        plan: "Local Tokens",
        fetched_at: nowIso,
        cached: false,
        groups: [],
      },
      refreshing: false,
      last_error: null,
      cooldown_remaining_secs: null,
      detected_path: dir,
    };
  }

  const missingSet = new Set(Array.isArray(opts.missingProviders) ? opts.missingProviders : []);
  for (const pid of missingSet) {
    if (providers[pid]) {
      providers[pid].snapshot = null;
      providers[pid].detected_path = null;
    }
  }

  const staleOverrides = opts.staleProviders && typeof opts.staleProviders === "object"
    ? opts.staleProviders
    : {};
  for (const [pid, cfg] of Object.entries(staleOverrides)) {
    if (!providers[pid] || !cfg) continue;
    if ("detected_path" in cfg) {
      providers[pid].detected_path = cfg.detected_path;
    }
    if ("last_error" in cfg) {
      providers[pid].last_error = cfg.last_error;
    }
    if (providers[pid].snapshot && cfg.fetched_at) {
      providers[pid].snapshot.fetched_at = cfg.fetched_at;
      providers[pid].snapshot.cached = true;
    }
    if (providers[pid].snapshot && "plan" in cfg) {
      providers[pid].snapshot.plan = cfg.plan;
    }
    if (providers[pid].snapshot && "groups" in cfg) {
      providers[pid].snapshot.groups = cfg.groups;
    }
  }

  const settings = {
    language: opts.language || "zh",
    theme: "light",
    refresh_mode: "random",
    random_refresh_tier: "balanced",
    refresh_interval_minutes: 30,
    active_provider: opts.activeProvider || "antigravity",
    custom_agy_path: null,
    custom_codex_path: null,
    custom_claude_path: null,
    custom_grok_path: null,
    custom_kimi_path: null,
    custom_minimax_path: null,
    custom_codebuddy_path: null,
    custom_qoder_path: null,
    custom_trae_path: null,
    custom_commandcode_path: null,
    custom_dsh_path: null,
    show_tray_title: true,
    show_tray_tokens: true,
    tray_provider: "active",
    tray_quota_providers: [],
    tray_quota_metric: "weekly",
    pinned: false,
    hide_dock_icon: !!opts.trayOnly,
    mask_account: false,
    low_quota_alert_enabled: true,
    alert_thresholds: [10, 5],
    hidden_providers: Array.isArray(opts.hiddenProviders) ? [...opts.hiddenProviders] : [],
    auto_check_updates: true,
    update_proxy_mode: "system",
    update_custom_proxy: null,
    skipped_update_version: null,
  };

  let launchAtLogin = false;

  const emptyOlderSet = new Set(
    Array.isArray(opts.emptyOlderThan30dProviders) ? opts.emptyOlderThan30dProviders : [],
  );
  const zeroTok = () => makeTotals(0, 0, 0, 0, 0, 0);

  const makeCalendarDaily = (days, scale) => {
    const baseNow = new Date(nowMs);
    return Array.from({ length: days }, (_, i) => {
      const daysAgo = days - 1 - i;
      const isOlderThan30d = daysAgo >= 30;
      const d = new Date(baseNow.getFullYear(), baseNow.getMonth(), baseNow.getDate());
      d.setDate(d.getDate() - daysAgo);
      const ds = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      const wave = (i % 7) + 1;
      const agyTok =
        isOlderThan30d && (emptyOlderSet.has("all") || emptyOlderSet.has("antigravity"))
          ? zeroTok()
          : makeTotals(
              9_000 * wave * scale,
              70_000 * wave * scale,
              3_500 * wave * scale,
              900 * wave * scale,
              4 * wave,
              1,
            );
      const codexTok =
        isOlderThan30d && (emptyOlderSet.has("all") || emptyOlderSet.has("codex"))
          ? zeroTok()
          : makeTotals(
              5_000 * wave * scale,
              40_000 * wave * scale,
              2_000 * wave * scale,
              500 * wave * scale,
              2 * wave,
              1,
            );
      const claudeTok =
        isOlderThan30d && (emptyOlderSet.has("all") || emptyOlderSet.has("claude"))
          ? zeroTok()
          : makeTotals(
              4_000 * wave * scale,
              30_000 * wave * scale,
              1_500 * wave * scale,
              400 * wave * scale,
              2 * wave,
              0,
            );
      const tot = makeTotals(
        agyTok.input_tokens + codexTok.input_tokens + claudeTok.input_tokens,
        agyTok.cached_input_tokens + codexTok.cached_input_tokens + claudeTok.cached_input_tokens,
        agyTok.output_tokens + codexTok.output_tokens + claudeTok.output_tokens,
        agyTok.reasoning_tokens + codexTok.reasoning_tokens + claudeTok.reasoning_tokens,
        agyTok.turns + codexTok.turns + claudeTok.turns,
        agyTok.sessions + codexTok.sessions + claudeTok.sessions,
      );
      return {
        date: ds,
        label: ds.slice(5),
        total_tokens: tot.total_tokens,
        antigravity_tokens: agyTok.total_tokens,
        gemini_tokens: 0,
        codex_tokens: codexTok.total_tokens,
        claude_tokens: claudeTok.total_tokens,
        grok_tokens: 0,
        kimi_tokens: 0,
        minimax_tokens: 0,
        codebuddy_tokens: 0,
        qoder_tokens: 0,
        trae_tokens: 0,
        commandcode_tokens: 0,
        workbuddy_tokens: 3200 * wave,
        doubaowork_tokens: 321 * wave,
        dsh_tokens: 1_500 * wave * scale,
        dsh: makeTotals(800 * wave * scale, 500 * wave * scale, 200 * wave * scale, 0, wave, 0),
        totals: tot,
        antigravity: agyTok,
        gemini: zeroTok(),
        codex: codexTok,
        claude: claudeTok,
        grok: makeTotals(0, 0, 0, 0, 0, 0),
        kimi: makeTotals(0, 0, 0, 0, 0, 0),
        minimax: makeTotals(0, 0, 0, 0, 0, 0),
        codebuddy: makeTotals(0, 0, 0, 0, 0, 0),
        qoder: makeTotals(1_000 * wave * scale, 4_000 * wave * scale, 400 * wave * scale, 100 * wave * scale, wave, 0),
        trae: makeTotals(900 * wave * scale, 3_500 * wave * scale, 350 * wave * scale, 120 * wave * scale, wave, 0),
        workbuddy: makeTotals(1000 * wave, 2000 * wave, 200 * wave, 0, wave, 0),
        doubaowork: makeTotals(321 * wave, 0, 0, 0, wave, 0),
        commandcode: makeTotals(700 * wave * scale, 2_500 * wave * scale, 250 * wave * scale, 50 * wave * scale, wave, 0),
      };
    });
  };

  const makeRangeSummary = (mult, days = 7, provider = "all") => {
    const daily = makeCalendarDaily(days, 1);
    const bySource = {};
    for (const [id, model] of [["workbuddy", "hy4dev"], ["doubaowork", "doubao-model-38"], ["dsh", "deepseek-flash"]]) {
      const sum = (key) => daily.reduce((n, day) => n + day[id][key], 0);
      const totals = makeTotals(sum("input_tokens"), sum("cached_input_tokens"), sum("output_tokens"), 0, sum("turns"), 0);
      bySource[id] = totals;
      if (provider === id) {
        return {
          [id]: totals, totals,
          models: [{ source: id, model, totals }],
          daily: daily.map(day => ({ ...day, totals: day[id], total_tokens: day[id].total_tokens })),
        };
      }
    }
    return makeCombinedSummary(mult, bySource, daily);
  };

  const makeCombinedSummary = (mult, bySource, daily) => ({
    totals: {
      ...makeTotals(120_000 * mult, 980_000 * mult, 45_000 * mult, 12_000 * mult, 48 * mult, 6 * mult),
      ...(opts.leaderboardPricing ? {
        turns: 48 * mult,
        api_estimate: {
          output_nanos: 1_500_000 * mult,
          cny_nanos: [32_500_000 * mult, 0, 0, 0],
          priced_requests: 47 * mult,
        },
      } : {}),
    },
    antigravity: makeTotals(60_000 * mult, 520_000 * mult, 22_000 * mult, 6_000 * mult, 20 * mult, 2 * mult),
    gemini: makeTotals(0, 0, 0, 0, 0, 0),
    codex: makeTotals(30_000 * mult, 240_000 * mult, 12_000 * mult, 3_000 * mult, 14 * mult, 2 * mult),
    claude: {
      ...makeTotals(20_000 * mult, 160_000 * mult, 8_000 * mult, 2_000 * mult, 10 * mult, 1 * mult),
      ...(opts.leaderboardPricing ? {
        turns: 10 * mult,
        api_estimate: { output_nanos: 11_000_000 * mult, priced_requests: 10 * mult },
      } : {}),
    },
    grok: makeTotals(5_000 * mult, 30_000 * mult, 1_500 * mult, 500 * mult, 2 * mult, 1 * mult),
    kimi: makeTotals(3_000 * mult, 20_000 * mult, 1_000 * mult, 300 * mult, 1 * mult, 0),
    minimax: makeTotals(2_000 * mult, 10_000 * mult, 500 * mult, 200 * mult, 1 * mult, 0),
    codebuddy: makeTotals(0, 0, 0, 0, 0, 0),
    qoder: makeTotals(4_000 * mult, 18_000 * mult, 1_200 * mult, 300 * mult, 3 * mult, 0),
    trae: makeTotals(3_500 * mult, 14_000 * mult, 1_100 * mult, 400 * mult, 2 * mult, 0),
    ...bySource,
    commandcode: makeTotals(2_500 * mult, 9_000 * mult, 900 * mult, 150 * mult, 2 * mult, 0),
    models: [
      {
        model: "Gemini 4 Neon (High)",
        source: "antigravity",
        totals: makeTotals(60_000 * mult, 520_000 * mult, 22_000 * mult, 6_000 * mult, 20 * mult, 2 * mult),
      },
      {
        model: "gpt-5.4-codex",
        source: "codex",
        totals: makeTotals(30_000 * mult, 240_000 * mult, 12_000 * mult, 3_000 * mult, 14 * mult, 2 * mult),
      },
      {
        model: "claude-opus-4-6",
        source: "claude",
        totals: makeTotals(20_000 * mult, 160_000 * mult, 8_000 * mult, 2_000 * mult, 10 * mult, 1 * mult),
      },
      {
        model: "qwen3-coder-plus",
        source: "qoder",
        totals: makeTotals(4_000 * mult, 18_000 * mult, 1_200 * mult, 300 * mult, 3 * mult, 0),
      },
      {
        model: "doubao-seed-code",
        source: "trae",
        totals: makeTotals(3_500 * mult, 14_000 * mult, 1_100 * mult, 400 * mult, 2 * mult, 0),
      },
      {
        model: "claude-sonnet-4-5",
        source: "commandcode",
        totals: makeTotals(2_500 * mult, 9_000 * mult, 900 * mult, 150 * mult, 2 * mult, 0),
      },
      { model: "hy4dev", source: "workbuddy", totals: bySource.workbuddy },
      { model: "doubao-model-38", source: "doubaowork", totals: bySource.doubaowork },
      {
        model: "deepseek-flash",
        source: "dsh",
        totals: bySource.dsh,
      },
    ],
    daily,
  });

  const makeScopedRange = (mult, days, providerFilter) => {
    const range = makeRangeSummary(mult, days, providerFilter);
    if (opts.vendorRanking) {
      const all = [
        // Two CLIs using the same price source. Only one request on the second row has a price.
        ["antigravity", "Gemini 4 Neon", "google", 150000000, 1_000_000_001, 0],
        ["gemini", "Gemini 4 Hydrogen", "google", 9000000, 2_000_000_000, 0, 1],
        ["codex", "gpt-6.2-sol", "openai", 75000000, 8_100_000_000, 0],
        ["claude", "claude-opus-5-5", "anthropic", 32000000, 1_000_000_002, 0],
        ["qoder", "qwen3-coder-plus", "aliyun", 15000000, 0, 55_000_000_000],
        ["trae", "doubao-seed-code", "volcengine", 16000000, 0, 27_500_000_000],
        ["commandcode", "unpriced", null, 190000000, 0, 0, 0],
      ];
      const selected = all.filter(([src]) => providerFilter === "all" || src === providerFilter);
      const models = selected.map(([source, model, price_source, tokens, usd, cny, priced_requests = 2]) => ({
        source, model, totals: {
          ...makeTotals(tokens - 100, 80, 20, 0, 2, 1), turns: 2,
          api_estimate: { price_source, priced_requests, cache_read_nanos: usd, cny_nanos: [0, 0, cny, 0] },
        },
      }));
      const sum = (get) => models.reduce((v, m) => v + get(m.totals), 0);
      const totals = {
        total_tokens: sum((m) => m.total_tokens), turns: sum((m) => m.turns),
        api_estimate: {
          cache_read_nanos: sum((m) => m.api_estimate.cache_read_nanos),
          cny_nanos: [0, 0, sum((m) => m.api_estimate.cny_nanos[2]), 0],
          priced_requests: sum((m) => m.api_estimate.priced_requests),
        },
      };
      const vendor_totals = {};
      for (const { totals: row } of models) {
        const key = row.api_estimate.price_source || "missing";
        const vendor = vendor_totals[key] ??= {
          total_tokens: 0, turns: 0, api_estimate: { cache_read_nanos: 0, cny_nanos: [0, 0, 0, 0], priced_requests: 0 },
        };
        vendor.total_tokens += row.total_tokens;
        vendor.turns += row.turns;
        vendor.api_estimate.priced_requests += row.api_estimate.priced_requests;
        vendor.api_estimate.cache_read_nanos += row.api_estimate.cache_read_nanos;
        vendor.api_estimate.cny_nanos[2] += row.api_estimate.cny_nanos[2];
      }
      return { ...range, totals, models, vendor_totals };
    }
    if (opts.extraLeaderModels) {
      for (let i = 0; i < 10; i++) range.models.push({
        source: "codex", model: "gpt-test-" + i, totals: makeTotals(3, 2, 1, 0, 1, 1),
      });
    }
    if (providerFilter === "all") return range;
    return {
      ...range,
      totals: range[providerFilter],
      models: range.models.filter(({ source }) => source === providerFilter
        || (source === "gemini" && providerFilter === "antigravity")),
    };
  };

  const makeTokenReport = (providerFilter = "all") => ({
    provider_filter: providerFilter,
    scanned_at: nowIso,
    scan_duration_ms: 14,
    antigravity_sessions: 12,
    gemini_sessions: 0,
    codex_sessions: 8,
    claude_sessions: 6,
    grok_sessions: 2,
    kimi_sessions: 2,
    minimax_sessions: 1,
    codebuddy_sessions: 0,
    qoder_sessions: 4,
    trae_sessions: 3,
    commandcode_sessions: 2,
    dsh_sessions: 8,
    workbuddy_sessions: 8,
    doubaowork_sessions: 6,
    today: makeScopedRange(1, 1, providerFilter),
    last_7d: makeScopedRange(5, 7, providerFilter),
    last_30d: makeScopedRange(18, 30, providerFilter),
  });

  const makeHeatmapReport = () => {
    const baseNow = new Date(nowMs);
    return {
      schema_version: 10,
      today: todayStr,
      days_scanned: 189,
      scanned_at: nowIso,
      scan_duration_ms: 18,
      daily: Array.from({ length: 189 }, (_, i) => {
        const daysAgo = 188 - i;
        const isOlderThan30d = daysAgo >= 30;
        const d = new Date(baseNow.getFullYear(), baseNow.getMonth(), baseNow.getDate());
        d.setDate(d.getDate() - daysAgo);
        const ds = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        const base = (i % 7) + 1;
        const agyTok =
          isOlderThan30d && (emptyOlderSet.has("all") || emptyOlderSet.has("antigravity"))
            ? zeroTok()
            : makeTotals(8_000 * base, 70_000 * base, 3_200 * base, 800 * base, 4 * base, 1);
        const codexTok =
          isOlderThan30d && (emptyOlderSet.has("all") || emptyOlderSet.has("codex"))
            ? zeroTok()
            : makeTotals(4_000 * base, 30_000 * base, 1_800 * base, 400 * base, 2 * base, 1);
        const claudeTok =
          isOlderThan30d && (emptyOlderSet.has("all") || emptyOlderSet.has("claude"))
            ? zeroTok()
            : makeTotals(3_000 * base, 20_000 * base, 1_000 * base, 300 * base, 1 * base, 0);
        const qoderTok = makeTotals(1_000 * base, 4_000 * base, 400 * base, 100 * base, 1 * base, 0);
        const traeTok = makeTotals(900 * base, 3_500 * base, 350 * base, 120 * base, 1 * base, 0);
        const ccTok = makeTotals(700 * base, 2_500 * base, 250 * base, 50 * base, 1 * base, 0);
        const tot = makeTotals(
          agyTok.input_tokens + codexTok.input_tokens + claudeTok.input_tokens,
          agyTok.cached_input_tokens + codexTok.cached_input_tokens + claudeTok.cached_input_tokens,
          agyTok.output_tokens + codexTok.output_tokens + claudeTok.output_tokens,
          agyTok.reasoning_tokens + codexTok.reasoning_tokens + claudeTok.reasoning_tokens,
          agyTok.turns + codexTok.turns + claudeTok.turns,
          agyTok.sessions + codexTok.sessions + claudeTok.sessions,
        );
        return {
          date: ds,
          totals: tot,
          antigravity: agyTok,
          gemini: zeroTok(),
          codex: codexTok,
          claude: claudeTok,
          grok: zeroTok(),
          kimi: zeroTok(),
          minimax: zeroTok(),
          codebuddy: zeroTok(),
          qoder: qoderTok,
          trae: traeTok,
          commandcode: ccTok,
          workbuddy: makeTotals(1000, 2000, 200, 0, 1, 0),
          doubaowork: makeTotals(321, 0, 0, 0, 1, 0),
          dsh: makeTotals(800 * base, 500 * base, 200 * base, 0, base, 0),
        };
      }),
      models_30d: makeRangeSummary(18, 30).models,
      models_90d: makeRangeSummary(40, 90).models,
      models_180d: makeRangeSummary(82, 180).models,
    };
  };

  // Generate 75 realistic request log rows across two recent hour buckets so
  // pagination (50 + 25), bucket drilldown, and anomaly presets are all exercised.
  const hourNowStart = Math.floor(nowMs / 3_600_000) * 3_600_000;
  const bucketKeyOf = (ts) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:00`;
  };
  const allReqRows = Array.from({ length: 75 }, (_, idx) => {
    const inPrevHour = idx >= 45;
    const ts = inPrevHour
      ? hourNowStart - 1_200_000 - (idx - 45) * 15_000
      : hourNowStart + 1_800_000 - idx * 20_000;
    const isSlow = idx % 5 === 0;
    const isClaude = idx % 3 === 1;
    const isCodex = idx % 3 === 2;
    const provider = isClaude ? "claude" : isCodex ? "codex" : "antigravity";
    const model = isClaude
      ? "claude-opus-4-6"
      : isCodex
        ? "gpt-5.4-codex"
        : "Gemini 4 Neon (High)";
    const isBufferedTool = idx === 1;
    const ttft = isBufferedTool ? null : isSlow ? 4200 : 780;
    const decodeTps = isBufferedTool ? null : isSlow ? 52.0 : 148.0;
    const out = isBufferedTool ? 2901 : idx % 7 === 0 ? 4800 : 620;
    const reas = isBufferedTool ? 400 : 120;
    const gen = out + reas;
    const decodeMs = decodeTps ? Math.round((gen / decodeTps) * 1000) : null;
    const latencyMs = isBufferedTool ? 17341 : (ttft || 0) + (decodeMs || 6000);
    const e2eTps = Math.round(((gen * 1000) / latencyMs) * 10) / 10;
    const input = isSlow ? 850 : 120;
    const cached = isSlow ? 150 : 980;
    const timingPrecision = provider === "antigravity" || isBufferedTool ? "exact" : "estimated";
    const hasDecode = timingPrecision === "exact" || opts.estimatedOutputSpeed;
    return {
      request_id: `req-${String(1000 - idx).padStart(4, "0")}`,
      provider: isBufferedTool ? "antigravity" : provider,
      source: isBufferedTool ? "antigravity" : provider,
      model: isBufferedTool ? "Gemini 4 Neon (XHigh)" : model,
      ts_ms: ts,
      input_tokens: input,
      cached_input_tokens: cached,
      output_tokens: out,
      reasoning_tokens: reas,
      total_tokens: input + cached + gen,
      latency_ms: latencyMs,
      ttft_ms: ttft,
      decode_ms: hasDecode ? decodeMs : null,
      decode_tps: hasDecode ? decodeTps : null,
      decode_precision: hasDecode && decodeTps != null ? timingPrecision : "none",
      e2e_tps: e2eTps,
      timing_gap: isBufferedTool ? "buffered_tool_call" : "unknown",
      timing_precision: timingPrecision,
      model_calls: 1,
      cache_hit_rate: (cached / (input + cached)) * 100,
    };
  });
  if (mockOptions.requestTimingGaps) {
    allReqRows[1].api_estimate = {
      input_nanos: 600_000,
      cache_read_nanos: 400_000,
      output_nanos: 23_000_000,
      priced_requests: 1,
      assumed_model_requests: 1,
    };
    Object.assign(allReqRows[2], {
      output_tokens: 31,
      reasoning_tokens: 0,
      latency_ms: 2249,
      ttft_ms: null,
      decode_ms: null,
      decode_tps: null,
      decode_precision: "none",
      e2e_tps: null,
      short_e2e_tps: 31 / 2.249,
    });
    Object.assign(allReqRows[3], {
      latency_ms: null,
      ttft_ms: null,
      decode_ms: null,
      decode_tps: null,
      decode_precision: "none",
      e2e_tps: null,
      timing_gap: "missing_timing",
      timing_precision: "none",
    });
  }

  const buildRequestMetricsReport = (query = {}, cached = false) => {
    const provider = query.provider || "all";
    const speedMode = query.speed_mode === "decode" ? "decode" : "e2e";
    const hidden = new Set(query.hidden_providers || []);
    const modelFilter = query.model || null;
    const bucketKey = query.bucket_key || null;
    const preset = query.preset || null;
    const pageSize = query.page_size != null ? query.page_size : 50;
    const quotaCycles = query.range === "quota_cycle" ? (query.quota_selections || []).map((selection) => {
      const { provider: source, slot } = selection;
      if (!["antigravity", "codex"].includes(source)) return { provider: source, status: "unavailable", options: [] };
      const options = [
        { group: 0, slot: "weekly", name: source, duration_ms: 7 * 86_400_000 },
        ...(source === "antigravity" ? [{ group: 0, slot: "five_hour", name: source, duration_ms: 18_000_000 }] : []),
      ];
      const selected = options.find((window) => window.slot === slot) || options[0];
      const start = hourNowStart - (slot === "five_hour" ? 15 * 60_000 : 86_400_000);
      return {
        provider: source, options, selected, status: "ready", covered_start_ms: start, start_ms: start,
        history_partial: !!query.quota_all_groups && !!opts.leaderPartial,
        through_ms: nowMs + 3_600_000,
        cycle: { kind: "anchored", end_ms: nowMs + (opts.leaderReset ? -1 : 86_400_000), inferred_start: true },
      };
    }) : undefined;
    const inQuotaWindow = (row) => !quotaCycles || quotaCycles.some((cycle) =>
      cycle.status === "ready" && cycle.provider === row.provider && row.ts_ms >= cycle.covered_start_ms);

    const projectRow = (r) => {
      const tps = speedMode === "decode" ? r.decode_tps : r.e2e_tps;
      const tps_precision =
        speedMode === "decode"
          ? r.decode_tps != null
            ? r.decode_precision
            : "none"
          : r.e2e_tps != null
            ? r.timing_precision
            : "none";
      return { ...r, tps, tps_precision };
    };

    const baseFiltered = allReqRows
      .filter((r) => {
        if (hidden.has(r.provider)) return false;
        if (provider !== "all" && r.provider !== provider) return false;
        if (!inQuotaWindow(r)) return false;
        if (modelFilter && r.model !== modelFilter) return false;
        return true;
      })
      .map(projectRow);

    const curKey = bucketKeyOf(hourNowStart);
    const prevKey = bucketKeyOf(hourNowStart - 3_600_000);
    const curLabel = `${pad(new Date(hourNowStart).getHours())}:00`;
    const prevLabel = `${pad(new Date(hourNowStart - 3_600_000).getHours())}:00`;

    const summarizeItems = (items) => {
      const decodeItems = items.filter((r) => r.decode_tps != null);
      const e2eItems = items.filter((r) => r.e2e_tps != null);
      const decodeTps = decodeItems.length
        ? 1000 * decodeItems.reduce((sum, r) => sum + r.output_tokens + r.reasoning_tokens, 0)
          / decodeItems.reduce((sum, r) => sum + r.decode_ms, 0)
        : null;
      const e2eTps = e2eItems.length
        ? e2eItems.reduce((a, r) => a + r.e2e_tps, 0) / e2eItems.length
        : null;
      const activeItems = speedMode === "decode" ? decodeItems : e2eItems;
      const decodeExact = decodeItems.filter((r) => r.decode_precision === "exact").length;
      const decodeEstimated = decodeItems.length - decodeExact;
      const exactN =
        speedMode === "decode"
          ? decodeExact
          : e2eItems.filter((r) => r.timing_precision === "exact").length;
      const estN =
        speedMode === "decode"
          ? decodeEstimated
          : e2eItems.filter((r) => r.timing_precision === "estimated").length;
      const tpsPrecision =
        exactN > 0 && estN > 0
          ? "mixed"
          : exactN > 0
            ? "exact"
            : estN > 0
              ? "estimated"
              : "none";
      const ttftItems = items.filter((r) => r.ttft_ms != null);
      const ttftAvg = ttftItems.length
        ? Math.round(ttftItems.reduce((a, r) => a + r.ttft_ms, 0) / ttftItems.length)
        : null;
      const visOut = items.reduce((a, r) => a + r.output_tokens, 0);
      const reasOut = items.reduce((a, r) => a + r.reasoning_tokens, 0);
      const recent15 = activeItems.filter((r) => r.ts_ms >= nowMs - 15 * 60 * 1000);
      let recentTps = null;
      let recentSamples = 0;
      let recentWindow = "";
      if (recent15.length > 0 && recent15.length < activeItems.length) {
        recentTps = recent15.reduce((a, r) => a + r.tps, 0) / recent15.length;
        recentSamples = recent15.length;
        recentWindow = "15m";
      } else if (recent15.length === 0 && activeItems.length > 20) {
        const last20 = activeItems.slice(0, 20);
        recentTps = last20.reduce((a, r) => a + r.tps, 0) / last20.length;
        recentSamples = 20;
        recentWindow = "last20";
      }
      return {
        speed_mode: speedMode,
        total_requests: items.length,
        ...(opts.requestTimingGaps ? {
          api_estimate: {
            output_nanos: items.reduce((sum, r) => sum + (r.api_estimate ? 24_000_000 : 0), 0),
            priced_requests: items.filter((r) => r.api_estimate).length,
          },
        } : {}),
        timed_requests: items.length,
        speed_samples: activeItems.length,
        exact_speed_samples: exactN,
        estimated_speed_samples: estN,
        tps: speedMode === "decode" ? decodeTps : e2eTps,
        tps_precision: tpsPrecision,
        exact_tps: decodeTps,
        estimated_tps: e2eTps,
        decode_tps: decodeTps,
        decode_precision: decodeExact && decodeEstimated ? "mixed" : decodeExact ? "exact" : decodeEstimated ? "estimated" : "none",
        decode_speed_samples: decodeItems.length,
        e2e_tps: e2eTps,
        e2e_speed_samples: e2eItems.length,
        recent_tps: recentTps,
        recent_samples: recentSamples,
        recent_window: recentWindow,
        ttft_samples: ttftItems.length,
        exact_ttft_samples: ttftItems.filter((r) => r.timing_precision === "exact").length,
        estimated_ttft_samples: ttftItems.filter((r) => r.timing_precision === "estimated").length,
        ttft_p50_ms: ttftAvg,
        ttft_p95_ms: ttftAvg ? ttftAvg + 1200 : null,
        ttft_precision: ttftItems.length ? "mixed" : "none",
        latency_p50_ms: items.length ? Math.round(items.reduce((a, r) => a + r.latency_ms, 0) / items.length) : null,
        latency_precision: tpsPrecision,
        total_output_tokens: visOut + reasOut,
        visible_output_tokens: visOut,
        reasoning_tokens: reasOut,
        cache_hit_rate: 84.0,
      };
    };

    const summarizeBucket = (key, label) => {
      const items = baseFiltered.filter((r) => bucketKeyOf(r.ts_ms) === key);
      const s = summarizeItems(items);
      return {
        key,
        label,
        requests: s.total_requests,
        speed_samples: s.speed_samples,
        exact_speed_samples: s.exact_speed_samples,
        estimated_speed_samples: s.estimated_speed_samples,
        output_tokens: s.total_output_tokens,
        tps: s.tps,
        tps_precision: s.tps_precision,
        ttft_samples: s.ttft_samples,
        ttft_p50_ms: s.ttft_p50_ms,
        ttft_precision: s.ttft_precision,
      };
    };

    const buckets = [
      summarizeBucket(prevKey, prevLabel),
      summarizeBucket(curKey, curLabel),
    ];

    let filtered = baseFiltered;
    if (bucketKey) {
      filtered = filtered.filter((r) => bucketKeyOf(r.ts_ms) === bucketKey);
    }
    if (preset === "slow_ttft") {
      filtered = filtered.filter((r) => r.ttft_ms != null && r.ttft_ms >= 3000);
    } else if (preset === "slow_speed") {
      const thr = speedMode === "decode" ? 60 : 35;
      filtered = filtered.filter((r) => r.tps != null && r.tps < thr);
    } else if (preset === "large_output") {
      filtered = filtered.filter((r) => r.output_tokens + r.reasoning_tokens >= 4000);
    } else if (preset === "low_cache") {
      filtered = filtered.filter((r) => r.cache_hit_rate < 50);
    }

    const totalRows = filtered.length;
    const rateSort = query.sort_by;
    if (rateSort === "decode_speed" || rateSort === "e2e_speed") {
      const ascending = query.sort_dir === "asc";
      const getSpeed = rateSort === "decode_speed"
        ? (r) => [r.decode_tps == null ? 2 : 0, r.decode_tps ?? 0]
        : (r) => r.e2e_tps != null ? [0, r.e2e_tps] : r.short_e2e_tps != null ? [1, r.short_e2e_tps] : [2, 0];
      filtered = [...filtered].sort((a, b) => {
        const [aTier, aRate] = getSpeed(a);
        const [bTier, bRate] = getSpeed(b);
        return aTier - bTier || (ascending ? aRate - bRate : bRate - aRate) || b.ts_ms - a.ts_ms;
      });
    }
    let slice = filtered;
    if (query.cursor_ts_ms != null && query.cursor_request_id) {
      slice = filtered.filter(
        (r) =>
          r.ts_ms < query.cursor_ts_ms ||
          (r.ts_ms === query.cursor_ts_ms && r.request_id < query.cursor_request_id),
      );
    } else if (query.offset != null) {
      slice = filtered.slice(query.offset);
    } else if (query.page) {
      slice = filtered.slice(query.page * pageSize);
    }
    const rows = pageSize === 0 ? [] : slice.slice(0, pageSize);
    const hasMore = pageSize > 0 && slice.length > pageSize;
    const last = rows[rows.length - 1];

    const modelsMap = new Map();
    for (const raw of allReqRows) {
      if (hidden.has(raw.provider)) continue;
      if (provider !== "all" && raw.provider !== provider) continue;
      if (!inQuotaWindow(raw)) continue;
      const r = projectRow(raw);
      if (query.quota_all_groups && r.source === "antigravity") r.model = "gemini-4-neon";
      const mk = `${r.source}|${r.model}`;
      if (!modelsMap.has(mk)) {
        modelsMap.set(mk, []);
      }
      modelsMap.get(mk).push(r);
    }
    const models = Array.from(modelsMap.values()).map((items) => {
      const first = items[0];
      const s = summarizeItems(items);
      return {
        provider: first.provider,
        source: first.source,
        model: first.model,
        requests: s.total_requests,
        input_tokens: items.reduce((sum, r) => sum + r.input_tokens, 0),
        cached_input_tokens: items.reduce((sum, r) => sum + r.cached_input_tokens, 0),
        total_tokens: items.reduce((sum, r) => sum + r.total_tokens, 0),
        api_estimate: s.api_estimate,
        output_tokens: s.total_output_tokens,
        visible_output_tokens: s.visible_output_tokens,
        reasoning_tokens: s.reasoning_tokens,
        speed_samples: s.speed_samples,
        exact_speed_samples: s.exact_speed_samples,
        estimated_speed_samples: s.estimated_speed_samples,
        tps: s.tps,
        estimated_tps: s.e2e_tps,
        decode_tps: s.decode_tps,
        decode_precision: s.decode_precision,
        decode_samples: s.decode_speed_samples,
        e2e_tps: s.e2e_tps,
        e2e_samples: s.e2e_speed_samples,
        tps_precision: s.tps_precision,
        ttft_samples: s.ttft_samples,
        ttft_p50_ms: s.ttft_p50_ms,
        ttft_p95_ms: s.ttft_p95_ms,
        ttft_precision: s.ttft_precision,
        latency_p50_ms: s.latency_p50_ms,
        latency_precision: s.latency_precision,
      };
    });

    const summary = !query.rows_only || query.include_summary ? summarizeItems(filtered) : {};

    return {
      scanned_at: nowIso,
      scan_duration_ms: cached ? 3 : 19,
      cached,
      provider,
      range: query.range || "24h",
      speed_mode: speedMode,
      model_filter: modelFilter,
      bucket_key: bucketKey,
      preset,
      summary,
      buckets: query.rows_only ? [] : buckets,
      models: query.rows_only ? [] : models,
      page: query.page || 0,
      page_size: pageSize,
      total_rows: totalRows,
      has_more: hasMore,
      next_cursor_ts_ms: hasMore && last ? last.ts_ms : null,
      next_cursor_request_id: hasMore && last ? last.request_id : null,
      rows,
      quota_cycles: quotaCycles,
    };
  };

  const listeners = new Map();
  const emit = (event, payload) => {
    const fns = listeners.get(event) || [];
    for (const fn of fns) fn({ event, payload });
  };

  const getResolvedTheme = () => (settings.theme === "dark" ? "dark" : "light");

  // Use each smart tier's lower bound so the mock deadline is deterministic.
  const nextRefreshAt = () => {
    if (settings.refresh_mode === "manual") return null;
    const minutes = settings.refresh_mode === "fixed"
      ? settings.refresh_interval_minutes
      : { rapid: 2, quick: 5, active: 12, balanced: 20, relaxed: 40 }[settings.random_refresh_tier];
    return new Date(nowMs + minutes * 60_000).toISOString();
  };

  const getAppState = () => ({
    active_provider: settings.active_provider,
    providers: settings.refresh_mode === "local"
      ? Object.fromEntries(Object.entries(providers).map(([id, provider]) =>
        [id, { ...provider, detected_path: null }]))
      : providers,
    snapshot: providers[settings.active_provider]?.snapshot || null,
    settings: { ...settings, hidden_providers: [...settings.hidden_providers] },
    resolved_language: settings.language === "en" ? "en" : "zh",
    resolved_theme: getResolvedTheme(),
    refreshing: false,
    last_error: null,
    cooldown_remaining_secs: null,
    agy_detected_path: providers.antigravity?.detected_path || null,
    next_refresh_at: nextRefreshAt(),
    refresh_gradient_level: 0,
    launch_at_login: launchAtLogin,
    tray_available: opts.trayAvailable !== false,
  });

  window.__VIBEBAR_E2E_LOG__ = [];
  window.__VIBEBAR_E2E_SET_TRAY__ = (available) => {
    opts.trayAvailable = available;
    emit("quota-state-updated", getAppState());
  };
  window.__VIBEBAR_E2E_INSTALL_PROVIDER__ = (pid) => {
    if (!providers[pid]) return;
    providers[pid].detected_path = `/usr/local/bin/${pid === "antigravity" ? "agy" : pid}`;
    providers[pid].snapshot = makeProviderSnapshot(
      pid,
      "AI Ultra",
      78,
      84,
      pid === "antigravity" ? "Gemini 4" : pid,
      pid === "antigravity" ? ["Gemini 4 Neon (High)"] : [`${pid}-default`],
    );
  };

  window.__VIBEBAR_E2E_EMIT_PROVIDER_PATCH__ = (pid, patch) => {
    if (providers[pid] && patch && typeof patch === "object") {
      Object.assign(providers[pid], patch);
    }
    const next = getAppState();
    emit("quota-state-updated", next);
    return next;
  };

  window.__VIBEBAR_E2E_PAUSE_CYCLE_QUERY__ = () => {
    quotaCycleGate = new Promise((resolve) => {
      window.__VIBEBAR_E2E_RESUME_CYCLE_QUERY__ = resolve;
    });
  };

  window.__TAURI__ = {
    core: {
      invoke: async (cmd, args = {}) => {
        window.__VIBEBAR_E2E_LOG__.push({ cmd, args });
        switch (cmd) {
          case "cancel_replay":
            return null;
          case "reveal_replay_video":
            if (window.replayRevealError) throw window.replayRevealError;
            return null;
          case "save_replay_video": {
            const data = atob(args.chunk);
            if (!args.offset) {
              window.replayUpload = {
                id: args.uploadId, size: 0, chunks: 0,
                signature: [...data.slice(0, 8)].map(c => c.charCodeAt(0)),
              };
            }
            const upload = window.replayUpload;
            if (upload.id !== args.uploadId || upload.size !== args.offset) throw new Error("Invalid chunk");
            upload.chunks++;
            upload.size += data.length;
            if (upload.size < args.total) return null;
            window.replayVideo = { size: upload.size, chunks: upload.chunks, signature: upload.signature };
            return opts.replayPath || "Downloads/VibeBar-Replay.mp4";
          }
          case "build_replay": {
            if (opts.replayEmpty) return { sources: [] };
            if (opts.replayError) throw new Error("Unavailable");
            if (opts.replayDelay) await new Promise(r => setTimeout(r, opts.replayDelay));
            const year = args.year, priced = !opts.replayUnpriced;
            return {
              year, first: year+"-01-02", last: year+"-12-03", through: year+"-12-12",
              exactTokens: "1280456789", activeDays: 243,
              months: [23, 143, 69, 72, 86, 107, 90, 54, 108, 188, 228].map(n=>n*1000000).concat(112456789),
              peak: [year+"-02-17", 21123456],
              models: opts.noModelNames ? [] : [
                { model: "gpt-5.4", source: "codex", tokens: "1024000000", rank: 1 },
                { model: "claude-opus-4-6", source: "claude", tokens: "150000000", rank: 2 },
                { model: "claude-sonnet-4-6", source: "claude", tokens: "106456789", rank: 3 },
              ],
              sources: [{id:"codex",activeDays:176,tokens:1024000000},{id:"claude",activeDays:104,tokens:256456789}],
              totals: {input_tokens:300000000, cached_input_tokens:724000000, output_tokens:216456789, reasoning_tokens:40000000},
              rateDate: "2026-12-12", incomplete:false,
              estimate: {
                pricedTokens: priced ? "1024000000" : "0", unmatchedTokens: priced ? "256456789" : "1280456789", lowNanos: "931000000000", highNanos: "931000000000",
                lines: priced ? { "gpt-5.4": { rates:[2500,250,15000,0,0], counts:[300000000,724000000,0,0,0,0], lowNanos:"931000000000", highNanos:"931000000000" }} : {},
              },
              moments: args.stories ? {night:{date:"10/18",time:"02:17",source:"codex"},longest:{source:"claude",messages:86}} : {},
            };
          }
          case "get_state":
            return getAppState();
          case "set_active_provider":
            if (args.provider && providers[args.provider]) {
              settings.active_provider = args.provider;
            }
            return getAppState();
          case "update_settings": {
            const patch = args.patch || args.settings || {};
            Object.assign(settings, patch);
            const next = getAppState();
            emit("state-updated", next);
            return next;
          }
          case "get_launch_at_login":
            return launchAtLogin;
          case "set_launch_at_login":
            launchAtLogin = !!args.enabled;
            return launchAtLogin;
          case "get_cached_token_usage":
          case "get_local_token_usage":
            window.tokenUsageCalls ??= [];
            window.tokenUsageCalls.push([cmd, args.provider]);
            return makeTokenReport(args.provider || "all");
          case "get_token_usage_range": {
            if (opts.failLeaderRefresh && args.force) throw new Error("temporary index failure");
            const days = Number(args.days) || 180;
            return {
              provider_filter: args.provider || "all",
              days,
              scanned_at: nowIso,
              scan_duration_ms: 16,
              summary: makeScopedRange(({ 1: 1, 7: 5, 30: 18 })[days] || 82, days, args.provider || "all"),
            };
          }
          case "get_quota_cycle_usage": {
            if (quotaCycleGate) await quotaCycleGate;
            const day = 86_400_000;
            const hour = day / 24;
            const rows = (args.selections || []).map(({ provider, group, slot }) => {
              if (!opts.quotaCycles || !["antigravity", "kimi", "claude", "codex"].includes(provider)) {
                return { provider, status: "unavailable", options: [] };
              }
              if (provider === "claude") {
                return { provider, status: "unavailable", options: [], cycle: { kind: "reset_only", end_ms: nowMs + day } };
              }
              const options = provider === "kimi"
                ? [{ group: 0, name: "Kimi Code", slot: "five_hour", duration_ms: 5 * hour }]
                : [
                  { group: 0, name: "Gemini Models", slot: "weekly", duration_ms: 7 * day },
                  { group: 0, name: "Gemini Models", slot: "five_hour", duration_ms: 5 * hour },
                  { group: 1, name: "Claude and GPT models", slot: "weekly", duration_ms: 7 * day },
                ];
              const selected = options.find((o) => o.group === (group ?? 0) && o.slot === slot)
                || options.find((o) => o.group === (group ?? 0));
              const short = selected.slot === "five_hour";
              const rolled = provider === "kimi";
              const ended = provider === "codex" || (selected.group === 1 && !quotaCycleRefreshed);
              const summary = makeRangeSummary(short ? 1 : 4, short ? 1 : 7);
              summary.totals.turns = 12;
              summary.totals.api_estimate = {
                output_nanos: short ? 1_234_500_000 : 11_234_500_000,
                cny_nanos: [240_000_000, 0, 0, 0],
                priced_requests: 11,
              };
              const start = nowMs - (short ? 5 * hour : 3 * day);
              return {
                provider, selected, options, status: ended ? "ended" : "ready", summary,
                start_ms: start, covered_start_ms: start, through_ms: ended ? nowMs - day : nowMs,
                cycle: rolled ? { kind: "rolling", duration_ms: 5 * hour } : {
                  kind: "anchored", end_ms: ended ? nowMs - day : nowMs + day,
                  precision_ms: 60_000, inferred_start: true,
                },
                hourly: short ? [{ start_ms: nowMs - hour, totals: summary.totals }] : [],
              };
            });
            const active = rows.filter((row) => row.status === "ready");
            if (rows.length < 2 || !active.length) return { rows, combined: null };
            const combined = makeRangeSummary(5, 3);
            combined.models = [
              { ...combined.models[0], totals: active[0].summary.totals },
              { model: "kimi-k2.5", source: "kimi", totals: active.at(-1).summary.totals },
            ];
            combined.totals.turns = active.reduce((count, row) => count + row.summary.totals.turns, 0);
            combined.totals.api_estimate = {
              output_nanos: active.reduce((sum, row) => sum + row.summary.totals.api_estimate.output_nanos, 0),
              cny_nanos: [active.length * 240_000_000, 0, 0, 0],
              priced_requests: active.length * 11,
            };
            return { rows, combined };
          }
          case "get_cached_heatmap_usage":
          case "get_heatmap_token_usage":
            return makeHeatmapReport();
          case "inspect_cli_session_retention":
            return Array.isArray(opts.cliRetentionList)
              ? opts.cliRetentionList
              : [
                  {
                    id: "claude",
                    provider_id: "claude",
                    label: "Claude Code",
                    installed_or_present: !missingSet.has("claude"),
                    settings_path: "/Users/demo/.claude/settings.json",
                    display_path: "~/.claude/settings.json",
                    settings_exists: true,
                    status: "limited_default",
                    effective_days: 30,
                    needs_attention: !missingSet.has("claude"),
                    config_key: "cleanupPeriodDays",
                    snippet_json: '{\n  "cleanupPeriodDays": 180\n}',
                    cli_command: null,
                  },
                  {
                    id: "gemini",
                    provider_id: "antigravity",
                    label: "Gemini CLI",
                    installed_or_present: false,
                    settings_path: "/Users/demo/.gemini/settings.json",
                    display_path: "~/.gemini/settings.json",
                    settings_exists: false,
                    status: "limited_default",
                    effective_days: 30,
                    needs_attention: false,
                    config_key: "general.sessionRetention",
                    snippet_json:
                      '{\n  "general": {\n    "sessionRetention": {\n      "enabled": true,\n      "maxAge": "180d"\n    }\n  }\n}',
                    cli_command: null,
                  },
                  {
                    id: "codebuddy",
                    provider_id: "codebuddy",
                    label: "CodeBuddy CLI",
                    installed_or_present: !missingSet.has("codebuddy"),
                    settings_path: "/Users/demo/.codebuddy/settings.json",
                    display_path: "~/.codebuddy/settings.json",
                    settings_exists: false,
                    status: "limited_default",
                    effective_days: 30,
                    needs_attention: !missingSet.has("codebuddy"),
                    config_key: "cleanupPeriodDays",
                    snippet_json: '{\n  "cleanupPeriodDays": 180\n}',
                    cli_command: "codebuddy config set -g cleanupPeriodDays 180",
                  },
                  {
                    id: "qoder",
                    provider_id: "qoder",
                    label: "Qoder CLI",
                    installed_or_present: !missingSet.has("qoder"),
                    settings_path: "/Users/demo/.qoder-cn/settings.json",
                    display_path: "~/.qoder-cn/settings.json",
                    settings_exists: false,
                    status: "unlimited",
                    effective_days: null,
                    needs_attention: false,
                    config_key: "general.sessionRetention",
                    snippet_json:
                      '{\n  "general": {\n    "sessionRetention": {\n      "enabled": false\n    }\n  }\n}',
                    cli_command: null,
                  },
                ];
          case "open_cli_retention_settings":
            return `~/.${args.cliId || "claude"}/settings.json`;
          case "get_cached_request_metrics":
            return buildRequestMetricsReport(args.query || {}, true);
          case "get_request_metrics":
            return buildRequestMetricsReport(args.query || {}, false);
          case "get_price_catalog_status":
            return { state: "ready", revision: 0, edition: "2026-12-12", sources: priceSources };
          case "refresh_price_catalog": {
            if (opts.priceScope) {
              const scope = args.source;
              const reference = scope === "qoder";
              const added = scope === "openai" ? ["gpt-6.3-astra"] : [];
              if (added.length) priceChecks++;
              if (!scope) priceSources[1].status = "parse_failed";
              return {
                state: !scope ? "partial" : reference ? "reference" : added.length ? "updated" : "current",
                scope, sources: priceSources, revision: priceChecks, edition: "2026-12-12", checked_at: nowIso,
                changes: { added, changed: 0, verified: reference ? 0 : 1, failed: scope ? 0 : 1, reference: reference || !scope ? 1 : 0 },
              };
            }
            const state = opts.priceRefresh ? ["unpublished", "failed", "updated"][priceChecks++] : "current";
            const updated = state === "updated";
            return {
              state, revision: updated ? 1 : 0, edition: "2026-12-12",
              checked_at: nowIso, model_count: updated ? 193 : 0,
              sources: updated ? [{ name: "Google Gemini API", status: "ok", last_success_at: nowIso }] : [],
            };
          }
          case "get_update_status":
            if (opts.updateStatus) return opts.updateStatus;
            return {
              current_version: "0.1.17",
              status: "idle",
              latest_version: null,
              release_notes: null,
              checked_at: nowIso,
              error: null,
              progress_percent: null,
              can_install_in_app: true,
              install_block_reason: null,
            };
          case "refresh_quota":
            if (opts.quotaCycles && args.provider === "antigravity") quotaCycleRefreshed = true;
            return getAppState();
          case "refresh_all_quotas":
            return getAppState();
          case "get_tray_hover_preview":
            return {
              seq: 1,
              language: settings.language === "en" ? "en" : "zh",
              theme: settings.theme,
              resolved_theme: getResolvedTheme(),
              provider: "antigravity",
              provider_name: "Antigravity",
              plan: "AI Ultra",
              group_name: "Gemini 4",
              primary_remaining_percent: 78,
              weekly: { remaining_percent: 78, resets_in: "4d 6h" },
              five_hour: { remaining_percent: 84, resets_in: "2h 15m" },
              mode_kind: "quota",
              ...(opts.hoverDsh ? {
                provider: "dsh", provider_name: "DeepSeek Harness",
                mode_kind: "balance", plan: "API Balance", group_name: null,
                primary_remaining_percent: null, weekly: null, five_hour: null,
                balance: providers.dsh.snapshot.balance,
              } : {}),
              refreshing: false,
              stale: Boolean(opts.hoverStale || opts.hoverErrorHint),
              error_hint: opts.hoverErrorHint || null,
              fetched_at: opts.hoverFetchedAt || nowIso,
              today_tokens: 1_157_000,
              today_tokens_formatted: "1.16M",
              today_turns: 48,
              today_cache_hit_percent: 89.1,
              today_cache_hit_formatted: "89.1%",
              other_providers: Array.isArray(opts.hoverOtherProviders)
                ? opts.hoverOtherProviders
                : [
                    { provider: "codex", name: "Codex", remaining_percent: 80, status_tag: null, stale: false },
                    { provider: "claude", name: "Claude Code", remaining_percent: 64, status_tag: null, stale: false },
                  ],
            };
          case "get_pending_alert":
            return {
              seq: 1,
              language: "zh",
              theme: "dark",
              resolved_theme: "dark",
              is_test: true,
              items: [
                {
                  id: "antigravity:gemini:weekly",
                  provider: "antigravity",
                  group_name: "Gemini 4",
                  group_short_name: "Gemini 4",
                  window: "weekly",
                  remaining_percent: 8,
                  threshold_percent: 10,
                  severity: "warning",
                  resets_in: "2d 4h",
                },
              ],
            };
          case "show_main_window":
          case "minimize_window":
          case "hide_window":
          case "quit_app":
          case "open_github_repo":
          case "open_release_page":
          case "open_provider_install_page":
          case "check_for_updates":
          case "download_and_install_update":
          case "copy_png_to_clipboard":
          case "save_share_png":
          case "test_quota_alert":
          case "show_tray_hover_window":
          case "set_tray_hover_card_hovered":
          case "open_main_from_hover_preview":
          case "show_alert_toast_window":
          case "dismiss_alert_toast":
          case "open_main_from_toast":
            return null;
          default:
            throw new Error(`Unexpected invoke command in E2E mock: ${cmd}`);
        }
      },
    },
    event: {
      listen: async (event, handler) => {
        if (!listeners.has(event)) listeners.set(event, []);
        listeners.get(event).push(handler);
        return () => {
          const arr = listeners.get(event) || [];
          const idx = arr.indexOf(handler);
          if (idx >= 0) arr.splice(idx, 1);
        };
      },
    },
  };
}

describe("VibeBar UI Headless Chromium E2E", () => {
  let server;
  let baseUrl;
  let browser;

  before(async () => {
    ({ server, baseUrl } = await startStaticServer(UI_DIR));
    browser = await chromium.launch({ headless: true });
  });

  after(async () => {
    if (browser) await browser.close();
    if (server) await new Promise((r) => server.close(r));
  });

  async function openPage(relPath, viewport = { width: 984, height: 584 }, mockOptions = {}) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];

    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(`console.error: ${msg.text()}`);
      }
    });
    page.on("response", (res) => {
      if (res.status() >= 400 && res.url().startsWith(baseUrl)) {
        errors.push(`HTTP ${res.status()} ${res.url()}`);
      }
    });

    await page.addInitScript(installMockTauriInitScript, mockOptions);
    await page.goto(`${baseUrl}/${relPath}`, { waitUntil: "networkidle" });
    return { context, page, errors };
  }

  async function assertNoHorizontalOverflow(page, label) {
    const overflow = await page.evaluate(() => {
      const root = document.documentElement;
      return {
        scrollW: root.scrollWidth,
        clientW: root.clientWidth,
      };
    });
    assert.ok(
      overflow.scrollW <= overflow.clientW + 1,
      `${label}: horizontal overflow detected (${overflow.scrollW} > ${overflow.clientW})`,
    );
  }

  it("keeps local analytics and hidden-source totals without requesting a CLI in local mode", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 900, height: 600 }, {
      language: "en", hiddenProviders: ["grok", "kimi"],
    });
    try {
      await page.click("#nav-settings");
      await page.selectOption("#opt-refresh-policy", "local");
      await page.waitForFunction(() => window.__VIBEBAR_E2E_LOG__.some(
        ({ cmd, args }) => cmd === "update_settings" && args.settings?.refresh_mode === "local"));
      assert.match(await page.textContent("#help-refresh"), /No agent launches/);
      await page.click("#nav-overview");
      const start = await page.evaluate(() => window.__VIBEBAR_E2E_LOG__.length);
      await page.click("#btn-refresh");
      await page.click("#btn-refresh-all");
      await page.click("#nav-requests");
      await page.waitForFunction(() => window.__VIBEBAR_E2E_LOG__.some(({ cmd }) => cmd === "get_request_metrics"));
      const calls = await page.evaluate((i) => window.__VIBEBAR_E2E_LOG__.slice(i), start);
      assert.ok(calls.some(({ cmd }) => cmd === "get_local_token_usage"));
      assert.ok(!calls.some(({ cmd }) => ["refresh_quota", "refresh_all_quotas"].includes(cmd)));
      const query = calls.find(({ cmd }) => cmd === "get_request_metrics").args.query;
      assert.deepEqual(query.hidden_providers, []);
      await page.click("#nav-settings");
      assert.equal(await page.inputValue("#opt-refresh-policy"), "local");
      assert.equal(await page.textContent("#cli-paths-summary"), "Local logs only");
      assert.equal(await page.locator("#btn-hide-uninstalled").getAttribute("data-action"), "show-all");
      await page.selectOption("#opt-refresh-policy", "manual");
      await page.click("#nav-overview");
      await page.click("#btn-refresh");
      await page.waitForFunction(() => window.__VIBEBAR_E2E_LOG__.some(({ cmd }) => cmd === "refresh_quota"));
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("checks model prices from the leaderboard and settings without hiding the last good catalog", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 840, height: 584 }, {
      language: "en",
      priceRefresh: true,
    });
    try {
      await page.click("#nav-models");
      await page.getByRole("button", { name: "Check model and price updates" }).click();
      await page.waitForFunction(() => document.querySelector("[data-price-feedback]")?.textContent === "Online price list has not been published");
      await assertNoHorizontalOverflow(page, "price refresh at narrow width");
      await page.click("#nav-settings");
      await page.click("#tab-settings-clis");
      await page.locator("#btn-check-prices").click();
      await page.waitForFunction(() => document.querySelector("#price-settings-status")?.textContent.includes("Kept the previous prices"));
      await page.locator("#btn-check-prices").click();
      await page.waitForFunction(() => document.querySelector("#price-settings-status")?.textContent.includes("193 model prices"));
      await page.locator("#lbl-price-sources").click();
      assert.match(await page.locator("#price-source-list").textContent(), /Google Gemini API\s*Checked/);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("updates one pricing source or all providers, preserving reference and partial results", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 840, height: 584 }, {
      language: "zh", priceScope: true,
    });
    try {
      await page.click("#nav-models");
      const toggle = page.locator("[data-price-menu-toggle]");
      const menu = page.locator("#price-menu");
      await toggle.click();
      await menu.waitFor();
      assert.equal(await menu.locator(".price-menu-item").count(), 3);
      await page.keyboard.press("ArrowDown");
      assert.ok(await page.locator("#price-all-models").evaluate((n) => n === document.activeElement));
      await page.keyboard.press("ArrowDown");
      assert.equal(await page.evaluate(() => document.activeElement.dataset.refreshPrices), "openai");
      await page.keyboard.press("Escape");
      assert.equal(await menu.isVisible(), false);
      assert.ok(await toggle.evaluate((n) => n === document.activeElement));
      await toggle.click();
      const scans = await page.evaluate(() => window.tokenUsageCalls?.length || 0);
      await menu.locator('[data-refresh-prices="openai"]').click();
      await page.waitForFunction(() => document.querySelector("[data-price-feedback]")?.textContent.includes("新增 1 个模型"));
      assert.equal(await menu.isVisible(), true);
      assert.match(await menu.locator("footer").textContent(), /新增 1 个模型/);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.refreshPrices), "openai");
      await page.keyboard.press("ArrowDown");
      assert.equal(await page.evaluate(() => document.activeElement.dataset.refreshPrices), "google");
      await page.keyboard.press("Escape");
      assert.match(await page.locator("[data-price-feedback]").textContent(), /OpenAI/);
      assert.equal(await page.locator("[data-price-feedback]").getAttribute("title"), "gpt-6.3-astra");
      await page.waitForFunction((n) => window.tokenUsageCalls.length > n, scans);
      await page.click(".price-refresh-icon");
      await page.waitForFunction(() => document.querySelector("[data-price-feedback]")?.textContent.includes("1 家未完全核对"));
      await assertNoHorizontalOverflow(page, "provider price picker");
      await page.click("#nav-settings");
      await page.click("#tab-settings-clis");
      await page.locator("#lbl-price-sources").click();
      assert.match(await page.locator("#price-source-list").textContent(), /未能识别价格/);
      assert.match(await page.locator("#price-settings-status").textContent(), /每 3 小时/);
      await page.locator('#price-source-list [data-refresh-prices="qoder"]').click();
      await page.waitForFunction(() => document.querySelector("#price-settings-status")?.textContent.includes("暂无可换算"));
      await page.locator('#price-source-list [data-refresh-prices="google"]').click();
      await page.waitForFunction(() => document.querySelector("#price-settings-status")?.textContent.includes("Google Gemini API"));
      await page.locator("#btn-check-prices").click();
      await page.waitForFunction(() => document.querySelector("#price-settings-status")?.textContent.includes("1 家未完全核对"));
      const calls = await page.evaluate(() => window.__VIBEBAR_E2E_LOG__
        .filter((e) => e.cmd === "refresh_price_catalog").map((e) => e.args.source));
      assert.deepEqual(calls, ["openai", null, "qoder", "google", null]);
      await page.setViewportSize({ width: 720, height: 584 });
      await assertNoHorizontalOverflow(page, "pricing source list");
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("ranks every model in the selected scope with independent active cycles and no API accounts", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 720, height: 584 }, {
      activeProvider: "codex", language: "zh", apiClaude: true, requestTimingGaps: true,
      extraLeaderModels: true, priceScope: true, leaderPartial: true,
    });
    try {
      const card = page.locator("#leaderboard-card");
      const range = (key) => card.locator(`[data-range="${key}"]`);
      const scope = (key) => card.locator(`[data-leader-scope="${key}"]`);
      await page.click("#nav-models");
      await card.locator(".model-leader-row").first().waitFor();
      assert.equal(await card.locator(".model-leader-row").count(), 11);
      assert.doesNotMatch(await card.textContent(), /Gemini|claude-opus/i);
      await scope("all").click();
      await page.waitForFunction(() => document.querySelectorAll("#leaderboard-card .model-leader-row").length === 19);
      await range("quota_cycle").click();
      await card.locator(".leader-period").waitFor();
      assert.match(await card.textContent(), /各自周期/);
      await card.locator('[data-leader-sort="cost"]').click();
      assert.match(await card.textContent(), /Gemini/);
      assert.match(await card.locator(".hatched-bar-val").first().textContent(), /≥\$/);
      assert.match(await card.locator(".leaderboard-estimate").textContent(), /≥\$/);
      assert.match(await card.textContent(), /gpt-5.4-codex/);
      assert.doesNotMatch(await card.textContent(), /claude-opus|gpt-test|NaN/);
      assert.ok(await card.locator(".model-speed-badge").count());
      assert.match(await card.locator(".leaderboard-estimate").textContent(), /\$/);
      const last = await page.evaluate(() => window.__VIBEBAR_E2E_LOG__
        .filter(({ cmd, args }) => cmd === "get_request_metrics" && args.query.quota_all_groups).at(-1).args.query);
      assert.equal(last.range, "quota_cycle");
      assert.equal(last.provider, "all");
      assert.ok(!last.quota_selections.some(({ provider }) => provider === "claude"));
      await page.click("#prov-claude");
      await card.locator(".inline-state-box").waitFor();
      assert.equal(await scope("current").getAttribute("aria-pressed"), "true");
      assert.equal(await card.locator(".leaderboard-estimate, .model-leader-row").count(), 0);
      assert.match(await card.textContent(), /API 用量/);
      await range("today").click();
      await card.locator(".model-leader-row").first().waitFor();
      assert.match(await card.textContent(), /claude-opus/);
      await page.setViewportSize({ width: 1394, height: 730 });
      await page.setViewportSize({ width: 720, height: 584 });
      await page.waitForFunction(() => {
        const active = document.querySelector(".leader-range-pills .range-btn.active").getBoundingClientRect();
        const pill = document.querySelector(".leader-range-pills .seg-thumb").getBoundingClientRect();
        return Math.abs(active.x - pill.x) < 2 && Math.abs(active.width - pill.width) < 2;
      });
      await card.locator("[data-price-menu-toggle]").click();
      const rect = await page.locator("#price-menu").boundingBox();
      assert.ok(rect.x >= 0 && rect.x + rect.width <= 720 && rect.y + rect.height <= 584);
      await card.locator("h2").click();
      assert.equal(await page.locator("#price-menu").isVisible(), false);
      await assertNoHorizontalOverflow(page, "models in a narrow window");
      await page.click("#nav-overview");
      assert.equal(await page.locator("#analytics-card [data-range].active").getAttribute("data-range"), "last_7d");
      assert.equal(await page.locator("#analytics-card [data-scope].active").getAttribute("data-scope"), "all");
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("opens all models from prices and ranks usage and vendor estimates without mixing currencies", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 720, height: 584 }, {
      activeProvider: "codex", language: "zh", priceScope: true, vendorRanking: true,
    });
    try {
      const card = page.locator("#leaderboard-card");
      const sort = (key) => card.locator(`[data-leader-sort="${key}"]`);
      const models = card.locator(".model-leader-row");
      const modelNames = () => models.locator(".model-name-mono").allTextContents();
      await page.click("#nav-models");
      await card.locator('[data-range="last_30d"]').click();
      await card.locator("[data-price-menu-toggle]").click();
      await page.click("#price-all-models");
      await card.locator(".leader-vendors").waitFor();
      assert.equal(await page.locator("#price-menu").isVisible(), false);
      assert.equal(await card.locator('[data-leader-scope="all"]').getAttribute("aria-pressed"), "true");
      assert.equal(await card.locator(".range-btn.active").getAttribute("data-range"), "last_30d");
      assert.equal(await page.evaluate(() => document.activeElement.dataset.leaderScope), "all");
      assert.equal((await modelNames())[0], "unpriced");
      const vendor = card.locator(".leader-vendors tbody tr").filter({ hasText: "Google" });
      assert.equal(await vendor.count(), 1);
      assert.match(await vendor.textContent(), /≥\$3\.0000/);
      const total = await card.locator(".leaderboard-estimate").textContent();
      const rangeCalls = () => page.evaluate(() => window.__VIBEBAR_E2E_LOG__.filter((e) => e.cmd === "get_token_usage_range").length);
      const calls = await rangeCalls();
      await sort("cost").click();
      assert.deepEqual(await card.locator(".leader-unit").evaluateAll((els) => els.map((el) => el.dataset.leaderUnit)),
        ["usd", "cny", "missing"]);
      assert.deepEqual(await modelNames(), ["gpt-6.2-sol", "Gemini 4 Hydrogen", "claude-opus-5-5",
        "Gemini 4 Neon", "qwen3-coder-plus", "doubao-seed-code", "unpriced"]);
      assert.deepEqual(await models.locator(".hatched-bar-val").allTextContents(),
        ["$8.1000", "≥$2.0000", "$1.0000", "$1.0000", "¥55.0000", "¥27.5000", "—"]);
      assert.equal(await models.nth(0).locator(".hatched-fill").evaluate((el) => el.style.width), "100%");
      assert.equal(await models.nth(4).locator(".hatched-fill").evaluate((el) => el.style.width), "100%");
      assert.equal(await models.nth(5).locator(".hatched-fill").evaluate((el) => el.style.width), "50%");
      assert.equal(await models.last().locator(".hatched-fill").count(), 0);
      assert.equal(await card.locator(".leaderboard-estimate").textContent(), total);
      assert.equal(await rangeCalls(), calls);
      assert.equal(await page.evaluate(() => window.__VIBEBAR_E2E_LOG__.some((e) => e.cmd === "refresh_price_catalog")), false);
      await assertNoHorizontalOverflow(page, "all models and estimates");
      await card.locator("[data-leader-vendors]").click();
      assert.equal(await card.locator(".leader-vendors").count(), 0);
      await card.locator('[data-leader-scope="current"]').click();
      await page.waitForFunction(() => document.querySelectorAll("#leaderboard-card .model-leader-row").length === 1);
      assert.equal(await sort("cost").getAttribute("aria-pressed"), "true");
      await page.reload();
      await page.click("#nav-models");
      await sort("cost").waitFor();
      assert.equal(await sort("cost").getAttribute("aria-pressed"), "true");
      await sort("tokens").click();
      assert.match(await models.first().locator(".hatched-bar-val").textContent(), /万/);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("keeps same-scope rankings on transient failure and discards results crossing a reset", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 900, height: 584 }, {
      activeProvider: "codex", language: "zh", failLeaderRefresh: true, leaderReset: true,
    });
    try {
      await page.click("#nav-models");
      const card = page.locator("#leaderboard-card");
      const rows = card.locator(".model-leader-row");
      await rows.first().waitFor();
      const amount = await card.locator(".hatched-bar-val").first().textContent();
      await page.click("#btn-refresh");
      await card.locator(".leader-stale").waitFor();
      assert.equal(await card.locator(".hatched-bar-val").first().textContent(), amount);
      await card.locator('[data-range="quota_cycle"]').click();
      await card.locator(".inline-state-box").waitFor();
      assert.equal(await rows.count(), 0);
      assert.equal(await card.locator(".leader-stale, .leaderboard-estimate").count(), 0);
      const cycles = await page.evaluate(() => window.__VIBEBAR_E2E_LOG__
        .filter(({ cmd, args }) => cmd === "get_request_metrics" && args.query.quota_all_groups));
      assert.equal(cycles.length, 2);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("shows the full model-ranking estimate for each range and CLI scope", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 900, height: 584 }, {
      leaderboardPricing: true,
      language: "en",
    });
    try {
      await page.click("#nav-models");
      const card = page.locator("#leaderboard-card");
      assert.equal(await card.locator('[data-leader-scope="current"]').getAttribute("aria-pressed"), "true");
      await card.locator('[data-leader-scope="all"]').click();
      const estimate = card.locator(".leaderboard-estimate");
      const amount = estimate.locator("strong");
      await amount.first().waitFor();
      assert.deepEqual(await amount.allTextContents(), ["≥$0.0075", "≥¥0.1625"]);
      assert.match(await estimate.textContent(), /5 unpriced/);
      assert.equal(await card.locator(".scroll-stack .leaderboard-estimate").count(), 0);
      for (const [range, expected] of [
        ["today", "≥$0.0015|≥¥0.0325"],
        ["last_30d", "≥$0.0270|≥¥0.5850"],
        ["last_180d", "≥$0.1230|≥¥2.6650"],
      ]) {
        await card.locator(`.range-btn[data-range="${range}"]`).click();
        await page.waitForFunction((value) =>
          Array.from(document.querySelectorAll(".leaderboard-estimate strong"), (node) => node.textContent).join("|") === value,
        expected);
      }
      await assertNoHorizontalOverflow(page, "model ranking estimate");

      await page.click("#nav-overview");
      await page.click("#prov-claude");
      await page.click('#analytics-card [data-scope="current"]');
      await page.click("#nav-models");
      await card.locator('.range-btn[data-range="last_7d"]').click();
      await page.waitForFunction(() => document.querySelector(".leaderboard-estimate strong")?.textContent === "$0.0550");
      assert.equal(await estimate.locator(".api-estimate-coverage").count(), 0);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("shares the calendar analytics layout with combined and individual quota cycles", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 900, height: 584 }, {
      quotaCycles: true, requestTimingGaps: true, language: "en",
    });
    try {
      const card = page.locator("#analytics-card");
      const sourcePills = card.locator(".source-tabs .source-pill");
      const miniPills = card.locator("#analytics-mini-pills .mini-pill-lbl");
      await card.locator('[data-range="last_7d"].active').waitFor();
      await miniPills.first().waitFor();
      const sources = await sourcePills.allTextContents();
      const metrics = await miniPills.allTextContents();
      await card.locator('[data-range="quota_cycle"]').click();
      const estimate = card.locator(".chart-subbar .analytics-api-values strong");
      await estimate.first().waitFor();
      assert.deepEqual(await sourcePills.allTextContents(), sources);
      assert.deepEqual(await miniPills.allTextContents(), metrics);
      assert.deepEqual(await estimate.allTextContents(), ["≥$12.4690", "≥¥0.4800"]);
      assert.equal(await card.locator(".mini-pill-card").count(), 4);
      assert.ok(await card.locator(".chart-stage .bar-hit").count() > 0);
      assert.equal(await page.getByText("Current cycles combined", { exact: true }).count(), 1);
      assert.match(await card.locator(".cycle-local-note").textContent(), /No usable current cycle: .*Codex.*Claude/);

      const heroTokens = page.locator(".kpi-item")
        .filter({ hasText: "Current cycles combined" }).locator(".kpi-val");
      const rollover = await page.evaluate(async () => {
        const before = window.__VIBEBAR_E2E_LOG__.filter(({ cmd }) => cmd === "get_quota_cycle_usage").length;
        const view = await window.__TAURI__.core.invoke("get_state");
        const snapshot = view.providers.antigravity.snapshot;
        window.__VIBEBAR_E2E_PAUSE_CYCLE_QUERY__();
        window.__VIBEBAR_E2E_EMIT_PROVIDER_PATCH__("antigravity", {
          snapshot: { ...snapshot, fetched_at: new Date(Date.parse(snapshot.fetched_at) + 5000).toISOString() },
        });
        return before;
      });
      await page.waitForFunction((before) =>
        window.__VIBEBAR_E2E_LOG__.filter(({ cmd }) => cmd === "get_quota_cycle_usage").length > before, rollover);
      assert.equal(await heroTokens.textContent(), await card.locator(".chart-hero-total").textContent());
      assert.match(await heroTokens.textContent(), /^≥[\d.]+/);
      await page.evaluate(() => window.__VIBEBAR_E2E_RESUME_CYCLE_QUERY__());

      await card.locator('[data-chart-mode="models"]').click();
      assert.equal(await card.locator(".chart-stage .bar-hit").count(), 2);
      assert.equal(await card.locator(".mini-pill-card").count(), 4);
      assert.deepEqual(await estimate.allTextContents(), ["≥$12.4690", "≥¥0.4800"]);
      const details = card.locator(".cycle-details");
      assert.equal(await details.getAttribute("open"), null);
      await page.setViewportSize({ width: 720, height: 500 });
      await assertNoHorizontalOverflow(page, "combined cycles at minimum width");
      await details.locator("summary").scrollIntoViewIfNeeded();
      assert.equal(await card.evaluate((el) =>
        el.querySelector(".cycle-details summary").getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom + 1
      ), true);
      await page.setViewportSize({ width: 900, height: 584 });
      await details.locator("summary").click();
      const agy = card.locator('[data-cycle-source="antigravity"]');
      const kimi = card.locator('[data-cycle-source="kimi"]');
      await agy.waitFor();
      assert.match(await agy.textContent(), /Gemini Models · Weekly/);
      assert.match(await agy.textContent(), /≥\$11\.2345/);
      assert.match(await kimi.textContent(), /Rolling window/);
      assert.match(await card.locator('[data-cycle-source="claude"]').textContent(), /Next reset/);
      assert.match(await card.locator('[data-cycle-source="codex"]').textContent(), /Last reported cycle/);
      await assertNoHorizontalOverflow(page, "expanded cycle details at narrow width");
      await kimi.click();
      await card.locator(".cycle-controls-boundary").waitFor();
      assert.match(await card.locator(".cycle-controls-boundary").textContent(), /Rolling window/);
      await card.locator('[data-src="all"]').click();
      await card.locator('[data-src="antigravity"]').click();
      await card.locator('[data-cycle-slot="five_hour"]').click();
      await page.waitForFunction(() => document.querySelector("#analytics-card .chart-subbar .analytics-api-estimate")?.textContent.includes("$1.2345"));
      assert.match(await card.locator(".cycle-controls-boundary").textContent(), /Start inferred/);
      assert.deepEqual(await card.locator(".chart-subbar .analytics-api-values strong").allTextContents(), ["≥$1.2345", "≥¥0.2400"]);
      await card.locator('[data-src="all"]').click();
      await page.waitForFunction(() => document.querySelector("#analytics-card .chart-subbar .analytics-api-estimate")?.textContent.includes("$12.4690"));
      await details.locator("summary").click();
      await agy.click();
      await card.locator("[data-cycle-group]").selectOption("1");
      await card.locator("[data-cycle-refresh]").waitFor();
      assert.match(await card.locator(".cycle-controls-boundary").textContent(), /Last reported cycle/);
      await card.locator("[data-cycle-refresh]").click();
      await card.locator("[data-cycle-refresh]").waitFor({ state: "hidden" });
      assert.match(await card.locator(".cycle-controls-boundary").textContent(), /Start inferred/);
      await assertNoHorizontalOverflow(page, "quota cycle at narrow width");

      await card.locator('[data-range="last_7d"]').click();
      await card.locator('.range-btn.active[data-range="last_7d"]').waitFor();
      await card.locator(".chart-subbar .analytics-api-estimate").waitFor();
      assert.match(await card.locator(".chart-subbar .analytics-api-estimate").textContent(), /\$0\.3000/);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("shows streaming output and end-to-end rates alongside one another at narrow widths", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 900, height: 584 }, {
      requestTimingGaps: true,
      language: "en",
    });
    try {
      await page.click("#nav-requests");
      const rows = page.locator(".req-table-logs tbody tr");
      const rates = rows.first().locator(".req-speed-val");
      const summary = page.locator(".req-output-rate-summary");
      await rates.first().waitFor();
      assert.deepEqual(await rates.allTextContents(), ["52", "50"]);
      const summaryValue = await summary.locator(".req-wide-val").textContent();
      assert.match(summaryValue, /^\d+tok\/s$/);
      assert.match(await summary.getAttribute("title"), /after the first token.*usable samples/);
      const decode = rows.nth(1).locator(".req-output-rate-col").getByRole("button");
      assert.equal(await decode.textContent(), "—");
      assert.match(await decode.getAttribute("aria-label"), /Buffered tool call/);

      await page.click("#req-mode-decode");
      await page.waitForSelector('#req-mode-decode.active[aria-checked="true"]');
      assert.deepEqual(await rates.allTextContents(), ["52", "50"]);
      assert.equal(await summary.locator(".req-wide-val").textContent(), summaryValue);

      await page.locator('[data-req-sort="decode_speed"]').click();
      await page.waitForFunction(() => document.querySelector(".req-table-logs tbody .req-output-rate-col .req-speed-val")?.textContent === "148");
      await page.locator('[data-req-sort="e2e_speed"]').click();
      await page.waitForFunction(() => document.querySelector(".req-table-logs tbody .req-e2e-rate-col .req-speed-val")?.textContent === "190");

      await page.setViewportSize({ width: 720, height: 500 });
      await assertNoHorizontalOverflow(page, "dual request rates at minimum width");
      assert.equal(await page.locator("#req-table-scroll").evaluate((el) => el.scrollWidth > el.clientWidth + 1), false);
      assert.equal(await summary.isVisible(), true);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("explains timing gaps and shows neutral short-output speed only in end-to-end detail", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 900, height: 584 }, {
      requestTimingGaps: true,
      language: "en",
    });
    try {
      await page.waitForSelector(".analytics-api-estimate");
      assert.match(await page.locator(".analytics-api-estimate").textContent(), /\$0\.3000/);
      await page.click("#nav-models");
      await page.waitForSelector(".leader-api-estimate");
      assert.match(await page.locator(".leader-api-estimate").first().textContent(), /API est\. \$0\.3000/);
      await page.click("#nav-requests");
      const rows = page.locator(".req-table tbody tr");
      const shortSpeed = rows.nth(2).locator(".req-short-speed");
      await shortSpeed.waitFor();
      assert.equal(await shortSpeed.textContent(), "≈14");
      assert.equal(await rows.nth(2).locator(".req-speed-val").count(), 0);
      assert.match(await shortSpeed.getAttribute("aria-label"), /13\.8 tok\/s/);
      const toolTtft = rows.nth(1).locator(".req-ttft-col").getByRole("button");
      assert.equal(await toolTtft.textContent(), "—");
      await toolTtft.focus();
      const tip = page.locator(".req-timing-tooltip");
      await tip.waitFor({ state: "visible" });
      assert.match(await tip.textContent(), /Buffered tool call.*total duration/);
      await page.keyboard.press("Escape");
      await tip.waitFor({ state: "hidden" });
      assert.match(await rows.nth(3).locator(".req-output-rate-col").getByRole("button").getAttribute("aria-label"), /no usable request timing/);
      const ttftKpi = page.locator(".req-kpi-card").nth(1);
      assert.match(await ttftKpi.textContent(), /\d+ TTFT samples/);
      assert.match(await page.locator(".req-api-summary").textContent(), /≥\$0\.0240.*74 unpriced/s);
      assert.equal(await rows.nth(1).locator(".req-api-estimate").textContent(), "$0.0240");
      assert.match(await rows.nth(1).locator(".req-api-estimate").getAttribute("aria-label"), /Output incl\. thinking \$0\.0230/);
      assert.match(await rows.nth(1).locator(".req-api-estimate").getAttribute("aria-label"), /1 estimated with default model rates/);
      assert.equal(await rows.nth(2).locator(".req-api-estimate").textContent(), "—");
      assert.match(await rows.nth(1).locator(".req-model-effort").textContent(), /XHigh/);
      await assertNoHorizontalOverflow(page, "request timing details");
      const tableOverflow = await page.locator("#req-table-scroll").evaluate((node) =>
        node.scrollWidth > node.clientWidth + 1
      );
      assert.equal(tableOverflow, false);

      await page.click("#req-mode-decode");
      const decodeSpeed = rows.nth(2).locator(".req-output-rate-col").getByRole("button", {
        name: "The CLI log has no usable first-token marker.",
      });
      await decodeSpeed.waitFor();
      assert.equal(await decodeSpeed.textContent(), "—");
      assert.equal(await rows.nth(2).locator(".req-e2e-rate-col .req-short-speed").textContent(), "≈14");
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("calculates estimated output speed in request details and keeps the same panels for the quota cycle", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 900, height: 584 }, {
      estimatedOutputSpeed: true,
      requestTimingGaps: true,
      language: "en",
    });
    try {
      await page.click("#nav-requests");
      const outputRate = page.locator(".req-output-rate-summary .req-wide-val");
      const firstSpeed = page.locator(".req-table-logs tbody .req-output-rate-col .req-speed-val").first();
      for (const provider of ["codex", "claude"]) {
        await page.locator(`[data-req-scope="${provider}"]`).click();
        await page.waitForFunction((id) => {
          const row = document.querySelector(".req-table-logs tbody tr .req-cell-model");
          return row?.title?.toLowerCase().includes(id)
            && document.querySelector(".req-output-rate-summary .req-wide-val")?.textContent.startsWith("≈");
        }, provider);
        await firstSpeed.waitFor();
        assert.match(await firstSpeed.textContent(), /^≈\d+/);
        assert.match(await outputRate.textContent(), /^≈\d+tok\/s$/);
        assert.match(await firstSpeed.locator("..").getAttribute("title"), /total duration.*TTFT/);
      }

      await page.locator('[data-req-scope="antigravity"]').click();
      await page.locator('[data-req-range="quota_cycle"]').click();
      await page.locator('#req-cycle-scope [data-cycle-slot="five_hour"]').waitFor();
      assert.equal(await page.locator("#req-kpi-grid").isVisible(), true);
      assert.equal(await page.locator("#req-trend-card").isVisible(), true);
      assert.equal(await page.locator(".req-table-logs thead").isVisible(), true);
      const cycleWindow = await page.locator("#req-cycle-scope .cycle-controls-boundary").textContent();
      assert.match(cycleWindow, /Next reset/);
      await page.locator('[data-req-sort="decode_speed"]').click();
      await page.locator('#req-cycle-scope [data-cycle-slot="five_hour"]').click();
      await page.locator('#req-cycle-scope [data-cycle-slot="five_hour"][aria-pressed="true"]').waitFor();
      assert.equal(await page.evaluate(() => window.__VIBEBAR_E2E_LOG__.some(({ cmd, args }) =>
        cmd === "get_request_metrics" && args.query.range === "quota_cycle" && args.query.quota_selections[0].slot === "five_hour")), true);
      await page.locator('[data-req-scope="all"]').click();
      await page.locator("#req-cycle-scope summary").waitFor();
      assert.match(await page.locator("#req-cycle-scope summary").textContent(), /Current cycles combined/);
      await page.setViewportSize({ width: 720, height: 500 });
      await assertNoHorizontalOverflow(page, "request quota cycle at minimum width");
      assert.equal(await page.locator("#req-range-cycle").evaluate((button) => {
        const bounds = button.getBoundingClientRect();
        const controls = button.closest(".req-controls-left").getBoundingClientRect();
        return bounds.right <= controls.right + 1;
      }), true);
      await page.locator('[data-req-range="7d"]').click();
      await page.locator("#req-cycle-scope").waitFor({ state: "hidden" });
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("keeps request filters and rows reachable across the narrow toolbar breakpoint", async () => {
    for (const language of ["en", "zh"]) {
      const { context, page, errors } = await openPage("index.html", { width: 720, height: 440 }, {
        language, requestTimingGaps: true,
      });
      try {
        await page.click("#nav-requests");
        await page.click("#req-range-cycle");
        await page.locator("#req-cycle-scope summary").waitFor();
        const firstRow = page.locator("#req-table-scroll tbody tr").first();
        await firstRow.waitFor();
        for (const width of [720, 860, 861, 984]) {
          await page.setViewportSize({ width, height: 440 });
          const clipped = await page.locator(".req-rail").evaluate((rail) => {
            const bounds = rail.getBoundingClientRect();
            return ["#req-scope-all", "#req-range-cycle", "#req-mode-decode", "#req-model-select"].filter((id) => {
              const control = rail.querySelector(id);
              const rect = control.getBoundingClientRect();
              const parent = control.parentElement.getBoundingClientRect();
              return rect.width === 0 || rect.left < Math.max(bounds.left, parent.left) - 1
                || rect.right > Math.min(bounds.right, parent.right) + 1;
            });
          });
          assert.deepEqual(clipped, [], `${language} request toolbar at ${width}px`);
          await firstRow.scrollIntoViewIfNeeded();
          const visible = await firstRow.evaluate((row) => {
            const rect = row.getBoundingClientRect();
            const header = row.closest("table").querySelector("thead th").getBoundingClientRect();
            const pane = row.closest("#view-requests").getBoundingClientRect();
            const scroller = row.closest("#req-table-scroll").getBoundingClientRect();
            return rect.top >= Math.max(header.bottom, pane.top) - 1
              && rect.bottom <= Math.min(scroller.bottom, pane.bottom) + 1;
          });
          assert.ok(visible, `${language} request row at ${width}px`);
        }
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    }
  });

  it("opens Replay without scanning, then reports exact annual tokens independently of price coverage", async () => {
    const {context,page,errors} = await openPage("index.html", {width:720,height:440});
    try {
      const scans = () => page.evaluate(() => window.__VIBEBAR_E2E_LOG__.filter(e=>e.cmd==="build_replay"));
      await page.click("#btn-replay");
      assert.equal((await scans()).length,0);
      assert.equal(await page.isChecked("#replay-stories"),false);
      await page.selectOption("#replay-year","2024");
      await page.check("#replay-stories");
      const selected = await page.$$eval("#replay-sources input:checked",nodes=>nodes.map(n=>n.value));
      await page.click("#replay-build");
      await page.waitForSelector("#replay-screen canvas",{timeout:6000});
      assert.deepEqual((await scans()).map(s=>s.args),[{year:2024,providers:selected,stories:true}]);
      assert.match(await page.innerText("#replay-summary"),/12\.8 亿/);
      assert.doesNotMatch(await page.innerText("#replay-summary"),/1,280,456,789/);
      assert.deepEqual(await page.evaluate(() =>
        ["0","9999","10000","50000000","99999949","99999950","500000000","2000000000",
          "10000000000","122294864661","1000000000000","9007199254740993"]
          .map(n => window.formatReplayTokens(n, true))
      ), ["0","9999","1 万","5000 万","9999.99 万","1 亿","5 亿","20 亿",
        "100 亿","1,222.95 亿","1 万亿","9,007.2 万亿"]);
      assert.match(await page.innerText("#replay-summary"),/79.9%/);
      assert.match(await page.innerText("#replay-summary"),/\$931.00/);
      assert.equal(await page.getAttribute("#replay-seek","max"),"36");
      await page.click("#replay-ranking");
      assert.equal(await page.inputValue("#replay-seek"),"24.28");
      await page.click("#replay-details-title");
      assert.match(await page.innerText("#replay-breakdown"),/#1  ?gpt-5.4 · 10\.24 亿/);
      assert.match(await page.innerText("#replay-breakdown"),/2\.56 亿/);
      await page.check("#replay-breakdown input");
      assert.match(await page.innerText("#replay-breakdown"),/1,280,456,789/);
      assert.match(await page.innerText("#replay-breakdown"),/#1  ?gpt-5.4 · 1,024,000,000/);
      assert.match(await page.innerText("#replay-breakdown"),/256,456,789/);
      await page.uncheck("#replay-breakdown input");
      assert.doesNotMatch(await page.innerText("#replay-breakdown"),/1,280,456,789/);
      await page.click("#replay-details-title");
      await page.uncheck("#replay-cost");
      await page.check("#replay-portrait");
      await page.waitForSelector("#replay-screen canvas[height='1920']");
      assert.equal(await page.getAttribute("#replay-seek","max"),"19");
      await page.click("#replay-ranking");
      assert.equal(await page.inputValue("#replay-seek"),"13.16");
      await page.evaluate(()=>{
        const slider=document.getElementById("replay-seek");
        for(const value of [1,2,4,5,7.9,9.8,10.7,11.7,13,14.8,15.5,17,18.9]){
          slider.value=value;
          slider.dispatchEvent(new Event("input"));
        }
      });
      await page.check("#replay-wide");
      await page.waitForSelector("#replay-screen canvas[width='1920']");
      assert.equal(await page.getAttribute("#replay-seek","max"),"36");
      assert.equal((await scans()).length,1);
      await page.click("#replay-back");
      for(const box of await page.$$("#replay-sources input:checked")) await box.uncheck();
      assert.equal(await page.isDisabled("#replay-build"),true);
      await page.keyboard.press("Escape");
      await page.waitForSelector("#replay-dialog",{state:"hidden"});
      assert.deepEqual(errors,[]);
    } finally { await context.close(); }
  });

  it("keeps tokens when no price matches, and discards a cancelled scan", async () => {
    const {context,page,errors}=await openPage("index.html",undefined,{language:"en",replayUnpriced:true,replayDelay:300,noModelNames:true});
    try {
      await page.click("#btn-replay");
      await page.click("#replay-build");
      await page.click("#replay-cancel");
      await page.waitForSelector("#replay-build:enabled");
      assert.equal(await page.isVisible("#replay-result"),false);
      await page.click("#replay-build");
      await page.waitForSelector("#replay-screen canvas",{timeout:6000});
      assert.match(await page.innerText("#replay-summary"),/1\.28B/);
      assert.match(await page.innerText("#replay-summary"),/No matching rates/);
      assert.equal(await page.isVisible("#replay-cost"),false);
      assert.match(await page.innerText("#replay-ranking"),/Top agents/);
      await page.click("#replay-ranking");
      assert.equal(await page.inputValue("#replay-seek"),"24.28");
      assert.deepEqual(errors,[]);
    } finally { await context.close(); }
  });

  for (const [platform, label, replayPath] of [
    ["Linux x86_64", "打开所在文件夹", "/home/test/下载/VibeBar-Replay.mp4"],
    ["MacIntel", "在 Finder 中显示", "/Users/Test User/Downloads/VibeBar-Replay.mp4"],
    ["Win32", "在文件资源管理器中显示", "C:\\Users\\Test User\\Downloads\\我的视频\\VibeBar-Replay.mp4"],
  ]) {
    it(`reveals only successful exports on request and never saves cancelled videos on ${platform}`, async () => {
      const viewport = platform === "Win32" ? { width: 720, height: 440 } : undefined;
      const { context, page, errors } = await openPage("index.html", viewport, { platform, replayPath });
      try {
        const reveals = () => page.evaluate(() => window.__VIBEBAR_E2E_LOG__
          .filter(e => e.cmd === "reveal_replay_video").map(e => e.args));
        // Exercise the real canvas and soundtrack with a short timeline. Browser
        // codecs differ across CI hosts, so mock only the MediaRecorder boundary.
        await page.evaluate(() => {
          const makeFilm = window.createReplayFilm;
          window.createReplayFilm = async (options) => ({ ...await makeFilm(options), duration: 0.6 });
          window.MediaRecorder = class {
            static isTypeSupported(type) { return type === "video/mp4"; }
            constructor(stream) {
              window.replayTracks = stream.getTracks().map(track => track.kind).sort();
              this.mimeType = "video/mp4";
            }
            start() { this.state = "recording"; }
            stop() {
              this.state = "inactive";
              const data = new Blob([new Uint8Array(4), "ftyp", new Uint8Array(1024 * 1024 + 32)]);
              this.ondataavailable({ data });
              this.onstop();
            }
          };
        });
        await page.click("#btn-replay");
        await page.click("#replay-build");
        await page.waitForSelector("#replay-save:enabled");
        assert.equal(await page.isVisible("#replay-reveal"), false);
        await page.click("#replay-save");
        await page.waitForFunction(() => !!window.replayTracks);
        assert.equal(await page.isDisabled("#replay-portrait"), true);
        await page.click("#replay-cancel");
        assert.equal(await page.evaluate(() => !!window.replayVideo), false);
        assert.equal(await page.isVisible("#replay-reveal"), false);
        await page.click("#replay-save");
        await page.waitForFunction(() => !!window.replayVideo, null, { timeout: 5000 });
        assert.deepEqual(await page.evaluate(() => window.replayTracks), ["audio", "video"]);
        assert.deepEqual(await page.evaluate(() => window.replayVideo), {
          size: 1024 * 1024 + 40, chunks: 2, signature: [0, 0, 0, 0, 102, 116, 121, 112],
        });
        await page.waitForSelector("#replay-reveal");
        assert.equal(await page.innerText("#replay-reveal"), label);
        assert.equal(await page.innerText("#replay-status"), "已保存到 " + replayPath);
        assert.ok(await page.evaluate(() => {
          const dialog = document.querySelector("#replay-dialog").getBoundingClientRect();
          const button = document.querySelector("#replay-reveal").getBoundingClientRect();
          const screen = document.querySelector("#replay-screen").getBoundingClientRect();
          return button.bottom <= dialog.bottom && button.right <= dialog.right && screen.height > 140;
        }), "preview and reveal button should fit together without scrolling");
        assert.deepEqual(await reveals(), []);
        const first = await page.evaluate(() => window.replayUpload.id);
        await page.evaluate(() => { window.replayRevealError = "Missing"; });
        await page.click("#replay-reveal");
        assert.match(await page.innerText("#replay-status"), /已移动或删除.*VibeBar-Replay\.mp4/);
        await page.evaluate(() => { window.replayRevealError = null; });
        await page.click("#replay-reveal");
        assert.match(await page.innerText("#replay-status"), /^已保存到 .*VibeBar-Replay\.mp4/);
        assert.deepEqual(await reveals(), [{ uploadId: first }, { uploadId: first }]);
        await page.click("#replay-save");
        assert.equal(await page.isVisible("#replay-reveal"), false);
        await page.waitForSelector("#replay-reveal");
        const second = await page.evaluate(() => window.replayUpload.id);
        assert.notEqual(first, second);
        await page.click("#replay-reveal");
        assert.deepEqual((await reveals()).at(-1), { uploadId: second });
        await page.click("#replay-back");
        assert.equal(await page.isVisible("#replay-reveal"), false);
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    });
  }

  for (const scenario of ["replayEmpty","replayError"]) {
    it("keeps the user in the source picker for "+scenario,async()=>{
      const {context,page,errors}=await openPage("index.html",undefined,{[scenario]:true,language:"en"});
      try {
        await page.click("#btn-replay");
        await page.click("#replay-build");
        await page.waitForSelector("#replay-build:enabled");
        assert.match(await page.innerText("#replay-status"),/No records|Could not read/);
        assert.equal(await page.isVisible("#replay-save"),false);
        assert.deepEqual(errors,[]);
      } finally {await context.close();}
    });
  }

  it("renders main workspace, nav order, models speed badges, requests drilldown, share, settings & dark mode cleanly", async () => {
    const { context, page, errors } = await openPage("index.html");
    try {
      // 1. Overview boot & top nav order: overview -> models -> requests -> share
      await page.waitForSelector("#view-overview:not(.hidden)");
      const navOrder = await page.$$eval("#pill-nav .nav-pill", (els) =>
        els.map((el) => el.dataset.view),
      );
      assert.deepEqual(navOrder, ["overview", "models", "requests", "share"]);
      await assertNoHorizontalOverflow(page, "overview (light)");

      // Switch sidebar provider to Claude Code and verify overview stays healthy
      await page.click("#prov-claude");
      await page.waitForSelector('#prov-claude[aria-selected="true"]');

      // Overview 180D range pill -> monthly capsule bucketing (6-7 clean bars, zero overlap)
      await page.click('#analytics-card .range-btn[data-range="last_180d"]');
      await page.waitForFunction(() => {
        const bars = document.querySelectorAll("#analytics-card .bar-hit");
        return bars.length >= 6 && bars.length <= 7;
      });
      await assertNoHorizontalOverflow(page, "overview 180d (light)");

      // 2. Models view + interactive range switcher (180D -> 7D) + speed micro-badges
      await page.click("#nav-models");
      await page.waitForSelector("#view-models:not(.hidden)");
      await page.waitForSelector("#leaderboard-card .leader-range-pills .range-btn.active[data-range='last_180d']");
      await page.waitForSelector(".model-speed-badge");
      const badge180Text = await page.locator(".model-speed-badge").first().textContent();
      assert.ok(
        badge180Text && badge180Text.includes("30D"),
        `Expected 180D Models speed badge to clarify 30D window, got: ${badge180Text}`,
      );
      await page.click('#leaderboard-card .leader-range-pills .range-btn[data-range="last_7d"]');
      await page.waitForSelector("#leaderboard-card .leader-range-pills .range-btn.active[data-range='last_7d']");
      const badgeCount = await page.locator(".model-speed-badge").count();
      assert.ok(badgeCount > 0, "Expected model speed badges in Models view");
      await assertNoHorizontalOverflow(page, "models (light)");

      // 3. Requests view: default E2E mode, live recent speed, strict Decode mode switch, bucket/preset KPI linkage
      await page.click("#nav-requests");
      await page.waitForSelector("#view-requests:not(.hidden)");
      await page.waitForSelector(".req-kpi-card");
      await page.waitForSelector(".req-table tbody tr");
      await assertNoHorizontalOverflow(page, "requests (light)");

      // Default speed mode is E2E; hero card renders live recent speed cleanly without truncation
      await page.waitForSelector('#req-mode-e2e.active[aria-checked="true"]');
      const initialRowCount = await page.locator(".req-table tbody tr").count();
      assert.equal(initialRowCount, 50, "Expected initial page of 50 request rows");
      const heroLiveText = await page.locator(".req-kpi-card.kpi-hero .req-kpi-live").textContent();
      assert.ok(heroLiveText && heroLiveText.includes("/s"), `Expected live recent speed in hero card, got: ${heroLiveText}`);

      // Verify buffered tool-call row (idx=1) in E2E mode: exact native duration without ≈, — for TTFT
      const bufferedE2eCheck = await page.evaluate(() => {
        const row = document.querySelectorAll(".req-table tbody tr")[1];
        if (!row) return null;
        const speedEl = row.querySelector(".req-e2e-rate-col .req-speed-val");
        const duration = row.querySelector(".req-duration-col");
        return {
          speedText: speedEl?.textContent || "",
          ttftText: (row.querySelector(".req-ttft-col")?.textContent || "").trim(),
          latText: (duration?.textContent || "").trim(),
          latHasApprox: !!duration?.querySelector(".req-approx"),
        };
      });
      assert.ok(bufferedE2eCheck, "Expected buffered tool-call row at index 1");
      assert.ok(bufferedE2eCheck.speedText.includes("190"), `Expected native E2E speed ~190 tok/s, got ${bufferedE2eCheck.speedText}`);
      assert.equal(bufferedE2eCheck.speedText.includes("≈"), false, "Native-timed E2E row must not carry ≈");
      assert.equal(bufferedE2eCheck.ttftText, "—", "Pure buffered tool-call row should show — for TTFT");
      assert.equal(bufferedE2eCheck.latHasApprox, false, "Exact native duration must NOT show ≈");
      assert.ok(bufferedE2eCheck.latText.includes("17.3s"), `Expected exact duration 17.3s, got ${bufferedE2eCheck.latText}`);

      // Switch to Stream Decode mode: buffered tool-call row (idx=1) MUST show "—" (zero E2E leakage!)
      await page.click("#req-mode-decode");
      await page.waitForSelector('#req-mode-decode.active[aria-checked="true"]');
      await page.waitForFunction(() => {
        const row = document.querySelectorAll(".req-table tbody tr")[1];
        return row && (row.querySelector(".req-output-rate-col")?.textContent || "").trim() === "—";
      });
      // Switch to Claude in Decode mode -> shows 1-click "Switch to End-to-End" hint bar and recovers smoothly
      await page.click('.share-seg-btn[data-req-scope="claude"]');
      await page.waitForSelector(".req-mode-hint-bar [data-req-switch-e2e]");
      await page.click(".req-mode-hint-bar [data-req-switch-e2e]");
      await page.waitForSelector('#req-mode-e2e.active[aria-checked="true"]');
      await page.click("#req-scope-all");
      await page.waitForFunction(() => document.querySelectorAll(".req-table tbody tr").length === 50);

      // Load more via keyset cursor
      await page.click(".req-page-btn");
      await page.waitForFunction(
        () => document.querySelectorAll(".req-table tbody tr").length === 75,
      );

      // Click a trend chart column to drill down by bucket_key -> verifies BOTH rows AND top-left KPI update!
      const totalReqsBeforeBucket = await page.locator(".req-kpi-card.kpi-wide .req-wide-val").first().textContent();
      await page.locator(".req-chart-hit").first().click();
      await page.waitForSelector(".req-bucket-chip");
      await page.waitForSelector(".req-kpi-card.kpi-hero .req-kpi-slice-tag");
      const totalReqsInBucket = await page.locator(".req-kpi-card.kpi-wide .req-wide-val").first().textContent();
      assert.notEqual(totalReqsInBucket, totalReqsBeforeBucket, "Expected bucket drilldown to update KPI request count");
      const bucketRows = await page.locator(".req-table tbody tr").count();
      assert.ok(bucketRows > 0 && bucketRows < 75, `Expected bucket filter to narrow rows (got ${bucketRows})`);
      await page.click(".req-bucket-chip");
      await page.waitForFunction(() => !document.querySelector(".req-bucket-chip"));
      await page.waitForFunction(() => !document.querySelector(".req-kpi-card.kpi-hero .req-kpi-slice-tag"));

      // Click anomaly preset (slow_ttft) and verify BOTH rows AND KPI narrow, then reset to all
      await page.click('.req-chip-btn[data-req-preset="slow_ttft"]');
      await page.waitForFunction(
        () => document.querySelectorAll(".req-table tbody tr").length === 15,
      );
      await page.waitForSelector(".req-kpi-card.kpi-hero .req-kpi-slice-tag");
      const slowReqsKpi = await page.locator(".req-kpi-card.kpi-wide .req-wide-val").first().textContent();
      assert.equal(slowReqsKpi?.trim(), "15", "Expected preset filter to update KPI count to 15");
      await page.click('.req-chip-btn[data-req-preset="all"]');
      await page.waitForFunction(
        () => document.querySelectorAll(".req-table tbody tr").length === 50,
      );

      // Switch to Models speed breakdown table & back to Logs
      await page.click('.req-mini-seg-btn[data-req-subtab="models"]');
      await page.waitForSelector(".req-table tbody tr");
      await page.click('.req-mini-seg-btn[data-req-subtab="logs"]');

      // Switch CLI scope pill (claude) & range (7d)
      await page.click('.share-seg-btn[data-req-scope="claude"]');
      await page.click('#req-range-7d');
      await page.waitForSelector(".req-table tbody tr");
      await page.click('#req-scope-all');
      await page.click('#req-range-24h');

      // 4. Share Studio renders canvas (30D, 90D, 180D) + crisp bottom-left GitHub logo & URL
      await page.click("#nav-share");
      await page.waitForSelector("#view-share:not(.hidden)");
      await page.waitForFunction(() => {
        const c = document.getElementById("share-canvas");
        return c && c.width > 0 && c.height > 0;
      });
      await page.click("#share-range-180d");
      await page.waitForSelector('#share-range-180d.active[aria-checked="true"]');
      const share180Audit = await page.evaluate(() => {
        const c = document.getElementById("share-canvas");
        const ctx = c.getContext("2d");
        // Verify 26-week 180D model + export PNG works in both light & dark themes
        const pngLight = window.VibeBarShareCard.exportPngDataUrl({
          report: {
            today: "2026-12-09",
            days_scanned: 189,
            daily: [],
            models_30d: [],
            models_90d: [],
            models_180d: [],
          },
          scope: "all",
          range: "180d",
          theme: "alabaster",
          lang: "zh",
        });
        const model180 = window.VibeBarShareCard.buildShareModel(
          { today: "2026-12-09", daily: [] },
          "all",
          "180d",
        );
        // Sample pixels inside bottom-left GitHub footer pill (logical x=74..280, y=545..561 -> 2x)
        const img = ctx.getImageData(148, 1090, 400, 32).data;
        let darkInkPixels = 0;
        for (let i = 0; i < img.length; i += 4) {
          const lum = 0.2126 * img[i] + 0.7152 * img[i + 1] + 0.0722 * img[i + 2];
          if (lum < 110) darkInkPixels++;
        }
        return {
          cols: model180.cols,
          pngOk: pngLight.startsWith("data:image/png;base64,") && pngLight.length > 5000,
          darkInkPixels,
        };
      });
      assert.equal(share180Audit.cols, 26, "Expected 180D share heatmap to span 26 ISO weeks");
      assert.equal(share180Audit.pngOk, true, "Expected 180D share card PNG export to succeed");
      assert.ok(
        share180Audit.darkInkPixels > 120,
        `Expected high-contrast GitHub logo + URL pixels in bottom-left footer (got ${share180Audit.darkInkPixels})`,
      );
      await assertNoHorizontalOverflow(page, "share 180d (light)");

      // Compact min-window (720x440) zero-clipping guard across Share, Overview & Models
      await page.setViewportSize({ width: 720, height: 440 });
      await page.waitForTimeout(80);
      const shareRailClipped = await page.evaluate(() => {
        const rail = document.querySelector(".share-rail");
        const railRect = rail.getBoundingClientRect();
        // `#share-scope-seg` intentionally scrolls horizontally across 13 sources when narrow,
        // while the scope container itself and every range / theme / copy / save control must stay unclipped.
        const items = [
          document.querySelector("#share-scope-seg"),
          ...document.querySelectorAll(
            "#share-range-seg button:not(.hidden), #share-theme-toggle button:not(.hidden), .share-actions-right button:not(.hidden)",
          ),
        ].filter(Boolean);
        return items
          .filter((el) => el.getBoundingClientRect().right > railRect.right + 1.5)
          .map((el) => el.id || el.textContent?.trim());
      });
      assert.deepEqual(
        shareRailClipped,
        [],
        `Share rail clipped buttons at 720x440: ${shareRailClipped.join(", ")}`,
      );
      await page.click("#nav-overview");
      await page.waitForSelector("#view-overview:not(.hidden)");
      const overviewRangeClipped = await page.evaluate(() => {
        const card = document.querySelector("#analytics-card");
        const cardRect = card.getBoundingClientRect();
        return Array.from(card.querySelectorAll(".range-btn"))
          .filter((el) => el.getBoundingClientRect().right > cardRect.right + 1.5)
          .map((el) => el.dataset.range);
      });
      assert.deepEqual(
        overviewRangeClipped,
        [],
        `Overview range pills clipped at 720x440: ${overviewRangeClipped.join(", ")}`,
      );
      await page.setViewportSize({ width: 984, height: 584 });
      await page.waitForTimeout(60);

      // 5. Settings 3-tab navigation + Dark theme + provider visibility toggle
      await page.click("#nav-settings");
      await page.waitForSelector("#view-settings:not(.hidden)");
      await page.click("#tab-settings-menubar");
      await page.waitForSelector("#settings-panel-menubar:not(.hidden)");
      await page.click("#tab-settings-clis");
      await page.waitForSelector("#settings-panel-clis:not(.hidden)");
      await page.click("#tab-settings-general");
      await page.waitForSelector("#settings-panel-general:not(.hidden)");

      // Switch to Dark Theme and verify Requests SVG bars adapt via CSS variables (not hardcoded black)
      await page.click("#btn-theme-dark");
      await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
      await page.click("#nav-requests");
      await page.waitForSelector("#view-requests:not(.hidden)");
      const barFills = await page.$$eval(".req-chart-bar", (els) =>
        els.map((el) => el.getAttribute("fill") || ""),
      );
      assert.ok(barFills.length > 0, "Expected trend chart bars in dark mode");
      assert.ok(
        barFills.every((f) => f !== "#141518" && f !== "#e5e7eb"),
        `Found hardcoded light-mode SVG bar fills in dark mode: ${barFills.join(", ")}`,
      );
      await assertNoHorizontalOverflow(page, "requests (dark)");

      // Toggle hiding a provider (codebuddy) from Settings -> CLIs & Updates and verify sidebar syncs
      await page.click("#nav-settings");
      await page.click("#tab-settings-clis");
      await page.click('#provider-vis-chips [data-vis-provider="codebuddy"]');
      await page.waitForSelector("#prov-codebuddy.hidden", { state: "hidden" });

      // Switch language to English and confirm UI stays error-free
      await page.click("#tab-settings-general");
      await page.click('#language-segmented [data-lang="en"]');
      await page.waitForFunction(() => document.getElementById("nav-requests-label")?.textContent === "Requests");

      assert.deepEqual(errors, [], `Runtime errors detected:\n${errors.join("\n")}`);
    } finally {
      await context.close();
    }
  });

  it("shows default global 3 CLIs with add-more affordance and closed-loop install onboarding", async () => {
    const { context, page, errors } = await openPage(
      "index.html",
      { width: 984, height: 584 },
      {
        hiddenProviders: ["grok", "kimi", "minimax", "codebuddy", "qoder", "trae", "commandcode", "workbuddy", "doubaowork", "dsh"],
        missingProviders: ["antigravity", "grok", "kimi", "minimax", "codebuddy", "qoder", "trae", "commandcode", "workbuddy", "doubaowork", "dsh"],
        activeProvider: "antigravity",
        language: "zh",
      },
    );
    try {
      await page.waitForSelector("#view-overview:not(.hidden)");

      // 1. Only Antigravity, Codex, Claude Code are visible in the sidebar
      const visibleProviders = await page.$$eval(
        "#provider-pills .provider-nav-item:not(.hidden)",
        (els) => els.map((el) => el.dataset.provider),
      );
      assert.deepEqual(visibleProviders, ["antigravity", "codex", "claude"]);
      assert.equal(await page.textContent("#btn-manage-providers"), "+10 更多");
      await page.waitForSelector("#btn-add-more-providers:not(.hidden)");
      assert.equal(
        await page.locator("#sidebar-add-more-icons .sidebar-add-more-icon").count(),
        4,
      );

      // 2. Overview missing-CLI card: copy command, open official install page, re-check feedback
      await page.waitForSelector("#btn-inline-install");
      await page.waitForSelector("#btn-inline-recheck");
      await page.waitForSelector("#btn-inline-settings");
      const cmdText = await page.locator("#gauge-card .install-cmd-btn").getAttribute("data-copy-cmd");
      assert.ok(
        cmdText && cmdText.includes("antigravity.google/cli/install"),
        `Expected official agy install command, got: ${cmdText}`,
      );
      await page.click("#gauge-card .install-cmd-btn");
      await page.waitForSelector("#gauge-card .install-cmd-btn.copied");

      await page.click("#btn-inline-install");
      const installCalls1 = await page.evaluate(() =>
        window.__VIBEBAR_E2E_LOG__.filter((e) => e.cmd === "open_provider_install_page"),
      );
      assert.deepEqual(installCalls1[installCalls1.length - 1]?.args, {
        provider: "antigravity",
        lang: "zh",
      });

      // Re-check while still uninstalled shows calm "暂未检测到" feedback
      await page.click("#btn-inline-recheck");
      await page.waitForFunction(
        () => document.getElementById("btn-inline-recheck")?.textContent?.trim() === "暂未检测到",
      );
      await assertNoHorizontalOverflow(page, "missing-cli overview (zh)");

      // 3. Models view missing-CLI card also offers Install Guide + Re-check + Settings link
      await page.click("#nav-models");
      await page.waitForSelector("#btn-models-install");
      await page.click("#btn-models-install");
      const installCalls2 = await page.evaluate(() =>
        window.__VIBEBAR_E2E_LOG__.filter((e) => e.cmd === "open_provider_install_page"),
      );
      assert.equal(installCalls2.length, 2);

      // Click tertiary "Already installed? Set CLI path" -> opens Settings -> CLIs -> CLI Paths expanded
      await page.click("#btn-models-settings");
      await page.waitForSelector("#settings-panel-clis:not(.hidden)");
      const pathsOpen = await page.$eval("#cli-paths-disclosure", (el) => el.open);
      assert.equal(pathsOpen, true, "Expected CLI Paths disclosure to expand");
      await page.waitForSelector("#cli-install-agy:not(.hidden)");
      await page.waitForSelector("#cli-install-codex.hidden", { state: "hidden" });
      await page.click("#cli-install-agy");
      const installCalls3 = await page.evaluate(() =>
        window.__VIBEBAR_E2E_LOG__.filter((e) => e.cmd === "open_provider_install_page"),
      );
      assert.equal(installCalls3.length, 3);

      // 4. Add-more flow from sidebar -> enables Kimi on demand
      await page.click("#prov-antigravity");
      await page.waitForSelector("#view-models:not(.hidden)");
      await page.click("#btn-add-more-providers");
      await page.waitForSelector("#settings-panel-clis:not(.hidden)");
      await page.click('#provider-vis-chips [data-vis-provider="kimi"]');
      await page.waitForSelector("#prov-kimi:not(.hidden)");
      assert.equal(await page.textContent("#btn-manage-providers"), "+9 更多");

      // 5. Simulate installing Antigravity CLI, return to Overview, click Re-check -> live quota gauge!
      await page.click("#prov-antigravity");
      await page.click("#nav-overview");
      await page.waitForSelector("#view-overview:not(.hidden)");
      await page.waitForSelector("#btn-inline-recheck");
      await page.evaluate(() => window.__VIBEBAR_E2E_INSTALL_PROVIDER__("antigravity"));
      await page.click("#btn-inline-recheck");
      await page.waitForFunction(
        () => (document.querySelector(".gauge-num")?.textContent || "").includes("78"),
      );

      // 6. Switch to Kimi (missing) in compact viewport & English to verify no overflow
      await page.click("#nav-settings");
      await page.click("#tab-settings-general");
      await page.click('#language-segmented [data-lang="en"]');
      await page.click("#prov-kimi");
      await page.setViewportSize({ width: 720, height: 440 });
      await page.waitForSelector("#btn-inline-install");
      assert.equal(
        (await page.textContent("#btn-inline-install")).trim(),
        "Install Guide",
      );
      await assertNoHorizontalOverflow(page, "missing-cli compact (en)");

      assert.deepEqual(errors, [], `Onboarding E2E errors:\n${errors.join("\n")}`);
    } finally {
      await context.close();
    }
  });

  it("renders tray hover preview card cleanly without errors", async () => {
    const { context, page, errors } = await openPage("hover.html", { width: 320, height: 340 });
    try {
      await page.waitForFunction(
        () => document.getElementById("hp-today-tok-val")?.textContent?.includes("1.16M"),
      );
      assert.equal(await page.textContent("#hp-cache-hit-val"), "89.1%");
      assert.deepEqual(errors, [], `Hover preview errors:\n${errors.join("\n")}`);
    } finally {
      await context.close();
    }
  });

  it("renders desktop alert toast cleanly without errors", async () => {
    const { context, page, errors } = await openPage("toast.html", { width: 380, height: 112 });
    try {
      await page.waitForFunction(
        () => (document.getElementById("dt-pct")?.textContent || "").includes("8.0%"),
      );
      assert.deepEqual(errors, [], `Alert toast errors:\n${errors.join("\n")}`);
    } finally {
      await context.close();
    }
  });

  it("saves shorter auto-refresh presets and shows the selected cadence in settings and status", async () => {
    const { context, page, errors } = await openPage("index.html");
    try {
      await page.click("#nav-settings");
      const policy = page.locator("#opt-refresh-policy");
      assert.equal(await policy.inputValue(), "random:balanced");

      for (const [value, label, help, status] of [
        ["random:rapid", "高频 · 2–5m", "2–5m 随机刷新，空闲放缓至 12m", "随机刷新（高频）· 约 2 分钟后"],
        ["random:quick", "快速 · 5–10m", "5–10m 随机刷新，空闲放缓至 24m", "随机刷新（快速）· 约 5 分钟后"],
        ...[2, 5, 10].map((m) => [
          `fixed:${m}`,
          `每 ${m} 分钟`,
          `每 ${m} 分钟固定刷新`,
          `固定刷新（每 ${m} 分钟）· 约 ${m} 分钟后`,
        ]),
      ]) {
        await policy.selectOption({ label });
        await page.waitForFunction(
          (expected) => document.querySelector("#status-text").textContent === expected,
          status,
        );
        assert.equal(await policy.inputValue(), value);
        assert.equal(await page.textContent("#help-refresh"), help);
        const saved = await page.evaluate(() =>
          window.__VIBEBAR_E2E_LOG__.filter((e) => e.cmd === "update_settings").at(-1).args.settings,
        );
        const [mode, preset] = value.split(":");
        assert.equal(saved.refresh_mode, mode);
        if (mode === "fixed") assert.equal(saved.refresh_interval_minutes, Number(preset));
        else assert.equal(saved.random_refresh_tier, preset);
      }

      await page.click('#language-segmented [data-lang="en"]');
      await policy.selectOption({ label: "Rapid · 2–5m" });
      assert.equal(await page.textContent("#help-refresh"), "2–5m smart jitter · slows to 12m when idle");
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("offers a manual download for an extracted Linux AppImage", async () => {
    const { context, page, errors } = await openPage("index.html", undefined, {
      platform: "Linux x86_64",
      updateStatus: {
        current_version: "0.1.16", status: "available",
        available_version: "0.1.17", can_auto_install: false,
      },
    });
    try {
      await page.click("#nav-settings");
      await page.click("#tab-settings-clis");
      await page.waitForSelector("#btn-open-release");
      assert.equal(await page.isVisible("#btn-install-update"), false);
      assert.match(await page.textContent("#update-status-text"), /0\.1\.17.*Release/);
      await page.click("#btn-open-release");
      const calls = await page.evaluate(() => window.__VIBEBAR_E2E_LOG__.map((event) => event.cmd));
      assert.ok(calls.includes("open_release_page"));
      assert.ok(!calls.includes("download_and_install_update"));
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("keeps Linux accessible when the panel disappears and restores the tray preference", async () => {
    const { context, page, errors } = await openPage("index.html", undefined, {
      platform: "Linux x86_64", trayAvailable: false, trayOnly: true,
    });
    try {
      await page.click("#nav-settings");
      const toggle = page.locator("#opt-hide-dock-icon");
      assert.equal(await toggle.isDisabled(), true);
      assert.equal(await toggle.isChecked(), false);
      assert.match(await page.textContent("#sub-hide-dock-icon"), /未检测到系统托盘/);
      assert.equal(await page.getAttribute("#btn-hide", "title"), "最小化窗口");
      assert.equal(await page.isVisible("#btn-minimize"), true);
      await page.click("#tab-settings-menubar");
      assert.equal(await page.textContent("#lbl-tab-menubar"), "系统托盘");
      assert.equal(await page.textContent("#lbl-tray-preview"), "托盘摘要");
      assert.match(await page.textContent("#help-tray-display"), /最小化到任务栏/);
      await page.evaluate(() => window.__VIBEBAR_E2E_SET_TRAY__(true));
      await page.waitForSelector("#btn-minimize.hidden", { state: "hidden" });
      assert.equal(await toggle.isEnabled(), true);
      assert.equal(await toggle.isChecked(), true);
      assert.equal(await page.getAttribute("#btn-hide", "title"), "收起到托盘");
      await page.click("#tab-settings-general");
      await page.click('#language-segmented [data-lang="en"]');
      await page.waitForFunction(() => document.querySelector("#lbl-tab-menubar").textContent === "System Tray");
      const screenshots = process.env.VIBEBAR_SCREENSHOT_DIR;
      await page.click("#tab-settings-menubar");
      if (screenshots) {
        await page.screenshot({ path: path.join(screenshots, "linux-tray.png"), animations: "disabled" });
      }
      await page.click("#tab-settings-general");
      await page.evaluate(() => window.__VIBEBAR_E2E_SET_TRAY__(false));
      await page.waitForSelector("#btn-minimize:not(.hidden)");
      assert.equal(await toggle.isDisabled(), true);
      assert.match(await page.textContent("#sub-hide-dock-icon"), /No system tray/);
      assert.equal(await page.getAttribute("#btn-hide", "title"), "Minimize window");
      if (screenshots) {
        await page.screenshot({ path: path.join(screenshots, "linux-no-tray.png"), animations: "disabled" });
      }
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("supports custom topbar minimize/hide controls and Hide Dock/Taskbar toggle", async () => {
    const { context, page, errors } = await openPage("index.html");
    try {
      await page.waitForSelector("#btn-minimize:not(.hidden)");
      await page.waitForSelector("#btn-hide:not(.hidden)");

      // Startup reveal passes initial: true so autostart can stay quiet in tray
      const initialReveal = await page.evaluate(() =>
        window.__VIBEBAR_E2E_LOG__.find((e) => e.cmd === "show_main_window"),
      );
      assert.equal(initialReveal?.args?.initial, true);

      // Clicking custom topbar Minimize and Close-to-tray invokes their IPC commands
      await page.click("#btn-minimize");
      await page.click("#btn-hide");
      const winCalls = await page.evaluate(() =>
        window.__VIBEBAR_E2E_LOG__
          .filter((e) => e.cmd === "minimize_window" || e.cmd === "hide_window")
          .map((e) => e.cmd),
      );
      assert.deepEqual(winCalls, ["minimize_window", "hide_window"]);

      // Opening General Settings exposes the optional Hide Dock/Taskbar switch (default off)
      await page.click("#nav-settings");
      await page.waitForSelector("#opt-hide-dock-icon");
      assert.equal(await page.isChecked("#opt-hide-dock-icon"), false);

      // Enabling Hide Dock/Taskbar persists hide_dock_icon=true and hides #btn-minimize
      await page.click('label[for="opt-hide-dock-icon"]');
      await page.waitForFunction(() => document.getElementById("opt-hide-dock-icon")?.checked === true);
      await page.waitForSelector("#btn-minimize.hidden", { state: "hidden" });
      const lastUpdate = await page.evaluate(() => {
        const updates = window.__VIBEBAR_E2E_LOG__.filter((e) => e.cmd === "update_settings");
        return updates[updates.length - 1]?.args?.settings?.hide_dock_icon;
      });
      assert.equal(lastUpdate, true);

      // Disabling it restores #btn-minimize
      await page.click('label[for="opt-hide-dock-icon"]');
      await page.waitForFunction(() => document.getElementById("opt-hide-dock-icon")?.checked === false);
      await page.waitForSelector("#btn-minimize:not(.hidden)");

      assert.deepEqual(errors, [], `Window controls E2E errors:\n${errors.join("\n")}`);
    } finally {
      await context.close();
    }
  });

  it("clearly marks stale cached Codex quota with last successful sync time across dashboard and hover preview", async () => {
    const twoHoursAgoIso = new Date(Date.now() - 2 * 3_600_000).toISOString();
    const { context, page, errors } = await openPage(
      "index.html",
      { width: 984, height: 584 },
      {
        activeProvider: "codex",
        language: "zh",
        staleProviders: {
          codex: {
            detected_path: null,
            last_error:
              "Official `codex` CLI not found. Install Codex CLI or set the binary path in Settings.",
            fetched_at: twoHoursAgoIso,
          },
        },
      },
    );
    try {
      await page.waitForSelector("#gauge-stale-badge");
      assert.equal((await page.textContent("#gauge-stale-badge")).trim(), "旧数据");

      // Hero KPI badge shows 旧数据 instead of misleading 充足/OK
      const heroStaleBadge = await page.textContent("#inline-kpis .kpi-badge.stale");
      assert.equal(heroStaleBadge.trim(), "旧数据");

      // Gauge footer shows stale marker and last successful sync time
      const gaugeFootText = (await page.textContent("#gauge-stale-foot")).trim();
      assert.ok(gaugeFootText.includes("旧数据"), `expected 旧数据 in gauge foot: ${gaugeFootText}`);
      assert.ok(gaugeFootText.includes("上次成功"), `expected 上次成功 in gauge foot: ${gaugeFootText}`);

      // Sidebar shows warn dot, stale subtitle, and retains old percentage
      assert.equal(
        await page.$eval("#prov-dot-codex", (el) => el.classList.contains("warn")),
        true,
      );
      assert.equal((await page.textContent("#prov-sub-codex")).trim(), "旧数据");
      assert.equal((await page.textContent("#prov-pct-codex")).trim(), "80%");

      // Status bar shows 旧数据, 上次成功, and 同步失败
      const statusRight = (await page.textContent("#updated-time")).trim();
      assert.ok(statusRight.includes("旧数据"), `expected 旧数据 in statusbar: ${statusRight}`);
      assert.ok(statusRight.includes("上次成功"), `expected 上次成功 in statusbar: ${statusRight}`);
      assert.ok(statusRight.includes("同步失败"), `expected 同步失败 in statusbar: ${statusRight}`);
      assert.equal(
        await page.$eval("#updated-time", (el) => el.classList.contains("is-stale")),
        true,
      );

      // Error banner is visible with retry button
      await page.waitForSelector("#error-banner:not(.hidden)");
      assert.ok((await page.textContent("#error-text")).includes("Official `codex` CLI not found"));

      // Models view also surfaces stale badge and stale notice bar
      await page.click('.nav-pill[data-view="models"]');
      await page.waitForSelector("#pools-card .pools-stale-bar");
      const poolsStaleText = (await page.textContent("#pools-card .pools-stale-bar")).trim();
      assert.ok(poolsStaleText.includes("旧数据") && poolsStaleText.includes("上次成功"));

      await assertNoHorizontalOverflow(page, "stale-codex (zh)");
      assert.deepEqual(errors, [], `Stale Codex E2E errors:\n${errors.join("\n")}`);
    } finally {
      await context.close();
    }

    // Restarted state (cached quota on disk, CLI missing, before manual refresh sets last_error)
    const missingCachedRun = await openPage(
      "index.html",
      { width: 984, height: 584 },
      {
        activeProvider: "codex",
        language: "en",
        staleProviders: {
          codex: {
            detected_path: null,
            last_error: null,
            fetched_at: twoHoursAgoIso,
          },
        },
      },
    );
    try {
      await missingCachedRun.page.waitForSelector("#gauge-stale-badge");
      assert.equal(
        (await missingCachedRun.page.textContent("#gauge-stale-badge")).trim(),
        "Stale",
      );
      const enFoot = (await missingCachedRun.page.textContent("#gauge-stale-foot")).trim();
      assert.ok(enFoot.includes("Stale") && enFoot.includes("Last synced"), `unexpected EN foot: ${enFoot}`);
      const enStatus = (await missingCachedRun.page.textContent("#updated-time")).trim();
      assert.ok(
        enStatus.includes("Stale") &&
          enStatus.includes("Last synced") &&
          enStatus.includes("CLI not found"),
        `unexpected EN statusbar: ${enStatus}`,
      );
      await assertNoHorizontalOverflow(missingCachedRun.page, "stale-codex-missing (en)");
      assert.deepEqual(
        missingCachedRun.errors,
        [],
        `Stale Codex missing-CLI E2E errors:\n${missingCachedRun.errors.join("\n")}`,
      );
    } finally {
      await missingCachedRun.context.close();
    }

    // Hover preview card flags stale cached quota both on restarted missing-CLI (`stale: true, error_hint: null`)
    // AND on stale entries inside `#hp-others` (e.g. Antigravity active while Codex failed).
    const hoverRun = await openPage(
      "hover.html",
      { width: 320, height: 340 },
      {
        language: "zh",
        hoverStale: true,
        hoverErrorHint: null,
        hoverFetchedAt: twoHoursAgoIso,
        hoverOtherProviders: [
          { provider: "codex", name: "Codex", remaining_percent: 80, status_tag: null, stale: true },
          { provider: "claude", name: "Claude Code", remaining_percent: 64, status_tag: null, stale: false },
        ],
      },
    );
    try {
      await hoverRun.page.waitForFunction(() =>
        (document.getElementById("hp-updated-text")?.textContent || "").includes("旧数据"),
      );
      assert.equal(
        await hoverRun.page.$eval("#hp-updated", (el) => el.classList.contains("is-error")),
        true,
      );
      const staleOtherCount = await hoverRun.page.$$eval(
        "#hp-others .hp-other-pill.is-stale .hp-other-stale-tag",
        (els) => els.map((e) => e.textContent.trim()),
      );
      assert.deepEqual(staleOtherCount, ["旧数据"]);
      assert.deepEqual(hoverRun.errors, [], `Hover stale E2E errors:\n${hoverRun.errors.join("\n")}`);
    } finally {
      await hoverRun.context.close();
    }

    // Bug 1 + Bug 5 regression: stale relative timestamps update live as time advances (not frozen at 刚刚),
    // and user-dismissed error banners stay hidden across background AutoSweep refreshing transitions.
    const fiveSecsAgoIso = new Date(Date.now() - 5_000).toISOString();
    const codexMissingErr =
      "Official `codex` CLI not found. Install Codex CLI or set the binary path in Settings.";
    const liveTimeRun = await openPage(
      "index.html",
      { width: 984, height: 584 },
      {
        activeProvider: "codex",
        language: "zh",
        staleProviders: {
          codex: {
            detected_path: null,
            last_error: codexMissingErr,
            fetched_at: fiveSecsAgoIso,
          },
        },
      },
    );
    try {
      await liveTimeRun.page.waitForSelector("#gauge-stale-foot");
      assert.ok((await liveTimeRun.page.textContent("#gauge-stale-foot")).includes("刚刚"));

      // Dismiss the error banner, then simulate a background AutoSweep cycle
      // (`refreshing: true, last_error: null` -> `refreshing: false, last_error: same error`).
      await liveTimeRun.page.waitForSelector("#error-banner:not(.hidden)");
      await liveTimeRun.page.click("#btn-error-dismiss");
      await liveTimeRun.page.waitForSelector("#error-banner.hidden", { state: "hidden" });

      await liveTimeRun.page.evaluate((errMsg) => {
        // Advance clock by +2h so relative timestamps must transition from 刚刚 -> 2h 前
        const realNow = Date.now.bind(Date);
        Date.now = () => realNow() + 2 * 3_600_000;
        window.__VIBEBAR_E2E_EMIT_PROVIDER_PATCH__("codex", {
          refreshing: true,
          last_error: null,
        });
        window.__VIBEBAR_E2E_EMIT_PROVIDER_PATCH__("codex", {
          refreshing: false,
          last_error: errMsg,
        });
      }, codexMissingErr);

      const updatedStatus = (await liveTimeRun.page.textContent("#updated-time")).trim();
      const updatedGaugeFoot = (await liveTimeRun.page.textContent("#gauge-stale-foot")).trim();
      assert.ok(updatedStatus.includes("2h 前"), `expected statusbar to update to 2h 前: ${updatedStatus}`);
      assert.ok(
        updatedGaugeFoot.includes("2h 前") && !updatedGaugeFoot.includes("刚刚"),
        `expected gauge stale foot to update live (not frozen at 刚刚): ${updatedGaugeFoot}`,
      );
      assert.equal(
        await liveTimeRun.page.$eval("#error-banner", (el) => el.classList.contains("hidden")),
        true,
        "dismissed error banner must stay hidden across background sweep refresh transitions",
      );

      // Switching to Models view also shows live updated relative time
      await liveTimeRun.page.click('.nav-pill[data-view="models"]');
      await liveTimeRun.page.waitForSelector("#pools-card .pools-stale-bar");
      const updatedPoolsBar = (await liveTimeRun.page.textContent("#pools-card .pools-stale-bar")).trim();
      assert.ok(updatedPoolsBar.includes("2h 前"), `expected pools stale bar to show 2h 前: ${updatedPoolsBar}`);
      assert.deepEqual(liveTimeRun.errors, [], `Live stale time & dismiss E2E errors:\n${liveTimeRun.errors.join("\n")}`);
    } finally {
      await liveTimeRun.context.close();
    }

    // Bug 4 regression: non-window cached mode (e.g. MiniMax API Balance) also shows stale markings on Gauge & Models cards.
    const balanceStaleRun = await openPage(
      "index.html",
      { width: 984, height: 584 },
      {
        activeProvider: "minimax",
        language: "zh",
        staleProviders: {
          minimax: {
            detected_path: null,
            last_error: "Official `mmx` CLI not found.",
            fetched_at: twoHoursAgoIso,
            plan: "API Balance · ¥42.80",
            groups: [],
          },
        },
      },
    );
    try {
      await balanceStaleRun.page.waitForSelector("#gauge-stale-badge");
      assert.equal(
        await balanceStaleRun.page.$eval("#gauge-card", (el) => el.classList.contains("is-stale")),
        true,
      );
      assert.equal((await balanceStaleRun.page.textContent("#gauge-stale-badge")).trim(), "旧数据");
      assert.ok((await balanceStaleRun.page.textContent("#gauge-stale-foot")).includes("上次成功"));
      await balanceStaleRun.page.click('.nav-pill[data-view="models"]');
      await balanceStaleRun.page.waitForSelector("#pools-card .pools-stale-bar");
      assert.ok((await balanceStaleRun.page.textContent("#pools-card .pools-stale-bar")).includes("旧数据"));
      await assertNoHorizontalOverflow(balanceStaleRun.page, "stale-api-balance (zh)");
      assert.deepEqual(balanceStaleRun.errors, [], `Stale balance mode E2E errors:\n${balanceStaleRun.errors.join("\n")}`);
    } finally {
      await balanceStaleRun.context.close();
    }
  });

  it("shows separate DeepSeek Harness wallets and keeps offline usage when signed out", async () => {
    for (const dshSignedOut of [false, true]) {
      const { context, page, errors } = await openPage(
        "index.html", { width: 984, height: 584 },
        { activeProvider: "dsh", language: "zh", dshSignedOut },
      );
      try {
        await page.waitForSelector("#view-overview:not(.hidden)");
        const gauge = await page.innerText("#gauge-card");
        const kpis = await page.innerText("#inline-kpis");
        if (dshSignedOut) {
          assert.match(gauge, /登录平台账号/);
          assert.doesNotMatch(gauge, /¥|赠金余额/);
          assert.match(kpis, /本地会话/);
        } else {
          assert.match(gauge, /¥42\.18 · \$0\.00/);
          assert.match(gauge, /赠金余额 · ¥7\.50/);
          assert.match(kpis, /充值余额/);
          assert.match(kpis, /¥7\.50/);
          assert.doesNotMatch(kpis, /5小时|周额度|无限制/);
          assert.equal(await page.locator("#prov-bar-dsh").evaluate((el) => el.style.width), "0%");
          await assertNoHorizontalOverflow(page, "DSH wallets");
          await page.click('.nav-pill[data-view="models"]');
          await page.waitForSelector("#pools-card .gauge-balance-amount");
          assert.match(await page.innerText("#pools-card"), /赠金余额 · ¥7\.50/);
          await page.click("#nav-overview");
        }
        await page.click('.scope-link-btn[data-scope="all"]');
        await page.click('.source-pill[data-src="dsh"]');
        await page.waitForSelector('.source-pill[data-src="dsh"].active');
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    }
  });

  it("distinguishes an empty Harness account from a failed lookup or signed-out state", async () => {
    const options = { activeProvider: "dsh", language: "zh", dshBalance: { recharge: [], bonus: [] } };
    const { context, page, errors } = await openPage("index.html", { width: 1220, height: 740 }, options);
    try {
      await page.waitForSelector("#view-overview:not(.hidden)");
      assert.match(await page.innerText("#gauge-card"), /暂无钱包/);
      assert.match(await page.innerText("#inline-kpis"), /暂无钱包/);
      assert.equal(await page.locator("#gauge-stale-badge, #inline-kpis .critical").count(), 0);
      assert.doesNotMatch(await page.innerText("#gauge-card"), /登录平台账号|¥|\$/);
      assert.equal(await page.textContent('[data-share-scope="dsh"] .share-seg-label'), "DSH");
      assert.equal(await page.textContent('[data-req-scope="dsh"] .share-seg-label'), "DSH");
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
    const tray = await openPage("hover.html", { width: 320, height: 304 }, { ...options, hoverDsh: true });
    try {
      assert.equal(await tray.page.innerText("#hp-primary-val"), "暂无钱包");
      assert.deepEqual(tray.errors, []);
    } finally {
      await tray.context.close();
    }
  });

  it("matches Harness decimal, sub-cent, exponent and debt display rules", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 984, height: 584 }, {
      activeProvider: "dsh", language: "en",
      dshBalance: {
        recharge: [{ currency: "CNY", balance: "1.9999999999999999" }],
        bonus: [{ currency: "USD", balance: "0.00999999" }],
      },
    });
    try {
      await page.waitForSelector("#gauge-card .gauge-balance-amount");
      assert.match(await page.innerText("#gauge-card"), /¥1\.99/);
      assert.match(await page.innerText("#gauge-card"), /Bonus · <\$0\.01/);
      const result = await page.evaluate(() =>
        ["0E-16", "1e-16", ".02", "1.999e1", "23.4567890000000000", "-.00001", "-1.005"]
          .map((balance) => window.formatWallets([{ balance, currency: "CNY" }]))
      );
      assert.deepEqual(result, ["¥0.00", "<¥0.01", "¥0.02", "¥19.99", "¥23.45", "-¥0.01", "-¥1.01"]);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("keeps WorkBuddy independent of CodeBuddy and guides users without desktop logs", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 984, height: 584 }, {
      language: "zh", activeProvider: "doubaowork", missingProviders: ["doubaowork"],
    });
    try {
      await page.waitForSelector("#btn-inline-install");
      assert.match(await page.innerText("#gauge-card"), /未检测到豆包工作本地数据/);
      assert.ok(await page.evaluate(() => {
        const item = document.querySelector("#prov-doubaowork").getBoundingClientRect();
        const list = document.querySelector("#provider-pills").getBoundingClientRect();
        return item.top >= list.top - 1 && item.bottom <= list.bottom + 1;
      }), "the selected desktop source should be visible on first render");
      assert.equal(await page.locator("#gauge-card [data-copy-cmd]").count(), 0);
      assert.equal(await page.isVisible("#btn-inline-settings"), false);
      await page.click("#btn-inline-install");
      const install = await page.evaluate(() => window.__VIBEBAR_E2E_LOG__.find(e => e.cmd === "open_provider_install_page"));
      assert.equal(install.args.provider, "doubaowork");
      await page.click("#prov-workbuddy");
      await page.waitForFunction(() => document.querySelector("#gauge-card").innerText.includes("workbuddy.db"));
      await page.click("#nav-settings");
      await page.click("#tab-settings-clis");
      await page.click('[data-vis-provider="codebuddy"]');
      await page.waitForSelector("#prov-codebuddy.hidden", { state: "hidden" });
      assert.equal(await page.isVisible("#prov-workbuddy"), true);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("marks a stale Harness balance and renders both wallets in the tray preview", async () => {
    const cached = await openPage("index.html", { width: 984, height: 584 }, {
      activeProvider: "dsh", language: "en",
      staleProviders: { dsh: { last_error: "Balance unavailable", fetched_at: "2026-01-01T00:00:00Z" } },
    });
    try {
      await cached.page.waitForSelector("#gauge-stale-badge");
      assert.match(await cached.page.innerText("#gauge-card"), /Bonus · ¥7\.50/);
      assert.deepEqual(cached.errors, []);
    } finally {
      await cached.context.close();
    }
    const tray = await openPage("hover.html", { width: 320, height: 304 }, {
      hoverDsh: true, language: "zh",
    });
    try {
      assert.match(await tray.page.innerText("#hp-primary-val"), /¥42\.18/);
      assert.match(await tray.page.innerText("#hp-metrics"), /赠金.*¥7\.50/);
      assert.deepEqual(tray.errors, []);
    } finally {
      await tray.context.close();
    }
  });

  it("renders offline CLI and desktop token analytics across all views", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 984, height: 640 }, { language: "en" });
    try {
      await page.waitForSelector("#view-overview:not(.hidden)");

      await page.click('.scope-link-btn[data-scope="current"]');
      // 1. Verify each new local-only CLI renders provider-specific Local Token Analytics & session count
      const cases = [
        { pid: "qoder", descMatch: "qoder-cn", sessions: "4" },
        { pid: "trae", descMatch: "trae/cli", sessions: "3" },
        { pid: "workbuddy", descMatch: "workbuddy.db", sessions: "8", tokens: "89.6K" },
        { pid: "doubaowork", descMatch: "Input tokens only", sessions: "6", tokens: "9.0K" },
        { pid: "commandcode", descMatch: "commandcode", sessions: "2" },
      ];
      for (const c of cases) {
        await page.click(`#prov-${c.pid}`);
        await page.waitForFunction(
          (match) => (document.getElementById("gauge-card")?.textContent || "").includes(match),
          c.descMatch,
        );
        if (c.tokens) {
          await page.waitForFunction(
            total => document.querySelector(".chart-hero-total")?.textContent === total, c.tokens,
          );
          assert.doesNotMatch(await page.getAttribute("#btn-refresh", "title"), /quota/i);
          assert.equal(await page.locator("#inline-kpis .kpi-val").nth(1).textContent(), "28");
        }
        const kpiText = await page.textContent("#inline-kpis");
        assert.ok(
          kpiText && kpiText.includes(c.sessions),
          `Expected ${c.pid} KPI sessions (${c.sessions}) in hero KPIs, got: ${kpiText}`,
        );
        await assertNoHorizontalOverflow(page, `overview (${c.pid})`);
      }

      // 2. Check per-source totals in the All view
      await page.click('.scope-link-btn[data-scope="all"]');
      await page.waitForSelector('.source-pill[data-src="qoder"]');
      await page.waitForSelector('.source-pill[data-src="trae"]');
      await page.waitForSelector('.source-pill[data-src="commandcode"]');
      for (const pid of ["workbuddy", "doubaowork"]) {
        await page.click(`.source-pill[data-src="${pid}"]`);
        await page.waitForSelector(`.source-pill[data-src="${pid}"].active`);
        assert.doesNotMatch(await page.getAttribute(`.source-pill[data-src="${pid}"]`, "title"), /: 0 /);
      }
      await page.click('.source-pill[data-src="qoder"]');
      await page.waitForSelector('.source-pill[data-src="qoder"].active');

      // 3. Share Studio scope pills work for the local providers without overflow or runtime errors
      await page.click("#nav-share");
      await page.waitForSelector("#view-share:not(.hidden)");
      for (const pid of ["qoder", "trae", "commandcode", "workbuddy", "doubaowork", "dsh"]) {
        await page.click(`#share-scope-seg [data-share-scope="${pid}"]`);
        await page.waitForSelector(`#share-scope-seg [data-share-scope="${pid}"].active`);
      }
      await assertNoHorizontalOverflow(page, "share (13 providers)");

      // 4. Requests view scope pills work for the local providers without overflow
      await page.click("#nav-requests");
      await page.waitForSelector("#view-requests:not(.hidden)");
      for (const pid of ["qoder", "trae", "commandcode", "workbuddy", "doubaowork", "dsh"]) {
        await page.click(`#req-scope-seg [data-req-scope="${pid}"]`);
        await page.waitForSelector(`#req-scope-seg [data-req-scope="${pid}"].active`);
      }
      await assertNoHorizontalOverflow(page, "requests (13 providers)");

      // 5. Settings -> CLIs & Updates lists 13/13 visible providers and persists custom CLI paths
      await page.click("#nav-settings");
      await page.click("#tab-settings-clis");
      await page.waitForSelector("#settings-panel-clis:not(.hidden)");
      assert.equal(await page.textContent("#badge-visible-count"), "13/13");
      await page.evaluate(() => {
        const d = document.getElementById("cli-paths-disclosure");
        if (d) d.open = true;
      });
      await page.fill("#opt-qoder-path", "/opt/bin/qodercli");
      await page.fill("#opt-trae-path", "/opt/bin/traecli");
      await page.fill("#opt-dsh-path", "/opt/bin/dsh");
      await page.fill("#opt-commandcode-path", "/opt/bin/command-code");
      await page.click("#btn-save-paths");
      const lastSaved = await page.evaluate(() => {
        const updates = window.__VIBEBAR_E2E_LOG__.filter((e) => e.cmd === "update_settings");
        return updates[updates.length - 1]?.args?.settings || {};
      });
      assert.equal(lastSaved.custom_qoder_path, "/opt/bin/qodercli");
      assert.equal(lastSaved.custom_trae_path, "/opt/bin/traecli");
      assert.equal(lastSaved.custom_dsh_path, "/opt/bin/dsh");
      assert.equal(lastSaved.custom_commandcode_path, "/opt/bin/command-code");

      assert.deepEqual(errors, [], `New local-token providers E2E errors:\n${errors.join("\n")}`);
    } finally {
      await context.close();
    }
  });

  it("renders uninstalled TRAE without duplicate CLI text and keeps hero KPIs consistent", async () => {
    const { context, page, errors } = await openPage(
      "index.html",
      { width: 984, height: 640 },
      {
        activeProvider: "trae",
        missingProviders: ["trae"],
        hiddenProviders: [],
        language: "zh",
      },
    );
    try {
      await page.waitForSelector("#view-overview:not(.hidden)");
      const zhTitle = (await page.textContent("#gauge-card .gauge-state-title"))?.trim();
      assert.equal(zhTitle, "未检测到 TRAE CLI");
      const kpiText = (await page.textContent("#inline-kpis")) || "";
      assert.ok(
        !kpiText.includes("本地会话"),
        `Uninstalled TRAE with no snapshot must not show Local Sessions KPI, got: ${kpiText}`,
      );

      // Switch to English and confirm "TRAE CLI not found" (never "TRAE CLI CLI not found")
      await page.click("#nav-settings");
      await page.click("#tab-settings-general");
      await page.click('#language-segmented [data-lang="en"]');
      await page.click("#prov-trae");
      await page.click("#nav-overview");
      await page.waitForSelector("#view-overview:not(.hidden)");
      const enTitle = (await page.textContent("#gauge-card .gauge-state-title"))?.trim();
      assert.equal(enTitle, "TRAE CLI not found");

      assert.deepEqual(errors, [], `Uninstalled TRAE E2E errors:\n${errors.join("\n")}`);
    } finally {
      await context.close();
    }
  });

  it("loads all providers at startup and keeps the source filter independent of provider quotas", async () => {
    const { context, page, errors } = await openPage("index.html", { width: 720, height: 440 }, {
      activeProvider: "antigravity",
      hiddenProviders: [],
    });
    try {
      await page.waitForSelector('.scope-link-btn[data-scope="all"].active');
      await page.waitForSelector('.source-pill[data-src="codex"]');
      await page.waitForFunction(() => window.tokenUsageCalls?.some(([cmd]) => cmd === "get_local_token_usage"));
      const calls = await page.evaluate(() => window.tokenUsageCalls);
      assert.deepEqual(calls.slice(0, 2), [["get_cached_token_usage", "all"], ["get_local_token_usage", "all"]]);
      await page.click('.source-pill[data-src="codex"]');
      await page.click("#prov-claude");
      await page.waitForSelector('.source-pill[data-src="codex"].active');
      await page.click('.scope-link-btn[data-scope="current"]');
      await page.waitForFunction(() => window.tokenUsageCalls.some(([cmd, provider]) =>
        cmd === "get_local_token_usage" && provider === "claude"));
      await page.waitForSelector('.scope-link-btn[data-scope="current"].active');
      assert.equal(await page.locator('.source-pill[data-src="codex"]').count(), 0);
      await assertNoHorizontalOverflow(page, "token scope selection");
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });

  it("guides users on >30D CLI session retention only when older data is absent and CLI is capped", async () => {
    const { context, page, errors } = await openPage(
      "index.html",
      { width: 984, height: 650 },
      {
        activeProvider: "claude",
        emptyOlderThan30dProviders: ["claude", "codex"],
        hiddenProviders: [],
        language: "zh",
      },
    );
    try {
      await page.waitForSelector("#view-overview:not(.hidden)");
      await page.click('.scope-link-btn[data-scope="current"]');
      // Switch Overview to 180D on Claude (0 tokens >30D + default 30d cap -> shows inline hint!)
      await page.click('#analytics-card .range-btn[data-range="last_180d"]');
      await page.waitForSelector("#analytics-card .analytics-retention-bar");
      const claudeHint = (await page.textContent("#analytics-card .analytics-retention-bar")) || "";
      assert.ok(
        claudeHint.includes("Claude Code") && claudeHint.includes("30"),
        `Expected Claude 30d retention hint in Overview 180D, got: ${claudeHint}`,
      );
      await assertNoHorizontalOverflow(page, "overview 180d retention hint");

      // Switch to Codex 180D (also 0 tokens >30D, but Codex has NO 30d auto-delete -> zero false banner!)
      await page.click("#prov-codex");
      await page.waitForTimeout(80);
      assert.equal(
        await page.locator("#analytics-card .analytics-retention-bar").count(),
        0,
        "Codex must never show a false 30d session cleanup warning",
      );

      // Switch back to Claude, check Models Detail 180D shows leader retention bar
      await page.click("#prov-claude");
      await page.click("#nav-models");
      await page.waitForSelector("#leaderboard-card .leader-retention-bar");

      // Check Share Studio 180D on Claude shows share retention bar OUTSIDE <canvas>
      await page.click("#nav-share");
      await page.waitForSelector("#view-share:not(.hidden)");
      await page.click('.share-seg-btn[data-share-scope="claude"]');
      await page.click("#share-range-180d");
      await page.waitForSelector("#share-retention-bar:not(.hidden)");

      // Open pure read-only guide modal from the Share banner
      await page.click("#share-retention-bar [data-open-retention-guide]");
      await page.waitForSelector("#retention-guide-modal:not(.hidden)");
      const modalText = (await page.textContent("#retention-guide-modal")) || "";
      assert.ok(modalText.includes("cleanupPeriodDays"), "Modal must show cleanupPeriodDays snippet");
      assert.ok(modalText.includes("~/.claude/settings.json"), "Modal must show Claude settings path");
      assert.ok(
        modalText.includes("codebuddy config set -g cleanupPeriodDays 180"),
        "Modal must show CodeBuddy CLI command",
      );

      // Click Reveal File -> invokes allowlisted pure read-only IPC `open_cli_retention_settings`
      await page.click('#retention-guide-modal [data-retention-open="claude"]');
      await page.waitForFunction(() =>
        window.__VIBEBAR_E2E_LOG__.some(
          (e) => e.cmd === "open_cli_retention_settings" && e.args?.cliId === "claude",
        ),
      );

      // Verify compact 720x440 modal layout has zero horizontal overflow
      await page.setViewportSize({ width: 720, height: 440 });
      await page.waitForTimeout(60);
      await assertNoHorizontalOverflow(page, "retention modal 720x440");

      // ESC closes modal cleanly (does not leave current view!)
      await page.keyboard.press("Escape");
      await page.waitForSelector("#retention-guide-modal", { state: "hidden" });
      await page.waitForSelector("#view-share:not(.hidden)");

      // Dismiss Claude banner -> hides across views, while Settings permanent entry still opens guide!
      await page.click("#share-retention-bar [data-dismiss-retention]");
      await page.waitForSelector("#share-retention-bar", { state: "hidden" });

      await page.click("#nav-settings");
      await page.click("#tab-settings-clis");
      await page.waitForSelector("#settings-retention-group");
      const badgeText = (await page.textContent("#badge-cli-retention"))?.trim() || "";
      assert.ok(badgeText.includes("30"), `Expected Settings retention badge, got: ${badgeText}`);
      await page.click("#btn-open-retention-guide");
      await page.waitForSelector("#retention-guide-modal:not(.hidden)");
      await page.click("#btn-retention-close");
      await page.waitForSelector("#retention-guide-modal", { state: "hidden" });

      assert.deepEqual(errors, [], `Retention guidance E2E errors:\n${errors.join("\n")}`);
    } finally {
      await context.close();
    }
  });
});
