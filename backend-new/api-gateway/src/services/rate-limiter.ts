import { RateLimitInfo } from '../types/gateway.types';

class RateLimiter {
  private requests: Map<string, RateLimitInfo[]>;
  private defaultWindowMs: number;
  private defaultMaxRequests: number;

  constructor(windowMs: number = 60000, maxRequests: number = 100) {
    this.requests = new Map();
    this.defaultWindowMs = windowMs;
    this.defaultMaxRequests = maxRequests;

    // Clean up expired entries every minute
    setInterval(() => this.cleanup(), 60000);
  }

  private getKey(identifier: string, route?: string): string {
    return route ? `${identifier}:${route}` : identifier;
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entries] of this.requests.entries()) {
      const validEntries = entries.filter(entry => entry.reset.getTime() > now);
      if (validEntries.length === 0) {
        this.requests.delete(key);
      } else {
        this.requests.set(key, validEntries);
      }
    }
  }

  checkLimit(
    identifier: string,
    maxRequests?: number,
    windowMs?: number,
    route?: string
  ): RateLimitInfo {
    const key = this.getKey(identifier, route);
    const limit = maxRequests || this.defaultMaxRequests;
    const window = windowMs || this.defaultWindowMs;
    const now = Date.now();
    const reset = new Date(now + window);

    // Get existing requests for this key
    let entries = this.requests.get(key) || [];

    // Filter out expired requests
    entries = entries.filter(entry => entry.reset.getTime() > now);

    // Check if limit exceeded
    if (entries.length >= limit) {
      const remaining = 0;
      const info: RateLimitInfo = {
        key,
        limit,
        remaining,
        reset: entries[0].reset
      };
      return info;
    }

    // Add new request
    const info: RateLimitInfo = {
      key,
      limit,
      remaining: limit - entries.length - 1,
      reset
    };

    entries.push(info);
    this.requests.set(key, entries);

    return info;
  }

  isRateLimited(
    identifier: string,
    maxRequests?: number,
    windowMs?: number,
    route?: string
  ): boolean {
    const info = this.checkLimit(identifier, maxRequests, windowMs, route);
    return info.remaining === 0;
  }

  getUsage(identifier: string, route?: string): RateLimitInfo | null {
    const key = this.getKey(identifier, route);
    const entries = this.requests.get(key);
    
    if (!entries || entries.length === 0) {
      return null;
    }

    const latest = entries[entries.length - 1];
    return {
      key,
      limit: latest.limit,
      remaining: latest.remaining,
      reset: latest.reset
    };
  }

  reset(identifier: string, route?: string): void {
    const key = this.getKey(identifier, route);
    this.requests.delete(key);
  }

  resetAll(): void {
    this.requests.clear();
  }

  getStats(): {
    totalKeys: number;
    totalRequests: number;
    keysWithHighUsage: string[];
  } {
    let totalRequests = 0;
    const keysWithHighUsage: string[] = [];

    for (const [key, entries] of this.requests.entries()) {
      totalRequests += entries.length;
      if (entries.length > this.defaultMaxRequests * 0.8) {
        keysWithHighUsage.push(key);
      }
    }

    return {
      totalKeys: this.requests.size,
      totalRequests,
      keysWithHighUsage
    };
  }
}

export { RateLimiter };
export default new RateLimiter();
