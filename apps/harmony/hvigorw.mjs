#!/usr/bin/env node
/**
 * hvigorw —— 鸿蒙构建工具的本地包装器。
 *
 * @ohos/hvigor 这个 npm 包只提供 `src/cli/main/cli.js` 作为入口，没有声明 bin，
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

/** 在若干候选位置里找到 @ohos/hvigor 的 CLI 入口。 */
function findCli() {
  const candidates = [
    resolve(here, "../../../node_modules/@ohos/hvigor/src/cli/main/cli.js"),
    resolve(here, "../node_modules/@ohos/hvigor/src/cli/main/cli.js"),
    resolve(here, "node_modules/@ohos/hvigor/src/cli/main/cli.js"),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  try {
    const pkg = require.resolve("@ohos/hvigor/package.json", { paths: [here] });
    const guess = resolve(dirname(pkg), "src/cli/main/cli.js");
    if (existsSync(guess)) return guess;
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
