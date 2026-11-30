import { useState } from 'react';
import { View, Text, Pressable, Platform, Linking, ActivityIndicator, useWindowDimensions, Image } from 'react-native';
import LottieView from 'lottie-react-native';
import { Info, AlertCircle, Bluetooth, QrCode } from 'lucide-react-native';
import * as IntentLauncher from 'expo-intent-launcher';
import { FloatingInput } from '@/components/ui/floating-input';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { WifiQrScannerModal } from '@/components/devices/wifi-qr-scanner-modal';
import { Skeleton } from '@/components/ui/skeleton';
import { Controller, type Control, UseFormSetValue } from 'react-hook-form';
import type { Device } from 'react-native-ble-plx';
import type { MachineRegistrationInput } from '@/types/device';
import type { BleStatus } from '@/hooks/use-bluetooth';
import { useCurrentWifi } from '@/hooks';

export function TurnOnStep() {
  const { width, height } = useWindowDimensions();
  const mascotSize = Math.min(width * 0.75, height * 0.36, 290);

  return (
    <View className="flex-1 justify-between pt-2 pb-6">
      <View>
        <Text className="text-2xl font-bold text-foreground">Turn on your machine</Text>
        <Text className="text-sm text-muted-foreground mt-2 leading-relaxed">
          Once powered on, your{' '}
          <Text className="font-bold text-foreground">SAGANA AIVSP Machine</Text>
          {' '}should blink 3 times in order to proceed.
        </Text>
      </View>

      <View className="flex-1 items-center justify-center my-6">
        <View style={{ width: mascotSize, height: mascotSize }} className="items-center justify-center">
          <LottieView
            source={require('@/assets/icons/mascot/onboarding/sagana_hardhat_mascot_blink.lottie')}
            autoPlay
            loop
            cacheComposition
            renderMode="HARDWARE"
            hardwareAccelerationAndroid
            style={{ width: '100%', height: '100%' }}
          />
        </View>
      </View>
    </View>
  );
}

// Skeleton placeholder rows shown while BLE is scanning with no results yet
function DeviceSkeletons() {
  return (
    <View className="gap-3">
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          className="flex-row items-center px-4 py-4 bg-card border border-border rounded-2xl"
        >
          <Skeleton className="w-5 h-5 rounded-full mr-4" />
          <Skeleton className="h-4 flex-1 rounded" />
        </View>
      ))}
    </View>
  );
}

// Single BLE device row
function DeviceCard({
  device,
  isConnecting,
  hasError,
  onConnect,
}: {
  device: Device;
  isConnecting: boolean;
  hasError: boolean;
  onConnect: () => void;
}) {
  return (
    <Pressable
      onPress={onConnect}
      disabled={isConnecting}
      className="flex-row items-center px-4 py-4 mb-3 bg-card border border-border rounded-2xl active:bg-neutral-100"
    >
      <View className="mr-4">
        <Bluetooth size={20} color={hasError ? '#E84C4C' : '#718619'} />
      </View>
      <Text className="flex-1 text-base font-semibold text-foreground">
        {device.name || 'Unknown Device'}
      </Text>
      {isConnecting && (
        <Text className="text-sm text-muted-foreground">Connecting...</Text>
      )}
      {hasError && !isConnecting && (
        <Text className="text-sm text-destructive">Error, try again!</Text>
      )}
    </Pressable>
  );
}

