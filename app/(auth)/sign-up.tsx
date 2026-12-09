import { useState, useRef, useEffect, useCallback, type RefObject } from 'react';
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
  BackHandler,
  useWindowDimensions,
  type TextInputProps,
  type NativeSyntheticEvent,
  type TextInputKeyPressEventData,
} from 'react-native';
import { Text } from '@/components/ui/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { useSafeRouter } from '@/hooks/use-safe-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { BottomSheetModal } from '@gorhom/bottom-sheet';
import { ChevronLeft, Eye, EyeOff, X, Calendar } from 'lucide-react-native';
import { GoogleIcon } from '@/components/icons';
import { ErrorModal } from '@/components/ui/error-modal';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { SuccessScreen } from '@/components/ui/success-screen';
import { ProgressBar } from '@/components/ui/progress-bar';
import { StepTransition, type StepDirection } from '@/components/ui/step-transition';
import {
  PolicyBottomSheet,
  BirthdayBottomSheet,
  PasswordRequirements,
  type BirthdayBottomSheetRef,
} from '@/components/auth';
import { useAuthContext, InvalidBarangayCodeError, MissingSignupRequirementsError } from '@/context/auth-context';
import { barangayApi } from '@/api/barangays.api';
import { userApi } from '@/api/user.api';
import { createLogger } from '@/lib/logger';
import { cn } from '@/lib/utils';
import { changeOtpCode, formatOtpResendError } from '@/lib/otp-input';

const logger = createLogger('SignUpScreen');

// --- Figma Component: Floating Label Input Field (58px height, rounded-2xl) ---
interface FloatingInputFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  isPassword?: boolean;
  clearable?: boolean;
  hasError?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: () => void;
  inputRef?: RefObject<TextInput | null>;
  trailingIcon?: React.ReactNode;
  onTrailingPress?: () => void;
  editable?: boolean;
  onPress?: () => void;
}

function FloatingInputField({
  label,
  value,
  onChangeText,
  placeholder,
  isPassword = false,
  clearable = false,
  hasError = false,
  keyboardType = 'default',
  autoCapitalize = 'none',
  returnKeyType,
  onSubmitEditing,
  inputRef,
  trailingIcon,
  onTrailingPress,
  editable = true,
  onPress,
}: FloatingInputFieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const hasValue = value.length > 0;
  const isFloating = isFocused || hasValue;

  const floatProgress = useSharedValue(hasValue ? 1 : 0);

  useEffect(() => {
    floatProgress.value = withTiming(isFloating ? 1 : 0, {
      duration: 170,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    });
  }, [isFloating, floatProgress]);

  const animatedLabelStyle = useAnimatedStyle(() => {
    const translateY = interpolate(floatProgress.value, [0, 1], [0, -10]);
    const scale = interpolate(floatProgress.value, [0, 1], [1, 0.78]);

    return {
      transform: [{ translateY }, { scale }],
      transformOrigin: 'left center',
    };
  });

  return (
    <Pressable
      onPress={() => {
        if (onPress) {
          onPress();
          return;
        }
        if (editable) {
          inputRef?.current?.focus();
        }
      }}
      className={cn(
        'w-full h-14.5 rounded-2xl border-[1.5px] px-5 flex-row items-center justify-between bg-background transition-colors',
        hasError
          ? 'border-destructive bg-destructive/[0.03]'
          : isFocused
            ? 'border-foreground/40'
            : 'border-input',
        !editable && 'opacity-60',
      )}
    >
      <View className="flex-1 justify-center h-full relative">
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: 0,
              top: 19,
            },
            animatedLabelStyle,
          ]}
        >
          <Text
            className={cn(
              'text-sm select-none',
              hasError
                ? 'text-destructive font-medium'
                : 'text-muted-foreground font-sans'
            )}
          >
            {label}
          </Text>
        </Animated.View>

        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          placeholder={isFloating ? placeholder : undefined}
          placeholderTextColor="#96958F"
          secureTextEntry={isPassword && !showPassword}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          editable={editable}
          pointerEvents={editable ? 'auto' : 'none'}
          style={{
            paddingTop: isFloating ? 14 : 0,
          }}
          className="text-sm font-sans text-foreground p-0 m-0 w-full h-full"
        />
      </View>

      {isPassword && hasValue && (
        <Pressable
          onPress={() => setShowPassword((prev) => !prev)}
          hitSlop={8}
          className="p-1 -mr-1"
          accessibilityRole="button"
          accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? (
            <EyeOff size={18} color={hasError ? '#E84C4C' : '#414141'} />
          ) : (
            <Eye size={18} color={hasError ? '#E84C4C' : '#414141'} />
          )}
        </Pressable>
      )}

      {clearable && hasValue && isFocused && editable && (
        <Pressable
          onPress={() => onChangeText('')}
          hitSlop={8}
          className="p-1 -mr-1"
          accessibilityRole="button"
          accessibilityLabel="Clear input"
        >
          <X size={16} color="#414141" />
        </Pressable>
      )}

      {trailingIcon && (!clearable || !hasValue || !isFocused) && (
        <Pressable
          onPress={onTrailingPress}
          hitSlop={8}
          className="p-1 -mr-1"
          accessibilityRole="button"
        >
          {trailingIcon}
        </Pressable>
      )}
    </Pressable>
  );
}

