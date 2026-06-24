import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getPostContent } from "../../i18n";
import styles from "./App.module.css";
import "../../utils/authDebug";
import AdSlot from "../../components/common/AdSlot";
import { getAPIBaseURL } from "../../utils/config";
import SlideshowManager from "../../components/admin/SlideshowManager";
import AdsManager from "../../components/admin/AdsManager";
import UserAvatar, {
  displayName as getUserDisplayName,
} from "../../components/common/UserAvatar";
import LikeComments from "../../components/interactions/LikeComments";
import PostMedia from "../../components/media/PostMedia";
import PopularPosts from "../../components/posts/PopularPosts";
import { apiFetch } from "../../utils/api";
import {
  Button,
  Box,
  Typography,
  Grid,
  Card,
  CardContent,
  Chip,
  Paper,
  IconButton,
  Container,
  Stack,
  CircularProgress,
} from "@mui/material";
import {
  Person as PersonIcon,
  EmojiObjects as AIIcon,
  Settings as SettingsIcon,
  AddCircleOutline as AddIcon,
  AccountTree as ProjectIcon,
  AssignmentTurnedIn as ActivityIcon,
  Inventory as ResourceIcon,
  Message as MessageIcon,
  PostAdd as PostAddIcon,
  Login as LoginIcon,
  PersonAdd as PersonAddIcon,
  AutoAwesome as SparkleIcon,
  QueryStats as AnalyticsIcon,
  AutoGraph as GraphIcon,
} from "@mui/icons-material";
import { setTitle } from "../../utils/title";
import { useMediaQuery } from "@mui/material";

const API_BASE = getAPIBaseURL();

