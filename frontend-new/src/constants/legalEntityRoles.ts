export interface LegalEntityRoleOption {
  value: string;
  labelKey: string;
  labelEn: string;
  labelFa: string;
}

import { getCurrentLanguage } from './projectDomainTranslations';

export const legalEntityRoles: LegalEntityRoleOption[] = [
  { value: 'representative', labelKey: 'legal_role_representative', labelEn: 'Legal Representative', labelFa: 'نماینده قانونی' },
  { value: 'board_member', labelKey: 'legal_role_board_member', labelEn: 'Board Member', labelFa: 'عضو هیئت مدیره' },
  { value: 'ceo', labelKey: 'legal_role_ceo', labelEn: 'CEO', labelFa: 'مدیرعامل' },
  { value: 'executive', labelKey: 'legal_role_executive', labelEn: 'Executive', labelFa: 'قائم مقام' },
  { value: 'financial_officer', labelKey: 'legal_role_financial_officer', labelEn: 'Financial Officer', labelFa: 'مسئول مالی' },
  { value: 'shareholder', labelKey: 'legal_role_shareholder', labelEn: 'Shareholder', labelFa: 'سهامدار' },
  { value: 'advisor', labelKey: 'legal_role_advisor', labelEn: 'Advisor', labelFa: 'مشاور' },
  { value: 'other', labelKey: 'other', labelEn: 'Other', labelFa: 'سایر' },
];

export const getLegalEntityRoleLabel = (roleValue: string): string => {
  const found = legalEntityRoles.find((r) => r.value === roleValue);
  if (found) {
    const lang = getCurrentLanguage();
    return lang === 'fa' ? found.labelFa : found.labelEn;
  }
  return roleValue;
};
