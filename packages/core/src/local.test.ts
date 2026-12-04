import { test } from "node:test";
import assert from "node:assert/strict";
import {
  detectLocalServices,
  suggestLocalCredentials,
} from "./local";
import { listProviders, requiresAuth, listKeylessProviders, listFreeProviders } from "./providers";
import type { HttpRequest, HttpResponse } from "./adapters";

/** 构造一个假的 HTTP 发送端：按 URL 匹配返回预设响应。 */
function fakeSender(
  routes: Record<string, { status?: number; body: string }>,
): (req: HttpRequest) => Promise<HttpResponse> {
  return async (req): Promise<HttpResponse> => {
    for (const [pattern, res] of Object.entries(routes)) {
      if (req.url.includes(pattern)) {
        const status = res.status ?? 200;
        return {
          status,
          ok: status < 400,
          headers: { "content-type": "application/json" },
          body: res.body,
        };
      }
    }
    return { status: 404, ok: false, headers: {}, body: "" };
  };
}
test("本地推理厂商不需要 API Key", () => {
  for (const p of listKeylessProviders()) {
    assert.equal(requiresAuth(p.id), false, `${p.id} 不该要求密钥`);
    assert.equal(p.env.length, 0, `${p.id} 不该再提示环境变量`);
  }
  // 至少要有 Ollama 与 LM Studio
  const ids = listKeylessProviders().map((p) => p.id);
  assert.ok(ids.includes("ollama"));
  assert.ok(ids.includes("lmstudio"));
});

test("云厂商仍要求密钥", () => {
  for (const p of listProviders()) {
    if (p.region === "local") continue;
    assert.equal(requiresAuth(p.id), true, `${p.id} 应该要求密钥`);
  }
});

test("免费厂商被正确标注", () => {
  const free = listFreeProviders();
  // 本地 4 家都算免费
  const local = free.filter((p) => p.free === "local");
  assert.equal(local.length, 4);
  // 云厂商里至少 OpenRouter 与 Google Gemini 有免费模型
  const trial = free.filter((p) => p.free === "trial");
  const trialIds = trial.map((p) => p.id);
  assert.ok(trialIds.includes("openrouter"));
  assert.ok(trialIds.includes("google"));
});

test("探测到运行中的本地服务", async () => {
  const send = fakeSender({
    "11434": { body: JSON.stringify({ data: [{ id: "llama3.3" }, { id: "qwen3" }] }) },
    "1234": { body: JSON.stringify({ data: [{ id: "gemma3" }] }) },
  });

  const found = await detectLocalServices(send);
  const byId = new Map(found.map((f) => [f.providerId, f]));

  assert.ok(byId.has("ollama"), "应该发现 Ollama");
  assert.deepEqual(byId.get("ollama")?.models, ["llama3.3", "qwen3"]);
  assert.ok(byId.has("lmstudio"), "应该发现 LM Studio");
  // 没跑起来的不会出现在结果里
  assert.ok(!byId.has("vllm"));
});

test("探测不抛异常，服务没起时返回空", async () => {
  const send = fakeSender({});
  const found = await detectLocalServices(send);
  assert.equal(found.length, 0);
});

test("服务在跑但没有模型也算连上了", async () => {
  const send = fakeSender({ "11434": { body: JSON.stringify({ data: [] }) } });
  const found = await detectLocalServices(send);
  assert.equal(found.length, 1);
  assert.equal(found[0].providerId, "ollama");
  assert.deepEqual(found[0].models, []);
});

test("解析模型列表的几种格式", async () => {
  // models 数组格式（LM Studio 风格）
  const send = fakeSender({
    "11434": { body: JSON.stringify({ models: [{ id: "a" }, { name: "b" }] }) },
  });
  const found = await detectLocalServices(send);
  assert.deepEqual(found[0]?.models, ["a", "b"]);
});

test("响应不是合法 JSON 时不崩溃", async () => {
  const send = fakeSender({ "11434": { body: "not json" } });
  const found = await detectLocalServices(send);
  assert.equal(found.length, 1);
  assert.deepEqual(found[0]?.models, []);
});

test("建议的凭据不带 apiKey", () => {
  const creds = suggestLocalCredentials([
    { providerId: "ollama", name: "Ollama", baseUrl: "http://127.0.0.1:11434/v1", models: ["llama3.3"] },
  ]);
  assert.equal(creds.length, 1);
  assert.equal(creds[0].providerId, "ollama");
  assert.equal(creds[0].enabled, true);
  assert.deepEqual(creds[0].extraModels, ["llama3.3"]);
  // 关键：绝不能出现 apiKey 字段
  assert.equal("apiKey" in creds[0], false);
});

test("探测请求的是 OpenAI 兼容的 /models 端点", async () => {
  const seen: string[] = [];
  const send = async (req: HttpRequest): Promise<HttpResponse> => {
    seen.push(`${req.method} ${req.url}`);
    return { status: 404, ok: false, headers: {}, body: "" };
  };
  await detectLocalServices(send);
  assert.ok(seen.length >= 4, "应该尝试所有本地厂商");
  assert.ok(seen.every((u) => u.startsWith("GET ")), "应该是 GET");
  assert.ok(seen.every((u) => u.includes("/models")), "应该请求 /models");
});
