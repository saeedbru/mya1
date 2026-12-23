import { UserProfile } from '../features/users/types/user.types';
import { API_BASE_URL } from './api';
import { toDisplayDate } from './date';
import { getUserDisplayName } from './userDisplayName';

export interface ResumeData {
  profile: UserProfile;
  experiences: any[];
  dateFormat?: string;
}

function getFullName(profile: UserProfile): string {
  return getUserDisplayName(profile, '');
}

function getJobTitle(profile: UserProfile): string {
  return profile.role || (profile.type === 'legal' ? 'Company' : 'Professional');
}

function toAbsoluteUrl(url: string): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  const base = (API_BASE_URL || '').replace(/\/$/, '');
  const path = url.startsWith('/') ? url : `/${url}`;
  return `${base}${path}`;
}

function toArray<T = any>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object') return [value] as T[];
  return [];
}

function formatExperienceItem(exp: any, locale: string, dateFormat?: string): string {
  const isFa = String(locale || '').toLowerCase().startsWith('fa');
  const title = exp.title || exp.entity?.projectname || exp.entity?.name || '';
  const role = exp.userRole || '';
  const start = exp.startDate ? toDisplayDate(exp.startDate, dateFormat) : '';
  const end = exp.endDate ? toDisplayDate(exp.endDate, dateFormat) : '';
  const presentLabel = isFa ? 'تا کنون' : 'Present';
  const dateRange = start ? `${start} - ${end || presentLabel}` : '';
  const description = typeof exp.description === 'object' && exp.description !== null
    ? Object.values(exp.description).filter(Boolean).join('. ')
    : (exp.description || '');

  let text = '';
  if (title) text += `<strong>${title}</strong>`;
  if (role) text += text ? ` | ${role}` : role;
  if (dateRange) text += text ? `<br><span class="resume-meta">${dateRange}</span>` : dateRange;
  if (description) text += `<p class="resume-description">${description}</p>`;
  return text;
}

function formatEducation(edu: Record<string, any>, dateFormat?: string): string {
  const degree = edu.degree || '';
  const field = edu.fieldOfStudy || '';
  const institution = edu.institution || '';
  const start = edu.startDate ? toDisplayDate(edu.startDate, dateFormat) : '';
  const end = edu.endDate ? toDisplayDate(edu.endDate, dateFormat) : '';
  const current = edu.current ? 'Present' : end;

  let text = `<strong>${degree}${field ? ` in ${field}` : ''}</strong>`;
  if (institution) text += ` - ${institution}`;
  if (start || end) text += `<br><span class="resume-meta">${start} - ${current}</span>`;
  return text;
}

function formatCertification(cert: Record<string, any>, dateFormat?: string): string {
  const name = cert.name || '';
  const issuer = cert.issuer || '';
  const issueDate = cert.issueDate ? toDisplayDate(cert.issueDate, dateFormat) : '';
  const expiryDate = cert.expiryDate ? toDisplayDate(cert.expiryDate, dateFormat) : '';
  const credentialId = cert.credentialId || '';

  let text = `<strong>${name}</strong>`;
  if (issuer) text += ` - ${issuer}`;
  if (issueDate || expiryDate) text += `<br><span class="resume-meta">${issueDate}${expiryDate ? ` - ${expiryDate}` : ''}</span>`;
  if (credentialId) text += `<br><span class="resume-id">ID: ${credentialId}</span>`;
  return text;
}

function formatCourse(course: Record<string, any>, dateFormat?: string): string {
  const name = course.name || '';
  const institution = course.institution || '';
  const completionDate = course.completionDate ? toDisplayDate(course.completionDate, dateFormat) : '';

  let text = `<strong>${name}</strong>`;
  if (institution) text += ` - ${institution}`;
  if (completionDate) text += `<br><span class="resume-meta">${completionDate}</span>`;
  return text;
}

