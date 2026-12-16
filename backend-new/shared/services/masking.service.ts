/**
 * PII Masking Service
 * Protects Personally Identifiable Information by masking sensitive fields
 */

export interface MaskingConfig {
  email: boolean;
  phone: boolean;
  nationalId: boolean;
  address: boolean;
  name: boolean;
}

export interface MaskedUser {
  id: string;
  email?: string;
  phone?: string;
  nationalId?: string;
  address?: string;
  name?: string;
  masked: boolean;
  originalData?: any;
}

const cleanDisplayValue = (value: unknown): string => String(value ?? '').trim();

export function getUserDisplayName(user: any, fallback = 'Unknown'): string {
  if (!user) return fallback;
  const displayName = cleanDisplayValue(user.displayName || user.display_name);
  if (displayName) return displayName;
  const name = cleanDisplayValue(user.name);
  if (name) return name;
  const fullName = [cleanDisplayValue(user.firstName || user.first_name), cleanDisplayValue(user.lastName || user.last_name)].filter(Boolean).join(' ');
  if (fullName) return fullName;
  const username = cleanDisplayValue(user.username);
  if (username) return username;
  const email = cleanDisplayValue(user.email);
  if (email) return email;
  return user.id ? `User ${String(user.id).slice(0, 8)}` : fallback;
}

class MaskingService {
  private defaultConfig: MaskingConfig = {
    email: true,
    phone: true,
    nationalId: true,
    address: true,
    name: false,
  };

  /**
   * Mask email address
   */
  maskEmail(email: string): string {
    if (!email) return email;
    
    const [localPart, domain] = email.split('@');
    if (!localPart || !domain) return email;
    
    // Keep first 2 chars and last char before @, mask the rest
    const maskedLocal = localPart.length > 3 
      ? localPart.substring(0, 2) + '*'.repeat(localPart.length - 3) + localPart.substring(localPart.length - 1)
      : localPart[0] + '*'.repeat(localPart.length - 1);
    
    return `${maskedLocal}@${domain}`;
  }

  /**
   * Mask phone number
   */
  maskPhone(phone: string): string {
    if (!phone) return phone;
    
    // Remove all non-digit characters
    const digits = phone.replace(/\D/g, '');
    
    if (digits.length < 4) return phone;
    
    // Keep first 2 and last 2 digits, mask the rest
    const visibleStart = digits.substring(0, 2);
    const visibleEnd = digits.substring(digits.length - 2);
    const maskedMiddle = '*'.repeat(digits.length - 4);
    
    return `${visibleStart}${maskedMiddle}${visibleEnd}`;
  }

  /**
   * Mask national ID
   */
  maskNationalId(nationalId: string): string {
    if (!nationalId) return nationalId;
    
    // Remove all non-digit characters
    const digits = nationalId.replace(/\D/g, '');
    
    if (digits.length < 4) return nationalId;
    
    // Keep first 2 and last 2 digits, mask the rest
    const visibleStart = digits.substring(0, 2);
    const visibleEnd = digits.substring(digits.length - 2);
    const maskedMiddle = '*'.repeat(digits.length - 4);
    
    return `${visibleStart}${maskedMiddle}${visibleEnd}`;
  }

  /**
   * Mask address
   */
  maskAddress(address: string): string {
    if (!address) return address;
    
    // Keep first 10 chars and last 10 chars, mask the middle
    if (address.length <= 20) {
      return '*'.repeat(address.length);
    }
    
    const visibleStart = address.substring(0, 10);
    const visibleEnd = address.substring(address.length - 10);
    const maskedMiddle = '*'.repeat(address.length - 20);
    
    return `${visibleStart}${maskedMiddle}${visibleEnd}`;
  }

  /**
   * Mask name (keep first name, mask last name)
   */
  maskName(name: string): string {
    if (!name) return name;
    
    const parts = name.trim().split(' ');
    if (parts.length === 1) {
      // Single name: keep first char, mask the rest
      return parts[0][0] + '*'.repeat(parts[0].length - 1);
    }
    
    // Keep first name, mask last name
    const firstName = parts[0];
    const lastName = parts.slice(1).join(' ');
    const maskedLastName = lastName.split(' ').map(part => 
      part[0] + '*'.repeat(part.length - 1)
    ).join(' ');
    
    return `${firstName} ${maskedLastName}`;
  }

