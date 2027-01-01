import { View } from "react-native";
import { Text } from "@/components/ui/text";

export interface GradientMetricCardProps {
  value: string | number;
  unit?: string;
  label: string;
}

export function GradientMetricCard({
  value,
  unit,
  label,
}: GradientMetricCardProps) {
  return (
    <View
      style={{ borderRadius: 14, flexGrow: 1 }}
      className="bg-metric justify-end gap-1 px-4 py-3.5"
    >
      <View className="flex-row flex-wrap items-baseline gap-1.5">
        <Text
          className={
            unit
              ? "text-3xl font-bold text-metric-value"
              : "text-xl font-bold text-metric-value"
          }
        >
          {value}
        </Text>
        {unit && (
          <Text className="text-sm font-bold text-metric-value">
            {unit}
          </Text>
        )}
      </View>
      <Text className="text-xs font-sans text-metric-label">
        {label}
      </Text>
    </View>
  );
}
