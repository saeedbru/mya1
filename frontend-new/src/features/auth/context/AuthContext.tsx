import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import authService, { LoginResponse } from '../services/auth.service';
import { getValidToken, normalizeAvatarUrl, clearAuth } from '../../../utils/api';
import { useUserStore } from '../../users/store/user.store';
import { useMessagingStore } from '../../messaging/store/messaging.store';
import websocketService from '../../messaging/services/websocket.service';
import { useInboxStore } from '../../inbox/store/inbox.store';
import { usePostStore } from '../../posts/store/post.store';
import { useHomeStore } from '../../home/store/home.store';
import { useProjectStore } from '../../projects/store/project.store';
import { useActivityStore } from '../../activities/store/activity.store';
import { useResourceStore } from '../../resources/store/resource.store';
import { useSearchStore } from '../../search/store/search.store';
import { useNetworkStore } from '../../network/store/network.store';

const getErrorMessage = (error: any, fallback = 'An error occurred'): string => {
  const data = error?.response?.data;
  if (data?.message) return String(data.message);
  if (data?.error && typeof data.error === 'string') return String(data.error);
  if (error?.message) return String(error.message);
  return fallback;
};

const PUBLIC_AUTH_PATHS = new Set([
  '/',
  '/login',
  '/register',
  '/verify-otp',
  '/forgot-password',
  '/help',
  '/privacy',
  '/terms',
  '/cookies',
  '/documentation',
  '/unauthorized',
]);

const isPublicAuthPath = (pathname: string) =>
  PUBLIC_AUTH_PATHS.has(pathname) ||
  pathname.startsWith('/terms/') ||
  pathname === '/marketplace';

interface User {
  id: string;
  email: string;
  role: string;
  username?: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  type?: 'individual' | 'legal';
  companyName?: string;
  avatar?: string;
  avatarThumb?: string;
  following?: string[];
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isGuest: boolean;
  isLoading: boolean;
  login: (email: string, password: string, rememberMe?: boolean, captchaId?: string, captchaCode?: string) => Promise<void>;
  loginWithTokens: (data: any) => Promise<void>;
  register: (data: RegisterData) => Promise<LoginResponse>;
  logout: () => void;
  loginAsGuest: () => void;
  refreshToken: () => Promise<void>;
  setUser: (user: User | null) => void;
  forgotPassword: (email: string, phone?: string) => Promise<void>;
  resetPassword: (token: string, password: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updateProfile: (data: any) => Promise<void>;
  updateSettings: (data: any) => Promise<void>;
  getUsers: (filters?: any) => Promise<any>;
  searchUsers: (query: string) => Promise<any>;
  getUserById: (id: string) => Promise<any>;
  updateUser: (id: string, data: any) => Promise<any>;
  deleteUser: (id: string) => Promise<void>;
  updateUserRole: (id: string, role: string) => Promise<any>;
  followUser: (id: string) => Promise<void>;
  unfollowUser: (id: string) => Promise<void>;
  getFollowers: (id: string) => Promise<any>;
  getFollowing: (id: string) => Promise<any>;
  getInbox: (userId?: string) => Promise<any>;
  updateInboxMessage: (userId: string, messageId: string, data: any) => Promise<any>;
  addInboxMessage: (userId: string, data: any) => Promise<any>;
}

interface RegisterData {
  email?: string;
  phone?: string;
  password: string;
  confirmPassword?: string;
  type: 'individual' | 'legal';
  firstName?: string;
  lastName?: string;
  companyName?: string;
  role?: string;
  username?: string;
  name?: string;
  agreeToTerms?: boolean;
  captchaId?: string;
  captchaCode?: string;
  locale?: 'fa' | 'en';
  detectedLocale?: 'fa' | 'en';
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapUser(raw: any): User {
  if (!raw) {
    return { id: '', email: '', role: 'user' };
  }

  const nameParts = String(raw.name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return {
    id: raw.id,
    email: raw.email,
    role: raw.role || 'user',
    username: raw.username,
    name: raw.name,
    firstName: raw.firstName || nameParts[0],
    lastName: raw.lastName || nameParts.slice(1).join(' ') || undefined,
    displayName: raw.displayName || raw.display_name,
    type: raw.type,
    companyName: raw.companyName || raw.name,
    avatar: normalizeAvatarUrl(raw.avatar || raw.avatar_url || raw.avatarThumb, raw.id),
    avatarThumb: normalizeAvatarUrl(raw.avatarThumb || raw.avatar || raw.avatar_url, raw.id),
  };
}

// eslint-disable-next-line react-refresh/only-export-components -- hook colocation with provider is intentional
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('access_token');
      const storedUser = localStorage.getItem('user');
      let parsedStoredUser: User | null = null;

      if (storedToken && storedUser) {
        try {
          parsedStoredUser = JSON.parse(storedUser);
          setToken(storedToken);
          setUser(parsedStoredUser);
        } catch {
          localStorage.removeItem('user');
        }
      } else if (storedToken && !storedUser) {
        setToken(storedToken);
      }

      if (storedToken && !getValidToken()) {
        try {
          const storedRefresh = localStorage.getItem('refresh_token');
          if (storedRefresh) {
            const data = await authService.refreshToken({ refresh_token: storedRefresh });
            const accessToken = data.access_token;
            if (!accessToken) {
              throw new Error('Token refresh response was missing an access token');
            }
            setToken(accessToken);
            localStorage.setItem('access_token', accessToken);
            if (data.refresh_token) {
              localStorage.setItem('refresh_token', data.refresh_token);
            }
            try {
              const currentUser = await authService.getCurrentUser();
              const nextUser = mapUser(currentUser);
              setUser(nextUser);
              localStorage.setItem('user', JSON.stringify(nextUser));
            } catch {
              localStorage.removeItem('access_token');
              localStorage.removeItem('refresh_token');
              localStorage.removeItem('user');
              setUser(null);
              setToken(null);
            }
          } else {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            localStorage.removeItem('user');
            setUser(null);
            setToken(null);
          }
        } catch (e: any) {
          const status = e?.response?.status || e?.status;
          if (status === 401 || status === 403) {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            localStorage.removeItem('user');
            setUser(null);
            setToken(null);
            if (!isPublicAuthPath(location.pathname)) {
              navigate('/login');
            }
          }
        }
      } else if (storedToken && parsedStoredUser && !parsedStoredUser.avatar && !parsedStoredUser.avatarThumb) {
        try {
          const currentUser = await authService.getCurrentUser();
          const nextUser = mapUser(currentUser);
          setUser(nextUser);
          localStorage.setItem('user', JSON.stringify(nextUser));
        } catch {
          // Keep the stored session usable if profile hydration fails.
        }
      }

      setIsLoading(false);
    };

