<p align="center">
  <img src="./assets/readme/hero.png" width="100%" alt="AgyUsage — Zero-OAuth Google Antigravity quota and offline local token monitor built with Rust and Tauri v2">
</p>

<p align="center">
  <strong>Lightweight cross-platform tray monitor for Google Antigravity quotas and offline local token consumption — strictly via the unmodified official <code>agy</code> CLI.</strong>
</p>

<p align="center">
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="#live-preview">Preview</a> ·
  <a href="#why-zero-oauth">Why Zero-OAuth</a> ·
  <a href="#technical-architecture">Architecture</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#safety-guardrails">Safety</a>
</p>

---

## Live Preview

<p align="center">
  <img src="./assets/readme/preview.png" width="100%" alt="AgyUsage macOS menu bar capture showing both Quota 240-degree telemetry gauge and offline local Token Consumption breakdown">
</p>

- **Native Rust + Tauri v2** (zero `node_modules`, zero frontend bundler, instant startup, tiny footprint).
- **Dual-Tab Telemetry**:
  - **Quota**: Asymmetric 240° radial gauge for active Gemini 5-hour remaining quota plus 10-tick ruler meters for **5-Hour** and **Weekly** windows across Gemini, Claude, and GPT groups.
  - **Local Tokens**: Pure offline read-only scanner for **Today / 7D / 30D** token usage across **Antigravity** (`conversations/*.db` + `transcript.jsonl`) and **Gemini CLI** (`tmp/*/chats/session-*.json`) with Input / Cache / Output / Thinking splits and top-model bars.
- **Native Tray UX & i18n**: Auto-detects OS language (**English / 简体中文** via `sys-locale`, instant switcher in Settings), one-click email privacy mask, multi-monitor DPI-aware popover, and optional macOS menu bar percentage title.

---

## Why Zero-OAuth?

<p align="center">
  <img src="./assets/readme/comparison.svg" width="100%" alt="Comparison between risky direct OAuth quota trackers and AgyUsage running the unmodified official agy CLI locally">
</p>

Third-party quota tools that extract personal OAuth tokens from your OS keychain and embed official client secrets to poll `v1internal` endpoints cross Antigravity's Terms of Service. **AgyUsage takes a strictly verifiable alternative:** inspect [`src-tauri/Cargo.toml`](./src-tauri/Cargo.toml) — there is **no HTTP client crate** (`reqwest`, `hyper`, etc.) and **no keychain/credential reader** anywhere in the codebase.

---

## Technical Architecture

<p align="center">
  <img src="./assets/readme/architecture.svg" width="100%" alt="AgyUsage three-stage technical architecture showing Tauri v2 desktop core, offline token scanner, local portable-pty with VT100 55x180 emulator, trust wall, and unmodified official agy CLI">
</p>

1. **Tauri v2 Desktop Core (`src-tauri/src/lib.rs`, `storage.rs`)**
   Manages the native system tray, multi-monitor DPI popover positioning, `sys-locale` i18n, `Condvar`-driven low-frequency scheduler (**0 background wakeups** in default manual mode), single-flight refresh lock, 10s/60s cooldown debounce, and atomic local cache.
2. **Offline Local Token Scanner (`src-tauri/src/token_usage.rs`)**
   Reads Antigravity's read-only SQLite `gen_metadata` protobuf records and Gemini CLI's local session JSONs directly from disk — zero network traffic, zero credentials, millisecond scan speed.
3. **Cross-Platform PTY + VT100 Engine (`src-tauri/src/pty_quota.rs`)**
   Spawns your locally installed, unmodified `agy` binary inside an empty `pty-sandbox` via `portable-pty` (macOS/Linux POSIX PTY, Windows ConPTY with `.cmd`/`.bat` support), sends `/usage`, emulates the live `55×180` screen via `vt100`, parses bounded windows, and cleans up via RAII `ChildGuard`.
4. **Zero-OAuth Trust Boundary**
   All authentication, Keychain access, OAuth refresh, User-Agent, TLS fingerprint, and backend RPCs remain **100% inside Google's official `agy` binary**.

---

## Quick Start

### Download Prebuilt Releases

Prebuilt installers are built automatically via GitHub Actions for every tagged release (`v*`):
- **macOS**: Apple Silicon (`aarch64`) `.dmg` & Intel (`x86_64`) `.dmg`
- **Windows**: Intel/AMD (`x64`) & ARM64 (`aarch64`) `.msi` / `-setup.exe`

Check the [Releases](https://github.com/NanmiCoder/agy-usage/releases) page.

### Build from Source

**Prerequisites:** Official [Antigravity CLI (`agy`)](https://antigravity.google) installed & signed in, plus [Rust](https://rustup.rs) (`1.80+`). On Linux, install `libwebkit2gtk-4.1-dev` and `libappindicator3-dev`.

```bash
git clone https://github.com/NanmiCoder/agy-usage.git
cd agy-usage/src-tauri

# Run all Rust unit tests (VT100, ConPTY, protobuf token scanner, i18n, tray summary)
cargo test

# Launch desktop tray app
cargo run
```

```bash
# macOS: build local AgyUsage.app bundle (no tauri-cli needed)
./scripts/build-macos-app.sh
open ./dist/AgyUsage.app

# Cross-platform installers (.dmg / .msi / .AppImage / .deb)
cargo install tauri-cli --version "^2"
cargo tauri build
```

---

## Safety Guardrails

| Setting / Invariant | Default | Why |
|---|---|---|
| **Refresh mode** | Manual only (`0` wakeups) | Matches normal human `agy` → `/usage` frequency |
| **Optional auto-refresh** | `15m` / `30m` / `60m` | Wall-clock `Condvar` scheduler — never high-frequency polling |
| **Cooldown debounce** | `10s` manual / `60s` auto | Prevents accidental double-click storms |
| **Token analytics** | 100% local read-only | Scans `~/.gemini/` locally with zero network requests |
| **Credential access** | None | Never touches Keychain, Secret Service, or OAuth files |
| **Local state** | `~/.config/agy-usage/` | Stores only `settings.json` and `last-quota.json` (no tokens) |

---

## License

[MIT](./LICENSE)
