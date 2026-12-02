import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildRequestPayload,
  parseAnthropicChunk,
  parseGeminiChunk,
  parseNonStream,
  parseOpenAIChunk,
  splitSystem,
  toOpenAIMessages,
} from "./adapters";
import type { Message } from "./types";

const convo: Message[] = [
  { role: "system", content: "你是棱镜。" },
  { role: "user", content: "你好" },
  { role: "assistant", content: "你好，有什么可以帮你？" },
];

test("system 消息被单独抽出", () => {
  const { system, rest } = splitSystem(convo);
  assert.equal(system, "你是棱镜。");
  assert.equal(rest.length, 2);
});

test("OpenAI 请求体结构正确", () => {
  const payload = buildRequestPayload(
    { providerId: "openai", model: "gpt-4o", messages: convo, temperature: 0.5, maxTokens: 100 },
    "openai",
  );
  assert.equal(payload.model, "gpt-4o");
  assert.equal(payload.temperature, 0.5);
  assert.equal(payload.max_tokens, 100);
  const msgs = payload.messages as any[];
  assert.equal(msgs[0].role, "system");
  assert.equal(msgs[1].content, "你好");
});

test("Anthropic 请求体把 system 提到顶层", () => {
  const payload = buildRequestPayload(
    { providerId: "anthropic", model: "claude-opus-4-8", messages: convo },
    "anthropic",
  );
  assert.equal(payload.system, "你是棱镜。");
  assert.equal((payload.messages as any[]).length, 2);
  assert.ok(payload.max_tokens, "Anthropic 必须带 max_tokens");
});

test("Gemini 请求体使用 contents 与 systemInstruction", () => {
  const payload = buildRequestPayload(
    { providerId: "google", model: "gemini-2.5-pro", messages: convo },
    "gemini",
  );
  assert.ok(payload.contents, "缺少 contents");
  assert.deepEqual(payload.systemInstruction, { parts: [{ text: "你是棱镜。" }] });
  const contents = payload.contents as any[];
  assert.equal(contents[0].role, "user");
});

test("OpenAI SSE 增量解析", () => {
  const chunk = parseOpenAIChunk(
    'data: {"choices":[{"delta":{"content":"你好"},"finish_reason":null}]}',
  );
  assert.equal(chunk?.delta, "你好");
});

test("OpenAI SSE 工具调用解析", () => {
  const chunk = parseOpenAIChunk(
    'data: {"choices":[{"delta":{"tool_calls":[{"id":"call_1","function":{"name":"search","arguments":"{\\"q\\":\\"x\\"}"}}]}}]}',
  );
  assert.equal(chunk?.toolCalls?.[0]?.name, "search");
  assert.deepEqual(chunk?.toolCalls?.[0]?.arguments, { q: "x" });
});

test("OpenAI SSE 忽略心跳与非法行", () => {
  assert.equal(parseOpenAIChunk("data: [DONE]"), null);
  assert.equal(parseOpenAIChunk(""), null);
  assert.equal(parseOpenAIChunk("data: {bad json"), null);
});

test("Anthropic SSE 解析文本与思考", () => {
  const text = parseAnthropicChunk(
    'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"答案"}}',
  );
  assert.equal(text?.delta, "答案");
  const think = parseAnthropicChunk(
    'data: {"type":"content_block_delta","delta":{"type":"thinking_delta","thinking":"让我想想"}}',
  );
  assert.equal(think?.reasoning, "让我想想");
});

test("Gemini SSE 区分正文与思考", () => {
  const chunk = parseGeminiChunk(
    'data: {"candidates":[{"content":{"parts":[{"text":"结果"}]}}]}',
  );
  assert.equal(chunk?.delta, "结果");
  const thought = parseGeminiChunk(
    'data: {"candidates":[{"content":{"parts":[{"text":"推理中","thought":true}]}}]}',
  );
  assert.equal(thought?.reasoning, "推理中");
  assert.equal(thought?.delta, undefined);
});

test("非流式 OpenAI 响应解析", () => {
  const res = parseNonStream(
    JSON.stringify({
      model: "gpt-4o",
      choices: [{ message: { content: "你好" }, finish_reason: "stop" }],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    }),
    "openai",
  );
  assert.equal(res.content, "你好");
  assert.equal(res.usage?.totalTokens, 15);
});

test("非流式 Anthropic 响应解析含工具调用", () => {
  const res = parseNonStream(
    JSON.stringify({
      model: "claude-opus-4-8",
      content: [
        { type: "text", text: "我要查一下" },
        { type: "tool_use", id: "tu_1", name: "search", input: { q: "x" } },
      ],
      stop_reason: "tool_use",
      usage: { input_tokens: 7, output_tokens: 3 },
    }),
    "anthropic",
  );
  assert.equal(res.content, "我要查一下");
  assert.equal(res.toolCalls?.[0]?.name, "search");
  assert.deepEqual(res.toolCalls?.[0]?.arguments, { q: "x" });
});

test("上游错误被转成可读异常", () => {
  assert.throws(
    () => parseNonStream(JSON.stringify({ error: { message: "额度不足" } }), "openai"),
    /额度不足/,
  );
});

test("图片消息在 OpenAI 方言转为 image_url 结构", () => {
  const msgs = toOpenAIMessages([
    {
      role: "user",
      content: [
        { type: "text", text: "看图" },
        { type: "image", image: "data:image/png;base64,AAAA" },
      ],
    },
  ]);
  const content = msgs[0].content as any[];
  assert.equal(content[0].type, "text");
  assert.equal(content[1].type, "image_url");
});
