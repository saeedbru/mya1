export interface Service {
  name: string;
  url: string;
  healthCheckUrl: string;
  version: string;
  enabled: boolean;
  weight: number;
  timeout: number;
  retryAttempts: number;
  tags: string[];
}

export interface Route {
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'OPTIONS' | 'HEAD';
  targetService: string;
  targetPath: string;
  authenticated: boolean;
  timeout?: number;
  optionalAuth?: boolean;
  requiredRoles?: string[];
  rateLimit?: {
    windowMs: number;
    maxRequests: number;
  };
  cache?: {
    enabled: boolean;
    ttl: number;
  };
  transformRequest?: boolean;
  transformResponse?: boolean;
  metadata?: Record<string, any>;
}

export interface ServiceHealth {
  serviceName: string;
  status: 'healthy' | 'unhealthy' | 'degraded';
  lastCheck: Date;
  responseTime: number;
  errorCount: number;
  consecutiveFailures: number;
}

export interface CircuitBreakerState {
  service: string;
  state: 'closed' | 'open' | 'half-open';
  failureCount: number;
  lastFailureTime: Date;
  lastSuccessTime: Date;
  threshold: number;
  timeout: number;
}

export interface RateLimitInfo {
  key: string;
  limit: number;
  remaining: number;
  reset: Date;
}

export interface GatewayConfig {
  port: number;
  host: string;
  timeout: number;
  cors: {
    origin: string | string[];
    credentials: boolean;
    methods: string[];
    allowedHeaders: string[];
  };
  rateLimit: {
    enabled: boolean;
    windowMs: number;
    maxRequests: number;
  };
  circuitBreaker: {
    enabled: boolean;
    failureThreshold: number;
    recoveryTimeout: number;
  };
  cache: {
    enabled: boolean;
    ttl: number;
    maxSize: number;
  };
  logging: {
    level: 'debug' | 'info' | 'warn' | 'error';
    logRequests: boolean;
    logResponses: boolean;
  };
  metrics: {
    enabled: boolean;
    path: string;
  };
}

export interface ProxyRequest {
  method: string;
  path: string;
  headers: Record<string, string>;
  query: Record<string, any>;
  body: any;
  user?: {
    userId: string;
    email?: string;
    role: string;
  };
}

export interface ProxyResponse {
  status: number;
  headers: Record<string, string>;
  body: any;
  timing: {
    start: number;
    end: number;
    duration: number;
  };
  service: string;
  cached: boolean;
}

export interface CacheEntry {
  key: string;
  value: any;
  expiresAt: Date;
  createdAt: Date;
  accessCount: number;
  lastAccessed: Date;
}

export interface MetricsData {
  totalRequests: number;
  totalErrors: number;
  averageResponseTime: number;
  requestsPerService: Record<string, number>;
  errorsPerService: Record<string, number>;
  activeConnections: number;
  uptime: number;
}
