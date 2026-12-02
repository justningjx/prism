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
    "models": 46
  },
  {
    "id": "anthropic",
    "name": "Anthropic",
    "region": "global",
    "note": "Claude",
    "models": 16
  },
  {
    "id": "google",
    "name": "Google Gemini",
    "region": "global",
    "note": "Gemini",
    "models": 36
  },
  {
    "id": "google-vertex",
    "name": "Google Vertex AI",
    "region": "global",
    "note": "Gemini on GCP",
    "models": 52
  },
  {
    "id": "xai",
    "name": "xAI",
    "region": "global",
    "note": "Grok",
    "models": 11
  },
  {
    "id": "mistral",
    "name": "Mistral",
    "region": "global",
    "note": "Mistral / Codestral",
    "models": 24
  },
  {
    "id": "cohere",
    "name": "Cohere",
    "region": "global",
    "note": "Command R",
    "models": 19
  },
  {
    "id": "groq",
    "name": "Groq",
    "region": "global",
    "note": "\\u4f4e\\u5ef6\\u8fdf\\u63a8\\u7406",
    "models": 13
  },
  {
    "id": "togetherai",
    "name": "Together AI",
    "region": "global",
    "note": "\\u5f00\\u6e90\\u6a21\\u578b\\u6258\\u7ba1",
    "models": 26
  },
  {
    "id": "openrouter",
    "name": "OpenRouter",
    "region": "global",
    "note": "\\u805a\\u5408\\u8def\\u7531",
    "models": 369
  },
  {
    "id": "fireworks-ai",
    "name": "Fireworks AI",
    "region": "global",
    "note": "\\u4f4e\\u5ef6\\u8fdf\\u63a8\\u7406",
    "models": 42
  },
  {
    "id": "deepinfra",
    "name": "DeepInfra",
    "region": "global",
    "note": "\\u591a\\u6a21\\u578b\\u63a8\\u7406",
    "models": 80
  },
  {
    "id": "cerebras",
    "name": "Cerebras",
    "region": "global",
    "note": "\\u6676\\u5706\\u7ea7\\u63a8\\u7406",
    "models": 2
  },
  {
    "id": "perplexity",
    "name": "Perplexity",
    "region": "global",
    "note": "\\u8054\\u7f51\\u641c\\u7d22",
    "models": 4
  },
  {
    "id": "upstage",
    "name": "Upstage",
    "region": "global",
    "note": "Solar",
    "models": 2
  },
  {
    "id": "nebius",
    "name": "Nebius",
    "region": "global",
    "note": "Token Factory",
    "models": 24
  },
  {
    "id": "nvidia",
    "name": "NVIDIA NIM",
    "region": "global",
    "note": "NVIDIA \\u63a8\\u7406\\u5fae\\u670d\\u52a1",
    "models": 27
  },
  {
    "id": "huggingface",
    "name": "Hugging Face",
    "region": "global",
    "note": "Inference Router",
    "models": 104
  },
  {
    "id": "github-copilot",
    "name": "GitHub Copilot",
    "region": "global",
    "note": "Copilot \\u6a21\\u578b",
    "models": 33
  },
  {
    "id": "amazon-bedrock",
    "name": "AWS Bedrock",
    "region": "global",
    "note": "Bedrock \\u591a\\u6a21\\u578b",
    "models": 211
  },
  {
    "id": "azure",
    "name": "Azure OpenAI",
    "region": "global",
    "note": "\\u4f01\\u4e1a\\u90e8\\u7f72",
    "models": 101
  },
  {
    "id": "inception",
    "name": "Inception Labs",
    "region": "global",
    "note": "\\u6269\\u6563\\u8bed\\u8a00\\u6a21\\u578b",
    "models": 4
  },
  {
    "id": "inference",
    "name": "Inference",
    "region": "global",
    "note": "\\u591a\\u6a21\\u578b\\u6258\\u7ba1",
    "models": 3
  },
  {
    "id": "github-models",
    "name": "GitHub Models",
    "region": "global",
    "note": "\\u514d\\u8d39\\u989d\\u5ea6",
    "models": 4
  },
  {
    "id": "deepseek",
    "name": "DeepSeek \\u6df1\\u5ea6\\u6c42\\u7d22",
    "region": "cn",
    "note": "\\u6df1\\u5ea6\\u6c42\\u7d22",
    "models": 4
  },
  {
    "id": "zhipuai",
    "name": "\\u667a\\u8c31 GLM",
    "region": "cn",
    "note": "GLM \\u7cfb\\u5217",
    "models": 18
  },
  {
    "id": "zai",
    "name": "\\u667a\\u8c31 Z.AI",
    "region": "cn",
    "note": "GLM \\u56fd\\u9645\\u7ad9",
    "models": 20
  },
  {
    "id": "moonshotai-cn",
    "name": "\\u6708\\u4e4b\\u6697\\u9762 Kimi",
    "region": "cn",
    "note": "Kimi K2/K3",
    "models": 6
  },
  {
    "id": "moonshotai",
    "name": "Kimi \\u56fd\\u9645\\u7ad9",
    "region": "cn",
    "note": "Kimi \\u56fd\\u9645\\u7ad9",
    "models": 6
  },
  {
    "id": "alibaba-cn",
    "name": "\\u963f\\u91cc\\u4e91\\u767e\\u70bc \\u901a\\u4e49\\u5343\\u95ee",
    "region": "cn",
    "note": "Qwen \\u7cfb\\u5217",
    "models": 58
  },
  {
    "id": "alibaba",
    "name": "\\u963f\\u91cc\\u4e91\\u767e\\u70bc \\u56fd\\u9645\\u7ad9",
    "region": "cn",
    "note": "Qwen \\u56fd\\u9645\\u7ad9",
    "models": 47
  },
  {
    "id": "volcengine",
    "name": "\\u706b\\u5c71\\u5f15\\u64ce \\u8c46\\u5305",
    "region": "cn",
    "note": "Doubao \\u7cfb\\u5217",
    "models": 18
  },
  {
    "id": "minimax-cn",
    "name": "MiniMax",
    "region": "cn",
    "note": "MiniMax M \\u7cfb\\u5217",
    "models": 8
  },
  {
    "id": "stepfun",
    "name": "\\u9636\\u8dc3\\u661f\\u8fb0",
    "region": "cn",
    "note": "Step \\u7cfb\\u5217",
    "models": 10
  },
  {
    "id": "sensenova",
    "name": "\\u5546\\u6c64 \\u65e5\\u65e5\\u65b0",
    "region": "cn",
    "note": "SenseNova",
    "models": 6
  },
  {
    "id": "modelscope",
    "name": "\\u9b54\\u642d ModelScope",
    "region": "cn",
    "note": "\\u963f\\u91cc\\u5f00\\u6e90\\u6258\\u7ba1",
    "models": 7
  },
  {
    "id": "siliconflow-cn",
    "name": "\\u7845\\u57fa\\u6d41\\u52a8 SiliconFlow",
    "region": "cn",
    "note": "\\u56fd\\u4ea7\\u6a21\\u578b\\u805a\\u5408",
    "models": 37
  },
  {
    "id": "siliconflow",
    "name": "SiliconFlow \\u56fd\\u9645\\u7ad9",
    "region": "cn",
    "note": "\\u56fd\\u4ea7\\u6a21\\u578b\\u805a\\u5408",
    "models": 57
  },
  {
    "id": "tencent-tokenhub",
    "name": "\\u817e\\u8baf\\u4e91 MaaS \\u6df7\\u5143",
    "region": "cn",
    "note": "Hunyuan / MiMo",
    "models": 26
  },
  {
    "id": "tencent-coding-plan",
    "name": "\\u817e\\u8baf\\u4e91 CodeBuddy",
    "region": "cn",
    "note": "\\u4ee3\\u7801\\u6a21\\u578b",
    "models": 1
  },
  {
    "id": "aihubmix",
    "name": "AIHubMix \\u805a\\u5408",
    "region": "cn",
    "note": "\\u4e00\\u952e\\u805a\\u5408\\u56fd\\u5185\\u5916",
    "models": 147
  },
  {
    "id": "scnet-token-plan",
    "name": "\\u56fd\\u5bb6\\u8d85\\u7b97\\u4e92\\u8054\\u7f51 SCnet",
    "region": "cn",
    "note": "\\u56fd\\u4ea7\\u7b97\\u529b",
    "models": 19
  },
  {
    "id": "ollama",
    "name": "Ollama \\u672c\\u5730",
    "region": "local",
    "note": "\\u672c\\u5730\\u63a8\\u7406",
    "models": 5
  },
  {
    "id": "lmstudio",
    "name": "LM Studio \\u672c\\u5730",
    "region": "local",
    "note": "\\u672c\\u5730\\u63a8\\u7406",
    "models": 3
  },
  {
    "id": "localai",
    "name": "LocalAI \\u672c\\u5730",
    "region": "local",
    "note": "\\u672c\\u5730\\u63a8\\u7406",
    "models": 3
  },
  {
    "id": "vllm",
    "name": "vLLM \\u81ea\\u5efa",
    "region": "local",
    "note": "\\u81ea\\u5efa\\u63a8\\u7406\\u670d\\u52a1",
    "models": 2
  },
  {
    "id": "one-api",
    "name": "One API / New API \\u81ea\\u5efa",
    "region": "local",
    "note": "\\u81ea\\u5efa\\u7f51\\u5173",
    "models": 6
  },
  {
    "id": "custom",
    "name": "\\u81ea\\u5b9a\\u4e49 OpenAI \\u517c\\u5bb9\\u7aef\\u70b9",
    "region": "local",
    "note": "\\u4efb\\u610f\\u517c\\u5bb9\\u7aef\\u70b9",
    "models": 4
  }
];

