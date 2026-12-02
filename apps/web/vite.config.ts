import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // 相对路径，保证 Electron file:// 与 Capacitor capacitor:// 下都能正确加载
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2020",
    chunkSizeWarningLimit: 1200,
  },
  server: {
    port: 5173,
    host: "127.0.0.1",
  },
});
