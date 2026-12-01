# AgyQuota

Lightweight cross-platform tray utility for checking **Google Antigravity** model quotas safely — built with **Rust + Tauri v2** and zero frontend bundlers.

## Why AgyQuota? (Zero-OAuth / Account-Safe Design)

Many third-party quota trackers extract personal OAuth tokens from your OS keychain or `~/.gemini/`, embed client secrets, and send direct HTTP requests to Google's internal `v1internal` endpoints — a pattern explicitly restricted under Antigravity's Terms of Service.

**AgyQuota takes a strictly compliant approach:**

- **Official Unmodified Binary Only**: Spawns your locally installed, unmodified official `agy` CLI inside a native PTY (POSIX PTY on macOS/Linux, ConPTY on Windows), runs the built-in `/usage` command, parses the rendered screen, and exits cleanly.
- **Zero HTTP / OAuth Dependencies**: Check `src-tauri/Cargo.toml` — there is no HTTP client (`reqwest`, `hyper`, etc.) and no keychain/credential reader anywhere in the codebase.
- **Safe Refresh Defaults**: Defaults to **Manual Refresh Only** (zero background polling). Optional low-frequency auto-refresh intervals (`15m` / `30m` / `60m`) with built-in single-flight locking and cooldown debouncing.
- **Cross-Platform & Ultra-Light**: Pure Rust backend + zero-bundler vanilla HTML/CSS/JS UI.

## Features

- System tray / menu bar icon with click-to-toggle floating popover
- Optional macOS menu bar remaining percentage indicator
- Segmented telemetry bars for both **5-Hour** and **Weekly** limits across model groups
- Privacy mode (one-click account email masking for screenshots/streaming)
- Pin-on-top toggle & local last-good cache

## Prerequisites

1. Official [Antigravity CLI (`agy`)](https://antigravity.google) installed and signed in (`agy` works in your terminal).
2. [Rust toolchain](https://rustup.rs) (1.80+).
3. Platform WebView prerequisites for Tauri v2 (already built into macOS and Windows 10/11; on Linux install `libwebkit2gtk-4.1-dev` and `libappindicator3-dev`).

## Build & Run

```bash
cd src-tauri

# Run unit tests
cargo test

# Run desktop app in debug mode
cargo run

# Build optimized release binary
cargo build --release
```

To build platform installers (`.dmg`, `.msi`, `.AppImage`, `.deb`), install the Tauri v2 CLI:

```bash
cargo install tauri-cli --version "^2"
cargo tauri build
```

## License

MIT
