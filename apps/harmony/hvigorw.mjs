#!/usr/bin/env node
/**
 * hvigorw —— 鸿蒙构建工具的本地包装器。
 *
 * @ohos/hvigor 这个 npm 包没有声明 bin 字段，入口是包内的 bin/hvigor.js，
 * 因此工程里需要这样一个包装脚本（DevEco Studio 生成的模板同样是这个形态）。
 *
 * 用法：hvigorw assembleHap --mode module -p product=default
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

/** 在若干候选位置里找到 @ohos/hvigor 的可执行入口。 */
function findCli() {
  const rels = ["bin/hvigor.js", "bin/hvigor-simple.js"];
  const bases = [
    resolve(here, "../../../node_modules/@ohos/hvigor"),
    resolve(here, "../node_modules/@ohos/hvigor"),
    resolve(here, "node_modules/@ohos/hvigor"),
  ];
  for (const base of bases) {
    for (const rel of rels) {
      const p = resolve(base, rel);
      if (existsSync(p)) return p;
    }
  }
  try {
    const pkg = require.resolve("@ohos/hvigor/package.json", { paths: [here] });
    for (const rel of rels) {
      const p = resolve(dirname(pkg), rel);
      if (existsSync(p)) return p;
    }
  } catch {
    /* 落到错误提示 */
  }
  console.error(
    "找不到 @ohos/hvigor。请先在仓库根目录执行：\n" +
      "  npm install --no-save @ohos/hvigor@6.26.22 @ohos/hvigor-ohos-plugin@6.26.22",
  );
  process.exit(1);
}

const cli = findCli();
const args = process.argv.slice(2);

const result = spawnSync(process.execPath, [cli, ...args], {
  stdio: "inherit",
  cwd: process.cwd(),
  env: process.env,
});

process.exit(result.status ?? 1);
