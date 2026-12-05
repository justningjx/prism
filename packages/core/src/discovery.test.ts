import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseModelsConfig,
  toBaseUrl,
  toCredentials,
  isLocalModel,
  mergeDiscovered,
  providerIdForBaseUrl,
} from "./discovery";
import { mergeSettings } from "./config";

test("解析数组形状的 models.json", () => {
  const text = JSON.stringify([
    {
      id: "qwen3.5:9b",
      name: "Qwen3.5 9B (Ollama 本地)",
      vendor: "Ollama",
      url: "http://localhost:11434/v1/chat/completions",
    },
  ]);
  const models = parseModelsConfig(text, "~/.codebuddy/models.json");
  assert.equal(models.length, 1);
  assert.equal(models[0].id, "qwen3.5:9b");
  assert.equal(models[0].name, "Qwen3.5 9B (Ollama 本地)");
  assert.equal(models[0].vendor, "Ollama");
  assert.equal(models[0].url, "http://localhost:11434/v1/chat/completions");
});

test("解析 { models: [...] } 形状", () => {
  const text = JSON.stringify({
    models: [{ id: "gpt-4o", name: "GPT-4o", url: "https://api.openai.com/v1/chat/completions", apiKey: "sk-x" }],
  });
  const models = parseModelsConfig(text, "test");
  assert.equal(models.length, 1);
  assert.equal(models[0].apiKey, "sk-x");
});

test("解析以 id 为键的对象形状", () => {
  const text = JSON.stringify({
    "deepseek-chat": { name: "DeepSeek", url: "https://api.deepseek.com/v1/chat/completions" },
  });
  const models = parseModelsConfig(text, "test");
  assert.equal(models.length, 1);
  assert.equal(models[0].id, "deepseek-chat");
});

test("非法 JSON 返回空数组而不抛错", () => {
  assert.deepEqual(parseModelsConfig("不是 JSON", "test"), []);
  assert.deepEqual(parseModelsConfig("", "test"), []);
});

test("缺 id 的条目被跳过", () => {
  const text = JSON.stringify([{ name: "没有 id" }, { id: "ok" }]);
  const models = parseModelsConfig(text, "test");
  assert.equal(models.length, 1);
  assert.equal(models[0].id, "ok");
});

test("端点转成 baseUrl 时去掉 chat/completions", () => {
  assert.equal(
    toBaseUrl("http://localhost:11434/v1/chat/completions"),
    "http://localhost:11434/v1",
  );
  assert.equal(
    toBaseUrl("https://api.openai.com/v1/chat/completions"),
    "https://api.openai.com/v1",
  );
  assert.equal(toBaseUrl("http://127.0.0.1:1234/v1/"), "http://127.0.0.1:1234/v1");
  assert.equal(toBaseUrl(""), undefined);
});

test("识别本地模型", () => {
  assert.ok(isLocalModel({ id: "a", name: "a", source: "s", url: "http://localhost:11434/v1/chat/completions" }));
  assert.ok(isLocalModel({ id: "a", name: "a", source: "s", url: "http://127.0.0.1:1234/v1" }));
  assert.ok(isLocalModel({ id: "a", name: "a", source: "s", vendor: "Ollama" }));
  assert.ok(isLocalModel({ id: "a", name: "a", source: "s", vendor: "LM Studio" }));
  assert.ok(!isLocalModel({ id: "a", name: "a", source: "s", url: "https://api.openai.com/v1" }));
});

test("本地模型不需要密钥，云端模型带密钥", () => {
  const models = parseModelsConfig(
    JSON.stringify([
      { id: "local", url: "http://localhost:11434/v1/chat/completions", apiKey: "不该带的" },
      { id: "cloud", url: "https://api.openai.com/v1/chat/completions", apiKey: "sk-keep" },
    ]),
    "test",
  );
  const creds = toCredentials(models);
  const local = creds.find((c) => c.providerId === "ollama");
  // api.openai.com 的端点会归到注册表里的 openai provider，而不是匿名 custom
  const cloud = creds.find((c) => c.providerId === "openai");
  assert.equal(local?.apiKey, undefined, "本地模型不该带密钥");
  assert.equal(cloud?.apiKey, "sk-keep");
  assert.deepEqual(local?.extraModels, ["local"]);
  assert.deepEqual(cloud?.extraModels, ["cloud"]);
});

