import express from "express";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { usersFilePath } from "../utils/paths.js";
import { writeFileLocked } from "../utils/fileLocking.js";
import { validateEmail, validatePhone, validateUsername, validatePassword, validateRequired, ValidationError } from "../utils/validation.js";
import {
  generateNumericCode,
  hashCode,
  ttlFromNow,
  isExpired,
} from "../utils/otp.js";
import { sendEmail } from "../utils/mailer.js";
import { sendSms } from "../utils/sms.js";

const router = express.Router();

const JWT_SECRET =
  process.env.JWT_SECRET ||
  "A12_DEFAULT_JWT_SECRET_KEY_FOR_LOGIN_AUTHENTICATION_SYSTEM_2024";
const OTP_TTL_MIN = Number(process.env.OTP_TTL_MIN || 10);
const OTP_LEN = Number(process.env.OTP_LEN || 6);
const OTP_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || 5);
const OTP_RESEND_COOLDOWN_SEC = Number(
  process.env.OTP_RESEND_COOLDOWN_SEC || 45
);

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
const otpRequestLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 30 });
const otpVerifyLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60 });
const forgotPasswordLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });

async function loadUsers() {
  const raw = await fs.promises.readFile(usersFilePath, "utf8");
  // Remove BOM if present
  const cleaned = raw.replace(/^\uFEFF/, '');
  return cleaned ? JSON.parse(cleaned) : [];
}
async function saveUsers(list) {
  const json = JSON.stringify(list, null, 2);
  await writeFileLocked(usersFilePath, json);
}

function pickDisplayName(u) {
  if (u?.name && !String(u.name).includes("@")) return u.name;
  if (u?.username && !String(u.username).includes("@")) return u.username;
  return "User";
}

function normalizePhone(s) {
  return (s || "").replace(/\D/g, "");
}

function findUserAny(users, q) {
  if (!q) return null;

  // Normalize query for better Unicode handling
  const query = String(q).normalize("NFC").trim();
  const queryLower = query.toLowerCase();
  const norm = normalizePhone(q);

  // Search by username (exact match)
  let found = users.find((x) => {
    const username = String(x.username || "")
      .normalize("NFC")
      .trim();
    return username.toLowerCase() === queryLower;
  });
  if (found) return found;

  // Search by email (exact match)
  found = users.find((x) => {
    const email = String(x.email || "")
      .normalize("NFC")
      .trim();
    return email.toLowerCase() === queryLower;
  });
  if (found) return found;

  // Search by name (exact match with Unicode normalization)
  found = users.find((x) => {
    const name = String(x.name || "")
      .normalize("NFC")
      .trim();
    const nameLower = name.toLowerCase();
    return name === query || nameLower === queryLower;
  });
  if (found) return found;

  // Search by mobile/phone
  if (norm && norm.length >= 7) {
    found = users.find((x) => {
      const mobile = normalizePhone(x.mobile || "");
      return mobile === norm;
    });
    if (found) return found;
  }

  return null;
}

