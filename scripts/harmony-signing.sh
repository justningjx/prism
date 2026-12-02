#!/usr/bin/env bash
# 鸿蒙 HAP 签名配置。
#
# 优先使用 CI secrets 中提供的正式签名材料；
# 若未提供，则生成一套自签调试证书，保证流水线能产出可安装的 HAP。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PRISM_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
HARMONY_DIR="$PRISM_ROOT/apps/harmony"
SIGN_DIR="$HARMONY_DIR/signing"

mkdir -p "$SIGN_DIR"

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
  # 用 SDK 自带的 hap-sign-tool 生成 profile（p7b）。
  # 若工具不可用，则退化为不配置签名：产物是未签名 HAP，
  # 仍可安装到开启开发者模式的设备。
  SIGN_TOOL=""
  for root in "${DEVECO_SDK_HOME:-}" "${HOS_SDK_HOME:-}"; do
    [ -n "$root" ] || continue
    [ -d "$root" ] || continue
    found=$(find "$root" -name "hap-sign-tool.jar" 2>/dev/null | head -1 || true)
    if [ -n "$found" ]; then
      SIGN_TOOL="$found"
      break
    fi
  done

  if [ -n "$SIGN_TOOL" ]; then
    echo "使用 hap-sign-tool 生成 profile：$SIGN_TOOL"
    java -jar "$SIGN_TOOL" sign-profile \
      -keyAlias prism \
      -signAlg SHA256withECDSA \
      -mode localSign \
      -appCertFile "$SIGN_DIR/prism.cer" \
      -profileFile "$SIGN_DIR/prism.p7b" \
      -inFile "$SIGN_DIR/prism.p12" \
      -outFile "$SIGN_DIR/prism.p7b" \
      -keystoreFile "$SIGN_DIR/prism.p12" \
      -keystorePwd prism2026 \
      -keyPwd prism2026 > /tmp/profile.log 2>&1 || {
        echo "profile 生成失败（详情见 /tmp/profile.log）："
        tail -10 /tmp/profile.log || true
      }
  else
    echo "未找到 hap-sign-tool，跳过 p7b 生成"
  fi

  KEY_ALIAS="prism"
  STORE_PASSWORD="prism2026"
  KEY_PASSWORD="prism2026"
fi

# ---------- 5. 写入 build-profile.json5 的签名配置 ----------
PROFILE_FILE="$SIGN_DIR/prism.p7b"
if [ ! -f "$PROFILE_FILE" ]; then
  PROFILE_FILE="$SIGN_DIR/profile.p7b"
fi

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
else
  echo "警告：未生成 p7b profile，本次构建产出未签名 HAP"
  SIGNING_BLOCK=""
  SIGNING_NAME=""
fi

# products 里只有在存在签名配置时才引用 signingConfig
if [ -n "$SIGNING_NAME" ]; then
  PRODUCT_SIGNING="\"signingConfig\": \"$SIGNING_NAME\","
else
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
        "compatibleSdkVersion": "5.0.0(12)",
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

echo "签名配置完成：$HARMONY_DIR/build-profile.json5"
ls -la "$SIGN_DIR/"
