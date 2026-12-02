import { UIAbility } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { webview } from '@kit.ArkWeb';
import { HttpBridge } from '../common/HttpBridge';

const TAG = 'PrismEntry';
const DOMAIN = 'https://prism.local';

/**
 * 棱镜 Prism 的鸿蒙宿主 Ability。
 *
 * 职责：
 *  1. 加载打包进 rawfile 的 Web UI
 *  2. 通过 JavaScriptProxy 把原生 HTTP 能力注入 WebView
 *     —— ArkWeb 的 fetch 同样受同源策略限制，必须走原生 http 模块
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
