import { useState } from "react";
import {
  exportPairingCode,
  importPairingCode,
  mergeDiscovered,
  mergeImportedSettings,
  suggestPairingPassword,
  type PrismSettings,
} from "@prism/core";
import type { DiscoveredSource } from "../host";

interface Props {
  settings: PrismSettings;
  onChange: (next: PrismSettings) => void;
  /** 当前平台 —— 决定显示「导出」还是「导入」。 */
  platform: "desktop" | "android" | "harmony" | "web";
  /** 扫描本机 AI 助手的能力 —— 只有桌面端有。 */
  discoverModels?: () => Promise<DiscoveredSource[]>;
}

/**
 * 跨端共享面板。
 *
 * 解决的问题：电脑上已经配好了 WorkBuddy、千问办公、Kimi、小艺这些模型，
 * 手机上不想再输一遍密钥。
 *
 * 做法是配对码：桌面端用配对密码把配置加密成一串文本，
 * 手机粘贴这串码 + 同一个密码就能导入。
 *
 * 端到端加密 —— 配对码离开这台电脑后就是一串密文，
 * 密码只有用户自己知道。Prism 没有账号系统，也没有服务器。
 */
export function PairingPanel({ settings, onChange, platform, discoverModels }: Props) {
  const isDesktop = platform === "desktop";

  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<{ text: string; ok: boolean } | undefined>();
  const [busy, setBusy] = useState(false);

  /* ---------- 本机模型发现 ---------- */
  const [found, setFound] = useState<DiscoveredSource[] | undefined>();
  const [scanning, setScanning] = useState(false);

  const scan = async () => {
    if (!discoverModels) return;
    setScanning(true);
    setMessage(undefined);
    try {
      const results = await discoverModels();
      setFound(results);
      if (results.length === 0) {
        setMessage({
          text: "没找到已配置的模型。装了 WorkBuddy、千问办公等助手并在里面配好模型后，这里就能发现。",
          ok: false,
        });
      }
    } catch (err) {
      setMessage({ text: `扫描失败：${(err as Error).message}`, ok: false });
    } finally {
      setScanning(false);
    }
  };

  const importFound = () => {
    if (!found || found.length === 0) return;
    const all = found.flatMap((f) => f.models);
    const merged = mergeDiscovered(settings, all);
    onChange(merged);
    const count = all.length;
    setMessage({
      text: `已导入 ${count} 个模型，来自 ${found.map((f) => f.label).join("、")}。可在「API 密钥」里选择使用。`,
      ok: true,
    });
    setFound(undefined);
  };

  /** 有多少个厂商配了密钥 —— 导出前告诉用户会带走什么。 */
  const configuredCount = settings.credentials.filter(
    (c) => c.apiKey && c.apiKey.trim().length > 0,
  ).length;

  const doExport = async () => {
    setMessage(undefined);
    if (!password) {
      setMessage({ text: "请先设置配对密码", ok: false });
      return;
    }
    if (configuredCount === 0) {
      setMessage({ text: "还没有配好任何密钥，先在「API 密钥」里配置几个", ok: false });
      return;
    }
    setBusy(true);
    try {
      const pairing = await exportPairingCode(settings, password, platformLabel(platform));
      setCode(pairing);
      setMessage({
        text: `已生成配对码，包含 ${configuredCount} 个厂商的密钥。把它发到手机，在那边粘贴导入。`,
        ok: true,
      });
    } catch (err) {
      setMessage({ text: `生成失败：${(err as Error).message}`, ok: false });
    } finally {
      setBusy(false);
    }
  };

  const doImport = async () => {
    setMessage(undefined);
    if (!code.trim()) {
      setMessage({ text: "请先粘贴配对码", ok: false });
      return;
    }
    if (!password) {
      setMessage({ text: "请输入桌面端用的那个配对密码", ok: false });
      return;
    }
    setBusy(true);
    try {
      const payload = await importPairingCode(code, password);
      const merged = mergeImportedSettings(settings, payload);
      onChange(merged);
      const withKeys = merged.credentials.filter((c) => c.apiKey).length;
      setMessage({
        text: `导入成功，现在有 ${withKeys} 个厂商可用${
          payload.source ? `（来自${payload.source}）` : ""
        }。`,
        ok: true,
      });
      setCode("");
    } catch (err) {
      setMessage({ text: `导入失败：${(err as Error).message}`, ok: false });
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setMessage({ text: "配对码已复制到剪贴板", ok: true });
    } catch {
      setMessage({ text: "复制失败，请手动选中下面的文本复制", ok: false });
    }
  };

  return (
    <div className="pairing">
      <div className="field">
        <label>配对密码</label>
        <input
          type="password"
          value={password}
          placeholder="自己定一个，两端用同一个"
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="hint" style={{ marginTop: 6 }}>
          配对密码只有你知道，它用来加密配对码。忘了的话重新生成一份即可。
        </p>
      </div>

      {isDesktop && discoverModels && (
        <>
          <div className="field">
            <label>本机已配置的模型</label>
            <div className="pairing-actions">
              <button className="btn" onClick={scan} disabled={scanning}>
                {scanning ? "扫描中…" : "扫描本机 AI 助手"}
              </button>
              {found && found.length > 0 && (
                <button className="btn" onClick={importFound}>
                  导入 {found.reduce((n, f) => n + f.models.length, 0)} 个模型
                </button>
              )}
            </div>
            <p className="hint" style={{ marginTop: 6 }}>
              读取 WorkBuddy、千问办公、Kimi、小艺 等助手的模型配置，
              免得再输一遍密钥。只读文件，不修改它们的配置。
            </p>
          </div>

          {found && found.length > 0 && (
            <div className="pairing-found">
              {found.map((f) => (
                <div key={f.path} className="pairing-found-item">
                  <div className="pairing-found-head">
                    <span className="pairing-found-label">{f.label}</span>
                    <span className="pairing-found-count">{f.models.length} 个模型</span>
                  </div>
                  <div className="pairing-found-models">
                    {f.models.map((m) => m.id).join(", ")}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {isDesktop ? (
        <>
          <div className="field">
            <label>配对码</label>
            <div className="pairing-actions">
              <button className="btn" onClick={doExport} disabled={busy}>
                {busy ? "生成中…" : "生成配对码"}
              </button>
              <button
                className="btn ghost"
                onClick={() => {
                  setPassword(suggestPairingPassword());
                  setMessage(undefined);
                }}
                title="随机生成一个配对密码"
              >
                随机密码
              </button>
              {code && (
                <button className="btn ghost" onClick={copy}>
                  复制
                </button>
              )}
            </div>
          </div>

          {code && (
            <div className="field">
              <textarea
                rows={4}
                readOnly
                value={code}
                onFocus={(e) => e.currentTarget.select()}
              />
              <p className="hint" style={{ marginTop: 6 }}>
                发给手机（微信、备忘录都行），在手机端粘贴导入。
              </p>
            </div>
          )}

          {configuredCount > 0 && (
            <p className="hint">
              将导出 {configuredCount} 个已配置密钥的厂商。
            </p>
          )}
        </>
      ) : (
        <>
          <div className="field">
            <label>配对码</label>
            <textarea
              rows={4}
              value={code}
              placeholder="粘贴电脑端生成的配对码"
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
          <div className="field">
            <button className="btn" onClick={doImport} disabled={busy}>
              {busy ? "导入中…" : "导入配置"}
            </button>
          </div>
          <p className="hint">
            在电脑端「设置 → 跨端共享」生成配对码，粘到这里即可。
            手机上已有的配置不会被覆盖。
          </p>
        </>
      )}

      {message && (
        <p className={`hint ${message.ok ? "status-ok" : "status-err"}`} style={{ marginTop: 10 }}>
          {message.text}
        </p>
      )}
    </div>
  );
}

function platformLabel(platform: Props["platform"]): string {
  switch (platform) {
    case "desktop":
      return "电脑端";
    case "android":
      return "Android";
    case "harmony":
      return "HarmonyOS";
    default:
      return "网页端";
  }
}
