import type { ProviderCredential } from "./types";
import type { PrismSettings } from "./config";

/**
 * 本机 AI 助手的模型配置发现。
 *
 * 场景：电脑上已经装好了 WorkBuddy、千问办公、Kimi、小艺 这些助手，
 * 并且在里面配好了模型与密钥。用户不想在棱镜里再配一遍。
 *
 * 这些助手大多把模型配置存在自己的目录下，格式也接近：
 *   - WorkBuddy / CodeBuddy  ~/.codebuddy/models.json
 *                              ~/.workbuddy/models.json
 *   - 通用 CodeBuddy 风格     ~/.codebuddy/models.json 的项目级版本
 *
 * 它们的条目形如：
 *   {
 *     "id": "qwen3.5:9b",
 *     "name": "Qwen3.5 9B (Ollama 本地)",
 *     "vendor": "Ollama",
 *     "url": "http://localhost:11434/v1/chat/completions",
 *     "apiKey": "sk-...",
 *     ...
 *   }
 *
 * 这里只提取棱镜用得上的字段：id、name、url、apiKey、baseUrl。
 * 其余字段（温度、上下文长度、是否支持工具调用）不影响能否连通。
 */

/** 一个从外部配置里读到的模型条目。 */
export interface DiscoveredModel {
  /** 模型 id —— 调用时用的 model 字段 */
  id: string;
  /** 显示名 */
  name: string;
  /** 完整端点（含 /v1/chat/completions） */
  url?: string;
  /** 密钥 —— 有些助手会在这里存 */
  apiKey?: string;
  /** 供应商名（Ollama / DeepSeek / 自定义…） */
  vendor?: string;
  /** 来自哪个配置文件 */
  source: string;
}

/** 已知会被扫描的配置来源。 */
export interface DiscoverySource {
  /** 配置文件的绝对路径 */
  path: string;
  /** 显示名 */
  label: string;
}

/**
 * 已知的本机配置路径。
 *
 * 用相对路径表达，由宿主在运行时展开成绝对路径 ——
 * core 不该知道用户家目录在哪。
 */
export const KNOWN_CONFIG_PATHS: DiscoverySource[] = [
  { path: "~/.codebuddy/models.json", label: "CodeBuddy / WorkBuddy" },
  { path: "~/.workbuddy/models.json", label: "WorkBuddy" },
  { path: "~/workbuddy/models.json", label: "WorkBuddy（工作区）" },
  { path: "~/.config/codebuddy/models.json", label: "CodeBuddy（Linux）" },
  { path: "~/.qwen/models.json", label: "通义千问办公" },
  { path: "~/.kimi/models.json", label: "Kimi 客户端" },
  { path: "~/.xiaoyi/models.json", label: "华为小艺" },
];

/**
 * 从一段 JSON 文本里提取模型条目。
 *
 * 兼容几种可能的形状：
 *   [ {...}, {...} ]                  数组
 *   { "models": [ {...} ] }           带 models 键
 *   { "model-id": {...} }             以 id 为键的对象
 */
export function parseModelsConfig(
  text: string,
  source: string,
): DiscoveredModel[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }

  let list: unknown[] = [];
  if (Array.isArray(parsed)) {
    list = parsed;
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.models)) {
      list = obj.models;
    } else if (Array.isArray(obj.data)) {
      list = obj.data;
    } else {
      // 形如 { "gpt-4o": { ... } }
      list = Object.entries(obj).map(([id, v]) =>
        v && typeof v === "object" ? { id, ...(v as object) } : { id },
      );
    }
  }

  const out: DiscoveredModel[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;

    // id 必须是真正的模型标识 —— name 是显示名，不能拿来当 id
    // （模型名可能带空格与括号，调用时会失败）
    const id = str(rec.id) || str(rec.model);
    if (!id) continue;

    // 端点：几个常见的字段名都试一遍
    const url =
      str(rec.url) ||
      str(rec.baseUrl) ||
      str(rec.endpoint) ||
      str(rec.apiUrl) ||
      str(rec.api_base) ||
      undefined;

    const apiKey =
      str(rec.apiKey) || str(rec.api_key) || str(rec.key) || str(rec.token) || undefined;

    const vendor = str(rec.vendor) || str(rec.provider) || undefined;
    const name = str(rec.name) || id;

    out.push({ id, name, url, apiKey, vendor, source });
  }
  return out;
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/**
 * 把端点转成棱镜用的 baseUrl。
 *
 * 助手们存的通常是完整路径 `.../v1/chat/completions`，
 * 而棱镜的 provider 需要的是基地址 `.../v1` ——
 * 适配器会在后面自己拼 `/chat/completions`。
 */
export function toBaseUrl(url: string): string | undefined {
  if (!url) return undefined;
  // 去掉结尾的 /chat/completions 与 /completions
  let base = url.replace(/\/+$/, "");
  base = base.replace(/\/chat\/completions$/i, "");
  base = base.replace(/\/completions$/i, "");
  return base || undefined;
}

