import { useEffect, useMemo, useState } from "react";
import {
  findCredential,
  getProvider,
  upsertCredential,
  type PrismSettings,
} from "@prism/core";
import { listProviders, type ProviderDefinition } from "@prism/core";
import { PairingPanel } from "./PairingPanel";
import type { DiscoveredSource } from "../host";

interface Props {
  settings: PrismSettings;
  onChange: (next: PrismSettings) => void;
  onTest: (providerId: string, apiKey: string, baseUrl: string) => Promise<string>;
  /** 当前平台 —— 跨端共享面板按平台显示「导出」或「导入」。 */
  platform?: "desktop" | "android" | "harmony" | "web";
  /** 扫描本机 AI 助手的能力 —— 只有桌面端有。 */
  discoverModels?: () => Promise<DiscoveredSource[]>;
  /** 查某个厂商在环境变量里是否已有密钥（桌面端可用）。 */
  envValue?: (providerId: string) => string | undefined;
}

const TABS: Array<{ key: "keys" | "general" | "pairing"; label: string }> = [
  { key: "keys", label: "API 密钥" },
  { key: "pairing", label: "跨端共享" },
  { key: "general", label: "通用" },
];

/**
 * 设置面板。
 *
 * 密钥只存在本地（桌面端加密后写文件，移动端写偏好存储），
 * 不会同步到任何服务器 —— Prism 没有账号系统。
 */
