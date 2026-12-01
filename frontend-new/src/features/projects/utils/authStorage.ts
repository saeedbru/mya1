export const getStoredAuthToken = (): string => {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('access_token') || localStorage.getItem('token') || '';
};

export const getStoredUser = (): any | null => {
  if (typeof window === 'undefined') return null;

  const userRaw = localStorage.getItem('user');
  if (!userRaw) return null;

  try {
    return JSON.parse(userRaw);
  } catch {
    return null;
  }
};