  /**
   * Apply masking to user object based on config
   */
  maskUser(user: any, config?: Partial<MaskingConfig>): MaskedUser {
    const maskingConfig = { ...this.defaultConfig, ...config };
    
    const maskedUser: MaskedUser = {
      id: user.id,
      masked: true,
    };

    if (user.email && maskingConfig.email) {
      maskedUser.email = this.maskEmail(user.email);
    } else {
      maskedUser.email = user.email;
    }

    if (user.phone && maskingConfig.phone) {
      maskedUser.phone = this.maskPhone(user.phone);
    } else {
      maskedUser.phone = user.phone;
    }

    if (user.national_id && maskingConfig.nationalId) {
      maskedUser.nationalId = this.maskNationalId(user.national_id);
    } else {
      maskedUser.nationalId = user.national_id;
    }

    if (user.address && maskingConfig.address) {
      maskedUser.address = this.maskAddress(user.address);
    } else {
      maskedUser.address = user.address;
    }

    if (user.name && maskingConfig.name) {
      maskedUser.name = this.maskName(user.name);
    } else {
      maskedUser.name = user.name;
    }

    return maskedUser;
  }

  /**
   * Apply masking to array of users
   */
  maskUsers(users: any[], config?: Partial<MaskingConfig>): MaskedUser[] {
    return users.map(user => this.maskUser(user, config));
  }

  /**
   * Get display name based on role and masking
   */
  getDisplayName(user: any, _role?: string): string {
    return getUserDisplayName(user, 'Unknown');
  }

  /**
   * Check if user should be masked based on role and viewer
   */
  shouldMaskUser(user: any, viewer: any): boolean {
    if (viewer && user.id === viewer.id) {
      return false;
    }
    if (viewer?.role === 'admin') {
      return false;
    }
    if (user.masked) {
      return true;
    }
    if (user.type === 'legal') {
      return true;
    }
    return false;
  }

  /**
   * Get placeholder display name based on masking state and role
   */
  getPlaceholderName(masking: string, role: string): string {
    const status = normalizeMaskingState(masking);
    switch (status) {
      case MASKING_STATES.PRIVATE:
        return role || 'Private';
      case MASKING_STATES.REJECTED:
        return 'Rejected';
      default:
        return 'masked';
    }
  }

  /**
   * Apply role masking to an assignment for a specific viewer
   * Returns enriched assignment with displayName, masked, and maskingState
   */
  applyRoleMasking(assignment: any, viewer: any, entity: any, permissionService: any): any {
    if (!assignment) return assignment;
    const result = { ...assignment };
    const masking = normalizeMaskingState(assignment.masking || assignment.status);
    const canView = permissionService.canViewRole(assignment, viewer, entity);

    if (canView) {
      result.maskingState = masking;
      result.masked = false;
      const displayName = getUserDisplayName(
        { ...(assignment.targetUser || {}), email: assignment.targetUser?.email || assignment.targetEmail },
        ''
      ) || assignment.targetEmail?.split('@')[0] || 'User';
      result.displayName = displayName;
    } else {
      result.maskingState = masking;
      result.masked = true;
      result.displayName = this.getPlaceholderName(masking, assignment.role);
      result.targetUserId = null;
    }
    return result;
  }
}

export const MASKING_STATES = {
  PUBLIC: 'public',
  PRIVATE: 'private',
  REJECTED: 'rejected',
} as const;

export type MaskingState = typeof MASKING_STATES[keyof typeof MASKING_STATES];

export const normalizeMaskingState = (state: string | null | undefined): MaskingState => {
  const normalized = String(state || 'public').toLowerCase().trim();
  const map: Record<string, MaskingState> = {
    'visible': MASKING_STATES.PUBLIC,
    'public': MASKING_STATES.PUBLIC,
    'private': MASKING_STATES.PRIVATE,
    'rejected': MASKING_STATES.REJECTED,
    'hidden': MASKING_STATES.REJECTED,
  };
  return map[normalized] || MASKING_STATES.PRIVATE;
};

export default new MaskingService();
