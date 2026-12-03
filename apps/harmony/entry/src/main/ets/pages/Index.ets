import { webview } from '@kit.ArkWeb';
import { http } from '@kit.NetworkKit';
import { preferences } from '@kit.ArkData';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const TAG = 'PrismIndex';
const SETTINGS_STORE = 'prism_settings';

/**
 * Web 侧传入的请求描述。
 */
interface PrismRequestPayload {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

/**
 * 回传给 Web 侧的响应描述。
 */
class PrismResponsePayload {
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  body: string;

  constructor(status: number, ok: boolean, headers: Record<string, string>, body: string) {
    this.status = status;
    this.ok = ok;
    this.headers = headers;
    this.body = body;
  }
}

/**
 * 错误响应体。
 */
class PrismErrorDetail {
  message: string;

  constructor(message: string) {
    this.message = message;
  }
}

class PrismErrorBody {
  error: PrismErrorDetail;

  constructor(detail: PrismErrorDetail) {
    this.error = detail;
  }
}

/**
 * AppStorage 里存放 Ability 的结构化类型。
 *
 * 只声明用到的成员，避免页面直接依赖 Ability 类（那会形成循环依赖）。
 */
interface PrismStoreHolder {
  getPreferencesStore(): preferences.Preferences | undefined;
}

/**
 * 暴露给 Web 侧的桥接对象。
 *
 * ArkTS 有两条硬性规则，这里都遵守了：
 *   1. 不允许 any / unknown
 *   2. 对象字面量必须对应显式声明的类或接口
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
      const parsed: PrismRequestPayload = JSON.parse(payloadJson) as PrismRequestPayload;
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
        const out: PrismResponsePayload = new PrismResponsePayload(
          response.responseCode,
          response.responseCode >= 200 && response.responseCode < 300,
          response.header as Record<string, string>,
          bodyText,
        );
        return JSON.stringify(out);
      } finally {
        task.destroy();
      }
    } catch (err) {
      const e = err as BusinessError;
      hilog.error(0x0000, TAG, 'bridge request failed: %{public}s', e.message);
      const failed: PrismResponsePayload = new PrismResponsePayload(
        0,
        false,
        {},
        JSON.stringify(this.buildErrorBody(e.message)),
      );
      return JSON.stringify(failed);
    }
  }

  /**
   * 构造错误响应体。
   */
  public buildErrorBody(message: string): PrismErrorBody {
    return new PrismErrorBody(new PrismErrorDetail(message));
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
 * 并通过 registerJavaScriptProxy 把原生能力（HTTP、偏好存储）注入页面。
 */
@Entry
@Component
struct Index {
  controller: webview.WebviewController = new webview.WebviewController();
  private bridge: PrismNativeBridge = new PrismNativeBridge();

  aboutToAppear(): void {
    // Ability 在 onWindowStageCreate 里创建好 store，这里取出来注入桥接。
    const holder: PrismStoreHolder | undefined = AppStorage.get<PrismStoreHolder>('prismActivity');
    if (holder !== undefined && holder !== null) {
      this.bridge.setStore(holder.getPreferencesStore());
    }
  }

  onPageShow(): void {
    // registerJavaScriptProxy 必须在页面显示、controller 就绪之后调用。
    try {
      this.controller.registerJavaScriptProxy(
        this.bridge,
        'prismNative',
        ['request', 'loadSettings', 'saveSettings', 'listSkills'],
      );
    } catch (err) {
      const e = err as BusinessError;
      hilog.error(0x0000, TAG, 'registerJavaScriptProxy failed: %{public}s', e.message);
    }
  }

  build() {
    Column() {
      Web({ src: $rawfile('index.html'), controller: this.controller })
        .javaScriptAccess(true)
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
