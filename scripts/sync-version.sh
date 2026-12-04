#!/bin/sh
#
# 把仓库里所有 package.json 的版本同步到发布 tag。
#
# 为什么需要它：electron-builder 用 package.json 的 version 命名产物。
# 不同步的话，打 tag v0.2.0 出来的文件仍叫 Prism-0.1.0-macOS-arm64.dmg ——
# 文件名与 Release 的 tag 对不上，官网的下载直链也会指错。
#
# 用法：TAG=v0.2.0 sh scripts/sync-version.sh
#
# 用 sh 而不是 bash：本地开发环境不一定有 bash，CI 的 ubuntu runner 两者都有。
set -eu

TAG="${TAG:-}"
if [ -z "$TAG" ]; then
  echo "用法：TAG=v0.2.0 $0" >&2
  exit 1
fi

VERSION="${TAG#v}"

# 只改版本号，不建 tag、不提交 —— 提交由 CI 自己的流程决定
npm version "$VERSION" \
  --no-git-tag-version \
  --workspaces --include-workspace-root \
  --allow-same-version > /dev/null

echo "版本已同步到 $VERSION"
node -e "
const fs = require('node:fs');
const files = [
  'package.json',
  'packages/core/package.json',
  'apps/web/package.json',
  'apps/desktop/package.json',
];
for (const f of files) {
  if (!fs.existsSync(f)) continue;
  const v = JSON.parse(fs.readFileSync(f, 'utf-8')).version;
  console.log('  ' + f.padEnd(32) + v);
  if (v !== '$VERSION') {
    console.error('版本同步失败：' + f + ' 仍是 ' + v);
    process.exit(1);
  }
}
"
