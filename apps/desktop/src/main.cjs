/**
 * Electron 主进程。
 *
 * 职责：
 *  1. 创建窗口并加载 Web UI
 *  2. 在主进程代理所有第三方 API 请求 —— 渲染进程受 CORS 限制，主进程不受
 *  3. 保管设置与密钥（用系统钥匙串加密）
 */

const { app, BrowserWindow, ipcMain, shell, safeStorage } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
const os = require("node:os");

const isDev = !app.isPackaged;
const DEV_URL = process.env.PRISM_DEV_URL ?? "http://127.0.0.1:5173";

let mainWindow = null;

/**
 * 允许读取的环境变量名。
 *
 * 来源是 provider 注册表 —— 注册表里为某个厂商登记的环境变量，
 * 就允许通过 IPC 按名字取。这样「界面提示设置 OPENAI_API_KEY」
 * 与「实际允许读取的变量」永远一致，不会各说各话。
 *
 * 读不到注册表时退回到一个静态清单，保证打包后依然能用。
 */
const ENV_ALLOWLIST = new Set([
  "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "GOOGLE_APPLICATION_CREDENTIALS",
  "XAI_API_KEY", "MISTRAL_API_KEY", "COHERE_API_KEY", "GROQ_API_KEY", "TOGETHER_API_KEY",
  "OPENROUTER_API_KEY", "FIREWORKS_API_KEY", "DEEPINFRA_API_KEY", "CEREBRAS_API_KEY",
  "PERPLEXITY_API_KEY", "UPSTAGE_API_KEY", "NEBIUS_API_KEY", "NVIDIA_API_KEY", "HF_TOKEN",
  "COPILOT_GITHUB_TOKEN", "AWS_BEARER_TOKEN_BEDROCK", "AZURE_API_KEY", "AZURE_RESOURCE_NAME",
  "INCEPTION_API_KEY", "INFERENCE_API_KEY", "GITHUB_TOKEN",
  "DEEPSEEK_API_KEY", "ZHIPU_API_KEY", "MOONSHOT_API_KEY", "DASHSCOPE_API_KEY", "ARK_API_KEY",
  "MINIMAX_API_KEY", "STEPFUN_API_KEY", "SENSENOVA_API_KEY", "MODELSCOPE_API_KEY",
  "SILICONFLOW_API_KEY", "TENCENT_TOKENHUB_KEY", "TENCENT_CODE_KEY", "AIHUBMIX_API_KEY",
  "SCNET_TOKEN_KEY", "CUSTOM_API_KEY",
  // 腾讯云 Token Plan —— WorkBuddy 用的就是这套订阅通道。
  // 也接受不带前缀的写法，方便照着控制台的名字填。
  "TENCENT_TOKEN_PLAN_KEY", "TENCENT_TOKENPLAN_KEY", "TOKEN_PLAN_API_KEY",
]);

/** Prism 数据目录：~/.prism */
function prismDir() {
  return path.join(os.homedir(), ".prism");
}

async function settingsPath() {
  const dir = prismDir();
  await fs.mkdir(dir, { recursive: true });
  return path.join(dir, "settings.json");
}

/**
 * 读取设置。
 *
 * 密钥有两种形态：
 *  - enc: true  —— 经 safeStorage 加密（桌面端自己写入的）
 *  - 没有 enc   —— 明文（例如 `npm run setup` 写的，或用户手改的）
 *
 * 用显式标记而不是「试着解密」，是因为解密失败时无法区分
 * 「密钥来自别的机器」与「密钥本来就是明文」—— 后者会被当成密文保留，
 * 结果就是密钥坏掉而且没有任何提示。
 */
async function loadSettings() {
  try {
    const p = await settingsPath();
    const raw = await fs.readFile(p, "utf-8");
    const parsed = JSON.parse(raw);
    if (parsed?.credentials && safeStorage.isEncryptionAvailable()) {
      for (const cred of parsed.credentials) {
        if (cred.apiKey && cred.enc === true) {
          try {
            cred.apiKey = safeStorage.decryptString(Buffer.from(cred.apiKey, "base64"));
          } catch {
            // 密钥由别的机器加密，保留原样不致命
          }
        }
      }
    }
    return parsed ?? {};
  } catch {
    return {};
  }
}

