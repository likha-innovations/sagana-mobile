import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { View, Pressable, useWindowDimensions } from "react-native";
import { Text } from "@/components/ui/text";
import {
  ChevronRight,
  Radio,
  RadioOff,
  Thermometer,
  Droplets,
  Wind,
  Cloud,
  History,
} from "lucide-react-native";
import { CompostIcon } from "@/components/icons";
import { colors } from "@/constants";
import type { CompostBatch } from "@/types/batch";
import { getMachineState } from "@/lib/machine-overview";
import type { Machine } from "@/types/machine";
import { formatTimeAgo } from "@/lib/utils";
import { usePressGuard } from "@/hooks/use-press-guard";

interface MachineCardProps {
  machine: Machine;
  activeBatch: CompostBatch | null;
  onPress: () => void;
  onSensorPress?: () => void;
}

export function MachineCard({
  machine,
  activeBatch,
  onPress,
  onSensorPress,
}: MachineCardProps) {
  const palette = useThemeColors();
  const { t, label: display, language } = useAppTranslation();
  const { width, fontScale } = useWindowDimensions();
  const guardPress = usePressGuard();
  const guardedOnPress = guardPress(onPress);
  const guardedOnSensorPress = onSensorPress ? guardPress(onSensorPress) : undefined;
  const wrapSensors = language === "tl" || width < 360 || fontScale > 1.2;
  const { vacant: isVacant, disconnected: isOffline } = getMachineState(
    machine,
    activeBatch,
  );
  const showOfflineWarning = isOffline && !isVacant;
  const temp =
    isVacant || machine.latestReadings?.temperature == null
      ? "--"
      : `${machine.latestReadings.temperature}°C`;
  const moisture =
    isVacant || machine.latestReadings?.moisture == null
      ? "--"
      : `${machine.latestReadings.moisture}%`;
  const o2 =
    isVacant || machine.latestReadings?.oxygen == null
      ? "--"
      : `${machine.latestReadings.oxygen}%`;
  const co2 =
    isVacant || machine.latestReadings?.co2 == null
      ? "--"
      : `${machine.latestReadings.co2} ppm`;

  const tempColor = temp === "--"
    ? palette.muted
    : colors.sensors.temperature;
  const moistureColor = moisture === "--"
    ? palette.muted
    : colors.sensors.moisture;
  const o2Color = o2 === "--" ? palette.muted : colors.sensors.oxygen;
  const co2Color = co2 === "--"
    ? palette.muted
    : colors.sensors.carbonDioxide;

  const phaseName = activeBatch?.compostingPhases?.findLast((item) => item.status === "active")?.phaseName;
  const phaseText = isVacant
    ? "Vacant"
    : activeBatch?.latestPrediction?.isStabilized
      ? "Ready to harvest"
      : phaseName || "Composting";
  const phaseColorClass = isVacant ? "text-muted-foreground" : "text-brand-accent";
  const phaseIconColor = isVacant ? palette.muted : palette.accent;
  const timeAgo = isVacant ? "--" : formatTimeAgo(machine.latestReadings?.updatedAt);
  const SensorTile = onSensorPress ? Pressable : View;

  return (
    <Pressable
      onPress={guardedOnPress}
      accessibilityRole="button"
      accessibilityLabel={t(isOffline ? "common.openOffline" : "common.openMachine", { machine: machine.name })}
      className="bg-card rounded-2xl border border-border px-4 py-6"
    >
      {/* Header */}
      <View className="flex-row items-center justify-between mb-4">
        <View className="flex-1 flex-row items-center gap-3">
          {isOffline ? (
            <RadioOff size={20} color={colors.red[500]} />
          ) : (
            <Radio size={20} color={palette.accent} />
          )}
          <Text
            numberOfLines={2}
            ellipsizeMode="tail"
            className="flex-1 text-sm font-bold text-foreground"
          >
            {machine.name}
          </Text>
        </View>
        <ChevronRight
          size={20}
          color={palette.icon}
          strokeWidth={2}
        />
      </View>

      {/* Sensor Grid */}
      <View
        className={`flex-row flex-wrap justify-between mb-4 gap-2 ${isOffline ? "opacity-60" : ""}`}
      >
        {/* Temp */}
        <SensorTile
          onPress={guardedOnSensorPress}
          accessibilityRole={onSensorPress ? "button" : undefined}
          accessibilityLabel={onSensorPress ? t("machines.temperatureReadings", { machine: machine.name }) : undefined}
          style={{ flexBasis: wrapSensors ? "47%" : 0, flexGrow: 1 }}
          className="min-h-25 items-center justify-center border border-border rounded-lg px-1 py-3"
        >
          <Thermometer size={24} color={tempColor} className="mb-2" />
          <Text
            className="text-sm font-bold text-center"
            style={{ color: tempColor }}
          >
            {temp}
          </Text>
          <Text
            className="text-xs font-sans text-foreground mt-0.5 text-center"
          >
            {t('machines.temp')}
          </Text>
        </SensorTile>

        {/* Moisture */}
        <SensorTile
          onPress={guardedOnSensorPress}
          accessibilityRole={onSensorPress ? "button" : undefined}
          accessibilityLabel={onSensorPress ? t("machines.moistureReadings", { machine: machine.name }) : undefined}
          style={{ flexBasis: wrapSensors ? "47%" : 0, flexGrow: 1 }}
          className="min-h-25 items-center justify-center border border-border rounded-lg px-1 py-3"
        >
          <Droplets size={24} color={moistureColor} className="mb-2" />
          <Text
            className="text-sm font-bold text-center"
            style={{ color: moistureColor }}
          >
            {moisture}
          </Text>
          <Text
            className="text-xs font-sans text-foreground mt-0.5 text-center"
          >
            {t('machines.moisture')}
          </Text>
        </SensorTile>

        {/* O2 */}
        <SensorTile
          onPress={guardedOnSensorPress}
          accessibilityRole={onSensorPress ? "button" : undefined}
          accessibilityLabel={onSensorPress ? t("machines.oxygenReadings", { machine: machine.name }) : undefined}
          style={{ flexBasis: wrapSensors ? "47%" : 0, flexGrow: 1 }}
          className="min-h-25 items-center justify-center border border-border rounded-lg px-1 py-3"
        >
          <Wind size={24} color={o2Color} className="mb-2" />
          <Text
            className="text-sm font-bold text-center"
            style={{ color: o2Color }}
          >
            {o2}
          </Text>
          <Text
            className="text-xs font-sans text-foreground mt-0.5 text-center"
          >
            {t('machines.o2')}
          </Text>
        </SensorTile>

        {/* CO2 */}
        <SensorTile
          onPress={guardedOnSensorPress}
          accessibilityRole={onSensorPress ? "button" : undefined}
          accessibilityLabel={onSensorPress ? t("machines.co2Readings", { machine: machine.name }) : undefined}
          style={{ flexBasis: wrapSensors ? "47%" : 0, flexGrow: 1 }}
          className="min-h-25 items-center justify-center border border-border rounded-lg px-1 py-3"
        >
          <Cloud size={24} color={co2Color} className="mb-2" />
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            className="text-sm font-bold text-center"
            style={{ color: co2Color }}
          >
            {co2}
          </Text>
          <Text
            className="text-xs font-sans text-foreground mt-0.5 text-center"
          >
            {t('machines.co2')}
          </Text>
        </SensorTile>
      </View>

      {showOfflineWarning && (
        <Text className="mb-3 text-sm font-sans text-error-text text-left">
          {t('machines.offlineReadingsMayBeOutdated')}
        </Text>
      )}

      {/* Footer */}
      <View
        className={`flex-row flex-wrap items-center justify-between gap-3 pt-1 ${isOffline ? "opacity-60" : ""}`}
      >
        <View className="flex-row items-center gap-2 shrink">
          <CompostIcon size={18} color={phaseIconColor} />
          <Text className={`shrink text-sm font-sans ${phaseColorClass}`}>
            {display(phaseText)}
          </Text>
        </View>

        <View className="flex-row items-center gap-1.5 shrink">
          <History
            size={14}
            color={showOfflineWarning ? colors.red[500] : palette.muted}
          />
          <Text
            className={`shrink text-sm font-sans ${showOfflineWarning ? "text-error-text" : "text-muted-foreground"}`}
          >
            {display(timeAgo)}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
