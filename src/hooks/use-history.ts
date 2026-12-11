import { useMemo } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { type HistoryEvent, type HistoryScope } from "@/types/history";
import { batchApi } from "@/api/batch.api";
import { machineApi } from "@/api/machine.api";
import { useBatch } from "./use-batches";
import { useMachine } from "./use-machines";
import { useAuthContext } from "@/context/auth-context";
import { useProfile } from "./use-profile";
import { dateBounds, sensorRange } from "@/lib/history";
import type { DateRange, SensorPeriod } from "@/types/history";

const AUTOMATION_LOGS_PAGE_SIZE = 25;

export function useHistory(
  scope: HistoryScope,
  filter?: { period: SensorPeriod; anchor?: Date; custom?: DateRange },
  logRange?: DateRange,
) {
  const { user } = useAuthContext();
  const profile = useProfile();
  const batchQuery = useBatch(
    scope.kind === "batch" ? scope.batchId : "",
    scope.kind === "batch",
  );
  const machineQuery = useMachine(
    scope.kind === "machine" ? scope.machineId : "",
    scope.kind === "machine",
  );
  const batch = scope.kind === "batch" ? batchQuery.data : undefined;
  const machine = scope.kind === "machine" ? machineQuery.data : undefined;
  const entity = scope.kind === "batch" ? batch : machine;
  const metadata = scope.kind === "batch" ? batchQuery : machineQuery;
  const id = scope.kind === "batch" ? scope.batchId : scope.machineId;
  const endDate = batch?.completionDate ?? new Date().toISOString();
  const bounds = filter
    ? dateBounds(
        sensorRange(
          filter.period,
          filter.anchor ?? new Date(endDate),
          filter.custom,
        ),
      )
    : undefined;
  const start = bounds?.start.toISOString();
  const end = bounds?.end.toISOString();

  const history = useQuery({
    queryKey: [
      "history",
      user?.id,
      profile.data?.barangayId,
      scope.kind,
      id,
      start,
      end,
    ],
    enabled: !!entity && !!filter,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const data = await batchApi.readings(scope, start!, end!, signal);
      const readings = Array.isArray(data) ? data : (data.readings ?? []);
      const sensors = Array.isArray(data) ? [] : (data.sensors ?? []);
      return { readings, sensors };
    },
  });

  const logBounds = logRange ? dateBounds(logRange) : undefined;
  const logStart = logBounds?.start.toISOString();
  const logEnd = logBounds?.end.toISOString();
  const targetMachineId =
    scope.kind === "machine" ? scope.machineId : batch?.machineId;

  const automationLogsQuery = useInfiniteQuery({
    queryKey: [
      "automation-logs",
      user?.id,
      profile.data?.barangayId,
      scope.kind,
      id,
      logStart,
      logEnd,
    ],
    initialPageParam: 0,
    enabled: !!entity && !filter && !!targetMachineId,
    staleTime: 30_000,
    queryFn: async ({ pageParam, signal }) => {
      if (!targetMachineId) return [];
      return machineApi.getAutomationLogs(
        targetMachineId,
        {
          batchId: scope.kind === "batch" ? scope.batchId : undefined,
          startDate: logStart,
          endDate: logEnd,
          limit: AUTOMATION_LOGS_PAGE_SIZE,
          offset: pageParam * AUTOMATION_LOGS_PAGE_SIZE,
        },
        signal,
      );
    },
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.length < AUTOMATION_LOGS_PAGE_SIZE
        ? undefined
        : lastPageParam + 1,
  });

  const logs = useMemo(() => {
    if (!entity || !automationLogsQuery.data?.pages) return [];
    const seen = new Set<string>();
    const merged: HistoryEvent[] = [];
    for (const page of automationLogsQuery.data.pages) {
      for (const item of page) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      }
    }
    return merged;
  }, [entity, automationLogsQuery.data?.pages]);

  const isPending =
    metadata.isPending ||
    (!!entity && !!filter && history.isPending) ||
    (!!entity && !filter && !!targetMachineId && automationLogsQuery.isPending);
  const isError =
    metadata.isError ||
    (!!entity && !!filter && history.isError) ||
    (!!entity && !filter && automationLogsQuery.isError);
  const isFetching =
    metadata.isFetching ||
    (!!entity && !!filter && history.isFetching) ||
    (!!entity && !filter && automationLogsQuery.isFetching);

  return {
    exists: !!entity,
    startDate: batch?.startDate ?? machine?.createdAt,
    endDate,
    sensors: history.data?.sensors ?? [],
    readings: entity ? (history.data?.readings ?? []) : [],
    logs,
    hasNextPage: Boolean(automationLogsQuery.hasNextPage),
    isFetchingNextPage: automationLogsQuery.isFetchingNextPage,
    fetchNextPage: automationLogsQuery.fetchNextPage,
    isPending,
    isError,
    isFetching,
    refetch: () =>
      Promise.all([
        metadata.refetch(),
        ...(entity && filter ? [history.refetch()] : []),
        ...(entity && !filter && targetMachineId
          ? [automationLogsQuery.refetch()]
          : []),
      ]),
  };
}
