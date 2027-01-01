import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useCallback } from "react";
import { MachineSkeletons } from "@/components/devices/machine-skeletons";
import {
  MetricSkeletons,
  CompletedBatchSkeletons,
} from "@/components/dashboard/dashboard-skeletons";
import {
  View,
  ScrollView,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { Text } from "@/components/ui/text";
import { useFocusEffect } from "expo-router";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { MapPin, Box } from "lucide-react-native";
import { useAuthContext } from "@/context/auth-context";
import { useProfile, useBarangays, useDynamicLayout, usePullToRefresh } from "@/hooks";
import { useMachines } from "@/hooks/use-machines";
import { useCompostBatches, useDashboardMetrics } from "@/hooks/use-batches";
import { CompostIcon } from "@/components/icons";
import {
  GradientMetricCard,
  QuickActionButton,
  NotificationBell,
} from "@/components/dashboard";
import { CompletedBatchCard } from "@/components/dashboard/completed-batch-card";
import { MachineCard } from "@/components/devices/machine-card";
import { EmptyState } from "@/components/ui/empty-state";
import { useNetwork } from "@/hooks/use-network";
import {
  OfflineCompletedBatchCard,
  OfflineMachineCard,
} from "@/components/ui/offline-card-placeholders";
import { getActiveDashboardMachines } from "@/lib/dashboard";
import { getBarangayName } from "@/lib/utils";
import { createLogger } from "@/lib/logger";

const logger = createLogger("DashboardScreen");

export default function DashboardScreen() {
  const palette = useThemeColors();
  const { t } = useAppTranslation();
  const { screenPaddingTop, scrollPaddingBottom } = useDynamicLayout();
  const { width, fontScale } = useWindowDimensions();
  const stackMetrics = width < 360 || fontScale > 1.2;
  const router = useSafeRouter();
  const { user: authUser } = useAuthContext();
  const { data: profileData } = useProfile();
  const { data: barangays = [] } = useBarangays();
  const machines = useMachines();
  const activeBatches = useCompostBatches();
  const { isOffline } = useNetwork();
  const { refreshControl } = usePullToRefresh();
  const dashboard = useDashboardMetrics();
  useFocusEffect(
    useCallback(() => {
      logger.screen("Dashboard");
      // Refetch machines on focus so database-level removals are visible without restart
      void machines.refetch();
    // machines.refetch is a stable ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [machines.refetch]),
  );
  const user = profileData || authUser;
  const firstName = user?.firstName || user?.fullName?.split(" ")[0] || "Operator";
  const metrics = dashboard.data;
  const dashboardMachines = getActiveDashboardMachines(
    machines.data ?? [],
    activeBatches.data ?? [],
  );

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={{
          paddingTop: screenPaddingTop,
          paddingBottom: scrollPaddingBottom,
        }}
        showsVerticalScrollIndicator={false}
        className="flex-1"
      >
        <View className="gap-8 px-4">
          <View className="flex-row flex-wrap items-center justify-between gap-x-2">
            <View className="flex-1 gap-2 pr-2">
              <Text
                accessibilityRole="header"
                className="text-xl font-bold text-foreground"
              >
                {t("dashboard.greeting", { name: firstName })}
              </Text>
              <View className="flex-row items-center gap-1.5">
                <MapPin size={16} color={palette.icon} />
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  className="flex-1 text-sm font-sans text-foreground"
                >
                  {getBarangayName(user, barangays)}
                </Text>
              </View>
            </View>
            <NotificationBell />
          </View>
          {metrics || isOffline || dashboard.isError ? (
            <View
              className={
                stackMetrics ? "gap-3" : "flex-row items-stretch gap-3"
              }
            >
              <View
                className="gap-3"
                style={stackMetrics ? undefined : { flex: 212 }}
              >
                <GradientMetricCard
                  value={metrics ? (metrics.totalCompost.value ?? t("dashboard.unavailable")) : "--"}
                  unit={metrics && metrics.totalCompost.value != null ? metrics.totalCompost.unit : undefined}
                  label={t('dashboard.totalCompostProduced')}
                />
                <GradientMetricCard
                  value={metrics ? metrics.totalFeedstock.value : "--"}
                  unit={metrics ? metrics.totalFeedstock.unit : undefined}
                  label={t('dashboard.totalFeedstockConverted')}
                />
              </View>
              <View
                className="gap-3"
                style={stackMetrics ? undefined : { flex: 156 }}
              >
                <GradientMetricCard
                  value={metrics ? metrics.completedBatches : "--"}
                  label={t('dashboard.completedBatches')}
                />
                <GradientMetricCard
                  value={metrics ? metrics.ongoingBatches : "--"}
                  label={t('dashboard.ongoingBatches')}
                />
                <GradientMetricCard
                  value={metrics ? metrics.ownedMachines : "--"}
                  label={t('dashboard.ownedMachines')}
                />
              </View>
            </View>
          ) : (
            <MetricSkeletons stacked={stackMetrics} />
          )}
          <View className="gap-4">
            <Text className="shrink text-base font-bold text-foreground">
              {t('dashboard.quickActions')}
            </Text>
            <View className="gap-3">
              <QuickActionButton
                label={t('dashboard.startNewCompostBatch')}
                icon={
                  <CompostIcon
                    size={24}
                    color={palette.icon}
                  />
                }
                onPress={() => router.push("/(app)/batch/new")}
              />
              <QuickActionButton
                label={t('dashboard.addNewSaganaMachine')}
                icon={
                  <Box size={24} color={palette.icon} />
                }
                onPress={() => router.push("/(app)/machine-registration/new")}
              />
            </View>
          </View>
          <View className="gap-4">
            <View className="flex-row flex-wrap items-center justify-between gap-x-2">
              <Text className="shrink text-base font-bold text-foreground">
                {t('history.completedBatches')}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('dashboard.viewAllCompletedBatches')}
                className="min-h-12 min-w-12 items-end justify-center"
                onPress={() =>
                  router.navigate({
                    pathname: "/(app)/(tabs)/history",
                    params: { reset: Date.now().toString() },
                  })
                }
              >
                <Text className="text-sm font-bold text-brand-accent">
                  {t('dashboard.viewAll')}
                </Text>
              </Pressable>
            </View>
            {dashboard.recentCompleted.length ? (
              <View className="gap-3">
                {dashboard.recentCompleted.map((batch) => (
                  <CompletedBatchCard
                    key={batch.id}
                    batch={batch}
                    onPress={() =>
                      router.push({
                        pathname: "/(app)/history/[batchId]",
                        params: { batchId: batch.id },
                      })
                    }
                  />
                ))}
              </View>
            ) : isOffline || dashboard.isError ? (
              <OfflineCompletedBatchCard />
            ) : dashboard.isPending ? (
              <CompletedBatchSkeletons />
            ) : (
              <EmptyState message={t('dashboard.youHaveNoBatchesYet')} />
            )}
          </View>
          <View className="gap-4">
            <View className="flex-row flex-wrap items-center justify-between gap-x-2">
              <Text className="shrink text-base font-bold text-foreground">
                {t('dashboard.yourMachines')}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('dashboard.viewAllMachines')}
                onPress={() => router.navigate("/(app)/(tabs)/machines")}
                className="min-h-12 min-w-12 items-end justify-center"
              >
                <Text className="text-sm font-bold text-brand-accent">
                  {t('dashboard.viewAll')}
                </Text>
              </Pressable>
            </View>
            {dashboardMachines.length ? (
              <View className="gap-3">
                {dashboardMachines.map((machine) => (
                  <MachineCard
                    key={machine.id}
                    machine={machine}
                    activeBatch={
                      activeBatches.data?.find(
                        (batch) =>
                          batch.machineId === machine.id &&
                          batch.status === "active",
                      ) ?? null
                    }
                    onPress={() =>
                      router.push({
                        pathname: "/(app)/machines/[id]",
                        params: { id: machine.id },
                      })
                    }
                    onSensorPress={() =>
                      router.push({
                        pathname: "/(app)/machines/[id]",
                        params: { id: machine.id, section: "sensors" },
                      })
                    }
                  />
                ))}
              </View>
            ) : isOffline || machines.isError || activeBatches.isError ? (
              <OfflineMachineCard stacked={stackMetrics} />
            ) : machines.isPending || activeBatches.isPending ? (
              <MachineSkeletons stacked={stackMetrics} />
            ) : (
              <EmptyState message={t('dashboard.youHaveNoMachinesYet')} />
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
