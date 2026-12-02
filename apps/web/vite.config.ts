import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

/**
 * Web UI 构建配置。
 *
 * 四端共用这一份配置，靠 PRISM_OUT_DIR 切换输出位置：
 *  - 默认：apps/web/dist                       （浏览器 / Capacitor / 鸿蒙）
 *  - PRISM_OUT_DIR=/abs/path                   ：Electron（electron-builder 从那里打进 asar）
 *
 * 注意 outDir 必须是绝对路径：设置 root 后，vite 会把相对 outDir 解释为相对 root。
 */
const outDir = process.env.PRISM_OUT_DIR
  ? resolve(process.env.PRISM_OUT_DIR)
  : resolve(here, "dist");

export default defineConfig({
  plugins: [react()],
  // root 固定为 apps/web：桌面端复用本配置时，入口 index.html 仍在 apps/web 下。
  root: here,
  // 相对路径，保证 Electron file:// 与 Capacitor capacitor:// 下都能正确加载
  base: "./",
  build: {
    outDir,
    emptyOutDir: true,
    target: "es2020",
    chunkSizeWarningLimit: 1200,
  },
  server: {
    port: 5173,
    host: "127.0.0.1",
  },
});
