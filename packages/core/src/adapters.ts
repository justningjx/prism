import type {
  ChatChunk,
  ChatRequest,
  ChatResult,
  ContentPart,
  Message,
  ToolCall,
  ToolDefinition,
} from "./types";

export interface HttpRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

export interface HttpResponse {
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  body: string;
}

export type HttpSender = (req: HttpRequest) => Promise<HttpResponse>;

/**
 * 把不同厂商的请求/响应体归一化成 Prism 内部结构。
 *
 * 这一层刻意保持「薄」：只做形状变换，不做业务判断。
 * 厂商的怪癖（分块格式、空 delta、心跳行）都在各自适配器里消化。
 */

export function splitSystem(messages: Message[]): { system: string; rest: Message[] } {
  const sysParts: string[] = [];
  const rest: Message[] = [];
  for (const m of messages) {
    if (m.role === "system") {
      sysParts.push(flattenText(m.content));
    } else {
      rest.push(m);
    }
  }
  return { system: sysParts.join("\n\n"), rest };
}

export function flattenText(content: string | ContentPart[]): string {
  if (typeof content === "string") return content;
  return content
    .filter((c) => c.type === "text")
    .map((c) => c.text ?? "")
    .join("");
}

export function hasImages(content: string | ContentPart[]): boolean {
  if (typeof content === "string") return false;
  return content.some((c) => c.type === "image");
}

/* ------------------------------------------------------------------ */
/* OpenAI 方言                                                         */
/* ------------------------------------------------------------------ */

export interface OpenAIMessage {
  role: string;
  content: unknown;
  name?: string;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
}

export function toOpenAIMessages(messages: Message[]): OpenAIMessage[] {
  return messages.map((m) => {
    if (m.role === "tool") {
      return { role: "tool", content: flattenText(m.content), tool_call_id: m.toolCallId };
    }
    if (hasImages(m.content)) {
      const parts = m.content as ContentPart[];
      return {
        role: m.role,
        content: parts.map((c) =>
          c.type === "image"
            ? { type: "image_url", image_url: { url: c.image } }
            : { type: "text", text: c.text ?? "" },
        ),
      };
    }
    return { role: m.role, content: flattenText(m.content) };
  });
}

export function toOpenAITools(tools: ToolDefinition[] | undefined): unknown[] | undefined {
  if (!tools || tools.length === 0) return undefined;
  return tools.map((t) => ({
    type: "function",
    function: { name: t.name, description: t.description, parameters: t.parameters },
  }));
}

/** 解析 OpenAI 方言的 SSE 增量块。 */
export function parseOpenAIChunk(raw: string): ChatChunk | null {
  const line = raw.trim();
  if (!line || line === "[DONE]") return null;
  let payload = line.startsWith("data:") ? line.slice(5).trim() : line;
  if (!payload) return null;
  let parsed: any;
  try {
    parsed = JSON.parse(payload);
  } catch {
    return null;
  }
  if (parsed.error) {
    return { finishReason: "error", delta: `上游错误: ${parsed.error?.message ?? JSON.stringify(parsed.error)}` };
  }
  const choice = parsed.choices?.[0];
  if (!choice) {
    // 某些厂商在 usage-only 块里只返回 usage
    if (parsed.usage) {
      return {
        usage: {
          promptTokens: parsed.usage.prompt_tokens ?? parsed.usage.input_tokens,
          completionTokens: parsed.usage.completion_tokens ?? parsed.usage.output_tokens,
          totalTokens: parsed.usage.total_tokens,
        },
      };
    }
    return null;
  }
  const delta = choice.delta ?? {};
  const chunk: ChatChunk = {};
  if (typeof delta.content === "string" && delta.content.length > 0) {
    chunk.delta = delta.content;
  }
  if (typeof delta.reasoning_content === "string" && delta.reasoning_content.length > 0) {
    chunk.reasoning = delta.reasoning_content;
  }
  if (Array.isArray(delta.tool_calls) && delta.tool_calls.length > 0) {
    const calls: ToolCall[] = [];
    for (const tc of delta.tool_calls) {
      calls.push({
        id: tc.id ?? `call_${calls.length}`,
        name: tc.function?.name ?? "",
        arguments: safeParseArgs(tc.function?.arguments),
      });
    }
    chunk.toolCalls = calls;
  }
  if (choice.finish_reason) chunk.finishReason = choice.finish_reason;
  if (parsed.usage) {
    chunk.usage = {
      promptTokens: parsed.usage.prompt_tokens,
      completionTokens: parsed.usage.completion_tokens,
      totalTokens: parsed.usage.total_tokens,
    };
  }
  return chunk;
}

