import type { DiscoveredModel, HttpRequest, HttpResponse } from "@prism/core";

/**
 * 平台桥接层。
 *
 * 同一套 UI 要跑在四种宿主里，而四端的网络能力与存储能力完全不同：
 *  - 桌面（Electron）：Node 有完整网络与文件系统，但浏览器直连第三方 API 会被 CORS 拦
 *  - 安卓（Capacitor）：原生 HTTP 插件可绕过 CORS；存储用 Preferences
 *  - 鸿蒙（ArkTS）：原生 http 组件；存储用 Preferences
 *  - 浏览器：只能同源
 *
 * 因此宿主必须提供一个 `PrismHost` 实现，UI 只依赖这个接口。
 */

export interface HttpResult {
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  body: string;
}

export interface PrismHost {
  readonly platform: "desktop" | "android" | "harmony" | "web";
  readonly version: string;
  /** 发起 HTTP 请求。宿主负责处理 CORS 与证书问题。 */
  request(req: HttpRequest): Promise<HttpResult>;
  /** 读取设置。 */
  loadSettings(): Promise<Record<string, unknown>>;
  /** 保存设置。 */
  saveSettings(settings: Record<string, unknown>): Promise<void>;
  /** 读取技能列表。 */
  listSkills(): Promise<Array<{ id: string; raw: string }>>;
  /** 打开外部链接。 */
  openExternal(url: string): Promise<void>;
  /**
   * 按名字读取环境变量里的密钥。
   *
   * 只有桌面端实现 —— 移动端与浏览器没有这个概念。
   * 宿主必须自行校验变量名，不要把整个环境暴露给 Web 层。
   */
  readEnv?(name: string): Promise<string | undefined>;
  /**
   * 扫描本机已安装的 AI 助手，返回它们配置好的模型。
   *
   * 只有桌面端实现 —— 只有桌面端能读文件。
   * 移动端要复用电脑上的配置，请走「跨端共享」的配对码。
   */
  discoverModels?(): Promise<DiscoveredSource[]>;
}

/** 从某个配置文件里发现的一组模型。 */
export interface DiscoveredSource {
  /** 来源标识，例如「CodeBuddy / WorkBuddy」 */
  label: string;
  /** 配置文件的绝对路径 */
  path: string;
  /** 发现到的模型 */
  models: DiscoveredModel[];
}

declare global {
  interface Window {
    __PRISM_HOST__?: PrismHost;
  }
}

/** 浏览器默认实现：无 CORS 绕过能力，设置存 localStorage。 */
export function createWebHost(): PrismHost {
  const KEY = "prism.settings";
  return {
    platform: "web",
    version: "0.1.0",
    async request(req: HttpRequest): Promise<HttpResult> {
      const res = await fetch(req.url, {
        method: req.method,
        headers: req.headers,
        body: req.body,
        signal: req.signal,
      });
      const headers: Record<string, string> = {};
      res.headers.forEach((v, k) => {
        headers[k] = v;
      });
      return { status: res.status, ok: res.ok, headers, body: await res.text() };
    },
    async loadSettings() {
      try {
        const raw = localStorage.getItem(KEY);
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    },
    async saveSettings(settings) {
      localStorage.setItem(KEY, JSON.stringify(settings));
    },
    async listSkills() {
      return [];
    },
    async openExternal(url) {
      window.open(url, "_blank", "noopener");
    },
  };
}

/**
 * 取得当前宿主。
 *
 * 优先级：
 *   1. 宿主主动注入（Electron 的 preload 会注入 window.__PRISM_HOST__）
 *   2. 鸿蒙 ArkWeb 的 window.prismNative
 *   3. Capacitor 原生容器
 *   4. 纯浏览器
 *
 * 鸿蒙与 Capacitor 的适配放在各自的模块里，用动态 import 避免
 * 在不支持的平台上加载原生依赖。
 */
export async function resolveHost(): Promise<PrismHost> {
  if (window.__PRISM_HOST__) return window.__PRISM_HOST__;

  // 鸿蒙 ArkWeb：原生注入的 prismNative
  const { isHarmony, createHarmonyHost } = await import("./harmony-host");
  if (isHarmony()) {
    const host = createHarmonyHost();
    window.__PRISM_HOST__ = host;
    return host;
  }

  // Capacitor 原生容器
  const { Capacitor } = await import("@capacitor/core");
  if (Capacitor.isNativePlatform()) {
    const { createMobileHost } = await import("./mobile-host");
    const host = createMobileHost();
    window.__PRISM_HOST__ = host;
    return host;
  }

  return createWebHost();
}
