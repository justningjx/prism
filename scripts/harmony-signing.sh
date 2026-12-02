#!/usr/bin/env bash
# 鸿蒙签名与 SDK 版本配置。
#
# 优先使用 CI secrets 中提供的正式签名材料；
# 若未提供，则生成一套自签调试证书，保证流水线能产出可安装的 HAP。
#
# 同时根据已安装 SDK 的 sdk-pkg.json 自动同步 compatibleSdkVersion / API 版本，
# 避免 SDK 升级后硬编码的版本号对不上（hvigor 会直接报
# "Cannot find the corresponding SDK version"）。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PRISM_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
HARMONY_DIR="$PRISM_ROOT/apps/harmony"
SIGN_DIR="$HARMONY_DIR/signing"

mkdir -p "$SIGN_DIR"

# ---------- 0. 定位 SDK 与版本 ----------
SDK_ROOT=""
for root in "${DEVECO_SDK_HOME:-}" "${HOS_SDK_HOME:-}" "$HOME/ohos-sdk/command-line-tools/sdk"; do
  if [ -n "$root" ] && [ -f "$root/default/sdk-pkg.json" ]; then
    SDK_ROOT="$root"
    break
  fi
done

SDK_VERSION=""
SDK_API=""
if [ -n "$SDK_ROOT" ]; then
  SDK_VERSION=$(python3 -c "
import json
with open('$SDK_ROOT/default/sdk-pkg.json') as fh:
    print(json.load(fh)['data']['version'])
" 2>/dev/null || true)
  SDK_API=$(python3 -c "
import json
with open('$SDK_ROOT/default/sdk-pkg.json') as fh:
    print(json.load(fh)['data']['apiVersion'])
" 2>/dev/null || true)
fi

# SDK 的 version 字段形如 '26.0.0.105'（四段，第四段是 build 号），
# 而 compatibleSdkVersion 需要的格式随 API 号变化：
#   API 10~25 → '5.0.0(12)'      这种「版本(API)」形式
#   API 26+   → '26.0.1(26.0.1)' 这种带全版本号的形式
#
# 关键点：hvigor 解析兼容版本号时，括号里的内容才是它真正拿去比对的
# fullVersion：
#     fullVersion = value.split("(")[1].split(")")[0]
# 而它比对的基准是编译进 hvigor 里的 HosVersionMapper 期望值，
# 不一致就报 "Cannot find the corresponding SDK version"。
# 所以这里直接向 hvigor 询问它期望的版本，保证永远对齐。
EXPECTED_VERSION=""
if [ -d "$PRISM_ROOT/node_modules/@ohos/hvigor-ohos-plugin" ]; then
  EXPECTED_VERSION=$(cd "$PRISM_ROOT" && node -e "
    try {
      const m = require('@ohos/hvigor-ohos-plugin/node_modules/@ohos/hos-sdkmanager-common');
      process.stdout.write(String(m.HosVersionMapper.INSTANCE.getLatestSupportVersion().getFullBaseApi().getValue()));
    } catch (e) { process.stdout.write(''); }
  " 2>/dev/null || true)
fi

# API 号优先取 sdk-pkg.json 的 apiVersion；取不到时从 version 的括号里解析。
if [ -z "$SDK_API" ] && [ -n "$SDK_VERSION" ]; then
  SDK_API=$(echo "$SDK_VERSION" | sed -n 's/.*(\([0-9]*\)).*/\1/p')
fi

# 没读到 SDK 时退回一个较新的通用值
SDK_VERSION="${SDK_VERSION:-26.0.1(26.0.1)}"
SDK_API="${SDK_API:-26.0.1}"

# apiVersion 可能是字符串（"24"），统一转成整数以便比较
SDK_API_NUM=$(echo "$SDK_API" | tr -cd '0-9')
[ -z "$SDK_API_NUM" ] && SDK_API_NUM=26

# 去掉 build 号，只保留前三段：'26.0.0.105' → '26.0.0'
SDK_BASE=$(echo "$SDK_VERSION" | sed -E 's/\.[0-9]+$//' | sed -E 's/\(.*\)$//')
if [ -z "$SDK_BASE" ]; then
  SDK_BASE="$SDK_VERSION"
fi

# API 26+ 时括号里放全版本号（如 26.0.1），API 10~25 时放纯 API 号。
# 若 hvigor 明确给出了期望值，就以它为准：
#   期望值是纯数字（如 24）→ 括号里放它
#   期望值是版本号（如 26.0.1）→ 括号里放它
if [ -n "$EXPECTED_VERSION" ]; then
  COMPATIBLE_SDK_VERSION="$SDK_BASE($EXPECTED_VERSION)"
elif [ "$SDK_API_NUM" -ge 26 ] 2>/dev/null; then
  COMPATIBLE_SDK_VERSION="$SDK_BASE($SDK_BASE)"
else
  COMPATIBLE_SDK_VERSION="$SDK_BASE($SDK_API_NUM)"
fi

echo "SDK 版本：$SDK_VERSION（API $SDK_API_NUM）"
echo "hvigor 期望版本：${EXPECTED_VERSION:-（未探测到）} → compatibleSdkVersion: $COMPATIBLE_SDK_VERSION"

# ---------- 0.5 写 local.properties ----------
# hvigor 除了读环境变量，也会读工程根的 local.properties 里的
# sdk.dir / hwsdk.dir 来定位 SDK。两个都写上，兼容不同版本的探测逻辑。
if [ -n "$SDK_ROOT" ]; then
  cat > "$HARMONY_DIR/local.properties" <<EOF
sdk.dir=$SDK_ROOT
hwsdk.dir=$SDK_ROOT
EOF
  echo "已写入 local.properties（sdk.dir=$SDK_ROOT）"
fi

# ---------- 1. 选择签名材料来源 ----------
if [ -n "${SIGN_P12:-}" ] && [ -n "${SIGN_CER:-}" ] && [ -n "${SIGN_P7B:-}" ]; then
  echo "使用 CI secrets 提供的签名材料"
  echo "$SIGN_P12" | base64 -d > "$SIGN_DIR/prism.p12"
  echo "$SIGN_CER" | base64 -d > "$SIGN_DIR/prism.cer"
  echo "$SIGN_P7B" | base64 -d > "$SIGN_DIR/prism.p7b"
  KEY_ALIAS="prism"
  STORE_PASSWORD="${SIGN_KEY_PASSWORD:-prism2026}"
  KEY_PASSWORD="${SIGN_KEY_PASSWORD:-prism2026}"
else
  echo "未检测到 secrets 签名材料，生成自签调试证书"

  # ---------- 2. 生成 p12 密钥库 ----------
  if [ ! -f "$SIGN_DIR/prism.p12" ]; then
    # 注意：-keyalg EC 不能与 -keysize 同时指定，groupname 已隐含曲线长度。
    keytool -genkeypair -v \
      -keystore "$SIGN_DIR/prism.p12" \
      -alias prism \
      -keyalg EC -groupname secp256r1 \
      -validity 10000 \
      -storetype PKCS12 \
      -storepass prism2026 -keypass prism2026 \
      -dname "CN=Prism Debug, OU=Prism, O=Prism, L=Shenzhen, S=Guangdong, C=CN"
    echo "已生成 p12 密钥库"
  fi

  # ---------- 3. 从 p12 导出 cer ----------
  keytool -exportcert \
    -keystore "$SIGN_DIR/prism.p12" \
    -alias prism \
    -storepass prism2026 \
    -file "$SIGN_DIR/prism.cer" \
    -rfc

  # ---------- 4. 生成 p7b 描述文件 ----------
  SIGN_TOOL=""
  if [ -n "$SDK_ROOT" ]; then
    found=$(find "$SDK_ROOT" -name "hap-sign-tool.jar" 2>/dev/null | head -1 || true)
    [ -n "$found" ] && SIGN_TOOL="$found"
  fi

  if [ -n "$SIGN_TOOL" ]; then
    echo "使用 hap-sign-tool 生成 profile：$SIGN_TOOL"
    # 参数名以 hap-sign-tool 的 SignProfileParameters 为准：
    #   keyStoreFile / keyAlias / keyPwd / keystorePwd / profileCertFile / inFile / outFile / signAlg / mode
    java -jar "$SIGN_TOOL" sign-profile \
      -mode localSign \
      -keyAlias prism \
      -keyPwd prism2026 \
      -keystorePwd prism2026 \
      -keyStoreFile "$SIGN_DIR/prism.p12" \
      -profileCertFile "$SIGN_DIR/prism.cer" \
      -inFile "$SIGN_DIR/prism.p12" \
      -outFile "$SIGN_DIR/prism.p7b" \
      -signAlg SHA256withECDSA > /tmp/profile.log 2>&1 || {
        echo "profile 生成失败（详情见 /tmp/profile.log）："
        tail -15 /tmp/profile.log || true
      }
  else
    echo "未找到 hap-sign-tool，跳过 p7b 生成"
  fi

  KEY_ALIAS="prism"
  STORE_PASSWORD="prism2026"
  KEY_PASSWORD="prism2026"
fi

# ---------- 5. 写入 build-profile.json5 ----------
PROFILE_FILE="$SIGN_DIR/prism.p7b"
[ -f "$PROFILE_FILE" ] || PROFILE_FILE="$SIGN_DIR/profile.p7b"

# 有 profile 才写入签名配置：引用不存在的文件会让 hvigor 直接失败。
# 没有 profile 时产出未签名 HAP，仍可安装到开启开发者模式的设备。
if [ -f "$PROFILE_FILE" ]; then
  SIGNING_BLOCK="{
        \"name\": \"default\",
        \"type\": \"HarmonyOS\",
        \"material\": {
          \"storeFile\": \"signing/prism.p12\",
          \"storePassword\": \"$STORE_PASSWORD\",
          \"keyAlias\": \"$KEY_ALIAS\",
          \"keyPassword\": \"$KEY_PASSWORD\",
          \"signAlg\": \"SHA256withECDSA\",
          \"profile\": \"signing/$(basename "$PROFILE_FILE")\",
          \"certpath\": \"signing/prism.cer\"
        }
      }"
  SIGNING_NAME="default"
  PRODUCT_SIGNING="\"signingConfig\": \"$SIGNING_NAME\","
else
  echo "警告：未生成 p7b profile，本次构建产出未签名 HAP"
  SIGNING_BLOCK=""
  PRODUCT_SIGNING=""
fi

cat > "$HARMONY_DIR/build-profile.json5" <<EOF
{
  "app": {
    "signingConfigs": [
      $SIGNING_BLOCK
    ],
    "products": [
      {
        "name": "default",
        $PRODUCT_SIGNING
        "compatibleSdkVersion": "$COMPATIBLE_SDK_VERSION",
        "runtimeOS": "HarmonyOS"
      }
    ],
    "buildModeSet": [
      { "name": "debug" },
      { "name": "release" }
    ]
  },
  "modules": [
    {
      "name": "entry",
      "srcPath": "./entry",
      "targets": [
        {
          "name": "default",
          "applyToProducts": ["default"]
        }
      ]
    }
  ]
}
EOF

# ---------- 6. 同步 API 版本到 app.json5 / module.json5 ----------
cat > "$HARMONY_DIR/AppScope/app.json5" <<EOF
{
  "app": {
    "bundleName": "fun.prism.app",
    "vendor": "prism",
    "versionCode": 1,
    "versionName": "0.1.0",
    "icon": "\$media:app_icon",
    "label": "\$string:app_name",
    "minAPIVersion": $SDK_API_NUM,
    "targetAPIVersion": $SDK_API_NUM
  }
}
EOF

echo "签名配置完成：$HARMONY_DIR/build-profile.json5"
ls -la "$SIGN_DIR/" || true
