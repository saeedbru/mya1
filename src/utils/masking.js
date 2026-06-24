// PII masking utilities for legal user roles tables
// Email: a***@domain.com (first char + mask + domain)
export function maskEmail(email) {
  if (!email || typeof email !== "string" || !email.includes("@")) return email;
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const first = local[0] || "";
  return `${first}***@${domain}`;
}

// Phone: keep country code, mask middle digits, keep last two: +98 *** *** **90
export function maskPhone(phone) {
  if (!phone || typeof phone !== "string") return phone;
  const trimmed = phone.replace(/\s+/g, " ").trim();
  const match = trimmed.match(/^(\+\d{1,3})(.*)$/);
  if (!match) return phone;
  const cc = match[1];
  const digits = (match[2] || "").replace(/\D/g, "");
  const lastTwo = digits.slice(-2);
  return `${cc} *** *** **${lastTwo}`;
}

// NationalId: ****-****-1234 (keep last 4)
export function maskNationalId(nationalId) {
  if (!nationalId || typeof nationalId !== "string") return nationalId;
  const digits = nationalId.replace(/\D/g, "");
  const last4 = digits.slice(-4);
  return `****-****-${last4}`;
}

// Address: show city only (mask street/line details)
// Assumes address parts separated by comma/Arabic comma/line breaks
export function maskAddress(address) {
  if (!address || typeof address !== "string") return address;
  const parts = address.split(/[,،\n]/).map((p) => p.trim()).filter(Boolean);
  return parts[0] || address;
}

// Name: show first character + mask for the rest: س*** (for Arabic/Persian names)
export function maskName(name) {
  if (!name || typeof name !== "string") return name;
  if (name.length <= 1) return name;
  const firstChar = name[0];
  const maskLength = Math.min(name.length - 1, 3); // Max 3 asterisks
  return `${firstChar}${'*'.repeat(maskLength)}`;
}

// Get display name based on masking status and user role
export function getDisplayName(user, currentUser, showPending = false) {
  if (!user) return '';
  
  // If current user is the same as the user, show full name
  if (currentUser && (currentUser.id === user.id || currentUser.email === user.email)) {
    return user.name || user.username || '';
  }
  
  // Check if user has pending roles (for regular users)
  const hasPendingRoles = user.roles && user.roles.some(role => 
    (typeof role === 'object' ? role.status : 'approved') === 'pending'
  );
  
  // Check if user is a linkedUser with status
  const isLinkedUser = user.status !== undefined;
  const linkedUserStatus = user.status;
  
  // Apply masking rules based on status
  if (isLinkedUser) {
    switch (linkedUserStatus) {
      case 'public':
        return user.name || user.username || '';
      case 'private':
        // Show only to admin and owner
        const isAdmin = currentUser?.role === 'admin';
        const isOwner = currentUser?.id === user.legalUserId || currentUser?.email === user.legalUserEmail;
        if (isAdmin || isOwner) {
          return user.name || user.username || '';
        }
        return maskName(user.name || user.username || '');
      case 'masked':
        return maskName(user.name || user.username || '');
      case 'pending':
        return maskName(user.name || user.username || '');
      case 'rejected':
        return maskName(user.name || user.username || '');
      default:
        return user.name || user.username || '';
    }
  }
  
  // If user has pending roles, mask the name
  if (hasPendingRoles || showPending) {
    return maskName(user.name || user.username || '');
  }
  
  // Otherwise show full name
  return user.name || user.username || '';
}

export default {
  maskEmail,
  maskPhone,
  maskNationalId,
  maskAddress,
  maskName,
  getDisplayName,
};
