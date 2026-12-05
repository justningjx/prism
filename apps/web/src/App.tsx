import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  ChatClient,
  detectLocalServices,
  findCredential,
  listProviders,
  mergeSettings,
  requiresAuth,
  runSwarm,
  suggestEnvVars,
  type ChatChunk,
  type Message,
  type PrismSettings,
} from "@prism/core";
import { resolveHost, type PrismHost } from "./host";
import { loadSettings, saveSettings } from "./settings";
import { MessageList } from "./components/MessageList";
import { Onboarding } from "./components/Onboarding";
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
  // 首启引导：一个厂商都没配过时出现。引导页会自己探测本机推理服务，
  // 所以「本机就跑着 Ollama」也算有可用配置，不必强制走引导。
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingChecked, setOnboardingChecked] = useState(false);

  useEffect(() => {
    void resolveHost().then(setHost);
    void loadSettings().then(setSettings);
  }, []);

  /**
   * 判断要不要显示首启引导。
   *
   * 条件：一个厂商都没配过，且本机也没跑着推理服务。
   * 后半个条件很重要 —— 用户装了 Ollama 的话，引导页对他是有用的
   * （告诉他服务已就绪），但如果他已经配好了，就不该再打扰。
   */
  useEffect(() => {
    if (!host || onboardingChecked) return;
    let cancelled = false;
    void (async () => {
      const loaded = await loadSettings();
      if (cancelled) return;
      if (loaded.credentials.length > 0) {
        setOnboardingChecked(true);
        return;
      }
      // 本机有推理服务就说明用户已经就绪，不必打断
      try {
        const services = await detectLocalServices((req) => host.request(req), 800);
        if (!cancelled && services.length === 0) {
          setShowOnboarding(true);
        }
      } catch {
        // 探测失败不阻塞使用
      } finally {
        if (!cancelled) setOnboardingChecked(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [host, onboardingChecked]);

  /**
   * 环境变量缓存。
   *
   * 读取是异步的（要过 IPC），而 ChatClient 的 getEnv 是同步的，
   * 所以启动时把注册表里登记过的变量一次性读出来缓存起来。
   */
  const envCache = useMemo(() => new Map<string, string>(), [host, settings]);

  const client = useMemo(
    () =>
      new ChatClient({
        send: (req) => host?.request(req) ?? Promise.reject(new Error("宿主尚未就绪")),
        getApiKey: (pid) => findCredential(settings, pid)?.apiKey,
        getBaseUrl: (pid) => findCredential(settings, pid)?.baseUrl,
        // 环境变量兜底：用户在设置里填了密钥就用填的，
        // 没填就回退到宿主提供的环境变量（桌面端可用）。
        // 这样设置面板里「或设置环境变量 OPENAI_API_KEY」的提示才是真的。
        getEnv: host?.readEnv ? (name: string) => envCache.get(name) : undefined,
      }),
    [host, settings, envCache],
  );

  useEffect(() => {
    if (!host?.readEnv) return;
    let cancelled = false;
    void (async () => {
      const names = new Set<string>();
      for (const p of listProviders()) {
        for (const n of p.env) names.add(n);
      }
      const entries = await Promise.all(
        [...names].map(async (n) => [n, await host.readEnv!(n)] as const),
      );
      if (cancelled) return;
      for (const [n, v] of entries) {
        if (v) envCache.set(n, v);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [host, envCache]);

  /**
   * 自动选一个能用的模型。
   *
   * 没有这一步的话，用户配好了密钥还要自己去下拉框里挑 —— 而默认的
   * openai/gpt-4o 很可能根本没配，一打开就是「未配置密钥」。
   *
   * 优先级：
   *   1. 已配置且有密钥的 provider（按注册表顺序，本地的排前面）
   *   2. 环境变量里有密钥的 provider
   *   3. 都没有就保持原样
   */
  const autoSelected = useRef(false);
  useEffect(() => {
    if (autoSelected.current) return;
    const all = listProviders();

    // 已经手选过的就别覆盖
    const hasUsable =
      settings.credentials.some((c) => c.enabled && c.apiKey) ||
      all.some(
        (p) =>
          p.env.some((n) => envCache.get(n)) &&
          settings.credentials.find((c) => c.providerId === p.id)?.enabled !== false,
      );
    if (!hasUsable) return;

    // 找第一个可用的：优先有密钥的凭据，其次环境变量
    const byCredential = settings.credentials.find((c) => c.enabled && c.apiKey);
    let chosen: { providerId: string; model: string } | undefined;

    if (byCredential) {
      const p = all.find((x) => x.id === byCredential.providerId);
      if (p) {
        const m =
          p.models.find((mm) => mm.id === byCredential.extraModels?.[0]) ??
          p.models[0];
        if (m) chosen = { providerId: p.id, model: m.id };
      }
    }

    if (!chosen) {
      for (const p of all) {
        const hasEnv = p.env.some((n) => envCache.get(n));
        if (!hasEnv) continue;
        const m = p.models[0];
        if (m) {
          chosen = { providerId: p.id, model: m.id };
          break;
        }
      }
    }

    if (chosen) {
      autoSelected.current = true;
      setProviderId(chosen.providerId);
      setModel(chosen.model);
    }
  }, [settings.credentials, envCache]);

  /** 某个 provider 在环境变量里是否已经有密钥。 */
  const providerEnvValue = useCallback(
    (pid: string): string | undefined => {
      for (const name of suggestEnvVars(pid)) {
        const v = envCache.get(name);
        if (v) return v;
      }
      return undefined;
    },
    [envCache],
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
    // 本地推理（Ollama / LM Studio 等）不需要密钥 —— 别拦着用户。
    // 自建网关（auth=optional）也允许匿名访问。
    const needsKey = requiresAuth(providerId);
    const hasKey = Boolean(cred?.apiKey) || Boolean(providerEnvValue(providerId));
    if (needsKey && !hasKey) {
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
      {/* 首启引导：只在还没配过任何厂商时出现 */}
      {showOnboarding && (
        <Onboarding
          host={host}
          configuredCount={settings.credentials.length}
          onPick={(pid, model) => {
            setProviderId(pid);
            if (model) setModel(model);
            setShowOnboarding(false);
            setView("chat");
          }}
          onSkip={() => setShowOnboarding(false)}
        />
      )}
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
              <SettingsPanel platform={host?.platform ?? "web"} discoverModels={host?.discoverModels} envValue={providerEnvValue} settings={settings} onChange={updateSettings} onTest={testProvider} />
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
            <SettingsPanel platform={host?.platform ?? "web"} discoverModels={host?.discoverModels} envValue={providerEnvValue} settings={settings} onChange={updateSettings} onTest={testProvider} />
          )}
        </div>
      </aside>
    </div>
  );
}
