#!/usr/bin/env node
/**
 * 重写官网的下载区。
 *
 * 目标：
 *  1. 每个平台、每个架构都是独立的直链按钮 —— 点一下就开始下载，
 *     不跳转到 GitHub Releases 页面再让用户自己找。
 *  2. 官网只呈现最新版。历史版本仍留在 GitHub 上，但官网不列。
 *
 * 按钮的 href 由 main.js 在运行时用 GitHub API 填上真实资产地址；
 * 没有 API 时回退到 tag 对应的 releases 页面（tag 由构建时注入）。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = path.join(root, "website/index.html");

const ICONS = {
  windows: `<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M3 5.5 10.5 4.4v7.1H3V5.5Zm8.5-1.3L21 3v8.5h-9.5V4.2ZM3 12.5h7.5v7.1L3 18.5v-6Zm8.5 0H21V21l-9.5-1.2v-7.3Z"/></svg>`,
  macos: `<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M16.4 12.7c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.1-.8-1.6 0-3.1.9-3.9 2.4-1.7 2.9-.4 7.2 1.2 9.5.8 1.2 1.7 2.4 3 2.4 1.2 0 1.6-.8 3.1-.8 1.4 0 1.9.8 3.1.7 1.3 0 2.1-1.2 2.8-2.3.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.4-.9-2.4-3.7ZM14 5.4c.6-.8 1.1-1.9 1-3-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.9 1 .1 2-.5 2.7-1.3Z"/></svg>`,
  linux: `<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M12 2c-2.2 0-3.6 1.9-3.6 4.5 0 1.9.5 3.2.2 4.3-.5 1.5-1.7 2.5-2.7 3.7-1.1 1.3-1.9 2.8-1.9 4.3 0 .8.3 1.4.8 1.8.3.2.5.1.6-.2.2-.5.5-1 .9-1.3.4-.3.7-.2.9.1.3.4.7.7 1.4.9 1 .3 2.2.4 3.4.4 1.3 0 2.5-.1 3.5-.4.7-.2 1.1-.5 1.4-.9.2-.3.5-.4.9-.1.4.3.7.8.9 1.3.1.3.3.4.6.2.5-.4.8-1 .8-1.8 0-1.5-.8-3-1.9-4.3-1-1.2-2.2-2.2-2.7-3.7-.3-1.1.2-2.4.2-4.3C15.6 3.9 14.2 2 12 2Zm-1.6 8.1c.5 0 .9.4.9.9s-.4.9-.9.9-.9-.4-.9-.9.4-.9.9-.9Zm3.2 0c.5 0 .9.4.9.9s-.4.9-.9.9-.9-.4-.9-.9.4-.9.9-.9Z"/></svg>`,
  android: `<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M17.1 8.4c-.2-.5-.5-1-.9-1.3-.4-.4-.9-.6-1.4-.7-.5-.1-1.1-.1-1.7 0-.4 0-.9-.1-1.4-.1H6.3c-.5 0-1 .1-1.4.1-.6 0-1.2.1-1.7 0-.5.1-1 .3-1.4.7-.4.3-.7.8-.9 1.3-.3.6-.4 1.3-.4 2 0 .5 0 .9.1 1.3.1.7.3 1.3.5 1.9.2.5.4.9.7 1.3.3.4.4 1 .6 1.4.1.3.3.4.5.3h.3l.2-1.4c.1-.5.2-1 .4-1.4.1-.3.3-.5.5-.5h4.7c.2 0 .4.2.5.5.2.4.3.9.4 1.4l.2 1.4h.3c.2.1.4 0 .5-.3.2-.4.5-1 .6-1.4.2-.6.4-1.2.5-1.9.1-.4.1-.8.1-1.3 0-.7-.1-1.4-.4-2ZM8 12.9c-.4 0-.7-.4-.7-.8s.3-.8.7-.8.7.4.7.8-.3.8-.7.8Zm8 0c-.4 0-.7-.4-.7-.8s.3-.8.7-.8.7.4.7.8-.3.8-.7.8Z"/></svg>`,
  harmony: `<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M12 2.5c5.2 0 9.5 4.3 9.5 9.5s-4.3 9.5-9.5 9.5S2.5 17.2 2.5 12 6.8 2.5 12 2.5Zm0 2.2A7.3 7.3 0 0 0 4.7 12c0 4 3.3 7.3 7.3 7.3s7.3-3.3 7.3-7.3S16 4.7 12 4.7Zm0 2.3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z"/></svg>`,
};

/**
 * 平台定义。
 *
 * variants 里每一项对应一个架构变体，`match` 用来从 Release 资产名里挑出
 * 对应的那个文件。多个变体时，卡片会列出多个按钮。
 */