export function ConnectStep({
  status,
  devices,
  connectedDevice,
  connectingDeviceId,
  errorMessage,
  onConnect,
  onRetry,
}: {
  status: BleStatus;
  devices: Device[];
  connectedDevice: Device | null;
  connectingDeviceId?: string | null;
  errorMessage: string | null;
  onConnect: (d: Device) => void;
  onRetry: () => void;
}) {
  const isBtOffOrDenied =
    !!errorMessage &&
    (errorMessage.includes('Bluetooth is') || errorMessage.includes('permissions'));
  // BT off or permission denied — no device list available
  const isBtError = status === 'error' && devices.length === 0;
  // Connection attempt failed but BT is still on — list remains
  const isConnectError = status === 'error' && devices.length > 0;
  const isScanning = status === 'scanning' || status === 'connecting' || status === 'requesting-permission';

  const handleEnableBluetooth = async () => {
    try {
      if (Platform.OS === 'android') {
        // startActivityAsync awaits the dialog close, so retry immediately after
        await IntentLauncher.startActivityAsync('android.bluetooth.adapter.action.REQUEST_ENABLE');
        onRetry();
      } else {
        await Linking.openURL('App-Prefs:root=Bluetooth');
        // iOS Settings does not return on close, user taps Refresh manually
      }
    } catch {
      // dialog dismissed or settings unavailable
    }
  };

  return (
    <View className="flex-1 mt-4">
      <Text className="text-2xl font-bold text-foreground">Connect to your machine</Text>
      <Text className="text-sm text-muted-foreground mt-2 leading-relaxed">
        Turn on your Bluetooth and pair it with the machine.
      </Text>

      {isBtError && (
        <View className="mt-6">
          <View className="flex-row items-center gap-2 mb-3">
            <AlertCircle size={16} color="#E84C4C" />
            <Text className="text-sm text-destructive flex-1">
              {errorMessage ?? 'Cannot proceed because Bluetooth is turned off.'}
            </Text>
          </View>
          {isBtOffOrDenied && (
            <Pressable onPress={handleEnableBluetooth}>
              <Text className="text-sm font-bold text-primary">Turn on my Bluetooth</Text>
            </Pressable>
          )}
        </View>
      )}

      {(isScanning || isConnectError || status === 'connected') && (
        <View className="mt-6">
          {(status === 'scanning' || status === 'requesting-permission') && (
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-sm text-muted-foreground">
                Finding devices..
              </Text>
            </View>
          )}

          {status === 'connected' && connectedDevice ? (
            <View>
              <Pressable className="flex-row items-center px-4 py-4 mb-3 bg-card border border-primary rounded-2xl">
                <View className="mr-4">
                  <Bluetooth size={20} color="#718619" />
                </View>
                <Text className="flex-1 text-base font-semibold text-foreground">
                  {connectedDevice.name || 'Unknown Device'}
                </Text>
                <Text className="text-sm font-bold text-primary">Connected!</Text>
              </Pressable>
              {devices
                .filter((d) => d.id !== connectedDevice.id)
                .map((d) => (
                  <DeviceCard
                    key={d.id}
                    device={d}
                    isConnecting={false}
                    hasError={false}
                    onConnect={() => onConnect(d)}
                  />
                ))}
            </View>
          ) : isScanning && devices.length === 0 ? (
            // Skeleton rows while scan has not yet returned any devices
            <DeviceSkeletons />
          ) : (
            devices.map((d) => (
              <DeviceCard
                key={d.id}
                device={d}
                isConnecting={status === 'connecting' && connectingDeviceId === d.id}
                // Mark the card whose connection attempt failed
                hasError={isConnectError && connectingDeviceId === d.id}
                onConnect={() => onConnect(d)}
              />
            ))
          )}
        </View>
      )}
    </View>
  );
}

