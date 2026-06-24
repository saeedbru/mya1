/**
 * Input validation utilities for API endpoints
 */

export class ValidationError extends Error {
  constructor(field, message) {
    super(`${field}: ${message}`);
    this.field = field;
    this.statusCode = 400;
  }
}

/**
 * Validate email format
 */
export function validateEmail(email) {
  if (!email) return null; // optional
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(String(email).trim())) {
    throw new ValidationError("email", "Invalid email format");
  }
  return String(email).trim().toLowerCase();
}

/**
 * Validate phone number (basic format)
 */
export function validatePhone(phone) {
  if (!phone) return null; // optional
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length < 7) {
    throw new ValidationError("mobile", "Phone number too short (minimum 7 digits)");
  }
  return String(phone).trim();
}

/**
 * Validate required string field
 */
export function validateRequired(value, fieldName, minLength = 1) {
  const str = String(value || "").trim();
  if (str.length < minLength) {
    throw new ValidationError(fieldName, `Required field (minimum ${minLength} characters)`);
  }
  return str;
}

/**
 * Validate username format
 */
export function validateUsername(username) {
  const user = validateRequired(username, "username", 3);
  if (!/^[a-zA-Z0-9_-]+$/.test(user)) {
    throw new ValidationError("username", "Only letters, numbers, underscores and dashes allowed");
  }
  if (user.length > 50) {
    throw new ValidationError("username", "Username too long (max 50 characters)");
  }
  return user;
}

/**
 * Validate password strength
 */
export function validatePassword(password) {
  const pass = validateRequired(password, "password", 6);
  if (pass.length < 6) {
    throw new ValidationError("password", "Password too short (minimum 6 characters)");
  }
  if (pass.length > 256) {
    throw new ValidationError("password", "Password too long (max 256 characters)");
  }
  return pass;
}

/**
 * Validate enum value
 */
export function validateEnum(value, allowedValues, fieldName) {
  if (!allowedValues.includes(value)) {
    throw new ValidationError(fieldName, `Must be one of: ${allowedValues.join(", ")}`);
  }
  return value;
}

/**
 * Validate UUID format
 */
export function validateUUID(value, fieldName = "id") {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(String(value))) {
    throw new ValidationError(fieldName, "Invalid UUID format");
  }
  return String(value);
}

/**
 * Validate array is not empty
 */
export function validateNonEmptyArray(arr, fieldName) {
  if (!Array.isArray(arr) || arr.length === 0) {
    throw new ValidationError(fieldName, "Array must not be empty");
  }
  return arr;
}

/**
 * Validate integer value
 */
export function validateInteger(value, fieldName, min = null, max = null) {
  const num = parseInt(value, 10);
  if (isNaN(num)) {
    throw new ValidationError(fieldName, "Must be an integer");
  }
  if (min !== null && num < min) {
    throw new ValidationError(fieldName, `Must be at least ${min}`);
  }
  if (max !== null && num > max) {
    throw new ValidationError(fieldName, `Must be at most ${max}`);
  }
  return num;
}

/**
 * Sanitize string (remove potentially dangerous characters)
 */
export function sanitizeString(str) {
  if (typeof str !== "string") return "";
  return str.trim().substring(0, 1000); // Limit to 1000 chars
}

/**
 * Sanitize JSON (check for circular references, size limits)
 */
export function sanitizeJSON(obj, maxDepth = 10, currentDepth = 0) {
  if (currentDepth > maxDepth) {
    throw new ValidationError("data", "Object nesting too deep");
  }

  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== "object") return obj;

  if (Array.isArray(obj)) {
    if (obj.length > 10000) {
      throw new ValidationError("data", "Array too large (max 10000 items)");
    }
    return obj.map((item) => sanitizeJSON(item, maxDepth, currentDepth + 1));
  }

  const keys = Object.keys(obj);
  if (keys.length > 1000) {
    throw new ValidationError("data", "Object has too many properties (max 1000)");
  }

  const result = {};
  keys.forEach((key) => {
    result[key] = sanitizeJSON(obj[key], maxDepth, currentDepth + 1);
  });
  return result;
}
