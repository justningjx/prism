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

/** Prism 数据目录：~/.prism */
function prismDir() {
  return path.join(os.homedir(), ".prism");
}

async function settingsPath() {
  const dir = prismDir();
  await fs.mkdir(dir, { recursive: true });
  return path.join(dir, "settings.json");
}

/** 读取设置。密钥以 base64 存于密文信封中。 */
async function loadSettings() {
  try {
    const p = await settingsPath();
    const raw = await fs.readFile(p, "utf-8");
    const parsed = JSON.parse(raw);
    if (parsed?.credentials && safeStorage.isEncryptionAvailable()) {
      for (const cred of parsed.credentials) {
        if (cred.apiKey) {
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
