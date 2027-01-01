import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { createLogger } from "@/lib/logger";
import { useCallback } from "react";
import {
  View,
  ScrollView,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { Text } from "@/components/ui/text";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { LinearGradient } from "expo-linear-gradient";
import { ChartSpline, ListClock } from "lucide-react-native";
import { useCompletedBatches } from "@/hooks/use-batches";
import { useDynamicLayout } from "@/hooks/use-layout";
import { HistoryHeader } from "@/components/history/history-header";
import { HistoryState } from "@/components/history/history-state";
import { FeedstockGrid } from "@/components/history/feedstock-grid";
import { CompostIcon } from "@/components/icons";
import { colors } from "@/constants";

const logger = createLogger("CompletedBatchScreen");

export default function CompletedBatchScreen() {
  const palette = useThemeColors();
  const { t, label: display } = useAppTranslation();
  const { batchId } = useLocalSearchParams<{ batchId: string }>();
  useFocusEffect(
    useCallback(() => {
      logger.screen("Completed Batch", { batchId });
    }, [batchId]),
  );
  const router = useSafeRouter();
  const query = useCompletedBatches();
  const batch = query.data?.find((item) => item.id === batchId);
  const { scrollPaddingBottom } = useDynamicLayout();
  const { width, fontScale } = useWindowDimensions();
  return (
    <View className="flex-1 bg-background">
      <HistoryHeader
        title={
          batch
            ? display(format(parseISO(batch.completionDate), "MMMM d, yyyy"))
            : t('history.completedBatch')
        }
        fallbackHref="/(app)/(tabs)/history"
      />
      {query.isError ? (
        <HistoryState
          message={t('history.couldNotLoadThisBatch')}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : query.isPending ? (
        <HistoryState message={t('history.loadingBatch')} />
      ) : !batch ? (
        <HistoryState message={t('history.thisCompletedBatchCouldNotBeFound')} />
      ) : (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: scrollPaddingBottom,
          }}
          showsVerticalScrollIndicator={false}
        >
          <View className="gap-8">
            <View className="gap-3">
              <LinearGradient
                colors={palette.actionGradient}
                locations={colors.gradient.actionButton.locations}
                start={colors.gradient.actionButton.start}
                end={colors.gradient.actionButton.end}
                style={{ borderRadius: 14 }}
                className="flex-row items-center gap-4 px-4 py-3.5"
              >
                <CompostIcon
                  size={24}
                  color={colors.semantic.primaryForeground}
                />
                <Text className="text-sm font-bold text-primary-foreground">
                  {t('history.batchCompleted')}
                </Text>
              </LinearGradient>
              <View
                className={
                  width < 360 || fontScale > 1.2 ? "gap-3" : "flex-row gap-3"
                }
              >
                {[
                  {
                    value: t('history.daysElapsed', { days: differenceInCalendarDays(parseISO(batch.completionDate), parseISO(batch.startDate)) }),
                    label: "Composting duration",
                  },
                  {
                    value: batch.finalWeight == null ? t('dashboard.unavailable') : `${batch.finalWeight} kg`,
                    label: "Final batch weight",
                  },
                ].map((item) => (
                  <View
                    key={item.label}
                    className="min-h-24.5 flex-1 items-center justify-center gap-1 rounded-2xl border border-border p-6"
                  >
                    <Text className="text-xl font-bold text-foreground">
                      {item.value}
                    </Text>
                    <Text className="text-center text-xs font-sans text-foreground">
                      {display(item.label)}
                    </Text>
                  </View>
                ))}
              </View>
              <View className="gap-3 rounded-2xl border border-border p-6">
                {[
                  ["Batch ID", batch.id],
                  ["Machine used", batch.machineName],
                  ["Initial feedstock weight", `${batch.totalWeight} kg`],
                  [
                    "Started on",
                    display(format(parseISO(batch.startDate), "MMMM d, yyyy")),
                  ],
                  [
                    "Ended on",
                    display(format(parseISO(batch.completionDate), "MMMM d, yyyy")),
                  ],
                ].map(([label, value]) => (
                  <View
                    key={label}
                    className="flex-row flex-wrap justify-between gap-x-4 gap-y-1"
                  >
                    <Text className="text-sm font-sans text-foreground">
                      {display(label)}
                    </Text>
                    <Text className="shrink text-sm font-bold text-foreground">
                      {value}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
            <View className="gap-3">
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: "/(app)/history/[batchId]/sensors-history",
                    params: { batchId },
                  })
                }
                className="min-h-15 flex-row items-center gap-4 rounded-lg border border-input px-4 py-3"
              >
                <ChartSpline size={20} color={palette.icon} />
                <Text className="flex-1 text-sm font-sans text-foreground">
                  {t('history.viewSensorReadingsHistory')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: "/(app)/history/[batchId]/automation-logs",
                    params: { batchId },
                  })
                }
                className="min-h-15 flex-row items-center gap-4 rounded-lg border border-input px-4 py-3"
              >
                <ListClock size={20} color={palette.icon} />
                <Text className="flex-1 text-sm font-sans text-foreground">
                  {t('history.viewAutomationLogs')}
                </Text>
              </Pressable>
            </View>
            <View className="gap-4">
              <Text className="text-base font-bold text-foreground">
                {t('history.feedstocks')}
              </Text>
              {batch.feedstocks.length ? (
                <FeedstockGrid feedstocks={batch.feedstocks} />
              ) : (
                <Text className="text-sm font-sans text-foreground">
                  {t('history.noFeedstocksRecordedForThisBatch')}
                </Text>
              )}
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}