const PLATFORMS = [
  {
    id: "windows",
    name: "Windows",
    desc: "NSIS 安装包",
    variants: [{ label: "x64", exts: [".exe"], match: /windows.*x64/i }],
  },
  {
    id: "macos",
    name: "macOS",
    desc: "DMG 磁盘镜像",
    variants: [
      { label: "Apple Silicon", exts: [".dmg"], match: /macos.*arm64/i },
      { label: "Intel", exts: [".dmg"], match: /macos.*x64/i },
    ],
  },
  {
    id: "linux",
    name: "Linux",
    desc: "AppImage 免安装 · deb 安装包",
    variants: [
      // electron-builder 对 x64 架构产出的文件名是 x86_64，不是 x64 ——
      // 正则要同时认这两种写法。
      { label: "AppImage x64", exts: [".AppImage"], match: /linux.*(x86_64|x64).*appimage/i },
      { label: "AppImage arm64", exts: [".AppImage"], match: /linux.*arm64.*appimage/i },
      { label: "deb x64", exts: [".deb"], match: /linux.*(amd64|x64).*\.deb/i },
      { label: "deb arm64", exts: [".deb"], match: /linux.*arm64.*\.deb/i },
    ],
  },
  {
    id: "android",
    name: "Android",
    desc: "APK 安装包",
    variants: [{ label: "通用", slug: "universal", exts: [".apk"], match: /android.*\.apk/i }],
  },
  {
    id: "harmony",
    name: "HarmonyOS",
    desc: "HAP 安装包 · 未签名",
    variants: [{ label: "API 24+", slug: "api24", exts: [".hap"], match: /harmonyos.*\.hap/i }],
  },
];

function renderPlatform(p) {
  const buttons = p.variants
    .map((v) => {
      // 标签可能是中文（"通用"、"API 24+"），slug 要能转成合法 id
      const slug =
        v.slug ||
        v.label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") ||
        "default";
      return `            <a class="dl-variant" id="dl-${p.id}-${slug}"
        href="#"
        data-ext="${v.exts.join(",")}"
        data-match="${v.match.source}"
        data-label="${v.label}"
      >
                <span class="dl-variant-label">${v.label}</span>
                <span class="dl-variant-file" data-file-for="${v.label}">—</span>
                <span class="dl-variant-size" data-size-for="${v.label}"></span>
                <span class="dl-variant-arrow">↓</span>
              </a>`;
    })
    .join("\n");

  return `      <div class="dl" id="dl-${p.id}">
        <div class="dl-icon">
          ${ICONS[p.id]}
        </div>
        <div class="dl-body">
          <h3>${p.name}</h3>
          <p>${p.desc}</p>
          <div class="dl-variants">
${buttons}
          </div>
        </div>
      </div>`;
}

const section = `  <!-- ================= 下载 ================= -->
  <section class="download" id="download">
    <p class="kicker">下载</p>
    <h2>最新版安装包，直接下载</h2>
    <p class="sub">
      当前版本 <strong data-version>0.1.0</strong>
      · 每个平台、每个架构都是独立链接，点一下直接开始下载
      · 历史版本见 <a href="https://github.com/justningjx/prism/releases" target="_blank" rel="noopener">Releases</a>
    </p>

    <div class="dl-grid">
${PLATFORMS.map(renderPlatform).join("\n")}
    </div>

    <p class="dl-foot-note">
      macOS 未做公证，首次打开若提示「无法验证开发者」，
      在「系统设置 → 隐私与安全性」中点「仍要打开」即可。
      HarmonyOS 包未签名，需开启开发者模式后用 <code>hdc install</code> 安装。
    </p>
  </section>

`;

let html = fs.readFileSync(htmlPath, "utf-8");
const start = html.indexOf("  <!-- ================= 下载 ================= -->");
// 下载区后面紧跟的是「架构」区块
const end = html.indexOf("  <!-- ================= 架构");

if (start < 0 || end < 0 || end < start) {
  console.error("找不到下载区的边界标记，HTML 结构可能变了。");
  process.exit(1);
}

html = html.slice(0, start) + section + html.slice(end);
fs.writeFileSync(htmlPath, html, "utf-8");
console.log(
  `✓ 下载区已重写：${PLATFORMS.length} 个平台，` +
    `${PLATFORMS.reduce((n, p) => n + p.variants.length, 0)} 个下载变体`,
);
