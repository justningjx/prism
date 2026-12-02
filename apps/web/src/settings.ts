import { mergeSettings, type PrismSettings } from "@prism/core";
import { resolveHost } from "./host";

/**
 * 设置存储。
 *
 * 桌面端写入 ~/.prism/settings.json（密钥经系统钥匙串保护），
 * 移动端写入平台偏好存储，浏览器写入 localStorage。
 * UI 层只关心「读出来是一个 PrismSettings」。
 */

let cached: PrismSettings | null = null;

export async function loadSettings(): Promise<PrismSettings> {
  if (cached) return cached;
  const host = await resolveHost();
  try {
    const raw = await host.loadSettings();
    cached = mergeSettings(raw as Partial<PrismSettings>);
  } catch {
    cached = mergeSettings(undefined);
  }
  return cached;
}

export async function saveSettings(settings: PrismSettings): Promise<void> {
  cached = settings;
  const host = await resolveHost();
  await host.saveSettings(settings as unknown as Record<string, unknown>);
}

/** 同步读取已缓存的设置（避免渲染期 await）。 */
export function peekSettings(): PrismSettings | null {
  return cached;
}
