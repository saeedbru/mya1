import React, { useCallback, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import styles from "./shareComponent.module.css";
import { t } from "../../i18n";
import { getAPIBaseURL } from "../../utils/config";

const ENTITY_KEYS = {
    activity: "activitys", // backend uses 'activitys'
    project: "projects",
    post: "posts",
    resource: "resources",
};

const API_BASE = getAPIBaseURL();

function ShareComponent({
    entityType, // 'activity' | 'project' | 'resource' | 'post'
    entityId,
    initialShares = 0, // initial share count
    onUpdated, // optional: (updatedEntity) => void
    compactMode = false, // if true, render as simple button
    buttonText, // customizable button text
    buttonIcon = "🔗", // customizable button icon
}) {
    const defaultButtonText = t('share') || "Share";
    const [shareCount, setShareCount] = React.useState(initialShares);

    // Sync shareCount with initialShares when it changes
    React.useEffect(() => {
        setShareCount(initialShares);
    }, [initialShares]);
    const plural = useMemo(() => ENTITY_KEYS[entityType] || `${entityType}s`, [entityType]);

    // Auth
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    const authed = !!token;

    // Share states
    const [showShareDialog, setShowShareDialog] = useState(false);
    const [shareUrl, setShareUrl] = useState('');
    const [copySuccess, setCopySuccess] = useState(false);
    const [shareLoading, setShareLoading] = useState(false);
    const [allUsers, setAllUsers] = useState([]);
    const [selectedUsers, setSelectedUsers] = useState([]);
    const [shareMessage, setShareMessage] = useState('');
    const [showBookmark, setShowBookmark] = useState(false);
    const [userSearchQuery, setUserSearchQuery] = useState('');

    // ===== Fetch Helper =====
    const doFetch = useCallback(async (path, options = {}) => {
        const headers = { ...(options.headers || {}) };
        if (authed) headers.Authorization = `Bearer ${token}`;
        return fetch(`${API_BASE}${path}`, { ...options, headers });
    }, [authed, token]);

    // Load users on component mount
    React.useEffect(() => {
        const loadUsers = async () => {
            try {
                const res = await fetch(`${API_BASE}/public/users`);
                if (res.ok) {
                    const data = await res.json();
                    // Handle both array and {items: [...]} response formats
                    const userArray = Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : []);
                    setAllUsers(userArray);
                }
            } catch (error) {
                console.error('Load users error:', error);
            }
        };
        loadUsers();
    }, []);

    // ===== Share Functionality =====
    const handleShare = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        console.log('Share button clicked!', { entityType, entityId, plural });

        // Generate shareable URL
        const baseUrl = window.location.origin;
        const entityUrl = `${baseUrl}/${entityType}s/${entityId}`;
        setShareUrl(entityUrl);
        console.log('Generated share URL:', entityUrl);

        // Just open the dialog, don't increment share count yet
        setShowShareDialog(true);
    };

    // eslint-disable-next-line no-unused-vars
    const loadUsers = async () => {
        try {
            const res = await doFetch('/public/users');
            if (res.ok) {
                const data = await res.json();
                // Handle both array and {items: [...]} response formats
                const userArray = Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : []);
                setAllUsers(userArray);
            }
        } catch (error) {
            console.error('Load users error:', error);
        }
    };

    const copyToClipboard = async () => {
        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopySuccess(true);
            setTimeout(() => setCopySuccess(false), 2000);
        } catch (error) {
            console.error('Copy failed:', error);
            // Fallback for older browsers
            const textArea = document.createElement('textarea');
            textArea.value = shareUrl;
            document.body.appendChild(textArea);
            textArea.select();
            document.execCommand('copy');
            document.body.removeChild(textArea);
            setCopySuccess(true);
            setTimeout(() => setCopySuccess(false), 2000);
        }
    };

    const shareToSocial = (platform) => {
        const encodedUrl = encodeURIComponent(shareUrl);
        const entityTitle = `${entityType.charAt(0).toUpperCase() + entityType.slice(1)} - ${entityId}`;
        const encodedTitle = encodeURIComponent(entityTitle);

        let shareLink = '';

        switch (platform) {
            case 'telegram':
                shareLink = `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`;
                break;
            case 'whatsapp':
                shareLink = `https://wa.me/?text=${encodedTitle}%20${encodedUrl}`;
                break;
            case 'linkedin':
                shareLink = `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
                break;
            case 'twitter':
                shareLink = `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`;
                break;
            case 'email':
                shareLink = `mailto:?subject=${encodedTitle}&body=${encodedUrl}`;
                break;
            default:
                return;
        }

        window.open(shareLink, '_blank', 'width=600,height=400');
    };

    const handleInternalShare = async () => {
        if (selectedUsers.length === 0) {
            alert(t('pleaseSelectUser') || 'لطفاً حداقل یک کاربر را انتخاب کنید');
            return;
        }

        try {
            setShareLoading(true);

            const response = await doFetch(`/${plural}/${encodeURIComponent(entityId)}/share/internal`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    userIds: selectedUsers.map(u => u.id),
                    message: shareMessage || `${entityType} را با شما به اشتراک گذاشته است`,
                    entityUrl: shareUrl
                })
            });

            if (response.ok) {
                const data = await response.json();
                if (data.entity && data.entity.shares !== undefined) {
                    setShareCount(data.entity.shares);
                    if (onUpdated) {
                        onUpdated(data.entity);
                    }
                }

                alert(t('sentSuccessfully') || 'با موفقیت ارسال شد!');
                setSelectedUsers([]);
                setShareMessage('');
                setUserSearchQuery('');
            } else {
                alert(t('sendError') || 'خطا در ارسال پیام');
            }
        } catch (error) {
            console.error('Internal share error:', error);
            alert(t('sendError') || 'خطا در ارسال پیام');
        } finally {
            setShareLoading(false);
        }
    };

    const handleBookmark = async () => {
        try {
            const response = await doFetch(`/${plural}/${encodeURIComponent(entityId)}/bookmark`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            });

            if (response.ok) {
                setShowBookmark(true);
                setTimeout(() => setShowBookmark(false), 2000);
            }
        } catch (error) {
            console.error('Bookmark error:', error);
        }
    };

    // ===== Render =====
    // Don't render if entityId is not available
    if (!entityId) {
        return null;
    }

    return (
        <>
            {/* Share Button */}
            <button
                type="button"
                onClick={handleShare}
                className={compactMode ? styles.compactButton : styles.shareButton}
                title={t('share') || "Share"}
                disabled={shareLoading}
            >
                <span>{buttonIcon}</span>
                <span>{shareLoading ? t('sharing') || 'Sharing...' : (buttonText || defaultButtonText)}</span>
                {shareCount > 0 && <span className={styles.count}>{shareCount}</span>}
            </button>

            {/* Share Dialog */}
            {showShareDialog && createPortal(
                <div className={styles.shareOverlay} onClick={() => setShowShareDialog(false)}>
                    <div className={styles.shareDialog} onClick={(e) => e.stopPropagation()}>
                        <div className={styles.shareHeader}>
                            <h3>{t('shareTitle') || 'اشتراک‌گذاری'} {entityType.charAt(0).toUpperCase() + entityType.slice(1)}</h3>
                            <button
                                className={styles.closeButton}
                                onClick={() => setShowShareDialog(false)}
                            >
                                ✕
                            </button>
                        </div>

                        <div className={styles.shareContent}>
                            {/* Internal Sharing */}
                            <div className={styles.shareSection}>
                                <h4>📨 {t('sendToUsers') || 'ارسال به کاربران'}</h4>
                                <div className={styles.usersSection}>
                                    <input
                                        type="text"
                                        placeholder={t('searchUsers') || 'جستجوی کاربران...'}
                                        value={userSearchQuery}
                                        onChange={(e) => setUserSearchQuery(e.target.value)}
                                        className={styles.userSearchInput}
                                    />
                                    {userSearchQuery && (
                                        <div className={styles.usersList}>
                                            {allUsers
                                                .filter(user => {
                                                    const query = userSearchQuery.toLowerCase();
                                                    return (
                                                        (user.username && user.username.toLowerCase().includes(query)) ||
                                                        (user.email && user.email.toLowerCase().includes(query))
                                                    );
                                                })
                                                .slice(0, 10)
                                                .map(user => (
                                                    <div
                                                        key={user.id}
                                                        className={`${styles.userItem} ${selectedUsers.find(u => u.id === user.id) ? styles.selectedUser : ''}`}
                                                        onClick={() => {
                                                            const isSelected = selectedUsers.find(u => u.id === user.id);
                                                            if (isSelected) {
                                                                setSelectedUsers(selectedUsers.filter(u => u.id !== user.id));
                                                            } else {
                                                                setSelectedUsers([...selectedUsers, user]);
                                                            }
                                                        }}
                                                    >
                                                        <input
                                                            type="checkbox"
                                                            checked={!!selectedUsers.find(u => u.id === user.id)}
                                                            onChange={() => { }}
                                                            className={styles.userCheckbox}
                                                        />
                                                        <span>{user.username || user.email}</span>
                                                    </div>
                                                ))}
                                            {allUsers.filter(user => {
                                                const query = userSearchQuery.toLowerCase();
                                                return (
                                                    (user.username && user.username.toLowerCase().includes(query)) ||
                                                    (user.email && user.email.toLowerCase().includes(query))
                                                );
                                            }).length === 0 && (
                                                    <div className={styles.noResults}>
                                                        {t('noUsersFound') || 'کاربری یافت نشد'}
                                                    </div>
                                                )}
                                        </div>
                                    )}
                                    {selectedUsers.length > 0 && (
                                        <div className={styles.selectedUsersList}>
                                            <div className={styles.selectedUsersTitle}>
                                                {t('selectedUsers') || 'کاربران انتخاب شده'}:
                                            </div>
                                            <div className={styles.selectedUsersTags}>
                                                {selectedUsers.map(user => (
                                                    <div key={user.id} className={styles.selectedUserTag}>
                                                        <span>{user.username || user.email}</span>
                                                        <button
                                                            onClick={() => setSelectedUsers(selectedUsers.filter(u => u.id !== user.id))}
                                                            className={styles.removeUserButton}
                                                        >
                                                            ×
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    <textarea
                                        placeholder={t('optionalMessage') || 'پیام اختیاری...'}
                                        value={shareMessage}
                                        onChange={(e) => setShareMessage(e.target.value)}
                                        className={styles.messageInput}
                                        rows={2}
                                    />
                                    <button
                                        onClick={handleInternalShare}
                                        disabled={selectedUsers.length === 0 || shareLoading}
                                        className={styles.sendButton}
                                    >
                                        {shareLoading ? t('sending') || 'در حال ارسال...' : t('send') || 'ارسال'}
                                    </button>
                                </div>
                            </div>

                            {/* Bookmark */}
                            <div className={styles.shareSection}>
                                <h4>🔖 {t('bookmarkForLater') || 'ذخیره برای بعداً'}</h4>
                                <button
                                    onClick={handleBookmark}
                                    className={`${styles.bookmarkButton} ${showBookmark ? styles.bookmarked : ''}`}
                                >
                                    {showBookmark ? t('bookmarked') || '✓ ذخیره شد!' : t('bookmark') || 'ذخیره کردن'}
                                </button>
                            </div>

                            {/* Copy Link */}
                            <div className={styles.shareSection}>
                                <h4>🔗 {t('copyLink') || 'کپی لینک'}</h4>
                                <div className={styles.copySection}>
                                    <input
                                        type="text"
                                        value={shareUrl}
                                        readOnly
                                        className={styles.urlInput}
                                    />
                                    <button
                                        onClick={copyToClipboard}
                                        className={`${styles.copyButton} ${copySuccess ? styles.copied : ''}`}
                                    >
                                        {copySuccess ? t('copied') || '✓ کپی شد!' : t('copy') || 'کپی'}
                                    </button>
                                </div>
                            </div>

                            {/* Social Media */}
                            <div className={styles.shareSection}>
                                <h4>📱 {t('shareOnSocial') || 'اشتراک در شبکه‌های اجتماعی'}</h4>
                                <div className={styles.socialButtons}>
                                    <button
                                        onClick={() => shareToSocial('telegram')}
                                        className={`${styles.socialButton} ${styles.telegram}`}
                                    >
                                        <span>📱</span>
                                        <span>{t('telegram') || 'تلگرام'}</span>
                                    </button>
                                    <button
                                        onClick={() => shareToSocial('whatsapp')}
                                        className={`${styles.socialButton} ${styles.whatsapp}`}
                                    >
                                        <span>💚</span>
                                        <span>{t('whatsapp') || 'واتساپ'}</span>
                                    </button>
                                    <button
                                        onClick={() => shareToSocial('linkedin')}
                                        className={`${styles.socialButton} ${styles.linkedin}`}
                                    >
                                        <span>💼</span>
                                        <span>{t('linkedin') || 'لینکدین'}</span>
                                    </button>
                                    <button
                                        onClick={() => shareToSocial('email')}
                                        className={`${styles.socialButton} ${styles.email}`}
                                    >
                                        <span>📧</span>
                                        <span>{t('email') || 'ایمیل'}</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}

export default ShareComponent;