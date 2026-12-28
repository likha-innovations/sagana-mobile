import { useCallback, useState } from "react";
import {
  View,
  SectionList,
  Pressable,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { toast } from "burnt";
import { Text } from "@/components/ui/text";
import { useFocusEffect } from "expo-router";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { usePressGuard } from "@/hooks/use-press-guard";
import { HistoryHeader } from "@/components/history/history-header";
import { EmptyState } from "@/components/ui/empty-state";
import { NotificationCard } from "@/components/notifications/notification-card";
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  groupNotificationsByDate,
} from "@/hooks/use-notifications";
import { machineKeys, useMachines } from "@/hooks/use-machines";
import { useCompostBatches } from "@/hooks/use-batches";
import { useDynamicLayout } from "@/hooks/use-layout";
import { deviceApi } from "@/api/device.api";
import {
  getCachedAerationConfig,
  setAerationConfig,
  setMoistureConfig,
} from "@/lib/aeration-storage";
import { colors } from "@/constants";
import { createLogger } from "@/lib/logger";
import type { NotificationItem } from "@/types/notification";

const logger = createLogger("NotificationsScreen");

export default function NotificationsScreen() {
  const router = useSafeRouter();
  const queryClient = useQueryClient();
  const guardPress = usePressGuard();
  const { scrollPaddingBottom } = useDynamicLayout();
  const notificationsQuery = useNotifications();
  const { data: machines = [] } = useMachines();
  const { data: batches = [] } = useCompostBatches();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const [turningOffId, setTurningOffId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      logger.screen("Notifications");
      void notificationsQuery.refetch();
    // Stable refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [notificationsQuery.refetch]),
  );

  const activeMachineIds = new Set(
    batches
      .filter((b) => b.status === "active")
      .map((b) => b.machineId),
  );

  const notifications = (notificationsQuery.data ?? []).filter((n) => {
    if (n.type !== "manual_override") return true;
    if (n.metadata?.active !== true) return false;
    return n.machineId ? activeMachineIds.has(n.machineId) : false;
  });
  const sections = groupNotificationsByDate(notifications);
  const hasUnread = notifications.some(
    (n) =>
      !n.isRead &&
      !(n.type === "manual_override" && n.metadata?.active === true),
  );

  const handlePressNotification = (item: NotificationItem) => {
    const isActiveManualOverride =
      item.type === "manual_override" && item.metadata?.active === true;

    if (!item.isRead && !isActiveManualOverride) {
      markRead.mutate(item.id);
    }

    if (item.metadata?.route && typeof item.metadata.route === "string") {
      router.push(item.metadata.route as any);
    } else if (item.batchId) {
      router.push(`/history/${item.batchId}` as any);
    } else if (item.machineId) {
      router.push(`/machines/${item.machineId}` as any);
    }
  };

  const handleToggleManual = useCallback(
    async (item: NotificationItem) => {
      if (turningOffId) return;
      const metaMac =
        typeof item.metadata?.macAddress === "string"
          ? item.metadata.macAddress
          : undefined;
      const machine = machines.find((m) => m.id === item.machineId);
      const macAddress = metaMac ?? machine?.macAddress;
      const kind =
        item.metadata?.kind === "moisture" ? "moisture" : "aeration";

      if (!macAddress) {
        toast({
          title: "Device Unavailable",
          message: "Could not find the machine address. Try updating from machine settings.",
          preset: "error",
        });
        return;
      }

      if (machine?.status === "offline") {
        toast({
          title: "Machine Offline",
          message: "Connect the machine before toggling manual controls.",
          preset: "error",
        });
        return;
      }

      const machineSection = machine?.configuration?.[kind] as
        | { manualOn?: unknown }
        | undefined;
      const currentOn =
        typeof machineSection?.manualOn === "boolean"
          ? machineSection.manualOn
          : item.metadata?.manualOn === true;
      const nextOn = !currentOn;

      if (Platform.OS !== "web") {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }

      setTurningOffId(item.id);
      try {
        await deviceApi.sendCommand(macAddress, {
          action: kind === "moisture" ? "MOISTURE_CONFIG" : "AERATION_CONFIG",
          payload: { mode: "manual", manualOn: nextOn },
        });

        if (item.machineId) {
          if (kind === "moisture") {
            await setMoistureConfig(item.machineId, {
              mode: "manual",
              manualOn: nextOn,
            });
          } else {
            const prev = getCachedAerationConfig(item.machineId);
            await setAerationConfig(item.machineId, {
              ...prev,
              mode: "manual",
              manualOn: nextOn,
            });
          }
        }

        await Promise.all([
          queryClient.invalidateQueries({ queryKey: machineKeys.all }),
          queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        ]);

        const label = kind === "moisture" ? "Sprinkler" : "Aeration";
        toast({
          title: `${label} ${nextOn ? "Turned On" : "Turned Off"}`,
          message: `${machine?.name ?? "Machine"} is still in manual mode.`,
          preset: "done",
        });
      } catch (err) {
        logger.warn("Failed to toggle manual override from notification", {
          err,
          notificationId: item.id,
        });
        toast({
          title: "Update Failed",
          message: "Could not update manual actuator state. Please try again.",
          preset: "error",
        });
      } finally {
        setTurningOffId(null);
      }
    },
    [machines, queryClient, turningOffId],
  );

  const markAllAction =
    hasUnread && notifications.length > 0 ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mark all notifications as read"
        onPress={() => markAllRead.mutate()}
        className="min-h-12 justify-center active:opacity-70"
      >
        <Text className="text-sm font-bold text-brand-500">
          Mark all as read
        </Text>
      </Pressable>
    ) : null;

  return (
    <View className="flex-1 bg-background">
      <HistoryHeader
        title="Notifications"
        back={true}
        fallbackHref="/(app)/(tabs)"
        action={markAllAction}
      />

      {notificationsQuery.isPending && notifications.length === 0 ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.brand[500]} />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 16,
            paddingBottom: scrollPaddingBottom + 24,
          }}
          refreshControl={
            <RefreshControl
              refreshing={notificationsQuery.isRefetching}
              onRefresh={() => void notificationsQuery.refetch()}
              tintColor={colors.brand[500]}
              colors={[colors.brand[500]]}
            />
          }
          ListEmptyComponent={
            <View
              className="flex-1 items-center justify-center px-4"
              style={{ paddingBottom: scrollPaddingBottom }}
            >
              <EmptyState message="You have no notifications yet." />
            </View>
          }
          renderSectionHeader={({ section }) => (
            <Text className="mb-3 mt-4 text-base font-bold text-foreground">
              {section.title}
            </Text>
          )}
          renderItem={({ item }) => (
            <NotificationCard
              notification={item}
              onPress={handlePressNotification}
              onTurnOffManual={guardPress((notif: NotificationItem) =>
                handleToggleManual(notif),
              )}
              turningOff={turningOffId === item.id}
            />
          )}
        />
      )}
    </View>
  );
}
