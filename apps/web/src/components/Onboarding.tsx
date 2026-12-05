import { useEffect, useState } from "react";
import {
  detectLocalServices,
  listFreeProviders,
  listKeylessProviders,
  type LocalService,
} from "@prism/core";
import type { PrismHost } from "../host";

interface Props {
  host: PrismHost | null;
  /** 已在设置里配好的凭据数量。0 表示还没配过。 */
  configuredCount: number;
  /** 用户选择某个厂商后回调。 */
  onPick: (providerId: string, model?: string) => void;
  onSkip: () => void;
}

/**
 * 首启引导。
 *
 * 用户装完应用打开，第一个问题一定是「我现在能用什么？」
 * 棱镜的答案分三层，从省事到麻烦：
 *
 *  1. 本机已经跑着的推理服务 —— 零成本、零配置，此刻就能用
 *  2. 提供免费模型的云厂商 —— 需要一把密钥，但调用不花钱
 *  3. 其余厂商 —— 需要付费密钥
 *
 * 第一层是自动发现的：探一下 127.0.0.1 的常见端口就知道了。
 * 所以「装好就能用」在本地推理这条路上是真的成立。
 */

/** 各家申请密钥的入口。 */
const SIGNUP_LINKS: Record<string, string> = {
  openrouter: "https://openrouter.ai/keys",
  google: "https://aistudio.google.com/apikey",
  groq: "https://console.groq.com/keys",
  nvidia: "https://build.nvidia.com",
  cohere: "https://dashboard.cohere.com/api-keys",
  zhipuai: "https://open.bigmodel.cn/usercenter/apikeys",
  zai: "https://z.ai/manage-apikey/apikey-list",
  modelscope: "https://modelscope.cn/my/myaccesstoken",
  "siliconflow-cn": "https://cloud.siliconflow.cn/account/ak",
  sensenova: "https://console.sensecore.cn/xixiu/web/manage/apiKey",
  aihubmix: "https://aihubmix.com/token",
  deepseek: "https://platform.deepseek.com/api_keys",
  moonshotai: "https://platform.moonshot.cn/console/api-keys",
  "moonshotai-cn": "https://platform.moonshot.cn/console/api-keys",
  volcengine: "https://console.volcengine.com/ark/region:ark+cn-beijing/apiKey",
  "alibaba-cn": "https://bailian.console.aliyun.com/?apiKey=1",
  "minimax-cn": "https://platform.minimaxi.com/user-center/basic-information/interface-key",
  stepfun: "https://platform.stepfun.com/user/apikey",
  siliconflow: "https://cloud.siliconflow.cn/account/ak",
};

