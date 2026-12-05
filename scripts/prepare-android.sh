#!/usr/bin/env sh
# Android 构建准备：把 Web UI 产物拷进 Capacitor 的 assets/public 目录，
# 并生成 Capacitor 的运行时资源（config + plugins）。
#
# 用 sh 而不是 bash：本地开发环境不一定有 bash，CI 的 ubuntu runner 两者都有。
set -eu

# 定位仓库根：优先用 GITHUB_WORKSPACE（CI 里最可靠），
# 否则从脚本位置向上找含 apps/web 的目录。
find_root() {
  if [ -n "${GITHUB_WORKSPACE:-}" ] && [ -d "$GITHUB_WORKSPACE/apps/web" ]; then
    echo "$GITHUB_WORKSPACE"
    return
  fi
  # $0 在 sh 与 bash 下都指向脚本自身
  dir="$(cd "$(dirname "$0")" && pwd)"
  while [ "$dir" != "/" ]; do
    if [ -d "$dir/apps/web" ] && [ -d "$dir/apps/mobile" ]; then
      echo "$dir"
      return
    fi
    dir="$(dirname "$dir")"
  done
  echo "未找到仓库根目录" >&2
  exit 1
}

PRISM_ROOT="$(find_root)"
WEB_DIST="$PRISM_ROOT/apps/web/dist"
ASSETS_DIR="$PRISM_ROOT/apps/mobile/android/app/src/main/assets"

if [ ! -f "$WEB_DIST/index.html" ]; then
  echo "错误：未找到 Web 构建产物 $WEB_DIST/index.html" >&2
  echo "请先运行：npm --workspace @prism/web run build" >&2
  exit 1
fi

echo "仓库根：$PRISM_ROOT"
echo "同步 Web 产物 → $ASSETS_DIR/public"
# 用 node 做递归删除而不是 rm -rf：
# 某些受限环境里 rm 的封装脚本会有问题，而 node 在哪都有。
node -e "
const fs=require('node:fs');
fs.rmSync(process.argv[1], { recursive: true, force: true });
" "$ASSETS_DIR/public"
mkdir -p "$ASSETS_DIR/public"
cp -r "$WEB_DIST/." "$ASSETS_DIR/public/"
echo "已同步 $(find "$ASSETS_DIR/public" -type f | wc -l) 个文件"

# 生成 Capacitor 的运行时资源。
#
# 这一步以前是漏的，后果很隐蔽：
#   - 缺 capacitor.config.json → Capacitor 回退到默认地址 https://localhost，
#     应用打开就是一个网页（用户报的正是这个问题）
#   - 缺 capacitor.plugins.json → CapacitorHttp / Preferences 等插件全部无法注册，
#     界面能打开但一个 API 都发不出去
#
# 不用 npx cap sync 是因为它要求完整的原生工程环境；
# 这里直接生成，脚本里还会校验插件类是否真的存在。
echo "生成 Capacitor 运行时资源"
node "$PRISM_ROOT/scripts/generate-capacitor-assets.mjs"

# 最终检查：三个关键文件必须在，且 web 入口必须在
for f in "capacitor.config.json" "capacitor.plugins.json" "public/index.html"; do
  if [ ! -f "$ASSETS_DIR/$f" ]; then
    echo "错误：缺少 $ASSETS_DIR/$f" >&2
    exit 1
  fi
done
echo "✓ Capacitor 资源齐备"
