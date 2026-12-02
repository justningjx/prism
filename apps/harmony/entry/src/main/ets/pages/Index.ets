import { webview } from '@kit.ArkWeb';
import { http } from '@kit.NetworkKit';
import { preferences } from '@kit.ArkData';
import { common } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const TAG = 'PrismIndex';
const DOMAIN = 'https://prism.local';
const SETTINGS_STORE = 'prism_settings';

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
  bridge: Object = new Object();
  private store: preferences.Preferences | undefined = undefined;

  aboutToAppear(): void {
    this.setupBridge();
    this.initStore();
  }

  /** 注册 JavaScriptProxy，供 Web 侧调用原生能力。 */
  private setupBridge(): void {
    this.bridge = {
      /** 原生 HTTP 请求：绕开 WebView 同源策略。 */
      request: async (payload: string): Promise<string> => {
        try {
          const parsed = JSON.parse(payload) as {
            url: string;
            method: string;
            headers: Record<string, string>;
            body?: string;
          };
          const req = new http.HttpRequest();
          req.url = parsed.url;
          req.method = parsed.method || 'GET';
          req.header = parsed.headers || {};
          if (parsed.body && parsed.body.length > 0) {
            req.contentType = 'application/json';
          }
          req.expectDataType = http.HttpDataType.STRING;

          const data = await http.request(req);
          return JSON.stringify({
            status: data.responseCode,
            ok: data.responseCode >= 200 && data.responseCode < 300,
            headers: data.headers,
            body: typeof data.result === 'string' ? data.result : JSON.stringify(data.result ?? ''),
          });
        } catch (err) {
          const e = err as BusinessError;
          hilog.error(0x0000, TAG, 'bridge request failed: %{public}s', e.message);
          return JSON.stringify({
            status: 0,
            ok: false,
            headers: {},
            body: JSON.stringify({ error: { message: e.message ?? 'network error' } }),
          });
        }
      },

      /** 读取本地设置。 */
      loadSettings: async (): Promise<string> => {
        try {
          if (this.store) {
            const value = await this.store.get(SETTINGS_STORE, '');
            return value ?? '{}';
          }
        } catch (err) {
          hilog.error(0x0000, TAG, 'loadSettings failed');
        }
        return '{}';
      },

      /** 保存本地设置。 */
      saveSettings: async (payload: string): Promise<string> => {
        try {
          if (this.store) {
            await this.store.put(SETTINGS_STORE, payload);
            await this.store.flush();
            return 'true';
          }
        } catch (err) {
          hilog.error(0x0000, TAG, 'saveSettings failed');
        }
        return 'false';
      },

      /** 技能列表：鸿蒙端不内置技能包。 */
      listSkills: (): string => {
        return '[]';
      },

      /** 平台标识。 */
      platform: 'harmony',
      version: '0.1.0',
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
          object: this.bridge,
          name: 'prismNative',
          methodList: ['request', 'loadSettings', 'saveSettings', 'listSkills'],
          propertyList: ['platform', 'version'],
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
