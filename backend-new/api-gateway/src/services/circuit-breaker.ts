import { CircuitBreakerState } from '../types/gateway.types';

class CircuitBreaker {
  private circuitBreakers: Map<string, CircuitBreakerState>;
  private defaultThreshold: number;
  private defaultTimeout: number;

  constructor(threshold: number = 10, timeout: number = 60000) {
    this.circuitBreakers = new Map();
    this.defaultThreshold = threshold;
    this.defaultTimeout = timeout;
  }

  getCircuitBreaker(service: string): CircuitBreakerState {
    if (!this.circuitBreakers.has(service)) {
      this.circuitBreakers.set(service, {
        service,
        state: 'closed',
        failureCount: 0,
        lastFailureTime: new Date(),
        lastSuccessTime: new Date(),
        threshold: this.defaultThreshold,
        timeout: this.defaultTimeout
      });
    }
    return this.circuitBreakers.get(service)!;
  }

  recordSuccess(service: string): void {
    const breaker = this.getCircuitBreaker(service);
    breaker.failureCount = 0;
    breaker.lastSuccessTime = new Date();

    if (breaker.state === 'half-open') {
      breaker.state = 'closed';
      console.log(`✅ Circuit breaker for ${service} reset to closed`);
    }
  }

  recordFailure(service: string): void {
    const breaker = this.getCircuitBreaker(service);
    breaker.failureCount++;
    breaker.lastFailureTime = new Date();

    if (breaker.failureCount >= breaker.threshold) {
      breaker.state = 'open';
      console.log(`⚠️ Circuit breaker for ${service} opened after ${breaker.failureCount} failures`);
    }
  }

  canExecute(service: string): boolean {
    const breaker = this.getCircuitBreaker(service);

    if (breaker.state === 'closed') {
      return true;
    }

    if (breaker.state === 'open') {
      const timeSinceFailure = Date.now() - breaker.lastFailureTime.getTime();
      if (timeSinceFailure > breaker.timeout) {
        breaker.state = 'half-open';
        console.log(`🔄 Circuit breaker for ${service} moved to half-open`);
        return true;
      }
      return false;
    }

    if (breaker.state === 'half-open') {
      return true;
    }

    return false;
  }

  getState(service: string): CircuitBreakerState {
    return this.getCircuitBreaker(service);
  }

  getAllStates(): CircuitBreakerState[] {
    return Array.from(this.circuitBreakers.values());
  }

  reset(service: string): void {
    const breaker = this.getCircuitBreaker(service);
    breaker.state = 'closed';
    breaker.failureCount = 0;
    breaker.lastFailureTime = new Date();
    breaker.lastSuccessTime = new Date();
    console.log(`🔄 Circuit breaker for ${service} manually reset`);
  }

  resetAll(): void {
    for (const [service] of this.circuitBreakers) {
      this.reset(service);
    }
  }

  async execute<T>(
    service: string,
    operation: () => Promise<T>,
    fallback?: () => Promise<T>
  ): Promise<T> {
    if (!this.canExecute(service)) {
      if (fallback) {
        console.log(`🔄 Using fallback for ${service} (circuit breaker open)`);
        return fallback();
      }
      throw new Error(`Circuit breaker for ${service} is open`);
    }

    try {
      const result = await operation();
      this.recordSuccess(service);
      return result;
    } catch (error) {
      this.recordFailure(service);
      if (fallback) {
        console.log(`🔄 Using fallback for ${service} after failure`);
        return fallback();
      }
      throw error;
    }
  }

  configure(service: string, threshold: number, timeout: number): void {
    const breaker = this.getCircuitBreaker(service);
    breaker.threshold = threshold;
    breaker.timeout = timeout;
    console.log(`⚙️ Circuit breaker for ${service} configured: threshold=${threshold}, timeout=${timeout}`);
  }
}

export default new CircuitBreaker();
