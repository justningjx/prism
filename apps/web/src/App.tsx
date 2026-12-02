import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChatClient,
  findCredential,
  listProviders,
  mergeSettings,
  runSwarm,
  type ChatChunk,
  type Message,
  type PrismSettings,
} from "@prism/core";
import { resolveHost, type PrismHost } from "./host";
import { loadSettings, saveSettings } from "./settings";
import { MessageList } from "./components/MessageList";
import { ModelPicker } from "./components/ModelPicker";
import { SettingsPanel } from "./components/SettingsPanel";
import { SwarmView, publishSwarmResult } from "./components/SwarmView";

type View = "chat" | "swarm" | "settings";
type InspectorTab = "models" | "settings";

export function App() {
  
  const [settings, setSettings] = useState<PrismSettings>(() => mergeSettings(undefined));
  const [view, setView] = useState<View>("chat");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("models");
  const [providerId, setProviderId] = useState("openai");
  const [model, setModel] = useState("gpt-4o");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [swarmRunning, setSwarmRunning] = useState(false);
  const [showInspector, setShowInspector] = useState(false);
  const [host, setHost] = useState<PrismHost | null>(null);

  useEffect(() => {
    void resolveHost().then(setHost);
    void loadSettings().then(setSettings);
  }, []);

  const client = useMemo(
    () =>
      new ChatClient({
        send: (req) => host?.request(req) ?? Promise.reject(new Error("宿主尚未就绪")),
        getApiKey: (pid) => findCredential(settings, pid)?.apiKey,
        getBaseUrl: (pid) => findCredential(settings, pid)?.baseUrl,
      }),
    [host, settings],
  );

  const updateSettings = useCallback((next: PrismSettings) => {
    setSettings(next);
    void saveSettings(next);
  }, []);

  const providerMeta = useMemo(
    () => listProviders().find((p) => p.id === providerId),
    [providerId],
  );

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || busy) return;
    const cred = findCredential(settings, providerId);
    if (!cred?.apiKey) {
      setError(`尚未配置「${providerMeta?.name ?? providerId}」的 API Key，请在右侧「设置」中填写。`);
      setInspectorTab("settings");
      setShowInspector(true);
      return;
    }

    const next: Message[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError(undefined);
    setStreaming("");

    const history: Message[] = settings.soul
      ? [{ role: "system", content: settings.soul }, ...next]
      : next;

    try {
      let acc = "";
      const result = await client.chatStream(
        {
          providerId,
          model,
          messages: history,
          stream: true,
        },
        (chunk: ChatChunk) => {
          if (chunk.delta) {
            acc += chunk.delta;
            setStreaming(acc);
          }
        },
      );
      setMessages([
        ...next,
        { role: "assistant", content: result.content || acc },
      ]);
      setStreaming("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }, [busy, client, input, messages, model, providerId, providerMeta, settings]);

  const testProvider = useCallback(
    async (pid: string, apiKey: string, baseUrl: string): Promise<string> => {
      const probe = new ChatClient({
        send: (req) => host?.request(req) ?? Promise.reject(new Error("宿主尚未就绪")),
        getApiKey: () => apiKey,
        getBaseUrl: () => baseUrl,
      });
      const provider = listProviders().find((p) => p.id === pid);
      const first = provider?.models[0]?.id;
      if (!first) return "该厂商没有可用模型可测试";
      await probe.chat({
        providerId: pid,
        model: first,
        messages: [{ role: "user", content: "hi" }],
        maxTokens: 8,
      });
      return "连通正常";
    },
    [host],
  );

  const runSwarmTask = useCallback(
    async (workers: Array<{ providerId: string; model: string }>, prompt: string, synthesize: boolean) => {
      setSwarmRunning(true);
      publishSwarmResult(null);
      try {
        const result = await runSwarm(
          {
            prompt,
            system: settings.soul,
            synthesize,
            workers: workers.map((w, i) => ({
              id: `w${i}`,
              label: w.model,
              model: { providerId: w.providerId, model: w.model },
            })),
          },
          {
            invoke: async (m, msgs, opts) =>
              client.chat({
                providerId: m.providerId,
                model: m.model,
                messages: opts.system ? [{ role: "system", content: opts.system }, ...msgs] : msgs,
                system: opts.system,
              }),
          },
        );
        publishSwarmResult(result as never);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setSwarmRunning(false);
      }
    },
    [client, settings.soul],
  );

  const swarmCandidates = useMemo(
    () =>
      settings.credentials
        .filter((c) => c.enabled && c.apiKey)
        .map((c) => {
          const p = listProviders().find((x) => x.id === c.providerId);
          const m = p?.models[0];
          return m ? { providerId: c.providerId, model: m.id } : null;
        })
        .filter((x): x is { providerId: string; model: string } => x !== null),
    [settings.credentials],
  );

  return (
    <div className={`app ${showInspector ? "show-inspector" : ""}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark" />
          <div className="brand-text">
            <h1>棱镜 Prism</h1>
            <p>{host?.platform ?? "loading"} · v{host?.version ?? "—"}</p>
          </div>
        </div>
        <div className="sidebar-section">工作区</div>
        <div className="sidebar-list">
          <button
            className={`nav-item ${view === "chat" ? "active" : ""}`}
            onClick={() => setView("chat")}
          >
            <span className="dot" />
            对话
          </button>
          <button
            className={`nav-item ${view === "swarm" ? "active" : ""}`}
            onClick={() => setView("swarm")}
          >
            <span className="dot" />
            蜂群
          </button>
          <button
            className={`nav-item ${view === "settings" ? "active" : ""}`}
            onClick={() => {
              setView("settings");
              setInspectorTab("settings");
              setShowInspector(true);
            }}
          >
            <span className="dot" />
            设置
          </button>
        </div>
        <div className="sidebar-foot">
          <span>MIT · 开源</span>
          <span>{settings.credentials.filter((c) => c.apiKey).length} 个厂商就绪</span>
        </div>
      </aside>

      <main className="main">
        <div className="main-head">
          <button
            className="btn mobile-only"
            onClick={() => setShowInspector((s) => !s)}
          >
            模型
          </button>
          <h2>
            {view === "chat"
              ? `${providerMeta?.name ?? providerId} · ${model}`
              : view === "swarm"
                ? "蜂群 · 多模型并行"
                : "设置"}
          </h2>
          {view === "chat" && (
            <span className="badge accent">
              {providerMeta?.region === "cn" ? "国产" : providerMeta?.region === "local" ? "本地" : "海外"}
            </span>
          )}
        </div>

        {view === "chat" && (
          <>
            <div className="messages">
              <MessageList
                messages={messages}
                streamingText={streaming}
                streamingModel={`${providerMeta?.name ?? providerId} · ${model}`}
                error={error}
              />
            </div>
            <div className="composer">
              <div className="composer-row">
                <textarea
                  value={input}
                  placeholder="输入消息，Enter 发送，Shift+Enter 换行"
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                />
                <button className="send-btn" disabled={busy || !input.trim()} onClick={() => void send()}>
                  {busy ? "生成中" : "发送"}
                </button>
              </div>
              <div className="composer-hint">
                <span>模型：{model}</span>
                <span>厂商：{providerMeta?.name ?? providerId}</span>
                {settings.soul && <span>已启用自定义 Soul</span>}
              </div>
            </div>
          </>
        )}

        {view === "swarm" && (
          <div className="messages" style={{ display: "block", overflowY: "auto" }}>
            <SwarmView
              candidates={swarmCandidates}
              running={swarmRunning}
              onRun={(w, p, s) => void runSwarmTask(w, p, s)}
            />
          </div>
        )}

        {view === "settings" && (
          <div className="messages" style={{ display: "block", overflowY: "auto" }}>
            <div style={{ maxWidth: 720, margin: "0 auto", padding: 20 }}>
              <SettingsPanel settings={settings} onChange={updateSettings} onTest={testProvider} />
            </div>
          </div>
        )}
      </main>

      <aside className="inspector">
        <div className="inspector-head">
          <div className="region-tabs" style={{ margin: 0, flex: 1 }}>
            <button
              className={`region-tab ${inspectorTab === "models" ? "active" : ""}`}
              onClick={() => setInspectorTab("models")}
            >
              模型
            </button>
            <button
              className={`region-tab ${inspectorTab === "settings" ? "active" : ""}`}
              onClick={() => setInspectorTab("settings")}
            >
              设置
            </button>
          </div>
          <button className="btn mobile-only" onClick={() => setShowInspector(false)}>
            关闭
          </button>
        </div>
        <div className="inspector-body">
          {inspectorTab === "models" ? (
            <ModelPicker
              selectedProvider={providerId}
              selectedModel={model}
              onSelect={(pid, mid) => {
                setProviderId(pid);
                setModel(mid);
              }}
            />
          ) : (
            <SettingsPanel settings={settings} onChange={updateSettings} onTest={testProvider} />
          )}
        </div>
      </aside>
    </div>
  );
}
