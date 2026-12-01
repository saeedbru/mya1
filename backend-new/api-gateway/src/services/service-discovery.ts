import { Service, ServiceHealth } from '../types/gateway.types';

class ServiceDiscovery {
  private services: Map<string, Service>;
  private healthStatus: Map<string, ServiceHealth>;
  private healthCheckInterval: NodeJS.Timeout | null;

  constructor() {
    this.services = new Map();
    this.healthStatus = new Map();
    this.healthCheckInterval = null;
  }

  registerService(service: Service): void {
    this.services.set(service.name, service);
    console.log(`✅ Service registered: ${service.name} at ${service.url}`);
  }

  unregisterService(serviceName: string): void {
    this.services.delete(serviceName);
    this.healthStatus.delete(serviceName);
    console.log(`❌ Service unregistered: ${serviceName}`);
  }

  getService(serviceName: string): Service | null {
    return this.services.get(serviceName) || null;
  }

  getAllServices(): Service[] {
    return Array.from(this.services.values());
  }

  getHealthyServices(): Service[] {
    return Array.from(this.services.values()).filter(service => {
      const health = this.healthStatus.get(service.name);
      return health?.status === 'healthy' && service.enabled;
    });
  }

  getServiceHealth(serviceName: string): ServiceHealth | null {
    return this.healthStatus.get(serviceName) || null;
  }

  getAllHealthStatus(): ServiceHealth[] {
    return Array.from(this.healthStatus.values());
  }

  async checkServiceHealth(service: Service): Promise<ServiceHealth> {
    const startTime = Date.now();
    let status: 'healthy' | 'unhealthy' | 'degraded' = 'healthy';
    let errorCount = 0;

    try {
      const controller = new AbortController();
      const timeoutMs = service.timeout || 5000;
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const response = await fetch(service.healthCheckUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'User-Agent': 'API-Gateway-Health-Check'
        }
      });

      clearTimeout(timeoutId);

      const responseTime = Date.now() - startTime;

      if (response.ok) {
        status = responseTime > 2000 ? 'degraded' : 'healthy';
      } else {
        status = 'unhealthy';
        errorCount = 1;
      }

      // Update or create health status
      const existingHealth = this.healthStatus.get(service.name);
      const consecutiveFailures = status === 'unhealthy' 
        ? (existingHealth?.consecutiveFailures || 0) + 1
        : 0;

      const health: ServiceHealth = {
        serviceName: service.name,
        status,
        lastCheck: new Date(),
        responseTime,
        errorCount,
        consecutiveFailures
      };

      this.healthStatus.set(service.name, health);

      // Don't disable services automatically - let them recover
      // Commented out automatic disabling to prevent 503 errors during startup
      // if (consecutiveFailures >= 5) {
      //   service.enabled = false;
      //   console.log(`⚠️ Service ${service.name} disabled due to health check failures`);
      // }

      return health;
    } catch (error) {
      const responseTime = Date.now() - startTime;
      const existingHealth = this.healthStatus.get(service.name);
      const consecutiveFailures = (existingHealth?.consecutiveFailures || 0) + 1;

      const health: ServiceHealth = {
        serviceName: service.name,
        status: 'unhealthy',
        lastCheck: new Date(),
        responseTime,
        errorCount: 1,
        consecutiveFailures
      };

      this.healthStatus.set(service.name, health);

      // Don't disable services automatically - let them recover
      // Commented out automatic disabling to prevent 503 errors during startup
      // if (consecutiveFailures >= 5) {
      //   service.enabled = false;
      //   console.log(`⚠️ Service ${service.name} disabled due to health check failures`);
      // }

      return health;
    }
  }

  async checkAllServices(): Promise<void> {
    const services = this.getAllServices();
    const healthChecks = services.map(service => this.checkServiceHealth(service));
    await Promise.allSettled(healthChecks);
  }

  startHealthChecks(intervalMs: number = 30000): void {
    if (this.healthCheckInterval) {
      this.stopHealthChecks();
    }

    console.log(`🔍 Starting health checks every ${intervalMs}ms`);
    this.healthCheckInterval = setInterval(() => {
      this.checkAllServices();
    }, intervalMs);

    // Initial check
    this.checkAllServices();
  }

  stopHealthChecks(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
      console.log('⏹️ Health checks stopped');
    }
  }

  selectServiceByWeight(serviceName: string): Service | null {
    const service = this.getService(serviceName);
    if (!service || !service.enabled) {
      return null;
    }

    return service;
  }

  async healthCheckAll(): Promise<Map<string, ServiceHealth>> {
    await this.checkAllServices();
    return this.healthStatus;
  }
}

export default new ServiceDiscovery();