export function SettingsPanel({ settings, onChange, onTest, platform = "web", discoverModels, envValue }: Props) {
  const [tab, setTab] = useState<"keys" | "general" | "pairing">("keys");
  const [drafts, setDrafts] = useState<Record<string, { apiKey: string; baseUrl: string }>>({});
  const [status, setStatus] = useState<Record<string, string>>({});
  const [testing, setTesting] = useState<string | null>(null);

  const providers = useMemo(() => {
    // 排序：先本地推理（零成本、免密钥），再是有免费模型的云厂商，
    // 最后是需要付费的。用户最省事的选项应该排在最上面。
    const rank = (p: ProviderDefinition) => {
      if (p.free === "local") return 0;
      if (p.free === "trial") return 1;
      return 2;
    };
    return [...listProviders()].sort(
      (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name),
    );
  }, []);

  useEffect(() => {
    const next: Record<string, { apiKey: string; baseUrl: string }> = {};
    for (const p of providers) {
      const c = findCredential(settings, p.id);
      next[p.id] = {
        apiKey: c?.apiKey ?? "",
        baseUrl: c?.baseUrl ?? p.baseUrl,
      };
    }
    setDrafts(next);
  }, [settings, providers]);

  const save = (providerId: string) => {
    const d = drafts[providerId];
    if (!d) return;
    const provider = getProvider(providerId);
    const baseUrl = d.baseUrl.trim();
    // 与默认端点一致时不重复存储
    const effectiveBase = baseUrl === provider?.baseUrl ? undefined : baseUrl;
    onChange(
      upsertCredential(settings, {
        providerId,
        apiKey: d.apiKey.trim(),
        baseUrl: effectiveBase,
        enabled: true,
      }),
    );
  };

  const runTest = async (providerId: string) => {
    setTesting(providerId);
    setStatus((s) => ({ ...s, [providerId]: "" }));
    try {
      const d = drafts[providerId];
      const msg = await onTest(providerId, d.apiKey.trim(), d.baseUrl.trim());
      setStatus((s) => ({ ...s, [providerId]: msg }));
    } catch (err) {
      setStatus((s) => ({ ...s, [providerId]: `失败：${(err as Error).message}` }));
    } finally {
      setTesting(null);
    }
  };

  return (
    <div>
      <div className="region-tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`region-tab ${tab === t.key ? "active" : ""}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "keys" ? (
        <>
          <p className="hint" style={{ marginTop: 0 }}>
            密钥保存在本机。桌面端写入用户目录并使用系统钥匙串保护，移动端写入平台偏好存储。
          </p>
          {providers.map((p) => {
            const d = drafts[p.id] ?? { apiKey: "", baseUrl: p.baseUrl };
            const st = status[p.id];
            // 本地推理不需要密钥 —— 展示成「无需密钥」而不是一个空输入框
            const keyless = (p.auth ?? "required") === "none";
            const optional = p.auth === "optional";
            return (
              <div key={p.id} className="provider-card">
                <div className="provider-head">
                  <span className="provider-name">{p.name}</span>
                  <span className={`provider-region ${p.region}`}>
                    {p.region === "global" ? "海外" : p.region === "cn" ? "国产" : "本地"}
                  </span>
                  {p.free === "local" && <span className="provider-badge free">零成本</span>}
                  {p.free === "trial" && <span className="provider-badge trial">有免费模型</span>}
                </div>
                <div className="provider-body">
                  {keyless ? (
                    <p className="hint" style={{ marginTop: 0 }}>
                      本地推理，不需要 API Key。只要服务在跑（默认 {p.baseUrl}），直接就能用。
                    </p>
                  ) : (
                    <div className="field">
                      <label>API Key{optional && "（可选）"}</label>
                      <input
                        type="password"
                        value={d.apiKey}
                        placeholder={p.env[0] ? `或设置环境变量 ${p.env[0]}` : "sk-..."}
                        onChange={(e) =>
                          setDrafts((s) => ({ ...s, [p.id]: { ...d, apiKey: e.target.value } }))
                        }
                      />
                      {p.docsUrl && (
                        <a
                          className="provider-doc-link"
                          href={p.docsUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          在这里获取 API Key →
                        </a>
                      )}
                      {envValue?.(p.id) && !d.apiKey && (
                        <div className="provider-env-hint">
                          <span>检测到环境变量里已有密钥</span>
                          <button
                            className="btn tiny"
                            onClick={() => {
                              const v = envValue(p.id);
                              if (!v) return;
                              setDrafts((s) => ({
                                ...s,
                                [p.id]: { ...d, apiKey: v },
                              }));
                            }}
                          >
                            一键采用
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="field">
                    <label>Base URL</label>
                    <input
                      value={d.baseUrl}
                      placeholder="https://..."
                      onChange={(e) =>
                        setDrafts((s) => ({ ...s, [p.id]: { ...d, baseUrl: e.target.value } }))
                      }
                    />
                  </div>
                  <div className="btn-row">
                    <button className="btn primary" onClick={() => save(p.id)}>
                      保存
                    </button>
                    <button
                      className="btn"
                      disabled={testing === p.id}
                      onClick={() => runTest(p.id)}
                    >
                      {testing === p.id ? "测试中…" : "测试连通"}
                    </button>
                  </div>
                  {st && (
                    <p className={`hint ${st.startsWith("失败") ? "status-err" : "status-ok"}`} style={{ marginBottom: 0 }}>
                      {st}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </>
      ) : tab === "pairing" ? (
        <PairingPanel settings={settings} onChange={onChange} platform={platform} discoverModels={discoverModels} />
      ) : (
        <>
          <div className="field">
            <label>系统提示词（Soul）</label>
            <textarea
              rows={6}
              value={settings.soul ?? ""}
              placeholder="定义棱镜的人格与行为准则…"
              onChange={(e) => onChange({ ...settings, soul: e.target.value })}
            />
          </div>
          <div className="field">
            <label>蜂群规模</label>
            <input
              type="number"
              min={1}
              max={8}
              value={settings.swarm?.size ?? 3}
              onChange={(e) =>
                onChange({
                  ...settings,
                  swarm: { ...settings.swarm!, size: Math.max(1, Math.min(8, Number(e.target.value) || 1)) },
                })
              }
            />
          </div>
          <label className="hint" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              type="checkbox"
              style={{ width: "auto" }}
              checked={settings.swarm?.synthesize ?? true}
              onChange={(e) =>
                onChange({ ...settings, swarm: { ...settings.swarm!, synthesize: e.target.checked } })
              }
            />
            蜂群完成后自动汇总各家答案
          </label>
        </>
      )}
    </div>
  );
}
