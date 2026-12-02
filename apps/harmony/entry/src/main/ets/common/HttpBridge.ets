import { http } from '@kit.NetworkKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const TAG = 'PrismHttp';

export interface PrismHttpRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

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
 */
export class HttpBridge {
  /**
   * 发起一次 HTTP 请求，返回 JSON 字符串形式的响应描述。
   */
  public async request(payload: PrismHttpRequest): Promise<string> {
    const req = new http.HttpRequest();
    req.url = payload.url;
    req.method = payload.method || 'GET';
    req.header = payload.headers || {};

    if (payload.body && payload.body.length > 0) {
      req.contentType = 'application/json';
      req.expectDataType = http.HttpDataType.STRING;
      await http.request(req).then((data: http.HttpResponse) => {
        // 交给下面的统一处理
        this.lastResponse = {
          status: data.responseCode,
          ok: data.responseCode >= 200 && data.responseCode < 300,
          headers: data.headers,
          body: typeof data.result === 'string' ? data.result : JSON.stringify(data.result ?? ''),
        };
      }).catch((err: BusinessError) => {
        hilog.error(0x0000, TAG, 'request failed: %{public}s', JSON.stringify(err));
        this.lastResponse = {
          status: 0,
          ok: false,
          headers: {},
          body: JSON.stringify({ error: { message: err.message ?? 'network error' } }),
        };
      });
    } else {
      await http.request(req).then((data: http.HttpResponse) => {
        this.lastResponse = {
          status: data.responseCode,
          ok: data.responseCode >= 200 && data.responseCode < 300,
          headers: data.headers,
          body: typeof data.result === 'string' ? data.result : JSON.stringify(data.result ?? ''),
        };
      }).catch((err: BusinessError) => {
        hilog.error(0x0000, TAG, 'request failed: %{public}s', JSON.stringify(err));
        this.lastResponse = {
          status: 0,
          ok: false,
          headers: {},
          body: JSON.stringify({ error: { message: err.message ?? 'network error' } }),
        };
      });
    }

    return JSON.stringify(this.lastResponse);
  }

  private lastResponse: PrismHttpResponse = {
    status: 0,
    ok: false,
    headers: {},
    body: '',
  };
}
