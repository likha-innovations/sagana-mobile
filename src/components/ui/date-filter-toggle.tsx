import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { View, Pressable } from "react-native";
import { Text } from "@/components/ui/text";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { colors } from "@/constants";

interface DateFilterToggleProps {
  label: string;
  onPrev?: () => void;
  onNext?: () => void;
  previousDisabled?: boolean;
  nextDisabled?: boolean;
  prominent?: boolean;
  onPressLabel?: () => void;
}
export function DateFilterToggle({
  label,
  onPrev,
  onNext,
  previousDisabled = false,
  nextDisabled = false,
  prominent = false,
  onPressLabel,
}: DateFilterToggleProps) {
  const palette = useThemeColors();
  const { t } = useAppTranslation();
  const color = prominent
    ? colors.semantic.primaryForeground
    : palette.icon;
  return (
    <View
      className={
        prominent
          ? "w-full flex-row justify-between items-center rounded-t-card bg-primary px-2 py-1"
          : "flex-row items-center rounded-full border border-border bg-card px-2 py-1 shadow-md"
      }
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.previousPeriod')}
        accessibilityState={{ disabled: previousDisabled }}
        disabled={previousDisabled}
        onPress={onPrev}
        className="min-h-12 min-w-12 items-center justify-center"
      >
        <ChevronLeft
          size={24}
          color={color}
          opacity={previousDisabled ? 0.35 : 1}
        />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.selectedDate', { date: label })}
        disabled={!onPressLabel}
        onPress={onPressLabel}
        className="shrink flex-1 items-center justify-center py-2"
      >
        <Text
          style={{ color }}
          className="text-center text-sm font-sans"
        >
          {label}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.nextPeriod')}
        accessibilityState={{ disabled: nextDisabled }}
        disabled={nextDisabled}
        onPress={onNext}
        className="min-h-12 min-w-12 items-center justify-center"
      >
        <ChevronRight
          size={24}
          color={color}
          opacity={nextDisabled ? 0.35 : 1}
        />
      </Pressable>
    </View>
  );
}
