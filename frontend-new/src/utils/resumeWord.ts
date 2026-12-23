import { UserProfile } from '../features/users/types/user.types';
import { Document, Packer, Paragraph, TextRun, AlignmentType, BorderStyle } from 'docx';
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
  if (title) text += title;
  if (role) text += text ? (isFa ? ' | ' : ' | ') + role : role;
  if (dateRange) text += text ? (isFa ? '\n' : '\n') + dateRange : dateRange;
  if (description) text += text ? '\n' + description : description;
  return text;
}

function formatEducation(edu: Record<string, any>, locale: string, dateFormat?: string): string {
  const isFa = String(locale || '').toLowerCase().startsWith('fa');
  const degree = edu.degree || '';
  const field = edu.fieldOfStudy || '';
  const institution = edu.institution || '';
  const start = edu.startDate ? toDisplayDate(edu.startDate, dateFormat) : '';
  const end = edu.endDate ? toDisplayDate(edu.endDate, dateFormat) : '';
  const current = edu.current ? (isFa ? 'تا کنون' : 'Present') : end;

  let text = `${degree}${field ? (isFa ? ' در ' : ' in ') + field : ''}`;
  if (institution) text += (isFa ? ' - ' : ' - ') + institution;
  if (start || end) text += (isFa ? '\n' : '\n') + `${start} - ${current}`;
  return text;
}

function formatCertification(cert: Record<string, any>, locale: string, dateFormat?: string): string {
  const isFa = String(locale || '').toLowerCase().startsWith('fa');
  const name = cert.name || '';
  const issuer = cert.issuer || '';
  const issueDate = cert.issueDate ? toDisplayDate(cert.issueDate, dateFormat) : '';
  const expiryDate = cert.expiryDate ? toDisplayDate(cert.expiryDate, dateFormat) : '';
  const credentialId = cert.credentialId || '';

  let text = name;
  if (issuer) text += (isFa ? ' - ' : ' - ') + issuer;
  if (issueDate || expiryDate) text += (isFa ? '\n' : '\n') + `${issueDate}${expiryDate ? (isFa ? ' - ' : ' - ') + expiryDate : ''}`;
  if (credentialId) text += (isFa ? '\n' : '\n') + (isFa ? 'شناسه: ' : 'ID: ') + credentialId;
  return text;
}

function formatCourse(course: Record<string, any>, locale: string, dateFormat?: string): string {
  const isFa = String(locale || '').toLowerCase().startsWith('fa');
  const name = course.name || '';
  const institution = course.institution || '';
  const completionDate = course.completionDate ? toDisplayDate(course.completionDate, dateFormat) : '';

  let text = name;
  if (institution) text += (isFa ? ' - ' : ' - ') + institution;
  if (completionDate) text += (isFa ? '\n' : '\n') + completionDate;
  return text;
}

function createContactParagraph(items: string[], isFa: boolean): Paragraph {
  const alignment = isFa ? AlignmentType.RIGHT : AlignmentType.LEFT;
  const separator = isFa ? '  |  ' : '  •  ';
  const filtered = items.filter(Boolean);
  const text = filtered.join(separator);

  return new Paragraph({
    alignment,
    children: [
      new TextRun({
        text,
        font: 'Tahoma',
        size: 20,
        break: 0,
      }),
    ],
    spacing: {
      after: 120,
    },
  });
}

function createSectionTitle(text: string, isFa: boolean): Paragraph {
  const alignment = isFa ? AlignmentType.RIGHT : AlignmentType.LEFT;
  return new Paragraph({
    alignment,
    children: [
      new TextRun({
        text: text.toUpperCase(),
        font: 'Tahoma',
        size: 22,
        bold: true,
      }),
    ],
    spacing: {
      before: 200,
      after: 80,
    },
    border: {
      bottom: {
        style: BorderStyle.SINGLE,
        size: 1,
        color: '1a237e',
      },
    },
  });
}

function createItemParagraph(text: string, isFa: boolean): Paragraph {
  const alignment = isFa ? AlignmentType.RIGHT : AlignmentType.LEFT;
  const lines = text.split('\n');
  const children = lines.map((line, index) => {
    if (index === 0) {
      return new TextRun({
        text: line,
        font: 'Tahoma',
        size: 20,
        bold: true,
      });
    }
    return [
      new TextRun({
        text: '\n' + line,
        font: 'Tahoma',
        size: 20,
        break: index > 0 ? 1 : 0,
      }),
    ];
  }).flat();

  return new Paragraph({
    alignment,
    children,
    spacing: {
      after: 80,
    },
    indent: isFa ? { right: 200 } : { left: 200 },
  });
}

