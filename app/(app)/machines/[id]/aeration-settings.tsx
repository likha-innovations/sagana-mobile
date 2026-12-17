import { useState, useCallback, useEffect } from "react";
import {
  View,
  ScrollView,
  Pressable,
  Modal,
  Platform,
  TextInput,
  KeyboardAvoidingView,
  TouchableWithoutFeedback,
  Keyboard,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { usePressGuard } from "@/hooks/use-press-guard";
import {
  ChevronLeft,
  ChevronRight,
  Fan,
  Hand,
  Settings2,
  Minus,
  Plus,
  Check,
} from "lucide-react-native";
import { Text } from "@/components/ui/text";
import * as Haptics from "expo-haptics";
import { toast } from "burnt";
import { deviceApi } from "@/api/device.api";
import { machineKeys, useMachine, useMachineOverview } from "@/hooks/use-machines";
import { useDynamicLayout } from "@/hooks";
import { colors } from "@/constants";
import { createLogger } from "@/lib/logger";
import {
  AerationConfig,
  formatAerationCycle,
  getCachedAerationConfig,
  getAerationConfig,
  setAerationConfig,
} from "@/lib/aeration-storage";

const logger = createLogger("AerationSettingsScreen");

export default function AerationSettingsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useSafeRouter();
  const queryClient = useQueryClient();
  const guardPress = usePressGuard();
  const { headerPaddingTop, scrollPaddingBottom } = useDynamicLayout();

  const machineQuery = useMachine(id);
  const overviewQuery = useMachineOverview(id);

  const machine = machineQuery.data;
  const overview = overviewQuery.data;

  const aerationAutomation = overview?.automations.find(
    (item) => item.kind === "aeration",
  );
  const [config, setConfig] = useState<AerationConfig>(() =>
    getCachedAerationConfig(id),
  );
  const isAerationOn =
    config.mode === "manual"
      ? config.manualOn === true
      : (aerationAutomation?.enabled ?? true);
  const [modalVisible, setModalVisible] = useState(false);
  const [manualConfirmVisible, setManualConfirmVisible] = useState(false);
  const [manualSubmitting, setManualSubmitting] = useState(false);

  // Editable picker values inside modal
  const [tempOnMinutes, setTempOnMinutes] = useState(config.onMinutes);
  const [tempOnSeconds, setTempOnSeconds] = useState(config.onSeconds ?? 0);
  const [tempOffMinutes, setTempOffMinutes] = useState(config.offMinutes);
  const [tempOffSeconds, setTempOffSeconds] = useState(config.offSeconds ?? 0);
  const [onMinInputText, setOnMinInputText] = useState(String(config.onMinutes));
  const [onSecInputText, setOnSecInputText] = useState(String(config.onSeconds ?? 0));
  const [offMinInputText, setOffMinInputText] = useState(String(config.offMinutes));
  const [offSecInputText, setOffSecInputText] = useState(String(config.offSeconds ?? 0));

  const syncModalFields = useCallback((cfg: AerationConfig) => {
    const onS = cfg.onSeconds ?? 0;
    const offS = cfg.offSeconds ?? 0;
    setTempOnMinutes(cfg.onMinutes);
    setTempOnSeconds(onS);
    setTempOffMinutes(cfg.offMinutes);
    setTempOffSeconds(offS);
    setOnMinInputText(String(cfg.onMinutes));
    setOnSecInputText(String(onS));
    setOffMinInputText(String(cfg.offMinutes));
    setOffSecInputText(String(offS));
  }, []);

  useEffect(() => {
    let isMounted = true;
    const remoteAeration = overview?.configuration?.aeration as
      | {
          mode?: "default" | "custom" | "manual";
          onMinutes?: number;
          onSeconds?: number;
          offMinutes?: number;
          offSeconds?: number;
          manualOn?: boolean;
        }
      | undefined;

    if (
      remoteAeration &&
      (remoteAeration.mode === "default" ||
        remoteAeration.mode === "custom" ||
        remoteAeration.mode === "manual")
    ) {
      const onS =
        typeof remoteAeration.onSeconds === "number" &&
        remoteAeration.onSeconds >= 0 &&
        remoteAeration.onSeconds < 60
          ? remoteAeration.onSeconds
          : 0;
      const offS =
        typeof remoteAeration.offSeconds === "number" &&
        remoteAeration.offSeconds >= 0 &&
        remoteAeration.offSeconds < 60
          ? remoteAeration.offSeconds
          : 0;
      const rawOnM =
        typeof remoteAeration.onMinutes === "number" && remoteAeration.onMinutes >= 0
          ? remoteAeration.onMinutes
          : 10;
      const rawOffM =
        typeof remoteAeration.offMinutes === "number" && remoteAeration.offMinutes >= 0
          ? remoteAeration.offMinutes
          : 5;
      const remoteConfig: AerationConfig = {
        mode: remoteAeration.mode,
        onMinutes: rawOnM === 0 && onS === 0 ? 10 : rawOnM,
        offMinutes: rawOffM === 0 && offS === 0 ? 5 : rawOffM,
        onSeconds: onS,
        offSeconds: offS,
        manualOn: remoteAeration.manualOn === true,
      };
      setConfig(remoteConfig);
      if (!modalVisible) {
        syncModalFields(remoteConfig);
      }
      void setAerationConfig(id, remoteConfig);
      return;
    }

    void getAerationConfig(id).then((saved) => {
      if (isMounted) {
        setConfig(saved);
        if (!modalVisible) {
          syncModalFields(saved);
        }
      }
    });
    return () => {
      isMounted = false;
    };
  }, [id, modalVisible, overview?.configuration, syncModalFields]);

  const handleSelectDefaultMode = useCallback(async () => {
    if (machine?.status === "offline") {
      toast({
        title: "Machine Offline",
        message: "Connect the machine before changing aeration mode.",
        preset: "error",
      });
      return;
    }

    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    if (!machine?.macAddress) {
      toast({
        title: "Device Unavailable",
        message: "Machine address is not available. Please try again when connected.",
        preset: "error",
      });
      return;
    }

    try {
      await deviceApi.sendCommand(machine.macAddress, {
        action: "AERATION_CONFIG",
        payload: { mode: "default" },
      });

      const updated: AerationConfig = {
        ...config,
        mode: "default",
      };
      setConfig(updated);
      await setAerationConfig(id, updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: machineKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);

      toast({
        title: "Default Mode Selected",
        message: "Using standard SAGANA aeration settings.",
        preset: "done",
      });
      logger.info("Switched to default aeration mode", { machineId: id });
    } catch (err) {
      logger.warn("Failed to dispatch default AERATION_CONFIG to device", {
        err,
      });
      toast({
        title: "Update Failed",
        message: "Could not apply default settings to the machine. Please try again.",
        preset: "error",
      });
    }
  }, [config, id, machine?.macAddress, machine?.status, queryClient]);

  const handleOpenCustomModal = useCallback(() => {
    if (machine?.status === "offline") {
      toast({
        title: "Machine Offline",
        message: "Connect the machine before changing aeration mode.",
        preset: "error",
      });
      return;
    }
    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    syncModalFields(config);
    setModalVisible(true);
  }, [config, machine?.status, syncModalFields]);

  const handleStepOnMin = useCallback((delta: number) => {
    setTempOnMinutes((prev) => {
      const next = Math.max(0, Math.min(180, prev + delta));
      setOnMinInputText(String(next));
      return next;
    });
    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, []);

  const handleStepOnSec = useCallback((delta: number) => {
    setTempOnSeconds((prev) => {
      const next = Math.max(0, Math.min(59, prev + delta));
      setOnSecInputText(String(next));
      return next;
    });
    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, []);

  const handleStepOffMin = useCallback((delta: number) => {
    setTempOffMinutes((prev) => {
      const next = Math.max(0, Math.min(720, prev + delta));
      setOffMinInputText(String(next));
      return next;
    });
    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, []);

  const handleStepOffSec = useCallback((delta: number) => {
    setTempOffSeconds((prev) => {
      const next = Math.max(0, Math.min(59, prev + delta));
      setOffSecInputText(String(next));
      return next;
    });
    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, []);

  const handleChangeNum = (
    text: string,
    max: number,
    setText: (v: string) => void,
    setNum: (v: number) => void,
  ) => {
    const cleaned = text.replace(/[^0-9]/g, "");
    setText(cleaned);
    const parsed = parseInt(cleaned, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      setNum(Math.min(max, parsed));
    }
  };

  const handleBlurNum = (
    text: string,
    fallback: number,
    max: number,
    setText: (v: string) => void,
    setNum: (v: number) => void,
  ) => {
    const parsed = parseInt(text, 10);
    const clamped = Math.max(0, Math.min(max, Number.isFinite(parsed) ? parsed : fallback));
    setNum(clamped);
    setText(String(clamped));
  };

  const handleSaveCustomSettings = useCallback(async () => {
    if (machine?.status === "offline") {
      toast({
        title: "Machine Offline",
        message: "Connect the machine before changing aeration mode.",
        preset: "error",
      });
      return;
    }

    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }

    if (!machine?.macAddress) {
      toast({
        title: "Device Unavailable",
        message: "Machine address is not available. Please try again when connected.",
        preset: "error",
      });
      return;
    }

    const parsedOnM = parseInt(onMinInputText, 10);
    const parsedOnS = parseInt(onSecInputText, 10);
    const parsedOffM = parseInt(offMinInputText, 10);
    const parsedOffS = parseInt(offSecInputText, 10);

    const saveOnMin = Math.max(0, Math.min(180, Number.isFinite(parsedOnM) ? parsedOnM : tempOnMinutes));
    let saveOnSec = Math.max(0, Math.min(59, Number.isFinite(parsedOnS) ? parsedOnS : tempOnSeconds));
    const saveOffMin = Math.max(0, Math.min(720, Number.isFinite(parsedOffM) ? parsedOffM : tempOffMinutes));
    let saveOffSec = Math.max(0, Math.min(59, Number.isFinite(parsedOffS) ? parsedOffS : tempOffSeconds));

    if (saveOnMin === 0 && saveOnSec === 0) saveOnSec = 1;
    if (saveOffMin === 0 && saveOffSec === 0) saveOffSec = 1;

    try {
      await deviceApi.sendCommand(machine.macAddress, {
        action: "AERATION_CONFIG",
        payload: {
          mode: "custom",
          onMinutes: saveOnMin,
          onSeconds: saveOnSec,
          offMinutes: saveOffMin,
          offSeconds: saveOffSec,
        },
      });

      const updated: AerationConfig = {
        mode: "custom",
        onMinutes: saveOnMin,
        onSeconds: saveOnSec,
        offMinutes: saveOffMin,
        offSeconds: saveOffSec,
      };
      setConfig(updated);
      setModalVisible(false);
      await setAerationConfig(id, updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: machineKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);

      toast({
        title: "Custom Mode Active",
        message: `${formatAerationCycle(updated)} configured.`,
        preset: "done",
      });
      logger.info("Saved custom aeration settings", {
        machineId: id,
        onMinutes: saveOnMin,
        onSeconds: saveOnSec,
        offMinutes: saveOffMin,
        offSeconds: saveOffSec,
      });
    } catch (err) {
      logger.warn("Failed to dispatch custom AERATION_CONFIG to device", {
        err,
      });
      toast({
        title: "Update Failed",
        message: "Could not apply custom settings to the machine. Please try again.",
        preset: "error",
      });
    }
  }, [
    id,
    machine?.macAddress,
    machine?.status,
    onMinInputText,
    onSecInputText,
    offMinInputText,
    offSecInputText,
    queryClient,
    tempOnMinutes,
    tempOnSeconds,
    tempOffMinutes,
    tempOffSeconds,
  ]);

  const handleConfirmManualMode = useCallback(async () => {
    if (manualSubmitting) return;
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
        action: "AERATION_CONFIG",
        payload: { mode: "manual", manualOn: false },
      });

      const updated: AerationConfig = {
        ...config,
        mode: "manual",
        manualOn: false,
      };
      setConfig(updated);
      setManualConfirmVisible(false);
      await setAerationConfig(id, updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: machineKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);

      toast({
        title: "Manual Mode Active",
        message: "Aeration is in manual mode and starts OFF.",
        preset: "done",
      });
      logger.info("Entered manual aeration mode (starts OFF)", { machineId: id });
    } catch (err) {
      logger.warn("Failed to enter manual aeration mode", { err });
      toast({
        title: "Update Failed",
        message: "Could not switch to manual aeration. Please try again.",
        preset: "error",
      });
    } finally {
      setManualSubmitting(false);
    }
  }, [config, id, machine?.macAddress, manualSubmitting, queryClient]);

  const handleToggleManualState = useCallback(async () => {
    if (manualSubmitting) return;
    if (!machine?.macAddress) {
      toast({
        title: "Device Unavailable",
        message: "Machine address is not available. Please try again when connected.",
        preset: "error",
      });
      return;
    }

    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    const nextManualOn = !(config.manualOn === true);
    setManualSubmitting(true);
    try {
      await deviceApi.sendCommand(machine.macAddress, {
        action: "AERATION_CONFIG",
        payload: { mode: "manual", manualOn: nextManualOn },
      });

      const updated: AerationConfig = {
        ...config,
        mode: "manual",
        manualOn: nextManualOn,
      };
      setConfig(updated);
      await setAerationConfig(id, updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: machineKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);

      toast({
        title: nextManualOn ? "Aeration Turned On" : "Aeration Turned Off",
        message: nextManualOn
          ? "Air blower is running in manual mode."
          : "Air blower is off (still in manual mode).",
        preset: "done",
      });
      logger.info("Toggled manual aeration actuator state", {
        machineId: id,
        manualOn: nextManualOn,
      });
    } catch (err) {
      logger.warn("Failed to toggle manual aeration actuator state", { err });
      toast({
        title: "Update Failed",
        message: "Could not update manual aeration. Please try again.",
        preset: "error",
      });
    } finally {
      setManualSubmitting(false);
    }
  }, [config, id, machine?.macAddress, manualSubmitting, queryClient]);

  const isDefaultMode = config.mode === "default";
  const isCustomMode = config.mode === "custom";
  const isManualMode = config.mode === "manual";
  const isManualOn = config.manualOn === true;
  const isOffline = machine?.status === "offline";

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
            Aeration Settings
          </Text>
        </View>

        {/* Current Overview Status Card */}
        <View className="rounded-2xl border border-border bg-card p-5 gap-3.5 mb-6">
          {/* Machine Name */}
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-sans text-muted-foreground">
              Machine Name
            </Text>
            <Text className="text-sm font-bold text-foreground">
              {machine?.name ?? "SAGANA-1"}
            </Text>
          </View>

          {/* Current Aeration Status */}
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-sans text-muted-foreground">
              Current Aeration Status
            </Text>
            <Text
              className="text-sm font-bold"
              style={{
                color: isAerationOn ? colors.brand[500] : colors.gray.textIcon,
              }}
            >
              {isAerationOn ? "ON" : "OFF"}
            </Text>
          </View>

          {/* Current Aeration Mode */}
          <View className="flex-row items-start justify-between">
            <Text className="text-xs font-sans text-muted-foreground mt-0.5">
              Current Aeration Mode
            </Text>
            <View className="items-end">
              <Text className="text-sm font-bold text-foreground">
                {isManualMode
                  ? "Manual Mode"
                  : isCustomMode
                    ? "Custom Mode"
                    : "Default Mode"}
              </Text>
              {isCustomMode && (
                <Text className="text-xs font-sans text-muted-foreground mt-0.5">
                  {formatAerationCycle(config)}
                </Text>
              )}
            </View>
          </View>
        </View>

        {/* Section: Aeration Mode */}
        <View className="mb-4">
          <Text className="text-sm font-bold text-foreground mb-3">
            Aeration Mode
          </Text>

          {/* Default Mode Card */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Default Mode"
            accessibilityState={{ selected: isDefaultMode, disabled: isOffline }}
            disabled={isOffline}
            onPress={handleSelectDefaultMode}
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
                <Fan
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
                  Use the default aeration settings by SAGANA
                </Text>
              </View>
            </View>
            {isDefaultMode && (
              <View className="w-6 h-6 rounded-full bg-brand-500 items-center justify-center">
                <Check size={14} color={colors.semantic.primaryForeground} />
              </View>
            )}
          </Pressable>

          {/* Custom Mode Card */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Custom Mode"
            accessibilityState={{ selected: isCustomMode, disabled: isOffline }}
            disabled={isOffline}
            onPress={handleOpenCustomModal}
            className={`rounded-2xl p-4 border ${
              isCustomMode
                ? "border-brand-500 bg-brand-50/50"
                : "border-border bg-card active:opacity-75"
            } ${isOffline ? "opacity-50" : ""}`}
          >
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                <View
                  className={`w-10 h-10 rounded-full items-center justify-center ${
                    isCustomMode ? "bg-brand-100" : "bg-neutral-100"
                  }`}
                >
                  <Settings2
                    size={20}
                    color={
                      isCustomMode ? colors.brand[500] : colors.gray.textIcon
                    }
                  />
                </View>
                <View className="flex-1">
                  <Text
                    className={`text-sm font-bold ${
                      isCustomMode ? "text-brand-900" : "text-foreground"
                    }`}
                  >
                    Custom Mode
                  </Text>
                  <Text className="text-xs font-sans text-muted-foreground mt-0.5 leading-4">
                    Set a specific ON and OFF time for aeration
                  </Text>
                </View>
              </View>
              <ChevronRight
                size={20}
                color={
                  isCustomMode ? colors.brand[700] : colors.gray.textIcon
                }
              />
            </View>

            {/* When Custom Mode is active, show the current ON / OFF duration */}
            {isCustomMode && (
              <View className="mt-3 pt-3 border-t border-brand-200/60 flex-row items-center justify-between">
                <Text className="text-xs font-sans text-muted-foreground">
                  Configured Cycle:
                </Text>
                <Text className="text-xs font-bold text-brand-700">
                  {formatAerationCycle(config)}
                </Text>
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
            className={`rounded-2xl p-4 mt-3 border flex-row items-center justify-between ${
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
                  Manually turn on/off the aeration
                </Text>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: manualSubmitting || isOffline }}
              accessibilityLabel={
                isOffline
                  ? "Machine is offline"
                  : !isManualMode
                    ? "Switch to manual aeration mode"
                    : isManualOn
                      ? "Turn off manual aeration"
                      : "Turn on manual aeration"
              }
              disabled={manualSubmitting || isOffline}
              onPress={guardPress(() => {
                if (isManualMode) {
                  return handleToggleManualState();
                }
                if (Platform.OS !== "web") {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }
                setManualConfirmVisible(true);
              })}
              className={`min-h-10 px-4 rounded-full items-center justify-center ${
                isOffline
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
                  isOffline
                    ? "text-muted-foreground"
                    : isManualMode
                      ? "text-white"
                      : "text-foreground"
                }`}
              >
                {isOffline
                  ? "Offline"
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

      {/* Custom Duration & Interval Configuration Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior="padding"
          className="flex-1"
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View className="flex-1 bg-black/50 justify-end">
              <Pressable
                className="flex-1"
                onPress={() => setModalVisible(false)}
              />
              <View className="bg-background rounded-t-3xl border-t border-border px-6 pt-3 pb-8">
                {/* Sheet Handle */}
                <View className="w-12 h-1 rounded-full bg-border self-center mb-5" />

                {/* Modal Header */}
                <Text className="text-base font-bold text-foreground mb-6">
                  Customize aeration mode
                </Text>

                {/* ON Duration Row */}
                <Text className="text-sm font-bold text-foreground mb-2">
                  ON Duration
                </Text>
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-1 flex-row items-center justify-between bg-brand-100 rounded-full p-1">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Decrease ON minutes"
                      onPress={() => handleStepOnMin(-1)}
                      className="w-9 h-9 rounded-full bg-primary items-center justify-center active:opacity-80"
                    >
                      <Minus size={14} color={colors.semantic.primaryForeground} />
                    </Pressable>
                    <View className="flex-row items-center justify-center px-1">
                      <TextInput
                        value={onMinInputText}
                        onChangeText={(t) =>
                          handleChangeNum(t, 180, setOnMinInputText, setTempOnMinutes)
                        }
                        onBlur={() =>
                          handleBlurNum(onMinInputText, 10, 180, setOnMinInputText, setTempOnMinutes)
                        }
                        keyboardType="number-pad"
                        maxLength={3}
                        returnKeyType="done"
                        selectTextOnFocus
                        accessibilityLabel="ON duration in minutes"
                        className="text-sm font-bold text-foreground text-right min-w-6 py-0"
                      />
                      <Text className="text-xs font-bold text-foreground ml-0.5">
                        m
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Increase ON minutes"
                      onPress={() => handleStepOnMin(1)}
                      className="w-9 h-9 rounded-full bg-primary items-center justify-center active:opacity-80"
                    >
                      <Plus size={14} color={colors.semantic.primaryForeground} />
                    </Pressable>
                  </View>

                  <View className="flex-1 flex-row items-center justify-between bg-brand-100 rounded-full p-1">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Decrease ON seconds"
                      onPress={() => handleStepOnSec(-5)}
                      className="w-9 h-9 rounded-full bg-primary items-center justify-center active:opacity-80"
                    >
                      <Minus size={14} color={colors.semantic.primaryForeground} />
                    </Pressable>
                    <View className="flex-row items-center justify-center px-1">
                      <TextInput
                        value={onSecInputText}
                        onChangeText={(t) =>
                          handleChangeNum(t, 59, setOnSecInputText, setTempOnSeconds)
                        }
                        onBlur={() =>
                          handleBlurNum(onSecInputText, 0, 59, setOnSecInputText, setTempOnSeconds)
                        }
                        keyboardType="number-pad"
                        maxLength={2}
                        returnKeyType="done"
                        selectTextOnFocus
                        accessibilityLabel="ON duration in seconds"
                        className="text-sm font-bold text-foreground text-right min-w-5 py-0"
                      />
                      <Text className="text-xs font-bold text-foreground ml-0.5">
                        s
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Increase ON seconds"
                      onPress={() => handleStepOnSec(5)}
                      className="w-9 h-9 rounded-full bg-primary items-center justify-center active:opacity-80"
                    >
                      <Plus size={14} color={colors.semantic.primaryForeground} />
                    </Pressable>
                  </View>
                </View>

                {/* OFF Duration Row */}
                <Text className="text-sm font-bold text-foreground mt-4 mb-2">
                  OFF Duration
                </Text>
                <View className="flex-row items-center justify-between gap-2">
                  <View className="flex-1 flex-row items-center justify-between bg-brand-100 rounded-full p-1">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Decrease OFF minutes"
                      onPress={() => handleStepOffMin(-1)}
                      className="w-9 h-9 rounded-full bg-primary items-center justify-center active:opacity-80"
                    >
                      <Minus size={14} color={colors.semantic.primaryForeground} />
                    </Pressable>
                    <View className="flex-row items-center justify-center px-1">
                      <TextInput
                        value={offMinInputText}
                        onChangeText={(t) =>
                          handleChangeNum(t, 720, setOffMinInputText, setTempOffMinutes)
                        }
                        onBlur={() =>
                          handleBlurNum(offMinInputText, 5, 720, setOffMinInputText, setTempOffMinutes)
                        }
                        keyboardType="number-pad"
                        maxLength={3}
                        returnKeyType="done"
                        selectTextOnFocus
                        accessibilityLabel="OFF duration in minutes"
                        className="text-sm font-bold text-foreground text-right min-w-6 py-0"
                      />
                      <Text className="text-xs font-bold text-foreground ml-0.5">
                        m
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Increase OFF minutes"
                      onPress={() => handleStepOffMin(1)}
                      className="w-9 h-9 rounded-full bg-primary items-center justify-center active:opacity-80"
                    >
                      <Plus size={14} color={colors.semantic.primaryForeground} />
                    </Pressable>
                  </View>

                  <View className="flex-1 flex-row items-center justify-between bg-brand-100 rounded-full p-1">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Decrease OFF seconds"
                      onPress={() => handleStepOffSec(-5)}
                      className="w-9 h-9 rounded-full bg-primary items-center justify-center active:opacity-80"
                    >
                      <Minus size={14} color={colors.semantic.primaryForeground} />
                    </Pressable>
                    <View className="flex-row items-center justify-center px-1">
                      <TextInput
                        value={offSecInputText}
                        onChangeText={(t) =>
                          handleChangeNum(t, 59, setOffSecInputText, setTempOffSeconds)
                        }
                        onBlur={() =>
                          handleBlurNum(offSecInputText, 0, 59, setOffSecInputText, setTempOffSeconds)
                        }
                        keyboardType="number-pad"
                        maxLength={2}
                        returnKeyType="done"
                        selectTextOnFocus
                        accessibilityLabel="OFF duration in seconds"
                        className="text-sm font-bold text-foreground text-right min-w-5 py-0"
                      />
                      <Text className="text-xs font-bold text-foreground ml-0.5">
                        s
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Increase OFF seconds"
                      onPress={() => handleStepOffSec(5)}
                      className="w-9 h-9 rounded-full bg-primary items-center justify-center active:opacity-80"
                    >
                      <Plus size={14} color={colors.semantic.primaryForeground} />
                    </Pressable>
                  </View>
                </View>

                {/* Cycle Summary */}
                <Text className="text-sm font-bold text-primary text-center mt-6">
                  {formatAerationCycle(
                    {
                      onMinutes: tempOnMinutes,
                      onSeconds: tempOnSeconds,
                      offMinutes: tempOffMinutes,
                      offSeconds: tempOffSeconds,
                    },
                    " - ",
                  )}
                </Text>

                {/* Modal Action */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Save and use custom mode"
                  onPress={handleSaveCustomSettings}
                  className="w-full min-h-12 rounded-full bg-primary items-center justify-center mt-5 active:opacity-85"
                >
                  <Text className="text-sm font-bold text-primary-foreground">
                    Save and use custom mode
                  </Text>
                </Pressable>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>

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
              Switch to manual aeration mode?
            </Text>
            <Text className="text-xs font-sans text-muted-foreground text-center mt-2 leading-4">
              Automatic aeration will pause and the air blower will start OFF so you can turn it ON or OFF manually anytime.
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
                onPress={guardPress(handleConfirmManualMode)}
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
