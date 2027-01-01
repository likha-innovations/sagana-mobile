import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { useAuthContext } from '@/context/auth-context';
import { useUserSettings } from '@/hooks/use-user-settings';
import { i18n, resolveLanguage, type Language } from './index';

const LanguageContext = createContext<{
  language: Language;
  setGuestLanguage: (language: Language) => void;
}>({ language: 'en', setGuestLanguage: () => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { isSignedIn } = useAuthContext();
  const { data } = useUserSettings();
  const [guest, setGuestLanguage] = useState<Language>('en');
  const language = resolveLanguage(isSignedIn, data?.language, guest);

  useEffect(() => {
    if (isSignedIn) setGuestLanguage('en');
  }, [isSignedIn]);

  return (
    <I18nextProvider i18n={i18n}>
      <LanguageContext.Provider value={{ language, setGuestLanguage }}>
        {children}
      </LanguageContext.Provider>
    </I18nextProvider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