export default function App() {
  const [slideshowImages, setSlideshowImages] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [userStats, setUserStats] = useState({
    projects: 0,
    activities: 0,
    resources: 0,
    users: 0,
  });
  const [showSlideshowManager, setShowSlideshowManager] = useState(false);
  const [showAdsManager, setShowAdsManager] = useState(false);
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const currentLocale = i18n.language;
  const isSmall = useMediaQuery('(max-width:600px)');

  // Dynamic title: A1 – Home
  useEffect(() => {
    setTitle(t("home") || t("dashboard") || "Home");
  }, []);

  // Get current user
  const user = useMemo(() => {
    try {
      const u = JSON.parse(localStorage.getItem("user") || "{}");
      return u;
    } catch {
      return {};
    }
  }, []);
  const isAdmin = user?.role?.toLowerCase() === "admin";

  // Fetch current user profile
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token || !user?.id) return;

        const response = await fetch(`${API_BASE}/public/users/${user.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const userData = await response.json();
          setCurrentUser(userData);
          localStorage.setItem("user", JSON.stringify(userData));
        }
      } catch (err) {
        console.error("Error fetching current user:", err);
      }
    };
    fetchCurrentUser();
  }, [user?.id]);

  // Fetch slideshow images
  useEffect(() => {
    const fetchSlideshow = async () => {
      try {
        const response = await fetch(`${API_BASE}/slideshow?t=${Date.now()}`);
        const data = await response.json();
        setSlideshowImages(data);
      } catch (err) {
        console.error("Error fetching slideshow:", err);
      }
    };
    fetchSlideshow();
  }, []);

  // Fetch user statistics
  useEffect(() => {
    const fetchUserStats = async () => {
      if (!user?.email) return;
      try {
        const token = localStorage.getItem("token");
        const headers = { Authorization: `Bearer ${token}` };

        const [
          projectsRes,
          activitysRes,
          resourcesRes,
          usersRes,
        ] = await Promise.all([
          fetch(`${API_BASE}/projects`, { headers }),
          fetch(`${API_BASE}/activitys`, { headers }),
          fetch(`${API_BASE}/resources`, { headers }),
          fetch(`${API_BASE}/users`, { headers }),
        ]);

        const projects = projectsRes.ok ? await projectsRes.json() : [];
        const activitys = activitysRes.ok ? await activitysRes.json() : [];
        const resources = resourcesRes.ok ? await resourcesRes.json() : [];
        const usersData = usersRes.ok ? await usersRes.json() : [];

        // Show all site statistics
        setUserStats({
          projects: projects.length,
          activities: activitys.length,
          resources: resources.length,
          users: Array.isArray(usersData) ? usersData.length : (usersData.total || 0),
        });
      } catch (err) {
        console.error("Error fetching user stats:", err);
      }
    };
    fetchUserStats();
  }, [user?.email, user?.id]);

  const getAvatarSrc = () => {
    if (!currentUser) return null;
    const avatar = currentUser.avatarThumb || currentUser.avatar;
    if (!avatar) return null;

    let fullPath = null;
    if (avatar.startsWith("http")) {
      fullPath = avatar;
    } else if (avatar.startsWith("/uploads/")) {
      fullPath = `${API_BASE}${avatar}`;
    } else if (avatar.includes("/uploads/")) {
      fullPath = avatar;
    } else {
      fullPath = `${API_BASE}/uploads/${avatar}`;
    }

    return fullPath;
  };

  const displayName =
    currentUser?.name ||
    currentUser?.username ||
    user?.username ||
    user?.email ||
    t("user");

  // Get greeting based on time of day
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t("good_morning");
    if (hour < 18) return t("good_afternoon");
    return t("good_evening");
  };

  const isRTL = currentLocale === "fa";

  return (
    <Container
      maxWidth={false}
      className={styles.appContainer}
      dir={isRTL ? "rtl" : "ltr"}
    >
      {/* Welcome Header and Slideshow Row */}
      <Grid container spacing={3} className={styles.mainGrid}>
        {/* Welcome Section */}
        <Grid item xs={12} md={4}>
          <Paper elevation={0} className={styles.welcomeCard}>
            {user?.id ? (
              // Authenticated user content
              <>
                {/* Top two-thirds - User image */}
                <Box className={styles.userAvatarArea}>
                  {getAvatarSrc() ? (
                    <img
                      src={getAvatarSrc()}
                      alt="User Avatar"
                      className={styles.userAvatarImage}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <Box className={styles.avatarPlaceholder}>
                      <PersonIcon className={styles.avatarIcon} />
                    </Box>
                  )}
                </Box>

                {/* Bottom one-third - Text and buttons */}
                <Box className={styles.welcomeContent}>
                  <Box className={styles.welcomeTextCenter}>
                    <Typography variant="h5" className={styles.welcomeTitle}>
                      {getGreeting()} {displayName}
                    </Typography>
                    <Typography
                      variant="body2"
                      className={styles.welcomeSubtitle}
                    >
                      {t("welcome_back")}
                    </Typography>
                  </Box>
                  <Box className={styles.actionButtons}>
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={<AddIcon />}
                      onClick={() => {
                        navigate("/addproject");
                        setTimeout(
                          () => window.scrollTo({ top: 0, behavior: "smooth" }),
                          50
                        );
                      }}
                      className={styles.primaryActionBtn}
                      sx={{
                        minWidth: "auto",
                        "& .MuiButton-startIcon": {
                          marginRight: isRTL ? 0 : "6px",
                          marginLeft: isRTL ? "6px" : 0,
                        },
                      }}
                    >
                      {t("project")}
                    </Button>
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={<MessageIcon />}
                      onClick={() => navigate("/messages")}
                      className={styles.primaryActionBtn}
                      sx={{
                        minWidth: "auto",
                        "& .MuiButton-startIcon": {
                          marginRight: isRTL ? 0 : "6px",
                          marginLeft: isRTL ? "6px" : 0,
                        },
                      }}
                    >
                      {t("message")}
                    </Button>
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={<PostAddIcon />}
                      onClick={() => navigate("/posts")}
                      className={styles.primaryActionBtn}
                      sx={{
                        minWidth: "auto",
                        "& .MuiButton-startIcon": {
                          marginRight: isRTL ? 0 : "6px",
                          marginLeft: isRTL ? "6px" : 0,
                        },
                      }}
                    >
                      {t("post")}
                    </Button>
                  </Box>
                </Box>
              </>
            ) : (
              // Guest user content
              <>
                {/* Top two-thirds - Welcome message for guests */}
                <Box className={styles.userAvatarArea}>
                  <Box className={styles.guestWelcomeArea}>
                    <PersonAddIcon className={styles.guestIcon} />
                    <Typography variant="h6" className={styles.guestTitle}>
                      {t("welcomeToA1")}
                    </Typography>
                    <Typography
                      variant="body2"
                      className={styles.guestSubtitle}
                    >
                      {t("joinOurCommunity")}
                    </Typography>
                  </Box>
                </Box>

                {/* Bottom one-third - Login/Register buttons */}
                <Box className={styles.welcomeContent}>
                  <Box className={styles.guestActionButtons}>
                    <Button
                      variant="contained"
                      size="medium"
                      fullWidth
                      startIcon={<LoginIcon />}
                      onClick={() => navigate("/login")}
                      className={styles.loginBtn}
                      sx={{
                        "& .MuiButton-startIcon": {
                          marginRight: isRTL ? 0 : "8px",
                          marginLeft: isRTL ? "8px" : 0,
                        },
                      }}
                    >
                      {t("login")}
                    </Button>
                    <Button
                      variant="outlined"
                      size="medium"
                      fullWidth
                      startIcon={<PersonAddIcon />}
                      onClick={() => navigate("/register")}
                      className={styles.registerBtn}
                      sx={{
                        "& .MuiButton-startIcon": {
                          marginRight: isRTL ? 0 : "8px",
                          marginLeft: isRTL ? "8px" : 0,
                        },
                      }}
                    >
                      {t("register")}
                    </Button>
                  </Box>
                </Box>
              </>
            )}

            {/* Decorative background elements */}
            <Box
              sx={{
                position: "absolute",
                top: -50,
                right: -50,
                width: 200,
                height: 200,
                borderRadius: "50%",
                bgcolor: "rgba(255,255,255,0.1)",
                zIndex: -1,
              }}
            />
            <Box
              sx={{
                position: "absolute",
                bottom: -30,
                left: -30,
                width: 150,
                height: 150,
                borderRadius: "50%",
                bgcolor: "rgba(255,255,255,0.08)",
                zIndex: -1,
              }}
            />
          </Paper>
        </Grid>

        {/* Slideshow Section */}
        <Grid item xs={12} md={8} sx={{ position: "relative" }}>
          <Box className={styles.slideshowBox}>
            <AdSlot
              images={slideshowImages}
              height={isSmall ? 260 : 450}
              intervalMs={8000}
              fit="contain"
            />
          </Box>
          {isAdmin && (
            <IconButton
              onClick={() => setShowSlideshowManager(true)}
              className={styles.settingsIconBtn}
              sx={{
                position: "absolute",
                top: 32,
                right: 20,
                zIndex: 1000,
                backgroundColor: "rgba(255, 255, 255, 0.98)",
                backdropFilter: "blur(10px)",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
                border: "1px solid rgba(255, 255, 255, 0.3)",
                width: 48,
                height: 48,
                "&:hover": {
                  backgroundColor: "white",
                  transform: "scale(1.05)",
                  boxShadow: "0 6px 16px rgba(0, 0, 0, 0.2)",
                },
              }}
            >
              <SettingsIcon sx={{ fontSize: 24, color: "#333" }} />
            </IconButton>
          )}
        </Grid>
      </Grid>
      <Grid container spacing={3}>
        {/* Main Content - Social Feed */}
        <Grid item xs={12} md={8}>
          {/* Social Feed - Posts */}
          <Paper elevation={1} sx={{ borderRadius: 3, overflow: "hidden" }}>
            <Box
              sx={{
                p: 3,
                borderBottom: 1,
                borderColor: "divider",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Box>
                  <Typography variant="h6" fontWeight="bold">
                    {t("trending_posts")}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {t("popular_content")}
                  </Typography>
                </Box>
                <Button
                  component={Link}
                  to="/posts"
                  variant="outlined"
                  size="small"
                >
                  {t("view_all")}
                </Button>
              </Box>
            </Box>
            <PopularPosts limit={6} />
          </Paper>
        </Grid>

        {/* Sidebar */}
        <Grid item xs={12} md={4}>
          {/* All Contributions Stats */}
          <Paper elevation={1} sx={{ p: 3, mb: 3, borderRadius: 3 }}>
            <Typography
              variant="h6"
              fontWeight="bold"
              gutterBottom
              sx={{ mb: 2 }}
            >
              {t("all_contributions")}
            </Typography>
            <Stack spacing={2}>
              <Box>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mb: 0.5,
                  }}
                >
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    fontWeight="500"
                  >
                    {t("users")}
                  </Typography>
                  <Chip
                    label={userStats.users}
                    size="small"
                    sx={{ bgcolor: "#9c27b0", color: "white" }}
                  />
                </Box>
                <Box
                  sx={{
                    height: 8,
                    bgcolor: "grey.200",
                    borderRadius: 1,
                    overflow: "hidden",
                  }}
                >
                  <Box
                    sx={{
                      height: "100%",
                      width: `${Math.min((userStats.users / 10) * 100, 100)}%`,
                      bgcolor: "#9c27b0",
                    }}
                  />
                </Box>
              </Box>
              <Box>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mb: 0.5,
                  }}
                >
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    fontWeight="500"
                  >
                    {t("projects")}
                  </Typography>
                  <Chip
                    label={userStats.projects}
                    size="small"
                    color="primary"
                  />
                </Box>
                <Box
                  sx={{
                    height: 8,
                    bgcolor: "grey.200",
                    borderRadius: 1,
                    overflow: "hidden",
                  }}
                >
                  <Box
                    sx={{
                      height: "100%",
                      width: `${Math.min(
                        (userStats.projects / 10) * 100,
                        100
                      )}%`,
                      bgcolor: "primary.main",
                    }}
                  />
                </Box>
              </Box>
              <Box>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mb: 0.5,
                  }}
                >
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    fontWeight="500"
                  >
                    {t("activities")}
                  </Typography>
                  <Chip
                    label={userStats.activities}
                    size="small"
                    color="secondary"
                  />
                </Box>
                <Box
                  sx={{
                    height: 8,
                    bgcolor: "grey.200",
                    borderRadius: 1,
                    overflow: "hidden",
                  }}
                >
                  <Box
                    sx={{
                      height: "100%",
                      width: `${Math.min(
                        (userStats.activities / 10) * 100,
                        100
                      )}%`,
                      bgcolor: "secondary.main",
                    }}
                  />
                </Box>
              </Box>
              <Box>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mb: 0.5,
                  }}
                >
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    fontWeight="500"
                  >
                    {t("resources")}
                  </Typography>
                  <Chip label={userStats.resources} size="small" color="info" />
                </Box>
                <Box
                  sx={{
                    height: 8,
                    bgcolor: "grey.200",
                    borderRadius: 1,
                    overflow: "hidden",
                  }}
                >
                  <Box
                    sx={{
                      height: "100%",
                      width: `${Math.min(
                        (userStats.resources / 10) * 100,
                        100
                      )}%`,
                      bgcolor: "info.main",
                    }}
                  />
                </Box>
              </Box>
            </Stack>
          </Paper>{" "}
          {/* Quick Actions */}
          <Paper elevation={1} sx={{ p: 3, borderRadius: 3, mb: 3 }}>
            <Typography
              variant="h6"
              fontWeight="bold"
              gutterBottom
              sx={{ mb: 2 }}
            >
              {t("Add New Content")}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              {t("Add New Content Subtitle")}
            </Typography>

            {/* Level 1: Project */}
            <Box sx={{ mb: 3 }}>
              <Typography
                variant="caption"
                color="primary"
                fontWeight="bold"
                sx={{ mb: 1, display: "block" }}
              >
                1. {t("startHere")}
              </Typography>
              <Card
                sx={{
                  p: 2.5,
                  cursor: "pointer",
                  textAlign: "center",
                  transition: "all 0.3s",
                  border: "2px solid",
                  borderColor: "primary.main",
                  "&:hover": {
                    transform: "translateY(-4px)",
                    boxShadow: 4,
                    bgcolor: "primary.main",
                    color: "white",
                    "& .MuiSvgIcon-root": { color: "white" },
                  },
                }}
                onClick={() => {
                  navigate("/addproject");
                  setTimeout(
                    () => window.scrollTo({ top: 0, behavior: "smooth" }),
                    50
                  );
                }}
              >
                <ProjectIcon
                  sx={{ fontSize: 48, mb: 1, color: "primary.main" }}
                />
                <Typography variant="body1" fontWeight="bold">
                  {t("project")}
                </Typography>
              </Card>
            </Box>

            {/* Level 2: Activity */}
            <Box
              sx={{
                mb: 3,
                pl: 2,
                borderLeft: "3px solid",
                borderColor: "divider",
              }}
            >
              <Typography
                variant="caption"
                color="secondary"
                fontWeight="bold"
                sx={{ mb: 1, display: "block" }}
              >
                2. {t("thenAdd")}
              </Typography>
              <Card
                sx={{
                  p: 2,
                  cursor: "pointer",
                  textAlign: "center",
                  transition: "all 0.3s",
                  "&:hover": {
                    transform: "translateY(-4px)",
                    boxShadow: 4,
                    bgcolor: "secondary.main",
                    color: "white",
                    "& .MuiSvgIcon-root": { color: "white" },
                  },
                }}
                onClick={() => {
                  navigate("/addactivity");
                  setTimeout(
                    () => window.scrollTo({ top: 0, behavior: "smooth" }),
                    50
                  );
                }}
              >
                <ActivityIcon
                  sx={{ fontSize: 40, mb: 1, color: "secondary.main" }}
                />
                <Typography variant="body2" fontWeight="bold">
                  {t("activity")}
                </Typography>
              </Card>
            </Box>

            {/* Level 3: Resources */}
            <Box
              sx={{ pl: 4, borderLeft: "3px solid", borderColor: "divider" }}
            >
              <Typography
                variant="caption"
                color="text.secondary"
                fontWeight="bold"
                sx={{ mb: 1, display: "block" }}
              >
                3. {t("finallyIntroduce")}
              </Typography>
              <Card
                sx={{
                  p: 1.5,
                  cursor: "pointer",
                  textAlign: "center",
                  transition: "all 0.3s",
                  "&:hover": {
                    transform: "translateY(-4px)",
                    boxShadow: 4,
                    bgcolor: "info.main",
                    color: "white",
                    "& .MuiSvgIcon-root": { color: "white" },
                  },
                }}
                onClick={() => {
                  navigate("/addresource");
                  setTimeout(
                    () => window.scrollTo({ top: 0, behavior: "smooth" }),
                    50
                  );
                }}
              >
                <ResourceIcon
                  sx={{ fontSize: 32, mb: 0.5, color: "info.main" }}
                />
                <Typography
                  variant="caption"
                  fontWeight="bold"
                  sx={{ fontSize: "0.7rem" }}
                >
                  {t("Resources")}
                </Typography>
              </Card>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* AI Future Vision Banner - Bottom Section (Mobile responsive) */}
      <Box
        sx={{
          mt: 3,
          mb: 3,
          display: { xs: "block", md: "none" }, // Only show on mobile
        }}
      >
        <Paper
          elevation={1}
          sx={{
            background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            color: "white",
            borderRadius: 3,
            position: "relative",
            overflow: "hidden",
            minHeight: { xs: 180, sm: 200 },
          }}
        >
          <Box
            sx={{
              position: "relative",
              zIndex: 1,
              height: "100%",
              display: "flex",
              alignItems: "center",
              p: { xs: 2, sm: 3 }, // Better mobile padding
            }}
          >
            {/* Content Section */}
            <Box sx={{ flex: 1 }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: { xs: 1.5, sm: 2 },
                }}
              >
                <Box
                  sx={{
                    bgcolor: "rgba(255,255,255,0.2)",
                    borderRadius: "50%",
                    p: { xs: 1, sm: 1.5 },
                    display: "flex",
                    flexShrink: 0,
                  }}
                >
                  <AIIcon sx={{ fontSize: { xs: 24, sm: 32 } }} />
                </Box>
                <Box sx={{ flex: 1, pr: 1 }}>
                  <Typography
                    variant="h6"
                    fontWeight="bold"
                    sx={{
                      mb: 1,
                      fontSize: { xs: "1.1rem", sm: "1.25rem" },
                    }}
                  >
                    {t("ai_powered_future")}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      opacity: 0.95,
                      fontSize: { xs: "0.8rem", sm: "0.85rem" },
                      mb: 1.5,
                      lineHeight: 1.4,
                      pr: 1, // Padding from right edge
                    }}
                  >
                    {t("ai_description")}
                  </Typography>
                  <Box
                    sx={{
                      display: "flex",
                      gap: { xs: 2, sm: 3 },
                      flexWrap: "wrap",
                      pr: 1, // Padding from right edge
                    }}
                  >
                    <Box
                      sx={{ display: "flex", alignItems: "center", gap: 0.7 }}
                    >
                      <SparkleIcon
                        sx={{ fontSize: { xs: 16, sm: 18 }, opacity: 0.95 }}
                      />
                      <Typography
                        variant="caption"
                        sx={{
                          opacity: 0.95,
                          fontSize: { xs: "0.7rem", sm: "0.8rem" },
                        }}
                      >
                        {t("ai_smart")}
                      </Typography>
                    </Box>
                    <Box
                      sx={{ display: "flex", alignItems: "center", gap: 0.7 }}
                    >
                      <AnalyticsIcon
                        sx={{ fontSize: { xs: 16, sm: 18 }, opacity: 0.95 }}
                      />
                      <Typography
                        variant="caption"
                        sx={{
                          opacity: 0.95,
                          fontSize: { xs: "0.7rem", sm: "0.8rem" },
                        }}
                      >
                        {t("ai_analytics")}
                      </Typography>
                    </Box>
                    <Box
                      sx={{ display: "flex", alignItems: "center", gap: 0.7 }}
                    >
                      <GraphIcon
                        sx={{ fontSize: { xs: 16, sm: 18 }, opacity: 0.95 }}
                      />
                      <Typography
                        variant="caption"
                        sx={{
                          opacity: 0.95,
                          fontSize: { xs: "0.7rem", sm: "0.8rem" },
                        }}
                      >
                        {t("ai_insights")}
                      </Typography>
                    </Box>
                  </Box>
                </Box>
              </Box>
            </Box>
          </Box>

          {/* Background decoration */}
          <Box
            sx={{
              position: "absolute",
              top: { xs: -20, sm: -30 },
              right: { xs: -20, sm: -30 },
              width: { xs: 80, sm: 120 },
              height: { xs: 80, sm: 120 },
              borderRadius: "50%",
              bgcolor: "rgba(255,255,255,0.08)",
              zIndex: 0,
            }}
          />
          <Box
            sx={{
              position: "absolute",
              bottom: { xs: -15, sm: -20 },
              left: { xs: -15, sm: -20 },
              width: { xs: 60, sm: 80 },
              height: { xs: 60, sm: 80 },
              borderRadius: "50%",
              bgcolor: "rgba(255,255,255,0.05)",
              zIndex: 0,
            }}
          />
        </Paper>
      </Box>

      {/* Sponsored Ads - Full Width Bottom Section */}
      <Box sx={{ mt: 4, mb: 3 }}>
        <Paper
          elevation={1}
          sx={{
            borderRadius: 3,
            overflow: "hidden",
            position: "relative",
            minHeight: 200,
          }}
        >
          <Box
            sx={{
              position: "relative",
              minHeight: 200,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AdSlot height={200} fit="contain" />
          </Box>
          {isAdmin && (
            <IconButton
              size="small"
              onClick={() => setShowAdsManager(true)}
              sx={{
                position: "absolute",
                top: 12,
                right: 12,
                bgcolor: "rgba(255,255,255,0.95)",
                backdropFilter: "blur(10px)",
                "&:hover": { bgcolor: "white", transform: "scale(1.05)" },
                transition: "all 0.2s",
                boxShadow: 2,
                zIndex: 10,
              }}
              title="مدیریت تبلیغات"
            >
              <SettingsIcon fontSize="small" />
            </IconButton>
          )}
        </Paper>
      </Box>

      {/* Admin Modals */}
      {showSlideshowManager && (
        <SlideshowManager
          open={showSlideshowManager}
          onClose={() => setShowSlideshowManager(false)}
          onUpdate={() => {
            const fetchSlideshow = async () => {
              try {
                const response = await fetch(
                  `${API_BASE}/slideshow?t=${Date.now()}`
                );
                const data = await response.json();
                setSlideshowImages(data);
              } catch (err) {
                console.error("Error fetching slideshow:", err);
              }
            };
            fetchSlideshow();
          }}
        />
      )}
      {showAdsManager && (
        <AdsManager
          open={showAdsManager}
          onClose={() => setShowAdsManager(false)}
        />
      )}
    </Container>
  );
}