    initAuth();
  }, [navigate, location.pathname]);

  useEffect(() => {
    const handleAuthCleared = () => {
      setUser(null);
      setToken(null);
      setIsGuest(false);
      setIsLoading(false);
      useUserStore.getState().clearUser();
      useMessagingStore.getState().clearMessages();
      websocketService.disconnect();
      useInboxStore.getState().clearInbox();
      usePostStore.getState().clearPosts();
      useHomeStore.getState().clearHome();
      useProjectStore.getState().clearProjects();
      useActivityStore.getState().clearActivities();
      useResourceStore.getState().clearResources();
      useSearchStore.getState().clearSearch();
      useNetworkStore.getState().clearNetwork();
      if (!isPublicAuthPath(location.pathname)) {
        navigate('/login');
      }
    };
    window.addEventListener('auth:cleared', handleAuthCleared);
    return () => window.removeEventListener('auth:cleared', handleAuthCleared);
  }, [navigate, location.pathname]);

  useEffect(() => {
    if (!token) return;

    const REFRESH_INTERVAL = 5 * 60 * 1000;

    const intervalId = setInterval(async () => {
      const storedRefresh = localStorage.getItem('refresh_token');
      if (!storedRefresh) return;

      try {
        const data = await authService.refreshToken({ refresh_token: storedRefresh });
        const accessToken = data.access_token;
        if (!accessToken) return;

        setToken(accessToken);
        localStorage.setItem('access_token', accessToken);
        if (data.refresh_token) {
          localStorage.setItem('refresh_token', data.refresh_token);
        }
      } catch (e: any) {
        const status = e?.response?.status || e?.status;
        if (status === 401 || status === 403) {
          clearAuth();
        }
      }
    }, REFRESH_INTERVAL);

    return () => clearInterval(intervalId);
  }, [token]);

  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.visibilityState !== 'visible') return;

      // Preserve guest state - do not clear guest session on visibility change
      if (isGuest) return;

      const storedToken = localStorage.getItem('access_token');
      if (storedToken && getValidToken()) return;

      const storedRefresh = localStorage.getItem('refresh_token');
      if (!storedRefresh) {
        clearAuth();
        return;
      }

      try {
        const data = await authService.refreshToken({ refresh_token: storedRefresh });
        const accessToken = data.access_token;
        if (!accessToken) {
          clearAuth();
          return;
        }
        setToken(accessToken);
        localStorage.setItem('access_token', accessToken);
        if (data.refresh_token) {
          localStorage.setItem('refresh_token', data.refresh_token);
        }
        try {
          const currentUser = await authService.getCurrentUser();
          const nextUser = mapUser(currentUser);
          setUser(nextUser);
          localStorage.setItem('user', JSON.stringify(nextUser));
        } catch {
          clearAuth();
        }
      } catch (e: any) {
        const status = e?.response?.status || e?.status;
        if (status === 401 || status === 403) {
          clearAuth();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isGuest]);

  const loginAsGuest = () => {
    setIsGuest(true);
    setUser(null);
    setToken(null);
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    localStorage.removeItem('user-storage');
    localStorage.removeItem('messaging-storage');
    localStorage.removeItem('auth-storage');
    localStorage.removeItem('inbox-storage');
    localStorage.removeItem('post-storage');
    localStorage.removeItem('home-storage');
    localStorage.removeItem('project-storage');
    localStorage.removeItem('activity-storage');
    localStorage.removeItem('resource-storage');
    localStorage.removeItem('search-storage');
    useUserStore.getState().clearUser();
    useMessagingStore.getState().clearMessages();
    websocketService.disconnect();
    useInboxStore.getState().clearInbox();
    usePostStore.getState().clearPosts();
    useHomeStore.getState().clearHome();
    useProjectStore.getState().clearProjects();
    useActivityStore.getState().clearActivities();
    useResourceStore.getState().clearResources();
    useSearchStore.getState().clearSearch();
    useNetworkStore.getState().clearNetwork();
    navigate('/feed');
  };

  const persistSession = (accessToken: string, refreshToken: string, nextUser: User) => {
    setToken(accessToken);
    setUser(nextUser);
    localStorage.setItem('access_token', accessToken);
    localStorage.setItem('refresh_token', refreshToken);
    localStorage.setItem('user', JSON.stringify(nextUser));
  };

  const establishSessionFromAuthData = (data: any): void => {
    const accessToken = data.access_token || data.token || data.accessToken;
    const refresh = data.refresh_token || data.refreshToken || accessToken || '';

    if (!accessToken) {
      throw new Error('Authentication response was missing tokens');
    }

    if (!data.user?.id && !data.user?.email) {
      throw new Error('Authentication response was missing user data');
    }

    const nextUser = mapUser(data.user);
    persistSession(accessToken, refresh, nextUser);
    if (data.forcePasswordReset) {
      localStorage.setItem('forcePasswordReset', '1');
      navigate('/change-password');
    } else {
      localStorage.removeItem('forcePasswordReset');
      navigate('/feed');
    }
  };

  const login = async (identifier: string, password: string, rememberMe?: boolean, captchaId?: string, captchaCode?: string) => {
    try {
      const normalizedIdentifier = identifier.trim();
      const isEmail = normalizedIdentifier.includes('@');
      const data = await authService.login({ 
        email: isEmail ? normalizedIdentifier : '', 
        phone: isEmail ? undefined : normalizedIdentifier,
        password, 
        rememberMe, 
        captchaId, 
        captchaCode 
      });

      if ((data as any)?.requiresMFA) {
        throw new Error((data as any).message || 'MFA token required');
      }

      establishSessionFromAuthData(data);
    } catch (error) {
      console.error('LoginRounded error:', error);
      if (error instanceof Error && error.message) {
        throw error;
      }
      throw new Error(getErrorMessage(error, 'Login failed'));
    }
  };

  const loginWithTokens = async (data: any) => {
    try {
      establishSessionFromAuthData(data);
    } catch (error) {
      if (error instanceof Error && error.message) {
        throw error;
      }
      throw new Error(getErrorMessage(error, 'Login failed'));
    }
  };

  const register = async (data: RegisterData) => {
    try {
      // Registration must leave the user on this page so they can verify the
      // OTP before signing in.
      return await authService.register(data);
    } catch (error) {
      console.error('Registration error:', error);
      throw new Error(getErrorMessage(error, 'Registration failed'));
    }
  };

  const logout = () => {
    void authService.logout();
    setUser(null);
    setToken(null);
    setIsGuest(false);
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    localStorage.removeItem('user-storage');
    localStorage.removeItem('messaging-storage');
    localStorage.removeItem('auth-storage');
    localStorage.removeItem('inbox-storage');
    localStorage.removeItem('post-storage');
    localStorage.removeItem('home-storage');
    localStorage.removeItem('project-storage');
    localStorage.removeItem('activity-storage');
    localStorage.removeItem('resource-storage');
    localStorage.removeItem('search-storage');
    useUserStore.getState().clearUser();
    useMessagingStore.getState().clearMessages();
    websocketService.disconnect();
    useInboxStore.getState().clearInbox();
    usePostStore.getState().clearPosts();
    useHomeStore.getState().clearHome();
    useProjectStore.getState().clearProjects();
    useActivityStore.getState().clearActivities();
    useResourceStore.getState().clearResources();
    useSearchStore.getState().clearSearch();
    useNetworkStore.getState().clearNetwork();
    if (!isPublicAuthPath(location.pathname)) {
      navigate('/login');
    }
  };

  const refreshToken = async () => {
    try {
      const storedRefresh = localStorage.getItem('refresh_token');
      if (!storedRefresh) {
        throw new Error('No refresh token available');
      }

      const data = await authService.refreshToken({ refresh_token: storedRefresh });
      const accessToken = data.access_token;
      if (!accessToken) {
        throw new Error('Token refresh response was missing an access token');
      }

      setToken(accessToken);
      localStorage.setItem('access_token', accessToken);
      if (data.refresh_token) {
        localStorage.setItem('refresh_token', data.refresh_token);
      }
    } catch (error) {
      console.error('Token refresh error:', error);
      logout();
      throw error;
    }
  };

  const forgotPassword = async (email: string, phone?: string) => {
    try {
      await authService.forgotPassword(email, undefined, undefined, phone);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to send reset email'));
    }
  };

  const resetPassword = async (token: string, password: string) => {
    try {
      await authService.resetPassword(token, password);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to reset password'));
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    try {
      await authService.changePassword(currentPassword, newPassword);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to change password'));
    }
  };

  const updateProfile = async (data: any) => {
    try {
      await authService.updateProfile(data);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to update profile'));
    }
  };

  const updateSettings = async (data: any) => {
    try {
      await authService.updateSettings(data);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to update settings'));
    }
  };

  const getUsers = async (filters?: any) => {
    try {
      return await authService.getUsers(filters);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to get users'));
    }
  };

  const searchUsers = async (query: string) => {
    try {
      return await authService.searchUsers(query);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to search users'));
    }
  };

  const getUserById = async (id: string) => {
    try {
      return await authService.getUserById(id);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to get user'));
    }
  };

  const updateUser = async (id: string, data: any) => {
    try {
      return await authService.updateUser(id, data);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to update user'));
    }
  };

  const deleteUser = async (id: string) => {
    try {
      await authService.deleteUser(id);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to delete user'));
    }
  };

  const updateUserRole = async (id: string, role: string) => {
    try {
      return await authService.updateUserRole(id, role);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to update user role'));
    }
  };

  const followUser = async (id: string) => {
    try {
      await authService.followUser(id);
      await useNetworkStore.getState().fetchNetworkData(user?.id);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to follow user'));
    }
  };

  const unfollowUser = async (id: string) => {
    try {
      await authService.unfollowUser(id);
      await useNetworkStore.getState().fetchNetworkData(user?.id);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to unfollow user'));
    }
  };

  const getFollowers = async (id: string) => {
    try {
      return await authService.getFollowers(id);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to get followers'));
    }
  };

  const getFollowing = async (id: string) => {
    try {
      return await authService.getFollowing(id);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to get following'));
    }
  };

  const getInbox = async (userId?: string) => {
    try {
      return await authService.getInbox(userId);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to get inbox'));
    }
  };

  const updateInboxMessage = async (userId: string, messageId: string, data: any) => {
    try {
      return await authService.updateInboxMessage(userId, messageId, data);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to update inbox message'));
    }
  };

  const addInboxMessage = async (userId: string, data: any) => {
    try {
      return await authService.addInboxMessage(userId, data);
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Failed to add inbox message'));
    }
  };

  const value: AuthContextType = {
    user,
    token,
    isAuthenticated: !!user && !!token,
    isGuest,
    isLoading,
    login,
    loginWithTokens,
    register,
    logout,
    loginAsGuest,
    refreshToken,
    setUser,
    forgotPassword,
    resetPassword,
    changePassword,
    updateProfile,
    updateSettings,
    getUsers,
    searchUsers,
    getUserById,
    updateUser,
    deleteUser,
    updateUserRole,
    followUser,
    unfollowUser,
    getFollowers,
    getFollowing,
    getInbox,
    updateInboxMessage,
    addInboxMessage,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
