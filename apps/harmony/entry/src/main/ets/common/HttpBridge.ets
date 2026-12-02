import { http } from '@kit.NetworkKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const TAG = 'PrismHttp';

/**
 * 一次 HTTP 请求的描述（Web 侧传入的 JSON）。
 */
export interface PrismHttpRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

/**
 * 一次 HTTP 请求的结果。
 */
export interface PrismHttpResponse {
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  body: string;
}

/**
 * 原生 HTTP 代理。
 *
 * ArkWeb 里的 fetch 受同源策略约束，直连第三方模型 API 会被拒绝。
 * 这层用系统 http 模块发起请求，绕开同源限制后把结果回传给 Web 侧。
 *
 * ArkTS 是严格静态类型：不允许 any / unknown，对象字面量必须对应
 * 显式声明的接口，因此这里的入参与返回值都走 interface。
 */
export class HttpBridge {
  /**
   * 发起一次 HTTP 请求，返回 JSON 字符串形式的响应描述。
   */
  public async request(payloadJson: string): Promise<string> {
    const payload: PrismHttpRequest = JSON.parse(payloadJson) as PrismHttpRequest;

    const options: http.HttpRequestOptions = {
      method: payload.method === 'POST' ? http.RequestMethod.POST : http.RequestMethod.GET,
      header: payload.headers,
      expectDataType: http.HttpDataType.STRING,
      connectTimeout: 30000,
      readTimeout: 300000,
    };
    if (payload.body !== undefined && payload.body.length > 0) {
      options.extraData = payload.body;
    }

    const task: http.HttpRequest = http.createHttp();
    try {
      const response: http.HttpResponse = await task.request(payload.url, options);
      const bodyText: string =
        typeof response.result === 'string' ? response.result : JSON.stringify(response.result);
      const result: PrismHttpResponse = {
        status: response.responseCode,
        ok: response.responseCode >= 200 && response.responseCode < 300,
        headers: response.header as Record<string, string>,
        body: bodyText,
      };
      return JSON.stringify(result);
    } catch (err) {
      const e = err as BusinessError;
      hilog.error(0x0000, TAG, 'request failed: %{public}s', e.message);
      const failed: PrismHttpResponse = {
        status: 0,
        ok: false,
        headers: {},
        body: JSON.stringify({ error: { message: e.message } }),
      };
      return JSON.stringify(failed);
    } finally {
      task.destroy();
    }
  }
}
