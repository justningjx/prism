#!/usr/bin/env node
/**
 * 校验构建好的 APK 里是否含 Capacitor 必需的运行时资源。
 *
 * 为什么需要：APK 缺少 capacitor.config.json 时，Capacitor 会静默回退到
 * 加载远程地址 —— 应用能打开，但显示的是一个网页，而不是我们的界面。
 * 这种问题只有装到手机上才发现，代价太高。
 *
 * 所以在 CI 里构建完 APK 立刻校验，不通过就失败。
 *
 * 用法：node scripts/verify-apk.mjs <apk路径>
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const apkPath = process.argv[2];
if (!apkPath) {
  console.error("用法：node scripts/verify-apk.mjs <apk路径>");
  process.exit(1);
}
if (!fs.existsSync(apkPath)) {
  console.error(`APK 不存在：${apkPath}`);
  process.exit(1);
}

const buf = fs.readFileSync(apkPath);

/* ---------- 解析 zip 中央目录 ---------- */
let eocd = -1;
for (let i = buf.length - 22; i >= 0; i--) {
  if (buf.readUInt32LE(i) === 0x06054b50) {
    eocd = i;
    break;
  }
}
if (eocd < 0) {
  console.error("不是有效的 APK（找不到 zip 中央目录）");
  process.exit(1);
}

const count = buf.readUInt16LE(eocd + 10);
let off = buf.readUInt32LE(eocd + 16);
const entries = [];
for (let i = 0; i < count; i++) {
  if (buf.readUInt32LE(off) !== 0x02014b50) break;
  const nameLen = buf.readUInt16LE(off + 28);
  const extraLen = buf.readUInt16LE(off + 30);
  const commentLen = buf.readUInt16LE(off + 32);
  entries.push({
    name: buf.slice(off + 46, off + 46 + nameLen).toString("utf-8"),
    compSize: buf.readUInt32LE(off + 20),
    localOff: buf.readUInt32LE(off + 42),
    method: buf.readUInt16LE(off + 10),
  });
  off += 46 + nameLen + extraLen + commentLen;
}

function readEntry(e) {
  const lo = e.localOff;
  const nameLen = buf.readUInt16LE(lo + 26);
  const extraLen = buf.readUInt16LE(lo + 28);
  const start = lo + 30 + nameLen + extraLen;
  const raw = buf.slice(start, start + e.compSize);
  return e.method === 0 ? raw : zlib.inflateRawSync(raw);
}

const names = new Set(entries.map((e) => e.name));

/* ---------- 校验 ---------- */
let failed = 0;
const check = (name, cond, detail = "") => {
  console.log(`${cond ? "✓" : "✗"} ${name}${detail ? "  " + detail : ""}`);
  if (!cond) failed++;
};

console.log(`APK 校验：${path.basename(apkPath)}（${(buf.length / 1024 / 1024).toFixed(1)} MB，${entries.length} 个条目）`);
console.log();

// 1. Capacitor 运行时资源
check("含 capacitor.config.json", names.has("assets/capacitor.config.json"));
check("含 capacitor.plugins.json", names.has("assets/capacitor.plugins.json"));

// 2. Web 入口与静态资源
check("含 web 入口 index.html", names.has("assets/public/index.html"));
const jsAssets = [...names].filter((n) => n.startsWith("assets/public/assets/") && n.endsWith(".js"));
const cssAssets = [...names].filter((n) => n.startsWith("assets/public/assets/") && n.endsWith(".css"));
check("含 JS 资源", jsAssets.length > 0, `${jsAssets.length} 个`);
check("含 CSS 资源", cssAssets.length > 0, `${cssAssets.length} 个`);

// 3. index.html 引用的资源必须都在 APK 里 ——
//    少一个就是白屏，比「打开是网页」更难查。
const htmlEntry = entries.find((e) => e.name === "assets/public/index.html");
if (htmlEntry) {
  const html = readEntry(htmlEntry).toString("utf-8");
  const refs = [...html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map((m) => m[1]);
  const missing = refs.filter((r) => !names.has(`assets/public/${r}`));
  check(
    "index.html 引用的资源都在 APK 里",
    missing.length === 0,
    missing.length ? `缺：${missing.join(", ")}` : `${refs.length} 个引用全部就位`,
  );

  // 4. 绝对路径引用会在 Capacitor 的 https scheme 下失效
  const absolute = [...html.matchAll(/(?:src|href)="\/(?!\/)([^"]+)"/g)].map((m) => m[1]);
  check(
    "index.html 没有绝对路径引用",
    absolute.length === 0,
    absolute.length ? `有：${absolute.join(", ")}` : "",
  );
} else {
  check("能读出 index.html", false);
}

// 5. capacitor.config.json 里不能有 server.url ——
//    有的话 Capacitor 会去加载那个远程地址，表现就是「打开是个网页」。
const cfgEntry = entries.find((e) => e.name === "assets/capacitor.config.json");
if (cfgEntry) {
  const cfg = JSON.parse(readEntry(cfgEntry).toString("utf-8"));
  check("capacitor.config.json 没有 server.url", !cfg.server?.url, cfg.server?.url || "");
  check("capacitor.config.json 的 webDir 指向 public", cfg.webDir === "public", cfg.webDir || "(未设置)");
}

// 6. 插件清单里不该有指向不存在的类
const pluginsEntry = entries.find((e) => e.name === "assets/capacitor.plugins.json");
if (pluginsEntry) {
  const plugins = JSON.parse(readEntry(pluginsEntry).toString("utf-8"));
  check("capacitor.plugins.json 是非空数组", Array.isArray(plugins) && plugins.length > 0, `${plugins?.length ?? 0} 个插件`);
  check(
    "包含 CapacitorHttp（发 API 靠它）",
    Array.isArray(plugins) &&
      plugins.some((p) => p.classpath?.includes("CapacitorHttp")),
  );
  check(
    "包含 Preferences（存设置靠它）",
    Array.isArray(plugins) &&
      plugins.some((p) => p.classpath?.includes("Preferences")),
  );
}

// 7. Capacitor 的 JS 桥 ——
//    注意：Capacitor 6 的 Android 端是纯 Java 实现（CapacitorHttp 走
//    HttpURLConnection），不需要 lib/*.so 原生库。
//    真正必需的是 assets/native-bridge.js —— WebView 里的 JS 靠它调原生。
check(
  "含 native-bridge.js（WebView 调原生的桥）",
  names.has("assets/native-bridge.js"),
);

// 8. 签名
check("已签名（META-INF/*.RSA 或 *.SF）", [...names].some((n) => /^META-INF\/.*\.(RSA|SF|EC)$/.test(n)));

console.log();
if (failed === 0) {
  console.log("APK 校验通过");
} else {
  console.error(`APK 校验失败：${failed} 项未通过`);
  process.exit(1);
}
