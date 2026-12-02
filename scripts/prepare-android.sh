#!/usr/bin/env bash
# Android 构建准备：把 Web UI 产物拷进 Capacitor 的 assets/public 目录。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PRISM_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
WEB_DIST="$PRISM_ROOT/apps/web/dist"
ASSETS_DIR="$PRISM_ROOT/apps/mobile/android/app/src/main/assets"

if [ ! -f "$WEB_DIST/index.html" ]; then
  echo "错误：未找到 Web 构建产物 $WEB_DIST/index.html" >&2
  echo "请先运行：npm --workspace @prism/web run build" >&2
  exit 1
fi

echo "同步 Web 产物 → $ASSETS_DIR/public"
rm -rf "$ASSETS_DIR/public"
mkdir -p "$ASSETS_DIR/public"
cp -r "$WEB_DIST/." "$ASSETS_DIR/public/"
echo "已同步 $(find "$ASSETS_DIR/public" -type f | wc -l) 个文件"
