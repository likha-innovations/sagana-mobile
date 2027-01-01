import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

export interface WifiConnectingModalProps {
  visible: boolean;
  isConnecting: boolean;
  errorMessage?: string | null;
  onDismissError: () => void;
}

export function WifiConnectingModal({
  visible,
  isConnecting,
  errorMessage,
  onDismissError,
}: WifiConnectingModalProps) {
  const palette = useThemeColors();
  const { t } = useAppTranslation();
  const showError = !isConnecting && Boolean(errorMessage);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isConnecting) onDismissError();
      }}
    >
      <Pressable
        onPress={() => {
          if (!isConnecting) onDismissError();
        }}
        className="flex-1 bg-black/45 justify-center items-center px-6"
      >
        <BlurView
          intensity={18}
          tint="dark"
          experimentalBlurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="w-full max-w-89 bg-card rounded-2xl p-6 items-center shadow-2xl border border-border/40"
        >
          {isConnecting ? (
            <View className="items-center py-2">
              <ActivityIndicator size="large" color={palette.accent} className="mb-4" />
              <Text className="text-base font-bold text-foreground text-center">
                {t('registration.connectingDeviceToWifi')}
              </Text>
              <Text className="text-sm font-sans text-muted-foreground text-center mt-1.5 leading-relaxed">
                {t('registration.testingWiFiConnectionWithYourMachineThis')}
              </Text>
            </View>
          ) : showError ? (
            <>
              <Text className="text-base font-bold text-foreground text-center">
                {t('registration.connectionFailed')}
              </Text>
              <Text className="text-sm font-sans text-foreground text-center mt-1.5 mb-6 leading-relaxed">
                {errorMessage ||
                  'Failed to connect to your Wi-Fi, please check your credentials and try again.'}
              </Text>
              <View className="flex-row items-center w-full">
                <Button
                  variant="secondary"
                  onPress={onDismissError}
                  accessibilityRole="button"
                  className="flex-1 w-auto h-auto min-h-12"
                  textClassName="text-sm font-bold"
                >
                  {t('common.okay')}
                </Button>
              </View>
            </>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
