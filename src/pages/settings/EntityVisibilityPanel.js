import React, { useState, useMemo } from "react";
import styles from "./settings.module.css";
import { derivePermittedUsers } from "../../utils/rolePermissions";

/**
 * EntityVisibilityPanel
 * Props:
 *  - title: string (collection name label)
 *  - collection: key (projects | activitys | materials | tools)
 *  - items: array of entities
 *  - users: all users
 *  - onChangeVisibility(collection, id, visibility)
 *  - onAddAcl(collection, entity, mode, email)
 *  - onRemoveAcl(collection, entity, mode, email)
 *  - loading: boolean
 */
export default function EntityVisibilityPanel({
  title,
  collection,
  items = [],
  users = [],
  loading = false,
  filter = "",
  onChangeVisibility,
  onAddAcl,
  onRemoveAcl,
  updatingVisibilityKey,
  updatingAclKey,
  collapsible = false,
  collapsed = false,
  onToggleCollapse,
  visibilityCounts = {},
  totalCount = 0,
}) {
  const [expandedAcl, setExpandedAcl] = useState({}); // id:boolean

  const filtered = useMemo(() => {
    if (!filter) return items;
    const f = filter.toLowerCase();
    return items.filter((e) => {
      const name = (
        e.projectname ||
        e.activityname ||
        e.materialname ||
        e.toolname ||
        e.name ||
        e.id ||
        ""
      ).toString();
      return name.toLowerCase().includes(f);
    });
  }, [items, filter]);

  return (
    <div className={styles.panelWrapper}>
      <div className={styles.panelHeader}>
        <h3
          style={{
            margin: 0,
            display: "flex",
            alignItems: "center",
            gap: ".5rem",
          }}
        >
          {collapsible && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className={styles.collapseBtn}
              aria-label={collapsed ? "Expand section" : "Collapse section"}
            >
              {collapsed ? "+" : "−"}
            </button>
          )}
          {title}
          <span className={styles.countBadge}>
            {totalCount || filtered.length}
          </span>
          <span className={styles.subCounts}>
            {["public", "private", "hidden"]
              .filter((k) => visibilityCounts[k])
              .map((k) => (
                <span key={k} className={styles.subCountItem}>
                  {k}:{visibilityCounts[k]}
                </span>
              ))}
          </span>
        </h3>
      </div>
      {collapsible && collapsed && (
        <div className={styles.collapsedNote}>
          Collapsed ({filtered.length} items)
        </div>
      )}
      {collapsible && collapsed ? null : null}
      {loading && <div className={styles.loadingMini}>Loading...</div>}
      {!loading && filtered.length === 0 && (
        <div className={styles.empty}>No items</div>
      )}
      {!collapsed &&
        !loading &&
        filtered.slice(0, 200).map((e) => {
          const key = `${collection}:${e.id}`;
          const perms = derivePermittedUsers(e, users);
          const isAclOpen = !!expandedAcl[e.id];
          const [showAllEdit, showAllDelete] = expandedAcl[
            `__chips_${e.id}`
          ] || [false, false];
          const toggleEditExpand = () =>
            setExpandedAcl((s) => ({
              ...s,
              [`__chips_${e.id}`]: [!showAllEdit, showAllDelete],
            }));
          const toggleDeleteExpand = () =>
            setExpandedAcl((s) => ({
              ...s,
              [`__chips_${e.id}`]: [showAllEdit, !showAllDelete],
            }));
          const EDIT_LIMIT = 12;
          const DELETE_LIMIT = 12;
          return (
            <div key={e.id} className={styles.entityCard}>
              <div className={styles.entityCardTop}>
                <div className={styles.entityMeta}>
                  <div className={styles.entityName} title={e.id}>
                    {e.projectname ||
                      e.activityname ||
                      e.materialname ||
                      e.toolname ||
                      e.name ||
                      e.id}
                  </div>
                  <div className={styles.entityBadges}>
                    <span
                      className={`${styles.visBadge} ${
                        styles["vis_" + (e.visibility || "public")]
                      }`}
                    >
                      {e.visibility || "public"}
                    </span>
                  </div>
                </div>
                <div className={styles.entityControls}>
                  <select
                    value={e.visibility || "public"}
                    disabled={updatingVisibilityKey === key}
                    onChange={(ev) =>
                      onChangeVisibility(collection, e.id, ev.target.value)
                    }
                  >
                    {["public", "private", "hidden"].map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={styles.aclToggleBtn}
                    onClick={() =>
                      setExpandedAcl((s) => ({ ...s, [e.id]: !s[e.id] }))
                    }
                  >
                    {isAclOpen ? "Close ACL" : "Manage ACL"}
                  </button>
                </div>
              </div>
              <div className={styles.permsSummary}>
                <span className={styles.permLabel}>Edit:</span>
                {perms.edit.length ? (
                  <span className={styles.permChipsRow}>
                    {(showAllEdit
                      ? perms.edit
                      : perms.edit.slice(0, EDIT_LIMIT)
                    ).map((u) => {
                      const label = u?.name || u?.username || u?.email || "";
                      return (
                        <span
                          key={u?.email || label}
                          className={styles.permChip}
                          title={u?.email}
                        >
                          {label}
                        </span>
                      );
                    })}
                    {perms.edit.length > EDIT_LIMIT && (
                      <button
                        type="button"
                        className={styles.expandChipBtn}
                        onClick={toggleEditExpand}
                      >
                        {showAllEdit
                          ? "−"
                          : `+${perms.edit.length - EDIT_LIMIT}`}
                      </button>
                    )}
                  </span>
                ) : (
                  <span className={styles.noneText}>None</span>
                )}
                <span className={styles.permDivider}>|</span>
                <span className={styles.permLabel}>Delete:</span>
                {perms.delete.length ? (
                  <span className={styles.permChipsRow}>
                    {(showAllDelete
                      ? perms.delete
                      : perms.delete.slice(0, DELETE_LIMIT)
                    ).map((u) => {
                      const label = u?.name || u?.username || u?.email || "";
                      return (
                        <span
                          key={u?.email || label}
                          className={styles.permChip}
                          title={u?.email}
                        >
                          {label}
                        </span>
                      );
                    })}
                    {perms.delete.length > DELETE_LIMIT && (
                      <button
                        type="button"
                        className={styles.expandChipBtn}
                        onClick={toggleDeleteExpand}
                      >
                        {showAllDelete
                          ? "−"
                          : `+${perms.delete.length - DELETE_LIMIT}`}
                      </button>
                    )}
                  </span>
                ) : (
                  <span className={styles.noneText}>None</span>
                )}
              </div>
              {isAclOpen && (
                <div className={styles.aclSection}>
                  <AclEditor
                    entity={e}
                    collection={collection}
                    onAdd={onAddAcl}
                    onRemove={onRemoveAcl}
                    updatingAclKey={updatingAclKey}
                    users={users}
                  />
                </div>
              )}
            </div>
          );
        })}
      {!collapsed && filtered.length > 200 && (
        <div className={styles.note}>
          Showing first 200 results… refine your search.
        </div>
      )}
    </div>
  );
}

