import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { LocaleConfig } from 'react-native-calendars';
import { useAuthContext } from '@/context/auth-context';
import { useUserSettings } from '@/hooks/use-user-settings';
import { i18n, resolveLanguage, type Language } from './index';

const defaultLocale = LocaleConfig.defaultLocale;
LocaleConfig.locales.tl = {
  monthNames: ['Enero', 'Pebrero', 'Marso', 'Abril', 'Mayo', 'Hunyo', 'Hulyo', 'Agosto', 'Setyembre', 'Oktubre', 'Nobyembre', 'Disyembre'],
  monthNamesShort: ['Ene', 'Peb', 'Mar', 'Abr', 'May', 'Hun', 'Hul', 'Ago', 'Set', 'Okt', 'Nob', 'Dis'],
  dayNames: ['Linggo', 'Lunes', 'Martes', 'Miyerkules', 'Huwebes', 'Biyernes', 'Sabado'],
  dayNamesShort: ['Lin', 'Lun', 'Mar', 'Miy', 'Huw', 'Biy', 'Sab'],
  today: 'Ngayon',
};

const LanguageContext = createContext<{
  language: Language;
  setGuestLanguage: (language: Language) => void;
}>({ language: 'en', setGuestLanguage: () => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { isSignedIn } = useAuthContext();
  const { data } = useUserSettings();
  const [guest, setGuestLanguage] = useState<Language>('en');
  const language = resolveLanguage(isSignedIn, data?.language, guest);
  // A theme or notification update should not invalidate every translated screen.
  const value = useMemo(() => ({ language, setGuestLanguage }), [language]);

  useEffect(() => {
    LocaleConfig.defaultLocale = language === 'tl' ? 'tl' : defaultLocale;
  }, [language]);

  useEffect(() => {
    if (isSignedIn) setGuestLanguage('en');
  }, [isSignedIn]);

  return (
    <I18nextProvider i18n={i18n}>
      <LanguageContext.Provider value={value}>
        {children}
      </LanguageContext.Provider>
    </I18nextProvider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
