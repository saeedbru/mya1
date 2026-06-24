import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import UserInput from "../users/userInput.js";
import CreateUserDialog from "../../components/common/CreateUserDialog.jsx";
import { useParams, Link } from "react-router-dom";
import AIAssistant from "../../components/ai/AIAssistant.jsx";
import styles from "./resourceDetails.module.css";
import LikeComments from "../../components/interactions/LikeComments.jsx";
import { subscribe, SYNC_KEYS } from "../../utils/syncBus.js";
import {
  PendingIcon,
  MaskedIcon,
  RejectedIcon,
  PrivateIcon,
} from "../../components/icons/StatusIcons.jsx";
import DocumentsTable from "../../components/documents/DocumentsTable.jsx";
import ImageAlbum from "../../components/media/ImageAlbum.jsx";
import CoverImage from "../../components/media/CoverImage.jsx";
import { normAssignStatus } from "../../utils/roles.js";
import { t, getLocale } from "../../i18n/index.js";
import { setTitle } from "../../utils/title.js";
import ExtrasSection from "../../components/common/ExtrasSection.jsx";
import {
  uploadEntityImages,
  deleteEntityImage,
  removeCover,
  promoteCoverFromExisting,
  uploadCover,
} from "../../utils/mediaService.js";
import { getAPIBaseURL } from "../../utils/config.js";