/**
 * 判断一个模型是不是本地推理（本地跑的，不需要密钥）。
 */
export function isLocalModel(m: DiscoveredModel): boolean {
  if (m.vendor && /ollama|lm\s*studio|localai|vllm|lmstudio/i.test(m.vendor)) {
    return true;
  }
  if (m.url && /127\.0\.0\.1|localhost|\[::1\]/i.test(m.url)) return true;
  return false;
}

/**
 * 把端点识别成对应的 provider id。
 *
 * 关键场景：WorkBuddy 的 models.json 里常配着腾讯云 Token Plan 的模型
 * （端点是 tokenhub.tencentmaas.com/plan/v3）。发现时如果一律归到
 * "custom"，用户看到的就是一个匿名入口，还得自己填端点与密钥；
 * 而棱镜已经内嵌了 Token Plan —— 认出端点就能直接归位，
 * 密钥也一并带过去，装完即用。
 */
export function providerIdForBaseUrl(baseUrl: string | undefined): string {
  if (!baseUrl) return "custom";
  const u = baseUrl.toLowerCase();
  // 订阅端点优先于按量计费端点 —— /plan/v3 才是 Token Plan
  if (u.includes("tokenhub.tencentmaas.com/plan")) return "tencent-token-plan";
  if (u.includes("tokenhub.tencentmaas.com")) return "tencent-tokenhub";
  if (u.includes("tokenhub-intl.tencentcloudmaas.com/plan")) return "tencent-token-plan";
  if (u.includes("api.deepseek.com")) return "deepseek";
  if (u.includes("api.openai.com")) return "openai";
  if (u.includes("api.anthropic.com")) return "anthropic";
  if (u.includes("openrouter.ai")) return "openrouter";
  if (u.includes("bigmodel.cn")) return "zhipuai";
  if (u.includes("dashscope.aliyuncs.com")) return "alibaba-cn";
  if (u.includes("moonshot.cn")) return "moonshotai-cn";
  if (u.includes("api.moonshot.cn")) return "moonshotai-cn";
  return "custom";
}

/**
 * 把发现的模型转成棱镜的凭据条目。
 *
 * 复用注册表里已有的 provider id，而不是新造 ——
 * 新造的 id 在模型选择器里根本看不到（选择器只认注册表里的条目）。
 *
 * 多个模型可能指向不同端点 —— 这时按端点分组，
 * 每个端点一条凭据，靠 extraModels 里的模型 id 区分。
 */
export function toCredentials(models: DiscoveredModel[]): ProviderCredential[] {
  // 按 baseUrl 分组：同一个端点的模型合并成一条
  const groups = new Map<string, { local: boolean; ids: string[]; apiKey?: string; baseUrl?: string }>();

  for (const m of models) {
    const local = isLocalModel(m);
    const baseUrl = toBaseUrl(m.url ?? "");
    // 没有端点的模型按「无端点」归组
    const key = `${local ? "local" : "cloud"}|${baseUrl ?? ""}`;
    const g = groups.get(key);
    if (g) {
      g.ids.push(m.id);
      if (!g.apiKey && !local && m.apiKey) g.apiKey = m.apiKey;
    } else {
      groups.set(key, {
        local,
        ids: [m.id],
        apiKey: !local ? m.apiKey : undefined,
        baseUrl,
      });
    }
  }

  const out: ProviderCredential[] = [];
  for (const g of groups.values()) {
    // 本地推理统一归 ollama —— 它支持自定义 baseUrl 与 extraModels
    const providerId = g.local ? "ollama" : providerIdForBaseUrl(g.baseUrl);
    const cred: ProviderCredential = {
      providerId,
      enabled: true,
      extraModels: g.ids,
    };
    if (g.baseUrl) cred.baseUrl = g.baseUrl;
    if (g.apiKey) cred.apiKey = g.apiKey;
    out.push(cred);
  }
  return out;
}

/**
 * 把发现的配置合并进现有设置。
 *
 * 与配对码导入同理：合并而非覆盖，且不覆盖用户已有的密钥。
 */
export function mergeDiscovered(
  settings: PrismSettings,
  models: DiscoveredModel[],
): PrismSettings {
  const incoming = toCredentials(models);
  if (incoming.length === 0) return settings;

  const credentials = [...settings.credentials];
  for (const cred of incoming) {
    const idx = credentials.findIndex((c) => c.providerId === cred.providerId);
    if (idx >= 0) {
      const cur = credentials[idx];
      const merged = [...(cur.extraModels ?? [])];
      for (const id of cred.extraModels ?? []) {
        if (!merged.includes(id)) merged.push(id);
      }
      credentials[idx] = {
        ...cur,
        // 已有密钥就不动 —— 用户自己填的优先
        apiKey: cur.apiKey ?? cred.apiKey,
        baseUrl: cur.baseUrl ?? cred.baseUrl,
        extraModels: merged,
        enabled: true,
      };
    } else {
      credentials.push(cred);
    }
  }
  return { ...settings, credentials };
}
