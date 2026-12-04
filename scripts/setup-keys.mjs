#!/usr/bin/env node
/**
 * 棱镜本地配置向导。
 *
 * 目标：装完就能用。
 *
 * 三件事，按省事程度排序：
 *  1. 探测本机跑着的推理服务（Ollama / LM Studio / LocalAI / vLLM）
 *     —— 零成本、零配置，检测到就直接配好
 *  2. 从环境变量里捡起已有的密钥
 *     —— 很多用户的 CI 或 shell 里已经设过 OPENAI_API_KEY 之类
 *  3. 列出有免费模型的厂商，附申请入口
 *
 * 密钥只写进 ~/.prism/settings.json（用户目录，在仓库之外）。
 * 绝不写进仓库 —— 那是公开仓库，提交即永久泄露。
 *
 * 用法：
 *   node scripts/setup-keys.mjs            交互式
 *   node scripts/setup-keys.mjs --detect   只探测本地服务，不改动任何东西
 *   node scripts/setup-keys.mjs --env      只从环境变量读取
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PRISM_DIR = path.join(os.homedir(), ".prism");
const SETTINGS_PATH = path.join(PRISM_DIR, "settings.json");

/** 本地推理厂商：地址取自 provider 注册表，改端口这里自动跟上。 */
const LOCAL_PROVIDERS = [
  { id: "ollama", name: "Ollama", baseUrl: "http://127.0.0.1:11434/v1" },
  { id: "lmstudio", name: "LM Studio", baseUrl: "http://127.0.0.1:1234/v1" },
  { id: "localai", name: "LocalAI", baseUrl: "http://127.0.0.1:8080/v1" },
  { id: "vllm", name: "vLLM", baseUrl: "http://127.0.0.1:8000/v1" },
];

/**
 * 各厂商的环境变量名与申请入口。
 *
 * 顺序即推荐优先级：先列零成本的本地推理，再列有免费模型的云厂商。
 */
const PROVIDERS = [
  { id: "openrouter", name: "OpenRouter", env: "OPENROUTER_API_KEY", url: "https://openrouter.ai/keys", note: "14 个完全免费的模型" },
  { id: "google", name: "Google Gemini", env: "GEMINI_API_KEY", url: "https://aistudio.google.com/apikey", note: "有免费层" },
  { id: "groq", name: "Groq", env: "GROQ_API_KEY", url: "https://console.groq.com/keys", note: "有免费模型" },
  { id: "nvidia", name: "NVIDIA NIM", env: "NVIDIA_API_KEY", url: "https://build.nvidia.com", note: "27 个免费模型" },
  { id: "deepseek", name: "DeepSeek", env: "DEEPSEEK_API_KEY", url: "https://platform.deepseek.com/api_keys", note: "新用户有赠额" },
  { id: "moonshotai", name: "Kimi 月之暗面", env: "MOONSHOT_API_KEY", url: "https://platform.moonshot.cn/console/api-keys", note: "新用户有赠额" },
  { id: "siliconflow-cn", name: "硅基流动 SiliconFlow", env: "SILICONFLOW_API_KEY", url: "https://cloud.siliconflow.cn/account/ak", note: "5 个免费模型" },
  { id: "zhipuai", name: "智谱 GLM", env: "ZHIPU_API_KEY", url: "https://open.bigmodel.cn/usercenter/apikeys", note: "有免费模型" },
  { id: "modelscope", name: "魔搭 ModelScope", env: "MODELSCOPE_API_KEY", url: "https://modelscope.cn/my/myaccesstoken", note: "7 个免费模型" },
  { id: "volcengine", name: "火山引擎豆包", env: "ARK_API_KEY", url: "https://console.volcengine.com/ark/region:ark+cn-beijing/apiKey", note: "新用户有赠额" },
  { id: "openai", name: "OpenAI", env: "OPENAI_API_KEY", url: "https://platform.openai.com/api-keys", note: "需要付费" },
  { id: "anthropic", name: "Anthropic", env: "ANTHROPIC_API_KEY", url: "https://console.anthropic.com/settings/keys", note: "需要付费" },
];

/** 读取现有设置。 */
function loadSettings() {
  try {
    return JSON.parse(fs.readFileSync(SETTINGS_PATH, "utf-8"));
  } catch {
    return {};
  }
}

/** 写入设置。密钥明文存这里 —— 桌面端会用系统钥匙串重新加密后落盘。 */
function saveSettings(settings) {
  fs.mkdirSync(PRISM_DIR, { recursive: true });
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2), "utf-8");
}