export function Onboarding({ host, configuredCount, onPick, onSkip }: Props) {
  const [services, setServices] = useState<LocalService[] | null>(null);
  const [probing, setProbing] = useState(true);

  useEffect(() => {
    if (!host) return;
    let cancelled = false;
    void (async () => {
      try {
        const found = await detectLocalServices((req) => host.request(req));
        if (!cancelled) setServices(found);
      } catch {
        if (!cancelled) setServices([]);
      } finally {
        if (!cancelled) setProbing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [host]);

  const keyless = listKeylessProviders();
  const freeCloud = listFreeProviders().filter((p) => p.free === "trial");

  return (
    <div className="onboarding">
      <div className="onboarding-inner">
        <p className="onboarding-kicker">欢迎使用棱镜</p>
        <h1 className="onboarding-title">一个入口，接入所有模型</h1>
        <p className="onboarding-sub">
          棱镜不替你保管任何账号，也没有中转服务器。下面按「省事的程度」排好了上手方式 ——
          从完全免费的本地推理，到有免费额度的云厂商。
        </p>

        {/* 第零层：已经在用 WorkBuddy —— 订阅已经付过了，最该先用这条 */}
        <section className="ob-section ob-section-first">
          <h2 className="ob-section-title">
            <span className="ob-step">0</span>
            已经在用 WorkBuddy？
            <span className="ob-tag">订阅直接复用</span>
          </h2>
          <p className="ob-hint">
            WorkBuddy 的订阅走的是腾讯云 Token Plan，一套额度能同时用混元、GLM、Kimi、
            DeepSeek 等 20 多个模型。棱镜已经内嵌这个通道 —— 填一次密钥就能跑，
            不用再单独买一份。
          </p>
          <div className="ob-cards">
            <div className="ob-card ob-card-featured">
              <div className="ob-card-head">
                <span className="ob-card-name">腾讯云 Token Plan</span>
                <span className="ob-badge ready">推荐</span>
              </div>
              <div className="ob-card-meta">tokenhub.tencentmaas.com/plan/v3</div>
              <div className="ob-card-meta">
                22 个模型 · 混元 Hy4 / GLM-5.4 / Kimi K3 / DeepSeek V4 / MiniMax M3
              </div>
              <div className="ob-card-actions">
                <button
                  className="btn primary"
                  onClick={() => onPick("tencent-token-plan")}
                >
                  用这个通道
                </button>
                <a
                  className="ob-doc-link"
                  href="https://cloud.tencent.com.cn/document/product/1301/130060"
                  target="_blank"
                  rel="noreferrer"
                >
                  怎么拿密钥？
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 第一层：本机已跑着的推理服务 */}
        <section className="ob-section">
          <h2 className="ob-section-title">
            <span className="ob-step">1</span>
            本机推理服务
            <span className="ob-tag">零成本 · 零配置</span>
          </h2>
          {probing ? (
            <p className="ob-hint">正在探测本机…</p>
          ) : services && services.length > 0 ? (
            <div className="ob-cards">
              {services.map((s) => (
                <button
                  key={s.providerId}
                  className="ob-card ready"
                  onClick={() => onPick(s.providerId, s.models[0])}
                >
                  <div className="ob-card-head">
                    <span className="ob-card-name">{s.name}</span>
                    <span className="ob-badge ready">已就绪</span>
                  </div>
                  <div className="ob-card-meta">{s.baseUrl}</div>
                  <div className="ob-card-meta">
                    {s.models.length > 0
                      ? `${s.models.length} 个模型：${s.models.slice(0, 3).join(", ")}`
                      : "服务在跑，但还没拉取模型"}
                  </div>
                  <div className="ob-card-cta">点这里直接开始 →</div>
                </button>
              ))}
            </div>
          ) : (
            <div className="ob-cards">
              {keyless.map((p) => (
                <div key={p.id} className="ob-card">
                  <div className="ob-card-head">
                    <span className="ob-card-name">{p.name}</span>
                    <span className="ob-badge">未检测到</span>
                  </div>
                  <div className="ob-card-meta">{p.baseUrl}</div>
                  <div className="ob-card-meta">
                    {p.id === "ollama" && "装好 Ollama 并启动后，这里就会变成「已就绪」"}
                    {p.id === "lmstudio" && "在 LM Studio 里开启本地服务器即可"}
                    {p.id === "localai" && "启动 LocalAI 服务后即可"}
                    {p.id === "vllm" && "用 vllm serve 启动后即可"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 第二层：有免费模型的云厂商 */}
        <section className="ob-section">
          <h2 className="ob-section-title">
            <span className="ob-step">2</span>
            有免费模型的厂商
            <span className="ob-tag">需要密钥 · 调用不花钱</span>
          </h2>
          <p className="ob-hint">
            这些厂商提供完全免费的模型。用它们的密钥调用这些模型不消耗额度 ——
            拿一把密钥就能一直用下去。
          </p>
          <div className="ob-cloud">
            {freeCloud.map((p) => (
              <div key={p.id} className="ob-cloud-item">
                <div className="ob-cloud-info">
                  <span className="ob-cloud-name">{p.name}</span>
                  <span className="ob-cloud-note">{p.note}</span>
                </div>
                <div className="ob-cloud-actions">
                  {SIGNUP_LINKS[p.id] && (
                    <a
                      className="btn ghost sm"
                      href={SIGNUP_LINKS[p.id]}
                      target="_blank"
                      rel="noreferrer noopener"
                      onClick={(e) => {
                        e.stopPropagation();
                        void host?.openExternal(SIGNUP_LINKS[p.id]);
                      }}
                    >
                      申请密钥
                    </a>
                  )}
                  <button className="btn sm" onClick={() => onPick(p.id)}>
                    配置
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="ob-foot">
          {configuredCount > 0 ? (
            <button className="btn ghost" onClick={onSkip}>
              已经有 {configuredCount} 个厂商配置好了，直接开始
            </button>
          ) : (
            <button className="btn ghost" onClick={onSkip}>
              先看看界面，稍后再说
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