export function WifiCredentialsStep({
  control,
  setValue,
  isConnecting = false,
  errorMessage = null,
  onDismissError,
  onQrAutoSubmit,
}: {
  control: Control<MachineRegistrationInput>;
  setValue: UseFormSetValue<MachineRegistrationInput>;
  isConnecting?: boolean;
  errorMessage?: string | null;
  onDismissError?: () => void;
  onQrAutoSubmit?: () => void;
}) {
  const { fetchWifi, isFetching } = useCurrentWifi();
  const [qrScannerVisible, setQrScannerVisible] = useState(false);
  const showConnectionFailedModal = Boolean(errorMessage && !isConnecting);

  const handleAutoFill = async () => {
    const currentSsid = await fetchWifi();
    if (currentSsid) {
      setValue('ssid', currentSsid, { shouldValidate: true });
    }
  };

  return (
    <View className="flex-1 mt-4">
      <Text className="text-2xl font-bold text-foreground">Enter your Wi-Fi credentials</Text>
      <Text className="text-sm text-muted-foreground mt-2 leading-relaxed mb-6">
        To connect your AIVSP Machine to your network, you must enter your Wi-Fi credentials.
      </Text>

      {isConnecting && (
        <View className="p-4 mb-4 bg-brand-50 border border-brand-200 rounded-2xl flex-row items-center gap-3">
          <ActivityIndicator size="small" color="#718619" />
          <View className="flex-1">
            <Text className="text-sm font-semibold text-foreground">
              Connecting device to WiFi...
            </Text>
            <Text className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              Testing Wi-Fi connection with your machine. This may take 10-20 seconds.
            </Text>
          </View>
        </View>
      )}

      <ConfirmModal
        visible={showConnectionFailedModal}
        singleButton
        title="Connection Failed"
        description={
          errorMessage ||
          'Failed to connect to your Wi-Fi, please check your credentials and try again.'
        }
        confirmText="Okay"
        onCancel={() => onDismissError?.()}
        onConfirm={() => onDismissError?.()}
      />

      <Controller
        control={control}
        name="ssid"
        render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
          <FloatingInput
            label="SSID"
            value={value}
            editable={!isConnecting}
            clearable
            hasError={showConnectionFailedModal}
            onChangeText={(text) => {
              if (showConnectionFailedModal) onDismissError?.();
              onChange(text);
            }}
            onBlur={onBlur}
            error={error?.message}
            containerClassName="mb-3.5"
          />
        )}
      />

      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
          <FloatingInput
            label="Wi-Fi password"
            isPassword
            value={value}
            editable={!isConnecting}
            hasError={showConnectionFailedModal}
            onChangeText={(text) => {
              if (showConnectionFailedModal) onDismissError?.();
              onChange(text);
            }}
            onBlur={onBlur}
            error={error?.message}
            containerClassName="mb-3.5"
          />
        )}
      />

      <Pressable
        onPress={handleAutoFill}
        disabled={isConnecting || isFetching}
        className="self-start mb-4 active:opacity-70 disabled:opacity-40"
      >
        <Text className="text-sm font-bold text-primary">Use my current Wi-Fi name</Text>
      </Pressable>

      <View className="flex-row items-center gap-3 mb-4">
        <View className="flex-1 h-[1px] bg-border" />
        <Text className="text-xs text-muted-foreground">or</Text>
        <View className="flex-1 h-[1px] bg-border" />
      </View>

      <Pressable
        onPress={() => setQrScannerVisible(true)}
        disabled={isConnecting}
        accessibilityRole="button"
        accessibilityLabel="Scan your Wi-Fi's QR Code"
        className="w-full min-h-12 rounded-full border border-primary flex-row items-center justify-center gap-2 mb-5 active:opacity-75 disabled:opacity-40"
      >
        <QrCode size={18} color="#718619" />
        <Text className="text-sm font-bold text-primary">Scan your Wi-Fi&apos;s QR Code</Text>
      </Pressable>

      <WifiQrScannerModal
        visible={qrScannerVisible}
        onClose={() => setQrScannerVisible(false)}
        onScanned={({ ssid: scannedSsid, password: scannedPassword }) => {
          setValue('ssid', scannedSsid, { shouldValidate: true });
          if (scannedPassword) {
            setValue('password', scannedPassword, { shouldValidate: true });
            onQrAutoSubmit?.();
          }
        }}
      />

      <View className="flex-row">
        <Info size={16} color="#AFAEA7" style={{ marginTop: 2, marginRight: 8, flexShrink: 0 }} />
        <Text className="text-xs text-muted-foreground flex-1 leading-relaxed">
          If you ever change your Wi-Fi credentials, you must reconnect this machine through the app.
        </Text>
      </View>
    </View>
  );
}

export function NameMachineStep({ control }: { control: Control<MachineRegistrationInput> }) {
  return (
    <View className="flex-1 mt-4">
      <Text className="text-2xl font-bold text-foreground">Name your machine</Text>
      <Text className="text-sm text-muted-foreground mt-2 leading-relaxed mb-8">
        Give a name to your new SAGANA AIVSP Machine.
      </Text>

      <Controller
        control={control}
        name="machineName"
        render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
          <FloatingInput
            label="Machine name"
            value={value}
            maxLength={30}
            clearable
            autoCapitalize="words"
            onChangeText={onChange}
            onBlur={onBlur}
            error={error?.message}
            containerClassName="mb-3.5"
          />
        )}
      />
    </View>
  );
}

export function SuccessStep() {
  const [lottieError, setLottieError] = useState(false);
  return (
    <View className="flex-1 items-center justify-center">
      <View className="w-66 h-66 items-center justify-center mb-6">
        {!lottieError ? (
          <LottieView
            source={require('@/assets/icons/mascot/onboarding/sagana_celebration.lottie')}
            autoPlay
            loop
            cacheComposition
            renderMode="HARDWARE"
            hardwareAccelerationAndroid
            style={{ width: 264, height: 264 }}
            onAnimationFailure={() => setLottieError(true)}
          />
        ) : (
          <Image
            source={require('@/assets/icons/mascot/sagana_celebrate.png')}
            style={{ width: 264, height: 264 }}
            resizeMode="contain"
            accessibilityLabel="Sagana Mascot"
          />
        )}
      </View>
      <View className="w-full max-w-95 gap-2.5">
        <Text className="text-xl font-bold text-foreground text-left">
          Your machine has been registered!
        </Text>
        <Text className="text-sm font-sans text-foreground text-left leading-5">
          You can now start a compost batch using your newly registered device.
        </Text>
      </View>
    </View>
  );
}
