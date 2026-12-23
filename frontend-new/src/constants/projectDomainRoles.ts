import i18n from '@/i18n';

export interface DomainRoleOption {
  value: string;
  labelKey: string;
  labelEn: string;
  labelFa: string;
}

export interface DomainRoles {
  common: DomainRoleOption[];
  specific: DomainRoleOption[];
}

export const projectDomainRoles: Record<string, DomainRoles> = {
  'web-development': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'developer', labelKey: 'team_role_developer', labelEn: 'Developer', labelFa: 'توسعه‌دهنده' },
      { value: 'designer', labelKey: 'team_role_designer', labelEn: 'Designer', labelFa: 'طراح' },
      { value: 'tester', labelKey: 'team_role_tester', labelEn: 'Tester', labelFa: 'تستر' },
      { value: 'devops', labelKey: 'team_role_devops', labelEn: 'DevOps Engineer', labelFa: 'مهندس دی‌اوپس' },
      { value: 'product_owner', labelKey: 'team_role_product_owner', labelEn: 'Product Owner', labelFa: 'مالک محصول' },
    ],
  },
  'mobile-applications': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'mobile_developer', labelKey: 'team_role_mobile_developer', labelEn: 'Mobile Developer', labelFa: 'توسعه‌دهنده موبایل' },
      { value: 'ui_ux_designer', labelKey: 'team_role_ui_ux_designer', labelEn: 'UI/UX Designer', labelFa: 'طراح UI/UX' },
      { value: 'qa_engineer', labelKey: 'team_role_qa_engineer', labelEn: 'QA Engineer', labelFa: 'مهندس تضمین کیفیت' },
    ],
  },
  'ai-data-science': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'data_scientist', labelKey: 'team_role_data_scientist', labelEn: 'Data Scientist', labelFa: 'دانشمند داده' },
      { value: 'ml_engineer', labelKey: 'team_role_ml_engineer', labelEn: 'ML Engineer', labelFa: 'مهندس یادگیری ماشین' },
      { value: 'data_engineer', labelKey: 'team_role_data_engineer', labelEn: 'Data Engineer', labelFa: 'مهندس داده' },
      { value: 'data_analyst', labelKey: 'team_role_data_analyst', labelEn: 'Data Analyst', labelFa: 'تحلیلگر داده' },
    ],
  },
  'cybersecurity': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'security_analyst', labelKey: 'team_role_security_analyst', labelEn: 'Security Analyst', labelFa: 'تحلیلگر امنیت سایبری' },
      { value: 'penetration_tester', labelKey: 'team_role_penetration_tester', labelEn: 'Penetration Tester', labelFa: 'تستر نفوذ' },
      { value: 'security_architect', labelKey: 'team_role_security_architect', labelEn: 'Security Architect', labelFa: 'معمار امنیت' },
    ],
  },
  'civil-engineering': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'structural_engineer', labelKey: 'team_role_structural_engineer', labelEn: 'Structural Engineer', labelFa: 'مهندس سازه' },
      { value: 'site_supervisor', labelKey: 'team_role_site_supervisor', labelEn: 'Site Supervisor', labelFa: 'ناظر سایت' },
      { value: 'surveyor', labelKey: 'team_role_surveyor', labelEn: 'Surveyor', labelFa: 'مساح' },
    ],
  },
  'industrial-mechanical': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'mechanical_engineer', labelKey: 'team_role_mechanical_engineer', labelEn: 'Mechanical Engineer', labelFa: 'مهندس مکانیک' },
      { value: 'production_manager', labelKey: 'team_role_production_manager', labelEn: 'Production Manager', labelFa: 'مدیر تولید' },
      { value: 'quality_engineer', labelKey: 'team_role_quality_engineer', labelEn: 'Quality Engineer', labelFa: 'مهندس کیفیت' },
    ],
  },
  'architecture-urban-design': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'architect', labelKey: 'team_role_architect', labelEn: 'Architect', labelFa: 'معمار' },
      { value: 'urban_planner', labelKey: 'team_role_urban_planner', labelEn: 'Urban Planner', labelFa: 'برنامه‌ریز شهری' },
      { value: 'interior_designer', labelKey: 'team_role_interior_designer', labelEn: 'Interior Designer', labelFa: 'طراح داخلی' },
    ],
  },
  'oil-gas-petrochemical': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'petroleum_engineer', labelKey: 'team_role_petroleum_engineer', labelEn: 'Petroleum Engineer', labelFa: 'مهندس نفت' },
      { value: 'process_engineer', labelKey: 'team_role_process_engineer', labelEn: 'Process Engineer', labelFa: 'مهندس فرآیند' },
      { value: 'hse_specialist', labelKey: 'team_role_hse_specialist', labelEn: 'HSE Specialist', labelFa: 'متخصص HSE' },
    ],
  },
  'renewable-energy': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'solar_engineer', labelKey: 'team_role_solar_engineer', labelEn: 'Solar Engineer', labelFa: 'مهندس خورشیدی' },
      { value: 'wind_engineer', labelKey: 'team_role_wind_engineer', labelEn: 'Wind Engineer', labelFa: 'مهندس بادی' },
      { value: 'energy_analyst', labelKey: 'team_role_energy_analyst', labelEn: 'Energy Analyst', labelFa: 'تحلیلگر انرژی' },
    ],
  },
  'water-resources': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'hydrologist', labelKey: 'team_role_hydrologist', labelEn: 'Hydrologist', labelFa: 'هیدرولوژیست' },
      { value: 'water_resources_engineer', labelKey: 'team_role_water_resources_engineer', labelEn: 'Water Resources Engineer', labelFa: 'مهندس منابع آب' },
      { value: 'environmental_engineer', labelKey: 'team_role_environmental_engineer', labelEn: 'Environmental Engineer', labelFa: 'مهندس محیط‌زیست' },
    ],
  },
  'environmental-protection': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'environmental_consultant', labelKey: 'team_role_environmental_consultant', labelEn: 'Environmental Consultant', labelFa: 'مشاور محیط‌زیست' },
      { value: 'ecologist', labelKey: 'team_role_ecologist', labelEn: 'Ecologist', labelFa: 'بوم‌شناس' },
      { value: 'sustainability_specialist', labelKey: 'team_role_sustainability_specialist', labelEn: 'Sustainability Specialist', labelFa: 'متخصص پایداری' },
    ],
  },
  'academic-research': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'researcher', labelKey: 'team_role_researcher', labelEn: 'Researcher', labelFa: 'پژوهشگر' },
      { value: 'research_assistant', labelKey: 'team_role_research_assistant', labelEn: 'Research Assistant', labelFa: 'دستیار پژوهشی' },
      { value: 'lab_technician', labelKey: 'team_role_lab_technician', labelEn: 'Lab Technician', labelFa: 'تکنسین آزمایشگاه' },
    ],
  },
  'innovation-inventions': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'innovator', labelKey: 'team_role_innovator', labelEn: 'Innovator', labelFa: 'نوآور' },
      { value: 'patent_specialist', labelKey: 'team_role_patent_specialist', labelEn: 'Patent Specialist', labelFa: 'متخصص اختراع' },
      { value: 'rd_engineer', labelKey: 'team_role_rd_engineer', labelEn: 'R&D Engineer', labelFa: 'مهندس تحقیق و توسعه' },
    ],
  },
  'new-product-development': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'product_manager', labelKey: 'team_role_product_manager', labelEn: 'Product Manager', labelFa: 'مدیر محصول' },
      { value: 'product_designer', labelKey: 'team_role_product_designer', labelEn: 'Product Designer', labelFa: 'طراح محصول' },
      { value: 'prototype_engineer', labelKey: 'team_role_prototype_engineer', labelEn: 'Prototype Engineer', labelFa: 'مهندس نمونه‌ساز' },
    ],
  },
  'pharmaceutical-projects': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'pharmacist', labelKey: 'team_role_pharmacist', labelEn: 'Pharmacist', labelFa: 'داروساز' },
      { value: 'clinical_researcher', labelKey: 'team_role_clinical_researcher', labelEn: 'Clinical Researcher', labelFa: 'پژوهشگر بالینی' },
      { value: 'regulatory_affairs', labelKey: 'team_role_regulatory_affairs', labelEn: 'Regulatory Affairs Specialist', labelFa: 'متخصص امور تنظیم‌گری' },
    ],
  },
  'hospitals-medical-equipment': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'doctor', labelKey: 'team_role_doctor', labelEn: 'Doctor', labelFa: 'پزشک' },
      { value: 'nurse', labelKey: 'team_role_nurse', labelEn: 'Nurse', labelFa: 'پرستار' },
      { value: 'biomedical_engineer', labelKey: 'team_role_biomedical_engineer', labelEn: 'Biomedical Engineer', labelFa: 'مهندس پزشکی' },
      { value: 'hospital_admin', labelKey: 'team_role_hospital_admin', labelEn: 'Hospital Administrator', labelFa: 'مدیر بیمارستان' },
    ],
  },
  'digital-health': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'health_informatics', labelKey: 'team_role_health_informatics', labelEn: 'Health Informatics Specialist', labelFa: 'متخصص اطلس‌رسانی سلامت' },
      { value: 'telemedicine_coordinator', labelKey: 'team_role_telemedicine_coordinator', labelEn: 'Telemedicine Coordinator', labelFa: 'هماهنگ‌کننده تله‌مدیسین' },
      { value: 'health_ux_researcher', labelKey: 'team_role_health_ux_researcher', labelEn: 'Health UX Researcher', labelFa: 'پژوهشگر UX سلامت' },
    ],
  },
  'education-learning': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'teacher', labelKey: 'team_role_teacher', labelEn: 'Teacher', labelFa: 'معلم' },
      { value: 'instructional_designer', labelKey: 'team_role_instructional_designer', labelEn: 'Instructional Designer', labelFa: 'طراح آموزشی' },
      { value: 'curriculum_developer', labelKey: 'team_role_curriculum_developer', labelEn: 'Curriculum Developer', labelFa: 'توسعه‌دهنده برنامه درسی' },
    ],
  },
  'arts-cultural': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'artist', labelKey: 'team_role_artist', labelEn: 'Artist', labelFa: 'هنرمند' },
      { value: 'curator', labelKey: 'team_role_curator', labelEn: 'Curator', labelFa: 'کوراتور' },
      { value: 'cultural_manager', labelKey: 'team_role_cultural_manager', labelEn: 'Cultural Manager', labelFa: 'مدیر فرهنگی' },
    ],
  },
  'social-charity': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'social_worker', labelKey: 'team_role_social_worker', labelEn: 'Social Worker', labelFa: 'کارگر اجتماعی' },
      { value: 'community_organizer', labelKey: 'team_role_community_organizer', labelEn: 'Community Organizer', labelFa: 'سازمان‌دهنده اجتماعی' },
      { value: 'fundraiser', labelKey: 'team_role_fundraiser', labelEn: 'Fundraiser', labelFa: 'جمع‌آورنده کمک‌های مالی' },
    ],
  },
  'banking-fintech': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'financial_analyst', labelKey: 'team_role_financial_analyst', labelEn: 'Financial Analyst', labelFa: 'تحلیلگر مالی' },
      { value: 'risk_manager', labelKey: 'team_role_risk_manager', labelEn: 'Risk Manager', labelFa: 'مدیر ریسک' },
      { value: 'compliance_officer', labelKey: 'team_role_compliance_officer', labelEn: 'Compliance Officer', labelFa: 'کارشناس انطباق' },
    ],
  },
  'e-commerce': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'ecommerce_manager', labelKey: 'team_role_ecommerce_manager', labelEn: 'E-commerce Manager', labelFa: 'مدیر تجارت الکترونیک' },
      { value: 'digital_marketer', labelKey: 'team_role_digital_marketer', labelEn: 'Digital Marketer', labelFa: 'بازاریاب دیجیتال' },
      { value: 'logistics_coordinator', labelKey: 'team_role_logistics_coordinator', labelEn: 'Logistics Coordinator', labelFa: 'هماهنگ‌کننده لجستیک' },
    ],
  },
  'investment-capital-markets': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'investment_analyst', labelKey: 'team_role_investment_analyst', labelEn: 'Investment Analyst', labelFa: 'تحلیلگر سرمایه‌گذاری' },
      { value: 'portfolio_manager', labelKey: 'team_role_portfolio_manager', labelEn: 'Portfolio Manager', labelFa: 'مدیر پرتفوی' },
      { value: 'trader', labelKey: 'team_role_trader', labelEn: 'Trader', labelFa: 'معامله‌گر' },
    ],
  },
  'air-transportation': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'pilot', labelKey: 'team_role_pilot', labelEn: 'Pilot', labelFa: 'خلبان' },
      { value: 'air_traffic_controller', labelKey: 'team_role_air_traffic_controller', labelEn: 'Air Traffic Controller', labelFa: 'کنترل‌گر ترافیک هوایی' },
      { value: 'aviation_engineer', labelKey: 'team_role_aviation_engineer', labelEn: 'Aviation Engineer', labelFa: 'مهندس هوانوردی' },
    ],
  },
  'land-transportation': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'driver', labelKey: 'team_role_driver', labelEn: 'Driver', labelFa: 'راننده' },
      { value: 'fleet_manager', labelKey: 'team_role_fleet_manager', labelEn: 'Fleet Manager', labelFa: 'مدیر ناوگان' },
      { value: 'transport_planner', labelKey: 'team_role_transport_planner', labelEn: 'Transport Planner', labelFa: 'برنامه‌ریز حمل‌ونقل' },
    ],
  },
  'sea-transportation': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'ship_captain', labelKey: 'team_role_ship_captain', labelEn: 'Ship Captain', labelFa: 'ناخدا' },
      { value: 'marine_engineer', labelKey: 'team_role_marine_engineer', labelEn: 'Marine Engineer', labelFa: 'مهندس دریانوردی' },
      { value: 'port_manager', labelKey: 'team_role_port_manager', labelEn: 'Port Manager', labelFa: 'مدیر بنادر' },
    ],
  },
  'supply-chain-warehousing': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'supply_chain_manager', labelKey: 'team_role_supply_chain_manager', labelEn: 'Supply Chain Manager', labelFa: 'مدیر زنجیره تأمین' },
      { value: 'warehouse_supervisor', labelKey: 'team_role_warehouse_supervisor', labelEn: 'Warehouse Supervisor', labelFa: 'ناظر انبار' },
      { value: 'logistics_coordinator', labelKey: 'team_role_logistics_coordinator', labelEn: 'Logistics Coordinator', labelFa: 'هماهنگ‌کننده لجستیک' },
    ],
  },
  'media-production': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'director', labelKey: 'team_role_director', labelEn: 'Director', labelFa: 'کارگردان' },
      { value: 'producer', labelKey: 'team_role_producer', labelEn: 'Producer', labelFa: 'تهیه‌کننده' },
      { value: 'videographer', labelKey: 'team_role_videographer', labelEn: 'Videographer', labelFa: 'فیلمبردار' },
      { value: 'sound_engineer', labelKey: 'team_role_sound_engineer', labelEn: 'Sound Engineer', labelFa: 'مهندس صدا' },
    ],
  },
  'marketing-advertising': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'marketing_manager', labelKey: 'team_role_marketing_manager', labelEn: 'Marketing Manager', labelFa: 'مدیر بازاریابی' },
      { value: 'copywriter', labelKey: 'team_role_copywriter', labelEn: 'Copywriter', labelFa: 'متن‌نویس' },
      { value: 'graphic_designer', labelKey: 'team_role_graphic_designer', labelEn: 'Graphic Designer', labelFa: 'طراح گرافیک' },
      { value: 'seo_specialist', labelKey: 'team_role_seo_specialist', labelEn: 'SEO Specialist', labelFa: 'متخصص سئو' },
    ],
  },
  'military-projects': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'military_officer', labelKey: 'team_role_military_officer', labelEn: 'Military Officer', labelFa: 'افسر نظامی' },
      { value: 'defense_analyst', labelKey: 'team_role_defense_analyst', labelEn: 'Defense Analyst', labelFa: 'تحلیلگر دفاعی' },
      { value: 'military_logistics', labelKey: 'team_role_military_logistics', labelEn: 'Military Logistics Coordinator', labelFa: 'هماهنگ‌کننده لجستیک نظامی' },
    ],
  },
  'national-security': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'intelligence_analyst', labelKey: 'team_role_intelligence_analyst', labelEn: 'Intelligence Analyst', labelFa: 'تحلیلگر اطلاعات' },
      { value: 'security_consultant', labelKey: 'team_role_security_consultant', labelEn: 'Security Consultant', labelFa: 'مشاور امنیتی' },
      { value: 'cybersecurity_specialist_gov', labelKey: 'team_role_cybersecurity_specialist_gov', labelEn: 'Cybersecurity Specialist (Gov)', labelFa: 'متخصص امنیت سایبری (دولتی)' },
    ],
  },
  'critical-infrastructure': {
    common: [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ],
    specific: [
      { value: 'infrastructure_engineer', labelKey: 'team_role_infrastructure_engineer', labelEn: 'Infrastructure Engineer', labelFa: 'مهندس زیرساخت' },
      { value: 'safety_inspector', labelKey: 'team_role_safety_inspector', labelEn: 'Safety Inspector', labelFa: 'بازرس ایمنی' },
      { value: 'infrastructure_pm', labelKey: 'team_role_infrastructure_pm', labelEn: 'Infrastructure Project Manager', labelFa: 'مدیر پروژه زیرساخت' },
    ],
  },
};

