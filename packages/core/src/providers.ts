import type { Dialect, ProviderDefinition } from "./types";
import { GENERATED_PROVIDERS } from "./data/providers.generated";

/**
 * Provider 注册表。
 *
 * 注册表是静态的（打包进二进制），但凭据是运行时的（用户自己填）。
 * 二者分离，保证「离线可用 + 随时接入新厂商」同时成立。
 */

export const providers: ProviderDefinition[] = GENERATED_PROVIDERS;

const byId = new Map(providers.map((p) => [p.id, p]));

export function getProvider(id: string): ProviderDefinition | undefined {
  return byId.get(id);
}

export function listProviders(): ProviderDefinition[] {
  return providers;
}

export function listProvidersByRegion(region: "global" | "cn" | "local"): ProviderDefinition[] {
  return providers.filter((p) => p.region === region);
}

/** 统计注册表覆盖的厂商数与模型数，用于界面展示。 */
export function catalogStats(): { providers: number; models: number; regions: Record<string, number> } {
  const regions: Record<string, number> = { global: 0, cn: 0, local: 0 };
  let models = 0;
  for (const p of providers) {
    regions[p.region] = (regions[p.region] ?? 0) + 1;
    models += p.models.length;
  }
  return { providers: providers.length, models, regions };
}

/**
 * 解析某个 provider 下可用模型的完整列表：注册表内置 + 用户手动追加。
 */
export function listModels(providerId: string, extraModels: string[] = []): ProviderDefinition["models"] {
  const p = byId.get(providerId);
  const base = p ? p.models : [];
  if (extraModels.length === 0) return base;
  const known = new Set(base.map((m) => m.id));
  const extra = extraModels
    .filter((id) => id && !known.has(id))
    .map((id) => ({ id, name: id }));
  return [...base, ...extra];
}

/** 解析最终生效的端点：用户覆盖优先，其次厂商默认。 */
export function resolveBaseUrl(providerId: string, override?: string): string {
  if (override && override.trim()) return override.trim().replace(/\/+$/, "");
  const p = byId.get(providerId);
  return (p?.baseUrl ?? "").replace(/\/+$/, "");
}

/** 解析方言：厂商声明优先，用户覆盖次之。 */
export function resolveDialect(providerId: string, override?: Dialect): Dialect {
  if (override) return override;
  return byId.get(providerId)?.dialect ?? "openai";
}

/**
 * 列出建议的环境变量名。桌面端在用户未手动填 Key 时尝试从这里读取。
 */
export function suggestEnvVars(providerId: string): string[] {
  return byId.get(providerId)?.env ?? [];
}

/**
 * 某个厂商是否需要密钥。
 *
 * `none` —— 本地推理，不需要密钥。
 * `optional` —— 自建网关，密钥可选。
 * `required` —— 必须提供密钥。
 *
 * 注册表里没有 auth 字段的（历史数据）按 required 处理。
 */
export function requiresAuth(providerId: string): boolean {
  const p = byId.get(providerId);
  if (!p) return true;
  return (p.auth ?? "required") !== "none";
}

/** 列出所有不需要密钥的厂商。 */
export function listKeylessProviders(): ProviderDefinition[] {
  return providers.filter((p) => (p.auth ?? "required") === "none");
}

/**
 * 列出提供免费额度（或完全免费）的厂商。
 *
 * `local` 是本地推理，零成本零门槛；
 * `trial` 是上游有免费模型的云厂商，用它的密钥调用不消耗额度。
 */
export function listFreeProviders(): ProviderDefinition[] {
  return providers.filter((p) => p.free !== undefined);
}
