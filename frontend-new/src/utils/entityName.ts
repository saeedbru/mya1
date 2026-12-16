import { useState, useEffect, useCallback } from 'react';
import { apiClient } from '@/utils/api';
import { getUserDisplayName } from '@/utils/userDisplayName';

const cache = new Map<string, string>();

export function getEntityNameCacheKey(entityType: string, entityId: string): string {
  return `${entityType}:${entityId}`;
}

export async function fetchEntityName(entityType: string, entityId: string): Promise<string> {
  const key = getEntityNameCacheKey(entityType, entityId);
  if (cache.has(key)) {
    return cache.get(key) as string;
  }

  try {
    let name = '';
    if (entityType === 'project') {
      const response = await apiClient.get(`/api/v1/projects/${entityId}`);
      name = response.data?.projectname || response.data?.title || response.data?.name || '';
    } else if (entityType === 'activity') {
      const response = await apiClient.get(`/api/v1/activities/${entityId}`);
      name = response.data?.title || response.data?.name || '';
    } else if (entityType === 'resource') {
      const response = await apiClient.get(`/api/v1/resources/${entityId}`);
      name = response.data?.title || response.data?.name || response.data?.servicename || '';
    } else if (entityType === 'user') {
      const response = await apiClient.get(`/api/v1/users/${entityId}`);
      name = getUserDisplayName(response.data, '');
    }

    if (name) {
      cache.set(key, name);
    }

    return name;
  } catch {
    return '';
  }
}

export function useEntityName(entityType?: string, entityId?: string, skip = false): string {
  const [name, setName] = useState(() => {
    if (!entityType || !entityId) return '';
    const key = getEntityNameCacheKey(entityType, entityId);
    return cache.get(key) || '';
  });

  const load = useCallback(async () => {
    if (skip || !entityType || !entityId) return;
    const key = getEntityNameCacheKey(entityType, entityId);
    if (cache.has(key)) {
      setName(cache.get(key) as string);
      return;
    }
    const fetched = await fetchEntityName(entityType, entityId);
    setName(fetched);
  }, [entityType, entityId, skip]);

  useEffect(() => {
    load();
  }, [load]);

  return name;
}

export default useEntityName;
