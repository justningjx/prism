/**
 * 自动生成 —— 请勿手动编辑。
 * 由 scripts/generate-website-models.mjs 从 packages/core 的 provider 注册表生成。
 */

export const REGION_LABEL = {"global":"海外","cn":"国产","local":"本地"};

/** 全部厂商 */
export const ALL_PROVIDERS = [
  {
    "id": "openai",
    "name": "OpenAI",
    "region": "global",
    "note": "GPT / o-series",
    "models": 46,
    "auth": "required"
  },
  {
    "id": "anthropic",
    "name": "Anthropic",
    "region": "global",
    "note": "Claude",
    "models": 16,
    "auth": "required"
  },
  {
    "id": "google",
    "name": "Google Gemini",
    "region": "global",
    "note": "Gemini",
    "models": 36,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "google-vertex",
    "name": "Google Vertex AI",
    "region": "global",
    "note": "Gemini on GCP",
    "models": 52,
    "auth": "required"
  },
  {
    "id": "xai",
    "name": "xAI",
    "region": "global",
    "note": "Grok",
    "models": 11,
    "auth": "required"
  },
  {
    "id": "mistral",
    "name": "Mistral",
    "region": "global",
    "note": "Mistral / Codestral",
    "models": 24,
    "auth": "required"
  },
  {
    "id": "cohere",
    "name": "Cohere",
    "region": "global",
    "note": "Command R",
    "models": 19,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "groq",
    "name": "Groq",
    "region": "global",
    "note": "\\u4f4e\\u5ef6\\u8fdf\\u63a8\\u7406",
    "models": 13,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "togetherai",
    "name": "Together AI",
    "region": "global",
    "note": "\\u5f00\\u6e90\\u6a21\\u578b\\u6258\\u7ba1",
    "models": 26,
    "auth": "required"
  },
  {
    "id": "openrouter",
    "name": "OpenRouter",
    "region": "global",
    "note": "\\u805a\\u5408\\u8def\\u7531",
    "models": 369,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "fireworks-ai",
    "name": "Fireworks AI",
    "region": "global",
    "note": "\\u4f4e\\u5ef6\\u8fdf\\u63a8\\u7406",
    "models": 42,
    "auth": "required"
  },
  {
    "id": "deepinfra",
    "name": "DeepInfra",
    "region": "global",
    "note": "\\u591a\\u6a21\\u578b\\u63a8\\u7406",
    "models": 80,
    "auth": "required"
  },
  {
    "id": "cerebras",
    "name": "Cerebras",
    "region": "global",
    "note": "\\u6676\\u5706\\u7ea7\\u63a8\\u7406",
    "models": 2,
    "auth": "required"
  },
  {
    "id": "perplexity",
    "name": "Perplexity",
    "region": "global",
    "note": "\\u8054\\u7f51\\u641c\\u7d22",
    "models": 4,
    "auth": "required"
  },
  {
    "id": "upstage",
    "name": "Upstage",
    "region": "global",
    "note": "Solar",
    "models": 2,
    "auth": "required"
  },
  {
    "id": "nebius",
    "name": "Nebius",
    "region": "global",
    "note": "Token Factory",
    "models": 24,
    "auth": "required"
  },
  {
    "id": "nvidia",
    "name": "NVIDIA NIM",
    "region": "global",
    "note": "NVIDIA \\u63a8\\u7406\\u5fae\\u670d\\u52a1",
    "models": 27,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "huggingface",
    "name": "Hugging Face",
    "region": "global",
    "note": "Inference Router",
    "models": 104,
    "auth": "required"
  },
  {
    "id": "github-copilot",
    "name": "GitHub Copilot",
    "region": "global",
    "note": "Copilot \\u6a21\\u578b",
    "models": 33,
    "auth": "required"
  },
  {
    "id": "amazon-bedrock",
    "name": "AWS Bedrock",
    "region": "global",
    "note": "Bedrock \\u591a\\u6a21\\u578b",
    "models": 211,
    "auth": "required"
  },
  {
    "id": "azure",
    "name": "Azure OpenAI",
    "region": "global",
    "note": "\\u4f01\\u4e1a\\u90e8\\u7f72",
    "models": 101,
    "auth": "required"
  },
  {
    "id": "inception",
    "name": "Inception Labs",
    "region": "global",
    "note": "\\u6269\\u6563\\u8bed\\u8a00\\u6a21\\u578b",
    "models": 4,
    "auth": "required"
  },
  {
    "id": "inference",
    "name": "Inference",
    "region": "global",
    "note": "\\u591a\\u6a21\\u578b\\u6258\\u7ba1",
    "models": 3,
    "auth": "required"
  },
  {
    "id": "github-models",
    "name": "GitHub Models",
    "region": "global",
    "note": "\\u514d\\u8d39\\u989d\\u5ea6",
    "models": 4,
    "auth": "required"
  },
  {
    "id": "deepseek",
    "name": "DeepSeek \\u6df1\\u5ea6\\u6c42\\u7d22",
    "region": "cn",
    "note": "\\u6df1\\u5ea6\\u6c42\\u7d22",
    "models": 4,
    "auth": "required"
  },
  {
    "id": "zhipuai",
    "name": "\\u667a\\u8c31 GLM",
    "region": "cn",
    "note": "GLM \\u7cfb\\u5217",
    "models": 18,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "zai",
    "name": "\\u667a\\u8c31 Z.AI",
    "region": "cn",
    "note": "GLM \\u56fd\\u9645\\u7ad9",
    "models": 20,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "moonshotai-cn",
    "name": "\\u6708\\u4e4b\\u6697\\u9762 Kimi",
    "region": "cn",
    "note": "Kimi K2/K3",
    "models": 6,
    "auth": "required"
  },
  {
    "id": "moonshotai",
    "name": "Kimi \\u56fd\\u9645\\u7ad9",
    "region": "cn",
    "note": "Kimi \\u56fd\\u9645\\u7ad9",
    "models": 6,
    "auth": "required"
  },
  {
    "id": "alibaba-cn",
    "name": "\\u963f\\u91cc\\u4e91\\u767e\\u70bc \\u901a\\u4e49\\u5343\\u95ee",
    "region": "cn",
    "note": "Qwen \\u7cfb\\u5217",
    "models": 58,
    "auth": "required"
  },
  {
    "id": "alibaba",
    "name": "\\u963f\\u91cc\\u4e91\\u767e\\u70bc \\u56fd\\u9645\\u7ad9",
    "region": "cn",
    "note": "Qwen \\u56fd\\u9645\\u7ad9",
    "models": 47,
    "auth": "required"
  },
  {
    "id": "volcengine",
    "name": "\\u706b\\u5c71\\u5f15\\u64ce \\u8c46\\u5305",
    "region": "cn",
    "note": "Doubao \\u7cfb\\u5217",
    "models": 18,
    "auth": "required"
  },
  {
    "id": "minimax-cn",
    "name": "MiniMax",
    "region": "cn",
    "note": "MiniMax M \\u7cfb\\u5217",
    "models": 8,
    "auth": "required"
  },
  {
    "id": "stepfun",
    "name": "\\u9636\\u8dc3\\u661f\\u8fb0",
    "region": "cn",
    "note": "Step \\u7cfb\\u5217",
    "models": 10,
    "auth": "required"
  },
  {
    "id": "sensenova",
    "name": "\\u5546\\u6c64 \\u65e5\\u65e5\\u65b0",
    "region": "cn",
    "note": "SenseNova",
    "models": 6,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "modelscope",
    "name": "\\u9b54\\u642d ModelScope",
    "region": "cn",
    "note": "\\u963f\\u91cc\\u5f00\\u6e90\\u6258\\u7ba1",
    "models": 7,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "siliconflow-cn",
    "name": "\\u7845\\u57fa\\u6d41\\u52a8 SiliconFlow",
    "region": "cn",
    "note": "\\u56fd\\u4ea7\\u6a21\\u578b\\u805a\\u5408",
    "models": 37,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "siliconflow",
    "name": "SiliconFlow \\u56fd\\u9645\\u7ad9",
    "region": "cn",
    "note": "\\u56fd\\u4ea7\\u6a21\\u578b\\u805a\\u5408",
    "models": 57,
    "auth": "required"
  },
  {
    "id": "tencent-tokenhub",
    "name": "\\u817e\\u8baf\\u4e91 MaaS \\u6df7\\u5143",
    "region": "cn",
    "note": "Hunyuan / MiMo",
    "models": 26,
    "auth": "required"
  },
  {
    "id": "tencent-coding-plan",
    "name": "\\u817e\\u8baf\\u4e91 CodeBuddy",
    "region": "cn",
    "note": "\\u4ee3\\u7801\\u6a21\\u578b",
    "models": 1,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "tencent-token-plan",
    "name": "\\u817e\\u8baf\\u4e91 Token Plan",
    "region": "cn",
    "note": "WorkBuddy \\u8ba2\\u9605 \\u00b7 \\u6df7\\u5143/GLM/Kimi/DeepSeek",
    "models": 22,
    "auth": "required"
  },
  {
    "id": "aihubmix",
    "name": "AIHubMix \\u805a\\u5408",
    "region": "cn",
    "note": "\\u4e00\\u952e\\u805a\\u5408\\u56fd\\u5185\\u5916",
    "models": 147,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "scnet-token-plan",
    "name": "\\u56fd\\u5bb6\\u8d85\\u7b97\\u4e92\\u8054\\u7f51 SCnet",
    "region": "cn",
    "note": "\\u56fd\\u4ea7\\u7b97\\u529b",
    "models": 19,
    "auth": "required",
    "free": "trial"
  },
  {
    "id": "ollama",
    "name": "Ollama \\u672c\\u5730",
    "region": "local",
    "note": "\\u672c\\u5730\\u63a8\\u7406",
    "models": 5,
    "auth": "none",
    "free": "local"
  },
  {
    "id": "lmstudio",
    "name": "LM Studio \\u672c\\u5730",
    "region": "local",
    "note": "\\u672c\\u5730\\u63a8\\u7406",
    "models": 3,
    "auth": "none",
    "free": "local"
  },
  {
    "id": "localai",
    "name": "LocalAI \\u672c\\u5730",
    "region": "local",
    "note": "\\u672c\\u5730\\u63a8\\u7406",
    "models": 3,
    "auth": "none",
    "free": "local"
  },
  {
    "id": "vllm",
    "name": "vLLM \\u81ea\\u5efa",
    "region": "local",
    "note": "\\u81ea\\u5efa\\u63a8\\u7406\\u670d\\u52a1",
    "models": 2,
    "auth": "none",
    "free": "local"
  },
  {
    "id": "one-api",
    "name": "One API / New API \\u81ea\\u5efa",
    "region": "local",
    "note": "\\u81ea\\u5efa\\u7f51\\u5173",
    "models": 6,
    "auth": "optional"
  },
  {
    "id": "custom",
    "name": "\\u81ea\\u5b9a\\u4e49 OpenAI \\u517c\\u5bb9\\u7aef\\u70b9",
    "region": "local",
    "note": "\\u4efb\\u610f\\u517c\\u5bb9\\u7aef\\u70b9",
    "models": 4,
    "auth": "optional"
  }
];

