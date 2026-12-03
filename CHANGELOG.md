# Changelog

本项目遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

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
