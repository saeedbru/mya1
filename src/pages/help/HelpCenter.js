import React, { useState, useEffect } from "react";
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Grid,
  TextField,
  InputAdornment,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Chip,
  Button,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
} from "@mui/material";
import {
  Search,
  ExpandMore,
  QuestionAnswer,
  Settings,
  Group,
  Assignment,
  Build,
  Dashboard,
  Email,
  Phone,
  Chat,
} from "@mui/icons-material";
import styles from "./HelpCenter.module.css";
import { t } from "../../i18n";
import { apiFetch } from "../../utils/api";
import { setTitle } from "../../utils/title";

function HelpCenter() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [emailForm, setEmailForm] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [sendingEmail, setSendingEmail] = useState(false);

  // Dynamic title: A1 – Help
  useEffect(() => {
    setTitle(t("help") || "Help");
  }, []);

  const handleEmailDialogOpen = () => {
    setEmailDialogOpen(true);
  };

  const handleEmailDialogClose = () => {
    setEmailDialogOpen(false);
    setEmailForm({
      name: "",
      email: "",
      subject: "",
      message: "",
    });
  };

  const handleEmailFormChange = (field, value) => {
    setEmailForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSendEmail = async () => {
    if (
      !emailForm.name ||
      !emailForm.email ||
      !emailForm.subject ||
      !emailForm.message
    ) {
      alert(t("fillAllFields") || "Please fill all fields");
      return;
    }

    setSendingEmail(true);
    try {
      const response = await apiFetch("/support/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: emailForm.name,
          email: emailForm.email,
          subject: emailForm.subject,
          message: emailForm.message,
          timestamp: new Date().toISOString(),
        }),
      });

      if (response.ok) {
        alert(
          t("emailSentSuccess") ||
            "Email sent successfully! We'll get back to you soon."
        );
        handleEmailDialogClose();
      } else {
        alert(t("emailSendError") || "Failed to send email. Please try again.");
      }
    } catch (error) {
      alert(t("emailSendError") || "Failed to send email. Please try again.");
    } finally {
      setSendingEmail(false);
    }
  };

  const categories = [
    {
      id: "all",
      label: t("helpCategoryAll") || "All Topics",
      icon: <Dashboard />,
    },
    {
      id: "projects",
      label: t("projects") || "Projects",
      icon: <Assignment />,
    },
    { id: "users", label: t("users") || "Users", icon: <Group /> },
    { id: "settings", label: t("settings") || "Settings", icon: <Settings /> },
    { id: "tools", label: t("tools") || "Tools", icon: <Build /> },
  ];

  const faqs = [
    {
      category: "projects",
      question: t("helpFaqCreateProjectQ") || "How do I create a new project?",
      answer:
        t("helpFaqCreateProjectA") ||
        "To create a new project, go to the Projects page and click the 'New Project' button. Fill out the project creation form and set the start and end dates.",
    },
    {
      category: "projects",
      question:
        t("helpFaqAddTeamQ") || "How can I add team members to a project?",
      answer:
        t("helpFaqAddTeamA") ||
        "In the project details page, find the 'Team Members' section and click 'Add Member'. Then select the users you want to add.",
    },
    {
      category: "users",
      question: t("helpFaqEditProfileQ") || "How do I edit my profile?",
      answer:
        t("helpFaqEditProfileA") ||
        "Go to your profile page and click the 'Edit Profile' button. You can change personal information, profile picture, and privacy settings.",
    },
    {
      category: "users",
      question: t("helpFaqChangePasswordQ") || "How do I change my password?",
      answer:
        t("helpFaqChangePasswordA") ||
        "Go to account settings, select the 'Security' section, and click 'Change Password'. Enter your current password and new password.",
    },
    {
      category: "settings",
      question: t("helpFaqNotificationsQ") || "How do I manage notifications?",
      answer:
        t("helpFaqNotificationsA") ||
        "In Settings, select the 'Notifications' section. You can enable or disable different types of notifications and set how you receive them.",
    },
    {
      category: "tools",
      question: t("helpFaqUseToolsQ") || "How do I use the available tools?",
      answer:
        t("helpFaqUseToolsA") ||
        "Go to the Tools page and select the tool you want. Each tool has its own usage guide available on the tool details page.",
    },
    {
      category: "projects",
      question:
        t("helpFaqProjectProgressQ") || "How do I see project progress?",
      answer:
        t("helpFaqProjectProgressA") ||
        "In the project details page, progress charts and project statistics are displayed. You can also generate detailed reports.",
    },
    {
      category: "users",
      question:
        t("helpFaqConnectUsersQ") || "How do I connect with other users?",
      answer:
        t("helpFaqConnectUsersA") ||
        "You can use the Messages section, comments in projects, or contact users through their profile pages.",
    },
  ];

  const filteredFAQs = faqs.filter((faq) => {
    const matchesCategory =
      selectedCategory === "all" || faq.category === selectedCategory;
    const matchesSearch =
      searchQuery === "" ||
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const contactOptions = [
    {
      title: t("helpContactEmail") || "Email Support",
      description: t("helpContactEmailDesc") || "Response within 24 hours",
      icon: <Email />,
      action: "brumandfar@gmail.com",
      type: "email",
    },
    {
      title: t("helpContactPhone") || "Phone Support",
      description: t("helpContactPhoneDesc") || "Immediate support",
      icon: <Phone />,
      action: "+989133419424",
      type: "phone",
    },
    {
      title: t("helpContactChat") || "Live Chat",
      description:
        t("helpContactChatDesc") || "Instant response during business hours",
      icon: <Chat />,
      action: t("helpStartChat") || "Start Chat",
      type: "chat",
    },
  ];

  return (
    <Box className={styles.helpContainer}>
      <Container maxWidth="lg" className={styles.container}>
        <Box className={styles.header}>
          <Typography variant="h3" className={styles.pageTitle}>
            {t("helpCenter") || "Help Center"}
          </Typography>
          <Typography variant="h6" className={styles.pageSubtitle}>
            {t("helpCenterSubtitle") ||
              "Find answers to your questions or contact support"}
          </Typography>
        </Box>

        {/* Search Bar */}
        <Paper className={styles.searchSection}>
          <TextField
            fullWidth
            placeholder={
              t("helpSearchPlaceholder") || "Search for your question..."
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search />
                </InputAdornment>
              ),
            }}
            className={styles.searchInput}
          />
        </Paper>

        {/* Categories */}
        <Box className={styles.categoriesSection}>
          <Typography variant="h5" className={styles.sectionTitle}>
            {t("helpCategories") || "Topic Categories"}
          </Typography>
          <Box className={styles.categories}>
            {categories.map((category) => (
              <Chip
                key={category.id}
                label={category.label}
                icon={category.icon}
                clickable
                color={selectedCategory === category.id ? "primary" : "default"}
                onClick={() => setSelectedCategory(category.id)}
                className={styles.categoryChip}
              />
            ))}
          </Box>
        </Box>

        <Grid container spacing={4}>
          {/* FAQ Section */}
          <Grid item xs={12} md={8}>
            <Typography variant="h5" className={styles.sectionTitle}>
              {t("helpFAQ") || "Frequently Asked Questions"}
            </Typography>
            <Box className={styles.faqSection}>
              {filteredFAQs.length > 0 ? (
                filteredFAQs.map((faq, index) => (
                  <Accordion key={index} className={styles.faqItem}>
                    <AccordionSummary
                      expandIcon={<ExpandMore />}
                      className={styles.faqQuestion}
                    >
                      <Box className={styles.questionContent}>
                        <QuestionAnswer className={styles.questionIcon} />
                        <Typography variant="subtitle1">
                          {faq.question}
                        </Typography>
                      </Box>
                    </AccordionSummary>
                    <AccordionDetails className={styles.faqAnswer}>
                      <Typography>{faq.answer}</Typography>
                    </AccordionDetails>
                  </Accordion>
                ))
              ) : (
                <Paper className={styles.noResults}>
                  <Typography variant="h6" color="textSecondary">
                    {t("helpNoResults") || "No results found"}
                  </Typography>
                  <Typography color="textSecondary">
                    {t("helpNoResultsDesc") ||
                      "Please try different keywords or change the category"}
                  </Typography>
                </Paper>
              )}
            </Box>
          </Grid>

          {/* Contact Support */}
          <Grid item xs={12} md={4}>
            <Typography variant="h5" className={styles.sectionTitle}>
              {t("helpContactSupport") || "Contact Support"}
            </Typography>
            <Box className={styles.contactSection}>
              {contactOptions.map((option, index) => (
                <Card key={index} className={styles.contactCard}>
                  <CardContent className={styles.contactContent}>
                    <Box className={styles.contactHeader}>
                      <Box className={styles.contactIcon}>{option.icon}</Box>
                      <Box>
                        <Typography
                          variant="h6"
                          className={styles.contactTitle}
                        >
                          {option.title}
                        </Typography>
                        <Typography
                          variant="body2"
                          color="textSecondary"
                          className={styles.contactDescription}
                        >
                          {option.description}
                        </Typography>
                      </Box>
                    </Box>
                    <Button
                      variant="outlined"
                      fullWidth
                      className={styles.contactButton}
                      onClick={() => {
                        if (option.type === "email") {
                          handleEmailDialogOpen();
                        } else if (option.type === "phone") {
                          window.location.href = `tel:${option.action}`;
                        } else if (option.type === "chat") {
                          alert(
                            t("helpChatSoon") ||
                              "Live chat will be available soon"
                          );
                        }
                      }}
                    >
                      {option.action}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </Box>

            {/* Quick Tips */}
            <Box className={styles.tipsSection}>
              <Typography variant="h6" className={styles.tipsTitle}>
                {t("helpQuickTips") || "Quick Tips"}
              </Typography>
              <Paper className={styles.tipsContent}>
                <Typography variant="body2" className={styles.tip}>
                  💡{" "}
                  {t("helpTip1") || "Use keyboard shortcuts for faster access"}
                </Typography>
                <Typography variant="body2" className={styles.tip}>
                  📱{" "}
                  {t("helpTip2") ||
                    "Mobile version of the platform is available"}
                </Typography>
                <Typography variant="body2" className={styles.tip}>
                  🔔{" "}
                  {t("helpTip3") ||
                    "Enable notifications to stay updated with the latest news"}
                </Typography>
                <Typography variant="body2" className={styles.tip}>
                  👥{" "}
                  {t("helpTip4") ||
                    "Use team features for better collaboration"}
                </Typography>
              </Paper>
            </Box>
          </Grid>
        </Grid>

        {/* Email Dialog */}
        <Dialog
          open={emailDialogOpen}
          onClose={handleEmailDialogClose}
          maxWidth="sm"
          fullWidth
          PaperProps={{
            style: {
              backgroundColor: "#1f2830",
              color: "#e0e0e0",
              border: "1px solid #2f3b45",
            },
          }}
        >
          <DialogTitle>
            <Typography variant="h6" style={{ color: "#e0e0e0" }}>
              {t("contactSupport") || "Contact Support"}
            </Typography>
          </DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label={t("name") || "Name"}
                  value={emailForm.name}
                  onChange={(e) =>
                    handleEmailFormChange("name", e.target.value)
                  }
                  variant="outlined"
                  InputLabelProps={{ style: { color: "#9db2c7" } }}
                  InputProps={{
                    style: {
                      color: "#e0e0e0",
                      backgroundColor: "#2f3b45",
                      borderRadius: "8px",
                    },
                  }}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      "& fieldset": { borderColor: "#2f3b45" },
                      "&:hover fieldset": { borderColor: "#3a99f8" },
                      "&.Mui-focused fieldset": { borderColor: "#3a99f8" },
                    },
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label={t("email") || "Email"}
                  type="email"
                  value={emailForm.email}
                  onChange={(e) =>
                    handleEmailFormChange("email", e.target.value)
                  }
                  variant="outlined"
                  InputLabelProps={{ style: { color: "#9db2c7" } }}
                  InputProps={{
                    style: {
                      color: "#e0e0e0",
                      backgroundColor: "#2f3b45",
                      borderRadius: "8px",
                    },
                  }}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      "& fieldset": { borderColor: "#2f3b45" },
                      "&:hover fieldset": { borderColor: "#3a99f8" },
                      "&.Mui-focused fieldset": { borderColor: "#3a99f8" },
                    },
                  }}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label={t("subject") || "Subject"}
                  value={emailForm.subject}
                  onChange={(e) =>
                    handleEmailFormChange("subject", e.target.value)
                  }
                  variant="outlined"
                  InputLabelProps={{ style: { color: "#9db2c7" } }}
                  InputProps={{
                    style: {
                      color: "#e0e0e0",
                      backgroundColor: "#2f3b45",
                      borderRadius: "8px",
                    },
                  }}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      "& fieldset": { borderColor: "#2f3b45" },
                      "&:hover fieldset": { borderColor: "#3a99f8" },
                      "&.Mui-focused fieldset": { borderColor: "#3a99f8" },
                    },
                  }}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label={t("message") || "Message"}
                  multiline
                  rows={4}
                  value={emailForm.message}
                  onChange={(e) =>
                    handleEmailFormChange("message", e.target.value)
                  }
                  variant="outlined"
                  InputLabelProps={{ style: { color: "#9db2c7" } }}
                  InputProps={{
                    style: {
                      color: "#e0e0e0",
                      backgroundColor: "#2f3b45",
                      borderRadius: "8px",
                    },
                  }}
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      "& fieldset": { borderColor: "#2f3b45" },
                      "&:hover fieldset": { borderColor: "#3a99f8" },
                      "&.Mui-focused fieldset": { borderColor: "#3a99f8" },
                    },
                  }}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button
              onClick={handleEmailDialogClose}
              sx={{
                color: "#9db2c7",
                "&:hover": { backgroundColor: "rgba(157, 178, 199, 0.1)" },
              }}
            >
              {t("cancel") || "Cancel"}
            </Button>
            <Button
              onClick={handleSendEmail}
              disabled={sendingEmail}
              variant="contained"
              sx={{
                background: "linear-gradient(135deg, #3a99f8 0%, #1976d2 100%)",
                "&:hover": {
                  background:
                    "linear-gradient(135deg, #1976d2 0%, #3a99f8 100%)",
                },
              }}
            >
              {sendingEmail ? (
                <>
                  <CircularProgress size={20} sx={{ mr: 1, color: "white" }} />
                  {t("sending") || "Sending..."}
                </>
              ) : (
                t("send") || "Send"
              )}
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Box>
  );
}
export default HelpCenter;
