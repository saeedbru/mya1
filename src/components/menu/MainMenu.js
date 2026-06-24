import {
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  InputBase,
  Box,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Divider,
  Menu,
  MenuItem,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import MenuIcon from "@mui/icons-material/Menu";
import SettingsIcon from "@mui/icons-material/Settings";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutline";
import PeopleIcon from "@mui/icons-material/People";
import HomeIcon from "@mui/icons-material/Home";
import ArticleIcon from "@mui/icons-material/Article";
import FolderIcon from "@mui/icons-material/Folder";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import WorkIcon from "@mui/icons-material/Work";
import DirectionsRunIcon from "@mui/icons-material/DirectionsRun";
import CategoryIcon from "@mui/icons-material/Category";
import BuildIcon from "@mui/icons-material/Build";
import RoomServiceIcon from "@mui/icons-material/RoomService";
import styles from "./MainMenu.module.css";
import { Link } from "react-router-dom";
import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import MailIcon from "@mui/icons-material/Inbox";
import { getAPIBaseURL } from "../../utils/config";
import Badge from "@mui/material/Badge";
// Removed inline inbox dropdown dependencies after moving to dedicated page
import { apiFetch } from "../../utils/api";
import { t, getLocale } from "../../i18n";
import UserAvatar, {
  displayName as displayNameHelper,
} from "../common/UserAvatar.jsx";
import logoImage from "../../assets/images/logo.png";

function Navbar() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [inbox, setInbox] = useState([]);
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  });

  // Listen to localStorage changes
  useEffect(() => {
    const handleStorageChange = () => {
      try {
        const newUser = JSON.parse(localStorage.getItem("user") || "null");
        setUser(newUser);
      } catch {
        setUser(null);
      }
    };

    // Listen to storage events (from other tabs/windows)
    window.addEventListener("storage", handleStorageChange);

    // Custom event for same-tab localStorage changes
    window.addEventListener("auth-changed", handleStorageChange);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("auth-changed", handleStorageChange);
    };
  }, []);
  const [unreadDM, setUnreadDM] = useState(0);
  const mountedRef = useRef(true);
  useEffect(() => {
    // Listen for external login/role change events
    const handleStorage = (e) => {
      if (e.key === "user") {
        try {
          setUser(JSON.parse(e.newValue || "null"));
        } catch {
          setUser(null);
        }
      }
    };
    const handleUserUpdated = () => {
      try {
        setUser(JSON.parse(localStorage.getItem("user") || "null"));
      } catch {
        setUser(null);
      }
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener("user-updated", handleUserUpdated);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("user-updated", handleUserUpdated);
    };
  }, []);

  // Live unread DMs badge (poll conversations and sum unread)
  useEffect(() => {
    let mounted = true;
    const fetchUnread = async () => {
      try {
        if (!localStorage.getItem("token")) return;
        const res = await apiFetch("/messages/conversations");
        const data = await res.json();
        const total = Array.isArray(data)
          ? data.reduce((acc, c) => acc + (Number(c.unread) || 0), 0)
          : 0;
        if (mounted) setUnreadDM(total);
      } catch (_) {}
    };
    fetchUnread();
    const id = setInterval(fetchUnread, 10000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, []);

  const roleNormalized = (user?.role || "").trim().toLowerCase();
  const isAdmin = roleNormalized === "admin";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [contentsAnchorEl, setContentsAnchorEl] = useState(null);
  const contentsOpen = Boolean(contentsAnchorEl);

  const handleContentsClick = (event) => {
    setContentsAnchorEl(event.currentTarget);
  };

  const handleContentsClose = () => {
    setContentsAnchorEl(null);
  };

  const toggleMobile = (open) => () => setMobileOpen(!!open);

  // Periodic sync (in case other parts forget to dispatch event)
  useEffect(() => {
    const iv = setInterval(() => {
      try {
        const raw = localStorage.getItem("user");
        const parsed = raw ? JSON.parse(raw) : null;
        const norm = (parsed?.role || "").trim().toLowerCase();
        if ((parsed || user) && norm !== roleNormalized) {
          setUser(parsed);
        }
      } catch {
        /* ignore */
      }
    }, 4000);
    return () => clearInterval(iv);
  }, [roleNormalized, user]);

  // Fetch full user data including avatar from API
  useEffect(() => {
    const fetchUserAvatar = async () => {
      try {
        const localUser = JSON.parse(localStorage.getItem("user") || "null");
        if (!localUser?.id) return;

        const token = localStorage.getItem("token");
        if (!token) return;

        const res = await apiFetch(`/users/${localUser.id}`);
        if (!res.ok) return;

        const userData = await res.json();
        if (userData && (userData.avatar || userData.avatarThumb)) {
          // Update user state with avatar info
          setUser((prev) => ({
            ...prev,
            avatar: userData.avatar,
            avatarThumb: userData.avatarThumb,
            avatarUpdatedAt: userData.avatarUpdatedAt,
          }));

          // Also update localStorage
          const updatedUser = {
            ...localUser,
            avatar: userData.avatar,
            avatarThumb: userData.avatarThumb,
            avatarUpdatedAt: userData.avatarUpdatedAt,
          };
          localStorage.setItem("user", JSON.stringify(updatedUser));
        }
      } catch (err) {
        console.debug("[MainMenu] Failed to fetch user avatar:", err);
      }
    };

    fetchUserAvatar();
  }, []);

  if (process.env.NODE_ENV === "development" && !isAdmin) {
    // Helpful once per mount
    console.debug(
      "[MainMenu] User role detected:",
      user?.role,
      "→ normalized:",
      roleNormalized
    );
  }

  useEffect(() => {
    mountedRef.current = true;
    const fetchInbox = async () => {
      if (!localStorage.getItem("token")) return; // only for logged users
      try {
        const res = await apiFetch("/inbox", {
          method: "GET",
        });
        const data = await res.json();
        if (mountedRef.current) setInbox(Array.isArray(data) ? data : []);
      } catch (e) {
        // ignore
      }
    };
    fetchInbox();
    const id = setInterval(fetchInbox, 20000);
    return () => {
      mountedRef.current = false;
      clearInterval(id);
    };
  }, []);

  const handleInboxClick = () => {
    // navigate to inbox page
    window.location.href = "/inbox";
  };

  // Removed legacy inbox action handlers (accept/reject/update) after moving
  // full logic into dedicated InboxPage. This keeps navbar lean.

  const locale = getLocale();
  const isFa = locale === "fa";
  return (
    <div className={styles.navbar} dir={isFa ? "rtl" : "ltr"}>
      <AppBar position="fixed" color="default" className={styles.appbarCustom}>
        <Toolbar className={styles.toolbarCustom}>
          {/* Logo and search bar - leftmost section */}
          <Box className={styles.logoSearchWrapper}>
            <div className={styles.logo}>
              <Link to="/" className={`${styles.logoLink} clickable`}>
                <img
                  src={logoImage}
                  alt="A1 Platform"
                  className={styles.logoImage}
                />
              </Link>
            </div>
            {user && user.id != null ? (
              <Box className={styles.userChipWrapper}>
                <Link
                  to={`/users/${user.id}`}
                  className={`${styles.userChip} clickable`}
                  title={t("profile") || "Profile"}
                >
                  <UserAvatar user={user} size={32} />
                  <span className={styles.userName}>
                    {displayNameHelper(user)}
                  </span>
                </Link>
                <Box className={styles.menuIconWrapper}>
                  <button
                    onClick={async () => {
                      try {
                        // Call logout endpoint
                        await fetch(`${getAPIBaseURL()}/auth/logout`, {
                          method: "POST",
                          headers: {
                            Authorization: `Bearer ${localStorage.getItem(
                              "token"
                            )}`,
                            "Content-Type": "application/json",
                          },
                        });
                      } catch (e) {
                        console.log("Logout call failed, continuing...");
                      }

                      // Clear all authentication data
                      localStorage.removeItem("user");
                      localStorage.removeItem("token");
                      localStorage.clear(); // Clear all localStorage
                      sessionStorage.clear(); // Clear sessionStorage too

                      // Dispatch custom event to notify other components
                      window.dispatchEvent(new Event("auth-changed"));

                      // Force reload to login page
                      window.location.href = "/login";
                    }}
                    className={styles.authTextButton}
                  >
                    {t("logoutSubtitle") || "خروج"}
                  </button>
                </Box>
              </Box>
            ) : (
              <Box className={styles.menuIconWrapper}>
                <Link to="/login" className={styles.authTextButton}>
                  {t("loginSubtitle") || "ورود"}
                </Link>
              </Box>
            )}
            <Box className={styles.searchBox}>
              <SearchIcon />
              <InputBase
                placeholder={t("searchPlaceholder") || `${t("search")}...`}
                className={styles.searchInput}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === "Enter" && searchQuery.trim()) {
                    navigate(
                      `/search?q=${encodeURIComponent(searchQuery.trim())}`
                    );
                    setSearchQuery("");
                  }
                }}
              />
            </Box>
          </Box>

          {/* Icons - order from left to right: settings, inbox, messages, posts, network, home */}
          <Box className={styles.menuIcons}>
            {/* 1. Settings */}
            <Link to="/settings" className={styles.menuIconWrapper}>
              <IconButton
                aria-label="settings"
                title={t("settings")}
                className={styles.menuIconButton}
              >
                <SettingsIcon />
              </IconButton>
              <span className={styles.menuIconLabel}>{t("settings")}</span>
            </Link>
            {/* 2. Inbox */}
            <div className={styles.menuIconWrapper} onClick={handleInboxClick}>
              <IconButton
                aria-label={t("inbox")}
                title={t("inbox")}
                className={styles.menuIconButton}
              >
                <Badge
                  color="secondary"
                  badgeContent={
                    inbox.filter((i) => !i.readBy?.includes(user?.id)).length
                  }
                >
                  <MailIcon />
                </Badge>
              </IconButton>
              <span className={styles.menuIconLabel}>{t("inbox")}</span>
            </div>
            {/* 3. Messages */}
            <Link to="/messages" className={styles.menuIconWrapper}>
              <IconButton
                aria-label={t("messages")}
                title={t("messages")}
                className={styles.menuIconButton}
              >
                <Badge color="secondary" badgeContent={unreadDM}>
                  <ChatBubbleOutlineIcon />
                </Badge>
              </IconButton>
              <span className={styles.menuIconLabel}>{t("messages")}</span>
            </Link>
            {/* 4. Posts */}
            <Link to="/posts" className={styles.menuIconWrapper}>
              <IconButton
                aria-label={t("posts")}
                title={t("posts")}
                className={styles.menuIconButton}
              >
                <ArticleIcon />
              </IconButton>
              <span className={styles.menuIconLabel}>{t("posts")}</span>
            </Link>

            {/* 5. Contents Dropdown */}
            <div className={styles.menuIconWrapper}>
              <IconButton
                aria-controls={contentsOpen ? "contents-menu" : undefined}
                aria-haspopup="true"
                onClick={handleContentsClick}
                className={styles.menuIconButton}
                title={t("content")}
              >
                <FolderIcon />
                <KeyboardArrowDownIcon
                  style={{ fontSize: 16, marginLeft: 2 }}
                />
              </IconButton>
              <span className={styles.menuIconLabel}>{t("content")}</span>
              <Menu
                id="contents-menu"
                anchorEl={contentsAnchorEl}
                open={contentsOpen}
                onClose={handleContentsClose}
                anchorOrigin={{
                  vertical: "bottom",
                  horizontal: "center",
                }}
                transformOrigin={{
                  vertical: "top",
                  horizontal: "center",
                }}
                PaperProps={{
                  sx: {
                    backgroundColor: "#1f2830",
                    color: "#e0e0e0",
                    minWidth: 180,
                    mt: 1,
                    "& .MuiMenuItem-root": {
                      padding: "10px 20px",
                      "&:hover": {
                        backgroundColor: "#2a3442",
                      },
                    },
                  },
                }}
              >
                <MenuItem
                  component={Link}
                  to="/projects"
                  onClick={handleContentsClose}
                  sx={{ color: "#e0e0e0", textDecoration: "none" }}
                >
                  {t("projects")}
                </MenuItem>
                <MenuItem
                  component={Link}
                  to="/activitys"
                  onClick={handleContentsClose}
                  sx={{ color: "#e0e0e0", textDecoration: "none" }}
                >
                  {t("activities")}
                </MenuItem>
                <MenuItem
                  component={Link}
                  to="/resources"
                  onClick={handleContentsClose}
                  sx={{ color: "#e0e0e0", textDecoration: "none" }}
                >
                  {t("resources")}
                </MenuItem>
              </Menu>
            </div>

            {/* 6. Network */}
            <Link to="/network" className={styles.menuIconWrapper}>
              <IconButton
                aria-label={t("network")}
                title={t("network")}
                className={styles.menuIconButton}
              >
                <PeopleIcon />
              </IconButton>
              <span className={styles.menuIconLabel}>{t("network")}</span>
            </Link>

            {/* 7. Home */}
            <Link to="/" className={styles.menuIconWrapper}>
              <IconButton
                aria-label={t("home")}
                title={t("home")}
                className={styles.menuIconButton}
              >
                <HomeIcon />
              </IconButton>
              <span className={styles.menuIconLabel}>{t("home")}</span>
            </Link>
          </Box>

          {/* Hamburger menu for mobile */}
          <IconButton
            edge="start"
            color="inherit"
            aria-label="menu"
            className={styles.hamburgerButton}
            onClick={toggleMobile(true)}
          >
            <MenuIcon />
          </IconButton>
        </Toolbar>
      </AppBar>

      {/* Mobile Drawer */}
      <Drawer
        anchor="left"
        open={mobileOpen}
        onClose={toggleMobile(false)}
        PaperProps={{
          sx: { width: 250, backgroundColor: "#1f2830", color: "#e0e0e0" },
        }}
      >
        <Box role="presentation" onClick={toggleMobile(false)}>
          <Box sx={{ p: 2, textAlign: "center" }}>
            {user && user.id != null ? (
              <Link
                to={`/users/${user.id}`}
                style={{ textDecoration: "none", color: "inherit" }}
              >
                <UserAvatar user={user} size={48} />
                <span className={styles.userName}>
                  {displayNameHelper(user)}
                </span>
              </Link>
            ) : (
              <Link
                to="/login"
                style={{ textDecoration: "none", color: "inherit" }}
              >
                <AccountCircleIcon />
              </Link>
            )}
          </Box>
          <Divider sx={{ backgroundColor: "#37474f" }} />
          <List>
            <ListItemButton component={Link} to="/">
              <HomeIcon style={{ marginRight: 16 }} />
              <ListItemText primary={t("home")} />
            </ListItemButton>
            <ListItemButton component={Link} to="/settings">
              <SettingsIcon style={{ marginRight: 16 }} />
              <ListItemText primary={t("settings")} />
            </ListItemButton>
            <ListItemButton onClick={handleInboxClick}>
              <Badge
                color="secondary"
                badgeContent={
                  inbox.filter((i) => !i.readBy?.includes(user?.id)).length
                }
              >
                <MailIcon style={{ marginRight: 16 }} />
              </Badge>
              <ListItemText primary={t("inbox")} />
            </ListItemButton>
            <ListItemButton component={Link} to="/messages">
              <Badge color="secondary" badgeContent={unreadDM}>
                <ChatBubbleOutlineIcon style={{ marginRight: 16 }} />
              </Badge>
              <ListItemText primary={t("messages")} />
            </ListItemButton>
            <ListItemButton component={Link} to="/posts">
              <ArticleIcon style={{ marginRight: 16 }} />
              <ListItemText primary={t("posts")} />
            </ListItemButton>
            <ListItemButton component={Link} to="/network">
              <PeopleIcon style={{ marginRight: 16 }} />
              <ListItemText primary={t("network")} />
            </ListItemButton>

            {/* Contents Section */}
            <Divider sx={{ backgroundColor: "#37474f", margin: "8px 0" }} />
            <ListItemButton component={Link} to="/projects">
              <WorkIcon style={{ marginRight: 16 }} />
              <ListItemText primary={t("projects")} />
            </ListItemButton>
            <ListItemButton component={Link} to="/activitys">
              <DirectionsRunIcon style={{ marginRight: 16 }} />
              <ListItemText primary={t("activities")} />
            </ListItemButton>
            <ListItemButton component={Link} to="/materials">
              <CategoryIcon style={{ marginRight: 16 }} />
              <ListItemText primary={t("materials")} />
            </ListItemButton>
            <ListItemButton component={Link} to="/tools">
              <BuildIcon style={{ marginRight: 16 }} />
              <ListItemText primary={t("tools")} />
            </ListItemButton>
            <ListItemButton component={Link} to="/resources">
              <RoomServiceIcon style={{ marginRight: 16 }} />
              <ListItemText primary={t("resources")} />
            </ListItemButton>
          </List>
        </Box>
      </Drawer>
      {/* <Toolbar /> */}
    </div>
  );
}

export default Navbar;
