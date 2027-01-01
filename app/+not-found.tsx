import { useAppTranslation } from '@/i18n/use-app-translation';
import { Link, Stack } from 'expo-router';
import { View, Text } from 'react-native';

export default function NotFoundScreen() {
  const { t } = useAppTranslation();
  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />
      <View className="flex-1 items-center justify-center bg-background p-5">
        <Text className="text-xl font-bold text-foreground">{t('common.thisScreenDoesnTExist')}</Text>
        <Link href="/" className="mt-4 py-3">
          <Text className="text-brand-accent font-semibold">{t('common.goToHomeScreen')}</Text>
        </Link>
      </View>
    </>
  );
}
