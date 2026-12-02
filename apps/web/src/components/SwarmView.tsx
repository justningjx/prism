import { useEffect, useMemo, useState } from "react";
import { listProviders, type ProviderDefinition } from "@prism/core";

interface Worker {
  providerId: string;
  model: string;
}

interface Props {
  /** 已配置的可用模型（provider+model） */
  candidates: Worker[];
  onRun: (workers: Worker[], prompt: string, synthesize: boolean) => Promise<void> | void;
  running: boolean;
}

/**
 * 蜂群视图。
 *
 * aeon 的核心主张是「让每个想法都有自己的蜂群」。
 * 这里把它变成可见的：勾选若干模型，同一个问题并行发出去，最后汇总。
 */
export function SwarmView({ candidates, onRun, running }: Props) {
  const [picked, setPicked] = useState<Worker[]>(candidates.slice(0, 3));
  const [prompt, setPrompt] = useState("");
  const [synthesize, setSynthesize] = useState(true);

  const providers = useMemo(() => listProviders(), []);

  const toggle = (w: Worker) => {
    setPicked((cur) =>
      cur.some((x) => x.providerId === w.providerId && x.model === w.model)
        ? cur.filter((x) => !(x.providerId === w.providerId && x.model === w.model))
        : [...cur, w],
    );
  };

  const grouped = useMemo(() => {
    const map = new Map<string, ProviderDefinition>();
    for (const p of providers) map.set(p.id, p);
    return map;
  }, [providers]);

  return (
    <div style={{ width: "100%", maxWidth: 1100, margin: "0 auto", padding: 20 }}>
      <div className="field">
        <label>选择参与蜂群的模型（可多选）</label>
        <div className="worker-pick">
          {candidates.map((c) => {
            const on = picked.some((x) => x.providerId === c.providerId && x.model === c.model);
            return (
              <button
                key={`${c.providerId}/${c.model}`}
                className={`chip ${on ? "on" : ""}`}
                onClick={() => toggle(c)}
                title={grouped.get(c.providerId)?.name}
              >
                {c.providerId}/{c.model}
              </button>
            );
          })}
        </div>
        {candidates.length === 0 && (
          <p className="hint">还没有已配置的模型。请先在「模型」页选择并配置一个厂商。</p>
        )}
      </div>

      <div className="field">
        <label>问题</label>
        <textarea
          rows={4}
          value={prompt}
          placeholder="同一个问题，同时问给多个模型…"
          onChange={(e) => setPrompt(e.target.value)}
        />
      </div>

      <div className="btn-row" style={{ marginBottom: 16 }}>
        <button
          className="btn primary"
          disabled={running || picked.length === 0 || !prompt.trim()}
          onClick={() => onRun(picked, prompt, synthesize)}
        >
          {running ? "蜂群运行中…" : `启动蜂群（${picked.length}）`}
        </button>
        <label className="hint" style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input
            type="checkbox"
            style={{ width: "auto" }}
            checked={synthesize}
            onChange={(e) => setSynthesize(e.target.checked)}
          />
          自动汇总
        </label>
      </div>

      <SwarmResults />
    </div>
  );
}

interface SwarmOutput {
  workers: Array<{
    workerId: string;
    label: string;
    model: { providerId: string; model: string };
    content: string;
    error?: string;
  }>;
  synthesis?: string;
}

let lastResult: SwarmOutput | null = null;
const listeners = new Set<(r: SwarmOutput | null) => void>();

export function publishSwarmResult(r: SwarmOutput | null) {
  lastResult = r;
  listeners.forEach((l) => l(r));
}

function SwarmResults() {
  const [result, setResult] = useState<SwarmOutput | null>(lastResult);

  useEffect(() => {
    listeners.add(setResult);
    return () => {
      listeners.delete(setResult);
    };
  }, []);

  if (!result) return null;

  return (
    <>
      {result.synthesis && (
        <div className="synthesis">
          <h3>汇总</h3>
          <div style={{ whiteSpace: "pre-wrap" }}>{result.synthesis}</div>
        </div>
      )}
      <div className="swarm-grid">
        {result.workers.map((w) => (
          <div key={w.workerId} className="swarm-card">
            <h4>
              {w.label}
              {w.error && <span className="status-err">失败</span>}
            </h4>
            <div className="swarm-model">
              {w.model.providerId}/{w.model.model}
            </div>
            <div className="swarm-output">{w.error ?? w.content}</div>
          </div>
        ))}
      </div>
    </>
  );
}
