export type EventType =
  | 'entity.created'
  | 'entity.updated'
  | 'entity.deleted'
  | 'user.created'
  | 'user.followed'
  | 'comment.created'
  | 'inbox.item.created';

export interface Event {
  id: string;
  type: EventType;
  payload: Record<string, any>;
  createdAt: Date;
}
