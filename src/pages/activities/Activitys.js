import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import AddActivity from "./AddActivity";
import styles from "./Activities.module.css";
import { t } from "../../i18n";
import { toDisplayDate, timeAgoDisplay } from "../../utils/date";
import { getAPIBaseURL } from "../../utils/config";
import AdSlot from "../../components/common/AdSlot";
import { setTitle } from "../../utils/title";

function Activitys({ pi }) {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentUser, setcurrentUser] = useState(null);
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;
  const token = localStorage.getItem("token");
  const [projects, setProjects] = useState([]);
  const [projectFilter, setProjectFilter] = useState("any"); // any | '-' | <projectId>

  const loadActivities = useCallback(async () => {
    setLoading(true);
    try {
      const url = token
        ? `${getAPIBaseURL()}/activitys`
        : `${getAPIBaseURL()}/public/activitys`;
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await fetch(url, { headers });
      const data = await response.json();
      if (Array.isArray(data)) {
        setActivities(data);
      } else {
        console.error("Expected an array, but got:", data);
      }
    } catch (error) {
      console.error("Error fetching activities:", error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      setcurrentUser(JSON.parse(storedUser));
    }
    loadActivities();
    // Projects for dropdown
    (async () => {
      try {
        const url = token
          ? `${getAPIBaseURL()}/projects`
          : `${getAPIBaseURL()}/public/projects`;
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const res = await fetch(url, { headers });
        const data = await res.json();
        if (Array.isArray(data)) setProjects(data);
      } catch (_) {}
    })();
  }, [token, loadActivities]);

  useEffect(() => {
    if (pi != null) setProjectFilter(String(pi));
  }, [pi]);

  const API_BASE = getAPIBaseURL();
  const buildCoverSrc = (src) => {
    const placeholder = "https://via.placeholder.com/560x240?text=Activity";
    if (!src) return placeholder;
    if (/^(https?:\/\/|blob:|data:)/i.test(src)) return src;
    return `${API_BASE}${src.startsWith("/") ? "" : "/"}${src}`;
  };

  const projectsById = useMemo(() => {
    const map = {};
    (projects || []).forEach((p) => {
      if (p && p.id != null) map[String(p.id)] = p;
    });
    return map;
  }, [projects]);

  const filteredActivities = useMemo(() => {
    const q = (query || "").toLowerCase().trim();
    let list = Array.isArray(activities) ? [...activities] : [];
    const effectivePF =
      projectFilter !== "any" ? projectFilter : pi != null ? String(pi) : "any";
    if (effectivePF !== "any") {
      const isUnassigned =
        effectivePF === "-" || effectivePF === "__unassigned__";
      if (isUnassigned) {
        list = list.filter((a) => !a?.projectID);
      } else {
        const pf = String(effectivePF);
        list = list.filter((a) => String(a?.projectID || "") === pf);
      }
    }
    if (q) {
      list = list.filter((a) => {
        const name = String(a.activityname || "").toLowerCase();
        const pid = String(a.projectID || "");
        const pname = projectsById[pid]?.projectname
          ? String(projectsById[pid].projectname).toLowerCase()
          : "";
        return name.includes(q) || (!!pname && pname.includes(q));
      });
    }
    list.sort((a, b) => {
      if (sortBy === "name") {
        return String(a.activityname || "").localeCompare(
          String(b.activityname || "")
        );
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
  }, [activities, query, sortBy, pi, projectFilter, projectsById]);

  // Dynamic title: A1 – Activities
  useEffect(() => {
    setTitle(t("activities") || "Activities");
  }, []);

  // Pagination
  const total = filteredActivities.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageSafe = Math.min(Math.max(1, page), totalPages);
  const pageItems = useMemo(() => {
    const start = (pageSafe - 1) * PAGE_SIZE;
    return filteredActivities.slice(start, start + PAGE_SIZE);
  }, [filteredActivities, pageSafe]);

  // eslint-disable-next-line no-unused-vars
  const deleteActivity = async (id) => {
    if (!currentUser || currentUser.role !== "Admin") {
      return;
    }
    try {
      const response = await fetch(`${getAPIBaseURL()}/activitys/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (response.ok) {
        setActivities((prev) => prev.filter((a) => a.id !== id));
      } else {
        console.error("Failed to delete activity", response.statusText);
      }
    } catch (err) {
      console.error("Error deleting activity:", err);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.layout}>
        <div className={styles.mainColumn}>
          <div className={styles.headerRow}>
            <div>
              <h1 className={styles.pageTitle}>
                {t("activities") || "Activities"}
              </h1>
              <p className={styles.subtleText}>
                {t("browseActivities") ||
                  "Browse, search and filter activities"}
              </p>
            </div>
            <div className={styles.headerActions}>
              <button
                className={styles.openAddActivityBtn}
                onClick={() => setShowAddActivity(true)}
              >
                {t("addNewActivity") || "Add new activity"}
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
              placeholder={t("searchActivities") || "Search activities..."}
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
              {t("noActivities") || "No activities found"}
            </div>
          ) : (
            <div className={styles.grid}>
              {pageItems.map((activity) => {
                const proj =
                  projectsById[String(activity.projectID || "")] || null;
                const images = Array.isArray(activity.images)
                  ? activity.images
                  : Array.isArray(activity.imageAlbum)
                  ? activity.imageAlbum
                  : [];
                const docs = Array.isArray(activity.documents)
                  ? activity.documents
                  : [];
                return (
                  <div key={activity.id} className={styles.card}>
                    <Link
                      to={`/activitys/${activity.id}`}
                      className={styles.cardLink}
                    >
                      <div className={styles.thumbWrap}>
                        <img
                          src={buildCoverSrc(activity.coverimage)}
                          alt={activity.activityname || "Activity"}
                          className={styles.thumb}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src =
                              "https://via.placeholder.com/560x240?text=Activity";
                          }}
                        />
                      </div>
                      <div className={styles.cardBody}>
                        <div
                          className={styles.cardTitle}
                          title={activity.activityname}
                        >
                          {activity.activityname || `Activity ${activity.id}`}
                        </div>
                        <div className={styles.metaList}>
                          {proj && (
                            <div>
                              <span className={styles.metaLabel}>
                                {t("project") || "Project"}:
                              </span>{" "}
                              {proj.projectname || `Project ${proj.id}`}
                            </div>
                          )}
                          <div className={styles.metaBadges}>
                            <div className={styles.countRow}>
                              {Array.isArray(images) && (
                                <span
                                  className={styles.chip}
                                  title={t("images") || "Images"}
                                >
                                  🖼 {images.length}
                                </span>
                              )}
                              {Array.isArray(docs) && (
                                <span
                                  className={styles.chip}
                                  title={t("documents") || "Documents"}
                                >
                                  📄 {docs.length}
                                </span>
                              )}
                              {activity.createdAt && (
                                <span
                                  className={styles.chip}
                                  title={toDisplayDate(activity.createdAt)}
                                >
                                  ⏱ {timeAgoDisplay(activity.createdAt)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </Link>
                    {String(activity.visibility || "").toLowerCase() ===
                      "private" && (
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

        {/* Sidebar */}
        <div className={styles.sidebar}>
          {/* Sponsored Ads */}
          <div className={styles.sidebarCard}>
            <h3 className={styles.sidebarTitle}>محتوای اسپانسرشده</h3>
            <AdSlot height={200} fit="contain" />
          </div>
        </div>
      </div>

      {/* Add activity modal */}
      {showAddActivity && (
        <div
          className={styles.modalOverlay}
          onClick={() => setShowAddActivity(false)}
        >
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className={styles.closeModalBtn}
              onClick={() => setShowAddActivity(false)}
            >
              ×
            </button>
            <AddActivity
              onAddActivity={() => {
                setShowAddActivity(false);
                loadActivities();
              }}
              currentProjectID={
                projectFilter !== "any" && projectFilter !== "-"
                  ? String(projectFilter)
                  : null
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default Activitys;
