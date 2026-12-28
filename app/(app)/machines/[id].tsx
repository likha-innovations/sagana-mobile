import { useCallback, useState, useEffect, useRef } from "react";
import {
  View,
  ScrollView,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { Text } from "@/components/ui/text";
import { useFocusEffect, useLocalSearchParams, type Href } from "expo-router";
import { useSafeRouter } from "@/hooks/use-safe-router";
import {
  ChevronLeft,
  ChevronRight,
  Radio,
  RadioOff,
  Settings,
  Clock,
  Fan,
  ShowerHead,
  Thermometer,
  Droplets,
  Wind,
  Cloud,
} from "lucide-react-native";
import { format, parseISO } from "date-fns";
import { useMachine, useMachineOverview } from "@/hooks/use-machines";
import { useActiveBatch } from "@/hooks/use-batches";
import { useDynamicLayout } from "@/hooks";
import { colors } from "@/constants";
import { formatTimeAgo } from "@/lib/utils";
import { getMachineState, formatCountdownSeconds } from "@/lib/machine-overview";
import { createLogger } from "@/lib/logger";
import { CompostIcon } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { FeedstockGrid } from "@/components/history/feedstock-grid";
import { HistoryState } from "@/components/history/history-state";
import { QuickActionButton } from "@/components/dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { SensorStatCard } from "@/components/devices/sensor-stat-card";

const logger = createLogger("MachineDetailsScreen");

function AutomationTimerText({
  targetEndTime,
  fallbackUntil,
  serverOffsetMs,
  color,
  disconnected,
}: {
  targetEndTime?: string | null;
  fallbackUntil?: string;
  serverOffsetMs?: number;
  color: string;
  disconnected?: boolean;
}) {
  const [displayText, setDisplayText] = useState<string>(
    disconnected ? "--" : (fallbackUntil ?? "--"),
  );
  const activeTargetMsRef = useRef<number | null>(null);
  const serverOffsetMsRef = useRef<number>(serverOffsetMs ?? 0);

  // Retain calibrated server clock offset arrived with HTTP response
  useEffect(() => {
    serverOffsetMsRef.current = serverOffsetMs ?? 0;
  }, [serverOffsetMs]);

  // Target timestamp tracking
  useEffect(() => {
    if (disconnected || !targetEndTime) {
      activeTargetMsRef.current = null;
      setDisplayText(disconnected ? "--" : (fallbackUntil ?? "--"));
      return;
    }

    const newTargetMs = new Date(targetEndTime).getTime();
    if (Number.isNaN(newTargetMs)) {
      activeTargetMsRef.current = null;
      setDisplayText(fallbackUntil ?? "--");
      return;
    }

    activeTargetMsRef.current = newTargetMs;
  }, [targetEndTime, fallbackUntil, disconnected]);

  // Local monotonic 1-second countdown synchronized to server/machine time
  useEffect(() => {
    if (disconnected) {
      setDisplayText("--");
      return;
    }

    const tick = () => {
      if (activeTargetMsRef.current === null) {
        setDisplayText(fallbackUntil ?? "--");
        return;
      }
      const syncedNow = Date.now() + serverOffsetMsRef.current;
      const diffSec = Math.max(
        0,
        Math.round((activeTargetMsRef.current - syncedNow) / 1000),
      );
      if (diffSec <= 0) {
        setDisplayText("0:00");
      } else {
        setDisplayText(formatCountdownSeconds(diffSec));
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [fallbackUntil, disconnected]);

  return (
    <Text
      className="font-bold text-lg text-right"
      style={{
        color,
        fontVariant: ["tabular-nums"],
      }}
    >
      {displayText}
    </Text>
  );
}

let machineDetailScrollView: ScrollView | null = null;
let lastScrolledSensorKey = "";

export default function MachineDetailsDashboard() {
  const { id, section } = useLocalSearchParams<{ id: string; section?: string }>();
  const router = useSafeRouter();
  const scrollKey = `${id}:${section ?? ""}`;
  if (section !== "sensors") {
    lastScrolledSensorKey = "";
  }
  const { headerPaddingTop, scrollPaddingBottom } = useDynamicLayout();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 360 || fontScale > 1.2;
  const machineQuery = useMachine(id);
  const batchQuery = useActiveBatch(id);
  const overviewQuery = useMachineOverview(id);
  useFocusEffect(
    useCallback(() => {
      logger.screen("Machine Details", { id });
    }, [id]),
  );
  const machine = machineQuery.data;
  const batch = batchQuery.data ?? null;
  const overview =
    overviewQuery.data?.batchId === batch?.id
      ? overviewQuery.data
      : null;
  const pending =
    machineQuery.isPending || batchQuery.isPending || overviewQuery.isPending;
  const failed =
    machineQuery.isError || batchQuery.isError || overviewQuery.isError;
  const retrying =
    machineQuery.isFetching ||
    batchQuery.isFetching ||
    overviewQuery.isFetching;
  const retry = () => {
    void Promise.all([
      machineQuery.refetch(),
      batchQuery.refetch(),
      overviewQuery.refetch(),
    ]);
  };
  const state = machine
    ? getMachineState(machine, batch)
    : { vacant: true, disconnected: false };
  const days = batch
    ? Math.max(
        0,
        Math.floor((Date.now() - Date.parse(batch.startDate)) / 86400000),
      )
    : 0;
  const phaseName = batch?.compostingPhases?.findLast((item) => item.status === "active")?.phaseName;
  const phaseIndex = ["mesophilic", "thermophilic", "cooling"].findIndex((name) => phaseName?.toLowerCase().includes(name));
  const phase = phaseIndex < 0 ? null : phaseIndex;
  const latestPrediction = batch?.latestPrediction ?? null;
  const remainingDaysText =
    phase === 2 &&
    !latestPrediction?.isStabilized &&
    latestPrediction?.estimatedCoolingDaysRemaining != null
      ? latestPrediction.estimatedCoolingDaysRemaining < 1
        ? `~${latestPrediction.estimatedCoolingDaysRemaining.toFixed(1)} days remaining`
        : `~${Math.ceil(latestPrediction.estimatedCoolingDaysRemaining)} days remaining`
      : null;
  return (
    <View className="flex-1 bg-background">
      <View
        className="flex-row items-center gap-2 px-4 pb-8"
        style={{ paddingTop: Math.max(headerPaddingTop, 48) }}
      >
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
          className="min-h-12 min-w-12 items-center justify-center -ml-3"
        >
          <ChevronLeft size={24} color={colors.semantic.foreground} />
        </Pressable>
        <Text className="flex-1 text-base font-bold text-foreground">
          {machine?.name ?? "Machine"}
        </Text>
        {machine && (
          <>
            <View
              accessible
              accessibilityLabel={
                state.disconnected
                  ? "Machine disconnected"
                  : "Machine connected"
              }
            >
              {state.disconnected ? (
                <RadioOff size={24} color={colors.red[500]} />
              ) : (
                <Radio size={24} color={colors.brand[500]} />
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Machine settings"
              className="min-h-12 min-w-12 items-center justify-center"
              onPress={() =>
                router.push({
                  pathname: "/(app)/machines/[id]/settings",
                  params: { id },
                })
              }
            >
              <Settings size={24} color={colors.semantic.foreground} />
            </Pressable>
          </>
        )}
      </View>
      <ScrollView
        ref={(el) => {
          if (!el) {
            lastScrolledSensorKey = "";
          }
          machineDetailScrollView = el;
        }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 16,
          paddingBottom: scrollPaddingBottom,
          gap: 32,
        }}
      >
        {failed && (
          <HistoryState
            message={
              machineQuery.error?.message === "Machine not found"
                ? "This machine could not be found."
                : "Could not refresh machine details."
            }
            retrying={retrying}
            onRetry={retry}
          />
        )}
        {pending && !failed ? (
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityState={{ busy: true }}
            accessibilityLabel="Loading machine details"
            className="gap-3"
          >
            <Skeleton className="h-32.5 rounded-2xl" />
            <View className="flex-row gap-3">
              <Skeleton className="flex-1 h-24 rounded-2xl" />
              <Skeleton className="flex-1 h-24 rounded-2xl" />
            </View>
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-48 rounded-2xl" />
          </View>
        ) : (
          machine &&
          batchQuery.data !== undefined &&
          (state.vacant ? (
            <View className="flex-1 items-center justify-center">
              <EmptyState
                message="This machine is vacant."
                action={
                  <Pressable
                    disabled={state.disconnected}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: state.disconnected }}
                    onPress={() =>
                      router.push({
                        pathname: "/(app)/batch/new",
                        params: { machineId: id },
                      })
                    }
                    className={`h-11 px-6 rounded-full border border-primary items-center justify-center ${state.disconnected ? "opacity-60" : "active:opacity-85"}`}
                  >
                    <Text className="font-bold text-sm text-primary">
                      Start a new batch
                    </Text>
                  </Pressable>
                }
              />
            </View>
          ) : (
            batch && (
              <>
                <View className="gap-3">
                  <View
                    style={{ opacity: state.disconnected ? 0.55 : 1 }}
                    className="rounded-[14px] bg-primary p-6 gap-6"
                  >
                    <View className="flex-row flex-wrap items-center gap-3">
                      <CompostIcon
                        size={24}
                        color={colors.semantic.primaryForeground}
                      />
                      <View className="flex-1 gap-1">
                        <Text className="font-bold text-sm text-primary-foreground">
                          {latestPrediction?.isStabilized
                            ? "Ready to harvest"
                            : "Batch is composting.."}
                        </Text>
                        <Text className="font-sans text-xs text-primary-foreground">
                          {phase === null
                            ? "Phase unavailable"
                            : [
                                "Mesophilic Phase",
                                "Thermophilic Phase",
                                "Cooling Phase",
                              ][phase]}
                          {remainingDaysText ? ` (${remainingDaysText})` : ""}
                        </Text>
                      </View>
                      <Text className="font-sans text-xs text-primary-foreground">
                        {formatTimeAgo(machine.latestReadings?.updatedAt)}
                      </Text>
                    </View>
                    <View className="flex-row items-center">
                      {[0, 1, 2].map((step) => (
                        <View
                          key={step}
                          className={
                            step < 2
                              ? "flex-1 flex-row items-center"
                              : "flex-row items-center"
                          }
                        >
                          <View
                            className="h-4.5 w-4.5 rounded-full bg-primary-foreground"
                            style={{
                              opacity:
                                phase !== null && step <= phase ? 1 : 0.3,
                            }}
                          />
                          {step < 2 && (
                            <View
                              className="flex-1 h-[2px] bg-primary-foreground"
                              style={{ opacity: phase !== null && step < phase ? 1 : 0.3 }}
                            />
                          )}
                        </View>
                      ))}
                    </View>
                  </View>
                  <View className={stacked ? "gap-3" : "flex-row gap-3"}>
                    {[
                      { value: `${days} Days`, label: "Composting" },
                      {
                        value:
                          overview?.currentWeight == null
                            ? "--"
                            : `${overview.currentWeight} kg`,
                        label: "Current batch weight",
                      },
                    ].map((stat) => (
                      <View
                        key={stat.label}
                        className="flex-1 rounded-2xl border border-border p-6 items-center gap-2"
                      >
                        <Text className="text-xl font-bold text-foreground">
                          {stat.value}
                        </Text>
                        <Text className="text-xs font-sans text-center text-foreground">
                          {stat.label}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <View className="rounded-2xl border border-border p-6 gap-3">
                    {[
                      ["Batch ID", batch.id],
                      ["Machine used", machine.name],
                      ["Initial feedstock weight", `${batch.totalWeight} kg`],
                      [
                        "Started on",
                        format(parseISO(batch.startDate), "MMMM d, yyyy"),
                      ],
                    ].map(([label, value]) => (
                      <View
                        key={label}
                        className={
                          stacked ? "gap-1" : "flex-row justify-between gap-4"
                        }
                      >
                        <Text className="flex-1 text-sm font-sans text-foreground">
                          {label}
                        </Text>
                        <Text
                          className={`flex-1 text-sm font-bold text-foreground ${stacked ? "" : "text-right"}`}
                        >
                          {value}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <Pressable
                    disabled={state.disconnected}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: state.disconnected }}
                    accessibilityLabel={
                      state.disconnected
                        ? "Finish and collect compost batch (disabled while machine is offline)"
                        : "Finish and collect compost batch"
                    }
                    onPress={() =>
                      router.push({
                        pathname: "/(app)/machines/[id]/collect",
                        params: { id, mode: "collect" },
                      })
                    }
                    className={`min-h-12 rounded-full bg-secondary px-5 py-3 items-center justify-center ${
                      state.disconnected ? "opacity-50" : "active:opacity-85"
                    }`}
                  >
                    <Text className="text-sm text-center font-bold text-foreground">
                      Finish and collect compost batch
                    </Text>
                    {state.disconnected && (
                      <Text className="text-xs text-center font-sans text-muted-foreground mt-0.5">
                        Connect the machine to collect
                      </Text>
                    )}
                  </Pressable>
                </View>
                <View
                  className="gap-3"
                  onLayout={(e) => {
                    if (section === "sensors" && lastScrolledSensorKey !== scrollKey) {
                      lastScrolledSensorKey = scrollKey;
                      machineDetailScrollView?.scrollTo({
                        y: Math.max(0, e.nativeEvent.layout.y - 8),
                        animated: true,
                      });
                    }
                  }}
                >
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <Text className="text-base font-bold text-foreground">Live Sensor Readings</Text>
                    <Pressable
                      className="min-h-12 justify-center"
                      accessibilityRole="button"
                      onPress={() => router.push({ pathname: "/(app)/machines/[id]/sensors-history", params: { id } })}
                    >
                      <Text className="font-bold text-sm text-primary">View history</Text>
                    </Pressable>
                  </View>
                  <View className="flex-row flex-wrap gap-3" style={{ opacity: state.disconnected ? 0.55 : 1 }}>
                    {[
                      { label: "Temperature", icon: Thermometer, color: colors.sensors.temperature, value: machine.latestReadings?.temperature, unit: "°C" },
                      { label: "Moisture", icon: Droplets, color: colors.sensors.moisture, value: machine.latestReadings?.moisture, unit: "%" },
                      { label: "Oxygen", icon: Wind, color: colors.sensors.oxygen, value: machine.latestReadings?.oxygen, unit: "%" },
                      { label: "Carbon Dioxide", icon: Cloud, color: colors.sensors.carbonDioxide, value: machine.latestReadings?.co2, unit: " ppm" },
                    ].map((sensor) => (
                      <SensorStatCard key={sensor.label} icon={sensor.icon} iconColor={sensor.value == null ? colors.gray.textIcon : sensor.color} value={sensor.value == null ? "--" : `${sensor.value}${sensor.unit}`} label={sensor.label} />
                    ))}
                  </View>

                  {machine.latestReadings?.details && (
                    <View className="gap-3" style={{ opacity: state.disconnected ? 0.55 : 1 }}>
                      <View className="bg-card rounded-2xl border border-border p-4 gap-3">
                        <View className="flex-row items-center gap-2">
                          <Thermometer size={18} color={colors.sensors.temperature} strokeWidth={1.75} />
                          <Text className="text-sm font-bold text-foreground">Temperature Placement</Text>
                        </View>
                        <View className="flex-row flex-wrap gap-3">
                          {[
                            { label: "Left", value: machine.latestReadings.details.temperature.left, unit: "°C" },
                            { label: "Middle", value: machine.latestReadings.details.temperature.middle, unit: "°C" },
                            { label: "Right", value: machine.latestReadings.details.temperature.right, unit: "°C" },
                            {
                              label:
                                machine.latestReadings.details.ambient.humidity != null
                                  ? `Ambient (${machine.latestReadings.details.ambient.humidity}% RH)`
                                  : "Ambient",
                              value: machine.latestReadings.details.ambient.temperature,
                              unit: "°C",
                            },
                          ].map((item) => (
                            <View key={item.label} className="w-[47%] flex-grow bg-background rounded-xl border border-border px-3 py-2.5 gap-0.5">
                              <Text className="text-xs font-sans text-muted-foreground">{item.label}</Text>
                              <Text
                                className="text-base font-bold"
                                style={{ color: item.value == null ? colors.gray.textIcon : colors.sensors.temperature }}
                              >
                                {item.value == null ? "--" : `${item.value}${item.unit}`}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>

                      <View className="bg-card rounded-2xl border border-border p-4 gap-3">
                        <View className="flex-row items-center gap-2">
                          <Droplets size={18} color={colors.sensors.moisture} strokeWidth={1.75} />
                          <Text className="text-sm font-bold text-foreground">Moisture Placement</Text>
                        </View>
                        <View className="flex-row gap-3">
                          {[
                            { label: "Left", value: machine.latestReadings.details.moisture.left },
                            { label: "Right", value: machine.latestReadings.details.moisture.right },
                          ].map((item) => (
                            <View key={item.label} className="flex-1 bg-background rounded-xl border border-border px-3 py-2.5 gap-0.5">
                              <Text className="text-xs font-sans text-muted-foreground">{item.label}</Text>
                              <Text
                                className="text-base font-bold"
                                style={{ color: item.value == null ? colors.gray.textIcon : colors.sensors.moisture }}
                              >
                                {item.value == null ? "--" : `${item.value}%`}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    </View>
                  )}

                  <UpdatedAt timestamp={machine.latestReadings?.updatedAt} disconnected={state.disconnected} />
                </View>
                <View className="gap-3">
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <Text className="text-base font-bold text-foreground">
                      Automations
                    </Text>
                    <Pressable
                      className="min-h-12 justify-center"
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname:
                            "/(app)/machines/[id]/automation-logs",
                          params: { id },
                        })
                      }
                    >
                      <Text className="font-bold text-sm text-primary">
                        View logs
                      </Text>
                    </Pressable>
                  </View>
                  {(["aeration", "sprinkler"] as const).map((kind) => {
                      const automation = overview?.automations.find((item) => item.kind === kind);
                      const configSection = overview?.configuration?.[
                        kind === "aeration" ? "aeration" : "moisture"
                      ] as { mode?: string; manualOn?: boolean } | undefined;
                      const isManual = configSection?.mode === "manual";
                      const manualEnabled = configSection?.manualOn === true;
                      const isEnabled = isManual
                        ? manualEnabled
                        : (automation?.enabled ?? false);
                      const Icon =
                        kind === "aeration" ? Fan : ShowerHead;
                      const color =
                        !state.disconnected && isEnabled
                          ? colors.brand[500]
                          : colors.gray.textIcon;
                      const isAeration = kind === "aeration";
                      const targetPathname = isAeration
                        ? "/(app)/machines/[id]/aeration-settings"
                        : "/(app)/machines/[id]/moisture-settings";
                      return (
                        <Pressable
                          key={kind}
                          style={{ opacity: state.disconnected ? 0.55 : 1 }}
                          onPress={() =>
                            router.push({
                              pathname: targetPathname,
                              params: { id },
                            } as unknown as Href)
                          }
                          accessibilityRole="button"
                          accessibilityLabel={
                            isAeration
                              ? "Aeration settings"
                              : "Moisture management settings"
                          }
                          className={`rounded-2xl border border-border p-5 gap-4 active:opacity-75 ${
                            stacked
                              ? ""
                              : "flex-row items-center justify-between"
                          }`}
                        >
                          <View className="flex-row items-center gap-4">
                            <Icon size={24} color={color} />
                            <View className="gap-0.5">
                              <Text className="font-bold text-sm text-foreground">
                                {kind === "aeration"
                                  ? "Aeration"
                                  : "Sprinkler"}
                              </Text>
                              <Text
                                className="font-sans text-xs"
                                style={{ color }}
                              >
                                {state.disconnected
                                  ? "Offline"
                                  : isManual
                                    ? (manualEnabled ? "Manual ON" : "Manual OFF")
                                    : automation
                                      ? (automation.enabled ? "On" : "Off")
                                      : "--"}
                              </Text>
                            </View>
                          </View>
                          <View className="flex-row items-center gap-3">
                            <View className="gap-0.5 items-end">
                              <Text className="font-sans text-xs text-muted-foreground">
                                {state.disconnected
                                  ? "Until"
                                  : isManual
                                    ? "Mode"
                                    : automation
                                      ? (automation.enabled ? "On until" : "Off until")
                                      : "Until"}
                              </Text>
                              {isManual && !state.disconnected ? (
                                <Text
                                  className="font-bold text-sm"
                                  style={{ color }}
                                >
                                  Manual
                                </Text>
                              ) : (
                                <View className="flex-row items-center gap-1.5">
                                  <Clock size={16} color={color} />
                                  <AutomationTimerText
                                    targetEndTime={automation?.targetEndTime}
                                    fallbackUntil={automation?.until}
                                    serverOffsetMs={overview?.serverOffsetMs}
                                    color={color}
                                    disconnected={state.disconnected}
                                  />
                                </View>
                              )}
                            </View>
                            <ChevronRight size={20} color={colors.semantic.foreground} />
                          </View>
                        </Pressable>
                      );
                    })}
                  <UpdatedAt
                    timestamp={overview?.recordedAt}
                    disconnected={state.disconnected}
                  />
                </View>
                <View className="gap-3">
                  <Text className="text-base font-bold text-foreground">
                    Feedstocks
                  </Text>
                  <FeedstockGrid feedstocks={batch.feedstocks} />
                </View>
              </>
            )
          ))
        )}
      </ScrollView>
    </View>
  );
}

function UpdatedAt({
  timestamp,
  disconnected,
}: {
  timestamp?: string;
  disconnected: boolean;
}) {
  const color = disconnected ? colors.red[500] : colors.gray.textIcon;
  return (
    <View className="flex-row items-center justify-center gap-2 py-1">
      <Clock size={18} color={color} />
      <Text className="text-sm font-sans" style={{ color }}>
        {disconnected ? "Last updated · " : ""}
        {timestamp ? formatTimeAgo(timestamp) : "No recorded update"}
      </Text>
    </View>
  );
}
