import { useAppTranslation } from '@/i18n/use-app-translation';
import { useState } from 'react';
import {
  View,
  Image,
  Pressable,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Text } from '@/components/ui/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthContext } from '@/context/auth-context';
import { useQueryClient } from '@tanstack/react-query';

export default function SuspendedScreen() {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const { signOut, user } = useAuthContext();
  const queryClient = useQueryClient();
  const [checking, setChecking] = useState(false);

  const handleCheckStatus = async () => {
    setChecking(true);
    try {
      await queryClient.refetchQueries({ queryKey: ['signup-profile', user?.id] });
    } finally {
      setChecking(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    queryClient.clear();
  };

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
        className="px-6"
        showsVerticalScrollIndicator={false}
      >
        {/* Top/Middle Section with Centered Logo and Message */}
        <View className="w-full max-w-95 items-center pt-16">
          {/* Centered Logo in Middle */}
          <View className="w-full items-center justify-center mb-10 mt-6">
            <Image
              source={require('@/assets/sagana-wordmark-side.png')}
              style={{ width: 280, height: 160 }}
              resizeMode="contain"
              accessibilityLabel={t('auth.saganaLogo')}
            />
          </View>

          {/* Centered Message */}
          <View className="w-full items-center">
            <Text className="text-xl font-bold text-foreground text-center">
              {t('auth.accountSuspended')}
            </Text>
            <Text className="text-sm font-sans text-muted-foreground text-center mt-3 leading-6 max-w-80">
              {t('auth.yourOperatorAccessHasBeenSuspendedByYour')}
            </Text>
          </View>
        </View>

        {/* Action Controls Section */}
        <View className="w-full max-w-95 pb-10 gap-3">
          {/* Primary Action Button: Check Status / Refresh */}
          <Pressable
            onPress={handleCheckStatus}
            disabled={checking}
            className="w-full h-12.5 rounded-full bg-primary items-center justify-center active:opacity-90 disabled:opacity-60"
            accessibilityRole="button"
            accessibilityLabel={t('auth.checkAccountStatus')}
          >
            {checking ? (
              <ActivityIndicator color="#FAF9EE" size="small" />
            ) : (
              <Text className="text-base font-bold text-primary-foreground">
                {t('auth.checkStatus')}
              </Text>
            )}
          </Pressable>

          {/* Secondary Outline Button: Sign Out */}
          <Pressable
            onPress={handleSignOut}
            className="w-full h-12.5 rounded-full border-[1.5px] border-brand-accent bg-transparent items-center justify-center active:opacity-80"
            accessibilityRole="button"
            accessibilityLabel={t('auth.signOut')}
          >
            <Text className="text-base font-bold text-brand-accent">
              {t('auth.signOut2')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

