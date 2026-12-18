import { useState } from 'react';
import { View, ScrollView, TouchableOpacity, Modal, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { Lock, User as UserIcon } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import { useSafeRouter } from '@/hooks/use-safe-router';
import { useAuthContext } from '@/context/auth-context';
import { useProfile, useBarangays, useDynamicLayout, usePullToRefresh } from '@/hooks';
import { GoogleIcon } from '@/components/icons';
import { colors } from '@/constants';
import { getBarangayName } from '@/lib/utils';

export default function ProfileScreen() {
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
            Account
          </Text>

          {/* User Card */}
          <View className="flex-row items-center p-4 bg-card border border-border rounded-2xl gap-4">
            <LinearGradient
              colors={[colors.gradient.statCard.colors[0], colors.gradient.statCard.colors[1]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{ borderRadius: 28 }}
              className="w-14 h-14 items-center justify-center"
            >
              <Text className="text-xl font-bold text-background">{userInitials}</Text>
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
              className="flex-row items-center h-15 px-4.5 bg-card border border-border rounded-lg gap-4"
            >
              <View className="mr-1">
                <UserIcon size={18} color="#96958F" />
              </View>
              <Text className="text-sm text-foreground font-sans flex-1">
                Profile Information
              </Text>
            </TouchableOpacity>

            {isGoogleUser ? (
              <View className="flex-row items-center h-15 px-4.5 bg-card border border-border rounded-lg gap-4">
                <GoogleIcon size={18} />
                <Text className="text-sm text-foreground font-sans flex-1">
                  Signed in with Google
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  router.push('/change-password/current-password');
                }}
                className="flex-row items-center h-15 px-4.5 bg-card border border-border rounded-lg gap-4"
              >
                <Lock size={18} color="#96958F" />
                <Text className="text-sm text-foreground font-sans flex-1">
                  Change Password
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Log Out Button */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              setIsLogoutModalVisible(true);
            }}
            className="h-11.25 bg-destructive/[0.08] rounded-full items-center justify-center mt-4"
          >
            <Text className="text-sm font-bold text-destructive">
              Log Out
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
                Log Out?
              </Text>
              <Text className="text-sm text-foreground font-sans text-center">
                You can still log in anytime.
              </Text>
            </View>
            
            <View className="flex-row w-full gap-2">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setIsLogoutModalVisible(false)}
                className="flex-1 h-11.25 bg-secondary rounded-full items-center justify-center"
              >
                <Text className="text-sm font-bold text-foreground">
                  Cancel
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleLogout}
                className="flex-1 h-11.25 bg-destructive rounded-full items-center justify-center"
              >
                <Text className="text-sm font-bold text-primary-foreground">
                  Log Out
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
