export type SettingsPatch = Partial<Pick<UserSettings, 'theme' | 'language'>> & {
  notifications?: Partial<NotificationPreferences>;
};

export interface NotificationPreferences {
  inApp: boolean;
  push: boolean;
}

export interface UserSettings {
  theme: 'light' | 'dark';
  language: 'en' | 'tl';
  notifications?: NotificationPreferences;
}
