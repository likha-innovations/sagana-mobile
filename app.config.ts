import type { ConfigContext, ExpoConfig } from 'expo/config';

const IS_DEV = process.env.APP_VARIANT === 'development';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_DEV ? 'Sagana (Dev)' : (config.name ?? 'Sagana'),
  slug: config.slug ?? 'sagana-mobile',
  scheme: IS_DEV ? 'sagana-dev' : config.scheme,
  icon: IS_DEV ? './assets/sagana_dev_icon.png' : config.icon,
  ios: {
    ...config.ios,
    bundleIdentifier: IS_DEV
      ? 'com.sagana.mobile.dev'
      : config.ios?.bundleIdentifier,
  },
  android: {
    ...config.android,
    package: IS_DEV ? 'com.sagana.mobile.dev' : config.android?.package,
    adaptiveIcon: {
      ...config.android?.adaptiveIcon,
      backgroundColor: '#FAF9EE',
      foregroundImage: IS_DEV
        ? './assets/adaptive-icon-dev.png'
        : config.android?.adaptiveIcon?.foregroundImage,
    },
  },
});
