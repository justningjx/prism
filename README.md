<div align="center">

<img src="website/public/logo.svg" width="96" height="96" alt="棱镜 Prism" />

# 棱镜 Prism

**一道白光入，全球万象模型出。**

一个跨平台的开源 AI 工作台 —— 用同一个界面接入国内外主流大模型，
并把 [aeon](https://github.com/aeonfun/aeon) 的「蜂群」思想做成看得见的功能：
同一个问题同时问给多个模型，再汇总成一份答案。

[![CI](https://github.com/justningjx/prism/actions/workflows/ci.yml/badge.svg)](https://github.com/justningjx/prism/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![PRISM](https://img.shields.io/badge/models-48%E5%AE%B6%E5%8E%82%E5%95%86%2C1700%2B%E6%A8%A1%E5%9E%8B-7C6CFF.svg)](#模型覆盖)

**下载** · [官网](https://justningjx.github.io/prism/) ·
[Windows](https://github.com/justningjx/prism/releases) ·
[macOS](https://github.com/justningjx/prism/releases) ·
[Android](https://github.com/justningjx/prism/releases) ·
[HarmonyOS](https://github.com/justningjx/prism/releases)

</div>

---

## 这是什么

市面上的 AI 客户端大多只接一家模型。你要写代码就切 Cursor，要写作就切另一个网页，
每次都在重新适应不同的界面、不同的快捷键、不同的历史记录。

**棱镜** 把这些收进一个界面：

- **一个入口，48 家厂商** —— 从 OpenAI 到 DeepSeek，从 Kimi 到 GLM，
  全部厂商共用同一套对话界面、同一套设置、同一份历史。
- **一个模型清单，1700+ 个模型** —— 且这份清单是**自动生成**的：
  模型目录来自 [models.dev](https://models.dev/) 社区数据库，
  新模型上线后重新跑一次生成脚本即可同步，CI 会检查是否过期。
- **一个蜂群** —— 同一个问题并行发给 N 个模型，并排看完它们的回答，
  再由其中一个模型综合出最终答案。这是 aeon 最核心的主张，
  在棱镜里是一个按钮。
- **零账号，零上传** —— 没有登录系统，没有服务器同步。
  密钥和对话全部留在你自己的设备上。

## 界面

```
┌────────────┬──────────────────────────┬─────────────────┐
│  棱镜 Prism │  智谱 GLM · glm-4.6      │  海外 / 国产 / 本地│
│            │                          │                 │
│  ● 对话    │  ┌────────────────────┐  │  ▼ OpenAI        │
│  ● 蜂群    │  │ 用户：帮我审这段代码  │  │  ▼ 智谱 GLM      │
│  ● 设置    │  └────────────────────┘  │  ▼ DeepSeek      │
│            │  ┌────────────────────┐  │  ▼ Kimi          │
│            │  │ 棱镜：这段代码有…    │  │  ▼ 通义千问       │
│            │  └────────────────────┘  │  ▼ 豆包          │
│            │                          │  …               │
│            │  ┌────────────────────┐  │                 │
│            │  │ 输入消息…      [发送] │  │                 │
│            │  └────────────────────┘  │                 │
└────────────┴──────────────────────────┴─────────────────┘
```

## 模型覆盖

<details open>
<summary><b>48 家厂商 · 1700+ 个模型</b>（点击展开完整清单）</summary>

### 海外厂商

| 厂商 | 端点 | 备注 |
|---|---|---|
| OpenAI | `api.openai.com/v1` | GPT / o-series |
| Anthropic | `api.anthropic.com/v1` | Claude，原生 Messages API |
| Google Gemini | `generativelanguage.googleapis.com/v1beta` | 原生 generateContent API |
| Google Vertex AI | `us-central1-aiplatform.googleapis.com/v1` | |
| xAI | `api.x.ai/v1` | Grok |
| Mistral | `api.mistral.ai/v1` | |
| Cohere | `api.cohere.ai/v2` | |
| Groq | `api.groq.com/openai/v1` | 低延迟 |
| OpenRouter | `openrouter.ai/api/v1` | 聚合路由 |
| Together AI | `api.together.xyz/v1` | |
| Fireworks AI | `api.fireworks.ai/inference/v1` | |
| DeepInfra | `api.deepinfra.com/v1/openai` | |
| Cerebras | `api.cerebras.ai/v1` | |
| Perplexity | `api.perplexity.ai` | |
| Upstage | `api.upstage.ai/v1` | |
| Nebius | `api.tokenfactory.nebius.com/v1` | |
| NVIDIA NIM | `integrate.api.nvidia.com/v1` | |
| Hugging Face | `router.huggingface.co/v1` | Inference Router |
| GitHub Copilot | `api.githubcopilot.com` | |
| AWS Bedrock | `bedrock-runtime.us-east-1.amazonaws.com` | |
| Azure OpenAI | `{resource}.openai.azure.com/openai/v1` | |
| Inception Labs | `api.inceptionlabs.ai/v1` | 扩散语言模型 |
| Inference | `api.inference.net/v1` | |

### 国内厂商

| 厂商 | 端点 | 备注 |
|---|---|---|
| DeepSeek 深度求索 | `api.deepseek.com` | |
| 智谱 GLM | `open.bigmodel.cn/api/paas/v4` | |
| 智谱 Z.AI（国际） | `api.z.ai/api/paas/v4` | |
| 月之暗面 Kimi | `api.moonshot.cn/v1` | 国内站 |
| Kimi 国际站 | `api.moonshot.ai/v1` | |
| 阿里云百炼 通义千问 | `dashscope.aliyuncs.com/compatible-mode/v1` | 国内站 |
| 通义千问 国际站 | `dashscope-intl.aliyuncs.com/compatible-mode/v1` | |
| 火山引擎 豆包 | `ark.cn-beijing.volces.com/api/v3` | |
| MiniMax | `api.minimax.cn/anthropic/v1` | 原生 Anthropic 方言 |
| 阶跃星辰 | `api.stepfun.com/v1` | |
| 商汤 日日新 | `token.sensenova.cn/v1` | |
| 魔搭 ModelScope | `api-inference.modelscope.cn/v1` | |
| 硅基流动 SiliconFlow | `api.siliconflow.cn/v1` | 国内站 |
| 腾讯云 MaaS 混元 | `tokenhub.tencentmaas.com/v1` | |
| 腾讯云 CodeBuddy | `api.lkeap.cloud.tencent.com/v1` | |
| AIHubMix | 聚合 | 一把钥匙调所有 |
| 国家超算互联网 SCnet | `api.scnet.cn/api/llm/v1` | |

### 本地 / 自建

| 厂商 | 端点 |
|---|---|
| Ollama | `127.0.0.1:11434/v1` |
| LM Studio | `127.0.0.1:1234/v1` |
| LocalAI | `127.0.0.1:8080/v1` |
| vLLM 自建 | `127.0.0.1:8000/v1` |
| One API / New API | 自定义 |
| 任意 OpenAI 兼容端点 | 自定义 |

</details>

### 三种 API 方言

厂商的 API 大同小异但细节各异。棱镜把它们归结为三种方言，各自一套适配器：

| 方言 | 厂商 | 差异 |
|---|---|---|
| `openai` | 绝大多数厂商 | `/chat/completions` + SSE 流式 |
| `anthropic` | Anthropic、MiniMax | `/messages`、`system` 独立字段、强制 `max_tokens`、流式事件类型不同 |
| `gemini` | Google | `/models/{model}:generateContent`、`contents`/`systemInstruction`、functionDeclarations 包装 |

用户也可以在设置里手动覆盖任意厂商的端点、方言与模型 ID。

## 下载

五端安装包都在 [Releases](https://github.com/justningjx/prism/releases)，
官网首页每个平台、每个架构都是直链，点一下直接下载：

| 平台 | 文件名 | 安装 |
|---|---|---|
| Windows | `Prism-<版本>-Windows-x64.exe` | 双击安装（NSIS） |
| macOS | `Prism-<版本>-macOS-arm64.dmg` / `-x64.dmg` | 拖入「应用程序」 |
| Linux | `Prism-<版本>-Linux-x86_64.AppImage` / `-arm64.AppImage` | 加执行权限后直接运行 |
| Linux | `Prism-<版本>-Linux-amd64.deb` / `-arm64.deb` | `sudo dpkg -i` |
| Android | `Prism-<版本>-Android.apk` | 直接安装 |
| HarmonyOS | `Prism-<版本>-HarmonyOS.hap` | `hdc install`（未签名，需开发者模式） |

> macOS 未做公证，首次打开若提示「无法验证开发者」，
> 在「系统设置 → 隐私与安全性」中点「仍要打开」即可。
>
> Linux 的 AppImage 免安装：`chmod +x Prism-*.AppImage` 后双击即可。
> x64 架构的产物文件名是 `x86_64`（electron-builder 的命名习惯）。

## 快速开始

棱镜不替你保管账号，也没有中转服务器 —— 但**装完就能用**有三条路，按省事程度排：

### 1. 本机推理（零成本 · 零配置 · 不需要任何密钥）

装一个本地推理服务，棱镜会自动发现它：

- [Ollama](https://ollama.com) —— `ollama pull llama3.3` 之后直接可用
- [LM Studio](https://lmstudio.ai) —— 图形界面里勾上 Local Server

棱镜启动时会探测本机 `11434` / `1234` / `8080` / `8000` 这几个端口，
发现哪个跑着就把哪个接上，**不用填 API Key**（本地推理本来就没有账号这回事）。

### 2. 一条命令配置

```bash
npm run setup
```

它会做三件事：

1. 探测本机跑着的推理服务，直接配好
2. 从环境变量里捡起你已有的密钥（`OPENAI_API_KEY`、`OPENROUTER_API_KEY` 等）
3. 列出各厂商的申请入口，交互式补一把

密钥只写入 `~/.prism/settings.json`（用户目录，**在仓库之外**）。
桌面端启动后会用系统钥匙串加密后重新落盘。

想先看看有什么、不改任何配置：

```bash
npm run setup:detect
```

### 3. 用带免费额度的云厂商

这些厂商提供完全免费的模型，拿一把密钥就能一直用下去：

| 厂商 | 免费内容 | 申请入口 |
|---|---|---|
| [OpenRouter](https://openrouter.ai/keys) | 14 个完全免费的模型 | https://openrouter.ai/keys |
| [Google Gemini](https://aistudio.google.com/apikey) | 免费层，额度很宽 | https://aistudio.google.com/apikey |
| [Groq](https://console.groq.com/keys) | 有免费模型 | https://console.groq.com/keys |
| [NVIDIA NIM](https://build.nvidia.com) | 27 个免费模型 | https://build.nvidia.com |
| [硅基流动](https://cloud.siliconflow.cn/account/ak) | 5 个免费模型 | https://cloud.siliconflow.cn/account/ak |

> 这张表不是手写的 —— 免费标注由 `scripts/generate-providers.py` 从
> [models.dev](https://models.dev/) 的数据自动推导（该厂商确实有
> 输入输出均为 0 定价的模型），所以不会过期。

**环境变量也可以直接用**：桌面端启动时会读 `OPENAI_API_KEY` 之类的变量，
不需要在界面里填。设置面板里提示的环境变量名与实际允许读取的变量是同一份清单。

## 自行构建

```bash
git clone https://github.com/justningjx/prism.git
cd prism
npm install

npm run build:core     # 构建核心包
npm run build:web      # 构建 Web UI
npm test               # 运行单元测试
```

四端产物：

```bash
# 桌面端（Windows / macOS / Linux）
npm run build                 # 先构建核心包与 Web UI
npm --workspace prism-desktop run build

# Android
bash scripts/prepare-android.sh          # 把 Web 产物同步到 assets/public
cd apps/mobile/android
gradle wrapper --gradle-version 8.7      # 首次：生成 wrapper
./gradlew assembleRelease

# HarmonyOS
bash scripts/prepare-harmony.sh          # 把 Web 产物同步到 rawfile
bash scripts/harmony-signing.sh          # 生成签名材料并写入 build-profile
cd apps/harmony
node ./hvigorw.mjs assembleHap --mode module -p product=default
```

更新模型目录：

```bash
python3 scripts/generate-providers.py    # 重新拉取 models.dev 并生成注册表
```

CI 会在每次提交时校验注册表是否与上游同步，过期则直接失败。

## 架构

```
packages/core/          跨端共享的核心（纯 TypeScript，无平台依赖）
  ├─ providers.ts       provider 注册表：厂商、端点、方言、模型
  ├─ adapters.ts        三种方言的请求/响应转换
  ├─ client.ts          统一 ChatClient：chat / chatStream
  ├─ agent.ts           蜂群运行时：并行 worker + 汇总
  ├─ skills.ts          SKILL.md 技能格式（兼容 aeon 生态）
  └─ data/              自动生成的 provider 注册表

apps/web/               React UI（四端共用同一套）
apps/desktop/           Electron 宿主：主进程代理 HTTP、钥匙串加密
apps/mobile/            Capacitor 宿主：原生 HTTP 插件绕过 CORS
apps/harmony/           ArkTS 宿主：ArkWeb + JavaScriptProxy 注入原生能力
website/                官网源码（唯一维护处）
docs/                   GitHub Pages 的发布目录，由 scripts/sync-website.mjs 从 website/ 同步
```

四端共用一套 UI，差异只在**宿主桥接层**（`PrismHost`）：

| 能力 | 桌面 | 安卓 | 鸿蒙 | 浏览器 |
|---|---|---|---|---|
| HTTP | 主进程 fetch（无 CORS 限制） | CapacitorHttp | 原生 http 模块 | 浏览器 fetch |
| 存储 | `~/.prism/settings.json` + 钥匙串 | Preferences | Preferences | localStorage |
| 技能 | 读取 `~/.prism/skills/` | — | — | — |

### 为什么核心层要分方言

不同厂商的差异集中在两处：**请求体形状**和**流式增量格式**。
把这两处各写一次适配器（`adapters.ts`），上层就只需要面对统一的
`ChatChunk { delta, reasoning, toolCalls, usage }`，
新增一家厂商通常只需要往注册表里加一行。

## 持续集成

`.github/workflows/` 下有三个工作流：

| 工作流 | 触发 | 作用 |
|---|---|---|
| `ci.yml` | push / PR 到 main | 类型检查、单元测试、桌面端构建校验、鸿蒙配置 schema 校验、provider 注册表新鲜度校验 |
| `release.yml` | 打 tag 或手动触发 | 在 ubuntu / windows / macOS runner 上并行构建四端产物，统一上传到 Releases |
| `deploy-website.yml` | 官网或注册表变更 | 重新生成官网数据后部署到 GitHub Pages |

Release 工作流的六个 job：

```
build-web ──┬──> build-windows  ──┐
            ├──> build-macos    ──┤
            ├──> build-android  ──┼──> publish ──> Releases
            └──> build-harmony  ──┘
```

几个值得知道的实现细节：

- **provider 注册表是生成的**，不是手写的。`scripts/generate-providers.py` 从
  [models.dev](https://models.dev/) 拉取数据，生成结果提交进仓库。
  CI 用仓库里的数据快照重新生成一遍并比对 —— 快照入库让校验是确定性的，
  不依赖网络，上游数据每天变化也不会让 CI 天天变红。
  想更新模型清单：`python3 scripts/generate-providers.py --refresh`
- **桌面端不依赖 `.bin` 链接**。npm workspaces 会把 electron-builder 提升到仓库根，
  子目录里 `.bin/electron-builder` 未必有链接，因此用 `build-electron.mjs`
  直接调 CLI。
- **鸿蒙的 hvigor 没有 bin 字段**，入口是包内的 `bin/hvigor.js`，
  工程里自带 `apps/harmony/hvigorw.mjs` 包装它。
- **官网数据是生成的，不是手写的**。`scripts/generate-website-models.mjs` 从
  packages/core 的 provider 注册表生成厂商清单与统计数字，并同步 index.html 里
  `data-stat` 占位符的初始值（JS 执行前就能看到正确数字）。
  `scripts/sync-website.mjs` 负责把 website/ 同步到 docs/。
  部署工作流会在部署前重新跑一遍这两个脚本，所以官网永远与注册表一致。
- **校验工具在依赖缺失时必须硬失败**。`scripts/validate-harmony-config.mjs`
  找不到 hvigor 的 schema 会直接报错退出，而不是静默跳过 ——
  后者会让 CI 显示"全部通过"，但其实一行 schema 校验都没跑。
- **四端的 Web UI 是同一份构建产物**，桌面端落到 `apps/desktop/renderer`，
  安卓落到 `assets/public`，鸿蒙落到 `rawfile`。

## 致谢

- [aeon](https://github.com/aeonfun/aeon) —— 「让每个想法都有自己的蜂群」，
  棱镜的蜂群模式与技能格式都来自这个项目的启发。
- [models.dev](https://models.dev/) —— 开放模型目录，provider 注册表的数据源。
- [Capacitor](https://capacitorjs.com/) · [Electron](https://www.electronjs.org/) ·
  [ArkWeb](https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/web-component-overview-0000001814514326-V5)

## 许可证

[MIT](LICENSE) © Prism Contributors