test("同一 provider 的多个模型合并成一条凭据", () => {
  const models = parseModelsConfig(
    JSON.stringify([
      { id: "m1", url: "http://localhost:11434/v1/chat/completions" },
      { id: "m2", url: "http://localhost:11434/v1/chat/completions" },
    ]),
    "test",
  );
  const creds = toCredentials(models);
  assert.equal(creds.length, 1);
  assert.deepEqual(creds[0].extraModels, ["m1", "m2"]);
});

test("合并发现结果时不覆盖用户已有的密钥", () => {
  const models = parseModelsConfig(
    JSON.stringify([
      { id: "cloud", url: "https://api.openai.com/v1/chat/completions", apiKey: "sk-from-file" },
    ]),
    "test",
  );
  const current = mergeSettings({
    credentials: [{ providerId: "custom", apiKey: "sk-用户自己填的", enabled: true }],
  });
  const merged = mergeDiscovered(current, models);
  assert.equal(
    merged.credentials.find((c) => c.providerId === "custom")?.apiKey,
    "sk-用户自己填的",
    "用户自己的密钥不该被文件里的覆盖",
  );
});

test("合并发现结果时累加模型列表", () => {
  const models = parseModelsConfig(
    JSON.stringify([{ id: "new-model", url: "http://localhost:11434/v1/chat/completions" }]),
    "test",
  );
  const current = mergeSettings({
    credentials: [
      { providerId: "ollama", enabled: true, extraModels: ["old-model"] },
    ],
  });
  const merged = mergeDiscovered(current, models);
  assert.deepEqual(
    merged.credentials.find((c) => c.providerId === "ollama")?.extraModels,
    ["old-model", "new-model"],
  );
});

test("没有发现任何东西时设置不变", () => {
  const current = mergeSettings({ credentials: [] });
  assert.equal(mergeDiscovered(current, []), current);
});

/* ---------- 端点识别与自动归位 ---------- */

test("腾讯云订阅端点归到内嵌的 Token Plan provider", () => {
  assert.equal(
    providerIdForBaseUrl("https://tokenhub.tencentmaas.com/plan/v3"),
    "tencent-token-plan",
  );
  // 订阅端点优先于按量计费端点
  assert.equal(
    providerIdForBaseUrl("https://tokenhub.tencentmaas.com/v1"),
    "tencent-tokenhub",
  );
  assert.equal(
    providerIdForBaseUrl("https://tokenhub-intl.tencentcloudmaas.com/plan/v3"),
    "tencent-token-plan",
  );
});

test("常见云厂商端点各自归位", () => {
  assert.equal(providerIdForBaseUrl("https://api.deepseek.com/v1"), "deepseek");
  assert.equal(providerIdForBaseUrl("https://api.openai.com/v1"), "openai");
  assert.equal(providerIdForBaseUrl("https://openrouter.ai/api/v1"), "openrouter");
  assert.equal(providerIdForBaseUrl("https://open.bigmodel.cn/api/paas/v4"), "zhipuai");
  assert.equal(providerIdForBaseUrl(undefined), "custom");
});

test("WorkBuddy 里配的 Token Plan 模型被直接归位并带上密钥", () => {
  // 模拟：用户的 WorkBuddy models.json 里配了 Token Plan
  const models = parseModelsConfig(
    JSON.stringify([
      {
        id: "hy4-flash",
        name: "Hy4 flash",
        vendor: "Tencent",
        url: "https://tokenhub.tencentmaas.com/plan/v3/chat/completions",
        apiKey: "sk-user-token-plan",
      },
    ]),
    "~/.codebuddy/models.json",
  );
  const creds = toCredentials(models);
  assert.equal(creds.length, 1);
  assert.equal(creds[0].providerId, "tencent-token-plan");
  assert.equal(creds[0].apiKey, "sk-user-token-plan");
  assert.equal(creds[0].baseUrl, "https://tokenhub.tencentmaas.com/plan/v3");
  assert.deepEqual(creds[0].extraModels, ["hy4-flash"]);
});