/** 探测本机运行着的推理服务。 */
async function detectLocal() {
  const results = [];
  await Promise.all(
    LOCAL_PROVIDERS.map(async (p) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      try {
        const res = await fetch(`${p.baseUrl}/models`, {
          headers: { accept: "application/json" },
          signal: controller.signal,
        });
        if (!res.ok) return;
        const parsed = await res.json();
        const list = Array.isArray(parsed?.data)
          ? parsed.data
          : Array.isArray(parsed?.models)
            ? parsed.models
            : [];
        const models = list
          .map((m) => (typeof m === "string" ? m : String(m?.id ?? m?.name ?? "")))
          .filter(Boolean);
        results.push({ ...p, models });
      } catch {
        // 没起就是没起，不算错误
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  return results;
}

function c(text) {
  return process.stdout.isTTY ? `\x1b[36m${text}\x1b[0m` : text;
}
function g(text) {
  return process.stdout.isTTY ? `\x1b[32m${text}\x1b[0m` : text;
}
function y(text) {
  return process.stdout.isTTY ? `\x1b[33m${text}\x1b[0m` : text;
}
function dim(text) {
  return process.stdout.isTTY ? `\x1b[2m${text}\x1b[0m` : text;
}

async function main() {
  const args = process.argv.slice(2);
  const onlyDetect = args.includes("--detect");
  const onlyEnv = args.includes("--env");

  console.log();
  console.log(c("棱镜 Prism · 本地配置"));
  console.log(dim("─".repeat(56)));
  console.log();

  // ---- 1. 本地推理服务 ----
  console.log(c("① 本机推理服务") + dim("（零成本 · 零配置）"));
  const local = await detectLocal();
  if (local.length > 0) {
    for (const s of local) {
      console.log(
        `   ${g("✓")} ${s.name.padEnd(14)} ${dim(s.baseUrl)}  ` +
          (s.models.length ? dim(`${s.models.length} 个模型`) : dim("服务在跑，未拉取模型")),
      );
    }
  } else {
    console.log(dim("   没检测到。装一个就能用："));
    console.log(dim("     Ollama     https://ollama.com        （macOS / Linux / Windows 都有）"));
    console.log(dim("     LM Studio  https://lmstudio.ai       （图形界面，勾一下 Local Server 即可）"));
  }
  console.log();

  if (onlyDetect) {
    console.log(dim("（--detect：只看探测结果，未改动任何配置）"));
    console.log();
    return;
  }

  // ---- 2. 环境变量里已有的密钥 ----
  console.log(c("② 环境变量里已有的密钥"));
  const found = PROVIDERS.filter((p) => {
    const v = process.env[p.env];
    return typeof v === "string" && v.trim().length > 0;
  });
  if (found.length > 0) {
    for (const p of found) {
      console.log(`   ${g("✓")} ${p.name.padEnd(14)} ${dim(p.env)}`);
    }
  } else {
    console.log(dim("   没有找到。可以手动填，或设置环境变量后再跑一次。"));
  }
  console.log();

  // ---- 3. 写入配置 ----
  const settings = loadSettings();
  const credentials = Array.isArray(settings.credentials) ? [...settings.credentials] : [];

  const upsert = (entry) => {
    const idx = credentials.findIndex((x) => x.providerId === entry.providerId);
    if (idx >= 0) credentials[idx] = { ...credentials[idx], ...entry };
    else credentials.push(entry);
  };

  // 本地服务：直接启用，不需要密钥
  for (const s of local) {
    upsert({
      providerId: s.id,
      baseUrl: undefined,
      extraModels: s.models.length ? s.models : undefined,
      enabled: true,
    });
  }

  // 环境变量里的密钥
  for (const p of found) {
    upsert({
      providerId: p.id,
      apiKey: process.env[p.env].trim(),
      enabled: true,
    });
  }

  if (!onlyEnv) {
    // ---- 4. 交互式补一个 ----
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
      console.log(c("③ 手动添加一把密钥") + dim("（直接回车跳过）"));
      const answer = await rl.question("   厂商（编号或名称）: ");
      const key = answer.trim().toLowerCase();
      if (key) {
        const pick =
          PROVIDERS.find((_, i) => String(i + 1) === key) ??
          PROVIDERS.find(
            (p) =>
              p.id === key ||
              p.name.toLowerCase().includes(key) ||
              p.name.toLowerCase().includes(key),
          );
        if (!pick) {
          console.log(y(`   没找到「${key}」这个厂商。可选：`));
          PROVIDERS.forEach((p, i) => {
            console.log(`     ${String(i + 1).padStart(2)}. ${p.name.padEnd(22)} ${dim(p.env)}`);
          });
        } else {
          const secret = await rl.question(`   ${pick.name} 的 API Key: `);
          const value = secret.trim();
          if (value) {
            upsert({ providerId: pick.id, apiKey: value, enabled: true });
            console.log(g(`   ✓ 已记录 ${pick.name}`));
          } else {
            console.log(dim("   没填，跳过。"));
          }
        }
      } else {
        console.log(dim("   跳过。"));
      }
    } finally {
      rl.close();
    }
    console.log();
  }

  settings.credentials = credentials;
  saveSettings(settings);

  // ---- 5. 结果 ----
  console.log(g("已写入") + ` ${SETTINGS_PATH}`);
  console.log(dim("   密钥明文存放在这里；桌面端启动后会用系统钥匙串加密后重新落盘。"));
  console.log(dim("   这个文件在用户目录里，不在仓库中 —— 不会被提交。"));
  console.log();

  if (credentials.length === 0) {
    console.log(y("还没有可用的厂商。三个零成本的选择："));
    console.log("   1. 装 Ollama  → https://ollama.com   （拉个模型就能用，完全免费）");
    console.log("   2. 拿一把免费密钥 → https://openrouter.ai/keys（有 14 个免费模型）");
    console.log("   3. Google Gemini 免费层 → https://aistudio.google.com/apikey");
  } else {
    console.log(g("现在就能用了。") + dim(" 启动棱镜，或在设置里点「测试连通」。"));
  }
  console.log();

  console.log(dim("各厂商申请入口："));
  for (const p of PROVIDERS) {
    console.log(dim(`   ${p.name.padEnd(22)} ${p.url}`));
  }
  console.log();
}

main().catch((err) => {
  console.error("配置失败：", err.message);
  process.exit(1);
});
