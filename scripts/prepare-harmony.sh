#!/usr/bin/env bash
# 鸿蒙构建准备：把 Web UI 产物拷进 rawfile 目录。
#
# ArkWeb 通过 $rawfile('index.html') 加载界面，
# 因此 Vite 构建产物需要整体放进 entry/src/main/resources/rawfile。
set -euo pipefail

# 定位仓库根：优先用 GITHUB_WORKSPACE（CI 里最可靠），
# 否则从脚本位置向上找含 package.json 且有 apps/web 的目录。
find_root() {
  if [ -n "${GITHUB_WORKSPACE:-}" ] && [ -d "$GITHUB_WORKSPACE/apps/web" ]; then
    echo "$GITHUB_WORKSPACE"
    return
  fi
  local dir
  dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
  while [ "$dir" != "/" ]; do
    if [ -d "$dir/apps/web" ] && [ -d "$dir/apps/harmony" ]; then
      echo "$dir"
      return
    fi
    dir="$(dirname "$dir")"
  done
  echo "未找到仓库根目录" >&2
  exit 1
}

PRISM_ROOT="$(find_root)"
HARMONY_DIR="$PRISM_ROOT/apps/harmony"
WEB_DIST="$PRISM_ROOT/apps/web/dist"
RAWFILE_DIR="$HARMONY_DIR/entry/src/main/resources/rawfile"

if [ ! -f "$WEB_DIST/index.html" ]; then
  echo "错误：未找到 Web 构建产物 $WEB_DIST/index.html" >&2
  echo "请先运行：npm --workspace @prism/web run build" >&2
  exit 1
fi

echo "仓库根：$PRISM_ROOT"
echo "同步 Web 产物 → $RAWFILE_DIR"
rm -rf "$RAWFILE_DIR"
mkdir -p "$RAWFILE_DIR"
cp -r "$WEB_DIST/." "$RAWFILE_DIR/"

echo "已同步 $(find "$RAWFILE_DIR" -type f | wc -l) 个文件"
