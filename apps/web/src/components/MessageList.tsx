import type { Message } from "@prism/core";

interface Props {
  messages: Message[];
  streamingText: string;
  streamingModel?: string;
  error?: string;
}

/**
 * 消息列表。
 *
 * 极简渲染：保留换行与代码块，不做 Markdown 依赖，
 * 这样四端体积一致、启动更快。
 */
export function MessageList({ messages, streamingText, streamingModel, error }: Props) {
  if (messages.length === 0 && !streamingText && !error) {
    return (
      <div className="empty-state">
        <div className="prism-icon" />
        <h3>棱镜 · Prism</h3>
        <p>一道白光入，全球万象模型出。</p>
        <p style={{ fontSize: 12, color: "var(--text-faint)" }}>
          左侧选择要用的模型，右上角可以开一个「蜂群」让多个模型同时回答同一个问题。
        </p>
      </div>
    );
  }

  return (
    <>
      {messages.map((m, i) => {
        const isUser = m.role === "user";
        const text = typeof m.content === "string" ? m.content : extractText(m.content);
        return (
          <div key={i} className={`msg ${m.role}`}>
            <div className="msg-avatar">{isUser ? "你" : "P"}</div>
            <div className="msg-body">
              <div className="msg-meta">
                <span>{isUser ? "我" : roleLabel(m.role)}</span>
                {m.name && <span>· {m.name}</span>}
              </div>
              <div className="msg-content">{renderText(text)}</div>
            </div>
          </div>
        );
      })}

      {streamingText && (
        <div className="msg assistant">
          <div className="msg-avatar">P</div>
          <div className="msg-body">
            <div className="msg-meta">
              <span>{streamingModel ?? "模型"}</span>
              <span className="status-ok">生成中…</span>
            </div>
            <div className="msg-content">{renderText(streamingText)}</div>
          </div>
        </div>
      )}

      {error && (
        <div className="msg assistant">
          <div className="msg-avatar">!</div>
          <div className="msg-body">
            <div className="msg-error">{error}</div>
          </div>
        </div>
      )}
    </>
  );
}

function roleLabel(role: string): string {
  switch (role) {
    case "assistant":
      return "棱镜";
    case "tool":
      return "工具";
    case "system":
      return "系统";
    default:
      return role;
  }
}

function extractText(content: Message["content"]): string {
  if (typeof content === "string") return content;
  return content
    .filter((c) => c.type === "text")
    .map((c) => c.text ?? "")
    .join("");
}

/** 极简渲染：识别 ``` 代码块，其余按纯文本输出。 */
function renderText(text: string) {
  if (!text) return null;
  const parts = text.split(/```/);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <pre key={i}>{part.replace(/^[a-zA-Z0-9+-]*\n/, "")}</pre>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}
