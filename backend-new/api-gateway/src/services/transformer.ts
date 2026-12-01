import { ProxyRequest, ProxyResponse } from '../types/gateway.types';
import { i18nService } from '@shared/i18n/i18n.service';

class RequestTransformer {
  transformRequest(req: any, targetPath: string): ProxyRequest {
    const headers = this.transformHeaders(req, req.headers);
    const query = this.transformQuery(req.query);
    const body = req.rawBody !== undefined ? req.rawBody : this.transformBody(req.body);

    return {
      method: req.method,
      path: targetPath,
      headers,
      query,
      body,
      user: req.user ? {
        userId: req.user.userId,
        email: req.user.email,
        role: req.user.role
      } : undefined
    };
  }

  private transformHeaders(req: any, headers: any): Record<string, string> {
    const transformed: Record<string, string> = {};

    // Filter out hop-by-hop / recomputed headers.
    // content-length is stripped because we may re-serialize the body.
    const hopByHopHeaders = [
      'connection',
      'keep-alive',
      'proxy-authenticate',
      'proxy-authorization',
      'te',
      'trailers',
      'transfer-encoding',
      'upgrade',
      'content-length',
      'host'
    ];

    for (const [key, value] of Object.entries(headers)) {
      const lowerKey = key.toLowerCase();
      if (hopByHopHeaders.includes(lowerKey)) {
        continue;
      }
      // fetch requires string header values (Express may give string[])
      if (value == null) {
        continue;
      }
      transformed[key] = Array.isArray(value) ? value.join(', ') : String(value);
    }

    // Add gateway-specific headers
    transformed['X-Gateway-Request-ID'] = req.requestId || this.generateRequestId();
    transformed['X-Forwarded-For'] = String(
      headers['x-forwarded-for'] || req.ip || 'unknown'
    );
    transformed['X-Forwarded-Proto'] = String(
      headers['x-forwarded-proto'] || 'http'
    );
    transformed['X-Forwarded-Host'] = String(
      headers['x-forwarded-host'] || headers['host'] || 'localhost'
    );

    return transformed;
  }

  private transformQuery(query: any): Record<string, any> {
    if (!query) return {};
    return { ...query };
  }

  private transformBody(body: any): any {
    if (body == null) return undefined;
    // Express json() sets req.body to {} even for GET/empty bodies.
    // An empty object must not become a proxied request body.
    if (typeof body === 'object' && !Array.isArray(body) && Object.keys(body).length === 0) {
      return undefined;
    }
    if (typeof body === 'object') {
      return Array.isArray(body) ? [...body] : { ...body };
    }
    return body;
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

class ResponseTransformer {
  transformResponse(
    response: any,
    service: string,
    cached: boolean = false,
    startTime: number
  ): ProxyResponse {
    const headers = this.transformResponseHeaders(response.headers);
    const body = this.transformResponseBody(response.body);

    return {
      status: response.status,
      headers,
      body,
      timing: {
        start: startTime,
        end: Date.now(),
        duration: Date.now() - startTime
      },
      service,
      cached
    };
  }

  private transformResponseHeaders(headers: any): Record<string, string> {
    const transformed: Record<string, string> = {};

    for (const [key, value] of Object.entries(headers)) {
      transformed[key] = value as string;
    }

    // Add gateway-specific headers
    transformed['X-Gateway-Service'] = 'api-gateway';
    transformed['X-Response-Time'] = `${Date.now()}`;

    return transformed;
  }

  private transformResponseBody(body: any): any {
    if (!body) return null;
    
    // If body is already parsed JSON, return it
    if (typeof body === 'object') {
      return body;
    }

    // Try to parse as JSON
    try {
      return JSON.parse(body);
    } catch {
      return body;
    }
  }

  transformError(error: any, service: string, startTime: number): ProxyResponse {
    const status = error.response?.status || 500;
    const body = error.response?.data || {
      error: 'SERVICE_ERROR',
      message: error.message || i18nService.t('gateway.processing_error')
    };

    return {
      status,
      headers: {
        'Content-Type': 'application/json',
        'X-Gateway-Service': 'api-gateway',
        'X-Gateway-Error': 'true'
      },
      body,
      timing: {
        start: startTime,
        end: Date.now(),
        duration: Date.now() - startTime
      },
      service,
      cached: false
    };
  }
}

class ResponseSanitizer {
  sanitizeResponse(response: ProxyResponse, removeFields: string[] = []): ProxyResponse {
    if (removeFields.length === 0) {
      return response;
    }

    const sanitizedBody = this.removeFieldsFromBody(response.body, removeFields);

    return {
      ...response,
      body: sanitizedBody
    };
  }

  private removeFieldsFromBody(body: any, fields: string[]): any {
    if (!body || typeof body !== 'object') {
      return body;
    }

    if (Array.isArray(body)) {
      return body.map(item => this.removeFieldsFromBody(item, fields));
    }

    const sanitized = { ...body };

    for (const field of fields) {
      const fieldParts = field.split('.');
      this.removeNestedField(sanitized, fieldParts);
    }

    return sanitized;
  }

  private removeNestedField(obj: any, parts: string[]): void {
    if (parts.length === 0) return;

    const [current, ...rest] = parts;

    if (rest.length === 0) {
      delete obj[current];
    } else {
      if (obj[current] && typeof obj[current] === 'object') {
        this.removeNestedField(obj[current], rest);
      }
    }
  }

  maskSensitiveFields(response: ProxyResponse, sensitiveFields: string[] = ['password', 'token', 'secret']): ProxyResponse {
    if (!response.body || typeof response.body !== 'object') {
      return response;
    }

    const maskedBody = this.maskFields(response.body, sensitiveFields);

    return {
      ...response,
      body: maskedBody
    };
  }

  private maskFields(obj: any, fields: string[]): any {
    if (!obj || typeof obj !== 'object') {
      return obj;
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.maskFields(item, fields));
    }

    const masked = { ...obj };

    for (const field of fields) {
      if (masked[field] !== undefined) {
        masked[field] = '***';
      }
    }

    return masked;
  }
}

export const requestTransformer = new RequestTransformer();
export const responseTransformer = new ResponseTransformer();
export const responseSanitizer = new ResponseSanitizer();