router.post("/register", async (req, res) => {
  try {
    const body = req.body || {};
    let email = "";
    let mobile = "";
    let password = "";
    let username = "";
    let name = "";
    
    // Validate and normalize inputs
    try {
      if (body.email) email = validateEmail(body.email);
      if (body.mobile) mobile = validatePhone(body.mobile);
      if (body.username) username = validateUsername(body.username);
      if (body.name) name = validateRequired(body.name, "name");
    } catch (err) {
      if (err instanceof ValidationError) {
        return res.status(400).json({ error: err.field, message: err.message });
      }
      throw err;
    }
    
    if (!email && !mobile) {
      return res.status(400).json({ error: "email_or_mobile_required" });
    }
    const users = await loadUsers();

    // Check email uniqueness
    if (
      email &&
      users.find(
        (u) =>
          String(u.email || "").toLowerCase() === String(email).toLowerCase()
      )
    ) {
      return res.status(409).json({ error: "email_exists" });
    }

    // Check mobile uniqueness
    if (
      mobile &&
      users.find(
        (u) => normalizePhone(u.mobile || "") === normalizePhone(mobile)
      )
    ) {
      return res.status(409).json({ error: "mobile_exists" });
    }

    // Username
    let uname = username || "";
    if (!uname) {
      const base =
        (
          name?.trim() ||
          (email
            ? String(email).split("@")[0]
            : String(mobile || "").slice(-7)) ||
          "user"
        )
          .replace(/\W+/g, "")
          .toLowerCase() || "user";
      uname = base;
      let i = 1;
      while (users.some((u) => u.username === uname)) uname = `${base}${i++}`;
    } else {
      // Check username uniqueness if provided
      if (
        users.find(
          (u) =>
            String(u.username || "").toLowerCase() ===
            String(uname).toLowerCase()
        )
      ) {
        return res.status(409).json({ error: "username_exists" });
      }
    }
    const tempPassword = Math.random().toString(36).slice(-10);
    const passwordHash = await bcrypt.hash(tempPassword, 10);
    const id = String(Date.now());
    const newUser = {
      id,
      email: email || undefined,
      mobile: mobile || undefined,
      username: uname,
      name: name || "",
      passwordHash,
      forcePasswordReset: true,
      createdAt: new Date().toISOString(),
    };
    users.push(newUser);
    await saveUsers(users);
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    const appUrl = frontendUrl.split(",")[0]; // Use first URL if multiple
    const html = `<div><p>Hello ${pickDisplayName(
      newUser
    )},</p><p>Your account is ready.</p><p>Username: <b>${
      newUser.username
    }</b></p><p>Temporary password: <b>${tempPassword}</b></p><p>Please sign in and change your password.</p><p><a href="${appUrl}/login">Open Login</a></p></div>`;
    if (newUser.email)
      await sendEmail(newUser.email, "Your account credentials", html);
    if (newUser.mobile)
      await sendSms(
        newUser.mobile,
        `User: ${newUser.username} | Temp Pass: ${tempPassword}`
      );
    res.json({ ok: true, id: newUser.id, username: newUser.username });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "register_failed" });
  }
});

router.post("/login", loginLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const user = body.user ? validateRequired(body.user, "user") : "";
    const password = body.password ? validateRequired(body.password, "password") : "";
    
    if (!user || !password) {
      return res.status(400).json({ error: "user_and_password_required" });
    }
    
    console.log("[DEBUG] Login attempt for user:", user);
    
    const users = await loadUsers();
    console.log("[DEBUG] Users loaded successfully, count:", users.length);
    
    const u = findUserAny(users, user);
    console.log("[DEBUG] User found:", u ? "yes" : "no");
    
    if (!u) return res.status(401).json({ error: "invalid_credentials" });
    const pw = String(password || "");
    let ok = false;
    // Prefer hashed password if available
    if (u.passwordHash) {
      try {
        ok = await bcrypt.compare(pw, u.passwordHash);
      } catch (_) {
        ok = false;
      }
    } else if (u.password != null) {
      // Legacy plaintext password support + migrate on success
      ok = String(u.password) === pw;
      if (ok) {
        const idx = users.findIndex((x) => x.id === u.id);
        users[idx].passwordHash = await bcrypt.hash(pw, 10);
        try {
          delete users[idx].password;
        } catch (_) {}
        await saveUsers(users);
      }
    }
    if (!ok) return res.status(401).json({ error: "invalid_credentials" });

    // Update last login time
    const userIndex = users.findIndex((x) => x.id === u.id);
    if (userIndex !== -1) {
      users[userIndex].lastLogin = new Date().toISOString();
      await saveUsers(users);
    }

    const token = jwt.sign(
      {
        id: u.id,
        username: u.username,
        role: u.role || "client",
        email: u.email || "",
      },
      JWT_SECRET,
      { expiresIn: "12h" }
    );
    res.json({
      token,
      user: {
        id: u.id,
        username: u.username,
        name: u.name || "",
        email: u.email || "",
        mobile: u.mobile || "",
        role: u.role || "user",
      },
      forcePasswordReset: !!u.forcePasswordReset,
    });
  } catch (e) {
    console.error("[ERROR] Login error:", e);
    res.status(500).json({ error: "login_failed" });
  }
});

