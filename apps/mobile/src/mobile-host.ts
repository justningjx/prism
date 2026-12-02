import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import type { PrismHost, HttpResult } from "./host";
import type { HttpRequest } from "@prism/core";

const SETTINGS_KEY = "prism.settings";

/**
 * 移动端宿主实现（Capacitor）。
 *
 * 关键点：WebView 里的 fetch 受浏览器同源策略限制，直连各家 API 会失败。
 * CapacitorHttp 走原生网络栈，没有 CORS 概念，因此可以正常调用。
 */
export function createMobileHost(): PrismHost {
  return {
    platform: "android",
    version: "0.1.0",

    async request(req: HttpRequest): Promise<HttpResult> {
      const res = await CapacitorHttp.request({
        url: req.url,
        method: req.method,
        headers: req.headers,
        data: req.body,
        // CapacitorHttp 会自动处理 JSON 字符串化
        responseType: "text",
      });
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(res.headers ?? {})) {
        headers[k] = Array.isArray(v) ? v.join(", ") : String(v);
      }
      const body =
        typeof res.data === "string" ? res.data : JSON.stringify(res.data ?? "");
      return {
        status: res.status,
        ok: res.status >= 200 && res.status < 300,
        headers,
        body,
      };
    },

    async loadSettings() {
      const { value } = await Preferences.get({ key: SETTINGS_KEY });
      if (!value) return {};
      try {
        return JSON.parse(value);
      } catch {
        return {};
      }
    },

    async saveSettings(settings) {
      await Preferences.set({ key: SETTINGS_KEY, value: JSON.stringify(settings) });
    },

    async listSkills() {
      // 移动端不内置技能包，仅保留接口
      return [];
    },

    async openExternal(url) {
      // Capacitor 的 Browser 插件在原生层打开；未安装时退回新窗口
      try {
        const { Browser } = await import("@capacitor/browser");
        await Browser.open({ url });
      } catch {
        window.open(url, "_blank", "noopener");
      }
    },
  };
}

/** 判断当前是否运行在原生容器中。 */
export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}
