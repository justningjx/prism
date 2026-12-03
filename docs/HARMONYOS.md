# 鸿蒙客户端构建说明

棱镜的鸿蒙端是一个 **ArkTS + ArkWeb** 的壳：界面由 `apps/web` 构建后放进
`entry/src/main/resources/rawfile/`，原生层只负责三件事——

1. 用系统 `http` 模块代理模型 API 请求（ArkWeb 的 fetch 受同源策略约束，直连会被拒）
2. 用 `preferences` 保存设置与密钥
3. 把上面两个能力通过 `registerJavaScriptProxy` 注入页面

## 目录结构

```
apps/harmony/
├── AppScope/
│   ├── app.json5                    应用级配置（bundleName / 版本 / API 级别）
│   └── resources/base/              AppScope 级资源（应用名、图标）
├── entry/
│   ├── build-profile.json5          模块级构建配置
│   ├── oh-package.json5             模块级依赖
│   ├── obfuscation-rules.txt        release 构建引用的混淆规则文件
│   └── src/main/
│       ├── module.json5             模块清单（内容必须嵌在 module 字段里）
│       ├── ets/
│       │   ├── entryability/        Ability：加载页面、创建 preferences
│       │   ├── pages/               页面：ArkWeb + JavaScriptProxy
│       │   └── common/              公共类型
│       └── resources/base/          模块级资源（字符串、颜色、图标、页面路由）
└── hvigor/hvigor-config.json5       构建工具配置
```

## 三个容易踩的坑

### 1. hvigor 版本必须与 SDK 匹配

hvigor 内部通过 `HosVersionMapper` 硬编码了它期望的 SDK 版本：

```js
HosVersionMapper.INSTANCE.getLatestSupportVersion().getFullBaseApi().getValue()
```

值与已安装的 SDK 不一致时，构建会报：

```
Cannot find the corresponding SDK version under the specified SDK path
```

本项目当前的组合是：

| 组件 | 版本 | 期望 SDK |
|---|---|---|
| `@ohos/hvigor-ohos-plugin` | 6.24.7 | `24` |
| `ErBWs/setup-ohos` | 6.1.1.280 | SDK `6.1.1(24)` |

换版本前先查一下期望值：

```bash
node -e "console.log(require('@ohos/hvigor-ohos-plugin/node_modules/@ohos/hos-sdkmanager-common')
  .HosVersionMapper.INSTANCE.getLatestSupportVersion().getFullBaseApi().getValue())"
```

`compatibleSdkVersion` 的**括号里才是真正参与比对的版本号**
（`fullVersion = value.split("(")[1].split(")")[0]`）：

- API 10~25 → `'6.1.1(24)'`
- API 26+ → `'26.0.1(26.0.1)'`

`scripts/harmony-signing.sh` 会自动读取 SDK 的 `sdk-pkg.json` 并向 hvigor 询问期望值，
生成正确的 `compatibleSdkVersion` 与 `app.json5` 里的 API 级别，不需要手改。

### 2. ArkTS 比 TypeScript 严格得多

ArkTS 编译器（`arkts-compiler`）会拒绝这些写法：

| 规则 | 含义 | 正确写法 |
|---|---|---|
| `arkts-no-any-unknown` | 禁止 `any` / `unknown` | 显式声明 interface |
| `arkts-no-obj-literals-as-types` | 不能用内联对象字面量当类型 | 提取成具名 interface |
| `arkts-no-untyped-obj-literals` | 对象字面量必须对应已声明的 interface | 给字面量标注类型 |

例如这样写会报错：

```ts
const out: { status: number; body: string } = { status: 200, body: '' };
```

要改成：

```ts
interface PrismResponsePayload {
  status: number;
  body: string;
}
const out: PrismResponsePayload = { status: 200, body: '' };
```

另外 `javaScriptProxy` 传的对象必须是**类实例**，不能是对象字面量。

### 3. module.json5 的内容要嵌在 module 字段里

```json5
{
  "module": {
    "name": "entry",
    "type": "entry",
    "abilities": [ /* ... */ ]
  }
}
```

写平了的话 hvigor 只会报一句很难定位的
`Unable to obtain the module information at file: .../module.json5`。

## 本地校验配置

hvigor 的 schema 校验失败时只说 "Schema validate failed"，不给具体位置。
仓库里带了一个离线校验脚本，用的是 hvigor 自带的同一份 JSON Schema：

```bash
npm ci
node scripts/validate-harmony-config.mjs
```

它会检查 `build-profile.json5`（工程级 / 模块级）、`app.json5`、`module.json5`，
并额外检查 `module.json5` 的 `module` 嵌套结构与 `app.json5` 的必填字段。

CI 的 `validate-harmony` job 也会跑这个脚本。

## 构建

```bash
# 1. 构建 Web 界面并放进 rawfile
npm --workspace @prism/web run build
bash scripts/prepare-harmony.sh

# 2. 生成签名材料与兼容版本配置
bash scripts/harmony-signing.sh

# 3. 构建
cd apps/harmony
node ./hvigorw.mjs assembleHap --mode module -p product=default -p buildMode=release
```

产物在 `entry/build/default/outputs/default/entry-default-*.hap`。

### 签名

`scripts/harmony-signing.sh` 优先使用 CI secrets 里的正式签名材料；
没有的话会生成一套自签调试证书。

自签证书**不能**生成有效的 p7b profile（`hap-sign-tool` 会报 `Param is not trusted`，
因为它校验证书链），此时脚本会退化为产出**未签名 HAP** —— 仍可安装到
开启开发者模式的设备上：

```bash
hdc install entry-default-unsigned.hap
```

要在真机上免开发者模式安装，需要在仓库 Secrets 里配置：

| Secret | 内容 |
|---|---|
| `SIGN_P12` | keystore 的 base64 |
| `SIGN_CER` | 证书的 base64 |
| `SIGN_P7B` | profile 的 base64 |
| `SIGN_KEY_PASSWORD` | keystore 密码 |

## 环境变量

| 变量 | 用途 |
|---|---|
| `DEVECO_SDK_HOME` | SDK 根目录（含 `default/sdk-pkg.json`） |
| `HOS_SDK_HOME` | 同上，旧版 hvigor 用这个名字 |
| `OHOS_NDK_HOME` | 原生工具链目录 |
