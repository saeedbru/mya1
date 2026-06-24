import React, { useEffect, useMemo, useState, useCallback } from "react";
import styles from "./network.module.css";
import { Button, TextField, Tabs, Tab, Badge, Chip } from "@mui/material";
import { apiFetch } from "../../utils/api";
import { t } from "../../i18n";
import { useNavigate } from "react-router-dom";
import UserAvatar, { displayName } from "../../components/common/UserAvatar.jsx";
import { setTitle } from "../../utils/title";
import MyConnections from "../../components/MyConnections.jsx";

function useCurrentUser() {
    const [me, setMe] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("user") || "null");
        } catch {
            return null;
        }
    });
    useEffect(() => {
        const onStorage = (e) => {
            if (e.key === "user") {
                try {
                    setMe(JSON.parse(e.newValue || "null"));
                } catch {
                    setMe(null);
                }
            }
        };
        const onUserUpdated = () => {
            try {
                setMe(JSON.parse(localStorage.getItem("user") || "null"));
            } catch {
                setMe(null);
            }
        };
        window.addEventListener("storage", onStorage);
        window.addEventListener("user-updated", onUserUpdated);
        return () => {
            window.removeEventListener("storage", onStorage);
            window.removeEventListener("user-updated", onUserUpdated);
        };
    }, []);
    return me;
}

function FollowButton({ target, me, onChanged }) {
    const following = Array.isArray(me?.following) && me.following.includes(target.id);
    const [busy, setBusy] = useState(false);
    const patchMe = (updater) => {
        try {
            const raw = localStorage.getItem("user");
            const cur = raw ? JSON.parse(raw) : (me || {});
            const next = updater({ ...(cur || {}) });
            localStorage.setItem("user", JSON.stringify(next));
            window.dispatchEvent(new Event("user-updated"));
        } catch { }
    };
    const handleToggle = async () => {
        if (!me || me.id === target.id || busy) return;
        setBusy(true);
        try {
            const endpoint = `/users/follow/${target.id}`;
            const method = following ? "DELETE" : "POST";
            await apiFetch(endpoint, { method });
            patchMe((draft) => {
                const list = Array.isArray(draft.following) ? draft.following : [];
                if (following) {
                    draft.following = list.filter((id) => id !== target.id);
                } else {
                    draft.following = [...list, target.id];
                }
                return draft;
            });
            onChanged?.();
        } catch { }
        finally { setBusy(false); }
    };
    return (
        <Button
            size="small"
            variant={following ? "outlined" : "contained"}
            onClick={(e) => {
                e.stopPropagation();
                handleToggle();
            }}
            disabled={busy}
            sx={{
                borderRadius: '20px',
                textTransform: 'none',
                fontSize: '12px',
                padding: '4px 14px',
                ...(following ? {
                    borderColor: '#9bb7db',
                    color: '#9bb7db',
                    '&:hover': {
                        borderColor: '#e74c3c',
                        color: '#e74c3c',
                        background: 'rgba(231, 76, 60, 0.1)'
                    }
                } : {
                    background: '#31506a',
                    color: '#e0e0e0',
                    '&:hover': {
                        background: '#415564'
                    }
                })
            }}
        >
            {following ? t("unfollow") : t("follow")}
        </Button>
    );
}

function UserCard({ u, me, onChanged, onMessage, showRole = true, compact = false }) {
    const navigate = useNavigate();
    const openProfile = () => {
        if (!u?.id) return;
        navigate(`/users/${u.id}`);
    };

    const isFollowing = Array.isArray(me?.following) && me.following.includes(u.id);

    return (
        <div className={styles.userCard} onClick={openProfile}>
            <div className={styles.cardContent}>
                <div className={styles.avatarSection}>
                    <UserAvatar user={u} size={compact ? 48 : 64} />
                    {isFollowing && (
                        <div className={styles.followingBadge}>
                            <span>✓</span>
                        </div>
                    )}
                </div>
                <div className={styles.userInfo}>
                    <h3 className={styles.userName}>{displayName(u)}</h3>
                    {showRole && u.role && (
                        <Chip
                            label={u.role}
                            size="small"
                            sx={{
                                height: '20px',
                                fontSize: '11px',
                                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                color: 'white'
                            }}
                        />
                    )}
                    {u.bio && !compact && (
                        <p className={styles.userBio}>
                            {String(u.bio).slice(0, 100)}{String(u.bio).length > 100 ? "…" : ""}
                        </p>
                    )}
                    <div className={styles.userStats}>
                        <span className={styles.stat}>
                            <span className={styles.statIcon}>👥</span>
                            <span>{Array.isArray(u.followers) ? u.followers.length : 0} followers</span>
                        </span>
                        <span className={styles.stat}>
                            <span className={styles.statIcon}>📊</span>
                            <span>{Array.isArray(u.following) ? u.following.length : 0} following</span>
                        </span>
                    </div>
                </div>
            </div>
            <div className={styles.cardActions} onClick={(e) => e.stopPropagation()}>
                <FollowButton target={u} me={me} onChanged={onChanged} />
                <Button
                    size="small"
                    variant="outlined"
                    onClick={(e) => { e.stopPropagation(); onMessage?.(u); }}
                    disabled={me?.id === u.id}
                    sx={{
                        borderRadius: '20px',
                        textTransform: 'none',
                        fontSize: '12px',
                        padding: '4px 14px'
                    }}
                >
                    💬 {t("message")}
                </Button>
            </div>
        </div>
    );
}

