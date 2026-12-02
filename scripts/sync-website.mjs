#!/usr/bin/env node
/**
 * 把 website/ 同步到 docs/。
 *
 * GitHub Pages 的站点根必须是仓库里的一个目录，而 Pages API 只接受 / 或 /docs；
 * 因此官网源码放在 website/（便于单独维护），发布时同步到 docs/。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "website");
const dst = path.join(root, "docs");

fs.rmSync(dst, { recursive: true, force: true });
fs.cpSync(src, dst, { recursive: true });
console.log(`已同步 website/ → docs/（${fs.readdirSync(dst).length} 个条目）`);