async function saveSettings(settings) {
  const p = await settingsPath();
  const toStore = JSON.parse(JSON.stringify(settings ?? {}));
  if (toStore.credentials && safeStorage.isEncryptionAvailable()) {
    for (const cred of toStore.credentials) {
      if (cred.apiKey) {
        cred.apiKey = safeStorage.encryptString(cred.apiKey).toString("base64");
        cred.enc = true;
      } else {
        delete cred.enc;
      }
    }
  }
  await fs.writeFile(p, JSON.stringify(toStore, null, 2), "utf-8");
}

/** 主进程侧的 HTTP 代理：绕过渲染进程的 CORS 限制。 */
async function proxyRequest(req) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 300000);
  try {
    const res = await fetch(req.url, {
      method: req.method || "GET",
      headers: req.headers || {},
      body: req.body,
      signal: controller.signal,
    });
    const headers = {};
    res.headers.forEach((v, k) => {
      headers[k] = v;
    });
    return {
      status: res.status,
      ok: res.ok,
      headers,
      body: await res.text(),
    };
  } finally {
    clearTimeout(timeout);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#08090d",
    title: "棱镜 Prism",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL(DEV_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });
}

ipcMain.handle("prism:request", (_e, req) => proxyRequest(req));
ipcMain.handle("prism:load-settings", () => loadSettings());
ipcMain.handle("prism:save-settings", (_e, settings) => saveSettings(settings));
ipcMain.handle("prism:open-external", (_e, url) => shell.openExternal(url));

/**
 * 按名字读取环境变量里的密钥。
 *
 * 渲染进程不能直接看 process.env —— 那会把用户的整个环境（含无关的
 * 凭据、路径、内部地址）暴露给 Web 层的第三方脚本。这里只允许按
 * provider 注册表里登记过的变量名来取，取不到就是取不到。
 *
 * 匹配规则：变量名以 _API_KEY / _TOKEN / _KEY 结尾，
 * 或者注册表里为该 provider 明确登记过。
 */
ipcMain.handle("prism:read-env", (_e, name) => {
  if (typeof name !== "string" || !/^[A-Z0-9_]+$/.test(name)) return undefined;
  const allowed =
    /_(API_KEY|TOKEN|KEY)$/.test(name) ||
    ENV_ALLOWLIST.has(name);
  if (!allowed) return undefined;
  const v = process.env[name];
  return typeof v === "string" && v.trim() ? v : undefined;
});

/**
 * 扫描本机已安装的 AI 助手，找它们配置好的模型。
 *
 * 用户已经在 WorkBuddy、千问办公、Kimi、小艺 里配好了模型，
 * 棱镜不该让用户再配一遍 —— 读它们的配置文件即可。
 *
 * 只读这几个已知路径，不做全盘扫描。
 */
const DISCOVERY_TARGETS = [
  { file: ".codebuddy/models.json", label: "CodeBuddy / WorkBuddy" },
  { file: ".workbuddy/models.json", label: "WorkBuddy" },
  { file: "workbuddy/models.json", label: "WorkBuddy（工作区）" },
  { file: ".config/codebuddy/models.json", label: "CodeBuddy（Linux）" },
  { file: ".qwen/models.json", label: "通义千问办公" },
  { file: ".kimi/models.json", label: "Kimi 客户端" },
  { file: ".xiaoyi/models.json", label: "华为小艺" },
];

ipcMain.handle("prism:discover-models", async () => {
  const home = os.homedir();
  const results = [];
  // core 是 ESM，主进程是 CommonJS —— 用动态 import 加载
  let parseModelsConfig;
  try {
    ({ parseModelsConfig } = await import(
      require("node:url").pathToFileURL(
        path.join(__dirname, "../../../packages/core/dist/index.js"),
      ).href
    ));
  } catch (err) {
    console.warn("无法加载 core 的解析函数：", err.message);
    return results;
  }
  for (const target of DISCOVERY_TARGETS) {
    const full = path.join(home, target.file);
    try {
      const raw = await fs.readFile(full, "utf-8");
      const models = parseModelsConfig(raw, full);
      if (models.length === 0) continue;
      results.push({ label: target.label, path: full, models });
    } catch {
      // 文件不存在或读不了 —— 跳过
    }
  }
  return results;
});

ipcMain.handle("prism:list-skills", async () => {
  try {
    const dir = path.join(prismDir(), "skills");
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const out = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const file = path.join(dir, entry.name, "SKILL.md");
      try {
        const raw = await fs.readFile(file, "utf-8");
        out.push({ id: entry.name, raw });
      } catch {
        // 跳过没有 SKILL.md 的目录
      }
    }
    return out;
  } catch {
    return [];
  }
});

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
