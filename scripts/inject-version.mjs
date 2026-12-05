#!/usr/bin/env node
/**
 * 把官网里的版本占位符替换成真实版本号。
 *
 * 为什么需要它：官网显示的版本号原本靠浏览器运行时调 GitHub API 替换
 * （`data-version` 占位符）。但访客的浏览器可能遇到限流、跨域失败，
 * 或者页面加载时 API 还没返回 —— 那段时间里用户看到的是写死的旧版本号。
 *
 * 版本号是构建期就能确定的事实，不该依赖运行时。
 *
 * 用法：node scripts/inject-version.mjs <version>
 *   也可以设环境变量 PRISM_VERSION
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const version =
  process.argv[2] || process.env.PRISM_VERSION || "";

if (!version) {
  console.error("用法：node scripts/inject-version.mjs <version>");
  process.exit(1);
}

const clean = version.replace(/^v/, "");

/** 官网与 docs 各有一份 HTML，都要替换。 */
const targets = [
  path.join(root, "website/index.html"),
  path.join(root, "docs/index.html"),
];

let changed = 0;
for (const file of targets) {
  if (!fs.existsSync(file)) continue;
  const before = fs.readFileSync(file, "utf-8");
  // data-version 的内容替换成真实版本号
  const after = before.replace(
    /(<strong[^>]*\sdata-version[^>]*>)[^<]*(<\/strong>)/g,
    `$1${clean}$2`,
  );
  if (after !== before) {
    fs.writeFileSync(file, after, "utf-8");
    changed++;
    console.log(`  ✓ ${path.relative(root, file)} → ${clean}`);
  } else {
    console.log(`  · ${path.relative(root, file)} 无需改动`);
  }
}

console.log(`版本号已注入：${clean}（${changed} 个文件）`);
