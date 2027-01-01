import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from "@/i18n/use-app-translation";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import {
  Bell,
  ChevronLeft,
  Languages,
  Moon,
  Smartphone,
  Sun,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import { useReducedMotion } from "react-native-reanimated";
import { ThemeTransition } from "@/components/ui/theme-transition";
import type { UserSettings } from "@/types/user-settings";
import { Button } from "@/components/ui/button";
import { SettingsSwitch } from "@/components/ui/settings-switch";
import { Text } from "@/components/ui/text";
import { useDynamicLayout } from "@/hooks/use-layout";
import { usePressGuard } from "@/hooks/use-press-guard";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { useUpdateSettings, useUserSettings } from "@/hooks/use-user-settings";

export default function SettingsScreen() {
  const palette = useThemeColors();
  const { t } = useAppTranslation();
  const router = useSafeRouter();
  const guard = usePressGuard(180);
  const { screenPaddingTop, stackScrollPadding } = useDynamicLayout();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.2;
  const { data, isError, isPaused, refetch } = useUserSettings();
  const {
    mutate,
    mutateAsync,
    isPending,
    isError: saveFailed,
  } = useUpdateSettings();
  const dark = data?.theme === "dark";
  const ink = palette.icon;
  const reducedMotion = useReducedMotion();
  const [target, setTarget] = useState<UserSettings["theme"] | null>(null);
  const busy = isPending || target !== null;
  const finishTransition = useCallback(() => setTarget(null), []);
  const applyTheme = useCallback(
    (theme: UserSettings["theme"]) => {
      mutate(
        { theme },
        {
          onError: finishTransition,
          onSuccess: (saved) => {
            if (saved.theme !== theme) finishTransition();
          },
        },
      );
    },
    [mutate, finishTransition],
  );

  const choices = [
    {
      key: "theme",
      title: t("settings.appearance"),
      Icon: dark ? Moon : Sun,
      options: [
        ["light", t("settings.light")],
        ["dark", t("settings.dark")],
      ],
    },
    {
      key: "language",
      title: t("settings.language"),
      Icon: Languages,
      options: [
        ["en", "English"],
        ["tl", "Tagalog"],
      ],
    },
  ] as const;

  return (
    <View
      className="flex-1 bg-background px-4"
      style={{ paddingTop: screenPaddingTop }}
    >
      <View className="mb-5 flex-row items-center">
        <Pressable
          accessibilityLabel={t("common.back")}
          accessibilityRole="button"
          className="-ml-3 h-12 w-12 items-center justify-center"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/profile")
          }
        >
          <ChevronLeft size={24} color={ink} />
        </Pressable>
        <Text
          accessibilityRole="header"
          className="text-base font-bold text-foreground"
        >
          {t("settings.settings")}
        </Text>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: stackScrollPadding }}
      >
        {!data ? (
          isError || isPaused ? (
            <View className="gap-3">
              <Text
                accessibilityRole="alert"
                className="text-sm text-foreground"
              >
                {t("settings.couldnTLoadSettings")}
              </Text>
              <Button
                variant="outline"
                title={t("common.tryAgain")}
                onPress={() => void refetch()}
              />
            </View>
          ) : (
            <Text className="text-sm text-foreground">
              {t("settings.loadingSettings")}
            </Text>
          )
        ) : (
          <View className="gap-8">
            {data.notifications && (
              <View className="gap-3">
                <Text
                  accessibilityRole="header"
                  className="text-base font-bold text-foreground"
                >
                  {t("dashboard.notifications")}
                </Text>
                {(["inApp", "push"] as const).map((key) => {
                  const checked = data.notifications?.[key] ?? false;
                  return (
                    <View
                      key={key}
                      className="rounded-lg border border-border bg-card"
                    >
                      <SettingsSwitch
                        label={
                          key === "inApp"
                            ? t("settings.inAppNotifications")
                            : t("settings.pushNotifications")
                        }
                        icon={key === "inApp" ? Bell : Smartphone}
                        checked={checked}
                        disabled={busy}
                        onToggle={() =>
                          mutateAsync({ notifications: { [key]: !checked } })
                        }
                      />
                    </View>
                  );
                })}
                <Text className="text-xs font-sans text-foreground/75">
                  {t("settings.yourPushPreferenceWillApplyWhenPushAlerts")}
                </Text>
              </View>
            )}
            <View className="gap-3">
              <Text
                accessibilityRole="header"
                className="text-base font-bold text-foreground"
              >
                {t("settings.preferences")}
              </Text>
              {choices.map(({ key, title, Icon, options }) => (
                <View
                  key={key}
                  className={`min-h-15 rounded-lg border border-border bg-card px-4.5 ${compact ? "gap-3 py-3" : "flex-row items-center gap-2 py-1"}`}
                >
                  <View
                    className={`flex-row items-center gap-5 ${compact ? "" : "flex-1"}`}
                  >
                    <Icon size={18} color={palette.subtle} />
                    <Text className="shrink font-sans text-sm text-foreground">
                      {title}
                    </Text>
                  </View>
                  <View
                    accessibilityRole="radiogroup"
                    accessibilityLabel={title}
                    className="flex-row rounded-full bg-secondary p-1"
                  >
                    {options.map(([value, label]) => {
                      const selected = data[key] === value;
                      return (
                        <Pressable
                          key={value}
                          accessibilityRole="radio"
                          accessibilityState={{
                            checked: selected,
                            disabled: busy,
                          }}
                          disabled={busy || selected}
                          hitSlop={{ top: 6, bottom: 6 }}
                          onPress={guard(() => {
                            if (value === "light" || value === "dark") {
                              if (reducedMotion) applyTheme(value);
                              else setTarget(value);
                              return;
                            }
                            return mutateAsync({ language: value });
                          })}
                          className={`min-h-9 min-w-16 items-center justify-center rounded-full px-2 ${compact ? "flex-1" : ""} ${selected ? "bg-brand-700" : ""}`}
                        >
                          <Text
                            className={`text-xs ${selected ? "font-bold text-primary-foreground" : "font-medium text-foreground"}`}
                          >
                            {label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
            {saveFailed && (
              <Text
                accessibilityRole="alert"
                className="text-sm text-foreground"
              >
                {t("settings.couldnTSaveYourChangePleaseTryAgain")}
              </Text>
            )}
          </View>
        )}
      </ScrollView>
      {target && (
        <ThemeTransition
          target={target}
          applied={palette.scheme === target}
          onCovered={applyTheme}
          onFinish={finishTransition}
        />
      )}
    </View>
  );
}