/** 海外厂商：name + 说明 */
export const GLOBAL_PROVIDERS = [
    ["OpenAI", "GPT / o-series", ""],
    ["Anthropic", "Claude", ""],
    ["Google Gemini", "Gemini", "有免费模型"],
    ["Google Vertex AI", "Gemini on GCP", ""],
    ["xAI", "Grok", ""],
    ["Mistral", "Mistral / Codestral", ""],
    ["Cohere", "Command R", "有免费模型"],
    ["Groq", "\u4f4e\u5ef6\u8fdf\u63a8\u7406", "有免费模型"],
    ["Together AI", "\u5f00\u6e90\u6a21\u578b\u6258\u7ba1", ""],
    ["OpenRouter", "\u805a\u5408\u8def\u7531", "有免费模型"],
    ["Fireworks AI", "\u4f4e\u5ef6\u8fdf\u63a8\u7406", ""],
    ["DeepInfra", "\u591a\u6a21\u578b\u63a8\u7406", ""],
    ["Cerebras", "\u6676\u5706\u7ea7\u63a8\u7406", ""],
    ["Perplexity", "\u8054\u7f51\u641c\u7d22", ""],
    ["Upstage", "Solar", ""],
    ["Nebius", "Token Factory", ""],
    ["NVIDIA NIM", "NVIDIA \u63a8\u7406\u5fae\u670d\u52a1", "有免费模型"],
    ["Hugging Face", "Inference Router", ""],
    ["GitHub Copilot", "Copilot \u6a21\u578b", ""],
    ["AWS Bedrock", "Bedrock \u591a\u6a21\u578b", ""],
    ["Azure OpenAI", "\u4f01\u4e1a\u90e8\u7f72", ""],
    ["Inception Labs", "\u6269\u6563\u8bed\u8a00\u6a21\u578b", ""],
    ["Inference", "\u591a\u6a21\u578b\u6258\u7ba1", ""],
    ["GitHub Models", "\u514d\u8d39\u989d\u5ea6", ""],
];

