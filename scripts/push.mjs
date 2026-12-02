#!/usr/bin/env node
/**
 * 通过 GitHub REST API 推送代码。
 *
 * 沙箱里 isomorphic-git 的 fs 适配层与本机文件系统不兼容（add 报 NotFoundError），
 * 因此改走 GitHub 的 Git Data API：create blob → create tree → create commit → update ref。
 * 全程纯 HTTP，不需要本地 git 二进制。
 *
 * 用法：node scripts/push.mjs <repo> [branch]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const REPO = process.argv[2] ?? "prism";
const BRANCH = process.argv[3] ?? "main";
const OWNER = "justningjx";
const TOKEN = process.env.GITHUB_TOKEN;

if (!TOKEN) {
  console.error("缺少 GITHUB_TOKEN 环境变量");
  process.exit(1);
}

const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
const HEADERS = {
  Authorization: `Bearer ${TOKEN}`,
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "prism-push",
};

/** 带重试的 API 调用：GitHub 偶尔会瞬断，尤其是并发上传 blob 时。 */
async function api(pathname, method = "GET", body, attempt = 1) {
  const maxAttempts = 5;
  try {
    const res = await fetch(`${API}${pathname}`, {
      method,
      headers: { ...HEADERS, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    if (!res.ok) {
      throw new Error(`${method} ${pathname} → ${res.status}: ${JSON.stringify(json).slice(0, 400)}`);
    }
    return json;
  } catch (err) {
    // 4xx（除 429）是请求本身的问题，重试没有意义
    const status = Number(String(err.message).match(/→ (\d{3})/)?.[1] ?? 0);
    if (attempt >= maxAttempts || (status >= 400 && status < 500 && status !== 429)) {
      throw err;
    }
    const wait = 800 * attempt + Math.floor(Math.random() * 600);
    console.warn(`  ! 第 ${attempt} 次失败（${String(err.message).slice(0, 120)}），${wait}ms 后重试`);
    await new Promise((r) => setTimeout(r, wait));
    return api(pathname, method, body, attempt + 1);
  }
}

const IGNORED_DIRS = new Set([
  "node_modules", "dist", "release", ".git", "build",
  ".gradle", "oh_modules", ".hvigor", ".idea", "public",
]);
const IGNORED_FILES = new Set([
  ".models.dev.cache.json",
  "local.properties",
  "package-lock.json.bak",
]);

async function collect() {
  const files = [];
  async function walk(dirPath, prefix = "") {
    const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (IGNORED_DIRS.has(entry.name)) continue;
      if (IGNORED_FILES.has(entry.name)) continue;
      if (entry.name.endsWith(".jks") || entry.name.endsWith(".keystore")) continue;
      if (entry.name.endsWith(".p12") || entry.name.endsWith(".p7b")) continue;
      const full = path.join(dirPath, entry.name);
      if (entry.isDirectory()) await walk(full, rel);
      else if (entry.isFile()) files.push(rel);
    }
  }
  await walk(ROOT);
  return files;
}

async function main() {
  const files = await collect();
  console.log(`→ ${files.length} 个文件待上传`);

  // 1. 创建 blob（分批上传，批间串行以降低瞬断概率）
  const blobs = new Map();
  const BATCH = 8;
  for (let i = 0; i < files.length; i += BATCH) {
    const batch = files.slice(i, i + BATCH);
    const results = await Promise.all(
      batch.map(async (rel) => {
        const buf = await fs.promises.readFile(path.join(ROOT, rel));
        const blob = await api("/git/blobs", "POST", {
          content: buf.toString("base64"),
          encoding: "base64",
        });
        return [rel, blob.sha];
      }),
    );
    for (const [rel, sha] of results) blobs.set(rel, sha);
    process.stdout.write(`\r  blob ${blobs.size}/${files.length}`);
  }
  console.log(`\n  ✓ ${blobs.size} 个 blob`);

  // 2. 创建 tree
  const treeEntries = [...blobs.entries()].map(([rel, sha]) => ({
    path: rel,
    mode: "100644",
    type: "blob",
    sha,
  }));
  // 二进制资源按 100644 即可，GitHub 侧无特殊要求
  let tree = await api("/git/trees", "POST", { tree: treeEntries });
  console.log(`  ✓ tree ${tree.sha}`);

  // 3. 创建 commit
  const parents = [];
  try {
    const ref = await api(`/git/ref/heads/${BRANCH}`);
    parents.push(ref.object.sha);
  } catch {
    // 分支不存在，创建无父提交
  }

  const message = [
    "feat: 棱镜 Prism —— 连接全球万象模型的跨平台 AI 工作台",
    "",
    "- 48 家厂商 / 1700+ 模型的三方言适配层（OpenAI / Anthropic / Gemini）",
    "- Electron 桌面端（Windows NSIS / macOS DMG / Linux AppImage）",
    "- Capacitor Android 客户端（原生 HTTP 绕过 CORS）",
    "- ArkTS HarmonyOS 客户端（ArkWeb + JavaScriptProxy）",
    "- 蜂群运行时：多模型并行 + 自动汇总",
    "- GitHub Actions 四端构建与 Releases 自动发布",
  ].join("\n");

  const commit = await api("/git/commits", "POST", {
    message,
    tree: tree.sha,
    parents,
  });
  console.log(`  ✓ commit ${commit.sha}`);

  // 4. 更新 ref
  try {
    await api(`/git/refs/heads/${BRANCH}`, "PATCH", {
      sha: commit.sha,
      force: true,
    });
  } catch {
    await api("/git/refs", "POST", {
      ref: `refs/heads/${BRANCH}`,
      sha: commit.sha,
    });
  }
  console.log(`✓ 已推送到 ${OWNER}/${REPO}#${BRANCH}`);
}

main().catch((err) => {
  console.error("✗ 推送失败:", err.message);
  process.exit(1);
});
