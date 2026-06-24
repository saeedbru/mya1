import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./Login.module.css";
import { apiFetch, withJson } from "../../utils/api";
import { t, getLocale } from "../../i18n";
import { setTitle } from "../../utils/title";
import {
  TextField,
  Button,
  Box,
  Typography,
  Paper,
  Alert,
  InputAdornment,
  IconButton,
  CircularProgress,
  Container,
  Stepper,
  Step,
  StepLabel,
} from "@mui/material";
import {
  Visibility,
  VisibilityOff,
  Lock,
  Person,
  ArrowBack,
} from "@mui/icons-material";

function ForgotPassword() {
  const navigate = useNavigate();
  const locale = getLocale();
  const isFa = locale === "fa";
  const [step, setStep] = useState(0); // 0: enter identifier, 1: enter code & new password
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [infoMsg, setInfoMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // Dynamic title: A1 – Forgot Password
  useEffect(() => {
    setTitle(t("forgot_password") || "Forgot Password");
  }, []);

  const requestReset = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    setBusy(true);
    try {
      const res = await apiFetch(
        "/auth/forgot-password",
        {
          method: "POST",
          ...withJson({ user: identifier }),
        },
        { retryOn401: false }
      );
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
      
      setStep(1);
      const where = [j?.masked?.email, j?.masked?.mobile]
        .filter(Boolean)
        .join(" / ");
      setInfoMsg(where ? t("reset_code_sent_to", { destination: where }) : t("reset_code_sent"));
    } catch (err) {
      setErrorMsg(t("reset_request_failed"));
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setBusy(true);
    try {
      const res = await apiFetch(
        "/auth/reset-password",
        {
          method: "POST",
          ...withJson({ user: identifier, code, newPassword }),
        },
        { retryOn401: false }
      );
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Handle specific errors
        const errorKey = j.error || "password_reset_failed";
        throw new Error(errorKey);
      }
      
      setInfoMsg(t("password_reset_success"));
      setTimeout(() => navigate("/login"), 2000);
    } catch (err) {
      const errorKey = err.message || "password_reset_failed";
      setErrorMsg(t(errorKey));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Container maxWidth="sm" className={styles.loginContainer} dir={isFa ? "rtl" : "ltr"}>
      <Paper elevation={6} className={styles.loginPaper}>
        <Box sx={{ mb: 3 }}>
          <Button
            startIcon={<ArrowBack />}
            onClick={() => navigate("/login")}
            sx={{ mb: 2 }}
          >
            {t("back_to_login")}
          </Button>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700, mb: 2 }}>
            {t("forgot_password")}
          </Typography>
          <Stepper activeStep={step} sx={{ mb: 3 }}>
            <Step>
              <StepLabel>{t("enter_identifier")}</StepLabel>
            </Step>
            <Step>
              <StepLabel>{t("reset_password")}</StepLabel>
            </Step>
          </Stepper>
        </Box>

        {step === 0 && (
          <form onSubmit={requestReset}>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
              {t("reset_instruction")}
            </Typography>
            <TextField
              fullWidth
              variant="outlined"
              label={t("login_identifier_label")}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              disabled={busy}
              required
              margin="normal"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Person />
                  </InputAdornment>
                ),
              }}
            />
            {errorMsg && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {errorMsg}
              </Alert>
            )}
            <Button
              fullWidth
              variant="contained"
              size="large"
              type="submit"
              disabled={busy || !identifier}
              className={styles.submitButton}
              startIcon={busy && <CircularProgress size={20} />}
              sx={{ mt: 2 }}
            >
              {busy ? t("sending") : t("send_reset_code")}
            </Button>
          </form>
        )}

        {step === 1 && (
          <form onSubmit={resetPassword}>
            {infoMsg && (
              <Alert severity="info" sx={{ mb: 2 }}>
                {infoMsg}
              </Alert>
            )}
            <TextField
              fullWidth
              variant="outlined"
              label={t("reset_code_label")}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputProps={{
                inputMode: "numeric",
                pattern: "[0-9]*",
                maxLength: 6,
              }}
              disabled={busy}
              required
              margin="normal"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Lock />
                  </InputAdornment>
                ),
              }}
            />
            <TextField
              fullWidth
              variant="outlined"
              type={showPassword ? "text" : "password"}
              label={t("new_password_label")}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={busy}
              required
              margin="normal"
              helperText={t("password_min_length")}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Lock />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword(!showPassword)}
                      edge="end"
                    >
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            {errorMsg && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {errorMsg}
              </Alert>
            )}
            <Button
              fullWidth
              variant="contained"
              size="large"
              type="submit"
              disabled={busy || !code || !newPassword}
              className={styles.submitButton}
              startIcon={busy && <CircularProgress size={20} />}
              sx={{ mt: 2 }}
            >
              {busy ? t("resetting") : t("reset_password_button")}
            </Button>
            <Button
              fullWidth
              variant="text"
              disabled={busy}
              onClick={() => {
                setStep(0);
                setCode("");
                setNewPassword("");
                setErrorMsg("");
                setInfoMsg("");
              }}
              sx={{ mt: 1 }}
            >
              {t("change_identifier")}
            </Button>
          </form>
        )}
      </Paper>
    </Container>
  );
}

export default ForgotPassword;
