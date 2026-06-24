import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import AddResource from "./AddResource.js";
import { normAssignStatus } from "../../utils/roles.js";
import { isViewerInRoleAudience } from "../../utils/privacy.js";
import { PendingIcon, MaskedIcon } from "../../components/icons/StatusIcons.jsx";
import AdSlot from "../../components/common/AdSlot.jsx";
import { t } from "../../i18n/index.js";
import { toDisplayDate, timeAgoDisplay } from "../../utils/date.js";
import { displayName } from "../../components/common/UserAvatar.jsx";
import { getAPIBaseURL } from "../../utils/config.js";
import { setTitle } from "../../utils/title.js";
import { subscribe, SYNC_KEYS } from "../../utils/syncBus.js";
import styles from "./resources.module.css";

function Resources({ pi, ai }) {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentUser, setcurrentUser] = useState(null);
  const [showAddResource, setshowAddResource] = useState(false);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;
  const token = localStorage.getItem("token");
  const API_BASE = getAPIBaseURL();
  const [usersById, setUsersById] = useState({});
  const [projects, setProjects] = useState([]);
  const [projectFilter, setProjectFilter] = useState("any"); // "any" or project id string
  const [activitiesById, setActivitiesById] = useState({});

  const loadResources = useCallback(async () => {
    setLoading(true);
    try {
      const url = token
        ? `${API_BASE}/resources`
        : `${API_BASE}/public/resources`;
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await fetch(url, { headers });
      const data = await response.json();
      if (Array.isArray(data)) {
        setResources(data);
      }
    } catch (error) {
    } finally {
      setLoading(false);
    }
  }, [token, API_BASE]);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      setcurrentUser(JSON.parse(storedUser));
    }
    loadResources();
    // Load users once for resolving IDs to names
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/public/users`);
        const data = await res.json();
        if (Array.isArray(data)) {
          const map = {};
          data.forEach((u) => {
            if (u && u.id != null) map[String(u.id)] = u;
          });
          setUsersById(map);
        }
      } catch (_) {}
    })();
    // Load projects for project filter dropdown
    (async () => {
      try {
        const url = token
          ? `${API_BASE}/projects`
          : `${API_BASE}/public/projects`;
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await fetch(url, { headers });
        const data = await res.json();
        if (Array.isArray(data)) setProjects(data);
      } catch (_) {}
    })();
    // Load activities once for 'used in project' filtering
    (async () => {
      try {
        const url = token
          ? `${API_BASE}/activitys`
          : `${API_BASE}/public/activitys`;
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await fetch(url, { headers });
        const data = await res.json();
        if (Array.isArray(data)) {
          const map = {};
          for (const a of data) {
            if (a && a.id != null) map[String(a.id)] = a;
          }
          setActivitiesById(map);
        }
      } catch (_) {}
    })();
  }, [token, loadResources, API_BASE]);

  // If embedded in a project context (pi), initialize the project filter accordingly
  useEffect(() => {
    if (pi != null) setProjectFilter(String(pi));
  }, [pi]);

  // Dynamic title: A1 – Resources
  useEffect(() => {
    setTitle(t("resources") || "Resources");
  }, []);

  // Cross-page sync: when assignment status/masking changes in inbox, update resources
  useEffect(() => {
    const unsubscribe = subscribe(SYNC_KEYS.ASSIGNMENT_CHANGED, (payload) => {
      try {
        if (!payload || payload.collection !== "resources") return;
        
        setResources((prevResources) => 
          prevResources.map((resource) => {
            if (String(resource.id) !== String(payload.entityId)) return resource;
            
            // If resource has assignments array, patch the specific assignment
            if (Array.isArray(resource.assignments) && payload.role) {
              return {
                ...resource,
                assignments: resource.assignments.map((assignment) => {
                  const roleMatch = String(assignment.role || "").toLowerCase() === String(payload.role || "").toLowerCase();
                  const targetUserMatch = payload.targetUserId 
                    ? String(assignment.targetUserId || "") === String(payload.targetUserId)
                    : true;
                  
                  return roleMatch && targetUserMatch 
                    ? { ...assignment, masking: payload.masking }
                    : assignment;
                }),
              };
            }
            
            // Legacy: single assignment object
            return {
              ...resource,
              assignment: { ...(resource.assignment || {}), masking: payload.masking },
            };
          })
        );
      } catch (error) {
        console.error("Error syncing resource assignment:", error);
      }
    });
    
    return unsubscribe;
  }, []);

  const deleteResource = async (id) => {
    if (!currentUser || currentUser.role !== "Admin") {
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/resources/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        setResources(resources.filter((resource) => resource.id !== id));
      } else {
        console.error("Failed to delete resource", response.statusText);
      }
    } catch (error) {
      console.error("Error deleting resource:", error);
    }
  };

  const buildCoverSrc = (src) => {
    const placeholder = "https://via.placeholder.com/560x240?text=Resource";
    if (!src) return placeholder;
    if (/^(https?:\/\/|blob:|data:)/i.test(src)) return src;
    return `${API_BASE}${src.startsWith("/") ? "" : "/"}${src}`;
  };

  const resolveUserName = (id, fallback) => {
    const idStr = id == null ? "" : String(id);
    const u = idStr && usersById[idStr];
    if (u) return displayName(u) || "";
    if (fallback && String(fallback) !== idStr) return String(fallback);
    return "";
  };

  // Derived filtered+sorted list, with optional project filter
  const filteredResources = useMemo(() => {
    const q = (query || "").toLowerCase().trim();
    let list = Array.isArray(resources) ? [...resources] : [];
    const effectivePF =
      projectFilter !== "any" ? projectFilter : pi != null ? String(pi) : "any";
    if (effectivePF !== "any") {
      const isUnassigned =
        effectivePF === "__unassigned__" || effectivePF === "-";
      if (isUnassigned) {
        list = list.filter((t) => {
          const ids = t?.ActivityID;
          if (Array.isArray(ids)) return ids.filter(Boolean).length === 0;
          return !ids; // treat null/undefined/empty/0 as unassigned
        });
      } else {
        const pf = String(effectivePF);
        list = list.filter((t) => {
          // If resource has any activity whose project matches pf, include it
          const ids = Array.isArray(t?.ActivityID)
            ? t.ActivityID
            : t?.ActivityID
            ? [t.ActivityID]
            : [];
          const usedInProject = ids.some((aid) => {
            const a = activitiesById[String(aid)];
            if (!a) return false;
            const apid = String(
              a?.projectID || a?.projectId || a?.projectid || ""
            );
            return apid && apid === pf;
          });
          if (usedInProject) return true;
          // Fallback: also include if resource's primary project matches
          return String(t.projectID || "") === pf;
        });
      }
    }
    if (q) {
      list = list.filter((t) =>
        String(t.resourcename || t.resourcename || "")
          .toLowerCase()
          .includes(q)
      );
    }
    list.sort((a, b) => {
      if (sortBy === "name") {
        return String(a.resourcename || a.resourcename || "").localeCompare(String(b.resourcename || b.resourcename || ""));
      }
      if (sortBy === "oldest") {
        const da = new Date(a.createdAt || a.date || 0).getTime();
        const db = new Date(b.createdAt || b.date || 0).getTime();
        return da - db;
      }
      const da = new Date(a.createdAt || a.date || 0).getTime();
      const db = new Date(b.createdAt || b.date || 0).getTime();
      return db - da;
    });
    return list;
  }, [resources, query, sortBy, pi, projectFilter, activitiesById]);

  // Pagination
  const total = filteredResources.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageSafe = Math.min(Math.max(1, page), totalPages);
  const pageItems = useMemo(() => {
    const start = (pageSafe - 1) * PAGE_SIZE;
    const items = filteredResources.slice(start, start + PAGE_SIZE);
    return items;
  }, [filteredResources, pageSafe]);

  return (
    <div className={styles.container}>
      <div className={styles.layout}>
        <div className={styles.mainColumn}>
          <div className={styles.headerRow}>
            <div>
              <h1 className={styles.pageTitle}>
                {t("resources") || "Resources"}
              </h1>
              <p className={styles.subtleText}>
                {t("browseResources") || "Browse, search and filter resources"}
              </p>
            </div>
            <div className={styles.headerActions}>
              <button
                className={styles.openAddResourceBtn}
                onClick={() => setshowAddResource(true)}
              >
                {t("addNewResource") || "Add new resource"}
              </button>
            </div>
          </div>

          {/* Controls */}
          <div className={styles.controlsBar}>
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={t("searchResources") || "Search resources..."}
              className={styles.searchInput}
            />
            <select
              value={projectFilter}
              onChange={(e) => {
                setProjectFilter(e.target.value);
                setPage(1);
              }}
              className={styles.select}
              aria-label={t("project") || "Project"}
            >
              <option value="any">{t("allProjects") || "All projects"}</option>
              <option value="-">{t("unassigned") || "Unassigned"}</option>
              {projects
                .slice()
                .sort((a, b) =>
                  String(a.projectname || "").localeCompare(
                    String(b.projectname || "")
                  )
                )
                .map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.projectname || `Project ${p.id}`}
                  </option>
                ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={styles.select}
              aria-label={t("sortBy") || "Sort by"}
            >
              <option value="newest">{t("newest") || "Newest"}</option>
              <option value="oldest">{t("oldest") || "Oldest"}</option>
              <option value="name">{t("nameAZ") || "Name (A-Z)"}</option>
            </select>
          </div>

          {/* Grid */}
          {loading ? (
            <p>{t("loading") || "Loading..."}</p>
          ) : pageItems.length === 0 ? (
            <div className={styles.emptyState}>
              {t("noResources") || "No resources found"}
            </div>
          ) : (
            <div className={styles.grid}>
              {pageItems.map((resource) => {
                const status = resource.assignment?.status;
                const st = normAssignStatus(status);
                const vis = resource.assignment?.visibility;
                const inAudience = isViewerInRoleAudience(resource, currentUser);
                const statusPrivate = st === "private" || st === "masked";
                const isAdmin =
                  String(currentUser?.role || "").toLowerCase() === "admin";
                const isSelf = (userId) =>
                  String(userId || "") === String(currentUser?.id || "");

                // Provider masking state from backend
                const providerState = resource.providerMaskingState || "public";
                const effProviderMasked =
                  !!resource.providerMasked || (statusPrivate && !inAudience);

                return (
                  <div key={resource.id} className={styles.card}>
                    <Link
                      to={`/resources/${resource.id}`}
                      className={styles.cardLink}
                    >
                      <div className={styles.thumbWrap}>
                        <img
                          src={buildCoverSrc(
                            resource.coverImage || resource.coverimage
                          )}
                          alt={resource.resourcename || resource.resourcename || "Resource"}
                          className={styles.thumb}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src =
                              "https://via.placeholder.com/560x240?text=Resource";
                          }}
                        />
                      </div>
                      <div className={styles.cardBody}>
                        <div
                          className={styles.cardTitle}
                          title={resource.resourcename || resource.resourcename}
                        >
                          {resource.resourcename || resource.resourcename || `Resource ${resource.id}`}
                        </div>
                        <div className={styles.metaList}>
                          <div className={styles.metaBadges}>
                            {Array.isArray(resource.tags) &&
                              resource.tags.length > 0 && (
                                <div className={styles.tagRow}>
                                  {resource.tags.slice(0, 3).map((tag, idx) => (
                                    <span key={idx} className={styles.chip}>
                                      {String(tag)}
                                    </span>
                                  ))}
                                  {resource.tags.length > 3 && (
                                    <span className={styles.chip}>
                                      +{resource.tags.length - 3}
                                    </span>
                                  )}
                                </div>
                              )}
                            <div className={styles.countRow}>
                              {Array.isArray(resource.images) && (
                                <span
                                  className={styles.chip}
                                  title={t("images") || "Images"}
                                >
                                  🖼 {resource.images.length}
                                </span>
                              )}
                              {Array.isArray(resource.documents) && (
                                <span
                                  className={styles.chip}
                                  title={t("documents") || "Documents"}
                                >
                                  📄 {resource.documents.length}
                                </span>
                              )}
                              {resource.createdAt && (
                                <span
                                  className={styles.chip}
                                  title={toDisplayDate(resource.createdAt)}
                                >
                                  ⏱ {timeAgoDisplay(resource.createdAt)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </Link>
                    {/* Private chip */}
                    {vis === "private" && (
                      <span
                        className={`${styles.statusChip} ${styles.statusPrivate}`}
                      >
                        private
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          <div className={styles.paginationRow}>
            <button
              className={styles.pageBtn}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={pageSafe <= 1}
            >
              {t("prev") || "Prev"}
            </button>
            <span className={styles.pageInfo}>
              {t("page") || "Page"} {pageSafe} / {totalPages}
            </span>
            <button
              className={styles.pageBtn}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={pageSafe >= totalPages}
            >
              {t("next") || "Next"}
            </button>
          </div>
        </div>

        {/* Right sidebar */}
        <aside className={styles.sidebar}>
          <div className={styles.adCard}>
            <div className={styles.adHeader}>
              {t("sponsored") || "Sponsored"}
            </div>
            <AdSlot images={[]} height={180} fit="contain" />
            <div className={styles.adNote}>
              {t("customAdsHint") || "Place your custom ads here."}
            </div>
          </div>
        </aside>
      </div>

      {/* Add resource modal */}
      {showAddResource && (
        <div
          className={styles.modalOverlay}
          onClick={() => setshowAddResource(false)}
        >
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className={styles.closeModalBtn}
              onClick={() => setshowAddResource(false)}
            >
              ×
            </button>
            <AddResource
              onAddResource={() => {
                setshowAddResource(false);
                loadResources();
              }}
              pi={pi}
              ai={ai}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default Resources;
