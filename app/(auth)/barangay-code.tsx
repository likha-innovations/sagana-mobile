import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Text } from "@/components/ui/text";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { useDynamicLayout } from "@/hooks/use-layout";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react-native";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { barangayApi } from "@/api/barangays.api";
import { userApi } from "@/api/user.api";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { useAuthContext } from "@/context/auth-context";
import { ApiError } from "@/types";
import { hasEmoji } from "@/lib/utils";
import type { Barangay } from "@/types/barangay";
import {
  changeBarangayCode,
  isCompleteBarangayCode,
} from "@/lib/barangay-code";

export default function BarangayCodeScreen() {
  const palette = useThemeColors();
  const { t, label: display } = useAppTranslation();
  const router = useSafeRouter();
  const { invalid } = useLocalSearchParams<{ invalid?: string }>();
  const { insets, stackScrollPadding } = useDynamicLayout();
  const { height } = useWindowDimensions();
  const queryClient = useQueryClient();
  const { isSignedIn, user, signOut, setSignupBarangay } = useAuthContext();
  const [code, setCode] = useState("");
  const [error, setError] = useState(
    invalid ? "The code has changed. Enter the current barangay code." : "",
  );
  const [loading, setLoading] = useState(false);
  const [matchedBarangay, setMatchedBarangay] = useState<Barangay | null>(null);
  const [whyOpen, setWhyOpen] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const inputs = useRef<(TextInput | null)[]>([]);
  const selections = useRef<({ start: number; end: number } | undefined)[]>([]);
  const whySheet = useRef<BottomSheetModal>(null);
  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.45}
        pressBehavior="close"
      />
    ),
    [],
  );

  const exit = useCallback(() => setConfirmExit(true), []);

  const returnToLogin = () => {
    setConfirmExit(false);
    setSignupBarangay(null);
    if (isSignedIn) void signOut();
    else router.replace("/(auth)/sign-in");
  };

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (whyOpen) {
            whySheet.current?.dismiss();
            return true;
          }
          exit();
          return true;
        },
      );
      return () => subscription.remove();
    }, [exit, whyOpen]),
  );

  const validateCode = async () => {
    if (!isCompleteBarangayCode(code) || loading) return;
    setLoading(true);
    setError("");
    try {
      const barangay = await barangayApi.validateCode(code);
      Keyboard.dismiss();
      setMatchedBarangay(barangay);
    } catch (error) {
      setError(
        error instanceof ApiError && error.statusCode === 400
          ? "The code is not recognized"
          : error instanceof ApiError && error.statusCode === 429
            ? "Too many attempts. Please wait and try again."
            : "Unable to check the code. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const continueWithBarangay = async () => {
    if (!matchedBarangay || loading) return;
    if (!isSignedIn || !user?.birthday) {
      setMatchedBarangay(null);
      setSignupBarangay({ ...matchedBarangay, code });
      router.replace("/(auth)/sign-up");
      return;
    }
    setLoading(true);
    try {
      await userApi.assignBarangay(code);
      await queryClient.invalidateQueries({ queryKey: ["signup-profile", user.id] });
      setMatchedBarangay(null);
      router.replace("/(app)/(tabs)");
    } catch (error) {
      setMatchedBarangay(null);
      setError(
        error instanceof ApiError && error.statusCode === 400
          ? "The code is not recognized"
          : error instanceof ApiError && error.statusCode === 429
            ? "Too many attempts. Please wait and try again."
            : "Unable to check the code. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const changeCharacter = (text: string, index: number) => {
    if (hasEmoji(text)) return;
    const cleaned = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const nextCode = changeBarangayCode(code, text, index, selections.current[index]);
    setError("");
    setCode(nextCode);
    if (cleaned.length >= 6) inputs.current[5]?.focus();
    else if (cleaned && index < 5) {
      const previous = code[index]?.trim();
      const selection = selections.current[index];
      const replacing = previous && cleaned.length > 1 && !(selection && selection.start !== selection.end) &&
        (cleaned.startsWith(previous) || cleaned.endsWith(previous));
      inputs.current[
        Math.min(index + cleaned.length - (replacing ? 1 : 0), 5)
      ]?.focus();
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top }}
    >
      <View className="flex-1 px-6 pt-5">
        <Pressable
          onPress={exit}
          accessibilityRole="button"
          accessibilityLabel={t('auth.returnToLogin')}
          className="h-12 w-12 justify-center"
        >
          <ChevronLeft size={24} color={palette.icon} />
        </Pressable>
        <Text className="mt-6 text-xl font-bold text-foreground">
          {t('auth.enterYourBarangaySCode')}
        </Text>
        <Text className="mt-2 text-sm font-sans text-muted-foreground">
          {t('auth.askYourBarangayAdministratorForTheCodeTo')}
        </Text>
        <View className="mt-8 flex-row justify-between gap-2">
          {Array.from({ length: 6 }, (_, index) => (
            <View
              key={index}
              className={`flex-1 h-14 rounded-xl border bg-card ${error === "The code is not recognized" ? "border-destructive" : code[index]?.trim() ? "border-foreground/50" : "border-input"}`}
            >
            <TextInput
              ref={(ref) => {
                inputs.current[index] = ref;
              }}
              value={code[index]?.trim() ?? ""}
              onChangeText={(text) => changeCharacter(text, index)}
              onSelectionChange={(event) => { selections.current[index] = event.nativeEvent.selection; }}
              onKeyPress={(event) => {
                if (
                  event.nativeEvent.key === "Backspace" &&
                  !code[index]?.trim() &&
                  index > 0
                ) {
                  setError("");
                  setCode((current) => changeBarangayCode(current, "", index - 1));
                  inputs.current[index - 1]?.focus();
                }
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              style={{ color: "transparent" }}
              caretHidden={Platform.OS !== "android"}
              editable={!loading}
              accessibilityLabel={t('auth.barangayCodeCharacterOf6', { position: index + 1 })}
              className="h-full w-full text-center text-xl font-bold text-foreground"
            />
            <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
              <Text accessible={false} className="text-xl font-bold text-foreground">
                {code[index]?.trim() ?? ""}
              </Text>
            </View>
            </View>
          ))}
        </View>
        {!!error && (
          <Text
            accessibilityRole="alert"
            className="mt-3 text-sm font-sans text-error-text"
          >
            {display(error)}
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            Keyboard.dismiss();
            setWhyOpen(true);
            whySheet.current?.present();
          }}
          className="mt-6 self-start py-2"
        >
          <Text className="text-sm font-bold text-brand-accent">
            {t('auth.whyDoWeDoThis')}
          </Text>
        </Pressable>
        <View className="mt-auto pt-6" style={{ paddingBottom: stackScrollPadding }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: loading || !isCompleteBarangayCode(code), busy: loading }}
            onPress={() => void validateCode()}
            disabled={loading || !isCompleteBarangayCode(code)}
            className="w-full h-12.5 rounded-full bg-primary items-center justify-center active:opacity-90 disabled:opacity-60"
          >
            {loading ? (
              <ActivityIndicator color="#FAF9EE" size="small" />
            ) : (
              <Text className="text-base font-bold text-primary-foreground">
                {error ? t('common.tryAgain') : t('common.next')}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
      <ConfirmModal
        visible={!!matchedBarangay}
        title={t('auth.barangayConfirmed')}
        description={t('auth.youWillBeUnder', { barangay: matchedBarangay?.name ?? "" })}
        cancelText={t('auth.changeCode')}
        confirmText={t('common.continue')}
        pending={loading}
        onCancel={() => {
          setMatchedBarangay(null);
          setCode("");
        }}
        onConfirm={() => void continueWithBarangay()}
      />
      <ConfirmModal
        visible={confirmExit}
        title={t('auth.returnToLogin2')}
        description={t('auth.youWillNeedToEnterYourBarangayCode')}
        cancelText={t('common.cancel')}
        confirmText={t('common.goBack')}
        onCancel={() => setConfirmExit(false)}
        onConfirm={returnToLogin}
      />
      <BottomSheetModal
        ref={whySheet}
        snapPoints={["90%"]}
        maxDynamicContentSize={height * 0.9}
        enablePanDownToClose
        enableOverDrag={false}
        onDismiss={() => setWhyOpen(false)}
        backdropComponent={renderBackdrop}
        backgroundStyle={{
          backgroundColor: palette.sheet,
          borderTopLeftRadius: 32,
          borderTopRightRadius: 32,
        }}
        handleIndicatorStyle={{ backgroundColor: palette.handle, width: 40, height: 4 }}
      >
          <BottomSheetScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 16 }}
          >
            <Text className="mt-2 mb-5 text-xl font-bold text-foreground">{t('auth.whyDoWeDoThis')}</Text>
            <View className="gap-y-4">
              <View>
                <Text className="mb-1 text-sm font-bold text-foreground">{t('auth.verifiedAccess')}</Text>
                <Text className="text-sm font-sans text-muted-foreground leading-5">
                  {t('auth.theOrganizationCodeConfirmsThatYouReA')}
                </Text>
              </View>
              <View>
                <Text className="mb-1 text-sm font-bold text-foreground">{t('auth.properFacilityAssignment')}</Text>
                <Text className="text-sm font-sans text-muted-foreground leading-5">
                  {t('auth.yourOrganizationCodeLinksYourAccountToThe')}
                </Text>
              </View>
              <View>
                <Text className="mb-1 text-sm font-bold text-foreground">{t('auth.adminAccountability')}</Text>
                <Text className="text-sm font-sans text-muted-foreground leading-5">
                  {t('auth.sinceTheCodeIsProvidedByYourBarangay')}
                </Text>
              </View>
            </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => whySheet.current?.dismiss()}
            className="mt-3 h-12 w-full items-center justify-center rounded-full bg-primary"
          >
            <Text className="text-sm font-bold text-primary-foreground">{t('auth.iAgree')}</Text>
          </Pressable>
          </BottomSheetScrollView>
      </BottomSheetModal>
    </KeyboardAvoidingView>
  );
}
