import { TranslationRow } from '../types/translation';

const mockTranslations: TranslationRow[] = [
  {
    key: 'customer.name',
    module: 'customer',
    en: 'Customer Name',
    fr: 'Nom du client',
    de: 'Kundenname',
    zh: '客户名称',
  },
  {
    key: 'customer.address',
    module: 'customer',
    en: 'Customer Address',
    fr: 'Adresse du client',
    de: 'Kundenadresse',
    zh: '客户地址',
  },
  {
    key: 'dashboard.title',
    module: 'dashboard',
    en: 'Dashboard',
    fr: 'Tableau de bord',
    de: 'Instrumententafel',
    zh: '仪表板',
  }
];

export const fetchTranslations = async (): Promise<TranslationRow[]> => {
  await new Promise((resolve) => setTimeout(resolve, 500));
  return mockTranslations;
};