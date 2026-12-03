# 棱镜 Prism v0.1.0

一道白光入，全球万象模型出。

**棱镜 Prism** 是一个跨平台的开源 AI 工作台，用同一个界面接入国内外主流大模型，
并把 aeon 的「蜂群」思想做成看得见的功能：同一个问题同时问给多个模型，再汇总成一份答案。

## 本次发布包含

| 平台 | 产物 | 说明 |
|---|---|---|
| Windows | `Prism-*-Windows-x64.exe` | NSIS 安装包，含卸载与快捷方式 |
| macOS | `Prism-*-macOS-*.dmg` | Intel 与 Apple Silicon 双架构 |
| Android | `Prism-*-Android.apk` | 已签名，可直接安装 |
| HarmonyOS | `Prism-*-HarmonyOS.hap` | 鸿蒙 6.1 (API 24)，未签名 |

## 模型覆盖

内置 **48 家厂商、1700+ 个模型**：

- **海外**：OpenAI、Anthropic、Google Gemini、xAI、Mistral、Cohere、Groq、
  OpenRouter、Together AI、Fireworks、DeepInfra、Cerebras、Perplexity、
  NVIDIA NIM、Hugging Face、AWS Bedrock、Azure OpenAI …
- **国产**：DeepSeek 深度求索、智谱 GLM、月之暗面 Kimi、阿里云百炼通义千问、
  火山引擎豆包、MiniMax、阶跃星辰、商汤日日新、魔搭 ModelScope、
  硅基流动、腾讯云 MaaS 混元、AIHubMix …
- **本地 / 自建**：Ollama、LM Studio、LocalAI、vLLM、One API / New API、任意自定义端点

## 安装

- **Windows**：下载 `.exe`，双击安装。
- **macOS**：下载 `.dmg` 拖入「应用程序」。若提示「无法验证开发者」，请在
  「系统设置 → 隐私与安全性」中点「仍要打开」。
- **Android**：下载 `.apk`，允许「安装未知来源应用」后安装。
- **HarmonyOS**：下载 `.hap`，用 `hdc install` 安装，或传输到设备后通过
  开发者模式安装。

## 开始使用

1. 启动棱镜，右侧「设置」中填入你的 API Key（仅保存在本机）。
2. 「模型」页选择厂商与模型。
3. 「对话」页开始使用；「蜂群」页可让多个模型同时回答同一问题。

## 隐私

棱镜没有账号体系，不上传任何数据。所有密钥与对话都保存在你自己的设备上。

## 许可证

MIT
