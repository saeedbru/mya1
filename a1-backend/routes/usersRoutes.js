import express from "express";
import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { fileURLToPath } from "url";
import authenticateToken from "../middleware/authenticate.js";
import { usersFilePath, UPLOADS_DIR, ensureDir } from "../utils/paths.js";
import { readInbox, writeInbox, syncProjectAssignmentMasking, syncActivityAssignmentMasking, syncResourceAssignmentMasking } from "../utils/inbox.js";
import { uploadAvatar, getSharp } from "../utils/uploads.js";
import { createSmartActivityPost, analyzeEntityChanges } from "./postsRoutes.js";
import { sendEmail } from "../utils/mailer.js";
import { writeFileLocked, withFileLock } from "../utils/fileLocking.js";
import { validateEmail, validatePhone, validateRequired, validateUsername, ValidationError } from "../utils/validation.js";

// Get __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper function to send role assignment notification
async function sendRoleAssignmentNotification(targetUser, legalUserName, roles, masking = "pending") {
  try {
    // Get user's preferred language (default to 'en' if not set)
    const userLang = targetUser.language || 'en';    
    // Always save in English, but translate for email/notification
    const messages = {
      fa: {
        subject: "تخصیص نقش جدید در نهاد حقوقی",
        body: `شما به عنوان کاربر مرتبط به نهاد حقوقی <strong>${legalUserName}</strong> با نقش(های) زیر اضافه شده‌اید:`,
        inboxMessage: `شما به عنوان کاربر مرتبط به نهاد حقوقی "${legalUserName}" با نقش(های) "${Array.isArray(roles) ? roles.join(' و ') : roles}" اضافه شده‌اید. لطفاً وضعیت نقش خود را در پروفایل خود تغییر دهید.`
      },
      en: {
        subject: "New Role Assignment in Legal Entity",
        body: `You have been added as a linked user to the legal entity <strong>${legalUserName}</strong> with the following role(s):`,
        inboxMessage: `You have been added as a linked user to the legal entity "${legalUserName}" with role(s) "${Array.isArray(roles) ? roles.join(' and ') : roles}". Please change your role status in your profile.`
      }
    };
    
    // Always use English for storage, but get translated version for email
    const messageTemplate = messages[userLang] || messages.en;
    const storageMessage = messages.en.inboxMessage; // Always store in English
    
    // Read inbox file
    const inboxPath = path.join(__dirname, "..", "data", "inbox.json");
    const rawInbox = await fs.promises.readFile(inboxPath, "utf8");
    const inbox = rawInbox ? JSON.parse(rawInbox) : [];
    
    const newMessage = {
      id: Date.now().toString(),
      type: "role_assignment",
      toEmail: targetUser.email,
      toUserId: targetUser.id,
      fromEmail: "system@a12.com",
      fromUserId: "system",
      message: storageMessage, // Always store in English
      masking: masking, // Use the masking parameter
      createdAt: new Date().toISOString(),
      readBy: [],
      legalUserName: legalUserName,
      role: Array.isArray(roles) ? roles[0] : roles, // Use single role, not array
      roles: roles // Keep roles array for compatibility
    };
        
    inbox.push(newMessage);
    await fs.promises.writeFile(inboxPath, JSON.stringify(inbox, null, 2));
    
    // Send email notification
    if (targetUser.email) {
      const emailBody = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">${messageTemplate.subject}</h2>
          <p>${userLang === 'fa' ? `سلام ${targetUser.name || targetUser.username || "کاربر گرامی"}،` : `Hello ${targetUser.name || targetUser.username || "User"},`}</p>
          <p>${messageTemplate.body}</p>
          <ul style="background: #f5f5f5; padding: 15px; border-radius: 5px;">
            ${Array.isArray(roles) ? roles.map(role => `<li style="margin: 5px 0;"><strong>${role}</strong></li>`).join('') : `<li><strong>${roles}</strong></li>`}
          </ul>
          <p style="margin-top: 20px;">
            <a href="http://localhost:3000/users/${targetUser.id}" 
               style="background: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              ${userLang === 'fa' ? 'مشاهده پروفایل' : 'View Profile'}
            </a>
          </p>
          <hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;">
          <p style="color: #666; font-size: 12px;">
            ${userLang === 'fa' ? 'این پیام به صورت خودکار ارسال شده است.' : 'This message was sent automatically.'}
          </p>
        </div>
      `;
      
      await sendEmail(targetUser.email, messageTemplate.subject, emailBody);
    }
    
  } catch (error) {
    console.error("[ERROR] Failed to send role assignment notification:", error);
  }
}

const router = express.Router();

const secretKey =
  process.env.JWT_SECRET ||
  "A12_DEFAULT_JWT_SECRET_KEY_FOR_LOGIN_AUTHENTICATION_SYSTEM_2024";
// Helper: load users JSON
async function loadUsers() {
  const raw = await fs.promises.readFile(usersFilePath, "utf8");
  return raw ? JSON.parse(raw) : [];
}
// Helper: persist users JSON with file locking for atomicity
async function saveUsers(list) {
  await writeFileLocked(usersFilePath, JSON.stringify(list, null, 2));
}
// Helper: normalize follow arrays
function ensureFollowArrays(u) {
  if (!u) return u;
  if (!Array.isArray(u.followers)) u.followers = [];
  if (!Array.isArray(u.following)) u.following = [];
  return u;
}
// Helper: find user by email (case-insensitive)
function findByEmail(users, email) {
  if (!email) return null;
  const lower = String(email).toLowerCase();
  return users.find((u) => (u.email || "").toLowerCase() === lower);
}

// Create user (enforce email OR mobile; ensure uniqueness; set defaults)
router.post("/", async (req, res) => {
  try {
    const body = req.body || {};
    let email = "";
    let mobile = "";
    
    // Validate and normalize inputs
    try {
      if (body.email) email = validateEmail(body.email);
      if (body.mobile) mobile = validatePhone(body.mobile);
    } catch (err) {
      if (err instanceof ValidationError) {
        return res.status(400).json({ error: err.field, message: err.message });
      }
      throw err;
    }
    
    if (!email && !mobile) {
      return res.status(400).json({ error: "email_or_mobile_required" });
    }
    
    // Use file locking for atomic read-modify-write
    const data = await fs.promises.readFile(usersFilePath, "utf8");
    const users = data ? JSON.parse(data) : [];
    const lower = (s) => String(s || "").toLowerCase();
    const normalizePhone = (s) => String(s || "").replace(/\D/g, "");
    if (email && users.find((u) => lower(u.email) === lower(email))) {
      return res.status(409).json({ error: "email_exists" });
    }
    if (
      mobile &&
      users.find((u) => normalizePhone(u.mobile) === normalizePhone(mobile))
    ) {
      return res.status(409).json({ error: "mobile_exists" });
    }
    // Username: keep provided or derive a unique one
    let username = (body.username || "").trim();
    if (!username) {
      const base =
        (
          body.name?.trim() ||
          (email ? email.split("@")[0] : mobile.slice(-7)) ||
          "user"
        )
          .replace(/\W+/g, "")
          .toLowerCase() || "user";
      username = base;
      let i = 1;
      while (users.some((u) => u.username === username))
        username = `${base}${i++}`;
    } else {
      try {
        username = validateUsername(username);
      } catch (err) {
        if (err instanceof ValidationError) {
          return res.status(400).json({ error: err.field, message: err.message });
        }
        throw err;
      }
      if (users.some((u) => u.username === username)) {
        return res.status(409).json({ error: "username_exists" });
      }
    }
    const newUser = {
      id: body.id || uuidv4(),
      name: body.name || "",
      username,
      email: email || undefined,
      mobile: mobile || undefined,
      // Keep legacy single-role for backward compatibility, but prefer roles[]
      role: body.role || body.userRole || undefined,
      roles: Array.isArray(body.roles) ? body.roles : [],
      // Explicit user type (real | legal)
      type: body.type === "legal" ? "legal" : "real",
      isLegalRepresentative: !!body.isLegalRepresentative,
      orgId: body.orgId || undefined,
      bio: typeof body.bio === "string" ? body.bio : "",
      address: body.address || undefined,
      socials: body.socials || undefined,
      location: body.location || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    users.push(newUser);
    await fs.promises.writeFile(usersFilePath, JSON.stringify(users, null, 2));
    res.json(newUser);
  } catch (err) {
    res.status(500).json({ error: "?????? ???? ?????????? ??????????" });
  }
});

// Public users listing
router.get("/public", (req, res) => {
  fs.readFile(usersFilePath, "utf8", (err, data) => {
    if (err)
      return res.status(500).json({ message: "Error reading users file" });
    try {
      const users = data ? JSON.parse(data) : [];
      res.json(users);
    } catch (parseError) {
      res.status(500).json({ message: "Error processing user data" });
    }
  });
});

// Get followers of a user
router.get("/:id/followers", async (req, res) => {
  try {
    const users = await loadUsers();
    const user = users.find((u) => u.id === req.params.id);
    if (!user) return res.status(404).json({ error: "user_not_found" });
    ensureFollowArrays(user);
    const followers = user.followers
      .map((fid) => users.find((u) => u.id === fid))
      .filter(Boolean);
    return res.json({ count: followers.length, followers });
  } catch (e) {
    return res.status(500).json({ error: "server_error" });
  }
});

// Get following list of a user
router.get("/:id/following", async (req, res) => {
  try {
    const users = await loadUsers();
    const user = users.find((u) => u.id === req.params.id);
    if (!user) return res.status(404).json({ error: "user_not_found" });
    ensureFollowArrays(user);
    const following = user.following
      .map((fid) => users.find((u) => u.id === fid))
      .filter(Boolean);
    return res.json({ count: following.length, following });
  } catch (e) {
    return res.status(500).json({ error: "server_error" });
  }
});

// Follow a user (current authenticated user follows targetId)
router.post("/follow/:targetId", authenticateToken, async (req, res) => {
  try {
    const users = await loadUsers();
    const requesterEmail = req.user?.email;
    const me = ensureFollowArrays(findByEmail(users, requesterEmail));
    if (!me) return res.status(401).json({ error: "unauthorized" });
    const targetId = req.params.targetId;
    if (me.id === targetId)
      return res.status(400).json({ error: "cannot_follow_self" });
    const target = ensureFollowArrays(users.find((u) => u.id === targetId));
    if (!target) return res.status(404).json({ error: "target_not_found" });
    // Add relationships idempotently
    if (!me.following.includes(target.id)) me.following.push(target.id);
    if (!target.followers.includes(me.id)) target.followers.push(me.id);
    await saveUsers(users);
    return res.json({ success: true, followerId: me.id, targetId: target.id });
  } catch (e) {
    return res.status(500).json({ error: "server_error" });
  }
});

// Unfollow a user (current authenticated user unfollows targetId)
router.delete("/follow/:targetId", authenticateToken, async (req, res) => {
  try {
    const users = await loadUsers();
    const requesterEmail = req.user?.email;
    const me = ensureFollowArrays(findByEmail(users, requesterEmail));
    if (!me) return res.status(401).json({ error: "unauthorized" });
    const targetId = req.params.targetId;
    const target = ensureFollowArrays(users.find((u) => u.id === targetId));
    if (!target) return res.status(404).json({ error: "target_not_found" });
    me.following = (me.following || []).filter((id) => id !== target.id);
    target.followers = (target.followers || []).filter((id) => id !== me.id);
    await saveUsers(users);
    return res.json({ success: true, followerId: me.id, targetId: target.id });
  } catch (e) {
    return res.status(500).json({ error: "server_error" });
  }
});

// Authenticated users listing
router.get("/", authenticateToken, async (req, res) => {
  try {
    const { type, role, search, page, size } = req.query || {};
    const raw = await fs.promises.readFile(usersFilePath, "utf8");
    let users = raw ? JSON.parse(raw) : [];
    const lower = (s) => String(s || "").toLowerCase();
// Validate type and role
    if (type && !['real', 'legal'].includes(type)) {
        return res.status(400).json({ error: "Invalid user type" });
    }

    if (role && typeof role !== 'string') {
        return res.status(400).json({ error: "Invalid role format" });
    }

    // Validate pagination parameters
    const pageNum = parseInt(page, 10);
    const sizeNum = parseInt(size, 10);
    if (page && (isNaN(pageNum) || pageNum < 1)) {
        return res.status(400).json({ error: "Page must be a positive integer" });
    }

    if (size && (isNaN(sizeNum) || sizeNum < 1)) {
        return res.status(400).json({ error: "Size must be a positive integer" });
    }
    // Filter by type (real|legal)
    if (type && (type === "real" || type === "legal")) {
      users = users.filter((u) => String(u.type || "real") === type);
    }
    // Filter by roles (comma-separated)
    if (role) {
      const roles = String(role)
        .split(",")
        .map((r) => r.trim())
        .filter(Boolean);
      if (roles.length)
        users = users.filter((u) => {
          const ur = Array.isArray(u.roles) ? u.roles : [];
          return roles.every((r) => ur.includes(r));
        });
    }
    // Text search on name/email/username
    if (search) {
      const q = lower(search);
      users = users.filter(
        (u) =>
          lower(u.name).includes(q) ||
          lower(u.email || "").includes(q) ||
          lower(u.username || "").includes(q)
      );
    }
    
    // If pagination params provided, return paginated response; otherwise return full array
    const hasPagination = page !== undefined && page !== null && String(page).trim() !== '';
    if (hasPagination) {
      // Paging
      const p = Math.max(1, parseInt(page || "1", 10));
      const s = Math.max(1, parseInt(size || "50", 10));
      const start = (p - 1) * s;
      const items = users.slice(start, start + s);
      return res.json({ items, total: users.length, page: p, size: s });
    } else {
      // Return simple array for backward compatibility with consumers
      return res.json(users);
    }
  } catch (e) {
    return res.status(500).json({ message: "Error processing user data" });
  }
});

// Public search endpoint for userinput component (no auth)
router.get("/search", async (req, res) => {
  try {
    const { query } = req.query || {};
    const raw = await fs.promises.readFile(usersFilePath, "utf8");
    let users = raw ? JSON.parse(raw) : [];
    const q = String(query || "").trim().toLowerCase();
    if (q) {
      users = users.filter(
        (u) =>
          String(u.name || "").toLowerCase().includes(q) ||
          String(u.email || "").toLowerCase().includes(q) ||
          String(u.username || "").toLowerCase().includes(q)
      );
    }
    // Limit result set for typeahead
    return res.json(users.slice(0, 50));
  } catch (e) {
    return res.status(500).json({ error: "server_error" });
  }
});

// Get user by id
router.get("/:id", async (req, res) => {
  const userId = req.params.id;
  try {
    const data = await fs.promises.readFile(usersFilePath, "utf8");
    const users = data ? JSON.parse(data) : [];
    const user = users.find((p) => p.id === userId);
    if (user) {
      ensureFollowArrays(user);
      res.json(user);
    }
    else res.status(404).send("User not found");
  } catch (err) {
    res.status(500).json({ error: "Error processing user data" });
  }
});

// Delete user
router.delete("/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const data = await fs.promises.readFile(usersFilePath, "utf8");
    let users = JSON.parse(data || "[]");
    users = users.filter((user) => user.id !== id);
    await fs.promises.writeFile(usersFilePath, JSON.stringify(users, null, 2));
    res.status(200).json({ message: "User deleted successfully!" });
  } catch (err) {
    res.status(500).json({ error: "Error processing the user data" });
  }
});

// Update role (Admin only)
router.patch("/:id/role", authenticateToken, async (req, res) => {
  try {
    const requester = req.user || {};
    if (!requester.role || requester.role.toLowerCase() !== "admin") {
      return res.status(403).json({ error: "forbidden_not_admin" });
    }
    const { id } = req.params;
    const { role } = req.body || {};
    if (!role || typeof role !== "string") {
      return res.status(400).json({ error: "role_required" });
    }
    const raw = await fs.promises.readFile(usersFilePath, "utf8");
    const users = raw ? JSON.parse(raw) : [];
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return res.status(404).json({ error: "user_not_found" });
    users[idx].role = role;
    users[idx].updatedAt = new Date().toISOString();
    await fs.promises.writeFile(usersFilePath, JSON.stringify(users, null, 2));
    res.json({ success: true, user: users[idx] });
  } catch (e) {
    res.status(500).json({ error: "internal_error" });
  }
});

// Update Bio (owner or admin)
router.patch("/:id/bio", authenticateToken, async (req, res) => {
  try {
    const requester = req.user || {};
    const { id } = req.params;
    let { bio } = req.body || {};
    if (bio === undefined)
      return res.status(400).json({ error: "bio_required" });
    if (typeof bio !== "string") bio = String(bio || "");
    bio = bio.trim();
    if (bio.length > 1200) bio = bio.slice(0, 1200).trim();
    const raw = await fs.promises.readFile(usersFilePath, "utf8");
    const users = raw ? JSON.parse(raw) : [];
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return res.status(404).json({ error: "User not found" });

    // Store old data for change analysis
    const oldUser = JSON.parse(JSON.stringify(users[idx]));
    const target = users[idx];
    const isAdmin = requester.role && requester.role.toLowerCase() === "admin";
    const isOwner =
      requester.email &&
      (requester.email === target.email || requester.email === target.username);
    if (!isAdmin && !isOwner)
      return res.status(403).json({ error: "forbidden" });
    target.bio = bio;
    target.updatedAt = new Date().toISOString();
    users[idx] = target;
    await fs.promises.writeFile(usersFilePath, JSON.stringify(users, null, 2));
    res.json({ success: true, bio: target.bio });
  } catch (e) {
    res.status(500).json({ error: "internal_error" });
  }
});

// Update Profile (owner or admin)
router.patch("/:id/profile", authenticateToken, async (req, res) => {
  try {
    const requester = req.user || {};
    const { id } = req.params;
    // Support nested payload in { user: { ... } } or direct fields
    const payload =
      req.body && typeof req.body.user === "object" && !Array.isArray(req.body.user)
        ? req.body.user
        : req.body || {};
    let {
      bio,
      address,
      socials,
      location,
      name,
      username,
      email,
      mobile,
      type,
      hideEmail,
      hideMobile,
      hideAddress,
      hideLocation,
      education,
      courses,
      certifications,
    } = payload;

    const raw = await fs.promises.readFile(usersFilePath, "utf8");
    const users = raw ? JSON.parse(raw) : [];
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return res.status(404).json({ error: "user_not_found" });

    // Store old data for change analysis
    const oldUser = JSON.parse(JSON.stringify(users[idx]));
    const target = users[idx];
    const isAdmin = requester.role && requester.role.toLowerCase() === "admin";
    const isOwner =
      requester.email &&
      (requester.email === target.email || requester.email === target.username);
    if (!isAdmin && !isOwner)
      return res.status(403).json({ error: "forbidden" });
    let changed = false;
    let emailChanged = false;
    if (bio !== undefined) {
      if (typeof bio !== "string") bio = String(bio || "");
      bio = bio.trim();
      if (bio.length > 1200) bio = bio.slice(0, 1200).trim();
      if (target.bio !== bio) {
        target.bio = bio;
        changed = true;
      }
    }
    if (address !== undefined) {
      // Support both string and structured object { country, city, addressLine }
      if (address && typeof address === "object" && !Array.isArray(address)) {
        const norm = {
          country:
            address.country == null ? "" : String(address.country).trim(),
          city: address.city == null ? "" : String(address.city).trim(),
          addressLine:
            address.addressLine == null
              ? ""
              : String(address.addressLine).trim(),
        };
        const prev = target.address;
        const equal = (() => {
          if (!prev || typeof prev !== "object" || Array.isArray(prev))
            return false;
          return (
            (prev.country || "") === norm.country &&
            (prev.city || "") === norm.city &&
            (prev.addressLine || "") === norm.addressLine
          );
        })();
        if (!equal) {
          target.address = norm;
          changed = true;
        }
      } else {
        let addrStr = address == null ? "" : String(address);
        addrStr = addrStr.trim();
        if (target.address !== addrStr) {
          target.address = addrStr;
          changed = true;
        }
      }
    }
    if (socials && typeof socials === "object" && !Array.isArray(socials)) {
      target.socials =
        target.socials &&
        typeof target.socials === "object" &&
        !Array.isArray(target.socials)
          ? target.socials
          : {};
      const allowed = [
        "website",
        "linkedin",
        "github",
        "twitter",
        "instagram",
        "telegram",
      ];
      for (const key of allowed) {
        if (socials[key] !== undefined) {
          let v = socials[key];
          if (typeof v !== "string") v = v == null ? "" : String(v);
          v = v.trim();
          if (target.socials[key] !== v) {
            target.socials[key] = v;
            changed = true;
          }
        }
      }
    }
    if (location && typeof location === "object" && !Array.isArray(location)) {
      const latRaw = location.lat;
      const lngRaw = location.lng;
      const lat =
        latRaw == null || isNaN(Number(latRaw)) ? null : Number(latRaw);
      const lng =
        lngRaw == null || isNaN(Number(lngRaw)) ? null : Number(lngRaw);
      const inRange = (x, min, max) => x === null || (x >= min && x <= max);
      if (!inRange(lat, -90, 90) || !inRange(lng, -180, 180))
        return res.status(400).json({ error: "invalid_location" });
      const nextLoc = { lat, lng };
      const curLoc =
        target.location &&
        typeof target.location === "object" &&
        !Array.isArray(target.location)
          ? target.location
          : { lat: null, lng: null };
      if (curLoc.lat !== nextLoc.lat || curLoc.lng !== nextLoc.lng) {
        target.location = nextLoc;
        changed = true;
      }
    }
    if (name !== undefined) {
      if (name == null) name = "";
      if (typeof name !== "string") name = String(name);
      const trimmed = name.trim();
      if ((target.name || "") !== trimmed) {
        target.name = trimmed;
        changed = true;
      }
    }
    if (username !== undefined) {
      if (username == null) username = "";
      if (typeof username !== "string") username = String(username);
      const trimmed = username.trim();
      if (trimmed.length === 0)
        return res.status(400).json({ error: "username_required" });
      if (!/^[a-zA-Z0-9_.-]+$/.test(trimmed))
        return res.status(400).json({ error: "invalid_username" });
      const exists = users.find(
        (u, i) =>
          i !== idx &&
          typeof u.username === "string" &&
          u.username.toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) return res.status(409).json({ error: "username_taken" });
      if ((target.username || "").toLowerCase() !== trimmed.toLowerCase()) {
        target.username = trimmed;
        changed = true;
      }
    }
    // Update user type (real | legal)
    if (type !== undefined) {
      const normType = String(type) === "legal" ? "legal" : "real";
      if (target.type !== normType) {
        target.type = normType;
        changed = true;
      }
    }
    if (email !== undefined) {
      if (email == null) email = "";
      if (typeof email !== "string") email = String(email);
      const trimmed = email.trim();
      if (trimmed.length === 0)
        return res.status(400).json({ error: "invalid_email" });
      const lower = trimmed.toLowerCase();
      const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRe.test(trimmed))
        return res.status(400).json({ error: "invalid_email" });
      const exists = users.find(
        (u, i) =>
          i !== idx &&
          typeof u.email === "string" &&
          u.email.toLowerCase() === lower
      );
      if (exists) return res.status(409).json({ error: "email_taken" });
      if ((target.email || "").toLowerCase() !== lower) {
        target.email = trimmed;
        changed = true;
        if (isOwner) emailChanged = true;
      }
    }

    // Handle mobile field
    if (mobile !== undefined) {
      if (mobile == null) mobile = "";
      if (typeof mobile !== "string") mobile = String(mobile);
      const trimmed = mobile.trim();
      if ((target.mobile || "") !== trimmed) {
        target.mobile = trimmed;
        changed = true;
      } else {
        console.log("[DEBUG] Mobile not changed, same value");
      }
    } else {
      console.log("[DEBUG] Mobile is undefined in request body");
    }

    // Handle hideEmail field
    if (hideEmail !== undefined) {
      const hideEmailBool = Boolean(hideEmail);
      if (target.hideEmail !== hideEmailBool) {
        target.hideEmail = hideEmailBool;
        changed = true;
      }
    }

    // Handle hideMobile field
    if (hideMobile !== undefined) {
      const hideMobileBool = Boolean(hideMobile);
      if (target.hideMobile !== hideMobileBool) {
        target.hideMobile = hideMobileBool;
        changed = true;
      }
    }

    // Handle hideAddress field
    if (hideAddress !== undefined) {
      const hideAddressBool = Boolean(hideAddress);
      if (target.hideAddress !== hideAddressBool) {
        target.hideAddress = hideAddressBool;
        changed = true;
      }
    } else {
      console.log("[DEBUG] hideAddress is undefined in request body");
    }

    // Handle hideLocation field
    if (hideLocation !== undefined) {

      const hideLocationBool = Boolean(hideLocation);
      if (target.hideLocation !== hideLocationBool) {

        target.hideLocation = hideLocationBool;
        changed = true;
      }
    } else {
      console.log("[DEBUG] hideLocation is undefined in request body");
    }

    // Handle education array
    if (education !== undefined) {
      if (education == null) education = [];
      if (!Array.isArray(education)) {
        return res.status(400).json({ error: "invalid_education" });
      }
      const sanitizeEdu = (e) => {
        const obj = e && typeof e === "object" && !Array.isArray(e) ? e : {};
        const out = {
          degree: obj.degree == null ? "" : String(obj.degree).trim(),
          field: obj.field == null ? "" : String(obj.field).trim(),
          institution: obj.institution == null ? "" : String(obj.institution).trim(),
          start: obj.start == null ? "" : String(obj.start).trim(),
          end: obj.end == null ? "" : String(obj.end).trim(),
          note: obj.note == null ? "" : String(obj.note).trim(),
        };
        if (Array.isArray(obj.images)) out.images = obj.images.slice();
        return out;
      };
      const nextEdu = education.map(sanitizeEdu);
      const prevEdu = Array.isArray(target.education) ? target.education : [];
      if (JSON.stringify(prevEdu) !== JSON.stringify(nextEdu)) {
        target.education = nextEdu;
        changed = true;
      }
    }

    // Handle courses array
    if (courses !== undefined) {
      if (courses == null) courses = [];
      if (!Array.isArray(courses)) {
        return res.status(400).json({ error: "invalid_courses" });
      }
      const sanitizeCourse = (c) => {
        const obj = c && typeof c === "object" && !Array.isArray(c) ? c : {};
        const out = {
          title: obj.title == null ? "" : String(obj.title).trim(),
          provider: obj.provider == null ? "" : String(obj.provider).trim(),
          date: obj.date == null ? "" : String(obj.date).trim(),
          note: obj.note == null ? "" : String(obj.note).trim(),
        };
        if (Array.isArray(obj.images)) out.images = obj.images.slice();
        return out;
      };
      const nextCourses = courses.map(sanitizeCourse);
      const prevCourses = Array.isArray(target.courses) ? target.courses : [];
      if (JSON.stringify(prevCourses) !== JSON.stringify(nextCourses)) {
        target.courses = nextCourses;
        changed = true;
      }
    }

    // Handle certifications array (also accept legacy 'certs')
    if (certifications !== undefined || payload.certs !== undefined) {
      let certsArr = certifications !== undefined ? certifications : payload.certs;
      if (certsArr == null) certsArr = [];
      if (!Array.isArray(certsArr)) {
        return res.status(400).json({ error: "invalid_certifications" });
      }
      const sanitizeCert = (c) => {
        const obj = c && typeof c === "object" && !Array.isArray(c) ? c : {};
        const out = {
          title: obj.title == null ? "" : String(obj.title).trim(),
          issuer: obj.issuer == null ? "" : String(obj.issuer).trim(),
          date: obj.date == null ? "" : String(obj.date).trim(),
          credentialId: obj.credentialId == null ? "" : String(obj.credentialId).trim(),
          credentialUrl: obj.credentialUrl == null ? "" : String(obj.credentialUrl).trim(),
          note: obj.note == null ? "" : String(obj.note).trim(),
        };
        if (Array.isArray(obj.images)) out.images = obj.images.slice();
        return out;
      };
      const nextCerts = certsArr.map(sanitizeCert);
      const prevCerts = Array.isArray(target.certifications)
        ? target.certifications
        : Array.isArray(target.certs)
        ? target.certs
        : [];
      if (JSON.stringify(prevCerts) !== JSON.stringify(nextCerts)) {
        target.certifications = nextCerts;
        // Optional: remove legacy field for consistency
        if (target.certs) delete target.certs;
        changed = true;
      }
    }

    if (changed) {
      target.updatedAt = new Date().toISOString();
      users[idx] = target;
      await fs.promises.writeFile(
        usersFilePath,
        JSON.stringify(users, null, 2)
      );

      // Analyze changes and create smart posts for significant user updates
      try {
        const changes = analyzeEntityChanges(oldUser, target, "user");
        // Only create posts for significant changes (not privacy settings)
        const significantChanges = changes.filter((change) =>
          ["TITLE_CHANGED", "DESCRIPTION_MAJOR_UPDATE", "MEDIA_ADDED"].includes(
            change.type
          )
        );

        for (const change of significantChanges) {
          await createSmartActivityPost(
            target.id,
            "user",
            id,
            change.type,
            change.data,
            target
          );
        }
      } catch (postError) {
        console.error("Failed to create smart activity posts:", postError);
        // Don't fail the update if posting fails
      }
    }
    if (emailChanged) {
      try {
        const newToken = jwt.sign(
          { email: target.email, role: target.role },
          secretKey,
          { expiresIn: "1h" }
        );
        return res.json({ success: true, user: target, token: newToken });
      } catch (_) {}
    }
    res.json({ success: true, user: target });
  } catch (e) {
    res.status(500).json({ error: "internal_error" });
  }
});

// Get user's inbox messages
router.get("/:id/inbox", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const requester = req.user || {};
    
    // Users can only see their own inbox
    if (requester.id !== id) {
      return res.status(403).json({ error: "forbidden" });
    }
    
    const rawInbox = await fs.promises.readFile(path.join(__dirname, "..", "data", "inbox.json"), "utf8");
    const inbox = rawInbox ? JSON.parse(rawInbox) : [];
    
    // Filter messages for this user
    let userMessages = inbox.filter(msg => 
      msg.toUserId === id || msg.participants?.includes(id)
    );
    
    // Sync projectAssignment and projectStakeholder items with projects
    const syncedMessages = await Promise.all(userMessages.map(async (message) => {
      if ((message.type === 'projectAssignment' || message.type === 'projectStakeholder') && 
          message.itemId && message.stakeholderId) {
        try {
          // Read projects to get current masking status
          const projectsPath = path.join(__dirname, "..", "data", "projects.json");
          const rawProjects = await fs.promises.readFile(projectsPath, "utf8");
          const projects = rawProjects ? JSON.parse(rawProjects) : [];
          
          const project = projects.find(p => String(p.id) === String(message.itemId));
          if (project) {
            let currentMasking = null;
            
            // Check in team array
            if (Array.isArray(project.team)) {
              const teamMember = project.team.find(m => String(m.id) === String(message.stakeholderId));
              if (teamMember && teamMember.assignment && teamMember.assignment.masking) {
                currentMasking = teamMember.assignment.masking;
              }
            }
            
            // Check in stakeholders array
            if (!currentMasking && Array.isArray(project.stakeholders)) {
              const stakeholder = project.stakeholders.find(s => String(s.id) === String(message.stakeholderId));
              if (stakeholder && stakeholder.assignment && stakeholder.assignment.masking) {
                currentMasking = stakeholder.assignment.masking;
              }
            }
            
            // Update inbox message if masking differs
            if (currentMasking && message.masking !== currentMasking) {
              return {
                ...message,
                masking: currentMasking,
                updatedAt: project.updatedAt || new Date().toISOString()
              };
            }
          }
        } catch (syncErr) {
          console.error("[inbox-sync] Error syncing project assignment:", syncErr);
        }
      }
      
      // Sync activity items with activities
      if (message.type === 'activity' && message.itemId && message.toUserId) {
        try {
          // Read activities to get current masking status
          const activitiesPath = path.join(__dirname, "..", "data", "activitys.json");
          const rawActivities = await fs.promises.readFile(activitiesPath, "utf8");
          const activities = rawActivities ? JSON.parse(rawActivities) : [];
          
          const activity = activities.find(a => String(a.id) === String(message.itemId));
          if (activity && Array.isArray(activity.assignments)) {
            // Find assignment by targetUserId and optionally by role
            const assignment = activity.assignments.find(a => {
              const userIdMatch = String(a.targetUserId) === String(message.toUserId);
              const roleMatch = !message.role || String(a.role || "").trim() === String(message.role).trim();
              return userIdMatch && roleMatch;
            });
            
            if (assignment && assignment.masking && message.masking !== assignment.masking) {
              return {
                ...message,
                masking: assignment.masking,
                updatedAt: activity.updatedAt || new Date().toISOString()
              };
            }
          }
        } catch (syncErr) {
          console.error("[inbox-sync] Error syncing activity assignment:", syncErr);
        }
      }
      
      return message;
    }));
    
    userMessages = syncedMessages;
    
    res.json(userMessages);
  } catch (error) {
    console.error("[ERROR] GET /users/:id/inbox failed:", error);
    res.status(500).json({ error: "internal_error" });
  }
});

// PATCH /users/:id/inbox/:messageId - Update message status and sync with entities
router.patch("/:id/inbox/:messageId", authenticateToken, async (req, res) => {
  try {
    const { id, messageId } = req.params;
    const requester = req.user || {};
    const { masking } = req.body || {};
    
    if (requester.id !== id) {
      return res.status(403).json({ error: "forbidden" });
    }
    
    if (!masking || !["pending", "public", "private", "masked", "rejected"].includes(masking)) {
      return res.status(400).json({ error: "invalid_status" });
    }
    
    // Update inbox message
    const inboxPath = path.join(__dirname, "..", "data", "inbox.json");
    const rawInbox = await fs.promises.readFile(inboxPath, "utf8");
    const inbox = rawInbox ? JSON.parse(rawInbox) : [];
    
    const messageIndex = inbox.findIndex(msg => msg.id === messageId);
    if (messageIndex === -1) {
      return res.status(404).json({ error: "message_not_found" });
    }
    
    const message = inbox[messageIndex];
    if (message.toUserId !== id) {
      return res.status(403).json({ error: "forbidden" });
    }
    
    // Update message masking status (don't save yet, will save at the end)
    inbox[messageIndex].masking = masking;
    
    // Sync with entities based on message type
    let entitySynced = false;
    
    if (message.type === 'projectAssignment' || message.type === 'projectStakeholder') {
      // Sync with project
      try {
        if (message.itemId && message.stakeholderId) {
          const synced = syncProjectAssignmentMasking(message.itemId, message.stakeholderId, masking);
          if (synced) {
            entitySynced = true;
          }
        }
      } catch (syncErr) {
        console.error("[usersRoutes] Error syncing project assignment masking:", syncErr);
      }
    } else if (message.type === 'activity') {
      // Sync with activity
      try {
        if (message.itemId && message.toUserId) {
          const synced = syncActivityAssignmentMasking(message.itemId, message.toUserId, masking, message.role);
          if (synced) {
            entitySynced = true;
          }
        }
      } catch (syncErr) {
        console.error("[usersRoutes] Error syncing activity assignment masking:", syncErr);
      }
    } else if (message.type === 'resource') {
      // Sync with resource
      try {
        if (message.itemId && message.toUserId) {
          const synced = syncResourceAssignmentMasking(message.itemId, message.toUserId, masking, message.role);
          if (synced) {
            entitySynced = true;
          }
        }
      } catch (syncErr) {
        console.error("[usersRoutes] Error syncing resource assignment masking:", syncErr);
      }
    } else {
      // For other message types (role assignments, etc.), sync with linkedUsers in legal entities
      const users = await loadUsers();
      let linkedUserUpdated = false;
      
      // Find all legal entities and update the user's status
      for (const legalUser of users.filter(u => u.type === 'legal')) {
        if (Array.isArray(legalUser.linkedUsers)) {
          // For messages with roles array, match specific roles
          if (Array.isArray(message.roles)) {
            const linkedUserIndex = legalUser.linkedUsers.findIndex(
              link => link.id === id && message.roles.includes(link.role)
            );
            
            if (linkedUserIndex !== -1) {
              legalUser.linkedUsers[linkedUserIndex].status = masking;
              linkedUserUpdated = true;
            }
          } else if (message.role) {
            // For messages with single role
            const linkedUserIndex = legalUser.linkedUsers.findIndex(
              link => link.id === id && link.role === message.role
            );
            
            if (linkedUserIndex !== -1) {
              legalUser.linkedUsers[linkedUserIndex].status = masking;
              linkedUserUpdated = true;
            } else {
              // If user not found in linkedUsers, create a new entry
              const targetUser = users.find(u => u.id === id);
              if (targetUser) {
                legalUser.linkedUsers.push({
                  id: id,
                  name: targetUser.name || targetUser.username,
                  email: targetUser.email,
                  role: message.role,
                  status: masking,
                  addedAt: new Date().toISOString()
                });
                linkedUserUpdated = true;
              }
            }
          } else {
            // For messages without roles, update all linked entries for this user
            const linkedUserIndices = legalUser.linkedUsers
              .map((link, index) => link.id === id ? index : -1)
              .filter(index => index !== -1);
            
            linkedUserIndices.forEach(index => {
              legalUser.linkedUsers[index].status = masking;
              linkedUserUpdated = true;
            });
          }
        }
      }
      
      // Save users if linkedUsers were updated
      if (linkedUserUpdated) {
        await saveUsers(users);
      }
    }
    
    // Save inbox
    await fs.promises.writeFile(inboxPath, JSON.stringify(inbox, null, 2));
    
    res.json({ 
      success: true, 
      message: inbox[messageIndex],
      entitySynced
    });
    
  } catch (error) {
    console.error("[ERROR] PATCH /users/:id/inbox/:messageId failed:", error);
    res.status(500).json({ error: "internal_error" });
  }
});

// Add message to user's inbox
router.post("/:id/inbox", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const requester = req.user || {};
    const payload = req.body || {};
    
    // Only allow system messages (role_assignment) or allow users to send to their own inbox
    if (requester.id !== id && payload.type !== "role_assignment") {
      return res.status(403).json({ error: "forbidden" });
    }
    
    const inboxPath = path.join(__dirname, "..", "data", "inbox.json");
    const rawInbox = await fs.promises.readFile(inboxPath, "utf8");
    const inbox = rawInbox ? JSON.parse(rawInbox) : [];
    
    const newMessage = {
      id: Date.now().toString(),
      type: payload.type || "dm",
      toEmail: requester.email,
      toUserId: id,
      fromEmail: requester.email,
      fromUserId: requester.id,
      message: payload.message,
      masking: payload.masking || "public",
      createdAt: new Date().toISOString(),
      readBy: [requester.id]
    };
    
    inbox.push(newMessage);
    await fs.promises.writeFile(inboxPath, JSON.stringify(inbox, null, 2));
    
    res.json({ success: true, message: newMessage });
  } catch (error) {
    console.error("[ERROR] POST /users/:id/inbox failed:", error);
    res.status(500).json({ error: "internal_error", details: error.message });
  }
});

// Update role status for linked user
router.patch("/:id/update-role-status", authenticateToken, async (req, res) => {
  try {
    const requester = req.user || {};
    const { id } = req.params;
    const { targetUserId, role, status } = req.body; // status: "approved" or "rejected"
    const raw = await fs.promises.readFile(usersFilePath, "utf8");
    const users = raw ? JSON.parse(raw) : [];
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return res.status(404).json({ error: "user_not_found" });

    const target = users[idx];
    
    // User can only update their own role status
    if (requester.id !== targetUserId) {
      return res.status(403).json({ error: "forbidden" });
    }

    let changed = false;

    // Update role status in linkedUsers - find the specific entry with matching role and targetUserId
    if (targetUserId && target.linkedUsers) {
      const linkedUserIndex = target.linkedUsers.findIndex(u => 
        u.id === targetUserId && u.role === role
      );
      
      if (linkedUserIndex >= 0) {
        target.linkedUsers[linkedUserIndex].status = status;
        target.linkedUsers[linkedUserIndex].updatedAt = new Date().toISOString();
        changed = true;
      }
    }

    if (changed) {
      target.updatedAt = new Date().toISOString();
      users[idx] = target;
      await fs.promises.writeFile(usersFilePath, JSON.stringify(users, null, 2));
    }

    res.json({ success: true, user: target });
  } catch (e) {
    console.error("[ERROR] PATCH /users/:id/update-role-status failed:", e);
    res.status(500).json({ error: "internal_error" });
  }
});

// Remove user from legal user's linkedUsers
router.patch("/:id/remove-linked-user", authenticateToken, async (req, res) => {
  try {
    const requester = req.user || {};
    const { id } = req.params;
    const { targetUserId, role } = req.body; // Optional: remove specific role only
    const raw = await fs.promises.readFile(usersFilePath, "utf8");
    const users = raw ? JSON.parse(raw) : [];
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return res.status(404).json({ error: "user_not_found" });

    const target = users[idx];
    const isAdmin = requester.role && requester.role.toLowerCase() === "admin";
    const isOwner = requester.email && (requester.email === target.email || requester.email === target.username);
    
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ error: "forbidden" });
    }

    let changed = false;

    // Remove user or specific role from linkedUsers
    if (targetUserId && target.linkedUsers) {
      const initialLength = target.linkedUsers.length;
      
      if (role) {
        // Remove specific role entry
        target.linkedUsers = target.linkedUsers.filter(u => !(u.id === targetUserId && u.role === role));
      } else {
        // Remove all entries for this user
        target.linkedUsers = target.linkedUsers.filter(u => u.id !== targetUserId);
      }
      
      if (target.linkedUsers.length !== initialLength) {
        changed = true;
        
        // Also clean up the removed user's orgId and remove roles field completely
        const removedUserIdx = users.findIndex((u) => u.id === targetUserId);
        if (removedUserIdx !== -1) {
          users[removedUserIdx].orgId = null;
          delete users[removedUserIdx].roles; // Remove roles field completely
        }
      }
    }

    if (changed) {
      target.updatedAt = new Date().toISOString();
      users[idx] = target;
      await fs.promises.writeFile(usersFilePath, JSON.stringify(users, null, 2));
    }

    res.json({ success: true, user: target });
  } catch (e) {
    console.error("[ERROR] PATCH /users/:id/remove-linked-user failed:", e);
    res.status(500).json({ error: "internal_error" });
  }
});

// General user update (for roles, orgId, roleStart, roleEnd)
router.patch("/:id", authenticateToken, async (req, res) => {
  try {
    const requester = req.user || {};
    const { id } = req.params;
    const payload = req.body || {};
    const { roles, orgId, roleStart, roleEnd, targetUserId } = payload;
    const raw = await fs.promises.readFile(usersFilePath, "utf8");
    const users = raw ? JSON.parse(raw) : [];
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return res.status(404).json({ error: "user_not_found" });

    const target = users[idx];
    const isAdmin = requester.role && requester.role.toLowerCase() === "admin";
    const isOwner = requester.email && (requester.email === target.email || requester.email === target.username);
    
    if (!isAdmin && !isOwner) {
      return res.status(403).json({ error: "forbidden" });
    }

    let changed = false;

    // NEW LOGIC: Add user to legal user's linkedUsers
    if (targetUserId && roles && orgId) {
      // This is a request to add a user to an organization
      const targetUserIdx = users.findIndex((u) => u.id === targetUserId);
      if (targetUserIdx === -1) return res.status(404).json({ error: "target_user_not_found" });
      
      const targetUser = users[targetUserIdx];
      
      // Initialize linkedUsers array if it doesn't exist
      if (!target.linkedUsers) {
        target.linkedUsers = [];
      }
      
      // Check if user is already linked
      const existingLinkIndex = target.linkedUsers.findIndex(u => u.id === targetUserId);
            
      if (existingLinkIndex >= 0) {
        // For existing users, add new roles as separate entries
        const existingRoles = target.linkedUsers
          .filter(u => u.id === targetUserId)
          .map(u => u.role);
        
        const newRoles = roles.filter(r => !existingRoles.includes(r));
 
        // Add each new role as a separate entry
        for (const role of newRoles) {
          target.linkedUsers.push({
            id: targetUserId,
            name: targetUser.name || targetUser.username,
            email: targetUser.email,
            role: role,
            status: "pending",
            addedAt: new Date().toISOString()
          });
        }
        
        // Send notification message and email to the assigned user for new roles
        if (newRoles.length > 0) {
          await sendRoleAssignmentNotification(targetUser, target.name || target.username, newRoles, "pending");
        }
      } else {
        // Add new user to linkedUsers - create separate entry for each role
        for (const role of roles) {
          target.linkedUsers.push({
            id: targetUserId,
            name: targetUser.name || targetUser.username,
            email: targetUser.email,
            role: role,
            status: "pending", // pending, approved, rejected
            addedAt: new Date().toISOString()
          });
        }
        
        await sendRoleAssignmentNotification(targetUser, target.name || target.username, roles, "pending");
      }
      
      // Also update target user's orgId and remove roles field completely
      targetUser.orgId = null;
      delete targetUser.roles; // Remove roles field completely
      
      changed = true;
    } else {
      // OLD LOGIC: Handle direct roles assignment (backward compatibility)
      if (roles !== undefined) {
        if (!Array.isArray(roles)) {
          return res.status(400).json({ error: "invalid_roles" });
        }
        const cleanRoles = roles.map(r => r == null ? "" : String(r).trim()).filter(r => r.length > 0);
        if (JSON.stringify(target.roles || []) !== JSON.stringify(cleanRoles)) {
          target.roles = cleanRoles;
          // Keep legacy single role for backward compatibility but don't override authentication role
          if (!target.role || (target.role !== "admin" && target.role !== "user")) {
            target.role = cleanRoles.length > 0 ? cleanRoles[0] : undefined;
          }
          changed = true;
        }
      }
    }

    // Handle orgId (organization assignment)
    if (orgId !== undefined) {
      const orgIdStr = orgId == null ? null : String(orgId).trim();
      if (orgIdStr === "") {
        orgIdStr = null;
      }
      if (target.orgId !== orgIdStr) {
        target.orgId = orgIdStr;
        changed = true;
      }
    }

    if (changed) {
      target.updatedAt = new Date().toISOString();
      users[idx] = target;
      await fs.promises.writeFile(usersFilePath, JSON.stringify(users, null, 2));
    }

    res.json({ success: true, user: target });
  } catch (e) {
    console.error("[ERROR] PATCH /users/:id failed:", e);
    res.status(500).json({ error: "internal_error" });
  }
});

// Upload / change avatar
router.post("/:id/avatar", uploadAvatar.single("avatar"), async (req, res) => {
  const { id } = req.params;
  try {
    const raw = await fs.promises.readFile(usersFilePath, "utf8");
    const users = raw ? JSON.parse(raw) : [];
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return res.status(404).json({ error: "user_not_found" });
    if (!req.file) return res.status(400).json({ error: "file_required" });
    // Keep references to previous avatar files to delete after successful update
    const prevAvatarRel = users[idx].avatar;
    const prevThumbRel = users[idx].avatarThumb;
    const mime = req.file.mimetype;
    const raster = !/svg\+xml$/i.test(mime);
    const parsed = path.parse(req.file.filename);
    // Ensure user-specific folder exists for avatar outputs
    const userFolder = path.join(UPLOADS_DIR, "users", id);
    ensureDir(userFolder);
    const originalRel = `/uploads/users/${id}/${req.file.filename}`;
    let finalAvatarRel = originalRel;
    let thumbRel = null;
    const sizeParam = parseInt((req.query.size || "").toString(), 10);
    const maxSize =
      Number.isFinite(sizeParam) && sizeParam >= 32 && sizeParam <= 1024
        ? sizeParam
        : 128;
    const qualityParam = parseInt((req.query.quality || "").toString(), 10);
    const quality =
      Number.isFinite(qualityParam) && qualityParam >= 40 && qualityParam <= 100
        ? qualityParam
        : 85;
    if (raster) {
      try {
        const mainName = `${parsed.name}_main.webp`;
        const mainFull = path.join(userFolder, mainName);
        {
          const sharp = await getSharp();
          await sharp(req.file.path)
            .resize({
              width: 1024,
              height: 1024,
              fit: "inside",
              withoutEnlargement: true,
            })
            .webp({ quality })
            .toFile(mainFull);
        }
        finalAvatarRel = `/uploads/users/${id}/${mainName}`;
        const thumbName = `${parsed.name}_thumb_${maxSize}.webp`;
        const thumbFull = path.join(userFolder, thumbName);
        {
          const sharp = await getSharp();
          await sharp(req.file.path)
            .resize(maxSize, maxSize, {
              fit: "inside",
              background: { r: 255, g: 255, b: 255, alpha: 0 },
            })
            .webp({ quality })
            .toFile(thumbFull);
        }
        thumbRel = `/uploads/users/${id}/${thumbName}`;
      } catch (e2) {
        console.error("webp/thumbnail generation failed", e2);
      }
    }
    users[idx].avatar = finalAvatarRel;
    if (thumbRel) users[idx].avatarThumb = thumbRel;
    else delete users[idx].avatarThumb;
    users[idx].avatarUpdatedAt = new Date().toISOString();
    await fs.promises.writeFile(usersFilePath, JSON.stringify(users, null, 2));

    // Best-effort cleanup of previous avatar files (avoid deleting newly created files)
    try {
      const toDelete = [prevAvatarRel, prevThumbRel]
        .filter(Boolean)
        .filter((rel) => rel !== finalAvatarRel && rel !== thumbRel);
      for (const rel of toDelete) {
        if (typeof rel === "string") {
          const fileName = rel.replace(/^\/uploads\//, "");
          const full = path.join(UPLOADS_DIR, fileName);
          if (fs.existsSync(full)) {
            try {
              await fs.promises.unlink(full);
            } catch (_) {}
          }
        }
      }
    } catch (_) {}
    return res.json({
      success: true,
      avatar: finalAvatarRel,
      avatarThumb: users[idx].avatarThumb || null,
      size: maxSize,
      quality,
    });
  } catch (e) {
    const msg =
      e.message === "unsupported_file_type"
        ? "unsupported_file_type"
        : "server_error";
    return res.status(500).json({ error: msg });
  }
});

// Delete avatar & thumbnail
router.delete("/:id/avatar", async (req, res) => {
  const { id } = req.params;
  try {
    const raw = await fs.promises.readFile(usersFilePath, "utf8");
    const users = raw ? JSON.parse(raw) : [];
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return res.status(404).json({ error: "user_not_found" });
    const { avatar, avatarThumb } = users[idx];
    const toDelete = [avatar, avatarThumb].filter(Boolean);
    for (const rel of toDelete) {
      try {
        if (typeof rel === "string") {
          const fileName = rel.replace(/^\/uploads\//, "");
          const full = path.join(UPLOADS_DIR, fileName);
          if (fs.existsSync(full)) await fs.promises.unlink(full);
        }
      } catch (_) {}
    }
    delete users[idx].avatar;
    delete users[idx].avatarThumb;
    users[idx].avatarUpdatedAt = new Date().toISOString();
    await fs.promises.writeFile(usersFilePath, JSON.stringify(users, null, 2));
    return res.json({ success: true });
  } catch (e) {
    return res.status(500).json({ error: "server_error" });
  }
});

// Delete a user document image from education/courses/certifications
router.delete("/:id/doc", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const section = String(req.query.section || req.body?.section || "").trim();
    const entryIndex = parseInt(String(req.query.entry || req.body?.entry || "0"), 10);
    const url = String(req.query.url || req.body?.url || "").trim();
    if (!section || !["education", "courses", "certifications"].includes(section)) {
      return res.status(400).json({ error: "invalid_section" });
    }
    if (!url || !/\/uploads\//.test(url)) {
      return res.status(400).json({ error: "invalid_url" });
    }
    const raw = await fs.promises.readFile(usersFilePath, "utf8");
    const users = raw ? JSON.parse(raw) : [];
    const idx = users.findIndex((u) => String(u.id) === String(id));
    if (idx === -1) return res.status(404).json({ error: "user_not_found" });
    const list = (() => {
      if (section === "education") return Array.isArray(users[idx].education) ? users[idx].education : [];
      if (section === "courses") return Array.isArray(users[idx].courses) ? users[idx].courses : [];
      return Array.isArray(users[idx].certifications) ? users[idx].certifications : (Array.isArray(users[idx].certs) ? users[idx].certs : []);
    })();
    const entry = list[entryIndex];
    if (!entry || typeof entry !== "object") return res.status(404).json({ error: "entry_not_found" });
    const imgs = Array.isArray(entry.images) ? entry.images : [];
    const targetIdx = imgs.findIndex((it) => (typeof it === "string" ? it === url : it?.url === url));
    if (targetIdx === -1) return res.status(404).json({ error: "doc_not_found" });
    const [removed] = imgs.splice(targetIdx, 1);
    entry.images = imgs;
    users[idx].updatedAt = new Date().toISOString();
    await fs.promises.writeFile(usersFilePath, JSON.stringify(users, null, 2));
    try {
      const rel = (typeof removed === "string" ? removed : removed?.url || "").replace(/^\/uploads\//, "");
      const full = path.join(UPLOADS_DIR, rel);
      if (fs.existsSync(full)) await fs.promises.unlink(full);
    } catch (_) {}
    return res.json({ success: true });
  } catch (e) {
    return res.status(500).json({ error: "server_error" });
  }
});

// Create placeholder user (for team member addition)
router.post("/create-placeholder", authenticateToken, async (req, res) => {
  try {
    const { username, email, mobile } = req.body;

    if (!username || !username.trim()) {
      return res.status(400).json({ error: "username_required" });
    }
    if (!email || !email.trim()) {
      return res.status(400).json({ error: "email_required" });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({ error: "invalid_email_format" });
    }

    const users = await loadUsers();
    const lower = (s) => String(s || "").toLowerCase();

    // Check if username already exists
    if (users.find((u) => lower(u.username) === lower(username.trim()))) {
      return res.status(409).json({ error: "username_already_exists" });
    }

    // Check if email already exists
    if (users.find((u) => lower(u.email) === lower(email.trim()))) {
      return res.status(409).json({ error: "email_already_exists" });
    }

    // Check if mobile already exists (if provided)
    if (mobile && mobile.trim()) {
      if (users.find((u) => u.mobile === mobile.trim())) {
        return res.status(409).json({ error: "mobile_already_exists" });
      }
    }

    // Create new user
    const newUser = {
      id: uuidv4(),
      username: username.trim(),
      email: email.trim(),
      ...(mobile && mobile.trim() ? { mobile: mobile.trim() } : {}),
      role: "user",
      createdAt: new Date().toISOString(),
      followers: [],
      following: [],
      isPlaceholder: true, // Mark as placeholder user
    };

    users.push(newUser);
    await saveUsers(users);

    return res.status(201).json({
      user: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        mobile: newUser.mobile,
      },
    });
  } catch (e) {
    console.error("create-placeholder error:", e);
    return res.status(500).json({ error: "server_error" });
  }
});

// Get latest avatar (thumb version)
router.get("/:id/avatar-thumb", async (req, res) => {
  try {
    const { id } = req.params;
    const userDir = path.join(UPLOADS_DIR, "users", id);

    if (!fs.existsSync(userDir)) {
      return res.status(404).json({ error: "User directory not found" });
    }

    // Find the latest thumb avatar file
    const files = fs.readdirSync(userDir);
    const thumbFiles = files.filter((f) => f.includes("_thumb_128.webp"));

    if (thumbFiles.length === 0) {
      return res.status(404).json({ error: "No thumb avatar found" });
    }

    // Sort by timestamp (assuming format includes timestamp)
    const latestThumb = thumbFiles.sort((a, b) => {
      const timestampA = a.match(/_(\d+)_thumb/)?.[1] || "0";
      const timestampB = b.match(/_(\d+)_thumb/)?.[1] || "0";
      return parseInt(timestampB) - parseInt(timestampA);
    })[0];

    const filePath = path.join(userDir, latestThumb);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: "Avatar file not found" });
    }

    // Set appropriate headers
    res.setHeader("Content-Type", "image/webp");
    res.setHeader("Cache-Control", "public, max-age=3600");

    // Stream the file
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
  } catch (e) {
    console.error("avatar-thumb error:", e);
    return res.status(500).json({ error: "server_error" });
  }
});

// Get latest avatar (main version)
router.get("/:id/avatar", async (req, res) => {
  try {
    const { id } = req.params;
    const userDir = path.join(UPLOADS_DIR, "users", id);

    if (!fs.existsSync(userDir)) {
      return res.status(404).json({ error: "User directory not found" });
    }

    // Find the latest main avatar file
    const files = fs.readdirSync(userDir);
    const mainFiles = files.filter((f) => f.includes("_main.webp"));

    if (mainFiles.length === 0) {
      // Fallback to regular avatar files
      const avatarFiles = files.filter(
        (f) =>
          f.startsWith("userAvatar_") &&
          (f.endsWith(".jpg") ||
            f.endsWith(".jpeg") ||
            f.endsWith(".png") ||
            f.endsWith(".webp")) &&
          !f.includes("_thumb")
      );

      if (avatarFiles.length === 0) {
        return res.status(404).json({ error: "No avatar found" });
      }

      // Sort by timestamp
      const latestAvatar = avatarFiles.sort((a, b) => {
        const timestampA = a.match(/_(\d+)\./)?.[1] || "0";
        const timestampB = b.match(/_(\d+)\./)?.[1] || "0";
        return parseInt(timestampB) - parseInt(timestampA);
      })[0];

      const filePath = path.join(userDir, latestAvatar);

      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: "Avatar file not found" });
      }

      // Determine content type based on extension
      const ext = path.extname(latestAvatar).toLowerCase();
      const contentType =
        {
          ".jpg": "image/jpeg",
          ".jpeg": "image/jpeg",
          ".png": "image/png",
          ".webp": "image/webp",
        }[ext] || "image/jpeg";

      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=3600");

      const fileStream = fs.createReadStream(filePath);
      fileStream.pipe(res);
      return;
    }

    // Sort main files by timestamp
    const latestMain = mainFiles.sort((a, b) => {
      const timestampA = a.match(/_(\d+)_main/)?.[1] || "0";
      const timestampB = b.match(/_(\d+)_main/)?.[1] || "0";
      return parseInt(timestampB) - parseInt(timestampA);
    })[0];

    const filePath = path.join(userDir, latestMain);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: "Avatar file not found" });
    }

    // Set appropriate headers
    res.setHeader("Content-Type", "image/webp");
    res.setHeader("Cache-Control", "public, max-age=3600");

    // Stream the file
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
  } catch (e) {
    console.error("avatar error:", e);
    return res.status(500).json({ error: "server_error" });
  }
});

export default router;
