import { UIAbility, Want, AbilityConstant } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';
import { preferences } from '@kit.ArkData';
import { hilog } from '@kit.PerformanceAnalysisKit';

const TAG = 'PrismEntry';

/**
 * 棱镜 Prism 的鸿蒙宿主 Ability。
 *
 * 负责加载打包进 rawfile 的 Web UI；
 * 原生能力（HTTP、偏好存储）由 Index.ets 注册的 JavaScriptProxy 提供。
 *
 * 偏好存储在 Ability 里创建：preferences.getPreferences 需要一个
 * Context，而组件内部拿 Context 的方式随 SDK 版本变化，
 * 放在 Ability 里最稳定。
 */
export default class EntryAbility extends UIAbility {
  private store: preferences.Preferences | undefined = undefined;

  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    hilog.info(0x0000, TAG, 'Prism Ability created');
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    this.initStore();
    // 把 Ability 放进 AppStorage，页面在 aboutToAppear 里取用，
    // 避免在组件里获取 Context（各 SDK 版本的写法不一）。
    AppStorage.setOrCreate('prismActivity', this);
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

  /**
   * 供页面使用的偏好存储。
   */
  public getPreferencesStore(): preferences.Preferences | undefined {
    return this.store;
  }

  private async initStore(): Promise<void> {
    try {
      this.store = await preferences.getPreferences(this.context, { name: 'prism' });
    } catch (err) {
      hilog.error(0x0000, TAG, 'initStore failed');
    }
  }
}