export function safeParseArgs(args: unknown): Record<string, unknown> {
  if (args && typeof args === "object") return args as Record<string, unknown>;
  if (typeof args === "string" && args.trim()) {
    try {
      const v = JSON.parse(args);
      return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return {};
}

/* ------------------------------------------------------------------ */
/* Anthropic 方言                                                      */
/* ------------------------------------------------------------------ */

export function toAnthropicMessages(messages: Message[]) {
  return messages.map((m) => {
    if (m.role === "tool") {
      return {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: m.toolCallId ?? "",
            content: flattenText(m.content),
          },
        ],
      };
    }
    if (hasImages(m.content)) {
      const parts = m.content as ContentPart[];
      return {
        role: m.role,
        content: parts.map((c) =>
          c.type === "image"
            ? {
                type: "image",
                source: {
                  type: "base64",
                  media_type: c.mimeType ?? "image/png",
                  data: (c.image ?? "").split(",").pop() ?? "",
                },
              }
            : { type: "text", text: c.text ?? "" },
        ),
      };
    }
    return { role: m.role, content: flattenText(m.content) };
  });
}

export function toAnthropicTools(tools: ToolDefinition[] | undefined): unknown[] | undefined {
  if (!tools || tools.length === 0) return undefined;
  return tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.parameters,
  }));
}

export function parseAnthropicChunk(raw: string): ChatChunk | null {
  const line = raw.trim();
  if (!line.startsWith("data:")) return null;
  const payload = line.slice(5).trim();
  if (!payload || payload === "[DONE]") return null;
  let parsed: any;
  try {
    parsed = JSON.parse(payload);
  } catch {
    return null;
  }
  const chunk: ChatChunk = {};
  switch (parsed.type) {
    case "content_block_delta": {
      const d = parsed.delta ?? {};
      if (typeof d.text === "string" && d.text) chunk.delta = d.text;
      if (typeof d.thinking === "string" && d.thinking) chunk.reasoning = d.thinking;
      if (d.type === "tool_use" || d.partial_json) {
        chunk.toolCalls = [
          {
            id: parsed.index != null ? `call_${parsed.index}` : "call_0",
            name: d.name ?? "",
            arguments: d.partial_json ? safeParseArgs(d.partial_json) : {},
          },
        ];
      }
      break;
    }
    case "message_delta": {
      if (parsed.delta?.stop_reason) chunk.finishReason = parsed.delta.stop_reason;
      if (parsed.usage) {
        chunk.usage = {
          promptTokens: parsed.usage.input_tokens,
          completionTokens: parsed.usage.output_tokens,
        };
      }
      break;
    }
    case "message_start": {
      if (parsed.message?.usage) {
        chunk.usage = { promptTokens: parsed.message.usage.input_tokens };
      }
      break;
    }
    default:
      break;
  }
  return Object.keys(chunk).length ? chunk : null;
}

/* ------------------------------------------------------------------ */
/* Gemini 方言                                                         */
/* ------------------------------------------------------------------ */

export function toGeminiContents(messages: Message[]) {
  return messages.map((m) => {
    const role = m.role === "assistant" ? "model" : "user";
    if (hasImages(m.content)) {
      const parts = m.content as ContentPart[];
      return {
        role,
        parts: parts.map((c) =>
          c.type === "image"
            ? { inline_data: { mime_type: c.mimeType ?? "image/png", data: (c.image ?? "").split(",").pop() ?? "" } }
            : { text: c.text ?? "" },
        ),
      };
    }
    return { role, parts: [{ text: flattenText(m.content) }] };
  });
}

export function parseGeminiChunk(raw: string): ChatChunk | null {
  const line = raw.trim();
  if (!line.startsWith("data:")) return null;
  const payload = line.slice(5).trim();
  if (!payload) return null;
  let parsed: any;
  try {
    parsed = JSON.parse(payload);
  } catch {
    return null;
  }
  const chunk: ChatChunk = {};
  const cand = parsed.candidates?.[0];
  if (cand?.content?.parts) {
    let text = "";
    let reasoning = "";
    for (const p of cand.content.parts) {
      if (typeof p.text === "string") {
        if (p.thought) reasoning += p.text;
        else text += p.text;
      }
    }
    if (text) chunk.delta = text;
    if (reasoning) chunk.reasoning = reasoning;
  }
  if (cand?.finishReason) chunk.finishReason = cand.finishReason;
  if (parsed.usageMetadata) {
    chunk.usage = {
      promptTokens: parsed.usageMetadata.promptTokenCount,
      completionTokens: parsed.usageMetadata.candidatesTokenCount,
      totalTokens: parsed.usageMetadata.totalTokenCount,
    };
  }
  return Object.keys(chunk).length ? chunk : null;
}

/* ------------------------------------------------------------------ */
/* 通用工具                                                            */
/* ------------------------------------------------------------------ */

