import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { View, Pressable } from "react-native";
import { Text } from "@/components/ui/text";
import { Box, Calendar, Weight } from "lucide-react-native";
import { differenceInCalendarDays, format } from "date-fns";
import { CompostIcon } from "@/components/icons";
import type { CompletedBatch } from "@/types/batch";
import { usePressGuard } from "@/hooks/use-press-guard";

export function CompletedBatchCard({
  batch,
  onPress,
}: {
  batch: CompletedBatch;
  onPress?: () => void;
}) {
  const palette = useThemeColors();
  const { t, label } = useAppTranslation();
  const guardPress = usePressGuard();
  const Container = onPress ? Pressable : View;
  const days = differenceInCalendarDays(
    new Date(batch.completionDate),
    new Date(batch.startDate),
  );
  return (
    <Container
      onPress={onPress ? guardPress(onPress) : undefined}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={
        onPress ? t("dashboard.viewBatch", { batchId: batch.id }) : undefined
      }
      className="flex-row items-center gap-6 rounded-2xl border border-border bg-card px-6 py-4"
    >
      <CompostIcon size={24} color={palette.accent} />
      <View className="flex-1 gap-2">
        <Text className="text-sm font-bold text-foreground">
          {label(format(new Date(batch.completionDate), "MMMM d, yyyy"))}
        </Text>
        <View className="flex-row flex-wrap gap-x-4 gap-y-2">
          {[
            { Icon: Calendar, text: t("common.duration", { count: days }) },
            { Icon: Weight, text: batch.finalWeight == null ? t("dashboard.weightUnavailable") : `${batch.finalWeight} kg` },
            { Icon: Box, text: batch.machineName },
          ].map(({ Icon, text }) => (
            <View key={text} className="flex-row items-center gap-1.5 max-w-full">
              <Icon size={12} color={palette.icon} />
              <Text
                className="text-xs font-sans text-foreground shrink"
              >
                {text}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </Container>
  );
}