export default function NetworkPage() {
    // Set dynamic title
    useEffect(() => { setTitle(t("network") || "Network"); }, []);
    const me = useCurrentUser();
    const navigate = useNavigate();
    const [users, setUsers] = useState([]);
    const [suggestQuery, setSuggestQuery] = useState("");
    const [activeTab, setActiveTab] = useState(0);

    const reloadUsers = useCallback(async () => {
        try {
            const res = await apiFetch("/users/public");
            const data = await res.json();
            // Handle both array and {items: [...]} response formats
            const userArray = Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : []);
            setUsers(userArray);
            // Optionally refresh me from list
            if (me && userArray) {
                const fresh = userArray.find((u) => u.id === me.id || (u.email && me.email && u.email.toLowerCase() === me.email.toLowerCase()));
                if (fresh) {
                    localStorage.setItem("user", JSON.stringify(fresh));
                    window.dispatchEvent(new Event("user-updated"));
                }
            }
        } catch (_) { }
    }, [me]);

    useEffect(() => { reloadUsers(); }, [reloadUsers]);

    // Suggestion list filtered by query
    const suggestList = useMemo(() => {
        const base = (users || []).filter(
            (u) => u.id !== me?.id && !(me?.following || []).includes(u.id)
        );
        const q = (suggestQuery || "").trim().toLowerCase();
        const filtered = !q
            ? base
            : base.filter(
                (u) =>
                    (u.name || "").toLowerCase().includes(q) ||
                    (u.email || "").toLowerCase().includes(q) ||
                    (u.username || "").toLowerCase().includes(q)
            );
        return filtered.slice(0, 20);
    }, [users, me, suggestQuery]);

    const following = useMemo(() => {
        const ids = new Set(me?.following || []);
        const filtered = users.filter((u) => ids.has(u.id));
        return filtered;
    }, [users, me]);

    const followers = useMemo(() => {
        const ids = new Set(me?.followers || []);
        const filtered = users.filter((u) => ids.has(u.id));
        return filtered;
    }, [users, me]);

    const followingCount = me?.following?.length || 0;
    const followersCount = me?.followers?.length || 0;

    const handleMessage = (user) => {
        navigate('/messages', { state: { selectedUser: user } });
    };

    return (
        <div className={styles.networkPage}>
            {/* Header Section */}
            <div className={styles.pageHeader}>
                <div className={styles.headerContent}>
                    <div className={styles.headerLeft}>
                        <h1 className={styles.pageTitle}>
                            <span className={styles.titleIcon}>🌐</span>
                            {t("myNetwork")}
                        </h1>
                        <p className={styles.pageSubtitle}>
                            {t("networkSubtitle")}
                        </p>
                    </div>
                    <div className={styles.headerStats}>
                        <div className={styles.statCard}>
                            <div className={styles.statValue}>{following.length}</div>
                            <div className={styles.statLabel}>{t("following")}</div>
                        </div>
                        <div className={styles.statCard}>
                            <div className={styles.statValue}>{followers.length}</div>
                            <div className={styles.statLabel}>{t("followers")}</div>
                        </div>
                        <div className={styles.statCard}>
                            <div className={styles.statValue}>{users.length}</div>
                            <div className={styles.statLabel}>{t("totalUsers")}</div>
                        </div>
                    </div>
                </div>
            </div>
            {/* Main Content */}
            <div className={styles.contentWrapper}>
                {/* Sidebar */}
                <aside className={styles.sidebar}>
                    <MyConnections 
                        user={me} 
                        following={following} 
                        followers={followers}
                        showMessageButton={true}
                        onFollowChange={reloadUsers}
                        compact={false}
                    />
                </aside>

                <main className={styles.mainContent}>
                    <div className={styles.contentSection}>
                        <h2 className={styles.sectionTitle}>
                            <span className={styles.titleIcon}>✨</span>
                            {t("discoverPeople")}
                        </h2>
                        <TextField
                            size="small"
                            placeholder={t("searchByNameEmailUsername")}
                            value={suggestQuery}
                            onChange={(e) => setSuggestQuery(e.target.value)}
                            sx={{
                                width: '300px',
                                '& .MuiOutlinedInput-root': {
                                    borderRadius: '24px',
                                    background: '#2b333a',
                                    color: '#e0e0e0',
                                    '& fieldset': {
                                        borderColor: '#2f3b45'
                                    },
                                    '&:hover fieldset': {
                                        borderColor: '#415564'
                                    },
                                    '&.Mui-focused fieldset': {
                                        borderColor: '#31506a'
                                    }
                                },
                                '& .MuiInputBase-input': {
                                    color: '#e0e0e0',
                                    '&::placeholder': {
                                        color: '#7a8fa8',
                                        opacity: 1
                                    }
                                }
                            }}
                            InputProps={{
                                startAdornment: <span style={{ marginRight: '8px' }}>🔍</span>
                            }}
                        />
                    </div>

                    {suggestList.length === 0 ? (
                        <div className={styles.emptyState} style={{ padding: '60px 20px' }}>
                            <div className={styles.emptyIcon}>🎯</div>
                            <p>{t("noUsersFound")}</p>
                            <small>{t("tryAdjustingSearch")}</small>
                        </div>
                    ) : (
                        <div className={styles.usersGrid}>
                            {suggestList.map((u) => (
                                <UserCard
                                    key={u.id}
                                    u={u}
                                    me={me}
                                    onChanged={reloadUsers}
                                    showRole={true}
                                    onMessage={handleMessage}
                                />
                            ))}
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}

// Dynamic title for Network page
export function useNetworkTitle() {
    useEffect(() => {
        setTitle(t("network") || "Network");
    }, []);
}