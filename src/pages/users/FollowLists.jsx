import React, { useEffect, useMemo, useState } from "react";
import styles from "./userDetails.module.css";
import { t } from "../../i18n";
import { displayName } from "../../components/common/UserAvatar.jsx";
import { getAPIBaseURL } from "../../utils/config";

function useMe() {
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
        const onUpdated = () => {
            try {
                setMe(JSON.parse(localStorage.getItem("user") || "null"));
            } catch {
                setMe(null);
            }
        };
        window.addEventListener("storage", onStorage);
        window.addEventListener("user-updated", onUpdated);
        return () => {
            window.removeEventListener("storage", onStorage);
            window.removeEventListener("user-updated", onUpdated);
        };
    }, []);
    return me;
}

export default function FollowLists({ user, allUsers = [], initialLimit = 10 }) {
    const me = useMe();
    const byId = useMemo(() => {
        const m = new Map();
        (allUsers || []).forEach((u) => {
            if (u && u.id != null) m.set(String(u.id), u);
        });
        return m;
    }, [allUsers]);

    const resolveUsers = (ids) => {
        const arr = Array.isArray(ids) ? ids : [];
        const out = [];
        const seen = new Set();
        arr.forEach((id) => {
            const key = String(id);
            if (!key || seen.has(key)) return;
            seen.add(key);
            const u = byId.get(key);
            // Only include users that exist in allUsers (filter out deleted users)
            if (u) {
                out.push(u);
            }
        });
        return out;
    };
    // Build optimistic following/followers ids first
    const uid = user?.id != null ? String(user.id) : null;
    const meId = me?.id != null ? String(me.id) : null;
    const baseFollowingIds = Array.isArray(user?.following) ? user.following : [];
    const baseFollowerIds = Array.isArray(user?.followers) ? user.followers : [];
    // If viewing own profile, prefer live 'me.following' for instant update
    const effectiveFollowingIds = uid && meId && uid === meId && Array.isArray(me?.following)
        ? me.following
        : baseFollowingIds;
    // For followers: if viewing someone else, and my following contains them, optimistically add me to their followers; if not, remove me
    let effectiveFollowerSet = new Set((baseFollowerIds || []).map((x) => String(x)));
    if (uid && meId && uid !== meId) {
        const iFollow = Array.isArray(me?.following) && me.following.includes(user.id);
        if (iFollow) effectiveFollowerSet.add(meId);
        else effectiveFollowerSet.delete(meId);
    }
    const effectiveFollowerIds = Array.from(effectiveFollowerSet);

    const following = resolveUsers(effectiveFollowingIds);
    const followers = resolveUsers(effectiveFollowerIds);

    const [showAllFollowing, setShowAllFollowing] = useState(false);
    const [showAllFollowers, setShowAllFollowers] = useState(false);
    const followingShown = showAllFollowing ? following : following.slice(0, initialLimit);
    const followersShown = showAllFollowers ? followers : followers.slice(0, initialLimit);

    const renderUserRow = (u) => {
        const apiBase = getAPIBaseURL();
        const name = displayName(u) || (u.id != null ? `User ${u.id}` : "User");
        const href = u.id != null ? `/users/${u.id}` : undefined;
        const p = u?.avatarThumb || u?.avatar;
        const withBase = p && String(p).startsWith("/uploads") ? `${apiBase}${p}` : p;
        const ts = u?.avatarUpdatedAt || u?.updatedAt || u?.createdAt || Date.now();
        const avatar = withBase ? `${withBase}?t=${ts}` : null;
        const content = (
            <div className={styles.userLinkRow}>
                {avatar ? (
                    <img
                        src={avatar}
                        alt={name}
                        className={styles.userAvatarSmall}
                        onError={(e) => {
                            e.currentTarget.style.display = "none";
                        }}
                    />
                ) : (
                    <div className={styles.userAvatarFallback}>
                        {(name || "?").substring(0, 2).toUpperCase()}
                    </div>
                )}
                <div className={styles.userTextBlock}>
                    <span className={styles.userName}>{name}</span>
                </div>
            </div>
        );
        return (
            <li key={u.id || name}>
                {href ? (
                    <a href={href} className={styles.userAnchor} title={name}>
                        {content}
                    </a>
                ) : (
                    content
                )}
            </li>
        );
    };

    return (
        <div className={styles.sideCard}>
            <h3>
                {(t("following") || "Following")} {" ("}{effectiveFollowingIds.length}{")"}
            </h3>
            {effectiveFollowingIds.length === 0 ? (
                <div className={styles.empty}>{t("noFollowing") || "Not following anyone"}</div>
            ) : (
                <>
                    <ul className={styles.simpleList}>{followingShown.map(renderUserRow)}</ul>
                    {effectiveFollowingIds.length > initialLimit && (
                        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 6 }}>
                            <button
                                type="button"
                                className={styles.summaryEditBtn || undefined}
                                onClick={() => setShowAllFollowing((v) => !v)}
                            >
                                {showAllFollowing ? t("showLess") : t("showAll")}
                            </button>
                        </div>
                    )}
                </>
            )}
            <div style={{ height: 12 }} />
            <h3>
                {(t("followers") || "Followers")} {" ("}{effectiveFollowerIds.length}{")"}
            </h3>
            {effectiveFollowerIds.length === 0 ? (
                <div className={styles.empty}>{t("noFollowers") || "No followers yet"}</div>
            ) : (
                <>
                    <ul className={styles.simpleList}>{followersShown.map(renderUserRow)}</ul>
                    {effectiveFollowerIds.length > initialLimit && (
                        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 6 }}>
                            <button
                                type="button"
                                className={styles.summaryEditBtn || undefined}
                                onClick={() => setShowAllFollowers((v) => !v)}
                            >
                                {showAllFollowers ? t("showLess") : t("showAll")}
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
