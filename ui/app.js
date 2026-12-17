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
    "qoder",
    "trae",
    "commandcode",
    "workbuddy",
    "doubaowork",
    "dsh",
  ];
  const LOCAL_TOKEN_PROVIDERS = new Set([
    "codebuddy",
    "qoder",
    "trae",
    "commandcode",
    "workbuddy",
    "doubaowork",
  ]);
  const QUOTA_TRAY_PROVIDERS = [
    "antigravity",
    "codex",
    "claude",
    "grok",
    "kimi",
    "minimax",
  ];
  const SETTINGS_TABS = ["general", "menubar", "clis"];

  // Monochrome template icons matching macOS native menu bar (`tray_render.rs`)
  const TRAY_PREVIEW_ICONS = {
    vibebar: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true"><path d="M5.6 17.8a8.5 8.5 0 1 1 12.8 0" stroke="currentColor" stroke-width="3.2" stroke-linecap="butt"/><circle cx="12" cy="12" r="2.7" fill="currentColor"/></svg>`,
    antigravity: `<svg viewBox="-1 -1 26 26" width="15" height="15" aria-hidden="true"><path d="M21.751 22.607c1.34 1.005 3.35.335 1.508-1.508C17.73 15.74 18.904 1 12.037 1 5.17 1 6.342 15.74.815 21.1c-2.01 2.009.167 2.511 1.507 1.506 5.192-3.517 4.857-9.714 9.715-9.714 4.857 0 4.522 6.197 9.714 9.715z" fill="currentColor"/></svg>`,
    codex: `<svg viewBox="1.6 1.6 20.8 20.8" width="15" height="15" aria-hidden="true"><path d="M9.064 3.344a4.578 4.578 0 012.285-.312c1 .115 1.891.54 2.673 1.275.01.01.024.017.037.021a.09.09 0 00.043 0 4.55 4.55 0 013.046.275l.047.022.116.057a4.581 4.581 0 012.188 2.399c.209.51.313 1.041.315 1.595a4.24 4.24 0 01-.134 1.223.123.123 0 00.03.115c.594.607.988 1.33 1.183 2.17.289 1.425-.007 2.71-.887 3.854l-.136.166a4.548 4.548 0 01-2.201 1.388.123.123 0 00-.081.076c-.191.551-.383 1.023-.74 1.494-.9 1.187-2.222 1.846-3.711 1.838-1.187-.006-2.239-.44-3.157-1.302a.107.107 0 00-.105-.024c-.388.125-.78.143-1.204.138a4.441 4.441 0 01-1.945-.466 4.544 4.544 0 01-1.61-1.335c-.152-.202-.303-.392-.414-.617a5.81 5.81 0 01-.37-.961 4.582 4.582 0 01-.014-2.298.124.124 0 00.006-.056.085.085 0 00-.027-.048 4.467 4.467 0 01-1.034-1.651 3.896 3.896 0 01-.251-1.192 5.189 5.189 0 01.141-1.6c.337-1.112.982-1.985 1.933-2.618.212-.141.413-.251.601-.33.215-.089.43-.164.646-.227a.098.098 0 00.065-.066 4.51 4.51 0 01.829-1.615 4.535 4.535 0 011.837-1.388zm3.482 10.565a.637.637 0 000 1.272h3.636a.637.637 0 100-1.272h-3.636zM8.462 9.23a.637.637 0 00-1.106.631l1.272 2.224-1.266 2.136a.636.636 0 101.095.649l1.454-2.455a.636.636 0 00.005-.64L8.462 9.23z" fill="currentColor" fill-rule="evenodd"/></svg>`,
    claude: `<svg viewBox="-0.8 -0.8 25.6 25.6" width="15" height="15" aria-hidden="true"><path d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z" fill="currentColor" fill-rule="nonzero"/></svg>`,
    grok: `<svg viewBox="-1 -1 26 26" width="15" height="15" aria-hidden="true"><path d="M9.27 15.29l7.978-5.897c.391-.29.95-.177 1.137.272.98 2.369.542 5.215-1.41 7.169-1.951 1.954-4.667 2.382-7.149 1.406l-2.711 1.257c3.889 2.661 8.611 2.003 11.562-.953 2.341-2.344 3.066-5.539 2.388-8.42l.006.007c-.983-4.232.242-5.924 2.75-9.383.06-.082.12-.164.179-.248l-3.301 3.305v-.01L9.267 15.292M7.623 16.723c-2.792-2.67-2.31-6.801.071-9.184 1.761-1.763 4.647-2.483 7.166-1.425l2.705-1.25a7.808 7.808 0 00-1.829-1A8.975 8.975 0 005.984 5.83c-2.533 2.536-3.33 6.436-1.962 9.764 1.022 2.487-.653 4.246-2.34 6.022-.599.63-1.199 1.259-1.682 1.925l7.62-6.815" fill="currentColor" fill-rule="evenodd"/></svg>`,
    kimi: `<svg viewBox="-1 -2.5 26 26" width="15" height="15" aria-hidden="true"><path d="M21.846 0a1.923 1.923 0 110 3.846H20.15a.226.226 0 01-.227-.226V1.923C19.923.861 20.784 0 21.846 0z" fill="currentColor"/><path d="M11.065 11.199l7.257-7.2c.137-.136.06-.41-.116-.41H14.3a.164.164 0 00-.117.051l-7.82 7.756c-.122.12-.302.013-.302-.179V3.82c0-.127-.083-.23-.185-.23H3.186c-.103 0-.186.103-.186.23V19.77c0 .128.083.23.186.23h2.69c.103 0 .186-.102.186-.23v-3.25c0-.069.025-.135.069-.178l2.424-2.406a.158.158 0 01.205-.023l6.484 4.772a7.677 7.677 0 003.453 1.283c.108.012.2-.095.2-.23v-3.06c0-.117-.07-.212-.164-.227a5.028 5.028 0 01-2.027-.807l-5.613-4.064c-.117-.078-.132-.279-.028-.381z" fill="currentColor"/></svg>`,
    minimax: `<svg viewBox="-0.8 -0.8 25.6 25.6" width="15" height="15" aria-hidden="true"><path d="M16.278 2c1.156 0 2.093.927 2.093 2.07v12.501a.74.74 0 00.744.709.74.74 0 00.743-.709V9.099a2.06 2.06 0 012.071-2.049A2.06 2.06 0 0124 9.1v6.561a.649.649 0 01-.652.645.649.649 0 01-.653-.645V9.1a.762.762 0 00-.766-.758.762.762 0 00-.766.758v7.472a2.037 2.037 0 01-2.048 2.026 2.037 2.037 0 01-2.048-2.026v-12.5a.785.785 0 00-.788-.753.785.785 0 00-.789.752l-.001 15.904A2.037 2.037 0 0113.441 22a2.037 2.037 0 01-2.048-2.026V18.04c0-.356.292-.645.652-.645.36 0 .652.289.652.645v1.934c0 .263.142.506.372.638.23.131.514.131.744 0a.734.734 0 00.372-.638V4.07c0-1.143.937-2.07 2.093-2.07zm-5.674 0c1.156 0 2.093.927 2.093 2.07v11.523a.648.648 0 01-.652.645.648.648 0 01-.652-.645V4.07a.785.785 0 00-.789-.78.785.785 0 00-.789.78v14.013a2.06 2.06 0 01-2.07 2.048 2.06 2.06 0 01-2.071-2.048V9.1a.762.762 0 00-.766-.758.762.762 0 00-.766.758v3.8a2.06 2.06 0 01-2.071 2.049A2.06 2.06 0 010 12.9v-1.378c0-.357.292-.646.652-.646.36 0 .653.29.653.646V12.9c0 .418.343.757.766.757s.766-.339.766-.757V9.099a2.06 2.06 0 012.07-2.048 2.06 2.06 0 012.071 2.048v8.984c0 .419.343.758.767.758.423 0 .766-.339.766-.758V4.07c0-1.143.937-2.07 2.093-2.07z" fill="currentColor" fill-rule="nonzero"/></svg>`,
  };

  const IS_WINDOWS =
    typeof navigator !== "undefined" &&
    /Win/i.test(navigator.platform || navigator.userAgent || "");
  const IS_MAC =
    typeof navigator !== "undefined" &&
    /Mac/i.test(navigator.platform || navigator.userAgent || "");
  const IS_LINUX =
    typeof navigator !== "undefined" &&
    /Linux/i.test(navigator.platform || navigator.userAgent || "");

  function trayOnly(view) {
    return view?.tray_available !== false && !!view?.settings?.hide_dock_icon;
  }

  const PROVIDER_META = {
    antigravity: {
      id: "antigravity",
      name: "Antigravity",
      shortName: "Agy",
      cliName: "agy",
      iconSrc: "./icons/antigravity-color.svg",
      engineBadge: "Official agy CLI",
      engineBadgeZh: "官方 agy CLI",
      poolsBadge: "Local PTY",
      poolsBadgeZh: "本地 PTY",
      logHint: "~/.gemini",
      installCmd: "curl -fsSL https://antigravity.google/cli/install.sh | bash",
      installCmdWin: "irm https://antigravity.google/cli/install.ps1 | iex",
      loginCmd: "agy",
      customPathKey: "custom_agy_path",
      inputId: "opt-agy-path",
      dotId: "cli-dot-agy",
      statusId: "cli-status-agy",
      installBtnId: "cli-install-agy",
    },
    codex: {
      id: "codex",
      name: "Codex",
      shortName: "Codex",
      cliName: "codex",
      iconSrc: "./icons/codex-color.svg",
      engineBadge: "Codex app-server",
      engineBadgeZh: "Codex 官方协议",
      poolsBadge: "JSON-RPC",
      poolsBadgeZh: "JSON-RPC",
      logHint: "~/.codex/sessions",
      installCmd: "npm i -g @openai/codex",
      installCmdWin: "npm i -g @openai/codex",
      loginCmd: "codex login",
      customPathKey: "custom_codex_path",
      inputId: "opt-codex-path",
      dotId: "cli-dot-codex",
      statusId: "cli-status-codex",
      installBtnId: "cli-install-codex",
    },
    claude: {
      id: "claude",
      name: "Claude Code",
      shortName: "Claude",
      cliName: "claude",
      iconSrc: "./icons/claude-color.svg",
      engineBadge: "Official claude CLI",
      engineBadgeZh: "官方 claude CLI",
      poolsBadge: "Official CLI",
      poolsBadgeZh: "官方 CLI",
      logHint: "~/.claude/projects",
      installCmd: "curl -fsSL https://claude.ai/install.sh | bash",
      installCmdWin: "irm https://claude.ai/install.ps1 | iex",
      loginCmd: "claude auth login",
      customPathKey: "custom_claude_path",
      inputId: "opt-claude-path",
      dotId: "cli-dot-claude",
      statusId: "cli-status-claude",
      installBtnId: "cli-install-claude",
    },
    grok: {
      id: "grok",
      name: "Grok",
      shortName: "Grok",
      cliName: "grok",
      iconSrc: "./icons/grok-color.svg",
      engineBadge: "Grok Build ACP",
      engineBadgeZh: "Grok 官方协议",
      poolsBadge: "JSON-RPC",
      poolsBadgeZh: "JSON-RPC",
      logHint: "~/.grok/sessions",
      installCmd: "curl -fsSL https://x.ai/cli/install.sh | bash",
      installCmdWin: "irm https://x.ai/cli/install.ps1 | iex",
      loginCmd: "grok login",
      customPathKey: "custom_grok_path",
      inputId: "opt-grok-path",
      dotId: "cli-dot-grok",
      statusId: "cli-status-grok",
      installBtnId: "cli-install-grok",
    },
    kimi: {
      id: "kimi",
      name: "Kimi Code",
      shortName: "Kimi",
      cliName: "kimi",
      iconSrc: "./icons/kimi-color.svg",
      engineBadge: "Official kimi CLI",
      engineBadgeZh: "官方 kimi CLI",
      poolsBadge: "Local PTY",
      poolsBadgeZh: "本地 PTY",
      logHint: "~/.kimi-code/sessions",
      installCmd: "curl -fsSL https://code.kimi.com/kimi-code/install.sh | bash",
      installCmdWin: "irm https://code.kimi.com/kimi-code/install.ps1 | iex",
      loginCmd: "kimi",
      loginHintEn:
        "Kimi Code CLI is detected, but not signed in yet. Run `kimi` in your terminal, enter `/login`, then re-check:",
      loginHintZh:
        "已检测到 Kimi Code CLI，但当前未登录账号。请先在终端运行 `kimi` 后输入 `/login` 完成登录，再点击重新检查：",
      customPathKey: "custom_kimi_path",
      inputId: "opt-kimi-path",
      dotId: "cli-dot-kimi",
      statusId: "cli-status-kimi",
      installBtnId: "cli-install-kimi",
    },
    minimax: {
      id: "minimax",
      name: "MiniMax",
      shortName: "MMX",
      cliName: "mmx",
      iconSrc: "./icons/minimax-color.svg",
      engineBadge: "Official mmx CLI",
      engineBadgeZh: "官方 mmx CLI",
      poolsBadge: "CLI JSON",
      poolsBadgeZh: "CLI JSON",
      logHint: "~/.minimax",
      installCmd: "npm i -g mmx-cli",
      installCmdWin: "npm i -g mmx-cli",
      loginCmd: "mmx auth login",
      customPathKey: "custom_minimax_path",
      inputId: "opt-minimax-path",
      dotId: "cli-dot-minimax",
      statusId: "cli-status-minimax",
      installBtnId: "cli-install-minimax",
    },
    codebuddy: {
      id: "codebuddy",
      name: "CodeBuddy",
      shortName: "Buddy",
      cliName: "codebuddy",
      iconSrc: "./icons/codebuddy-color.svg",
      engineBadge: "Official codebuddy CLI",
      engineBadgeZh: "官方 codebuddy CLI",
      poolsBadge: "Local Logs",
      poolsBadgeZh: "本地日志",
      logHint: "~/.codebuddy/projects",
      installCmd: "npm i -g @tencent-ai/codebuddy-code",
      installCmdWin: "npm i -g @tencent-ai/codebuddy-code",
      loginCmd: "codebuddy",
      localOnlyDescEn:
        "Tracked purely offline from ~/.codebuddy/projects (aligned with `/cost`) — input, output & cache breakdown on the right.",
      localOnlyDescZh:
        "纯离线解析 ~/.codebuddy/projects 会话日志（对齐 `/cost` 口径），按天与模型汇总输入、输出及缓存用量。",
      localOnlySubEn: "Offline logs · /cost",
      localOnlySubZh: "本地日志 · 对齐 /cost",
      customPathKey: "custom_codebuddy_path",
      inputId: "opt-codebuddy-path",
      dotId: "cli-dot-codebuddy",
      statusId: "cli-status-codebuddy",
      installBtnId: "cli-install-codebuddy",
    },
    qoder: {
      id: "qoder",
      name: "Qoder",
      shortName: "Qoder",
      cliName: "qodercli",
      iconSrc: "./icons/qoder-color.svg",
      engineBadge: "Official Qoder CLI",
      engineBadgeZh: "官方 Qoder CLI",
      poolsBadge: "Local Logs",
      poolsBadgeZh: "本地日志",
      logHint: "~/.qoder-cn/projects · ~/.qoder/projects",
      installCmd: "curl -fsSL https://qoder.com/install | bash",
      installCmdWin: "irm https://qoder.com/install.ps1 | iex",
      loginCmd: "qodercli",
      localOnlyDescEn:
        "Tracked purely offline from ~/.qoder-cn/projects & ~/.qoder/projects (Qoder CN + Global). Reads exact usage when exposed (BYOK / EXPOSE_TOKEN_USAGE) and estimates by content length (cache 0%) when managed models scrub token fields.",
      localOnlyDescZh:
        "纯离线解析 ~/.qoder-cn/projects 与 ~/.qoder/projects 会话日志（兼容 Qoder CN 与国际版）。BYOK 或开启用量暴露时读取精确值，官方托管模型隐藏字段时按内容长度估算（缓存记为 0%）。",
      localOnlySubEn: "Offline logs · Qoder CN & Global",
      localOnlySubZh: "本地日志 · 兼容 Qoder CN",
      customPathKey: "custom_qoder_path",
      inputId: "opt-qoder-path",
      dotId: "cli-dot-qoder",
      statusId: "cli-status-qoder",
      installBtnId: "cli-install-qoder",
    },
    trae: {
      id: "trae",
      name: "TRAE",
      shortName: "TRAE",
      cliName: "traecli",
      iconSrc: "./icons/trae-color.svg",
      engineBadge: "Official traecli",
      engineBadgeZh: "官方 traecli",
      poolsBadge: "Local Logs",
      poolsBadgeZh: "本地日志",
      logHint: "~/.trae/cli/sessions",
      installCmd: "curl -fsSL https://lf-cdn.trae.com.cn/obj/trae-com-cn/trae-cli/install_v2.sh | sh",
      installCmdWin: "irm https://lf-cdn.trae.com.cn/obj/trae-com-cn/trae-cli/install_v2.ps1 | iex",
      loginCmd: "traecli",
      localOnlyDescEn:
        "Tracked purely offline from ~/.trae/cli/sessions ($TRAECLI_HOME) — input, output, reasoning & cache breakdown on the right.",
      localOnlyDescZh:
        "纯离线解析 ~/.trae/cli/sessions（$TRAECLI_HOME）会话日志，按天与模型汇总输入、输出、思考及缓存用量。",
      localOnlySubEn: "Offline logs · traecli",
      localOnlySubZh: "本地日志 · traecli",
      customPathKey: "custom_trae_path",
      inputId: "opt-trae-path",
      dotId: "cli-dot-trae",
      statusId: "cli-status-trae",
      installBtnId: "cli-install-trae",
    },
    dsh: {
      id: "dsh",
      name: "DeepSeek Harness",
      shortName: "DSH",
      cliName: "dsh",
      iconSrc: "./icons/dsh-color.svg",
      engineBadge: "Official dsh CLI",
      engineBadgeZh: "官方 dsh CLI",
      poolsBadge: "API Balance",
      poolsBadgeZh: "按量余额",
      logHint: "~/.dsh/sessions",
      installCmd: "npm i -g @deepseek-ai/dsh",
      installCmdWin: "npm i -g @deepseek-ai/dsh",
      loginCmd: "dsh web",
      localOnlyDescEn: "Local usage is available. Sign in to a DeepSeek account in Harness to see its balance. An API key alone does not expose a wallet.",
      localOnlyDescZh: "可查看本地用量。请在 DeepSeek Harness 中登录平台账号后刷新余额。仅配置 API Key 时无法查询钱包。",
      localOnlySubEn: "Local sessions · Sign in for balance",
      localOnlySubZh: "本地会话 · 登录后可查余额",
      customPathKey: "custom_dsh_path",
      inputId: "opt-dsh-path",
      dotId: "cli-dot-dsh",
      statusId: "cli-status-dsh",
      installBtnId: "cli-install-dsh",
    },
    commandcode: {
      id: "commandcode",
      name: "Command Code",
      shortName: "CmdCode",
      cliName: "command-code",
      iconSrc: "./icons/commandcode-color.svg",
      engineBadge: "Official Command Code CLI",
      engineBadgeZh: "官方 Command Code CLI",
      poolsBadge: "Local Logs",
      poolsBadgeZh: "本地日志",
      logHint: "~/.commandcode/projects",
      installCmd: "npm i -g command-code@latest",
      installCmdWin: "npm i -g command-code@latest",
      loginCmd: IS_WINDOWS ? "cmdc login" : "cmd login",
      localOnlyDescEn:
        "Tracked purely offline from ~/.commandcode/projects (active branch & fork-deduped) — input, output & cache breakdown on the right.",
      localOnlyDescZh:
        "纯离线解析 ~/.commandcode/projects 会话日志（自动过滤回退分支并跨分叉去重），按天与模型汇总输入、输出及缓存用量。",
      localOnlySubEn: "Offline logs · Command Code",
      localOnlySubZh: "本地日志 · Command Code",
      customPathKey: "custom_commandcode_path",
      inputId: "opt-commandcode-path",
      dotId: "cli-dot-commandcode",
      statusId: "cli-status-commandcode",
      installBtnId: "cli-install-commandcode",
    },
    workbuddy: {
      id: "workbuddy",
      name: "WorkBuddy",
      shortName: "WorkBuddy",
      cliName: "WorkBuddy",
      desktop: true,
      iconSrc: "./icons/workbuddy-color.png",
      engineBadge: "WorkBuddy Desktop",
      engineBadgeZh: "WorkBuddy 桌面端",
      poolsBadge: "Local Logs",
      poolsBadgeZh: "本地日志",
      logHint: "~/.workbuddy/projects · workbuddy.db",
      localOnlyDescEn: "Reads WorkBuddy requests from ~/.workbuddy/projects and fills in missing models from workbuddy.db. Cached input is counted once.",
      localOnlyDescZh: "从 ~/.workbuddy/projects 读取请求，用 workbuddy.db 补全缺失的模型名。缓存命中的输入只计一次。",
      localOnlySubEn: "Offline logs · WorkBuddy",
      localOnlySubZh: "本地日志 · WorkBuddy",
      dotId: "cli-dot-workbuddy",
      statusId: "cli-status-workbuddy",
      installBtnId: "cli-install-workbuddy",
    },
    doubaowork: {
      id: "doubaowork",
      name: "Doubao Work",
      nameZh: "豆包工作",
      shortName: "Doubao",
      cliName: "Doubao Work",
      desktop: true,
      iconSrc: "./icons/doubaowork-color.png",
      engineBadge: "Doubao Work Desktop",
      engineBadgeZh: "豆包工作桌面端",
      poolsBadge: "IndexedDB",
      poolsBadgeZh: "本地数据库",
      logHint: IS_WINDOWS ? "%LOCALAPPDATA%/DoubaoWork/User Data" : "~/Library/Application Support/DoubaoWork",
      localOnlyDescEn: "Input tokens only. Keep VibeBar running during tasks. Doubao Work can delete local records when a task ends.",
      localOnlyDescZh: "只统计输入 Token。请在任务进行时保持 VibeBar 运行，豆包工作可能在任务结束后清除本地记录。",
      localOnlySubEn: "Input only · Doubao Work",
      localOnlySubZh: "仅输入 · 豆包工作",
      dotId: "cli-dot-doubaowork",
      statusId: "cli-status-doubaowork",
      installBtnId: "cli-install-doubaowork",
    },
  };

  const I18N = {
    en: {
      htmlLang: "en",
      navOverview: "Overview",
      navModels: "Models",
      navShare: "Share",
      replay: "Year in review",
      navRequests: "Requests",
      navSettings: "Settings",
      sidebarProviders: "Usage Sources",
      sidebarHiddenBadge: (n) => `+${n} more`,
      sidebarManageTitle: "Add or manage usage sources in Settings",
      sidebarAddMore: "Add more sources",
      hideProviderTitle: (name) => `Hide ${name} from sidebar`,
      settingsVisibleProviders: "Visible Sources",
      hideUninstalledBtn: "Hide Undetected",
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
          : IS_LINUX
            ? "No proxy found in the desktop session environment. Connecting directly."
            : "No OS proxy detected — connects directly (auto-detects macOS/Windows proxy).",
      updateHelpCustom:
        "HTTP/HTTPS/SOCKS5 without credentials. No direct fallback on failure.",
      updateHelpDirect: "Connects directly to GitHub Releases and official pricing pages without a proxy.",
      sidebarWeeklySub: "Weekly left",
      sidebarFiveHourSub: "5H left",
      sidebarUncheckedSub: "Not checked",
      sidebarNotInstalledSub: "Not installed",
      pageTitle: "Your Usage",
      githubTitle: "GitHub · NanmiCoder/VibeBar",
      pinTitle: "Pin on top",
      refreshTitle: (cli) => `Refresh ${cli} quota & rescan local logs`,
      refreshLocal: (name) => `Rescan local ${name} logs`,
      refreshAllLabel: "Refresh All",
      refreshAllTitle: "Refresh detected sources and rescan local logs",
      minimizeTitle: "Minimize window",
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
        qoder: "Local Logs",
        trae: "Local Logs",
        commandcode: "Local Logs",
        workbuddy: "Local Logs",
        doubaowork: "Input only",
        dsh: "Bonus",
      },
      kpiWeekly: "Weekly Pool",
      kpiTokens: (rangeLabel) => `Tokens (${rangeLabel})`,
      kpiLocalSessions: "Local Sessions",
      kpiTurns: (rangeLabel) => `Turns (${rangeLabel})`,
      kpiHealthy: "OK",
      kpiLow: "Low",
      kpiCritical: "Critical",
      kpiStale: "Stale",
      kpiOffline: "Offline",
      noLimitVal: "No limit",
      noFiveHourLimit: "No 5h limit",
      apiBalanceTitle: "API Balance",
      cashBalance: "Cash balance",
      bonusBalance: "Bonus",
      noWallets: "No wallets",
      cliNotFoundDsh: "Install DeepSeek Harness and sign in with a DeepSeek account to check your balance.",
      apiBalanceChip: "Pay-as-you-go",
      apiBalanceBadge: "PayG",
      apiBalanceDesc: "Pay-as-you-go · Offline token analytics on the right",
      retryBtn: "Retry",
      dismissBtn: "Dismiss",
      staleFailedTag: "Sync failed",
      staleCliMissingTag: "CLI not found",
      lastSuccessPrefix: (timeStr) => `Last synced ${timeStr}`,
      staleGaugeFoot: (timeStr) => `Stale · Last synced ${timeStr}`,
      staleMissingCliHint: (cli) =>
        `${cli} CLI not detected — showing cached quota from last successful sync.`,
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
      desktopMissing: (name) => `No local ${name} data found`,
      desktopGuide: (name) => `Open the ${name} desktop app and start a task, then check again. Leave VibeBar running during the task.`,
      srcWorkbuddy: "WorkBuddy",
      srcDoubaowork: "Doubao",
      cliNotFoundAgy:
        "Zero-OAuth: install the official Antigravity CLI and run `agy` to sign in.",
      cliNotFoundGrok:
        "Zero-OAuth: install the official Grok Build CLI and run `grok login` to sign in.",
      cliNotFoundKimi:
        "Zero-OAuth: install the official Kimi Code CLI, run `kimi`, and enter `/login`.",
      cliNotFoundMinimax:
        "Zero-OAuth: install the official MiniMax CLI (`mmx`) and run `mmx auth login`.",
      cliNotFoundCodebuddy:
        "Zero-OAuth: install the official CodeBuddy CLI and run `codebuddy` to sign in.",
      cliNotFoundQoder:
        "Zero-OAuth: install the official Qoder / Qoder CN CLI (`qodercli`) and start a session to track local token usage.",
      cliNotFoundTrae:
        "Zero-OAuth: install the official TRAE CLI (`traecli`) and start a session to track local token usage.",
      cliNotFoundCommandcode:
        "Zero-OAuth: install the official Command Code CLI (`command-code`) and run `cmd login` (or `cmdc login` on Windows, or `/connect` for BYOK).",
      cliNotFoundInstall: (name, loginCmd) =>
        `Zero-OAuth: install the official ${name} CLI and run \`${loginCmd}\` to sign in.`,
      installGuideBtn: "Install Guide",
      installGuideTitle: (name) => `Open the official ${name} installation page`,
      installShortBtn: "Install",
      recheckCliBtn: "Re-check",
      recheckingCliBtn: "Checking…",
      stillNotFoundBtn: "Not found yet",
      setCustomPathLink: "Already installed? Set CLI path",
      copyCmdTitle: (cmd) => `Click to copy: ${cmd}`,
      copiedShort: "Copied",
      openInstallFailed: (e) => `Could not open install page: ${e}`,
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
      obsidianNotInstalledSub: "Install official CLI",
      obsidianDetectedClis: (n) =>
        n === 1 ? "1 source detected" : `${n} sources detected`,
      obsidianReady: "Ready for first check",
      obsidianDetailTitle: "Inspect all model pools",
      obsidianDetailsLink: "Details",
      maskAccountClickHint: "Click to mask or reveal account",
      analyticsTitle: "Token Analytics",
      scopeCurrent: "Current provider",
      scopeAll: "All providers",
      rangeToday: "Today",
      range7d: "7D",
      range30d: "30D",
      range180d: "180D",
      monthsShort: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      srcAll: "All sources",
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
      srcQoder: "Qoder",
      srcTrae: "TRAE",
      srcCommandcode: "CmdCode",
      srcDsh: "DSH",
      sessionsCount: (n) => (n === 1 ? "1 session" : `${n} sessions`),
      chartMetricTotal: "Local Tokens",
      planLocalTokens: "Local Tokens",
      chartMetricBreakdown: "Today Breakdown",
      chartModeBreakdown: "Split",
      chartModeTrend: "Trend",
      chartModeModels: "Models",
      chartCacheHitLabel: "Cache Hit",
      chartTodayChip: (v) => `Today ${v}`,
      chartTodayBarLabel: "Today",
      chartModelsCount: (n) => (n === 1 ? "1 model" : `${n} models`),
      chartModelsEmpty: "No per-model usage data for this range yet.",
      chartEmptyTodayHint: "No tokens used today.",
      chartJumpRangeBtn: (rangeLabel, totalStr, hitStr) =>
        hitStr
          ? `View ${rangeLabel} · ${totalStr} · ${hitStr} hit`
          : `View ${rangeLabel} · ${totalStr}`,
      hoverTotalTokens: "Total",
      cachePillToggleTitle: "Click to view token usage by model",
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
      leaderScope: "Models to show",
      leaderAll: "All models",
      leaderAllNote: "Compare usage and API estimates across vendors",
      leaderAllEmpty: "No local model usage across providers for this period.",
      leaderSort: "Sort models by",
      leaderTokens: "Tokens",
      leaderCost: "API est.",
      leaderVendors: "Pricing vendor",
      leaderBreakdown: "Show estimates by pricing vendor",
      leaderOther: "Unassigned",
      leaderMixed: "Multiple vendors",
      leaderUnits: { usd: "USD", cny: "CNY", mixed: "USD + CNY · sorted by USD", missing: "Unpriced" },
      leaderOrderHint: "Highest first within each currency. Partial estimates use the known amount. Unpriced models come last.",
      leaderPeriod: "Cycle",
      leaderCycles: (n, m) => `Current cycles · ${n} providers · ${m} pools`,
      leaderCycleRule: "Longest known window per pool. Excludes API accounts and expired windows.",
      leaderNoCycle: "No active quota cycle. API usage is available in calendar ranges.",
      leaderPartial: "Partial coverage",
      leaderStale: "Refresh failed. Showing the last successful ranking.",
      leaderError: "Could not load the model ranking. Refresh to retry.",
      leaderboardApiTotal: "Total API est.",
      leaderboardApiScope: "Includes all models in this range and CLI scope.",
      quotaCycleRange: "Quota cycle",
      quotaCycleStart: "Cycle",
      quotaCycleAll: "Cycle details",
      quotaCycleCombined: "Current cycles combined",
      quotaCycleDifferentWindows: "Different windows",
      quotaCycleExcluded: (sources) => `No usable current cycle: ${sources}`,
      quotaCycleBucketCoverage: (included, total) => `${included}/${total} sources in this interval`,
      quotaCycleBucketPartial: (sources) => `Partial interval: ${sources}`,
      quotaCycleGroup: "Model group",
      quotaCycleHours: (n) => `${n}h`,
      quotaCycleDays: (n) => `${n}d`,
      quotaCycleWeek: "Weekly",
      quotaCycleShort: "Short window",
      quotaCycleUnknownWindow: "Window",
      quotaCycleLoad: "Reading local usage for this quota window…",
      quotaCycleUnavailable: "No reliable quota window reported by the CLI.",
      quotaCyclePending: "This quota window has not started.",
      quotaCycleEnded: "Last reported cycle · ended",
      quotaCycleRolling: "Rolling window",
      quotaCycleObserved: "Reported boundaries",
      quotaCycleInferred: "Start inferred from reset time",
      quotaCycleRefresh: "Refresh quota",
      quotaCycleNoLogs: "No local requests in this window.",
      quotaCycleNoHistory: "This window is outside the available request history.",
      quotaCyclePartial: "Only retained request history is included.",
      quotaCycleAccountPartial: "Counting from the last observed account switch.",
      quotaCycleBeforeAccount: "This window ended before the current account was observed.",
      quotaCycleUnassigned: (count) => `${count} requests could not be assigned to a model group`,
      quotaCycleResetAt: (time) => `Next reset ${time}`,
      quotaCycleScope: "Local CLI logs · subscription billing separate",
      quotaCycleOther: "No quota cycle",
      quotaCycleFetchError: "Could not read local cycle usage. Try refreshing.",
      analyticsPriceUnpriced: "Unpriced",
      leaderboardBadge: (range, scope) => `${range} · ${scope} · Offline`,
      leaderboardScopeCompact: (scope) => `${scope} · Offline`,
      leaderboardAllScope: "All CLIs",
      modelSpeed30dNote: "Recent 30D speed",
      fiveHourLabel: "5-Hour Rolling",
      weeklyLabel: "Weekly Limit",
      usedPrefix: (pct) => `Used ${pct}%`,
      modelsCount: (n) => (n === 1 ? "1 model" : `${n} models`),
      settingsTitle: "Settings",
      settingsTabGeneral: "General",
      settingsTabMenubar: "Menu Bar",
      settingsTabMenubarLinux: "System Tray",
      settingsTabClis: "CLIs & Updates",
      settingsGroupAppearance: "Appearance & Refresh",
      settingsGroupAlerts: "Alerts & Privacy",
      settingsGroupTrayQuota: "Quota Display",
      settingsGroupTrayTokens: "Today's Tokens",
      settingsLanguage: "Language",
      langAuto: "System",
      settingsTheme: "Appearance",
      themeSystem: "System",
      themeLight: "Light",
      themeDark: "Dark",
      themeBtnTitleSystem: "Theme: System (click for Light)",
      themeBtnTitleLight: "Theme: Light (click for Dark)",
      themeBtnTitleDark: "Theme: Dark (click for System)",
      settingsRefresh: "Auto-Refresh",
      tierRapid: "Rapid",
      tierQuick: "Quick",
      tierActive: "Active",
      tierBalanced: "Balanced",
      tierRelaxed: "Relaxed",
      refreshGroupRandom: "Smart Jitter (Recommended)",
      refreshGroupFixed: "Fixed Interval",
      refreshGroupManual: "Manual",
      refreshOptRandom: (label, base, isDefault) =>
        `${label} · ${base}${isDefault ? " (Default)" : ""}`,
      refreshOptFixed: (m) => `Every ${m} min`,
      refreshOptManual: "Manual only",
      scopeAllLogs: "All local sources including hidden ones. Cycles require a known window.",
      kimiManual: "Kimi quota refreshes manually.",
      staleAge: "Cached quota · refresh to verify",
      statusLocal: "Local logs · Quota checks off",
      helpRefreshLocalShort: "Scan local logs only. No agent launches. App and price updates are separate.",
      refreshOptLocal: "Local logs only",
      helpRefreshRandomShort: (base, idleMax) =>
        `${base} smart jitter · slows to ${idleMax} when idle`,
      helpRefreshFixedShort: (m) => `Fixed refresh every ${m}m`,
      helpRefreshManualShort: "Check quotas only on manual refresh",
      trayPreviewLabel: "Menu Bar Preview",
      trayPreviewLabelLinux: "Tray Summary",
      trayUnavailable: "No system tray detected. Closing minimizes the window to the taskbar.",
      launchMinimized: "Start minimized on the taskbar when you sign in",
      settingsTrayDisplay: "Display Mode",
      trayModeOff: "Off",
      trayModeFollow: "Follow Active",
      trayModeCustom: "Custom",
      trayMetricLabel: "Quota Metric",
      trayMetricSub: "Choose which remaining window appears in the menu bar",
      trayMetricSubLinux: "Choose the quota shown in the tray menu",
      trayMetricWeekly: "Weekly",
      trayMetricSession: "5h",
      trayMetricLowest: "Lowest",
      trayTokensLabel: "Show Today's Tokens",
      trayTokensSub: "All CLIs sum · 60s offline scan",
      trayHelpOffOnly: "Menu bar icon only",
      trayHelpOffOnlyLinux: "Tray icon only",
      trayHelpOffWithTokens: "Quota hidden · showing Today's Tokens only",
      trayHelpFollow: "Follows the active CLI selected in the sidebar",
      trayHelpCustom: (n) =>
        `Pins ${n === 1 ? "1 selected CLI" : `${n} selected CLIs`} in the ${IS_LINUX ? "tray menu" : "menu bar"}`,
      trayHelpWide: (n) =>
        `${n} CLIs pinned — 2–4 recommended for notched MacBooks`,
      settingsAlert: "Low-Quota Alert",
      alertThresholdLabel: "Alert below",
      alertTestBtn: "Test Toast",
      helpAlert:
        "Toast alert when remaining drops below threshold",
      toastWarningTitle: (th) => `Low Quota · ≤${th}%`,
      toastCriticalTitle: (th) => `Critical Quota · ≤${th}%`,
      toastTestTag: "Preview",
      toastWindow5h: "5H",
      toastWindowWeekly: "Weekly",
      toastCloseTitle: "Dismiss",
      trustTitle: "Zero-OAuth Compliance Guarantee",
      trustDesc:
        "Quotas and usage stay local. Updates use GitHub Releases and public pricing pages. No credentials or logs are sent.",
      launchAtLoginLabel: "Launch at Login",
      launchAtLoginSub: "Start VibeBar in the background when you sign in",
      launchAtLoginFailed: (e) => `Failed to update launch at login: ${e}`,
      hideDockIconLabel: "Hide Dock Icon (Menu Bar Only)",
      hideDockIconSub:
        "Hide from Dock and ⌘Tab; still opens anytime via menu bar or Spotlight",
      hideTaskbarIconLabel: "Hide Taskbar Icon (Tray Only)",
      hideTaskbarIconSub:
        "Keep out of the taskbar even while open; still opens via system tray or launcher",
      maskAccountLabel: "Privacy Mode",
      maskAccountSub: "Mask account email or key for screenshots & demos",
      cliPathsTitle: "CLI & Desktop Paths",
      cliPathsSummaryAuto: (found, total) =>
        `Auto-detect · ${found}/${total} detected`,
      cliPathsSummaryCustom: (custom, found, total) =>
        `${custom} custom · ${found}/${total} detected`,
      cliPathPlaceholder: (cli) => `Auto-detect (${cli})`,
      cliNotDetected: "Not detected",
      autoUpdatesLabel: "Auto-check updates",
      autoUpdatesSub: "Check GitHub Releases automatically on launch",
      updateProxyLabel: "Update Proxy",
      saveBtn: "Save",
      backBtn: "Back",
      quitBtn: "Quit App",
      statusRefreshing: (cli) => `Querying official ${cli} CLI…`,
      statusRefreshingAll: "Refreshing detected CLIs…",
      statusScanning: "Scanning local logs offline…",
      statusCooldown: (s) => `Cooldown active — wait ${s}s`,
      statusManual: "Manual quota checks · Local logs",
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
      shareRange180d: "180D",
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
      reqScopeAll: "All",
      reqRangeToday: "Today",
      reqRange24h: "24H",
      reqRange7d: "7D",
      reqRange30d: "30D",
      reqModeE2e: "End-to-End",
      reqModeDecode: "Output Speed",
      reqModeE2eTip: "Total output (incl. thinking) ÷ total latency (incl. TTFT). Directly comparable across all CLIs.",
      reqModeDecodeTip: "Output speed after the first token. Log estimates are marked ≈.",
      reqAllModels: "All Models",
      reqKpiSpeed: "Response Speed",
      reqKpiSpeedE2e: "End-to-End",
      reqKpiSpeedDecode: "Output Speed",
      reqKpiTtft: "TTFT (P50)",
      reqKpiRequests: "Requests",
      reqKpiLatencyP50: "P50 Latency",
      reqKpiOutput: "Output",
      reqKpiHitRate: "Cache Hit",
      reqPrecExact: "Native",
      reqPrecEstimated: "Log Est.",
      reqPrecMixed: "Mixed",
      reqPrecNone: "No Timing",
      reqPrecNativeTiming: "Native",
      reqPrecNativeStream: "Stream",
      reqPrecWithEst: "Incl. Est.",
      reqPrecNoStream: "No Stream",
      reqSpeedSamples: (n) => `${n} speed samples`,
      reqTtftSamples: (n) => `${n} TTFT samples`,
      apiEstimate: "API est.",
      apiEstimateBasis: (date) => `Public API reference rates · ${date} edition. Uses earliest verified rates where historical rates are unavailable and published peak rates for time-of-use prices.`,
      priceSettingsTitle: "Models and prices",
      priceCheck: "Check model and price updates",
      priceCheckShort: "Update all",
      priceOne: "Update",
      priceProviderName: (_, name) => name,
      priceChoose: "Update prices by provider",
      priceCadence: "Official pricing pages · Every 3 hours",
      priceDelta: (n, m) => `New models ${n} · Price changes ${m}`,
      priceSummary: (n, m) => `Checked ${n} providers` + (m ? ` · ${m} reference only` : ""),
      pricePartial: (n) => `${n} source${n === 1 ? "" : "s"} pending review · Unverified rates retained`,
      priceReference: "Reference only · No supported per-token price",
      priceFallback: "Official pages unavailable · Loaded a signed price list",
      priceParseFailed: "Could not read pricing · Previous price retained",
      priceModels: (n) => `${n} models`,
      priceChecking: "Checking prices…",
      priceCurrent: "Price list is up to date",
      priceUpdated: (n) => `Updated · ${n} model prices`,
      priceUnpublished: "Online price list has not been published",
      priceBundledNewer: "The bundled price list is more recent",
      priceFailed: "Check failed. Kept the previous prices.",
      priceEdition: (date) => `${date} edition`,
      priceLastCheck: (when) => `Last check ${when}`,
      priceSources: "Update by provider",
      priceSourceOk: "Checked",
      priceSourceStale: "Page unavailable · Previous price retained",
      priceSourceReview: "Change under review",
      priceSourceUnverified: "Reference only",
      apiEstimateMissing: "No matching public rate or insufficient usage detail.",
      apiEstimateUnpriced: (n) => `${n} unpriced`,
      apiEstimateAssumed: (n) => `${n} estimated with default model rates (Claude: Opus 5.5, Codex: GPT‑6.2 Sol, Antigravity: Gemini 4 Neon)`,
      apiEstimateOutput: "Output incl. thinking",
      apiEstimateCacheWrite: "Cache write",
      reqSamplesCompact: (n) => `${Number(n || 0).toLocaleString()} reqs`,
      reqRecent15m: (tps) => `15m ${tps}/s`,
      reqRecentLast20: (tps) => `Last 20 · ${tps}/s`,
      reqRecent15mTip: (tps, n) => `Last 15m live speed: ${tps} tok/s (${n} reqs)`,
      reqRecentLast20Tip: (tps, n) => `Latest ${n} timed requests: ${tps} tok/s`,
      reqThinkingShareTip: (vis, reas, pct) =>
        `Output breakdown: ${vis} visible + ${reas} thinking (${pct}% thinking)`,
      reqTtftP95: (s) => `P95 ${s}`,
      reqTrendTitle: "Period Speed & TTFT",
      reqTrendTps: "tok/s",
      reqTrendTtft: "TTFT",
      reqTrendEmpty: "No timed requests in this window",
      reqTableLogs: "Request Log",
      reqTableModels: "By Model",
      reqLegendHint: "Native = streaming decode · ≈ = end-to-end (incl. TTFT / buffered)",
      reqLegendE2e: "Total output (incl. thinking) ÷ total latency (incl. TTFT) · ≈ log-estimated timing",
      reqLegendDecode: "Output speed after the first token · ≈ log estimate",
      reqOutputRateBasis: "Generated tokens (including thinking) ÷ time after the first token. Uses native streaming time or estimates it from total duration minus TTFT.",
      reqOutputRateSummary: "Total generated tokens ÷ total post-first-token time across usable samples.",
      reqTimingToolOnly: "Buffered tool call without streamed text or thinking. The CLI supplies the total duration for end-to-end speed.",
      reqTimingThinking: "Buffered thinking. The recorded first-token time remains available.",
      reqTimingSingleFlush: "The CLI delivered the response in one flush. Total duration is available.",
      reqTimingUnavailable: "The CLI log has no usable request timing.",
      reqTimingNoFirstOutput: "The CLI log has no usable first-token marker.",
      reqTimingNoDecode: "The CLI log has no usable streaming duration.",
      reqSpeedNoOutput: "This request generated no tokens.",
      reqSpeedBelowQuality: "The recorded sample did not meet the measurement thresholds.",
      reqShortSample: (tps) => `Short output: ${tps} tok/s end to end. Reference only. Not included in speed summaries or slow-speed filters.`,
      reqColTime: "Time",
      reqColModel: "CLI / Model",
      reqColOutput: "Output",
      reqColSpeed: "Speed",
      reqColSpeedE2e: "E2E",
      reqColSpeedDecode: "Output rate",
      reqColTtft: "TTFT",
      reqColLatency: "Duration",
      reqColHitRate: "Cache",
      reqColReqs: "Reqs",
      reqColTtftP50: "TTFT P50",
      reqColTtftP95: "TTFT P95",
      reqColLatP50: "Dur P50",
      reqEmpty: "No local request logs found for this filter.",
      reqScanning: "Scanning local CLI request timings…",
      reqStatusHint: (n, ms) =>
        `Pure offline zero-gateway telemetry · ${n} requests · ${ms}ms`,
      reqPagerSummary: (page, totalPages, total) =>
        `Page ${page} / ${totalPages} · ${total} requests`,
      reqLoadedSummary: (shown, total) =>
        shown >= total
          ? `Showing all ${total.toLocaleString()} requests`
          : `Showing ${shown.toLocaleString()} / ${total.toLocaleString()}`,
      reqLoadMore: (n) => `Load ${n} more`,
      reqLoadingMore: "Loading…",
      reqScrollHint: "Scroll for more",
      reqPresetAll: "All",
      reqPresetSlowTtft: "Slow TTFT",
      reqPresetSlowTtftTip: "TTFT ≥ 3s",
      reqPresetSlowSpeed: "Slow",
      reqPresetSlowSpeedTip: "Speed < 35 tok/s",
      reqPresetSlowSpeedTipMode: (thr) => `Current metric speed < ${thr} tok/s`,
      reqPresetLargeOut: "Large Out",
      reqPresetLargeOutTip: "Output ≥ 4K tokens",
      reqPresetLowCache: "Low Cache",
      reqPresetLowCacheTip: "Cache hit < 50%",
      reqBucketChip: (lbl) => `Slice ${lbl}`,
      reqBucketTipHint: "Click to filter",
      reqClearFilters: "Clear filters",
      reqSwitchToE2eBtn: "Switch to End-to-End",
      reqDecodeUnavailableHint:
        "No usable output-speed samples for this filter. End-to-end speed is available.",
      reqPrevPage: "Prev",
      reqNextPage: "Next",
      reqLoadFailed: (e) => `Failed to load request telemetry: ${e}`,
      reqSpeedTipExact: (tps, n) => `Native CLI decode speed: ${tps} tok/s (${n} reqs)`,
      reqSpeedTipEst: (tps, n) => `End-to-end throughput (incl. TTFT / buffered): ≈${tps} tok/s (${n} reqs)`,
      reqSpeedTipDecode: (tps, n) => `Output speed: ${tps} tok/s (${n} reqs)`,
      reqSpeedTipE2e: (tps, n) => `End-to-end (incl. TTFT): ${tps} tok/s (${n} reqs)`,
      reqLowSampleTip: (n) => `Low sample count (${n} reqs) — indicative only`,
      reqRowTipE2eNative: (lat, ttft, dec, decTps) =>
        `Native CLI timing · Duration ${lat}${ttft ? ` · TTFT ${ttft}` : ""}${dec ? ` · Decode ${dec}` : ""}${decTps ? ` (Stream ${decTps} tok/s)` : ""}`,
      reqRowTipDecodeExact: (lat, ttft, dec, e2eTps) =>
        `Native streaming decode · Decode ${dec} · TTFT ${ttft} · Total ${lat}${e2eTps ? ` (E2E ${e2eTps} tok/s)` : ""}`,
      reqRowTipDecodeEstimated: (lat, ttft, dec) =>
        `Log-estimated output time ${dec} = total duration ${lat} − TTFT ${ttft}`,
      reqRowTipEst: (lat, ttft, calls) =>
        `Log-estimated timing · Duration ≈${lat}${ttft ? ` · TTFT ≈${ttft}` : ""}${calls > 1 ? ` · ${calls} calls/turn` : ""}`,
      reqRowTipNone: "Token count recorded · No native timing fields in local log",
      retentionHintSingle: (name, days) =>
        `No data beyond 30D · ${name} auto-deletes sessions after ${days}d by default`,
      retentionHintMulti: (names) =>
        `No data beyond 30D · Auto-cleanup capped at 30d: ${names}`,
      retentionGuideBtn: "How to extend",
      retentionDismissTitle: "Don't remind for this view",
      retentionSettingsTitle: "CLI Session Retention (>30D)",
      retentionSettingsBtn: "View Guide",
      retentionSettingsSubLoading: "Checking local CLI session retention settings…",
      retentionSettingsSubWarn: (names) =>
        `Default 30d auto-cleanup detected: ${names}`,
      retentionSettingsSubOk: "All detected CLIs retain >30D local sessions",
      retentionSettingsBadgeWarn: (n) => `${n} capped ≤30d`,
      retentionSettingsBadgeOk: "All >30D",
      retentionModalTitle: "Keep >30D CLI Session History",
      retentionModalSub:
        "Pure read-only guide · VibeBar never edits third-party CLI config files.",
      retentionModalRecheck: "Re-check",
      retentionModalRechecking: "Checking…",
      retentionModalCalloutLead: "Why is >30D empty?",
      retentionModalCalloutBody:
        "Sessions already purged by a CLI cannot be recovered. Going forward, VibeBar automatically archives newly scanned usage locally for 200 days. Extending your CLI's own retention also keeps /resume working and prevents gaps when VibeBar isn't running.",
      retentionBadgeDefault: (d) => `Default ${d}d`,
      retentionBadgeCustom: (d) => `Capped ${d}d`,
      retentionBadgeExtended: (d) => `Kept ${d}d`,
      retentionBadgeUnlimited: "No auto-cleanup",
      retentionBadgeNotFound: "Not detected",
      retentionNoteZeroReject:
        "Note: Do not set to 0 (rejected by CLI validation); use 180 or 365.",
      retentionNoteGemini:
        "Set maxAge to \"180d\", or set enabled to false to disable automatic cleanup.",
      retentionNoteQoder:
        "Qoder disables auto-cleanup by default. Keep enabled: false or raise maxAge.",
      retentionCopyJsonBtn: "Copy JSON",
      retentionCopyCmdBtn: "Copy Cmd",
      retentionRevealFileBtn: "Reveal settings.json",
      retentionOpenDirBtn: "Open Folder",
      retentionFileNotCreated:
        "settings.json does not exist yet — open folder to create it.",
      retentionFooterOthers:
        "Codex, TRAE CLI, Command Code, Kimi Code, Grok, MiniMax & Antigravity IDE keep local logs indefinitely — no configuration needed.",
      saveFailed: (e) => `Failed to save settings: ${e}`,
      refreshFailed: (e) => `Refresh failed: ${e}`,
    },
    zh: {
      htmlLang: "zh-CN",
      navOverview: "概览",
      navModels: "模型详情",
      navShare: "分享",
      replay: "年度报告",
      navRequests: "请求",
      navSettings: "设置",
      sidebarProviders: "数据来源",
      sidebarHiddenBadge: (n) => `+${n} 更多`,
      sidebarManageTitle: "在设置中添加或管理数据来源",
      sidebarAddMore: "添加更多来源",
      hideProviderTitle: (name) => `从侧边栏隐藏 ${name}`,
      settingsVisibleProviders: "显示数据来源",
      hideUninstalledBtn: "隐藏未检测到的来源",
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
          : IS_LINUX
            ? "桌面会话的环境变量中未检测到代理，将直接连接。"
            : "未检测到系统代理，将直接连接（开启系统代理后自动识别）。",
      updateHelpCustom:
        "支持不含账号密码的 HTTP/HTTPS/SOCKS5 代理。代理失败时不会改用直连。",
      updateHelpDirect: "忽略系统代理，直连 GitHub Releases 和厂商公开定价页。",
      sidebarWeeklySub: "本周剩余",
      sidebarFiveHourSub: "5小时剩余",
      sidebarUncheckedSub: "待查询",
      sidebarNotInstalledSub: "未安装",
      pageTitle: "用量与额度",
      githubTitle: "打开 GitHub 仓库 (NanmiCoder/VibeBar)",
      pinTitle: "置顶悬浮",
      refreshTitle: (cli) => `刷新 ${cli} 官方额度并重新扫描本地日志`,
      refreshLocal: (name) => `重新扫描 ${name} 本地日志`,
      refreshAllLabel: "全部刷新",
      refreshAllTitle: "并行刷新已检测到的来源并重扫本地日志",
      minimizeTitle: "最小化窗口",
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
        qoder: "本地统计",
        trae: "本地统计",
        commandcode: "本地统计",
        workbuddy: "本地统计",
        doubaowork: "仅输入",
        dsh: "赠金",
      },
      kpiWeekly: "每周总额度",
      kpiTokens: (rangeLabel) => `${rangeLabel} 消耗`,
      kpiLocalSessions: "本地会话",
      kpiTurns: (rangeLabel) => `${rangeLabel} 轮次`,
      kpiHealthy: "充足",
      kpiLow: "偏低",
      kpiCritical: "告急",
      kpiStale: "旧数据",
      kpiOffline: "纯离线",
      noLimitVal: "不限",
      noFiveHourLimit: "无 5 小时限制",
      apiBalanceTitle: "按量余额",
      cashBalance: "充值余额",
      bonusBalance: "赠金余额",
      noWallets: "暂无钱包",
      cliNotFoundDsh: "安装 DeepSeek Harness 并登录 DeepSeek 平台账号即可查询余额。",
      apiBalanceChip: "按量计费",
      apiBalanceBadge: "按量",
      apiBalanceDesc: "按量计费 · 右侧实时统计本地 Token 消耗",
      retryBtn: "重试",
      dismissBtn: "关闭",
      staleFailedTag: "同步失败",
      staleCliMissingTag: "未检测到 CLI",
      lastSuccessPrefix: (timeStr) => `上次成功 ${timeStr}`,
      staleGaugeFoot: (timeStr) => `旧数据 · 上次成功 ${timeStr}`,
      staleMissingCliHint: (cli) =>
        `未检测到 ${cli} CLI，当前保留上次成功同步的旧数据。`,
      gaugeTitle: "核心额度",
      gauge5h: "5H",
      gaugeWk: "周",
      gauge7d: "7天",
      gaugeLeft: "剩余",
      resetsIn: (t) => `${t} 后重置`,
      quotaAvailable: "额度充足 · 状态健康",
      emptyGaugeDesc: (cli) =>
        `仅调用本机原版 ${cli} CLI。不读取 OAuth 凭据，不直接调用账号接口。`,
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
      desktopMissing: (name) => `未检测到${name}本地数据`,
      desktopGuide: (name) => `请保持 VibeBar 运行，在${name}桌面端发起任务后重新检测。`,
      srcWorkbuddy: "WorkBuddy",
      srcDoubaowork: "豆包工作",
      cliNotFoundAgy:
        "零 OAuth 架构：需先安装官方 Antigravity CLI 并运行 `agy` 登录后即可查询额度。",
      cliNotFoundGrok:
        "零 OAuth 架构：需先安装官方 Grok Build CLI 并运行 `grok login` 登录后即可查询额度。",
      cliNotFoundKimi:
        "零 OAuth 架构：需先安装官方 Kimi Code CLI，运行 `kimi` 后输入 `/login` 登录。",
      cliNotFoundMinimax:
        "零 OAuth 架构：需先安装官方 MiniMax CLI（`mmx`）并运行 `mmx auth login` 登录。",
      cliNotFoundCodebuddy:
        "零 OAuth 架构：需先安装官方 CodeBuddy CLI 并运行 `codebuddy` 登录后即可统计本地用量。",
      cliNotFoundQoder:
        "零 OAuth 架构：安装官方 Qoder / Qoder CN CLI（`qodercli`）并开始对话后，即可纯离线统计本地 Token 用量。",
      cliNotFoundTrae:
        "零 OAuth 架构：安装官方 TRAE CLI（`traecli`）并开始对话后，即可纯离线统计本地 Token 用量。",
      cliNotFoundCommandcode:
        "零 OAuth 架构：安装官方 Command Code CLI（`command-code`）并运行 `cmd login`（Windows 为 `cmdc login`，或 `/connect` 配置自定义模型）后即可统计本地用量。",
      cliNotFoundInstall: (name, loginCmd) =>
        `零 OAuth 架构：需先安装官方 ${name} CLI 并运行 \`${loginCmd}\` 登录后即可查询额度。`,
      installGuideBtn: "前往官网安装",
      installGuideTitle: (name) => `打开 ${name} 官方安装页面`,
      installShortBtn: "安装",
      recheckCliBtn: "重新检测",
      recheckingCliBtn: "检测中…",
      stillNotFoundBtn: "暂未检测到",
      setCustomPathLink: "已安装？手动指定 CLI 路径",
      copyCmdTitle: (cmd) => `点击复制命令：${cmd}`,
      copiedShort: "已复制",
      openInstallFailed: (e) => `无法打开官网安装页：${e}`,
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
      obsidianNotInstalledSub: "需安装官方 CLI",
      obsidianDetectedClis: (n) => `已检测到 ${n} 个来源`,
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
      range180d: "180D",
      monthsShort: ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"],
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
      srcQoder: "Qoder",
      srcTrae: "TRAE",
      srcCommandcode: "CmdCode",
      srcDsh: "DSH",
      sessionsCount: (n) => `${n} 个会话`,
      chartMetricTotal: "本地消耗",
      planLocalTokens: "本地 Token",
      chartMetricBreakdown: "今日构成",
      chartModeBreakdown: "构成",
      chartModeTrend: "趋势",
      chartModeModels: "按模型",
      chartCacheHitLabel: "缓存命中",
      chartTodayChip: (v) => `今日 ${v}`,
      chartTodayBarLabel: "今日",
      chartModelsCount: (n) => `${n} 个模型`,
      chartModelsEmpty: "当前时间段暂无按模型的消耗数据。",
      chartEmptyTodayHint: "今日暂无消耗",
      chartJumpRangeBtn: (rangeLabel, totalStr, hitStr) =>
        hitStr
          ? `查看 ${rangeLabel} · ${totalStr} · 命中 ${hitStr}`
          : `查看 ${rangeLabel} · ${totalStr}`,
      hoverTotalTokens: "总消耗",
      cachePillToggleTitle: "点击按模型查看 Token 消耗与缓存命中率",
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
      leaderScope: "模型范围",
      leaderAll: "所有模型",
      leaderAllNote: "跨厂商查看 Token 用量与 API 估价",
      leaderAllEmpty: "所选时段内，各厂商均无本地模型用量记录。",
      leaderSort: "模型排序",
      leaderTokens: "Token",
      leaderCost: "估价",
      leaderVendors: "定价厂商",
      leaderBreakdown: "查看各定价厂商的估价",
      leaderOther: "未归属",
      leaderMixed: "多个厂商",
      leaderUnits: { usd: "美元", cny: "人民币", mixed: "多币种 · 按美元部分排序", missing: "未计价" },
      leaderOrderHint: "各币种分别降序排列。部分计价按已知金额排序，未计价模型排在末尾。",
      leaderPeriod: "本周期",
      leaderCycles: (n, m) => `各自周期 · ${n} 家厂商 · ${m} 个额度池`,
      leaderCycleRule: "每个额度池按最长的已知窗口统计，排除 API 账号和已结束的周期。",
      leaderNoCycle: "暂无有效配额周期。API 用量可在今日或其他按日范围查看。",
      leaderPartial: "部分数据未覆盖",
      leaderStale: "刷新失败，暂时显示上次的排行。",
      leaderError: "模型排行加载失败，请刷新重试。",
      leaderboardApiTotal: "API 估价合计",
      leaderboardApiScope: "包含当前时间和 CLI 范围内的所有模型。",
      quotaCycleRange: "本周期",
      quotaCycleStart: "配额周期",
      quotaCycleAll: "周期详情",
      quotaCycleCombined: "各来源本周期合计",
      quotaCycleDifferentWindows: "范围各异",
      quotaCycleExcluded: (sources) => `未计入（无可用本周期）：${sources}`,
      quotaCycleBucketCoverage: (included, total) => `此时段覆盖 ${included}/${total} 个来源`,
      quotaCycleBucketPartial: (sources) => `仅含部分时段：${sources}`,
      quotaCycleGroup: "模型组",
      quotaCycleHours: (n) => `${n} 小时`,
      quotaCycleDays: (n) => `${n} 天`,
      quotaCycleWeek: "周",
      quotaCycleShort: "短窗口",
      quotaCycleUnknownWindow: "配额窗口",
      quotaCycleLoad: "正在读取这个配额窗口的本地用量…",
      quotaCycleUnavailable: "CLI 暂未提供可用的配额窗口边界。",
      quotaCyclePending: "这个配额窗口尚未开始。",
      quotaCycleEnded: "上个已知周期 · 已结束",
      quotaCycleRolling: "滚动窗口",
      quotaCycleObserved: "CLI 提供起止",
      quotaCycleInferred: "起点按重置时间推算",
      quotaCycleRefresh: "刷新配额",
      quotaCycleNoLogs: "这个窗口内暂无本地请求。",
      quotaCycleNoHistory: "这个窗口超出了本地请求保留范围。",
      quotaCyclePartial: "仅计入仍保留的本地请求。",
      quotaCycleAccountPartial: "从最近一次观察到的账号切换开始计入。",
      quotaCycleBeforeAccount: "这个窗口在识别到当前账号前已经结束。",
      quotaCycleUnassigned: (count) => `${count} 条请求无法归入模型组`,
      quotaCycleResetAt: (time) => `下次重置 ${time}`,
      quotaCycleScope: "仅本机 CLI 日志 · 订阅扣费另计",
      quotaCycleOther: "无配额周期",
      quotaCycleFetchError: "暂时读不到本地周期用量，可以刷新重试。",
      analyticsPriceUnpriced: "未计价",
      leaderboardBadge: (range, scope) => `${range} · ${scope} · 纯离线`,
      leaderboardScopeCompact: (scope) => `${scope} · 纯离线`,
      leaderboardAllScope: "全部 CLI",
      modelSpeed30dNote: "近 30 天测速",
      fiveHourLabel: "5 小时滚动额度",
      weeklyLabel: "每周总额度",
      usedPrefix: (pct) => `已用 ${pct}%`,
      modelsCount: (n) => `${n} 个模型`,
      settingsTitle: "设置",
      settingsTabGeneral: "通用",
      settingsTabMenubar: "顶部状态栏",
      settingsTabMenubarLinux: "系统托盘",
      settingsTabClis: "CLI 与更新",
      settingsGroupAppearance: "外观与刷新",
      settingsGroupAlerts: "提醒与隐私",
      settingsGroupTrayQuota: "额度显示",
      settingsGroupTrayTokens: "今日 Token",
      settingsLanguage: "界面语言",
      langAuto: "跟随系统",
      settingsTheme: "外观主题",
      themeSystem: "跟随系统",
      themeLight: "亮色",
      themeDark: "暗色",
      themeBtnTitleSystem: "主题：跟随系统（点击切换为亮色）",
      themeBtnTitleLight: "主题：亮色（点击切换为暗色）",
      themeBtnTitleDark: "主题：暗色（点击切换为跟随系统）",
      settingsRefresh: "自动刷新",
      tierRapid: "高频",
      tierQuick: "快速",
      tierActive: "活跃",
      tierBalanced: "均衡",
      tierRelaxed: "舒缓",
      refreshGroupRandom: "智能刷新（推荐）",
      refreshGroupFixed: "固定周期",
      refreshGroupManual: "手动",
      refreshOptRandom: (label, base, isDefault) =>
        `${label} · ${base}${isDefault ? "（推荐）" : ""}`,
      refreshOptFixed: (m) => `每 ${m} 分钟`,
      refreshOptManual: "仅手动刷新",
      scopeAllLogs: "包含侧栏已隐藏来源的本机日志。本周期只统计窗口已知的来源。",
      kimiManual: "Kimi 额度仅手动查询。",
      staleAge: "历史额度 · 请刷新核对",
      statusLocal: "仅本地日志 · 已关闭额度查询",
      helpRefreshLocalShort: "仅读取本机日志，不启动任何厂商 CLI。应用和价格更新独立运行。",
      refreshOptLocal: "仅本地日志",
      helpRefreshRandomShort: (base, idleMax) =>
        `${base} 随机刷新，空闲放缓至 ${idleMax}`,
      helpRefreshFixedShort: (m) => `每 ${m} 分钟固定刷新`,
      helpRefreshManualShort: "仅在手动刷新时查询额度",
      trayPreviewLabel: "macOS 顶栏预览",
      trayPreviewLabelLinux: "托盘摘要",
      trayUnavailable: "未检测到系统托盘，关闭窗口时将最小化到任务栏",
      launchMinimized: "登录系统后自动启动并最小化到任务栏",
      settingsTrayDisplay: "显示模式",
      trayModeOff: "关闭",
      trayModeFollow: "跟随当前",
      trayModeCustom: "自选 CLI",
      trayMetricLabel: "显示指标",
      trayMetricSub: "决定状态栏优先显示的剩余周期",
      trayMetricSubLinux: "选择托盘菜单中显示的额度周期",
      trayMetricWeekly: "周额度",
      trayMetricSession: "5小时",
      trayMetricLowest: "最低优先",
      trayTokensLabel: "显示今日 Token",
      trayTokensSub: "全部 CLI 本地汇总 · 每分钟离线更新",
      trayHelpOffOnly: "仅保留顶栏图标",
      trayHelpOffOnlyLinux: "仅保留托盘图标",
      trayHelpOffWithTokens: "已关闭额度，仅显示今日 Token",
      trayHelpFollow: "自动跟随侧边栏当前选中的 CLI",
      trayHelpCustom: (n) => `常驻显示已选的 ${n} 款 CLI 额度`,
      trayHelpWide: (n) => `已选 ${n} 款，刘海屏建议保留 2–4 款`,
      settingsAlert: "余额报警",
      alertThresholdLabel: "触发阈值",
      alertTestBtn: "试弹",
      helpAlert: "剩余低于阈值时弹出 Toast 提醒，托盘态浮窗提示",
      toastWarningTitle: (th) => `余额预警 · ≤${th}%`,
      toastCriticalTitle: (th) => `余额告急 · ≤${th}%`,
      toastTestTag: "演示",
      toastWindow5h: "5小时额度",
      toastWindowWeekly: "每周额度",
      toastCloseTitle: "关闭提醒",
      trustTitle: "零封号风险 · 合规架构保障",
      trustDesc:
        "额度查询使用本机 CLI，用量在本地统计。更新会访问 GitHub Releases 和厂商公开定价页，不上传凭据或日志。",
      launchAtLoginLabel: "开机自启动",
      launchAtLoginSub: "登录系统后自动静默常驻顶部状态栏 / 系统托盘",
      launchAtLoginFailed: (e) => `设置开机自启动失败: ${e}`,
      hideDockIconLabel: "隐藏程序坞图标（仅菜单栏模式）",
      hideDockIconSub: "关闭后默认以独立应用显示在程序坞和 ⌘Tab；开启后仍可通过聚焦搜索打开",
      hideTaskbarIconLabel: "隐藏任务栏图标（仅托盘模式）",
      hideTaskbarIconSub: "关闭后主窗口会显示在任务栏和 Alt+Tab；开启后仅保留系统托盘入口",
      maskAccountLabel: "隐私模式",
      maskAccountSub: "截图或录屏时自动遮罩真实账号或密钥标识",
      cliPathsTitle: "CLI 与桌面端路径",
      cliPathsSummaryAuto: (found, total) =>
        `自动探测 · 已检测到 ${found}/${total} 款`,
      cliPathsSummaryCustom: (custom, found, total) =>
        `已自定义 ${custom} 项 · ${found}/${total} 已检测`,
      cliPathPlaceholder: (cli) => `留空自动探测 (${cli})`,
      cliNotDetected: "未检测到",
      autoUpdatesLabel: "自动检查更新",
      autoUpdatesSub: "启动与定时检查 GitHub Releases 新版本",
      updateProxyLabel: "更新网络代理",
      saveBtn: "保存",
      backBtn: "返回",
      quitBtn: "退出程序",
      statusRefreshing: (cli) => `正在调用官方 ${cli} CLI…`,
      statusRefreshingAll: "正在并行刷新已安装的 CLI…",
      statusScanning: "正在纯离线扫描本地日志…",
      statusCooldown: (s) => `冷却保护中，请 ${s}s 后重试`,
      statusManual: "手动查额度 · 本地离线统计",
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
      shareRange180d: "180天",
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
      reqScopeAll: "全部",
      reqRangeToday: "今日",
      reqRange24h: "24H",
      reqRange7d: "7天",
      reqRange30d: "30天",
      reqModeE2e: "端到端",
      reqModeDecode: "输出速度",
      reqModeE2eTip: "总生成(含思考) ÷ 总耗时(含首字等待)，所有 CLI 同口径可横向对比",
      reqModeDecodeTip: "首字之后的输出速度，日志估算值标为 ≈。",
      reqAllModels: "全部模型",
      reqKpiSpeed: "响应速度",
      reqKpiSpeedE2e: "端到端速度",
      reqKpiSpeedDecode: "输出速度",
      reqKpiTtft: "首字 TTFT",
      reqKpiRequests: "请求数",
      reqKpiLatencyP50: "耗时中位",
      reqKpiOutput: "输出总计",
      reqKpiHitRate: "缓存命中",
      reqPrecExact: "原生精确",
      reqPrecEstimated: "日志估算",
      reqPrecMixed: "混合口径",
      reqPrecNone: "暂无计时",
      reqPrecNativeTiming: "原生计时",
      reqPrecNativeStream: "原生流式",
      reqPrecWithEst: "含估算",
      reqPrecNoStream: "无流式",
      reqSpeedSamples: (n) => `${n} 次有效测速`,
      reqTtftSamples: (n) => `${n} 次有效首字`,
      apiEstimate: "API 估价",
      apiEstimateBasis: (date) => `按 ${date} 版公开 API 参考价估算。缺少历史价时参考最早核对价，分时费率参考公开峰时价。`,
      priceSettingsTitle: "模型与价格",
      priceCheck: "更新所有厂商的模型与价格",
      priceCheckShort: "更新全部",
      priceOne: "更新",
      priceProviderName: (id, name) => ({
        aliyun: "阿里云百炼", volcengine: "火山方舟", tencent: "腾讯云 TokenHub",
        zhipu: "智谱 Z.AI", anthropic: "Anthropic Claude", openai: "OpenAI",
      })[id] || name,
      priceChoose: "按厂商更新模型与价格",
      priceCadence: "每 3 小时自动核对厂商官网",
      priceDelta: (n, m) => `新增 ${n} 个模型 · 调价 ${m} 项`,
      priceSummary: (n, m) => `已核对 ${n} 家` + (m ? ` · ${m} 家仅供参考` : ""),
      pricePartial: (n) => `${n} 家未完全核对，未确认的价格沿用旧值`,
      priceReference: "仅供参考 · 暂无可换算的 Token 单价",
      priceFallback: "官网暂不可用 · 已加载签名价格表",
      priceParseFailed: "未能识别价格，沿用旧价",
      priceModels: (n) => `${n} 个模型`,
      priceChecking: "正在检查价格…",
      priceCurrent: "已是最新价目表",
      priceUpdated: (n) => `已更新 · ${n} 项模型价格`,
      priceUnpublished: "在线价目表尚未发布",
      priceBundledNewer: "内置价目表比线上版本新",
      priceFailed: "检查失败，继续使用已有价格",
      priceEdition: (date) => `${date} 版`,
      priceLastCheck: (when) => `上次检查 ${when}`,
      priceSources: "按厂商更新",
      priceSourceOk: "已核对",
      priceSourceStale: "访问失败，沿用旧价",
      priceSourceReview: "变动待核对",
      priceSourceUnverified: "仅供参考",
      apiEstimateMissing: "暂无匹配的公开单价，或日志缺少计价所需的用量明细。",
      apiEstimateUnpriced: (n) => `${n} 条未计价`,
      apiEstimateAssumed: (n) => `${n} 条模型未标注，按默认单价估算（Claude：Opus 5.5，Codex：GPT‑6.2 Sol，Antigravity：Gemini 4 Neon）`,
      apiEstimateOutput: "输出（含思考）",
      apiEstimateCacheWrite: "缓存写入",
      reqSamplesCompact: (n) => `${Number(n || 0).toLocaleString()}次`,
      reqRecent15m: (tps) => `近15m ${tps}/s`,
      reqRecentLast20: (tps) => `近20次 ${tps}/s`,
      reqRecent15mTip: (tps, n) => `近 15 分钟实时速：${tps} tok/s（${n} 次）`,
      reqRecentLast20Tip: (tps, n) => `最近 ${n} 次有效测速：${tps} tok/s`,
      reqThinkingShareTip: (vis, reas, pct) =>
        `输出构成：可见 ${vis} + 思考 ${reas}（思考占 ${pct}%）`,
      reqTtftP95: (s) => `P95 ${s}`,
      reqTrendTitle: "周期响应波动",
      reqTrendTps: "tok/s",
      reqTrendTtft: "首字 TTFT",
      reqTrendEmpty: "当前周期内暂无有效计时样本",
      reqTableLogs: "请求明细",
      reqTableModels: "模型测速",
      reqLegendHint: "无 ≈ 为流式解码速度 · ≈ 为端到端吞吐（含首字/缓冲）",
      reqLegendE2e: "总生成(含思考) ÷ 总耗时(含首字) · 全 CLI 同口径 · ≈ 为日志估算耗时",
      reqLegendDecode: "首字后的输出速度 · ≈ 为日志估算",
      reqOutputRateBasis: "生成 Token（含思考）除以首字后的耗时。优先使用原生流式耗时，也可按总耗时减去首字等待估算。",
      reqOutputRateSummary: "汇总按有效样本的总生成量除以首字后的总耗时。",
      reqTimingToolOnly: "纯工具调用，文本和思考内容均未流式输出，因此没有可用的首字和流式速度。总耗时来自 CLI 原生计时，可用于计算端到端速度。",
      reqTimingThinking: "思考输出经过缓冲，流式速度不可用。已记录的首字时间仍可用。",
      reqTimingSingleFlush: "CLI 一次性返回响应。总耗时可用，首字和流式速度不可用。",
      reqTimingUnavailable: "CLI 日志没有可用的请求计时。",
      reqTimingNoFirstOutput: "CLI 日志没有可用的首字标记。",
      reqTimingNoDecode: "CLI 日志没有可用的流式输出耗时。",
      reqSpeedNoOutput: "这次请求没有生成 token。",
      reqSpeedBelowQuality: "这次采样未达到测速门槛。",
      reqShortSample: (tps) => `短输出的端到端吞吐为 ${tps} tok/s，仅供参考，不纳入测速汇总和低速筛选。`,
      reqColTime: "时间",
      reqColModel: "CLI / 模型",
      reqColOutput: "输出",
      reqColSpeed: "速度",
      reqColSpeedE2e: "端到端",
      reqColSpeedDecode: "输出速度",
      reqColTtft: "首字",
      reqColLatency: "耗时",
      reqColHitRate: "命中率",
      reqColReqs: "请求数",
      reqColTtftP50: "首字 P50",
      reqColTtftP95: "首字 P95",
      reqColLatP50: "耗时 P50",
      reqEmpty: "当前筛选条件下暂无本地请求记录",
      reqScanning: "正在离线增量扫描本地请求速度与首字耗时…",
      reqStatusHint: (n, ms) => `零网关纯离线监测 · 共 ${n} 条请求 · ${ms}ms`,
      reqPagerSummary: (page, totalPages, total) =>
        `第 ${page} / ${totalPages} 页 · 共 ${total} 条`,
      reqLoadedSummary: (shown, total) =>
        shown >= total
          ? `已显示全部 ${total.toLocaleString()} 条`
          : `已显示 ${shown.toLocaleString()} / ${total.toLocaleString()} 条`,
      reqLoadMore: (n) => `再加载 ${n} 条`,
      reqLoadingMore: "加载中…",
      reqScrollHint: "向下滚动自动加载",
      reqPresetAll: "全部",
      reqPresetSlowTtft: "慢首字",
      reqPresetSlowTtftTip: "首字 TTFT ≥ 3s",
      reqPresetSlowSpeed: "低速",
      reqPresetSlowSpeedTip: "响应速度 < 35 tok/s",
      reqPresetSlowSpeedTipMode: (thr) => `当前口径速度 < ${thr} tok/s`,
      reqPresetLargeOut: "大输出",
      reqPresetLargeOutTip: "单次输出 ≥ 4K",
      reqPresetLowCache: "低缓存",
      reqPresetLowCacheTip: "缓存命中率 < 50%",
      reqBucketChip: (lbl) => `时段 ${lbl}`,
      reqBucketTipHint: "点击筛该时段",
      reqClearFilters: "清除筛选",
      reqSwitchToE2eBtn: "切至端到端查看",
      reqDecodeUnavailableHint:
        "当前范围缺少可用的输出速度计时。可切换查看端到端速度。",
      reqPrevPage: "上一页",
      reqNextPage: "下一页",
      reqLoadFailed: (e) => `加载请求速度数据失败: ${e}`,
      reqSpeedTipExact: (tps, n) => `CLI 原生精确解码速度：${tps} tok/s（${n} 次）`,
      reqSpeedTipEst: (tps, n) => `端到端吞吐（含首字/缓冲等待）：≈${tps} tok/s（${n} 次）`,
      reqSpeedTipDecode: (tps, n) => `输出速度：${tps} tok/s（${n} 次）`,
      reqSpeedTipE2e: (tps, n) => `端到端体感（含首字）：${tps} tok/s（${n} 次）`,
      reqLowSampleTip: (n) => `样本较少（仅 ${n} 次），仅供参考`,
      reqRowTipE2eNative: (lat, ttft, dec, decTps) =>
        `CLI 原生耗时 ${lat}${ttft ? ` · 首字 ${ttft}` : ""}${dec ? ` · 解码 ${dec}` : ""}${decTps ? `（纯流式 ${decTps} tok/s）` : ""}`,
      reqRowTipDecodeExact: (lat, ttft, dec, e2eTps) =>
        `CLI 原生流式解码 · 解码 ${dec} · 首字 ${ttft} · 总耗时 ${lat}${e2eTps ? `（端到端 ${e2eTps} tok/s）` : ""}`,
      reqRowTipDecodeEstimated: (lat, ttft, dec) =>
        `日志估算输出耗时 ${dec} = 总耗时 ${lat} − 首字等待 ${ttft}`,
      reqRowTipEst: (lat, ttft, calls) =>
        `日志时间戳估算 · 耗时 ≈${lat}${ttft ? ` · 首字 ≈${ttft}` : ""}${calls > 1 ? ` · 单轮 ${calls} 次调用` : ""}`,
      reqRowTipNone: "已记录 Token 消耗 · 该 CLI 本地日志暂未提供耗时字段",
      retentionHintSingle: (name, days) =>
        `30 天前暂无记录 · ${name} 默认 ${days} 天自动清理本地会话`,
      retentionHintMulti: (names) =>
        `30 天前暂无记录 · 以下 CLI 默认 30 天自动清理：${names}`,
      retentionGuideBtn: "如何延长",
      retentionDismissTitle: "暂不提醒",
      retentionSettingsTitle: "超 30 天会话保留检测",
      retentionSettingsBtn: "查看配置引导",
      retentionSettingsSubLoading: "正在检测本地 CLI 会话保留配置…",
      retentionSettingsSubWarn: (names) =>
        `检测到默认 30 天自动清理：${names}`,
      retentionSettingsSubOk: "当前检测到的 CLI 均支持保留超 30 天本地会话",
      retentionSettingsBadgeWarn: (n) => `${n} 个限 30 天`,
      retentionSettingsBadgeOk: "均已放开",
      retentionModalTitle: "延长 CLI 本地会话保留天数",
      retentionModalSub:
        "纯只读引导 · VibeBar 绝不修改任何第三方 CLI 配置文件。",
      retentionModalRecheck: "重新检测",
      retentionModalRechecking: "检测中…",
      retentionModalCalloutLead: "为什么 30 天前没有数据？",
      retentionModalCalloutBody:
        "已被 CLI 自动清理的旧会话无法找回。从现在起，VibeBar 会自动在本地压实归档并保留 200 天记录；如果你也希望 CLI 本身保留更久（方便 /resume 找回旧对话，且长时间未开 VibeBar 时不漏采），可按需修改下方配置。",
      retentionBadgeDefault: (d) => `默认 ${d} 天`,
      retentionBadgeCustom: (d) => `限 ${d} 天`,
      retentionBadgeExtended: (d) => `已设 ${d} 天`,
      retentionBadgeUnlimited: "未开启清理",
      retentionBadgeNotFound: "未检测到目录",
      retentionNoteZeroReject:
        "注意：请勿设为 0（CLI 校验会拒绝），建议设为 180 或 365。",
      retentionNoteGemini:
        "可将 maxAge 改为 \"180d\"，或将 enabled 设为 false 关闭自动清理。",
      retentionNoteQoder:
        "Qoder 默认已关闭自动清理；如曾手动开启，可改回 enabled: false 或调大 maxAge。",
      retentionCopyJsonBtn: "复制 JSON",
      retentionCopyCmdBtn: "复制命令",
      retentionRevealFileBtn: "定位 settings.json",
      retentionOpenDirBtn: "打开配置目录",
      retentionFileNotCreated:
        "settings.json 尚未创建，可打开目录后手动新建。",
      retentionFooterOthers:
        "Codex、TRAE CLI、Command Code、Kimi Code、Grok、MiniMax 与 Antigravity IDE 默认持久化保存本地日志，无需额外配置。",
      saveFailed: (e) => `保存设置失败: ${e}`,
      refreshFailed: (e) => `刷新失败: ${e}`,
    },
  };

  const APP_THEME_STORAGE_KEY = "vibebar.appTheme";
  const SHARE_THEME_OVERRIDE_KEY = "vibebar.shareThemeOverride";
  const RETENTION_DISMISS_STORAGE_KEY = "vibebar.retentionBannerDismissed.v1";
  const RETENTION_TTL_MS = 30_000;
  const HEATMAP_STALE_MS = 180_000;

  function loadRetentionDismissedScopes() {
    try {
      const raw = window.localStorage?.getItem(RETENTION_DISMISS_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function persistRetentionDismissedScopes(map) {
    try {
      window.localStorage?.setItem(RETENTION_DISMISS_STORAGE_KEY, JSON.stringify(map || {}));
    } catch {
      // Ignore private-mode storage errors
    }
  }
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

  const LEADER_SORT_KEY = "vibebar.modelRankSort";
  function loadLeaderSort() {
    try {
      return window.localStorage?.getItem(LEADER_SORT_KEY) === "cost" ? "cost" : "tokens";
    } catch {
      return "tokens";
    }
  }

  const REQ_SPEED_MODE_KEY = "vibebar_req_speed_mode";

  function loadSavedReqSpeedMode() {
    try {
      const v = window.localStorage?.getItem(REQ_SPEED_MODE_KEY);
      if (v === "decode" || v === "e2e") return v;
    } catch (_) {}
    return "e2e";
  }

  function saveReqSpeedMode(mode) {
    try {
      if (mode === "decode" || mode === "e2e") {
        window.localStorage?.setItem(REQ_SPEED_MODE_KEY, mode);
      }
    } catch (_) {}
  }

  const initialThemePref = loadPersistedAppThemePref();
  const initialResolvedTheme =
    initialThemePref === "light" || initialThemePref === "dark"
      ? initialThemePref
      : getSystemResolvedTheme();

  const state = {
    view: null,
    activeView: "overview", // "overview" | "models" | "share" | "settings"
    lastContentView: "overview", // "overview" | "models" | "share"
    settingsTab: "general", // "general" | "menubar" | "clis"
    settingsTabThumbInitialized: false,
    recheckNotFoundPid: null,
    recheckNotFoundUntil: 0,
    recheckNotFoundTimer: null,
    lastCustomTrayProviders: [],
    gaugeWindow: "weekly", // "weekly" | "5h" (weekly prioritized by default)
    tokenScope: "all", // "current" | "all"
    tokenRange: "last_7d", // "today" | "last_7d" | "last_30d" | "last_180d"
    quotaCycleMode: false,
    quotaCycleChoices: new Map(),
    quotaCycleReport: null,
    quotaCycleLoadingKey: "",
    quotaCycleSeq: 0,
    quotaCycleTimer: null,
    tokenChartMode: "usage", // "usage" | "models"
    tokenSource: "all", // "all" | "antigravity" | "gemini" | "codex" | "claude"
    selectedBarIdx: null,
    currentSeries: [],
    currentSeriesMeta: null,
    tokenReport: null,
    tokenCache: new Map(),
    token180dCache: new Map(),
    priceStatus: null,
    priceManual: false,
    token180dScanning: false,
    token180dScanSeq: 0,
    cliRetentionList: null,
    cliRetentionLoading: false,
    cliRetentionLoadedAt: 0,
    retentionDismissedScopes: loadRetentionDismissedScopes(),
    retentionModalOpen: false,
    retentionModalFocusScope: "all",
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
    prevLeaderRangeThumbRect: null,
    animateNextBars: true,
    animateNextModels: true,
    receivedLiveStateEvent: false,
    sidebarThumbInitialized: false,
    pillNavThumbInitialized: false,
    saveQueue: Promise.resolve(),
    savePatchSeq: 0,
    pendingSettingsPatch: new Map(),
    launchAtLoginPending: false,
    dirtyPathInputs: new Set(),
    cooldownDeadlines: new Map(),
    cooldownClearTimer: null,
    shareScope: "all", // "all" or a provider ID
    shareRange: "30d", // "30d" | "90d" | "180d"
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
    reqScope: "all", // "all" | provider id
    reqRange: "24h", // "today" | "24h" | "7d" | "30d" | "quota_cycle"
    reqSpeedMode: loadSavedReqSpeedMode(), // "e2e" | "decode"
    reqModel: "all",
    reqSource: null, // optional exact source when drilling down from By Model
    reqBucketKey: null, // optional trend bar drill-down key
    reqBucketLabel: "",
    reqPreset: "all", // "all" | "slow_ttft" | "slow_speed" | "large_output" | "low_cache"
    reqSubTab: "logs", // "logs" | "models"
    reqTrendMetric: "tps", // "tps" | "ttft"
    reqSortBy: "time",
    reqSortDir: "desc",
    reqPage: 0,
    reqPageSize: 50,
    reqRows: [],
    reqTotalRows: 0,
    reqHasMore: false,
    reqNextCursorTs: null,
    reqNextCursorId: null,
    reqReport: null,
    reqLoading: false,
    reqRowsLoading: false,
    reqLoadingMore: false,
    reqError: null,
    reqSeq: 0,
    reqRowsSeq: 0,
    reqLastLiveAt: 0,
    reqLoadedHiddenKey: "",
    reqScopeThumbInitialized: false,
    reqRangeThumbInitialized: false,
    reqModeThumbInitialized: false,
    leaderScope: "current",
    leaderSort: loadLeaderSort(),
    leaderVendorsOpen: false,
    leaderRange: null,
    leaderData: null,
    leaderLoading: "",
    leaderSeq: 0,
    leaderTimer: null,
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

  const FIXED_REFRESH_MINUTES = [2, 5, 10, 15, 30, 60];
  const RANDOM_TIERS = {
    rapid: { base: "2–5m", idleMax: "12m", labelKey: "tierRapid" },
    quick: { base: "5–10m", idleMax: "24m", labelKey: "tierQuick" },
    active: { base: "12–24m", idleMax: "58m", labelKey: "tierActive" },
    balanced: { base: "20–40m", idleMax: "96m", labelKey: "tierBalanced" },
    relaxed: { base: "40–70m", idleMax: "150m", labelKey: "tierRelaxed" },
  };

  function normalizeRandomTier(tier) {
    return Object.prototype.hasOwnProperty.call(RANDOM_TIERS, tier) ? tier : "balanced";
  }

  function normalizeFixedMinutes(value) {
    const mins = Number(value);
    return FIXED_REFRESH_MINUTES.includes(mins) ? mins : 30;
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

  function formatLastSuccessTimestamp(iso) {
    if (!iso) return "";
    const ms = Date.parse(iso);
    if (Number.isNaN(ms)) return "";
    const d = new Date(ms);
    const now = new Date();
    const pad2 = (n) => String(n).padStart(2, "0");
    const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    const sameYear = d.getFullYear() === now.getFullYear();
    const sameDay =
      sameYear && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    if (sameDay) return hm;
    const md = `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    if (sameYear) return `${md} ${hm}`;
    return `${d.getFullYear()}-${md} ${hm}`;
  }

  function formatExactLocalTime(iso) {
    if (!iso) return "";
    const ms = Date.parse(iso);
    if (Number.isNaN(ms)) return "";
    const d = new Date(ms);
    const pad2 = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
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
    if (rangeKey === "last_180d") return dict.range180d;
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
        name: base.nameZh || base.name,
        engineBadge: base.engineBadgeZh || base.engineBadge,
        poolsBadge: base.poolsBadgeZh || base.poolsBadge,
      };
    }
    return base;
  }

  function getProviderInstallCmd(meta) {
    if (!meta) return null;
    if (IS_WINDOWS && Object.prototype.hasOwnProperty.call(meta, "installCmdWin")) {
      return meta.installCmdWin || null;
    }
    return meta.installCmd || null;
  }

  function getCliNotFoundGuidance(activePid, meta, dict) {
    if (meta.desktop) return dict.desktopGuide(meta.name);
    if (activePid === "antigravity") return dict.cliNotFoundAgy;
    if (activePid === "grok") return dict.cliNotFoundGrok;
    if (activePid === "kimi") return dict.cliNotFoundKimi;
    if (activePid === "minimax") return dict.cliNotFoundMinimax;
    if (activePid === "codebuddy") return dict.cliNotFoundCodebuddy;
    if (activePid === "qoder") return dict.cliNotFoundQoder;
    if (activePid === "trae") return dict.cliNotFoundTrae;
    if (activePid === "commandcode") return dict.cliNotFoundCommandcode;
    if (activePid === "dsh") return dict.cliNotFoundDsh;
    return dict.cliNotFoundInstall(meta.name, meta.loginCmd);
  }

  function buildExternalArrowSvg(size = 11) {
    return `<svg class="ext-arrow-icon" viewBox="0 0 14 14" width="${size}" height="${size}" fill="none" aria-hidden="true"><path d="M4.2 9.8 9.8 4.2M5.4 4.2h4.4v4.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function buildCopyCmdButtonHtml(cmd, dict) {
    if (!cmd) return "";
    const title = dict.copyCmdTitle(cmd);
    return `
      <button type="button" class="install-cmd install-cmd-btn" data-copy-cmd="${escapeHtml(cmd)}" title="${escapeHtml(title)}" aria-label="${escapeHtml(title)}">
        <span class="install-cmd-text">${escapeHtml(cmd)}</span>
        <span class="install-cmd-copy" aria-hidden="true">
          <svg class="cmd-icon-copy" viewBox="0 0 16 16" width="11" height="11" fill="none">
            <rect x="5.4" y="5.4" width="7.8" height="7.8" rx="1.7" stroke="currentColor" stroke-width="1.45"/>
            <path d="M10.6 5.4V3.9c0-.9-.7-1.6-1.6-1.6H3.9c-.9 0-1.6.7-1.6 1.6V9c0 .9.7 1.6 1.6 1.6h1.5" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/>
          </svg>
          <svg class="cmd-icon-check" viewBox="0 0 16 16" width="11" height="11" fill="none">
            <path d="M3.4 8.4l3 3 6.2-6.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>
      </button>
    `;
  }

  async function copyTextToClipboard(text) {
    const value = String(text || "");
    if (!value) return false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(value);
        return true;
      } catch (_) {
        // Fallback for WebViews where Clipboard API requires additional permission.
      }
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      ta.style.pointerEvents = "none";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return !!ok;
    } catch (_) {
      return false;
    }
  }

  function wireCopyCmdButtons(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll(".install-cmd-btn[data-copy-cmd]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const cmd = btn.dataset.copyCmd || "";
        const ok = await copyTextToClipboard(cmd);
        if (!ok) return;
        const dict = t();
        btn.classList.add("copied");
        btn.dataset.copiedLabel = dict.copiedShort;
        if (btn._copyResetTimer) {
          clearTimeout(btn._copyResetTimer);
        }
        btn._copyResetTimer = setTimeout(() => {
          btn.classList.remove("copied");
          delete btn.dataset.copiedLabel;
          btn._copyResetTimer = null;
        }, 1600);
      });
    });
  }

  async function handleOpenInstallPage(providerId) {
    const pid = providerId || getActiveProvider();
    try {
      await invoke("open_provider_install_page", {
        provider: pid,
        lang: state.lang,
      });
    } catch (err) {
      state.uiError = t().openInstallFailed(err);
      syncChromeStatus(state.view);
    }
  }

  async function handleRecheckMissingCli(providerId, btnEl) {
    const pid = providerId || getActiveProvider();
    const dict = t();
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = dict.recheckingCliBtn;
    }
    const startedAt = Date.now();
    try {
      await handleManualRefresh();
      const latest = await invoke("get_state");
      if (latest) {
        renderAll(latest);
      }
      const pState = getProviderState(latest || state.view, pid);
      if (!pState?.detected_path) {
        const elapsed = Date.now() - startedAt;
        if (elapsed < 260) {
          await new Promise((r) => setTimeout(r, 260 - elapsed));
        }
        state.recheckNotFoundPid = pid;
        state.recheckNotFoundUntil = Date.now() + 1800;
        if (state.recheckNotFoundTimer) {
          clearTimeout(state.recheckNotFoundTimer);
        }
        if (state.view) {
          renderGaugeCard(state.view);
          if (state.activeView === "models") {
            renderModelsView(state.view);
          }
        }
        state.recheckNotFoundTimer = setTimeout(() => {
          state.recheckNotFoundPid = null;
          state.recheckNotFoundUntil = 0;
          state.recheckNotFoundTimer = null;
          if (state.view) {
            renderGaugeCard(state.view);
            if (state.activeView === "models") {
              renderModelsView(state.view);
            }
          }
        }, 1800);
      }
    } catch (_) {
      // handleManualRefresh already surfaces unexpected errors.
    }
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

  function getBalanceInfo(snap) {
    if (!snap) return null;
    const groups = snap.groups || [];
    if (groups.length > 0) return null;
    if (snap.balance) {
      const { recharge, bonus } = snap.balance;
      const wallets = [...recharge, ...bonus];
      return {
        amount: wallets.length ? window.formatWallets(recharge) || "—" : t().noWallets,
        bonus: window.formatWallets(bonus),
        depleted: wallets.length > 0 && wallets.every(({ balance }) =>
          balance.startsWith("-") || !/[1-9]/.test(balance.split(/[eE]/)[0])
        ),
      };
    }
    const raw = String(snap.plan || "").trim();
    const m = /^api\s*balance(?:\s*[·•:\-]\s*(.+))?$/i.exec(raw);
    if (!m) return null;
    return {
      raw,
      amount: (m[1] || "").trim(),
    };
  }

  function isBalanceMode(snap) {
    return !!getBalanceInfo(snap);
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

  function localLogsOnly() {
    return state.view?.settings?.refresh_mode === "local";
  }

  function staleQuotaTag(pState, dict) {
    if (pState?.last_error) return dict.staleFailedTag;
    if (localLogsOnly()) return dict.statusLocal;
    return pState?.detected_path ? dict.staleAge : dict.staleCliMissingTag;
  }

  function isProviderQuotaStale(pState) {
    if (!pState || !pState.snapshot || pState.refreshing || isProviderNeedsLogin(pState)) {
      return false;
    }
    if (isLocalTokenOnlyMode(pState.snapshot) && !pState.last_error) {
      return false;
    }
    const now = Date.now();
    const fetched = Date.parse(pState.snapshot.fetched_at);
    const expired = (pState.snapshot.groups || []).some((group) =>
      [group.weekly, group.five_hour].some((slot) => slot?.cycle?.end_ms > 0 && slot.cycle.end_ms <= now)
    );
    return Boolean(localLogsOnly() || pState.last_error || !pState.detected_path || expired
      || !Number.isFinite(fetched) || now - fetched > 6 * 3600_000);
  }

  function getProviderStaleReason(pState, meta, dict) {
    if (pState?.last_error) return String(pState.last_error);
    if (localLogsOnly() || pState?.detected_path) return staleQuotaTag(pState, dict);
    return dict.staleMissingCliHint(meta.cliName);
  }

  function formatStaleGaugeFootText(pState, dict) {
    const iso = pState?.snapshot?.fetched_at;
    const lastTime = iso ? formatLastSuccessTimestamp(iso) : "";
    const lastRel = iso ? formatRelativeTime(iso) : "";
    return lastTime
      ? dict.staleGaugeFoot(`${lastTime} (${lastRel})`)
      : `${dict.kpiStale} · ${staleQuotaTag(pState, dict)}`;
  }

  function formatPoolsStaleBannerText(pState, dict) {
    const iso = pState?.snapshot?.fetched_at;
    const lastTime = iso ? formatLastSuccessTimestamp(iso) : "";
    const lastRel = iso ? formatRelativeTime(iso) : "";
    const failTag = staleQuotaTag(pState, dict);
    return lastTime
      ? `${dict.staleGaugeFoot(`${lastTime} (${lastRel})`)} · ${failTag}`
      : `${dict.kpiStale} · ${failTag}`;
  }

  function buildStaleGaugeFootHtml(pState, meta, dict, extraNote = "") {
    const staleReason = getProviderStaleReason(pState, meta, dict);
    const exact = pState?.snapshot?.fetched_at
      ? formatExactLocalTime(pState.snapshot.fetched_at)
      : "";
    const title = [exact ? dict.lastSuccessPrefix(exact) : "", extraNote, staleReason]
      .filter(Boolean)
      .join(" · ");
    return `<div class="gauge-foot-pill is-stale" id="gauge-stale-foot" title="${escapeHtml(title)}">
      <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
        <path d="M8 2.4 14 13H2L8 2.4Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M8 6.2v3.1M8 11.1v.3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      </svg>
      <span>${escapeHtml(formatStaleGaugeFootText(pState, dict))}</span>
    </div>`;
  }

  function buildPoolsStaleBannerHtml(pState, meta, dict) {
    const staleReason = getProviderStaleReason(pState, meta, dict);
    return `<div class="pools-stale-bar" title="${escapeHtml(staleReason)}">
      <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
        <path d="M8 2.4 14 13H2L8 2.4Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M8 6.2v3.1M8 11.1v.3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      </svg>
      <span>${escapeHtml(formatPoolsStaleBannerText(pState, dict))}</span>
    </div>`;
  }

  function refreshStaleRelativeTimes(view) {
    if (!view) return;
    const dict = t();
    const activePid = getActiveProvider(view);
    const pState = getProviderState(view, activePid);
    if (!isProviderQuotaStale(pState)) return;
    const gaugeFootSpan = document.querySelector("#gauge-stale-foot > span");
    if (gaugeFootSpan) {
      gaugeFootSpan.textContent = formatStaleGaugeFootText(pState, dict);
    }
    const poolsBannerSpan = document.querySelector("#pools-card .pools-stale-bar > span");
    if (poolsBannerSpan) {
      poolsBannerSpan.textContent = formatPoolsStaleBannerText(pState, dict);
    }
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
      LOCAL_TOKEN_PROVIDERS.has(snap.provider) ||
      snap.source === "official_codebuddy_cli_local" ||
      snap.source === "official_qoder_cli_local" ||
      snap.source === "official_trae_cli_local" ||
      snap.source === "official_commandcode_cli_local" ||
      snap.source === "official_dsh_cli_local"
    );
  }

  function getLocalOnlyDesc(providerId, dict) {
    const meta = getProviderMeta(providerId);
    if (state.lang === "zh") {
      return meta.localOnlyDescZh || dict.localOnlyDesc;
    }
    return meta.localOnlyDescEn || dict.localOnlyDesc;
  }

  function getLocalOnlySub(providerId, dict) {
    const meta = getProviderMeta(providerId);
    if (state.lang === "zh") {
      return meta.localOnlySubZh || dict.obsidianLocalOnlySub;
    }
    return meta.localOnlySubEn || dict.obsidianLocalOnlySub;
  }

  function getProviderSessionCount(report, providerId) {
    if (!report) return 0;
    return PROVIDERS.includes(providerId) ? Number(report[`${providerId}_sessions`] || 0) : 0;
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

  function isBalanceDepleted(balInfo) {
    if (balInfo?.depleted != null) return balInfo.depleted;
    if (!balInfo || !balInfo.amount) return false;
    const numeric = parseFloat(String(balInfo.amount).replace(/[^0-9.+-]/g, ""));
    return Number.isFinite(numeric) && numeric <= 0;
  }

  function getProviderBadgeSummary(pState) {
    if (isProviderNeedsLogin(pState)) return null;
    const snap = pState?.snapshot;
    if (!snap) return null;
    const balInfo = getBalanceInfo(snap);
    if (balInfo) {
      return {
        text: t().apiBalanceBadge,
        pct: null,
        low: isBalanceDepleted(balInfo),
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
      return "~/.gemini · ~/.codex · ~/.claude · ~/.grok · ~/.kimi-code · ~/.minimax · ~/.codebuddy · ~/.qoder / ~/.qoder-cn · ~/.trae/cli · ~/.commandcode · ~/.workbuddy · DoubaoWork · ~/.dsh/sessions";
    }
    return getProviderMeta(getActiveProvider()).logHint;
  }

  function getEffectiveTokenSource() {
    if (state.tokenScope === "all") {
      if (["all", "gemini", ...PROVIDERS].includes(state.tokenSource)) {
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

  function getActiveTokenProviderArg() {
    return state.tokenScope === "all" ? "all" : getActiveProvider();
  }

  function getActiveRangeData() {
    if (state.tokenRange === "last_180d") {
      const entry = state.token180dCache.get(getActiveTokenProviderArg());
      return entry?.summary || null;
    }
    if (!state.tokenReport) return null;
    return state.tokenReport[state.tokenRange] || state.tokenReport.last_7d || null;
  }

  function isActiveRangeScanning() {
    return state.tokenRange === "last_180d"
      ? Boolean(state.token180dScanning || state.tokenScanning)
      : Boolean(state.tokenScanning);
  }

  function isActiveRangeLoading() {
    if (state.tokenRange === "last_180d") {
      return Boolean(state.token180dScanning && !getActiveRangeData());
    }
    return Boolean(state.tokenScanning && !state.tokenReport);
  }

  function getSourceTotalsByKey(rangeData, key) {
    if (!rangeData) return null;
    if (key === "gemini" || PROVIDERS.includes(key)) return rangeData[key] || null;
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
    if (s === "qoder") return "Qoder";
    if (s === "trae") return "TRAE";
    if (s === "commandcode") return "CmdCode";
    if (s === "workbuddy") return "WorkBuddy";
    if (s === "doubaowork") return t().srcDoubaowork;
    if (s === "dsh") return "DSH";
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
    document.documentElement.lang = dict.htmlLang;

    $("nav-overview-label").textContent = dict.navOverview;
    $("nav-models-label").textContent = dict.navModels;
    const navShareLbl = $("nav-share-label");
    if (navShareLbl) navShareLbl.textContent = dict.navShare;
    const navReqLbl = $("nav-requests-label");
    if (navReqLbl) navReqLbl.textContent = dict.navRequests;
    $("nav-settings-label").textContent = dict.navSettings;
    $("btn-replay-label").textContent = dict.replay;

    const reqScopeAllLbl = $("req-scope-all-label");
    if (reqScopeAllLbl) {
      reqScopeAllLbl.textContent = dict.reqScopeAll;
      reqScopeAllLbl.title = dict.scopeAllLogs;
    }
    const rrToday = $("req-range-today");
    if (rrToday) rrToday.textContent = dict.reqRangeToday;
    const rr24h = $("req-range-24h");
    if (rr24h) rr24h.textContent = dict.reqRange24h;
    const rr7d = $("req-range-7d");
    if (rr7d) rr7d.textContent = dict.reqRange7d;
    const rr30d = $("req-range-30d");
    if (rr30d) rr30d.textContent = dict.reqRange30d;
    const rrCycle = $("req-range-cycle");
    if (rrCycle) rrCycle.textContent = dict.quotaCycleRange;
    const rmE2e = $("req-mode-e2e");
    if (rmE2e) {
      rmE2e.textContent = dict.reqModeE2e;
      rmE2e.title = dict.reqModeE2eTip;
    }
    const rmDecode = $("req-mode-decode");
    if (rmDecode) {
      rmDecode.textContent = dict.reqModeDecode;
      rmDecode.title = dict.reqModeDecodeTip;
    }

    const shareScopeAllLbl = $("share-scope-all-label");
    if (shareScopeAllLbl) shareScopeAllLbl.textContent = dict.shareScopeAll;
    const r30 = $("share-range-30d");
    if (r30) r30.textContent = dict.shareRange30d;
    const r90 = $("share-range-90d");
    if (r90) r90.textContent = dict.shareRange90d;
    const r180 = $("share-range-180d");
    if (r180) r180.textContent = dict.shareRange180d;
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
    $("sidebar").setAttribute("aria-label", dict.sidebarProviders);
    $("provider-pills").setAttribute("aria-label", dict.sidebarProviders);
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
    const minimizeBtn = $("btn-minimize");
    minimizeBtn.title = dict.minimizeTitle;
    minimizeBtn.setAttribute("aria-label", dict.minimizeTitle);
    const hideBtn = $("btn-hide");
    const hasTray = state.view?.tray_available !== false;
    hideBtn.title = hasTray ? dict.hideTitle : dict.minimizeTitle;
    hideBtn.setAttribute("aria-label", hideBtn.title);

    $("refresh-all-label").textContent = dict.refreshAllLabel;
    const refreshAllBtn = $("btn-refresh-all");
    refreshAllBtn.title = dict.refreshAllTitle;
    refreshAllBtn.setAttribute("aria-label", dict.refreshAllTitle);

    const setText = (id, text) => {
      const el = $(id);
      if (el) el.textContent = text;
    };

    setText("lbl-settings-title", dict.settingsTitle);
    setText("lbl-tab-general", dict.settingsTabGeneral);
    setText("lbl-tab-menubar", IS_LINUX ? dict.settingsTabMenubarLinux : dict.settingsTabMenubar);
    setText("lbl-tab-clis", dict.settingsTabClis);
    setText("lbl-group-appearance", dict.settingsGroupAppearance);
    setText("lbl-group-alerts", dict.settingsGroupAlerts);
    setText("lbl-group-tray-quota", dict.settingsGroupTrayQuota);
    setText("lbl-group-tray-tokens", dict.settingsGroupTrayTokens);

    setText("lbl-language", dict.settingsLanguage);
    setText("btn-lang-auto", dict.langAuto);
    setText("lbl-theme", dict.settingsTheme);
    setText("btn-theme-system", dict.themeSystem);
    setText("btn-theme-light", dict.themeLight);
    setText("btn-theme-dark", dict.themeDark);
    syncThemeControls();

    setText("lbl-refresh", dict.settingsRefresh);
    const grpRandom = $("optgrp-refresh-random");
    if (grpRandom) grpRandom.label = dict.refreshGroupRandom;
    const grpFixed = $("optgrp-refresh-fixed");
    if (grpFixed) grpFixed.label = dict.refreshGroupFixed;
    const grpManual = $("optgrp-refresh-manual");
    if (grpManual) grpManual.label = dict.refreshGroupManual;
    for (const [tier, meta] of Object.entries(RANDOM_TIERS)) {
      setText(
        `opt-refresh-random-${tier}`,
        dict.refreshOptRandom(dict[meta.labelKey], meta.base, tier === "balanced")
      );
    }
    for (const mins of FIXED_REFRESH_MINUTES) {
      setText(`opt-refresh-fixed-${mins}`, dict.refreshOptFixed(mins));
    }
    setText("opt-refresh-manual", dict.refreshOptManual);
    setText("opt-refresh-local", dict.refreshOptLocal);
    if (!state.view) {
      const defMeta = RANDOM_TIERS.balanced;
      setText("help-refresh", dict.helpRefreshRandomShort(defMeta.base, defMeta.idleMax));
    }

    setText("lbl-alert", dict.settingsAlert);
    setText("lbl-alert-threshold", dict.alertThresholdLabel);
    setText("btn-test-alert", dict.alertTestBtn);
    setText("help-alert", dict.helpAlert);
    setText("lbl-launch-at-login", dict.launchAtLoginLabel);
    setText("sub-launch-at-login", hasTray ? dict.launchAtLoginSub : dict.launchMinimized);
    setText(
      "lbl-hide-dock-icon",
      IS_MAC ? dict.hideDockIconLabel : dict.hideTaskbarIconLabel
    );
    setText(
      "sub-hide-dock-icon",
      !hasTray ? dict.trayUnavailable : IS_MAC ? dict.hideDockIconSub : dict.hideTaskbarIconSub
    );
    setText("lbl-mask-account", dict.maskAccountLabel);
    setText("sub-mask-account", dict.maskAccountSub);

    setText("lbl-tray-preview", IS_LINUX ? dict.trayPreviewLabelLinux : dict.trayPreviewLabel);
    setText("lbl-tray-display", dict.settingsTrayDisplay);
    setText("btn-tray-mode-off", dict.trayModeOff);
    setText("btn-tray-mode-follow", dict.trayModeFollow);
    setText("btn-tray-mode-custom", dict.trayModeCustom);
    setText("lbl-tray-metric", dict.trayMetricLabel);
    setText("sub-tray-metric", IS_LINUX ? dict.trayMetricSubLinux : dict.trayMetricSub);
    setText("btn-tray-metric-weekly", dict.trayMetricWeekly);
    setText("btn-tray-metric-session", dict.trayMetricSession);
    setText("btn-tray-metric-lowest", dict.trayMetricLowest);
    setText("lbl-tray-tokens", dict.trayTokensLabel);
    setText("lbl-tray-tokens-sub", dict.trayTokensSub);

    setText("lbl-visible-providers", dict.settingsVisibleProviders);
    setText("lbl-cli-paths", dict.cliPathsTitle);
    setText("lbl-cli-retention", dict.retentionSettingsTitle);
    setText("btn-open-retention-guide", dict.retentionSettingsBtn);
    setText("retention-modal-title", dict.retentionModalTitle);
    setText("retention-modal-sub", dict.retentionModalSub);
    setText("btn-retention-recheck", dict.retentionModalRecheck);
    setText("lbl-updates", dict.settingsUpdates);
    setText("lbl-auto-updates", dict.autoUpdatesLabel);
    setText("sub-auto-updates", dict.autoUpdatesSub);
    setText("lbl-update-proxy", dict.updateProxyLabel);
    setText("btn-proxy-system", dict.updateProxySystem);
    setText("btn-proxy-custom", dict.updateProxyCustom);
    setText("btn-proxy-direct", dict.updateProxyDirect);
    setText("btn-save-proxy", dict.saveBtn);
    setText("btn-open-release", dict.updateReleaseBtn);
    setText("trust-title", dict.trustTitle);
    setText("trust-desc", dict.trustDesc);

    const setPlaceholder = (id, text) => {
      const el = $(id);
      if (el) el.placeholder = text;
    };
    setPlaceholder("opt-agy-path", dict.cliPathPlaceholder("agy"));
    setPlaceholder("opt-codex-path", dict.cliPathPlaceholder("codex"));
    setPlaceholder("opt-claude-path", dict.cliPathPlaceholder("claude"));
    setPlaceholder("opt-grok-path", dict.cliPathPlaceholder("grok"));
    setPlaceholder("opt-kimi-path", dict.cliPathPlaceholder("kimi"));
    setPlaceholder("opt-minimax-path", dict.cliPathPlaceholder("mmx"));
    setPlaceholder("opt-codebuddy-path", dict.cliPathPlaceholder("codebuddy"));
    setPlaceholder("opt-qoder-path", dict.cliPathPlaceholder("qodercli"));
    setPlaceholder("opt-trae-path", dict.cliPathPlaceholder("traecli"));
    const doubaoName = getProviderMeta("doubaowork").name;
    document.querySelectorAll("#prov-doubaowork .prov-name, [data-vis-provider='doubaowork'] span:first-of-type").forEach((el) => {
      el.textContent = doubaoName;
    });
    setPlaceholder("opt-commandcode-path", dict.cliPathPlaceholder("command-code"));
    setPlaceholder("opt-dsh-path", dict.cliPathPlaceholder("dsh"));
    setText("btn-save-paths", dict.saveBtn);
    setText("btn-back", dict.backBtn);
    setText("btn-quit", dict.quitBtn);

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
    if ((ensureVisible || !state.sidebarThumbInitialized) && typeof activeItem.scrollIntoView === "function") {
      activeItem.scrollIntoView({
        block: "nearest",
        behavior: snap ? "auto" : "smooth",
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

    const addMoreBtn = $("btn-add-more-providers");
    if (addMoreBtn) {
      if (hidden.length > 0) {
        const lbl = $("sidebar-add-more-label");
        if (lbl) lbl.textContent = dict.sidebarAddMore;
        const iconsEl = $("sidebar-add-more-icons");
        if (iconsEl) {
          iconsEl.innerHTML = hidden
            .slice(0, 4)
            .map((pid) => {
              const m = getProviderMeta(pid);
              return `<img class="sidebar-add-more-icon" src="${escapeHtml(m.iconSrc)}" width="12" height="12" alt="" />`;
            })
            .join("");
        }
        addMoreBtn.title = dict.sidebarManageTitle;
        addMoreBtn.setAttribute("aria-label", dict.sidebarManageTitle);
        addMoreBtn.classList.remove("hidden");
      } else {
        addMoreBtn.classList.add("hidden");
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

      const meta = getProviderMeta(pid);
      const staleQuota = isProviderQuotaStale(pState);

      dot.className = "prov-dot";
      if (refreshing) {
        dot.classList.add("refreshing");
      } else if (pState?.last_error || staleQuota) {
        dot.classList.add("warn");
      } else if (detected || isLocalTokenOnlyMode(pState?.snapshot)) {
        dot.classList.add("detected");
      } else {
        dot.classList.add("missing");
      }

      const summary = getProviderBadgeSummary(pState);
      if (summary) {
        pctEl.textContent = summary.text;
        pctEl.classList.remove("hidden", "loading");
        pctEl.classList.toggle("low", !staleQuota && summary.low);
        pctEl.classList.toggle("stale", staleQuota);
      } else if (refreshing) {
        pctEl.textContent = "···";
        pctEl.classList.remove("hidden", "low", "stale");
        pctEl.classList.add("loading");
      } else {
        pctEl.textContent = "";
        pctEl.classList.add("hidden");
        pctEl.classList.remove("low", "loading", "stale");
      }

      if (subEl) {
        const planInfo = formatPlanTier(pState?.snapshot?.plan, pid);
        subEl.classList.toggle("is-stale", staleQuota);
        if (refreshing && !summary) {
          subEl.textContent = `${dict.checkingShort}…`;
        } else if (staleQuota) {
          subEl.textContent = dict.kpiStale;
        } else if (pState?.snapshot?.balance) {
          subEl.textContent = getBalanceInfo(pState.snapshot)?.amount || dict.apiBalanceChip;
        } else if (isLocalTokenOnlyMode(pState?.snapshot) && pid === "dsh") {
          subEl.textContent = dict.obsidianLocalOnly;
        } else if (planInfo) {
          subEl.textContent = planInfo.label;
        } else if (!detected) {
          subEl.textContent = localLogsOnly() ? dict.refreshOptLocal : (getProviderMeta(pid).desktop ? dict.cliNotDetected : dict.sidebarNotInstalledSub);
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
          barEl.classList.toggle("low", !staleQuota && summary.low);
          barEl.classList.toggle("stale", staleQuota);
          if (track) track.classList.remove("scanning");
        } else if (refreshing) {
          barEl.style.width = "0%";
          barEl.classList.remove("low", "stale");
          if (track) track.classList.add("scanning");
        } else {
          barEl.style.width = "0%";
          barEl.classList.remove("low", "stale");
          if (track) track.classList.remove("scanning");
        }
      }

      const baseTitle = pState.detected_path
        ? `${meta.name} (${pState.detected_path})`
        : isLocalTokenOnlyMode(pState?.snapshot)
          ? `${meta.name} · ${meta.poolsBadge} (${meta.logHint})`
          : `${meta.name} · ${localLogsOnly() ? dict.refreshOptLocal : dict.cliNotDetected}`;
      const staleTimeNote =
        staleQuota && pState?.snapshot?.fetched_at
          ? ` · ${dict.lastSuccessPrefix(formatLastSuccessTimestamp(pState.snapshot.fetched_at))}`
          : "";
      btn.title = pState?.last_error
        ? `${baseTitle}${staleTimeNote} — ${pState.last_error}`
        : `${baseTitle}${staleTimeNote}`;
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
      const fallbackAccountLabel = isLocalTokenOnlyMode(effectiveSnap) || effectiveSnap?.balance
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

    const refresh = $("btn-refresh");
    refresh.title = LOCAL_TOKEN_PROVIDERS.has(activePid)
      ? dict.refreshLocal(meta.name) : dict.refreshTitle(meta.cliName);
    refresh.setAttribute("aria-label", refresh.title);

    const planEl = $("tag-plan");
    const planInfo = formatPlanTier(effectiveSnap?.plan, activePid);
    if (planInfo) {
      planEl.className = `tag-pill tag-plan ${planInfo.tierClass}`;
      planEl.innerHTML = `${planInfo.icon}<span class="tag-text">${escapeHtml(planInfo.label)}</span>`;
      planEl.title = effectiveSnap?.balance
        ? dict.apiBalanceChip
        : isLocalTokenOnlyMode(effectiveSnap)
          ? getLocalOnlySub(activePid, dict)
          : dict.planTooltip(meta.engineBadge, planInfo.raw);
    } else {
      planEl.className = "tag-pill tag-plan hidden";
      planEl.textContent = "";
      planEl.title = "";
    }

    const healthy =
      !isProviderQuotaStale(pState) &&
      !pState?.last_error &&
      !pState?.refreshing &&
      (!!pState?.detected_path || isLocalTokenOnlyMode(effectiveSnap));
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
    const showCycle = state.quotaCycleMode && state.activeView === "overview";
    const cycleUsage = showCycle ? getQuotaCycleAnalytics(currentQuotaCycleReport()) : null;
    const heroTotals = showCycle ? cycleUsage.summary?.totals : totals;
    const balInfo = getBalanceInfo(effectiveSnap);
    const isLocalOnly = isLocalTokenOnlyMode(effectiveSnap);
    const isMinimaxNo5h =
      activePid === "minimax" && !!primary?.weekly && !primary?.five_hour;
    const isStaleCached = Boolean(effectiveSnap && isProviderQuotaStale(pState));
    const staleReason = isStaleCached ? getProviderStaleReason(pState, meta, dict) : "";
    const staleTitle =
      isStaleCached && effectiveSnap?.fetched_at
        ? `${dict.lastSuccessPrefix(formatExactLocalTime(effectiveSnap.fetched_at))} — ${staleReason}`
        : staleReason;
    const quotaLoading = !!(pState?.refreshing && !primary && !balInfo && !isLocalOnly);
    const activeScanning = isActiveRangeScanning();
    const tokenLoading = !showCycle && !!(
      activeScanning &&
      !totals &&
      (state.tokenRange === "last_180d" || state.showTokenLoading)
    );

    const tokVal = heroTotals
      ? `${cycleUsage?.partial ? "≥" : ""}${formatTokens(heroTotals.total_tokens)}`
      : (showCycle ? state.quotaCycleLoadingKey : activeScanning)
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
      const localRangeTotals =
        state.tokenScope === "all"
          ? getSourceTotalsByKey(rangeData, activePid) || totals
          : totals;
      const localSessions = state.tokenReport
        ? getProviderSessionCount(state.tokenReport, activePid)
        : null;
      const localTurns = localRangeTotals ? Number(localRangeTotals.turns || 0) : null;
      slot1ValRowHtml = tokenLoading
        ? `<span class="skel kpi-val-skel"></span>`
        : `<span class="kpi-val">${escapeHtml(
            localSessions != null ? String(localSessions) : activeScanning ? "…" : "--"
          )}</span>`;
      slot1Label = dict.kpiLocalSessions;
      slot2ValRowHtml = tokenLoading
        ? `<span class="skel kpi-val-skel"></span>`
        : `<span class="kpi-val">${escapeHtml(
            localTurns != null ? String(localTurns) : activeScanning ? "…" : "--"
          )}</span>`;
      slot2Label = dict.kpiTurns(getRangeLabel(state.tokenRange));
    } else if (activePid === "dsh" && !balInfo) {
      slot1Label = dict.cashBalance;
      slot2Label = dict.bonusBalance;
      slot1ValRowHtml = slot2ValRowHtml = quotaLoading
        ? `<span class="skel kpi-val-skel"></span>`
        : `<span class="kpi-val">—</span>`;
    } else if (balInfo) {
      const balDepleted = isBalanceDepleted(balInfo);
      const balBadge = isStaleCached
        ? `<span class="kpi-badge stale" title="${escapeHtml(staleTitle)}">${escapeHtml(dict.kpiStale)}</span>`
        : balDepleted
          ? `<span class="kpi-badge critical">${escapeHtml(dict.kpiLow)}</span>`
          : `<span class="kpi-badge ok">${escapeHtml(dict.apiBalanceBadge)}</span>`;
      slot1ValRowHtml = `<span class="kpi-val">${escapeHtml(balInfo.amount || "--")}</span>${balBadge}`;
      slot1Label = effectiveSnap.balance ? dict.cashBalance : dict.apiBalanceTitle;
      const secondary = effectiveSnap.balance ? balInfo.bonus || "—" : dict.noLimitVal;
      slot2ValRowHtml = `<span class="kpi-val">${escapeHtml(secondary)}</span>`;
      slot2Label = effectiveSnap.balance ? dict.bonusBalance : dict.noFiveHourLimit;
    } else {
      const fiveVal = isMinimaxNo5h
        ? dict.noLimitVal
        : fivePct != null
          ? formatCompactPct(fivePct)
          : "--";
      const wkVal = wkPct != null ? formatCompactPct(wkPct) : "--";

      const wkBadge =
        wkPct != null
          ? isStaleCached
            ? `<span class="kpi-badge stale" title="${escapeHtml(staleTitle)}">${escapeHtml(dict.kpiStale)}</span>`
            : wkPct <= 5
              ? `<span class="kpi-badge critical">${escapeHtml(dict.kpiCritical)}</span>`
              : `<span class="kpi-badge ${wkPct > Math.max(35, maxAlertThreshold) ? "ok" : ""}">${
                  escapeHtml(wkPct > Math.max(35, maxAlertThreshold) ? dict.kpiHealthy : dict.kpiLow)
                }</span>`
          : "";

      const fiveBadge =
        fivePct == null
          ? ""
          : wkPct == null
            ? isStaleCached
              ? `<span class="kpi-badge stale" title="${escapeHtml(staleTitle)}">${escapeHtml(dict.kpiStale)}</span>`
              : fivePct <= 5
                ? `<span class="kpi-badge critical">${escapeHtml(dict.kpiCritical)}</span>`
                : `<span class="kpi-badge ${fivePct > Math.max(35, maxAlertThreshold) ? "ok" : ""}">${
                    escapeHtml(fivePct > Math.max(35, maxAlertThreshold) ? dict.kpiHealthy : dict.kpiLow)
                  }</span>`
            : !isStaleCached && fivePct <= maxAlertThreshold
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
          <span class="kpi-label">${escapeHtml(cycleUsage?.all ? dict.quotaCycleCombined : dict.kpiTokens(showCycle ? dict.quotaCycleRange : getRangeLabel(state.tokenRange)))}</span>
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
    card.classList.remove("is-stale");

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
          ${buildCopyCmdButtonHtml(meta.loginCmd, dict)}
          <div class="gauge-state-actions">
            <button type="button" class="pill-btn-dark pill-btn-sm" id="btn-inline-check" ${pState?.refreshing ? "disabled" : ""}>
              ${escapeHtml(pState?.refreshing ? dict.checkingBtn(meta.cliName) : dict.recheckBtn)}
            </button>
          </div>
        </div>
      `;
      wireCopyCmdButtons(card);
      const btn = $("btn-inline-check");
      if (btn) btn.addEventListener("click", () => handleManualRefresh());
      return;
    }

    // Case 1: Pay-as-you-go API balance, API Key / cloud API billing mode, Team plan without personal quota window, or Local Token mode (e.g. CodeBuddy)
    const balInfo = getBalanceInfo(snap);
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
        ? (snap.balance ? dict.cashBalance : dict.apiBalanceTitle)
        : isLocalOnly
          ? dict.localOnlyTitle
          : isTeam
            ? dict.teamPlanTitle
            : /api\s*key/i.test(planLabel)
              ? dict.apiKeyTitle
              : planLabel;
      const stateDesc = isBalance
        ? (snap.balance ? `${dict.bonusBalance} · ${balInfo.bonus || "—"}` : dict.apiBalanceDesc)
        : isLocalOnly
          ? getLocalOnlyDesc(activePid, dict)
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
      const isStaleCached = isProviderQuotaStale(pState);
      const staleReason = isStaleCached ? getProviderStaleReason(pState, meta, dict) : "";
      card.classList.toggle("is-stale", isStaleCached);
      const staleChipHtml = isStaleCached
        ? `<span class="kpi-badge stale gauge-stale-chip" id="gauge-stale-badge" title="${escapeHtml(staleReason)}">${escapeHtml(dict.kpiStale)}</span>`
        : "";
      const staleFootHtml = isStaleCached ? buildStaleGaugeFootHtml(pState, meta, dict) : "";
      card.innerHTML = `
        <div class="card-head">
          <h2 class="card-title">${escapeHtml(dict.gaugeTitle)}</h2>
          <div class="gauge-head-right">
            ${staleChipHtml}
            <span class="chip-muted">${escapeHtml(planLabel)}</span>
          </div>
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
        ${staleFootHtml}
      `;
      const btn = $("btn-inline-check");
      if (btn) btn.addEventListener("click", () => handleManualRefresh());
      return;
    }

    // Case 2: CLI not installed & no cached quota
    if (!primary && localLogsOnly()) {
      state.lastGaugePct = null;
      card.innerHTML = `<div class="card-head"><h2 class="card-title">${escapeHtml(dict.refreshOptLocal)}</h2></div>
        <div class="gauge-empty">${escapeHtml(dict.helpRefreshLocalShort)}</div>`;
      return;
    }
    if (!primary && !pState?.detected_path) {
      state.lastGaugePct = null;
      const guidance = getCliNotFoundGuidance(activePid, meta, dict);
      const installCmd = getProviderInstallCmd(meta);
      const showNotFoundFeedback =
        state.recheckNotFoundPid === activePid && Date.now() < state.recheckNotFoundUntil;
      const recheckLabel = pState?.refreshing
        ? dict.recheckingCliBtn
        : showNotFoundFeedback
          ? dict.stillNotFoundBtn
          : dict.recheckCliBtn;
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
          <span class="gauge-state-title">${escapeHtml(meta.desktop ? dict.desktopMissing(meta.name) : dict.cliNotFoundTitle(meta.name))}</span>
          <p class="gauge-empty-sub">${escapeHtml(guidance)}</p>
          ${buildCopyCmdButtonHtml(installCmd, dict)}
          <div class="gauge-state-actions">
            <button type="button" class="pill-btn-dark pill-btn-sm pill-btn-icon" id="btn-inline-install" title="${escapeHtml(dict.installGuideTitle(meta.name))}">
              <span>${escapeHtml(dict.installGuideBtn)}</span>
              ${buildExternalArrowSvg(11)}
            </button>
            <button type="button" class="pill-btn-light pill-btn-sm ${showNotFoundFeedback ? "is-muted-feedback" : ""}" id="btn-inline-recheck" ${pState?.refreshing ? "disabled" : ""}>
              ${escapeHtml(recheckLabel)}
            </button>
          </div>
          <button type="button" class="gauge-link-btn ${meta.desktop ? "hidden" : ""}" id="btn-inline-settings">
            ${escapeHtml(dict.setCustomPathLink)}
          </button>
        </div>
      `;
      wireCopyCmdButtons(card);
      const installBtn = $("btn-inline-install");
      if (installBtn) {
        installBtn.addEventListener("click", () => handleOpenInstallPage(activePid));
      }
      const recheckBtn = $("btn-inline-recheck");
      if (recheckBtn) {
        recheckBtn.addEventListener("click", () =>
          handleRecheckMissingCli(activePid, recheckBtn)
        );
      }
      const settingsBtn = $("btn-inline-settings");
      if (settingsBtn) {
        settingsBtn.addEventListener("click", () =>
          openSettingsTab("clis", { openCliPaths: true })
        );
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

    const isStaleCached = isProviderQuotaStale(pState);
    const staleReason = isStaleCached ? getProviderStaleReason(pState, meta, dict) : "";
    card.classList.toggle("is-stale", isStaleCached);

    const staleChipHtml = isStaleCached
      ? `<span class="kpi-badge stale gauge-stale-chip" id="gauge-stale-badge" title="${escapeHtml(staleReason)}">${escapeHtml(dict.kpiStale)}</span>`
      : "";

    const scanBarHtml = pState?.refreshing
      ? `<div class="card-scan-bar" aria-hidden="true"></div>`
      : "";

    const footPillHtml = isStaleCached
      ? buildStaleGaugeFootHtml(pState, meta, dict, resetText)
      : `<div class="gauge-foot-pill">
          <svg viewBox="0 0 16 16" width="12" height="12" fill="none">
            <circle cx="8" cy="8" r="5.7" stroke="#FF4522" stroke-width="1.5"/>
            <path d="M8 5v3.2l2 1.2" stroke="#FF4522" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
          <span>${escapeHtml(resetText)}</span>
        </div>`;

    card.innerHTML = `
      ${scanBarHtml}
      <div class="card-head">
        <h2 class="card-title">${escapeHtml(dict.gaugeTitle)}</h2>
        <div class="gauge-head-right">
          ${staleChipHtml}
          ${windowControlHtml}
        </div>
      </div>

      <div class="gauge-stage">
        ${buildSegmentedGaugeSvg(shouldAnimateGauge ? prevPct : pct)}
        <div class="gauge-center">
          <span class="gauge-num">${escapeHtml(formatCompactPct(shouldAnimateGauge ? prevPct : pct))}</span><span class="gauge-unit">${escapeHtml(dict.gaugeLeft)}</span>
        </div>
      </div>

      ${footPillHtml}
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

    const balInfo = getBalanceInfo(snap);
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
      badgeText = localLogsOnly() ? dict.refreshOptLocal : dict.obsidianNotInstalled;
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
              ? getLocalOnlySub(activePid, dict)
              : !pState?.detected_path
                ? (localLogsOnly() ? dict.statusLocal : (meta.desktop ? dict.cliNotDetected : dict.obsidianNotInstalledSub))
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

  function getLocalTodayYmd() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatShortModelAxisLabel(raw) {
    let s = String(raw || "").trim();
    if (!s) return "—";
    if (s.includes("/")) s = s.split("/").pop() || s;
    s = s.replace(/\[[^\]]+\]$/g, "").trim();
    s = s.replace(/[-_](?:20\d{6}|\d{6})$/, "").trim();
    const gemEffort = s.match(/^gemini\s+[\d.]+\s+([a-z0-9-]+)\s*\(([^)]+)\)$/i);
    if (gemEffort) {
      const fam = gemEffort[1];
      const effRaw = gemEffort[2].trim().toLowerCase();
      const eff =
        effRaw === "xhigh"
          ? "XH"
          : effRaw === "high"
            ? "H"
            : effRaw === "medium"
              ? "M"
              : effRaw === "low"
                ? "L"
                : effRaw.slice(0, 2).toUpperCase();
      return `${fam} ${eff}`;
    }
    const gemSimple = s.match(/^gemini[-\s]+([\d.]+)[-\s]+([a-z]+)/i);
    if (gemSimple) return `Gem ${gemSimple[1]} ${gemSimple[2].slice(0, 3)}`;
    const claudeM = s.match(/^claude[-_\s]+(opus|sonnet|haiku)[-_\s]+([\d]+)[-_]([\d]+)/i);
    if (claudeM) {
      const fam = claudeM[1][0].toUpperCase() + claudeM[1].slice(1).toLowerCase();
      return `${fam} ${claudeM[2]}.${claudeM[3]}`;
    }
    const gptM = s.match(/^gpt[-_\s]+([\d.]+)[-_\s]+([a-z0-9]+)/i);
    if (gptM) {
      const suffix = gptM[2][0].toUpperCase() + gptM[2].slice(1, 5);
      return `${gptM[1]} ${suffix}`;
    }
    const mmxM = s.match(/^minimax[-_\s]+(.+)$/i);
    if (mmxM) return mmxM[1].slice(0, 9);
    const dsM = s.match(/^deepseek[-_\s]+(.+)$/i);
    if (dsM) {
      const part = dsM[1].split("-")[0];
      const cap = part ? part[0].toUpperCase() + part.slice(1, 6) : "";
      return `DS ${cap}`;
    }
    const qwenM = s.match(/^qwen([\d.]*)[-_\s]+([a-z0-9]+)/i);
    if (qwenM) return `Qwen${qwenM[1]} ${qwenM[2].slice(0, 4).toUpperCase()}`;
    const stepM = s.match(/^step[-_\s]+([\d.]+)/i);
    if (stepM) return `Step ${stepM[1]}`;
    if (s.length <= 10) return s;
    return `${s.slice(0, 9)}…`;
  }

  function getHitToneClass(rate) {
    if (rate == null) return "";
    if (rate >= 70) return "hit-high";
    if (rate >= 35) return "hit-mid";
    return "hit-low";
  }

  function buildModelUsageSeries(rangeData, sourceTotals, effectiveSrc = getEffectiveTokenSource(), showSources = false) {
    if (!rangeData) return [];
    const rawModels = rangeData.models || [];
    const filtered =
      effectiveSrc === "all"
        ? rawModels
        : rawModels.filter((m) => String(m.source || "").toLowerCase() === effectiveSrc);
    const sorted = [...filtered]
      .filter((m) => (m?.totals?.total_tokens || 0) > 0)
      .sort((a, b) => (b.totals?.total_tokens || 0) - (a.totals?.total_tokens || 0))
      .slice(0, 7);
    const grandTotal =
      (sourceTotals?.total_tokens || 0) > 0
        ? sourceTotals.total_tokens
        : sorted.reduce((acc, m) => acc + (m.totals?.total_tokens || 0), 0);

    return sorted.map((m) => {
      const mt = m.totals || {};
      const hitPct = computeCacheHitRate(mt);
      const tokTotal = mt.total_tokens || 0;
      const title = showSources ? `${m.model} · ${getProviderMeta(m.source).shortName}` : m.model;
      return {
        label: formatShortModelAxisLabel(m.model),
        detail: title,
        title,
        value: tokTotal,
        cacheHitPct: hitPct,
        sharePct: grandTotal > 0 ? (tokTotal / grandTotal) * 100 : 0,
        stats: mt,
        breakdown: [],
        isModelItem: true,
        isToday: false,
      };
    });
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
        isToday: false,
      }));
    }

    const daily = rangeData.daily || [];
    const todayYmd = getLocalTodayYmd();
    const src = getEffectiveTokenSource();
    const pickVal = (d) => (src === "all" ? d.total_tokens : d[`${src}_tokens`]) || 0;
    const pickDayTotals = (d) => d ? getSourceTotalsByKey(d, src) : null;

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
      const sums = [...PROVIDERS, "gemini"].map((id) => ({
        label: formatSourceShortTag(id),
        value: slice.reduce((sum, d) => sum + (d[`${id}_tokens`] || 0), 0),
      })).filter((x) => x.value > 0);
      sums.sort((a, b) => b.value - a.value);
      return sums.length >= 2 ? sums.slice(0, 3) : [];
    };

    let series;
    if (state.tokenRange === "last_7d") {
      series = daily.map((d) => {
        const dt = parseMonthDayDate(d.date);
        const wd = dt ? dict.weekdays[dt.getDay()] : d.date;
        const mmdd = d.date.length === 10 ? d.date.slice(5) : d.date;
        const isTodayBar = d.date === todayYmd;
        const stats = sumSliceTotals([d]);
        return {
          label: isTodayBar ? dict.chartTodayBarLabel : wd,
          detail: isTodayBar ? `${dict.chartTodayBarLabel} · ${mmdd}` : mmdd,
          title: isTodayBar ? `${dict.chartTodayBarLabel} · ${mmdd}` : `${wd} · ${mmdd}`,
          value: pickVal(d),
          stats,
          cacheHitPct: computeCacheHitRate(stats),
          breakdown: collectBreakdown([d]),
          isToday: isTodayBar,
        };
      });
    } else if (state.tokenRange === "last_180d") {
      // For 180D: group into 6-7 clean calendar-month capsules so bars & labels stay crisp
      const monthGroups = [];
      const monthIndex = new Map();
      for (const item of daily) {
        const raw = String(item?.date || "");
        const ym = raw.length >= 7 ? raw.slice(0, 7) : raw || "unknown";
        let bucket = monthIndex.get(ym);
        if (!bucket) {
          bucket = { ym, items: [] };
          monthIndex.set(ym, bucket);
          monthGroups.push(bucket);
        }
        bucket.items.push(item);
      }
      const firstYm = monthGroups[0]?.ym || "";
      const lastYm = monthGroups[monthGroups.length - 1]?.ym || "";
      const crossesYear = firstYm.slice(0, 4) !== lastYm.slice(0, 4);
      const isZh = state.lang === "zh";

      series = monthGroups.map((group, idx) => {
        const slice = group.items;
        const sum = slice.reduce((acc, item) => acc + pickVal(item), 0);
        const firstRaw = slice[0]?.date || "";
        const lastRaw = slice[slice.length - 1]?.date || "";
        const yearNum = Number(group.ym.slice(0, 4));
        const monthNum = Number(group.ym.slice(5, 7));
        const shortYr = group.ym.slice(2, 4);
        let label = group.ym;
        if (monthNum >= 1 && monthNum <= 12) {
          const baseMonth = dict.monthsShort[monthNum - 1] || `${monthNum}`;
          if (crossesYear && (idx === 0 || monthNum === 1)) {
            label = isZh ? `${shortYr}/${monthNum}月` : `${baseMonth} '${shortYr}`;
          } else {
            label = baseMonth;
          }
        }
        const detail =
          firstRaw && lastRaw
            ? firstRaw === lastRaw
              ? firstRaw
              : `${firstRaw}~${lastRaw}`
            : group.ym;
        const title =
          monthNum >= 1 && monthNum <= 12 && yearNum
            ? isZh
              ? `${yearNum}年${monthNum}月 · ${detail}`
              : `${dict.monthsShort[monthNum - 1]} ${yearNum} · ${detail}`
            : detail;
        const stats = sumSliceTotals(slice);
        return {
          label,
          detail,
          title,
          value: sum,
          stats,
          cacheHitPct: computeCacheHitRate(stats),
          breakdown: collectBreakdown(slice),
          isToday: lastRaw === todayYmd,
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
          isToday: lastRaw === todayYmd,
        });
      }
    }

    const total = series.reduce((acc, it) => acc + it.value, 0);
    return series.map((it) => ({
      ...it,
      sharePct: total > 0 ? (it.value / total) * 100 : 0,
    }));
  }

  function renderHatchedCapsuleSvg(series, selectedIdx, animateBars = false, opts = {}) {
    const dict = t();
    const isModelMode = opts.mode === "models";
    const W = 432;
    const H = 176;
    const padL = 42;
    const padR = 12;
    const padT = 22;
    const padB = 24;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const maxRaw = Math.max(...series.map((s) => s.value), 1);
    const maxVal = niceAxisMax(maxRaw);
    const nonZero = series.filter((s) => s.value > 0);
    const avgVal = nonZero.length
      ? nonZero.reduce((a, b) => a + b.value, 0) / nonZero.length
      : 0;
    let peakIdx = 0;
    series.forEach((s, idx) => {
      if (s.value > series[peakIdx].value) peakIdx = idx;
    });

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
    const barW = Math.min(28, Math.max(18, slotW * 0.52));
    const rx = (barW / 2).toFixed(1);
    const minBarH = Math.max(18, barW * 0.72);

    let barsSvg = "";
    series.forEach((item, i) => {
      const cx = padL + slotW * (i + 0.5);
      const x = (cx - barW / 2).toFixed(1);
      const hasBar = item.value > 0;
      const rawH = hasBar ? (item.value / maxVal) * plotH : 0;
      const barH = hasBar ? Math.max(minBarH, rawH) : 10;
      const y = (padT + plotH - barH).toFixed(1);
      const isSelected = i === selectedIdx;
      const barStateClass = !hasBar
        ? "chart-bar-zero"
        : isSelected
          ? "chart-bar-selected"
          : "";
      const fillAttr = !hasBar ? "" : ' fill="url(#hatch-capsule)"';
      const fontSize = count > 8 ? "8.5" : count >= 6 ? "9" : "10";

      // Direct token value label above each bar (30D keeps non-peak bars quiet until hovered/selected)
      let valLabelText = "";
      let valOnlyActive = false;
      if (isModelMode) {
        valLabelText = item.value > 0 ? formatTokens(item.value) : "0";
      } else if (opts.cycle || state.tokenRange === "today") {
        valLabelText = item.value > 0 ? formatTokens(item.value) : "0";
      } else if (state.tokenRange === "last_7d" || state.tokenRange === "last_180d") {
        valLabelText = item.value > 0 ? formatAxisTokens(item.value) : "";
      } else if (item.value > 0) {
        valLabelText = formatAxisTokens(item.value);
        valOnlyActive = !isSelected && i !== peakIdx;
      }

      const valLabelY = Math.max(11, Number(y) - 6).toFixed(1);
      const valLabelSvg = valLabelText
        ? `<text class="bar-val chart-bar-val ${isSelected ? "is-selected" : ""} ${valOnlyActive ? "only-active" : ""}" x="${cx.toFixed(1)}" y="${valLabelY}" text-anchor="middle" font-size="${count > 6 ? "8.5" : "9.5"}">${escapeHtml(valLabelText)}</text>`
        : "";

      barsSvg += `
        <g class="bar-hit ${isSelected ? "selected" : ""}" data-bar-idx="${i}">
          <rect x="${(cx - slotW / 2).toFixed(1)}" y="${padT - 12}" width="${slotW.toFixed(1)}" height="${plotH + padB + 12}" fill="transparent" />
          <rect class="bar-shape ${barStateClass} ${item.partial ? "chart-bar-partial" : ""} ${animateBars ? "bar-rise" : ""}" style="--bar-idx:${i}" x="${x}" y="${y}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="${rx}" ry="${rx}"${fillAttr} />
          ${valLabelSvg}
          <text class="bar-label chart-bar-label ${item.isToday ? "is-today" : ""} ${isSelected ? "is-selected" : ""}" x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="${fontSize}">${escapeHtml(item.label)}</text>
        </g>
      `;
    });

    let avgLineBgSvg = "";
    let avgPillOverlaySvg = "";
    if (!isModelMode && avgVal > 0 && (opts.cycle || state.tokenRange !== "today")) {
      const avgY = Math.max(
        padT + 11,
        Math.min(padT + plotH - 12, padT + plotH - (avgVal / maxVal) * plotH)
      );
      const tagText = dict.avgPrefix(formatAxisTokens(avgVal));
      const tagW = Math.max(52, measurePillTextWidth(tagText) + 16);
      const tagX = W - padR - tagW + 2;
      avgLineBgSvg = `<line class="chart-avg-line" x1="${padL}" y1="${avgY.toFixed(1)}" x2="${tagX - 5}" y2="${avgY.toFixed(1)}" />`;
      avgPillOverlaySvg = `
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
        ${avgLineBgSvg}
        ${barsSvg}
        ${avgPillOverlaySvg}
      </svg>
    `;
  }

  function buildSourceTabsHtml(rangeData, cycleMode = false) {
    const dict = t();
    const activePid = getActiveProvider();
    const effectiveSrc = getEffectiveTokenSource();

    const makeTooltip = (label, key) => {
      if (cycleMode && key !== "all" && !QUOTA_CYCLE_PROVIDERS.includes(key)) {
        return `${label} · ${dict.quotaCycleOther}`;
      }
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
        { key: "qoder", label: dict.srcQoder },
        { key: "trae", label: dict.srcTrae },
        { key: "commandcode", label: dict.srcCommandcode },
        { key: "workbuddy", label: dict.srcWorkbuddy },
        { key: "doubaowork", label: dict.srcDoubaowork },
        { key: "dsh", label: dict.srcDsh },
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
    const sessCount = cycleMode ? 0 : getProviderSessionCount(state.tokenReport, activePid);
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
          : state.tokenRange === "last_180d"
            ? [40, 64, 52, 86, 70, 58, 78]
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

  function renderMiniPillsGridHtml(pillTotals, dict, opts = {}) {
    const hitPct = computeCacheHitRate(pillTotals);
    const hitStr = formatCacheHitPct(hitPct);
    const hitTone = getHitToneClass(hitPct);
    const hitTagHtml = hitStr
      ? `<span class="mini-pill-hit-tag ${hitTone}">${escapeHtml(hitStr)}</span>`
      : "";
    const clickableCls = opts.clickableCache ? "is-clickable" : "";
    const cacheTitle = opts.clickableCache ? ` title="${escapeHtml(dict.cachePillToggleTitle)}"` : "";
    const cacheAttr = opts.clickableCache ? ' data-toggle-model-hit="1" role="button" tabindex="0"' : "";

    return `
      <div class="mini-pills-grid ${opts.fadeClass || ""}" id="analytics-mini-pills">
        <div class="mini-pill-card">
          <span class="mini-pill-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
              <path d="M8 12.5V3.5M4.5 7L8 3.5 11.5 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </span>
          <div class="mini-pill-copy">
            <span class="mini-pill-lbl">${escapeHtml(dict.tokInput)}</span>
            <span class="mini-pill-val" data-pill-val="input">${escapeHtml(formatTokens(pillTotals?.input_tokens || 0))}</span>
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
            <span class="mini-pill-val" data-pill-val="output">${escapeHtml(formatTokens(pillTotals?.output_tokens || 0))}</span>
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
            <span class="mini-pill-val" data-pill-val="reason">${escapeHtml(formatTokens(pillTotals?.reasoning_tokens || 0))}</span>
          </div>
        </div>

        <div class="mini-pill-card featured ${clickableCls}"${cacheAttr}${cacheTitle}>
          <span class="mini-pill-icon" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
              <ellipse cx="8" cy="4.8" rx="4.5" ry="2" stroke="currentColor" stroke-width="1.5"/>
              <path d="M3.5 4.8v6.4c0 1.1 2 2 4.5 2s4.5-.9 4.5-2V4.8" stroke="currentColor" stroke-width="1.5"/>
            </svg>
          </span>
          <div class="mini-pill-copy">
            <span class="mini-pill-lbl" data-pill-lbl="cache">${escapeHtml(dict.tokCache)}${hitTagHtml}</span>
            <span class="mini-pill-val" data-pill-val="cache">${escapeHtml(formatTokens(pillTotals?.cached_input_tokens || 0))}</span>
          </div>
        </div>
      </div>
    `;
  }

  const QUOTA_CYCLE_PROVIDERS = ["antigravity", "codex", "claude", "grok", "kimi", "minimax"];

  function quotaCycleSource() {
    const source = getEffectiveTokenSource();
    return source === "all" && state.tokenScope === "current" ? getActiveProvider() : source;
  }

  function quotaCycleSelections(source) {
    const providers = source === "all"
      ? QUOTA_CYCLE_PROVIDERS.filter((p) => !getHiddenProviders().includes(p)
        || getProviderState(state.view, p)?.snapshot
        || getSourceTotalsByKey(state.tokenReport?.last_7d, p)?.total_tokens > 0)
      : QUOTA_CYCLE_PROVIDERS.includes(source) ? [source] : [];
    return providers.map((provider) => source === "all"
      ? { provider } : { provider, ...state.quotaCycleChoices.get(provider) });
  }

  function quotaCycleRequest() {
    const source = quotaCycleSource();
    const selections = quotaCycleSelections(source);
    const snapshots = selections.map(({ provider }) => getProviderState(state.view, provider)?.snapshot);
    const scopeKey = JSON.stringify([source, selections, snapshots.map((s) => s?.account_observed_since_ms)]);
    const key = JSON.stringify([scopeKey, state.priceStatus?.revision, snapshots.map((s) => s?.fetched_at)]);
    return { key, scopeKey, selections };
  }

  function currentQuotaCycleReport() {
    const result = state.quotaCycleReport;
    return result?.scopeKey === quotaCycleRequest().scopeKey ? result : null;
  }

  function currentQuotaCycleEntry() {
    return currentQuotaCycleReport()?.rows.find((row) => row.provider === quotaCycleSource());
  }

  async function loadQuotaCycleUsage(force = false) {
    if (!state.quotaCycleMode || state.activeView !== "overview") return;
    const { key, scopeKey, selections } = quotaCycleRequest();
    const current = currentQuotaCycleReport();
    const now = Date.now();
    const cycleEnded = current?.rows.some((row) => row.status === "ready" && row.cycle?.end_ms <= now);
    if (!force && (state.quotaCycleLoadingKey === key || (current?.key === key && now - current.at < 30_000 && !cycleEnded))) return;
    const seq = ++state.quotaCycleSeq;
    state.quotaCycleLoadingKey = key;
    clearTimeout(state.quotaCycleTimer);
    let rows = [];
    let combined = null;
    let error = false;
    try {
      if (selections.length) ({ rows, combined } = await invoke("get_quota_cycle_usage", { selections, force }));
    } catch (_) {
      error = true;
    }
    if (seq !== state.quotaCycleSeq) return;
    state.quotaCycleLoadingKey = "";
    if (!state.quotaCycleMode || quotaCycleRequest().key !== key) return;
    state.quotaCycleReport = { key, scopeKey, rows, combined, error, at: Date.now() };
    if (state.activeView === "overview") {
      renderAnalyticsCard();
      if (state.view) renderHeroRibbon(state.view);
    }
    if (selections.length) {
      const upcoming = rows.filter((row) => row.status === "ready" && row.cycle?.end_ms > Date.now())
        .map((row) => row.cycle.end_ms - Date.now());
      state.quotaCycleTimer = setTimeout(() => loadQuotaCycleUsage(), Math.max(1000, Math.min(30_000, ...upcoming)));
    }
  }

  function formatQuotaCycleTime(ms, timeOnly = false) {
    if (!Number.isFinite(ms)) return "—";
    return new Intl.DateTimeFormat(state.lang === "zh" ? "zh-CN" : "en-GB", {
      ...(timeOnly ? {} : { month: "numeric", day: "numeric" }),
      hour: "2-digit", minute: "2-digit", hour12: false,
    }).format(ms);
  }

  function quotaCycleWindowLabel(option, dict) {
    const duration = option.duration_ms;
    if (duration == null) return dict.quotaCycleUnknownWindow;
    if (duration >= 6.95 * 86_400_000 && duration <= 7.05 * 86_400_000) return dict.quotaCycleWeek;
    return duration >= 86_400_000
      ? dict.quotaCycleDays(Math.round(duration / 86_400_000))
      : dict.quotaCycleHours(Math.round(duration / 360_000) / 10);
  }

  function quotaCycleBoundary(entry, dict, showCutoff = false) {
    const cycle = entry?.cycle;
    if (!cycle) return "";
    if (cycle.kind === "reset_only") return dict.quotaCycleResetAt(formatQuotaCycleTime(cycle.end_ms));
    const start = formatQuotaCycleTime(entry.start_ms);
    if (cycle.kind === "rolling") return `${start} – ${formatQuotaCycleTime(entry.through_ms)} · ${dict.quotaCycleRolling}`;
    const end = formatQuotaCycleTime(cycle.end_ms);
    if (showCutoff && entry.status === "ready") {
      return `${cycle.inferred_start ? "≈" : ""}${start} – ${formatQuotaCycleTime(entry.through_ms)} · ${dict.quotaCycleResetAt(end)}`;
    }
    return `${cycle.inferred_start ? "≈" : ""}${start} – ${end}`;
  }

  function renderAnalyticsEstimate(totals, dict, lowerBound = false) {
    if (!totals) return "";
    const api = formatApiEstimate(totals.api_estimate, totals.turns, dict, lowerBound);
    return `<span class="analytics-api-estimate" title="${escapeHtml(api.detail)}">
      <span>${escapeHtml(dict.apiEstimate)}</span>
      <span class="analytics-api-values">${api.amounts.map((amount) =>
        `<strong>${escapeHtml(amount === "—" && totals.turns > 0 ? dict.analyticsPriceUnpriced : amount)}</strong>`).join("")}</span>
      ${api.coverage ? `<span class="api-estimate-coverage">${escapeHtml(api.coverage)}</span>` : ""}
    </span>`;
  }

  function quotaUsageIsPartial(entry) {
    return Boolean(entry?.history_partial || entry?.account_partial || entry?.unassigned_requests);
  }

  function getQuotaCycleAnalytics(result) {
    const source = quotaCycleSource();
    const rows = result?.rows || [];
    if (source !== "all") {
      const entry = rows.find((row) => row.provider === source);
      return { entry, summary: entry?.summary, partial: quotaUsageIsPartial(entry) };
    }
    const included = rows.filter((row) => row.status === "ready" && row.summary);
    const excluded = result && !result.error
      ? rows.filter((row) => !included.includes(row)).map((row) => row.provider)
      : [];
    const withoutCycle = [...PROVIDERS, "gemini"].filter((provider) =>
      !QUOTA_CYCLE_PROVIDERS.includes(provider)
      && getSourceTotalsByKey(state.tokenReport?.last_7d, provider)?.total_tokens > 0
    );
    return {
      all: true,
      included,
      excluded,
      withoutCycle,
      summary: result?.combined || (rows.length === 1 ? included[0]?.summary : null),
      partial: excluded.length > 0 || included.some(quotaUsageIsPartial),
    };
  }

  function quotaCycleSourceLabel(provider, dict) {
    return provider === "gemini" ? dict.srcGeminiFull : getProviderMeta(provider).shortName;
  }

  function quotaCycleSelectionLabel(row, dict) {
    if (!row.selected) return dict.quotaCycleOther;
    const window = quotaCycleWindowLabel(row.selected, dict);
    return row.options.some((option) => option.group !== row.selected.group)
      ? `${row.selected.name} · ${window}` : window;
  }

  function renderQuotaCycleOverview(result, dict, open) {
    if (!result?.rows.length) return "";
    return `<details class="cycle-details"${open ? " open" : ""}>
      <summary>${escapeHtml(dict.quotaCycleAll)}</summary>
      <div class="cycle-overview">
      ${result.rows.map((row) => `<button type="button" class="cycle-overview-row" data-cycle-source="${escapeHtml(row.provider)}">
        <span class="cycle-overview-name"><strong>${escapeHtml(getProviderMeta(row.provider).shortName)}</strong>
          <span>${escapeHtml(quotaCycleSelectionLabel(row, dict))}</span></span>
        <span class="cycle-overview-boundary">${escapeHtml(quotaCycleBoundary(row, dict) || dict.quotaCycleUnavailable)}${row.status === "ended" ? `<small>${escapeHtml(dict.quotaCycleEnded)}</small>` : ""}${row.history_partial || row.account_partial ? `<small>${escapeHtml(row.history_partial ? dict.quotaCyclePartial : dict.quotaCycleAccountPartial)}</small>` : ""}</span>
        <strong class="cycle-overview-tokens">${escapeHtml(row.summary ? `${quotaUsageIsPartial(row) ? "≥" : ""}${formatTokens(row.summary.totals.total_tokens)}` : "—")}</strong>
        ${renderAnalyticsEstimate(row.summary?.totals, dict, quotaUsageIsPartial(row))}
      </button>`).join("")}
      </div>
    </details>`;
  }

  function renderQuotaCycleNotes(usage, dict) {
    const rows = usage.all ? usage.included : usage.entry ? [usage.entry] : [];
    const unassigned = rows.reduce((count, row) => count + (row.unassigned_requests || 0), 0);
    const excluded = usage.excluded?.map((provider) => quotaCycleSourceLabel(provider, dict)).join(" · ");
    const withoutCycle = usage.withoutCycle?.map((provider) => quotaCycleSourceLabel(provider, dict)).join(" · ");
    return `<div class="cycle-local-note">${escapeHtml(dict.quotaCycleScope)}
      ${rows.some((row) => row.history_partial) ? `<span>${escapeHtml(dict.quotaCyclePartial)}</span>` : ""}
      ${rows.some((row) => row.account_partial) ? `<span>${escapeHtml(dict.quotaCycleAccountPartial)}</span>` : ""}
      ${unassigned ? `<span>${escapeHtml(dict.quotaCycleUnassigned(unassigned))}</span>` : ""}
      ${excluded ? `<span>${escapeHtml(dict.quotaCycleExcluded(excluded))}</span>` : ""}
      ${withoutCycle ? `<span>${escapeHtml(`${dict.quotaCycleOther} · ${withoutCycle}`)}</span>` : ""}
    </div>`;
  }

  function renderQuotaCycleControls(entry, dict) {
    if (!entry) return "";
    const provider = entry.provider;
    const options = entry.options || [];
    const groups = new Map(options.map((option) => [option.group, option.name]));
    const selected = entry.selected;
    const groupOptions = options.filter((option) => option.group === selected?.group);
    const boundary = quotaCycleBoundary(entry, dict, true);
    const proof = entry.status === "ended" ? dict.quotaCycleEnded
      : ["rolling", "reset_only"].includes(entry.cycle?.kind) ? ""
      : entry.cycle?.inferred_start ? dict.quotaCycleInferred : boundary ? dict.quotaCycleObserved : "";
    const precision = entry.cycle?.precision_ms || 0;
    const precisionUnit = precision >= 3_600_000 ? "hour" : precision >= 60_000 ? "minute" : "second";
    const precisionValue = precision / ({ hour: 3_600_000, minute: 60_000, second: 1000 }[precisionUnit]);
    const precisionText = new Intl.NumberFormat(state.lang === "zh" ? "zh-CN" : "en-US", { style: "unit", unit: precisionUnit }).format(precisionValue);
    return `<div class="cycle-controls">
      <div class="cycle-controls-top">
        <strong>${escapeHtml(getProviderMeta(provider).shortName)}</strong>
        ${groups.size > 1 ? `<select class="cycle-group-select" data-cycle-group aria-label="${escapeHtml(dict.quotaCycleGroup)}">
          ${[...groups].map(([id, name]) => `<option value="${id}"${id === selected?.group ? " selected" : ""}>${escapeHtml(name)}</option>`).join("")}</select>` : ""}
        ${groupOptions.length > 1 ? `<div class="cycle-window-pills">${groupOptions.map((option) =>
          `<button type="button" class="scope-link-btn ${option.slot === selected?.slot ? "active" : ""}" data-cycle-slot="${option.slot}" aria-pressed="${option.slot === selected?.slot}">${escapeHtml(quotaCycleWindowLabel(option, dict))}</button>`).join("")}</div>`
          : selected ? `<span>${escapeHtml(quotaCycleWindowLabel(selected, dict))}</span>` : ""}
        ${["ended", "unavailable", "outside_history", "account_changed", "pending"].includes(entry.status) ? `<button type="button" class="scope-link-btn" data-cycle-refresh="${escapeHtml(provider)}">${escapeHtml(dict.quotaCycleRefresh)}</button>` : ""}
      </div>
      ${boundary ? `<div class="cycle-controls-boundary" title="${escapeHtml(precision ? `±${precisionText}` : proof)}"><span>${escapeHtml(boundary)}</span><small>${escapeHtml(proof)}</small></div>` : ""}
    </div>`;
  }

  function buildQuotaCycleSeries(usage, dict) {
    const hours = usage.entry?.hourly || [];
    const buckets = hours.length ? hours : usage.summary.daily;
    const rows = usage.all ? usage.included : [usage.entry];
    const series = [];
    const chunk = Math.max(1, Math.ceil(buckets.length / 8));
    for (let i = 0; i < buckets.length; i += chunk) {
      const slice = buckets.slice(i, i + chunk);
      const stamp = (bucket) => hours.length ? formatQuotaCycleTime(bucket.start_ms, true) : bucket.date.slice(5).replace("-", "/");
      const label = stamp(slice[0]);
      const detail = slice.length > 1 ? `${label} – ${stamp(slice.at(-1))}` : label;
      const stats = sumCycleBucketTotals(slice);
      const start = hours.length ? slice[0].start_ms : new Date(`${slice[0].date}T00:00:00`).getTime();
      const last = slice.at(-1);
      const end = hours.length ? last.start_ms + 3_600_000
        : new Date(`${last.date}T24:00:00`).getTime();
      const overlapping = rows.filter((row) => row.through_ms > start && row.covered_start_ms < end);
      const partial = overlapping.filter((row) => row.covered_start_ms > start || row.through_ms < end);
      const notes = [];
      if (usage.all) notes.push(dict.quotaCycleBucketCoverage(overlapping.length, rows.length));
      if (partial.length) notes.push(dict.quotaCycleBucketPartial(partial.map((row) => quotaCycleSourceLabel(row.provider, dict)).join(" · ")));
      const breakdown = usage.all ? overlapping.map((row) => ({
        label: quotaCycleSourceLabel(row.provider, dict),
        value: slice.reduce((sum, day) => sum + (day[`${row.provider}_tokens`] || 0), 0),
      })).filter((item) => item.value > 0).sort((a, b) => b.value - a.value).slice(0, 3) : [];
      series.push({
        label, detail, title: detail, value: stats.total_tokens, stats, cacheHitPct: computeCacheHitRate(stats),
        breakdown, coverage: notes.join(" · "), partial: partial.length > 0,
      });
    }
    const total = usage.summary.totals.total_tokens;
    return series.map((point) => ({ ...point, sharePct: total > 0 ? point.value * 100 / total : 0 }));
  }

  function sumCycleBucketTotals(buckets) {
    const stats = {};
    for (const key of ["input_tokens", "cached_input_tokens", "output_tokens", "reasoning_tokens", "total_tokens", "turns"]) {
      stats[key] = buckets.reduce((sum, bucket) => sum + (bucket.totals?.[key] || 0), 0);
    }
    return stats;
  }

  function renderAnalyticsCard() {
    const dict = t();
    const card = $("analytics-card");
    const cycleMode = state.quotaCycleMode;
    card.classList.toggle("is-quota-cycle", cycleMode);
    if (cycleMode) void loadQuotaCycleUsage();
    const cycleResult = cycleMode ? currentQuotaCycleReport() : null;
    const cycleUsage = cycleMode ? getQuotaCycleAnalytics(cycleResult) : null;
    const cycleEntry = cycleUsage?.entry;
    const rangeData = cycleMode ? cycleUsage.summary : getActiveRangeData();
    const totals = cycleMode ? rangeData?.totals : getSourceTotals(rangeData);
    const cycleFooter = cycleMode && cycleResult && !cycleResult.error
      ? renderQuotaCycleNotes(cycleUsage, dict)
        + (cycleUsage.all ? renderQuotaCycleOverview(cycleResult, dict, card.querySelector(".cycle-details[open]")) : "")
      : "";
    const isModelMode = state.tokenChartMode === "models";
    const metricLabel =
      !cycleMode && state.tokenRange === "today"
        ? dict.chartMetricBreakdown
        : dict.chartMetricTotal;

    const scanBarHtml = (cycleMode ? Boolean(state.quotaCycleLoadingKey) : isActiveRangeScanning())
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
          <div class="chart-mode-pills" role="radiogroup">
            <button type="button" class="chart-mode-btn ${!isModelMode ? "active" : ""}" data-chart-mode="usage" aria-checked="${!isModelMode}">${escapeHtml(!cycleMode && state.tokenRange === "today" ? dict.chartModeBreakdown : dict.chartModeTrend)}</button>
            <button type="button" class="chart-mode-btn ${isModelMode ? "active" : ""}" data-chart-mode="models" aria-checked="${isModelMode}">${escapeHtml(dict.chartModeModels)}</button>
          </div>
          <div class="range-pills" role="radiogroup">
            <span class="seg-thumb light" aria-hidden="true"></span>
            <button type="button" class="range-btn ${!cycleMode && state.tokenRange === "today" ? "active" : ""}" data-range="today">${escapeHtml(dict.rangeToday)}</button>
            <button type="button" class="range-btn ${!cycleMode && state.tokenRange === "last_7d" ? "active" : ""}" data-range="last_7d">${escapeHtml(dict.range7d)}</button>
            <button type="button" class="range-btn ${!cycleMode && state.tokenRange === "last_30d" ? "active" : ""}" data-range="last_30d">${escapeHtml(dict.range30d)}</button>
            <button type="button" class="range-btn ${!cycleMode && state.tokenRange === "last_180d" ? "active" : ""}" data-range="last_180d">${escapeHtml(dict.range180d)}</button>
            <button type="button" class="range-btn ${cycleMode ? "active" : ""}" data-range="quota_cycle" aria-pressed="${cycleMode}">${escapeHtml(dict.quotaCycleRange)}</button>
          </div>
        </div>
      </div>

      ${buildSourceTabsHtml(rangeData, cycleMode)}
      ${cycleMode ? renderQuotaCycleControls(cycleEntry, dict) : ""}
    `;

    if (cycleMode && (!totals || totals.total_tokens === 0)) {
      const message = cycleResult?.error ? dict.quotaCycleFetchError
        : !cycleResult ? dict.quotaCycleLoad
        : cycleEntry?.status === "outside_history" ? dict.quotaCycleNoHistory
        : cycleEntry?.status === "account_changed" ? dict.quotaCycleBeforeAccount
        : cycleEntry?.status === "pending" ? dict.quotaCyclePending
        : totals ? dict.quotaCycleNoLogs : dict.quotaCycleUnavailable;
      card.innerHTML = `${headerHtml}<div class="inline-state-box">${escapeHtml(message)}</div>${cycleFooter}`;
      state.currentSeries = [];
      wireAnalyticsControls(card);
      return;
    }

    if (!cycleMode && isActiveRangeLoading()) {
      card.innerHTML = `
        ${headerHtml}
        ${buildAnalyticsSkeletonHtml(dict, metricLabel)}
      `;
      state.currentSeries = [];
      wireAnalyticsControls(card);
      return;
    }

    if (!totals || totals.total_tokens === 0) {
      let jumpBtnHtml = "";
      if (state.tokenRange === "today" && state.tokenReport) {
        const altRange =
          (getSourceTotals(state.tokenReport.last_7d)?.total_tokens || 0) > 0
            ? "last_7d"
            : (getSourceTotals(state.tokenReport.last_30d)?.total_tokens || 0) > 0
              ? "last_30d"
              : null;
        if (altRange) {
          const altTotals = getSourceTotals(state.tokenReport[altRange]);
          const altHit = formatCacheHitPct(computeCacheHitRate(altTotals));
          const altLbl = altRange === "last_7d" ? dict.range7d : dict.range30d;
          jumpBtnHtml = `<button type="button" class="pill-btn-light pill-btn-sm chart-empty-jump-btn" data-jump-range="${altRange}">${escapeHtml(
            dict.chartJumpRangeBtn(altLbl, formatTokens(altTotals.total_tokens), altHit)
          )}</button>`;
        }
      }
      const emptyNotice =
        state.tokenRange === "last_180d" && !isActiveRangeScanning()
          ? getSmartRetentionNotice(
              getEffectiveRetentionScopeForOverview(),
              rangeData?.daily,
              180
            )
          : null;
      card.innerHTML = `
        ${headerHtml}
        <div class="inline-state-box">
          <span>${escapeHtml(state.tokenRange === "today" && jumpBtnHtml ? dict.chartEmptyTodayHint : dict.tokensEmpty)}</span>
          ${jumpBtnHtml}
        </div>
        ${buildRetentionHintBarHtml(emptyNotice, "analytics-retention-bar")}
      `;
      state.currentSeries = [];
      wireAnalyticsControls(card);
      return;
    }

    const overallHitPct = computeCacheHitRate(totals);
    const overallHitStr = formatCacheHitPct(overallHitPct);
    const overallHitTone = getHitToneClass(overallHitPct);
    const todayTotalsForSource = getSourceTotals(state.tokenReport?.today);
    const showTodayChip =
      !cycleMode && state.tokenRange !== "today" &&
      todayTotalsForSource &&
      (todayTotalsForSource.total_tokens || 0) > 0;

    const series = isModelMode
      ? buildModelUsageSeries(rangeData, totals, cycleMode ? "all" : getEffectiveTokenSource(), cycleUsage?.all)
      : cycleMode ? buildQuotaCycleSeries(cycleUsage, dict) : buildChartSeries(rangeData, totals);

    if (isModelMode && !series.length) {
      card.innerHTML = `
        ${headerHtml}
        <div class="inline-state-box">
          <span>${escapeHtml(dict.chartModelsEmpty)}</span>
        </div>
        ${cycleFooter}
      `;
      state.currentSeries = [];
      wireAnalyticsControls(card);
      return;
    }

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
      isToday: !cycleMode && !isModelMode && state.tokenRange === "today",
      isModelMode,
      overallHitPct,
    };

    const defaultIdx = isModelMode ? 0 : peakIdx;
    const selectedIdx =
      state.selectedBarIdx != null && state.selectedBarIdx < series.length
        ? state.selectedBarIdx
        : defaultIdx;
    const selectedItem = series[selectedIdx] || series[0];
    const fadeClass = state.justHydratedTokens ? "data-fade-in" : "";

    const leftMetaChipHtml = isModelMode
      ? `<span class="chart-metric-chip">${escapeHtml(dict.chartModelsCount(series.length))}</span>
         <span class="chart-model-focus-note" id="chart-model-focus-note" title="${escapeHtml(selectedItem.detail)}">${escapeHtml(selectedItem.label)}</span>`
      : showTodayChip
        ? `<button type="button" class="chart-metric-chip chart-today-jump" data-jump-range="today" title="${escapeHtml(dict.rangeToday)}">${escapeHtml(dict.chartTodayChip(formatTokens(todayTotalsForSource.total_tokens)))}</button>
           <span class="chart-metric-chip">${escapeHtml(dict.turnsCount(totals.turns))}</span>`
        : `<span class="chart-metric-chip">${escapeHtml(dict.turnsCount(totals.turns))}</span>`;

    const rightHeroHtml = overallHitStr
      ? `<button type="button" class="chart-hit-hero ${overallHitTone}" data-toggle-model-hit="1" title="${escapeHtml(dict.cachePillToggleTitle)}">
           <span class="chart-hit-dot" aria-hidden="true"></span>
           <span>${escapeHtml(dict.chartCacheHitLabel)}</span>
           <span class="chart-hit-val">${escapeHtml(overallHitStr)}</span>
         </button>`
      : `<span class="chart-selected-readout">${escapeHtml(
          `${selectedItem.detail} · ${formatTokens(selectedItem.value)}`
        )}</span>`;
    const cycleWindows = cycleUsage?.all ? cycleUsage.included.map((row) =>
      `${quotaCycleSourceLabel(row.provider, dict)} · ${quotaCycleSelectionLabel(row, dict)} · ${quotaCycleBoundary(row, dict)}`
    ).join("\n") : "";

    const pillTotals =
      isModelMode && selectedItem?.stats ? selectedItem.stats : totals;
    card.innerHTML = `
      ${headerHtml}

      <div class="chart-subbar ${fadeClass}">
        <div class="chart-legend-left">
          <span class="legend-sq"></span>
          <span class="chart-hero-total"${cycleUsage?.all ? ` title="${escapeHtml(dict.quotaCycleCombined)}"` : ""}>${escapeHtml(`${cycleUsage?.partial ? "≥" : ""}${formatTokens(totals.total_tokens)}`)}</span>
          ${leftMetaChipHtml}
          ${cycleWindows ? `<span class="chart-metric-chip cycle-window-chip" title="${escapeHtml(cycleWindows)}">${escapeHtml(dict.quotaCycleDifferentWindows)}</span>` : ""}
        </div>
        ${renderAnalyticsEstimate(totals, dict, cycleUsage?.partial)}
        ${rightHeroHtml}
      </div>

      <div class="chart-stage ${fadeClass}">
        ${renderHatchedCapsuleSvg(
          series,
          selectedIdx,
          state.animateNextBars || state.justHydratedTokens,
          { mode: isModelMode ? "models" : "usage", overallHitPct, cycle: cycleMode }
        )}
        <div class="chart-hover-card" id="chart-hover-card" role="tooltip" aria-hidden="true"></div>
      </div>

      ${renderMiniPillsGridHtml(pillTotals, dict, {
        fadeClass,
        clickableCache: !isModelMode && overallHitPct != null,
      })}
      ${cycleFooter}
      ${buildRetentionHintBarHtml(
        !cycleMode && state.tokenRange === "last_180d" && !isActiveRangeScanning()
          ? getSmartRetentionNotice(
              getEffectiveRetentionScopeForOverview(),
              rangeData?.daily,
              180
            )
          : null,
        "analytics-retention-bar"
      )}
    `;

    state.animateNextBars = false;
    wireAnalyticsControls(card);
  }

  function buildBarHoverCardHtml(item, idx) {
    const dict = t();
    const meta = state.currentSeriesMeta || {
      avgVal: 0,
      peakIdx: -1,
      isToday: false,
      isModelMode: false,
      overallHitPct: null,
    };

    if (meta.isModelMode || item.isModelItem) {
      const shareText = item.sharePct >= 0.1
        ? `${item.sharePct >= 10 ? item.sharePct.toFixed(0) : item.sharePct.toFixed(1)}%`
        : item.value > 0
          ? "<0.1%"
          : "0%";
      const hitPct = item.cacheHitPct;
      let cacheHitHtml = "";
      if (hitPct != null) {
        const hitTone = hitPct >= 70 ? "hit-high" : hitPct >= 35 ? "hit-mid" : "";
        const hitBarW = Math.max(3, Math.min(100, hitPct)).toFixed(1);
        cacheHitHtml = `
          <div class="chc-cache-block">
            <div class="chc-cache-row">
              <span class="chc-cache-lbl">${escapeHtml(dict.hoverCacheHit)}</span>
              <span class="chc-cache-val ${hitTone}">${escapeHtml(formatCacheHitPct(hitPct))}</span>
            </div>
            <div class="chc-bar-track"><div class="chc-bar-fill ${hitTone}" style="width:${hitBarW}%"></div></div>
          </div>
        `;
      }
      const st = item.stats || {};
      const outTotal = (st.output_tokens || 0) + (st.reasoning_tokens || 0);
      const turnsLine =
        st.turns > 0
          ? `<div class="chc-stat-row">
               <span>${escapeHtml(dict.turnsCount(st.turns))}</span>
               <span>${escapeHtml(dict.hoverPerTurn(formatTokens(Math.round((item.value || 0) / st.turns))))}</span>
             </div>`
          : "";
      return `
        <div class="chc-head">
          <span class="chc-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</span>
          <span class="chc-pill">${escapeHtml(shareText)}</span>
        </div>
        <div class="chc-val-row">
          <span class="chc-val">${escapeHtml(formatTokens(item.value || 0))}</span>
        </div>
        ${cacheHitHtml}
        <div class="chc-stats">
          <div class="chc-stat-row">
            <span>${escapeHtml(dict.tokInput)} <strong>${escapeHtml(formatTokens(st.input_tokens || 0))}</strong></span>
            <span>${escapeHtml(dict.tokOutput)} <strong>${escapeHtml(formatTokens(outTotal))}</strong></span>
          </div>
          ${turnsLine}
        </div>
      `;
    }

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
      ${item.coverage ? `<div class="chc-stats">${escapeHtml(item.coverage)}</div>` : ""}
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

    card.querySelectorAll(".scope-link-btn[data-scope]").forEach((btn) => {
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

    card.querySelectorAll(".chart-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextMode = btn.dataset.chartMode === "models" ? "models" : "usage";
        if (nextMode === state.tokenChartMode) return;
        state.tokenChartMode = nextMode;
        state.selectedBarIdx = null;
        state.animateNextBars = true;
        renderAnalyticsCard();
      });
    });

    card.querySelectorAll("[data-toggle-model-hit]").forEach((el) => {
      const toggle = () => {
        state.tokenChartMode = state.tokenChartMode === "models" ? "usage" : "models";
        state.selectedBarIdx = null;
        state.animateNextBars = true;
        renderAnalyticsCard();
      };
      el.addEventListener("click", toggle);
      if (el.getAttribute("role") === "button") {
        el.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggle();
          }
        });
      }
    });

    card.querySelectorAll("[data-jump-range]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setTokenRange(btn.dataset.jumpRange, rangePills);
      });
    });

    card.querySelectorAll(".range-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setTokenRange(btn.dataset.range, rangePills);
      });
    });

    card.querySelectorAll("[data-cycle-source]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const selected = currentQuotaCycleReport()?.rows.find((row) => row.provider === btn.dataset.cycleSource)?.selected;
        if (selected) {
          state.quotaCycleChoices.set(btn.dataset.cycleSource, { group: selected.group, group_name: selected.name, slot: selected.slot });
        }
        state.tokenSource = btn.dataset.cycleSource;
        state.selectedBarIdx = null;
        renderAnalyticsCard();
        if (state.view) renderHeroRibbon(state.view);
      });
    });
    card.querySelector("[data-cycle-group]")?.addEventListener("change", (event) => {
      const group = Number(event.target.value);
      const groupName = currentQuotaCycleEntry()?.options.find((option) => option.group === group)?.name;
      state.quotaCycleChoices.set(quotaCycleSource(), { group, group_name: groupName });
      state.selectedBarIdx = null;
      renderAnalyticsCard();
      if (state.view) renderHeroRibbon(state.view);
    });
    card.querySelectorAll("[data-cycle-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const option = currentQuotaCycleEntry()?.selected;
        state.quotaCycleChoices.set(quotaCycleSource(), { group: option?.group, group_name: option?.name, slot: btn.dataset.cycleSlot });
        state.selectedBarIdx = null;
        renderAnalyticsCard();
        if (state.view) renderHeroRibbon(state.view);
      });
    });
    card.querySelectorAll("[data-cycle-refresh]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
          await invoke("refresh_quota", { provider: btn.dataset.cycleRefresh, force: true });
          await loadQuotaCycleUsage(true);
        } catch (_) {
          btn.disabled = false;
        }
      });
    });

    wireRetentionHintBar(card);

    card.querySelectorAll(".source-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.src === state.tokenSource) return;
        state.tokenSource = btn.dataset.src;
        state.selectedBarIdx = null;
        state.animateNextBars = true;
        state.animateNextModels = true;
        renderAnalyticsCard();
        renderHeroRibbon(state.view);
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
        const isModelMode = state.tokenChartMode === "models";
        card.querySelectorAll(".bar-hit").forEach((node) => {
          const idx = Number(node.dataset.barIdx);
          const item = state.currentSeries[idx];
          const isSel = idx === nextIdx;
          const hasBar = item ? item.value > 0 : false;
          node.classList.toggle("selected", isSel);
          const shape = node.querySelector(".bar-shape");
          if (shape && item) {
            shape.classList.toggle("chart-bar-zero", !hasBar);
            shape.classList.toggle("chart-bar-selected", hasBar && isSel);
            if (!hasBar) {
              shape.removeAttribute("fill");
            } else {
              shape.setAttribute("fill", "url(#hatch-capsule)");
            }
          }
          const lbl = node.querySelector(".bar-label");
          if (lbl) {
            lbl.classList.toggle("is-selected", isSel);
          }
          const valLbl = node.querySelector(".bar-val");
          if (valLbl) {
            valLbl.classList.toggle("is-selected", isSel);
          }
        });
        const chosen = state.currentSeries[nextIdx];
        const readout = card.querySelector(".chart-selected-readout");
        if (readout && chosen) {
          readout.textContent = `${chosen.detail} · ${formatTokens(chosen.value)}`;
        }
        if (isModelMode && chosen) {
          const focusNote = card.querySelector("#chart-model-focus-note");
          if (focusNote) {
            focusNote.textContent = chosen.label;
            focusNote.title = chosen.detail;
          }
          if (chosen.stats) {
            const st = chosen.stats;
            const dict = t();
            const setVal = (key, txt) => {
              const n = card.querySelector(`[data-pill-val="${key}"]`);
              if (n) n.textContent = txt;
            };
            setVal("input", formatTokens(st.input_tokens || 0));
            setVal("output", formatTokens(st.output_tokens || 0));
            setVal("reason", formatTokens(st.reasoning_tokens || 0));
            setVal("cache", formatTokens(st.cached_input_tokens || 0));
            const cacheLbl = card.querySelector('[data-pill-lbl="cache"]');
            if (cacheLbl) {
              const hitPct = computeCacheHitRate(st);
              const hitStr = formatCacheHitPct(hitPct);
              const hitTone = getHitToneClass(hitPct);
              cacheLbl.innerHTML = hitStr
                ? `${escapeHtml(dict.tokCache)}<span class="mini-pill-hit-tag ${hitTone}">${escapeHtml(hitStr)}</span>`
                : escapeHtml(dict.tokCache);
            }
          }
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

    const showNotFoundFeedback =
      state.recheckNotFoundPid === activePid && Date.now() < state.recheckNotFoundUntil;
    const groups = snap?.groups || [];
    const poolsRenderKey = JSON.stringify([
      state.lang,
      localLogsOnly(),
      isProviderQuotaStale(pState),
      activePid,
      !!pState?.refreshing,
      showNotFoundFeedback,
      pState?.detected_path || "",
      pState?.last_error || "",
      snap?.plan || "",
      snap?.balance,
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

      const balInfo = getBalanceInfo(snap);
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
            ${buildCopyCmdButtonHtml(meta.loginCmd, dict)}
            <button type="button" class="pill-btn-dark pill-btn-sm" id="btn-models-check" ${pState?.refreshing ? "disabled" : ""}>
              ${escapeHtml(pState?.refreshing ? dict.checkingBtn(meta.cliName) : dict.recheckBtn)}
            </button>
          </div>
        `;
        wireCopyCmdButtons(poolsCard);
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
          ? (snap.balance ? dict.cashBalance : dict.apiBalanceTitle)
          : isLocalOnly
            ? dict.localOnlyTitle
            : isTeam
              ? dict.teamPlanTitle
              : /api\s*key/i.test(planLabel)
                ? dict.apiKeyTitle
                : planLabel;
        const stateDesc = isBalance
          ? (snap.balance ? `${dict.bonusBalance} · ${balInfo.bonus || "—"}` : dict.apiBalanceDesc)
          : isLocalOnly
            ? getLocalOnlyDesc(activePid, dict)
            : isTeam
              ? dict.teamPlanDesc
              : dict.apiKeyDesc;
        const balanceAmountHtml =
          isBalance && balInfo.amount
            ? `<span class="gauge-balance-amount">${escapeHtml(balInfo.amount)}</span>`
            : "";
        const isPoolsStale = isProviderQuotaStale(pState);
        const poolsStaleReason = isPoolsStale ? getProviderStaleReason(pState, meta, dict) : "";
        const poolsStaleChip = isPoolsStale
          ? `<span class="kpi-badge stale" title="${escapeHtml(poolsStaleReason)}">${escapeHtml(dict.kpiStale)}</span>`
          : "";
        const poolsStaleBanner = isPoolsStale
          ? buildPoolsStaleBannerHtml(pState, meta, dict)
          : "";
        poolsCard.innerHTML = `
          <div class="card-head">
            <h2 class="card-title">${escapeHtml(dict.poolsCardTitle)}</h2>
            <div class="card-head-chips">
              ${poolsStaleChip}
              <span class="chip-muted">${escapeHtml(planLabel)}</span>
            </div>
          </div>
          ${poolsStaleBanner}
          <div class="inline-state-box">
            ${balanceAmountHtml}
            <span class="gauge-state-title">${escapeHtml(stateTitle)}</span>
            <span>${escapeHtml(stateDesc)}</span>
          </div>
        `;
      } else if (!groups.length && localLogsOnly()) {
        poolsCard.innerHTML = `<div class="card-head">
          <h2 class="card-title">${escapeHtml(dict.poolsCardTitle)}</h2>
        </div><div class="inline-state-box">${escapeHtml(dict.helpRefreshLocalShort)}</div>`;
      } else if (!groups.length && !pState?.detected_path) {
        const guidance = getCliNotFoundGuidance(activePid, meta, dict);
        const installCmd = getProviderInstallCmd(meta);
        const recheckLabel = pState?.refreshing
          ? dict.recheckingCliBtn
          : showNotFoundFeedback
            ? dict.stillNotFoundBtn
            : dict.recheckCliBtn;
        poolsCard.innerHTML = `
          <div class="card-head">
            <h2 class="card-title">${escapeHtml(dict.poolsCardTitle)}</h2>
            <span class="chip-muted">${escapeHtml(meta.cliName)}</span>
          </div>
          <div class="inline-state-box">
            <span class="gauge-state-title">${escapeHtml(meta.desktop ? dict.desktopMissing(meta.name) : dict.cliNotFoundTitle(meta.name))}</span>
            <span>${escapeHtml(guidance)}</span>
            ${buildCopyCmdButtonHtml(installCmd, dict)}
            <div class="gauge-state-actions">
              <button type="button" class="pill-btn-dark pill-btn-sm pill-btn-icon" id="btn-models-install" title="${escapeHtml(dict.installGuideTitle(meta.name))}">
                <span>${escapeHtml(dict.installGuideBtn)}</span>
                ${buildExternalArrowSvg(11)}
              </button>
              <button type="button" class="pill-btn-light pill-btn-sm ${showNotFoundFeedback ? "is-muted-feedback" : ""}" id="btn-models-recheck" ${pState?.refreshing ? "disabled" : ""}>
                ${escapeHtml(recheckLabel)}
              </button>
            </div>
            <button type="button" class="gauge-link-btn ${meta.desktop ? "hidden" : ""}" id="btn-models-settings">
              ${escapeHtml(dict.setCustomPathLink)}
            </button>
          </div>
        `;
        wireCopyCmdButtons(poolsCard);
        const installBtn = $("btn-models-install");
        if (installBtn) {
          installBtn.addEventListener("click", () => handleOpenInstallPage(activePid));
        }
        const recheckBtn = $("btn-models-recheck");
        if (recheckBtn) {
          recheckBtn.addEventListener("click", () =>
            handleRecheckMissingCli(activePid, recheckBtn)
          );
        }
        const btn = $("btn-models-settings");
        if (btn) {
          btn.addEventListener("click", () =>
            openSettingsTab("clis", { openCliPaths: true })
          );
        }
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
        const isPoolsStale = isProviderQuotaStale(pState);
        const poolsStaleReason = isPoolsStale ? getProviderStaleReason(pState, meta, dict) : "";
        const poolsStaleChip = isPoolsStale
          ? `<span class="kpi-badge stale" title="${escapeHtml(poolsStaleReason)}">${escapeHtml(dict.kpiStale)}</span>`
          : "";
        const poolsStaleBanner = isPoolsStale
          ? buildPoolsStaleBannerHtml(pState, meta, dict)
          : "";
        const poolsScanBar = pState?.refreshing
          ? `<div class="card-scan-bar" aria-hidden="true"></div>`
          : "";

        poolsCard.innerHTML = `
          ${poolsScanBar}
          <div class="card-head">
            <h2 class="card-title">${escapeHtml(dict.poolsCardTitle)}</h2>
            <div class="card-head-chips">
              ${poolsStaleChip}
              ${planChipHtml}
              <span class="chip-muted">${escapeHtml(meta.poolsBadge)}</span>
            </div>
          </div>
          ${poolsStaleBanner}
          <div class="scroll-stack">${boxes}</div>
        `;
        const stack = poolsCard.querySelector(".scroll-stack");
        if (stack && prevScrollTop > 0) {
          stack.scrollTop = prevScrollTop;
        }
      }
    }

    // The ranking follows the sidebar independently of the overview filter.
    if (state.activeView !== "models") return;
    const request = leaderboardRequest();
    if (state.leaderLoading && state.leaderLoading !== request.key) {
      state.leaderSeq += 1;
      state.leaderLoading = "";
    }
    void loadLeaderboard();
    const data = state.leaderData?.context === request.context && !leaderExpired(state.leaderData)
      ? state.leaderData : null;
    const rangeData = data?.summary;
    const models = rangeData?.models || [];
    const leaderTotals = rangeData?.totals;
    const activeScanning = !!state.leaderLoading;
    const activeLoading = activeScanning && !data;
    const leaderRetentionNotice = request.range === "last_180d" && !activeScanning
      ? getSmartRetentionNotice(request.provider, rangeData?.daily, 180) : null;
    const byCost = state.leaderSort === "cost";
    const leaderContextKey = JSON.stringify([request.context, state.leaderSort, state.leaderVendorsOpen]);
    const leaderRenderKey = JSON.stringify([
      state.lang, activePid, leaderContextKey, activeScanning, data?.seq, data?.speedsReady,
      state.priceStatus?.sources?.length,
      leaderRetentionNotice?.items.map((i) => i.id),
    ]);
    const emptyText = data?.error ? dict.leaderError
      : request.cycle && !rangeData?.active?.length
        ? rangeData?.windows?.some((row) => row.status === "ended") ? dict.quotaCycleEnded : dict.leaderNoCycle
        : state.leaderScope === "all" ? dict.leaderAllEmpty : dict.tokensEmpty;

    if (forceAnim || leaderRenderKey !== state.lastLeaderRenderKey) {
      const restoreControl = leaderCard.contains(document.activeElement)
        ? ["leaderScope", "leaderSort", "leaderVendors", "range"].find((key) => key in document.activeElement.dataset)
        : null;
      const restoreValue = restoreControl && document.activeElement.dataset[restoreControl];
      const prevScrollTop =
        leaderCard.dataset.contextKey === leaderContextKey
          ? leaderCard.querySelector(".scroll-stack")?.scrollTop || 0
          : 0;
      state.lastLeaderRenderKey = leaderRenderKey;
      leaderCard.dataset.contextKey = leaderContextKey;

      const ranges = [
        ["today", dict.rangeToday], ["last_7d", dict.range7d], ["last_30d", dict.range30d],
        ["last_180d", dict.range180d], ["quota_cycle", dict.leaderPeriod],
      ];
      const leaderHeadHtml = `
        <div class="card-head">
          <div class="leaderboard-head-left">
            <h2 class="card-title">${escapeHtml(dict.leaderboardTitle)}</h2>
            <div class="leader-scope" role="group" aria-label="${escapeHtml(dict.leaderScope)}">
              ${[["current", meta.shortName], ["all", dict.leaderAll]].map(([scope, text]) =>
                `<button type="button" class="scope-link-btn ${state.leaderScope === scope ? "active" : ""}"
                  data-leader-scope="${scope}" aria-pressed="${state.leaderScope === scope}"
                  title="${escapeHtml(scope === "all" ? dict.scopeAll : meta.shortName)}">${escapeHtml(text)}</button>`).join("")}
            </div>
          </div>
          <div class="leaderboard-head-controls">
            <div class="range-pills leader-range-pills" role="group" aria-label="${escapeHtml(dict.leaderboardTitle)}">
              <span class="seg-thumb light" aria-hidden="true"></span>
              ${ranges.map(([id, label]) => `<button type="button" class="range-btn ${request.range === id ? "active" : ""}"
                data-range="${id}" aria-pressed="${request.range === id}"${id === "quota_cycle" ? ` title="${escapeHtml(dict.leaderCycleRule)}"` : ""}>${escapeHtml(label)}</button>`).join("")}
            </div>
            <div class="price-update-actions">
              <button type="button" class="price-refresh-icon" data-refresh-prices
                aria-label="${escapeHtml(dict.priceCheck)}" title="${escapeHtml(dict.priceCheck)}">
                <svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                  <path d="M16 7a6.5 6.5 0 1 0 .1 6M16 3v4h-4" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
              <button type="button" class="price-provider-picker" data-price-menu-toggle aria-haspopup="dialog"
                aria-controls="price-menu" aria-expanded="false" title="${escapeHtml(dict.priceChoose)}" aria-label="${escapeHtml(dict.priceChoose)}">
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 5 3 3 3-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>
              </button>
            </div>
          </div>
        </div>
        <div class="price-model-feedback" data-price-feedback role="status" hidden></div>
        ${data?.stale ? `<div class="price-model-feedback leader-stale" role="status">${escapeHtml(dict.leaderStale)}</div>` : ""}
        ${request.cycle ? leaderCycleInfo(rangeData, dict) : ""}
      `;
      const leaderApi = leaderTotals?.turns
        ? formatApiEstimate(leaderTotals.api_estimate, leaderTotals.turns, dict, !!rangeData.partial)
        : null;
      const showVendors = state.leaderScope === "all" && Object.keys(rangeData?.vendor_totals || {}).length > 0;
      const leaderApiHtml = leaderApi ? `
        <div class="leader-rank-controls">
          <${showVendors ? "button" : "div"} class="leaderboard-estimate"
            ${showVendors ? `type="button" data-leader-vendors aria-expanded="${state.leaderVendorsOpen}"` : ""}
            title="${escapeHtml([showVendors && dict.leaderBreakdown, dict.leaderboardApiScope, leaderApi.detail].filter(Boolean).join(" · "))}">
            <span class="leader-estimate-label">${escapeHtml(dict.leaderboardApiTotal)}
              ${showVendors ? `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 5 3 3 3-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>` : ""}
            </span>
            <span class="leaderboard-estimate-value">
              ${leaderApi.coverage ? `<span class="api-estimate-coverage">${escapeHtml(leaderApi.coverage)}</span>` : ""}
              ${leaderApi.amounts.map((amount) => `<strong>${escapeHtml(amount)}</strong>`).join("")}
            </span>
          </${showVendors ? "button" : "div"}>
          <div class="leader-sort" role="group" aria-label="${escapeHtml(dict.leaderSort)}">
            ${[["tokens", dict.leaderTokens], ["cost", dict.leaderCost]].map(([id, label]) => `
              <button type="button" data-leader-sort="${id}" aria-pressed="${state.leaderSort === id}"
                title="${escapeHtml(id === "cost" ? dict.leaderOrderHint : dict.leaderTokens)}">${escapeHtml(label)}<span aria-hidden="true">↓</span></button>`).join("")}
          </div>
        </div>
      ` : "";

      if (!models.length && activeLoading) {
        leaderCard.innerHTML = `
          <div class="card-scan-bar" aria-hidden="true"></div>
          ${leaderHeadHtml}
          ${buildLeaderboardSkeletonHtml(dict)}
        `;
      } else if (!models.length) {
        leaderCard.innerHTML = `
          ${activeScanning ? `<div class="card-scan-bar" aria-hidden="true"></div>` : ""}
          ${leaderHeadHtml}
          ${buildRetentionHintBarHtml(leaderRetentionNotice, "leader-retention-bar")}
          ${leaderApiHtml}
          <div class="inline-state-box">
            <span>${escapeHtml(emptyText)}</span>
          </div>
        `;
      } else {
        const ranked = rankModels(models, byCost, dict, !!rangeData.partial);
        const showSourceTag = state.leaderScope === "all" || activePid === "antigravity";
        const fadeClass = state.justHydratedTokens ? "data-fade-in" : "";
        const staggerCls = shouldStagger ? "stagger-in" : "";
        const rows = ranked
          .map(({ model: m, api, group, first, value, max, count }, idx) => {
            const mt = m.totals || {};
            const pct = max > 0 && value > 0 ? Math.max(1, value * 100 / max) : 0;
            const heading = first && byCost && (count < models.length || group === "missing" || group === "mixed")
              ? `<div class="leader-unit" data-leader-unit="${group}">${escapeHtml(dict.leaderUnits[group])} · ${count}</div>` : "";
            const isTop = first && group !== "missing";
            const srcTag = showSourceTag && m.source
              ? `<span class="model-src-tag">${escapeHtml(formatSourceShortTag(m.source))}</span>`
              : "";
            const hitPct = computeCacheHitRate(mt);
            const hitPart =
              hitPct != null
                ? ` · ${dict.leaderboardHitRate(formatCacheHitPct(hitPct))}`
                : "";
            const speedBadgeHtml = buildModelSpeedBadgeHtml(data.speeds.get(`${m.source}|${m.model}`), request.range);
            const tokens = escapeHtml(formatTokens(mt.total_tokens));
            const cost = `<span class="leader-api-estimate" title="${escapeHtml(api.detail)}">${byCost ? "" : escapeHtml(dict.apiEstimate) + " "}${escapeHtml(api.value)}</span>`;
            return `
              ${heading}
              <div class="model-leader-row ${staggerCls} ${isTop ? "top-one" : ""}" style="--stagger:${Math.min(idx, 8)}" ${isTop ? 'data-spotlight="dark"' : ""}>
                <div class="hatched-bar-top">
                  <div class="model-name-wrap">
                    <span class="model-name-mono">${escapeHtml(usageModelLabel(m.model))}</span>
                    ${srcTag}
                    ${speedBadgeHtml}
                  </div>
                  <span class="hatched-bar-val">${byCost ? cost : tokens}</span>
                </div>
                ${group !== "missing" ? `<div class="hatched-track">
                  <div class="hatched-fill ${isTop ? "accent" : ""}" style="width:${pct.toFixed(1)}%"></div>
                </div>` : ""}
                <div class="hatched-bar-sub">
                  <span>${escapeHtml(dict.tokInput)} ${escapeHtml(formatTokens(mt.input_tokens))} · ${escapeHtml(dict.tokCache)} ${escapeHtml(formatTokens(mt.cached_input_tokens))}${escapeHtml(hitPart)}</span>
                  <span>${byCost ? `${tokens} ${dict.leaderTokens}` : cost} · ${escapeHtml(dict.turnsCount(mt.turns || 0))}</span>
                </div>
              </div>
            `;
          })
          .join("");

        const leaderScanBar = activeScanning
          ? `<div class="card-scan-bar" aria-hidden="true"></div>`
          : "";

        leaderCard.innerHTML = `
          ${leaderScanBar}
          ${leaderHeadHtml}
          ${buildRetentionHintBarHtml(leaderRetentionNotice, "leader-retention-bar")}
          ${leaderApiHtml}
          <div class="scroll-stack ${fadeClass}">
            ${showVendors && state.leaderVendorsOpen ? leaderVendorSummary(rangeData.vendor_totals, dict, !!rangeData.partial) : ""}
            ${rows}
          </div>
        `;
        const stack = leaderCard.querySelector(".scroll-stack");
        if (stack && prevScrollTop > 0) {
          stack.scrollTop = prevScrollTop;
        }
      }

      const leaderRangePills = leaderCard.querySelector(".leader-range-pills");
      renderPriceStatus();
      if (leaderRangePills) {
        const thumb = leaderRangePills.querySelector(".seg-thumb");
        const activeBtn = leaderRangePills.querySelector(".range-btn.active");
        syncHorizontalThumb(
          leaderRangePills,
          activeBtn,
          thumb,
          state.prevLeaderRangeThumbRect,
          !state.prevLeaderRangeThumbRect
        );
        state.prevLeaderRangeThumbRect = null;
        leaderRangePills.querySelectorAll(".range-btn").forEach((btn) => {
          btn.addEventListener("click", () => {
            if (btn.dataset.range === request.range) return;
            state.prevLeaderRangeThumbRect = activeBtn && {
              left: activeBtn.offsetLeft, top: activeBtn.offsetTop,
              width: activeBtn.offsetWidth, height: activeBtn.offsetHeight,
            };
            state.leaderRange = btn.dataset.range;
            if (state.leaderRange === "last_180d") loadCliRetentionStatus(false);
            state.animateNextModels = true;
            renderModelsView(state.view);
          });
        });
      }
      leaderCard.querySelectorAll("[data-leader-scope]").forEach((btn) => {
        btn.addEventListener("click", () => selectLeaderScope(btn.dataset.leaderScope));
      });
      leaderCard.querySelector("[data-leader-vendors]")?.addEventListener("click", () => {
        state.leaderVendorsOpen = !state.leaderVendorsOpen;
        renderModelsView(state.view);
      });
      leaderCard.querySelectorAll("[data-leader-sort]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sort = btn.dataset.leaderSort;
          if (state.leaderSort === sort) return;
          state.leaderSort = sort;
          try { window.localStorage?.setItem(LEADER_SORT_KEY, sort); } catch { /* session only */ }
          renderModelsView(state.view);
        });
      });
      if (restoreControl) {
        Array.from(leaderCard.querySelectorAll("button")).find((btn) =>
          btn.dataset[restoreControl] === restoreValue)?.focus({ preventScroll: true });
      }
      wireRetentionHintBar(leaderCard);
    }

    if (state.activeView === "models") {
      state.animateNextModels = false;
    }
  }

  function syncSettingsTabsThumb(immediate = false) {
    const view = $("view-settings");
    if (!view || view.classList.contains("hidden")) return;
    const nav = $("settings-tabs");
    const thumb = $("settings-tabs-thumb");
    if (!nav || !thumb) return;
    const activeBtn = nav.querySelector(".settings-tab.active");
    syncHorizontalThumb(
      nav,
      activeBtn,
      thumb,
      null,
      immediate || !state.settingsTabThumbInitialized
    );
    if (activeBtn && activeBtn.offsetWidth) {
      state.settingsTabThumbInitialized = true;
    }
  }

  function syncSettingsTabsDom(tab = state.settingsTab) {
    const activeTab = SETTINGS_TABS.includes(tab) ? tab : "general";
    state.settingsTab = activeTab;
    document.querySelectorAll("#settings-tabs .settings-tab").forEach((btn) => {
      const isActive = btn.dataset.settingsTab === activeTab;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
      btn.tabIndex = isActive ? 0 : -1;
    });
    SETTINGS_TABS.forEach((key) => {
      const panel = $(`settings-panel-${key}`);
      if (panel) panel.classList.toggle("hidden", key !== activeTab);
    });
  }

  function setSettingsTab(tab, options = {}) {
    const next = SETTINGS_TABS.includes(tab) ? tab : "general";
    const changed = next !== state.settingsTab;
    syncSettingsTabsDom(next);
    const body = $("settings-body");
    if (body && changed && !options.preserveScroll) {
      body.scrollTop = 0;
    }
    if (state.activeView === "settings") {
      syncSettingsTabsThumb(!!options.immediate);
      if (next === "menubar" && state.view) {
        renderTrayPreview(state.view);
      }
    }
  }

  function openSettingsTab(tab, opts = {}) {
    if (tab && SETTINGS_TABS.includes(tab)) {
      setSettingsTab(tab, { immediate: true });
    }
    if (opts.openCliPaths) {
      const disc = $("cli-paths-disclosure");
      if (disc) disc.open = true;
    }
    switchView("settings");
    if (opts.openCliPaths) {
      requestAnimationFrame(() => {
        const disc = $("cli-paths-disclosure");
        if (disc && typeof disc.scrollIntoView === "function") {
          disc.scrollIntoView({ block: "nearest", behavior: "auto" });
        }
      });
    }
  }

  function selectTrayPreviewQuota(pid, view, trayMetric) {
    const pState = getProviderState(view, pid);
    const snap = pState?.snapshot || null;
    const weeklyLabel = (w) =>
      /month|30d/i.test(String(w?.status_text || "")) ? "Monthly" : "Weekly";
    const placeholderLabel =
      trayMetric === "session"
        ? "Session"
        : trayMetric === "lowest"
          ? "Quota"
          : "Weekly";

    let group = snap ? getPrimaryGroup(snap, pid) : null;
    if (group && !group.weekly && !group.five_hour) {
      group = (snap.groups || []).find((g) => g.weekly || g.five_hour) || null;
    }
    const w7 = group?.weekly || null;
    const w5 = group?.five_hour || null;

    let chosen = null;
    if (trayMetric === "session") {
      if (w5) chosen = { label: "Session", pct: w5.remaining_percent };
      else if (w7) chosen = { label: weeklyLabel(w7), pct: w7.remaining_percent };
    } else if (trayMetric === "lowest") {
      if (w5 && w7) {
        chosen =
          Number(w5.remaining_percent) < Number(w7.remaining_percent)
            ? { label: "Session", pct: w5.remaining_percent }
            : { label: weeklyLabel(w7), pct: w7.remaining_percent };
      } else if (w5) {
        chosen = { label: "Session", pct: w5.remaining_percent };
      } else if (w7) {
        chosen = { label: weeklyLabel(w7), pct: w7.remaining_percent };
      }
    } else {
      if (w7) chosen = { label: weeklyLabel(w7), pct: w7.remaining_percent };
      else if (w5) chosen = { label: "Session", pct: w5.remaining_percent };
    }

    if (pState?.refreshing) {
      return {
        label: chosen ? chosen.label : placeholderLabel,
        value: "…",
        placeholder: true,
      };
    }
    if (chosen) {
      return {
        label: chosen.label,
        value: `${Math.round(clampPct(chosen.pct))}%`,
        placeholder: false,
      };
    }
    return {
      label: placeholderLabel,
      value: "—",
      placeholder: true,
    };
  }

  function renderTrayPreview(view = state.view) {
    const strip = $("tray-preview-strip");
    if (!strip || !view) return;
    const s = view.settings || {};
    const hiddenProvs = getHiddenProviders(view);
    const showQuota = s.show_tray_title !== false;
    const showTokens = !!s.show_tray_tokens;
    const pinnedTrayProvs = (Array.isArray(s.tray_quota_providers) ? s.tray_quota_providers : [])
      .filter((pid) => QUOTA_TRAY_PROVIDERS.includes(pid) && !hiddenProvs.includes(pid));
    const trayMetric =
      s.tray_quota_metric === "session" || s.tray_quota_metric === "lowest"
        ? s.tray_quota_metric
        : "weekly";

    let previewProvs = [];
    if (showQuota) {
      if (pinnedTrayProvs.length > 0) {
        previewProvs = QUOTA_TRAY_PROVIDERS.filter((pid) => pinnedTrayProvs.includes(pid));
      } else {
        const active = getActiveProvider(view);
        if (QUOTA_TRAY_PROVIDERS.includes(active) && !hiddenProvs.includes(active)) {
          previewProvs = [active];
        }
      }
    }

    const allTokenReport = state.tokenCache.get("all");
    const rawTodayTokens = allTokenReport?.today?.totals?.total_tokens;
    const hasLiveTokens = typeof rawTodayTokens === "number";
    const tokenText = hasLiveTokens
      ? formatTokens(rawTodayTokens)
      : state.lang === "zh"
        ? "120万"
        : "1.2M";

    const parts = [];
    if (previewProvs.length === 0 && !showTokens) {
      parts.push(
        `<span class="tray-preview-item"><span class="tray-preview-icon">${TRAY_PREVIEW_ICONS.vibebar}</span></span>`
      );
    } else if (previewProvs.length === 0 && showTokens) {
      parts.push(
        `<span class="tray-preview-item"><span class="tray-preview-icon">${TRAY_PREVIEW_ICONS.vibebar}</span><span class="tray-preview-stack"><span class="tray-preview-k">Tokens</span><span class="tray-preview-v${hasLiveTokens ? "" : " is-placeholder"}">${escapeHtml(tokenText)}</span></span></span>`
      );
    } else {
      previewProvs.forEach((pid) => {
        const q = selectTrayPreviewQuota(pid, view, trayMetric);
        const iconSvg = TRAY_PREVIEW_ICONS[pid] || TRAY_PREVIEW_ICONS.vibebar;
        parts.push(
          `<span class="tray-preview-item" data-preview-provider="${escapeHtml(pid)}"><span class="tray-preview-icon">${iconSvg}</span><span class="tray-preview-stack"><span class="tray-preview-k">${escapeHtml(q.label)}</span><span class="tray-preview-v${q.placeholder ? " is-placeholder" : ""}">${escapeHtml(q.value)}</span></span></span>`
        );
      });
      if (showTokens) {
        parts.push(`<span class="tray-preview-divider" aria-hidden="true"></span>`);
        parts.push(
          `<span class="tray-preview-item" data-preview-tokens="true"><span class="tray-preview-stack"><span class="tray-preview-k">Tokens</span><span class="tray-preview-v${hasLiveTokens ? "" : " is-placeholder"}">${escapeHtml(tokenText)}</span></span></span>`
        );
      }
    }

    strip.innerHTML = parts.join("");
  }

  function renderSettings(view) {
    if (!view) return;
    const dict = t();
    const s = view.settings || {};

    // Tab 1: General
    const langPref = s.language || "auto";
    document.querySelectorAll("#language-segmented .seg-item").forEach((btn) => {
      const active = btn.dataset.lang === langPref;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    syncThemeControls();

    const mode = s.refresh_mode || "random";
    const tier = normalizeRandomTier(s.random_refresh_tier);
    const fixedMins = normalizeFixedMinutes(s.refresh_interval_minutes);
    const tierMeta = RANDOM_TIERS[tier];
    const selectVal =
      (mode === "manual" || mode === "local")
        ? mode
        : mode === "fixed"
          ? `fixed:${fixedMins}`
          : `random:${tier}`;

    const policySelect = $("opt-refresh-policy");
    if (policySelect && policySelect.value !== selectVal) {
      policySelect.value = selectVal;
    }

    const helpRefresh = $("help-refresh");
    if (helpRefresh) {
      if (mode === "local") {
        helpRefresh.textContent = dict.helpRefreshLocalShort;
      } else if (mode === "manual") {
        helpRefresh.textContent = dict.helpRefreshManualShort;
      } else if (mode === "fixed") {
        helpRefresh.textContent = dict.helpRefreshFixedShort(fixedMins);
      } else {
        helpRefresh.textContent = dict.helpRefreshRandomShort(
          tierMeta.base,
          tierMeta.idleMax
        );
      }
    }

    const alertEnabled = s.low_quota_alert_enabled !== false;
    const activeThresholds =
      Array.isArray(s.alert_thresholds) && s.alert_thresholds.length
        ? s.alert_thresholds.map(Number)
        : [10, 5];
    const alertSwitch = $("opt-alert-enabled");
    if (alertSwitch) alertSwitch.checked = alertEnabled;
    const alertRow = $("alert-controls-row");
    if (alertRow) alertRow.classList.toggle("hidden", !alertEnabled);
    document.querySelectorAll("#alert-thresholds .threshold-chip").forEach((btn) => {
      const th = Number(btn.dataset.threshold);
      const active = activeThresholds.includes(th);
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
      btn.disabled = !alertEnabled;
    });

    const launchSwitch = $("opt-launch-at-login");
    if (launchSwitch && !state.launchAtLoginPending) {
      launchSwitch.checked = !!view.launch_at_login;
    }

    const hideDockSwitch = $("opt-hide-dock-icon");
    if (hideDockSwitch) {
      hideDockSwitch.disabled = view.tray_available === false;
      hideDockSwitch.checked = trayOnly(view);
    }
    const minBtnSettings = $("btn-minimize");
    if (minBtnSettings) minBtnSettings.classList.toggle("hidden", trayOnly(view));

    const maskSwitch = $("opt-mask-account");
    if (maskSwitch) maskSwitch.checked = !!s.mask_account;

    // Tab 2: Menu Bar
    const hiddenProvs = getHiddenProviders(view);
    const visibleProvs = getVisibleProviders(view);
    const availableQuotaProvs = QUOTA_TRAY_PROVIDERS.filter(
      (pid) => !hiddenProvs.includes(pid)
    );

    const showQuota = s.show_tray_title !== false;
    const showTokens = !!s.show_tray_tokens;
    const pinnedTrayProvs = (Array.isArray(s.tray_quota_providers) ? s.tray_quota_providers : [])
      .filter((pid) => QUOTA_TRAY_PROVIDERS.includes(pid) && !hiddenProvs.includes(pid));
    if (pinnedTrayProvs.length > 0) {
      state.lastCustomTrayProviders = [...pinnedTrayProvs];
    }
    const trayMode = !showQuota
      ? "off"
      : pinnedTrayProvs.length > 0
        ? "custom"
        : "follow";
    const trayMetric =
      s.tray_quota_metric === "session" || s.tray_quota_metric === "lowest"
        ? s.tray_quota_metric
        : "weekly";

    document.querySelectorAll("#tray-mode-segmented .seg-item").forEach((btn) => {
      const m = btn.dataset.trayMode;
      const active = m === trayMode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
      if (m === "custom") {
        btn.disabled = availableQuotaProvs.length === 0;
      }
    });

    const customProvsRow = $("tray-custom-providers-row");
    if (customProvsRow) {
      customProvsRow.classList.toggle("hidden", trayMode !== "custom");
    }

    document.querySelectorAll("#tray-provider-chips .prov-vis-chip").forEach((btn) => {
      const tp = btn.dataset.trayProvider;
      const isHiddenProv = hiddenProvs.includes(tp);
      btn.classList.toggle("hidden", isHiddenProv);
      const active = trayMode === "custom" && pinnedTrayProvs.includes(tp);
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
      btn.disabled = active && pinnedTrayProvs.length <= 1;
    });

    const metricRow = $("tray-metric-row");
    if (metricRow) {
      metricRow.classList.toggle("hidden", trayMode === "off");
    }
    document.querySelectorAll("#tray-metric-segmented .seg-item").forEach((btn) => {
      const active = btn.dataset.trayMetric === trayMetric;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    const trayTokensSwitch = $("opt-tray-tokens");
    if (trayTokensSwitch) trayTokensSwitch.checked = showTokens;

    const helpTray = $("help-tray-display");
    if (helpTray) {
      if (view.tray_available === false) {
        helpTray.textContent = dict.trayUnavailable;
      } else if (trayMode === "off") {
        helpTray.textContent = showTokens
          ? dict.trayHelpOffWithTokens
          : IS_LINUX ? dict.trayHelpOffOnlyLinux : dict.trayHelpOffOnly;
      } else if (trayMode === "custom") {
        helpTray.textContent =
          !IS_LINUX && pinnedTrayProvs.length > 4
            ? dict.trayHelpWide(pinnedTrayProvs.length)
            : dict.trayHelpCustom(pinnedTrayProvs.length);
      } else {
        helpTray.textContent = dict.trayHelpFollow;
      }
    }

    renderTrayPreview(view);

    // Tab 3: CLIs & Updates
    const visCountEl = $("badge-visible-count");
    if (visCountEl) {
      visCountEl.textContent = `${visibleProvs.length}/${PROVIDERS.length}`;
    }

    document.querySelectorAll("#provider-vis-chips .prov-vis-chip").forEach((btn) => {
      const pid = btn.dataset.visProvider;
      const isVisible = !hiddenProvs.includes(pid);
      const meta = getProviderMeta(pid);
      const pState = getProviderState(view, pid);
      btn.classList.toggle("active", isVisible);
      btn.setAttribute("aria-pressed", String(isVisible));
      btn.disabled = isVisible && visibleProvs.length <= 1;
      btn.title = pState?.detected_path
        ? `${meta.name} · ${pState.detected_path}`
        : isLocalTokenOnlyMode(pState?.snapshot)
          ? `${meta.name} · ${meta.poolsBadge} (${meta.logHint})`
          : `${meta.name} · ${localLogsOnly() ? dict.refreshOptLocal : dict.cliNotDetected}`;
    });

    const uninstalledVisible = visibleProvs.filter((pid) => {
      const pState = getProviderState(view, pid);
      return !localLogsOnly() && !pState?.detected_path && !isLocalTokenOnlyMode(pState?.snapshot);
    });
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

    let detectedCount = 0;
    let customCount = 0;
    PROVIDERS.forEach((pid) => {
      const meta = getProviderMeta(pid);
      const pState = getProviderState(view, pid);
      const input = meta.inputId ? $(meta.inputId) : null;
      const dot = $(meta.dotId);
      const statusEl = $(meta.statusId);
      const installBtn = $(meta.installBtnId);
      const customPath = meta.customPathKey ? String(s[meta.customPathKey] || "").trim() : "";
      if (customPath) customCount += 1;
      if (pState?.detected_path) detectedCount += 1;

      if (
        input &&
        document.activeElement !== input &&
        !state.dirtyPathInputs.has(meta.inputId)
      ) {
        input.value = customPath;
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
          statusEl.textContent = localLogsOnly() ? dict.refreshOptLocal : dict.cliNotDetected;
          statusEl.title = "";
          statusEl.classList.remove("found");
        }
      }
      if (installBtn) {
        if (localLogsOnly() || pState?.detected_path) {
          installBtn.classList.add("hidden");
        } else {
          installBtn.innerHTML = `<span>${escapeHtml(dict.installShortBtn)}</span>${buildExternalArrowSvg(10)}`;
          installBtn.title = dict.installGuideTitle(meta.name);
          installBtn.setAttribute("aria-label", dict.installGuideTitle(meta.name));
          installBtn.classList.remove("hidden");
        }
      }
    });

    const cliPathsSummary = $("cli-paths-summary");
    if (cliPathsSummary) {
      cliPathsSummary.textContent = localLogsOnly() ? dict.refreshOptLocal :
        customCount > 0
          ? dict.cliPathsSummaryCustom(customCount, detectedCount, PROVIDERS.length)
          : dict.cliPathsSummaryAuto(detectedCount, PROVIDERS.length);
    }

    renderSettingsRetentionRow();
    renderUpdateSection(view);
    renderPriceStatus();
  }

  // ==================== >30D CLI SESSION RETENTION GUIDANCE (READ-ONLY) ====================
  function getRetentionIconSrc(cliId) {
    if (cliId === "gemini") return "./icons/antigravity-color.svg";
    if (cliId === "claude") return "./icons/claude-color.svg";
    if (cliId === "codebuddy") return "./icons/codebuddy-color.svg";
    if (cliId === "qoder") return "./icons/qoder-color.svg";
    return "./icons/antigravity-color.svg";
  }

  function isRetentionItemPresent(item) {
    if (!item) return false;
    if (item.installed_or_present) return true;
    // Gemini CLI is separate from Antigravity IDE; rely on Rust's ~/.gemini/tmp or settings.json check.
    if (item.id === "gemini") return false;
    const pState = getProviderState(state.view, item.provider_id);
    return Boolean(pState?.detected_path);
  }

  function isRetentionItemAttention(item) {
    return Boolean(
      item &&
        item.effective_days != null &&
        item.effective_days <= 30 &&
        isRetentionItemPresent(item)
    );
  }

  function getRetentionItemsForScope(scopeKey) {
    const list = Array.isArray(state.cliRetentionList) ? state.cliRetentionList : [];
    if (!list.length) return [];
    const hidden = getHiddenProviders(state.view);
    if (scopeKey === "all") {
      return list.filter((item) => !hidden.includes(item.provider_id));
    }
    if (scopeKey === "gemini") {
      return list.filter((item) => item.id === "gemini");
    }
    if (scopeKey === "antigravity") {
      return list.filter((item) => item.id === "gemini");
    }
    if (scopeKey === "claude" || scopeKey === "codebuddy" || scopeKey === "qoder") {
      return list.filter((item) => item.id === scopeKey);
    }
    return [];
  }

  function getEffectiveRetentionScopeForOverview() {
    if (state.tokenScope === "all") {
      return getEffectiveTokenSource();
    }
    const active = getActiveProvider();
    if (active === "antigravity" && state.tokenSource === "gemini") {
      return "gemini";
    }
    return active;
  }

  function hasTokensOlderThan30Days(daily, scopeKey) {
    if (!Array.isArray(daily) || daily.length <= 30) return true;
    const older = daily.slice(0, daily.length - 30);
    let sum = 0;
    for (const pt of older) {
      if (!pt) continue;
      if (scopeKey === "all") {
        sum += pt.totals?.total_tokens || 0;
      } else if (scopeKey === "antigravity") {
        sum += (pt.antigravity?.total_tokens || 0) + (pt.gemini?.total_tokens || 0);
      } else {
        sum += getSourceTotalsByKey(pt, scopeKey)?.total_tokens || 0;
      }
      if (sum > 0) return true;
    }
    return false;
  }

  function isRetentionScopeDismissed(scopeKey) {
    return Boolean(state.retentionDismissedScopes && state.retentionDismissedScopes[scopeKey]);
  }

  function dismissRetentionScope(scopeKey) {
    if (!scopeKey) return;
    state.retentionDismissedScopes = {
      ...(state.retentionDismissedScopes || {}),
      [scopeKey]: true,
    };
    persistRetentionDismissedScopes(state.retentionDismissedScopes);
    if (state.view) {
      renderAnalyticsCard();
      renderModelsView(state.view);
    }
    renderShareRetentionBar();
  }

  function getSmartRetentionNotice(scopeKey, daily, windowDays) {
    if (windowDays <= 30) return null;
    if (!Array.isArray(state.cliRetentionList)) {
      if (!state.cliRetentionLoading) {
        loadCliRetentionStatus(false);
      }
      return null;
    }
    if (isRetentionScopeDismissed(scopeKey)) return null;
    if (Array.isArray(daily) && daily.length > 30 && hasTokensOlderThan30Days(daily, scopeKey)) {
      return null;
    }
    const attention = getRetentionItemsForScope(scopeKey).filter(isRetentionItemAttention);
    if (!attention.length) return null;
    return { scopeKey, items: attention };
  }

  function buildRetentionHintBarInnerHtml(notice) {
    if (!notice || !notice.items?.length) return "";
    const dict = t();
    const items = notice.items;
    const text =
      items.length === 1
        ? dict.retentionHintSingle(items[0].label, items[0].effective_days || 30)
        : dict.retentionHintMulti(items.map((i) => i.label).join(" · "));
    return `
      <span class="retention-hint-copy" title="${escapeHtml(text)}">
        <span class="retention-hint-dot" aria-hidden="true"></span>
        <span class="retention-hint-text">${escapeHtml(text)}</span>
      </span>
      <span class="retention-hint-actions">
        <button type="button" class="retention-guide-btn" data-open-retention-guide="${escapeHtml(notice.scopeKey)}">${escapeHtml(dict.retentionGuideBtn)}</button>
        <button type="button" class="retention-dismiss-btn" data-dismiss-retention="${escapeHtml(notice.scopeKey)}" title="${escapeHtml(dict.retentionDismissTitle)}" aria-label="${escapeHtml(dict.retentionDismissTitle)}">
          <svg viewBox="0 0 12 12" width="9" height="9" fill="none" aria-hidden="true">
            <path d="M3 3l6 6M9 3L3 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          </svg>
        </button>
      </span>
    `;
  }

  function buildRetentionHintBarHtml(notice, extraClass) {
    if (!notice || !notice.items?.length) return "";
    return `<div class="retention-hint-bar ${extraClass || ""}" role="note">${buildRetentionHintBarInnerHtml(notice)}</div>`;
  }

  function wireRetentionHintBar(container) {
    if (!container) return;
    container.querySelectorAll("[data-open-retention-guide]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openRetentionGuideModal(btn.dataset.openRetentionGuide || "all");
      });
    });
    container.querySelectorAll("[data-dismiss-retention]").forEach((btn) => {
      btn.addEventListener("click", () => {
        dismissRetentionScope(btn.dataset.dismissRetention || "all");
      });
    });
  }

  function renderShareRetentionBar() {
    const bar = $("share-retention-bar");
    if (!bar) return;
    const winDays =
      state.shareRange === "180d" ? 180 : state.shareRange === "90d" ? 90 : 30;
    if (
      winDays <= 30 ||
      state.heatmapScanning ||
      !heatmapSupportsRange(state.heatmapReport, state.shareRange)
    ) {
      bar.classList.add("hidden");
      bar.innerHTML = "";
      return;
    }
    const allDaily = Array.isArray(state.heatmapReport?.daily) ? state.heatmapReport.daily : [];
    const sliced = allDaily.length > winDays ? allDaily.slice(allDaily.length - winDays) : allDaily;
    const notice = getSmartRetentionNotice(state.shareScope, sliced, winDays);
    if (!notice) {
      bar.classList.add("hidden");
      bar.innerHTML = "";
      return;
    }
    bar.innerHTML = buildRetentionHintBarInnerHtml(notice);
    bar.classList.remove("hidden");
    wireRetentionHintBar(bar);
  }

  function renderSettingsRetentionRow() {
    const subEl = $("sub-cli-retention");
    const badgeEl = $("badge-cli-retention");
    if (!subEl) return;
    const dict = t();
    if (!Array.isArray(state.cliRetentionList)) {
      subEl.textContent = dict.retentionSettingsSubLoading;
      if (badgeEl) {
        badgeEl.classList.add("hidden");
        badgeEl.textContent = "";
      }
      return;
    }
    const attention = getRetentionItemsForScope("all").filter(isRetentionItemAttention);
    if (attention.length > 0) {
      subEl.textContent = dict.retentionSettingsSubWarn(
        attention.map((i) => i.label).join(" · ")
      );
      if (badgeEl) {
        badgeEl.textContent = dict.retentionSettingsBadgeWarn(attention.length);
        badgeEl.className = "retention-summary-pill tone-warn";
      }
    } else {
      subEl.textContent = dict.retentionSettingsSubOk;
      if (badgeEl) {
        badgeEl.textContent = dict.retentionSettingsBadgeOk;
        badgeEl.className = "retention-summary-pill tone-ok";
      }
    }
  }

  function renderRetentionGuideModal() {
    const body = $("retention-modal-body");
    const recheckBtn = $("btn-retention-recheck");
    if (!body) return;
    const dict = t();
    if (recheckBtn) {
      recheckBtn.textContent = state.cliRetentionLoading
        ? dict.retentionModalRechecking
        : dict.retentionModalRecheck;
      recheckBtn.disabled = state.cliRetentionLoading;
    }
    const list = Array.isArray(state.cliRetentionList) ? [...state.cliRetentionList] : [];
    const focus = state.retentionModalFocusScope || "all";
    const matchesFocus = (item) =>
      focus !== "all" &&
      (item.id === focus ||
        item.provider_id === focus ||
        (focus === "antigravity" && item.id === "gemini"));

    list.sort((a, b) => {
      const af = matchesFocus(a) ? 0 : 1;
      const bf = matchesFocus(b) ? 0 : 1;
      if (af !== bf) return af - bf;
      const aa = isRetentionItemAttention(a) ? 0 : 1;
      const ba = isRetentionItemAttention(b) ? 0 : 1;
      if (aa !== ba) return aa - ba;
      const ap = isRetentionItemPresent(a) ? 0 : 1;
      const bp = isRetentionItemPresent(b) ? 0 : 1;
      return ap - bp;
    });

    const cardsHtml = list
      .map((item) => {
        const present = isRetentionItemPresent(item);
        const attention = isRetentionItemAttention(item);
        let badgeText = dict.retentionBadgeNotFound;
        let badgeCls = "badge-muted";
        if (present) {
          if (item.status === "unlimited") {
            badgeText = dict.retentionBadgeUnlimited;
            badgeCls = "badge-ok";
          } else if (item.status === "extended" && item.effective_days) {
            badgeText = dict.retentionBadgeExtended(item.effective_days);
            badgeCls = "badge-ok";
          } else if (item.status === "limited_default") {
            badgeText = dict.retentionBadgeDefault(item.effective_days || 30);
            badgeCls = "badge-warn";
          } else {
            badgeText = dict.retentionBadgeCustom(item.effective_days || 30);
            badgeCls = "badge-warn";
          }
        }
        const noteText =
          item.id === "gemini"
            ? dict.retentionNoteGemini
            : item.id === "qoder"
              ? dict.retentionNoteQoder
              : dict.retentionNoteZeroReject;
        const cmdRowHtml = item.cli_command
          ? `
            <div class="retention-cmd-row">
              <code class="retention-cmd-code">${escapeHtml(item.cli_command)}</code>
              <button type="button" class="pill-btn-light pill-btn-sm" data-retention-copy-cmd="${escapeHtml(item.id)}">${escapeHtml(dict.retentionCopyCmdBtn)}</button>
            </div>
          `
          : "";
        const openBtnLabel = item.settings_exists
          ? dict.retentionRevealFileBtn
          : dict.retentionOpenDirBtn;
        const missingFileNote =
          present && !item.settings_exists
            ? `<div class="retention-cli-note">${escapeHtml(dict.retentionFileNotCreated)}</div>`
            : "";

        return `
          <div class="retention-cli-card ${attention ? "is-attention" : ""} ${!present ? "is-muted" : ""}">
            <div class="retention-cli-head">
              <div class="retention-cli-id">
                <img class="cli-mini-logo" src="${escapeHtml(getRetentionIconSrc(item.id))}" width="15" height="15" alt="" />
                <span class="retention-cli-name">${escapeHtml(item.label)}</span>
                <span class="retention-cli-path" title="${escapeHtml(item.settings_path)}">${escapeHtml(item.display_path)}</span>
              </div>
              <span class="retention-status-badge ${badgeCls}">${escapeHtml(badgeText)}</span>
            </div>
            <div class="retention-cli-note">${escapeHtml(noteText)}</div>
            ${missingFileNote}
            ${cmdRowHtml}
            <div class="retention-code-box">
              <pre class="retention-code-pre">${escapeHtml(item.snippet_json)}</pre>
            </div>
            <div class="retention-card-actions">
              <div class="retention-card-action-group">
                <button type="button" class="pill-btn-light pill-btn-sm" data-retention-copy-json="${escapeHtml(item.id)}">${escapeHtml(dict.retentionCopyJsonBtn)}</button>
                <button type="button" class="pill-btn-light pill-btn-sm" data-retention-open="${escapeHtml(item.id)}">${escapeHtml(openBtnLabel)}</button>
              </div>
              <span class="retention-action-feedback" data-retention-feedback="${escapeHtml(item.id)}"></span>
            </div>
          </div>
        `;
      })
      .join("");

    body.innerHTML = `
      <div class="retention-modal-callout">
        <strong>${escapeHtml(dict.retentionModalCalloutLead)}</strong>
        <span>${escapeHtml(dict.retentionModalCalloutBody)}</span>
      </div>
      <div class="retention-cli-list">${cardsHtml}</div>
      <div class="retention-modal-footer-note">${escapeHtml(dict.retentionFooterOthers)}</div>
    `;

    const byId = new Map(list.map((i) => [i.id, i]));
    body.querySelectorAll("[data-retention-copy-json]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const item = byId.get(btn.dataset.retentionCopyJson);
        if (!item) return;
        const ok = await copyTextToClipboard(item.snippet_json);
        if (ok) {
          const orig = btn.textContent;
          btn.textContent = dict.copiedShort;
          setTimeout(() => {
            btn.textContent = orig;
          }, 1400);
        }
      });
    });
    body.querySelectorAll("[data-retention-copy-cmd]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const item = byId.get(btn.dataset.retentionCopyCmd);
        if (!item?.cli_command) return;
        const ok = await copyTextToClipboard(item.cli_command);
        if (ok) {
          const orig = btn.textContent;
          btn.textContent = dict.copiedShort;
          setTimeout(() => {
            btn.textContent = orig;
          }, 1400);
        }
      });
    });
    body.querySelectorAll("[data-retention-open]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.retentionOpen;
        const fb = body.querySelector(`[data-retention-feedback="${CSS.escape(id)}"]`);
        if (fb) fb.textContent = "";
        try {
          await invoke("open_cli_retention_settings", { cliId: id });
        } catch (err) {
          if (fb) fb.textContent = String(err || "");
        }
      });
    });
  }

  function openRetentionGuideModal(focusScope = "all") {
    const modal = $("retention-guide-modal");
    if (!modal) return;
    state.retentionModalOpen = true;
    state.retentionModalFocusScope = focusScope || "all";
    modal.classList.remove("hidden");
    renderRetentionGuideModal();
    loadCliRetentionStatus(true);
  }

  function closeRetentionGuideModal() {
    const modal = $("retention-guide-modal");
    state.retentionModalOpen = false;
    if (modal) modal.classList.add("hidden");
  }

  async function loadCliRetentionStatus(force = false) {
    if (state.cliRetentionLoading) return;
    if (
      !force &&
      Array.isArray(state.cliRetentionList) &&
      Date.now() - state.cliRetentionLoadedAt < RETENTION_TTL_MS
    ) {
      return;
    }
    state.cliRetentionLoading = true;
    if (state.retentionModalOpen) renderRetentionGuideModal();
    try {
      const list = await invoke("inspect_cli_session_retention");
      if (Array.isArray(list)) {
        state.cliRetentionList = list;
        state.cliRetentionLoadedAt = Date.now();
      }
    } catch {
      // Pure advisory check — ignore errors gracefully
    } finally {
      state.cliRetentionLoading = false;
      if (state.view) {
        if (state.tokenRange === "last_180d") {
          renderAnalyticsCard();
          renderModelsView(state.view);
        }
        renderSettingsRetentionRow();
      }
      renderShareRetentionBar();
      if (state.retentionModalOpen) renderRetentionGuideModal();
    }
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

    if (state.activeView === "requests") {
      if (state.reqLoading && !state.reqReport) {
        $("status-text").textContent = dict.reqScanning;
      } else if (state.reqReport) {
        $("status-text").textContent = dict.reqStatusHint(
          state.reqReport.summary?.total_requests || 0,
          state.reqReport.scan_duration_ms || 0
        );
      } else {
        $("status-text").textContent = dict.reqScanning;
      }
      const updatedIso = state.reqReport?.scanned_at || state.tokenReport?.scanned_at;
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
      if (mode === "local") {
        $("status-text").textContent = dict.statusLocal;
      } else if (getActiveProvider(view) === "kimi") {
        $("status-text").textContent = dict.kimiManual;
      } else if (mode === "manual") {
        $("status-text").textContent = dict.statusManual;
      } else if (mode === "fixed") {
        const mins = normalizeFixedMinutes(view?.settings?.refresh_interval_minutes);
        $("status-text").textContent = dict.statusFixed(mins, nextStr);
      } else {
        const tierMeta = RANDOM_TIERS[normalizeRandomTier(view?.settings?.random_refresh_tier)];
        const level = Number(view?.refresh_gradient_level || 0);
        $("status-text").textContent = dict.statusRandom(
          dict[tierMeta.labelKey],
          level,
          nextStr
        );
      }
    }

    const isStaleCached = isProviderQuotaStale(pState);
    const updatedIso = isStaleCached
      ? pState?.snapshot?.fetched_at || null
      : pState?.snapshot?.fetched_at || state.tokenReport?.scanned_at;
    const updatedEl = $("updated-time");
    if (isStaleCached) {
      const failTag = staleQuotaTag(pState, dict);
      const staleReason = getProviderStaleReason(pState, meta, dict);
      const lastTs = updatedIso ? formatLastSuccessTimestamp(updatedIso) : "";
      const lastRel = updatedIso ? formatRelativeTime(updatedIso) : "";
      const lastExact = updatedIso ? formatExactLocalTime(updatedIso) : "";
      updatedEl.textContent = lastTs
        ? `${dict.kpiStale} · ${dict.lastSuccessPrefix(`${lastTs} (${lastRel})`)} · ${failTag}`
        : `${dict.kpiStale} · ${failTag}`;
      updatedEl.classList.add("is-stale");
      updatedEl.title = lastExact
        ? `${dict.lastSuccessPrefix(lastExact)} — ${staleReason}`
        : staleReason;
    } else {
      const baseUpdated = updatedIso
        ? dict.updatedPrefix(formatRelativeTime(updatedIso))
        : dict.notChecked;
      updatedEl.textContent = baseUpdated;
      updatedEl.classList.remove("is-stale");
      updatedEl.title = updatedIso ? formatExactLocalTime(updatedIso) : "";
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
    if (!state.reqError || state.dismissedErrors.get("requests") !== state.reqError) {
      state.dismissedErrors.delete("requests");
    }
    if (!state.tokenError || state.dismissedErrors.get("token") !== state.tokenError) {
      state.dismissedErrors.delete("token");
    }
    for (const pid of PROVIDERS) {
      const key = `provider:${pid}`;
      const pState = view ? getProviderState(view, pid) : null;
      // Preserve user-dismissed error across transient `refreshing=true, last_error=null`
      // transitions during background sweeps so identical errors don't re-pop the banner.
      if (pState?.refreshing) continue;
      const pErr = pState?.last_error || null;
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
    } else if (curView === "requests") {
      if (state.reqError) {
        candidates.push({
          key: "requests",
          source: "requests",
          message: String(state.reqError),
          canRetry: true,
        });
      }
    } else if (curView === "overview" || curView === "models") {
      const activePid = getActiveProvider(view);
      const pState = getProviderState(view, activePid);
      const snap = pState?.snapshot;
      const primary = getPrimaryGroup(snap, activePid);
      const hasModeCard = Boolean(
        isBalanceMode(snap) ||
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
      !!(
        pState?.refreshing ||
        state.showTokenLoading ||
        (state.activeView === "requests" && state.reqLoading)
      )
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
      localLogsOnly(),
      isProviderQuotaStale(pState),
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
      state.leaderScope = "current";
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

    const showQuotaCycle = state.quotaCycleMode && state.activeView === "overview";
    const cycleScopeChanged = showQuotaCycle && !currentQuotaCycleReport();
    if (showQuotaCycle) void loadQuotaCycleUsage();
    renderHeroRibbon(view);

    const quotaKey = computeQuotaRenderKey(view);
    if (quotaKey !== state.lastQuotaKey) {
      state.lastQuotaKey = quotaKey;
      renderGaugeCard(view);
      renderObsidianCard(view);
    }

    if (
      cycleScopeChanged ||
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
    const nextHiddenProvs = getHiddenProviders(view);
    const nextHiddenKey = [...nextHiddenProvs].sort().join(",");
    if (state.activeView === "share") {
      renderShareView(prevLang !== state.lang);
    }
    if (state.activeView === "requests") {
      let reqNeedsReload = false;
      if (state.reqScope !== "all" && nextHiddenProvs.includes(state.reqScope)) {
        state.reqScope = "all";
        state.reqModel = "all";
        state.reqSource = null;
        state.reqBucketKey = null;
        state.reqBucketLabel = "";
        state.reqPage = 0;
        reqNeedsReload = true;
      }
      if (state.reqReport && nextHiddenKey !== state.reqLoadedHiddenKey) {
        reqNeedsReload = true;
      }
      renderRequestsView(prevLang !== state.lang);
      if (reqNeedsReload) {
        loadRequestMetrics(false);
      }
    }
    renderModelsView(view);
    renderSettings(view);
    if (prevLang !== state.lang && state.activeView === "settings") {
      syncSettingsTabsThumb(true);
      requestAnimationFrame(() => syncSettingsTabsThumb(true));
    }
    renderStatusbar(view);
    refreshStaleRelativeTimes(view);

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

    const curVer = u?.current_version || "0.1.17";
    const versionBadge = $("badge-update-version");
    const hasAvailableVersion = !!u?.available_version;
    const hasUpdate =
      hasAvailableVersion &&
      (u?.status === "available" || u?.status === "error");
    const isBusy =
      u?.status === "checking" ||
      u?.status === "downloading" ||
      u?.status === "installing";

    const footerMeta = $("settings-footer-meta");
    if (footerMeta) {
      footerMeta.textContent = `v${curVer} · Zero-OAuth`;
    }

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

    const showUpdateDot = Boolean(hasUpdate && !u?.skipped);
    const sidebarDot = $("settings-update-dot");
    if (sidebarDot) {
      sidebarDot.classList.toggle("hidden", !showUpdateDot);
    }
    const tabUpdateDot = $("settings-tab-update-dot");
    if (tabUpdateDot) {
      tabUpdateDot.classList.toggle("hidden", !showUpdateDot);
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
    const proxySummary = $("update-proxy-summary");
    if (proxySummary) {
      proxySummary.textContent =
        proxyMode === "custom"
          ? dict.updateProxyCustom
          : proxyMode === "direct"
            ? dict.updateProxyDirect
            : dict.updateProxySystem;
    }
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

  function heatmapSupportsRange(report, range) {
    if (!report) return false;
    if (range !== "180d") return true;
    const days =
      Number(report.days_scanned) ||
      (Array.isArray(report.daily) ? report.daily.length : 0);
    return days >= 180;
  }

  function isShareInitialScan() {
    return Boolean(
      state.heatmapScanning && !heatmapSupportsRange(state.heatmapReport, state.shareRange)
    );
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
    const swrUpdating = Boolean(
      state.heatmapScanning && heatmapSupportsRange(state.heatmapReport, state.shareRange)
    );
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

    const usableReport = heatmapSupportsRange(state.heatmapReport, state.shareRange)
      ? state.heatmapReport
      : null;

    window.VibeBarShareCard.drawCard(canvas, {
      report: usableReport,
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
    renderShareRetentionBar();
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
    const startedWithoutReport = !heatmapSupportsRange(state.heatmapReport, state.shareRange);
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
        const wasSkeleton = !heatmapSupportsRange(state.heatmapReport, state.shareRange);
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

  /* ==================== REQUESTS & SPEED TELEMETRY ==================== */

  function providerIconPath(src) {
    const s = String(src || "").toLowerCase();
    if (s === "gemini") return "./icons/gemini-color.svg";
    return getProviderMeta(s).iconSrc;
  }

  function formatTpsNum(val) {
    if (val == null || !Number.isFinite(val) || val <= 0) return null;
    return val >= 10 ? Math.round(val).toString() : val.toFixed(1);
  }

  function formatSecFromMs(ms) {
    if (ms == null || !Number.isFinite(ms) || ms < 0) return null;
    const sec = ms / 1000;
    if (sec < 10) return `${sec.toFixed(2).replace(/0$/, "")}s`;
    if (sec < 100) return `${sec.toFixed(1)}s`;
    return `${Math.round(sec)}s`;
  }

  function formatReqTimestamp(tsMs) {
    const d = new Date(tsMs);
    if (Number.isNaN(d.getTime())) return "--";
    const pad = (n) => String(n).padStart(2, "0");
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    const clock = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    if (sameDay) return `${clock}:${pad(d.getSeconds())}`;
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${clock}`;
  }

  function formatReqFullTimestamp(tsMs) {
    const d = new Date(tsMs);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function mapTokenRangeToMetricsRange(tokenRange) {
    if (tokenRange === "today") return "today";
    if (tokenRange === "last_30d" || tokenRange === "last_180d") return "30d";
    return "7d";
  }

  function buildModelSpeedBadgeHtml(info, range) {
    if (!info || (info.tps == null && info.ttft_p50_ms == null)) return "";
    const parts = [];
    const tpsStr = formatTpsNum(info.tps);
    if (tpsStr) {
      const approx = info.tps_precision === "estimated" ? "≈" : "";
      parts.push(`${approx}${tpsStr} tok/s`);
    }
    const ttftStr = formatSecFromMs(info.ttft_p50_ms);
    if (ttftStr) {
      const approx = info.ttft_precision === "estimated" ? "≈" : "";
      parts.push(`TTFT ${approx}${ttftStr}`);
    }
    if (!parts.length) return "";
    const is180d = range === "last_180d";
    const compactParts = [];
    if (tpsStr) {
      const approx = info.tps_precision === "estimated" ? "≈" : "";
      compactParts.push(`${approx}${tpsStr} tok/s`);
    }
    if (ttftStr) {
      const approx = info.ttft_precision === "estimated" ? "≈" : "";
      compactParts.push(`${approx}${ttftStr}`);
    }
    const text = is180d ? `${compactParts.join(" · ")} · 30D` : parts.join(" · ");
    const title = is180d
      ? `${t().modelSpeed30dNote} · ${parts.join(" · ")}`
      : parts.join(" · ");
    return `<span class="model-speed-badge" title="${escapeHtml(title)}">${escapeHtml(text)}</span>`;
  }

  // Rank raw amounts, never four-decimal labels or a sum across currencies.
  function rankModels(models, byCost, dict, partial = false) {
    const groups = byCost ? ["usd", "cny", "mixed", "missing"] : ["tokens"];
    const buckets = new Map(groups.map((key) => [key, []]));
    for (const model of models) {
      const totals = model.totals || {};
      const tokens = totals.total_tokens || 0;
      const api = formatApiEstimate(totals.api_estimate, totals.turns, dict, partial);
      let group = "tokens";
      if (byCost) {
        if (api.usd == null) group = "missing";
        else if (api.cny > 0) group = api.usd > 0 ? "mixed" : "cny";
        else group = "usd";
      }
      const value = group === "cny" ? api.cny : byCost ? api.usd || 0 : tokens;
      buckets.get(group).push({ model, api, group, value, tokens });
    }
    return groups.flatMap((key) => {
      const rows = buckets.get(key);
      rows.sort((a, b) => b.value - a.value || b.tokens - a.tokens
        || (a.model.model || "").localeCompare(b.model.model || "")
        || (a.model.source || "").localeCompare(b.model.source || ""));
      return rows.map((row, i) => ({ ...row, first: i === 0, count: rows.length, max: rows[0].value }));
    });
  }

  function leaderVendorSummary(totalsByVendor, dict, partial) {
    const names = new Map((state.priceStatus?.sources || []).map(({ id, name }) =>
      [id, dict.priceProviderName(id, name)]));
    const vendors = Object.entries(totalsByVendor).map(([source, totals]) => {
      const label = source === "mixed" ? dict.leaderMixed : source === "missing" ? dict.leaderUnits.missing
        : names.get(source) || (source === "other" ? dict.leaderOther : source);
      return { model: label, source, totals };
    });
    const rows = rankModels(vendors, state.leaderSort === "cost", dict, partial);
    return `<table class="leader-vendors">
      <thead><tr><th>${escapeHtml(dict.leaderVendors)}</th><th>${escapeHtml(dict.leaderTokens)}</th><th>${escapeHtml(dict.apiEstimate)}</th></tr></thead>
      <tbody>${rows.map(({ model, api }) => `<tr>
        <th scope="row">${escapeHtml(model.model)}</th>
        <td>${escapeHtml(formatTokens(model.totals.total_tokens))}</td>
        <td title="${escapeHtml(api.detail)}">${api.amounts.map((amount) => `<span>${escapeHtml(amount)}</span>`).join(" ")}</td>
      </tr>`).join("")}</tbody></table>`;
  }

  function leaderboardRequest() {
    const provider = state.leaderScope === "all" ? "all" : getActiveProvider();
    const range = state.leaderRange || state.tokenRange;
    const cycle = range === "quota_cycle";
    const providers = provider === "all" ? QUOTA_CYCLE_PROVIDERS : [provider];
    const snapshots = cycle ? providers.map((id) => [id, getProviderState(state.view, id)?.snapshot]) : [];
    // Keep this prefilter aligned with quota_cycle::is_api_plan. The backend
    // rechecks the current snapshot in case the account changed in transit.
    const eligible = snapshots.filter(([id, snap]) => QUOTA_CYCLE_PROVIDERS.includes(id)
      && snap?.groups?.some((group) => group.weekly || group.five_hour)
      && !/^(?:api(?:[ _-]?key| balance.*)?|custom provider|google cloud|gateway)$|bedrock|vertex|foundry/i.test((snap.plan || "").trim()));
    const selections = eligible.map(([provider]) => ({ provider }));
    const speedMode = state.reqSpeedMode || "e2e";
    const context = JSON.stringify([provider, range, speedMode, cycle ? null : new Date().toDateString(), eligible.map(([id, s]) => [
      id, s.account_observed_since_ms, s.plan, s.groups.map((group) => [group.name, group.models]),
    ])]);
    const key = JSON.stringify([context, state.priceStatus?.revision, eligible.map(([, s]) => s.fetched_at)]);
    return { provider, range, cycle, selections, speedMode, context, key };
  }

  // A union of active windows is evaluated once in SQL, including overlapping
  // model pools. The ranking and the badges share that exact set of requests.
  function cycleRanking(report) {
    const windows = report?.quota_cycles || [];
    const active = windows.filter((row) => row.status === "ready" && row.covered_start_ms != null);
    // A slow scan can finish on the other side of a reset. Do not show
    // the pre-reset sum, including for a single expired pool in an all-CLI report.
    if (active.some((row) => row.cycle?.end_ms != null && row.cycle.end_ms <= Date.now())) {
      return { windows, active: [], models: [], crossedReset: true };
    }
    const models = active.length ? report.models.map((m) => ({
      source: m.source, model: m.model, totals: { ...m, turns: m.requests },
    })) : [];
    return {
      windows, active, models, vendor_totals: report?.vendor_totals,
      partial: active.some(quotaUsageIsPartial)
        || windows.some((row) => ["outside_history", "account_changed"].includes(row.status)),
      totals: active.length ? { turns: report.summary.total_requests, api_estimate: report.summary.api_estimate } : null,
    };
  }

  function leaderExpired(data) {
    return data?.summary?.active?.some((row) => row.cycle?.end_ms && row.cycle.end_ms <= Date.now());
  }

  async function loadLeaderboard(force = false, retryReset = true) {
    if (state.activeView !== "models" || !state.view || document.hidden) return;
    const { provider, range, cycle, selections, speedMode, context, key } = leaderboardRequest();
    const previous = state.leaderData;
    if (!force && (state.leaderLoading === key ||
        (previous?.key === key && !leaderExpired(previous) && Date.now() - previous.at < 30_000))) return;
    const seq = ++state.leaderSeq;
    if (previous?.context !== context) state.leaderData = null;
    state.leaderLoading = key;
    clearTimeout(state.leaderTimer);
    const query = {
      provider, hidden_providers: [], speed_mode: speedMode, page_size: 0, force,
      range: cycle ? "quota_cycle" : mapTokenRangeToMetricsRange(range),
      ...(cycle ? { quota_selections: selections, quota_all_groups: true } : {}),
    };
    const valid = () => seq === state.leaderSeq && state.activeView === "models" && leaderboardRequest().key === key;
    const fallback = previous?.context === context && previous.summary ? previous : null;
    const data = { key, context, seq, speeds: fallback?.speeds || new Map() };
    const setSpeeds = (report) => {
      data.speeds = new Map();
      data.speedsReady = true;
      for (const m of report?.models || []) data.speeds.set(`${m.source || m.provider}|${m.model}`, m);
    };
    try {
      if (cycle) {
        const report = selections.length ? await invoke("get_request_metrics", { query }) : await Promise.resolve(null);
        data.summary = cycleRanking(report);
        setSpeeds(report);
      } else {
        // A slow timing scan should never delay the token list.
        invoke("get_request_metrics", { query }).then((report) => {
          if (!valid()) return;
          setSpeeds(report);
          if (state.leaderData === data) renderModelsView(state.view);
        }).catch(() => {});
        const days = { today: 1, last_7d: 7, last_30d: 30, last_180d: 180 }[range];
        data.summary = (await invoke("get_token_usage_range", { provider, days, force })).summary;
      }
    } catch {
      if (fallback && !leaderExpired(fallback)) {
        data.summary = fallback.summary;
        data.stale = true;
      } else {
        data.error = true;
      }
    }
    if (!valid()) return;
    state.leaderLoading = "";
    if (data.summary?.crossedReset && retryReset) {
      // Recheck the new window once, then use the normal timer even on clock skew.
      return void loadLeaderboard(true, false);
    }
    data.at = Date.now();
    state.leaderData = data;
    if (cycle && selections.length) {
      const ends = (data.summary?.active || []).map((row) => row.cycle?.end_ms).filter(Boolean);
      state.leaderTimer = setTimeout(() => {
        if (!document.hidden && state.activeView === "models") renderModelsView(state.view);
      }, Math.max(500, Math.min(30_050, ...ends.map((end) => end - data.at + 40))));
    }
    renderModelsView(state.view);
  }

  function selectLeaderScope(scope) {
    if (scope === state.leaderScope) return;
    state.leaderScope = scope;
    state.animateNextModels = true;
    renderModelsView(state.view);
  }

  function leaderCycleInfo(summary, dict) {
    if (!summary?.active?.length) return "";
    const active = summary.active;
    const details = active.map((row) =>
      `${quotaCycleSourceLabel(row.provider, dict)} · ${quotaCycleSelectionLabel(row, dict)} · ${quotaCycleBoundary(row, dict)}`);
    const label = active.length === 1 ? details[0] : dict.leaderCycles(new Set(active.map((row) => row.provider)).size, active.length);
    const title = [...details, dict.leaderCycleRule, summary.partial ? dict.leaderPartial : ""].filter(Boolean).join("\n");
    return `<div class="leader-period" title="${escapeHtml(title)}">
      <span>${escapeHtml(label)}</span>
      ${summary.partial ? `<small>${escapeHtml(dict.leaderPartial)}</small>` : ""}
    </div>`;
  }

  function syncRequestsThumbs(immediate = false) {
    const view = $("view-requests");
    if (!view || view.classList.contains("hidden")) return;

    const scopeSeg = $("req-scope-seg");
    if (scopeSeg) {
      const activeScopeBtn = scopeSeg.querySelector(".share-seg-btn.active");
      syncHorizontalThumb(
        scopeSeg,
        activeScopeBtn,
        $("req-scope-thumb"),
        null,
        immediate || !state.reqScopeThumbInitialized
      );
      if (activeScopeBtn) state.reqScopeThumbInitialized = true;
    }

    const rangeSeg = $("req-range-seg");
    if (rangeSeg) {
      const activeRangeBtn = rangeSeg.querySelector(".share-seg-btn.active");
      syncHorizontalThumb(
        rangeSeg,
        activeRangeBtn,
        $("req-range-thumb"),
        null,
        immediate || !state.reqRangeThumbInitialized
      );
      if (activeRangeBtn) state.reqRangeThumbInitialized = true;
    }

    const modeSeg = $("req-mode-seg");
    if (modeSeg) {
      const activeModeBtn = modeSeg.querySelector(".share-seg-btn.active");
      syncHorizontalThumb(
        modeSeg,
        activeModeBtn,
        $("req-mode-thumb"),
        null,
        immediate || !state.reqModeThumbInitialized
      );
      if (activeModeBtn) state.reqModeThumbInitialized = true;
    }
  }

  function setReqSpeedMode(nextMode) {
    if (nextMode !== "e2e" && nextMode !== "decode") return;
    if (nextMode === state.reqSpeedMode) return;
    state.reqSpeedMode = nextMode;
    saveReqSpeedMode(nextMode);
    renderRequestsView(false);
    loadRequestMetrics(false);
  }

  function buildRequestBaseQuery(hidden, overrides = {}) {
    return {
      provider: state.reqScope,
      hidden_providers: [], // Sidebar visibility never excludes local usage from All.
      range: state.reqRange,
      ...(state.reqRange === "quota_cycle" ? { quota_selections: quotaCycleSelections(state.reqScope) } : {}),
      speed_mode: state.reqSpeedMode,
      model: state.reqModel === "all" ? null : state.reqModel,
      source: state.reqSource || null,
      bucket_key: state.reqBucketKey || null,
      preset: state.reqPreset === "all" ? null : state.reqPreset,
      page_size: state.reqPageSize,
      sort_by: state.reqSortBy,
      sort_dir: state.reqSortDir,
      ...overrides,
    };
  }

  function applyRowSliceFromReport(report, append = false) {
    const incoming = Array.isArray(report?.rows) ? report.rows : [];
    if (append) {
      const seen = new Set(state.reqRows.map((r) => r.request_id));
      const fresh = incoming.filter((r) => !seen.has(r.request_id));
      state.reqRows = state.reqRows.concat(fresh);
      state.reqTotalRows = Number(report?.total_rows ?? state.reqRows.length);
      state.reqHasMore = !!report?.has_more && fresh.length > 0;
      state.reqNextCursorTs = report?.next_cursor_ts_ms ?? null;
      state.reqNextCursorId = report?.next_cursor_request_id ?? null;
      return fresh;
    }
    state.reqRows = incoming;
    state.reqTotalRows = Number(report?.total_rows ?? incoming.length);
    state.reqHasMore = !!report?.has_more;
    state.reqNextCursorTs = report?.next_cursor_ts_ms ?? null;
    state.reqNextCursorId = report?.next_cursor_request_id ?? null;
    return incoming;
  }

  function requestCycleCoverage(report) {
    return (report?.quota_cycles || []).filter((row) => row.covered_start_ms != null
      && (state.reqScope !== "all" || row.status === "ready"));
  }

  function requestCycleWindowKey(report) {
    return JSON.stringify((report?.quota_cycles || []).map((row) => [
      row.provider, row.selected?.name, row.selected?.slot, row.status, row.cycle,
      row.cycle?.kind !== "rolling" || row.account_partial ? row.covered_start_ms : null,
    ]));
  }

  async function loadRequestMetrics(force = false, opts = {}) {
    const silent = !!opts.silent;
    if (silent && (state.reqLoading || state.reqRowsLoading || state.reqLoadingMore)) {
      return;
    }
    const seq = ++state.reqSeq;
    const baseRowsSeq = silent ? state.reqRowsSeq : ++state.reqRowsSeq;
    if (!silent) {
      state.reqLoading = true;
      state.reqRowsLoading = false;
      state.reqLoadingMore = false;
      state.reqError = null;
      if (state.activeView === "requests") {
        renderRequestsView(false);
        if (state.view) {
          syncChromeStatus(state.view);
          renderStatusbar(state.view);
        }
      }
    }

    const hidden = getHiddenProviders(state.view);
    const hiddenKey = [...hidden].sort().join(",");
    // Beyond the background limit, keep the entire visible report stable instead
    // of discarding manually loaded rows or mixing in a newer summary. Cycle
    // boundaries still need a live refresh when the previous window ends.
    if (silent && state.reqRows.length > 500 && state.reqRange !== "quota_cycle") return;
    // Refresh the loaded prefix and its summary from the same database snapshot.
    const baseQuery = buildRequestBaseQuery(hidden, {
      force: !!force,
      page_size: silent ? Math.min(500, Math.max(state.reqRows.length, state.reqPageSize)) : state.reqPageSize,
    });

    // SWR Phase 1: instant cached SQLite read (5-20ms) when not force-refreshing or silent-polling,
    // so switching into Requests or changing ranges/modes paints immediately while live sync runs.
    let liveDone = false;
    if (!force && !silent) {
      invoke("get_cached_request_metrics", {
        query: buildRequestBaseQuery(hidden, { force: false }),
      })
        .then((cached) => {
          if (liveDone || seq !== state.reqSeq || !cached) return;
          state.reqReport = cached;
          if (state.reqRowsSeq === baseRowsSeq) {
            applyRowSliceFromReport(cached, false);
          }
          if (state.activeView === "requests") {
            renderRequestsView(false);
          }
        })
        .catch(() => {});
    }

    try {
      const report = await invoke("get_request_metrics", { query: baseQuery });
      liveDone = true;
      if (seq !== state.reqSeq) return;

      // If the previously selected model does not exist in the new scope/range, auto-reset to
      // "all" and immediately re-fetch when other models exist so the view never stalls at 0 rows.
      if (!silent && state.reqModel !== "all" && report && Array.isArray(report.models)) {
        const stillPresent = report.models.some(
          (m) =>
            m.model === state.reqModel &&
            (!state.reqSource || String(m.source || "").toLowerCase() === state.reqSource)
        );
        if (!stillPresent) {
          state.reqModel = "all";
          state.reqSource = null;
          state.reqBucketKey = null;
          state.reqBucketLabel = "";
          state.reqPage = 0;
          if (report.models.length > 0) {
            return loadRequestMetrics(false);
          }
        }
      }

      const userInteractedRows = state.reqRowsSeq !== baseRowsSeq;
      const scrollBox = $("req-table-scroll");
      const prevScrollTop = scrollBox ? scrollBox.scrollTop : 0;
      const cycleChanged = state.reqRange === "quota_cycle"
        && requestCycleWindowKey(report) !== requestCycleWindowKey(state.reqReport);
      if (silent && (userInteractedRows || (!cycleChanged && state.reqRows.length > 500))) return;
      const anchor = silent && !cycleChanged && prevScrollTop > 0
        ? scrollBox.querySelector("tbody tr")?.offsetHeight || 0 : 0;
      const anchorIndex = anchor ? Math.floor(prevScrollTop / anchor) : 0;
      const anchorId = state.reqRows[anchorIndex]?.request_id;
      state.reqReport = report;
      if (state.reqRange === "quota_cycle" && state.reqBucketKey && report.bucket_key == null) {
        state.reqBucketKey = null;
        state.reqBucketLabel = "";
      }
      if (!userInteractedRows) applyRowSliceFromReport(report, false);
      state.reqLastLiveAt = Date.now();
      state.reqLoadedHiddenKey = hiddenKey;
      state.reqLoading = false;
      state.reqError = null;
      if (state.activeView === "requests") {
        renderRequestsView(false);
        if (silent && !cycleChanged && prevScrollTop > 0) {
          const nextScroll = $("req-table-scroll");
          const nextIndex = anchorId ? state.reqRows.findIndex((row) => row.request_id === anchorId) : -1;
          if (nextScroll) nextScroll.scrollTop = prevScrollTop + (nextIndex < 0 ? 0 : nextIndex - anchorIndex) * anchor;
        }
      }
      if (state.view) {
        syncChromeStatus(state.view);
        renderStatusbar(state.view);
      }
    } catch (err) {
      liveDone = true;
      if (seq !== state.reqSeq) return;
      state.reqLoading = false;
      if (!silent) {
        state.reqError = t().reqLoadFailed(err);
        if (state.activeView === "requests") {
          renderRequestsView(false);
        }
        if (state.view) {
          syncChromeStatus(state.view);
          renderStatusbar(state.view);
        }
      }
    }
  }

  // Fast SQL-only table query (~2-8ms) for sort, trend-bar drilldown, and anomaly presets.
  // When `includeSummary` is true (bucket click / preset toggle), also updates top-left KPIs in-place.
  async function loadRequestRowsOnly(opts = {}) {
    const includeSummary = !!opts.includeSummary;
    const rseq = ++state.reqRowsSeq;
    state.reqRowsLoading = true;
    state.reqLoadingMore = false;
    if (state.activeView === "requests") {
      renderRequestsTable(state.reqReport, t());
    }
    try {
      const hidden = getHiddenProviders(state.view);
      const report = await invoke("get_request_metrics", {
        query: buildRequestBaseQuery(hidden, {
          rows_only: true,
          include_summary: includeSummary,
          force: false,
          offset: 0,
        }),
      });
      if (rseq !== state.reqRowsSeq) return;
      state.reqRowsLoading = false;
      applyRowSliceFromReport(report, false);
      if (includeSummary && report?.summary) {
        state.reqReport = {
          ...(state.reqReport || report),
          summary: report.summary,
          bucket_key: report.bucket_key ?? state.reqBucketKey,
          preset: report.preset ?? (state.reqPreset === "all" ? null : state.reqPreset),
          speed_mode: report.speed_mode || state.reqSpeedMode,
        };
      }
      if (state.activeView === "requests") {
        if (includeSummary) {
          renderRequestsKpis(state.reqReport, t());
        }
        renderRequestsTable(state.reqReport, t());
      }
    } catch (err) {
      if (rseq !== state.reqRowsSeq) return;
      state.reqRowsLoading = false;
      if (state.activeView === "requests") {
        renderRequestsTable(state.reqReport, t());
      }
    }
  }

  // Seamless zero-jump incremental batch append (keyset cursor on time sort, offset on metric sorts).
  async function loadMoreRequestRows() {
    if (state.reqLoadingMore || state.reqRowsLoading || !state.reqHasMore) return;
    const rseq = state.reqRowsSeq;
    state.reqLoadingMore = true;
    updateReqLoadMoreFooter();
    try {
      const hidden = getHiddenProviders(state.view);
      const useKeyset = state.reqSortBy === "time" && state.reqNextCursorTs != null;
      const report = await invoke("get_request_metrics", {
        query: buildRequestBaseQuery(hidden, {
          rows_only: true,
          force: false,
          cursor_ts_ms: useKeyset ? state.reqNextCursorTs : null,
          cursor_request_id: useKeyset ? state.reqNextCursorId : null,
          offset: useKeyset ? null : state.reqRows.length,
        }),
      });
      if (rseq !== state.reqRowsSeq) return;
      state.reqLoadingMore = false;
      const appended = applyRowSliceFromReport(report, true);
      const dict = t();
      const tbody = document.querySelector("#req-table-card tbody");
      if (tbody && appended.length > 0 && state.reqSubTab === "logs") {
        const html = appended.map((r) => buildRequestRowHtml(r, dict)).join("");
        tbody.insertAdjacentHTML("beforeend", html);
      }
      updateReqLoadMoreFooter();
    } catch (_) {
      if (rseq !== state.reqRowsSeq) return;
      state.reqLoadingMore = false;
      updateReqLoadMoreFooter();
    }
  }

  function updateReqLoadMoreFooter() {
    const dict = t();
    const summaryEl = $("req-foot-summary");
    if (summaryEl) {
      summaryEl.textContent = dict.reqLoadedSummary(state.reqRows.length, state.reqTotalRows);
    }
    const hintEl = $("req-foot-hint");
    if (hintEl) {
      hintEl.textContent =
        state.reqHasMore && state.reqRows.length < 400 ? dict.reqScrollHint : "";
    }
    const moreBtn = $("btn-req-load-more");
    if (moreBtn) {
      if (!state.reqHasMore) {
        moreBtn.classList.add("hidden");
      } else {
        moreBtn.classList.remove("hidden");
        moreBtn.disabled = state.reqLoadingMore;
        moreBtn.textContent = state.reqLoadingMore
          ? dict.reqLoadingMore
          : dict.reqLoadMore(Math.min(state.reqPageSize, Math.max(1, state.reqTotalRows - state.reqRows.length)));
      }
    }
  }

  function precisionBadgeInfo(prec, dict) {
    if (prec === "exact") return { cls: "exact", text: dict.reqPrecExact };
    if (prec === "estimated") return { cls: "estimated", text: dict.reqPrecEstimated };
    if (prec === "mixed") return { cls: "mixed", text: dict.reqPrecMixed };
    return { cls: "none", text: dict.reqPrecNone };
  }

  function speedBadgeInfoForMode(mode, prec, dict) {
    if (prec === "exact") return { cls: "exact", text: mode === "decode" ? dict.reqPrecNativeStream : dict.reqPrecNativeTiming };
    if (prec === "estimated") return { cls: "estimated", text: dict.reqPrecEstimated };
    if (prec === "mixed") return { cls: "mixed", text: dict.reqPrecWithEst };
    return { cls: "none", text: mode === "decode" ? dict.reqPrecNoStream : dict.reqPrecNone };
  }

  function speedApprox(precision, includeMixed = false) {
    return precision === "estimated" || (includeMixed && precision === "mixed") ? "≈" : "";
  }

  function formatThinkingShareTip(visTokens, reasTokens, dict) {
    const vis = Number(visTokens || 0);
    const reas = Number(reasTokens || 0);
    const total = vis + reas;
    if (reas <= 0 || total <= 0) return "";
    const pct = ((reas / total) * 100).toFixed(1);
    return dict.reqThinkingShareTip(formatTokens(vis), formatTokens(reas), pct);
  }

  function activeSliceTagLabel(dict) {
    const parts = [];
    if (state.reqBucketKey) {
      parts.push(state.reqBucketLabel || state.reqBucketKey);
    }
    if (state.reqPreset && state.reqPreset !== "all") {
      const presetLabels = {
        slow_ttft: dict.reqPresetSlowTtft,
        slow_speed: dict.reqPresetSlowSpeed,
        large_output: dict.reqPresetLargeOut,
        low_cache: dict.reqPresetLowCache,
      };
      if (presetLabels[state.reqPreset]) parts.push(presetLabels[state.reqPreset]);
    }
    return parts.join(" · ");
  }

  function usageModelLabel(model) {
    return ({
      "gemini-4-argon": "Gemini 4 Argon",
      "gemini-4-carbon": "Gemini 4 Carbon",
      "gemini-4-neon": "Gemini 4 Neon",
      "gemini-4-hydrogen": "Gemini 4 Hydrogen",
    })[model] || model;
  }

  function priceBasis(dict) {
    return dict.apiEstimateBasis(state.priceStatus?.edition || "2026-12-12");
  }

  function priceStatusMessage(dict) {
    const status = state.priceStatus;
    const selected = status?.sources?.find((s) => status.scope && s.id === status.scope);
    const delta = status?.changes;
    const messages = [];
    switch (status?.state) {
      case "checking": messages.push(dict.priceChecking); break;
      case "updated":
      case "current":
      case "partial":
        if (!delta) {
          messages.push(status.state === "updated" ? dict.priceUpdated(status.model_count) : dict.priceCurrent);
          break;
        }
        if (!selected) messages.push(dict.priceSummary(delta.verified, delta.reference));
        if (delta.added?.length || delta.changed) {
          messages.push(dict.priceDelta(delta.added.length, delta.changed));
        } else if (!delta.failed && selected) {
          messages.push(dict.priceCurrent);
        }
        if (delta.failed) messages.push(dict.pricePartial(delta.failed));
        break;
      case "reference": messages.push(dict.priceReference); break;
      case "signed_fallback": messages.push(dict.priceFallback); break;
      case "unpublished": messages.push(dict.priceUnpublished); break;
      case "bundled_newer": messages.push(dict.priceBundledNewer); break;
      case "failed": messages.push(dict.priceFailed); break;
      default: return "";
    }
    return [selected && dict.priceProviderName(selected.id, selected.name), ...messages].filter(Boolean).join(" · ");
  }

  function closePriceMenu(restoreFocus = false) {
    const menu = $("price-menu");
    if (menu.hidden) return;
    menu.hidden = true;
    const toggle = document.querySelector("[data-price-menu-toggle]");
    toggle?.setAttribute("aria-expanded", "false");
    if (restoreFocus) toggle?.focus({ preventScroll: true });
  }

  function positionPriceMenu(toggle) {
    const menu = $("price-menu");
    const rect = toggle.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 14;
    const above = rect.top - 14;
    const flip = below < 310 && above > below;
    menu.style.maxHeight = `${Math.min(400, flip ? above : below)}px`;
    menu.style.left = `${Math.max(8, Math.min(rect.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 8))}px`;
    menu.style.top = `${flip ? rect.top - menu.offsetHeight - 6 : rect.bottom + 6}px`;
  }

  function renderPriceMenu(items, dict, edition, message) {
    const toggle = document.querySelector("[data-price-menu-toggle]");
    const menu = $("price-menu");
    const providers = items.filter((s) => s.id);
    if (toggle) toggle.hidden = !providers.length;
    if (!toggle || !providers.length || state.activeView !== "models") return closePriceMenu();
    toggle.setAttribute("aria-expanded", String(!menu.hidden));
    if (menu.hidden) return;
    $("price-all-title").textContent = dict.leaderAll;
    $("price-all-note").textContent = dict.leaderAllNote;
    $("price-menu-title").textContent = dict.priceSettingsTitle;
    $("price-menu-edition").textContent = edition;
    $("price-menu-all").textContent = dict.priceCheckShort;
    $("price-menu-status").textContent = message || dict.priceCadence;
    const list = $("price-menu-items");
    const rows = providers.map((item) => {
      const value = item.status === "ok" && !item.busy ? dict.priceModels(item.models) : item.text;
      return `<button type="button" class="price-menu-item" data-refresh-prices="${escapeHtml(item.id)}"
        aria-label="${escapeHtml(dict.priceOne + " " + item.name)}" title="${escapeHtml(item.extra)}">
        <span class="price-dot ${item.busy ? "busy" : item.status === "ok" ? "verified" : item.status === "unverified" ? "" : "stale"}"></span>
        <span>${escapeHtml(item.name)}</span><small>${escapeHtml(value)}</small>
        <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
          <path d="M16 7a6.5 6.5 0 1 0 .1 6M16 3v4h-4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>`;
    }).join("");
    if (list._markup !== rows) {
      const top = list.scrollTop;
      const focused = list.contains(document.activeElement) ? document.activeElement.dataset.refreshPrices : null;
      list.innerHTML = rows;
      list._markup = rows;
      list.scrollTop = top;
      if (focused) Array.from(list.children).find((button) => button.dataset.refreshPrices === focused)?.focus({ preventScroll: true });
    }
    positionPriceMenu(toggle);
  }

  function renderPriceStatus() {
    const dict = t();
    const status = state.priceStatus;
    const checking = status?.state === "checking";
    const edition = dict.priceEdition(status?.edition || "2026-12-12");
    const message = priceStatusMessage(dict);
    const copy = [message, edition, status?.checked_at ? dict.priceLastCheck(formatRelativeTime(status.checked_at)) : ""]
      .filter(Boolean).join(" · ");
    const settingsTitle = $("lbl-model-prices");
    if (settingsTitle) settingsTitle.textContent = dict.priceSettingsTitle;
    const settingsStatus = $("price-settings-status");
    const added = status?.changes?.added?.join(", ") || "";
    if (settingsStatus) {
      settingsStatus.textContent = [copy, dict.priceCadence].join(" · ");
      settingsStatus.title = added;
    }
    const sources = status?.sources || [];
    const details = $("price-sources-details");
    if (details) details.hidden = sources.length === 0;
    const sourceTitle = $("lbl-price-sources");
    if (sourceTitle) sourceTitle.textContent = dict.priceSources;
    const list = $("price-source-list");
    const labels = {
      ok: dict.priceSourceOk, stale: dict.priceSourceStale,
      needs_review: dict.priceSourceReview, parse_failed: dict.priceParseFailed,
    };
    const items = sources.map((source) => {
      const name = dict.priceProviderName(source.id, source.name);
      const stamp = source.last_success_at ? formatExactLocalTime(source.last_success_at) : "";
      const busy = checking && (!status.scope || status.scope === source.id);
      const text = busy ? dict.priceChecking : labels[source.status] || dict.priceSourceUnverified;
      const extra = [text, source.models ? dict.priceModels(source.models) : "", stamp].filter(Boolean).join(" · ");
      return { ...source, name, text, extra, busy };
    });
    if (list) {
      const rows = items.map(({ id, name, extra }) => {
        const button = id ? `<button type="button" class="pill-btn-light pill-btn-sm"
          aria-label="${escapeHtml(dict.priceOne + " " + name)}"
          data-refresh-prices="${escapeHtml(id)}">${escapeHtml(dict.priceOne)}</button>` : "";
        return `<li><span>${escapeHtml(name)}</span><span>${escapeHtml(extra)}</span>${button}</li>`;
      }).join("");
      if (list._markup !== rows) {
        list.innerHTML = rows;
        list._markup = rows;
      }
    }
    renderPriceMenu(items, dict, edition, message);
    document.querySelectorAll("[data-refresh-prices]").forEach((button) => {
      // Keep menu focus and arrow navigation during a check. checkModelPrices
      // rejects a second invocation until the current check has completed.
      if (button.closest("#price-menu")) button.setAttribute("aria-disabled", String(checking));
      else button.disabled = checking;
      if (button.dataset.refreshPrices) return;
      button.classList.toggle("is-checking", checking && !status.scope);
      button.title = [dict.priceCheck, copy].filter(Boolean).join(" · ");
      if (button.id === "btn-check-prices") {
        button.textContent = checking && !status.scope ? dict.priceChecking : dict.priceCheckShort;
      }
    });
    document.querySelectorAll("[data-price-feedback]").forEach((feedback) => {
      feedback.title = added;
      feedback.hidden = !state.priceManual || !message;
      feedback.textContent = state.priceManual ? message : "";
    });
  }

  function applyPriceStatus(snapshot) {
    if (!snapshot) return;
    const revision = state.priceStatus?.revision || 0;
    if (snapshot.revision < revision) return;
    state.priceStatus = snapshot;
    renderPriceStatus();
    if (state.view && snapshot.revision !== revision) {
      state.tokenCache.clear();
      state.token180dCache.clear();
      state.token180dScanSeq += 1;
      state.token180dScanning = false;
      state.heatmapScanSeq += 1;
      state.heatmapScanning = false;
      state.heatmapReport = null;
      if (state.activeView === "share") loadHeatmapUsage(true);
      state.reqLastLiveAt = 0;
      state.heatmapLastLiveAt = 0;
      scanLocalTokens(undefined, { skipDiskCacheLookup: true });
      if (state.quotaCycleMode && state.activeView === "overview") void loadQuotaCycleUsage();
      if (state.activeView === "requests") loadRequestMetrics(false);
      if (state.activeView === "models") renderModelsView(state.view);
    }
  }

  async function checkModelPrices(source = null) {
    if (state.priceStatus?.state === "checking") return;
    state.priceManual = true;
    applyPriceStatus({ ...state.priceStatus, revision: state.priceStatus?.revision || 0, scope: source, changes: null, state: "checking" });
    try {
      applyPriceStatus(await invoke("refresh_price_catalog", { source }));
    } catch {
      applyPriceStatus({ ...state.priceStatus, state: "failed" });
    }
  }

  function formatApiEstimate(estimate, totalRequests, dict, lowerBound = false) {
    const priced = estimate?.priced_requests || 0;
    const missing = Math.max(0, (totalRequests || 0) - priced);
    const coverage = missing > 0 ? dict.apiEstimateUnpriced(missing) : "";
    if (priced === 0) {
      return { value: "—", amounts: ["—"], coverage, detail: `${dict.apiEstimateMissing} ${coverage}`.trim() };
    }
    const parts = [
      [dict.tokInput, estimate.input_nanos || 0],
      [dict.tokCache, estimate.cache_read_nanos || 0],
      [dict.apiEstimateCacheWrite, estimate.cache_write_nanos || 0],
      [dict.apiEstimateOutput, estimate.output_nanos || 0],
    ];
    const currencies = [["$", parts], ["¥", parts.map(([label], index) => [label, estimate.cny_nanos?.[index] || 0])]];
    const summed = currencies.map(([sign, amounts]) => [
      sign, amounts, amounts.reduce((sum, [, nanos]) => sum + nanos, 0),
    ]);
    const displayed = summed.filter(([, , total]) => total > 0);
    const partial = missing > 0 || lowerBound;
    const prefix = partial ? "≥" : "";
    const formatAmount = (sign, total) => {
      const value = partial ? Math.floor(total / 100_000) / 10_000 : total / 1e9;
      return `${prefix}${sign}${value.toFixed(4)}`;
    };
    const amounts = displayed.length
      ? displayed.map(([sign, , total]) => formatAmount(sign, total))
      : ["$0.0000"];
    const value = amounts.join(" + ");
    const breakdown = displayed.flatMap(([sign, amounts, total]) => [
      formatAmount(sign, total),
      ...amounts.filter(([, nanos]) => nanos > 0).map(([label, nanos]) => `${label} ${sign}${(nanos / 1e9).toFixed(4)}`),
    ]);
    const assumed = estimate.assumed_model_requests || 0;
    const detail = [...breakdown, coverage, assumed && dict.apiEstimateAssumed(assumed), priceBasis(dict)]
      .filter(Boolean).join(" · ");
    return { value, amounts, coverage, detail, usd: summed[0][2], cny: summed[1][2] };
  }

  function renderRequestsKpis(report, dict) {
    const grid = $("req-kpi-grid");
    if (!grid) return;
    const s = report?.summary;
    const mode = report?.speed_mode || s?.speed_mode || state.reqSpeedMode || "e2e";
    const isDecodeMode = mode === "decode";
    const tpsStr = s ? formatTpsNum(s.tps) : null;
    const tpsPrec = s?.tps_precision || "none";
    const tpsBadge = speedBadgeInfoForMode(mode, tpsPrec, dict);
    const tpsApprox = speedApprox(tpsPrec, isDecodeMode);
    const sliceTag = activeSliceTagLabel(dict);

    const speedTipParts = [];
    if (isDecodeMode) {
      if (tpsStr) {
        speedTipParts.push(dict.reqSpeedTipDecode(`${tpsApprox}${tpsStr}`, s?.decode_speed_samples ?? s?.speed_samples ?? 0));
      }
      if (s?.e2e_tps != null && (s.e2e_speed_samples || 0) > 0) {
        speedTipParts.push(dict.reqSpeedTipE2e(formatTpsNum(s.e2e_tps), s.e2e_speed_samples));
      }
    } else {
      if (tpsStr) {
        speedTipParts.push(dict.reqSpeedTipE2e(tpsStr, s?.e2e_speed_samples ?? s?.speed_samples ?? 0));
      }
      if (s?.decode_tps != null && (s.decode_speed_samples || 0) > 0) {
        speedTipParts.push(dict.reqSpeedTipDecode(`${speedApprox(s.decode_precision, true)}${formatTpsNum(s.decode_tps)}`, s.decode_speed_samples));
      }
    }
    const recentStr = s?.recent_tps != null ? formatTpsNum(s.recent_tps) : null;
    if (recentStr && s?.recent_window === "15m") {
      speedTipParts.push(dict.reqRecent15mTip(recentStr, s.recent_samples || 0));
    } else if (recentStr && s?.recent_window === "last20") {
      speedTipParts.push(dict.reqRecentLast20Tip(recentStr, s.recent_samples || 0));
    }
    const thinkTip = formatThinkingShareTip(s?.visible_output_tokens, s?.reasoning_tokens, dict);
    if (thinkTip) speedTipParts.push(thinkTip);
    const speedTitle = speedTipParts.join(" · ");

    let speedSubHtml = "";
    const samplesCount = s?.speed_samples || 0;
    const canSwitchToE2e =
      isDecodeMode && !tpsStr && s?.e2e_tps != null && (s.e2e_speed_samples || 0) > 0;
    if (canSwitchToE2e) {
      speedSubHtml = `<button type="button" class="req-inline-switch-btn" data-req-switch-e2e="1">${escapeHtml(dict.reqSwitchToE2eBtn)}</button>`;
    } else if (recentStr && (s?.recent_window === "15m" || s?.recent_window === "last20")) {
      const liveText =
        s.recent_window === "15m"
          ? dict.reqRecent15m(`${tpsApprox}${recentStr}`)
          : dict.reqRecentLast20(`${tpsApprox}${recentStr}`);
      speedSubHtml = `<span class="req-kpi-live">${escapeHtml(liveText)}</span><span class="req-kpi-count">${escapeHtml(dict.reqSamplesCompact(samplesCount))}</span>`;
    } else {
      speedSubHtml = `<span class="req-kpi-sub-text">${escapeHtml(dict.reqSpeedSamples(samplesCount))}</span>`;
    }

    const ttftStr = s ? formatSecFromMs(s.ttft_p50_ms) : null;
    const ttftP95Str = s ? formatSecFromMs(s.ttft_p95_ms) : null;
    const ttftPrec = s?.ttft_precision || "none";
    const ttftBadge = precisionBadgeInfo(ttftPrec, dict);
    const ttftApprox = ttftStr && ttftPrec === "estimated" ? "≈" : "";
    const ttftTipParts = [];
    if (s?.exact_ttft_p50_ms != null && s.exact_ttft_samples > 0) {
      ttftTipParts.push(`${dict.reqPrecExact}: ${formatSecFromMs(s.exact_ttft_p50_ms)} (${s.exact_ttft_samples})`);
    }
    if (s?.estimated_ttft_p50_ms != null && s.estimated_ttft_samples > 0) {
      ttftTipParts.push(`${dict.reqPrecEstimated}: ≈${formatSecFromMs(s.estimated_ttft_p50_ms)} (${s.estimated_ttft_samples})`);
    }
    const ttftSamples = dict.reqTtftSamples(s?.ttft_samples || 0);
    const ttftSub = ttftP95Str ? `${ttftSamples} · ${dict.reqTtftP95(`${ttftApprox}${ttftP95Str}`)}` : ttftSamples;
    const ttftTitle = [ttftSub, ...ttftTipParts].join(" · ");

    const latP50Str = s ? formatSecFromMs(s.latency_p50_ms) : null;
    const latApprox = latP50Str && s?.latency_precision === "estimated" ? "≈" : "";
    const hitRateStr =
      s?.cache_hit_rate != null ? `${s.cache_hit_rate.toFixed(1)}%` : "—";
    const outputTitle = [thinkTip, `${dict.reqKpiHitRate} ${hitRateStr}`].filter(Boolean).join(" · ");
    const outputRate = formatTpsNum(s?.decode_tps);
    const outputApprox = speedApprox(s?.decode_precision, true);
    const outputRateTip = [
      dict.reqOutputRateBasis,
      dict.reqOutputRateSummary,
      dict.reqSpeedSamples(s?.decode_speed_samples || 0),
    ].join(" · ");
    const cycleRows = report?.quota_cycles || [];
    const scopePartial = cycleRows.some((row) => quotaUsageIsPartial(row)
      || (state.reqScope === "all" && row.status !== "ready"));
    const api = formatApiEstimate(s?.api_estimate, s?.total_requests, dict, scopePartial);

    grid.innerHTML = `
      <div class="req-kpi-card kpi-hero" title="${escapeHtml(speedTitle)}">
        <div class="req-kpi-top">
          <span class="req-kpi-label">${escapeHtml(isDecodeMode ? dict.reqKpiSpeedDecode : dict.reqKpiSpeedE2e)}</span>
          <span class="req-prec-pill ${tpsBadge.cls}">${escapeHtml(tpsBadge.text)}</span>
        </div>
        <div class="req-kpi-main">
          <span class="req-kpi-num">${tpsStr ? `${tpsApprox}${escapeHtml(tpsStr)}` : "—"}</span>
          <span class="req-kpi-unit">tok/s</span>
          ${sliceTag ? `<span class="req-kpi-slice-tag">${escapeHtml(sliceTag)}</span>` : ""}
        </div>
        <div class="req-kpi-sub">${speedSubHtml}</div>
      </div>

      <div class="req-kpi-card" title="${escapeHtml(ttftTitle)}">
        <div class="req-kpi-top">
          <span class="req-kpi-label">${escapeHtml(dict.reqKpiTtft)}</span>
          <span class="req-prec-pill ${ttftBadge.cls}">${escapeHtml(ttftBadge.text)}</span>
        </div>
        <div class="req-kpi-main">
          <span class="req-kpi-num">${ttftStr ? `${ttftApprox}${escapeHtml(ttftStr)}` : "—"}</span>
        </div>
        <div class="req-kpi-sub"><span class="req-kpi-sub-text">${escapeHtml(ttftSub)}</span></div>
      </div>

      <div class="req-kpi-card kpi-wide">
        <div class="req-wide-stat">
          <span class="req-kpi-label">${escapeHtml(dict.reqKpiRequests)}</span>
          <span class="req-wide-val">${escapeHtml(String(s?.total_requests ?? 0))}</span>
        </div>
        <div class="req-wide-stat">
          <span class="req-kpi-label">${escapeHtml(dict.reqKpiLatencyP50)}</span>
          <span class="req-wide-val">${escapeHtml(latP50Str ? `${latApprox}${latP50Str}` : "—")}</span>
        </div>
        <div class="req-wide-stat"${outputTitle ? ` title="${escapeHtml(outputTitle)}"` : ""}>
          <span class="req-kpi-label">${escapeHtml(dict.reqKpiOutput)}</span>
          <span class="req-wide-val">${escapeHtml(formatTokens(s?.total_output_tokens || 0))}</span>
        </div>
        <div class="req-wide-stat req-output-rate-summary" title="${escapeHtml(outputRateTip)}">
          <span class="req-kpi-label">${escapeHtml(dict.reqColSpeedDecode)}</span>
          <span class="req-wide-val">${outputRate ? `${outputApprox}${escapeHtml(outputRate)}<span class="req-unit-sub">tok/s</span>` : "—"}</span>
        </div>
        <div class="req-wide-stat">
          <span class="req-kpi-label">${escapeHtml(dict.reqKpiHitRate)}</span>
          <span class="req-wide-val">${escapeHtml(hitRateStr)}</span>
        </div>
        <div class="req-wide-stat req-api-summary" title="${escapeHtml(api.detail)}">
          <span class="req-kpi-label">${escapeHtml(dict.apiEstimate)}</span>
          <span class="req-wide-val">${escapeHtml(api.value)}</span>
          ${api.coverage ? `<span class="api-estimate-coverage">${escapeHtml(api.coverage)}</span>` : ""}
        </div>
      </div>
    `;

    grid.querySelectorAll("[data-req-switch-e2e]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        setReqSpeedMode("e2e");
      });
    });
  }

  function renderRequestsTrend(report, dict) {
    const card = $("req-trend-card");
    if (!card) return;
    const buckets = report?.buckets || [];
    const metric = state.reqTrendMetric;
    const mode = report?.speed_mode || state.reqSpeedMode || "e2e";
    const values = buckets.map((b) =>
      metric === "tps"
        ? b.tps != null && b.tps > 0
          ? b.tps
          : null
        : b.ttft_p50_ms != null && b.ttft_p50_ms > 0
          ? b.ttft_p50_ms / 1000
          : null
    );
    const nonNull = values.filter((v) => v != null);
    const maxVal = nonNull.length ? Math.max(...nonNull) : 0;
    const minVal = nonNull.length ? Math.min(...nonNull) : 0;
    let scaleMax = maxVal;
    if (nonNull.length >= 4 && maxVal > 0) {
      const sorted = [...nonNull].sort((a, b) => a - b);
      const p90 = sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * 0.9))];
      if (p90 > 0 && maxVal > p90 * 2.0) {
        scaleMax = p90 * 1.6;
      }
    }
    // Zoom Y-axis baseline cleanly when values cluster high (e.g., 142-177 tok/s) so hourly
    // fluctuations are legible instead of looking like an identical flat wall of bars.
    let scaleMin = 0;
    if (nonNull.length >= 2 && minVal > 0 && scaleMax > minVal && minVal / scaleMax > 0.42) {
      const span = scaleMax - minVal;
      scaleMin = Math.max(0, minVal - span * 0.55);
      if (scaleMin > minVal * 0.85) {
        scaleMin = minVal * 0.85;
      }
      if (metric === "tps") {
        scaleMin = Math.floor(scaleMin / 5) * 5;
      } else {
        scaleMin = Math.floor(scaleMin * 2) / 2;
      }
    }
    const scaleRange = Math.max(scaleMax - scaleMin, 1e-6);

    const headHtml = `
      <div class="req-trend-head">
        <div class="req-trend-title-wrap">
          <h2 class="card-title">${escapeHtml(dict.reqTrendTitle)}</h2>
          ${state.reqLoading ? `<span class="chip-scanning"><span class="scan-dot"></span><span>${escapeHtml(dict.updatingShort)}</span></span>` : ""}
        </div>
        <div class="req-mini-seg" role="tablist">
          <button type="button" class="req-mini-seg-btn ${metric === "tps" ? "active" : ""}" data-req-metric="tps">${escapeHtml(dict.reqTrendTps)}</button>
          <button type="button" class="req-mini-seg-btn ${metric === "ttft" ? "active" : ""}" data-req-metric="ttft">${escapeHtml(dict.reqTrendTtft)}</button>
        </div>
      </div>
    `;

    if (!buckets.length || maxVal <= 0) {
      card.innerHTML = `${headHtml}<div class="req-chart-empty">${escapeHtml(dict.reqTrendEmpty)}</div>`;
      bindTrendMetricButtons(card);
      return;
    }

    const svgW = 420;
    const svgH = 80;
    const padLeft = 28;
    const padTop = 8;
    const padBot = 2;
    const plotW = svgW - padLeft;
    const plotH = svgH - padTop - padBot;
    const count = buckets.length;
    const step = plotW / Math.max(count, 1);
    const barW = Math.max(4, Math.min(20, step * 0.62));

    let barsSvg = "";
    let hitsSvg = "";
    const points = [];
    const activeBucket = state.reqBucketKey;
    for (let i = 0; i < count; i++) {
      const val = values[i];
      const b = buckets[i];
      const cx = padLeft + i * step + step / 2;
      const isSelected = !!activeBucket && b.key === activeBucket;
      const stateCls = activeBucket ? (isSelected ? " is-active" : " is-dim") : "";
      if (val != null) {
        const norm = Math.max(0, Math.min(1, (val - scaleMin) / scaleRange));
        const h = Math.max(6, Math.min(plotH, 6 + norm * (plotH - 6)));
        const y = svgH - padBot - h;
        const isExact =
          metric === "tps"
            ? b.tps_precision === "exact" || b.tps_precision === "mixed"
            : b.ttft_precision === "exact" || b.ttft_precision === "mixed";
        const fill =
          metric === "tps"
            ? isExact
              ? "var(--accent)"
              : "var(--bar-fill)"
            : isExact
              ? "var(--bar-fill)"
              : "var(--ink-3)";
        barsSvg += `<rect class="req-chart-bar${stateCls}" pointer-events="none" x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${fill}" fill-opacity="0.86" />`;
        points.push(`${cx.toFixed(1)},${y.toFixed(1)}`);
      } else {
        barsSvg += `<rect class="req-chart-bar${stateCls}" pointer-events="none" x="${(cx - barW / 2).toFixed(1)}" y="${(svgH - padBot - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" rx="1" fill="var(--chart-bar-zero)" />`;
      }
      const clickable = b.requests > 0 ? "cursor:pointer" : "cursor:default";
      hitsSvg += `<rect class="req-chart-hit" data-bidx="${i}" x="${(padLeft + i * step).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${svgH}" fill="transparent" style="${clickable}" />`;
    }

    const midY = (padTop + plotH / 2).toFixed(1);
    const fmtTick = (v) =>
      metric === "tps"
        ? String(Math.round(v))
        : v >= 10
          ? `${v.toFixed(0)}s`
          : `${v.toFixed(1)}s`;
    const topTickLbl = fmtTick(scaleMax);
    const botTickLbl = fmtTick(scaleMin);
    const polylineSvg =
      points.length >= 2
        ? `<polyline points="${points.join(" ")}" fill="none" stroke="${metric === "tps" ? "var(--accent-glow)" : "var(--chart-avg-line)"}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round" pointer-events="none" />`
        : "";

    const firstLbl = buckets[0]?.label || "";
    const midLbl = buckets[Math.floor(count / 2)]?.label || "";
    const lastLbl = buckets[count - 1]?.label || "";

    card.innerHTML = `
      ${headHtml}
      <div class="req-chart-wrap" id="req-chart-wrap">
        <div class="req-chart-tooltip hidden" id="req-chart-tooltip"></div>
        <svg class="req-chart-svg" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="none">
          <line x1="${padLeft}" y1="${midY}" x2="${svgW}" y2="${midY}" stroke="var(--chart-baseline)" stroke-dasharray="3 3" />
          <text class="req-chart-y-label" x="0" y="${padTop + 5}">${escapeHtml(topTickLbl)}</text>
          <text class="req-chart-y-label" x="0" y="${svgH - padBot - 1}">${escapeHtml(botTickLbl)}</text>
          ${polylineSvg}
          ${barsSvg}
          ${hitsSvg}
        </svg>
        <div class="req-chart-axis-row" style="padding-left:28px">
          <span>${escapeHtml(firstLbl)}</span>
          <span>${escapeHtml(midLbl)}</span>
          <span>${escapeHtml(lastLbl)}</span>
        </div>
      </div>
    `;

    bindTrendMetricButtons(card);
    const tip = $("req-chart-tooltip");
    card.querySelectorAll(".req-chart-hit").forEach((hit) => {
      hit.addEventListener("mouseenter", () => {
        const idx = Number(hit.dataset.bidx);
        const b = buckets[idx];
        if (!b || !tip) return;
        const tpsTxt = formatTpsNum(b.tps);
        const ttftTxt = formatSecFromMs(b.ttft_p50_ms);
        const parts = [b.label];
        if (tpsTxt) {
          parts.push(`${speedApprox(b.tps_precision, mode === "decode")}${tpsTxt} tok/s`);
        }
        if (ttftTxt) {
          parts.push(`TTFT ${b.ttft_precision === "estimated" ? "≈" : ""}${ttftTxt}`);
        }
        parts.push(`${b.requests} reqs`);
        if (b.requests > 0) {
          parts.push(dict.reqBucketTipHint);
        }
        tip.textContent = parts.join(" · ");
        tip.classList.remove("hidden");
      });
      hit.addEventListener("mouseleave", () => {
        if (tip) tip.classList.add("hidden");
      });
      hit.addEventListener("click", () => {
        const idx = Number(hit.dataset.bidx);
        const b = buckets[idx];
        if (!b || b.requests <= 0) return;
        if (state.reqBucketKey === b.key) {
          state.reqBucketKey = null;
          state.reqBucketLabel = "";
        } else {
          state.reqBucketKey = b.key;
          state.reqBucketLabel = b.label;
          state.reqSubTab = "logs";
        }
        renderRequestsTrend(state.reqReport, t());
        loadRequestRowsOnly({ includeSummary: true });
      });
    });
  }

  function bindTrendMetricButtons(card) {
    card.querySelectorAll("[data-req-metric]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.dataset.reqMetric;
        if (!next || next === state.reqTrendMetric) return;
        state.reqTrendMetric = next;
        renderRequestsTrend(state.reqReport, t());
      });
    });
  }

  function requestTimingGap(row, dict, metric) {
    if (metric !== "ttft" && !(row.output_tokens || row.reasoning_tokens)) return dict.reqSpeedNoOutput;
    if (row.timing_gap === "missing_timing" || row.latency_ms == null) return dict.reqTimingUnavailable;
    if (metric !== "e2e") {
      if (row.timing_gap === "buffered_tool_call") return dict.reqTimingToolOnly;
      if (row.timing_gap === "non_streaming_flush") return dict.reqTimingSingleFlush;
      if (metric === "decode" && row.timing_gap === "buffered_thinking") return dict.reqTimingThinking;
    }
    if (metric === "ttft") return dict.reqTimingNoFirstOutput;
    if (metric === "decode" && row.decode_ms == null) {
      if (row.ttft_ms == null) return dict.reqTimingNoFirstOutput;
      if (row.model_calls === 1 && row.ttft_ms > 0 && row.latency_ms > row.ttft_ms) return dict.reqSpeedBelowQuality;
      return dict.reqTimingNoDecode;
    }
    return dict.reqSpeedBelowQuality;
  }

  function requestTimingDetail(label, description, cls = "") {
    const tip = escapeHtml(description);
    return `<button type="button" class="req-timing-detail ${cls}" aria-label="${tip}" data-req-timing-tip="${tip}">${escapeHtml(label)}</button>`;
  }

  function bindRequestTimingDetails() {
    const tip = document.createElement("div");
    tip.className = "req-timing-tooltip hidden";
    tip.setAttribute("aria-hidden", "true");
    document.body.append(tip);
    const selector = "[data-req-timing-tip]";
    const hide = () => tip.classList.add("hidden");
    const show = (event) => {
      const button = event.target.closest(selector);
      if (!button) return;
      tip.textContent = button.dataset.reqTimingTip;
      tip.classList.remove("hidden");
      const rect = button.getBoundingClientRect();
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - tip.offsetWidth - 8));
      const top = rect.bottom + 6 + tip.offsetHeight <= window.innerHeight
        ? rect.bottom + 6
        : Math.max(8, rect.top - tip.offsetHeight - 6);
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    };
    const leave = (event) => {
      const button = event.target.closest(selector);
      if (button && button !== event.relatedTarget?.closest?.(selector)) hide();
    };
    document.addEventListener("mouseover", show);
    document.addEventListener("mouseout", leave);
    document.addEventListener("focusin", show);
    document.addEventListener("focusout", leave);
    document.addEventListener("click", (event) => {
      if (event.target.closest(selector)) show(event);
      else hide();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || tip.classList.contains("hidden")) return;
      event.preventDefault();
      event.stopPropagation();
      hide();
    }, true);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
  }

  function buildRequestRowHtml(r, dict) {
    const genOut = (r.output_tokens || 0) + (r.reasoning_tokens || 0);
    const decodeStr = formatTpsNum(r.decode_tps);
    const e2eStr = formatTpsNum(r.e2e_tps);
    const shortTps = r.short_e2e_tps;
    const shortTpsStr = formatTpsNum(shortTps);
    const ttftStr = formatSecFromMs(r.ttft_ms);
    const latStr = formatSecFromMs(r.latency_ms);
    const decStr = formatSecFromMs(r.decode_ms);
    const isTimingEst = r.timing_precision === "estimated";
    const timingApproxSpan = isTimingEst ? `<span class="req-approx">≈</span>` : "";
    const decodeApprox = r.decode_precision === "estimated" ? `<span class="req-approx">≈</span>` : "";
    const hitStr = r.cache_hit_rate != null ? `${r.cache_hit_rate.toFixed(1)}%` : "—";
    const api = formatApiEstimate(r.api_estimate, 1, dict);
    const effort = r.model.match(/^(.+) \((Minimal|Low|Medium|High|XHigh|Max|Thinking)\)$/i);

    let rowTip = dict.reqRowTipNone;
    if (r.timing_precision === "exact") {
      rowTip = dict.reqRowTipE2eNative(latStr || "—", ttftStr, decStr, decodeStr);
    } else if (r.timing_precision === "estimated") {
      rowTip = dict.reqRowTipEst(latStr || "—", ttftStr, r.model_calls || 1);
    }
    const decodeTip = decodeStr
      ? decodeApprox
        ? dict.reqRowTipDecodeEstimated(latStr || "—", ttftStr || "—", decStr || "—")
        : dict.reqRowTipDecodeExact(latStr || "—", ttftStr || "—", decStr || "—", e2eStr)
      : "";
    const decodeCls = r.decode_tps >= 120 ? "fast" : r.decode_tps >= 60 ? "" : "accent";
    const e2eCls = r.e2e_tps >= 90 ? "fast" : r.e2e_tps >= 45 ? "" : "accent";
    const outTip =
      r.reasoning_tokens > 0
        ? formatThinkingShareTip(r.output_tokens, r.reasoning_tokens, dict) ||
          `${formatTokens(r.output_tokens)} + ${formatTokens(r.reasoning_tokens)} think`
        : String(genOut);

    return `
      <tr>
        <td class="req-cell-time" title="${escapeHtml(formatReqFullTimestamp(r.ts_ms))}">${escapeHtml(formatReqTimestamp(r.ts_ms))}</td>
        <td>
          <div class="req-cell-model" title="${escapeHtml(`${formatSourceShortTag(r.source)} · ${r.model}`)}">
            <img class="share-mini-icon" src="${providerIconPath(r.source)}" width="13" height="13" alt="" />
            <span class="req-cell-model-text">${escapeHtml(effort?.[1] || usageModelLabel(r.model))}${effort ? `<span class="req-model-effort"> · ${escapeHtml(effort[2])}</span>` : ""}</span>
          </div>
        </td>
        <td class="num" title="${escapeHtml(outTip)}">${escapeHtml(formatTokens(genOut))}</td>
        <td class="num req-output-rate-col"${decodeTip ? ` title="${escapeHtml(decodeTip)}"` : ""}>${
          decodeStr
            ? `<span class="req-speed-val ${decodeCls}">${decodeApprox}${escapeHtml(decodeStr)}</span><span class="req-unit-sub">tok/s</span>`
            : requestTimingDetail("—", requestTimingGap(r, dict, "decode"))
        }</td>
        <td class="num req-e2e-rate-col"${e2eStr ? ` title="${escapeHtml(rowTip)}"` : ""}>${
          e2eStr
            ? `<span class="req-speed-val ${e2eCls}">${timingApproxSpan}${escapeHtml(e2eStr)}</span><span class="req-unit-sub">tok/s</span>`
            : shortTpsStr
              ? `${requestTimingDetail(`${isTimingEst ? "≈" : ""}${shortTpsStr}`, dict.reqShortSample(shortTps.toFixed(1)), "req-short-speed")}<span class="req-unit-sub">tok/s</span>`
              : requestTimingDetail("—", requestTimingGap(r, dict, "e2e"))
        }</td>
        <td class="num req-ttft-col" title="${ttftStr ? escapeHtml(rowTip) : ""}">${
          ttftStr ? `${timingApproxSpan}${escapeHtml(ttftStr)}` : requestTimingDetail("—", requestTimingGap(r, dict, "ttft"))
        }</td>
        <td class="num req-duration-col" title="${escapeHtml(rowTip)}">${
          latStr ? `${timingApproxSpan}${escapeHtml(latStr)}` : `<span class="req-cell-muted">—</span>`
        }</td>
        <td class="num req-cache-column ${r.cache_hit_rate == null ? "req-cell-muted" : ""}">${escapeHtml(hitStr)}</td>
        <td class="num api-estimate-column">${requestTimingDetail(api.value, `${api.detail} · ${dict.reqKpiHitRate} ${hitStr}`, "req-api-estimate")}</td>
      </tr>
    `;
  }

  function renderRequestsTable(report, dict) {
    const card = $("req-table-card");
    if (!card) return;
    const subTab = state.reqSubTab;
    const mode = report?.speed_mode || state.reqSpeedMode || "e2e";
    const isDecodeMode = mode === "decode";
    const speedColLabel = isDecodeMode ? dict.reqColSpeedDecode : dict.reqColSpeedE2e;
    const slowSpeedThr = isDecodeMode ? 60 : 35;

    const bucketChipHtml =
      subTab === "logs" && state.reqBucketKey
        ? `<button type="button" class="req-bucket-chip" id="btn-req-clear-bucket" title="${escapeHtml(dict.reqClearFilters)}"><span>${escapeHtml(dict.reqBucketChip(state.reqBucketLabel || state.reqBucketKey))}</span><span class="req-bucket-chip-x" aria-hidden="true">×</span></button>`
        : "";

    const presetDefs = [
      { id: "all", label: dict.reqPresetAll, tip: "" },
      { id: "slow_ttft", label: dict.reqPresetSlowTtft, tip: dict.reqPresetSlowTtftTip },
      { id: "slow_speed", label: dict.reqPresetSlowSpeed, tip: dict.reqPresetSlowSpeedTipMode(slowSpeedThr) },
      { id: "large_output", label: dict.reqPresetLargeOut, tip: dict.reqPresetLargeOutTip },
      { id: "low_cache", label: dict.reqPresetLowCache, tip: dict.reqPresetLowCacheTip },
    ];
    const presetsHtml =
      subTab === "logs"
        ? `<div class="req-preset-strip" role="group">${presetDefs
            .map(
              (p) =>
                `<button type="button" class="req-chip-btn ${state.reqPreset === p.id ? "active" : ""}" data-req-preset="${p.id}"${p.tip ? ` title="${escapeHtml(p.tip)}"` : ""}>${escapeHtml(p.label)}</button>`
            )
            .join("")}</div>`
        : "";

    const legendText = isDecodeMode ? dict.reqLegendDecode : dict.reqLegendE2e;
    const headHtml = `
      <div class="req-table-head">
        <div class="req-table-head-left">
          <h2 class="card-title">${escapeHtml(subTab === "logs" ? dict.reqTableLogs : dict.reqTableModels)}</h2>
          ${bucketChipHtml}
          ${subTab === "models" ? `<span class="req-legend-note">${escapeHtml(legendText)}</span>` : ""}
        </div>
        <div class="req-table-head-right">
          ${presetsHtml}
          <div class="req-mini-seg" role="tablist">
            <button type="button" class="req-mini-seg-btn ${subTab === "logs" ? "active" : ""}" data-req-subtab="logs">${escapeHtml(dict.reqTableLogs)}</button>
            <button type="button" class="req-mini-seg-btn ${subTab === "models" ? "active" : ""}" data-req-subtab="models">${escapeHtml(dict.reqTableModels)}</button>
          </div>
        </div>
      </div>
    `;

    const showDecodeUnavailableHint =
      isDecodeMode &&
      report?.summary &&
      (report.summary.total_requests || 0) > 0 &&
      (report.summary.decode_speed_samples ?? report.summary.speed_samples ?? 0) === 0 &&
      (report.summary.e2e_speed_samples || 0) > 0;
    const modeHintHtml = showDecodeUnavailableHint
      ? `<div class="req-mode-hint-bar"><span>${escapeHtml(dict.reqDecodeUnavailableHint)}</span><button type="button" class="req-inline-switch-btn" data-req-switch-e2e="1">${escapeHtml(dict.reqSwitchToE2eBtn)}</button></div>`
      : "";

    if (!report && state.reqLoading) {
      card.innerHTML = `<div class="card-scan-bar" aria-hidden="true"></div>${headHtml}<div class="req-empty-box">${escapeHtml(dict.reqScanning)}</div>`;
      bindReqTableToolbar(card);
      return;
    }

    if (subTab === "models") {
      const models = report?.models || [];
      if (!models.length) {
        card.innerHTML = `${headHtml}<div class="req-empty-box">${escapeHtml(dict.reqEmpty)}</div>`;
        bindReqTableToolbar(card);
        return;
      }
      const bodyHtml = models
        .map((m) => {
          const tpsStr = formatTpsNum(m.tps);
          const ttftP50 = formatSecFromMs(m.ttft_p50_ms);
          const ttftP95 = formatSecFromMs(m.ttft_p95_ms);
          const latP50 = formatSecFromMs(m.latency_p50_ms);
          const approx = speedApprox(m.tps_precision, isDecodeMode);
          const tpsApprox = tpsStr && approx ? `<span class="req-approx">${approx}</span>` : "";
          const ttftApprox = ttftP50 && m.ttft_precision === "estimated" ? `<span class="req-approx">≈</span>` : "";
          const latApprox = latP50 && m.latency_precision === "estimated" ? `<span class="req-approx">≈</span>` : "";
          const decodeSamples = m.decode_samples ?? m.exact_speed_samples ?? m.speed_samples ?? 0;
          const isLowSample = isDecodeMode && tpsStr != null && decodeSamples > 0 && decodeSamples < 3;
          const speedCls = isLowSample
            ? "low-sample"
            : isDecodeMode
              ? m.tps != null && m.tps >= 120
                ? "fast"
                : m.tps != null && m.tps >= 60
                  ? ""
                  : "accent"
              : m.tps != null && m.tps >= 90
                ? "fast"
                : m.tps != null && m.tps >= 45
                  ? ""
                  : "accent";
          const speedTipParts = [];
          if (isDecodeMode) {
            if (tpsStr) speedTipParts.push(dict.reqSpeedTipDecode(`${approx}${tpsStr}`, decodeSamples));
            if (isLowSample) speedTipParts.push(dict.reqLowSampleTip(decodeSamples));
            if (m.e2e_tps != null && (m.e2e_samples || 0) > 0) {
              speedTipParts.push(dict.reqSpeedTipE2e(formatTpsNum(m.e2e_tps), m.e2e_samples));
            }
          } else {
            if (tpsStr) {
              const e2eN = m.e2e_samples ?? m.speed_samples ?? 0;
              speedTipParts.push(dict.reqSpeedTipE2e(`${tpsApprox ? "≈" : ""}${tpsStr}`, e2eN));
            }
            if (m.decode_tps != null && (m.decode_samples || 0) > 0) {
              speedTipParts.push(dict.reqSpeedTipDecode(`${speedApprox(m.decode_precision, true)}${formatTpsNum(m.decode_tps)}`, m.decode_samples));
            }
          }
          const mThinkTip = formatThinkingShareTip(m.visible_output_tokens, m.reasoning_tokens, dict);
          if (mThinkTip) speedTipParts.push(mThinkTip);
          const speedTitle = speedTipParts.join(" · ");
          const api = formatApiEstimate(m.api_estimate, m.requests, dict);
          const sampleSuffix = isLowSample ? `<span class="req-sample-sub">(${decodeSamples})</span>` : "";
          return `
            <tr class="req-model-row-clickable" data-pick-model="${escapeHtml(m.model)}" data-pick-provider="${escapeHtml(m.provider || "")}" data-pick-source="${escapeHtml(m.source || "")}" style="cursor:pointer">
              <td>
                <div class="req-cell-model" title="${escapeHtml(`${formatSourceShortTag(m.source)} · ${m.model}`)}">
                  <img class="share-mini-icon" src="${providerIconPath(m.source)}" width="13" height="13" alt="" />
                  <span class="req-cell-model-text">${escapeHtml(usageModelLabel(m.model))}</span>
                </div>
              </td>
              <td class="num">${escapeHtml(String(m.requests))}</td>
              <td class="num"${mThinkTip ? ` title="${escapeHtml(mThinkTip)}"` : ""}>${escapeHtml(formatTokens(m.output_tokens))}</td>
              <td class="num api-estimate-column" title="${escapeHtml(api.detail)}">${escapeHtml(api.value)}</td>
              <td class="num"${speedTitle ? ` title="${escapeHtml(speedTitle)}"` : ""}>${
                tpsStr
                  ? `<span class="req-speed-val ${speedCls}">${tpsApprox}${escapeHtml(tpsStr)}</span><span class="req-unit-sub">tok/s</span>${sampleSuffix}`
                  : `<span class="req-cell-muted">—</span>`
              }</td>
              <td class="num">${ttftP50 ? `${ttftApprox}${escapeHtml(ttftP50)}` : `<span class="req-cell-muted">—</span>`}</td>
              <td class="num req-ttft-p95-column">${ttftP95 ? `${ttftApprox}${escapeHtml(ttftP95)}` : `<span class="req-cell-muted">—</span>`}</td>
              <td class="num">${latP50 ? `${latApprox}${escapeHtml(latP50)}` : `<span class="req-cell-muted">—</span>`}</td>
            </tr>
          `;
        })
        .join("");

      card.innerHTML = `
        ${state.reqLoading ? `<div class="card-scan-bar" aria-hidden="true"></div>` : ""}
        ${headHtml}
        ${modeHintHtml}
        <div class="req-table-scroll">
          <table class="req-table">
            <thead>
              <tr>
                <th>${escapeHtml(dict.reqColModel)}</th>
                <th class="num">${escapeHtml(dict.reqColReqs)}</th>
                <th class="num">${escapeHtml(dict.reqColOutput)}</th>
                <th class="num api-estimate-column" title="${escapeHtml(priceBasis(dict))}">${escapeHtml(dict.apiEstimate)}</th>
                <th class="num">${escapeHtml(speedColLabel)}</th>
                <th class="num">${escapeHtml(dict.reqColTtftP50)}</th>
                <th class="num req-ttft-p95-column">${escapeHtml(dict.reqColTtftP95)}</th>
                <th class="num">${escapeHtml(dict.reqColLatP50)}</th>
              </tr>
            </thead>
            <tbody>${bodyHtml}</tbody>
          </table>
        </div>
      `;
      bindReqTableToolbar(card);
      card.querySelectorAll("[data-pick-model]").forEach((row) => {
        row.addEventListener("click", () => {
          const picked = row.dataset.pickModel;
          if (!picked) return;
          const pickedProv = row.dataset.pickProvider || "";
          const pickedSource = (row.dataset.pickSource || "").toLowerCase();
          const hidden = getHiddenProviders(state.view);
          if (state.reqScope === "all" && pickedProv && !hidden.includes(pickedProv)) {
            state.reqScope = pickedProv;
          }
          state.reqModel = picked;
          state.reqSource = pickedSource || null;
          state.reqBucketKey = null;
          state.reqBucketLabel = "";
          state.reqSubTab = "logs";
          renderRequestsView(false);
          loadRequestMetrics(false);
        });
      });
      return;
    }

    // Request Log rows (scroll-load stream)
    const rows = state.reqRows;
    const hasSubFilter = !!state.reqBucketKey || state.reqPreset !== "all";
    if (!rows.length) {
      card.innerHTML = `
        ${state.reqLoading || state.reqRowsLoading ? `<div class="card-scan-bar" aria-hidden="true"></div>` : ""}
        ${headHtml}
        ${modeHintHtml}
        <div class="req-empty-box">
          <span>${escapeHtml(dict.reqEmpty)}</span>
          ${hasSubFilter ? `<button type="button" class="req-empty-reset-btn" id="btn-req-empty-reset">${escapeHtml(dict.reqClearFilters)}</button>` : ""}
        </div>
      `;
      bindReqTableToolbar(card);
      const resetBtn = $("btn-req-empty-reset");
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          state.reqBucketKey = null;
          state.reqBucketLabel = "";
          state.reqPreset = "all";
          renderRequestsTrend(state.reqReport, t());
          loadRequestRowsOnly({ includeSummary: true });
        });
      }
      return;
    }

    const sortArrow = (col) =>
      state.reqSortBy === col ? (state.reqSortDir === "asc" ? " ↑" : " ↓") : "";
    const sortHeader = (col, label, isNum, hint) => `
      <th class="${isNum ? "num" : ""}">
        <button type="button" class="req-sort-btn ${state.reqSortBy === col ? "active" : ""}" data-req-sort="${col}"${hint ? ` title="${escapeHtml(hint)}"` : ""}>
          ${escapeHtml(label)}${sortArrow(col)}
        </button>
      </th>
    `;

    const bodyHtml = rows.map((r) => buildRequestRowHtml(r, dict)).join("");
    const totalRows = Number(state.reqTotalRows || rows.length);
    const nextBatchN = Math.min(state.reqPageSize, Math.max(1, totalRows - rows.length));

    card.innerHTML = `
      ${state.reqLoading || state.reqRowsLoading ? `<div class="card-scan-bar" aria-hidden="true"></div>` : ""}
      ${headHtml}
      ${modeHintHtml}
      <div class="req-table-scroll" id="req-table-scroll">
        <table class="req-table req-table-logs">
          <thead>
            <tr>
              ${sortHeader("time", dict.reqColTime, false)}
              <th>${escapeHtml(dict.reqColModel)}</th>
              ${sortHeader("output", dict.reqColOutput, true)}
              ${sortHeader("decode_speed", dict.reqColSpeedDecode, true, dict.reqOutputRateBasis)}
              ${sortHeader("e2e_speed", dict.reqColSpeedE2e, true, dict.reqLegendE2e)}
              ${sortHeader("ttft", dict.reqColTtft, true)}
              ${sortHeader("latency", dict.reqColLatency, true)}
              <th class="num req-cache-column">${escapeHtml(dict.reqColHitRate)}</th>
              <th class="num api-estimate-column" title="${escapeHtml(priceBasis(dict))}">${escapeHtml(dict.apiEstimate)}</th>
            </tr>
          </thead>
          <tbody>${bodyHtml}</tbody>
        </table>
      </div>
      <div class="req-table-foot">
        <div>
          <span id="req-foot-summary">${escapeHtml(dict.reqLoadedSummary(rows.length, totalRows))}</span>
          <span class="req-foot-hint" id="req-foot-hint">${escapeHtml(state.reqHasMore && rows.length < 400 ? dict.reqScrollHint : "")}</span>
        </div>
        <div class="req-pager">
          <button type="button" class="req-page-btn${state.reqHasMore ? "" : " hidden"}" id="btn-req-load-more" ${state.reqLoadingMore ? "disabled" : ""}>${escapeHtml(state.reqLoadingMore ? dict.reqLoadingMore : dict.reqLoadMore(nextBatchN))}</button>
        </div>
      </div>
    `;

    bindReqTableToolbar(card);
    card.querySelectorAll("[data-req-sort]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const col = btn.dataset.reqSort;
        if (!col) return;
        if (state.reqSortBy === col) {
          state.reqSortDir = state.reqSortDir === "desc" ? "asc" : "desc";
        } else {
          state.reqSortBy = col;
          state.reqSortDir = col === "ttft" ? "asc" : "desc";
        }
        loadRequestRowsOnly({ includeSummary: false });
      });
    });

    const moreBtn = $("btn-req-load-more");
    if (moreBtn) {
      moreBtn.addEventListener("click", () => loadMoreRequestRows());
    }

    const scrollBox = $("req-table-scroll");
    if (scrollBox) {
      scrollBox.addEventListener("scroll", () => {
        if (!state.reqHasMore || state.reqLoadingMore || state.reqRowsLoading) return;
        if (state.reqRows.length >= 400) return; // soft auto-scroll cap; user can still click Load More
        const remaining = scrollBox.scrollHeight - scrollBox.scrollTop - scrollBox.clientHeight;
        if (remaining <= 110) {
          loadMoreRequestRows();
        }
      });
    }
  }

  function bindReqTableToolbar(card) {
    card.querySelectorAll("[data-req-subtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.dataset.reqSubtab;
        if (!next || next === state.reqSubTab) return;
        state.reqSubTab = next;
        renderRequestsTable(state.reqReport, t());
      });
    });
    card.querySelectorAll("[data-req-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.dataset.reqPreset;
        if (!next || next === state.reqPreset) return;
        state.reqPreset = next;
        loadRequestRowsOnly({ includeSummary: true });
      });
    });
    card.querySelectorAll("[data-req-switch-e2e]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setReqSpeedMode("e2e");
      });
    });
    const clearBucketBtn = $("btn-req-clear-bucket");
    if (clearBucketBtn) {
      clearBucketBtn.addEventListener("click", () => {
        state.reqBucketKey = null;
        state.reqBucketLabel = "";
        renderRequestsTrend(state.reqReport, t());
        loadRequestRowsOnly({ includeSummary: true });
      });
    }
  }

  function syncReqModelOptions(report, dict) {
    const sel = $("req-model-select");
    if (!sel) return;
    const models = report?.models || [];
    const unique = new Map();
    for (const m of models) {
      unique.set(m.model, (unique.get(m.model) || 0) + (m.requests || 0));
    }
    const entries = Array.from(unique.entries()).sort((a, b) => b[1] - a[1]);
    const opts = [
      `<option value="all">${escapeHtml(dict.reqAllModels)}</option>`,
      ...entries.map(
        ([name, cnt]) =>
          `<option value="${escapeHtml(name)}">${escapeHtml(`${usageModelLabel(name)} (${cnt})`)}</option>`
      ),
    ];
    // Preserve current selection truthfully while a range/scope switch fetch is in flight;
    // loadRequestMetrics handles resetting & re-fetching if the model is absent in the new report.
    if (state.reqModel !== "all" && !unique.has(state.reqModel)) {
      opts.push(`<option value="${escapeHtml(state.reqModel)}">${escapeHtml(state.reqModel)}</option>`);
    }
    const nextHtml = opts.join("");
    if (sel.dataset.optsHtml !== nextHtml) {
      sel.innerHTML = nextHtml;
      sel.dataset.optsHtml = nextHtml;
    }
    sel.value = state.reqModel;
  }

  function renderRequestsCycleScope(report, dict) {
    const panel = $("req-cycle-scope");
    panel.hidden = state.reqRange !== "quota_cycle";
    if (panel.hidden) return;
    const rows = report?.quota_cycles || [];
    const entry = rows.find((row) => row.provider === state.reqScope);
    let html;
    if (state.reqScope === "all" && rows.length) {
      const included = requestCycleCoverage(report);
      const excluded = rows.filter((row) => !included.includes(row))
        .map((row) => quotaCycleSourceLabel(row.provider, dict)).join(" · ");
      const boundaries = included.map((row) => `${quotaCycleSourceLabel(row.provider, dict)} · ${quotaCycleSelectionLabel(row, dict)} · ${quotaCycleBoundary(row, dict, true)}`);
      html = `${boundaries.length ? `<details class="req-cycle-details"><summary>${escapeHtml(dict.quotaCycleCombined)}</summary>
        <div class="req-cycle-boundaries">${boundaries.map((line) => `<div>${escapeHtml(line)}</div>`).join("")}</div></details>` : ""}
        ${excluded ? `<span>${escapeHtml(dict.quotaCycleExcluded(excluded))}</span>` : ""}`;
    } else if (entry) {
      const unavailable = {
        unavailable: dict.quotaCycleUnavailable,
        pending: dict.quotaCyclePending,
        outside_history: dict.quotaCycleNoHistory,
        account_changed: dict.quotaCycleBeforeAccount,
      }[entry.status];
      html = renderQuotaCycleControls(entry, dict)
        + (unavailable ? `<span>${escapeHtml(unavailable)}</span>` : "")
        + (quotaUsageIsPartial(entry) ? renderQuotaCycleNotes({ entry }, dict) : "");
    } else {
      html = `<span>${escapeHtml(state.reqLoading && !report ? dict.quotaCycleLoad : dict.quotaCycleUnavailable)}</span>`;
    }
    if (panel.dataset.contents !== html) {
      const open = panel.querySelector("details")?.open;
      panel.innerHTML = html;
      panel.dataset.contents = html;
      if (open && panel.querySelector("details")) panel.querySelector("details").open = true;
    }
  }

  function resetRequestCycleSlice() {
    state.reqReport = null;
    applyRowSliceFromReport(null);
    state.reqBucketKey = null;
    state.reqBucketLabel = "";
    state.reqPage = 0;
  }

  function renderRequestsView(immediateThumbs = false) {
    const dict = t();
    const hiddenProvs = getHiddenProviders(state.view);
    if (state.reqScope !== "all" && hiddenProvs.includes(state.reqScope)) {
      state.reqScope = "all";
    }

    document.querySelectorAll("#req-scope-seg .share-seg-btn").forEach((btn) => {
      const sc = btn.dataset.reqScope;
      const isHidden = sc !== "all" && hiddenProvs.includes(sc);
      btn.classList.toggle("hidden", isHidden);
      const active = sc === state.reqScope;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    document.querySelectorAll("#req-range-seg .share-seg-btn").forEach((btn) => {
      const active = btn.dataset.reqRange === state.reqRange;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    document.querySelectorAll("#req-mode-seg .share-seg-btn").forEach((btn) => {
      const active = btn.dataset.reqMode === state.reqSpeedMode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    });

    syncReqModelOptions(state.reqReport, dict);
    renderRequestsCycleScope(state.reqReport, dict);
    renderRequestsKpis(state.reqReport, dict);
    renderRequestsTrend(state.reqReport, dict);
    renderRequestsTable(state.reqReport, dict);
    syncRequestsThumbs(immediateThumbs);
  }

  function switchView(nextView) {
    const prevView = state.activeView;
    if (prevView !== nextView) {
      state.uiError = null;
    }
    if (prevView === "models" && nextView !== "models") {
      closePriceMenu();
      clearTimeout(state.leaderTimer);
      state.leaderSeq += 1;
      state.leaderLoading = "";
      state.leaderData = null;
    }
    state.activeView = nextView;
    if (
      nextView === "overview" ||
      nextView === "models" ||
      nextView === "share" ||
      nextView === "requests"
    ) {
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
    const reqView = $("view-requests");
    if (reqView) reqView.classList.toggle("hidden", nextView !== "requests");
    $("view-settings").classList.toggle("hidden", nextView !== "settings");
    syncPillNavThumb();
    if (state.view) {
      renderProviderRibbon(state.view);
      syncChromeStatus(state.view);
      renderStatusbar(state.view);
      refreshStaleRelativeTimes(state.view);
    }
    if (nextView !== "share") {
      stopShareAnimLoop();
    }
    if (nextView === "settings") {
      loadCliRetentionStatus(false);
    }
    if (nextView === "overview") {
      syncOverviewThumbs(true);
    } else if (nextView === "models" && prevView !== "models" && state.view) {
      renderModelsView(state.view, { forceAnimate: true });
    } else if (nextView === "share") {
      renderShareView(true);
      if (state.shareRange === "90d" || state.shareRange === "180d") {
        loadCliRetentionStatus(false);
      }
      const needsRefresh =
        !state.heatmapReport ||
        state.heatmapStale ||
        Date.now() - state.heatmapLastLiveAt >= HEATMAP_STALE_MS;
      if (needsRefresh) {
        loadHeatmapUsage(false);
      }
    } else if (nextView === "requests") {
      const hiddenProvs = getHiddenProviders(state.view);
      const hiddenKey = [...hiddenProvs].sort().join(",");
      let scopeReset = false;
      if (state.reqScope !== "all" && hiddenProvs.includes(state.reqScope)) {
        state.reqScope = "all";
        state.reqModel = "all";
        state.reqSource = null;
        state.reqBucketKey = null;
        state.reqBucketLabel = "";
        state.reqPage = 0;
        scopeReset = true;
      }
      renderRequestsView(true);
      const needsRefresh =
        !state.reqReport ||
        scopeReset ||
        hiddenKey !== state.reqLoadedHiddenKey ||
        Date.now() - state.reqLastLiveAt >= 12_000;
      if (needsRefresh) {
        loadRequestMetrics(false);
      }
    } else if (nextView === "settings") {
      syncSettingsTabsDom(state.settingsTab);
      if (state.view) {
        renderTrayPreview(state.view);
      }
      syncSettingsTabsThumb(true);
      requestAnimationFrame(() => syncSettingsTabsThumb(true));
      syncLaunchAtLoginState();
    }
  }

  async function syncLaunchAtLoginState() {
    if (state.launchAtLoginPending) return;
    try {
      const enabled = await invoke("get_launch_at_login");
      if (state.launchAtLoginPending) return;
      if (state.view) {
        state.view = { ...state.view, launch_at_login: !!enabled };
      }
      const el = $("opt-launch-at-login");
      if (el) el.checked = !!enabled;
    } catch (_) {}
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
    if (
      state.activeView === "settings" &&
      !("language" in patch) &&
      !("theme" in patch)
    ) {
      renderSettings(state.view);
    }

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

  const TOKEN_180D_TTL_MS = 150_000;

  function loadTokenRange180d(explicitProvider, options = {}) {
    const providerArg = explicitProvider || getActiveTokenProviderArg();
    const cached = state.token180dCache.get(providerArg);
    const isFresh = cached && Date.now() - cached.loadedAt < TOKEN_180D_TTL_MS;
    if (!options.force && isFresh) {
      return Promise.resolve(cached.summary);
    }
    const seq = ++state.token180dScanSeq;
    state.token180dScanning = true;
    state.tokenError = null;
    if (state.tokenRange === "last_180d" && state.view && !options.skipInitialRender) {
      renderTokenSections();
    }
    return invoke("get_token_usage_range", {
      provider: providerArg,
      days: 180,
      force: !!options.force,
    })
      .then((res) => {
        if (state.token180dScanSeq !== seq) return;
        if (res && res.summary) {
          state.token180dCache.set(providerArg, {
            summary: res.summary,
            scanned_at: res.scanned_at || new Date().toISOString(),
            loadedAt: Date.now(),
          });
        }
        state.token180dScanning = false;
        if (state.tokenRange === "last_180d" && state.view) {
          state.selectedBarIdx = null;
          renderTokenSections();
        }
      })
      .catch((err) => {
        if (state.token180dScanSeq !== seq) return;
        state.token180dScanning = false;
        state.tokenError = String(err);
        if (state.tokenRange === "last_180d" && state.view) {
          renderTokenSections();
        }
      });
  }

  function setTokenRange(nextRange, sourcePillsEl) {
    if (!nextRange) return;
    if (nextRange === "quota_cycle") {
      if (state.quotaCycleMode) return;
      state.quotaCycleMode = true;
      state.selectedBarIdx = null;
      renderAnalyticsCard();
      if (state.view) renderHeroRibbon(state.view);
      return;
    }
    const leavingCycle = state.quotaCycleMode;
    if (leavingCycle) {
      state.quotaCycleMode = false;
      clearTimeout(state.quotaCycleTimer);
    }
    if (!leavingCycle && nextRange === state.tokenRange) return;
    const curActive = sourcePillsEl?.querySelector(".range-btn.active");
    if (curActive) {
      const rect = {
        left: curActive.offsetLeft,
        top: curActive.offsetTop,
        width: curActive.offsetWidth,
        height: curActive.offsetHeight,
      };
      state.prevRangeThumbRect = rect;
    }
    state.tokenRange = nextRange;
    state.selectedBarIdx = null;
    state.animateNextBars = true;
    state.animateNextModels = true;
    if (nextRange === "last_180d") {
      loadTokenRange180d(undefined, { force: false, skipInitialRender: true });
      loadCliRetentionStatus(false);
    }
    if (state.view) {
      renderHeroRibbon(state.view);
      renderAnalyticsCard();
      renderModelsView(state.view);
    }
  }

  function scanLocalTokens(explicitProvider, options = {}) {
    const providerArg =
      explicitProvider ||
      (state.tokenScope === "all" ? "all" : getActiveProvider());
    if (state.tokenRange === "last_180d") {
      loadTokenRange180d(providerArg, {
        force: !!options.force,
        skipInitialRender: true,
      });
    }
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
    if (state.view && getActiveProvider(state.view) === providerId) {
      if (state.activeView === "models") selectLeaderScope("current");
      return Promise.resolve();
    }

    const seq = ++state.providerSwitchSeq;
    const prevProvider = state.view ? getActiveProvider(state.view) : null;
    state.pendingProviderTarget = providerId;
    state.uiError = null;
    state.tokenError = null;
    if (state.tokenScope === "current") state.tokenSource = "all";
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
    if (state.activeView === "requests") {
      loadRequestMetrics(true);
    } else if (state.activeView === "models") {
      void loadLeaderboard(true);
    }
    if (localLogsOnly()) {
      if (state.quotaCycleMode) void loadQuotaCycleUsage(true);
      return;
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
    if (state.activeView === "requests") {
      loadRequestMetrics(true);
    } else if (state.activeView === "models") {
      void loadLeaderboard(true);
    }
    if (localLogsOnly()) {
      if (state.quotaCycleMode) void loadQuotaCycleUsage(true);
      return;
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
    const qoderVal = ($("opt-qoder-path")?.value || "").trim();
    const traeVal = ($("opt-trae-path")?.value || "").trim();
    const commandcodeVal = ($("opt-commandcode-path")?.value || "").trim();
    const dshVal = ($("opt-dsh-path")?.value || "").trim();
    state.dirtyPathInputs.clear();
    await saveSettingsPatch({
      custom_agy_path: agyVal || null,
      custom_codex_path: codexVal || null,
      custom_claude_path: claudeVal || null,
      custom_grok_path: grokVal || null,
      custom_kimi_path: kimiVal || null,
      custom_minimax_path: minimaxVal || null,
      custom_codebuddy_path: codebuddyVal || null,
      custom_qoder_path: qoderVal || null,
      custom_trae_path: traeVal || null,
      custom_commandcode_path: commandcodeVal || null,
      custom_dsh_path: dshVal || null,
    });
  }

  function wireEvents() {
    document.addEventListener("click", (event) => {
      const toggle = event.target.closest("[data-price-menu-toggle]");
      const menu = $("price-menu");
      if (toggle) {
        if (!menu.hidden) return closePriceMenu(true);
        menu.hidden = false;
        renderPriceStatus();
        $("price-menu-all").focus({ preventScroll: true });
        return;
      }
      if (!menu.contains(event.target)) closePriceMenu();
      const button = event.target.closest("[data-refresh-prices]");
      if (button) void checkModelPrices(button.dataset.refreshPrices || null);
    });
    window.addEventListener("resize", () => closePriceMenu());
    document.addEventListener("focusin", (event) => {
      if (!event.target.closest("#price-menu, [data-price-menu-toggle]")) closePriceMenu();
    });
    $("price-all-models").addEventListener("click", () => {
      closePriceMenu();
      state.leaderVendorsOpen = true;
      state.leaderScope = "all";
      renderModelsView(state.view);
      const card = $("leaderboard-card");
      card.querySelector('[data-leader-scope="all"]')?.focus({ preventScroll: true });
      const stack = card.querySelector(".scroll-stack");
      if (stack) stack.scrollTop = 0;
    });
    $("price-menu").addEventListener("keydown", (event) => {
      if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
      const buttons = Array.from($("price-menu").querySelectorAll("button:not(:disabled)"));
      if (!buttons.length) return;
      event.preventDefault();
      const i = buttons.indexOf(document.activeElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
        : (i + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next].focus();
    });
    document.querySelectorAll("#pill-nav .nav-pill").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    const settingsNav = $("nav-settings");
    if (settingsNav) {
      settingsNav.addEventListener("click", () => switchView("settings"));
    }

    const manageProvsBtn = $("btn-manage-providers");
    if (manageProvsBtn) {
      manageProvsBtn.addEventListener("click", () => openSettingsTab("clis"));
    }

    const addMoreProvsBtn = $("btn-add-more-providers");
    if (addMoreProvsBtn) {
      addMoreProvsBtn.addEventListener("click", () => openSettingsTab("clis"));
    }

    document
      .querySelectorAll(".cli-install-link[data-install-provider]")
      .forEach((btn) => {
        btn.addEventListener("click", () => {
          handleOpenInstallPage(btn.dataset.installProvider);
        });
      });

    const settingsTabList = $("settings-tabs");
    if (settingsTabList) {
      settingsTabList.querySelectorAll(".settings-tab").forEach((btn) => {
        btn.addEventListener("click", () => {
          setSettingsTab(btn.dataset.settingsTab);
        });
      });
      settingsTabList.addEventListener("keydown", (e) => {
        if (
          e.key !== "ArrowLeft" &&
          e.key !== "ArrowRight" &&
          e.key !== "Home" &&
          e.key !== "End"
        ) {
          return;
        }
        e.preventDefault();
        const idx = SETTINGS_TABS.indexOf(state.settingsTab);
        let nextIdx = idx >= 0 ? idx : 0;
        if (e.key === "ArrowRight") {
          nextIdx = (nextIdx + 1) % SETTINGS_TABS.length;
        } else if (e.key === "ArrowLeft") {
          nextIdx = (nextIdx - 1 + SETTINGS_TABS.length) % SETTINGS_TABS.length;
        } else if (e.key === "Home") {
          nextIdx = 0;
        } else if (e.key === "End") {
          nextIdx = SETTINGS_TABS.length - 1;
        }
        const nextTab = SETTINGS_TABS[nextIdx];
        setSettingsTab(nextTab);
        const nextBtn = $(`tab-settings-${nextTab}`);
        if (nextBtn) nextBtn.focus();
      });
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
        if (state.activeView === "requests" && btn.dataset.provider) {
          state.reqScope = btn.dataset.provider;
          state.reqModel = "all";
          state.reqSource = null;
          state.reqBucketKey = null;
          state.reqBucketLabel = "";
          state.reqPage = 0;
          renderRequestsView(false);
          loadRequestMetrics(false);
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
        if (nextRange === "90d" || nextRange === "180d") {
          loadCliRetentionStatus(false);
        }
        if (
          nextRange === "180d" &&
          !heatmapSupportsRange(state.heatmapReport, "180d") &&
          !state.heatmapScanning
        ) {
          loadHeatmapUsage(true);
          return;
        }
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

    $("btn-replay").addEventListener("click", () => {
      window.openReplay({
        invoke,
        zh: state.lang === "zh",
        platform: IS_MAC ? "mac" : IS_WINDOWS ? "windows" : "other",
        providers: PROVIDERS.map((id) => PROVIDER_META[id]),
        visible: getVisibleProviders(),
      });
    });

    const shareSaveBtn = $("btn-share-save");
    if (shareSaveBtn) {
      shareSaveBtn.addEventListener("click", () => handleSaveSharePng());
    }

    document.querySelectorAll("#req-scope-seg .share-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextScope = btn.dataset.reqScope;
        if (!nextScope || nextScope === state.reqScope) return;
        state.reqScope = nextScope;
        state.reqModel = "all";
        state.reqSource = null;
        state.reqBucketKey = null;
        state.reqBucketLabel = "";
        state.reqPage = 0;
        if (state.reqRange === "quota_cycle") resetRequestCycleSlice();
        renderRequestsView(false);
        loadRequestMetrics(false);
      });
    });

    document.querySelectorAll("#req-range-seg .share-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextRange = btn.dataset.reqRange;
        if (!nextRange || nextRange === state.reqRange) return;
        if (nextRange === "quota_cycle" || state.reqRange === "quota_cycle") resetRequestCycleSlice();
        state.reqRange = nextRange;
        state.reqBucketKey = null;
        state.reqBucketLabel = "";
        state.reqPage = 0;
        renderRequestsView(false);
        loadRequestMetrics(false);
      });
    });

    const requestCyclePanel = $("req-cycle-scope");
    const selectRequestWindow = (option) => {
      if (!option) return;
      state.quotaCycleChoices.set(state.reqScope, { group: option.group, group_name: option.name, slot: option.slot });
      state.reqModel = "all";
      state.reqSource = null;
      resetRequestCycleSlice();
      loadRequestMetrics(false);
    };
    requestCyclePanel.addEventListener("change", (event) => {
      if (!event.target.matches("[data-cycle-group]")) return;
      const cycle = state.reqReport?.quota_cycles?.find((row) => row.provider === state.reqScope);
      const groupOptions = cycle?.options.filter((option) => option.group === Number(event.target.value)) || [];
      selectRequestWindow(groupOptions.sort((a, b) => (b.duration_ms || 0) - (a.duration_ms || 0))[0]);
    });
    requestCyclePanel.addEventListener("click", async (event) => {
      const slot = event.target.closest("[data-cycle-slot]");
      if (slot) {
        const cycle = state.reqReport?.quota_cycles?.find((row) => row.provider === state.reqScope);
        const option = cycle?.options.find((item) => item.group === cycle.selected?.group && item.slot === slot.dataset.cycleSlot);
        if (option?.slot !== cycle?.selected?.slot) selectRequestWindow(option);
      }
      const refresh = event.target.closest("[data-cycle-refresh]");
      if (refresh) {
        refresh.disabled = true;
        try {
          await invoke("refresh_quota", { provider: refresh.dataset.cycleRefresh, force: true });
          if (state.reqRange === "quota_cycle") await loadRequestMetrics(true);
        } catch (_) {
          refresh.title = t().quotaCycleFetchError;
        } finally {
          refresh.disabled = false;
        }
      }
    });

    document.querySelectorAll("#req-mode-seg .share-seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextMode = btn.dataset.reqMode;
        if (!nextMode) return;
        setReqSpeedMode(nextMode);
      });
    });

    const reqModelSel = $("req-model-select");
    if (reqModelSel) {
      reqModelSel.addEventListener("change", () => {
        state.reqModel = reqModelSel.value || "all";
        state.reqSource = null;
        state.reqBucketKey = null;
        state.reqBucketLabel = "";
        state.reqPage = 0;
        loadRequestMetrics(false);
      });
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
        } else if (entry?.source === "requests") {
          state.reqError = null;
          if (state.view) syncChromeStatus(state.view);
          loadRequestMetrics(true);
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
          } else if (entry.key === "requests") {
            state.reqError = null;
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

    const openRetentionGuideBtn = $("btn-open-retention-guide");
    if (openRetentionGuideBtn) {
      openRetentionGuideBtn.addEventListener("click", () => {
        openRetentionGuideModal("all");
      });
    }
    const retentionCloseBtn = $("btn-retention-close");
    if (retentionCloseBtn) {
      retentionCloseBtn.addEventListener("click", () => closeRetentionGuideModal());
    }
    const retentionRecheckBtn = $("btn-retention-recheck");
    if (retentionRecheckBtn) {
      retentionRecheckBtn.addEventListener("click", () => loadCliRetentionStatus(true));
    }
    const retentionBackdrop = $("retention-guide-modal");
    if (retentionBackdrop) {
      retentionBackdrop.addEventListener("click", (e) => {
        if (e.target === retentionBackdrop) {
          closeRetentionGuideModal();
        }
      });
    }

    $("btn-refresh").addEventListener("click", () => handleManualRefresh());

    $("btn-minimize").addEventListener("click", async () => {
      await invoke("minimize_window");
    });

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

    const refreshSelect = $("opt-refresh-policy");
    if (refreshSelect) {
      refreshSelect.addEventListener("change", async (e) => {
        const val = String(e.target.value || "random:balanced");
        if (val === "manual" || val === "local") {
          await saveSettingsPatch({ refresh_mode: val });
        } else if (val.startsWith("fixed:")) {
          await saveSettingsPatch({
            refresh_mode: "fixed",
            refresh_interval_minutes: normalizeFixedMinutes(val.slice(6)),
          });
        } else if (val.startsWith("random:")) {
          await saveSettingsPatch({
            refresh_mode: "random",
            random_refresh_tier: normalizeRandomTier(val.slice(7)),
          });
        }
      });
    }

    const pickDefaultCustomTrayProviders = () => {
      if (!state.view) return [];
      const hiddenProvs = getHiddenProviders(state.view);
      const available = QUOTA_TRAY_PROVIDERS.filter(
        (pid) => !hiddenProvs.includes(pid)
      );
      if (!available.length) return [];
      const remembered = (state.lastCustomTrayProviders || []).filter((pid) =>
        available.includes(pid)
      );
      if (remembered.length) return remembered;
      const active = getActiveProvider(state.view);
      if (available.includes(active)) return [active];
      const installed = available.find(
        (pid) => !!getProviderState(state.view, pid)?.detected_path
      );
      if (installed) return [installed];
      return [available[0]];
    };

    document
      .querySelectorAll("#tray-mode-segmented .seg-item")
      .forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!state.view) return;
          const nextMode = btn.dataset.trayMode;
          if (nextMode === "off") {
            await saveSettingsPatch({
              show_tray_title: false,
              tray_quota_providers: [],
            });
          } else if (nextMode === "follow") {
            await saveSettingsPatch({
              show_tray_title: true,
              tray_quota_providers: [],
            });
          } else if (nextMode === "custom") {
            const picked = pickDefaultCustomTrayProviders();
            if (!picked.length) return;
            await saveSettingsPatch({
              show_tray_title: true,
              tray_quota_providers: picked,
            });
          }
        });
      });

    document
      .querySelectorAll("#tray-provider-chips .prov-vis-chip")
      .forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!state.view) return;
          const tp = btn.dataset.trayProvider;
          if (!tp || !QUOTA_TRAY_PROVIDERS.includes(tp)) return;
          const s = state.view.settings || {};
          const hiddenProvs = getHiddenProviders(state.view);
          if (hiddenProvs.includes(tp)) return;
          const currentPinned = (
            Array.isArray(s.tray_quota_providers) ? s.tray_quota_providers : []
          ).filter((pid) => QUOTA_TRAY_PROVIDERS.includes(pid) && !hiddenProvs.includes(pid));

          let nextPinned;
          if (currentPinned.includes(tp)) {
            if (currentPinned.length <= 1) return;
            nextPinned = currentPinned.filter((id) => id !== tp);
          } else {
            nextPinned = QUOTA_TRAY_PROVIDERS.filter(
              (id) => id === tp || currentPinned.includes(id)
            );
          }
          state.lastCustomTrayProviders = [...nextPinned];
          await saveSettingsPatch({
            show_tray_title: true,
            tray_quota_providers: nextPinned,
          });
        });
      });

    document
      .querySelectorAll("#tray-metric-segmented .seg-item")
      .forEach((btn) => {
        btn.addEventListener("click", async () => {
          const metric = btn.dataset.trayMetric;
          if (!metric) return;
          await saveSettingsPatch({ tray_quota_metric: metric });
        });
      });

    $("opt-tray-tokens").addEventListener("change", async (e) => {
      await saveSettingsPatch({ show_tray_tokens: !!e.target.checked });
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
        const uninstalled = visible.filter((pid) => {
          const pState = getProviderState(state.view, pid);
          return !localLogsOnly() && !pState?.detected_path && !isLocalTokenOnlyMode(pState?.snapshot);
        });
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

    const launchAtLoginEl = $("opt-launch-at-login");
    if (launchAtLoginEl) {
      launchAtLoginEl.addEventListener("change", async (e) => {
        const targetEnabled = e.target.checked;
        state.uiError = null;
        state.launchAtLoginPending = true;
        launchAtLoginEl.disabled = true;
        try {
          const updatedView = await invoke("set_launch_at_login", { enabled: targetEnabled });
          if (updatedView) {
            state.view = overlayPendingSettings(updatedView);
            renderAll(state.view);
          }
        } catch (err) {
          state.uiError = t().launchAtLoginFailed(err);
          launchAtLoginEl.checked = !!state.view?.launch_at_login;
          if (state.view) syncChromeStatus(state.view);
        } finally {
          state.launchAtLoginPending = false;
          launchAtLoginEl.disabled = false;
          if (state.view) {
            launchAtLoginEl.checked = !!state.view.launch_at_login;
          }
        }
      });
    }

    const hideDockEl = $("opt-hide-dock-icon");
    if (hideDockEl) {
      hideDockEl.addEventListener("change", async (e) => {
        await saveSettingsPatch({ hide_dock_icon: e.target.checked });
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
      "opt-qoder-path",
      "opt-trae-path",
      "opt-commandcode-path",
      "opt-dsh-path",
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
      if ($("replay-dialog").open) return;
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
      if (
        !IS_MAC &&
        e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.shiftKey &&
        String(e.key || "").toLowerCase() === "w"
      ) {
        e.preventDefault();
        invoke("hide_window");
        return;
      }
      if (e.key === "Escape") {
        if (!$("price-menu").hidden) {
          e.preventDefault();
          closePriceMenu(true);
          return;
        }
        if (state.retentionModalOpen) {
          closeRetentionGuideModal();
          return;
        }
        if (document.activeElement?.tagName === "SELECT") {
          return;
        }
        if (state.activeView === "settings") {
          switchView(state.lastContentView || "overview");
        } else if (state.activeView !== "overview") {
          switchView("overview");
        } else if (trayOnly(state.view)) {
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
    bindRequestTimingDetails();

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
    await listen("price-catalog-status", (event) => applyPriceStatus(event?.payload));
    invoke("get_price_catalog_status").then(applyPriceStatus).catch(() => {});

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
        if (state.activeView === "models" && state.view) {
          renderModelsView(state.view);
        } else if (state.activeView === "share") {
          syncShareAnimLoop();
        } else if (
          state.activeView === "requests" &&
          !state.reqLoading &&
          Date.now() - state.reqLastLiveAt >= 10_000
        ) {
          loadRequestMetrics(false, { silent: true });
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
    const initialTokenProvider = getActiveTokenProviderArg();
    const initialRevision = state.priceStatus?.revision;

    // Instant disk-cache hydration (~1ms) so cold restarts open straight into real charts
    try {
      const cachedTokens = await invoke("get_cached_token_usage", {
        provider: initialTokenProvider,
      });
      if (cachedTokens && initialRevision === state.priceStatus?.revision) {
        state.tokenCache.set(initialTokenProvider, cachedTokens);
        state.tokenReport = cachedTokens;
      }
    } catch (_) {
      // Cache miss or fresh install: skeleton will render cleanly while scanning
    }

    // Kick off live offline token rescan in background without blocking window reveal
    scanLocalTokens(initialTokenProvider, {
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
        } else if (state.activeView === "models") {
          const pills = document.querySelector(".leader-range-pills");
          if (pills) syncHorizontalThumb(pills, pills.querySelector(".range-btn.active"),
            pills.querySelector(".seg-thumb"), null, true);
        } else if (state.activeView === "share") {
          syncShareThumbs(true);
        } else if (state.activeView === "requests") {
          syncRequestsThumbs(true);
        } else if (state.activeView === "settings") {
          syncSettingsTabsThumb(true);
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

    await invoke("show_main_window", { initial: true });

    const warmRevision = state.priceStatus?.revision;
    // Pre-warm other providers' cached token JSON from disk in the background so tab switches are instant
    for (const pid of [...PROVIDERS, "all"]) {
      if (pid === initialTokenProvider || state.tokenCache.has(pid)) continue;
      invoke("get_cached_token_usage", { provider: pid })
        .then((cached) => {
          if (cached && warmRevision === state.priceStatus?.revision && !state.tokenCache.has(pid)) {
            state.tokenCache.set(pid, cached);
            if (
              pid === "all" &&
              state.activeView === "settings" &&
              state.settingsTab === "menubar" &&
              state.view
            ) {
              renderTrayPreview(state.view);
            }
          }
        })
        .catch(() => {});
    }

    // Pre-warm cached heatmap report from disk (SWR: never triggers an unprompted 98D scan on startup)
    invoke("get_cached_heatmap_usage")
      .then((rawCached) => {
        const cached = unwrapCachedHeatmap(rawCached);
        if (cached && warmRevision === state.priceStatus?.revision && !state.heatmapReport) {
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
      if (!document.hidden && state.view) {
        renderStatusbar(state.view);
        refreshStaleRelativeTimes(state.view);
      }
    }, 30_000);

    // Keep Requests telemetry live while the user is actively viewing the Requests tab.
    setInterval(() => {
      if (
        !document.hidden &&
        state.activeView === "requests" &&
        !state.reqLoading &&
        !state.reqRowsLoading &&
        !state.reqLoadingMore &&
        Date.now() - state.reqLastLiveAt >= 14_000
      ) {
        loadRequestMetrics(false, { silent: true });
      }
    }, 15_000);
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
