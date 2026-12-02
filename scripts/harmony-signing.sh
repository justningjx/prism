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
  # 使用 OpenHarmony SDK 自带的 profile 工具；若不可用则留空，
  # 此时构建产物为未签名 HAP，仍可安装到开启开发者模式的设备。
  if [ -n "${HOS_SDK_HOME:-}" ] && [ -d "$HOS_SDK_HOME" ]; then
    PROFILE_TOOL=$(find "$HOS_SDK_HOME" -name "profile_tool*" -o -name "*profile*tool*.jar" 2>/dev/null | head -1 || true)
    if [ -n "$PROFILE_TOOL" ]; then
      echo "使用 profile 工具生成 p7b: $PROFILE_TOOL"
      java -jar "$PROFILE_TOOL" sign-app \
        -keyAlias prism \
        -signAlg SHA256withECDSA \
        -mode localSign \
        -appCertFile "$SIGN_DIR/prism.cer" \
        -profileFile "$SIGN_DIR/prism.p7b" \
        -inFile "$SIGN_DIR/prism.p12" \
        -outFile "$SIGN_DIR/profile.p7b" \
        -keystoreFile "$SIGN_DIR/prism.p12" \
        -keystorePwd prism2026 \
        -keyPwd prism2026 2>/dev/null || echo "profile 工具调用失败，跳过 p7b 生成"
    else
      echo "未找到 profile 工具，跳过 p7b 生成"
    fi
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

cat > "$HARMONY_DIR/build-profile.json5" <<EOF
{
  "app": {
    "signingConfigs": [
      {
        "name": "default",
        "type": "local",
        "material": {
          "storeFile": "signing/prism.p12",
          "storePassword": "$STORE_PASSWORD",
          "keyAlias": "$KEY_ALIAS",
          "keyPassword": "$KEY_PASSWORD",
          "signAlg": "SHA256withECDSA",
          "storeFileType": "pkcs12",
          "profile": "signing/$(basename "$PROFILE_FILE")",
          "certpath": "signing/prism.cer"
        }
      }
    ],
    "products": [
      {
        "name": "default",
        "signingConfig": "default",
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