/** 从 SSE 字节流中逐条切出 `data:` 行。 */
export async function* iterateSSE(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, idx).replace(/\r$/, "");
      buffer = buffer.slice(idx + 1);
      if (line.trim()) yield line;
    }
  }
  const tail = buffer.trim();
  if (tail) yield tail;
}

export function buildRequestPayload(req: ChatRequest, dialect: string): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  if (req.temperature != null) payload.temperature = req.temperature;
  if (req.maxTokens != null) payload.max_tokens = req.maxTokens;
  if (req.topP != null) payload.top_p = req.topP;

  if (dialect === "anthropic") {
    const { system, rest } = splitSystem(req.messages);
    payload.model = req.model;
    payload.messages = toAnthropicMessages(rest);
    if (system) payload.system = system;
    payload.max_tokens = req.maxTokens ?? 4096;
    payload.stream = Boolean(req.stream);
    const tools = toAnthropicTools(req.tools);
    if (tools) payload.tools = tools;
    return payload;
  }

  if (dialect === "gemini") {
    const { system, rest } = splitSystem(req.messages);
    payload.contents = toGeminiContents(rest);
    if (system) payload.systemInstruction = { parts: [{ text: system }] };
    if (req.maxTokens != null) payload.generationConfig = { maxOutputTokens: req.maxTokens };
    const tools = toOpenAITools(req.tools);
    if (tools) payload.tools = [{ functionDeclarations: tools.map((t: any) => t.function) }];
    return payload;
  }

  const { system, rest } = splitSystem(req.messages);
  const messages: unknown[] = [];
  if (system) messages.push({ role: "system", content: system });
  messages.push(...toOpenAIMessages(rest));
  payload.model = req.model;
  payload.messages = messages;
  payload.stream = Boolean(req.stream);
  const tools = toOpenAITools(req.tools);
  if (tools) payload.tools = tools;
  return payload;
}

/** 从非流式响应体中提取文本与工具调用。 */
export function parseNonStream(body: string, dialect: string): ChatResult {
  let parsed: any;
  try {
    parsed = JSON.parse(body);
  } catch {
    return { content: body, model: "", providerId: "" };
  }
  if (parsed?.error) {
    const msg = parsed.error?.message ?? JSON.stringify(parsed.error);
    throw new Error(`上游返回错误: ${msg}`);
  }

  if (dialect === "anthropic") {
    let content = "";
    let reasoning = "";
    const toolCalls: ToolCall[] = [];
    for (const block of parsed.content ?? []) {
      if (block.type === "text") content += block.text ?? "";
      else if (block.type === "thinking") reasoning += block.thinking ?? "";
      else if (block.type === "tool_use") {
        toolCalls.push({ id: block.id, name: block.name, arguments: block.input ?? {} });
      }
    }
    return {
      content,
      reasoning: reasoning || undefined,
      toolCalls: toolCalls.length ? toolCalls : undefined,
      finishReason: parsed.stop_reason,
      usage: {
        promptTokens: parsed.usage?.input_tokens,
        completionTokens: parsed.usage?.output_tokens,
      },
      model: parsed.model ?? "",
      providerId: "",
    };
  }

  if (dialect === "gemini") {
    let content = "";
    let reasoning = "";
    const cand = parsed.candidates?.[0];
    for (const p of cand?.content?.parts ?? []) {
      if (typeof p.text === "string") {
        if (p.thought) reasoning += p.text;
        else content += p.text;
      }
    }
    return {
      content,
      reasoning: reasoning || undefined,
      finishReason: cand?.finishReason,
      usage: {
        promptTokens: parsed.usageMetadata?.promptTokenCount,
        completionTokens: parsed.usageMetadata?.candidatesTokenCount,
      },
      model: parsed.modelVersion ?? "",
      providerId: "",
    };
  }

  const choice = parsed.choices?.[0];
  const message = choice?.message ?? {};
  let reasoning = "";
  if (typeof message.reasoning_content === "string") reasoning = message.reasoning_content;
  if (!reasoning && typeof message.reasoning === "string") reasoning = message.reasoning;
  const toolCalls: ToolCall[] = (message.tool_calls ?? []).map((tc: any) => ({
    id: tc.id,
    name: tc.function?.name ?? "",
    arguments: safeParseArgs(tc.function?.arguments),
  }));
  return {
    content: typeof message.content === "string" ? message.content : flattenText(message.content ?? ""),
    reasoning: reasoning || undefined,
    toolCalls: toolCalls.length ? toolCalls : undefined,
    finishReason: choice?.finish_reason,
    usage: {
      promptTokens: parsed.usage?.prompt_tokens,
      completionTokens: parsed.usage?.completion_tokens,
      totalTokens: parsed.usage?.total_tokens,
    },
    model: parsed.model ?? "",
    providerId: "",
  };
}
