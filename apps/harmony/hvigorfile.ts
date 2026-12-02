import { harperf } from '@ohos/hvigor-ohos-plugin';

export default {
  system: harperf,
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
