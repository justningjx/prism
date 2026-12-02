import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

/**
 * Web UI 构建配置。
 *
 * 四端共用这一份配置，靠 PRISM_OUT_DIR 切换输出位置：
 *  - 默认：apps/web/dist        （浏览器 / Capacitor / 鸿蒙）
 *  - PRISM_OUT_DIR=../desktop/renderer：Electron（electron-builder 从那里打进 asar）
 */
const outDir = process.env.PRISM_OUT_DIR
  ? resolve(here, process.env.PRISM_OUT_DIR)
  : resolve(here, "dist");

export default defineConfig({
  plugins: [react()],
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
