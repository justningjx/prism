#!/usr/bin/env node
/**
 * 用 hvigor 官方 JSON Schema 离线校验鸿蒙工程的配置。
 *
 * 为什么需要它：hvigor 的 schema 校验失败时，错误信息只说
 * "Schema validate failed" 而不给具体位置；在 CI 里靠试错很慢。
 * 这里直接加载 hvigor-ohos-plugin 里的 schema，本地就能发现问题。
 *
 * 用法：node scripts/validate-harmony-config.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const harmonyDir = path.join(root, "apps/harmony");
const schemaDir = path.join(
  root,
  "node_modules/@ohos/hvigor-ohos-plugin/res/schemas",
);

/** json5 解析：去掉注释与尾逗号后用 JSON.parse（够用即可）。 */
function parseJson5(text) {
  const stripped = text
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/,(\s*[}\]])/g, "$1");
  return JSON.parse(stripped);
}

function loadSchema(file) {
  const p = path.join(schemaDir, file);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, "utf-8"));
}

/**
 * 极简 JSON Schema 校验：只实现我们真正用到的关键字。
 * （properties / required / enum / oneOf / type / additionalProperties）
 */
function validate(schema, data, pathStr = "", errors = []) {
  if (!schema || typeof schema !== "object") return errors;

  if (schema.enum && !schema.enum.includes(data)) {
    errors.push(`${pathStr || "<root>"} 应为 ${JSON.stringify(schema.enum)} 之一，实际是 ${JSON.stringify(data)}`);
    return errors;
  }

  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const actual =
      data === null ? "null" : Array.isArray(data) ? "array" : typeof data;
    if (!types.includes(actual) && !(types.includes("integer") && Number.isInteger(data))) {
      errors.push(`${pathStr || "<root>"} 类型应为 ${types.join("|")}，实际是 ${actual}`);
      return errors;
    }
  }

  if (schema.properties && data && typeof data === "object" && !Array.isArray(data)) {
    for (const [key, value] of Object.entries(data)) {
      const sub = schema.properties[key];
      if (!sub) {
        if (schema.additionalProperties === false) {
          errors.push(`${pathStr}.${key} 不是允许的字段`);
        }
        continue;
      }
      validate(sub, value, `${pathStr}.${key}`, errors);
    }
  }

  if (schema.required && data && typeof data === "object") {
    for (const key of schema.required) {
      if (!(key in data)) errors.push(`${pathStr || "<root>"} 缺少必填字段 ${key}`);
    }
  }

  if (schema.propertyNames?.enum && data && typeof data === "object") {
    for (const key of Object.keys(data)) {
      if (!schema.propertyNames.enum.includes(key)) {
        errors.push(`${pathStr}.${key} 不是允许的字段（允许：${schema.propertyNames.enum.join(", ")}）`);
      }
    }
  }

  if (schema.oneOf && data && typeof data === "object") {
    const matched = schema.oneOf.filter((branch) => {
      const sub = [];
      validate(branch, data, pathStr, sub);
      return sub.length === 0;
    });
    if (matched.length === 0) {
      // 逐个分支报告，给出最接近的提示
      for (const branch of schema.oneOf) {
        const sub = [];
        validate(branch, data, pathStr, sub);
        if (sub.length) {
          errors.push(`${pathStr}: ${sub[0]}`);
          break;
        }
      }
    }
  }

  if (schema.items && Array.isArray(data)) {
    data.forEach((item, i) => validate(schema.items, item, `${pathStr}[${i}]`, errors));
  }

  return errors;
}

const checks = [
  {
    file: "build-profile.json5",
    schema: "ohos-project-build-profile-schema.json",
  },
  {
    file: "entry/build-profile.json5",
    schema: "ohos-module-build-profile-schema.json",
  },
  {
    file: "AppScope/app.json5",
    schema: null, // app.json5 没有独立 schema
  },
  {
    file: "entry/src/main/module.json5",
    schema: null,
  },
];

let totalErrors = 0;

for (const check of checks) {
  const filePath = path.join(harmonyDir, check.file);
  if (!fs.existsSync(filePath)) {
    console.log(`✗ ${check.file} 不存在`);
    totalErrors++;
    continue;
  }

  let data;
  try {
    data = parseJson5(fs.readFileSync(filePath, "utf-8"));
  } catch (err) {
    console.log(`✗ ${check.file} 解析失败: ${err.message}`);
    totalErrors++;
    continue;
  }

  if (!check.schema) {
    console.log(`✓ ${check.file} 语法正确`);
    continue;
  }

  const schema = loadSchema(check.schema);
  if (!schema) {
    console.log(`? ${check.file} 找不到 schema（${check.schema}）`);
    continue;
  }

  const errors = validate(schema, data);
  if (errors.length === 0) {
    console.log(`✓ ${check.file} 通过 schema 校验`);
  } else {
    console.log(`✗ ${check.file} 有 ${errors.length} 处问题:`);
    for (const e of errors.slice(0, 10)) console.log(`    - ${e}`);
    totalErrors += errors.length;
  }
}

console.log();
if (totalErrors === 0) {
  console.log("全部配置通过校验");
} else {
  console.log(`共 ${totalErrors} 处问题需要修复`);
  process.exitCode = 1;
}
