#!/usr/bin/env node
/**
 * 调用 electron-builder。
 *
 * 不走 npm 的 .bin 链接：electron-builder 装在仓库根（npm workspaces 会提升），
 * 子目录里 .bin/electron-builder 可能没有生成链接，直接用 node 调 cli.js 更稳。
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// 定位 electron-builder 的 cli.js：先找仓库根的 node_modules，再逐级向上
function findCli() {
  const candidates = [
    resolve(here, "../../node_modules/electron-builder/cli.js"),
    resolve(here, "../node_modules/electron-builder/cli.js"),
    resolve(here, "node_modules/electron-builder/cli.js"),
  ];
  for (const c of candidates) {
    try {
      require.resolve(c);
      return c;
    } catch {
      /* 继续找下一个 */
    }
  }
  // 兜底：用 require.resolve 拿包目录
  try {
    const pkg = require.resolve("electron-builder/package.json", { paths: [here] });
    return resolve(dirname(pkg), "cli.js");
  } catch (err) {
    console.error("找不到 electron-builder，请先在仓库根执行 npm install");
    process.exit(1);
  }
}

const cli = findCli();
const args = process.argv.slice(2);
if (!args.includes("--publish")) args.push("--publish", "never");

console.log(`> electron-builder ${args.join(" ")}`);
const result = spawnSync(process.execPath, [cli, ...args], {
  stdio: "inherit",
  cwd: here,
  env: process.env,
});

process.exit(result.status ?? 1);
