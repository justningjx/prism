import {
  buildRequestPayload,
  iterateSSE,
  parseAnthropicChunk,
  parseGeminiChunk,
  parseNonStream,
  parseOpenAIChunk,
  type HttpSender,
} from "./adapters";
import { resolveBaseUrl, resolveDialect } from "./providers";
import type { ChatChunk, ChatRequest, ChatResult, Dialect } from "./types";

export interface ClientOptions {
  /** 发起 HTTP 请求。桌面端走 Node fetch，移动端走原生 HTTP 插件。 */
  send: HttpSender;
  /** 解析 provider 的 apiKey，用户未设置时回退到环境变量。 */
  getApiKey: (providerId: string) => string | undefined;
  /** 解析 provider 的端点覆盖。 */
  getBaseUrl?: (providerId: string) => string | undefined;
  /** 解析方言覆盖。 */
  getDialect?: (providerId: string) => Dialect | undefined;
  /** 环境变量兜底（仅桌面端可用）。 */
  getEnv?: (name: string) => string | undefined;
}

export class PrismError extends Error {
  constructor(
    message: string,
    readonly providerId: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "PrismError";
  }
}

/**
 * 统一聊天客户端。
 *
 * 所有厂商、所有方言都从这里进出。调用方只需要知道 providerId 与 model。
 */
export class ChatClient {
  constructor(private readonly opts: ClientOptions) {}

  private resolveKey(providerId: string): string {
    const direct = this.opts.getApiKey(providerId);
    if (direct && direct.trim()) return direct.trim();
    const envNames = this.opts.getEnv ? this.opts.getEnv.bind(this.opts) : undefined;
    const fromEnv = envNames?.(providerEnvVar(providerId));
    return fromEnv?.trim() ?? "";
  }

  private endpoint(providerId: string, model: string, dialect: Dialect, stream: boolean): string {
    const base = resolveBaseUrl(providerId, this.opts.getBaseUrl?.(providerId));
    if (!base) {
      throw new PrismError(
        `未配置「${providerId}」的服务地址，请在设置中填写 Base URL`,
        providerId,
      );
    }
    if (dialect === "anthropic") {
      return `${base}/messages`;
    }
    if (dialect === "gemini") {
      const action = stream ? "streamGenerateContent?alt=sse" : "generateContent";
      return `${base}/models/${encodeURIComponent(model)}:${action}`;
    }
    return `${base}/chat/completions`;
  }

  private headers(providerId: string, dialect: Dialect, stream: boolean): Record<string, string> {
    const key = this.resolveKey(providerId);
    const h: Record<string, string> = { "content-type": "application/json" };
    if (key) {
      if (dialect === "anthropic") {
        h["x-api-key"] = key;
        h["anthropic-version"] = "2023-06-01";
      } else if (dialect === "gemini") {
        h["x-goog-api-key"] = key;
      } else {
        h.authorization = `Bearer ${key}`;
      }
    }
    if (stream) h.accept = "text/event-stream";
    return h;
  }

