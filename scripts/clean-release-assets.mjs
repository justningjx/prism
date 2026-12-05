#!/usr/bin/env node
/**
 * 清理某个 tag 已有的 Release 资产。
 *
 * 为什么需要它：softprops/action-gh-release 对**已存在的 tag 是追加而不是替换**。
 * 而 publish job 用了 `if: always()` —— 就算某个平台的构建失败了，
 * publish 照样会跑并创建 Release，把当时收集到的（可能来自旧运行的）资产传上去。
 *
 * 结果就是：新 Release 里混着旧版本的文件。
 * 实际踩到过：v0.3.0 里出现了 Prism-0.1.0-macOS-arm64.dmg。
 *
 * 用法：GH_TOKEN=xxx node scripts/clean-release-assets.mjs v0.3.0
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const REPO = "justningjx/prism";
const API = `https://api.github.com/repos/${REPO}`;

const token =
  process.env.GH_TOKEN || process.env.GITHUB_TOKEN || "";
const tag = process.argv[2] || process.env.TAG || "";

if (!token) {
  console.error("缺少 GH_TOKEN 环境变量");
  process.exit(1);
}
if (!tag) {
  console.error("用法：node scripts/clean-release-assets.mjs <tag>");
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
  "User-Agent": "prism-release-script",
};

async function api(pathname, init = {}) {
  const res = await fetch(`${API}${pathname}`, {
    ...init,
    headers: { ...headers, ...(init.headers || {}) },
  });
  return res;
}

// 1. 找到该 tag 的 Release
const relRes = await api(`/releases/tags/${encodeURIComponent(tag)}`);
if (relRes.status === 404) {
  console.log(`tag ${tag} 尚无 Release，无需清理`);
  process.exit(0);
}
if (!relRes.ok) {
  console.error(`查询 Release 失败：HTTP ${relRes.status}`);
  process.exit(1);
}
const release = await relRes.json();
console.log(`已存在 Release（id=${release.id}），清理其资产`);

// 2. 列出并删除所有资产
const assetsRes = await api(`/releases/${release.id}/assets?per_page=100`);
if (!assetsRes.ok) {
  console.error(`查询资产失败：HTTP ${assetsRes.status}`);
  process.exit(1);
}
const assets = await assetsRes.json();

if (!Array.isArray(assets) || assets.length === 0) {
  console.log("没有资产需要清理");
  process.exit(0);
}

for (const a of assets) {
  const del = await api(`/releases/assets/${a.id}`, { method: "DELETE" });
  const ok = del.status === 204 || del.ok;
  console.log(`  ${ok ? "✓ 已删除" : "✗ 删除失败"} ${a.name}`);
  if (!ok) {
    console.error(`    HTTP ${del.status}`);
  }
}

// 3. 兜底：确认已清空
const check = await api(`/releases/${release.id}/assets?per_page=100`);
const left = await check.json();
if (Array.isArray(left) && left.length > 0) {
  console.error(`仍有 ${left.length} 个资产残留`);
  process.exit(1);
}
console.log("清理完成");
