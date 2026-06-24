import React, { useState } from "react";
import { Badge, Tabs, Tab, Button } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { t } from "../i18n";
import UserAvatar, { displayName } from "./common/UserAvatar.jsx";
import styles from "../pages/network/network.module.css";

function useCurrentUser() {
    const [me, setMe] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("user") || "null");
        } catch {
            return null;
        }
    });
    React.useEffect(() => {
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
            const parsed = JSON.parse(raw || "{}");
            updater(parsed);
            localStorage.setItem("user", JSON.stringify(parsed));
            window.dispatchEvent(new Event("user-updated"));
        } catch (e) {
            console.error("Failed to patch me:", e);
        }
    };

    const handleFollow = async () => {
        if (busy || !me || !target) return;
        setBusy(true);
        try {
            const endpoint = `/users/follow/${target.id}`;
            const method = following ? "DELETE" : "POST";
            const response = await fetch(`${process.env.REACT_APP_API_BASE || ''}${endpoint}`, {
                method,
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${localStorage.getItem("token")}`
                }
            });
            
            if (!response.ok) throw new Error("Follow/unfollow failed");
            
            patchMe((draft) => {
                if (!draft.following) draft.following = [];
                if (following) {
                    draft.following = draft.following.filter(id => String(id) !== String(target.id));
                } else {
                    draft.following.push(target.id);
                }
            });
            
            if (onChanged) onChanged();
        } catch (error) {
            console.error("Follow/unfollow failed:", error);
        } finally {
            setBusy(false);
        }
    };

    return (
        <Button
            size="small"
            variant={following ? "outlined" : "contained"}
            onClick={handleFollow}
            disabled={busy}
            sx={{
                borderRadius: '20px',
                textTransform: 'none',
                fontSize: '11px',
                padding: '3px 12px',
                minWidth: '70px'
            }}
        >
            {busy ? (following ? "..." : "...") : (following ? t("unfollow") : t("follow"))}
        </Button>
    );
}

export default function MyConnections({ 
    user, 
    following, 
    followers, 
    showMessageButton = true,
    onFollowChange,
    showTabs = true,
    compact = false,
    mobileOnly = false
}) {
    const navigate = useNavigate();
    const me = useCurrentUser();
    const [activeTab, setActiveTab] = useState(0);
    const isOwnProfile = me?.id === user?.id;

    const handleMessage = (targetUser) => {
        navigate(`/users/${targetUser.id}?tab=chat`);
    };

    const handleFollowChange = () => {
        if (onFollowChange) onFollowChange();
    };

    // Calculate counts consistently across all modes
    const getFollowingCount = () => following.length; // Only show resolved users
    const getFollowersCount = () => followers.length; // Only show resolved users

    // Mobile only mode - just show the stats row (only if NOT compact)
    if (mobileOnly && !compact) {
        return (
            <div className={styles.followStatsRow}>
                <div
                    className={`${styles.followStat} ${styles.clickableFollowStat}`}
                    onClick={() => {
                        // Could open modal or navigate to full connections
                        navigate(`/users/${user.id}?tab=connections`);
                    }}
                >
                    <span className={styles.followStatNumber}>
                        {getFollowingCount()}
                    </span>
                    <span className={styles.followStatLabel}>
                        {t("following") || "Following"}
                    </span>
                </div>
                <div
                    className={`${styles.followStat} ${styles.clickableFollowStat}`}
                    onClick={() => {
                        // Could open modal or navigate to full connections
                        navigate(`/users/${user.id}?tab=connections`);
                    }}
                >
                    <span className={styles.followStatNumber}>
                        {getFollowersCount()}
                    </span>
                    <span className={styles.followStatLabel}>
                        {t("followers") || "Followers"}
                    </span>
                </div>
            </div>
        );
    }

    if (compact) {
        // Compact version for user details page
        const followingCount = getFollowingCount();
        const followersCount = getFollowersCount();
        
        return (
            <div className={styles.sidebarCard}>
                <h3 className={styles.sidebarTitle}>
                    <span>👥</span>
                    {t("myConnections")}
                </h3>
                <div className={styles.connectionsList}>
                    {followingCount > 0 && (
                        <div style={{ marginBottom: '16px' }}>
                            <h4 style={{ fontSize: '14px', margin: '0 0 8px 0', color: '#666' }}>
                                {t("following")} ({followingCount})
                            </h4>
                            {following.slice(0, 10).map((u) => (
                                <div key={u.id} className={styles.connectionItem} onClick={() => navigate(`/users/${u.id}`)}>
                                    <UserAvatar user={u} size={32} />
                                    <div className={styles.connectionInfo}>
                                        <div className={styles.connectionName}>{displayName(u)}</div>
                                        {u.role && <div className={styles.connectionRole}>{u.role}</div>}
                                    </div>
                                    {isOwnProfile && (
                                        <div onClick={(e) => e.stopPropagation()}>
                                            <FollowButton target={u} me={me} onChanged={handleFollowChange} />
                                        </div>
                                    )}
                                </div>
                            ))}
                            {followingCount > 10 && (
                                <div style={{ textAlign: 'center', marginTop: '8px' }}>
                                    <Button
                                        size="small"
                                        onClick={() => {
    if (compact) {
        navigate('/network');
    } else {
        setActiveTab(0);
    }
}}
                                        sx={{ textTransform: 'none', fontSize: '11px' }}
                                    >
                                        {t("view_all")} ({followingCount - 10} {t("more")})
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}
                    
                    {followersCount > 0 && (
                        <div>
                            <h4 style={{ fontSize: '14px', margin: '0 0 8px 0', color: '#666' }}>
                                {t("followers")} ({followersCount})
                            </h4>
                            {followers.slice(0, 10).map((u) => (
                                <div key={u.id} className={styles.connectionItem} onClick={() => navigate(`/users/${u.id}`)}>
                                    <UserAvatar user={u} size={32} />
                                    <div className={styles.connectionInfo}>
                                        <div className={styles.connectionName}>{displayName(u)}</div>
                                        {u.role && <div className={styles.connectionRole}>{u.role}</div>}
                                    </div>
                                    {showMessageButton && (
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            onClick={(e) => { e.stopPropagation(); handleMessage(u); }}
                                            sx={{
                                                borderRadius: '20px',
                                                textTransform: 'none',
                                                fontSize: '11px',
                                                padding: '3px 12px'
                                            }}
                                        >
                                            {t("message")}
                                        </Button>
                                    )}
                                </div>
                            ))}
                            {followersCount > 10 && (
                                <div style={{ textAlign: 'center', marginTop: '8px' }}>
                                    <Button
                                        size="small"
                                        onClick={() => {
    if (compact) {
        navigate('/network');
    } else {
        setActiveTab(1);
    }
}}
                                        sx={{ textTransform: 'none', fontSize: '11px' }}
                                    >
                                        {t("view_all")} ({followersCount - 10} {t("more")})
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}
                    
                    {followingCount === 0 && followersCount === 0 && (
                        <div className={styles.emptyState}>
                            <div className={styles.emptyIcon}>👥</div>
                            <p>{isOwnProfile ? t("noConnectionsYet") : t("userHasNoConnections")}</p>
                            {isOwnProfile && <small>{t("discoverToConnect")}</small>}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // Full version with tabs (for network page)
    const followingCount = getFollowingCount();
    const followersCount = getFollowersCount();

    return (
        <div className={styles.sidebarCard}>
            <h3 className={styles.sidebarTitle}>
                <span>👥</span>
                {t("myConnections")}
            </h3>
            {showTabs && !compact && (
                <Tabs
                    value={activeTab}
                    onChange={(e, v) => setActiveTab(v)}
                    variant="fullWidth"
                    sx={{
                        minHeight: '40px',
                        '& .MuiTab-root': {
                            minHeight: '40px',
                            fontSize: '13px',
                            textTransform: 'none'
                        }
                    }}
                >
                    <Tab
                        label={
                            <Badge badgeContent={followingCount} color="primary">
                                <span style={{ paddingRight: followingCount > 0 ? '8px' : '0' }}>{t("following")}</span>
                            </Badge>
                        }
                    />
                    <Tab
                        label={
                            <Badge badgeContent={followersCount} color="secondary">
                                <span style={{ paddingRight: followersCount > 0 ? '8px' : '0' }}>{t("followers")}</span>
                            </Badge>
                        }
                    />
                </Tabs>
            )}

            <div className={styles.connectionsList}>
                {activeTab === 0 && (
                    <>
                        {following.length === 0 && (
                            <div className={styles.emptyState}>
                                <div className={styles.emptyIcon}>🔍</div>
                                <p>{t("notFollowingAnyoneYet")}</p>
                                <small>{t("discoverToConnect")}</small>
                            </div>
                        )}
                        {following.map((u) => (
                            <div key={u.id} className={styles.connectionItem} onClick={() => navigate(`/users/${u.id}`)}>
                                <UserAvatar user={u} size={40} />
                                <div className={styles.connectionInfo}>
                                    <div className={styles.connectionName}>{displayName(u)}</div>
                                    {u.role && <div className={styles.connectionRole}>{u.role}</div>}
                                </div>
                                {isOwnProfile && (
                                    <div onClick={(e) => e.stopPropagation()}>
                                        <FollowButton target={u} me={me} onChanged={handleFollowChange} />
                                    </div>
                                )}
                            </div>
                        ))}
                    </>
                )}
                {activeTab === 1 && (
                    <>
                        {followers.length === 0 && (
                            <div className={styles.emptyState}>
                                <div className={styles.emptyIcon}>👋</div>
                                <p>{t("noFollowersYet")}</p>
                                <small>{t("shareProfileGainFollowers")}</small>
                            </div>
                        )}
                        {followers.map((u) => (
                            <div key={u.id} className={styles.connectionItem} onClick={() => navigate(`/users/${u.id}`)}>
                                <UserAvatar user={u} size={40} />
                                <div className={styles.connectionInfo}>
                                    <div className={styles.connectionName}>{displayName(u)}</div>
                                    {u.role && <div className={styles.connectionRole}>{u.role}</div>}
                                </div>
                                {showMessageButton && (
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        onClick={(e) => { e.stopPropagation(); handleMessage(u); }}
                                        sx={{
                                            borderRadius: '20px',
                                            textTransform: 'none',
                                            fontSize: '11px',
                                            padding: '3px 12px'
                                        }}
                                    >
                                        {t("message")}
                                    </Button>
                                )}
                            </div>
                        ))}
                    </>
                )}
            </div>
        </div>
    );
}
