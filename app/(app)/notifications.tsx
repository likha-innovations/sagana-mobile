import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useCallback } from "react";
import {
  View,
  SectionList,
  Pressable,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Text } from "@/components/ui/text";
import { useFocusEffect } from "expo-router";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { HistoryHeader } from "@/components/history/history-header";
import { EmptyState } from "@/components/ui/empty-state";
import { NotificationCard } from "@/components/notifications/notification-card";
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  groupNotificationsByDate,
} from "@/hooks/use-notifications";
import { useDynamicLayout } from "@/hooks/use-layout";
import { createLogger } from "@/lib/logger";
import type { NotificationItem } from "@/types/notification";

const logger = createLogger("NotificationsScreen");

export default function NotificationsScreen() {
  const palette = useThemeColors();
  const { t, label: display } = useAppTranslation();
  const router = useSafeRouter();
  const { scrollPaddingBottom } = useDynamicLayout();
  const notificationsQuery = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  useFocusEffect(
    useCallback(() => {
      logger.screen("Notifications");
      void notificationsQuery.refetch();
    // Stable refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [notificationsQuery.refetch]),
  );

  const notifications = notificationsQuery.data ?? [];
  const sections = groupNotificationsByDate(notifications);
  const hasUnread = notifications.some((n) => !n.isRead);

  const handlePressNotification = (item: NotificationItem) => {
    if (!item.isRead) {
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

  const markAllAction =
    hasUnread && notifications.length > 0 ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('dashboard.markAllNotificationsAsRead')}
        onPress={() => markAllRead.mutate()}
        className="min-h-12 justify-center active:opacity-70"
      >
        <Text className="text-sm font-bold text-brand-accent">
          {t('dashboard.markAllAsRead')}
        </Text>
      </Pressable>
    ) : null;

  return (
    <View className="flex-1 bg-background">
      <HistoryHeader
        title={t('dashboard.notifications')}
        back={true}
        fallbackHref="/(app)/(tabs)"
        action={markAllAction}
      />

      {notificationsQuery.isPending && notifications.length === 0 ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={palette.accent} />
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
              tintColor={palette.accent}
              progressBackgroundColor={palette.scheme === "dark" ? palette.sheet : undefined}
              colors={[palette.accent]}
            />
          }
          ListEmptyComponent={
            <View
              className="flex-1 items-center justify-center px-4"
              style={{ paddingBottom: scrollPaddingBottom }}
            >
              <EmptyState message={t('dashboard.youHaveNoNotificationsYet')} />
            </View>
          }
          renderSectionHeader={({ section }) => (
            <Text className="mb-3 mt-4 text-base font-bold text-foreground">
              {display(section.title)}
            </Text>
          )}
          renderItem={({ item }) => (
            <NotificationCard
              notification={item}
              onPress={handlePressNotification}
            />
          )}
        />
      )}
    </View>
  );
}
