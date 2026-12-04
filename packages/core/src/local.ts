import { listProviders } from "./providers";
import type { ProviderDefinition } from "./types";
import type { HttpSender } from "./adapters";

/**
 * 本地推理服务探测。
 *
 * 用户装了 Ollama / LM Studio 之后，棱镜应该立刻能用 ——
 * 不该要求他在设置里填一个根本不存在的 API Key。
 * 这个模块负责发现「本机已经跑起来的推理服务」，并把它们识别出来。
 */

/** 探测结果。 */
export interface LocalService {
  providerId: string;
  name: string;
  baseUrl: string;
  /** 该服务上可用的模型 id 列表。 */
  models: string[];
}

/**
 * 本地推理厂商的默认端口。
 *
 * 与注册表里的 baseUrl 保持一致 —— 探测地址直接取自注册表，
 * 这样注册表改了端口，探测逻辑自动跟上。
 */
function localCandidates(): ProviderDefinition[] {
  return listProviders().filter(
    (p) => (p.auth ?? "required") === "none" && p.baseUrl.startsWith("http://127.0.0.1"),
  );
}

/**
 * 探测本机运行着哪些推理服务。
 *
 * 逐个请求 `{baseUrl}/models` —— 这是 OpenAI 兼容端点的标准模型列表接口，
 * Ollama / LM Studio / LocalAI / vLLM 都实现了它。
 *
 * 超时设得比较短（默认 1.2 秒）：本机回环要么立刻响应，要么根本没起，
 * 不值得让用户等。全部探测并行，总耗时约等于一次请求。
 */
export async function detectLocalServices(
  send: HttpSender,
  timeoutMs = 1200,
): Promise<LocalService[]> {
  const candidates = localCandidates();
  if (candidates.length === 0) return [];

  const results = await Promise.all(
    candidates.map(async (p): Promise<LocalService | null> => {
      try {
        const res = await withTimeout(
          send({
            url: `${p.baseUrl.replace(/\/+$/, "")}/models`,
            method: "GET",
            headers: { accept: "application/json" },
          }),
          timeoutMs,
        );
        if (!res.ok) return null;
        const models = parseModelIds(res.body);
        // 服务在跑但一个模型都没有 —— 算连上了，用户装了模型就能用
        return { providerId: p.id, name: p.name, baseUrl: p.baseUrl, models };
      } catch {
        return null;
      }
    }),
  );

  return results.filter((r): r is LocalService => r !== null);
}

/** 解析 OpenAI 兼容的模型列表响应。 */
function parseModelIds(body: string): string[] {
  try {
    const parsed = JSON.parse(body);
    const data = Array.isArray(parsed?.data)
      ? parsed.data
      : Array.isArray(parsed?.models)
        ? parsed.models
        : Array.isArray(parsed)
          ? parsed
          : [];
    return data
      .map((m: unknown) => {
        if (typeof m === "string") return m;
        if (m && typeof m === "object") {
          const rec = m as Record<string, unknown>;
          return String(rec.id ?? rec.name ?? rec.model ?? "");
        }
        return "";
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

/** 给请求加超时。 */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error("timeout")), ms);
    }),
  ]);
}

/**
 * 根据探测结果生成建议的凭据条目。
 *
 * 本地服务不需要 apiKey，只要把它标记为启用即可；
 * 探测到的模型 id 记进 extraModels，这样模型选择器里立刻能看到它们。
 * 地址不需要重复存储 —— 探测用的就是注册表里的默认地址。
 */
export function suggestLocalCredentials(services: LocalService[]): Array<{
  providerId: string;
  extraModels?: string[];
  enabled: boolean;
}> {
  return services.map((s) => ({
    providerId: s.providerId,
    extraModels: s.models.length > 0 ? s.models : undefined,
    enabled: true,
  }));
}
