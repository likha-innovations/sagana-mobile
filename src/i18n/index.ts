import { createInstance } from 'i18next';
import { en, tl, type MessageKey } from './resources';
import type { UserSettings } from '@/types/user-settings';

export type Language = UserSettings['language'];
export const i18n = createInstance();
void i18n.init({
  resources: { en: { translation: en }, tl: { translation: tl } },
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: ['en', 'tl'],
  initAsync: false,
  interpolation: { escapeValue: false },
  returnEmptyString: false,
});

export function resolveLanguage(signedIn: boolean, saved: unknown, guest: Language): Language {
  return signedIn ? (saved === 'tl' ? 'tl' : 'en') : guest;
}

export type Translate = (key: MessageKey, params?: Record<string, string | number>) => string;

// Only use this adapter for known application labels and errors, never names or user text.
const labels = new Map<string, MessageKey>();
for (const [group, messages] of Object.entries(en)) {
  for (const [name, value] of Object.entries(messages)) {
    if (!value.includes('{{')) labels.set(value, `${group}.${name}` as MessageKey);
  }
}

const shortMonths: Record<string, string> = {
  Jan: 'Ene', Feb: 'Peb', Mar: 'Mar', Apr: 'Abr', May: 'May', Jun: 'Hun',
  Jul: 'Hul', Aug: 'Ago', Sep: 'Set', Oct: 'Okt', Nov: 'Nob', Dec: 'Dis',
};

export function displayValue(value: string, t: Translate, language: Language = 'en'): string {
  const key = labels.get(value);
  if (key) return t(key);
  if (language === 'tl' && /^[A-Z][a-z]{2} \d/.test(value)) {
    return value.replace(/\b[A-Z][a-z]{2}(?= \d)/g, name => shortMonths[name] ?? name);
  }
  const month = /^(January|February|March|April|May|June|July|August|September|October|November|December)(?= \d)/.exec(value);
  if (month) return displayValue(month[1], t, language) + value.slice(month[1].length);
  if (language === 'tl') {
    const minimum = /^Minimum total feedstock weight is (\d+(?:\.\d+)?) kg$/.exec(value);
    if (minimum) return t('validation.minimumTotalFeedstockWeightIsKg', { minKg: minimum[1] });
    const maximum = /^Maximum capacity reached \((\d+(?:\.\d+)?) kg max\)$/.exec(value);
    if (maximum) return t('validation.maximumCapacityReachedKgMax', { maxKg: maximum[1] });
    const verification = /^Verification failed with status: ([\w-]+)$/.exec(value);
    if (verification) return t('validation.verificationFailedWithStatus', { status: verification[1] });
  }
  const ago = /^(\d+)([mhd]) ago$/.exec(value);
  if (ago) {
    if (ago[2] === 'm') return t('dates.mAgo', { minutes: ago[1] });
    if (ago[2] === 'h') return t('dates.hAgo', { hours: ago[1] });
    return t('dates.dAgo', { days: ago[1] });
  }
  return value;
}
