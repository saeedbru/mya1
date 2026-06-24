import React, {
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef,
} from "react";
import { useParams } from "react-router-dom";
import styles from "./userDetails.module.css";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  IconButton,
} from "@mui/material";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import MessageIcon from "@mui/icons-material/Message";
import BusinessIcon from "@mui/icons-material/Business";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import CancelIcon from "@mui/icons-material/Cancel";
import { t, getLocale, formatDate } from "../../i18n";
import DateInputL10n from "../../components/common/DateInputL10n.jsx";
import MapAddressPicker from "../../components/common/MapAddressPicker";
import { getAPIBaseURL } from "../../utils/config";
import { apiFetch } from "../../utils/api";
import {
  PendingIcon,
  MaskedIcon,
  RejectedIcon,
  PrivateIcon,
} from "../../components/icons/StatusIcons.jsx";
import { getDisplayName } from "../../utils/masking.js";
import { normVisibility } from "../../utils/visibility";
import { normAssignStatus } from "../../utils/roles";
import { isViewerInRoleAudience } from "../../utils/privacy";
import { displayName } from "../../components/common/UserAvatar.jsx";
import { subscribe, SYNC_KEYS } from "../../utils/syncBus";
import MyConnections from "../../components/MyConnections.jsx";
import AssignTaskDialog from "./AssignTaskDialog.jsx";
import { setTitle } from "../../utils/title";
import { shouldRenderEducation, getRoleTagsForSidebar } from "../../utils/userDisplay.js";
import LegalUserListTable from "./LegalUserListTable.jsx";
import UserInput from "./userInput.js";
import CreateUserDialog from "../../components/common/CreateUserDialog.jsx";
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  Save as SaveIcon,
  Close as CloseIcon,
} from "@mui/icons-material";

