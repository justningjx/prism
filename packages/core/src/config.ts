import type { ProviderCredential } from "./types";

/**
 * Prism 配置。
 *
 * 配置存储在四端各有不同实现（桌面用文件 + 系统钥匙串，移动端用偏好存储），
 * 因此这里只定义「形状」与合并规则，不绑定任何存储介质。
 */

export interface PrismSettings {
  /** 每个 provider 的凭据 */
  credentials: ProviderCredential[];
  /** 默认模型 */
  defaultModel?: { providerId: string; model: string };
  /** 系统提示词（soul） */
  soul?: string;
  /** 界面语言 */
  locale?: "zh-CN" | "en-US";
  /** 蜂群默认配置 */
  swarm?: {
    /** 并行工作者数量 */
    size: number;
    /** 是否自动汇总 */
    synthesize: boolean;
  };
  /** 遥测开关（默认关闭） */
  telemetry?: boolean;
}

export const DEFAULT_SETTINGS: PrismSettings = {
  credentials: [],
  locale: "zh-CN",
  swarm: { size: 3, synthesize: true },
  telemetry: false,
};

/** 深合并用户设置与默认值。 */
export function mergeSettings(partial: Partial<PrismSettings> | undefined): PrismSettings {
  if (!partial) return { ...DEFAULT_SETTINGS };
  return {
    ...DEFAULT_SETTINGS,
    ...partial,
    credentials: partial.credentials ?? [],
    swarm: { ...DEFAULT_SETTINGS.swarm!, ...(partial.swarm ?? {}) },
  };
}

/** 查找某个 provider 的凭据。 */
export function findCredential(
  settings: PrismSettings,
  providerId: string,
): ProviderCredential | undefined {
  return settings.credentials.find((c) => c.providerId === providerId);
}

/**
 * 设置凭据。已存在则合并，不存在则新增。
 */
export function upsertCredential(
  settings: PrismSettings,
  next: ProviderCredential,
): PrismSettings {
  const idx = settings.credentials.findIndex((c) => c.providerId === next.providerId);
  const credentials = [...settings.credentials];
  if (idx >= 0) {
    credentials[idx] = { ...credentials[idx], ...next };
  } else {
    credentials.push(next);
  }
  return { ...settings, credentials };
}

export function removeCredential(settings: PrismSettings, providerId: string): PrismSettings {
  return {
    ...settings,
    credentials: settings.credentials.filter((c) => c.providerId !== providerId),
  };
}
