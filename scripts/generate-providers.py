#!/usr/bin/env python3
"""Generate packages/core/src/data/providers.generated.ts from models.dev + curated overrides.

Source of truth:
  - models.dev/api.json  (community-maintained model/provider registry)
  - curated overrides    (CN providers absent from models.dev, plus local runtimes)

Run:  python3 scripts/generate-providers.py
"""
import gzip
import json
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "packages", "core", "src", "data", "providers.generated.ts")
MODELS_DEV = "https://models.dev/api.json"
# 模型数据快照（gzip 压缩后入库）。
#
# 为什么要入库：models.dev 的数据每天都在变，如果 CI 每次联网重新生成，
# 校验会因为上游更新而天天失败；反过来，模型清单又会悄悄过期。
# 折中办法是把快照放进仓库 —— CI 用它做确定性校验，
# 想更新时显式跑 --refresh 并提交。
CACHE = os.path.join(ROOT, "scripts", ".models.dev.cache.json.gz")

# --- provider id -> (region, display name, baseUrl override, env vars, note) ---
# region: "global" | "cn" | "local"
CURATED = {
    "openai":            ("global", "OpenAI", "https://api.openai.com/v1", ["OPENAI_API_KEY"], "GPT / o-series"),
    "anthropic":        ("global", "Anthropic", "https://api.anthropic.com/v1", ["ANTHROPIC_API_KEY"], "Claude"),
    "google":           ("global", "Google Gemini", "https://generativelanguage.googleapis.com/v1beta", ["GEMINI_API_KEY"], "Gemini"),
    "google-vertex":    ("global", "Google Vertex AI", "https://us-central1-aiplatform.googleapis.com/v1", ["GOOGLE_APPLICATION_CREDENTIALS"], "Gemini on GCP"),
    "xai":              ("global", "xAI", "https://api.x.ai/v1", ["XAI_API_KEY"], "Grok"),
    "mistral":          ("global", "Mistral", "https://api.mistral.ai/v1", ["MISTRAL_API_KEY"], "Mistral / Codestral"),
    "cohere":           ("global", "Cohere", "https://api.cohere.ai/v2", ["COHERE_API_KEY"], "Command R"),
    "groq":             ("global", "Groq", "https://api.groq.com/openai/v1", ["GROQ_API_KEY"], "低延迟推理"),
    "togetherai":       ("global", "Together AI", "https://api.together.xyz/v1", ["TOGETHER_API_KEY"], "开源模型托管"),
    "openrouter":       ("global", "OpenRouter", "https://openrouter.ai/api/v1", ["OPENROUTER_API_KEY"], "聚合路由"),
    "fireworks-ai":     ("global", "Fireworks AI", "https://api.fireworks.ai/inference/v1", ["FIREWORKS_API_KEY"], "低延迟推理"),
    "deepinfra":        ("global", "DeepInfra", "https://api.deepinfra.com/v1/openai", ["DEEPINFRA_API_KEY"], "多模型推理"),
    "cerebras":         ("global", "Cerebras", "https://api.cerebras.ai/v1", ["CEREBRAS_API_KEY"], "晶圆级推理"),
    "perplexity":       ("global", "Perplexity", "https://api.perplexity.ai", ["PERPLEXITY_API_KEY"], "联网搜索"),
    "upstage":          ("global", "Upstage", "https://api.upstage.ai/v1", ["UPSTAGE_API_KEY"], "Solar"),
    "nebius":           ("global", "Nebius", "https://api.tokenfactory.nebius.com/v1", ["NEBIUS_API_KEY"], "Token Factory"),
    "nvidia":           ("global", "NVIDIA NIM", "https://integrate.api.nvidia.com/v1", ["NVIDIA_API_KEY"], "NVIDIA 推理微服务"),
    "huggingface":      ("global", "Hugging Face", "https://router.huggingface.co/v1", ["HF_TOKEN"], "Inference Router"),
    "github-copilot":   ("global", "GitHub Copilot", "https://api.githubcopilot.com", ["COPILOT_GITHUB_TOKEN"], "Copilot 模型"),
    "amazon-bedrock":   ("global", "AWS Bedrock", "https://bedrock-runtime.us-east-1.amazonaws.com", ["AWS_BEARER_TOKEN_BEDROCK"], "Bedrock 多模型"),
    "azure":            ("global", "Azure OpenAI", "https://{resource}.openai.azure.com/openai/v1", ["AZURE_API_KEY", "AZURE_RESOURCE_NAME"], "企业部署"),
    "inception":        ("global", "Inception Labs", "https://api.inceptionlabs.ai/v1", ["INCEPTION_API_KEY"], "扩散语言模型"),
    "inference":        ("global", "Inference", "https://api.inference.net/v1", ["INFERENCE_API_KEY"], "多模型托管"),
    "github-models":    ("global", "GitHub Models", "https://models.github.ai/inference", ["GITHUB_TOKEN"], "免费额度"),

    # ---- 中国大陆厂商 ----
    "deepseek":         ("cn", "DeepSeek 深度求索", None, ["DEEPSEEK_API_KEY"], "深度求索"),
    "zhipuai":          ("cn", "智谱 GLM", None, ["ZHIPU_API_KEY"], "GLM 系列"),
    "zai":              ("cn", "智谱 Z.AI", None, ["ZHIPU_API_KEY"], "GLM 国际站"),
    "moonshotai-cn":    ("cn", "月之暗面 Kimi", None, ["MOONSHOT_API_KEY"], "Kimi K2/K3"),
    "moonshotai":       ("cn", "Kimi 国际站", None, ["MOONSHOT_API_KEY"], "Kimi 国际站"),
    "alibaba-cn":       ("cn", "阿里云百炼 通义千问", None, ["DASHSCOPE_API_KEY"], "Qwen 系列"),
    "alibaba":          ("cn", "阿里云百炼 国际站", None, ["DASHSCOPE_API_KEY"], "Qwen 国际站"),
    "volcengine":       ("cn", "火山引擎 豆包", None, ["ARK_API_KEY"], "Doubao 系列"),
    "minimax-cn":       ("cn", "MiniMax", None, ["MINIMAX_API_KEY"], "MiniMax M 系列"),
    "stepfun":          ("cn", "阶跃星辰", None, ["STEPFUN_API_KEY"], "Step 系列"),
    "sensenova":        ("cn", "商汤 日日新", None, ["SENSENOVA_API_KEY"], "SenseNova"),
    "modelscope":       ("cn", "魔搭 ModelScope", None, ["MODELSCOPE_API_KEY"], "阿里开源托管"),
    "siliconflow-cn":   ("cn", "硅基流动 SiliconFlow", None, ["SILICONFLOW_API_KEY"], "国产模型聚合"),
    "siliconflow":      ("cn", "SiliconFlow 国际站", None, ["SILICONFLOW_API_KEY"], "国产模型聚合"),
    "tencent-tokenhub": ("cn", "腾讯云 MaaS 混元", None, ["TENCENT_TOKENHUB_KEY"], "Hunyuan / MiMo"),
    "tencent-coding-plan": ("cn", "腾讯云 CodeBuddy", None, ["TENCENT_CODE_KEY"], "代码模型"),
    # 腾讯云 Token Plan —— WorkBuddy 用的就是这套套餐。
    #
    # 与 MaaS 按量计费（/v1）的区别：Token Plan 是订阅制，走 /plan/v3。
    # 官方明确支持 Claude Code / Cursor / Cline 等工具共享套餐额度，
    # 所以作为 AI 客户端接入是套餐允许的用法。
    "tencent-token-plan": ("cn", "腾讯云 Token Plan", "https://tokenhub.tencentmaas.com/plan/v3",
                           ["TENCENT_TOKEN_PLAN_KEY"], "WorkBuddy 订阅 · 混元/GLM/Kimi/DeepSeek"),
    "aihubmix":         ("cn", "AIHubMix 聚合", None, ["AIHUBMIX_API_KEY"], "一键聚合国内外"),
    "scnet-token-plan": ("cn", "国家超算互联网 SCnet", None, ["SCNET_TOKEN_KEY"], "国产算力"),

    # ---- 本地 / 自建 ----
    "ollama":           ("local", "Ollama 本地", "http://127.0.0.1:11434/v1", ["OLLAMA_API_KEY"], "本地推理"),
    "lmstudio":         ("local", "LM Studio 本地", "http://127.0.0.1:1234/v1", ["LMSTUDIO_API_KEY"], "本地推理"),
    "localai":          ("local", "LocalAI 本地", "http://127.0.0.1:8080/v1", ["LOCALAI_API_KEY"], "本地推理"),
    "vllm":             ("local", "vLLM 自建", "http://127.0.0.1:8000/v1", ["VLLM_API_KEY"], "自建推理服务"),
    "one-api":          ("local", "One API / New API 自建", "", ["CUSTOM_API_KEY"], "自建网关"),
    "custom":           ("local", "自定义 OpenAI 兼容端点", "", ["CUSTOM_API_KEY"], "任意兼容端点"),
}

