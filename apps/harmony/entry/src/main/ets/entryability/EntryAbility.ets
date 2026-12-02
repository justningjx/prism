import { UIAbility, Want, AbilityConstant } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';
import { hilog } from '@kit.PerformanceAnalysisKit';

const TAG = 'PrismEntry';

/**
 * 棱镜 Prism 的鸿蒙宿主 Ability。
 *
 * 负责加载打包进 rawfile 的 Web UI；
 * 原生能力（HTTP、偏好存储）由 Index.ets 通过 JavaScriptProxy 注入。
 */
export default class EntryAbility extends UIAbility {
  onCreate(want: Want, launchParam: AbilityConstant): void {
    hilog.info(0x0000, TAG, 'Prism Ability created');
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index', (err) => {
      if (err.code) {
        hilog.error(0x0000, TAG, 'loadContent failed: %{public}s', JSON.stringify(err));
        return;
      }
      hilog.info(0x0000, TAG, 'Prism UI loaded');
    });
  }

  onDestroy(): void {
    hilog.info(0x0000, TAG, 'Prism Ability destroyed');
  }
}
