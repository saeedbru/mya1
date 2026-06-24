// Authentication utilities for debugging and ensuring proper login state
import { getAPIBaseURL } from "./config";

export const debugAuth = () => {
  const token = localStorage.getItem("token");
  const user = localStorage.getItem("user");

  console.log("=== AUTH DEBUG ===");
  console.log("Token exists:", !!token);
  console.log("User exists:", !!user);

  if (token) {
    try {
      // Decode JWT payload (basic decode, not verification)
      const payload = JSON.parse(atob(token.split(".")[1]));
      console.log("Token payload:", payload);
      console.log("Token expires:", new Date(payload.exp * 1000));
      console.log("Token is expired:", Date.now() > payload.exp * 1000);
    } catch (e) {
      console.log("Error decoding token:", e);
    }
  }

  if (user) {
    try {
      const userObj = JSON.parse(user);
      console.log("Stored user:", userObj);
    } catch (e) {
      console.log("Error parsing user:", e);
    }
  }

  console.log("=== END AUTH DEBUG ===");
};

export const clearAuth = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  sessionStorage.clear();

  // Clear all possible auth-related keys
  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (
      key &&
      (key.includes("token") || key.includes("user") || key.includes("auth"))
    ) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach((key) => localStorage.removeItem(key));

  // Dispatch custom event to notify other components
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("auth-changed"));
  }

  console.log("Auth data cleared completely");
};

export const validateCurrentAuth = async () => {
  const token = localStorage.getItem("token");
  const user = localStorage.getItem("user");

  if (!token || !user) {
    console.log("No auth data found");
    return false;
  }

  try {
    const response = await fetch(`${getAPIBaseURL()}/auth/validate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (response.ok) {
      const data = await response.json();
      console.log("Auth validation successful:", data);
      return true;
    } else {
      console.log("Auth validation failed:", response.status);
      clearAuth();
      return false;
    }
  } catch (e) {
    console.log("Auth validation error:", e);
    return false;
  }
};

// Add to window for debugging in console
if (typeof window !== "undefined") {
  window.debugAuth = debugAuth;
  window.clearAuth = clearAuth;
  window.validateAuth = validateCurrentAuth;

  // Enable avatar debugging
  window.enableAvatarDebug = () => {
    window.__DEBUG_AVATAR = true;
    console.log("Avatar debugging enabled");
  };

  window.disableAvatarDebug = () => {
    window.__DEBUG_AVATAR = false;
    console.log("Avatar debugging disabled");
  };

  // Helper to check current user from different sources
  window.checkCurrentUser = () => {
    console.log("=== CURRENT USER CHECK ===");
    console.log(
      "localStorage user:",
      JSON.parse(localStorage.getItem("user") || "null")
    );
    console.log("localStorage token exists:", !!localStorage.getItem("token"));

    // Check if any React components have user state
    const userElements = document.querySelectorAll(
      "[data-user-id], [data-username]"
    );
    console.log("Elements with user data:", userElements.length);
    userElements.forEach((el, i) => {
      console.log(`Element ${i}:`, {
        userId: el.getAttribute("data-user-id"),
        username: el.getAttribute("data-username"),
        element: el.tagName,
      });
    });
    console.log("=== END USER CHECK ===");
  };
}
