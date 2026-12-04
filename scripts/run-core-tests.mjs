#!/usr/bin/env node
/**
 * 在没有 esbuild 的环境里跑 core 的单元测试。
 *
 * 背景：沙箱（arm64 / OpenHarmony）里的 esbuild 原生二进制跑不起来，
 * `node --import tsx --test` 会报 TransformError。但 tsc 是纯 JS 实现，
 * 能正常工作 —— 于是改走「tsc 编译 → node --test」这条路。
 *
 * 编译产物的相对 import 不带 .js 扩展名（因为 moduleResolution 是 Bundler），
 * Node 的 ESM 解析器不认，所以这里补一遍。
 *
 * 用法：node scripts/run-core-tests.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkgDir = path.join(root, "packages/core");
const outDir = path.join(root, "node_modules/.cache/prism-core-test");

const tsc = path.join(root, "node_modules/typescript/lib/tsc.js");

// 1. 编译
fs.rmSync(outDir, { recursive: true, force: true });
console.log("编译 core…");
execFileSync(
  process.execPath,
  [
    tsc,
    "-p",
    path.join(pkgDir, "tsconfig.json"),
    "--outDir",
    outDir,
    "--module",
    "esnext",
    "--moduleResolution",
    "bundler",
    "--target",
    "es2022",
    "--declaration",
    "false",
    "--declarationMap",
    "false",
    "--sourceMap",
    "false",
  ],
  { stdio: "inherit", cwd: pkgDir },
);

// 2. 给相对 import 补 .js 扩展名
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, out);
    else if (f.endsWith(".js")) out.push(f);
  }
  return out;
}

let patched = 0;
for (const f of walk(outDir)) {
  let s = fs.readFileSync(f, "utf-8");
  const before = s;
  s = s.replace(/from "(\.\/[^"]*?)"/g, (m, spec) => {
    if (spec.endsWith(".js")) return m;
    const target = path.join(path.dirname(f), spec);
    if (fs.existsSync(target + ".js")) return `from "${spec}.js"`;
    if (fs.existsSync(path.join(target, "index.js"))) return `from "${spec}/index.js"`;
    return m;
  });
  if (s !== before) {
    fs.writeFileSync(f, s);
    patched++;
  }
}
console.log(`已修正 ${patched} 个文件的 import 扩展名`);

// 3. 跑测试
const testFiles = walk(outDir).filter((f) => f.endsWith(".test.js"));
if (testFiles.length === 0) {
  console.error("没有找到测试文件");
  process.exit(1);
}
console.log(`运行 ${testFiles.length} 个测试文件…\n`);

try {
  execFileSync(process.execPath, ["--test", ...testFiles], {
    stdio: "inherit",
    cwd: pkgDir,
  });
} catch {
  process.exit(1);
}