  /** 非流式请求。 */
  async chat(req: ChatRequest): Promise<ChatResult> {
    const dialect = resolveDialect(req.providerId, this.opts.getDialect?.(req.providerId));
    const payload = buildRequestPayload({ ...req, stream: false }, dialect);
    const url = this.endpoint(req.providerId, req.model, dialect, false);
    const res = await this.opts.send({
      url,
      method: "POST",
      headers: this.headers(req.providerId, dialect, false),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new PrismError(
        `${req.providerId} 返回 ${res.status}: ${extractErrorMessage(res.body)}`,
        req.providerId,
        res.status,
      );
    }
    const result = parseNonStream(res.body, dialect);
    return { ...result, model: req.model, providerId: req.providerId };
  }

  /**
   * 流式请求。
   *
   * 通过回调逐块推送增量。上层（UI / Agent 循环）只关心顺序，不关心方言。
   */
  async chatStream(
    req: ChatRequest,
    onChunk: (chunk: ChatChunk) => void,
    signal?: AbortSignal,
  ): Promise<ChatResult> {
    const dialect = resolveDialect(req.providerId, this.opts.getDialect?.(req.providerId));
    const payload = buildRequestPayload({ ...req, stream: true }, dialect);
    const url = this.endpoint(req.providerId, req.model, dialect, true);
    const res = await this.opts.send({
      url,
      method: "POST",
      headers: this.headers(req.providerId, dialect, true),
      body: JSON.stringify(payload),
      signal,
    });
    if (!res.ok) {
      throw new PrismError(
        `${req.providerId} 返回 ${res.status}: ${extractErrorMessage(res.body)}`,
        req.providerId,
        res.status,
      );
    }

    const parser =
      dialect === "anthropic" ? parseAnthropicChunk : dialect === "gemini" ? parseGeminiChunk : parseOpenAIChunk;

    let content = "";
    let reasoning = "";
    let finishReason: string | undefined;
    let usage: ChatResult["usage"];
    const toolCallMap = new Map<string, { name: string; args: string }>();

    const stream = makeBodyStream(res.body);
    if (!stream) {
      // 某些网关会忽略 stream 参数，直接返回完整 JSON
      const result = parseNonStream(res.body, dialect);
      onChunk({ content: result.content, finishReason: result.finishReason, usage: result.usage });
      return { ...result, model: req.model, providerId: req.providerId };
    }

    for await (const line of iterateSSE(stream)) {
      const chunk = parser(line);
      if (!chunk) continue;
      if (chunk.delta) content += chunk.delta;
      if (chunk.reasoning) reasoning += chunk.reasoning;
      if (chunk.finishReason) finishReason = chunk.finishReason;
      if (chunk.usage) usage = { ...usage, ...chunk.usage };
      if (chunk.toolCalls) {
        for (const tc of chunk.toolCalls) {
          const prev = toolCallMap.get(tc.id);
          if (prev && typeof tc.arguments === "object" && Object.keys(tc.arguments).length === 0) {
            // 增量片段，保留已有
          } else {
            toolCallMap.set(tc.id, { name: tc.name, args: JSON.stringify(tc.arguments ?? {}) });
          }
        }
      }
      onChunk(chunk);
    }

    const toolCalls = Array.from(toolCallMap.entries()).map(([id, v]) => ({
      id,
      name: v.name,
      arguments: safeJson(v.args),
    }));

    return {
      content,
      reasoning: reasoning || undefined,
      toolCalls: toolCalls.length ? toolCalls : undefined,
      finishReason,
      usage,
      model: req.model,
      providerId: req.providerId,
    };
  }
}

/** 探测 provider 连通性并拉取远端模型列表。 */
export async function fetchRemoteModels(
  providerId: string,
  client: ChatClient,
): Promise<Array<{ id: string; name?: string }>> {
  const dialect = resolveDialect(providerId);
  if (dialect !== "openai") {
    throw new PrismError("该厂商暂不支持在线拉取模型列表", providerId);
  }
  const base = resolveBaseUrl(providerId, client["opts"]?.getBaseUrl?.(providerId));
  if (!base) throw new PrismError("未配置服务地址", providerId);
  const key = (client["opts"]?.getApiKey?.(providerId) ?? "").trim();
  const headers: Record<string, string> = { accept: "application/json" };
  if (key) headers.authorization = `Bearer ${key}`;
  const res = await client["opts"].send({ url: `${base}/models`, method: "GET", headers });
  if (!res.ok) {
    throw new PrismError(`拉取模型列表失败 (${res.status})`, providerId, res.status);
  }
  const parsed = JSON.parse(res.body);
  const data = Array.isArray(parsed?.data) ? parsed.data : Array.isArray(parsed) ? parsed : [];
  return data.map((m: any) => ({ id: String(m.id ?? m.name ?? ""), name: m.name }));
}

function extractErrorMessage(body: string): string {
  try {
    const p = JSON.parse(body);
    return p?.error?.message ?? p?.message ?? p?.error ?? body.slice(0, 400);
  } catch {
    return body.slice(0, 400);
  }
}

function safeJson(s: string): Record<string, unknown> {
  try {
    const v = JSON.parse(s);
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

/**
 * 发送端返回的是完整字符串；这里包装成 ReadableStream 以复用同一套 SSE 解析。
 * 桌面端可用真正的流；移动端用文本缓冲模拟。
 */
function makeBodyStream(body: string): ReadableStream<Uint8Array> | null {
  if (!body) return null;
  const encoder = new TextEncoder();
  const chunks = body.split("\n");
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) {
        controller.enqueue(encoder.encode(c + "\n"));
      }
      controller.close();
    },
  });
}

function providerEnvVar(providerId: string): string {
  const map: Record<string, string> = {
    openai: "OPENAI_API_KEY",
    anthropic: "ANTHROPIC_API_KEY",
    google: "GEMINI_API_KEY",
    deepseek: "DEEPSEEK_API_KEY",
    zhipuai: "ZHIPU_API_KEY",
    moonshotai: "MOONSHOT_API_KEY",
    "moonshotai-cn": "MOONSHOT_API_KEY",
    "alibaba-cn": "DASHSCOPE_API_KEY",
    alibaba: "DASHSCOPE_API_KEY",
    volcengine: "ARK_API_KEY",
    "minimax-cn": "MINIMAX_API_KEY",
    stepfun: "STEPFUN_API_KEY",
    sensenova: "SENSENOVA_API_KEY",
    modelscope: "MODELSCOPE_API_KEY",
    "siliconflow-cn": "SILICONFLOW_API_KEY",
    openrouter: "OPENROUTER_API_KEY",
    groq: "GROQ_API_KEY",
    xai: "XAI_API_KEY",
    mistral: "MISTRAL_API_KEY",
  };
  return map[providerId] ?? `${providerId.toUpperCase().replace(/-/g, "_")}_API_KEY`;
}
