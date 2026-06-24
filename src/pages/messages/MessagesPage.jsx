import React, { useEffect, useRef, useState, useCallback } from "react";
import styles from "./messages.module.css";
import { Button, TextField, Badge, IconButton, Dialog, DialogTitle, DialogContent, DialogActions } from "@mui/material";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import AddIcon from "@mui/icons-material/Add";
import { apiFetch, withJson } from "../../utils/api";
import { t, getLocale } from "../../i18n";
import { useNavigate, useLocation } from "react-router-dom";
import UserAvatar, { displayName } from "../../components/common/UserAvatar.jsx";
import UserInput from "../users/userInput";
import { getAPIBaseURL } from "../../utils/config";
import { setTitle } from "../../utils/title";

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
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    }, []);
    return me;
}

function ConversationsList({ activeOtherId, onSelect, onNewMessage }) {
    const [list, setList] = useState([]);
    const [loading, setLoading] = useState(false);
    const mounted = useRef(true);
    const navigate = useNavigate();
    useEffect(() => {
        mounted.current = true;
        const fn = async () => {
            setLoading(true);
            try {
                const res = await apiFetch("/messages/conversations");
                const data = await res.json();
                if (mounted.current) setList(Array.isArray(data) ? data : []);
            } catch (_) { }
            finally { if (mounted.current) setLoading(false); }
        };
        fn();
        const iv = setInterval(fn, 15000);
        return () => { mounted.current = false; clearInterval(iv); };
    }, []);
    return (
        <div className={`${styles.section} ${styles.list}`}>
            <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, color: '#1976d2' }}>{t("messages")}</h3>
                <Button
                    variant="contained"
                    size="small"
                    startIcon={<AddIcon />}
                    onClick={() => onNewMessage?.()}
                    sx={{
                        bgcolor: '#3a99f8',
                        '&:hover': { bgcolor: '#2d7ac7' }
                    }}
                >
                    {t("newMessage")}
                </Button>
            </div>
            {list.length === 0 && <div className={styles.empty}>{loading ? t("loading") : t("noConversations")}</div>}
            {list.map((c) => (
                <div key={c.conversationId} className={styles.listItem} onClick={() => onSelect?.(c.other)} style={{ cursor: 'pointer' }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        <Badge color="secondary" badgeContent={c.unread || 0} overlap="circular" invisible={(c.unread || 0) === 0}>
                            <span onClick={(e) => { e.stopPropagation(); if (c.other?.id) navigate(`/users/${c.other.id}`); }} style={{ display: 'inline-flex' }}>
                                <UserAvatar user={c.other} style={{ cursor: 'pointer' }} />
                            </span>
                        </Badge>
                        <div style={{ minWidth: 0 }}>
                            <div
                                style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: '#1976d2', cursor: 'pointer' }}
                                title={t("openConversation")}
                            >
                                {displayName(c.other)}
                            </div>
                            {c.last?.text && (
                                <div style={{ fontSize: 12, opacity: 0.7, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.last.text}</div>
                            )}
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}

function ChatWindow({ other }) {
    const me = useCurrentUser();
    const locale = (typeof getLocale === 'function' ? getLocale() : (typeof navigator !== 'undefined' && navigator.language) ? navigator.language : 'en');
    const isRtl = String(locale || '').toLowerCase().startsWith('fa');
    const [msgs, setMsgs] = useState([]);
    const [text, setText] = useState("");
    const [loading, setLoading] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [previewUrls, setPreviewUrls] = useState([]);
    const [editingId, setEditingId] = useState(null);
    const [editText, setEditText] = useState("");
    const listRef = useRef(null);
    const scrollToBottom = useCallback(() => {
        try {
            const el = listRef.current;
            if (!el) return;
            el.scrollTop = el.scrollHeight;
        } catch { }
    }, []);

    const fetchThread = useCallback(async () => {
        if (!other) return;
        setLoading(true);
        try {
            const res = await apiFetch(`/messages/with/${other.id}`);
            const data = await res.json();
            setMsgs(Array.isArray(data) ? data : []);
        } catch (_) { }
        finally { setLoading(false); setTimeout(scrollToBottom, 0); }
    }, [other, scrollToBottom]);

    useEffect(() => {
        fetchThread();
        const iv = setInterval(fetchThread, 8000);
        return () => clearInterval(iv);
    }, [fetchThread]);
    // Ensure we stay scrolled to bottom whenever messages update
    useEffect(() => { setTimeout(scrollToBottom, 0); }, [msgs, scrollToBottom]);
    const send = async () => {
        const body = { text };
        if (!text.trim()) return;
        setText("");
        try {
            await apiFetch(`/messages/with/${other.id}`, { method: "POST", ...withJson(body) });
            await fetchThread();
        } catch (_) { }
    };
    const onPickFiles = (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;

        setSelectedFiles(files);

        // Create preview URLs for images
        const urls = files.map(f => {
            if (f.type.startsWith('image/')) {
                return { type: 'image', url: URL.createObjectURL(f), name: f.name };
            } else if (f.type.startsWith('video/')) {
                return { type: 'video', url: URL.createObjectURL(f), name: f.name };
            } else {
                return { type: 'file', name: f.name, size: f.size, fileType: f.type };
            }
        });
        setPreviewUrls(urls);

        try { e.target.value = ""; } catch { }
    };

    const sendWithAttachments = async () => {
        if (!selectedFiles.length) return;
        try {
            const fd = new FormData();
            for (const f of selectedFiles) fd.append("files", f);
            if (text && text.trim()) fd.append("text", text.trim());
            setText("");
            setSelectedFiles([]);
            previewUrls.forEach(url => URL.revokeObjectURL(url));
            setPreviewUrls([]);
            await apiFetch(`/messages/with/${other.id}/attachments`, { method: "POST", body: fd });
            await fetchThread();
        } catch (err) {
            console.error('Upload failed:', err);
        }
    };

    const cancelAttachments = () => {
        setSelectedFiles([]);
        previewUrls.forEach(p => {
            if ((p.type === 'image' || p.type === 'video') && p.url) URL.revokeObjectURL(p.url);
        });
        setPreviewUrls([]);
    };

    const startEdit = (msg) => {
        setEditingId(msg.id);
        setEditText(msg.text || "");
    };

    const cancelEdit = () => {
        setEditingId(null);
        setEditText("");
    };

    const saveEdit = async (msgId) => {
        try {
            await apiFetch(`/messages/${msgId}`, {
                method: "PATCH",
                ...withJson({ text: editText.trim() })
            });
            setEditingId(null);
            setEditText("");
            await fetchThread();
        } catch (err) {
            console.error('Edit failed:', err);
        }
    };

    const deleteMessage = async (msgId) => {
        if (!window.confirm(t("confirmDelete"))) return;
        try {
            await apiFetch(`/messages/${msgId}`, { method: "DELETE" });
            await fetchThread();
        } catch (err) {
            console.error('Delete failed:', err);
        }
    };
    if (!other) return <div className={styles.section}>{t("selectConversation")}</div>;
    return (
        <div className={`${styles.section} ${styles.chatWindow}`}>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>
                <a
                    href={other?.id ? `/users/${other.id}` : "#"}
                    onClick={(e) => { /* keep in same tab */ }}
                    style={{ color: '#1976d2', textDecoration: 'none' }}
                >
                    {displayName(other)}
                </a>
            </div>
            <div className={styles.chatMessages} ref={listRef}>
                {msgs.length === 0 && (
                    <div className={styles.empty}>{loading ? t("loading") : t("noMessagesYet")}</div>
                )}
                {msgs.map((m) => {
                    const isMine = m.senderId === me?.id;
                    const isOther = !isMine;
                    const when = m.createdAt ? new Date(m.createdAt) : null;
                    let whenLabel = "";
                    try {
                        // Localized short date + short time
                        whenLabel = when
                            ? new Intl.DateTimeFormat(locale || 'fa-IR', {
                                dateStyle: 'short',
                                timeStyle: 'short'
                            }).format(when)
                            : "";
                    } catch {
                        whenLabel = when ? when.toLocaleString() : "";
                    }
                    const whenTitle = when ? when.toISOString() : "";
                    const senderIsMe = isMine;
                    const youLabel = t("you");
                    const senderName = senderIsMe ? youLabel : displayName(other);

                    // Read status
                    const readBy = Array.isArray(m.readBy) ? m.readBy : [];
                    const isRead = readBy.includes(other.id);

                    return (
                        <div key={m.id} className={`${styles.messageBubble} ${isOther ? "" : styles.messageMine}`} title={whenTitle}>
                            <div style={{ fontSize: 11, opacity: 0.8, marginBottom: 4, textAlign: isRtl ? 'right' : 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }} dir={isRtl ? 'rtl' : 'ltr'}>
                                <span>
                                    <span>{senderName}</span>
                                    {whenLabel && <span>{" • "}{whenLabel}</span>}
                                </span>
                                {senderIsMe && (
                                    <span style={{ fontSize: 14 }} title={isRead ? t("read") : t("sent")}>
                                        {isRead ? "✓✓" : "✓"}
                                    </span>
                                )}
                            </div>
                            {Array.isArray(m.attachments) && m.attachments.length > 0 && (
                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: m.text ? 6 : 0 }}>
                                    {m.attachments.map((url, idx) => {
                                        const fullUrl = url.startsWith('http') ? url : `${getAPIBaseURL()}${url}`;
                                        const isImage = /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(url);
                                        const isVideo = /\.(mp4|webm|ogg|mov|avi)$/i.test(url);
                                        const isPdf = /\.pdf$/i.test(url);
                                        const isDoc = /\.(doc|docx)$/i.test(url);
                                        const isTxt = /\.txt$/i.test(url);
                                        const isZip = /\.(zip|rar|7z)$/i.test(url);
                                        const fileName = url.split('/').pop();

                                        if (isImage) {
                                            return (
                                                <img
                                                    key={idx}
                                                    src={fullUrl}
                                                    alt="attachment"
                                                    style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 8, cursor: 'pointer' }}
                                                    onClick={() => window.open(fullUrl, '_blank')}
                                                />
                                            );
                                        } else if (isVideo) {
                                            return (
                                                <video
                                                    key={idx}
                                                    controls
                                                    style={{ width: 240, maxHeight: 180, borderRadius: 8, cursor: 'pointer' }}
                                                >
                                                    <source src={fullUrl} />
                                                    مرورگر شما از ویدیو پشتیبانی نمی‌کند.
                                                </video>
                                            );
                                        } else {
                                            return (
                                                <a
                                                    key={idx}
                                                    href={fullUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    style={{
                                                        textDecoration: 'none',
                                                        width: 120,
                                                        padding: '8px',
                                                        background: '#e3f2fd',
                                                        borderRadius: 8,
                                                        border: '1px solid #90caf9',
                                                        display: 'flex',
                                                        flexDirection: 'column',
                                                        gap: 4,
                                                        cursor: 'pointer'
                                                    }}
                                                >
                                                    <div style={{ fontSize: 32, textAlign: 'center' }}>
                                                        {isPdf ? '📄' : isDoc ? '📝' : isTxt ? '📃' : isZip ? '📦' : '📎'}
                                                    </div>
                                                    <div style={{ fontSize: 11, fontWeight: 600, color: '#1976d2', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }}>
                                                        {fileName}
                                                    </div>
                                                </a>
                                            );
                                        }
                                    })}
                                </div>
                            )}
                            {editingId === m.id ? (
                                <div style={{ marginTop: 8 }}>
                                    <TextField
                                        size="small"
                                        fullWidth
                                        multiline
                                        value={editText}
                                        onChange={(e) => setEditText(e.target.value)}
                                        autoFocus
                                    />
                                    <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                                        <Button size="small" variant="contained" onClick={() => saveEdit(m.id)}>
                                            {t("save")}
                                        </Button>
                                        <Button size="small" onClick={cancelEdit}>
                                            {t("cancel")}
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    {m.text && <div style={{ whiteSpace: 'pre-wrap' }}>{m.text}</div>}
                                    {senderIsMe && (
                                        <div style={{ display: 'flex', gap: 8, marginTop: 6, fontSize: 11 }}>
                                            <button
                                                onClick={() => startEdit(m)}
                                                style={{ background: 'none', border: 'none', color: '#1976d2', cursor: 'pointer', padding: 0 }}
                                            >
                                                ✏️ {t("edit")}
                                            </button>
                                            <button
                                                onClick={() => deleteMessage(m.id)}
                                                style={{ background: 'none', border: 'none', color: '#d32f2f', cursor: 'pointer', padding: 0 }}
                                            >
                                                🗑️ {t("delete")}
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    );
                })}
            </div>
            {selectedFiles.length > 0 && (
                <div style={{ padding: '12px', background: '#f5f5f5', borderRadius: '8px', marginBottom: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 600 }}>
                            {selectedFiles.length} {selectedFiles.length === 1 ? 'فایل' : 'فایل'} انتخاب شده
                        </span>
                        <Button size="small" onClick={cancelAttachments} color="error">لغو</Button>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {previewUrls.map((preview, idx) => (
                            preview.type === 'image' ? (
                                <img
                                    key={idx}
                                    src={preview.url}
                                    alt={`preview-${idx}`}
                                    style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 6, border: '2px solid #1976d2' }}
                                />
                            ) : preview.type === 'video' ? (
                                <div key={idx} style={{ position: 'relative', width: 80, height: 80, borderRadius: 6, border: '2px solid #1976d2', overflow: 'hidden' }}>
                                    <video
                                        src={preview.url}
                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    />
                                    <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', fontSize: 24 }}>
                                        ▶️
                                    </div>
                                </div>
                            ) : (
                                <div
                                    key={idx}
                                    style={{
                                        width: 120,
                                        padding: '8px',
                                        background: '#fff',
                                        borderRadius: 6,
                                        border: '2px solid #1976d2',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 4
                                    }}
                                >
                                    <div style={{ fontSize: 24, textAlign: 'center' }}>
                                        {preview.fileType?.includes('pdf') ? '📄' :
                                            preview.fileType?.includes('word') || preview.name?.endsWith('.doc') || preview.name?.endsWith('.docx') ? '📝' :
                                                preview.fileType?.includes('text') || preview.name?.endsWith('.txt') ? '📃' :
                                                    preview.fileType?.includes('zip') || preview.fileType?.includes('rar') ? '📦' : '📎'}
                                    </div>
                                    <div style={{ fontSize: 11, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {preview.name}
                                    </div>
                                    <div style={{ fontSize: 10, color: '#666' }}>
                                        {(preview.size / 1024).toFixed(1)} KB
                                    </div>
                                </div>
                            )
                        ))}
                    </div>
                </div>
            )}
            <div className={styles.chatInputRow}>
                <TextField
                    size="small"
                    fullWidth
                    placeholder={selectedFiles.length > 0 ? t("addCaption") : t("typeMessage")}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            if (selectedFiles.length > 0) {
                                sendWithAttachments();
                            } else {
                                send();
                            }
                        }
                    }}
                />
                <input id="file-input-hidden" type="file" multiple accept="image/*,video/*,application/pdf,.doc,.docx,.txt,.zip,.rar" style={{ display: 'none' }} onChange={onPickFiles} />
                <IconButton title={t("attach")} onClick={() => document.getElementById("file-input-hidden").click()}>
                    <AttachFileIcon />
                </IconButton>
                <Button
                    variant="contained"
                    onClick={selectedFiles.length > 0 ? sendWithAttachments : send}
                >
                    {t("send")}
                </Button>
            </div>
        </div>
    );
}

