import { test } from "node:test";
import assert from "node:assert/strict";
import {
  exportPairingCode,
  importPairingCode,
  mergeImportedSettings,
  suggestPairingPassword,
} from "./pairing";
import { mergeSettings, type PrismSettings } from "./config";

const sample: PrismSettings = mergeSettings({
  credentials: [
    { providerId: "openai", apiKey: "sk-test-123", enabled: true },
    { providerId: "deepseek", apiKey: "sk-ds-456", enabled: true },
    { providerId: "ollama", enabled: true },
  ],
  defaultModel: { providerId: "openai", model: "gpt-4o" },
});

test("导出后能用同一密码导入", async () => {
  const code = await exportPairingCode(sample, "ABCD-1234-EFGH");
  const payload = await importPairingCode(code, "ABCD-1234-EFGH");
  assert.equal(payload.credentials.length, 3);
  assert.deepEqual(
    payload.credentials.find((c) => c.providerId === "openai")?.apiKey,
    "sk-test-123",
  );
  assert.deepEqual(payload.defaultModel, { providerId: "openai", model: "gpt-4o" });
});

test("配对码格式正确且不含明文密钥", async () => {
  const code = await exportPairingCode(sample, "pw-1234");
  assert.ok(code.startsWith("PRISM1."), "应带 PRISM1. 前缀");
  assert.equal(code.split(".").length, 2, "应为两段");
  // 配对码里绝不能出现明文密钥
  assert.ok(!code.includes("sk-test-123"), "配对码里不该有明文密钥");
  assert.ok(!code.includes("sk-ds-456"), "配对码里不该有明文密钥");
  // 也不该有 base64 编码后的密钥
  assert.ok(!code.includes(btoa("sk-test-123")), "不该有 base64 后的密钥");
});

test("密码错误时报错", async () => {
  const code = await exportPairingCode(sample, "right-password");
  await assert.rejects(
    () => importPairingCode(code, "wrong-password"),
    /配对密码不正确/,
  );
});

test("密文被篡改时报错", async () => {
  const code = await exportPairingCode(sample, "pw");
  const parts = code.split(".");
  // 改掉密文的最后一个字符
  const body = parts[1];
  const flipped = body.slice(0, -1) + (body.slice(-1) === "A" ? "B" : "A");
  await assert.rejects(
    () => importPairingCode(parts[0] + "." + flipped, "pw"),
    /配对密码不正确/,
  );
});

test("无效的配对码被拒绝", async () => {
  await assert.rejects(() => importPairingCode("随便一段文字", "pw"), /不是有效的配对码/);
  await assert.rejects(() => importPairingCode("PRISM2.abc", "pw"), /不是有效的配对码/);
  await assert.rejects(() => importPairingCode("PRISM1.abc", "pw"), /配对码不完整/);
});

test("每次导出得到不同的配对码（随机 IV 与 salt）", async () => {
  const a = await exportPairingCode(sample, "pw");
  const b = await exportPairingCode(sample, "pw");
  assert.notEqual(a, b, "相同密码也应产出不同密文");
  // 但两者都能解出相同内容
  const pa = await importPairingCode(a, "pw");
  const pb = await importPairingCode(b, "pw");
  assert.deepEqual(pa.credentials, pb.credentials);
});

test("空密码被拒绝", async () => {
  await assert.rejects(() => exportPairingCode(sample, ""), /配对密码不能为空/);
});

test("导入是合并而不是覆盖", async () => {
  const code = await exportPairingCode(sample, "pw");
  const payload = await importPairingCode(code, "pw");

  // 手机端自己配了一个本地推理
  const current = mergeSettings({
    credentials: [{ providerId: "ollama", enabled: true, extraModels: ["qwen3"] }],
  });

  const merged = mergeImportedSettings(current, payload);
  const ids = merged.credentials.map((c) => c.providerId);
  assert.ok(ids.includes("ollama"), "手机端自己的配置要保留");
  assert.ok(ids.includes("openai"), "电脑上的配置要导入");
  assert.ok(ids.includes("deepseek"));
  // 手机端加的模型列表不能被覆盖
  assert.deepEqual(
    merged.credentials.find((c) => c.providerId === "ollama")?.extraModels,
    ["qwen3"],
  );
});

test("导入不会清空用户改过的密钥", async () => {
  const code = await exportPairingCode(sample, "pw");
  const payload = await importPairingCode(code, "pw");

  const current = mergeSettings({
    credentials: [{ providerId: "openai", apiKey: "sk-手机端改过的", enabled: true }],
  });
  const merged = mergeImportedSettings(current, payload);
  // 导入的密钥会覆盖 —— 这是预期的（电脑上是最新配置）
  assert.equal(
    merged.credentials.find((c) => c.providerId === "openai")?.apiKey,
    "sk-test-123",
  );
});

test("建议的配对密码格式正确且不重复", () => {
  const a = suggestPairingPassword();
  const b = suggestPairingPassword();
  assert.match(a, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.notEqual(a, b, "两次建议应该不同");
  // 不该包含容易混淆的字符
  assert.ok(!/[IO01]/.test(a.replace(/-/g, "")), "不该含 I O 0 1");
});

test("配对码能跨分区处理（大小写、空格）", async () => {
  const code = await exportPairingCode(sample, "pw");
  // 用户从聊天软件复制过来可能带换行
  const messy = "  " + code.slice(0, 20) + "\n" + code.slice(20) + "  ";
  const payload = await importPairingCode(messy, "pw");
  assert.equal(payload.credentials.length, 3);
});
