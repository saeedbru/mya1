# API Gateway

The API Gateway serves as the single entry point for all client requests, providing routing, authentication, rate limiting, circuit breaking, and service discovery.

## Features

- **Service Discovery**: Automatic service registration and health checking
- **Request Routing**: Dynamic routing based on path and method
- **Authentication Proxy**: JWT authentication and role-based access control
- **Rate Limiting**: Configurable rate limiting per route
- **Circuit Breaker**: Fault tolerance with automatic circuit breaking
- **Request/Response Transformation**: Header transformation and data sanitization
- **Health Monitoring**: Real-time service health status
- **Metrics & Monitoring**: Built-in metrics and monitoring endpoints

## Architecture

```
Client → API Gateway → Auth Service
                   → Core API
                   → Media Service
```

### Components

1. **Service Discovery**: Manages service registration and health checks
2. **Proxy Engine**: Handles request forwarding to downstream services
3. **Circuit Breaker**: Implements circuit breaker pattern for fault tolerance
4. **Rate Limiter**: Enforces rate limits per client/route
5. **Auth Proxy**: Handles authentication and authorization
6. **Transformer**: Transforms requests and responses
7. **Route Configuration**: Defines routing rules and policies

## Configuration

### Environment Variables

```env
GATEWAY_PORT=3000
AUTH_SERVICE_URL=http://localhost:3001
CORE_API_URL=http://localhost:3002
MEDIA_SERVICE_URL=http://localhost:3003
JWT_SECRET=your-secret-key
CORS_ORIGIN=*
```

### Service Configuration

Services are configured in `src/config/routes.config.ts`:

```typescript
export const services: Service[] = [
  {
    name: 'auth-service',
    url: 'http://localhost:3001',
    healthCheckUrl: 'http://localhost:3001/health',
    version: '1.0.0',
    enabled: true,
    weight: 1,
    timeout: 5000,
    retryAttempts: 3,
    tags: ['auth', 'security']
  },
  // ... more services
];
```

### Route Configuration

Routes are defined in `src/config/routes.config.ts`:
Each route uses its service's timeout by default; set an optional route-level `timeout` in milliseconds when an endpoint needs a different limit. `POST /auth/register` uses a 30-second timeout because it waits for verification-code delivery.

```typescript
export const routes: Route[] = [
  {
    path: '/auth/login',
    method: 'POST',
    targetService: 'auth-service',
    targetPath: '/auth/login',
    authenticated: false,
    rateLimit: {
      windowMs: 60000,
      maxRequests: 10
    }
  },
  // ... more routes
];
```

## Endpoints

### Gateway Management

- `GET /health` - Gateway health check
- `GET /status/services` - All services status
- `GET /status/circuit-breaker` - Circuit breaker status
- `POST /status/circuit-breaker/reset` - Reset circuit breakers
- `GET /status/rate-limit` - Rate limiting statistics
- `GET /metrics` - Gateway metrics
- `GET /routes` - All configured routes

### Proxied Endpoints

All other requests are proxied to downstream services based on route configuration:

- `POST /auth/login` → Auth Service
- `GET /api/v1/projects` → Core API
- `POST /media/upload` → Media Service

## Features

### Service Discovery

Automatic service registration and health checking:

```typescript
// Register a service
serviceDiscovery.registerService({
  name: 'my-service',
  url: 'http://localhost:8080',
  healthCheckUrl: 'http://localhost:8080/health',
  // ... other config
});

// Get service health
const health = await serviceDiscovery.checkServiceHealth(service);
```

### Circuit Breaker

Prevents cascading failures by stopping requests to failing services:

```typescript
// Execute with circuit breaker
const result = await circuitBreaker.execute(
  'service-name',
  () => makeRequest(),
  () => fallbackResponse()
);

// Get circuit breaker state
const state = circuitBreaker.getState('service-name');
```

### Rate Limiting

Enforces rate limits per client:

```typescript
// Check rate limit
const info = rateLimiter.checkLimit('user-id', 100, 60000);

// Check if rate limited
const isLimited = rateLimiter.isRateLimited('user-id', 100, 60000);
```

### Authentication Proxy

Handles JWT authentication and forwards user context:

```typescript
// Require authentication
app.use(authProxyMiddleware.authenticate());

// Require specific role
app.use(authProxyMiddleware.requireRole('admin'));

// Optional authentication
app.use(authProxyMiddleware.optionalAuth());
```

## Development

### Install Dependencies

```bash
cd api-gateway
npm install
```

### Run Tests

```bash
npm run test:gateway
```

### Start Gateway

```bash
npm run dev
```

The gateway will start on port 3000 by default.

## Monitoring

### Health Checks

Gateway automatically performs health checks on all registered services every 30 seconds. Services that fail 3 consecutive health checks are automatically disabled.

### Metrics

Access metrics at `/metrics`:

```json
{
  "gateway": {
    "uptime": 123.45,
    "timestamp": "2024-01-01T00:00:00.000Z",
    "version": "1.0.0"
  },
  "services": {
    "total": 3,
    "healthy": 2,
    "unhealthy": 1,
    "averageResponseTime": 150
  },
  "circuitBreakers": {
    "total": 3,
    "open": 1,
    "closed": 2
  },
  "rateLimiting": {
    "totalKeys": 100,
    "totalRequests": 1000,
    "highUsageKeys": 5
  }
}
```

## Security

### Authentication

- JWT tokens are verified using the shared secret
- User context is forwarded to downstream services via headers
- Role-based access control is enforced

### Rate Limiting

- Default: 100 requests per minute per IP
- Auth endpoints: 5-10 requests per minute
- Configurable per route

### Circuit Breaker

- Opens after 5 consecutive failures
- Reopens after 60 seconds (configurable)
- Prevents cascading failures

## Error Handling

The gateway provides consistent error responses:

```json
{
  "error": "ERROR_CODE",
  "message": "Error description",
  "requestId": "req_1234567890_abc123"
}
```

Common error codes:
- `NOT_FOUND` - Route not found
- `SERVICE_UNAVAILABLE` - Downstream service unavailable
- `TOO_MANY_REQUESTS` - Rate limit exceeded
- `UNAUTHORIZED` - Authentication required
- `FORBIDDEN` - Insufficient permissions
- `PROXY_ERROR` - Proxy request failed

## Deployment

### Docker

```bash
docker build -t api-gateway .
docker run -p 3000:3000 api-gateway
```

### Docker Compose

```yaml
services:
  api-gateway:
    build: ./api-gateway
    ports:
      - "3000:3000"
    environment:
      - AUTH_SERVICE_URL=http://auth-service:3001
      - CORE_API_URL=http://core-api:3002
      - MEDIA_SERVICE_URL=http://media-service:3003
      - JWT_SECRET=${JWT_SECRET}
```

## Troubleshooting

### Service Not Available

If a service shows as unavailable:

1. Check service health: `GET /status/services`
2. Verify service URL in configuration
3. Check service logs
4. Manually reset circuit breaker: `POST /status/circuit-breaker/reset`

### Rate Limit Issues

If rate limiting is too aggressive:

1. Check rate limit stats: `GET /status/rate-limit`
2. Adjust rate limits in route configuration
3. Consider using authenticated rate limiting (by user ID)

### Circuit Breaker Issues

If circuit breaker is too sensitive:

1. Check circuit breaker status: `GET /status/circuit-breaker`
2. Adjust failure threshold in configuration
3. Manually reset: `POST /status/circuit-breaker/reset`

## Performance

The gateway is designed for high performance:

- Asynchronous request handling
- Connection pooling
- Efficient routing with hash maps
- Minimal overhead (typically <5ms per request)

## Future Enhancements

- [ ] WebSocket support
- [ ] Request/response caching
- [ ] Load balancing strategies
- [ ] Service mesh integration
- [ ] API versioning
- [ ] Request/response logging
- [ ] Custom middleware support
- [ ] GraphQL support
