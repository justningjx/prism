const { defineConfig } = "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

/**
 * 桌面端专用的 Web 构建配置。
 *
 * 与移动端构建的唯一差别是输出目录：桌面端要落到 apps/desktop/renderer，
 * electron-builder 从那里把界面打进 asar。
 */
export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    outDir: resolve(__dirname, "../renderer"),
    emptyOutDir: true,
    target: "chrome120",
    chunkSizeWarningLimit: 1200,
  },
});