# models.dev 里 provider -> 协议方言
DIALECT_OVERRIDE = {
    "anthropic": "anthropic",
    "google": "gemini",
    "google-vertex": "gemini",
    "minimax-cn": "anthropic",
    "minimax": "anthropic",
}

# --- 免密钥的厂商 ---
#
# 本地推理跑在用户自己的机器上，本来就没有"账号"这回事，密钥是多余的。
# 历史上注册表给它们也标了 OLLAMA_API_KEY 之类的环境变量，
# 结果界面上照样要求填 API Key —— 把唯一零成本的上手路径堵死了。
#
# 注意 one-api / custom 是自建网关：它们可能需要密钥转发到上游，
# 但也允许匿名访问，所以归为 "optional" 而不是 "none"。
AUTH_NONE = {
    "ollama",
    "lmstudio",
    "localai",
    "vllm",
}

AUTH_OPTIONAL = {
    "one-api",
    "custom",
}


# 各厂商的 API Key 获取指引 —— 界面在密钥输入框旁直接给链接，
# 用户不用自己去搜文档。
DOCS_URLS = {
    "tencent-token-plan": "https://cloud.tencent.com.cn/document/product/1301/130060",
    "tencent-tokenhub": "https://cloud.tencent.com.cn/document/product/1729/104753",
    "tencent-coding-plan": "https://cloud.tencent.com.cn/document/product/1301/130119",
    "deepseek": "https://platform.deepseek.com/api_keys",
    "moonshotai-cn": "https://platform.moonshot.cn/console/api-keys",
    "alibaba-cn": "https://bailian.console.aliyun.com/",
    "zhipuai": "https://open.bigmodel.cn/usercenter/apikeys",
    "volcengine": "https://console.volcengine.com/ark/region:ark+cn-beijing/apiKey",
    "openai": "https://platform.openai.com/api-keys",
    "anthropic": "https://console.anthropic.com/settings/keys",
    "google": "https://aistudio.google.com/app/apikey",
}


