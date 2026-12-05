/**
 * 预加载脚本：把 PrismHost 实现注入渲染进程。
 *
 * 渲染进程不能直接碰 Node API，所有能力都通过这里暴露的窄接口访问。
 */

const { contextBridge, ipcRenderer } = require("electron");

const host = {
  platform: "desktop",
  version: process.env.PRISM_VERSION ?? "0.1.0",

  async request(req) {
    return ipcRenderer.invoke("prism:request", req);
  },

  async loadSettings() {
    return ipcRenderer.invoke("prism:load-settings");
  },

  async saveSettings(settings) {
    return ipcRenderer.invoke("prism:save-settings", settings);
  },

  async listSkills() {
    return ipcRenderer.invoke("prism:list-skills");
  },

  /**
   * 按名字读取环境变量里的密钥。
   *
   * 主进程会校验变量名（只放行 *_API_KEY / *_TOKEN / *_KEY 这类
   * 明显是凭据的名字，以及注册表登记过的），不会把整个环境暴露出来。
   */
  async readEnv(name) {
    return ipcRenderer.invoke("prism:read-env", name);
  },

  /**
   * 扫描本机已安装的 AI 助手，找它们配置好的模型。
   * 只有桌面端能读文件；移动端没有这个能力。
   */
  async discoverModels() {
    return ipcRenderer.invoke("prism:discover-models");
  },

  async openExternal(url) {
    return ipcRenderer.invoke("prism:open-external", url);
  },
};

contextBridge.exposeInMainWorld("__PRISM_HOST__", host);
