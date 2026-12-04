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

const REPO = "justningjx/prism";
const API = `https://api.github.com/repos/${REPO}/releases/latest`;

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

const PLATFORM_RULES = [
  { id: "dl-windows", exts: [".exe"] },
  { id: "dl-macos", exts: [".dmg"] },
  { id: "dl-android", exts: [".apk"] },
  { id: "dl-harmony", exts: [".hap"] },
];

function formatSize(bytes) {
  if (!bytes) return "";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`;
}

fetch(API, { headers: { Accept: "application/vnd.github+json" } })
  .then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  })
  .then((rel) => {
    const assets = rel.assets || [];

    PLATFORM_RULES.forEach((rule) => {
      const match = assets.filter((a) =>
        rule.exts.some((ext) => a.name.toLowerCase().endsWith(ext)),
      );
      if (!match.length) return;

      // 同平台多架构时优先 arm64，其次 x64/Windows，最后取第一个
      const chosen =
        match.find((a) => /arm64|aarch64/i.test(a.name) && !/x64|win/i.test(a.name)) ||
        match.find((a) => /x64|win/i.test(a.name)) ||
        match[0];

      const card = document.getElementById(rule.id);
      if (card) {
        card.href = chosen.browser_download_url;
        card.setAttribute("download", chosen.name);
      }
      const label = document.getElementById(`${rule.id}-file`);
      if (label) {
        label.textContent = chosen.name;
        label.title = `${chosen.name} (${formatSize(chosen.size)})`;
      }
    });

    document.querySelectorAll("[data-version]").forEach((el) => {
      el.textContent = (rel.tag_name || "v0.1.0").replace(/^v/, "");
    });
  })
  .catch((err) => {
    console.warn("未能读取最新 Release：", err);
  });
