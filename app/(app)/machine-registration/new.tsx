import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useEffect, useState } from 'react';
import {
  View,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  Linking,
  TouchableWithoutFeedback,
  BackHandler
} from 'react-native';
import { useSafeRouter } from '@/hooks/use-safe-router';
import * as IntentLauncher from 'expo-intent-launcher';
import { State } from 'react-native-ble-plx';
import { ChevronLeft, Info } from 'lucide-react-native';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'burnt';
import * as Haptics from 'expo-haptics';
import { useDynamicLayout, useRegisterMachine, useUpdateMachineName } from '@/hooks';
import { createLogger } from '@/lib/logger';
import { useAuthContext } from '@/context/auth-context';
import { Button } from '@/components/ui/button';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { ProgressBar } from '@/components/ui/progress-bar';
import { StepTransition, type StepDirection } from '@/components/ui/step-transition';
import { SuccessScreen } from '@/components/ui/success-screen';
import { Text } from '@/components/ui/text';
import { bleManager } from '@/lib/bluetooth';
import { ApiError, machineRegistrationSchema, type MachineRegistrationInput } from '@/types';
import { useBluetooth } from '@/hooks/use-bluetooth';
import {
  TurnOnStep,
  ConnectStep,
  WifiCredentialsStep,
  NameMachineStep,
} from '@/components/devices/registration-steps';

const logger = createLogger('AddMachineScreen');

