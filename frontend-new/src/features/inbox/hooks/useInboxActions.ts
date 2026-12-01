import { useCallback } from 'react';
import inboxService from '../services/inbox.service';
import { useInboxStore } from '../store/inbox.store';
import { InboxItem } from '../types/inbox.types';

export const useInboxActions = () => {
  const {
    updateItem,
    removeItem,
    setError,
    setLoading,
  } = useInboxStore();

  const handleMarkAsRead = useCallback(
    async (item: InboxItem) => {
      const userId = getCurrentUserId();
      if (!userId) return;

      setLoading(true);
      try {
        await inboxService.markAsRead(userId, item.id);
        updateItem(item.id, {
          unread: false,
          read_by: [...(item.read_by || []), userId],
        });
      } catch (err: any) {
        setError(err.message || 'Failed to mark as read');
      } finally {
        setLoading(false);
      }
    },
    [setLoading, setError, updateItem]
  );

  const handleToggleRead = useCallback(
    async (item: InboxItem) => {
      const isRead = (item.read_by || []).length > 0;
      if (isRead) {
        updateItem(item.id, { read_by: [], unread: true });
      } else {
        await handleMarkAsRead(item);
      }
    },
    [handleMarkAsRead, updateItem]
  );

  const handleDelete = useCallback(
    async (item: InboxItem) => {
      const userId = getCurrentUserId();
      if (!userId) return;

      setLoading(true);
      try {
        await inboxService.deleteInboxItem(userId, item.id);
        removeItem(item.id);
      } catch (err: any) {
        setError(err.message || 'Failed to delete item');
      } finally {
        setLoading(false);
      }
    },
    [setLoading, setError, removeItem]
  );

  return {
    handleMarkAsRead,
    handleToggleRead,
    handleDelete,
  };
};

function getCurrentUserId(): string | null {
  try {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      return user?.id || null;
    }
  } catch {
    // ignore
  }
  return null;
}
