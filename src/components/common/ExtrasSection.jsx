import React from "react";
import { t, getLocale } from "../../i18n";
import styles from "./ExtrasSection.module.css";

/**
 * Reusable extras section for entities (Additional Description / Technical Specifications)
 * - View mode: shows current-locale content with fallback
 * - Edit mode: single textarea per section bound to the current locale only
 *
 * Props:
 * - entity: { extraDescriptionEn, extraDescriptionFa, technicalSpecsEn, technicalSpecsFa }
 * - draft: same shape as entity for staging updates
 * - setDraft: function(draftUpdater)
 * - isEditing: boolean
 * - titleClassName: optional class for h3 titles (from page module)
 * - sectionClassName: optional class for content wrapper (from page module)
 */
export default function ExtrasSection({
  entity,
  draft,
  setDraft,
  isEditing,
  titleClassName = "",
  sectionClassName = "",
  selfEditing = false,
  canEdit = true,
  onSave, // async (partial) => void
  // Styling hooks from the parent page CSS module
  editButtonClassName = "",
  actionsContainerClassName = "",
  saveButtonClassName = "",
  cancelButtonClassName = "",
}) {
  const lc = getLocale();
  const isFa = lc === "fa";

  const descKey = isFa ? "extraDescriptionFa" : "extraDescriptionEn";
  const descFallbackKey = isFa ? "extraDescriptionEn" : "extraDescriptionFa";
  const specsKey = isFa ? "technicalSpecsFa" : "technicalSpecsEn";
  const specsFallbackKey = isFa ? "technicalSpecsEn" : "technicalSpecsFa";

  const viewDescPrimary = entity?.[descKey];
  const viewDescFallback = entity?.[descFallbackKey];
  const viewSpecsPrimary = entity?.[specsKey];
  const viewSpecsFallback = entity?.[specsFallbackKey];

  const [localEditing, setLocalEditing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [localDesc, setLocalDesc] = React.useState("");
  const [localSpecs, setLocalSpecs] = React.useState("");

  const effectiveEditing = selfEditing ? localEditing : !!isEditing;
  const editDescValue = selfEditing
    ? localDesc
    : (draft && draft[descKey]) ?? "";
  const editSpecsValue = selfEditing
    ? localSpecs
    : (draft && draft[specsKey]) ?? "";

  const beginLocalEdit = () => {
    if (!selfEditing) return;
    setLocalDesc(String(entity?.[descKey] || ""));
    setLocalSpecs(String(entity?.[specsKey] || ""));
    setLocalEditing(true);
  };
  const cancelLocalEdit = () => {
    if (!selfEditing) return;
    setLocalEditing(false);
  };
  const saveLocal = async () => {
    if (!selfEditing || !onSave) return;
    try {
      setSaving(true);
      const partial = { [descKey]: localDesc, [specsKey]: localSpecs };
      await onSave(partial);
      setLocalEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <h3 className={titleClassName} style={{ margin: 0 }}>
          {t("additionalDescription")}
        </h3>
        {selfEditing && canEdit && !effectiveEditing && (
          <button
            type="button"
            onClick={beginLocalEdit}
            className={editButtonClassName}
            style={!editButtonClassName ? { marginInlineStart: "auto" } : { marginInlineStart: "auto" }}
            title={t("edit")}
          >
            {t("edit")}
          </button>
        )}
      </div>

      {effectiveEditing ? (
        <div className={sectionClassName}>
          <div className={styles.row}>
            <div className={styles.col}>
              <label className={styles.label}>
                {isFa ? t("persian") : t("english")}
              </label>
              <textarea
                className={styles.textarea}
                rows={4}
                value={editDescValue}
                onChange={(e) =>
                  selfEditing
                    ? setLocalDesc(e.target.value)
                    : setDraft((d) => ({ ...(d || {}), [descKey]: e.target.value }))
                }
              />
            </div>
          </div>
        </div>
      ) : (
        <div className={sectionClassName}>
          <p style={{ whiteSpace: "pre-wrap" }}>
            {viewDescPrimary || viewDescFallback || "-"}
          </p>
        </div>
      )}

      <h3 className={titleClassName} style={{ marginTop: 16 }}>
        {t("technicalSpecifications")}
      </h3>
      {effectiveEditing ? (
        <div className={sectionClassName}>
          <div className={styles.row}>
            <div className={styles.col}>
              <label className={styles.label}>
                {isFa ? t("persian") : t("english")}
              </label>
              <textarea
                className={styles.textarea}
                rows={4}
                value={editSpecsValue}
                onChange={(e) =>
                  selfEditing
                    ? setLocalSpecs(e.target.value)
                    : setDraft((d) => ({ ...(d || {}), [specsKey]: e.target.value }))
                }
              />
            </div>
          </div>
        </div>
      ) : (
        <div className={sectionClassName}>
          <p style={{ whiteSpace: "pre-wrap" }}>
            {viewSpecsPrimary || viewSpecsFallback || "-"}
          </p>
        </div>
      )}

      {selfEditing && effectiveEditing && (
        <div
          className={actionsContainerClassName}
          style={
            !actionsContainerClassName
              ? { display: "flex", gap: 10, marginTop: 12 }
              : undefined
          }
        >
          <button
            type="button"
            onClick={saveLocal}
            disabled={saving}
            className={saveButtonClassName}
            title={t("save")}
          >
            {t("save")}
          </button>
          <button
            type="button"
            onClick={cancelLocalEdit}
            disabled={saving}
            className={cancelButtonClassName}
            title={t("cancel")}
          >
            {t("cancel")}
          </button>
        </div>
      )}
    </>
  );
}
