import { useThemeColors } from "@/hooks/use-theme-colors";
import { automationMessage } from '@/i18n/alerts';
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useMemo, useState } from "react";
import { ActivityIndicator, View, SectionList } from "react-native";
import { Text } from "@/components/ui/text";
import { format, parseISO } from "date-fns";
import { Fan, ShowerHead, AlertTriangle, Wind } from "lucide-react-native";
import { useHistory } from "@/hooks/use-history";
import { useDynamicLayout } from "@/hooks/use-layout";
import { historyRange, groupHistoryEvents } from "@/lib/history";
import { formatTimeAgo } from "@/lib/utils";
import type { DateRange, HistoryScope, HistoryEvent } from "@/types/history";
import type { Href } from "expo-router";
import { HistoryHeader } from "@/components/history/history-header";
import { HistoryDateFilter } from "@/components/history/history-date-filter";
import { HistoryState } from "@/components/history/history-state";
import { EmptyState } from "@/components/ui/empty-state";
import { AutomationLogCard } from "@/components/devices/automation-log-card";
import { colors } from "@/constants";

function getLogVisuals(palette: ReturnType<typeof useThemeColors>, type: HistoryEvent["type"], message?: string) {
  const isSprinkler =
    type.startsWith("sprinkler") ||
    type.startsWith("moisture") ||
    (message ? message.toLowerCase().includes("sprinkler") : false);

  if (
    type === "emergency_stop" ||
    type === "e_stop" ||
    type === "estop_activated"
  ) {
    return {
      icon: isSprinkler ? ShowerHead : Fan,
      color: colors.semantic.destructive,
    };
  }
  if (
    type === "sprinkler_on" ||
    type === "moisture_dosing_start" ||
    type === "sprinkler_pulse_on"
  ) {
    return { icon: ShowerHead, color: palette.accent };
  }
  if (
    type === "sprinkler_off" ||
    type === "moisture_recovery_reached" ||
    type === "sprinkler_pulse_rest"
  ) {
    return { icon: ShowerHead, color: palette.muted };
  }
  if (type === "blower_on" || type === "blower_cycle_on") {
    return { icon: Fan, color: palette.accent };
  }
  if (type === "blower_off" || type === "blower_cycle_rest") {
    return { icon: Fan, color: palette.muted };
  }
  return {
    icon: isSprinkler ? ShowerHead : Fan,
    color: palette.icon,
  };
}

export function AutomationHistoryScreen({ scope }: { scope: HistoryScope }) {
  const palette = useThemeColors();
  const { t, label: display, language } = useAppTranslation();
  const { scrollPaddingBottom } = useDynamicLayout();
  const [filter, setFilter] = useState("All time");
  const [range, setRange] = useState<DateRange>();
  const activeRange = useMemo(
    () => historyRange(filter, range),
    [filter, range],
  );
  const query = useHistory(scope, undefined, activeRange);
  const sections = useMemo(
    () => groupHistoryEvents(query.logs, activeRange),
    [query.logs, activeRange],
  );
  return (
    <View className="flex-1 bg-background">
      <HistoryHeader
        title={t('history.automationLogs')}
        fallbackHref={
          (scope.kind === "machine"
            ? `/machines/${scope.machineId}`
            : `/history/${scope.batchId}`) as Href
        }
        action={
          query.exists && (
            <HistoryDateFilter
              selected={filter}
              range={range}
              options={
                scope.kind === "machine"
                  ? ["All time", "Today", "Last 7 days", "Last 31 days"]
                  : ["All time"]
              }
              minDate={query.startDate}
              maxDate={query.endDate}
              onApply={(next, dates) => {
                setFilter(next);
                setRange(dates);
              }}
            />
          )
        }
      />
      {query.isError ? (
        <HistoryState
          message={t('history.couldNotLoadAutomationLogs')}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : query.isPending ? (
        <HistoryState message={t('history.loadingAutomationLogs')} />
      ) : !query.exists ? (
        <HistoryState
          message={
            scope.kind === "batch"
              ? t('history.thisCompletedBatchCouldNotBeFound')
              : t('machines.thisMachineCouldNotBeFound')
          }
        />
      ) : sections.length === 0 ? (
        <View
          className="flex-1 items-center justify-center px-4"
          style={{ paddingBottom: scrollPaddingBottom }}
        >
          <EmptyState
            message={
              query.logs.length === 0
                ? t('history.youHaveNoLogsYet')
                : t('history.noAutomationLogsRecordedForThisPeriod')
            }
          />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: scrollPaddingBottom,
          }}
          renderSectionHeader={({ section }) => (
            <Text className="mb-4 text-base font-bold text-foreground">
              {display(section.title)}
            </Text>
          )}
          renderSectionFooter={() => <View className="h-5" />}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) {
              void query.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            query.isFetchingNextPage ? (
              <View className="py-4 items-center">
                <ActivityIndicator size="small" color={palette.accent} />
              </View>
            ) : null
          }
          renderItem={({ item }) => {
            const visuals = getLogVisuals(palette, item.type, item.message);
            return (
              <AutomationLogCard
                icon={visuals.icon}
                iconColor={visuals.color}
                message={automationMessage(item.type, item.message, language)}
                timeAgo={display(formatTimeAgo(item.createdAt))}
              />
            );
          }}
        />
      )}
    </View>
  );
}
