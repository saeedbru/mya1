import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Tabs,
  Tab,
  Box,
  TextField,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  MenuItem,
  Checkbox,
  ListItemText,
  IconButton,
} from "@mui/material";
import {
  Delete as DeleteIcon,
  KeyboardArrowLeft as ArrowLeftIcon,
  KeyboardArrowRight as ArrowRightIcon,
} from "@mui/icons-material";
import { Link } from "react-router-dom";
import styles from "./settings.module.css";
import { t, setLocale, getLocale } from "../../i18n";
import { setTitle } from "../../utils/title";

// API Base URL
import { getAPIBaseURL } from "../../utils/config";

const API_BASE = getAPIBaseURL();

function authFetch(url, options = {}) {
  const token = localStorage.getItem("token");

  if (!token) {
    // Return a resolved promise with a mock 401 response instead of rejecting
    return Promise.resolve(
      new Response(JSON.stringify({ error: "No token" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    console.warn("Request timeout for:", url);
    controller.abort();
  }, 30000); // Increased to 30 second timeout

  return fetch(url, {
    ...options,
    signal: controller.signal,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  }).finally(() => clearTimeout(timeoutId));
}

// Limit role choices to Admin/User only for Settings > Users tab
const ROLE_OPTIONS = ["Admin", "user"];

export default function Settings() {
  // Preserve scroll position across updates to avoid jumping to top
  const scrollRef = React.useRef(0);
  const snapScroll = React.useCallback(() => {
    try {
      scrollRef.current =
        window.scrollY ||
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        0;
    } catch {}
  }, []);
  const [restoreTick, setRestoreTick] = useState(0);
  const restoringRef = React.useRef(false);
  const restoreScroll = React.useCallback(() => {
    try {
      setRestoreTick((n) => n + 1);
    } catch {}
  }, []);
  // Restore after paint with rAF and guard tiny deltas to avoid visible bounce
  useEffect(() => {
    try {
      if (restoringRef.current) return;
      restoringRef.current = true;
      const targetY = scrollRef.current || 0;
      requestAnimationFrame(() => {
        try {
          const cur =
            window.scrollY ||
            window.pageYOffset ||
            document.documentElement.scrollTop ||
            0;
          if (Math.abs(cur - targetY) > 2) {
            window.scrollTo({ top: targetY, left: 0, behavior: "auto" });
          }
        } finally {
          restoringRef.current = false;
        }
      });
    } catch {
      restoringRef.current = false;
    }
  }, [restoreTick]);
  // Load tab from localStorage, default to 0
  const getInitialTab = () => {
    try {
      const savedTab = localStorage.getItem('settingsTab');
      return savedTab ? parseInt(savedTab, 10) : 0;
    } catch {
      return 0;
    }
  };
  
  const [tab, setTab] = useState(getInitialTab); // indices depend on isAdmin
  
  // Save tab to localStorage when it changes
  useEffect(() => {
    try {
      localStorage.setItem('settingsTab', tab.toString());
    } catch {
      // Ignore localStorage errors
    }
  }, [tab]);
  const [, setLocaleVersion] = useState(0); // bump to force rerender on locale change
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [savingUserId, setSavingUserId] = useState(null);
  const [deleteUserDialog, setDeleteUserDialog] = useState({
    open: false,
    user: null,
  });
  const [deletingUserId, setDeletingUserId] = useState(null);
  const [entities, setEntities] = useState({
    projects: [],
    activitys: [],
    resources: [],
  });
  
  // Debug variable to track entities
  let debugEntities = entities;
  const [loadingEntities, setLoadingEntities] = useState(false);
  const [savingVisibility, setSavingVisibility] = useState(null);
  const [updatingAclKey, setUpdatingAclKey] = useState(null);
  const [search, setSearch] = useState("");
  
  // Helper function to get status color
  const getStatusColor = (status) => {
    switch (status) {
      case "public":
        return "#7fbf7f";
      case "private":
        return "#bf7f7f";
      case "masked":
        return "#7f7fbf";
      case "pending":
        return "#bfbf7f";
      case "rejected":
        return "#bf7f7f";
      default:
        return "#9db2c7";
    }
  };
  const [,] = useState({}); // collection:boolean (unused collapsed groups)
  const [typeFilters, setTypeFilters] = useState(null); // null => show all, [] => show none, [..] => filter to selected
  const [selectedRoles, setSelectedRoles] = useState({}); // key -> selectedRole
  const [selectedViewers, setSelectedViewers] = useState({}); // key -> selectedViewer
  const [addingViewer, setAddingViewer] = useState({}); // key -> boolean
  const [newViewerUsername, setNewViewerUsername] = useState({}); // key -> username
  const [selectedEditors, setSelectedEditors] = useState({}); // key -> selectedEditor
  const [addingEditor, setAddingEditor] = useState({}); // key -> boolean
  const [newEditorUsername, setNewEditorUsername] = useState({}); // key -> username
  const [roleFilters, setRoleFilters] = useState({
    provider: false,
    creator: false,
    assignee: false,
  });
  // Role filter mode: false => don't apply role filtering; true => apply (and [] means show none)
  const [roleFilterActive, setRoleFilterActive] = useState(false);
  // Admin-only: restrict list to items where I have a role (persisted)
  const [adminRestrictToMine, setAdminRestrictToMine] = useState(() => {
    try {
      const raw = localStorage.getItem("adminRestrictToMine");
      return raw != null ? JSON.parse(raw) : false; // default off
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(
        "adminRestrictToMine",
        JSON.stringify(!!adminRestrictToMine)
      );
    } catch {}
  }, [adminRestrictToMine]);

  // Dynamic title: A1 – Settings
  useEffect(() => {
    setTitle(t("settings") || "Settings");
  }, []);
  const [expandedAclRows] = useState({}); // {`${col}:${id}`: true}

  // Removed Deleters UI state
  const [confirmState, setConfirmState] = useState({
    open: false,
    title: "",
    description: "",
    onConfirm: null,
  });
  const openConfirm = ({ title, description, onConfirm }) =>
    setConfirmState({
      open: true,
      title: title || "",
      description: description || "",
      onConfirm: onConfirm || null,
    });
  const closeConfirm = () =>
    setConfirmState({
      open: false,
      title: "",
      description: "",
      onConfirm: null,
    });

  // Track current user reactively so admin UI updates when role changes
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });
  const isAdmin = (() => {
    const role = (currentUser?.role || "").toString().trim().toLowerCase();
    if (role === "admin") return true;
    const uname = (currentUser?.username || currentUser?.name || "")
      .toString()
      .trim()
      .toLowerCase();
    return uname === "admin";
  })();

  // Restore scroll after tab has changed and content re-rendered
  const prevTabRef = React.useRef(tab);
  useEffect(() => {
    if (prevTabRef.current !== tab) {
      prevTabRef.current = tab;
      try {
        requestAnimationFrame(() => restoreScroll());
      } catch {}
    }
  }, [tab, restoreScroll]);

  // Keep currentUser in sync with storage and custom events (like MainMenu)
  useEffect(() => {
    const refreshUser = () => {
      try {
        const raw = localStorage.getItem("user");
        setCurrentUser(raw ? JSON.parse(raw) : null);
      } catch {
        setCurrentUser(null);
      }
    };
    const onStorage = (e) => {
      if (e.key === "user") refreshUser();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("user-updated", refreshUser);
    // Periodic safety net in case events are missed
    const iv = setInterval(refreshUser, 4000);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("user-updated", refreshUser);
      clearInterval(iv);
    };
  }, []);

  // Compute tab indices based on isAdmin
  const usersTabIndex = 0;
  const contentTabIndex = isAdmin ? 1 : 1;

  // If admin status appears after mount (e.g., role changed), only switch tabs if current tab is invalid
  useEffect(() => {
    // Only switch if current tab is invalid (e.g., tab index doesn't exist)
    // Don't automatically switch to content - respect user's choice
    if (tab < 0 || tab > (isAdmin ? 1 : 0)) {
      // Preserve and restore scroll around tab switch triggered by invalid tab index
      try {
        snapScroll();
      } catch {}
      setTab(0); // Always default to users tab (index 0)
      try {
        restoreScroll();
      } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await fetch(`${getAPIBaseURL()}/public/users`);
      const data = await res.json();
      const arr = Array.isArray(data) ? data : [];
      setUsers(arr);
      try {
        window.__allUsersCache = arr;
      } catch {}
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  const loadEntities = useCallback(async () => {
    setLoadingEntities(true);
    try {
      const responses = await Promise.all([
        authFetch(`${API_BASE}/projects`),
        authFetch(`${API_BASE}/activitys`),
        authFetch(`${API_BASE}/resources`),
      ]);

      // Check if any response failed due to authentication
      const hasAuthError = responses.some((r) => r.status === 401);
      if (hasAuthError) {
        console.warn("Authentication failed while loading entities");
        setEntities({
          projects: [],
          activitys: [],
          resources: [],
        });
        return;
      }
      
      const [projects, activitys, resources] =
        await Promise.all(responses.map((r) => (r.ok ? r.json() : [])));
      
      // Debug filtering
      const filteredProjects = Array.isArray(projects)
        ? projects.filter((p) => p && p.id != null)
        : [];

      setEntities({
        projects: filteredProjects,
        activitys: Array.isArray(activitys)
          ? activitys.filter((a) => a && a.id != null)
          : [],
        resources: Array.isArray(resources)
          ? resources.filter((s) => s && s.id != null)
          : [],
      });
      
      debugEntities = {
        projects: filteredProjects,
        activitys: Array.isArray(activitys)
          ? activitys.filter((a) => a && a.id != null)
          : [],
        resources: Array.isArray(resources)
          ? resources.filter((s) => s && s.id != null)
          : [],
      };

    } catch (error) {
      setEntities({
        projects: [],
        activitys: [],
        resources: [],
      });
    } finally {
      setLoadingEntities(false);
    }
  }, []);

  // Removed inbox-refresh listener - updates now happen via ASSIGNMENT_CHANGED events

  // Delete an entity (currently used for project only per request)
  const deleteEntity = useCallback(
    async (collection, id) => {
      try {
        const res = await authFetch(`${API_BASE}/${collection}/${id}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error();
        // Refresh lists after delete
        await loadEntities();
      } catch (e) {
        alert(t("errDelete") || "Delete failed");
      }
    },
    [loadEntities]
  );

  useEffect(() => {
    // Always load public users to resolve names in the table (even for non-admin)
    loadUsers();
    loadEntities();
  }, []);

  async function changeUserRole(userId, newRole) {
    snapScroll();
    setSavingUserId(userId);
    try {
      const res = await authFetch(`${API_BASE}/users/${userId}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role: newRole }),
      });
      if (!res.ok) throw new Error();
      const { user } = await res.json();
      setUsers((prev) => prev.map((u) => (u.id === user.id ? user : u)));
      if (currentUser && currentUser.id === user.id) {
        const updated = { ...currentUser, role: user.role };
        localStorage.setItem("user", JSON.stringify(updated));
      }
    } catch {
      alert(t("errUpdateUserRole"));
    } finally {
      setSavingUserId(null);
      restoreScroll();
    }
  }

  function handleDeleteUser(user) {
    setDeleteUserDialog({ open: true, user });
  }

  async function confirmDeleteUser() {
    const user = deleteUserDialog.user;
    if (!user) return;

    setDeletingUserId(user.id);
    setDeleteUserDialog({ open: false, user: null });

    try {
      const res = await authFetch(`${API_BASE}/users/${user.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to delete user");
      }

      // Remove user from local state
      setUsers((prev) => prev.filter((u) => u.id !== user.id));

      // Show success message
      alert(
        t("userDeletedSuccessfully") ||
          `User ${user.username || user.name} deleted successfully`
      );
    } catch (error) {
      console.error("Delete user error:", error);
      alert(t("errDeleteUser") || `Failed to delete user: ${error.message}`);
    } finally {
      setDeletingUserId(null);
    }
  }

  // eslint-disable-next-line no-unused-vars
  function cancelDeleteUser() {
    setDeleteUserDialog({ open: false, user: null });
  }

  async function updateVisibility(collection, id, visibility) {
    snapScroll();
    const key = `${collection}:${id}`;
    setSavingVisibility(key);
    try {
      // Only allow explicit visibility states
      const allowed = ["public", "private", "hidden"];
      if (!allowed.includes(visibility))
        throw new Error("Invalid visibility value");

      const url = `${API_BASE}/${collection}/${id}/visibility`;

      // Simple fetch without AbortController to avoid timeout issues
      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("No authentication token");
      }

      // Add timeout to prevent hanging
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
      }, 15000);

      const res = await fetch(url, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ visibility }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timeoutId));

      if (!res.ok) {
        const errorText = await res.text();
        console.error("Visibility update failed:", errorText);
        throw new Error(`HTTP ${res.status}: ${errorText}`);
      }

      const responseData = await res.json();
      const entity = responseData.entity || responseData;
      setEntities((prev) => ({
        ...prev,
        [collection]: (prev[collection] || []).map((e) =>
          e && e.id === id
            ? { ...e, visibility: entity.visibility || visibility }
            : e
        ),
      }));
    } catch (error) {
      console.error("Error in updateVisibility:", error);

      let errorMessage = t("errUpdateVisibility");
      if (error.name === "AbortError") {
        errorMessage += ": درخواست به دلیل timeout لغو شد";
      } else if (
        error.name === "TypeError" &&
        error.message.includes("fetch")
      ) {
        errorMessage += ": مشکل در اتصال به سرور";
      } else if (error.message) {
        errorMessage += ": " + error.message;
      }

      alert(errorMessage);
    } finally {
      setSavingVisibility(null);
      restoreScroll();
    }
  }

  async function saveAcl(collection, id, aclObj, key, after) {
    snapScroll();
    setUpdatingAclKey(key);
    try {
      // Projects and Activities routes expect ACL wrapped in 'acl' property, others expect it at root level
      const requestBody =
        collection === "projects" || collection === "activitys"
          ? {
              acl: {
                edit: aclObj.edit,
                delete: aclObj.delete,
                view: aclObj.view,
              },
            }
          : {
              edit: aclObj.edit,
              delete: aclObj.delete,
              view: aclObj.view,
            };

      const res = await authFetch(`${API_BASE}/${collection}/${id}/acl`, {
        method: "PATCH",
        body: JSON.stringify(requestBody),
      });
      if (!res.ok) {
        const errorText = await res.text();
        console.error("ACL update failed:", res.status, errorText);
        throw new Error(`${res.status}: ${errorText}`);
      }
      const data = await res.json();
      setEntities((prev) => ({
        ...prev,
        [collection]: (prev[collection] || []).map((e) =>
          e && e.id === id ? { ...e, acl: data.acl || {} } : e
        ),
      }));
      if (after) {
        after();
      }
    } catch (error) {
      console.error("ACL update error:", error);
      let errorMsg = t("errUpdateAcl");
      if (error.name === "AbortError") {
        errorMsg += ": Request timeout (10s)";
      } else if (error.message) {
        errorMsg += ": " + error.message;
      }
      alert(errorMsg);
    } finally {
      setUpdatingAclKey(null);
      restoreScroll();
    }
  }

  // (Global Masking Settings panel removed per request)

  // Helpers for UI labels
  // String normalization helpers to improve matching across id/email/username/name
  const _normBasic = useCallback((s) => {
    try {
      return String(s || "")
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[\u200B-\u200D\uFEFF]/g, "") // zero-width
        .trim();
    } catch {
      return String(s || "")
        .toLowerCase()
        .trim();
    }
  }, []);
  const _collapseSpaces = useCallback((s) => s.replace(/\s+/g, " "), []);
  // Keep only characters commonly allowed in usernames/emails
  const _stripPunctKeepEmailChars = useCallback(
    (s) => s.replace(/[^\p{L}\p{N}@._+-]+/gu, ""),
    []
  );
  // For names: keep letters, numbers and spaces; turn other punctuation into a space, then collapse spaces
  const _stripPunctKeepSpaces = useCallback(
    (s) => s.replace(/[^\p{L}\p{N} ]+/gu, " "),
    []
  );
  const normalizeEmail = useCallback(
    (s) => _stripPunctKeepEmailChars(_normBasic(s)),
    [_normBasic, _stripPunctKeepEmailChars]
  );
  const normalizeUsername = useCallback(
    (s) => _stripPunctKeepEmailChars(_normBasic(s)),
    [_normBasic, _stripPunctKeepEmailChars]
  );
  const normalizeName = useCallback(
    (s) => _collapseSpaces(_stripPunctKeepSpaces(_normBasic(s))),
    [_collapseSpaces, _normBasic, _stripPunctKeepSpaces]
  );
  const resolveUserLabel = useCallback(
    (val) => {
      if (!val) return "-";
      // Support object forms: { id, email, username, name } or nested user refs
      if (typeof val === "object") {
        const obj = val;
        if (obj.name || obj.username) return obj.name || obj.username;
        if (obj.email) {
          const u = users.find(
            (x) =>
              x.email &&
              String(x.email).toLowerCase() === String(obj.email).toLowerCase()
          );
          return u ? u.name || u.username || u.email : obj.email;
        }
        if (obj.id != null || obj.userId != null) {
          const idStr = String(obj.id ?? obj.userId);
          const u = users.find((x) => String(x.id) === idStr);
          return u ? u.name || u.username || u.email || idStr : idStr;
        }
      }
      const s = String(val);
      // Match by numeric/string id
      const byId = users.find((u) => String(u.id) === s);
      if (byId) return byId.name || byId.username || byId.email || s;
      // Match by email
      const byEmail = users.find(
        (u) => u.email && String(u.email).toLowerCase() === s.toLowerCase()
      );
      if (byEmail) return byEmail.name || byEmail.username || byEmail.email;
      // Match by username
      const byUsername = users.find(
        (u) =>
          u.username && String(u.username).toLowerCase() === s.toLowerCase()
      );
      if (byUsername) return byUsername.name || byUsername.username;
      return s;
    },
    [users]
  );

  // Enhanced user resolution with ID priority
  const resolveUserObject = useCallback(
    (val) => {
      if (!val) return null;
      if (typeof val === "object") {
        const obj = val;
        // Priority 1: Match by ID (most reliable)
        if (obj.id != null) {
          const byId = users.find((u) => String(u.id) === String(obj.id));
          if (byId) return byId;
        }
        if (obj.userId != null) {
          const byUid = users.find((u) => String(u.id) === String(obj.userId));
          if (byUid) return byUid;
        }
        // Priority 2: Match by email (fallback)
        if (obj.email) {
          const byEmail = users.find(
            (u) =>
              u.email &&
              String(u.email).toLowerCase() === String(obj.email).toLowerCase()
          );
          if (byEmail) return byEmail;
        }
        // Priority 3: Match by username (fallback)
        if (obj.username) {
          const byUsername = users.find(
            (u) =>
              u.username &&
              String(u.username).toLowerCase() ===
                String(obj.username).toLowerCase()
          );
          if (byUsername) return byUsername;
        }
        // Priority 4: Match by name (loose fallback)
        if (obj.name) {
          const wanted = normalizeName(obj.name);
          if (wanted) {
            const byNameLoose = users.find(
              (u) => normalizeName(u.name) === wanted
            );
            if (byNameLoose) return byNameLoose;
          }
        }
      }
      // If string input, try ID first, then email, then username
      const s = String(val);
      // Priority 1: Try ID match
      let u = users.find((x) => String(x.id) === s);
      if (u) return u;
      // Priority 2: Try email match
      u = users.find(
        (x) => x.email && String(x.email).toLowerCase() === s.toLowerCase()
      );
      if (u) return u;
      // Priority 3: Try username match
      u = users.find(
        (x) =>
          x.username && String(x.username).toLowerCase() === s.toLowerCase()
      );
      if (u) return u;
      // Priority 4: Loose fallback by normalized name or username string
      const wantedName = normalizeName(s);
      if (wantedName) {
        u = users.find((x) => normalizeName(x.name) === wantedName);
        if (u) return u;
      }
      const wantedUser = normalizeUsername(s);
      if (wantedUser) {
        u = users.find((x) => normalizeUsername(x.username) === wantedUser);
        if (u) return u;
      }
      return null;
    },
    [users, normalizeName, normalizeUsername]
  );

  const userLabelAndHref = useCallback(
    (val) => {
      const u = resolveUserObject(val);
      const label = resolveUserLabel(val);
      const href = u?.id != null ? `/users/${u.id}` : undefined;
      return { label, href };
    },
    [resolveUserObject, resolveUserLabel]
  );

  // Build entity detail link by collection
  const entityHref = (collection, entity) => {
    if (!entity?.id) return undefined;
    switch (collection) {
      case "projects":
        return `/projects/${entity.id}`;
      case "activitys":
        return `/activitys/${entity.id}`;
      case "resources":
        return `/resources/${entity.id}`;
      default:
        return undefined;
    }
  };

  // Derive current user's roles for an entity
  const deriveMyRoles = useCallback(
    (collection, entity) => {
      if (!currentUser || !entity) return [];
      const roles = new Set();
      const meId = String(currentUser.id || "");
      const meEmail = String(currentUser.email || "").toLowerCase();
      const meUser = String(currentUser.username || "").toLowerCase();
      const meName = String(currentUser.name || "").toLowerCase();
      const meNameLoose = normalizeName(currentUser.name || "");
      const meUserLoose = normalizeUsername(currentUser.username || "");
      const matchVal = (val) => {
        if (val == null) return false;
        // Priority 1: Quick positive via resolveUserObject (uses ID-first matching)
        const cand = resolveUserObject(val);
        if (
          cand &&
          (String(cand.id) === meId ||
            normalizeEmail(cand.email) === normalizeEmail(meEmail))
        ) {
          return true;
        }
        // Priority 2: Direct ID matching for objects
        if (typeof val === "object") {
          const obj = val;
          return (
            (obj.id != null && String(obj.id) === meId) ||
            (obj.userId != null && String(obj.userId) === meId) ||
            (obj.email && String(obj.email).toLowerCase() === meEmail) ||
            (obj.username && String(obj.username).toLowerCase() === meUser) ||
            (obj.name &&
              (String(obj.name).toLowerCase() === meName ||
                normalizeName(obj.name) === meNameLoose))
          );
        }
        // Priority 3: Direct ID matching for strings
        const s = String(val);
        if (meId && s === meId) {
          return true;
        }
        // Priority 4: Fallback to email/username/name matching
        if (
          (meEmail && s.toLowerCase() === meEmail) ||
          (meUser && s.toLowerCase() === meUser) ||
          (meName && s.toLowerCase() === meName)
        ) {
          return true;
        }
        // Priority 5: Loose comparison on name/username strings
        const sNameLoose = normalizeName(s);
        const sUserLoose = normalizeUsername(s);
        return (
          (!!meNameLoose && sNameLoose === meNameLoose) ||
          (!!meUserLoose && sUserLoose === meUserLoose)
        );
      };
      // Common scalar roles (only for srvices, not projects)
      if (collection !== "projects") {
        // Owner: ownerId or owner
        if (matchVal(entity.ownerId) || matchVal(entity.owner))
          roles.add("provider");

        // Check ALL assignments in the assignments array
        const assignments = Array.isArray(entity.assignments)
          ? entity.assignments
          : [];

        // Add all roles from assignments where current user is assigned
        assignments.forEach((assignment) => {
          if (
            matchVal(assignment.targetUserId) ||
            matchVal(assignment.targetEmail)
          ) {
            // Check if role is active (not pending or rejected)
            const status = String(assignment.status || assignment.masking || "").toLowerCase();
            if (status !== "rejected") {
              roles.add(assignment.role);
            }
          }
        });

        // Fallback to scalar fields for backward compatibility
        if (matchVal(entity.providerId) || matchVal(entity.provider)) {
          roles.add("provider");
        }
      }
      // For activities, check both coordinator field and client field
      if (collection === "activitys") {
        if (matchVal(entity.coordinator) || matchVal(entity.client)) {
          roles.add("coordinator");
        }
      } else {
        // For non-activities, client is just client
        if (matchVal(entity.client)) {
          roles.add("client");
        }
      }

      // Check for Project Owner role in stakeholders
      if (collection === "projects" && Array.isArray(entity.stakeholders)) {
        const projectOwnerStakeholder = entity.stakeholders.find((s) => {
          const role = String(s?.role || "").toLowerCase();
          const isOwnerRole =
            role === "project owner" ||
            (role.includes("project") && role.includes("owner"));
          return isOwnerRole && matchVal(s.userId || s.email || s.username);
        });
        // Add the actual stakeholder role, not a separate project_owner role
        if (projectOwnerStakeholder) {
          roles.add(projectOwnerStakeholder.role);
        }
      }
      // Creator: always show as public role (not masked)
      if (matchVal(entity.creatorId)) roles.add("creator");
      // Activities: include labor participants and their specific labor roles
      if (collection === "activitys") {
        // Check ALL assignments in the assignments array
        const assignments = Array.isArray(entity.assignments)
          ? entity.assignments
          : [];
        assignments.forEach((assignment) => {
          if (
            matchVal(assignment.targetUserId) ||
            matchVal(assignment.targetEmail)
          ) {
            const role = String(assignment.role || "");
            if (role) {
              // Normalize coordinator role to lowercase
              const normalizedRole =
                role.toLowerCase() === "coordinator" ? "coordinator" : role;
              roles.add(normalizedRole);
            }
          }
        });

        // labor objects: match by user or userEmail; also capture named labor roles
        const laborArr = Array.isArray(entity.labor) ? entity.labor : [];
        laborArr.forEach((l) => {
          if (matchVal(l?.user) || matchVal(l?.userEmail)) {
            if (l?.role) roles.add(String(l.role));
          }
        });
        // Do not add generic 'labor' role anymore; only include specific labor role labels
      }
      // ACL capabilities
      const acl = entity.acl || {};
      const editArr = Array.isArray(acl.edit) ? acl.edit : [];
      const delArr = Array.isArray(acl.delete) ? acl.delete : [];
      if (meEmail && editArr.some((e) => String(e).toLowerCase() === meEmail))
        roles.add("can-edit");
      if (meEmail && delArr.some((e) => String(e).toLowerCase() === meEmail))
        roles.add("can-delete");
      // Stakeholders for projects: include all matching stakeholder roles
      // Note: consider pending invites via assignment.targetUserId/targetEmail as well
      if (collection === "projects" && Array.isArray(entity.stakeholders)) {
        entity.stakeholders.forEach((s) => {
          const matches =
            matchVal(s?.userId) ||
            matchVal(s?.email) ||
            matchVal(s?.username) ||
            matchVal(s?.name) ||
            matchVal(s?.assignment?.targetUserId) ||
            matchVal(s?.assignment?.targetEmail) ||
            matchVal(s?.targetEmail);
          if (matches) roles.add(s.role || "stakeholder");
        });
      }
      // Task Assignee for activities
      if (collection === "activitys") {
        const tasks = entity?.schedule?.tasks || [];
        const isAssignee = tasks.some((t) => {
          const arr = Array.isArray(t?.assignees) ? t.assignees : [];
          return arr.some((a) =>
            matchVal(
              typeof a === "object"
                ? a?.id ?? a?.userId ?? a?.email ?? a?.username
                : a
            )
          );
        });
        if (isAssignee) roles.add("Task Assignee");
      }
      // Resources: check provider role via assignments
      if (collection === "resources") {
        // Check assignments array for provider role
        const assignmentsArr = Array.isArray(entity.assignments)
          ? entity.assignments
          : [];
        const providerAssignment = assignmentsArr.find(
          (a) => String(a.role || "").toLowerCase() === "provider"
        );
        if (providerAssignment && matchVal(providerAssignment.targetUserId))
          roles.add("provider");

        // Check other roles in assignments
        assignmentsArr.forEach((a) => {
          if (matchVal(a.targetUserId)) {
            const role = String(a.role || "").toLowerCase();
            if (role && role !== "provider") roles.add(role);
          }
        });
      }
      return Array.from(roles);
    },
    [
      currentUser,
      resolveUserObject,
      normalizeEmail,
      normalizeName,
      normalizeUsername,
    ]
  );

  // Prefer entity's own name; if missing (would fall back to ID), try a user-related label
  const displayNameFor = useCallback(
    (collection, entity) => {
      if (!entity) return "-";
      const rawName =
        entity.projectname ||
        entity.activityname ||
        entity.resourcename ||
        entity.name ||
        "";
      const trimmed = String(rawName).trim();
      if (
        trimmed &&
        trimmed.toLowerCase() !== String(entity.id || "").toLowerCase()
      ) {
        return trimmed;
      }
      // Fallbacks: prefer client, then createdBy, then ownerId/creatorId
      const alt =
        resolveUserLabel(entity.client) ||
        resolveUserLabel(entity.createdBy) ||
        resolveUserLabel(entity.creatorId) ||
        resolveUserLabel(entity.ownerId) ||
        resolveUserLabel(entity.providerId) ||
        "";
      return alt || String(entity.id || "");
    },
    [resolveUserLabel]
  );

  // Build the available role options dynamically from current My Role(s) across entities
  const allMyRoleOptions = useMemo(() => {
    try {
      const set = new Set();
      Object.entries(entities).forEach(([collection, list]) => {
        (Array.isArray(list) ? list : []).forEach((e) => {
          const roles = deriveMyRoles(collection, e) || [];
          roles.forEach((r) => set.add(r));
        });
      });
      return Array.from(set);
    } catch {
      return [
        "owner",
        "provider",
        "creator",
        "assignee",
        "coordinator",
      ]; // fallback
    }
  }, [entities, deriveMyRoles]);

  const onAddAclInline = (col, entity, mode, inputVal, after) => {
    const username = String(inputVal || "").trim();
    if (!username) return;

    // Find user by username to get their email
    const user = users.find(
      (u) =>
        (u.username && u.username.toLowerCase() === username.toLowerCase()) ||
        (u.name && u.name.toLowerCase() === username.toLowerCase())
    );

    if (!user) {
      console.warn("User not found:", username);
      return;
    }

    // Backend expects email format for ACL
    const userEmail = user.email;
    if (!userEmail || !userEmail.includes("@")) {
      console.warn("User email not found or invalid:", user);
      alert(
        t("errUserEmailRequired") || "User email is required for permissions"
      );
      return;
    }

    const current = entity.acl || { edit: [], delete: [], view: [] };
    const next = {
      edit:
        mode === "edit"
          ? [...new Set([...(current.edit || []), userEmail])]
          : current.edit || [],
      delete:
        mode === "delete"
          ? [...new Set([...(current.delete || []), userEmail])]
          : current.delete || [],
      view:
        mode === "view"
          ? [...new Set([...(current.view || []), userEmail])]
          : current.view || [],
    };

    // Always ensure editor also becomes viewer (editor needs to see content to edit it)
    if (mode === "edit") {
      next.view = [...new Set([...(next.view || []), userEmail])];
    }

    const key = `${col}:${entity.id}`;
    
    // Check if current user can modify ACL before sending request
    const meId = String(currentUser?.id || "");
    const meEmail = String(currentUser?.email || "").toLowerCase();
    const isAdmin = (() => {
      const role = (currentUser?.role || "").toString().trim().toLowerCase();
      if (role === "admin") return true;
      const uname = (currentUser?.username || currentUser?.name || "")
        .toString()
        .trim()
        .toLowerCase();
      return uname === "admin";
    })();
    
    // Check if user is creator via creatorId
    const isCreatorById = String(entity.creatorId || "") === meId;
    
    // Check if user is creator via assignments (ID-first matching)
      let isCreator = false;
      if (Array.isArray(entity.assignments)) {
        entity.assignments.forEach((assignment) => {
          const roleMatch = String(assignment.role || "").toLowerCase();
          // Priority 1: ID matching
          const userMatch = 
            (assignment.targetUserId && String(assignment.targetUserId) === meId) ||
            (assignment.targetEmail && String(assignment.targetEmail).toLowerCase() === meEmail);
          
          if (userMatch && roleMatch === "creator") {
            isCreator = true;
          }
        });
      }
    
    const finalIsCreator = isCreatorById || isCreator;
    let canModifyAcl = isAdmin || finalIsCreator;
    
    // Special logic for projects: check project owner permissions
    if (col === "projects" && !canModifyAcl) {
      // Check both stakeholders and team arrays for Project Owner (matching backend logic)
      const allMembers = [
        ...(Array.isArray(entity.stakeholders) ? entity.stakeholders : []),
        ...(Array.isArray(entity.team) ? entity.team : [])
      ];
      
      const isProjectOwner = allMembers.some(
        (s) =>
          s &&
          String(s.role || "").toLowerCase() === "project owner" &&
          (String(s.userId || "") === meId ||
            String(s.assignment?.targetEmail || "").toLowerCase() === meEmail) &&
          String(s.assignment?.masking || s.assignment?.status || "").toLowerCase() !== "rejected" &&
          String(s.assignment?.masking || s.assignment?.status || "").toLowerCase() !== "pending"
      );
      
      if (isProjectOwner) {
        canModifyAcl = true;
      }
    }
    
    if (!canModifyAcl) {
      console.error("Permission denied: User cannot modify ACL for this entity");
      alert("You don't have permission to modify access control for this item.");
      return;
    }
    
    saveAcl(col, entity.id, next, key, after);
  };

  const onRemoveAclInline = (col, entity, mode, email) => {
    const current = entity.acl || { edit: [], delete: [], view: [] };
    const toRemove = String(email || "").toLowerCase();
    const next = {
      edit:
        mode === "edit"
          ? (current.edit || []).filter(
              (e) => String(e).toLowerCase() !== toRemove
            )
          : current.edit || [],
      delete:
        mode === "delete"
          ? (current.delete || []).filter(
              (e) => String(e).toLowerCase() !== toRemove
            )
          : current.delete || [],
      view:
        mode === "view"
          ? (current.view || []).filter(
              (e) => String(e).toLowerCase() !== toRemove
            )
          : current.view || [],
    };
    if (entity.visibility === "private" && mode === "view") {
      // removing from viewers should also remove from editors
      next.edit = (next.edit || []).filter(
        (e) => String(e).toLowerCase() !== toRemove
      );
    }
    const key = `${col}:${entity.id}`;
    saveAcl(col, entity.id, next, key);
  };

  // Handle drag and drop for role chips

  if (!currentUser)
    return <div className={styles.wrapper}>{t("pleaseLoginFirst")}</div>;

  // Check authentication
  const token = localStorage.getItem("token");
  if (!token) {
    return (
      <div className={styles.wrapper}>
        <div style={{ textAlign: "center", padding: "2rem" }}>
          <h2 style={{ color: "#e76f51" }}>{t("authenticationRequired")}</h2>
          <p style={{ color: "#9db2c7" }}>
            {t("loginToAccessSettings")}
          </p>
          <button
            onClick={() => (window.location.href = "/login")}
            style={{
              background: "#1d5bbf",
              color: "white",
              border: "1px solid #124489",
              padding: "8px 16px",
              borderRadius: "4px",
              cursor: "pointer",
            }}
          >
            {t("goToLogin")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <div className={`${styles.rowBetween} ${styles.gap12}`}>
        <h1 className={styles.noMargin}>{t("settings")}</h1>
        <div>
          <TextField
            size="small"
            label={t("language")}
            select
            SelectProps={{ native: true }}
            value={getLocale?.() || "en"}
            onChange={(e) => {
              setLocale?.(e.target.value);
              setLocaleVersion((n) => n + 1);
            }}
            sx={{
              minWidth: 160,
              "& .MuiInputBase-root": {
                color: "#e0e0e0",
                backgroundColor: "#232b33",
              },
              "& .MuiOutlinedInput-notchedOutline": { borderColor: "#2f3b45" },
              "&:hover .MuiOutlinedInput-notchedOutline": {
                borderColor: "#3a99f8",
              },
              "& .MuiFormLabel-root": { color: "#9db2c7" },
              "& .MuiFormLabel-root.Mui-focused": { color: "#a5c8f7" },
            }}
          >
            <option value="en">{t("english")}</option>
            <option value="fa">{t("persian")}</option>
          </TextField>
        </div>
      </div>
      <Box sx={{ borderBottom: 1, borderColor: "divider", mb: 2 }}>
        <Tabs
          value={tab}
          onChange={(_, v) => {
            // prevent scroll jump on tab switch
            try {
              snapScroll();
            } catch {}
            setTab(v);
          }}
          variant="scrollable"
          allowScrollButtonsMobile
          sx={{
            "& .MuiTab-root": { color: "#9db2c7" },
            "& .Mui-selected": { color: "#a5c8f7" },
            "& .MuiTabs-indicator": { backgroundColor: "#a5c8f7" },
          }}
        >
          <Tab label={t("users")} />
          <Tab label={t("content")} />
        </Tabs>
      </Box>

      {tab === usersTabIndex && (
        <div className={styles.section}>
          <h2>{t("users")}</h2>
          {loadingUsers ? (
            <div>{t("loading")}</div>
          ) : (
            <div className={styles.tableContainer}>
              <div className={styles.scrollIndicator}>
                <ArrowLeftIcon className={styles.scrollArrowLeft} />
                <span className={styles.scrollText}>{t("swipeToScroll")}</span>
                <ArrowRightIcon className={styles.scrollArrowRight} />
              </div>
              <div className={styles.tableScroll}>
                <table className={`${styles.table} ${styles.stickyTable}`}>
                  <thead>
                    <tr>
                      <th className={styles.colName}>{t("name")}</th>
                      <th className={styles.colEmail}>{t("username")}</th>
                      <th className={styles.colType}>{t("userType")}</th>
                      {isAdmin && <th className={styles.colRole}>{t("role")}</th>}
                      <th className={styles.colMyRoles200}>{t("myRoles") || "My Role(s)"}</th>
                      {isAdmin && <th className={styles.colActions}>{t("actions")}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      // Filter users based on access level - prioritize ID matching
                      let filteredUsers = users;
                       
                      if (!isAdmin && currentUser) {
                        filteredUsers = users.filter((u) => {
                          // Priority 1: Always show self (by ID or email)
                          if (String(u.id) === String(currentUser.id) || u.email === currentUser.email) {
                            return true;
                          }
                          
                          // Priority 2: Show legal users where current user has a role (ID-first matching)
                          if (String(u?.type) === "legal") {
                            const linkedUser = u.linkedUsers?.find(
                              (lu) => {
                                // Priority: ID matching first, then email
                                return String(lu.targetUserId) === String(currentUser.id) || 
                                       (lu.targetEmail && lu.targetEmail === currentUser.email) ||
                                       String(lu.id) === String(currentUser.id) || 
                                       (lu.email && lu.email === currentUser.email);
                              }
                            );
                            
                            return linkedUser && (linkedUser.roles || linkedUser.role);
                          }
                          
                          return false;
                        });
                      }
                      
                      return filteredUsers.map((u) => (
                      <tr key={u.id}>
                        <td className={`${styles.colName} ${styles.stickyCol}`}>
                          <Link
                            to={`/users/${encodeURIComponent(u.id)}`}
                            style={{ textDecoration: "none", color: "inherit" }}
                            aria-label={u.name || u.username || t("user")}
                          >
                            {u.name || u.username || t("dash")}
                          </Link>
                        </td>
                        <td className={styles.colEmail}>
                          <Link
                            to={`/users/${encodeURIComponent(u.id)}`}
                            style={{ textDecoration: "none", color: "inherit" }}
                            aria-label={u.username || u.email || t("user")}
                          >
                            {u.username || t("dash")}
                          </Link>
                        </td>
                        <td className={styles.colType}>
                          {(() => {
                            const userType = String(u?.type) === "legal" ? "legal" : "real";
                            const typeLabel = getLocale() === "fa"
                              ? (userType === "legal" ? "حقوقی" : "حقیقی")
                              : (userType === "legal" ? "Legal" : "Real");
                            return typeLabel;
                          })()}
                        </td>
                        {isAdmin && (
                        <td className={styles.colRole}>
                          <select
                            className={styles.roleSelect}
                            aria-label={t("userRoleAria")}
                            disabled={savingUserId === u.id}
                            value={u.role || "user"}
                            onChange={(e) =>
                              changeUserRole(u.id, e.target.value)
                            }
                          >
                            {ROLE_OPTIONS.map((r) => {
                              const label =
                                String(r).toLowerCase() === "user"
                                  ? t("role_user") || "User"
                                  : t("role_admin") || r;
                              return (
                                <option key={r} value={r}>
                                  {label}
                                </option>
                              );
                            })}
                          </select>
                        </td>
                        )}
                        <td className={styles.colMyRoles200}>
                          {(() => {
                            // Get current user's roles for this user (only for legal users)
                            if (String(u?.type) === "legal" && currentUser) {
                              // Find all linkedUsers for current user (not just one)
                              const linkedUsers = u.linkedUsers?.filter(
                                (lu) => {
                                  return lu.targetUserId === currentUser.id || 
                                         lu.targetEmail === currentUser.email ||
                                         lu.id === currentUser.id || 
                                         lu.email === currentUser.email;
                                }
                              );
                              
                              if (linkedUsers && linkedUsers.length > 0) {
                                // Get roles and create a unique key for this user's role selection
                                const roles = linkedUsers.map(lu => lu.role);
                                const userRoleKey = `user-${u.id}-roles`;
                                
                                // Use selectedRoles state or default to first role
                                const selectedRole = selectedRoles[userRoleKey] || roles[0];
                                
                                // Find the corresponding linkedUser for the selected role
                                const selectedLinkedUser = linkedUsers.find(lu => lu.role === selectedRole);
                                const maskingStatus = selectedLinkedUser?.status || "pending";
                                
                                return (
                                  <div className={styles.roleSelector}>
                                    <select
                                      value={selectedRole}
                                      onChange={(e) => {
                                        setSelectedRoles((prev) => ({
                                          ...prev,
                                          [userRoleKey]: e.target.value,
                                        }));
                                      }}
                                      className={styles.roleSelect}
                                      title={`${t("myRoles")}: ${roles.join(", ")}`}
                                    >
                                      {roles.map((role, index) => (
                                        <option key={index} value={role}>
                                          {role}
                                        </option>
                                      ))}
                                    </select>
                                    <span
                                      className={styles.maskingStatus}
                                      style={{
                                        color: getStatusColor(maskingStatus),
                                      }}
                                      title={`${t("status")}: ${t(maskingStatus) || maskingStatus}`}
                                    >
                                      {t(maskingStatus) || maskingStatus}
                                    </span>
                                  </div>
                                );
                              }
                            }
                            // For real users, always show "-" for non-admins
                            if (String(u?.type) === "real" && !isAdmin) {
                              return <span className={styles.noRoles}>-</span>;
                            }
                            
                            // For real users (admin view), show their own roles if they have any
                            if (String(u?.type) === "real" && currentUser) {
                              // Check if current user has any roles in entities
                              const myRoles = [];
                              
                              Object.keys(entities).forEach(collection => {
                                const entityList = entities[collection];
                                if (Array.isArray(entityList)) {
                                  entityList.forEach(entity => {
                                    const assignments = entity.assignments || [];
                                    
                                    // Check if current user has a role in this entity
                                    const myAssignment = assignments.find(
                                      (a) => String(a?.userId || a?.email) === String(currentUser.id || currentUser.email)
                                    );
                                    
                                    if (myAssignment && myAssignment.role) {
                                      const entityName = entity.name || `${collection}:${entity.id}`;
                                      const status = myAssignment.masking || myAssignment.status || "public";
                                      
                                      // Avoid duplicate roles from same entity
                                      const existingRole = myRoles.find(
                                        r => r.role === myAssignment.role && r.entity === entityName
                                      );
                                      
                                      if (!existingRole) {
                                        myRoles.push({
                                          role: myAssignment.role,
                                          entity: entityName,
                                          status: status
                                        });
                                      }
                                    }
                                  });
                                }
                              });
                              
                              if (myRoles.length > 0) {
                                return (
                                  <div className={styles.roleSelector}>
                                    <select
                                      value={myRoles[0]?.role || ""}
                                      className={styles.roleSelect}
                                      title={`${t("myRoles")}: ${myRoles.map(r => r.role).join(", ")}`}
                                    >
                                      {myRoles.map((r, index) => (
                                        <option key={index} value={r.role}>
                                          {r.role}
                                        </option>
                                      ))}
                                    </select>
                                    <span
                                      className={styles.maskingStatus}
                                      style={{
                                        color: getStatusColor(myRoles[0]?.status || "public"),
                                      }}
                                      title={`${t("status")}: ${t(myRoles[0]?.status) || myRoles[0]?.status}`}
                                    >
                                      {t(myRoles[0]?.status) || myRoles[0]?.status}
                                    </span>
                                  </div>
                                );
                              }
                            }
                            
                            // For real users, show "-" if no roles found
                            return <span className={styles.noRoles}>-</span>;
                          })()}
                        </td>
                        <td className={styles.colActions}>
                          {/* Only show delete button for admins */}
                          {isAdmin && (
                            <IconButton
                              color="error"
                              size="small"
                              disabled={
                                savingUserId === u.id || deletingUserId === u.id
                                }
                              onClick={() => handleDeleteUser(u)}
                              title={t("deleteUser")}
                              aria-label={t("deleteUser")}
                            >
                              <DeleteIcon />
                            </IconButton>
                          )}
                        </td>
                      </tr>
                    ));
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === contentTabIndex && (
        <div className={styles.section}>
          <Box
            className={styles.contentHeader}
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              mb: 2,
            }}
          >
            <div className={`${styles.rowInline} ${styles.gap12}`}>
              <h2 className={styles.noMargin}>{t("contentAccessibility")}</h2>
              {isAdmin && (
                <label
                  className={`${styles.inlineRow} ${styles.gap6} ${styles.fw400}`}
                  title={t("adminRestrictToMyContent")}
                >
                  <input
                    type="checkbox"
                    checked={adminRestrictToMine}
                    onChange={(e) => setAdminRestrictToMine(e.target.checked)}
                  />
                  <span className={styles.text14}>
                    {t("adminRestrictToMyContent")}
                  </span>
                </label>
              )}
            </div>
            <div
              className={`${styles.rowWrap} ${styles.gap12} ${styles.contentFilters}`}
            >
              {(() => {
                const typeOptions = [
                  { value: "projects", label: t("projects") },
                  { value: "activitys", label: t("activities") },
                  { value: "resources", label: t("resources") || "Resources" },
                ];
                const allTypeValues = typeOptions.map((o) => o.value);
                const selected = Array.isArray(typeFilters)
                  ? typeFilters
                  : allTypeValues; // when null => visually select all
                const handleChange = (e) => {
                  // Prevent scroll jump when filtering by type
                  try {
                    snapScroll();
                  } catch {}
                  const value = e.target.value;
                  let arr = Array.isArray(value)
                    ? value
                    : typeof value === "string"
                    ? value.split(",")
                    : [];
                  // Sentinel actions: execute immediately
                  if (arr.includes("__clear")) {
                    setTypeFilters([]);
                    // close menu by blurring select
                    try {
                      document.activeElement && document.activeElement.blur();
                    } catch {}
                    try {
                      restoreScroll();
                    } catch {}
                    return;
                  }
                  if (arr.includes("__all")) {
                    setTypeFilters(null);
                    try {
                      document.activeElement && document.activeElement.blur();
                    } catch {}
                    try {
                      restoreScroll();
                    } catch {}
                    return;
                  }
                  // Drop special action items if they leak into the value
                  arr = arr.filter((v) => !String(v).startsWith("__"));
                  // If user selects all items, set to null to mean 'all'
                  if (arr.length === typeOptions.length) {
                    setTypeFilters(null);
                  } else {
                    setTypeFilters(arr);
                  }
                  try {
                    restoreScroll();
                  } catch {}
                };
                return (
                  <div className={`${styles.inlineRow} ${styles.gap8}`}>
                    <TextField
                      size="small"
                      label={t("filterByType")}
                      select
                      value={selected}
                      onChange={handleChange}
                      SelectProps={{
                        multiple: true,
                        renderValue: (sel) => {
                          // Compact summary: don't list individual selections
                          if (typeFilters === null) return t("all");
                          const arr = sel || [];
                          if (arr.length === 0) return t("none");
                          return `${arr.length} ${
                            t("items Selected") || "Items selected"
                          }`;
                        },
                      }}
                      className={styles.minW240}
                      sx={{
                        minWidth: 150,
                        "& .MuiInputBase-root": {
                          color: "#e0e0e0",
                          backgroundColor: "#232b33",
                        },
                        "& .MuiOutlinedInput-notchedOutline": {
                          borderColor: "#2f3b45",
                        },
                        "&:hover .MuiOutlinedInput-notchedOutline": {
                          borderColor: "#3a99f8",
                        },
                        "& .MuiFormLabel-root": { color: "#9db2c7" },
                        "& .MuiFormLabel-root.Mui-focused": {
                          color: "#a5c8f7",
                        },
                      }}
                    >
                      {typeOptions.length > 3 && [
                        <MenuItem
                          key="__type_select_all"
                          value="__all"
                          selected={selected.length === allTypeValues.length}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            try {
                              snapScroll();
                            } catch {}
                            setTypeFilters(null);
                            try {
                              document.activeElement &&
                                document.activeElement.blur();
                            } catch {}
                            try {
                              restoreScroll();
                            } catch {}
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            try {
                              snapScroll();
                            } catch {}
                            setTypeFilters(null);
                            try {
                              restoreScroll();
                            } catch {}
                          }}
                        >
                          <ListItemText primary={t("all")} />
                        </MenuItem>,
                        <MenuItem
                          key="__type_clear"
                          value="__clear"
                          selected={selected.length === 0}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            try {
                              snapScroll();
                            } catch {}
                            setTypeFilters([]);
                            try {
                              document.activeElement &&
                                document.activeElement.blur();
                            } catch {}
                            try {
                              restoreScroll();
                            } catch {}
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            try {
                              snapScroll();
                            } catch {}
                            setTypeFilters([]);
                            try {
                              restoreScroll();
                            } catch {}
                          }}
                        >
                          <ListItemText primary={t("clear")} />
                        </MenuItem>,
                      ]}
                      {typeOptions.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>
                          <Checkbox
                            checked={selected.indexOf(opt.value) > -1}
                          />
                          <ListItemText primary={opt.label} />
                        </MenuItem>
                      ))}
                    </TextField>
                  </div>
                );
              })()}
              {(() => {
                const roleOptions =
                  allMyRoleOptions && allMyRoleOptions.length
                    ? allMyRoleOptions
                    : ["owner", "creator", "assignee", "project owner", "coordinator", "provider"];
                const selected = roleFilterActive
                  ? roleOptions.filter((r) => roleFilters[r])
                  : roleOptions;
                const handleChange = (e) => {
                  // Prevent scroll jump when filtering by roles
                  try {
                    snapScroll();
                  } catch {}
                  const value = e.target.value;
                  let arr = Array.isArray(value)
                    ? value
                    : typeof value === "string"
                    ? value.split(",")
                    : [];
                  // Sentinel actions: execute immediately
                  if (arr.includes("__clear")) {
                    const none = roleOptions.reduce((acc, r) => {
                      acc[r] = false;
                      return acc;
                    }, {});
                    setRoleFilters(none);
                    setRoleFilterActive(true);
                    try {
                      document.activeElement && document.activeElement.blur();
                    } catch {}
                    try {
                      restoreScroll();
                    } catch {}
                    return;
                  }
                  if (arr.includes("__all")) {
                    const all = roleOptions.reduce((acc, r) => {
                      acc[r] = true;
                      return acc;
                    }, {});
                    setRoleFilters(all);
                    setRoleFilterActive(false);
                    try {
                      document.activeElement && document.activeElement.blur();
                    } catch {}
                    try {
                      restoreScroll();
                    } catch {}
                    return;
                  }
                  // Drop special action items if they leak into the value
                  arr = arr.filter((v) => !String(v).startsWith("__"));
                  setRoleFilters(
                    roleOptions.reduce((acc, r) => {
                      acc[r] = arr.includes(r);
                      return acc;
                    }, {})
                  );
                  // If all selected -> treat as ALL (not active); otherwise active
                  setRoleFilterActive(arr.length !== roleOptions.length);
                  try {
                    restoreScroll();
                  } catch {}
                };
                return (
                  <div className={`${styles.inlineRow} ${styles.gap8}`}>
                    <TextField
                      size="small"
                      label={t("filterByMyRoles")}
                      select
                      value={selected}
                      onChange={handleChange}
                      SelectProps={{
                        multiple: true,
                        renderValue: (sel) => {
                          const arr = sel || [];
                          // When filter is inactive or all selected, show ALL
                          if (!roleFilterActive) return t("all");
                          if (arr.length === 0) return t("none");
                          if (arr.length === roleOptions.length)
                            return t("all");
                          // Compact summary: show count + label only
                          return `${arr.length} ${
                            t("items Selected") || "Items selected"
                          }`;
                        },
                      }}
                      className={styles.minW280}
                      sx={{
                        minWidth: 160,
                        "& .MuiInputBase-root": {
                          color: "#e0e0e0",
                          backgroundColor: "#232b33",
                        },
                        "& .MuiOutlinedInput-notchedOutline": {
                          borderColor: "#2f3b45",
                        },
                        "&:hover .MuiOutlinedInput-notchedOutline": {
                          borderColor: "#3a99f8",
                        },
                        "& .MuiFormLabel-root": { color: "#9db2c7" },
                        "& .MuiFormLabel-root.Mui-focused": {
                          color: "#a5c8f7",
                        },
                      }}
                    >
                      {roleOptions.length > 3 && [
                        <MenuItem
                          key="__role_select_all"
                          value="__all"
                          selected={selected.length === roleOptions.length}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            try {
                              snapScroll();
                            } catch {}
                            const all = roleOptions.reduce((acc, r) => {
                              acc[r] = true;
                              return acc;
                            }, {});
                            setRoleFilters(all);
                            setRoleFilterActive(false);
                            try {
                              document.activeElement &&
                                document.activeElement.blur();
                            } catch {}
                            try {
                              restoreScroll();
                            } catch {}
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            try {
                              snapScroll();
                            } catch {}
                            const all = roleOptions.reduce((acc, r) => {
                              acc[r] = true;
                              return acc;
                            }, {});
                            setRoleFilters(all);
                            setRoleFilterActive(false);
                            try {
                              restoreScroll();
                            } catch {}
                          }}
                        >
                          <ListItemText primary={t("all")} />
                        </MenuItem>,
                        <MenuItem
                          key="__role_clear"
                          value="__clear"
                          selected={selected.length === 0}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            try {
                              snapScroll();
                            } catch {}
                            const none = roleOptions.reduce((acc, r) => {
                              acc[r] = false;
                              return acc;
                            }, {});
                            setRoleFilters(none);
                            setRoleFilterActive(true);
                            try {
                              document.activeElement &&
                                document.activeElement.blur();
                            } catch {}
                            try {
                              restoreScroll();
                            } catch {}
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            try {
                              snapScroll();
                            } catch {}
                            const none = roleOptions.reduce((acc, r) => {
                              acc[r] = false;
                              return acc;
                            }, {});
                            setRoleFilters(none);
                            setRoleFilterActive(true);
                            try {
                              restoreScroll();
                            } catch {}
                          }}
                        >
                          <ListItemText primary={t("clear")} />
                        </MenuItem>,
                      ]}
                      {roleOptions.map((r) => (
                        <MenuItem key={r} value={r}>
                          <Checkbox checked={selected.indexOf(r) > -1} />
                          <ListItemText primary={t(r)} />
                        </MenuItem>
                      ))}
                    </TextField>
                  </div>
                );
              })()}
              <TextField
                size="small"
                label={t("search")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{
                  minWidth: 130,
                  "& .MuiInputBase-root": {
                    color: "#e0e0e0",
                    backgroundColor: "#232b33",
                  },
                  "& .MuiOutlinedInput-notchedOutline": {
                    borderColor: "#2f3b45",
                  },
                  "&:hover .MuiOutlinedInput-notchedOutline": {
                    borderColor: "#3a99f8",
                  },
                  "& .MuiFormLabel-root": { color: "#9db2c7" },
                  "& .MuiFormLabel-root.Mui-focused": { color: "#a5c8f7" },
                }}
              />
            </div>
          </Box>
          {/* Global ALL/CLEAR buttons removed per request */}
          {loadingEntities ? (
            <div>{t("loading")}</div>
          ) : (
            (() => {
              if (!entities) return <div>{t("noDataAvailable")}</div>;
              const entries = Object.entries(entities).flatMap(
                ([collection, list]) => {
                  return (Array.isArray(list) ? list : [])
                    .filter((e) => e && e.id != null)
                    .map((e) => ({
                      collection,
                      entity: e,
                    }));
                }
              );
              const f = search.trim().toLowerCase();
              const filtered = entries.filter(({ collection, entity }) => {
                // Base restriction: non-admins always restricted.
                // Admins: respect toggle (when true restrict; when false show everything)
                if (!isAdmin || adminRestrictToMine) {
                  const myAllRoles = deriveMyRoles(collection, entity) || [];
                  
                  const substantive = [
                    "owner",
                    "creator",
                    "assignee",
                    "project owner",
                    "coordinator",
                    "provider",
                  ];
                  
                  // Check for substantive roles OR any pending role
                  const hasAnyRole = myAllRoles.some((r) =>
                    substantive.includes(r.toLowerCase())
                  ) || myAllRoles.some((r) => {
                    // Check if user has any pending role in this entity
                    const assignments = entity.assignments || [];
                    return assignments.some((assignment) => {
                      const userMatch = 
                        (assignment.targetUserId === currentUser.id) ||
                        (assignment.targetEmail === currentUser.email) ||
                        (assignment.userId === currentUser.id) ||
                        (assignment.userEmail === currentUser.email);
                      
                      return userMatch && (
                        String(assignment.status || "").toLowerCase() === "pending" ||
                        String(assignment.masking || "").toLowerCase() === "pending"
                      );
                    });
                  });
                  
                  if (!hasAnyRole) return false;
                }
                if (Array.isArray(typeFilters)) {
                  // Empty means explicit 'none'
                  if (typeFilters.length === 0) return false;
                  if (!typeFilters.includes(collection)) return false;
                }
                // Role-based filter
                const activeRoles = Object.keys(roleFilters).filter(
                  (k) => roleFilters[k]
                );
                if (roleFilterActive) {
                  // When active and none selected => show none
                  if (activeRoles.length === 0) return false;
                  const mine = deriveMyRoles(collection, entity) || [];
                  const hasOne = activeRoles.some((r) => mine.includes(r));
                  if (!hasOne) return false;
                }
                if (!f) return true;
                const name = (
                  entity.projectname ||
                  entity.activityname ||
                  entity.resourcename ||
                  entity.name ||
                  entity.id ||
                  ""
                ).toString();
                return name.toLowerCase().includes(f);
              });
              return (
                <div className={styles.tableContainer}>
                  <div className={styles.scrollIndicator}>
                    <ArrowLeftIcon className={styles.scrollArrowLeft} />
                    <span className={styles.scrollText}>
                      {t("swipeToScroll")}
                    </span>
                    <ArrowRightIcon className={styles.scrollArrowRight} />
                  </div>
                  <div className={styles.tableScroll}>
                    <table className={`${styles.table} ${styles.stickyTable}`}>
                      <thead>
                        <tr>
                          <th
                            className={`${styles.colType110} ${styles.stickyCol}`}
                          >
                            {t("type")}
                          </th>
                          <th
                            className={`${styles.colName} ${styles.stickyCol2}`}
                          >
                            {t("name")}
                          </th>
                          <th className={styles.colMyRoles200}>{t("myRoles")}</th>
                          <th className={styles.colVisibility180}>
                            {t("visibility")}
                          </th>
                          <th className={styles.colViewers220}>{t("viewers")}</th>
                          <th className={styles.colEditors220}>{t("editors")}</th>
                          {isAdmin && (
                            <th className={styles.colActions100}>
                              {t("actions")}
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map(({ collection, entity }) => {
                          if (!entity || entity.id == null) return null;
                          const key = `${collection}:${entity.id}`;
                          const name = displayNameFor(collection, entity);
                          const entityLink = entityHref(collection, entity);
                          const labelMap = {
                            projects: t("Project"),
                            activitys: t("Activity"),
                            resources: t("resources") || "Resource",
                          };
                          const aclEdit = entity.acl?.edit || [];
                          const aclView = entity.acl?.view || [];
                          // Deleters removed: ignore entity.acl.delete
                          const isOpen = !!expandedAclRows[key];
                          const myRoles = deriveMyRoles(collection, entity);
                          // Who can modify ACL controls: Use same logic as entity edit permissions
                          const canModifyAcl = (() => {
                            if (!currentUser) return false;
                            if (isAdmin) return true;
                            
                            const meId = String(currentUser.id || "");
                            const meEmail = String(currentUser.email || "").toLowerCase();
                                                        
                            // Check assignments for primary role
                            let hasPrimaryRole = false;
                            let isCreator = false;
                            let hasEditRole = false;
                            
                            if (Array.isArray(entity.assignments)) {
                              // Check for primary roles and creator
                              entity.assignments.forEach((assignment) => {
                                const roleMatch = String(assignment.role || "").toLowerCase();
                                const userMatch = 
                                  (assignment.targetUserId && String(assignment.targetUserId) === meId) ||
                                  (assignment.targetEmail && String(assignment.targetEmail).toLowerCase() === meEmail);
                                
                                if (userMatch) {
                                  if (roleMatch === "creator") {
                                    isCreator = true;
                                  }
                                  
                                  // Check for edit roles
                                  if (roleMatch === "can-edit") {
                                    hasEditRole = true;
                                  }
                                  
                                  // Check for primary roles based on entity type (only if not pending/rejected)
                                  const maskingStatus = String(assignment.masking || assignment.status || "").toLowerCase();
                                  const isActive = maskingStatus !== "rejected" && maskingStatus !== "pending";
                                  
                                  if (isActive) {
                                    if (collection === "projects" && roleMatch === "project owner") {
                                      hasPrimaryRole = true;
                                    } else if (collection === "activitys" && roleMatch === "coordinator") {
                                      hasPrimaryRole = true;
                                    } else if (collection === "resources" && roleMatch === "provider") {
                                      hasPrimaryRole = true;
                                    }
                                  }
                                }
                              });
                            }
                            
                            // Special logic for projects: check project owner permissions
                            if (collection === "projects") {
                              
                              // Check if current user is creator via creatorId
                              const isCreatorById = String(entity.creatorId || "") === meId;
                              
                              // Check both stakeholders and team arrays for Project Owner (matching backend logic)
                              const allMembers = [
                                ...(Array.isArray(entity.stakeholders) ? entity.stakeholders : []),
                                ...(Array.isArray(entity.team) ? entity.team : [])
                              ];
                              
                              const isProjectOwner = allMembers.some(
                                (s) =>
                                  s &&
                                  String(s.role || "").toLowerCase() === "project owner" &&
                                  (String(s.userId || "") === meId ||
                                    String(s.assignment?.targetEmail || "").toLowerCase() === meEmail) &&
                                  String(s.assignment?.masking || s.assignment?.status || "").toLowerCase() !== "rejected" &&
                                  String(s.assignment?.masking || s.assignment?.status || "").toLowerCase() !== "pending"
                              );
                                                            
                              // Use creator check from either method
                              const finalIsCreator = isCreatorById || isCreator;
                              
                              // If project owner, they can edit
                              if (isProjectOwner) {
                                return true;
                              }
                              
                              // Otherwise, only creator can edit
                              return finalIsCreator;
                            }
                            
                            // For other entity types, use existing logic
                            // If primary role exists, only primary role can edit
                            if (hasPrimaryRole) return true;
                            
                            // If no primary role, creator can edit
                            if (isCreator) return true;
                          
                            
                            return false;
                          })();
                          
                          // Who can add new users: Only admins and primary roles (not just editors)
                          const canAddUsers = (() => {
                            if (!currentUser) return false;
                            if (isAdmin) return true;
                            
                            const meId = String(currentUser.id || "");
                            const meEmail = String(currentUser.email || "").toLowerCase();
                            
                            // Check assignments for primary role
                            let hasPrimaryRole = false;
                            let isCreator = false;
                            
                            if (Array.isArray(entity.assignments)) {
                              // Check for primary roles and creator
                              entity.assignments.forEach((assignment) => {
                                const roleMatch = String(assignment.role || "").toLowerCase();
                                const userMatch = 
                                  (assignment.targetUserId && String(assignment.targetUserId) === meId) ||
                                  (assignment.targetEmail && String(assignment.targetEmail).toLowerCase() === meEmail);
                                
                                if (userMatch) {
                                  if (roleMatch === "creator") {
                                    isCreator = true;
                                  }
                                  
                                  // Check for primary roles based on entity type (only if not pending/rejected)
                                  const maskingStatus = String(assignment.masking || assignment.status || "").toLowerCase();
                                  const isActive = maskingStatus !== "rejected" && maskingStatus !== "pending";
                                  
                                  if (isActive) {
                                    if (collection === "projects" && roleMatch === "project owner") {
                                      hasPrimaryRole = true;
                                    } else if (collection === "activitys" && roleMatch === "coordinator") {
                                      hasPrimaryRole = true;
                                    } else if (collection === "resources" && roleMatch === "provider") {
                                      hasPrimaryRole = true;
                                    }
                                  }
                                }
                              });
                            }
                            
                            // Special logic for projects: creator can add users until project owner is active
                            if (collection === "projects") {
                              
                              // Check if current user is creator via creatorId or assignments
                              const isCreatorById = String(entity.creatorId || "") === meId;
                              
                              // Check if there's an active project owner
                              const hasActiveProjectOwner = entity.assignments?.some((assignment) => {
                                const roleMatch = String(assignment.role || "").toLowerCase();
                                const userMatch = 
                                  (assignment.targetUserId && String(assignment.targetUserId) === meId) ||
                                  (assignment.targetEmail && String(assignment.targetEmail).toLowerCase() === meEmail);
                                
                                return roleMatch === "project owner" && userMatch;
                              });
                              
                              // Check if project owner is active (not pending/rejected)
                              const projectOwnerAssignment = entity.assignments?.find((assignment) => {
                                const roleMatch = String(assignment.role || "").toLowerCase();
                                return roleMatch === "project owner";
                              });
                              
                              const projectOwnerStatus = String(projectOwnerAssignment?.masking || projectOwnerAssignment?.status || "").toLowerCase();
                              const isProjectOwnerActive = projectOwnerStatus !== "rejected" && projectOwnerStatus !== "pending";
                              
                              // Check if current user is creator via assignments
                              let isCreator = false;
                              if (Array.isArray(entity.assignments)) {
                                entity.assignments.forEach((assignment) => {
                                  const roleMatch = String(assignment.role || "").toLowerCase();
                                  const userMatch = 
                                    (assignment.targetUserId && String(assignment.targetUserId) === meId) ||
                                    (assignment.targetEmail && String(assignment.targetEmail).toLowerCase() === meEmail);
                                                                    
                                  if (userMatch && roleMatch === "creator") {
                                    isCreator = true;
                                  }
                                });
                              }
                              
                              // Use creator check from either method
                              const finalIsCreator = isCreatorById || isCreator;
                              
                              // If project owner exists and is active, they can add users
                              if (hasActiveProjectOwner && isProjectOwnerActive) {
                                return true;
                              }
                              
                              // Otherwise, only creator can add users
                              return finalIsCreator;
                            }
                            
                            // For other entity types, use existing logic
                            // Only primary roles and creators can add users
                            return hasPrimaryRole || isCreator;
                          })();

                          // Who can delete a project: Admin or Project Owner of that project only
                          const canDeleteProject = (() => {
                            if (collection !== "projects") return false;
                            if (isAdmin) return true;
                            // Check Project Owner role in stakeholders
                            if (!Array.isArray(entity.stakeholders))
                              return false;
                            const meId = String(currentUser?.id || "");
                            const meEmail = String(
                              currentUser?.email || ""
                            ).toLowerCase();
                            const meUser = String(
                              currentUser?.username || ""
                            ).toLowerCase();

                            return entity.stakeholders.some((s) => {
                              const role = String(s?.role || "").toLowerCase();
                              const isOwnerRole =
                                role === "project owner" ||
                                (role.includes("project") &&
                                  role.includes("owner"));
                              if (!isOwnerRole) return false;

                              const userVal = s.userId || s.email || s.username;
                              if (!userVal) return false;
                              const uv = String(userVal);
                              return (
                                uv === meId ||
                                uv.toLowerCase() === meEmail ||
                                uv.toLowerCase() === meUser
                              );
                            });
                          })();
                          return (
                            <React.Fragment key={key}>
                              <tr>
                                <td
                                  className={`${styles.colType110} ${styles.stickyCol}`}
                                >
                                  {labelMap[collection] || collection}
                                </td>
                                <td
                                  className={`${styles.colName} ${styles.stickyCol2}`}
                                  title={entity.id}
                                >
                                  {entityLink ? (
                                    <a href={entityLink} title={name}>
                                      {name}
                                    </a>
                                  ) : (
                                    name
                                  )}
                                </td>
                                <td>
                                  {(() => {
                                    const roles = (myRoles || []).filter(
                                      (role) => role !== "can-edit"
                                    );
                                    if (roles.length === 0) {
                                      return (
                                        <span className={styles.noneText}>
                                          -
                                        </span>
                                      );
                                    }
                                    const selectedRole =
                                      selectedRoles[key] || roles[0];

                                    // Get masking status for selected role
                                    const getMaskingStatus = (role) => {
                                      // Creator role is always public/visible
                                      if (role.toLowerCase() === "creator") {
                                        return "public";
                                      }

                                      // Check assignments array or legacy assignment
                                      const assignments =
                                        entity.assignments || [];
                                      const roleAssignment =
                                        assignments.find(
                                          (a) =>
                                            String(
                                              a?.role || ""
                                            ).toLowerCase() ===
                                            role.toLowerCase()
                                        ) || entity.assignment;

                                      // Use masking field, fallback to status for backward compatibility
                                      const masking =
                                        roleAssignment?.masking ||
                                        roleAssignment?.status ||
                                        "public";
                                      const normalizedMasking =
                                        masking === "accepted"
                                          ? "public"
                                          : masking;
                                      return normalizedMasking;
                                    };

                                    const maskingStatus =
                                      getMaskingStatus(selectedRole);
                                    const getStatusColor = (status) => {
                                      switch (status) {
                                        case "public":
                                          return "#7fbf7f";
                                        case "private":
                                          return "#bf7f7f";
                                        case "masked":
                                          return "#7f7fbf";
                                        case "pending":
                                          return "#bfbf7f";
                                        case "rejected":
                                          return "#bf7f7f";
                                        default:
                                          return "#9db2c7";
                                      }
                                    };

                                    return (
                                      <div className={styles.roleSelector}>
                                        <select
                                          value={selectedRole}
                                          onChange={(e) => {
                                            setSelectedRoles((prev) => ({
                                              ...prev,
                                              [key]: e.target.value,
                                            }));
                                          }}
                                          className={styles.roleSelect}
                                        >
                                          {roles.map((role) => (
                                            <option key={role} value={role}>
                                              {role}
                                            </option>
                                          ))}
                                        </select>
                                        <span
                                          className={styles.maskingStatus}
                                          style={{
                                            color:
                                              getStatusColor(maskingStatus),
                                          }}
                                          title={`${t("maskingStatus")}: ${t(maskingStatus) || maskingStatus}`}
                                        >
                                          {t(maskingStatus) || maskingStatus}
                                        </span>
                                      </div>
                                    );
                                  })()}
                                </td>
                                <td>
                                  <select
                                    value={entity.visibility || "public"}
                                    disabled={savingVisibility === key}
                                    onChange={(ev) =>
                                      updateVisibility(
                                        collection,
                                        entity.id,
                                        ev.target.value
                                      )
                                    }
                                  >
                                    {["public", "private", "hidden"].map(
                                      (v) => (
                                        <option key={v} value={v}>
                                          {t(`visibility_${v}`) || t(v) || v}
                                        </option>
                                      )
                                    )}
                                  </select>
                                </td>
                                {/* Viewers cell */}
                                <td>
                                  {entity.visibility === "public" ||
                                  !entity.visibility ? (
                                    <span className={styles.publicViewers}>
                                      {t("everyone")}
                                    </span>
                                  ) : entity.visibility === "private" ? (
                                    <div>
                                      {(() => {
                                        // Filter to only show users that exist in our users database
                                        const allViewers = Array.isArray(
                                          aclView
                                        )
                                          ? aclView
                                          : [];
                                        const viewersList = allViewers.filter(
                                          (viewerEmail) => {
                                            // Check if user exists in users database
                                            return users.some(
                                              (user) =>
                                                user.email &&
                                                user.email.toLowerCase() ===
                                                  viewerEmail.toLowerCase()
                                            );
                                          }
                                        );

                                        // Log invalid users for debugging
                                        const invalidViewers =
                                          allViewers.filter((viewerEmail) => {
                                            return !users.some(
                                              (user) =>
                                                user.email &&
                                                user.email.toLowerCase() ===
                                                  viewerEmail.toLowerCase()
                                            );
                                          });
                                        if (invalidViewers.length > 0) {
                                          console.warn(
                                            `Invalid viewers found in ${collection}:${entity.id}:`,
                                            invalidViewers
                                          );
                                        }

                                        if (viewersList.length === 0) {
                                          return (
                                            <div
                                              className={styles.viewerSelector}
                                            >
                                              <div
                                                className={
                                                  styles.viewerSelectContainer
                                                }
                                              >
                                                <select
                                                  value=""
                                                  onChange={(e) => {
                                                    if (
                                                      e.target.value ===
                                                      "__ADD_NEW__"
                                                    ) {
                                                      setAddingViewer(
                                                        (prev) => ({
                                                          ...prev,
                                                          [key]: true,
                                                        })
                                                      );
                                                    }
                                                  }}
                                                  className={
                                                    styles.viewerSelect
                                                  }
                                                >
                                                  <option value="" disabled>
                                                    {t("dash")}
                                                  </option>
                                                  {canAddUsers && (
                                                    <option value="__ADD_NEW__">
                                                      {t("addNewUser") || "+ Add New User"}
                                                    </option>
                                                  )}
                                                </select>
                                              </div>
                                            </div>
                                          );
                                        }

                                        const selectedViewer =
                                          selectedViewers[key] ||
                                          viewersList[0];

                                        return (
                                          <div
                                            className={styles.viewerSelector}
                                          >
                                            <div
                                              className={
                                                styles.viewerSelectContainer
                                              }
                                            >
                                              <select
                                                value={selectedViewer}
                                                onChange={(e) => {
                                                  if (
                                                    e.target.value ===
                                                    "__ADD_NEW__"
                                                  ) {
                                                    setAddingViewer((prev) => ({
                                                      ...prev,
                                                      [key]: true,
                                                    }));
                                                    return;
                                                  }
                                                  setSelectedViewers(
                                                    (prev) => ({
                                                      ...prev,
                                                      [key]: e.target.value,
                                                    })
                                                  );
                                                }}
                                                className={styles.viewerSelect}
                                              >
                                                {viewersList.map((viewer) => {
                                                  const { label: viewerLabel } =
                                                    userLabelAndHref(viewer);
                                                  return (
                                                    <option
                                                      key={viewer}
                                                      value={viewer}
                                                    >
                                                      {viewerLabel}
                                                    </option>
                                                  );
                                                })}
                                                {canAddUsers && (
                                                  <option value="__ADD_NEW__">
                                                    {t("addNewUser") || "+ Add New User"}
                                                  </option>
                                                )}
                                              </select>
                                              {canModifyAcl && (
                                                <button
                                                  type="button"
                                                  className={
                                                    styles.removeViewerBtn
                                                  }
                                                  title={t("remove")}
                                                  onClick={() =>
                                                    openConfirm({
                                                      title:
                                                        t("confirmTitleDelete"),
                                                      description:
                                                        t(
                                                          "confirmRemoveViewer"
                                                        ) ||
                                                        t(
                                                          "confirmRemoveEditor"
                                                        ),
                                                      onConfirm: () =>
                                                        onRemoveAclInline(
                                                          collection,
                                                          entity,
                                                          "view",
                                                          selectedViewer
                                                        ),
                                                    })
                                                  }
                                                >
                                                  ×
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })()}
                                      {(() => {
                                        return addingViewer[key] && canModifyAcl;
                                      })() && (
                                        <div className={styles.addViewerForm}>
                                          <input
                                            type="text"
                                            list={`view-inline-${key}`}
                                            placeholder={t("selectUsername")}
                                            value={newViewerUsername[key] || ""}
                                            disabled={updatingAclKey === key}
                                            onChange={(e) =>
                                              setNewViewerUsername((v) => ({
                                                ...v,
                                                [key]: e.target.value,
                                              }))
                                            }
                                            className={styles.addViewerInput}
                                          />
                                          <datalist id={`view-inline-${key}`}>
                                            {users.map((u) => (
                                              <option
                                                key={u.id || u.username}
                                                value={u.username || u.name}
                                              >
                                                {u.name || u.username}
                                              </option>
                                            ))}
                                          </datalist>
                                          <button
                                            disabled={updatingAclKey === key}
                                            onClick={() =>
                                              onAddAclInline(
                                                collection,
                                                entity,
                                                "view",
                                                newViewerUsername[key],
                                                () => {
                                                  setNewViewerUsername((v) => ({
                                                    ...v,
                                                    [key]: "",
                                                  }));
                                                  setAddingViewer((s) => ({
                                                    ...s,
                                                    [key]: false,
                                                  }));
                                                }
                                              )
                                            }
                                            className={styles.saveBtn}
                                          >
                                            {t("save")}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setNewViewerUsername((v) => ({
                                                ...v,
                                                [key]: "",
                                              }));
                                              setAddingViewer((s) => ({
                                                ...s,
                                                [key]: false,
                                              }));
                                            }}
                                            className={styles.cancelBtn}
                                          >
                                            {t("cancel")}
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  ) : entity.visibility === "hidden" ? (
                                    <span className={styles.hiddenViewers}>
                                      {t("noOne")}
                                    </span>
                                  ) : (
                                    <span className={styles.noneText}>
                                      {t("dash")}
                                    </span>
                                  )}
                                </td>
                                {/* Editors cell */}
                                <td>
                                  {(() => {
                                    // Filter to only show users that exist in our users database
                                    const allEditors = Array.isArray(aclEdit)
                                      ? aclEdit
                                      : [];
                                    const editorsList = allEditors.filter(
                                      (editorEmail) => {
                                        // Check if user exists in users database
                                        return users.some(
                                          (user) =>
                                            user.email &&
                                            user.email.toLowerCase() ===
                                              editorEmail.toLowerCase()
                                        );
                                      }
                                    );

                                    // Log invalid users for debugging
                                    const invalidEditors = allEditors.filter(
                                      (editorEmail) => {
                                        return !users.some(
                                          (user) =>
                                            user.email &&
                                            user.email.toLowerCase() ===
                                              editorEmail.toLowerCase()
                                        );
                                      }
                                    );
                                    if (invalidEditors.length > 0) {
                                      console.warn(
                                        `Invalid editors found in ${collection}:${entity.id}:`,
                                        invalidEditors
                                      );
                                    }

                                    if (editorsList.length === 0) {
                                      return (
                                        <div className={styles.viewerSelector}>
                                          <div
                                            className={
                                              styles.viewerSelectContainer
                                            }
                                          >
                                            <select
                                              value=""
                                              onChange={(e) => {
                                                if (
                                                  e.target.value ===
                                                  "__ADD_NEW__"
                                                ) {
                                                  setAddingEditor((prev) => ({
                                                    ...prev,
                                                    [key]: true,
                                                  }));
                                                }
                                              }}
                                              className={styles.viewerSelect}
                                            >
                                              <option value="" disabled>
                                                {t("dash")}
                                              </option>
                                              {canAddUsers && (
                                                <option value="__ADD_NEW__">
                                                  {t("addNewUser") || "+ Add New User"}
                                                </option>
                                              )}
                                            </select>
                                          </div>
                                        </div>
                                      );
                                    }

                                    const selectedEditor =
                                      selectedEditors[key] || editorsList[0];

                                    return (
                                      <div className={styles.viewerSelector}>
                                        <div
                                          className={
                                            styles.viewerSelectContainer
                                          }
                                        >
                                          <select
                                            value={selectedEditor}
                                            onChange={(e) => {
                                              if (
                                                e.target.value === "__ADD_NEW__"
                                              ) {
                                                setAddingEditor((prev) => ({
                                                  ...prev,
                                                  [key]: true,
                                                }));
                                                return;
                                              }
                                              setSelectedEditors((prev) => ({
                                                ...prev,
                                                [key]: e.target.value,
                                              }));
                                            }}
                                            className={styles.viewerSelect}
                                          >
                                            {editorsList.map((editor) => {
                                              const { label: editorLabel } =
                                                userLabelAndHref(editor);
                                              return (
                                                <option
                                                  key={editor}
                                                  value={editor}
                                                >
                                                  {editorLabel}
                                                </option>
                                              );
                                            })}
                                            {canAddUsers && (
                                              <option value="__ADD_NEW__">
                                                + Add New User
                                              </option>
                                            )}
                                          </select>
                                          {canModifyAcl && (
                                            <button
                                              type="button"
                                              className={styles.removeViewerBtn}
                                              title={t("remove")}
                                              onClick={() =>
                                                openConfirm({
                                                  title:
                                                    t("confirmTitleDelete"),
                                                  description: t(
                                                    "confirmRemoveEditor"
                                                  ),
                                                  onConfirm: () =>
                                                    onRemoveAclInline(
                                                      collection,
                                                      entity,
                                                      "edit",
                                                      selectedEditor
                                                    ),
                                                })
                                              }
                                            >
                                              ×
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })()}
                                  {addingEditor[key] && canModifyAcl && (
                                    <div className={styles.addViewerForm}>
                                      <input
                                        type="text"
                                        list={`edit-inline-${key}`}
                                        placeholder={t("selectUsername")}
                                        value={newEditorUsername[key] || ""}
                                        disabled={updatingAclKey === key}
                                        onChange={(e) =>
                                          setNewEditorUsername((v) => ({
                                            ...v,
                                            [key]: e.target.value,
                                          }))
                                        }
                                        className={styles.addViewerInput}
                                      />
                                      <datalist id={`edit-inline-${key}`}>
                                        {users.map((u) => (
                                          <option
                                            key={u.id || u.username}
                                            value={u.username || u.name}
                                          >
                                            {u.name || u.username}
                                          </option>
                                        ))}
                                      </datalist>
                                      <button
                                        disabled={updatingAclKey === key}
                                        onClick={() =>
                                          onAddAclInline(
                                            collection,
                                            entity,
                                            "edit",
                                            newEditorUsername[key],
                                            () => {
                                              setNewEditorUsername((v) => ({
                                                ...v,
                                                [key]: "",
                                              }));
                                              setAddingEditor((s) => ({
                                                ...s,
                                                [key]: false,
                                              }));
                                            }
                                          )
                                        }
                                        className={styles.saveBtn}
                                      >
                                        {t("save")}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setNewEditorUsername((v) => ({
                                            ...v,
                                            [key]: "",
                                          }));
                                          setAddingEditor((s) => ({
                                            ...s,
                                            [key]: false,
                                          }));
                                        }}
                                        className={styles.cancelBtn}
                                      >
                                        {t("cancel")}
                                      </button>
                                    </div>
                                  )}
                                </td>
                                {/* Actions cell for admin only */}
                                {isAdmin && (
                                  <td className={styles.actionsCell}>
                                    {((collection === "projects" &&
                                      (isAdmin || canDeleteProject)) ||
                                      (collection === "resources" && isAdmin) ||
                                      (collection === "activitys" && isAdmin) ||
                                      <button
                                        type="button"
                                        className={styles.actionDeleteBtn}
                                        title={t("delete")}
                                        onClick={() => {
                                          const confirmMessage =
                                            collection === "projects"
                                              ? t("confirmDeleteProject")
                                              : collection === "resources"
                                              ? t("confirmDeleteResource") || `Delete resource "${name}"?`
                                              : collection === "activitys"
                                              ? t("confirmDeleteActivity") ||
                                                `Delete activity "${name}"?`
                                            
                                              : `Delete ${collection} "${name}"?`;

                                          openConfirm({
                                            title: t("confirmTitleDelete"),
                                            description: confirmMessage,
                                            onConfirm: () =>
                                              deleteEntity(
                                                collection,
                                                entity.id
                                              ),
                                          });
                                        }}
                                      >
                                        🗑️
                                      </button>
                                    )}
                                  </td>
                                )}
                              </tr>
                              {isOpen && (
                                <tr>
                                  <td colSpan={isAdmin ? 7 : 6}>
                                    <div className={styles.aclEditor}>
                                      <div className={styles.aclColumn}>
                                        <div className={styles.aclLabel}>
                                          {t("editAcl")}
                                        </div>
                                        <AclInlineEditor
                                          users={users}
                                          disabled={updatingAclKey === key}
                                          listId={`edit-${key}`}
                                          existing={aclEdit}
                                          onAdd={(email, done) =>
                                            onAddAclInline(
                                              collection,
                                              entity,
                                              "edit",
                                              email,
                                              done
                                            )
                                          }
                                          onRemove={(email) =>
                                            onRemoveAclInline(
                                              collection,
                                              entity,
                                              "edit",
                                              email
                                            )
                                          }
                                        />
                                      </div>
                                      {/* Viewers column (only meaningful for private visibility) */}
                                      {entity.visibility === "private" && (
                                        <div className={styles.aclColumn}>
                                          <div className={styles.aclLabel}>
                                            {t("viewAcl")}
                                          </div>
                                          <AclInlineEditor
                                            users={users}
                                            disabled={updatingAclKey === key}
                                            listId={`view-${key}`}
                                            existing={aclView}
                                            onAdd={(email, done) =>
                                              onAddAclInline(
                                                collection,
                                                entity,
                                                "view",
                                                email,
                                                done
                                              )
                                            }
                                            onRemove={(email) =>
                                              onRemoveAclInline(
                                                collection,
                                                entity,
                                                "view",
                                                email
                                              )
                                            }
                                          />
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        onClose={closeConfirm}
        onConfirm={confirmState.onConfirm}
      />

      {/* Delete User Confirmation Dialog */}
      <Dialog
        open={deleteUserDialog.open}
        onClose={() => setDeleteUserDialog({ open: false, user: null })}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>{t("deleteUser")}</DialogTitle>
        <DialogContent>
          <Typography>
            {t("confirmDeleteUserGeneric")}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setDeleteUserDialog({ open: false, user: null })}
            color="inherit"
          >
            {t("cancel")}
          </Button>
          <Button onClick={confirmDeleteUser} color="error" variant="contained">
            {t("delete")}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}

// Global confirm dialog for this Settings page
function ConfirmDialog({ open, title, description, onClose, onConfirm }) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      {title ? <DialogTitle>{title}</DialogTitle> : null}
      {description ? (
        <DialogContent>
          <Typography variant="body2">{description}</Typography>
        </DialogContent>
      ) : null}
      <DialogActions>
        <Button onClick={onClose}>{t("confirmCancel")}</Button>
        <Button
          onClick={() => {
            try {
              onConfirm && onConfirm();
            } finally {
              onClose();
            }
          }}
          variant="contained"
          color="error"
        >
          {t("confirmDelete")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// Small inline ACL editor component for a row
function AclInlineEditor({
  users = [],
  disabled,
  listId,
  existing = [],
  onAdd,
  onRemove,
}) {
  const [val, setVal] = React.useState("");
  const labelFor = (em) => {
    const u = users.find(
      (x) => (x.email || "").toLowerCase() === String(em).toLowerCase()
    );
    return u ? u.name || u.username || u.email : em;
  };
  return (
    <div>
      <div className={styles.aclInputRow}>
        <input
          list={listId}
          placeholder={t("emailOrPickUser")}
          value={val}
          disabled={disabled}
          onChange={(e) => setVal(e.target.value)}
        />
        <datalist id={listId}>
          {users.map((u) => (
            <option key={u.id || u.email} value={u.email}>
              {(u.name || u.username || u.email) +
                (u.email ? ` — ${u.email}` : "")}
            </option>
          ))}
        </datalist>
        <button
          disabled={disabled}
          onClick={() => {
            const v = val.trim();
            if (!v) return;
            onAdd(v, () => setVal(""));
          }}
        >
          {t("add")}
        </button>
      </div>
      <div className={styles.aclChips}>
        {(existing || []).map((em) => (
          <span className={styles.aclChip} key={em} title={em}>
            {labelFor(em)}
            <button onClick={() => onRemove(em)}>×</button>
          </span>
        ))}
        {(!existing || !existing.length) && (
          <span className={styles.aclEmpty}>{t("empty")}</span>
        )}
      </div>
    </div>
  );
}
