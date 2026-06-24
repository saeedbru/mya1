import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import { Link, useParams } from "react-router-dom";
import DocumentsTable from "../../components/documents/DocumentsTable.jsx";
import LikeComments from "../../components/interactions/LikeComments.jsx";
import styles from "./projectDetails.module.css";
import {
  PendingIcon,
  MaskedIcon,
  RejectedIcon,
  PrivateIcon,
} from "../../components/icons/StatusIcons";
import CreateUserDialog from "../../components/common/CreateUserDialog.jsx";

// Project domain taxonomy
import projectDomains from "../../constants/projectDomains.js";
import {
  getTranslatedDomainLabel,
  getTranslatedGroupLabel,
} from "../../constants/projectDomainTranslations";
import PROJECT_ROLES_BY_DOMAIN from "../../constants/projectRolesByDomain";
import ImageAlbum from "../../components/media/ImageAlbum.jsx";
import CoverImage from "../../components/media/CoverImage.jsx";
import { t, getLocale } from "../../i18n";
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  Save as SaveIcon,
  Close as CloseIcon,
} from "@mui/icons-material";
import MapAddressPicker from "../../components/common/MapAddressPicker.jsx";
import { getAPIBaseURL } from "../../utils/config";
import {
  uploadEntityImages, // legacy usage for album & docs
  createTempObjectUrls,
  revokeObjectUrls,
  uploadCover,
  removeCover,
} from "../../utils/mediaService";
import {
  SUGGESTION_LIMIT,
  ENABLE_FUZZY_SUGGEST,
} from "../../constants/suggestions";
import { normAssignStatus } from "../../utils/roles.js";
import UserInput from "../../pages/users/userInput.js";
import { publish, subscribe, SYNC_KEYS } from "../../utils/syncBus";
import { toDisplayDate, toYmd } from "../../utils/date";
import DateInputL10n from "../../components/common/DateInputL10n.jsx";
import AIAssistant from "../../components/ai/AIAssistant.jsx";
import { apiFetch } from "../../utils/api.js";
import { setTitle } from "../../utils/title";

const API_BASE = getAPIBaseURL();

