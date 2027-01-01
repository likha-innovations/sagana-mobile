import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useLanguage } from '@/i18n/language-provider';
import { usePressGuard } from '@/hooks/use-press-guard';
import { useState, useRef } from 'react';
import {
  View,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TouchableWithoutFeedback,
  Keyboard,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Text } from '@/components/ui/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSafeRouter } from '@/hooks/use-safe-router';
import * as Haptics from 'expo-haptics';
import { FloatingInputField } from '@/components/auth';
import { GoogleIcon } from '@/components/icons';
import { ErrorModal } from '@/components/ui/error-modal';
import { useAuthContext } from '@/context/auth-context';
import { createLogger } from '@/lib/logger';

const logger = createLogger('SignInScreen');

export default function SignInScreen() {
  const palette = useThemeColors();
  const { t, label: display } = useAppTranslation();
  const { language, setGuestLanguage } = useLanguage();
  const guard = usePressGuard();
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();
  const { signIn, signInWithGoogle, isLoaded } = useAuthContext();
  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);

  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [emailError, setEmailError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);

  const handleEmailChange = (text: string) => {
    setEmailAddress(text);
    if (emailError) setEmailError(false);
    if (errorMessage) setErrorMessage(null);
  };

  const handlePasswordChange = (text: string) => {
    setPassword(text);
    if (passwordError) setPasswordError(false);
    if (errorMessage) setErrorMessage(null);
  };

  const handleLoginPress = async () => {
    const trimmedEmail = emailAddress.trim();
    const missingEmail = !trimmedEmail;
    const missingPassword = !password;

    // AC9: Empty email or password
    if (missingEmail || missingPassword) {
      setEmailError(true);
      setPasswordError(true);
      setErrorMessage('Please enter your credentials');
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setEmailError(true);
      setPasswordError(true);
      setErrorMessage('Incorrect credentials, try again');
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setLoading(true);
    setEmailError(false);
    setPasswordError(false);
    setErrorMessage(null);

    try {
      if (isLoaded) {
        await signIn(trimmedEmail, password);
      }
    } catch (err: unknown) {
      const clerkErr = err as { errors?: Array<{ code?: string; message?: string; longMessage?: string }>; message?: string };
      const errorCode = clerkErr?.errors?.[0]?.code;
      const rawMessage =
        clerkErr?.errors?.[0]?.longMessage ||
        clerkErr?.errors?.[0]?.message ||
        clerkErr?.message ||
        '';

      logger.error('Login attempt failed', {
        code: errorCode,
        message: rawMessage,
        error: err,
      });

      // Rate limiting comes from Clerk
      const isLockout =
        errorCode === 'too_many_requests' ||
        /too many/i.test(rawMessage);

      const isInvalidCredentials =
        errorCode === 'form_password_incorrect' ||
        errorCode === 'form_identifier_not_found' ||
        errorCode === 'form_param_format_invalid' ||
        /incorrect|invalid|credential|identifier|password/i.test(rawMessage);

      let message = 'Unable to sign in, please try again';
      if (isLockout) {
        message = 'Too many failed attempts, you may try again later';
        setEmailError(true);
        setPasswordError(true);
      } else if (isInvalidCredentials) {
        message = 'Incorrect credentials, try again';
        setEmailError(true);
        setPasswordError(true);
      } else {
        message = 'Unable to sign in, please try again';
        setEmailError(false);
        setPasswordError(false);
      }

      setErrorMessage(message);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  const handleGooglePress = async () => {
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      logger.error('Google Sign-In failed', err);
      const msg = err?.message || '';
      if (!msg.includes('cancel') && !msg.includes('dismiss')) {
        setShowErrorModal(true);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleForgotPasswordPress = () => {
    router.push('/(auth)/forgot-password');
  };

  const handleRequestAccountPress = () => {
    router.push('/(auth)/barangay-code');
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
            }}
            className="px-4"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Top Logo and Form Section */}
            <View className="w-full max-w-95 items-center pt-8">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.selectLanguage')}
                className="min-h-12 justify-center self-end px-2"
                onPress={guard(() => setGuestLanguage(language === 'en' ? 'tl' : 'en'))}
              >
                <Text className="font-bold text-sm text-brand-accent">
                  {language === 'en' ? 'Tagalog' : 'English'}
                </Text>
              </Pressable>
              {/* Logo Area */}
              <View className="w-full items-center justify-center mb-10 mt-10">
                <Image
                  source={require('@/assets/sagana-wordmark-side.png')}
                  style={{ width: '100%', maxWidth: 300, height: 200 }}
                  resizeMode="contain"
                  accessibilityLabel={t('auth.saganaLogo')}
                />
              </View>

              {/* Form Area */}
              <View className="w-full">
                {/* Input Fields */}
                <View className="w-full gap-3">
                  <FloatingInputField
                    label={t('auth.emailAddress')}
                    value={emailAddress}
                    onChangeText={handleEmailChange}
                    hasError={emailError}
                    keyboardType="email-address"
                    clearable
                    returnKeyType="next"
                    inputRef={emailInputRef}
                    onSubmitEditing={() => passwordInputRef.current?.focus()}
                  />

                  <FloatingInputField
                    label={t('auth.password')}
                    value={password}
                    onChangeText={handlePasswordChange}
                    hasError={passwordError}
                    isPassword
                    maxLength={64}
                    returnKeyType="done"
                    inputRef={passwordInputRef}
                    onSubmitEditing={handleLoginPress}
                  />
                </View>

                {/* Validation Error Message */}
                {errorMessage && (
                  <Text className="text-sm font-sans text-error-text mt-2 ml-1">
                    {display(errorMessage)}
                  </Text>
                )}

                {/* Primary Action Button: Log in */}
                <Pressable
                  onPress={handleLoginPress}
                  disabled={loading || googleLoading}
                  className="w-full h-12.5 rounded-full bg-primary items-center justify-center mt-4 active:opacity-90 disabled:opacity-60"
                  accessibilityRole="button"
                >
                  {loading ? (
                    <ActivityIndicator color="#FAF9EE" size="small" />
                  ) : (
                    <Text className="text-base font-bold text-primary-foreground">
                      {t('auth.logIn')}
                    </Text>
                  )}
                </Pressable>

                {/* Forgot Password Link */}
                <Pressable
                  onPress={handleForgotPasswordPress}
                  hitSlop={10}
                  className="py-1 items-center justify-center mt-4 mb-2"
                  accessibilityRole="button"
                >
                  <Text className="text-sm font-bold text-brand-accent text-center">
                    {t('auth.forgotYourPassword')}
                  </Text>
                </Pressable>

                {/* Divider: or continue with */}
                <View className="w-full max-w-87.5 self-center flex-row items-center justify-between my-3">
                  <View className="flex-1 h-[1px] bg-border" />
                  <Text className="text-sm font-sans text-muted-foreground px-3">
                    {t('auth.orContinueWith')}
                  </Text>
                  <View className="flex-1 h-[1px] bg-border" />
                </View>

                {/* Google SSO Button */}
                <Pressable
                  onPress={handleGooglePress}
                  disabled={loading || googleLoading}
                  className="w-full h-12.5 rounded-full bg-secondary flex-row items-center justify-center gap-2.5 active:opacity-85 disabled:opacity-60"
                  accessibilityRole="button"
                  accessibilityLabel={t('auth.signInWithGoogle')}
                >
                  {googleLoading ? (
                    <ActivityIndicator color={palette.icon} size="small" />
                  ) : (
                    <>
                      <GoogleIcon size={18} />
                      <Text className="text-base font-bold text-foreground">
                        {t('auth.google')}
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            </View>

            {/* Bottom Outline Button */}
            <View className="w-full max-w-95 pt-12 pb-10">
              <Pressable
                onPress={handleRequestAccountPress}
                disabled={loading || googleLoading}
                className="w-full h-12.5 rounded-full border-[1.5px] border-brand-accent bg-transparent items-center justify-center active:opacity-80 disabled:opacity-60"
                accessibilityRole="button"
              >
                <Text className="text-base font-bold text-brand-accent">
                  {t('auth.donTHaveAnAccount')}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>

      <ErrorModal
        visible={showErrorModal}
        title={t('auth.anErrorOccured')}
        description={t('auth.tryAgainLater')}
        buttonText={t('common.okay')}
        onClose={() => setShowErrorModal(false)}
      />
    </View>
  );
}
