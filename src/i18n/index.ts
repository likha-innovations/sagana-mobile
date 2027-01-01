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

export function displayValue(value: string, t: Translate) {
  const key = labels.get(value);
  if (key) return t(key);
  const month = /^(January|February|March|April|May|June|July|August|September|October|November|December)(?= \d)/.exec(value);
  if (month) return displayValue(month[1], t) + value.slice(month[1].length);
  const ago = /^(\d+)([mhd]) ago$/.exec(value);
  if (ago) {
    if (ago[2] === 'm') return t('dates.mAgo', { minutes: ago[1] });
    if (ago[2] === 'h') return t('dates.hAgo', { hours: ago[1] });
    return t('dates.dAgo', { days: ago[1] });
  }
  return value;
}