/** 海外厂商：name + 说明 */
export const GLOBAL_PROVIDERS = [
    ["OpenAI", "GPT / o-series"],
    ["Anthropic", "Claude"],
    ["Google Gemini", "Gemini"],
    ["Google Vertex AI", "Gemini on GCP"],
    ["xAI", "Grok"],
    ["Mistral", "Mistral / Codestral"],
    ["Cohere", "Command R"],
    ["Groq", "\u4f4e\u5ef6\u8fdf\u63a8\u7406"],
    ["Together AI", "\u5f00\u6e90\u6a21\u578b\u6258\u7ba1"],
    ["OpenRouter", "\u805a\u5408\u8def\u7531"],
    ["Fireworks AI", "\u4f4e\u5ef6\u8fdf\u63a8\u7406"],
    ["DeepInfra", "\u591a\u6a21\u578b\u63a8\u7406"],
    ["Cerebras", "\u6676\u5706\u7ea7\u63a8\u7406"],
    ["Perplexity", "\u8054\u7f51\u641c\u7d22"],
    ["Upstage", "Solar"],
    ["Nebius", "Token Factory"],
    ["NVIDIA NIM", "NVIDIA \u63a8\u7406\u5fae\u670d\u52a1"],
    ["Hugging Face", "Inference Router"],
    ["GitHub Copilot", "Copilot \u6a21\u578b"],
    ["AWS Bedrock", "Bedrock \u591a\u6a21\u578b"],
    ["Azure OpenAI", "\u4f01\u4e1a\u90e8\u7f72"],
    ["Inception Labs", "\u6269\u6563\u8bed\u8a00\u6a21\u578b"],
    ["Inference", "\u591a\u6a21\u578b\u6258\u7ba1"],
    ["GitHub Models", "\u514d\u8d39\u989d\u5ea6"],
];

