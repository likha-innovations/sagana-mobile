import { useState, useCallback, useEffect } from "react";
import { View, ScrollView, Pressable, Modal, Platform } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ShowerHead, Hand, Check } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { toast } from "burnt";
import { Text } from "@/components/ui/text";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { usePressGuard } from "@/hooks/use-press-guard";
import { deviceApi } from "@/api/device.api";
import { machineKeys, useMachine, useMachineOverview } from "@/hooks/use-machines";
import { useActiveBatch } from "@/hooks/use-batches";
import { useDynamicLayout } from "@/hooks";
import { colors } from "@/constants";
import { createLogger } from "@/lib/logger";
import {
  MoistureConfig,
  getCachedMoistureConfig,
  getMoistureConfig,
  setMoistureConfig,
} from "@/lib/aeration-storage";

const logger = createLogger("MoistureSettingsScreen");

export default function MoistureSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useSafeRouter();
  const queryClient = useQueryClient();
  const guardPress = usePressGuard();
  const { headerPaddingTop, scrollPaddingBottom } = useDynamicLayout();

  const machineQuery = useMachine(id);
  const overviewQuery = useMachineOverview(id);
  const activeBatchQuery = useActiveBatch(id);

  const machine = machineQuery.data;
  const overview = overviewQuery.data;
  const isVacant = activeBatchQuery.data === null;

  const sprinklerAutomation = overview?.automations.find(
    (item) => item.kind === "sprinkler",
  );
  const [config, setConfig] = useState<MoistureConfig>(() =>
    getCachedMoistureConfig(id),
  );
  const isSprinklerOn =
    config.mode === "manual"
      ? config.manualOn === true
      : (sprinklerAutomation?.enabled ?? true);
  const [manualConfirmVisible, setManualConfirmVisible] = useState(false);
  const [manualSubmitting, setManualSubmitting] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const remoteMoisture = overview?.configuration?.moisture as
      | { mode?: "default" | "manual"; manualOn?: boolean }
      | undefined;

    if (
      remoteMoisture &&
      (remoteMoisture.mode === "default" || remoteMoisture.mode === "manual")
    ) {
      const remoteConfig: MoistureConfig = {
        mode: remoteMoisture.mode,
        manualOn: remoteMoisture.manualOn === true,
      };
      setConfig(remoteConfig);
      void setMoistureConfig(id, remoteConfig);
      return;
    }

    void getMoistureConfig(id).then((saved) => {
      if (isMounted) {
        setConfig(saved);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [id, overview?.configuration]);

  const sendMoistureMode = useCallback(
    async (
      mode: MoistureConfig["mode"],
      manualOn: boolean,
      successTitle: string,
      successMessage: string,
    ) => {
      if (manualSubmitting) return;
      if (machine?.status === "offline") {
        toast({
          title: "Machine Offline",
          message: "Connect the machine before changing moisture mode.",
          preset: "error",
        });
        return;
      }
      if (!machine?.macAddress) {
        toast({
          title: "Device Unavailable",
          message: "Machine address is not available. Please try again when connected.",
          preset: "error",
        });
        return;
      }

      setManualSubmitting(true);
      try {
        await deviceApi.sendCommand(machine.macAddress, {
          action: "MOISTURE_CONFIG",
          payload: { mode, manualOn },
        });

        const updated: MoistureConfig = { mode, manualOn };
        setConfig(updated);
        setManualConfirmVisible(false);
        await setMoistureConfig(id, updated);
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: machineKeys.all }),
          queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        ]);

        toast({
          title: successTitle,
          message: successMessage,
          preset: "done",
        });
        logger.info("Updated moisture mode", { machineId: id, mode, manualOn });
      } catch (err) {
        logger.warn("Failed to dispatch MOISTURE_CONFIG to device", { err, mode });
        toast({
          title: "Update Failed",
          message: "Could not update moisture settings on the machine. Please try again.",
          preset: "error",
        });
      } finally {
        setManualSubmitting(false);
      }
    },
    [id, machine?.macAddress, machine?.status, manualSubmitting, queryClient],
  );

  const isDefaultMode = config.mode === "default";
  const isManualMode = config.mode === "manual";
  const isManualOn = config.manualOn === true;
  const isOffline = machine?.status === "offline";
  const isManualDisabled = manualSubmitting || isOffline || (isManualMode && isVacant);

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{
          paddingTop: Math.max(headerPaddingTop, 24),
          paddingBottom: scrollPaddingBottom + 24,
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="flex-row items-center mb-6">
          <Pressable
            onPress={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.replace({
                  pathname: "/(app)/machines/[id]",
                  params: { id },
                });
              }
            }}
            accessibilityRole="button"
            accessibilityLabel="Back"
            className="min-h-12 min-w-12 items-center justify-center -ml-3 active:opacity-75"
          >
            <ChevronLeft size={24} color={colors.semantic.foreground} />
          </Pressable>
          <Text className="text-base font-bold text-foreground ml-1">
            Moisture Management Settings
          </Text>
        </View>

        {/* Current Overview Status Card */}
        <View className="rounded-2xl border border-border bg-card p-5 gap-3.5 mb-6">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-sans text-muted-foreground">
              Machine Name
            </Text>
            <Text className="text-sm font-bold text-foreground">
              {machine?.name ?? "SAGANA-1"}
            </Text>
          </View>

          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-sans text-muted-foreground">
              Current Status
            </Text>
            <Text
              className="text-sm font-bold"
              style={{
                color: isSprinklerOn ? colors.brand[500] : colors.gray.textIcon,
              }}
            >
              {isSprinklerOn ? "ON" : "OFF"}
            </Text>
          </View>

          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-sans text-muted-foreground">
              Current Mode
            </Text>
            <Text className="text-sm font-bold text-foreground">
              {isManualMode ? "Manual Mode" : "Default Mode"}
            </Text>
          </View>
        </View>

        {/* Section: Moisture Management Mode */}
        <View className="mb-4">
          <Text className="text-sm font-bold text-foreground mb-3">
            Moisture Management Mode
          </Text>

          {/* Default Mode Card */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Default Mode"
            accessibilityState={{ selected: isDefaultMode, disabled: manualSubmitting || isOffline }}
            disabled={manualSubmitting || isOffline}
            onPress={guardPress(() => {
              if (Platform.OS !== "web") {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }
              return sendMoistureMode(
                "default",
                false,
                "Default Mode Selected",
                "Using standard SAGANA moisture settings.",
              );
            })}
            className={`rounded-2xl p-4 flex-row items-center justify-between mb-3 border ${
              isDefaultMode
                ? "border-brand-500 bg-brand-50/50"
                : "border-border bg-card active:opacity-75"
            } ${isOffline ? "opacity-50" : ""}`}
          >
            <View className="flex-row items-center gap-3.5 flex-1 pr-2">
              <View
                className={`w-10 h-10 rounded-full items-center justify-center ${
                  isDefaultMode ? "bg-brand-100" : "bg-neutral-100"
                }`}
              >
                <ShowerHead
                  size={20}
                  color={
                    isDefaultMode ? colors.brand[500] : colors.gray.textIcon
                  }
                />
              </View>
              <View className="flex-1">
                <Text
                  className={`text-sm font-bold ${
                    isDefaultMode ? "text-brand-900" : "text-foreground"
                  }`}
                >
                  Default Mode
                </Text>
                <Text className="text-xs font-sans text-muted-foreground mt-0.5 leading-4">
                  Use the default moisture settings by SAGANA
                </Text>
              </View>
            </View>
            {isDefaultMode && (
              <View className="w-6 h-6 rounded-full bg-brand-500 items-center justify-center">
                <Check size={14} color={colors.semantic.primaryForeground} />
              </View>
            )}
          </Pressable>

          {/* Manual Mode Card */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isOffline
                ? "Manual Mode (Machine offline)"
                : isManualMode
                  ? "Manual Mode selected"
                  : "Select Manual Mode"
            }
            accessibilityState={{
              selected: isManualMode,
              disabled: manualSubmitting || isOffline,
            }}
            disabled={manualSubmitting || isOffline || isManualMode}
            onPress={guardPress(() => {
              if (Platform.OS !== "web") {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }
              setManualConfirmVisible(true);
            })}
            className={`rounded-2xl p-4 border flex-row items-center justify-between ${
              isManualMode
                ? "border-brand-500 bg-brand-50/50"
                : "border-border bg-card active:opacity-75"
            } ${isOffline ? "opacity-50" : ""}`}
          >
            <View className="flex-row items-center gap-3.5 flex-1 pr-3">
              <View
                className={`w-10 h-10 rounded-full items-center justify-center ${
                  isManualMode ? "bg-brand-100" : "bg-neutral-100"
                }`}
              >
                <Hand
                  size={20}
                  color={isManualMode ? colors.brand[500] : colors.gray.textIcon}
                />
              </View>
              <View className="flex-1">
                <Text
                  className={`text-sm font-bold ${
                    isManualMode ? "text-brand-900" : "text-foreground"
                  }`}
                >
                  Manual Mode
                </Text>
                <Text className="text-xs font-sans text-muted-foreground mt-0.5 leading-4">
                  Manually turn on/off the moisture management
                </Text>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: isManualDisabled }}
              accessibilityLabel={
                isOffline
                  ? "Machine is offline"
                  : isManualMode && isVacant
                    ? "Machine is vacant"
                    : !isManualMode
                      ? "Switch to manual moisture management mode"
                      : isManualOn
                        ? "Turn off manual moisture management"
                        : "Turn on manual moisture management"
              }
              disabled={isManualDisabled}
              onPress={guardPress(() => {
                if (isManualMode) {
                  if (Platform.OS !== "web") {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }
                  const nextOn = !isManualOn;
                  return sendMoistureMode(
                    "manual",
                    nextOn,
                    nextOn ? "Sprinkler Turned On" : "Sprinkler Turned Off",
                    nextOn
                      ? "Water sprinkler is running in manual mode."
                      : "Water sprinkler is off (still in manual mode).",
                  );
                }
                if (Platform.OS !== "web") {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }
                setManualConfirmVisible(true);
              })}
              className={`min-h-10 px-4 rounded-full items-center justify-center ${
                isOffline || (isManualMode && isVacant)
                  ? "bg-neutral-200"
                  : !isManualMode
                    ? "bg-neutral-200 active:opacity-80"
                    : isManualOn
                      ? "bg-destructive active:opacity-80"
                      : "bg-primary active:opacity-80"
              } ${manualSubmitting ? "opacity-60" : ""}`}
            >
              <Text
                className={`text-xs font-bold ${
                  isOffline || (isManualMode && isVacant)
                    ? "text-muted-foreground"
                    : isManualMode
                      ? "text-white"
                      : "text-foreground"
                }`}
              >
                {isOffline
                  ? "Offline"
                  : isManualMode && isVacant
                    ? "Vacant"
                    : !isManualMode
                      ? "Use Manual"
                      : isManualOn
                        ? "Turn off"
                        : "Turn on"}
              </Text>
            </Pressable>
          </Pressable>
        </View>
      </ScrollView>

      {/* Manual Mode ON Confirmation Modal */}
      <Modal
        visible={manualConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!manualSubmitting) {
            setManualConfirmVisible(false);
          }
        }}
      >
        <View className="flex-1 bg-black/50 justify-center items-center px-6">
          <View className="w-full max-w-sm rounded-3xl bg-card border border-border p-6">
            <Text className="text-base font-bold text-foreground text-center">
              Switch to manual moisture mode?
            </Text>
            <Text className="text-xs font-sans text-muted-foreground text-center mt-2 leading-4">
              Automatic moisture control will pause and the water sprinkler will start OFF so you can turn it ON or OFF manually anytime.
            </Text>
            <View className="flex-row items-center gap-3 mt-6">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel"
                disabled={manualSubmitting}
                onPress={() => setManualConfirmVisible(false)}
                className="flex-1 min-h-11 rounded-full bg-neutral-200 items-center justify-center active:opacity-80"
              >
                <Text className="text-xs font-bold text-foreground">Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Yes, switch to manual"
                disabled={manualSubmitting}
                onPress={guardPress(() =>
                  sendMoistureMode(
                    "manual",
                    false,
                    "Manual Mode Active",
                    "Moisture management is in manual mode and starts OFF.",
                  ),
                )}
                className={`flex-1 min-h-11 rounded-full bg-primary items-center justify-center active:opacity-80 ${
                  manualSubmitting ? "opacity-60" : ""
                }`}
              >
                <Text className="text-xs font-bold text-primary-foreground">
                  Yes, switch
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
