import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import styles from "./likeComments.module.css";
import ShareComponent from "./ShareComponent.jsx";
import { toDisplayDate, timeAgoDisplay } from "../../utils/date";
import { parseJwt } from "../../utils/auth";
import { getLocale, t } from "../../i18n";
import { displayName } from "../../components/common/UserAvatar.jsx";
import { getAPIBaseURL } from "../../utils/config";

const ENTITY_KEYS = {
  activity: "activitys", // backend uses 'activitys'
  project: "projects",
  post: "posts",
  resource: "resources",
};

const API_BASE = getAPIBaseURL();

function LikeComments({
  entityType, // 'activity' | 'project' | 'resource' | 'post'
  entityId,
  initialLikes = 0,
  initialComments = [],
  initialShares = 0,
  onUpdated, // optional: (updatedEntity) => void
  allowReplies, // now allowReplies can be forced true by parent
  compactMode = false, // if true, render as simple buttons like project-UI
  inlineComments = false, // if true with compactMode, show comments inline instead of dialog
  showShare = false, // if true, show share button alongside like and comment
}) {
  const plural = useMemo(() => ENTITY_KEYS[entityType] || `${entityType}s`, [entityType]);
  const [likes, setLikes] = useState(() => initialLikes || 0);
  const [isLiked, setIsLiked] = useState(false);
  const [comments, setComments] = useState(() => Array.isArray(initialComments) ? initialComments : []);
  const [commentText, setCommentText] = useState("");
  const [replyingToId, setReplyingToId] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [likeBusy, setLikeBusy] = useState(false);
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentLikeBusyId, setCommentLikeBusyId] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [expandedReplies, setExpandedReplies] = useState({});
  const [usersByEmail, setUsersByEmail] = useState({});
  const [showCommentDialog, setShowCommentDialog] = useState(false);
  const [showInlineComments, setShowInlineComments] = useState(false);



  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const authed = !!token;
  const canReply = typeof allowReplies === "boolean" ? allowReplies : entityType === "activity";
  const currentEmail = useMemo(() => {
    if (!token) return null;
    const payload = parseJwt(token);
    return payload?.email || payload?.userEmail || null;
  }, [token]);

  // ===== Fetch Helper =====
  const doFetch = useCallback(async (path, options = {}) => {
    const headers = { ...(options.headers || {}) };
    if (authed) headers.Authorization = `Bearer ${token}`;
    return fetch(`${API_BASE}${path}`, { ...options, headers });
  }, [authed, token]);

  // Load users once to resolve commenter display names and user ids from email
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(`${API_BASE}/public/users`);
        const data = await res.json();
        // Handle both array and {items: [...]} response formats
        const userArray = Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : []);
        if (!userArray.length && !Array.isArray(data) && !data?.items) return;
        if (cancelled) return;
        const map = {};
        (userArray || []).forEach((u) => {
          if (u && u.email) map[u.email] = u;
        });
        setUsersByEmail(map);
      } catch (_) {
        // ignore
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep local comments in sync - use initialComments directly in render
  // No need for useEffect to sync, just use the prop when needed

  // Check if current user has liked this entity
  useEffect(() => {
    let cancelled = false;
    const checkLikeStatus = async () => {
      if (!authed || !currentEmail) return;
      try {
        const res = await doFetch(`/${plural}/${encodeURIComponent(entityId)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;

        // Check if current user is in likedBy array
        const likedBy = data.likedBy || [];
        setIsLiked(likedBy.includes(currentEmail));
        setLikes(data.likes || 0);
      } catch (_) {
        // ignore
      }
    };
    checkLikeStatus();
    return () => {
      cancelled = true;
    };
  }, [authed, currentEmail, entityId, entityType, doFetch, plural]);

  function getCommentAuthor(c) {
    const email = c.email || "";
    const user = usersByEmail[email];
    if (user) {
      const name = displayName(user) || "User";
      const id = user.id || null;
      return { name, id, email };
    }
    // Do not reveal email; fallback to generic label
    return { name: "User", id: null, email };
  }

  function extractUpdatedEntity(payload) {
    if (!payload || typeof payload !== "object") return null;
    if (payload.entity) return payload.entity;
    if (payload.activity && entityType === "activity") return payload.activity;
    if (payload.project && entityType === "project") return payload.project;
    if (payload.post && entityType === "post") return payload.post;
    if (payload.resource && entityType === "resource") return payload.resource;
    return null;
  }

  async function likeEntity() {
    if (!authed) {
      console.warn('Cannot like entity: not authenticated');
      return;
    }

    try {
      setLikeBusy(true);

      // Optimistic update
      const wasLiked = isLiked;
      setIsLiked(!wasLiked);
      setLikes(prev => wasLiked ? Math.max(0, prev - 1) : prev + 1);

      console.log('Liking entity:', entityType, entityId);
      const res = await doFetch(`/${plural}/${encodeURIComponent(entityId)}/like`, { method: "POST" });
      console.log('Like response status:', res.status);

      if (!res.ok) {
        const errorText = await res.text();
        console.error('Like failed:', res.status, errorText);
        // Rollback optimistic update on error
        setIsLiked(wasLiked);
        setLikes(prev => wasLiked ? prev + 1 : Math.max(0, prev - 1));
        return;
      }

      const data = await res.json();
      console.log('Like response data:', data);
      const updated = extractUpdatedEntity(data);
      console.log('Extracted updated entity:', updated);

      if (updated) {
        const likedBy = updated.likedBy || [];
        setIsLiked(likedBy.includes(currentEmail));
        setLikes(updated.likes || 0);
        setComments(Array.isArray(updated.comments) ? updated.comments : []);
        onUpdated && onUpdated(updated);
      } else if (data.likes !== undefined) {
        // Fallback: use basic response data
        console.log('Using fallback like data');
        setLikes(data.likes);
        // Keep the optimistic update for isLiked - it should be correct
        // since we toggled it at the beginning of the function
      }
    } catch (_) {
      // Rollback optimistic update on error
      setIsLiked(isLiked);
      setLikes(likes);
    } finally {
      setLikeBusy(false);
    }
  }

  async function submitComment(parentId = null) {
    const text = parentId ? replyText : commentText;
    if (!text || !text.trim()) return;
    try {
      setCommentBusy(true);
      // Optimistic add
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const nowIso = new Date().toISOString();
      const temp = {
        id: tempId,
        comment: text.trim(),
        createdAt: nowIso,
        email: currentEmail || undefined,
        userEmail: currentEmail || undefined,
        replies: [],
        parentId: parentId || null,
      };
      const addOptimistic = (list, node, pid) => {
        if (!pid) return [node, ...(Array.isArray(list) ? list : [])];
        const walk = (arr) =>
          (arr || []).map((c) => {
            if (c.id === pid) {
              const reps = Array.isArray(c.replies) ? c.replies : [];
              return { ...c, replies: [node, ...reps] };
            }
            if (Array.isArray(c.replies) && c.replies.length) {
              return { ...c, replies: walk(c.replies) };
            }
            return c;
          });
        return walk(Array.isArray(list) ? list : []);
      };
      setComments((prev) => addOptimistic(prev, temp, parentId));

      const body = { comment: text.trim() };
      if (parentId && canReply) body.parentId = parentId;
      const res = await doFetch(`/${plural}/${encodeURIComponent(entityId)}/comment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        // rollback optimistic comment
        setComments((prev) => (Array.isArray(prev) ? prev.filter((c) => c.id !== tempId) : prev));
        return;
      }
      const data = await res.json();
      const updated = extractUpdatedEntity(data);
      if (updated) {
        setLikes(updated.likes || 0);
        setComments(Array.isArray(updated.comments) ? updated.comments : []);
        onUpdated && onUpdated(updated);
      } else {
        // If no updated entity in response, refresh the data
        console.log('No entity in comment response, refreshing data...');
        try {
          const refreshRes = await doFetch(`/${plural}/${encodeURIComponent(entityId)}`);
          if (refreshRes.ok) {
            const refreshData = await refreshRes.json();
            if (refreshData.likes !== undefined) setLikes(refreshData.likes || 0);
            if (Array.isArray(refreshData.comments)) setComments(refreshData.comments);
            onUpdated && onUpdated(refreshData);
          }
        } catch (refreshError) {
          console.error('Error refreshing after comment:', refreshError);
        }
      }
      if (parentId) {
        setReplyingToId(null);
        setReplyText("");
      } else {
        setCommentText("");
      }
    } catch (_) {
      // rollback on error
      setComments((prev) => (Array.isArray(prev) ? prev.filter((c) => !String(c.id).startsWith("temp-")) : prev));
    } finally {
      setCommentBusy(false);
    }
  }

  async function likeAComment(commentId) {
    if (!authed || !commentId) {
      console.warn('Cannot like comment: not authenticated or missing comment ID');
      return;
    }

    console.log('Attempting to like comment:', commentId, 'User authenticated:', authed);

    try {
      setCommentLikeBusyId(commentId);
      const res = await doFetch(`/comments/${encodeURIComponent(commentId)}/like`, { method: "POST" });

      console.log('Comment like response status:', res.status);

      if (!res.ok) {
        const errorText = await res.text();
        console.error('Comment like failed:', res.status, errorText);
        return;
      }

      const data = await res.json();
      console.log('Comment like response data:', data);

      const updated = extractUpdatedEntity(data);
      console.log('Extracted updated entity:', updated);

      if (updated) {
        // Update parent entity likes and comments with fresh data
        setLikes(updated.likes || 0);
        setComments(Array.isArray(updated.comments) ? updated.comments : []);
        onUpdated && onUpdated(updated);
        console.log('Updated comments after like');
      } else {
        console.warn('No updated entity received from comment like');
      }
    } catch (error) {
      console.error('Error liking comment:', error);
    } finally {
      setCommentLikeBusyId(null);
    }
  }



  const renderComment = (c, depth = 0) => {
    const locale = getLocale();
    const { name: authorName, id: authorId } = getCommentAuthor(c);
    const initial = ((authorName || "?")[0] || "?").toUpperCase();
    const likesCount = typeof c.likes === "number" ? c.likes : Array.isArray(c.likedBy) ? c.likedBy.length : 0;
    const repliesArr = Array.isArray(c.replies) ? c.replies : [];
    const expanded = !!expandedReplies[c.id];
    const visibleReplies = expanded ? repliesArr : repliesArr.slice(0, 1);

    return (
      <div key={c.id || c.createdAt || Math.random()} className={styles.commentItem} style={{ marginLeft: depth * 16 }}>
        <div className={styles.commentAvatar}>{initial}</div>
        <div className={styles.commentBody}>
          <div className={styles.commentMeta}>
            <div>
              <strong>
                {authorId ? (
                  <Link className="clickable" to={`/users/${encodeURIComponent(authorId)}`} title={authorName}>
                    {authorName}
                  </Link>
                ) : (
                  authorName
                )}
              </strong>
              {c.createdAt ? (
                <span
                  className={styles.time}
                  title={new Date(c.createdAt).toLocaleString()}
                >
                  {toDisplayDate(c.createdAt, locale)} (
                  <span
                    dir={locale === "fa" ? "rtl" : undefined}
                    style={locale === "fa" ? { direction: "rtl", unicodeBidi: "isolate" } : undefined}
                  >
                    {timeAgoDisplay(c.createdAt, locale)}
                  </span>
                  )
                </span>
              ) : null}
            </div>
            <div className={styles.commentActions}>
              <button
                type="button"
                className={`${styles.commentActionBtn} ${styles.likebtn}`}
                onClick={() => likeAComment(c.id)}
                disabled={!authed || commentLikeBusyId === c.id}
                title={t("like_comment") || "Like comment"}>
                <span className={styles.likeIcon}>❤</span>
                <span className={styles.miniPill}>{likesCount}</span>
              </button>
              {canReply && (
                <button
                  type="button"
                  className={`${styles.commentActionBtn} ${styles.replyBtn}`}
                  onClick={() => setReplyingToId((r) => (r === c.id ? null : c.id))}
                  title={replyingToId === c.id ? (t("cancel_reply") || "Cancel reply") : (t("reply") || "Reply")}
                >
                  {replyingToId === c.id ? "✖" : "↩"}
                </button>
              )}
            </div>
          </div>
          <div className={styles.commentText}>{c.comment}</div>
          {canReply && replyingToId === c.id && (
            <div className={styles.replyForm}>
              <div className={styles.replyInputWrap}>
                <textarea
                  rows={2}
                  placeholder="Write a reply..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      submitComment(c.id);
                    }
                  }}
                />
                <button
                  type="button"
                  className={styles.replySendButton}
                  onClick={() => submitComment(c.id)}
                  disabled={!authed || !replyText.trim() || commentBusy}
                  title={t("send_reply") || "Send reply"}
                >
                  ➤
                </button>
              </div>
            </div>
          )}
          {repliesArr.length > 0 && (
            <div className={styles.commentReplies}>
              {visibleReplies.map((r) => renderComment(r, depth + 1))}
              {repliesArr.length > 1 && (
                <div className={styles.seeRepliesLine}>
                  <button
                    type="button"
                    className={styles.seeRepliesBtn}
                    aria-label={expanded ? (t("hide_replies") || "hide replies") : `${repliesArr.length} ${t("replies") || "replies"}`}
                    title={expanded ? (t("hide_replies") || "hide replies") : `${repliesArr.length} ${t("replies") || "replies"}`}
                    onClick={() =>
                      setExpandedReplies((prev) => ({
                        ...prev,
                        [c.id]: !expanded,
                      }))
                    }
                  >
                    ...
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  // Derive a deep-sorted copy: newest first for roots and replies
  const commentsArr = useMemo(() => {
    // Use initialComments if available and comments is empty, otherwise use comments
    const commentsToUse = Array.isArray(comments) && comments.length > 0
      ? comments
      : Array.isArray(initialComments) ? initialComments : [];

    const sortDesc = (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    const clone = (node) => ({
      ...node,
      replies: Array.isArray(node.replies) ? node.replies.map(clone) : [],
    });
    const deepSort = (arr) => {
      const out = arr.map(clone);
      out.forEach((n) => {
        if (Array.isArray(n.replies) && n.replies.length) {
          n.replies = deepSort(n.replies);
        }
      });
      out.sort(sortDesc);
      return out;
    };
    return deepSort(commentsToUse);
  }, [comments, initialComments]);
  const maxVisible = 3;
  const visible = showAll ? commentsArr : commentsArr.slice(0, maxVisible);

  // Compact mode render - simple buttons like Project-UI
  if (compactMode) {
    return (
      <div className={styles.compactWrapper}>
        <div className={styles.compactContainer}>
          <button
            type="button"
            onClick={likeEntity}
            className={`${styles.compactButton} ${isLiked ? styles.compactLiked : ''}`}
            title={isLiked ? (t("unlike") || "Unlike") : (t("like") || "Like")}
            disabled={!authed || likeBusy}
          >
            <span>{isLiked ? '❤️' : '🤍'}</span>
            <span>{likes || 0}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (inlineComments) {
                setShowInlineComments(!showInlineComments);
              } else {
                setShowCommentDialog(true);
              }
            }}
            className={styles.compactButton}
            title={t("comments") || "Comments"}
          >
            <span>💬</span>
            <span>{commentsArr.length || 0}</span>
          </button>

          {showShare && (
            <ShareComponent
              entityType={entityType}
              entityId={entityId}
              initialShares={initialShares}
              onUpdated={onUpdated}
              compactMode={true}
            />
          )}
        </div>

        {/* Inline Comments - shown below post */}
        {inlineComments && showInlineComments && (
          <div className={styles.inlineCommentsContainer}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitComment(null);
              }}
              className={styles.commentForm}
            >
              <div className={styles.commentInputWrap}>
                <textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      submitComment(null);
                    }
                  }}
                  placeholder={authed ? "Add a comment..." : "Login to comment"}
                  disabled={!authed}
                  required
                />
                <button
                  type="submit"
                  className={styles.sendButton}
                  disabled={!authed || !commentText.trim() || commentBusy}
                  title={t("send") || "Send"}
                >
                  ➤
                </button>
              </div>
            </form>

            <div className={styles.commentList}>
              {!commentsArr.length ? (
                <div className={styles.emptyState}>{t("no_comments_yet") || "No comments yet"}</div>
              ) : (
                <>
                  {visible.map((c) => renderComment(c, 0))}
                  {commentsArr.length > maxVisible && (
                    <div className={styles.toggleCommentsWrap}>
                      <button
                        type="button"
                        className={styles.toggleComments}
                        onClick={() => setShowAll((s) => !s)}
                      >
                        {showAll ? "Show less" : `Show all ${commentsArr.length} comments`}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}        {/* Comment Dialog */}
        {showCommentDialog && (
          <>
            <div
              className={styles.compactDialogOverlay}
              onClick={() => setShowCommentDialog(false)}
            />
            <div className={styles.compactCommentDialog}>
              <div className={styles.compactDialogContent}>
                <div className={styles.header}>
                  <h3 className={styles.heading}>
                    Comments
                    <span className={styles.countPill}>{commentsArr.length || 0}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowCommentDialog(false)}
                    style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', fontSize: '18px' }}
                  >
                    ✕
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitComment(null);
                  }}
                  className={styles.commentForm}
                >
                  <div className={styles.commentInputWrap}>
                    <textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          submitComment(null);
                        }
                      }}
                      placeholder={authed ? "Add a comment..." : "Login to comment"}
                      disabled={!authed}
                      required
                    />
                    <button
                      type="submit"
                      className={styles.sendButton}
                      disabled={!authed || !commentText.trim() || commentBusy}
                      title={t("send") || "Send"}
                    >
                      ➤
                    </button>
                  </div>
                </form>

                <div className={styles.commentList}>
                  {!commentsArr.length ? (
                    <div className={styles.emptyState}>{t("no_comments_yet") || "No comments yet"}</div>
                  ) : (
                    <>
                      {visible.map((c) => renderComment(c, 0))}
                      {commentsArr.length > maxVisible && (
                        <div className={styles.toggleCommentsWrap}>
                          <button
                            type="button"
                            className={styles.toggleComments}
                            onClick={() => setShowAll((s) => !s)}
                          >
                            {showAll ? "Show less" : `Show all ${commentsArr.length} comments`}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // Normal mode render - full container
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3 className={styles.heading}>
          Comments
          <span className={styles.countPill}>{commentsArr.length || 0}</span>
        </h3>
        <button
          type="button"
          onClick={likeEntity}
          className={styles.likeButton}
          title={isLiked ? "Unlike" : "Like"}
          disabled={!authed || likeBusy}
        >
          <span className={styles.likeIcon}>{isLiked ? "❤️" : "🤍"}</span>
          <span>{isLiked ? "Unlike" : "Like"}</span>
          <span className={styles.likePill}>{likes || 0}</span>
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitComment(null);
        }}
        className={styles.commentForm}
      >
        <div className={styles.commentInputWrap}>
          <textarea
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submitComment(null);
              }
            }}
            placeholder={authed ? "Add a comment..." : "Login to comment"}
            disabled={!authed}
            required
          />
          <button
            type="submit"
            className={styles.sendButton}
            disabled={!authed || !commentText.trim() || commentBusy}
            title={t("send") || "Send"}
          >
            ➤
          </button>
        </div>
      </form>

      <div className={styles.commentList}>
        {!commentsArr.length ? (
          <div className={styles.emptyState}>{t("no_comments_yet") || "No comments yet"}</div>
        ) : (
          <>
            {visible.map((c) => renderComment(c, 0))}
            {commentsArr.length > maxVisible && (
              <div className={styles.toggleCommentsWrap}>
                <button
                  type="button"
                  className={styles.toggleComments}
                  onClick={() => setShowAll((s) => !s)}
                >
                  {showAll ? "Show less" : `Show all ${commentsArr.length} comments`}
                </button>
              </div>
            )}
          </>
        )}


      </div>
    </div>
  );
}

export default LikeComments;