// Logout endpoint
router.post("/logout", async (req, res) => {
  try {
    const authHeader =
      req.headers["authorization"] || req.headers["Authorization"];
    if (authHeader) {
      const parts = authHeader.split(" ");
      const token = parts.length === 2 ? parts[1] : parts[0];
      if (token) {
        try {
          const decoded = jwt.verify(token, JWT_SECRET);
          console.log("Logging out user:", {
            id: decoded.id,
            username: decoded.username,
          });
        } catch (e) {
          console.log("Invalid token during logout");
        }
      }
    }

    res.json({ success: true, message: "logged_out" });
  } catch (e) {
    res.status(500).json({ error: "logout_failed" });
  }
});

// Validate current token and return user info
router.post("/validate", async (req, res) => {
  try {
    const authHeader =
      req.headers["authorization"] || req.headers["Authorization"];
    if (!authHeader) return res.status(401).json({ error: "missing_auth" });

    const parts = authHeader.split(" ");
    const token = parts.length === 2 ? parts[1] : parts[0];
    if (!token) return res.status(401).json({ error: "missing_token" });

    jwt.verify(token, JWT_SECRET, async (err, decoded) => {
      if (err) return res.status(401).json({ error: "invalid_token" });

      try {
        const users = await loadUsers();
        const user = users.find((u) => u.id === decoded.id);

        if (!user) {
          return res.status(404).json({ error: "user_not_found" });
        }

        res.json({
          valid: true,
          user: {
            id: user.id,
            username: user.username,
            name: user.name || "",
            email: user.email || "",
            mobile: user.mobile || "",
            role: user.role || "user",
          },
          tokenInfo: {
            id: decoded.id,
            username: decoded.username,
            role: decoded.role,
            email: decoded.email,
          },
        });
      } catch (e) {
        return res.status(500).json({ error: "validation_failed" });
      }
    });
  } catch (e) {
    res.status(500).json({ error: "validation_error" });
  }
});

// Debug endpoint to check user search
router.post("/debug-search", async (req, res) => {
  try {
    const { query } = req.body;
    const users = await loadUsers();

    const result = findUserAny(users, query);
    const allMatches = users.filter(
      (u) =>
        String(u.username || "")
          .toLowerCase()
          .includes(String(query || "").toLowerCase()) ||
        String(u.email || "")
          .toLowerCase()
          .includes(String(query || "").toLowerCase()) ||
        String(u.name || "")
          .toLowerCase()
          .includes(String(query || "").toLowerCase())
    );

    // Debug exact matches
    const queryLower = String(query || "")
      .toLowerCase()
      .trim();
    const exactMatches = users
      .map((u) => ({
        id: u.id,
        username: u.username,
        name: u.name,
        email: u.email,
        usernameMatch: String(u.username || "").toLowerCase() === queryLower,
        nameMatch: String(u.name || "").toLowerCase() === queryLower,
        emailMatch: String(u.email || "").toLowerCase() === queryLower,
      }))
      .filter((u) => u.usernameMatch || u.nameMatch || u.emailMatch);

    res.json({
      query,
      queryLower,
      foundUser: result
        ? {
            id: result.id,
            username: result.username,
            name: result.name,
            email: result.email,
          }
        : null,
      exactMatches,
      allPossibleMatches: allMatches.map((u) => ({
        id: u.id,
        username: u.username,
        name: u.name,
        email: u.email,
      })),
    });
  } catch (e) {
    res.status(500).json({ error: "debug_failed" });
  }
});

