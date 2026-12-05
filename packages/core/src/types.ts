/**
 * Prism 核心类型定义。
 *
 * Prism 的设计前提：世界上每一家模型厂商的 API 都可以归结为三种「方言」，
 * 外加一个可自定义的兜底。因此类型系统只需要表达这三种方言的差异，
 * 而把具体厂商的全部差异压缩进 provider 注册表。
 */

/** API 方言：请求体与响应体的族。 */
export type Dialect = "openai" | "anthropic" | "gemini";

/** 厂商地域分组，用于界面上的「海外 / 国产 / 本地」筛选。 */
export type Region = "global" | "cn" | "local";

export interface ModelInfo {
  id: string;
  name: string;
  /** 支持图像输入 */
  vision?: boolean;
  /** 具备推理/思考能力 */
  reasoning?: boolean;
  /** 支持工具调用 */
  toolCall?: boolean;
}

/**
 * 厂商的鉴权方式。
 *
 * - `none`：不需要密钥。本地推理（Ollama / LM Studio / LocalAI / vLLM）属于这一类 ——
 *   它们跑在用户自己的机器上，本来就没有"账号"这回事。历史上注册表给它们也标了
 *   `OLLAMA_API_KEY` 之类的环境变量，把唯一零成本的上手路径堵死了。
 * - `optional`：密钥可选。多数自建网关允许匿名访问，填了也能用。
 * - `required`：必须提供密钥。
 */
export type AuthMode = "none" | "optional" | "required";

export interface ProviderDefinition {
  id: string;
  name: string;
  region: Region;
  /** OpenAI 兼容端点前缀。空字符串表示需要用户自行填写（自建网关）。 */
  baseUrl: string;
  /** 建议的环境变量名，用于在桌面端从环境变量读取密钥。 */
  env: string[];
  note?: string;
  dialect: Dialect;
  /** 鉴权方式。默认 `required`（旧数据没有这个字段时按必填处理）。 */
  auth?: AuthMode;
  /**
   * 是否提供免费额度或完全免费。
   *
   * 两种「免费」性质不同，界面上要分开说：
   * - `local`：本地推理，零成本零门槛，装好即用
   * - `trial`：云厂商赠送额度，需要注册拿密钥，有额度上限
   */
  free?: "local" | "trial";
  /**
   * 获取 API Key 的指引链接。
   *
   * 界面在输入框旁显示它 —— 用户不用自己去搜文档。
   */
  docsUrl?: string;
  models: ModelInfo[];
}

/** 用户在设置中保存的一条凭据。 */
export interface ProviderCredential {
  providerId: string;
  apiKey?: string;
  /** 覆盖 provider 默认端点 */
  baseUrl?: string;
  /** 手动追加的模型（用于注册表未收录的新模型） */
  extraModels?: string[];
  enabled: boolean;
}

export type Role = "system" | "user" | "assistant" | "tool";

export interface ContentPart {
  type: "text" | "image";
  text?: string;
  /** image part 的 data URI */
  image?: string;
  mimeType?: string;
}

export interface Message {
  role: Role;
  content: string | ContentPart[];
  name?: string;
  /** tool 调用的 id */
  toolCallId?: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  /** JSON Schema */
  parameters: Record<string, unknown>;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ChatRequest {
  providerId: string;
  model: string;
  messages: Message[];
  system?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  stream?: boolean;
  tools?: ToolDefinition[];
}

export interface Usage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ChatChunk {
  /** 增量文本 */
  delta?: string;
  /** 完整消息（stream=false 时返回） */
  content?: string;
  reasoning?: string;
  toolCalls?: ToolCall[];
  finishReason?: string;
  usage?: Usage;
}

export interface ModelRef {
  providerId: string;
  model: string;
}

/** 一次完整的模型往返结果。 */
export interface ChatResult {
  content: string;
  reasoning?: string;
  toolCalls?: ToolCall[];
  finishReason?: string;
  usage?: Usage;
  model: string;
  providerId: string;
}
