#!/usr/bin/env node
/**
 * 生成 Android APK 需要的 Capacitor 运行时资源。
 *
 * 为什么需要它：`npx cap sync` 会生成这两个文件，但完整跑一遍
 * 需要完整的 Android 工程环境（Gradle、SDK、cap add 过的原生工程）。
 * CI 里我们已经有工程了，只缺这两个文件 —— 而缺了它们的症状非常隐蔽：
 *
 *   - 缺 capacitor.config.json
 *     → Capacitor 报 "Unable to load capacitor.config.json"，
 *       然后回退到默认地址 https://localhost —— **应用打开就是个网页**
 *   - 缺 capacitor.plugins.json
 *     → PluginManager 抛 "Could not load capacitor.plugins.json"，
 *       CapacitorHttp / Preferences / StatusBar 全部无法注册，
 *       于是连 API 都发不出去
 *
 * 所以这里直接生成，不依赖 cap sync。
 *
 * 用法：node scripts/generate-capacitor-assets.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const assetsDir = path.join(
  root,
  "apps/mobile/android/app/src/main/assets",
);

/**
 * capacitor.config.json —— 与 apps/mobile/capacitor.config.ts 保持一致。
 *
 * webDir 必须是 "public"：Capacitor 把 webDir 指向的目录拷到 assets 下，
 * 我们把 web 产物放在 assets/public，所以这里写 public。
 *
 * server.url 不要设置 —— 一旦设置，Capacitor 会去加载那个远程地址，
 * 而不是本地资源，那就正好变成「打开是个网页」。
 */
const config = {
  appId: "fun.prism.app",
  appName: "棱镜 Prism",
  webDir: "public",
  android: {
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

/**
 * capacitor.plugins.json —— 需要在运行时注册的插件清单。
 *
 * 每一项的 classpath 必须指向实际存在的类：
 *   - CapacitorHttp  在 @capacitor/android 内置
 *   - Keyboard / Preferences / StatusBar 来自各自的 @capacitor/* 包
 *
 * 这些类由 Gradle 从 node_modules 编译进来，路径以包名 + 类名给出。
 */
const plugins = [
  {
    pkg: "capacitor-android",
    classpath: "com.getcapacitor.plugin.CapacitorHttp",
  },
  {
    pkg: "capacitor-android",
    classpath: "com.getcapacitor.plugin.CapacitorCookies",
  },
  {
    pkg: "capacitor-android",
    classpath: "com.getcapacitor.plugin.WebView",
  },
];

// @capacitor/keyboard
const keyboardPlugin = {
  pkg: "capacitor-keyboard",
  classpath: "com.capacitorjs.plugins.keyboard.KeyboardPlugin",
};
// @capacitor/preferences
const preferencesPlugin = {
  pkg: "capacitor-preferences",
  classpath: "com.capacitorjs.plugins.preferences.PreferencesPlugin",
};
// @capacitor/status-bar
const statusBarPlugin = {
  pkg: "capacitor-status-bar",
  classpath: "com.capacitorjs.plugins.statusbar.StatusBarPlugin",
};

/**
 * 检查 classpath 指向的类是否真的存在。
 *
 * 拼错类名的话，PluginManager 会在运行时抛 ClassNotFoundException，
 * 表现为「插件静默失效」—— 很难查。这里在构建期就拦下来。
 */
function classExists(classpath) {
  const parts = classpath.split(".");
  const className = parts.pop();
  const pkgPath = parts.join("/");

  // 候选源码根：
  //   capacitor-android 的源码在 @capacitor/android/capacitor/src/main/java
  //   各插件包的源码在     @capacitor/<pkg>/android/src/main/java
  const roots = [
    path.join(root, "node_modules/@capacitor/android/capacitor/src/main/java"),
  ];
  const capDir = path.join(root, "node_modules/@capacitor");
  if (fs.existsSync(capDir)) {
    for (const dir of fs.readdirSync(capDir)) {
      roots.push(path.join(capDir, dir, "android/src/main/java"));
    }
  }

  for (const r of roots) {
    const p = path.join(r, pkgPath, `${className}.java`);
    if (fs.existsSync(p)) return true;
  }
  return false;
}

const allPlugins = [
  ...plugins,
  keyboardPlugin,
  preferencesPlugin,
  statusBarPlugin,
];

const missing = allPlugins.filter((p) => !classExists(p.classpath));
if (missing.length > 0) {
  console.error("以下插件类在 node_modules 里找不到对应源码：");
  for (const p of missing) {
    console.error(`  - ${p.classpath}`);
  }
  console.error("\n请确认已安装对应插件：@capacitor/keyboard @capacitor/preferences @capacitor/status-bar");
  process.exit(1);
}

fs.mkdirSync(assetsDir, { recursive: true });

const configPath = path.join(assetsDir, "capacitor.config.json");
fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf-8");
console.log(`✓ 已生成 ${path.relative(root, configPath)}`);

const pluginsPath = path.join(assetsDir, "capacitor.plugins.json");
fs.writeFileSync(pluginsPath, JSON.stringify(allPlugins, null, 2), "utf-8");
console.log(`✓ 已生成 ${path.relative(root, pluginsPath)}（${allPlugins.length} 个插件）`);

// 校验：web 资源必须在
const publicDir = path.join(assetsDir, "public");
if (!fs.existsSync(path.join(publicDir, "index.html"))) {
  console.error(
    `\n错误：${path.relative(root, path.join(publicDir, "index.html"))} 不存在。\n` +
      "Capacitor 会因此回退到远程地址，应用打开就变成一个网页。\n" +
      "请先运行 scripts/prepare-android.sh 同步 web 产物。",
  );
  process.exit(1);
}
console.log("✓ web 资源已就位（assets/public/index.html）");
