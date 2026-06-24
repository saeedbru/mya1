import React, { useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  CircularProgress,
} from "@mui/material";
import { t } from "../../i18n";
import { getAPIBaseURL } from "../../utils/config";

const API_BASE = getAPIBaseURL();

/**
 * CreateUserDialog - A reusable component for creating new users
 * 
 * @param {boolean} open - Controls dialog visibility
 * @param {function} onClose - Callback when dialog is closed
 * @param {function} onUserCreated - Callback when user is successfully created, receives the created user object
 * @param {string} initialUsername - Pre-fill username field
 * @param {string} role - Role description to display (optional)
 * @param {object} allUsers - Array of existing users for validation
 */
const CreateUserDialog = ({
  open,
  onClose,
  onUserCreated,
  initialUsername = "",
  role = "",
  allUsers = [],
}) => {
  const [formData, setFormData] = useState({
    username: initialUsername,
    email: "",
    mobile: "",
  });
  const [creating, setCreating] = useState(false);
  const [errors, setErrors] = useState({});

  // Reset form when dialog opens/closes
  React.useEffect(() => {
    if (open) {
      setFormData({
        username: initialUsername,
        email: "",
        mobile: "",
      });
      setErrors({});
    }
  }, [open, initialUsername]);

  const validateForm = () => {
    const newErrors = {};

    // Validate username
    if (!formData.username.trim()) {
      newErrors.username = t("usernameRequired") || "Username is required";
    } else {
      // Check if username already exists
      const usernameExists = allUsers.find(
        (u) => u.username && u.username.toLowerCase() === formData.username.trim().toLowerCase()
      );
      if (usernameExists) {
        newErrors.username = t("usernameAlreadyExists") || "This username is already taken";
      }
    }

    // Validate email
    if (!formData.email.trim()) {
      newErrors.email = t("emailRequired") || "Email is required";
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email.trim())) {
        newErrors.email = t("invalidEmail") || "Please enter a valid email address";
      } else {
        // Check if email already exists
        const emailExists = allUsers.find(
          (u) => u.email && u.email.toLowerCase() === formData.email.trim().toLowerCase()
        );
        if (emailExists) {
          newErrors.email = t("emailAlreadyExists") || "This email is already registered";
        }
      }
    }

    // Validate mobile (optional)
    if (formData.mobile.trim()) {
      const mobileExists = allUsers.find(
        (u) => u.mobile && u.mobile === formData.mobile.trim()
      );
      if (mobileExists) {
        newErrors.mobile = t("mobileAlreadyExists") || "This mobile number is already registered";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCreate = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setCreating(true);
      const token = localStorage.getItem("token");
      if (!token) {
        alert(t("loginRequired") || "Please login to perform this action.");
        return;
      }

      const createResp = await fetch(`${API_BASE}/users/create-placeholder`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: formData.username.trim(),
          email: formData.email.trim(),
          mobile: formData.mobile.trim() || undefined,
        }),
      });

      if (!createResp.ok) {
        const errorData = await createResp.json().catch(() => ({}));
        if (errorData.error === "email_already_exists") {
          setErrors({ email: t("emailAlreadyExists") || "This email is already registered" });
        } else if (errorData.error === "mobile_already_exists") {
          setErrors({ mobile: t("mobileAlreadyExists") || "This mobile number is already registered" });
        } else if (errorData.error === "username_already_exists") {
          setErrors({ username: t("usernameAlreadyExists") || "This username is already taken" });
        } else {
          alert(t("failedToCreateUser") || "Failed to create user");
        }
        return;
      }

      const userData = await createResp.json();

      // Call success callback with created user
      if (onUserCreated) {
        onUserCreated(userData.user);
      }

      // Close dialog
      handleClose();

    } catch (e) {
      console.error("create new user failed", e);
      alert(t("failedToCreateUser") || "Failed to create user");
    } finally {
      setCreating(false);
    }
  };

  const handleClose = () => {
    if (!creating) {
      setFormData({ username: "", email: "", mobile: "" });
      setErrors({});
      onClose();
    }
  };

  const handleFieldChange = (field, value) => {
    setFormData({ ...formData, [field]: value });
    // Clear error for this field when user types
    if (errors[field]) {
      setErrors({ ...errors, [field]: undefined });
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t("createNewUser") || "Create New User"}</DialogTitle>
      <DialogContent>
        <div style={{ padding: "16px 0" }}>
          <p style={{ marginBottom: "16px", color: "#666" }}>
            {t("userNotFoundCreateNew") ||
              `User "${formData.username}" was not found. Please enter email and mobile to create a new account.`}
          </p>

          <TextField
            label={t("username") || "Username"}
            value={formData.username}
            onChange={(e) => handleFieldChange("username", e.target.value)}
            fullWidth
            margin="normal"
            required
            disabled={creating}
            error={!!errors.username}
            helperText={errors.username}
            autoFocus
          />

          <TextField
            label={t("email") || "Email"}
            type="email"
            value={formData.email}
            onChange={(e) => handleFieldChange("email", e.target.value)}
            fullWidth
            margin="normal"
            required
            disabled={creating}
            error={!!errors.email}
            helperText={
              errors.email ||
              (t("emailHelperText") || "User will receive notifications at this email")
            }
          />

          <TextField
            label={t("mobile") || "Mobile"}
            value={formData.mobile}
            onChange={(e) => handleFieldChange("mobile", e.target.value)}
            fullWidth
            margin="normal"
            disabled={creating}
            error={!!errors.mobile}
            helperText={
              errors.mobile ||
              (t("mobileHelperText") || "Optional - for SMS notifications")
            }
          />

          {role && (
            <div
              style={{
                marginTop: "16px",
                padding: "12px",
                backgroundColor: "#f5f5f5",
                borderRadius: "4px",
              }}
            >
              <strong>{t("projectRole") || "Project Role"}:</strong> {role}
            </div>
          )}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={creating}>
          {t("cancel") || "Cancel"}
        </Button>
        <Button
          onClick={handleCreate}
          variant="contained"
          color="primary"
          disabled={creating}
          startIcon={creating ? <CircularProgress size={20} /> : null}
        >
          {creating
            ? t("creating") || "Creating..."
            : t("createAndAdd") || "Create & Add"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CreateUserDialog;
