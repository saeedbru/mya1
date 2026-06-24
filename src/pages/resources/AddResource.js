import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import UserInput from "../users/userInput.js";
import CreateUserDialog from "../../components/common/CreateUserDialog.jsx";
import { v4 as uuidv4 } from "uuid";
import styles from "./AddResource.module.css";
import { displayName } from "../../components/common/UserAvatar.jsx";
import { getAPIBaseURL } from "../../utils/config.js";
import { t } from "../../i18n/index.js";

function AddResource({ onAddResource, pi, ai }) {
  const navigate = useNavigate();
  const [resourceData, setResourceData] = useState({
    id: uuidv4(),
    resourcename: "",
    projectID: pi,
    ActivityID: ai,
    provider: "",
    createdAt: new Date().toISOString(),
  });
  const [providerSelectedUser, setProviderSelectedUser] = useState(null);
  const [ownerSelectedUser, setOwnerSelectedUser] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [allResources, setAllResources] = useState([]);
  const [selectedResource, setSelectedResource] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [projectSearch, setProjectSearch] = useState("");
  const [activities, setActivities] = useState([]);
  const [activitySearch, setActivitySearch] = useState("");

  // User creation dialog states
  const [showNewUserDialog, setShowNewUserDialog] = useState(false);
  const [newUserUsername, setNewUserUsername] = useState("");
  const [providerName, setProviderName] = useState("");

  const API_BASE = getAPIBaseURL();

  // Load all resources and users for duplicate checking and auto-fill
  useEffect(() => {
    const loadData = async () => {
      try {
        const token = localStorage.getItem("token");
        const headers = { Authorization: `Bearer ${token}` };

        // Load projects
        const projectsRes = await fetch(`${API_BASE}/projects`, { headers });
        if (projectsRes.ok) {
          const projectsData = await projectsRes.json();
          setProjects(Array.isArray(projectsData) ? projectsData : []);
        }

        // Load activities
        const activitiesRes = await fetch(`${API_BASE}/activities`, {
          headers,
        });
        if (activitiesRes.ok) {
          const activitiesData = await activitiesRes.json();
          setActivities(Array.isArray(activitiesData) ? activitiesData : []);
        }

        // Load all resources for duplicate checking
        const resourcesRes = await fetch(`${API_BASE}/resources`, { headers });
        if (resourcesRes.ok) {
          const resourcesData = await resourcesRes.json();
          setAllResources(Array.isArray(resourcesData) ? resourcesData : []);
        }

        // Load all users
        const usersRes = await fetch(`${API_BASE}/public/users`);
        if (usersRes.ok) {
          const usersData = await usersRes.json();
          setAllUsers(Array.isArray(usersData) ? usersData : []);
        }
      } catch (error) {
        console.error("Error loading data:", error);
      }
    };
    loadData();
  }, [API_BASE]);

  // Set initial project search value when projects load and pi is provided
  useEffect(() => {
    if (pi && projects.length > 0) {
      const proj = projects.find((p) => String(p.id) === String(pi));
      if (proj) {
        setProjectSearch(proj.projectname || proj.name || "");
      }
    }
  }, [pi, projects]);

  // Set initial activity search value when activities load and ai is provided
  useEffect(() => {
    if (ai && activities.length > 0) {
      const activity = activities.find((a) => String(a.id) === String(ai));
      if (activity) {
        setActivitySearch(activity.activityname || activity.name || "");
      }
    }
  }, [ai, activities]);

  // Filter activities based on selected project
  const filteredActivities = React.useMemo(() => {
    if (!resourceData.projectID) {
      // If no project selected, show activities with no project or null projectID
      return activities.filter(
        (a) => !a.projectID || a.projectID === null || a.projectID === ""
      );
    }
    // If project selected, show activities belonging to that project
    return activities.filter(
      (a) => String(a.projectID) === String(resourceData.projectID)
    );
  }, [activities, resourceData.projectID]);

  // Handle user created from CreateUserDialog
  const handleUserCreated = async (createdUser) => {
    setShowNewUserDialog(false);

    // Add the new user to allUsers array
    if (createdUser) {
      setAllUsers((prevUsers) => {
        const exists = prevUsers.some(
          (u) => String(u.id) === String(createdUser.id)
        );
        if (exists) return prevUsers;
        return [...prevUsers, createdUser];
      });
    }

    // Set the created user as selected
    setProviderSelectedUser(createdUser);
    setProviderName(
      createdUser.username || createdUser.name || createdUser.email
    );
    setResourceData((prev) => ({
      ...prev,
      provider: createdUser.username || createdUser.name || createdUser.email,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Check if provider name is entered but no user selected
    if (providerName && !providerSelectedUser) {
      const userExists = allUsers.find(
        (u) =>
          (u.username &&
            u.username.toLowerCase() === providerName.toLowerCase()) ||
          (u.name && u.name.toLowerCase() === providerName.toLowerCase()) ||
          (u.email && u.email.toLowerCase() === providerName.toLowerCase())
      );

      if (!userExists) {
        // User doesn't exist - show dialog to create new user
        setNewUserUsername(providerName);
        setShowNewUserDialog(true);
        return;
      }
    }

    const providerEmail = (providerSelectedUser?.email || "").trim();
    const resourceName = resourceData.resourcename.trim();

    try {
      setSubmitting(true);
      const token = localStorage.getItem("token");

      // If selected resource exists and provider matches, redirect to that resource
      if (selectedResource) {
        const providerAssignment = Array.isArray(selectedResource.assignments)
          ? selectedResource.assignments.find(
              (a) => String(a?.role || "").toLowerCase() === "provider"
            )
          : null;
        const existingProviderUserId = providerAssignment?.targetUserId;
        const newProviderUserId = providerSelectedUser?.id;

        if (
          existingProviderUserId &&
          newProviderUserId &&
          String(existingProviderUserId) === String(newProviderUserId)
        ) {
          // Same resource and provider - redirect to resource page
          if (typeof onAddResource === "function") {
            onAddResource(selectedResource);
          }
          return;
        }
      }
      // Check if existing resource matches (same name and provider)
      const existingResource = allResources.find((s) => {
        const nameMatches =
          String(s.resourcename || s.name || "")
            .trim()
            .toLowerCase() === resourceName.toLowerCase();
        const providerMatches = s.providerEmail
          ? providerEmail.toLowerCase() === s.providerEmail.toLowerCase()
          : false;
        return nameMatches && providerMatches;
      });

      if (existingResource) {
        // Update existing resource with new project/activity if provided
        const putPayload = {};
        if (resourceData.projectID) putPayload.projectID = resourceData.projectID;
        if (resourceData.ActivityID)
          putPayload.ActivityID = resourceData.ActivityID;

        const response = await fetch(
          `${API_BASE}/resources/${existingResource.id}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(putPayload),
          }
        );
        if (!response.ok) {
          throw new Error(`Server error: ${response.statusText}`);
        }
        if (typeof onAddResource === "function") {
          onAddResource(existingResource);
        }
        return;
      }

      // Create new resource
      const response = await fetch(`${API_BASE}/resources`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...resourceData,
          provider: providerEmail,
        }),
      });

      if (!response.ok) {
        throw new Error(`Server error: ${response.statusText}`);
      }

      const newResource = await response.json();
      if (typeof onAddResource === "function") {
        onAddResource(newResource);
      }

      // Create a post announcing the new resource so it appears like other content
      try {
        const createdResourceId =
          newResource?.id ||
          (newResource?.resource && newResource.resource.id) ||
          null;
        await fetch(`${API_BASE}/posts`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: token ? `Bearer ${token}` : undefined,
          },
          body: JSON.stringify({
            content: `New resource added: ${resourceName}`,
            type: "resource",
            resourceId: createdResourceId,
            mediaFiles: [],
          }),
        });
      } catch (e) {
        // Non-fatal: log and continue
        console.error("Failed to create post for new resource", e);
      }

      // Reset form
      // Navigate to resources page after a short delay
      setTimeout(() => {
        navigate("/resources");
      }, 1000);

      setResourceData({
        id: uuidv4(),
        resourcename: "",
        projectID: pi,
        ActivityID: ai,
        provider: "",
        createdAt: new Date().toISOString(),
      });
      setProviderSelectedUser(null);
      setProviderName("");
      setErrors({});
    } catch (error) {
      console.error("Error adding resource:", error);
      setErrors({ submit: error.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.addToolContainer}>
      <div className={styles.headerRow}>
        <h2 className={styles.title}>{t("addNewResource")}</h2>
      </div>

      <form className={styles.formPanel} onSubmit={handleSubmit}>
        <div className={styles.singleCol}>
          <div className={styles.formRow}>
            <label className={styles.label} htmlFor="resourcename">
              {t("resourceName")}
            </label>
            <input
              id="resourcename"
              type="text"
              name="resourcename"
              list="resource-names"
              value={resourceData.resourcename}
              onChange={(e) => {
                const value = e.target.value;
                setResourceData((prev) => ({ ...prev, resourcename: value }));

                const matchedResource = allResources.find(
                  (s) =>
                    (s.resourcename || s.name || "").toLowerCase() ===
                    value.toLowerCase()
                );

                if (matchedResource) {
                  setSelectedResource(matchedResource);
                  const providerAssignment = Array.isArray(
                    matchedResource.assignments
                  )
                    ? matchedResource.assignments.find(
                        (a) =>
                          String(a?.role || "").toLowerCase() === "provider"
                      )
                    : null;
                  if (providerAssignment?.targetUserId) {
                    const providerUser = allUsers.find(
                      (u) =>
                        String(u.id) === String(providerAssignment.targetUserId)
                    );
                    if (providerUser) {
                      setProviderSelectedUser({
                        id: providerUser.id,
                        email: providerUser.email,
                        username: providerUser.username,
                        name: providerUser.name,
                      });
                    } else setProviderSelectedUser(null);
                  } else setProviderSelectedUser(null);
                } else {
                  setSelectedResource(null);
                }
              }}
              placeholder={t("resourceNamePlaceholder")}
              required
            />
            <datalist id="resource-names">
              {allResources.map((s, i) => (
                <option key={i} value={s.resourcename || s.name || ""} />
              ))}
            </datalist>
            {errors.resourcename && (
              <div className={styles.errorText}>{errors.resourcename}</div>
            )}
          </div>

          <div className={styles.formRow}>
            <label className={styles.label}>{t("project")}</label>
            <input
              type="text"
              name="projectSearch"
              value={projectSearch}
              onChange={(e) => {
                setProjectSearch(e.target.value);
                const proj = projects.find(
                  (p) =>
                    (p.projectname || p.name || "").toLowerCase() ===
                    e.target.value.toLowerCase()
                );
                if (proj) {
                  setResourceData((prev) => ({ ...prev, projectID: proj.id }));
                  setActivitySearch("");
                  setResourceData((prev) => ({ ...prev, ActivityID: null }));
                } else if (e.target.value === "") {
                  setResourceData((prev) => ({ ...prev, projectID: null }));
                  setActivitySearch("");
                  setResourceData((prev) => ({ ...prev, ActivityID: null }));
                }
              }}
              placeholder={t("searchProjectPlaceholder")}
              list="projects-list-resources"
              autoComplete="off"
              className={styles.inputField}
            />
            <datalist id="projects-list-resources">
              {projects.map((p) => (
                <option key={p.id} value={p.projectname || p.name} />
              ))}
            </datalist>
          </div>

          <div className={styles.formRow}>
            <label className={styles.label}>{t("provider")}</label>
            <UserInput
              onValueChange={(v) => {
                setProviderName(v);
                setResourceData((prev) => ({ ...prev, provider: v || "" }));
                if (!v) setProviderSelectedUser(null);
              }}
              onUserReady={(u) => {
                setProviderSelectedUser(u);
                const disp = (u && displayName(u)) || "";
                if (disp) {
                  setResourceData((prev) => ({ ...prev, provider: disp }));
                }
              }}
              inputName="no-autofill-resources-add-provider"
              placeholder={t("searchProviderPlaceholder")}
              preferNameOnly={true}
              matchByNameOnly={true}
              showAllOnFocus={true}
            />
            <div className={styles.hint}>{t("pickUserHint")}</div>
            {errors.provider && (
              <div className={styles.errorText}>{errors.provider}</div>
            )}
          </div>

          <div className={styles.formRow}>
            <label className={styles.label}>{t("activity")}</label>
            <input
              type="text"
              name="activitySearch"
              value={activitySearch}
              onChange={(e) => {
                setActivitySearch(e.target.value);
                const activity = filteredActivities.find(
                  (a) =>
                    (a.activityname || a.name || "").toLowerCase() ===
                    e.target.value.toLowerCase()
                );
                if (activity)
                  setResourceData((prev) => ({
                    ...prev,
                    ActivityID: activity.id,
                  }));
              }}
              placeholder={t("searchActivityPlaceholder")}
              list="activities-list-resources"
              autoComplete="off"
              className={styles.inputField}
            />
            <datalist id="activities-list-resources">
              {filteredActivities.map((a) => (
                <option key={a.id} value={a.activityname || a.name} />
              ))}
            </datalist>
          </div>
        </div>

        {errors.submit && (
          <div className={styles.errorText}>{errors.submit}</div>
        )}

        <div className={styles.actionsRow}>
          <button
            type="submit"
            disabled={submitting}
            className={styles.buttonAdd}
          >
            {submitting ? t("adding") : t("AddResource")}
          </button>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => {
              setResourceData({
                id: uuidv4(),
                resourcename: "",
                projectID: pi,
                ActivityID: ai,
                provider: "",
                createdAt: new Date().toISOString(),
              });
              setProviderSelectedUser(null);
              setProjectSearch("");
              setActivitySearch("");
              setErrors({});
            }}
          >
            {t("reset")}
          </button>
        </div>
      </form>

      {/* New User Creation Dialog */}
      <CreateUserDialog
        open={showNewUserDialog}
        onClose={() => setShowNewUserDialog(false)}
        onUserCreated={handleUserCreated}
        initialUsername={newUserUsername}
        role={t("resourceProvider")}
        allUsers={allUsers}
      />
    </div>
  );
}

export default AddResource;