export function buildResumeDoc(data: ResumeData): Document {
  const { profile, experiences, dateFormat } = data;
  const locale = String((profile as any).locale || typeof window !== 'undefined' ? window.navigator.language : 'en');
  const isFa = locale.toLowerCase().startsWith('fa');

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

  const contactItems = [email, phone, location, website, linkedIn, twitter].filter(Boolean);

  const experienceTitle = isFa ? 'تجربیات کاری' : 'WORK EXPERIENCE';
  const educationTitle = isFa ? 'تحصیلات' : 'EDUCATION';
  const certificationsTitle = isFa ? 'گواهینامه‌ها' : 'CERTIFICATIONS';
  const licensesTitle = isFa ? 'مجوزها' : 'LICENSES';
  const coursesTitle = isFa ? 'دوره‌ها' : 'COURSES';
  const noExperienceText = isFa ? 'تجربه کاری ثبت نشده است.' : 'No work experience recorded.';
  const summaryTitle = isFa ? 'درباره من' : 'PROFESSIONAL SUMMARY';

  const children: any[] = [];

  children.push(
    new Paragraph({
      alignment: isFa ? AlignmentType.RIGHT : AlignmentType.LEFT,
      children: [
        new TextRun({
          text: fullName,
          font: 'Tahoma',
          size: 32,
          bold: true,
        }),
      ],
      spacing: {
        after: 80,
      },
    })
  );

  children.push(
    new Paragraph({
      alignment: isFa ? AlignmentType.RIGHT : AlignmentType.LEFT,
      children: [
        new TextRun({
          text: jobTitle,
          font: 'Tahoma',
          size: 22,
          bold: false,
        }),
      ],
      spacing: {
        after: 120,
      },
    })
  );

  children.push(createContactParagraph(contactItems, isFa));

  if (bio) {
    children.push(createSectionTitle(summaryTitle, isFa));
    children.push(
      new Paragraph({
        alignment: isFa ? AlignmentType.RIGHT : AlignmentType.LEFT,
        children: [
          new TextRun({
            text: bio,
            font: 'Tahoma',
            size: 20,
          }),
        ],
        spacing: {
          after: 80,
        },
      })
    );
  }

  children.push(createSectionTitle(experienceTitle, isFa));

  if (experiences.length > 0) {
    experiences.forEach((exp) => {
      children.push(createItemParagraph(formatExperienceItem(exp, locale, dateFormat), isFa));
    });
  } else {
    children.push(
      new Paragraph({
        alignment: isFa ? AlignmentType.RIGHT : AlignmentType.LEFT,
        children: [
          new TextRun({
            text: noExperienceText,
            font: 'Tahoma',
            size: 20,
            italics: true,
            color: '90a4ae',
          }),
        ],
        spacing: {
          after: 80,
        },
      })
    );
  }

  if (education.length > 0) {
    children.push(createSectionTitle(educationTitle, isFa));
    education.forEach((edu) => {
      children.push(createItemParagraph(formatEducation(edu, locale, dateFormat), isFa));
    });
  }

  if (licenses.length > 0) {
    children.push(createSectionTitle(licensesTitle, isFa));
    licenses.forEach((lic) => {
      children.push(createItemParagraph(formatCertification(lic, locale, dateFormat), isFa));
    });
  }

  if (certifications.length > 0) {
    children.push(createSectionTitle(certificationsTitle, isFa));
    certifications.forEach((cert) => {
      children.push(createItemParagraph(formatCertification(cert, locale, dateFormat), isFa));
    });
  }

  if (courses.length > 0) {
    children.push(createSectionTitle(coursesTitle, isFa));
    courses.forEach((course) => {
      children.push(createItemParagraph(formatCourse(course, locale, dateFormat), isFa));
    });
  }

  return new Document({
    sections: [{
      properties: {
        page: {
          margin: {
            top: 1000,
            right: 1000,
            bottom: 1000,
            left: 1000,
          },
        },
      },
      children,
    }],
  });
}

export async function generateResumeWord(data: ResumeData, fileName?: string): Promise<void> {
  const doc = buildResumeDoc(data);
  const blob = await Packer.toBlob(doc);

  const fullName = data.profile.firstName && data.profile.lastName
    ? `${data.profile.firstName}_${data.profile.lastName}`
    : data.profile.username || data.profile.email || 'resume';

  const outputFileName = fileName || `${fullName}_Resume.docx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = outputFileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
