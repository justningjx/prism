import { appTasks } from '@ohos/hvigor-ohos-plugin';

/**
 * 工程级 Hvigor 配置。
 *
 * @ohos/hvigor-ohos-plugin 的 appTasks system 负责注册鸿蒙构建任务
 * （assembleHap / assembleApp 等）；只声明 system 而不引入它的话，
 * hvigor 只能看到 tasks 这类帮助任务。
 */
export default {
  system: appTasks,
  plugins: [],
  appTasks: [
    {
      name: 'default',
      signingConfig: 'default',
      products: [
        {
          name: 'default',
          signingConfig: 'default',
          compatibleSdkVersion: '5.0.0(12)',
          runtimeOS: 'HarmonyOS',
        },
      ],
    },
  ],
};
