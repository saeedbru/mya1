import { useState, useEffect, useCallback } from 'react';
import userService from '@/features/users/services/user.service';
import { getUserDisplayName } from '@/utils/userDisplayName';
import type { UserDisplayFields } from '@/utils/userDisplayName';

export interface UserLink {
  name: string;
  id: string;
}

const cache = new Map<string, UserLink[]>();

export async function fetchAllUsers(): Promise<UserLink[]> {
  try {
    const users = await userService.getAllUsers();
    const list = Array.isArray(users) ? users : [];
    const links: UserLink[] = (list as Array<UserDisplayFields & { id?: string | number }>)
      .map((u) => ({
        name: getUserDisplayName({ ...u, id: undefined }, '').trim(),
        id: String(u.id || ''),
      }))
      .filter((u: UserLink) => Boolean(u.name) && Boolean(u.id));
    cache.set('all', links);
    return links;
  } catch {
    return cache.get('all') || [];
  }
}

export function useAllUsers(): UserLink[] {
  const [users, setUsers] = useState<UserLink[]>(() => cache.get('all') || []);

  const load = useCallback(async () => {
    if (cache.has('all')) {
      setUsers(cache.get('all') || []);
      return;
    }
    const fetched = await fetchAllUsers();
    setUsers(fetched);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return users;
}

export default useAllUsers;
