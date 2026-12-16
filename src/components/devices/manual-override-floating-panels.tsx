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
import { useDynamicLayout } from "@/hooks";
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
  "(auth)",
];

function isManualMode(machine: Machine, kind: OverrideKind): boolean {
  const section = machine.configuration?.[kind] as
    | { mode?: unknown }
    | undefined;
  return section?.mode === "manual";
}

export function ManualOverrideFloatingPanels() {
  const pathname = usePathname();
  const segments = useSegments();
  const router = useSafeRouter();
  const queryClient = useQueryClient();
  const guardPress = usePressGuard();
  const { insets, tabBarHeight } = useDynamicLayout();
  const { data: machines = [] } = useMachines();
  const [turningOffKind, setTurningOffKind] = useState<OverrideKind | null>(null);

  const isHiddenRoute = useMemo(() => {
    const segList = segments as string[];
    if (
      segList.some((seg) => HIDDEN_ROUTE_SEGMENTS.includes(seg)) ||
      pathname.includes("/batch/new") ||
      pathname.includes("/machine-registration") ||
      pathname.includes("/profile") ||
      pathname.includes("/collect") ||
      pathname.includes("/manual-overrides")
    ) {
      return true;
    }
    return false;
  }, [pathname, segments]);

  const aerationManual = useMemo(
    () =>
      machines.filter(
        (machine) => !machine.removedAt && isManualMode(machine, "aeration"),
      ),
    [machines],
  );

  const moistureManual = useMemo(
    () =>
      machines.filter(
        (machine) => !machine.removedAt && isManualMode(machine, "moisture"),
      ),
    [machines],
  );

  useEffect(() => {
    void syncManualOverrideOsNotifications(machines);
  }, [machines]);

  const handleTurnOffSingle = useCallback(
    async (machine: Machine, kind: OverrideKind) => {
      if (turningOffKind) return;
      if (Platform.OS !== "web") {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }

      setTurningOffKind(kind);
      try {
        await deviceApi.sendCommand(machine.macAddress, {
          action: kind === "moisture" ? "MOISTURE_CONFIG" : "AERATION_CONFIG",
          payload: { mode: "default" },
        });

        if (kind === "moisture") {
          await setMoistureConfig(machine.id, { mode: "default" });
        } else {
          const prev = getCachedAerationConfig(machine.id);
          await setAerationConfig(machine.id, { ...prev, mode: "default" });
        }

        await Promise.all([
          queryClient.invalidateQueries({ queryKey: machineKeys.all }),
          queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        ]);

        toast({
          title: "Manual Mode Turned Off",
          message: `${machine.name} returned to default mode.`,
          preset: "done",
        });
        logger.info("Turned off manual override from floating panel", {
          machineId: machine.id,
          kind,
        });
      } catch (err) {
        logger.warn("Failed to turn off manual override from floating panel", {
          err,
          machineId: machine.id,
          kind,
        });
        toast({
          title: "Update Failed",
          message: "Could not turn off manual mode. Please try again.",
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

        return (
          <View
            key={kind}
            className="rounded-2xl bg-card border border-border px-4 py-3 flex-row items-center justify-between shadow-sm"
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
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Turn off ${kind} manual mode for ${singleMachine.name}`}
                disabled={turningOffKind !== null}
                onPress={guardPress(() =>
                  handleTurnOffSingle(singleMachine, kind),
                )}
                className={`min-h-9 px-4 rounded-full bg-destructive items-center justify-center active:opacity-80 ${
                  isBusy ? "opacity-60" : ""
                }`}
              >
                <Text className="text-xs font-bold text-white">Turn off</Text>
              </Pressable>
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
          </View>
        );
      })}
    </View>
  );
}