function ResourceDetails({ pi, ai }) {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [resource, setResource] = useState(null);
  const API_BASE = getAPIBaseURL();

  const [, setProject] = useState(null);
  const [, setProjectLoading] = useState(true);
  const [relatedProjects, setRelatedProjects] = useState([]);

  const [activities, setActivities] = useState([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);
  const [viewer] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user")) || null;
    } catch (_) {
      return null;
    }
  });

  // Map of userId -> user object for all assigned users
  const [assignedUsers, setAssignedUsers] = useState({});

  // All users for UserInput component
  const [allUsers, setAllUsers] = useState([]);

  // Inline edit state for User List (provider/etc.)
  const [editingUserRoles, setEditingUserRoles] = useState({}); // role => { emailDraft, selectedUser, targetRole, saving }

  // Inline add user state
  const [addUserDraft, setAddUserDraft] = useState({
    role: "",
    email: "",
    selectedUser: null,
  });
  const [addRowResetKey, setAddRowResetKey] = useState(0);

  // CreateUserDialog state
  const [showNewUserDialog, setShowNewUserDialog] = useState(false);
  const [newUserUsername, setNewUserUsername] = useState("");
  const [newUserRole, setNewUserRole] = useState("");

  const [, setSelectedFiles] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [newDocTitle, setNewDocTitle] = useState("");

  const [, setDocumentsLoading] = useState(false);

  // Album states
  const [, setAlbumImages] = useState([]);
  const [, setAlbumLoading] = useState(false);

  // Cover states
  const [coverDraft, setCoverDraft] = useState({});

  // Album staging states
  const [addedImagesDraft, setAddedImagesDraft] = useState([]);
  const [removedImagesDraft, setRemovedImagesDraft] = useState([]);
  const originalAlbumRef = useRef(null);
  const addedObjectUrlsRef = useRef([]);

  // Edit mode states
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState({});
  const [editingTitle, setEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState("");
  const [, setSavingTitle] = useState(false);
  const [coverRenderTick, setCoverRenderTick] = useState(0);
  const originalCoverRef = useRef(null);

  // Header Edit permission: admin, creator/provider, ACL edit, or assigned provider
  const viewerCanEditResource = useMemo(() => {
    const hasToken = !!localStorage.getItem("token");
    if (!hasToken || !resource) return false;
    let viewerLocal = null;
    try { viewerLocal = JSON.parse(localStorage.getItem("user")) || null; } catch (_) {}
    const viewerId = viewerLocal?.id != null ? String(viewerLocal.id) : null;
    const viewerEmailLc = (viewerLocal?.email || "").toLowerCase();
    const isAdmin = String(viewerLocal?.role || "").toLowerCase() === "admin";
    const isCreator = viewerId && String(resource?.creatorId || "") === viewerId;
    const providerLike =
      (resource.providerId && viewerId && String(resource.providerId) === viewerId) ||
      (resource.providerEmail && viewerEmailLc && String(resource.providerEmail).toLowerCase() === viewerEmailLc);
    const aclEdit = Array.isArray(resource?.acl?.edit) ? resource.acl.edit : [];
    const tokens = [viewerId, viewerEmailLc, (viewerLocal?.username || "").toLowerCase()].filter(Boolean).map(String);
    const inAcl = aclEdit.map((x) => String(x).toLowerCase()).some((v) => tokens.includes(v));
    const assignments = Array.isArray(resource?.assignments) ? resource.assignments : [];
    const isProviderAssignee = assignments.some((a) => {
      const rk = String(a?.role || "").toLowerCase();
      const uid = a?.targetUserId != null ? String(a.targetUserId) : null;
      return rk === "provider" && !!viewerId && uid === viewerId;
    });
    return isAdmin || isCreator || providerLike || inAcl || isProviderAssignee;
  }, [resource]);

  // ===== Fetch Helper =====
  const apiFetch = useCallback((url, options = {}) => {
    const headers = { ...options.headers };
    const token = localStorage.getItem("token");
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return fetch(url, { ...options, headers });
  }, []);

  // Initialize draft when entering edit mode
  useEffect(() => {
    if (isEditing && resource) {
      if (originalAlbumRef.current === null) {
        originalAlbumRef.current = Array.isArray(resource.images)
          ? [...resource.images]
          : [];
      }
    }
  }, [isEditing, resource]);

  // Set dynamic page title: A1 – Resource – <resourcename>
  useEffect(() => {
    const name = resource?.resourcename || resource?.name || (resource ? t("untitledResource") : "");
    setTitle(t("resource") || "Resource", name);
  }, [resource?.resourcename, resource?.name]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      addedObjectUrlsRef.current.forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch (_) {}
      });
      addedObjectUrlsRef.current = [];
    };
  }, []);

  // ===== Resource Update Handler =====
  const handleResourceUpdate = useCallback((updatedResource) => {
    setResource((prev) => {
      // Only update if there are actual changes to prevent unnecessary re-renders
      if (!prev || !updatedResource) return updatedResource;

      // Compare key fields to see if update is needed
      const hasChanges =
        prev.likes !== updatedResource.likes ||
        prev.comments?.length !== updatedResource.comments?.length ||
        JSON.stringify(prev.likedBy) !== JSON.stringify(updatedResource.likedBy);

      if (!hasChanges) return prev;

      return { ...prev, ...updatedResource };
    });
  }, []);

  // ===== Add User Handler =====
  // ===== User List Management Functions (assignments-based) =====
  const beginEditUserRole = (role) => {
    if (!resource || !Array.isArray(resource.assignments)) return;

    const assignment = resource.assignments.find(
      (a) => String(a.role || "").toLowerCase() === role.toLowerCase()
    );
    // Allow starting edit even if assignment is missing (placeholder row)
    const targetUserId = assignment?.targetUserId || null;
    let selectedUser = null;

    if (targetUserId && allUsers && allUsers.length) {
      const userList = Array.isArray(allUsers)
        ? allUsers
        : Object.values(allUsers).filter(Boolean);
      selectedUser = userList.find((u) => u.id === targetUserId) || {
        id: targetUserId,
      };
    }

    // Use lowercase role as key to match the roleKey used in JSX
    const roleKey = role.toLowerCase();
    setEditingUserRoles((prev) => ({
      ...prev,
      [roleKey]: {
        selectedUser: selectedUser,
        targetRole: role,
        emailDraft: "",
        saving: false,
      },
    }));
  };

  const cancelEditUserRole = (role) => {
    setEditingUserRoles((prev) => {
      const next = { ...prev };
      delete next[role];
      return next;
    });
  };

  const saveUserRole = async (role) => {
    // role might be the actual role name (e.g., "Provider"), but state is keyed by lowercase
    const roleKey = role.toLowerCase();
    const st = editingUserRoles[roleKey];
    if (!st) return;

    const targetRole = (st.targetRole || role).trim();
    if (!targetRole) {
      alert("Please enter a role.");
      return;
    }

    // Resolve target user robustly: selected user → typed match → existing assignment fallback
    const typed = String(st.emailDraft || "").trim();
    const typedLc = typed.toLowerCase();
    const selectedId = st.selectedUser?.id || null;
    const currentAss = Array.isArray(resource?.assignments)
      ? resource.assignments.find(
          (a) => String(a.role || "").toLowerCase() === roleKey
        )
      : null;
    const fallbackId = currentAss?.targetUserId || null;
    const matched = (!selectedId && typed)
      ? (allUsers || []).find((u) => {
          const nm = String(u.name || "").trim().toLowerCase();
          const un = String(u.username || "").trim().toLowerCase();
          const em = String(u.email || "").trim().toLowerCase();
          return nm === typedLc || un === typedLc || em === typedLc;
        })
      : null;
    const finalUserId = selectedId || matched?.id || fallbackId || null;

    try {
      setEditingUserRoles((prev) => ({
        ...prev,
        [roleKey]: { ...prev[roleKey], saving: true },
      }));

      // Optimistically exit edit mode immediately
      cancelEditUserRole(roleKey);

      // If role is being changed to a different role, remove the old role assignment to avoid duplicates
      const originalRoleLc = String(role || "").toLowerCase();
      const targetRoleLc = String(targetRole || "").toLowerCase();
      const protectedRoles = ["provider"]; // prevent deletion for protected roles
      if (targetRoleLc !== originalRoleLc && !protectedRoles.includes(originalRoleLc)) {
        try {
          const delRes = await apiFetch(
            `${API_BASE}/resources/${resource.id}/assignments`,
            {
              method: "DELETE",
              body: JSON.stringify({ role }),
            }
          );
          // If deletion fails, continue with PUT upsert; backend will still add the new role
        } catch (_) {}
      }

      // Prepare PUT body; backend supports reusing existing target if omitted
      const body = {
        role: targetRole,
        status: "pending",
      };
      if (finalUserId) body.targetUserId = finalUserId;
      else if (typed && typed.includes("@")) body.targetEmail = typed;

      const res = await apiFetch(
        `${API_BASE}/resources/${resource.id}/assignments`,
        {
          method: "PUT",
          body: JSON.stringify(body),
        }
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || "Failed to save user role");
        // Best-effort refetch to restore accurate state after failure
        try {
          const resourceResp = await apiFetch(`${API_BASE}/resources/${resource.id}`);
          if (resourceResp.ok) {
            const resourceData = await resourceResp.json();
            setResource(resourceData);
          }
        } catch (_) {}
        return;
      }

      // Best-effort refetch for canonical data after success
      try {
        const resourceResp = await apiFetch(`${API_BASE}/resources/${resource.id}`);
        if (resourceResp.ok) {
          const resourceData = await resourceResp.json();
          setResource(resourceData);
        }
      } catch (_) {}
    } catch (err) {
      console.error("Failed to save user role", err);
      alert("Failed to save user role");
    } finally {
      setEditingUserRoles((prev) => {
        if (!prev || !prev[roleKey]) return prev;
        return {
          ...prev,
          [roleKey]: { ...prev[roleKey], saving: false },
        };
      });
    }
  };

  const unassignUserRole = async (role) => {
    // Prevent deleting provider role (similar to owner in tools)
    const roleKey = role.toLowerCase();
    if (roleKey === "provider") {
      alert(
        "Cannot delete provider role. You can only change the assigned user."
      );
      return;
    }

    try {
      setEditingUserRoles((prev) => ({
        ...prev,
        [roleKey]: { ...(prev[roleKey] || {}), saving: true },
      }));

      const res = await apiFetch(
        `${API_BASE}/resources/${resource.id}/assignments`,
        {
          method: "DELETE",
          body: JSON.stringify({ role: role }),
        }
      );

      if (res.ok) {
        // Refetch resource to get updated assignments
        const resourceResp = await apiFetch(
          `${API_BASE}/resources/${resource.id}`
        );
        if (resourceResp.ok) {
          const resourceData = await resourceResp.json();
          setResource(resourceData);
          cancelEditUserRole(roleKey);
        }
      } else {
        const errData = await res.json();
        alert(errData.error || "Failed to unassign role");
      }
    } catch (e) {
      console.error("unassignUserRole failed", e);
      alert("Failed to unassign role");
    } finally {
      setEditingUserRoles((prev) => {
        if (!prev || !prev[roleKey]) return prev;
        return {
          ...prev,
          [roleKey]: { ...prev[roleKey], saving: false },
        };
      });
    }
  };

  // ===== Resource Documents Handlers =====
  const handleDocumentUpload = useCallback(
    async (files, titles) => {
      if (!resource?.id || !files?.length) return;

      try {
        setDocumentsLoading(true);
        const formData = new FormData();
        files.forEach((file, index) => {
          formData.append("files", file);
          if (titles?.[index]) formData.append("titles", titles[index]);
        });
        formData.append("resourceId", resource.id);

        const res = await apiFetch(`/resources/${resource.id}/documents`, {
          method: "POST",
          body: formData,
        });

        if (res.ok) {
          const data = await res.json();
          if (data.resource) {
            setResource(data.resource);
          } else {
            setResource((prev) => ({
              ...prev,
              documents: data.documents || prev.documents,
            }));
          }
          setSelectedFiles([]);
          setDocuments(data.documents || []);
        }
      } catch (error) {
        console.error("Document upload error:", error);
      } finally {
        setDocumentsLoading(false);
      }
    },
    [resource?.id, apiFetch]
  );

  const handleDeleteResourceDocument = useCallback(
    async (docPath) => {
      if (!resource?.id || !docPath) return;

      try {
        setDocumentsLoading(true);
        // Extract filename from path or use full path as docId
        const docId = docPath.includes("/")
          ? docPath.split("/").pop()
          : docPath;
        const res = await apiFetch(
          `/resources/${resource.id}/documents/${encodeURIComponent(docId)}`,
          {
            method: "DELETE",
          }
        );

        if (res.ok) {
          const data = await res.json();
          if (data.resource) {
            setResource(data.resource);
          }
          setDocuments(data.documents || []);
        }
      } catch (error) {
        console.error("Delete document error:", error);
      } finally {
        setDocumentsLoading(false);
      }
    },
    [resource?.id, apiFetch]
  );

  const handleResourceDocsUpload = useCallback(
    async (files, title, inputRef) => {
      // Convert files to array if it's not already
      const filesArray = Array.isArray(files) ? files : Array.from(files || []);
      if (!filesArray.length) return;

      const titles = filesArray.map(() => title || newDocTitle || "");
      await handleDocumentUpload(filesArray, titles);
      setNewDocTitle("");

      // Clear the input
      if (inputRef && inputRef.current) {
        inputRef.current.value = "";
      }
    },
    [handleDocumentUpload, newDocTitle]
  );

  // ===== Load Resource Data =====
  useEffect(() => {
    if (!id) return;

    const loadResource = async () => {
      try {
        setLoading(true);
        const res = await apiFetch(`${API_BASE}/resources/${id}`);
        if (res.ok) {
          const data = await res.json();
          console.log(
            "[ResourceDetails] Loaded resource from backend:",
            JSON.stringify(data.assignments, null, 2)
          );
          setResource(data);
        } else {
          setResource(null);
        }
      } catch (error) {
        console.error("Error loading resource:", error);
        setResource(null);
      } finally {
        setLoading(false);
      }
    };

    loadResource();
  }, [id, apiFetch, API_BASE]);

  // Load all users for UserInput component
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
  }, [apiFetch]);

  // Populate assignedUsers map from resource.assignments
  useEffect(() => {
    if (
      !resource ||
      !Array.isArray(resource.assignments) ||
      allUsers.length === 0
    )
      return;
    const map = {};
    resource.assignments.forEach((a) => {
      const uid = a.targetUserId;
      if (!uid) return;
      const u = allUsers.find((user) => String(user.id) === String(uid));
      if (u) {
        // Only store user info, not assignment (assignment comes from resource.assignments)
        map[uid] = { ...u };
      }
    });
    setAssignedUsers(map);
  }, [resource, allUsers]);

  // Cross-page sync: when assignment status/masking changes in inbox, update resource assignments
  useEffect(() => {
    const unsubscribe = subscribe(SYNC_KEYS.ASSIGNMENT_CHANGED, (payload) => {
      try {
        if (!payload) return;
        const resourceId = String(resource?.id || id || "");
        if (payload.collection !== "resources") return;
        if (String(payload.entityId) !== resourceId) return;

        const newMasking = payload.masking;
        const targetUserId = payload.targetUserId;
        const role = payload.role;

        // Update assignments array masking state
        // Match by both role AND targetUserId for precise matching
        setResource((prev) => {
          if (!prev?.assignments || !Array.isArray(prev.assignments))
            return prev;

          const updatedAssignments = prev.assignments.map((assignment) => {
            const roleMatch = role
              ? String(assignment.role || "").toLowerCase() ===
                String(role || "").toLowerCase()
              : true;
            const userMatch = targetUserId
              ? String(assignment.targetUserId) === String(targetUserId)
              : true;

            if (roleMatch && userMatch) {
              return {
                ...assignment,
                masking: newMasking,
              };
            }
            return assignment;
          });

          return { ...prev, assignments: updatedAssignments };
        });
      } catch (_) {}
    });
    return unsubscribe;
  }, [resource?.id, id]);

  // ===== Load Related Data =====
  useEffect(() => {
    if (!resource) return;

    const loadRelatedData = async () => {
      try {
        // Resource users are now loaded directly with the resource
        // No need for separate provider loading

        // Load project if exists
        if (resource.project?.id || resource.projectId || resource.projectID) {
          setProjectLoading(true);
          const projectId =
            resource.project?.id || resource.projectId || resource.projectID;
          const projectRes = await apiFetch(
            `${API_BASE}/projects/${projectId}`
          );
          if (projectRes.ok) {
            const projectData = await projectRes.json();
            setProject(projectData);
            // Set this project in relatedProjects as well
            setRelatedProjects([projectData]);
          } else {
            setRelatedProjects([]);
          }
          setProjectLoading(false);
        } else {
          setRelatedProjects([]);
        }

        // Load specific activity for this resource
        setActivitiesLoading(true);
        if (resource.ActivityID || resource.activityId || resource.activityID) {
          const activityId =
            resource.ActivityID || resource.activityId || resource.activityID;
          try {
            const activityRes = await apiFetch(
              `${API_BASE}/activitys/${activityId}`
            );
            if (activityRes.ok) {
              const activityData = await activityRes.json();
              setActivities([activityData]); // Only one activity

              // Load project for this activity to get title
              const activityProjectId =
                activityData.projectID ||
                activityData.projectId ||
                activityData.projectid;
              if (activityProjectId) {
                try {
                  const projRes = await apiFetch(
                    `${API_BASE}/projects/${activityProjectId}`
                  );
                  if (projRes.ok) {
                    const projData = await projRes.json();
                    // Add to relatedProjects if not already there
                    setRelatedProjects((prev) => {
                      const exists = prev.some(
                        (p) => String(p.id) === String(projData.id)
                      );
                      return exists ? prev : [...prev, projData];
                    });
                  }
                } catch (e) {
                  console.error("Error loading activity project:", e);
                }
              }
            } else {
              setActivities([]);
            }
          } catch (error) {
            console.error("Error loading activity:", error);
            setActivities([]);
          }
        } else {
          setActivities([]);
        }
        setActivitiesLoading(false);

        // Load resource album
        if (resource.id) {
          setAlbumLoading(true);
          const albumRes = await apiFetch(
            `${API_BASE}/resources/${resource.id}/album`
          );
          if (albumRes.ok) {
            const albumData = await albumRes.json();
            setAlbumImages(Array.isArray(albumData) ? albumData : []);
          }
          setAlbumLoading(false);
        }
      } catch (error) {
        console.error("Error loading related data:", error);
      }
    };

    loadRelatedData();
  }, [resource, apiFetch, API_BASE]);

  // ===== Album Handlers =====
  const handleAlbumUpload = useCallback(
    async (e) => {
      if (!isEditing) return;
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      if (originalAlbumRef.current === null) {
        originalAlbumRef.current = Array.isArray(resource?.images)
          ? [...resource.images]
          : [];
      }
      const drafts = files.map((f) => {
        const previewUrl = URL.createObjectURL(f);
        addedObjectUrlsRef.current.push(previewUrl);
        return { file: f, previewUrl };
      });
      setAddedImagesDraft((prev) => [...prev, ...drafts]);
    },
    [isEditing, resource?.images]
  );

  // ===== Cover Handlers =====

  // ===== Edit Mode Handlers (Tools Style) =====
  const startEdit = () => {
    if (originalCoverRef.current === null) {
      originalCoverRef.current =
        resource?.coverImage || resource?.coverimage || null;
    }
    setDraft({
      resourcename: resource?.resourcename || resource?.name || "",
      extraDescriptionEn: resource?.extraDescriptionEn || "",
      extraDescriptionFa: resource?.extraDescriptionFa || "",
      technicalSpecsEn: resource?.technicalSpecsEn || "",
      technicalSpecsFa: resource?.technicalSpecsFa || "",
    });
    setTempTitle(resource?.resourcename || resource?.name || "");
    setEditingTitle(true);
    setIsEditing(true);
  };

  const cancelEdit = () => {
    // Revert cover staging
    if (coverDraft?.mode === "upload" && coverDraft.previewUrl) {
      try {
        URL.revokeObjectURL(coverDraft.previewUrl);
      } catch (_) {}
    }
    setCoverDraft({});
    setCoverRenderTick((t) => t + 1);

    // Clean up album drafts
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
    setRemovedImagesDraft([]);

    // Reset title
    setTempTitle(resource?.resourcename || resource?.name || "");
    setEditingTitle(false);

    setIsEditing(false);
    originalCoverRef.current = null;
  };

  const saveEdit = async () => {
    try {
      setSavingTitle(true);

      // Handle cover draft if exists
      await commitCoverDraft();

      // Commit album staging (upload added then delete removed)
      if (
        (addedImagesDraft.length || removedImagesDraft.length) &&
        resource?.id
      ) {
        // Upload new images
        if (addedImagesDraft.length) {
          const files = addedImagesDraft.map((a) => a.file).filter(Boolean);
          if (files.length) {
            try {
              const { ok, data } = await uploadEntityImages({
                entity: "resource",
                entityId: resource.id,
                files,
              });
              if (ok) {
                if (data?.resource) {
                  setResource(data.resource);
                } else if (Array.isArray(data?.filePaths)) {
                  setResource((prev) =>
                    prev
                      ? {
                          ...prev,
                          images: [...(prev.images || []), ...data.filePaths],
                        }
                      : prev
                  );
                }
              }
            } catch (e) {
              console.error("upload staged resource images failed", e);
            }
            // Revoke previews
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
                entity: "resource",
                entityId: resource.id,
                imageUrl: img,
              });
            } catch (e) {
              console.error("delete staged resource image failed", e);
            }
          }
          setRemovedImagesDraft([]);
        }
        originalAlbumRef.current = null;
      }

      // Save title if changed
      if (
        editingTitle &&
        tempTitle.trim() !== (resource?.resourcename || resource?.name || "")
      ) {
        await saveTitle();
      }

      // Reload resource data and album
      if (resource?.id) {
        const response = await apiFetch(`${API_BASE}/resources/${resource.id}`);
        if (response.ok) {
          const data = await response.json();
          setResource(data);
        }

        // Reload album data to show updated images
        const albumRes = await apiFetch(
          `${API_BASE}/resources/${resource.id}/album`
        );
        if (albumRes.ok) {
          const albumData = await albumRes.json();
          setAlbumImages(Array.isArray(albumData) ? albumData : []);
        }
      }

      setEditingTitle(false);
      setIsEditing(false);
      originalCoverRef.current = null;
    } catch (error) {
      console.error("Save edit error:", error);
      alert("Failed to save changes");
    } finally {
      setSavingTitle(false);
    }
  };

  // Save extras independently (called from ExtrasSection self-edit)
  const saveResourceExtras = async (partial) => {
    if (!resource?.id) return;
    const token = localStorage.getItem("token");
    const res = await apiFetch(`${API_BASE}/resources/${resource.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(partial || {}),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(txt || "Failed to save extras");
    }
    const data = await res.json();
    if (data?.resource) setResource(data.resource);
    else if (data && typeof data === "object") setResource((prev) => ({ ...(prev || {}), ...(data.resource || data) }));
  };

  const saveTitle = async () => {
    if (!resource?.id) return;

    const newTitle = tempTitle.trim();
    if (!newTitle) return;

    try {
      const response = await apiFetch(`${API_BASE}/resources/${resource.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          resourcename: newTitle,
          extraDescriptionEn: draft?.extraDescriptionEn || resource?.extraDescriptionEn || "",
          extraDescriptionFa: draft?.extraDescriptionFa || resource?.extraDescriptionFa || "",
          technicalSpecsEn: draft?.technicalSpecsEn || resource?.technicalSpecsEn || "",
          technicalSpecsFa: draft?.technicalSpecsFa || resource?.technicalSpecsFa || "",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update resource title");
      }

      const data = await response.json();
      setResource(data);
    } catch (error) {
      console.error("Save title error:", error);
      throw error;
    }
  };

  const commitCoverDraft = async () => {
    if (!coverDraft || !resource?.id) return;

    try {
      if (coverDraft.mode === "remove") {
        if (
          resource.coverImage ||
          resource.coverimage ||
          originalCoverRef.current
        ) {
          await removeCover({ entity: "resource", entityId: resource.id });
          setResource((p) =>
            p ? { ...p, coverImage: undefined, coverimage: undefined } : p
          );
        }
      } else if (coverDraft.mode === "upload" && coverDraft.file) {
        const result = await uploadCover({
          file: coverDraft.file,
          entity: "resource",
          entityId: resource.id,
        });
        if (result?.coverPath) {
          setResource((p) => (p ? { ...p, coverImage: result.coverPath } : p));
        }
      } else if (coverDraft.mode === "promote" && coverDraft.existingPath) {
        const result = await promoteCoverFromExisting({
          entity: "resource",
          entityId: resource.id,
          imagePath: coverDraft.existingPath,
        });
        if (result?.coverPath) {
          setResource((p) => (p ? { ...p, coverImage: result.coverPath } : p));
        }
      }
      setCoverDraft({});
    } catch (error) {
      console.error("Cover commit error:", error);
    }
  };

  const handleCoverUploadDraft = (event) => {
    const files = event?.target?.files;
    if (!files || files.length === 0) {
      console.error("No files selected");
      return;
    }

    const file = files[0];
    if (!file || !(file instanceof File)) {
      console.error("Invalid file object:", file);
      return;
    }

    if (originalCoverRef.current === null) {
      originalCoverRef.current =
        resource?.coverImage || resource?.coverimage || null;
    }

    // Cleanup previous preview URL
    if (coverDraft?.mode === "upload" && coverDraft.previewUrl) {
      try {
        URL.revokeObjectURL(coverDraft.previewUrl);
      } catch (_) {}
    }

    try {
      const previewUrl = URL.createObjectURL(file);
      setCoverDraft({ mode: "upload", file, previewUrl });
      setCoverRenderTick((t) => t + 1);
    } catch (error) {
      console.error("Failed to create object URL:", error);
      alert("Failed to process the selected file. Please try again.");
    }
  };

  // ===== User Creation Handler =====
  const handleUserCreated = async (createdUser) => {
    setShowNewUserDialog(false);

    // Refresh allUsers list
    try {
      const resp = await apiFetch("/public/users");
      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data)) setAllUsers(data);
      }
    } catch (e) {
      console.error("Failed to refresh users", e);
    }

    // Set the created user as selected and proceed with adding assignment
    if (createdUser) {
      setAddUserDraft((prev) => ({
        ...prev,
        selectedUser: {
          id: createdUser.id,
          email: createdUser.email,
          username: createdUser.username || createdUser.name,
        },
        email: createdUser.username || createdUser.name || createdUser.email,
      }));

      // Auto-add the user with the specified role
      const role = newUserRole?.trim();
      if (role && resource?.id) {
        try {
          const res = await apiFetch(
            `${API_BASE}/resources/${resource.id}/assignments`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                role,
                targetUserId: createdUser.id,
                status: "pending",
              }),
            }
          );
          if (res.ok) {
            const resourceResp = await apiFetch(
              `${API_BASE}/resources/${resource.id}`
            );
            if (resourceResp.ok) {
              const resourceData = await resourceResp.json();
              setResource(resourceData);

              // Update assignedUsers map immediately so user appears in table
              setAssignedUsers((prev) => ({
                ...prev,
                [createdUser.id]: {
                  id: createdUser.id,
                  email: createdUser.email,
                  username: createdUser.username || createdUser.name,
                  name: createdUser.name || createdUser.username,
                },
              }));

              setAddUserDraft({ role: "", email: "", selectedUser: null });
            }
          }
        } catch (err) {
          console.error("Failed to add newly created user", err);
        }
      }
    }
  };

  // ===== Permissions =====
  const viewerCanEditUsers =
    viewer?.role === "admin" ||
    String(resource?.creatorId || "") === String(viewer?.id || "");

  // ===== Render =====
  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>در حال بارگذاری سرویس...</div>
      </div>
    );
  }

  if (!resource) {
    return (
      <div className={styles.pageLayout}>
        <div className={styles.mainColumn}>
          <div className={styles.error}>{t("resourceNotFound")}</div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.pageLayout}>
      <div className={styles.sidebarLeft}>
        {/* User List Sidebar */}
        <div className={styles.userListCard}>
          <h3>{t("userList")}</h3>

          <table className={styles.userListTable}>
            <thead>
              <tr>
                <th>{t("user")}</th>
                <th>{t("role")}</th>
                {viewerCanEditUsers && (
                  <th className={styles.actionsCol}>Actions</th>
                )}
              </tr>
            </thead>
            <tbody>
              {(() => {
                if (!resource || !Array.isArray(resource.assignments)) {
                  return (
                    <tr>
                      <td
                        colSpan={viewerCanEditUsers ? "3" : "2"}
                        className={styles.emptyUserList}
                      >
                        {loading ? t("loading") : t("noUsers")}
                      </td>
                    </tr>
                  );
                }

                // Build user list from assignments (excluding creator) and ensure provider row first
                const userRows = (resource.assignments || [])
                  .filter((assignment) => String(assignment.role || "").toLowerCase() !== "creator")
                  .map((assignment) => {
                    const role = assignment.role || "";
                    const roleKey = role.toLowerCase();
                    const uid = assignment.targetUserId;
                    const userInfo = assignedUsers[uid] || {
                      id: uid,
                      name: null,
                      username: "-",
                    };
                    return { ...userInfo, role, roleKey, assignment };
                  })
                  // Deduplicate by roleKey so we show a single row per role
                  .reduce((acc, u) => {
                    const exists = acc.some((it) => it.roleKey === u.roleKey);
                    if (!exists) acc.push(u);
                    return acc;
                  }, [])
                  // Ensure provider is the first row
                  .sort((a, b) => {
                    const aIsProvider = a.roleKey === "provider";
                    const bIsProvider = b.roleKey === "provider";
                    if (aIsProvider && !bIsProvider) return -1;
                    if (!aIsProvider && bIsProvider) return 1;
                    return 0;
                  });

                // Inject placeholder provider row if missing
                const hasProvider = userRows.some((it) => it.roleKey === "provider");
                if (!hasProvider) {
                  userRows.unshift({
                    id: null,
                    name: null,
                    username: null,
                    role: "provider",
                    roleKey: "provider",
                    assignment: { masking: "public" },
                  });
                }

                return userRows.map((u) => (
                  <tr key={u.roleKey + (u.id || "none")}>
                    <td>
                      {(() => {
                        const roleKeyInline = u.roleKey;
                        const stInline = editingUserRoles[roleKeyInline];
                        if (stInline) {
                          return (
                            <div className={styles.fullWidthContainer}>
                              <UserInput
                                inputName={`no-autofill-resource-${roleKeyInline}`}
                                placeholder={t("name")}
                                preferNameOnly={true}
                                matchByNameOnly={true}
                                initialUsername={(() => {
                                  const nm = String(u.name || "").trim();
                                  const un = String(u.username || "").trim();
                                  return nm || un || "";
                                })()}
                                initialEmail={stInline.emailDraft || ""}
                                onValueChange={(val) =>
                                  setEditingUserRoles((prev) => ({
                                    ...prev,
                                    [roleKeyInline]: {
                                      ...prev[roleKeyInline],
                                      emailDraft: val || "",
                                      selectedUser: val
                                        ? (prev?.[roleKeyInline]?.selectedUser || null)
                                        : null,
                                    },
                                  }))
                                }
                                onUserReady={(usr) =>
                                  setEditingUserRoles((prev) => ({
                                    ...prev,
                                    [roleKeyInline]: {
                                      ...prev[roleKeyInline],
                                      selectedUser: usr
                                        ? {
                                            id: usr.id,
                                            email: usr.email,
                                            username: usr.username,
                                          }
                                        : null,
                                      emailDraft: (() => {
                                        if (usr) {
                                          const nm = String(usr.name || "").trim();
                                          const un = String(usr.username || "").trim();
                                          return nm || un || "";
                                        }
                                        return (
                                          prev?.[roleKeyInline]?.emailDraft ||
                                          ""
                                        );
                                      })(),
                                    },
                                  }))
                                }
                              />
                            </div>
                          );
                        }

                        // Visibility rules based on masking status
                        const isAdmin =
                          String(viewer?.role || "").toLowerCase() === "admin";
                        const isSelf = (uid) =>
                          String(uid || "") === String(viewer?.id || "");
                        const isCreator =
                          String(resource?.creatorId || "") ===
                          String(viewer?.id || "");

                        const maskingState =
                          u.assignment?.masking || u.assignment?.status;
                        const norm = (s) => String(s || "").toLowerCase();
                        const nst = norm(maskingState || "public");

                        console.log(
                          `[ResourceDetails] Rendering role=${u.role}, u.assignment.masking=${u.assignment?.masking}, u.assignment.status=${u.assignment?.status}, nst=${nst}`
                        );

                        const realName = (() => {
                          const nm = String(u.name || "").trim();
                          const un = String(u.username || "").trim();
                          return nm || un || "-";
                        })();

                        if (nst === "masked") {
                          if (isAdmin || isSelf(u.id)) {
                            return (
                              <span className={styles.cursorDefault}>
                                {realName}
                                <MaskedIcon
                                  className={`${styles.statusIcon} ${styles.statusMasked}`}
                                  title="masked"
                                />
                              </span>
                            );
                          }
                          return (
                            <span className={styles.cursorDefault}>
                              <MaskedIcon
                                className={`${styles.statusIcon} ${styles.statusMasked}`}
                                title="masked"
                              />
                            </span>
                          );
                        }
                        if (nst === "private") {
                          // Check if any role with edit access exists
                          const assignments = Array.isArray(resource?.assignments) ? resource.assignments : [];
                          const hasEditRole = assignments.some(a => 
                            String(a.role || "").toLowerCase() === "provider" &&
                            String(a.masking || a.status || "").toLowerCase() !== "rejected" &&
                            String(a.masking || a.status || "").toLowerCase() !== "pending"
                          );
                          
                          // Show name for admin, self, or creator (if no edit role)
                          if (isAdmin || isSelf(u.id) || (!hasEditRole && isCreator)) {
                            return (
                              <span className={styles.cursorDefault}>
                                {realName}
                                <PrivateIcon
                                  className={`${styles.statusIcon} ${styles.statusPrivate}`}
                                  title="private"
                                />
                              </span>
                            );
                          }
                          return (
                            <span className={styles.cursorDefault}>
                              <PrivateIcon
                                className={`${styles.statusIcon} ${styles.statusPrivate}`}
                                title="private"
                              />
                            </span>
                          );
                        }

                        const label = realName;
                        const href =
                          u.id && nst !== "pending" && nst !== "rejected"
                            ? `/users/${u.id}`
                            : null;

                        if (nst === "pending") {
                          if (isAdmin || isSelf(u.id) || isCreator) {
                            const baseLabel =
                              (typeof label === "string"
                                ? label
                                    .replace(/\s*\(pending\)\s*$/i, "")
                                    .trim()
                                : label) || "-";
                            return (
                              <span className={styles.cursorDefault}>
                                {baseLabel}
                                <PendingIcon
                                  className={`${styles.statusIcon} ${styles.statusPending}`}
                                  title="pending"
                                />
                              </span>
                            );
                          }
                          return (
                            <span className={styles.cursorDefault}>
                              <PendingIcon
                                className={`${styles.statusIcon} ${styles.statusPending}`}
                                title="pending"
                              />
                            </span>
                          );
                        }
                        if (nst === "rejected") {
                          const baseLabel =
                            (typeof label === "string"
                              ? label.replace(/\s*\(Rejected\)\s*$/i, "").trim()
                              : label) || "-";
                          return (
                            <span className={styles.cursorDefault}>
                              {baseLabel}
                              <RejectedIcon
                                className={`${styles.statusIcon} ${styles.statusRejected}`}
                                title="rejected"
                              />
                            </span>
                          );
                        }
                        return href ? (
                          <Link to={href} className={styles.userLink}>
                            {label}
                          </Link>
                        ) : (
                          <span className={styles.cursorDefault}>
                            {label || "-"}
                          </span>
                        );
                      })()}
                    </td>
                    <td>
                      {(() => {
                        const roleKeyInline = u.roleKey;
                        const stInline = editingUserRoles[roleKeyInline];
                        if (stInline) {
                          const current = stInline.targetRole || roleKeyInline;
                          const isProviderRole = roleKeyInline === "provider";
                          const displayValue = isProviderRole ? (t(current) || current) : current;
                          return (
                            <input
                              type="text"
                              value={displayValue}
                              onChange={(e) =>
                                setEditingUserRoles((prev) => ({
                                  ...prev,
                                  [roleKeyInline]: {
                                    ...prev[roleKeyInline],
                                    targetRole: e.target.value,
                                  },
                                }))
                              }
                              disabled={isProviderRole}
                              className={`${styles.roleInput} ${
                                isProviderRole ? styles.roleInputDisabled : ""
                              }`}
                              placeholder={t("enterRole") || "Enter role"}
                            />
                          );
                        }

                        // Apply same visibility rules
                        const isAdmin =
                          String(viewer?.role || "").toLowerCase() === "admin";
                        const isSelf = (uid) =>
                          String(uid || "") === String(viewer?.id || "");
                        const isCreator =
                          String(resource?.creatorId || "") ===
                          String(viewer?.id || "");

                        const maskingState =
                          u.assignment?.masking || u.assignment?.status;
                        const norm = (s) => String(s || "").toLowerCase();
                        const nst = norm(maskingState || "public");

                        const roleLabel = t(u.role) || u.role;
                        if (nst === "masked") {
                          if (isAdmin || isSelf(u.id)) {
                            return roleLabel;
                          }
                          return "-";
                        }

                        if (nst === "private") {
                          // Check if any role with edit access exists
                          const assignments = Array.isArray(resource?.assignments) ? resource.assignments : [];
                          const hasEditRole = assignments.some(a => 
                            String(a.role || "").toLowerCase() === "provider" &&
                            String(a.masking || a.status || "").toLowerCase() !== "rejected" &&
                            String(a.masking || a.status || "").toLowerCase() !== "pending"
                          );
                          
                          if (isAdmin || isSelf(u.id) || (!hasEditRole && isCreator)) {
                            return roleLabel;
                          }
                          return "-";
                        }

                        if (nst === "pending" || nst === "rejected") {
                          if (isAdmin || isSelf(u.id) || isCreator) {
                            return roleLabel;
                          }
                          return "-";
                        }

                        return roleLabel;
                      })()}
                    </td>
                    {viewerCanEditUsers && (
                      <td className={styles.actionsCol}>
                        {(() => {
                          const roleKey = u.roleKey;
                          const actualRole = u.role;
                          const st = editingUserRoles[roleKey];
                          if (st) {
                            return (
                              <div className={styles.actionButtonGroup}>
                                <button
                                  type="button"
                                  onClick={() => saveUserRole(actualRole)}
                                  title="Save"
                                  aria-label="Save user role"
                                  disabled={!!st.saving}
                                  className={`${styles.iconBtn} ${styles.success}`}
                                >
                                  ✓
                                </button>
                                <button
                                  type="button"
                                  onClick={() => cancelEditUserRole(roleKey)}
                                  title="Cancel"
                                  aria-label="Cancel editing user role"
                                  disabled={!!st.saving}
                                  className={`${styles.iconBtn} ${styles.muted}`}
                                >
                                  ✕
                                </button>
                              </div>
                            );
                          }
                          return (
                            <div className={styles.actionButtonGroup}>
                              <button
                                type="button"
                                onClick={() => beginEditUserRole(actualRole)}
                                title="Edit"
                                aria-label={`Edit ${actualRole}`}
                                className={styles.iconBtn}
                              >
                                ✎
                              </button>
                              {roleKey !== "provider" && (
                                <button
                                  type="button"
                                  onClick={() => unassignUserRole(actualRole)}
                                  title={`Remove ${actualRole}`}
                                  aria-label={`Remove ${actualRole}`}
                                  className={`${styles.iconBtn} ${styles.danger}`}
                                >
                                  🗑
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                    )}
                  </tr>
                ));
              })()}

              {/* Inline add row */}
              {viewerCanEditUsers && (
                <tr>
                  <td className={styles.userCell}>
                    <UserInput
                      key={addRowResetKey}
                      inputName="add-resource-user-inline"
                      placeholder={t("name")}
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
                  </td>
                  <td>
                    <input
                      type="text"
                      value={addUserDraft.role}
                      onChange={(e) =>
                        setAddUserDraft((prev) => ({
                          ...prev,
                          role: e.target.value,
                        }))
                      }
                            className={styles.roleInput}
                            placeholder={t("enterRole") || "Enter role"}
                    />
                  </td>
                  <td className={styles.actionsCol}>
                    <button
                      type="button"
                      onClick={async () => {
                        const role = addUserDraft.role?.trim();
                        if (!role) {
                          alert("Please enter a role");
                          return;
                        }

                        const usr = addUserDraft.selectedUser;
                        const emailInput = (addUserDraft.email || "")
                          .toString()
                          .trim();

                        // If no user selected and no email input
                        if (!usr && !emailInput) {
                          alert("Please enter a user name or email");
                          return;
                        }

                        // If user already selected, proceed
                        if (usr) {
                          try {
                            const res = await apiFetch(
                              `${API_BASE}/resources/${resource.id}/assignments`,
                              {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  role,
                                  targetUserId: usr.id,
                                  status: "pending",
                                }),
                              }
                            );
                            if (res.ok) {
                              const resourceResp = await apiFetch(
                                `${API_BASE}/resources/${resource.id}`
                              );
                              if (resourceResp.ok) {
                                const resourceData = await resourceResp.json();
                                setResource(resourceData);
                                // Update assignedUsers map immediately
                                setAssignedUsers((prev) => ({
                                  ...prev,
                                  [usr.id]: {
                                    id: usr.id,
                                    email: usr.email,
                                    username: usr.username,
                                    name: usr.name || usr.username,
                                  },
                                }));
                                setAddUserDraft({
                                  role: "",
                                  email: "",
                                  selectedUser: null,
                                });
                                setAddRowResetKey((k) => k + 1);
                              }
                            } else {
                              const errData = await res.json();
                              alert(errData.error || "Failed to add user");
                            }
                          } catch (err) {
                            console.error("Failed to add user", err);
                            alert("Failed to add user");
                          }
                          return;
                        }

                        // No user selected - check if it's email or username
                        if (emailInput.includes("@")) {
                          // It's an email - try to find user or add with email
                          const matched = allUsers.find(
                            (u) =>
                              String(u.email || "").toLowerCase() ===
                              emailInput.toLowerCase()
                          );
                          if (matched) {
                            // User found by email, add them
                            try {
                              const res = await apiFetch(
                                `${API_BASE}/resources/${resource.id}/assignments`,
                                {
                                  method: "PUT",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({
                                    role,
                                    targetUserId: matched.id,
                                    status: "pending",
                                  }),
                                }
                              );
                              if (res.ok) {
                                const resourceResp = await apiFetch(
                                  `${API_BASE}/resources/${resource.id}`
                                );
                                if (resourceResp.ok) {
                                  const resourceData = await resourceResp.json();
                                  setResource(resourceData);
                                  // Update assignedUsers map immediately
                                  setAssignedUsers((prev) => ({
                                    ...prev,
                                    [matched.id]: {
                                      id: matched.id,
                                      email: matched.email,
                                      username: matched.username,
                                      name: matched.name || matched.username,
                                    },
                                  }));
                                  setAddUserDraft({
                                    role: "",
                                    email: "",
                                    selectedUser: null,
                                  });
                                  setAddRowResetKey((k) => k + 1);
                                }
                              }
                            } catch (err) {
                              console.error("Failed to add user", err);
                              alert("Failed to add user");
                            }
                          } else {
                            alert(
                              "User with this email not found. Please create the user first."
                            );
                          }
                        } else {
                          // It's a username - check if exists
                          const matched = allUsers.find(
                            (u) =>
                              String(u.username || "")
                                .trim()
                                .toLowerCase() === emailInput.toLowerCase()
                          );
                          if (matched) {
                            // User exists, add them
                            try {
                              const res = await apiFetch(
                                `${API_BASE}/resources/${resource.id}/assignments`,
                                {
                                  method: "PUT",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({
                                    role,
                                    targetUserId: matched.id,
                                    status: "pending",
                                  }),
                                }
                              );
                              if (res.ok) {
                                const resourceResp = await apiFetch(
                                  `${API_BASE}/resources/${resource.id}`
                                );
                                if (resourceResp.ok) {
                                  const resourceData = await resourceResp.json();
                                  setResource(resourceData);
                                  // Update assignedUsers map immediately
                                  setAssignedUsers((prev) => ({
                                    ...prev,
                                    [matched.id]: {
                                      id: matched.id,
                                      email: matched.email,
                                      username: matched.username,
                                      name: matched.name || matched.username,
                                    },
                                  }));
                                  setAddUserDraft({
                                    role: "",
                                    email: "",
                                    selectedUser: null,
                                  });
                                }
                              }
                            } catch (err) {
                              console.error("Failed to add user", err);
                              alert("Failed to add user");
                            }
                          } else {
                            // User NOT found - open dialog to create new user
                            console.log(
                              "User not found, opening dialog for:",
                              emailInput
                            );
                            setNewUserUsername(emailInput);
                            setNewUserRole(role);
                            setShowNewUserDialog(true);
                          }
                        }
                      }}
                      disabled={
                        !addUserDraft.selectedUser || !addUserDraft.role
                      }
                      title="Add User"
                      aria-label="Add user to resource"
                      className={`${styles.iconBtn} ${styles.success}`}
                    >
                      +
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Documents Table */}
        <div className={styles.userListCard}>
          <DocumentsTable
            title={t("documents")}
            documents={resource?.documents || documents}
            onDelete={handleDeleteResourceDocument}
            onUpload={handleResourceDocsUpload}
            newDocTitle={newDocTitle}
            setNewDocTitle={setNewDocTitle}
            classNames={{
              container: styles.sidebarCard,
              table: styles.userListTable,
              deleteButton: `${styles.iconBtn} ${styles.danger}`,
              addButton: `${styles.iconBtn} ${styles.success}`,
            }}
          />
        </div>
      </div>

      <div className={styles.mainColumn}>
        {/* Main content wrapper (header + cover + album + interactions + details) */}
        <div>
          {/* Resource Header */}
          <div
            className={`${styles.pageHeader} ${
              isEditing ? styles.editMode : ""
            }`}
          >
            <div className={styles.breadcrumbRow}>
              <div className={styles.breadcrumbInline}>
                <span>Resource</span>
              </div>
              {/* Edit Button positioned like tool page */}
              {!isEditing && viewerCanEditResource && (
                <button
                  type="button"
                  className={styles.smallPrimaryBtn}
                  onClick={startEdit}
                  title="Edit Resource"
                >
                  Edit
                </button>
              )}
              {isEditing && (
                <div
                  className={`${styles.smallPrimaryBtn} ${styles.editHeaderBadge}`}
                >
                  <span>Editing</span>
                </div>
              )}
            </div>

            <div className={styles.titleRow}>
              <h1 className={`${styles.pageTitle} ${styles.titleInline}`}>
                {isEditing ? (
                  <input
                    type="text"
                    value={draft.resourcename || ""}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, resourcename: e.target.value }))
                    }
                    className={styles.titleInput}
                    placeholder="Resource name"
                  />
                ) : (
                  <span>
                    {resource.resourcename || resource.name || "Untitled Resource"}
                  </span>
                )}
              </h1>
            </div>

            {/* Cover Image */}
            <CoverImage
              key={`resource-cover-${coverRenderTick}`}
              src={
                coverDraft
                  ? coverDraft.mode === "upload"
                    ? coverDraft.previewUrl
                    : coverDraft.mode === "remove"
                    ? ""
                    : coverDraft.mode === "promote"
                    ? coverDraft.existingPath
                    : resource.coverImage || resource.coverimage || ""
                  : resource.coverImage || resource.coverimage || ""
              }
              editable={isEditing}
              onUpload={isEditing ? handleCoverUploadDraft : undefined}
              placeholder="کاور ندارد"
              overlayActions={
                isEditing &&
                (resource.coverImage || resource.coverimage) &&
                !coverDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!resource) return;
                      if (
                        !resource.coverImage &&
                        !resource.coverimage &&
                        !coverDraft
                      )
                        return;
                      if (originalCoverRef.current === null) {
                        originalCoverRef.current =
                          resource.coverImage || resource.coverimage || null;
                      }
                      if (
                        coverDraft?.mode === "upload" &&
                        coverDraft.previewUrl
                      ) {
                        try {
                          URL.revokeObjectURL(coverDraft.previewUrl);
                        } catch (_) {}
                      }
                      setCoverDraft({ mode: "remove" });
                      setCoverRenderTick((t) => t + 1);
                    }}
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
                    حذف کاور
                  </button>
                )
              }
            />

            {/* Image Album */}
            <ImageAlbum
              images={(() => {
                const base = Array.isArray(resource?.images)
                  ? resource.images
                  : [];
                const filtered = base.filter(
                  (img) => !removedImagesDraft.includes(img)
                );
                return [
                  ...filtered,
                  ...addedImagesDraft.map((a) => a.previewUrl),
                ];
              })()}
              onDelete={
                isEditing
                  ? (img) => {
                      if (!img) return;
                      // If draft image
                      const draftIdx = addedImagesDraft.findIndex(
                        (d) => d.previewUrl === img
                      );
                      if (draftIdx >= 0) {
                        const d = addedImagesDraft[draftIdx];
                        if (d.previewUrl) {
                          try {
                            URL.revokeObjectURL(d.previewUrl);
                          } catch (_) {}
                        }
                        setAddedImagesDraft((prev) =>
                          prev.filter((_, i) => i !== draftIdx)
                        );
                        return;
                      }
                      if (!removedImagesDraft.includes(img))
                        setRemovedImagesDraft((prev) => [...prev, img]);
                    }
                  : undefined
              }
              onUpload={isEditing ? handleAlbumUpload : undefined}
              canAdd={isEditing}
              showDelete={isEditing}
              onSetCover={
                isEditing
                  ? (img) => {
                      if (!img) return;
                      if (img.startsWith("blob:")) return;
                      if (originalCoverRef.current === null) {
                        originalCoverRef.current =
                          resource?.coverImage || resource?.coverimage || null;
                      }
                      if (
                        coverDraft?.mode === "upload" &&
                        coverDraft.previewUrl
                      ) {
                        try {
                          URL.revokeObjectURL(coverDraft.previewUrl);
                        } catch (_) {}
                      }
                      setCoverDraft({ mode: "promote", existingPath: img });
                      setResource((p) =>
                        p ? { ...p, coverImage: img, coverimage: img } : p
                      );
                      setCoverRenderTick((t) => t + 1);
                    }
                  : undefined
              }
              currentCover={
                coverDraft
                  ? coverDraft.mode === "upload"
                    ? coverDraft.previewUrl
                    : coverDraft.mode === "remove"
                    ? null
                    : coverDraft.mode === "promote"
                    ? coverDraft.existingPath
                    : resource.coverImage || resource.coverimage
                  : resource.coverImage || resource.coverimage
              }
            />

            {/* Like and Comments Section */}
            <div className="resourceInteractions">
              <LikeComments
                entityType="resource"
                entityId={resource.id}
                initialLikes={resource.likes}
                initialComments={resource.comments}
                onUpdated={handleResourceUpdate}
                allowReplies={true}
                compactMode={true}
                inlineComments={true}
                showShare={true}
              />
            </div>
          </div>
          {/* End of pageHeader */}

          {/* Edit Actions Section */}
          {isEditing && (
            <div className={styles.editActionsSection}>
              <button
                type="button"
                onClick={saveEdit}
                className={`${styles.smallPrimaryBtn} ${styles.lineHeight1}`}
              >
                Save
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className={`${styles.smallPrimaryBtn} ${styles.lineHeight1} ${styles.cancelBtn}`}
              >
                Cancel
              </button>
            </div>
          )}

          {/* Resource Details Content */}
          <div className={styles.content}>
            {/* Description */}
            {resource.description && (
              <div className={styles.section}>
                <h3>{t("description")}</h3>
                <p className={styles.description}>{resource.description}</p>
              </div>
            )}

            {/* Resource Type & Category */}
            {(resource.type || resource.category) && (
              <div className={styles.section}>
                <h3>{t("resourceCategory")}</h3>
                <div className={styles.tags}>
                  {resource.type && (
                    <span className={styles.tag}>{resource.type}</span>
                  )}
                  {resource.category && (
                    <span className={styles.tag}>{resource.category}</span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        {/* End of main content wrapper */}

        {/* Used In Section */}
        <div className={styles.part}>
          <h3 className={styles.relatedTitle}>
            Used In
            <span
              className={styles.countBadge}
              title="Count of related activities"
            >
              {Array.isArray(activities) ? activities.length : 0}
            </span>
          </h3>
          {Array.isArray(activities) && activities.length > 0 ? (
            (() => {
              const groups = new Map();
              for (const a of activities) {
                const pid = String(
                  a?.projectID || a?.projectId || a?.projectid || ""
                );
                const key = pid || "__no_project__";
                if (!groups.has(key)) groups.set(key, []);
                groups.get(key).push(a);
              }
              // Create a map of projectId to project name
              const projectById = new Map(
                (Array.isArray(relatedProjects) ? relatedProjects : []).map(
                  (p) => [String(p.id), p]
                )
              );

              return (
                <div className={styles.usedInGrid}>
                  {Array.from(groups.entries()).map(([projectId, acts]) => {
                    const proj =
                      projectId !== "__no_project__"
                        ? projectById.get(projectId)
                        : null;
                    return (
                      <div key={projectId} className={styles.projectBox}>
                        <div className={styles.projectBoxHeader}>
                          <div className={styles.projectTitle}>
                            <strong>Project: </strong>
                            {proj ? (
                              <Link
                                className={styles.inlineLink}
                                to={`/projects/${proj.id}`}
                              >
                                {proj.title ||
                                  proj.projectname ||
                                  proj.name ||
                                  projectId}
                              </Link>
                            ) : projectId === "__no_project__" ? (
                              "-"
                            ) : (
                              projectId
                            )}
                          </div>
                          <span
                            className={styles.countBadge}
                            title="Activities in this project"
                          >
                            {acts.length}
                          </span>
                        </div>
                        <div className={styles.activitiesList}>
                          {acts.map((activity) => (
                            <div
                              key={activity.id}
                              className={styles.activityItem}
                            >
                              <strong>Activity: </strong>
                              <Link
                                to={`/activitys/${activity.id}`}
                                className={styles.inlineLink}
                              >
                                {activity.title ||
                                  activity.activityname ||
                                  activity.name ||
                                  `Activity ${activity.id}`}
                              </Link>
                              {activity.status && (
                                <span
                                  className={`${styles.status} ${
                                    styles[activity.status]
                                  }`}
                                >
                                  {normAssignStatus(activity.status)}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()
          ) : activitiesLoading ? (
            <div className={styles.loading}>Loading activities...</div>
          ) : (
            <div className={styles.noData}>
              This resource is not used in any activities
            </div>
          )}
        </div>

        {/* Additional Description / Technical Specifications Section (Reusable) */}
        <div className={`${styles.part}`}>
          <ExtrasSection
            entity={resource}
            draft={draft}
            setDraft={setDraft}
            isEditing={isEditing}
            titleClassName={styles.relatedTitle}
            sectionClassName={styles.section}
            selfEditing={true}
            canEdit={!!localStorage.getItem("token")}
            onSave={saveResourceExtras}
            editButtonClassName={styles.smallPrimaryBtn}
            actionsContainerClassName={styles.editActionsSection}
            saveButtonClassName={`${styles.smallPrimaryBtn} ${styles.lineHeight1}`}
            cancelButtonClassName={`${styles.smallPrimaryBtn} ${styles.lineHeight1} ${styles.dangerBtn}`}
          />
        </div>
      </div>

      <div className={styles.sidebarRight}>
        <AIAssistant />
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

export default ResourceDetails;
