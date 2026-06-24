import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./addProject.module.css";
import projectDomains from "../../constants/projectDomains";
import UserInput from "../../pages/users/userInput.js";
import CreateUserDialog from "../../components/common/CreateUserDialog.jsx";
import { getAPIBaseURL } from "../../utils/config";
import { t, getLocale } from "../../i18n";
import {
  getTranslatedDomainLabel,
  getTranslatedGroupLabel,
} from "../../constants/projectDomainTranslations";
import {
  BusinessCenter,
  Person,
  Category,
  Description,
  Image,
  PhotoLibrary,
  CheckCircle,
} from "@mui/icons-material";

function AddProject({ onAddProject }) {
  const navigate = useNavigate();
  const currentLocale = getLocale();
  const [form, setForm] = useState({
    projectname: "",
    ownerName: "",
    projectDomain: "",
    description: {
      Objectives: "",
      Scope: "",
    },
  });
  const [ownerSelectedUser, setOwnerSelectedUser] = useState(null);
  const [coverImage, setCoverImage] = useState(null);
  const [albumImages, setAlbumImages] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // User creation dialog states
  const [showNewUserDialog, setShowNewUserDialog] = useState(false);
  const [newUserUsername, setNewUserUsername] = useState("");
  const [allUsers, setAllUsers] = useState([]);

  const API_BASE = getAPIBaseURL();

  // Load users list when component mounts
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const response = await fetch(`${API_BASE}/public/users`);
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
  }, [API_BASE]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleDescChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      description: { ...prev.description, [name]: value },
    }));
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    const type = e.target.name;
    if (type === "coverImage") {
      setCoverImage(files[0] || null);
    } else if (type === "albumImages") {
      setAlbumImages(files);
    }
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
    setOwnerSelectedUser(createdUser);
    setForm((prev) => ({
      ...prev,
      ownerName: createdUser.username || createdUser.name || createdUser.email,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (!form.projectname.trim()) {
      setError(t("projectNameRequired") || "Project name is required");
      return;
    }
    // If user typed an owner name but did not select/create a user, check if it exists
    if (form.ownerName && !ownerSelectedUser) {
      const userExists = allUsers.find(
        (u) =>
          (u.username &&
            u.username.toLowerCase() === form.ownerName.toLowerCase()) ||
          (u.name && u.name.toLowerCase() === form.ownerName.toLowerCase()) ||
          (u.email && u.email.toLowerCase() === form.ownerName.toLowerCase())
      );

      if (!userExists) {
        // User doesn't exist - show dialog to create new user
        setNewUserUsername(form.ownerName);
        setShowNewUserDialog(true);
        setSubmitting(false);
        return;
      } else {
        setError(
          t("pickOwnerOrRegister") || "Please pick the Project Owner from the list or register a new user."
        );
        setSubmitting(false);
        return;
      }
    }
    setSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      // Step 1: Create project with minimal fields + domain/desc
      const createBody = {
        projectname: form.projectname.trim(),
        projectDomain: form.projectDomain || "",
        description: form.description,
      };
      if (ownerSelectedUser && ownerSelectedUser.id) {
        createBody.team = [
          {
            role: "Project Owner",
            userId: ownerSelectedUser.id,
            assignment: {
              targetUserId: ownerSelectedUser.id,
              masking: "pending",
            },
          },
        ];
      }

      const resp = await fetch(`${API_BASE}/projects`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(createBody),
      });
      if (!resp.ok) throw new Error(`Create failed: ${resp.statusText}`);
      const created = await resp.json();
      const newProject = created?.project;
      if (!newProject?.id) throw new Error("Invalid response from server");

      // Step 2: Upload cover if provided
      let coverImageUrl = null;
      if (coverImage) {
        const formData = new FormData();
        formData.append("image", coverImage);
        formData.append("projectId", newProject.id);
        const ext =
          (coverImage.name &&
            coverImage.name.substring(coverImage.name.lastIndexOf("."))) ||
          "";
        const stableName = `projects/${newProject.id}/projectCoverImage_${newProject.id}_1${ext}`;
        formData.append("oldImageName", stableName);
        const upRes = await fetch(`${API_BASE}/upload`, {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: formData,
        });
        const upData = await upRes.json();
        if (upData.success && upData.filePath) {
          coverImageUrl = upData.filePath;
          await fetch(`${API_BASE}/projects/${newProject.id}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ coverimage: coverImageUrl }),
          });
        }
      }

      // Step 3: Upload album if provided
      if (albumImages.length) {
        const fd = new FormData();
        fd.append("type", "projectAlbum");
        fd.append("projectId", newProject.id);
        albumImages.forEach((img) => fd.append("images", img));
        const upM = await fetch(`${API_BASE}/upload-multiple`, {
          method: "POST",
          body: fd,
        });
        const multi = await upM.json();
        if (
          multi.success &&
          Array.isArray(multi.filePaths) &&
          multi.filePaths.length
        ) {
          await fetch(`${API_BASE}/projects/${newProject.id}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ imageAlbum: multi.filePaths }),
          });
        }
      }

      setSuccess(t("projectCreatedSuccess") || "Project created successfully");

      // Navigate to projects page after a short delay to show success message
      setTimeout(() => {
        navigate("/projects");
      }, 1500);

      setForm({
        projectname: "",
        ownerName: "",
        projectDomain: "",
        description: { Objectives: "", Scope: "" },
      });
      setOwnerSelectedUser(null);
      setCoverImage(null);
      setAlbumImages([]);
      if (onAddProject) onAddProject();
    } catch (err) {
      console.error(err);
      setError(err.message || t("errorCreatingProject") || "Error creating project");
    } finally {
      setSubmitting(false);
    }
  };

  const coverPreview = coverImage ? URL.createObjectURL(coverImage) : null;

  return (
    <div className={styles.addProjectContainer}>
      <div className={styles.headerRow}>
        <div className={styles.headerContent}>
          <BusinessCenter className={styles.headerIcon} />
          <h2 className={styles.title}>{t("addNewProject")}</h2>
        </div>
        {success && (
          <div className={styles.successBadge}>
            <CheckCircle fontSize="small" />
            <span>{t("projectCreated")}</span>
          </div>
        )}
      </div>

      <div className={styles.layout}>
        <form className={styles.addProjectForm} onSubmit={handleSubmit}>
          {/* Basic Information Card */}
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <BusinessCenter className={styles.sectionIcon} />
              <h3>{t("basicInformation")}</h3>
            </div>

            <div className={styles.formSection}>
              <label>
                <span className={styles.labelText}>{t("projectName")}</span>
                <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                name="projectname"
                value={form.projectname}
                onChange={handleChange}
                placeholder={t("projectNamePlaceholder")}
                required
                className={styles.inputField}
              />
            </div>

            <div className={styles.formSection}>
              <label>
                <Person className={styles.inputIcon} />
                <span className={styles.labelText}>{t("projectOwner")}</span>
              </label>
              <UserInput
                onValueChange={(v) =>
                  setForm((prev) => ({ ...prev, ownerName: v }))
                }
                onUserReady={(u) => setOwnerSelectedUser(u)}
                inputName="no-autofill-project-owner"
                placeholder={t("searchOwnerPlaceholder")}
                preferNameOnly={true}
                matchByNameOnly={true}
                showAllOnFocus={true}
              />
            </div>

            <div className={styles.formSection}>
              <label>
                <Category className={styles.inputIcon} />
                <span className={styles.labelText}>{t("projectDomain")}</span>
              </label>
              <select
                name="projectDomain"
                value={form.projectDomain}
                onChange={handleChange}
                className={styles.selectField}
              >
                <option value="">{t("selectDomain")}</option>
                {projectDomains.map((g) => (
                  <optgroup
                    key={g.group}
                    label={getTranslatedGroupLabel(g.group, currentLocale)}
                  >
                    {g.options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {getTranslatedDomainLabel(opt.value, currentLocale)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>

          {/* Description Card */}
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <Description className={styles.sectionIcon} />
              <h3>{t("projectDescription")}</h3>
            </div>

            <div className={styles.twoCol}>
              <div className={styles.formSection}>
                <label>
                  <span className={styles.labelText}>{t("objectives")}</span>
                </label>
                <textarea
                  name="Objectives"
                  rows={4}
                  value={form.description.Objectives}
                  onChange={handleDescChange}
                  placeholder={t("objectivesPlaceholder")}
                  className={styles.textareaField}
                />
              </div>
              <div className={styles.formSection}>
                <label>
                  <span className={styles.labelText}>{t("scope")}</span>
                </label>
                <textarea
                  name="Scope"
                  rows={4}
                  value={form.description.Scope}
                  onChange={handleDescChange}
                  placeholder={t("scopePlaceholder")}
                  className={styles.textareaField}
                />
              </div>
            </div>
          </div>

          {/* Media Card */}
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <Image className={styles.sectionIcon} />
              <h3>{t("projectMedia")}</h3>
            </div>

            <div className={styles.formSection}>
              <label>
                <span className={styles.labelText}>{t("coverImage")}</span>
              </label>
              <div className={styles.fileInputWrapper}>
                <label className={styles.fileInputLabel}>
                  <Image className={styles.uploadIcon} />
                  <span>
                    {coverImage ? coverImage.name : t("chooseCoverImage")}
                  </span>
                  <input
                    type="file"
                    name="coverImage"
                    accept="image/*"
                    onChange={handleFileChange}
                    className={styles.fileInputHidden}
                  />
                </label>
              </div>
              {coverPreview && (
                <div className={styles.previewContainer}>
                  <img
                    src={coverPreview}
                    alt={t("coverPreview")}
                    className={styles.coverPreview}
                  />
                </div>
              )}
            </div>

            <div className={styles.formSection}>
              <label>
                <span className={styles.labelText}>{t("albumImages")}</span>
              </label>
              <div className={styles.fileInputWrapper}>
                <label className={styles.fileInputLabel}>
                  <PhotoLibrary className={styles.uploadIcon} />
                  <span>
                    {albumImages?.length
                      ? `${albumImages.length} ${t("imageSelected")}`
                      : t("chooseAlbumImages")}
                  </span>
                  <input
                    type="file"
                    name="albumImages"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                    className={styles.fileInputHidden}
                  />
                </label>
              </div>
            </div>
          </div>

          {error && (
            <div className={styles.errorBox}>
              <span className={styles.errorIcon}>⚠</span>
              {error}
            </div>
          )}

          <div className={styles.actionsRow}>
            <button
              className={styles.buttonAdd}
              type="submit"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span className={styles.spinner}></span>
                  {t("creatingProject")}
                </>
              ) : (
                <>
                  <CheckCircle className={styles.buttonIcon} />
                  {t("addProject")}
                </>
              )}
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
        role={t("projectOwner")}
        allUsers={allUsers}
      />
    </div>
  );
}

export default AddProject;
