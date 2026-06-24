import React, { useEffect, useState, useMemo, useCallback } from "react";
import { apiFetch } from "../../utils/api";
import { isPrivilegedViewer } from "../../components/roles/RoleStatusTag";
import { t } from "../../i18n";
import { useInboxActions } from "../../hooks/useInboxActions";
import { displayName } from "../../components/common/UserAvatar.jsx";
import { PendingIcon, MaskedIcon } from "../../components/icons/StatusIcons";
import {
  Box,
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from "@mui/material";
import styles from "./inbox.module.css";
import { setTitle } from "../../utils/title";

export default function InboxPage() {
  const [inbox, setInbox] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filterMasking, setFilterMasking] = useState("all");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("all"); // all | unread | read
  // Sticky controls pinned-state shadow
  const [controlsPinned, setControlsPinned] = useState(false);
  const sentinelRef = React.useRef(null);
  // Scroll snapshot/restore like Settings to avoid jumps on bulk updates
  const scrollRef = React.useRef(0);
  const [restoreTick, setRestoreTick] = useState(0);
  const restoringRef = React.useRef(false);
  const snapScroll = useCallback(() => {
    try {
      scrollRef.current =
        window.scrollY ||
        window.pageYOffset ||
        document.documentElement.scrollTop ||
        0;
    } catch {}
  }, []);
  const restoreScroll = useCallback(() => {
    try {
      setRestoreTick((n) => n + 1);
    } catch {}
  }, []);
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
  const [currentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });

  const [resources, setResources] = useState([]);

  const { update } = useInboxActions({ inbox, setInbox, currentUser, setResources });
  // Wrap updates with scroll stabilization
  const updateWithScroll = useCallback(
    (...args) => {
      // snapScroll();
      const res = update(...args);
      // if (res && typeof res.finally === "function") {
      //   res.finally(() => restoreScroll());
      // } else {
      //   // Fallback if non-promise
      //   setTimeout(() => restoreScroll(), 0);
      // }
      return res;
    },
    [update]
  );

  // Remove an inbox item locally and mark as deleted on server (best-effort)
  const removeInboxItem = useCallback(
    async (id) => {
      if (!id) return;
      snapScroll();
      // Optimistic local removal
      setInbox((prev) =>
        Array.isArray(prev) ? prev.filter((x) => x.id !== id) : prev
      );
      try {
        // Try real delete first
        const res = await apiFetch(`/inbox/${id}`, { method: "DELETE" });
        if (!res.ok) {
          // Fallback to legacy update flag if DELETE is not supported
          await apiFetch(`/inbox/${id}/update`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              masking: "rejected",
            }),
          });
        }
      } catch {}
      restoreScroll();
    },
    [setInbox, snapScroll, restoreScroll]
  );

  useEffect(() => {
    // Observe sentinel to toggle pinned shadow when controls bar sticks
    let obs;
    try {
      if (sentinelRef.current && "IntersectionObserver" in window) {
        obs = new IntersectionObserver(
          (entries) => {
            const e = entries[0];
            setControlsPinned(!e.isIntersecting);
          },
          { root: null, threshold: 0, rootMargin: "0px" }
        );
        obs.observe(sentinelRef.current);
      }
    } catch {}

    const load = async () => {
      snapScroll();
      setLoading(true);
      try {
        const res = await apiFetch("/inbox");
        const data = await res.json();
        setInbox(Array.isArray(data) ? data : []);
      } finally {
        setLoading(false);
        restoreScroll();
      }
    };
    load();
    // Removed inbox-refresh listener - updates now happen via optimistic updates only
    return () => {
      try {
        obs && obs.disconnect();
      } catch {}
    };
  }, [snapScroll, restoreScroll]);

  // Dynamic title: A1 – Inbox
  useEffect(() => {
    setTitle(t("inbox") || "Inbox");
  }, []);

  // Prefer full name for "by" labels in Inbox (avoid username fallback)
  const displayFullName = useCallback((u) => {
    try {
      if (!u) return t("user") || "User";
      const nm = String(u?.name || "").trim();
      if (nm) return nm;
      const un = String(u?.username || "").trim();
      if (un) return un;
      // Log when fallback to 'user' (کاربر)
      // ...existing code...
      return t("user") || "User";
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("[Inbox] displayFullName error:", err, u);
      return t("user") || "User";
    }
  }, []);

  // Load users to resolve emails/ids -> display names and links
  const [usersByEmail, setUsersByEmail] = useState({}); // { emailLc: user }
  const [usersById, setUsersById] = useState({}); // { id: user }
  useEffect(() => {
    let cancelled = false;
    const loadUsers = async () => {
      try {
        let res = await apiFetch("/users");
        if (!res.ok) {
          // fallback to public list when unauthenticated
          res = await apiFetch("/users/public");
        }
        const apiResult = (await res.json()) || [];
        // Support both array and {items:[]} shape
        const arr = Array.isArray(apiResult) ? apiResult : Array.isArray(apiResult.items) ? apiResult.items : [];
        const byEmail = {};
        const byId = {};
        (Array.isArray(arr) ? arr : []).forEach((u) => {
          const em = (u?.email || "").toLowerCase();
          if (em) byEmail[em] = u;
          if (u?.id != null) byId[String(u.id)] = u;
        });
        // Expose immediately for debugging
        if (typeof window !== "undefined") {
          window.__usersByEmail = byEmail;
          window.__usersById = byId;
        }
        if (!cancelled) {
          setUsersByEmail(byEmail);
          setUsersById(byId);
        }
      } catch (err) {
        // ...existing code...
      }
    };
    loadUsers();
    return () => {
      cancelled = true;
    };
  }, []);

  // Helper: current user id (prefer localStorage, else lookup by email)
  const meId = useMemo(() => {
    const idFromUser = currentUser?.id ? String(currentUser.id) : null;
    if (idFromUser) return idFromUser;
    const em = (currentUser?.email || "").toLowerCase();
    return usersByEmail[em]?.id ? String(usersByEmail[em].id) : null;
  }, [currentUser, usersByEmail]);

  // Mark one inbox item as read (idempotent); updates server and local state
  const markItemRead = useCallback(
    async (item) => {
      try {
        if (!item?.id) return;
        // If already read for this user, skip
        const rb = Array.isArray(item.readBy) ? item.readBy.map(String) : [];
        const myId = meId;
        if (myId && rb.includes(String(myId))) return;
        await apiFetch(`/inbox/${item.id}/read`, { method: "POST" });
        if (myId) {
          setInbox((prev) =>
            (prev || []).map((it) =>
              it.id === item.id
                ? { ...it, readBy: [...rb, String(myId)], unread: false }
                : it
            )
          );
        }
      } catch {}
    },
    [meId, setInbox]
  );

  // Click handler on the whole card: mark as read unless clicking interactive controls
  const handleCardClick = useCallback(
    (e, item) => {
      try {
        const target = e.target;
        if (
          target &&
          typeof target.closest === "function" &&
          target.closest(
            'a, button, [role="button"], input, textarea, select, .MuiSelect-root, .MuiMenuItem-root, .MuiFormControl-root'
          )
        ) {
          return; // interactive element; let its own handler run
        }
      } catch {}
      markItemRead(item);
    },
    [markItemRead]
  );

  // Resolve display names for items lacking contentName; if content is missing, purge inbox item
  const [nameMap, setNameMap] = useState({}); // key: `${type}:${id}` -> name
  useEffect(() => {
    let cancelled = false;
    const resolveOne = async (item) => {
      const type = item?.type;
      const id = item?.itemId;
      const key = `${type}:${id}`;
      if (!id || nameMap[key]) return;
      try {
        let url = null;
        if (type === "project") url = `/projects/${id}`;
        else if (type === "activity" || type === "activityProjectLink")
          url = `/activitys/${id}`;
        else if (type === "resource") url = `/resources/${id}`;
        if (!url) return;
        const res = await apiFetch(url);
        if (!res.ok) {
          // If content is gone (404/410), remove the inbox item
          if (res.status === 404 || res.status === 410) {
            !cancelled && removeInboxItem(item.id);
          }
          return;
        }
        const obj = await res.json();
        const name =
          obj?.projectname ||
          obj?.activityname ||
          obj?.resourcename ||
          obj?.name ||
          obj?.title ||
          "";
        if (!cancelled && name) {
          setNameMap((prev) => ({ ...prev, [key]: name }));
        }
        // For activityProjectLink, also ensure project exists
        if (type === "activityProjectLink") {
          const pid = item?.meta?.projectId;
          if (pid) {
            try {
              const pres = await apiFetch(`/projects/${pid}`);
              if (!pres.ok && (pres.status === 404 || pres.status === 410)) {
                !cancelled && removeInboxItem(item.id);
              }
            } catch {}
          }
        }
      } catch {}
    };
    (inbox || []).forEach((item) => {
      const type = item?.type;
      // Prefer provided contentName or activityProjectLink meta
      if (item?.contentName) return;
      if (type === "activityProjectLink" && item?.meta?.activityName) return;
      resolveOne(item);
    });
    return () => {
      cancelled = true;
    };
  }, [inbox, nameMap, removeInboxItem]);

  // Compose a localized message with clickable entity names
  const renderMessage = useCallback(
    (item, contentName, contentUrl) => {
      // Never fall back to raw IDs in user-facing text; leave empty until name resolves
      const name = contentName || "";
      // Helper to inject clickable anchors while preserving i18n word order
      const renderTemplateWithLinks = (template, links) => {
        // links: { tokenString: { text, href } }
        const tokens = Object.keys(links || {});
        if (!tokens.length) return template;
        let remaining = template;
        const nodes = [];
        while (true) {
          let earliestIdx = -1;
          let earliestToken = null;
          for (const tok of tokens) {
            const idx = remaining.indexOf(tok);
            if (idx !== -1 && (earliestIdx === -1 || idx < earliestIdx)) {
              earliestIdx = idx;
              earliestToken = tok;
            }
          }
          if (earliestIdx === -1 || !earliestToken) {
            if (remaining) nodes.push(remaining);
            break;
          }
          if (earliestIdx > 0) nodes.push(remaining.slice(0, earliestIdx));
          const link = links[earliestToken];
          nodes.push(
            <a
              key={`${earliestToken}-${nodes.length}`}
              href={link.href}
              target="_self"
              rel="noreferrer"
            >
              {link.text}
            </a>
          );
          remaining = remaining.slice(earliestIdx + earliestToken.length);
        }
        return <>{nodes}</>;
      };

      switch (item?.type) {
        case "activity": {
          const tmpl = t("inbox_assigned_activity");
          let role = item?.role || "";
          // Try to translate role if key exists
          if (role) {
            const roleKey = `role_${role.toLowerCase()}`;
            const translated = t(roleKey);
            if (translated && translated !== roleKey) role = translated;
          }
          const assignedByEmail = (item?.fromEmail || "").toLowerCase();
          const assignedByUser = item?.fromUserId
            ? usersById[String(item.fromUserId)]
            : assignedByEmail
            ? usersByEmail[assignedByEmail]
            : null;
          const assignedByName = assignedByUser
            ? displayFullName(assignedByUser)
            : displayFullName({ email: item?.fromEmail || "" });
          const assignedByLink = item?.fromUserId
            ? `/users/${item.fromUserId}`
            : assignedByUser?.id
            ? `/users/${assignedByUser.id}`
            : null;
          return renderTemplateWithLinks(tmpl, {
            "{{name}}": { text: name, href: contentUrl || "#" },
            "{{role}}": { text: role, href: contentUrl || "#" },
            "{{by}}": { text: assignedByName, href: assignedByLink || "#" },
          });
        }
        case "project": {
          // استفاده از ترجمه اختصاصی با جایگذاری متغیرها
          let role = item?.role || "Project Owner";
          if (role) {
            const roleKey = `role_${role.toLowerCase().replace(/ /g, "_")}`;
            const translated = t(roleKey);
            if (translated && translated !== roleKey) role = translated;
          }
          const assignedByEmail = (item?.fromEmail || "").toLowerCase();
          const assignedByUser = item?.fromUserId
            ? usersById[String(item.fromUserId)]
            : assignedByEmail
            ? usersByEmail[assignedByEmail]
            : null;
          const assignedByName = assignedByUser
            ? displayFullName(assignedByUser)
            : displayFullName({ email: item?.fromEmail || "" });
          // ترجمه با جایگذاری مستقیم
          return t("inbox_assigned_project", {
            role,
            name,
            by: assignedByName
          });
        }
        case "resource": {
          const tmpl = t("inbox_assigned_resource");
          const role = item?.role || "";
          const assignedByEmail = (item?.fromEmail || "").toLowerCase();
          const assignedByUser = item?.fromUserId
            ? usersById[String(item.fromUserId)]
            : assignedByEmail
            ? usersByEmail[assignedByEmail]
            : null;
          const assignedByName = assignedByUser
            ? displayFullName(assignedByUser)
            : displayFullName({ email: item?.fromEmail || "" });
          const assignedByLink = item?.fromUserId
            ? `/users/${item.fromUserId}`
            : assignedByUser?.id
            ? `/users/${assignedByUser.id}`
            : null;
          return renderTemplateWithLinks(tmpl, {
            "{{name}}": { text: name, href: contentUrl || "#" },
            "{{role}}": { text: role, href: contentUrl || "#" },
            "{{by}}": { text: assignedByName, href: assignedByLink || "#" },
          });
        }
        case "projectAssignment": {
          const tmpl = t("inbox_projectAssignment");
          const role = item?.role || "";
          const assignedByEmail = (item?.fromEmail || "").toLowerCase();
          const assignedByUser = item?.fromUserId
            ? usersById[String(item.fromUserId)]
            : assignedByEmail
            ? usersByEmail[assignedByEmail]
            : null;
          const assignedByName = assignedByUser
            ? displayFullName(assignedByUser)
            : displayFullName({ email: item?.fromEmail || "" });
          const assignedByLink = item?.fromUserId
            ? `/users/${item.fromUserId}`
            : assignedByUser?.id
            ? `/users/${assignedByUser.id}`
            : null;
          return renderTemplateWithLinks(tmpl, {
            "{{project}}": { text: name, href: contentUrl || "#" },
            "{{role}}": { text: role, href: contentUrl || "#" },
            "{{by}}": {
              text: assignedByName,
              href: assignedByLink || "#",
            },
          });
        }
        case "follow": {
          const tmpl = t("inbox_follow_you");
          const followerName = name;
          const followerUrl = item?.fromUserId
            ? `/users/${item.fromUserId}`
            : "#";
          return renderTemplateWithLinks(tmpl, {
            "{{user}}": { text: followerName, href: followerUrl },
          });
        }
        case "projectStakeholder": {
          const tmpl = t("inbox_projectStakeholder_invite");
          return renderTemplateWithLinks(tmpl, {
            "{{project}}": { text: name, href: contentUrl || "#" },
          });
        }
        case "activityProjectLink": {
          const activityName = name;
          const activityHref =
            contentUrl || (item?.itemId ? `/activitys/${item.itemId}` : "#");
          const projectName = item?.meta?.projectName || "";
          const projectHref = item?.meta?.projectId
            ? `/projects/${item.meta.projectId}`
            : "#";
          const tmpl = t("inbox_activityProjectLink_request");
          return renderTemplateWithLinks(tmpl, {
            "{{activity}}": { text: activityName, href: activityHref },
            "{{project}}": { text: projectName, href: projectHref },
          });
        }
        case "role_assignment": {
          // Translate role assignment messages using i18n
          const userLang = currentUser?.language || localStorage.getItem('locale') || localStorage.getItem('language') || 'en';
          const isPersian = userLang === 'fa';
          
          if (isPersian && typeof item?.message === 'string') {
            // Use i18n for Persian translation
            const legalUserName = item.legalUserName || '';
            const roles = Array.isArray(item.roles) ? item.roles.join(' و ') : (item.role || '');
            
            return t('inbox_role_assignment_message', {
              legalUserName,
              roles
            });
          }
          
          // Return original English message
          return typeof item?.message === 'string' ? item.message : String(item?.message || "");
        }
        default:
          // Ensure we return a string, not an object
          return typeof item?.message === 'string' ? item.message : String(item?.message || "");
      }
    },
    [usersByEmail, usersById]
  );

  // No display preference UI; users are always shown with full names elsewhere

  const filtered = useMemo(() => {
    const list = inbox.filter((item) => {
      // Hide legacy stakeholder invite messages
      if (item?.type === "projectStakeholder") return false;
      if (
        filterMasking !== "all" &&
        (item.masking || "").toString() !== filterMasking
      )
        return false;
      if (search) {
        const s = search.toLowerCase();
        const text = (
          item.type +
          " " +
          (item.contentName || "") +
          " " +
          (item.message || "") +
          " " +
          (item.itemId || "")
        ).toLowerCase();
        if (!text.includes(s)) return false;
      }
      return true;
    });
    if (view === "unread") {
      const only = list.filter((it) => {
        if (typeof it.unread === "boolean") return it.unread;
        const rb = Array.isArray(it.readBy) ? it.readBy.map(String) : [];
        return meId ? !rb.includes(String(meId)) : true;
      });
      return only.sort(
        (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      );
    }
    if (view === "read") {
      const only = list.filter((it) => {
        if (typeof it.unread === "boolean") return !it.unread;
        const rb = Array.isArray(it.readBy) ? it.readBy.map(String) : [];
        return meId ? rb.includes(String(meId)) : false;
      });
      return only.sort(
        (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      );
    }
    return list.sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
  }, [inbox, filterMasking, search, view, meId]);

  const unreadCount = useMemo(() => {
    return (inbox || []).reduce((acc, it) => {
      if (typeof it.unread === "boolean") return acc + (it.unread ? 1 : 0);
      const rb = Array.isArray(it.readBy) ? it.readBy.map(String) : [];
      return acc + (meId ? (rb.includes(String(meId)) ? 0 : 1) : 1);
    }, 0);
  }, [inbox, meId]);

  const pendingCount = useMemo(() => {
    return inbox.filter((i) => i.masking === "pending").length;
  }, [inbox]);

  return (
    <Box className={styles.container}>
      {/* Page title removed per request */}

      {/* Pending items reminder */}
      {pendingCount > 0 && (
        <Box className={styles.pendingReminder}>
          <Typography variant="body2" className={styles.reminderText}>
            ⚠️ {t("pending_reminder").replace("{{count}}", pendingCount)}
          </Typography>
        </Box>
      )}

      {/* Masking explanation */}
      <Box className={styles.maskingInfo}>
        <Typography variant="body2" className={styles.maskingHelp}>
          ℹ️ {t("masking_help")}
        </Typography>
      </Box>

      {/* Sentinel to detect when sticky controls bar is pinned */}
      <div ref={sentinelRef} className={styles.sentinel} aria-hidden="true" />
      {/* Controls bar — sticky to keep filters visible while scrolling */}
      <Box
        className={`${styles.controlsBar} ${
          controlsPinned ? styles.pinned : ""
        }`}
      >
        <TextField
          className={styles.searchField}
          size="small"
          label={t("search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <FormControl size="small" className={styles.selectControl}>
          <InputLabel id="masking-filter">{t("masking")}</InputLabel>
          <Select
            className={styles.select}
            labelId="masking-filter"
            label={t("masking")}
            value={filterMasking}
            onChange={(e) => setFilterMasking(e.target.value)}
          >
            <MenuItem value="all">{t("all")}</MenuItem>
            <MenuItem value="public">{t("visibility_public")}</MenuItem>
            <MenuItem value="private">{t("visibility_private")}</MenuItem>
            <MenuItem value="masked">{t("masked")}</MenuItem>
            <MenuItem value="pending">{t("pending")}</MenuItem>
            <MenuItem value="rejected">{t("rejected")}</MenuItem>
          </Select>
        </FormControl>
        <span className={styles.viewButtons}>
          <Button
            size="small"
            variant={view === "all" ? "contained" : "outlined"}
            onClick={() => setView("all")}
          >
            {t("all")}
          </Button>
          <Button
            size="small"
            variant={view === "unread" ? "contained" : "outlined"}
            onClick={() => setView("unread")}
          >
            {t("unread")}{" "}
            <span className={styles.unreadCount}>({unreadCount})</span>
          </Button>
        </span>
      </Box>
      {loading && <CircularProgress />}
      {!loading && filtered.length === 0 && (
        <Typography variant="body2">No inbox items.</Typography>
      )}
      <Box className={styles.list}>
        {filtered.map((item) => {
          const contentUrl = (() => {
            if (!item?.itemId) return null;
            const id = item.itemId;
            if (
              item.type === "project" ||
              item.type === "projectStakeholder" ||
              item.type === "projectAssignment"
            )
              return `/projects/${id}`;
            if (item.type === "follow") {
              return item?.fromUserId ? `/users/${item.fromUserId}` : null;
            }
            if (item.type === "activity" || item.type === "activityProjectLink")
              return `/activitys/${id}`;
            if (item.type === "resource") return `/resources/${id}`;
            return null;
          })();
          const contentName = (() => {
            if (item?.contentName) return item.contentName;
            if (
              item?.type === "activityProjectLink" &&
              item?.meta?.activityName
            )
              return item.meta.activityName;
            const key = `${item?.type}:${item?.itemId}`;
            return nameMap[key] || "";
          })();
          const createdAt = item.createdAt ? new Date(item.createdAt) : null;
          const createdStr = createdAt ? createdAt.toLocaleString() : "";
          const assignment = {
            status: item.masking || item.status,
            targetEmail: item.toEmail,
            targetUserId: item.toUserId,
          };
          const isAdmin = (currentUser?.role || "").toLowerCase() === "admin";
          const isAssignee =
            item?.toUserId && currentUser?.id && String(item.toUserId) === String(currentUser.id);
          const canChange = isAdmin || isAssignee || isPrivilegedViewer(currentUser, assignment);
          const rb = Array.isArray(item.readBy) ? item.readBy.map(String) : [];
          const isUnread =
            typeof item.unread === "boolean"
              ? item.unread
              : meId
              ? !rb.includes(String(meId))
              : true;
          return (
            <Box
              key={item.id}
              className={styles.itemCard}
              onClick={(e) => handleCardClick(e, item)}
            >
              <Box className={styles.itemHeaderRow}>
                <Box className={styles.itemHeaderColLeft}>
                  <Typography variant="body2" className={styles.itemMessage}>
                    {renderMessage(item, contentName, contentUrl)}
                    {item.type !== "follow" && (
                      <>
                        {item.masking === "pending" && (
                          <PendingIcon
                            style={{ fontSize: "16px", marginLeft: "6px", verticalAlign: "middle" }}
                            title="Pending"
                          />
                        )}
                        {(item.masking === "masked" || item.masking === "private") && (
                          <MaskedIcon
                            style={{ fontSize: "16px", marginLeft: "6px", verticalAlign: "middle" }}
                            title={item.masking === "private" ? "Private" : "Masked"}
                          />
                        )}
                        {item.masking === "rejected" && (
                          <span style={{ marginLeft: "6px", color: "#ff5252", fontSize: "12px" }}>
                            (Rejected)
                          </span>
                        )}
                      </>
                    )}
                  </Typography>
                  <Typography variant="caption" className={styles.itemMeta}>
                    {t("date")}: {createdStr}
                  </Typography>
                </Box>
                <Box className={styles.itemHeaderColRight}>
                  {!isUnread && (
                    <span className={styles.readBadge}>{t("read")}</span>
                  )}
                </Box>
              </Box>
              <Box className={styles.bottomControls}>
                {/* Masking control: only assignee/Admin can change. Others read-only. */}
                {item.type !== "follow" && (
                  <>
                    <FormControl size="small" className={styles.selectControl}>
                      <InputLabel id={`mask-${item.id}`}>
                        {t("masking")}
                      </InputLabel>
                      <Select
                        className={styles.select}
                        labelId={`mask-${item.id}`}
                        label={t("masking")}
                        value={item.masking || "pending"}
                        onChange={(e) => {
                          canChange &&
                          updateWithScroll(item.id, {
                            masking: e.target.value,
                          }).catch(err => {
                            console.error('Failed to update masking:', err);
                          });
                        }}
                        disabled={!canChange}
                      >
                        <MenuItem value="public">
                          {t("visibility_public")}
                        </MenuItem>
                        <MenuItem value="private">
                          {t("visibility_private")}
                        </MenuItem>
                        <MenuItem value="masked">{t("masked")}</MenuItem>
                        <MenuItem value="pending">{t("pending")}</MenuItem>
                        <MenuItem value="rejected">{t("rejected")}</MenuItem>
                      </Select>
                    </FormControl>
                    <Typography
                      variant="caption"
                      className={styles.statusMessage}
                    >
                      {t(`masking_status_${item.masking || "pending"}`)}
                    </Typography>
                  </>
                )}
                {/* Do not show yellow pending badge in Inbox view */}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
