/**
 * 官网脚本。
 *
 * 1. 从 GitHub Releases API 读取最新版本的真实资产名，
 *    把下载按钮的链接与文件名更新成实际产物（不存在则回退到 releases 页）。
 * 2. 渲染三家厂商的模型清单。
 */
(function () {
  "use strict";

  var REPO = "justningjx/prism";
  var API = "https://api.github.com/repos/" + REPO + "/releases/latest";

  /* ---------- 厂商清单（与 packages/core 注册表保持一致） ---------- */
  var GLOBAL = [
    ["OpenAI", "GPT / o-series"],
    ["Anthropic", "Claude"],
    ["Google Gemini", "Gemini"],
    ["Google Vertex AI", "Gemini on GCP"],
    ["xAI", "Grok"],
    ["Mistral", "Mistral / Codestral"],
    ["Cohere", "Command R"],
    ["Groq", "低延迟推理"],
    ["OpenRouter", "聚合路由"],
    ["Together AI", "开源模型托管"],
    ["Fireworks AI", "低延迟推理"],
    ["DeepInfra", "多模型推理"],
    ["Cerebras", "晶圆级推理"],
    ["Perplexity", "联网搜索"],
    ["Upstage", "Solar"],
    ["Nebius", "Token Factory"],
    ["NVIDIA NIM", "NVIDIA 推理微服务"],
    ["Hugging Face", "Inference Router"],
    ["GitHub Copilot", "Copilot 模型"],
    ["AWS Bedrock", "Bedrock 多模型"],
    ["Azure OpenAI", "企业部署"],
    ["Inception Labs", "扩散语言模型"],
    ["Inference", "多模型托管"],
  ];

  var CN = [
    ["DeepSeek 深度求索", "深度求索"],
    ["智谱 GLM", "GLM 系列"],
    ["智谱 Z.AI", "GLM 国际站"],
    ["月之暗面 Kimi", "Kimi K2/K3"],
    ["阿里云百炼 通义千问", "Qwen 系列"],
    ["火山引擎 豆包", "Doubao 系列"],
    ["MiniMax", "MiniMax M 系列"],
    ["阶跃星辰", "Step 系列"],
    ["商汤 日日新", "SenseNova"],
    ["魔搭 ModelScope", "阿里开源托管"],
    ["硅基流动 SiliconFlow", "国产模型聚合"],
    ["腾讯云 MaaS 混元", "Hunyuan / MiMo"],
    ["腾讯云 CodeBuddy", "代码模型"],
    ["AIHubMix 聚合", "一键聚合国内外"],
    ["国家超算互联网 SCnet", "国产算力"],
    ["Kimi 国际站", "Kimi 国际站"],
    ["阿里云百炼 国际站", "Qwen 国际站"],
    ["SiliconFlow 国际站", "国产模型聚合"],
    ["MiniMax 国际站", "MiniMax M 系列"],
  ];

  var LOCAL = [
    ["Ollama 本地", "本地推理"],
    ["LM Studio 本地", "本地推理"],
    ["LocalAI 本地", "本地推理"],
    ["vLLM 自建", "自建推理服务"],
    ["One API / New API 自建", "自建网关"],
    ["自定义 OpenAI 兼容端点", "任意兼容端点"],
  ];

  function renderList(elId, items) {
    var el = document.getElementById(elId);
    if (!el) return;
    var html = "";
    for (var i = 0; i < items.length; i++) {
      html +=
        "<li><span>" +
        escapeHtml(items[i][0]) +
        '</span><span class="mc">' +
        escapeHtml(items[i][1]) +
        "</span></li>";
    }
    el.innerHTML = html;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  renderList("global-models", GLOBAL);
  renderList("cn-models", CN);
  renderList("local-models", LOCAL);

  /* ---------- 读取最新 Release 资产 ---------- */
  var PLATFORM_RULES = [
    { id: "dl-windows", exts: [".exe"], prefer: "Windows" },
    { id: "dl-macos", exts: [".dmg"], prefer: "macOS" },
    { id: "dl-android", exts: [".apk"], prefer: "Android" },
    { id: "dl-harmony", exts: [".hap"], prefer: "HarmonyOS" },
  ];

  function fetchLatest() {
    return fetch(API, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (rel) {
        var assets = rel.assets || [];
        var version = (rel.tag_name || "v0.1.0").replace(/^v/, "");

        PLATFORM_RULES.forEach(function (rule) {
          var match = assets.filter(function (a) {
            return rule.exts.some(function (ext) {
              return a.name.toLowerCase().endsWith(ext);
            });
          });
          if (!match.length) return;

          // 同平台多架构时优先 arm64，其次第一个
          var chosen =
            match.find(function (a) {
              return /arm64|aarch64/i.test(a.name) && !/x64|win/i.test(a.name);
            }) ||
            match.find(function (a) {
              return /x64|win/i.test(a.name);
            }) ||
            match[0];

          var card = document.getElementById(rule.id);
          if (card) {
            card.href = chosen.browser_download_url;
            card.setAttribute("download", chosen.name);
          }
          var label = document.getElementById(rule.id + "-file");
          if (label) {
            label.textContent = chosen.name;
            label.title = chosen.name + " (" + formatSize(chosen.size) + ")";
          }
        });

        // 统一版本号展示
        document.querySelectorAll("[data-version]").forEach(function (el) {
          el.textContent = version;
        });
      })
      .catch(function (err) {
        console.warn("未能读取最新 Release：", err);
      });
  }

  function formatSize(bytes) {
    if (!bytes) return "";
    var mb = bytes / (1024 * 1024);
    return mb >= 1 ? mb.toFixed(1) + " MB" : (bytes / 1024).toFixed(0) + " KB";
  }

  fetchLatest();
})();
