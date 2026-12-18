import { useState, useCallback, useMemo, useEffect } from "react";
import { View, Pressable, Platform } from "react-native";
import { usePathname, useSegments, type Href } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Fan, ShowerHead } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import { toast } from "burnt";
import { Text } from "@/components/ui/text";
import { useSafeRouter } from "@/hooks/use-safe-router";
import { usePressGuard } from "@/hooks/use-press-guard";
import { machineKeys, useMachines } from "@/hooks/use-machines";
import { useCompostBatches } from "@/hooks/use-batches";
import { useDynamicLayout } from "@/hooks";
import { useManualPanelHeight } from "@/hooks/use-tab-bar-height";
import { deviceApi } from "@/api/device.api";
import { colors } from "@/constants";
import { createLogger } from "@/lib/logger";
import {
  getCachedAerationConfig,
  setAerationConfig,
  setMoistureConfig,
} from "@/lib/aeration-storage";
import { syncManualOverrideOsNotifications } from "@/lib/notifications";
import type { Machine } from "@/types";

const logger = createLogger("ManualOverrideFloatingPanels");

type OverrideKind = "aeration" | "moisture";

const HIDDEN_ROUTE_SEGMENTS = [
  "profile",
  "machine-registration",
  "change-password",
  "collect",
  "manual-overrides",
  "aeration-settings",
  "moisture-settings",
  "(auth)",
];

function isManualMode(machine: Machine, kind: OverrideKind): boolean {
  const section = machine.configuration?.[kind] as
    | { mode?: unknown }
    | undefined;
  return section?.mode === "manual";
}

function isManualOn(machine: Machine, kind: OverrideKind): boolean {
  const section = machine.configuration?.[kind] as
    | { mode?: unknown; manualOn?: unknown }
    | undefined;
  return section?.mode === "manual" && section?.manualOn === true;
}

