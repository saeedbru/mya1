import React, { useEffect } from "react";
import styles from "./Documentation.module.css";
import { t, getLocale } from "../../i18n";
import { setTitle } from "../../utils/title";

function Documentation() {
  const isRtl = getLocale() === "fa";

  // Dynamic title: A1 – Documentation – <title>
  useEffect(() => {
    setTitle(t("documentation") || "Documentation", t("documentationTitle"));
  }, []);

  return (
    <div className={`${styles.container} ${isRtl ? styles.rtl : ""}`}>
      <div className={styles.content}>
        <header className={styles.header}>
          <h1 className={styles.title}>{t("documentationTitle")}</h1>
          <p className={styles.lastUpdated}>
            {t("documentationLastUpdated")}: {t("documentationDate")}
          </p>
        </header>

        <div className={styles.sections}>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("documentationIntroTitle")}
            </h2>
            <p className={styles.text}>{t("documentationIntroText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("documentationGettingStartedTitle")}
            </h2>
            <p className={styles.text}>
              {t("documentationGettingStartedText")}
            </p>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("documentationAccountSetupTitle")}
              </h3>
              <p className={styles.text}>
                {t("documentationAccountSetupText")}
              </p>
              <ul className={styles.list}>
                <li>{t("documentationCreateAccount")}</li>
                <li>{t("documentationVerifyEmail")}</li>
                <li>{t("documentationCompleteProfile")}</li>
                <li>{t("documentationSetPreferences")}</li>
              </ul>
            </div>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("documentationFirstStepsTitle")}
              </h3>
              <p className={styles.text}>{t("documentationFirstStepsText")}</p>
              <ul className={styles.list}>
                <li>{t("documentationExploreInterface")}</li>
                <li>{t("documentationCreateFirstProject")}</li>
                <li>{t("documentationInviteTeamMembers")}</li>
                <li>{t("documentationSetupNotifications")}</li>
              </ul>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("documentationProjectManagementTitle")}
            </h2>
            <p className={styles.text}>
              {t("documentationProjectManagementText")}
            </p>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("documentationCreateProjectTitle")}
              </h3>
              <p className={styles.text}>
                {t("documentationCreateProjectText")}
              </p>
              <ul className={styles.list}>
                <li>{t("documentationProjectBasicInfo")}</li>
                <li>{t("documentationProjectDescription")}</li>
                <li>{t("documentationProjectTimeline")}</li>
                <li>{t("documentationProjectTeamAssignment")}</li>
              </ul>
            </div>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("documentationTaskManagementTitle")}
              </h3>
              <p className={styles.text}>
                {t("documentationTaskManagementText")}
              </p>
              <ul className={styles.list}>
                <li>{t("documentationCreateTasks")}</li>
                <li>{t("documentationAssignTasks")}</li>
                <li>{t("documentationTrackProgress")}</li>
                <li>{t("documentationSetDeadlines")}</li>
              </ul>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("documentationCollaborationTitle")}
            </h2>
            <p className={styles.text}>{t("documentationCollaborationText")}</p>
            <ul className={styles.list}>
              <li>{t("documentationTeamCommunication")}</li>
              <li>{t("documentationFileSharing")}</li>
              <li>{t("documentationRealTimeUpdates")}</li>
              <li>{t("documentationCommentSystem")}</li>
              <li>{t("documentationNotificationCenter")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("documentationAdvancedFeaturesTitle")}
            </h2>
            <p className={styles.text}>
              {t("documentationAdvancedFeaturesText")}
            </p>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("documentationReportsTitle")}
              </h3>
              <p className={styles.text}>{t("documentationReportsText")}</p>
            </div>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("documentationIntegrationsTitle")}
              </h3>
              <p className={styles.text}>
                {t("documentationIntegrationsText")}
              </p>
            </div>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("documentationCustomizationTitle")}
              </h3>
              <p className={styles.text}>
                {t("documentationCustomizationText")}
              </p>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("documentationAPITitle")}
            </h2>
            <p className={styles.text}>{t("documentationAPIText")}</p>
            <ul className={styles.list}>
              <li>{t("documentationAPIAuthentication")}</li>
              <li>{t("documentationAPIEndpoints")}</li>
              <li>{t("documentationAPIRateLimit")}</li>
              <li>{t("documentationAPIExamples")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("documentationTroubleshootingTitle")}
            </h2>
            <p className={styles.text}>
              {t("documentationTroubleshootingText")}
            </p>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("documentationCommonIssuesTitle")}
              </h3>
              <ul className={styles.list}>
                <li>{t("documentationLoginIssues")}</li>
                <li>{t("documentationPerformanceIssues")}</li>
                <li>{t("documentationNotificationIssues")}</li>
                <li>{t("documentationSyncIssues")}</li>
              </ul>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("documentationBestPracticesTitle")}
            </h2>
            <p className={styles.text}>{t("documentationBestPracticesText")}</p>
            <ul className={styles.list}>
              <li>{t("documentationProjectOrganization")}</li>
              <li>{t("documentationTeamCommunicationTips")}</li>
              <li>{t("documentationDataBackup")}</li>
              <li>{t("documentationSecurity")}</li>
              <li>{t("documentationPerformanceOptimization")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("documentationSupportTitle")}
            </h2>
            <p className={styles.text}>{t("documentationSupportText")}</p>
            <div className={styles.contactInfo}>
              <p className={styles.contactItem}>
                <strong>{t("documentationSupportEmail")}:</strong>{" "}
                brumandfar@gmail.com
              </p>
              <p className={styles.contactItem}>
                <strong>{t("documentationSupportPhone")}:</strong> +989133419424
              </p>
              <p className={styles.contactItem}>
                <strong>{t("documentationSupportHours")}:</strong>{" "}
                {t("documentationSupportHoursTime")}
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default Documentation;
