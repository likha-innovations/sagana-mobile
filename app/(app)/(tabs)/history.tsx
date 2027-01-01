import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { createLogger } from "@/lib/logger";
import { useCallback, useEffect, useState } from "react";
import {
  View,
  FlatList,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Text } from "@/components/ui/text";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { Search } from "lucide-react-native";
import { useCompletedBatches } from "@/hooks/use-batches";
import { useDynamicLayout } from "@/hooks/use-layout";
import { usePullToRefresh } from "@/hooks/use-pull-to-refresh";
import { filterCompletedBatches, historyRange } from "@/lib/history";
import type { DateRange } from "@/types/history";
import { Input } from "@/components/ui/input";
import { CompletedBatchCard } from "@/components/dashboard/completed-batch-card";
import { HistoryHeader } from "@/components/history/history-header";
import { HistoryDateFilter } from "@/components/history/history-date-filter";
import { useNetwork } from "@/hooks/use-network";
import { HistoryState } from "@/components/history/history-state";
import { OfflineCompletedBatchCard } from "@/components/ui/offline-card-placeholders";
import { EmptyState } from "@/components/ui/empty-state";

const logger = createLogger("HistoryScreen");

export default function HistoryScreen() {
  const palette = useThemeColors();
  const { t } = useAppTranslation();
  useFocusEffect(
    useCallback(() => {
      logger.screen("History");
    }, []),
  );
  const router = useSafeRouter();
  const { reset } = useLocalSearchParams<{ reset?: string }>();
  const { isOffline } = useNetwork();
  const { refreshControl } = usePullToRefresh();
  const { scrollPaddingBottom } = useDynamicLayout();
  const query = useCompletedBatches();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All time");
  const [range, setRange] = useState<DateRange>();
  useEffect(() => {
    if (reset) {
      setSearch("");
      setFilter("All time");
      setRange(undefined);
    }
  }, [reset]);
  const batches = filterCompletedBatches(
    query.data ?? [],
    search,
    historyRange(filter, range),
  );
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-background"
    >
      <HistoryHeader
        title={t('common.history')}
        back={false}
        action={
          <HistoryDateFilter
            selected={filter}
            range={range}
            options={[
              "All time",
              "This month",
              "Last 6 months",
              "Last 12 months",
            ]}
            onApply={(next, dates) => {
              setFilter(next);
              setRange(dates);
            }}
          />
        }
      />
      {!query.isPending && !query.isError && query.data && query.data.length === 0 ? (
        <View
          className="flex-1 items-center justify-center px-4"
          style={{ paddingBottom: scrollPaddingBottom }}
        >
          <EmptyState message={t('history.youHaveNoFinishedBatchesYet')} />
        </View>
      ) : (
        <FlatList
          refreshControl={refreshControl}
          data={query.isError || query.isPending ? [] : batches}
          keyExtractor={(batch) => batch.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 16,
            paddingBottom: scrollPaddingBottom,
          }}
          ItemSeparatorComponent={() => <View className="h-3" />}
          ListHeaderComponent={
            <View className="gap-8 pb-4">
              <Input
                value={search}
                onChangeText={setSearch}
                accessibilityLabel={t('history.searchBatchId')}
                placeholder={t('history.searchBatchId2')}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                containerClassName="mb-0"
                controlClassName="rounded-2xl border-[1.5px] border-border"
                className="font-sans"
                trailingIcon={<Search size={20} color={palette.muted} />}
              />
              <Text className="text-base font-bold text-foreground">
                {t('history.completedBatches')}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <CompletedBatchCard
              batch={item}
              onPress={() =>
                router.push({
                  pathname: "/(app)/history/[batchId]",
                  params: { batchId: item.id },
                })
              }
            />
          )}
          ListEmptyComponent={
            (isOffline || query.isError) && !query.data ? (
              <OfflineCompletedBatchCard />
            ) : query.isPending ? (
              <HistoryState message={t('history.loadingCompletedBatches')} />
            ) : (
              <View className="py-8">
                <EmptyState
                  message={
                    query.data && query.data.length === 0
                      ? t('history.youHaveNoFinishedBatchesYet')
                      : t('history.noBatchesMatchThisSearchOrDateFilter')
                  }
                />
              </View>
            )
          }
        />
      )}
    </KeyboardAvoidingView>
  );
}
