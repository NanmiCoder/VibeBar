#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_NAME="AgyUsage"
APP_BUNDLE="${ROOT_DIR}/dist/${APP_NAME}.app"
BIN_PATH="${ROOT_DIR}/src-tauri/target/release/agy-usage"

# Always run cargo build --release so Rust/UI edits are never skipped with a stale binary.
(cd "${ROOT_DIR}/src-tauri" && cargo build --release)

rm -rf "${APP_BUNDLE}"
mkdir -p "${APP_BUNDLE}/Contents/MacOS" "${APP_BUNDLE}/Contents/Resources"

cp "${BIN_PATH}" "${APP_BUNDLE}/Contents/MacOS/agy-usage"
chmod +x "${APP_BUNDLE}/Contents/MacOS/agy-usage"
cp "${ROOT_DIR}/src-tauri/icons/icon.icns" "${APP_BUNDLE}/Contents/Resources/icon.icns"

cat > "${APP_BUNDLE}/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleDisplayName</key>
  <string>AgyUsage</string>
  <key>CFBundleExecutable</key>
  <string>agy-usage</string>
  <key>CFBundleIconFile</key>
  <string>icon.icns</string>
  <key>CFBundleIdentifier</key>
  <string>io.github.agyusage.desktop</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>AgyUsage</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>0.1.0</string>
  <key>CFBundleVersion</key>
  <string>0.1.0</string>
  <key>LSMinimumSystemVersion</key>
  <string>11.0</string>
  <key>LSUIElement</key>
  <true/>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
PLIST

codesign --force --deep --sign - "${APP_BUNDLE}" 2>/dev/null || true
echo "Built: ${APP_BUNDLE}"
du -sh "${APP_BUNDLE}"
