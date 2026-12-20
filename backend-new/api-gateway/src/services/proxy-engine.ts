import { Request, Response, NextFunction } from 'express';
import { ProxyResponse } from '../types/gateway.types';
import serviceDiscovery from '../services/service-discovery';
import circuitBreaker from '../services/circuit-breaker';
import { requestTransformer, responseTransformer } from '../services/transformer';
import { extractPathParams, findRoute } from '../config/routes.config';

class ProxyEngine {
  async proxyRequest(req: Request, res: Response, _next: NextFunction): Promise<void> {
    const startTime = Date.now();
    const path = req.path;
    const method = req.method as any;

    // Find matching route
    const route = findRoute(path, method);

    if (!route) {
      res.status(404).json({
        error: 'NOT_FOUND',
        message: 'Route not found',
        path,
        method
      });
      return;
    }

    try {
      // Get target service
      const service = serviceDiscovery.selectServiceByWeight(route.targetService);

      if (!service) {
        res.status(503).json({
          error: 'SERVICE_UNAVAILABLE',
          message: `Service ${route.targetService} is not available`
        });
        return;
      }

      // Express does not populate req.params for dynamic gateway matching — extract manually
      const pathParams = {
        ...extractPathParams(route.path, path),
        ...(req.params || {})
      };

      // Build target URL
      const targetPath = this.buildTargetPath(route.targetPath, pathParams, path);
      const targetUrl = `${service.url}${targetPath}`;

      // Transform request
      const proxyRequest = requestTransformer.transformRequest(req, targetPath);

      // Public endpoints should not receive client auth headers;
      // drop them so backend does not try to validate a token on CAPTCHA etc.
      // Optional-auth routes keep Authorization so the downstream service can
      // apply per-user ACL when a valid token is present.
      if (route.authenticated !== true && route.optionalAuth !== true) {
        delete proxyRequest.headers['authorization'];
        delete proxyRequest.headers['Authorization'];
      }

      for (const headerName of Object.keys(proxyRequest.headers)) {
        const lower = headerName.toLowerCase();
        if (lower === 'x-user-id' || lower === 'x-user-email' || lower === 'x-user-role' || lower === 'x-user-username') {
          delete proxyRequest.headers[headerName];
        }
      }
      if (req.user) {
        proxyRequest.headers['X-User-Id'] = req.user.userId;
        if (req.user.email) proxyRequest.headers['X-User-Email'] = req.user.email;
        if (req.user.role) proxyRequest.headers['X-User-Role'] = req.user.role;
        if (req.user.username) proxyRequest.headers['X-User-Username'] = req.user.username;
      }

      // Add query string
      const queryString = new URLSearchParams(req.query as any).toString();
      const finalUrl = queryString ? `${targetUrl}?${queryString}` : targetUrl;

      // Execute with circuit breaker
      const proxyResponse = await circuitBreaker.execute(
        service.name,
        () => this.executeProxy(finalUrl, proxyRequest, route.timeout ?? service.timeout),
        async () => this.getFallbackResponse(service.name, startTime)
      );

      // Transform response
      const transformedResponse = responseTransformer.transformResponse(
        proxyResponse,
        service.name,
        false,
        startTime
      );

      // Send response
      res.status(transformedResponse.status);
      
      // Set headers
      for (const [key, value] of Object.entries(transformedResponse.headers)) {
        res.setHeader(key, value);
      }

      const contentType = String(transformedResponse.headers['content-type'] || transformedResponse.headers['Content-Type'] || '');
      if (contentType.includes('application/json')) {
        res.json(transformedResponse.body);
      } else {
        res.send(transformedResponse.body);
      }

    } catch (error) {
      console.error('Proxy error:', error);
      res.status(500).json({
        error: 'PROXY_ERROR',
        message: 'An error occurred while processing the request'
      });
    }
  }

  private buildTargetPath(targetPath: string, params: any, originalPath?: string): string {
    let path = targetPath;

    // Replace path parameters
    for (const [key, value] of Object.entries(params)) {
      path = path.replace(`:${key}`, value as string);
    }

    // Replace wildcards - preserve the suffix from the original request path
    if (path.includes('*') && originalPath) {
      const basePath = path.replace('*', '');
      const suffix = originalPath.startsWith(basePath) ? originalPath.slice(basePath.length) : '';
      path = basePath + suffix;
    }
    
    return path;
  }

