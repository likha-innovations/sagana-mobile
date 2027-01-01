import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useLanguage } from './language-provider';
import { displayValue, type Translate } from './index';

export function useAppTranslation() {
  const { language } = useLanguage();
  const { t } = useTranslation('translation', { lng: language, useSuspense: false });
  const translate = useCallback<Translate>((key, params) => t(key, params ?? {}), [t]);
  const label = useCallback((value: string) => displayValue(value, translate, language), [translate, language]);
  return { t: translate, label, language };
}
