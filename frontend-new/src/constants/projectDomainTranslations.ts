export interface DomainTranslations {
  groups: Record<string, string>;
  domains: Record<string, string>;
  ui?: Record<string, string>;
}

export const projectDomainTranslations: Record<string, DomainTranslations> = {
  fa: {
    groups: {
      "Information Technology & Software": "فناوری اطلاعات و نرم‌افزار",
      "Engineering & Construction": "مهندسی و ساخت‌وساز",
      "Energy & Environment": "انرژی و محیط‌زیست",
      "Healthcare & Medical": "سلامت و پزشکی",
      "Health & Medical": "سلامت و پزشکی",
      "Finance & Business": "مالی و کسب‌وکار",
      "Marketing & Media": "بازاریابی و رسانه",
      "Education & Research": "آموزش و تحقیقات",
      "Manufacturing & Production": "تولید و صنعت",
      "Transportation & Logistics": "حمل‌ونقل و لجستیک",
      "Creative & Design": "خلاقیت و طراحی",
      "Defense & Security": "دفاع و امنیت",
      "Research & Development (R&D)": "پژوهش و توسعه (R&D)",
      "Cultural, Educational & Social": "فرهنگی، آموزشی و اجتماعی",
      "Communications & Media": "ارتباطات و رسانه",
    },
    domains: {
      "web-development": "توسعه وب",
      "mobile-applications": "اپلیکیشن‌های موبایل",
      "ai-data-science": "هوش مصنوعی و علم داده",
      "cybersecurity": "امنیت سایبری",
      "civil-engineering": "مهندسی عمران (ساختمان، پل، جاده)",
      "industrial-mechanical": "پروژه‌های صنعتی و مکانیکی",
      "architecture-urban-design": "معماری و طراحی شهری",
      "oil-gas-petrochemical": "نفت، گاز و پتروشیمی",
      "renewable-energy": "انرژی تجدیدپذیر (خورشیدی، بادی، آبی)",
      "water-resources": "مدیریت آب و منابع طبیعی",
      "environmental-protection": "پروژه‌های حفاظت محیط‌زیست",
      "hospitals-clinics": "بیمارستان‌ها و کلینیک‌ها",
      "pharmaceutical-biotech": "دارویی و بیوتکنولوژی",
      "medical-devices": "تجهیزات و دستگاه‌های پزشکی",
      "public-health": "ابتکارات بهداشت عمومی",
      "digital-health": "سلامت دیجیتال (تله‌مدیسین، سلامت الکترونیک)",
      "training-development": "آموزش و توسعه",
      "research-development": "تحقیق و توسعه",
      "online-learning": "یادگیری آنلاین",
      "automotive-aerospace": "خودروسازی و هوافضا",
      "food-beverage": "غذا و نوشیدنی",
      "textile-apparel": "نساجی و پوشاک",
      "electronics-hardware": "الکترونیک و سخت‌افزار",
      "supply-chain": "زنجیره تأمین",
      "shipping-freight": "حمل‌ونقل و بار",
      "fleet-management": "مدیریت ناوگان",
      "public-transportation": "حمل‌ونقل عمومی",
      "graphic-design": "طراحی گرافیک",
      "video-animation": "ویدیو و انیمیشن",
      "game-development": "توسعه بازی",
      "fashion-design": "طراحی مد",
      "academic-research": "پژوهش دانشگاهی",
      "innovation-inventions": "نوآوری و اختراعات",
      "new-product-development": "توسعه محصول جدید",
      "pharmaceutical-projects": "پروژه‌های داروسازی",
      "hospitals-medical-equipment": "بیمارستان‌ها و تجهیزات پزشکی",
      "intelligence-surveillance": "اطلاعات و نظارت",
      "education-learning": "آموزش و یادگیری",
      "arts-cultural": "هنر و فرهنگ",
      "social-charity": "اجتماعی و خیریه",
      "banking-fintech": "بانکداری و فین‌تک",
      "e-commerce": "تجارت الکترونیک",
      "investment-capital-markets": "سرمایه‌گذاری و بازار سرمایه",
      "air-transportation": "حمل‌ونقل هوایی",
      "land-transportation": "حمل‌ونقل زمینی",
      "sea-transportation": "حمل‌ونقل دریایی",
      "supply-chain-warehousing": "زنجیره تأمین و انبارداری",
      "media-production": "تولید رسانه (فیلم، موسیقی، محتوا)",
      "marketing-advertising": "بازاریابی و تبلیغات",
      "military-projects": "پروژه‌های نظامی",
      "national-security": "امنیت ملی",
      "critical-infrastructure": "زیرساخت‌های حیاتی",
    },
    ui: {
      projectDomain: "حوزه پروژه",
      selectDomain: "انتخاب حوزه",
      projectNameMin: "نام باید حداقل ۳ کاراکتر باشد",
      projectNameMax: "نام نباید بیشتر از ۱۰۰ کاراکتر باشد",
      projectNameRequired: "نام الزامی است",
    },
  },
  en: {
    groups: {
      "Information Technology & Software": "Information Technology & Software",
      "Engineering & Construction": "Engineering & Construction",
      "Energy & Environment": "Energy & Environment",
      "Healthcare & Medical": "Healthcare & Medical",
      "Health & Medical": "Health & Medical",
      "Finance & Business": "Finance & Business",
      "Marketing & Media": "Marketing & Media",
      "Education & Research": "Education & Research",
      "Manufacturing & Production": "Manufacturing & Production",
      "Transportation & Logistics": "Transportation & Logistics",
      "Creative & Design": "Creative & Design",
      "Defense & Security": "Defense & Security",
      "Research & Development (R&D)": "Research & Development (R&D)",
      "Cultural, Educational & Social": "Cultural, Educational & Social",
      "Communications & Media": "Communications & Media",
    },
    domains: {
      "web-development": "Web Development",
      "mobile-applications": "Mobile Applications",
      "ai-data-science": "AI & Data Science",
      "cybersecurity": "Cybersecurity",
      "civil-engineering": "Civil Engineering",
      "industrial-mechanical": "Industrial & Mechanical",
      "architecture-urban-design": "Architecture & Urban Design",
      "oil-gas-petrochemical": "Oil, Gas & Petrochemical",
      "renewable-energy": "Renewable Energy",
      "water-resources": "Water Resources Management",
      "environmental-protection": "Environmental Protection Projects",
      "hospitals-clinics": "Hospitals & Clinics",
      "pharmaceutical-biotech": "Pharmaceutical & Biotechnology",
      "medical-devices": "Medical Devices & Equipment",
      "public-health": "Public Health Initiatives",
      "digital-health": "Digital Health (e-Health, Telemedicine)",
      "training-development": "Training & Development",
      "research-development": "Research & Development",
      "online-learning": "Online Learning Platforms",
      "automotive-aerospace": "Automotive & Aerospace",
      "food-beverage": "Food & Beverage",
      "textile-apparel": "Textile & Apparel",
      "electronics-hardware": "Electronics & Hardware",
      "supply-chain": "Supply Chain Management",
      "shipping-freight": "Shipping & Freight",
      "fleet-management": "Fleet Management",
      "public-transportation": "Public Transportation",
      "graphic-design": "Graphic Design",
      "video-animation": "Video & Animation",
      "game-development": "Game Development",
      "fashion-design": "Fashion Design",
      "academic-research": "Academic Research",
      "innovation-inventions": "Innovation & Inventions",
      "new-product-development": "New Product Development",
      "pharmaceutical-projects": "Pharmaceutical Projects",
      "hospitals-medical-equipment": "Hospitals & Medical Equipment",
      "intelligence-surveillance": "Intelligence & Surveillance",
      "education-learning": "Education & Learning",
      "arts-cultural": "Arts & Cultural Projects",
      "social-charity": "Social & Charity Initiatives",
      "banking-fintech": "Banking & FinTech",
      "e-commerce": "E-Commerce",
      "investment-capital-markets": "Investment & Capital Markets",
      "air-transportation": "Air Transportation",
      "land-transportation": "Land Transportation",
      "sea-transportation": "Sea Transportation",
      "supply-chain-warehousing": "Supply Chain & Warehousing",
      "media-production": "Media Production (Film, Music, Content)",
      "marketing-advertising": "Marketing & Advertising",
      "military-projects": "Military Projects",
      "national-security": "National Security",
      "critical-infrastructure": "Critical Infrastructure",
    },
    ui: {
      projectDomain: "Project Domain",
      selectDomain: "Select Domain",
      projectNameMin: "Name must be at least 3 characters",
      projectNameMax: "Name must not exceed 100 characters",
      projectNameRequired: "Name is required",
    },
  },
};

