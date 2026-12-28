import { useState, useCallback, useMemo } from "react";
import { View, ScrollView, Pressable, Platform } from "react-native";
import { useLocalSearchParams, type Href } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Fan, ShowerHead } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { toast } from "burnt";
import { Text } from "@/components/ui/text";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { usePressGuard } from "@/hooks/use-press-guard";
import { deviceApi } from "@/api/device.api";
import { machineKeys, useMachines } from "@/hooks/use-machines";
import { useCompostBatches } from "@/hooks/use-batches";
import { useDynamicLayout } from "@/hooks";
import { colors } from "@/constants";
import { createLogger } from "@/lib/logger";
import {
  getCachedAerationConfig,
  setAerationConfig,
  setMoistureConfig,
} from "@/lib/aeration-storage";
import type { Machine } from "@/types";

const logger = createLogger("ManualOverridesScreen");

type OverrideKind = "aeration" | "moisture";

function isMachineManual(machine: Machine, kind: OverrideKind): boolean {
  const section = machine.configuration?.[kind] as
    | { mode?: unknown }
    | undefined;
  return section?.mode === "manual";
}

function isMachineManualOn(machine: Machine, kind: OverrideKind): boolean {
  const section = machine.configuration?.[kind] as
    | { mode?: unknown; manualOn?: unknown }
    | undefined;
  return section?.mode === "manual" && section?.manualOn === true;
}

export default function ManualOverridesScreen() {
  const { kind: rawKind } = useLocalSearchParams<{ kind?: string }>();
  const kind: OverrideKind = rawKind === "moisture" ? "moisture" : "aeration";
  const router = useSafeRouter();
  const queryClient = useQueryClient();
  const guardPress = usePressGuard();
  const { headerPaddingTop, stackScrollPadding } = useDynamicLayout();
  const { data: machines = [] } = useMachines();
  const { data: batches = [] } = useCompostBatches();
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const activeMachineIds = useMemo(
    () =>
      new Set(
        batches
          .filter((batch) => batch.status === "active")
          .map((batch) => batch.machineId),
      ),
    [batches],
  );

  const manualMachines = useMemo(
    () =>
      machines.filter(
        (machine) =>
          !machine.removedAt &&
          activeMachineIds.has(machine.id) &&
          isMachineManual(machine, kind),
      ),
    [activeMachineIds, kind, machines],
  );

  const handleToggle = useCallback(
    async (machine: Machine, nextOn: boolean) => {
      if (submittingId || machine.status === "offline") return;
      if (Platform.OS !== "web") {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }

      setSubmittingId(machine.id);
      try {
        await deviceApi.sendCommand(machine.macAddress, {
          action: kind === "moisture" ? "MOISTURE_CONFIG" : "AERATION_CONFIG",
          payload: { mode: "manual", manualOn: nextOn },
        });

        if (kind === "moisture") {
          await setMoistureConfig(machine.id, {
            mode: "manual",
            manualOn: nextOn,
          });
        } else {
          const prev = getCachedAerationConfig(machine.id);
          await setAerationConfig(machine.id, {
            ...prev,
            mode: "manual",
            manualOn: nextOn,
          });
        }

        await Promise.all([
          queryClient.invalidateQueries({ queryKey: machineKeys.all }),
          queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        ]);

        const label = kind === "moisture" ? "Sprinkler" : "Aeration";
        toast({
          title: `${label} ${nextOn ? "Turned On" : "Turned Off"}`,
          message: `${machine.name} is still in manual mode.`,
          preset: "done",
        });
        logger.info("Toggled manual override from list", {
          machineId: machine.id,
          kind,
          manualOn: nextOn,
        });
      } catch (err) {
        logger.warn("Failed to toggle manual override from list", {
          err,
          machineId: machine.id,
          kind,
        });
        toast({
          title: "Update Failed",
          message: "Could not update manual actuator state. Please try again.",
          preset: "error",
        });
      } finally {
        setSubmittingId(null);
      }
    },
    [kind, queryClient, submittingId],
  );

  const title =
    kind === "moisture"
      ? "Manual Moisture Management Machines"
      : "Manual Aeration Machines";
  const IconComponent = kind === "moisture" ? ShowerHead : Fan;

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{
          paddingTop: Math.max(headerPaddingTop, 24),
          paddingBottom: stackScrollPadding,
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
                router.replace("/(app)/(tabs)/machines");
              }
            }}
            accessibilityRole="button"
            accessibilityLabel="Back"
            className="min-h-12 min-w-12 items-center justify-center -ml-3 active:opacity-75"
          >
            <ChevronLeft size={24} color={colors.semantic.foreground} />
          </Pressable>
          <Text className="text-base font-bold text-foreground ml-1 flex-1">
            {title}
          </Text>
        </View>

        {manualMachines.length === 0 ? (
          <View className="rounded-2xl border border-border bg-card p-6 items-center">
            <Text className="text-sm font-bold text-foreground text-center">
              No machines in manual mode
            </Text>
            <Text className="text-xs font-sans text-muted-foreground text-center mt-1">
              All machines are running automated {kind} schedules.
            </Text>
          </View>
        ) : (
          <View className="gap-3">
            {manualMachines.map((machine) => {
              const isBusy = submittingId === machine.id;
              const isOn = isMachineManualOn(machine, kind);
              const isOffline = machine.status === "offline";
              const settingsPathname =
                kind === "moisture"
                  ? "/(app)/machines/[id]/moisture-settings"
                  : "/(app)/machines/[id]/aeration-settings";
              return (
                <Pressable
                  key={machine.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${kind} settings for ${machine.name}`}
                  onPress={guardPress(() =>
                    router.push({
                      pathname: settingsPathname,
                      params: { id: machine.id },
                    } as unknown as Href),
                  )}
                  className="rounded-2xl border border-border bg-card px-4 py-3.5 flex-row items-center justify-between active:opacity-85"
                >
                  <View className="flex-row items-center gap-3 flex-1 pr-3">
                    <IconComponent size={20} color={colors.semantic.foreground} />
                    <Text
                      className="text-sm font-bold text-foreground flex-1"
                      numberOfLines={1}
                    >
                      {machine.name}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: isOffline || submittingId !== null }}
                    accessibilityLabel={
                      isOffline
                        ? `${machine.name} is offline`
                        : `${isOn ? "Turn off" : "Turn on"} ${kind} for ${machine.name}`
                    }
                    disabled={submittingId !== null || isOffline}
                    onPress={guardPress(() => handleToggle(machine, !isOn))}
                    className={`min-h-10 px-5 rounded-full items-center justify-center ${
                      isOffline
                        ? "bg-neutral-200 opacity-60"
                        : isOn
                          ? "bg-destructive active:opacity-80"
                          : "bg-primary active:opacity-80"
                    } ${isBusy ? "opacity-60" : ""}`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        isOffline ? "text-muted-foreground" : "text-white"
                      }`}
                    >
                      {isOffline ? "Offline" : isOn ? "Turn off" : "Turn on"}
                    </Text>
                  </Pressable>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
