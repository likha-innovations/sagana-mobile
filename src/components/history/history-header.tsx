import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import type { ReactNode } from "react";
import { View, Pressable, useWindowDimensions } from "react-native";
import { Text } from "@/components/ui/text";
import { ChevronLeft } from "lucide-react-native";
import { type Href } from "expo-router";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { usePressGuard } from "@/hooks/use-press-guard";
import { useDynamicLayout } from "@/hooks/use-layout";

export function HistoryHeader({
  title,
  back = true,
  action,
  onBack,
  fallbackHref,
}: {
  title: string;
  back?: boolean;
  action?: ReactNode;
  onBack?: () => void;
  fallbackHref?: Href;
}) {
  const palette = useThemeColors();
  const { t } = useAppTranslation();
  const router = useSafeRouter();
  const guardPress = usePressGuard();
  const { width, fontScale } = useWindowDimensions();
  const stack = width < 360 || fontScale > 1.2;
  const { screenPaddingTop } = useDynamicLayout();

  const handleBack = guardPress(() => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallbackHref ?? "/(app)/(tabs)/history");
    }
  });

  return (
    <View
      style={{ paddingTop: screenPaddingTop }}
      className="mb-8 flex-row flex-wrap items-center justify-between gap-x-2 px-4"
    >
      <View
        className={
          stack
            ? "w-full flex-row items-center"
            : "flex-1 flex-row items-center"
        }
      >
        {back && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.goBack')}
            onPress={handleBack}
            className="min-h-12 min-w-12 items-start justify-center"
          >
            <ChevronLeft size={24} color={palette.icon} />
          </Pressable>
        )}
        <Text
          accessibilityRole="header"
          className={
            back
              ? "flex-1 text-base font-bold text-foreground"
              : "flex-1 text-3xl font-bold text-foreground"
          }
        >
          {title}
        </Text>
      </View>
      {action}
    </View>
  );
}