router.post("/password", async (req, res) => {
  try {
    const body = req.body || {};
    const user = body.user ? validateRequired(body.user, "user") : "";
    let newPassword = "";
    
    if (!user) {
      return res.status(400).json({ error: "user_required" });
    }
    
    try {
      newPassword = validatePassword(body.newPassword);
    } catch (err) {
      if (err instanceof ValidationError) {
        return res.status(400).json({ error: err.field, message: err.message });
      }
      throw err;
    }
    
    const users = await loadUsers();
    const u = findUserAny(users, user);
    if (!u) return res.status(404).json({ error: "not_found" });
    const idx = users.findIndex((x) => x.id === u.id);
    users[idx].passwordHash = await bcrypt.hash(newPassword, 10);
    users[idx].forcePasswordReset = false;
    await saveUsers(users);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: "password_failed" });
  }
});

router.post("/otp/request", otpRequestLimiter, async (req, res) => {
  const { user } = req.body || {};
  try {
    const users = await loadUsers();
    const u = findUserAny(users, user);
    if (!u) return res.status(404).json({ error: "not_found" });
    const now = Date.now();
    const last = u.otpLastSentAt ? new Date(u.otpLastSentAt).getTime() : 0;
    if (now < last + OTP_RESEND_COOLDOWN_SEC * 1000)
      return res.status(429).json({ error: "too_soon" });
    const code = generateNumericCode(OTP_LEN);
    const codeHash = hashCode(code, u.id);
    const idx = users.findIndex((x) => x.id === u.id);
    users[idx].otp = {
      codeHash,
      expiresAt: ttlFromNow(OTP_TTL_MIN),
      attempts: 0,
    };
    users[idx].otpLastSentAt = new Date().toISOString();
    await saveUsers(users);
    const maskedEmail = u.email
      ? (() => {
          const [local, domain] = u.email.split("@");
          if (local.length <= 3) return `${local.charAt(0)}***@${domain}`;
          if (local.length <= 6)
            return `${local.substring(0, 2)}***${local.charAt(
              local.length - 1
            )}@${domain}`;
          return `${local.substring(0, 3)}***${local.substring(
            local.length - 3
          )}@${domain}`;
        })()
      : null;
    const maskedMobile = u.mobile
      ? u.mobile.replace(/(\+\d{2})\d+(\d{2})/, "$1***$2")
      : null;
    if (u.email)
      await sendEmail(
        u.email,
        "Your one-time code",
        `<p>Your code: <b>${code}</b> (valid ${OTP_TTL_MIN} mins)</p>`
      );
    if (u.mobile)
      await sendSms(u.mobile, `Your code: ${code} (valid ${OTP_TTL_MIN} mins)`);
    res.json({
      ok: true,
      delivery: { email: !!u.email, mobile: !!u.mobile },
      masked: { email: maskedEmail, mobile: maskedMobile },
    });
  } catch (e) {
    res.status(500).json({ error: "otp_request_failed" });
  }
});

router.post("/otp/verify", otpVerifyLimiter, async (req, res) => {
  const { user, code } = req.body || {};
  try {
    const users = await loadUsers();
    const u = findUserAny(users, user);
    if (!u || !u.otp)
      return res.status(400).json({ error: "otp_not_requested" });
    if (isExpired(u.otp.expiresAt))
      return res.status(400).json({ error: "otp_expired" });
    if (u.otp.attempts >= OTP_MAX_ATTEMPTS)
      return res.status(429).json({ error: "too_many_attempts" });
    const idx = users.findIndex((x) => x.id === u.id);
    const match = u.otp.codeHash === hashCode(String(code || ""), u.id);
    users[idx].otp.attempts = (users[idx].otp.attempts || 0) + 1;
    if (!match) {
      await saveUsers(users);
      return res
        .status(401)
        .json({ error: "invalid_code", attempts: users[idx].otp.attempts });
    }
    delete users[idx].otp;
    await saveUsers(users);
    const token = jwt.sign(
      {
        id: u.id,
        username: u.username,
        role: u.role || "client",
        email: u.email || "",
      },
      JWT_SECRET,
      { expiresIn: "12h" }
    );
    res.json({
      token,
      user: {
        id: u.id,
        username: u.username,
        name: u.name || "",
        email: u.email || "",
        mobile: u.mobile || "",
        role: u.role || "user",
      },
    });
  } catch (e) {
    res.status(500).json({ error: "otp_verify_failed" });
  }
});

