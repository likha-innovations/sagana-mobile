import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import * as Haptics from "expo-haptics";
import { useCallback, useState } from "react";
import {
  View,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
  ActivityIndicator,
} from "react-native";
import { Text } from "@/components/ui/text";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeRouter } from "@/hooks/use-safe-router";
import {
  ChevronLeft,
  PencilLine,
  Wifi,
  WifiOff,
  Trash2,
  AlertCircle,
  AlertTriangle,
  Info,
  QrCode,
} from "lucide-react-native";
import {
  useMachine,
  useUpdateMachineName,
  useUpdateMachineWifi,
  useRemoveMachine,
} from "@/hooks/use-machines";
import { useActiveBatch } from "@/hooks/use-batches";
import { useDynamicLayout, useCurrentWifi } from "@/hooks";
import { useBluetooth } from "@/hooks/use-bluetooth";
import { useToast } from "@/components/ui/toast";
import { Input } from "@/components/ui/input";
import { WifiConnectingModal } from "@/components/devices/wifi-connecting-modal";
import { WifiQrScannerModal } from "@/components/devices/wifi-qr-scanner-modal";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { Skeleton } from "@/components/ui/skeleton";
import { HistoryState } from "@/components/history/history-state";
import { CompostIcon } from "@/components/icons";
import { ConnectStep } from "@/components/devices/registration-steps";
import { colors } from "@/constants";
import { createLogger } from "@/lib/logger";
import { machineNameSchema, machineSsidSchema } from "@/lib/machine-overview";

const logger = createLogger("MachineSettingsScreen");

type SettingsView = "menu" | "rename" | "wifi-scan" | "wifi-form";

