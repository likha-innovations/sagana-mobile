import { useAppTranslation } from '@/i18n/use-app-translation';
import type { ReactNode } from "react";
import { View, Image } from "react-native";
import { Text } from "@/components/ui/text";
import { cn } from "@/lib/utils";

export function EmptyState({
  message,
  action,
  className = "",
}: {
  message: string;
  action?: ReactNode;
  className?: string;
}) {
  const { t } = useAppTranslation();
  return (
    <View className={cn("items-center justify-center gap-4 py-4 self-center", className)}>
      <Image
        source={require("../../../assets/icons/mascot/sagana-mascot-sleeping.png")}
        style={{ width: 108, height: 108 }}
        resizeMode="contain"
        accessibilityLabel={t('common.saganaSleepingMascot')}
      />
      <Text className="text-center font-sans text-sm text-muted-foreground">
        {message}
      </Text>
      {action ? (
        <View className="items-center justify-center">
          {action}
        </View>
      ) : null}
    </View>
  );
}
