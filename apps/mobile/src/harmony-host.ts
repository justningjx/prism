import { getHost, type PrismHost } from "./host";
import { createMobileHost } from "./mobile-host";
import { Capacitor } from "@capacitor/core";

/**
 * 鸿蒙宿主实现。
 *
 * ArkWeb 通过 JavaScriptProxy 注入了 window.prismNative，
 * 它提供 request / loadSettings / saveSettings / listSkills 四个方法，
 * 正好对应 PrismHost 需要的四项能力。
 */

interface HarmonyNative {
  request(payload: string): Promise<string>;
  loadSettings(): Promise<string>;
  saveSettings(payload: string): Promise<string>;
  listSkills(): Promise<string>;
  platform?: string;
  version?: string;
}

declare global {
  interface Window {
    prismNative?: HarmonyNative;
  }
}

/** 判断当前是否运行在鸿蒙 ArkWeb 中。 */
export function isHarmony(): boolean {
  return typeof window !== "undefined" && typeof window.prismNative !== "undefined";
}

export function createHarmonyHost(): PrismHost {
  const native = window.prismNative!;
  return {
    platform: "harmony",
    version: native.version ?? "0.1.0",

    async request(req) {
      const raw = await native.request(
        JSON.stringify({
          url: req.url,
          method: req.method,
          headers: req.headers,
          body: req.body,
        }),
      );
      const parsed = JSON.parse(raw) as {
        status: number;
        ok: boolean;
        headers: Record<string, string>;
        body: string;
      };
      return {
        status: parsed.status,
        ok: parsed.ok,
        headers: parsed.headers ?? {},
        body: parsed.body ?? "",
      };
    },

    async loadSettings() {
      const raw = await native.loadSettings();
      try {
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    },

    async saveSettings(settings) {
      await native.saveSettings(JSON.stringify(settings));
    },

    async listSkills() {
      const raw = await native.listSkills();
      try {
        const parsed = JSON.parse(raw) as Array<{ id: string; raw: string }>;
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    },

    async openExternal(url) {
      window.open(url, "_blank", "noopener");
    },
  };
}

/**
 * 宿主选择：鸿蒙 ArkWeb → Capacitor → 浏览器。
 */
function resolveHost(): PrismHost {
  if (isHarmony()) return createHarmonyHost();
  if (Capacitor.isNativePlatform()) return createMobileHost();
  return getHost();
}

window.__PRISM_HOST__ = resolveHost();

export default window.__PRISM_HOST__;