// Helper: patch stakeholder assignment status (public | pending | rejected)
// Backend exposes a generic endpoint: PATCH /roles/:id/status { status }
// We use stakeholderId directly (server resolves stakeholder assignment by id)
async function patchStakeholderAssignmentStatus(
  _projectId,
  stakeholderId,
  status
) {
  try {
    const token = localStorage.getItem("token");
    const resp = await fetch(
      `${API_BASE}/roles/${encodeURIComponent(stakeholderId)}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status }),
      }
    );
    // Non-blocking: log but don't throw to avoid interrupting UI saves
    if (!resp.ok) {
      console.warn(
        "patchStakeholderAssignmentStatus failed",
        await resp.text().catch(() => "")
      );
    }
  } catch (e) {
    console.warn("patchStakeholderAssignmentStatus error", e);
  }
}

// Helper: does a stakeholder row represent the current user?
function isStakeholderSelf(row, currentUser, allUsers) {
  if (!row || !currentUser) return false;
  const meId = String(currentUser.id || "");
  if (row.userId && String(row.userId) === meId) return true;
  const name = String(row.name || "").toLowerCase();
  const uname = String(
    currentUser.username || currentUser.name || ""
  ).toLowerCase();
  if (name && uname && name === uname) return true;
  return false;
}

function isOwnerRow(row) {
  return String(row?.role || "").toLowerCase() === "project owner";
}

function canEditOwnerUser(row, currentUser, allUsers, isAdminFlag) {
  if (!isOwnerRow(row)) return false;
  if (isAdminFlag) return true;
  return isStakeholderSelf(row, currentUser, allUsers);
}

// Lightweight fuzzy scoring: mix of substring and subsequence matching
function fuzzyMatchScore(query, text) {
  if (!query || !text) return -Infinity;
  const q = String(query).toLowerCase();
  const t = String(text).toLowerCase();
  // Direct substring boost
  const idx = t.indexOf(q);
  let score = -Infinity;
  if (idx >= 0) {
    // higher if startsWith; otherwise penalize by index
    score = 100 - idx * 2 - Math.max(0, t.length - q.length);
  }
  // Subsequence fallback (characters in order)
  let ti = 0;
  let gaps = 0;
  let matched = true;
  for (let qi = 0; qi < q.length; qi++) {
    const ch = q[qi];
    const found = t.indexOf(ch, ti);
    if (found === -1) {
      matched = false;
      break;
    }
    gaps += found - ti;
    ti = found + 1;
  }
  if (matched) {
    const subseqScore = 60 - gaps - Math.max(0, t.length - q.length);
    score = Math.max(score, subseqScore);
  }
  return score;
}

function suggestUsers(query, users, limit = SUGGESTION_LIMIT) {
  const list = Array.isArray(users) ? users : [];
  const q = (query || "").toLowerCase().trim();
  if (!q) return [];
  if (!ENABLE_FUZZY_SUGGEST) {
    return list
      .filter(
        (u) =>
          (u.username || "").toLowerCase().includes(q) ||
          (u.email || "").toLowerCase().includes(q)
      )
      .slice(0, limit);
  }
  // Fuzzy: score by username and email; take best score
  const scored = list
    .map((u) => {
      const uname = u.username || "";
      const email = u.email || "";
      const s1 = fuzzyMatchScore(q, uname);
      const s2 = fuzzyMatchScore(q, email);
      const s = Math.max(s1, s2);
      return { u, s, unameLc: uname.toLowerCase() };
    })
    .filter((x) => x.s > -Infinity)
    .sort((a, b) => {
      if (b.s !== a.s) return b.s - a.s;
      // tie-break: prefer username startsWith
      const aStarts = a.unameLc.startsWith(q) ? 1 : 0;
      const bStarts = b.unameLc.startsWith(q) ? 1 : 0;
      if (bStarts !== aStarts) return bStarts - aStarts;
      return 0;
    })
    .slice(0, limit)
    .map((x) => x.u);
  return scored;
}

const pageSize = `viewport width: ${window.innerWidth}px`;

// --- Local helpers (extracted/added to satisfy lint and restore behavior) ---
function computeTimelineBounds(project, activities) {
  // Determine earliest start and latest finish from schedule and activities
  const dates = [];
  const sched = project?.schedule || {};
  const cur = sched.current || {};
  if (cur.startDate) dates.push(new Date(cur.startDate));
  if (cur.finishDate) dates.push(new Date(cur.finishDate));
  const milestones = Array.isArray(sched.milestones) ? sched.milestones : [];
  milestones.forEach((m) => {
    const d = m?.plannedDate || m?.endDate || m?.date;
    if (d) dates.push(new Date(d));
  });
  (activities || []).forEach((a) => {
    const s =
      a.startDate ||
      a.schedule?.actualStartDate ||
      a.schedule?.plannedStartDate ||
      a.date ||
      a.createdAt;
    const f =
      a.finishDate ||
      a.endDate ||
      a.schedule?.actualFinishDate ||
      a.schedule?.plannedFinishDate ||
      null;
    if (s) dates.push(new Date(s));
    if (f) dates.push(new Date(f));
  });
  if (dates.length === 0) return { start: null, end: null };
  const start = new Date(Math.min(...dates.map((d) => d.getTime())));
  const end = new Date(Math.max(...dates.map((d) => d.getTime())));
  return { start, end };
}

function isPredefinedDomain(value) {
  if (!value) return false;
  const v = String(value);
  try {
    const all = (projectDomains || []).flatMap((g) => g.options || []);
    return all.some((opt) => opt.value === v);
  } catch {
    return false;
  }
}

function autoResizeTextarea(el) {
  if (!el) return;
  try {
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  } catch (_) {}
}

function ProjectDetails() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user")) || null;
    } catch (_) {
      return null;
    }
  });
  const [allUsers, setAllUsers] = useState([]);
  const [activitiesForProject, setActivitiesForProject] = useState([]);
  const [userLoading, setUserLoading] = useState(true);
  const [stakeholders, setStakeholders] = useState([]);
  const [inboxItems, setInboxItems] = useState([]); // Inbox items for masking status

  // Missing state and refs (restored)
  const [isEditing, setIsEditing] = useState(false);
  const originalCoverRef = useRef(null);
  const originalAlbumRef = useRef(null);
  const suppressAddrGeocodeRef = useRef(false);

  const [newStakeholderName, setNewStakeholderName] = useState("");
  const [newStakeholderRole, setNewStakeholderRole] = useState("");
  const [newStakeholderRoleOther, setNewStakeholderRoleOther] = useState("");
  const [newStakeholderSelectedUser, setNewStakeholderSelectedUser] =
    useState(null);
  // Add-row suggestions popover state
  const [, setStakeSuggestOpen] = useState(false);
  const stakeNameInputRef = useRef(null);
  const stakeSuggestId = useMemo(
    () => `stake-suggest-${id || "project"}`,
    [id]
  );
  const [newActivityName, setNewActivityName] = useState("");
  const [newActivityClient, setNewActivityClient] = useState("");
  const [newActivitySelectedUser, setNewActivitySelectedUser] = useState(null);

  // User state
  const [, setUser] = useState(null);

  // Suggestion state
  const [, setUserSuggestions] = useState([]);
  const [, setTeamSuggestions] = useState([]);
  const [, setActivityClientSuggestions] = useState([]);

  // Other state
  const [savingDomain] = useState(false);

  // Activities add-row suggestions popover state
  const [, setActivitySuggestOpen] = useState(false);
  const activitySuggestId = useMemo(
    () => `activity-suggest-${id || "project"}`,
    [id]
  );
  // Project Team add-form state
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamRole, setNewTeamRole] = useState("");
  const [newTeamRoleOther, setNewTeamRoleOther] = useState("");

  const [savingTeam, setSavingTeam] = useState(false);
  const [newTeamSelectedUser, setNewTeamSelectedUser] = useState(null);
  // Team add-row suggestions popover state
  const [, setTeamSuggestOpen] = useState(false);
  const teamNameInputRef = useRef(null);
  const teamSuggestId = useMemo(() => `team-suggest-${id || "project"}`, [id]);

  // New user creation dialog state
  const [showNewUserDialog, setShowNewUserDialog] = useState(false);
  const [newUserRole, setNewUserRole] = useState("");
  const [newUserUsername, setNewUserUsername] = useState("");
  const [isForStakeholder, setIsForStakeholder] = useState(false);
  const [isForActivity, setIsForActivity] = useState(false);

  // Global click-outside to close all suggests
  useEffect(() => {
    const onDocMouseDown = (e) => {
      // If click is inside any of the inputs/popovers, ignore
      const t = e.target;
      const insideStake =
        stakeNameInputRef.current && stakeNameInputRef.current.contains(t);
      const insideTeamAdd =
        teamNameInputRef.current && teamNameInputRef.current.contains(t);
      const insideTeamEdit =
        teamEditNameInputRef.current &&
        teamEditNameInputRef.current.contains(t);
      const stakePop = document.getElementById(stakeSuggestId);
      const teamPop = document.getElementById(teamSuggestId);
      const insideStakePop = stakePop && stakePop.contains(t);
      const insideTeamPop = teamPop && teamPop.contains(t);
      // Activity popover id is activitySuggestId
      const activityPop = document.getElementById(activitySuggestId);
      const insideActivityPop = activityPop && activityPop.contains(t);
      if (
        insideStake ||
        insideTeamAdd ||
        insideTeamEdit ||
        insideStakePop ||
        insideTeamPop ||
        insideActivityPop
      ) {
        return;
      }
      setStakeSuggestOpen(false);
      setTeamSuggestOpen(false);
      setTeamEditSuggestOpen(false);
      setActivitySuggestOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stakeSuggestId, teamSuggestId, activitySuggestId]);
  // Inline role edit/delete state
  const [editingRoleId, setEditingRoleId] = useState(null);
  const [roleDraft, setRoleDraft] = useState("");
  const [roleTextDraft, setRoleTextDraft] = useState("");
  const [savingRoleId, setSavingRoleId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  // Team inline edit: allow editing member name (username/email) similar to Activities
  const [memberNameDraft, setMemberNameDraft] = useState("");
  const [, setTeamEditSuggestOpen] = useState(false);
  const [, setTeamEditSuggestActive] = useState(-1);
  const teamEditNameInputRef = useRef(null);
  const [teamEditSelectedUser, setTeamEditSelectedUser] = useState(null);
  // Domain-based roles mapping
  const domainValueToGroup = useMemo(() => {
    const map = {};
    (projectDomains || []).forEach((group) => {
      (group.options || []).forEach((opt) => (map[opt.value] = group.group));
    });
    return map;
  }, []);
  const TEAM_ROLES = useMemo(() => {
    const group =
      domainValueToGroup[String(project?.projectDomain || "")] ||
      "Information Technology & Software";
    const cfg =
      PROJECT_ROLES_BY_DOMAIN[group] ||
      PROJECT_ROLES_BY_DOMAIN["Information Technology & Software"];
    const base = Array.isArray(cfg?.team) ? cfg.team : [];
    const withOwner = ["Project Owner", ...base];
    const opts = withOwner.map((v) => ({ value: v, label: t(v) || v }));
    return [
      ...opts,
      { value: "__OTHER__", label: t("otherRole") || "Other / Custom..." },
      { value: "System", label: t("roleSystem") },
    ];
  }, [project?.projectDomain, domainValueToGroup]);
  const STAKEHOLDER_ROLES = useMemo(() => {
    const group =
      domainValueToGroup[String(project?.projectDomain || "")] ||
      "Information Technology & Software";
    const cfg =
      PROJECT_ROLES_BY_DOMAIN[group] ||
      PROJECT_ROLES_BY_DOMAIN["Information Technology & Software"];
    const base = Array.isArray(cfg?.stakeholders) ? cfg.stakeholders : [];
    const mapped = base.map((v) => ({ value: v, label: t(v) || v }));
    return [
      ...mapped,
      { value: "__OTHER__", label: t("otherRole") || "Other / Custom..." },
    ];
  }, [project?.projectDomain, domainValueToGroup]);
  const ALL_ROLES = useMemo(() => {
    // Union of stakeholder + team roles (exclude System from manual assignment)
    const stake = STAKEHOLDER_ROLES.map((r) => ({ ...r, kind: "stake" }));
    const team = TEAM_ROLES.filter((r) => r.value !== "System").map((r) => ({
      ...r,
      kind: "team",
    }));
    return [...stake, ...team];
  }, [STAKEHOLDER_ROLES, TEAM_ROLES]);
  // Single-owner enforcement
  const ownerTaken = useMemo(() => {
    return (stakeholders || []).some(
      (s) => String(s.role || "").toLowerCase() === "project owner"
    );
  }, [stakeholders]);
  const [savingStakeholders, setSavingStakeholders] = useState(false);
  const [addingActivity, setAddingActivity] = useState(false);
  // Inline activity edit/delete state
  const [editingActivityId, setEditingActivityId] = useState(null);
  const [activityNameDraft, setActivityNameDraft] = useState("");
  const [activityClientDraft, setActivityClientDraft] = useState("");
  const [savingActivityId, setSavingActivityId] = useState(null);
  const [deletingActivityId, setDeletingActivityId] = useState(null);
  const [newDocTitle, setNewDocTitle] = useState("");
  const docsSidebarInputRef = useRef(null);
  const [coverDraft, setCoverDraft] = useState(null);
  const [coverUploading, setCoverUploading] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [addedImagesDraft, setAddedImagesDraft] = useState([]); // {file, previewUrl}
  const [removedImagesDraft, setRemovedImagesDraft] = useState([]); // normalized persisted paths
  const [domainOtherText, setDomainOtherText] = useState("");

  const descriptionRefs = useRef({});
  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState({});
  const [, setSavingDescription] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [draftSchedule, setDraftSchedule] = useState({
    baseline: { startDate: null, finishDate: null, durationDays: null },
    current: {
      startDate: null,
      finishDate: null,
      durationDays: null,
      percentComplete: 0,
    },
    actuals: { startDate: null, finishDate: null },
    milestones: [],
    dependencies: [],
    constraints: [],
    activityMilestoneMap: {},
    // New: per-activity planned dates edited inline in PMP table
    activityDateMap: {}, // { [activityId]: { plannedStartDate?: string|null, plannedFinishDate?: string|null } }
  });
  const [scheduleError, setScheduleError] = useState("");
  const [scheduleSuccess, setScheduleSuccess] = useState("");
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [milestoneMismatches, setMilestoneMismatches] = useState([]);
  // Default collapsed: hide WBS and Timeline until user expands via toggle buttons
  const [showWbs, setShowWbs] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);
  // Location (address/coords) edit state
  const [editingLocation, setEditingLocation] = useState(false);
  const [addressDraft, setAddressDraft] = useState("");
  const [locationDraft, setLocationDraft] = useState({ lat: null, lng: null });
  const [structuredAddressDraft, setStructuredAddressDraft] = useState({
    country: "",
    city: "",
    addressLine: "",
  });
  // Left sidebar resize state
  // const [sidebarLeftWidth, setSidebarLeftWidth] = useState(() => {
  //   const stored = localStorage.getItem("projectSidebarLeftWidth");
  //   const val = stored ? parseInt(stored, 10) : 260;
  //   return isNaN(val) ? 260 : Math.min(Math.max(val, 200), 600);
  // });
  // const [isResizingLeft, setIsResizingLeft] = useState(false);
  // const startXRef = useRef(0);
  // const startWidthRef = useRef(0);
  const addedObjectUrlsRef = useRef([]);

  // Component-scoped helpers that depend on state setters
  const handleDomainChange = useCallback((nextVal) => {
    setProject((prev) => (prev ? { ...prev, projectDomain: nextVal } : prev));
  }, []);

  // Load project by id on mount/param change
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem("token");
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const resp = await fetch(`${API_BASE}/projects/${id}`, { headers });
        const data = await resp.json();
        if (cancelled) return;
        // API may return { project } or the project itself
        const proj = data?.project || data;
        if (proj && proj.id) {
          setProject(proj);
          // Backend already combines stakeholders and team in the stakeholders array
          // Deep clone to prevent reference sharing
          if (Array.isArray(proj.stakeholders)) {
            const normalized = JSON.parse(
              JSON.stringify(proj.stakeholders)
            ).map(normalizeStakeholder);
            setStakeholders(normalized);
          }
        }
        // Failed to load project
      } catch (err) {
        console.error("Error loading project:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Dynamic title: A1 – Project – <name>
  useEffect(() => {
    const n = project?.projectname || project?.name || (project?.id ? String(project.id) : "");
    setTitle(t("project") || "Project", n);
  }, [project?.projectname, project?.name, project?.id]);

  // Load activities for this project
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = localStorage.getItem("token");
        // Prefer plural alias when available; both endpoints are supported on the server
        const url = token
          ? `${API_BASE}/activitys`
          : `${API_BASE}/public/activitys`;
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const resp = await fetch(url, { headers });
        if (!resp.ok) throw new Error(`load_activities_failed_${resp.status}`);
        const payload = await resp.json();
        if (cancelled) return;
        const list = Array.isArray(payload)
          ? payload
          : Array.isArray(payload.activities)
          ? payload.activities
          : Array.isArray(payload.activitys)
          ? payload.activitys
          : [];
        const pid = String(project?.id || id);
        const filtered = list.filter((a) => {
          const apid = String(
            a?.projectID || a?.projectId || a?.projectid || ""
          );
          return apid === pid;
        });
        setActivitiesForProject(filtered);

        // Fetch inbox items for masking status
        try {
          const token = localStorage.getItem("token");
          if (token) {
            const inboxResp = await fetch(`${API_BASE}/inbox`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (inboxResp.ok) {
              const inboxData = await inboxResp.json();
              if (!cancelled) {
                setInboxItems(Array.isArray(inboxData) ? inboxData : []);
              }
            }
          }
        } catch (inboxErr) {
          console.error("Failed to fetch inbox for masking status:", inboxErr);
        }
      } catch (e) {
        console.error("Failed to load activities for project", e);
        setActivitiesForProject([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [project?.id, id]);

  // Cross-page sync: when an Activity page saves its planned dates, reflect on the Project page
  useEffect(() => {
    const unsubscribe = subscribe(
      SYNC_KEYS.ACTIVITY_SCHEDULE_UPDATED,
      (payload) => {
        try {
          if (!payload) return;
          const pId = String(project?.id || id || "");
          if (String(payload.projectId) !== pId) return;
          const aId = String(payload.activityId || "");
          if (!aId) return;
          // Prefer reloading this activity from DB to avoid any drift
          (async () => {
            try {
              const token = localStorage.getItem("token");
              const res = await fetch(
                `${API_BASE}/activitys/${encodeURIComponent(aId)}`,
                {
                  headers: token ? { Authorization: `Bearer ${token}` } : {},
                }
              );
              if (res.ok) {
                const item = await res.json();
                setActivitiesForProject((prev) => {
                  return (prev || []).map((a) => {
                    if (String(a.id) !== aId) return a;
                    // Replace schedule, preserve other fields from existing entry
                    return { ...a, schedule: item?.schedule || a.schedule };
                  });
                });
              } else {
                // Fallback to local patch using payload
                setActivitiesForProject((prev) => {
                  return (prev || []).map((a) => {
                    if (String(a.id) !== aId) return a;
                    const sched = { ...(a.schedule || {}) };
                    if (payload.plannedStartDate !== undefined)
                      sched.plannedStartDate = payload.plannedStartDate || null;
                    if (payload.plannedFinishDate !== undefined)
                      sched.plannedFinishDate =
                        payload.plannedFinishDate || null;
                    return { ...a, schedule: sched };
                  });
                });
              }
            } catch (_) {
              // On error, apply payload patch as best-effort
              setActivitiesForProject((prev) => {
                return (prev || []).map((a) => {
                  if (String(a.id) !== aId) return a;
                  const sched = { ...(a.schedule || {}) };
                  if (payload.plannedStartDate !== undefined)
                    sched.plannedStartDate = payload.plannedStartDate || null;
                  if (payload.plannedFinishDate !== undefined)
                    sched.plannedFinishDate = payload.plannedFinishDate || null;
                  return { ...a, schedule: sched };
                });
              });
            }
          })();
        } catch (_) {}
      }
    );
    return unsubscribe;
  }, [project?.id, id]);

  // Cross-page sync: when assignment masking changes in inbox, update stakeholders
  useEffect(() => {
    const unsubscribe = subscribe(
      SYNC_KEYS.ASSIGNMENT_CHANGED,
      async (payload) => {
        try {
          if (!payload) return;
          const pId = String(project?.id || id || "");
          if (payload.collection !== "projects") return;
          if (String(payload.entityId) !== pId) return;

          // Refresh inbox items to get latest masking status
          try {
            const token = localStorage.getItem("token");
            if (token) {
              const inboxResp = await apiFetch("/inbox");
              if (inboxResp.ok) {
                const inboxData = await inboxResp.json();
                setInboxItems(Array.isArray(inboxData) ? inboxData : []);
              }
            }
          } catch (inboxErr) {
            // Silently handle inbox refresh error
          }

          // Update stakeholder masking state
          // Use stakeholderId for precise matching instead of role+userId
          const stakeholderId = payload.stakeholderId;

          if (stakeholderId) {
            setStakeholders((prev) => {
              return (prev || []).map((s) => {
                if (s.id === stakeholderId) {
                  const newMasking = payload.masking || s.maskingState;
                  return {
                    ...s,
                    maskingState: newMasking,
                    masked:
                      newMasking === "masked" ||
                      newMasking === "private" ||
                      newMasking === "rejected",
                    assignment: {
                      ...(s.assignment || {}),
                      masking: newMasking,
                    },
                  };
                }
                return s;
              });
            });
          }
        } catch (_) {}
      }
    );
    return unsubscribe;
  }, [project?.id, id]);

  // Cross-page sync: when activity assignment masking changes in inbox, update activities
  useEffect(() => {
    const unsubscribe = subscribe(
      SYNC_KEYS.ASSIGNMENT_CHANGED,
      async (payload) => {
        try {
          if (!payload) return;
          if (payload.collection !== "activitys") {
            return;
          }
          // Fetch the updated activity from backend to ensure we have latest data
          try {
            const resp = await apiFetch(`/activitys/${payload.entityId}`);
            if (resp.ok) {
              const updatedActivity = await resp.json();
              setActivitiesForProject((prev) => {
                return (prev || []).map((act) => {
                  if (String(act.id) !== String(payload.entityId)) return act;
                  // Replace with fresh data from backend
                  return updatedActivity;
                });
              });

              // Also refresh inbox items to get latest masking status
              try {
                const token = localStorage.getItem("token");
                if (token) {
                  const inboxResp = await apiFetch("/inbox");
                  if (inboxResp.ok) {
                    const inboxData = await inboxResp.json();
                    setInboxItems(Array.isArray(inboxData) ? inboxData : []);
                  }
                }
              } catch (inboxErr) {
                // Silently handle inbox refresh error
              }

              return; // Successfully updated from backend
            }
          } catch (fetchErr) {
            // Fallback to optimistic update if fetch fails
          }

          // Fallback: optimistic update from payload if fetch fails
          setActivitiesForProject((prev) => {
            return (prev || []).map((act) => {
              if (String(act.id) !== String(payload.entityId)) return act;

              // Update the matching assignment's masking status
              const updatedAssignments = (act.assignments || []).map(
                (assignment) => {
                  const roleMatch =
                    String(assignment.role || "").toLowerCase() ===
                    String(payload.role || "").toLowerCase();
                  const userMatch =
                    String(assignment.targetUserId) ===
                    String(payload.targetUserId);

                  if (roleMatch && userMatch) {
                    return {
                      ...assignment,
                      masking: payload.masking,
                      updatedAt: new Date().toISOString(),
                    };
                  }
                  return assignment;
                }
              );

              return {
                ...act,
                assignments: updatedAssignments,
              };
            });
          });
        } catch (err) {
          console.error(
            "[ProjectDetails] Error handling ASSIGNMENT_CHANGED:",
            err
          );
        }
      }
    );
    return unsubscribe;
  }, []);

  // When entering PMP edit mode, clear any stale per-activity draft overrides so inputs reflect latest DB values
  useEffect(() => {
    if (!editingSchedule) return;
    setDraftSchedule((s) => ({ ...(s || {}), activityDateMap: {} }));
  }, [editingSchedule]);

  useEffect(() => {
    if (pageSize <= 768) {
      document.body.classList.add("pd-no-scroll");
    } else {
      return () => document.body.classList.remove("pd-no-scroll");
    }
  }, []);

  // Ensure per-activity planned dates are available when editing PMP.
  // Some list endpoints may omit schedule; hydrate details from backend to avoid fallback to startDate.
  useEffect(() => {
    if (!editingSchedule) return;
    const list = Array.isArray(activitiesForProject)
      ? activitiesForProject
      : [];
    // Find activities where schedule is missing or lacks planned fields
    const needs = list
      .filter((a) => {
        const sch = a?.schedule || null;
        if (!sch) return true;
        const hasPlannedKeys =
          Object.prototype.hasOwnProperty.call(sch, "plannedStartDate") ||
          Object.prototype.hasOwnProperty.call(sch, "plannedFinishDate");
        return !hasPlannedKeys;
      })
      .map((a) => a.id)
      .filter(Boolean);
    if (!needs.length) return;
    let cancelled = false;
    (async () => {
      try {
        const token = localStorage.getItem("token");
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        // Limit concurrency to avoid spamming server
        const ids = needs.slice(0, 15); // hydrate up to 15 quickly; rest will hydrate on demand
        const results = await Promise.all(
          ids.map((aid) =>
            fetch(`${API_BASE}/activitys/${encodeURIComponent(aid)}`, {
              headers,
            })
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null)
          )
        );
        if (cancelled) return;
        const byId = new Map();
        results.forEach((item) => {
          if (item && item.id != null) byId.set(String(item.id), item);
        });
        if (byId.size) {
          setActivitiesForProject((prev) => {
            return (prev || []).map((a) => {
              const it = byId.get(String(a.id));
              if (!it) return a;
              // Merge in schedule from detail payload
              return { ...a, schedule: it.schedule || a.schedule };
            });
          });
        }
      } catch (_) {}
    })();
    return () => {
      cancelled = true;
    };
  }, [editingSchedule, activitiesForProject]);

  // Permissions: only Admin, Project Owner, or Editors (ACL edit list) can modify project sections
  const isAdmin = useMemo(() => {
    const role = (currentUser?.role || "").toString().trim().toLowerCase();
    if (role === "admin") return true;
    const uname = (currentUser?.username || currentUser?.name || "")
      .toString()
      .trim()
      .toLowerCase();
    return uname === "admin";
  }, [currentUser]);
  const canEditProject = useMemo(() => {
    if (!project || !currentUser) return false;
    if (isAdmin) return true;
    const meId = String(currentUser.id || "");
    const meEmail = String(currentUser.email || "").toLowerCase();
    
    // Check if current user is creator
    const isCreator = String(project.creatorId || "") === meId;
    
    // Check if current user is project owner
    const isOwner = Array.isArray(project.stakeholders)
      ? project.stakeholders.some(
          (s) =>
            s &&
            String(s.role || "").toLowerCase() === "project owner" &&
            String(s.userId || "") === meId
        )
      : false;
    
    // Check if project owner is active (not pending/rejected)
    const projectOwnerAssignment = project.stakeholders?.find((s) => 
      s && String(s.role || "").toLowerCase() === "project owner"
    );
    const projectOwnerStatus = String(projectOwnerAssignment?.masking || projectOwnerAssignment?.status || "").toLowerCase();
    const isProjectOwnerActive = projectOwnerStatus !== "rejected" && projectOwnerStatus !== "pending";
    
    // Special logic: only creator can edit until project owner is active
    if (isOwner && isProjectOwnerActive) {
      return true; // Active project owner can edit
    }
    
    if (isCreator) {
      return true; // Creator can always edit
    }
    
    const acl = project.acl || {};
    const editArr = Array.isArray(acl.edit) ? acl.edit : [];
    const isEditor = !!(
      meEmail && editArr.some((e) => String(e).toLowerCase() === meEmail)
    );
    
    return isEditor;
  }, [project, currentUser, isAdmin]);

  const isProjectOwner = useMemo(() => {
    if (!project || !currentUser) return false;
    const meId = String(currentUser.id || "");
    return Array.isArray(project.stakeholders)
      ? project.stakeholders.some(
          (s) =>
            s &&
            String(s.role || "").toLowerCase() === "project owner" &&
            String(s.userId || "") === meId
        )
      : false;
  }, [project, currentUser]);

  // track object URLs to revoke on cancel/save (defined above)
  // Update original cover reference whenever not editing (i.e. after loads or successful saves)
  useEffect(() => {
    if (!isEditing) {
      originalCoverRef.current = project?.coverimage ?? null;
      originalAlbumRef.current = Array.isArray(project?.imageAlbum)
        ? [...project.imageAlbum]
        : null;
    } else if (isEditing && originalAlbumRef.current == null) {
      // capture at start of edit session
      originalAlbumRef.current = Array.isArray(project?.imageAlbum)
        ? [...project.imageAlbum]
        : null;
    }
  }, [isEditing, project?.coverimage, project?.imageAlbum]);

  // Load public lists (tools, materials) once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const usersRes = await fetch(`${API_BASE}/public/users`)
          .then((r) => r.json())
          .catch(() => []);
        if (cancelled) return;
        const uArr = Array.isArray(usersRes) ? usersRes : usersRes.users || [];
        setAllUsers(uArr);
      } catch (_) {}
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // If some stakeholders only have usernames and weren't included in the initial
  // `/public/users` list (e.g. backend returns a subset), try fetching them
  // individually so we can display friendly names in the sidebar.
  useEffect(() => {
    if (!project || !Array.isArray(project.stakeholders)) return;
    const stakeholders = project.stakeholders.filter(Boolean);
    if (stakeholders.length === 0) return;
    const existingUsernames = new Set(
      (allUsers || []).map((u) => (u.username || "").toLowerCase())
    );
    const missingUsernames = Array.from(
      new Set(
        stakeholders
          .map((s) => (s.username || "").toLowerCase())
          .filter((u) => u && !existingUsernames.has(u))
      )
    );
    if (missingUsernames.length === 0) return;
    let cancelled = false;
    (async () => {
      for (const uname of missingUsernames) {
        if (cancelled) return;
        try {
          const resp = await fetch(
            `${API_BASE}/public/users/${encodeURIComponent(uname)}`
          );
          if (!resp.ok) continue;
          const data = await resp.json();
          if (!data) continue;
          setAllUsers((prev) => {
            const exists = (prev || []).some(
              (x) =>
                String(x.id) === String(data.id) ||
                String(x.username || "").toLowerCase() ===
                  String(data.username || "").toLowerCase()
            );
            if (exists) return prev;
            return [...(prev || []), data];
          });
        } catch (e) {
          // ignore per-user fetch errors
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [project, allUsers]);

  // Suggestions for new stakeholder name (reuse allUsers)
  useEffect(() => {
    const term = (newStakeholderName || "").toLowerCase().trim();
    if (!term) {
      setUserSuggestions([]);
      return;
    }
    setUserSuggestions(suggestUsers(term, allUsers, SUGGESTION_LIMIT));
  }, [newStakeholderName, allUsers]);

  // Suggestions for new team member name (reuse allUsers)
  useEffect(() => {
    const term = (newTeamName || "").toLowerCase().trim();
    if (!term) {
      setTeamSuggestions([]);
      return;
    }
    setTeamSuggestions(suggestUsers(term, allUsers, SUGGESTION_LIMIT));
  }, [newTeamName, allUsers]);

  // Suggestions for new activity client
  useEffect(() => {
    const q = (newActivityClient || "").trim().toLowerCase();
    if (!q) {
      setActivityClientSuggestions([]);
      return;
    }
    setActivityClientSuggestions(suggestUsers(q, allUsers, SUGGESTION_LIMIT));
  }, [newActivityClient, allUsers]);

  // When project loaded, initialize user profile (no client row anymore)
  useEffect(() => {
    if (!project) return;
    (async () => {
      try {
        if (currentUser?.id) {
          const response = await fetch(`${API_BASE}/users/${currentUser.id}`);
          if (response.ok) {
            const data = await response.json();
            if (data) setUser(data);
          }
        }
      } catch (_) {
      } finally {
        setUserLoading(false);
      }
    })();
  }, [project, currentUser]);

  // Persist computed bounds into schedule.current when changed (auth users)
  const lastSavedBoundsRef = useRef(null);
  useEffect(() => {
    if (!project) return;
    const { start, end } = computeTimelineBounds(project, activitiesForProject);
    if (!start || !end) return;
    const startISO = start.toISOString();
    const endISO = end.toISOString();
    const currentStart = project.schedule?.current?.startDate || null;
    const currentEnd = project.schedule?.current?.finishDate || null;
    const key = `${project.id}:${startISO}:${endISO}`;
    if (lastSavedBoundsRef.current === key) return;
    if (currentStart === startISO && currentEnd === endISO) {
      lastSavedBoundsRef.current = key;
      return;
    }
    // Update local state
    setProject((prev) => {
      if (!prev) return prev;
      const prevSched = prev.schedule || {};
      const prevCur = prevSched.current || {};
      return {
        ...prev,
        schedule: {
          ...prevSched,
          current: { ...prevCur, startDate: startISO, finishDate: endISO },
        },
      };
    });
    // Persist to backend if logged in
    (async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;
        const resp = await fetch(`${API_BASE}/projects/${id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            schedule: { current: { startDate: startISO, finishDate: endISO } },
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data.project) setProject(data.project);
          lastSavedBoundsRef.current = key;
        }
      } catch (_) {}
    })();
  }, [project, activitiesForProject, id]);

  // Enforce: Project plannedFinishDate must cover the latest activity finish date (DB-first on load)
  const lastEnforcedFinishRef = useRef(null);
  useEffect(() => {
    try {
      if (!project || editingSchedule) return; // don't auto-adjust while editing PMP
      const list = Array.isArray(activitiesForProject)
        ? activitiesForProject
        : [];
      if (!list.length) return;
      // Compute latest finish across activities (prefer planned, then actual, then raw)
      const finishes = list
        .map((a) => {
          const s = a?.schedule || {};
          return (
            s.plannedFinishDate ||
            s.actualFinishDate ||
            a.finishDate ||
            a.endDate ||
            a.startDate ||
            a.date ||
            a.createdAt ||
            null
          );
        })
        .filter(Boolean)
        .map((d) => new Date(d))
        .filter((d) => d.toString() !== "Invalid Date")
        .map((d) => d.getTime());
      if (!finishes.length) return;
      const latestTs = Math.max(...finishes);
      const latestIso = new Date(latestTs).toISOString();
      const latestYmd = toDateInputValue(latestIso);
      const curPfRaw = project?.schedule?.plannedFinishDate || null;
      const curPfYmd = toDateInputValue(curPfRaw);
      if (curPfYmd && latestYmd && curPfYmd >= latestYmd) return; // already covers
      const key = `${project.id}:${latestYmd}`;
      if (lastEnforcedFinishRef.current === key) return;
      // Update local state immediately
      setProject((prev) => {
        if (!prev) return prev;
        const sched = prev.schedule || {};
        return {
          ...prev,
          schedule: { ...sched, plannedFinishDate: latestYmd },
        };
      });
      // Persist to backend if logged in
      (async () => {
        try {
          const token = localStorage.getItem("token");
          if (!token) return;
          const resp = await fetch(`${API_BASE}/projects/${id}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              schedule: { plannedFinishDate: latestYmd },
            }),
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.project)
              setProject((p) => ({ ...(p || {}), ...data.project }));
            lastEnforcedFinishRef.current = key;
          }
        } catch (_) {}
      })();
    } catch (_) {}
  }, [project, activitiesForProject, editingSchedule, id]);

  // Enforce: Project plannedStartDate must NOT be after the earliest activity start date (DB-first on load)
  const lastEnforcedStartRef = useRef(null);
  useEffect(() => {
    try {
      if (!project || editingSchedule) return; // don't auto-adjust while editing PMP
      const list = Array.isArray(activitiesForProject)
        ? activitiesForProject
        : [];
      if (!list.length) return;
      // Compute earliest start across activities (prefer planned, then actual, then raw)
      const starts = list
        .map((a) => {
          const s = a?.schedule || {};
          return (
            s.plannedStartDate ||
            s.actualStartDate ||
            a.startDate ||
            a.date ||
            a.createdAt ||
            null
          );
        })
        .filter(Boolean)
        .map((d) => new Date(d))
        .filter((d) => d.toString() !== "Invalid Date")
        .map((d) => d.getTime());
      if (!starts.length) return;
      const earliestTs = Math.min(...starts);
      const earliestIso = new Date(earliestTs).toISOString();
      const earliestYmd = toDateInputValue(earliestIso);
      const curPsRaw = project?.schedule?.plannedStartDate || null;
      const curPsYmd = toDateInputValue(curPsRaw);
      // If current plannedStartDate exists and is before or equal earliest, it's fine
      if (curPsYmd && earliestYmd && curPsYmd <= earliestYmd) return;
      const key = `${project.id}:${earliestYmd}`;
      if (lastEnforcedStartRef.current === key) return;
      // Update local state immediately
      setProject((prev) => {
        if (!prev) return prev;
        const sched = prev.schedule || {};
        return {
          ...prev,
          schedule: { ...sched, plannedStartDate: earliestYmd },
        };
      });
      // Persist to backend if logged in
      (async () => {
        try {
          const token = localStorage.getItem("token");
          if (!token) return;
          const resp = await fetch(`${API_BASE}/projects/${id}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              schedule: { plannedStartDate: earliestYmd },
            }),
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.project)
              setProject((p) => ({ ...(p || {}), ...data.project }));
            lastEnforcedStartRef.current = key;
          }
        } catch (_) {}
      })();
    } catch (_) {}
  }, [project, activitiesForProject, editingSchedule, id]);

  // Keep draftSchedule in sync when project changes
  useEffect(() => {
    if (!project) return;
    // Migrate legacy description key if present (TimelineResources -> RisksAssumptions)
    if (
      project.description &&
      project.description.TimelineResources &&
      !project.description.RisksAssumptions
    ) {
      project.description.RisksAssumptions =
        project.description.TimelineResources;
      delete project.description.TimelineResources;
    }
    setDraftSchedule(
      project.schedule || {
        baseline: { startDate: null, finishDate: null, durationDays: null },
        current: {
          startDate: null,
          finishDate: null,
          durationDays: null,
          percentComplete: 0,
        },
        actuals: { startDate: null, finishDate: null },
        milestones: [],
        dependencies: [],
        constraints: [],
        activityMilestoneMap: {},
        activityDateMap: {},
      }
    );
    setDescriptionDraft(project.description || {});
    // Initialize location drafts from project when project changes (and not currently editing)
    if (!editingLocation) {
      setAddressDraft(project.address || "");
      const pLoc = project.location || { lat: null, lng: null };
      setLocationDraft({
        lat: Number(pLoc?.lat ?? null),
        lng: Number(pLoc?.lng ?? null),
      });
    }
  }, [project, editingLocation]);

  async function handleSaveDescription() {
    if (!project) return;
    setSavingDescription(true);
    try {
      const token = localStorage.getItem("token");
      // Prepare payload with migrated key and without legacy name
      const draftCopy = { ...(descriptionDraft || {}) };
      if (draftCopy.TimelineResources && !draftCopy.RisksAssumptions) {
        draftCopy.RisksAssumptions = draftCopy.TimelineResources;
      }
      delete draftCopy.TimelineResources;
      const resp = await fetch(
        `${API_BASE}/projects/${project.id}/description`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ description: draftCopy }),
        }
      );
      if (!resp.ok) throw new Error("failed_save_description");
      const data = await resp.json();
      setProject((p) => ({ ...(p || {}), description: data.description }));
      setEditingDescription(false);
    } catch (e) {
      console.error("save description failed", e);
    } finally {
      setSavingDescription(false);
    }
  }

  // Legacy togglePopup and click-outside logic removed

  // Name resolution helpers
  function findUserByTerm(term) {
    if (!term) return null;
    const t = String(term).toLowerCase();
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (uuidRegex.test(term)) {
      const u = (allUsers || []).find((x) => x.id === term);
      if (u) return u;
    }
    let u = (allUsers || []).find((x) => (x.email || "").toLowerCase() === t);
    if (u) return u;
    u = (allUsers || []).find((x) => (x.username || "").toLowerCase() === t);
    return u || null;
  }

  // Render WBS tree for project schedule and activities (nested by milestone if mapped)
  function renderWbs() {
    if (!project) return null;
    const fmt = (v) => (v ? toDisplayDate(v, getLocale()) || "-" : "-");
    const milestones = Array.isArray(project.schedule?.milestones)
      ? project.schedule.milestones
      : [];
    // Prepare sortable milestone entries while preserving original indices for mapping
    const milestoneEntries = milestones
      .map((m, originalIndex) => ({ m: m || {}, originalIndex }))
      .sort((a, b) => {
        const aRaw = a.m.plannedDate || a.m.endDate || a.m.date;
        const bRaw = b.m.plannedDate || b.m.endDate || b.m.date;
        const aT = aRaw ? new Date(aRaw).getTime() : Number.POSITIVE_INFINITY;
        const bT = bRaw ? new Date(bRaw).getTime() : Number.POSITIVE_INFINITY;
        if (aT !== bT) return aT - bT;
        // Stable fallback: keep original order when dates equal/missing
        return a.originalIndex - b.originalIndex;
      });
    const activityMilestoneMap = project.schedule?.activityMilestoneMap || {};
    const unassigned = (activitiesForProject || []).filter((a, ai) => {
      const key = a.id ?? `idx:${ai}`;
      const mapped = activityMilestoneMap?.[key];
      if (mapped === undefined || mapped === null || mapped === "") return true;
      const idx = Number(mapped);
      if (!Number.isFinite(idx)) return true;
      return !(idx >= 0 && idx < milestones.length);
    });

    return (
      <div className={styles.wbs}>
        <div className={styles.wbsRoot}>
          <div className={styles.wbsLabel}>
            {t("project")}: {project.projectname || project.id}
          </div>
        </div>
        <ul className={styles.wbsChildren}>
          {milestoneEntries.map(({ m, originalIndex }) => {
            const grouped = (activitiesForProject || []).filter((a, ai) => {
              const key = a.id ?? `idx:${ai}`;
              const mapped = activityMilestoneMap?.[key];
              return mapped === originalIndex;
            });
            return (
              <li
                className={styles.wbsGroup}
                key={m.id || `m-${originalIndex}`}
              >
                <div className={styles.wbsLabel}>
                  {m.name || m.title || "(untitled)"}
                </div>
                <div className={styles.wbsMeta}>
                  {m?.plannedDate || m?.endDate || m?.date
                    ? fmt(m.plannedDate || m.endDate || m.date)
                    : ""}
                </div>
                <ul className={styles.wbsChildren}>
                  {grouped.length === 0 ? (
                    <li className={styles.wbsItem}>
                      <em>{t("noActivities")}</em>
                    </li>
                  ) : (
                    grouped.map((a, i) => (
                      <li
                        className={styles.wbsItem}
                        key={a.id || `m-${originalIndex}-a-${i}`}
                        data-wbs-group-item
                        data-wbs-group-index={i}
                      >
                        <div className={styles.wbsLabel}>
                          {a.id ? (
                            <Link to={`/activitys/${a.id}`}>
                              {a.activityname || t("activity")}
                            </Link>
                          ) : (
                            a.activityname || t("activity")
                          )}
                        </div>
                        <div className={styles.wbsMeta}>
                          {(() => {
                            // Prefer planned dates (DB source of truth for schedule), then actual, then raw fallbacks
                            const s =
                              a.schedule?.plannedStartDate ||
                              a.schedule?.actualStartDate ||
                              a.startDate ||
                              a.date ||
                              a.createdAt;
                            const f =
                              a.schedule?.plannedFinishDate ||
                              a.schedule?.actualFinishDate ||
                              a.finishDate ||
                              a.endDate;
                            const sStr = s ? toDisplayDate(s, getLocale()) : "";
                            const fStr = f ? toDisplayDate(f, getLocale()) : "";
                            return sStr + (fStr ? ` - ${fStr}` : "");
                          })()}
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </li>
            );
          })}
          {unassigned.length > 0 && (
            <li className={styles.wbsGroup}>
              <div className={styles.wbsLabel}>{t("unassignedActivities")}</div>
              <ul className={styles.wbsChildren}>
                {unassigned.map((a, i) => (
                  <li
                    className={styles.wbsItem}
                    key={a.id || `ua-${i}`}
                    data-wbs-group-item
                    data-wbs-group-size={unassigned.length}
                    data-wbs-group-index={i}
                  >
                    <div className={styles.wbsLabel}>
                      {a.id ? (
                        <Link to={`/activitys/${a.id}`}>
                          {a.activityname || t("activity")}
                        </Link>
                      ) : (
                        a.activityname || t("activity")
                      )}
                    </div>
                    <div className={styles.wbsMeta}>
                      {(() => {
                        // Prefer planned dates first
                        const s =
                          a.schedule?.plannedStartDate ||
                          a.schedule?.actualStartDate ||
                          a.startDate ||
                          a.date ||
                          a.createdAt;
                        const f =
                          a.schedule?.plannedFinishDate ||
                          a.schedule?.actualFinishDate ||
                          a.finishDate ||
                          a.endDate;
                        const sStr = s ? toDisplayDate(s, getLocale()) : "";
                        const fStr = f ? toDisplayDate(f, getLocale()) : "";
                        return sStr + (fStr ? ` - ${fStr}` : "");
                      })()}
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          )}
        </ul>
      </div>
    );
  }

  // Render a horizontal timeline with markers for start/end/milestones and activity bars with lane packing
  function renderTimeline() {
    if (!project) return null;
    const milestones = Array.isArray(project.schedule?.milestones)
      ? project.schedule.milestones
      : [];
    // Deterministic palette-based color assignment for activities/milestones
    const palette = [
      "#1e88e5", // blue
      "#43a047", // green
      "#8e24aa", // purple
      "#fb8c00", // orange
      "#e53935", // red
      "#00acc1", // cyan
      "#7cb342", // lime
      "#5e35b1", // deep purple
      "#00897b", // teal
      "#f4511e", // deep orange
    ];
    const hashCode = (s) => {
      let h = 0;
      const str = String(s || "");
      for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
      return Math.abs(h);
    };
    const colorForKey = (key) => palette[hashCode(key) % palette.length];
    const hexToRgb = (hex) => {
      const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      return m
        ? {
            r: parseInt(m[1], 16),
            g: parseInt(m[2], 16),
            b: parseInt(m[3], 16),
          }
        : { r: 30, g: 136, b: 229 };
    };
    const rgba = (hex, a) => {
      const { r, g, b } = hexToRgb(hex);
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    };
    // Prepare sorted milestones for timeline markers (by plannedDate/endDate/date)
    const milestoneEntriesTL = (milestones || [])
      .map((m, i) => ({ m: m || {}, i }))
      .sort((a, b) => {
        const aRaw = a.m.plannedDate || a.m.endDate || a.m.date;
        const bRaw = b.m.plannedDate || b.m.endDate || b.m.date;
        const aT = aRaw ? new Date(aRaw).getTime() : Number.POSITIVE_INFINITY;
        const bT = bRaw ? new Date(bRaw).getTime() : Number.POSITIVE_INFINITY;
        if (aT !== bT) return aT - bT;
        return a.i - b.i;
      });
    const { start, end: boundsEnd } = computeTimelineBounds(
      project,
      activitiesForProject
    );
    if (!start || !boundsEnd) return null;
    // Force the timeline start/end to the project's planned window when available
    let forcedStart = start;
    let forcedEnd = boundsEnd;
    try {
      const plannedStartProject = project.schedule?.plannedStartDate || null;
      if (plannedStartProject) {
        const cStart = new Date(plannedStartProject);
        if (cStart.toString() !== "Invalid Date") {
          forcedStart = cStart;
        }
      }
      const plannedFinishProject = project.schedule?.plannedFinishDate || null;
      if (plannedFinishProject) {
        const cEnd = new Date(plannedFinishProject);
        if (cEnd.toString() !== "Invalid Date") {
          forcedEnd = cEnd;
        }
      }
    } catch (_) {}
    // Ensure non-negative span
    if (forcedEnd.getTime() < forcedStart.getTime()) {
      forcedEnd = new Date(forcedStart.getTime());
    }
    const startMs = forcedStart.getTime();
    const endMs = forcedEnd.getTime();
    const span = Math.max(1, endMs - startMs);
    const pct = (d) => {
      const dd = d instanceof Date ? d : new Date(d);
      const clamped = new Date(
        Math.min(Math.max(dd.getTime(), startMs), endMs)
      );
      return `${(((clamped.getTime() - startMs) / span) * 100).toFixed(2)}%`;
    };
    const clampDate = (d) =>
      new Date(Math.min(Math.max(d.getTime(), startMs), endMs));
    const nowClamped = clampDate(new Date());

    // Build activity intervals (bar if finish exists; point otherwise)
    const items = (activitiesForProject || [])
      .map((a, i) => {
        // Make activity timeline reflect the same start/end used in PMP (planned dates),
        // and while editing, preview draft planned dates from activityDateMap
        const draftForA = editingSchedule
          ? draftSchedule?.activityDateMap?.[String(a.id)] || null
          : null;
        const s =
          draftForA?.plannedStartDate ||
          a.schedule?.plannedStartDate ||
          a.startDate ||
          a.date ||
          a.createdAt;
        const f =
          draftForA?.plannedFinishDate ||
          a.schedule?.plannedFinishDate ||
          a.finishDate ||
          a.endDate ||
          null;
        const startD = s ? new Date(s) : null;
        const finishD = f ? new Date(f) : null;
        const key = a.id || a.activityname || `act-${i}`;
        const color = colorForKey(key);
        return {
          key,
          title: a.activityname || t("activity"),
          start: startD,
          finish:
            finishD && startD && finishD.getTime() >= startD.getTime()
              ? finishD
              : null,
          color,
        };
      })
      .filter((x) => x.start);

    // Greedy lane packing: assign each bar to the first lane without overlap
    const lanes = [];
    const overlaps = (a, b) => {
      const aEnd = a.finish || a.start;
      const bEnd = b.finish || b.start;
      return !(
        aEnd.getTime() <= b.start.getTime() ||
        bEnd.getTime() <= a.start.getTime()
      );
    };
    items
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .forEach((it) => {
        let placed = false;
        for (let li = 0; li < lanes.length; li++) {
          const lane = lanes[li];
          const last = lane[lane.length - 1];
          if (!overlaps(last, it)) {
            lane.push(it);
            it.lane = li;
            placed = true;
            break;
          }
        }
        if (!placed) {
          lanes.push([it]);
          it.lane = lanes.length - 1;
        }
      });

    const fmtDate = (d) => (d instanceof Date ? toYmd(d) : "-");
    // Determine lane count to reserve vertical space when rendering bars above the track
    const laneCount = lanes.length || 0;
    const laneHeight = 20; // must track with topPx calc

    return (
      <div
        className={`${styles.timeline} ${styles.timelineUnified} ${styles.timelineSmaller}`}
      >
        {/* Activity bars ABOVE the timeline (stacked lanes) */}
        <div
          className={styles.timelineBars}
          style={{ height: `${laneCount * laneHeight}px`, marginBottom: 8 }}
        >
          {items
            .filter((x) => x.finish)
            .map((x) => {
              const leftPct = ((x.start.getTime() - startMs) / span) * 100;
              const widthPct =
                ((x.finish.getTime() - x.start.getTime()) / span) * 100;
              const topPx = (x.lane || 0) * laneHeight; // lane height
              const borderColor = x.color;
              const bgColor = rgba(x.color, 0.22);
              return (
                <div
                  key={`bar-${x.key}`}
                  className={`${styles.timelineBar} ${styles.activity}`}
                  style={{
                    left: `${leftPct}%`,
                    width: `${Math.max(0.5, widthPct)}%`,
                    top: `${topPx}px`,
                    borderColor,
                    backgroundColor: bgColor,
                  }}
                  title={`${x.title} â€” ${toDisplayDate(
                    x.start,
                    getLocale()
                  )} to ${toDisplayDate(x.finish, getLocale())}`}
                  aria-label={`${x.title} â€” ${toDisplayDate(
                    x.start,
                    getLocale()
                  )} to ${toDisplayDate(x.finish, getLocale())}`}
                >
                  <div className={styles.timelineBarLabel}>{x.title}</div>
                </div>
              );
            })}
        </div>

        {/* Timeline track with markers BELOW the bars */}
        <div className={styles.timelineTrack}>
          <div
            className={styles.trackPast}
            style={{ width: pct(nowClamped) }}
          />
          <div
            className={styles.trackFuture}
            style={{ left: pct(nowClamped) }}
          />
          <div className={styles.timelineMarkers}>
            {/* Now marker */}
            <div
              className={styles.nowMarker}
              style={{ left: pct(nowClamped) }}
              title={`${t("now")} â€” ${toDisplayDate(
                nowClamped,
                getLocale()
              )}`}
            >
              <div className={styles.nowDot} />
            </div>
            {/* Start marker */}
            <div
              className={`${styles.timelineMarker} ${styles.start}`}
              style={{ left: pct(forcedStart) }}
              title={`${fmtDate(forcedStart)}`}
              aria-label={`${fmtDate(forcedStart)}`}
            >
              <div className={styles.timelineDot} />
            </div>
            {/* End marker (forced to project planned finish when available) */}
            <div
              className={`${styles.timelineMarker} ${styles.end}`}
              style={{ left: pct(forcedEnd) }}
              title={`${fmtDate(forcedEnd)}`}
              aria-label={`${fmtDate(forcedEnd)}`}
            >
              <div className={styles.timelineDot} />
            </div>
            {/* Milestones */}
            {milestoneEntriesTL.map(({ m, i }) => {
              const mDate = m?.plannedDate || m?.endDate || m?.date;
              if (!mDate) return null;
              const d = new Date(mDate);
              const label = m.name || m.title || t("milestone");
              const color = colorForKey(label || i);
              return (
                <div
                  key={`ms-${i}`}
                  className={`${styles.timelineMarker} ${styles.milestone}`}
                  style={{ left: pct(d) }}
                  title={`${label} â€” ${toDisplayDate(mDate, getLocale())}`}
                  aria-label={`${label} â€” ${toDisplayDate(
                    mDate,
                    getLocale()
                  )}`}
                >
                  <div className={styles.labelTop} style={{ color }}>
                    {label}
                  </div>
                  <div className={styles.timelineDot} />
                </div>
              );
            })}
            {/* Activity points for items without finish date */}
            {items
              .filter((x) => !x.finish)
              .map((x) => (
                <div
                  key={x.key}
                  className={`${styles.timelineMarker} ${styles.activity}`}
                  style={{ left: pct(x.start) }}
                  title={`${x.title} â€” ${toDisplayDate(
                    x.start,
                    getLocale()
                  )}`}
                  aria-label={`${x.title} â€” ${toDisplayDate(
                    x.start,
                    getLocale()
                  )}`}
                >
                  <div
                    className={styles.timelineDot}
                    style={{ backgroundColor: x.color, borderColor: x.color }}
                  />
                </div>
              ))}
          </div>
        </div>
        {/* (Bars are rendered above) */}
      </div>
    );
  }
  function renderActivityClientCell(a) {
    // Helpers
    const emailRegex = /[^\s@]+@[^\s@]+\.[^\s@]+/;
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const isNumericId = (v) =>
      typeof v === "string" && /^[0-9]+$/.test(v.trim());
    const isIdLike = (v) => uuidRegex.test(String(v)) || isNumericId(String(v));
    const stripStatusSuffixes = (s) =>
      String(s || "")
        .replace(/\s*\((?:Rejected|pending)\)\s*$/i, "")
        .trim();

    // Get coordinator from assignments - find LATEST coordinator
    const allCoordAssignments = (a?.assignments || []).filter(
      (x) => String(x?.role || "").toLowerCase() === "coordinator"
    );
    const coordAssignment =
      allCoordAssignments.length > 0
        ? allCoordAssignments.reduce((latest, current) => {
            const latestTime = new Date(
              latest?.updatedAt || latest?.createdAt || 0
            );
            const currentTime = new Date(
              current?.updatedAt || current?.createdAt || 0
            );
            return currentTime > latestTime ? current : latest;
          })
        : null;

    const baseClient = stripStatusSuffixes(a?.client);
    const userMatch = findUserByTerm(baseClient);

    // Get target user ID from coordinator assignment
    const targetUserId = coordAssignment?.targetUserId || userMatch?.id;

    // Get masking status - prioritize inbox over assignment
    let maskingStatus =
      coordAssignment?.masking ||
      coordAssignment?.status ||
      a?.assignment?.status ||
      "public";

    // Check inbox for this activity + role + targetUserId
    if (targetUserId && a?.id) {
      const inboxItem = inboxItems.find(
        (item) =>
          item.type === "activity" &&
          String(item.itemId) === String(a.id) &&
          String(item.role || "").toLowerCase() === "coordinator" &&
          (String(item.toUserId) === String(targetUserId) ||
            (item.toEmail &&
              userMatch &&
              String(item.toEmail).toLowerCase() ===
                String(userMatch.email || "").toLowerCase()))
      );

      if (inboxItem && inboxItem.masking) {
        maskingStatus = inboxItem.masking;
      }
    }

    const st = normAssignStatus(maskingStatus);

    const resolveFriendly = (candidate) => {
      // Always sanitize known status suffixes first
      const stripped = stripStatusSuffixes(candidate);

      // Try resolve from coordinator assignment first
      if (coordAssignment?.targetUserId) {
        const coordUser = (allUsers || []).find(
          (u) => String(u.id) === String(coordAssignment.targetUserId)
        );
        if (coordUser) {
          return (
            coordUser.name || coordUser.username || coordUser.email || null
          );
        }
      }

      if (userMatch)
        return userMatch.username || userMatch.name || userMatch.email || null;
      // If stripped looks like an email, prefer that
      if (stripped && emailRegex.test(stripped)) return stripped;
      // Try resolve by the activity's client field (sanitized)
      if (baseClient) {
        const byClientId = (allUsers || []).find(
          (x) => String(x.id) === String(baseClient)
        );
        if (byClientId)
          return (
            byClientId.username || byClientId.name || byClientId.email || null
          );
      }
      // Try resolve by stripped candidate as an ID
      const byCand = (allUsers || []).find(
        (x) => String(x.id) === String(stripped)
      );
      if (byCand) return byCand.username || byCand.name || byCand.email || null;
      // If stripped isn't ID-like, we can show it (prevents leaking raw IDs with suffix)
      if (stripped && !isIdLike(stripped)) return stripped;
      // Otherwise, avoid leaking ID strings
      return null;
    };

    const isPendingLabel = (s) =>
      typeof s === "string" &&
      (s.trim().toLowerCase() === "pending" ||
        /\(pending\)\s*$/i.test(s.trim()));

    const viewer = currentUser;
    const isAdmin = String(viewer?.role || "").toLowerCase() === "admin";
    const viewerId = viewer?.id;
    const isSelf = (uid) => String(uid || "") === String(viewerId || "");
    const isCreator =
      String(project?.creatorId || "") === String(viewerId || "");

    const labelRaw = (a.clientDisplayName || "").trim();
    const friendly = resolveFriendly(labelRaw || a.client) || "-";

    // Masked handling
    if (st === "masked") {
      const realName = friendly;
      const href =
        targetUserId &&
        (allUsers || []).some((u) => String(u.id) === String(targetUserId))
          ? `/users/${targetUserId}`
          : null;

      if (isAdmin || isSelf(targetUserId)) {
        // Show real name + icon + clickable link for admin/self
        const base = href ? <Link to={href}>{realName}</Link> : <>{realName}</>;
        return (
          <>
            {base}
            <MaskedIcon
              className={`${styles.statusIcon} ${styles.statusMasked}`}
              title="masked"
            />
          </>
        );
      }
      // For others, just show masked icon
      return (
        <MaskedIcon
          className={`${styles.statusIcon} ${styles.statusMasked}`}
          title="masked"
        />
      );
    }

    // Private handling
    if (st === "private") {
      const realName = friendly;
      const href =
        targetUserId &&
        (allUsers || []).some((u) => String(u.id) === String(targetUserId))
          ? `/users/${targetUserId}`
          : null;

      if (isAdmin || isSelf(targetUserId) || isCreator) {
        // Show real name + icon + clickable link for admin/self/creator
        const base = href ? <Link to={href}>{realName}</Link> : <>{realName}</>;
        return (
          <>
            {base}
            <PrivateIcon
              className={`${styles.statusIcon} ${styles.statusPrivate}`}
              title="private"
            />
          </>
        );
      }
      // For others, just show private icon
      return (
        <PrivateIcon
          className={`${styles.statusIcon} ${styles.statusPrivate}`}
          title="private"
        />
      );
    }

    // Pending handling - only check normalized status, not label
    if (st === "pending") {
      // Access permission check: only admin, self user, or creator can view the name
      const canViewPending =
        viewer && (isAdmin || isSelf(targetUserId) || isCreator);

      if (canViewPending) {
        return (
          <>
            {friendly}
            <PendingIcon
              className={`${styles.statusIcon} ${styles.statusPending}`}
              title="pending"
            />
          </>
        );
      } else {
        // For non-authenticated users or users without access: only show icon
        return (
          <PendingIcon
            className={`${styles.statusIcon} ${styles.statusPending}`}
            title="pending"
          />
        );
      }
    }

    // Rejected handling - only check normalized status, not label
    if (st === "rejected") {
      // Access permission check: only admin can view the name
      const canViewRejected = viewer && isAdmin;

      if (canViewRejected) {
        return (
          <>
            {friendly !== "-" ? friendly : ""}
            <RejectedIcon
              className={`${styles.statusIcon} ${styles.statusRejected}`}
              title="rejected"
            />
          </>
        );
      } else {
        // For non-authenticated users or non-admin users: only show icon
        return (
          <RejectedIcon
            className={`${styles.statusIcon} ${styles.statusRejected}`}
            title="rejected"
          />
        );
      }
    }

    // Default (public): show name + clickable link
    const href = targetUserId
      ? `/users/${encodeURIComponent(targetUserId)}`
      : null;
    const base = href ? <Link to={href}>{friendly}</Link> : <>{friendly}</>;
    return <>{base}</>;
  }
  function getStakeholderRouteParam(s) {
    if (s.userId) return s.userId;
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    // Clean known suffixes like '(Rejected)' or '(pending)' before attempting matches
    const rawName = s.name || "";
    const cleanedName = String(rawName).replace(
      /\s*\((?:Rejected|pending)\)\s*$/i,
      ""
    );
    if (cleanedName && uuidRegex.test(cleanedName)) return cleanedName;
    if (cleanedName) {
      const term = cleanedName.toLowerCase();
      const u = (allUsers || []).find(
        (x) => (x.username || "").toLowerCase() === term
      );
      if (u) return u.id || null;
    }
    // If name-based lookup failed, try username/email on the stakeholder record
    if (s.username) {
      const term = String(s.username).toLowerCase();
      const u = (allUsers || []).find(
        (x) =>
          (x.username && String(x.username).toLowerCase() === term) ||
          (x.email && String(x.email).toLowerCase() === term)
      );
      if (u) return u.id || null;
      // If we don't have a matching user id, return the username so link can use it
      return s.username;
    }
    return null;
  }

  // Normalize stakeholder - add maskingState and masked from assignment.masking
  function normalizeStakeholder(s) {
    if (!s) return s;
    const masking = s.assignment?.masking || s.assignment?.status || "pending";
    return {
      ...s,
      maskingState: masking,
      masked:
        masking === "masked" || masking === "private" || masking === "rejected",
    };
  }

  function displayStakeholderName(s) {
    // First, respect backend masking flags to avoid leaks
    const state = String(s?.maskingState || "").toLowerCase();
    const isMasked = !!s?.masked;
    if (isMasked) {
      if (state === "pending") return "pending";
      if (state === "rejected") return "Rejected";
      if (state === "masked") return "masked";
      if (state === "private") {
        // For private masking, show the name only to authorized viewers
        // The renderStakeholderNameCell function will handle access control
        // Here we return the name so authorized viewers can see it
        const uuidRegex =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        const isNumeric = (v) =>
          typeof v === "string" && /^[0-9]+$/.test(v.trim());
        const isIdLike = (v) =>
          uuidRegex.test(String(v)) || isNumeric(String(v));
        if (s.name && !isIdLike(s.name)) {
          const maybe = String(s.name).trim();
          const lookup = (allUsers || []).find(
            (x) =>
              (x.username &&
                String(x.username).toLowerCase() === maybe.toLowerCase()) ||
              (x.email && String(x.email).toLowerCase() === maybe.toLowerCase())
          );
          if (lookup) return lookup.name || lookup.username || maybe;
          return maybe;
        }
        let u = null;
        if (s.userId != null)
          u = (allUsers || []).find((x) => String(x.id) === String(s.userId));
        if (!u && s.name && isIdLike(s.name))
          u = (allUsers || []).find((x) => String(x.id) === String(s.name));
        // If we still don't have a user and a username is present, try lookup by username/email
        if (!u && s.username) {
          const uname = String(s.username).toLowerCase();
          u = (allUsers || []).find(
            (x) =>
              (x.username && String(x.username).toLowerCase() === uname) ||
              (x.email && String(x.email).toLowerCase() === uname)
          );
        }
        if (u) return u.name || u.username || "-";
        if (s.name && !isIdLike(s.name)) return s.name;
        if (s.username) return s.username;
        return "-";
      }
      return "hidden";
    }
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const isNumeric = (v) => typeof v === "string" && /^[0-9]+$/.test(v.trim());
    const isIdLike = (v) => uuidRegex.test(String(v)) || isNumeric(String(v));
    // Prefer explicit friendly name when available; but if `s.name` looks like a
    // username/email token (backend stored username in `name`), try resolving
    // it to a full user record so we show the real `name` when possible.
    if (s.name) {
      const maybe = String(s.name).trim();
      const lookup = (allUsers || []).find(
        (x) =>
          (x.username &&
            String(x.username).toLowerCase() === maybe.toLowerCase()) ||
          (x.email && String(x.email).toLowerCase() === maybe.toLowerCase())
      );
      if (lookup) return lookup.name || lookup.username || maybe;
      return maybe;
    }
    let u = null;
    if (s.userId != null)
      u = (allUsers || []).find((x) => String(x.id) === String(s.userId));
    if (!u && s.name && isIdLike(s.name))
      u = (allUsers || []).find((x) => String(x.id) === String(s.name));
    // If no user found by id/name, try to resolve by username/email so we can show friendly name
    if (!u && s.username) {
      const uname = String(s.username).toLowerCase();
      u = (allUsers || []).find(
        (x) =>
          (x.username && String(x.username).toLowerCase() === uname) ||
          (x.email && String(x.email).toLowerCase() === uname)
      );
    }

    // Return user info prioritizing name and username, never show email
    if (u) return u.name || u.username || "-";
    // Avoid showing raw IDs and emails; fall back to '-' if name looks like an ID
    if (s.name && !isIdLike(s.name)) return s.name;
    if (s.username) return s.username;
    return "-";
  }
  function renderStakeholderNameCell(s) {
    const label = displayStakeholderName(s);
    const target = getStakeholderRouteParam(s);

    // Get masking status - prioritize inbox over assignment
    let maskingStatus =
      s?.assignment?.masking || s?.assignment?.status || "public";

    // Check inbox for this stakeholder - match by stakeholderId for precise matching
    if (s?.id && project?.id) {
      const inboxItem = inboxItems.find(
        (item) =>
          (item.type === "projectStakeholder" ||
            item.type === "projectAssignment") &&
          String(item.itemId) === String(project.id) &&
          String(item.stakeholderId) === String(s.id)
      );

      if (inboxItem && inboxItem.masking) {
        maskingStatus = inboxItem.masking;
      }
    }

    const st = normAssignStatus(maskingStatus);
    const viewer = currentUser;
    const isAdmin = String(viewer?.role || "").toLowerCase() === "admin";
    const viewerId = viewer?.id;
    const isSelf = (uid) => String(uid || "") === String(viewerId || "");
    const isCreator =
      String(project?.creatorId || "") === String(viewerId || "");

    // If status is pending, render as non-clickable text with icon
    if (st === "pending") {
      // Access permission check: only admin, self user, or creator can view the name
      const targetUserId = s?.userId || getStakeholderRouteParam(s);
      const canViewPending =
        viewer && (isAdmin || isSelf(targetUserId) || isCreator);

      if (canViewPending) {
        return (
          <>
            {label}
            <PendingIcon
              className={`${styles.statusIcon} ${styles.statusPending}`}
              title="pending"
            />
          </>
        );
      } else {
        // For non-authenticated users or users without access: only show icon
        return (
          <PendingIcon
            className={`${styles.statusIcon} ${styles.statusPending}`}
            title="pending"
          />
        );
      }
    }

    // If status is rejected
    if (st === "rejected") {
      // Access permission check: only admin can view the name
      const canViewRejected = viewer && isAdmin;

      if (canViewRejected) {
        return (
          <>
            {label}
            <RejectedIcon
              className={`${styles.statusIcon} ${styles.statusRejected}`}
              title="rejected"
            />
          </>
        );
      } else {
        // For non-authenticated users or non-admin users: only show icon
        return (
          <RejectedIcon
            className={`${styles.statusIcon} ${styles.statusRejected}`}
            title="rejected"
          />
        );
      }
    }
    // Masked handling:
    // - If status is masked and label itself is a placeholder '(masked)', show blue masked text only (no link)
    // - If status is masked and label is a real name (admin/self), show real name + blue masked tag
    const labelLc = String(label || "")
      .trim()
      .toLowerCase();
    const isMaskedPlaceholder = labelLc === "(masked)" || labelLc === "masked";
    if (st === "masked" && isMaskedPlaceholder) {
      return (
        <MaskedIcon
          className={`${styles.statusIcon} ${styles.statusMasked}`}
          title="masked"
        />
      );
    }
    // If status is pending, render as non-clickable text with icon
    if (st === "pending") {
      return (
        <>
          {label}
          <PendingIcon
            className={`${styles.statusIcon} ${styles.statusPending}`}
            title="pending"
          />
        </>
      );
    }
    // If status is private, show icon
    if (st === "private") {
      // Check if viewer can see the name
      const isAdmin = String(viewer?.role || "").toLowerCase() === "admin";
      const isSelf = String(s.id || "") === String(viewer?.id || "");
      const isCreator =
        String(project?.creatorId || "") === String(viewer?.id || "");

      if (isAdmin || isSelf || isCreator) {
        const base = target ? (
          <Link to={`/users/${encodeURIComponent(target)}`}>{label}</Link>
        ) : (
          <>{label}</>
        );
        return (
          <>
            {base}
            <PrivateIcon
              className={`${styles.statusIcon} ${styles.statusPrivate}`}
              title="private"
            />
          </>
        );
      }
      // For others, just show private icon
      return (
        <PrivateIcon
          className={`${styles.statusIcon} ${styles.statusPrivate}`}
          title="private"
        />
      );
    }
    const base = target ? (
      <Link to={`/users/${encodeURIComponent(target)}`}>{label}</Link>
    ) : (
      <>{label}</>
    );
    return (
      <>
        {base}
        {st === "masked" && (
          <MaskedIcon
            className={`${styles.statusIcon} ${styles.statusMasked}`}
            title="masked"
          />
        )}
      </>
    );
  }

  // Actions
  async function handleAddStakeholder() {
    if (!canEditProject) return;
    if (!newStakeholderName.trim() && !newStakeholderSelectedUser) return;
    if (!newStakeholderRole.trim()) return;

    // Prefer selected user object when available to avoid mismatches between
    // display name and username. Use username/email fallback for API calls.
    const name = newStakeholderSelectedUser
      ? newStakeholderSelectedUser.username ||
        newStakeholderSelectedUser.email ||
        newStakeholderSelectedUser.name ||
        newStakeholderName.trim()
      : newStakeholderName.trim();
    const roleSel = newStakeholderRole.trim();
    const finalRole =
      roleSel === "__OTHER__" ? newStakeholderRoleOther.trim() : roleSel;

    if (!finalRole) {
      alert(t("enterCustomRole") || "Enter a role");
      return;
    }
    if (finalRole.toLowerCase() === "system") {
      alert(
        t("systemRoleNotAssignable") ||
          "System role cannot be assigned manually."
      );
      return;
    }

    // Check if user exists
    const userExists = allUsers.find(
      (u) =>
        (u.username && u.username.toLowerCase() === name.toLowerCase()) ||
        (u.email && u.email.toLowerCase() === name.toLowerCase())
    );

    // If a user object was selected, treat as existing even if name string differs
    const hasSelectedUser = !!newStakeholderSelectedUser;

    if (!userExists && !hasSelectedUser) {
      // User doesn't exist - show dialog to create new user
      setNewUserUsername(name);
      setNewUserRole(finalRole);
      setIsForStakeholder(true);
      setIsForActivity(false);
      setShowNewUserDialog(true);
      return;
    }

    // User exists - proceed with normal flow
    await addStakeholderToProject(name, finalRole);
  }

  // Separate function to actually add stakeholder to project
  async function addStakeholderToProject(nameForApi, finalRole) {
    try {
      setSavingStakeholders(true);
      const token = localStorage.getItem("token");
      if (!token) {
        alert(t("loginRequired") || "Please login to perform this action.");
        return;
      }
      const resp = await fetch(`${API_BASE}/projects/${id}/stakeholders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: nameForApi,
          role: finalRole,
          // Always mark Stakeholders entries as 'stakeholder' category,
          // even for custom roles, so they render in the Stakeholders table.
          category: "stakeholder",
        }),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        let err = {};
        try {
          err = JSON.parse(text);
        } catch (_) {}
        const code = err.error;
        if (code === "name_and_role_required")
          alert(
            t("enterNameAndRole") ||
              "Please enter username/email and select a role."
          );
        else if (code === "project_not_found")
          alert(t("projectNotFound") || "Project not found.");
        else if (code === "owner_already_exists")
          alert(
            t("ownerAlreadyExists") || "Only one Project Owner is allowed."
          );
        else if (code === "system_role_not_assignable")
          alert(
            t("systemRoleNotAssignable") ||
              "System role cannot be assigned manually."
          );
        else if (code === "invalid_stakeholder_role")
          alert(t("invalidStakeholderRole") || "Invalid role selection.");
        else if (code === "duplicate_role_for_user")
          alert(
            t("duplicateRoleForUser") || "This user already has this role."
          );
        else if (resp.status === 401)
          alert(t("unauthorized") || "Unauthorized. Please login again.");
        else if (resp.status === 403)
          alert(
            t("forbiddenEditProject") ||
              "You don't have permission to edit this project."
          );
        else if (resp.status === 404)
          alert(t("projectNotFound") || "Project not found.");
        else alert(t("saveFailed") || "Failed to save.");
        console.error("add stakeholder failed:", {
          status: resp.status,
          body: text || err,
        });
        return;
      }
      const data = await resp.json();
      if (data.project && Array.isArray(data.project.stakeholders)) {
        const normalized = JSON.parse(
          JSON.stringify(data.project.stakeholders)
        ).map(normalizeStakeholder);
        setStakeholders(normalized);
      }
      // Set assignment status for the created stakeholder: public if self, else pending
      try {
        const created = data?.stakeholder;
        if (created?.id) {
          const selfChange = isStakeholderSelf(created, currentUser, allUsers);
          await patchStakeholderAssignmentStatus(
            project?.id || id,
            created.id,
            selfChange ? "public" : "pending"
          );
        }
      } catch (_) {}
      setNewStakeholderName("");
      setNewStakeholderRole("");
      setNewStakeholderRoleOther("");
      setNewStakeholderSelectedUser(null);
    } catch (e) {
      console.error("add stakeholder failed", e);
    } finally {
      setSavingStakeholders(false);
    }
  }

  // Add team member (non-client) using the same backend as stakeholders
  async function handleAddTeamMember() {
    if (!canEditProject) return;
    const name = newTeamSelectedUser
      ? newTeamSelectedUser.username ||
        newTeamSelectedUser.email ||
        newTeamSelectedUser.name ||
        newTeamName.trim()
      : newTeamName.trim();
    const roleSel = newTeamRole.trim();
    if (!name || !roleSel) return;
    const finalRole =
      roleSel === "__OTHER__" ? newTeamRoleOther.trim() : roleSel;
    if (!finalRole) {
      alert(t("enterCustomRole") || "Enter a role");
      return;
    }
    if (finalRole === "Project Owner" && ownerTaken) {
      alert("برای هر پروژه فقط یک Project Owner مجاز است.");
      return;
    }
    if (finalRole === "System") {
      alert(
        "نقش 'System' به‌صورت خودکار مدیریت می‌شود و قابل افزودن دستی نیست."
      );
      return;
    }

    // Check if user exists
    const userExists = allUsers.find(
      (u) =>
        (u.username && u.username.toLowerCase() === name.toLowerCase()) ||
        (u.email && u.email.toLowerCase() === name.toLowerCase())
    );

    const hasSelectedUser = !!newTeamSelectedUser;

    if (!userExists && !hasSelectedUser) {
      // User doesn't exist - show dialog to create new user
      setNewUserUsername(name);
      setNewUserRole(finalRole);
      setIsForStakeholder(false);
      setIsForActivity(false);
      setShowNewUserDialog(true);
      return;
    }

    // User exists - proceed with normal flow
    await addTeamMemberToProject(name, finalRole);
  }

  // Separate function to actually add team member to project
  async function addTeamMemberToProject(nameForApi, finalRole) {
    try {
      setSavingTeam(true);
      const token = localStorage.getItem("token");
      if (!token) {
        alert(t("loginRequired") || "Please login to perform this action.");
        return;
      }
      const resp = await fetch(`${API_BASE}/projects/${id}/stakeholders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: nameForApi,
          role: finalRole,
          // Always mark Team entries as 'team' category, including custom roles.
          category: "team",
        }),
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        let err = {};
        try {
          err = JSON.parse(text);
        } catch (_) {}
        const code = err.error;
        if (code === "name_and_role_required")
          alert(
            t("enterNameAndRole") ||
              "Please enter username/email and select a role."
          );
        else if (code === "project_not_found")
          alert(t("projectNotFound") || "Project not found.");
        else if (code === "owner_already_exists")
          alert(
            t("ownerAlreadyExists") || "Only one Project Owner is allowed."
          );
        else if (code === "system_role_not_assignable")
          alert(
            t("systemRoleNotAssignable") ||
              "System role cannot be assigned manually."
          );
        else if (code === "invalid_stakeholder_role")
          alert(t("invalidStakeholderRole") || "Invalid role selection.");
        else if (code === "duplicate_role_for_user")
          alert(
            t("duplicateRoleForUser") || "This user already has this role."
          );
        else if (resp.status === 401)
          alert(t("unauthorized") || "Unauthorized. Please login again.");
        else if (resp.status === 403)
          alert(
            t("forbiddenEditProject") ||
              "You don't have permission to edit this project."
          );
        else if (resp.status === 404)
          alert(t("projectNotFound") || "Project not found.");
        else alert(t("saveFailed") || "Failed to save.");
        console.error("add team member failed:", {
          status: resp.status,
          body: text || err,
        });
        return;
      }
      const data = await resp.json();
      if (data.project && Array.isArray(data.project.stakeholders)) {
        const normalized = JSON.parse(
          JSON.stringify(data.project.stakeholders)
        ).map(normalizeStakeholder);
        setStakeholders(normalized);
      }
      // Set assignment status for the created team member: public if self, else pending
      try {
        const created = data?.stakeholder;
        if (created?.id) {
          const selfChange = isStakeholderSelf(created, currentUser, allUsers);
          await patchStakeholderAssignmentStatus(
            project?.id || id,
            created.id,
            selfChange ? "public" : "pending"
          );
        }
      } catch (_) {}
      setNewTeamName("");
      setNewTeamRole("");
      setNewTeamRoleOther("");
      setNewTeamSelectedUser(null);
    } catch (e) {
      console.error("add team member failed", e);
    } finally {
      setSavingTeam(false);
    }
  }

  // Handle user created from CreateUserDialog
  async function handleUserCreated(createdUser) {
    setShowNewUserDialog(false);

    // Immediately add the new user to allUsers array so it's available for display
    if (createdUser) {
      setAllUsers((prevUsers) => {
        // Check if user already exists
        const exists = prevUsers.some(
          (u) => String(u.id) === String(createdUser.id)
        );
        if (exists) return prevUsers;

        // Add the new user
        return [
          ...prevUsers,
          {
            id: createdUser.id,
            email: createdUser.email,
            username: createdUser.username || createdUser.name,
            name: createdUser.name || createdUser.username,
            role: createdUser.role,
          },
        ];
      });
    }

    // Refresh allUsers list from server
    const usersResp = await fetch(`${API_BASE}/public/users`);
    if (usersResp.ok) {
      const usersData = await usersResp.json();
      setAllUsers(usersData);
    }

    // Add the user based on context
    if (isForActivity) {
      await addActivityToProject(createdUser.username);
    } else if (isForStakeholder) {
      setNewStakeholderSelectedUser({
        id: createdUser.id,
        email: createdUser.email,
        username: createdUser.username || createdUser.name,
      });
      setNewStakeholderName(
        createdUser.username || createdUser.name || createdUser.email
      );
      await addStakeholderToProject(createdUser.username, newUserRole);
    } else {
      await addTeamMemberToProject(createdUser.username, newUserRole);
    }
  }

  // Handle user created from CreateUserDialog
  async function handleUserCreated(createdUser) {
    setShowNewUserDialog(false);

    // Immediately add the new user to allUsers array so it's available for display
    if (createdUser) {
      setAllUsers((prevUsers) => {
        // Check if user already exists
        const exists = prevUsers.some(
          (u) => String(u.id) === String(createdUser.id)
        );
        if (exists) return prevUsers;

        // Add the new user
        return [
          ...prevUsers,
          {
            id: createdUser.id,
            email: createdUser.email,
            username: createdUser.username || createdUser.name,
            name: createdUser.name || createdUser.username,
            role: createdUser.role,
          },
        ];
      });
    }

    // Refresh allUsers list from server
    const usersResp = await fetch(`${API_BASE}/public/users`);
    if (usersResp.ok) {
      const usersData = await usersResp.json();
      setAllUsers(usersData);
    }

    // Add the user based on context
    if (isForActivity) {
      await addActivityToProject(createdUser.username);
    } else if (isForStakeholder) {
      setNewStakeholderSelectedUser({
        id: createdUser.id,
        email: createdUser.email,
        username: createdUser.username || createdUser.name,
      });
      setNewStakeholderName(
        createdUser.username || createdUser.name || createdUser.email
      );
      await addStakeholderToProject(createdUser.username, newUserRole);
    } else {
      await addTeamMemberToProject(createdUser.username, newUserRole);
    }
  }

  // Inline role update
  function startEditRole(row) {
    if (!canEditProject) return;
    // If this is the Project Owner row, only Admin or the current owner can edit (to change user)
    if (
      isOwnerRow(row) &&
      !canEditOwnerUser(row, currentUser, allUsers, isAdmin)
    ) {
      return;
    }
    // Use id if available, otherwise use assignment.id or userId as identifier
    const rowId = row.id || row.assignment?.id || row.userId;
    setEditingRoleId(rowId);
    setRoleDraft(row.role || "");
    setRoleTextDraft(row.role || "");
    // For Project Team rows, also enable editing the member name with suggestions
    // Find the user from allUsers to get their name instead of email
    const matchedUser = allUsers?.find(
      (u) => u.id === row.userId || u.email === row.email
    );
    const displayName =
      matchedUser?.name ||
      matchedUser?.username ||
      row.name ||
      row.username ||
      "";
    setMemberNameDraft(displayName);
    setTeamEditSuggestOpen(false);
    setTeamEditSuggestActive(-1);
    setTeamEditSelectedUser(null);
  }
  function cancelEditRole() {
    setEditingRoleId(null);
    setRoleDraft("");
    setRoleTextDraft("");
    setMemberNameDraft("");
    setTeamEditSuggestOpen(false);
    setTeamEditSuggestActive(-1);
    setTeamEditSelectedUser(null);
  }
  async function saveEditRole(row, selectedRole) {
    const rowId = row?.id || row?.assignment?.id || row?.userId;
    if (!canEditProject || !rowId) {
      return;
    }
    const typed = (roleTextDraft || "").trim();
    const selected = ((selectedRole ?? roleDraft) || "").trim();
    // Prefer dropdown selection when a predefined role is chosen; otherwise use typed custom role
    const newRole =
      selected && selected !== "__OTHER__" ? selected : typed || row.role || "";
    if (!newRole) {
      return;
    }
    // Check permissions for changing Project Owner role
    if (isOwnerRow(row) && newRole !== row.role) {
      if (!canEditOwnerUser(row, currentUser, allUsers, isAdmin)) {
        alert(
          t("cannotChangeProjectOwnerRole") ||
            "Only Admin or the current Project Owner can change this role."
        );
        return;
      }
    }
    // Validate with backend constraints: disallow System and enforce single owner
    if (newRole.toLowerCase() === "system") {
      alert(
        t("systemRoleNotAssignable") ||
          "System role cannot be assigned manually."
      );
      return;
    }
    if (
      newRole === "Project Owner" &&
      ownerTaken &&
      String(row.role || "").toLowerCase() !== "project owner"
    ) {
      alert(t("ownerAlreadyExists") || "Only one Project Owner is allowed.");
      return;
    }
    try {
      setSavingRoleId(rowId);
      const token = localStorage.getItem("token");
      // If editing a row and the member's name changed, recreate stakeholder for new user
      const teamSet = new Set(
        TEAM_ROLES.filter(
          (x) => x.value !== "System" && x.value !== "__OTHER__"
        ).map((r) => r.value.toLowerCase())
      );
      const isTeamRow =
        row.category === "team" ||
        teamSet.has(String(row.role || "").toLowerCase());
      const currentName = String(row.name || row.username || "");
      const desiredNameInput = String(memberNameDraft || currentName).trim();
      const desiredName = desiredNameInput;

      // If user was selected from suggestions, use their username
      // Otherwise, try to find matching user from allUsers by name/username
      let desiredNameForApi = desiredNameInput;
      if (teamEditSelectedUser) {
        desiredNameForApi =
          (teamEditSelectedUser?.username || "").trim() || desiredNameInput;
      } else if (desiredNameInput && allUsers?.length > 0) {
        // Try to find user by name or username
        const matchedUser = allUsers.find(
          (u) =>
            String(u.name || "").toLowerCase() ===
              desiredNameInput.toLowerCase() ||
            String(u.username || "").toLowerCase() ===
              desiredNameInput.toLowerCase()
        );
        if (matchedUser) {
          desiredNameForApi = matchedUser.username || desiredNameInput;
        }
      }

      // Consider it a name change if:
      // 1. A new user was selected from suggestions (teamEditSelectedUser is set), OR
      // 2. The typed name differs from current name
      const nameChanged =
        teamEditSelectedUser !== null ||
        (desiredName && desiredName !== currentName);

      if (nameChanged) {
        if (isOwnerRow(row)) {
          // Special path: change owner user on the same row
          // Use role to identify stakeholder since stakeholders don't have unique id
          const resp = await fetch(
            `${API_BASE}/projects/${id}/stakeholders/by-role/Project Owner/user`,
            {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
              body: JSON.stringify({ name: desiredNameForApi }),
            }
          );
          if (!resp.ok) {
            await resp.text().catch(() => "");
            if (resp.status === 403)
              alert(
                t("forbiddenChangeOwnerUser") ||
                  "Only Admin or the current Project Owner can change the owner user."
              );
            else alert(t("saveFailed") || "Failed to save.");
            return;
          }
          const data = await resp.json();
          const updated = data?.stakeholder;
          // Update stakeholder by role since stakeholders don't have unique id
          setStakeholders((prev) =>
            prev.map((x) =>
              x.role &&
              updated.role &&
              x.role.toLowerCase() === updated.role.toLowerCase()
                ? { ...x, ...updated }
                : x
            )
          );
          // Close edit mode after successful owner user change
          cancelEditRole();
          return;
        } else {
          // 1) Create new stakeholder with desiredName and newRole
          const createResp = await fetch(
            `${API_BASE}/projects/${id}/stakeholders`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
              body: JSON.stringify({
                name: desiredNameForApi,
                role: newRole,
                category: isTeamRow ? "team" : "stakeholder",
              }),
            }
          );
          if (!createResp.ok) {
            const err = await createResp.json().catch(() => ({}));
            const code = err?.error;
            if (code === "owner_already_exists")
              alert(
                t("ownerAlreadyExists") || "Only one Project Owner is allowed."
              );
            else if (code === "invalid_stakeholder_role")
              alert(t("invalidStakeholderRole") || "Invalid role selection.");
            else if (code === "system_role_not_assignable")
              alert(
                t("systemRoleNotAssignable") ||
                  "System role cannot be assigned manually."
              );
            else if (code === "duplicate_role_for_user")
              alert(
                t("duplicateRoleForUser") || "This user already has this role."
              );
            else alert(t("saveFailed") || "Failed to save.");
            return;
          }
          const createData = await createResp.json();
          const newStakeholder = createData?.stakeholder || null;
          if (!newStakeholder?.id) {
            alert(t("saveFailed") || "Failed to save.");
            return;
          }
          // Set assignment status for the new stakeholder: public if self, else pending
          try {
            const selfChange =
              String(newStakeholder.userId || "") ===
                String(currentUser?.id || "") ||
              String(desiredName || "").toLowerCase() ===
                String(
                  currentUser?.username || currentUser?.email || ""
                ).toLowerCase();
            await patchStakeholderAssignmentStatus(
              project?.id || id,
              newStakeholder.id,
              selfChange ? "public" : "pending"
            );
          } catch (_) {}
          // 2) Delete old stakeholder row
          await fetch(
            `${API_BASE}/projects/${id}/stakeholders/${encodeURIComponent(
              rowId
            )}`,
            {
              method: "DELETE",
              headers: {
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
            }
          ).catch(() => {});
          // 3) Update local state: replace old with new to preserve ordering
          setStakeholders((prev) => {
            const idx = prev.findIndex((x) => (x.id || x.userId) === rowId);
            if (idx === -1) return prev;
            const next = [...prev];
            next.splice(idx, 1, {
              ...newStakeholder,
              category: isTeamRow ? "team" : "stakeholder",
            });
            return next;
          });
        }
      } else {
        // Only role change -> patch role on existing row
        const resp = await fetch(
          `${API_BASE}/projects/${id}/stakeholders/${encodeURIComponent(
            rowId
          )}/role`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ role: newRole }),
          }
        );
        if (!resp.ok) {
          const err = await resp.json().catch(() => ({}));
          const code = err?.error;
          if (code === "owner_already_exists")
            alert(
              t("ownerAlreadyExists") || "Only one Project Owner is allowed."
            );
          else if (code === "invalid_stakeholder_role")
            alert(t("invalidStakeholderRole") || "Invalid role selection.");
          else if (code === "system_role_not_assignable")
            alert(
              t("systemRoleNotAssignable") ||
                "System role cannot be assigned manually."
            );
          else if (code === "duplicate_role_for_user")
            alert(
              t("duplicateRoleForUser") || "This user already has this role."
            );
          else if (code === "cannot_edit_project_owner_role")
            alert(
              t("cannotEditProjectOwnerRole") ||
                "Only Admin or the current Project Owner can edit this role."
            );
          else alert(t("saveFailed") || "Failed to save.");
          return;
        }
        const data = await resp.json();
        const updated = data?.stakeholder;
        if (updated?.id) {
          setStakeholders((prev) =>
            prev.map((x) =>
              x.id === updated.id ? { ...x, role: updated.role } : x
            )
          );
          // Set assignment status on updated stakeholder: public if self, else pending
          try {
            const selfChange = isStakeholderSelf(
              updated,
              currentUser,
              allUsers
            );
            await patchStakeholderAssignmentStatus(
              project?.id || id,
              updated.id,
              selfChange ? "public" : "pending"
            );
          } catch (_) {}
        }
      }
      cancelEditRole();
    } catch (e) {
      console.error("save role failed", e);
      alert(t("saveFailed") || "Failed to save.");
    } finally {
      setSavingRoleId(null);
    }
  }
  async function handleDeleteStakeholder(row) {
    if (!canEditProject || !row?.id) return;
    // no protected client row anymore
    const confirmed = window.confirm(
      t("confirmRemoveStakeholder") || "Remove this stakeholder?"
    );
    if (!confirmed) return;
    try {
      setDeletingId(row.id);
      const token = localStorage.getItem("token");
      const resp = await fetch(
        `${API_BASE}/projects/${id}/stakeholders/${encodeURIComponent(row.id)}`,
        {
          method: "DELETE",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      );
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        const code = err?.error;
        if (code === "cannot_delete_client_row")
          alert(
            t("cannotDeleteClientRow") || "You can't delete the client row."
          );
        else if (code === "cannot_delete_project_owner")
          alert(
            t("cannotDeleteProjectOwner") ||
              "You can't delete the Project Owner."
          );
        else alert(t("deleteFailed") || "Failed to delete.");
        return;
      }

      // Get the updated stakeholders from response
      const data = await resp.json();
      if (data?.stakeholders && Array.isArray(data.stakeholders)) {
        const normalized = JSON.parse(JSON.stringify(data.stakeholders)).map(
          normalizeStakeholder
        );
        setStakeholders(normalized);
      } else {
        // Fallback: refresh project to get updated list
        try {
          const token = localStorage.getItem("token");
          const headers = token ? { Authorization: `Bearer ${token}` } : {};
          const projectResp = await fetch(`${API_BASE}/projects/${id}`, {
            headers,
          });
          if (projectResp.ok) {
            const projectData = await projectResp.json();
            const proj = projectData?.project || projectData;
            if (proj && Array.isArray(proj.stakeholders)) {
              const normalized = JSON.parse(
                JSON.stringify(proj.stakeholders)
              ).map(normalizeStakeholder);
              setStakeholders(normalized);
            }
          }
        } catch (refreshErr) {
          console.error("Failed to refresh project after delete:", refreshErr);
          // Last resort: optimistic update
          setStakeholders((prev) => prev.filter((x) => x.id !== row.id));
        }
      }
    } catch (e) {
      console.error("delete stakeholder failed", e);
      alert(t("deleteFailed") || "Failed to delete.");
    } finally {
      setDeletingId(null);
    }
  }
  async function handleAddActivityInline() {
    if (!canEditProject) return;
    if (!newActivityName.trim() && !newActivitySelectedUser) return;
    if (!newActivityClient.trim() && !newActivitySelectedUser) return;

    const clientName = newActivitySelectedUser
      ? newActivitySelectedUser.username ||
        newActivitySelectedUser.email ||
        newActivitySelectedUser.name ||
        newActivityClient.trim()
      : newActivityClient.trim();

    // Check if coordinator user exists
    const userExists = allUsers.find(
      (u) =>
        (u.username && u.username.toLowerCase() === clientName.toLowerCase()) ||
        (u.email && u.email.toLowerCase() === clientName.toLowerCase())
    );

    const hasSelectedUser = !!newActivitySelectedUser;

    if (!userExists && !hasSelectedUser) {
      // User doesn't exist - show dialog to create new user
      setNewUserUsername(clientName);
      setNewUserRole(t("coordinator") || "Coordinator");
      setIsForStakeholder(false);
      setIsForActivity(true);
      setShowNewUserDialog(true);
      return;
    }

    // User exists - proceed with normal flow
    await addActivityToProject(clientName);
  }

  // Separate function to actually add activity to project
  async function addActivityToProject(clientName) {
    try {
      setAddingActivity(true);
      const token = localStorage.getItem("token");
      const clientForApi = clientName;
      const body = {
        activityname: newActivityName.trim(),
        coordinator: clientForApi,
        projectid: project?.id || id,
      };
      const resp = await fetch(`${API_BASE}/activitys`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      if (resp.ok) {
        const created = await resp.json();
        const newEntry = created.activity || created;
        const newId = newEntry.id;

        // Resolve coordinator display name from allUsers
        let clientDisplayName = "";
        const coordUser = (allUsers || []).find(
          (u) =>
            (u.username &&
              u.username.toLowerCase() === clientForApi.toLowerCase()) ||
            (u.email && u.email.toLowerCase() === clientForApi.toLowerCase())
        );
        if (coordUser) {
          clientDisplayName =
            coordUser.name || coordUser.username || coordUser.email || "";
        } else {
          clientDisplayName = clientForApi;
        }

        // Send inbox message to coordinator
        if (clientForApi) {
          try {
            await fetch(`${API_BASE}/inbox`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
              body: JSON.stringify({
                toEmail: clientForApi,
                type: "activity",
                itemId: newId,
                role: "coordinator",
                message: `You have been assigned as coordinator for activity: ${newActivityName.trim()}`,
              }),
            });
          } catch (inboxError) {
            console.error("Failed to send inbox notification:", inboxError);
            // Don't fail the whole operation if inbox message fails
          }
        }

        // Backend should have already added coordinator to assignments with pending status
        // Just add clientDisplayName to the new entry for display
        const enrichedEntry = { ...newEntry, clientDisplayName };

        setActivitiesForProject((prev) => [...prev, enrichedEntry]);
        setNewActivityName("");
        setNewActivityClient("");
        setNewActivitySelectedUser(null);

        // Publish sync event so activity detail page can refresh
        publish(SYNC_KEYS.ASSIGNMENT_CHANGED, {
          collection: "activitys",
          entityId: newEntry.id,
        });
      }
    } catch (e) {
      console.error("add activity failed", e);
    } finally {
      setAddingActivity(false);
    }
  }

  // Inline Activity Actions
  function startEditActivity(row) {
    if (!canEditProject) return;
    setEditingActivityId(row.id);
    setActivityNameDraft(row.activityname || "");
    // Get coordinator from assignments array
    const coordAssignment = (row?.assignments || []).find(
      (a) => String(a?.role || "").toLowerCase() === "coordinator"
    );
    const coordEmail =
      coordAssignment?.targetEmail || row.clientDisplayName || row.client || "";
    setActivityClientDraft(coordEmail);
  }
  function cancelEditActivity() {
    setEditingActivityId(null);
    setActivityNameDraft("");
    setActivityClientDraft("");
  }
  async function saveEditActivity(row) {
    if (!canEditProject || !row?.id) return;
    const name = (activityNameDraft || "").trim();
    const coord = (activityClientDraft || "").trim();
    if (!name || !coord) return;
    try {
      setSavingActivityId(row.id);
      const token = localStorage.getItem("token");
      const resp = await fetch(
        `${API_BASE}/activitys/${encodeURIComponent(row.id)}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ activityname: name, coordinator: coord }),
        }
      );
      if (!resp.ok) {
        console.error(
          "save activity failed",
          await resp.text().catch(() => "")
        );
        alert(t("saveFailed") || "Failed to save.");
        return;
      }
      const data = await resp.json();
      const updated = data?.activity || null;
      if (updated?.id) {
        setActivitiesForProject((prev) =>
          prev.map((x) => (x.id === updated.id ? { ...x, ...updated } : x))
        );
      } else {
        // Fallback: patch minimal fields locally
        setActivitiesForProject((prev) =>
          prev.map((x) =>
            x.id === row.id ? { ...x, activityname: name, client: coord } : x
          )
        );
      }
      cancelEditActivity();
    } catch (e) {
      console.error("save activity failed", e);
      alert(t("saveFailed") || "Failed to save.");
    } finally {
      setSavingActivityId(null);
    }
  }
  async function handleDeleteActivity(row) {
    if (!canEditProject || !row?.id) return;
    const confirmed = window.confirm(
      t("confirmDeleteActivity") || "Delete this activity?"
    );
    if (!confirmed) return;
    try {
      setDeletingActivityId(row.id);
      const token = localStorage.getItem("token");
      const resp = await fetch(
        `${API_BASE}/activitys/${encodeURIComponent(row.id)}`,
        {
          method: "DELETE",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      );
      if (!resp.ok) {
        console.error(
          "delete activity failed",
          await resp.text().catch(() => "")
        );
        alert(t("deleteFailed") || "Failed to delete.");
        return;
      }
      setActivitiesForProject((prev) => prev.filter((x) => x.id !== row.id));
    } catch (e) {
      console.error("delete activity failed", e);
      alert(t("deleteFailed") || "Failed to delete.");
    } finally {
      setDeletingActivityId(null);
    }
  }

  // Path helpers used by album/doc sections
  function normalizePath(input) {
    if (!input) return "";
    const raw =
      typeof input === "object" && input !== null
        ? input.file || ""
        : String(input);
    try {
      const u = new URL(raw, window.location.origin);
      return u.pathname || raw;
    } catch (_) {
      if (raw.startsWith("/")) return raw;
      if (raw.startsWith("uploads/")) return "/" + raw;
      return raw;
    }
  }

  // Format arbitrary date strings into YYYY-MM-DD for <input type="date">
  function toDateInputValue(raw) {
    if (!raw) return "";
    const s = String(raw);
    // If already in YYYY-MM-DD form, keep as-is
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    // If starts with ISO date, take the date part directly
    if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return s.slice(0, 10);
    const d = new Date(s);
    if (isNaN(d.getTime())) return "";
    // Adjust for timezone so we don't off-by-one when using toISOString
    const tzAdjusted = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return tzAdjusted.toISOString().slice(0, 10);
  }

  // Compute expected milestone date per milestone index based on current mapping and activities
  function computeExpectedMilestoneDateMap(draft, activities) {
    const map = (draft && draft.activityMilestoneMap) || {};
    const ms = Array.isArray(draft?.milestones) ? draft.milestones : [];
    const latestTsByIndex = {};
    for (const [activityKey, mapped] of Object.entries(map)) {
      if (mapped === null || mapped === undefined || mapped === "") continue;
      let idx = null;
      if (typeof mapped === "number") idx = mapped;
      else if (/^\d+$/.test(String(mapped))) idx = Number(mapped);
      if (idx === null || idx < 0 || idx >= ms.length) continue;
      const act = (activities || []).find(
        (a) => String(a.id) === String(activityKey)
      );
      if (!act) continue;
      const finishCandidate =
        act.finishDate ||
        act.endDate ||
        (act.schedule &&
          (act.schedule.actualFinishDate || act.schedule.plannedFinishDate)) ||
        null;
      if (!finishCandidate) continue;
      const ts = new Date(finishCandidate).getTime();
      if (isNaN(ts)) continue;
      if (latestTsByIndex[idx] === undefined || ts > latestTsByIndex[idx]) {
        latestTsByIndex[idx] = ts;
      }
    }
    const result = {};
    Object.entries(latestTsByIndex).forEach(([i, ts]) => {
      result[Number(i)] = toYmd(new Date(ts));
    });
    return result;
  }

  function isImageFile(filename) {
    if (!filename) return false;
    if (typeof filename === "object" && filename.file) filename = filename.file;
    // Allow optimistic blob: object URLs to be shown immediately
    if (typeof filename === "string" && filename.startsWith("blob:"))
      return true;
    return /\.(jpg|jpeg|png|gif|bmp|webp)$/i.test(filename);
  }

  async function handleDeleteImage(imagePath) {
    try {
      const response = await fetch(`${API_BASE}/projects/${id}/images`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ imagePaths: [imagePath] }),
      });
      if (response.ok) {
        setProject((prev) => ({
          ...prev,
          imageAlbum: prev.imageAlbum.filter((image) => {
            if (typeof image === "object" && image !== null)
              return image.file !== imagePath;
            return image !== imagePath;
          }),
        }));
      } else if (response.status === 401) {
        console.warn(
          "Unauthorized deleting project image. Please login again."
        );
      } else if (response.status === 403) {
        alert(
          t("forbiddenEditProject") ||
            "You don't have permission to edit this project."
        );
      } else {
        console.error(
          "delete image failed",
          await response.text().catch(() => "")
        );
      }
    } catch (e) {
      console.error("delete image failed", e);
    }
  }

  // Note: sidebar handles document uploads via handleProjectDocsUpload

  async function handleDeleteDocument(docPath) {
    try {
      if (!docPath) return;
      // Normalize: strip API_BASE/origin if present so backend matches stored '/uploads/..'
      const originRegex = new RegExp(
        `^${API_BASE.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}`
      );
      const normalized = docPath.replace(originRegex, "");
      const response = await fetch(`${API_BASE}/projects/${id}/documents`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ docPaths: [normalized] }),
      });
      if (response.status === 401) {
        console.warn(
          "Unauthorized deleting project document. Please login again."
        );
        return;
      }
      if (response.ok) {
        const data = await response.json();
        if (data?.project) {
          setProject(data.project); // backend already removed doc
        } else {
          // Fallback: local filter
          setProject((prev) => ({
            ...prev,
            documents: (prev.documents || []).filter((d) => {
              const p = typeof d === "object" && d !== null ? d.file : d;
              return p !== normalized && p !== docPath; // handle both forms
            }),
          }));
        }
      }
    } catch (error) {
      console.error("Error deleting document:", error);
    }
  }

  // Upload handler for DocumentsTable (project documents)
  async function handleProjectDocsUpload(files, title, inputRef, options = {}) {
    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      const titles = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        formData.append("images", f);
        titles.push((title && String(title)) || (f && f.name) || "document");
      }
      formData.append("titles", JSON.stringify(titles));
      formData.append("type", "projectDocs");
      formData.append("projectId", id);
      formData.append("visibility", options.visibility || "public");
      formData.append("viewers", JSON.stringify(options.viewers || []));
      const res = await fetch(`${API_BASE}/upload-multiple`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data && Array.isArray(data.filePaths)) {
        setProject((prev) => ({
          ...prev,
          documents: [...(prev?.documents || []), ...data.filePaths],
        }));
        setNewDocTitle("");
      } else {
        console.error("Upload project docs failed", data);
      }
    } catch (e) {
      console.error("project docs upload error", e);
    } finally {
      if (docsSidebarInputRef?.current) docsSidebarInputRef.current.value = "";
      if (inputRef?.current) inputRef.current.value = "";
    }
  }

  // Stage a new cover file (no server upload until Save)
  async function uploadCoverFile(file) {
    if (!file) return;
    const tempUrls = createTempObjectUrls([file]);
    setCoverDraft((draft) => {
      if (
        draft?.mode === "file" &&
        draft.previewUrl &&
        draft.previewUrl !== tempUrls[0]
      ) {
        revokeObjectUrls([draft.previewUrl]);
      }
      return { mode: "file", file, previewUrl: tempUrls[0] };
    });
    setProject((p) => ({ ...(p || {}), coverimage: tempUrls[0] }));
  }

  function handleCoverFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadCoverFile(file);
  }

  async function handleRemoveCover() {
    if (!project?.id) return;
    if (isEditing) {
      setCoverDraft((draft) => {
        if (draft?.mode === "file" && draft.previewUrl)
          revokeObjectUrls([draft.previewUrl]);
        return { mode: "remove" };
      });
      setProject((p) => ({ ...(p || {}), coverimage: null }));
      return;
    }
    // Non-edit immediate removal (legacy fallback)
    if (!project.coverimage) return;
    const prev = project.coverimage;
    setProject((p) => ({ ...(p || {}), coverimage: null }));
    const res = await removeCover({ entity: "project", entityId: project.id });
    if (!res.ok) setProject((p) => ({ ...(p || {}), coverimage: prev }));
  }

  // Helper to compute milestone date mismatches vs expected (auto-sync latest activity finish)
  function computeMilestoneDateMismatches(scheduleObj) {
    const map = scheduleObj?.activityMilestoneMap || {};
    const ms = Array.isArray(scheduleObj?.milestones)
      ? scheduleObj.milestones
      : [];
    const latestTsByIndex = {};
    for (const [activityKey, mapped] of Object.entries(map)) {
      if (mapped === null || mapped === undefined || mapped === "") continue;
      let idx = null;
      if (typeof mapped === "number") idx = mapped;
      else if (/^\d+$/.test(String(mapped))) idx = Number(mapped);
      if (idx === null || idx < 0 || idx >= ms.length) continue;
      const act = (activitiesForProject || []).find(
        (a) => String(a.id) === String(activityKey)
      );
      if (!act) continue;
      const finishCandidate =
        act.finishDate ||
        act.endDate ||
        (act.schedule &&
          (act.schedule.actualFinishDate || act.schedule.plannedFinishDate)) ||
        null;
      if (!finishCandidate) continue;
      const ts = new Date(finishCandidate).getTime();
      if (isNaN(ts)) continue;
      if (latestTsByIndex[idx] === undefined || ts > latestTsByIndex[idx])
        latestTsByIndex[idx] = ts;
    }
    const mismatches = [];
    Object.entries(latestTsByIndex).forEach(([idxStr, ts]) => {
      const i = Number(idxStr);
      const expectedIso = toYmd(new Date(ts));
      const m = ms[i] || {};
      const providedRaw = m.plannedDate || m.endDate || m.date || "";
      const providedNorm = providedRaw ? toYmd(providedRaw) : "";
      // Only warn if user provided an EARLIER date than expected (expected = latest finish of mapped activities)
      if (providedNorm && providedNorm < expectedIso) {
        mismatches.push({
          index: i,
          name: m.name || m.title || `Milestone ${i + 1}`,
          expected: expectedIso,
          provided: providedNorm,
        });
      }
    });
    return mismatches;
  }

  async function performScheduleSave({ strategy = "normal" } = {}) {
    setScheduleError("");
    setScheduleSuccess("");
    setSavingSchedule(true);
    try {
      // Normalize milestones to plannedDate
      let working = { ...draftSchedule };
      if (strategy === "autoFixDates") {
        // Overwrite each mismatched milestone's plannedDate with expected date
        const mism = computeMilestoneDateMismatches(working);
        if (mism.length) {
          working = {
            ...working,
            milestones: (working.milestones || []).map((m, i) => {
              const found = mism.find((x) => x.index === i);
              return found ? { ...m, plannedDate: found.expected } : m;
            }),
          };
        }
      }
      const normalized = {
        ...working,
        milestones: (working?.milestones || []).map((m) => ({
          ...m,
          plannedDate: m.plannedDate || m.endDate || m.date || null,
        })),
      };
      const token = localStorage.getItem("token");
      const resp = await fetch(`${API_BASE}/projects/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        // Always include current coverimage so it isn't accidentally dropped if backend logic changes
        body: JSON.stringify({
          schedule: normalized,
          // send explicit null to clear cover; do not coalesce
          coverimage:
            project?.coverimage === undefined ? undefined : project?.coverimage,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.project) {
          // Merge to preserve any local fields not returned and ensure coverimage sticks
          setProject((prev) => ({ ...(prev || {}), ...data.project }));
        }
        // Persist per-activity date edits if any
        try {
          const updates = [];
          const dateMap = working.activityDateMap || {};
          const actById = Object.fromEntries(
            (activitiesForProject || []).map((a) => [String(a.id), a])
          );
          const token2 = localStorage.getItem("token");
          for (const [aid, vals] of Object.entries(dateMap)) {
            const a = actById[String(aid)];
            if (!a) continue;
            const curPS =
              a.schedule?.plannedStartDate || a.startDate || a.date || null;
            const curPF =
              a.schedule?.plannedFinishDate ||
              a.finishDate ||
              a.endDate ||
              null;
            const nextPS = vals?.plannedStartDate ?? null;
            const nextPF = vals?.plannedFinishDate ?? null;
            const samePS = (nextPS || "") === (toDateInputValue(curPS) || "");
            const samePF = (nextPF || "") === (toDateInputValue(curPF) || "");
            if (samePS && samePF) continue;
            updates.push(
              fetch(
                `${API_BASE}/activitys/${encodeURIComponent(aid)}/schedule`,
                {
                  method: "PUT",
                  headers: {
                    "Content-Type": "application/json",
                    ...(token2 ? { Authorization: `Bearer ${token2}` } : {}),
                  },
                  body: JSON.stringify({
                    plannedStartDate: nextPS || null,
                    plannedFinishDate: nextPF || null,
                  }),
                }
              )
                .then(async (r) => {
                  if (!r.ok) throw new Error(`act_update_${r.status}`);
                  const payload = await r.json().catch(() => ({}));
                  return { aid, payload };
                })
                .catch((e) => ({ aid, error: String(e) }))
            );
          }
          if (updates.length) {
            const results = await Promise.all(updates);
            // Update local activities state to reflect successful changes
            const okIds = new Set(
              results.filter((x) => !x.error).map((x) => String(x.aid))
            );
            if (okIds.size) {
              setActivitiesForProject((prev) => {
                return (prev || []).map((a) => {
                  if (!okIds.has(String(a.id))) return a;
                  const vals = dateMap[String(a.id)] || {};
                  const sched = { ...(a.schedule || {}) };
                  if (vals.plannedStartDate !== undefined)
                    sched.plannedStartDate = vals.plannedStartDate || null;
                  if (vals.plannedFinishDate !== undefined)
                    sched.plannedFinishDate = vals.plannedFinishDate || null;
                  return { ...a, schedule: sched };
                });
              });
              // Broadcast bulk updates so Activity pages can sync immediately
              try {
                const bulk = Array.from(okIds).map((aid) => ({
                  activityId: String(aid),
                  plannedStartDate:
                    (dateMap[String(aid)] || {}).plannedStartDate ?? null,
                  plannedFinishDate:
                    (dateMap[String(aid)] || {}).plannedFinishDate ?? null,
                }));
                publish(SYNC_KEYS.PROJECT_ACTIVITIES_SCHEDULE_BULK_UPDATED, {
                  projectId: String(id),
                  updates: bulk,
                });
              } catch (_) {}
            }
          }
        } catch (_) {
          // non-blocking
        }
        setScheduleSuccess("Schedule saved");
        setEditingSchedule(false);
        setMilestoneMismatches([]);
      } else {
        let msg = "Save failed";
        try {
          const err = await resp.json();
          if (err?.error === "planned_start_after_finish")
            msg = "Planned Start must be before Planned Finish";
          else if (err?.error === "actual_start_after_finish")
            msg = "Actual Start must be before Actual Finish";
          else if (err?.error === "planned_window_must_cover_activities")
            msg = "Planned dates must cover the entire span of all activities";
        } catch (_) {}
        setScheduleError(msg);
      }
    } catch (e) {
      console.error("save schedule failed", e);
      setScheduleError("Unexpected error while saving schedule");
    } finally {
      setSavingSchedule(false);
    }
  }

  async function handleSaveSchedule(strategy = "normal") {
    // Basic window validation
    const ps = draftSchedule?.plannedStartDate
      ? new Date(draftSchedule.plannedStartDate)
      : null;
    const pf = draftSchedule?.plannedFinishDate
      ? new Date(draftSchedule.plannedFinishDate)
      : null;
    if (ps && pf && ps.getTime() > pf.getTime()) {
      setScheduleError("Planned Start must be before Planned Finish");
      return;
    }
    if (ps && pf) {
      // Consider draft per-activity planned dates when validating planned window
      const dateMap = draftSchedule?.activityDateMap || {};
      const minActStart = (activitiesForProject || [])
        .map((a) => {
          const override = dateMap[String(a.id)]?.plannedStartDate || null;
          return override || a.startDate || a.date || a.createdAt || null;
        })
        .filter(Boolean)
        .map((d) => new Date(d).getTime());
      const maxActEnd = (activitiesForProject || [])
        .map((a) => {
          const override = dateMap[String(a.id)]?.plannedFinishDate || null;
          return (
            override ||
            a.finishDate ||
            a.endDate ||
            a.startDate ||
            a.date ||
            a.createdAt ||
            null
          );
        })
        .filter(Boolean)
        .map((d) => new Date(d).getTime());
      if (minActStart.length && maxActEnd.length) {
        const minS = Math.min(...minActStart);
        const maxE = Math.max(...maxActEnd);
        if (ps.getTime() > minS || pf.getTime() < maxE) {
          setScheduleError(t("plannedWindowMustCoverActivities"));
          return;
        }
      }
    }
    // Validate per-activity date rows (start <= finish) in draft map
    try {
      const map = draftSchedule?.activityDateMap || {};
      for (const [, vals] of Object.entries(map)) {
        const s = vals?.plannedStartDate || null;
        const f = vals?.plannedFinishDate || null;
        if (s && f) {
          const sd = new Date(s);
          const fd = new Date(f);
          if (
            sd.toString() !== "Invalid Date" &&
            fd.toString() !== "Invalid Date" &&
            sd.getTime() > fd.getTime()
          ) {
            setScheduleError(
              t("plannedStartMustBeBeforeFinish") ||
                "Planned Start must be before Planned Finish"
            );
            return;
          }
        }
      }
    } catch (_) {}
    // Only check mismatches for normal strategy
    if (strategy === "normal") {
      const mismatches = computeMilestoneDateMismatches(draftSchedule);
      if (mismatches.length) {
        setMilestoneMismatches(mismatches);
        setScheduleError(t("milestoneMismatchWarning"));
        return; // display UI choices
      }
    }
    await performScheduleSave({ strategy });
  }

  async function handleAlbumFilesChange(e) {
    // Accept: synthetic event {target:{files}}, FileList, Array<File>, or nested synthetic wrappers
    let source = e;
    // Unwrap nested { target: { files: { target: { files } } } } shapes caused by double wrapping
    const seen = new Set();
    while (
      source &&
      source.target &&
      source.target.files &&
      !seen.has(source.target.files) &&
      source.target.files.target
    ) {
      seen.add(source.target.files);
      source = source.target.files; // unwrap one layer
    }
    let files;
    if (source && source.target && source.target.files instanceof FileList) {
      files = Array.from(source.target.files);
    } else if (
      source &&
      source.target &&
      source.target.files &&
      source.target.files.length >= 0
    ) {
      // Maybe a FileList-like
      try {
        files = Array.from(source.target.files);
      } catch {
        files = [];
      }
    } else if (source instanceof FileList) files = Array.from(source);
    else if (Array.isArray(source)) files = source;
    else if (
      source &&
      typeof source.length === "number" &&
      source[0] instanceof File
    )
      files = Array.from(source);
    else files = [];
    if (!files.length) return; // staging only; no immediate upload
    const tempUrls = createTempObjectUrls(files);
    addedObjectUrlsRef.current.push(...tempUrls);
    const entries = files.map((file, i) => ({ file, previewUrl: tempUrls[i] }));
    setAddedImagesDraft((prev) => [...prev, ...entries]);
  }

  // Helper used in multiple places to normalize stored path vs blob previews
  function normalizeStoredPath(p) {
    if (!p) return p;
    if (p.startsWith("blob:")) return p;
    try {
      const u = new URL(p, window.location.origin);
      return u.pathname;
    } catch (_) {
      return p.startsWith("/") ? p : `/${p}`;
    }
  }

  function autoFixMilestoneDates() {
    // Adjust draftSchedule milestone planned dates to expected values based on activities finish dates
    if (!draftSchedule) return;
    const mismatches = computeMilestoneDateMismatches(draftSchedule);
    if (!mismatches.length) return;
    const fixed = {
      ...draftSchedule,
      milestones: (draftSchedule.milestones || []).map((m, i) => {
        const found = mismatches.find((mm) => mm.index === i);
        return found ? { ...m, plannedDate: found.expected } : m;
      }),
    };
    setDraftSchedule(fixed);
    setMilestoneMismatches([]);
    setScheduleError("");
  }

  if (loading) return <p>{t("loadingProject")}</p>;

  // Small helper component to show schedule feedback and mismatch resolution actions
  function ScheduleFeedbackPanel() {
    if (!editingSchedule) return null;
    const hasMismatches = milestoneMismatches && milestoneMismatches.length > 0;
    return (
      <div className={styles.scheduleFeedbackRoot}>
        {scheduleError && (
          <div className={styles.scheduleError}>{scheduleError}</div>
        )}
        {scheduleSuccess && (
          <div className={styles.scheduleSuccess}>{scheduleSuccess}</div>
        )}
        {hasMismatches && (
          <div className={styles.mismatchPanel}>
            <strong className={styles.mismatchTitle}>
              {t("risksAssumptions")}
            </strong>
            <div className={styles.mismatchButtons}>
              <button
                type="button"
                className={styles.smallPrimaryBtn}
                disabled={savingSchedule}
                onClick={() => autoFixMilestoneDates()}
              >
                {savingSchedule ? t("fixingEllipsis") : t("autoFix")}
              </button>

              <button
                type="button"
                className={styles.smallDangerBtn}
                disabled={savingSchedule}
                onClick={() => {
                  setMilestoneMismatches([]);
                  setScheduleError("");
                }}
              >
                {t("cancel")}
              </button>
            </div>
            {/* explanatory text intentionally removed for localization brevity */}
          </div>
        )}
      </div>
    );
  }

  if (!project) return <p>{t("projectNotFound")}</p>;
  if (userLoading) return <p>{t("loadingUser")}</p>;

  // Render
  return (
    <div className={styles.projectDetailsLayout}>
      {/* Left Sidebar (resizable) */}
      <div
        className={styles.sidebarLeft}
        // style={{ width: sidebarLeftWidth, flex: "0 0 auto" }}
      >
        {/* Project Team (non-client stakeholders) */}
        <div className={styles.sidebarCard}>
          <h3>{t("projectTeam")}</h3>
          <table className={styles.stakeholdersTable}>
            <thead>
              <tr>
                <th>#</th>
                <th>{t("name")}</th>
                <th>{t("role")}</th>
                {canEditProject && (
                  <th className={styles.actionsCol}>
                    {t("actions") || "Actions"}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {(() => {
                const teamSet = new Set(
                  TEAM_ROLES.filter(
                    (x) => x.value !== "System" && x.value !== "__OTHER__"
                  ).map((r) => r.value.toLowerCase())
                );
                const team = (stakeholders || []).filter((s) => {
                  const r = String(s.role || "").toLowerCase();
                  // Always include Project Owner in team
                  if (r === "project owner") return true;
                  // Do not include legacy custom in Team; keep only explicit team
                  if (s.category === "team") return true;
                  if (s.category === "stakeholder" || s.category === "custom")
                    return false;
                  // For legacy rows with no category: include only known team roles
                  return teamSet.has(r);
                });
                if (team.length === 0)
                  return (
                    <tr>
                      <td
                        colSpan={canEditProject ? 4 : 3}
                        style={{ opacity: 0.7 }}
                      >
                        â€”
                      </td>
                    </tr>
                  );
                return team.map((s, idx) => {
                  const rowId = s.id || s.assignment?.id || s.userId || s.email;
                  const isEditingRow = editingRoleId === rowId;
                  const isOwner =
                    String(s.role || "").toLowerCase() === "project owner";
                  return (
                    <tr key={rowId || `pt-${idx}`}>
                      <td>{idx + 1}</td>
                      <td>
                        {isEditingRow ? (
                          <div className={styles.addRowFieldGroup}>
                            <UserInput
                              initialUsername={memberNameDraft}
                              onValueChange={(v) => setMemberNameDraft(v)}
                              onUserReady={(u) => setTeamEditSelectedUser(u)}
                              inputName={`no-autofill-team-edit-${s.id}`}
                              placeholder={t("name") || "Name"}
                              preferNameOnly={true}
                              matchByNameOnly={true}
                            />
                          </div>
                        ) : (
                          renderStakeholderNameCell(s)
                        )}
                      </td>
                      <td>
                        {isEditingRow ? (
                          <div
                            className={styles.flexRowGap6}
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            <select
                              value={roleDraft}
                              onChange={(e) => setRoleDraft(e.target.value)}
                              disabled={isOwner}
                              style={
                                isOwner
                                  ? {
                                      pointerEvents: "none",
                                      opacity: 0.6,
                                      cursor: "not-allowed",
                                    }
                                  : {}
                              }
                            >
                              <option value="">{t("role")}</option>
                              {TEAM_ROLES.filter((r) => r.value !== "System").map((r) => (
                                <option
                                  key={`team-${r.value}`}
                                  value={r.value}
                                  disabled={
                                    (r.value === "Project Owner" && ownerTaken)
                                  }
                                >
                                  {r.label}
                                </option>
                              ))}
                            </select>
                            {roleDraft === "__OTHER__" && (
                              <input
                                type="text"
                                placeholder={
                                  t("customRolePlaceholder") || "Custom role..."
                                }
                                value={roleTextDraft}
                                onChange={(e) =>
                                  setRoleTextDraft(e.target.value)
                                }
                                disabled={isOwner}
                                style={
                                  isOwner
                                    ? {
                                        pointerEvents: "none",
                                        opacity: 0.6,
                                        cursor: "not-allowed",
                                      }
                                    : {}
                                }
                              />
                            )}
                          </div>
                        ) : (
                          <span
                            style={{
                              pointerEvents: "none",
                              userSelect: "none",
                              cursor: "default",
                              opacity:
                                isOwner &&
                                !canEditOwnerUser(
                                  s,
                                  currentUser,
                                  allUsers,
                                  isAdmin
                                )
                                  ? 0.6
                                  : 1,
                            }}
                          >
                            {t(s.role) || s.role}
                          </span>
                        )}
                      </td>
                      {canEditProject && (
                        <td className={styles.actionsCol}>
                          {isEditingRow ? (
                            <div>
                              <button
                                type="button"
                                onClick={() => saveEditRole(s)}
                                disabled={
                                  isOwner
                                    ? false
                                    : !roleDraft ||
                                      (roleDraft === "__OTHER__" &&
                                        !roleTextDraft.trim())
                                }
                                className={`${styles.success} ${styles.iconBtn}`}
                                title={t("save")}
                              >
                                {t("save")}
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditRole}
                                className={`${styles.secondary} ${styles.iconBtn}`}
                                title={t("cancel")}
                              >
                                {t("cancel")}
                              </button>
                            </div>
                          ) : (
                            <div className={styles.actionsInlineDiv}>
                              {(!isOwner ||
                                canEditOwnerUser(
                                  s,
                                  currentUser,
                                  allUsers,
                                  isAdmin
                                )) && (
                                <button
                                  type="button"
                                  onClick={() => startEditRole(s)}
                                  className={`${styles.primary} ${styles.iconBtn}`}
                                  title={t("edit")}
                                  aria-label={t("edit")}
                                >
                                  <EditIcon fontSize="small" />
                                </button>
                              )}
                              {!isOwner && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteStakeholder(s)}
                                  className={`${styles.iconBtn} ${styles.danger}`}
                                  title={t("delete")}
                                  aria-label={t("delete")}
                                  disabled={deletingId === s.id}
                                >
                                  <DeleteIcon
                                    fontSize="small"
                                    sx={{ color: "error.main" }}
                                  />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                });
              })()}
              {canEditProject && (
                <tr key="team-add-row">
                  <td>
                    {(stakeholders || []).filter(
                      (s) =>
                        s.category === "team" ||
                        String(s.role || "").toLowerCase() === "project owner"
                    ).length + 1}
                  </td>
                  <td>
                    <div className={styles.addRowFieldGroup}>
                      <UserInput
                        ref={teamNameInputRef}
                        onValueChange={(v) => setNewTeamName(v)}
                        onUserReady={(u) => setNewTeamSelectedUser(u)}
                        inputName="no-autofill-team"
                        placeholder={t("name") || "Name"}
                        preferNameOnly={true}
                        matchByNameOnly={true}
                      />
                    </div>
                  </td>
                  <td>
                    <div className={styles.inputWithButtonRow}>
                      <div className={styles.selectWithCustomColumn}>
                        <select
                          value={newTeamRole}
                          onChange={(e) => setNewTeamRole(e.target.value)}
                        >
                          <option value="">{t("role")}</option>
                          {TEAM_ROLES.filter((r) => r.value !== "System").map((r) => (
                            <option
                              key={r.value}
                              value={r.value}
                              disabled={
                                (r.value === "Project Owner" && ownerTaken)
                              }
                            >
                              {r.label}
                            </option>
                          ))}
                        </select>
                        {newTeamRole === "__OTHER__" && (
                          <input
                            type="text"
                            placeholder={
                              t("customRolePlaceholder") || "Custom role..."
                            }
                            value={newTeamRoleOther}
                            onChange={(e) =>
                              setNewTeamRoleOther(e.target.value)
                            }
                          />
                        )}
                      </div>
                    </div>
                  </td>
                  {canEditProject && (
                    <td className={styles.actionsCol}>
                      <button
                        type="button"
                        onClick={handleAddTeamMember}
                        disabled={
                          savingTeam ||
                          !newTeamName ||
                          !newTeamRole ||
                          (newTeamRole === "__OTHER__" &&
                            !newTeamRoleOther.trim())
                        }
                        className={`${styles.success} ${styles.iconBtn}`}
                        title={t("addTeamMember")}
                      >
                        {savingTeam ? "..." : "+"}
                      </button>
                    </td>
                  )}
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.sidebarCard}>
          <h3>{t("stakeholders")}</h3>
          <table className={styles.stakeholdersTable}>
            <thead>
              <tr>
                <th>#</th>
                <th>{t("name")}</th>
                <th>{t("role")}</th>
                {canEditProject && (
                  <th className={styles.actionsCol}>
                    {t("actions") || "Actions"}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {(() => {
                const stakeSet = new Set(
                  STAKEHOLDER_ROLES.filter((x) => x.value !== "__OTHER__").map(
                    (r) => r.value.toLowerCase()
                  )
                );
                const visible = (stakeholders || []).filter((s) => {
                  const r = String(s.role || "").toLowerCase();
                  // Build teamSet to disambiguate unknown roles
                  const teamSetLocal = new Set(
                    TEAM_ROLES.filter(
                      (x) => x.value !== "System" && x.value !== "__OTHER__"
                    ).map((rr) => rr.value.toLowerCase())
                  );
                  // Show legacy custom entries here as well
                  if (s.category === "stakeholder" || s.category === "custom")
                    return true;
                  if (s.category === "team") return false;
                  // For legacy rows with no category: prefer Stakeholders by default.
                  if (stakeSet.has(r)) return true;
                  if (!teamSetLocal.has(r) && r !== "client") return true;
                  return false;
                });

                const rows = [];
                if (visible.length === 0) {
                  rows.push(
                    <tr key="stakeholders-empty">
                      <td
                        colSpan={canEditProject ? 4 : 3}
                        style={{ opacity: 0.7 }}
                      >
                        â€”
                      </td>
                    </tr>
                  );
                } else {
                  visible.forEach((s, idx) => {
                    const isEditingRow = editingRoleId === s.id;
                    const isOwner =
                      String(s.role || "").toLowerCase() === "project owner";
                    rows.push(
                      <tr key={s.id || idx}>
                        <td>{idx + 1}</td>
                        <td>
                          {isEditingRow ? (
                            <div className={styles.addRowFieldGroup}>
                              <UserInput
                                initialUsername={memberNameDraft}
                                onValueChange={(v) => setMemberNameDraft(v)}
                                onUserReady={(u) => setTeamEditSelectedUser(u)}
                                inputName={`stakeEdit-${s.id}`}
                                placeholder={t("name") || "Name"}
                                preferNameOnly={true}
                                matchByNameOnly={true}
                              />
                            </div>
                          ) : (
                            renderStakeholderNameCell(s)
                          )}
                        </td>
                        <td>
                          {isEditingRow ? (
                            <div
                              className={styles.flexRowGap6}
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: 6,
                              }}
                            >
                              <select
                                value={roleDraft}
                                onChange={(e) => setRoleDraft(e.target.value)}
                                disabled={
                                  String(s.role || "").toLowerCase() ===
                                  "project owner"
                                }
                              >
                                <option value="">{t("role")}</option>
                                {ALL_ROLES.filter(
                                  (x) => x.value !== "__OTHER__"
                                ).map((r) => (
                                  <option
                                    key={`all-${r.value}`}
                                    value={r.value}
                                    disabled={
                                      r.value === "System" ||
                                      (r.value === "Project Owner" &&
                                        ownerTaken &&
                                        !isOwner)
                                    }
                                  >
                                    {r.label}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={roleTextDraft}
                                placeholder={
                                  t("customRolePlaceholder") || "Custom role..."
                                }
                                onChange={(e) =>
                                  setRoleTextDraft(e.target.value)
                                }
                                disabled={
                                  String(s.role || "").toLowerCase() ===
                                  "project owner"
                                }
                              />
                            </div>
                          ) : (
                            <>{(s.role && t(s.role)) || s.role || "-"}</>
                          )}
                        </td>
                        {canEditProject && (
                          <td className={styles.actionsCol}>
                            {isEditingRow ? (
                              <div>
                                <button
                                  type="button"
                                  className={`${styles.iconBtn} ${styles.success}`}
                                  title={t("save")}
                                  aria-label={t("save")}
                                  disabled={
                                    savingRoleId === s.id ||
                                    // No actual changes in role or name
                                    (String(memberNameDraft || "").trim() ===
                                      String(s.name || "") &&
                                      ((roleDraft || "").trim() === "" ||
                                        (roleDraft || "").trim() ===
                                          (s.role || "")) &&
                                      ((roleTextDraft || "").trim() === "" ||
                                        (roleTextDraft || "").trim() ===
                                          (s.role || "")))
                                  }
                                  onClick={() => saveEditRole(s)}
                                >
                                  <SaveIcon fontSize="small" />
                                </button>
                                <button
                                  type="button"
                                  className={`${styles.iconBtn} ${styles.danger}`}
                                  title={t("cancel")}
                                  aria-label={t("cancel")}
                                  disabled={savingRoleId === s.id}
                                  onClick={cancelEditRole}
                                >
                                  <CloseIcon fontSize="small" />
                                </button>
                              </div>
                            ) : (
                              <div>
                                {(!isOwnerRow(s) ||
                                  canEditOwnerUser(
                                    s,
                                    currentUser,
                                    allUsers,
                                    isAdmin
                                  )) && (
                                  <button
                                    type="button"
                                    className={styles.iconBtn}
                                    title={t("edit")}
                                    aria-label={t("edit")}
                                    onClick={() => startEditRole(s)}
                                  >
                                    <EditIcon fontSize="small" />
                                  </button>
                                )}
                                {!isOwnerRow(s) && (
                                  <button
                                    type="button"
                                    className={`${styles.iconBtn} ${styles.danger}`}
                                    title={t("delete")}
                                    aria-label={t("delete")}
                                    disabled={deletingId === s.id}
                                    onClick={() => handleDeleteStakeholder(s)}
                                  >
                                    <DeleteIcon
                                      fontSize="small"
                                      sx={{ color: "error.main" }}
                                    />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  });
                }

                if (canEditProject) {
                  rows.push(
                    <tr key="stakeholders-add-row">
                      <td>{visible.length + 1}</td>
                      <td>
                        <div className={styles.addRowFieldGroup}>
                          <UserInput
                            onValueChange={(v) => setNewStakeholderName(v)}
                            onUserReady={(u) =>
                              setNewStakeholderSelectedUser(u)
                            }
                            inputName="no-autofill-stakeholder"
                            placeholder={t("name") || "Name"}
                            preferNameOnly={true}
                            matchByNameOnly={true}
                          />
                          {/* helper hint removed per request */}
                        </div>
                      </td>
                      <td>
                        <div className={styles.inputWithButtonRow}>
                          <div className={styles.selectWithCustomColumn}>
                            <select
                              value={newStakeholderRole}
                              onChange={(e) =>
                                setNewStakeholderRole(e.target.value)
                              }
                              onKeyDown={(e) => {
                                const canSubmit =
                                  !!newStakeholderName &&
                                  !!newStakeholderRole &&
                                  !(
                                    newStakeholderRole === "__OTHER__" &&
                                    !newStakeholderRoleOther.trim()
                                  );
                                if (e.key === "Enter" && canSubmit) {
                                  e.preventDefault();
                                  handleAddStakeholder();
                                }
                              }}
                              aria-label={t("role") || "Role"}
                            >
                              <option value="">{t("role")}</option>
                              {STAKEHOLDER_ROLES.map((r) => (
                                <option key={r.value} value={r.value}>
                                  {r.label}
                                </option>
                              ))}
                            </select>
                            {newStakeholderRole === "__OTHER__" && (
                              <input
                                type="text"
                                placeholder={
                                  t("customRolePlaceholder") || "Custom role..."
                                }
                                value={newStakeholderRoleOther}
                                onChange={(e) =>
                                  setNewStakeholderRoleOther(e.target.value)
                                }
                                onKeyDown={(e) => {
                                  const canSubmit =
                                    !!newStakeholderName &&
                                    !!newStakeholderRole &&
                                    !!newStakeholderRoleOther.trim();
                                  if (e.key === "Enter" && canSubmit) {
                                    e.preventDefault();
                                    handleAddStakeholder();
                                  }
                                }}
                                aria-label={t("customRole") || "Custom role"}
                              />
                            )}
                          </div>
                        </div>
                      </td>
                      {canEditProject && (
                        <td className={styles.actionsCol}>
                          <button
                            type="button"
                            onClick={handleAddStakeholder}
                            disabled={
                              savingStakeholders ||
                              !newStakeholderName ||
                              !newStakeholderRole ||
                              (newStakeholderRole === "__OTHER__" &&
                                !newStakeholderRoleOther.trim())
                            }
                            className={`${styles.success} ${styles.iconBtn}`}
                            title={t("addStakeholder")}
                            aria-label={t("addStakeholder")}
                          >
                            {savingStakeholders
                              ? t("savingEllipsis") || "..."
                              : "+"}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                }

                return rows;
              })()}
            </tbody>
          </table>
        </div>

        {/* OLD Project Team moved to top - REMOVE THIS SECTION */}
        {/* <div className={styles.sidebarCard}>
          <h3>{t("projectTeam")}</h3>
          <table className={styles.stakeholdersTable}>
            <thead>
              <tr>
                <th>#</th>
                <th>{t("name")}</th>
                <th>{t("role")}</th>
                {canEditProject && (
                  <th className={styles.actionsCol}>
                    {t("actions") || "Actions"}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {(() => {
                const teamSet = new Set(
                  TEAM_ROLES.filter(
                    (x) => x.value !== "System" && x.value !== "__OTHER__"
                  ).map((r) => r.value.toLowerCase())
                );
                const team = (stakeholders || []).filter((s) => {
                  const r = String(s.role || "").toLowerCase();
                  // Always include Project Owner in team
                  if (r === "project owner") return true;
                  // Do not include legacy custom in Team; keep only explicit team
                  if (s.category === "team") return true;
                  if (s.category === "stakeholder" || s.category === "custom")
                    return false;
                  // For legacy rows with no category: include only known team roles
                  return teamSet.has(r);
                });
                if (team.length === 0)
                  return (
                    <tr>
                      <td
                        colSpan={canEditProject ? 4 : 3}
                        style={{ opacity: 0.7 }}
                      >
                        â€”
                      </td>
                    </tr>
                  );
                return team.map((s, idx) => {
                  const isEditingRow = editingRoleId === s.id;
                  const isOwner =
                    String(s.role || "").toLowerCase() === "project owner";
                  return (
                    <tr key={(s && s.id) || `pt-${idx}`}>
                      <td>{idx + 1}</td>
                      <td>
                        {isEditingRow ? (
                          <div className={styles.addRowFieldGroup}>
                            <UserInput
                              initialUsername={memberNameDraft}
                              onValueChange={(v) => setMemberNameDraft(v)}
                              onUserReady={(u) => setTeamEditSelectedUser(u)}
                              inputName={`no-autofill-team-edit-${s.id}`}
                              placeholder={t("name") || "Name"}
                              preferNameOnly={true}
                              matchByNameOnly={true}
                            />
                          </div>
                        ) : (
                          renderStakeholderNameCell(s)
                        )}
                      </td>
                      <td>
                        {isEditingRow ? (
                          <div
                            className={styles.flexRowGap6}
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 6,
                            }}
                          >
                            <select
                              value={roleDraft}
                              onChange={(e) => setRoleDraft(e.target.value)}
                              disabled={
                                String(s.role || "").toLowerCase() ===
                                "project owner"
                              }
                            >
                              <option value="">{t("role")}</option>
                              {TEAM_ROLES.filter(
                                (x) => x.value !== "__OTHER__"
                              ).map((r) => (
                                <option
                                  key={`team-${r.value}`}
                                  value={r.value}
                                  disabled={
                                    r.value === "System" ||
                                    (r.value === "Project Owner" &&
                                      ownerTaken &&
                                      !isOwner)
                                  }
                                >
                                  {r.label}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={roleTextDraft}
                              placeholder={
                                t("customRolePlaceholder") || "Custom role..."
                              }
                              onChange={(e) => setRoleTextDraft(e.target.value)}
                              disabled={
                                String(s.role || "").toLowerCase() ===
                                "project owner"
                              }
                            />
                          </div>
                        ) : (
                          <>{s.role || "-"}</>
                        )}
                      </td>
                      {canEditProject && (
                        <td className={styles.actionsCol}>
                          {isEditingRow ? (
                            <div>
                              <button
                                type="button"
                                className={`${styles.iconBtn} ${styles.success}`}
                                title={t("save")}
                                aria-label={t("save")}
                                disabled={
                                  savingRoleId === s.id ||
                                  (String(memberNameDraft || "").trim() ===
                                    String(s.name || "") &&
                                    ((roleDraft || "").trim() === "" ||
                                      (roleDraft || "").trim() ===
                                        (s.role || "")) &&
                                    ((roleTextDraft || "").trim() === "" ||
                                      (roleTextDraft || "").trim() ===
                                        (s.role || "")))
                                }
                                onClick={() => saveEditRole(s)}
                              >
                                {t("save")}
                              </button>
                              <button
                                type="button"
                                className={`${styles.iconBtn} ${styles.danger}`}
                                title={t("cancel")}
                                aria-label={t("cancel")}
                                disabled={savingRoleId === s.id}
                                onClick={cancelEditRole}
                              >
                                {t("cancel")}
                              </button>
                            </div>
                          ) : (
                            <div>
                              {(!isOwnerRow(s) ||
                                canEditOwnerUser(
                                  s,
                                  currentUser,
                                  allUsers,
                                  isAdmin
                                )) && (
                                <button
                                  type="button"
                                  className={styles.iconBtn}
                                  title={t("edit")}
                                  aria-label={t("edit")}
                                  onClick={() => startEditRole(s)}
                                >
                                  {t("edit")}
                                </button>
                              )}
                              {!isOwnerRow(s) && (
                                <button
                                  type="button"
                                  className={`${styles.iconBtn} ${styles.danger}`}
                                  title={t("delete")}
                                  aria-label={t("delete")}
                                  disabled={deletingId === s.id}
                                  onClick={() => handleDeleteStakeholder(s)}
                                >
                                  <DeleteIcon fontSize="small" sx={{ color: 'error.main' }} />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                });
              })()}
              {canEditProject && (
                <tr>
                  <td>
                    {(() => {
                      const teamSet = new Set(
                        TEAM_ROLES.filter(
                          (x) => x.value !== "System" && x.value !== "__OTHER__"
                        ).map((r) => r.value.toLowerCase())
                      );
                      const teamCount = (stakeholders || []).filter((s) => {
                        const r = String(s.role || "").toLowerCase();
                        if (s.category === "team") return true;
                        if (
                          s.category === "stakeholder" ||
                          s.category === "custom"
                        )
                          return false;
                        return teamSet.has(r);
                      }).length;
                      return teamCount + 1;
                    })()}
                  </td>
                  <td>
                    <div className={styles.addRowFieldGroup}>
                      <UserInput
                        onValueChange={(v) => setNewTeamName(v)}
                        onUserReady={(u) => setNewTeamSelectedUser(u)}
                        inputName="no-autofill-team"
                        placeholder={t("name") || "Name"}
                        preferNameOnly={true}
                        matchByNameOnly={true}
                      />
                    </div>
                  </td>
                  <td>
                    <div className={styles.inputWithButtonRow}>
                      <div className={styles.selectWithCustomColumn}>
                        <select
                          value={newTeamRole}
                          onChange={(e) => setNewTeamRole(e.target.value)}
                        >
                          <option value="">{t("role")}</option>
                          {TEAM_ROLES.map((r) => (
                            <option
                              key={r.value}
                              value={r.value}
                              disabled={
                                r.value === "System" ||
                                (r.value === "Project Owner" && ownerTaken)
                              }
                            >
                              {r.label}
                            </option>
                          ))}
                        </select>
                        {newTeamRole === "__OTHER__" && (
                          <input
                            type="text"
                            placeholder={
                              t("customRolePlaceholder") || "Custom role..."
                            }
                            value={newTeamRoleOther}
                            onChange={(e) =>
                              setNewTeamRoleOther(e.target.value)
                            }
                          />
                        )}
                      </div>
                    </div>
                  </td>
                  {canEditProject && (
                    <td className={styles.actionsCol}>
                      <button
                        type="button"
                        onClick={handleAddTeamMember}
                        disabled={
                          savingTeam ||
                          !newTeamName ||
                          !newTeamRole ||
                          (newTeamRole === "__OTHER__" &&
                            !newTeamRoleOther.trim())
                        }
                        className={`${styles.success} ${styles.iconBtn}`}
                        title={t("addTeamMember")}
                      >
                        {savingTeam ? "..." : "+"}
                      </button>
                    </td>
                  )}
                </tr>
              )}
            </tbody>
          </table>
        </div> */}

        <div className={styles.sidebarCard}>
          <h3>{t("activities")}</h3>
          <table className={styles.stakeholdersTable}>
            <thead>
              <tr>
                <th>#</th>
                <th>{t("activity")}</th>
                {/* UI label rename: Client -> Coordinator (data field remains 'client') */}
                <th>{t("coordinator")}</th>
                {canEditProject && (
                  <th className={styles.actionsCol}>
                    {t("actions") || "Actions"}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {activitiesForProject.length === 0 && (
                <tr>
                  <td colSpan={canEditProject ? 4 : 3} style={{ opacity: 0.7 }}>
                    {t("noActivitiesYet")}
                  </td>
                </tr>
              )}
              {activitiesForProject.map((a, idx) => {
                const isEditingRow = editingActivityId === a.id;
                return (
                  <tr key={a.id || idx}>
                    <td>{idx + 1}</td>
                    <td>
                      {isEditingRow ? (
                        <input
                          type="text"
                          value={activityNameDraft}
                          onChange={(e) => setActivityNameDraft(e.target.value)}
                          aria-label={t("activityName")}
                        />
                      ) : a.id ? (
                        <Link to={`/activitys/${a.id}`}>
                          {a.activityname || "-"}
                        </Link>
                      ) : (
                        a.activityname || "-"
                      )}
                    </td>
                    <td>
                      {isEditingRow ? (
                        <input
                          type="text"
                          value={activityClientDraft}
                          onChange={(e) =>
                            setActivityClientDraft(e.target.value)
                          }
                          placeholder={t("username") || "Username"}
                          aria-label={t("coordinator")}
                        />
                      ) : (
                        renderActivityClientCell(a)
                      )}
                    </td>
                    {canEditProject && (
                      <td className={styles.actionsCol}>
                        {isEditingRow ? (
                          <div>
                            <button
                              type="button"
                              className={`${styles.iconBtn} ${styles.success}`}
                              title={t("save")}
                              aria-label={t("save")}
                              disabled={
                                savingActivityId === a.id ||
                                !(activityNameDraft && activityClientDraft)
                              }
                              onClick={() => saveEditActivity(a)}
                            >
                              <SaveIcon fontSize="small" />
                            </button>
                            <button
                              type="button"
                              className={`${styles.iconBtn} ${styles.danger}`}
                              title={t("cancel")}
                              aria-label={t("cancel")}
                              disabled={savingActivityId === a.id}
                              onClick={cancelEditActivity}
                            >
                              <CloseIcon fontSize="small" />
                            </button>
                          </div>
                        ) : (
                          <div>
                            <button
                              type="button"
                              className={styles.iconBtn}
                              title={t("edit")}
                              aria-label={t("edit")}
                              onClick={() => startEditActivity(a)}
                            >
                              <EditIcon fontSize="small" />
                            </button>
                            {currentUser &&
                              String(currentUser.role || "").toLowerCase() ===
                                "admin" && (
                                <button
                                  type="button"
                                  className={`${styles.iconBtn} ${styles.danger}`}
                                  title={t("delete")}
                                  aria-label={t("delete")}
                                  disabled={deletingActivityId === a.id}
                                  onClick={() => handleDeleteActivity(a)}
                                >
                                  <DeleteIcon
                                    fontSize="small"
                                    sx={{ color: "error.main" }}
                                  />
                                </button>
                              )}
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
              {canEditProject && (
                <tr>
                  <td>{activitiesForProject.length + 1}</td>
                  <td>
                    <input
                      type="text"
                      placeholder={t("activityName")}
                      value={newActivityName}
                      onChange={(e) => setNewActivityName(e.target.value)}
                    />
                  </td>
                  <td colSpan={canEditProject ? 2 : 1}>
                    <div className={styles.inputWithButtonRow}>
                      <div
                        className={styles.addRowFieldGroup}
                        style={{ width: "100%" }}
                      >
                        <UserInput
                          onValueChange={(v) => setNewActivityClient(v)}
                          onUserReady={(u) => setNewActivitySelectedUser(u)}
                          inputName="no-autofill-activity"
                          placeholder={t("name") || "Name"}
                          preferNameOnly={true}
                          matchByNameOnly={true}
                        />
                      </div>
                      <button
                        type="button"
                        className={`${styles.success} ${styles.iconBtn}`}
                        onClick={handleAddActivityInline}
                        disabled={
                          addingActivity ||
                          !newActivityName ||
                          !newActivityClient
                        }
                        title={t("addActivity")}
                      >
                        {addingActivity ? "..." : "+"}
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <DocumentsTable
          title={t("documents")}
          documents={(() => {
            const legacyDocs = (project?.imageAlbum || [])
              .filter((file) => !isImageFile(file))
              .map((file) =>
                typeof file === "object" && file !== null
                  ? {
                      file: file.file || "",
                      title: file.title,
                      source: "album",
                    }
                  : { file, title: undefined, source: "album" }
              );
            const docs = (project?.documents || []).map((d) =>
              typeof d === "object" && d !== null
                ? { file: d.file || "", title: d.title, source: "docs" }
                : { file: d, title: undefined, source: "docs" }
            );
            return [...docs, ...legacyDocs];
          })()}
          onDelete={(filePath) => {
            try {
              const url = new URL(filePath, window.location.origin);
              const normalized = url.pathname;
              const hasInDocs = (project?.documents || []).some((d) => {
                const p = typeof d === "object" && d !== null ? d.file : d;
                return p === filePath || p === normalized;
              });
              if (hasInDocs) return handleDeleteDocument(filePath);
              return handleDeleteImage(filePath);
            } catch (_) {
              const hasInDocs = (project?.documents || []).some((d) => {
                const p = typeof d === "object" && d !== null ? d.file : d;
                return p === filePath;
              });
              if (hasInDocs) return handleDeleteDocument(filePath);
              return handleDeleteImage(filePath);
            }
          }}
          onUpload={(files, title, inputRef, options) =>
            handleProjectDocsUpload(files, title, inputRef, options)
          }
          newDocTitle={newDocTitle}
          setNewDocTitle={setNewDocTitle}
          classNames={{
            container: styles.sidebarCard,
            table: styles.stakeholdersTable,
            deleteButton: `${styles.iconBtn} ${styles.danger}`,
            addButton: `${styles.iconBtn} ${styles.success}`,
          }}
          showAddRow={true}
          showDelete={!!canEditProject}
          canDownload={!!canEditProject}
          currentUser={currentUser}
          isAdmin={isAdmin}
          isOwner={isProjectOwner}
          projectViewers={project?.acl?.view || []}
          UserInputComponent={UserInput}
        />
      </div>
      {/* Removed standalone Project Domain selector card (relocated to header) */}
      {/* Resize handle between left and main */}

      {/* Main content */}
      <div className={styles.main}>
        <div className={styles.mainHeader}>
          <div className={styles.headerLabels}>
            <span className={styles.headerLabel}>{t("project")}</span>
          </div>
          <div
            className={styles.sectionHeader}
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <div
              className={styles.flexGap12}
              style={{ display: "flex", alignItems: "center" }}
            >
              <h1 id="projectName">
                {isEditing ? (
                  <input
                    type="text"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    className={styles.projectNameInput}
                    placeholder={t("projectNamePlaceholder")}
                    dir={getLocale() === "fa" ? "rtl" : "ltr"}
                    aria-label={t("projectName")}
                  />
                ) : (
                  project.projectname
                )}
              </h1>
            </div>
            {/* Domain field cluster */}
            <div className={styles.domainCluster}>
              <span className={styles.domainLabel}>{t("projectDomain")}:</span>
              {isEditing ? (
                <>
                  <select
                    value={(() => {
                      const current = project?.projectDomain || "";
                      if (!current) return "";
                      return isPredefinedDomain(current) ? current : "other";
                    })()}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val !== "other") {
                        handleDomainChange(val);
                      } else {
                        // Mark as custom domain and open custom input
                        handleDomainChange("__OTHER__");
                        if (
                          project?.projectDomain &&
                          !isPredefinedDomain(project.projectDomain)
                        ) {
                          setDomainOtherText(project.projectDomain);
                        } else {
                          setDomainOtherText("");
                        }
                      }
                    }}
                    disabled={savingDomain}
                    className={styles.domainSelect}
                    title="Project domain"
                  >
                    <option value="">{t("selectDomainPlaceholder")}</option>
                    {projectDomains.map((grp) => (
                      <optgroup
                        key={grp.group}
                        label={getTranslatedGroupLabel(grp.group, getLocale())}
                      >
                        {grp.options.map((opt) => (
                          <option value={opt.value} key={opt.value}>
                            {getTranslatedDomainLabel(opt.value, getLocale())}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                    <option value="other">{t("otherCustom")}</option>
                  </select>
                  {(() => {
                    const current = project?.projectDomain || "";
                    const selectValue = isPredefinedDomain(current)
                      ? current
                      : "other";
                    if (selectValue === "other" && isEditing) {
                      return (
                        <div className={styles.domainCustomInputWrapper}>
                          <input
                            type="text"
                            placeholder={t("customDomainPlaceholder")}
                            value={domainOtherText}
                            onChange={(e) => setDomainOtherText(e.target.value)}
                            className={styles.domainCustomInput}
                          />
                          {savingDomain && (
                            <span className={styles.domainSaving}>
                              {t("savingEllipsis")}
                            </span>
                          )}
                        </div>
                      );
                    }
                    return null;
                  })()}
                </>
              ) : (
                <span className={styles.domainBadge} title={t("projectDomain")}>
                  {(() => {
                    const current = project?.projectDomain || "";
                    if (isPredefinedDomain(current)) {
                      return getTranslatedDomainLabel(current, getLocale());
                    }
                    return current || "—";
                  })()}
                </span>
              )}
              {!isEditing && canEditProject && (
                <button
                  onClick={() => {
                    setIsEditing(true);
                    setNewProjectName(project.projectname);
                  }}
                  className={`${styles.smallPrimaryBtn} ${styles.ml4}`}
                >
                  {t("edit")}
                </button>
              )}
            </div>
          </div>
          <div className="images_div">
            <div id="mapContainer">
              <div id="map" />
              <CoverImage
                src={project.coverimage || ""}
                alt={t("projectCover")}
                editable={isEditing && canEditProject}
                loading={coverUploading}
                ratio="16/9"
                fit="contain"
                cacheBust
                previewSrc={
                  coverDraft?.mode === "file"
                    ? coverDraft.previewUrl
                    : undefined
                }
                placeholder={t("noCoverImage")}
                onUpload={
                  canEditProject ? (e) => handleCoverFileChange(e) : undefined
                }
                overlayActions={
                  isEditing && canEditProject && project.coverimage ? (
                    <button
                      type="button"
                      onClick={handleRemoveCover}
                      style={{
                        background: "#d32f2f",
                        border: "none",
                        color: "#fff",
                        padding: "4px 8px",
                        borderRadius: 4,
                        cursor: "pointer",
                        fontSize: 12,
                      }}
                    >
                      {t("deleteCover")}
                    </button>
                  ) : null
                }
              />
            </div>
            <div>
              <ImageAlbum
                images={(() => {
                  const persisted = (project.imageAlbum || []).filter((it) =>
                    isImageFile(normalizePath(it))
                  );
                  const filteredPersisted = persisted.filter(
                    (p) => !removedImagesDraft.includes(normalizeStoredPath(p))
                  );
                  const draftPreviews = addedImagesDraft
                    .map((d) => d.previewUrl)
                    .filter(Boolean);
                  return [...filteredPersisted, ...draftPreviews];
                })()}
                onDelete={
                  isEditing && canEditProject ? handleDeleteImage : undefined
                }
                onUpload={
                  isEditing && canEditProject
                    ? handleAlbumFilesChange
                    : undefined
                }
                maxVisible={5}
                baseUrl={API_BASE}
                canAdd={isEditing && canEditProject}
                addTitle={t("addImage")}
                onSetCover={
                  isEditing && canEditProject
                    ? async (img) => {
                        const abs = normalizePath(img);
                        const newUrl = abs.startsWith("/uploads")
                          ? abs
                          : `/uploads/${abs}`;
                        setCoverDraft((draft) => {
                          if (draft?.mode === "file" && draft.previewUrl)
                            revokeObjectUrls([draft.previewUrl]);
                          return { mode: "existing", path: newUrl };
                        });
                        setProject((p) => ({
                          ...(p || {}),
                          coverimage: newUrl,
                        }));
                      }
                    : undefined
                }
                currentCover={project.coverimage}
              />

              {isEditing && canEditProject && (
                <div className={styles.sectionActionBar}>
                  <button
                    type="button"
                    className={styles.smallPrimaryBtn}
                    onClick={handleSaveClick}
                  >
                    {t("save")}
                  </button>
                  <button
                    type="button"
                    className={styles.smallDangerBtn}
                    onClick={handleCancelEdit}
                  >
                    {t("cancel")}
                  </button>
                  {/* Unsaved album message removed per request */}
                </div>
              )}

              {/* Like and Comments section - inline below image album */}
              <div className={styles.projectInteractions}>
                <LikeComments
                  entityType="project"
                  entityId={project.id}
                  initialLikes={project.likes}
                  initialComments={project.comments}
                  onUpdated={(updated) => setProject(updated)}
                  allowReplies={true}
                  compactMode={true}
                  inlineComments={true}
                  showShare={true}
                />
              </div>

              {/* Main Documents section removed as requested; sidebar retains documents UI */}
            </div>
          </div>
        </div>

        {/* Description Panel (before schedule) */}
        <div className={styles.descriptionPanel}>
          <div className={styles.sectionHeader}>
            <h3>{t("description")}</h3>
            {canEditProject && !editingDescription && (
              <button
                className={styles.smallPrimaryBtn}
                onClick={() => setEditingDescription(true)}
              >
                {t("edit")}
              </button>
            )}
          </div>
          {editingDescription ? (
            <div className={styles.descGrid}>
              {[
                ["Objectives"],
                ["Scope"],
                ["Deliverables"],
                ["Success Criteria"],
                ["Risks Assumptions"],
                ["Other Information"],
              ].map(([key, fa]) => (
                <div key={key} className={styles.descBlock}>
                  <label>
                    {fa} {key}
                  </label>
                  <textarea
                    value={descriptionDraft[key] || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDescriptionDraft((d) => ({ ...d, [key]: val }));
                      autoResizeTextarea(e.target);
                    }}
                    onFocus={(e) => autoResizeTextarea(e.target)}
                    ref={(r) => {
                      if (r) {
                        descriptionRefs.current[key] = r;
                        autoResizeTextarea(r);
                      }
                    }}
                    rows={4}
                    placeholder={`${t("enterText")} (${key})`}
                  />
                </div>
              ))}
              <div className={styles.sectionActionBar}>
                <button
                  type="button"
                  className={styles.smallPrimaryBtn}
                  onClick={handleSaveDescription}
                >
                  {t("saveDescription")}
                </button>
                <button
                  type="button"
                  className={styles.smallDangerBtn}
                  onClick={() => {
                    setDescriptionDraft(project.description || {});
                    setEditingDescription(false);
                  }}
                >
                  {t("cancel")}
                </button>
              </div>
            </div>
          ) : (
            <div className={styles.descReadOnly}>
              {(() => {
                const sections = [
                  ["Objectives", t("objectives")],
                  ["Scope", t("scope")],
                  ["Deliverables", t("deliverables")],
                  ["SuccessCriteria", t("successCriteria")],
                  ["RisksAssumptions", t("risksAssumptions")],
                  ["OtherInformation", t("otherInformation")],
                ];
                let any = false;
                return sections
                  .map(([k, label]) => {
                    const val = project.description?.[k];
                    if (!val) return null;
                    any = true;
                    return (
                      <div key={k} className={styles.descReadBlock}>
                        <h4>{label}</h4>
                        <p>{val}</p>
                      </div>
                    );
                  })
                  .concat(
                    !any ? [<em key="empty">{t("noDescriptionYet")}</em>] : []
                  );
              })()}
            </div>
          )}
        </div>

        {/* PMP Schedule (after description) */}
        <div className={styles.part}>
          <div className={styles.sectionHeader}>
            <h3>{t("schedulePmp")}</h3>
            {canEditProject && !editingSchedule && (
              <button
                className={styles.smallPrimaryBtn}
                onClick={() => setEditingSchedule(true)}
              >
                {t("edit")}
              </button>
            )}
          </div>
          {!editingSchedule ? (
            <>
              {(() => {
                // Display project planned start/finish in PMP view (read-only)
                const bounds = computeTimelineBounds(
                  project,
                  activitiesForProject
                );
                const computedStart = bounds.start
                  ? bounds.start.toISOString()
                  : null;
                const computedEnd = bounds.end
                  ? bounds.end.toISOString()
                  : null;
                const ps =
                  project.schedule?.plannedStartDate ||
                  project.schedule?.current?.startDate ||
                  computedStart ||
                  "";
                const pf =
                  project.schedule?.plannedFinishDate ||
                  project.schedule?.current?.finishDate ||
                  computedEnd ||
                  "";
                const psStr = toDisplayDate(ps, getLocale());
                const pfStr = toDisplayDate(pf, getLocale());
                return (
                  <div
                    className={styles.sectionTopMargin8}
                    style={{ marginBottom: 8 }}
                  >
                    {(psStr || "—") + " - " + (pfStr || "—")}
                  </div>
                );
              })()}
              <div
                className={styles.sectionHeader}
                style={{ marginBottom: 12 }}
              >
                <h4 className={styles.h4Tight}>{t("projectStructureWbs")}</h4>
                <button
                  type="button"
                  className={styles.collapseToggleBtn}
                  onClick={() => setShowWbs((v) => !v)}
                  aria-expanded={showWbs}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      display: "inline-block",
                      width: 14,
                      fontSize: "20px",
                      textAlign: "center",
                    }}
                  >
                    {showWbs ? "▾" : "▸"}
                  </span>
                  <span className={styles.srOnly}>
                    {showWbs ? t("collapseWbs") : t("expandWbs")}
                  </span>
                </button>
              </div>
              {showWbs && (
                <div
                  className={styles.sectionTopMargin8}
                  style={{ marginBottom: 12 }}
                >
                  {renderWbs()}
                </div>
              )}
              <div>
                <div className={styles.sectionHeader}>
                  <h4 className={styles.h4Tight}>{t("timeline")}</h4>
                  <button
                    type="button"
                    className={styles.collapseToggleBtn}
                    onClick={() => setShowTimeline((v) => !v)}
                    aria-expanded={showTimeline}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: "inline-block",
                        width: 14,
                        fontSize: "20px",
                        textAlign: "center",
                      }}
                    >
                      {showTimeline ? "▾" : "▸"}
                    </span>
                    <span className={styles.srOnly}>
                      {showTimeline
                        ? t("collapseTimeline")
                        : t("expandTimeline")}
                    </span>
                  </button>
                </div>
                {showTimeline && (
                  <div className={styles.sectionTopMargin8}>
                    {renderTimeline()}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div>
              {/* Project planned window */}
              <div className={styles.flexGap12Mb12}>
                <div>
                  <label>{t("plannedStart")}</label>
                  <DateInputL10n
                    value={toDateInputValue(draftSchedule?.plannedStartDate)}
                    onChange={(val) =>
                      setDraftSchedule((s) => ({
                        ...s,
                        plannedStartDate: val || null,
                      }))
                    }
                    inputClassName={styles.dateInputDark}
                    showHint={false}
                  />
                </div>
                <div>
                  <label>{t("plannedFinish")}</label>
                  <DateInputL10n
                    value={toDateInputValue(draftSchedule?.plannedFinishDate)}
                    onChange={(val) =>
                      setDraftSchedule((s) => ({
                        ...s,
                        plannedFinishDate: val || null,
                      }))
                    }
                    inputClassName={styles.dateInputDark}
                    showHint={false}
                  />
                </div>
              </div>
              <table className={styles.stakeholdersTable}>
                <tbody>
                  <tr>
                    <th style={{ verticalAlign: "top" }}>{t("milestones")}</th>
                    <td>
                      <div className={styles.sectionHeader} style={{ marginBottom: 8 }}>
                        <h4 className={styles.h4Tight}>{t("milestones")}</h4>
                      </div>
                      <table className={styles.stakeholdersTable}>
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>{t("title")}</th>
                            <th>{t("plannedDate")}</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            const msEntries = (draftSchedule?.milestones || [])
                              .map((m, originalIndex) => ({
                                m: m || {},
                                originalIndex,
                              }))
                              .sort((a, b) => {
                                const aRaw =
                                  a.m.plannedDate || a.m.endDate || a.m.date;
                                const bRaw =
                                  b.m.plannedDate || b.m.endDate || b.m.date;
                                const aT = aRaw
                                  ? new Date(aRaw).getTime()
                                  : Number.POSITIVE_INFINITY;
                                const bT = bRaw
                                  ? new Date(bRaw).getTime()
                                  : Number.POSITIVE_INFINITY;
                                if (aT !== bT) return aT - bT;
                                return a.originalIndex - b.originalIndex;
                              });
                            const expectedMap = computeExpectedMilestoneDateMap(
                              draftSchedule,
                              activitiesForProject
                            );
                            return msEntries.map(({ m, originalIndex }, i) => {
                              const mismatch = milestoneMismatches.find(
                                (mm) => mm.index === originalIndex
                              );
                              return (
                                <tr
                                  key={`msrow-${originalIndex}`}
                                  style={
                                    mismatch
                                      ? {
                                          background: "#ffeef1",
                                          borderLeft: "4px solid #e0094d",
                                        }
                                      : undefined
                                  }
                                >
                                  <td>{i + 1}</td>
                                  <td>
                                    <input
                                      type="text"
                                      placeholder={`${t("milestone")} ${t(
                                        "title"
                                      )}`}
                                      value={m.name || m.title || ""}
                                      onChange={(e) =>
                                        setDraftSchedule((s) => {
                                          const list = Array.isArray(
                                            s?.milestones
                                          )
                                            ? [...s.milestones]
                                            : [];
                                          const cur = {
                                            ...(list[originalIndex] || {}),
                                          };
                                          cur.name = e.target.value;
                                          list[originalIndex] = cur;
                                          return { ...s, milestones: list };
                                        })
                                      }
                                    />
                                  </td>
                                  <td>
                                    <DateInputL10n
                                      value={toDateInputValue(
                                        m.plannedDate || m.endDate || m.date
                                      )}
                                      onChange={(val) =>
                                        setDraftSchedule((s) => {
                                          const list = Array.isArray(
                                            s?.milestones
                                          )
                                            ? [...s.milestones]
                                            : [];
                                          const cur = {
                                            ...(list[originalIndex] || {}),
                                          };
                                          cur.plannedDate = val;
                                          list[originalIndex] = cur;
                                          return { ...s, milestones: list };
                                        })
                                      }
                                      inputClassName={styles.dateInputDark}
                                      showHint={false}
                                    />
                                    {expectedMap[originalIndex] && (
                                      <div
                                        style={{
                                          fontSize: 12,
                                          opacity: 0.8,
                                          marginTop: 2,
                                        }}
                                      >
                                        تاریخ مورد انتظار:{" "}
                                        {expectedMap[originalIndex]}
                                      </div>
                                    )}
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className={styles.smallDangerBtn}
                                      title={t("remove")}
                                      onClick={() =>
                                        setDraftSchedule((s) => {
                                          const list = Array.isArray(
                                            s?.milestones
                                          )
                                            ? [...s.milestones]
                                            : [];
                                          list.splice(originalIndex, 1);
                                          return { ...s, milestones: list };
                                        })
                                      }
                                    >
                                      &times;
                                    </button>
                                  </td>
                                </tr>
                              );
                            });
                          })()}
                          <tr>
                            <td colSpan={4}>
                              <button
                                type="button"
                                className={styles.smallPrimaryBtn}
                                onClick={() =>
                                  setDraftSchedule((s) => ({
                                    ...s,
                                    milestones: [
                                      ...(s?.milestones || []),
                                      { name: "", plannedDate: "" },
                                    ],
                                  }))
                                }
                              >
                                + {t("addMilestone")}
                              </button>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                      {/* Activity to Milestone mapping */}
                      <div style={{ marginTop: 12 }}>
                        <h4>{t("assignActivitiesToMilestones")}</h4>
                        <table className={styles.stakeholdersTable}>
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>{t("activity")}</th>
                              <th>{t("plannedStart")}</th>
                              <th>{t("plannedFinish")}</th>
                              <th>{t("milestone")}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(activitiesForProject || []).length === 0 ? (
                              <tr>
                                <td colSpan={5} style={{ opacity: 0.7 }}>
                                  {t("noActivities")}
                                </td>
                              </tr>
                            ) : (
                              (() => {
                                const ms = draftSchedule?.milestones || [];
                                const milestoneOrder = ms
                                  .map((m, originalIndex) => ({
                                    m: m || {},
                                    originalIndex,
                                  }))
                                  .sort((a, b) => {
                                    const aRaw =
                                      a.m.plannedDate ||
                                      a.m.endDate ||
                                      a.m.date;
                                    const bRaw =
                                      b.m.plannedDate ||
                                      b.m.endDate ||
                                      b.m.date;
                                    const aT = aRaw
                                      ? new Date(aRaw).getTime()
                                      : Number.POSITIVE_INFINITY;
                                    const bT = bRaw
                                      ? new Date(bRaw).getTime()
                                      : Number.POSITIVE_INFINITY;
                                    if (aT !== bT) return aT - bT;
                                    return a.originalIndex - b.originalIndex;
                                  })
                                  .map((entry, rank) => ({
                                    originalIndex: entry.originalIndex,
                                    rank,
                                  }));
                                const rankMap = {};
                                milestoneOrder.forEach(
                                  ({ originalIndex, rank }) => {
                                    rankMap[originalIndex] = rank;
                                  }
                                );
                                const actMap =
                                  draftSchedule?.activityMilestoneMap || {};
                                const enriched = (
                                  activitiesForProject || []
                                ).map((a, ai) => {
                                  const key = a.id ?? `idx:${ai}`;
                                  const assigned = actMap[key];
                                  const milestoneRank =
                                    assigned != null && assigned in rankMap
                                      ? rankMap[assigned]
                                      : Number.POSITIVE_INFINITY;
                                  const startRaw =
                                    a.startDate ||
                                    a.date ||
                                    a.createdAt ||
                                    null;
                                  const startTs = startRaw
                                    ? new Date(startRaw).getTime()
                                    : Number.POSITIVE_INFINITY;
                                  return { a, ai, key, milestoneRank, startTs };
                                });
                                enriched.sort((x, y) => {
                                  if (x.milestoneRank !== y.milestoneRank)
                                    return x.milestoneRank - y.milestoneRank;
                                  if (x.startTs !== y.startTs)
                                    return x.startTs - y.startTs;
                                  const n = (
                                    x.a.activityname || ""
                                  ).localeCompare(y.a.activityname || "");
                                  if (n !== 0) return n;
                                  return x.ai - y.ai;
                                });
                                return enriched.map(
                                  ({ a, ai, key }, rowIdx) => {
                                    const selected = actMap[key];
                                    // Resolve draft values and fallbacks
                                    const dateDraft =
                                      draftSchedule?.activityDateMap?.[
                                        String(key)
                                      ] || {};
                                    const valuePS = toDateInputValue(
                                      dateDraft.plannedStartDate ||
                                        a.schedule?.plannedStartDate ||
                                        a.startDate ||
                                        a.date ||
                                        a.createdAt ||
                                        ""
                                    );
                                    const valuePF = toDateInputValue(
                                      dateDraft.plannedFinishDate ||
                                        a.schedule?.plannedFinishDate ||
                                        a.finishDate ||
                                        a.endDate ||
                                        ""
                                    );
                                    return (
                                      <tr key={a.id || `am-${ai}`}>
                                        <td>{rowIdx + 1}</td>
                                        <td>
                                          {a.id ? (
                                            <Link to={`/activitys/${a.id}`}>
                                              {a.activityname || t("activity")}
                                            </Link>
                                          ) : (
                                            a.activityname || t("activity")
                                          )}
                                        </td>
                                        <td>
                                          <DateInputL10n
                                            value={valuePS}
                                            onChange={(val) => {
                                              setDraftSchedule((s) => {
                                                const map = {
                                                  ...(s?.activityDateMap || {}),
                                                };
                                                const prev =
                                                  map[String(key)] || {};
                                                map[String(key)] = {
                                                  ...prev,
                                                  plannedStartDate: val || null,
                                                };
                                                return {
                                                  ...s,
                                                  activityDateMap: map,
                                                };
                                              });
                                            }}
                                            inputClassName={styles.dateInputDark}
                                            showHint={false}
                                          />
                                        </td>
                                        <td>
                                          <DateInputL10n
                                            value={valuePF}
                                            onChange={(val) => {
                                              setDraftSchedule((s) => {
                                                const map = {
                                                  ...(s?.activityDateMap || {}),
                                                };
                                                const prev =
                                                  map[String(key)] || {};
                                                map[String(key)] = {
                                                  ...prev,
                                                  plannedFinishDate:
                                                    val || null,
                                                };
                                                return {
                                                  ...s,
                                                  activityDateMap: map,
                                                };
                                              });
                                            }}
                                            inputClassName={styles.dateInputDark}
                                            showHint={false}
                                          />
                                        </td>
                                        <td>
                                          <select
                                            value={selected ?? ""}
                                            onChange={(e) => {
                                              const val = e.target.value;
                                              setDraftSchedule((s) => {
                                                const map = {
                                                  ...(s?.activityMilestoneMap ||
                                                    {}),
                                                };
                                                if (val === "") delete map[key];
                                                else map[key] = Number(val);
                                                return {
                                                  ...s,
                                                  activityMilestoneMap: map,
                                                };
                                              });
                                            }}
                                          >
                                            <option value="">
                                              {t("unassigned")}
                                            </option>
                                            {(() => {
                                              const sortedOpts = ms
                                                .map((m, originalIndex) => ({
                                                  m: m || {},
                                                  originalIndex,
                                                }))
                                                .sort((a, b) => {
                                                  const aRaw =
                                                    a.m.plannedDate ||
                                                    a.m.endDate ||
                                                    a.m.date;
                                                  const bRaw =
                                                    b.m.plannedDate ||
                                                    b.m.endDate ||
                                                    b.m.date;
                                                  const aT = aRaw
                                                    ? new Date(aRaw).getTime()
                                                    : Number.POSITIVE_INFINITY;
                                                  const bT = bRaw
                                                    ? new Date(bRaw).getTime()
                                                    : Number.POSITIVE_INFINITY;
                                                  if (aT !== bT) return aT - bT;
                                                  return (
                                                    a.originalIndex -
                                                    b.originalIndex
                                                  );
                                                });
                                              return sortedOpts.map(
                                                ({ m, originalIndex }, idx) => (
                                                  <option
                                                    value={originalIndex}
                                                    key={`msopt-${originalIndex}`}
                                                  >
                                                    {m.name ||
                                                      m.title ||
                                                      `${t("milestone")} ${
                                                        idx + 1
                                                      }`}
                                                  </option>
                                                )
                                              );
                                            })()}
                                          </select>
                                        </td>
                                      </tr>
                                    );
                                  }
                                );
                              })()
                            )}
                          </tbody>
                        </table>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className={styles.flexGap8 + " " + styles.sectionTopMargin8}>
                <button
                  className={styles.smallPrimaryBtn}
                  onClick={handleSaveSchedule}
                >
                  {t("save")}
                </button>
                <button
                  className={styles.smallDangerBtn}
                  onClick={() => {
                    setEditingSchedule(false);
                    setDraftSchedule(project.schedule || draftSchedule);
                  }}
                >
                  {t("cancel")}
                </button>
                {savingSchedule && (
                  <span className={styles.alignSelfCenterSmallNote}>
                    {t("savingEllipsis")}
                  </span>
                )}
              </div>
              <ScheduleFeedbackPanel />
            </div>
          )}
        </div>

        {/* Project Location (after schedule) */}
        <div className={styles.part}>
          <div className={styles.sectionHeader}>
            <h3>{t("location")}</h3>
            {canEditProject && !editingLocation ? (
              <button
                className={styles.smallPrimaryBtn}
                onClick={() => {
                  // start editing with current project values
                  setAddressDraft(project?.address || "");
                  const pLoc = project?.location || { lat: null, lng: null };
                  setLocationDraft({
                    lat: Number(pLoc?.lat ?? null),
                    lng: Number(pLoc?.lng ?? null),
                  });
                  const sAddr = project?.structuredAddress || {};
                  setStructuredAddressDraft({
                    country: sAddr.country || "",
                    city: sAddr.city || "",
                    addressLine: sAddr.addressLine || project?.address || "",
                  });
                  setEditingLocation(true);
                }}
              >
                {t("edit")}
              </button>
            ) : null}
          </div>
          <MapAddressPicker
            value={editingLocation ? locationDraft : project?.location || null}
            address={editingLocation ? addressDraft : project?.address || ""}
            markerLabel={project?.projectname || project?.name || ""}
            readOnly={!editingLocation || !canEditProject}
            height={280}
            language={getLocale() === "fa" ? "fa,en" : "en,fa"}
            countryCodes="ir"
            rtl={getLocale() === "fa"}
            showSearch={false}
            showAddressField={false}
            showStructuredFields={true}
            manualGeocoding={true}
            structuredAddress={
              editingLocation
                ? structuredAddressDraft
                : project?.structuredAddress
            }
            onChange={({ location, address, structuredAddress }) => {
              if (!editingLocation || !canEditProject) return;
              if (location && typeof location.lat !== "undefined") {
                setLocationDraft({
                  lat: Number(location.lat),
                  lng: Number(location.lng),
                });
              }
              suppressAddrGeocodeRef.current = true;
              setStructuredAddressDraft((prev) => {
                const base =
                  prev && typeof prev === "object"
                    ? prev
                    : { country: "", city: "", addressLine: "" };
                if (
                  structuredAddress &&
                  typeof structuredAddress === "object"
                ) {
                  return {
                    country: structuredAddress.country || base.country,
                    city: structuredAddress.city || base.city,
                    addressLine:
                      structuredAddress.addressLine || base.addressLine,
                  };
                }
                if (address !== undefined) {
                  return { ...base, addressLine: address };
                }
                return base;
              });
              if (typeof address === "string") setAddressDraft(address);
              setTimeout(() => {
                suppressAddrGeocodeRef.current = false;
              }, 0);
            }}
          />
          {editingLocation && canEditProject && (
            <div className={styles.flexGap8 + " " + styles.sectionTopMargin8}>
              <button
                className={styles.smallPrimaryBtn}
                onClick={async () => {
                  if (!canEditProject) return;
                  try {
                    const token = localStorage.getItem("token");
                    const resp = await fetch(`${API_BASE}/projects/${id}`, {
                      method: "PUT",
                      headers: {
                        "Content-Type": "application/json",
                        ...(token ? { Authorization: `Bearer ${token}` } : {}),
                      },
                      body: JSON.stringify({
                        address: addressDraft,
                        location: locationDraft,
                        structuredAddress: structuredAddressDraft,
                      }),
                    });
                    if (resp.ok) {
                      const data = await resp.json();
                      if (data?.project) {
                        // Merge response; ensure structuredAddress is present (backend may or may not echo it)
                        setProject((prev) => ({
                          ...(prev || {}),
                          ...data.project,
                          structuredAddress:
                            data.project.structuredAddress ??
                            structuredAddressDraft,
                        }));
                      } else {
                        // Fallback: update local state explicitly
                        setProject((prev) => ({
                          ...(prev || {}),
                          address: addressDraft,
                          location: locationDraft,
                          structuredAddress: structuredAddressDraft,
                        }));
                      }
                      setEditingLocation(false);
                    } else {
                      console.error("Failed updating project location/address");
                    }
                  } catch (e) {
                    console.error("Save location failed", e);
                  }
                }}
              >
                {t("save")}
              </button>
              <button
                className={styles.smallDangerBtn}
                onClick={() => {
                  if (!canEditProject) return;
                  setEditingLocation(false);
                  setAddressDraft(project?.address || "");
                  const pLoc = project?.location || { lat: null, lng: null };
                  setLocationDraft({
                    lat: Number(pLoc?.lat ?? null),
                    lng: Number(pLoc?.lng ?? null),
                  });
                  const sAddr = project?.structuredAddress || {};
                  setStructuredAddressDraft({
                    country: sAddr.country || "",
                    city: sAddr.city || "",
                    addressLine: sAddr.addressLine || project?.address || "",
                  });
                }}
              >
                {t("cancel")}
              </button>
            </div>
          )}
        </div>

        {/* Image album popup removed; handled internally by ImageAlbum */}
      </div>

      {/* Right Sidebar - AI Assistant */}
      <div className={styles.sidebarRight}>
        <AIAssistant
          project={project}
          activities={activitiesForProject}
          stakeholders={stakeholders}
        />
      </div>

      {/* New User Creation Dialog */}
      <CreateUserDialog
        open={showNewUserDialog}
        onClose={() => setShowNewUserDialog(false)}
        onUserCreated={handleUserCreated}
        initialUsername={newUserUsername}
        role={newUserRole}
        allUsers={allUsers}
      />
    </div>
  );

  async function handleSaveClick() {
    try {
      // Resolve staged cover changes prior to PUT
      let coverToPersist = project?.coverimage;
      // Determine domain to persist: if current is non-predefined (custom), prefer domainOtherText; otherwise use current
      let domainToPersist = project?.projectDomain ?? "";
      if (!isPredefinedDomain(domainToPersist)) {
        if (typeof domainOtherText === "string") {
          domainToPersist = domainOtherText.trim();
        }
      }
      // 1. Commit added album images (upload each batch or all together)
      if (addedImagesDraft.length) {
        const files = addedImagesDraft.map((a) => a.file).filter(Boolean);
        if (files.length) {
          const { ok, data } = await uploadEntityImages({
            entity: "project",
            entityId: id,
            files,
          });
          if (ok && data?.filePaths) {
            // Replace previews with real paths
            setProject((p) => ({
              ...(p || {}),
              imageAlbum: [
                ...(p?.imageAlbum || []).filter(
                  (img) => !addedImagesDraft.some((a) => a.previewUrl === img)
                ),
                ...data.filePaths,
              ],
            }));
            // Revoke previews
            addedImagesDraft.forEach((a) => {
              if (a.previewUrl) {
                try {
                  URL.revokeObjectURL(a.previewUrl);
                } catch (_) {}
              }
            });
            setAddedImagesDraft([]);
            addedObjectUrlsRef.current = [];
          }
        }
      }
      // 2. Commit removals
      if (removedImagesDraft.length) {
        try {
          const token = localStorage.getItem("token");
          await fetch(`${API_BASE}/projects/${id}/images`, {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ imagePaths: removedImagesDraft }),
          });
          setProject((p) => ({
            ...(p || {}),
            imageAlbum: (p?.imageAlbum || []).filter(
              (img) => !removedImagesDraft.includes(img)
            ),
          }));
          setRemovedImagesDraft([]);
        } catch (e) {
          console.error("Failed deleting staged images", e);
        }
      }
      if (coverDraft) {
        if (coverDraft.mode === "remove") {
          coverToPersist = null;
        } else if (coverDraft.mode === "existing") {
          coverToPersist = coverDraft.path;
        } else if (coverDraft.mode === "file") {
          setCoverUploading(true);
          const result = await uploadCover({
            entity: "project",
            entityId: id,
            file: coverDraft.file,
          });
          setCoverUploading(false);
          if (result.ok && result.coverPath) {
            coverToPersist = result.coverPath;
            setProject((p) => ({ ...(p || {}), coverimage: result.coverPath }));
          } else if (!result.ok) {
            console.error("Cover upload failed during save");
            coverToPersist = project?.coverimage || null;
          }
        }
      }
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE}/projects/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          projectname: newProjectName,
          coverimage: coverToPersist === undefined ? undefined : coverToPersist,
          projectDomain: domainToPersist,
        }),
      });
      if (response.ok) {
        // Merge server response if provided; otherwise just update name locally
        try {
          const data = await response.json();
          if (data?.project) {
            setProject((prev) => ({ ...(prev || {}), ...data.project }));
          } else {
            setProject((prev) => ({ ...prev, projectname: newProjectName }));
          }
        } catch (_) {
          setProject((prev) => ({ ...prev, projectname: newProjectName }));
        }
        if (coverDraft?.mode === "file" && coverDraft.previewUrl) {
          revokeObjectUrls([coverDraft.previewUrl]);
        }
        setCoverDraft(null);
        originalAlbumRef.current = Array.isArray(project?.imageAlbum)
          ? [...project.imageAlbum]
          : originalAlbumRef.current;
        setIsEditing(false);
      } else {
        console.error("Failed to update project name");
      }
    } catch (error) {
      console.error("Error updating project name:", error);
    }
  }

  // Unified cancel: revert name & cover (draft discarded)
  function handleCancelEdit() {
    // Revoke added previews
    addedImagesDraft.forEach((a) => {
      if (a.previewUrl) {
        try {
          URL.revokeObjectURL(a.previewUrl);
        } catch (_) {}
      }
    });
    setAddedImagesDraft([]);
    setRemovedImagesDraft([]);
    addedObjectUrlsRef.current = [];
    // Restore original album
    if (originalAlbumRef.current) {
      setProject((p) => ({
        ...(p || {}),
        imageAlbum: [...originalAlbumRef.current],
      }));
    }
    // Revert cover draft
    if (coverDraft) {
      if (coverDraft.mode === "file" && coverDraft.previewUrl) {
        revokeObjectUrls([coverDraft.previewUrl]);
      }
      setCoverDraft(null);
    }
    if (originalCoverRef.current !== undefined) {
      setProject((p) => ({
        ...(p || {}),
        coverimage: originalCoverRef.current,
      }));
    }
    setIsEditing(false);
    setNewProjectName(project?.projectname || "");
  }
  // end component
}

export default ProjectDetails;
