import { useAppTranslation } from '@/i18n/use-app-translation';
import { useEffect, useMemo, useState } from "react";
import { View, ScrollView, useWindowDimensions } from "react-native";
import { addDays, addWeeks, addMonths, format, parseISO } from "date-fns";
import { Thermometer, Droplets, Wind, Cloud } from "lucide-react-native";
import { useHistory } from "@/hooks/use-history";
import { useDynamicLayout } from "@/hooks/use-layout";
import { aggregateReadings, dateBounds, sensorRange } from "@/lib/history";
import type { DateRange, SensorPeriod, HistoryScope } from "@/types/history";
import type { Href } from "expo-router";
import { HistoryHeader } from "@/components/history/history-header";
import { HistoryDateFilter } from "@/components/history/history-date-filter";
import { HistoryState } from "@/components/history/history-state";
import { SensorTrendGraph } from "@/components/devices/sensor-trend-graph";
import { DateFilterToggle } from "@/components/ui/date-filter-toggle";
import { SingleDatePicker } from "@/components/ui/single-date-picker";
import { colors } from "@/constants";

export function SensorHistoryScreen({ scope }: { scope: HistoryScope }) {
  const { t, label: display } = useAppTranslation();
  const { width, fontScale } = useWindowDimensions();
  const { tabBarHeight } = useDynamicLayout();
  const [period, setPeriod] = useState<SensorPeriod>("Per day");
  const [custom, setCustom] = useState<DateRange>();
  const [anchor, setAnchor] = useState<Date>();
  const [debouncedAnchor, setDebouncedAnchor] = useState<Date>();
  const [toggleHeight, setToggleHeight] = useState(56);
  const [showDatePicker, setShowDatePicker] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedAnchor(anchor);
    }, 350);
    return () => clearTimeout(timer);
  }, [anchor]);

  const query = useHistory(scope, { period, anchor: debouncedAnchor, custom });
  const { readings } = query;
  const isAnchorPending = Boolean(
    anchor && anchor.getTime() !== debouncedAnchor?.getTime(),
  );
  const date = anchor ?? parseISO(query.endDate ?? new Date().toISOString());
  const range = sensorRange(period, date, custom);
  const bounds = dateBounds(range);
  const series = useMemo(
    () =>
      aggregateReadings(
        isAnchorPending ? [] : readings,
        range,
        period === "Per day",
      ),
    [readings, range.startDate, range.endDate, period, isAnchorPending],
  );
  const shift = (amount: number) =>
    period === "Per month"
      ? addMonths(date, amount)
      : period === "Per week"
        ? addWeeks(date, amount)
        : addDays(date, amount);
  const previousRange = dateBounds(sensorRange(period, shift(-1)));
  const nextRange = dateBounds(sensorRange(period, shift(1)));
  const minDate = query.startDate
    ? dateBounds({ startDate: query.startDate, endDate: query.startDate }).start
    : date;
  const maxDate = dateBounds({
    startDate: query.endDate,
    endDate: query.endDate,
  }).end;
  const label =
    period === "Per day"
      ? format(date, "MMMM d, yyyy")
      : `${format(bounds.start, "MMM d")} – ${format(bounds.end, "MMM d, yyyy")}`;
  const getUnit = (type: string, fallback: string) => {
    const match = query.sensors?.find(
      (s) => s.sensorType === type || (type === "oxygen" && s.sensorType === "o2"),
    );
    return match?.unit || fallback;
  };
  const sensors = [
    {
      key: "temperature" as const,
      title: "Temperature Trend",
      icon: Thermometer,
      color: colors.red[500],
      unit: getUnit("temperature", "°C"),
      minimumMax: 60,
    },
    {
      key: "moisture" as const,
      title: "Moisture Trend",
      icon: Droplets,
      color: colors.teal[700],
      unit: getUnit("moisture", "%"),
      minimumMax: 100,
    },
    {
      key: "oxygen" as const,
      title: "Oxygen Trend",
      icon: Wind,
      color: colors.yellow[700],
      unit: getUnit("oxygen", "%"),
      minimumMax: 25,
    },
    {
      key: "co2" as const,
      title: "Carbon Dioxide Trend",
      icon: Cloud,
      color: colors.brand[500],
      unit: getUnit("co2", "ppm"),
      minimumMax: 2000,
    },
  ];
  return (
    <View className="flex-1 bg-background">
      <HistoryHeader
        title={t('history.sensorsHistory')}
        fallbackHref={
          (scope.kind === "machine"
            ? `/machines/${scope.machineId}`
            : `/history/${scope.batchId}`) as Href
        }
        action={
          query.exists && (
            <HistoryDateFilter
              selected={period}
              range={custom}
              minDate={query.startDate}
              maxDate={query.endDate}
              options={["Per day", "Per week", "Per month"]}
              onApply={(next, dates) => {
                if (
                  next === "Per day" ||
                  next === "Per week" ||
                  next === "Per month" ||
                  next === "Custom range"
                )
                  setPeriod(next);
                setCustom(dates);
              }}
            />
          )
        }
      />
      {query.isError ? (
        <HistoryState
          message={t('history.couldNotLoadSensorHistory')}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : !query.exists ? (
        <HistoryState
          message={
            scope.kind === "batch"
              ? t('history.thisCompletedBatchCouldNotBeFound')
              : t('machines.thisMachineCouldNotBeFound')
          }
        />
      ) : (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 16,
            gap: 12,
            paddingBottom: tabBarHeight + toggleHeight + 16,
          }}
          showsVerticalScrollIndicator={false}
        >
          {sensors.map((sensor) => {
            const points = series[sensor.key];
            const max = Math.max(
              sensor.minimumMax,
              ...points.map((point) => point.value ?? 0),
            );
            return (
              <SensorTrendGraph
                key={sensor.key}
                title={display(sensor.title)}
                icon={sensor.icon}
                iconColor={sensor.color}
                points={points}
                maxVal={max}
                unit={sensor.unit}
              />
            );
          })}
        </ScrollView>
      )}
      {query.exists && (
        <View
          pointerEvents="box-none"
          onLayout={(event) => setToggleHeight(event.nativeEvent.layout.height)}
          style={{
            position: "absolute",
            bottom: tabBarHeight,
            left: 16,
            right: 16,
            alignItems: "center",
          }}
        >
          <View
            style={{ width: width < 360 || fontScale > 1.2 ? "100%" : 296 }}
          >
            <DateFilterToggle
              prominent
              label={display(label)}
              onPressLabel={() => setShowDatePicker(true)}
              previousDisabled={
                period === "Custom range" || previousRange.end < minDate
              }
              nextDisabled={
                period === "Custom range" || nextRange.start > maxDate
              }
              onPrev={() => setAnchor(shift(-1))}
              onNext={() => setAnchor(shift(1))}
            />
          </View>
        </View>
      )}
      <SingleDatePicker
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        initialDate={date}
        minDate={query.startDate}
        maxDate={query.endDate}
        onSelect={(selectedDate) => setAnchor(selectedDate)}
      />
    </View>
  );
}