export default function MessagesPage() {
    const location = useLocation();
    const [other, setOther] = useState(location.state?.selectedUser || null);
    const [showUserPicker, setShowUserPicker] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState(null);
    const [allUsers, setAllUsers] = useState([]);

    // Dynamic title: A1 – Messages – <user>
    useEffect(() => {
        const name = other ? displayName(other) : "";
        setTitle(t("messages") || "Messages", name);
    }, [other]);

    useEffect(() => {
        // Fetch all users for the picker
        const fetchUsers = async () => {
            try {
                const res = await apiFetch('/public/users');
                const data = await res.json();
                setAllUsers(Array.isArray(data) ? data : []);
            } catch (err) {
                console.error('Failed to fetch users:', err);
            }
        };
        fetchUsers();
    }, []);

    // Support deep-linking via query param:
    // - ?u=<userId> or ?userId=
    // - ?admin=1 (open conversation with site admin)
    useEffect(() => {
        try {
            const sp = new URLSearchParams(location.search || "");
            const adminFlag = sp.get("admin");
            let uid = sp.get("u") || sp.get("userId");
            // If admin flag present or uid explicitly 'admin', resolve first admin user
            if (adminFlag || (uid && String(uid).toLowerCase() === "admin")) {
                const adminUser = allUsers.find((x) => String(x.role || "").toLowerCase() === "admin");
                if (adminUser) {
                    if (!other || String(other.id) !== String(adminUser.id)) {
                        setOther(adminUser);
                    }
                    return;
                }
            }
            if (!uid) return;
            if (other && String(other.id) === String(uid)) return;
            const u = allUsers.find((x) => String(x.id) === String(uid));
            if (u) setOther(u);
        } catch (_) { }
    }, [location.search, allUsers]);

    const handleStartNewMessage = () => {
        setSelectedUserId(null);
        setShowUserPicker(true);
    };

    const handleUserSelected = () => {
        if (selectedUserId) {
            const user = allUsers.find(u => u.id === selectedUserId);
            if (user) {
                setOther(user);
                setShowUserPicker(false);
                setSelectedUserId(null);
            }
        }
    };

    const handleCloseUserPicker = () => {
        setShowUserPicker(false);
        setSelectedUserId(null);
    };

    return (
        <div className={styles.pageRoot}>
            <div className={styles.row}>
                <div className={styles.singlePane}>
                    {!other ? (
                        <ConversationsList
                            activeOtherId={other?.id}
                            onSelect={(u) => setOther(u)}
                            onNewMessage={handleStartNewMessage}
                        />
                    ) : (
                        <div>
                            <div style={{ marginBottom: 16 }}>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    onClick={() => setOther(null)}
                                    style={{ marginBottom: 8 }}
                                >
                                    ← {t("backToConversations")}
                                </Button>
                            </div>
                            <ChatWindow other={other} />
                        </div>
                    )}
                </div>
            </div>

            {/* User Picker Dialog */}
            <Dialog
                open={showUserPicker}
                onClose={handleCloseUserPicker}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>{t("selectUser")}</DialogTitle>
                <DialogContent style={{ minHeight: '220px' }}>
                    <div style={{ marginTop: 16 }}>
                        <UserInput
                            inputName="select-user-for-message"
                            placeholder={t("selectUser")}
                            preferNameOnly={true}
                            showAllOnFocus={true}
                            onUserReady={(user) => {
                                setSelectedUserId(user?.id || null);
                            }}
                            onValueChange={(val) => {
                                // Keep track of typed value if needed
                            }}
                        />
                    </div>
                </DialogContent>
                <DialogActions>
                    <Button onClick={handleCloseUserPicker}>
                        {t("cancel")}
                    </Button>
                    <Button
                        onClick={handleUserSelected}
                        variant="contained"
                        disabled={!selectedUserId}
                    >
                        {t("start")}
                    </Button>
                </DialogActions>
            </Dialog>
        </div>
    );
}