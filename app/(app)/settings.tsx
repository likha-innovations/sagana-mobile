import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import {
  Bell,
  ChevronLeft,
  Languages,
  Moon,
  Smartphone,
  Sun,
} from "lucide-react-native";
import { Button } from "@/components/ui/button";
import { SettingsSwitch } from "@/components/ui/settings-switch";
import { Text } from "@/components/ui/text";
import { colors } from "@/constants";
import { useDynamicLayout } from "@/hooks/use-layout";
import { usePressGuard } from "@/hooks/use-press-guard";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { useUpdateSettings, useUserSettings } from "@/hooks/use-user-settings";

export default function SettingsScreen() {
  const router = useSafeRouter();
  const guard = usePressGuard(180);
  const { screenPaddingTop, stackScrollPadding } = useDynamicLayout();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.2;
  const { data, isError, isPaused, refetch } = useUserSettings();
  const { mutateAsync, isPending, isError: saveFailed } = useUpdateSettings();
  const tl = data?.language === "tl";
  const dark = data?.theme === "dark";
  const ink = dark ? colors.neutral[50] : colors.neutral[500];
  const choices = [
    {
      key: "theme",
      title: tl ? "Hitsura" : "Appearance",
      Icon: dark ? Moon : Sun,
      options: [
        ["light", tl ? "Maliwanag" : "Light"],
        ["dark", tl ? "Madilim" : "Dark"],
      ],
    },
    {
      key: "language",
      title: tl ? "Wika" : "Language",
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
          accessibilityLabel={tl ? "Bumalik" : "Back"}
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
          {tl ? "Mga setting" : "Settings"}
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
                Couldn’t load settings.
              </Text>
              <Button
                variant="outline"
                title="Try again"
                onPress={() => void refetch()}
              />
            </View>
          ) : (
            <Text className="text-sm text-foreground">Loading settings…</Text>
          )
        ) : (
          <View className="gap-8">
            {data.notifications && (
              <View className="gap-3">
                <Text
                  accessibilityRole="header"
                  className="text-base font-bold text-foreground"
                >
                  {tl ? "Mga abiso" : "Notifications"}
                </Text>
                {(["inApp", "push"] as const).map((key) => {
                  const checked = data.notifications?.[key] ?? false;
                  return (
                    <SettingsSwitch
                      key={key}
                      label={
                        key === "inApp"
                          ? tl
                            ? "Mga abiso sa app"
                            : "In-app notifications"
                          : tl
                            ? "Mga push notification"
                            : "Push notifications"
                      }
                      icon={key === "inApp" ? Bell : Smartphone}
                      checked={checked}
                      disabled={isPending}
                      onToggle={() =>
                        mutateAsync({ notifications: { [key]: !checked } })
                      }
                    />
                  );
                })}
                <Text className="text-xs font-sans text-foreground/75">
                  {tl
                    ? "Mase-save ang pinili mo para sa mga push notification kapag available na ang mga ito."
                    : "Your push preference will apply when push alerts are available."}
                </Text>
              </View>
            )}
            <View className="gap-3">
              <Text
                accessibilityRole="header"
                className="text-base font-bold text-foreground"
              >
                {tl ? "Mga kagustuhan" : "Preferences"}
              </Text>
              {choices.map(({ key, title, Icon, options }) => (
                <View
                  key={key}
                  className={`min-h-15 rounded-lg border border-border bg-card px-4.5 ${compact ? "gap-3 py-3" : "flex-row items-center gap-2 py-1"}`}
                >
                  <View
                    className={`flex-row items-center gap-5 ${compact ? "" : "flex-1"}`}
                  >
                    <Icon size={18} color={colors.neutral[300]} />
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
                  </View>
                </View>
              ))}
            </View>
            {saveFailed && (
              <Text
                accessibilityRole="alert"
                className="text-sm text-foreground"
              >
                {tl
                  ? "Hindi na-save ang pagbabago. Subukan ulit."
                  : "Couldn’t save your change. Please try again."}
              </Text>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
