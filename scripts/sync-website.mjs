#!/usr/bin/env node
/**
 * 把 website/ 同步到 docs/。
 *
 * GitHub Pages 的站点根必须是仓库里的一个目录，而 Pages API 只接受 / 或 /docs；
 * 因此官网源码放在 website/（便于单独维护），发布时同步到 docs/。
 *
 * 只同步「会被 Pages 直接访问」的文件：
 *   - package.json 是 website 自己的构建工具清单，Pages 会把它当路由
 *   - public/ 里的图标在根目录已有副本，重复发布只是浪费空间
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "website");
const dst = path.join(root, "docs");

/** 不发布到 Pages 的条目（相对 website/）。 */
const EXCLUDE = new Set(["package.json", "public", "node_modules", ".DS_Store"]);

fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(dst, { recursive: true });

function copyInto(from, to) {
  let count = 0;
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (EXCLUDE.has(entry.name)) continue;
    const s = path.join(from, entry.name);
    const d = path.join(to, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(d, { recursive: true });
      count += copyInto(s, d);
    } else {
      fs.copyFileSync(s, d);
      count++;
    }
  }
  return count;
}

const copied = copyInto(src, dst);
console.log(
  `已同步 website/ → docs/（${copied} 个文件，跳过 ${[...EXCLUDE].join(", ")}）`,
);
