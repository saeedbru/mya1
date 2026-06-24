import React, {







  useState,







  useEffect,







  useRef,







  useMemo,







  useCallback,







} from "react";







import { normAssignStatus } from "../../utils/roles";







import UserInput from "../../pages/users/userInput.js";







import CreateUserDialog from "../../components/common/CreateUserDialog.jsx";







import { useParams, Link } from "react-router-dom";







import { v4 as uuidv4 } from "uuid";







import { getAPIBaseURL } from "../../utils/config";







import {







  uploadEntityImages,







  deleteEntityImage,







  uploadCover,







  removeCover,







  promoteCoverFromExisting,







  createTempObjectUrls,







} from "../../utils/mediaService.js";







import { apiFetch } from "../../utils/api";







import { publish, subscribe, SYNC_KEYS } from "../../utils/syncBus";







import { toDisplayDate } from "../../utils/date";







import { getLocale, t } from "../../i18n";







import {







  SUGGESTION_LIMIT,







  ENABLE_FUZZY_SUGGEST,







} from "../../constants/suggestions";







import LikeComments from "../../components/interactions/LikeComments";







import {







  PendingIcon,







  MaskedIcon,







  RejectedIcon,







  PrivateIcon,







} from "../../components/icons/StatusIcons";







import {







  Edit as EditIcon,







  Delete as DeleteIcon,







  Save as SaveIcon,







  Close as CloseIcon,







} from "@mui/icons-material";







import DocumentsTable from "../../components/documents/DocumentsTable.jsx";







import AIAssistant from "../../components/ai/AIAssistant.jsx";







import ImageAlbum from "../../components/media/ImageAlbum.jsx";







import CoverImage from "../../components/media/CoverImage.jsx";







import DateInputL10n from "../../components/common/DateInputL10n.jsx";







import styles from "./activityDetails.module.css";







import { setTitle } from "../../utils/title";







