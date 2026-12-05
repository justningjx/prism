import type { PrismSettings } from "./config";

/**
 * 跨端配置共享。
 *
 * 场景：电脑上已经配好了 WorkBuddy、千问办公、Kimi、小艺 等模型，
 * 手机上不想再输一遍密钥 —— 也不该让用户再输一遍。
 *
 * 做法：桌面端把配置用配对密码加密成一串「配对码」，
 * 手机粘贴这串码就能导入。
 *
 * 为什么用配对密码而不是自动同步：
 *   - Prism 没有账号系统，也不想有
 *   - 自动同步需要一个能联网的服务器，等于把密钥交给第三方
 *   - 配对码是端到端的：密码只有用户知道，密文谁拿到都解不开
 *
 * 格式：`PRISM1.<base64url(iv)>.<base64url(ciphertext)>`
 * 用 base64url 而不是 base64，是为了能直接复制粘贴与放进二维码。
 */

/** 配对码前缀 —— 兼作版本号与格式标识。 */
const PREFIX = "PRISM1";

/** 配对码里承载的数据。 */
export interface PairingPayload {
  /** 导出的凭据 */
  credentials: PrismSettings["credentials"];
  /** 默认模型 */
  defaultModel?: PrismSettings["defaultModel"];
  /** 导出时间（ISO 字符串），给人看的 */
  exportedAt: string;
  /** 导出来源的标识，方便手机端显示「来自 xxx」 */
  source?: string;
}

/* ---------- 编码工具 ---------- */

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* ---------- 密钥派生 ---------- */

/**
 * 从配对密码派生 AES 密钥。
 *
 * 用 PBKDF2 而不是直接哈希密码：配对密码通常较短，
 * PBKDF2 的迭代能显著提高暴力破解的成本。
 * 10 万次迭代在手机上约 100~300 毫秒，可接受。
 */
async function deriveKey(
  password: string,
  salt: Uint8Array,
  iterations = 100_000,
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as unknown as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * 生成配对码。
 *
 * @param settings 要导出的配置
 * @param password 配对密码（手机端要用同一个密码解密）
 * @param source  来源标识，例如「Windows 桌面端」
 */
export async function exportPairingCode(
  settings: PrismSettings,
  password: string,
  source?: string,
): Promise<string> {
  if (!password) throw new Error("配对密码不能为空");

  const payload: PairingPayload = {
    credentials: settings.credentials.filter((c) => c.apiKey || c.enabled !== false),
    defaultModel: settings.defaultModel,
    exportedAt: new Date().toISOString(),
    source,
  };

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(password, salt);

  const plain = new TextEncoder().encode(JSON.stringify(payload));
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: iv as unknown as BufferSource },
      key,
      plain as unknown as BufferSource,
    ),
  );

  // salt 也拼进去 —— 派生密钥要用
  const packed = new Uint8Array(salt.length + iv.length + cipher.length);
  packed.set(salt, 0);
  packed.set(iv, salt.length);
  packed.set(cipher, salt.length + iv.length);

  return `${PREFIX}.${toBase64Url(packed)}`;
}

/**
 * 解析配对码。
 *
 * @param code      配对码
 * @param password  配对密码
 * @returns 解析出的配置；密码不对时抛错
 */
export async function importPairingCode(
  code: string,
  password: string,
): Promise<PairingPayload> {
  const trimmed = code.trim().replace(/\s+/g, "");
  const parts = trimmed.split(".");
  if (parts.length !== 2 || parts[0] !== PREFIX) {
    throw new Error("这不是有效的配对码");
  }

  const packed = fromBase64Url(parts[1]);
  if (packed.length < 29) {
    throw new Error("配对码不完整");
  }

  const salt = packed.slice(0, 16);
  const iv = packed.slice(16, 28);
  const cipher = packed.slice(28);
  const key = await deriveKey(password, salt);

  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as unknown as BufferSource },
      key,
      cipher as unknown as BufferSource,
    );
  } catch {
    // AES-GCM 校验失败 —— 密码不对，或密文被改过
    throw new Error("配对密码不正确");
  }

  const payload = JSON.parse(new TextDecoder().decode(plain)) as PairingPayload;
  if (!Array.isArray(payload.credentials)) {
    throw new Error("配对码内容异常");
  }
  return payload;
}

/**
 * 把配对内容合并进已有配置。
 *
 * 用「合并」而不是「覆盖」：手机端自己配的东西（比如本地推理）
 * 不该被覆盖掉。
 */
export function mergeImportedSettings(
  current: PrismSettings,
  payload: PairingPayload,
): PrismSettings {
  const credentials = [...current.credentials];
  for (const incoming of payload.credentials) {
    const idx = credentials.findIndex((c) => c.providerId === incoming.providerId);
    if (idx >= 0) {
      // 已存在的条目：只补上缺失的字段，不清空用户改过的
      credentials[idx] = {
        ...credentials[idx],
        ...(incoming.apiKey ? { apiKey: incoming.apiKey } : {}),
        ...(incoming.baseUrl ? { baseUrl: incoming.baseUrl } : {}),
      };
    } else {
      credentials.push(incoming);
    }
  }
  return {
    ...current,
    credentials,
    defaultModel: payload.defaultModel ?? current.defaultModel,
  };
}

/** 生成一个足够随机的配对密码建议。 */
export function suggestPairingPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 去掉容易混淆的 I O 0 1
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  // 4-4-4 分组，好读也好念
  return out.replace(/(.{4})(?=.)/g, "$1-");
}
