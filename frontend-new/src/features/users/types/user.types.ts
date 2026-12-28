export interface UserProfile {
  id: string;
  _id?: string;
  email: string;
  role: string;
  name?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  type?: 'individual' | 'legal';
  companyName?: string;
  phone?: string;
  address?: string;
  location?: { lat: number | null; lng: number | null } | null;
  city?: string;
  country?: string;
  postalCode?: string;
  bio?: string;
  avatar?: string;
  avatarThumb?: string;
  coverImageUrl?: string;
  dateOfBirth?: string;
  gender?: 'male' | 'female' | 'other' | 'prefer_not_to_say';
  website?: string;
  linkedIn?: string;
  twitter?: string;
  instagram?: string;
  facebook?: string;
  youtube?: string;
  github?: string;
  telegram?: string;
  links?: Array<{ id?: string; platform: string; url: string }>;
  socials?: Array<{ id?: string; platform: string; url: string; key?: string; name?: string; value?: string }>;
  isLegalRepresentative?: boolean;
  organizationId?: string;
  legalRepresentativeId?: string;
  displayName?: string;
  nationalId?: string;
  legalName?: string;
  registrationNumber?: string;
  taxId?: string;
  legal_name?: string;
  registration_number?: string;
  tax_id?: string;
  national_id?: string;
  display_name?: string;
  createdAt: string;
  updatedAt: string;
  workExperiences?: WorkExperience[];
  education?: Education[];
  courses?: Course[];
  certifications?: Certification[];
  licenses?: License[];
  privacy?: PrivacySettings;
}

export interface WorkExperience {
  id?: string;
  company: string;
  position: string;
  location?: string;
  startDate: string;
  endDate?: string;
  current: boolean;
  description?: string;
}

export interface Education {
  id?: string;
  degree: string;
  fieldOfStudy: string;
  institution: string;
  startDate: string;
  endDate?: string;
  current: boolean;
  description?: string;
  fileUrl?: string;
  fileName?: string;
  visibility?: 'public' | 'private' | 'restricted' | 'hidden';
}

export interface Course {
  id?: string;
  name: string;
  institution: string;
  completionDate: string;
  description?: string;
  fileUrl?: string;
  fileName?: string;
  visibility?: 'public' | 'private' | 'restricted' | 'hidden';
}

export interface Certification {
  id?: string;
  name: string;
  issuer: string;
  issueDate: string;
  expiryDate?: string;
  credentialId?: string;
  credentialUrl?: string;
  description?: string;
  fileUrl?: string;
  fileName?: string;
  visibility?: 'public' | 'private' | 'restricted' | 'hidden';
}

export interface License {
  id?: string;
  name: string;
  issuer: string;
  issueDate: string;
  expiryDate?: string;
  credentialId?: string;
  credentialUrl?: string;
  description?: string;
  fileUrl?: string;
  fileName?: string;
  visibility?: 'public' | 'private' | 'restricted' | 'hidden';
}

export interface UserSettings {
  userId: string;
  language: string;
  timezone: string;
  dateFormat: string;
  timeFormat: '12h' | '24h';
  theme: 'light' | 'dark' | 'auto';
  notifications: NotificationPreferences;
  privacy: PrivacySettings;
  security: SecuritySettings;
}

export interface NotificationPreferences {
  email: {
    projectUpdates: boolean;
    activityReminders: boolean;
    mentions: boolean;
    comments: boolean;
    systemAlerts: boolean;
  };
  push: {
    projectUpdates: boolean;
    activityReminders: boolean;
    mentions: boolean;
    comments: boolean;
    systemAlerts: boolean;
  };
  inApp: {
    projectUpdates: boolean;
    activityReminders: boolean;
    mentions: boolean;
    comments: boolean;
    systemAlerts: boolean;
  };
}

export interface PrivacySettings {
  profileVisibility: 'public' | 'private' | 'contacts_only';
  showEmail: boolean;
  showPhone: boolean;
  showLocation: boolean;
  allowMessages: 'everyone' | 'contacts' | 'none';
  showOnlineStatus: boolean;
}

export interface SecuritySettings {
  twoFactorEnabled: boolean;
  loginNotifications: boolean;
  sessionTimeout: number;
  activeSessions: SessionInfo[];
}

export interface SessionInfo {
  id: string;
  device: string;
  browser: string;
  ip: string;
  location: string;
  lastActive: string;
  createdAt: string;
}

export interface UpdateProfileData {
  firstName?: string;
  lastName?: string;
  companyName?: string;
  phone?: string;
  email?: string;
  username?: string;
  address?: string;
  location?: { lat: number | null; lng: number | null } | null;
  city?: string;
  country?: string;
  postalCode?: string;
  bio?: string;
  dateOfBirth?: string;
  gender?: 'male' | 'female' | 'other' | 'prefer_not_to_say';
  website?: string;
  linkedIn?: string;
  twitter?: string;
  instagram?: string;
  facebook?: string;
  youtube?: string;
  github?: string;
  telegram?: string;
  links?: Array<{ id?: string; platform: string; url: string }>;
  socialLinks?: Array<{ id?: string; platform: string; url: string }>;
  socials?: Array<{ platform: string; url: string }>;
  type?: 'individual' | 'legal';
  legalName?: string;
  registrationNumber?: string;
  taxId?: string;
  nationalId?: string;
  organizationId?: string;
  isLegalRepresentative?: boolean;
  legalRepresentativeId?: string;
  displayName?: string;
  avatar?: string;
  avatarThumb?: string;
  avatarUrl?: string;
  workExperiences?: WorkExperience[];
  education?: Education[];
  courses?: Course[];
  certifications?: Certification[];
  licenses?: License[];
}

export interface UpdateSettingsData {
  language?: string;
  timezone?: string;
  dateFormat?: string;
  timeFormat?: '12h' | '24h';
  theme?: 'light' | 'dark' | 'auto';
}

export interface UpdatePasswordData {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface AvatarUploadData {
  file: File;
  preview: string;
}

export type PlanType = 'basic' | 'professional' | 'unlimited';

export interface PlanLimits {
  maxProjects: number | 'unlimited';
  maxActivities: number | 'unlimited';
  maxResources: number | 'unlimited';
  storageMB: number;
  pricePerMonth: number;
  name: string;
  stars: string;
}

export interface UserPlan {
  planType: PlanType;
  planName: string;
  stars: string;
  planExpiresAt: string | null;
  extraStorageGB: number;
  extraStorageCost: number;
  limits: {
    maxProjects: number | 'unlimited';
    maxActivities: number | 'unlimited';
    maxResources: number | 'unlimited';
    storageMB: number;
  };
  usage: {
    projects: number;
    activities: number;
    resources: number;
    storageBytes: number;
  };
}
