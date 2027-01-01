import { useAppTranslation } from '@/i18n/use-app-translation';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WifiOff } from 'lucide-react-native';
import { create } from 'zustand';
import { Text } from '@/components/ui/text';
import { colors } from '@/constants';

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
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const setVisible = useOfflineBannerState((state) => state.setVisible);

  useEffect(() => {
    setVisible(true);
    return () => setVisible(false);
  }, [setVisible]);

  return (
    <View
      className="bg-brand-50 border-b border-brand-200 flex-row items-center justify-center gap-2"
      style={{
        paddingTop: insets.top + 6,
        paddingBottom: 8,
        paddingHorizontal: 16,
      }}
    >
      <WifiOff size={14} color={colors.brand[700]} />
      <Text className="text-brand-900 text-xs font-medium">
        {t('common.youReNotConnected')}
      </Text>
      {onRetry && (
        <Pressable
          accessibilityRole="button"
          disabled={retrying}
          onPress={onRetry}
          hitSlop={8}
        >
          <Text className="text-primary text-xs font-bold ml-1">
            {retrying ? t('history.retrying') : t('common.retry')}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