/** 国内厂商：name + 说明 */
export const CN_PROVIDERS = [
    ["DeepSeek \u6df1\u5ea6\u6c42\u7d22", "\u6df1\u5ea6\u6c42\u7d22"],
    ["\u667a\u8c31 GLM", "GLM \u7cfb\u5217"],
    ["\u667a\u8c31 Z.AI", "GLM \u56fd\u9645\u7ad9"],
    ["\u6708\u4e4b\u6697\u9762 Kimi", "Kimi K2/K3"],
    ["Kimi \u56fd\u9645\u7ad9", "Kimi \u56fd\u9645\u7ad9"],
    ["\u963f\u91cc\u4e91\u767e\u70bc \u901a\u4e49\u5343\u95ee", "Qwen \u7cfb\u5217"],
    ["\u963f\u91cc\u4e91\u767e\u70bc \u56fd\u9645\u7ad9", "Qwen \u56fd\u9645\u7ad9"],
    ["\u706b\u5c71\u5f15\u64ce \u8c46\u5305", "Doubao \u7cfb\u5217"],
    ["MiniMax", "MiniMax M \u7cfb\u5217"],
    ["\u9636\u8dc3\u661f\u8fb0", "Step \u7cfb\u5217"],
    ["\u5546\u6c64 \u65e5\u65e5\u65b0", "SenseNova"],
    ["\u9b54\u642d ModelScope", "\u963f\u91cc\u5f00\u6e90\u6258\u7ba1"],
    ["\u7845\u57fa\u6d41\u52a8 SiliconFlow", "\u56fd\u4ea7\u6a21\u578b\u805a\u5408"],
    ["SiliconFlow \u56fd\u9645\u7ad9", "\u56fd\u4ea7\u6a21\u578b\u805a\u5408"],
    ["\u817e\u8baf\u4e91 MaaS \u6df7\u5143", "Hunyuan / MiMo"],
    ["\u817e\u8baf\u4e91 CodeBuddy", "\u4ee3\u7801\u6a21\u578b"],
    ["AIHubMix \u805a\u5408", "\u4e00\u952e\u805a\u5408\u56fd\u5185\u5916"],
    ["\u56fd\u5bb6\u8d85\u7b97\u4e92\u8054\u7f51 SCnet", "\u56fd\u4ea7\u7b97\u529b"],
];

/** 本地 / 自建厂商 */
export const LOCAL_PROVIDERS = [
    ["Ollama \u672c\u5730", "\u672c\u5730\u63a8\u7406"],
    ["LM Studio \u672c\u5730", "\u672c\u5730\u63a8\u7406"],
    ["LocalAI \u672c\u5730", "\u672c\u5730\u63a8\u7406"],
    ["vLLM \u81ea\u5efa", "\u81ea\u5efa\u63a8\u7406\u670d\u52a1"],
    ["One API / New API \u81ea\u5efa", "\u81ea\u5efa\u7f51\u5173"],
    ["\u81ea\u5b9a\u4e49 OpenAI \u517c\u5bb9\u7aef\u70b9", "\u4efb\u610f\u517c\u5bb9\u7aef\u70b9"],
];

export const STATS = {
  providers: 48,
  models: 1771,
  global: 24,
  cn: 18,
  local: 6,
};
