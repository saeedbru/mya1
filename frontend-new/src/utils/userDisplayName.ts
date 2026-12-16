export interface UserDisplayFields {
  id?: string;
  displayName?: string;
  display_name?: string;
  firstName?: string;
  first_name?: string;
  lastName?: string;
  last_name?: string;
  name?: string;
  username?: string;
  email?: string;
  phone?: string;
  companyName?: string;
  company_name?: string;
  privacy?: { showEmail?: boolean; showPhone?: boolean };
  showEmail?: boolean;
  showPhone?: boolean;
}

const clean = (value: unknown) => String(value ?? '').trim();

/** Return the single user label according to product priority: displayName > name > username > email. */
export function getUserDisplayName(user?: UserDisplayFields | null, fallback = 'User'): string {
  if (!user) return fallback;
  const display = clean(user.displayName || user.display_name);
  if (display) return display;
  const name = clean(user.name);
  if (name) return name;
  const fullName = [clean(user.firstName || user.first_name), clean(user.lastName || user.last_name)].filter(Boolean).join(' ');
  if (fullName) return fullName;
  const username = clean(user.username);
  if (username) return username;
  const email = clean(user.email);
  if (email) return email;
  return fallback;
}
