import { useThemeColors } from "@/hooks/use-theme-colors";
import { View } from "react-native";
import { useAppTranslation } from "@/i18n/use-app-translation";
import { Text } from "@/components/ui/text";
import {
  Box,
  Calendar,
  ChevronRight,
  Cloud,
  Droplets,
  History,
  RadioOff,
  Thermometer,
  Weight,
  Wind,
} from "lucide-react-native";
import { CompostIcon } from "@/components/icons";

export function OfflineCompletedBatchCard() {
  const palette = useThemeColors();
  return (
    <View className="flex-row items-center gap-6 rounded-2xl border border-border bg-card px-6 py-4">
      <CompostIcon size={24} color={palette.muted} />
      <View className="flex-1 gap-2">
        <Text className="text-sm font-bold text-muted-foreground">--</Text>
        <View className="flex-row flex-wrap gap-x-4 gap-y-2">
          {[
            { id: "duration", Icon: Calendar },
            { id: "weight", Icon: Weight },
            { id: "machine", Icon: Box },
          ].map(({ id, Icon }) => (
            <View key={id} className="flex-row items-center gap-1.5 max-w-full">
              <Icon size={12} color={palette.muted} />
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                className="text-xs font-sans text-muted-foreground shrink"
              >
                --
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

export function OfflineMachineCard({ stacked = false }: { stacked?: boolean }) {
  const palette = useThemeColors();
  const { t, language } = useAppTranslation();
  return (
    <View className="bg-card rounded-2xl border border-border px-4 py-6">
      <View className="flex-row items-center justify-between mb-4">
        <View className="flex-1 flex-row items-center gap-3">
          <RadioOff size={20} color={palette.muted} />
          <Text
            numberOfLines={2}
            ellipsizeMode="tail"
            className="flex-1 text-sm font-bold text-muted-foreground"
          >
            --
          </Text>
        </View>
        <ChevronRight
          size={20}
          color={palette.muted}
          strokeWidth={2}
        />
      </View>

      <View className="flex-row flex-wrap justify-between mb-4 gap-2">
        {[
          { id: "temp", label: t("machines.temp"), Icon: Thermometer },
          { id: "moisture", label: t("machines.moisture"), Icon: Droplets },
          { id: "o2", label: "O2", Icon: Wind },
          { id: "co2", label: "CO2", Icon: Cloud },
        ].map(({ id, label, Icon }) => (
          <View
            key={id}
            style={{ flexBasis: stacked || language === "tl" ? "47%" : 0, flexGrow: 1 }}
            className="min-h-25 items-center justify-center border border-border rounded-lg px-1 py-3"
          >
            <Icon size={24} color={palette.muted} className="mb-2" />
            <Text
              numberOfLines={1}
              className="text-sm font-bold text-muted-foreground text-center"
            >
              --
            </Text>
            <Text
              className="text-xs font-sans text-muted-foreground mt-0.5 text-center"
            >
              {label}
            </Text>
          </View>
        ))}
      </View>

      <View className="flex-row flex-wrap items-center justify-between gap-3 pt-1">
        <View className="flex-row items-center gap-2">
          <CompostIcon size={18} color={palette.muted} />
          <Text className="text-sm font-sans text-muted-foreground">--</Text>
        </View>

        <View className="flex-row items-center gap-1.5 shrink-0">
          <History size={14} color={palette.muted} />
          <Text
            numberOfLines={1}
            className="text-sm font-sans text-muted-foreground"
          >
            --
          </Text>
        </View>
      </View>
    </View>
  );
}