// --- Figma Component: Fluid 6-Box OTP Input Field ---
interface OtpInputGroupProps {
  code: string;
  onChangeCode: (code: string) => void;
  hasError?: boolean;
}

function OtpInputGroup({ code, onChangeCode, hasError = false }: OtpInputGroupProps) {
  const inputRefs = useRef<(TextInput | null)[]>([]);
  const selections = useRef<({ start: number; end: number } | undefined)[]>([]);

  const handleCharChange = (text: string, index: number) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (cleaned.length > 0) {
      onChangeCode(changeOtpCode(code, text, index, selections.current[index]));

      const previous = code[index]?.trim();
      const selection = selections.current[index];
      const replacing = previous && cleaned.length > 1 && !(selection && selection.start !== selection.end) &&
        (cleaned.startsWith(previous) || cleaned.endsWith(previous));
      inputRefs.current[cleaned.length >= 6 ? 5 : Math.min(index + cleaned.length - (replacing ? 1 : 0), 5)]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace') {
      const codeArr = code.padEnd(6, ' ').split('');
      if (codeArr[index] && codeArr[index] !== ' ') {
        codeArr[index] = ' ';
        onChangeCode(codeArr.join('').trimEnd());
      } else if (index > 0) {
        inputRefs.current[index - 1]?.focus();
        const prevArr = code.padEnd(6, ' ').split('');
        prevArr[index - 1] = ' ';
        onChangeCode(prevArr.join('').trimEnd());
      }
    }
  };

  return (
    <View className="w-full flex-row justify-between items-center gap-1.5 sm:gap-2 max-w-95">
      {[0, 1, 2, 3, 4, 5].map((index) => {
        const digit = code[index] || '';
        return (
          <TextInput
            key={index}
            ref={(ref) => {
              inputRefs.current[index] = ref;
            }}
            value={digit}
            onChangeText={(text) => handleCharChange(text, index)}
            onSelectionChange={(event) => { selections.current[index] = event.nativeEvent.selection; }}
            onKeyPress={(e) => handleKeyPress(e, index)}
            inputMode="numeric"
            keyboardType="number-pad"
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            accessibilityLabel={`One-time code digit ${index + 1} of 6`}
            textAlign="center"
            className={cn(
              'flex-1 max-w-12.5 aspect-[50/58] rounded-2xl border-[1.5px] bg-background text-2xl font-bold text-foreground p-0',
              hasError
                ? 'border-destructive text-destructive'
                : digit
                  ? 'border-foreground/40'
                  : 'border-input'
            )}
          />
        );
      })}
    </View>
  );
}









type SignUpStep = 'email' | 'otp' | 'password' | 'name' | 'success';

const SIGN_UP_STEP_INDEX: Record<Exclude<SignUpStep, 'success'>, number> = {
  email: 1,
  otp: 2,
  password: 3,
  name: 4,
};

