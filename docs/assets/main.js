/**
 * 官网脚本。
 *
 * 1. 从 GitHub Releases API 读取最新版本的真实资产名，
 *    把下载按钮的链接与文件名更新成实际产物（不存在则回退到 releases 页）。
 * 2. 渲染厂商清单 —— 数据来自自动生成的 providers.js，
 *    与 packages/core 的 provider 注册表保持一致。
 */
import {
  GLOBAL_PROVIDERS,
  CN_PROVIDERS,
  LOCAL_PROVIDERS,
  STATS,
} from "./providers.js";
import { initGalaxy } from "./galaxy.js";

const REPO = "justningjx/prism";

/* ---------- 厂商清单 ---------- */

/**
 * 渲染厂商清单。
 *
 * 每项是 [名称, 说明, 徽章]：
 *   徽章「零成本 · 免密钥」—— 本地推理，不需要任何密钥
 *   徽章「有免费模型」—— 上游提供免费模型，用它的密钥调用不花钱
 * 让访客一眼看到最省事的上手路径。
 */
function renderList(elId, items) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.innerHTML = items
    .map(([name, note, badge]) => {
      const tag = badge
        ? `<span class="fb ${badge === "零成本 · 免密钥" ? "free" : "trial"}">${escapeHtml(badge)}</span>`
        : "";
      return `<li><span>${escapeHtml(name)}${tag}</span><span class="mc">${escapeHtml(note)}</span></li>`;
    })
    .join("");
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

renderList("global-models", GLOBAL_PROVIDERS);
renderList("cn-models", CN_PROVIDERS);
renderList("local-models", LOCAL_PROVIDERS);

// 统计数字
document.querySelectorAll("[data-stat]").forEach((el) => {
  const key = el.getAttribute("data-stat");
  if (key in STATS) el.textContent = STATS[key];
});

/* ---------- 读取最新 Release 资产 ---------- */

/**
 * 下载区不写死平台规则，而是从 DOM 上每个 `.dl-variant` 的
 * `data-ext` / `data-match` 读取条件 ——
 * HTML 里加一个架构变体，这里不用改。
 */
function formatSize(bytes) {
  if (!bytes) return "";
  const mb = bytes / 1024 / 1024;
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`;
}

/**
 * 只取「最新正式版」。
 *
 * GitHub 的 /releases/latest 会跳过预发布与草稿，但万一仓库里
 * 最新的是预发布，它会返回一个更旧的正式版。直接拉列表自己挑更稳：
 * 按发布时间倒序，取第一个非草稿、非预发布的。
 */
async function fetchLatestRelease() {
  const headers = { Accept: "application/vnd.github+json" };
  const res = await fetch(
    `https://api.github.com/repos/${REPO}/releases?per_page=10`,
    { headers },
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const list = await res.json();
  const latest = (Array.isArray(list) ? list : [])
    .filter((r) => !r.draft && !r.prerelease)
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))[0];
  if (!latest) throw new Error("没有找到正式发布的 Release");
  return latest;
}

/**
 * 给每个下载变体填上真实地址。
 *
 * 匹配顺序：先按 data-match 的正则筛，再按 data-ext 的扩展名筛 ——
 * 两者都要满足，避免 macOS-x64.dmg 之类的名字互相串台。
 */
function fillDownloadLinks(rel) {
  const assets = rel.assets || [];
  const tag = rel.tag_name || "v0.1.0";

  document.querySelectorAll(".dl-variant").forEach((el) => {
    const exts = (el.dataset.ext || "").split(",").filter(Boolean);
    const matchRe = el.dataset.match ? new RegExp(el.dataset.match, "i") : null;
    const label = el.dataset.label || "";

    const found = assets.find((a) => {
      const lower = a.name.toLowerCase();
      const extOk = exts.some((ext) => lower.endsWith(ext.toLowerCase()));
      const nameOk = !matchRe || matchRe.test(a.name);
      return extOk && nameOk;
    });

    if (!found) {
      // 这个架构暂时没有产物 —— 禁用按钮而不是给一个会 404 的链接
      el.classList.add("missing");
      el.removeAttribute("href");
      el.setAttribute("aria-disabled", "true");
      const file = el.querySelector("[data-file-for]");
      if (file) file.textContent = "暂未提供";
      return;
    }

    el.classList.remove("missing");
    el.href = found.browser_download_url;
    el.setAttribute("download", found.name);
    el.removeAttribute("aria-disabled");

    const file = el.querySelector("[data-file-for]");
    if (file) {
      file.textContent = found.name;
      file.title = found.name;
    }
    const size = el.querySelector("[data-size-for]");
    if (size) size.textContent = formatSize(found.size);
  });

  document.querySelectorAll("[data-version]").forEach((el) => {
    el.textContent = tag.replace(/^v/, "");
  });

  // 历史版本的入口指向具体 tag，而不是 releases 首页
  document.querySelectorAll("[data-releases-link]").forEach((el) => {
    el.href = `https://github.com/${REPO}/releases/tag/${tag}`;
  });
}

fetchLatestRelease()
  .then(fillDownloadLinks)
  .catch((err) => {
    console.warn("未能读取最新 Release：", err);
    // API 不可用时（限流、网络问题）不能让按钮变成死链 ——
    // 退回到 releases 页面，用户至少还能自己找到文件。
    document.querySelectorAll(".dl-variant").forEach((el) => {
      if (!el.getAttribute("href") || el.getAttribute("href") === "#") {
        el.href = `https://github.com/${REPO}/releases`;
        el.classList.add("fallback");
      }
    });
  });

/* ---------- 动态银河系背景 ---------- */
initGalaxy();