function AclEditor({
  entity,
  collection,
  onAdd,
  onRemove,
  updatingAclKey,
  users = [],
}) {
  const [editEmail, setEditEmail] = useState("");
  const [deleteEmail, setDeleteEmail] = useState("");
  const key = `${collection}:${entity.id}`;
  const disabled = updatingAclKey === key;
  const resolveEmail = (val) => {
    const raw = (val || "").trim();
    if (!raw) return "";
    if (raw.includes("@")) return raw.toLowerCase();
    // Try resolve by exact name/username or by best match
    const byExact = users.find(
      (u) =>
        (u.name && String(u.name).toLowerCase() === raw.toLowerCase()) ||
        (u.username && String(u.username).toLowerCase() === raw.toLowerCase())
    );
    if (byExact?.email) return String(byExact.email).toLowerCase();
    const byContains = users.find(
      (u) =>
        (u.name && String(u.name).toLowerCase().includes(raw.toLowerCase())) ||
        (u.username &&
          String(u.username).toLowerCase().includes(raw.toLowerCase()))
    );
    if (byContains?.email) return String(byContains.email).toLowerCase();
    return "";
  };
  const doAdd = (mode) => {
    const raw = mode === "edit" ? editEmail : deleteEmail;
    const email = resolveEmail(raw);
    if (!email) return;
    onAdd(collection, entity, mode, email, () => {
      if (mode === "edit") setEditEmail("");
      else setDeleteEmail("");
    });
  };
  return (
    <div className={styles.aclEditor}>
      <div className={styles.aclColumn}>
        <div className={styles.aclLabel}>Edit ACL</div>
        <div className={styles.aclInputRow}>
          <input
            list={`users-list-edit-${key}`}
            placeholder="Select user by name"
            value={editEmail}
            disabled={disabled}
            onChange={(e) => setEditEmail(e.target.value)}
          />
          <datalist id={`users-list-edit-${key}`}>
            {users.map((u) => (
              <option
                key={u.id || u.email}
                value={u.email || u.username || u.name}
              >
                {(u.name || u.username || u.email) +
                  (u.email ? ` — ${u.email}` : "")}
              </option>
            ))}
          </datalist>
          <button disabled={disabled} onClick={() => doAdd("edit")}>
            Add
          </button>
        </div>
        <div className={styles.aclChips}>
          {(entity.acl?.edit || []).map((em) => {
            const user = (
              Array.isArray(window.__allUsersCache)
                ? window.__allUsersCache
                : []
            ).find?.((u) => (u.email || "").toLowerCase() === em.toLowerCase());
            const label = user?.name || user?.username || em;
            return (
              <span className={styles.aclChip} key={em} title={em}>
                {label}
                <button
                  onClick={() => onRemove(collection, entity, "edit", em)}
                >
                  ×
                </button>
              </span>
            );
          })}
          {(!entity.acl || !(entity.acl.edit || []).length) && (
            <span className={styles.aclEmpty}>Empty</span>
          )}
        </div>
      </div>
      <div className={styles.aclColumn}>
        <div className={styles.aclLabel}>Delete ACL</div>
        <div className={styles.aclInputRow}>
          <input
            list={`users-list-delete-${key}`}
            placeholder="Select user by name"
            value={deleteEmail}
            disabled={disabled}
            onChange={(e) => setDeleteEmail(e.target.value)}
          />
          <datalist id={`users-list-delete-${key}`}>
            {users.map((u) => (
              <option
                key={u.id || u.email}
                value={u.email || u.username || u.name}
              >
                {(u.name || u.username || u.email) +
                  (u.email ? ` — ${u.email}` : "")}
              </option>
            ))}
          </datalist>
          <button disabled={disabled} onClick={() => doAdd("delete")}>
            Add
          </button>
        </div>
        <div className={styles.aclChips}>
          {(entity.acl?.delete || []).map((em) => {
            const user = (
              Array.isArray(window.__allUsersCache)
                ? window.__allUsersCache
                : []
            ).find?.((u) => (u.email || "").toLowerCase() === em.toLowerCase());
            const label = user?.name || user?.username || em;
            return (
              <span className={styles.aclChip} key={em} title={em}>
                {label}
                <button
                  onClick={() => onRemove(collection, entity, "delete", em)}
                >
                  ×
                </button>
              </span>
            );
          })}
          {(!entity.acl || !(entity.acl.delete || []).length) && (
            <span className={styles.aclEmpty}>Empty</span>
          )}
        </div>
      </div>
    </div>
  );
}
