import assert from "node:assert/strict";
import { test } from "node:test";
import {
  catalogStats,
  getProvider,
  listModels,
  listProviders,
  listProvidersByRegion,
  resolveBaseUrl,
  resolveDialect,
  suggestEnvVars,
} from "./providers";

test("provider 注册表覆盖海外、国产与本地三类厂商", () => {
  const stats = catalogStats();
  assert.ok(stats.providers >= 40, `provider 数量偏少: ${stats.providers}`);
  assert.ok(stats.models >= 1000, `模型数量偏少: ${stats.models}`);
  assert.ok(stats.regions.global > 0);
  assert.ok(stats.regions.cn > 0);
  assert.ok(stats.regions.local > 0);
});

test("国内主流厂商全部在册", () => {
  const required = [
    "deepseek",      // 深度求索
    "zhipuai",       // 智谱 GLM
    "moonshotai-cn", // 月之暗面 Kimi
    "alibaba-cn",    // 阿里云百炼 通义千问
    "volcengine",    // 火山引擎 豆包
    "minimax-cn",    // MiniMax
    "stepfun",       // 阶跃星辰
    "sensenova",     // 商汤 日日新
    "modelscope",    // 魔搭
    "siliconflow-cn",// 硅基流动
    "tencent-tokenhub", // 腾讯云 MaaS
    "aihubmix",      // 聚合
  ];
  for (const id of required) {
    assert.ok(getProvider(id), `缺少国内厂商: ${id}`);
  }
});

test("海外主流厂商全部在册", () => {
  const required = [
    "openai",
    "anthropic",
    "google",
    "xai",
    "mistral",
    "groq",
    "openrouter",
    "togetherai",
    "fireworks-ai",
    "deepinfra",
    "perplexity",
    "cohere",
    "cerebras",
    "nvidia",
    "huggingface",
  ];
  for (const id of required) {
    assert.ok(getProvider(id), `缺少海外厂商: ${id}`);
  }
});

test("厂商的默认端点可用于请求构造", () => {
  assert.equal(resolveBaseUrl("openai"), "https://api.openai.com/v1");
  assert.equal(resolveBaseUrl("anthropic"), "https://api.anthropic.com/v1");
  assert.equal(resolveBaseUrl("deepseek"), "https://api.deepseek.com");
  assert.equal(resolveBaseUrl("zhipuai"), "https://open.bigmodel.cn/api/paas/v4");
  assert.equal(resolveBaseUrl("moonshotai-cn"), "https://api.moonshot.cn/v1");
  // 结尾斜杠会被规整，避免拼出 //chat/completions
  assert.equal(resolveBaseUrl("fireworks-ai"), "https://api.fireworks.ai/inference/v1");
});

test("用户自定义端点覆盖厂商默认值", () => {
  assert.equal(resolveBaseUrl("openai", "https://my-proxy.example.com/v1/"), "https://my-proxy.example.com/v1");
  assert.equal(resolveBaseUrl("custom"), "");
});

test("方言解析正确", () => {
  assert.equal(resolveDialect("openai"), "openai");
  assert.equal(resolveDialect("anthropic"), "anthropic");
  assert.equal(resolveDialect("google"), "gemini");
  assert.equal(resolveDialect("minimax-cn"), "anthropic");
  assert.equal(resolveDialect("custom", "anthropic"), "anthropic");
});

test("每个厂商都有可用模型", () => {
  const empty = listProviders().filter((p) => p.models.length === 0);
  assert.equal(empty.length, 0, `以下厂商没有模型: ${empty.map((p) => p.id).join(", ")}`);
});

test("模型清单可追加用户自建模型", () => {
  const models = listModels("openai", ["my-custom-model"]);
  assert.ok(models.some((m) => m.id === "my-custom-model"));
  // 已存在的模型不重复
  const dup = listModels("openai", ["gpt-4o"]);
  assert.equal(dup.filter((m) => m.id === "gpt-4o").length, 1);
});

test("本地厂商端点指向本机", () => {
  for (const p of listProvidersByRegion("local")) {
    if (p.baseUrl) {
      assert.match(p.baseUrl, /^https?:\/\/(127\.0\.0\.1|localhost)/, `${p.id} 端点异常: ${p.baseUrl}`);
    }
  }
});

test("provider id 唯一", () => {
  const ids = listProviders().map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
});

/* ---------- 腾讯云 Token Plan（WorkBuddy 订阅通道） ---------- */

test("Token Plan 已内嵌注册且指向正确的订阅端点", () => {
  const p = getProvider("tencent-token-plan");
  assert.ok(p, "应当注册 tencent-token-plan");
  assert.equal(p.baseUrl, "https://tokenhub.tencentmaas.com/plan/v3");
  assert.equal(p.dialect, "openai");
  assert.equal(p.auth, "required");
  assert.ok(p.docsUrl, "应当给出取密钥的指引链接");
});

test("Token Plan 覆盖 WorkBuddy 支持的模型", () => {
  const p = getProvider("tencent-token-plan")!;
  const ids = p.models.map((m) => m.id);
  // 这几个是 WorkBuddy 文档里列出的内置模型系列
  for (const id of ["hy4", "hy3", "glm-5.4", "kimi-k3"]) {
    assert.ok(ids.includes(id), `应当包含 ${id}`);
  }
  // 模型 id 必须全小写 —— 文档明确要求
  for (const id of ids) {
    assert.equal(id, id.toLowerCase(), `模型 id 应当全小写：${id}`);
  }
});

test("Token Plan 与按量计费的 MaaS 端点不混淆", () => {
  const plan = getProvider("tencent-token-plan")!;
  const maas = getProvider("tencent-tokenhub")!;
  assert.notEqual(plan.baseUrl, maas.baseUrl);
  // 订阅走 /plan/v3，按量走 /v1 —— 混用会算错钱
  assert.ok(plan.baseUrl.includes("/plan/v3"));
});

test("Token Plan 的环境变量名被登记，桌面端可自动读取", () => {
  const names = suggestEnvVars("tencent-token-plan");
  assert.ok(names.length > 0, "应当登记至少一个环境变量名");
  assert.ok(
    names.some((n) => n.includes("TOKEN_PLAN")),
    `环境变量名应当包含 TOKEN_PLAN：${names.join(", ")}`,
  );
});
