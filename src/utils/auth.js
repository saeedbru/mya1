// Small auth helpers: decode JWT, check expiry, and get valid token/headers

function base64UrlDecode(str) {
  try {
    // Replace URL-safe chars and pad
    const base64 = str.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "===".slice((base64.length + 3) % 4);
    return atob(padded);
  } catch (e) {
    return "";
  }
}

export function parseJwt(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(base64UrlDecode(parts[1]));
    return payload || null;
  } catch (e) {
    return null;
  }
}

export function isTokenExpired(token) {
  const payload = parseJwt(token);
  if (!payload || !payload.exp) return true;
  const now = Date.now();
  return now >= payload.exp * 1000;
}

export function getValidToken() {
  // Return stored token as-is. Even if expired, apiFetch will attempt a refresh.
  // Do not remove it here to allow refreshAccessToken to use it.
  const t = localStorage.getItem("token");
  return t || null;
}

export function getAuthHeaders() {
  const token = getValidToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function clearAuth() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}
