export interface StoredUser {
  id?: string;
  userId?: string;
  user_id?: string;
  uuid?: string;
  sub?: string;
  email?: string;
  role?: string;
  name?: string;
  username?: string;
  avatar?: string;
  avatarThumb?: string;
  [key: string]: unknown;
}

export const getStoredAuthToken = (): string => {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('access_token') || localStorage.getItem('token') || '';
};

export const getStoredUser = (): StoredUser | null => {
  if (typeof window === 'undefined') return null;

  const userRaw = localStorage.getItem('user');
  if (!userRaw) return null;

  try {
    return JSON.parse(userRaw) as StoredUser;
  } catch {
    return null;
  }
};