  private async executeProxy(
    url: string,
    proxyRequest: any,
    timeout: number
  ): Promise<any> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const method = String(proxyRequest.method || 'GET').toUpperCase();
      const canHaveBody = method !== 'GET' && method !== 'HEAD';
      const hasBody =
        canHaveBody &&
        proxyRequest.body !== undefined &&
        proxyRequest.body !== null;
      const serializedBody = hasBody
        ? Buffer.isBuffer(proxyRequest.body)
          ? proxyRequest.body
          : typeof proxyRequest.body === 'string'
            ? proxyRequest.body
            : JSON.stringify(proxyRequest.body)
        : undefined;

      const headers: Record<string, string> = { ...(proxyRequest.headers || {}) };
      delete headers['content-length'];
      delete headers['Content-Length'];
      const hopByHopHeaders = [
        'connection',
        'keep-alive',
        'proxy-authenticate',
        'proxy-authorization',
        'te',
        'trailers',
        'transfer-encoding',
        'upgrade',
        'expect',
      ];
      hopByHopHeaders.forEach((header) => {
        delete headers[header];
        delete headers[header.toLowerCase()];
        delete headers[header.toUpperCase()];
      });
      if (!hasBody) {
        delete headers['content-type'];
        delete headers['Content-Type'];
      }
      // Strip headers containing non-Latin1 characters (ByteString-safe)
      for (const key of Object.keys(headers)) {
        const val = headers[key];
        if (typeof val === 'string' && val.split('').some((ch) => ch.charCodeAt(0) > 255)) {
          delete headers[key];
        }
      }

      const maxRetries = 3;
      const retryDelayMs = 500;

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          const response = await fetch(url, {
            method,
            headers,
            body: serializedBody,
            signal: controller.signal
          });

          clearTimeout(timeoutId);

          const body = await response.text();
          const parsedBody = this.tryParseJSON(body);

          return {
            status: response.status,
            headers: Object.fromEntries(response.headers.entries()),
            body: parsedBody
          };
        } catch (error) {
          clearTimeout(timeoutId);

          if (error instanceof Error && error.name === 'AbortError') {
            throw new Error('TIMEOUT');
          }

          const isConnectionError = error instanceof Error &&
            (error.message.includes('ECONNREFUSED') ||
             error.message.includes('fetch failed') ||
             error.cause instanceof Error &&
             typeof (error.cause as any).code === 'string' &&
             (error.cause as any).code === 'ECONNREFUSED');

          if (isConnectionError && attempt < maxRetries) {
            await new Promise(resolve => setTimeout(resolve, retryDelayMs * attempt));
            continue;
          }

          console.error(`Proxy fetch failed for ${url}:`, error);
          throw error;
        }
      }
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('TIMEOUT');
      }

      console.error(`Proxy fetch failed for ${url}:`, error);
      throw error;
    }
  }

  private tryParseJSON(text: string): any {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }

  private getFallbackResponse(serviceName: string, startTime: number): ProxyResponse {
    return {
      status: 503,
      headers: {
        'Content-Type': 'application/json',
        'X-Gateway-Fallback': 'true'
      },
      body: {
        error: 'SERVICE_UNAVAILABLE',
        message: `Service ${serviceName} is temporarily unavailable`,
        retryAfter: 60
      },
      timing: {
        start: startTime,
        end: Date.now(),
        duration: Date.now() - startTime
      },
      service: serviceName,
      cached: false
    };
  }

  async healthCheckService(serviceName: string): Promise<boolean> {
    const service = serviceDiscovery.getService(serviceName);
    if (!service) {
      return false;
    }

    const controller = new AbortController();
    const timeoutMs = service.timeout || 5000;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(service.healthCheckUrl, {
        method: 'GET',
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      return response.ok;
    } catch {
      clearTimeout(timeoutId);
      return false;
    }
  }

  async healthCheckAllServices(): Promise<Record<string, boolean>> {
    const services = serviceDiscovery.getAllServices();
    const results: Record<string, boolean> = {};

    for (const service of services) {
      results[service.name] = await this.healthCheckService(service.name);
    }

    return results;
  }
}

export { ProxyEngine };
export default new ProxyEngine();
