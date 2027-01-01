import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useState, useRef, useEffect } from 'react';
import {
  View,
  ScrollView,
  Pressable,
  TouchableWithoutFeedback,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
  type TextInput,
} from 'react-native';
import { Text } from '@/components/ui/text';
import { useSafeRouter } from '@/hooks/use-safe-router';
import * as Haptics from 'expo-haptics';
import { ChevronLeft } from 'lucide-react-native';
import { FloatingInputField } from '@/components/auth';
import { ProgressBar } from '@/components/ui/progress-bar';
import { useAuthContext } from '@/context/auth-context';
import { useDynamicLayout } from '@/hooks';
import { setPendingCurrentPassword, clearPendingCurrentPassword } from '@/lib/password-flow-store';

import { useSession } from '@clerk/expo';
import { createLogger } from '@/lib/logger';

const logger = createLogger('CurrentPasswordScreen');

export default function CurrentPasswordScreen() {
  const palette = useThemeColors();
  const { t, label: display } = useAppTranslation();
  const { insets } = useDynamicLayout();
  const router = useSafeRouter();
  const { session } = useSession();
  const { user, clerkUser, signOut, requestPasswordReset } = useAuthContext();

  const [currentPassword, setCurrentPassword] = useState('');
  const [currentPasswordError, setCurrentPasswordError] = useState(false);
  const [currentPasswordErrorMessage, setCurrentPasswordErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [isForgotModalVisible, setIsForgotModalVisible] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);

  const userEmail = user?.email || clerkUser?.primaryEmailAddress?.emailAddress || '';

  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    clearPendingCurrentPassword();
  }, []);

  const handleNext = async () => {
    const trimmed = currentPassword.trim();
    if (!trimmed) {
      setCurrentPasswordError(true);
      setCurrentPasswordErrorMessage('Please enter your current password');
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setLoading(true);
    setCurrentPasswordError(false);
    setCurrentPasswordErrorMessage(null);

    try {
      if (session) {
        await session.startVerification({ level: 'first_factor' });
        await session.attemptFirstFactorVerification({
          strategy: 'password',
          password: trimmed,
        });
      }

      setPendingCurrentPassword(trimmed);
      router.push('/change-password/new-password');
    } catch (err: unknown) {
      logger.error('Failed to verify current password', err);
      setCurrentPasswordError(true);
      const clerkErr = err as { errors?: Array<{ longMessage?: string; message?: string }>; message?: string };
      const rawMessage =
        clerkErr?.errors?.[0]?.longMessage ||
        clerkErr?.errors?.[0]?.message ||
        clerkErr?.message ||
        '';

      const isMismatch =
        /incorrect/i.test(rawMessage) ||
        /password/i.test(rawMessage) ||
        /invalid/i.test(rawMessage);

      setCurrentPasswordErrorMessage(
        isMismatch ? 'Current password is incorrect' : (rawMessage || 'Current password is incorrect')
      );
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  const handleProceedForgotPassword = async () => {
    if (!userEmail) return;

    setForgotLoading(true);
    try {
      const emailToReset = userEmail;

      // Invalidate current session to enable Clerk unauthenticated reset flow
      await signOut();

      // Trigger password reset OTP email
      await requestPasswordReset(emailToReset);

      // Redirect directly to the OTP step in forgot-password screen
      router.replace({
        pathname: '/(auth)/forgot-password',
        params: { email: emailToReset, step: 'otp' },
      });
    } catch (err: unknown) {
      logger.error('Failed to trigger forgot password flow', err);
      router.replace({
        pathname: '/(auth)/forgot-password',
        params: { email: userEmail, step: 'email' },
      });
    } finally {
      setForgotLoading(false);
      setIsForgotModalVisible(false);
    }
  };

  return (
    <View
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1"
        >
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingHorizontal: 16,
              paddingBottom: 40,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View className="w-full max-w-95 items-center pt-4">
              {/* Header with back button and progress bar */}
              <View className="w-full h-11 flex-row items-center justify-between relative mb-6">
                <Pressable
                  onPress={() => router.back()}
                  hitSlop={12}
                  className="w-7.5 h-7.5 items-center justify-center -ml-1"
                  accessibilityRole="button"
                  accessibilityLabel={t('settings.backToProfile')}
                >
                  <ChevronLeft size={24} color={palette.icon} />
                </Pressable>

                <View className="absolute inset-x-0 items-center justify-center pointer-events-none">
                  <ProgressBar activeStep={1} totalSteps={2} />
                </View>
                <View className="w-7.5" />
              </View>

              {/* Title & Description */}
              <View className="w-full gap-2.5 mb-8 mt-2">
                <Text className="text-xl font-bold text-foreground text-left">
                  {t('settings.enterCurrentPassword')}
                </Text>
                <Text className="text-sm font-sans text-foreground text-left leading-5">
                  {t('settings.toProtectYourAccountPleaseEnterYourCurrent')}
                </Text>
              </View>

              {/* Input field */}
              <View className="w-full gap-1">
                <FloatingInputField
                  label={t('settings.currentPassword')}
                  value={currentPassword}
                  onChangeText={(text) => {
                    setCurrentPassword(text);
                    if (currentPasswordError) setCurrentPasswordError(false);
                    if (currentPasswordErrorMessage) setCurrentPasswordErrorMessage(null);
                  }}
                  hasError={currentPasswordError}
                  isPassword
                  maxLength={64}
                  returnKeyType="next"
                  inputRef={inputRef}
                  onSubmitEditing={handleNext}
                />

                {currentPasswordErrorMessage && (
                  <Text className="text-sm font-sans text-error-text mt-1 ml-1 text-left">
                    {display(currentPasswordErrorMessage)}
                  </Text>
                )}

                {/* Forgot Password Link */}
                <Pressable
                  onPress={() => setIsForgotModalVisible(true)}
                  hitSlop={10}
                  className="self-end mt-2"
                >
                  <Text className="text-xs font-sans text-brand-accent">
                    {t('settings.forgotPassword')}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Bottom Next Button */}
            <View className="w-full max-w-95 pt-6">
              <Pressable
                onPress={handleNext}
                disabled={loading || !currentPassword.trim()}
                className="w-full h-11.25 rounded-full bg-primary items-center justify-center active:opacity-90 disabled:opacity-60"
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator color="#FAF9EE" size="small" />
                ) : (
                  <Text className="text-sm font-bold text-primary-foreground">
                    {t('common.next')}
                  </Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>

      {/* Forgot Password Confirmation Modal */}
      <Modal
        visible={isForgotModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!forgotLoading) setIsForgotModalVisible(false);
        }}
      >
        <View className="flex-1 bg-black/50 items-center justify-center px-6">
          <View className="w-full max-w-85 bg-card border border-border rounded-2xl p-6 gap-5 shadow-lg">
            <View className="gap-2 items-center">
              <Text className="text-lg font-bold text-foreground text-center">
                {t('settings.forgotPassword')}
              </Text>
              <Text className="text-xs font-sans text-muted-foreground text-center leading-5">
                {t('settings.toResetYourPasswordYourCurrentSessionWill')}
              </Text>
              <Text className="text-sm font-bold text-foreground text-center mt-1">
                {userEmail}
              </Text>
              <Text className="text-xs font-sans text-muted-foreground text-center leading-5 mt-1">
                {t('settings.doYouWantToProceed')}
              </Text>
            </View>

            <View className="flex-row items-center gap-3 mt-1">
              <Pressable
                onPress={() => setIsForgotModalVisible(false)}
                disabled={forgotLoading}
                className="flex-1 h-10.5 rounded-full bg-secondary items-center justify-center active:opacity-80"
              >
                <Text className="text-sm font-bold text-foreground">
                  {t('common.cancel')}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleProceedForgotPassword}
                disabled={forgotLoading}
                className="flex-1 h-10.5 rounded-full bg-primary items-center justify-center active:opacity-90 disabled:opacity-60"
              >
                {forgotLoading ? (
                  <ActivityIndicator color="#FAF9EE" size="small" />
                ) : (
                  <Text className="text-sm font-bold text-primary-foreground">
                    {t('common.continue')}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
