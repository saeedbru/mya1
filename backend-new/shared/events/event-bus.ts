import { Event, EventType } from './events';

type Handler = (event: Event) => void | Promise<void>;

class EventBus {
  private handlers: Map<EventType, Set<Handler>>;

  constructor() {
    this.handlers = new Map();
  }

  subscribe(eventType: EventType, handler: Handler): () => void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, new Set());
    }

    this.handlers.get(eventType)!.add(handler);

    return () => {
      this.handlers.get(eventType)?.delete(handler);
    };
  }

  async publish(event: Event): Promise<void> {
    const handlers = this.handlers.get(event.type) || new Set();

    const promises = Array.from(handlers).map(async (handler) => {
      try {
        await handler(event);
      } catch (error) {
        console.error('Event handler error:', error);
      }
    });

    await Promise.all(promises);
  }
}

export { EventBus };
export default new EventBus();
