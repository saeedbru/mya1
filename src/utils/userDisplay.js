// Simple helper for conditional rendering decisions tied to user type
export function shouldRenderEducation(userType) {
  return userType === "real";
}

export function getRoleTagsForSidebar(user, currentUser) {
  const tags = [];
  if (user?.type === "real" && user?.isLegalRepresentative) {
    tags.push("Legal Representative");
  }
  
  // Handle new structure: roles is array of {role, status, addedAt}
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  for (const roleObj of roles) {
    const role = typeof roleObj === 'object' ? roleObj.role : roleObj;
    const status = typeof roleObj === 'object' ? roleObj.status : 'approved';
    
    if (String(role).toLowerCase() === "seller") continue; // never show seller in Users contexts
    
    // Don't add status indicator here - will be handled separately
    tags.push(role);
  }
  return tags;
}

export default {
  shouldRenderEducation,
  getRoleTagsForSidebar,
};
