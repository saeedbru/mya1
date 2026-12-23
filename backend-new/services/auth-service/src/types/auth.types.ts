export interface User {
  id: string;
  email?: string;
  username?: string;
  name?: string;
  role: string;
  type: 'individual' | 'legal';
  two_factor_enabled: boolean;
  email_verified: boolean;
  status: 'active' | 'suspended' | 'deleted';
  created_at: Date;
  updated_at: Date;
  phone?: string;
  bio?: string;
  address?: any;
  socials?: any;
  location?: any;
  avatar?: string;
  hide_email?: boolean;
  hide_phone?: boolean;
  hide_address?: boolean;
  hide_location?: boolean;
  education?: any[];
  courses?: any[];
  certifications?: any[];
  licenses?: any[];
  followers?: string[];
  following?: string[];
  bookmarks?: any[];
  org_id?: string;
  force_password_reset?: boolean;
  last_login?: Date;
  linkedUsers?: LinkedUser[];
}

export interface LinkedUser {
  id: string;
  name: string;
  email?: string;
  role: string;
  status: string;
  addedAt?: string;
  updatedAt?: string;
}

export interface LoginCredentials {
  /** Email, username, or phone */
  user?: string;
  email?: string;
  password: string;
  mfaToken?: string;
}

export interface RegisterData {
  email?: string;
  phone?: string;
  password: string;
  username?: string;
  name?: string;
  type?: 'individual' | 'legal';
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface RefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface MFASetupResponse {
  secret: string;
  qrCode: string;
  backupCodes: string[];
}

export interface PasswordResetRequest {
  email?: string;
}

export interface PasswordResetConfirm {
  token: string;
  password: string;
}

export interface EmailVerificationRequest {
  token: string;
}

export interface JWTPayload {
  userId: string;
  email?: string;
  username?: string;
  role: string;
  type: 'access' | 'refresh';
}

export interface ForgotPasswordRequest {
  email?: string;
  phone?: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateProfileRequest {
  bio?: string;
  address?: any;
  socials?: any;
  location?: any;
  name?: string;
  username?: string;
  email?: string;
  phone?: string;
  type?: 'individual' | 'legal';
  education?: any[];
  courses?: any[];
  certifications?: any[];
  licenses?: any[];
  avatar?: string;
}
