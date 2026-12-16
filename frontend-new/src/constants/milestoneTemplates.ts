export interface MilestoneTemplate {
  name: string;
  nameFa: string;
}

export interface DomainMilestoneTemplates {
  [domain: string]: MilestoneTemplate[];
}

export const milestoneTemplates: DomainMilestoneTemplates = {
  "web-development": [
    { name: "Requirements Gathering & Analysis", nameFa: "گردآوری و تحلیل الزامات" },
    { name: "UI/UX Design", nameFa: "طراحی رابط کاربری" },
    { name: "Frontend Development", nameFa: "توسعه فرانت‌اند" },
    { name: "Backend Development", nameFa: "توسعه بک‌اند" },
    { name: "Testing & QA", nameFa: "تست و تضمین کیفیت" },
    { name: "Deployment & Go-Live", nameFa: "استقرار و راه‌اندازی" },
  ],
  "mobile-applications": [
    { name: "Requirements Analysis", nameFa: "تحلیل الزامات" },
    { name: "UI/UX Design", nameFa: "طراحی رابط کاربری" },
    { name: "App Development", nameFa: "توسعه اپلیکیشن" },
    { name: "Testing & QA", nameFa: "تست و تضمین کیفیت" },
    { name: "App StorefrontRounded Submission", nameFa: "ثبت در مارکت‌پلیس" },
    { name: "Launch & Monitoring", nameFa: "راه‌اندازی و پایش" },
  ],
  "ai-data-science": [
    { name: "Data Collection & Preparation", nameFa: "جمع‌آوری و آماده‌سازی داده" },
    { name: "Exploratory Data Analysis", nameFa: "تحلیل اکتشافی داده" },
    { name: "Model Development", nameFa: "توسعه مدل" },
    { name: "Model Training & Evaluation", nameFa: "آموزش و ارزیابی مدل" },
    { name: "Deployment & Integration", nameFa: "استقرار و یکپارچه‌سازی" },
    { name: "Monitoring & Maintenance", nameFa: "پایش و نگهداری" },
  ],
  "cybersecurity": [
    { name: "Risk Assessment", nameFa: "ارزیابی ریسک" },
    { name: "Security Architecture Design", nameFa: "طراحی معماری امنیتی" },
    { name: "Implementation & Hardening", nameFa: "پیاده‌سازی و سخت‌سازی" },
    { name: "Penetration Testing", nameFa: "تست نفوذ" },
    { name: "Remediation & Patching", nameFa: "رفع آسیب‌پذیری‌ها" },
    { name: "Go-Live & Monitoring", nameFa: "راه‌اندازی و پایش" },
  ],
  "civil-engineering": [
    { name: "Feasibility Study & Survey", nameFa: "مطالعه امکان‌سنجی و پیمایش" },
    { name: "Design & Engineering", nameFa: "طراحی و مهندسی" },
    { name: "Permits & Approvals", nameFa: "مجوزها و تأییدیه‌ها" },
    { name: "Construction Phase", nameFa: "فاز ساخت و ساز" },
    { name: "Quality Inspection", nameFa: "بازرسی کیفیت" },
    { name: "Handover & Completion", nameFa: "تحویل و تکمیل" },
  ],
  "industrial-mechanical": [
    { name: "Concept & Feasibility", nameFa: "کانسپت و امکان‌سنجی" },
    { name: "Detailed Design", nameFa: "طراحی دقیق" },
    { name: "Procurement & Fabrication", nameFa: "تأمین و ساخت" },
    { name: "Installation & Commissioning", nameFa: "نصب و راه‌اندازی" },
    { name: "Testing & Validation", nameFa: "تست و اعتبارسنجی" },
    { name: "Handover & Training", nameFa: "تحویل و آموزش" },
  ],
  "architecture-urban-design": [
    { name: "Site Analysis", nameFa: "تحلیل سایت" },
    { name: "Conceptual Design", nameFa: "طراحی مفهومی" },
    { name: "Detailed Design", nameFa: "طراحی دقیق" },
    { name: "Regulatory Approvals", nameFa: "تأییدیه‌های قانونی" },
    { name: "Construction Documentation", nameFa: "مستندات ساخت" },
    { name: "Project Completion", nameFa: "تکمیل پروژه" },
  ],
  "oil-gas-petrochemical": [
    { name: "Front-End Engineering Design (FEED)", nameFa: "طراحی مهندسی اولیه" },
    { name: "Detailed Engineering", nameFa: "مهندسی دقیق" },
    { name: "Procurement", nameFa: "تأمین تجهیزات" },
    { name: "Construction & Installation", nameFa: "ساخت و نصب" },
    { name: "Commissioning & Start-up", nameFa: "راه‌اندازی و استارت" },
    { name: "Handover", nameFa: "تحویل پروژه" },
  ],
  "renewable-energy": [
    { name: "Resource Assessment", nameFa: "ارزیابی منابع" },
    { name: "Feasibility Study", nameFa: "مطالعه امکان‌سنجی" },
    { name: "Design & Permitting", nameFa: "طراحی و اخذ مجوز" },
    { name: "Procurement", nameFa: "تأمین تجهیزات" },
    { name: "Construction", nameFa: "ساخت و ساز" },
    { name: "Grid Connection & Commissioning", nameFa: "اتصال به شبکه و راه‌اندازی" },
  ],
  "water-resources": [
    { name: "Hydrological Study", nameFa: "مطالعه هیدرولوژیکی" },
    { name: "Design & Planning", nameFa: "طراحی و برنامه‌ریزی" },
    { name: "Environmental Impact Assessment", nameFa: "ارزیابی اثرات محیطی" },
    { name: "Construction", nameFa: "ساخت و ساز" },
    { name: "Testing & Commissioning", nameFa: "تست و راه‌اندازی" },
    { name: "Operation & Maintenance", nameFa: "عملیات و نگهداری" },
  ],
  "environmental-protection": [
    { name: "Baseline Assessment", nameFa: "ارزیابی پایه" },
    { name: "Remediation Plan", nameFa: "برنامه اصلاح" },
    { name: "Implementation", nameFa: "اجرای پروژه" },
    { name: "Monitoring", nameFa: "پایش عملکرد" },
    { name: "Reporting & Compliance", nameFa: "گزارش‌دهی و انطباق" },
  ],
  "academic-research": [
    { name: "Literature Review", nameFa: "مرور ادبیات" },
    { name: "Hypothesis & Methodology", nameFa: "فرضیه و روش‌شناسی" },
    { name: "Data Collection", nameFa: "جمع‌آوری داده" },
    { name: "Analysis & Findings", nameFa: "تحلیل و یافته‌ها" },
    { name: "Dissertation / Report", nameFa: "مقاله / گزارش نهایی" },
  ],
  "innovation-inventions": [
    { name: "Ideation & Concept", nameFa: "ایده‌پردازی و کانسپت" },
    { name: "Prototype Development", nameFa: "توسعه نمونه اولیه" },
    { name: "Testing & Validation", nameFa: "تست و اعتبارسنجی" },
    { name: "IP Protection", nameFa: "حمایت از مالکیت فکری" },
    { name: "Commercialization", nameFa: "تجاری‌سازی" },
  ],
  "new-product-development": [
    { name: "Market Research", nameFa: "تحقیق بازار" },
    { name: "Product Design", nameFa: "طراحی محصول" },
    { name: "Prototyping", nameFa: "ساخت نمونه اولیه" },
    { name: "Testing & Refinement", nameFa: "تست و بهبود" },
    { name: "Launch Preparation", nameFa: "آماده‌سازی برای عرضه" },
    { name: "Product Launch", nameFa: "راه‌اندازی محصول" },
  ],
  "pharmaceutical-projects": [
    { name: "Drug Discovery", nameFa: "کشف دارویی" },
    { name: "Pre-Clinical Studies", nameFa: "مطالعات پیش‌بالینی" },
    { name: "Clinical Trials (Phase I)", nameFa: "آزمایش‌های بالینی (فاز I)" },
    { name: "Clinical Trials (Phase II-III)", nameFa: "آزمایش‌های بالینی (فاز II-III)" },
    { name: "Regulatory Approval", nameFa: "تأییدیه‌های سازمانی" },
    { name: "Manufacturing & Launch", nameFa: "تولید و عرضه" },
  ],
  "hospitals-medical-equipment": [
    { name: "Needs Assessment", nameFa: "برآورد نیازها" },
    { name: "Design & Planning", nameFa: "طراحی و برنامه‌ریزی" },
    { name: "Procurement & Installation", nameFa: "تأمین و نصب" },
    { name: "Staff Training", nameFa: "آموزش کارکنان" },
    { name: "Testing & Commissioning", nameFa: "تست و راه‌اندازی" },
    { name: "Operation & Maintenance", nameFa: "عملیات و نگهداری" },
  ],
  "digital-health": [
    { name: "Requirements & Compliance", nameFa: "الزامات و انطباق" },
    { name: "UX/UI Design", nameFa: "طراحی رابط کاربری" },
    { name: "Development", nameFa: "توسعه نرم‌افزار" },
    { name: "Testing & Security Audit", nameFa: "تست و ممیزی امنیتی" },
    { name: "Pilot Launch", nameFa: "راه‌اندازی پایلوت" },
    { name: "Full Deployment", nameFa: "استقرار کامل" },
  ],
  "education-learning": [
    { name: "Curriculum Design", nameFa: "طراحی محتوای آموزشی" },
    { name: "Content Development", nameFa: "تولید محتوا" },
    { name: "Platform Development", nameFa: "توسعه پلتفرم" },
    { name: "Pilot Testing", nameFa: "تست پایلوت" },
    { name: "Launch & Rollout", nameFa: "راه‌اندازی و گسترش" },
  ],
  "arts-cultural": [
    { name: "Concept & Theme", nameFa: "کانسپت و موضوع" },
    { name: "Planning & Budgeting", nameFa: "برنامه‌ریزی و بودجه" },
    { name: "Production", nameFa: "تولید محتوا" },
    { name: "Rehearsal / Preparation", nameFa: "تمرین / آماده‌سازی" },
    { name: "Event / Exhibition", nameFa: "رویداد / نمایشگاه" },
    { name: "Evaluation & Documentation", nameFa: "ارزیابی و مستندسازی" },
  ],
  "social-charity": [
    { name: "Needs Assessment", nameFa: "برآورد نیاز" },
    { name: "Campaign Planning", nameFa: "برنامه‌ریزی کمپین" },
    { name: "Fundraising", nameFa: "جذب کمک‌های مالی" },
    { name: "Implementation", nameFa: "اجرای فعالیت‌ها" },
    { name: "Monitoring & Reporting", nameFa: "پایش و گزارش‌دهی" },
  ],
  "banking-fintech": [
    { name: "Requirements & Compliance", nameFa: "الزامات و انطباق" },
    { name: "System Design", nameFa: "طراحی سیستم" },
    { name: "Development", nameFa: "توسعه" },
    { name: "Security & Penetration Testing", nameFa: "تست امنیتی و نفوذ" },
    { name: "Pilot & Regulatory Approval", nameFa: "پایلوت و تأییدیه‌های سازمانی" },
    { name: "Launch", nameFa: "راه‌اندازی" },
  ],
  "e-commerce": [
    { name: "Market Research", nameFa: "تحقیق بازار" },
    { name: "Platform Development", nameFa: "توسعه پلتفرم" },
    { name: "Product Listing & Integration", nameFa: "ثبت محصول و یکپارچه‌سازی" },
    { name: "Payment & Logistics Setup", nameFa: "تنظیم پرداخت و لجستیک" },
    { name: "Testing & Soft Launch", nameFa: "تست و راه‌اندازی آزمایشی" },
    { name: "Full Launch", nameFa: "راه‌اندازی کامل" },
  ],
  "investment-capital-markets": [
    { name: "Deal Sourcing", nameFa: "یافتن معاملات" },
    { name: "Due Diligence", nameFa: "بررسی due diligence" },
    { name: "Valuation & Structuring", nameFa: "ارزش‌گذاری و ساختاردهی" },
    { name: "Closing", nameFa: "تکمیل معامله" },
    { name: "Portfolio Monitoring", nameFa: "پایش پرتفوی" },
  ],
  "air-transportation": [
    { name: "Route Planning & Feasibility", nameFa: "برنامه‌ریزی مسیر و امکان‌سنجی" },
    { name: "Fleet Planning", nameFa: "برنامه‌ریزی ناوگان" },
    { name: "Regulatory Approvals", nameFa: "تأییدیه‌های سازمانی" },
    { name: "Operations Setup", nameFa: "برپایی عملیات" },
    { name: "Safety & Compliance Audit", nameFa: "ممیزی ایمنی و انطباق" },
    { name: "Launch", nameFa: "راه‌اندازی" },
  ],
  "land-transportation": [
    { name: "Route & Fleet Planning", nameFa: "برنامه‌ریزی مسیر و ناوگان" },
    { name: "Infrastructure Setup", nameFa: "برپایی زیرساخت" },
    { name: "Driver Recruitment & Training", nameFa: "استخدام و آموزش رانندگان" },
    { name: "Pilot Operations", nameFa: "عملیات پایلوت" },
    { name: "Full Operations", nameFa: "عملیات کامل" },
  ],
  "sea-transportation": [
    { name: "Route & Vessel Planning", nameFa: "برنامه‌ریزی مسیر و کشتی" },
    { name: "Port & Regulatory Approvals", nameFa: "تأییدیه‌های بنادر و سازمانی" },
    { name: "Fleet Acquisition / Chartering", nameFa: "تأمین ناوگان" },
    { name: "Operations Setup", nameFa: "برپایی عملیات" },
    { name: "Launch", nameFa: "راه‌اندازی" },
  ],
  "supply-chain-warehousing": [
    { name: "Network Design", nameFa: "طراحی شبکه لجستیک" },
    { name: "Warehouse Setup", nameFa: "برپایی انبار" },
    { name: "WMS Implementation", nameFa: "پیاده‌سازی سیستم مدیریت انبار" },
    { name: "Pilot Run", nameFa: "اجرای پایلوت" },
    { name: "Full Operations", nameFa: "عملیات کامل" },
  ],
  "media-production": [
    { name: "Concept Development", nameFa: "توسعه کانسپت" },
    { name: "Pre-Production", nameFa: "پیش‌تولید" },
    { name: "Production", nameFa: "تولید" },
    { name: "Post-Production", nameFa: "پس‌تولید" },
    { name: "Distribution & Launch", nameFa: "توزیع و راه‌اندازی" },
  ],
  "marketing-advertising": [
    { name: "Market Research", nameFa: "تحقیق بازار" },
    { name: "Strategy Development", nameFa: "توسعه استراتژی" },
    { name: "Creative Production", nameFa: "تولید محتوای تبلیغاتی" },
    { name: "Campaign Launch", nameFa: "راه‌اندازی کمپین" },
    { name: "Performance Analysis", nameFa: "تحلیل عملکرد" },
  ],
  "military-projects": [
    { name: "Mission Analysis", nameFa: "تحلیل ماموریت" },
    { name: "System Design", nameFa: "طراحی سیستم" },
    { name: "Development & Testing", nameFa: "توسعه و تست" },
    { name: "Integration", nameFa: "یکپارچه‌سازی" },
    { name: "Field Trials", nameFa: "آزمایش‌های میدانی" },
    { name: "Delivery", nameFa: "تحویل" },
  ],
  "national-security": [
    { name: "Threat Assessment", nameFa: "ارزیابی تهدید" },
    { name: "Architecture Design", nameFa: "طراحی معماری" },
    { name: "Development", nameFa: "توسعه" },
    { name: "Security Testing", nameFa: "تست امنیتی" },
    { name: "Deployment", nameFa: "استقرار" },
  ],
  "critical-infrastructure": [
    { name: "Risk Assessment", nameFa: "ارزیابی ریسک" },
    { name: "Design & Engineering", nameFa: "طراحی و مهندسی" },
    { name: "Procurement", nameFa: "تأمین تجهیزات" },
    { name: "Construction & Installation", nameFa: "ساخت و نصب" },
    { name: "Testing & Commissioning", nameFa: "تست و راه‌اندازی" },
    { name: "Handover", nameFa: "تحویل" },
  ],
};

export const getMilestoneTemplatesForDomain = (domain: string | undefined, lang: string = 'en'): { name: string; plannedDate: string | null }[] => {
  if (!domain || !milestoneTemplates[domain]) {
    return [];
  }

  const templates = milestoneTemplates[domain];
  return templates.map((template) => ({
    name: lang === 'fa' ? template.nameFa : template.name,
    plannedDate: null,
  }));
};
