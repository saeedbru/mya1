export interface NetworkUser {
  id: string;
  email: string;
  username?: string;
  name?: string;
  role?: string;
  type?: string;
  avatar_url?: string;
  avatar?: string;
  bio?: string;
  created_at?: string;
  followersCount?: number;
  followingCount?: number;
}

export interface NetworkState {
  following: NetworkUser[];
  followers: NetworkUser[];
  suggestions: NetworkUser[];
  ownerId: string | null;
  loading: boolean;
  error: string | null;
  setFollowing: (users: NetworkUser[]) => void;
  setFollowers: (users: NetworkUser[]) => void;
  setSuggestions: (users: NetworkUser[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearNetwork: () => void;
  followUser: (userId: string) => Promise<void>;
  unfollowUser: (userId: string) => Promise<void>;
  fetchNetworkData: (userId?: string) => Promise<void>;
}
