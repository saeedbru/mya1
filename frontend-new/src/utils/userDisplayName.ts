export interface UserDisplayFields {
  id?: string;
  displayName?: string;
  display_name?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  username?: string;
  email?: string;
  phone?: string;
  privacy?: { showEmail?: boolean; showPhone?: boolean };
  showEmail?: boolean;
  showPhone?: boolean;
}

const clean = (value: unknown) => String(value ?? '').trim();
const allowed = (u: UserDisplayFields, key: 'showEmail' | 'showPhone') =>
  Boolean(u.privacy?.[key] ?? (key === 'showEmail' ? u.showEmail : u.showPhone));

/** Return the single user label according to product priority and privacy. */
export function getUserDisplayName(user?: UserDisplayFields | null, fallback = 'User'): string {
  if (!user) return fallback;
  const display = clean(user.displayName || user.display_name);
  if (display) return display;
  const fullName = [clean(user.firstName), clean(user.lastName)].filter(Boolean).join(' ');
  if (fullName) return fullName;
  const username = clean(user.username);
  if (username) return username;
  const email = clean(user.email);
  if (email && allowed(user, 'showEmail')) return email;
  const phone = clean(user.phone);
  if (phone && allowed(user, 'showPhone')) return phone;
  return user.id ? `User ${String(user.id).slice(0, 8)}` : fallback;
}