export default function MachineSettingsScreen() {
  const palette = useThemeColors();
  const { t, label: display } = useAppTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useSafeRouter();
  const { headerPaddingTop, scrollPaddingBottom } = useDynamicLayout();
  const { showToast } = useToast();
  const { fetchWifi, isFetching: isFetchingWifi } = useCurrentWifi();

  const query = useMachine(id);
  const machine = query.data;
  const batchQuery = useActiveBatch(id);
  const activeBatch = batchQuery.data;

  const rename = useUpdateMachineName();
  const wifi = useUpdateMachineWifi();
  const remove = useRemoveMachine();

  const {
    status: bleStatus,
    devices: bleDevices,
    connectedDevice,
    connectingDeviceId,
    failedDeviceId,
    connectionLost,
    errorMessage: bleErrorMessage,
    provisioningStatus,
    provisioningError,
    startScan,
    connectToDevice,
    provisionWifi,
    clearProvisioningError,
    clearConnectionLost,
    reset: resetBle,
  } = useBluetooth();

  const [view, setView] = useState<SettingsView>("menu");
  const [name, setName] = useState("");
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [qrScannerVisible, setQrScannerVisible] = useState(false);
  const [error, setError] = useState("");
  const [removeVisible, setRemoveVisible] = useState(false);
  const [isProvisioning, setIsProvisioning] = useState(false);

  const pending =
    rename.isPending ||
    wifi.isPending ||
    remove.isPending ||
    isProvisioning ||
    provisioningStatus === "testing-wifi";

  const back = useCallback(() => {
    if (pending) return;
    if (view === "menu") {
      resetBle();
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace({
          pathname: "/(app)/machines/[id]",
          params: { id },
        });
      }
    } else if (view === "wifi-form") {
      setView("wifi-scan");
      setPassword("");
      setError("");
    } else {
      resetBle();
      setView("menu");
      setPassword("");
      setError("");
    }
  }, [pending, view, router, resetBle]);

  useFocusEffect(
    useCallback(() => {
      logger.screen("Machine Settings", { id, view });
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (pending) return true;
          if (view !== "menu") {
            back();
            return true;
          }
          return false;
        },
      );
      return () => subscription.remove();
    }, [id, view, pending, back]),
  );

  const handleConnectionLostConfirm = () => {
    clearConnectionLost();
    setIsProvisioning(false);
    clearProvisioningError();
    setError("");
    setPassword("");
    resetBle();
    setView("wifi-scan");
    void startScan();
  };

  const openRename = () => {
    setName(machine?.name ?? "");
    setError("");
    setView("rename");
  };

  const openWifiScan = () => {
    setSsid(machine?.wifiSsid ?? "");
    setPassword("");
    setError("");
    setView("wifi-scan");
    startScan();
  };

  const handleDeviceConnect = async (device: any) => {
    const success = await connectToDevice(device);
    if (success) {
      if (Platform.OS !== "web") {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      setView("wifi-form");
    }
  };

  const handleAutoFillWifi = async () => {
    const currentSsid = await fetchWifi();
    if (currentSsid) {
      setSsid(currentSsid);
      setError("");
    }
  };

  const saveRename = () => {
    if (pending) return;
    const result = machineNameSchema.safeParse(name);
    if (!result.success) {
      setError(result.error.issues[0].message);
      if (Platform.OS !== "web") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      return;
    }
    setError("");
    rename.mutate(
      { id, name: result.data },
      {
        onSuccess: () => {
          if (Platform.OS !== "web") {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }
          showToast("Machine name updated successfully.", "success");
          setView("menu");
        },
        onError: () => {
          showToast("Could not save changes. Please try again.", "error");
        },
      },
    );
  };

  const handleApplyWifiToHardware = async (
    overrideSsid?: string,
    overridePassword?: string,
  ) => {
    if (pending) return;
    const targetSsid = (overrideSsid ?? ssid).trim();
    const targetPassword = overridePassword ?? password;

    const result = machineSsidSchema.safeParse(targetSsid);
    if (!result.success) {
      setError(result.error.issues[0].message);
      if (Platform.OS !== "web") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      return;
    }
    if (!targetPassword.trim()) {
      setError("Wi-Fi Password is required");
      if (Platform.OS !== "web") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      return;
    }

    setError("");
    clearProvisioningError();
    setIsProvisioning(true);

    try {
      // 1. Write credentials to ESP32 over BLE and wait for connection test
      await provisionWifi(targetSsid, targetPassword);

      // 2. Sync new SSID with backend database
      await wifi.mutateAsync({ id, wifiSsid: targetSsid });

      if (Platform.OS !== "web") {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      showToast("Wi-Fi credentials updated successfully!", "success");
      resetBle();
      setPassword("");
      setView("menu");
    } catch (err) {
      if (Platform.OS !== "web") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      if (
        err instanceof Error &&
        (err.message.includes("disconnected") ||
          err.message.includes("Bluetooth was turned off"))
      ) {
        return;
      }
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to connect machine to Wi-Fi. Please check password.";
      setError(msg);
      showToast(msg, "error");
    } finally {
      setIsProvisioning(false);
    }
  };

  const disconnected = machine?.status === "offline";

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View
        className="flex-row items-center gap-2 px-4 pb-6"
        style={{ paddingTop: Math.max(headerPaddingTop, 48) }}
      >
        <Pressable
          onPress={back}
          disabled={pending}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          accessibilityState={{ disabled: pending }}
          className="min-h-12 min-w-12 items-center justify-center -ml-3"
        >
          <ChevronLeft size={24} color={palette.icon} />
        </Pressable>
        <Text className="flex-1 text-base font-bold text-foreground">
          {view === "menu"
            ? t('controls.machineSettings')
            : view === "rename"
              ? t('controls.renameMachine')
              : view === "wifi-scan"
                ? t('controls.selectMachineToReConfigure')
                : t('controls.changeWiFiCredentials')}
        </Text>
        {view === "rename" && (name.trim() !== machine?.name || error) && (
          <Pressable
            onPress={saveRename}
            disabled={pending}
            accessibilityRole="button"
            accessibilityState={{ disabled: pending, busy: pending }}
            className="min-h-12 min-w-12 items-center justify-center"
          >
            {pending ? (
              <ActivityIndicator color={palette.accent} />
            ) : (
              <Text className="text-sm font-bold text-brand-accent">{t('common.save')}</Text>
            )}
          </Pressable>
        )}
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: scrollPaddingBottom,
          flexGrow: 1,
        }}
      >
        {query.isError && (
          <HistoryState
            message={
              query.error?.message === "Machine not found"
                ? t('machines.thisMachineCouldNotBeFound')
                : t('controls.couldNotLoadMachineSettings')
            }
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        )}

        {query.isPending ? (
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={t('controls.loadingMachineSettings')}
            accessibilityState={{ busy: true }}
            className="gap-3"
          >
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-15 rounded-lg" />
            ))}
          </View>
        ) : (
          machine && (
            <>
              {view === "menu" && (
                <View className="gap-3">
                  <Pressable
                    accessibilityRole="button"
                    onPress={openRename}
                    className="min-h-15 rounded-lg border border-border px-4 py-4 flex-row items-center gap-4 bg-card active:bg-muted"
                  >
                    <PencilLine size={24} color={palette.icon} />
                    <Text className="flex-1 text-sm font-sans text-foreground">
                      {t('controls.renameMachine2')}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    onPress={openWifiScan}
                    className="min-h-15 rounded-lg border border-border px-4 py-4 flex-row items-center gap-4 bg-card active:bg-muted"
                  >
                    <Wifi size={24} color={palette.icon} />
                    <View className="flex-1">
                      <Text className="text-sm font-sans text-foreground">
                        {t('controls.changeWiFiCredentials2')}
                      </Text>
                      <Text className="text-xs font-sans text-muted-foreground mt-0.5">
                        {t('controls.requiresBluetoothToUpdateHardware')}
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    disabled={!activeBatch || disconnected}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !activeBatch || disconnected }}
                    accessibilityLabel={
                      !activeBatch
                        ? t('controls.noActiveBatchToReject')
                        : disconnected
                          ? t('controls.machineIsOfflineConnectMachineToRejectBatch')
                          : t('collection.rejectCurrentBatch')
                    }
                    onPress={() =>
                      router.push({
                        pathname: "/(app)/machines/[id]/collect",
                        params: { id, mode: "reject" },
                      })
                    }
                    className={`min-h-15 rounded-lg border border-border px-4 py-4 flex-row items-center gap-4 bg-card ${
                      activeBatch && !disconnected ? "active:bg-muted" : "opacity-50"
                    }`}
                  >
                    <AlertTriangle size={24} color={colors.red[500]} />
                    <View className="flex-1">
                      <Text className="text-sm font-sans text-error-text">
                        {t('collection.rejectCurrentBatch')}
                      </Text>
                      {(!activeBatch || disconnected) && (
                        <Text className="text-xs font-sans text-muted-foreground mt-0.5">
                          {!activeBatch
                            ? t('controls.noActiveBatchInMachine')
                            : t('controls.machineIsOfflineMustBeOnlineToReject')}
                        </Text>
                      )}
                    </View>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setRemoveVisible(true)}
                    className="min-h-15 rounded-lg border border-border px-4 py-4 flex-row items-center gap-4 bg-card active:bg-muted"
                  >
                    <Trash2 size={24} color={colors.red[500]} />
                    <Text className="flex-1 text-sm font-sans text-error-text">
                      {t('controls.removeMachine')}
                    </Text>
                  </Pressable>
                </View>
              )}

              {view === "rename" && (
                <View className="mt-2">
                  <Input
                    label={t('controls.machineName')}
                    accessibilityLabel={t('controls.machineName')}
                    value={name}
                    maxLength={30}
                    onChangeText={(value) => {
                      setName(value);
                      setError("");
                    }}
                    error={error}
                    editable={!pending}
                    controlClassName="rounded-2xl"
                    autoCapitalize="words"
                    returnKeyType="done"
                    onSubmitEditing={saveRename}
                  />
                </View>
              )}

              {view === "wifi-scan" && (
                <View className="flex-1">
                  <View className="p-4 mb-4 bg-info border border-info-border rounded-2xl flex-row items-center gap-3">
                    <Info size={20} color={palette.accent} style={{ flexShrink: 0 }} />
                    <Text className="text-xs font-sans text-foreground flex-1 leading-relaxed">
                      {t('controls.ensureYourMachineIsNearbyAndInPairing')}
                    </Text>
                  </View>

                  <ConnectStep
                    status={bleStatus}
                    devices={bleDevices}
                    connectedDevice={connectedDevice}
                    connectingDeviceId={connectingDeviceId}
                    failedDeviceId={failedDeviceId}
                    errorMessage={bleErrorMessage}
                    onConnect={handleDeviceConnect}
                    onRetry={startScan}
                  />
                </View>
              )}

              {view === "wifi-form" && (
                <View className="flex-1 mt-2">
                  <View className="rounded-2xl border border-border p-4 gap-2 mb-4 bg-card">
                    <Text className="text-xs font-sans text-muted-foreground">
                      {t('controls.targetMachine')}
                    </Text>
                    <Text className="text-sm font-bold text-foreground">
                      {connectedDevice?.name || machine.name} (
                      {connectedDevice?.id || machine.macAddress})
                    </Text>
                  </View>

                  <WifiConnectingModal
                    visible={
                      !connectionLost &&
                      (isProvisioning ||
                        provisioningStatus === "testing-wifi" ||
                        Boolean(provisioningError))
                    }
                    isConnecting={
                      isProvisioning || provisioningStatus === "testing-wifi"
                    }
                    errorMessage={provisioningError}
                    onDismissError={() => {
                      clearProvisioningError();
                      setError("");
                    }}
                  />

                  {error && !provisioningError && !pending && (
                    <View className="p-4 mb-4 bg-warning-surface border border-destructive/20 rounded-2xl flex-row items-center gap-3">
                      <AlertCircle
                        size={20}
                        color="#E84C4C"
                        style={{ flexShrink: 0 }}
                      />
                      <View className="flex-1">
                        <Text className="text-sm font-semibold text-error-text">
                          {t('registration.connectionFailed')}
                        </Text>
                        <Text className="text-sm font-sans text-error-text mt-0.5 leading-relaxed">
                          {display(error || provisioningError || "")}
                        </Text>
                      </View>
                    </View>
                  )}

                  <Input
                    placeholder={t('controls.ssid')}
                    accessibilityLabel={t('controls.ssid')}
                    value={ssid}
                    onChangeText={(value) => {
                      setSsid(value);
                      setError("");
                    }}
                    error={error && !password ? error : undefined}
                    editable={!pending}
                    autoCapitalize="none"
                    autoCorrect={false}
                    controlClassName="rounded-2xl"
                  />

                  <Input
                    placeholder={t('registration.wiFiPassword')}
                    accessibilityLabel={t('registration.wiFiPassword')}
                    value={password}
                    onChangeText={(value) => {
                      setPassword(value);
                      setError("");
                    }}
                    isPassword
                    editable={!pending}
                    autoCapitalize="none"
                    autoCorrect={false}
                    controlClassName="rounded-2xl"
                  />

                  <View className="mt-1 mb-4 flex-row items-center justify-between">
                    <Pressable
                      onPress={handleAutoFillWifi}
                      disabled={pending || isFetchingWifi}
                      className="active:opacity-70 disabled:opacity-40"
                    >
                      <Text className="text-sm font-bold text-brand-accent">
                        {t('controls.useMyCurrentWiFiName')}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => setQrScannerVisible(true)}
                      disabled={pending}
                      className="flex-row items-center gap-1.5 active:opacity-70 disabled:opacity-40"
                    >
                      <QrCode size={16} color={palette.accent} />
                      <Text className="text-sm font-bold text-brand-accent">
                        {t('controls.scanWiFiQr')}
                      </Text>
                    </Pressable>
                  </View>

                  <WifiQrScannerModal
                    visible={qrScannerVisible}
                    onClose={() => setQrScannerVisible(false)}
                    onScanned={({ ssid: scannedSsid, password: scannedPassword }) => {
                      setSsid(scannedSsid);
                      setError("");
                      if (scannedPassword) {
                        setPassword(scannedPassword);
                        void handleApplyWifiToHardware(scannedSsid, scannedPassword);
                      }
                    }}
                  />

                  <View className="mt-2">
                    <Button
                      title={
                        pending
                          ? t('controls.connectingToWiFi')
                          : t('controls.updateMachineWiFi')
                      }
                      loading={pending}
                      disabled={pending || !ssid.trim() || !password.trim()}
                      onPress={() => void handleApplyWifiToHardware()}
                      haptic
                    />
                  </View>
                </View>
              )}
            </>
          )
        )}
      </ScrollView>

      <ConfirmModal
        visible={connectionLost && (view === "wifi-scan" || view === "wifi-form")}
        singleButton
        title={t('registration.connectionWithMachineFailed')}
        description={t('registration.yourBluetoothOrTheMachineMayHaveBeen')}
        confirmText={t('common.okay')}
        onCancel={handleConnectionLostConfirm}
        onConfirm={handleConnectionLostConfirm}
      />

      <ConfirmModal
        visible={removeVisible}
        singleButton={Boolean(activeBatch)}
        title={activeBatch ? t('controls.machineCannotBeRemoved') : t('controls.removeMachine2')}
        description={
          activeBatch
            ? t('controls.thisMachineCurrentlyHasAnActiveBatchRemove')
            : t('controls.areYouSureYouWantToRemoveThis')
        }
        confirmText={activeBatch ? t('common.okay') : t('controls.yesRemoveIt')}
        isDestructive={!activeBatch}
        pending={remove.isPending}
        onCancel={() => {
          if (!remove.isPending) setRemoveVisible(false);
        }}
        onConfirm={() => {
          if (activeBatch) {
            setRemoveVisible(false);
            return;
          }
          if (remove.isPending) return;
          remove.mutate(id, {
            onSuccess: () => {
              setRemoveVisible(false);
              router.dismissAll();
              router.replace("/(app)/(tabs)/machines");
            },
            onError: (err) =>
              showToast(
                err instanceof Error && err.message
                  ? err.message
                  : "Failed to remove machine. Please try again.",
                "error",
              ),
          });
        }}
      />
    </KeyboardAvoidingView>
  );
}

