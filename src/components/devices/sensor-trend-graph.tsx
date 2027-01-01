import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppTranslation } from '@/i18n/use-app-translation';
import { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { Text } from "@/components/ui/text";
import { type LucideIcon } from "lucide-react-native";
import { LineChart, type lineDataItem } from "react-native-gifted-charts";
import { format, parseISO } from "date-fns";
import type { ChartPoint } from "@/lib/history";

interface SensorTrendGraphProps {
  title: string;
  icon: LucideIcon;
  iconColor: string;
  points: ChartPoint[];
  unit: string;
  maxVal: number;
}

export function SensorTrendGraph({
  title,
  icon: Icon,
  iconColor,
  points,
  unit,
  maxVal,
}: SensorTrendGraphProps) {
  const palette = useThemeColors();
  const { t, label: display } = useAppTranslation();
  const [width, setWidth] = useState(0);
  const { fontScale } = useWindowDimensions();
  const labelWidth = 64 * fontScale;
  const chartWidth = Math.max(1, width - 60 * fontScale);
  const spacing =
    Math.max(0, chartWidth - labelWidth) / Math.max(1, points.length - 1);
  const values = points.flatMap((point) =>
    point.value === null ? [] : [point.value],
  );
  const formatValue = (value: number) => `${Number(value.toFixed(1))}${unit === "°C" || unit === "%" ? unit : ` ${unit}`}`;
  const middle = Math.floor((points.length - 1) / 2);
  const quarter = Math.floor((points.length - 1) / 4);
  const threeQuarter = Math.floor(((points.length - 1) * 3) / 4);
  const data: lineDataItem[] = points.map((point, index) => ({
    value: point.value ?? undefined,
    label:
      index === 0 ||
      index === points.length - 1 ||
      (fontScale <= 1.2 && (index === quarter || index === middle || index === threeQuarter))
        ? display(point.label)
        : "",
  }));
  const stepValue = maxVal / 4;
  const belowZero = Math.ceil(Math.abs(Math.min(0, ...values)) / stepValue);

  return (
    <View className="bg-card rounded-2xl border border-border px-4 py-5 gap-4">
      <View className="flex-row items-center gap-2">
        <Icon size={20} color={iconColor} strokeWidth={1.8} />
        <Text className="flex-1 text-base font-bold text-foreground">
          {title}
        </Text>
        <Text className="text-sm font-sans text-foreground">{unit}</Text>
      </View>
      {values.length === 0 ? (
        <Text className="py-6 text-sm font-sans text-foreground">
          {t('history.noReadingsRecordedForThisSensor')}
        </Text>
      ) : (
        <>
          <View
            onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
            accessible
            accessibilityRole="image"
            accessibilityLabel={t('history.recordedIntervalsMinimumMaximum', {
              sensor: title, count: values.length, min: formatValue(Math.min(...values)),
              max: formatValue(Math.max(...values)),
            })}
          >
            {width > 0 && (
              <LineChart
                data={data}
                width={chartWidth}
                height={120}
                spacing={spacing}
                initialSpacing={labelWidth / 2}
                endSpacing={labelWidth / 2}
                disableScroll
                color={iconColor}
                thickness={2}
                dataPointsColor={iconColor}
                dataPointsRadius={1.5}
                interpolateMissingValues={false}
                extrapolateMissingValues={false}
                maxValue={maxVal}
                noOfSections={4}
                stepValue={stepValue}
                noOfSectionsBelowXAxis={belowZero}
                yAxisThickness={0}
                xAxisThickness={0}
                yAxisLabelWidth={44 * fontScale}
                yAxisTextStyle={{
                  color: palette.icon,
                  fontSize: 11,
                  fontFamily: "SpotifyMix-Regular",
                }}
                xAxisLabelTextStyle={{
                  color: palette.icon,
                  fontSize: 11,
                  fontFamily: "SpotifyMix-Regular",
                  width: labelWidth,
                  marginLeft: (spacing - labelWidth) / 2,
                }}
                xAxisTextNumberOfLines={1}
                xAxisLabelsHeight={24 * fontScale}
                labelsExtraHeight={16 * fontScale}
                formatYLabel={(label) =>
                  String(Number(Number(label).toFixed(3)))
                }
                showFractionalValues
                roundToDigits={3}
                rulesColor={palette.border}
                rulesThickness={1}
                pointerConfig={{
                  activatePointersOnLongPress: false,
                  activatePointersInstantlyOnTouch: true,
                  persistPointer: true,
                  pointerColor: iconColor,
                  radius: 3,
                  pointerStripColor: palette.subtle,
                  pointerStripWidth: 1,
                  hidePointerForMissingValues: true,
                  autoAdjustPointerLabelPosition: true,
                  pointerLabelWidth: 170 * fontScale,
                  pointerLabelHeight: 72 * fontScale,
                  pointerLabelComponent: (
                    _items: lineDataItem[],
                    _secondary: unknown,
                    index: number,
                  ) => {
                    const point = points[index];
                    if (!point || point.value === null) return null;
                    return (
                      <View className="rounded-lg border border-border bg-card px-3 py-2">
                        <Text className="text-sm font-bold text-foreground">
                          {formatValue(point.value)}
                        </Text>
                        <Text className="text-xs font-sans text-foreground">
                          {point.recordedAt ? display(format(parseISO(point.recordedAt), "MMM d, yyyy · h:mm:ss a")) : display(point.label)}
                        </Text>
                      </View>
                    );
                  },
                }}
              />
            )}
          </View>
          <Text className="text-xs font-sans text-foreground">
            {t('history.tapAPointToSeeItsReadingAnd')}
          </Text>
        </>
      )}
    </View>
  );
}
