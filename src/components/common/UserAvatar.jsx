import React, { useState } from "react";
import { Avatar } from "@mui/material";
import { t } from "../../i18n";
import { getAPIBaseURL } from "../../utils/config";

// Public helper: display-only name (avoid showing emails)
export function displayName(u) {
    if (!u) return t("user");

    // Prefer explicit name if not empty and not an email
    const nm = (u?.name || "").trim();
    if (nm && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nm)) {
        return nm;
    }

    // Then username if not empty and not an email
    const un = (u?.username || "").trim();
    if (un && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(un)) {
        return un;
    }

    // Derive a readable name from email local-part (before @) without exposing full email
    const em = (u?.email || "").trim();
    if (em && em.includes("@")) {
        const local = em.split("@")[0] || "";
        const human = local
            .replace(/[._-]+/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .split(" ")
            .filter(Boolean)
            .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
            .join(" ");
        if (human) {
            return human;
        }
    }

    // If both name and username are empty, show "Username"
    if (!nm && !un) {
        return "Username";
    }

    // Last resort: return user ID if nothing else works
    if (u?.id) {
        return `User ${u.id.slice(0, 8)}`;
    }

    return t("user");
}

// Public component: unified user avatar with sane fallbacks and correct base URL
export default function UserAvatar({ user, size = 36, sx, ...rest }) {
    const [broken, setBroken] = useState(false);
    const [imageLoaded, setImageLoaded] = useState(false);
    const [useMainAvatar, setUseMainAvatar] = useState(false);
    const [retryCount, setRetryCount] = useState(0);

    // Debug logging removed - migration completed


    const basis = (() => {
        const nm = (user?.name || "").trim();
        if (nm && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nm)) return nm;
        const un = (user?.username || "").trim();
        if (un && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(un)) return un;
        return "";
    })();
    const initials = (() => {
        const n = (basis || "").trim();
        if (!n) return "?";
        const parts = n.split(/\s+/).filter(Boolean);
        if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
        return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
    })();

    const pickSrc = () => {
        // Try main avatar if thumb failed, otherwise prefer thumb
        const raw = useMainAvatar
            ? (user?.avatar || user?.avatarThumb)
            : (user?.avatarThumb || user?.avatar)
            || undefined;

        if (!raw || typeof raw !== "string" || raw.trim() === "") {
            return undefined;
        }

        // Clean the raw path
        const cleanPath = raw.trim();

        // Use dynamic API base URL for uploads  
        if (cleanPath.startsWith("/uploads/")) {
            const apiBase = getAPIBaseURL();
            // Remove any double slashes
            let fullPath = `${apiBase}${cleanPath}`.replace(/([^:])\/\//g, '$1/');

            // If this is a retry and we have user ID, try to use the API avatar endpoint
            if (retryCount > 0 && user?.id) {
                const endpoint = useMainAvatar ? 'avatar' : 'avatar-thumb';
                fullPath = `${apiBase}/users/${user.id}/${endpoint}`;
            }

            return fullPath;
        }

        // Handle absolute URLs
        if (/^https?:\/\//i.test(cleanPath)) {
            return cleanPath;
        }

        // Handle relative paths
        if (cleanPath.startsWith('./') || cleanPath.startsWith('../') || !cleanPath.startsWith('/')) {
            const apiBase = getAPIBaseURL();
            const fullPath = `${apiBase}/${cleanPath}`.replace(/([^:])\/\//g, '$1/');
            return fullPath;
        }
        return cleanPath;
    };
    const src = broken ? undefined : pickSrc();

    const gradientColors = [
        'linear-gradient(45deg, #2196F3, #21CBF3)',
        'linear-gradient(45deg, #4CAF50, #8BC34A)',
        'linear-gradient(45deg, #FF9800, #FFC107)',
        'linear-gradient(45deg, #9C27B0, #E91E63)',
        'linear-gradient(45deg, #F44336, #E91E63)',
        'linear-gradient(45deg, #3F51B5, #2196F3)',
    ];

    const userHash = (user?.id || user?.username || user?.name || '').length;
    const gradientIndex = userHash % gradientColors.length;

    // Reset states when user changes
    React.useEffect(() => {
        setBroken(false);
        setImageLoaded(false);
        setUseMainAvatar(false);
        setRetryCount(0);
    }, [user?.id, user?.username]);

    // Add timeout for image loading
    React.useEffect(() => {
        if (src && !broken) {
            const timer = setTimeout(() => {
                if (!imageLoaded) {
                    // If thumb failed and we haven't tried main avatar yet, try it
                    if (!useMainAvatar && user?.avatar && user?.avatarThumb && user?.avatar !== user?.avatarThumb) {
                        setUseMainAvatar(true);
                        setBroken(false);
                    } else {
                        setBroken(true);
                    }
                }
            }, 3000);
            return () => clearTimeout(timer);
        }
    }, [src, broken, imageLoaded, useMainAvatar, user?.avatar, user?.avatarThumb, user?.username, user?.id]);

    return (
        <Avatar
            src={broken ? undefined : src}
            alt={basis}
            onLoad={() => {
                setImageLoaded(true);
                setBroken(false);
            }}
            onError={(e) => {

                // If thumb failed and we haven't tried main avatar yet, try it
                if (!useMainAvatar && user?.avatar && user?.avatarThumb && user?.avatar !== user?.avatarThumb && retryCount === 0) {
                    setUseMainAvatar(true);
                    setBroken(false);
                    setImageLoaded(false);
                    setRetryCount(1);
                } else {
                    setBroken(true);
                    setImageLoaded(false);
                }
            }}
            sx={{
                width: size,
                height: size,
                background: broken || !src ? gradientColors[gradientIndex] : 'transparent',
                color: '#fff',
                fontWeight: 600,
                fontSize: size > 40 ? '1.2rem' : '0.9rem',
                border: '2px solid rgba(255, 255, 255, 0.1)',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
                ...(sx || {})
            }}
            {...rest}
        >
            {!src || broken ? initials : null}
        </Avatar>
    );
}
