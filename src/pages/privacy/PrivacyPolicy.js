import React, { useEffect } from "react";
import styles from "./PrivacyPolicy.module.css";
import { t, getLocale } from "../../i18n";
import { setTitle } from "../../utils/title";

function PrivacyPolicy() {
  const isRtl = getLocale() === "fa";

  // Dynamic title: A1 – Privacy – <title>
  useEffect(() => {
    setTitle(t("privacy") || "Privacy", t("privacyPolicyTitle"));
  }, []);

  return (
    <div className={`${styles.container} ${isRtl ? styles.rtl : ""}`}>
      <div className={styles.content}>
        <header className={styles.header}>
          <h1 className={styles.title}>{t("privacyPolicyTitle")}</h1>
          <p className={styles.lastUpdated}>
            {t("privacyPolicyLastUpdated")}: {t("privacyPolicyDate")}
          </p>
        </header>

        <div className={styles.sections}>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("privacyPolicyIntroTitle")}
            </h2>
            <p className={styles.text}>{t("privacyPolicyIntroText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("privacyPolicyInfoCollectTitle")}
            </h2>
            <p className={styles.text}>{t("privacyPolicyInfoCollectText")}</p>
            <ul className={styles.list}>
              <li>{t("privacyPolicyPersonalInfo")}</li>
              <li>{t("privacyPolicyUsageData")}</li>
              <li>{t("privacyPolicyTechnicalData")}</li>
              <li>{t("privacyPolicyProjectData")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("privacyPolicyProjectData")}
            </h2>
            <p className={styles.text}>{t("privacyPolicyProjectDataText")}</p>
            <ul className={styles.list}>
              <li>{t("privacyPolicyProjectInfo")}</li>
              <li>{t("privacyPolicyAssignments")}</li>
              <li>{t("privacyPolicyRoles")}</li>
              <li>{t("privacyPolicyAccessControl")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("privacyPolicyRoleAssignmentsTitle")}
            </h2>
            <p className={styles.text}>{t("privacyPolicyRoleAssignmentsText")}</p>
            <ul className={styles.list}>
              <li>{t("privacyPolicyRoleVisibility")}</li>
              <li>{t("privacyPolicyMaskingStates")}</li>
              <li>{t("privacyPolicyCreatorAccess")}</li>
              <li>{t("privacyPolicyEditPermissions")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("privacyPolicyMaskingTitle")}
            </h2>
            <p className={styles.text}>{t("privacyPolicyMaskingText")}</p>
            <ul className={styles.list}>
              <li>{t("privacyPolicyPublicVisibility")}</li>
              <li>{t("privacyPolicyPrivateVisibility")}</li>
              <li>{t("privacyPolicyMaskedVisibility")}</li>
              <li>{t("privacyPolicyPendingStatus")}</li>
              <li>{t("privacyPolicyRejectedStatus")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("privacyPolicyShareTitle")}
            </h2>
            <p className={styles.text}>{t("privacyPolicyShareText")}</p>
            <ul className={styles.list}>
              <li>{t("privacyPolicyShareConsent")}</li>
              <li>{t("privacyPolicyShareLegal")}</li>
              <li>{t("privacyPolicyShareService")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("privacyPolicySecurityTitle")}
            </h2>
            <p className={styles.text}>{t("privacyPolicySecurityText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("privacyPolicyCookiesTitle")}
            </h2>
            <p className={styles.text}>{t("privacyPolicyCookiesText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("privacyPolicyRightsTitle")}
            </h2>
            <p className={styles.text}>{t("privacyPolicyRightsText")}</p>
            <ul className={styles.list}>
              <li>{t("privacyPolicyRightAccess")}</li>
              <li>{t("privacyPolicyRightCorrect")}</li>
              <li>{t("privacyPolicyRightDelete")}</li>
              <li>{t("privacyPolicyRightPortability")}</li>
              <li>{t("privacyPolicyRightObject")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("privacyPolicyRetentionTitle")}
            </h2>
            <p className={styles.text}>{t("privacyPolicyRetentionText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("privacyPolicyChangesTitle")}
            </h2>
            <p className={styles.text}>{t("privacyPolicyChangesText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("privacyPolicyContactTitle")}
            </h2>
            <p className={styles.text}>{t("privacyPolicyContactText")}</p>
            <div className={styles.contactInfo}>
              <p>
                <strong>{t("privacyPolicyContactEmail")}:</strong>{" "}
                brumandfar@gmail.com
              </p>
              <p>
                <strong>{t("privacyPolicyContactPhone")}:</strong> +989133419424
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default PrivacyPolicy;
