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
  Tabs,
  Tab,
  Alert,
  InputAdornment,
  IconButton,
  CircularProgress,
  Container,
} from "@mui/material";
import {
  Visibility,
  VisibilityOff,
  Login as LoginIcon,
  Lock,
  Person,
  Sms,
} from "@mui/icons-material";

function Login({ onLoginSuccess }) {
  const navigate = useNavigate();
  const locale = getLocale();
  const isFa = locale === "fa";
  const [mode, setMode] = useState(0); // 0: password, 1: otp
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [step, setStep] = useState("idle");
  const [infoMsg, setInfoMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (stored) setUser(JSON.parse(stored));
  }, []);

  // Dynamic title: A1 – Login
  useEffect(() => {
    setTitle(t("login") || t("login_title") || "Login");
  }, []);

  const finishLogin = (token, userObj) => {
    if (!token || !userObj) return;

    // Clear any existing data first
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    // Set new login data
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(userObj));

    // Dispatch custom event to notify other components
    window.dispatchEvent(new Event("auth-changed"));

    setUser(userObj);
    if (onLoginSuccess) onLoginSuccess(userObj);

    // Force page reload to ensure clean state
    window.location.href = "/";
  };
  const doPasswordLogin = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setBusy(true);
    try {
      const res = await apiFetch(
        "/auth/login",
        {
          method: "POST",
          ...withJson({ user: identifier, password }),
        },
        { retryOn401: false }
      );
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      finishLogin(data.token, data.user);
    } catch (err) {
      console.error("Login error:", err);
      setErrorMsg(t("login_failed"));
    } finally {
      setBusy(false);
    }
  };

  const requestOtp = async () => {
    setErrorMsg("");
    setInfoMsg("");
    setBusy(true);
    try {
      const res = await apiFetch(
        "/auth/otp/request",
        {
          method: "POST",
          ...withJson({ user: identifier }),
        },
        { retryOn401: false }
      );
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
      setStep("codeSent");
      const where = [j?.masked?.email, j?.masked?.mobile]
        .filter(Boolean)
        .join(" / ");
      setInfoMsg(
        where ? t("otp_sent_to", { destination: where }) : t("otp_sent")
      );
    } catch (err) {
      setErrorMsg(t("otp_send_failed"));
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setBusy(true);
    try {
      const res = await apiFetch(
        "/auth/otp/verify",
        {
          method: "POST",
          ...withJson({ user: identifier, code: otpCode }),
        },
        { retryOn401: false }
      );
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
      finishLogin(j.token, j.user);
    } catch (err) {
      setErrorMsg(t("otp_invalid"));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("token");
    setUser(null);
  };

  return (
    <Container
      maxWidth="sm"
      className={styles.loginContainer}
      dir={isFa ? "rtl" : "ltr"}
    >
      <Paper elevation={6} className={styles.loginPaper}>
        <Box className={styles.loginHeader}>
          <LoginIcon className={styles.loginIcon} />
          <Typography variant="h4" component="h1" className={styles.loginTitle}>
            {user
              ? t("login_welcome_user", {
                  username:
                    user?.username || user?.name || t("login_user_default"),
                })
              : t("login_title")}
          </Typography>
        </Box>

        {!user ? (
          <Box>
            <Tabs
              value={mode}
              onChange={(e, newValue) => {
                setMode(newValue);
                setStep("idle");
                setOtpCode("");
                setErrorMsg("");
                setInfoMsg("");
              }}
              centered
              className={styles.loginTabs}
            >
              <Tab icon={<Lock />} label={t("login_password_tab")} />
              <Tab icon={<Sms />} label={t("login_otp_tab")} />
            </Tabs>

            <Box className={styles.loginFormContainer}>
              {mode === 0 && (
                <form onSubmit={doPasswordLogin}>
                  <TextField
                    fullWidth
                    variant="outlined"
                    size="small"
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
                  <TextField
                    fullWidth
                    variant="outlined"
                    size="small"
                    type={showPassword ? "text" : "password"}
                    label={t("login_password_label")}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={busy}
                    required
                    margin="normal"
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
                    <Alert severity="error" className={styles.alert}>
                      {errorMsg}
                    </Alert>
                  )}
                  <Button
                    fullWidth
                    variant="contained"
                    size="large"
                    type="submit"
                    disabled={busy}
                    className={styles.submitButton}
                    startIcon={
                      busy ? <CircularProgress size={20} /> : <LoginIcon />
                    }
                  >
                    {busy ? t("login_logging_in") : t("login_button")}
                  </Button>
                  <Button
                    fullWidth
                    variant="text"
                    size="small"
                    onClick={() => navigate("/forgot-password")}
                    sx={{ mt: 1 }}
                  >
                    {t("forgot_password")}
                  </Button>
                  <Button
                    fullWidth
                    variant="outlined"
                    size="medium"
                    onClick={() => navigate("/signup")}
                    sx={{ mt: 2 }}
                  >
                    {t("signup_link")}
                  </Button>
                </form>
              )}

              {mode === 1 && (
                <Box>
                  <TextField
                    fullWidth
                    variant="outlined"
                    label={t("login_identifier_label")}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    disabled={busy || step === "codeSent"}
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
                  {step !== "codeSent" ? (
                    <Button
                      fullWidth
                      variant="contained"
                      size="large"
                      onClick={requestOtp}
                      disabled={busy || !identifier}
                      className={styles.submitButton}
                      startIcon={
                        busy ? <CircularProgress size={20} /> : <Sms />
                      }
                    >
                      {busy ? t("otp_sending") : t("otp_send_button")}
                    </Button>
                  ) : (
                    <form onSubmit={verifyOtp}>
                      {infoMsg && (
                        <Alert severity="info" className={styles.alert}>
                          {infoMsg}
                        </Alert>
                      )}
                      <TextField
                        fullWidth
                        variant="outlined"
                        label={t("otp_code_label")}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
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
                      {errorMsg && (
                        <Alert severity="error" className={styles.alert}>
                          {errorMsg}
                        </Alert>
                      )}
                      <Button
                        fullWidth
                        variant="contained"
                        size="large"
                        type="submit"
                        disabled={busy || !otpCode}
                        className={styles.submitButton}
                        startIcon={
                          busy ? <CircularProgress size={20} /> : <LoginIcon />
                        }
                      >
                        {busy ? t("otp_verifying") : t("otp_verify_button")}
                      </Button>
                      <Button
                        fullWidth
                        variant="text"
                        disabled={busy}
                        onClick={() => {
                          setStep("idle");
                          setOtpCode("");
                          setErrorMsg("");
                          setInfoMsg("");
                        }}
                        sx={{ mt: 1 }}
                      >
                        {t("otp_change_identifier")}
                      </Button>
                    </form>
                  )}
                </Box>
              )}
            </Box>
          </Box>
        ) : (
          <Box className={styles.loggedInBox}>
            <Typography variant="body1" gutterBottom>
              {t("login_logged_in")}
            </Typography>
            <Button
              variant="contained"
              color="error"
              size="large"
              onClick={handleLogout}
              fullWidth
            >
              {t("logout_button")}
            </Button>
          </Box>
        )}
      </Paper>
    </Container>
  );
}

export default Login;