function ActivityDetails() {







  const { id } = useParams();







  // Restored baseline state to prevent ReferenceErrors during render







  const [activity, setActivity] = useState(null);







  const [loading, setLoading] = useState(true);







  const [userLoading, setUserLoading] = useState(false);







  const [parentProject, setParentProject] = useState(null);







  const [activitiesForProject, setActivitiesForProject] = useState([]);







  const [allUsers, setAllUsers] = useState([]);















  const [editingCoordinator, setEditingCoordinator] = useState(false);







  const [draftCoordinatorUser, setDraftCoordinatorUser] = useState(null);







  const [editLaborRows, setEditLaborRows] = useState({});















  const [tempTitle, setTempTitle] = useState("");







  const [editingTitle, setEditingTitle] = useState(false);







  const [savingTitle, setSavingTitle] = useState(false);







  const [projectQuery, setProjectQuery] = useState("");







  const [projectDraftId, setProjectDraftId] = useState("");







  const [projectDraftName, setProjectDraftName] = useState("");







  const [projectSuggestOpen, setProjectSuggestOpen] = useState(false);







  const [projectSuggestIndex, setProjectSuggestIndex] = useState(-1);







  const [allProjects, setAllProjects] = useState([]);







  const [projectsLoading, setProjectsLoading] = useState(false);















  // Direction based on locale (RTL for Persian)







  const locale = (getLocale && getLocale()) || "en";







  const isRTL = String(locale || "").toLowerCase().startsWith("fa");















  const [coverDraft, setCoverDraft] = useState(null);







  const [addedImagesDraft, setAddedImagesDraft] = useState([]);







  const [removedImagesDraft, setRemovedImagesDraft] = useState([]);







  const originalCoverRef = useRef(null);







  const coverObjectUrlRef = useRef(null);







  const originalAlbumRef = useRef(null);







  const addedObjectUrlsRef = useRef([]);















  const [plannedStart, setPlannedStart] = useState("");







  const [plannedFinish, setPlannedFinish] = useState("");







  const [editingSchedule, setEditingSchedule] = useState(false);







  const [savingPlanned, setSavingPlanned] = useState(false);







  const [scheduleSaveError, setScheduleSaveError] = useState("");







  const [taskSaveError, setTaskSaveError] = useState("");







  const refreshingRef = useRef(false);















  const [editTasks, setEditTasks] = useState({});







  const [newTasksDraft, setNewTasksDraft] = useState([]);







  const [deletedTaskIds, setDeletedTaskIds] = useState(new Set());







  const [savingTaskId, setSavingTaskId] = useState(null);







  const [saveStatusMsg, setSaveStatusMsg] = useState("");







  const [showAssigneeInput, setShowAssigneeInput] = useState({});















  // New task input state







  const [newTaskName, setNewTaskName] = useState("");







  const [newTaskStart, setNewTaskStart] = useState("");







  const [newTaskEnd, setNewTaskEnd] = useState("");







  const [newTaskStatus, setNewTaskStatus] = useState("planned");







  const [newTaskAssignees, setNewTaskAssignees] = useState("");







  const [newTaskAssigneesList, setNewTaskAssigneesList] = useState([]);







  const [showNewTaskAssigneeInput, setShowNewTaskAssigneeInput] = useState(false);







  const [addingTask, setAddingTask] = useState(false);















  const [user, setUser] = useState(null);







  const [resourcesForActivity, setResourcesForActivity] = useState([]);







  const [allResources, setAllResources] = useState([]);















  const [resourceSuggestOpen, setResourceSuggestOpen] = useState(false);







  const [resourceSuggestIndex, setResourceSuggestIndex] = useState(-1);







  const [newResourceName, setNewResourceName] = useState("");







  const [newResourceProvider, setNewResourceProvider] = useState("");







  const [newResourceProviderSelectedUser, setNewResourceProviderSelectedUser] = useState(null);







  const [selectedExistingResource, setSelectedExistingResource] = useState(null);







  const [editResourceRows, setEditResourceRows] = useState({});















  // Revoke temporary cover object URL on unmount







  useEffect(() => {







    return () => {







      try {







        if (coverObjectUrlRef.current) {







          URL.revokeObjectURL(coverObjectUrlRef.current);







        }







      } catch (_) {}







      coverObjectUrlRef.current = null;







    };







  }, []);















  const [laborSuggestions, setLaborSuggestions] = useState([]);







  const [newUserUsername, setNewUserUsername] = useState("");







  const [newUserRole, setNewUserRole] = useState("");







  const [showNewUserDialog, setShowNewUserDialog] = useState(false);















  const [addingLabor, setAddingLabor] = useState(false);







  const [newLaborUser, setNewLaborUser] = useState("");







  const [newLaborSelectedUser, setNewLaborSelectedUser] = useState(null);







  const [newLaborRole, setNewLaborRole] = useState("");







  const [addLaborResetKey, setAddLaborResetKey] = useState(0);















  const [addingResource, setAddingResource] = useState(false);







  const [isForResourceSeller, setIsForResourceSeller] = useState(false);







  const [isForResourceProvider, setIsForResourceProvider] = useState(false);







  const [isMobile, setIsMobile] = useState(false);







  const [showTasks, setShowTasks] = useState(true);







  const [showActivityTimeline, setShowActivityTimeline] = useState(true);







  const [editingExtras, setEditingExtras] = useState(false);







  const [extrasDraft, setExtrasDraft] = useState({ extraDescription: "", technicalSpecs: "" });







  const [savingExtras, setSavingExtras] = useState(false);







  const resourceNameInputRef = useRef(null);







  const projectInputRef = useRef(null);







  const docsInputRef = useRef(null);







  const computeAssignmentStatus = (uid, email) => {







    return null;







  };







  const [newDocTitle, setNewDocTitle] = useState("");















  // Basic helpers and guards







  const tFn = t;







  const canModify = () => {







    try {







      const meRaw = localStorage.getItem("user");







      const me = meRaw ? JSON.parse(meRaw) : null;







      if (!me) return false;







      const role = String(me.role || "").toLowerCase();







      if (role === "admin") return true;







      const meId = String(me.id || "");







      const meEmail = String(me.email || "").toLowerCase();







      const proj = parentProject || {};







      const members = [







        ...(Array.isArray(proj.stakeholders) ? proj.stakeholders : []),







        ...(Array.isArray(proj.team) ? proj.team : []),







      ];







      const isOwner = members.some(







        (s) =>







          s &&







          String(s.role || "").toLowerCase() === "project owner" &&







          (String(s.userId || "") === meId ||







            String(s.assignment?.targetEmail || "").toLowerCase() === meEmail)







      );







      if (isOwner) return true;







      const edits = Array.isArray(proj?.acl?.edit) ? proj.acl.edit : [];







      const isEditor = !!(







        meEmail && edits.some((e) => String(e).toLowerCase() === meEmail)







      );







      return isEditor;







    } catch (_) {







      return false;







    }







  };







  const viewerCanEditUsersList = canModify();







  const currentUser = user;







  const getCoordinatorDisplayLabel = () => {







    try {







      const coord = getLatestCoordinatorAssignment();







      if (!coord) return "";







      const uid = coord.targetUserId;







      const maskingState = coord.masking || coord.status || "public";







      const norm = (s) => String(s || "").toLowerCase();







      const nst = norm(maskingState);















      // Viewer authorization: admins, self, or activity creator can see masked/private/pending names







      let viewer = null;







      try {







        viewer = JSON.parse(localStorage.getItem("user")) || null;







      } catch (_) {}







      const isAdmin = String(viewer?.role || "").toLowerCase() === "admin";







      const isSelf = uid && viewer?.id && String(uid) === String(viewer.id);







      const isCreator = activity?.creatorId && viewer?.id && String(activity.creatorId) === String(viewer.id);















      if (nst === "masked" || nst === "private" || nst === "pending") {







        if (!(isAdmin || isSelf || isCreator)) return "-";







      }















      const userObj = uid ? (allUsers || []).find((u) => String(u.id) === String(uid)) : null;







      const label =







        (userObj && (userObj.name || userObj.username || userObj.email)) ||







        coord.targetEmail ||







        activity?.coordinatorDisplayName ||







        "-";







      return label;







    } catch (_) {







      return "";







    }







  };















  const resolveCoordinatorTarget = () => {







    try {







      const coord = getLatestCoordinatorAssignment();







      if (!coord) return null;







      const uid = coord.targetUserId;







      if (!uid) return null;







      const userObj = (allUsers || []).find((u) => String(u.id) === String(uid));







      if (userObj) {







        return {







          id: userObj.id,







          email: userObj.email,







          username: userObj.name || userObj.username || userObj.email || "",







        };







      }







      return {







        id: uid,







        email: coord.targetEmail || null,







        username: activity?.coordinatorDisplayName || coord.targetEmail || "",







      };







    } catch (_) {







      return null;







    }







  };















  // Coordinator helpers and actions







  const getLatestCoordinatorAssignment = () => {







    try {







      const list = Array.isArray(activity?.assignments)







        ? activity.assignments







        : [];







      const coords = list.filter(







        (a) => String(a?.role || "").toLowerCase() === "coordinator"







      );







      if (!coords.length) return null;







      return coords.reduce((latest, current) => {







        const lt = new Date(







          latest?.updatedAt || latest?.createdAt || 0







        ).getTime();







        const ct = new Date(







          current?.updatedAt || current?.createdAt || 0







        ).getTime();







        return ct > lt ? current : latest;







      });







    } catch (_) {







      return null;







    }







  };















  const beginEditCoordinator = () => {







    setEditingCoordinator(true);







  };















  const cancelEditCoordinator = () => {







    setEditingCoordinator(false);







    setDraftCoordinatorUser(null);







  };















  const updateCoordinatorTarget = async (target) => {







    if (!activity?.id || !target?.id) return;







    const existing = getLatestCoordinatorAssignment();







    try {







      if (existing && existing.targetUserId) {







        await apiFetch(







          `/activitys/${activity.id}/assignments/${encodeURIComponent(







            "coordinator"







          )}/${encodeURIComponent(existing.targetUserId)}`,







          {







            method: "PUT",







            headers: { "Content-Type": "application/json" },







            body: JSON.stringify({







              role: "coordinator",







              targetUserId: target.id,







              // Always set pending when changing coordinator to a new user







              masking: "pending",







            }),







          }







        );







      } else {







        await apiFetch(`/activitys/${activity.id}/assignments`, {







          method: "POST",







          headers: { "Content-Type": "application/json" },







          body: JSON.stringify({







            role: "coordinator",







            targetUserId: target.id,







            masking: "pending",







          }),







        });







      }







      await refreshActivity();







    } catch (e) {







      console.error("updateCoordinatorTarget failed", e);







    }







  };















  const saveCoordinator = async () => {







    try {







      if (!draftCoordinatorUser || !draftCoordinatorUser.id) {







        setEditingCoordinator(false);







        setDraftCoordinatorUser(null);







        return;







      }







      await updateCoordinatorTarget(draftCoordinatorUser);







      setEditingCoordinator(false);







      setDraftCoordinatorUser(null);







    } catch (e) {







      console.error("saveCoordinator failed", e);







    }







  };















  const beginEditLabor = (assignment) => {







    if (!viewerCanEditUsersList || !assignment) return;







    // Disallow editing Coordinator and Creator via generic editor







    const role = String(assignment.role || "").toLowerCase();







    if (role === "coordinator" || role === "creator") return;















    const key = `assign-${assignment.role}-${assignment.targetUserId}`;







    const targetUser = (allUsers || []).find(







      (u) => String(u.id) === String(assignment.targetUserId)







    );







    const displayLabel = targetUser







      ? targetUser.name || targetUser.username || "-"







      : "-";















    let userDraft = null;







    if (targetUser) {







      userDraft = {







        id: targetUser.id,







        email: targetUser.email,







        username: displayLabel,







      };







    } else if (assignment.targetUserId) {







      userDraft = {







        id: assignment.targetUserId,







        email: null,







        username: displayLabel,







      };







    }















    setEditLaborRows((prev) => ({







      ...prev,







      [key]: {







        userDraft: userDraft,







        roleDraft: assignment.role || "",







        saving: false,







      },







    }));







  };







  const cancelEditLabor = (assignment) => {







    const key = `assign-${assignment.role}-${assignment.targetUserId}`;







    setEditLaborRows((prev) => {







      const next = { ...prev };







      delete next[key];







      return next;







    });







  };







  const saveLabor = async (assignment) => {







    if (!viewerCanEditUsersList || !assignment || !activity?.id) return;







    const key = `assign-${assignment.role}-${assignment.targetUserId}`;







    const st = editLaborRows[key];







    if (!st) return;







    const target = st.userDraft || {};







    const roleDraft = String(st.roleDraft || "").trim();







    if (!roleDraft) return;







    // Prevent setting Coordinator or Creator via generic editor







    const roleLower = roleDraft.toLowerCase();







    if (roleLower === "coordinator" || roleLower === "creator") {







      alert("Use the dedicated row to change coordinator or creator.");







      return;







    }















    const newTargetUserId = target.id || null;







    if (!newTargetUserId) return;















    try {







      setEditLaborRows((prev) => ({







        ...prev,







        [key]: { ...prev[key], saving: true },







      }));















      // Update the existing assignment (old role and targetUserId in URL)







      await apiFetch(







        `/activitys/${activity.id}/assignments/${encodeURIComponent(







          assignment.role







        )}/${encodeURIComponent(assignment.targetUserId)}`,







        {







          method: "PUT",







          headers: { "Content-Type": "application/json" },







          body: JSON.stringify({







            role: roleDraft,







            targetUserId: newTargetUserId,







            masking: assignment.masking || "pending",







          }),







        }







      );















      await refreshActivity();







    } catch (e) {







      console.error("saveLabor failed", e);







    } finally {







      setEditLaborRows((prev) => {







        const next = { ...prev };







        delete next[key];







        return next;







      });







    }







  };







  const deleteLabor = async (assignment) => {







    if (!viewerCanEditUsersList || !assignment || !activity?.id) return;







    // Disallow deleting Coordinator and Creator from generic list







    const role = String(assignment.role || "").toLowerCase();







    if (role === "coordinator" || role === "creator") return;















    try {







      // Delete assignment







      await apiFetch(







        `/activitys/${activity.id}/assignments/${assignment.role}/${assignment.targetUserId}`,







        {







          method: "DELETE",







        }







      );







      await refreshActivity();







    } catch (e) {







      console.error("deleteLabor failed", e);







    }







  };















  // ===== Left Sidebar Resizing =====







  const MIN_SIDEBAR_W = 300;







  const MAX_SIDEBAR_W = 600;







  const defaultSidebar = 300;







  const [sidebarWidth, setSidebarWidth] = useState(() => {







    const stored = localStorage.getItem("activitySidebarLeftWidth");







    const v = stored ? parseInt(stored, 10) : defaultSidebar;







    if (isNaN(v)) return defaultSidebar;







    return Math.min(Math.max(v, MIN_SIDEBAR_W), MAX_SIDEBAR_W);







  });







  const resizingRef = useRef(false);















  const onMouseMove = useCallback((e) => {







    if (!resizingRef.current) return;







    const newW = Math.min(







      Math.max(e.clientX - 24, MIN_SIDEBAR_W),







      MAX_SIDEBAR_W







    ); // subtract small padding margin







    setSidebarWidth(newW);







  }, []);







  const onMouseUp = useCallback(() => {







    if (resizingRef.current) {







      resizingRef.current = false;







      localStorage.setItem("activitySidebarLeftWidth", String(sidebarWidth));







      document.body.style.userSelect = "";







      document.body.style.cursor = "";







    }







  }, [sidebarWidth]);







  // const startResize = (e) => {







  //   e.preventDefault();







  //   resizingRef.current = true;







  //   document.body.style.userSelect = "none";







  //   document.body.style.cursor = "col-resize";







  // };







  useEffect(() => {







    window.addEventListener("mousemove", onMouseMove);







    window.addEventListener("mouseup", onMouseUp);







    return () => {







      window.removeEventListener("mousemove", onMouseMove);







      window.removeEventListener("mouseup", onMouseUp);







    };







  }, [onMouseMove, onMouseUp]);















  // Helper: robustly format any date-like value to YYYY-MM-DD for input[type=date]







  // Matches the Project page's toDateInputValue logic to prevent off-by-one due to timezone







  const toInputDate = (v) => {







    if (!v) return "";







    const s = String(v);







    // Already YYYY-MM-DD







    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;







    // ISO strings with time -> take the date part







    if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return s.slice(0, 10);







    try {







      const d = v instanceof Date ? v : new Date(v);







      if (isNaN(d.getTime())) return "";







      const tzAdjusted = new Date(d.getTime() - d.getTimezoneOffset() * 60000);







      return tzAdjusted.toISOString().slice(0, 10);







    } catch (_) {







      return s.includes("-") ? s.slice(0, 10) : "";







    }







  };















  useEffect(() => {







    const fetchActivity = async () => {







      try {







        const token = localStorage.getItem("token");







        const response = await apiFetch(`/activitys/${id}`, {







          headers: token ? { Authorization: `Bearer ${token}` } : {},







        });







        const data = await response.json();







        if (data && !Array.isArray(data.documents)) {







          data.documents = [];







        }







        setActivity(data);







      } catch (error) {







        console.error("Error fetching activity details:", error);







      } finally {







        setLoading(false);







      }







    };















    fetchActivity();







  }, [id]);















  // Update browser tab title with activity name and type







  useEffect(() => {







    const name = (activity && activity.activityname) || t("activity") || "Activity";







    const typeLabel = t("type_activity") || t("Activity") || "Activity";







    setTitle([name, typeLabel]);







  }, [activity?.activityname, locale]);















  // After activity is loaded, fetch its parent project and all activities for that project (auth-aware)







  useEffect(() => {







    if (!activity?.projectID) return;







    let cancelled = false;







    (async () => {







      try {







        // Load parent project







        const pRes = await apiFetch(`/projects/${activity.projectID}`);







        const pData = await pRes.json();







        if (!cancelled) setParentProject(pData.project || pData);







      } catch (_) {}







      try {







        // Load activities for the same project (auth-aware); filter client-side if needed







        const token = localStorage.getItem("token");







        const url = token







          ? `/activitys?projectId=${encodeURIComponent(activity.projectID)}`







          : `/public/activitys`;







        const aRes = await apiFetch(url, {







          headers: token ? { Authorization: `Bearer ${token}` } : {},







        });







        const aData = await aRes.json();







        const list = Array.isArray(aData)







          ? aData







          : aData.activitys || aData.activities || [];







        const filtered = list.filter((a) => {







          const pid = a.projectid || a.projectId || a.projectID;







          return String(pid) === String(activity.projectID);







        });







        if (!cancelled) setActivitiesForProject(filtered);







      } catch (_) {}







    })();







    return () => {







      cancelled = true;







    };







  }, [activity?.projectID]);















  // ===== Milestone context and prev/next within the same milestone =====







  const milestoneContext = useMemo(() => {







    const result = {







      milestoneIndex: null,







      milestone: null,







      siblings: [],







      currentIdxInGroup: -1,







      prev: null,







      next: null,







    };







    const p = parentProject;







    const a = activity;







    if (!p || !a) return result;







    const sched = p.schedule || {};







    const milestones = Array.isArray(sched.milestones) ? sched.milestones : [];







    const map = sched.activityMilestoneMap || {};







    // Determine current milestone index, prefer explicit map by id







    let mIndex = map?.[a.id];







    if (typeof mIndex !== "number") {







      // try fallback by position if activity is in activitiesForProject and map uses idx:* keys







      const idx = (activitiesForProject || []).findIndex((x) => x.id === a.id);







      const key = idx >= 0 ? `idx:${idx}` : null;







      if (key && typeof map[key] === "number") mIndex = map[key];







    }







    // Build group of siblings within same milestone (or unassigned)







    let group;







    if (typeof mIndex === "number") {







      group = (activitiesForProject || []).filter((act, ai) => {







        const k = act.id ?? `idx:${ai}`;







        return map?.[k] === mIndex;







      });







    } else {







      // Unassigned group: those not present in map







      const keys = new Set(Object.keys(map || {}));







      group = (activitiesForProject || []).filter((act, ai) => {







        const k = act.id ?? `idx:${ai}`;







        return !keys.has(k);







      });







    }







    const currentIdxInGroup = group.findIndex((g) => g.id === a.id);







    const prev = currentIdxInGroup > 0 ? group[currentIdxInGroup - 1] : null;







    const next =







      currentIdxInGroup >= 0 && currentIdxInGroup < group.length - 1







        ? group[currentIdxInGroup + 1]







        : null;







    return {







      milestoneIndex: mIndex,







      milestone: typeof mIndex === "number" ? milestones[mIndex] : null,







      siblings: group,







      currentIdxInGroup,







      prev,







      next,







    };







  }, [parentProject, activity, activitiesForProject]);







  const beginEditTitle = () => {







    if (!canModify()) return;







    setTempTitle(activity?.activityname || "");







    // Seed project query with current project's name if available







    try {







      if (parentProject && (parentProject.projectname || parentProject.id)) {







        setProjectQuery(parentProject.projectname || String(parentProject.id));







        setProjectDraftName(parentProject.projectname || String(parentProject.id));







      } else {







        setProjectQuery("");







        setProjectDraftName("");







      }







    } catch (_) {







      setProjectQuery("");







    }







    // Initialize project draft with current projectID (allow empty for unassigned)







    try {







      const curPid =







        activity?.projectID ?? activity?.projectId ?? activity?.projectid ?? "";







      setProjectDraftId(curPid ? String(curPid) : "");







    } catch (_) {







      setProjectDraftId("");







    }







    setEditingTitle(true);







    // capture original cover when entering edit mode (once)







    if (originalCoverRef.current === null) {







      originalCoverRef.current = activity?.coverimage || null;







    }







    if (originalAlbumRef.current === null) {







      const base =







        Array.isArray(activity?.images) && activity.images.length







          ? [...activity.images]







          : Array.isArray(activity?.imageAlbum)







          ? [...activity.imageAlbum]







          : [];







      originalAlbumRef.current = Array.isArray(base) ? base : [];







    }







  };















  const cancelEditTitle = () => {







    setEditingTitle(false);







    setTempTitle(activity?.activityname || "");







    setProjectDraftId("");







    setProjectDraftName("");







    setProjectQuery("");







    setProjectSuggestOpen(false);







    // revert any staged cover change







    if (coverDraft) {







      if (coverDraft.mode === "upload" && coverDraft.previewUrl) {







        try {







          URL.revokeObjectURL(coverDraft.previewUrl);







        } catch (_) {}







      }







      setCoverDraft(null);







    }







    originalCoverRef.current = null;







    // Revert album staging







    addedImagesDraft.forEach((d) => {







      if (d.previewUrl) {







        try {







          URL.revokeObjectURL(d.previewUrl);







        } catch (_) {}







      }







    });







    setAddedImagesDraft([]);







    setRemovedImagesDraft([]);







    addedObjectUrlsRef.current.forEach((u) => {







      try {







        URL.revokeObjectURL(u);







      } catch (_) {}







    });







    addedObjectUrlsRef.current = [];







    if (Array.isArray(originalAlbumRef.current)) {







      const restore = [...originalAlbumRef.current];







      setActivity((prev) => ({ ...(prev || {}), images: restore }));







    } else {







      // If somehow became non-array, just leave current state untouched







    }







    originalAlbumRef.current = null;







  };















  const saveTitle = async () => {







    if (!canModify()) return;







    const newTitle = tempTitle.trim();







    setSavingTitle(true);







    try {







      // commit cover draft first (if any)







      await commitCoverDraft();







      // Commit album staging (added then removals) before title refresh







      if (







        (addedImagesDraft.length || removedImagesDraft.length) &&







        activity?.id







      ) {







        // Upload new images







        if (addedImagesDraft.length) {







          const files = addedImagesDraft.map((a) => a.file).filter(Boolean);







          if (files.length) {







            try {







              const { ok, data } = await uploadEntityImages({







                entity: "activity",







                entityId: activity.id,







                files,







              });







              if (ok) {







                // If API returns activity snapshot, use it (later refresh will unify)







                if (data?.activity) {







                  setActivity(data.activity);







                } else if (data?.filePaths) {







                  setActivity((prev) => ({







                    ...(prev || {}),







                    images: [







                      ...(prev?.images || []).filter(







                        (img) =>







                          !addedImagesDraft.some((a) => a.previewUrl === img)







                      ),







                      ...data.filePaths,







                    ],







                  }));







                }







              }







            } catch (e) {







              console.error("upload staged images failed", e);







            }







            // Revoke temp previews regardless







            addedImagesDraft.forEach((a) => {







              if (a.previewUrl) {







                try {







                  URL.revokeObjectURL(a.previewUrl);







                } catch (_) {}







              }







            });







            addedObjectUrlsRef.current.forEach((u) => {







              try {







                URL.revokeObjectURL(u);







              } catch (_) {}







            });







            addedObjectUrlsRef.current = [];







            setAddedImagesDraft([]);







          }







        }







        // Delete removed images







        if (removedImagesDraft.length) {







          for (const img of removedImagesDraft) {







            try {







              await deleteEntityImage({







                entity: "activity",







                entityId: activity.id,







                imageUrl: img,







              });







            } catch (e) {







              console.error("delete staged image failed", img, e);







            }







          }







          setRemovedImagesDraft([]);







        }







        // After album commit reset original reference so future cancel doesn't revert







        originalAlbumRef.current = null;







      }







      // Build updates for activityname and/or projectID







      const updates = {};







      if (newTitle && newTitle !== activity?.activityname) {







        updates.activityname = newTitle;







      }







      const curPid =







        activity?.projectID ?? activity?.projectId ?? activity?.projectid ?? "";







      const normalizedDraft = projectDraftId ? String(projectDraftId) : "";







      const projectChanged = String(curPid || "") !== normalizedDraft;







      // Helper: determine if viewer is Coordinator on this activity







      const isAdmin = String(currentUser?.role || "").toLowerCase() === "admin";







      const meId = currentUser?.id != null ? String(currentUser.id) : null;







      const meEmail = (currentUser?.email || "").toLowerCase();







      const isCoordinatorSelf = (() => {







        try {







          const arr = Array.isArray(activity?.assignments)







            ? activity.assignments







            : [];







          return arr.some((a) => {







            const roleLc = String(a?.role || "").toLowerCase();







            if (roleLc !== "coordinator") return false;







            const st = String(a?.status || "public").toLowerCase();







            if (["rejected"].includes(st)) return false;







            const tu = a?.targetUserId != null ? String(a.targetUserId) : null;







            const te = (a?.targetEmail || "").toLowerCase();







            if (meId && tu && meId === tu) return true;







            if (meEmail && te && meEmail === te) return true;







            return false;







          });







        } catch (_) {







          return false;







        }







      })();







      if (projectChanged) {







        if (normalizedDraft) {







          const selectedName = projectDraftName || projectQuery || normalizedDraft;







          if (isAdmin) {







            // Optimistic update so header reflects immediately







            setActivity((prev) => ({







              ...(prev || {}),







              projectID: normalizedDraft,







              projectName: selectedName,







            }));







            updates.projectID = normalizedDraft;







            updates.projectName = selectedName;







          } else if (isCoordinatorSelf) {







            // Optimistic pending name for coordinator request







            setActivity((prev) => ({







              ...(prev || {}),







              projectName: selectedName,







              projectLink: { ...(prev?.projectLink || {}), status: "pending" },







            }));







            // Coordinators request owner approval instead of direct assignment







            try {







              const token = localStorage.getItem("token");







              await apiFetch(`/activitys/${activity.id}/project-link/request`, {







                method: "POST",







                headers: {







                  "Content-Type": "application/json",







                  ...(token ? { Authorization: `Bearer ${token}` } : {}),







                },







                body: JSON.stringify({ projectId: normalizedDraft }),







              });







            } catch (e) {







              console.error("request project-link failed", e);







            }







          } else {







            // Not allowed to change project







          }







        } else {







          // Unassign: restrict to Admin only







          if (isAdmin) {







            // Optimistic clear







            setActivity((prev) => ({ ...(prev || {}), projectID: null, projectName: undefined }));







            updates.projectID = null;







            updates.projectName = undefined;







          }







        }







      }







      if (Object.keys(updates).length) {







        const token = localStorage.getItem("token");







        await apiFetch(`/activitys/${activity.id}`, {







          method: "PUT",







          headers: {







            "Content-Type": "application/json",







            ...(token ? { Authorization: `Bearer ${token}` } : {}),







          },







          body: JSON.stringify(updates),







        });







        setActivity((prev) => ({ ...prev, ...updates }));







      }







      await refreshActivity();







      setEditingTitle(false);







    } catch (e) {







      console.error("Failed to save title/cover", e);







    } finally {







      setSavingTitle(false);







    }







  };















  // Load projects when entering edit mode so user can reassign activity's project







  useEffect(() => {







    if (!editingTitle) return;







    let cancelled = false;







    const loadProjects = async () => {







      try {







        setProjectsLoading(true);







        const token = localStorage.getItem("token");







        const url = token ? "/projects" : "/public/projects";







        const res = await apiFetch(url, {







          headers: token ? { Authorization: `Bearer ${token}` } : {},







        });







        if (!res.ok) return;







        const data = (await res.json()) || [];







        if (!cancelled) setAllProjects(Array.isArray(data) ? data : []);







      } catch (e) {







        if (!cancelled) setAllProjects([]);







      } finally {







        if (!cancelled) setProjectsLoading(false);







      }







    };







    loadProjects();







    return () => {







      cancelled = true;







    };







  }, [editingTitle]);















  // When projects load (or draft changes), if we have a selected project and empty query, seed with its name







  useEffect(() => {







    if (!editingTitle) return;







    if (projectQuery) return;







    if (!projectDraftId) return;







    const p = (allProjects || []).find(







      (x) => String(x.id) === String(projectDraftId)







    );







    if (p) setProjectQuery(p.projectname || String(p.id));







  }, [editingTitle, allProjects, projectDraftId, projectQuery]);















  const suggestProjects = useCallback(







    (query, projects, recents, limit = SUGGESTION_LIMIT) => {







      const q = (query || "").trim().toLowerCase();







      const items = Array.isArray(projects) ? projects : [];







      const rec = Array.isArray(recents) ? recents.map((x) => String(x)) : [];







      const limitNum = typeof limit === "number" && limit > 0 ? limit : 8;







      if (!q) {







        // No query: recent first then rest







        const byId = new Map(items.map((p) => [String(p.id), p]));







        const recentObjs = rec.map((id) => byId.get(id)).filter(Boolean);







        const rest = items.filter((p) => !rec.includes(String(p.id)));







        return [...recentObjs, ...rest].slice(0, limitNum);







      }







      if (!ENABLE_FUZZY_SUGGEST) {







        const basic = items.filter((p) => {







          const name = String(p.projectname || "").toLowerCase();







          const idStr = String(p.id || "").toLowerCase();







          return name.includes(q) || idStr.includes(q);







        });







        const rset = new Set(rec);







        const recs = basic.filter((p) => rset.has(String(p.id)));







        const others = basic.filter((p) => !rset.has(String(p.id)));







        return [...recs, ...others].slice(0, limitNum);







      }







      const scored = items







        .map((p) => {







          const name = String(p.projectname || "");







          const idStr = String(p.id || "");







          const sName = fuzzyMatchScore(q, name);







          const sId = fuzzyMatchScore(q, idStr);







          let s = Math.max(sName, sId);







          if (rec.includes(String(p.id))) s += 5; // recency boost







          return {







            p,







            s,







            nameLc: name.toLowerCase(),







            idLc: idStr.toLowerCase(),







          };







        })







        .filter((x) => x.s > -Infinity)







        .sort((a, b) => {







          if (b.s !== a.s) return b.s - a.s;







          const aStarts =







            a.nameLc.startsWith(q) || a.idLc.startsWith(q) ? 1 : 0;







          const bStarts =







            b.nameLc.startsWith(q) || b.idLc.startsWith(q) ? 1 : 0;







          if (bStarts !== aStarts) return bStarts - aStarts;







          return 0;







        })







        .slice(0, limitNum)







        .map((x) => x.p);







      return scored;







    },







    []







  );















  // ===== Activity Update Handler =====







  const handleActivityUpdate = useCallback((updatedActivity) => {







    setActivity((prev) => {







      // Only update if there are actual changes to prevent unnecessary re-renders







      if (!prev || !updatedActivity) return updatedActivity;















      // Compare key fields to see if update is needed







      const hasChanges =







        prev.likes !== updatedActivity.likes ||







        prev.comments?.length !== updatedActivity.comments?.length ||







        JSON.stringify(prev.likedBy) !==







          JSON.stringify(updatedActivity.likedBy);















      if (!hasChanges) return prev;















      return { ...prev, ...updatedActivity };







    });







  }, []);















  const filteredProjects = useMemo(() => {







    const list = Array.isArray(allProjects) ? allProjects : [];







    const recents = getRecentProjectIds();







    return suggestProjects(projectQuery, list, recents, SUGGESTION_LIMIT || 8);







  }, [allProjects, projectQuery, suggestProjects]);















  const selectProject = (p) => {







    if (!p) {







      setProjectDraftId("");







      setProjectDraftName("");







      setProjectQuery("");







    } else {







      setProjectDraftId(String(p.id));







      setProjectDraftName(p.projectname || String(p.id));







      setProjectQuery(p.projectname || String(p.id));







      pushRecentProjectId(p.id);







    }







    setProjectSuggestOpen(false);







    setProjectSuggestIndex(-1);







  };















  // (removed computeTaskDateSpan and syncActivityDatesToTasks)















  // Refresh the activity from backend and update local state.







  // Returns the updated activity object (or null on failure).







  const refreshActivity = useCallback(async () => {



    if (!id) return null;







    // Prevent concurrent refresh



    if (refreshingRef.current) {



      console.log("[refreshActivity Debug] Already refreshing, skipping.");



      return null;



    }







    refreshingRef.current = true;



    console.log("[refreshActivity Debug] Started refresh.");







    try {



      const token = localStorage.getItem("token");







      const res = await apiFetch(`/activitys/${id}`, {



        headers: token ? { Authorization: `Bearer ${token}` } : {},



      });







      // If apiFetch returns null/undefined in abort state



      if (!res) {



        console.warn("[refreshActivity Debug] No response returned.");



        return null;



      }







      if (!res.ok) {



        console.error("Failed to refresh activity - !res.ok", res.status);



        return null;



      }







      const data = await res.json();







      // Basic normalization



      if (data && !Array.isArray(data.documents)) {



        data.documents = [];



      }







      // Refresh allUsers if coordinator is not in current list



      const coordAssignment = (



        Array.isArray(data?.assignments) ? data.assignments : []



      ).find((a) => String(a?.role || "").toLowerCase() === "coordinator");







      if (coordAssignment?.targetUserId) {



        setAllUsers((prevUsers) => {



          const userExists = (prevUsers || []).some(



            (u) => String(u.id) === String(coordAssignment.targetUserId)



          );







          if (!userExists) {



            // Refresh users list asynchronously



            apiFetch("/public/users")



              .then((usersRes) => usersRes.json())



              .then((usersData) => {



                if (Array.isArray(usersData)) setAllUsers(usersData);



              })



              .catch((e) => console.error("Failed to refresh users", e));



          }







          return prevUsers;



        });



      }







      setActivity(data);







      // If schedule is not being edited, only then sync planned dates



      if (!editingSchedule) {



        setPlannedStart(



          toInputDate(data?.schedule?.plannedStartDate || data?.startDate)



        );



        setPlannedFinish(



          toInputDate(



            data?.schedule?.plannedFinishDate ||



              data?.finishDate ||



              data?.endDate



          )



        );



      }







      console.log("[refreshActivity Debug] Refresh successful.");



      return data;



    } catch (e) {



      // Don't treat AbortError as a serious error



      if (



        e?.name === "AbortError" ||



        String(e?.message || "").toLowerCase().includes("aborted") ||



        String(e?.message || "").toLowerCase().includes("signal is aborted")



      ) {



        console.warn("[refreshActivity Debug] Refresh aborted.");



        return null;



      }







      console.error("Failed to refresh activity", e);



      return null;



    } finally {



      refreshingRef.current = false;



      console.log("[refreshActivity Debug] Refresh finished.");



    }



  }, [id, editingSchedule]);















  // Listen for assignment/status changes from other pages (Inbox/Settings) and refresh this activity







  useEffect(() => {







    const onAssignChanged = (payload) => {







      try {







        if (!payload) return;







        const { collection, entityId } = payload || {};







        if (String(collection || "") !== "activitys") return;







        if (!activity?.id) return;







        if (String(entityId || "") !== String(activity.id)) return;







        // Refresh to pull latest assignments/masking







        refreshActivity && refreshActivity();







      } catch {}







    };







    const off = subscribe(SYNC_KEYS.ASSIGNMENT_CHANGED, onAssignChanged);







    // Removed inbox-refresh listener - updates now happen via ASSIGNMENT_CHANGED events







    return () => {







      try {







        off && off();







      } catch {}







    };







    // eslint-disable-next-line react-hooks/exhaustive-deps







  }, [activity?.id, refreshActivity]);















  // Determine if there are unsaved task edits (includes new & deletions)







  const hasTaskDrafts = useCallback(() => {



    const hasEditedTasks = Object.keys(editTasks || {}).length > 0;



    const hasNewTasks = Array.isArray(newTasksDraft) && newTasksDraft.length > 0;



    const hasDeletedTasks = deletedTaskIds instanceof Set && deletedTaskIds.size > 0;







    return hasEditedTasks || hasNewTasks || hasDeletedTasks;



  }, [editTasks, newTasksDraft, deletedTaskIds]);















  // Persist all staged task edits (create, update, delete) then refresh







  const saveAllEditedTasks = async () => {



    console.log("[saveAllEditedTasks Debug] Function called");







    setTaskSaveError("");



    setSaveStatusMsg?.("");







    const updateEntries = Object.entries(editTasks || {}).filter(



      ([tid]) => !String(tid).startsWith("new_")



    );







    const newEntries = (newTasksDraft || []).slice();



    const deletions = Array.from(deletedTaskIds || []);







    if (!updateEntries.length && !newEntries.length && !deletions.length) {



      return true;



    }







    // -----------------------------



    // Validation



    // -----------------------------



    try {



      const invalids = [];







      const originalMap = new Map(



        (activity?.schedule?.tasks || []).map((t) => [String(t.id), t])



      );







      for (const [tid, draft] of updateEntries) {



        const orig = originalMap.get(String(tid)) || {};







        const start = draft.startDate ?? orig.startDate;



        const end = draft.endDate ?? orig.endDate;







        if (start && end) {



          const s = new Date(start).getTime();



          const e = new Date(end).getTime();







          if (!Number.isFinite(s) || !Number.isFinite(e)) {



            invalids.push(draft.name || orig.name || tid);



          } else if (s > e) {



            invalids.push(draft.name || orig.name || tid);



          }



        }



      }







      for (const nt of newEntries) {



        const name = String(nt.name || "").trim();







        if (!name) {



          invalids.push(t("taskWithoutName") || "Task without name");



          continue;



        }







        if (nt.startDate && nt.endDate) {



          const s = new Date(nt.startDate).getTime();



          const e = new Date(nt.endDate).getTime();







          if (!Number.isFinite(s) || !Number.isFinite(e)) {



            invalids.push(name || nt.id);



          } else if (s > e) {



            invalids.push(name || nt.id);



          }



        }



      }







      if (invalids.length) {



        const msg = (t("invalidTaskDateRangeOrInfo") || "Invalid task date range or info: ") + invalids.join(", ");



        setTaskSaveError(msg);



        alert(msg);



        return false;



      }



    } catch (e) {



      console.error("Bulk validation error", e);



      setTaskSaveError(t("errorValidatingTasks") || "Error validating tasks");



      return false;



    }







    setSavingTaskId("bulk");







    const failedCreates = [];



    const failedUpdates = [];



    const failedDeletes = [];







    const succeededNewLocalIds = new Set();



    const succeededUpdateIds = new Set();



    const succeededDeleteIds = new Set();







    try {



      // -----------------------------



      // Create new tasks



      // -----------------------------



      for (const nt of newEntries) {



        try {



          const name = String(nt.name || "").trim();







          await postTask({



            name,



            startDate: nt.startDate || null,



            endDate: nt.endDate || null,



            status: nt.status || "planned",



            assignees: nt.assignees || [],



          });







          if (nt.id) {



            succeededNewLocalIds.add(nt.id);



          }



        } catch (e) {



          console.error("Failed creating task draft", nt, e);



          failedCreates.push(nt);



        }



      }







      // -----------------------------



      // Update existing tasks



      // -----------------------------



      for (const [tid, draft] of updateEntries) {



        try {



          const normalizedDraft = { ...draft };







          if (Array.isArray(normalizedDraft.assigneesList)) {



            normalizedDraft.assignees = normalizedDraft.assigneesList.map((u) =>



              typeof u === "string" ? u : u?.id || u?._id || u?.value



            ).filter(Boolean);







            delete normalizedDraft.assigneesList;



          }







          const token = localStorage.getItem("token");







          const res = await apiFetch(



            `/activitys/${activity.id}/schedule/tasks/${tid}`,



            {



              method: "PUT",



              headers: {



                "Content-Type": "application/json",



                ...(token ? { Authorization: `Bearer ${token}` } : {}),



              },



              body: JSON.stringify(normalizedDraft),



            }



          );







          if (!res.ok) {



            let detail = "";



            try {



              detail = await res.text();



            } catch (_) {}







            throw new Error(



              `Update task failed. status=${res.status} detail=${detail}`



            );



          }







          succeededUpdateIds.add(String(tid));



        } catch (e) {



          console.error("Failed updating task", tid, draft, e);



          failedUpdates.push({ tid, draft });



        }



      }







      // -----------------------------



      // Delete tasks



      // -----------------------------



      for (const tid of deletions) {



        try {



          const token = localStorage.getItem("token");







          const res = await apiFetch(



            `/activitys/${activity.id}/schedule/tasks/${tid}`,



            {



              method: "DELETE",



              headers: {



                ...(token ? { Authorization: `Bearer ${token}` } : {}),



              },



            }



          );







          if (!res.ok) {



            let detail = "";



            try {



              detail = await res.text();



            } catch (_) {}







            throw new Error(



              `Delete task failed. status=${res.status} detail=${detail}`



            );



          }







          succeededDeleteIds.add(String(tid));



        } catch (e) {



          console.error("Failed deleting task", tid, e);



          failedDeletes.push(tid);



        }



      }







      const hadError =



        failedCreates.length > 0 ||



        failedUpdates.length > 0 ||



        failedDeletes.length > 0;







      // -----------------------------



      // Cleanup strategy



      // -----------------------------



      if (!hadError) {



        setEditTasks({});



        setNewTasksDraft([]);



        setDeletedTaskIds(new Set());







        await refreshActivity();







        setSaveStatusMsg?.(t?.("scheduleSaved") || "Schedule saved");



        setTaskSaveError("");



        return true;



      }







      // اگر بخشی fail شد، فقط موارد موفق را از draft پاک کن.



      // موارد ناموفق باقی بمانند تا کاربر retry کند.







      setNewTasksDraft((prev) =>



        (prev || []).filter((nt) => !succeededNewLocalIds.has(nt.id))



      );







      setEditTasks((prev) => {



        const next = { ...(prev || {}) };







        for (const tid of succeededUpdateIds) {



          delete next[tid];



        }







        return next;



      });







      setDeletedTaskIds((prev) => {



        const next = new Set(prev || []);







        for (const tid of succeededDeleteIds) {



          next.delete(tid);



        }







        return next;



      });







      await refreshActivity();







      const msgParts = [];







      if (failedCreates.length) {



        msgParts.push(`${failedCreates.length} ${t("newTasksNotSaved") || "new tasks not saved"}`);



      }







      if (failedUpdates.length) {



        msgParts.push(`${failedUpdates.length} ${t("editedTasksNotSaved") || "edited tasks not saved"}`);



      }







      if (failedDeletes.length) {



        msgParts.push(`${failedDeletes.length} ${t("tasksNotDeleted") || "tasks not deleted"}`);



      }







      const msg = msgParts.join(", ") || t("partialTaskSaveFailed") || "Partial task save failed";







      setTaskSaveError(msg);



      setSaveStatusMsg?.("Save failed");







      return false;



    } catch (e) {



      console.error("Unexpected bulk task save error", e);







      const msg = e?.message || t("unexpectedErrorSavingTasks") || "Unexpected error saving tasks";







      // Handle timeout specifically



      if (msg.includes("timed out")) {



        const timeoutMsg = t("requestTimedOut") || "Request timed out. Please try again.";



        setTaskSaveError(timeoutMsg);



        setSaveStatusMsg?.("Save failed");



        return false;



      }







      setTaskSaveError(msg);



      setSaveStatusMsg?.("Save failed");







      return false;



    } finally {



      setSavingTaskId(null);



      console.log("[saveAllEditedTasks Debug] setSavingTaskId(null) called.");



    }



  };















  useEffect(() => {







    if (!activity) return;







    setUserLoading(true);







    // If client is masked or client id absent, synthesize a minimal user-like object and skip fetch







    if (activity.clientMasked || !activity.client) {







      setUser({







        username: activity.clientDisplayName || "(hidden)",







        name: activity.clientDisplayName || "(hidden)",







        email: "hidden",







      });







      setUserLoading(false);







      return;







    }







    const fetchUser = async () => {







      try {







        const response = await apiFetch(`/users/${activity.client}`);







        const data = await response.json();







        setUser(data);







      } catch (error) {







        // On error, clear user but don't crash the page







        setUser(null);







      } finally {







        setUserLoading(false);







      }







    };







    fetchUser();







  }, [activity]);















  // Load resources linked to this activity







  useEffect(() => {







    if (!activity?.id) return;







    let cancelled = false;















    const loadRelated = async () => {







      try {







        const token = localStorage.getItem("token");







        // Fetch all and filter client-side by ActivityID (backend lacks dedicated filter endpoint)







        const [resourcesRes] = await Promise.all([







          apiFetch(token ? "/resources" : "/public/resources", {







            headers: token ? { Authorization: `Bearer ${token}` } : {},







          }),







        ]);







        const [resourcesAll] = await Promise.all([







          resourcesRes.json(),







        ]);















        const srvs = Array.isArray(resourcesAll)







          ? resourcesAll.filter((s) =>







              Array.isArray(s?.ActivityID)







                ? s.ActivityID.map(String).includes(String(activity.id))







                : s.ActivityID === activity.id







            )







          : [];







        if (!cancelled) {







          setResourcesForActivity(srvs);







        }







      } catch (e) {







        console.error("Error loading related resources:", e);







      }







    };















    loadRelated();







    return () => {







      cancelled = true;







    };







  }, [activity?.id]);















  // Helper to refresh resources after adding







  const refreshResources = async () => {







    if (!activity?.id) return;







    try {







      const token = localStorage.getItem("token");







      const [resourcesRes] = await Promise.all([







        apiFetch(token ? "/resources" : "/public/resources", {







          headers: token ? { Authorization: `Bearer ${token}` } : {},







        }),







      ]);







      const [resourcesAll] = await Promise.all([







        resourcesRes.json(),







      ]);







      setResourcesForActivity(







        Array.isArray(resourcesAll)







          ? resourcesAll.filter((s) =>







              Array.isArray(s?.ActivityID)







                ? s.ActivityID.map(String).includes(String(activity.id))







                : s.ActivityID === activity.id







            )







          : []







      );







    } catch (e) {







      // ignore







    }







  };















  // Load user directory once to resolve IDs -> names for sidebar lists







  useEffect(() => {







    let cancelled = false;







    apiFetch("/public/users")







      .then((r) => r.json())







      .then((data) => {







        if (!cancelled && Array.isArray(data)) setAllUsers(data);







      })







      .catch(() => {});







    return () => {







      cancelled = true;







    };







  }, []);















  // Load resources for suggestions (public)







  useEffect(() => {







    let cancelled = false;







    apiFetch("/public/resources")







      .then((r) => r.json())







      .then((data) => {







        if (!cancelled && Array.isArray(data)) setAllResources(data);







      })







      .catch(() => {});







    return () => {







      cancelled = true;







    };







  }, []);















  // Load resources for suggestions (public)







  useEffect(() => {







    let cancelled = false;







    apiFetch("/public/resources")







      .then((r) => r.json())







      .then((data) => {







        if (!cancelled && Array.isArray(data)) setAllResources(data);







      })







      .catch(() => {});







    return () => {







      cancelled = true;







    };







  }, []);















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















  function suggestResources(query, list, limit = SUGGESTION_LIMIT) {







    const q = (query || "").trim().toLowerCase();







    const items = Array.isArray(list) ? list : [];







    if (!q) return [];







    if (!ENABLE_FUZZY_SUGGEST) {







      return items







        .filter((s) =>







          String(s.resourcename || s.name || "")







            .toLowerCase()







            .includes(q)







        )







        .slice(0, limit);







    }







    const scored = items







      .map((s) => {







        const nm = String(s.resourcename || s.name || "");







        const score = fuzzyMatchScore(q, nm);







        return { s, score, nmLc: nm.toLowerCase() };







      })







      .filter((x) => x.score > -Infinity)







      .sort((a, b) => {







        if (b.score !== a.score) return b.score - a.score;







        const aStarts = a.nmLc.startsWith(q) ? 1 : 0;







        const bStarts = b.nmLc.startsWith(q) ? 1 : 0;







        if (bStarts !== aStarts) return bStarts - aStarts;







        return 0;







      })







      .slice(0, limit)







      .map((x) => x.s);







    return scored;







  }















  // ===== Project Fuzzy Suggest + Recents (edit header) =====







  const RECENT_PROJECTS_KEY = "recentProjectIds";







  const RECENT_PROJECTS_MAX = Math.min(12, SUGGESTION_LIMIT || 12);







  function getRecentProjectIds() {







    try {







      const raw = localStorage.getItem(RECENT_PROJECTS_KEY);







      const arr = JSON.parse(raw || "null");







      return Array.isArray(arr) ? arr.map((x) => String(x)) : [];







    } catch (_) {







      return [];







    }







  }







  function pushRecentProjectId(pid) {







    if (!pid) return;







    try {







      const id = String(pid);







      const cur = getRecentProjectIds();







      const next = [id, ...cur.filter((x) => x !== id)].slice(







        0,







        RECENT_PROJECTS_MAX







      );







      localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(next));







    } catch (_) {}







  }















 







  const resourceNameSuggestions = useMemo(() => {







    return suggestResources(newResourceName, allResources);







    // eslint-disable-next-line react-hooks/exhaustive-deps







  }, [newResourceName, allResources, ENABLE_FUZZY_SUGGEST]);















  useEffect(() => {







    const q = (newResourceName || "").trim();







    if (q.length > 0 && resourceNameSuggestions.length > 0) {







      setResourceSuggestOpen(true);







      setResourceSuggestIndex(-1);







    } else {







      setResourceSuggestOpen(false);







      setResourceSuggestIndex(-1);















      // Clear provider if no suggestions (new resource name)







      // Only clear if there's a name typed and it doesn't match any existing resource







      if (q.length > 0 && resourceNameSuggestions.length === 0) {







        setNewResourceProvider("");







        setNewResourceProviderSelectedUser(null);







        setSelectedExistingResource(null);







      }







    }







  }, [newResourceName, resourceNameSuggestions.length]);























  const handleSelectResourceSuggestion = async (resource) => {







    const nm = resource?.resourcename || resource?.name || "";







    if (nm) setNewResourceName(nm);







    setResourceSuggestOpen(false);







    try {







      // Try to find the resource in allResources list







      let found = (allResources || []).find(







        (s) => String(s.id) === String(resource.id)







      );







      if (!found && nm) {







        const lc = nm.toLowerCase();







        found = (allResources || []).find(







          (s) => String(s.resourcename || s.name || "").toLowerCase() === lc







        );







      }







      // If not found, try to fetch with authentication







      if (!found) {







        try {







          const token = localStorage.getItem("token");







          if (token) {







            const res = await apiFetch(`/resources`, {







              headers: { Authorization: `Bearer ${token}` },







            });







            if (res.ok) {







              const allResourcesAuth = await res.json();







              found = (allResourcesAuth || []).find(







                (s) => String(s.id) === String(resource.id)







              );







            }







          }







        } catch (_) {







          // ignore auth fetch error







        }







      }







      if (!found) {







        setSelectedExistingResource(null);







        return;







      }















      // Get provider from assignments array (like resources)







      const providerAssignment = (found.assignments || []).find(







        (a) => a.role.toLowerCase() === "provider"







      );















      // Resolve email from userId if targetEmail is missing







      const resolveEmailFromUserId = (uid) => {







        if (!uid) return null;







        const u = (allUsers || []).find((x) => String(x.id) === String(uid));







        return u?.email || null;







      };















      const providerEmail =







        providerAssignment?.targetEmail ||







        resolveEmailFromUserId(providerAssignment?.targetUserId);















      setSelectedExistingResource({







        id: found.id,







        resourcename: found.resourcename || found.name || nm,







        providerId: providerAssignment?.targetUserId || null,







        providerEmail: providerEmail || null,







        providerMasked: providerAssignment?.masking === "masked",







        providerMaskingState: providerAssignment?.masking || null,







      });















      const providerUser = (allUsers || []).find(







        (x) =>







          (providerEmail && x.email === providerEmail) ||







          (providerAssignment?.targetUserId &&







            String(x.id) === String(providerAssignment.targetUserId))







      );















      const providerState = providerAssignment?.masking || null;







      if (providerState === "masked") {







        setNewResourceProvider("");







        setNewResourceProviderSelectedUser(null);







      } else if (providerUser) {







        setNewResourceProviderSelectedUser({







          id: providerUser.id,







          email: providerUser.email,







          username: providerUser.username || providerUser.name || "",







        });







        const disp =







          providerUser.username || providerUser.name || providerUser.email;







        setNewResourceProvider(disp);







      } else if (providerEmail) {







        setNewResourceProvider(providerEmail);







        setNewResourceProviderSelectedUser(null);







      }







    } catch (_) {







      setSelectedExistingResource(null);







    }







  };















  // Suggestions for labor user







  useEffect(() => {







    const q = newLaborUser.trim().toLowerCase();







    if (!q) {







      setLaborSuggestions([]);







      return;







    }







    const list = (allUsers || [])







      .filter(







        (u) =>







          (u.username || "").toLowerCase().includes(q) ||







          (u.email || "").toLowerCase().includes(q)







      )







      .slice(0, 5);







    setLaborSuggestions(list);







  }, [newLaborUser, allUsers]);















  // Handlers for inline add







  const handleAddLaborInline = async () => {







    if (!newLaborRole.trim()) return;







    // Prefer explicitly selected user from UserInput; else try resolve from typed value







    const term = (newLaborUser || "").trim().toLowerCase();







    const matched =







      newLaborSelectedUser ||







      (term







        ? (allUsers || []).find(







            (u) =>







              (u.name || "").toLowerCase() === term ||







              (u.username || "").toLowerCase() === term ||







              (u.id || "").toLowerCase() === term ||







              (u.email || "").toLowerCase() === term







          )







        : null);















    if (!matched) {







      // User doesn't exist - show dialog to create new user







      setNewUserUsername(term);







      setNewUserRole(newLaborRole.trim());







      setShowNewUserDialog(true);







      return;







    }















    // User exists - proceed with normal flow







    await addLaborAssignment(matched, newLaborRole.trim());







  };















  // Separate function to actually add labor assignment







  const addLaborAssignment = async (userObj, role) => {







    const targetUserId = userObj?.id || null;







    if (!targetUserId) {







      alert("Please select a valid user");







      return;







    }















    try {







      setAddingLabor(true);







      // If attempting to add a Coordinator via inline row, route to coordinator flow







      if (String(role).toLowerCase() === "coordinator") {







        const target = {







          id: userObj.id,







          email: userObj.email,







          username: userObj.username || userObj.name,







        };







        await updateCoordinatorTarget(target);







        await refreshActivity();







        setNewLaborUser("");







        setNewLaborSelectedUser(null);







        setNewLaborRole("");







        setAddLaborResetKey((k) => k + 1);







        return;







      }















      // Add new assignment







      const res = await apiFetch(`/activitys/${id}/assignments`, {







        method: "POST",







        headers: { "Content-Type": "application/json" },







        body: JSON.stringify({







          role: role,







          targetUserId: targetUserId,







          masking: "pending",







        }),







      });







      if (res.ok) {







        await refreshActivity();







        setNewLaborUser("");







        setNewLaborSelectedUser(null);







        setNewLaborRole("");







        setAddLaborResetKey((k) => k + 1);







      } else {







        const error = await res.json();







        alert(error.error || "Failed to add assignment");







      }







    } catch (e) {







      console.error("add assignment failed", e);







      alert("Failed to add assignment");







    } finally {







      setAddingLabor(false);







    }







  };















  const handleUserCreated = async (createdUser) => {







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







    try {







      const token = localStorage.getItem("token");







      const resp = await fetch(`${getAPIBaseURL()}/users`, {







        headers: { Authorization: `Bearer ${token}` },







      });







      if (resp.ok) {







        const data = await resp.json();







        setAllUsers(data);







      }







    } catch (e) {







      console.error("Failed to refresh users", e);







    }















    // Route to correct handler







    if (isForResourceProvider) {







      await addResourceToActivity(createdUser);







    } else {







      await addLaborAssignment(createdUser, newUserRole);







    }







  };







   







   







  // ===== resources List: Functions =====















  const handleAddResourceInline = async () => {







    if (!newResourceName.trim()) return;















    // If provider was selected via suggestions, proceed directly







    if (newResourceProviderSelectedUser) {







      await addResourceToActivity(null);







      return;







    }















    const providerInput = (newResourceProvider || "").toString().trim();







    if (!providerInput) {







      await addResourceToActivity(null);







      return;







    }















    // If it's an email, proceed directly







    if (providerInput.includes("@")) {







      await addResourceToActivity(null);







      return;







    }















    // Try to match by username, name, or id







    const lc = providerInput.toLowerCase();







    const matched = (allUsers || []).find((u) => {







      const uname = String(u.username || "").trim().toLowerCase();







      const name = String(u.name || "").trim().toLowerCase();







      const id = String(u.id || "").trim().toLowerCase();







      return uname === lc || name === lc || id === lc;







    });















    if (!matched) {







      // User NOT found - show dialog to create new user







      setNewUserUsername(providerInput);







      setNewUserRole("provider");







      setIsForResourceProvider(true);







      setShowNewUserDialog(true);







      return;







    }















    // User found - set in state and proceed







    setNewResourceProviderSelectedUser({







      id: matched.id,







      email: matched.email,







      username: matched.username,







    });







    await addResourceToActivity(null);







  };















  const addResourceToActivity = async (userObj) => {







    if (!newResourceName.trim()) return;















    // If userObj provided (from dialog), use it; otherwise use existing selection







    let providerEmail;







    if (userObj) {







      providerEmail = userObj.email || "";







      // Update the selected user state







      setNewResourceProviderSelectedUser({







        id: userObj.id,







        email: userObj.email,







        username: userObj.username,







      });







      setNewResourceProvider(userObj.username || userObj.name || "");







    } else {







      providerEmail = (







        newResourceProviderSelectedUser?.email || newResourceProvider







      )







        .toString()







        .trim();







    }















    const token = localStorage.getItem("token");







    try {







      setAddingResource(true);















      // If a resource was selected and the provider has NOT changed, link existing







      const sel = selectedExistingResource;







      const nameMatches =







        sel &&







        String(sel.resourcename || sel.name || "")







          .trim()







          .toLowerCase() === String(newResourceName).trim().toLowerCase();















      // Use the providerEmail already defined above, don't redefine it







      const providersSame =







        sel && sel.providerEmail







          ? providerEmail.toLowerCase() === sel.providerEmail.toLowerCase()







          : null;















      const canLinkWithoutEmails =







        !!sel && nameMatches && providersSame === null;











      // attempt to link existing resource directly when all attributes match







      if (sel && nameMatches && providersSame === true) {







        // linking existing resource







        const putRes = await apiFetch(`/resources/${sel.id}`, {







          method: "PUT",







          headers: { "Content-Type": "application/json" },







          body: JSON.stringify({







            ActivityID: activity.id,







            projectID: activity.projectID,







          }),







        });







        if (!putRes.ok) {







          throw new Error("link_existing_resource_failed");







        }















        // Send inbox notification to provider when linking existing resource







        if (providerEmail && providerEmail.includes("@")) {







          try {







            await apiFetch("/inbox", {







              method: "POST",







              headers: {







                "Content-Type": "application/json",







                ...(token ? { Authorization: `Bearer ${token}` } : {}),







              },







              body: JSON.stringify({







                toEmail: providerEmail,







                type: "resource",







                itemId: sel.id,







                role: "provider",







                message: `You have been assigned as provider for resource: ${newResourceName.trim()}`,







              }),







            });







          } catch (inboxError) {







            console.error(







              "Failed to send inbox notification to provider:",







              inboxError







            );







          }







        }







      } else if (canLinkWithoutEmails) {







        // Linking existing resource by id without emails







        const putRes = await apiFetch(`/resources/${sel.id}`, {







          method: "PUT",







          headers: { "Content-Type": "application/json" },







          body: JSON.stringify({







            ActivityID: activity.id,







            projectID: activity.projectID,







          }),







        });







        if (!putRes.ok) throw new Error("link_existing_resource_failed");







      } else {







        // Create new resource with provider







        const resource = {







          id: uuidv4(),







          resourcename: newResourceName.trim(),







          projectID: activity.projectID,







          ActivityID: activity.id,







          provider: providerEmail,







          createdAt: new Date().toISOString(),







        };







        const res = await apiFetch(`/resources`, {







          method: "POST",







          headers: { "Content-Type": "application/json" },







          body: JSON.stringify(resource),







        });







        if (!res.ok) throw new Error("create_resource_failed");















        // Get created resource ID from response







        const createdData = await res.json();







        const createdResourceId = createdData?.id || resource.id;















        // Send inbox notification to provider with correct resource ID







        if (providerEmail && providerEmail.includes("@")) {







          try {







            await apiFetch("/inbox", {







              method: "POST",







              headers: {







                "Content-Type": "application/json",







                ...(token ? { Authorization: `Bearer ${token}` } : {}),







              },







              body: JSON.stringify({







                toEmail: providerEmail,







                type: "resource",







                itemId: createdResourceId,







                role: "provider",







                message: `You have been assigned as provider for resource: ${newResourceName.trim()}`,







              }),







            });







          } catch (inboxError) {







            console.error(







              "Failed to send inbox notification to provider:",







              inboxError







            );







          }







        }







        // Create a post for the new resource so it appears as content







        try {







          await apiFetch("/posts", {







            method: "POST",







            headers: { "Content-Type": "application/json" },







            body: JSON.stringify({







              content: `New resource added: ${newResourceName.trim()}`,







              type: "resource",







              resourceId: createdResourceId,







              mediaFiles: [],







            }),







          });







        } catch (e) {







          console.error("Failed to create post for new resource", e);







        }







      }















      await refreshResources();







      // Refresh allUsers to show newly created user







      try {







        const resp = await fetch(`${getAPIBaseURL()}/users`);







        if (resp.ok) {







          const data = await resp.json();







          setAllUsers(data);







        }







      } catch (e) {







        console.error("Failed to refresh users", e);







      }







      setNewResourceName("");







      setNewResourceProvider("");







      setNewResourceProviderSelectedUser(null);







      setSelectedExistingResource(null);







      setIsForResourceProvider(false);







    } catch (e) {







      console.error("add resource failed", e);







      alert("Failed to add/link resource. Please try again.");







    } finally {







      setAddingResource(false);







    }







  };















  const handleDeleteResource = async (resourceId) => {







    if (!window.confirm("Delete this resource from the activity?")) return;







    try {







      const res = await apiFetch(`/resources/${resourceId}`, {







        method: "DELETE",







      });







      if (!res.ok) throw new Error("delete_resource_failed");







      await refreshResources();







    } catch (e) {







      console.error("delete resource failed", e);







      alert("Failed to delete resource. Please try again.");







    }







  };















  // resources List: Actions (edit name inline, delete)







  const handleResourceNameEdit = (resourceId, currentName) => {







    setEditResourceRows((prev) => ({







      ...prev,







      [resourceId]: { nameDraft: currentName, saving: false },







    }));







  };















  const handleSaveResourceName = async (resourceId) => {







    const editData = editResourceRows[resourceId];







    if (!editData) return;















    try {







      setEditResourceRows((prev) => ({







        ...prev,







        [resourceId]: { ...editData, saving: true },







      }));















      const res = await apiFetch(`/resources/${resourceId}`, {







        method: "PUT",







        headers: { "Content-Type": "application/json" },







        body: JSON.stringify({ resourcename: editData.nameDraft.trim() }),







      });















      if (!res.ok) throw new Error("update_resource_name_failed");















      await refreshResources();







      setEditResourceRows((prev) => {







        const newState = { ...prev };







        delete newState[resourceId];







        return newState;







      });







    } catch (e) {







      console.error("save resource name failed", e);







      alert("Failed to update resource name. Please try again.");







      setEditResourceRows((prev) => ({







        ...prev,







        [resourceId]: { ...editData, saving: false },







      }));







    }







  };















  const handleCancelResourceNameEdit = (resourceId) => {







    setEditResourceRows((prev) => {







      const newState = { ...prev };







      delete newState[resourceId];







      return newState;







    });







  };















  // togglePopup removed (handled internally by ImageAlbum)















  // Keep planned date inputs synced when activity loads/changes







  useEffect(() => {







    const sch = activity?.schedule || {};







    setPlannedStart(toInputDate(sch.plannedStartDate));







    setPlannedFinish(toInputDate(sch.plannedFinishDate));







  }, [activity]);















  const savePlannedDates = async () => {



    setScheduleSaveError("");



    setSavingPlanned(true);







    try {



      // -----------------------------



      // Validation



      // -----------------------------



      if (plannedStart && plannedFinish) {



        const s = new Date(plannedStart).getTime();



        const f = new Date(plannedFinish).getTime();







        if (!Number.isFinite(s) || !Number.isFinite(f)) {



          const msg = t("invalidScheduleDateFormat") || "Invalid schedule date format";



          setScheduleSaveError(msg);



          alert(msg);



          return false;



        }







        if (s > f) {



          const msg = t("startDateMustBeBeforeFinishDate") || "Start date must be before finish date";



          setScheduleSaveError(msg);



          alert(msg);



          return false;



        }



      }







      // -----------------------------



      // Current server-ish values



      // -----------------------------



      const curStart =



        toInputDate(activity?.schedule?.plannedStartDate) ||



        toInputDate(activity?.startDate) ||



        "";







      const curFinish =



        toInputDate(activity?.schedule?.plannedFinishDate) ||



        toInputDate(activity?.finishDate || activity?.endDate) ||



        "";







      const nextStart = plannedStart || "";



      const nextFinish = plannedFinish || "";







      const payload = {};







      if (nextStart !== curStart) {



        payload.plannedStartDate = nextStart || null;



      }







      if (nextFinish !== curFinish) {



        payload.plannedFinishDate = nextFinish || null;



      }







      // اگر واقعاً چیزی تغییر نکرده، موفق حساب کن



      if (!Object.keys(payload).length) {



        return true;



      }







      const token = localStorage.getItem("token");



      const url = `/activitys/${id}/schedule`;







      const res = await apiFetch(url, {



        method: "PUT",



        headers: {



          "Content-Type": "application/json",



          ...(token ? { Authorization: `Bearer ${token}` } : {}),



        },



        body: JSON.stringify(payload),



      });







      if (!res.ok) {



        let msg = t("scheduleSaveFailed") || "Schedule save failed";







        try {



          const err = await res.json();







          if (err?.error === "planned_start_after_finish") {



            msg = t("plannedStartMustBeBeforePlannedFinish") || "Planned start must be before planned finish";



          } else if (err?.error === "actual_start_after_finish") {



            msg = t("actualStartMustBeBeforeActualFinish") || "Actual start must be before actual finish";



          } else if (err?.error === "forbidden") {



            msg = t("noPermissionToEditActivity") || "You don't have permission to edit this activity";



          } else if (



            err?.error === "missing_auth" ||



            err?.error === "invalid_token"



          ) {



            msg = t("mustLoginToSaveChanges") || "You must be logged in to save changes";



          } else if (err?.message) {



            msg = err.message;



          }



        } catch (_) {



          try {



            const txt = await res.text();



            console.error("save_planned_failed_text", res.status, txt);



          } catch (_) {}



        }







        if (res.status === 401) {



          msg = t("mustLoginToSaveChanges") || "You must be logged in to save changes";



        }







        if (res.status === 403) {



          msg = t("noPermissionToEditActivity") || "You don't have permission to edit this activity";



        }







        setScheduleSaveError(msg);



        setSaveStatusMsg?.("Save failed");







        return false;



      }







      await refreshActivity();







      setScheduleSaveError("");



      setSaveStatusMsg?.(t?.("scheduleSaved") || "Schedule saved");







      return true;



    } catch (e) {



      console.error("savePlannedDates unexpected error", e);







      const msg = e?.message || t("unexpectedErrorSavingSchedule") || "Unexpected error saving schedule";







      setScheduleSaveError(msg);



      setSaveStatusMsg?.("Save failed");







      return false;



    } finally {



      setSavingPlanned(false);



    }



  };







  const handleCancelPlanned = () => {







    setPlannedStart(







      toInputDate(activity?.schedule?.plannedStartDate) ||







        toInputDate(activity?.startDate)







    );







    setPlannedFinish(







      toInputDate(activity?.schedule?.plannedFinishDate) ||







        toInputDate(activity?.finishDate || activity?.endDate)







    );







  };















  const normalizeInputDate = (value) => {



    if (!value) return "";



    return toInputDate(value) || String(value).slice(0, 10);



  };







  const isPlannedDirty = useCallback(() => {



    const curStart =



      normalizeInputDate(activity?.schedule?.plannedStartDate) ||



      normalizeInputDate(activity?.startDate) ||



      "";







    const curFinish =



      normalizeInputDate(activity?.schedule?.plannedFinishDate) ||



      normalizeInputDate(activity?.finishDate || activity?.endDate) ||



      "";







    const nextStart = normalizeInputDate(plannedStart);



    const nextFinish = normalizeInputDate(plannedFinish);







    return nextStart !== curStart || nextFinish !== curFinish;



  }, [activity, plannedStart, plannedFinish]);















  const unsavedChanges = useMemo(







    () => editingSchedule && (isPlannedDirty() || hasTaskDrafts()),







    [editingSchedule, isPlannedDirty, hasTaskDrafts]







  );















  // Warn user if they attempt to leave (tab close / refresh) with unsaved changes







  useEffect(() => {







    const handler = (e) => {







      if (!editingSchedule) return;







      if (!isPlannedDirty() && !hasTaskDrafts()) return;







      e.preventDefault();







      // Some browsers require setting returnValue







      e.returnValue = "Ø´Ù…Ø§ ØªØºÛŒÛŒØ±Ø§Øª Ø°Ø®ÛŒØ±Ù‡â€ŒÙ†Ø´Ø¯Ù‡ Ø¯Ø§Ø±ÛŒØ¯.";







      return e.returnValue;







    };







    window.addEventListener("beforeunload", handler);







    return () => window.removeEventListener("beforeunload", handler);







  }, [editingSchedule, isPlannedDirty, hasTaskDrafts]);















  // Cross-page sync: when Project page saves bulk planned dates that include this activity, reflect quickly







  useEffect(() => {







    const unsubscribe = subscribe(







      SYNC_KEYS.PROJECT_ACTIVITIES_SCHEDULE_BULK_UPDATED,







      (payload) => {







        try {







          if (!payload || !Array.isArray(payload.updates)) return;







          const myId = String(id);







          const hit = payload.updates.find(







            (u) => String(u.activityId) === myId







          );







          if (hit) {







            // Always re-fetch from DB to ensure we read the source of truth







            refreshActivity();







          }







        } catch (_) {}







      }







    );







    return unsubscribe;







  }, [id, editingSchedule, activity, refreshActivity]);















  useEffect(() => {







    const checkMobile = () => {







      setIsMobile(window.innerWidth <= 768);







    };















    checkMobile();







    window.addEventListener("resize", checkMobile);















    if (window.innerWidth <= 768) {







      document.body.classList.add("pd-no-scroll");







      return () => {







        window.removeEventListener("resize", checkMobile);







        document.body.classList.remove("pd-no-scroll");







      };







    } else {







      return () => {







        window.removeEventListener("resize", checkMobile);







      };







    }







  }, []);















  // (renderWbs removed: unused)















  // (renderTimeline removed: unused)















  // Activity-only timeline: show just this activity's own schedule and dates







  function renderActivityTimeline() {







    const a = activity;







    if (!a) return null;







    const sch = a.schedule || {};







    const milestones = Array.isArray(sch.milestones) ? sch.milestones : [];







    const tasks = Array.isArray(sch.tasks) ? sch.tasks : [];







    const dateFrom = (v) => (v ? new Date(v) : null);







    const candidatesStart = [







      dateFrom(sch.plannedStartDate),







      dateFrom(sch.actualStartDate),







      dateFrom(a.startDate || a.date || a.createdAt),







      ...milestones.map((m) => dateFrom(m?.date)).filter(Boolean),







      ...tasks.map((t) => dateFrom(t?.startDate)).filter(Boolean),







    ].filter(Boolean);







    const candidatesEnd = [







      dateFrom(sch.plannedFinishDate),







      dateFrom(sch.actualFinishDate),







      dateFrom(







        a.finishDate || a.endDate || a.startDate || a.date || a.createdAt







      ),







      // Extend to at least project end when available







      dateFrom(parentProject?.schedule?.plannedFinishDate),







      dateFrom(parentProject?.schedule?.actualFinishDate),







      dateFrom(parentProject?.schedule?.current?.finishDate),







      dateFrom(parentProject?.finishDate || parentProject?.endDate),







      ...milestones.map((m) => dateFrom(m?.date)).filter(Boolean),







      ...tasks.map((t) => dateFrom(t?.endDate || t?.startDate)).filter(Boolean),







    ].filter(Boolean);







    if (candidatesStart.length === 0 || candidatesEnd.length === 0) return null;







    let start = new Date(Math.min(...candidatesStart.map((d) => d.getTime())));







    let end = new Date(Math.max(...candidatesEnd.map((d) => d.getTime())));







    // ensure span > 0







    if (end.getTime() === start.getTime()) {







      end = new Date(end.getTime() + 24 * 3600 * 1000);







    }







    const startMs = start.getTime();







    const endMs = end.getTime();







    const span = Math.max(1, endMs - startMs);







    const pct = (d) =>







      `${(((d.getTime() - startMs) / span) * 100).toFixed(2)}%`;







    const clampDate = (d) =>







      new Date(Math.min(Math.max(d.getTime(), startMs), endMs));







    const nowClamped = clampDate(new Date());















    // Prefer planned dates for the bar, then fall back to explicit activity dates







    const aStart =







      dateFrom(sch.plannedStartDate) ||







      dateFrom(a.startDate || a.date || a.createdAt);







    const aFinish =







      dateFrom(sch.plannedFinishDate) || dateFrom(a.finishDate || a.endDate);







    const hasBar = aStart && aFinish && aFinish.getTime() >= aStart.getTime();







    const fmtDate = (d) =>







      d instanceof Date ? toDisplayDate(d, getLocale()) : "-";















    // Month start ticks removed (no under-timeline month labels)















    // Build task items with lanes







    const taskItems = tasks







      .map((t) => {







        const s = dateFrom(t.startDate);







        const e = dateFrom(t.endDate);







        if (!s) return null; // need a start to place







        return {







          id: t.id || t.name,







          name: t.name || "Task",







          status: (t.status || "planned").toLowerCase(),







          start: s,







          finish: e && e.getTime() >= s.getTime() ? e : null,







        };







      })







      .filter(Boolean)







      .sort((x, y) => x.start.getTime() - y.start.getTime());















    // Lane layout (avoid overlap within lanes)







    const taskLanes = [];







    const overlaps = (a, b) => {







      const aEnd = a.finish || a.start;







      const bEnd = b.finish || b.start;







      return !(







        aEnd.getTime() <= b.start.getTime() ||







        bEnd.getTime() <= a.start.getTime()







      );







    };







    taskItems.forEach((it) => {







      let placed = false;







      for (let li = 0; li < taskLanes.length; li++) {







        const lane = taskLanes[li];







        const last = lane[lane.length - 1];







        if (!overlaps(last, it)) {







          lane.push(it);







          it.lane = li;







          placed = true;







          break;







        }







      }







      if (!placed) {







        taskLanes.push([it]);







        it.lane = taskLanes.length - 1;







      }







    });















    // Use the same lane height as Project timeline for consistent spacing







    const laneHeight = 20; // px per lane vertical step (matches Project)







    const tasksTopHeight = (taskLanes.length || 0) * laneHeight;















    return (







      <div







        className={`${styles.timeline} ${styles.timelineUnified} ${styles.timelineSmaller}`}







      >







        {/* Top: task bars above the timeline line */}







        <div







          className={styles.timelineBars}







          style={{







            height: `${tasksTopHeight > 0 ? tasksTopHeight + 8 : 0}px`,







            marginBottom: "8px",







          }}







        >







          {taskItems.map((x) => {







            const leftPct = ((x.start.getTime() - startMs) / span) * 100;







            const widthPct = x.finish







              ? ((x.finish.getTime() - x.start.getTime()) / span) * 100







              : 0.5;







            const topPx = (x.lane || 0) * laneHeight;







            const statusClass =







              x.status === "done"







                ? styles.taskDone







                : x.status === "in-progress"







                ? styles.taskInProgress







                : x.status === "blocked"







                ? styles.taskBlocked







                : styles.taskPlanned;







            return (







              <div







                key={`task-${x.id}`}







                className={`${styles.timelineBar} ${styles.taskBar} ${styles.barDyn} ${statusClass}`}







                style={{







                  "--left": `${leftPct}%`,







                  "--width": `${Math.max(0.5, widthPct)}%`,







                  "--top": `${topPx}px`,







                }}







                title={(() => {







                  let base = `${x.name} — ${fmtDate(x.start)}`;







                  if (x.finish) base += ` to ${fmtDate(x.finish)}`;







                  if (Array.isArray(x.assignees) && x.assignees.length) {







                    base += `\nAssignees: ${x.assignees.join(", ")}`;







                  }







                  return base;







                })()}







              >







                <div className={styles.timelineBarLabel}>{x.name}</div>







              </div>







            );







          })}







        </div>







        <div className={styles.timelineTrack}>







          {/* Track segments: past (left) and future (right) */}







          <div







            className={styles.trackPast}







            style={{ width: pct(nowClamped) }}







          />







          <div







            className={styles.trackFuture}







            style={{ left: pct(nowClamped) }}







          />







          <div className={styles.timelineMarkers}>







            {nowClamped.getTime() >= startMs &&







              nowClamped.getTime() <= endMs && (







                <div







                  className={styles.nowMarker}







                  style={{ left: pct(nowClamped) }}







                  title={`${t("now") || "Now"} — ${toDisplayDate(







                    nowClamped,







                    getLocale()







                  )}`}







                >







                  <div className={styles.nowDot} />







                </div>







              )}







            {/* Month markers removed */}







            <div







              className={`${styles.timelineMarker} ${styles.start} ${styles.leftVar}`}







              style={{ "--left": pct(start) }}







              title={`${t("start") || "Start"} — ${fmtDate(start)}`}







            >







              <div className={styles.timelineDot} />







            </div>







            <div







              className={`${styles.timelineMarker} ${styles.end} ${styles.leftVar}`}







              style={{ "--left": pct(end) }}







              title={`${t("end") || "End"} — ${fmtDate(end)}`}







            >







              <div className={styles.timelineDot} />







            </div>







            {milestones.map((m, i) => {







              if (!m?.date) return null;







              const d = new Date(m.date);







              return (







                <div







                  key={`ms-a-${i}`}







                  className={`${styles.timelineMarker} ${styles.milestone} ${styles.leftVar}`}







                  style={{ "--left": pct(d) }}







                  title={`${m.name || m.title || t("milestone") || "Milestone"} — ${toDisplayDate(







                    m.date,







                    getLocale()







                  )}`}







                >







                  <div className={styles.labelTop}>







                    {m.name || m.title || t("milestone") || "Milestone"}







                  </div>







                  <div className={styles.timelineDot} />







                </div>







              );







            })}







            {!hasBar && aStart && (







              <div







                className={`${styles.timelineMarker} ${styles.activity} ${styles.leftVar}`}







                style={{ "--left": pct(aStart) }}







                title={`${t("activity") || "Activity"} — ${fmtDate(aStart)}`}







              >







                <div className={styles.timelineDot} />







              </div>







            )}







          </div>







        </div>







        {/* Activity bar removed as requested */}







      </div>







    );







  }















  // Helper to render human-friendly user labels (avoid showing raw IDs)







  const isUuid = (v) =>







    typeof v === "string" &&







    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(







      v







    );







  const isNumericId = (v) => typeof v === "string" && /^[0-9]+$/.test(v.trim());







  const isIdLike = (v) => isUuid(v) || isNumericId(v);







  function userLabel({ masked, displayName, email, raw }) {







    const emailRegex = /[^\s@]+@[^\s@]+\.[^\s@]+/;







    const stripStatus = (s) => {







      const str = String(s || "");







      const m = /^(.*?)(\s*\((Rejected|pending)\)\s*)$/i.exec(str);







      if (!m) return { base: str.trim(), suffix: "" };







      return { base: (m[1] || "").trim(), suffix: m[2] || "" };







    };







    const resolveFriendly = (val) => {







      const { base, suffix } = stripStatus(val);







      if (!base) return suffix ? suffix.trim() : "-";







      // Prefer email as-is







      if (emailRegex.test(base)) return `${base}${suffix}`.trim();







      // If looks like an ID, resolve from directory







      if (isIdLike(base)) {







        const u = (allUsers || []).find((x) => String(x.id) === String(base));







        const friendly = u ? u.username || u.name || u.email : null;







        return `${friendly || "-"}${suffix}`.trim();







      }







      // Otherwise use the base verbatim (not an ID)







      return `${base}${suffix}`.trim();







    };















    // 1) Masked: show '(hidden)' unless displayName conveys a status placeholder







    if (masked) {







      if (typeof displayName === "string") {







        const dnTrim = displayName.trim();







        // Keep exact 'Rejected' placeholder







        if (/^rejected$/i.test(dnTrim)) return "Rejected";







        // Sanitize cases like 'UUID (Rejected)' or 'Name (pending)'







        return resolveFriendly(dnTrim);







      }







      return "(hidden)";







    }















    // 2) Prefer displayName when available (sanitize it first)







    if (typeof displayName === "string" && displayName.trim()) {







      const dnTrim = displayName.trim();







      // Keep exact 'Rejected' placeholder







      if (/^rejected$/i.test(dnTrim)) return "Rejected";







      return resolveFriendly(dnTrim);







    }















    // 3) Then email if provided







    if (email) return String(email);















    // 4) Finally, raw value (ID/username/email). Sanitize and resolve.







    return resolveFriendly(raw || "-");







  }















  // Helper: detect if a label is a pending placeholder







  const isPendingLabel = (s) => {







    if (!s || typeof s !== "string") return false;







    const t = s.trim().toLowerCase();







    return t === "pending" || /\(pending\)\s*$/.test(t);







  };







  const isRejectedPlaceholder = (s) =>







    typeof s === "string" && s.trim().toLowerCase() === "rejected";







  // hasRejectedSuffix removed (unused)















  // Render helper: show icons for pending/masked/rejected states







  function renderRejectedAware(label, linkHref) {







    const text = String(label || "");







    if (isPendingLabel(text))







      return (







        <span style={{ cursor: "default" }}>







          {text.replace(/\s*\(pending\)\s*$/i, "").trim() || "-"}







          <PendingIcon







            className={`${styles.statusIcon} ${styles.statusPending}`}







            title={t("pending") || "Pending"}







          />







        </span>







      );







    if (isRejectedPlaceholder(text))







      return (







        <RejectedIcon







          className={`${styles.statusIcon} ${styles.statusRejected}`}







          title={t("rejected") || "Rejected"}







        />







      );







    const m = /^(.*?)(\s*\(Rejected\)\s*)$/i.exec(text);







    if (m) {







      const namePart = (m[1] || "").trim();







      const content = (







        <>







          <span>{namePart}</span>







          <RejectedIcon







            className={`${styles.statusIcon} ${styles.statusRejected}`}







            title={t("rejected") || "Rejected"}







          />







        </>







      );







      // Rejected users must NOT be clickable even if linkHref exists







      return content;







    }







    return linkHref ? <Link to={linkHref}>{text}</Link> : text;







  }















  // Labor popup removed







  // Resources popup removed







  // Like and comments are fully handled by <LikeComments /> component now















  // Legacy inline comment reply and renderer removed; comments are handled by <LikeComments />















  // ===== Album staging handlers =====







  const stageAlbumFilesChange = (e) => {







    const files = Array.from(e.target?.files || []);







    if (!files.length) return;







    // capture original album if not already







    if (originalAlbumRef.current === null) {







      const base =







        Array.isArray(activity?.images) && activity.images.length







          ? [...activity.images]







          : Array.isArray(activity?.imageAlbum)







          ? [...activity.imageAlbum]







          : [];







      originalAlbumRef.current = Array.isArray(base) ? base : [];







    }







    const tempUrls = createTempObjectUrls(files);







    addedObjectUrlsRef.current.push(...tempUrls);







    const entries = files.map((file, i) => ({ file, previewUrl: tempUrls[i] }));







    setAddedImagesDraft((prev) => [...prev, ...entries]);







  };















  const handleDeleteImage = (imagePath) => {







    if (!imagePath) return;







    // First check if it's a staged preview







    setAddedImagesDraft((prev) => {







      const remain = prev.filter((d) => d.previewUrl !== imagePath);







      if (remain.length !== prev.length) {







        prev







          .filter((d) => !remain.includes(d))







          .forEach((d) => {







            if (d.previewUrl) {







              try {







                URL.revokeObjectURL(d.previewUrl);







              } catch (_) {}







            }







          });







        return remain;







      }







      return prev;







    });







    // If it's persisted (not blob), stage removal







    if (!imagePath.startsWith("blob:")) {







      setRemovedImagesDraft((prev) =>







        prev.includes(imagePath) ? prev : [...prev, imagePath]







      );







    }







    // capture original album if not yet







    if (originalAlbumRef.current === null) {







      const base =







        Array.isArray(activity?.images) && activity.images.length







          ? [...activity.images]







          : Array.isArray(activity?.imageAlbum)







          ? [...activity.imageAlbum]







          : [];







      originalAlbumRef.current = Array.isArray(base) ? base : [];







    }







  };















  // ===== Cover Image Logic (reuse generic CoverImage component) =====







  // Only use explicit cover field; do NOT fallback to first image (so placeholder can appear).







  const coverImagePath = activity?.coverimage || null;















  // ===== Staged cover handlers =====







  const handleCoverUpload = (e) => {







    const files = Array.from(e.target?.files || []);







    if (!files.length) return;







    if (originalCoverRef.current === null) {







      originalCoverRef.current = coverImagePath;







    }







    // revoke previous draft url if present







    if (coverDraft?.mode === "upload" && coverDraft.previewUrl) {







      try {







        URL.revokeObjectURL(coverDraft.previewUrl);







      } catch (_) {}







    }







    const file = files[0];







    const objectUrl = URL.createObjectURL(file);







    coverObjectUrlRef.current = objectUrl;







    setCoverDraft({ mode: "upload", file, previewUrl: objectUrl });







  };















  const handleCoverRemove = () => {







    if (!coverImagePath && !coverDraft) return; // nothing to remove







    if (originalCoverRef.current === null) {







      originalCoverRef.current = coverImagePath;







    }







    if (coverDraft?.mode === "upload" && coverDraft.previewUrl) {







      try {







        URL.revokeObjectURL(coverDraft.previewUrl);







      } catch (_) {}







    }







    setCoverDraft({ mode: "remove" });







  };















  const stagePromoteExisting = (imagePath) => {







    if (!imagePath) return;







    if (originalCoverRef.current === null) {







      originalCoverRef.current = coverImagePath;







    }







    if (coverDraft?.mode === "upload" && coverDraft.previewUrl) {







      try {







        URL.revokeObjectURL(coverDraft.previewUrl);







      } catch (_) {}







    }







    setCoverDraft({ mode: "promote", existingPath: imagePath });







  };















  // (removed unused cancelCoverDraft)















  const commitCoverDraft = async () => {







    if (!coverDraft || !activity?.id) return;







    try {







      if (coverDraft.mode === "remove") {







        if (coverImagePath || originalCoverRef.current) {







          await removeCover({ entity: "activity", entityId: activity.id });







        }







      } else if (coverDraft.mode === "upload" && coverDraft.file) {







        await uploadCover({







          entity: "activity",







          entityId: activity.id,







          file: coverDraft.file,







        });







      } else if (coverDraft.mode === "promote" && coverDraft.existingPath) {







        await promoteCoverFromExisting({







          entity: "activity",







          entityId: activity.id,







          imagePath: coverDraft.existingPath,







        });







      }







    } catch (e) {







      console.error("commit cover draft failed", e);







    } finally {







      if (coverDraft?.mode === "upload" && coverDraft.previewUrl) {







        try {







          URL.revokeObjectURL(coverDraft.previewUrl);







        } catch (_) {}







      }







      setCoverDraft(null);







      originalCoverRef.current = null;







    }







  };















  const coverPreview = coverDraft







    ? coverDraft.mode === "upload"







      ? coverDraft.previewUrl







      : coverDraft.mode === "remove"







      ? null







      : coverDraft.mode === "promote"







      ? coverDraft.existingPath







      : coverImagePath







    : coverImagePath;















  // ===== Extras edit handlers (bilingual fields) =====







  const startEditExtras = () => {







    if (!canModify()) return;







    const lc = getLocale();







    setExtrasDraft({







      extraDescription:







        lc === "fa"







          ? activity?.extraDescriptionFa || ""







          : activity?.extraDescriptionEn || "",







      technicalSpecs:







        lc === "fa"







          ? activity?.technicalSpecsFa || ""







          : activity?.technicalSpecsEn || "",







    });







    setEditingExtras(true);







  };







  const cancelEditExtras = () => {







    setEditingExtras(false);







    setSavingExtras(false);







  };















  const saveExtras = async () => {







    if (!canModify()) return;







    setSavingExtras(true);







    try {







      const lc = getLocale();







      const payload = {};







      if (lc === "fa") {







        payload.extraDescriptionFa = extrasDraft.extraDescription || "";







        payload.technicalSpecsFa = extrasDraft.technicalSpecs || "";







      } else {







        payload.extraDescriptionEn = extrasDraft.extraDescription || "";







        payload.technicalSpecsEn = extrasDraft.technicalSpecs || "";







      }







      const token = localStorage.getItem("token");







      const res = await apiFetch(`/activitys/${id}`, {







        method: "PUT",







        headers: {







          "Content-Type": "application/json",







          ...(token ? { Authorization: `Bearer ${token}` } : {}),







        },







        body: JSON.stringify(payload),







      });







      if (!res.ok) throw new Error("save_extras_failed");







      const data = await res.json();







      const updated = data?.activity || null;







      if (updated) setActivity(updated);







      setEditingExtras(false);







    } catch (e) {







      console.error("save_extras_failed", e);







    } finally {







      setSavingExtras(false);







    }







  };















  const postTask = async (payload) => {



    const token = localStorage.getItem("token");







    const res = await apiFetch(`/activitys/${id}/schedule/tasks`, {



      method: "POST",



      headers: {



        "Content-Type": "application/json",



        ...(token ? { Authorization: `Bearer ${token}` } : {}),



      },



      body: JSON.stringify(payload),



    });







    if (!res.ok) {



      let detail = "";







      try {



        detail = await res.text();



      } catch (_) {}







      throw new Error(



        `Create task failed. status=${res.status} detail=${detail}`



      );



    }







    return res.json();



  };















  // (removed unused putTask/deleteTask helpers)















  // handleAddStandardTasks removed















  const handleAddTask = () => {







    if (!newTaskName.trim()) return;







    // Date validation: both filled and start <= end







    if (newTaskStart && newTaskEnd) {







      const s = new Date(newTaskStart).getTime();







      const e = new Date(newTaskEnd).getTime();







      if (s > e) {







        alert(







          "ØªØ§Ø±ÛŒØ® Ø´Ø±ÙˆØ¹ Ù†Ù…ÛŒâ€ŒØªÙˆØ§Ù†Ø¯ Ø¨Ø¹Ø¯ Ø§Ø² ØªØ§Ø±ÛŒØ® Ù¾Ø§ÛŒØ§Ù† Ø¨Ø§Ø´Ø¯"







        );







        return;







      }







    }







    setAddingTask(true);







    const assignees = (newTaskAssigneesList || [])







      .map((s) => (typeof s === "string" ? s.trim() : ""))







      .filter((s) => s && s.length <= 80)







      .slice(0, 10);







    const tempId = `new_${Date.now()}_${Math.random()







      .toString(36)







      .slice(2, 8)}`;







    setNewTasksDraft((prev) => [







      ...prev,







      {







        id: tempId,







        name: newTaskName.trim(),







        startDate: newTaskStart || null,







        endDate: newTaskEnd || null,







        status: newTaskStatus || "planned",







        assignees,







        _isNew: true,







      },







    ]);







    // Enable editing mode so Save Changes button becomes active







    setEditingSchedule(true);







    setNewTaskName("");







    setNewTaskStart("");







    setNewTaskEnd("");







    setNewTaskStatus("planned");







    setNewTaskAssignees("");







    setNewTaskAssigneesList([]);







    setAddingTask(false);







  };















  const handleChangeTaskField = (tid, field, value) => {







    setEditTasks((prev) => {







      const existing = prev[tid] || {};







      const candidate = { ...existing, [field]: value };







      // Find original task to merge defaults







      const original =







        (activity?.schedule?.tasks || []).find((t) => t.id === tid) || {};







      const start =







        candidate.startDate ?? existing.startDate ?? original.startDate;







      const end = candidate.endDate ?? existing.endDate ?? original.endDate;







      if (start && end) {







        const s = new Date(start).getTime();







        const e = new Date(end).getTime();







        if (s > e) {







          // Reject invalid change







          alert(







            "ØªØ§Ø±ÛŒØ® Ø´Ø±ÙˆØ¹ Ù†Ù…ÛŒâ€ŒØªÙˆØ§Ù†Ø¯ Ø¨Ø¹Ø¯ Ø§Ø² ØªØ§Ø±ÛŒØ® Ù¾Ø§ÛŒØ§Ù† Ø¨Ø§Ø´Ø¯"







          );







          return prev;







        }







      }







      return { ...prev, [tid]: candidate };







    });







    // Enable editing mode so Save Changes button becomes active







    setEditingSchedule(true);







  };















  const toggleDeleteTask = (task) => {







    if (task._isNew) {







      setNewTasksDraft((prev) => prev.filter((t) => t.id !== task.id));







      setEditTasks((prev) => {







        const cp = { ...prev };







        delete cp[task.id];







        return cp;







      });







      return;







    }







    setDeletedTaskIds((prev) => {







      const next = new Set(prev);







      if (next.has(task.id)) next.delete(task.id);







      else next.add(task.id);







      return next;







    });







    // Enable editing mode so Save Changes button becomes active







    setEditingSchedule(true);







  };















  // Compute tasks to display; kept as a callable helper for existing usages







  const getTasks = useCallback(() => {







    const originals = (activity?.schedule?.tasks || []).map((t) => {







      const patch = editTasks[t.id] || {};







      return { ...t, ...patch };







    });







    const filtered = originals.filter((t) => !deletedTaskIds.has(t.id));







    const newDrafts = (newTasksDraft || []).map((nt) => {







      const patch = editTasks[nt.id] || {};







      return { ...nt, ...patch };







    });







    return [...filtered, ...newDrafts];







  }, [activity?.schedule?.tasks, editTasks, deletedTaskIds, newTasksDraft]);















  // handleSaveTask / handleDeleteTask were removed as in-place edits auto-sync via putTask/deleteTask within list actions now















  // ===== Activity Documents Handlers =====







  const handleActivityDocsUpload = async (







    eOrFiles,







    titleFromCaller,







    inputRef,







    opts = {}







  ) => {







    const files =







      eOrFiles && eOrFiles.target ? eOrFiles.target.files : eOrFiles;







    if (!files || !files.length || !activity?.id) return;







    const formData = new FormData();







    const titles = [];







    for (let i = 0; i < files.length; i++) {







      const f = files[i];







      formData.append("images", f);







      // Only require title for non-image (documents), images store as image in album usually, but here treat all as docs with a title fallback







      titles.push(







        (titleFromCaller && String(titleFromCaller)) || newDocTitle || f.name







      );







    }







    formData.append("titles", JSON.stringify(titles));







    formData.append("type", "activityDocs");







    formData.append("activityId", activity.id);







    // include optional visibility/viewers metadata from caller







    const visibility = opts.visibility || "public";







    const viewers = Array.isArray(opts.viewers) ? opts.viewers : [];







    formData.append("visibility", visibility);







    if (viewers.length) formData.append("viewers", JSON.stringify(viewers));















    try {







      const res = await apiFetch("/upload-multiple", {







        method: "POST",







        body: formData,







      });







      const data = await res.json();







      if (res.ok && data.activity) {







        // Server returns the updated activity with full documents array including titles







        setActivity(data.activity);







        setNewDocTitle("");







      } else if (res.ok && data.filePaths) {







        // Fallback (older response shape) â€“ append







        setActivity((prev) => ({







          ...prev,







          documents: [...(prev.documents || []), ...data.filePaths],







        }));







        setNewDocTitle("");







      } else {







        console.error("activity docs upload failed", res.status, data);







        alert("Failed to upload document. Please ensure you are logged in.");







      }







    } catch (err) {







      console.error("activity docs upload failed", err);







      alert("Document upload error. Check your connection and login state.");







    } finally {







      // reset handled within DocumentsTable via provided ref, but keep backward safety







      if (inputRef && inputRef.current) inputRef.current.value = "";







      else if (docsInputRef.current) docsInputRef.current.value = "";







    }







  };















  const handleDeleteActivityDocument = async (docPath) => {







    if (!activity?.id) return;







    try {







      if (!canModify()) {







        console.warn("Delete requires login");







        if (







          !window.confirm(







            "Ø¨Ø±Ø§ÛŒ Ø­Ø°Ù Ø³Ù†Ø¯ Ø¨Ø§ÛŒØ¯ ÙˆØ§Ø±Ø¯ Ø´ÙˆÛŒØ¯. Ø§Ø¯Ø§Ù…Ù‡ Ù…ÛŒâ€ŒØ¯Ù‡ÛŒØ¯ØŸ"







          )







        ) {







          return;







        }







      }







      if (!docPath) return;







      // Normalize to stored '/uploads/...' without origin, query, or hash







      let normalized = docPath;







      try {







        // Handle absolute or relative URLs robustly







        const u = new URL(docPath, window.location.origin);







        normalized = u.pathname; // strips origin, query, and hash







      } catch (_) {







        // Fallbacks for non-standard strings







        const origin = window.location.origin.replace(







          /[-/\\^$*+?.()|[\]{}]/g,







          "\\$&"







        );







        const originRegex = new RegExp(`^${origin}`);







        normalized = docPath.replace(originRegex, "");







        // remove any query/hash if present







        normalized = normalized.split("?")[0].split("#")[0];







      }







      // Ensure it starts with '/uploads/' shape as stored on server







      if (!/^\//.test(normalized)) normalized = "/" + normalized;







      const res = await apiFetch(`/activitys/${activity.id}/documents`, {







        method: "DELETE",







        body: JSON.stringify({ docPaths: [normalized] }),







      });







      let data = null;







      try {







        data = await res.json();







      } catch (parseErr) {







        console.error("delete activity doc response not JSON", parseErr);







      }







      if (res.ok && data.activity) {







        setActivity(data.activity);







      } else if (res.ok && data.documents) {







        setActivity((prev) => ({







          ...prev,







          documents: data.documents.filter((d) => {







            const p = typeof d === "object" && d !== null ? d.file : d;







            return p !== normalized && p !== docPath;







          }),







        }));







      } else {







        console.error("Delete activity document failed:", data);







        alert("Failed to delete document. Please ensure you are logged in.");







      }







    } catch (e) {







      console.error("delete activity doc failed", e);







      alert("Delete document error. Check your connection and login state.");







    }







  };















  if (loading) {







    return <p>{t("loadingActivity") || t("loading") || "Loading activity..."}</p>;







  }















  if (!activity) {







    return <p>{t("activityNotFound") || "Activity not found"}</p>;







  }















  if (userLoading) {







    return <p>{t("loadingUser") || t("loading") || "Loading user..."}</p>;







  }















  return (







    <div className={styles.activityDetailsLayout} dir={isRTL ? "rtl" : "ltr"}>







      {/* Sidebar Left: Tables (Resizable) */}







      <div className={styles.sidebarLeft} style={{ display: "block" }}>







        <div className={styles.miniTablesCard}>







          <h3>{t("userList") || "User List"}</h3>







          {/* Compact Labor List: No., User, Role (status removed) */}







          <table className={styles.compactTable}>







            <thead>







              <tr>







                <th className={styles.leftAlign} title="#">







                  #







                </th>







                <th className={styles.leftAlign} title={t("user") || "User"}>







                  {t("user") || "User"}







                </th>







                <th className={styles.leftAlign} title={t("role") || "Role"}>







                  {t("role") || "Role"}







                </th>







                {viewerCanEditUsersList && (







                  <th







                    className={`${styles.leftAlign} ${styles.actionsCol}`}







                    title={t("actions") || "Actions"}







                  >







                    {t("actions") || "Actions"}







                  </th>







                )}







              </tr>







            </thead>







            <tbody>







              {/* Row 1: Coordinator (was Client) */}







              <tr>







                <td>1</td>







                <td>







                  {editingCoordinator ? (







                    <div className={styles.flex1}>







                      <UserInput







                        inputName="no-autofill-activity-coordinator"







                        placeholder={t("name") || "Name"}







                        preferNameOnly={true}







                        matchByNameOnly={true}







                        initialUsername={







                          (draftCoordinatorUser &&







                            draftCoordinatorUser.username) ||







                          getCoordinatorDisplayLabel() ||







                          (resolveCoordinatorTarget() &&







                            resolveCoordinatorTarget().username) ||







                          ""







                        }







                        initialEmail={







                          (draftCoordinatorUser &&







                            draftCoordinatorUser.email) ||







                          (resolveCoordinatorTarget() &&







                            resolveCoordinatorTarget().email) ||







                          ""







                        }







                        onUserReady={(u) =>







                          setDraftCoordinatorUser(







                            u







                              ? {







                                  id: u.id,







                                  email: u.email,







                                  username:







                                    u.name || u.username || u.email || "",







                                }







                              : null







                          )







                        }







                      />







                    </div>







                  ) : (







                    (() => {







                      const coord = getLatestCoordinatorAssignment();







                      const uid = coord?.targetUserId;







                      const label = getCoordinatorDisplayLabel() || (t("dash") || "-");







                      const href = uid ? `/users/${uid}` : null;







                      const st = normAssignStatus(coord?.masking || coord?.status || "public");















                      if (st === "masked") {







                        const base = href ? <Link to={href}>{label}</Link> : <>{label}</>;







                        return (







                          <>







                            {base}







                            <MaskedIcon className={`${styles.statusIcon} ${styles.statusMasked}`} title="masked" />







                          </>







                        );







                      }







                      if (st === "private") {







                        const base = href ? <Link to={href}>{label}</Link> : <>{label}</>;







                        return (







                          <>







                            {base}







                            <PrivateIcon className={`${styles.statusIcon} ${styles.statusPrivate}`} title="private" />







                          </>







                        );







                      }







                      if (st === "pending") {







                        // Show name next to pending icon for authorized viewers







                        return (







                          <>







                            {label}







                            <PendingIcon className={`${styles.statusIcon} ${styles.statusPending}`} title="pending" />







                          </>







                        );







                      }







                      if (st === "rejected") {







                        return (







                          <RejectedIcon className={`${styles.statusIcon} ${styles.statusRejected}`} title="rejected" />







                        );







                      }







                      // public







                      return href ? (







                        <Link to={href} className={styles.inlineLink}>{label}</Link>







                      ) : (







                        <span className={styles.cursorDefault}>{label}</span>







                      );







                    })()







                  )}







                </td>







                <td>{t("coordinator") || "Coordinator"}</td>







                {viewerCanEditUsersList && (







                  <td className={styles.actionsCol}>







                    {editingCoordinator ? (







                      <div className={styles.rowFlexGap4}>







                        <button







                          className={`${styles.iconBtn} ${styles.success}`}







                          onClick={saveCoordinator}







                          aria-label="Save coordinator"







                          title={t("save") || "Save"}







                        >







                          <SaveIcon fontSize="small" />







                        </button>







                        <button







                          className={`${styles.iconBtn} ${styles.danger}`}







                          onClick={cancelEditCoordinator}







                          aria-label="Cancel editing coordinator"







                          title={t("cancel") || "Cancel"}







                        >







                          <CloseIcon fontSize="small" />







                        </button>







                      </div>







                    ) : (







                      <button







                        className={styles.iconBtn}







                        onClick={beginEditCoordinator}







                        aria-label="Edit coordinator"







                        title={t("edit") || "Edit"}







                      >







                        <EditIcon fontSize="small" />







                      </button>







                    )}







                  </td>







                )}







              </tr>







              {/* Other assignment rows (excluding coordinator and creator) */}







              {(activity.assignments || [])







                .filter((a) => {







                  const role = String(a?.role || "").toLowerCase();







                  return role !== "coordinator" && role !== "creator";







                })







                .map((assignment, idx) => {







                  const key = `assign-${assignment.role}-${







                    assignment.targetUserId || idx







                  }`;







                  const isEditingRow = !!editLaborRows[key];















                  // Get user info from targetUserId







                  const targetUser = (allUsers || []).find(







                    (u) => String(u.id) === String(assignment.targetUserId)







                  );















                  // Calculate display label based on status and authentication







                  const getDisplayLabel = () => {







                    const baseLabel = targetUser







                      ? targetUser.name ||







                        targetUser.username ||







                        targetUser.email ||







                        "-"







                      : assignment.targetEmail || "-";















                    const st = normAssignStatus(assignment?.masking);















                    if (







                      st === "pending" ||







                      st === "masked" ||







                      st === "private"







                    ) {







                      // Use logged-in viewer from localStorage, not the activity client







                      let viewer = null;







                      try {







                        viewer = JSON.parse(localStorage.getItem("user")) || null;







                      } catch (_) {}







                      const isAdmin = String(viewer?.role || "").toLowerCase() === "admin";







                      const viewerId = viewer?.id;







                      const isSelf = (uid) =>







                        uid && viewerId && String(uid) === String(viewerId);















                      // Authorize coordinator to see names as well







                      const latestCoord = getLatestCoordinatorAssignment();







                      const isCoordinatorViewer =







                        latestCoord &&







                        viewerId &&







                        String(latestCoord.targetUserId) === String(viewerId);















                      const targetUid = String(assignment.targetUserId || "");















                      // Only show name if authorized







                      if (isAdmin || isSelf(targetUid) || isCoordinatorViewer) {







                        return baseLabel;







                      }







                      // For unauthorized viewers, return placeholder







                      return "-";







                    }







                    return baseLabel;







                  };















                  const displayLabel = getDisplayLabel();















                  return (







                    <tr key={key}>







                      <td>{idx + 2}</td>







                      <td>







                        {isEditingRow ? (







                          <div className={styles.flex1}>







                            <UserInput







                              inputName={`no-autofill-activity-assign-${key}`}







                              placeholder={t("name") || "Name"}







                              preferNameOnly={true}







                              matchByNameOnly={true}







                              initialUsername={







                                (editLaborRows[key] &&







                                  editLaborRows[key].userDraft &&







                                  editLaborRows[key].userDraft.username) ||







                                displayLabel







                              }







                              initialEmail={







                                (editLaborRows[key] &&







                                  editLaborRows[key].userDraft &&







                                  editLaborRows[key].userDraft.email) ||







                                targetUser?.email ||







                                ""







                              }







                              onUserReady={(u) =>







                                setEditLaborRows((prev) => ({







                                  ...prev,







                                  [key]: {







                                    ...(prev[key] || {}),







                                    userDraft: u







                                      ? {







                                          id: u.id,







                                          email: u.email,







                                          username: u.name || u.username,







                                        }







                                      : null,







                                  },







                                }))







                              }







                            />







                          </div>







                        ) : (







                          (() => {







                            const st = normAssignStatus(assignment?.masking);















                            // Build user link







                            const href = targetUser?.id







                              ? `/users/${targetUser.id}`







                              : null;















                            // Status-driven rendering







                            if (st === "masked") {







                              // Use the corrected displayLabel that handles authorization properly







                              const authorizedLabel = getDisplayLabel();















                              if (authorizedLabel !== "-") {







                                // Show name + icon for authorized users







                                const base = href ? (







                                  <Link to={href}>{authorizedLabel}</Link>







                                ) : (







                                  <>{authorizedLabel}</>







                                );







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







                              // For unauthorized users, just show masked icon







                              return (







                                <MaskedIcon







                                  className={`${styles.statusIcon} ${styles.statusMasked}`}







                                  title="masked"







                                />







                              );







                            }







                            if (st === "private") {







                              // Use the corrected displayLabel that handles authorization properly







                              const authorizedLabel = getDisplayLabel();















                              if (authorizedLabel !== "-") {







                                // Show name + icon for authorized users







                                const base = href ? (







                                  <Link to={href}>{authorizedLabel}</Link>







                                ) : (







                                  <>{authorizedLabel}</>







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







                            if (st === "pending") {







                              // Use the corrected displayLabel that handles authorization properly







                              const authorizedLabel = getDisplayLabel();















                              if (authorizedLabel !== "-") {







                                // Show name + icon for authorized users







                                return (







                                  <>







                                    {authorizedLabel}







                                    <PendingIcon







                                      className={`${styles.statusIcon} ${styles.statusPending}`}







                                      title="pending"







                                    />







                                  </>







                                );







                              }







                              // For unauthorized users, just show pending icon







                              return (







                                <PendingIcon







                                  className={`${styles.statusIcon} ${styles.statusPending}`}







                                  title="pending"







                                />







                              );







                            }







                            if (st === "rejected") {







                              // Rejected: just icon, NOT clickable







                              return (







                                <RejectedIcon







                                  className={`${styles.statusIcon} ${styles.statusRejected}`}







                                  title="rejected"







                                />







                              );







                            }















                            // Default (public): name + clickable link







                            return renderRejectedAware(displayLabel, href);







                          })()







                        )}







                      </td>







                      <td>







                        {isEditingRow ? (







                          <input







                            className={styles.titleInput}







                            value={(editLaborRows[key] || {}).roleDraft || ""}







                            onChange={(e) =>







                              setEditLaborRows((prev) => ({







                                ...prev,







                                [key]: {







                                  ...(prev[key] || {}),







                                  roleDraft: e.target.value,







                                },







                              }))







                            }







                            placeholder="Role"







                          />







                        ) : (







                          assignment.role || "-"







                        )}







                      </td>







                      {viewerCanEditUsersList && (







                        <td className={styles.actionsCol}>







                          {isEditingRow ? (







                            <div className={styles.rowFlexGap4}>







                              <button







                                className={`${styles.iconBtn} ${styles.success}`}







                                onClick={() => saveLabor(assignment)}







                                aria-label="Save assignment"







                                title="Save"







                              >







                                <SaveIcon fontSize="small" />







                              </button>







                              <button







                                className={`${styles.iconBtn} ${styles.danger}`}







                                onClick={() => cancelEditLabor(assignment)}







                                aria-label="Cancel editing"







                                title="Cancel"







                              >







                                <CloseIcon fontSize="small" />







                              </button>







                            </div>







                          ) : (







                            <div className={styles.rowFlexGap4}>







                              <button







                                className={styles.iconBtn}







                                onClick={() => beginEditLabor(assignment)}







                                aria-label="Edit row"







                                title="Edit"







                              >







                                <EditIcon fontSize="small" />







                              </button>







                              {(() => {







                                const viewer = (() => {







                                  try {







                                    return (







                                      JSON.parse(







                                        localStorage.getItem("user")







                                      ) || null







                                    );







                                  } catch (_) {







                                    return null;







                                  }







                                })();







                                return (







                                  viewer &&







                                  String(viewer.role || "").toLowerCase() ===







                                    "admin" && (







                                    <button







                                      className={`${styles.iconBtn} ${styles.danger}`}







                                      onClick={() => deleteLabor(assignment)}







                                      aria-label="Delete row"







                                      title="Delete"







                                    >







                                      <DeleteIcon







                                        fontSize="small"







                                        sx={{ color: "error.main" }}







                                      />







                                    </button>







                                  )







                                );







                              })()}







                            </div>







                          )}







                        </td>







                      )}







                    </tr>







                  );







                })}







              {/* Inline add row for assignments (only for editors) */}







              {viewerCanEditUsersList && (







                <tr>







                  <td>







                    {(activity.assignments || []).filter((a) => {







                      const role = String(a?.role || "").toLowerCase();







                      return role !== "coordinator" && role !== "creator";







                    }).length + 2}







                  </td>







                  <td>







                    <div className={styles.flex1}>







                      <UserInput







                        key={addLaborResetKey}







                        inputName="no-autofill-activity-labor-add"







                        placeholder={t("name") || "Name"}







                        preferNameOnly={true}







                        matchByNameOnly={true}







                        onValueChange={(val) => {







                          setNewLaborUser(val || "");







                          setNewLaborSelectedUser(null);







                        }}







                        onUserReady={(u) => {







                          setNewLaborSelectedUser(







                            u







                              ? {







                                  id: u.id,







                                  email: u.email,







                                  username: u.username,







                                }







                              : null







                          );







                          const disp = (u && (u.name || u.username)) || "";







                          if (disp) setNewLaborUser(disp);







                        }}







                      />







                    </div>







                  </td>







                  <td>







                    <div className={styles.rowFlexGap4}>







                      <input







                        type="text"







                        placeholder={t("enterRole") || "Enter role"}







                        value={newLaborRole}







                        onChange={(e) => setNewLaborRole(e.target.value)}







                        className={styles.flex1}







                      />







                    </div>







                  </td>







                  <td>







                    <button







                      type="button"







                      className={`${styles.iconBtn} ${styles.success}`}







                      onClick={handleAddLaborInline}







                      disabled={







                        addingLabor ||







                        !newLaborRole ||







                        (!newLaborSelectedUser && !newLaborUser)







                      }







                      title="Add"







                      aria-label="Add labor row"







                    >







                      {addingLabor ? "..." : "+"}







                    </button>







                  </td>







                </tr>







              )}







            </tbody>







          </table>







        </div>







        







        <div className={styles.miniTablesCard}>







          <h3>{t("resourcesList") || "resources List"}</h3>







          {/* Compact resources List: No., resource, Provider */}







          <table className={styles.compactTable}>







            <thead>







              <tr>







                <th className={styles.leftAlign} title="#">







                  #







                </th>







                <th className={styles.leftAlign} title={t("resource") || "resource"}>







                  {t("resource") || "resource"}







                </th>







                <th className={styles.leftAlign} title={t("provider") || "Provider"}>







                  {t("provider") || "Provider"}







                </th>







                {viewerCanEditUsersList && (







                  <th







                    className={`${styles.leftAlign} ${styles.actionsCol}`}







                    title={t("actions") || "Actions"}







                  >







                    {t("actions") || "Actions"}







                  </th>







                )}







              </tr>







            </thead>







            <tbody>







              {resourcesForActivity.map((resource, i) => {







                const editData = editResourceRows[resource.id];







                const isEditing = !!editData;







                return (







                  <tr key={resource.id}>







                    <td>{i + 1}</td>







                    <td>







                      {isEditing ? (







                        <input







                          type="text"







                          value={editData.nameDraft}







                          onChange={(e) => {







                            setEditResourceRows((prev) => ({







                              ...prev,







                              [resource.id]: {







                                ...editData,







                                nameDraft: e.target.value,







                              },







                            }));







                          }}







                          className={styles.titleInput}







                          onKeyDown={(e) => {







                            if (e.key === "Enter") {







                              e.preventDefault();







                              handleSaveResourceName(resource.id);







                            } else if (e.key === "Escape") {







                              e.preventDefault();







                              handleCancelResourceNameEdit(resource.id);







                            }







                          }}







                          disabled={editData.saving}







                        />







                      ) : resource.id ? (







                        <Link







                          to={`/resources/${resource.id}`}







                          className="clickable"







                        >







                          {resource.resourcename || resource.name || "-"}







                        </Link>







                      ) : (







                        resource.resourcename || resource.name || "-"







                      )}







                    </td>







                    <td>







                      {(() => {







                        // Find provider assignment from assignments array







                        const providerAssignment = Array.isArray(







                          resource?.assignments







                        )







                          ? resource.assignments.find(







                              (a) => a.role?.toLowerCase() === "provider"







                            )







                          : null;















                        if (!providerAssignment) return "-";















                        const providerUserId = providerAssignment.targetUserId;















                        let viewer = null;







                        try {







                          viewer = JSON.parse(localStorage.getItem("user")) || null;







                        } catch (_) {}







                        const isAdmin =







                          String(viewer?.role || "").toLowerCase() === "admin";







                        const isSelf = (uid) =>







                          uid && viewer?.id && String(uid) === String(viewer.id);















                        const norm = (s) => String(s || "").toLowerCase();







                        const nst = norm(







                          providerAssignment?.masking || "public"







                        );















                        // Find provider user from allUsers







                        const providerUser = providerUserId







                          ? allUsers.find(







                              (u) => String(u.id) === String(providerUserId)







                            )







                          : null;















                        // Debug logging











                        const realName =







                          providerUser?.name ||







                          providerUser?.username ||







                          providerUser?.email ||







                          providerAssignment?.targetEmail ||







                          "-";







                        const canLink =







                          providerUserId && isUuid(providerUserId);







                        const href = canLink







                          ? `/users/${providerUserId}`







                          : null;















                        if (nst === "masked") {







                          if (isAdmin || isSelf(providerUserId)) {







                            // Show real name + icon + clickable link







                            const base = href ? (







                              <Link to={href}>{realName}</Link>







                            ) : (







                              <>{realName}</>







                            );







                            return (







                              <div className={styles.titleInline}>







                                {base}







                                <MaskedIcon







                                  className={`${styles.statusIcon} ${styles.statusMasked}`}







                                  title="masked"







                                />







                              </div>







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















                        if (nst === "pending") {







                          const isCreator =







                            activity?.creatorId &&







                            viewer?.id &&







                            String(activity.creatorId) === String(viewer.id);















                          if (isAdmin || isSelf(providerUserId) || isCreator) {







                            // Show name + icon for admin/self/creator







                            return (







                              <div className={styles.titleInline}>







                                {realName}







                                <PendingIcon







                                  className={`${styles.statusIcon} ${styles.statusPending}`}







                                  title="pending"







                                />







                              </div>







                            );







                          }







                          // For others, just show pending icon







                          return (







                            <PendingIcon







                              className={`${styles.statusIcon} ${styles.statusPending}`}







                              title="pending"







                            />







                          );







                        }















                        if (nst === "rejected") {







                          // Rejected: just icon







                          return (







                            <RejectedIcon







                              className={`${styles.statusIcon} ${







                                styles.statusRejected || ""







                              }`}







                              title="rejected"







                            />







                          );







                        }















                        // Default (public): show name + clickable link







                        const base = href ? (







                          <Link to={href}>{realName}</Link>







                        ) : (







                          <>{realName}</>







                        );







                        return <div className={styles.titleInline}>{base}</div>;







                      })()}







                    </td>







                    {viewerCanEditUsersList && (







                      <td>







                        <div className={styles.rowFlexGap4}>







                          {isEditing ? (







                            <>







                              <button







                                className={`${styles.iconBtn} ${styles.success}`}







                                onClick={() =>







                                  handleSaveResourceName(resource.id)







                                }







                                disabled={editData.saving}







                                title={t("save") || "Save"}







                                aria-label={t("save") || "Save"}







                              >







                                {editData.saving ? (







                                  "..."







                                ) : (







                                  <SaveIcon fontSize="small" />







                                )}







                              </button>







                              <button







                                className={`${styles.iconBtn} ${styles.muted}`}







                                onClick={() =>







                                  handleCancelResourceNameEdit(resource.id)







                                }







                                disabled={editData.saving}







                                title={t("cancel") || "Cancel"}







                                aria-label={t("cancel") || "Cancel"}







                              >







                                <CloseIcon fontSize="small" />







                              </button>







                            </>







                          ) : (







                            <>







                              <button







                                className={styles.iconBtn}







                                onClick={() =>







                                  handleResourceNameEdit(







                                    resource.id,







                                    resource.resourcename || resource.name







                                  )







                                }







                                title={t("edit") || "Edit"}







                                aria-label={t("edit") || "Edit"}







                              >







                                <EditIcon fontSize="small" />







                              </button>







                              <button







                                className={`${styles.iconBtn} ${styles.danger}`}







                                onClick={() => handleDeleteResource(resource.id)}







                                title={t("delete") || "Delete"}







                                aria-label={t("delete") || "Delete"}







                              >







                                <DeleteIcon







                                  fontSize="small"







                                  sx={{ color: "error.main" }}







                                />







                              </button>







                            </>







                          )}







                        </div>







                      </td>







                    )}







                  </tr>







                );







              })}















              {/* Add New resource Row */}







              {viewerCanEditUsersList && (







                <tr>







                  <td>{resourcesForActivity.length + 1}</td>







                  <td>







                    <div style={{ position: "relative" }}>







                      <input







                        ref={resourceNameInputRef}







                        type="text"







                        placeholder={t("resourcename") || "resource name"}







                        value={newResourceName}







                        onChange={(e) => setNewResourceName(e.target.value)}







                        onKeyDown={(e) => {







                          const suggestions = resourceNameSuggestions || [];







                          if (!resourceSuggestOpen || suggestions.length === 0) {







                            if (e.key === "Enter") {







                              e.preventDefault();







                              handleAddResourceInline();







                            }







                            return;







                          }







                          if (e.key === "ArrowDown") {







                            e.preventDefault();







                            setResourceSuggestIndex((i) =>







                              Math.min(i + 1, suggestions.length - 1)







                            );







                          } else if (e.key === "ArrowUp") {







                            e.preventDefault();







                            setResourceSuggestIndex((i) => Math.max(i - 1, -1));







                          } else if (e.key === "Enter") {







                            e.preventDefault();







                            if (resourceSuggestIndex >= 0) {







                              handleSelectResourceSuggestion(







                                suggestions[resourceSuggestIndex]







                              );







                            } else {







                              handleAddResourceInline();







                            }







                          } else if (e.key === "Escape") {







                            setResourceSuggestOpen(false);







                            setResourceSuggestIndex(-1);







                          }







                        }}







                        onBlur={() => {







                          setTimeout(() => setResourceSuggestOpen(false), 150);







                        }}







                        disabled={addingResource}







                      />







                      {resourceSuggestOpen &&







                        resourceNameSuggestions.length > 0 && (







                          <div className={styles.suggestionsDropdown}>







                            {resourceNameSuggestions.map((sug, idx) => {







                              const nm = sug.resourcename || sug.name || "";







                              return (







                                <div







                                  key={`${sug.id}-${idx}`}







                                  className={`${styles.suggestionItem} ${







                                    idx === resourceSuggestIndex







                                      ? "bg-blue-100"







                                      : ""







                                  }`}







                                  onMouseDown={(e) => {







                                    e.preventDefault();







                                    handleSelectResourceSuggestion(sug);







                                  }}







                                  style={







                                    idx === resourceSuggestIndex







                                      ? {







                                          background: "rgba(59, 130, 246, 0.1)",







                                        }







                                      : {}







                                  }







                                >







                                  {nm}







                                </div>







                              );







                            })}







                          </div>







                        )}







                    </div>







                  </td>







                  <td>







                    <div className={styles.flex1}>







                      <UserInput







                        inputName="no-autofill-activity-resource-provider-add"







                        placeholder={t("name") || "Name"}







                        preferNameOnly={true}







                        matchByNameOnly={true}







                        initialUsername={







                          (newResourceProviderSelectedUser &&







                            newResourceProviderSelectedUser.username) ||







                          newResourceProvider ||







                          ""







                        }







                        initialEmail={







                          (newResourceProviderSelectedUser &&







                            newResourceProviderSelectedUser.email) ||







                          ""







                        }







                        onValueChange={(val) => {







                          setNewResourceProvider(val || "");







                          setNewResourceProviderSelectedUser(null);







                        }}







                        onUserReady={(u) => {







                          if (u) {







                            setNewResourceProviderSelectedUser({







                              id: u.id,







                              email: u.email,







                              username: u.username,







                            });







                            const disp = (u && (u.name || u.username)) || "";







                            if (disp) setNewResourceProvider(disp);







                          }







                          // Don't set to null to avoid interfering with add button logic







                        }}







                      />







                      {(() => {







                        const st =







                          (selectedExistingResource &&







                            selectedExistingResource.providerMaskingState) ||







                          (function () {







                            const email = (







                              newResourceProviderSelectedUser?.email ||







                              newResourceProvider ||







                              ""







                            ).trim();







                            const uid =







                              newResourceProviderSelectedUser?.id || null;







                            if (!email) return null;







                            return computeAssignmentStatus(uid, email);







                          })();







                        if (st === "masked")







                          return (







                            <MaskedIcon







                              className={`${styles.statusIcon} ${styles.statusMasked}`}







                              title="masked"







                            />







                          );







                        if (st === "pending")







                          return (







                            <PendingIcon







                              className={`${styles.statusIcon} ${styles.statusPending}`}







                              title="pending"







                            />







                          );







                        if (st === "rejected")







                          return (







                            <RejectedIcon







                              className={`${styles.statusIcon} ${







                                styles.statusRejected || ""







                              }`}







                              title="rejected"







                            />







                          );







                        return null;







                      })()}







                    </div>







                  </td>







                  {viewerCanEditUsersList && (







                    <td>







                      <button







                        className={`${styles.smallPrimaryBtn} ${







                          addingResource ? styles.disabled : ""







                        }`}







                        onClick={handleAddResourceInline}







                        disabled={(() => {







                          const canLinkExisting = !!(







                            selectedExistingResource &&







                            selectedExistingResource.resourcename &&







                            newResourceName.trim().toLowerCase() ===







                              selectedExistingResource.resourcename.toLowerCase() &&







                            (







                              selectedExistingResource.providerEmail || ""







                            ).toLowerCase() ===







                              (







                                newResourceProviderSelectedUser?.email ||







                                newResourceProvider ||







                                ""







                              )







                                .trim()







                                .toLowerCase()







                          );







                          if (addingResource || !newResourceName) return true;







                          if (canLinkExisting) return false;







                          // Allow adding if provider name or selected user exists







                          return (







                            !newResourceProviderSelectedUser &&







                            !newResourceProvider







                          );







                        })()}







                        title="Add"







                        aria-label="Add resource row"







                      >







                        {addingResource ? "..." : "+"}







                      </button>







                    </td>







                  )}







                </tr>







              )}







            </tbody>







          </table>







        </div>















        {/* Documents Table (reusable component) */}







        <DocumentsTable







          title={t("documents") || "Documents"}







          documents={activity.documents || []}







          onDelete={(filePath) => handleDeleteActivityDocument(filePath)}







          onUpload={(files, title, inputRef) =>







            handleActivityDocsUpload(files, title, inputRef)







          }







          newDocTitle={newDocTitle}







          setNewDocTitle={setNewDocTitle}







          // Pass viewer context so Restricted visibility works as intended







          currentUser={(function(){







            try {







              const raw = localStorage.getItem("user");







              return raw ? JSON.parse(raw) : null;







            } catch(_) { return null; }







          })()}







          isAdmin={(function(){







            try {







              const raw = localStorage.getItem("user");







              const me = raw ? JSON.parse(raw) : null;







              return String(me?.role||"").toLowerCase() === "admin";







            } catch(_) { return false; }







          })()}







          isOwner={(function(){







            try {







              const meRaw = localStorage.getItem("user");







              const me = meRaw ? JSON.parse(meRaw) : null;







              const meId = String(me?.id||"");







              const meEmail = String(me?.email||"").toLowerCase();







              const proj = parentProject || {};







              const members = [







                ...(Array.isArray(proj.stakeholders) ? proj.stakeholders : []),







                ...(Array.isArray(proj.team) ? proj.team : []),







              ];







              return members.some(







                (s) => s && String(s.role||"").toLowerCase() === "project owner" &&







                  (String(s.userId||"") === meId || String(s.assignment?.targetEmail||"").toLowerCase() === meEmail)







              );







            } catch(_) { return false; }







          })()}







          projectViewers={(function(){







            const proj = parentProject || {};







            const viewArr = Array.isArray(proj?.acl?.view) ? proj.acl.view : [];







            return viewArr;







          })()}







          UserInputComponent={UserInput}







          classNames={{







            container: styles.miniTablesCard,







            table: styles.compactTable,







            deleteButton: `${styles.iconBtn} ${styles.danger}`,







            addButton: `${styles.iconBtn} ${styles.success}`,







          }}







          showAddRow={canModify()}







          showDelete={true}







        />















      </div>







      {/* Resize handle between left sidebar and main content */}







      {/* <div







        className={styles.resizeHandleLeft}







        onMouseDown={startResize}







        role="separator"







        aria-orientation="vertical"







        title="Drag to resize"







      /> */}







      {/* Main Content */}







      <div className={styles.mainContent}>







        {/* Header: breadcrumb row above, title row with prev/next aside */}







        <div







          className={`${styles.pageHeader} ${







            editingTitle ? styles.editMode : ""







          }`}







        >







          <div className={styles.breadcrumbRow}>







            <div className={styles.breadcrumbInline}>







              {!editingTitle && (parentProject || activity?.projectID || activity?.projectName) && (







                <>







                  <span>{t("project")}: </span>







                  {parentProject ? (







                    <Link to={`/projects/${parentProject.id}`}>







                      {parentProject.projectname || parentProject.id}







                    </Link>







                  ) : (







                    <span>{activity?.projectName || activity?.projectID}</span>







                  )}







                </>







              )}







              {editingTitle && (







                <div className={styles.inlineRow}>







                  <label







                    className={styles.plannedLabel}







                    style={{ marginRight: 8 }}







                  >







                    {t("project")}







                  </label>







                  <div







                    style={{ position: "relative", display: "inline-block" }}







                  >







                    <input







                      ref={projectInputRef}







                      type="text"







                      value={projectQuery}







                      onChange={(e) => {







                        setProjectQuery(e.target.value);







                        setProjectSuggestOpen(true);







                        setProjectSuggestIndex(0);







                      }}







                      onFocus={() => setProjectSuggestOpen(true)}







                      onBlur={() =>







                        setTimeout(() => setProjectSuggestOpen(false), 120)







                      }







                      onKeyDown={(e) => {







                        if (







                          !projectSuggestOpen &&







                          (e.key === "ArrowDown" || e.key === "ArrowUp")







                        ) {







                          setProjectSuggestOpen(true);







                          return;







                        }







                        if (e.key === "ArrowDown") {







                          e.preventDefault();







                          setProjectSuggestIndex((i) => {







                            const max = filteredProjects.length - 1;







                            return Math.min(max, i + 1);







                          });







                        } else if (e.key === "ArrowUp") {







                          e.preventDefault();







                          setProjectSuggestIndex((i) => Math.max(0, i - 1));







                        } else if (e.key === "Enter") {







                          e.preventDefault();







                          const pick =







                            filteredProjects[projectSuggestIndex] ||







                            filteredProjects[0];







                          if (pick) selectProject(pick);







                        } else if (e.key === "Escape") {







                          setProjectSuggestOpen(false);







                        }







                      }}







                      className={styles.projectSuggestInput}







                      placeholder={projectsLoading ? (t("loadingProject") || "Loading project...") : (t("searchProjects") || "Search projects...")}







                      dir={isRTL ? "rtl" : "ltr"}







                    />







                    {projectSuggestOpen && filteredProjects.length > 0 && (







                      <ul







                        style={{







                          position: "absolute",







                          zIndex: 20,







                          top: "100%",







                          left: 0,







                          right: 0,







                          maxHeight: 240,







                          overflowY: "auto",







                          background: "#2f3b45",







                          border: "1px solid #41505d",







                          borderRadius: 8,







                          padding: 6,







                          margin: 4,







                          listStyle: "none",







                        }}







                      >







                        {filteredProjects.map((p, idx) => (







                          <li







                            key={p.id}







                            onMouseDown={() => selectProject(p)}







                            style={{







                              padding: "6px 8px",







                              cursor: "pointer",







                              background:







                                idx === projectSuggestIndex







                                  ? "#394551"







                                  : "transparent",







                              borderRadius: 6,







                            }}







                          >







                            {p.projectname || p.id}







                          </li>







                        ))}







                      </ul>







                    )}







                  </div>







                  <button







                    type="button"







                    className={styles.smallPrimaryBtn}







                    style={{ marginLeft: 8 }}







                    onClick={() => selectProject(null)}







                    title={`${t("unassigned")} ${t("from")} ${t("project")}`}







                  >







                    {t("unassigned") || "Unassigned"}







                  </button>







                </div>







              )}















              {parentProject && (







                <span>







                  {t("milestone")}: {" "}







                  {milestoneContext.milestone?.name ||







                    milestoneContext.milestone?.title ||







                    t("unassigned") || "Unassigned"}







                </span>







              )}







            </div>







            {canModify() && !editingTitle && (







              <button







                type="button"







                className={styles.smallPrimaryBtn}







                onClick={beginEditTitle}







                title={`${t("edit")} ${t("activity")} ${t("title")}`}







              >







                {t("edit")}







              </button>







            )}







            {canModify() && editingTitle && (







              <div







                className={`${styles.smallPrimaryBtn} ${styles.editHeaderBadge}`}







              >







                <span>{t("editing")}</span>







              </div>







            )}







          </div>







          <div className={styles.labelRow}>







            <span className={styles.headerLabel}>{t("activity") || "Activity"}</span>







          </div>







          <div className={styles.titleRow}>







            <div className={styles.sideLinkLeft}>







              {milestoneContext.prev ? (







                <Link to={`/activitys/${milestoneContext.prev.id}`}>







                  ‹{" "}







                  {milestoneContext.prev.activityname ||







                    milestoneContext.prev.id}







                </Link>







              ) : (







                <span className={styles.dimmed}>{t("dash") || "-"}</span>







              )}







            </div>







            <h1 className={`${styles.pageTitle} ${styles.titleInline}`}>







              {!editingTitle && (







                <>







                  <span>{activity.activityname}</span>







                </>







              )}







              {editingTitle && (







                <input







                  autoFocus







                  value={tempTitle}







                  onChange={(e) => setTempTitle(e.target.value)}







                  onKeyDown={(e) => {







                    if (e.key === "Enter") saveTitle();







                    if (e.key === "Escape") cancelEditTitle();







                  }}







                  className={styles.titleInput}







                  placeholder={t("activityName") || "Activity name"}







                  dir={isRTL ? "rtl" : "ltr"}







                />







              )}







            </h1>







            {false && editingTitle && (







              <div className={styles.headerEditActions}></div>







            )}







            <div className={styles.sideLinkRight}>







              {milestoneContext.next ? (







                <Link to={`/activitys/${milestoneContext.next.id}`}>







                  {milestoneContext.next.activityname ||







                    milestoneContext.next.id}{" "}







                  ›







                </Link>







              ) : (







                <span className={styles.dimmed}>—</span>







              )}







            </div>







          </div>







          {/* Cover Image moved here to sit directly above the album */}







          <CoverImage







            /* If user staged a removal, hide current cover (show placeholder). */







            src={







              coverDraft







                ? coverDraft.mode === "upload"







                  ? coverDraft.previewUrl







                  : coverDraft.mode === "remove"







                  ? ""







                  : coverDraft.mode === "promote"







                  ? coverDraft.existingPath







                  : coverImagePath || ""







                : coverImagePath || ""







            }







            /* No separate previewSrc needed; we map draft directly to src */







            cacheBust={coverDraft ? false : true}







            baseUrl={getAPIBaseURL()}







            editable={canModify() && editingTitle}







            onUpload={editingTitle ? handleCoverUpload : undefined}







            placeholder={t("noCoverImage") || "No Cover Image"}







            ratio="16/9"







            fit="contain"







            overlayActions={







              canModify() && editingTitle && coverImagePath && !coverDraft ? (







                <button







                  type="button"







                  onClick={handleCoverRemove}







                  className={styles.coverDeleteBtn}







                >







                  {t("deleteCover") || "Delete Cover"}







                </button>







              ) : null







            }







          />







          {/* Image Album (reusable component) */}







          <ImageAlbum







            images={(() => {







              const persisted = (







                Array.isArray(activity?.images) && activity.images.length







                  ? activity.images







                  : activity?.imageAlbum || []







              ).slice();







              const filtered = persisted.filter(







                (p) => !removedImagesDraft.includes(p)







              );







              const drafts = addedImagesDraft







                .map((d) => d.previewUrl)







                .filter(Boolean);







              return [...filtered, ...drafts];







            })()}







            onDelete={editingTitle ? handleDeleteImage : undefined}







            onUpload={editingTitle ? stageAlbumFilesChange : undefined}







            maxVisible={5}







            baseUrl={getAPIBaseURL()}







            addTitle={editingTitle ? "افزودن تصویر" : undefined}







            canAdd={canModify() && editingTitle}







            showDelete={canModify() && editingTitle}







            onSetCover={







              canModify() && editingTitle







                ? (p) => stagePromoteExisting(p)







                : undefined







            }







            currentCover={







              coverDraft?.mode === "remove"







                ? null







                : coverDraft?.mode === "promote"







                ? coverDraft.existingPath







                : coverPreview || activity?.coverimage







            }







          />







          {/* Unsaved album indicator removed per request */}















          {/* Like and Comments Section */}







          <div className="activityInteractions">







            <LikeComments







              entityType="activity"







              entityId={id}







              initialLikes={activity?.likes}







              initialComments={activity?.comments}







              onUpdated={handleActivityUpdate}







              allowReplies={true}







              compactMode={true}







              inlineComments={true}







              showShare={true}







            />







          </div>







          {editingTitle && (







            <div className={styles.headerEditActions}>







              <button







                type="button"







                onClick={saveTitle}







                disabled={savingTitle || !tempTitle.trim()}







                className={`${styles.smallPrimaryBtn} ${styles.lineHeight1}`}







              >







                {savingTitle







                  ? t("savingEllipsis") || "Saving..."







                  : t("save") || "Save"}







              </button>







              <button







                type="button"







                onClick={cancelEditTitle}







                className={`${







                  styles.deleteDocButton || styles.smallPrimaryBtn







                } ${styles.lineHeight1}`}







              >







                {t("cancel") || "Cancel"}







              </button>







            </div>







          )}







        </div>







        {/* Schedule: Tasks + Activity Timeline */}







        <div className={styles.scheduleCard}>







          {/* <div */}















          <div className={styles.sectionHeader}>







            <div className={styles.scheduleHeaderLeft}>







              <h3 className={styles.scheduleTitle}>{t("schedule")}</h3>







              {/* Planned dates under the header row, left-aligned */}







              <div className={styles.plannedBlock}>







                {editingSchedule ? (







                  <div className={styles.plannedRow}>







                    <label className={styles.plannedLabel}>







                      {t("plannedStart")}







                      <DateInputL10n







                        value={plannedStart || ""}







                        onChange={(val) => setPlannedStart(val)}







                      />







                    </label>







                    <label className={styles.plannedLabel}>







                      {t("plannedFinish")}







                      <DateInputL10n







                        value={plannedFinish || ""}







                        onChange={(val) => setPlannedFinish(val)}







                      />







                    </label>







                    {plannedStart &&







                      plannedFinish &&







                      new Date(plannedStart) > new Date(plannedFinish) && (







                        <div className={styles.plannedError}>{t("plannedStartBeforeFinish")}</div>







                      )}







                  </div>







                ) : (







                  <div className={styles.plannedReadOnlyText}>







                    {(() => {







                      const ps = activity?.schedule?.plannedStartDate;







                      const pf = activity?.schedule?.plannedFinishDate;







                      if (ps || pf) {







                        return (







                          <span>







                            {ps ? toDisplayDate(ps, getLocale()) : null}







                            {ps && pf ? " — " : ""}







                            {pf ? toDisplayDate(pf, getLocale()) : null}







                          </span>







                        );







                      }







                      return (







                        <span className={styles.muted}>{t("noPlannedDatesSet")}</span>







                      );







                    })()}







                  </div>







                )}







              </div>







            </div>







            <div>







              {!editingSchedule && (







                <button







                  type="button"







                  className={styles.smallPrimaryBtn}







                  onClick={() => setEditingSchedule(true)}







                  disabled={!canModify()}







                >







                  {t("edit")}







                </button>







              )}







            </div>







          </div>







          {/* Planned dates moved into header, directly under Edit button */}







          {/* Tasks manager (collapsible) */}







          <div className={styles.sectionHeader}>







            <h4 className={styles.sectionSubTitle}>{t("tasks")}</h4>







            <button







              type="button"







              className={styles.collapseToggleBtn}







              onClick={() => setShowTasks((v) => !v)}







              aria-expanded={showTasks}







            >







              <span aria-hidden="true" className={styles.collapseIcon}>







                {showTasks ? "▾" : "▸"}







              </span>







              <span className={styles.srOnly}>







                {showTasks ? t("collapseTasks") : t("expandTasks")}







              </span>







            </button>







          </div>







          {showTasks && (







            <div className={`${styles.unifiedCard} ${styles.mb24}`}>







              <div className={styles.taskBlocks}>







                {getTasks().map((task, idx) => {







                  const draft = editTasks[task.id] || {};







                  return (







                    <div key={task.id} className={styles.taskBlock}>







                      <div className={styles.taskBlockHeader}>







                        <span className={styles.taskNumber}>{idx + 1}</span>







                        <input







                          type="text"







                          className={styles.taskNameInput}







                          value={draft.name ?? task.name ?? ""}







                          onChange={(e) =>







                            editingSchedule &&







                            handleChangeTaskField(task.id, "name", e.target.value)







                          }







                          placeholder={tFn("taskNamePlaceholder")}







                          disabled={!editingSchedule}







                        />







                      </div>







                      <div className={styles.taskFieldsRow}>







                        <div className={styles.taskField}>







                          <label>{t("start")}</label>







                          {editingSchedule ? (







                            <DateInputL10n







                              value={toInputDate(draft.startDate ?? task.startDate)}







                              onChange={(val) =>







                                handleChangeTaskField(task.id, "startDate", val)







                              }







                              showHint={false}







                            />







                          ) : (







                            <span>







                              {toDisplayDate(draft.startDate ?? task.startDate, getLocale())}







                            </span>







                          )}







                        </div>







                        <div className={styles.taskField}>







                          <label>{t("end")}</label>







                          {editingSchedule ? (







                            <DateInputL10n







                              value={toInputDate(draft.endDate ?? task.endDate)}







                              onChange={(val) =>







                                handleChangeTaskField(task.id, "endDate", val)







                              }







                              showHint={false}







                            />







                          ) : (







                            <span>







                              {toDisplayDate(draft.endDate ?? task.endDate, getLocale())}







                            </span>







                          )}







                        </div>







                        <div className={styles.taskField}>







                          <label>{t("status")}</label>







                          {editingSchedule ? (







                            <select







                              value={draft.status ?? task.status ?? "planned"}







                              onChange={(e) =>







                                handleChangeTaskField(task.id, "status", e.target.value)







                              }







                            >







                              <option value="planned">{tFn("status_planned")}</option>







                              <option value="in-progress">{tFn("status_in_progress")}</option>







                              <option value="done">{tFn("status_done")}</option>







                              <option value="blocked">{tFn("status_blocked")}</option>







                            </select>







                          ) : (







                            <span>{draft.status ?? task.status ?? "planned"}</span>







                          )}







                        </div>







                      </div>







                      <div className={styles.taskAssigneesBlock}>







                        <label>{t("assignees")}</label>







                        <div className={styles.assigneesCell}>







                          <div className={styles.assigneesRow}>







                            {(() => {







                              const effective = Array.isArray(draft.assigneesList)







                                ? draft.assigneesList







                                : Array.isArray(task.assignees)







                                ? task.assignees







                                : [];







                              return effective.map((a) => {







                                const u = (allUsers || []).find(







                                  (x) => x.id === a || x.username === a || x.email === a







                                );







                                const label = u ? (u.name || u.username || u.email || a) : a;







                                const avatarSrc = u?.avatarPath







                                  ? `/uploads/users/${u.id}/${u.avatarPath}`







                                  : null;







                                const initial = (label || "?").toString().trim().charAt(0).toUpperCase();







                                return (







                                  <span key={a} className={styles.assigneeChip} title={label}>







                                    {avatarSrc ? (







                                      <img src={avatarSrc} alt={label} className={styles.avatarImgSm} loading="lazy" />







                                    ) : (







                                      <span className={styles.avatarFallbackSm} aria-hidden="true">







                                        {initial}







                                      </span>







                                    )}







                                    {u ? (



                                      <Link to={`/users/${u.id}`} className={styles.assigneeLink}>{label}</Link>



                                    ) : (



                                      <span>{label}</span>



                                    )}







                                    {editingSchedule && (







                                      <button







                                        type="button"







                                        className={styles.chipRemoveBtn}







                                        aria-label={tFn("removeAssignee")}







                                        title={tFn("removeAssignee")}







                                        onClick={() => {







                                          setEditTasks((prev) => {







                                            const existing = prev[task.id] || {};







                                            const current = existing.assigneesList







                                              ? existing.assigneesList







                                              : Array.isArray(task.assignees)







                                              ? [...task.assignees]







                                              : [];







                                            const newList = current.filter((p) => p !== a);







                                            return { ...prev, [task.id]: { ...existing, assigneesList: newList } };







                                          });







                                        }}







                                      >







                                        ×







                                      </button>







                                    )}







                                  </span>







                                );







                              });







                            })()}







                          </div>







                          {editingSchedule && (







                            <>







                              {!showAssigneeInput[task.id] ? (







                                <button







                                  type="button"







                                  className={styles.smallAddBtn}







                                  onClick={() =>







                                    setShowAssigneeInput((prev) => ({ ...prev, [task.id]: true }))







                                  }







                                  title={tFn("addAssignee")}







                                >







                                  +







                                </button>







                              ) : (







                                <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>







                                  <UserInput







                                    inputName={`no-autofill-task-edit-${task.id || "row"}`}







                                    placeholder={tFn("name")}







                                    preferNameOnly={true}







                                    matchByNameOnly={true}







                                    showAllOnFocus={isMobile}







                                    autoFocus={isMobile}







                                    onUserReady={(u) => {







                                      if (!u) return;







                                      setEditTasks((prev) => {







                                        const existing = prev[task.id] || {};







                                        let list = existing.assigneesList







                                          ? existing.assigneesList







                                          : Array.isArray(task.assignees)







                                          ? [...task.assignees]







                                          : [];







                                        if (list.some((p) => p === u.id || p === u.username || p === u.email))







                                          return prev;







                                        const val = u.id || u.username || u.email;







                                        list = [...list, val].slice(0, 10);







                                        return { ...prev, [task.id]: { ...existing, assigneesList: list } };







                                      });







                                      setEditingSchedule(true);







                                      setShowAssigneeInput((prev) => ({ ...prev, [task.id]: false }));







                                    }}







                                  />







                                  <button







                                    type="button"







                                    className={styles.iconBtn}







                                    onClick={() => setShowAssigneeInput((prev) => ({ ...prev, [task.id]: false }))}







                                    title={tFn("cancel")}







                                    style={{ fontSize: "14px" }}







                                  >







                                    <CloseIcon fontSize="small" />







                                  </button>







                                </div>







                              )}







                            </>







                          )}







                        </div>







                      </div>







                      {editingSchedule && (







                        <div className={styles.taskActions}>







                          <button







                            type="button"







                            className={







                              task._isNew







                                ? styles.smallPurpleBtn







                                : deletedTaskIds.has(task.id)







                                ? styles.smallNeutralBtn







                                : styles.smallDangerBtn







                            }







                            onClick={() => toggleDeleteTask(task)}







                            disabled={savingTaskId === task.id}







                            title={







                              task._isNew







                                ? tFn("removeNewTaskDraft")







                                : deletedTaskIds.has(task.id)







                                ? tFn("undoDelete")







                                : tFn("markForDeletion")







                            }







                          >







                            <span className={deletedTaskIds.has(task.id) ? styles.lineThrough : undefined}>







                              {task._isNew ? tFn("remove") : deletedTaskIds.has(task.id) ? tFn("undo") : tFn("delete")}







                            </span>







                          </button>







                        </div>







                      )}







                    </div>







                  );







                })}







                {editingSchedule && (







                  <div className={styles.taskBlock}>







                    <div className={styles.taskBlockHeader}>







                      <span className={styles.taskNumber}>{getTasks().length + 1}</span>







                      <input







                        type="text"







                        className={styles.taskNameInput}







                        placeholder={tFn("taskNamePlaceholder")}







                        value={newTaskName}







                        onChange={(e) => setNewTaskName(e.target.value)}







                      />







                    </div>







                    <div className={styles.taskFieldsRow}>







                      <div className={styles.taskField}>







                        <label>{t("start")}</label>







                        <input type="date" value={newTaskStart} onChange={(e) => setNewTaskStart(e.target.value)} />







                      </div>







                      <div className={styles.taskField}>







                        <label>{t("end")}</label>







                        <input type="date" value={newTaskEnd} onChange={(e) => setNewTaskEnd(e.target.value)} />







                      </div>







                      <div className={styles.taskField}>







                        <label>{t("status")}</label>







                        <select value={newTaskStatus} onChange={(e) => setNewTaskStatus(e.target.value)}>







                          <option value="planned">{tFn("status_planned")}</option>







                          <option value="in-progress">{tFn("status_in_progress")}</option>







                          <option value="done">{tFn("status_done")}</option>







                          <option value="blocked">{tFn("status_blocked")}</option>







                        </select>







                      </div>







                    </div>







                    <div className={styles.taskAssigneesBlock}>







                      <label>{t("assignees")}</label>







                      <div className={styles.assigneesCell}>







                        <div className={styles.assigneesRow}>







                          {newTaskAssigneesList.map((a) => {







                            const u = (allUsers || []).find((x) => x.id === a || x.username === a || x.email === a);







                            const label = u ? (u.name || u.username || u.email || a) : a;







                            const avatarSrc = u?.avatarPath ? `/uploads/users/${u.id}/${u.avatarPath}` : null;







                            const initial = (label || "?").toString().trim().charAt(0).toUpperCase();







                            return (







                              <span key={a} className={styles.assigneeChip} title={label}>







                                {avatarSrc ? (







                                  <img src={avatarSrc} alt={label} className={styles.avatarImgSm} loading="lazy" />







                                ) : (







                                  <span className={styles.avatarFallbackSm} aria-hidden="true">







                                    {initial}







                                  </span>







                                )}







                                {u ? (



                                  <Link to={`/users/${u.id}`} className={styles.assigneeLink}>{label}</Link>



                                ) : (



                                  <span>{label}</span>



                                )}







                                {editingSchedule && (







                                  <button







                                    type="button"







                                    className={styles.chipRemoveBtn}







                                    title={tFn("remove")}







                                    onClick={() => {







                                      setNewTaskAssigneesList((prev) => prev.filter((x) => x !== a));







                                    }}







                                  >







                                    ×







                                  </button>







                                )}







                              </span>







                            );







                          })}







                        </div>







                        <>







                          {!showNewTaskAssigneeInput ? (







                            <button







                              type="button"







                              className={styles.smallAddBtn}







                              onClick={() => setShowNewTaskAssigneeInput(true)}







                              title={tFn("addAssignee")}







                            >







                              +







                            </button>







                          ) : (







                            <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>







                              <UserInput







                                inputName={`no-autofill-task-add`}







                                placeholder={tFn("name")}







                                preferNameOnly={true}







                                matchByNameOnly={true}







                                showAllOnFocus={isMobile}







                                autoFocus={isMobile}







                                onUserReady={(u) => {







                                  if (!u) return;







                                  setNewTaskAssigneesList((prev) => {







                                    if (prev.some((p) => p === u.id || p === u.username || p === u.email))







                                      return prev;







                                    const val = u.id || u.username || u.email;







                                    return [...prev, val].slice(0, 10);







                                  });







                                  setShowNewTaskAssigneeInput(false);







                                }}







                              />







                              <button







                                type="button"







                                className={styles.iconBtn}







                                onClick={() => setShowNewTaskAssigneeInput(false)}







                                title={tFn("cancel")}







                                style={{ fontSize: "14px" }}







                              >







                                <CloseIcon fontSize="small" />







                              </button>







                            </div>







                          )}







                        </>







                      </div>







                    </div>







                    <div className={styles.taskActions}>







                      <button







                        type="button"







                        className={styles.tinyPrimaryBtn}







                        onClick={handleAddTask}







                        disabled={addingTask || !newTaskName.trim()}







                        title={tFn("addTask")}







                        aria-label={tFn("addTask")}







                      >







                        {addingTask ? "..." : "+"}







                      </button>







                    </div>







                  </div>







                )}







              </div>







            </div>







          )}







          {/* Activity Timeline section with toggle */}







          <div







            className={`${styles.sectionHeader} ${styles.mt8} ${styles.mb8}`}







          >







            <h4 className={styles.sectionSubTitle}>{t("activityTimeline")}</h4>







            <button







              type="button"







              className={styles.collapseToggleBtn}







              onClick={() => setShowActivityTimeline((v) => !v)}







              aria-expanded={showActivityTimeline}







            >







              <span aria-hidden="true" className={styles.collapseIcon}>







                {showActivityTimeline ? "▾" : "▸"}







              </span>







              <span className={styles.srOnly}>







                {showActivityTimeline







                  ? t("collapseActivityTimeline")







                  : t("expandActivityTimeline")}







              </span>







            </button>







          </div>







          {showActivityTimeline &&







            (renderActivityTimeline() || (







              <div className={styles.emptyState}>{t("timelineEmptyPrompt")}</div>







            ))}







          {/* Inline dirty action bar removed â€“ controls relocated bottom-left */}







          <div







            className={[







              styles.scheduleBottomActions,







              styles.scheduleBottomActionsFar, // 24px offset (4x previous 6px spacing)







              editingSchedule







                ? styles.scheduleBottomActionsVisible







                : styles.scheduleBottomActionsHidden,







            ].join(" ")}







            aria-hidden={!editingSchedule}







          >







            <button







              type="button"







              className={styles.smallPrimaryBtn}







              onClick={async () => {



                console.log("[Schedule Save Button Debug] Clicked");



                console.log("[Schedule Save Button Debug] unsavedChanges:", unsavedChanges);



                console.log("[Schedule Save Button Debug] savingPlanned:", savingPlanned);



                console.log("[Schedule Save Button Debug] savingTaskId:", savingTaskId);







                if (savingPlanned || savingTaskId === "bulk") {



                  return;



                }







                setScheduleSaveError("");



                setTaskSaveError("");







                const taskDirty = hasTaskDrafts();



                const plannedDirty = isPlannedDirty();







                console.log("[Schedule Save Button Debug] taskDirty:", taskDirty);



                console.log("[Schedule Save Button Debug] plannedDirty:", plannedDirty);







                // If no changes, just close edit mode.



                // But make this decision based on direct calculation, not just unsavedChanges.



                if (!taskDirty && !plannedDirty) {



                  setEditingSchedule(false);



                  return;



                }







                let allOk = true;







                if (taskDirty) {



                  const taskOk = await saveAllEditedTasks();







                  if (!taskOk) {



                    allOk = false;



                  }



                }







                if (plannedDirty) {



                  const scheduleOk = await savePlannedDates();







                  if (!scheduleOk) {



                    allOk = false;



                  }



                }







                if (allOk) {



                  console.log("[Schedule Save Button Debug] All saves successful");



                  setEditingSchedule(false);



                } else {



                  console.warn("[Schedule Save Button Debug] Some saves failed");







                  // Very important:



                  // If there was an error, don't close edit mode



                  // so user doesn't lose drafts and can retry.



                  setEditingSchedule(true);



                }



              }}







              disabled={savingPlanned || savingTaskId === "bulk"}







              title={







                savingPlanned







                  ? t("savingEllipsis")







                  : !unsavedChanges







                  ? t("noChangesToSave")







                  : t("saveChanges")







              }







              aria-disabled={savingPlanned}







            >







              {savingPlanned || savingTaskId === "bulk"



                ? t("saving") || "Saving..."



                : t("save") || "Save"}







            </button>







            {saveStatusMsg ? (







              <span className={styles.muted} style={{ marginLeft: 8 }}>







                {saveStatusMsg}







              </span>







            ) : null}







            {taskSaveError && (



              <div style={{ color: "crimson", marginTop: 8 }}>



                {taskSaveError}



              </div>



            )}







            {scheduleSaveError && (



              <div style={{ color: "crimson", marginTop: 8 }}>



                {scheduleSaveError}



              </div>



            )}







            <button







              type="button"







              className={styles.smallDangerBtn}







              onClick={() => {







                // revert planned dates and discard task drafts







                handleCancelPlanned();







                setEditTasks({});







                setShowAssigneeInput({});







                setEditingSchedule(false);







              }}







              disabled={!editingSchedule}







            >







              {t("cancel")}







            </button>







          </div>







        </div>







        {/* Ù„ÛŒØ³Øª Ù…ØªØ±ÛŒØ§Ù„â€ŒÙ‡Ø§ÛŒ Ù…Ø±ØªØ¨Ø· */}







        {/* Popup removed; handled inside ImageAlbum component */}















        {/* Additional Description / Technical Specifications Section */}







        <div className={styles.miniTablesCard} style={{ marginTop: 12 }}>







          <div className={styles.sectionHeader}>







            <h3 className={styles.sectionTitle}>{t("additionalDescription")}</h3>







            {canModify() && !editingExtras && (







              <button







                type="button"







                className={styles.smallPrimaryBtn}







                onClick={startEditExtras}







                title={t("edit") || "Edit"}







              >







                {t("edit") || "Edit"}







              </button>







            )}







            {canModify() && editingExtras && (







              <div className={`${styles.smallPrimaryBtn} ${styles.editHeaderBadge}`}>







                <span>{t("editing") || "Editing"}</span>







              </div>







            )}







          </div>















          {/* Additional Description body */}







          {editingExtras ? (







            <div className={styles.section}>







              <textarea







                className={styles.entityTextarea}







                value={extrasDraft.extraDescription}







                onChange={(e) =>







                  setExtrasDraft((d) => ({ ...d, extraDescription: e.target.value }))







                }







                rows={4}







              />







            </div>







          ) : (







            <div className={styles.section}>







              <p style={{ whiteSpace: "pre-wrap" }}>







                {(() => {







                  const lc = getLocale();







                  const primary = lc === "fa" ? activity?.extraDescriptionFa : activity?.extraDescriptionEn;







                  const fallback = lc === "fa" ? activity?.extraDescriptionEn : activity?.extraDescriptionFa;







                  return primary || fallback || "-";







                })()}







              </p>







            </div>







          )}















          <h3 className={styles.sectionTitle} style={{ marginTop: 12 }}>







            {t("technicalSpecifications")}







          </h3>







          {editingExtras ? (







            <div className={styles.section}>







              <textarea







                className={styles.entityTextarea}







                value={extrasDraft.technicalSpecs}







                onChange={(e) =>







                  setExtrasDraft((d) => ({ ...d, technicalSpecs: e.target.value }))







                }







                rows={4}







              />







            </div>







          ) : (







            <div className={styles.section}>







              <p style={{ whiteSpace: "pre-wrap" }}>







                {(() => {







                  const lc = getLocale();







                  const primary = lc === "fa" ? activity?.technicalSpecsFa : activity?.technicalSpecsEn;







                  const fallback = lc === "fa" ? activity?.technicalSpecsEn : activity?.technicalSpecsFa;







                  return primary || fallback || "-";







                })()}







              </p>







            </div>







          )}















          {canModify() && editingExtras && (







            <div className={styles.headerEditActions}>







              <button







                type="button"







                onClick={saveExtras}







                className={`${styles.smallPrimaryBtn} ${styles.lineHeight1}`}







                disabled={savingExtras}







                title={t("save") || "Save"}







              >







                {savingExtras ? "..." : t("save") || "Save"}







              </button>







              <button







                type="button"







                onClick={cancelEditExtras}







                className={`${styles.smallPrimaryBtn} ${styles.lineHeight1} ${styles.cancelBtn}`}







                title={t("cancel") || "Cancel"}







              >







                {t("cancel") || "Cancel"}







              </button>







            </div>







          )}







        </div>







      </div>















      {/* Right Sidebar - AI Assistant */}







      <div className={styles.sidebarRight}>







        <AIAssistant







          activity={activity}







          resources={resourcesForActivity}







        />







      </div>















      {/* Create User Dialog */}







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







}















export default ActivityDetails;







// End of ActivityDetails



