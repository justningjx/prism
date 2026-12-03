#!/usr/bin/env node
/**
 * 从 provider 注册表生成官网的模型清单。
 *
 * 官网的厂商列表与 packages/core 的注册表必须一致，
 * 否则用户会在官网看到注册表里没有的厂商、或反之。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// 直接解析生成好的注册表文件，避免引入 TS 编译步骤
const generated = fs.readFileSync(
  path.join(root, "packages/core/src/data/providers.generated.ts"),
  "utf-8",
);

const providers = [];
const blockRe = /\{\s*id: "([^"]+)",\s*name: "([^"]+)",\s*region: "([^"]+)",\s*baseUrl: "([^"]*)",\s*env: \[([^\]]*)\],\s*note: "([^"]*)",\s*dialect: "([^"]+)",\s*models: \[([\s\S]*?)\n    \],/g;

let m;
while ((m = blockRe.exec(generated)) !== null) {
  const [, id, name, region, baseUrl, envRaw, note, dialect, modelsRaw] = m;
  const modelCount = (modelsRaw.match(/\{\s*id:/g) || []).length;
  providers.push({
    id,
    name,
    region,
    baseUrl,
    env: envRaw
      .split(",")
      .map((s) => s.trim().replace(/^"|"$/g, ""))
      .filter(Boolean),
    note,
    dialect,
    modelCount,
  });
}

const REGION_LABEL = { global: "海外", cn: "国产", local: "本地" };

function render(list) {
  return list
    .map(
      (p) =>
        `    ["${p.name}", "${p.note || p.modelCount + " 个模型"}"],`,
    )
    .join("\n");
}

const grouped = {
  global: providers.filter((p) => p.region === "global"),
  cn: providers.filter((p) => p.region === "cn"),
  local: providers.filter((p) => p.region === "local"),
};

const out = `/**
 * 自动生成 —— 请勿手动编辑。
 * 由 scripts/generate-website-models.mjs 从 packages/core 的 provider 注册表生成。
 */

export const REGION_LABEL = ${JSON.stringify(REGION_LABEL)};

/** 全部厂商 */
export const ALL_PROVIDERS = ${JSON.stringify(
  providers.map((p) => ({ id: p.id, name: p.name, region: p.region, note: p.note, models: p.modelCount })),
  null,
  2,
)};

/** 海外厂商：name + 说明 */
export const GLOBAL_PROVIDERS = [
${render(grouped.global)}
];

/** 国内厂商：name + 说明 */
export const CN_PROVIDERS = [
${render(grouped.cn)}
];

/** 本地 / 自建厂商 */
export const LOCAL_PROVIDERS = [
${render(grouped.local)}
];

export const STATS = {
  providers: ${providers.length},
  models: ${providers.reduce((s, p) => s + p.modelCount, 0)},
  global: ${grouped.global.length},
  cn: ${grouped.cn.length},
  local: ${grouped.local.length},
};
`;

const target = path.join(root, "website/assets/providers.js");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, out, "utf-8");

/**
 * 同步 index.html 里 data-stat 占位符的初始值，以及正文里硬写的数字。
 *
 * 这些数字在 JS 执行前就会显示（首屏），所以必须与 STATS 一致，
 * 否则会出现「先显示 23 家海外，JS 跑完变成 24 家」的跳变。
 * 手写数字必然会和注册表漂移，所以这里一并生成。
 *
 * meta description / og:description 里的数字尤其重要 —— 搜索引擎
 * 抓不到 JS 运行时替换的内容，只能读到 HTML 里写死的值。
 */
const stats = {
  providers: providers.length,
  models: providers.reduce((s, p) => s + p.modelCount, 0),
  global: grouped.global.length,
  cn: grouped.cn.length,
  local: grouped.local.length,
};

const htmlPath = path.join(root, "website/index.html");
if (fs.existsSync(htmlPath)) {
  let html = fs.readFileSync(htmlPath, "utf-8");
  let changed = 0;

  // 1. data-stat 占位符的初始值
  for (const [key, value] of Object.entries(stats)) {
    const re = new RegExp(`(data-stat="${key}"[^>]*>)([^<]*)(<)`);
    if (!re.test(html)) continue;
    const before = html;
    html = html.replace(re, `$1${value}$3`);
    if (html !== before) changed++;
  }

  // 2. 正文里写死的「N 家厂商」「N 个模型」
  //
  // 只同步精确表述（「48 家厂商」「1771 个模型」）。
  // 「1700+ 个模型」这类带 + 的营销表述刻意保留 —— 它本就是约数，
  // 而且跟着注册表微调会让文案读起来很奇怪。
  const textPatterns = [
    { re: /\b\d+\s*家厂商\b/g, to: () => `${stats.providers} 家厂商` },
    { re: /\b\d+\s*个模型\b/g, to: () => `${stats.models} 个模型` },
  ];
  for (const { re, to } of textPatterns) {
    const before = html;
    html = html.replace(re, to);
    if (html !== before) changed++;
  }

  if (changed > 0) {
    fs.writeFileSync(htmlPath, html, "utf-8");
    console.log(`已同步 website/index.html（${changed} 处）`);
  }
}

console.log(
  `已生成 website/assets/providers.js：${providers.length} 家厂商 / ` +
    `${providers.reduce((s, p) => s + p.modelCount, 0)} 个模型`,
);
