import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { localizedNotification } from '@/i18n/alerts';
import { View, Pressable } from "react-native";
import { Text } from "@/components/ui/text";
import {
  AlertTriangle,
  Power,
  Thermometer,
  Timer,
  Bell,
} from "lucide-react-native";
import { colors } from "@/constants";
import { formatTimeAgo } from "@/lib/utils";
import type { NotificationItem } from "@/types/notification";

interface NotificationCardProps {
  notification: NotificationItem;
  onPress?: (notification: NotificationItem) => void;
}

function getNotificationVisuals(
  palette: ReturnType<typeof useThemeColors>,
  type: NotificationItem["type"],
  severity: NotificationItem["severity"],
) {
  if (severity === "critical") {
    return {
      Icon: AlertTriangle,
      color: colors.red[500],
      bgColor: palette.warning,
    };
  }

  switch (type) {
    case "batch":
      return {
        Icon: Timer,
        color: palette.accent,
        bgColor: palette.info,
      };
    case "sensor":
      return {
        Icon: Thermometer,
        color: colors.sensors.temperature,
        bgColor: palette.sensor,
      };
    case "machine":
    case "automation":
      return {
        Icon: Power,
        color: palette.accent,
        bgColor: palette.info,
      };
    case "system":
    default:
      return {
        Icon: Bell,
        color: palette.icon,
        bgColor: palette.neutral,
      };
  }
}

export function NotificationCard({
  notification,
  onPress,
}: NotificationCardProps) {
  const palette = useThemeColors();
  const { language, label } = useAppTranslation();
  const copy = localizedNotification(notification, language);
  const visuals = getNotificationVisuals(
    palette,
    notification.type,
    notification.severity,
  );
  const Icon = visuals.Icon;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${copy.title}: ${copy.message}`}
      onPress={() => onPress?.(notification)}
      className="bg-card rounded-2xl border border-border/40 p-4 px-4 flex-row items-center gap-4 mb-3 active:opacity-75"
    >
      <View
        className="w-10 h-10 rounded-full items-center justify-center"
        style={{ backgroundColor: visuals.bgColor }}
      >
        <Icon size={20} color={visuals.color} strokeWidth={2} />
      </View>
      <View className="flex-1 gap-1">
        <Text className="text-sm font-medium text-foreground leading-5">
          {copy.message}
        </Text>
        <Text className="text-xs text-muted-foreground font-sans">
          {label(formatTimeAgo(notification.createdAt))}
        </Text>
      </View>
      {!notification.isRead && (
        <View className="w-2.5 h-2.5 rounded-full bg-brand-accent self-center" />
      )}
    </Pressable>
  );
}
