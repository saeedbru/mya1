import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import AddProject from "./AddProject";
import styles from "./Projects.module.css";
import { t, getCurrentLanguage } from "../../i18n";
import projectDomains from "../../constants/projectDomains";
import {
  getTranslatedDomainLabel,
  getTranslatedGroupLabel,
} from "../../constants/projectDomainTranslations";
import AdSlot from "../../components/common/AdSlot";
import { getAPIBaseURL } from "../../utils/config";
import { setTitle } from "../../utils/title";

function Projects() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showAddProject, setShowAddProject] = useState(false);
  // UI state for search/filter/sort/pagination
  const [query, setQuery] = useState("");
  const [domainFilter, setDomainFilter] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;
  const token = localStorage.getItem("token");
  const API_BASE = getAPIBaseURL();

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const url = token
        ? `${API_BASE}/projects`
        : `${API_BASE}/public/projects`;

      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      const response = await fetch(url, { headers });
      const data = await response.json();

      if (Array.isArray(data)) {
        setProjects(data);
      } else {
        console.error("Expected an array, but got:", data);
      }
    } catch (error) {
      console.error("Error fetching projects:", error);
    } finally {
      setLoading(false);
    }
  }, [token, API_BASE]);

  // Build absolute URL for cover images (API_BASE declared above)
  const buildCoverSrc = (src) => {
    const placeholder = "https://via.placeholder.com/560x240?text=Project";
    if (!src) return placeholder;
    if (/^(https?:\/\/|blob:|data:)/i.test(src)) return src;
    return `${API_BASE}${src.startsWith("/") ? "" : "/"}${src}`;
  };

  // Derived filtered+sorted list
  const filteredProjects = useMemo(() => {
    const q = (query || "").toLowerCase().trim();
    let list = Array.isArray(projects) ? [...projects] : [];
    if (q) {
      list = list.filter((p) => {
        const name = String(p.projectname || "").toLowerCase();
        const client = String(p.client || "").toLowerCase();
        const domain = String(p.projectDomain || "").toLowerCase();
        return name.includes(q) || client.includes(q) || domain.includes(q);
      });
    }
    if (domainFilter) {
      list = list.filter((p) => String(p.projectDomain || "") === domainFilter);
    }
    // Sort
    list.sort((a, b) => {
      if (sortBy === "name") {
        return String(a.projectname || "").localeCompare(
          String(b.projectname || "")
        );
      }
      if (sortBy === "oldest") {
        const da = new Date(a.createdAt || a.date || 0).getTime();
        const db = new Date(b.createdAt || b.date || 0).getTime();
        return da - db;
      }
      // newest
      const da = new Date(a.createdAt || a.date || 0).getTime();
      const db = new Date(b.createdAt || b.date || 0).getTime();
      return db - da;
    });
    return list;
  }, [projects, query, domainFilter, sortBy]);

  // Pagination slice
  const total = filteredProjects.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageSafe = Math.min(Math.max(1, page), totalPages);
  const pageItems = useMemo(() => {
    const start = (pageSafe - 1) * PAGE_SIZE;
    return filteredProjects.slice(start, start + PAGE_SIZE);
  }, [filteredProjects, pageSafe]);

  useEffect(() => {
    loadProjects();
  }, [token, loadProjects]);

  // Dynamic title: A1 – Projects
  useEffect(() => {
    setTitle(t("projects") || "Projects");
  }, []);

  return (
    <div className={styles.container}>
      <div className={styles.layout}>
        <div className={styles.mainColumn}>
          <div className={styles.headerRow}>
            <div>
              <h2 className={styles.pageTitle}>{t("projects")}</h2>
              <p className={styles.subtleText}>
                {t("browseProjects") || "Browse, search and filter projects"}
              </p>
            </div>
            <div className={styles.headerActions}>
              <button
                className={styles.openAddProjectBtn}
                onClick={() => setShowAddProject(true)}
              >
                {t("addNewProject")}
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
              placeholder={t("searchProjects") || "Search projects..."}
              className={styles.searchInput}
            />
            <select
              value={domainFilter}
              onChange={(e) => {
                setDomainFilter(e.target.value);
                setPage(1);
              }}
              className={styles.select}
              aria-label={t("projectDomain") || "Project domain"}
            >
              <option value="">{t("allDomains") || "All domains"}</option>
              {projectDomains.map((g) => (
                <optgroup
                  key={g.group}
                  label={getTranslatedGroupLabel(g.group, getCurrentLanguage())}
                >
                  {g.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {getTranslatedDomainLabel(
                        opt.value,
                        getCurrentLanguage()
                      )}
                    </option>
                  ))}
                </optgroup>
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
            <p>{t("loading")}</p>
          ) : pageItems.length === 0 ? (
            <div className={styles.emptyState}>
              {t("noProjects") || "No projects found"}
            </div>
          ) : (
            <div className={styles.grid}>
              {pageItems.map((project) => (
                <div key={project.id} className={styles.card}>
                  <Link
                    to={`/projects/${project.id}`}
                    className={styles.cardLink}
                  >
                    <div className={styles.thumbWrap}>
                      <img
                        src={buildCoverSrc(project.coverimage)}
                        alt={project.projectname || "Project"}
                        className={styles.thumb}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.src =
                            "https://via.placeholder.com/560x240?text=Project";
                        }}
                      />
                    </div>
                    <div className={styles.cardBody}>
                      <div
                        className={styles.cardTitle}
                        title={project.projectname}
                      >
                        {project.projectname || `Project ${project.id}`}
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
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

        {/* Right sidebar: Custom Ads */}
        <aside className={styles.sidebar}>
          <div className={styles.adCard}>
            <div className={styles.adHeader}>
              {t("sponsored") || "Sponsored"}
            </div>
            {/* Reuse Home slideshow ads */}
            <AdSlot images={[]} height={180} fit="contain" />
            <div className={styles.adNote}>
              {t("customAdsHint") || "Place your custom ads here."}
            </div>
          </div>
        </aside>
      </div>

      {/* Add project modal */}
      {showAddProject && (
        <div
          className={styles.modalOverlay}
          onClick={() => setShowAddProject(false)}
        >
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className={styles.closeModalBtn}
              onClick={() => setShowAddProject(false)}
            >
              ×
            </button>
            <AddProject
              onAddProject={() => {
                setShowAddProject(false);
                loadProjects();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default Projects;
