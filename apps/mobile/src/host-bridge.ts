import { getHost } from "./host";
import { createMobileHost } from "./mobile-host";
import { Capacitor } from "@capacitor/core";

/**
 * 宿主选择。
 *
 * 原生容器（Capacitor）用原生 HTTP 插件绕过 CORS；
 * 浏览器环境退回纯前端实现。
 */
const host = Capacitor.isNativePlatform() ? createMobileHost() : getHost();

window.__PRISM_HOST__ = host;

export default host;
