import React from "react";
import { Link } from "react-router-dom";
import styles from "./Footer.module.css";
import { LinkedIn, Twitter, GitHub, Email, Phone } from "@mui/icons-material";
import { t, getLocale } from "../../i18n";

function Footer() {
  const currentYear = new Date().getFullYear();
  const isRtl = getLocale() === "fa";

  return (
    <footer className={styles.footer}>
      <div className={`${styles.container} ${isRtl ? styles.rtl : ""}`}>
        <div className={styles.grid}>
          {/* About Section */}
          <div className={styles.column}>
            <h3 className={styles.title}>{t("footerPlatformTitle")}</h3>
            <p className={styles.description}>
              {t("footerPlatformDescription")}
            </p>
            <div className={styles.social}>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialLink}
                aria-label="LinkedIn"
              >
                <LinkedIn />
              </a>
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialLink}
                aria-label="Twitter"
              >
                <Twitter />
              </a>
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.socialLink}
                aria-label="GitHub"
              >
                <GitHub />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className={`${styles.column} ${styles.hideOnMobile}`}>
            <h3 className={styles.title}>{t("footerQuickLinks")}</h3>
            <ul className={styles.links}>
              <li>
                <Link to="/projects" className={styles.link}>
                  {t("footerProjects")}
                </Link>
              </li>
              <li>
                <Link to="/activitys" className={styles.link}>
                  {t("footerActivities")}
                </Link>
              </li>
              <li>
                <Link to="/resources" className={styles.link}>
                  {t("footerResources")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Resources */}
          <div className={`${styles.column} ${styles.hideOnMobile}`}>
            <h3 className={styles.title}>{t("footerResources")}</h3>
            <ul className={styles.links}>
              <li>
                <Link to="/settings" className={styles.link}>
                  {t("footerSettings")}
                </Link>
              </li>
              <li>
                <Link to="/inbox" className={styles.link}>
                  {t("footerInbox")}
                </Link>
              </li>
              <li>
                <Link to="/help" className={styles.link}>
                  {t("footerHelpCenter")}
                </Link>
              </li>
              <li>
                <Link to="/documentation" className={styles.link}>
                  {t("footerDocumentation")}
                </Link>
              </li>
              <li>
                <Link to="/api" className={styles.link}>
                  {t("footerApiReference")}
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className={`${styles.column} ${styles.mobileContact}`}>
            <h3 className={styles.title}>{t("footerContactUs")}</h3>
            <ul className={styles.contact}>
              <li className={styles.contactItem}>
                <Email className={styles.contactIcon} />
                <a href="mailto:brumandfar@gmail.com" className={styles.link}>
                  brumandfar@gmail.com
                </a>
              </li>
              <li className={styles.contactItem}>
                <Phone className={styles.contactIcon} />
                <a href="tel:+989133419424" className={styles.link}>
                  +989133419424
                </a>
              </li>
              <li className={styles.contactItem}>
                <Email className={styles.contactIcon} />
                <Link to="/messages?admin=1" className={styles.link}>
                  {t("footerMessageAdmin") || "Message Admin"}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className={styles.bottom}>
          <div className={styles.bottomContent}>
            <p className={styles.copyright}>
              © {currentYear} {t("footerPlatformTitle")}.{" "}
              {t("footerAllRightsReserved")}
            </p>
            <div className={styles.bottomLinks}>
              <Link to="/privacy" className={styles.bottomLink}>
                {t("footerPrivacyPolicy")}
              </Link>
              <span className={styles.separator}>•</span>
              <Link to="/terms" className={styles.bottomLink}>
                {t("footerTermsOfResource")}
              </Link>
              <span className={styles.separator}>•</span>
              <Link to="/cookies" className={styles.bottomLink}>
                {t("footerCookiePolicy")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
