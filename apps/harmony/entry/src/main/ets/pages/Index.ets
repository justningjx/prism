import { webview } from '@kit.ArkWeb';
import { http } from '@kit.NetworkKit';
import { preferences } from '@kit.ArkData';
import { common } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const TAG = 'PrismIndex';
const SETTINGS_STORE = 'prism_settings';

/**
 * 暴露给 Web 侧的对象字面量类型。
 *
 * ArkTS 要求传给 javaScriptProxy 的对象必须对应显式声明的接口，
 * 不能直接用对象字面量。
 */
interface PrismNativeBridge {
  request(payload: string): Promise<string>;
  loadSettings(): Promise<string>;
  saveSettings(payload: string): Promise<string>;
  listSkills(): Promise<string>;
  platform(): string;
  version(): string;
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
  private store: preferences.Preferences | undefined = undefined;

  aboutToAppear(): void {
    this.initStore();
  }

  /**
   * 构造注入给 Web 的桥接对象。
   */
  private buildBridge(): PrismNativeBridge {
    return {
      request: async (payload: string): Promise<string> => {
        try {
          const parsed = JSON.parse(payload) as {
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
          const response: http.HttpResponse = await http.request(parsed.url, options);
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
      },

      loadSettings: async (): Promise<string> => {
        try {
          if (this.store !== undefined) {
            const value: preferences.ValueType = await this.store.get(SETTINGS_STORE, '');
            return typeof value === 'string' ? value : '{}';
          }
        } catch (err) {
          hilog.error(0x0000, TAG, 'loadSettings failed');
        }
        return '{}';
      },

      saveSettings: async (payload: string): Promise<string> => {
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
      },

      listSkills: async (): Promise<string> => {
        return '[]';
      },

      platform: (): string => {
        return 'harmony';
      },

      version: (): string => {
        return '0.1.0';
      },
    };
  }

  private async initStore(): Promise<void> {
    try {
      this.store = await preferences.getPreferences(common.Context, { name: 'prism' });
    } catch (err) {
      hilog.error(0x0000, TAG, 'initStore failed');
    }
  }

  build() {
    Column() {
      Web({ src: $rawfile('index.html'), controller: this.controller })
        .javaScriptAccess(true)
        .javaScriptProxy({
          object: this.buildBridge(),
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
