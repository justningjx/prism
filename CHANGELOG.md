# Changelog

本项目遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]
### 新增

- **扫描到的模型自动归位到对应厂商**：以前发现的所有云端模型都归到「自定义」，
  用户看到的是匿名入口，还得自己填端点；现在按端点识别 ——
  腾讯云订阅端点归到内嵌的 Token Plan，DeepSeek / OpenAI / Kimi 等各自归位。
  所以在 WorkBuddy 里配好的 Token Plan 模型，扫描后直接就能用，密钥也一并带过来。
- **自动选择可用模型**：配好密钥后不用再自己去下拉框里挑，默认的 openai/gpt-4o
  往往根本没配，一打开就是「未配置密钥」。

- **内嵌腾讯云 Token Plan 通道**：WorkBuddy 用的就是这套订阅。棱镜现在内置了它 ——
  端点 `https://tokenhub.tencentmaas.com/plan/v3`，OpenAI 兼容，22 个模型
  （混元 Hy4 / GLM-5.4 / Kimi K3 / DeepSeek V4 / MiniMax M3 …）。
  首启引导页把它放在第 0 位并标为「推荐」，设置面板里直接给出取密钥的链接，
  密钥输入框旁还会提示环境变量里是否已有密钥并支持一键采用。
  注意订阅走 `/plan/v3`、按量计费走 `/v1`，两者不能混用。
- **provider 卡片新增「获取 API Key」链接**：不用再自己去搜文档。


### 修复

- **Android APK 打开是个网页**（用户反馈）：APK 里缺 `assets/capacitor.config.json`，
  Capacitor 读不到配置就回退到默认地址 `https://localhost` —— 于是加载的是网页而不是应用界面。
  同时缺 `capacitor.plugins.json`，CapacitorHttp / Preferences 等插件全部无法注册，
  界面能打开但一个 API 都发不出去。
  根因是 `scripts/prepare-android.sh` 只拷了 web 产物，没生成 Capacitor 的运行时资源。
  修法：新增 `scripts/generate-capacitor-assets.mjs`（不依赖 `cap sync`，
  且会校验插件类在 node_modules 里真实存在），并新增 `scripts/verify-apk.mjs`
  在 CI 里构建完立刻校验 APK —— 缺文件直接让构建失败，别等用户装到手机上才发现。

### 新增

- **跨端共享（配对码）**：电脑端配好的模型，手机上不用再输一遍密钥。
  桌面端在「设置 → 跨端共享」用配对密码把配置加密成一串文本（PBKDF2 + AES-GCM，端到端），
  手机粘贴同一个密码即可导入。没有账号系统，也没有服务器。
- **扫描本机已配置的模型**：一键读取 WorkBuddy / CodeBuddy、千问办公、Kimi、小艺
  等助手的 `models.json`，把里面配好的模型导入棱镜 —— 只读文件，不改它们的配置。
- Android 工程现在会生成 `capacitor.config.json` 与
  `capacitor.plugins.json`，且 APK 构建后有自动校验。


### 新增

- **开箱即用**：首启引导页自动探测本机推理服务（Ollama / LM Studio / LocalAI / vLLM），
  发现即接入，不需要填 API Key。
- **`npm run setup` 本地配置向导**：探测本地服务 → 从环境变量捡密钥 → 交互式补一把。
  密钥只写入 `~/.prism/settings.json`（仓库之外），`npm run setup:detect` 可只看探测结果。
- **注册表新增 `auth` 与 `free` 字段**：
  - `auth: none` —— 本地推理不需要密钥。此前错误地要求 `OLLAMA_API_KEY`，
    把唯一零成本的上手路径堵死了。
  - `free: local | trial` —— 零成本 / 有免费模型。标注由 models.dev 的数据自动推导
    （该厂商确实有输入输出均为 0 定价的模型），不是手写清单，不会过期。
- **桌面端环境变量兜底接通**：此前 UI 提示「或设置环境变量 X」，但代码从未真正读取环境变量。
  现在通过 IPC 按名读取（白名单校验，不暴露整个 process.env）。
- **`npm run test:local`**：在没有 esbuild 的环境里跑 core 测试（tsc 编译 + node --test）。

### 修复

- 设置面板区分免密钥厂商：本地推理不再显示空的 API Key 输入框，改为说明文字；
  厂商按「零成本 → 有免费模型 → 需付费」排序。
- 官网厂商清单解析改为逐字段提取 —— 此前一条大正则依赖字段顺序，
  注册表新增字段后会静默解析出 0 家厂商。现改为切块 + 逐字段，
  并加了「解析数量必须与注册表块数一致」的自检。
- 桌面端设置文件用 `enc` 标记区分密文与明文 —— `npm run setup` 写的明文密钥
  此前会被当成密文而无法解密。

## [0.1.0] — 2026-12-02

首个版本。

### 新增

- **多模型接入层**
  - 内置 48 家厂商、1700+ 个模型，覆盖 OpenAI、Anthropic、Google Gemini、
    DeepSeek、智谱 GLM、Kimi、通义千问、豆包、MiniMax 等国内外主流厂商，
    以及 Ollama、LM Studio 等本地推理运行时
  - 三种 API 方言适配：`openai` / `anthropic` / `gemini`
  - Provider 注册表由 `scripts/generate-providers.py` 从
    [models.dev](https://models.dev/) 自动生成，CI 校验其与上游一致
  - 支持用户自定义端点、方言与模型 ID

- **蜂群模式**
  - 同一个问题并行分发给多个模型，并排查看各家回答
  - 可选自动汇总，由其中一个模型综合出最终答案

- **四端客户端**
  - Windows：NSIS 安装包（x64）
  - macOS：DMG（Apple Silicon 与 Intel 双架构）与 ZIP
  - Android：已签名 APK
  - HarmonyOS：HAP（ArkTS + ArkWeb，HarmonyOS 6.1 / API 24）

- **技能系统**
  - 兼容 aeon 的 `SKILL.md` 格式：YAML frontmatter + 提示词正文

- **自动化**
  - GitHub Actions：CI 校验、四端构建、Releases 发布、官网部署

- **官网**
  - https://justningjx.github.io/prism/
  - 下载按钮自动指向 Releases 里的最新产物

[0.1.0]: https://github.com/justningjx/prism/releases/tag/v0.1.0