// Forgot Password - Send reset code
router.post("/forgot-password", forgotPasswordLimiter, async (req, res) => {
  const { user } = req.body || {};
  try {
    const users = await loadUsers();
    const u = findUserAny(users, user);
    if (!u) {
      // Don't reveal if user exists
      return res.json({ ok: true });
    }

    const now = Date.now();
    const last = u.passwordResetLastSentAt
      ? new Date(u.passwordResetLastSentAt).getTime()
      : 0;
    if (now < last + OTP_RESEND_COOLDOWN_SEC * 1000) {
      return res.status(429).json({ error: "too_soon" });
    }

    const code = generateNumericCode(OTP_LEN);
    const codeHash = hashCode(code, u.id);
    const idx = users.findIndex((x) => x.id === u.id);

    users[idx].passwordReset = {
      codeHash,
      expiresAt: ttlFromNow(OTP_TTL_MIN),
      attempts: 0,
    };
    users[idx].passwordResetLastSentAt = new Date().toISOString();
    await saveUsers(users);

    const maskedEmail = u.email
      ? (() => {
          const [local, domain] = u.email.split("@");
          if (local.length <= 3) return `${local.charAt(0)}***@${domain}`;
          if (local.length <= 6)
            return `${local.substring(0, 2)}***${local.charAt(
              local.length - 1
            )}@${domain}`;
          return `${local.substring(0, 3)}***${local.substring(
            local.length - 3
          )}@${domain}`;
        })()
      : null;
    const maskedMobile = u.mobile
      ? u.mobile.replace(/(\+\d{2})\d+(\d{2})/, "$1***$2")
      : null;

    if (u.email) {
      await sendEmail(
        u.email,
        "Reset your password",
        `<p>Your password reset code: <b>${code}</b> (valid ${OTP_TTL_MIN} mins)</p>`
      );
    }
    if (u.mobile) {
      await sendSms(
        u.mobile,
        `Your password reset code: ${code} (valid ${OTP_TTL_MIN} mins)`
      );
    }

    res.json({
      ok: true,
      delivery: { email: !!u.email, mobile: !!u.mobile },
      masked: { email: maskedEmail, mobile: maskedMobile },
    });
  } catch (e) {
    res.status(500).json({ error: "forgot_password_failed" });
  }
});

// Reset Password - Verify code and set new password
router.post("/reset-password", otpVerifyLimiter, async (req, res) => {
  const { user, code, newPassword } = req.body || {};
  try {
    if (!newPassword || String(newPassword).length < 8) {
      return res.status(400).json({ error: "weak_password" });
    }

    const users = await loadUsers();
    const u = findUserAny(users, user);

    if (!u || !u.passwordReset) {
      return res.status(400).json({ error: "reset_not_requested" });
    }

    if (isExpired(u.passwordReset.expiresAt)) {
      return res.status(400).json({ error: "reset_expired" });
    }

    if (u.passwordReset.attempts >= OTP_MAX_ATTEMPTS) {
      return res.status(429).json({ error: "too_many_attempts" });
    }

    const idx = users.findIndex((x) => x.id === u.id);
    const match =
      u.passwordReset.codeHash === hashCode(String(code || ""), u.id);

    users[idx].passwordReset.attempts =
      (users[idx].passwordReset.attempts || 0) + 1;

    if (!match) {
      await saveUsers(users);
      return res.status(401).json({
        error: "invalid_code",
        attempts: users[idx].passwordReset.attempts,
      });
    }

    // Reset successful - update password
    users[idx].passwordHash = await bcrypt.hash(newPassword, 10);
    users[idx].forcePasswordReset = false;
    delete users[idx].passwordReset;
    delete users[idx].passwordResetLastSentAt;
    await saveUsers(users);

    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: "reset_password_failed" });
  }
});

export default router;