def fetch_models_dev(cache_path, refresh=False):
    """读取模型数据快照。

    refresh=False（默认）：用仓库里的压缩快照，结果确定，不依赖网络。
    refresh=True：从 models.dev 拉最新数据并更新快照。
    """
    if refresh or not os.path.exists(cache_path):
        print("从 models.dev 拉取最新数据…")
        with urllib.request.urlopen(MODELS_DEV, timeout=120) as resp:
            data = json.load(resp)
        with gzip.open(cache_path, "wt", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False)
        return data
    with gzip.open(cache_path, "rt", encoding="utf-8") as fh:
        return json.load(fh)


def main():
    dev = fetch_models_dev(CACHE, refresh="--refresh" in sys.argv)

    # models.dev 未收录的厂商：给出常见的起始模型，用户仍可在界面里自行追加。
    FALLBACK_MODELS = {
        "github-models": [("gpt-4.1", "GPT-4.1"), ("gpt-4o-mini", "GPT-4o mini"),
                          ("phi-4", "Phi-4"), ("mistral-ai-Ministral-3B", "Ministral 3B")],
        "ollama": [("llama3.3", "Llama 3.3"), ("qwen3", "Qwen3"), ("gemma3", "Gemma 3"),
                   ("deepseek-r1", "DeepSeek R1"), ("mistral-nemo", "Mistral Nemo")],
        "localai": [("gpt-4", "GPT-4"), ("llama3.3", "Llama 3.3"), ("qwen3", "Qwen3")],
        "vllm": [("Qwen/Qwen3-32B", "Qwen3 32B"), ("meta-llama/Llama-3.3-70B-Instruct", "Llama 3.3 70B")],
        "one-api": [("gpt-4o", "GPT-4o"), ("gpt-4o-mini", "GPT-4o mini"),
                    ("claude-3-5-sonnet", "Claude 3.5 Sonnet"), ("deepseek-chat", "DeepSeek Chat"),
                    ("qwen-max", "Qwen Max"), ("glm-4-plus", "GLM-4 Plus")],
        "custom": [("gpt-4o", "GPT-4o"), ("gpt-4o-mini", "GPT-4o mini"),
                   ("deepseek-chat", "DeepSeek Chat"), ("qwen-max", "Qwen Max")],
        # Token Plan 覆盖的模型 —— 端点与模型 ID 都与普通 MaaS 不同，
        # 模型 ID 要全小写（文档明确要求）。
        "tencent-token-plan": [
            ("hy4", "混元 Hy4"),
            ("hy3", "混元 Hy3"),
            ("glm-5", "GLM-5"),
            ("glm-5-flash", "GLM-5 Flash"),
            ("kimi-k3", "Kimi K3"),
            ("minimax-m3", "MiniMax M3"),
            ("deepseek-v4-pro", "DeepSeek V4 Pro"),
            ("deepseek-v4-flash", "DeepSeek V4 Flash"),
        ],
    }

    entries = []
    total_models = 0
    total_free_models = 0
    for pid, (region, name, base_override, env, note) in CURATED.items():
        src = dev.get(pid)
        models = []
        free_models = 0
        if src:
            for mid, mv in (src.get("models") or {}).items():
                models.append({
                    "id": mid,
                    "name": mv.get("name") or mid,
                    "vision": bool((mv.get("attachment") or {}).get("image"))
                              if isinstance(mv.get("attachment"), dict) else bool(mv.get("attachment")),
                    "reasoning": bool(mv.get("reasoning")),
                    "toolCall": mv.get("tool_call") if mv.get("tool_call") is not None else True,
                })
                # 输入输出都免费 —— 这类模型用该厂商的密钥调用不消耗额度
                cost = mv.get("cost") or {}
                if cost.get("input") == 0 and cost.get("output") == 0:
                    free_models += 1
        if not models and pid in FALLBACK_MODELS:
            models = [{"id": mid, "name": mname} for mid, mname in FALLBACK_MODELS[pid]]
        base = base_override or (src.get("api") if src else "") or ""
        if not base and pid in ("one-api", "custom"):
            base = ""
        envs = list(env)
        if src and not envs:
            envs = list(src.get("env") or [])

        # 本地推理不需要密钥：把多余的 env 提示去掉，避免界面误导
        if pid in AUTH_NONE:
            envs = []

        # 鉴权方式
        if pid in AUTH_NONE:
            auth = "none"
        elif pid in AUTH_OPTIONAL:
            auth = "optional"
        else:
            auth = "required"

        # 免费标记：
        #   local —— 本地推理，零成本零门槛
        #   trial —— 上游数据里确实有免费模型的云厂商（用它的密钥不消耗额度）
        if auth == "none":
            free = "local"
        elif free_models > 0:
            free = "trial"
        else:
            free = None

        models.sort(key=lambda m: m["id"])
        total_models += len(models)
        total_free_models += free_models
        entry = {
            "id": pid,
            "name": name,
            "region": region,
            "baseUrl": base,
            "env": envs,
            "note": note,
            "dialect": DIALECT_OVERRIDE.get(pid, "openai"),
            "auth": auth,
            "models": models,
        }
        if free:
            entry["free"] = free
        if pid in DOCS_URLS:
            entry["docsUrl"] = DOCS_URLS[pid]
        entries.append(entry)

    # 生成 TS
    lines = []
    lines.append("// AUTO-GENERATED by scripts/generate-providers.py — do not edit by hand.")
    lines.append("// Sources: models.dev/api.json + curated CN/local overrides.")
    lines.append("")
    lines.append("import type { ProviderDefinition } from \"../types\";")
    lines.append("")
    lines.append("export const GENERATED_PROVIDERS: ProviderDefinition[] = [")
    for e in entries:
        lines.append("  {")
        lines.append(f"    id: {json.dumps(e['id'])},")
        lines.append(f"    name: {json.dumps(e['name'])},")
        lines.append(f"    region: {json.dumps(e['region'])},")
        lines.append(f"    baseUrl: {json.dumps(e['baseUrl'])},")
        lines.append(f"    env: {json.dumps(e['env'])},")
        lines.append(f"    note: {json.dumps(e['note'])},")
        lines.append(f"    dialect: {json.dumps(e['dialect'])},")
        lines.append(f"    auth: {json.dumps(e['auth'])},")
        if e.get("free"):
            lines.append(f"    free: {json.dumps(e['free'])},")
        if e.get("docsUrl"):
            lines.append(f"    docsUrl: {json.dumps(e['docsUrl'])},")
        lines.append("    models: [")
        for m in e["models"]:
            lines.append(
                f"      {{ id: {json.dumps(m['id'])}, name: {json.dumps(m['name'])}"
                + (", vision: true" if m.get("vision") else "")
                + (", reasoning: true" if m.get("reasoning") else "")
                + " },"
            )
        lines.append("    ],")
        lines.append("  },")
    lines.append("];")
    lines.append("")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines))

    print(f"providers: {len(entries)}  models: {total_models}  free-models: {total_free_models}")
    print(f"written: {os.path.relpath(OUT, ROOT)}")


if __name__ == "__main__":
    sys.exit(main())