export const standardActivityRoles: DomainRoleOption[] = [
  { value: 'executor', labelKey: 'activity_role_executor', labelEn: 'Executor', labelFa: 'اجراکننده' },
  { value: 'supervisor', labelKey: 'activity_role_supervisor', labelEn: 'Supervisor', labelFa: 'ناظر' },
  { value: 'technical_support', labelKey: 'activity_role_technical_support', labelEn: 'Technical Support', labelFa: 'پشتیبانی فنی' },
  { value: 'liaison', labelKey: 'activity_role_liaison', labelEn: 'Liaison', labelFa: 'رابط' },
  { value: 'reviewer', labelKey: 'activity_role_reviewer', labelEn: 'Reviewer', labelFa: 'بازبین' },
  { value: 'approver', labelKey: 'activity_role_approver', labelEn: 'Approver', labelFa: 'تاییدکننده' },
  { value: 'qc', labelKey: 'activity_role_qc', labelEn: 'QC', labelFa: 'کنترل کیفیت' },
  { value: 'recorder', labelKey: 'activity_role_recorder', labelEn: 'Recorder', labelFa: 'ثبت‌کننده' },
];

export function getDomainRoles(domain?: string): DomainRoleOption[] {
  if (!domain) {
    return [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ];
  }
  const domainData = projectDomainRoles[domain];
  if (!domainData) {
    return [
      { value: 'owner', labelKey: 'team_role_owner', labelEn: 'Project Owner', labelFa: 'مالک پروژه' },
      { value: 'manager', labelKey: 'team_role_manager', labelEn: 'Project Manager', labelFa: 'مدیر پروژه' },
      { value: 'contributor', labelKey: 'team_role_contributor', labelEn: 'Contributor', labelFa: 'مشارکت‌کننده' },
      { value: 'viewer', labelKey: 'team_role_viewer', labelEn: 'Viewer', labelFa: 'بیننده' },
    ];
  }
  return [...domainData.common, ...domainData.specific];
}

