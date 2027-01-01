import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useState, useRef, useEffect, type RefObject } from 'react';
import {
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TouchableWithoutFeedback,
  Keyboard,
  TextInput,
  ActivityIndicator,
  Image,
  type TextInputProps,
} from 'react-native';
import { Text } from '@/components/ui/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useSafeRouter } from '@/hooks/use-safe-router';
import * as Haptics from 'expo-haptics';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { ChevronLeft } from 'lucide-react-native';
import LottieView from 'lottie-react-native';
import { useAuthContext } from '@/context/auth-context';
import { cn } from '@/lib/utils';
import { formatOtpResendError } from '@/lib/otp-input';

import { FloatingInputField, OtpInputGroup, PasswordRequirements } from '@/components/auth';
import { ProgressBar } from '@/components/ui/progress-bar';
import { hasEmoji } from '@/lib/utils';
import { StepTransition, type StepDirection } from '@/components/ui/step-transition';
import { SuccessScreen } from '@/components/ui/success-screen';

type FlowStep = 'email' | 'otp' | 'password' | 'success' | 'no_email_access';

export default function ForgotPasswordScreen() {
  const palette = useThemeColors();
  const { t, label: display } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();
  const params = useLocalSearchParams<{ email?: string; step?: FlowStep }>();
  const { requestPasswordReset, verifyPasswordResetCode, resetPassword, isLoaded } = useAuthContext();

  const [step, setStep] = useState<FlowStep>(params.step || 'email');
  const [stepDirection, setStepDirection] = useState<StepDirection>('forward');

  const navigateStep = (next: FlowStep, direction: StepDirection) => {
    setStepDirection(direction);
    setStep(next);
  };

  // Step 1: Email Form State
  const [email, setEmail] = useState(params.email || '');
  const [emailError, setEmailError] = useState(false);
  const [emailErrorMessage, setEmailErrorMessage] = useState<string | null>(null);

  // Step 2: OTP State
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState(false);
  const [otpErrorMessage, setOtpErrorMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(params.step === 'otp' ? 60 : 0);
  const [resending, setResending] = useState(false);
  const resendingRef = useRef(false);

  // Step 3: Password State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newPasswordError, setNewPasswordError] = useState(false);
  const [confirmPasswordError, setConfirmPasswordError] = useState(false);
  const [passwordErrorMessage, setPasswordErrorMessage] = useState<string | null>(null);
  const [failedRequirements, setFailedRequirements] = useState<string[]>([]);

  const [loading, setLoading] = useState(false);
  const [sadLottieError, setSadLottieError] = useState(false);

  const emailInputRef = useRef<TextInput>(null);
  const newPasswordRef = useRef<TextInput>(null);
  const confirmPasswordRef = useRef<TextInput>(null);

  // Resend Countdown
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  // Back Navigation Handler
  const handleBack = () => {
    if (step === 'email') {
      router.back();
    } else if (step === 'no_email_access') {
      navigateStep('email', 'back');
    } else if (step === 'otp') {
      if (params.step === 'otp') {
        router.replace('/(auth)/sign-in');
      } else {
        navigateStep('email', 'back');
      }
    } else if (step === 'password') {
      navigateStep('otp', 'back');
    } else if (step === 'success') {
      router.replace('/(auth)/sign-in');
    }
  };

  // --- Step 1: Submit Email ---
  const handleSendOtp = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError(true);
      setEmailErrorMessage('Please enter your email address');
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setEmailError(true);
      setEmailErrorMessage('Please enter a valid email address');
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setLoading(true);
    setEmailError(false);
    setEmailErrorMessage(null);
    Keyboard.dismiss();

    try {
      if (isLoaded) {
        await requestPasswordReset(trimmed);
      }
      setResendCooldown(60);
      navigateStep('otp', 'forward');
    } catch (err: unknown) {
      setEmailError(true);
      const clerkCode = (err as { errors?: Array<{ code?: string }> })?.errors?.[0]?.code;
      setEmailErrorMessage(
        clerkCode === 'too_many_requests'
          ? 'Too many requests. Please wait a moment and try again.'
          : 'Unable to send OTP. Please try again.'
      );
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  // --- Step 2: Resend OTP ---
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || resendingRef.current) return;
    const trimmed = email.trim();
    if (!trimmed) {
      setOtpError(true);
      setOtpErrorMessage('Please enter your email address first.');
      return;
    }
    if (!isLoaded) {
      setOtpError(true);
      setOtpErrorMessage('Verification service is still loading. Please try again.');
      return;
    }

    resendingRef.current = true;
    setResending(true);
    setOtpError(false);
    setOtpErrorMessage(null);
    try {
      await requestPasswordReset(trimmed);
      setResendCooldown(60);
      setOtpCode('');
    } catch (err: unknown) {
      setOtpError(true);
      setOtpErrorMessage(formatOtpResendError(err));
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      resendingRef.current = false;
      setResending(false);
    }
  };

  // Auto-advance OTP when 6 digits entered
  useEffect(() => {
    if (step === 'otp' && otpCode.length === 6) {
      handleVerifyOtp();
    }
  }, [otpCode, step]);

  const handleVerifyOtp = async () => {
    const trimmedCode = otpCode.trim();
    if (trimmedCode.length < 6) {
      setOtpError(true);
      setOtpErrorMessage('Incorrect one-time code');
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setLoading(true);
    setOtpError(false);
    setOtpErrorMessage(null);

    try {
      if (isLoaded) {
        await verifyPasswordResetCode(trimmedCode);
      }
      navigateStep('password', 'forward');
    } catch (err: unknown) {
      setOtpError(true);
      const clerkErr = err as { errors?: Array<{ longMessage?: string; message?: string }>; message?: string };
      const message =
        clerkErr?.errors?.[0]?.longMessage ||
        clerkErr?.errors?.[0]?.message ||
        clerkErr?.message ||
        'Incorrect one-time code';
      setOtpErrorMessage(message);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  // --- Step 3: Finish Reset Password ---
  const handleFinishReset = async () => {
    // Figma validation 1: Missing input
    if (!newPassword || !confirmPassword) {
      if (!newPassword) setNewPasswordError(true);
      if (!confirmPassword) setConfirmPasswordError(true);
      setPasswordErrorMessage('Please enter and confirm your new password');
      setFailedRequirements([]);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    if (hasEmoji(newPassword) || hasEmoji(confirmPassword)) {
      setNewPasswordError(hasEmoji(newPassword));
      setConfirmPasswordError(hasEmoji(confirmPassword));
      setPasswordErrorMessage('Password cannot contain emojis');
      setFailedRequirements([]);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    // Figma validation 2: Password requirements
    const isAtLeast12 = newPassword.length >= 12;
    const hasNumber = /\d/.test(newPassword);
    const hasSymbol = /[!@#$%^&*(),.?":{}|<>]/.test(newPassword);

    if (!isAtLeast12 || !hasNumber || !hasSymbol) {
      const unmet = [];
      if (!isAtLeast12) unmet.push('At least 12+ characters');
      if (!hasNumber) unmet.push('Must have a number (0–9)');
      if (!hasSymbol) unmet.push('Must have a special symbol (e.g., !@#$)');

      setNewPasswordError(true);
      setConfirmPasswordError(false);
      setPasswordErrorMessage("Password doesn't meet requirements");
      setFailedRequirements(unmet);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    // Figma validation 3: Password mismatch
    if (newPassword !== confirmPassword) {
      setNewPasswordError(false);
      setConfirmPasswordError(true);
      setPasswordErrorMessage("Passwords doesn't match");
      setFailedRequirements([]);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setLoading(true);
    setNewPasswordError(false);
    setConfirmPasswordError(false);
    setPasswordErrorMessage(null);
    setFailedRequirements([]);

    try {
      if (isLoaded) {
        await resetPassword(newPassword, otpCode.trim());
      }
      navigateStep('success', 'forward');
    } catch (err: unknown) {
      setConfirmPasswordError(true);
      setNewPasswordError(true);
      const clerkErr = err as { errors?: Array<{ longMessage?: string; message?: string }>; message?: string };
      const message =
        clerkErr?.errors?.[0]?.longMessage ||
        clerkErr?.errors?.[0]?.message ||
        clerkErr?.message ||
        'Failed to reset password. The OTP may have expired.';
      setPasswordErrorMessage(message);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  if (step === 'success') {
    return (
      <SuccessScreen
        title={t('auth.youAreAllSet')}
        description={t('auth.youCanNowLoginToYourAccountUsing')}
        buttonText={t('common.done')}
        alignText="left"
        mascotWidth={264}
        mascotHeight={264}
        lottieSource={require('@/assets/icons/mascot/onboarding/sagana_celebrate.lottie')}
        fallbackImageSource={require('@/assets/icons/mascot/sagana_celebrate.png')}
        onButtonPress={() => {
          router.replace('/(auth)/sign-in');
        }}
      />
    );
  }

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
            }}
            className="px-4"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Top Unified Group: Header + Form Content */}
            <View className="w-full max-w-95 items-center pt-4">
              {/* Header Navigation Bar */}
              <View className="w-full h-11 flex-row items-center justify-between relative mb-6">
                <Pressable
                  onPress={handleBack}
                  hitSlop={12}
                  className="w-7.5 h-7.5 items-center justify-center -ml-1"
                  accessibilityRole="button"
                  accessibilityLabel={t('common.goBack')}
                >
                  <ChevronLeft size={24} color={palette.icon} />
                </Pressable>

                {/* Centered Progress Bar */}
                {step !== 'no_email_access' && (
                  <View className="absolute inset-x-0 items-center justify-center pointer-events-none">
                    <ProgressBar
                      activeStep={step === 'email' ? 1 : step === 'otp' ? 2 : 3}
                      totalSteps={3}
                    />
                  </View>
                )}
                <View className="w-7.5" />
              </View>

              <StepTransition stepKey={step} direction={stepDirection} className="w-full">
              {/* --- SCREEN 1: Enter Email Content --- */}
              {step === 'email' && (
                <View className="w-full">
                  <View className="w-full gap-2.5 mb-8">
                    <Text className="text-xl font-bold text-foreground text-left">
                      {t('auth.forgotYourPassword')}
                    </Text>
                    <Text className="text-sm font-sans text-foreground text-left leading-5">
                      {t('auth.toProceedEnterTheEmailAddressRegisteredUnder')}
                    </Text>
                  </View>

                  <View className="w-full">
                    <FloatingInputField
                      label={t('auth.emailAddress')}
                      value={email}
                      onChangeText={(text) => {
                        setEmail(text);
                        if (emailError) setEmailError(false);
                        if (emailErrorMessage) setEmailErrorMessage(null);
                      }}
                      hasError={emailError}
                      keyboardType="email-address"
                      returnKeyType="done"
                      inputRef={emailInputRef}
                      onSubmitEditing={handleSendOtp}
                    />

                    {emailErrorMessage && (
                      <Text className="text-sm font-sans text-error-text mt-2.5 ml-1">
                        {display(emailErrorMessage)}
                      </Text>
                    )}
                  </View>
                </View>
              )}

              {/* --- SCREEN: No Email Access Content --- */}
              {step === 'no_email_access' && (
                <View className="w-full">
                  <View className="w-50 h-50 self-center items-center justify-center mb-8">
                    {!sadLottieError ? (
                      <LottieView
                        source={require('@/assets/icons/mascot/onboarding/sagana_sad.lottie')}
                        autoPlay
                        loop
                        cacheComposition
                        renderMode="HARDWARE"
                        hardwareAccelerationAndroid
                        style={{ width: 200, height: 200 }}
                        onAnimationFailure={() => setSadLottieError(true)}
                      />
                    ) : (
                      <Image
                        source={require('@/assets/icons/mascot/sagana_confused.png')}
                        style={{ width: 180, height: 180 }}
                        resizeMode="contain"
                        accessibilityLabel={t('auth.sadMascotIllustration')}
                      />
                    )}
                  </View>

                  <View className="w-full gap-2.5">
                    <Text className="text-xl font-bold text-foreground text-left">
                      {t('auth.uhOhWeReSorry')}
                    </Text>
                    <Text className="text-sm font-sans text-foreground text-left leading-5">
                      {t('auth.toRecoverYourAccountYouMustReachOut')}
                    </Text>
                  </View>
                </View>
              )}

              {/* --- SCREEN 2: Enter OTP Content --- */}
              {step === 'otp' && (
                <View className="w-full">
                  <View className="w-full gap-2.5 mb-8">
                    <Text className="text-xl font-bold text-foreground text-left">
                      {t('auth.enterOneTimeCode')}
                    </Text>
                    <Text className="text-sm font-sans text-foreground text-left leading-5">
                      {t('auth.kindlyCheckYourEmailForAnOtpAnd')}
                    </Text>
                  </View>

                  {/* 6 OTP Boxes */}
                  <View className="w-full mb-3">
                    <OtpInputGroup
                      code={otpCode}
                      onChangeCode={(c) => {
                        setOtpCode(c);
                        if (otpError) setOtpError(false);
                        if (otpErrorMessage) setOtpErrorMessage(null);
                      }}
                      hasError={otpError}
                    />

                    {otpErrorMessage && (
                      <Text className="text-sm font-sans text-error-text mt-3 ml-1 text-left">
                        {display(otpErrorMessage)}
                      </Text>
                    )}
                  </View>

                  {/* Resend Link */}
                  <View className="w-full items-start mt-2">
                    <Pressable
                      onPress={handleResendOtp}
                      disabled={resendCooldown > 0 || resending || loading}
                      className="py-1"
                    >
                      <Text className="text-sm font-medium text-foreground">
                        <Text className="text-hint font-sans">{t('auth.didnTReceiveAnyCode')} </Text>
                        <Text
                          className={cn(
                            'font-semibold',
                            resendCooldown > 0 || resending ? 'text-hint' : 'text-brand-accent'
                          )}
                        >
                          {resending
                            ? t('auth.resending')
                            : resendCooldown > 0
                              ? t('auth.resendAfter00', { seconds: resendCooldown.toString().padStart(2, '0') })
                              : t('auth.resend')}
                        </Text>
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {/* --- SCREEN 3: Enter New Password Content --- */}
              {step === 'password' && (
                <View className="w-full">
                  <View className="w-full gap-2.5 mb-8">
                    <Text className="text-xl font-bold text-foreground text-left">
                      {t('auth.enterNewPassword')}
                    </Text>
                    <Text className="text-sm font-sans text-foreground text-left leading-5">
                      {t('auth.enterAndConfirmTheNewPasswordYouWish')}
                    </Text>
                  </View>

                  <View className="w-full gap-3">
                    <FloatingInputField
                      label={t('auth.newPassword')}
                      value={newPassword}
                      onChangeText={(text) => {
                        setNewPassword(text);
                        if (newPasswordError) setNewPasswordError(false);
                        if (passwordErrorMessage) setPasswordErrorMessage(null);
                        if (failedRequirements.length > 0) setFailedRequirements([]);
                      }}
                      hasError={newPasswordError}
                      isPassword
                      maxLength={64}
                      returnKeyType="next"
                      inputRef={newPasswordRef}
                      onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                    />

                    <FloatingInputField
                      label={t('auth.confirmNewPassword')}
                      value={confirmPassword}
                      onChangeText={(text) => {
                        setConfirmPassword(text);
                        if (confirmPasswordError) setConfirmPasswordError(false);
                        if (passwordErrorMessage) setPasswordErrorMessage(null);
                        if (failedRequirements.length > 0) setFailedRequirements([]);
                      }}
                      hasError={confirmPasswordError}
                      isPassword
                      maxLength={64}
                      returnKeyType="done"
                      inputRef={confirmPasswordRef}
                      onSubmitEditing={handleFinishReset}
                    />

                    {/* Inline Error Message */}
                    {passwordErrorMessage && (
                      <Text className="text-sm font-sans text-error-text mt-1 ml-1 text-left">
                        {display(passwordErrorMessage)}
                      </Text>
                    )}

                    {/* Real-time Checklist Requirements */}
                    <PasswordRequirements
                      password={newPassword}
                      hasAttemptedSubmit={newPasswordError}
                    />
                  </View>
                </View>
              )}
              </StepTransition>
            </View>

            {/* Bottom Actions Container (Pinned at the bottom) */}
            <View className="w-full max-w-95 pb-10">
              {step === 'email' && (
                <View className="w-full gap-3">
                  <Pressable
                    onPress={handleSendOtp}
                    disabled={loading}
                    className="w-full h-11.25 rounded-full bg-primary items-center justify-center active:opacity-90 disabled:opacity-60"
                    accessibilityRole="button"
                  >
                    {loading ? (
                      <ActivityIndicator color="#FAF9EE" size="small" />
                    ) : (
                      <Text className="text-sm font-bold text-primary-foreground">
                        {t('auth.sendOtp')}
                      </Text>
                    )}
                  </Pressable>

                  <Pressable
                    onPress={() => navigateStep('no_email_access', 'forward')}
                    className="w-full h-11.25 rounded-full border-[1.5px] border-brand-accent bg-transparent items-center justify-center active:opacity-80"
                    accessibilityRole="button"
                  >
                    <Text className="text-sm font-bold text-brand-accent">
                      {t('auth.iForgotMyEmailAddress')}
                    </Text>
                  </Pressable>
                </View>
              )}

              {step === 'no_email_access' && (
                <Pressable
                  onPress={() => router.replace('/(auth)/sign-in')}
                  className="w-full h-11.25 rounded-full bg-primary items-center justify-center active:opacity-90"
                  accessibilityRole="button"
                >
                  <Text className="text-sm font-bold text-primary-foreground">
                    {t('auth.gotItGoBackToLogIn')}
                  </Text>
                </Pressable>
              )}

              {step === 'otp' && (
                <Pressable
                  onPress={handleVerifyOtp}
                  disabled={loading}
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
              )}

              {step === 'password' && (
                <Pressable
                  onPress={handleFinishReset}
                  disabled={loading}
                  className="w-full h-11.25 rounded-full bg-primary items-center justify-center active:opacity-90 disabled:opacity-60"
                  accessibilityRole="button"
                >
                  {loading ? (
                    <ActivityIndicator color="#FAF9EE" size="small" />
                  ) : (
                    <Text className="text-sm font-bold text-primary-foreground">
                      {t('common.finish')}
                    </Text>
                  )}
                </Pressable>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </View>
  );
}
