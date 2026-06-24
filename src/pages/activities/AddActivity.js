import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { v4 as uuidv4 } from "uuid";
import UserInput from "../users/userInput.js";
import CreateUserDialog from "../../components/common/CreateUserDialog.jsx";
import styles from "./AddActivity.module.css";
import { getAPIBaseURL } from "../../utils/config";
import { t } from "../../i18n";
import {
  Assignment,
  Person,
  CheckCircle,
  BusinessCenter,
} from "@mui/icons-material";

function AddActivity({ onAddActivity, currentProjectID }) {
  const navigate = useNavigate();
  const [activityData, setActivityData] = useState({
    id: uuidv4(),
    activityname: "",
    projectID: currentProjectID,
    createdAt: new Date().toISOString(),
  });
  // Coordinator selection (local-only)
  const [coordinatorSelectedUser, setCoordinatorSelectedUser] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [success, setSuccess] = useState("");

  // User creation dialog states
  const [showNewUserDialog, setShowNewUserDialog] = useState(false);
  const [newUserUsername, setNewUserUsername] = useState("");
  const [allUsers, setAllUsers] = useState([]);
  const [coordinatorName, setCoordinatorName] = useState("");

  // Projects state
  const [projects, setProjects] = useState([]);
  // eslint-disable-next-line no-unused-vars
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectSearch, setProjectSearch] = useState("");

  // Load projects when component mounts
  useEffect(() => {
    const loadProjects = async () => {
      setProjectsLoading(true);
      try {
        const token = localStorage.getItem("token");
        const response = await fetch(`${getAPIBaseURL()}/projects`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (response.ok) {
          const data = await response.json();
          setProjects(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error("Error loading projects:", error);
      } finally {
        setProjectsLoading(false);
      }
    };
    loadProjects();
  }, []);

  // Load users list when component mounts
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await fetch(`${getAPIBaseURL()}/public/users`);
        if (response.ok) {
          const data = await response.json();
          setAllUsers(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error("Failed to fetch users:", error);
        setAllUsers([]);
      }
    };
    fetchUsers();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setActivityData((prevData) => ({ ...prevData, [name]: value }));
  };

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
    setCoordinatorSelectedUser(createdUser);
    setCoordinatorName(
      createdUser.username || createdUser.name || createdUser.email
    );
  };

  const validate = () => {
    const next = {};
    if (
      !activityData.activityname ||
      activityData.activityname.trim().length < 2
    ) {
      next.activityname = t("activityNameRequired") || "Activity name is required";
    }
    // Coordinator is optional - no validation required
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccess("");
    if (!validate()) return;

    // Check if coordinator name is entered but no user selected
    if (coordinatorName && !coordinatorSelectedUser) {
      const userExists = allUsers.find(
        (u) =>
          (u.username &&
            u.username.toLowerCase() === coordinatorName.toLowerCase()) ||
          (u.name && u.name.toLowerCase() === coordinatorName.toLowerCase()) ||
          (u.email && u.email.toLowerCase() === coordinatorName.toLowerCase())
      );

      if (!userExists) {
        // User doesn't exist - show dialog to create new user
        setNewUserUsername(coordinatorName);
        setShowNewUserDialog(true);
        return;
      }
    }

    const coordinatorEmail = (coordinatorSelectedUser?.email || "").trim();
    try {
      setSubmitting(true);
      const token = localStorage.getItem("token");

      // Add coordinator to activityData if selected
      const dataToSend = {
        ...activityData,
        ...(coordinatorEmail ? { coordinator: coordinatorEmail } : {}),
      };

      const response = await fetch(`${getAPIBaseURL()}/activitys`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(dataToSend),
      });
      if (!response.ok) {
        throw new Error(`Server error: ${response.statusText}`);
      }
      const created = await response.json();
      const newId = created?.activity?.id || created?.id || activityData.id;

      // Send inbox message to coordinator if selected
      if (coordinatorEmail) {
        try {
          await fetch(`${getAPIBaseURL()}/inbox`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              toEmail: coordinatorEmail,
              type: "activity",
              itemId: newId,
              role: "coordinator",
              message: `You have been assigned as coordinator for activity: ${activityData.activityname}`,
            }),
          });
        } catch (inboxError) {
          console.error("Failed to send inbox notification:", inboxError);
          // Don't fail the whole operation if inbox message fails
        }
      }

      setSuccess(t("activityCreatedSuccess") || "Activity created successfully");

      // Navigate to activities page after a short delay to show success message
      setTimeout(() => {
        navigate("/activitys");
      }, 1500);

      setActivityData({
        id: uuidv4(),
        activityname: "",
        projectID: currentProjectID,
        createdAt: new Date().toISOString(),
      });
      setCoordinatorSelectedUser(null);
      setCoordinatorName("");
      setErrors({});
      if (typeof onAddActivity === "function") onAddActivity();
    } catch (error) {
      console.error("Error submitting activity data:", error);
      setErrors({ submit: error.message || t("errorCreatingActivity") || "Error creating activity" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.addActivityContainer}>
      <div className={styles.headerRow}>
        <div className={styles.headerContent}>
          <Assignment className={styles.headerIcon} />
          <h2 className={styles.title}>{t("addNewActivity")}</h2>
        </div>
        {success && (
          <div className={styles.successBadge}>
            <CheckCircle style={{ fontSize: "20px" }} />
            {success}
          </div>
        )}
      </div>

      <div className={styles.layout}>
        <form className={styles.addActivityForm} onSubmit={handleSubmit}>
          {/* Basic Information Card */}
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <Assignment className={styles.sectionIcon} />
              <h3>{t("basicInformation")}</h3>
            </div>

            <div className={styles.formSection}>
              <label>
                <span className={styles.labelText}>{t("activityName")}</span>
                <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                name="activityname"
                value={activityData.activityname}
                onChange={handleChange}
                placeholder={t("activityNamePlaceholder")}
                required
                className={styles.inputField}
              />
              {errors.activityname && (
                <div className={styles.errorText}>{errors.activityname}</div>
              )}
            </div>

            <div className={styles.formSection}>
              <label>
                <Person className={styles.inputIcon} />
                <span className={styles.labelText}>
                  {t("activityCoordinator")}
                </span>
              </label>
              <UserInput
                onValueChange={(v) => {
                  setCoordinatorName(v);
                  if (!v) {
                    setCoordinatorSelectedUser(null);
                  }
                }}
                onUserReady={(u) => setCoordinatorSelectedUser(u)}
                inputName="no-autofill-activities-add-coordinator"
                placeholder={t("searchCoordinatorPlaceholder")}
                preferNameOnly={true}
                matchByNameOnly={true}
                showAllOnFocus={true}
              />
            </div>

            <div className={styles.formSection}>
              <label>
                <BusinessCenter className={styles.inputIcon} />
                <span className={styles.labelText}>{t("project")}</span>
                <span className={styles.optional}>({t("optional")})</span>
              </label>
              {currentProjectID ? (
                <div className={styles.readonlyField}>
                  {(() => {
                    const proj = projects.find(
                      (p) => String(p.id) === String(currentProjectID)
                    );
                    return proj
                      ? proj.projectname || proj.name
                      : `ID: ${currentProjectID}`;
                  })()}
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    name="projectSearch"
                    value={projectSearch}
                    onChange={(e) => setProjectSearch(e.target.value)}
                    placeholder={t("searchProjectPlaceholder")}
                    list="projects-list"
                    autoComplete="off"
                    className={styles.inputField}
                  />
                  <datalist id="projects-list">
                    {projects
                      .filter((p) => {
                        const searchLower = projectSearch.toLowerCase();
                        const name = (
                          p.projectname ||
                          p.name ||
                          ""
                        ).toLowerCase();
                        return !searchLower || name.includes(searchLower);
                      })
                      .map((p) => (
                        <option key={p.id} value={p.projectname || p.name}>
                          {p.projectname || p.name}
                        </option>
                      ))}
                  </datalist>
                  {projectSearch && (
                    <div className={styles.projectSuggestions}>
                      {projects
                        .filter((p) => {
                          const searchLower = projectSearch.toLowerCase();
                          const name = (
                            p.projectname ||
                            p.name ||
                            ""
                          ).toLowerCase();
                          return name.includes(searchLower);
                        })
                        .slice(0, 5)
                        .map((p) => (
                          <div
                            key={p.id}
                            className={styles.suggestionItem}
                            onClick={() => {
                              setProjectSearch(p.projectname || p.name);
                              setActivityData((prev) => ({
                                ...prev,
                                projectID: p.id,
                              }));
                            }}
                          >
                            {p.projectname || p.name}
                          </div>
                        ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {errors.submit && (
            <div className={styles.errorBox}>{errors.submit}</div>
          )}

          <div className={styles.actionsRow}>
            <button
              className={styles.buttonAdd}
              type="submit"
              disabled={submitting}
            >
              {submitting ? t("adding") : t("addActivity")}
            </button>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => {
                setActivityData((prev) => ({
                  ...prev,
                  activityname: "",
                }));
                setCoordinatorSelectedUser(null);
                setProjectSearch("");
                setErrors({});
                setSuccess("");
              }}
            >
              {t("reset")}
            </button>
          </div>
        </form>
      </div>

      {/* New User Creation Dialog */}
      <CreateUserDialog
        open={showNewUserDialog}
        onClose={() => setShowNewUserDialog(false)}
        onUserCreated={handleUserCreated}
        initialUsername={newUserUsername}
        role={t("activityCoordinator")}
        allUsers={allUsers}
      />
    </div>
  );
}

export default AddActivity;
