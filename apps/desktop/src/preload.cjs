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

  async openExternal(url) {
    return ipcRenderer.invoke("prism:open-external", url);
  },
};

contextBridge.exposeInMainWorld("__PRISM_HOST__", host);
