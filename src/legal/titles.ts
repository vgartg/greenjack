import type { Text } from '../ui/i18n';

export type DocId = 'fiction' | 'terms' | 'privacy' | 'consent';
export const DOCS: DocId[] = ['fiction', 'terms', 'privacy', 'consent'];

export const titles: Record<DocId, Text> = {
  fiction: { en: 'All of this is made up', ru: 'Всё это выдумано' },
  terms: { en: 'User agreement', ru: 'Пользовательское соглашение' },
  privacy: { en: 'Personal data policy', ru: 'Политика обработки персональных данных' },
  consent: { en: 'Consent to the processing of personal data', ru: 'Согласие на обработку персональных данных' },
};
