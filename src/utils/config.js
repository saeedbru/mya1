// Centralized configuration and environment detection
// This file provides smart API URL detection for the entire application
import { getEnvironmentFromDomain } from "../constants/domains.js";

/**
 * Smart API base URL detection based on current environment
 * Automatically switches between localhost and VPS based on where the app is running
 */
export function getAPIBaseURL() {
  // 1. Check for runtime override (highest priority)
  if (typeof window !== "undefined" && window.__API_BASE) {
    return window.__API_BASE;
  }

  // 2. Check build-time environment variable
  if (
    typeof process !== "undefined" &&
    process.env &&
    process.env.REACT_APP_API_URL
  ) {
    return process.env.REACT_APP_API_URL;
  }

  // 3. Smart detection based on current location
  if (typeof window !== "undefined" && window.location) {
    const hostname = window.location.hostname;
    const origin = window.location.origin;
    const isIp = /^((\d{1,3}\.){3}\d{1,3})$/.test(hostname);

    // Check if hostname is a production domain
    const envType = getEnvironmentFromDomain(hostname);
    if (envType === "production") {
      // If running on IP (e.g., 45.84.156.110:3000), keep direct API to port 5000
      if (isIp) {
        return "http://45.84.156.110:5000";
      }
      // Requires reverse proxy to backend at /api -> 127.0.0.1:5000
      return `${origin}/api`;
    }

    // Fallback for other production-like environments
    if (
      hostname.includes("vps") ||
      hostname.includes("server") ||
      hostname.includes("production") ||
      (!hostname.includes("localhost") &&
        !hostname.includes("127.0.0.1") &&
        hostname !== "")
    ) {
      // Prefer same-origin /api on non-local environments if not an IP
      if (!isIp) {
        return `${origin}/api`;
      }
      return "http://45.84.156.110:5000";
    }
  }

  // 4. Default to localhost for development (allow override via window for local testing)
  // If the app is being served from a specific port (e.g., backend serving static files),
  // prefer the current page port so api calls go to the same origin.
  const devPort =
    (typeof window !== "undefined" && (window.__API_DEV_PORT || window.location?.port)) || 5000;
  return `http://localhost:${devPort}`;
}

/**
 * Get current environment type
 */
export function getEnvironment() {
  const apiBase = getAPIBaseURL();
  return apiBase.includes("45.84.156.110") ? "production" : "development";
}

/**
 * Check if we're in production environment
 */
export function isProduction() {
  return getEnvironment() === "production";
}

/**
 * Check if we're in development environment
 */
export function isDevelopment() {
  return getEnvironment() === "development";
}

// Default export for backward compatibility
const config = {
  getAPIBaseURL,
  getEnvironment,
  isProduction,
  isDevelopment,
};

export default config;
