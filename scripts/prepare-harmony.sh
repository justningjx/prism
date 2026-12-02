#!/usr/bin/env bash
# 鸿蒙构建准备：把 Web UI 产物拷进 rawfile 目录。
#
# ArkWeb 通过 $rawfile('index.html') 加载界面，
# 因此 Vite 构建产物需要整体放进 entry/src/main/resources/rawfile。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PRISM_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
HARMONY_DIR="$PRISM_ROOT/apps/harmony"
WEB_DIST="$PRISM_ROOT/apps/web/dist"
RAWFILE_DIR="$HARMONY_DIR/entry/src/main/resources/rawfile"

if [ ! -f "$WEB_DIST/index.html" ]; then
  echo "错误：未找到 Web 构建产物 $WEB_DIST/index.html" >&2
  echo "请先运行：npm --workspace @prism/web run build" >&2
  exit 1
fi

echo "同步 Web 产物 → $RAWFILE_DIR"
rm -rf "$RAWFILE_DIR"
mkdir -p "$RAWFILE_DIR"
cp -r "$WEB_DIST/." "$RAWFILE_DIR/"

# rawfile 下不允许目录嵌套过深时的符号链接问题，这里统一确保资源完整
echo "已同步 $(find "$RAWFILE_DIR" -type f | wc -l) 个文件"