export default function AddMachineScreen() {
  const palette = useThemeColors();
  const { t, label: display } = useAppTranslation();
  const router = useSafeRouter();
  const { user } = useAuthContext();
  const { insets, stackScrollPadding } = useDynamicLayout();
  const [step, setStep] = useState(1);
  const [stepDirection, setStepDirection] = useState<StepDirection>('forward');

  const navigateStep = (next: number, direction: StepDirection) => {
    setStepDirection(direction);
    setStep(next);
  };
  const [isWriting, setIsWriting] = useState(false);
  const [confirmedMac, setConfirmedMac] = useState<string | null>(null);
  const [registeredMachineId, setRegisteredMachineId] = useState<string | null>(null);
  const [isBluetoothOn, setIsBluetoothOn] = useState(false);
  const registerMachineMutation = useRegisterMachine();
  const updateMachineNameMutation = useUpdateMachineName();

  const {
    status,
    devices,
    connectedDevice,
    connectingDeviceId,
    failedDeviceId,
    connectionLost,
    hardwareMac,
    errorMessage,
    provisioningStatus,
    provisioningError,
    startScan,
    connectToDevice,
    provisionWifi,
    writeMachineName,
    clearProvisioningError,
    clearConnectionLost,
    reset
  } = useBluetooth();

  const isConnectingWifi = isWriting || provisioningStatus === 'testing-wifi';

  const { control, trigger, getValues, setValue } = useForm<MachineRegistrationInput>({
    resolver: zodResolver(machineRegistrationSchema),
    defaultValues: { ssid: '', password: '', machineName: '' },
    mode: 'onChange'
  });

  // Return to Connect step if BLE drops or Bluetooth is turned off while on Wi-Fi step
  useEffect(() => {
    if (step === 4 && status !== 'connected') {
      setIsWriting(false);
      clearProvisioningError();
      if (connectionLost) return;
      toast({
        title: t('registration.bluetoothDisconnected'),
        message: errorMessage ?? t('registration.pleaseReconnectToYourMachineViaBluetooth'),
        preset: 'error',
      });
      setStep(2);
    }
  }, [step, status, errorMessage, clearProvisioningError, connectionLost]);

  const handleConnectionLostConfirm = () => {
    clearConnectionLost();
    setIsWriting(false);
    clearProvisioningError();
    reset();
    setStep(1);
  };

  const showRegistrationError = (error: unknown, fallbackTitle: string, fallbackMessage: string) => {
    if (error instanceof ApiError) {
      if (error.statusCode === 409) {
        toast({
          title: t('registration.deviceAlreadyRegistered'),
          message: t('registration.thisMachineIsAlreadyRegisteredInTheSystem'),
          preset: 'error',
        });
        return;
      }
      if (error.statusCode === 404) {
        toast({
          title: t('registration.barangayNotAssigned'),
          message: t('registration.yourAccountIsNotAssignedToABarangay'),
          preset: 'error',
        });
        return;
      }
    }
    const errorMsg = error instanceof Error ? error.message : fallbackMessage;
    toast({ title: fallbackTitle, message: errorMsg, preset: 'error' });
  };

  const handleNext = async () => {
    // Step 1: Start scanning
    if (step === 1) {
      setStep(2);
      startScan();
      return;
    }

    // Step 2 & 3: Connection phase
    if (step === 2 || step === 3) {
      if (status !== 'connected') {
        toast({ title: t('registration.pleaseSelectAndConnectToAMachineFirst'), preset: 'error' });
        return;
      }
      setStep(4);
      return;
    }

    // Step 4: Wi-Fi credentials phase -> register machine immediately so disconnect during naming never loses registration
    if (step === 4) {
      const isWifiValid = await trigger(['ssid', 'password']);
      if (!isWifiValid) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }

      try {
        setIsWriting(true);
        const { ssid, password, machineName } = getValues();
        const mac = await provisionWifi(ssid, password);
        const macAddress = mac || hardwareMac || connectedDevice?.id;
        if (mac) {
          setConfirmedMac(mac);
        }
        if (!macAddress) {
          throw new Error('Could not determine device MAC address.');
        }

        const registered = await registerMachineMutation.mutateAsync({
          macAddress,
          wifiSsid: ssid,
        });
        setRegisteredMachineId(registered.id);
        if (!machineName && registered.name) {
          setValue('machineName', registered.name);
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        toast({ title: t('registration.wiFiConnected'), preset: 'done' });
        setIsWriting(false);
        setStep(5);
      } catch (error) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setIsWriting(false);
        if (
          error instanceof Error &&
          (error.message.includes('disconnected') || error.message.includes('Bluetooth was turned off'))
        ) {
          return;
        }
        showRegistrationError(
          error,
          'Connection Failed',
          'Failed to connect to WiFi. Please check your credentials and try again.',
        );
      }
      return;
    }

    // Step 5: Rename already-registered machine (and sync name over BLE if still connected)
    if (step === 5) {
      const isNameValid = await trigger(['machineName']);
      if (!isNameValid) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }

      const { machineName, ssid } = getValues();
      const macAddress = confirmedMac || hardwareMac || connectedDevice?.id;

      if (!registeredMachineId && !macAddress) {
        toast({ title: t('registration.deviceMissing'), message: t('registration.machineConnectionWasLostPleaseReconnect'), preset: 'error' });
        return;
      }

      try {
        setIsWriting(true);

        // 1. Send machine name and userId to ESP32 firmware over BLE (best-effort)
        try {
          await writeMachineName(machineName, user?.id);
        } catch (bleError) {
          logger.warn('Could not write machine name over BLE, proceeding with backend rename', bleError);
        }

        // 2. Rename the registered machine (or register if ID wasn't captured)
        if (registeredMachineId) {
          await updateMachineNameMutation.mutateAsync({
            id: registeredMachineId,
            name: machineName.trim(),
          });
        } else if (macAddress) {
          await registerMachineMutation.mutateAsync({
            name: machineName.trim(),
            macAddress,
            wifiSsid: ssid,
          });
        }

        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        toast({ title: t('registration.machineRegistered'), preset: 'done' });
        setIsWriting(false);
        setStep(6);
      } catch (error) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setIsWriting(false);
        showRegistrationError(
          error,
          'Registration Failed',
          'Failed to complete machine registration.',
        );
      }
      return;
    }

    navigateStep(step + 1, 'forward');
  };

  const handleBack = () => {
    if (isConnectingWifi || isWriting || step === 5) return;

    if (step === 6) {
      handleFinishFlow();
      return;
    }

    if (step > 1) {
      if (step === 4) {
        clearProvisioningError();
        navigateStep(2, 'back');
        return;
      }
      if (step === 2 || step === 3) {
        reset();
        navigateStep(1, 'back');
        return;
      }
      navigateStep(step - 1, 'back');
    } else {
      reset();
      router.back();
    }
  };

  const handleFinishFlow = () => {
    // Terminate BLE link once registration completes and navigate to dashboard
    reset();
    router.replace('/(app)/(tabs)');
  };

  // Block Android hardware back on Step 5 since machine is already registered
  useEffect(() => {
    if (step !== 5) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [step]);

  const progressStep = step === 1 ? 1 : step === 2 || step === 3 ? 2 : step === 4 ? 3 : 4;

  const nextButtonLabel = () => {
    if (step === 4) return isConnectingWifi ? 'Connecting device to WiFi...' : 'Next';
    if (step === 5) return 'Finish';
    if (step === 6) return 'Finish';
    return 'Next';
  };

  const handlePrimaryAction = () => {
    if (step === 6) {
      handleFinishFlow();
    } else {
      handleNext();
    }
  };

  // Track Bluetooth adapter state on Success step so "Turn off my Bluetooth" hides once disabled
  useEffect(() => {
    if (step !== 6) return;
    let active = true;
    void bleManager.state().then((s) => {
      if (active) setIsBluetoothOn(s === State.PoweredOn);
    });
    const sub = bleManager.onStateChange((s) => {
      setIsBluetoothOn(s === State.PoweredOn);
    }, true);
    return () => {
      active = false;
      sub.remove();
    };
  }, [step]);

  const handleDisableBluetooth = async () => {
    try {
      if (Platform.OS === 'android') {
        await IntentLauncher.startActivityAsync('android.settings.BLUETOOTH_SETTINGS');
      } else {
        await Linking.openURL('App-Prefs:root=Bluetooth').catch(() => Linking.openSettings());
      }
    } catch {
      // settings unavailable
    }
  };

  if (step === 6) {
    return (
      <SuccessScreen
        title={t('registration.yourMachineHasBeenRegistered')}
        description={t('registration.youCanNowStartACompostBatchUsing')}
        buttonText={t('common.done')}
        alignText="left"
        mascotWidth={332}
        mascotHeight={259}
        onButtonPress={handleFinishFlow}
        footerSlot={
          isBluetoothOn ? (
            <View className="mb-4 items-center">
              <View className="flex-row items-start gap-2 mb-2.5 px-2">
                <Info size={16} color={palette.muted} style={{ marginTop: 1, flexShrink: 0 }} />
                <Text className="text-xs font-sans text-muted-foreground flex-1 leading-relaxed">
                  {t('registration.bluetoothIsNoLongerNeededSinceYourMachine')}
                </Text>
              </View>
              <Pressable
                onPress={handleDisableBluetooth}
                accessibilityRole="button"
                accessibilityLabel={t('registration.turnOffMyBluetooth')}
                className="py-1.5 active:opacity-70"
              >
                <Text className="text-sm font-bold text-brand-accent">
                  {t('registration.turnOffMyBluetooth')}
                </Text>
              </Pressable>
            </View>
          ) : undefined
        }
      />
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
          {step < 6 && (
            <View className="flex-row items-center justify-between px-4 h-11 relative my-2">
              {step !== 5 ? (
                <Pressable
                  onPress={handleBack}
                  disabled={isConnectingWifi || isWriting}
                  className="w-11 h-11 items-center justify-center -ml-2 rounded-full active:bg-muted disabled:opacity-30"
                  accessibilityRole="button"
                  accessibilityLabel={t('common.goBack')}
                >
                  <ChevronLeft size={24} color={palette.icon} />
                </Pressable>
              ) : (
                <View className="w-11" />
              )}
              <View className="absolute inset-x-0 items-center justify-center pointer-events-none">
                <ProgressBar activeStep={progressStep} totalSteps={4} />
              </View>
              <View className="w-11" />
            </View>
          )}

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ flexGrow: 1, paddingBottom: stackScrollPadding }}
            className="px-6"
          >
            <StepTransition stepKey={step} direction={stepDirection} className="flex-1">
            {step === 1 && <TurnOnStep />}

            {(step === 2 || step === 3) && (
              <ConnectStep
                status={status}
                devices={devices}
                connectedDevice={connectedDevice}
                connectingDeviceId={connectingDeviceId}
                failedDeviceId={failedDeviceId}
                errorMessage={errorMessage}
                onConnect={connectToDevice}
                onRetry={startScan}
              />
            )}

            {step === 4 && (
              <WifiCredentialsStep
                control={control}
                setValue={setValue}
                isConnecting={!connectionLost && isConnectingWifi}
                errorMessage={connectionLost ? null : provisioningError}
                onDismissError={clearProvisioningError}
                onQrAutoSubmit={() => void handleNext()}
              />
            )}
            {step === 5 && <NameMachineStep control={control} />}
            </StepTransition>

            <View className="flex-1 min-h-10" />

            <View className="mt-auto pt-4">
              <Button
                title={display(nextButtonLabel())}
                onPress={handlePrimaryAction}
                disabled={
                  isConnectingWifi ||
                  isWriting ||
                  ((step === 2 || step === 3) && status !== 'connected')
                }
                loading={isConnectingWifi || isWriting}
                haptic
              />
            </View>
          </ScrollView>

          <ConfirmModal
            visible={connectionLost && step >= 2 && step <= 4}
            singleButton
            title={t('registration.connectionWithMachineFailed')}
            description={t('registration.yourBluetoothOrTheMachineMayHaveBeen')}
            confirmText={t('common.okay')}
            onCancel={handleConnectionLostConfirm}
            onConfirm={handleConnectionLostConfirm}
          />
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}