export function ManualOverrideFloatingPanels() {
  const pathname = usePathname();
  const segments = useSegments();
  const router = useSafeRouter();
  const queryClient = useQueryClient();
  const guardPress = usePressGuard();
  const { insets, tabBarHeight } = useDynamicLayout();
  const setManualPanelHeight = useManualPanelHeight((state) => state.setHeight);
  const { data: machines = [] } = useMachines();
  const { data: batches = [] } = useCompostBatches();
  const [turningOffKind, setTurningOffKind] = useState<OverrideKind | null>(null);

  const activeMachineIds = useMemo(
    () =>
      new Set(
        batches
          .filter((batch) => batch.status === "active")
          .map((batch) => batch.machineId),
      ),
    [batches],
  );

  const compostingMachines = useMemo(
    () =>
      machines.filter(
        (machine) => !machine.removedAt && activeMachineIds.has(machine.id),
      ),
    [activeMachineIds, machines],
  );

  const isHiddenRoute = useMemo(() => {
    const segList = segments as string[];
    if (
      segList.some((seg) => HIDDEN_ROUTE_SEGMENTS.includes(seg)) ||
      pathname.includes("/batch/new") ||
      pathname.includes("/machine-registration") ||
      pathname.includes("/profile") ||
      pathname.includes("/collect") ||
      pathname.includes("/manual-overrides") ||
      pathname.includes("/aeration-settings") ||
      pathname.includes("/moisture-settings")
    ) {
      return true;
    }
    return false;
  }, [pathname, segments]);

  const aerationManual = useMemo(
    () =>
      compostingMachines.filter((machine) =>
        isManualMode(machine, "aeration"),
      ),
    [compostingMachines],
  );

  const moistureManual = useMemo(
    () =>
      compostingMachines.filter((machine) =>
        isManualMode(machine, "moisture"),
      ),
    [compostingMachines],
  );

  useEffect(() => {
    void syncManualOverrideOsNotifications(compostingMachines);
  }, [compostingMachines]);

  const hasPanels =
    !isHiddenRoute &&
    (aerationManual.length > 0 || moistureManual.length > 0);

  useEffect(() => {
    if (!hasPanels) {
      setManualPanelHeight(0);
    }
  }, [hasPanels, setManualPanelHeight]);

  const handleToggleSingle = useCallback(
    async (machine: Machine, kind: OverrideKind, nextOn: boolean) => {
      if (turningOffKind || machine.status === "offline") return;
      if (Platform.OS !== "web") {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }

      setTurningOffKind(kind);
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
        logger.info("Toggled manual override from floating panel", {
          machineId: machine.id,
          kind,
          manualOn: nextOn,
        });
      } catch (err) {
        logger.warn("Failed to toggle manual override from floating panel", {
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
        setTurningOffKind(null);
      }
    },
    [queryClient, turningOffKind],
  );

  if (isHiddenRoute) return null;
  if (aerationManual.length === 0 && moistureManual.length === 0) return null;

  const isTabScreen = (segments as string[]).includes("(tabs)");
  const bottomOffset = isTabScreen
    ? tabBarHeight + 12
    : Math.max(insets.bottom, 16) + 12;

  const panels: {
    kind: OverrideKind;
    list: Machine[];
    subtitle: string;
  }[] = [];

  if (aerationManual.length > 0) {
    panels.push({
      kind: "aeration",
      list: aerationManual,
      subtitle: "Aeration is in manual mode",
    });
  }
  if (moistureManual.length > 0) {
    panels.push({
      kind: "moisture",
      list: moistureManual,
      subtitle: "Moisture is in manual mode",
    });
  }

  return (
    <View
      pointerEvents="box-none"
      onLayout={(e) => {
        setManualPanelHeight(Math.ceil(e.nativeEvent.layout.height));
      }}
      style={{
        position: "absolute",
        left: 16,
        right: 16,
        bottom: bottomOffset,
        zIndex: 40,
      }}
      className="gap-2.5"
    >
      {panels.map(({ kind, list, subtitle }) => {
        const isSingle = list.length === 1;
        const singleMachine = list[0];
        const IconComponent = kind === "moisture" ? ShowerHead : Fan;
        const title = isSingle
          ? singleMachine.name
          : `${list.length} machines`;
        const isBusy = turningOffKind === kind;

        const settingsPathname =
          kind === "moisture"
            ? "/(app)/machines/[id]/moisture-settings"
            : "/(app)/machines/[id]/aeration-settings";

        return (
          <Pressable
            key={kind}
            accessibilityRole="button"
            accessibilityLabel={
              isSingle
                ? `Open ${kind} settings for ${singleMachine.name}`
                : `View all ${kind} manual machines`
            }
            onPress={guardPress(() => {
              if (isSingle) {
                router.push({
                  pathname: settingsPathname,
                  params: { id: singleMachine.id },
                } as unknown as Href);
              } else {
                router.push({
                  pathname: "/(app)/machines/manual-overrides",
                  params: { kind },
                } as unknown as Href);
              }
            })}
            className="rounded-2xl bg-card border border-border px-4 py-3 flex-row items-center justify-between shadow-sm active:opacity-90"
          >
            <View className="flex-row items-center gap-3 flex-1 pr-3">
              <IconComponent size={20} color={colors.semantic.foreground} />
              <View className="flex-1">
                <Text
                  className="text-xs font-bold text-foreground"
                  numberOfLines={1}
                >
                  {title}
                </Text>
                <Text
                  className="text-xs font-sans text-muted-foreground mt-0.5"
                  numberOfLines={1}
                >
                  {subtitle}
                </Text>
              </View>
            </View>

            {isSingle ? (
              (() => {
                const singleOn = isManualOn(singleMachine, kind);
                const isOffline = singleMachine.status === "offline";
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: isOffline || turningOffKind !== null }}
                    accessibilityLabel={
                      isOffline
                        ? `${singleMachine.name} is offline`
                        : `${singleOn ? "Turn off" : "Turn on"} ${kind} for ${singleMachine.name}`
                    }
                    disabled={turningOffKind !== null || isOffline}
                    onPress={guardPress(() =>
                      handleToggleSingle(singleMachine, kind, !singleOn),
                    )}
                    className={`min-h-9 px-4 rounded-full items-center justify-center ${
                      isOffline
                        ? "bg-neutral-200 opacity-60"
                        : singleOn
                          ? "bg-destructive active:opacity-80"
                          : "bg-primary active:opacity-80"
                    } ${isBusy ? "opacity-60" : ""}`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        isOffline ? "text-muted-foreground" : "text-white"
                      }`}
                    >
                      {isOffline ? "Offline" : singleOn ? "Turn off" : "Turn on"}
                    </Text>
                  </Pressable>
                );
              })()
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`View all ${kind} manual machines`}
                onPress={guardPress(() =>
                  router.push({
                    pathname: "/(app)/machines/manual-overrides",
                    params: { kind },
                  } as unknown as Href),
                )}
                className="min-h-9 px-4 rounded-full bg-neutral-200 items-center justify-center active:opacity-80"
              >
                <Text className="text-xs font-bold text-foreground">
                  View all
                </Text>
              </Pressable>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
