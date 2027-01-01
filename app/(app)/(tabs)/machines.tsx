import { useAppTranslation } from '@/i18n/use-app-translation';
import { useCallback } from "react";
import {
  View,
  ScrollView,
  useWindowDimensions,
  Pressable,
} from "react-native";
import { Text } from "@/components/ui/text";
import { useFocusEffect } from "expo-router";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { Box } from "lucide-react-native";
import { colors } from "@/constants";
import { useDynamicLayout, usePullToRefresh } from "@/hooks";
import { useMachines } from "@/hooks/use-machines";
import { useCompostBatches } from "@/hooks/use-batches";
import { MachineCard } from "@/components/devices/machine-card";
import { MachineSkeletons } from "@/components/devices/machine-skeletons";
import { QuickActionButton } from "@/components/dashboard";
import { EmptyState } from "@/components/ui/empty-state";
import { useNetwork } from "@/hooks/use-network";
import { OfflineMachineCard } from "@/components/ui/offline-card-placeholders";
import { createLogger } from "@/lib/logger";

const logger = createLogger("MachinesScreen");
export default function MachinesListScreen() {
  const { t } = useAppTranslation();
  const { screenPaddingTop, scrollPaddingBottom } = useDynamicLayout();
  const { width, fontScale } = useWindowDimensions();
  const router = useSafeRouter();
  const machines = useMachines();
  const batches = useCompostBatches();
  useFocusEffect(
    useCallback(() => {
      logger.screen("Machines");
      // Refetch on every focus so DB-level changes are caught when returning to this tab
      void machines.refetch();
      void batches.refetch();
    // machines.refetch and batches.refetch are stable refs - no infinite loop risk
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [machines.refetch, batches.refetch]),
  );
  const { isOffline } = useNetwork();
  const { refreshControl } = usePullToRefresh();
  const hasData = Boolean(machines.data && batches.data);
  const unavailable = isOffline || machines.isError || batches.isError;
  const stackSensors = width < 360 || fontScale > 1.2;
  return (
    <View className="flex-1 bg-background">
      <ScrollView
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 16,
          paddingTop: screenPaddingTop,
          paddingBottom: scrollPaddingBottom,
        }}
      >
        <Text className="text-3xl font-bold text-foreground mb-8">{t('common.machines')}</Text>
        {!hasData ? (
          unavailable ? (
            <OfflineMachineCard stacked={stackSensors} />
          ) : (
            <MachineSkeletons stacked={stackSensors} />
          )
        ) : (
          machines.data &&
          batches.data &&
          (machines.data.length === 0 ? (
            <View className="flex-1 items-center justify-center">
              <EmptyState
                message={t('dashboard.youHaveNoMachinesYet')}
                action={
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push("/(app)/machine-registration/new")}
                    className="h-11 px-6 rounded-full border border-primary items-center justify-center active:opacity-85"
                  >
                    <Text className="font-bold text-sm text-primary">
                      {t('machines.addANewMachine')}
                    </Text>
                  </Pressable>
                }
              />
            </View>
          ) : (
            <View className="gap-3">
              {[...machines.data]
                .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
                .map((machine) => (
                <MachineCard
                  key={machine.id}
                  machine={machine}
                  activeBatch={
                    batches.data?.find(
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
          ))
        )}
      </ScrollView>
    </View>
  );
}
