import type { ChatResult, Message, ModelRef, ToolCall } from "./types";

/**
 * 智能体运行时 —— Prism 继承自 aeon 的核心思想：
 * 「让每个想法都有自己的蜂群」。
 *
 * 一个 Swarm 由若干 Worker 组成，每个 Worker 绑定不同的模型。
 * 同一任务并行分发给它们，最后由 Synthesizer 汇总。
 */

export interface AgentTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  execute(args: Record<string, unknown>): Promise<string>;
}

export interface SwarmWorker {
  id: string;
  label: string;
  model: ModelRef;
  /** 该 worker 在蜂群中的角色提示，会拼在系统提示前 */
  role?: string;
}

export interface SwarmTask {
  prompt: string;
  system?: string;
  workers: SwarmWorker[];
  /** 每个 worker 的最大工具调用轮数 */
  maxIterations?: number;
  /** 是否在最后做汇总 */
  synthesize?: boolean;
}

export interface WorkerResult {
  workerId: string;
  label: string;
  model: ModelRef;
  content: string;
  reasoning?: string;
  toolCalls?: ToolCall[];
  iterations: number;
  error?: string;
}

export interface SwarmResult {
  workers: WorkerResult[];
  synthesis?: string;
}

export interface RuntimeDeps {
  /** 执行一次模型往返（由 ChatClient 提供）。 */
  invoke(
    model: ModelRef,
    messages: Message[],
    opts: { system?: string; tools?: AgentTool[]; signal?: AbortSignal },
  ): Promise<ChatResult>;
}

const TOOL_CHOICE_AUTO = "auto";
void TOOL_CHOICE_AUTO;


/**
 * 单个 worker 的工具循环。
 *
 * 循环终止条件：模型不再请求工具，或达到 maxIterations。
 */
export async function runWorker(
  worker: SwarmWorker,
  task: SwarmTask,
  deps: RuntimeDeps,
  signal?: AbortSignal,
): Promise<WorkerResult> {
  const maxIterations = task.maxIterations ?? 6;
  const messages: Message[] = [{ role: "user", content: task.prompt }];
  let iterations = 0;
  let lastContent = "";

  try {
    while (iterations < maxIterations) {
      if (signal?.aborted) throw new Error("已取消");
      const result = await deps.invoke(
        worker.model,
        messages,
        {
          system: [worker.role, task.system].filter(Boolean).join("\n\n"),
          tools: toolSchemas(),
          signal,
        },
      );
      iterations += 1;
      lastContent = result.content;

      if (!result.toolCalls || result.toolCalls.length === 0) {
        return {
          workerId: worker.id,
          label: worker.label,
          model: worker.model,
          content: result.content,
          reasoning: result.reasoning,
          iterations,
        };
      }

      messages.push({ role: "assistant", content: result.content || "(调用工具)" });
      for (const call of result.toolCalls) {
        const tool = findTool(call.name);
        let output: string;
        if (!tool) {
          output = `错误：未找到工具 ${call.name}`;
        } else {
          try {
            output = await tool.execute(call.arguments);
          } catch (err) {
            output = `工具执行失败：${(err as Error).message}`;
          }
        }
        messages.push({ role: "tool", content: output, toolCallId: call.id, name: call.name });
      }
    }

    return {
      workerId: worker.id,
      label: worker.label,
      model: worker.model,
      content: lastContent || "(达到最大轮数)",
      iterations,
    };
  } catch (err) {
    return {
      workerId: worker.id,
      label: worker.label,
      model: worker.model,
      content: "",
      iterations,
      error: (err as Error).message,
    };
  }
}

let registeredTools: AgentTool[] = [];

/** 注册全局工具集（桌面端由宿主注入；移动端为空）。 */
export function registerTools(tools: AgentTool[]): void {
  registeredTools = tools;
}

export function getRegisteredTools(): AgentTool[] {
  return registeredTools;
}

function findTool(name: string): AgentTool | undefined {
  return getRegisteredTools().find((t) => t.name === name);
}

function toolSchemas(): AgentTool[] {
  return getRegisteredTools();
}

/**
 * 运行整个蜂群：所有 worker 并行，最后可选汇总。
 */
export async function runSwarm(
  task: SwarmTask,
  deps: RuntimeDeps,
  signal?: AbortSignal,
): Promise<SwarmResult> {
  const results = await Promise.all(
    task.workers.map((w) => runWorker(w, task, deps, signal)),
  );

  let synthesis: string | undefined;
  if (task.synthesize && results.length > 0) {
    const judge = task.workers[0];
    const joined = results
      .map(
        (r, i) =>
          `## 工作者 ${i + 1}：${r.label}（${r.model.providerId}/${r.model.model}）\n` +
          (r.error ? `错误：${r.error}` : r.content),
      )
      .join("\n\n");

    try {
      const res = await deps.invoke(
        judge.model,
        [
          {
            role: "user",
            content:
              "以下是多个 AI 工作者对同一任务的独立回答。请综合它们的共识与分歧，" +
              "给出一个更完整、更有洞见的最终答案，并明确标注哪些是你综合后的判断。\n\n" +
              joined,
          },
        ],
        { system: task.system, signal },
      );
      synthesis = res.content;
    } catch (err) {
      synthesis = `汇总失败：${(err as Error).message}`;
    }
  }

  return { workers: results, synthesis };
}
