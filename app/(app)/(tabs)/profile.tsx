import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useState } from 'react';
import { View, ScrollView, TouchableOpacity, Modal, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { Lock, Settings, User as UserIcon } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { useSafeRouter } from '@/hooks/use-safe-router';
import { useAuthContext } from '@/context/auth-context';
import { useProfile, useBarangays, useDynamicLayout, usePullToRefresh } from '@/hooks';
import { GoogleIcon } from '@/components/icons';
import { getBarangayName } from '@/lib/utils';

export default function ProfileScreen() {
  const palette = useThemeColors();
  const { t } = useAppTranslation();
  const { screenPaddingTop, scrollPaddingBottom } = useDynamicLayout();
  const { refreshControl } = usePullToRefresh();
  const router = useSafeRouter();
  const { user: authUser, signOut, clerkUser } = useAuthContext();
  const { data: profileData } = useProfile();
  const { data: barangays = [] } = useBarangays();
  const [isLogoutModalVisible, setIsLogoutModalVisible] = useState(false);
  const isGoogleUser = clerkUser?.externalAccounts?.some(
    (acc: any) => acc.provider === 'oauth_google' || acc.verification?.strategy === 'oauth_google'
  );

  const user = profileData || authUser;

  const userInitials = user?.fullName
    ? user.fullName
        .split(' ')
        .filter(Boolean)
        .map((n: string) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'NN';

  const barangayName = getBarangayName(user, barangays);
  const appVersion = Constants.expoConfig?.version;

  const handleLogout = async () => {
    setIsLogoutModalVisible(false);
    if (Platform.OS !== 'web') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    await signOut();
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={{
          paddingTop: screenPaddingTop,
          paddingBottom: scrollPaddingBottom,
          paddingHorizontal: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="gap-8">
          {/* Header */}
          <Text className="text-3xl font-bold text-foreground">
            {t('common.account')}
          </Text>

          {/* User Card */}
          <View className="flex-row items-center p-4 bg-card border border-border rounded-2xl gap-4">
            <LinearGradient
              colors={palette.gradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{ borderRadius: 28 }}
              className="w-14 h-14 items-center justify-center"
            >
              <Text className="text-xl font-bold text-primary-foreground">{userInitials}</Text>
            </LinearGradient>
            
            <View className="flex-1 gap-1">
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                className="text-sm font-bold text-foreground"
              >
                {user?.fullName || 'Neo Isaiah D. Nimo'}
              </Text>
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                className="text-sm text-foreground font-sans"
              >
                {barangayName}
              </Text>
            </View>
          </View>

          {/* Action Row */}
          <View className="gap-3">
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                router.push('/edit-profile' as any);
              }}
              className="flex-row items-center min-h-15 py-2 px-4.5 bg-card border border-border rounded-lg gap-4"
            >
              <View className="mr-1">
                <UserIcon size={18} color={palette.hint} />
              </View>
              <Text className="text-sm text-foreground font-sans flex-1">
                {t('settings.profileInformation')}
              </Text>
            </TouchableOpacity>

            {isGoogleUser ? (
              <View className="flex-row items-center min-h-15 py-2 px-4.5 bg-card border border-border rounded-lg gap-4">
                <GoogleIcon size={18} />
                <Text className="text-sm text-foreground font-sans flex-1">
                  {t('settings.signedInWithGoogle')}
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  router.push('/change-password/current-password');
                }}
                className="flex-row items-center min-h-15 py-2 px-4.5 bg-card border border-border rounded-lg gap-4"
              >
                <Lock size={18} color={palette.hint} />
                <Text className="text-sm text-foreground font-sans flex-1">
                  {t('settings.changePassword')}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityRole="button"
              activeOpacity={0.8}
              onPress={() => router.push('/settings')}
              className="flex-row items-center min-h-15 py-2 px-4.5 bg-card border border-border rounded-lg gap-4"
            >
              <View className="mr-1">
                <Settings size={18} color={palette.subtle} />
              </View>
              <Text className="text-sm text-foreground font-sans flex-1">
                {t('settings.settings')}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Log Out Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              setIsLogoutModalVisible(true);
            }}
            className="h-11.25 bg-destructive/[0.08] rounded-full items-center justify-center mt-4"
          >
            <Text className="text-sm font-bold text-error-text">
              {t('settings.logOut')}
            </Text>
          </TouchableOpacity>

          {appVersion ? (
            <Text className="text-xs text-muted-foreground text-center">
              Sagana v{appVersion}
            </Text>
          ) : null}
        </View>
      </ScrollView>

      {/* Logout Confirmation Modal */}
      <Modal
        visible={isLogoutModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsLogoutModalVisible(false)}
      >
        <View className="flex-1 bg-black/40 items-center justify-center px-6">
          <View className="w-full bg-card border border-border rounded-2xl p-6 gap-6 items-center shadow-md">
            <View className="gap-2.5 items-center">
              <Text className="text-sm font-bold text-foreground">
                {t('settings.logOut2')}
              </Text>
              <Text className="text-sm text-foreground font-sans text-center">
                {t('settings.youCanStillLogInAnytime')}
              </Text>
            </View>
            
            <View className="flex-row w-full gap-2">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setIsLogoutModalVisible(false)}
                className="flex-1 h-11.25 bg-secondary rounded-full items-center justify-center"
              >
                <Text className="text-sm font-bold text-foreground">
                  {t('common.cancel')}
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleLogout}
                className="flex-1 h-11.25 bg-destructive rounded-full items-center justify-center"
              >
                <Text className="text-sm font-bold text-primary-foreground">
                  {t('settings.logOut')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