export function buildResumeHtml(data: ResumeData): string {
  const { profile, experiences } = data;
  const locale = String((profile as any).locale || typeof window !== 'undefined' ? window.navigator.language : 'en');
  const isFa = locale.toLowerCase().startsWith('fa');
  const direction = isFa ? 'rtl' : 'ltr';
  const fontFamily = isFa
    ? "Tahoma, 'Arial', sans-serif"
    : "'Inter', 'Roboto', 'Helvetica', 'Arial', sans-serif";

  const fullName = getFullName(profile);
  const jobTitle = getJobTitle(profile);
  const email = profile.email || '';
  const phone = (profile as any).phone || '';
  const location = [profile.address, profile.city, profile.country].filter(Boolean).join(', ');
  const website = profile.website || '';
  const linkedIn = profile.linkedIn || '';
  const twitter = profile.twitter || '';
  const bio = profile.bio || '';
  const education = toArray((profile as any).education);
  const certifications = toArray((profile as any).certifications);
  const licenses = toArray((profile as any).licenses);
  const courses = toArray((profile as any).courses);

  const avatarUrl = toAbsoluteUrl(profile.avatar || '');

  const experienceItems = experiences.map((exp) => `<div class="resume-item">${formatExperienceItem(exp, locale, data.dateFormat)}</div>`).join('');
  const educationItems = education.map((edu: Record<string, unknown>) => `<div class="resume-item">${formatEducation(edu, data.dateFormat)}</div>`).join('');
  const certificationItems = certifications.map((cert: Record<string, unknown>) => `<div class="resume-item">${formatCertification(cert, data.dateFormat)}</div>`).join('');
  const licenseItems = licenses.map((lic: Record<string, unknown>) => `<div class="resume-item">${formatCertification(lic, data.dateFormat)}</div>`).join('');
  const courseItems = courses.map((course: Record<string, unknown>) => `<div class="resume-item">${formatCourse(course, data.dateFormat)}</div>`).join('');

  const experienceTitle = isFa ? 'تجربیات کاری' : 'Work Experience';
  const educationTitle = isFa ? 'تحصیلات' : 'Education';
  const certificationsTitle = isFa ? 'گواهینامه‌ها' : 'Certifications';
  const licensesTitle = isFa ? 'مجوزها' : 'Licenses';
  const coursesTitle = isFa ? 'دوره‌ها' : 'Courses';
  const noExperienceText = isFa ? 'تجربه کاری ثبت نشده است.' : 'No work experience recorded.';

  return `
    <div id="resume-template" dir="${direction}" lang="${isFa ? 'fa' : 'en'}" style="
      font-family: ${fontFamily};
      direction: ${direction};
      text-align: ${isFa ? 'right' : 'left'};
      unicode-bidi: bidi-override;
      padding: 0;
      background: #fff;
      color: #222;
      width: 210mm;
      min-height: 297mm;
      box-sizing: border-box;
      font-size: 10.5pt;
      line-height: 1.6;
    ">
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        #resume-template, #resume-template * { direction: ${direction}; text-align: ${isFa ? 'right' : 'left'}; }
        .resume-header {
          display: flex;
          gap: 24px;
          align-items: center;
          padding: 32px 40px 24px 40px;
          border-bottom: 3px solid #1a237e;
          background: #f8f9fc;
        }
        .resume-avatar {
          width: 96px;
          height: 96px;
          border-radius: 50%;
          object-fit: cover;
          border: 3px solid #fff;
          box-shadow: 0 2px 8px rgba(0,0,0,0.12);
          flex-shrink: 0;
          background: #e0e0e0;
        }
        .resume-header-text {
          flex: 1;
        }
        .resume-name {
          font-size: 22pt;
          font-weight: 700;
          color: #1a237e;
          margin-bottom: 4px;
          letter-spacing: 0.3px;
        }
        .resume-title {
          font-size: 12pt;
          color: #455a64;
          margin-bottom: 10px;
          font-weight: 500;
        }
        .resume-contact {
          display: flex;
          flex-wrap: wrap;
          gap: 6px 16px;
          font-size: 9.5pt;
          color: #546e7a;
        }
        .resume-contact-item {
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .resume-body {
          padding: 24px 40px 32px 40px;
        }
        .resume-section {
          margin-bottom: 22px;
        }
        .resume-section-title {
          font-size: 12pt;
          font-weight: 700;
          color: #1a237e;
          text-transform: uppercase;
          letter-spacing: 0.8px;
          border-bottom: 2px solid #e0e0e0;
          padding-bottom: 6px;
          margin-bottom: 12px;
        }
        .resume-item {
          margin-bottom: 10px;
          padding-left: 12px;
          border-left: 3px solid #c5cae9;
        }
        .resume-description {
          margin-top: 4px;
          color: #37474f;
          font-size: 10pt;
        }
        .resume-meta {
          color: #607d8b;
          font-size: 9.5pt;
        }
        .resume-id {
          color: #78909c;
          font-size: 9pt;
        }
        .resume-summary {
          color: #37474f;
          font-size: 10.5pt;
          line-height: 1.7;
        }
        .resume-empty {
          color: #90a4ae;
          font-style: italic;
          font-size: 10pt;
        }
        @media print {
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      </style>

      <div class="resume-header">
        ${avatarUrl ? `<img class="resume-avatar" src="${avatarUrl}" alt="${fullName}" onerror="this.style.display='none'" />` : ''}
        <div class="resume-header-text">
          <div class="resume-name">${fullName}</div>
          <div class="resume-title">${jobTitle}</div>
          <div class="resume-contact">
            ${email ? `<span class="resume-contact-item">${email}</span>` : ''}
            ${phone ? `<span class="resume-contact-item">${phone}</span>` : ''}
            ${location ? `<span class="resume-contact-item">${location}</span>` : ''}
             ${website ? `<span class="resume-contact-item">${website}</span>` : ''}
             ${linkedIn ? `<span class="resume-contact-item">${linkedIn}</span>` : ''}
             ${twitter ? `<span class="resume-contact-item">${twitter}</span>` : ''}
          </div>
        </div>
      </div>

      <div class="resume-body">
        ${bio ? `
        <div class="resume-section">
          <div class="resume-section-title">${isFa ? 'درباره من' : 'Professional Summary'}</div>
          <div class="resume-summary">${bio}</div>
        </div>
        ` : ''}

        <div class="resume-section">
          <div class="resume-section-title">${experienceTitle}</div>
          ${experiences.length > 0 ? experienceItems : `<div class="resume-empty">${noExperienceText}</div>`}
        </div>

        ${educationItems ? `
        <div class="resume-section">
          <div class="resume-section-title">${educationTitle}</div>
          ${educationItems}
        </div>
        ` : ''}

        ${licenseItems ? `
        <div class="resume-section">
          <div class="resume-section-title">${licensesTitle}</div>
          ${licenseItems}
        </div>
        ` : ''}

        ${certificationItems ? `
        <div class="resume-section">
          <div class="resume-section-title">${certificationsTitle}</div>
          ${certificationItems}
        </div>
        ` : ''}

        ${courseItems ? `
        <div class="resume-section">
          <div class="resume-section-title">${coursesTitle}</div>
          ${courseItems}
        </div>
        ` : ''}
      </div>
    </div>
  `;
}

export async function generateResumePdf(data: ResumeData, fileName?: string): Promise<void> {
  const html = buildResumeHtml(data);

  const printWindow = window.open('', '_blank', 'width=1000,height=800');
  if (!printWindow) {
    throw new Error('Popup blocked. Please allow popups for this site to generate the resume.');
  }

  printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${fileName || (data.profile.firstName && data.profile.lastName ? `${data.profile.firstName} ${data.profile.lastName} Resume` : 'Resume')}</title>
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
  </style>
</head>
<body>
  ${html}
  <script>
    window.focus();
    setTimeout(function() { window.print(); }, 200);
  </script>
</body>
</html>`);
  printWindow.document.close();
}