export function getDomainRoleLabel(role: DomainRoleOption, lang?: string): string {
  const useLang = lang || getCurrentLanguage();
  if (useLang === 'fa') {
    return role.labelFa || role.labelEn;
  }
  return role.labelEn;
}

export function getBilingualRoleLabel(role: DomainRoleOption): string {
  const fa = role.labelFa || role.labelEn;
  const en = role.labelEn || role.labelFa;
  if (fa === en) return en;
  return `${en} | ${fa}`;
}

function matchRoleOption(roles: DomainRoleOption[], roleValue: string): DomainRoleOption | undefined {
  const needle = roleValue.toLowerCase().trim();
  if (!needle) return undefined;
  const needleNorm = needle.replace(/[_\s]+/g, ' ').trim();
  return (
    roles.find((r) => r.value.toLowerCase() === needle) ||
    roles.find((r) => r.labelEn.toLowerCase() === needle) ||
    roles.find((r) => (r.labelFa || '').toLowerCase() === needle) ||
    roles.find((r) => r.value.toLowerCase().replace(/[_\s]+/g, ' ') === needleNorm) ||
    roles.find((r) => r.labelEn.toLowerCase().replace(/[_\s]+/g, ' ') === needleNorm)
  );
}

export function getRoleLabelForDisplay(roleValue: string, domain?: string, lang?: string): string {
  const roles = getDomainRoles(domain);
  const matched = matchRoleOption(roles, roleValue);
  if (matched) {
    return getDomainRoleLabel(matched, lang);
  }
  const readable = roleValue
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return readable;
}

