import React, { useEffect } from "react";
import styles from "./APIReference.module.css";
import { t, getLocale } from "../../i18n";
import { setTitle } from "../../utils/title";

function APIReference() {
  const isRtl = getLocale() === "fa";

  // Dynamic title: A1 – API – <title>
  useEffect(() => {
    setTitle(t("api") || "API", t("apiReferenceTitle"));
  }, []);

  return (
    <div className={`${styles.container} ${isRtl ? styles.rtl : ""}`}>
      <div className={styles.content}>
        <header className={styles.header}>
          <h1 className={styles.title}>{t("apiReferenceTitle")}</h1>
          <p className={styles.lastUpdated}>
            {t("apiReferenceLastUpdated")}: {t("apiReferenceDate")}
          </p>
        </header>

        <div className={styles.sections}>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("apiReferenceIntroTitle")}
            </h2>
            <p className={styles.text}>{t("apiReferenceIntroText")}</p>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("apiReferenceAuthenticationTitle")}
            </h2>
            <p className={styles.text}>{t("apiReferenceAuthenticationText")}</p>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("apiReferenceTokenTitle")}
              </h3>
              <p className={styles.text}>{t("apiReferenceTokenText")}</p>
              <div className={styles.codeBlock}>
                <pre>{`POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "your_password"
}`}</pre>
              </div>
            </div>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("apiReferenceHeadersTitle")}
              </h3>
              <p className={styles.text}>{t("apiReferenceHeadersText")}</p>
              <div className={styles.codeBlock}>
                <pre>{`Authorization: Bearer YOUR_ACCESS_TOKEN
Content-Type: application/json`}</pre>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("apiReferenceEndpointsTitle")}
            </h2>
            <p className={styles.text}>{t("apiReferenceEndpointsText")}</p>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("apiReferenceProjectsTitle")}
              </h3>

              <div className={styles.apiMethod}>
                <div className={styles.methodHeader}>
                  <span className={styles.methodBadge + " " + styles.methodGet}>
                    GET
                  </span>
                  <span className={styles.methodPath}>/projects</span>
                </div>
                <p className={styles.text}>
                  {t("apiReferenceGetProjectsDesc")}
                </p>
                <div className={styles.codeBlock}>
                  <pre>{`GET /projects?page=1&limit=10&domain=web
Authorization: Bearer YOUR_TOKEN`}</pre>
                </div>
              </div>

              <div className={styles.apiMethod}>
                <div className={styles.methodHeader}>
                  <span
                    className={styles.methodBadge + " " + styles.methodPost}
                  >
                    POST
                  </span>
                  <span className={styles.methodPath}>/projects</span>
                </div>
                <p className={styles.text}>
                  {t("apiReferenceCreateProjectDesc")}
                </p>
                <div className={styles.codeBlock}>
                  <pre>{`POST /projects
Content-Type: application/json
Authorization: Bearer YOUR_TOKEN

{
  "title": "New Project",
  "description": "Project description",
  "domain": "web",
  "roles": ["owner"]
}`}</pre>
                </div>
              </div>

              <div className={styles.apiMethod}>
                <div className={styles.methodHeader}>
                  <span className={styles.methodBadge + " " + styles.methodPut}>
                    PUT
                  </span>
                  <span className={styles.methodPath}>/projects/:id</span>
                </div>
                <p className={styles.text}>
                  {t("apiReferenceUpdateProjectDesc")}
                </p>
                <div className={styles.codeBlock}>
                  <pre>{`PUT /projects/123
Content-Type: application/json
Authorization: Bearer YOUR_TOKEN

{
  "title": "Updated Project",
  "description": "Updated description"
}`}</pre>
                </div>
              </div>

              <div className={styles.apiMethod}>
                <div className={styles.methodHeader}>
                  <span
                    className={styles.methodBadge + " " + styles.methodDelete}
                  >
                    DELETE
                  </span>
                  <span className={styles.methodPath}>/projects/:id</span>
                </div>
                <p className={styles.text}>
                  {t("apiReferenceDeleteProjectDesc")}
                </p>
                <div className={styles.codeBlock}>
                  <pre>{`DELETE /projects/123
Authorization: Bearer YOUR_TOKEN`}</pre>
                </div>
              </div>
            </div>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("apiReferenceUsersTitle")}
              </h3>

              <div className={styles.apiMethod}>
                <div className={styles.methodHeader}>
                  <span className={styles.methodBadge + " " + styles.methodGet}>
                    GET
                  </span>
                  <span className={styles.methodPath}>/users/profile</span>
                </div>
                <p className={styles.text}>{t("apiReferenceGetProfileDesc")}</p>
                <div className={styles.codeBlock}>
                  <pre>{`GET /users/profile
Authorization: Bearer YOUR_TOKEN`}</pre>
                </div>
              </div>

              <div className={styles.apiMethod}>
                <div className={styles.methodHeader}>
                  <span className={styles.methodBadge + " " + styles.methodPut}>
                    PUT
                  </span>
                  <span className={styles.methodPath}>/users/profile</span>
                </div>
                <p className={styles.text}>
                  {t("apiReferenceUpdateProfileDesc")}
                </p>
                <div className={styles.codeBlock}>
                  <pre>{`PUT /users/profile
Content-Type: application/json
Authorization: Bearer YOUR_TOKEN

{
  "firstName": "John",
  "lastName": "Doe",
  "bio": "Software Developer"
}`}</pre>
                </div>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("apiReferenceResponsesTitle")}
            </h2>
            <p className={styles.text}>{t("apiReferenceResponsesText")}</p>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("apiReferenceSuccessTitle")}
              </h3>
              <p className={styles.text}>{t("apiReferenceSuccessText")}</p>
              <div className={styles.codeBlock}>
                <pre>{`{
  "success": true,
  "data": {
    "id": 123,
    "title": "Project Name",
    "created_at": "2025-12-08T10:00:00Z"
  },
  "message": "Project created successfully"
}`}</pre>
              </div>
            </div>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("apiReferenceErrorTitle")}
              </h3>
              <p className={styles.text}>{t("apiReferenceErrorText")}</p>
              <div className={styles.codeBlock}>
                <pre>{`{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input data",
    "details": {
      "title": "Title is required"
    }
  }
}`}</pre>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("apiReferenceStatusCodesTitle")}
            </h2>
            <p className={styles.text}>{t("apiReferenceStatusCodesText")}</p>

            <div className={styles.statusCodesTable}>
              <div className={styles.statusRow}>
                <span className={styles.statusCode + " " + styles.status200}>
                  200
                </span>
                <span className={styles.statusDesc}>
                  {t("apiReferenceStatus200")}
                </span>
              </div>
              <div className={styles.statusRow}>
                <span className={styles.statusCode + " " + styles.status201}>
                  201
                </span>
                <span className={styles.statusDesc}>
                  {t("apiReferenceStatus201")}
                </span>
              </div>
              <div className={styles.statusRow}>
                <span className={styles.statusCode + " " + styles.status400}>
                  400
                </span>
                <span className={styles.statusDesc}>
                  {t("apiReferenceStatus400")}
                </span>
              </div>
              <div className={styles.statusRow}>
                <span className={styles.statusCode + " " + styles.status401}>
                  401
                </span>
                <span className={styles.statusDesc}>
                  {t("apiReferenceStatus401")}
                </span>
              </div>
              <div className={styles.statusRow}>
                <span className={styles.statusCode + " " + styles.status403}>
                  403
                </span>
                <span className={styles.statusDesc}>
                  {t("apiReferenceStatus403")}
                </span>
              </div>
              <div className={styles.statusRow}>
                <span className={styles.statusCode + " " + styles.status404}>
                  404
                </span>
                <span className={styles.statusDesc}>
                  {t("apiReferenceStatus404")}
                </span>
              </div>
              <div className={styles.statusRow}>
                <span className={styles.statusCode + " " + styles.status500}>
                  500
                </span>
                <span className={styles.statusDesc}>
                  {t("apiReferenceStatus500")}
                </span>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("apiReferenceRateLimitTitle")}
            </h2>
            <p className={styles.text}>{t("apiReferenceRateLimitText")}</p>
            <ul className={styles.list}>
              <li>{t("apiReferenceRateLimit1")}</li>
              <li>{t("apiReferenceRateLimit2")}</li>
              <li>{t("apiReferenceRateLimit3")}</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>{t("apiReferenceSDKTitle")}</h2>
            <p className={styles.text}>{t("apiReferenceSDKText")}</p>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("apiReferenceJavaScriptTitle")}
              </h3>
              <div className={styles.codeBlock}>
                <pre>{`// Install: npm install a1-platform-sdk
import { A1Platform } from 'a1-platform-sdk';

const client = new A1Platform({
  apiKey: 'YOUR_API_KEY',
  baseURL: 'https://api.a1platform.ir'
});

// Get projects
const projects = await client.projects.list({
  page: 1,
  limit: 10
});

// Create project
const newProject = await client.projects.create({
  title: 'New Project',
  description: 'Project description',
  domain: 'web'
});`}</pre>
              </div>
            </div>

            <div className={styles.subsection}>
              <h3 className={styles.subsectionTitle}>
                {t("apiReferencePythonTitle")}
              </h3>
              <div className={styles.codeBlock}>
                <pre>{`# Install: pip install a1-platform-python
from a1_platform import A1Platform

client = A1Platform(
    api_key='YOUR_API_KEY',
    base_url='https://api.a1platform.ir'
)

# Get projects
projects = client.projects.list(page=1, limit=10)

# Create project
new_project = client.projects.create(
    title='New Project',
    description='Project description',
    domain='web'
)`}</pre>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              {t("apiReferenceSupportTitle")}
            </h2>
            <p className={styles.text}>{t("apiReferenceSupportText")}</p>
            <div className={styles.contactInfo}>
              <p className={styles.contactItem}>
                <strong>{t("apiReferenceSupportEmail")}:</strong>{" "}
                brumandfar@gmail.com
              </p>
              <p className={styles.contactItem}>
                <strong>{t("apiReferenceSupportPhone")}:</strong> +989133419424
              </p>
              <p className={styles.contactItem}>
                <strong>{t("apiReferenceBaseURL")}:</strong>{" "}
                https://api.a1platform.ir
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default APIReference;
