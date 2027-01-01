import { useAppTranslation } from '@/i18n/use-app-translation';
import { View, Pressable } from "react-native";
import { Text } from "@/components/ui/text";
import { CircleAlert } from "lucide-react-native";
import { colors } from "@/constants";

export function HistoryState({
  message,
  onRetry,
  retrying = false,
}: {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const { t } = useAppTranslation();
  return (
    <View
      className={
        onRetry
          ? "gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-5 py-5"
          : "gap-2 px-4 py-6"
      }
    >
      <View className="flex-row items-start gap-3">
        {onRetry && <CircleAlert size={20} color={colors.brand[700]} />}
        <View className="flex-1 gap-1">
          <Text
            accessibilityLiveRegion="polite"
            className="text-sm font-bold text-foreground"
          >
            {message}
          </Text>
          {onRetry && (
            <Text className="text-sm font-sans text-foreground">
              {t('history.checkYourConnectionAndTryAgain')}
            </Text>
          )}
        </View>
      </View>
      {onRetry && (
        <Pressable
          accessibilityRole="button"
          disabled={retrying}
          accessibilityState={{ disabled: retrying }}
          onPress={onRetry}
          className="min-h-12 self-start justify-center rounded-lg bg-brand-700 px-5"
        >
          <Text className="text-sm font-bold text-primary-foreground">
            {retrying ? t('history.retrying') : t('common.retry')}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
