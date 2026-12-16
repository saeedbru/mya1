export interface User {
  id: string;
  email: string;
  role: string;
  username?: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  type?: 'individual' | 'legal';
  companyName?: string;
  avatar?: string;
  avatarThumb?: string;
  following?: string[];
  privacy?: {
    showEmail?: boolean;
    showPhone?: boolean;
    showLocation?: boolean;
    showOnlineStatus?: boolean;
  };
}

export interface LoginFormData {
  email: string;
  password: string;
  rememberMe?: boolean;
  captchaId?: string;
  captchaCode?: string;
}

export interface RegisterFormData {
  email?: string;
  phone?: string;
  password: string;
  confirmPassword: string;
  type: 'individual' | 'legal';
  firstName?: string;
  lastName?: string;
  companyName?: string;
  agreeToTerms?: boolean;
  captchaId?: string;
  captchaCode?: string;
}

export interface ForgotPasswordFormData {
  email?: string;
  phone?: string;
  captchaId?: string;
  captchaCode?: string;
}

export interface ResetPasswordFormData {
  token: string;
  password: string;
  confirmPassword: string;
}

export interface ChangePasswordFormData {
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface MFASetupData {
  secret: string;
  qrCode: string;
  backupCodes: string[];
}

export interface MFAVerifyData {
  token: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  user: User;
}

export interface AuthError {
  message: string;
  code?: string;
  details?: unknown;
}
