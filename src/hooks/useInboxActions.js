import { useCallback } from "react";
import { apiFetch } from "../utils/api";
import { publish, SYNC_KEYS } from "../utils/syncBus";

/**
 * useInboxActions
 * Optimistic inbox accept / reject with optional local patch on related entities.
 * @param {Object} deps collection of state setters
 *   { setInbox, setTools, setMaterials, setProjects, setActivities }
 */
export function useInboxActions(deps) {
  const { setInbox, setTools, setMaterials, setProjects, setActivities, setResources, currentUser } =
    deps || {};

  const patchEntity = useCallback(
    (inboxItem, assignmentPatch) => {
      if (!inboxItem || !inboxItem.type || !inboxItem.itemId) return;
      
      // For entities with multiple assignments (materials, tools, activities, resources)
      // we need to patch the specific assignment by role
      const role = inboxItem.role;
      const stakeholderId = inboxItem.stakeholderId; // For project assignments
      
      const patchFn = (list) =>
        list.map((e) => {
          if (e.id !== inboxItem.itemId) return e;
          
          // Special handling for projects with stakeholders/team
          if (inboxItem.type === "projectAssignment" && stakeholderId) {
            const updatedProject = { ...e };
            
            // Patch stakeholder in stakeholders array
            if (Array.isArray(e.stakeholders)) {
              updatedProject.stakeholders = e.stakeholders.map((s) => {
                if (s.id === stakeholderId) {
                  return {
                    ...s,
                    assignment: { ...(s.assignment || {}), ...assignmentPatch },
                  };
                }
                return s;
              });
            }
            
            // Patch team member in team array
            if (Array.isArray(e.team)) {
              updatedProject.team = e.team.map((t) => {
                if (t.id === stakeholderId) {
                  return {
                    ...t,
                    assignment: { ...(t.assignment || {}), ...assignmentPatch },
                  };
                }
                return t;
              });
            }
            
            return updatedProject;
          }
          
          // If entity has assignments array, patch the specific role
          if (Array.isArray(e.assignments) && role) {
            return {
              ...e,
              assignments: e.assignments.map((a) => {
                const roleMatch = String(a.role || "").toLowerCase() === String(role || "").toLowerCase();
                return roleMatch ? { ...a, ...assignmentPatch } : a;
              }),
            };
          }
          
          // Legacy: single assignment object
          return {
            ...e,
            assignment: { ...(e.assignment || {}), ...assignmentPatch },
          };
        });
        
      switch (inboxItem.type) {
        case "tool":
          setTools && setTools(patchFn);
          break;
        case "material":
          setMaterials && setMaterials(patchFn);
          break;
        case "project":
        case "projectAssignment":
          setProjects && setProjects(patchFn);
          break;
        case "activity":
          setActivities && setActivities(patchFn);
          break;
        case "resource":
          setResources && setResources(patchFn);
          break;
        default:
          break;
      }
    },
    [setTools, setMaterials, setProjects, setActivities, setResources]
  );

  const optimisticUpdate = useCallback(
    (id, partial) => {
      console.log('[DEBUG] optimisticUpdate called with:', { id, partial });
      setInbox &&
        setInbox((prev) => {
          const updated = prev.map((it) => {
            if (it.id === id) {
              const updatedItem = { ...it, ...partial };
              // Ensure message is always a string, not an object
              if (typeof updatedItem.message === 'object' && updatedItem.message !== null) {
                updatedItem.message = String(updatedItem.message.message || updatedItem.message || "");
              }
              return updatedItem;
            }
            return it;
          });
          console.log('[DEBUG] optimisticUpdate result:', updated);
          return updated;
        });
    },
    [setInbox]
  );

  const accept = useCallback(
    async (id, visibility = "private") => {
      optimisticUpdate(id, {
        masking: "public",
        unread: false,
        _updating: true,
      });
      try {
        const res = await apiFetch(`/inbox/${id}/accept`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ visibility }),
        });
        const item = await res.json();
        // Replace inbox item with server version
        optimisticUpdate(id, { ...item, _updating: false });
        // Patch related entity assignment
        patchEntity(item, {
          masking: "public",
          visibility: item.visibility || visibility,
        });
        // Broadcast cross-page sync events
        try {
          publish(SYNC_KEYS.ASSIGNMENT_CHANGED, {
            collection: inferCollectionFromType(item?.type),
            entityId: item?.itemId,
            role: item?.role,
            stakeholderId: item?.stakeholderId,
            masking: "public",
            visibility: item.visibility || visibility,
            targetUserId: item?.toUserId,
            targetEmail: item?.toEmail,
          });
          publish(SYNC_KEYS.INBOX_CHANGED, {
            action: "accept",
            itemId: item?.id,
            type: item?.type,
            item,
            entity: {
              collection: inferCollectionFromType(item?.type),
              id: item?.itemId,
            },
            assignmentPatch: {
              masking: "public",
              visibility: item.visibility || visibility,
            },
          });
        } catch {}
        return item;
      } catch (e) {
        // Rollback masking to pending (best effort)
        optimisticUpdate(id, {
          masking: "pending",
          _updating: false,
          _error: true,
        });
        throw e;
      }
    },
    [optimisticUpdate, patchEntity]
  );

  const rejectItem = useCallback(
    async (id) => {
      optimisticUpdate(id, {
        masking: "rejected",
        unread: false,
        _updating: true,
      });
      try {
        const res = await apiFetch(`/inbox/${id}/reject`, { method: "POST" });
        const item = await res.json();
        optimisticUpdate(id, { ...item, _updating: false });
        patchEntity(item, { masking: "rejected" });
        try {
          publish(SYNC_KEYS.ASSIGNMENT_CHANGED, {
            collection: inferCollectionFromType(item?.type),
            entityId: item?.itemId,
            role: item?.role,
            stakeholderId: item?.stakeholderId,
            masking: "rejected",
            targetUserId: item?.toUserId,
            targetEmail: item?.toEmail,
          });
          publish(SYNC_KEYS.INBOX_CHANGED, {
            action: "reject",
            itemId: item?.id,
            type: item?.type,
            item,
            entity: {
              collection: inferCollectionFromType(item?.type),
              id: item?.itemId,
            },
            assignmentPatch: { masking: "rejected" },
          });
        } catch {}
        return item;
      } catch (e) {
        optimisticUpdate(id, {
          masking: "pending",
          _updating: false,
          _error: true,
        });
        throw e;
      }
    },
    [optimisticUpdate, patchEntity]
  );

  const update = useCallback(
    async (id, { masking }) => {
      console.log('[useInboxActions] Update called with id:', id, 'masking:', masking);
      optimisticUpdate(id, {
        ...(masking && { masking }),
        // Immediately reflect read state in UI
        unread: false,
        _updating: true,
      });
      try {
        console.log('[useInboxActions] Sending update request to backend...');
        // Get current user ID from props
        const userId = currentUser?.id;
        
        if (!userId) {
          throw new Error('User not authenticated');
        }
        
        const res = await apiFetch(`/users/${userId}/inbox/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ masking }),
        });
        console.log('[useInboxActions] Update response status:', res.status);
        if (!res.ok) {
          const errorText = await res.text();
          console.error('[useInboxActions] Failed to update inbox item:', errorText);
          throw new Error(`Failed to update: ${res.status}`);
        }
        const item = await res.json();
        console.log('[useInboxActions] Update response:', item);
        optimisticUpdate(id, { ...item, _updating: false });
        if (masking) {
          patchEntity(item, { masking });
          const payload = {
            collection: inferCollectionFromType(item?.type),
            entityId: item?.itemId,
            role: item?.role,
            stakeholderId: item?.stakeholderId, // For project assignments
            masking,
            targetUserId: item?.toUserId,
            targetEmail: item?.toEmail,
          };
          console.log('[useInboxActions] Publishing ASSIGNMENT_CHANGED:', payload);
          try {
            publish(SYNC_KEYS.ASSIGNMENT_CHANGED, payload);
            publish(SYNC_KEYS.INBOX_CHANGED, {
              action: "update",
              itemId: item?.id,
              type: item?.type,
              item,
              entity: {
                collection: inferCollectionFromType(item?.type),
                id: item?.itemId,
              },
              assignmentPatch: { masking },
            });
            console.log('[useInboxActions] Events published successfully');
          } catch (publishErr) {
            console.error('[useInboxActions] Failed to publish events:', publishErr);
          }
        }
        return item;
      } catch (e) {
        optimisticUpdate(id, { _updating: false, _error: true });
        throw e;
      }
    },
    [optimisticUpdate, patchEntity]
  );

  return { accept, reject: rejectItem, update };
}

// Helper: map inbox item.type to collection used across pages
function inferCollectionFromType(type) {
  switch (String(type || "")) {
    case "project":
    case "projectAssignment":
    case "projectStakeholder":
      return "projects";
    case "activity":
    case "activityProjectLink":
      return "activitys";
    case "material":
      return "materials";
    case "tool":
      return "tools";
    case "resource":
      return "resources";
    default:
      return null;
  }
}