const standardActivityRoleLabels: DomainRoleOption[] = [
  { value: 'coordinator', labelKey: 'coordinator_role', labelEn: 'Coordinator', labelFa: 'هماهنگ‌کننده' },
  { value: 'editor', labelKey: 'editor_role', labelEn: 'Editor', labelFa: 'ویراستار' },
  { value: 'member', labelKey: 'member_role', labelEn: 'Member', labelFa: 'عضو' },
];

export function getActivityRoleOptions(domain?: string): DomainRoleOption[] {
  const roles = [...standardActivityRoleLabels, ...getDomainRoles(domain), ...standardActivityRoles];
  const seen = new Set<string>();
  return roles.filter((role) => {
    const key = role.value.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function getActivityRoleLabel(roleValue: string, domain?: string, lang?: string): string {
  if (!roleValue) return '—';
  const matched = matchRoleOption(getActivityRoleOptions(domain), roleValue);
  if (matched) {
    return getDomainRoleLabel(matched, lang);
  }
  const readable = roleValue
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return readable;
}

export function getBilingualRoleLabelForDisplay(roleValue: string, domain?: string): string {
  const roles = getDomainRoles(domain);
  const matched = matchRoleOption(roles, roleValue);
  if (matched) {
    return getBilingualRoleLabel(matched);
  }
  const readable = roleValue
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return readable;
}

export function getCurrentLanguage(): string {
  try {
    const lng = i18n.language || 'en';
    const lc = String(lng).toLowerCase();
    return lc === 'en' ? 'en' : 'fa';
  } catch (_) {
    return 'en';
  }
}
