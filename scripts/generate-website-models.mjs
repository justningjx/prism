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

console.log(
  `已生成 website/assets/providers.js：${providers.length} 家厂商 / ` +
    `${providers.reduce((s, p) => s + p.modelCount, 0)} 个模型`,
);