function UserDetails() {
  const tt = t;
  // Work Experiences filtering helpers
  const allowedVisibility = useMemo(() => new Set(["public", "private"]), []);
  const allowedRoleStatus = useMemo(() => new Set(["public", "private", "pending"]), []);

  const matchAssignmentToUser = useCallback((asg, profileUser) => {
    if (!asg || !profileUser) return false;
    const uid = String(profileUser.id || "");
    const emailLc = String(profileUser.email || "").toLowerCase();
    const tId = asg?.targetUserId != null ? String(asg.targetUserId) : "";
    const tEmailLc = String(asg?.targetEmail || "").toLowerCase();
    return (!!uid && uid === tId) || (!!emailLc && emailLc === tEmailLc);
  }, []);

  const isViewerAuthorizedForPrivate = useCallback(
    (viewer, profileUser, entity) => {
      if (!viewer) return false;
      const isAdmin = String(viewer.role || "").toLowerCase() === "admin";
      const isSelf =
        viewer.id && profileUser?.id && viewer.id === profileUser.id;
      // Also allow if role audience/ACL grants view
      const audienceOk = isViewerInRoleAudience(entity, viewer);
      const aclEmails = (entity?.acl?.view || []).map((e) =>
        String(e).toLowerCase()
      );
      const viewerEmail = (viewer.email || "").toLowerCase();
      const aclOk = viewerEmail && aclEmails.includes(viewerEmail);
      return isAdmin || isSelf || audienceOk || aclOk;
    },
    []
  );

  const isViewerAuthorizedForPending = useCallback(
    (viewer, profileUser) => {
      if (!viewer) return false;
      const isAdmin = String(viewer.role || "").toLowerCase() === "admin";
      const isSelf =
        viewer.id && profileUser?.id && viewer.id === profileUser.id;
      return isAdmin || isSelf;
    },
    []
  );

  

  const formatAddress = (addr) => {
    if (!addr) return "";
    if (typeof addr === "string") return addr;
    if (typeof addr === "object" && !Array.isArray(addr)) {
      const { addressLine, city, region, country, postalCode, zip } = addr;
      const parts = [addressLine, city, region, country, postalCode || zip]
        .map((p) => (p == null ? "" : String(p).trim()))
        .filter(Boolean);
      return parts.join(", ");
    }
    try {
      return String(addr);
    } catch (_) {
      return "";
    }
  };

  const formatMobile = (mobile) => {
    if (!mobile) return "";
    const cleaned = String(mobile).replace(/\D/g, "");

    // Iranian mobile numbers (starts with 98 or 0)
    if (cleaned.startsWith("98") && cleaned.length >= 12) {
      return `+98 ${cleaned.substring(2)}`;
    }
    if (cleaned.startsWith("0") && cleaned.length >= 10) {
      return `+98 ${cleaned.substring(1)}`;
    }

    // Other international numbers (starts with +)
    if (mobile.startsWith("+")) {
      const match = mobile.match(/^\+(\d{1,3})(.+)$/);
      if (match) return `+${match[1]} ${match[2].replace(/\D/g, "")}`;
      return mobile;
    }

    // Default: return as is
    return mobile;
  };

  const { id } = useParams();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [projects, setProjects] = useState([]);
  const [activities, setActivities] = useState([]);
  const [allActivities, setAllActivities] = useState([]); // Store all activities for task lookup
  const [resources, setResources] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [, setFetchingRelated] = useState(true);

  
  const [showFollowModal, setShowFollowModal] = useState(false);
  const [followModalType, setFollowModalType] = useState("following"); // 'following' or 'followers'

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState(null);
  const [stagedAvatarFile, setStagedAvatarFile] = useState(null);
  const [stagedAvatarPreview, setStagedAvatarPreview] = useState(null); // local preview URL
  const avatarFileInputRef = useRef(null);
  const [, setSavingParticipation] = useState(null);
  const [participationMsg, setParticipationMsg] = useState(null);
  const [allProjectsCount, setAllProjectsCount] = useState(0);
  const [allUsers, setAllUsers] = useState([]);
  
  // Password change state
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const addressGeocodeTimer = useRef(null);
  const suppressAddrGeocodeRef = useRef(false);

  // Dynamic title: A1 – User – <name/email>
  useEffect(() => {
    const name =
      user?.fullname ||
      user?.fullName ||
      user?.name ||
      user?.username ||
      user?.email ||
      (user ? "User" : "");
    setTitle(tt("user") || "User", name);
  }, [user?.fullname, user?.fullName, user?.name, user?.username, user?.email]);

  // Inline edit state for participation dates per project
  const [psByProject, setPsByProject] = useState({}); // { [projectId]: yyyy-mm-dd }
  const [peByProject, setPeByProject] = useState({}); // { [projectId]: yyyy-mm-dd }
  const [editingParticipation, setEditingParticipation] = useState(null); // { projectId, field: 'ps' | 'pe' }

  // Notes per project (edited locally before save)
  const [notesByProject, setNotesByProject] = useState({});
  const [, setSavingNotesFor] = useState(null);

  // Work Experiences editor flags
  const [editingWorkExp, setEditingWorkExp] = useState(false);
  const [editingBio, setEditingBio] = useState(false);
  const [editingSocials, setEditingSocials] = useState(false);
  const [taskStatusFilter, setTaskStatusFilter] = useState("all"); // Filter for All Tasks section

  // "Show more" states for expandable sections
  const [resourcesMore, setResourcesMore] = useState(false);

  // Profile drafts
  const [bioDraft, setBioDraft] = useState("");
  const [nameDraft, setNameDraft] = useState("");
  const [usernameDraft, setUsernameDraft] = useState("");
  const [userTypeDraft, setUserTypeDraft] = useState("real");
  const [emailDraft, setEmailDraft] = useState("");
  const [mobileDraft, setMobileDraft] = useState("");
  const [hideEmail, setHideEmail] = useState(false);
  const [hideMobile, setHideMobile] = useState(false);
  const [hideAddress, setHideAddress] = useState(false);
  const [hideLocation, setHideLocation] = useState(false);
  const [identityErrors, setIdentityErrors] = useState({});
  const [bioSaving, setBioSaving] = useState(false);
  const [bioMsg, setBioMsg] = useState(null);
  const [addressDraft, setAddressDraft] = useState({
    country: "",
    city: "",
    addressLine: "",
  });
  const [locationDraft, setLocationDraft] = useState({ lat: null, lng: null });
  const [socialsDraft, setSocialsDraft] = useState({
    website: "",
    linkedin: "",
    github: "",
    twitter: "",
    instagram: "",
    telegram: "",
  });
  const [socialErrors, setSocialErrors] = useState({});

  // Education, Courses, Certifications
  const [editingEducation, setEditingEducation] = useState(false);
  const [educationEntries, setEducationEntries] = useState([]); // [{degree, field, institution, start, end, note}]
    const [linkedRealUsers, setLinkedRealUsers] = useState([]);
  const [courseEntries, setCourseEntries] = useState([]); // [{title, provider, date, note}]
  const [certEntries, setCertEntries] = useState([]); // [{title, issuer, date, credentialId, credentialUrl, note}]
  // Inline edit state for linked real users (legal user sidebar list)
  const [editLinkedRows, setEditLinkedRows] = useState({}); // { [userId]: { nameDraft, emailDraft, roleDraft, saving: bool } }
  const [newLinkedName, setNewLinkedName] = useState("");
  const [newLinkedEmail, setNewLinkedEmail] = useState("");
  const [newLinkedRole, setNewLinkedRole] = useState("");
  const [addingLinked, setAddingLinked] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null); // Store the selected user from suggestions
  
  // Inline add user state (matching other pages)
  const [addUserDraft, setAddUserDraft] = useState({
    role: "",
    email: "",
    selectedUser: null,
  });
  const [addRowResetKey, setAddRowResetKey] = useState(0);
  
  // CreateUserDialog states
  const [showNewUserDialog, setShowNewUserDialog] = useState(false);
  const [newUserUsername, setNewUserUsername] = useState("");
  const [newUserRole, setNewUserRole] = useState("");
  const [allUsersForDialog, setAllUsersForDialog] = useState([]);

  const currentUser = useMemo(() => {
    try {
      const raw = localStorage.getItem("user");
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }, []);

  const isViewerAdmin = useMemo(
    () => String(currentUser?.role || "").toLowerCase() === "admin",
    [currentUser]
  );

  // Permission to edit linked users list
  const viewerCanEditUsers = useMemo(() => {
    if (!user) return false;
    const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";
    const email = currentUser?.email || "";
    const hasToken = !!localStorage.getItem("token");
    const ownerLike =
      (user.creatorEmail && email && user.creatorEmail === email) ||
      (user.ownerEmail && email && user.ownerEmail === email) ||
      (user.email && email && user.email === email); // Self can edit own linked users
    return (isAdmin || ownerLike) && hasToken;
  }, [user, currentUser]);

  const isAssigneeSelf = useMemo(() => {
    const vid = currentUser?.id != null ? String(currentUser.id) : null;
    const pid = user?.id != null ? String(user.id) : null;
    const vEmail = (currentUser?.email || "").toLowerCase();
    const pEmail = (user?.email || "").toLowerCase();
    return (vid && pid && vid === pid) || (!!vEmail && !!pEmail && vEmail === pEmail);
  }, [currentUser, user]);

  const isOwnProfile = useMemo(() => {
    return currentUser?.id && String(currentUser.id) === String(user?.id);
  }, [currentUser, user]);

  const isViewerAssignerForRole = useCallback(
    (entity, roleLower) => {
      if (!entity || !roleLower) return false;
      const arr = Array.isArray(entity.assignments) ? entity.assignments : [];
      const profileId = user?.id != null ? String(user.id) : null;
      const profileEmailLc = (user?.email || "").toLowerCase();
      const profileUsernameLc = (user?.username || "").toLowerCase();

      const viewerId = currentUser?.id != null ? String(currentUser.id) : null;
      const viewerEmailLc = (currentUser?.email || "").toLowerCase();
      const viewerUsernameLc = (currentUser?.username || "").toLowerCase();

      const match = arr.find((a) => {
        const aRole = String(a?.role || "").toLowerCase();
        if (aRole !== roleLower) return false;
        const tu = a?.targetUserId != null ? String(a.targetUserId) : null;
        const te = (a?.targetEmail || "").toLowerCase();
        const targetMatchesProfile =
          (!!profileId && tu === profileId) ||
          (!!profileEmailLc && te === profileEmailLc) ||
          (!!profileUsernameLc && te === profileUsernameLc);
        return targetMatchesProfile;
      });
      if (!match) return false;
      const assignedByUserId = match?.assignedByUserId != null ? String(match.assignedByUserId) : null;
      const assignedByNameLc = (match?.assignedByName || "").toLowerCase();
      return (
        (!!viewerId && !!assignedByUserId && viewerId === assignedByUserId) ||
        (!!viewerEmailLc && !!assignedByNameLc && (assignedByNameLc === viewerEmailLc || assignedByNameLc === viewerUsernameLc))
      );
    },
    [currentUser, user]
  );

  // Initialize education/courses/certs from user profile if present
  useEffect(() => {
    try {
      const edu = Array.isArray(user?.education) ? user.education : [];
      const courses = Array.isArray(user?.courses) ? user.courses : [];
      const certs = Array.isArray(user?.certifications)
        ? user.certifications
        : Array.isArray(user?.certs)
        ? user.certs
        : [];
      setEducationEntries(edu);
      setCourseEntries(courses);
      setCertEntries(certs);
    } catch (_) {}
  }, [user?.education, user?.courses, user?.certifications, user?.certs]);

  // Load linked real users for legal user pages
  useEffect(() => {
    (async () => {
      try {
        if (String(user?.type) !== "legal" || !user?.id) {
          setLinkedRealUsers([]);
          return;
        }
        
        // NEW LOGIC: Get linked users from legal user's linkedUsers array only
        if (user.linkedUsers && Array.isArray(user.linkedUsers)) {
          // Each entry in linkedUsers now represents a single role
          setLinkedRealUsers(user.linkedUsers);
        } else {
          setLinkedRealUsers([]);
        }
      } catch (_) {
        setLinkedRealUsers([]);
      }
    })();
  }, [user?.id, user?.type, user?.linkedUsers]);

  // Calculate following and followers for MyConnections component
  const followingAndFollowers = useMemo(() => {
    const uid = user?.id != null ? String(user.id) : null;
    const meId = currentUser?.id != null ? String(currentUser.id) : null;
    const baseFollowingIds = Array.isArray(user?.following) ? user.following : [];
    const baseFollowerIds = Array.isArray(user?.followers) ? user.followers : [];

    // If viewing own profile, prefer live 'currentUser.following' for instant update
    const effectiveFollowingIds =
      uid && meId && uid === meId && Array.isArray(currentUser?.following)
        ? currentUser.following
        : baseFollowingIds;

    // For followers: if viewing someone else, and my following contains them, optimistically add me to their followers
    let effectiveFollowerSet = new Set((baseFollowerIds || []).map((x) => String(x)));
    if (uid && meId && uid !== meId) {
      const iFollow = Array.isArray(currentUser?.following) && currentUser.following.includes(user.id);
      if (iFollow) effectiveFollowerSet.add(meId);
      else effectiveFollowerSet.delete(meId);
    }
    const effectiveFollowerIds = Array.from(effectiveFollowerSet);

    // Resolve users from allUsers
    const byId = new Map();
    (allUsers || []).forEach((u) => {
      if (u && u.id != null) byId.set(String(u.id), u);
    });

    const resolveUsers = (ids) => {
      const arr = Array.isArray(ids) ? ids : [];
      const out = [];
      const seen = new Set();
      arr.forEach((id) => {
        const key = String(id);
        if (!key || seen.has(key)) return;
        seen.add(key);
        const u = byId.get(key);
        // Only include users that exist in allUsers (filter out deleted users)
        if (u) {
          out.push(u);
        }
      });
      return out;
    };

    return {
      following: resolveUsers(effectiveFollowingIds),
      followers: resolveUsers(effectiveFollowerIds)
    };
  }, [user, currentUser, allUsers, allUsers.length]);

  const { following, followers } = followingAndFollowers;

  // Fetch allUsers for CreateUserDialog and for resolving followers/following
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await apiFetch(`/users`);
        if (response.ok) {
          const data = await response.json();
          
          // Handle paginated response structure
          const users = data.items || data; // Use data.items if exists, otherwise data directly
          
          // Ensure it's always an array
          setAllUsersForDialog(Array.isArray(users) ? users : []);
          // Also set allUsers for resolving followers/following (using existing state from line 163)
          setAllUsers(Array.isArray(users) ? users : []);
        } else {
          setAllUsersForDialog([]);
          setAllUsers([]);
        }
      } catch (error) {
        console.error("Failed to fetch users:", error);
        setAllUsersForDialog([]);
        setAllUsers([]);
      }
    };
    fetchUsers();
  }, []);

  // Send notification message to user about legal entity linking
  const sendLegalUserNotification = async (targetUserId, legalUserName, roles) => {
    try {
      const roleNames = Array.isArray(roles) ? roles.join(' و ') : '';
      const messageText = `شما به عنوان کاربر مرتبط به نهاد حقوقی "${legalUserName}" با نقش(های) "${roleNames}" اضافه شده‌اید. لطفاً وضعیت نقش خود را در پروفایل خود تأیید یا رد کنید.`;
      
      await apiFetch(`/users/${targetUserId}/inbox`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          type: "role_assignment",
          message: messageText,
          masking: "public"
        }),
      });
    } catch (error) {
      console.error("[ERROR] Failed to send legal user notification:", error);
    }
  };

  // Handle user creation from dialog
  const handleUserCreated = async (createdUser) => {
    setShowNewUserDialog(false);
    // Refresh allUsers list
    try {
      const response = await apiFetch(`/users`);
      if (response.ok) {
        const users = await response.json();
        // Ensure it's always an array
        setAllUsersForDialog(Array.isArray(users) ? users : []);
      } else {
        setAllUsersForDialog([]);
      }
    } catch (error) {
      console.error("Failed to refresh users:", error);
      setAllUsersForDialog([]);
    }
    // Set the created user and add assignment
    setAddUserDraft((prev) => ({
      ...prev,
      selectedUser: {
        id: createdUser.id,
        email: createdUser.email,
        username: createdUser.username,
      },
      email: createdUser.username || createdUser.email,
    }));
    // Auto-add the created user
    try {
      const payload = {
        roles: [addUserDraft.role?.trim() || ""],
        orgId: user?.id,
        targetUserId: createdUser.id,
      };
      
      // TODO: Add pending status for legal users when backend supports it
      // For now, we'll add it to the local state but not send to API
      const res = await apiFetch(`/users/${user.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        // Backend sends notification automatically via sendRoleAssignmentNotification
        // No need to send duplicate notification here
        
        // Refetch user data to get updated linked users
        const userResp = await apiFetch(`/users/${user.id}`);
        if (userResp.ok) {
          const userData = await userResp.json();
          setUser(userData);
          // The linkedRealUsers will be updated automatically by the useEffect
        }
        setAddUserDraft({ role: "", email: "", selectedUser: null });
        setAddRowResetKey((prev) => prev + 1);
      } else {
        console.error("[ERROR] PATCH failed:", data);
        console.error("[ERROR] Response status:", res.status);
        // Try to get response text without cloning
        try {
          res.text().then(text => {
            console.error("[ERROR] Response text:", text);
          }).catch(() => {
            console.error("[ERROR] Could not read response text");
          });
        } catch (e) {
          console.error("[ERROR] Error reading response:", e);
        }
        alert(t("saveFailed") || "Link failed");
      }
    } catch (e) {
      console.error("[ERROR] Auto-add exception:", e);
      alert(t("saveFailed") || "Link failed");
    }
  };

  const addEducationRow = () => {
    setEducationEntries((prev) => [
      ...prev,
      { degree: "", field: "", institution: "", start: "", end: "", note: "" },
    ]);
  };
  const addCourseRow = () => {
    setCourseEntries((prev) => [
      ...prev,
      { title: "", provider: "", date: "", note: "" },
    ]);
  };
  const addCertRow = () => {
    setCertEntries((prev) => [
      ...prev,
      { title: "", issuer: "", date: "", credentialId: "", credentialUrl: "", note: "" },
    ]);
  };

  const handleEducationSave = useCallback(async () => {
    try {
      const base = getAPIBaseURL();
      const res = await fetch(`${base}/users/${user.id}/profile`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          user: {
            education: educationEntries,
            courses: courseEntries,
            certifications: certEntries,
          },
        }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.user) setUser((prev) => ({ ...(prev || {}), ...(data.user || {}) }));
      } else {
        const txt = await res.text();
        throw new Error(`save_failed:${res.status}:${txt}`);
      }
      setEditingEducation(false);
    } catch (err) {
      console.error("Education save failed", err);
      alert(tt("saveFailed") || "Save failed");
    }
  }, [educationEntries, courseEntries, certEntries, user?.id]);

  // Upload support for document images per entry
  const uploadUserDocs = useCallback(
    async (files, attachTo, entryIndex, titles) => {
      if (!files || !files.length || !user?.id) return;
      try {
        const base = getAPIBaseURL();
        const form = new FormData();
        Array.from(files).forEach((f) => form.append("images", f));
        form.append("type", "userDocs");
        form.append("userId", String(user.id));
        form.append("attachTo", String(attachTo));
        form.append("entryIndex", String(entryIndex));
        const titlesArray = Array.isArray(titles) ? titles : Array(files.length).fill("");
        form.append("titles", JSON.stringify(titlesArray));
        const resp = await fetch(`${base}/upload-multiple`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
          body: form,
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          throw new Error(data?.message || "Upload failed");
        }
        // Wrap uploaded files into objects with default metadata for richer editing
        const filePaths = data.filePaths || [];
        const docObjs = filePaths.map((p, i) => ({
          url: p,
          title: (titlesArray[i] || "").trim(),
          visibility: "public",
          viewers: [],
        }));
        const applyReplace = (arrSetter, idx) => {
          arrSetter((prev) =>
            prev.map((it, i) =>
              i === idx
                ? { ...it, images: docObjs.slice(0, 1) }
                : it
            )
          );
        };
        if (attachTo === "education") applyReplace(setEducationEntries, entryIndex);
        else if (attachTo === "courses") applyReplace(setCourseEntries, entryIndex);
        else if (attachTo === "certifications") applyReplace(setCertEntries, entryIndex);
      } catch (e) {
        console.error("Upload documents failed", e);
        alert(tt("uploadFailed") || "Upload failed");
      }
    },
    [user?.id]
  );

  // Replace single doc: delete old if exists then upload the new one
  const replaceSingleDoc = useCallback(
    async (file, attachTo, entryIndex, meta = {}) => {
      if (!file) return;
      const getEntry = () =>
        attachTo === "education"
          ? educationEntries[entryIndex]
          : attachTo === "courses"
          ? courseEntries[entryIndex]
          : certEntries[entryIndex];
      const entry = getEntry();
      const old = Array.isArray(entry?.images) && entry.images.length ? entry.images[0] : null;
      const oldObj = normalizeDoc(old);
      if (oldObj && oldObj.url) {
        try {
          await deleteUserDoc(attachTo, entryIndex, 0);
        } catch (_) {}
      }
      // upload new single
      const title = typeof meta.title === "string" ? meta.title : "";
      await uploadUserDocs([file], attachTo, entryIndex, [title]);
      // apply meta after upload
      const patch = {
        visibility: meta.visibility === "private" ? "private" : "public",
        viewers: Array.isArray(meta.viewers) ? meta.viewers : [],
      };
      if (attachTo === "education")
        setEducationEntries((prev) =>
          prev.map((it, i) =>
            i === entryIndex && Array.isArray(it.images) && it.images[0]
              ? { ...it, images: [{ ...normalizeDoc(it.images[0]), ...patch }] }
              : it
          )
        );
      else if (attachTo === "courses")
        setCourseEntries((prev) =>
          prev.map((it, i) =>
            i === entryIndex && Array.isArray(it.images) && it.images[0]
              ? { ...it, images: [{ ...normalizeDoc(it.images[0]), ...patch }] }
              : it
          )
        );
      else
        setCertEntries((prev) =>
          prev.map((it, i) =>
            i === entryIndex && Array.isArray(it.images) && it.images[0]
              ? { ...it, images: [{ ...normalizeDoc(it.images[0]), ...patch }] }
              : it
          )
        );
    },
    [educationEntries, courseEntries, certEntries, uploadUserDocs]
  );

  // Helpers for images metadata and deletion
  const normalizeDoc = (doc) => {
    if (!doc) return null;
    if (typeof doc === "string") return { url: doc, title: "", visibility: "public", viewers: [] };
    const url = doc.url || doc.file || doc.path || "";
    const title = typeof doc.title === "string" ? doc.title : "";
    const visibility = doc.visibility === "private" ? "private" : "public";
    const viewers = Array.isArray(doc.viewers) ? doc.viewers.map((v) => String(v)) : [];
    return { url, title, visibility, viewers };
  };

  const resolveDocUrl = (url) => {
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;
    const base = getAPIBaseURL();
    if (!base) return url;
    return `${base}${url.startsWith("/") ? "" : "/"}${url}`;
  };

  const canSeeDoc = (docObj) => {
    const d = normalizeDoc(docObj);
    if (!d || !d.url) return false;
    if (d.visibility !== "private") return true;
    // Private: allow owner/admin
    const isOwner = currentUser && user && String(currentUser.id) === String(user.id);
    const isAdmin = currentUser && String(currentUser.role || "").toLowerCase() === "admin";
    if (isOwner || isAdmin) return true;
    const probes = [currentUser?.id, currentUser?.email, currentUser?.username]
      .filter(Boolean)
      .map((v) => String(v).toLowerCase());
    const allowed = new Set((d.viewers || []).map((v) => String(v).toLowerCase()));
    return probes.some((p) => allowed.has(p));
  };

  const deleteUserDoc = async (attachTo, entryIndex, docIndex) => {
    try {
      const base = getAPIBaseURL();
      const entry =
        attachTo === "education"
          ? educationEntries[entryIndex]
          : attachTo === "courses"
          ? courseEntries[entryIndex]
          : certEntries[entryIndex];
      const doc = (Array.isArray(entry?.images) ? entry.images : [])[docIndex];
      const d = normalizeDoc(doc);
      if (!d || !d.url) return;
      const url = encodeURIComponent(d.url);
      const resp = await fetch(
        `${base}/users/${user.id}/doc?section=${encodeURIComponent(attachTo)}&entry=${encodeURIComponent(
          entryIndex
        )}&url=${url}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        }
      );
      if (!resp.ok) throw new Error("delete_failed");
      // Optimistically remove from state
      const removeAt = (arrSetter) =>
        arrSetter((prev) =>
          prev.map((it, i) =>
            i === entryIndex
              ? { ...it, images: (it.images || []).filter((_, ii) => ii !== docIndex) }
              : it
          )
        );
      if (attachTo === "education") removeAt(setEducationEntries);
      else if (attachTo === "courses") removeAt(setCourseEntries);
      else removeAt(setCertEntries);
    } catch (e) {
      console.error("Delete doc failed", e);
      alert(tt("deleteFailed") || "Delete failed");
    }
  };

  // Permission to edit: recalculated when user/currentUser changes
  const canEditBio = useMemo(() => {
    if (!user || !currentUser) return false;
    const isAdmin =
      currentUser.role && currentUser.role.toLowerCase() === "admin";
    const isSelf = 
      currentUser.id === user.id ||
      (currentUser.email && user.email && currentUser.email.toLowerCase() === user.email.toLowerCase());
    
    return isAdmin || isSelf;
  }, [user, currentUser]);

  const sanitizeSocials = useCallback((draft) => {
    const out = {};
    for (const [k, raw] of Object.entries(draft || {})) {
      let v = (raw || "").trim();
      if (!v) {
        out[k] = "";
        continue;
      }
      if (k === "twitter" || k === "instagram" || k === "telegram") {
        // allow @handle or full URLs, normalize to handle for storage (except if full https link is provided)
        if (/^https?:\/\//i.test(v)) {
          // keep as-is if it's a full URL
        } else {
          v = v.replace(/^@+/, "");
          // if user pasted t.me/username without protocol
          const m = v.match(/^t\.me\/(.+)$/i);
          if (m) v = m[1];
        }
      }
      if (k === "website" && !/^https?:\/\//i.test(v) && /\./.test(v)) {
        v = `https://${v}`;
      }
      out[k] = v;
    }
    return out;
  }, []);

  // Save bio + profile fields + avatar
  const handleProfileSave = useCallback(async () => {
    if (!canEditBio || !user) return;
    if (Object.keys(socialErrors).length) {
      setBioMsg("Fix social links");
      return;
    }
    if (Object.keys(identityErrors).length) {
      setBioMsg("Fix name/email");
      return;
    }
    setBioSaving(true);
    setBioMsg(null);
    try {
      const base = getAPIBaseURL();
      const token = localStorage.getItem("token");
      const sanitizedSocials = sanitizeSocials(socialsDraft);

      const payload = {
        bio: bioDraft,
        address:
          addressDraft && typeof addressDraft === "object"
            ? {
                country: (addressDraft.country || "").trim(),
                city: (addressDraft.city || "").trim(),
                addressLine: (addressDraft.addressLine || "").trim(),
              }
            : {
                country: "",
                city: "",
                addressLine: String(addressDraft || "").trim(),
              },
        socials: sanitizedSocials,
        location: locationDraft,
        name: nameDraft,
        username: usernameDraft,
        type: userTypeDraft,
        email: emailDraft,
        mobile: mobileDraft,
        hideEmail: hideEmail,
        hideMobile: hideMobile,
        hideAddress: hideAddress,
        hideLocation: hideLocation,
      };

      const profileRes = await fetch(`${base}/users/${user.id}/profile`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      if (!profileRes.ok) {
        let detail = "";
        try {
          detail = await profileRes.text();
        } catch (_) {}
        throw new Error(`profile_save_failed:${profileRes.status}:${detail}`);
      }
      const profileData = await profileRes.json();

      if (profileData.token) {
        localStorage.setItem("token", profileData.token);
      }
      setUserTypeDraft(String(profileData.user?.type) === "legal" ? "legal" : "real");
      let avatarChanged = false;
      if (stagedAvatarFile) {
        setUploadingAvatar(true);
        const formData = new FormData();
        formData.append("avatar", stagedAvatarFile);
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const avRes = await fetch(`${base}/users/${user.id}/avatar`, {
          method: "POST",
          headers,
          body: formData,
        });
        if (!avRes.ok) throw new Error("avatar_save_failed");
        const avData = await avRes.json();
        avatarChanged = true;
        setUser((prev) =>
          prev
            ? {
                ...prev,
                bio: profileData.user.bio,
                address: profileData.user.address,
                socials: profileData.user.socials,
                location: profileData.user.location,
                name: profileData.user.name,
                username: profileData.user.username,
                type: profileData.user.type,
                email: profileData.user.email,
                mobile: profileData.user.mobile,
                hideEmail: profileData.user.hideEmail,
                hideMobile: profileData.user.hideMobile,
                hideAddress: profileData.user.hideAddress,
                hideLocation: profileData.user.hideLocation,
                avatar: avData.avatar,
                avatarThumb: avData.avatarThumb || null,
                avatarUpdatedAt: Date.now(),
              }
            : prev
        );
        if (stagedAvatarPreview) URL.revokeObjectURL(stagedAvatarPreview);
        setStagedAvatarFile(null);
        setStagedAvatarPreview(null);
      } else {
        setUser((prev) =>
          prev
            ? {
                ...prev,
                bio: profileData.user.bio,
                address: profileData.user.address,
                socials: profileData.user.socials,
                location: profileData.user.location,
                name: profileData.user.name,
                username: profileData.user.username,
                type: profileData.user.type,
                email: profileData.user.email,
                mobile: profileData.user.mobile,
                hideEmail: profileData.user.hideEmail,
                hideMobile: profileData.user.hideMobile,
                hideAddress: profileData.user.hideAddress,
                hideLocation: profileData.user.hideLocation,
              }
            : prev
        );
      }

      // If this is the logged-in user, update localStorage and notify
      try {
        const cuRaw = localStorage.getItem("user");
        const cu = cuRaw ? JSON.parse(cuRaw) : null;
        if (cu && cu.id === user.id) {
          const next = {
            ...cu,
            name: profileData.user.name,
            username: profileData.user.username,
            email: profileData.user.email,
          };
          localStorage.setItem("user", JSON.stringify(next));
          window.dispatchEvent(new Event("user-updated"));
        }
      } catch (_) {}
      setEditingBio(false);
      setBioMsg(
        avatarChanged
          ? tt("savedWithAvatar") || "Saved (bio + avatar)"
          : tt("saved") || "Saved"
      );
      setTimeout(() => setBioMsg(null), 2200);
    } catch (e) {
      setBioMsg("Error saving");
    } finally {
      setUploadingAvatar(false);
      setBioSaving(false);
    }
  }, [
    canEditBio,
    user,
    socialErrors,
    identityErrors,
    hideEmail,
    hideMobile,
    hideAddress,
    hideLocation,
    mobileDraft,
    bioDraft,
    addressDraft,
    socialsDraft,
    locationDraft,
    nameDraft,
    usernameDraft,
    emailDraft,
    stagedAvatarFile,
    stagedAvatarPreview,
    sanitizeSocials,
  ]);

  const handleSocialsSave = useCallback(async () => {
    if (!canEditBio || !user) return;
    if (Object.keys(socialErrors).length) return;
    setBioSaving(true);
    setBioMsg(null);
    try {
      const base = getAPIBaseURL();
      const token = localStorage.getItem("token");
      const sanitized = sanitizeSocials(socialsDraft);
      const res = await fetch(`${base}/users/${user.id}/profile`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ socials: sanitized }),
      });
      if (!res.ok) throw new Error("socials_save_failed");
      const data = await res.json();
      setUser((prev) =>
        prev ? { ...prev, socials: data.user.socials } : prev
      );
      setEditingSocials(false);
      setBioMsg(tt("saved") || "Saved");
      setTimeout(() => setBioMsg(null), 1800);
    } catch (_) {
      setBioMsg("Error saving");
    } finally {
      setBioSaving(false);
    }
  }, [canEditBio, user, socialsDraft, socialErrors, sanitizeSocials]);

  // Password change function
  const handlePasswordChange = useCallback(async () => {
    if (!user) return;
    
    // Validation
    if (!passwordData.currentPassword) {
      setPasswordError("Current password is required");
      return;
    }
    if (!passwordData.newPassword) {
      setPasswordError("New password is required");
      return;
    }
    if (passwordData.newPassword.length < 8) {
      setPasswordError("Password must be at least 8 characters");
      return;
    }
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError("New passwords do not match");
      return;
    }

    setPasswordError("");
    setChangingPassword(true);

    try {
      const base = getAPIBaseURL();
      const token = localStorage.getItem("token");
      
      // First verify current password by logging in
      const loginRes = await fetch(`${base}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user: user.email || user.username,
          password: passwordData.currentPassword
        })
      });

      if (!loginRes.ok) {
        setPasswordError("Current password is incorrect");
        return;
      }

      // Change password
      const changeRes = await fetch(`${base}/auth/password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          user: user.email || user.username,
          newPassword: passwordData.newPassword
        })
      });

      if (!changeRes.ok) {
        const data = await changeRes.json();
        setPasswordError(data.error || "Failed to change password");
        return;
      }

      setPasswordSuccess("Password changed successfully!");
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
      });
      setChangingPassword(false);
      setPasswordDialogOpen(false);
      
      // Clear success message after 3 seconds
      setTimeout(() => setPasswordSuccess(""), 3000);
      
    } catch (error) {
      setPasswordError("An error occurred. Please try again.");
      setChangingPassword(false);
    }
  }, [user, passwordData]);

  // Clear password data when dialog closes
  const handleClosePasswordDialog = () => {
    setPasswordDialogOpen(false);
    setPasswordData({
      currentPassword: "",
      newPassword: "",
      confirmPassword: ""
    });
    setPasswordError("");
    setPasswordSuccess("");
    setChangingPassword(false);
  };

  // Sync draft when user changes or edit dialog closes
  useEffect(() => {
    if (user && user.bio !== undefined && !editingBio) {
      setBioDraft(user.bio || "");
    }
  }, [user, editingBio]);
  useEffect(() => {
    if (user && !editingBio) {
      // Normalize address to structured shape
      if (
        user.address &&
        typeof user.address === "object" &&
        !Array.isArray(user.address)
      ) {
        setAddressDraft({
          country: user.address.country || "",
          city: user.address.city || "",
          addressLine: user.address.addressLine || "",
        });
      } else {
        setAddressDraft({
          country: "",
          city: "",
          addressLine: formatAddress(user.address) || "",
        });
      }
      setLocationDraft(
        user.location && typeof user.location === "object"
          ? { lat: user.location.lat ?? null, lng: user.location.lng ?? null }
          : { lat: null, lng: null }
      );
      setNameDraft(user.name || "");
      setUsernameDraft(user.username || "");
      setUserTypeDraft(String(user.type) === "legal" ? "legal" : "real");
      setEmailDraft(user.email || "");
      setMobileDraft(user.mobile || "");
      setHideEmail(user.hideEmail || false);
      setHideMobile(user.hideMobile || false);
      setHideAddress(user.hideAddress || false);
      setHideLocation(user.hideLocation || false);
      const s = user.socials || {};
      setSocialsDraft({
        website: s.website || "",
        linkedin: s.linkedin || "",
        github: s.github || "",
        twitter: s.twitter || "",
        instagram: s.instagram || "",
        telegram: s.telegram || "",
      });
      setSocialErrors({});
      setIdentityErrors({});
    }
  }, [user, editingBio]);
  // Validate name/username/email drafts
  useEffect(() => {
    const errs = {};
    const nm = (nameDraft || "").trim();
    const un = (usernameDraft || "").trim();
    const em = (emailDraft || "").trim();
    if (!nm) errs.name = tt("required") || "Required";
    if (!un) errs.username = tt("required") || "Required";
    else if (!/^[a-zA-Z0-9_.-]+$/.test(un))
      errs.username = tt("invalidUsername") || "Invalid username format";
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!em || !emailRe.test(em)) errs.email = tt("invalidEmail") || "Invalid";
    setIdentityErrors(errs);
  }, [nameDraft, usernameDraft, emailDraft]);
  useEffect(() => {
    const errs = {};
    const urlish = (v) => /https?:\/\//i.test(v) || /\./.test(v);
    for (const [k, raw] of Object.entries(socialsDraft)) {
      const v = (raw || "").trim();
      if (!v) continue;
      if (/\s/.test(v)) {
        errs[k] = tt("noSpaces") || "No spaces";
        continue;
      }
      if (k === "website" && !urlish(v))
        errs[k] = tt("invalidUrl") || "Invalid URL";
      if (k === "github" && /[^a-z0-9-]/i.test(v) && !urlish(v))
        errs[k] = tt("invalid") || "Invalid";
      if ((k === "twitter" || k === "instagram") && /[^@a-z0-9._]/i.test(v)) {
        const vv = v.replace(/^@+/, "");
        if (!vv || /[^a-z0-9._]/i.test(vv)) errs[k] = tt("invalid") || "Invalid";
      }
      if (k === "telegram") {
        // Accept @handle, handle, t.me/handle, or full URL
        if (/^https?:\/\//i.test(v)) {
          // assume valid URL
        } else if (/^t\.me\//i.test(v)) {
          const h = v.replace(/^t\.me\//i, "");
          if (!h || /[^a-z0-9_]/i.test(h)) errs[k] = tt("invalid") || "Invalid";
        } else {
          const h = v.replace(/^@+/, "");
          if (!h || /[^a-z0-9_]/i.test(h)) errs[k] = tt("invalid") || "Invalid";
        }
      }
    }
    setSocialErrors(errs);
  }, [socialsDraft]);
  // Activity description local edits { [activityId]: string }
  const [activityDescDrafts, setActivityDescDrafts] = useState({});
  const activityDescTimers = useRef({});
  const savingActivityDesc = useRef({}); // { [activityId]: boolean }

  const saveActivityDescription = useCallback(
    async (activity, text) => {
      if (!activity?.id) return;
      try {
        savingActivityDesc.current[activity.id] = true;
        const base = getAPIBaseURL();
        const res = await fetch(`${base}/activitys/${activity.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ description: text ?? "" }),
        });
        if (!res.ok) throw new Error("desc_save_failed");
        const data = await res.json();
        // reflect in local activities state
        setActivities((prev) =>
          prev.map((a) =>
            a.id === activity.id
              ? { ...a, description: data.activity?.description ?? text }
              : a
          )
        );
      } catch (_) {
        // optionally could set an error state
      } finally {
        savingActivityDesc.current[activity.id] = false;
      }
    },
    [setActivities]
  );

  const scheduleActivityDescSave = useCallback(
    (activity, nextVal) => {
      if (!activity?.id) return;
      const id = activity.id;
      // clear existing timer
      if (activityDescTimers.current[id]) {
        clearTimeout(activityDescTimers.current[id]);
      }
      activityDescTimers.current[id] = setTimeout(() => {
        saveActivityDescription(activity, nextVal);
        delete activityDescTimers.current[id];
      }, 600);
    },
    [saveActivityDescription]
  );

  // Map projectId -> activities involving this user (computed once activities/user loaded)
  const activitiesByProject = useMemo(() => {
    if (!user || !Array.isArray(activities)) return {};
    const uid = String(user.id);
    const idOrAliasMatch = (val) => {
      if (!val) return false;
      const s = String(val).trim();
      return (
        s === uid || s === user.email || (user.username && s === user.username)
      );
    };
    const deriveRoles = (a) => {
      const roles = [];

      // Get roles from assignments array (excluding creator)
      if (Array.isArray(a.assignments)) {
        a.assignments.forEach((assignment) => {
          const matches =
            idOrAliasMatch(assignment.targetUserId) ||
            idOrAliasMatch(assignment.targetEmail);
          if (matches && assignment.role) {
            const role = String(assignment.role).toLowerCase();
            // Skip creator role
            if (role !== "creator") {
              roles.push(assignment.role);
            }
          }
        });
      }

      // Fallback to old fields if no assignments
      if (roles.length === 0) {
        if (idOrAliasMatch(a.client)) roles.push("Coordinator");
        if (
          Array.isArray(a.assignment?.clientId) &&
          a.assignment.clientId.some((cid) => idOrAliasMatch(cid))
        ) {
          roles.push("Assignee");
        }
      }

      return Array.from(new Set(roles));
    };
    const map = {};
    for (const a of activities) {
      if (!a || !a.projectID) continue;
      let roles = deriveRoles(a);
      // If no explicit activity-level role, check tasks for involvement
      if (!roles.length) {
        const taskArr = a?.schedule?.tasks || [];
        const involvedViaTask = taskArr.some((t) =>
          (Array.isArray(t.assignees) ? t.assignees : []).some((ass) => {
            if (typeof ass === "string" || typeof ass === "number") {
              return idOrAliasMatch(ass);
            }
            return idOrAliasMatch(
              ass?.id || ass?.userId || ass?.email || ass?.username
            );
          })
        );
        if (involvedViaTask) {
          roles = ["Task Contributor"]; // synthetic role for task-only link
        }
      }
      if (!roles.length) continue; // still skip if no relation at all
      const pid = a.projectID;
      if (!map[pid]) map[pid] = [];
      map[pid].push({ activity: a, roles });
    }
    Object.keys(map).forEach((k) => {
      map[k].sort((A, B) => {
        const a = A.activity;
        const b = B.activity;
        const da = new Date(a.startDate || a.schedule?.plannedStartDate || 0);
        const db = new Date(b.startDate || b.schedule?.plannedStartDate || 0);
        return da - db;
      });
    });
    return map;
  }, [activities, user]);

  // Debounced auto-save for stakeholder notes per project
  const notesSaveTimers = useRef({}); // { [projectId]: { timerId, stakeholderId, notes } }
  const saveStakeholderNotes = useCallback(
    async (projectId, stakeholderId, notes) => {
      const base = getAPIBaseURL();
      const res = await fetch(
        `${base}/projects/${projectId}/stakeholders/${stakeholderId}/notes`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(notes),
        }
      );
      if (!res.ok) throw new Error("save_notes_failed");
      const data = await res.json();
      // update local projects state with saved stakeholder notes
      setProjects((prev) =>
        prev.map((proj) =>
          proj.id === projectId
            ? {
                ...proj,
                stakeholders: (proj.stakeholders || []).map((s) =>
                  s.id === stakeholderId
                    ? {
                        ...s,
                        responsibilities: data?.stakeholder?.responsibilities || "",
                        achievements: data?.stakeholder?.achievements || "",
                        skillsTools: data?.stakeholder?.skillsTools || "",
                      }
                    : s
                ),
              }
            : proj
        )
      );
    },
    [setProjects]
  );
  const scheduleNotesSave = useCallback(
    (p, stakeholderRow, notes) => {
      if (!p?.id || !stakeholderRow?.id) return;
      // clear previous timer if any
      const pending = notesSaveTimers.current[p.id];
      if (pending?.timerId) {
        clearTimeout(pending.timerId);
      }
      setSavingNotesFor(p.id);
      const timerId = setTimeout(async () => {
        try {
          await saveStakeholderNotes(p.id, stakeholderRow.id, notes);
        } catch (e) {
          // optional: could log error
        } finally {
          delete notesSaveTimers.current[p.id];
          setSavingNotesFor(null);
        }
      }, 500);
      notesSaveTimers.current[p.id] = {
        timerId,
        stakeholderId: stakeholderRow.id,
        notes,
      };
    },
    [saveStakeholderNotes]
  );

  const flushAllPendingNoteSaves = useCallback(async () => {
    const entries = Object.entries(notesSaveTimers.current);
    for (const [pid, obj] of entries) {
      if (obj?.timerId) clearTimeout(obj.timerId);
      try {
        if (obj?.stakeholderId && obj?.notes) {
          await saveStakeholderNotes(pid, obj.stakeholderId, obj.notes);
        }
      } catch (_) {
        // ignore
      } finally {
        delete notesSaveTimers.current[pid];
      }
    }
    setSavingNotesFor(null);
  }, [saveStakeholderNotes]);

  // Debounced geocoding when Country/City/Address Line change in edit mode
  useEffect(() => {
    if (!editingBio) return;
    if (suppressAddrGeocodeRef.current) return;
    const line = (addressDraft?.addressLine || "").trim();
    const city = (addressDraft?.city || "").trim();
    const country = (addressDraft?.country || "").trim();
    const parts = [];
    if (line) parts.push(line);
    if (city) parts.push(city);
    if (country) parts.push(country);
    const q = parts.join(", ");
    if (!q) return;
    if (addressGeocodeTimer.current) clearTimeout(addressGeocodeTimer.current);
    addressGeocodeTimer.current = setTimeout(async () => {
      try {
        const ccEnv = process.env.REACT_APP_GEOCODE_COUNTRY;
        const cc = ccEnv ? `&countrycodes=${encodeURIComponent(ccEnv)}` : "";
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1${cc}&q=${encodeURIComponent(
          q
        )}`;
        const res = await fetch(url, {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const top = data[0];
          const lat = Number(top.lat);
          const lng = Number(top.lon);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            setLocationDraft({ lat, lng });
          }
        }
      } catch (_) {
        // ignore
      }
    }, 800);
    return () => {
      if (addressGeocodeTimer.current)
        clearTimeout(addressGeocodeTimer.current);
    };
  }, [
    editingBio,
    addressDraft?.country,
    addressDraft?.city,
    addressDraft?.addressLine,
  ]);

  const doSaveParticipation = useCallback(
    async (p, stakeholderRow, newStart, newEnd, projMin, projMax) => {
      // Basic order check
      if (newStart && newEnd && new Date(newEnd) < new Date(newStart)) {
        setParticipationMsg(tt("endBeforeStart") || "End date before start date");
        return;
      }
      // Project bounds validation
      const within = (val) => {
        if (!val) return true;
        const d = new Date(val);
        if (projMin && d < new Date(projMin)) return false;
        if (projMax && d > new Date(projMax)) return false;
        return true;
      };
      if (!within(newStart) || !within(newEnd)) {
        setParticipationMsg(tt("datesMustBeWithinProject") || "Dates must be within project range");
        return;
      }

      setSavingParticipation(p.id);
      setParticipationMsg(null);
      try {
        const base = getAPIBaseURL();
        const res = await fetch(
          `${base}/projects/${p.id}/stakeholders/${stakeholderRow.id}/participation`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              participationStart: newStart,
              participationEnd: newEnd,
            }),
          }
        );
        if (!res.ok) throw new Error("save_failed");
        const data = await res.json();
        setProjects((prev) =>
          prev.map((proj) => {
            if (proj.id !== p.id) return proj;
            return {
              ...proj,
              stakeholders: (proj.stakeholders || []).map((s) =>
                s.id === stakeholderRow.id
                  ? {
                      ...s,
                      participationStart: data?.stakeholder?.participationStart,
                      participationEnd: data?.stakeholder?.participationEnd,
                    }
                  : s
              ),
            };
          })
        );
        setParticipationMsg(tt("saved") || "Saved");
      } catch (e) {
        setBioMsg("Error saving");
      } finally {
        setSavingParticipation(null);
        setTimeout(() => setParticipationMsg(null), 2500);
      }
    },
    [setProjects]
  );

  // Select avatar locally (staged, not uploaded yet)
  const handleAvatarChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    // Basic type guard: only images
    if (file.type && !/^image\//i.test(file.type)) {
      setAvatarError("لطفاً یک فایل تصویری انتخاب کنید");
      return;
    }
    // Some formats like HEIC/HEIF are not previewable in many browsers
    const nameLc = (file.name || "").toLowerCase();
    if (/\.(heic|heif)$/i.test(nameLc) || /heic|heif/i.test(file.type || "")) {
      setStagedAvatarFile(file);
      setStagedAvatarPreview(null);
      setAvatarError(
        "پیش‌نمایش این فرمت (HEIC/HEIF) در مرورگر ممکن نیست؛ با ذخیره به WEBP تبدیل می‌شود"
      );
      try {
        e.target.value = "";
      } catch (_) {}
      return;
    }
    setAvatarError(null);
    // Revoke old preview if exists
    if (stagedAvatarPreview) URL.revokeObjectURL(stagedAvatarPreview);
    setStagedAvatarFile(file);
    try {
      const reader = new FileReader();
      reader.onload = () => {
        setStagedAvatarPreview(reader.result);
      };
      reader.onerror = () => {
        // Fallback to object URL
        try {
          const url = URL.createObjectURL(file);
          setStagedAvatarPreview(url);
        } catch (_) {
          setAvatarError("پیش‌نمایش تصویر ممکن نشد");
        }
      };
      reader.readAsDataURL(file);
    } catch (_) {
      // Ultimate fallback
      try {
        const url = URL.createObjectURL(file);
        setStagedAvatarPreview(url);
      } catch (_) {
        setAvatarError("پیش‌نمایش تصویر ممکن نشد");
      }
    }
    // Allow selecting the same file again later
    try {
      e.target.value = "";
    } catch (_) {}
  };

  // Revert staged avatar (used when cancelling bio edit)
  const revertStagedAvatar = () => {
    if (stagedAvatarPreview) URL.revokeObjectURL(stagedAvatarPreview);
    setStagedAvatarFile(null);
    setStagedAvatarPreview(null);
    setAvatarError(null);
  };

  const triggerAvatarSelect = useCallback(() => {
    if (!editingBio || uploadingAvatar) return;
    try {
      avatarFileInputRef.current && avatarFileInputRef.current.click();
    } catch (_) {}
  }, [editingBio, uploadingAvatar]);

  const onAvatarKeyDown = useCallback(
    (e) => {
      if (!editingBio) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        triggerAvatarSelect();
      }
    },
    [editingBio, triggerAvatarSelect]
  );

  // load core user
  useEffect(() => {
    let cancelled = false;
    async function loadUser() {
      setLoading(true);
      try {
        const res = await apiFetch(`/users/${id}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        
        // Fetch following/followers data separately if not present
        if (!data.following || !data.followers) {
          try {
            const [followingRes, followersRes] = await Promise.all([
              apiFetch(`/users/${id}/following`),
              apiFetch(`/users/${id}/followers`)
            ]);
            
            if (followingRes.ok) {
              const followingData = await followingRes.json();
              data.following = Array.isArray(followingData) ? followingData.map(u => u.id) : [];
            }
            
            if (followersRes.ok) {
              const followersData = await followersRes.json();
              data.followers = Array.isArray(followersData) ? followersData.map(u => u.id) : [];
            }
          } catch (error) {
            console.error("Failed to fetch following/followers:", error);
          }
        }
        
        if (!cancelled) setUser(data);
      } catch (e) {
        if (!cancelled) setError(e.message || String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadUser();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // load related entities once user object is available
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function loadRelated() {
      setFetchingRelated(true);
      try {
        let projsRes;
        let usedPublicFallback = false;
        try {
          projsRes = await apiFetch(`/projects`); // authenticated path
          if (projsRes.status === 401 || projsRes.status === 403) {
            throw new Error("unauthorized_projects");
          }
        } catch (err) {
          // fallback to public list
          projsRes = await apiFetch(`/public/projects`);
          usedPublicFallback = true;
        }
        // Add similar fallback for other entities
        const fetchWithFallback = async (primary, pub) => {
          try {
            const r = await apiFetch(primary);
            if (r.status === 401 || r.status === 403) throw new Error("unauth");
            return { res: r, publicUsed: false };
          } catch (_) {
            const r2 = await apiFetch(pub);
            return { res: r2, publicUsed: true };
          }
        };
        // Activities can be served under /activities or /activitys; try a sequence
        const tryActivities = async () => {
          const candidates = [
            `/activities`,
            `/activitys`,
            `/public/activities`,
            `/public/activitys`,
          ];
          for (const url of candidates) {
            try {
              const r = await apiFetch(url);
              if (r.ok) return { res: r };
            } catch (_) {}
          }
          // Final fallback: public projects (empty array shape)
          return { res: new Response(JSON.stringify([]), { status: 200 }) };
        };
        const [actsF, resourcesF, usersF] = await Promise.all([
          tryActivities(),
          fetchWithFallback(`/resources`, `/public/resources`),
          fetchWithFallback(`/users`, `/public/users`),
        ]);
        const safeJson = async (resp) => {
          try {
            return await resp.json();
          } catch (_) {
            return [];
          }
        };
        const [projs, acts, svcs, usr] = await Promise.all([
          safeJson(projsRes),
          safeJson(actsF.res),
          safeJson(resourcesF.res),
          safeJson(usersF.res),
        ]);

        const uid = String(user.id);
        const userMatches = (candidate) => {
          if (!candidate) return false;
          // Primitive id/email/username cases
          if (typeof candidate === "string" || typeof candidate === "number") {
            const val = String(candidate).trim();
            if (
              val &&
              (val === uid ||
                (user.email && val === user.email) ||
                (user.username && val === user.username))
            )
              return true;
          }
          // Object forms
          if (candidate.id && String(candidate.id) === uid) return true;
          if (candidate.userId && String(candidate.userId) === uid) return true;
          if (candidate.email && user.email && candidate.email === user.email)
            return true;
          if (
            candidate.username &&
            user.username &&
            candidate.username === user.username
          )
            return true;
          return false;
        };
        const isUserInObj = (obj) => {
          if (!obj) return false;
          // Direct object refs
          if (userMatches(obj.owner)) return true;
          if (userMatches(obj.seller)) return true;
          if (userMatches(obj.producer)) return true;
          // Scalar id fields (ownerId, sellerId, etc.)
          if (userMatches(obj.ownerId)) return true;
          if (userMatches(obj.sellerId)) return true;
          if (userMatches(obj.producerId)) return true;
          if (userMatches(obj.client)) return true; // some projects store client id
          if (userMatches(obj.creatorId)) return true;
          // Per-role assignment arrays (excluding creator role)
          if (Array.isArray(obj.assignments)) {
            const matched = obj.assignments.some((a) => {
              // Skip creator role
              if (a?.role && a.role.toLowerCase() === "creator") return false;
              return userMatches(a?.targetUserId || a?.targetEmail);
            });
            if (matched) return true;
          }
          if (Array.isArray(obj.stakeholders)) {
            if (obj.stakeholders.some((s) => s?.userId === uid)) return true;
          }
          if (Array.isArray(obj.team)) {
            if (obj.team.some((s) => s?.userId === uid)) return true;
          }
          return false;
        };
        const projectMatch = (p) => isUserInObj(p);
        const resourceMatch = (s) => isUserInObj(s);
        const idOrAliasMatch = (v) =>
          v && (v === uid || v === user.email || v === user.username);
        const userInTaskAssignees = (a) => {
          if (!a?.schedule?.tasks) return false;
          return a.schedule.tasks.some((t) => {
            const arr = Array.isArray(t.assignees) ? t.assignees : [];
            return arr.some((ass) =>
              idOrAliasMatch(
                ass?.id || ass?.userId || ass?.email || ass?.username
              )
            );
          });
        };

        let filteredProjects = projs.filter(projectMatch);

        // If we used public fallback AND got zero filtered results, attempt relaxed heuristic:
        if (
          usedPublicFallback &&
          filteredProjects.length === 0 &&
          projs.length > 0
        ) {
          // Heuristic: if any stakeholder userId OR client matches loosely (case-insensitive contains) the user's email/name
          const needle = (
            user.email ||
            user.username ||
            String(uid)
          ).toLowerCase();
          filteredProjects = projs.filter((p) => {
            if (!p) return false;
            if (p.client && String(p.client) === uid) return true;
            if (
              Array.isArray(p.stakeholders) &&
              p.stakeholders.some((s) => String(s.userId) === uid)
            )
              return true;
            if (
              Array.isArray(p.team) &&
              p.team.some((s) => String(s.userId) === uid)
            )
              return true;
            if (p.creatorId && String(p.creatorId) === uid) return true;
            // Check assignments array for project roles
            if (
              Array.isArray(p.assignments) &&
              p.assignments.some(
                (a) => a.targetUserId === uid || a.targetEmail === user.email
              )
            )
              return true;
            // loose check
            if (
              Array.isArray(p.stakeholders) &&
              p.stakeholders.some((s) =>
                (s.name || "").toLowerCase().includes(needle)
              )
            )
              return true;
            if (
              Array.isArray(p.team) &&
              p.team.some((s) =>
                (s.name || "").toLowerCase().includes(needle)
              )
            )
              return true;
            return false;
          });
        }
        setAllProjectsCount(filteredProjects.length);
        const filteredResources = svcs.filter(resourceMatch);
        const filteredActivities = acts.filter(
          (a) => isUserInObj(a) || userInTaskAssignees(a)
        );
        // Include projects that host user's activities/tasks, even if not directly matched above
        const byId = (list) => {
          const map = new Map();
          list.forEach((p) => map.set(String(p.id), p));
          return map;
        };
        const filteredMap = byId(filteredProjects);
        const projsMap = byId(projs);
        const getPid = (a) =>
          String(a.projectID || a.projectId || a.projectid || "");
        filteredActivities.forEach((a) => {
          const pid = getPid(a);
          if (!pid) return;
          if (!filteredMap.has(pid) && projsMap.has(pid)) {
            filteredMap.set(pid, projsMap.get(pid));
          }
        });
        const finalProjects = Array.from(filteredMap.values());
        // Get tasks from ALL activities and filter by user assignee
        const activityTasks = acts
          .flatMap((a) =>
            a?.schedule?.tasks
              ? a.schedule.tasks.map((t) => ({
                  ...t,
                  _activityId: a.id,
                  _activityName: a.activityname,
                }))
              : []
          )
          .filter((t) => {
            // Filter tasks to only include those assigned to this user
            const arr = Array.isArray(t.assignees) ? t.assignees : [];
            return arr.some((ass) => {
              if (typeof ass === "string" || typeof ass === "number") {
                return idOrAliasMatch(String(ass));
              }
              return idOrAliasMatch(
                ass?.id || ass?.userId || ass?.email || ass?.username
              );
            });
          });

        if (!cancelled) {
          setProjects(finalProjects);
          setActivities(filteredActivities);
          setAllActivities(acts); // Store all activities for task lookup
          setResources(filteredResources);
          setTasks(activityTasks);
          // Remove setAllUsers here - it's already set by the dedicated useEffect
        }
      } catch (e) {
        // swallow
      } finally {
        if (!cancelled) setFetchingRelated(false);
      }
    }
    loadRelated();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Cross-page sync: when assignment masking changes in inbox/settings, update resources
  useEffect(() => {
    const unsubscribe = subscribe(SYNC_KEYS.ASSIGNMENT_CHANGED, (payload) => {
      try {
        if (!payload) return;
        const {
          collection,
          entityId,
          role,
          masking: newMasking,
          targetEmail,
        } = payload;

        // Update resources
        if (collection === "resources") {
          setResources((prev) =>
            prev.map((mat) => {
              if (String(mat.id) !== String(entityId)) return mat;
              const updated = { ...mat };
              if (!Array.isArray(updated.assignments)) updated.assignments = [];
              const idx = updated.assignments.findIndex(
                (a) =>
                  a?.role === role &&
                  ((targetEmail &&
                    String(a.targetEmail || "").toLowerCase() ===
                      targetEmail.toLowerCase()) ||
                    (payload.targetUserId &&
                      String(a.targetUserId) === String(payload.targetUserId)))
              );
              if (idx !== -1) {
                updated.assignments[idx] = {
                  ...updated.assignments[idx],
                  masking: newMasking,
                };
              }
              return updated;
            })
          );
        }
      } catch (err) {}
    });
    return unsubscribe;
  }, []);

  const stats = useMemo(() => {
    // Count projects that would actually be displayed in Work Experiences
    // Use the same logic as Work Experiences rendering
    const viewer = currentUser;
    const canSeePrivate = isViewerAuthorizedForPrivate(viewer, user);
    const allowedVisibility = new Set(["public", "private"]);
    const allowedRoleStatus = new Set(["public", "private", "pending", "masked", "rejected"]);

    const visibleProjectsCount = projects.filter((p) => {
      // Project-level visibility must be public or private (exclude hidden)
      const projVis = normVisibility(p?.visibility);
      if (!allowedVisibility.has(projVis)) {
        return false;
      }

      const userStakeholders = [
        ...(Array.isArray(p.stakeholders) ? p.stakeholders.filter((s) => s.userId === user.id) : []),
        ...(Array.isArray(p.team) ? p.team.filter((s) => s.userId === user.id) : [])
      ];
      const qualifyingStakeholders = userStakeholders.filter((s) => {
        const sst = normAssignStatus(s?.assignment?.masking);
        return (
          allowedRoleStatus.has(sst) ||
          (sst === "private" && canSeePrivate)
        );
      });
      const hasQualifyingStakeholder = qualifyingStakeholders.length > 0;

      const getPid = (a) => String(a.projectID || a.projectId || a.projectid || "");
      const actsForProject = (activities || []).filter((a) => getPid(a) === String(p.id));

      const hasQualifyingActRoles = actsForProject.some((act) => {
        const visOk = allowedVisibility.has(normVisibility(act?.visibility));
        if (!visOk) return false;
        const arr = Array.isArray(act?.assignments) ? act.assignments : [];
        return arr.some((a) => {
          if (a?.role && a.role.toLowerCase() === "creator") return false;
          const status = normAssignStatus(a?.masking);
          if (!allowedRoleStatus.has(status)) return false;
          if (status === "private" && !canSeePrivate) return false;
          return matchAssignmentToUser(a, user);
        });
      });

      const allowByStatus = hasQualifyingStakeholder || hasQualifyingActRoles;
      return allowByStatus;
    }).length;

    // Count activities that would actually be displayed in Work Experiences
    // Only count activities that belong to visible projects and have qualifying roles
    const visibleActivityIds = new Set();
    projects.filter((p) => {
      // Project-level visibility must be public or private (exclude hidden)
      const projVis = normVisibility(p?.visibility);
      if (!allowedVisibility.has(projVis)) {
        return false;
      }

      const userStakeholders = [
        ...(Array.isArray(p.stakeholders) ? p.stakeholders.filter((s) => s.userId === user.id) : []),
        ...(Array.isArray(p.team) ? p.team.filter((s) => s.userId === user.id) : [])
      ];
      const qualifyingStakeholders = userStakeholders.filter((s) => {
        const sst = normAssignStatus(s?.assignment?.masking);
        return (
          allowedRoleStatus.has(sst) ||
          (sst === "private" && canSeePrivate)
        );
      });
      const hasQualifyingStakeholder = qualifyingStakeholders.length > 0;

      const getPid = (a) => String(a.projectID || a.projectId || a.projectid || "");
      const actsForProject = (activities || []).filter((a) => getPid(a) === String(p.id));

      const hasQualifyingActRoles = actsForProject.some((act) => {
        const visOk = allowedVisibility.has(normVisibility(act?.visibility));
        if (!visOk) return false;
        const arr = Array.isArray(act?.assignments) ? act.assignments : [];
        return arr.some((a) => {
          if (a?.role && a.role.toLowerCase() === "creator") return false;
          const status = normAssignStatus(a?.masking);
          if (!allowedRoleStatus.has(status)) return false;
          if (status === "private" && !canSeePrivate) return false;
          return matchAssignmentToUser(a, user);
        });
      });

      const allowByStatus = hasQualifyingStakeholder || hasQualifyingActRoles;
      if (!allowByStatus) return false;

      // If project is visible, add qualifying activities
      actsForProject.forEach((act) => {
        const visOk = allowedVisibility.has(normVisibility(act?.visibility));
        if (!visOk) return;
        const arr = Array.isArray(act?.assignments) ? act.assignments : [];
        const hasQualifyingRole = arr.some((a) => {
          if (a?.role && a.role.toLowerCase() === "creator") return false;
          const status = normAssignStatus(a?.masking);
          if (!allowedRoleStatus.has(status)) return false;
          if (status === "private" && !canSeePrivate) return false;
          return matchAssignmentToUser(a, user);
        });
        if (hasQualifyingRole) {
          visibleActivityIds.add(act.id);
        }
      });

      return true;
    });

    // Count resources that would actually be displayed in Resources tab
    // Only count resources that have qualifying roles (not just creator role)
    const visibleResourcesCount = resources.filter((s) => {
      const uid = String(user.id || "");
      const emailLc = String(user.email || "").toLowerCase();
      const unameLc = String(user.username || "").toLowerCase();
      const matchTarget = (t) => {
        if (t == null) return false;
        const s = String(t).toLowerCase();
        return (
          (!!uid && s === uid) ||
          (!!emailLc && s === emailLc) ||
          (!!unameLc && s === unameLc)
        );
      };
      const arr = Array.isArray(s.assignments) ? s.assignments : [];
      const hasQualifyingRole = arr.some((a) => {
        if (matchTarget(a?.targetUserId) || matchTarget(a?.targetEmail)) {
          if (a?.role) {
            const role = String(a.role).toLowerCase();
            if (role === "creator") return false;
            return true;
          }
        }
        return false;
      });
      const hasProviderRole = matchTarget(s.provider) || matchTarget(s.providerId);
      return hasQualifyingRole || hasProviderRole;
    }).length;

    return {
      [t("projects") || "projects"]: visibleProjectsCount,
      [t("activities") || "activities"]: visibleActivityIds.size,
      [t("resources") || "resources"]: visibleResourcesCount,
      [t("tasks") || "tasks"]: tasks.length,
    };
  }, [projects, activities, resources, tasks, user, currentUser]);

  // Conversation popup state (message the profile user)
  const currentLocale = getLocale();
  const isRTL = currentLocale === "fa";
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMsgs, setChatMsgs] = useState([]);
  const [chatText, setChatText] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);

  // Task assignment dialog state
  const [assignTaskOpen, setAssignTaskOpen] = useState(false);
  const chatListRef = useRef(null);
  const chatScrollToBottom = useCallback(() => {
    try {
      const el = chatListRef.current;
      if (!el) return;
      el.scrollTop = el.scrollHeight;
    } catch {}
  }, []);
  const fetchThread = useCallback(async () => {
    if (!user?.id) return;
    setChatLoading(true);
    try {
      const res = await apiFetch(`/messages/with/${user.id}`);
      const data = await res.json();
      setChatMsgs(Array.isArray(data) ? data : []);
    } catch (_) {
    } finally {
      setChatLoading(false);
      setTimeout(chatScrollToBottom, 0);
    }
  }, [user?.id, chatScrollToBottom]);
  useEffect(() => {
    if (!chatOpen) return;
    fetchThread();
    const iv = setInterval(fetchThread, 8000);
    return () => clearInterval(iv);
  }, [chatOpen, fetchThread]);
  useEffect(() => {
    if (chatOpen) setTimeout(chatScrollToBottom, 0);
  }, [chatMsgs, chatOpen, chatScrollToBottom]);
  const sendMessage = useCallback(async () => {
    if (!user?.id) return;
    const text = (chatText || "").trim();
    if (!text) return;
    setChatText("");
    try {
      await apiFetch(`/messages/with/${user.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      await fetchThread();
    } catch (_) {}
  }, [user?.id, chatText, fetchThread]);

  const sendWithAttachments = useCallback(async () => {
    if (!user?.id || !selectedFiles.length) return;
    try {
      const fd = new FormData();
      for (const f of selectedFiles) fd.append("files", f);
      if (chatText && chatText.trim()) fd.append("text", chatText.trim());
      setChatText("");
      setSelectedFiles([]);
      previewUrls.forEach((url) => {
        if ((url.type === "image" || url.type === "video") && url.url) {
          URL.revokeObjectURL(url.url);
        }
      });
      setPreviewUrls([]);
      await apiFetch(`/messages/with/${user.id}/attachments`, {
        method: "POST",
        body: fd,
      });
      await fetchThread();
    } catch (err) {
      console.error("Upload failed:", err);
    }
  }, [user?.id, chatText, selectedFiles, previewUrls, fetchThread]);

  // Helper maps for quick lookup
  const activityById = useMemo(() => {
    const m = new Map();
    (activities || []).forEach((a) => a?.id != null && m.set(String(a.id), a));
    return m;
  }, [activities]);
  const projectById = useMemo(() => {
    const m = new Map();
    (projects || []).forEach((p) => p?.id != null && m.set(String(p.id), p));
    return m;
  }, [projects]);

  // Helper to render activity/project lists with "show more"
  const renderList = useCallback((items, type, entityId) => {
    if (!items || !items.length) return <span>-</span>;
    const max = 2;
    const shown = items.slice(0, max);
    const more = items.length - shown.length;
    return (
      <>
        {shown.map((it, idx) => (
          <React.Fragment
            key={
              (it.id || it.projectname || it.activityname || idx) + "-" + type
            }
          >
            {type === "act" ? (
              <a className={styles.inlineLink} href={`/activitys/${it.id}`}>
                {it.activityname || it.id}
              </a>
            ) : (
              <a className={styles.inlineLink} href={`/projects/${it.id}`}>
                {it.projectname || it.id}
              </a>
            )}
            {idx < shown.length - 1 ? <span>,</span> : null}
          </React.Fragment>
        ))}
        {more > 0 && <span> (+{more})</span>}
      </>
    );
  }, []);

  // Derive user roles for a resource

  const rolesForResource = useCallback(
    (resource) => {
      if (!resource || !user) return [];
      const uid = String(user.id || "");
      const emailLc = String(user.email || "").toLowerCase();
      const unameLc = String(user.username || "").toLowerCase();
      const matchTarget = (t) => {
        if (t == null) return false;
        const s = String(t).toLowerCase();
        return (
          (!!uid && s === uid) ||
          (!!emailLc && s === emailLc) ||
          (!!unameLc && s === unameLc)
        );
      };
      const pushUnique = (arr, item) => {
        const key = `${item.role}|${item.status}`;
        if (!arr.some((x) => `${x.role}|${x.status}` === key)) arr.push(item);
      };
      const out = [];
      // assignments (skip creator role)
      const arr = Array.isArray(resource.assignments) ? resource.assignments : [];
      arr.forEach((a) => {
        if (matchTarget(a?.targetUserId) || matchTarget(a?.targetEmail)) {
          if (a?.role) {
            const role = String(a.role).toLowerCase();
            // Skip creator role
            if (role === "creator") return;
            const status = normAssignStatus(a?.masking) || "public";
            pushUnique(out, { role, status });
          }
        }
      });
      // direct fields (for resources: provider instead of owner/seller/producer)
      if (matchTarget(resource.provider) || matchTarget(resource.providerId)) {
        if (!out.some((x) => x.role === "provider"))
          pushUnique(out, { role: "provider", status: "public" });
      }
      return out;
    },
    [user]
  );

  // Masking rules: decide if current viewer can see a role with given status on an entity
  const canViewerSeeRole = useCallback(
    (status, entity) => {
      const st = String(status || "public").toLowerCase().trim();
      const normalized = st === "accepted" ? "public" : st === "hidden" ? "masked" : st;
      const viewerId = currentUser?.id != null ? String(currentUser.id) : null;
      const viewerIsAdmin = isViewerAdmin;
      const creatorId = entity?.creatorId != null ? String(entity.creatorId) : null;
      const isCreator = !!viewerId && !!creatorId && viewerId === creatorId;
      const isTarget = isAssigneeSelf; // profile user is the assignment target
      // ACL membership: check id/email/username against view/edit lists
      const aclView = Array.isArray(entity?.acl?.view) ? entity.acl.view : [];
      const aclEdit = Array.isArray(entity?.acl?.edit) ? entity.acl.edit : [];
      const tokens = [
        viewerId,
        (currentUser?.email || "").toLowerCase(),
        (currentUser?.username || "").toLowerCase(),
      ]
        .filter(Boolean)
        .map((x) => String(x).toLowerCase());
      const inACL = (aclView.concat(aclEdit) || [])
        .map((x) => String(x).toLowerCase())
        .some((val) => tokens.includes(val));

      switch (normalized) {
        case "public":
          return true;
        case "pending":
          return isCreator || isTarget || viewerIsAdmin;
        case "private":
          return isCreator || isTarget || viewerIsAdmin || inACL;
        case "masked":
          return isTarget || viewerIsAdmin;
        case "rejected":
          return viewerIsAdmin;
        default:
          return true;
      }
    },
    [currentUser?.id, currentUser?.email, currentUser?.username, isViewerAdmin, isAssigneeSelf]
  );

  if (loading) return <div className={styles.loading}>Loading user...</div>;
  if (error) return <div className={styles.error}>Failed: {error}</div>;
  if (!user) return <div className={styles.error}>User not found</div>;

  const apiBase = getAPIBaseURL();
  const buildAvatarSrc = (u) => {
    if (!u) return null;
    const p = u.avatarThumb || u.avatar;
    if (!p) return null;
    const withBase = p.startsWith("/uploads") ? `${apiBase}${p}` : p;
    const ts = u.avatarUpdatedAt || u.updatedAt || u.createdAt || Date.now();
    return `${withBase}?t=${ts}`;
  };

  const avatarSrc = buildAvatarSrc(user);

  return (
    <div className={styles.profileLayout}>
      <aside className={styles.leftSideColumn}>
        {String(user?.type) === "legal" && (
          <div className={styles.sideCard}>
            <div className={styles.sectionHeader}>
              <h3>{t("userList") || "User List"}</h3>
            </div>
            <table className={styles.compactTable}>
              <thead>
                <tr>
                  <th className={styles.colUser}>{t("user") || "User"}</th>
                  <th className={styles.colRole}>{t("role") || "Role"}</th>
                  <th className={styles.colActions}>{t("actions") || "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {(linkedRealUsers || []).length > 0 ? (
                  (linkedRealUsers || []).map((linkedUser, index) => {
                    const isEditing = editLinkedRows[linkedUser.id + '-' + linkedUser.role] || null;
                    const viewerIsAdmin = isViewerAdmin;
                    
                    const beginEdit = () =>
                      setEditLinkedRows((prev) => ({
                        ...prev,
                        [linkedUser.id + '-' + linkedUser.role]: {
                          roleDraft: linkedUser.role,
                          saving: false,
                        },
                      }));
                    
                    const cancelEdit = () =>
                      setEditLinkedRows((prev) => {
                        const next = { ...prev };
                        delete next[linkedUser.id + '-' + linkedUser.role];
                        return next;
                      });
                    
                    const saveEdit = async () => {
                      if (!isEditing) return;
                      setEditLinkedRows((prev) => ({
                        ...prev,
                        [linkedUser.id + '-' + linkedUser.role]: { ...isEditing, saving: true },
                      }));
                      try {
                        // Save role (admin only)
                        if (viewerIsAdmin) {
                          const newRole = isEditing.roleDraft || "";
                          if (linkedUser.role !== newRole) {
                            // Update role in linkedUsers
                            await apiFetch(`/users/${user.id}`, {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ 
                                roles: [newRole],
                                orgId: user.id,
                                targetUserId: linkedUser.id,
                              }),
                            });
                            // Update local state immediately
                            setLinkedRealUsers((prev) => prev.map((x) => (
                              x.id === linkedUser.id && x.role === linkedUser.role ? 
                              { ...x, role: newRole, status: "pending", addedAt: new Date().toISOString() } : x
                            )));
                          }
                        }
                        cancelEdit();
                      } catch (_) {
                        // keep editing state, but clear saving flag
                        setEditLinkedRows((prev) => ({
                          ...prev,
                          [linkedUser.id + '-' + linkedUser.role]: { ...isEditing, saving: false },
                        }));
                        alert(t("saveFailed") || "Save failed");
                      }
                    };
                    
                    const deleteRole = async () => {
                      if (!viewerIsAdmin) return;
                      if (!window.confirm(t("confirmDelete") || "Delete role?")) return;
                      try {
                        const res = await apiFetch(`/users/${user.id}/remove-linked-user`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ targetUserId: linkedUser.id, role: linkedUser.role }),
                        });
                        if (res.ok) {
                          setLinkedRealUsers((prev) => prev.filter((x) => !(x.id === linkedUser.id && x.role === linkedUser.role)));
                          cancelEdit();
                        }
                      } catch (_) {}
                    };
                    
                    return (
                      <tr key={`${linkedUser.id}-${linkedUser.role}`}>
                        <td className={styles.colUser}>
                          <div className={styles.userDisplay}>
                            {(() => {
                              // Check access based on user status and current user role
                              const isAdmin = currentUser?.role === 'admin';
                              const isOwner = currentUser?.id === user?.id || currentUser?.email === user?.email;
                              
                              let hasAccess = false;
                              
                              switch (linkedUser.status) {
                                case 'public':
                                  // Public: everyone can see
                                  hasAccess = true;
                                  break;
                                case 'private':
                                  // Private: only admin and owner can see
                                  hasAccess = isAdmin || isOwner;
                                  break;
                                case 'masked':
                                  // Masked: only admin and owner can see
                                  hasAccess = isAdmin || isOwner;
                                  break;
                                case 'pending':
                                  // Pending: only admin and owner can see
                                  hasAccess = isAdmin || isOwner;
                                  break;
                                case 'rejected':
                                  // Rejected: only admin and owner can see
                                  hasAccess = isAdmin || isOwner;
                                  break;
                                default:
                                  // Unknown status: only admin and owner can see
                                  hasAccess = isAdmin || isOwner;
                              }
                              
                              if (hasAccess) {
                                // Show clickable link
                                return (
                                  <a href={`/users/${linkedUser.id}`} className={styles.inlineLink}>
                                    {getDisplayName(linkedUser, currentUser)}
                                  </a>
                                );
                              } else {
                                // Show nothing for users without access
                                return (
                                  <span style={{ opacity: 0.3 }}>
                                    -
                                  </span>
                                );
                              }
                            })()}
                            {/* Status icons */}
                            {linkedUser.status === 'public' && (
                              <span
                                className={`${styles.statusIcon} ${styles.statusPublic}`}
                                title={t("public") || "public"}
                                style={{ 
                                  marginLeft: '8px', 
                                  fontSize: '12px',
                                  color: '#4caf50',
                                  fontWeight: 'bold'
                                }}
                              >
                                ✓
                              </span>
                            )}
                            {linkedUser.status === 'private' && (
                              <PrivateIcon
                                className={`${styles.statusIcon} ${styles.statusPrivate}`}
                                title={t("private") || "private"}
                                style={{ marginLeft: '8px' }}
                              />
                            )}
                            {linkedUser.status === 'masked' && (
                              <MaskedIcon
                                className={`${styles.statusIcon} ${styles.statusMasked}`}
                                title={t("masked") || "masked"}
                                style={{ marginLeft: '8px' }}
                              />
                            )}
                            {linkedUser.status === 'pending' && (
                              <PendingIcon
                                className={`${styles.statusIcon} ${styles.statusPending}`}
                                title={t("pending") || "pending"}
                                style={{ marginLeft: '8px' }}
                              />
                            )}
                            {linkedUser.status === 'rejected' && (
                              <RejectedIcon
                                className={`${styles.statusIcon} ${styles.statusRejected}`}
                                title={t("rejected") || "rejected"}
                                style={{ marginLeft: '8px' }}
                              />
                            )}
                          </div>
                        </td>
                        <td className={styles.colRole}>
                          {isEditing ? (
                            <input
                              type="text"
                              className={styles.textInput}
                              value={isEditing.roleDraft}
                              onChange={(e) =>
                                setEditLinkedRows((prev) => ({
                                  ...prev,
                                  [linkedUser.id + '-' + linkedUser.role]: { ...isEditing, roleDraft: e.target.value },
                                }))
                              }
                              placeholder={t("role") || "Role"}
                              disabled={!viewerIsAdmin}
                            />
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span>{linkedUser.role}</span>
                            </div>
                          )}
                        </td>
                        <td className={styles.colActions}>
                          {isEditing ? (
                            <div className={styles.rowFlexGap4}>
                              <button
                                className={`${styles.iconBtn} ${styles.success}`}
                                onClick={saveEdit}
                                disabled={isEditing.saving}
                                title={t("save") || "Save"}
                                aria-label="Save linked user"
                              >
                                {isEditing.saving ? "⏳" : "✓"}
                              </button>
                              <button
                                className={`${styles.iconBtn} ${styles.cancel}`}
                                onClick={cancelEdit}
                                disabled={isEditing.saving}
                                title={t("cancel") || "Cancel"}
                                aria-label="Cancel edit"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <div className={styles.rowFlexGap4}>
                              {viewerIsAdmin && (
                                <button
                                  className={`${styles.iconBtn} ${styles.edit}`}
                                  onClick={beginEdit}
                                  title={t("edit") || "Edit"}
                                  aria-label="Edit linked user"
                                >
                                  ✏️
                                </button>
                              )}
                              {viewerIsAdmin && (
                                <button
                                  className={`${styles.iconBtn} ${styles.delete}`}
                                  onClick={deleteRole}
                                  title={t("delete") || "Delete"}
                                  aria-label="Delete role"
                                >
                                  🗑️
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : null}
                {/* Inline add row for linked users (matching other pages) */}
                {viewerCanEditUsers && (
                  <tr key="add-row">
                    <td className={styles.colUser}>
                      <div className={styles.userInputWrapper}>
                        <UserInput
                          key={addRowResetKey}
                          inputName="add-user-inline"
                          placeholder={t("name") || "Name"}
                          preferNameOnly={true}
                          matchByNameOnly={true}
                          initialUsername=""
                          initialEmail={addUserDraft.email}
                          onValueChange={(val) =>
                            setAddUserDraft((prev) => ({
                              ...prev,
                              email: val,
                              selectedUser: null,
                            }))
                          }
                          onUserReady={(usr) =>
                            setAddUserDraft((prev) => ({
                              ...prev,
                              selectedUser: usr
                                ? {
                                  id: usr.id,
                                  email: usr.email,
                                  username: usr.username,
                                }
                                : null,
                              email: (() => {
                                if (usr) {
                                  const nm = String(usr.name || "").trim();
                                  const un = String(usr.username || "").trim();
                                  return nm || un || prev.email;
                                }
                                return prev.email;
                              })(),
                            }))
                          }
                        />
                      </div>
                    </td>
                  <td className={styles.colRole}>
                    <div>
                      <input
                        type="text"
                        className={styles.textInput}
                        placeholder={t("role") || "Role"}
                        value={addUserDraft.role}
                        onChange={(e) =>
                          setAddUserDraft((prev) => ({
                            ...prev,
                            role: e.target.value,
                          }))
                        }
                      />
                      {/* Legal Representative option removed per request */}
                    </div>
                  </td>
                  <td className={styles.colActions}>
                    <button
                      type="button"
                      className={`${styles.iconBtn} ${styles.success}`}
                      disabled={addingLinked || !addUserDraft.email.trim()}
                      onClick={async () => {
                        const role = addUserDraft.role?.trim();
                        if (!role) {
                          alert(t("pleaseEnterRole") || "Please enter a role");
                          return;
                        }

                        // Check if user exists when username is provided
                        const userInput = (addUserDraft.email || "")
                          .toString()
                          .trim();

                        let usr = addUserDraft.selectedUser;

                        if (userInput && !userInput.includes("@") && !usr) {
                          // It's a username, check if user exists
                          const matched = Array.isArray(allUsersForDialog) ? allUsersForDialog.find(
                            (u) =>
                              String(u.username || "")
                                .trim()
                                .toLowerCase() === userInput.toLowerCase()
                          ) : null;

                          if (!matched) {
                            // User not found, show dialog
                            setNewUserUsername(userInput);
                            setNewUserRole(role);
                            setShowNewUserDialog(true);
                            return;
                          } else {
                            // User found, use it directly
                            usr = {
                              id: matched.id,
                              email: matched.email,
                              username: matched.username,
                            };
                          }
                        }

                        if (!usr) {
                          alert("Please select a user");
                          return;
                        }

                        // Add the user
                        setAddingLinked(true);
                        try {
                          const payload = {
                            roles: [role],
                            orgId: user?.id,
                            targetUserId: usr.id,
                          };
                          
                          // TODO: Add pending status for legal users when backend supports it
                          // For now, we'll add it to the local state but not send to API
                          const res = await apiFetch(`/users/${user.id}`, {
                            method: "PATCH",
                            body: JSON.stringify(payload),
                          });
                          const data = await res.json().catch(() => ({}));
                          if (res.ok) {
                            // Backend sends notification automatically via sendRoleAssignmentNotification
                            // No need to send duplicate notification here
                            
                            // Refetch user data to get updated linked users
                            const userResp = await apiFetch(`/users/${user.id}`);
                            if (userResp.ok) {
                              const userData = await userResp.json();
                              setUser(userData);
                              // The linkedRealUsers will be updated automatically by the useEffect
                            }
                            setAddUserDraft({ role: "", email: "", selectedUser: null });
                            setAddRowResetKey((prev) => prev + 1);
                          } else {
                            console.error("[ERROR] PATCH failed:", data);
                            console.error("[ERROR] Response status:", res.status);
                            // Try to get response text without cloning
                            try {
                              res.text().then(text => {
                                console.error("[ERROR] Response text:", text);
                              }).catch(() => {
                                console.error("[ERROR] Could not read response text");
                              });
                            } catch (e) {
                              console.error("[ERROR] Error reading response:", e);
                            }
                            alert(t("saveFailed") || "Link failed");
                          }
                        } catch (e) {
                          console.error("[ERROR] PATCH exception:", e);
                          alert(t("saveFailed") || "Link failed");
                        } finally {
                          setAddingLinked(false);
                        }
                      }}
                    >
                      {addingLinked ? "..." : "+"}
                    </button>
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
        )}
        {/* Role status manager removed - roles managed through inbox only */}
        <MyConnections 
          user={user} 
          following={following} 
          followers={followers}
          showMessageButton={true}
          onFollowChange={() => {
            // Refetch user data to update follow counts
            const loadUser = async () => {
              try {
                const res = await apiFetch(`/users/${id}`);
                if (res.ok) {
                  const data = await res.json();
                  setUser(data);
                }
              } catch (error) {
                console.error("Failed to refetch user data:", error);
              }
            };
            loadUser();
          }}
          compact={true}
        />
        {/* Moved Socials under MyConnections in left sidebar */}
        <div className={styles.sideCard}>
          <div className={styles.sectionHeader}>
            <h3>{t("socials") || "Socials"}</h3>
            {canEditBio && !editingSocials && (
              <button
                type="button"
                className={styles.smallPrimaryBtn}
                onClick={() => setEditingSocials(true)}
              >
                {t("edit") || "Edit"}
              </button>
            )}
          </div>
          {!editingSocials ? (
            <div className={styles.socialLinksRow}>
              {user.socials &&
                [
                  ["website", "🌐", "Website"],
                  ["linkedin", "in", "LinkedIn"],
                  ["github", "GH", "GitHub"],
                  ["twitter", "X", "Twitter"],
                  ["instagram", "IG", "Instagram"],
                  ["telegram", "✈️", "Telegram"],
                ].map(([k, label]) => {
                  const val = user.socials?.[k];
                  if (!val) return null;
                  let href = /^https?:/i.test(val) ? val : `https://${val}`;
                  if (k === "telegram") {
                    if (/^https?:\/\//i.test(val)) {
                      href = val;
                    } else if (/^t\.me\//i.test(val)) {
                      href = `https://${val}`;
                    } else {
                      const h = String(val).replace(/^@+/, "");
                      href = `https://t.me/${h}`;
                    }
                  }
                  return (
                    <a
                      key={k}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.socialLink}
                      title={k}
                    >
                      {label}
                    </a>
                  );
                })}
            </div>
          ) : (
            <div className={styles.contactEditBlock}>
              <div className={styles.socialInputsRow}>
                {[
                  ["website", "🌐", "Website"],
                  ["linkedin", "in", "LinkedIn"],
                  ["github", "🐙", "GitHub"],
                  ["twitter", "X", "Twitter"],
                  ["instagram", "IG", "Instagram"],
                  ["telegram", "✈️", "Telegram"],
                ].map(([k, icon, label]) => (
                  <div key={k} className={styles.inputWithIcon}>
                    <span className={styles.inputIcon} title={label}>
                      {icon}
                    </span>
                    <input
                      type="text"
                      placeholder={label}
                      className={styles.socialInput}
                      value={socialsDraft[k]}
                      onChange={(e) =>
                        setSocialsDraft((prev) => ({
                          ...prev,
                          [k]: e.target.value,
                        }))
                      }
                    />
                    {socialErrors[k] && (
                      <span className={styles.fieldError}>
                        {socialErrors[k]}
                      </span>
                    )}
                  </div>
                ))}
              </div>
              <div className={styles.bioActions}>
                <button
                  type="button"
                  className={styles.smallPrimaryBtn}
                  disabled={bioSaving || Object.keys(socialErrors).length > 0}
                  onClick={handleSocialsSave}
                >
                  {bioSaving ? t("saving") || "Saving..." : t("save") || "Save"}
                </button>
                <button
                  type="button"
                  className={styles.smallSecondaryBtn}
                  disabled={bioSaving}
                  onClick={() => {
                    const s = user.socials || {};
                    setSocialsDraft({
                      website: s.website || "",
                      linkedin: s.linkedin || "",
                      github: s.github || "",
                      twitter: s.twitter || "",
                      instagram: s.instagram || "",
                      telegram: s.telegram || "",
                    });
                    setSocialErrors({});
                    setEditingSocials(false);
                  }}
                >
                  {t("cancel") || "Cancel"}
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
      <div className={styles.mainColumn}>
        <section className={styles.summaryCard}>
          {canEditBio && !editingBio && (
            <div className={styles.summaryEditContainer}>
              <button
                type="button"
                className={styles.smallPrimaryBtn}
                onClick={() => setEditingBio(true)}
              >
                {t("edit") || "Edit"}
              </button>
            </div>
          )}
          <div className={styles.summaryTop}>
            <div className={styles.identityBlock}>
              {/* Hidden file input for avatar selection (triggered by clicking avatar) */}
              {canEditBio && (
                <input
                  ref={avatarFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  disabled={uploadingAvatar}
                  className={styles.hiddenInput}
                  aria-hidden
                />
              )}
              {stagedAvatarPreview ? (
                <div
                  className={`${styles.avatarImageWrapper} ${
                    editingBio ? styles.avatarClickable : ""
                  }`}
                  role={editingBio ? "button" : undefined}
                  tabIndex={editingBio ? 0 : undefined}
                  aria-label={editingBio ? t("clickToChangeAvatar") || "Click to change avatar" : undefined}
                  title={
                    editingBio
                      ? (t("previewNotSaved") || "Click to change avatar (preview not saved)")
                      : (t("previewNotSavedShort") || "Preview (not saved)")
                  }
                  onClick={editingBio ? triggerAvatarSelect : undefined}
                  onKeyDown={editingBio ? onAvatarKeyDown : undefined}
                >
                  <img
                    src={stagedAvatarPreview}
                    alt="avatar preview"
                    className={styles.avatarImage}
                    onError={(e) => {
                      // Fallback: hide if object URL somehow invalid
                      e.currentTarget.style.display = "none";
                    }}
                  />
                </div>
              ) : stagedAvatarFile ? (
                <div
                  className={`${styles.avatarImageWrapper} ${
                    editingBio ? styles.avatarClickable : ""
                  }`}
                  role={editingBio ? "button" : undefined}
                  tabIndex={editingBio ? 0 : undefined}
                  aria-label={editingBio ? t("clickToChangeAvatar") || "Click to change avatar" : undefined}
                  title={
                    editingBio
                      ? (t("previewNotAvailable") || "Click to change avatar (preview not available)")
                      : (t("previewNotAvailableShort") || "Preview not available")
                  }
                  onClick={editingBio ? triggerAvatarSelect : undefined}
                  onKeyDown={editingBio ? onAvatarKeyDown : undefined}
                >
                  <div className={styles.avatarPreviewFallback}>
                    <div>
                      <div>{t("previewNotAvailableShort") || "Preview not available"}</div>
                      <div className={styles.avatarPreviewFilename}>
                        {stagedAvatarFile?.name}
                      </div>
                    </div>
                  </div>
                </div>
              ) : avatarSrc ? (
                <div
                  className={`${styles.avatarImageWrapper} ${
                    editingBio ? styles.avatarClickable : ""
                  }`}
                  role={editingBio ? "button" : undefined}
                  tabIndex={editingBio ? 0 : undefined}
                  aria-label={editingBio ? t("clickToChangeAvatar") || "Click to change avatar" : undefined}
                  title={editingBio ? t("clickToChangeAvatar") || "Click to change avatar" : undefined}
                  onClick={editingBio ? triggerAvatarSelect : undefined}
                  onKeyDown={editingBio ? onAvatarKeyDown : undefined}
                >
                  <img
                    src={avatarSrc}
                    alt="avatar"
                    className={styles.avatarImage}
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                </div>
              ) : (
                <div
                  className={`${styles.avatarCircle} ${
                    editingBio ? styles.avatarClickable : ""
                  }`}
                  role={editingBio ? "button" : undefined}
                  tabIndex={editingBio ? 0 : undefined}
                  aria-label={editingBio ? t("clickToChangeAvatar") || "Click to change avatar" : undefined}
                  title={editingBio ? t("clickToChangeAvatar") || "Click to change avatar" : undefined}
                  onClick={editingBio ? triggerAvatarSelect : undefined}
                  onKeyDown={editingBio ? onAvatarKeyDown : undefined}
                >
                  {(user.username || user.name || "?")
                    .substring(0, 2)
                    .toUpperCase()}
                </div>
              )}
              <div>
                {editingBio ? (
                  <div className={styles.identityGrid}>
                    <div className={`${styles.gridItem} ${styles.mb6}`}>
                      <label className={styles.inputLabel}>
                        {t("name") || "Name"}
                      </label>
                      <input
                        type="text"
                        className={styles.textInput}
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                      />
                      {identityErrors.name && (
                        <div className={styles.fieldError}>
                          {identityErrors.name}
                        </div>
                      )}
                    </div>
                    <div className={`${styles.gridItem} ${styles.mb6}`}>
                      <label className={styles.inputLabel}>
                        {t("username") || "Username"}
                      </label>
                      <input
                        type="text"
                        className={styles.textInput}
                        value={usernameDraft}
                        onChange={(e) => setUsernameDraft(e.target.value)}
                        placeholder={t("usernamePlaceholder") || "username123"}
                      />
                      {identityErrors.username && (
                        <div className={styles.fieldError}>
                          {identityErrors.username}
                        </div>
                      )}
                    </div>
                    <div className={`${styles.gridItem} ${styles.mb10}`}>
                      <label className={styles.inputLabel}>
                        {t("mobile") || "Mobile"}
                      </label>
                      <input
                        type="tel"
                        className={styles.textInput}
                        value={mobileDraft}
                        onChange={(e) => setMobileDraft(e.target.value)}
                        placeholder={t("mobilePlaceholder") || "+1234567890"}
                      />
                      <label className={styles.privacyToggle}>
                        <input
                          type="checkbox"
                          checked={hideMobile}
                          onChange={(e) => setHideMobile(e.target.checked)}
                        />
                        {t("hideMobileFromOthers") || "Hide mobile from others"}
                      </label>
                      {identityErrors.mobile && (
                        <div className={styles.fieldError}>
                          {identityErrors.mobile}
                        </div>
                      )}
                    </div>
                    <div className={`${styles.gridItem} ${styles.mb10}`}>
                      <label className={styles.inputLabel}>
                        {t("email") || "Email"}
                      </label>
                      <input
                        type="email"
                        className={styles.textInput}
                        value={emailDraft}
                        onChange={(e) => setEmailDraft(e.target.value)}
                      />
                      <label className={styles.privacyToggle}>
                        <input
                          type="checkbox"
                          checked={hideEmail}
                          onChange={(e) => setHideEmail(e.target.checked)}
                        />
                        {t("hideEmailFromOthers") || "Hide email from others"}
                      </label>
                      {identityErrors.email && (
                        <div className={styles.fieldError}>
                          {identityErrors.email}
                        </div>
                      )}
                    </div>
                    <div className={`${styles.gridItem} ${styles.mb6}`}>
                      <label className={styles.inputLabel}>
                        {t("userType") || (getLocale() === "fa" ? "نوع کاربر" : "User Type")}
                      </label>
                      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <select
                          className={styles.textInput}
                          value={userTypeDraft}
                          onChange={(e) => setUserTypeDraft(e.target.value)}
                          style={{ flex: 1 }}
                        >
                          <option value="real">{getLocale() === "fa" ? "حقیقی" : "Real"}</option>
                          <option value="legal">{getLocale() === "fa" ? "حقوقی" : "Legal"}</option>
                        </select>
                        {isOwnProfile && (
                          <button
                            type="button"
                            className={styles.summaryPasswordBtn}
                            onClick={() => setPasswordDialogOpen(true)}
                          >
                            {t("changePassword") || "Change Password"}
                          </button>
                        )}
                      </div>
                    </div>
                    {/* Address fields moved to map section below */}
                  </div>
                ) : (
                  <>
                    <div className={styles.userNameContainer}>
                      <h2 className={styles.userFullName} style={{ margin: 0 }}>
                        {displayName(user) || t("unnamed") || "Unnamed"}
                      </h2>
                      {(() => {
                        const userType = String(user?.type) === "legal" ? "legal" : "real";
                        const typeLabel = getLocale() === "fa"
                          ? (userType === "legal" ? "کاربر حقوقی" : "کاربر حقیقی")
                          : (userType === "legal" ? "Legal" : "Real");
                        return (
                          <span
                            className={`${styles.userTypeBadge} ${userType === "legal" ? styles.typeLegal : styles.typeReal}`}
                            title={typeLabel}
                          >
                            {userType === "legal" ? (
                              <BusinessIcon className={styles.userTypeIcon} />
                            ) : (
                              <PersonOutlineIcon className={styles.userTypeIcon} />
                            )}
                            <span className={styles.userTypeText}>{typeLabel}</span>
                          </span>
                        );
                      })()}
                      {(() => {
                        // Check if viewing another user's profile (not own profile)
                        const currentUser = JSON.parse(
                          localStorage.getItem("user") || "{}"
                        );
                        const isFollowing =
                          currentUser.following &&
                          Array.isArray(currentUser.following) &&
                          currentUser.following.includes(user?.id);

                        if (isOwnProfile) {
                          // Show only send message button for own profile
                          return (
                            <div className={styles.sendMessageButtonFrame}>
                              <Button
                                variant="contained"
                                size="small"
                                startIcon={<MessageIcon />}
                                onClick={() => setChatOpen(true)}
                                className={styles.sendMessageButton}
                              >
                                {currentLocale === "fa"
                                  ? "ارسال پیام"
                                  : "Send Message"}
                              </Button>
                            </div>
                          );
                        }

                        // Show both buttons for other users
                        return (
                          <div className={styles.buttonGroup}>
                            <div
                              className={
                                isFollowing
                                  ? styles.unfollowButtonFrame
                                  : styles.followButtonFrame
                              }
                            >
                              <Button
                                variant={isFollowing ? "outlined" : "contained"}
                                size="small"
                                onClick={async () => {
                                  try {
                                    const endpoint = `/users/follow/${user.id}`;
                                    const method = isFollowing
                                      ? "DELETE"
                                      : "POST";
                                    const res = await fetch(
                                      `${getAPIBaseURL()}${endpoint}`,
                                      {
                                        method,
                                        headers: {
                                          Authorization: `Bearer ${localStorage.getItem(
                                            "token"
                                          )}`,
                                        },
                                      }
                                    );
                                    
                                    if (!res.ok) {
                                      throw new Error("Follow/unfollow failed");
                                    }
                                    
                                    // Update local storage
                                    const updatedCurrentUser = { ...currentUser };
                                    if (isFollowing) {
                                      updatedCurrentUser.following =
                                        currentUser.following.filter(
                                          (id) => String(id) !== String(user.id)
                                        );
                                      // Update the profile user's followers count
                                      setUser((prev) => ({
                                        ...prev,
                                        followers: Array.isArray(prev?.followers)
                                          ? prev.followers.filter(
                                              (id) => String(id) !== String(user.id)
                                            )
                                          : prev.followers
                                      }));
                                    } else {
                                      updatedCurrentUser.following = [
                                        ...(currentUser.following || []),
                                        user.id,
                                      ];
                                      // Update the profile user's followers count
                                      setUser((prev) => ({
                                        ...prev,
                                        followers: Array.isArray(prev?.followers)
                                          ? [...prev.followers, user.id]
                                          : [user.id]
                                      }));
                                    }
                                    
                                    localStorage.setItem(
                                      "user",
                                      JSON.stringify(updatedCurrentUser)
                                    );
                                    window.dispatchEvent(
                                      new Event("user-updated")
                                    );
                                  } catch (error) {
                                    console.error(
                                      "Follow/unfollow failed:",
                                      error
                                    );
                                    alert(
                                      t("followFailed") || "Follow/unfollow failed"
                                    );
                                  }
                                }}
                                className={
                                  isFollowing
                                    ? styles.unfollowButton
                                    : styles.followButton
                                }
                              >
                                {isFollowing
                                  ? currentLocale === "fa"
                                    ? "لغو دنبال"
                                    : "Unfollow"
                                  : currentLocale === "fa"
                                  ? "دنبال کن"
                                  : "Follow"}
                              </Button>
                            </div>
                            <div className={styles.sendMessageButtonFrame}>
                              <Button
                                variant="contained"
                                size="small"
                                startIcon={<MessageIcon />}
                                onClick={() => setChatOpen(true)}
                                className={styles.sendMessageButton}
                              >
                                {currentLocale === "fa"
                                  ? "ارسال پیام"
                                  : "Send Message"}
                              </Button>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                    {user.username && (
                      <div
                        className={styles.userUsername}
                        style={{
                          marginTop: "4px",
                          color: "#9db2c7",
                          fontSize: "0.9rem",
                        }}
                      >
                        <strong>@</strong>
                        {user.username}
                      </div>
                    )}
                    {!user.hideEmail && user.email && (
                      <div
                        className={styles.userEmail}
                        style={{
                          marginTop: "4px",
                          color: "#9db2c7",
                          fontSize: "0.95rem",
                        }}
                      >
                        <strong>{t("email") || "Email"}:</strong> {user.email}
                      </div>
                    )}
                    {!user.hideMobile && user.mobile && (
                      <div
                        className={styles.userMobile}
                        style={{
                          marginTop: "4px",
                          color: "#9db2c7",
                          fontSize: "0.95rem",
                        }}
                      >
                        <strong>{t("mobile") || "Mobile"}:</strong>{" "}
                        {formatMobile(user.mobile)}
                      </div>
                    )}
                  </>
                )}
                {/* Address/Map moved out of avatar block into a separate row below */}
                {avatarError && (
                  <div className={styles.errorInline}>{avatarError}</div>
                )}
              </div>
            </div>
            <div className={styles.statsRow}>
              {Object.entries(stats).map(([k, v]) => (
                <div key={k} className={styles.statItem}>
                  <div className={styles.statValue}>{v}</div>
                  <div className={styles.statLabel}>{k}</div>
                </div>
              ))}
            </div>
          </div>
          {/* Separate row for Address + Map (view mode) */}
          {!editingBio && !(hideAddress || hideLocation) && (
            <div className={styles.addressMapRow}>
              <div className={`${styles.mt8} ${styles.wideBlock160}`}>
                <MapAddressPicker
                  center={
                    user.location &&
                    user.location.lat != null &&
                    user.location.lng != null
                      ? {
                          lat: Number(user.location.lat),
                          lng: Number(user.location.lng),
                        }
                      : undefined
                  }
                  value={
                    user.location &&
                    user.location.lat != null &&
                    user.location.lng != null
                      ? {
                          lat: Number(user.location.lat),
                          lng: Number(user.location.lng),
                        }
                      : undefined
                  }
                  address={
                    user.address && typeof user.address === "object"
                      ? formatAddress(user.address)
                      : String(user.address || "")
                  }
                  structuredAddress={
                    user.address && typeof user.address === "object"
                      ? {
                          country: user.address.country || "",
                          city: user.address.city || "",
                          addressLine: user.address.addressLine || "",
                        }
                      : {
                          country: "",
                          city: "",
                          addressLine: String(user.address || ""),
                        }
                  }
                  readOnly={true}
                  draggable={false}
                  showSearch={false}
                  showAddressField={false}
                  showStructuredFields={true}
                  height={160}
                  language={getLocale() === "fa" ? "fa,en" : "en,fa"}
                  countryCodes="ir"
                  markerLabel={
                    user?.name || user?.username || user?.email || ""
                  }
                  rtl={getLocale() === "fa"}
                  onChange={() => {}}
                />
              </div>
            </div>
          )}
          {/* Separate row for Address + Map editor (edit mode) */}
          {editingBio && (
            <div
              className={`${styles.contactEditBlock} ${styles.mapWide} ${styles.overflowVisible}`}
            >
              <div className={styles.wideBlock160}>
                <MapAddressPicker
                  center={
                    user.location &&
                    user.location.lat != null &&
                    user.location.lng != null
                      ? {
                          lat: Number(user.location.lat),
                          lng: Number(user.location.lng),
                        }
                      : undefined
                  }
                  value={locationDraft}
                  address={
                    addressDraft && typeof addressDraft === "object"
                      ? formatAddress(addressDraft)
                      : String(addressDraft || "")
                  }
                  rtl={getLocale() === "fa"}
                  manualGeocoding={true}
                  onChange={({ location, address, structuredAddress }) => {
                    if (location) setLocationDraft(location);
                    suppressAddrGeocodeRef.current = true;
                    setAddressDraft((prev) => {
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
                    setTimeout(() => {
                      suppressAddrGeocodeRef.current = false;
                    }, 0);
                  }}
                  height={300}
                  draggable={true}
                  readOnly={false}
                  showSearch={false}
                  defaultZoom={13}
                  language={getLocale() === "fa" ? "fa,en" : "en,fa"}
                  countryCodes={process.env.REACT_APP_GEOCODE_COUNTRY || "ir"}
                  showAddressField={false}
                  showStructuredFields={true}
                  structuredAddress={
                    addressDraft && typeof addressDraft === "object"
                      ? addressDraft
                      : {
                          country: "",
                          city: "",
                          addressLine: String(addressDraft || ""),
                        }
                  }
                  markerLabel={
                    user?.name || user?.username || user?.email || ""
                  }
                />
                <div style={{ marginTop: "12px" }}>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      fontSize: "0.85rem",
                      color: "#9db2c7",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={hideAddress || hideLocation}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setHideAddress(checked);
                        setHideLocation(checked);
                      }}
                      style={{ marginRight: "6px" }}
                    />
                    {t("hideAddressAndLocationFromOthers") || (getLocale() === "fa" ? "مخفی کردن آدرس و موقعیت از دیگران" : "Hide address and location from others")}
                  </label>
                </div>
              </div>
            </div>
          )}
          <div className={styles.resumeLine}>
            <strong>{t("bioSummary") || "Bio / Summary"}:</strong>{" "}
            {!editingBio && (
              <span>
                {user?.bio && user.bio.trim() ? (
                  <span className={styles.bioText}>{user.bio}</span>
                ) : (
                  <em className={styles.opacity60}>
                    — ({t("noBioYet") || "No bio yet"})
                  </em>
                )}
              </span>
            )}
            {editingBio && (
              <div className={styles.bioEditBlock}>
                <textarea
                  className={styles.bioTextarea}
                  value={bioDraft}
                  onChange={(e) => setBioDraft(e.target.value)}
                  maxLength={1200}
                  placeholder={t("bioPlaceholder") || "A brief professional summary, skills, interests..."}
                />
                <div className={styles.bioActions}>
                  <button
                    type="button"
                    className={styles.smallPrimaryBtn}
                    disabled={
                      bioSaving || Object.keys(identityErrors).length > 0
                    }
                    onClick={handleProfileSave}
                  >
                    {bioSaving
                      ? t("saving") || "Saving..."
                      : t("save") || "Save"}
                  </button>
                  <button
                    type="button"
                    className={styles.smallSecondaryBtn}
                    disabled={bioSaving}
                    onClick={() => {
                      setEditingBio(false);
                      setBioDraft(user?.bio || "");
                      if (
                        user?.address &&
                        typeof user.address === "object" &&
                        !Array.isArray(user.address)
                      ) {
                        setAddressDraft({
                          country: user.address.country || "",
                          city: user.address.city || "",
                          addressLine: user.address.addressLine || "",
                        });
                      } else {
                        setAddressDraft({
                          country: "",
                          city: "",
                          addressLine: formatAddress(user?.address) || "",
                        });
                      }
                      setNameDraft(user?.name || "");
                      setUsernameDraft(user?.username || "");
                      setEmailDraft(user?.email || "");
                      setIdentityErrors({});
                      setLocationDraft(
                        user?.location && typeof user.location === "object"
                          ? {
                              lat: user.location.lat ?? null,
                              lng: user.location.lng ?? null,
                            }
                          : { lat: null, lng: null }
                      );
                      const s = user?.socials || {};
                      setSocialsDraft({
                        website: s.website || "",
                        linkedin: s.linkedin || "",
                        github: s.github || "",
                        twitter: s.twitter || "",
                        instagram: s.instagram || "",
                        telegram: s.telegram || "",
                      });
                      revertStagedAvatar();
                    }}
                  >
                    {t("cancel") || "Cancel"}
                  </button>
                  <span className={styles.charCount}>
                    {bioDraft.length}/1200
                  </span>
                  {bioMsg && (
                    <span className={styles.inlineStatus}>{bioMsg}</span>
                  )}
                </div>
              </div>
            )}
            {/* Edit button moved to top-right of summary card */}
          </div>
        </section>

        {/* Education / Courses / Certifications */}
        {shouldRenderEducation(user?.type) && (
        <section className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <h3>{t("educationCoursesCerts") || "Education, Courses, Certifications"}</h3>
            {canEditBio && !editingEducation && (
              <button
                type="button"
                className={styles.smallPrimaryBtn}
                onClick={() => setEditingEducation(true)}
              >
                {t("edit") || "Edit"}
              </button>
            )}
          </div>
          {!editingEducation ? (
            <div>
              {/* Education list */}
              <div className={styles.subSectionBlock}>
                <h4 className={styles.subSectionTitle}>{t("education") || "Education"}</h4>
                {educationEntries && educationEntries.length ? (
                  <ul className={styles.simpleList}>
                    {educationEntries.map((e, idx) => (
                      <li key={`edu-${idx}`} className={styles.educationItem}>
                        <div className={styles.eduItemRow}>
                          <div className={styles.eduDocCol}>
                            {Array.isArray(e.images) && e.images.length ? (
                              <DocSingle
                                doc={e.images[0]}
                                canSeeDoc={canSeeDoc}
                                editable={false}
                                t={t}
                              />
                            ) : null}
                          </div>
                          <div className={styles.eduContentCol}>
                            <span className={styles.eduField}>{e.degree || "—"}</span>
                            {e.field ? <span className={styles.eduSep}> | </span> : null}
                            {e.field ? <span className={styles.eduField}>{e.field}</span> : null}
                            {e.institution ? <span className={styles.eduSep}> | </span> : null}
                            {e.institution ? (
                              <span className={styles.eduInstitution}>{e.institution}</span>
                            ) : null}
                            {(e.start || e.end) ? (
                              <span className={styles.eduDates}> {String(e.start || "").substring(0,10)}–{String(e.end || "").substring(0,10)}</span>
                            ) : null}
                            {e.note ? (
                              <div className={styles.noteText}>{e.note}</div>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className={styles.empty}>{t("noEducation") || "No education records."}</div>
                )}
              </div>

              {/* Courses list */}
              <div className={styles.subSectionBlock}>
                <h4 className={styles.subSectionTitle}>{t("courses") || "Courses"}</h4>
                {courseEntries && courseEntries.length ? (
                  <ul className={styles.simpleList}>
                    {courseEntries.map((c, idx) => (
                      <li key={`course-${idx}`} className={styles.educationItem}>
                        <div className={styles.eduItemRow}>
                          <div className={styles.eduDocCol}>
                            {Array.isArray(c.images) && c.images.length ? (
                              <DocSingle doc={c.images[0]} canSeeDoc={canSeeDoc} editable={false} t={t} />
                            ) : null}
                          </div>
                          <div className={styles.eduContentCol}>
                            <span className={styles.eduField}>{c.title || "—"}</span>
                            {c.provider ? <span className={styles.eduSep}> | </span> : null}
                            {c.provider ? <span className={styles.eduInstitution}>{c.provider}</span> : null}
                            {c.date ? (
                              <span className={styles.eduDates}> {String(c.date).substring(0,10)}</span>
                            ) : null}
                            {c.note ? (
                              <div className={styles.noteText}>{c.note}</div>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className={styles.empty}>{t("noCourses") || "No courses."}</div>
                )}
              </div>

              {/* Certifications list */}
              <div className={styles.subSectionBlock}>
                <h4 className={styles.subSectionTitle}>{t("certifications") || "Certifications"}</h4>
                {certEntries && certEntries.length ? (
                  <ul className={styles.simpleList}>
                    {certEntries.map((c, idx) => (
                      <li key={`cert-${idx}`} className={styles.educationItem}>
                        <div className={styles.eduItemRow}>
                          <div className={styles.eduDocCol}>
                            {Array.isArray(c.images) && c.images.length ? (
                              <DocSingle doc={c.images[0]} canSeeDoc={canSeeDoc} editable={false} t={t} />
                            ) : null}
                          </div>
                          <div className={styles.eduContentCol}>
                            <span className={styles.eduField}>{c.title || "—"}</span>
                            {c.issuer ? <span className={styles.eduSep}> | </span> : null}
                            {c.issuer ? <span className={styles.eduInstitution}>{c.issuer}</span> : null}
                            {c.date ? (
                              <span className={styles.eduDates}> {String(c.date).substring(0,10)}</span>
                            ) : null}
                            {c.credentialId ? (
                              <span className={styles.eduSep}> | </span>
                            ) : null}
                            {c.credentialId ? (
                              <span className={styles.eduField}>{c.credentialId}</span>
                            ) : null}
                            {c.credentialUrl ? (
                              <span className={styles.eduSep}> | </span>
                            ) : null}
                            {c.credentialUrl ? (
                              <a href={c.credentialUrl} className={styles.inlineLink} target="_blank" rel="noopener noreferrer">
                                {t("viewCredential") || "View"}
                              </a>
                            ) : null}
                            {c.note ? (
                              <div className={styles.noteText}>{c.note}</div>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className={styles.empty}>{t("noCertifications") || "No certifications."}</div>
                )}
              </div>
            </div>
          ) : (
            <div>
              {/* Edit mode: Education */}
              <div className={styles.subSectionBlock}>
                <div className={styles.subSectionTitleRow}>
                  <h4 className={styles.subSectionTitle}>{t("education") || "Education"}</h4>
                  <button type="button" className={styles.smallSecondaryBtn} onClick={addEducationRow}>
                    {t("add") || "Add"}
                  </button>
                </div>
                {(educationEntries || []).map((e, idx) => (
                  <div key={`edu-edit-${idx}`} className={styles.eduEditRow}>
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("degree") || "Degree"}
                      value={e.degree || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setEducationEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, degree: v } : it)));
                      }}
                    />
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("fieldOfStudy") || "Field of Study"}
                      value={e.field || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setEducationEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, field: v } : it)));
                      }}
                    />
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("institution") || "Institution"}
                      value={e.institution || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setEducationEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, institution: v } : it)));
                      }}
                    />
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("startDate") || "Start (YYYY-MM-DD)"}
                      value={e.start || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setEducationEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, start: v } : it)));
                      }}
                    />
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("endDate") || "End (YYYY-MM-DD)"}
                      value={e.end || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setEducationEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, end: v } : it)));
                      }}
                    />
                    <textarea
                      className={styles.noteTextarea}
                      placeholder={t("note") || "Note"}
                      value={e.note || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setEducationEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, note: v } : it)));
                      }}
                    />
                    <DocSingle
                      doc={(e.images || [])[0]}
                      canSeeDoc={canSeeDoc}
                      editable={true}
                      t={t}
                      defaultMeta={{
                        title: `${e.degree || "Education"} ${e.institution || ""}`.trim(),
                        visibility: (normalizeDoc((e.images || [])[0])?.visibility) || "public",
                        viewers: (normalizeDoc((e.images || [])[0])?.viewers) || [],
                      }}
                      onReplace={(file, meta) => replaceSingleDoc(file, "education", idx, meta)}
                      onMetaChange={(patch) => {
                        setEducationEntries((prev) =>
                          prev.map((it, i) =>
                            i === idx && Array.isArray(it.images) && it.images[0]
                              ? { ...it, images: [{ ...normalizeDoc(it.images[0]), ...patch }] }
                              : it
                          )
                        );
                      }}
                      onDelete={() => deleteUserDoc("education", idx, 0)}
                    />
                    <div className={styles.eduRowActions}>
                      <button
                        type="button"
                        className={styles.tinySecondaryBtn}
                        onClick={async () => {
                          try {
                            const hasDoc = Array.isArray(e.images) && e.images[0];
                            if (hasDoc) {
                              try { await deleteUserDoc("education", idx, 0); } catch (_) {}
                            }
                            setEducationEntries((prev) => prev.filter((_, i) => i !== idx));
                          } catch (err) {
                            console.error("Delete education entry failed", err);
                            alert(t("deleteFailed") || "Delete failed");
                          }
                        }}
                      >
                        {t("deleteEducationEntry") || (currentLocale === "fa" ? "حذف مدرک" : "Delete education")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Edit mode: Courses */}
              <div className={styles.subSectionBlock}>
                <div className={styles.subSectionTitleRow}>
                  <h4 className={styles.subSectionTitle}>{t("courses") || "Courses"}</h4>
                  <button type="button" className={styles.smallSecondaryBtn} onClick={addCourseRow}>
                    {t("add") || "Add"}
                  </button>
                </div>
                {(courseEntries || []).map((c, idx) => (
                  <div key={`course-edit-${idx}`} className={styles.eduEditRow}>
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("title") || "Title"}
                      value={c.title || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setCourseEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, title: v } : it)));
                      }}
                    />
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("provider") || "Provider"}
                      value={c.provider || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setCourseEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, provider: v } : it)));
                      }}
                    />
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("completionDate") || "Completion (YYYY-MM-DD)"}
                      value={c.date || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setCourseEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, date: v } : it)));
                      }}
                    />
                    <textarea
                      className={styles.noteTextarea}
                      placeholder={t("note") || "Note"}
                      value={c.note || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setCourseEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, note: v } : it)));
                      }}
                    />
                    <DocSingle
                      doc={(c.images || [])[0]}
                      canSeeDoc={canSeeDoc}
                      editable={true}
                      t={t}
                      defaultMeta={{
                        title: `${c.title || "Course"} ${c.provider || ""}`.trim(),
                        visibility: (normalizeDoc((c.images || [])[0])?.visibility) || "public",
                        viewers: (normalizeDoc((c.images || [])[0])?.viewers) || [],
                      }}
                      onReplace={(file, meta) => replaceSingleDoc(file, "courses", idx, meta)}
                      onMetaChange={(patch) => {
                        setCourseEntries((prev) =>
                          prev.map((it, i) =>
                            i === idx && Array.isArray(it.images) && it.images[0]
                              ? { ...it, images: [{ ...normalizeDoc(it.images[0]), ...patch }] }
                              : it
                            )
                        );
                      }}
                      onDelete={() => deleteUserDoc("courses", idx, 0)}
                    />
                    <div className={styles.eduRowActions}>
                      <button
                        type="button"
                        className={styles.tinySecondaryBtn}
                        onClick={async () => {
                          try {
                            const hasDoc = Array.isArray(c.images) && c.images[0];
                            if (hasDoc) {
                              try { await deleteUserDoc("courses", idx, 0); } catch (_) {}
                            }
                            setCourseEntries((prev) => prev.filter((_, i) => i !== idx));
                          } catch (err) {
                            console.error("Delete course entry failed", err);
                            alert(t("deleteFailed") || "Delete failed");
                          }
                        }}
                      >
                        {t("deleteCourseEntry") || (currentLocale === "fa" ? "حذف دوره" : "Delete course")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Edit mode: Certifications */}
              <div className={styles.subSectionBlock}>
                <div className={styles.subSectionTitleRow}>
                  <h4 className={styles.subSectionTitle}>{t("certifications") || "Certifications"}</h4>
                  <button type="button" className={styles.smallSecondaryBtn} onClick={addCertRow}>
                    {t("add") || "Add"}
                  </button>
                </div>
                {(certEntries || []).map((c, idx) => (
                  <div key={`cert-edit-${idx}`} className={styles.eduEditRow}>
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("title") || "Title"}
                      value={c.title || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setCertEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, title: v } : it)));
                      }}
                    />
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("issuer") || "Issuer"}
                      value={c.issuer || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setCertEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, issuer: v } : it)));
                      }}
                    />
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("issueDate") || "Issue Date (YYYY-MM-DD)"}
                      value={c.date || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setCertEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, date: v } : it)));
                      }}
                    />
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("credentialId") || "Credential ID"}
                      value={c.credentialId || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setCertEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, credentialId: v } : it)));
                      }}
                    />
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder={t("credentialUrl") || "Credential URL"}
                      value={c.credentialUrl || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setCertEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, credentialUrl: v } : it)));
                      }}
                    />
                    <textarea
                      className={styles.noteTextarea}
                      placeholder={t("note") || "Note"}
                      value={c.note || ""}
                      onChange={(ev) => {
                        const v = ev.target.value;
                        setCertEntries((prev) => prev.map((it, i) => (i === idx ? { ...it, note: v } : it)));
                      }}
                    />
                    <DocSingle
                      doc={(c.images || [])[0]}
                      canSeeDoc={canSeeDoc}
                      editable={true}
                      t={t}
                      defaultMeta={{
                        title: `${c.title || "Certificate"} ${c.issuer || ""}`.trim(),
                        visibility: (normalizeDoc((c.images || [])[0])?.visibility) || "public",
                        viewers: (normalizeDoc((c.images || [])[0])?.viewers) || [],
                      }}
                      onReplace={(file, meta) => replaceSingleDoc(file, "certifications", idx, meta)}
                      onMetaChange={(patch) => {
                        setCertEntries((prev) =>
                          prev.map((it, i) =>
                            i === idx && Array.isArray(it.images) && it.images[0]
                              ? { ...it, images: [{ ...normalizeDoc(it.images[0]), ...patch }] }
                              : it
                            )
                        );
                      }}
                      onDelete={() => deleteUserDoc("certifications", idx, 0)}
                    />
                    <div className={styles.eduRowActions}>
                      <button
                        type="button"
                        className={styles.tinySecondaryBtn}
                        onClick={async () => {
                          try {
                            const hasDoc = Array.isArray(c.images) && c.images[0];
                            if (hasDoc) {
                              try { await deleteUserDoc("certifications", idx, 0); } catch (_) {}
                            }
                            setCertEntries((prev) => prev.filter((_, i) => i !== idx));
                          } catch (err) {
                            console.error("Delete certification entry failed", err);
                            alert(t("deleteFailed") || "Delete failed");
                          }
                        }}
                      >
                        {t("deleteCertificationEntry") || (currentLocale === "fa" ? "حذف گواهینامه" : "Delete certification")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className={styles.bioActions}>
                <button type="button" className={styles.smallPrimaryBtn} onClick={handleEducationSave}>
                  {t("save") || "Save"}
                </button>
                <button
                  type="button"
                  className={styles.smallSecondaryBtn}
                  onClick={() => {
                    // revert edits
                    setEducationEntries(Array.isArray(user?.education) ? user.education : []);
                    setCourseEntries(Array.isArray(user?.courses) ? user.courses : []);
                    setCertEntries(
                      Array.isArray(user?.certifications)
                        ? user.certifications
                        : Array.isArray(user?.certs)
                        ? user.certs
                        : []
                    );
                    setEditingEducation(false);
                  }}
                >
                  {t("cancel") || "Cancel"}
                </button>
              </div>
            </div>
          )}
        </section>
        )}

        {/* Linked real users moved to left sidebar for legal user pages */}

        {/* Mobile Follow Stats - shows above socials on mobile in a single row */}
        <div className={styles.mobileFollowStats}>
          <MyConnections 
            user={user} 
            following={following} 
            followers={followers}
            showMessageButton={false}
            onFollowChange={() => {
              // Refetch user data to update follow counts
              const loadUser = async () => {
                try {
                  const res = await apiFetch(`/users/${id}`);
                  if (res.ok) {
                    const data = await res.json();
                    setUser(data);
                  }
                } catch (error) {
                  console.error("Failed to refetch user data:", error);
                }
              };
              loadUser();
            }}
            compact={true}
            mobileOnly={true}
          />
        </div>


        <section className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <h3>{t("workExperiences") || "Work Experiences"}</h3>
            {canEditBio && !editingWorkExp && (
              <button
                type="button"
                className={styles.smallPrimaryBtn}
                onClick={() => {
                  setEditingWorkExp(true);
                }}
              >
                {t("edit") || "Edit"}
              </button>
            )}
          </div>
          {/* Compute how many projects qualify under Work Experiences rules to show an empty state if none */}
          {(() => {
            const viewer = currentUser;
            const qualifyingCount = projects.reduce((acc, p) => {
              // Project-level visibility must be public or private
              const projVis = normVisibility(p?.visibility);
              if (!allowedVisibility.has(projVis)) return acc;
              const userStakeholders = [
                ...(Array.isArray(p.stakeholders) ? p.stakeholders.filter((s) => s.userId === user.id) : []),
                ...(Array.isArray(p.team) ? p.team.filter((s) => s.userId === user.id) : [])
              ];
              const viewerCanSeePrivate = isViewerAuthorizedForPrivate(
                viewer,
                user,
                p
              );
              const hasAnyQualifyingStakeholder = userStakeholders.some((s) => {
                const st = normAssignStatus(s?.assignment?.masking);
                return (
                  allowedRoleStatus.has(st) ||
                  (st === "private" && viewerCanSeePrivate)
                );
              });
              // Consider project-level creator assignment for visibility
              const stc = normAssignStatus(p?.assignment?.masking || "public");
              const hasQualifyingCreator =
                String(p?.creatorId || "") === String(user?.id || "") &&
                (allowedRoleStatus.has(stc) ||
                  (stc === "private" && viewerCanSeePrivate));
              const getPid = (a) =>
                String(a.projectID || a.projectId || a.projectid || "");
              const actsForProject = (activities || []).filter(
                (a) => getPid(a) === String(p.id)
              );
              const hasQualifyingActRoles = actsForProject.some((act) => {
                const visOk = allowedVisibility.has(
                  normVisibility(act?.visibility)
                );
                if (!visOk) return false;
                const arr = Array.isArray(act?.assignments)
                  ? act.assignments
                  : [];
                const anyAssg = arr.some((a) => {
                  const status = normAssignStatus(a?.masking);
                  if (!allowedRoleStatus.has(status)) return false;
                  if (status === "private" && !viewerCanSeePrivate)
                    return false;
                  return matchAssignmentToUser(a, user);
                });
                if (anyAssg) return true;
                // Fallback: synthesize creator role if viewer can see private
                if (
                  String(act?.creatorId || "") === String(user?.id || "") &&
                  viewerCanSeePrivate
                )
                  return true;
                return false;
              });
              const hasQualifyingStakeholder = hasAnyQualifyingStakeholder;
              const allowByStatus =
                hasQualifyingStakeholder ||
                hasQualifyingActRoles;
              
              return allowByStatus ? acc + 1 : acc;
            }, 0);
            if (qualifyingCount > 0) return null;
            return (
              <div className={styles.empty}>
                {t("no Work Experiences Found") ||
                  "No work experiences found for this user based on visibility rules."}
              </div>
            );
          })()}
          {projects.length === 0 ? (
            <div className={styles.empty}>
              {t("no User Projects Found") || "No related projects found for this user."}
              {allProjectsCount > 0 && (
                <div className={styles.smallNote}>
                  {t("work Exp No Projects Note", { count: allProjectsCount }) ||
                    `(${allProjectsCount} projects exist but none matched owner/seller/producer/stakeholder or client for this user.) The user's ID or email might be missing in project fields or project structure differs.`}
                </div>
              )}
            </div>
          ) : (
            <ul className={styles.simpleList}>
              {projects.map((p) => {
                // removed cover/avatar display per request
                const userStakeholders = [
                  ...(Array.isArray(p.stakeholders) ? p.stakeholders.filter((s) => s.userId === user.id) : []),
                  ...(Array.isArray(p.team) ? p.team.filter((s) => s.userId === user.id) : [])
                ];
                const stakeholderRow = userStakeholders[0] || null; // keep one for dates
                // Work Experiences visibility rule:
                // - Only show entries explicitly marked public or private
                // - If viewer is allowed (admin, self, or belongs to the project), also show private
                const viewer = currentUser;
                const canSeePrivate = isViewerAuthorizedForPrivate(
                  viewer,
                  user,
                  p
                );
                // Project-level visibility must be public or private (exclude hidden)
                const projVis = normVisibility(p?.visibility);
                if (!allowedVisibility.has(projVis)) {
                  return null;
                }
                // Determine if there are any qualifying activity roles for this user in this project
                const getPid = (a) =>
                  String(a.projectID || a.projectId || a.projectid || "");
                const actsForProject = (activities || []).filter(
                  (a) => getPid(a) === String(p.id)
                );
                const hasQualifyingActRoles = actsForProject.some((act) => {
                  const visOk = allowedVisibility.has(
                    normVisibility(act?.visibility)
                  );
                  if (!visOk) return false;
                  const arr = Array.isArray(act?.assignments)
                    ? act.assignments
                    : [];
                  return arr.some((a) => {
                    // Skip creator role
                    if (a?.role && a.role.toLowerCase() === "creator")
                      return false;
                    const status = normAssignStatus(a?.masking);
                    if (!allowedRoleStatus.has(status)) return false;
                    if (status === "private" && !canSeePrivate) return false;
                    return matchAssignmentToUser(a, user);
                  });
                });
                const qualifyingStakeholders = userStakeholders.filter((s) => {
                  const sst = normAssignStatus(s?.assignment?.masking);
                  return (
                    allowedRoleStatus.has(sst) ||
                    (sst === "private" && canSeePrivate)
                  );
                });
                const hasQualifyingStakeholder =
                  qualifyingStakeholders.length > 0;
                // Don't consider creator role for Work Experiences
                const allowByStatus =
                  hasQualifyingStakeholder || hasQualifyingActRoles;
                if (!allowByStatus) return null;

                // Project-level stakeholder roles only (activity roles will be shown separately)
                const stakeholderRolesWithStatus = [];
                const canSeePending = isViewerAuthorizedForPending(viewer, user);

                // Add stakeholder roles with status only
                if (hasQualifyingStakeholder) {
                  qualifyingStakeholders.forEach((s) => {
                    const role = s.role || "Stakeholder";
                    const status = normAssignStatus(s?.assignment?.masking);
                    // Filter out pending roles for unauthorized viewers
                    if (status === "pending" && !canSeePending) return;
                    // Check for duplicate roles
                    const isDuplicate = stakeholderRolesWithStatus.some(
                      (r) => r.role === role && r.status === status
                    );
                    if (isDuplicate) return;
                    stakeholderRolesWithStatus.push({ role, status });
                  });
                }

                // Collect activity roles for separate display
                const activityRolesForDisplay = [];
                actsForProject.forEach((act) => {
                  const visOk = allowedVisibility.has(
                    normVisibility(act?.visibility)
                  );
                  if (!visOk) return;
                  const arr = Array.isArray(act?.assignments)
                    ? act.assignments
                    : [];
                  const userRolesInActivity = [];
                  arr.forEach((a) => {
                    if (a?.role && a.role.toLowerCase() === "creator") return;
                    const status = normAssignStatus(a?.masking);
                    if (!allowedRoleStatus.has(status)) return;
                    if (status === "private" && !canSeePrivate) return;
                    // Filter out pending roles for unauthorized viewers
                    if (status === "pending" && !canSeePending) return;
                    if (matchAssignmentToUser(a, user) && a.role) {
                      userRolesInActivity.push({ role: a.role, status });
                    }
                  });
                  if (userRolesInActivity.length > 0) {
                    activityRolesForDisplay.push({
                      activity: act,
                      roles: userRolesInActivity
                    });
                  }
                });

                // Render project stakeholder roles with status icons
                const projectRolesDisplay = stakeholderRolesWithStatus.length > 0
                  ? stakeholderRolesWithStatus.map((r, idx) => {
                      const rk = String(r.role).toLowerCase();
                      const st = String(r.status || "").toLowerCase();
                      return (
                        <span key={`${rk}|${st}|${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', marginRight: '8px' }}>
                          {String(r.role).toUpperCase()}
                          {st === "pending" ? (
                            <PendingIcon
                              className={`${styles.statusIcon} ${styles.statusPending}`}
                              title={tt("pending") || "pending"}
                            />
                          ) : st === "masked" ? (
                            <MaskedIcon
                              className={`${styles.statusIcon} ${styles.statusMasked}`}
                              title={tt("masked") || "masked"}
                            />
                          ) : st === "rejected" ? (
                            <RejectedIcon
                              className={`${styles.statusIcon} ${styles.statusRejected}`}
                              title={tt("rejected") || "rejected"}
                            />
                          ) : null}
                        </span>
                      );
                    })
                  : "—";
                let partStart = stakeholderRow?.participationStart;
                let partEnd = stakeholderRow?.participationEnd;
                const projectStart =
                  p?.schedule?.current?.startDate ||
                  p?.schedule?.baseline?.startDate;
                const projectEnd =
                  p?.schedule?.current?.finishDate ||
                  p?.schedule?.baseline?.finishDate;
                if (!partStart && projectStart)
                  partStart = projectStart.substring(0, 10);
                if (!partEnd && projectEnd)
                  partEnd = projectEnd.substring(0, 10);
                const startStr = partStart
                  ? String(partStart).substring(0, 10)
                  : "";
                const endStr = partEnd ? String(partEnd).substring(0, 10) : "";
                const isOngoing = !endStr;
                // Two-line format: Project and Role line with dates
                const projMin = projectStart
                  ? projectStart.substring(0, 10)
                  : null;
                const projMax = projectEnd ? projectEnd.substring(0, 10) : null;
                const startVal = psByProject[p.id] ?? startStr;
                const endVal = peByProject[p.id] ?? endStr;
                return (
                  <li key={p.id} className={styles.projectListItem}>
                    {!stakeholderRow && (projectRolesDisplay !== "—" || activityRolesForDisplay.length === 0) && (
                      <div className={styles.workExpMeta}>
                        <div className={styles.workExpLine}>
                          <span className={styles.workExpLabel}>{t("project") || "Project"}:</span>
                          <a
                            href={`/projects/${p.id}`}
                            className={styles.inlineProjectLink}
                          >
                            {p.projectname}
                          </a>
                          {(startStr || endStr) && (
                            <span style={{ marginLeft: '8px', fontSize: '0.9em', color: '#666' }}>
                              ({startStr ? formatDate(startStr) : (tt("notAvailable") || "N/A")} – {endStr ? formatDate(endStr) : (isOngoing ? (tt("ongoing") || "ongoing") : (tt("notAvailable") || "N/A"))})
                            </span>
                          )}
                        </div>
                        {projectRolesDisplay !== "—" && (
                          <div className={styles.workExpLine}>
                            <span className={styles.workExpLabel}>{t("role") || "Role"}:</span>
                            <span>{projectRolesDisplay}</span>
                          </div>
                        )}
                      </div>
                    )}
                    {stakeholderRow && (projectRolesDisplay !== "—" || activityRolesForDisplay.length === 0) && editingWorkExp ? (
                      <form
                        className={styles.workExpMeta}
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const formData = new FormData(e.currentTarget);
                          const newStart = formData.get("ps");
                          const newEnd = formData.get("pe");
                          await doSaveParticipation(
                            p,
                            stakeholderRow,
                            newStart,
                            newEnd,
                            projMin,
                            projMax
                          );
                        }}
                      >
                        {/* Hidden inputs hold current values for submit */}
                        <input type="hidden" name="ps" value={startVal || ""} />
                        <input type="hidden" name="pe" value={endVal || ""} />
                        <div className={styles.workExpLine}>
                          <span className={styles.workExpLabel}>{t("project") || "Project"}:</span>
                          <a
                            href={`/projects/${p.id}`}
                            className={styles.inlineProjectLink}
                          >
                            {p.projectname}
                          </a>
                        </div>
                        <div className={styles.workExpLine}>
                          <span className={styles.workExpLabel}>{t("role") || "Role"}:</span>
                          <span>{projectRolesDisplay}</span>
                          <span> | </span>
                          <span className={styles.dateInlineEdit}>
                            <span
                              className={styles.dateDisplay}
                              title={t("editStartDate") || "Edit start date"}
                              onClick={() => {
                                if (psByProject[p.id] === undefined) {
                                  setPsByProject((prev) => ({
                                    ...prev,
                                    [p.id]: startStr || "",
                                  }));
                                }
                                setEditingParticipation({
                                  projectId: p.id,
                                  field: "ps",
                                });
                              }}
                            >
                              {startVal || (t("notAvailable") || "N/A")}
                            </span>
                            {editingParticipation?.projectId === p.id &&
                              editingParticipation.field === "ps" && (
                                <div className={styles.datePopover}>
                                  <div className={styles.datePopoverRow}>
                                    <DateInputL10n
                                      value={startVal || ""}
                                      onChange={(val) =>
                                        setPsByProject((prev) => ({
                                          ...prev,
                                          [p.id]: val,
                                        }))
                                      }
                                      className={styles.inlineDateInputPopover}
                                      {...(projMin ? { min: projMin } : {})}
                                      {...(projMax ? { max: projMax } : {})}
                                    />
                                    <button
                                      type="button"
                                      className={styles.datePopoverBtn}
                                      onClick={async () => {
                                        const ns =
                                          psByProject[p.id] ?? startStr;
                                        const ne = peByProject[p.id] ?? endStr;
                                        await doSaveParticipation(
                                          p,
                                          stakeholderRow,
                                          ns,
                                          ne,
                                          projMin,
                                          projMax
                                        );
                                        setEditingParticipation(null);
                                      }}
                                    >
                                      {t("done") || "Done"}
                                    </button>
                                    <button
                                      type="button"
                                      className={`${styles.datePopoverBtn} ${styles.datePopoverBtnSecondary}`}
                                      onClick={() => {
                                        setPsByProject((prev) => ({
                                          ...prev,
                                          [p.id]: startStr || "",
                                        }));
                                        setEditingParticipation(null);
                                      }}
                                    >
                                      {t("cancel") || "Cancel"}
                                    </button>
                                  </div>
                                </div>
                              )}
                          </span>
                          <span>–</span>
                          <span className={styles.dateInlineEdit}>
                            <span
                              className={styles.dateDisplay}
                              title={t("editEndDate") || "Edit end date"}
                              onClick={() => {
                                if (peByProject[p.id] === undefined) {
                                  setPeByProject((prev) => ({
                                    ...prev,
                                    [p.id]: endStr || "",
                                  }));
                                }
                                setEditingParticipation({
                                  projectId: p.id,
                                  field: "pe",
                                });
                              }}
                            >
                              {endVal || (isOngoing ? (t("ongoing") || "ongoing") : (t("notAvailable") || "N/A"))}
                            </span>
                            {editingParticipation?.projectId === p.id &&
                              editingParticipation.field === "pe" && (
                                <div className={styles.datePopover}>
                                  <div className={styles.datePopoverRow}>
                                    <DateInputL10n
                                      value={endVal || ""}
                                      onChange={(val) =>
                                        setPeByProject((prev) => ({
                                          ...prev,
                                          [p.id]: val,
                                        }))
                                      }
                                      className={styles.inlineDateInputPopover}
                                      {...(projMin ? { min: projMin } : {})}
                                      {...(projMax ? { max: projMax } : {})}
                                    />
                                    <button
                                      type="button"
                                      className={styles.datePopoverBtn}
                                      onClick={async () => {
                                        const ns =
                                          psByProject[p.id] ?? startStr;
                                        const ne = peByProject[p.id] ?? endStr;
                                        await doSaveParticipation(
                                          p,
                                          stakeholderRow,
                                          ns,
                                          ne,
                                          projMin,
                                          projMax
                                        );
                                        setEditingParticipation(null);
                                      }}
                                    >
                                      {t("done") || "Done"}
                                    </button>
                                    <button
                                      type="button"
                                      className={`${styles.datePopoverBtn} ${styles.datePopoverBtnSecondary}`}
                                      onClick={() => {
                                        setPeByProject((prev) => ({
                                          ...prev,
                                          [p.id]: endStr || "",
                                        }));
                                        setEditingParticipation(null);
                                      }}
                                    >
                                      {t("cancel") || "Cancel"}
                                    </button>
                                  </div>
                                </div>
                              )}
                          </span>
                        </div>
                        {participationMsg && (
                          <span className={styles.participationMsg}>
                            {participationMsg}
                          </span>
                        )}
                      </form>
                    ) : (
                      <div className={styles.workExpMeta}>
                        <div className={styles.workExpLine}>
                          <span className={styles.workExpLabel}>{t("project") || "Project"}:</span>
                          <a
                            href={`/projects/${p.id}`}
                            className={styles.inlineProjectLink}
                          >
                            {p.projectname}
                          </a>
                          {(startStr || endStr) && (
                            <span style={{ marginLeft: '8px', fontSize: '0.9em', color: '#666' }}>
                              ({startStr ? formatDate(startStr) : (t("notAvailable") || "N/A")} – {endStr ? formatDate(endStr) : (isOngoing ? (t("ongoing") || "ongoing") : (t("notAvailable") || "N/A"))})
                            </span>
                          )}
                        </div>
                        {projectRolesDisplay !== "—" && (
                          <div className={styles.workExpLine}>
                            <span className={styles.workExpLabel}>{t("role") || "Role"}:</span>
                            <span>{projectRolesDisplay}</span>
                          </div>
                        )}
                      </div>
                    )}
                    {stakeholderRow && (projectRolesDisplay !== "—" || activityRolesForDisplay.length === 0) && (
                      (() => {
                        // current values: prefer local edits, then stakeholder stored values
                        const cur = {
                          responsibilities:
                            (notesByProject[p.id]?.responsibilities ??
                              stakeholderRow?.responsibilities) ||
                            "",
                          achievements:
                            (notesByProject[p.id]?.achievements ??
                              stakeholderRow?.achievements) ||
                            "",
                          skillsTools:
                            (notesByProject[p.id]?.skillsTools ??
                              stakeholderRow?.skillsTools) ||
                            "",
                        };
                        if (editingWorkExp) {
                          return (
                            <div className={styles.stakeholderNotes}>
                              <div className={styles.noteBlock}>
                                <label className={styles.noteLabel}>
                                  {t("responsibilities") || "Responsibilities"}
                                </label>
                                <textarea
                                  className={styles.noteTextarea}
                                  value={cur.responsibilities}
                                  onChange={(e) => {
                                    const next = {
                                      ...cur,
                                      responsibilities: e.target.value,
                                    };
                                    setNotesByProject((prev) => ({
                                      ...prev,
                                      [p.id]: next,
                                    }));
                                    scheduleNotesSave(p, stakeholderRow, next);
                                  }}
                                  placeholder={t("describeResponsibilities") || "Describe responsibilities..."}
                                />
                              </div>
                              <div className={styles.noteBlock}>
                                <label className={styles.noteLabel}>
                                  {t("achievementsResults") || "Achievements / Results"}
                                </label>
                                <textarea
                                  className={styles.noteTextarea}
                                  value={cur.achievements}
                                  onChange={(e) => {
                                    const next = {
                                      ...cur,
                                      achievements: e.target.value,
                                    };
                                    setNotesByProject((prev) => ({
                                      ...prev,
                                      [p.id]: next,
                                    }));
                                    scheduleNotesSave(p, stakeholderRow, next);
                                  }}
                                  placeholder={t("keyAchievements") || "Key achievements or results..."}
                                />
                              </div>
                              <div className={styles.noteBlock}>
                                <label className={styles.noteLabel}>
                                  {t("skillsToolsUsed") || "Skills / Tools Used"}
                                </label>
                                <textarea
                                  className={styles.noteTextarea}
                                  value={cur.skillsTools}
                                  onChange={(e) => {
                                    const next = {
                                      ...cur,
                                      skillsTools: e.target.value,
                                    };
                                    setNotesByProject((prev) => ({
                                      ...prev,
                                      [p.id]: next,
                                    }));
                                    scheduleNotesSave(p, stakeholderRow, next);
                                  }}
                                  placeholder={t("skillsToolsPlaceholder") || "Technologies, tools, or skills..."}
                                />
                              </div>
                            </div>
                          );
                        }
                        // View mode: show only non-empty note blocks as read-only text
                        const blocks = [
                          {
                            label: t("responsibilities") || "Responsibilities",
                            value: cur.responsibilities,
                          },
                          {
                            label: t("achievementsResults") || "Achievements / Results",
                            value: cur.achievements,
                          },
                          {
                            label: t("skillsToolsUsed") || "Skills / Tools Used",
                            value: cur.skillsTools,
                          },
                        ].filter((b) => (b.value || "").trim().length > 0);
                        if (blocks.length === 0) return null;
                        return (
                          <div className={styles.stakeholderNotes}>
                            {blocks.map((b) => (
                              <div key={b.label} className={styles.noteBlock}>
                                <label className={styles.noteLabel}>
                                  {b.label}
                                </label>
                                <div className={styles.noteText}>{b.value}</div>
                              </div>
                            ))}
                          </div>
                        )
                      })
                    )}
                    {/* Per-project user activities */}
                    {(() => {
                      if (!activityRolesForDisplay.length) return null;
                      // Only show activity roles if there are actual activity roles (not just project-level roles)
                      // Project-level roles are already shown in projectRolesDisplay
                      return (
                        <div
                          className={`${styles.userProjectActivities} ${styles.userProjectActivitiesOffset}`}
                        >
                          <div
                            className={styles.workExpLabel}
                            style={{ marginTop: 4 }}
                          >
                            {t("activitiesLabel") || "Activities:"}
                          </div>
                          <ul className={styles.activityMiniList}>
                            {activityRolesForDisplay.map(({ activity: act, roles }) => {
                              // Render activity with roles and status icons
                              const rolesWithIcons = roles.map((r, idx) => {
                                const rk = String(r.role).toLowerCase();
                                const st = String(r.status || "").toLowerCase();
                                return (
                                  <span key={`${rk}|${st}|${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', marginRight: '8px' }}>
                                    {String(r.role).toUpperCase()}
                                    {st === "pending" ? (
                                      <PendingIcon
                                        className={`${styles.statusIcon} ${styles.statusPending}`}
                                        title={tt("pending") || "pending"}
                                      />
                                    ) : st === "masked" ? (
                                      <MaskedIcon
                                        className={`${styles.statusIcon} ${styles.statusMasked}`}
                                        title={tt("masked") || "masked"}
                                      />
                                    ) : st === "rejected" ? (
                                      <RejectedIcon
                                        className={`${styles.statusIcon} ${styles.statusRejected}`}
                                        title={tt("rejected") || "rejected"}
                                      />
                                    ) : null}
                                  </span>
                                );
                              });
                              
                              return (
                                <li
                                  key={act.id}
                                  className={styles.activityMiniItem}
                                >
                                  <a
                                    href={`/activitys/${act.id}`}
                                    className={styles.inlineActivityLink}
                                  >
                                    {act.activityname || act.name || `(Activity ${act.id})`}
                                  </a>
                                  <span className={styles.activityRoleList}>
                                    {rolesWithIcons.length > 0 && (
                                      <>
                                        <span style={{ margin: '0 4px' }}>:</span>
                                        {rolesWithIcons.map((icon, idx) => (
                                          <React.Fragment key={idx}>{icon}</React.Fragment>
                                        ))}
                                      </>
                                    )}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })()}
                  </li>
                );
              })}
            </ul>
          )}
          {canEditBio && editingWorkExp && (
            <div className={styles.workExpActionsBar}>
              <button
                type="button"
                className={styles.saveBtn}
                onClick={async () => {
                  // flush pending stakeholder note timers
                  await flushAllPendingNoteSaves();
                  // flush pending activity description timers
                  const timers = Object.assign({}, activityDescTimers.current);
                  for (const [aid, t] of Object.entries(timers)) {
                    if (t) clearTimeout(t);
                    const draftVal = activityDescDrafts[aid];
                    const act = activities.find((a) => a.id === aid);
                    if (act && draftVal !== undefined) {
                      await saveActivityDescription(act, draftVal);
                    }
                    delete activityDescTimers.current[aid];
                  }
                  setEditingWorkExp(false);
                  setEditingParticipation(null);
                }}
              >
                {t("save") || "Save"}
              </button>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={() => {
                  // cancel timers
                  Object.values(activityDescTimers.current).forEach(
                    (t) => t && clearTimeout(t)
                  );
                  activityDescTimers.current = {};
                  // revert drafts
                  setActivityDescDrafts({});
                  setNotesByProject({});
                  setPsByProject({});
                  setEditingWorkExp(false);
                  setEditingParticipation(null);
                }}
              >
                {t("cancel") || "Cancel"}
              </button>
            </div>
          )}
        </section>

        {/* All Tasks Section */}
        <section className={styles.sectionCard}>
          <div
            style={{
              display: "flex",
              gap: "12px",
              alignItems: "center",
              marginBottom: "12px",
            }}
          >
            <h3 style={{ margin: 0 }}>{t("allTasks") || "All Tasks"}</h3>
            <select
              value={taskStatusFilter}
              onChange={(e) => setTaskStatusFilter(e.target.value)}
              className={styles.statusFilterSelect}
            >
              <option value="all">{t("allStatus") || "All Status"}</option>
              <option value="completed">{t("completed") || "Completed"}</option>
              <option value="in-progress">{t("inProgress") || "In Progress"}</option>
              <option value="planned">{t("planned") || "Planned"}</option>
              <option value="on-hold">{t("onHold") || "On Hold"}</option>
            </select>
          </div>
          {(() => {
            const uid = String(user?.id || "");
            // Collect all tasks from tasks state (with status filter)
            const allTasks = [];
            tasks.forEach((taskItem) => {
              // Apply status filter
              if (taskStatusFilter !== "all") {
                const status = (taskItem.status || taskItem.state || "").toLowerCase();
                if (taskStatusFilter === "completed") {
                  if (
                    status !== "completed" &&
                    status !== "done" &&
                    status !== "finished"
                  )
                    return false;
                } else if (taskStatusFilter === "in-progress") {
                  if (
                    status !== "in-progress" &&
                    status !== "in progress" &&
                    status !== "inprogress" &&
                    status !== "active"
                  )
                    return false;
                } else if (taskStatusFilter === "planned") {
                  if (
                    status !== "planned" &&
                    status !== "pending" &&
                    status !== "not started"
                  )
                    return false;
                } else if (taskStatusFilter === "on-hold") {
                  if (
                    status !== "on-hold" &&
                    status !== "on hold" &&
                    status !== "paused"
                  )
                    return false;
                }
              }

              // Find the activity for this task
              const activity = allActivities.find(a => String(a.id) === String(taskItem._activityId));
              const projectId = activity?.projectID || activity?.projectId || activity?.projectid;

              allTasks.push({
                task: taskItem,
                activity: activity,
                projectId: projectId,
              });
            });

            if (allTasks.length === 0) {
              return (
                <div className={styles.empty}>
                  {taskStatusFilter === "all"
                    ? (t("noTasksFoundForUser") || "No tasks found for this user.")
                    : (t("noFilteredTasksFoundForUser", { status: taskStatusFilter }) || `No ${taskStatusFilter} tasks found for this user.`)}
                </div>
              );
            }

            // Group by project
            const byProject = {};
            allTasks.forEach(({ task, activity, projectId }) => {
              if (!byProject[projectId]) {
                const proj = projects.find(
                  (p) => String(p.id) === String(projectId)
                );
                byProject[projectId] = {
                  project: proj,
                  tasks: [],
                };
              }
              byProject[projectId].tasks.push({ task, activity });
            });

            return (
              <div>
                {Object.values(byProject).map(({ project: proj, tasks }) => {
                  if (!proj) return null;
                  return (
                    <div key={proj.id} className={styles.completedProjectGroup}>
                      <h4 className={styles.completedProjectName}>
                        {t("project") || "Project"}:{" "}
                        <a href={`/projects/${proj.id}`}>
                          {proj.projectname || (t("untitledProject") || "Untitled Project")}
                        </a>
                      </h4>
                      <ul className={styles.completedTasksList}>
                        {tasks.map(({ task, activity: act }) => {
                          const st = (task.start || task.startDate || "")
                            .toString()
                            .substring(0, 10);
                          const en = (task.end || task.finish || task.endDate || "")
                            .toString()
                            .substring(0, 10);
                          const taskStatus = task.status || task.state || "N/A";
                          return (
                            <li
                              key={`${act.id}-${task.id || task.name}`}
                              className={styles.completedTaskItem}
                            >
                              <div className={styles.completedTaskRow}>
                                <span className={styles.completedTaskName}>
                                  Task: {task.name || task.title || "(Task)"}
                                </span>
                                <span className={styles.completedTaskSep}>
                                  |
                                </span>
                                <span className={styles.completedTaskStatus}>
                                  Status: {taskStatus}
                                </span>
                                <span className={styles.completedTaskSep}>
                                  |
                                </span>
                                <span className={styles.completedTaskActivity}>
                                  Activity:{" "}
                                  <a href={`/activitys/${act.id}`}>
                                    {act.activityname || "Untitled"}
                                  </a>
                                </span>
                                {(st || en) && (
                                  <>
                                    <span className={styles.completedTaskSep}>
                                      |
                                    </span>
                                    <span className={styles.completedTaskDates}>
                                      {(st ? formatDate(st) : "?")}
                                      –
                                      {(en ? formatDate(en) : "?")}
                                    </span>
                                  </>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </section>

        {/* Resources Section */}
        <section className={styles.sectionCard}>
          <h3>{t("resources") || "Resources"}</h3>
          {(() => {
            const resourcesList = Array.isArray(resources) ? resources : [];
            if (resourcesList.length === 0) return (
              <div className={styles.empty}>
                {t("noRelatedResources") || "No related resources."}
              </div>
            );
            return (
              <>
                {resourcesList.slice(0, resourcesMore ? undefined : 3).map((s) => {
                  const roles = rolesForResource(s);

                  // Debug: Check for pending roles
                  const pendingRoles = roles.filter(r => r.status === 'pending');

                  // Skip if user only has creator role (roles will be empty after filtering)
                if (roles.length === 0) return null;

                const name = s.resourcename || s.name || "Untitled Resource";

                // Resolve activities from ActivityID (string or array)
                const actIds = Array.isArray(s.ActivityID)
                  ? s.ActivityID.filter(Boolean).map((x) => String(x))
                  : s.ActivityID
                  ? [String(s.ActivityID)]
                  : [];
                const actsForResource = actIds
                  .map((aid) => activityById.get(String(aid)))
                  .filter(Boolean);

                // Unique projects from activities
                const projSet = new Map();
                actsForResource.forEach((a) => {
                  const pid = String(
                    a?.projectID || a?.projectId || a?.projectid || ""
                  );
                  if (pid && !projSet.has(pid)) {
                    const p = projectById.get(pid);
                    if (p) projSet.set(pid, p);
                  }
                });
                const projsForResource = Array.from(projSet.values());

                return (
                  <div key={s.id} className={styles.toolCard}>
                    <div className={styles.toolHeader}>
                      <div className={styles.toolTitleRow}>
                        {(() => {
                          const apiBase = getAPIBaseURL();
                          const cov = s.coverImage || s.coverimage;
                          if (cov) {
                            const src = String(cov).startsWith("/uploads")
                              ? `${apiBase}${cov}`
                              : cov;
                            return (
                              <img
                                src={src}
                                alt={name}
                                className={styles.toolThumb}
                                onError={(e) =>
                                  (e.currentTarget.style.display = "none")
                                }
                              />
                            );
                          }
                          const initials = (name || "S")
                            .substring(0, 2)
                            .toUpperCase();
                          return (
                            <div className={styles.toolThumbFallback}>
                              {initials}
                            </div>
                          );
                        })()}
                        <div className={styles.toolName}>
                          <a
                            className={styles.inlineLink}
                            href={`/resources/${s.id}`}
                          >
                            {name}
                          </a>
                        </div>
                      </div>
                      {roles && roles.length > 0 && (
                        <div className={styles.badgeRow}>
                          {roles
                            .filter((r) => {
                              const st = String(r.status || "").toLowerCase();
                              return canViewerSeeRole(st, s);
                            })
                            .map((r) => {
                            const rk = String(r.role || r).toLowerCase();
                            const st = String(r.status || "").toLowerCase();
                            const cls = `${styles.roleBadge} ${
                              styles[`role_${rk}`] || ""
                            }`;
                            return (
                              <span
                                key={`${rk}|${st}`}
                                className={cls}
                                title={`Role: ${rk} (${st || "public"})`}
                              >
                                {String(rk).toUpperCase()}
                                {st === "pending" ? (
                                  <PendingIcon
                                    className={`${styles.statusIcon} ${styles.statusPending}`}
                                    title={tt("pending") || "pending"}
                                  />
                                ) : st === "masked" ? (
                                  <MaskedIcon
                                    className={`${styles.statusIcon} ${styles.statusMasked}`}
                                    title={tt("masked") || "masked"}
                                  />
                                ) : st === "rejected" ? (
                                  <RejectedIcon
                                    className={`${styles.statusIcon} ${styles.statusRejected}`}
                                    title={tt("rejected") || "rejected"}
                                  />
                                ) : null}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    {Array.isArray(actsForResource) && actsForResource.length > 0 && (
                      <div className={styles.materialMetaLine}>
                        <span className={styles.workExpLabel}>{t("activity") || "Activity"}:</span>
                        {renderList(actsForResource, "act", s.id)}
                      </div>
                    )}
                    {Array.isArray(projsForResource) && projsForResource.length > 0 && (
                      <div className={styles.materialMetaLine}>
                        <span className={styles.workExpLabel}>{t("project") || "Project"}:</span>
                        {renderList(projsForResource, "proj", s.id)}
                      </div>
                    )}
                  </div>
                );
              })}
              </>
            );
          })()}
          {(() => {
            const resourcesList = Array.isArray(resources) ? resources : [];
            return resourcesList.length > 3 && (
              <button
                type="button"
                className={styles.showMoreBtn}
                onClick={() => setResourcesMore(!resourcesMore)}
              >
                {resourcesMore
                  ? (tt("showLess") || "Show less")
                  : (tt("showMoreCount", { count: resourcesList.length - 3 }) || `Show More (${resourcesList.length - 3})`)}
              </button>
            );
          })()}
        </section>

        {/* Inbox and Posts / Contributions sections removed per user request */}
      </div>

      {/* Right Sidebar - AI-Powered User Insights */}
      <aside className={styles.rightSideColumn}>
        <div className={styles.sideCard}>
          {/* Beta Notice */}
          <div
            style={{
              background: "linear-gradient(135deg, #fff3cd 0%, #ffeaa7 100%)",
              padding: "12px",
              borderRadius: "8px",
              marginBottom: "16px",
              border: "1px solid #ffd93d",
              display: "flex",
              alignItems: "flex-start",
              gap: "10px",
            }}
          >
            <span style={{ fontSize: "24px", flexShrink: 0 }}>🚧</span>
            <div style={{ flex: 1 }}>
              <div
                style={{
                  fontWeight: "bold",
                  fontSize: "13px",
                  marginBottom: "4px",
                  color: "#856404",
                }}
              >
                {t("futureDevelopment") ||
                  "Future Development - AI User Analytics"}
              </div>
              <p
                style={{
                  fontSize: "12px",
                  margin: 0,
                  lineHeight: "1.5",
                  color: "#856404",
                  opacity: 0.9,
                }}
              >
                {t("aiFeaturesFuture") ||
                  "These AI-powered features are planned for future implementation. The visualizations below demonstrate potential capabilities."}
              </p>
            </div>
          </div>

          <h3>{t("aiUserAnalytics") || "🤖 AI User Analytics"}</h3>
          <div className={styles.aiPlaceholder}>
            <p style={{ fontSize: "14px", opacity: 0.8, marginBottom: "15px" }}>
              <strong>
                {t("futureAiFeatures") || "Future AI-Powered Features:"}
              </strong>
            </p>

            <div
              style={{
                fontSize: "13px",
                lineHeight: "1.7",
                marginBottom: "20px",
              }}
            >
              <h4
                style={{
                  fontSize: "14px",
                  marginBottom: "8px",
                  color: "#1976d2",
                }}
              >
                {t("activityIntelligence") || "📊 Activity Intelligence"}
              </h4>
              <div
                style={{
                  background: "#f5f5f5",
                  padding: "10px",
                  borderRadius: "4px",
                  marginBottom: "8px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    marginBottom: "5px",
                  }}
                >
                  <div
                    style={{
                      flex: 1,
                      background: "#e3f2fd",
                      height: "8px",
                      borderRadius: "4px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: "75%",
                        height: "100%",
                        background: "#1976d2",
                      }}
                    ></div>
                  </div>
                  <span style={{ fontSize: "11px", opacity: 0.7 }}>
                    75% {t("active") || "active"}
                  </span>
                </div>
                <div style={{ fontSize: "11px", opacity: 0.6 }}>
                  🔥 {t("peakHours") || "Peak hours"}: 9-11 AM, 2-4 PM
                </div>
              </div>
              <ul style={{ paddingLeft: "20px", opacity: 0.7 }}>
                <li>{t("responseTimePatterns") || "Response time patterns"}</li>
                <li>
                  {t("taskCompletionVelocity") ||
                    "Task completion velocity trends"}
                </li>
                <li>
                  {t("workloadDistribution") ||
                    "Workload distribution across projects"}
                </li>
              </ul>
            </div>

            <div
              style={{
                fontSize: "13px",
                lineHeight: "1.7",
                marginBottom: "20px",
              }}
            >
              <h4
                style={{
                  fontSize: "14px",
                  marginBottom: "8px",
                  color: "#1976d2",
                }}
              >
                {t("collaborationNetwork") || "🔗 Collaboration Network"}
              </h4>
              <div
                style={{
                  background: "#f5f5f5",
                  padding: "10px",
                  borderRadius: "4px",
                  marginBottom: "8px",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    display: "inline-block",
                    position: "relative",
                    width: "120px",
                    height: "80px",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      top: "50%",
                      left: "50%",
                      transform: "translate(-50%, -50%)",
                      width: "32px",
                      height: "32px",
                      background: "#1976d2",
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "white",
                      fontSize: "10px",
                      fontWeight: "bold",
                      zIndex: 3,
                    }}
                  >
                    YOU
                  </div>
                  <div
                    style={{
                      position: "absolute",
                      top: "10px",
                      left: "10px",
                      width: "24px",
                      height: "24px",
                      background: "#4caf50",
                      borderRadius: "50%",
                      border: "2px solid #e3f2fd",
                    }}
                  ></div>
                  <div
                    style={{
                      position: "absolute",
                      top: "10px",
                      right: "10px",
                      width: "24px",
                      height: "24px",
                      background: "#ff9800",
                      borderRadius: "50%",
                      border: "2px solid #e3f2fd",
                    }}
                  ></div>
                  <div
                    style={{
                      position: "absolute",
                      bottom: "10px",
                      left: "10px",
                      width: "24px",
                      height: "24px",
                      background: "#9c27b0",
                      borderRadius: "50%",
                      border: "2px solid #e3f2fd",
                    }}
                  ></div>
                  <div
                    style={{
                      position: "absolute",
                      bottom: "10px",
                      right: "10px",
                      width: "24px",
                      height: "24px",
                      background: "#f44336",
                      borderRadius: "50%",
                      border: "2px solid #e3f2fd",
                    }}
                  ></div>
                  <svg
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: "100%",
                      zIndex: 1,
                    }}
                  >
                    <line
                      x1="60"
                      y1="40"
                      x2="22"
                      y2="22"
                      stroke="#ccc"
                      strokeWidth="1"
                    />
                    <line
                      x1="60"
                      y1="40"
                      x2="98"
                      y2="22"
                      stroke="#ccc"
                      strokeWidth="1"
                    />
                    <line
                      x1="60"
                      y1="40"
                      x2="22"
                      y2="58"
                      stroke="#ccc"
                      strokeWidth="1"
                    />
                    <line
                      x1="60"
                      y1="40"
                      x2="98"
                      y2="58"
                      stroke="#ccc"
                      strokeWidth="1"
                    />
                  </svg>
                </div>
                <div
                  style={{ fontSize: "11px", opacity: 0.6, marginTop: "5px" }}
                >
                  8 {t("activeConnections") || "active connections"}
                </div>
              </div>
              <ul style={{ paddingLeft: "20px", opacity: 0.7 }}>
                <li>
                  {t("frequentCollaborators") ||
                    "Frequent collaborators identification"}
                </li>
                <li>{t("teamDynamics") || "Team dynamics visualization"}</li>
                <li>
                  {t("suggestedConnections") || "Suggested new connections"}
                </li>
              </ul>
            </div>

            <div
              style={{
                fontSize: "13px",
                lineHeight: "1.7",
                marginBottom: "20px",
              }}
            >
              <h4
                style={{
                  fontSize: "14px",
                  marginBottom: "8px",
                  color: "#1976d2",
                }}
              >
                {t("skillsExpertise") || "💡 Skills & Expertise"}
              </h4>
              <div
                style={{
                  background: "#f5f5f5",
                  padding: "10px",
                  borderRadius: "4px",
                  marginBottom: "8px",
                }}
              >
                <div style={{ marginBottom: "6px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "11px",
                      marginBottom: "2px",
                    }}
                  >
                    <span>Frontend Development</span>
                    <span style={{ opacity: 0.7 }}>92%</span>
                  </div>
                  <div
                    style={{
                      background: "#e0e0e0",
                      height: "6px",
                      borderRadius: "3px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: "92%",
                        height: "100%",
                        background: "linear-gradient(90deg, #4caf50, #8bc34a)",
                      }}
                    ></div>
                  </div>
                </div>
                <div style={{ marginBottom: "6px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "11px",
                      marginBottom: "2px",
                    }}
                  >
                    <span>Project Management</span>
                    <span style={{ opacity: 0.7 }}>78%</span>
                  </div>
                  <div
                    style={{
                      background: "#e0e0e0",
                      height: "6px",
                      borderRadius: "3px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: "78%",
                        height: "100%",
                        background: "linear-gradient(90deg, #2196f3, #03a9f4)",
                      }}
                    ></div>
                  </div>
                </div>
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "11px",
                      marginBottom: "2px",
                    }}
                  >
                    <span>Data Analysis</span>
                    <span style={{ opacity: 0.7 }}>65%</span>
                  </div>
                  <div
                    style={{
                      background: "#e0e0e0",
                      height: "6px",
                      borderRadius: "3px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: "65%",
                        height: "100%",
                        background: "linear-gradient(90deg, #ff9800, #ffc107)",
                      }}
                    ></div>
                  </div>
                </div>
              </div>
              <ul style={{ paddingLeft: "20px", opacity: 0.7 }}>
                <li>{t("skillGapAnalysis") || "Skill gap analysis"}</li>
                <li>
                  {t("domainKnowledgeMapping") || "Domain knowledge mapping"}
                </li>
              </ul>
            </div>

            <div
              style={{
                fontSize: "13px",
                lineHeight: "1.7",
                marginBottom: "20px",
              }}
            >
              <h4
                style={{
                  fontSize: "14px",
                  marginBottom: "8px",
                  color: "#1976d2",
                }}
              >
                {t("performanceMetrics") || "📈 Performance Metrics"}
              </h4>
              <div
                style={{
                  background: "#f5f5f5",
                  padding: "10px",
                  borderRadius: "4px",
                  marginBottom: "8px",
                }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "10px",
                  }}
                >
                  <div
                    style={{
                      textAlign: "center",
                      background: "white",
                      padding: "8px",
                      borderRadius: "4px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "20px",
                        fontWeight: "bold",
                        color: "#4caf50",
                      }}
                    >
                      85%
                    </div>
                    <div style={{ fontSize: "10px", opacity: 0.6 }}>
                      {t("onTimeRate") || "On-time rate"}
                    </div>
                  </div>
                  <div
                    style={{
                      textAlign: "center",
                      background: "white",
                      padding: "8px",
                      borderRadius: "4px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "20px",
                        fontWeight: "bold",
                        color: "#2196f3",
                      }}
                    >
                      4.7
                    </div>
                    <div style={{ fontSize: "10px", opacity: 0.6 }}>
                      {t("qualityScore") || "Quality score"}
                    </div>
                  </div>
                  <div
                    style={{
                      textAlign: "center",
                      background: "white",
                      padding: "8px",
                      borderRadius: "4px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "20px",
                        fontWeight: "bold",
                        color: "#ff9800",
                      }}
                    >
                      23
                    </div>
                    <div style={{ fontSize: "10px", opacity: 0.6 }}>
                      {t("tasksPerWeek") || "Tasks/week"}
                    </div>
                  </div>
                  <div
                    style={{
                      textAlign: "center",
                      background: "white",
                      padding: "8px",
                      borderRadius: "4px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "20px",
                        fontWeight: "bold",
                        color: "#9c27b0",
                      }}
                    >
                      ↗ 12%
                    </div>
                    <div style={{ fontSize: "10px", opacity: 0.6 }}>
                      {t("growth") || "Growth"}
                    </div>
                  </div>
                </div>
              </div>
              <ul style={{ paddingLeft: "20px", opacity: 0.7 }}>
                <li>
                  {t("productivityTrends") || "Productivity trends over time"}
                </li>
                <li>
                  {t("contributionImpact") || "Contribution impact assessment"}
                </li>
              </ul>
            </div>

            <div
              style={{
                fontSize: "13px",
                lineHeight: "1.7",
                marginBottom: "20px",
              }}
            >
              <h4
                style={{
                  fontSize: "14px",
                  marginBottom: "8px",
                  color: "#1976d2",
                }}
              >
                {t("smartRecommendations") || "🎯 Smart Recommendations"}
              </h4>
              <ul style={{ paddingLeft: "20px", opacity: 0.7 }}>
                <li>
                  {t("suitableProjects") || "Suitable projects based on skills"}
                </li>
                <li>
                  {t("optimalTaskAssignment") ||
                    "Optimal task assignment predictions"}
                </li>
                <li>
                  {t("learningPathSuggestions") || "Learning path suggestions"}
                </li>
                <li>
                  {t("careerGrowthOpportunities") ||
                    "Career growth opportunities"}
                </li>
              </ul>
            </div>

            <div
              style={{
                fontSize: "13px",
                lineHeight: "1.7",
                marginBottom: "20px",
              }}
            >
              <h4
                style={{
                  fontSize: "14px",
                  marginBottom: "8px",
                  color: "#1976d2",
                }}
              >
                {t("availabilityPrediction") || "⏰ Availability Prediction"}
              </h4>
              <div
                style={{
                  background: "#f5f5f5",
                  padding: "10px",
                  borderRadius: "4px",
                  marginBottom: "8px",
                }}
              >
                <div style={{ marginBottom: "8px" }}>
                  <div style={{ fontSize: "11px", marginBottom: "4px" }}>
                    {t("currentWorkload") || "Current Workload"}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <div
                      style={{
                        flex: 1,
                        background: "#e0e0e0",
                        height: "20px",
                        borderRadius: "10px",
                        overflow: "hidden",
                        position: "relative",
                      }}
                    >
                      <div
                        style={{
                          width: "65%",
                          height: "100%",
                          background:
                            "linear-gradient(90deg, #ff9800, #f57c00)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "10px",
                          color: "white",
                          fontWeight: "bold",
                        }}
                      >
                        65%
                      </div>
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: "11px", opacity: 0.6 }}>
                  📋 12 {t("activeTasks") || "active tasks"} • ⚡{" "}
                  {t("capacityFor") || "Capacity for"} 5-6 {t("more") || "more"}
                </div>
              </div>
              <ul style={{ paddingLeft: "20px", opacity: 0.7 }}>
                <li>
                  {t("bestTimeToAssign") || "Best time to assign new work"}
                </li>
                <li>{t("burnoutRisk") || "Burnout risk indicators"}</li>
              </ul>
            </div>

            <div
              style={{
                fontSize: "13px",
                lineHeight: "1.7",
                marginBottom: "20px",
              }}
            >
              <h4
                style={{
                  fontSize: "14px",
                  marginBottom: "8px",
                  color: "#1976d2",
                }}
              >
                {t("achievements") || "🏆 Achievements"}
              </h4>
              <div
                style={{
                  background: "#f5f5f5",
                  padding: "10px",
                  borderRadius: "4px",
                  marginBottom: "8px",
                  display: "flex",
                  gap: "8px",
                  flexWrap: "wrap",
                  justifyContent: "center",
                }}
              >
                <div
                  style={{
                    width: "40px",
                    height: "40px",
                    background: "linear-gradient(135deg, #ffd700, #ffed4e)",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "20px",
                    border: "2px solid #fff",
                    boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                  }}
                  title={t("topPerformer") || "Top Performer"}
                >
                  🥇
                </div>
                <div
                  style={{
                    width: "40px",
                    height: "40px",
                    background: "linear-gradient(135deg, #c0c0c0, #e8e8e8)",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "20px",
                    border: "2px solid #fff",
                    boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                  }}
                  title={t("teamPlayer") || "Team Player"}
                >
                  🤝
                </div>
                <div
                  style={{
                    width: "40px",
                    height: "40px",
                    background: "linear-gradient(135deg, #cd7f32, #e8a87c)",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "20px",
                    border: "2px solid #fff",
                    boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                  }}
                  title={t("fastLearner") || "Fast Learner"}
                >
                  ⚡
                </div>
                <div
                  style={{
                    width: "40px",
                    height: "40px",
                    background: "linear-gradient(135deg, #9c27b0, #ba68c8)",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "20px",
                    border: "2px solid #fff",
                    boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                  }}
                  title={t("innovator") || "Innovator"}
                >
                  💡
                </div>
              </div>
              <ul style={{ paddingLeft: "20px", opacity: 0.7 }}>
                <li>23 {t("milestonesCompleted") || "milestones completed"}</li>
                <li>{t("teamAppreciation") || "Team appreciation metrics"}</li>
              </ul>
            </div>

            <div style={{ fontSize: "13px", lineHeight: "1.7" }}>
              <h4
                style={{
                  fontSize: "14px",
                  marginBottom: "8px",
                  color: "#1976d2",
                }}
              >
                {t("predictiveInsights") || "🔮 Predictive Insights"}
              </h4>
              <ul style={{ paddingLeft: "20px", opacity: 0.7 }}>
                <li>
                  {t("riskMissingDeadlines") || "Risk of missing deadlines"}
                </li>
                <li>
                  {t("skillDevelopmentTrajectory") ||
                    "Likely skill development trajectory"}
                </li>
                <li>
                  {t("futureCollaborationSuggestions") ||
                    "Future collaboration suggestions"}
                </li>
                <li>
                  {t("careerPathPredictions") || "Career path predictions"}
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* AI Chat Interface */}
        <div className={styles.sideCard} style={{ marginTop: "16px" }}>
          <h4 style={{ fontSize: "15px", marginBottom: "12px" }}>
            {t("askTheAssistant") || "💬 Ask the Assistant"}
          </h4>

          <div
            style={{
              marginBottom: "12px",
              maxHeight: "200px",
              overflowY: "auto",
              background: "#f9f9f9",
              padding: "10px",
              borderRadius: "8px",
              fontSize: "13px",
            }}
          >
            <div
              style={{
                padding: "8px",
                background: "#e3f2fd",
                borderRadius: "6px",
                marginBottom: "8px",
              }}
            >
              <div
                style={{ fontSize: "11px", opacity: 0.7, marginBottom: "4px" }}
              >
                {t("aiAssistant") || "AI Assistant"}
              </div>
              <div>
                {t("aiAssistantGreeting") ||
                  "Hello! I can help you analyze this user's performance, suggest improvements, or answer questions about their work history."}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px" }}>
            <input
              type="text"
              placeholder={
                t("askAboutUser") ||
                "Ask about user skills, performance, availability..."
              }
              style={{
                flex: 1,
                padding: "8px 12px",
                border: "1px solid #ddd",
                borderRadius: "6px",
                fontSize: "13px",
              }}
            />
            <button
              style={{
                padding: "8px 16px",
                background: "#1976d2",
                color: "white",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "13px",
                fontWeight: "500",
              }}
            >
              {t("send") || "Send"}
            </button>
          </div>

          <div style={{ marginTop: "12px", fontSize: "11px", opacity: 0.6 }}>
            💡 {t("tryAsking") || "Try asking"}: "
            {t("exampleQuestion1") || "What skills does this user have?"}", "
            {t("exampleQuestion2") || "How is their performance?"}", "
            {t("exampleQuestion3") || "Are they available for new tasks?"}"
          </div>
        </div>

        {/* Quick Actions */}
        <div className={styles.sideCard} style={{ marginTop: "16px" }}>
          <h4 style={{ fontSize: "15px", marginBottom: "12px" }}>
            {t("quickActions") || "⚡ Quick Actions"}
          </h4>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <button
              style={{
                padding: "10px",
                background: "#f5f5f5",
                border: "1px solid #e0e0e0",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "13px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                transition: "all 0.2s",
              }}
            >
              <span>📊</span>
              <span>
                {t("generatePerformanceReport") ||
                  "Generate Performance Report"}
              </span>
            </button>
            <button
              style={{
                padding: "10px",
                background: "#f5f5f5",
                border: "1px solid #e0e0e0",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "13px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                transition: "all 0.2s",
              }}
            >
              <span>🎯</span>
              <span>{t("suggestOptimalTasks") || "Suggest Optimal Tasks"}</span>
            </button>
            <button
              style={{
                padding: "10px",
                background: "#f5f5f5",
                border: "1px solid #e0e0e0",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "13px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                transition: "all 0.2s",
              }}
            >
              <span>🔍</span>
              <span>{t("findSkillGaps") || "Find Skill Gaps"}</span>
            </button>
            <button
              style={{
                padding: "10px",
                background: "#f5f5f5",
                border: "1px solid #e0e0e0",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "13px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                transition: "all 0.2s",
              }}
            >
              <span>💼</span>
              <span>{t("careerPathAnalysis") || "Career Path Analysis"}</span>
            </button>
          </div>
        </div>
      </aside>
      {/* Conversation Popup */}
      <Dialog
        open={chatOpen}
        fullWidth
        maxWidth="sm"
        onClose={() => {
          setChatOpen(false);
          // Clean up file previews
          setSelectedFiles([]);
          previewUrls.forEach((p) => {
            if ((p.type === "image" || p.type === "video") && p.url)
              URL.revokeObjectURL(p.url);
          });
          setPreviewUrls([]);
        }}
      >
        <DialogTitle
          sx={{
            direction: isRTL ? "rtl" : "ltr",
            textAlign: isRTL ? "right" : "left",
            backgroundColor: "#222d34",
            color: "#e0e6ee",
            borderBottom: "1px solid #2f3d46",
          }}
        >
          {isRTL
            ? `پیام به ${displayName(user)}`
            : `${t("message") || "Message"} • ${displayName(user)}`}
        </DialogTitle>
        <DialogContent
          dividers
          sx={{
            backgroundColor: "#1a2328",
            borderColor: "#2f3d46",
            direction: isRTL ? "rtl" : "ltr",
            padding: { xs: "8px", sm: "16px" },
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              height: "60vh",
              background: "#222d34",
              borderRadius: "8px",
              overflow: "hidden",
            }}
          >
            <div
              ref={chatListRef}
              style={{
                flex: "1 1 auto",
                overflowY: "auto",
                padding: "12px",
                background: "#1a2328",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              {chatMsgs.length === 0 && (
                <div
                  style={{
                    opacity: 0.7,
                    fontStyle: "italic",
                    textAlign: "center",
                    padding: "20px",
                    color: "#9fb3c8",
                    direction: isRTL ? "rtl" : "ltr",
                  }}
                >
                  {chatLoading
                    ? isRTL
                      ? "در حال بارگیری..."
                      : t("loading") || "Loading..."
                    : isRTL
                    ? "هنوز پیامی ارسال نشده"
                    : t("noMessagesYet") || "No messages yet"}
                </div>
              )}
              {chatMsgs.map((m) => {
                const when = m.createdAt ? new Date(m.createdAt) : null;
                let whenLabel = "";
                try {
                  if (when) {
                    whenLabel = formatDate(
                      when,
                      {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                      currentLocale
                    );
                  } else {
                    whenLabel = "";
                  }
                } catch {
                  whenLabel = when
                    ? when.toLocaleString(isRTL ? "fa-IR" : "en-US")
                    : "";
                }

                // Check if message is from current user
                const currentUser = JSON.parse(
                  localStorage.getItem("user") || "{}"
                );
                const isMyMessage =
                  m.email === currentUser.email ||
                  m.userEmail === currentUser.email;

                return (
                  <div
                    key={m.id}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: isMyMessage ? "flex-end" : "flex-start",
                      marginBottom: "4px",
                    }}
                    title={when ? when.toISOString() : ""}
                  >
                    <div
                      style={{
                        fontSize: "11px",
                        opacity: 0.6,
                        marginBottom: "4px",
                        color: "#9fb3c8",
                      }}
                    >
                      {whenLabel}
                    </div>
                    {m.text && (
                      <div
                        style={{
                          background: isMyMessage ? "#1f3b63" : "#2a3138",
                          border: `1px solid ${
                            isMyMessage ? "#2b4a78" : "#3a434d"
                          }`,
                          borderRadius: "12px",
                          padding: "8px 12px",
                          maxWidth: "70%",
                          boxShadow: "0 1px 2px rgba(0, 0, 0, 0.25)",
                          whiteSpace: "pre-wrap",
                          color: "#ffffff",
                          wordWrap: "break-word",
                        }}
                      >
                        {m.text}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {selectedFiles.length > 0 && (
              <div
                style={{
                  padding: "12px",
                  background: "#2a353d",
                  border: "1px solid #3a434d",
                  borderRadius: "8px",
                  margin: "8px 12px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "8px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#e0e6ee",
                    }}
                  >
                    {selectedFiles.length}{" "}
                    {selectedFiles.length === 1
                      ? t("file") || "فایل"
                      : t("files") || "فایل"}{" "}
                    {t("selected") || "انتخاب شده"}
                  </span>
                  <Button
                    size="small"
                    onClick={() => {
                      setSelectedFiles([]);
                      previewUrls.forEach((p) => {
                        if ((p.type === "image" || p.type === "video") && p.url)
                          URL.revokeObjectURL(p.url);
                      });
                      setPreviewUrls([]);
                    }}
                    sx={{
                      color: "#ff6b6b",
                      "&:hover": {
                        backgroundColor: "rgba(255, 107, 107, 0.1)",
                      },
                    }}
                  >
                    {isRTL ? "لغو" : t("cancel") || "Cancel"}
                  </Button>
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {previewUrls.map((preview, idx) =>
                    preview.type === "image" ? (
                      <img
                        key={idx}
                        src={preview.url}
                        alt={`preview-${idx}`}
                        style={{
                          width: 80,
                          height: 80,
                          objectFit: "cover",
                          borderRadius: 6,
                          border: "2px solid #1976d2",
                        }}
                      />
                    ) : preview.type === "video" ? (
                      <div
                        key={idx}
                        style={{
                          position: "relative",
                          width: 80,
                          height: 80,
                          borderRadius: 6,
                          border: "2px solid #1976d2",
                          overflow: "hidden",
                        }}
                      >
                        <video
                          src={preview.url}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                          }}
                        />
                        <div
                          style={{
                            position: "absolute",
                            top: "50%",
                            left: "50%",
                            transform: "translate(-50%, -50%)",
                            fontSize: 24,
                          }}
                        >
                          ▶️
                        </div>
                      </div>
                    ) : (
                      <div
                        key={idx}
                        style={{
                          width: 120,
                          padding: "8px",
                          background: "#fff",
                          borderRadius: 6,
                          border: "2px solid #1976d2",
                          display: "flex",
                          flexDirection: "column",
                          gap: 4,
                        }}
                      >
                        <div style={{ fontSize: 24, textAlign: "center" }}>
                          {preview.fileType?.includes("pdf")
                            ? "📄"
                            : preview.fileType?.includes("word") ||
                              preview.name?.endsWith(".doc") ||
                              preview.name?.endsWith(".docx")
                            ? "📝"
                            : preview.fileType?.includes("text") ||
                              preview.name?.endsWith(".txt")
                            ? "📃"
                            : preview.fileType?.includes("zip") ||
                              preview.fileType?.includes("rar")
                            ? "📦"
                            : "📎"}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {preview.name}
                        </div>
                        <div style={{ fontSize: 10, color: "#666" }}>
                          {(preview.size / 1024).toFixed(1)} KB
                        </div>
                      </div>
                    )
                  )}
                </div>
              </div>
            )}
            <div
              style={{
                display: "flex",
                flexDirection: window.innerWidth < 600 ? "column" : "row",
                gap: window.innerWidth < 600 ? 6 : 8,
                padding: window.innerWidth < 600 ? "8px" : "12px",
                background: "#222d34",
                borderTop: "1px solid #2f3d46",
                direction: isRTL ? "rtl" : "ltr",
              }}
            >
              <TextField
                size="small"
                fullWidth
                placeholder={
                  selectedFiles.length > 0
                    ? isRTL
                      ? "افزودن توضیح"
                      : t("addCaption") || "Add caption"
                    : isRTL
                    ? "پیام خود را بنویسید"
                    : t("typeMessage") || "Type message"
                }
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                sx={{
                  "& .MuiOutlinedInput-root": {
                    backgroundColor: "#1a2328",
                    color: "#ffffff",
                    direction: isRTL ? "rtl" : "ltr",
                    "& fieldset": {
                      borderColor: "#3a434d",
                    },
                    "&:hover fieldset": {
                      borderColor: "#4a5a6d",
                    },
                    "&.Mui-focused fieldset": {
                      borderColor: "#1976d2",
                    },
                  },
                  "& .MuiInputBase-input": {
                    textAlign: isRTL ? "right" : "left",
                    "&::placeholder": {
                      color: "#9fb3c8",
                      opacity: 1,
                      textAlign: isRTL ? "right" : "left",
                    },
                  },
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (selectedFiles.length > 0) {
                      sendWithAttachments();
                    } else {
                      sendMessage();
                    }
                  }
                }}
              />
              <input
                id="chat-file-input-hidden"
                type="file"
                multiple
                accept="image/*,video/*,application/pdf,.doc,.docx,.txt,.zip,.rar"
                style={{ display: "none" }}
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  setSelectedFiles(files);
                  // Generate previews
                  const previews = files.map((file) => {
                    const fileType = file.type;
                    if (fileType.startsWith("image/")) {
                      return {
                        type: "image",
                        url: URL.createObjectURL(file),
                        name: file.name,
                        size: file.size,
                        fileType,
                      };
                    } else if (fileType.startsWith("video/")) {
                      return {
                        type: "video",
                        url: URL.createObjectURL(file),
                        name: file.name,
                        size: file.size,
                        fileType,
                      };
                    } else {
                      return {
                        type: "document",
                        name: file.name,
                        size: file.size,
                        fileType,
                      };
                    }
                  });
                  setPreviewUrls(previews);
                }}
              />
              <IconButton
                title={isRTL ? "پیوست کردن فایل" : t("attach") || "Attach file"}
                onClick={() =>
                  document.getElementById("chat-file-input-hidden").click()
                }
                sx={{
                  color: "#9fb3c8",
                  backgroundColor: "#2a353d",
                  border: "1px solid #3a434d",
                  "&:hover": {
                    backgroundColor: "#3a434d",
                    color: "#ffffff",
                  },
                }}
              >
                <AttachFileIcon />
              </IconButton>
              <Button
                variant="contained"
                onClick={
                  selectedFiles.length > 0 ? sendWithAttachments : sendMessage
                }
                sx={{
                  backgroundColor: "#1976d2",
                  minWidth: window.innerWidth < 600 ? "100%" : "auto",
                  width: window.innerWidth < 600 ? "100%" : "auto",
                  "&:hover": {
                    backgroundColor: "#1565c0",
                  },
                }}
              >
                {isRTL ? "ارسال" : t("send") || "Send"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Follow Lists Modal */}
      <Dialog
        open={showFollowModal}
        onClose={() => setShowFollowModal(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {(() => {
            // Use same logic as mobile stats for consistency
            const byId = {};
            if (allUsers && Array.isArray(allUsers)) {
              allUsers.forEach((user) => {
                if (user && user.id) {
                  byId[String(user.id)] = user;
                }
              });
            }

            const resolveUsers = (userIds) => {
              if (!Array.isArray(userIds)) return [];
              return userIds
                .map((id) => {
                  return byId[String(id)];
                })
                .filter((user) => user && !user.isDeleted);
            };

            const resolvedList =
              followModalType === "following"
                ? resolveUsers(user?.following || [])
                : resolveUsers(user?.followers || []);

            return `${
              followModalType === "following"
                ? t("following") || "Following"
                : t("followers") || "Followers"
            } (${resolvedList.length})`;
          })()}
        </DialogTitle>
        <DialogContent dividers>
          <div className={styles.followModalContent}>
            {(() => {
              // Use same user resolution logic as mobile stats
              const byId = {};
              if (allUsers && Array.isArray(allUsers)) {
                allUsers.forEach((user) => {
                  if (user && user.id) {
                    byId[String(user.id)] = user;
                  }
                });
              }

              const resolveUsers = (userIds) => {
                if (!Array.isArray(userIds)) return [];
                return userIds
                  .map((id) => {
                    return byId[String(id)];
                  })
                  .filter((user) => user && !user.isDeleted);
              };

              const resolvedUsers =
                followModalType === "following"
                  ? resolveUsers(user?.following || [])
                  : resolveUsers(user?.followers || []);

              if (resolvedUsers.length === 0) {
                return (
                  <div className={styles.empty}>
                    {followModalType === "following"
                      ? t("noFollowing") || "Not following anyone"
                      : t("noFollowers") || "No followers yet"}
                  </div>
                );
              }

              return (
                <div className={styles.followUsersList}>
                  {resolvedUsers.map((targetUser) => {
                    const apiBase = getAPIBaseURL();
                    const avatar =
                      targetUser?.avatarThumb || targetUser?.avatar;
                    const avatarSrc =
                      avatar && String(avatar).startsWith("/uploads")
                        ? `${apiBase}${avatar}`
                        : avatar;
                    const name =
                      displayName(targetUser) || `User ${targetUser.id}`;

                    return (
                      <div
                        key={targetUser.id}
                        className={styles.followUserItem}
                        onClick={() => {
                          setShowFollowModal(false);
                          window.location.href = `/users/${targetUser.id}`;
                        }}
                      >
                        {avatarSrc ? (
                          <img
                            src={avatarSrc}
                            alt={name}
                            className={styles.followUserAvatar}
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          <div className={styles.userAvatarFallback}>
                            {(name || "?").substring(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className={styles.followUserInfo}>
                          <span className={styles.followUserName}>{name}</span>
                          {targetUser.email && (
                            <span className={styles.followUserEmail}>
                              {targetUser.email}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </DialogContent>
      </Dialog>

      {/* Task Assignment Dialog */}
      <AssignTaskDialog
        open={assignTaskOpen}
        onClose={() => setAssignTaskOpen(false)}
        targetUser={user}
        onTaskAssigned={() => {
          // Optionally refresh data or show success message
          setAssignTaskOpen(false);
        }}
      />

      {/* Password Change Dialog */}
      <Dialog open={passwordDialogOpen} onClose={handleClosePasswordDialog} maxWidth="sm" fullWidth>
        <DialogTitle>{t("changePassword") || "Change Password"}</DialogTitle>
        <DialogContent>
          {passwordError && (
            <div className={styles.fieldError} style={{ marginBottom: "16px", color: "#f44336" }}>
              {passwordError}
            </div>
          )}
          {passwordSuccess && (
            <div className={styles.successMessage} style={{ marginBottom: "16px", color: "#4caf50" }}>
              {passwordSuccess}
            </div>
          )}
          <div className={styles.passwordForm}>
            <div className={styles.passwordField}>
              <label className={styles.inputLabel}>
                {t("currentPassword") || "Current Password"}
              </label>
              <input
                type="password"
                className={styles.textInput}
                value={passwordData.currentPassword}
                onChange={(e) => setPasswordData(prev => ({ ...prev, currentPassword: e.target.value }))}
                placeholder={t("enterCurrentPassword") || "Enter current password"}
                disabled={changingPassword}
                style={{ width: "100%" }}
              />
            </div>
            <div className={styles.passwordField}>
              <label className={styles.inputLabel}>
                {t("newPassword") || "New Password"}
              </label>
              <input
                type="password"
                className={styles.textInput}
                value={passwordData.newPassword}
                onChange={(e) => setPasswordData(prev => ({ ...prev, newPassword: e.target.value }))}
                placeholder={t("enterNewPassword") || "Enter new password"}
                disabled={changingPassword}
                style={{ width: "100%" }}
              />
            </div>
            <div className={styles.passwordField}>
              <label className={styles.inputLabel}>
                {t("confirmNewPassword") || "Confirm New Password"}
              </label>
              <input
                type="password"
                className={styles.textInput}
                value={passwordData.confirmPassword}
                onChange={(e) => setPasswordData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                placeholder={t("confirmNewPassword") || "Confirm new password"}
                disabled={changingPassword}
                style={{ width: "100%" }}
              />
            </div>
          </div>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClosePasswordDialog} disabled={changingPassword}>
            {t("cancel") || "Cancel"}
          </Button>
          <Button 
            onClick={handlePasswordChange} 
            variant="contained" 
            disabled={changingPassword}
            color="primary"
          >
            {changingPassword ? t("changing") || "Changing..." : t("changePassword") || "Change Password"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Create User Dialog */}
      <CreateUserDialog
        open={showNewUserDialog}
        onClose={() => setShowNewUserDialog(false)}
        onUserCreated={handleUserCreated}
        initialUsername={newUserUsername}
        role={newUserRole}
        allUsers={allUsersForDialog}
      />
    </div>
  );
}

// Reusable gallery for education/courses/certifications images
function DocGallery({
  docs,
  canSeeDoc,
  editable = false,
  onMetaChange,
  onDelete,
  t,
}) {
  const [idx, setIdx] = useState(0);
  const visibleDocs = useMemo(
    () => (Array.isArray(docs) ? docs : []).filter((d) => canSeeDoc(d)),
    [docs, canSeeDoc]
  );
  const current = visibleDocs[idx] || null;
  const src = current
    ? typeof current === "string"
      ? current
      : current.url
    : null;
  const currObj = useMemo(() => {
    if (!current) return null;
    return typeof current === "string"
      ? { url: current, title: "", visibility: "public", viewers: [] }
      : current;
  }, [current]);
  const [lightbox, setLightbox] = useState(false);
  if (!visibleDocs.length) return null;
  return (
    <div className={styles.galleryContainer}>
      <div className={styles.galleryMain} onClick={() => setLightbox(true)}>
        <img src={src} alt="doc-main" />
        <div className={styles.galleryOverlays}>
          <span className={styles.badge}>{visibleDocs.length}</span>
          {currObj?.visibility === "private" ? (
            <span className={styles.badge}>{t("private") || "Private"}</span>
          ) : null}
        </div>
      </div>
      <div className={styles.galleryThumbs}>
        {visibleDocs.map((d, i) => {
          const url = typeof d === "string" ? d : d?.url;
          return (
            <img
              key={`thumb-${i}`}
              src={url}
              alt={`thumb-${i}`}
              className={`${styles.thumb} ${i === idx ? styles.thumbActive : ""}`}
              onClick={() => setIdx(i)}
            />
          );
        })}
      </div>
      {editable && currObj ? (
        <div className={styles.galleryEditFields}>
          <input
            type="text"
            className={styles.textInput}
            placeholder={t("title") || "Title"}
            value={currObj.title || ""}
            onChange={(e) => onMetaChange(idx, { title: e.target.value })}
          />
          <select
            className={styles.textInput}
            value={currObj.visibility === "private" ? "private" : "public"}
            onChange={(e) => onMetaChange(idx, { visibility: e.target.value === "private" ? "private" : "public" })}
          >
            <option value="public">{t("public") || "Public"}</option>
            <option value="private">{t("private") || "Private"}</option>
          </select>
          <input
            type="text"
            className={styles.textInput}
            placeholder={t("add_viewer") || "Add viewer..."}
            value={Array.isArray(currObj.viewers) ? currObj.viewers.join(", ") : ""}
            onChange={(e) =>
              onMetaChange(idx, {
                viewers: e.target.value
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean),
              })
            }
          />
          <button type="button" className={styles.smallSecondaryBtn} onClick={() => onDelete(idx)}>
            {t("delete") || "Delete"}
          </button>
        </div>
      ) : null}
      <Dialog open={lightbox} onClose={() => setLightbox(false)} maxWidth="lg">
        <DialogContent>
          <img src={src} alt="doc-full" style={{ maxWidth: "90vw", maxHeight: "80vh" }} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Single-document view/edit component for education/courses/certifications
function DocSingle({
  doc,
  canSeeDoc,
  editable = false,
  t,
  onReplace, // (File, meta)
  onMetaChange, // (patch)
  onDelete, // ()
  defaultMeta, // {title, visibility, viewers}
}) {
  const resolveUrl = (url) => {
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;
    const base = getAPIBaseURL();
    if (!base) return url;
    return `${base}${url.startsWith("/") ? "" : "/"}${url}`;
  };
  const d = useMemo(() => {
    if (!doc) return null;
    return typeof doc === "string"
      ? { url: doc, title: "", visibility: "public", viewers: [] }
      : doc;
  }, [doc]);
  const hiddenByPrivacy = d && !canSeeDoc(d);
  if (!d && !editable) return null;
  if (hiddenByPrivacy && !editable) return null;
  // When editing and no doc exists, show only an upload button (no image box)
  if (editable && !d) {
    return (
      <div>
        <label className={styles.tinyPrimaryBtn} style={{ cursor: "pointer" }}>
          {t("addPhotoOrPdf") || "Add Photo or PDF"}
          <input
            type="file"
            accept="image/*,application/pdf"
            style={{ display: "none" }}
            onChange={(ev) => {
              const file = ev.target.files && ev.target.files[0];
              if (!file) return;
              const meta = defaultMeta || { title: "", visibility: "public", viewers: [] };
              onReplace(file, meta);
              ev.target.value = "";
            }}
          />
        </label>
      </div>
    );
  }
  const isPdf = /\.pdf($|\?)/i.test((d && d.url) || "");
  return (
    <div className={styles.galleryContainer}>
      <div className={`${styles.galleryMain} ${styles.galleryMainCompact}`}>
        {isPdf ? (
          <div style={{ padding: 12, display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{
              width: 44,
              height: 44,
              borderRadius: 6,
              background: "#2b333a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: "1px solid #38434c",
              color: "#e74c3c",
              fontWeight: 700,
            }}>PDF</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <a href={resolveUrl(d.url)} target="_blank" rel="noopener noreferrer" className={styles.inlineLink}>
                {t("viewCredential") || "View"}
              </a>
            </div>
          </div>
        ) : (
          <img src={resolveUrl(d.url)} alt="doc" />
        )}
        {d && d.visibility === "private" ? (
          <div className={styles.privateMark}>{t("hidden") || "Hidden"}</div>
        ) : null}
        {editable && d ? (
          <div className={styles.galleryOverlays} style={{ justifyContent: "flex-end", alignItems: "flex-start" }}>
            <label className={styles.smallPrimaryBtn} style={{ cursor: "pointer", margin: 8 }}>
              {d ? (t("change") || "Change") : (t("upload") || "Upload")}
              <input
                type="file"
                accept="image/*,application/pdf"
                style={{ display: "none" }}
                onChange={(ev) => {
                  const file = ev.target.files && ev.target.files[0];
                  if (!file) return;
                  const meta = d
                    ? { title: d.title, visibility: d.visibility, viewers: d.viewers }
                    : (defaultMeta || { title: "", visibility: "public", viewers: [] });
                  onReplace(file, meta);
                  ev.target.value = "";
                }}
              />
            </label>
          </div>
        ) : null}
      </div>
      {editable && d ? (
        <div className={styles.galleryEditFields}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, whiteSpace: "nowrap" }}>
            <input
              type="checkbox"
              checked={d.visibility === "private"}
              onChange={(e) => onMetaChange({ visibility: e.target.checked ? "private" : "public" })}
            />
            <span>{t("hideFromOthers") || "Hide from others"}</span>
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className={styles.smallSecondaryBtn} onClick={onDelete}>
              {t("delete") || "Delete"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default UserDetails;
