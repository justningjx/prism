import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "fun.prism.app",
  appName: "棱镜 Prism",
  webDir: "dist",
  android: {
    // 使用 https scheme 承载本地资源，规避 file:// 的跨域限制
    allowMixedContent: false,
  },
  plugins: {
    Keyboard: {
      resize: "native",
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#08090d",
    },
  },
};

export default config;
