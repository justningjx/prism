import { webview } from '@kit.ArkWeb';
import { http } from '@kit.NetworkKit';
import { preferences } from '@kit.ArkData';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const TAG = 'PrismIndex';

/**
 * AppStorage 里存放 Ability 的结构化类型。
 *
 * 只声明用到的成员，避免页面直接依赖 Ability 类（那会形成循环依赖）。
 */
interface PrismStoreHolder {
  getPreferencesStore(): preferences.Preferences | undefined;
}
const SETTINGS_STORE = 'prism_settings';

/**
 * 暴露给 Web 侧的桥接接口。
 *
 * ArkTS 要求 javaScriptProxy 的 object 必须是类实例，
 * 因此这里用 class 实现，而不是对象字面量。
 */
class PrismNativeBridge {
  private store: preferences.Preferences | undefined = undefined;

  public setStore(store: preferences.Preferences | undefined): void {
    this.store = store;
  }

  /**
   * 原生 HTTP 请求：绕开 ArkWeb 的同源策略。
   */
  public async request(payloadJson: string): Promise<string> {
    try {
      const parsed = JSON.parse(payloadJson) as {
        url: string;
        method: string;
        headers: Record<string, string>;
        body?: string;
      };
      const options: http.HttpRequestOptions = {
        method: parsed.method === 'POST' ? http.RequestMethod.POST : http.RequestMethod.GET,
        header: parsed.headers,
        expectDataType: http.HttpDataType.STRING,
        connectTimeout: 30000,
        readTimeout: 300000,
      };
      if (parsed.body !== undefined && parsed.body.length > 0) {
        options.extraData = parsed.body;
      }

      const task: http.HttpRequest = http.createHttp();
      try {
        const response: http.HttpResponse = await task.request(parsed.url, options);
        const bodyText: string =
          typeof response.result === 'string' ? response.result : JSON.stringify(response.result);
        const out: {
          status: number;
          ok: boolean;
          headers: Record<string, string>;
          body: string;
        } = {
          status: response.responseCode,
          ok: response.responseCode >= 200 && response.responseCode < 300,
          headers: response.header as Record<string, string>,
          body: bodyText,
        };
        return JSON.stringify(out);
      } finally {
        task.destroy();
      }
    } catch (err) {
      const e = err as BusinessError;
      hilog.error(0x0000, TAG, 'bridge request failed: %{public}s', e.message);
      const failed: { status: number; ok: boolean; headers: Record<string, string>; body: string } = {
        status: 0,
        ok: false,
        headers: {},
        body: JSON.stringify({ error: { message: e.message } }),
      };
      return JSON.stringify(failed);
    }
  }

  /**
   * 读取本地设置。
   */
  public async loadSettings(): Promise<string> {
    try {
      if (this.store !== undefined) {
        const value: preferences.ValueType = await this.store.get(SETTINGS_STORE, '');
        return typeof value === 'string' ? value : '{}';
      }
    } catch (err) {
      hilog.error(0x0000, TAG, 'loadSettings failed');
    }
    return '{}';
  }

  /**
   * 保存本地设置。
   */
  public async saveSettings(payload: string): Promise<string> {
    try {
      if (this.store !== undefined) {
        await this.store.put(SETTINGS_STORE, payload);
        await this.store.flush();
        return 'true';
      }
    } catch (err) {
      hilog.error(0x0000, TAG, 'saveSettings failed');
    }
    return 'false';
  }

  /**
   * 技能列表：鸿蒙端不内置技能包。
   */
  public async listSkills(): Promise<string> {
    return '[]';
  }

  /**
   * 平台标识与版本，供 Web 侧展示。
   */
  public platform(): string {
    return 'harmony';
  }

  public version(): string {
    return '0.1.0';
  }
}

/**
 * 棱镜 Prism 的鸿蒙主页面。
 *
 * 用 ArkWeb 承载打包进 rawfile 的 Web UI，
 * 并通过 JavaScriptProxy 注入原生能力（HTTP、偏好存储）。
 */
@Entry
@Component
struct Index {
  controller: webview.WebviewController = new webview.WebviewController();
  private bridge: PrismNativeBridge = new PrismNativeBridge();

  aboutToAppear(): void {
    // Ability 在 onWindowStageCreate 里创建好 store，这里取出来注入桥接。
    // 用结构化类型而不是具体类，避免页面与 Ability 形成循环依赖。
    const holder: PrismStoreHolder = AppStorage.get<PrismStoreHolder>('prismAbility');
    if (holder !== undefined && holder !== null) {
      this.bridge.setStore(holder.getPreferencesStore());
    }
  }

  build() {
    Column() {
      Web({ src: $rawfile('index.html'), controller: this.controller })
        .javaScriptAccess(true)
        .javaScriptProxy({
          object: this.bridge,
          name: 'prismNative',
          methodList: ['request', 'loadSettings', 'saveSettings', 'listSkills'],
          propertyList: [],
        })
        .domStorageAccess(true)
        .width('100%')
        .height('100%')
        .backgroundColor('#08090d')
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#08090d')
  }
}
