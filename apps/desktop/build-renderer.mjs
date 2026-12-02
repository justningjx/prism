#!/usr/bin/env node
/**
 * 构建桌面端界面。
 *
 * 复用 apps/web 的 vite 配置，只把输出目录换到 apps/desktop/renderer。
 * 用 node 脚本而不是 shell 变量，保证 Windows / macOS / Linux 行为一致。
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const webConfig = resolve(here, "../web/vite.config.ts");
// 目标输出目录：apps/desktop/renderer（与 electron-builder 的 files 规则对应）
const outDir = resolve(here, "renderer");

const result = spawnSync(
  process.execPath,
  [resolve(here, "../../node_modules/vite/bin/vite.js"), "build", "--config", webConfig],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      PRISM_OUT_DIR: outDir,
    },
  },
);

process.exit(result.status ?? 1);
