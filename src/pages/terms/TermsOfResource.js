import React, { useEffect } from "react";
import styles from "./TermsOfResource.module.css";
import { t, getLocale } from "../../i18n";
import { setTitle } from "../../utils/title";

function TermsOfResource() {
  const isRtl = getLocale() === "fa";

  // Dynamic title: A1 – Terms – <Title>
  useEffect(() => {
    const title = t("termsOfResourceTitle");
    setTitle(t("terms") || "Terms", title);
  }, []);

  return (
    <div className={`${styles.container} ${isRtl ? styles.rtl : ""}`}>
      <div className={styles.content}>
        <header className={styles.header}>
          <h1 className={styles.title}>{t("termsOfResourceTitle")}</h1>
          <p className={styles.lastUpdated}>
            {t("termsOfResourceLastUpdated")}: {t("termsOfResourceDate")}
          </p>
        </header>

        <div className={styles.sections}>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceIntroTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceIntroText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceAcceptanceTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceAcceptanceText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceResourcesTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceResourcesText")}</p>
            <ul className={styles.list}>
              <li>{t("termsOfResourceProjectManagement")}</li>
              <li>{t("termsOfResourceCollaboration")}</li>
              <li>{t("termsOfResourceFileSharing")}</li>
              <li>{t("termsOfResourceCommunication")}</li>
              <li>{t("termsOfResourceReporting")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceUserAccountTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceUserAccountText")}</p>
            <ul className={styles.list}>
              <li>{t("termsOfResourceAccurateInfo")}</li>
              <li>{t("termsOfResourceSecurePassword")}</li>
              <li>{t("termsOfResourceAccountSecurity")}</li>
              <li>{t("termsOfResourceNotifyChanges")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceRolesTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceRolesText")}</p>
            <ul className={styles.list}>
              <li>{t("termsOfResourceRoleAssignment")}</li>
              <li>{t("termsOfResourceRolePermissions")}</li>
              <li>{t("termsOfResourceRoleAcceptance")}</li>
              <li>{t("termsOfResourceRoleResponsibility")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceAccessControlTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceAccessControlText")}</p>
            <ul className={styles.list}>
              <li>{t("termsOfResourceVisibilityLevels")}</li>
              <li>{t("termsOfResourceEditPermissions")}</li>
              <li>{t("termsOfResourceCreatorRights")}</li>
              <li>{t("termsOfResourceAdminAuthority")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceDataPrivacyTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceDataPrivacyText")}</p>
            <ul className={styles.list}>
              <li>{t("termsOfResourceMaskingSystem")}</li>
              <li>{t("termsOfResourcePrivateData")}</li>
              <li>{t("termsOfResourcePendingRoles")}</li>
              <li>{t("termsOfResourceRejectedRoles")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceAcceptableUseTitle")}
            </h2>
            <p className={styles.text}>
              {t("termsOfResourceAcceptableUseText")}
            </p>
            <ul className={styles.list}>
              <li>{t("termsOfResourceNoIllegalContent")}</li>
              <li>{t("termsOfResourceNoHarassment")}</li>
              <li>{t("termsOfResourceNoSpam")}</li>
              <li>{t("termsOfResourceNoViolation")}</li>
              <li>{t("termsOfResourceNoHacking")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceIntellectualPropertyTitle")}
            </h2>
            <p className={styles.text}>
              {t("termsOfResourceIntellectualPropertyText")}
            </p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceUserContentTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceUserContentText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourcePaymentTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourcePaymentText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceTerminationTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceTerminationText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceLimitationTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceLimitationText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceDisclaimerTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceDisclaimerText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceGoverningLawTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceGoverningLawText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceChangesTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceChangesText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("termsOfResourceContactTitle")}
            </h2>
            <p className={styles.text}>{t("termsOfResourceContactText")}</p>
            <div className={styles.contactInfo}>
              <p>
                <strong>{t("termsOfResourceContactEmail")}:</strong>{" "}
                brumandfar@gmail.com
              </p>
              <p>
                <strong>{t("termsOfResourceContactPhone")}:</strong>{" "}
                +989133419424
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default TermsOfResource;
