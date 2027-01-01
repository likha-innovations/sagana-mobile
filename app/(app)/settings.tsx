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
import Animated, { useReducedMotion } from "react-native-reanimated";
import { useCSSVariable } from "uniwind";
import { Button } from "@/components/ui/button";
import { SettingsSwitch } from "@/components/ui/settings-switch";
import { Text } from "@/components/ui/text";
import { colors } from "@/constants";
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
  const { mutateAsync, isPending, isError: saveFailed } = useUpdateSettings();
  const dark = data?.theme === "dark";
  const ink = palette.icon;
  const reducedMotion = useReducedMotion();
  const [background, card, border, secondary] = useCSSVariable([
    "--color-background",
    "--color-card",
    "--color-border",
    "--color-secondary",
  ]);
  const fade = {
    transitionProperty: ["backgroundColor", "borderColor"],
    transitionDuration: reducedMotion ? 0 : 180,
    transitionTimingFunction: "ease-out" as const,
  };
  const cardStyle = {
    ...fade,
    backgroundColor: typeof card === "string" ? card : colors.semantic.card,
    borderColor: typeof border === "string" ? border : colors.semantic.border,
  };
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
    <Animated.View
      className="flex-1 px-4"
      style={{
        ...fade,
        backgroundColor:
          typeof background === "string"
            ? background
            : colors.semantic.background,
        paddingTop: screenPaddingTop,
      }}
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
                    <Animated.View
                      key={key}
                      className="rounded-lg border"
                      style={cardStyle}
                    >
                      <SettingsSwitch
                        label={
                          key === "inApp"
                            ? t("settings.inAppNotifications")
                            : t("settings.pushNotifications")
                        }
                        icon={key === "inApp" ? Bell : Smartphone}
                        checked={checked}
                        disabled={isPending}
                        onToggle={() =>
                          mutateAsync({ notifications: { [key]: !checked } })
                        }
                      />
                    </Animated.View>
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
                <Animated.View
                  key={key}
                  style={cardStyle}
                  className={`min-h-15 rounded-lg border px-4.5 ${compact ? "gap-3 py-3" : "flex-row items-center gap-2 py-1"}`}
                >
                  <View
                    className={`flex-row items-center gap-5 ${compact ? "" : "flex-1"}`}
                  >
                    <Icon size={18} color={palette.subtle} />
                    <Text className="shrink font-sans text-sm text-foreground">
                      {title}
                    </Text>
                  </View>
                  <Animated.View
                    style={{
                      ...fade,
                      backgroundColor:
                        typeof secondary === "string"
                          ? secondary
                          : colors.semantic.secondary,
                    }}
                    accessibilityRole="radiogroup"
                    accessibilityLabel={title}
                    className="flex-row rounded-full p-1"
                  >
                    {options.map(([value, label]) => {
                      const selected = data[key] === value;
                      return (
                        <Pressable
                          key={value}
                          accessibilityRole="radio"
                          accessibilityState={{
                            checked: selected,
                            disabled: isPending,
                          }}
                          disabled={isPending || selected}
                          hitSlop={{ top: 6, bottom: 6 }}
                          onPress={guard(() => mutateAsync({ [key]: value }))}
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
                  </Animated.View>
                </Animated.View>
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
    </Animated.View>
  );
}
