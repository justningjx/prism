import { appTasks } from '@ohos/hvigor-ohos-plugin';

/**
 * 工程级 Hvigor 配置。
 *
 * @ohos/hvigor-ohos-plugin 的 appTasks system 负责注册鸿蒙构建任务
 * （assembleHap / assembleApp 等）；只声明 system 而不引入它的话，
 * hvigor 只能看到 tasks 这类帮助任务。
 *
 * 签名不在这里声明：签名与否、签名材料，都由 build-profile.json5 决定
 * （scripts/harmony-signing.sh 会按当前 SDK 与可用材料生成那份配置）。
 * 无签名时产出未签名 HAP，同样可安装到开启开发者模式的设备。
 */
export default {
  system: appTasks,
  plugins: [],
  appTasks: [
    {
      name: 'default',
      products: [
        {
          name: 'default',
          // compatibleSdkVersion 不在这里声明：它必须与实际安装的 SDK 版本一致，
          // 而 SDK 版本随 CI 使用的 setup-ohos 版本变化。单一数据源是
          // build-profile.json5 —— 由 scripts/harmony-signing.sh 读取
          // $DEVECO_SDK_HOME/default/sdk-pkg.json 后写入。
          runtimeOS: 'HarmonyOS',
        },
      ],
    },
  ],
};