export function getCurrentLanguage(): string {
  try {
    const l =
      (typeof localStorage !== 'undefined' &&
        (localStorage.getItem('locale') || localStorage.getItem('language') || localStorage.getItem('lang'))) ||
      null;
    const lc = String(l || 'en').toLowerCase();
    return lc === 'en' ? 'en' : 'fa';
  } catch (_) {
    return 'en';
  }
}

export function getTranslatedGroupLabel(groupKey: string, lang?: string): string {
  const useLang = lang || getCurrentLanguage();
  const faGroups = projectDomainTranslations.fa?.groups || {};
  const enGroups = projectDomainTranslations.en?.groups || {};

  if (useLang === 'fa') {
    if (faGroups[groupKey]) return faGroups[groupKey];
    if (enGroups[groupKey] && faGroups[groupKey]) return faGroups[groupKey];
    const isFaValue = Object.values(faGroups).includes(groupKey as any);
    if (isFaValue) return groupKey;
    return groupKey;
  }

  if (enGroups[groupKey]) return enGroups[groupKey];
  const faEntries = Object.entries(faGroups);
  const enFromFa = faEntries.find(([, val]) => val === groupKey)?.[0];
  if (enFromFa && enGroups[enFromFa]) return enGroups[enFromFa];
  return groupKey;
}

export function getBilingualDomainLabel(domainKey: string): string {
  const faDomains = projectDomainTranslations.fa?.domains || {};
  const enDomains = projectDomainTranslations.en?.domains || {};
  const fa = faDomains[domainKey];
  const en = enDomains[domainKey];
  if (fa && en) return `${en} | ${fa}`;
  if (fa) return fa;
  if (en) return en;
  return domainKey;
}

export function getTranslatedDomainLabel(domainKey: string, lang?: string): string {
  const useLang = lang || getCurrentLanguage();
  const faDomains = projectDomainTranslations.fa?.domains || {};
  const enDomains = projectDomainTranslations.en?.domains || {};
  if (useLang === 'fa') {
    return faDomains[domainKey] || domainKey;
  }
  return enDomains[domainKey] || domainKey;
}

export function tUI(key: string, lang?: string): string {
  const useLang = lang || getCurrentLanguage();
  const faUI = projectDomainTranslations.fa?.ui || {};
  const enUI = projectDomainTranslations.en?.ui || {};
  if (useLang === 'fa') {
    return faUI[key] || enUI[key] || key;
  }
  return enUI[key] || faUI[key] || key;
}
