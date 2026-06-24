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
  Email,
  Phone,
  ArrowBack,
} from "@mui/icons-material";

function SignUp() {
  const navigate = useNavigate();
  const locale = getLocale();
  const isFa = locale === "fa";
  const [step, setStep] = useState(0); // 0: enter info, 1: verify OTP
  const [formData, setFormData] = useState({
    email: "",
    mobile: "",
    username: "",
    name: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // Dynamic title: A1 – Sign Up
  useEffect(() => {
    setTitle(t("signup") || t("sign_up") || "Sign Up");
  }, []);

  const handleChange = (field) => (e) => {
    setFormData({ ...formData, [field]: e.target.value });
  };

  const register = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setInfoMsg("");
    setBusy(true);
    try {
      const res = await apiFetch(
        "/auth/register",
        {
          method: "POST",
          ...withJson(formData),
        },
        { retryOn401: false }
      );
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errorKey = j.error || "registration_failed";
        throw new Error(errorKey);
      }

      setStep(1);
      const where = [j?.masked?.email, j?.masked?.mobile]
        .filter(Boolean)
        .join(" / ");
      setInfoMsg(where ? t("signup_otp_sent_to", { destination: where }) : t("signup_otp_sent"));
    } catch (err) {
      const errorKey = err.message || "registration_failed";
      setErrorMsg(t(errorKey));
    } finally {
      setBusy(false);
    }
  };

  const verifySignup = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setBusy(true);
    try {
      const res = await apiFetch(
        "/auth/otp/verify",
        {
          method: "POST",
          ...withJson({ user: formData.email || formData.mobile, code: otpCode }),
        },
        { retryOn401: false }
      );
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errorKey = j.error || "otp_invalid";
        throw new Error(errorKey);
      }

      // Login successful
      localStorage.setItem("token", j.token);
      localStorage.setItem("user", JSON.stringify(j.user));
      setInfoMsg(t("signup_success"));
      setTimeout(() => navigate("/"), 1500);
    } catch (err) {
      const errorKey = err.message || "otp_invalid";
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
            {t("signup_title")}
          </Typography>
          <Stepper activeStep={step} sx={{ mb: 3 }}>
            <Step>
              <StepLabel>{t("signup_step_info")}</StepLabel>
            </Step>
            <Step>
              <StepLabel>{t("signup_step_verify")}</StepLabel>
            </Step>
          </Stepper>
        </Box>

        {step === 0 && (
          <form onSubmit={register}>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
              {t("signup_instruction")}
            </Typography>
            
            <TextField
              fullWidth
              variant="outlined"
              size="small"
              label={t("signup_email_label")}
              type="email"
              value={formData.email}
              onChange={handleChange("email")}
              disabled={busy}
              margin="normal"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Email />
                  </InputAdornment>
                ),
              }}
            />

            <TextField
              fullWidth
              variant="outlined"
              size="small"
              label={t("signup_mobile_label")}
              value={formData.mobile}
              onChange={handleChange("mobile")}
              disabled={busy}
              margin="normal"
              helperText={t("signup_email_or_mobile_required")}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Phone />
                  </InputAdornment>
                ),
              }}
            />

            <TextField
              fullWidth
              variant="outlined"
              size="small"
              label={t("signup_username_label")}
              value={formData.username}
              onChange={handleChange("username")}
              disabled={busy}
              margin="normal"
              helperText={t("signup_username_optional")}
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
              label={t("signup_name_label")}
              value={formData.name}
              onChange={handleChange("name")}
              disabled={busy}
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
              label={t("signup_password_label")}
              value={formData.password}
              onChange={handleChange("password")}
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
              disabled={busy || (!formData.email && !formData.mobile)}
              className={styles.submitButton}
              startIcon={busy && <CircularProgress size={20} />}
              sx={{ mt: 2 }}
            >
              {busy ? t("signup_registering") : t("signup_button")}
            </Button>
          </form>
        )}

        {step === 1 && (
          <form onSubmit={verifySignup}>
            {infoMsg && (
              <Alert severity="info" sx={{ mb: 2 }}>
                {infoMsg}
              </Alert>
            )}
            <TextField
              fullWidth
              variant="outlined"
              size="small"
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
              <Alert severity="error" sx={{ mt: 2 }}>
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
              startIcon={busy && <CircularProgress size={20} />}
              sx={{ mt: 2 }}
            >
              {busy ? t("otp_verifying") : t("signup_verify_button")}
            </Button>
            <Button
              fullWidth
              variant="text"
              disabled={busy}
              onClick={() => {
                setStep(0);
                setOtpCode("");
                setErrorMsg("");
                setInfoMsg("");
              }}
              sx={{ mt: 1 }}
            >
              {t("signup_back_to_form")}
            </Button>
          </form>
        )}
      </Paper>
    </Container>
  );
}

export default SignUp;
