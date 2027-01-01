import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WifiOff } from 'lucide-react-native';
import { create } from 'zustand';
import { Text } from '@/components/ui/text';

export const useOfflineBannerState = create<{
  visible: boolean;
  setVisible: (visible: boolean) => void;
}>((set) => ({
  visible: false,
  setVisible: (visible) => set({ visible }),
}));

interface OfflineBannerProps {
  onRetry?: () => void;
  retrying?: boolean;
}

export function OfflineBanner({ onRetry, retrying = false }: OfflineBannerProps) {
  const palette = useThemeColors();
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const setVisible = useOfflineBannerState((state) => state.setVisible);

  useEffect(() => {
    setVisible(true);
    return () => setVisible(false);
  }, [setVisible]);

  return (
    <View
      className="bg-info border-b border-info-border flex-row items-center justify-center gap-2"
      style={{
        paddingTop: insets.top + 6,
        paddingBottom: 8,
        paddingHorizontal: 16,
      }}
    >
      <WifiOff size={14} color={palette.strong} />
      <Text className="text-info-foreground text-xs font-medium">
        {t('common.youReNotConnected')}
      </Text>
      {onRetry && (
        <Pressable
          accessibilityRole="button"
          disabled={retrying}
          onPress={onRetry}
          hitSlop={8}
        >
          <Text className="text-brand-accent text-xs font-bold ml-1">
            {retrying ? t('history.retrying') : t('common.retry')}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
