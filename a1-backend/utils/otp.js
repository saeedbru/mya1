import crypto from "crypto";

const DIGITS = "0123456789";

export function generateNumericCode(len = 6) {
  let out = "";
  for (let i = 0; i < len; i++) {
    out += DIGITS[Math.floor(Math.random() * DIGITS.length)];
  }
  return out;
}

export function hashCode(code, salt = "") {
  return crypto
    .createHash("sha256")
    .update(String(code) + ":" + String(salt))
    .digest("hex");
}

export function ttlFromNow(minutes = 10) {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

export function isExpired(iso) {
  return !iso || new Date(iso).getTime() < Date.now();
}