export default function SignUpScreen() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();
  const queryClient = useQueryClient();
  const { height: screenHeight } = useWindowDimensions();
  const isCompact = screenHeight < 720;
  const {
    signUp,
    resendSignUpCode,
    verifyEmail,
    completeSignUp,
    signInWithGoogle,
    isLoaded,
    isSignedIn,
    clerkUser,
    user,
    signOut,
    signupBarangay,
    setSignupBarangay,
  } = useAuthContext();

  const [step, setStep] = useState<SignUpStep>('email');
  const [stepDirection, setStepDirection] = useState<StepDirection>('forward');

  const navigateStep = useCallback((next: SignUpStep, direction: StepDirection) => {
    setStepDirection(direction);
    setStep(next);
  }, []);

  // Step 1: Email Form State
  const [email, setEmail] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailError, setEmailError] = useState(false);
  const [emailErrorMessage, setEmailErrorMessage] = useState<string | null>(null);
  const emailInputRef = useRef<TextInput>(null);

  // Step 2: OTP State
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState(false);
  const [otpErrorMessage, setOtpErrorMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(59);
  const [resending, setResending] = useState(false);
  const resendingRef = useRef(false);

  // Step 3: Password State
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const [confirmPasswordError, setConfirmPasswordError] = useState(false);
  const [passwordErrorMessage, setPasswordErrorMessage] = useState<string | null>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmPasswordRef = useRef<TextInput>(null);

  // Step 3: Name State
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [nameError, setNameError] = useState(false);
  const [nameErrorMessage, setNameErrorMessage] = useState<string | null>(null);
  const firstNameRef = useRef<TextInput>(null);
  const lastNameRef = useRef<TextInput>(null);

  // Step 4: Birthday & Barangay State
  const [birthdayInput, setBirthdayInput] = useState('');
  const [birthdayError, setBirthdayError] = useState(false);
  const [birthdayErrorMessage, setBirthdayErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const birthdaySheetRef = useRef<BirthdayBottomSheetRef>(null);

  const handleOpenBirthdayPicker = useCallback(() => {
    if (loading) return;
    Keyboard.dismiss();
    birthdaySheetRef.current?.present();
  }, [loading]);

  const [barangayError, setBarangayError] = useState(false);
  const [barangayErrorMessage, setBarangayErrorMessage] = useState<string | null>(null);
  const { data: profile } = useQuery({ queryKey: ['signup-profile', user?.id], queryFn: userApi.getProfile, enabled: !!isSignedIn && !!user?.id });
  const barangay = signupBarangay?.id || profile?.barangayId || '';
  const profileBarangayName = typeof profile?.barangay === 'object' ? profile.barangay?.name : profile?.barangay;
  const barangayLookup = useQuery({ queryKey: ['barangays'], queryFn: barangayApi.getBarangays, enabled: !!profile?.barangayId && !signupBarangay && !profileBarangayName, retry: 1 });
  const selectedBarangayName = signupBarangay?.name || profileBarangayName || barangayLookup.data?.find((item) => item.id === profile?.barangayId)?.name || '';

  // Modals
  const policySheetRef = useRef<BottomSheetModal>(null);
  const [policyType, setPolicyType] = useState<'tos' | 'privacy' | null>(null);
  const [emailTakenModal, setEmailTakenModal] = useState(false);
  const [generalErrorModal, setGeneralErrorModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  // Prefill Google SSO user names and advance to 'name' step if birthday is not yet set
  useEffect(() => {
    if (isSignedIn && clerkUser && !user?.birthday) {
      const gFirst =
        clerkUser.firstName ||
        (clerkUser.fullName ? clerkUser.fullName.split(' ')[0] : '') ||
        '';
      const gLast =
        clerkUser.lastName ||
        (clerkUser.fullName ? clerkUser.fullName.split(' ').slice(1).join(' ') : '') ||
        '';

      if (gFirst) {
        setFirstName((prev) => (prev ? prev : gFirst));
      }
      if (gLast) {
        setLastName((prev) => (prev ? prev : gLast));
      }

      setStep('name');
    }
  }, [isSignedIn, clerkUser, user?.birthday]);

  const handleOpenPolicy = useCallback((type: 'tos' | 'privacy') => {
    setPolicyType(type);
    requestAnimationFrame(() => {
      policySheetRef.current?.present();
    });
  }, []);

  const handlePolicyDismiss = useCallback(() => {
    setPolicyType(null);
  }, []);

  // Countdown timer for OTP resend
  useEffect(() => {
    if (step !== 'otp' || resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, resendCooldown]);

  const confirmExit = useCallback(() => setShowExitModal(true), []);

  const returnToLogin = () => {
    setShowExitModal(false);
    setSignupBarangay(null);
    if (isSignedIn) void signOut();
    else router.replace('/(auth)/sign-in');
  };

  const handleBack = useCallback(async () => {
    if (step === 'success') {
      router.replace('/(app)/(tabs)');
      return;
    }
    if (step === 'name') {
      if (isSignedIn) {
        confirmExit();
      } else {
        navigateStep('password', 'back');
      }
    } else if (step === 'password') {
      navigateStep('otp', 'back');
    } else if (step === 'otp') {
      navigateStep('email', 'back');
    } else {
      confirmExit();
    }
  }, [step, isSignedIn, confirmExit, navigateStep, router]);

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { void handleBack(); return true; });
    return () => subscription.remove();
  }, [handleBack]));

  // --- Step 1: Submit Email ---
  const handleNextEmail = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError(true);
      setEmailErrorMessage('Please provide your email address');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setEmailError(true);
      setEmailErrorMessage('Please enter a valid email address');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setLoading(true);
    setEmailError(false);
    setEmailErrorMessage(null);
    Keyboard.dismiss();

    try {
      if (isLoaded) {
        await signUp(trimmed);
      }
      setResendCooldown(59);
      navigateStep('otp', 'forward');
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.includes('taken') || msg.includes('already exists') || err?.status === 422) {
        setEmailTakenModal(true);
      } else {
        setGeneralErrorModal(true);
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  // --- Step 2: Verify OTP ---
  const handleVerifyOtp = async () => {
    const trimmedCode = otpCode.trim();
    if (trimmedCode.length !== 6) {
      setOtpError(true);
      setOtpErrorMessage('Incorrect one time code');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setLoading(true);
    setOtpError(false);
    setOtpErrorMessage(null);

    try {
      if (isLoaded) {
        await verifyEmail(trimmedCode);
      }
      navigateStep('password', 'forward');
    } catch {
      setOtpError(true);
      setOtpErrorMessage('Incorrect one time code');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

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
      await resendSignUpCode(trimmed);
      setResendCooldown(59);
      setOtpCode('');
    } catch (err: unknown) {
      setOtpError(true);
      setOtpErrorMessage(formatOtpResendError(err));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      resendingRef.current = false;
      setResending(false);
    }
  };

  // --- Step 3: Validate Password ---
  const handleNextPassword = () => {
    // Missing input check
    if (!password || !confirmPassword) {
      if (!password) setPasswordError(true);
      if (!confirmPassword) setConfirmPasswordError(true);
      setPasswordErrorMessage('Please enter and confirm your password');
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    // Password requirements check (12+ characters, number, symbol)
    const isAtLeast12 = password.length >= 12;
    const hasNumber = /\d/.test(password);
    const hasSymbol = /[!@#$%^&*(),.?":{}|<>]/.test(password);

    if (!isAtLeast12 || !hasNumber || !hasSymbol) {
      setPasswordError(true);
      setConfirmPasswordError(false);
      setPasswordErrorMessage("Password doesn't meet requirements");
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    // Password mismatch check
    if (password !== confirmPassword) {
      setPasswordError(false);
      setConfirmPasswordError(true);
      setPasswordErrorMessage("Passwords don't match");
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setPasswordError(false);
    setConfirmPasswordError(false);
    setPasswordErrorMessage(null);
    Keyboard.dismiss();
    navigateStep('name', 'forward');
  };

  const handleBirthdayChange = (text: string) => {
    if (birthdayError) setBirthdayError(false);
    if (birthdayErrorMessage) setBirthdayErrorMessage(null);

    // If user hit backspace on " / "
    if (text.length < birthdayInput.length) {
      if (text.endsWith(' / ') || text.endsWith('/')) {
        setBirthdayInput(text.slice(0, -3).trim());
        return;
      }
      setBirthdayInput(text);
      return;
    }

    const clean = text.replace(/\D/g, '').slice(0, 8);
    let formatted = clean;

    if (clean.length > 4) {
      formatted = `${clean.slice(0, 2)} / ${clean.slice(2, 4)} / ${clean.slice(4)}`;
    } else if (clean.length > 2) {
      formatted = `${clean.slice(0, 2)} / ${clean.slice(2)}`;
    }

    setBirthdayInput(formatted);
  };

  const handleNextName = async () => {
    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();

    if (trimmedFirst.length < 2 || trimmedLast.length < 2) {
      setNameError(true);
      setNameErrorMessage('Enter at least two characters for each name');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    const digits = birthdayInput.replace(/\D/g, '');
    if (digits.length < 8) {
      setNameError(false);
      setNameErrorMessage(null);
      setBirthdayError(true);
      setBirthdayErrorMessage('Please enter your complete date of birth (MM / DD / YYYY)');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    const monthNum = parseInt(digits.slice(0, 2), 10);
    const dayNum = parseInt(digits.slice(2, 4), 10);
    const yearNum = parseInt(digits.slice(4, 8), 10);
    const currentYear = new Date().getFullYear();

    if (monthNum < 1 || monthNum > 12) {
      setBirthdayError(true);
      setBirthdayErrorMessage('Please enter a valid month (01–12)');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
    if (dayNum < 1 || dayNum > daysInMonth) {
      setBirthdayError(true);
      setBirthdayErrorMessage(`Please enter a valid day for the chosen month (01–${daysInMonth})`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    if (yearNum < 1920 || yearNum > currentYear - 5) {
      setBirthdayError(true);
      setBirthdayErrorMessage('Please enter a valid birth year');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setNameError(false);
    setNameErrorMessage(null);
    setBirthdayError(false);
    setBirthdayErrorMessage(null);

    let hasErr = false;

    if (!barangay) {
      setBarangayError(true);
      setBarangayErrorMessage('Enter your barangay code to continue');
      hasErr = true;
    } else {
      setBarangayError(false);
      setBarangayErrorMessage(null);
    }

    if (barangay && !selectedBarangayName) {
      setBarangayError(true);
      setBarangayErrorMessage(barangayLookup.isLoading ? 'Loading your barangay. Please wait.' : 'Unable to load your barangay. Try again.');
      if (barangayLookup.isError) void barangayLookup.refetch();
      hasErr = true;
    }
    if (hasErr) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    const formattedBirthday = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
    Keyboard.dismiss();
    setLoading(true);

    try {
      if (isLoaded) {
        const completed = await completeSignUp(firstName, lastName, formattedBirthday, barangay, selectedBarangayName, password || undefined);
        if (completed) {
          await queryClient.invalidateQueries({ queryKey: ['signup-profile'] });
          setSignupBarangay(null);
          navigateStep('success', 'forward');
        }
      } else {
        router.replace('/(auth)/sign-in');
      }
    } catch (error) {
      if (error instanceof InvalidBarangayCodeError) {
        setSignupBarangay(null);
        router.replace({ pathname: '/(auth)/barangay-code', params: { invalid: '1' } });
      } else if (error instanceof MissingSignupRequirementsError) {
        const fields = [...error.missingFields, ...error.unverifiedFields].map((field) => field.replace(/_/g, ' '));
        setBarangayError(true);
        setBarangayErrorMessage(fields.length ? `Account requires: ${fields.join(', ')}. Contact support to finish signup.` : 'Account setup is incomplete. Contact support to finish signup.');
      } else {
        setGeneralErrorModal(true);
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  const handleGooglePress = async () => {
    setGoogleLoading(true);
    try {
      const result = await signInWithGoogle();
      if (result.isNewUserOrIncomplete) {
        if (result.firstName) setFirstName(result.firstName);
        if (result.lastName) setLastName(result.lastName);
        navigateStep('name', 'forward');
      }
    } catch (err: any) {
      logger.error('Google Sign-Up failed', err);
      const msg = err?.message || '';
      if (!msg.includes('cancel') && !msg.includes('dismiss')) {
        setGeneralErrorModal(true);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  if (step === 'success') {
    const operatorName = firstName.trim() ? `Operator ${firstName.trim()}` : 'Operator';
    return (
      <SuccessScreen
        title={`Welcome, ${operatorName}!`}
        description="You will now be able to use this app to manage your SAGANA AIVSP Machines!"
        buttonText="Take me to the homepage"
        alignText="center"
        mascotWidth={299}
        mascotHeight={299}
        lottieSource={require('@/assets/icons/mascot/onboarding/sagana_hardhat_mascot_blink.lottie')}
        fallbackImageSource={require('@/assets/icons/mascot/sagana_welcome.png')}
        onButtonPress={() => {
          router.replace('/(app)/(tabs)');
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
              paddingTop: isCompact ? 16 : 24,
              paddingBottom: 24,
              paddingHorizontal: 20,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View className="w-full max-w-95 items-center">
              {/* Header Navigation Bar */}
              <View className="w-full h-11 flex-row items-center justify-between relative mb-6">
                <Pressable
                  onPress={handleBack}
                  hitSlop={12}
                  className="w-10 h-10 items-start justify-center"
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                >
                  <ChevronLeft size={24} color="#414141" />
                </Pressable>

                <View className="absolute inset-x-0 items-center justify-center pointer-events-none">
                  <ProgressBar activeStep={SIGN_UP_STEP_INDEX[step]} totalSteps={4} />
                </View>

                <View className="w-10" />
              </View>

              <StepTransition stepKey={step} direction={stepDirection} className="w-full">
              {/* --- SCREEN 1: Create your account (Email) --- */}
              {step === 'email' && (
                <View className="w-full">
                  <View className="w-full mb-6">
                    <Text className="text-xl font-bold text-foreground text-left">
                      Create your account
                    </Text>
                  </View>

                  <View className="w-full gap-y-4">
                    <View className="w-full">
                      <FloatingInputField
                        label="Email address"
                        value={email}
                        onChangeText={(text) => {
                          setEmail(text);
                          if (emailError) setEmailError(false);
                          if (emailErrorMessage) setEmailErrorMessage(null);
                        }}
                        hasError={emailError}
                        keyboardType="email-address"
                        clearable
                        returnKeyType="done"
                        inputRef={emailInputRef}
                        onSubmitEditing={handleNextEmail}
                      />

                      {emailErrorMessage && (
                        <Text className="text-sm font-sans text-destructive mt-1.5 ml-1">
                          {emailErrorMessage}
                        </Text>
                      )}
                    </View>

                    {/* Divider: or continue with */}
                    <View className="w-full flex-row items-center justify-between my-2">
                      <View className="flex-1 h-[1px] bg-border" />
                      <Text className="text-sm font-sans text-muted-foreground px-3">
                        or continue with
                      </Text>
                      <View className="flex-1 h-[1px] bg-border" />
                    </View>

                    {/* Google SSO Button */}
                    <Pressable
                      onPress={handleGooglePress}
                      disabled={loading || googleLoading}
                      className="w-full h-12.5 rounded-full bg-secondary flex-row items-center justify-center gap-2.5 active:opacity-85 disabled:opacity-60"
                      accessibilityRole="button"
                      accessibilityLabel="Sign up with Google"
                    >
                      {googleLoading ? (
                        <ActivityIndicator color="#414141" size="small" />
                      ) : (
                        <>
                          <GoogleIcon size={18} />
                          <Text className="text-base font-bold text-foreground">
                            Google
                          </Text>
                        </>
                      )}
                    </Pressable>

                    {/* Terms & Privacy Agreement Text */}
                    <Text className="text-xs font-sans text-muted-foreground text-left leading-relaxed mt-2">
                      By continuing, you agree with the{' '}
                      <Text
                        onPress={() => handleOpenPolicy('tos')}
                        className="text-primary font-bold"
                      >
                        Terms of Services
                      </Text>{' '}
                      and acknowledge the{' '}
                      <Text
                        onPress={() => handleOpenPolicy('privacy')}
                        className="text-primary font-bold"
                      >
                        Privacy Policy
                      </Text>{' '}
                      of SAGANA
                    </Text>
                  </View>
                </View>
              )}

              {/* --- SCREEN 2: Enter OTP --- */}
              {step === 'otp' && (
                <View className="w-full">
                  <View className="w-full gap-2 mb-6">
                    <Text className="text-xl font-bold text-foreground text-left">
                      Enter one-time code
                    </Text>
                    <Text className="text-sm font-sans text-foreground text-left leading-5">
                      Kindly check your email for an OTP and enter it here.
                    </Text>
                  </View>

                  {/* 6 OTP Boxes */}
                  <View className="w-full mb-2">
                    <OtpInputGroup
                      code={otpCode}
                      onChangeCode={(c) => {
                        setOtpCode(c);
                        if (otpError) setOtpError(false);
                        if (otpErrorMessage) setOtpErrorMessage(null);
                        if (c.trim().length === 6) {
                          Keyboard.dismiss();
                        }
                      }}
                      hasError={otpError}
                    />

                    {otpErrorMessage && (
                      <Text className="text-sm font-sans text-destructive mt-2.5 ml-1 text-left">
                        {otpErrorMessage}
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
                        <Text className="text-[#96958F] font-sans">Didn’t receive any code? </Text>
                        <Text
                          className={cn(
                            'font-semibold',
                            resendCooldown > 0 || resending ? 'text-[#96958F]' : 'text-primary'
                          )}
                        >
                          {resending
                            ? 'Resending...'
                            : resendCooldown > 0
                              ? `Resend after 00:${resendCooldown.toString().padStart(2, '0')}`
                              : 'Resend'}
                        </Text>
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {/* --- SCREEN 3: Enter Password Content --- */}
              {step === 'password' && (
                <View className="w-full">
                  <View className="w-full gap-2.5 mb-8">
                    <Text className="text-xl font-bold text-foreground text-left">
                      Enter new password
                    </Text>
                    <Text className="text-sm font-sans text-foreground text-left leading-5">
                      Enter and confirm the password you wish to use for this account.
                    </Text>
                  </View>

                  <View className="w-full gap-3">
                    <FloatingInputField
                      label="New password"
                      value={password}
                      onChangeText={(text) => {
                        setPassword(text);
                        if (passwordError) setPasswordError(false);
                        if (passwordErrorMessage) setPasswordErrorMessage(null);
                      }}
                      hasError={passwordError}
                      isPassword
                      returnKeyType="next"
                      inputRef={passwordRef}
                      onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                    />

                    <FloatingInputField
                      label="Confirm new password"
                      value={confirmPassword}
                      onChangeText={(text) => {
                        setConfirmPassword(text);
                        if (confirmPasswordError) setConfirmPasswordError(false);
                        if (passwordErrorMessage) setPasswordErrorMessage(null);
                      }}
                      hasError={confirmPasswordError}
                      isPassword
                      returnKeyType="done"
                      inputRef={confirmPasswordRef}
                      onSubmitEditing={handleNextPassword}
                    />

                    {/* Inline Error Message */}
                    {passwordErrorMessage && (
                      <Text className="text-sm font-sans text-destructive mt-1 ml-1 text-left">
                        {passwordErrorMessage}
                      </Text>
                    )}

                    {/* Real-time Checklist Requirements */}
                    <PasswordRequirements
                      password={password}
                      hasAttemptedSubmit={passwordError}
                    />
                  </View>
                </View>
              )}

              {/* --- SCREEN 4: Who are you? (First Name, Last Name & Birthday) --- */}
              {step === 'name' && (
                <View className="w-full">
                  <View className="w-full mb-6">
                    <Text className="text-xl font-bold text-foreground text-left">
                      Who are you?
                    </Text>
                  </View>

                  <View className="w-full gap-y-3">
                    <FloatingInputField
                      label="First Name"
                      value={firstName}
                      onChangeText={(text) => {
                        setFirstName(text);
                        if (nameError) setNameError(false);
                        if (nameErrorMessage) setNameErrorMessage(null);
                      }}
                      clearable
                      editable={!loading}
                      hasError={nameError}
                      autoCapitalize="words"
                      returnKeyType="next"
                      inputRef={firstNameRef}
                      onSubmitEditing={() => {
                        if (!loading) lastNameRef.current?.focus();
                      }}
                    />

                    <FloatingInputField
                      label="Last Name"
                      value={lastName}
                      onChangeText={(text) => {
                        setLastName(text);
                        if (nameError) setNameError(false);
                        if (nameErrorMessage) setNameErrorMessage(null);
                      }}
                      clearable
                      editable={!loading}
                      hasError={nameError}
                      autoCapitalize="words"
                      returnKeyType="next"
                      inputRef={lastNameRef}
                      onSubmitEditing={handleOpenBirthdayPicker}
                    />

                    {nameErrorMessage && (
                      <Text className="text-sm font-sans text-destructive mt-0.5 ml-1 text-left">
                        {nameErrorMessage}
                      </Text>
                    )}

                    <Pressable
                      onPress={handleOpenBirthdayPicker}
                      disabled={loading}
                      className="w-full"
                    >
                      <View pointerEvents="none">
                        <FloatingInputField
                          label="Birthday"
                          placeholder="MM / DD / YYYY"
                          value={birthdayInput}
                          onChangeText={() => {}}
                          hasError={birthdayError}
                          editable={false}
                          trailingIcon={
                            <Calendar
                              size={18}
                              color={birthdayError ? '#E84C4C' : '#96958F'}
                            />
                          }
                        />
                      </View>
                    </Pressable>

                    {birthdayErrorMessage && (
                      <Text className="text-sm font-sans text-destructive mt-0.5 ml-1 text-left">
                        {birthdayErrorMessage}
                      </Text>
                    )}

                    <View className="w-full">
                      <FloatingInputField
                        label="Barangay"
                        value={selectedBarangayName}
                        onChangeText={() => {}}
                        editable={false}
                        hasError={barangayError}
                      />
                      {barangayErrorMessage && (
                        <Text className="text-sm font-sans text-destructive mt-1.5 ml-1 text-left">
                          {barangayErrorMessage}
                        </Text>
                      )}
                    </View>
                  </View>
                </View>
              )}
              </StepTransition>
            </View>

            {/* Bottom Actions Container (Pinned at the bottom) */}
            <View className="w-full max-w-95 pt-6 pb-2">
              {step === 'email' && (
                <Pressable
                  onPress={handleNextEmail}
                  disabled={loading}
                  className="w-full h-12.5 rounded-full bg-primary items-center justify-center active:opacity-90 disabled:opacity-60"
                  accessibilityRole="button"
                >
                  {loading ? (
                    <ActivityIndicator color="#FAF9EE" size="small" />
                  ) : (
                    <Text className="text-base font-bold text-primary-foreground">
                      Next
                    </Text>
                  )}
                </Pressable>
              )}

              {step === 'otp' && (
                <Pressable
                  onPress={handleVerifyOtp}
                  disabled={loading}
                  className="w-full h-12.5 rounded-full bg-primary items-center justify-center active:opacity-90 disabled:opacity-60"
                  accessibilityRole="button"
                >
                  {loading ? (
                    <ActivityIndicator color="#FAF9EE" size="small" />
                  ) : (
                    <Text className="text-base font-bold text-primary-foreground">
                      Next
                    </Text>
                  )}
                </Pressable>
              )}

              {step === 'password' && (
                <Pressable
                  onPress={handleNextPassword}
                  disabled={loading || !password || !confirmPassword}
                  className="w-full h-12.5 rounded-full bg-primary items-center justify-center active:opacity-90 disabled:opacity-60"
                  accessibilityRole="button"
                >
                  <Text className="text-base font-bold text-primary-foreground">
                    Next
                  </Text>
                </Pressable>
              )}

              {step === 'name' && (
                <Pressable
                  onPress={handleNextName}
                  disabled={loading}
                  className="w-full h-12.5 rounded-full bg-primary items-center justify-center active:opacity-90 disabled:opacity-60"
                  accessibilityRole="button"
                >
                  {loading ? (
                    <ActivityIndicator color="#FAF9EE" size="small" />
                  ) : (
                    <Text className="text-base font-bold text-primary-foreground">
                      Finish
                    </Text>
                  )}
                </Pressable>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>

      {/* Terms of Service / Privacy Policy Gorhom Bottom Sheet Modal */}
      <PolicyBottomSheet
        ref={policySheetRef}
        type={policyType}
        onDismiss={handlePolicyDismiss}
      />

      {/* Birthday Picker Gorhom Bottom Sheet Modal */}
      <BirthdayBottomSheet
        ref={birthdaySheetRef}
        value={birthdayInput}
        onConfirm={(formattedDate) => {
          setBirthdayInput(formattedDate);
          setBirthdayError(false);
          setBirthdayErrorMessage(null);
        }}
      />


      <ConfirmModal
        visible={showExitModal}
        title="Return to login?"
        description="You will need to enter your barangay code again."
        cancelText="Cancel"
        confirmText="Go back"
        onCancel={() => setShowExitModal(false)}
        onConfirm={returnToLogin}
      />

      {/* Duplicate Email Modal */}
      <ErrorModal
        visible={emailTakenModal}
        title="The email has been taken"
        description="Choose another email to use for creating your account."
        buttonText="Okay"
        onClose={() => setEmailTakenModal(false)}
      />

      {/* General Error Modal */}
      <ErrorModal
        visible={generalErrorModal}
        title="An error occurred"
        description="Try again later."
        buttonText="Okay"
        onClose={() => setGeneralErrorModal(false)}
      />
    </View>
  );
}
