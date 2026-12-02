import { useEffect, useMemo, useState } from "react";
import {
  catalogStats,
  listProvidersByRegion,
  type ProviderDefinition,
  type Region,
} from "@prism/core";

const REGION_LABEL: Record<Region, string> = {
  global: "海外",
  cn: "国产",
  local: "本地",
};

interface Props {
  selectedProvider: string;
  selectedModel: string;
  onSelect: (providerId: string, model: string) => void;
}

/**
 * 模型选择器。
 *
 * 厂商按「海外 / 国产 / 本地」分组，模型按注册表列出。
 * 用户也可以直接输入注册表里没有的模型 ID —— 模型更新太快，列表只是起点。
 */
export function ModelPicker({ selectedProvider, selectedModel, onSelect }: Props) {
  const [region, setRegion] = useState<Region>("global");
  const [expanded, setExpanded] = useState<string | null>(selectedProvider || null);
  const [customModel, setCustomModel] = useState("");
  const [query, setQuery] = useState("");

  const providers = useMemo(() => listProvidersByRegion(region), [region]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return providers;
    return providers.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.id.includes(q) ||
        p.models.some((m) => m.id.toLowerCase().includes(q)),
    );
  }, [providers, query]);

  const stats = useMemo(() => catalogStats(), []);

  useEffect(() => {
    if (selectedProvider) setExpanded((cur) => cur ?? selectedProvider);
  }, [selectedProvider]);

  return (
    <div>
      <div className="field">
        <label>搜索厂商或模型</label>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="如：deepseek / glm / qwen / claude"
        />
      </div>

      <div className="region-tabs">
        {(["global", "cn", "local"] as Region[]).map((r) => (
          <button
            key={r}
            className={`region-tab ${region === r ? "active" : ""}`}
            onClick={() => setRegion(r)}
          >
            {REGION_LABEL[r]}
          </button>
        ))}
      </div>

      <p className="hint" style={{ marginTop: 0, marginBottom: 10 }}>
        共 {stats.providers} 家厂商 · {stats.models} 个模型
      </p>

      {filtered.map((p) => (
        <ProviderCard
          key={p.id}
          provider={p}
          open={expanded === p.id}
          selectedProvider={selectedProvider}
          selectedModel={selectedModel}
          onToggle={() => setExpanded((cur) => (cur === p.id ? null : p.id))}
          onSelectModel={(model) => onSelect(p.id, model)}
        />
      ))}

      {filtered.length === 0 && <p className="hint">没有匹配的厂商。</p>}

      <div className="provider-card" style={{ marginTop: 12 }}>
        <div className="provider-head" onClick={() => setExpanded((c) => (c === "__custom" ? null : "__custom"))}>
          <span className="provider-name">手动输入模型 ID</span>
          <span className="provider-region local">custom</span>
        </div>
        {expanded === "__custom" && (
          <div className="provider-body">
            <p className="hint">注册表收录的模型会持续更新，但新模型总是更快出现在厂商自家文档里。</p>
            <input
              value={customModel}
              onChange={(e) => setCustomModel(e.target.value)}
              placeholder="模型 ID，如 doubao-seed-2-0-pro"
              style={{ marginTop: 8 }}
            />
            <div className="btn-row">
              <button
                className="btn primary"
                disabled={!customModel.trim()}
                onClick={() => onSelect(selectedProvider || "custom", customModel.trim())}
              >
                使用该模型
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ProviderCard({
  provider,
  open,
  selectedProvider,
  selectedModel,
  onToggle,
  onSelectModel,
}: {
  provider: ProviderDefinition;
  open: boolean;
  selectedProvider: string;
  selectedModel: string;
  onToggle: () => void;
  onSelectModel: (model: string) => void;
}) {
  return (
    <div className="provider-card">
      <div className="provider-head" onClick={onToggle}>
        <span className="provider-name">{provider.name}</span>
        {provider.note && <span className="tag">{provider.models.length}</span>}
        <span className={`provider-region ${provider.region}`}>{REGION_LABEL[provider.region]}</span>
      </div>
      {open && (
        <div className="provider-body">
          {provider.note && <p className="hint" style={{ margin: "10px 0 0" }}>{provider.note}</p>}
          <div className="model-list">
            {provider.models.map((m) => {
              const on = provider.id === selectedProvider && m.id === selectedModel;
              return (
                <button
                  key={m.id}
                  className={`model-item ${on ? "selected" : ""}`}
                  onClick={() => onSelectModel(m.id)}
                  title={m.name}
                >
                  <span className="mid">{m.id}</span>
                  {m.vision && <span className="tag">视觉</span>}
                  {m.reasoning && <span className="tag">推理</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
