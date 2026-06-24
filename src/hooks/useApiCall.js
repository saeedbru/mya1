import { useCallback, useState } from 'react';
import { apiFetch } from '../utils/api';

/**
 * Custom hook for safe API calls with error handling
 * @param {Function} onError - Optional callback for error handling
 * @returns {Object} - { call, loading, error }
 */
export function useApiCall(onError) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const call = useCallback(async (endpoint, options = {}) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(endpoint, options);
      if (!res.ok) {
        const errorMsg = `API Error ${res.status}: ${res.statusText}`;
        setError(errorMsg);
        onError?.(errorMsg, res.status);
        throw new Error(errorMsg);
      }
      const data = await res.json();
      return data;
    } catch (err) {
      const errorMsg = err.message || 'Unknown API error';
      setError(errorMsg);
      onError?.(errorMsg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [onError]);

  return { call, loading, error };
}
