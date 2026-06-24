import React, { useRef, useState } from "react";
import { t } from "../../i18n";
import { getAPIBaseURL } from "../../utils/config";

/**
 * Reusable DocumentsTable component
 * Props:
 * - title?: string (section title, default "Documents")
 * - documents: Array<string | {file: string, title?: string}>
 * - onDelete: (filePath: string) => void
 * - onUpload: (files: FileList, title: string, inputRef: React.RefObject<HTMLInputElement>) => void
 *   (caller should build FormData and perform API call)
 * - newDocTitle: string
 * - setNewDocTitle: (val: string) => void
 * - classNames?: { container?: string; table?: string; button?: string }
 * - showAddRow?: boolean (default true)
 * - showDelete?: boolean (default true)
 */
export default function DocumentsTable({
  title = "Documents",
  documents = [],
  onDelete,
  onUpload,
  newDocTitle,
  setNewDocTitle,
  classNames = {},
  showAddRow = true,
  showDelete = true,
  canDownload = true,
  currentUser = null,
  isAdmin = false,
  isOwner = false,
  projectViewers = [],
  UserInputComponent = null,
}) {
  const docsInputRef = useRef(null);
  const [docVisibility, setDocVisibility] = useState("public");
  const [selectedViewers, setSelectedViewers] = useState([]);
  const [showViewersInput, setShowViewersInput] = useState(false);

  // Determine backend base (sync with api.js logic, but lightweight here to avoid import loops)
  const API_BASE =
    (typeof window !== "undefined" && window.__API_BASE) ||
    process.env.REACT_APP_API_URL ||
    getAPIBaseURL(); // centralized config

  const normalizedDocs = Array.isArray(documents)
    ? documents.map((d) =>
      typeof d === "object" && d !== null
        ? { file: d.file, title: d.title, visibility: d.visibility, viewers: d.viewers }
        : { file: d, title: undefined, visibility: "public", viewers: [] }
    )
    : [];

  // Filter documents based on visibility and user permissions
  const visibleDocs = normalizedDocs.filter(doc => {
    // Treat missing visibility as public for backward compatibility
    if (!doc.visibility || doc.visibility === "public") return true;
    if (isAdmin || isOwner) return true;

    const userEmail = currentUser?.email?.toLowerCase();
    const userId = currentUser?.id;

    // Check if user is in document viewers list
    if (Array.isArray(doc.viewers)) {
      const isViewer = doc.viewers.some(v =>
        String(v).toLowerCase() === userEmail || String(v) === userId
      );
      if (isViewer) return true;
    }

    // Check if user is in project viewers list (from SETTING)
    if (Array.isArray(projectViewers)) {
      const isProjectViewer = projectViewers.some(v =>
        String(v).toLowerCase() === userEmail
      );
      if (isProjectViewer) return true;
    }

    return false;
  });

  const handleFileChoose = (e) => {
    const files = e.target.files;
    if (!files || !files.length) return;
    if (typeof onUpload === "function") {
      const viewers = selectedViewers.map(v => v.email || v.username || v).filter(Boolean);
      onUpload(files, newDocTitle || (files[0] && files[0].name) || "", docsInputRef, {
        visibility: docVisibility,
        viewers: viewers
      });
    }
    // reset input value and state
    if (docsInputRef.current) docsInputRef.current.value = "";
    setSelectedViewers([]);
    setDocVisibility("public");
    setShowViewersInput(false);
  };

  return (
    <div className={classNames.container}>
      <h3>{title}</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {visibleDocs.length === 0 ? (
          <div style={{ padding: '8px', opacity: 0.7 }}>{t("no_documents_yet") || "No documents yet"}</div>
        ) : (
          visibleDocs.map((doc, idx) => {
            const filePath = doc.file;
            const titleText = doc.title || "";

            // Build absolute URL for download
            const buildAbsolute = (p) => {
              if (!p) return "";
              let out = p;
              if (!/^https?:\/\//i.test(out)) {
                if (!out.startsWith("/")) out = "/" + out;
                if (/^\/uploads\//i.test(out)) {
                  out = `${API_BASE.replace(/\/$/, "")}${out}`;
                }
              }
              return out;
            };
            const absoluteUrl = buildAbsolute(filePath);

            return (
              <div key={filePath + idx} style={{ padding: '8px', borderBottom: '1px solid #444' }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "space-between" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: 11, opacity: 0.65, marginRight: 6 }}>{idx + 1}.</span>
                    {canDownload && absoluteUrl ? (
                      <a
                        href={absoluteUrl}
                        download
                        style={{ wordBreak: "break-all", color: '#a5c8f7', textDecoration: 'none' }}
                        onMouseEnter={(e) => e.target.style.textDecoration = 'underline'}
                        onMouseLeave={(e) => e.target.style.textDecoration = 'none'}
                      >
                        {titleText || (filePath ? filePath.split("/").pop() : "(no title)")}
                      </a>
                    ) : (
                      <span style={{ wordBreak: "break-all" }}>
                        {titleText || (filePath ? filePath.split("/").pop() : "(no title)")}
                      </span>
                    )}
                  </div>
                  {showDelete && (
                    <button
                      type="button"
                      className={classNames.deleteButton}
                      onClick={() => typeof onDelete === "function" && onDelete(filePath)}
                      title="Delete"
                      aria-label="Delete document"
                    >
                      🗑
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
        {showAddRow && (
          <div style={{ padding: '8px', borderTop: '1px solid #555' }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <input
                  type="text"
                  placeholder={t("title") || "Title"}
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className={classNames.addButton}
                  onClick={() => docsInputRef.current && docsInputRef.current.click()}
                  disabled={!newDocTitle?.trim()}
                  title={newDocTitle?.trim() ? (t("select_files") || "Select file(s)") : (t("enter_title_first") || "Enter title first")}
                  aria-label={t("add_document") || "Add document"}
                >
                  +
                </button>
                <input
                  ref={docsInputRef}
                  type="file"
                  multiple
                  style={{ display: "none" }}
                  onChange={handleFileChoose}
                />
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: '13px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="docVisibility"
                    value="public"
                    checked={docVisibility === "public"}
                    onChange={(e) => {
                      setDocVisibility(e.target.value);
                      setShowViewersInput(false);
                    }}
                  />
                  {t("public") || "Public"}
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="docVisibility"
                    value="restricted"
                    checked={docVisibility === "restricted"}
                    onChange={(e) => {
                      setDocVisibility(e.target.value);
                      setShowViewersInput(true);
                    }}
                  />
                  {t("restricted") || "Restricted"}
                </label>
              </div>
              {showViewersInput && UserInputComponent && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ fontSize: '11px', opacity: 0.7 }}>
                    {t("selected_viewers") || "Selected viewers:"}
                  </div>
                  {selectedViewers.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 4 }}>
                      {selectedViewers.map((viewer, idx) => (
                        <span
                          key={idx}
                          style={{
                            fontSize: '11px',
                            padding: '2px 6px',
                            backgroundColor: '#444',
                            borderRadius: '3px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4
                          }}
                        >
                          {viewer.username || viewer.email || viewer}
                          <button
                            type="button"
                            onClick={() => setSelectedViewers(prev => prev.filter((_, i) => i !== idx))}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#f44336',
                              cursor: 'pointer',
                              padding: 0,
                              fontSize: '14px'
                            }}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <UserInputComponent
                    onUserReady={(user) => {
                      if (user && !selectedViewers.find(v => v.id === user.id)) {
                        setSelectedViewers(prev => [...prev, user]);
                      }
                    }}
                    inputName="doc-viewer-input"
                    placeholder={t("add_viewer") || "Add viewer..."}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