/** 国内厂商：name + 说明 */
export const CN_PROVIDERS = [
    ["DeepSeek \u6df1\u5ea6\u6c42\u7d22", "\u6df1\u5ea6\u6c42\u7d22", ""],
    ["\u667a\u8c31 GLM", "GLM \u7cfb\u5217", "有免费模型"],
    ["\u667a\u8c31 Z.AI", "GLM \u56fd\u9645\u7ad9", "有免费模型"],
    ["\u6708\u4e4b\u6697\u9762 Kimi", "Kimi K2/K3", ""],
    ["Kimi \u56fd\u9645\u7ad9", "Kimi \u56fd\u9645\u7ad9", ""],
    ["\u963f\u91cc\u4e91\u767e\u70bc \u901a\u4e49\u5343\u95ee", "Qwen \u7cfb\u5217", ""],
    ["\u963f\u91cc\u4e91\u767e\u70bc \u56fd\u9645\u7ad9", "Qwen \u56fd\u9645\u7ad9", ""],
    ["\u706b\u5c71\u5f15\u64ce \u8c46\u5305", "Doubao \u7cfb\u5217", ""],
    ["MiniMax", "MiniMax M \u7cfb\u5217", ""],
    ["\u9636\u8dc3\u661f\u8fb0", "Step \u7cfb\u5217", ""],
    ["\u5546\u6c64 \u65e5\u65e5\u65b0", "SenseNova", "有免费模型"],
    ["\u9b54\u642d ModelScope", "\u963f\u91cc\u5f00\u6e90\u6258\u7ba1", "有免费模型"],
    ["\u7845\u57fa\u6d41\u52a8 SiliconFlow", "\u56fd\u4ea7\u6a21\u578b\u805a\u5408", "有免费模型"],
    ["SiliconFlow \u56fd\u9645\u7ad9", "\u56fd\u4ea7\u6a21\u578b\u805a\u5408", ""],
    ["\u817e\u8baf\u4e91 MaaS \u6df7\u5143", "Hunyuan / MiMo", ""],
    ["\u817e\u8baf\u4e91 CodeBuddy", "\u4ee3\u7801\u6a21\u578b", "有免费模型"],
    ["\u817e\u8baf\u4e91 Token Plan", "WorkBuddy \u8ba2\u9605 \u00b7 \u6df7\u5143/GLM/Kimi/DeepSeek", ""],
    ["AIHubMix \u805a\u5408", "\u4e00\u952e\u805a\u5408\u56fd\u5185\u5916", "有免费模型"],
    ["\u56fd\u5bb6\u8d85\u7b97\u4e92\u8054\u7f51 SCnet", "\u56fd\u4ea7\u7b97\u529b", "有免费模型"],
];

/** 本地 / 自建厂商 */
export const LOCAL_PROVIDERS = [
    ["Ollama \u672c\u5730", "\u672c\u5730\u63a8\u7406", "零成本 · 免密钥"],
    ["LM Studio \u672c\u5730", "\u672c\u5730\u63a8\u7406", "零成本 · 免密钥"],
    ["LocalAI \u672c\u5730", "\u672c\u5730\u63a8\u7406", "零成本 · 免密钥"],
    ["vLLM \u81ea\u5efa", "\u81ea\u5efa\u63a8\u7406\u670d\u52a1", "零成本 · 免密钥"],
    ["One API / New API \u81ea\u5efa", "\u81ea\u5efa\u7f51\u5173", ""],
    ["\u81ea\u5b9a\u4e49 OpenAI \u517c\u5bb9\u7aef\u70b9", "\u4efb\u610f\u517c\u5bb9\u7aef\u70b9", ""],
];

export const STATS = {
  providers: 49,
  models: 1793,
  global: 24,
  cn: 19,
  local: 6,
};
