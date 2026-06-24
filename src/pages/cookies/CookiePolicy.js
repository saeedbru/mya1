import React, { useEffect } from "react";
import styles from "./CookiePolicy.module.css";
import { t, getLocale } from "../../i18n";
import { setTitle } from "../../utils/title";

function CookiePolicy() {
  const isRtl = getLocale() === "fa";

  // Dynamic title: A1 – Cookies – <title>
  useEffect(() => {
    setTitle(t("cookies") || "Cookies", t("cookiePolicyTitle"));
  }, []);

  return (
    <div className={`${styles.container} ${isRtl ? styles.rtl : ""}`}>
      <div className={styles.content}>
        <header className={styles.header}>
          <h1 className={styles.title}>{t("cookiePolicyTitle")}</h1>
          <p className={styles.lastUpdated}>
            {t("cookiePolicyLastUpdated")}: {t("cookiePolicyDate")}
          </p>
        </header>

        <div className={styles.sections}>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("cookiePolicyIntroTitle")}
            </h2>
            <p className={styles.text}>{t("cookiePolicyIntroText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("cookiePolicyWhatAreCookiesTitle")}
            </h2>
            <p className={styles.text}>{t("cookiePolicyWhatAreCookiesText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("cookiePolicyHowWeUseTitle")}
            </h2>
            <p className={styles.text}>{t("cookiePolicyHowWeUseText")}</p>
            <ul className={styles.list}>
              <li>{t("cookiePolicyAuthentication")}</li>
              <li>{t("cookiePolicyUserPreferences")}</li>
              <li>{t("cookiePolicySessionManagement")}</li>
              <li>{t("cookiePolicyAnalytics")}</li>
              <li>{t("cookiePolicyPerformance")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("cookiePolicyTypesOfCookiesTitle")}
            </h2>
            <p className={styles.text}>{t("cookiePolicyTypesOfCookiesText")}</p>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("cookiePolicyEssentialCookiesTitle")}
              </h3>
              <p className={styles.text}>
                {t("cookiePolicyEssentialCookiesText")}
              </p>
            </div>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("cookiePolicyAnalyticalCookiesTitle")}
              </h3>
              <p className={styles.text}>
                {t("cookiePolicyAnalyticalCookiesText")}
              </p>
            </div>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("cookiePolicyFunctionalCookiesTitle")}
              </h3>
              <p className={styles.text}>
                {t("cookiePolicyFunctionalCookiesText")}
              </p>
            </div>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("cookiePolicyTargetingCookiesTitle")}
              </h3>
              <p className={styles.text}>
                {t("cookiePolicyTargetingCookiesText")}
              </p>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("cookiePolicyThirdPartyTitle")}
            </h2>
            <p className={styles.text}>{t("cookiePolicyThirdPartyText")}</p>
            <ul className={styles.list}>
              <li>{t("cookiePolicyGoogleAnalytics")}</li>
              <li>{t("cookiePolicyCloudflare")}</li>
              <li>{t("cookiePolicyCDNServices")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("cookiePolicyManagingCookiesTitle")}
            </h2>
            <p className={styles.text}>
              {t("cookiePolicyManagingCookiesText")}
            </p>
            <ul className={styles.list}>
              <li>{t("cookiePolicyBrowserSettings")}</li>
              <li>{t("cookiePolicyDeleteCookies")}</li>
              <li>{t("cookiePolicyBlockCookies")}</li>
              <li>{t("cookiePolicyOptOut")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("cookiePolicyConsentTitle")}
            </h2>
            <p className={styles.text}>{t("cookiePolicyConsentText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("cookiePolicyDataRetentionTitle")}
            </h2>
            <p className={styles.text}>{t("cookiePolicyDataRetentionText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("cookiePolicyUpdatesTitle")}
            </h2>
            <p className={styles.text}>{t("cookiePolicyUpdatesText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("cookiePolicyContactTitle")}
            </h2>
            <p className={styles.text}>{t("cookiePolicyContactText")}</p>
            <div className={styles.contactInfo}>
              <p className={styles.contactItem}>
                <strong>{t("cookiePolicyContactEmail")}:</strong>{" "}
                brumandfar@gmail.com
              </p>
              <p className={styles.contactItem}>
                <strong>{t("cookiePolicyContactPhone")}:</strong> +989133419424
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default CookiePolicy;
