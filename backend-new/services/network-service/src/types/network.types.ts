export interface NetworkProfile {
  id: string;
  email?: string;
  username?: string;
  name?: string;
  role?: string;
  type?: string;
  avatar_url?: string;
  bio?: string;
  created_at?: string;
  followersCount?: number;
  followingCount?: number;
}

export interface FollowUserData {
  userId: string;
}

export interface NetworkStats {
  followers: number;
  following: number;
  suggestions: number;
}
